import { Router, type RequestHandler } from "express";
import type pg from "pg";
import { IdSema, NovaPrijavaSema } from "@komsilook/shared";
import { HttpGreska } from "../greske";

type Opcije = { pool: pg.Pool | null; ogranicenje: RequestHandler };

export function reportsRouter({ pool, ogranicenje }: Opcije) {
  const router = Router();

  // POST /api/reports – nova prijava problema.
  router.post("/", ogranicenje, async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      // Zod baci ZodError ako podaci nisu ispravni, a obradaGresaka ga pretvori u 400.
      const p = NovaPrijavaSema.parse(req.body);

      const client = await pool.connect();
      try {
        await client.query("begin");
        const { rows } = await client.query(
          `insert into reports (title, description, category_id, municipality_id, lat, lng)
           values ($1, $2, $3, $4, $5, $6)
           returning id, status, created_at`,
          [p.title, p.description, p.categoryId, p.municipalityId, p.location.lat, p.location.lng],
        );
        const prijava = rows[0];
        for (const url of p.photoUrls) {
          await client.query("insert into report_photos (report_id, url) values ($1, $2)", [
            prijava.id,
            url,
          ]);
        }
        await client.query("commit");
        res.status(201).json({
          id: prijava.id,
          status: prijava.status,
          createdAt: prijava.created_at,
        });
      } catch (e) {
        await client.query("rollback");
        // 23503 = strani ključ ne postoji (npr. kategorija s tim ID-jem)
        if ((e as { code?: string }).code === "23503") {
          throw new HttpGreska(400, "Podaci nisu ispravni", {
            categoryId: "Izaberi vrijednost iz liste",
          });
        }
        throw e;
      } finally {
        client.release();
      }
    } catch (e) {
      next(e);
    }
  });

  // GET /api/reports – lista prijava za pinove na mapi.
  router.get("/", async (_req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const { rows } = await pool.query(
        `select r.id, r.title, r.status, r.lat, r.lng, r.created_at,
                c.name as category, m.name as municipality,
                (select url from report_photos p
                  where p.report_id = r.id order by p.id limit 1) as photo
         from reports r
         join categories c on c.id = r.category_id
         join municipalities m on m.id = r.municipality_id
         order by r.created_at desc
         limit 200`,
      );

      res.json(
        rows.map((r) => ({
          id: r.id,
          title: r.title,
          status: r.status,
          location: { lat: r.lat, lng: r.lng },
          category: r.category,
          municipality: r.municipality,
          photoUrl: r.photo,
          createdAt: r.created_at,
        })),
      );
    } catch (e) {
      next(e);
    }
  });

  // GET /api/reports/:id – jedna prijava s opisom i slikama.
  router.get("/:id", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      // Ako id nije pozitivan broj, Zod baci grešku i dobijemo 400.
      const id = IdSema.parse(req.params.id);

      const { rows } = await pool.query(
        `select r.id, r.title, r.description, r.status, r.lat, r.lng, r.created_at,
                c.name as category, m.name as municipality
         from reports r
         join categories c on c.id = r.category_id
         join municipalities m on m.id = r.municipality_id
         where r.id = $1`,
        [id],
      );
      const r = rows[0];
      if (!r) throw new HttpGreska(404, "Prijava ne postoji");

      const slike = await pool.query(
        "select url from report_photos where report_id = $1 order by id",
        [id],
      );

      res.json({
        id: r.id,
        title: r.title,
        description: r.description,
        status: r.status,
        location: { lat: r.lat, lng: r.lng },
        category: r.category,
        municipality: r.municipality,
        photoUrls: slike.rows.map((s) => s.url),
        createdAt: r.created_at,
      });
    } catch (e) {
      next(e);
    }
  });

  return router;
}

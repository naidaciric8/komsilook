import { Router, type RequestHandler } from "express";
import type pg from "pg";
import { IdSema, PotpisSema } from "@komsilook/shared";
import { HttpGreska } from "../greske";

type Opcije = { pool: pg.Pool | null; ogranicenje: RequestHandler };

export function petitionsRouter({ pool, ogranicenje }: Opcije) {
  const router = Router();

  // GET /api/petitions – lista peticija s brojem potpisa.
  router.get("/", async (_req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const { rows } = await pool.query(
        `select
           p.id,
           p.status,
           p.created_at,
           r.id as report_id,
           r.title,
           r.description,
           r.lat,
           r.lng,
           c.name as category,
           m.name as municipality,
           (select count(*)::int
            from signatures s
            where s.petition_id = p.id) as signatures
         from petitions p
         join reports r on r.id = p.report_id
         join categories c on c.id = r.category_id
         join municipalities m on m.id = r.municipality_id
         order by p.created_at desc
         limit 100`,
      );

      res.json(
        rows.map((p) => ({
          id: p.id,
          status: p.status,
          signatures: p.signatures,
          createdAt: p.created_at,
          report: {
            id: p.report_id,
            title: p.title,
            description: p.description,
            location: { lat: p.lat, lng: p.lng },
            category: p.category,
            municipality: p.municipality,
          },
        })),
      );
    } catch (e) {
      next(e);
    }
  });

  // GET /api/petitions/:id – peticija s prijavom i brojem potpisa.
  router.get("/:id", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");
      const id = IdSema.parse(req.params.id);

      const { rows } = await pool.query(
        `select p.id, p.status, p.created_at,
                r.id as report_id, r.title, r.description, r.lat, r.lng,
                c.name as category, m.name as municipality,
                (select count(*)::int from signatures s where s.petition_id = p.id) as signatures
         from petitions p
         join reports r on r.id = p.report_id
         join categories c on c.id = r.category_id
         join municipalities m on m.id = r.municipality_id
         where p.id = $1`,
        [id],
      );

      const p = rows[0];
      if (!p) throw new HttpGreska(404, "Peticija ne postoji");

      res.json({
        id: p.id,
        status: p.status,
        signatures: p.signatures,
        createdAt: p.created_at,
        report: {
          id: p.report_id,
          title: p.title,
          description: p.description,
          location: { lat: p.lat, lng: p.lng },
          category: p.category,
          municipality: p.municipality,
        },
      });
    } catch (e) {
      next(e);
    }
  });

  // POST /api/petitions/:id/sign – potpis peticije (jedan po emailu).
  router.post("/:id/sign", ogranicenje, async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");
      const id = IdSema.parse(req.params.id);
      const potpis = PotpisSema.parse(req.body);

      const peticija = await pool.query("select status from petitions where id = $1", [id]);

      if (!peticija.rows[0]) {
        throw new HttpGreska(404, "Peticija ne postoji");
      }

      if (peticija.rows[0].status !== "AKTIVNA") {
        throw new HttpGreska(409, "Peticija više ne prima potpise");
      }

      try {
        await pool.query(
          `insert into signatures (petition_id, full_name, email, municipality_id, comment)
           values ($1, $2, $3, $4, $5)`,
          [
            id,
            potpis.fullName,
            potpis.email.trim().toLowerCase(),
            potpis.municipalityId,
            potpis.comment ?? null,
          ],
        );
      } catch (e) {
        const kod = (e as { code?: string }).code;

        if (kod === "23505") {
          throw new HttpGreska(409, "Već si potpisala ovu peticiju", {
            email: "Ovaj email je već potpisao peticiju",
          });
        }

        if (kod === "23503") {
          throw new HttpGreska(400, "Podaci nisu ispravni", {
            municipalityId: "Izaberi vrijednost iz liste",
          });
        }

        throw e;
      }

      const { rows } = await pool.query(
        "select count(*)::int as broj from signatures where petition_id = $1",
        [id],
      );

      res.status(201).json({ signatures: rows[0].broj });
    } catch (e) {
      next(e);
    }
  });

  return router;
}

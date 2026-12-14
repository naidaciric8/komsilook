import { Router, type RequestHandler } from "express";
import type pg from "pg";
import { BlizuSema, IdSema, NovaPrijavaSema, STATUSI_PRIJAVE } from "@komsilook/shared";
import { HttpGreska } from "../greske";
import { ensureUser, readSession } from "../middleware/session";

type Opcije = {
  pool: pg.Pool | null;
  ogranicenje: RequestHandler;
  prag: number;
};

export function reportsRouter({ pool, ogranicenje, prag }: Opcije) {
  const router = Router();

  const sessionMiddleware: RequestHandler[] = pool ? [readSession(pool), ensureUser(pool)] : [];

  const readOnlySessionMiddleware: RequestHandler[] = pool ? [readSession(pool)] : [];

  // POST /api/reports – kreiranje prijave i automatska podrška autora.
  router.post("/", ogranicenje, ...sessionMiddleware, async (req, res, next) => {
    if (!pool) {
      return next(new HttpGreska(503, "Baza nije podešena"));
    }

    let client: pg.PoolClient | undefined;

    try {
      const p = NovaPrijavaSema.parse(req.body);
      const userId = res.locals.userId as string;

      client = await pool.connect();
      await client.query("BEGIN");

      const { rows } = await client.query(
        `INSERT INTO reports
          (user_id, title, description, category_id, municipality_id, lat, lng)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, status, created_at`,
        [
          userId,
          p.title,
          p.description,
          p.categoryId,
          p.municipalityId,
          p.location.lat,
          p.location.lng,
        ],
      );

      const prijava = rows[0];

      await client.query(
        `INSERT INTO report_supports (user_id, report_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [userId, prijava.id],
      );

      for (const url of p.photoUrls) {
        await client.query("INSERT INTO report_photos (report_id, url) VALUES ($1, $2)", [
          prijava.id,
          url,
        ]);
      }

      await client.query("COMMIT");

      res.status(201).json({
        id: prijava.id,
        status: prijava.status,
        createdAt: prijava.created_at,
        supports: 1,
      });
    } catch (e) {
      if (client) {
        await client.query("ROLLBACK").catch(() => undefined);
      }

      if ((e as { code?: string }).code === "23503") {
        const constraint = (e as { constraint?: string }).constraint;

        if (constraint?.includes("municipality")) {
          return next(
            new HttpGreska(400, "Podaci nisu ispravni", {
              municipalityId: "Izaberi vrijednost iz liste",
            }),
          );
        }

        if (constraint?.includes("category")) {
          return next(
            new HttpGreska(400, "Podaci nisu ispravni", {
              categoryId: "Izaberi vrijednost iz liste",
            }),
          );
        }
      }

      next(e);
    } finally {
      client?.release();
    }
  });

  // GET /api/reports/nearby?lat=&lng=
  router.get("/nearby", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const { lat, lng } = BlizuSema.parse(req.query);

      const { rows } = await pool.query(
        `SELECT r.id, r.title, r.status, r.lat, r.lng, r.created_at,
                c.name AS category, m.name AS municipality,
                ST_Distance(
                  r.location,
                  ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
                ) AS distance_meters,
                (SELECT url FROM report_photos p
                 WHERE p.report_id = r.id ORDER BY p.id LIMIT 1) AS photo
         FROM reports r
         JOIN categories c ON c.id = r.category_id
         JOIN municipalities m ON m.id = r.municipality_id
         WHERE ST_DWithin(
           r.location,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           150
         )
         ORDER BY distance_meters
         LIMIT 50`,
        [lng, lat],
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
          distanceMeters: Math.round(Number(r.distance_meters)),
        })),
      );
    } catch (e) {
      next(e);
    }
  });

  // GET /api/reports – lista prijava s filterima.
  router.get("/", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const uslovi: string[] = [];
      const parametri: (string | number)[] = [];

      const dodajParametar = (vrijednost: string | number) => {
        parametri.push(vrijednost);
        return `$${parametri.length}`;
      };

      if (typeof req.query.category === "string") {
        const categoryId = IdSema.parse(req.query.category);
        uslovi.push(`r.category_id = ${dodajParametar(categoryId)}`);
      }

      if (typeof req.query.municipality === "string") {
        const municipalityId = IdSema.parse(req.query.municipality);
        uslovi.push(`r.municipality_id = ${dodajParametar(municipalityId)}`);
      }

      if (typeof req.query.status === "string") {
        const status = req.query.status;

        if (!(STATUSI_PRIJAVE as readonly string[]).includes(status)) {
          throw new HttpGreska(400, "Neispravan status prijave");
        }

        uslovi.push(`r.status = ${dodajParametar(status)}`);
      }

      if (typeof req.query.bbox === "string") {
        const koordinate = req.query.bbox.split(",").map(Number);

        if (koordinate.length !== 4 || koordinate.some((broj) => !Number.isFinite(broj))) {
          throw new HttpGreska(400, "bbox mora imati oblik minLng,minLat,maxLng,maxLat");
        }

        const [minLng, minLat, maxLng, maxLat] = koordinate;

        if (
          minLng === undefined ||
          minLat === undefined ||
          maxLng === undefined ||
          maxLat === undefined ||
          minLng < -180 ||
          maxLng > 180 ||
          minLat < -90 ||
          maxLat > 90 ||
          minLng >= maxLng ||
          minLat >= maxLat
        ) {
          throw new HttpGreska(400, "Neispravne bbox koordinate");
        }

        const minLngParam = dodajParametar(minLng);
        const minLatParam = dodajParametar(minLat);
        const maxLngParam = dodajParametar(maxLng);
        const maxLatParam = dodajParametar(maxLat);

        uslovi.push(
          `ST_Intersects(
            r.location::geometry,
            ST_MakeEnvelope(
              ${minLngParam},
              ${minLatParam},
              ${maxLngParam},
              ${maxLatParam},
              4326
            )
          )`,
        );
      }

      const where = uslovi.length ? `WHERE ${uslovi.join(" AND ")}` : "";

      const { rows } = await pool.query(
        `SELECT r.id, r.title, r.status, r.lat, r.lng, r.created_at,
                c.name AS category, m.name AS municipality,
                (SELECT url FROM report_photos p
                 WHERE p.report_id = r.id ORDER BY p.id LIMIT 1) AS photo
         FROM reports r
         JOIN categories c ON c.id = r.category_id
         JOIN municipalities m ON m.id = r.municipality_id
         ${where}
         ORDER BY r.created_at DESC
         LIMIT 200`,
        parametri,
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

  // GET /api/reports/:id – detalji prijave.
  router.get("/:id", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const id = IdSema.parse(req.params.id);

      const { rows } = await pool.query(
        `SELECT r.id, r.title, r.description, r.status, r.lat, r.lng,
                r.created_at, c.name AS category, m.name AS municipality
         FROM reports r
         JOIN categories c ON c.id = r.category_id
         JOIN municipalities m ON m.id = r.municipality_id
         WHERE r.id = $1`,
        [id],
      );

      const r = rows[0];
      if (!r) throw new HttpGreska(404, "Prijava ne postoji");

      const slike = await pool.query(
        "SELECT url FROM report_photos WHERE report_id = $1 ORDER BY id",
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

  // POST /api/reports/:id/support – podrška prijavi.
  router.post("/:id/support", ogranicenje, ...sessionMiddleware, async (req, res, next) => {
    if (!pool) {
      return next(new HttpGreska(503, "Baza nije podešena"));
    }

    let client: pg.PoolClient | undefined;

    try {
      const id = IdSema.parse(req.params.id);
      const userId = res.locals.userId as string;

      client = await pool.connect();
      await client.query("BEGIN");

      const prijava = await client.query(
        "SELECT status, title FROM reports WHERE id = $1 FOR UPDATE",
        [id],
      );

      if (!prijava.rows[0]) {
        throw new HttpGreska(404, "Prijava ne postoji");
      }

      const upis = await client.query(
        `INSERT INTO report_supports (user_id, report_id)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING
           RETURNING user_id`,
        [userId, id],
      );

      const vecPodrzano = upis.rowCount === 0;

      const podrska = await client.query(
        "SELECT COUNT(*)::int AS broj FROM report_supports WHERE report_id = $1",
        [id],
      );

      const broj: number = podrska.rows[0].broj;
      let status: string = prijava.rows[0].status;

      if (broj >= prag && status === "OTVOREN") {
        await client.query("UPDATE reports SET status = 'PETICIJA' WHERE id = $1", [id]);

        await client.query(
          `INSERT INTO petitions (report_id, title)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
          [id, prijava.rows[0].title],
        );

        status = "PETICIJA";
      }

      await client.query("COMMIT");

      res.status(vecPodrzano ? 200 : 201).json({
        supports: broj,
        status,
        alreadySupported: vecPodrzano,
      });
    } catch (e) {
      if (client) {
        await client.query("ROLLBACK").catch(() => undefined);
      }
      next(e);
    } finally {
      client?.release();
    }
  });

  // POST /api/reports/:id/petition – kreiranje peticije.
  router.post("/:id/petition", async (req, res, next) => {
    if (!pool) {
      return next(new HttpGreska(503, "Baza nije podešena"));
    }

    let client: pg.PoolClient | undefined;
    let transakcija = false;

    try {
      const id = IdSema.parse(req.params.id);
      client = await pool.connect();

      await client.query("BEGIN");
      transakcija = true;

      const prijava = await client.query(
        "SELECT status, title FROM reports WHERE id = $1 FOR UPDATE",
        [id],
      );

      if (!prijava.rows[0]) {
        throw new HttpGreska(404, "Prijava ne postoji");
      }

      const postojeca = await client.query(
        `SELECT id, status, created_at
         FROM petitions
         WHERE report_id = $1
         ORDER BY id
         LIMIT 1`,
        [id],
      );

      if (postojeca.rows[0]) {
        await client.query("COMMIT");
        transakcija = false;

        return res.status(200).json({
          id: postojeca.rows[0].id,
          status: postojeca.rows[0].status,
          createdAt: postojeca.rows[0].created_at,
          alreadyExists: true,
        });
      }

      const podrska = await client.query(
        "SELECT COUNT(*)::int AS broj FROM report_supports WHERE report_id = $1",
        [id],
      );

      const brojPodrski: number = podrska.rows[0].broj;

      if (brojPodrski < prag) {
        throw new HttpGreska(409, "Prag podrške još nije dostignut");
      }

      if (prijava.rows[0].status !== "OTVOREN" && prijava.rows[0].status !== "PETICIJA") {
        throw new HttpGreska(409, "Za ovu prijavu nije moguće kreirati peticiju");
      }

      await client.query("UPDATE reports SET status = 'PETICIJA' WHERE id = $1", [id]);

      const kreirana = await client.query(
        `INSERT INTO petitions (report_id, title)
         VALUES ($1, $2)
         RETURNING id, status, created_at`,
        [id, prijava.rows[0].title],
      );

      await client.query("COMMIT");
      transakcija = false;

      res.status(201).json({
        id: kreirana.rows[0].id,
        status: kreirana.rows[0].status,
        createdAt: kreirana.rows[0].created_at,
        alreadyExists: false,
      });
    } catch (e) {
      if (transakcija && client) {
        await client.query("ROLLBACK").catch(() => undefined);
      }
      next(e);
    } finally {
      client?.release();
    }
  });

  // DELETE /api/reports/:id/support – povlačenje podrške.
  router.delete("/:id/support", ...readOnlySessionMiddleware, async (req, res, next) => {
    if (!pool) {
      return next(new HttpGreska(503, "Baza nije podešena"));
    }

    let client: pg.PoolClient | undefined;

    try {
      const id = IdSema.parse(req.params.id);
      const userId = res.locals.userId as string | null | undefined;

      client = await pool.connect();
      await client.query("BEGIN");

      const prijava = await client.query("SELECT status FROM reports WHERE id = $1 FOR UPDATE", [
        id,
      ]);

      if (!prijava.rows[0]) {
        throw new HttpGreska(404, "Prijava ne postoji");
      }

      let uklonjena = false;

      if (userId) {
        const rezultat = await client.query(
          `DELETE FROM report_supports
           WHERE report_id = $1 AND user_id = $2
           RETURNING user_id`,
          [id, userId],
        );

        uklonjena = (rezultat.rowCount ?? 0) > 0;
      }

      const podrska = await client.query(
        "SELECT COUNT(*)::int AS broj FROM report_supports WHERE report_id = $1",
        [id],
      );

      await client.query("COMMIT");

      res.json({
        supports: podrska.rows[0].broj,
        status: prijava.rows[0].status,
        removed: uklonjena,
      });
    } catch (e) {
      if (client) {
        await client.query("ROLLBACK").catch(() => undefined);
      }

      next(e);
    } finally {
      client?.release();
    }
  });

  return router;
}

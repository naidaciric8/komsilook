import { randomUUID } from "node:crypto";
import { Router, type RequestHandler } from "express";
import type pg from "pg";
import { BlizuSema, IdSema, NovaPrijavaSema, STATUSI_PRIJAVE } from "@komsilook/shared";
import { HttpGreska } from "../greske";

type Opcije = { pool: pg.Pool | null; ogranicenje: RequestHandler; prag: number };

export function reportsRouter({ pool, ogranicenje, prag }: Opcije) {
  const router = Router();

  // POST /api/reports – nova prijava problema.
  router.post("/", ogranicenje, async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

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

  // GET /api/reports/nearby?lat=&lng=
  // Pronalazi prijave unutar 150 metara od zadane lokacije.
  router.get("/nearby", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const { lat, lng } = BlizuSema.parse(req.query);

      const { rows } = await pool.query(
        `select r.id, r.title, r.status, r.lat, r.lng, r.created_at,
                c.name as category, m.name as municipality,
                ST_Distance(
                  r.location,
                  ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
                ) as distance_meters,
                (select url from report_photos p
                  where p.report_id = r.id order by p.id limit 1) as photo
         from reports r
         join categories c on c.id = r.category_id
         join municipalities m on m.id = r.municipality_id
         where ST_DWithin(
           r.location,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           150
         )
         order by distance_meters
         limit 50`,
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

  // GET /api/reports – lista prijava s opcionalnim filterima.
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

        const minLng = koordinate[0];
        const minLat = koordinate[1];
        const maxLng = koordinate[2];
        const maxLat = koordinate[3];

        if (
          minLng === undefined ||
          minLat === undefined ||
          maxLng === undefined ||
          maxLat === undefined
        ) {
          throw new HttpGreska(400, "Neispravne bbox koordinate");
        }

        if (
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

      const where = uslovi.length > 0 ? `where ${uslovi.join(" and ")}` : "";

      const { rows } = await pool.query(
        `select r.id, r.title, r.status, r.lat, r.lng, r.created_at,
                c.name as category, m.name as municipality,
                (select url from report_photos p
                  where p.report_id = r.id order by p.id limit 1) as photo
         from reports r
         join categories c on c.id = r.category_id
         join municipalities m on m.id = r.municipality_id
         ${where}
         order by r.created_at desc
         limit 200`,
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

  // GET /api/reports/:id – jedna prijava s opisom i slikama.
  router.get("/:id", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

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

  // POST /api/reports/:id/support – podrška prijavi.
  router.post("/:id/support", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const id = IdSema.parse(req.params.id);

      let vid: string | undefined =
        typeof req.signedCookies?.vid === "string" ? req.signedCookies.vid : undefined;

      if (!vid) {
        vid = randomUUID();
        res.cookie("vid", vid, {
          httpOnly: true,
          sameSite: "lax",
          signed: true,
          maxAge: 365 * 24 * 60 * 60 * 1000,
        });
      }

      const prijava = await pool.query("select status from reports where id = $1", [id]);

      if (!prijava.rows[0]) {
        throw new HttpGreska(404, "Prijava ne postoji");
      }

      const upis = await pool.query(
        `insert into supports (report_id, session_id)
         values ($1, $2)
         on conflict do nothing returning id`,
        [id, vid],
      );

      const vecPodrzano = upis.rowCount === 0;

      const { rows } = await pool.query(
        "select count(*)::int as broj from supports where report_id = $1",
        [id],
      );

      const broj: number = rows[0].broj;
      let status: string = prijava.rows[0].status;

      if (broj >= prag && status === "OTVOREN") {
        await pool.query("update reports set status = 'PETICIJA' where id = $1", [id]);

        await pool.query("insert into petitions (report_id) values ($1) on conflict do nothing", [
          id,
        ]);

        status = "PETICIJA";
      }

      res.status(vecPodrzano ? 200 : 201).json({
        supports: broj,
        status,
        alreadySupported: vecPodrzano,
      });
    } catch (e) {
      next(e);
    }
  });

  // POST /api/reports/:id/petition – kreiranje peticije nakon dostizanja praga.
  router.post("/:id/petition", async (req, res, next) => {
    if (!pool) {
      return next(new HttpGreska(503, "Baza nije podešena"));
    }

    let client: pg.PoolClient | undefined;
    let transakcija = false;

    try {
      const id = IdSema.parse(req.params.id);
      client = await pool.connect();

      await client.query("begin");
      transakcija = true;

      // Zaključavamo prijavu da ne bi istovremeno nastale dvije peticije.
      const prijava = await client.query("select status from reports where id = $1 for update", [
        id,
      ]);

      if (!prijava.rows[0]) {
        throw new HttpGreska(404, "Prijava ne postoji");
      }

      // Ako peticija već postoji, vraćamo je umjesto pravljenja duplikata.
      const postojeca = await client.query(
        `select id, status, created_at
         from petitions
         where report_id = $1
         order by id
         limit 1`,
        [id],
      );

      if (postojeca.rows[0]) {
        await client.query("commit");
        transakcija = false;

        return res.status(200).json({
          id: postojeca.rows[0].id,
          status: postojeca.rows[0].status,
          createdAt: postojeca.rows[0].created_at,
          alreadyExists: true,
        });
      }

      const podrska = await client.query(
        "select count(*)::int as broj from supports where report_id = $1",
        [id],
      );

      const brojPodrski: number = podrska.rows[0].broj;

      if (brojPodrski < prag) {
        throw new HttpGreska(409, "Prag podrške još nije dostignut");
      }

      if (prijava.rows[0].status !== "OTVOREN" && prijava.rows[0].status !== "PETICIJA") {
        throw new HttpGreska(409, "Za ovu prijavu nije moguće kreirati peticiju");
      }

      await client.query("update reports set status = 'PETICIJA' where id = $1", [id]);

      const kreirana = await client.query(
        `insert into petitions (report_id)
         values ($1)
         returning id, status, created_at`,
        [id],
      );

      await client.query("commit");
      transakcija = false;

      res.status(201).json({
        id: kreirana.rows[0].id,
        status: kreirana.rows[0].status,
        createdAt: kreirana.rows[0].created_at,
        alreadyExists: false,
      });
    } catch (e) {
      if (transakcija && client) {
        await client.query("rollback");
      }
      next(e);
    } finally {
      client?.release();
    }
  });

  // DELETE /api/reports/:id/support – povlačenje podrške.
  router.delete("/:id/support", async (req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const id = IdSema.parse(req.params.id);
      const vid = typeof req.signedCookies?.vid === "string" ? req.signedCookies.vid : undefined;

      const prijava = await pool.query("select status from reports where id = $1", [id]);

      if (!prijava.rows[0]) {
        throw new HttpGreska(404, "Prijava ne postoji");
      }

      let uklonjena = false;

      if (vid) {
        const rezultat = await pool.query(
          `delete from supports
           where report_id = $1 and session_id = $2
           returning id`,
          [id, vid],
        );

        uklonjena = (rezultat.rowCount ?? 0) > 0;
      }

      const { rows } = await pool.query(
        "select count(*)::int as broj from supports where report_id = $1",
        [id],
      );

      res.json({
        supports: rows[0].broj,
        status: prijava.rows[0].status,
        removed: uklonjena,
      });
    } catch (e) {
      next(e);
    }
  });

  return router;
}

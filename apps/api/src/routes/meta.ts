import { Router } from "express";
import type pg from "pg";
import { HttpGreska } from "../greske";

// GET /api/meta – sifarnici za formu (kategorije i općine).
export function metaRouter(pool: pg.Pool | null) {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      if (!pool) throw new HttpGreska(503, "Baza nije podešena");

      const [kategorije, opcine] = await Promise.all([
        pool.query("select id, name from categories order by id"),
        pool.query("select id, name from municipalities order by name"),
      ]);

      res.json({
        categories: kategorije.rows,
        municipalities: opcine.rows,
      });
    } catch (e) {
      next(e);
    }
  });

  return router;
}

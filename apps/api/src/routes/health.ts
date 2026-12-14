import { Router } from "express";
import type pg from "pg";
import type { HealthOdgovor } from "@komsilook/shared";

// GET /api/health: are the server and the database up?
// Open it before a demo to "wake up" the free Render server.
export function healthRouter(pool: pg.Pool | null) {
  const router = Router();
  router.get("/", async (_req, res) => {
    let db: HealthOdgovor["db"] = "nije_podesena";
    if (pool) {
      try {
        await pool.query("select 1");
        db = "ok";
      } catch (e) {
        console.error(e);
        db = "greska";
      }
    }
    const body: HealthOdgovor = { status: "ok", db, time: new Date().toISOString() };
    res.status(db === "greska" ? 503 : 200).json(body);
  });
  return router;
}

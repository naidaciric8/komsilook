import express from "express";
import type pg from "pg";
import type { Config } from "./config";
import { HttpGreska, nePostoji, obradaGresaka } from "./greske";
import { ogranicenjePoSatu } from "./middleware/rateLimit";
import { healthRouter } from "./routes/health";
import { uploadsRouter } from "./routes/uploads";
import { reportsRouter } from "./routes/reports";
import { petitionsRouter } from "./routes/petitions";
import cookieParser from "cookie-parser";
import { ensureUser, readSession } from "./middleware/session";

// Builds the Express app but does NOT start it (server.ts does that).
// This lets tests create it with different settings (e.g. a temporary folder for photos).
export function napraviApp(config: Config, pool: pg.Pool | null = null) {
  const app = express();

  // On Render/Vercel, requests pass through proxies. Without this, every user would share one IP address
  // and the rate limiter would block everyone at once. The proxy count comes from .env (TRUST_PROXY).
  app.set("trust proxy", config.TRUST_PROXY);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));

  // In production the cookie secret must come from .env; locally a fixed dev secret is fine.
  if (config.NODE_ENV === "production" && !config.SESSION_SECRET) {
    throw new Error("SESSION_SECRET mora biti podešen u produkciji.");
  }

  app.use(cookieParser(config.SESSION_SECRET ?? "razvojna-tajna-samo-za-lokalni-rad"));

  // Per-IP hourly limits for uploads, new reports and petition signatures.
  const limiti = {
    upload: ogranicenjePoSatu(
      config.RATE_LIMIT_UPLOAD_PO_SATU,
      "Previše uploada, pokušaj za sat vremena",
    ),
    prijava: ogranicenjePoSatu(
      config.RATE_LIMIT_PRIJAVA_PO_SATU,
      "Previše prijava, pokušaj za sat vremena",
    ),
    potpis: ogranicenjePoSatu(
      config.RATE_LIMIT_POTPISA_PO_SATU,
      "Previše potpisa, pokušaj za sat vremena",
    ),
  };

  app.locals.limiti = limiti;

  app.use("/api/health", healthRouter(pool));

  app.get("/api/meta", async (_req, res, next) => {
    if (!pool) {
      return next(new HttpGreska(503, "Baza podataka nije podešena."));
    }

    try {
      const [categories, municipalities, institutions] = await Promise.all([
        pool.query("SELECT id, name FROM categories ORDER BY name ASC"),
        pool.query("SELECT id, name FROM municipalities ORDER BY name ASC"),
        pool.query("SELECT id, name, email, type FROM institutions ORDER BY name ASC"),
      ]);

      res.json({
        categories: categories.rows,
        municipalities: municipalities.rows,
        institutions: institutions.rows,
      });
    } catch (error) {
      next(error);
    }
  });

  app.use(
    "/api/uploads",
    ...(pool ? [readSession(pool), ensureUser(pool, config.NODE_ENV === "production")] : []),
    uploadsRouter({
      uploadDir: config.uploadDirApsolutni,
      ogranicenje: limiti.upload,
    }),
  );

  app.use(
    "/api/reports",
    reportsRouter({
      pool,
      ogranicenje: limiti.prijava,
      prag: config.PRAG_PODRSKE,
    }),
  );

  app.use(
    "/api/petitions",
    petitionsRouter({
      pool,
      ogranicenje: limiti.potpis,
    }),
  );

  // Photos: /uploads/abc.webp. Names are random, so they can be cached for a long time.
  app.use(
    "/uploads",
    express.static(config.uploadDirApsolutni, {
      maxAge: "30d",
      immutable: true,
    }),
  );

  app.use("/api", nePostoji);
  app.use(obradaGresaka);

  return app;
}

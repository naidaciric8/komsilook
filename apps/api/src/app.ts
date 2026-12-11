import express from "express";
import type pg from "pg";
import type { Config } from "./config";
import { nePostoji, obradaGresaka } from "./greske";
import { ogranicenjePoSatu } from "./middleware/rateLimit";
import { healthRouter } from "./routes/health";
import { uploadsRouter } from "./routes/uploads";
import { reportsRouter } from "./routes/reports";
import { petitionsRouter } from "./routes/petitions";

// Builds the Express app but does NOT start it (server.ts does that).
// This lets tests create it with different settings (e.g. a temporary folder for photos).
export function napraviApp(config: Config, pool: pg.Pool | null = null) {
  const app = express();

  // On Render/Vercel, requests pass through proxies. Without this, every user would share one IP address
  // and the rate limiter would block everyone at once. The proxy count comes from .env (TRUST_PROXY).
  app.set("trust proxy", config.TRUST_PROXY);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));

  // Rate limits that Lejla uses on her routes (POST /reports and POST /petitions/:id/sign).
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
  app.use(
    "/api/uploads",
    uploadsRouter({ uploadDir: config.uploadDirApsolutni, ogranicenje: limiti.upload }),
  );
  app.use(
    "/api/reports",
    reportsRouter({ pool, ogranicenje: limiti.prijava, prag: config.PRAG_PODRSKE }),
  );
  app.use("/api/petitions", petitionsRouter({ pool, ogranicenje: limiti.potpis }));

  // Photos: /uploads/abc.webp. Names are random, so they can be cached for a long time.
  app.use(
    "/uploads",
    express.static(config.uploadDirApsolutni, { maxAge: "30d", immutable: true }),
  );

  app.use("/api", nePostoji);
  app.use(obradaGresaka);
  return app;
}

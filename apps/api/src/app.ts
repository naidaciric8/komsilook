import express from "express";
import type pg from "pg";
import type { Config } from "./config";
import { nePostoji, obradaGresaka } from "./greske";
import { ogranicenjePoSatu } from "./middleware/rateLimit";
import { healthRouter } from "./routes/health";
import { uploadsRouter } from "./routes/uploads";
import { reportsRouter } from "./routes/reports";
import { petitionsRouter } from "./routes/petitions";
import cookieParser from "cookie-parser";
// Pravi Express aplikaciju, ali je NE pokreće (to radi server.ts).
// Zato je testovi mogu napraviti s drugim postavkama (npr. privremeni folder za slike).
export function napraviApp(config: Config, pool: pg.Pool | null = null) {
  const app = express();

  // Na Renderu/Vercelu zahtjev prolazi kroz proxy. Bez ovoga bi svi korisnici imali istu IP adresu
  // i rate limit bi blokirao sve odjednom.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));
  if (config.NODE_ENV === "production" && !config.SESSION_SECRET) {
    throw new Error("SESSION_SECRET mora biti podešen u produkciji.");
  }

  app.use(cookieParser(config.SESSION_SECRET ?? "razvojna-tajna-samo-za-lokalni-rad")); // Ograničenja koja Lejla koristi na svojim rutama (POST /reports i POST /petitions/:id/sign).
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

  // Slike: /uploads/abc.webp. Nasumično ime, pa ih možemo dugo keširati.
  app.use(
    "/uploads",
    express.static(config.uploadDirApsolutni, { maxAge: "30d", immutable: true }),
  );

  app.use("/api", nePostoji);
  app.use(obradaGresaka);
  return app;
}

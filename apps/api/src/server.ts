import { resolve } from "node:path";
import { napraviApp } from "./app";
import { ucitajConfig } from "./config";
import { napraviPool } from "./db";

// Učitaj .env iz korijena projekta (ako postoji). Na Renderu se varijable postavljaju u dashboardu.
try {
  process.loadEnvFile(resolve(import.meta.dirname, "../../../.env"));
} catch {
  // nema .env fajla – koristimo zadane vrijednosti
}

const config = ucitajConfig();
const pool = napraviPool(config.DATABASE_URL);
const app = napraviApp(config, pool);

app.listen(config.PORT, () => {
  console.log(`API radi na http://localhost:${config.PORT}  (provjera: /api/health)`);
});

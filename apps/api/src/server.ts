import { resolve } from "node:path";
import { napraviApp } from "./app";
import { ucitajConfig } from "./config";
import { napraviPool } from "./db";

// Load .env from the project root (if it exists). On Render, variables are set in the dashboard.
try {
  process.loadEnvFile(resolve(import.meta.dirname, "../../../.env"));
} catch {
  // no .env file: use the defaults
}

const config = ucitajConfig();
const pool = napraviPool(config.DATABASE_URL);
const app = napraviApp(config, pool);

app.listen(config.PORT, () => {
  console.log(`API running at http://localhost:${config.PORT}  (check: /api/health)`);
});

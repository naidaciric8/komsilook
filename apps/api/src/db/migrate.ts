import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { ucitajConfig } from "../config";
import { napraviPool } from "../db";

const here = dirname(fileURLToPath(import.meta.url));

try {
  process.loadEnvFile(resolve(here, "../../../../.env"));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
    console.error("Greška pri učitavanju .env fajla:", error);
    process.exitCode = 1;
  }
}

const config = ucitajConfig();
const pool = napraviPool(config.DATABASE_URL);

if (!pool) {
  throw new Error("DATABASE_URL nije podešen u .env fajlu.");
}

try {
  const sql = await readFile(resolve(here, "migrations/001_phase1.sql"), "utf8");

  await pool.query(sql);
  console.log("Phase 1 migracija uspješno izvršena.");
} catch (error) {
  console.error("Greška pri migraciji:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}

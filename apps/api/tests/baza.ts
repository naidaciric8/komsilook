import { readFile } from "node:fs/promises";
import pg from "pg";

// Tests that need a database read TEST_DATABASE_URL (not DATABASE_URL), so they can never
// touch the Neon database from someone's .env by accident.
// Locally: `npm run db:up`, then put TEST_DATABASE_URL in .env (see .env.example).
try {
  process.loadEnvFile(new URL("../../../.env", import.meta.url));
} catch {
  // no .env: fine, the variable may come from the shell or CI
}
const URL_BAZE = process.env.TEST_DATABASE_URL;

export const imaBazu = Boolean(URL_BAZE);

// In CI a missing database must fail loudly, not quietly skip half of the tests.
if (!imaBazu && process.env.CI) {
  throw new Error("TEST_DATABASE_URL is not set in CI");
}

// Every test file gets its own Postgres schema (e.g. "test_reports") with the real tables from
// docs/schema.sql. Vitest runs test files in parallel, and separate schemas keep their rows apart.
export async function napraviTestnuBazu(ime: string) {
  if (!URL_BAZE) throw new Error("TEST_DATABASE_URL is not set");
  if (!/^test_[a-z_]+$/.test(ime)) throw new Error(`Bad schema name: ${ime}`);

  const admin = new pg.Client({ connectionString: URL_BAZE });
  await admin.connect();
  await admin.query(`drop schema if exists ${ime} cascade; create schema ${ime};`);
  await admin.end();

  // search_path makes "reports" mean "test_reports.reports" for every connection in this pool.
  const pool = new pg.Pool({
    connectionString: URL_BAZE,
    options: `-c search_path=${ime}`,
    max: 10,
  });
  const sema = await readFile(new URL("../../../docs/schema.sql", import.meta.url), "utf8");
  await pool.query(sema);

  return {
    pool,
    // Empties the tables (and resets ids to 1) but keeps categories and municipalities.
    async isprazni() {
      await pool.query(
        "truncate signatures, petitions, supports, report_photos, reports restart identity cascade",
      );
    },
    async zatvori() {
      await pool.end();
      const c = new pg.Client({ connectionString: URL_BAZE });
      await c.connect();
      await c.query(`drop schema if exists ${ime} cascade`);
      await c.end();
    },
  };
}

// Inserts a report straight into the database (faster than going through POST in every test).
export async function ubaciPrijavu(
  pool: pg.Pool,
  podaci: { title?: string; status?: string; createdAt?: string } = {},
): Promise<number> {
  const { rows } = await pool.query(
    `insert into reports (title, description, category_id, municipality_id, lat, lng, status, created_at)
     values ($1, 'Opis problema za test', 1, 1, 43.856, 18.413, $2, coalesce($3::timestamptz, now()))
     returning id`,
    [podaci.title ?? "Rupa na cesti", podaci.status ?? "OTVOREN", podaci.createdAt ?? null],
  );
  return rows[0].id;
}

// Inserts a report that already has a petition. Returns the petition id.
export async function ubaciPeticiju(pool: pg.Pool, status = "AKTIVNA"): Promise<number> {
  const reportId = await ubaciPrijavu(pool, { status: "PETICIJA" });
  const { rows } = await pool.query(
    "insert into petitions (report_id, status) values ($1, $2) returning id",
    [reportId, status],
  );
  return rows[0].id;
}

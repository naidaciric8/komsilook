import pg from "pg";

// One connection pool for the whole server.
// Lejla can attach Drizzle to it: drizzle(pool) from "drizzle-orm/node-postgres".
export function napraviPool(databaseUrl: string | undefined): pg.Pool | null {
  if (!databaseUrl) return null;
  return new pg.Pool({
    connectionString: databaseUrl,
    max: 10,
    // Neon requires SSL, local Docker does not.
    ssl: databaseUrl.includes("neon.tech") ? { rejectUnauthorized: true } : undefined,
  });
}

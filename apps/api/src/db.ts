import pg from "pg";

// Jedna "bazenska" konekcija (pool) za cijeli server.
// Lejla na ovo kači Drizzle: drizzle(pool) iz "drizzle-orm/node-postgres".
export function napraviPool(databaseUrl: string | undefined): pg.Pool | null {
  if (!databaseUrl) return null;
  return new pg.Pool({
    connectionString: databaseUrl,
    max: 10,
    // Neon traži SSL, lokalni Docker ne.
    ssl: databaseUrl.includes("neon.tech") ? { rejectUnauthorized: true } : undefined,
  });
}

import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type pg from "pg";
import { napraviApp } from "../src/app";
import { testConfig } from "./pomocne";

function napraviPool() {
  const query = vi.fn(async (sql: string, _values?: unknown[]) => {
    if (sql.includes("SELECT id FROM users")) {
      return { rows: [] };
    }

    if (sql.includes("INSERT INTO users")) {
      return { rows: [] };
    }

    if (sql.includes("UPDATE users")) {
      return { rows: [] };
    }

    if (sql.includes("select status from petitions")) {
      return { rows: [{ status: "AKTIVNA" }] };
    }

    if (sql.includes("insert into petition_signatures")) {
      return { rows: [] };
    }

    if (sql.includes("select count(*)::int as broj")) {
      return { rows: [{ broj: 1 }] };
    }

    return { rows: [] };
  });

  return { query } as unknown as pg.Pool;
}

const dobarPotpis = {
  fullName: "Test Korisnik",
  email: "test@example.com",
  municipalityId: 1,
  comment: "Testni komentar",
};

describe("POST /api/petitions/:id/sign", () => {
  it("kreira anonimnu sesiju i prihvata ispravan potpis", async () => {
    const pool = napraviPool();
    const app = napraviApp(await testConfig(), pool);

    const res = await request(app).post("/api/petitions/1/sign").send(dobarPotpis);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ signatures: 1 });

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO users"),
      expect.any(Array),
    );

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("insert into petition_signatures"),
      expect.arrayContaining([
        expect.any(String),
        1,
        "Test Korisnik",
        "test@example.com",
        1,
        "Testni komentar",
      ]),
    );

    expect(res.headers["set-cookie"]).toBeDefined();
  });

  it("odbija neispravan email", async () => {
    const pool = napraviPool();
    const app = napraviApp(await testConfig(), pool);

    const res = await request(app)
      .post("/api/petitions/1/sign")
      .send({ ...dobarPotpis, email: "nije-email" });

    expect(res.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalledWith(
      expect.stringContaining("insert into petition_signatures"),
      expect.anything(),
    );
  });

  it("odbija peticiju koja ne postoji", async () => {
    const pool = napraviPool();
    pool.query = vi.fn(async (sql: string) => {
      if (sql.includes("SELECT id FROM users")) {
        return { rows: [] };
      }

      return { rows: [] };
    }) as unknown as typeof pool.query;

    const app = napraviApp(await testConfig(), pool);

    const res = await request(app).post("/api/petitions/999/sign").send(dobarPotpis);

    expect(res.status).toBe(404);
  });

  it("odbija potpisivanje zatvorene peticije", async () => {
    const pool = napraviPool();

    pool.query = vi.fn(async (sql: string) => {
      if (sql.includes("SELECT id FROM users")) {
        return { rows: [] };
      }

      if (sql.includes("select status from petitions")) {
        return { rows: [{ status: "ZAVRSENA" }] };
      }

      return { rows: [] };
    }) as unknown as typeof pool.query;

    const app = napraviApp(await testConfig(), pool);

    const res = await request(app).post("/api/petitions/1/sign").send(dobarPotpis);

    expect(res.status).toBe(409);
  });
});

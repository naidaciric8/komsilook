import request from "supertest";
import { describe, expect, it } from "vitest";
import { napraviApp } from "../src/app";
import { testConfig } from "./pomocne";

describe("GET /api/health", () => {
  it("radi i bez baze", async () => {
    const res = await request(napraviApp(await testConfig())).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", db: "nije_podesena" });
  });

  it("nepostojeća API ruta vrati 404 u istom JSON obliku", async () => {
    const res = await request(napraviApp(await testConfig())).get("/api/nema-me");
    expect(res.status).toBe(404);
    expect(res.body.greska).toBe("Ruta ne postoji");
  });
});

import request from "supertest";
import { describe, expect, it } from "vitest";
import { napraviApp } from "../src/app";
import { testConfig } from "./pomocne";

describe("GET /api/health", () => {
  it("works without a database", async () => {
    const res = await request(napraviApp(await testConfig())).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", db: "nije_podesena" });
  });

  it("trust proxy comes from TRUST_PROXY, not a fixed number", async () => {
    // Vercel and Render are two proxies in front of the API. If this were fixed to 1,
    // every visitor would look like Vercel's IP and the rate limiter would block everyone at once.
    const app = napraviApp(await testConfig({ TRUST_PROXY: "2" }));
    expect(app.get("trust proxy")).toBe(2);
  });

  it("an unknown API route returns 404 in the same JSON shape", async () => {
    const res = await request(napraviApp(await testConfig())).get("/api/nema-me");
    expect(res.status).toBe(404);
    expect(res.body.greska).toBe("Ruta ne postoji");
  });
});

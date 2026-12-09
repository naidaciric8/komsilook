import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { napraviApp } from "../src/app";
import { imaBazu, napraviTestnuBazu } from "./baza";
import { testConfig } from "./pomocne";

describe.skipIf(!imaBazu)("GET /api/meta", () => {
  let baza: Awaited<ReturnType<typeof napraviTestnuBazu>>;

  beforeAll(async () => {
    baza = await napraviTestnuBazu("test_meta");
  });
  afterAll(() => baza.zatvori());

  it("returns the 3 categories and the 9 municipalities, municipalities sorted by name", async () => {
    const res = await request(napraviApp(await testConfig(), baza.pool)).get("/api/meta");

    expect(res.status).toBe(200);
    expect(res.body.categories).toHaveLength(3);
    expect(res.body.municipalities).toHaveLength(9);
    const imena = res.body.municipalities.map((o: { name: string }) => o.name);
    expect(imena).toEqual([...imena].sort((a, b) => a.localeCompare(b, "bs")));
    expect(res.body.municipalities[0]).toEqual({ id: 1, name: "Centar" });
  });

  it("without a database it answers 503 instead of crashing", async () => {
    const res = await request(napraviApp(await testConfig())).get("/api/meta");
    expect(res.status).toBe(503);
  });
});

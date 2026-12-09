import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { napraviApp } from "../src/app";
import { imaBazu, napraviTestnuBazu, ubaciPrijavu } from "./baza";
import { testConfig } from "./pomocne";

const dobraPrijava = {
  title: "Rupa na cesti",
  description: "Velika rupa kod tramvajske stanice, opasno za auta.",
  categoryId: 1,
  municipalityId: 1,
  location: { lat: 43.8563, lng: 18.4131 },
};

describe.skipIf(!imaBazu)("/api/reports", () => {
  let baza: Awaited<ReturnType<typeof napraviTestnuBazu>>;
  let app: ReturnType<typeof napraviApp>;

  beforeAll(async () => {
    baza = await napraviTestnuBazu("test_reports");
    app = napraviApp(await testConfig(), baza.pool);
  });
  beforeEach(() => baza.isprazni());
  afterAll(() => baza.zatvori());

  it("POST saves a valid report with its photos, and GET /:id returns it", async () => {
    const foto = "/uploads/0b8f1c2e-1111-4222-8333-944455556666.webp";
    const res = await request(app)
      .post("/api/reports")
      .send({ ...dobraPrijava, photoUrls: [foto] });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, status: "OTVOREN" });

    const detalj = await request(app).get(`/api/reports/${res.body.id}`);
    expect(detalj.status).toBe(200);
    expect(detalj.body).toMatchObject({
      title: "Rupa na cesti",
      category: "Rupa na cesti",
      municipality: "Centar",
      location: dobraPrijava.location,
      photoUrls: [foto],
    });
  });

  it("a bad form returns 400 with a message for each wrong field, and saves nothing", async () => {
    const res = await request(app)
      .post("/api/reports")
      .send({ ...dobraPrijava, title: "Ru", description: "" });

    expect(res.status).toBe(400);
    expect(res.body.polja.title).toMatch(/5 znakova/);
    expect(res.body.polja.description).toBeTruthy();
    const { rows } = await baza.pool.query("select count(*)::int as n from reports");
    expect(rows[0].n).toBe(0);
  });

  it("a location outside Sarajevo Canton (Mostar) returns 400 on the location field", async () => {
    const res = await request(app)
      .post("/api/reports")
      .send({ ...dobraPrijava, location: { lat: 43.343, lng: 17.807 } });

    expect(res.status).toBe(400);
    expect(res.body.polja.location).toMatch(/Kantonu Sarajevo/);
  });

  it("an unknown category returns 400 on categoryId", async () => {
    const res = await request(app)
      .post("/api/reports")
      .send({ ...dobraPrijava, categoryId: 999 });

    expect(res.status).toBe(400);
    expect(res.body.polja).toHaveProperty("categoryId");
  });

  it("an unknown municipality returns 400 on municipalityId (not on categoryId)", async () => {
    const res = await request(app)
      .post("/api/reports")
      .send({ ...dobraPrijava, municipalityId: 999 });

    expect(res.status).toBe(400);
    expect(res.body.polja).toHaveProperty("municipalityId");
    expect(res.body.polja).not.toHaveProperty("categoryId");
  });

  it("GET returns the newest reports first, with category and municipality names", async () => {
    await ubaciPrijavu(baza.pool, { title: "Starija prijava", createdAt: "2026-12-01T10:00:00Z" });
    await ubaciPrijavu(baza.pool, { title: "Novija prijava", createdAt: "2026-12-05T10:00:00Z" });

    const res = await request(app).get("/api/reports");

    expect(res.status).toBe(200);
    expect(res.body.map((p: { title: string }) => p.title)).toEqual([
      "Novija prijava",
      "Starija prijava",
    ]);
    expect(res.body[0]).toMatchObject({
      category: "Rupa na cesti",
      municipality: "Centar",
      photoUrl: null,
      location: { lat: 43.856, lng: 18.413 },
    });
  });

  it("GET /:id returns 404 for a missing report and 400 for an id that is not a number", async () => {
    expect((await request(app).get("/api/reports/999")).status).toBe(404);
    expect((await request(app).get("/api/reports/abc")).status).toBe(400);
  });
});

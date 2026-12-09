import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { napraviApp } from "../src/app";
import { imaBazu, napraviTestnuBazu, ubaciPeticiju } from "./baza";
import { testConfig } from "./pomocne";

const potpis = { fullName: "Naida Ćirić", email: "naida@mail.com", municipalityId: 1 };

describe.skipIf(!imaBazu)("/api/petitions", () => {
  let baza: Awaited<ReturnType<typeof napraviTestnuBazu>>;
  let app: ReturnType<typeof napraviApp>;

  beforeAll(async () => {
    baza = await napraviTestnuBazu("test_petitions");
    app = napraviApp(await testConfig(), baza.pool);
  });
  beforeEach(() => baza.isprazni());
  afterAll(() => baza.zatvori());

  it("GET returns the petition with its report and only the NUMBER of signatures", async () => {
    const id = await ubaciPeticiju(baza.pool);
    await request(app).post(`/api/petitions/${id}/sign`).send(potpis).expect(201);

    const res = await request(app).get(`/api/petitions/${id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id,
      status: "AKTIVNA",
      signatures: 1,
      report: { title: "Rupa na cesti", municipality: "Centar" },
    });
    // Privacy: names and emails of signers never leave the server.
    expect(JSON.stringify(res.body)).not.toContain("naida@mail.com");
    expect(JSON.stringify(res.body)).not.toContain("Ćirić");
  });

  it("signing returns 201 and the new count; the same email again (other letter case) returns 409", async () => {
    const id = await ubaciPeticiju(baza.pool);

    const prvi = await request(app).post(`/api/petitions/${id}/sign`).send(potpis);
    const drugi = await request(app)
      .post(`/api/petitions/${id}/sign`)
      .send({ ...potpis, email: "  Naida@MAIL.com " });

    expect(prvi.status).toBe(201);
    expect(prvi.body).toEqual({ signatures: 1 });
    expect(drugi.status).toBe(409);
    expect(drugi.body.polja.email).toBeTruthy();
  });

  it("a bad email or a missing surname returns 400 on that field", async () => {
    const id = await ubaciPeticiju(baza.pool);

    const losEmail = await request(app)
      .post(`/api/petitions/${id}/sign`)
      .send({ ...potpis, email: "abc" });
    const samoIme = await request(app)
      .post(`/api/petitions/${id}/sign`)
      .send({ ...potpis, fullName: "Naida" });

    expect(losEmail.status).toBe(400);
    expect(losEmail.body.polja).toHaveProperty("email");
    expect(samoIme.status).toBe(400);
    expect(samoIme.body.polja).toHaveProperty("fullName");
  });

  it("an unknown municipality returns 400 on municipalityId", async () => {
    const id = await ubaciPeticiju(baza.pool);
    const res = await request(app)
      .post(`/api/petitions/${id}/sign`)
      .send({ ...potpis, municipalityId: 999 });

    expect(res.status).toBe(400);
    expect(res.body.polja).toHaveProperty("municipalityId");
  });

  it("a petition that is no longer active (already submitted) returns 409", async () => {
    const id = await ubaciPeticiju(baza.pool, "PREDANA");
    const res = await request(app).post(`/api/petitions/${id}/sign`).send(potpis);
    expect(res.status).toBe(409);
  });

  it("a missing petition returns 404 for GET and for signing", async () => {
    expect((await request(app).get("/api/petitions/999")).status).toBe(404);
    expect((await request(app).post("/api/petitions/999/sign").send(potpis)).status).toBe(404);
  });
});

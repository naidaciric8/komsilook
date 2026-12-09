import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { napraviApp } from "../src/app";
import { imaBazu, napraviTestnuBazu, ubaciPrijavu } from "./baza";
import { testConfig } from "./pomocne";

// Every request(app) without a cookie is a NEW visitor.
// request.agent(app) keeps its cookies, so it is ONE visitor making several requests.

describe.skipIf(!imaBazu)("POST /api/reports/:id/support", () => {
  let baza: Awaited<ReturnType<typeof napraviTestnuBazu>>;
  let app: ReturnType<typeof napraviApp>;
  const PRAG = 3;

  beforeAll(async () => {
    baza = await napraviTestnuBazu("test_support");
    app = napraviApp(
      await testConfig({ PRAG_PODRSKE: String(PRAG), RATE_LIMIT_POTPISA_PO_SATU: "100" }),
      baza.pool,
    );
  });
  beforeEach(() => baza.isprazni());
  afterAll(() => baza.zatvori());

  it("the same visitor supporting twice is counted once", async () => {
    const id = await ubaciPrijavu(baza.pool);
    const posjetilac = request.agent(app);

    const prvi = await posjetilac.post(`/api/reports/${id}/support`);
    const drugi = await posjetilac.post(`/api/reports/${id}/support`);

    expect(prvi.status).toBe(201);
    expect(prvi.body).toMatchObject({ supports: 1, alreadySupported: false });
    expect(drugi.status).toBe(200);
    expect(drugi.body).toMatchObject({ supports: 1, alreadySupported: true });
  });

  it("the visitor cookie is signed, httpOnly and SameSite=Lax", async () => {
    const id = await ubaciPrijavu(baza.pool);
    const res = await request(app).post(`/api/reports/${id}/support`);

    const kolacic = String(res.headers["set-cookie"]);
    // "s%3A" = "s:", the prefix cookie-parser puts on signed cookies
    expect(kolacic).toMatch(/^vid=s%3A/);
    expect(kolacic).toMatch(/HttpOnly/);
    expect(kolacic).toMatch(/SameSite=Lax/);
  });

  it("a faked cookie is ignored: the server issues a new one instead of trusting it", async () => {
    const id = await ubaciPrijavu(baza.pool);
    const posjetilac = request.agent(app);
    await posjetilac.post(`/api/reports/${id}/support`);
    const { rows } = await baza.pool.query("select session_id from supports");
    const pravId: string = rows[0].session_id;

    // Someone copies the visitor's id but cannot produce the signature.
    const res = await request(app)
      .post(`/api/reports/${id}/support`)
      .set("Cookie", `vid=s%3A${pravId}.lazni-potpis`);

    expect(res.headers["set-cookie"]).toBeDefined();
    expect(String(res.headers["set-cookie"])).not.toContain(pravId);
  });

  it("8 visitors clicking at the same moment give exactly 8 supports", async () => {
    const id = await ubaciPrijavu(baza.pool);

    const odgovori = await Promise.all(
      Array.from({ length: 8 }, () => request(app).post(`/api/reports/${id}/support`)),
    );

    expect(odgovori.every((r) => r.status === 201)).toBe(true);
    const { rows } = await baza.pool.query(
      "select count(*)::int as n from supports where report_id = $1",
      [id],
    );
    expect(rows[0].n).toBe(8);
  });

  it("reaching the threshold turns the report into exactly one petition, even with parallel clicks", async () => {
    const id = await ubaciPrijavu(baza.pool);

    // Two visitors, still below the threshold of 3
    for (let i = 0; i < PRAG - 1; i++) {
      const r = await request(app).post(`/api/reports/${id}/support`);
      expect(r.body.status).toBe("OTVOREN");
    }
    // Then 4 at once: all of them see 3 or more supports
    const odgovori = await Promise.all(
      Array.from({ length: 4 }, () => request(app).post(`/api/reports/${id}/support`)),
    );

    expect(odgovori.every((r) => r.body.status === "PETICIJA")).toBe(true);
    const prijava = await baza.pool.query("select status from reports where id = $1", [id]);
    expect(prijava.rows[0].status).toBe("PETICIJA");
    const peticije = await baza.pool.query(
      "select count(*)::int as n from petitions where report_id = $1",
      [id],
    );
    expect(peticije.rows[0].n).toBe(1);
  });

  it("supporting a report that does not exist returns 404", async () => {
    const res = await request(app).post("/api/reports/999/support");
    expect(res.status).toBe(404);
  });
});

describe.skipIf(!imaBazu)("rate limit on supports", () => {
  let baza: Awaited<ReturnType<typeof napraviTestnuBazu>>;

  beforeAll(async () => {
    baza = await napraviTestnuBazu("test_support_limit");
  });
  afterAll(() => baza.zatvori());

  // Without a cookie every request is a "new visitor", so a script could push any report
  // over the threshold. The per-IP limit is what stops that.
  it("after the hourly limit, the same IP gets 429 and the support is not counted", async () => {
    const app = napraviApp(await testConfig({ RATE_LIMIT_POTPISA_PO_SATU: "2" }), baza.pool);
    const id = await ubaciPrijavu(baza.pool);

    await request(app).post(`/api/reports/${id}/support`).expect(201);
    await request(app).post(`/api/reports/${id}/support`).expect(201);
    const treci = await request(app).post(`/api/reports/${id}/support`);

    expect(treci.status).toBe(429);
    const { rows } = await baza.pool.query("select count(*)::int as n from supports");
    expect(rows[0].n).toBe(2);
  });
});

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import exifr from "exifr";
import sharp from "sharp";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { napraviApp } from "../src/app";
import { obicnaSlika, slikaSaGps, testConfig } from "./pomocne";

describe("POST /api/uploads", () => {
  it("photo with GPS in Sarajevo: returns the location, saves WebP without EXIF", async () => {
    const config = await testConfig();
    const app = napraviApp(config);
    const slika = await slikaSaGps(43.8563, 18.4131);

    // Make sure the test photo really has GPS (otherwise the test would prove nothing).
    expect(await exifr.gps(slika)).toBeTruthy();

    const res = await request(app)
      .post("/api/uploads")
      .attach("photo", slika, { filename: "rupa.jpg", contentType: "image/jpeg" });

    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/[a-f0-9-]+\.webp$/);
    expect(res.body.gps.lat).toBeCloseTo(43.8563, 3);
    expect(res.body.gps.lng).toBeCloseTo(18.4131, 3);
    expect(res.body.gpsInCanton).toBe(true);

    // The saved file: WebP, no GPS and no phone model.
    const ime = res.body.url.replace("/uploads/", "");
    const snimljena = await readFile(join(config.uploadDirApsolutni, ime));
    const meta = await sharp(snimljena).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(await exifr.gps(snimljena).catch(() => undefined)).toBeFalsy();

    // The photo can be opened via /uploads/...
    const get = await request(app).get(res.body.url);
    expect(get.status).toBe(200);
  });

  it("photo taken outside the canton (Mostar): returns GPS, but gpsInCanton = false", async () => {
    const app = napraviApp(await testConfig());
    const res = await request(app)
      .post("/api/uploads")
      .attach("photo", await slikaSaGps(43.343, 17.807), {
        filename: "mostar.jpg",
        contentType: "image/jpeg",
      });
    expect(res.status).toBe(201);
    expect(res.body.gps).not.toBeNull();
    expect(res.body.gpsInCanton).toBe(false);
  });

  it("PNG without GPS: works, gps = null", async () => {
    const app = napraviApp(await testConfig());
    const res = await request(app)
      .post("/api/uploads")
      .attach("photo", await obicnaSlika("png"), { filename: "a.png", contentType: "image/png" });
    expect(res.status).toBe(201);
    expect(res.body.gps).toBeNull();
    expect(res.body.gpsInCanton).toBe(false);
  });

  it("a large photo is resized to at most 1600 px", async () => {
    const app = napraviApp(await testConfig());
    const res = await request(app)
      .post("/api/uploads")
      .attach("photo", await obicnaSlika("jpeg", 4000, 3000), {
        filename: "velika.jpg",
        contentType: "image/jpeg",
      });
    expect(res.status).toBe(201);
    expect(res.body.width).toBe(1600);
    expect(res.body.height).toBe(1200);
  });

  it("a text file renamed to .jpg: 400 'Fajl nije slika'", async () => {
    const app = napraviApp(await testConfig());
    const res = await request(app)
      .post("/api/uploads")
      .attach("photo", Buffer.from("ovo nije slika"), {
        filename: "lazna.jpg",
        contentType: "image/jpeg",
      });
    expect(res.status).toBe(400);
    expect(res.body.polja.photo).toBe("Fajl nije slika");
  });

  it("PDF: 400 based on the file type alone", async () => {
    const app = napraviApp(await testConfig());
    const res = await request(app).post("/api/uploads").attach("photo", Buffer.from("%PDF-1.4"), {
      filename: "a.pdf",
      contentType: "application/pdf",
    });
    expect(res.status).toBe(400);
    expect(res.body.polja.photo).toMatch(/JPG/);
  });

  it("no file: 400", async () => {
    const app = napraviApp(await testConfig());
    const res = await request(app).post("/api/uploads");
    expect(res.status).toBe(400);
    expect(res.body.polja.photo).toBe("Izaberi sliku");
  });

  it("over 5 MB: 413", async () => {
    const app = napraviApp(await testConfig());
    const res = await request(app)
      .post("/api/uploads")
      .attach("photo", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "ogromna.jpg",
        contentType: "image/jpeg",
      });
    expect(res.status).toBe(413);
  });

  it("rate limit: the third upload in an hour returns 429 when the limit is 2", async () => {
    const app = napraviApp(await testConfig({ RATE_LIMIT_UPLOAD_PO_SATU: "2" }));
    const slika = await obicnaSlika("png");
    const posalji = () =>
      request(app)
        .post("/api/uploads")
        .attach("photo", slika, { filename: "a.png", contentType: "image/png" });
    expect((await posalji()).status).toBe(201);
    expect((await posalji()).status).toBe(201);
    const treci = await posalji();
    expect(treci.status).toBe(429);
    expect(treci.body.greska).toMatch(/Previše/);
  });
});

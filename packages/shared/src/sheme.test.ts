import { describe, expect, it } from "vitest";
import { NovaPrijavaSema, PotpisSema, poljaIzZodGreske, uKantonuSarajevo } from "./index";

const dobraPrijava = {
  title: "Rupa na cesti",
  description: "Velika rupa kod tramvajske stanice, opasno za auta.",
  categoryId: "1",
  municipalityId: 2,
  location: { lat: 43.8563, lng: 18.4131 },
};

describe("NovaPrijavaSema", () => {
  it("accepts a valid report and converts IDs from strings to numbers", () => {
    const r = NovaPrijavaSema.parse(dobraPrijava);
    expect(r.categoryId).toBe(1);
    expect(r.photoUrls).toEqual([]);
  });

  it("a short title returns an error on the title field", () => {
    const r = NovaPrijavaSema.safeParse({ ...dobraPrijava, title: "Ru" });
    expect(r.success).toBe(false);
    if (!r.success) expect(poljaIzZodGreske(r.error).title).toMatch(/barem 5/);
  });

  it("rejects a location outside Sarajevo Canton (Mostar)", () => {
    const r = NovaPrijavaSema.safeParse({
      ...dobraPrijava,
      location: { lat: 43.343, lng: 17.807 },
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(poljaIzZodGreske(r.error).location).toMatch(/Kantonu/);
  });

  it("rejects more than 3 photos and a suspicious photo URL", () => {
    const url = "/uploads/0b8f1c2e-1111-4222-8333-944455556666.webp";
    expect(
      NovaPrijavaSema.safeParse({ ...dobraPrijava, photoUrls: [url, url, url, url] }).success,
    ).toBe(false);
    expect(
      NovaPrijavaSema.safeParse({ ...dobraPrijava, photoUrls: ["javascript:alert(1)"] }).success,
    ).toBe(false);
    expect(NovaPrijavaSema.safeParse({ ...dobraPrijava, photoUrls: [url] }).success).toBe(true);
  });
});

describe("PotpisSema", () => {
  it("stores the email in lowercase", () => {
    const r = PotpisSema.parse({
      fullName: "Naida Ćirić",
      email: "  Naida@Mail.COM ",
      municipalityId: 1,
    });
    expect(r.email).toBe("naida@mail.com");
  });

  it("requires both first and last name", () => {
    const r = PotpisSema.safeParse({ fullName: "Naida", email: "n@m.com", municipalityId: 1 });
    expect(r.success).toBe(false);
  });
});

describe("uKantonuSarajevo", () => {
  it("Ilidža and Ilijaš are inside, Zenica is not", () => {
    expect(uKantonuSarajevo({ lat: 43.83, lng: 18.31 })).toBe(true);
    expect(uKantonuSarajevo({ lat: 43.95, lng: 18.27 })).toBe(true);
    expect(uKantonuSarajevo({ lat: 44.2, lng: 17.91 })).toBe(false);
  });
});

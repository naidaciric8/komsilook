import { z } from "zod";
import { MAX_SLIKA_PO_PRIJAVI } from "./konstante";
import { LokacijaSema } from "./lokacija";

// ID iz šifarnika (kategorija, općina). Iz forme često stigne kao string, pa ga pretvaramo u broj.
export const IdSema = z.coerce
  .number({ error: "Izaberi vrijednost iz liste" })
  .int({ error: "Izaberi vrijednost iz liste" })
  .positive({ error: "Izaberi vrijednost iz liste" });

// URL slike koji je vratio POST /api/uploads (lokalno "/uploads/....webp", na deployu Cloudinary https URL).
export const UrlSlikeSema = z
  .string()
  .regex(/^(\/uploads\/[a-f0-9-]+\.webp|https:\/\/\S+)$/, { error: "Neispravan URL slike" });

// Šta forma šalje na POST /api/reports.
export const NovaPrijavaSema = z.object({
  title: z
    .string({ error: "Naslov je obavezan" })
    .trim()
    .min(5, { error: "Naslov mora imati barem 5 znakova" })
    .max(120, { error: "Naslov može imati najviše 120 znakova" }),
  description: z
    .string({ error: "Opis je obavezan" })
    .trim()
    .min(10, { error: "Opiši problem u barem 10 znakova" })
    .max(2000, { error: "Opis može imati najviše 2000 znakova" }),
  categoryId: IdSema,
  municipalityId: IdSema,
  location: LokacijaSema,
  photoUrls: z
    .array(UrlSlikeSema)
    .max(MAX_SLIKA_PO_PRIJAVI, { error: `Najviše ${MAX_SLIKA_PO_PRIJAVI} slike` })
    .default([]),
});

// z.input = kako izgleda prije validacije (forma), z.output = poslije (server).
export type NovaPrijavaUlaz = z.input<typeof NovaPrijavaSema>;
export type NovaPrijava = z.output<typeof NovaPrijavaSema>;

// Query parametri za GET /api/reports/nearby?lat=&lng=
export const BlizuSema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

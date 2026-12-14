import { z } from "zod";
import { MAX_SLIKA_PO_PRIJAVI } from "./konstante";
import { LokacijaSema } from "./lokacija";

// ID from a lookup table (category, municipality). Forms often send it as a string, so it is coerced to a number.
export const IdSema = z.coerce
  .number({ error: "Izaberi vrijednost iz liste" })
  .int({ error: "Izaberi vrijednost iz liste" })
  .positive({ error: "Izaberi vrijednost iz liste" });

// Photo URL returned by POST /api/uploads ("/uploads/....webp" locally, a Cloudinary https URL in production).
export const UrlSlikeSema = z
  .string()
  .regex(/^(\/uploads\/[a-f0-9-]+\.webp|https:\/\/\S+)$/, { error: "Neispravan URL slike" });

// What the form sends to POST /api/reports.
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

// z.input = the shape before validation (form), z.output = after it (server).
export type NovaPrijavaUlaz = z.input<typeof NovaPrijavaSema>;
export type NovaPrijava = z.output<typeof NovaPrijavaSema>;

// Query parameters for GET /api/reports/nearby?lat=&lng=
export const BlizuSema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

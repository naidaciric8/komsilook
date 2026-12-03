import { z } from "zod";
import { IdSema } from "./prijava";

// Šta se šalje na POST /api/petitions/:id/sign.
export const PotpisSema = z.object({
  fullName: z
    .string({ error: "Ime i prezime su obavezni" })
    .trim()
    .min(3, { error: "Upiši ime i prezime" })
    .max(100, { error: "Najviše 100 znakova" })
    .refine((s) => s.includes(" "), { error: "Upiši i ime i prezime" }),
  // Email spremamo malim slovima, pa "Naida@Mail.com" i "naida@mail.com" ne mogu potpisati dvaput.
  email: z
    .string({ error: "Email je obavezan" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Email nije ispravan" })),
  municipalityId: IdSema,
  comment: z
    .string()
    .trim()
    .max(500, { error: "Komentar može imati najviše 500 znakova" })
    .optional(),
});

export type PotpisUlaz = z.input<typeof PotpisSema>;
export type Potpis = z.output<typeof PotpisSema>;

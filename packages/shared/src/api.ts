import type { z } from "zod";
import type { Lokacija } from "./lokacija";

// Shape of every error the API returns. "polja" says which message belongs to which form field.
export type GreskaOdgovor = {
  greska: string;
  polja?: Record<string, string>;
};

// Turns a Zod error into { "title": "Naslov je obavezan", "location": "..." }.
// Keeps the first message per field, because the form shows one message next to each field.
export function poljaIzZodGreske(error: z.ZodError): Record<string, string> {
  const polja: Record<string, string> = {};
  for (const issue of error.issues) {
    const kljuc = issue.path.length > 0 ? issue.path.join(".") : "_";
    if (!(kljuc in polja)) polja[kljuc] = issue.message;
  }
  return polja;
}

// Response of POST /api/uploads.
export type UploadOdgovor = {
  url: string;
  width: number;
  height: number;
  // GPS from the photo, if the phone stored it. The form uses it to drop a pin on the map.
  gps: Lokacija | null;
  // false when the photo was taken outside the canton (e.g. an old holiday photo).
  gpsInCanton: boolean;
};

export type HealthOdgovor = {
  status: "ok";
  db: "ok" | "greska" | "nije_podesena";
  time: string;
};

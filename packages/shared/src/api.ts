import type { z } from "zod";
import type { Lokacija } from "./lokacija";

// Oblik svake greške koju API vrati. "polja" kaže koja poruka ide uz koje polje forme.
export type GreskaOdgovor = {
  greska: string;
  polja?: Record<string, string>;
};

// Pretvori Zod grešku u { "title": "Naslov je obavezan", "location": "..." }.
// Uzima prvu poruku za svako polje, jer forma uz polje prikazuje jednu poruku.
export function poljaIzZodGreske(error: z.ZodError): Record<string, string> {
  const polja: Record<string, string> = {};
  for (const issue of error.issues) {
    const kljuc = issue.path.length > 0 ? issue.path.join(".") : "_";
    if (!(kljuc in polja)) polja[kljuc] = issue.message;
  }
  return polja;
}

// Odgovor na POST /api/uploads.
export type UploadOdgovor = {
  url: string;
  width: number;
  height: number;
  // GPS iz fotografije, ako ga je telefon upisao. Forma s njim postavi pin na mapu.
  gps: Lokacija | null;
  // false kad je slika snimljena van Kantona (npr. stara slika s ljetovanja).
  gpsInCanton: boolean;
};

export type HealthOdgovor = {
  status: "ok";
  db: "ok" | "greska" | "nije_podesena";
  time: string;
};

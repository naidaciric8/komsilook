import type { z } from "zod";
import type { StatusPeticije } from "./konstante";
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

// Response of GET /api/meta: lookup lists for forms.
export type MetaOdgovor = {
  categories: { id: number; name: string }[];
  municipalities: { id: number; name: string }[];
};

// Response of GET /api/petitions/:id. Only the NUMBER of signatures, never names or emails.
export type PeticijaOdgovor = {
  id: number;
  status: StatusPeticije;
  signatures: number;
  createdAt: string;
  report: {
    id: number;
    title: string;
    description: string;
    location: Lokacija;
    category: string;
    municipality: string;
  };
};

// Response of POST /api/petitions/:id/sign (201).
export type PotpisOdgovor = { signatures: number };

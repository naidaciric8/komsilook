// Vrijednosti koje moraju biti iste na frontendu i backendu.
// Ako se nešto promijeni ovdje, promijeni se na oba mjesta odjednom.

export const STATUSI_PRIJAVE = ["OTVOREN", "PETICIJA", "PREDAN", "RIJESEN", "ODBIJEN"] as const;
export type StatusPrijave = (typeof STATUSI_PRIJAVE)[number];

export const STATUSI_PETICIJE = ["AKTIVNA", "CILJ_DOSTIGNUT", "PREDANA", "ODGOVORENA"] as const;
export type StatusPeticije = (typeof STATUSI_PETICIJE)[number];

// Signatures a petition needs before it can be submitted to the institution (from the plan: 50).
export const CILJ_POTPISA = 50;

// Upload slika
export const MAX_VELICINA_SLIKE_MB = 5;
export const MAX_VELICINA_SLIKE_B = MAX_VELICINA_SLIKE_MB * 1024 * 1024;
export const DOZVOLJENI_TIPOVI_SLIKA = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_SLIKA_PO_PRIJAVI = 3;

// Granice Kantona Sarajevo (pravougaonik oko svih 9 općina).
// Ovo je gruba provjera: tačne granice općina provjeravamo PostGIS-om kasnije (Faza 3).
export const KANTON_SARAJEVO = {
  minLat: 43.5,
  maxLat: 44.1,
  minLng: 17.95,
  maxLng: 18.7,
} as const;

// Centar mape (Baščaršija / centar grada)
export const CENTAR_SARAJEVA = { lat: 43.856, lng: 18.413 } as const;

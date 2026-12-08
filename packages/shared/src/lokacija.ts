import { z } from "zod";
import { KANTON_SARAJEVO } from "./konstante";

export type Lokacija = { lat: number; lng: number };

// Whether a point is inside the Sarajevo Canton rectangle.
export function uKantonuSarajevo(t: Lokacija): boolean {
  const k = KANTON_SARAJEVO;
  return t.lat >= k.minLat && t.lat <= k.maxLat && t.lng >= k.minLng && t.lng <= k.maxLng;
}

export const LokacijaSema = z
  .object({
    lat: z.number({ error: "Geografska širina mora biti broj" }).min(-90).max(90),
    lng: z.number({ error: "Geografska dužina mora biti broj" }).min(-180).max(180),
  })
  .refine(uKantonuSarajevo, { error: "Lokacija mora biti u Kantonu Sarajevo" });

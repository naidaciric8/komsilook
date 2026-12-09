import type { MetaOdgovor, PeticijaOdgovor, PotpisOdgovor, PotpisUlaz } from "@komsilook/shared";
import { api } from "./client";

export const dohvatiPeticiju = (id: string) => api<PeticijaOdgovor>(`/api/petitions/${id}`);

export const dohvatiMeta = () => api<MetaOdgovor>("/api/meta");

export const potpisiPeticiju = (id: number, potpis: PotpisUlaz) =>
  api<PotpisOdgovor>(`/api/petitions/${id}/sign`, { method: "POST", body: potpis });

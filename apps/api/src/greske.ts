import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";
import { z } from "zod";
import { MAX_VELICINA_SLIKE_MB, poljaIzZodGreske, type GreskaOdgovor } from "@komsilook/shared";

// Greška sa HTTP statusom. U ruti: throw new HttpGreska(404, "Problem ne postoji").
export class HttpGreska extends Error {
  constructor(
    public status: number,
    message: string,
    public polja?: Record<string, string>,
  ) {
    super(message);
  }
}

export const nePostoji: RequestHandler = (_req, res) => {
  const body: GreskaOdgovor = { greska: "Ruta ne postoji" };
  res.status(404).json(body);
};

// Zadnji middleware: svaku grešku pretvori u isti JSON oblik { greska, polja? }.
export const obradaGresaka: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof z.ZodError) {
    const body: GreskaOdgovor = { greska: "Podaci nisu ispravni", polja: poljaIzZodGreske(err) };
    res.status(400).json(body);
    return;
  }
  if (err instanceof HttpGreska) {
    const body: GreskaOdgovor = { greska: err.message, polja: err.polja };
    res.status(err.status).json(body);
    return;
  }
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        greska: `Slika je prevelika (najviše ${MAX_VELICINA_SLIKE_MB} MB)`,
        polja: { photo: `Najviše ${MAX_VELICINA_SLIKE_MB} MB` },
      } satisfies GreskaOdgovor);
      return;
    }
    res.status(400).json({ greska: "Neispravan upload", polja: { photo: err.message } });
    return;
  }
  // Ne šaljemo detalje korisniku (mogu otkriti nešto o serveru), samo ih ispišemo u log.
  console.error(err);
  res.status(500).json({ greska: "Greška na serveru" } satisfies GreskaOdgovor);
};

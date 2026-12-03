import { Router, type RequestHandler } from "express";
import multer from "multer";
import { DOZVOLJENI_TIPOVI_SLIKA, MAX_VELICINA_SLIKE_B } from "@komsilook/shared";
import { HttpGreska } from "../greske";
import { obradiISnimiSliku } from "../services/slike";

// POST /api/uploads  (multipart/form-data, polje "photo")
// Odgovor 201: { url, width, height, gps, gpsInCanton }
export function uploadsRouter(opcije: { uploadDir: string; ogranicenje: RequestHandler }) {
  // Multer čita fajl iz zahtjeva. memoryStorage = fajl ostane u memoriji (Buffer),
  // pa ga sharp obradi prije nego išta snimimo na disk.
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_VELICINA_SLIKE_B, files: 1 },
    fileFilter: (_req, file, cb) => {
      // Prva, brza provjera po tipu koji šalje preglednik. Pravu provjeru radi sharp.
      if ((DOZVOLJENI_TIPOVI_SLIKA as readonly string[]).includes(file.mimetype)) cb(null, true);
      else
        cb(
          new HttpGreska(400, "Dozvoljene su samo JPG, PNG i WebP slike", {
            photo: "Samo JPG, PNG ili WebP",
          }),
        );
    },
  });

  const router = Router();

  // TODO (Lejla, petak): kad bude gotova anonimna sesija, dodati ensureUser prije upload.single.
  router.post("/", opcije.ogranicenje, upload.single("photo"), async (req, res) => {
    if (!req.file) throw new HttpGreska(400, "Slika nije poslana", { photo: "Izaberi sliku" });
    const rezultat = await obradiISnimiSliku(req.file.buffer, opcije.uploadDir);
    res.status(201).json(rezultat);
  });

  return router;
}

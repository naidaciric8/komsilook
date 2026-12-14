import { Router, type RequestHandler } from "express";
import multer from "multer";
import { DOZVOLJENI_TIPOVI_SLIKA, MAX_VELICINA_SLIKE_B } from "@komsilook/shared";
import { HttpGreska } from "../greske";
import { obradiISnimiSliku } from "../services/slike";

// POST /api/uploads  (multipart/form-data, field "photo")
// Response 201: { url, width, height, gps, gpsInCanton }
export function uploadsRouter(opcije: { uploadDir: string; ogranicenje: RequestHandler }) {
  // Multer reads the file from the request. memoryStorage keeps it in memory (a Buffer),
  // so sharp can process it before anything is written to disk.
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_VELICINA_SLIKE_B, files: 1 },
    fileFilter: (_req, file, cb) => {
      // A first, quick check of the type the browser sends. sharp does the real check.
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

  // TODO (Lejla): once the anonymous session is done, add ensureUser before upload.single.
  router.post("/", opcije.ogranicenje, upload.single("photo"), async (req, res) => {
    if (!req.file) throw new HttpGreska(400, "Slika nije poslana", { photo: "Izaberi sliku" });
    const rezultat = await obradiISnimiSliku(req.file.buffer, opcije.uploadDir);
    res.status(201).json(rezultat);
  });

  return router;
}

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import exifr from "exifr";
import sharp from "sharp";
import { uKantonuSarajevo, type Lokacija, type UploadOdgovor } from "@komsilook/shared";
import { HttpGreska } from "../greske";

const DOZVOLJENI_FORMATI = new Set(["jpeg", "png", "webp"]);
const MAX_STRANICA_PX = 1600;

// 1. korak: pročitaj GPS iz EXIF-a (to su "skriveni podaci" koje telefon upiše u fotografiju).
// Vrati null ako GPS-a nema ili je pokvaren. Ne bacamo grešku, jer slika bez GPS-a je sasvim ok.
export async function procitajGps(buffer: Buffer): Promise<Lokacija | null> {
  try {
    const gps = await exifr.gps(buffer);
    if (!gps || !Number.isFinite(gps.latitude) || !Number.isFinite(gps.longitude)) return null;
    // Zaokružimo na 6 decimala (~10 cm), više nema smisla.
    return { lat: +gps.latitude.toFixed(6), lng: +gps.longitude.toFixed(6) };
  } catch {
    return null;
  }
}

// Obradi sliku i snimi je. Vraća ono što frontend treba za formu.
export async function obradiISnimiSliku(buffer: Buffer, uploadDir: string): Promise<UploadOdgovor> {
  // Provjera sadržaja, a ne samo imena fajla: "virus.exe" preimenovan u "slika.jpg" ovdje padne.
  let format: string | undefined;
  try {
    format = (await sharp(buffer).metadata()).format;
  } catch {
    throw new HttpGreska(400, "Fajl nije slika", { photo: "Fajl nije slika" });
  }
  if (!format || !DOZVOLJENI_FORMATI.has(format)) {
    throw new HttpGreska(400, "Dozvoljene su samo JPG, PNG i WebP slike", {
      photo: "Samo JPG, PNG ili WebP",
    });
  }

  // GPS čitamo PRIJE obrade, jer obrada briše EXIF.
  const gps = await procitajGps(buffer);

  // 2. korak: sharp
  // - rotate() okrene sliku kako treba (telefon to piše u EXIF, a EXIF brišemo)
  // - resize: najviše 1600 px po strani, manje slike se ne povećavaju
  // - webp: manji fajl od JPG-a za isti kvalitet
  // - sharp po defaultu NE prepisuje metapodatke, pa nova slika nema EXIF (ni GPS ni model telefona)
  const { data, info } = await sharp(buffer)
    .rotate()
    .resize({
      width: MAX_STRANICA_PX,
      height: MAX_STRANICA_PX,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });

  // 3. korak: snimi pod nasumičnim imenom, da niko ne može pogoditi tuđe slike ni prepisati fajl.
  await mkdir(uploadDir, { recursive: true });
  const ime = `${randomUUID()}.webp`;
  await writeFile(join(uploadDir, ime), data);

  return {
    url: `/uploads/${ime}`,
    width: info.width,
    height: info.height,
    gps,
    gpsInCanton: gps ? uKantonuSarajevo(gps) : false,
  };
}

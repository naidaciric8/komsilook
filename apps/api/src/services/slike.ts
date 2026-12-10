import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import exifr from "exifr";
import sharp from "sharp";
import { uKantonuSarajevo, type Lokacija, type UploadOdgovor } from "@komsilook/shared";
import { HttpGreska } from "../greske";

const DOZVOLJENI_FORMATI = new Set(["jpeg", "png", "webp"]);
const MAX_STRANICA_PX = 1600;

// Step 1: read GPS from EXIF (the "hidden data" a phone writes into a photo).
// Returns null if there is no GPS or it is broken. No error, because a photo without GPS is fine.
export async function procitajGps(buffer: Buffer): Promise<Lokacija | null> {
  try {
    const gps = await exifr.gps(buffer);
    if (!gps || !Number.isFinite(gps.latitude) || !Number.isFinite(gps.longitude)) return null;
    // Round to 6 decimals (~10 cm); more precision is meaningless.
    return { lat: +gps.latitude.toFixed(6), lng: +gps.longitude.toFixed(6) };
  } catch {
    return null;
  }
}

// Processes and saves the photo. Returns what the frontend needs for the form.
export async function obradiISnimiSliku(buffer: Buffer, uploadDir: string): Promise<UploadOdgovor> {
  // Checks the content, not just the file name: "virus.exe" renamed to "photo.jpg" fails here.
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

  // GPS is read BEFORE processing, because processing removes EXIF.
  const gps = await procitajGps(buffer);

  // Step 2: sharp
  // - rotate() turns the photo upright (the phone stores orientation in EXIF, which we remove)
  // - resize: at most 1600 px per side; smaller photos are not enlarged
  // - webp: a smaller file than JPG at the same quality
  // - by default sharp does NOT copy metadata, so the new photo has no EXIF (no GPS, no phone model)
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

  // Step 3: save under a random name, so nobody can guess other people's photos or overwrite a file.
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

import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import piexif from "piexifjs";
import sharp from "sharp";
import { ucitajConfig } from "../src/config";

// Test config: photos go to a temporary folder, not the real uploads/.
export async function testConfig(dodatno: Record<string, string> = {}) {
  const dir = await mkdtemp(join(tmpdir(), "komsilook-test-"));
  return ucitajConfig({ NODE_ENV: "test", UPLOAD_DIR: dir, ...dodatno });
}

export async function obicnaSlika(format: "jpeg" | "png" = "jpeg", sirina = 400, visina = 300) {
  return sharp({
    create: { width: sirina, height: visina, channels: 3, background: { r: 200, g: 80, b: 40 } },
  })
    .toFormat(format)
    .toBuffer();
}

// 43.8563 -> [[43,1],[51,1],[2268,100]] (degrees, minutes, seconds), the way a phone stores it.
function uDms(stepeni: number): [number, number][] {
  const d = Math.floor(stepeni);
  const minFull = (stepeni - d) * 60;
  const m = Math.floor(minFull);
  const s = Math.round((minFull - m) * 60 * 100);
  return [
    [d, 1],
    [m, 1],
    [s, 100],
  ];
}

// A JPEG with GPS and a phone model in EXIF, like a photo taken on a phone.
export async function slikaSaGps(lat: number, lng: number) {
  const jpeg = await obicnaSlika("jpeg");
  const exif = piexif.dump({
    "0th": { [piexif.ImageIFD.Make]: "Apple", [piexif.ImageIFD.Model]: "iPhone 15" },
    GPS: {
      [piexif.GPSIFD.GPSLatitudeRef]: lat >= 0 ? "N" : "S",
      [piexif.GPSIFD.GPSLatitude]: uDms(Math.abs(lat)),
      [piexif.GPSIFD.GPSLongitudeRef]: lng >= 0 ? "E" : "W",
      [piexif.GPSIFD.GPSLongitude]: uDms(Math.abs(lng)),
    },
  });
  return Buffer.from(piexif.insert(exif, jpeg.toString("binary")), "binary");
}

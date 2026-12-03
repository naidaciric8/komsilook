// piexifjs nema svoje TypeScript tipove, pa ovdje opišemo samo ono što testovi koriste.
declare module "piexifjs" {
  const piexif: {
    dump(exif: Record<string, Record<number, unknown>>): string;
    insert(exif: string, jpeg: string): string;
    ImageIFD: { Make: number; Model: number };
    GPSIFD: {
      GPSLatitudeRef: number;
      GPSLatitude: number;
      GPSLongitudeRef: number;
      GPSLongitude: number;
    };
  };
  export default piexif;
}

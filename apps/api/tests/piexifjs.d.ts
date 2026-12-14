// piexifjs has no TypeScript types, so this describes only what the tests use.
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

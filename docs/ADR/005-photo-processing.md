# ADR-005: Photo upload and processing

**Status:** accepted, 3 Dec 2026. **Author:** Naida

## Problem

Citizens photograph a problem with their phone. The photo is 3–8 MB and carries the exact GPS location and
the phone model in its EXIF data. We need the location for the map pin, but must not publish it in the
public photo.

## Decision

`POST /api/uploads` (Multer, in memory, at most 5 MB):

1. `sharp(...).metadata()` checks the file's **content**: only JPEG, PNG and WebP. The name and type the browser sends are easy to fake.
2. `exifr.gps()` reads the GPS **before** processing and returns it to the frontend.
3. `sharp`: `rotate()` (turns the photo upright), resizes to at most 1600 px and converts to WebP. sharp does not copy EXIF, so the new photo has neither GPS nor the phone model.
4. Saves it under a random name (`randomUUID().webp`).
5. Rate limit: 20 uploads per IP address per hour.

Locally, photos go to `apps/api/uploads/`; in production, to Cloudinary (Render wipes the disk on every deploy).

## Alternatives

- **Uploading straight to Cloudinary from the browser:** faster, but we cannot guarantee EXIF removal and content checks.
- **Reading GPS in the browser:** works, but the server would still have to remove EXIF, so the logic would live in two places.

## Consequences

- The public photo is 5–10 times smaller and has no personal data (tested in `tests/uploads.test.ts`).
- If a photo has no GPS (a screenshot, or an iPhone with location off for the camera), the user drops the pin by hand.
- `gpsInCanton: false` means the photo was taken outside the canton, so the form does not drop the pin automatically.

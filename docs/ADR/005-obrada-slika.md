# ADR-005: Upload i obrada fotografija

**Status:** prihvaćeno, 3.12.2026. **Autor:** Naida

## Problem

Građanin fotografiše problem telefonom. Fotografija ima 3–8 MB i u sebi (EXIF) nosi tačnu GPS lokaciju
i model telefona. Lokacija nam treba za pin na mapi, ali je ne smijemo objaviti u javnoj slici.

## Odluka

`POST /api/uploads` (Multer, u memoriji, najviše 5 MB):

1. `sharp(...).metadata()` provjeri **sadržaj** fajla: samo JPEG, PNG i WebP. Ime i tip koje šalje preglednik se lako lažiraju.
2. `exifr.gps()` pročita GPS **prije** obrade i vrati ga frontendu.
3. `sharp`: `rotate()` (uspravi sliku), smanji na najviše 1600 px, pretvori u WebP. sharp ne prepisuje EXIF, pa nova slika nema ni GPS ni model telefona.
4. Snimi pod nasumičnim imenom (`randomUUID().webp`).
5. Rate limit: 20 uploada po IP adresi na sat.

Lokalno slike idu u `apps/api/uploads/`, a za deploy na Cloudinary (Render briše disk pri svakom deployu).

## Alternative

- **Slanje direktno na Cloudinary iz preglednika:** brže, ali ne možemo garantovati brisanje EXIF-a i provjeru sadržaja.
- **Čitanje GPS-a u pregledniku:** radi, ali server bi i dalje morao brisati EXIF, pa je logika na dva mjesta.

## Posljedice

- Javna slika je 5–10 puta manja i bez ličnih podataka (testirano u `tests/uploads.test.ts`).
- Ako slika nema GPS (screenshot, iPhone s isključenom lokacijom za kameru), korisnik postavi pin ručno.
- `gpsInCanton: false` znači da je slika snimljena van Kantona, pa forma ne postavlja pin automatski.

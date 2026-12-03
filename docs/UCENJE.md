# Dnevnik učenja

Kratko objašnjenje dijelova koji su bili teški, sa fajlom i linijom.

## Naida: kostur i upload (3.12.)

**Monorepo (npm workspaces).** `package.json` u korijenu ima `"workspaces"`. `npm install` napravi
prečice `node_modules/@komsilook/shared -> packages/shared`, pa `import { NovaPrijavaSema } from "@komsilook/shared"`
radi i u webu i u API-ju, kao da je paket s npm-a.

**Zašto `napraviApp` i `server.ts` odvojeno.** `apps/api/src/app.ts` samo složi Express aplikaciju,
a `server.ts` je pokrene na portu. Testovi pozovu `napraviApp(config)` s privremenim folderom za slike
i Supertest šalje zahtjeve bez pravog porta.

**Put jedne fotografije** (`apps/api/src/services/slike.ts`):
preglednik pošalje FormData → Multer je stavi u memoriju (Buffer) → sharp provjeri da je stvarno slika →
exifr pročita GPS → sharp okrene, smanji, pretvori u WebP i pri tome izbaci EXIF → snimi se kao `uuid.webp` →
frontend dobije `{ url, gps }` i postavi pin.

**Rate limit** (`apps/api/src/middleware/rateLimit.ts`): brojač po IP adresi. 21. upload u satu dobije 429.
`app.set("trust proxy", 1)` u `app.ts` je bitan na Renderu: bez njega bi svi korisnici imali IP adresu proxyja.

**Pitanja za odbranu:**

1. Zašto GPS čitamo prije sharpa? (sharp briše EXIF)
2. Zašto ne vjerujemo `file.mimetype`? (šalje ga preglednik, lako se lažira)
3. Kako znamo da EXIF stvarno nestane? (test `uploads.test.ts` provjerava snimljeni fajl)

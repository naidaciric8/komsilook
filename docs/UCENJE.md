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

/////////////////////////////////////

## Lejla: baza i rute (8.12.)

**Zašto transakcija pri upisu prijave.** `POST /api/reports` upisuje red u `reports` i redove u `report_photos`. Ako upis slike padne, `rollback` poništi i prijavu, pa ne ostane prijava bez slika (`apps/api/src/routes/reports.ts`).

**Zašto server ponovo validira.** Forma već provjerava podatke, ali zahtjev se može poslati i mimo forme (Postman, konzola). `NovaPrijavaSema.parse(req.body)` je prva stvar u ruti.

**Kako se sprečava dupla podrška i dupli potpis.** `supports` ima `unique (report_id, session_id)`, a `signatures` ima `unique (petition_id, email)`. Baza odbije duplikat, bez obzira na kod. Email se sprema malim slovima (`PotpisSema`), pa se ograničenje ne može zaobići velikim slovima.

**Šta se dešava pri dostizanju praga.** Support ruta broji podrške. Kad broj dosegne `PRAG_PODRSKE`, status prijave prelazi iz `OTVOREN` u `PETICIJA` i pravi se red u `petitions`.

**Privatnost.** Čuvamo ime, email i općinu zbog peticije, ali `GET /api/petitions/:id` vraća samo broj potpisa. Ime, email i komentar nisu dostupni preko API-ja (minimizacija podataka).

**Pitanja za odbranu:**

1. Zašto transakcija pri snimanju prijave? (da ne ostane prijava bez slika)
2. Zašto server validira ako forma već validira? (zahtjev se može poslati mimo forme)
3. Šta se desi kad pošaljem `categoryId: 99`? (strani ključ pada, kod 23503, vraća se 400)
4. Kako baza sprečava da ista osoba potpiše dvaput? (`unique (petition_id, email)`)
5. Zašto javni GET ne vraća imena i emailove? (privatnost)

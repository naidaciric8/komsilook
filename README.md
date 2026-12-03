# Komsilook

Web aplikacija u kojoj građani Sarajeva prijave problem na mapi (rupa na cesti, pokvarena rasvjeta,
divlja deponija), drugi ga podrže, a kad podrška pređe prag, problem postaje peticija za nadležnu
instituciju.

Tim: Amra (frontend), Lejla (backend i baza), Naida (integracije, DevOps, testovi).

## Struktura

```
komsilook/
├── apps/
│   ├── api/            Express + TypeScript (port 3000)
│   │   ├── src/
│   │   │   ├── app.ts          pravi Express aplikaciju (koriste je i testovi)
│   │   │   ├── server.ts       učita .env i pokrene server
│   │   │   ├── config.ts       postavke iz .env, provjerene Zodom
│   │   │   ├── db.ts           konekcija na PostgreSQL
│   │   │   ├── greske.ts       HttpGreska i jedinstven JSON oblik greške
│   │   │   ├── middleware/     rate limit
│   │   │   ├── routes/         health, uploads (+ reports, petitions, meta – Lejla)
│   │   │   └── services/       slike.ts: GPS iz fotografije, sharp, WebP
│   │   └── tests/              Vitest + Supertest
│   └── web/            React + Vite (port 5173)
├── packages/
│   └── shared/         Zod šeme i tipovi koje koriste i web i api
├── docs/               ADR-ovi, AI_LOG.md, UCENJE.md
├── docker-compose.yml  lokalna baza s PostGIS-om
└── .github/workflows/  CI
```

## Pokretanje od nule

Treba ti: **Node 22** (`node -v`), **Docker Desktop** (za lokalnu bazu; nije obavezan dok baza ne zatreba).

```bash
git clone https://github.com/<organizacija>/komsilook.git
cd komsilook
npm install
cp .env.example .env
npm run db:up      # pokrene bazu u Dockeru (preskoči ako koristiš Neon)
npm run dev        # API na :3000 i web na :5173 u istom terminalu
```

Otvori http://localhost:5173. Trebaš vidjeti „Kostur projekta radi“ i kvačicu za API.

## Komande

| Komanda                | Šta radi                                                |
| ---------------------- | ------------------------------------------------------- |
| `npm run dev`          | pokrene API i web zajedno                               |
| `npm test`             | svi testovi (shared + api)                              |
| `npm run lint`         | ESLint                                                  |
| `npm run format`       | Prettier sredi sve fajlove                              |
| `npm run typecheck`    | TypeScript provjera u svim paketima                     |
| `npm run check`        | sve gore odjednom, isto što radi CI. Pokreni prije PR-a |
| `npm run db:up / down` | pokrene / zaustavi lokalnu bazu                         |
| `npm run build`        | build frontenda za deploy                               |

Paket se instalira u tačan workspace: `npm i leaflet -w apps/web`, `npm i drizzle-orm -w apps/api`.

## API (do sada)

Sve greške imaju isti oblik: `{ "greska": "poruka", "polja": { "title": "poruka uz polje" } }`.

| Ruta                | Šta radi                                                                 |
| ------------------- | ------------------------------------------------------------------------ |
| `GET /api/health`   | `{ status, db, time }`. `db` je `ok`, `greska` ili `nije_podesena`       |
| `POST /api/uploads` | `multipart/form-data`, polje `photo` (JPG/PNG/WebP, do 5 MB). Vraća 201: |
|                     | `{ url, width, height, gps: {lat,lng} \| null, gpsInCanton }`            |
| `GET /uploads/:ime` | sama slika                                                               |

Upload: GPS se pročita iz fotografije (forma s njim postavi pin), slika se okrene, smanji na najviše
1600 px, pretvori u WebP i snimi **bez EXIF-a** (nema lokacije ni modela telefona u javnoj slici).
Najviše 20 uploada po IP adresi na sat.

## Git pravila

- `main` je zaštićen: samo preko PR-a, CI mora biti zelen, neko drugi mora odobriti.
- Branch po zadatku: `feat/mapa-markeri`, `fix/upload-heic`.
- Commit poruke: `feat: ...`, `fix: ...`, `test: ...`, `docs: ...`, `chore: ...`.
- Prije commita Husky sam pokrene Prettier i ESLint na izmijenjenim fajlovima.

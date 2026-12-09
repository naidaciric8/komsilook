# Komsilook

A web app where citizens of Sarajevo report problems on a map (potholes, broken street lights,
illegal dumps). Others support them, and once support passes a threshold, the problem becomes a
petition to the responsible institution.

Team: Amra (frontend), Lejla (backend and database), Naida (integrations, DevOps, testing).

## Structure

```
komsilook/
├── apps/
│   ├── api/            Express + TypeScript (port 3000)
│   │   ├── src/
│   │   │   ├── app.ts          builds the Express app (also used by tests)
│   │   │   ├── server.ts       loads .env and starts the server
│   │   │   ├── config.ts       settings from .env, validated with Zod
│   │   │   ├── db.ts           PostgreSQL connection
│   │   │   ├── greske.ts       HttpGreska and one JSON error shape
│   │   │   ├── middleware/     rate limiting
│   │   │   ├── routes/         health, uploads (+ reports, petitions, meta: Lejla)
│   │   │   └── services/       slike.ts: GPS from photos, sharp, WebP
│   │   └── tests/              Vitest + Supertest
│   └── web/            React + Vite (port 5173)
├── packages/
│   └── shared/         Zod schemas and types used by both web and api
├── docs/               ADRs, AI_LOG.md, LEARNING.md, DEPLOY.md
├── docker-compose.yml  local database with PostGIS
├── render.yaml         API deployment on Render
└── .github/workflows/  CI
```

## Getting started

You need **Node 22** (`node -v`) and **Docker Desktop** (for the local database; optional until you need one).

```bash
git clone https://github.com/naidaciric8/komsilook.git
cd komsilook
npm install
cp .env.example .env
npm run db:up      # starts the database in Docker (skip if you use Neon)
npm run dev        # API on :3000 and web on :5173 in one terminal
```

Open http://localhost:5173. You should see "Kostur projekta radi" and a check mark for the API.

## Commands

| Command                | What it does                                             |
| ---------------------- | -------------------------------------------------------- |
| `npm run dev`          | starts the API and web together                          |
| `npm test`             | all tests (shared + api)                                 |
| `npm run lint`         | ESLint                                                   |
| `npm run format`       | Prettier formats all files                               |
| `npm run typecheck`    | TypeScript check in all packages                         |
| `npm run check`        | all of the above, same as CI. Run it before opening a PR |
| `npm run db:up / down` | starts / stops the local database                        |
| `npm run build`        | builds the frontend for deployment                       |

### Tests

API route tests (reports, support, petitions, meta) need PostgreSQL. Start it with `npm run db:up`
and keep `TEST_DATABASE_URL` in `.env` (it is in `.env.example`). Every test file creates its own
schema from `docs/schema.sql` and drops it at the end, so the tests always use the real schema and
never see each other's data. Without `TEST_DATABASE_URL`, these tests are skipped locally; in CI
they always run.

| File                      | What it checks                                                                 |
| ------------------------- | ------------------------------------------------------------------------------ |
| `tests/reports.test.ts`   | new report, 400 per field, location outside the canton, list, 404              |
| `tests/support.test.ts`   | one support per visitor, signed cookie, parallel clicks, threshold, rate limit |
| `tests/petitions.test.ts` | signing, same email twice (409), privacy of signers, closed petition           |
| `tests/meta.test.ts`      | categories and municipalities for forms                                        |
| `tests/uploads.test.ts`   | photo upload: GPS read, EXIF removed, WebP                                     |

Install packages into the right workspace: `npm i leaflet -w apps/web`, `npm i drizzle-orm -w apps/api`.

## API (so far)

Every error has the same shape: `{ "greska": "message", "polja": { "title": "message for the field" } }`.

| Route                | What it does                                                                  |
| -------------------- | ----------------------------------------------------------------------------- |
| `GET /api/health`    | `{ status, db, time }`. `db` is `ok`, `greska` or `nije_podesena`             |
| `POST /api/uploads`  | `multipart/form-data`, field `photo` (JPG/PNG/WebP, up to 5 MB). Returns 201: |
|                      | `{ url, width, height, gps: {lat,lng} \| null, gpsInCanton }`                 |
| `GET /uploads/:name` | the photo itself                                                              |

Upload: GPS is read from the photo (the form uses it to drop a pin). The photo is rotated, resized to
at most 1600 px, converted to WebP and saved **without EXIF** (no location or phone model in the public
photo). At most 20 uploads per IP address per hour.

## Deployment

Neon (database), Render (API) and Vercel (web). Step by step: [docs/DEPLOY.md](docs/DEPLOY.md).

## Git rules

- `main` is protected: changes only through PRs, CI must be green, and someone else must approve.
- One branch per task: `feat/map-markers`, `fix/upload-heic`.
- Commit messages: `feat: ...`, `fix: ...`, `test: ...`, `docs: ...`, `chore: ...`.
- Before each commit, Husky runs Prettier and ESLint on the changed files.

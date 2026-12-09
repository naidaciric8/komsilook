# Learning log

Short explanations of the parts that were hard, with the file and line.

## Naida: skeleton and upload (3 Dec)

**Monorepo (npm workspaces).** The root `package.json` has `"workspaces"`. `npm install` creates the
shortcut `node_modules/@komsilook/shared -> packages/shared`, so `import { NovaPrijavaSema } from "@komsilook/shared"`
works in both the web app and the API, as if it were a package from npm.

**Why `napraviApp` and `server.ts` are separate.** `apps/api/src/app.ts` only assembles the Express app,
and `server.ts` starts it on a port. Tests call `napraviApp(config)` with a temporary photo folder,
and Supertest sends requests without a real port.

**The path of one photo** (`apps/api/src/services/slike.ts`):
the browser sends FormData → Multer keeps it in memory (a Buffer) → sharp checks it really is an image →
exifr reads the GPS → sharp rotates, resizes and converts it to WebP, dropping the EXIF → it is saved as `uuid.webp` →
the frontend gets `{ url, gps }` and drops a pin.

**Rate limiting** (`apps/api/src/middleware/rateLimit.ts`): a counter per IP address. The 21st upload in an hour gets 429.
`app.set("trust proxy", ...)` in `app.ts` matters in production: without it, every user would have the proxy's IP address.

**Defense questions:**

1. Why is GPS read before sharp? (sharp removes EXIF)
2. Why don't we trust `file.mimetype`? (the browser sends it, so it is easy to fake)
3. How do we know EXIF is really gone? (the test in `uploads.test.ts` checks the saved file)

## Naida: deployment (7 Dec)

**Three services, one domain.** The browser only talks to Vercel. `apps/web/vercel.json` forwards `/api/*` and
`/uploads/*` to Render, so the frontend and the API share one domain and cookies work without CORS.

**Why `TRUST_PROXY=2`.** A request passes through two proxies (Vercel, then Render's load balancer). Each one adds
the previous address to the `X-Forwarded-For` header. Express needs to know how many proxies to trust to find the
real user's IP; with 1, it would see Vercel's IP and everyone would share one rate limit.

**Defense questions:**

1. Why does the API run on Render and not on Vercel? (Express is a long-running server with a disk; Vercel serves static files and short functions)
2. Why are photos lost after a deploy? (Render's free plan has no persistent disk; Phase 2 moves photos to Cloudinary)
3. Why is `DATABASE_URL` not in `render.yaml`? (it is a secret, so it is set by hand in the dashboard)

## Naida: API tests with a real database (9 Dec)

**Why a real Postgres and not a mock.** The rules that matter most live in the database: `unique (report_id, session_id)`
stops double supports, `unique (petition_id, email)` stops double signatures, and foreign keys reject unknown categories.
A fake database would not have those rules, so the tests would prove nothing about them.

**One schema per test file** (`apps/api/tests/baza.ts`). Vitest runs test files in parallel. Each file creates its own
schema (`test_reports`, `test_support`, …) and runs `docs/schema.sql` in it. The pool gets
`options: "-c search_path=test_reports"`, so the route code writes `from reports` and Postgres reads it as
`test_reports.reports`. The route code does not know it is being tested.

**`request(app)` vs `request.agent(app)`** (`support.test.ts`). `request(app)` sends no cookies, so every call is a new
visitor. `agent` keeps the `vid` cookie between calls, so it is one visitor clicking twice.

**Parallel clicks.** `Promise.all` sends 8 supports at once. The count is right because the database checks `unique`
for every row, not our JavaScript. The same test with the threshold shows `on conflict do nothing` on `petitions`
keeps it at exactly one petition.

**Tests that failed on purpose.** Two tests failed on Lejla's branch before her fixes: an unknown municipality was
reported on the `categoryId` field, and `/support` had no rate limit (a script without cookies is a "new visitor"
every time). The tests describe the right behaviour first; the fix makes them green.

**Defense questions:**

1. Why does a faked `vid` cookie not let someone vote as another person? (the signature is an HMAC of the value with
   `SESSION_SECRET`; without the secret, the signature does not match and cookie-parser drops the cookie)
2. Why do the tests use `TEST_DATABASE_URL` and not `DATABASE_URL`? (so a test can never create or drop schemas in the
   Neon database from someone's `.env`)
3. What stops one person from supporting 100 times by deleting the cookie? (only the per-IP rate limit; real identity
   comes in Phase 3 with email confirmation)

## Naida: petition page (9 Dec)

**One schema, two places** (`apps/web/src/components/SignPetitionForm.tsx`). The form runs `PotpisSema.safeParse`
before sending, the same schema the server uses in `routes/petitions.ts`. `poljaIzZodGreske` turns the Zod error into
`{ email: "Email nije ispravan" }`, and each message goes under its own field. If the server still says no
(409 same email, 400 unknown municipality), `api()` in `apps/web/src/api/client.ts` throws `ApiGreska` with the same
`polja` shape, so it lands in the same place.

**Why `aktivno` in `useEffect`** (`pages/PetitionPage.tsx`). If the user opens petition 1 and quickly moves to petition 2,
the answer for petition 1 may arrive last. The cleanup sets `aktivno = false`, so a late answer is ignored.

**localStorage is only a convenience.** After signing, the page remembers it in this browser so the form does not show
again. It is wrapped in `try/catch` (private mode can throw). It is not protection: the server's `unique (petition_id, email)` is.

**Defense questions:**

1. Why check the form on the client if the server checks again? (instant feedback; the server check is the one that counts)
2. Why does the API never return signers' names? (privacy: only the count is public, see `petitions.test.ts`)

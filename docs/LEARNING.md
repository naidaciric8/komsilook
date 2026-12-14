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

## Lejla: database and routes (8 Dec)

**Why a transaction when saving a report.** `POST /api/reports` inserts a row into `reports` and rows into `report_photos`. If saving a photo fails, `ROLLBACK` undoes the report too, so no report is left without its photos (`apps/api/src/routes/reports.ts`).

**Why the server validates again.** The form already checks the data, but a request can also be sent without the form (Postman, the console). `NovaPrijavaSema.parse(req.body)` is the first thing in the route.

**How double supports and double signatures are prevented.** `report_supports` has the primary key `(user_id, report_id)`, and `petition_signatures` has a unique index on `(petition_id, LOWER(email))`. The database rejects a duplicate, whatever the code does. Emails are also saved in lowercase, so the limit can't be bypassed with capital letters.

**What happens when the threshold is reached.** The support route counts supports. When the count reaches `PRAG_PODRSKE`, the report's status changes from `OTVOREN` to `PETICIJA` and a row is created in `petitions`.

**Privacy.** We store name, email and municipality for the petition, but `GET /api/petitions/:id` returns only the signature count. Names, emails and comments are not available through the API (data minimization).

**Defense questions:**

1. Why a transaction when saving a report? (so no report is left without its photos)
2. Why does the server validate if the form already does? (a request can be sent without the form)
3. What happens if I send `categoryId: 99`? (the foreign key fails, code 23503, the API returns 400)
4. How does the database stop the same person signing twice? (unique index on `petition_id` + email)
5. Why doesn't the public GET return names and emails? (privacy)

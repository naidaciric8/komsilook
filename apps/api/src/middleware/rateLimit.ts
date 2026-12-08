import { rateLimit } from "express-rate-limit";
import type { GreskaOdgovor } from "@komsilook/shared";

const SAT = 60 * 60 * 1000;

// Creates a rate limit: at most `limit` requests per IP address per hour.
// Above that, the server returns 429 Too Many Requests.
export function ogranicenjePoSatu(limit: number, poruka: string) {
  return rateLimit({
    windowMs: SAT,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { greska: poruka } satisfies GreskaOdgovor,
  });
}

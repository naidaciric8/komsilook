import type { RequestHandler } from "express";
import type { Pool } from "pg";
import { randomUUID } from "node:crypto";

const SESSION_COOKIE = "uid";
const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function readSession(pool: Pool): RequestHandler {
  return async (req, res, next) => {
    try {
      const sessionId = req.signedCookies?.[SESSION_COOKIE];

      if (typeof sessionId !== "string" || !UUID_PATTERN.test(sessionId)) {
        res.locals.userId = null;
        return next();
      }

      const result = await pool.query("SELECT id FROM users WHERE id = $1 LIMIT 1", [sessionId]);

      res.locals.userId = result.rows[0]?.id ?? null;

      if (res.locals.userId) {
        await pool.query("UPDATE users SET last_seen_at = NOW() WHERE id = $1", [
          res.locals.userId,
        ]);
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

export function ensureUser(
  pool: Pool,
  isProduction = process.env.NODE_ENV === "production",
): RequestHandler {
  return async (req, res, next) => {
    try {
      let userId = res.locals.userId as string | null | undefined;

      if (!userId) {
        userId = randomUUID();

        await pool.query(
          `INSERT INTO users (id, is_anonymous)
           VALUES ($1, TRUE)`,
          [userId],
        );

        res.cookie(SESSION_COOKIE, userId, {
          signed: true,
          httpOnly: true,
          secure: isProduction,
          sameSite: "lax",
          maxAge: ONE_YEAR,
          path: "/",
        });
      }

      res.locals.userId = userId;
      next();
    } catch (error) {
      next(error);
    }
  };
}

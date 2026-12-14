import { resolve } from "node:path";
import { z } from "zod";

// All server settings in one place, read from the .env file in the project root.
// If something required is missing or invalid, the server refuses to start and says what is wrong.
const EnvSema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),

  // Number of proxies in front of the server: 1 locally or on Render alone, 2 via Vercel (Vercel → Render).
  // Decides which IP address the rate limiter sees.
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),

  // Secret for signing the session cookie. Required in production (at least 32 characters).
  SESSION_SECRET: z.string().min(32).optional(),

  DATABASE_URL: z.string().optional(),
  // Folder for photos (local). In production, photos go to Cloudinary.
  UPLOAD_DIR: z.string().default("uploads"),

  // Requests allowed per IP address per hour.
  RATE_LIMIT_UPLOAD_PO_SATU: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_PRIJAVA_PO_SATU: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_POTPISA_PO_SATU: z.coerce.number().int().positive().default(30),

  // Supports needed to turn a report into a petition (5 for the demo, e.g. 25 in reality).
  PRAG_PODRSKE: z.coerce.number().int().positive().default(5),
});

export type Config = z.infer<typeof EnvSema> & {
  uploadDirApsolutni: string;
};

export function ucitajConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const r = EnvSema.safeParse(env);

  if (!r.success) {
    const poruke = r.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");

    throw new Error(`Invalid .env:\n${poruke}`);
  }

  return {
    ...r.data,
    uploadDirApsolutni: resolve(r.data.UPLOAD_DIR),
  };
}

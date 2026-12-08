import { resolve } from "node:path";
import { z } from "zod";

// Sve postavke servera na jednom mjestu. Čitaju se iz .env fajla u korijenu projekta.
// Ako nešto obavezno fali ili je pogrešno, server se ne pokrene i odmah kaže šta fali.
const EnvSema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().optional(),
  // Folder za slike (lokalno). Na deployu slike idu na Cloudinary.
  UPLOAD_DIR: z.string().default("uploads"),
  // Koliko uploada smije jedna IP adresa na sat.
  RATE_LIMIT_UPLOAD_PO_SATU: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_PRIJAVA_PO_SATU: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_POTPISA_PO_SATU: z.coerce.number().int().positive().default(30),
  // Prag podrške za peticiju (za demo 5, u stvarnosti npr. 25).
  PRAG_PODRSKE: z.coerce.number().int().positive().default(5),
  // Tajni ključ za potpisivanje kolačića (obavezan u produkciji).
  SESSION_SECRET: z.string().min(32, "Najmanje 32 znaka").optional(),
});

export type Config = z.infer<typeof EnvSema> & { uploadDirApsolutni: string };

export function ucitajConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const r = EnvSema.safeParse(env);
  if (!r.success) {
    const poruke = r.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Neispravan .env:\n${poruke}`);
  }
  if (r.data.NODE_ENV === "production" && !r.data.SESSION_SECRET) {
    throw new Error("Neispravan .env:\n  SESSION_SECRET: obavezan u produkciji");
  }
  return { ...r.data, uploadDirApsolutni: resolve(r.data.UPLOAD_DIR) };
}

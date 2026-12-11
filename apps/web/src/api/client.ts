import type { GreskaOdgovor } from "@komsilook/shared";

// An API error with the HTTP status and, for forms, a message per field.
export class ApiGreska extends Error {
  constructor(
    public status: number,
    message: string,
    public polja: Record<string, string> = {},
  ) {
    super(message);
  }
}

// fetch for our API: sends and reads JSON, and turns any non-2xx answer into ApiGreska
// with the server's { greska, polja } message. Cookies go along automatically,
// because the API is on the same address (Vite proxy locally, Vercel rewrite in production).
export async function api<T>(putanja: string, opcije: { method?: string; body?: unknown } = {}) {
  let res: Response;
  try {
    res = await fetch(putanja, {
      method: opcije.method ?? "GET",
      headers: opcije.body ? { "Content-Type": "application/json" } : undefined,
      body: opcije.body ? JSON.stringify(opcije.body) : undefined,
    });
  } catch {
    throw new ApiGreska(0, "The server is not responding. Check your connection and try again.");
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const g = json as GreskaOdgovor | null;
    throw new ApiGreska(res.status, g?.greska ?? `Error ${res.status}`, g?.polja ?? {});
  }
  return json as T;
}

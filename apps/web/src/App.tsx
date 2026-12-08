import { useEffect, useState } from "react";
import type { HealthOdgovor } from "@komsilook/shared";
import { UploadProba } from "./UploadProba";

// TEMPORARY: only checks that the skeleton works (frontend -> proxy -> API -> database).
// Amra replaces this with her layout, routes and map.
export function App() {
  const [health, setHealth] = useState<HealthOdgovor | null>(null);
  const [greska, setGreska] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json() as Promise<HealthOdgovor>)
      .then(setHealth)
      .catch(() => setGreska("API ne odgovara. Je li pokrenut npm run dev?"));
  }, []);

  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        maxWidth: 640,
        margin: "2rem auto",
        padding: "0 1rem",
      }}
    >
      <h1>Komsilook</h1>
      <p>Kostur projekta radi.</p>
      <ul>
        <li>Frontend: ✅</li>
        <li>API: {health ? "✅" : greska ? `❌ ${greska}` : "…"}</li>
        <li>
          Baza:{" "}
          {health?.db === "ok"
            ? "✅"
            : health?.db === "nije_podesena"
              ? "⚪ nije podešena (.env)"
              : health
                ? "❌"
                : "…"}
        </li>
      </ul>
      <UploadProba />
    </main>
  );
}

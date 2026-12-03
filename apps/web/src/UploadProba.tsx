import { useState } from "react";
import type { GreskaOdgovor, UploadOdgovor } from "@komsilook/shared";

// Probna forma za POST /api/uploads. Amra iz nje uzima logiku za upload u formi za prijavu:
// pošalje se FormData s poljem "photo", a ako odgovor ima gps, forma tamo postavi pin.
export function UploadProba() {
  const [rezultat, setRezultat] = useState<UploadOdgovor | null>(null);
  const [greska, setGreska] = useState<string | null>(null);
  const [salje, setSalje] = useState(false);

  async function posalji(fajl: File) {
    setSalje(true);
    setGreska(null);
    setRezultat(null);
    const body = new FormData();
    body.append("photo", fajl);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body });
      const json = (await res.json()) as UploadOdgovor | GreskaOdgovor;
      if (!res.ok)
        setGreska((json as GreskaOdgovor).polja?.photo ?? (json as GreskaOdgovor).greska);
      else setRezultat(json as UploadOdgovor);
    } catch {
      setGreska("Server ne odgovara");
    } finally {
      setSalje(false);
    }
  }

  return (
    <section>
      <h2>Proba: upload fotografije</h2>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={salje}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void posalji(f);
        }}
      />
      {salje && <p>Šaljem…</p>}
      {greska && <p style={{ color: "crimson" }}>{greska}</p>}
      {rezultat && (
        <div>
          <img
            src={rezultat.url}
            alt="Poslana slika"
            style={{ maxWidth: "100%", borderRadius: 8 }}
          />
          <p>
            {rezultat.width}×{rezultat.height} px.{" "}
            {rezultat.gps
              ? `GPS: ${rezultat.gps.lat}, ${rezultat.gps.lng}${rezultat.gpsInCanton ? "" : " (van Kantona Sarajevo!)"}`
              : "Slika nema GPS, pin se postavlja ručno."}
          </p>
        </div>
      )}
    </section>
  );
}

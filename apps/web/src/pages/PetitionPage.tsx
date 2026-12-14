import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  CILJ_POTPISA,
  type MetaOdgovor,
  type PeticijaOdgovor,
  type StatusPeticije,
} from "@komsilook/shared";
import { ApiGreska } from "../api/client";
import { dohvatiMeta, dohvatiPeticiju } from "../api/petitions";
import { SignPetitionForm } from "../components/SignPetitionForm";

const STATUS: Record<StatusPeticije, { tekst: string; boja: "success" | "info" | "default" }> = {
  AKTIVNA: { tekst: "Collecting signatures", boja: "success" },
  CILJ_DOSTIGNUT: { tekst: "Goal reached", boja: "info" },
  PREDANA: { tekst: "Submitted to the institution", boja: "default" },
  ODGOVORENA: { tekst: "Institution replied", boja: "default" },
};

// Remembers in this browser that the petition was signed, so the form does not show again.
// The server is what really prevents a second signature (one per email).
const kljuc = (id: number) => `komsilook:signed:${id}`;
function procitajPotpisano(id: number) {
  try {
    return localStorage.getItem(kljuc(id)) === "1";
  } catch {
    return false;
  }
}
function zapamtiPotpisano(id: number) {
  try {
    localStorage.setItem(kljuc(id), "1");
  } catch {
    // private mode or storage turned off: the page still works, it just forgets on reload
  }
}

type Stanje =
  | { faza: "ucitava" }
  | { faza: "greska"; poruka: string }
  | { faza: "gotovo"; peticija: PeticijaOdgovor; meta: MetaOdgovor };

export function PetitionPage() {
  const { id = "" } = useParams();
  const [stanje, setStanje] = useState<Stanje>({ faza: "ucitava" });
  const [potpisano, setPotpisano] = useState(false);
  const [upravoPotpisano, setUpravoPotpisano] = useState(false);

  useEffect(() => {
    let aktivno = true; // ignore the answer if the user already moved to another petition
    setStanje({ faza: "ucitava" });
    Promise.all([dohvatiPeticiju(id), dohvatiMeta()])
      .then(([peticija, meta]) => {
        if (!aktivno) return;
        setStanje({ faza: "gotovo", peticija, meta });
        setPotpisano(procitajPotpisano(peticija.id));
      })
      .catch((e: unknown) => {
        if (!aktivno) return;
        const poruka =
          e instanceof ApiGreska && (e.status === 404 || e.status === 400)
            ? "This petition does not exist."
            : e instanceof Error
              ? e.message
              : "Could not load the petition.";
        setStanje({ faza: "greska", poruka });
      });
    return () => {
      aktivno = false;
    };
  }, [id]);

  if (stanje.faza === "ucitava") {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress aria-label="Loading petition" />
      </Box>
    );
  }

  if (stanje.faza === "greska") {
    return (
      <Stack spacing={2} sx={{ py: 4 }}>
        <Alert severity="error">{stanje.poruka}</Alert>
        <Button component={Link} to="/petitions" sx={{ alignSelf: "flex-start" }}>
          All petitions
        </Button>
      </Stack>
    );
  }

  const { peticija, meta } = stanje;
  const status = STATUS[peticija.status] ?? STATUS.AKTIVNA;
  const procenat = Math.min(100, Math.round((peticija.signatures / CILJ_POTPISA) * 100));
  const primaPotpise = peticija.status === "AKTIVNA";

  function nakonPotpisa(signatures: number) {
    setStanje((s) => (s.faza === "gotovo" ? { ...s, peticija: { ...s.peticija, signatures } } : s));
    zapamtiPotpisano(peticija.id);
    setPotpisano(true);
    setUpravoPotpisano(true);
  }

  return (
    <Stack spacing={3} sx={{ maxWidth: 720, mx: "auto" }}>
      <Box>
        <Chip label={status.tekst} color={status.boja} size="small" sx={{ mb: 1 }} />
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: "1.6rem", sm: "2.1rem" } }}>
          {peticija.report.title}
        </Typography>
        <Typography color="text.secondary">
          {peticija.report.category} · {peticija.report.municipality}
        </Typography>
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h5" component="p" sx={{ fontWeight: 700 }}>
          {peticija.signatures}{" "}
          <Typography component="span" color="text.secondary">
            of {CILJ_POTPISA} signatures
          </Typography>
        </Typography>
        <LinearProgress
          variant="determinate"
          value={procenat}
          aria-label={`${peticija.signatures} of ${CILJ_POTPISA} signatures`}
          sx={{ height: 10, borderRadius: 5, my: 1 }}
        />
        <Typography variant="body2" color="text.secondary">
          {peticija.signatures >= CILJ_POTPISA
            ? "The goal is reached. The petition can be sent to the institution."
            : `${CILJ_POTPISA - peticija.signatures} more until it can be sent to the institution.`}
        </Typography>
      </Paper>

      <Box>
        <Typography variant="h6" component="h2" gutterBottom>
          The problem
        </Typography>
        <Typography sx={{ whiteSpace: "pre-line" }}>{peticija.report.description}</Typography>
        <Button component={Link} to={`/problem/${peticija.report.id}`} sx={{ mt: 1, px: 0 }}>
          See the problem on the map
        </Button>
      </Box>

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        {upravoPotpisano ? (
          <Alert severity="success">
            Thank you for signing! Share the petition so more neighbours sign.
          </Alert>
        ) : potpisano ? (
          <Alert severity="info">You have already signed this petition in this browser.</Alert>
        ) : primaPotpise ? (
          <SignPetitionForm
            petitionId={peticija.id}
            municipalities={meta.municipalities}
            onSigned={nakonPotpisa}
          />
        ) : (
          <Alert severity="info">This petition is no longer collecting signatures.</Alert>
        )}
      </Paper>
    </Stack>
  );
}

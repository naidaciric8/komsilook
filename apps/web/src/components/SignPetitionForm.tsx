import { useState, type FormEvent } from "react";
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { PotpisSema, poljaIzZodGreske, type MetaOdgovor, type PotpisUlaz } from "@komsilook/shared";
import { ApiGreska } from "../api/client";
import { potpisiPeticiju } from "../api/petitions";

type Props = {
  petitionId: number;
  municipalities: MetaOdgovor["municipalities"];
  // Called with the new signature count after a successful signature.
  onSigned: (signatures: number) => void;
};

const prazno = { fullName: "", email: "", municipalityId: "", comment: "" };

// Sign form. It checks the fields with the same PotpisSema the server uses (packages/shared),
// so most mistakes show up before anything is sent. The server checks again, because a request
// can also come from outside this form.
export function SignPetitionForm({ petitionId, municipalities, onSigned }: Props) {
  const [polja, setPolja] = useState(prazno);
  const [greske, setGreske] = useState<Record<string, string>>({});
  const [opstaGreska, setOpstaGreska] = useState<string | null>(null);
  const [salje, setSalje] = useState(false);

  const promijeni = (ime: keyof typeof prazno) => (e: { target: { value: string } }) => {
    setPolja((p) => ({ ...p, [ime]: e.target.value }));
    // The message next to a field disappears as soon as the user starts fixing it.
    setGreske((g) => ({ ...g, [ime]: "" }));
  };

  async function posalji(e: FormEvent) {
    e.preventDefault();
    setOpstaGreska(null);

    const ulaz: PotpisUlaz = {
      fullName: polja.fullName,
      email: polja.email,
      municipalityId: Number(polja.municipalityId),
      comment: polja.comment.trim() === "" ? undefined : polja.comment,
    };
    const provjera = PotpisSema.safeParse(ulaz);
    if (!provjera.success) {
      setGreske(poljaIzZodGreske(provjera.error));
      return;
    }

    setSalje(true);
    try {
      const odgovor = await potpisiPeticiju(petitionId, ulaz);
      onSigned(odgovor.signatures);
    } catch (err) {
      if (err instanceof ApiGreska) {
        setGreske(err.polja);
        // A field message is enough when the server named the field; otherwise show it on top.
        if (Object.keys(err.polja).length === 0) setOpstaGreska(err.message);
      } else {
        setOpstaGreska("Something went wrong. Please try again.");
      }
    } finally {
      setSalje(false);
    }
  }

  return (
    <Box component="form" noValidate onSubmit={posalji}>
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Sign this petition
        </Typography>
        {opstaGreska && <Alert severity="error">{opstaGreska}</Alert>}
        <TextField
          label="Full name"
          autoComplete="name"
          value={polja.fullName}
          onChange={promijeni("fullName")}
          error={Boolean(greske.fullName)}
          helperText={greske.fullName}
          required
          fullWidth
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={polja.email}
          onChange={promijeni("email")}
          error={Boolean(greske.email)}
          helperText={greske.email || "Used only to make sure each person signs once."}
          required
          fullWidth
        />
        <TextField
          select
          label="Your municipality"
          value={polja.municipalityId}
          onChange={promijeni("municipalityId")}
          error={Boolean(greske.municipalityId)}
          helperText={greske.municipalityId}
          required
          fullWidth
        >
          {municipalities.map((o) => (
            <MenuItem key={o.id} value={String(o.id)}>
              {o.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Comment (optional)"
          value={polja.comment}
          onChange={promijeni("comment")}
          error={Boolean(greske.comment)}
          helperText={greske.comment || `${polja.comment.length}/500`}
          multiline
          minRows={2}
          fullWidth
        />
        <Button type="submit" variant="contained" size="large" disabled={salje}>
          {salje ? "Signing…" : "Sign"}
        </Button>
        <Typography variant="body2" color="text.secondary">
          This is a digital show of support, not an official petition under the law. Your name and
          email are never shown publicly; only the number of signatures is.
        </Typography>
      </Stack>
    </Box>
  );
}

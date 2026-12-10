import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Paper, Stack, TextField, Typography, Button } from "@mui/material";
import { NovaPrijavaSema } from "@komsilook/shared";

export function ReportForm() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(NovaPrijavaSema) });

  function onSubmit(data: unknown) {
    console.log("Valid report:", data);
  }

  return (
    <Paper elevation={3} sx={{ p: 4, maxWidth: 640, mx: "auto" }}>
      <Stack component="form" spacing={3} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          What's the problem?
        </Typography>
        <TextField
          label="Title"
          {...register("title")}
          error={!!errors.title}
          helperText={errors.title?.message ?? "e.g. Pothole on Zmaja od Bosne"}
        />
        <TextField
          label="Description"
          multiline
          minRows={4}
          {...register("description")}
          error={!!errors.description}
          helperText={errors.description?.message}
        />
        <Button type="submit" variant="contained" size="large">
          Submit report
        </Button>
      </Stack>
    </Paper>
  );
}

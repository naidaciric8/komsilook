import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Proxy: kad frontend pozove /api/... ili /uploads/..., Vite to proslijedi na API (port 3000).
// Zato je u pregledniku sve na istoj adresi (localhost:5173) i kolačići rade bez CORS-a.
// Na deployu isto radi Vercel rewrite (vidi vercel.json).
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:3000",
      "/uploads": "http://127.0.0.1:3000",
    },
  },
});

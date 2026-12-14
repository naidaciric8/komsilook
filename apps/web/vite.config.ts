import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Proxy: when the frontend calls /api/... or /uploads/..., Vite forwards it to the API (port 3000).
// Everything stays on one address in the browser (localhost:5173), so cookies work without CORS.
// In production, a Vercel rewrite does the same (see vercel.json).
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

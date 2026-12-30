import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
    server: { proxy: { "/api": "http://localhost:8000" } }, // only used by `npm run dev`
  },
});

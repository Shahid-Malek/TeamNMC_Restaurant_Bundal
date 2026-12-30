import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  redirects: { "/": "/order/" }, // the customer page remembers the table, so the plain link brings a guest back
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 }, // the server's security rules refuse scripts inside a page
    server: { proxy: { "/api": "http://localhost:8000" } }, // only used by `npm run dev`
  },
});

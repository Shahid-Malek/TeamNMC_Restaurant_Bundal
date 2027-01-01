import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()], // one index.html with everything in it, for any plain host
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});

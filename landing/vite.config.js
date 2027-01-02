import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** The browser shows a page when its script has run, and the last page until then. Without this an empty page flashes by. */
const showWhenReady = { name: "show-when-ready", enforce: "post", generateBundle: { order: "post", handler(_, files) {
  for (const file of Object.values(files)) if (file.fileName.endsWith(".html")) file.source = file.source.replace('<script type="module"', '<script type="module" blocking="render"');
} } };

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), viteSingleFile(), showWhenReady], // one file with everything in it, for any plain host
  // That works for one page at a time, so `npm run build` runs twice. The second run adds team.html.
  build: mode === "team" ? { rollupOptions: { input: "team.html" }, emptyOutDir: false, copyPublicDir: false } : {},
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
}));

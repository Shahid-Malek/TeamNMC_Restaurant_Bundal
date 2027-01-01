import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

/** Name every script a page needs in its <head>, so that a phone fetches them together and not one after the other. */
const preloadScripts = {
  name: "preload-scripts",
  hooks: {
    "astro:build:done": ({ dir }) => {
      const imports = (path) => [...readFileSync(new URL(`.${path}`, dir), "utf8").matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)].map(([, file]) => `/_astro/${file}`);
      for (const file of readdirSync(dir, { recursive: true }).filter((name) => name.endsWith("index.html"))) {
        const page = new URL(file, dir), html = readFileSync(page, "utf8");
        const scripts = new Set([...html.matchAll(/type="module" src="([^"]+)"/g)].map(([, path]) => path));
        for (const path of scripts) imports(path).forEach((found) => scripts.add(found)); // a Set also visits what is added on the way
        writeFileSync(page, html.replace("</head>", `${[...scripts].map((path) => `<link rel="modulepreload" href="${path}">`).join("")}</head>`));
      }
    },
  },
};

export default defineConfig({
  integrations: [preloadScripts],
  redirects: { "/": "/order/" }, // the customer page remembers the table, so the plain link brings a guest back
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 }, // the server's security rules refuse scripts inside a page
    server: { proxy: { "/api": "http://localhost:8000" } }, // only used by `npm run dev`
  },
});

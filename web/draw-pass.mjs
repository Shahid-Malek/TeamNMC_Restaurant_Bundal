// Draws the pictures of the Apple Wallet card into backend/pass_pictures. Run after changing the design:
//   node draw-pass.mjs        (needs Google Chrome; set CHROME if it is somewhere else)
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lattice, LOOK, STAR } from "./src/stamps.js";

// The same mixes as in src/card.js, worked out for the look in stamps.js.
const FOIL = ["#fdc394", LOOK.foil, "#b0662a"], SLOT = "#2f6461";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const target = fileURLToPath(new URL("../backend/pass_pictures/", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "pass-"));
mkdirSync(target, { recursive: true });

const foil = `<defs><linearGradient id="foil" x1="0" y1="0" x2="1" y2="1">${FOIL.map((colour, n) => `<stop offset="${n / 2}" stop-color="${colour}"/>`).join("")}</linearGradient></defs>`;

function strip(stamps) {
  const width = 400, height = 153.6; // the shape of 375 × 144
  const stars = lattice(width, height).map(({ x, y, stamp }) => `<g transform="translate(${x} ${y})">${stamp === null
    ? `<path d="${STAR}" fill="none" stroke="${LOOK.foil}" stroke-opacity=".28" stroke-width="1"/>`
    : stamp < stamps
      ? `<path d="${STAR}" fill="url(#foil)" stroke="${LOOK.ground}" stroke-width="3"/><path d="${STAR}" transform="translate(12.8 12.8) scale(.6)" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/>`
      : `<path d="${STAR}" fill="${SLOT}" stroke="${LOOK.ground}" stroke-width="3"/><path d="${STAR}" transform="translate(2.5 2.5) scale(.92)" fill="none" stroke="${LOOK.foil}" stroke-width="1.3"/>`}</g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${foil}<rect width="100%" height="100%" fill="${LOOK.ground}"/>${stars.join("")}</svg>`;
}

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${foil}<rect width="96" height="96" fill="${LOOK.ground}"/><path d="${STAR}" transform="translate(16 16)" fill="url(#foil)"/></svg>`;
const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${foil}<path d="${STAR}" transform="translate(4 4) scale(.875)" fill="url(#foil)"/></svg>`;

function draw(name, svg, width, height, scale) {
  const page = join(work, "page.html"), size = `width:${width}px;height:${height}px`;
  writeFileSync(page, `<!doctype html><style>*{margin:0}svg{display:block;${size}}</style>${svg}`);
  const file = join(target, scale === 1 ? `${name}.png` : `${name}@${scale}x.png`);
  execFileSync(CHROME, ["--headless=new", "--hide-scrollbars", "--default-background-color=00000000", `--user-data-dir=${join(work, "profile")}`,
    `--force-device-scale-factor=${scale}`, `--window-size=${width},${height}`, `--screenshot=${file}`, `file://${page}`], { stdio: "ignore" });
}

for (const scale of [1, 2, 3]) {
  draw("icon", icon, 29, 29, scale);
  draw("logo", logo, 50, 50, scale);
}
for (let stamps = 0; stamps <= 8; stamps++) for (const scale of [2, 3]) draw(`strip-${stamps}`, strip(stamps), 375, 144, scale);
rmSync(work, { recursive: true });

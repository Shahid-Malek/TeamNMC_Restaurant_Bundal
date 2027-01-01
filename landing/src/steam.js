// The steam: a bank of soft round puffs, lit from the upper left, drawn once. CSS uses it as var(--steam).
import { dice } from "./rules.js";

const W = 1200, H = 600;

export function drawSteam() {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H }), context = canvas.getContext("2d"), roll = dice(5);
  const edge = (x) => H * (0.34 + 0.11 * Math.sin(x / 97 + 1) + 0.08 * Math.sin(x / 41) + 0.07 * Math.sin(x / 211 + 2)); // the upper edge of the bank
  for (let i = 0; i < 620; i++) {
    const depth = i / 620, x = roll() * (W + 200) - 100, y = edge(x) + depth * H * 0.72 + (roll() - 0.5) * 60; // the lower ones are nearer
    const size = 26 + 78 * depth + 46 * roll();
    const puff = context.createRadialGradient(x - size * 0.28, y - size * 0.34, 0, x, y, size);
    puff.addColorStop(0, `rgb(255 250 244 / ${0.3 + 0.16 * roll()})`);
    puff.addColorStop(0.45, "rgb(252 232 220 / 0.24)");
    puff.addColorStop(0.8, "rgb(226 176 166 / 0.07)");
    puff.addColorStop(1, "rgb(226 176 166 / 0)");
    context.fillStyle = puff;
    context.fillRect(x - size, y - size, size * 2, size * 2);
  }
  return new Promise((done) => canvas.toBlob((blob) => done(URL.createObjectURL(blob))));
}

/** Slow, fast, slow. Takes and gives 0 to 1. */
export const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The mask of the scene that comes in, from the right. Its soft edge is 35% wide. */
export const wipeMask = (p) => `linear-gradient(to left, #000 ${p * 135 - 35}%, rgb(0 0 0 / 0.6) ${p * 135 - 17.5}%, transparent ${p * 135}%)`;

export const nextSlide = (slide) => (slide + 1) % 3;

/** The same rule as the app: whole paise, and the first shares take what is left over. */
export function splitBill(paise, people) {
  const share = Math.floor(paise / people), left = paise % people;
  return Array.from({ length: people }, (_, person) => share + (person < left ? 1 : 0));
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const rupees = (paise) => inr.format(paise / 100);

/** Random numbers that are the same on every visit. */
export function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How to move a picture so that a square part of it fills the height: first scaled, then this much from the left and the top. */
export function lookAt({ x, y, size }, { width, height }) {
  const scale = height / size, seen = width / scale;
  return { scale, x: Math.min(Math.max(x - (seen - size) / 2, 0), width - seen), y };
}

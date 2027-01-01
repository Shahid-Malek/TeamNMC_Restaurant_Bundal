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

/** How to move a picture so that a square part of it fills the height: first scaled, then this much from the left and the top. */
export function lookAt({ x, y, size }, { width, height }) {
  const scale = height / size, seen = width / scale;
  return { scale, x: Math.min(Math.max(x - (seen - size) / 2, 0), width - seen), y };
}

/** Where a page is when `seen` screens have gone by: `coming` in from below (1 to 0), `play` of its big moment (0 to 1)
    for the `extra` screens that it stays locked, and then `leaving` under the next page (0 to 1). */
export function pagePlace(seen, start, extra = 0) {
  const within = (value) => Math.min(Math.max(value, 0), 1);
  return { coming: within(start - seen), play: extra ? within((seen - start) / extra) : 1, leaving: within(seen - start - extra) };
}

/** The next place to scroll to, down (1) or up (-1) from `now`, or undefined at the end. The browser rounds places, so one pixel is no distance. */
export const nextPlace = (places, now, direction) =>
  direction > 0 ? places.find((place) => place > now + 1) : places.findLast((place) => place < now - 1);

/** Is this turn of the wheel a new push, or does a trackpad still roll out? A roll only gets slower, and a mouse wheel comes in even steps. */
export function isNewPush(last, { delta, time }) {
  if (!last || time - last.time > 160 || delta * last.delta < 0) return true;
  const was = Math.abs(last.delta), now = Math.abs(delta);
  return now > was * 1.3 + 4 || (now === was && now >= 100);
}

/** A spring that pulls to `to`: where it is, and how fast, after `ms`. More `pull` is quicker. With `damping` 1 it never swings past
    from rest, with less it is elastic. A new `to` in the middle keeps the speed, so nothing jerks. */
export function spring({ at, speed }, to, pull, ms, damping = 1) {
  const time = ms / 1000, away = at - to, fade = Math.exp(-damping * pull * time);
  if (damping === 1) {
    const push = speed + pull * away;
    return { at: to + (away + push * time) * fade, speed: (speed - push * pull * time) * fade };
  }
  const beat = pull * Math.sqrt(1 - damping ** 2), push = (speed + damping * pull * away) / beat;
  const cos = Math.cos(beat * time), sin = Math.sin(beat * time);
  return { at: to + (away * cos + push * sin) * fade, speed: ((push * beat - damping * pull * away) * cos - (away * beat + damping * pull * push) * sin) * fade };
}

/** Cuts the path of a 29 x 29 QR code into steps that build it: first the three squares in the corners, then the rest, well mixed. */
export function qrSteps(path, count) {
  const steps = Array.from({ length: count }, () => "");
  for (const [, x, y, long] of path.matchAll(/M(\d+) (\d+)h(\d+)v1/g)) {
    for (let at = +x; at < +x + +long; at++) {
      const corner = (at < 7 && y < 7) || (at > 21 && y < 7) || (at < 7 && y > 21);
      steps[corner ? 0 : 1 + (at * 7919 + y * 104729 + at * y * 31) % (count - 1)] += `M${at} ${y}h1v1h-1z`;
    }
  }
  return steps;
}

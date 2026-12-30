// Small surprises for curious guests. They are only for fun: none of them changes a price, a prize or an order.
import { h } from "./lib.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const COLOURS = ["var(--accent-user)", "var(--accent-owner)", "var(--status-cooking)"];

/** A click handler that runs `task` after `count` quick clicks. Lives as long as the page, even if the element is drawn again. */
export function taps(count, task) {
  let times = [];
  return (event) => {
    times = [...times.filter((time) => event.timeStamp - time < 2500), event.timeStamp];
    if (times.length < count) return;
    times = [];
    task(event);
  };
}

/** The stars of the lattice come loose and fall down the screen. */
export function starfall() {
  if (calm.matches) return;
  const box = h("div", { class: "pointer-events-none fixed inset-0 z-50 overflow-hidden", "aria-hidden": "true" });
  document.body.append(box);
  const falls = Array.from({ length: 36 }, (_, n) => {
    const star = h("span", { class: "absolute -top-12 block", style: `left:${Math.random() * 100}%;width:${18 + Math.random() * 26}px;aspect-ratio:1;background:${COLOURS[n % 3]};mask:var(--jali-star) center/contain no-repeat` });
    box.append(star);
    const turn = (Math.random() - 0.5) * 900, side = (Math.random() - 0.5) * 160;
    return star.animate([{ transform: "none" }, { transform: `translate(${side}px, 115vh) rotate(${turn}deg)` }],
      { duration: 1800 + Math.random() * 1600, delay: Math.random() * 700, easing: "cubic-bezier(.4, .1, .8, .7)", fill: "both" }).finished;
  });
  Promise.allSettled(falls).then(() => box.remove());
}

/** Guests who are polite to the kitchen get an answer. */
export const isPolite = (note) => /\b(please|thanks|thank you|shukriya|dhanyava+d|kripya)\b/i.test(note);

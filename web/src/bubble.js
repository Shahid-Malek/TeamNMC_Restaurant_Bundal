// The bubble behind the chosen button of a row. When another one is chosen it stretches over to it, like a drop of oil.
// Any element with class "bubbles" and an id gets one; the chosen child has aria-pressed="true" or aria-current.
import { h } from "./lib.js";

const TIME = 520; // milliseconds
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const rows = new Map(); // where the bubble of each row is, kept because pages draw their rows again and again

const shape = ({ top, right, bottom, left }) => `inset(${top}px ${right}px ${bottom}px ${left}px round 99px)`;
const change = (box, across, up) => ({ top: box.top + up, right: box.right + across, bottom: box.bottom + up, left: box.left + across });

/** The front edge arrives while the back edge is still where it was. Then the back edge snaps after it and wobbles. */
function stretch(from, to) {
  const both = Object.fromEntries(Object.keys(to).map((side) => [side, Math.min(from[side], to[side])]));
  const flat = from.top === to.top;
  return [
    { clipPath: shape(from), easing: "cubic-bezier(.4, 0, .4, 1)" },
    { clipPath: shape(change(both, 0, flat ? 5 : 0)), offset: 0.38, easing: "cubic-bezier(.3, 0, .2, 1)" },
    { clipPath: shape(change(to, 5, -1)), offset: 0.76, easing: "ease-in-out" },
    { clipPath: shape(to) },
  ];
}

function place(row) {
  const chosen = row.querySelector(':scope > [aria-pressed="true"], :scope > [aria-current]');
  const old = row.querySelector(":scope > .bubble");
  if (!chosen?.offsetWidth) return old?.remove();
  const layer = old ?? h("span", { class: "bubble", "aria-hidden": "true" });
  const width = row.scrollWidth, height = row.clientHeight;
  const to = {
    top: chosen.offsetTop, right: width - chosen.offsetLeft - chosen.offsetWidth,
    bottom: height - chosen.offsetTop - chosen.offsetHeight, left: chosen.offsetLeft,
  };
  const known = rows.get(row.id), size = `${width} ${height}`;
  const moved = known && shape(known.to) !== shape(to);
  if (old && !moved && known) return;
  Object.assign(layer.style, { width: `${width}px`, height: `${height}px`, clipPath: shape(to) });
  if (!old) row.prepend(layer);
  // After a change of size the numbers mean another place, so the bubble jumps.
  const now = moved ? { to, size, from: known.size === size ? known.to : to, start: performance.now() } : known ?? { to, size, from: to, start: -TIME };
  rows.set(row.id, now);
  const done = performance.now() - now.start;
  if (calm.matches || done >= TIME || now.from === to) return;
  layer.animate(stretch(now.from, now.to), TIME).currentTime = done; // goes on where it was if the row was drawn again
}

const placeAll = () => document.querySelectorAll(".bubbles").forEach(place);
new MutationObserver(placeAll).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed", "aria-current"] });
addEventListener("resize", placeAll);
document.fonts.ready.then(placeAll); // the words get their final width

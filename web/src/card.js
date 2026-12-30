// The loyalty card as guests see it. The same stars as in Apple Wallet, see stamps.js.
import { h, svg } from "./lib.js";
import { COPPER, lattice, STAR } from "./stamps.js";

const WIDTH = 400, HEIGHT = 252; // the shape of a bank card
const foil = () => svg("defs", {}, svg("linearGradient", { id: "foil", x2: 1, y2: 1 },
  COPPER.map((colour, n) => svg("stop", { offset: n / 2, "stop-color": colour }))));

/** The card with its two sides. Stamps above `from` are pressed in while the guest looks. Without an id there is no back yet. */
export function cardView(card, from = card.stamps) {
  const { id, stamps, needed } = card;
  const number = id && `No. ${String(card.number).padStart(6, "0")}`;
  const front = h("div", { class: "loyalty-side" },
    stampPicture(stamps, from),
    h("div", { class: "absolute inset-0 flex flex-col justify-between px-6 py-4.5" },
      h("div", { class: "flex items-baseline justify-between gap-4" },
        h("p", { class: "truncate font-display text-xl" }, card.restaurant),
        h("p", { class: "shrink-0 font-semibold text-highlight" }, `${Math.min(stamps, needed)} of ${needed}`)),
      h("div", { class: "flex items-baseline justify-between gap-4 text-highlight" },
        h("p", { class: "truncate" }, card.name || "Loyalty card"), number && h("p", { class: "shrink-0 tabular-nums" }, number))),
    h("div", { class: "loyalty-shine" }));
  const back = id && h("div", { class: "loyalty-side loyalty-back", inert: true },
    h("div", { class: "flex h-full items-center gap-4 p-6" },
      h("img", { src: `/api/cards/${encodeURIComponent(id)}/qr.png`, alt: "Code of this card", width: 168, height: 168, class: "aspect-square h-full w-auto shrink-0 rounded-lg" }),
      h("div", { class: "grid gap-2" },
        h("p", { class: "font-display text-lg leading-tight" }, "Your code"),
        h("p", { class: "text-sm leading-snug text-highlight" }, "Scan it with a new phone. Keep it private: it is your card."))));
  const turn = () => {
    const turned = view.toggleAttribute("data-turned");
    front.inert = turned;
    back.inert = !turned;
    button.textContent = turned ? "Show the stamps" : "Show the card's code";
  };
  const lean = ({ offsetX, offsetY }) => {
    view.style.setProperty("--x", (offsetX / view.clientWidth) * 2 - 1);
    view.style.setProperty("--y", (offsetY / view.clientHeight) * 2 - 1);
  };
  const rest = () => { view.style.removeProperty("--x"); view.style.removeProperty("--y"); };
  const view = h("div", { class: "loyalty" }, h("div", { class: "loyalty-body" }, front, back));
  // Measured on a still layer: a card that moves under the finger would keep changing the numbers.
  const touch = h("div", { class: "relative" }, view, h("div", { class: "absolute inset-0 mx-auto max-w-104", onpointermove: lean, onpointerleave: rest, onclick: back && turn }));
  const button = back && h("button", { type: "button", class: "btn", onclick: turn }, "Show the card's code");
  return h("div", { class: "grid gap-4" }, touch, button);
}

function stampPicture(stamps, from) {
  const stars = lattice(WIDTH, HEIGHT);
  const place = ({ x, y }) => `translate(${x} ${y})`;
  return svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: "loyalty-stamps", role: "img", "aria-label": `${Math.min(stamps, 8)} of 8 stamps` }, foil(),
    svg("g", { class: "loyalty-lattice", fill: "none", stroke: COPPER[1], "stroke-opacity": 0.35 },
      stars.filter((star) => star.stamp === null).map((star) => svg("path", { d: STAR, transform: place(star) }))),
    stars.filter((star) => star.stamp !== null).map((star) => svg("g", { transform: place(star) },
      svg("path", { d: STAR, transform: "translate(2.5 2.5) scale(.92)", fill: "#1E382E", stroke: COPPER[1], "stroke-width": 1.3 }),
      star.stamp < stamps && svg("g", { class: star.stamp >= from && "stamp-new" },
        svg("path", { d: STAR, fill: "url(#foil)", stroke: "#172C24", "stroke-width": 3 }),
        svg("path", { d: STAR, transform: "translate(12.8 12.8) scale(.6)", fill: "none", stroke: "#5B3A18", "stroke-opacity": 0.55, "stroke-width": 1.6 })))));
}

/** Eight small stars, for the line on the bill. */
export function miniStamps(stamps) {
  return svg("svg", { viewBox: "0 0 256 128", class: "h-12 w-24 shrink-0", "aria-hidden": "true" },
    lattice(256, 128).filter((star) => star.stamp !== null).map(({ x, y, stamp }) => svg("path", {
      d: STAR, transform: `translate(${x + 4} ${y + 4}) scale(.875)`, fill: stamp < stamps ? COPPER[1] : "none", stroke: COPPER[1], "stroke-width": 3 })));
}

/** Only where it works: on Apple devices, once the server has a certificate. */
export const walletButton = (card) => card.wallet && /iPhone|iPad|Macintosh/.test(navigator.userAgent)
  && h("a", { class: "btn-main grid place-items-center bg-ink", href: `/api/cards/${encodeURIComponent(card.id)}/wallet.pkpass` }, "Save to Apple Wallet");

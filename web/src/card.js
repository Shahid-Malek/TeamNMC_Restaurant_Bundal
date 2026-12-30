// The loyalty card as guests see it. The same stars as in Apple Wallet, see stamps.js.
import { h, svg } from "./lib.js";
import { taps } from "./eggs.js";
import { inkOn, lattice, SHAPES, STAR } from "./stamps.js";

const WIDTH = 400, HEIGHT = 252; // the shape of a bank card
const foil = () => svg("defs", {}, svg("linearGradient", { id: "foil", x2: 1, y2: 1 },
  ["var(--foil) 55%, white", "var(--foil), var(--foil)", "var(--foil) 70%, black"].map((mix, n) => svg("stop", { offset: n / 2, style: `stop-color: color-mix(in srgb, ${mix})` }))));

/** The colours the owner has chosen, for .loyalty and .card-line in styles.css. */
export const cardColours = ({ ground, foil }) => `--ground: ${ground}; --foil: ${foil}; --card-ink: ${inkOn(ground)}`;

/** The card with its two sides. Stamps above `from` are pressed in while the guest looks. Without an id there is no back yet. */
export function cardView(card, from = card.stamps) {
  const { id, stamps, needed, title } = card;
  const number = id && `No. ${String(card.number).padStart(6, "0")}`;
  const front = h("div", { class: "loyalty-side" },
    stampPicture(card, from),
    h("div", { class: "absolute inset-0 flex flex-col justify-between px-6 py-4.5" },
      h("div", { class: "flex items-baseline justify-between gap-4" },
        h("p", { class: "truncate font-display text-xl" }, card.restaurant),
        h("p", { class: "shrink-0 font-semibold" }, `${Math.min(stamps, needed)} of ${needed}`)),
      h("div", { class: "flex items-baseline justify-between gap-4" },
        h("p", { class: "truncate" }, [title, card.name].filter(Boolean).join(", ")), number && h("p", { class: "shrink-0 tabular-nums" }, number))),
    h("div", { class: "loyalty-shine" }));
  const back = id && h("div", { class: "loyalty-side loyalty-back", inert: true },
    h("div", { class: "flex h-full items-center gap-4 p-6" },
      h("img", { src: `/api/cards/${encodeURIComponent(id)}/qr.png`, alt: "Code of this card", width: 168, height: 168, class: "aspect-square h-full w-auto shrink-0 rounded-lg" }),
      h("div", { class: "grid gap-2" },
        h("p", { class: "font-display text-lg leading-tight" }, "Your code"),
        h("p", { class: "text-sm leading-snug" }, "Scan it with a new phone. Keep it private: it is your card."))));
  const shimmer = taps(6, () => view.classList.add("loyalty-rainbow")); // an easter egg
  const turn = (event) => {
    shimmer(event);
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
  const view = h("div", { class: "loyalty", style: cardColours(card) }, h("div", { class: "loyalty-body" }, front, back));
  // Measured on a still layer: a card that moves under the finger would keep changing the numbers.
  const touch = h("div", { class: "relative" }, view, h("div", { class: "absolute inset-0 mx-auto max-w-104", onpointermove: lean, onpointerleave: rest, onclick: back && turn }));
  const button = back && h("button", { type: "button", class: "btn", onclick: turn }, "Show the card's code");
  return h("div", { class: "grid gap-4" }, touch, button);
}

function stampPicture({ stamps, needed, shape }, from) {
  const stars = lattice(WIDTH, HEIGHT, needed), d = SHAPES[shape];
  const place = ({ x, y }) => `translate(${x} ${y})`;
  return svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: "loyalty-stamps", role: "img", "aria-label": `${Math.min(stamps, needed)} of ${needed} stamps` }, foil(),
    svg("g", { class: "loyalty-lattice", fill: "none", stroke: "var(--foil)", "stroke-opacity": 0.35 },
      stars.filter((star) => star.stamp === null).map((star) => svg("path", { d: STAR, transform: place(star) }))),
    stars.filter((star) => star.stamp !== null).map((star) => svg("g", { transform: place(star) },
      svg("path", { d, "fill-rule": "evenodd", transform: "translate(4 4) scale(.875)", class: "stamp-slot", stroke: "var(--foil)", "stroke-width": 1.4 }),
      star.stamp < stamps && svg("g", { class: star.stamp >= from && "stamp-new" },
        svg("path", { d, "fill-rule": "evenodd", fill: "url(#foil)", stroke: "var(--ground)", "stroke-width": 3 }),
        shape === "star" && svg("path", { d, transform: "translate(12.8 12.8) scale(.6)", fill: "none", stroke: "#000", "stroke-opacity": 0.35, "stroke-width": 1.6 })))));
}

/** The stamps in small, for the line on the bill. */
export function miniStamps({ needed, shape }, stamps) {
  const width = needed * 32;
  return svg("svg", { viewBox: `0 0 ${width} 128`, class: "h-12 shrink-0", "aria-hidden": "true" },
    lattice(width, 128, needed).filter((star) => star.stamp !== null).map(({ x, y, stamp }) => svg("path", {
      d: SHAPES[shape], "fill-rule": "evenodd", transform: `translate(${x + 4} ${y + 4}) scale(.875)`, fill: stamp < stamps ? "var(--foil)" : "none", stroke: "var(--foil)", "stroke-width": 3 })));
}

/** Only where it works: on Apple devices, once the server has a certificate. */
export const walletButton = (card) => card.wallet && /iPhone|iPad|Macintosh/.test(navigator.userAgent)
  && h("a", { class: "btn-main grid place-items-center border-ink bg-ink text-bg", href: `/api/cards/${encodeURIComponent(card.id)}/wallet.pkpass` }, "Save to Apple Wallet");

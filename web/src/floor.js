// Draws the floor plan from above: the room, tables with their seats, and fixtures.
// Every length is in centimetres, and x, y is the middle of a thing.
import { svg } from "./lib.js";

export const WALL = 16;
const SEAT_ROOM = 45; // what a seat takes up beside its table

const TABLE_SIZES = {
  round: { 2: [80, 80], 4: [105, 105], 6: [135, 135], 8: [165, 165] },
  square: { 2: [75, 75], 4: [90, 90], 6: [130, 130], 8: [140, 140] },
  long: { 2: [110, 65], 4: [130, 80], 6: [190, 85], 8: [220, 90] },
};
// Chairs at the top, right, bottom and left side.
const CHAIRS = {
  square: { 2: [1, 0, 1, 0], 4: [1, 1, 1, 1], 6: [2, 1, 2, 1], 8: [2, 2, 2, 2] },
  long: { 2: [0, 1, 0, 1], 4: [2, 0, 2, 0], 6: [3, 0, 3, 0], 8: [3, 1, 3, 1] },
};
// `width` and `depth` are the smallest size, the largest size and the step. `edge` things sit in the outer wall.
export const FIXTURES = {
  wall: { name: "Wall", w: 200, h: 15, width: [50, 3000, 50] },
  door: { name: "Door", w: 100, h: 15, width: [80, 200, 20], edge: true },
  window: { name: "Window", w: 200, h: 15, width: [50, 800, 50], edge: true },
  counter: { name: "Counter", w: 250, h: 70, width: [100, 1000, 50], depth: [50, 150, 10] },
  kitchen: { name: "Kitchen", w: 300, h: 200, width: [150, 1500, 50], depth: [100, 1500, 50] },
  washroom: { name: "Washroom", w: 200, h: 180, width: [100, 1000, 50], depth: [100, 1000, 50] },
  plant: { name: "Plant", w: 60, h: 60, width: [40, 120, 20] },
};

export const isTable = (thing) => "seats" in thing;
export const nameOf = (thing) => (isTable(thing) ? thing.label : FIXTURES[thing.kind].name);

/** Width and depth before turning, with the seats. */
export function footprint(thing) {
  if (!isTable(thing)) return [thing.w, thing.h];
  const [w, h] = TABLE_SIZES[thing.shape][thing.seats];
  if (thing.shape === "round") return [w + 2 * SEAT_ROOM, h + 2 * SEAT_ROOM];
  if (thing.seating === "booth") return [w, h + 2 * SEAT_ROOM];
  const [top, right] = CHAIRS[thing.shape][thing.seats];
  return [w + (right && 2 * SEAT_ROOM), h + (top && 2 * SEAT_ROOM)];
}

/** The whole room. `props(thing)` gives extra attributes, `mark(thing)` a class for a dashed outline. */
export function drawFloor(plan, { props = () => ({}), mark = () => null, grid = false } = {}) {
  const { width, height, style, fixtures, tables } = plan;
  const edge = WALL + 6;
  const all = [...fixtures, ...tables];
  return svg("svg", {
    viewBox: `${-edge} ${-edge} ${width + 2 * edge} ${height + 2 * edge}`,
    // Wider than a phone, so that tables stay big enough to tap.
    class: "block w-full min-w-(--phone) select-none lg:min-w-(--desk)", style: `--phone: ${width * 0.72}px; --desk: ${width * 0.5}px`,
    role: "group", "aria-label": "Floor plan",
  },
  svg("defs", {}, floorPattern(style), svg("pattern", { id: "grid", width: 50, height: 50, patternUnits: "userSpaceOnUse" },
    svg("circle", { cx: 25, cy: 25, r: 2.5, class: "fill-secondary" }))),
  svg("rect", { x: -WALL, y: -WALL, width: width + 2 * WALL, height: height + 2 * WALL, rx: 4, class: "fill-ink" }),
  svg("rect", { width, height, class: "fill-page" }), // or the walls would shine through the wood
  svg("rect", { width, height, fill: "url(#floor)" }),
  grid && svg("rect", { width, height, fill: "url(#grid)" }),
  all.map((thing) => drawThing(thing, props(thing), mark(thing))));
}

function floorPattern(style) {
  const pattern = (width, height, ...content) =>
    svg("pattern", { id: "floor", width, height, patternUnits: "userSpaceOnUse" },
      svg("rect", { width, height, class: style === "wood" ? "fill-accent/30" : style === "tiles" ? "fill-bg" : "fill-page" }), content);
  const lines = (d, opacity) => svg("path", { d, class: "fill-none stroke-secondary", "stroke-width": 1.5, "stroke-opacity": opacity });
  return {
    wood: () => pattern(240, 60, lines("M0 0H240M0 20H240M0 40H240M60 0V20M180 20V40M110 40V60", 0.35)),
    checks: () => pattern(100, 100, svg("path", { d: "M0 0H50V100H100V50H0Z", class: "fill-highlight" })),
    tiles: () => pattern(60, 60, lines("M0 0H60M0 0V60", 0.45)),
    plain: () => pattern(100, 100),
  }[style]();
}

export function drawThing(thing, props = {}, mark = null) {
  const [w, h] = footprint(thing);
  return svg("g", { transform: `translate(${thing.x} ${thing.y})`, ...props },
    svg("g", { transform: `rotate(${thing.angle})` },
      // An invisible area, so that a finger does not have to hit a thin wall.
      svg("rect", { x: -w / 2 - 8, y: -h / 2 - 8, width: w + 16, height: h + 16, fill: "transparent" }),
      isTable(thing) ? drawTable(thing) : DRAW[thing.kind](thing),
      mark && svg("rect", {
        x: -w / 2 - 6, y: -h / 2 - 6, width: w + 12, height: h + 12, rx: 10,
        class: `fill-none ${mark}`, "stroke-width": 5, "stroke-dasharray": "14 8",
      })),
    isTable(thing) && tableText(thing));
}

// Tables. An open table is filled with its chairs pulled out. With orders it has the colour of their status (`tone`).
// A closed one is white with its chairs pushed in.

function drawTable({ shape, seats, seating, open, tone }) {
  const [w, h] = TABLE_SIZES[shape][seats];
  const top = { class: tone ? `tone-${tone} fill-(--tone) stroke-panel` : open ? "fill-brand stroke-panel" : "fill-bg stroke-secondary", "stroke-width": 3 };
  const seatsAround = seating === "booth" ? (shape === "round" ? roundSofa(w / 2, seats) : sofas(w, h, seats)) : chairs(shape, seats, w, h, open);
  return [seatsAround, shape === "round"
    ? svg("circle", { r: w / 2, ...top })
    : svg("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: 9, ...top })];
}

function chairs(shape, seats, w, h, open) {
  const gap = open ? 20 : 8;
  const chair = (turn, along, distance) => svg("g", {
    transform: `rotate(${turn}) translate(${along} ${-distance - gap})`, class: "fill-secondary stroke-panel", "stroke-width": 2,
  },
  svg("rect", { x: -20, y: -18, width: 40, height: 38, rx: 9 }),
  svg("rect", { x: -21, y: -22, width: 42, height: 10, rx: 5, class: "fill-ink" })); // the back
  if (shape === "round") return Array.from({ length: seats }, (_, n) => chair((360 / seats) * n, 0, w / 2));
  return CHAIRS[shape][seats].flatMap((count, side) => {
    const [length, distance] = side % 2 ? [h, w / 2] : [w, h / 2];
    return Array.from({ length: count }, (_, n) => chair(90 * side, (length / count) * (n + 0.5) - length / 2, distance));
  });
}

const SOFA = { class: "fill-accent stroke-panel", "stroke-width": 2 };

function sofas(w, h, seats) {
  const cushion = w / (seats / 2);
  return [0, 180].map((turn) => svg("g", { transform: `rotate(${turn}) translate(${-w / 2} ${-h / 2 - 42})` },
    svg("rect", { width: w, height: 40, rx: 8, ...SOFA }),
    Array.from({ length: seats / 2 - 1 }, (_, n) => svg("path", { d: `M${cushion * (n + 1)} 10V40`, class: "stroke-panel", "stroke-width": 2 })),
    svg("rect", { width: w, height: 12, rx: 6, class: "fill-ink" })));
}

/** One curved sofa, open at the bottom so that guests can get in. */
function roundSofa(r, seats) {
  const at = (angle, radius) => [radius * Math.sin(angle), -radius * Math.cos(angle)].map((n) => n.toFixed(1)).join(" ");
  const half = (Math.PI * 2) / 3;
  const arc = (radius, sweep, to) => `A${radius} ${radius} 0 1 ${sweep} ${at(to, radius)}`;
  const inner = r + 3, outer = r + 42;
  const ring = `M${at(-half, inner)}${arc(inner, 1, half)}L${at(half, outer)}${arc(outer, 0, -half)}Z`;
  return [
    svg("path", { d: ring, "stroke-linejoin": "round", ...SOFA }),
    Array.from({ length: seats - 1 }, (_, n) => {
      const angle = -half + ((2 * half) / seats) * (n + 1);
      return svg("path", { d: `M${at(angle, inner)}L${at(angle, outer - 8)}`, class: "stroke-panel", "stroke-width": 2 });
    }),
    svg("path", { d: `M${at(-half, outer - 5)}${arc(outer - 5, 1, half)}`, class: "fill-none stroke-ink", "stroke-width": 10, "stroke-linecap": "round" }),
  ];
}

/** Always upright. "Table 5" is shown as a large 5, other names are made to fit. */
function tableText({ label, shape, seats, angle, open, now = "Open", tone }) {
  const [w, h] = TABLE_SIZES[shape][seats];
  const short = label.replace(/^table\s+(?=\S)/i, "");
  const room = (angle % 180 === 0 ? w : Math.min(w, h)) * (shape === "round" ? 0.8 : 0.9);
  const size = Math.min(36, room / (Math.max(short.length, 1) * 0.6));
  return svg("g", { class: `pointer-events-none ${tone ? "fill-on-status" : open ? "fill-on-brand" : "fill-ink"}`, "text-anchor": "middle" },
    svg("text", { y: size * 0.36 - (open ? 9 : 0), "font-size": size, "font-weight": 800 }, short),
    open && svg("text", { y: 27, "font-size": 17, "font-weight": 600 }, now));
}

// Fixtures

/** Text that is never upside down. */
function sign(text, w, angle, style) {
  const size = Math.min(26, w / (text.length * 0.65));
  return svg("text", {
    "text-anchor": "middle", y: size * 0.36, "font-size": size, "font-weight": 700,
    transform: angle > 90 && angle <= 270 && "rotate(180)", class: `pointer-events-none ${style}`,
  }, text);
}

const box = (w, h, style, rx = 6) =>
  svg("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx, "stroke-width": 3, class: style });

const DRAW = {
  wall: ({ w, h }) => box(w, h, "fill-ink", 2),
  window: ({ w }) => [
    box(w, WALL, "fill-bg stroke-ink", 0),
    svg("path", { d: `M${-w / 2} 0H${w / 2}`, class: "stroke-secondary", "stroke-width": 3 })],
  door: ({ w }) => {
    // Wide doors have two halves.
    const halves = w >= 140 ? [[-w / 2, w / 2, 1], [w / 2, w / 2, -1]] : [[-w / 2, w, 1]];
    return [
      svg("rect", { x: -w / 2, y: -WALL / 2 - 1, width: w, height: WALL + 2, class: "fill-highlight" }),
      halves.map(([hinge, r, way]) => [
        svg("path", { d: `M${hinge} ${r}A${r} ${r} 0 0 ${way > 0 ? 0 : 1} ${hinge + way * r} 0`, class: "fill-none stroke-ink", "stroke-width": 2, "stroke-dasharray": "8 6" }),
        svg("path", { d: `M${hinge} 0V${r}`, class: "stroke-accent", "stroke-width": 8, "stroke-linecap": "round" })])];
  },
  counter: ({ w, h, angle }) => [
    box(w, h, "fill-accent stroke-panel"), box(w - 16, h - 16, "fill-none stroke-panel/30", 3), sign("Counter", w - 30, angle, "fill-on-accent")],
  kitchen: ({ w, h, angle }) => [
    box(w, h, "fill-panel stroke-ink"),
    // The stove, along the back wall.
    [-45, -15, 15, 45].map((x) => svg("circle", { cx: x, cy: -h / 2 + 24, r: 10, class: "fill-none stroke-accent", "stroke-width": 3 })),
    sign("Kitchen", w - 40, angle, "fill-on-panel")],
  washroom: ({ w, h, angle }) => [box(w, h, "fill-bg stroke-ink"), sign("Washroom", w - 40, angle, "fill-ink")],
  plant: ({ w }) => [
    Array.from({ length: 8 }, (_, n) => svg("ellipse", {
      cy: -w * 0.29, rx: w * 0.12, ry: w * 0.21, transform: `rotate(${45 * n})`,
      class: n % 2 ? "fill-brand" : "fill-secondary",
    })),
    svg("circle", { r: w * 0.15, class: "fill-accent" })],
};

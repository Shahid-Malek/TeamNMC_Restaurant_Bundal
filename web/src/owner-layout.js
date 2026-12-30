// The layout editor: arrange tables and fixtures in the room, then save. Nothing changes for guests until then.
import { drawFloor, drawThing, FIXTURES, footprint, isTable, nameOf, WALL } from "./floor.js";
import { draw, h, once, svg, toast } from "./lib.js";
import { asStaff, choice, field } from "./staff.js";

const STEP = 10; // things snap to every 10 cm
const WALL_PULL = 40; // doors and windows this close to an outer wall jump into it
const STYLES = { wood: "Wood", checks: "Checks", tiles: "Tiles", plain: "Plain" };
const SHAPES = { round: "Round", square: "Square", long: "Long" };
const SEATS = [2, 4, 6, 8];
const THUMB_SHAPE = { 2: "round", 4: "square", 6: "long", 8: "long" };

let draft = null; // the plan being edited
let version = 0; // goes up for every new draft
let chosen = null; // the key of the chosen thing; null shows the room's own settings
let past = []; // earlier drafts as JSON, for undo
let lastEdit = null; // so that typing a name is one step to undo, not one for each letter
let nextKey = 0;

export const editorVersion = () => (draft ? version : 0);

export function startEditing(plan) {
  const withKey = (thing) => ({ ...thing, key: `thing-${nextKey++}` });
  draft = { ...plan, tables: plan.tables.map(withKey), fixtures: plan.fixtures.map(withKey) };
  version += 1;
  chosen = null;
  past = [];
}

addEventListener("beforeunload", (event) => {
  if (draft && past.length) event.preventDefault(); // the browser asks before the changes are lost
});

const things = () => [...draft.tables, ...draft.fixtures];
const find = (key) => things().find((thing) => thing.key === key);

// Positions

const onEdge = (thing) => !isTable(thing) && FIXTURES[thing.kind].edge;
const clamp = (value, least, most) => (least > most ? (least + most) / 2 : Math.min(most, Math.max(least, value)));
const snap = (value) => Math.round(value / STEP) * STEP;

/** Half the width and height that a thing takes up after turning. */
function reach(thing) {
  const [w, h] = footprint(thing);
  const turn = (thing.angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(turn)), sin = Math.abs(Math.sin(turn));
  return [(w * cos + h * sin) / 2, (w * sin + h * cos) / 2];
}

/** How far the closest outer wall is, and the turn that faces into the room from there. */
const nearestWall = (x, y) => [[y, 0], [draft.width - x, 90], [draft.height - y, 180], [x, 270]].sort((a, b) => a[0] - b[0])[0];

/** Put a thing at x, y, but inside the room. Doors and windows jump to an outer wall that is close. */
function place(thing, x, y) {
  const { width, height } = draft;
  if (onEdge(thing)) {
    const [gap, angle] = nearestWall(x, y);
    if (gap < WALL_PULL) {
      thing.angle = angle;
      const half = thing.w / 2;
      const middle = WALL / 2;
      thing.x = angle === 90 ? width + middle : angle === 270 ? -middle : clamp(x, half, width - half);
      thing.y = angle === 0 ? -middle : angle === 180 ? height + middle : clamp(y, half, height - half);
      return roundPlace(thing);
    }
  }
  const [across, down] = reach(thing);
  thing.x = clamp(x, across, width - across);
  thing.y = clamp(y, down, height - down);
  roundPlace(thing);
}

function roundPlace(thing) {
  thing.x = Math.round(thing.x);
  thing.y = Math.round(thing.y);
}

function corners(thing) {
  const [w, h] = footprint(thing);
  const turn = (thing.angle * Math.PI) / 180;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [thing.x + (a * cos - b * sin) / 2, thing.y + (a * sin + b * cos) / 2]);
}

/** Two turned rectangles overlap unless a line fits between them along one of their sides. A few cm are allowed. */
function overlap(one, other) {
  const [a, b] = [corners(one), corners(other)];
  return [one.angle, one.angle + 90, other.angle, other.angle + 90].every((degrees) => {
    const [x, y] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const [p, q] = [a, b].map((points) => points.map((point) => point[0] * x + point[1] * y));
    return Math.max(...p) - Math.min(...q) > 6 && Math.max(...q) - Math.min(...p) > 6;
  });
}

/** Pairs of things that cannot both be there. Fixtures may touch each other, such as walls. */
function clashes() {
  const solid = things().filter((thing) => !onEdge(thing));
  return draft.tables.flatMap((table, n) => solid.slice(n + 1).filter((other) => overlap(table, other)).map((other) => [table, other]));
}

/** Move a new thing to the first free place. */
function placeFreely(thing) {
  const others = things().filter((other) => Boolean(onEdge(other)) === Boolean(onEdge(thing)));
  const isFree = () => !others.some((other) => overlap(thing, other));
  const [across, down] = reach(thing);
  const rows = onEdge(thing) ? [thing.kind === "door" ? draft.height : 0] : range(down + STEP, draft.height - down);
  for (const y of rows) {
    for (const x of range(across + STEP, draft.width - across)) {
      place(thing, snap(x), snap(y));
      if (isFree()) return;
    }
  }
  place(thing, draft.width / 2, draft.height / 2); // full: the overlap is shown
}

const range = (from, to) => Array.from({ length: Math.max(1, Math.floor((to - from) / 20) + 1) }, (_, n) => from + n * 20);

function freeName() {
  const used = draft.tables.map((table) => Number(/^table (\d+)$/i.exec(table.label)?.[1] ?? 0));
  return `Table ${Math.max(0, ...used) + 1}`;
}

// The editor

export function editor(refresh) {
  const stage = svg("svg", { onpointerdown: grab, onpointermove: drag, onpointerup: drop, onpointercancel: drop, onclick: clickRoom, onkeydown: press });
  const panel = h("section", { class: "card grid content-start gap-4 p-4", "aria-label": "Chosen item" });
  const status = h("p", { class: "min-w-0 font-semibold", "aria-live": "polite" });
  // On a phone the settings are below the plan, out of sight.
  const jump = h("button", { type: "button", id: "jump", class: "btn shrink-0 lg:hidden", onclick: () => panel.scrollIntoView({ block: "start" }) });
  const undoButton = h("button", { type: "button", id: "undo", class: "btn", onclick: undo }, "Undo");

  function paint({ keepPanel = false } = {}) {
    const bad = clashes();
    const mark = (thing) => (bad.flat().includes(thing) ? "stroke-danger" : thing.key === chosen ? "stroke-ink" : null);
    const props = (thing) => ({
      id: thing.key, "data-key": thing.key, tabindex: 0, role: "button", "aria-pressed": String(thing.key === chosen),
      "aria-label": nameOf(thing), class: "cursor-move touch-none",
    });
    const next = drawFloor(draft, { props, mark, grid: true });
    for (const { name, value } of next.attributes) stage.setAttribute(name, value);
    draw(stage, ...next.childNodes);
    if (!keepPanel) draw(panel, find(chosen) ? thingPanel(find(chosen)) : roomPanel());
    undoButton.disabled = !past.length;
    jump.textContent = !find(chosen) ? "Change room" : isTable(find(chosen)) ? "Change table" : "Change item";
    status.textContent = bad.length ? `${nameOf(bad[0][0])} and ${nameOf(bad[0][1])} overlap.` : past.length ? "Not saved yet." : "Drag things to move them.";
    status.classList.toggle("text-danger-text", bad.length > 0);
  }

  /** Every change goes through here, so that it can be undone. */
  function change(task, { kind = null, keepPanel = false } = {}) {
    const before = JSON.stringify(draft);
    task();
    for (const thing of things()) place(thing, thing.x, thing.y); // it may have grown, or the room may have shrunk
    remember(before, kind);
    paint({ keepPanel });
  }

  function remember(before, kind = null) {
    if (before === JSON.stringify(draft)) return;
    if (!kind || kind !== lastEdit) past.push(before);
    lastEdit = kind;
  }

  function undo() {
    draft = JSON.parse(past.pop());
    lastEdit = null;
    if (!find(chosen)) chosen = null;
    paint();
  }

  function choose(key) {
    chosen = key;
    paint();
  }

  const listOf = (thing) => (isTable(thing) ? draft.tables : draft.fixtures);

  function add(thing) {
    change(() => {
      const added = { ...thing, key: `thing-${nextKey++}` };
      placeFreely(added);
      listOf(added).push(added);
      chosen = added.key;
    });
    document.getElementById(chosen).scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  const newTable = (seats) => add({ id: null, label: freeName(), x: 0, y: 0, seats, shape: THUMB_SHAPE[seats], seating: "chairs", angle: 0, open: false });
  const newFixture = (kind) => add({ kind, x: 0, y: 0, w: FIXTURES[kind].w, h: FIXTURES[kind].h, angle: 0 });
  const copy = (thing) => add(isTable(thing) ? { ...thing, id: null, label: freeName(), open: false } : thing);

  function remove(thing) {
    if (thing.open) return toast(`${thing.label} is open, so it cannot be removed yet.`);
    change(() => {
      listOf(thing).splice(listOf(thing).indexOf(thing), 1);
      chosen = null;
    });
  }

  // Moving with a mouse, finger or the arrow keys

  let held = null; // { thing, node, before, from, start }
  let pressedThing = false;

  const pointAt = (event) => new DOMPoint(event.clientX, event.clientY).matrixTransform(stage.getScreenCTM().inverse());

  function grab(event) {
    const node = event.target.closest("[data-key]");
    pressedThing = Boolean(node);
    if (!node || held || event.button !== 0) return;
    const thing = find(node.dataset.key);
    stage.setPointerCapture(event.pointerId);
    held = { thing, node, pointer: event.pointerId, before: JSON.stringify(draft), from: pointAt(event), start: { x: thing.x, y: thing.y } };
  }

  function drag(event) {
    if (event.pointerId !== held?.pointer) return;
    const { thing, node, from, start } = held;
    const now = pointAt(event);
    const move = [now.x - from.x, now.y - from.y];
    if (Math.hypot(...move) < STEP / 2 && thing.x === start.x && thing.y === start.y) return; // a tap, not a drag
    place(thing, snap(start.x + move[0]), snap(start.y + move[1]));
    // Only move it: drawing it again would take it away from under the finger.
    node.setAttribute("transform", `translate(${thing.x} ${thing.y})`);
    node.firstElementChild.setAttribute("transform", `rotate(${thing.angle})`);
  }

  function drop(event) {
    if (event.pointerId !== held?.pointer) return;
    const { thing, before } = held;
    held = null;
    remember(before);
    choose(thing.key);
  }

  function clickRoom() {
    if (!pressedThing) choose(null);
  }

  function press(event) {
    const thing = find(event.target.closest("[data-key]")?.dataset.key);
    if (!thing) return;
    const [x, y] = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[event.key] ?? [];
    if (x !== undefined) {
      chosen = thing.key;
      change(() => place(thing, thing.x + x, thing.y + y), { kind: `move ${thing.key}` });
    } else if (event.key === "Enter" || event.key === " ") choose(thing.key);
    else if (event.key === "Delete" || event.key === "Backspace") remove(thing);
    else return;
    event.preventDefault();
  }

  // What can be changed

  const group = (title, content) => h("div", { class: "grid justify-items-start gap-1" }, h("p", { class: "font-semibold" }, title), content);
  const set = (thing, name, value) => change(() => { thing[name] = value; });

  /** A length with buttons to make it smaller and larger. */
  function length(title, id, value, [least, most, step], pick) {
    const to = (next) => () => pick(clamp(next, least, most));
    return group(title, h("div", { class: "flex items-center gap-2" },
      h("button", { type: "button", id: `${id}-less`, class: "btn w-11 px-0 text-xl", "aria-label": `${title}: less`, disabled: value <= least, onclick: to(value - step) }, "−"),
      h("output", { class: "min-w-16 text-center font-bold tabular-nums" }, `${value / 100} m`),
      h("button", { type: "button", id: `${id}-more`, class: "btn w-11 px-0 text-xl", "aria-label": `${title}: more`, disabled: value >= most, onclick: to(value + step) }, "+")));
  }

  function thingPanel(thing) {
    const turn = (by) => () => set(thing, "angle", (thing.angle + by + 360) % 360);
    const inWall = onEdge(thing) && nearestWall(thing.x, thing.y)[0] < WALL_PULL;
    return [
      h("h2", { class: "text-xl font-bold wrap-anywhere" }, nameOf(thing)),
      isTable(thing) ? tableFields(thing) : fixtureFields(thing),
      inWall ? h("p", { class: "text-muted" }, "Drag it along the wall, or to another wall.") : group("Turn", h("div", { class: "flex gap-2" },
        h("button", { type: "button", id: "turn-left", class: "btn", onclick: turn(-45) }, "↺ 45°"),
        h("button", { type: "button", id: "turn-right", class: "btn", onclick: turn(45) }, "↻ 45°"))),
      h("div", { class: "flex flex-wrap gap-2 border-t border-line pt-4" },
        h("button", { type: "button", id: "copy", class: "btn", onclick: () => copy(thing) }, "Copy"),
        h("button", { type: "button", id: "remove", class: "btn border-danger text-danger-text", onclick: () => remove(thing) }, "Remove"),
        h("button", { type: "button", id: "done", class: "btn", onclick: () => choose(null) }, "Done")),
    ].flat();
  }

  function tableFields(table) {
    // The panel stays as it is while typing, so that the text box keeps its cursor.
    const rename = ({ target }) => change(() => { table.label = target.value; }, { kind: `name ${table.key}`, keepPanel: true });
    return [
      field("Name", { id: "table-name", value: table.label, maxlength: 20, oninput: rename }),
      group("Seats", choice("Seats", "seats", Object.fromEntries(SEATS.map((n) => [n, n])), table.seats, (n) => set(table, "seats", Number(n)))),
      group("Shape", choice("Shape", "shape", SHAPES, table.shape, (shape) => set(table, "shape", shape))),
      group("Seating", choice("Seating", "seating", { chairs: "Chairs", booth: "Booth sofas" }, table.seating, (seating) => set(table, "seating", seating))),
    ];
  }

  function fixtureFields(thing) {
    const { width, depth } = FIXTURES[thing.kind];
    const widen = (w) => change(() => { Object.assign(thing, { w }, thing.kind === "plant" && { h: w }); });
    return [
      length(thing.kind === "plant" ? "Size" : "Length", "width", thing.w, width, widen),
      depth && length("Depth", "depth", thing.h, depth, (value) => set(thing, "h", value)),
    ];
  }

  function roomPanel() {
    return [
      h("h2", { class: "text-xl font-bold" }, "Room"),
      group("Floor", choice("Floor", "style", STYLES, draft.style, (style) => set(draft, "style", style))),
      length("Width", "room-width", draft.width, [400, 3000, 100], (value) => set(draft, "width", value)),
      length("Depth", "room-height", draft.height, [400, 3000, 100], (value) => set(draft, "height", value)),
      h("p", { class: "text-muted" }, "Tap a table or anything else in the room to change it."),
    ];
  }

  // Adding things

  function thumbnail(thing) {
    const size = 2 * Math.max(...reach(thing), 85) + 10;
    return svg("svg", { viewBox: `${-size / 2} ${-size / 2} ${size} ${size}`, class: "pointer-events-none size-14", "aria-hidden": "true" },
      drawThing({ ...thing, x: 0, y: 0 }));
  }

  const addButton = (id, label, thing, onclick) => h("button", {
    type: "button", id, class: "btn grid shrink-0 justify-items-center gap-1 px-3 py-2", "aria-label": `Add: ${label}`, onclick,
  }, thumbnail(thing), h("span", { class: "text-sm" }, label));

  const shelf = h("div", { class: "card grid gap-2 p-3" },
    h("h2", { class: "font-bold" }, "Add to the room"),
    h("div", { class: "flex gap-2 overflow-x-auto p-1" },
      SEATS.map((seats) => addButton(`add-${seats}`, `${seats} seats`,
        { label: "", seats, shape: THUMB_SHAPE[seats], seating: "chairs", angle: seats > 4 ? 315 : 0 }, () => newTable(seats))),
      Object.entries(FIXTURES).map(([kind, { name, w, h: depth }]) => addButton(`add-${kind}`, name,
        { kind, w: Math.min(w, 160), h: Math.min(depth, 110), angle: 0 }, () => newFixture(kind)))));

  // Saving

  async function save() {
    const nameless = draft.tables.find((table) => !table.label.trim());
    if (nameless) {
      choose(nameless.key);
      throw new Error("Give this table a name first.");
    }
    if (clashes().length) throw new Error("Some things overlap. Move the ones with a red outline first.");
    await asStaff("/api/floor", { method: "PUT", body: draft });
    draft = null;
    await refresh();
    toast("Layout saved.");
  }

  async function discard() {
    if (past.length && !confirm("Leave without saving? Your changes to the layout will be lost.")) return;
    draft = null;
    await refresh();
  }

  paint();
  return h("div", { class: "grid gap-4" }, shelf,
    h("div", { class: "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]" },
      h("div", { class: "card overflow-x-auto p-2" }, stage), panel),
    h("div", { class: "fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" },
      h("div", { class: "mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3" },
        h("div", { class: "flex min-w-0 grow items-center justify-between gap-3" }, status, jump),
        h("div", { class: "flex gap-2" }, undoButton,
          h("button", { type: "button", id: "discard-layout", class: "btn", onclick: once(discard) }, "Cancel"),
          h("button", { type: "button", id: "save-layout", class: "btn-main", onclick: once(save) }, "Save layout")))));
}

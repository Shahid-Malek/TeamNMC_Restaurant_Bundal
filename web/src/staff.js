// PIN screen and form fields shared by the kitchen and owner pages.
import "./bubble.js";
import { api, draw, h, modeButton, once, poll, toast, transition } from "./lib.js";

const app = document.getElementById("app");
let shown = "";

// The PIN stays on this device for one working day, so that a window closed by accident opens again without it.
// "Lock" forgets it at once.
const SHIFT = 16 * 60 * 60 * 1000; // milliseconds
const savedPin = () => {
  const { pin, at } = JSON.parse(localStorage.getItem("rb_pin") ?? "{}");
  return pin && Date.now() - at < SHIFT ? pin : null;
};

export const asStaff = (path, options) =>
  api(path, { ...options, headers: { "X-Pin": savedPin() ?? "" } });

let refreshPage;

/** The buttons in the top corner of every staff page. */
export const staffButtons = () => [modeButton(), h("button", { id: "lock", type: "button", class: "btn", onclick: () => {
  localStorage.removeItem("rb_pin");
  refreshPage();
} }, "Lock")];

/** Ask for the PIN if needed, then keep the page up to date. `load` gets data, `view` draws it, `moves` says when to do so with a movement. */
export function staffPage(title, load, view, moves = () => true) {
  const refresh = async () => {
    if (!savedPin()) return show("pin", () => pinView(title, refresh));
    try {
      const data = await load();
      await show(JSON.stringify(data), () => view(data, refresh), moves(data));
    } catch (error) {
      if (!["bad_pin", "pin_locked"].includes(error.code)) throw error;
      localStorage.removeItem("rb_pin");
      toast(error.message);
      show("pin", () => pinView(title, refresh));
    }
  };
  refreshPage = refresh;
  poll(refresh);
}

/** Draw something at once, until the next answer of the server takes its place. */
export function meanwhile(view) {
  shown = "";
  draw(app, view);
}

function show(key, view, moves = false) {
  if (key === shown) return;
  shown = key;
  const change = () => {
    const focused = document.activeElement?.id; // noted first, because view() may move that element
    draw(app, view());
    if (focused && document.activeElement?.id !== focused) document.getElementById(focused)?.focus({ preventScroll: true });
  };
  return moves ? transition(change) : change();
}

function pinView(title, refresh) {
  const submit = async (event) => {
    localStorage.setItem("rb_pin", JSON.stringify({ pin: new FormData(event.target).get("pin"), at: Date.now() }));
    event.target.reset();
    await refresh();
  };
  return h("form", { class: "ticket arrive mx-4 mt-[18vh] grid gap-5 p-6 sm:mx-auto sm:max-w-sm", onsubmit: once(submit) },
    h("h1", { class: "title" }, title),
    h("label", { class: "grid gap-1 font-semibold" }, "Staff PIN",
      h("input", { name: "pin", type: "password", class: "field", required: true, autocomplete: "off" })),
    h("button", { class: "btn-main" }, `Open ${title.toLowerCase()}`));
}

/** A text or number box with its label. */
export function field(label, props) {
  return h("label", { class: "grid gap-1 font-semibold" }, label, h("input", { class: "field", autocomplete: "off", ...props }));
}

/** A row of buttons where one is chosen. `options` maps each value to its text. If `pick` fails, the old one is chosen again. */
export function choice(label, id, options, chosen, pick) {
  const choose = async (value) => {
    const press = (now) => [...row.querySelectorAll("button")].forEach((button) => button.setAttribute("aria-pressed", String(button.value === String(now))));
    press(value);
    try {
      await pick(value);
      chosen = value;
    } catch (error) {
      press(chosen);
      toast(error.message);
    }
  };
  const row = h("div", { id: `${id}-row`, class: "bubbles switch justify-self-start", role: "group", "aria-label": label }, Object.entries(options).map(([value, text]) =>
    h("button", { type: "button", id: `${id}-${value}`, value, "aria-pressed": String(value === String(chosen)), onclick: () => choose(value) }, text)));
  return row;
}

/** The same for numbers. The current one is always among them. */
export const numberChoice = (label, id, numbers, unit, chosen, pick) => h("div", { class: "grid gap-2" },
  h("p", { class: "font-semibold" }, label),
  choice(label, id, Object.fromEntries([...new Set([...numbers, chosen])].sort((a, b) => a - b).map((number) => [number, unit(number)])), chosen, (value) => pick(Number(value))));

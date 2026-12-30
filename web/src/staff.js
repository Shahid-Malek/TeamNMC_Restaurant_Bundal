// PIN screen and form fields shared by the kitchen and owner pages.
import { api, draw, h, once, poll, toast, transition } from "./lib.js";

const app = document.getElementById("app");
let shown = "";

export const asStaff = (path, options) =>
  api(path, { ...options, headers: { "X-Pin": sessionStorage.getItem("rb_pin") ?? "" } });

/** Ask for the PIN if needed, then keep the page up to date. `load` gets data, `view` draws it, `moves` says when to do so with a movement. */
export function staffPage(title, load, view, moves = () => true) {
  const refresh = async () => {
    if (!sessionStorage.getItem("rb_pin")) return show("pin", () => pinView(title, refresh));
    try {
      const data = await load();
      await show(JSON.stringify(data), () => view(data, refresh), moves(data));
    } catch (error) {
      if (!["bad_pin", "pin_locked"].includes(error.code)) throw error;
      sessionStorage.removeItem("rb_pin");
      toast(error.message);
      show("pin", () => pinView(title, refresh));
    }
  };
  poll(refresh);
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
    sessionStorage.setItem("rb_pin", new FormData(event.target).get("pin"));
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

/** A row of buttons where one is chosen. `options` maps each value to its text. */
export function choice(label, id, options, chosen, pick) {
  return h("div", { class: "switch", role: "group", "aria-label": label }, Object.entries(options).map(([value, text]) =>
    h("button", { type: "button", id: `${id}-${value}`, "aria-pressed": String(value === String(chosen)), onclick: () => pick(value) }, text)));
}

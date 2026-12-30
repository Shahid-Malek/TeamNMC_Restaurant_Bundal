// PIN screen and form fields shared by the kitchen and owner pages.
import { api, draw, h, once, poll, toast } from "./lib.js";

const app = document.getElementById("app");
let shown = "";

export const asStaff = (path, options) =>
  api(path, { ...options, headers: { "X-Pin": sessionStorage.getItem("rb_pin") ?? "" } });

/** Ask for the PIN if needed, then keep the page up to date. `load` gets data, `view` draws it. */
export function staffPage(title, load, view) {
  const refresh = async () => {
    if (!sessionStorage.getItem("rb_pin")) return show("pin", () => pinView(title, refresh));
    try {
      const data = await load();
      show(JSON.stringify(data), () => view(data, refresh));
    } catch (error) {
      if (error.code !== "bad_pin") throw error;
      sessionStorage.removeItem("rb_pin");
      toast(error.message);
      show("pin", () => pinView(title, refresh));
    }
  };
  poll(refresh);
}

function show(key, view) {
  if (key === shown) return;
  shown = key;
  const focused = document.activeElement?.id; // noted first, because view() may move that element
  draw(app, view());
  if (focused && document.activeElement?.id !== focused) document.getElementById(focused)?.focus();
}

function pinView(title, refresh) {
  const submit = async (event) => {
    sessionStorage.setItem("rb_pin", new FormData(event.target).get("pin"));
    event.target.reset();
    await refresh();
  };
  return h("form", { class: "ticket mx-auto mt-16 grid max-w-sm gap-4", onsubmit: once(submit) },
    h("h1", { class: "text-2xl font-extrabold" }, title),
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

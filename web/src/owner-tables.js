// Tables tab: the floor plan or a list of buttons, to open tables and show their QR codes.
import { drawFloor } from "./floor.js";
import { h, once, openDialog, toast } from "./lib.js";
import { editor, editorVersion, startEditing } from "./owner-layout.js";
import { asStaff, choice } from "./staff.js";

const LOOKS = { floor: "Floor plan", buttons: "Buttons" };

export async function loadTables() {
  const plan = await asStaff("/api/floor");
  // While the layout is being edited, updates must not draw over it.
  return editorVersion() ? { editing: editorVersion() } : { plan, look: localStorage.getItem("rb_tables") ?? "floor" };
}

export function tablesTab({ editing, plan, look }, refresh) {
  if (editing) return editor(refresh);
  const show = (next) => {
    localStorage.setItem("rb_tables", next);
    refresh().catch((error) => toast(error.message));
  };
  const edit = async () => {
    startEditing(plan);
    await refresh();
  };
  return h("div", { class: "grid gap-4" },
    h("div", { class: "flex flex-wrap items-center justify-between gap-3" },
      choice("Show tables as", "look", LOOKS, look, show),
      h("button", { id: "edit-layout", class: "btn", onclick: once(edit) }, "Edit layout")),
    !plan.tables.length
      ? h("p", { class: "card p-4 text-lg" }, "There are no tables yet. Choose “Edit layout” to add the first one.")
      : look === "buttons" ? buttons(plan.tables, refresh) : floorView(plan, refresh));
}

// Floor plan

let scrolled = 0; // on a phone the plan is wider than the screen; keep the place when it is drawn again

function floorView(plan, refresh) {
  const props = (thing) => {
    if (!thing.seats) return {};
    const show = () => showTable(thing, refresh);
    return {
      id: `table-${thing.id}`, role: "button", tabindex: 0, class: "cursor-pointer hover:opacity-85",
      "aria-label": `${thing.label}, ${thing.seats} seats, ${thing.open ? "open" : "closed"}`,
      onclick: show,
      onkeydown: (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        show();
      },
    };
  };
  const box = h("div", { class: "card overflow-x-auto p-2", onscroll: () => { scrolled = box.scrollLeft; } }, drawFloor(plan, { props }));
  requestAnimationFrame(() => { box.scrollLeft = scrolled; });
  const open = plan.tables.filter((table) => table.open).length;
  const key = (style, text) => h("span", { class: "flex items-center gap-2" }, h("span", { class: `size-5 rounded border-2 ${style}` }), text);
  return h("div", { class: "grid gap-3" }, box,
    h("p", { class: "flex flex-wrap gap-x-6 gap-y-2 font-semibold" },
      key("border-panel bg-brand", `${open} open`), key("border-secondary bg-bg", `${plan.tables.length - open} closed`),
      h("span", { class: "font-normal text-muted" }, "Tap a table to open it or show its QR code.")));
}

// Buttons

function buttons(tables, refresh) {
  return h("ul", { class: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" }, tables.map((table) => h("li", { class: "card grid gap-3 p-4" },
    h("div", { class: "flex items-start justify-between gap-3" },
      h("div", { class: "min-w-0" },
        h("h2", { class: "text-xl font-bold wrap-anywhere" }, table.label),
        h("p", { class: "text-muted" }, `${table.seats} seats`)),
      table.open
        ? h("p", { class: "rounded-full bg-brand px-3 py-1 font-bold text-on-brand" }, "Open")
        : h("p", { class: "px-1 py-1 text-muted" }, "Closed")),
    h("div", { class: "grid grid-cols-2 gap-2" },
      h("button", { id: `qr-${table.id}`, class: `btn ${table.open ? "col-span-2" : ""}`, onclick: () => showTable(table, refresh) }, "Show QR"),
      !table.open && h("button", { id: `open-${table.id}`, class: "btn-main", onclick: once(() => openTable(table, refresh)) }, "Open table")))));
}

// One table

async function openTable(table, refresh) {
  await asStaff(`/api/tables/${table.id}/open`, { method: "POST" });
  await refresh();
}

function showTable(table, refresh) {
  const open = async () => {
    await openTable(table, refresh);
    dialog.close();
    toast(`${table.label} is open. Guests can scan and order now.`);
  };
  const dialog = openDialog(table.label, h("div", { class: "grid justify-items-center gap-4 text-center" },
    h("p", {}, `${table.seats} seats. ${table.open ? "Open: guests can scan and order now." : "Closed: open it before guests scan."}`),
    !table.open && h("button", { class: "btn-main w-full", onclick: once(open) }, "Open table"),
    h("img", { src: `/api/tables/${table.id}/qr.png`, alt: `QR code for ${table.label}`, class: "aspect-square w-full max-w-72" }),
    h("a", { class: "font-semibold text-brand underline", href: `/order/?t=${table.id}`, target: "_blank" }, "Open the customer page")));
}

// Tables tab: the floor plan or a list of buttons, to open tables and show their QR codes.
import { drawFloor } from "./floor.js";
import { details, draw, h, money, once, openDialog, toast } from "./lib.js";
import { editor, editorVersion, startEditing } from "./owner-layout.js";
import { asStaff, choice } from "./staff.js";

const LOOKS = { floor: "Floor plan", buttons: "Buttons" };

// What the owner sees for each order status. A table shows the first one here that any of its orders has.
const STATUSES = {
  waiting: ["Accept", "Big order, waiting to be accepted"],
  ready: ["Ready", "Ready to serve"],
  new: ["New", "New, not started"],
  cooking: ["Cooking", "Cooking"],
  served: ["Served", "Served"],
};

const statusOf = (visit) => Object.keys(STATUSES).find((status) => visit?.orders.some((order) => order.status === status));

export async function loadTables() {
  const [plan, visits] = await Promise.all([asStaff("/api/floor"), asStaff("/api/visits")]);
  // While the layout is being edited, updates must not draw over it.
  return editorVersion() ? { editing: editorVersion() } : { plan, visits, look: localStorage.getItem("rb_tables") ?? "floor" };
}

export function tablesTab({ editing, plan, visits, look }, refresh) {
  if (editing) return editor(refresh);
  const visitOf = (table) => visits.find((visit) => visit.table_id === table.id);
  shownTable?.update(visitOf(shownTable.table)); // the dialog stays up to date too
  const tables = plan.tables.map((table) => {
    const visit = visitOf(table), status = statusOf(visit);
    return { ...table, visit, now: STATUSES[status]?.[0], tone: status !== "served" && status, alert: ["waiting", "ready"].includes(status) };
  });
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
      : look === "buttons" ? buttons(tables, refresh) : floorView({ ...plan, tables }, refresh));
}

// Floor plan

let scrolled = 0; // on a phone the plan is wider than the screen; keep the place when it is drawn again

function floorView(plan, refresh) {
  const props = (thing) => {
    if (!thing.seats) return {};
    const show = () => showTable(thing, refresh);
    return {
      id: `table-${thing.id}`, role: "button", tabindex: 0, class: "cursor-pointer hover:opacity-85",
      "aria-label": `${thing.label}, ${thing.seats} seats, ${thing.open ? "open" : "closed"}${thing.now ? `, ${thing.now}` : ""}`,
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
  const alerts = plan.tables.filter((table) => table.alert).length;
  const key = (style, text) => h("span", { class: "flex items-center gap-2" }, h("span", { class: `size-5 rounded border-2 ${style}` }), text);
  return h("div", { class: "grid gap-3" }, box,
    h("p", { class: "flex flex-wrap gap-x-6 gap-y-2 font-semibold" },
      key("border-panel bg-brand", `${open} open`), key("border-secondary bg-bg", `${plan.tables.length - open} closed`),
      [["new", "New"], ["cooking", "Cooking"], ["ready", "Ready"]].map(([tone, text]) => key(`tone-${tone} border-panel bg-(--tone)`, text)),
      alerts > 0 && h("span", {}, `${alerts} to accept or serve`),
      h("span", { class: "font-normal text-muted" }, "Tap a table to see its orders, open it or show its QR code.")));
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
    table.visit?.orders.length > 0 && h("div", { class: "flex flex-wrap items-center justify-between gap-2" },
      h("div", { class: "flex flex-wrap gap-1.5" }, statusCounts(table.visit)), h("b", { class: "tabular-nums" }, money(table.visit.total_paise))),
    h("div", { class: "grid grid-cols-2 gap-2" },
      h("button", { id: `qr-${table.id}`, class: `btn ${table.open ? "col-span-2" : ""}`, onclick: () => showTable(table, refresh) }, table.open ? "Orders and QR" : "Show QR"),
      !table.open && h("button", { id: `open-${table.id}`, class: "btn-main", onclick: once(() => openTable(table, refresh)) }, "Open table")))));
}

// Orders of one table

const pill = (text, status) => h("span", { class: `status tone-${status}` }, text);

/** For example "2 Cooking" and "1 Served". */
function statusCounts({ orders }) {
  return Object.entries(STATUSES).map(([status, [short]]) => {
    const count = orders.filter((order) => order.status === status).length;
    return count > 0 && pill(`${count} ${short}`, status);
  });
}

function orderList(visit) {
  if (!visit) return h("p", {}, "This table is closed.");
  const { guests, orders, total_paise, paid_paise } = visit;
  const at = (order) => new Date(order.created_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const row = (label, paise) => h("p", { class: "flex justify-between gap-4 text-lg font-bold" },
    h("span", {}, label), h("span", { class: "tabular-nums" }, money(paise)));
  return h("div", { class: "grid gap-4 text-left" },
    h("p", { class: "text-muted wrap-anywhere" }, guests.length ? `Guests: ${guests.join(", ")}` : "Open. Nobody has scanned the QR code yet."),
    orders.length > 0
      ? h("ul", { class: "divide-y divide-line border-y border-line" }, [...orders].reverse().map((order) => {
        const [, text] = STATUSES[order.status] ?? [, "Cancelled"];
        return h("li", { class: "grid gap-2 py-3" },
          h("div", { class: "flex flex-wrap items-center justify-between gap-2" }, pill(text, order.status),
            h("span", { class: "text-muted wrap-anywhere" }, `Order ${order.id}, ${order.by}, ${at(order)}`)),
          order.reason && h("p", { class: "font-semibold text-danger-text wrap-anywhere" }, order.reason),
          h("ul", { class: "grid gap-1" }, order.items.map((item) => h("li", {}, h("p", { class: "text-lg" }, `${item.qty} × ${item.name}`), details(item)))));
      }))
      : guests.length > 0 && h("p", { class: "font-semibold" }, "Nothing ordered yet."),
    orders.length > 0 && h("div", {}, row("Bill so far", total_paise), paid_paise > 0 && row("Paid", paid_paise)));
}

// One table

let shownTable = null; // the table whose dialog is open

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
  const close = async () => {
    await asStaff(`/api/tables/${table.id}/close`, { method: "POST" });
    await refresh();
    dialog.close();
    toast(`${table.label} is closed.`);
  };
  const qr = h("div", { class: "grid justify-items-center gap-4 text-center" },
    h("img", { src: `/api/tables/${table.id}/qr.png`, alt: `QR code for ${table.label}`, class: "aspect-square w-full max-w-72" }),
    h("a", { class: "font-semibold text-brand underline", href: `/order/?t=${table.id}`, target: "_blank" }, "Open the customer page"));
  const orders = h("div", {});
  const dialog = openDialog(table.label, h("div", { class: "grid gap-4" }, table.open
    ? [orders, h("details", { open: !table.visit?.orders.length }, h("summary", { class: "min-h-11 py-2 font-semibold text-brand" }, "QR code"), qr),
      !table.now && h("button", { class: "btn", onclick: once(close) }, "Close table")]
    : [h("p", { class: "text-center" }, table.opening ? "Paid. It opens for the next guests by itself, two minutes after the payment." : `${table.seats} seats. Closed: open it before guests scan. After that it opens by itself each time a bill is paid.`),
      h("button", { class: "btn-main w-full", onclick: once(open) }, table.opening ? "Open it now" : "Open table"),
      table.opening && h("button", { class: "btn w-full", onclick: once(close) }, "Keep it closed"), qr]));
  if (!table.open) return;
  const update = (visit) => draw(orders, orderList(visit));
  update(table.visit);
  shownTable = { table, update };
  dialog.addEventListener("close", () => { shownTable = null; });
}

// Kitchen screen: tickets move from New to Cooking to Ready, then leave when served.
import { details, h, once } from "./lib.js";
import { asStaff, staffPage } from "./staff.js";

const COLUMNS = [
  { status: "new", title: "New", rail: "bg-highlight text-panel", next: "cooking", action: "Start cooking" },
  { status: "cooking", title: "Cooking", rail: "bg-accent text-on-accent", next: "ready", action: "Mark ready" },
  { status: "ready", title: "Ready", rail: "bg-secondary text-panel", next: "served", action: "Mark served" },
];

async function load() {
  const { orders, calls } = await asStaff("/api/kitchen");
  const minutes = (order) => Math.max(0, Math.floor((Date.now() - Date.parse(order.created_at)) / 60000));
  return { calls, orders: orders.map((order) => ({ ...order, minutes: minutes(order) })) };
}

function view({ orders, calls }, refresh) {
  return h("main", { class: "p-4" },
    h("h1", { class: "mb-4 text-2xl font-extrabold" }, "Kitchen"),
    calls.length > 0 && h("ul", { class: "mb-4 grid gap-2", "aria-label": "Waiter calls" }, calls.map((call) => callRow(call, refresh))),
    h("div", { class: "grid items-start gap-4 md:grid-cols-3" }, COLUMNS.map((column) => {
      const mine = orders.filter((order) => order.status === column.status);
      return h("section", {},
        // The rail that the paper tickets hang from.
        h("h2", { class: `relative z-10 flex justify-between rounded-card px-4 py-2 text-xl font-bold ${column.rail}` },
          h("span", {}, column.title), h("span", {}, mine.length)),
        h("div", { class: "-mt-1 px-2" }, mine.map((order) => ticket(order, column, refresh))));
    })));
}

function callRow(call, refresh) {
  const done = async () => {
    await asStaff(`/api/calls/${call.id}/done`, { method: "POST" });
    await refresh();
  };
  return h("li", { class: "flex items-center justify-between gap-4 rounded-card border-2 border-danger bg-bg p-3 text-lg font-bold text-danger-text" },
    `${call.table} needs a waiter`,
    h("button", { id: `call-${call.id}`, class: "btn", onclick: once(done) }, "Done"));
}

function ticket(order, column, refresh) {
  const move = async () => {
    await asStaff(`/api/orders/${order.id}`, { method: "PATCH", body: { status: column.next } });
    await refresh();
  };
  return h("article", { class: "ticket" },
    h("header", { class: "border-b border-dashed border-muted pb-2" },
      h("p", { class: "flex items-baseline justify-between" },
        h("span", { class: "text-2xl font-extrabold" }, order.table),
        h("span", { class: "font-semibold" }, order.minutes ? `${order.minutes} min` : "Just now")),
      h("p", { class: "text-muted" }, `Order ${order.id}, by ${order.by}`)),
    h("ul", { class: "grid gap-3 py-3 text-lg" }, order.items.map((item) => h("li", {},
      h("p", {}, `${item.qty} × ${item.name}`), details(item)))),
    h("button", { id: `move-${order.id}`, class: "btn-main w-full", onclick: once(move) }, column.action));
}

staffPage("Kitchen", load, view);

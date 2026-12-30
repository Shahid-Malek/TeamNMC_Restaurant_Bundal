// Kitchen screen: one ticket for each order, in three columns that it moves through. Everything else stays out of the way.
import { chime, soundLabel, switchSound } from "./chime.js";
import { draw, h, once, openDialog, toast } from "./lib.js";
import { asStaff, choice, field, staffButtons, staffPage } from "./staff.js";

const COLUMNS = [
  { status: "new", title: "New", next: "cooking", action: "Accept", refuse: "Reject", empty: "New orders appear here." },
  { status: "cooking", title: "Cooking", next: "ready", action: "Ready", refuse: "Cancel", empty: "Nothing on the stove." },
  { status: "ready", title: "Ready", next: "served", action: "Served", refuse: "Cancel", empty: "Nothing to carry out." },
];
const REASONS = ["An ingredient has run out", "The kitchen is too busy right now", "The kitchen is closing", "Cancelled as you asked"];
const ANSWER = 3; // minutes to accept or reject an order
const REPEAT = 20_000; // milliseconds between two chimes while an order has no answer

let orders = [], turnaround = 20; // for the timers, which run between two drawings
let clockGap = 0; // how far the server's clock is ahead of this tablet's
let column = "new"; // the one that a phone shows; a tablet shows all three

async function load() {
  const { now, ...data } = await asStaff("/api/kitchen");
  clockGap = Date.parse(now) - Date.now();
  ({ orders, turnaround_min: turnaround } = data);
  return { ...data, ticked: [...ticked] }; // so that a tick draws the page again
}

const minutes = (order) => (Date.now() + clockGap - Date.parse(order.created_at)) / 60_000;
const isUnanswered = (order) => ["waiting", "new"].includes(order.status) && minutes(order) >= ANSWER;
const isLate = (order) => minutes(order) >= turnaround;
const portions = (order) => order.items.reduce((sum, item) => sum + item.qty, 0);
const columnOf = (order) => (order.status === "waiting" ? "new" : order.status); // a big order is a new one that needs a second look

const alerts = h("div", { class: "contents" }); // kept between drawings, so that a screen reader says each alert once

function view({ calls }, refresh) {
  const inColumn = (status) => orders.filter((order) => columnOf(order) === status);
  const pick = (status) => {
    column = status;
    document.querySelectorAll("[data-column]").forEach((section) => section.classList.toggle("max-md:hidden", section.dataset.column !== status));
  };
  const screen = h("main", { class: "grid gap-4 p-3 pb-16 sm:p-4" },
    h("header", { class: "flex flex-wrap items-center gap-2" },
      h("h1", { class: "title mr-auto" }, "Kitchen"),
      h("p", { class: "px-2 text-2xl font-bold tabular-nums", "data-clock": true }),
      h("button", { id: "stock", class: "btn", onclick: once(() => openStock()) }, "Sold out?"),
      h("button", { id: "sound", class: "btn", onclick: () => { switchSound(); tick(); } }, soundLabel()),
      staffButtons()),
    alerts,
    calls.length > 0 && h("ul", { class: "flex flex-wrap gap-2", "aria-label": "Waiter calls" }, calls.map((call) => callRow(call, refresh))),
    cookNow(orders.filter((order) => ["new", "cooking"].includes(order.status))),
    h("div", { class: "md:hidden" }, choice("Column", "column", Object.fromEntries(COLUMNS.map(({ status, title }) => [status, `${title} ${inColumn(status).length}`])), column, pick)),
    h("div", { class: "grid items-start gap-4 md:grid-cols-3" }, COLUMNS.map((part) => {
      const mine = inColumn(part.status);
      return h("section", { class: `grid gap-3 tone-${part.status} ${part.status === column ? "" : "max-md:hidden"}`, "data-column": part.status },
        h("h2", { class: "hidden items-baseline justify-between border-b-4 border-(--tone) pb-1 text-xl font-extrabold md:flex" }, part.title, h("span", { class: "tabular-nums" }, mine.length)),
        mine.length ? mine.map((order) => ticket(order, part, refresh)) : h("p", { class: "py-4 text-lg text-muted" }, part.empty));
    })));
  tick(screen);
  return screen;
}

/** Portions still to cook, all tables together, so that the same dish is cooked in one go. */
function cookNow(orders) {
  const totals = new Map();
  for (const { name, qty } of orders.flatMap((order) => order.items.filter((_, n) => !isTicked(order, n)))) totals.set(name, (totals.get(name) ?? 0) + qty);
  if (!totals.size) return null;
  return h("section", { class: "card flex flex-wrap items-baseline gap-x-6 gap-y-1 px-4 py-2" },
    h("h2", { class: "text-lg text-muted" }, "Still to cook"),
    h("ul", { class: "contents" }, [...totals].sort((a, b) => b[1] - a[1]).map(([name, qty]) =>
      h("li", { class: "text-lg" }, h("b", { class: "text-2xl tabular-nums" }, qty), ` ${name}`))));
}

function callRow(call, refresh) {
  const done = async () => {
    await asStaff(`/api/calls/${call.id}/done`, { method: "POST" });
    await refresh();
  };
  return h("li", { class: "flex items-center gap-3 rounded-full bg-cooking py-1.5 pr-1.5 pl-5 text-lg font-bold text-on-status" },
    `${call.table} calls a waiter`, h("button", { id: `call-${call.id}`, class: "btn", onclick: once(done) }, "Done"));
}

// Tickets

const ticked = new Set(JSON.parse(localStorage.getItem("rb_ticked") ?? "[]")); // dishes that the cook has finished, on this tablet
const tickKey = (order, n) => `${order.id}:${n}`;
const isTicked = (order, n) => ticked.has(tickKey(order, n));

function toggleTick(order, n, refresh) {
  const key = tickKey(order, n);
  if (!ticked.delete(key)) ticked.add(key);
  const known = new Set(orders.map((other) => String(other.id)));
  localStorage.setItem("rb_ticked", JSON.stringify([...ticked].filter((other) => known.has(other.split(":")[0]))));
  document.getElementById(`dish-${order.id}-${n}`)?.setAttribute("aria-pressed", String(ticked.has(key))); // at once, before the server answers
  refresh();
}

const seen = new Set(); // so that only orders that have just arrived drop in
let started = false;

function ticket(order, part, refresh) {
  const isNew = started && !seen.has(order.id);
  seen.add(order.id);
  const isBig = order.status === "waiting";
  const cancel = h("button", { id: `cancel-${order.id}`, class: "btn min-h-14", onclick: () => askReason(order, refresh) }, part.refuse);
  return h("article", { id: `order-${order.id}`, style: `view-transition-name: order-${order.id}`, class: `docket ${isNew ? "drop" : ""}`, "aria-label": `${order.table}, order ${order.id}` },
    h("header", { class: "docket-head" },
      h("div", { class: "min-w-0" },
        h("p", { class: "text-2xl leading-none font-black wrap-anywhere" }, order.table),
        h("p", { class: "truncate font-semibold" }, `No. ${order.id}, ${order.by}`)),
      h("div", { class: "shrink-0 text-right" },
        h("time", { class: "block text-2xl leading-none font-black tabular-nums", "data-since": order.created_at }),
        h("p", { class: "docket-age font-semibold" }))),
    isBig && h("p", { class: "border-b border-line bg-highlight px-4 py-2 text-lg font-bold" }, `Big order: ${portions(order)} portions. Check it, then accept.`),
    h("ul", { class: "divide-y divide-line" }, order.items.map((item, n) => itemRow(order, item, n, refresh))),
    h("div", { class: "grid grid-cols-[1fr_auto] gap-2 border-t border-line p-3" }, moveButton(order, part, refresh), cancel));
}

/** Tap a dish to tick it off. */
function itemRow(order, item, n, refresh) {
  return h("li", {}, h("button", { type: "button", id: `dish-${order.id}-${n}`, class: "dish-line", "aria-pressed": String(isTicked(order, n)), onclick: () => toggleTick(order, n, refresh) },
    h("b", { class: "text-3xl leading-none font-black tabular-nums" }, item.qty),
    h("span", { class: "min-w-0" },
      h("span", { class: "dish-name block text-xl leading-tight font-semibold wrap-anywhere" }, item.name),
      item.choices.length > 0 && h("span", { class: "block text-lg font-bold" }, item.choices.join(", ")),
      item.note && h("span", { class: "mt-1 block rounded-lg bg-ink px-2 py-0.5 text-lg font-bold wrap-anywhere text-bg" }, item.note))));
}

function moveButton(order, part, refresh) {
  const move = async () => {
    await asStaff(`/api/orders/${order.id}`, { method: "PATCH", body: { status: part.next } });
    await refresh();
    offerUndo(order, part, refresh);
  };
  return h("button", { id: `move-${order.id}`, class: "btn-main min-h-14 text-xl", onclick: once(move) }, part.action);
}

/** For a wrong tap. Goes away by itself. */
function offerUndo(order, part, refresh) {
  document.getElementById("undo")?.remove();
  const undo = async () => {
    await asStaff(`/api/orders/${order.id}/back`, { method: "POST" });
    bar.remove();
    await refresh();
  };
  const bar = h("div", { id: "undo", role: "status", class: "arrive fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-md items-center justify-between gap-4 rounded-full bg-ink py-2 pr-2 pl-6 text-lg font-semibold text-bg shadow-lg" },
    `${order.table}: ${{ cooking: "accepted", ready: "ready", served: "served" }[part.next]}`, h("button", { class: "btn", onclick: once(undo) }, "Undo"));
  document.body.append(bar);
  setTimeout(() => bar.remove(), 8000);
}

/** The guest's phone shows the reason at once. */
function askReason(order, refresh) {
  const cancel = async (event) => {
    const data = new FormData(event.target);
    await asStaff(`/api/orders/${order.id}/cancel`, { method: "POST", body: { reason: data.get("other").trim() || data.get("reason") } });
    dialog.close();
    await refresh();
    toast(`Order ${order.id} cancelled. ${order.table} has been told.`);
  };
  const dialog = openDialog(`Cancel order ${order.id} for ${order.table}?`, h("form", { class: "grid gap-4", onsubmit: once(cancel) },
    h("fieldset", {}, h("legend", { class: "font-bold" }, "Why? The guest will read this."),
      REASONS.map((reason, index) => h("label", { class: "flex min-h-12 items-center gap-3 text-lg" },
        h("input", { type: "radio", name: "reason", value: reason, checked: index === 0, class: "size-5 accent-brand" }), reason))),
    field("Or write your own reason", { name: "other", maxlength: 100 }),
    h("p", { class: "text-muted" }, "The portions go back in stock and leave the bill. If a dish has run out, mark it under “Sold out?” too."),
    h("button", { class: "btn-main min-h-14 border-delayed bg-delayed text-lg text-on-delayed hover:bg-delayed" }, "Cancel order")));
}

/** Every dish on the menu with the portions left. Sold out dishes come first, so that they are easy to bring back. */
async function openStock() {
  const list = h("ul", { class: "divide-y divide-line" });
  const paint = async () => {
    const { items } = await asStaff("/api/menu/all");
    const set = (dish, stock) => once(async () => {
      await asStaff(`/api/menu/${dish.id}`, { method: "PATCH", body: { stock } });
      await paint();
    });
    draw(list, items.filter((dish) => dish.active).sort((a, b) => (a.stock > 0) - (b.stock > 0)).map((dish) => h("li", { class: "flex items-center justify-between gap-3 py-2" },
      h("span", { class: "min-w-0" }, h("span", { class: "block text-lg font-semibold wrap-anywhere" }, dish.name),
        h("span", { class: dish.stock ? "text-muted" : "font-bold text-danger-text" }, dish.stock ? `${dish.stock} left` : "Sold out")),
      dish.stock
        ? h("button", { id: `out-${dish.id}`, class: "btn shrink-0", onclick: set(dish, 0) }, "Mark sold out")
        : h("button", { id: `out-${dish.id}`, class: "btn-main shrink-0", onclick: set(dish, 20) }, "Back with 20"))));
  };
  await paint();
  openDialog("Dishes", list);
}

// Clock and alerts

/** Clock, waiting times and alerts. Runs every second without drawing the page again. */
function tick(root = document) {
  const now = new Date(Date.now() + clockGap);
  for (const time of root.querySelectorAll("[data-since]")) {
    const seconds = Math.max(0, Math.floor((now - Date.parse(time.dataset.since)) / 1000));
    time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }
  for (const order of orders) {
    const docket = root.querySelector(`#order-${order.id}`);
    if (!docket) continue;
    const late = isLate(order), silent = isUnanswered(order);
    docket.dataset.age = late || silent ? "late" : "fresh";
    docket.toggleAttribute("data-alert", late || silent);
    docket.querySelector(".docket-age").textContent = silent ? "No answer yet" : late ? "Late" : minutes(order) >= turnaround * 0.6 ? "Hurry" : "";
  }
  const clock = root.querySelector("[data-clock]");
  if (!clock) return;
  clock.textContent = now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  root.querySelector("#sound").textContent = soundLabel();
  alertStaff();
}

let alerted = ""; // the alerts that have made a sound
let lastChime = 0;

/** A bar that stays on screen, the title of the browser tab, and a chime. It repeats until every order has an answer. */
function alertStaff() {
  const unanswered = orders.filter(isUnanswered);
  const late = orders.filter((order) => isLate(order) && !isUnanswered(order));
  const key = [...unanswered, "/", ...late].map((order) => order.id ?? order).join(" ");
  const isNews = late.concat(unanswered).some((order) => !alerted.split(" ").includes(String(order.id)));
  document.title = `${unanswered.length + late.length ? `(${unanswered.length + late.length} late) ` : ""}Kitchen | Restaurant Bundals`;
  if (key !== alerted) {
    draw(alerts, unanswered.length + late.length > 0 && h("section", { class: "sticky top-2 z-20 flex flex-wrap gap-x-8 gap-y-2 rounded-3xl bg-delayed px-5 py-2.5 text-on-delayed shadow-lg", role: "alert" },
      alertRow("Accept or reject now:", unanswered),
      alertRow(`Over ${turnaround} minutes:`, late)));
  }
  if (isNews || (unanswered.length && Date.now() - lastChime > REPEAT)) {
    chime();
    lastChime = Date.now();
  }
  alerted = key;
}

function alertRow(text, late) {
  const show = (order) => {
    document.getElementById(`column-${columnOf(order)}`)?.click(); // on a phone it may be in another column
    const ticket = document.getElementById(`order-${order.id}`);
    ticket?.scrollIntoView({ block: "start" });
    ticket?.querySelector("[id^=move]")?.focus({ preventScroll: true });
  };
  return late.length > 0 && h("div", { class: "flex flex-wrap items-center gap-2" },
    h("p", { class: "text-lg font-bold" }, text),
    late.map((order) => h("button", { id: `alert-${order.id}`, class: "btn text-lg", onclick: () => show(order) }, order.table)));
}

let places = ""; // which order is in which column

staffPage("Kitchen", load, (data, refresh) => {
  const screen = view(data, refresh);
  started = true;
  return screen;
}, (data) => places !== (places = data.orders.map((order) => order.id + order.status).join())); // tickets move only when one changes place
setInterval(tick, 1000);

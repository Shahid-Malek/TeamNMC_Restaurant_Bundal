// Kitchen screen, "the pass": paper tickets hang from a steel rail and move from New to Cooking to Ready.
import { chime, soundLabel, switchSound } from "./chime.js";
import { draw, h, once, openDialog, toast } from "./lib.js";
import { asStaff, field, staffPage } from "./staff.js";

const COLUMNS = [
  { status: "new", title: "New", next: "cooking", action: "Accept", refuse: "Reject", empty: "New orders drop in here." },
  { status: "cooking", title: "Cooking", next: "ready", action: "Mark ready", refuse: "Cancel", empty: "Nothing on the stove." },
  { status: "ready", title: "Ready", next: "served", action: "Mark served", refuse: "Cancel", empty: "Nothing to carry out." },
];
const REASONS = ["An ingredient has run out", "The kitchen is too busy right now", "The kitchen is closing", "Cancelled as you asked"];
const ANSWER = 3; // minutes to accept or reject an order
const REPEAT = 20_000; // milliseconds between two chimes while an order has no answer

let orders = [], turnaround = 20; // for the timers, which run between two drawings
let clockGap = 0; // how far the server's clock is ahead of this tablet's

async function load() {
  const { now, ...data } = await asStaff("/api/kitchen");
  clockGap = Date.parse(now) - Date.now();
  ({ orders, turnaround_min: turnaround } = data);
  return data;
}

const minutes = (order) => (Date.now() + clockGap - Date.parse(order.created_at)) / 60_000;
const isUnanswered = (order) => ["waiting", "new"].includes(order.status) && minutes(order) >= ANSWER;
const isLate = (order) => minutes(order) >= turnaround;
const portions = (order) => order.items.reduce((sum, item) => sum + item.qty, 0);

const alerts = h("div", { class: "contents" }); // kept between drawings, so that a screen reader says each alert once

function view({ calls }, refresh) {
  const waiting = orders.filter((order) => order.status === "waiting");
  const screen = h("main", { class: "grid gap-5 p-4 pb-16" },
    h("header", { class: "flex flex-wrap items-baseline gap-x-6 gap-y-1" },
      h("h1", { class: "title" }, "Kitchen"),
      h("p", { class: "text-lg text-highlight" }, `Every order within ${turnaround} minutes`),
      h("button", { id: "sound", class: "btn ml-auto border-highlight bg-transparent text-page hover:bg-brand", onclick: () => { switchSound(); tick(); } }, soundLabel()),
      h("p", { class: "text-3xl font-bold tabular-nums", "data-clock": true })),
    alerts,
    calls.length > 0 && h("ul", { class: "grid gap-2", "aria-label": "Waiter calls" }, calls.map((call) => callRow(call, refresh))),
    cookNow(orders.filter((order) => ["new", "cooking"].includes(order.status))),
    waiting.length > 0 && h("section", { class: "rounded-card bg-accent px-5 py-3 text-on-accent" },
      h("h2", { class: "text-lg font-extrabold" }, "Big orders to accept"),
      h("ul", { class: "divide-y divide-on-accent/40" }, waiting.map((order) => approvalRow(order, refresh)))),
    h("div", { class: "grid items-start gap-x-4 gap-y-8 md:grid-cols-3" }, COLUMNS.map((column) => {
      const mine = orders.filter((order) => order.status === column.status);
      return h("section", {},
        h("h2", { class: "rail" }, h("span", {}, column.title), h("span", { class: "tabular-nums" }, mine.length)),
        h("div", { class: "px-2" }, mine.length
          ? mine.map((order) => ticket(order, column, refresh))
          : h("p", { class: "px-2 pt-6 text-highlight" }, column.empty)));
    })));
  tick(screen);
  return screen;
}

/** Portions still to cook, all tables together, so that the same dish is cooked in one go. */
function cookNow(orders) {
  const totals = new Map();
  for (const { name, qty } of orders.flatMap((order) => order.items)) totals.set(name, (totals.get(name) ?? 0) + qty);
  if (!totals.size) return null;
  return h("section", { class: "flex flex-wrap items-baseline gap-x-7 gap-y-1 border-y border-secondary py-3" },
    h("h2", { class: "text-lg font-bold text-highlight" }, "To cook"),
    h("ul", { class: "flex flex-wrap gap-x-7 gap-y-1" }, [...totals].sort((a, b) => b[1] - a[1]).map(([name, qty]) =>
      h("li", { class: "flex items-baseline gap-2" }, h("b", { class: "text-3xl font-black tabular-nums" }, qty), h("span", { class: "text-lg" }, name)))));
}

function callRow(call, refresh) {
  const done = async () => {
    await asStaff(`/api/calls/${call.id}/done`, { method: "POST" });
    await refresh();
  };
  return h("li", { class: "flex items-center justify-between gap-4 rounded-card bg-danger-text py-3 pr-3 pl-5 text-xl font-bold text-bg" },
    `${call.table} needs a waiter`,
    h("button", { id: `call-${call.id}`, class: "btn", onclick: once(done) }, "Done"));
}

/** One line, so that a big order does not push the tickets off the screen. */
function approvalRow(order, refresh) {
  return h("li", { id: `order-${order.id}`, class: "flex scroll-mt-40 flex-wrap items-center gap-x-6 gap-y-3 py-3" },
    h("div", {},
      h("p", { class: "text-3xl leading-none font-black" }, order.table),
      h("p", { class: "mt-1 font-semibold" }, `${portions(order)} portions, `, h("time", { class: "tabular-nums", "data-since": order.created_at }))),
    h("ul", { class: "min-w-60 flex-1 text-lg" }, order.items.map((item) => h("li", {},
      h("b", {}, `${item.qty} ${item.name}`), [...item.choices, item.note].filter(Boolean).map((text) => `, ${text}`)))),
    h("div", { class: "flex gap-2" }, moveButton(order, "cooking", "Accept", refresh), cancelButton(order, "Reject", refresh)));
}

function moveButton(order, status, label, refresh) {
  const move = async () => {
    await asStaff(`/api/orders/${order.id}`, { method: "PATCH", body: { status } });
    await refresh();
  };
  return h("button", { id: `move-${order.id}`, class: "btn-main min-h-14 text-lg", onclick: once(move) }, label);
}

const cancelButton = (order, label, refresh) =>
  h("button", { id: `cancel-${order.id}`, class: "btn min-h-14 border-danger-text text-danger-text", onclick: () => askReason(order, refresh) }, label);

const seen = new Set(); // so that only orders that have just arrived drop in
let started = false;

function ticket(order, column, refresh) {
  const isNew = started && !seen.has(order.id);
  seen.add(order.id);
  const size = portions(order);
  return h("article", { id: `order-${order.id}`, style: `view-transition-name: order-${order.id}`, class: `docket ticket ${isNew ? "drop" : ""}`, "aria-label": `${order.table}, order ${order.id}` },
    h("header", { class: "docket-head" },
      h("p", { class: "flex items-baseline justify-between gap-2" },
        h("span", { class: "text-3xl leading-none font-black wrap-anywhere" }, order.table),
        h("time", { class: "text-2xl font-bold tabular-nums", "data-since": order.created_at })),
      h("p", { class: "flex justify-between gap-2 font-semibold" },
        h("span", { class: "wrap-anywhere" }, `Order ${order.id}, ${order.by}`), h("span", { class: "docket-age shrink-0" }))),
    h("ul", { class: "divide-y divide-dashed divide-muted" }, order.items.map(itemRow)),
    h("p", { class: "border-t border-ink py-2 text-right font-bold" }, `${size} ${size === 1 ? "portion" : "portions"}`),
    h("div", { class: "grid grid-cols-[1fr_auto] gap-2" },
      moveButton(order, column.next, column.action, refresh), cancelButton(order, column.refuse, refresh)));
}

function itemRow(item) {
  return h("li", { class: "grid grid-cols-[2.5rem_1fr] items-baseline gap-x-2 py-3" },
    h("b", { class: "text-3xl leading-none font-black tabular-nums" }, item.qty),
    h("div", { class: "min-w-0" },
      h("p", { class: "text-xl leading-tight font-semibold wrap-anywhere" }, item.name),
      item.choices.length > 0 && h("p", { class: "mt-1.5 flex flex-wrap gap-1.5" }, item.choices.map((name) =>
        h("span", { class: "rounded-md bg-highlight px-2 py-0.5 text-lg font-bold" }, name))),
      item.note && h("p", { class: "mt-1.5 rounded-md bg-ink px-2 py-1 text-lg font-bold wrap-anywhere text-bg" }, item.note)));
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
    h("p", { class: "text-muted" }, "The portions go back in stock and leave the bill. If a dish has run out, set its portions to 0 in the owner panel."),
    h("button", { class: "btn-main min-h-14 border-danger-text bg-danger-text text-lg hover:bg-ink" }, "Cancel order")));
}

/** Clock, waiting times and alerts. Runs every second without drawing the page again. */
function tick(root = document) {
  const now = new Date(Date.now() + clockGap);
  for (const time of root.querySelectorAll("[data-since]")) {
    const seconds = Math.max(0, Math.floor((now - Date.parse(time.dataset.since)) / 1000));
    time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }
  for (const order of orders) {
    const docket = root.querySelector(`#order-${order.id}.docket`);
    if (!docket) continue; // an order that waits for approval
    const age = isLate(order) ? "late" : minutes(order) >= turnaround * 0.6 ? "slow" : "fresh";
    docket.dataset.age = age;
    docket.toggleAttribute("data-alert", age === "late" || isUnanswered(order));
    docket.querySelector(".docket-age").textContent = isUnanswered(order) ? "No answer yet" : { late: "Late", slow: "Hurry", fresh: "" }[age];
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
    draw(alerts, unanswered.length + late.length > 0 && h("section", { class: "alert-bar", role: "alert" },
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
    const ticket = document.getElementById(`order-${order.id}`);
    ticket?.scrollIntoView({ block: "start" });
    ticket?.querySelector("button")?.focus({ preventScroll: true });
  };
  return late.length > 0 && h("div", { class: "flex flex-wrap items-center gap-2" },
    h("p", { class: "text-lg font-bold" }, text),
    late.map((order) => h("button", { id: `alert-${order.id}`, class: "btn text-lg", onclick: () => show(order) }, order.table)));
}

staffPage("Kitchen", load, (data, refresh) => {
  const screen = view(data, refresh);
  started = true;
  return screen;
});
setInterval(tick, 1000);

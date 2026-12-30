// Revenue tab: money from real orders, plus a monthly estimate worked out here.
import { h, money } from "./lib.js";
import { field } from "./staff.js";

const estimate = estimatePanel(); // made once, so that updates keep what the owner typed

export function revenueTab(revenue) {
  estimate.update(revenue);
  return h("div", { class: "grid gap-6" }, totals(revenue), estimate.panel, loyalty(revenue.loyalty), lowStock(revenue.low_stock), byDish(revenue.by_dish));
}

function panel(title, ...children) {
  return h("section", { class: "grid gap-3 card p-4" }, h("h2", { class: "text-xl font-bold" }, title), children);
}

function row(label, value) {
  return h("div", { class: "flex items-baseline justify-between gap-4 py-2" },
    h("dt", {}, label), h("dd", { class: "shrink-0 font-bold" }, value));
}

function totals(revenue) {
  return panel("So far",
    h("dl", { class: "divide-y divide-line" },
      row("Received", money(revenue.received_paise)),
      row("Pending at open tables", money(revenue.pending_paise)),
      row("Discounts given", money(revenue.discount_paise)),
      revenue.gst_paise > 0 && row("GST in these bills", money(revenue.gst_paise)),
      row("Tables served", revenue.tables_served),
      row("Average bill per table", revenue.tables_served ? money(revenue.average_paise) : "No table has paid yet")),
    h("p", { class: "text-sm text-muted" }, "This is revenue, not profit. Cancelled orders are not counted."));
}

function loyalty({ cards, stamps, rewards }) {
  return panel("Loyalty cards", h("dl", { class: "divide-y divide-line" },
    row("Cards", cards), row("Stamps given", stamps), row("Rewards used", rewards)));
}

function estimatePanel() {
  let served = 0, average = 0;
  const box = (label, id) => field(label, { id, type: "number", min: 0, inputmode: "decimal", oninput: show });
  const bill = box("Average bill in rupees", "e-bill");
  const tables = box("Tables per day", "e-tables");
  const days = box("Days per month", "e-days");
  const result = h("p", { class: "text-lg font-bold", "aria-live": "polite" });
  const number = (label) => Math.max(0, Number(label.querySelector("input").value));

  function show() {
    const monthly = (served ? average : number(bill) * 100) * number(tables) * number(days);
    result.textContent = monthly ? `Estimate: ${money(monthly)} per month` : "Fill in the boxes to see an estimate.";
  }
  function update(revenue) {
    served = revenue.tables_served;
    average = revenue.average_paise;
    bill.hidden = served > 0; // the real average is known
    show();
  }
  return {
    update,
    panel: panel("Estimate", h("p", {}, "Average bill × tables per day × days per month."),
      h("div", { class: "grid gap-3 sm:grid-cols-3" }, bill, tables, days), result),
  };
}

function lowStock(dishes) {
  return panel("Low stock", dishes.length
    ? h("dl", { class: "divide-y divide-line" }, dishes.map(({ name, stock }) => row(name, stock ? `${stock} left` : "Sold out")))
    : h("p", {}, "Every dish has more than 5 portions."));
}

function byDish(dishes) {
  return panel("Revenue by dish, before discounts and GST", dishes.length
    ? h("dl", { class: "divide-y divide-line" }, dishes.map((dish) => row(`${dish.qty} × ${dish.name}`, money(dish.amount_paise))))
    : h("p", {}, "Nothing ordered yet."));
}

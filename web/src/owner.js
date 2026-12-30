// Owner panel: tables with their QR codes, the menu, revenue and settings.
import { findLocation, h, once, openDialog, toast } from "./lib.js";
import { loadMenu, menuTab } from "./owner-menu.js";
import { revenueTab } from "./owner-revenue.js";
import { loadTables, tablesTab } from "./owner-tables.js";
import { asStaff, choice, field, staffPage } from "./staff.js";

const TABS = {
  tables: { title: "Tables", load: loadTables, view: tablesTab, width: "max-w-6xl" },
  menu: { title: "Menu", load: loadMenu, view: menuTab },
  revenue: { title: "Revenue", load: () => asStaff("/api/revenue"), view: revenueTab },
  settings: { title: "Settings", load: () => asStaff("/api/settings"), view: settingsTab },
};
const currentTab = () => (location.hash.slice(1) in TABS ? location.hash.slice(1) : "tables");

async function load() {
  const tab = currentTab();
  const data = await TABS[tab].load();
  return tab === currentTab() ? { tab, data } : load(); // the owner may switch tabs while it loads
}

function view({ tab, data }, refresh) {
  const goTo = async (name) => {
    history.replaceState(null, "", `#${name}`);
    await refresh();
    scrollTo({ top: 0, behavior: "instant" });
  };
  return h("main", { class: `mx-auto p-4 pb-32 ${TABS[tab].width ?? "max-w-4xl"}` },
    h("nav", { class: "mb-6 grid grid-cols-4 gap-1 rounded-card bg-brand p-1", "aria-label": "Owner panel" },
      Object.entries(TABS).map(([name, { title }]) => h("button", {
        id: `tab-${name}`, onclick: once(() => goTo(name)), "aria-current": name === tab && "page",
        class: `relative isolate min-h-12 rounded-[calc(var(--radius)-4px)] font-semibold ${name === tab ? "text-ink" : "text-on-brand hover:bg-panel"}`,
      }, name === tab && h("span", { class: "tab-mark absolute inset-0 -z-10 rounded-[calc(var(--radius)-4px)] bg-highlight" }), title))),
    h("h1", { class: "title mb-4 text-4xl" }, TABS[tab].title),
    TABS[tab].view(data, refresh));
}

// Settings

function settingsTab(settings, refresh) {
  const save = async (body) => {
    await asStaff("/api/settings", { method: "PATCH", body });
    await refresh();
  };
  return h("div", { class: "grid gap-6" }, detailsPanel(settings, save), gstPanel(settings, save), kitchenPanel(settings, save), loyaltyPanel(settings, save), limitsPanel(settings, save), locationPanel(settings, save), resetPanel(refresh));
}

function detailsPanel(settings, save) {
  const row = (label, value) => h("p", { class: "wrap-anywhere" }, h("span", { class: "text-muted" }, `${label}: `), value || "Not set");
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Restaurant details"),
    row("Name", settings.name), row("Guest Wi-Fi", settings.wifi_name),
    row("Wi-Fi password", settings.wifi_password), row("Google review link", settings.review_url),
    h("button", { id: "details", class: "btn justify-self-start", onclick: () => editDetails(settings, save) }, "Change details"));
}

/** In a dialog, so that updates every 2 seconds cannot erase what is being typed. */
function editDetails(settings, save) {
  const submit = async (event) => {
    await save(Object.fromEntries(new FormData(event.target)));
    dialog.close();
    toast("Details saved.");
  };
  const box = (label, name, props) => field(label, { name, value: settings[name] ?? "", ...props });
  const dialog = openDialog("Restaurant details", h("form", { class: "grid gap-4", onsubmit: once(submit) },
    box("Name", "name", { required: true, maxlength: 80 }),
    box("Guest Wi-Fi name", "wifi_name", { maxlength: 32 }),
    box("Guest Wi-Fi password", "wifi_password", { maxlength: 63 }),
    h("p", { class: "text-sm text-muted" }, "Anyone with a table's link can see this while the table is open, so use a guest network."),
    box("Google review link", "review_url", { type: "url", pattern: "https://.+", title: "A link that starts with https://", maxlength: 500 }),
    h("button", { class: "btn-main" }, "Save details")));
}

const GST = { off: "Off", included: "Included in prices", added: "Added to the bill" };
const GST_HELP = {
  off: "The bill says that prices include tax, without an amount.",
  included: "Guests pay the menu prices. The bill shows how much of that is GST.",
  added: "GST is added after discounts. The bill shows CGST and SGST, half each.",
};

function gstPanel({ gst_mode, gst_percent }, save) {
  const change = (body) => save(body).catch((error) => toast(error.message));
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "GST on the bill"),
    choice("GST on the bill", "gst", GST, gst_mode, (value) => change({ gst_mode: value })),
    gst_mode !== "off" && h("label", { class: "flex items-center justify-between gap-4 font-semibold" }, "GST rate",
      h("select", { id: "gst-rate", class: "field w-auto", onchange: ({ target }) => change({ gst_percent: Number(target.value) }) },
        [...new Set([5, 12, 18, gst_percent])].sort((a, b) => a - b).map((percent) =>
          h("option", { value: percent, selected: percent === gst_percent }, `${percent}%`)))),
    h("p", {}, GST_HELP[gst_mode]),
    h("p", { class: "text-sm text-muted" }, "Bills where payment has started keep the GST they had."));
}

function kitchenPanel({ turnaround_min }, save) {
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Kitchen time"),
    h("label", { class: "flex items-center justify-between gap-4 font-semibold" }, "Longest time from order to table",
      h("select", { id: "turnaround", class: "field w-auto", onchange: ({ target }) => save({ turnaround_min: Number(target.value) }).catch((error) => toast(error.message)) },
        [...new Set([10, 15, 20, 25, 30, 45, 60, turnaround_min])].sort((a, b) => a - b).map((minutes) =>
          h("option", { value: minutes, selected: minutes === turnaround_min }, `${minutes} minutes`)))),
    h("p", {}, "The kitchen screen rings when an order takes longer, and when nobody accepts or rejects an order for 3 minutes."));
}

function loyaltyPanel({ loyalty_on, loyalty_percent, wallet }, save) {
  const change = (body) => save(body).catch((error) => toast(error.message));
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Loyalty card"),
    choice("Loyalty card", "loyalty", { true: "On", false: "Off" }, loyalty_on, (value) => change({ loyalty_on: value === "true" })),
    loyalty_on && h("label", { class: "flex items-center justify-between gap-4 font-semibold" }, "Reward for 8 paid visits",
      h("select", { id: "loyalty-percent", class: "field w-auto", onchange: ({ target }) => change({ loyalty_percent: Number(target.value) }) },
        [...new Set([10, 15, 20, 25, 30, 50, loyalty_percent])].sort((a, b) => a - b).map((percent) =>
          h("option", { value: percent, selected: percent === loyalty_percent }, `${percent}% off one bill`)))),
    h("p", {}, loyalty_on
      ? "Every guest who pays a share gets one stamp for that visit. For each dish only the biggest discount counts."
      : "Guests do not see their card and get no stamps. Cards they already have are kept."),
    loyalty_on && h("p", { class: "text-sm text-muted" }, wallet
      ? "iPhone guests can save the card in Apple Wallet."
      : "Apple Wallet is not set up, so guests use the card on the website. The steps are in backend/pass_certs/README.md."));
}

function limitsPanel(settings, save) {
  const { max_portions, max_orders, big_portions } = settings;
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Order limits"),
    h("ul", { class: "grid gap-1" },
      h("li", {}, `One order can have ${max_portions} portions at most.`),
      h("li", {}, `One table can send ${max_orders} orders in 10 minutes.`),
      h("li", {}, `From ${big_portions} portions, the guest confirms twice and the kitchen has to accept.`)),
    h("button", { id: "limits", class: "btn justify-self-start", onclick: () => editLimits(settings, save) }, "Change limits"));
}

function editLimits(settings, save) {
  const submit = async (event) => {
    await save(Object.fromEntries([...new FormData(event.target)].map(([name, value]) => [name, Number(value)])));
    dialog.close();
    toast("Limits saved.");
  };
  const box = (label, name, min, max) => field(label, { name, type: "number", inputmode: "numeric", required: true, min, max, value: settings[name] });
  const dialog = openDialog("Order limits", h("form", { class: "grid gap-4", onsubmit: once(submit) },
    box("Most portions in one order", "max_portions", 1, 500),
    box("Most orders from one table in 10 minutes", "max_orders", 1, 100),
    box("Portions that make a big order", "big_portions", 2, 500),
    h("button", { class: "btn-main" }, "Save limits")));
}

function locationPanel({ lat, gps_on, radius_m }, save) {
  const on = gps_on && lat !== null;
  const useHere = async () => {
    const { lat, lng, accuracy } = await findLocation();
    if (accuracy > 100) throw new Error(`This device only knows its place to ${Math.round(accuracy)} m. Use a phone in the restaurant.`);
    await save({ lat, lng, gps_on: true });
    toast("Location saved. The check is on.");
  };
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "flex justify-between text-xl font-bold" }, "Location check",
      h("span", { class: on ? "text-ok" : "text-danger-text" }, on ? "On" : "Off")),
    h("p", {}, on
      ? "Only phones near the restaurant can order. They must open the site through an https link."
      : "Anyone with a table's link can order while that table is open."),
    on && h("label", { class: "flex items-center justify-between gap-4 font-semibold" }, "Allowed distance",
      h("select", { id: "radius", class: "field w-auto", onchange: (event) => save({ radius_m: Number(event.target.value) }).catch((error) => toast(error.message)) },
        [...new Set([50, 100, 200, 500, 1000, radius_m])].sort((a, b) => a - b).map((metres) =>
          h("option", { value: metres, selected: metres === radius_m }, `${metres} m`)))),
    h("div", { class: "flex flex-wrap gap-2" },
      h("button", { id: "here", class: on ? "btn" : "btn-main", onclick: once(useHere) }, "Use my current location"),
      on && h("button", { id: "gps-off", class: "btn", onclick: once(() => save({ gps_on: false })) }, "Turn off"),
      !on && lat !== null && h("button", { id: "gps-on", class: "btn", onclick: once(() => save({ gps_on: true })) }, "Turn on again")));
}

function resetPanel(refresh) {
  const reset = async () => {
    if (!confirm("Close every table and delete all orders, payments, spins and loyalty cards? This cannot be undone.")) return;
    await asStaff("/api/reset-demo", { method: "POST" });
    await refresh();
    toast("All visits deleted.");
  };
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Start over"),
    h("p", {}, "For demos. Closes every table and deletes all orders, revenue and loyalty cards. The menu and settings stay."),
    h("button", { id: "reset", class: "btn justify-self-start", onclick: once(reset) }, "Delete all visits"));
}

let lastTab = null;
staffPage("Owner panel", load, view, ({ tab }) => {
  const isNew = tab !== lastTab;
  lastTab = tab;
  return isNew;
});

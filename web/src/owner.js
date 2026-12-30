// Owner panel: tables with their QR codes, the menu, revenue and settings.
import { cardView } from "./card.js";
import { draw, findLocation, h, once, openDialog, toast } from "./lib.js";
import { loadMenu, menuTab } from "./owner-menu.js";
import { revenueTab } from "./owner-revenue.js";
import { loadTables, tablesTab } from "./owner-tables.js";
import { SHAPES } from "./stamps.js";
import { asStaff, choice, field, meanwhile, numberChoice, staffButtons, staffPage } from "./staff.js";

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
    if (name !== tab) meanwhile(view({ tab: name }, refresh));
    scrollTo({ top: 0, behavior: "instant" });
    await refresh();
  };
  return h("main", { class: `mx-auto p-4 pb-32 ${TABS[tab].width ?? "max-w-4xl"}` },
    h("header", { class: "mb-6 flex flex-wrap items-center gap-2" },
      h("nav", { id: "tabs", class: "bubbles switch order-last w-full sm:order-none sm:w-auto sm:grow [&_button]:px-2", "aria-label": "Owner panel" },
        Object.entries(TABS).map(([name, { title }]) => h("button", { id: `tab-${name}`, onclick: once(() => goTo(name)), "aria-current": name === tab && "page" }, title))),
      h("div", { class: "ml-auto flex gap-2" }, staffButtons())),
    h("h1", { class: "title mb-4 text-4xl" }, TABS[tab].title),
    data ? TABS[tab].view(data, refresh) : h("div", { class: "bones grid gap-5" }, h("p", { class: "sr-only", role: "status" }, "Loading"),
      ["h-40", "h-64", "h-40"].map((height) => h("i", { class: `bone ${height}` }))));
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
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "GST on the bill"),
    choice("GST on the bill", "gst", GST, gst_mode, (value) => save({ gst_mode: value })),
    gst_mode !== "off" && numberChoice("GST rate", "gst-rate", [5, 12, 18], (percent) => `${percent}%`, gst_percent, (value) => save({ gst_percent: value })),
    h("p", {}, GST_HELP[gst_mode]),
    h("p", { class: "text-sm text-muted" }, "Bills where payment has started keep the GST they had."));
}

function kitchenPanel({ turnaround_min }, save) {
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Kitchen time"),
    numberChoice("Longest time from order to table, in minutes", "turnaround", [10, 15, 20, 25, 30, 45, 60], String, turnaround_min, (value) => save({ turnaround_min: value })),
    h("p", {}, "The kitchen screen rings when an order takes longer, and when nobody accepts or rejects an order for 3 minutes."));
}

const lookOf = (settings) => ({ needed: settings.loyalty_needed, title: settings.loyalty_title, ground: settings.loyalty_ground, foil: settings.loyalty_foil, shape: settings.loyalty_shape });
const sample = (settings, look) => cardView({ restaurant: settings.name, stamps: look.needed / 2, ...look });

function loyaltyPanel(settings, save) {
  const { loyalty_on, loyalty_percent, wallet } = settings;
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Loyalty card"),
    choice("Loyalty card", "loyalty", { true: "On", false: "Off" }, loyalty_on, (value) => save({ loyalty_on: value === "true" })),
    loyalty_on && h("div", { class: "grid items-center gap-4 sm:grid-cols-[18rem_1fr]" }, sample(settings, lookOf(settings)),
      h("div", { class: "grid gap-3" },
        numberChoice("Off one bill for a full card", "loyalty-percent", [10, 15, 20, 25, 30, 50], (percent) => `${percent}%`, loyalty_percent, (value) => save({ loyalty_percent: value })),
        h("button", { id: "design", class: "btn justify-self-start", onclick: () => designCard(settings, save) }, "Design the card"))),
    h("p", {}, loyalty_on
      ? "Every guest who pays a share gets one stamp for that visit. For each dish only the biggest discount counts."
      : "Guests do not see their card and get no stamps. Cards they already have are kept."),
    loyalty_on && h("p", { class: "text-sm text-muted" }, wallet
      ? "iPhone guests can save the card in Apple Wallet."
      : "Apple Wallet is not set up, so guests use the card on the website. The steps are in backend/pass_certs/README.md."));
}

/** Every change shows on the card at once. Guests see it after saving. */
function designCard(settings, save) {
  const look = lookOf(settings);
  const preview = h("div", {});
  const paint = () => draw(preview, sample(settings, look));
  const set = (key, read = String) => (value) => { look[key] = read(value); paint(); };
  const colour = (label, key) => h("label", { class: "flex min-h-12 items-center justify-between gap-3 font-semibold" }, label,
    h("input", { type: "color", value: look[key], class: "h-11 w-20 cursor-pointer rounded-card", oninput: ({ target }) => set(key)(target.value) }));
  const submit = async () => {
    await save(Object.fromEntries(Object.entries(look).map(([key, value]) => [`loyalty_${key}`, value])));
    dialog.close();
    toast("Card saved.");
  };
  paint();
  const dialog = openDialog("Design the card", h("form", { class: "grid gap-4", onsubmit: once(submit) }, preview,
    field("Name of the card", { value: look.title, required: true, maxlength: 30, oninput: ({ target }) => set("title")(target.value) }),
    h("div", { class: "grid grid-cols-2 gap-x-6" }, colour("Card", "ground"), colour("Stamps", "foil")),
    choice("Shape of the stamps", "shape", Object.fromEntries(Object.keys(SHAPES).map((shape) => [shape, shape[0].toUpperCase() + shape.slice(1)])), look.shape, set("shape")),
    numberChoice("Visits for a full card", "needed", [4, 6, 8, 10], String, look.needed, set("needed", Number)),
    h("p", { class: "text-sm text-muted" }, "Guests keep the stamps they have. With fewer visits, some cards are full at once."),
    h("button", { class: "btn-main" }, "Save card")));
}

function limitsPanel(settings, save) {
  const { max_portions, max_table_portions, max_orders, big_portions } = settings;
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Order limits"),
    h("ul", { class: "grid gap-1" },
      h("li", {}, `One order can have ${max_portions} portions at most.`),
      h("li", {}, `One table can order ${max_table_portions} portions in 10 minutes, all phones together.`),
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
    box("Most portions for one table in 10 minutes", "max_table_portions", 1, 2000),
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
    on && numberChoice("Allowed distance", "radius", [50, 100, 200, 500, 1000], (metres) => `${metres} m`, radius_m, (value) => save({ radius_m: value })),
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

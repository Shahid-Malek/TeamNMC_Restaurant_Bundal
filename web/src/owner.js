// Owner panel: tables with their QR codes, the menu, revenue and settings.
import { findLocation, h, once, openDialog, toast } from "./lib.js";
import { loadMenu, menuTab } from "./owner-menu.js";
import { revenueTab } from "./owner-revenue.js";
import { loadTables, tablesTab } from "./owner-tables.js";
import { asStaff, field, staffPage } from "./staff.js";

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
    scrollTo(0, 0);
  };
  return h("main", { class: `mx-auto p-4 pb-32 ${TABS[tab].width ?? "max-w-4xl"}` },
    h("nav", { class: "mb-6 grid grid-cols-4 gap-1 rounded-card bg-brand p-1", "aria-label": "Owner panel" },
      Object.entries(TABS).map(([name, { title }]) => h("button", {
        id: `tab-${name}`, onclick: once(() => goTo(name)), "aria-current": name === tab && "page",
        class: `min-h-12 rounded-[calc(var(--radius)-4px)] font-semibold ${name === tab ? "bg-highlight text-ink" : "text-on-brand hover:bg-panel"}`,
      }, title))),
    h("h1", { class: "mb-4 text-2xl font-extrabold" }, TABS[tab].title),
    TABS[tab].view(data, refresh));
}

// Settings

function settingsTab(settings, refresh) {
  const save = async (body) => {
    await asStaff("/api/settings", { method: "PATCH", body });
    await refresh();
  };
  return h("div", { class: "grid gap-6" }, detailsPanel(settings, save), locationPanel(settings, save), resetPanel(refresh));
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
    if (!confirm("Close every table and delete all orders, payments and spins? This cannot be undone.")) return;
    await asStaff("/api/reset-demo", { method: "POST" });
    await refresh();
    toast("All visits deleted.");
  };
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Start over"),
    h("p", {}, "For demos. Closes every table and deletes all orders and revenue. The menu and settings stay."),
    h("button", { id: "reset", class: "btn justify-self-start", onclick: once(reset) }, "Delete all visits"));
}

staffPage("Owner panel", load, view);

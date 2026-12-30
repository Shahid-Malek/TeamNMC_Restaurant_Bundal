// Owner panel: open tables, show their QR codes, and set where guests may order from.
import { findLocation, h, once, openDialog, toast } from "./lib.js";
import { asStaff, staffPage } from "./staff.js";

async function load() {
  const [tables, settings] = await Promise.all([asStaff("/api/tables"), asStaff("/api/settings")]);
  return { tables, settings };
}

function view({ tables, settings }, refresh) {
  return h("main", { class: "mx-auto max-w-4xl p-4" },
    h("h1", { class: "mb-4 text-2xl font-extrabold" }, "Tables"),
    h("ul", { class: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" }, tables.map((table) => card(table, refresh))),
    locationPanel(settings, refresh));
}

function card(table, refresh) {
  const open = async () => {
    await asStaff(`/api/tables/${table.id}/open`, { method: "POST" });
    await refresh();
  };
  return h("li", { class: "grid gap-3 rounded-card bg-bg p-4" },
    h("div", { class: "flex items-center justify-between" },
      h("h2", { class: "text-xl font-bold" }, table.label),
      table.open
        ? h("p", { class: "text-lg font-bold text-ok" }, "Open")
        : h("p", { class: "text-muted" }, "Closed")),
    h("div", { class: "grid grid-cols-2 gap-2" },
      h("button", { id: `qr-${table.id}`, class: `btn ${table.open ? "col-span-2" : ""}`, onclick: () => showQr(table) }, "Show QR"),
      !table.open && h("button", { id: `open-${table.id}`, class: "btn-main", onclick: once(open) }, "Open table")));
}

function showQr(table) {
  openDialog(`${table.label} QR code`, h("div", { class: "grid justify-items-center gap-4 text-center" },
    h("img", { src: `/api/tables/${table.id}/qr.png`, alt: `QR code for ${table.label}`, class: "w-full max-w-72" }),
    h("p", {}, table.open ? "Guests can scan and order now." : "Open the table before guests scan."),
    h("a", { class: "font-semibold text-brand underline", href: `/order/?t=${table.id}`, target: "_blank" }, "Open the customer page")));
}

function locationPanel({ lat, gps_on, radius_m }, refresh) {
  const on = gps_on && lat !== null;
  const save = async (body) => {
    await asStaff("/api/settings", { method: "PATCH", body });
    await refresh();
  };
  const useHere = async () => {
    const { lat, lng, accuracy } = await findLocation();
    if (accuracy > 100) throw new Error(`This device only knows its place to ${Math.round(accuracy)} m. Use a phone in the restaurant.`);
    await save({ lat, lng, gps_on: true });
    toast("Location saved. The check is on.");
  };
  return h("section", { class: "mt-8 grid gap-3 rounded-card bg-bg p-4" },
    h("h2", { class: "flex justify-between text-xl font-bold" }, "Location check",
      h("span", { class: on ? "text-ok" : "text-brand" }, on ? "On" : "Off")),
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

staffPage("Owner panel", load, view);

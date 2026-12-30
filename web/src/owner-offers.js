// Offers on the owner's Menu tab, and the same fields in the draft of a scanned menu.
import { h, once, openDialog, toast } from "./lib.js";
import { offerTerms } from "./prices.js";
import { asStaff, field } from "./staff.js";

export const NEW_OFFER = { title: "", detail: "", percent: null, category: null, min_paise: 0, active: true };

export const OFFER_HELP = "A percent comes off the bill by itself, all day, while the offer is on. Leave it empty for combos and for offers on certain days or hours: guests see the text and staff apply it.";

/** Boxes that change `offer` as the owner types. */
export function offerFields(offer, categories, changed = () => {}) {
  const set = (key, read) => ({ target }) => {
    offer[key] = read(target.value);
    changed();
  };
  const scopes = [...new Set([...categories, ...(offer.category ? [offer.category] : [])])];
  return [
    field("Offer", { value: offer.title, required: true, maxlength: 60, placeholder: "Happy hour", oninput: set("title", String) }),
    field("Details (optional)", { value: offer.detail, maxlength: 120, placeholder: "Every day, 4 to 7 pm", oninput: set("detail", String) }),
    h("div", { class: "grid grid-cols-2 items-end gap-3" },
      field("Percent off", { type: "number", inputmode: "numeric", min: 1, max: 90, value: offer.percent ?? "", oninput: set("percent", (text) => Number(text) || null) }),
      field("Smallest bill in rupees", { type: "number", inputmode: "decimal", min: 0, max: 100000, step: 0.01, value: offer.min_paise / 100, oninput: set("min_paise", (text) => Math.round(Number(text) * 100)) })),
    h("label", { class: "grid gap-1 font-semibold" }, "For",
      h("select", { class: "field", onchange: set("category", (text) => text || null) },
        h("option", { value: "" }, "Every dish"),
        scopes.map((name) => h("option", { value: name, selected: name === offer.category }, name)))),
  ];
}

export function offersPanel(offers, categories, refresh) {
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Offers"),
    offers.length > 0
      ? h("ul", { class: "divide-y divide-line border-y border-line" }, offers.map((offer) => h("li", {}, h("button", {
        id: `offer-${offer.id}`, class: "flex w-full items-center justify-between gap-4 py-3 text-left", onclick: () => editOffer(offer, categories, refresh),
      },
      h("span", { class: "min-w-0" },
        h("span", { class: "block font-semibold wrap-anywhere" }, offer.title),
        h("span", { class: "text-muted" }, offer.percent ? `${offer.percent}% off. ${offerTerms(offer)}` : "Shown as text only")),
      h("span", { class: `shrink-0 font-bold ${offer.active ? "text-ok" : "text-muted"}` }, offer.active ? "On" : "Off")))))
      : h("p", {}, "No offers yet. Guests see offers right after they scan the table's QR code."),
    h("button", { id: "new-offer", class: "btn justify-self-start", onclick: () => editOffer(NEW_OFFER, categories, refresh) }, "Add an offer"));
}

function editOffer(original, categories, refresh) {
  const offer = { ...original };
  const finish = async (path, options, message) => {
    await asStaff(path, options);
    dialog.close();
    await refresh();
    toast(message);
  };
  const save = () => (offer.id
    ? finish(`/api/offers/${offer.id}`, { method: "PUT", body: offer }, "Offer saved.")
    : finish("/api/offers", { method: "POST", body: offer }, "Offer added."));
  const remove = () => confirm(`Delete "${original.title}"?`) && finish(`/api/offers/${offer.id}`, { method: "DELETE" }, "Offer deleted.");
  const dialog = openDialog(offer.id ? "Change offer" : "Add an offer", h("form", { class: "grid gap-4", onsubmit: once(save) },
    offerFields(offer, categories),
    h("p", { class: "text-sm text-muted" }, OFFER_HELP),
    h("label", { class: "flex min-h-11 items-center gap-3 font-semibold" },
      h("input", { type: "checkbox", class: "size-5 accent-brand", checked: offer.active, onchange: ({ target }) => { offer.active = target.checked; } }), "Show to guests"),
    h("button", { class: "btn-main" }, offer.id ? "Save offer" : "Add offer"),
    offer.id && h("button", { type: "button", class: "btn", onclick: once(remove) }, "Delete offer")));
}

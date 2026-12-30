// Menu tab: read a menu photo, check the draft, publish it, and change single dishes.
import { h, once, openDialog, toast } from "./lib.js";
import { NEW_OFFER, OFFER_HELP, offerFields, offersPanel } from "./owner-offers.js";
import { dishPrice, priceTag } from "./prices.js";
import { asStaff, field } from "./staff.js";

const SPICE = { group: "Spice", required: false, multi: false, choices: ["Mild", "Medium", "Hot"].map((name) => ({ name, extra_paise: 0 })) };
const IMAGES = ["default", "paneer", "dal", "biryani", "naan", "dosa", "pizza", "burger", "noodles", "salad", "dessert", "drink"];
const LONGEST_SIDE = 1600; // pixels: sharp enough to read, small enough to be cheap

// The draft is kept on this device, so that a reload does not cost another scan.
let draft = JSON.parse(localStorage.getItem("rb_draft") ?? "null"); // { items, offers }
if (Array.isArray(draft)) draft = { items: draft, offers: [] }; // saved before offers existed
let version = 0; // goes up when the draft has to be drawn again; typing does not need that
let scanning = false;

export async function loadMenu() {
  const [{ items }, offers] = await Promise.all([asStaff("/api/menu/all"), asStaff("/api/offers")]);
  return draft || scanning ? { scanning, version } : { items, offers };
}

export function menuTab({ items, offers }, refresh) {
  if (scanning) return h("p", { class: "ticket text-lg font-semibold", role: "status" }, "Reading the photo. This can take up to a minute.");
  return draft ? draftView(refresh) : currentMenu(items, offers, refresh);
}

function changeDraft(next) {
  draft = next && next.items.length + next.offers.length ? next : null;
  version += 1;
  saveDraft();
}

function saveDraft() {
  if (draft) localStorage.setItem("rb_draft", JSON.stringify(draft));
  else localStorage.removeItem("rb_draft");
}

// Reading a photo

function scanButton(label, refresh) {
  const scan = async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    const body = await toJpg(file);
    scanning = true;
    try {
      await refresh();
      const { items, offers } = await asStaff("/api/menu/scan", { method: "POST", body });
      changeDraft({ items: [...(draft?.items ?? []), ...items], offers: [...(draft?.offers ?? []), ...offers] });
    } finally {
      scanning = false;
      version += 1;
      refresh().catch(() => {}); // the next update tries again
    }
  };
  return h("label", { class: "btn-main grid place-items-center text-center has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent" }, label,
    h("input", { id: "photo", type: "file", accept: "image/*", class: "sr-only", onchange: once(scan) }));
}

/** Turn any photo the browser can open into a JPG of a sensible size. */
async function toJpg(file) {
  const photo = await createImageBitmap(file).catch(() => {
    throw new Error("This file cannot be opened. Choose a JPG or PNG photo.");
  });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(photo.width, photo.height));
  const canvas = h("canvas", { width: Math.round(photo.width * scale), height: Math.round(photo.height * scale) });
  const pen = canvas.getContext("2d");
  pen.fillStyle = "white";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}

// Prices. A dish with sizes is shown with its printed prices; it is stored as the lowest price plus extras.

const sizesOf = (dish) => dish.options.find((group) => group.group === "Size");
const printedPrice = (dish, size) => (size.extra_paise === null ? null : dish.price_paise + size.extra_paise);

function setSizePrice(dish, index, price) {
  const { choices } = sizesOf(dish);
  const prices = choices.map((size, i) => (i === index ? price : printedPrice(dish, size)));
  const known = prices.filter((p) => p !== null);
  dish.price_paise = known.length ? Math.min(...known) : null;
  choices.forEach((size, i) => { size.extra_paise = prices[i] === null ? null : prices[i] - dish.price_paise; });
}

/** One price box that may stay empty. */
const specialField = (dish, changed) => field("Special price in rupees (optional)", {
  type: "number", inputmode: "decimal", min: 0.01, max: dish.price_paise ? (dish.price_paise - 1) / 100 : 100000, step: 0.01,
  value: dish.special_paise ? dish.special_paise / 100 : "",
  oninput: ({ target }) => { dish.special_paise = Math.round(Number(target.value) * 100) || null; changed(); },
});

/** Recommended and today's special. The special price shows only while the dish is the special. */
function markFields(dish, changed = () => {}) {
  const price = h("div", { hidden: !dish.special }, specialField(dish, changed));
  const mark = (key, label) => h("label", { class: "flex min-h-11 items-center gap-3 font-semibold" },
    h("input", { type: "checkbox", class: "size-5 accent-brand", checked: dish[key], onchange: ({ target }) => {
      dish[key] = target.checked;
      if (key === "special") price.hidden = !target.checked;
      if (key === "special" && !target.checked) {
        dish.special_paise = null; // a hidden box must not block saving
        price.querySelector("input").value = "";
      }
      changed();
    } }), label);
  return [mark("recommended", "Recommended"), mark("special", "Today's special"), price];
}

const isMissing = (dish) => dish.price_paise === null || dish.options.some((group) => group.choices.some((choice) => choice.extra_paise === null));

/** One price box, or one for each size. */
function priceFields(dish, changed) {
  const box = (label, price, set) => field(`${label} in rupees${price === null ? " (could not be read)" : ""}`, {
    type: "number", inputmode: "decimal", min: 0.01, max: 100000, step: 0.01, required: true,
    class: `field ${price === null ? "border-2 border-danger" : ""}`,
    value: price === null ? "" : price / 100,
    oninput: ({ target }) => {
      set(Number(target.value) > 0 ? Math.round(Number(target.value) * 100) : null);
      changed();
    },
  });
  const sizes = sizesOf(dish);
  if (!sizes) return [box("Price", dish.price_paise, (price) => { dish.price_paise = price; })];
  return sizes.choices.map((size, i) => box(`${size.name} price`, printedPrice(dish, size), (price) => setSizePrice(dish, i, price)));
}

// The draft

function draftView(refresh) {
  const { items, offers } = draft;
  const status = h("p", { class: "font-semibold", "aria-live": "polite" });
  const changed = () => {
    const missing = items.filter(isMissing).length;
    status.textContent = missing ? `${missing} ${missing === 1 ? "dish needs" : "dishes need"} a price`
      : items.length ? "This replaces the current menu." : "This adds the offers. The menu stays.";
    saveDraft();
  };
  const publish = async () => {
    await asStaff("/api/menu/publish", { method: "POST", body: draft });
    changeDraft(null);
    await refresh();
    toast(`Published ${contents}.`);
  };
  const redraw = async (next) => {
    changeDraft(next);
    await refresh();
  };
  const blank = { name: "", description: "", category: items.at(-1)?.category ?? "Menu", price_paise: null, is_veg: null, image: "default", stock: 20, options: [], recommended: false, special: false, special_paise: null };
  const contents = [[items, "dish", "dishes"], [offers, "offer", "offers"]].filter(([list]) => list.length)
    .map(([list, one, many]) => `${list.length} ${list.length === 1 ? one : many}`).join(" and ");
  const categories = [...new Set(items.map((dish) => dish.category))];
  const without = (list, gone) => list.filter((other) => other !== gone);
  const discard = () => confirm("Throw this draft away? Reading the photo again uses another scan.") && redraw(null);
  changed();
  return h("form", { class: "grid gap-4", onsubmit: once(publish) },
    h("p", {}, "Guests still see the old menu. Compare every dish and price with your paper menu, then publish."),
    offers.length > 0 && h("div", {}, h("h2", { class: "text-xl font-bold" }, "Offers"), h("p", { class: "text-muted" }, OFFER_HELP)),
    offers.length > 0 && h("ul", { class: "grid gap-4 md:grid-cols-2" }, offers.map((offer) => h("li", { class: "grid content-start gap-3 rounded-card border-2 border-accent bg-bg p-4" },
      offerFields(offer, categories, changed),
      h("button", { type: "button", class: "btn", onclick: once(() => redraw({ items, offers: without(offers, offer) })) }, "Remove this offer")))),
    items.length > 0 && h("h2", { class: "text-xl font-bold" }, "Dishes"),
    h("ul", { class: "grid gap-4 md:grid-cols-2" }, items.map((dish) => draftCard(dish, changed, () => redraw({ items: without(items, dish), offers })))),
    h("div", { class: "flex flex-wrap gap-2" },
      scanButton("Add another photo", refresh),
      h("button", { type: "button", id: "add", class: "btn", onclick: once(() => redraw({ items: [...items, blank], offers })) }, "Add a dish"),
      h("button", { type: "button", id: "add-offer", class: "btn", onclick: once(() => redraw({ items, offers: [...offers, { ...NEW_OFFER }] })) }, "Add an offer"),
      h("button", { type: "button", id: "discard", class: "btn", onclick: once(discard) }, "Throw away")),
    h("div", { class: "fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" },
      h("div", { class: "mx-auto flex max-w-4xl items-center justify-between gap-4" },
        status, h("button", { id: "publish", class: "btn-main shrink-0" }, `Publish ${contents}`))));
}

function draftCard(dish, changed, remove) {
  const set = (key) => ({ target }) => {
    dish[key] = target.value;
    changed();
  };
  const choose = (label, value, options, pick) => h("label", { class: "grid gap-1 font-semibold" }, label,
    h("select", { class: "field", onchange: ({ target }) => { pick(target.value); changed(); } },
      options.map(([key, text]) => h("option", { value: key, selected: key === String(value) }, text))));
  return h("li", { class: "grid content-start gap-3 card p-4" },
    field("Dish", { value: dish.name, required: true, maxlength: 80, oninput: set("name") }),
    h("div", { class: "grid grid-cols-2 items-end gap-3" },
      priceFields(dish, changed),
      field("Category", { value: dish.category, required: true, maxlength: 40, oninput: set("category") }),
      choose("Veg mark", dish.is_veg, [["true", "Veg"], ["false", "Non-veg"], ["null", "No mark"]], (value) => { dish.is_veg = JSON.parse(value); })),
    h("div", {}, markFields(dish, changed)),
    h("details", {}, h("summary", { class: "py-2 font-semibold text-brand" }, "More"),
      h("div", { class: "grid gap-3" },
        field("Description", { value: dish.description, maxlength: 200, oninput: set("description") }),
        choose("Sample picture", dish.image, IMAGES.map((name) => [name, name]), (value) => { dish.image = value; }),
        h("button", { type: "button", class: "btn", onclick: once(remove) }, "Remove this dish"))));
}

// The menu guests see now

function currentMenu(items, offers, refresh) {
  const shown = items.filter((dish) => dish.active);
  const hidden = items.filter((dish) => !dish.active);
  const list = (dishes) => h("ul", { class: "card divide-y divide-line" }, dishes.map((dish) => dishRow(dish, refresh)));
  return h("div", { class: "grid gap-6" },
    h("div", { class: "grid gap-3 card p-4" },
      h("p", {}, "Take a sharp, well-lit photo of your paper menu. Dishes, printed offers and recommended dishes are read. You check everything before guests see it."),
      scanButton("Scan a menu photo", refresh)),
    offersPanel(offers, [...new Set(shown.map((dish) => dish.category))], refresh),
    [...new Set(shown.map((dish) => dish.category))].map((category) => h("section", {},
      h("h2", { class: "mb-2 text-lg font-extrabold" }, category), list(shown.filter((dish) => dish.category === category)))),
    hidden.length > 0 && h("section", {}, h("h2", { class: "mb-2 text-lg font-extrabold" }, "Off the menu"), list(hidden)));
}

function dishRow(dish, refresh) {
  return h("li", {}, h("button", { id: `dish-${dish.id}`, class: "flex w-full items-center justify-between gap-4 p-4 text-left", onclick: () => editDish(dish, refresh) },
    h("span", { class: "min-w-0" },
      h("span", { class: "block font-semibold wrap-anywhere" }, dish.name),
      h("span", { class: dish.stock <= 5 ? "font-bold text-danger-text" : "text-muted" }, dish.stock ? `${dish.stock} portions` : "Sold out"),
      (dish.recommended || dish.special) && h("span", { class: "block font-semibold text-brand" },
        [dish.special && "Today's special", dish.recommended && "Recommended"].filter(Boolean).join(", "))),
    h("span", { class: "shrink-0" }, priceTag(dishPrice(dish), dish.price_paise))));
}

function editDish(original, refresh) {
  const dish = structuredClone(original);
  const save = async (body, message) => {
    await asStaff(`/api/menu/${dish.id}`, { method: "PATCH", body });
    dialog.close();
    await refresh();
    toast(message);
  };
  // Send only what changed, so that orders placed meanwhile keep the stock right.
  const saveChanges = () => save(Object.fromEntries(["price_paise", "stock", "options", "recommended", "special", "special_paise"]
    .filter((key) => JSON.stringify(dish[key]) !== JSON.stringify(original[key])).map((key) => [key, dish[key]])), "Dish saved.");
  const setSpice = ({ target }) => {
    const others = dish.options.filter((group) => group.group !== "Spice");
    dish.options = target.checked ? [...others, original.options.find((group) => group.group === "Spice") ?? SPICE] : others;
  };
  const dialog = openDialog(dish.name, h("form", { class: "grid gap-4", onsubmit: once(saveChanges) },
    priceFields(dish, () => {}),
    field("Portions left", { type: "number", inputmode: "numeric", min: 0, max: 9999, required: true, value: dish.stock, oninput: ({ target }) => { dish.stock = Number(target.value); } }),
    h("label", { class: "flex min-h-11 items-center gap-3 font-semibold" },
      h("input", { type: "checkbox", class: "size-5", checked: dish.options.some((group) => group.group === "Spice"), onchange: setSpice }),
      "Guests can choose Mild, Medium or Hot"),
    h("div", {}, markFields(dish)),
    h("button", { class: "btn-main" }, "Save dish"),
    h("button", { type: "button", class: "btn", onclick: once(() => save({ active: !dish.active }, dish.active ? "Taken off the menu." : "Back on the menu.")) },
      dish.active ? "Take off the menu" : "Put back on the menu")));
}

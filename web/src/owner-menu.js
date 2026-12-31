// Menu tab: read a menu photo, check the draft, publish it, and add or change single dishes, categories and photos.
import { draw, h, once, openDialog, picture, toast } from "./lib.js";
import { NEW_OFFER, OFFER_HELP, offerFields, offersPanel } from "./owner-offers.js";
import { matchPhotos } from "./photo-match.js";
import { dishPrice, priceTag } from "./prices.js";
import { asStaff, field } from "./staff.js";

const SPICE = { group: "Spice", required: false, multi: false, choices: ["Mild", "Medium", "Hot"].map((name) => ({ name, extra_paise: 0 })) };
const IMAGES = ["default", "paneer", "dal", "biryani", "naan", "dosa", "pizza", "burger", "noodles", "salad", "dessert", "drink"];
const SCAN_SIDE = 1600; // pixels: sharp enough to read, small enough to be cheap
const PHOTO_SIDE = 1000; // enough for a phone screen, and quick on the restaurant's Wi-Fi
const NEW_DISH = { name: "", description: "", category: "", price_paise: null, is_veg: null, image: "default", stock: 20, options: [], recommended: false, special: false, special_paise: null };

// The draft is kept on this device, so that a reload does not cost another scan.
let draft = JSON.parse(localStorage.getItem("rb_draft") ?? "null"); // { items, offers }
if (Array.isArray(draft)) draft = { items: draft, offers: [] }; // saved before offers existed
let version = 0; // goes up when the draft has to be drawn again; typing does not need that
let busy = ""; // what the tab shows instead of the menu while photos are read or added

export async function loadMenu() {
  const [{ items, categories }, offers] = await Promise.all([asStaff("/api/menu/all"), asStaff("/api/offers")]);
  return draft || busy ? { busy, version } : { items, categories, offers };
}

export function menuTab({ items, categories, offers }, refresh) {
  if (busy) return h("p", { class: "ticket text-lg font-semibold", role: "status" }, busy);
  return draft ? draftView(refresh) : currentMenu(items, categories, offers, refresh);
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
  const scan = async (file) => {
    const body = await toJpg(file, SCAN_SIDE);
    await whileBusy("Reading the photo. This can take up to a minute.", refresh, async () => {
      const { items, offers } = await asStaff("/api/menu/scan", { method: "POST", body });
      changeDraft({ items: [...(draft?.items ?? []), ...items], offers: [...(draft?.offers ?? []), ...offers] });
    });
  };
  return fileButton(label, "btn-main", scan, "photo");
}

/** Show `message` instead of the menu until `task` is done, so that nothing is changed meanwhile. */
async function whileBusy(message, refresh, task) {
  busy = message;
  try {
    await refresh();
    return await task();
  } finally {
    busy = "";
    version += 1;
    refresh().catch(() => {}); // the next update tries again
  }
}

/** Many photos at once: each goes to the dish with the name of its file. `attach` gives a dish its uploaded photo. */
function photosButton(dishes, attach, refresh) {
  const add = async (files) => {
    const { matches, left } = matchPhotos(files, dishes);
    const added = [];
    const failed = [];
    const upload = async () => {
      for (const match of matches) {
        try {
          await attach(match.dish, await uploadPhoto(match.file));
          added.push(match);
        } catch (error) { // one bad photo does not stop the others
          failed.push(`${match.file.name}: ${error.message}`);
        }
      }
    };
    if (matches.length) await whileBusy(`Adding ${matches.length} ${matches.length === 1 ? "photo" : "photos"}.`, refresh, upload);
    const list = (title, lines) => lines.length > 0 && h("div", {}, h("h3", { class: "font-bold" }, title),
      h("ul", { class: "list-disc pl-5" }, lines.map((line) => h("li", { class: "wrap-anywhere" }, line))));
    openDialog("Photos", h("div", { class: "grid gap-4" },
      h("p", { class: "text-lg font-semibold" }, `Added to ${added.length} ${added.length === 1 ? "dish" : "dishes"}.`),
      list("Check these. The names are not quite the same:", added.filter((match) => !match.sure).map(({ file, dish }) => `${file.name} is now on ${dish.name}`)),
      list("Not added, because no single dish has this name:", left.map((file) => file.name)),
      list("These did not work:", failed)));
  };
  return h("div", { class: "grid gap-2" },
    fileButton("Add many dish photos", "btn", add, "photos", true),
    h("p", { class: "text-sm text-muted" }, "Name each file after its dish, such as Paneer Tikka.jpg. A photo that a dish already has is replaced."));
}

/** A button that opens the camera or the photo library, then runs `task` with the chosen file, or with a list if `multiple`. */
function fileButton(label, style, task, id, multiple = false) {
  return h("label", { class: `${style} grid place-items-center text-center has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand` }, label,
    h("input", { id, type: "file", accept: "image/*", multiple, class: "sr-only", onchange: once(async ({ target }) => {
      const files = [...target.files];
      target.value = ""; // so that the same file can be chosen again
      if (files.length) await task(multiple ? files : files[0]);
    }) }));
}

/** The photo of a dish or category. The owner's own one is uploaded at once, and used when the form is saved. */
function photoField(thing, none, changed = () => {}) {
  const box = h("div", { class: "flex flex-wrap items-center gap-3" });
  const set = (image) => {
    thing.image = image;
    paint();
    changed();
  };
  const upload = async (file) => set(await uploadPhoto(file));
  const paint = () => {
    const own = thing.image.startsWith("u-");
    draw(box, own && picture(thing.image, "h-20 w-24 rounded-card object-cover"),
      fileButton(own ? "Change photo" : "Upload a photo", "btn", upload),
      own && h("button", { type: "button", class: "btn", onclick: () => set(none) }, "Remove photo"));
  };
  paint();
  return h("div", { class: "grid gap-1" }, h("p", { class: "font-semibold" }, "Photo"), box);
}

/** Send a photo to the server and return the name that a dish or category uses for it. */
const uploadPhoto = async (file) => (await asStaff("/api/pictures", { method: "POST", body: await toJpg(file, PHOTO_SIDE) })).image;

/** Turn any photo the browser can open into a JPG of a sensible size. */
async function toJpg(file, longest) {
  const photo = await createImageBitmap(file).catch(() => {
    throw new Error("This file cannot be opened. Choose a JPG or PNG photo.");
  });
  const scale = Math.min(1, longest / Math.max(photo.width, photo.height));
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
  const box = (label, price, set) => field(`${label} in rupees${price === null && dish.name ? " (could not be read)" : ""}`, {
    type: "number", inputmode: "decimal", min: 0.01, max: 100000, step: 0.01, required: true,
    class: `field ${price === null && dish.name ? "border-2 border-danger" : ""}`,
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
  const blank = { ...NEW_DISH, category: items.at(-1)?.category ?? "Menu" };
  const contents = [[items, "dish", "dishes"], [offers, "offer", "offers"]].filter(([list]) => list.length)
    .map(([list, one, many]) => `${list.length} ${list.length === 1 ? one : many}`).join(" and ");
  const categories = [...new Set(items.map((dish) => dish.category))];
  const without = (list, gone) => list.filter((other) => other !== gone);
  const discard = () => confirm("Throw this draft away? Reading the photo again uses another scan.") && redraw(null);
  changed();
  return h("form", { class: "grid gap-4", onsubmit: once(publish) }, categoryNames(categories),
    h("p", {}, "Guests still see the old menu. Compare every dish and price with your paper menu, then publish."),
    offers.length > 0 && h("div", {}, h("h2", { class: "text-xl font-bold" }, "Offers"), h("p", { class: "text-muted" }, OFFER_HELP)),
    offers.length > 0 && h("ul", { class: "grid gap-4 md:grid-cols-2" }, offers.map((offer) => h("li", { class: "grid content-start gap-3 rounded-card border-2 border-accent bg-bg p-4" },
      offerFields(offer, categories, changed),
      h("button", { type: "button", class: "btn", onclick: once(() => redraw({ items, offers: without(offers, offer) })) }, "Remove this offer")))),
    items.length > 0 && h("h2", { class: "text-xl font-bold" }, "Dishes"),
    items.length > 0 && photosButton(items, (dish, image) => { dish.image = image; saveDraft(); }, refresh),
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

/** The names that the category box suggests. Typing another one makes a new category. */
const categoryNames = (names) => h("datalist", { id: "category-names" }, names.map((name) => h("option", { value: name })));

/** Name, prices, category and veg mark, for the draft and for a single dish. `text` is the description. */
function dishFields(dish, changed = () => {}) {
  const box = (label, key, props) => field(label, { value: dish[key], oninput: ({ target }) => { dish[key] = target.value; changed(); }, ...props });
  const choose = (label, value, options, pick) => h("label", { class: "grid gap-1 font-semibold" }, label,
    h("select", { class: "field", onchange: ({ target }) => { pick(target.value); changed(); } },
      options.map(([key, text]) => h("option", { value: key, selected: key === String(value) }, text))));
  return {
    main: [
      box("Dish", "name", { required: true, maxlength: 80 }),
      h("div", { class: "grid grid-cols-2 items-end gap-3" },
        priceFields(dish, changed),
        box("Category", "category", { required: true, maxlength: 40, list: "category-names", placeholder: "Choose or type a new one" }),
        choose("Veg mark", dish.is_veg, [["true", "Veg"], ["false", "Non-veg"], ["null", "No mark"]], (value) => { dish.is_veg = JSON.parse(value); }))],
    text: box("Description", "description", { maxlength: 200 }),
    sample: () => choose("Sample picture", dish.image, IMAGES.map((name) => [name, name]), (value) => { dish.image = value; }),
  };
}

function draftCard(dish, changed, remove) {
  const { main, text, sample } = dishFields(dish, changed);
  return h("li", { class: "grid content-start gap-3 card p-4" }, main,
    h("div", {}, markFields(dish, changed)),
    h("details", {}, h("summary", { class: "py-2 font-semibold text-brand" }, "More"),
      h("div", { class: "grid gap-3" }, text, photoField(dish, "default", changed), !dish.image.startsWith("u-") && sample(),
        h("button", { type: "button", class: "btn", onclick: once(remove) }, "Remove this dish"))));
}

// The menu guests see now

const countOf = (count) => `${count} ${count === 1 ? "dish" : "dishes"}`;

function currentMenu(items, categories, offers, refresh) {
  const shown = items.filter((dish) => dish.active);
  const hidden = items.filter((dish) => !dish.active);
  const list = (dishes) => h("ul", { class: "card divide-y divide-line" }, dishes.map((dish) => dishRow(dish, refresh)));
  const names = categories.map((category) => category.name);
  const clearHidden = async () => {
    if (!confirm(`Remove everything off the menu (${countOf(hidden.length)})? You cannot put them back. The menu guests see and old bills stay the same.`)) return;
    const { count } = await asStaff("/api/menu/off", { method: "DELETE" });
    await refresh();
    toast(`${countOf(count)} removed.`);
  };
  return h("div", { class: "grid gap-6" }, categoryNames(names),
    h("div", { class: "flex flex-wrap gap-2" },
      h("button", { id: "new-dish", class: "btn-main", onclick: () => editDish(NEW_DISH, refresh) }, "Add a dish"),
      h("button", { id: "new-category", class: "btn", onclick: () => editCategory({ name: "", image: "" }, 0, refresh) }, "Add a category")),
    categoriesPanel(categories, shown, refresh),
    h("div", { class: "grid gap-3 card p-4" },
      h("p", {}, "Take a sharp, well-lit photo of your paper menu. Dishes, printed offers and recommended dishes are read. You check everything before guests see it."),
      scanButton("Scan a menu photo", refresh)),
    shown.length > 0 && h("div", { class: "card p-4" },
      photosButton(shown, (dish, image) => asStaff(`/api/menu/${dish.id}`, { method: "PATCH", body: { image } }), refresh)),
    offersPanel(offers, names, refresh),
    names.map((name) => [name, shown.filter((dish) => dish.category === name)]).map(([name, dishes]) => dishes.length > 0 && h("section", {},
      h("h2", { class: "mb-2 text-lg font-extrabold" }, name), list(dishes))),
    hidden.length > 0 && h("section", {},
      h("div", { class: "mb-2 flex flex-wrap items-center justify-between gap-2" },
        h("h2", { class: "text-lg font-extrabold" }, "Off the menu"),
        h("button", { id: "clear-hidden", type: "button", class: "btn", onclick: once(clearHidden) }, "Remove all")),
      list(hidden)));
}

function categoriesPanel(categories, shown, refresh) {
  return h("section", { class: "grid gap-3 card p-4" },
    h("h2", { class: "text-xl font-bold" }, "Categories"),
    h("ul", { class: "grid gap-2 sm:grid-cols-2" }, categories.map((category) => {
      const count = shown.filter((dish) => dish.category === category.name).length;
      return h("li", {}, h("button", { id: `category-${category.id}`, class: "flex w-full items-center gap-3 rounded-card border border-line p-2 text-left hover:bg-highlight", onclick: () => editCategory(category, count, refresh) },
        picture(category.image, "h-14 w-18 rounded-xl object-cover"),
        h("span", { class: "min-w-0 px-1 py-2" },
          h("span", { class: "block font-semibold wrap-anywhere" }, category.name),
          h("span", { class: "text-muted" }, count ? countOf(count) : "No dishes yet, so guests do not see it"))));
    })),
    h("p", { class: "text-sm text-muted" }, "Tap a category to rename it or to give it a photo."));
}

function editCategory(original, count, refresh) {
  const category = { ...original };
  const finish = async (method, message) => {
    await asStaff(`/api/categories${category.id ? `/${category.id}` : ""}`, { method, ...(method !== "DELETE" && { body: { name: category.name, image: category.image } }) });
    dialog.close();
    await refresh();
    toast(message);
  };
  const save = () => (category.id ? finish("PUT", "Category saved.") : finish("POST", "Category added. Now add a dish to it."));
  const dialog = openDialog(category.id ? "Change category" : "Add a category", h("form", { class: "grid gap-4", onsubmit: once(save) },
    field("Name", { value: category.name, required: true, maxlength: 40, placeholder: "Mocktails", oninput: ({ target }) => { category.name = target.value; } }),
    photoField(category, ""),
    h("button", { class: "btn-main" }, category.id ? "Save category" : "Add category"),
    category.id && !count && h("button", { type: "button", class: "btn", onclick: once(() => finish("DELETE", "Category deleted.")) }, "Delete category")));
}

function dishRow(dish, refresh) {
  return h("li", {}, h("button", { id: `dish-${dish.id}`, class: "flex w-full items-center justify-between gap-4 p-4 text-left", onclick: () => editDish(dish, refresh) },
    dish.image.startsWith("u-") && picture(dish.image, "h-14 w-18 shrink-0 rounded-xl object-cover"),
    h("span", { class: "min-w-0 grow" },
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
  const saveChanges = () => save(Object.fromEntries(["name", "description", "category", "is_veg", "image", "price_paise", "stock", "options", "recommended", "special", "special_paise"]
    .filter((key) => JSON.stringify(dish[key]) !== JSON.stringify(original[key])).map((key) => [key, dish[key]])), "Dish saved.");
  const add = async () => {
    await asStaff("/api/menu", { method: "POST", body: dish });
    dialog.close();
    await refresh();
    toast(`${dish.name} is on the menu.`);
  };
  const { main, text } = dishFields(dish);
  const setSpice = ({ target }) => {
    const others = dish.options.filter((group) => group.group !== "Spice");
    dish.options = target.checked ? [...others, original.options.find((group) => group.group === "Spice") ?? SPICE] : others;
  };
  const dialog = openDialog(dish.name || "Add a dish", h("form", { class: "grid gap-4", onsubmit: once(dish.id ? saveChanges : add) },
    main, photoField(dish, "default"), text,
    field("Portions left", { type: "number", inputmode: "numeric", min: 0, max: 9999, required: true, value: dish.stock, oninput: ({ target }) => { dish.stock = Number(target.value); } }),
    h("label", { class: "flex min-h-11 items-center gap-3 font-semibold" },
      h("input", { type: "checkbox", class: "size-5 accent-brand", checked: dish.options.some((group) => group.group === "Spice"), onchange: setSpice }),
      "Guests can choose Mild, Medium or Hot"),
    h("div", {}, markFields(dish)),
    h("button", { class: "btn-main" }, dish.id ? "Save dish" : "Add dish"),
    dish.id && h("button", { type: "button", class: "btn", onclick: once(() => save({ active: !dish.active }, dish.active ? "Taken off the menu." : "Back on the menu.")) },
      dish.active ? "Take off the menu" : "Put back on the menu")));
}

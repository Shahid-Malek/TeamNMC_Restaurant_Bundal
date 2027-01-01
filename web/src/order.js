// Customer page: opens on the menu after the scan. Also cart, order status, bill, demo payment and games.
import { createBot } from "./bot.js";
import "./bubble.js";
import { cardColours, cardView, miniStamps, walletButton } from "./card.js";
import { isPolite, starfall, taps } from "./eggs.js";
import { api, details, draw, findLocation, h, modeButton, money, once, openDialog, picture, poll, svg, toast, transition } from "./lib.js";
import { offerStrip, openOffers, welcome } from "./order-offers.js";
import { dishPrice, less, percentOff, priceTag } from "./prices.js";

const HERE = "rb_here"; // the table and tab this phone was on, so that a window closed by accident opens where it was
const STAY = 6 * 60 * 60 * 1000; // milliseconds; after that a guest has surely left
const kept = JSON.parse(localStorage.getItem(HERE) ?? "null");
const here = kept && Date.now() - kept.at < STAY ? kept : null;
const link = new URLSearchParams(location.search);
const tableId = link.get("t") ?? here?.t;
let wantsToPay = link.has("pay"); // from the code that a friend shows on the bill
if (wantsToPay) history.replaceState(null, "", `?t=${tableId}`); // so that a reload does not open the payment again
const cartKey = `rb_cart_${tableId}`;
const app = document.getElementById("app");
const TABS = { menu: "Menu", orders: "Orders", bill: "Bill", games: "Games" };
const STEPS = { new: "Sent", cooking: "Cooking", ready: "Ready", served: "Served" };
const LOCATION_HELP = {
  outside: "If you are in the restaurant, turn on precise location or connect to the Wi-Fi, then try again. The staff can also order for you.",
  location_denied: "We use it once, to check that you are in the restaurant. Allow location for this page in your browser settings, then try again. The staff can also order for you.",
  no_location: "We need it once, to check that you are in the restaurant. Please ask the staff to order for you.",
};
const DIETS = { all: "All", veg: "Veg", nonveg: "Non-veg" };
const NO_FILTER = { diet: "all", most: 0, picks: false, words: "" };
const CEILINGS = [10000, 15000, 20000, 30000, 50000]; // paise, for the price filter
const GAMES = [
  ["wheel", "Spin the wheel"],
  ["tictactoe", "Tic-tac-toe"],
  ["snake", "Snake"],
  ["reaction", "Reaction time"],
];

const state = {
  guest: localStorage.getItem("rb_guest"),
  table: null, // GET /api/tables/{id}/public
  me: null, // null until this phone has joined this table; the menu works without it
  menu: [],
  offers: [],
  popular: [], // ids of the most-ordered dishes
  gst: null,
  bot: false, // whether the server can suggest dishes
  filter: NO_FILTER,
  bill: null,
  tab: wantsToPay ? "bill" : here?.t === tableId && here.tab in TABS ? here.tab : "menu",
  categories: [], // in the order of the menu, some with a photo
  cart: JSON.parse(localStorage.getItem(cartKey) ?? "[]"),
};


// Loading and drawing

const asGuest = (path, options) => api(path, { ...options, headers: { "X-Guest": state.guest } });

let refreshes = 0;

async function refresh() {
  const turn = ++refreshes;
  // Ask for everything at once: on mobile data each wait for an answer is half a second.
  const asked = [api(`/api/tables/${tableId}/public`), api("/api/menu"), knownMe()];
  asked.forEach((answer) => answer.catch(() => {})); // the first failure is reported below
  const next = { table: await asked[0] };
  const [menu, known] = await Promise.all(asked.slice(1));
  Object.assign(next, { menu: menu.items, categories: menu.categories, offers: menu.offers, popular: menu.popular, gst: menu.gst, bot: menu.bot });
  // Not part of the state: a clock that runs must not draw the page again and again.
  opensAt = next.table.opens_in === null ? null : Date.now() + next.table.opens_in * 1000;
  next.table.opens_in = opensAt !== null;
  // A new guest can already read the menu while the phone joins the table.
  if (!shown && !known && next.table.open && state.tab === "menu" && turn === refreshes) {
    Object.assign(state, next);
    await transition(show);
  }
  next.me = await loadMe(next.table, known);
  await attachCard(next.me);
  const people = next.me?.people ?? Math.min(next.me?.guests.length ?? 1, 20); // everyone who joined, until somebody picks a number
  next.bill = next.me && await asGuest(`/api/bill?n=${people}`);
  if (turn !== refreshes) return; // a newer refresh has started, so this answer is old
  Object.assign(state, next);
  await (shown ? show() : transition(show)); // the first time it takes the place of the grey blocks
  alertCancelled();
  if (wantsToPay) return payNow();
  if (isOrdering()) welcome(state.offers, specials(), openDish);
}

/** After scanning a friend's payment code: straight to this phone's share, as soon as the bill can be paid. */
function payNow() {
  if (!state.me?.open || state.me.paid.length) wantsToPay = !state.me; // wait only for the location
  else if (state.bill.can_pay) {
    wantsToPay = false;
    openPayment(state.bill, myShare(state.bill));
  }
}

let opensAt = null; // when this table opens by itself, in this phone's time

const countdown = () => {
  const seconds = Math.max(0, Math.ceil((opensAt - Date.now()) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
setInterval(() => document.querySelectorAll("[data-countdown]").forEach((clock) => { clock.textContent = countdown(); }), 500);

/** Tell every phone at the table once when the kitchen cancels an order. */
function alertCancelled() {
  const seen = JSON.parse(localStorage.getItem("rb_cancelled") ?? "[]");
  const key = (order) => `${state.guest}:${order.id}`;
  const news = state.me?.orders.filter((order) => order.status === "cancelled" && !seen.includes(key(order))) ?? [];
  if (!news.length) return;
  localStorage.setItem("rb_cancelled", JSON.stringify([...seen, ...news.map(key)].slice(-50)));
  navigator.vibrate?.([200, 100, 200]);
  for (const order of news) {
    const dialog = openDialog(`Order ${order.id} was cancelled`, h("div", { class: "grid gap-4", role: "alert" },
      h("p", { class: "rounded-card bg-danger-text p-4 text-lg font-bold text-bg wrap-anywhere" }, order.reason),
      h("ul", {}, order.items.map((item) => h("li", { class: "text-lg" }, `${item.qty} × ${item.name}`))),
      h("p", {}, "It is not on your bill. You can choose something else, or ask the staff."),
      h("button", { class: "btn-main", onclick: () => { dialog.close(); goTo("menu"); } }, "Open the menu")));
  }
}

/** The visit this phone already has, if any. */
const knownMe = async () => state.guest && asGuest("/api/me").catch((error) => {
  if (error.code !== "bad_guest") throw error;
});

/** This phone's visit, or null. Joins by itself, unless the phone has to share its location first. */
async function loadMe(table, me) {
  // A paid visit stays on this phone until the guest starts a new one. One without orders makes room by itself.
  if (me?.table === table.table && (me.open || me.orders.some((order) => order.status !== "cancelled"))) return me;
  if (!table.open || table.location_check) return null;
  await join();
  return asGuest("/api/me");
}

/** A phone that already has a loyalty card brings it to every visit. */
async function attachCard(me) {
  const card = localStorage.getItem("rb_card");
  if (!card || me?.loyalty_percent == null || me.card) return;
  me.card = await takeCard().catch((error) => {
    if (error.code === "bad_card") localStorage.removeItem("rb_card");
    return null;
  });
}

/** Join this table, or change this phone's name if it already has. */
async function join(name, place) {
  const body = { device_id: deviceId(), name, ...place };
  const { guest_id } = await api(`/api/tables/${tableId}/join`, { method: "POST", body });
  if (guest_id === state.guest) return;
  if (state.guest && !wantsToPay) state.tab = "menu"; // a new visit starts with the menu
  state.guest = guest_id;
  localStorage.setItem("rb_guest", guest_id);
}

/** A click handler for things only guests in the restaurant may do. Asks for the location once. */
function asDiner(task) {
  return once(async (event) => {
    try {
      if (!state.me) {
        await join(undefined, state.table.location_check ? await findLocation() : {});
        await refresh();
      }
    } catch (error) {
      if (!LOCATION_HELP[error.code]) throw error;
      return openDialog(error.message, h("p", { class: "text-lg" }, LOCATION_HELP[error.code]));
    }
    await task(event);
  });
}

let shown = "";

function show() {
  const now = JSON.stringify(state);
  if (now === shown) return;
  shown = now;
  localStorage.setItem(HERE, JSON.stringify({ t: tableId, tab: state.tab, at: Date.now() }));
  const hasBot = state.bot && isOrdering() && state.tab === "menu"; // then the last dish needs room above the button
  draw(app, header(), h("main", { class: `mx-auto max-w-2xl px-4 pt-4 ${hasBot ? "pb-56" : "pb-40"}` }, view()), footer());
  bot.update(hasBot);
}

function change(changes) {
  Object.assign(state, changes);
  const cart = JSON.stringify(state.cart);
  if (cart !== localStorage.getItem(cartKey)) localStorage.setItem(`${cartKey}_key`, crypto.getRandomValues(new Uint32Array(3)).join("-"));
  localStorage.setItem(cartKey, cart);
  show();
}

function goTo(tab) {
  transition(() => {
    change({ tab });
    scrollTo({ top: 0, behavior: "instant" });
  });
}

const isOrdering = () => (state.me ?? state.table).open;

function view() {
  if (!isOrdering()) return state.me ? paidView() : closedView();
  const { tab } = state;
  return [
    tab !== "menu" && h("h2", { class: "title mt-2 mb-5 text-4xl" }, TABS[tab]),
    { menu: menuView, orders: ordersView, bill: billView, games: gamesView }[tab](),
  ];
}

function header() {
  const { restaurant, table, wifi } = state.table;
  const onHero = isOrdering() && state.tab === "menu";
  const quiet = "btn px-3 max-[22rem]:px-2.5";
  return h("header", { class: "top-bar sticky top-0 z-10 border-b border-line bg-page" },
    h("div", { class: "mx-auto flex h-17 max-w-2xl items-center justify-between gap-2 px-4" },
      h("div", { class: "min-w-0" },
        h("h1", { class: `font-display text-2xl leading-tight max-[22rem]:text-xl ${onHero ? "before-hero" : ""}` }, table),
        // The menu opens with the name in large, so here it appears once that has scrolled away.
        h("p", { class: `truncate text-sm text-muted ${onHero ? "after-hero" : ""}` }, restaurant)),
      h("div", { class: "flex shrink-0 gap-2 max-[22rem]:gap-1.5" },
        isOrdering() && h("button", { id: "call", class: quiet, onclick: asDiner(callWaiter) }, "Call waiter"),
        wifi && h("button", { id: "wifi", class: quiet, onclick: () => showWifi(wifi) }, "Wi-Fi"),
        modeButton()))); // the last one, so that it is in the same spot on every tab
}

let lastCount = 0; // so that the cart button moves only when something was added

function footer() {
  if (!isOrdering()) return null;
  const count = portions();
  const news = count > lastCount && (lastCount ? "bump" : "arrive");
  lastCount = count;
  return h("div", { class: "bottom-bar fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]" },
    count > 0 && h("div", { class: "mx-auto max-w-2xl px-4 pt-3" },
      h("button", { id: "cart", class: `btn-main flex w-full items-center justify-between ${news || ""}`, onclick: openCart },
        h("span", {}, `View cart (${count})`), h("span", {}, money(cartTotal())))),
    h("nav", { id: "tabs", class: "bubbles mx-auto grid max-w-2xl grid-cols-4 p-2", "aria-label": "Sections" },
      Object.entries(TABS).map(([tab, label]) => h("button", {
        id: `tab-${tab}`, "aria-current": tab === state.tab && "page", onclick: () => goTo(tab),
      }, label))));
}

async function callWaiter() {
  await asGuest("/api/call", { method: "POST" });
  toast("The staff can see your call.");
}

function showWifi(wifi) {
  const row = (label, value) => h("div", { class: "mb-4" },
    h("p", { class: "text-sm text-muted" }, label),
    h("p", { class: "text-xl font-bold wrap-anywhere select-all" }, value));
  const copyPassword = () => {
    copyText(wifi.password, dialog);
    toast("Password copied.");
  };
  const dialog = openDialog("Guest Wi-Fi", h("div", {},
    row("Network", wifi.name),
    wifi.password ? row("Password", wifi.password) : h("p", {}, "No password needed."),
    wifi.password && h("button", { class: "btn-main w-full", onclick: copyPassword }, "Copy password")));
}

/** navigator.clipboard is missing on plain http links, so use the older way that works on both. */
function copyText(text, parent) {
  const box = h("textarea", { class: "fixed opacity-0", readonly: true }, text);
  parent.append(box);
  box.select();
  document.execCommand("copy");
  box.remove();
}

function closedView() {
  if (state.table.opens_in) {
    return h("section", { class: "ticket mt-6 grid gap-2 text-center" },
      h("h2", { class: "title" }, "This table is being made ready"),
      h("p", { class: "text-7xl font-extrabold tabular-nums text-brand", role: "timer", "data-countdown": true }, countdown()),
      h("p", {}, "The menu opens here by itself. Please keep this page open."));
  }
  return h("section", { class: "ticket mt-6" },
    h("h2", { class: "title" }, "This table is not open yet"),
    h("p", { class: "mt-2" }, "Ask the staff to open it. The menu will appear here by itself."));
}

/** Orders and the bill belong to the table, so they wait until the phone has joined it. */
function confirmView() {
  return h("section", { class: "ticket mt-6 grid gap-4" },
    h("h2", { class: "title" }, "Are you at this table?"),
    h("p", {}, "Share your location once to see the table's orders and bill."),
    h("button", { id: "confirm", class: "btn-main", onclick: asDiner(() => {}) }, "Share location"));
}

function deviceId() {
  let id = localStorage.getItem("rb_device");
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("-");
    localStorage.setItem("rb_device", id);
  }
  return id;
}

// Menu and dish options

const specials = () => state.menu.filter((dish) => dish.special);
const reward = () => state.me?.reward_percent ?? 0;
/** What decides whether an offer's smallest bill is reached: ordered so far plus this cart, before discounts. */
const spent = () => (state.bill?.subtotal_paise ?? 0) + cartFull();
const discount = (dish) => percentOff(dish, state.offers, reward(), spent());
const priceNow = (dish) => less(dishPrice(dish), discount(dish));
const isPick = (dish) => dish.recommended || state.popular.includes(dish.id);

const norm = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); // "Jalapeño" is found with "jalapeno"

/** The dishes to show, by section. A search looks through the whole menu, whatever the filters say. */
function menuSections() {
  const { diet, most, picks, words } = state.filter;
  const wanted = norm(words).split(/\s+/).filter(Boolean);
  const found = state.menu.filter((dish) => (wanted.length
    ? wanted.every((word) => norm(`${dish.name} ${dish.category} ${dish.description}`).includes(word))
    : (diet === "all" || dish.is_veg === (diet === "veg")) && (!most || priceNow(dish) <= most) && (!picks || isPick(dish))));
  const today = found.filter((dish) => dish.special);
  const rest = found.filter((dish) => !dish.special);
  return [["Today's special", today], ...state.categories.map(({ name, image }) => [name, rest.filter((dish) => dish.category === name), image])]
    .filter(([, dishes]) => dishes.length);
}

function menuView() {
  const sections = menuSections();
  return [
    hero(),
    h("div", { class: "rail" }, search, sections.length > 1 && sectionNav(sections.map(([title]) => title))),
    h("div", { class: "browse" }, offerStrip(state, reward(), spent(), () => openOffers(state.offers, specials(), openDish), openCard), filters()),
    h("div", { id: "results" }, results(sections)),
  ];
}

function results(sections) {
  const words = state.filter.words.trim();
  const all = () => { closeSearch(); change({ filter: NO_FILTER }); };
  const count = sections.reduce((sum, [, dishes]) => sum + dishes.length, 0);
  search.querySelector("output").textContent = words ? `${count} found` : "";
  if (!count) {
    return [h("div", { class: "card grid gap-4 p-4" },
      h("p", { class: "text-lg font-bold wrap-anywhere" }, words ? `No dish matches “${words}”` : "No dish matches these filters"),
      h("button", { id: "clear", class: "btn-main", onclick: all }, "Show the whole menu"))];
  }
  return sections.map(([title, dishes, image], n) => {
    const isToday = title === "Today's special";
    return h("section", { id: `section-${n}`, class: `mb-10 ${isToday ? "rounded-card border border-accent px-4 pt-5 pb-1" : ""}` },
      !words && picture(image, "mb-4 h-40 w-full rounded-card object-cover", null, 800),
      h("h2", { class: "title mb-1" }, title),
      h("ul", { class: `divide-y ${isToday ? "divide-accent/40" : "divide-line"}` }, dishes.map(dishRow)));
  });
}

// Search: a round button that grows into a text box, over the names of the sections. Made once, so that a new drawing keeps what is being typed.

const search = h("form", { class: "search", role: "search", onsubmit: (event) => { event.preventDefault(); wordBox().blur(); }, // puts the keyboard away
  onkeydown: ({ key }) => { if (key === "Escape") endSearch(); } },
h("button", { type: "button", id: "search", "aria-label": "Search the menu", "aria-expanded": "false", onclick: openSearch },
  svg("svg", { viewBox: "0 0 24 24", class: "size-6 fill-none stroke-current stroke-[2.5]", "stroke-linecap": "round", "aria-hidden": "true" },
    svg("circle", { cx: 10.5, cy: 10.5, r: 6.5 }), svg("path", { d: "M15.5 15.5 21 21" }))),
h("input", { id: "words", type: "search", "aria-label": "Search the menu", placeholder: "Dish or ingredient", autocomplete: "off", enterkeyhint: "search", maxlength: 60, oninput: find }),
h("output", { for: "words" }),
h("button", { type: "button", "aria-label": "Close the search", onclick: endSearch },
  svg("svg", { viewBox: "0 0 24 24", class: "size-6 fill-none stroke-current stroke-[2.5]", "stroke-linecap": "round", "aria-hidden": "true" }, svg("path", { d: "M6 6 18 18M18 6 6 18" }))));
const wordBox = () => search.querySelector("input");

function openSearch() {
  search.dataset.open = "";
  search.firstChild.setAttribute("aria-expanded", "true");
  wordBox().focus({ preventScroll: true }); // in the same tap, or an iPhone does not open its keyboard
  toResults("smooth");
}

/** Only the dishes are drawn again, so that the text box is left alone while somebody types. */
function find() {
  state.filter = { ...state.filter, words: wordBox().value };
  draw(document.getElementById("results"), results(menuSections()));
  shown = JSON.stringify(state);
  toResults("instant");
}

/** The top of the dishes, right under the search. */
const toResults = (behavior) => scrollTo({ top: document.querySelector(".hero").offsetHeight + 20, behavior });

function closeSearch() {
  wordBox().value = "";
  delete search.dataset.open;
  search.firstChild.setAttribute("aria-expanded", "false");
}

function endSearch() {
  closeSearch();
  change({ filter: { ...state.filter, words: "" } });
  search.firstChild.focus({ preventScroll: true });
}

function hero() {
  const name = /^Guest \d+$/.test(state.me?.name ?? "Guest 1") ? "" : `${state.me.name}, `;
  const ask = `${name}what would you like today?`;
  return h("section", { class: "hero" },
    h("div", { class: "jali hero-door" }), h("div", { class: "jali hero-door" }),
    h("div", { class: "hero-name" },
      h("p", { class: "font-display text-5xl leading-none text-balance", onclick: knock }, state.table.restaurant),
      h("p", { class: "text-muted wrap-anywhere" }, ask[0].toUpperCase() + ask.slice(1))));
}

const knock = taps(7, () => { // an easter egg
  starfall();
  toast("You knocked seven times. The stars came down to say hello.");
});

function sectionNav(titles) {
  requestAnimationFrame(followScroll);
  return h("nav", { id: "sections", class: "bubbles rail-nav", "aria-label": "Menu sections" },
    titles.map((title, n) => h("a", { href: `#section-${n}`, onclick: (event) => {
      event.preventDefault(); // or the back button would go through every section
      document.getElementById(`section-${n}`).scrollIntoView();
    } }, title)));
}

/** Mark the section that is being read, and keep its link in view. */
function followScroll() {
  const nav = document.getElementById("sections");
  if (!nav) return;
  const links = [...nav.querySelectorAll("a")];
  const reading = links.findLast((link) => document.querySelector(link.hash)?.getBoundingClientRect().top < 200) ?? links[0];
  if (reading.hasAttribute("aria-current")) return;
  links.forEach((link) => link.removeAttribute("aria-current"));
  reading.setAttribute("aria-current", "true");
  nav.scrollTo({ left: reading.offsetLeft - (nav.clientWidth - reading.offsetWidth) / 2 });
}
addEventListener("scroll", followScroll, { passive: true });

function filters() {
  const { filter } = state;
  const set = (changes) => change({ filter: { ...filter, ...changes } });
  const prices = state.menu.map(priceNow);
  const useful = CEILINGS.filter((paise) => paise === filter.most || (paise >= Math.min(...prices) && paise < Math.max(...prices)));
  const paise = { 0: "Any price", ...Object.fromEntries(useful.map((most) => [most, `Up to ₹${most / 100}`])) };
  return h("div", { class: "mb-6 flex flex-wrap gap-2" },
    h("div", { id: "diets", class: "bubbles switch grow", role: "group", "aria-label": "Veg or non-veg" }, Object.entries(DIETS).map(([diet, label]) =>
      h("button", { id: `diet-${diet}`, class: "flex items-center justify-center gap-2 px-3", "aria-pressed": String(diet === filter.diet), onclick: () => set({ diet }) },
        diet !== "all" && h("span", { class: `${diet} rounded-[2px] bg-bg`, "aria-hidden": "true" }), label))),
    useful.length > 0 && h("div", { id: "prices", class: "bubbles switch switch-line w-full", role: "group", "aria-label": "Price" }, Object.entries(paise).map(([most, label]) =>
      h("button", { id: `most-${most}`, "aria-pressed": String(Number(most) === filter.most), onclick: () => set({ most: Number(most) }) }, label))),
    state.menu.some(isPick) && h("button", { id: "picks", class: `${filter.picks ? "btn-main" : "btn"} min-h-12 grow`, "aria-pressed": String(filter.picks), onclick: () => set({ picks: !filter.picks }) }, "Recommended"));
}

function badges(dish) {
  const percent = discount(dish);
  const badge = (text, style) => h("span", { class: `rounded-full px-2.5 py-0.5 text-sm font-bold ${style}` }, text);
  const all = [
    percent > 0 && badge(`${percent}% off`, "bg-accent text-on-accent"),
    dish.recommended && badge("Recommended", "border border-brand text-brand"),
    state.popular.includes(dish.id) && badge("Popular", "bg-highlight text-ink"),
  ].filter(Boolean);
  return all.length > 0 && h("span", { class: "flex flex-wrap gap-1.5" }, all);
}

function dishRow(dish) {
  const soldOut = dish.stock === 0;
  return h("li", { class: "rise" }, h("button", {
    id: `dish-${dish.id}`, disabled: soldOut, onclick: () => openDish(dish),
    class: `dish ${soldOut ? "opacity-60" : ""}`,
  },
  h("span", { class: "dish-words grid min-w-0 grow gap-1.5" },
    h("span", { class: "flex items-baseline justify-between gap-4 text-xl leading-tight font-semibold" },
      h("span", { class: "flex min-w-0 items-center gap-2.5" }, vegMark(dish), dish.name),
      h("span", { class: "shrink-0 text-lg" }, priceTag(priceNow(dish), dish.price_paise))),
    badges(dish),
    dish.description && h("span", { class: "text-muted" }, dish.description),
    soldOut && h("span", { class: "font-bold text-danger-text" }, "Sold out"),
    !soldOut && dish.stock <= 5 && h("span", { class: "font-bold text-danger-text" }, `Only ${dish.stock} left`)),
  photo(dish, soldOut)));
}

function vegMark(dish) {
  if (dish.is_veg === null) return null;
  return h("span", { class: dish.is_veg ? "veg" : "nonveg", role: "img", "aria-label": dish.is_veg ? "Veg" : "Non-veg" });
}

/** The photo with a plus on it, or only the plus. */
function photo(dish, soldOut) {
  const plus = !soldOut && h("span", { class: "dish-add", "aria-hidden": "true" }, h("span", {}, "Add"));
  const image = picture(dish.image, "", () => box.replaceWith(plus || ""));
  const box = image && h("span", { class: "dish-photo" }, image, plus);
  return box ?? plus;
}

const inCart = (dish) => state.cart.filter((line) => line.dish === dish.id).reduce((sum, line) => sum + line.qty, 0);

function openDish(dish, wanted = 1) {
  const most = Math.min(20, dish.stock - inCart(dish));
  if (most < 1) return toast(`Your cart already has every ${dish.name} we have left.`);
  let qty = Math.min(wanted, most);
  const add = h("button", { class: "btn-main grow px-2" });
  const update = () => {
    const portion = portionPrice(dish, readChoices(form, dish));
    add.textContent = `Add, ${money(qty * less(portion, discount(dish)))}`;
  };
  const setQty = (value) => { qty = value; update(); };
  const form = h("form", { class: "grid gap-5", onchange: update, onsubmit: (event) => {
    event.preventDefault();
    addToCart({ dish: dish.id, qty, choices: readChoices(form, dish), note: form.elements.note.value.trim() });
    dialog.close();
  } },
  picture(dish.image, "h-52 w-full rounded-card object-cover", null, 800),
  dish.description && h("p", { class: "text-muted" }, dish.description),
  discount(dish) > 0 && h("p", { class: "rounded-card bg-highlight p-3 font-semibold" }, `${discount(dish)}% off is already in the price below.`),
  dish.options.map(optionGroup),
  h("label", { class: "grid gap-1 font-semibold" }, "Note for the kitchen (optional)",
    h("input", { name: "note", class: "field", maxlength: 100, placeholder: "No onion", autocomplete: "off" })),
  h("div", { class: "sticky -bottom-5 -mx-5 -mb-5 flex items-center gap-3 border-t border-line bg-bg px-5 py-3" },
    stepper(qty, 1, most, setQty), add));
  update();
  const dialog = openDialog(dish.name, form);
}

function optionGroup(group, index) {
  const row = (name, extra, props) => h("label", { class: "flex min-h-11 items-center gap-3" },
    h("input", { type: group.multi ? "checkbox" : "radio", name: `group-${index}`, value: name, class: "size-5 accent-brand", ...props }),
    h("span", { class: "grow" }, name || "No preference"),
    extra > 0 && h("span", { class: "text-muted" }, `+ ${money(extra)}`));
  return h("fieldset", {},
    h("legend", { class: "font-bold" }, group.group, group.required && h("span", { class: "font-normal text-brand" }, " (choose one)")),
    !group.required && !group.multi && row("", 0, { checked: true }),
    group.choices.map((choice) => row(choice.name, choice.extra_paise, { required: group.required && !group.multi })));
}

function readChoices(form, dish) {
  const data = new FormData(form);
  return dish.options.flatMap((group, index) =>
    data.getAll(`group-${index}`).filter(Boolean).map((choice) => ({ group: group.group, choice })));
}

/** Only for display: the server works out the real price. */
function portionPrice(dish, choices) {
  const extra = ({ group, choice }) =>
    dish.options.find((g) => g.group === group)?.choices.find((c) => c.name === choice)?.extra_paise ?? 0;
  return choices.reduce((sum, choice) => sum + extra(choice), dishPrice(dish));
}

/** priceNow with the cheapest of the choices that the guest has to make. */
const priceFrom = (dish) => less(dish.options.filter((group) => group.required).reduce(
  (sum, group) => sum + Math.min(...group.choices.map((choice) => choice.extra_paise)), dishPrice(dish)), discount(dish));

function stepper(value, least, most, onchange) {
  const number = h("output", { class: "min-w-8 text-center text-lg font-bold tabular-nums" });
  const button = (label, sign, step) =>
    h("button", { type: "button", class: "btn w-11 px-0 text-xl", "aria-label": label, onclick: () => set(value + step) }, sign);
  const less = button("One less", "−", -1);
  const more = button("One more", "+", 1);
  const paint = () => {
    number.textContent = value;
    less.disabled = value <= least;
    more.disabled = value >= most;
  };
  const set = (next) => { value = next; paint(); onchange(value); };
  paint();
  return h("div", { class: "flex items-center gap-2" }, less, number, more);
}

// Cart

const findDish = (line) => state.menu.find((dish) => dish.id === line.dish);
const lineFull = (line) => (findDish(line) ? line.qty * portionPrice(findDish(line), line.choices) : 0);
const linePrice = (line) => {
  const dish = findDish(line);
  return dish ? line.qty * less(portionPrice(dish, line.choices), discount(dish)) : 0;
};
const cartFull = () => state.cart.reduce((sum, line) => sum + lineFull(line), 0);
const cartTotal = () => state.cart.reduce((sum, line) => sum + linePrice(line), 0);
const portions = () => state.cart.reduce((sum, line) => sum + line.qty, 0);

function addToCart(line) {
  const kind = ({ dish, choices, note }) => JSON.stringify([dish, choices, note]);
  const same = state.cart.find((other) => kind(other) === kind(line) && other.qty + line.qty <= 20);
  if (same) same.qty += line.qty;
  else state.cart.push(line);
  change({});
  bot.cheer();
}

function openCart() {
  const content = h("div", {});
  const known = state.me?.name ?? "";
  const name = h("input", { class: "field", maxlength: 40, autocomplete: "given-name", value: /^Guest \d+$/.test(known) ? "" : known });
  const dialog = openDialog("Your cart", h("div", {}, content,
    h("label", { class: "mt-4 grid gap-1 font-semibold" }, "Your name (optional)", name),
    !state.me && h("p", { class: "mt-3 text-muted" }, "Your phone will ask for your location once, to check that you are in the restaurant.")));
  const paint = () => {
    if (!state.cart.length) return dialog.close();
    draw(content,
      h("ul", { class: "divide-y divide-line" }, state.cart.map((line) => cartRow(line, paint))),
      h("div", { class: "border-t border-ink py-4" },
        cartFull() > cartTotal() && h("p", { class: "flex justify-between text-ok" },
          h("span", {}, "You save"), h("span", { class: "tabular-nums" }, money(cartFull() - cartTotal()))),
        h("p", { class: "flex justify-between text-lg font-bold" },
          h("span", {}, "Total"), h("span", { class: "tabular-nums" }, money(cartTotal()))),
        state.gst?.mode === "added" && h("p", { class: "text-sm text-muted" }, `${state.gst.percent}% GST is added on the bill.`)),
      h("button", { class: "btn-main w-full", onclick: asDiner(() => sendOrder(dialog, paint, name.value.trim())) }, "Send to kitchen"));
  };
  paint();
}

function cartRow(line, paint) {
  const dish = findDish(line);
  const setQty = (qty) => {
    line.qty = qty;
    if (!qty) state.cart.splice(state.cart.indexOf(line), 1);
    change({});
    paint();
  };
  const spare = dish ? dish.stock - inCart(dish) : 0;
  return h("li", { class: "flex items-start justify-between gap-3 py-3" },
    h("div", { class: "min-w-0" },
      h("p", { class: "text-lg font-semibold" }, dish?.name ?? "No longer on the menu"),
      details({ note: line.note, choices: line.choices.map((c) => c.choice) }),
      spare < 0 && h("p", { class: "font-bold text-danger-text" }, dish.stock ? `Only ${dish.stock} left` : "Sold out"),
      priceTag(linePrice(line), lineFull(line))),
    stepper(line.qty, 0, Math.min(20, line.qty + spare), setQty));
}

async function sendOrder(dialog, repaint, name, confirmed = false) {
  // The server cooks a cart with the same key only once, even if the answer got lost and the guest taps again.
  const items = state.cart.map(({ dish, qty, choices, note }) => ({ menu_item_id: dish, qty, choices, note }));
  try {
    if (name && name !== state.me?.name) await join(name);
    await asGuest("/api/orders", { method: "POST", body: { items, confirmed, key: localStorage.getItem(`${cartKey}_key`) } });
  } catch (error) {
    if (error.code === "confirm_big") return confirmBig(error.message, () => sendOrder(dialog, repaint, name, true));
    refresh().then(repaint, () => {}); // stock or the table has changed
    throw error;
  }
  if (items.some((item) => isPolite(item.note))) toast("The kitchen read your note and says: with pleasure."); // an easter egg
  state.cart = [];
  dialog.close();
  goTo("orders");
  await refresh();
}

/** The second look at a big order. After this the staff have to accept it too. */
function confirmBig(message, send) {
  const dialog = openDialog("Is this right?", h("div", { class: "grid gap-4" },
    h("p", { class: "text-lg font-semibold" }, message),
    h("ul", { class: "divide-y divide-line border-y border-line" }, state.cart.map((line) => h("li", { class: "flex justify-between gap-4 py-2 text-lg" },
      h("span", {}, findDish(line)?.name ?? "No longer on the menu"), h("b", { class: "tabular-nums" }, `× ${line.qty}`)))),
    h("p", {}, "The staff accept big orders before cooking starts."),
    h("button", { id: "confirm-big", class: "btn-main", onclick: once(async () => { await send(); dialog.close(); }) }, `Yes, send ${portions()} portions`),
    h("button", { class: "btn", onclick: () => dialog.close() }, "Go back and change it")));
}

// Orders

function ordersView() {
  if (!state.me) return confirmView();
  if (!state.me.orders.length) return empty("Nothing ordered yet", "Open the menu", "menu");
  return [...state.me.orders].reverse().map((order) => h("article", { class: "ticket" },
    h("p", { class: "flex justify-between border-b border-dashed border-muted pb-2 text-muted" },
      h("span", {}, `Order ${order.id}`), h("span", {}, `By ${order.by}`)),
    h("ul", { class: "grid gap-2 py-3" }, order.items.map((item) => h("li", {},
      h("p", { class: "text-lg" }, `${item.qty} × ${item.name}`), details(item)))),
    orderState(order)));
}

const reachedBefore = new Map(); // the last known status of each order, so that a step fills only when it is reached

function orderState({ id, status, reason }) {
  if (status === "waiting") return h("p", { class: "rounded-card bg-highlight p-3 font-semibold" }, "Big order. Waiting for the staff to accept it.");
  if (status === "cancelled") return h("p", { class: "font-bold text-danger-text wrap-anywhere" }, `Cancelled: ${reason}. Not on your bill.`);
  const news = reachedBefore.get(id) !== status;
  reachedBefore.set(id, status);
  return progress(status, news);
}

function progress(status, news) {
  const reached = Object.keys(STEPS).indexOf(status);
  return h("ol", { class: `grid grid-cols-4 gap-1 text-sm tone-${status}` }, Object.values(STEPS).map((label, step) => h("li", {
    class: step > reached ? "text-muted" : step === reached ? "font-bold" : "", "aria-current": step === reached && "step",
  }, h("span", { class: `mb-1.5 block h-1 rounded-full ${step <= reached ? "bg-(--tone)" : "bg-line"} ${step === reached && status !== "served" ? "busy" : ""} ${step === reached && news ? "fill" : ""}` }), label)));
}

function empty(message, label, tab) {
  return h("div", { class: "ticket mt-6 grid gap-4" },
    h("p", { class: "title" }, message),
    h("button", { class: "btn-main", onclick: () => goTo(tab) }, label));
}

// Bill and demo payment

function billView() {
  const { bill } = state;
  if (!bill) return confirmView();
  if (!bill.items.length) return empty("Your bill is empty", "Open the menu", "menu");
  return [billTicket(bill), cardPanel(), splitPanel(bill)];
}

function billTicket(bill) {
  const { gst } = bill;
  const row = (label, paise, style = "") => h("p", { class: `flex justify-between ${style}` },
    h("span", {}, label), h("span", { class: "tabular-nums" }, money(paise)));
  return h("article", { class: "ticket" },
    h("ul", { class: "grid gap-2 border-b border-dashed border-muted pb-3" }, bill.items.map((item) => h("li", {},
      row(`${item.qty} × ${item.name}`, item.amount_paise),
      item.choices.length > 0 && h("p", { class: "text-muted" }, item.choices.join(", "))))),
    h("div", { class: "grid gap-1 pt-3" },
      (bill.discount_paise > 0 || gst.mode === "added") && row("Subtotal", bill.subtotal_paise),
      bill.discounts.map((discount) => row(discount.name, -discount.amount_paise, "text-ok")),
      gst.mode === "added" && ["CGST", "SGST"].map((half) => row(`${half} ${gst.percent / 2}%`, gst.amount_paise / 2)),
      row("Total", bill.total_paise, "text-2xl font-extrabold"),
      gst.mode !== "added" && h("p", { class: "text-sm text-muted" },
        gst.mode === "included" ? `Includes ${money(gst.amount_paise)} GST (${gst.percent}%).` : "Prices include tax.")));
}

function splitPanel(bill) {
  const next = myShare(bill), { paid, number } = state.me;
  const unpaid = bill.shares.filter((share) => !share.paid).length;
  const setPeople = (n) => asGuest("/api/split", { method: "POST", body: { n } }).then(refresh).catch((error) => toast(error.message));
  const pay = (style, text) => h("button", { id: "pay", class: `${style} w-full`, onclick: () => openPayment(bill, next) }, text);
  return h("section", { class: "card p-4" },
    h("div", { class: "flex items-center justify-between gap-4" },
      h("h2", { class: "font-bold" }, bill.locked ? `Split ${bill.n} ways` : "Split between"),
      !bill.locked && stepper(bill.n, 1, 20, setPeople)),
    h("ul", { class: "my-3 divide-y divide-line" }, bill.shares.map((share) => h("li", { class: "flex justify-between py-2" },
      h("span", {}, `Share ${share.no}`, (paid.includes(share.no) || (!paid.length && share === next && bill.n > 1)) && " (yours)", share.paid && h("b", { class: "text-ok" }, " Paid")),
      h("span", { class: "tabular-nums" }, money(share.amount_paise))))),
    !bill.can_pay ? h("p", { class: "font-semibold" }, "You can pay once every order has been served.")
      : !paid.length ? pay("btn-main", `Pay ${money(next.amount_paise)}`)
        : h("div", { class: "grid gap-3" },
          h("p", { class: "font-semibold", role: "status" }, `You have paid. Waiting for ${unpaid} more ${unpaid === 1 ? "share" : "shares"}.`),
          pay("btn", `Also pay share ${next.no}, ${money(next.amount_paise)}`)),
    bill.n > 1 && h("button", { id: "invite", class: "btn mt-3 w-full", onclick: inviteToPay }, "Let the others pay on their phones"),
    bill.can_pay && !bill.locked && h("p", { class: "mt-3 text-sm text-muted" },
      "The first payment fixes the split. After that, nobody can order more."));
}

/** Everybody gets another share, so that phones that pay at the same moment do not get in each other's way. */
function myShare(bill) {
  const unpaid = bill.shares.filter((share) => !share.paid);
  return unpaid.find((share) => share.no === state.me.number) ?? unpaid[0];
}

function inviteToPay() {
  openDialog("Pay on your own phone", h("div", { class: "grid justify-items-center gap-4 text-center" },
    h("img", { src: `/api/tables/${tableId}/qr.png?pay=1`, alt: `Payment code for ${state.table.table}`, class: "aspect-square w-full max-w-72 rounded-card" }),
    h("p", { class: "text-lg" }, "Each person scans this with their phone camera. The bill opens there with their share, ready to pay."),
    h("p", { class: "text-muted" }, `${state.table.table}, split ${state.bill.n} ways`)));
}

function openPayment(bill, share) {
  const content = h("div", { class: "grid gap-4" });
  const dialog = openDialog("Pay your share", content);
  const loyalty = state.me.loyalty_percent != null, before = state.me.card?.stamps;
  const pay = async (method) => {
    // Lock both buttons: a second request would pay a second share.
    content.querySelectorAll("button").forEach((button) => { button.disabled = true; });
    try {
      const after = await asGuest("/api/pay", { method: "POST", body: { n: bill.n, method, amount_paise: share.amount_paise, share_no: share.no } });
      const left = after.shares.filter((s) => !s.paid).length;
      dialog.querySelector("h2").textContent = "Paid";
      draw(content,
        left > 0 && h("p", { class: "font-semibold" }, `${left} more ${left === 1 ? "share" : "shares"} to pay at this table.`),
        h("p", { class: "text-lg" }, `${money(share.amount_paise)} is marked as paid. Demo payment, no money moves.`),
        reviewButton());
      // The card waits until this sheet is closed, so that no reward is shown next to the review button.
      if (loyalty) dialog.addEventListener("close", () => openCard(before));
    } catch (error) {
      if (["bill_changed", "share_paid"].includes(error.code)) dialog.close();
      toast(error.message);
      content.querySelectorAll("button").forEach((button) => { button.disabled = false; });
    }
    refresh().catch(() => {});
  };
  draw(content,
    h("p", { class: "rounded-card bg-accent p-3 text-center font-bold text-on-accent" }, "Demo payment, no money moves"),
    h("p", { class: "text-center text-4xl font-extrabold tabular-nums" }, money(share.amount_paise)),
    h("p", { class: "text-center text-muted" }, `Share ${share.no} of ${bill.n}`),
    h("button", { class: "btn-main", onclick: () => pay("upi_demo") }, "Pay by UPI (demo)"),
    h("button", { class: "btn", onclick: () => pay("cash") }, "Pay in cash (demo)"));
}

const reviewButton = () =>
  h("button", { class: "btn-main w-full", onclick: () => openFrame("Review us on Google", "/review.html") }, "Write a Google review");

/** After the last share. The bill stays folded, so no discount is shown next to the review button. */
function paidView() {
  return [
    h("section", { class: "ticket mt-6 grid gap-4" },
      h("h2", { class: "title" }, "All paid. Thank you."), reviewButton(),
      state.table.opens_in && h("p", { class: "text-muted" }, "The table opens for the next guests in ",
        h("b", { class: "tabular-nums text-ink", role: "timer", "data-countdown": true }, countdown()), ".")),
    h("details", { id: "paid-bill" },
      h("summary", { class: "min-h-11 py-3 font-semibold" }, "Show the paid bill"), billTicket(state.bill), cardPanel()),
    state.table.open && h("button", { id: "again", class: "btn mt-6 w-full", onclick: once(orderAgain) }, "Start a new order"),
  ];
}

/** Forget the paid visit, then start like a new scan. */
async function orderAgain() {
  localStorage.removeItem("rb_guest");
  change({ guest: null, me: null, tab: "menu", cart: [] });
  await refresh();
}

// Loyalty card

async function takeCard() {
  const card = await asGuest("/api/card", { method: "POST", body: { card: localStorage.getItem("rb_card") } });
  localStorage.setItem("rb_card", card.id);
  return card;
}

/** One line on the bill that opens the card. */
function cardPanel() {
  const { loyalty_percent: percent, loyalty: look, card } = state.me;
  if (percent == null) return null;
  return h("button", { id: "card", class: "card-line", style: cardColours(look), onclick: once(() => openCard()) },
    h("span", { class: "grid text-left" },
      h("span", { class: "font-display text-xl" }, look.title),
      h("span", {}, !card ? `${percent}% off after ${look.needed} visits` : card.full ? `${percent}% off is ready` : `${card.stamps} of ${card.needed} visits`)),
    miniStamps(look, card?.stamps ?? 0));
}

/** The card, or an invitation to start one. `before` is the number of stamps before paying, so that a new one is pressed in. */
async function openCard(before) {
  const { loyalty_percent: percent, loyalty: look, card: known, restaurant } = state.me;
  const content = h("div", { class: "grid gap-4" });
  const dialog = openDialog(look.title, content);
  const start = async () => {
    const card = await takeCard();
    paint(card, before ?? (known ? card.stamps : 0));
    refresh().catch(() => {});
  };
  const paint = (card, from) => {
    const isOpen = isOrdering() && !state.bill?.locked;
    draw(content, cardView(card, from),
      h("p", { class: "text-center text-lg", role: "status" }, !card.full ? `You get one stamp for every visit you pay for here. ${card.needed} stamps take ${card.percent}% off one bill.`
        : isOpen ? `Your card is full. Take ${card.percent}% off this table's bill, or keep it for another visit.`
          : `Your card is full. Take ${card.percent}% off on your next visit, before anybody pays.`),
      card.full && isOpen && h("button", { class: "btn-main", onclick: () => confirmReward(card, dialog) }, `Use ${card.percent}% off now`),
      walletButton(card));
  };
  if (known) return start().catch((error) => { dialog.close(); toast(error.message); });
  draw(content, cardView({ restaurant, stamps: 0, ...look }),
    h("p", { class: "text-center text-lg" }, `Get one stamp for every visit you pay for here. ${look.needed} stamps take ${percent}% off one bill.`),
    h("button", { class: "btn-main", onclick: once(start) }, "Start my card"),
    h("p", { class: "text-center text-sm text-muted" }, "Free. We do not ask for a phone number or an email."));
}

function confirmReward(card, parent) {
  const use = async () => {
    await asGuest("/api/card/reward", { method: "POST" });
    dialog.close();
    parent.close();
    await refresh();
    goTo("bill");
    toast(`${card.percent}% off is on this table's bill.`);
  };
  const dialog = openDialog(`Use ${card.percent}% off now?`, h("div", { class: "grid gap-3" },
    h("p", { class: "text-lg" }, `This takes ${card.needed} stamps off your card. It cannot be undone.`),
    h("p", { class: "text-muted" }, "Discounts do not add up. Each dish gets the biggest one."),
    h("button", { class: "btn-main", onclick: once(use) }, "Yes, use it"),
    h("button", { class: "btn", onclick: () => dialog.close() }, "Keep my stamps")));
}

// Games and review page (separate files in web/public)

function gamesView() {
  const { me, bill } = state;
  const noSpin = me?.spun || bill?.locked;
  const wheelNote = me?.spun ? "This phone has had its spin." : bill?.locked ? "Closed, because payment has started." : "One spin per phone, for up to 10% off this table's bill.";
  return h("ul", { class: "grid gap-3" }, GAMES.map(([file, name]) => h("li", {}, h("button", {
    id: `game-${file}`, class: "btn w-full p-4 text-left", disabled: file === "wheel" && noSpin,
    onclick: file === "wheel" ? asDiner(openGame(file)) : openGame(file),
  }, h("span", { class: "block font-display text-2xl font-normal" }, name),
  file === "wheel" && h("span", { class: "block font-normal text-muted" }, wheelNote)))),
  me?.reward_percent > 0 && h("li", { class: "rounded-card border-l-4 border-accent bg-highlight p-3 font-semibold" }, `Your table has ${me.reward_percent}% off. The menu shows the lower prices.`));
}

const openGame = (file) => () => openFrame("Games", `/games/${file}.html`, "bg-[#101114] text-on-panel");

function openFrame(title, src, colours = "bg-bg text-ink") {
  const dialog = openDialog(title, h("iframe", { src, title, class: "min-h-0 w-full grow border-0" }),
    `fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none flex-col px-0 pt-3 open:flex [&>div]:px-4 ${colours}`);
  dialog.addEventListener("close", () => refresh().catch(() => {}));
}

// Start

const bot = createBot({ state, asGuest, asDiner, openDish, openCart, addToCart, inCart, priceFrom, vegMark });
if (/^\d+$/.test(tableId ?? "")) poll(refresh);
else draw(app, h("p", { class: "ticket m-4 text-lg font-bold" }, "Scan the QR code on your table to start."));

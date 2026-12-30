// Customer page: opens on the menu after the scan. Also cart, order status, bill, demo payment and games.
import { api, details, draw, findLocation, h, money, once, openDialog, poll, toast } from "./lib.js";

const tableId = new URLSearchParams(location.search).get("t");
const cartKey = `rb_cart_${tableId}`;
const app = document.getElementById("app");
const TABS = { menu: "Menu", orders: "Orders", bill: "Bill", games: "Games" };
const STEPS = { new: "Sent", cooking: "Cooking", ready: "Ready", served: "Served" };
const LOCATION_HELP = {
  outside: "If you are in the restaurant, turn on precise location or connect to the Wi-Fi, then try again. The staff can also order for you.",
  location_denied: "We use it once, to check that you are in the restaurant. Allow location for this page in your browser settings, then try again. The staff can also order for you.",
  no_location: "We need it once, to check that you are in the restaurant. Please ask the staff to order for you.",
};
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
  bill: null,
  tab: "menu",
  people: null, // how many ways to split; null means everyone who joined
  cart: JSON.parse(localStorage.getItem(cartKey) ?? "[]"),
};

// Loading and drawing

const asGuest = (path, options) => api(path, { ...options, headers: { "X-Guest": state.guest } });

let refreshes = 0;

async function refresh() {
  const turn = ++refreshes;
  const next = { table: await api(`/api/tables/${tableId}/public`) };
  next.me = await loadMe(next.table);
  const people = state.people ?? Math.min(next.me?.guests.length ?? 1, 20);
  const [menu, bill] = await Promise.all([api("/api/menu"), next.me && asGuest(`/api/bill?n=${people}`)]);
  Object.assign(next, { menu: menu.items, bill });
  if (turn !== refreshes) return; // a newer refresh has started, so this answer is old
  Object.assign(state, next);
  show();
}

/** This phone's visit, or null. Joins by itself, unless the phone has to share its location first. */
async function loadMe(table) {
  const me = state.guest && await asGuest("/api/me").catch((error) => {
    if (error.code !== "bad_guest") throw error;
  });
  if (me?.table === table.table) return me;
  if (!table.open || table.location_check) return null;
  await join();
  return asGuest("/api/me");
}

/** Join this table, or change this phone's name if it already has. */
async function join(name, place) {
  const body = { device_id: deviceId(), name, ...place };
  const { guest_id } = await api(`/api/tables/${tableId}/join`, { method: "POST", body });
  if (guest_id === state.guest) return;
  Object.assign(state, { guest: guest_id, people: null });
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
  draw(app, header(), h("main", { class: "mx-auto max-w-2xl px-4 pt-4 pb-40" }, view()), footer());
}

function change(changes) {
  Object.assign(state, changes);
  localStorage.setItem(cartKey, JSON.stringify(state.cart));
  show();
}

function goTo(tab) {
  change({ tab });
  scrollTo(0, 0);
}

const isOrdering = () => (state.me ?? state.table).open;

function view() {
  if (!isOrdering()) return state.me ? paidView() : closedView();
  return { menu: menuView, orders: ordersView, bill: billView, games: gamesView }[state.tab]();
}

function header() {
  const { restaurant, table, wifi } = state.table;
  return h("header", { class: "sticky top-0 z-10 bg-brand text-on-brand" },
    h("div", { class: "mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3" },
      h("div", { class: "min-w-0" },
        h("p", { class: "truncate text-sm text-highlight" }, restaurant),
        h("h1", { class: "text-2xl leading-tight font-extrabold" }, table)),
      h("div", { class: "flex shrink-0 gap-2" },
        isOrdering() && h("button", { id: "call", class: "btn px-3", onclick: asDiner(callWaiter) }, "Call waiter"),
        wifi && h("button", { id: "wifi", class: "btn px-3", onclick: () => showWifi(wifi) }, "Wi-Fi"))));
}

function footer() {
  if (!isOrdering()) return null;
  const count = state.cart.reduce((sum, line) => sum + line.qty, 0);
  return h("div", { class: "fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]" },
    count > 0 && h("div", { class: "mx-auto max-w-2xl px-4 pt-3" },
      h("button", { id: "cart", class: "btn-main flex w-full items-center justify-between", onclick: openCart },
        h("span", {}, `View cart (${count})`), h("span", {}, money(cartTotal())))),
    h("nav", { class: "mx-auto grid max-w-2xl grid-cols-4", "aria-label": "Sections" },
      Object.entries(TABS).map(([tab, label]) => h("button", {
        id: `tab-${tab}`,
        class: `min-h-14 border-t-4 font-semibold ${tab === state.tab ? "border-brand text-brand" : "border-transparent text-muted"}`,
        "aria-current": tab === state.tab && "page",
        onclick: () => goTo(tab),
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
  return h("section", { class: "ticket mt-6" },
    h("h2", { class: "text-xl font-bold" }, "This table is not open yet"),
    h("p", { class: "mt-2" }, "Ask the staff to open it. The menu will appear here by itself."));
}

/** Orders and the bill belong to the table, so they wait until the phone has joined it. */
function confirmView() {
  return h("section", { class: "ticket mt-6 grid gap-4" },
    h("h2", { class: "text-xl font-bold" }, "Are you at this table?"),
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

function menuView() {
  const categories = [...new Set(state.menu.map((dish) => dish.category))];
  return categories.map((category) => h("section", { class: "mb-8" },
    h("h2", { class: "mb-2 text-lg font-extrabold" }, category),
    h("ul", { class: "card divide-y divide-line" }, 
      state.menu.filter((dish) => dish.category === category).map(dishRow))));
}

function dishRow(dish) {
  const soldOut = dish.stock === 0;
  return h("li", {}, h("button", {
    id: `dish-${dish.id}`, disabled: soldOut, onclick: () => openDish(dish),
    class: `flex w-full items-start justify-between gap-4 p-4 text-left ${soldOut ? "opacity-60" : ""}`,
  },
  h("span", { class: "grid min-w-0 gap-1" },
    h("span", { class: "flex items-center gap-2 text-lg leading-tight font-bold" }, vegMark(dish), dish.name),
    h("span", { class: "font-semibold" }, money(dish.price_paise)),
    dish.description && h("span", { class: "text-muted" }, dish.description),
    soldOut && h("span", { class: "font-bold text-danger-text" }, "Sold out"),
    !soldOut && dish.stock <= 5 && h("span", { class: "font-bold text-danger-text" }, `Only ${dish.stock} left`)),
  photo(dish)));
}

function vegMark(dish) {
  if (dish.is_veg === null) return null;
  return h("span", { class: dish.is_veg ? "veg" : "nonveg", role: "img", "aria-label": dish.is_veg ? "Veg" : "Non-veg" });
}

function photo(dish) {
  const box = h("span", { class: "w-24 shrink-0 text-center text-[11px] text-muted" },
    h("img", {
      src: `/food/${encodeURIComponent(dish.image)}.jpg`, alt: "", width: 96, height: 80, loading: "lazy",
      class: "h-20 w-24 rounded-card object-cover", onerror: () => box.remove(),
    }), "Sample image");
  return box;
}

const inCart = (dish) => state.cart.filter((line) => line.dish === dish.id).reduce((sum, line) => sum + line.qty, 0);

function openDish(dish) {
  const most = Math.min(20, dish.stock - inCart(dish));
  if (most < 1) return toast(`Your cart already has every ${dish.name} we have left.`);
  let qty = 1;
  const add = h("button", { class: "btn-main grow px-2" });
  const update = () => {
    add.textContent = `Add, ${money(qty * portionPrice(dish, readChoices(form, dish)))}`;
  };
  const setQty = (value) => { qty = value; update(); };
  const form = h("form", { class: "grid gap-5", onchange: update, onsubmit: (event) => {
    event.preventDefault();
    addToCart({ dish: dish.id, qty, choices: readChoices(form, dish), note: form.elements.note.value.trim() });
    dialog.close();
  } },
  dish.description && h("p", { class: "text-muted" }, dish.description),
  dish.options.map(optionGroup),
  h("label", { class: "grid gap-1 font-semibold" }, "Note for the kitchen (optional)",
    h("input", { name: "note", class: "field", maxlength: 100, placeholder: "No onion", autocomplete: "off" })),
  h("div", { class: "sticky -bottom-5 -mx-5 -mb-5 flex items-center gap-3 border-t border-line bg-bg px-5 py-3" },
    stepper(1, 1, most, setQty), add));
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
  return choices.reduce((sum, choice) => sum + extra(choice), dish.price_paise);
}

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
const linePrice = (line) => (findDish(line) ? line.qty * portionPrice(findDish(line), line.choices) : 0);
const cartTotal = () => state.cart.reduce((sum, line) => sum + linePrice(line), 0);

function addToCart(line) {
  const kind = ({ dish, choices, note }) => JSON.stringify([dish, choices, note]);
  const same = state.cart.find((other) => kind(other) === kind(line) && other.qty + line.qty <= 20);
  if (same) same.qty += line.qty;
  else state.cart.push(line);
  change({});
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
      h("p", { class: "flex justify-between border-t border-ink py-4 text-lg font-bold" },
        h("span", {}, "Total"), h("span", {}, money(cartTotal()))),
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
      h("p", { class: "text-muted" }, money(linePrice(line)))),
    stepper(line.qty, 0, Math.min(20, line.qty + spare), setQty));
}

async function sendOrder(dialog, repaint, name) {
  const items = state.cart.map(({ dish, qty, choices, note }) => ({ menu_item_id: dish, qty, choices, note }));
  try {
    if (name && name !== state.me?.name) await join(name);
    await asGuest("/api/orders", { method: "POST", body: { items } });
  } catch (error) {
    refresh().then(repaint, () => {}); // stock or the table has changed
    throw error;
  }
  state.cart = [];
  dialog.close();
  goTo("orders");
  await refresh();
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
    progress(order.status)));
}

function progress(status) {
  const reached = Object.keys(STEPS).indexOf(status);
  return h("ol", { class: "grid grid-cols-4 gap-1 text-sm" }, Object.values(STEPS).map((label, step) => h("li", {
    class: `border-t-4 pt-1 ${step <= reached ? "border-ok" : "border-line text-muted"} ${step === reached ? "font-bold" : ""}`,
    "aria-current": step === reached && "step",
  }, label)));
}

function empty(message, label, tab) {
  return h("div", { class: "ticket mt-6 grid gap-4" },
    h("p", { class: "text-lg font-bold" }, message),
    h("button", { class: "btn-main", onclick: () => goTo(tab) }, label));
}

// Bill and demo payment

function billView() {
  const { bill } = state;
  if (!bill) return confirmView();
  if (!bill.items.length) return empty("Your bill is empty", "Open the menu", "menu");
  return [billTicket(bill), splitPanel(bill)];
}

function billTicket(bill) {
  const row = (label, paise, style = "") => h("p", { class: `flex justify-between ${style}` },
    h("span", {}, label), h("span", { class: "tabular-nums" }, money(paise)));
  return h("article", { class: "ticket" },
    h("ul", { class: "grid gap-2 border-b border-dashed border-muted pb-3" }, bill.items.map((item) => h("li", {},
      row(`${item.qty} × ${item.name}`, item.amount_paise),
      item.choices.length > 0 && h("p", { class: "text-muted" }, item.choices.join(", "))))),
    h("div", { class: "grid gap-1 pt-3" },
      bill.discount_paise > 0 && row("Subtotal", bill.subtotal_paise),
      bill.discount_paise > 0 && row("Wheel discount", -bill.discount_paise, "text-ok"),
      row("Total", bill.total_paise, "text-2xl font-extrabold"),
      h("p", { class: "text-sm text-muted" }, "Prices include tax.")));
}

function splitPanel(bill) {
  const next = bill.shares.find((share) => !share.paid);
  const setPeople = (people) => {
    state.people = people;
    refresh().catch((error) => toast(error.message));
  };
  return h("section", { class: "card p-4" },
    h("div", { class: "flex items-center justify-between gap-4" },
      h("h2", { class: "font-bold" }, bill.locked ? `Split ${bill.n} ways` : "Split between"),
      !bill.locked && stepper(bill.n, 1, 20, setPeople)),
    h("ul", { class: "my-3 divide-y divide-line" }, bill.shares.map((share) => h("li", { class: "flex justify-between py-2" },
      h("span", {}, `Share ${share.no}`, share.paid && h("b", { class: "text-ok" }, " Paid")),
      h("span", { class: "tabular-nums" }, money(share.amount_paise))))),
    bill.can_pay
      ? h("button", { id: "pay", class: "btn-main w-full", onclick: () => openPayment(bill, next) }, `Pay ${money(next.amount_paise)}`)
      : h("p", { class: "font-semibold" }, "You can pay once every order has been served."),
    bill.can_pay && !bill.locked && h("p", { class: "mt-3 text-sm text-muted" },
      "The first payment fixes the split. After that, nobody can order more."));
}

function openPayment(bill, share) {
  const content = h("div", { class: "grid gap-4" });
  openDialog("Pay your share", content);
  const pay = async (method) => {
    // Lock both buttons: a second request would pay a second share.
    content.querySelectorAll("button").forEach((button) => { button.disabled = true; });
    try {
      const after = await asGuest("/api/pay", { method: "POST", body: { n: bill.n, method } });
      const mine = after.shares.filter((s) => s.paid).at(-1); // shares are paid in order
      draw(content,
        h("p", { class: "text-lg" }, `${money(mine.amount_paise)} is marked as paid. Demo payment, no money moves.`),
        reviewButton());
    } catch (error) {
      toast(error.message);
      content.querySelectorAll("button").forEach((button) => { button.disabled = false; });
    }
    refresh().catch(() => {});
  };
  draw(content,
    h("p", { class: "rounded-card bg-accent p-3 text-center font-bold text-on-accent" }, "Demo payment, no money moves"),
    h("p", { class: "text-center text-4xl font-extrabold tabular-nums" }, money(share.amount_paise)),
    h("p", { class: "text-center text-muted" }, `1 of ${bill.n} equal shares`),
    h("button", { class: "btn-main", onclick: () => pay("upi_demo") }, "Pay by UPI (demo)"),
    h("button", { class: "btn", onclick: () => pay("cash") }, "Pay in cash (demo)"));
}

const reviewButton = () =>
  h("button", { class: "btn-main w-full", onclick: () => openFrame("Review us on Google", "/review.html") }, "Write a Google review");

/** After the last share. The bill stays folded, so no discount is shown next to the review button. */
function paidView() {
  return [
    h("section", { class: "ticket mt-6 grid gap-4" },
      h("h2", { class: "text-xl font-bold" }, "All paid. Thank you."), reviewButton()),
    h("details", { id: "paid-bill" },
      h("summary", { class: "min-h-11 py-3 font-semibold" }, "Show the paid bill"), billTicket(state.bill)),
    state.table.open && h("button", { id: "again", class: "btn mt-6 w-full", onclick: once(orderAgain) }, "Start a new order"),
  ];
}

/** Forget the paid visit, then start like a new scan. */
async function orderAgain() {
  localStorage.removeItem("rb_guest");
  change({ guest: null, people: null, tab: "menu", cart: [] });
  await refresh();
}

// Games and review page (separate files in web/public)

function gamesView() {
  const { me, bill } = state;
  const noSpin = me?.spun || bill?.locked;
  const wheelNote = me?.spun ? "This phone has had its spin." : bill?.locked ? "Closed, because payment has started." : "One spin per phone, for up to 10% off this table's bill.";
  return h("ul", { class: "grid gap-3" }, GAMES.map(([file, name]) => h("li", {}, h("button", {
    id: `game-${file}`, class: "btn w-full p-4 text-left", disabled: file === "wheel" && noSpin,
    onclick: file === "wheel" ? asDiner(openGame(file, name)) : openGame(file, name),
  }, h("span", { class: "block text-lg" }, name),
  file === "wheel" && h("span", { class: "block font-normal text-muted" }, wheelNote)))),
  me?.reward_percent > 0 && h("li", { class: "rounded-card border-l-4 border-accent bg-highlight p-3 font-semibold" }, `Your table has ${me.reward_percent}% off.`));
}

const openGame = (file, name) => () => openFrame(name, `/games/${file}.html`);

function openFrame(title, src) {
  const dialog = openDialog(title, h("iframe", { src, title, class: "min-h-0 w-full grow border-0" }),
    "fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none flex-col bg-bg px-0 pt-3 text-ink open:flex [&>div]:px-4");
  dialog.addEventListener("close", () => refresh().catch(() => {}));
}

// Start

if (/^\d+$/.test(tableId ?? "")) poll(refresh);
else draw(app, h("p", { class: "ticket m-4 text-lg font-bold" }, "Scan the QR code on your table to start."));

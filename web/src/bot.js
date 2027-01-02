// The menu helper: Marlo, an animated buddy, above the bottom bar, and a chat that suggests dishes.
// It lives outside #app, because that is rebuilt every time something at the table changes.
import { draw, h, money, openDialog, picture, toast } from "./lib.js";

const KEY = "rb_chat";
const SENT = 6; // messages the server accepts, the newest last
const KEPT = 20; // messages kept on this phone
const EXAMPLES = ["Dinner for 4, veg and non-veg", "Something light", "Under ₹500 for 2"];
const FOLLOW_UPS = ["Make it cheaper", "Less spicy", "Only veg"];

/** Marlo, the steam that rises from a brass bowl. Layers from back to front; styles.css moves them. */
const layer = (part) => h("img", { class: `bot-${part}`, src: `/bot/${part}.svg`, alt: "", width: 144, height: 184, draggable: "false" });
const buddy = () => h("span", { class: "bot", "data-mood": "idle", "aria-hidden": "true" },
  h("span", { class: "bot-shadow" }),
  h("span", { class: "bot-figure" }, layer("back"), h("span", { class: "bot-rise" }, ["steam", "eyes", "mouth"].map(layer)), layer("bowl")),
  h("span", { class: "bot-dots" }, h("i"), h("i"), h("i")));

/** `page` is what order.js lends: its state, server calls, prices and cart. */
export function createBot(page) {
  const { state } = page;
  let chat = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? fresh();
  let draft = ""; // typed but not sent, kept when the sheet is closed
  let waiting = false, problem = "";
  let log = null; // the messages on screen while the sheet is open
  let sheet = null;
  let spoken = null; // the newest line, for screen readers
  let lists = []; // repaint the dishes on screen when a price, the stock or the cart changes
  let calmDown;

  const button = h("button", { id: "bot", class: "bot-button", hidden: true, "aria-label": "Ask Marlo, the menu helper, for ideas", onclick: open },
    buddy(), h("span", { class: "bot-label" }, "Ask Marlo"));
  document.body.append(button);

  function fresh() {
    return { guest: null, veg: false, allergy: "", messages: [] };
  }

  function save() {
    Object.assign(chat, { guest: state.guest, messages: chat.messages.slice(-KEPT) });
    localStorage.setItem(KEY, JSON.stringify(chat));
  }

  /** Every buddy on the page shows the same mood. After `time` it is calm again, or thinking if the AI is still busy. */
  function mood(name, time) {
    clearTimeout(calmDown);
    for (const figure of document.querySelectorAll(".bot")) {
      figure.dataset.mood = "";
      figure.getBoundingClientRect(); // so that the same mood can start twice
      figure.dataset.mood = name;
    }
    if (time) calmDown = setTimeout(() => mood(waiting ? "think" : "idle"), time);
  }

  // Chat

  function open() {
    if (chat.guest && (!state.me || chat.guest !== state.guest)) chat = fresh(); // from an earlier visit
    const input = h("input", { id: "bot-text", class: "field", maxlength: 300, autocomplete: "off", enterkeyhint: "send",
      placeholder: "4 adults, not too spicy", "aria-label": "Your message", value: draft, oninput: () => { draft = input.value; } });
    const send = page.asDiner(async () => {
      if (!input.value.trim() || waiting) return;
      const text = input.value.trim();
      input.value = draft = "";
      await say(text);
    });
    log = h("div", { class: "bot-log", tabindex: "0", role: "region", "aria-label": "Chat" });
    spoken = h("p", { class: "sr-only", role: "status" });
    sheet = openDialog("Marlo", h("div", { class: "flex min-h-0 grow flex-col" },
      h("div", { class: "bot-stage" }, h("div", { class: "jali" }), buddy()),
      log, spoken,
      h("form", { class: "grid gap-2 border-t border-line py-3", onsubmit: send },
        h("div", { class: "flex gap-2" }, input, h("button", { class: "btn-main shrink-0" }, "Send")),
        h("p", { class: "text-sm text-muted" }, "AI ideas. For allergies, ask the staff."))), "sheet bot-sheet");
    sheet.addEventListener("close", () => { log = sheet = null; lists = []; });
    paint();
    if (waiting) mood("think");
    else mood("greet", 1800);
  }

  function paint() {
    if (!log) return;
    lists = [];
    const last = chat.messages.at(-1);
    sheet.classList.toggle("bot-started", Boolean(last)); // a smaller buddy leaves more room for the answer
    const chips = (texts) => h("div", { class: "flex flex-wrap gap-2" }, texts.map((text) =>
      h("button", { class: "btn", onclick: page.asDiner(() => say(text)) }, text)));
    draw(log,
      bubble("bot", "Hi, I am Marlo. Tell me how many you are and what you feel like. I will suggest dishes from our menu."),
      !last && chips(EXAMPLES),
      ...chat.messages.flatMap((message, n) => [bubble(message.role, message.text), message.items?.length > 0 && dishes(message, n),
        message.ask_staff && h("p", { class: "rounded-card bg-highlight p-3 font-semibold" },
          "I cannot check ingredients. Please ask the staff before you order if you have an allergy or avoid something.")]),
      waiting && h("p", { class: "bot-says text-muted" }, "Thinking…"),
      last?.role === "guest" && !waiting && h("div", { class: "grid gap-3 rounded-card border border-danger p-3" },
        h("p", { class: "font-semibold text-danger-text" }, problem || "This message has no answer yet."),
        h("button", { id: "bot-retry", class: "btn", onclick: page.asDiner(ask) }, "Try again")),
      !waiting && last?.items?.length > 0 && chips(FOLLOW_UPS.filter((text) => !(chat.veg && text === "Only veg"))),
      last && !waiting && h("button", { id: "bot-new", class: "min-h-11 justify-self-center px-3 text-muted underline", onclick: startAgain }, "Start a new chat"));
    spoken.textContent = waiting ? "Thinking…" : last?.role === "guest" ? problem : last?.text ?? "";
    const newest = [...log.querySelectorAll(".bot-says, .guest-says")].at(-1); // show an answer from its first line
    log.scrollTop = last ? newest.offsetTop - 12 : 0;
  }

  const bubble = (role, text) => h("p", { class: role === "bot" ? "bot-says" : "guest-says" }, text);

  function startAgain() {
    chat = fresh();
    problem = "";
    save();
    paint();
    document.getElementById("bot-text").focus();
  }

  function say(text) {
    if (waiting) return;
    chat.messages.push({ role: "guest", text });
    return ask();
  }

  async function ask() {
    if (waiting) return;
    waiting = true;
    save();
    paint();
    mood("think");
    const asked = chat;
    const messages = chat.messages.slice(-SENT).map(({ role, text, items = [] }) => ({ role, text, items: items.map(({ id, qty }) => ({ id, qty })) }));
    try {
      const answer = await page.asGuest("/api/suggest", { method: "POST", body: { messages, veg: chat.veg, allergy: chat.allergy } });
      Object.assign(asked, { veg: answer.veg, allergy: answer.allergy });
      asked.messages.push({ role: "bot", text: answer.message, items: answer.items, budget: answer.budget_paise, ask_staff: answer.allergy !== "" });
      problem = "";
    } catch (error) {
      problem = error.message;
    }
    waiting = false;
    save();
    paint();
    if (problem) mood("idle");
    else mood("talk", 2000);
  }

  // Suggested dishes. Names and prices come from the menu on this phone, never from the AI.

  function dishes(answer, n) {
    const box = h("div", { class: "grid gap-2" });
    let shown = "";
    const repaint = () => {
      const found = answer.items.map((item) => ({ ...item, dish: state.menu.find((dish) => dish.id === item.id) })).filter((item) => item.dish);
      const now = JSON.stringify(found.map(({ dish, qty }) => [dish.id, dish.name, dish.stock, qty, page.priceFrom(dish), page.inCart(dish)]));
      if (now === shown) return;
      shown = now;
      const total = found.reduce((sum, { dish, qty }) => sum + qty * page.priceFrom(dish), 0);
      draw(box,
        h("ul", { class: "divide-y divide-line rounded-card border border-line px-3" }, found.map((item) => row(item, n))),
        found.length > 0 && h("p", { class: "flex justify-between gap-3 px-3 font-bold" },
          h("span", {}, found.some(({ dish }) => needsChoice(dish)) ? "Estimated total, from" : "Estimated total"), h("span", { class: "tabular-nums" }, money(total))),
        found.length > 1 && allButton(found, n),
        state.gst?.mode === "added" && h("p", { class: "px-3 text-sm text-muted" }, `${state.gst.percent}% GST is added on the bill.`),
        answer.budget && total > answer.budget && h("p", { class: "px-3 font-semibold text-danger-text" },
          `This is ${money(total - answer.budget)} over ${money(answer.budget)}. Leave something out, or ask me for something cheaper.`));
    };
    repaint();
    lists.push(repaint);
    return box;
  }

  const needsChoice = (dish) => dish.options.some((group) => group.required);

  /** Everything that is not in the cart yet, except dishes where the guest has to choose something first. */
  function allButton(found, n) {
    const rest = found.filter(({ dish }) => !page.inCart(dish) && dish.stock > 0);
    const ready = rest.filter(({ dish }) => !needsChoice(dish));
    const id = `bot-all-${n}`; // the same one, so that the keyboard stays on it
    if (!rest.length) return h("button", { id, class: "btn-main", onclick: () => { sheet.close(); page.openCart(); } }, "View cart");
    if (ready.length < 2) return null;
    return h("button", { id, class: "btn-main", onclick: () => {
      for (const { dish, qty } of ready) page.addToCart({ dish: dish.id, qty: Math.min(qty, dish.stock), choices: [], note: "" });
    } }, ready.length === found.length ? "Add all to cart" : `Add ${ready.length} to cart`);
  }

  function row({ dish, qty, reason }, n) {
    const left = dish.stock - page.inCart(dish), choose = needsChoice(dish), inCart = page.inCart(dish);
    const add = () => {
      if (left < 1) return toast(`Your cart already has every ${dish.name} we have left.`);
      if (choose) return page.openDish(dish, qty);
      page.addToCart({ dish: dish.id, qty: Math.min(qty, left), choices: [], note: "" });
    };
    return h("li", { class: `flex items-center gap-3 py-3 ${dish.stock ? "" : "opacity-60"}` },
      picture(dish.image, "size-16 shrink-0 rounded-xl object-cover max-[22rem]:size-12"),
      h("div", { class: "grid min-w-0 grow gap-0.5" },
        h("p", { class: "flex items-center gap-2 leading-tight font-semibold" }, page.vegMark(dish), h("span", {}, `${qty} × ${dish.name}`)),
        reason && h("p", { class: "text-sm text-muted wrap-anywhere" }, reason),
        h("p", { class: "tabular-nums" }, choose && "from ", money(qty * page.priceFrom(dish)),
          !dish.stock ? h("b", { class: "text-danger-text" }, " · Sold out") : inCart > 0 && h("b", { class: "text-ok" }, ` · ${inCart} in cart`))),
      dish.stock > 0 && h("button", { id: `bot-add-${n}-${dish.id}`, class: "bot-add", onclick: add,
        "aria-label": `${choose ? "Choose" : "Add"} ${dish.name}` }));
  }

  return {
    /** After every change on the page. */
    update(visible) {
      button.style.setProperty("--bar", `${document.querySelector(".bottom-bar")?.offsetHeight ?? 0}px`);
      button.hidden = !visible; // after its place is set, or it would slide there across the tabs
      lists.forEach((repaint) => repaint());
    },
    cheer: () => mood("happy", 1500),
  };
}

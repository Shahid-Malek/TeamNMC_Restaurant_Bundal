// Offers for guests: full-screen cards once after the scan, and a strip at the top of the menu.
import { h, money, openDialog } from "./lib.js";
import { dishPrice, offerTerms, priceTag } from "./prices.js";

const SEEN = "rb_offers_seen"; // kept for this browser tab, so every new scan shows the cards once

/** Show the cards by themselves, but only once and only if there is something to show. */
export function welcome(offers, specials, choose) {
  if (sessionStorage.getItem(SEEN) || !(offers.length + specials.length)) return;
  sessionStorage.setItem(SEEN, "1");
  openOffers(offers, specials, choose);
}

export function openOffers(offers, specials, choose) {
  const pick = (dish) => {
    dialog.close();
    choose(dish);
  };
  const cards = [...specials.map((dish) => specialCard(dish, () => pick(dish))), ...offers.map(offerCard)];
  const dialog = openDialog("Offers today", h("div", { class: "flex min-h-0 grow flex-col gap-5" },
    h("ul", { class: "offer-track grow", tabindex: "0", "aria-label": "Offers" }, cards),
    h("div", { class: "px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" },
      h("button", { id: "to-menu", class: "btn-main w-full border-highlight bg-highlight text-panel hover:bg-page", onclick: () => dialog.close() }, "Open the menu"))),
  "offer-screen");
}

function offerCard(offer) {
  return h("li", { class: `offer-card ${offer.percent ? "bg-accent text-on-accent" : "bg-page text-ink"}` },
    h("div", { class: `jali jali-top -z-10 ${offer.percent ? "bg-panel opacity-40" : "opacity-60"}` }),
    offer.percent && h("p", { class: "offer-number" }, `${offer.percent}%`, h("span", {}, "off")),
    h("h3", { class: `mt-auto ${offer.percent ? "font-display text-4xl leading-tight text-balance" : "offer-title"}` }, offer.title),
    offer.detail && h("p", { class: "text-lg" }, offer.detail),
    h("p", { class: "border-t border-dashed border-current pt-3 font-semibold" },
      offer.percent ? `${offerTerms(offer)}. Comes off by itself.` : "Ask the staff for this offer."));
}

function specialCard(dish, choose) {
  return h("li", { class: "offer-card bg-highlight text-ink" },
    h("div", { class: "jali jali-top -z-10 opacity-60" }),
    h("p", { class: "text-xl font-bold" }, "Today's special"),
    dishPhoto(dish),
    h("h3", { class: "offer-title mt-auto" }, dish.name),
    dish.description && h("p", { class: "text-lg" }, dish.description),
    h("div", { class: "text-3xl" }, priceTag(dishPrice(dish), dish.price_paise)),
    h("button", { class: "btn-main w-full", disabled: dish.stock === 0, onclick: choose }, dish.stock ? "Choose this dish" : "Sold out"));
}

/** Large, and gone if there is no picture for this dish. */
function dishPhoto(dish) {
  const box = h("figure", { class: "text-sm text-muted" },
    h("img", { src: `/food/${encodeURIComponent(dish.image)}.jpg`, alt: "", class: "aspect-4/3 w-full rounded-card object-cover", onerror: () => box.remove() }),
    h("figcaption", { class: "mt-1" }, "Sample image"));
  return box;
}

/** The strip. `reward` is the table's own discount, `spent` is what the table has ordered plus this cart. */
export function offerStrip({ offers, me }, reward, spent, open, openCard) {
  const { card } = me ?? {}, hasLoyalty = me?.loyalty_percent != null;
  if (!offers.length && !reward && !hasLoyalty) return null;
  const chip = (id, title, text, busy, onclick = open) => h("li", { class: "shrink-0 snap-start" },
    h("button", { id, class: `grid h-full max-w-64 content-start rounded-card px-4 py-3 text-left ${busy ? "bg-highlight text-ink" : "bg-brand text-on-brand"}`, onclick },
      h("span", { class: "font-bold wrap-anywhere" }, title), h("span", { class: "text-sm" }, text)));
  const missing = (offer) => (offer.percent ? offer.min_paise - spent : 0);
  return h("ul", { id: "offers", class: "-mx-4 mb-5 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 [scrollbar-width:none]", "aria-label": "Offers" },
    reward > 0 && chip("offer-table", `${reward}% off ${me.reward_name === "Loyalty reward" ? "with a loyalty card" : "from the wheel"}`, "Taken off the prices below"),
    hasLoyalty && chip("offer-card", "Loyalty card", !card ? `${me.loyalty_percent}% off after 8 visits` : card.full ? `Full. ${card.percent}% off is ready` : `${card.stamps} of ${card.needed} visits`, !card?.full, () => openCard()),
    offers.map((offer) => chip(`offer-${offer.id}`,
      offer.percent ? `${offer.percent}% off: ${offer.title}` : offer.title,
      missing(offer) > 0 ? `Order ${money(missing(offer))} more to get it` : offerTerms(offer) || offer.detail || "Ask the staff",
      missing(offer) > 0 || !offer.percent)));
}

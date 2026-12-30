// The price rules of backend/rules.py, only for display: the server works out the real bill.
import { h, money } from "./lib.js";

/** Today's price of one portion, before discounts. */
export const dishPrice = (dish) => (dish.special && dish.special_paise) || dish.price_paise;

export const isFor = (offer, dish) => !offer.category || offer.category.toLowerCase() === dish.category.toLowerCase();

/** The spin or the best offer, whichever is bigger for this dish. They never add up. */
export const percentOff = (dish, offers, reward, spent) => Math.max(reward,
  ...offers.filter((offer) => offer.percent && offer.min_paise <= spent && isFor(offer, dish)).map((offer) => offer.percent));

export const less = (paise, percent) => paise - Math.floor((paise * percent) / 100);

/** A price, with the normal one crossed out when it is lower today. */
export function priceTag(now, normal) {
  if (now >= normal) return h("span", { class: "font-semibold tabular-nums" }, money(now));
  return h("span", { class: "flex flex-wrap items-baseline gap-x-2 tabular-nums" },
    h("span", { class: "sr-only" }, "Now "), h("span", { class: "font-extrabold text-brand" }, money(now)),
    h("span", { class: "sr-only" }, ", normally "), h("s", { class: "text-sm text-muted" }, money(normal)));
}

/** What an offer needs, in words. */
export const offerTerms = (offer) => [
  offer.percent && (offer.category ? `On ${offer.category}` : "On every dish"),
  offer.min_paise > 0 && `on bills from ${money(offer.min_paise)}`,
].filter(Boolean).join(", ");

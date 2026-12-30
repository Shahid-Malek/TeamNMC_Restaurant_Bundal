// The loyalty card on its own page. Opened from the code on the card, or from Apple Wallet.
import { cardView, walletButton } from "./card.js";
import { api, draw, h, toast } from "./lib.js";

const app = document.getElementById("app");

async function show() {
  const id = location.hash.slice(1) || localStorage.getItem("rb_card");
  if (!id) return draw(app, h("h1", { class: "title" }, "No loyalty card on this phone yet"), h("p", { class: "text-lg" }, "Scan the code on your table and open Bill to start one."));
  try {
    const card = await api(`/api/cards/${encodeURIComponent(id)}`);
    if (!localStorage.getItem("rb_card")) localStorage.setItem("rb_card", id);
    const isMine = localStorage.getItem("rb_card") === id;
    const use = () => {
      localStorage.setItem("rb_card", id);
      show();
      toast("This phone now uses this card.");
    };
    draw(app, h("h1", { class: "title text-center" }, card.full ? `${card.percent}% off is ready` : `${card.needed - card.stamps} more ${card.needed - card.stamps === 1 ? "visit" : "visits"} to ${card.percent}% off`),
      cardView(card),
      h("p", { class: "text-center text-lg" }, card.full ? "On your next visit, open the card on the Bill page before anybody pays." : "Pay from this phone at the table and the stamp appears by itself."),
      !isMine && h("button", { class: "btn-main", onclick: use }, "Use this card on this phone"),
      walletButton(card));
  } catch (error) {
    draw(app, h("h1", { class: "title" }, error.message), h("button", { class: "btn-main", onclick: show }, "Try again"));
  }
}

addEventListener("hashchange", show);
show();

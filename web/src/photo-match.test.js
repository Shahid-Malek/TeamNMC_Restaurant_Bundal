// Run with `npm test` in web/.
import assert from "node:assert/strict";
import test from "node:test";
import { matchPhotos } from "./photo-match.js";

/** "photo -> dish" for each match, with a ? when the owner should check it. */
function match(photos, dishes) {
  const { matches, left } = matchPhotos(photos.map((name) => ({ name })), dishes.map((name) => ({ name })));
  return { matches: matches.map(({ file, dish, sure }) => `${file.name} -> ${dish.name}${sure ? "" : "?"}`), left: left.map((file) => file.name) };
}

test("capitals, spaces, dashes, accents and a copy number do not matter", () => {
  assert.deepEqual(match(["paneer-tikka.jpeg", "ICE CREAM (1).JPG", "Cafe_Latte.png"], ["Paneer Tikka", "Icecream", "Café Latte"]),
    { matches: ["paneer-tikka.jpeg -> Paneer Tikka", "ICE CREAM (1).JPG -> Icecream", "Cafe_Latte.png -> Café Latte"], left: [] });
});

test("a small typo or a missing word is matched, but has to be checked", () => {
  assert.deepEqual(match(["Margerita.jpeg", "hakka noodles.jpg"], ["Margherita Pizza", "Veg Hakka Noodles"]).matches,
    ["Margerita.jpeg -> Margherita Pizza?", "hakka noodles.jpg -> Veg Hakka Noodles?"]);
});

test("a photo that fits several dishes, or none, is left over", () => {
  assert.deepEqual(match(["naan.jpg", "IMG_2041.jpg", "Tea.jpg"], ["Butter Naan", "Garlic Naan", "Soup"]),
    { matches: [], left: ["naan.jpg", "IMG_2041.jpg", "Tea.jpg"] });
});

test("the exact name wins, whatever the order of the photos", () => {
  assert.deepEqual(match(["Lasi.jpg", "tikka.jpg", "Paneer Tikka.jpg", "Paneer Tikka.png"], ["Paneer Tikka", "Tikka", "Lassi"]),
    { matches: ["tikka.jpg -> Tikka", "Paneer Tikka.jpg -> Paneer Tikka"], left: ["Lasi.jpg", "Paneer Tikka.png"] });
});

test("vowel signs in other scripts are kept", () => {
  assert.deepEqual(match(["दाल.jpg"], ["दिल", "दाल"]).matches, ["दाल.jpg -> दाल"]);
});

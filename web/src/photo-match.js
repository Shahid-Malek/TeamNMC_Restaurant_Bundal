// Finds the dish for each photo by its file name, for adding many photos at once.

const words = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
const photoWords = (file) => words(file.name.replace(/\.\w+$/, "").replace(/\s*\(\d+\)$/, "")); // "Tea (1).jpg" is a second download

/** The same, or one wrong, missing or extra letter in a word of five letters or more. */
function near(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i += 1;
  return [[1, 1], [1, 0], [0, 1]].some(([x, y]) => a.slice(i + x) === b.slice(i + y));
}

/** Every word of the photo is in the name of the dish, such as "hakka noodles" in "Veg Hakka Noodles". */
const fits = (photo, dish) => photo.length > 0
  && (near(photo.join(""), dish.join("")) || photo.every((word) => dish.some((other) => near(word, other))));

/**
 * `matches` has { file, dish, sure }. `sure` is false when the names are not the same, so that the owner checks it.
 * `left` has the photos that fit no dish or several. A dish gets one photo.
 */
export function matchPhotos(files, dishes) {
  const found = new Map();
  let free = dishes.map((dish) => ({ dish, words: words(dish.name) }));
  const pass = (sure, test) => {
    for (const file of files.filter((other) => !found.has(other))) {
      const candidates = free.filter((entry) => test(photoWords(file), entry.words));
      if (candidates.length !== 1) continue;
      found.set(file, { file, dish: candidates[0].dish, sure });
      free = free.filter((entry) => entry !== candidates[0]);
    }
  };
  pass(true, (photo, dish) => photo.join("") === dish.join(""));
  pass(false, fits);
  return { matches: files.filter((file) => found.has(file)).map((file) => found.get(file)), left: files.filter((file) => !found.has(file)) };
}

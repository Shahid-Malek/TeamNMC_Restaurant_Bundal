import assert from "node:assert/strict";
import test from "node:test";
import { ease, isNewPush, lookAt, nextPlace, nextSlide, pagePlace, rupees, splitBill, spring, wipeMask, qrSteps } from "./rules.js";
import { readFileSync } from "node:fs";

test("the wipe starts with the new scene hidden and ends with all of it", () => {
  assert.equal(wipeMask(0), "linear-gradient(to left, #000 -35%, rgb(0 0 0 / 0.6) -17.5%, transparent 0%)");
  assert.equal(wipeMask(1), "linear-gradient(to left, #000 100%, rgb(0 0 0 / 0.6) 117.5%, transparent 135%)");
});

test("the easing is slow at both ends and even in the middle", () => {
  assert.deepEqual([ease(0), ease(0.5), ease(1)], [0, 0.5, 1]);
  assert.ok(ease(0.1) < 0.1 && ease(0.9) > 0.9);
});

test("the scenes go round", () => {
  assert.deepEqual([0, 1, 2].map((slide) => nextSlide(slide)), [1, 2, 0]);
});

test("the first shares take the paise that are left over", () => {
  assert.deepEqual(splitBill(100000, 3), [33334, 33333, 33333]);
  assert.deepEqual(splitBill(100001, 4), [25001, 25000, 25000, 25000]);
});

test("the shares always add up to the bill", () => {
  for (let people = 1; people <= 12; people++) assert.equal(splitBill(123457, people).reduce((sum, share) => sum + share), 123457);
});

test("money is shown in rupees with paise", () => {
  assert.equal(rupees(33334), "₹333.34");
  assert.equal(rupees(12345600), "₹1,23,456.00");
});

test("a close-up fills the height of the picture and is in the middle", () => {
  const picture = { width: 600, height: 300 };
  assert.deepEqual(lookAt({ x: 150, y: 60, size: 100 }, picture), { scale: 3, x: 100, y: 60 }); // 200 wide, so 50 more on each side
});

test("a close-up at the side never shows what is outside the picture", () => {
  const picture = { width: 400, height: 300 };
  assert.equal(lookAt({ x: 0, y: 0, size: 100 }, picture).x, 0);
  assert.equal(lookAt({ x: 300, y: 200, size: 100 }, picture).x, 400 - 400 / 3);
});

test("a page comes in, locks, and then goes back under the next one", () => {
  assert.deepEqual(pagePlace(0, 0), { coming: 0, play: 1, leaving: 0 }); // locked, and nothing more to play
  assert.deepEqual(pagePlace(1.25, 2), { coming: 0.75, play: 1, leaving: 0 });
  assert.deepEqual(pagePlace(1.25, 1), { coming: 0, play: 1, leaving: 0.25 });
  assert.deepEqual(pagePlace(-3, 0), { coming: 1, play: 1, leaving: 0 }); // never more than one screen away
});

test("a page with a big moment stays locked for one more screen while it plays", () => {
  assert.deepEqual(pagePlace(2, 2, 1), { coming: 0, play: 0, leaving: 0 });
  assert.deepEqual(pagePlace(2.5, 2, 1), { coming: 0, play: 0.5, leaving: 0 });
  assert.deepEqual(pagePlace(3.25, 2, 1), { coming: 0, play: 1, leaving: 0.25 });
});

test("a push goes to the next place in its direction", () => {
  const places = [0, 800, 1600, 2300];
  assert.equal(nextPlace(places, 0, 1), 800);
  assert.equal(nextPlace(places, 800.6, 1), 1600); // the browser rounds places
  assert.equal(nextPlace(places, 1599.4, -1), 800);
  assert.equal(nextPlace(places, 1000, -1), 800); // between two places
  assert.equal(nextPlace(places, 2300, 1), undefined); // the end: the browser scrolls on
  assert.equal(nextPlace(places, 0, -1), undefined);
});

test("one push of the wheel is one page", () => {
  const push = (delta, time) => ({ delta, time });
  assert.equal(isNewPush(null, push(4, 0)), true);
  assert.equal(isNewPush(push(60, 1000), push(52, 1016)), false); // a trackpad that rolls out
  assert.equal(isNewPush(push(3, 1000), push(3, 1016)), false);
  assert.equal(isNewPush(push(9, 1000), push(30, 1016)), true); // a second push while it rolls out
  assert.equal(isNewPush(push(60, 1000), push(-8, 1016)), true); // the other way
  assert.equal(isNewPush(push(3, 1000), push(3, 1300)), true); // after a rest
  assert.equal(isNewPush(push(100, 1000), push(100, 1050)), true); // a mouse wheel that keeps turning
});

/** Runs the spring for this many ms and gives every place it was at. */
const run = (state, to, pull, ms, step = 1000 / 60) => {
  const places = [];
  for (let t = 0; t < ms; t += step) places.push((state = spring(state, to, pull, step)).at);
  return { state, places };
};

test("a page moves at once, does not pass its place, and comes to rest", () => {
  const { state, places } = run({ at: 0, speed: 0 }, 800, 9, 1200);
  assert.ok(places[5] > 80, `after 0.1 s it is at ${places[5]}`); // the old way needed a quarter of a second for 20
  assert.ok(places.every((place, i) => place <= 800 && place >= (places[i - 1] ?? 0)));
  assert.ok(800 - state.at < 1);
});

test("a second push in the middle keeps the speed", () => {
  const { state } = run({ at: 0, speed: 0 }, 800, 9, 150);
  const next = spring(state, 1600, 9, 1);
  assert.ok(Math.abs(next.speed - state.speed) < state.speed * 0.1);
});

test("the way is the same on a slow and on a fast screen", () => {
  const at = (step) => run({ at: 0, speed: 0 }, 800, 9, 300, step).state.at;
  assert.ok(Math.abs(at(1000 / 30) - at(1000 / 120)) < 25);
});

test("at the end of the page it goes a little too far, and comes back", () => {
  let state = { at: 0, speed: 0 }, most = 0;
  for (let t = 0; t < 2000; t += 1000 / 60) { state = spring(state, 800, 9, 1000 / 60, 0.5); most = Math.max(most, state.at); }
  assert.ok(most > 840 && most < 960, `it went to ${most}`);
  assert.ok(Math.abs(800 - state.at) < 1);
});

test("the steps of the QR code give the whole code, and nothing twice", () => {
  const QR = readFileSync(new URL("./art.jsx", import.meta.url), "utf8").match(/QR = "([^"]+)"/)[1];
  const cells = (path) => [...path.matchAll(/M(\d+) (\d+)h(\d+)v1/g)].flatMap(([, x, y, long]) => Array.from({ length: +long }, (_, n) => `${+x + n},${y}`));
  const steps = qrSteps(QR, 24);
  assert.equal(steps.length, 24);
  assert.deepEqual(steps.flatMap(cells).sort(), cells(QR).sort());
  assert.ok(steps.every((step) => cells(step).length > 4)); // no empty step
  const corner = (cell) => { const [x, y] = cell.split(",").map(Number); return (x < 7 && y < 7) || (x > 21 && y < 7) || (x < 7 && y > 21); };
  assert.ok(cells(steps[0]).every(corner) && steps.slice(1).flatMap(cells).every((cell) => !corner(cell))); // the three squares are there from the start
});

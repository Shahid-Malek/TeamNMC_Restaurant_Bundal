import assert from "node:assert/strict";
import test from "node:test";
import { dice, ease, lookAt, nextSlide, rupees, splitBill, wipeMask } from "./rules.js";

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

test("the drawn city is the same on every visit", () => {
  const one = dice(7), two = dice(7);
  assert.deepEqual([one(), one()], [two(), two()]);
});

import assert from "node:assert/strict";
import test from "node:test";
import { FEATURES, SEEN } from "./features.js";
import { TEAM } from "./team.js";

test("there are eight features, each with its own id", () => {
  assert.equal(FEATURES.length, 8);
  assert.equal(new Set(FEATURES.map(({ id }) => id)).size, 8);
  for (const { id } of FEATURES) assert.match(id, /^[a-z-]+$/); // it becomes the address
});

test("every feature is complete", () => {
  for (const { id, name, line, about, who, closeups, facts } of FEATURES) {
    assert.ok(name && line && about, id);
    assert.ok(["Owner", "Guest", "Kitchen"].includes(who), id);
    assert.equal(closeups.length, 3, id);
    assert.equal(facts.length, 4, id);
  }
});

test("every close-up is inside the part of the picture that a detail shows", () => {
  for (const { id, closeups } of FEATURES) {
    for (const { x, y, size } of closeups) {
      assert.ok(x >= 0 && x + size <= SEEN.width, `${id}: x ${x}, size ${size}`);
      assert.ok(y >= 0 && y + size <= SEEN.height, `${id}: y ${y}, size ${size}`);
    }
  }
});

test("both makers have all three links, each one real or empty", () => {
  assert.deepEqual(TEAM.map(({ name }) => name), ["MD. SHAHID MALEK", "SAAD SHAIKH"]);
  for (const { links } of TEAM) {
    assert.deepEqual(links.map(({ label }) => label), ["LinkedIn", "GitHub", "Résumé"]);
    for (const { href } of links) assert.match(href, /^($|https:\/\/)/);
  }
});

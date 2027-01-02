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

test("both makers have LinkedIn and GitHub. A résumé may still be missing", () => {
  assert.deepEqual(TEAM.map(({ name }) => name), ["MD. SHAHID MALEK", "SAAD SHAIKH"]);
  for (const { links } of TEAM) {
    assert.deepEqual(links.map(({ label }) => label), ["LinkedIn", "GitHub", "Résumé"]);
    assert.match(links[0].href, /^https:\/\/www\.linkedin\.com\/in\/[a-z-]+$/);
    assert.match(links[1].href, /^https:\/\/github\.com\/[\w-]+$/);
    assert.match(links[2].href, /^($|https:\/\/)/);
  }
});

test("the team page has something to say about both makers", () => {
  for (const { name, role, built, work } of TEAM) {
    assert.ok(role && built.length >= 3, name);
    assert.equal(work.length, 3, name);
    for (const { title, text, href } of work) assert.ok(title && text && href.startsWith("https://"), title);
  }
});

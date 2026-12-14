import assert from "node:assert/strict";
import test from "node:test";
import { sampleHeroNameScroll } from "./hero-name-scroll.ts";

test("the large name erases left to right before the compact name appears", () => {
  const start = sampleHeroNameScroll(0, 46, 220, 8);
  assert.deepEqual(start.letters, Array(8).fill(0));
  const middle = sampleHeroNameScroll(120, 46, 220, 8);
  assert.equal(middle.letters[0], 1);
  assert.equal(middle.letters[7], 0);
  assert.ok(middle.letters.every((value, i, all) => i === 0 || value <= all[i - 1]));
  assert.equal(middle.compactReveal, 0);
  const erased = sampleHeroNameScroll(233, 46, 220, 8);
  assert.ok(erased.letters.every(value => Math.abs(value - 1) < 1e-9));
  assert.equal(erased.compactReveal, 0);
  const complete = sampleHeroNameScroll(340, 46, 220, 8);
  assert.equal(complete.compactReveal, 1);
  assert.equal(complete.compact, true);
});

test("both name animations reverse without remembering previous scroll", () => {
  const positions = [0, 80, 170, 290, 350];
  const forward = positions.map(y => sampleHeroNameScroll(y, 46, 220, 8));
  const backward = positions.toReversed().map(y => sampleHeroNameScroll(y, 46, 220, 8)).reverse();
  assert.deepEqual(backward, forward);
});

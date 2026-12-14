import assert from "node:assert/strict";
import test from "node:test";
import { quoteScrollProgress, sampleQuoteGlyph } from "./quote-mark.ts";
test("quote scrub maps viewport entry and 75vh travel to its endpoints", () => {
  assert.equal(quoteScrollProgress(1000, 1000), 0);
  assert.equal(quoteScrollProgress(625, 1000), .5);
  assert.equal(quoteScrollProgress(250, 1000), 1);
  assert.equal(quoteScrollProgress(-300, 1000), 1);
  assert.equal(quoteScrollProgress(0, 0), 1);
});
test("quote glyphs stagger then settle facing the viewer", () => {
  assert.notDeepEqual(sampleQuoteGlyph(.4, 0), sampleQuoteGlyph(.4, 1));
  for (const i of [0, 1]) {
    assert.equal(sampleQuoteGlyph(0, i).rotateX, 64);
    assert.equal(sampleQuoteGlyph(1, i).rotateX, 0);
    assert.equal(Math.abs(sampleQuoteGlyph(1, i).rotateY), 0);
    assert.equal(sampleQuoteGlyph(1, i).scale, 1);
  }
});
test("quote reversal returns the same pose and keeps overshoot bounded", () => {
  for (const i of [0, 1]) for (const p of [0, .2, .5, .8, 1, .8, .5, .2, 0, NaN]) {
    const pose = sampleQuoteGlyph(p, i);
    assert(Object.values(pose).every(Number.isFinite));
    assert(pose.scale >= .9 && pose.scale < 1.01);
    assert.deepEqual(pose, sampleQuoteGlyph(p, i));
  }
});

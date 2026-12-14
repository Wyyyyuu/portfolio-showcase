import assert from "node:assert/strict";
import test from "node:test";
import { sampleLatestSticker, sampleLatestStickerEntrance, sampleLatestStickerFold, LATEST_STICKER_ENTRY_MS } from "./hero-latest-sticker.ts";
import gsap from "gsap/dist/gsap.js";

function area(points) {
  return Math.abs(points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length];
    return sum + p.x * next.y - p.y * next.x;
  }, 0) / 2);
}

test("the labels retract before the sticker peels away and reverse scroll restores it", () => {
  for (const { height, compact } of [{ height: 900, compact: false }, { height: 844, compact: true }]) {
    const range = height * (compact ? .36 : .62);
    const sample = (scroll) => sampleLatestSticker(scroll, height, 1, false, compact);
    const initial = sample(0);
    const labels = sample(range * .25);
    assert.equal(initial.fold, 0);
    assert.equal(initial.textShift, 0);
    assert.equal(initial.tagShift, 0);
    assert.equal(labels.tagShift, 166);
    assert.equal(labels.textShift, 64);
    assert.ok(labels.fold < .02);
    const peeling = sample(range * .58);
    assert.ok(peeling.fold > .4);
    assert.equal(peeling.hidden, false);
    assert.equal(sample(range).hidden, true);
    assert.deepEqual(sample(0), initial);
  }
  assert.equal(sampleLatestSticker(350, 844, 1, false, true).hidden, true);
  assert.equal(sampleLatestSticker(350, 844).hidden, false);
});

test("entrance unrolls from below-left and reduced motion retains a readable static sticker", () => {
  const start = sampleLatestSticker(0, 900, 0);
  assert.equal(start.x, 0);
  assert.equal(start.y, 0);
  assert.equal(start.fold, 1);
  assert.equal(start.hidden, true);
  const middle = sampleLatestSticker(0, 900, .6);
  assert.ok(middle.fold > 0 && middle.fold < 1);
  const reduced = sampleLatestSticker(500, 900, 0, true);
  assert.equal(reduced.hidden, false);
  assert.equal(reduced.fold, 0);
  assert.equal(reduced.textShift, 0);
  assert.equal(reduced.tagBlur, 0);
  assert.equal(reduced.textBlur, 0);
  assert.equal(reduced.tagOpacity, 1);
  assert.equal(reduced.textOpacity, 1);
  assert.equal(reduced.marqueeRunning, false);
  assert.equal(sampleLatestSticker(900, 900, 1, true).hidden, true);
});

test("entry follows the source expo.out without a startup hold or endpoint snap", () => {
  const sourceEase = gsap.gsap.parseEase("expo.out");
  assert.equal(sampleLatestStickerEntrance(0), 0);
  let previous = 0;
  for (let ms = 1000 / 120; ms < LATEST_STICKER_ENTRY_MS; ms += 1000 / 120) {
    const entry = sampleLatestStickerEntrance(ms);
    assert.ok(Math.abs(entry - sourceEase(ms / LATEST_STICKER_ENTRY_MS)) < 1e-12);
    assert.ok(entry > previous);
    assert.ok(entry - previous < .12);
    previous = entry;
  }
  assert.equal(sampleLatestStickerEntrance(LATEST_STICKER_ENTRY_MS), 1);
  assert.ok(1 - previous < .001);
});

test("caption starts with the unroll and is readable within the first 200ms", () => {
  const early = sampleLatestSticker(0, 900, sampleLatestStickerEntrance(1000 / 60));
  assert.ok(early.tagOpacity > 0 && early.textOpacity > 0);
  const readable = sampleLatestSticker(0, 900, sampleLatestStickerEntrance(200));
  assert.equal(readable.tagOpacity, 1);
  assert.equal(readable.textOpacity, 1);
  assert.equal(readable.tagShift, 0);
  assert.equal(readable.textShift, 0);
  assert.ok(readable.fold > 0 && readable.fold < 1);
});

test("entry unfolds toward the upper right while printed coordinates remain pinned", () => {
  let previousArea = 0;
  for (let frame = 0; frame <= 144; frame++) {
    const entry = sampleLatestStickerEntrance(frame * 1000 / 120);
    const state = sampleLatestSticker(0, 900, entry);
    assert.equal(state.x, 0);
    assert.equal(state.y, 0);
    assert.equal(state.rotation, 0);
    assert.equal(state.opacity, 1);
    const shape = sampleLatestStickerFold(state.fold);
    assert.ok(area(shape.face) >= previousArea);
    if (entry > 0) assert.ok(shape.face.some(p => p.x === 0 && p.y === 225));
    previousArea = area(shape.face);
  }
  assert.deepEqual(sampleLatestSticker(0, 900, 1), sampleLatestSticker(0, 900));
});

test("scrolling during entry has no branch change where the two fold values cross", () => {
  const scrollY = 900 * .62 * .57; // the eased scroll fold is exactly one half
  const left = sampleLatestSticker(scrollY, 900, .4999).fold;
  const center = sampleLatestSticker(scrollY, 900, .5).fold;
  const right = sampleLatestSticker(scrollY, 900, .5001).fold;
  assert.ok(Math.abs((left - center) - (center - right)) < 1e-12);
  assert.ok(left > center && center > right);
});

test("retracting labels soften gradually and recover sharpness on reverse scroll", () => {
  const initial = sampleLatestSticker(0, 900);
  const textMid = sampleLatestSticker(900 * .62 * .085, 900);
  const tagMid = sampleLatestSticker(900 * .62 * .145, 900);
  assert.equal(initial.textBlur, 0);
  assert.equal(initial.tagOpacity, 1);
  assert.ok(textMid.textBlur > 0 && textMid.textBlur < 3);
  assert.ok(textMid.textOpacity > 0 && textMid.textOpacity < 1);
  assert.ok(tagMid.tagBlur > 0 && tagMid.tagBlur < 3.5);
  assert.ok(tagMid.tagOpacity > 0 && tagMid.tagOpacity < 1);
  const tucked = sampleLatestSticker(900 * .62 * .25, 900);
  assert.equal(tucked.textOpacity, 0);
  assert.equal(tucked.tagOpacity, 0);
  assert.deepEqual(sampleLatestSticker(0, 900), initial);
});

test("scroll peels the sheet into its corner without moving its screen anchor", () => {
  for (const height of [844, 900, 1080]) {
    for (const progress of [0, .15, .3, .5, .7, .9, 1]) {
      const state = sampleLatestSticker(progress * height * .62, height);
      assert.ok(state.x === 0 && state.y === 0 && state.rotation === 0);
    }
  }
});

test("the diagonal peel preserves the sheet area and shares the face/back hinge", () => {
  let previousArea = Infinity;
  for (const progress of [0, .1, .3, .5, .7, .9, 1]) {
    const shape = sampleLatestStickerFold(progress);
    const faceArea = area(shape.face);
    assert.ok(faceArea <= previousArea);
    assert.ok(Math.abs(faceArea + area(shape.folded) - 400 * 225) < .001);
    assert.ok([...shape.face, ...shape.folded].every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
    if(progress<1) {
      const common = shape.face.filter(p => shape.folded.some(q => Math.hypot(p.x-q.x,p.y-q.y)<.001));
      assert.ok(common.length >= 2, `disconnected fold at ${progress}`);
    }
    previousArea = faceArea;
  }
  assert.equal(previousArea, 0);
});

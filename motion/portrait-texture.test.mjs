import assert from "node:assert/strict";
import test from "node:test";
import { CANONICAL_PORTRAIT_SIZE, cleanPortraitOutlineAlpha, portraitPhotoOffset } from "../components/hero/portrait-texture.ts";
import { alphaRangeAtRow } from "../components/hero/interest-sprites.ts";

test("the replacement portraits use the exact old coordinate registration", () => {
  assert.deepEqual(CANONICAL_PORTRAIT_SIZE, { width: 1230, height: 1278 });
  assert.deepEqual(portraitPhotoOffset("neutral"), { x: 0, y: 18 });
  assert.deepEqual(portraitPhotoOffset("surprised"), { x: 74, y: 21 });
});

test("the tear edge samples the neighboring outline rows and clips the window at image edges", () => {
  const outline = {
    width: 5,
    height: 4,
    alpha: Uint8Array.of(
      0, 24, 50, 0, 0,
      23, 0, 50, 50, 0,
      0, 0, 0, 0, 255,
      0, 0, 0, 0, 0,
    ),
  };
  assert.deepEqual(alphaRangeAtRow(outline, 0, 24, 1), { left: 1 / 5, right: 4 / 5 });
  assert.deepEqual(alphaRangeAtRow(outline, 1, 24, 1), { left: 4 / 5, right: 1 });
  assert.equal(alphaRangeAtRow(outline, 1, 24, 0), null);
});

test("the sticker outline drops thresholded hair wisps without changing the photo alpha", () => {
  const width = 11;
  const height = 9;
  const alpha = new Uint8Array(width * height);
  for (let y = 2; y <= 6; y += 1) {
    for (let x = 2; x <= 6; x += 1) alpha[y * width + x] = 255;
  }
  for (let x = 7; x <= 10; x += 1) alpha[4 * width + x] = 220;
  alpha[4 * width + 7] = 90;

  const outline = cleanPortraitOutlineAlpha(alpha, width, height);
  assert.equal(alpha[4 * width + 7], 90);
  assert.equal(outline[4 * width + 6], 255);
  assert.equal(outline[4 * width + 8], 0);
  assert.equal(outline[4 * width + 10], 0);
});

test("the cleaned sticker edge rounds long row-boundary steps without losing the main silhouette", () => {
  const width = 150;
  const height = 500;
  const alpha = new Uint8Array(width * height);
  for (let y = 10; y < height - 10; y += 1) {
    const left = y < 250 ? 25 : 75;
    for (let x = left; x < left + 50; x += 1) alpha[y * width + x] = 255;
  }

  const outline = cleanPortraitOutlineAlpha(alpha, width, height);
  const leftAt = (row) => {
    for (let x = 0; x < width; x += 1) if (outline[row * width + x] >= 240) return x;
    return -1;
  };
  const before = leftAt(249);
  const after = leftAt(250);
  assert.ok(before >= 25 && before < 75);
  assert.ok(after > before && after < 75);
  assert.ok(after - before < 15);
  assert.ok(outline.some((coverage) => coverage > 0 && coverage < 255));
  assert.equal(outline[200 * width + 40], 255);
  assert.equal(outline[300 * width + 90], 255);
});

test("the smoothed outline returns to the raw narrow boundary at its bottom tip", () => {
  const width = 160;
  const height = 140;
  const alpha = new Uint8Array(width * height);
  for (let y = 20; y < 100; y += 1) {
    for (let x = 20; x < 140; x += 1) alpha[y * width + x] = 255;
  }
  for (let y = 100; y <= 105; y += 1) {
    const taper = y - 100;
    const left = 20 + taper * 8;
    const right = 140 - taper * 8;
    for (let x = left; x < right; x += 1) alpha[y * width + x] = 255;
  }

  const outline = cleanPortraitOutlineAlpha(alpha, width, height);
  const terminalWidth = Array.from(outline.slice(105 * width, 106 * width)).filter((coverage) => coverage >= 240).length;
  assert.ok(terminalWidth <= 42);
  assert.ok(terminalWidth >= 38);
});

test("connected narrow hair spikes do not become protruding sticker teeth", () => {
  const width = 600, height = 640;
  const alpha = new Uint8Array(width * height);
  for (let y = 60; y < 600; y++) for (let x = 100; x < 500; x++) alpha[y * width + x] = 255;
  for (let x = 80; x < 520; x++) alpha[200 * width + x] = 255;
  for (let y = 40; y < 60; y++) alpha[y * width + 340] = 255;
  const outline = cleanPortraitOutlineAlpha(alpha, width, height);
  assert.equal(outline[200 * width + 83], 0);
  assert.equal(outline[200 * width + 517], 0);
  assert.equal(outline[42 * width + 340], 0);
  assert.equal(outline[250 * width + 300], 255);
  assert.equal(alpha[42 * width + 340], 255, "the source portrait is not modified");
});

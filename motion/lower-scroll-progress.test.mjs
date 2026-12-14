import assert from "node:assert/strict";
import test from "node:test";
import { lowerRevealProgress } from "./lower-scroll-progress.ts";

test("a footer reveal finishes at reachable max scroll and reverses smoothly", () => {
  const viewportHeight = 720;
  const maxScroll = 10_000;
  const documentTop = maxScroll + 500;
  const start = maxScroll - viewportHeight * 0.52;
  const scrollPositions = [0, 0.25, 0.5, 0.75, 1].map((step) => start + step * (maxScroll - start));
  const forward = scrollPositions.map((scrollY) => lowerRevealProgress(documentTop, scrollY, viewportHeight, maxScroll));
  const backward = [...scrollPositions].reverse().map((scrollY) => lowerRevealProgress(documentTop, scrollY, viewportHeight, maxScroll));

  assert.ok(Math.abs(forward[0]) < 1e-12);
  assert.equal(forward.at(-1), 1);
  assert.ok(forward.every((progress, index) => index === 0 || progress >= forward[index - 1]));
  assert.deepEqual(backward, [...forward].reverse());
});

test("the About heading completes before the measured desktop scroll position", () => {
  const documentTop = 3_388;
  const viewportHeight = 720;
  const maxScroll = 10_000;
  const scrollY = 3_024;
  const defaultProgress = lowerRevealProgress(documentTop, scrollY, viewportHeight, maxScroll);
  const aboutHeadingProgress = lowerRevealProgress(documentTop, scrollY, viewportHeight, maxScroll, 0.55);

  assert.ok(defaultProgress < 1);
  assert.equal(aboutHeadingProgress, 1);
  assert.equal(lowerRevealProgress(documentTop, 2_992, viewportHeight, maxScroll, 0.55), 1);
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  LOADER_SHOW_GRACE_MS, mayStartIntro, sampleLoadingPercent,
  shouldShowLoader,
} from "./loading-progress.ts";

test("loading progress follows settled resources and reserves 100 for the terminal ready state", () => {
  assert.equal(sampleLoadingPercent(0, 16), 0);
  assert.equal(sampleLoadingPercent(8, 16), 49);
  assert.equal(sampleLoadingPercent(16, 16), 99);
  assert.equal(sampleLoadingPercent(16, 16, true), 100);
  assert.equal(sampleLoadingPercent(Number.NaN, 0), 0);
});

test("ready resources skip the loader, while genuinely pending resources appear after a short grace", () => {
  assert.equal(LOADER_SHOW_GRACE_MS, 120);
  assert.equal(shouldShowLoader(false, 1200), false);
  assert.equal(shouldShowLoader(true, 119), false);
  assert.equal(shouldShowLoader(true, 120), true);
  assert.equal(shouldShowLoader(true, Number.NaN), false);
  assert.equal(mayStartIntro(true, 0), true);
  assert.equal(mayStartIntro(false, 1200), false);
});

test("a settled fallback error is terminal and keeps the number suppressed", () => {
  const resourcesPending = false;
  assert.equal(shouldShowLoader(resourcesPending, 1200), false);
  assert.equal(sampleLoadingPercent(24, 24, true), 100);
});

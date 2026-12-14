import assert from "node:assert/strict";
import test from "node:test";
import { resolveHeroHotspotFocusRect } from "./hero-hotspot-focus.ts";

test("short but exposed props keep a 46px keyboard target extending upward", () => {
  for (const exposedHeight of [24, 35]) {
    const bounds = { left: 100, top: 100, right: 138, bottom: 150 };
    const tearY = bounds.top + exposedHeight;
    const rect = resolveHeroHotspotFocusRect(bounds, [tearY, tearY + 1], [tearY, tearY + 1]);

    assert.ok(rect, `${exposedHeight}px of the sprite remains visible`);
    assert.equal(rect.height, 46);
    assert.ok(rect.top < bounds.top, "the short target extends upward from the visible prop");
  }
});

test("props with no exposed pixels do not get a keyboard target", () => {
  const bounds = { left: 100, top: 100, right: 138, bottom: 150 };
  assert.equal(resolveHeroHotspotFocusRect(bounds, [99, 100]), null);
});

test("the whole focus ring stays above the earliest forehead tear across the focus width", () => {
  const bounds = { left: 100, top: 100, right: 138, bottom: 150 };
  const focusTearSamples = [134, 129, 132, 130];
  const rect = resolveHeroHotspotFocusRect(bounds, [136, 138], focusTearSamples);

  assert.ok(rect);
  assert.ok(rect.bottom + 7 <= Math.min(...focusTearSamples), "3px outline + 4px offset stays above the forehead");
});

test("normal-size props retain their natural bounds when they clear the tear", () => {
  const bounds = { left: 100, top: 100, right: 170, bottom: 160 };
  const rect = resolveHeroHotspotFocusRect(bounds, [180, 182], [181, 180]);

  assert.deepEqual(rect, { left: 100, top: 100, width: 70, height: 60, bottom: 160 });
});

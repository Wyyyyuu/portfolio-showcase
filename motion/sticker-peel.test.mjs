import assert from "node:assert/strict";
import test from "node:test";
import { analyzeStickerAlpha, projectStickerDistance, sampleStickerCurl, sampleStickerPeelFront } from "./sticker-peel.ts";

test("peel anchor and range follow the lower-left visible alpha silhouette", () => {
  const width = 8;
  const height = 8;
  const alpha = new Uint8Array(width * height);
  alpha[6 * width + 2] = 255;
  alpha[2 * width + 5] = 255;
  const silhouette = analyzeStickerAlpha(alpha, width, height);
  assert.equal(silhouette.minDistance, 3);
  assert.equal(silhouette.maxDistance, 10);
  assert.equal(silhouette.originX, 2 / width);
  assert.equal(silhouette.originY, 1 / height);
  const scale = 2;
  const projected = {
    ...silhouette,
    minDistance: projectStickerDistance(silhouette.minDistance, scale),
    maxDistance: projectStickerDistance(silhouette.maxDistance, scale),
  };
  assert.ok(Math.abs(projected.minDistance - 3 * scale / Math.SQRT2) < 1e-12);
  assert.equal(sampleStickerPeelFront(0, projected, 10), projected.minDistance);
  assert.ok(Math.abs(sampleStickerPeelFront(0.5, projected, 10) - (projected.minDistance + 0.25 * (projected.maxDistance - projected.minDistance + 16))) < 1e-12);
  assert.ok(Math.abs(sampleStickerPeelFront(1, projected, 10) - (projected.maxDistance + 16)) < 1e-12);
});

test("diagonal curl is static before contact and continuous through its half-turn", () => {
  const curlDepth = 120;
  assert.deepEqual(sampleStickerCurl(0, curlDepth), { angle: 0, offset: 0, depth: 0, flipped: false });
  const before = sampleStickerCurl(curlDepth - 0.001, curlDepth);
  const at = sampleStickerCurl(curlDepth, curlDepth);
  const after = sampleStickerCurl(curlDepth + 0.001, curlDepth);
  assert.ok(at.flipped);
  assert.ok(Math.abs(before.offset - at.offset) < 0.003);
  assert.ok(Math.abs(after.offset - at.offset) < 0.003);
  assert.ok(Math.abs(before.depth - at.depth) < 0.003);
  assert.ok(Math.abs(after.depth - at.depth) < 0.001);
  assert.equal(sampleStickerCurl(curlDepth * 1.5, curlDepth).depth, 2 * curlDepth / Math.PI);
});

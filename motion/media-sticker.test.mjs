import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MEDIA_CARD_ENTRY_END_MS, MEDIA_CARD_FOLD_MS, mediaCardFoldTarget,
  mediaCardEntryDelay, sampleMediaCardCorner, sampleMediaCardFoldTransition,
  sampleMediaScrollDirection,
} from './media-sticker.ts';
import { MEDIA_ENTRY_DURATION_MS, MEDIA_ENTRY_STAGGER_MS } from './media-scene.ts';

test('cards fan out with the same timing as the media props', () => {
  assert.deepEqual([0, 1, 2, 3].map(mediaCardEntryDelay), [0, 100, 200, 300]);
  assert.equal(mediaCardEntryDelay(-1), 0);
  assert.equal(MEDIA_CARD_ENTRY_END_MS, MEDIA_ENTRY_DURATION_MS + 3 * MEDIA_ENTRY_STAGGER_MS);
  assert.equal(MEDIA_CARD_ENTRY_END_MS, 1191);
});

test('scroll noise is accumulated without direction chatter and reverse input changes the target', () => {
  assert.deepEqual(sampleMediaScrollDirection(100, 100.8, 1), {anchorY:100,direction:1});
  assert.deepEqual(sampleMediaScrollDirection(100, 99.2, 1), {anchorY:100,direction:1});
  assert.deepEqual(sampleMediaScrollDirection(100, 98, 1), {anchorY:100,direction:1});
  assert.deepEqual(sampleMediaScrollDirection(100, 102.2, 1), {anchorY:102.2,direction:1});
  assert.equal(sampleMediaScrollDirection(102.2, 98, 1).direction, -1);
  assert.ok(mediaCardFoldTarget(1) < mediaCardFoldTarget(0));
  assert.ok(mediaCardFoldTarget(-1) > mediaCardFoldTarget(0));
});

test('fold reverses from its current shape without snapping, then stops exactly at its target', () => {
  const down = mediaCardFoldTarget(1), up = mediaCardFoldTarget(-1);
  const mid = sampleMediaCardFoldTransition(1, down, 180);
  assert.equal(sampleMediaCardFoldTransition(mid, up, 0), mid);
  assert.ok(sampleMediaCardFoldTransition(mid, up, 16) > mid);
  assert.equal(sampleMediaCardFoldTransition(mid, up, MEDIA_CARD_FOLD_MS), up);
  assert.equal(sampleMediaCardFoldTransition(up, down, MEDIA_CARD_FOLD_MS), down);
});

test('the curled back and cutout share the pinned corner and stay bounded for either scroll direction', () => {
  const down = sampleMediaCardCorner(mediaCardFoldTarget(1));
  const up = sampleMediaCardCorner(mediaCardFoldTarget(-1));
  assert.notEqual(down.facePath, up.facePath);
  for (const corner of [down, up, sampleMediaCardCorner(NaN)]) {
    assert.match(corner.foldTransform, /^translate\(340 192\) scale\([\d.]+\) translate\(-340 -192\)$/);
    assert.ok(!corner.facePath.includes('NaN'));
    const points = corner.facePath.match(/-?\d*\.?\d+/g).map(Number);
    assert.ok(points.every(p => p >= 0 && p <= 1));
  }
});

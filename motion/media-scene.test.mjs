import assert from 'node:assert/strict';
import test from 'node:test';
import {
  sampleMediaYaw, MEDIA_ENTRY_DURATION_MS, MEDIA_ENTRY_END_MS, MEDIA_ENTRY_STAGGER_MS,
  MEDIA_ENTRY_TRAVEL_PX, mediaEntryDelay,
} from './media-scene.ts';

test('media yaw spans the entire viewport crossing, including the trailing 65% of the stage', () => {
  for (const [height, viewport] of [[650, 900], [550, 844]]) {
    assert.equal(sampleMediaYaw(viewport, height, viewport), -22.5);
    assert.equal(sampleMediaYaw((viewport - height) / 2, height, viewport), 0);
    assert.equal(sampleMediaYaw(-height, height, viewport), 22.5);
    assert.ok(sampleMediaYaw(-.35 * height, height, viewport) < 22.5);
    assert.equal(sampleMediaYaw(viewport * 2, height, viewport), -22.5);
    assert.equal(sampleMediaYaw(-height * 2, height, viewport), 22.5);
  }
});

test('scroll reversal returns to identical poses without accumulated drift', () => {
  const tops = [900, 650, 125, -50, -400, -650];
  const poses = tops.map(top => sampleMediaYaw(top, 650, 900));
  assert.deepEqual(tops.reverse().map(top => sampleMediaYaw(top, 650, 900)).reverse(), poses);
});

test('the positional entrance uses the reference timing and retains a visible travel distance', () => {
  assert.equal(MEDIA_ENTRY_DURATION_MS, 891);
  assert.deepEqual([0, 1, 2].map(mediaEntryDelay), [0, 100, 200]);
  assert.equal(MEDIA_ENTRY_END_MS, MEDIA_ENTRY_DURATION_MS + 2 * MEDIA_ENTRY_STAGGER_MS);
  assert.equal(MEDIA_ENTRY_END_MS, 1091);
  assert.ok(MEDIA_ENTRY_TRAVEL_PX >= 48 && MEDIA_ENTRY_TRAVEL_PX <= 80);
  assert.equal(mediaEntryDelay(-1), 0);
});

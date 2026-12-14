import assert from "node:assert/strict";
import test from "node:test";
import {
  HERO_INTEREST_ACTIVE_LIFT_DESKTOP_PX,
  HERO_INTEREST_IDLE_LIFT_DESKTOP_PX,
  HERO_INTEREST_MOTION_CYCLE_MS,
  HERO_INTEREST_MOTION_RISE_MS,
  HERO_INTEREST_MOTION_STAGGER_MS,
  sampleHeroInterestMotion,
} from "./hero-interest-motion.ts";

test("props rise and fall individually in the same order", () => {
  const peak = HERO_INTEREST_IDLE_LIFT_DESKTOP_PX;
  const first = sampleHeroInterestMotion({ nowMs: 100 }).idleLiftsPx;
  assert.ok(first[0] > 0 && first[0] < peak);
  assert.deepEqual(first.slice(1), [0, 0]);
  const secondPeak = sampleHeroInterestMotion({ nowMs: HERO_INTEREST_MOTION_RISE_MS + HERO_INTEREST_MOTION_STAGGER_MS }).idleLiftsPx;
  assert.equal(secondPeak[1], peak);
  assert.ok(secondPeak[0] < peak && secondPeak[2] < peak);
  const firstRest = sampleHeroInterestMotion({ nowMs: HERO_INTEREST_MOTION_RISE_MS * 2 }).idleLiftsPx;
  assert.equal(firstRest[0], 0);
  assert.ok(firstRest[2] > firstRest[1] && firstRest[1] > 0);
});

test("the wave stays at rest before its resume time and repeats after a pause", () => {
  assert.equal(HERO_INTEREST_MOTION_CYCLE_MS, 2200);
  assert.deepEqual(sampleHeroInterestMotion({ nowMs: 100, cycleStartMs: 2000 }).idleLiftsPx, [0, 0, 0]);
  assert.deepEqual(sampleHeroInterestMotion({ nowMs: HERO_INTEREST_MOTION_CYCLE_MS }).idleLiftsPx, [0, 0, 0]);
  const first = sampleHeroInterestMotion({ nowMs: 100 });
  const repeated = sampleHeroInterestMotion({ nowMs: HERO_INTEREST_MOTION_CYCLE_MS + 100 });
  assert.deepEqual(repeated.idleLiftsPx, first.idleLiftsPx);
});

test("Codex is excluded from idle and active motion", () => {
  const sample = sampleHeroInterestMotion({ nowMs: 100, selectedIndex: 3, hoveredIndex: 3 });
  assert.equal(sample.idleLiftsPx.length, 3);
  assert.ok(sample.idleLiftsPx[0] > 0, "coding selection does not pause the supported sequence");
  assert.deepEqual(sample.activeLiftsPx, [0, 0, 0]);
});

test("interaction and inactive states pause the automatic sequence", () => {
  for (const options of [
    { selectedIndex: 1 }, { hoveredIndex: 1 }, { focusedIndex: 1 },
    { smallViewport: true }, { reducedMotion: true }, { visible: false }, { offscreen: true },
    { heroActive: false }, { introComplete: false }, { paused: true },
  ]) {
    const sample = sampleHeroInterestMotion({ nowMs: HERO_INTEREST_MOTION_RISE_MS, ...options });
    assert.equal(sample.idleEnabled, false);
    assert.deepEqual(sample.idleLiftsPx, [0, 0, 0]);
  }
  assert.equal(sampleHeroInterestMotion({ nowMs: 0, selectedIndex: 1 }).activeLiftsPx[1], HERO_INTEREST_ACTIVE_LIFT_DESKTOP_PX);
});

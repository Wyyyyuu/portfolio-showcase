import assert from "node:assert/strict";
import test from "node:test";
import {
  advancePaperFlutter,
  createPaperFlutterState,
  drivePaperFlutter,
  estimatePaperScrollVelocity,
  samplePaperIdleFlutter,
} from "./paper-flutter.ts";

const angularFrequency = 6.2 * Math.PI * 2;
const springEnergy = (state) => Math.hypot(
  state.displacementPx,
  state.velocityPxPerSecond / angularFrequency,
);

test("scroll speed drives a bounded 6 Hz flutter at desktop and mobile scales", () => {
  const desktop = drivePaperFlutter(createPaperFlutterState(), 2200, 0, 3);
  const mobile = drivePaperFlutter(createPaperFlutterState(), 900, 0, 1.5);

  assert.ok(desktop.active);
  assert.ok(springEnergy(desktop.state) <= 3.001);
  assert.ok(mobile.active);
  assert.ok(springEnergy(mobile.state) <= 1.5 + 0.001);

  const firstQuarter = advancePaperFlutter(desktop.state, 40, 3);
  const thirdQuarter = advancePaperFlutter(desktop.state, 120, 3);
  assert.ok(firstQuarter.offsetPx > 0);
  assert.ok(thirdQuarter.offsetPx < 0);
  assert.ok(Math.abs(firstQuarter.offsetPx) <= 3);
  assert.ok(Math.abs(thirdQuarter.offsetPx) <= 3);
});

test("the spring loses energy after scrolling stops and becomes inactive within 0.8 seconds", () => {
  let state = drivePaperFlutter(createPaperFlutterState(), 1300, 0, 3).state;
  const energyAtRelease = springEnergy(state);
  let lastActiveTime = 0;

  for (let timeMs = 16; timeMs <= 800; timeMs += 16) {
    const sample = advancePaperFlutter(state, timeMs, 3);
    state = sample.state;
    if (sample.active) lastActiveTime = timeMs;
  }

  assert.ok(lastActiveTime > 0 && lastActiveTime < 800);
  assert.ok(springEnergy(state) < energyAtRelease);
  assert.equal(advancePaperFlutter(state, 1000, 3).active, false);
  assert.equal(advancePaperFlutter(state, 2000, 3).active, false);
});

test("invalid or oversized inputs fail closed within the requested amplitude", () => {
  const largeState = {
    displacementPx: 100,
    velocityPxPerSecond: 10000,
    timeMs: 20,
  };
  const bounded = advancePaperFlutter(largeState, 20, 1.5);
  const invalid = drivePaperFlutter(createPaperFlutterState(), Number.NaN, 0, 0);

  assert.ok(Math.abs(bounded.offsetPx) <= 1.5);
  assert.ok(springEnergy(bounded.state) <= 1.501);
  assert.equal(invalid.active, false);
  assert.equal(invalid.offsetPx, 0);
});

test("the first scroll after idle keeps a useful velocity sample", () => {
  assert.equal(estimatePaperScrollVelocity(0, 80, 5000), 1000);
  assert.equal(estimatePaperScrollVelocity(0, 16, 2), 1000);
  assert.equal(estimatePaperScrollVelocity(100, 116, 32), 500);
  assert.equal(estimatePaperScrollVelocity(100, 100, 5000), 0);
  assert.equal(estimatePaperScrollVelocity(0, 80, Number.NaN), 0);
});

test("idle flutter is multi-rate, bounded, and gated off with the visible curl", () => {
  const desktop = Array.from({ length: 100 }, (_, index) =>
    samplePaperIdleFlutter(index * 20, 1.2, true).offsetPx,
  );
  const mobile = Array.from({ length: 100 }, (_, index) =>
    samplePaperIdleFlutter(index * 20, 0.6, true).offsetPx,
  );

  assert.ok(Math.max(...desktop) <= 1.2);
  assert.ok(Math.min(...desktop) >= -1.2);
  assert.ok(Math.max(...mobile) <= 0.6);
  assert.ok(Math.min(...mobile) >= -0.6);
  assert.ok(Math.max(...desktop) - Math.min(...desktop) > 1.5);
  assert.ok(new Set(desktop.slice(0, 30)).size > 25);
  assert.deepEqual(samplePaperIdleFlutter(120, 1.2, false), { offsetPx: 0, active: false });
  assert.deepEqual(samplePaperIdleFlutter(Number.NaN, 1.2, true), { offsetPx: 0, active: false });
});

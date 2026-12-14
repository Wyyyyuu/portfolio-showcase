import assert from "node:assert/strict";
import test from "node:test";
import { sampleSectionPaper } from "./section-paper.ts";
import { advancePaperFlutter, createPaperFlutterState } from "./paper-flutter.ts";
import { sampleSectionPaperPointerImpulse } from "./section-paper-pointer.ts";

function pointerOverSheet(frame, pageOffsetY, timeMs = 100) {
  const row = Math.floor(frame.sheetSidePoints.length * .35);
  const a = frame.sheetSidePoints[row];
  const b = frame.rollReturnPoints[row];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + pageOffsetY, timeMs };
}

test("pointer impulses follow the translated loose sheet in either direction", () => {
  for (const direction of ["left", "right"]) {
    const frame = sampleSectionPaper(.38, 1440, 900, direction);
    for (const pageOffsetY of [-350, 0, 480]) {
      const current = pointerOverSheet(frame, pageOffsetY);
      const previous = { ...current, x: current.x - 16, timeMs: 84 };
      assert.equal(sampleSectionPaperPointerImpulse(previous, current, frame, pageOffsetY), 38.4);
      const far = { ...current, x: -300 };
      assert.equal(sampleSectionPaperPointerImpulse({ ...far, x: -316, timeMs: 84 }, far, frame, pageOffsetY), 0);
      assert.equal(sampleSectionPaperPointerImpulse(null, current, frame, pageOffsetY), 0);
      assert.equal(sampleSectionPaperPointerImpulse({ ...previous, timeMs: -500 }, current, frame, pageOffsetY), 0);
      assert.equal(sampleSectionPaperPointerImpulse(current, { ...current, timeMs: 116 }, frame, pageOffsetY), 0);
      assert.equal(sampleSectionPaperPointerImpulse(previous, current, null, pageOffsetY), 0);
      assert.equal(sampleSectionPaperPointerImpulse(previous, current, sampleSectionPaper(1, 1440, 900, direction), pageOffsetY), 0);
    }
  }
});

test("repeated mouse impulses stay bounded, preserve the seam, and return to rest", () => {
  let state = createPaperFlutterState();
  const still = sampleSectionPaper(.38, 1440, 900, "left");
  for (let timeMs = 16; timeMs <= 400; timeMs += 16) {
    const current = pointerOverSheet(still, 150, timeMs);
    const previous = { ...current, x: current.x - 100, timeMs: timeMs - 16 };
    const impulse = sampleSectionPaperPointerImpulse(previous, current, still, 150);
    const advanced = advancePaperFlutter(state, timeMs, 2.2);
    const sample = advancePaperFlutter({ ...advanced.state, velocityPxPerSecond: advanced.state.velocityPxPerSecond + impulse }, timeMs, 2.2);
    state = sample.state;
    assert.ok(Math.abs(sample.offsetPx) <= 2.2);
    const moved = sampleSectionPaper(.38, 1440, 900, "left", sample.offsetPx);
    assert.deepEqual(moved.edgePoints, still.edgePoints);
    assert.equal(moved.fiberBandPath, still.fiberBandPath);
    assert.deepEqual(moved.sheetSidePoints[0], still.sheetSidePoints[0]);
  }
  const resting = advancePaperFlutter(state, 1800, 2.2);
  assert.equal(resting.offsetPx, 0);
  assert.equal(resting.active, false);
  assert.deepEqual(sampleSectionPaper(.38, 1440, 900, "left", resting.offsetPx), still);
});

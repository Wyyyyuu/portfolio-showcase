import assert from "node:assert/strict";
import test from "node:test";
import { sampleJourneyProgress, segmentProgress } from "./progress.ts";
import { buildTearCoverPolygon, sampleTearEdge } from "./tear-edge.ts";

test("ordinary viewport scroll reveals the lower face before the diagonal peel", () => {
  const expected = sampleJourneyProgress(0.37);
  assert.deepEqual(sampleJourneyProgress(0.37), expected);
  assert.ok(sampleJourneyProgress(0.3).faceReveal > 0.7);
  assert.equal(sampleJourneyProgress(0.49).paperOne, 0);
  assert.equal(sampleJourneyProgress(0.5).paperProgress, 0);
  assert.ok(Math.abs(sampleJourneyProgress(0.7).paperProgress - 0.5) < 1e-9);
  assert.equal(sampleJourneyProgress(0.9).paperProgress, 1);
  assert.equal(sampleJourneyProgress(0.91).activeScene, "interest");
  assert.equal(sampleJourneyProgress(1).activeScene, "about");
});

test("lower-face reveal finishes before diagonal sticker peel and chapters hand off vertically", () => {
  const beforePeel = sampleJourneyProgress(0.499);
  const peelStart = sampleJourneyProgress(0.5);
  const peelMiddle = sampleJourneyProgress(0.7);
  const interest = sampleJourneyProgress(0.9);
  const aboutHandoff = sampleJourneyProgress(0.95);
  const about = sampleJourneyProgress(1);
  assert.equal(beforePeel.faceReveal, 1);
  assert.equal(peelStart.faceReveal, 1);
  assert.equal(peelStart.transition, 1);
  assert.equal(peelStart.paperProgress, 0);
  assert.ok(Math.abs(peelMiddle.paperProgress - 0.5) < 1e-9);
  assert.equal(interest.activeScene, "interest");
  assert.equal(interest.transition, 0);
  assert.equal(aboutHandoff.activeScene, "interest");
  assert.equal(aboutHandoff.transition, 0);
  assert.equal(about.activeScene, "about");
  assert.equal(about.transition, 0);
  assert.equal(sampleJourneyProgress(0.7).paperProgress, sampleJourneyProgress(0.7).paperOne);
});

test("mobile face peel stays in view and recomputes identically when scrolling backward", () => {
  const start = sampleJourneyProgress(0.16, "mobile");
  const middle = sampleJourneyProgress(0.34, "mobile");
  const end = sampleJourneyProgress(0.52, "mobile");
  assert.equal(start.paperOne, 0);
  assert.equal(start.transition, 1);
  assert.equal(start.activeScene, "hero");
  assert.ok(Math.abs(middle.paperOne - 0.5) < 1e-9);
  assert.equal(middle.transition, 1);
  assert.equal(end.paperOne, 1);
  assert.equal(end.transition, 0);
  assert.equal(end.activeScene, "interest");
  assert.deepEqual(sampleJourneyProgress(0.34, "mobile"), middle);
  assert.equal(sampleJourneyProgress(0.16).paperOne, 0);
  assert.ok(Math.abs(sampleJourneyProgress(0.52).paperOne - 0.05) < 1e-9);
});

test("invalid and reversed progress segments resolve to zero", () => {
  assert.equal(segmentProgress(Number.NaN, 0, 1), 0);
  assert.equal(segmentProgress(0.4, 1, 0), 0);
  assert.equal(segmentProgress(4, 0, 1), 1);
});

test("tear edge is stable, bounded, and mirrors across transition directions", () => {
  const right = sampleTearEdge(0.43, 1, 1440, 0.47);
  const repeated = sampleTearEdge(0.43, 1, 1440, 0.47);
  const left = sampleTearEdge(0.43, -1, 1440, 0.47);
  assert.equal(right, repeated);
  assert.ok(right >= 0 && right <= 1440);
  assert.ok(Math.abs(right + left - 1440) < 0.001);
  assert.match(buildTearCoverPolygon(0.5, 1, 1440, 900), /^polygon\(/);
});

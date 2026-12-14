import assert from "node:assert/strict";
import test from "node:test";
import { activeGazePointer, clearGazeActivity, GAZE_IDLE_DELAY_MS, recordGazeMovement } from "./gaze-idle.ts";

test("gaze returns to neutral at the idle deadline without real pointer movement", () => {
  let activity = recordGazeMovement(clearGazeActivity(), { x: 120, y: 80 }, 500);
  assert.deepEqual(activeGazePointer(activity, 500 + GAZE_IDLE_DELAY_MS - 1), { x: 120, y: 80 });
  assert.equal(activeGazePointer(activity, 500 + GAZE_IDLE_DELAY_MS), null);
});

test("scroll and redraw sampling do not renew an expired gaze; new movement does", () => {
  let activity = recordGazeMovement(clearGazeActivity(), { x: 120, y: 80 }, 500);
  const scrollSample = activeGazePointer(activity, 1600);
  const resizeSample = activeGazePointer(activity, 1750);
  assert.equal(scrollSample, null);
  assert.equal(resizeSample, null);
  activity = recordGazeMovement(activity, { x: 121, y: 80 }, 1800);
  assert.deepEqual(activeGazePointer(activity, 1800), { x: 121, y: 80 });
  assert.equal(activeGazePointer(activity, 2800), null);
});

test("same-position events after expiry do not reactivate or extend the real-movement deadline", () => {
  const first = recordGazeMovement(clearGazeActivity(), { x: 120, y: 80 }, 500);
  assert.equal(activeGazePointer(first, 1500), null);
  const repeated = recordGazeMovement(first, { x: 120, y: 80 }, 1600);
  assert.equal(repeated, first);
  assert.equal(activeGazePointer(repeated, 1600), null);
});

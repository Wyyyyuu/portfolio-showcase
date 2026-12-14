import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { selectGaze } from "./gaze.ts";

const rect = { left: 100, top: 100, width: 500, height: 500 };
const calibration = {
  gazeOrigin: { x: 0.5171, y: 0.5767 },
  noseCenter: { x: 0.5171, y: 0.6095 },
  noseRadius: { x: 0.0244, y: 0.0203 },
  neutralRadius: 0.012,
  directionHysteresisDegrees: 6,
  noseExitScale: 1.25,
};
const pointerAt = (u, v) => ({ x: rect.left + u * rect.width, y: rect.top + v * rect.height });

test("selects all eight directions in screen-coordinate order", () => {
  const center = calibration.gazeOrigin;
  const distance = 0.12;
  const targets = [
    ["right", 0],
    ["down-right", 45],
    ["down", 90],
    ["down-left", 135],
    ["left", 180],
    ["up-left", 225],
    ["up", 270],
    ["up-right", 315],
  ];

  for (const [state, degrees] of targets) {
    const angle = (degrees * Math.PI) / 180;
    const actual = selectGaze(
      pointerAt(center.x + Math.cos(angle) * distance, center.y + Math.sin(angle) * distance),
      rect,
      calibration,
      "neutral",
      true,
    );
    assert.equal(actual, state);
  }
});

test("nose ellipse wins over neutral and has a wider cross exit band", () => {
  const inside = pointerAt(calibration.noseCenter.x, calibration.noseCenter.y);
  assert.equal(selectGaze(inside, rect, calibration, "neutral", true), "cross");
  const exitRing = pointerAt(calibration.noseCenter.x + calibration.noseRadius.x * 1.1, calibration.noseCenter.y);
  assert.equal(selectGaze(exitRing, rect, calibration, "cross", true), "cross");
  assert.notEqual(selectGaze(exitRing, rect, calibration, "neutral", true), "cross");
});

test("direction hysteresis holds a sector edge but switches after leaving it", () => {
  const origin = calibration.gazeOrigin;
  const nearBoundary = (degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return pointerAt(origin.x + 0.16 * Math.cos(angle), origin.y + 0.16 * Math.sin(angle));
  };
  assert.equal(selectGaze(nearBoundary(25), rect, calibration, "right", true), "right");
  assert.equal(selectGaze(nearBoundary(30), rect, calibration, "right", true), "down-right");
  assert.equal(selectGaze(nearBoundary(359), rect, calibration, "right", true), "right");
});

test("invalid geometry and disabled input return neutral", () => {
  assert.equal(selectGaze({ x: 1, y: 2 }, rect, calibration, "left", false), "neutral");
  assert.equal(selectGaze({ x: Number.NaN, y: 2 }, rect, calibration, "left", true), "neutral");
  assert.equal(selectGaze({ x: 1, y: 2 }, { ...rect, width: 0 }, calibration, "left", true), "neutral");
});

test("repeated pointer samples preserve a stable state", () => {
  const pointer = pointerAt(0.79, 0.29);
  const first = selectGaze(pointer, rect, calibration, "neutral", true);
  assert.equal(first, "up-right");
  assert.equal(selectGaze(pointer, rect, calibration, first, true), first);
});

test("layout movement cannot redirect a stationary pointer or reactivate neutral gaze", () => {
  const pointer = pointerAt(0.79, 0.29);
  const first = selectGaze(pointer, rect, calibration, "neutral", true);
  const shiftedFace = { ...rect, left: rect.left + 400 };
  assert.equal(selectGaze(pointer, shiftedFace, calibration, first, true, false), first);
  assert.equal(selectGaze(pointer, shiftedFace, calibration, "neutral", true, false), "neutral");
  assert.equal(selectGaze(pointer, shiftedFace, calibration, first, false, false), "neutral");
  assert.equal(selectGaze(pointer, shiftedFace, calibration, first, true, true), "up-left");
});

test("production nose hotspot covers the bridge and nose tip at compact and desktop sizes", () => {
  const { eyeRegion } = JSON.parse(readFileSync(new URL("../public/images/gaze/manifest.json", import.meta.url), "utf8"));
  const actualCalibration = { ...calibration, noseCenter: eyeRegion.noseCenterNormalized, noseRadius: eyeRegion.noseRadiusNormalized };
  for (const width of [400, 1180]) {
    const face = { left: 70, top: -20, width, height: width * 1278 / 1230 };
    const atSource = (x, y) => ({ x: face.left + x / 1230 * face.width, y: face.top + y / 1278 * face.height });
    for (const [x, y] of [[636.5, 779], [600, 850], [676, 850], [636.5, 925]]) {
      assert.equal(selectGaze(atSource(x, y), face, actualCalibration, "neutral", true), "cross");
    }
    for (const [x, y] of [[490, 734], [783, 740], [636.5, 650], [740, 850]]) {
      assert.notEqual(selectGaze(atSource(x, y), face, actualCalibration, "neutral", true), "cross");
    }
    assert.equal(selectGaze(atSource(705, 850), face, actualCalibration, "cross", true), "cross");
    assert.notEqual(selectGaze(atSource(720, 850), face, actualCalibration, "cross", true), "cross");
  }
});

function productionFixture(width) {
  const { eyeRegion } = JSON.parse(readFileSync(new URL("../public/images/gaze/manifest.json", import.meta.url), "utf8"));
  const config = {
    ...calibration,
    gazeOrigin: eyeRegion.gazeOriginNormalized,
    noseCenter: eyeRegion.noseCenterNormalized,
    noseRadius: eyeRegion.noseRadiusNormalized,
    bridgeRadius: eyeRegion.bridgeRadiusNormalized,
    lowerDirectionZone: eyeRegion.lowerDirectionZoneNormalized,
  };
  const face = { left: 70, top: -20, width, height: width * 1278 / 1230 };
  const select = (x, y, previous = "neutral", moved = true) => selectGaze(
    { x: face.left + x / 1230 * face.width, y: face.top + y / 1278 * face.height },
    face, config, previous, true, moved,
  );
  return select;
}

test("lower corner targets are diagonal even when horizontally far from the face", () => {
  for (const width of [400, 1180]) {
    const select = productionFixture(width);
    for (const x of [-200, 100, 490]) {
      assert.equal(select(x, 800, "left"), "down-left");
      assert.equal(select(x, 850, "down"), "down-left");
    }
    for (const x of [783, 1100, 1500]) {
      assert.equal(select(x, 800, "right"), "down-right");
      assert.equal(select(x, 850, "down"), "down-right");
    }
    assert.equal(select(636.5, 1020), "down");
    assert.equal(select(100, 737, "down-left"), "left");
    assert.equal(select(1100, 737, "down-right"), "right");
  }
});

test("the gap between the eyes triggers cross without capturing the eyes or forehead", () => {
  for (const width of [400, 1180]) {
    const select = productionFixture(width);
    for (const [x, y] of [[565, 737], [636.5, 715], [705, 740], [636.5, 780], [636.5, 850]]) {
      for (const previous of ["neutral", "down-left", "down-right", "up"]) {
        assert.equal(select(x, y, previous), "cross");
      }
    }
    for (const [x, y] of [[490, 734], [783, 740], [636.5, 650], [490, 830], [783, 830]]) {
      assert.notEqual(select(x, y, "cross"), "cross");
    }
    assert.equal(select(636.5, 737, "neutral", false), "neutral");
  }
});

test("lower-row boundaries have a small exit buffer without sticking to horizontal gaze", () => {
  const select = productionFixture(1180);
  assert.equal(select(200, 777, "left"), "down-left");
  assert.equal(select(200, 770, "down-left"), "down-left");
  assert.equal(select(200, 760, "down-left"), "left");
  assert.equal(select(1073, 777, "right"), "down-right");
  assert.equal(select(1073, 770, "down-right"), "down-right");
  assert.equal(select(1073, 760, "down-right"), "right");
});

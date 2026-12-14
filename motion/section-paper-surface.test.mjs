import assert from "node:assert/strict";
import test from "node:test";
import { sampleSectionPaper } from "./section-paper.ts";
import {
  SECTION_PAPER_SURFACE_ACROSS_SEGMENTS,
  sampleSectionPaperSurface,
  updateSectionPaperSurfaceData,
} from "./section-paper-surface.ts";

function finiteArray(values) {
  return [...values].every(Number.isFinite);
}

test("the opening and closing fold has no inverted triangles or zero tip normals", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      for (const progress of [.0025, .005, .01, .03, .05, .08, .1, .16, .26, .5, .8, .85, .87, .9, .91, .925]) {
        const frame = sampleSectionPaper(progress, width, height, direction);
        const surface = sampleSectionPaperSurface(frame, width, height);
        if (!frame.sheetPath) {
          assert.equal(surface.valid, false);
          continue;
        }
        assert.equal(surface.valid, true);
        const positions = surface.positions;
        for (let i = 0; i < surface.indices.length; i += 3) {
          const a = surface.indices[i] * 3;
          const b = surface.indices[i + 1] * 3;
          const c = surface.indices[i + 2] * 3;
          const area = (positions[b] - positions[a]) * (positions[c + 1] - positions[a + 1]) -
            (positions[b + 1] - positions[a + 1]) * (positions[c] - positions[a]);
          assert.ok(area * (direction === "left" ? 1 : -1) > 0,
            `${width}px ${direction} p=${progress}: triangle ${i / 3} must not fold over itself`);
        }
        for (let i = 0; i < surface.normals.length; i += 3) {
          assert.ok(Math.hypot(surface.normals[i], surface.normals[i + 1], surface.normals[i + 2]) > .99);
        }
      }
    }
  }
});

test("SVG mask and mesh share every boundary vertex through scroll reversals", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      const initial = sampleSectionPaper(.35, width, height, direction);
      const surface = sampleSectionPaperSurface(initial, width, height);
      const original = surface.positions.slice();
      for (const progress of [.04, .17, .75, .88, .925, .88, .17, .35]) {
        const frame = sampleSectionPaper(progress, width, height, direction);
        updateSectionPaperSurfaceData(surface, frame, width, height);
        if (!frame.sheetPath) {
          assert.equal(surface.valid, false);
          assert.ok(surface.positions.every(value => value === 0));
          continue;
        }
        assert.equal(frame.sheetSidePoints.length, surface.axialCount);
        const rows = surface.acrossSegments + 1;
        for (let row = 0; row < surface.axialCount; row++) {
          for (const [point, column] of [[frame.sheetSidePoints[row], 0], [frame.rollReturnPoints[row], rows - 1]]) {
            const vertex = (row * rows + column) * 3;
            assert.ok(Math.abs(surface.positions[vertex] + width / 2 - point.x) < .0002);
            assert.ok(Math.abs(height / 2 - surface.positions[vertex + 1] - point.y) < .0002);
          }
        }
      }
      assert.deepEqual(surface.positions, original);
    }
  }
});

test("pointer flutter keeps material coordinates, mesh attachment and triangles intact", () => {
  for (const direction of ["left", "right"]) {
    for (const progress of [.05, .16, .38, .7, .85]) {
      const still = sampleSectionPaper(progress, 1440, 900, direction);
      const surface = sampleSectionPaperSurface(still, 1440, 900, 250);
      const uvs = surface.uvs.slice();
      const root = surface.positions.slice(0, 3);
      for (const offset of [-2.2, 2.2, 0]) {
        const moved = sampleSectionPaper(progress, 1440, 900, direction, offset);
        updateSectionPaperSurfaceData(surface, moved, 1440, 900, 250);
        assert.deepEqual(surface.uvs, uvs);
        assert.deepEqual(surface.positions.slice(0, 3), root);
        for (let i = 0; i < surface.indices.length; i += 3) {
          const [a, b, c] = surface.indices.slice(i, i + 3).map(index => index * 3);
          const p = surface.positions;
          const area = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a]);
          assert.ok(area * (direction === "left" ? 1 : -1) > 0);
        }
        const rows = surface.acrossSegments + 1;
        for (let row = 0; row < surface.axialCount; row++) {
          for (const [point, column] of [[moved.sheetSidePoints[row], 0], [moved.rollReturnPoints[row], rows - 1]]) {
            const vertex = (row * rows + column) * 3;
            assert.ok(Math.abs(surface.positions[vertex] + 720 - point.x) < .0002);
            assert.ok(Math.abs(450 - surface.positions[vertex + 1] - point.y - 250) < .0002);
          }
        }
      }
    }
  }
});

function maxValue(values) {
  return Math.max(...values);
}

function minValue(values) {
  return Math.min(...values);
}

test("the broad folded page stays attached and its perimeter follows the actual mesh", () => {
  const width = 1440;
  const height = 900;
  const frame = sampleSectionPaper(0.337, width, height, "left");
  const surface = sampleSectionPaperSurface(frame, width, height);
  const rows = SECTION_PAPER_SURFACE_ACROSS_SEGMENTS + 1;

  assert.equal(surface.valid, true);
  assert.ok(frame.freeEdgeY - frame.frontY > height * 0.30);
  assert.ok(Math.abs(frame.freeEdgeY - sampleSectionPaper(0.5, width, height, "left").freeEdgeY) > 1);
  assert.ok(Math.abs(frame.sheetSidePoints.at(-1).y - frame.freeEdgeY) < 0.01);
  assert.ok(frame.rollReturnPoints.at(-1).x > frame.sheetSidePoints.at(-1).x + 40);
  assert.ok(surface.freeEdgeLength > 0);
  assert.ok(surface.depth > 15);
  assert.ok(finiteArray(surface.positions));
  assert.ok(finiteArray(surface.normals));
  assert.ok(finiteArray(surface.uvs));
  assert.ok(finiteArray(surface.edgePositions));

  const zValues = [];
  const normalZValues = [];
  for (let index = 0; index < surface.positions.length; index += 3) zValues.push(surface.positions[index + 2]);
  for (let index = 2; index < surface.normals.length; index += 3) normalZValues.push(surface.normals[index]);
  assert.ok(maxValue(zValues) - minValue(zValues) > 15);
  assert.ok(maxValue(normalZValues) > 0.1);
  assert.ok(normalZValues.every((z) => z >= -0.001));
  assert.ok(surface.indices.length % 6 === 0);
  assert.ok(maxValue(surface.indices) < surface.positions.length / 3);

  const root = 0;
  const middle = Math.floor(rows / 2);
  const free = rows - 1;
  assert.ok(Math.abs(surface.positions[root * 3 + 2]) < 0.01);
  assert.ok(surface.positions[root * rows * 3 + free * 3 + 2] >= 0);
  const lastAxial = surface.axialCount - 1;
  assert.ok(surface.positions[lastAxial * rows * 3 + 2] > 15);
  assert.ok(surface.positions[lastAxial * rows * 3 + free * 3 + 2] < 1);
  assert.ok(Math.abs(surface.positions[lastAxial * rows * 3 + free * 3] - surface.positions[lastAxial * rows * 3]) > height * 0.5);
  assert.ok(surface.edgeIndices.every((index) => index < surface.edgePositions.length / 3));
  // The silhouette wall must begin on exactly the same lifted torn edge.
  for (let row = 0; row < surface.axialCount; row++) {
    assert.ok(Math.abs(surface.edgePositions[row * 6] - surface.positions[row * rows * 3]) < 0.001);
    assert.ok(Math.abs(surface.edgePositions[row * 6 + 1] - surface.positions[row * rows * 3 + 1]) < 0.001);
  }
  assert.ok(surface.positions[root * rows * 3 + middle * 3 + 2] >= 0);
  assert.ok(Math.abs(surface.positions[root * rows * 3] - (frame.sheetSidePoints[0].x - width / 2)) < 0.01);
  assert.ok(Math.abs(surface.positions[root * rows * 3 + free * 3] - (frame.rollReturnPoints[0].x - width / 2)) < 0.01);
});

test("material coordinates and mesh buffers survive forward and reverse scroll", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      const first = sampleSectionPaper(0.1, width, height, direction);
      const surface = sampleSectionPaperSurface(first, width, height);
      const positions = surface.positions;
      const initialUVs = surface.uvs.slice();
      const initialPositions = positions.slice();
      for (const progress of [0.3, 0.5, 0.75, 0.9, 0.5, 0.1]) {
        assert.equal(updateSectionPaperSurfaceData(surface, sampleSectionPaper(progress, width, height, direction), width, height), true);
        assert.equal(surface.positions, positions);
        assert.deepEqual(surface.uvs, initialUVs);
        assert.ok(finiteArray(surface.positions));
        assert.ok(finiteArray(surface.normals));
      }
      assert.deepEqual(positions, initialPositions);
      assert.equal(updateSectionPaperSurfaceData(surface, sampleSectionPaper(1, width, height, direction), width, height), false);
    }
  }
});

test("the fixed canvas projects the paper's document translation in both directions", () => {
  const width = 390;
  const height = 844;
  for (const direction of ["left", "right"]) {
    const frame = sampleSectionPaper(0.45, width, height, direction);
    const atTop = sampleSectionPaperSurface(frame, width, height, 0);
    const afterSectionMove = sampleSectionPaperSurface(frame, width, height, 500);
    assert.equal(atTop.valid, true);
    for (const field of ["positions", "edgePositions", "shadowPositions"]) {
      for (let i=0; i<atTop[field].length; i+=3) {
        assert.equal(afterSectionMove[field][i], atTop[field][i]);
        assert.ok(Math.abs(afterSectionMove[field][i+1] - atTop[field][i+1] + 500) < .00015);
        assert.equal(afterSectionMove[field][i+2], atTop[field][i+2]);
      }
    }
    assert.deepEqual(afterSectionMove.uvs,atTop.uvs);
    assert.ok(atTop.freeEdgeLength > width * 0.2);
    assert.ok(finiteArray(atTop.shadowPositions));
    assert.ok(atTop.indices.every((index) => index >= 0 && index < atTop.positions.length / 3));
  }
});

test("cached material coordinates refresh after a resize and restore on return", () => {
  const initial = sampleSectionPaper(0.45, 1440, 900, "right");
  const surface = sampleSectionPaperSurface(initial, 1440, 900);
  const originalUvs = surface.uvs.slice();
  const originalEdgeUvs = surface.edgeUvs.slice();
  const uvBuffer = surface.uvs;
  const edgeUvBuffer = surface.edgeUvs;
  const phoneFrame = sampleSectionPaper(0.45, 390, 844, "right");
  updateSectionPaperSurfaceData(surface, phoneFrame, 390, 844);
  const freshPhone = sampleSectionPaperSurface(phoneFrame, 390, 844);
  assert.equal(surface.uvs, uvBuffer);
  assert.equal(surface.edgeUvs, edgeUvBuffer);
  assert.notDeepEqual(surface.uvs, originalUvs);
  assert.deepEqual(surface.uvs, freshPhone.uvs);
  assert.deepEqual(surface.edgeUvs, freshPhone.edgeUvs);
  assert.deepEqual(surface.positions, freshPhone.positions);
  updateSectionPaperSurfaceData(surface, initial, 1440, 900);
  assert.deepEqual(surface.uvs, originalUvs);
  assert.deepEqual(surface.edgeUvs, originalEdgeUvs);
});


test("the entire loose bottom edge is offscreen once the poster has opened", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      for (const progress of [0.25, 0.5, 0.75]) {
        const surface = sampleSectionPaperSurface(sampleSectionPaper(progress, width, height, direction), width, height);
        const rowStart = (surface.axialCount - 1) * (surface.acrossSegments + 1);
        for (let u = 0; u <= surface.acrossSegments; u++) {
          const screenY = height / 2 - surface.positions[(rowStart + u) * 3 + 1];
          assert.ok(screenY > height + 50, `${direction} ${progress}: bottom corner visible`);
        }
      }
    }
  }
});

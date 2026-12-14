import assert from "node:assert/strict";
import test from "node:test";
import {
  sampleSectionPaper,
  sampleSectionPaperBounds,
  sampleSectionPaperColorMaskPaths,
  sampleSectionPaperPagePlacement,
  sampleSectionPaperProgress,
  sampleSectionPaperSettlementPaths,
  sectionPaperIntersectsViewport,
} from "./section-paper.ts";

test("revealed material fractures remain after the tear tip moves away", () => {
  for (const direction of ["left", "right"]) {
    const opening = sampleSectionPaper(.2, 1440, 900, direction);
    const later = sampleSectionPaper(.6, 1440, 900, direction);
    const fractures = opening.tearCrackPath.split(/(?=M )/).filter(Boolean).filter(path => {
      const x = Number(path.split(" ")[1]);
      // Leave the short deforming connection to the moving crease.
      return Math.abs(x - opening.frontX) > 180;
    });
    assert.ok(fractures.length > 0);
    for (const fracture of fractures) assert.ok(later.tearCrackPath.includes(fracture.trim()), `${direction}: an exposed crack must not leave a moving detail window`);
  }
});

test("measured desktop scroll positions map to the corrected Paper1 and Paper2 anchors", () => {
  const height = 720;
  const width = 1280;
  const paper1Window = [525 / height, 276 / height];
  const paper2Window = [0.67, 0.382];
  const paper1Tops = [525, 471, 363, 276];
  const paper1Progress = paper1Tops.map((top) =>
    sampleSectionPaperProgress(top, height, ...paper1Window, "paper-sweep"),
  );

  assert.equal(paper1Progress[0], 0);
  assert.ok(Math.abs(paper1Progress[1] - 0.137) < 0.005);
  assert.ok(Math.abs(paper1Progress[2] - 0.543) < 0.005);
  assert.equal(paper1Progress[3], 1);

  const paper1Early = sampleSectionPaper(paper1Progress[1], width, height, "left");
  assert.ok(Math.abs(paper1Early.frontX - 1105) < 4);
  assert.ok(Math.abs(paper1Early.frontY - 254) < 7);
  assert.ok(Math.abs(paper1Early.edgePoints.at(-1).y - 217.94) < .01);

  const paper1Frame = sampleSectionPaper(paper1Progress[2], width, height, "left");
  assert.ok(Math.abs(paper1Frame.frontX - 583) < 4);
  assert.ok(Math.abs(paper1Frame.frontY - 356) < 7);

  const paper2Progress = sampleSectionPaperProgress(437, height, ...paper2Window);
  const paper2Frame = sampleSectionPaper(paper2Progress, width, height, "right");
  assert.ok(Math.abs(paper2Progress - 0.219) < 0.005);
  assert.ok(Math.abs(paper2Frame.frontX - 280) < 3);
  assert.ok(Math.abs(paper2Frame.frontY - 275) < 7);

  const forward = paper1Tops.map((top) =>
    sampleSectionPaperProgress(top, height, ...paper1Window, "paper-sweep"),
  );
  const reverse = [...paper1Tops].reverse().map((top) =>
    sampleSectionPaperProgress(top, height, ...paper1Window, "paper-sweep"),
  );
  assert.deepEqual(reverse, [...forward].reverse());
});

test("the exposed tear, remaining sheet side, and curled backface stay distinct in both directions", () => {
  const width = 1280;
  const height = 720;
  const paper1 = sampleSectionPaper(0.543, width, height, "left");
  const paper1FarEdge = paper1.edgePoints.at(-1);
  const paper1SideShoulder = paper1.sheetSidePoints.reduce((closest, point) =>
    Math.abs(point.y - 565) < Math.abs(closest.y - 565) ? point : closest,
  );
  const paper1ReturnShoulder = paper1.rollReturnPoints.reduce((closest, point) =>
    Math.abs(point.y - 565) < Math.abs(closest.y - 565) ? point : closest,
  );

  assert.ok(Math.abs(paper1.edgePoints[0].x - 583) < 4);
  assert.ok(Math.abs(paper1.edgePoints[0].y - 356) < 7);
  assert.ok(Math.abs(paper1FarEdge.x - width) < 0.01);
  assert.ok(Math.abs(paper1FarEdge.y - 217.94) < .01);


  assert.ok(Math.abs(paper1.rollReturnPoints[0].x - paper1.frontX) < 0.01);
  assert.ok(Math.abs(paper1.rollReturnPoints[0].y - paper1.frontY) < 0.01);
  assert.ok(paper1ReturnShoulder.x > paper1SideShoulder.x + 45);
  assert.ok(paper1.rollReturnPoints.at(-1).x > paper1.sheetSidePoints.at(-1).x + 100);

  assert.ok(Math.min(...paper1.bandWidths) >= 11);
  assert.ok(Math.max(...paper1.bandWidths) >= 90);
  assert.ok(Math.max(...paper1.bandWidths) <= 110);
  assert.match(paper1.sheetPath, /^M 58[0-9]/);
  assert.match(paper1.fiberBandPath, /^M 58[0-9]/);
  assert.notEqual(paper1.edgePath, paper1.sheetSidePath);
  assert.ok(paper1.edgePoints.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)));

  const paper2 = sampleSectionPaper(0.219, width, height, "right");
  const paper2TipIndex = paper2.edgePoints.length - 1;
  const paper2SideShoulder = paper2.sheetSidePoints.reduce((closest, point) =>
    Math.abs(point.y - 500) < Math.abs(closest.y - 500) ? point : closest,
  );
  const paper2ReturnShoulder = paper2.rollReturnPoints.reduce((closest, point) =>
    Math.abs(point.y - 500) < Math.abs(closest.y - 500) ? point : closest,
  );

  assert.ok(Math.abs(paper2.edgePoints[0].y - 217.94) < .01);
  assert.ok(Math.abs(paper2.edgePoints.at(-1).x - 280) < 3);
  assert.ok(Math.abs(paper2.edgePoints.at(-1).y - 275) < 7);



  assert.ok(Math.abs(paper2.rollReturnPoints[0].x - paper2.frontX) < 0.01);
  assert.ok(Math.abs(paper2.rollReturnPoints[0].y - paper2.frontY) < 0.01);
  assert.ok(paper2ReturnShoulder.x < paper2SideShoulder.x - 20);
  assert.ok(paper2.rollReturnPoints.at(-1).x < paper2.sheetSidePoints.at(-1).x - 90);
  assert.ok(paper2.rollReturnPoints.at(-1).x <= 1);

  for (const frame of [paper1, paper2]) {
    const masks = sampleSectionPaperColorMaskPaths(frame, 360, width, height);
    assert.match(masks.toColorPath, /^M /);
    assert.match(masks.fromColorPath, /^M 0 360 L 1280 360 L 1280 720 L 0 720 Z M /);
    assert.match(masks.fromColorPath, /L 1280 720/);

  }
});

test("mobile color masks cover through the viewport edge while the same fold topology remains", () => {
  const width = 390;
  const height = 844;

  for (const direction of ["left", "right"]) {
    const frame = sampleSectionPaper(0.45, width, height, direction);
    const masks = sampleSectionPaperColorMaskPaths(frame, 280, width, height);
    const returnShoulder = frame.rollReturnPoints.reduce((closest, point) =>
      Math.abs(point.y - height * 0.7) < Math.abs(closest.y - height * 0.7) ? point : closest,
    );
    const sideShoulder = frame.sheetSidePoints.reduce((closest, point) =>
      Math.abs(point.y - height * 0.7) < Math.abs(closest.y - height * 0.7) ? point : closest,
    );
    const rollSpread = Math.abs(returnShoulder.x - sideShoulder.x);

    assert.ok(frame.sheetSidePoints.length > 20);
    assert.ok(Math.abs(frame.sheetSidePoints[0].x - frame.frontX) < 0.01);
    assert.ok(Math.abs(frame.sheetSidePoints.at(-1).y - frame.freeEdgeY) < 0.01);
    assert.ok(frame.freeEdgeY - frame.frontY > height * 0.3);
    assert.ok(rollSpread > width * 0.04);
    assert.ok(frame.rollReturnPoints.some((point) => point.x < 0 || point.x > width)); // A sheet may extend beyond the screen.
    assert.match(masks.fromColorPath, /^M 0 280 L 390 280 L 390 844 L 0 844 Z M /);
    assert.match(masks.fromColorPath, /L 390 844/);
  }
});

test("settlement becomes a flat two-edge fiber band and travels with its transition", () => {
  const width = 1280;
  const height = 720;
  const viewportEndTop = 276;
  const paper2 = sampleSectionPaper(1, width, height, "right");
  const paper1 = sampleSectionPaper(1, width, height, "left");
  const measuredWidths = paper2.backfacePoints.map((point, index) =>
    Math.hypot(point.x - paper2.edgePoints[index].x, point.y - paper2.edgePoints[index].y),
  );

  assert.equal(paper2.visible, true);
  assert.equal(paper1.visible, true);
  for (const frame of [paper1, paper2]) {
    const endHeights = [frame.edgePoints[0].y, frame.edgePoints.at(-1).y].sort((a,b)=>a-b);
    assert.ok(Math.abs(endHeights[0] - 217.94) < .01);
    assert.ok(Math.abs(endHeights[1] - 472.54) < .01);
  }
  for (const frame of [paper1, paper2]) {
    const firstWidth = Math.hypot(
      frame.backfacePoints[0].x - frame.edgePoints[0].x,
      frame.backfacePoints[0].y - frame.edgePoints[0].y,
    );
    const lastWidth = Math.hypot(
      frame.backfacePoints.at(-1).x - frame.edgePoints.at(-1).x,
      frame.backfacePoints.at(-1).y - frame.edgePoints.at(-1).y,
    );
    assert.ok(firstWidth >= 18 - 1e-8 && firstWidth <= 22);
    assert.ok(lastWidth >= 18 - 1e-8 && lastWidth <= 22);
    assert.ok(frame.backfacePoints[0].x < 0);
    assert.ok(frame.backfacePoints.at(-1).x > width);
  }
  assert.ok(Math.min(...measuredWidths) >= 18 - 1e-8);
  assert.ok(Math.min(...measuredWidths) <= 24);
  assert.ok(Math.max(...measuredWidths) >= 90);
  assert.ok(Math.max(...measuredWidths) <= 115);
  assert.ok(paper2.fiberBandPath.startsWith("M "));
  assert.equal(paper2.sheetPath, "");
  assert.notEqual(paper2.edgePath, paper2.backfaceEdgePath);
  assert.equal(paper2.shadowPath, "");

  const settlement = sampleSectionPaperSettlementPaths(paper2, viewportEndTop, 360);
  assert.match(settlement.toColorPath, /^M /); // The fixed diagonal straddles the spacer top.
  assert.match(settlement.fromColorPath, /^M /);
  assert.equal(sampleSectionPaperSettlementPaths(paper2, viewportEndTop, 0).toColorPath, "");

  const bounds = sampleSectionPaperBounds(paper2, viewportEndTop);
  const sectionTopsWhileScrolling = [viewportEndTop, viewportEndTop - 200, viewportEndTop - 600];
  const visibilityForward = sectionTopsWhileScrolling.map((top) =>
    sectionPaperIntersectsViewport(top, bounds, height),
  );
  const visibilityReverse = [...sectionTopsWhileScrolling].reverse().map((top) =>
    sectionPaperIntersectsViewport(top, bounds, height),
  );
  assert.deepEqual(visibilityForward, [true, true, false]);
  assert.deepEqual(visibilityReverse, [...visibilityForward].reverse());

  const nearlyComplete = sampleSectionPaper(0.999, width, height, "right");
  assert.ok(nearlyComplete.visible);
  assert.ok(Math.abs(paper2.frontX - nearlyComplete.frontX) < 2);
  assert.equal(paper2.edgePath, nearlyComplete.edgePath);
  assert.equal(paper2.fiberBandPath, nearlyComplete.fiberBandPath);
});

test("loose-flap flutter keeps the tear anchors fixed and updates both reveal boundaries together", () => {
  const width = 1280;
  const height = 720;
  const progress = 0.543;

  for (const direction of ["left", "right"]) {
    const still = sampleSectionPaper(progress, width, height, direction);
    const explicitZero = sampleSectionPaper(progress, width, height, direction, 0);
    const fluttered = sampleSectionPaper(progress, width, height, direction, 2.5);
    const directionSign = direction === "left" ? 1 : -1;

    assert.deepEqual(explicitZero, still);
    assert.deepEqual(fluttered.edgePoints, still.edgePoints);
    assert.equal(fluttered.edgePath, still.edgePath);
    assert.equal(fluttered.fiberBandPath, still.fiberBandPath);
    assert.deepEqual(fluttered.edgePoints[0], still.edgePoints[0]);
    assert.deepEqual(fluttered.sheetSidePoints[0], still.sheetSidePoints[0]);
    assert.equal(fluttered.sheetSidePoints.at(-1).y, still.sheetSidePoints.at(-1).y);
    assert.ok(Math.abs(
      fluttered.sheetSidePoints.at(-1).x - still.sheetSidePoints.at(-1).x - directionSign * 2.5,
    ) < 0.01);
    assert.notEqual(fluttered.sheetSidePath, still.sheetSidePath);
    assert.notEqual(fluttered.revealPath, still.revealPath);
    assert.deepEqual(fluttered.rollReturnPoints[0], fluttered.sheetSidePoints[0]);

    const masks = sampleSectionPaperColorMaskPaths(fluttered, 360, width, height);
    assert.equal(masks.toColorPath, fluttered.revealPath);
    assert.ok(masks.fromColorPath.endsWith(fluttered.revealPath));
  }
});

test("fixed-space edge fray stays attached as the exposed seam sweeps across the page", () => {
  const width = 1280;
  const height = 720;
  const earlier = sampleSectionPaper(0.4, width, height, "left");
  const later = sampleSectionPaper(0.45, width, height, "left");
  const frayStarts = (path) => [...path.matchAll(/M ([\d.-]+) [\d.-]+/g)].map((match) => match[1]);
  const earlierFibers = frayStarts(earlier.fiberFrayPath);
  const laterFiberSet = new Set(frayStarts(later.fiberFrayPath));

  assert.ok(earlierFibers.length > 20);
  assert.ok(earlierFibers.every((x) => laterFiberSet.has(x)));
  assert.ok(earlier.backfaceFrayPath.length > 0);
  assert.ok(later.backfaceFrayPath.length > 0);
});

test("paper-space edge samples and the vertical curl fibers stay stable and meet at the tip", () => {
  const width = 1280;
  const height = 720;
  const earlier = sampleSectionPaper(0.4, width, height, "left");
  const later = sampleSectionPaper(0.45, width, height, "left");
  const mobile = sampleSectionPaper(0.45, 390, 844, "left");
  const commonPaperXs = earlier.edgePoints
    .map((point) => point.x)
    .filter((x) => Number.isInteger(x / 4) && x >= later.frontX);

  assert.ok(earlier.edgePoints.length > 120);
  assert.ok(commonPaperXs.length > 100);
  assert.ok(earlier.edgePoints.slice(1, -1).every((point) => Number.isInteger(point.x / 4)));
  assert.ok(earlier.verticalFiberWidths.length === earlier.sheetSidePoints.length);
  assert.equal(earlier.verticalFiberWidths[0], 0);
  assert.ok(earlier.verticalFiberWidths.slice(15).every((width) => width >= 12 && width <= 40));
  assert.ok(mobile.verticalFiberWidths.slice(15).every((width) => width >= 12 && width <= 29.3));
  assert.ok(earlier.verticalFiberBandPath.startsWith(
    `M ${Number(earlier.frontX.toFixed(2))} ${Number(earlier.frontY.toFixed(2))}`,
  ));
  assert.ok(earlier.blueLipPath.length > 0);
  assert.ok(earlier.volumeReliefPath.length > 0);
  assert.equal(later.verticalFiberWidths[0], 0);
});

test("the torn side is deterministic, meets the exact tear tip and is mirrored", () => {
  const width = 1280;
  const height = 720;
  const left = sampleSectionPaper(0.543, width, height, "left");
  const repeated = sampleSectionPaper(0.543, width, height, "left");
  assert.deepEqual(left.sheetSidePoints, repeated.sheetSidePoints);
  assert.deepEqual(left.sheetSidePoints[0], {x: left.frontX, y: left.frontY});
  const offsets = left.sheetSidePoints.map((p) => p.x - left.frontX);
  assert.ok(Math.max(...offsets) > height * 0.025);
  assert.ok(Math.min(...offsets) < -height * 0.01);
  // The exposed band also converges on that tip, avoiding a separate white tab.
  assert.ok(Math.hypot(left.backfacePoints[0].x - left.edgePoints[0].x, left.backfacePoints[0].y - left.edgePoints[0].y) < 0.001);
  for (const direction of ["left", "right"]) {
    const late = sampleSectionPaper(0.9, width, height, direction);
    const end = late.sheetSidePoints.at(-1);
    assert.ok(direction === "left" ? end.x < 0 : end.x > width);
  }
});

test("late settled sweeps do not flex an invisible curl or move the revealed boundary", () => {
  for (const direction of ["left", "right"]) {
    const still = sampleSectionPaper(0.96, 1280, 720, direction);
    const flutterRequest = sampleSectionPaper(0.96, 1280, 720, direction, 3);

    assert.equal(still.sheetPath, "");
    assert.equal(flutterRequest.sheetPath, "");
    assert.deepEqual(flutterRequest.sheetSidePoints, still.sheetSidePoints);
    assert.deepEqual(flutterRequest.rollReturnPoints, still.rollReturnPoints);
    assert.equal(flutterRequest.revealPath, still.revealPath);
  }
});

test("invalid scroll positions and dimensions fail closed", () => {
  assert.equal(sampleSectionPaperProgress(Number.NaN, 720, 0.7, 0.3), 0);
  assert.equal(sampleSectionPaperProgress(100, 0, 0.7, 0.3), 0);
  assert.equal(sampleSectionPaperProgress(100, 720, 0.3, 0.7), 0);
  assert.equal(sampleSectionPaper(0.5, 0, 720, "left").visible, false);
  assert.equal(sampleSectionPaper(Number.NaN, 1280, 720, "right").visible, false);
  assert.deepEqual(sampleSectionPaperColorMaskPaths(sampleSectionPaper(0, 390, 844, "left"), 40, 390, 844), {
    toColorPath: "",
    fromColorPath: "",
  });
});


test("only the opening corner is visible; the extended poster and mask continue below the viewport", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      const opening = sampleSectionPaper(0.045, width, height, direction);
      assert.ok(opening.freeEdgeY < height);
      for (const progress of [0.22, 0.35, 0.5, 0.75, 0.88]) {
        const frame = sampleSectionPaper(progress, width, height, direction);
        assert.ok(frame.sheetSidePoints.at(-1).y > height * 1.08);
        assert.ok(frame.rollReturnPoints.at(-1).y > height * 1.08);
        const maskYs = [...frame.revealPath.matchAll(/L [\d.-]+ ([\d.-]+)/g)].map((m) => Number(m[1]));
        assert.ok(Math.max(...maskYs) > frame.freeEdgeY);
        const bounds = sampleSectionPaperBounds(frame, 180);
        assert.ok(bounds.maxY + 180 >= Math.max(frame.freeEdgeY, frame.rollReturnPoints.at(-1).y));
      }
      const settled = sampleSectionPaper(1, width, height, direction);
      assert.ok(sampleSectionPaperBounds(settled, 180).maxY + 180 < height);
    }
  }
});

test("the edge reaches the viewport before the folding sheet disappears", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      const arriving = sampleSectionPaper(0.9, width, height, direction);
      assert.ok(arriving.sheetPath.length > 0);
      for (const progress of [0.92, 0.935, 0.94, 0.98, 0.999]) {
        const frame = sampleSectionPaper(progress, width, height, direction);
        assert.equal(frame.sheetPath, "");
        assert.equal(frame.edgePoints[0].x, 0);
        assert.equal(frame.edgePoints.at(-1).x, width);
        const tipIndex = direction === "right" ? frame.edgePoints.length - 1 : 0;
        const tip = frame.edgePoints[tipIndex];
        const inner = frame.backfacePoints[tipIndex];
        assert.ok(Math.hypot(inner.x - tip.x, inner.y - tip.y) >= 18 - 1e-8);
        // An untextured side must not remain on screen after its sheet clears.
        for (const point of frame.sheetSidePoints) {
          assert.ok(direction === "right" ? point.x >= width : point.x <= 0);
        }
      }
    }
  }
});

test("the first visible corner has a broad white face and the opening closes under its free edge", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      for (const progress of [0.005, 0.01, 0.03, 0.07]) {
        const frame = sampleSectionPaper(progress, width, height, direction);
        const side = frame.sheetSidePoints.at(-1);
        const end = frame.rollReturnPoints.at(-1);
        assert.ok(frame.sheetPath.length > 0);
        assert.ok(Math.abs(end.x - side.x) > height * 0.6);
        assert.deepEqual(frame.rollReturnPoints[0], {x: frame.frontX, y: frame.frontY});
        const linePoints = [...frame.revealPath.matchAll(/L ([\d.-]+) ([\d.-]+)/g)]
          .map((m) => ({x: Number(m[1]), y: Number(m[2])}));
        assert.ok(linePoints.some((point) => Math.hypot(point.x - end.x, point.y - end.y) < 0.02));
        // No extra vertical color column continuing from the free corner.
        assert.ok(Math.max(...linePoints.map((point) => point.y)) <= end.y + 0.02);
      }
    }
  }
});

test("the pulp and folded sheet overlap near the root before the tear opens", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      for (const progress of [0.07, 0.26, 0.337, 0.6]) {
        const frame = sampleSectionPaper(progress, width, height, direction);
        const fold = frame.rollReturnPoints;
        const span = fold.at(-1).x - frame.frontX;
        const joinedDistance = Math.min(width * 0.085, height * 0.11, 104) * 0.75;
        const connected = frame.backfacePoints.filter((point) =>
          Math.abs(point.x - frame.frontX) > 0.5 && Math.abs(point.x - frame.frontX) < joinedDistance &&
          (point.x - frame.frontX) / span > 0,
        );
        assert.ok(connected.length > 0);
        for (const point of connected) {
          const at = (point.x - frame.frontX) / span * (fold.length - 1);
          const lower = Math.floor(at);
          const upper = Math.min(fold.length - 1, lower + 1);
          const foldY = fold[lower].y + (fold[upper].y - fold[lower].y) * (at - lower);
          assert.ok(point.y >= foldY - 0.02, "there must be no background wedge between the paper layers");
        }
        if (progress > 0.25) assert.ok(frame.tearCrackPath.length > 0);
        assert.ok(!/NaN|Infinity/.test(frame.tearCrackPath));
      }
    }
  }
});

test("even the opening corner retains uneven notches instead of a straight cut", () => {
  for (const direction of ["left", "right"]) {
    const frame = sampleSectionPaper(0.01, 1440, 900, direction);
    const offsets = frame.sheetSidePoints.map((point) => point.x - frame.frontX);
    assert.ok(Math.max(...offsets) - Math.min(...offsets) > 30);
    const differences = offsets.slice(1).map((x, i) => x - offsets[i]);
    const reversals = differences.slice(1).filter((x, i) =>
      x * differences[i] < 0 && Math.abs(x) + Math.abs(differences[i]) > 0.4,
    );
    assert.ok(reversals.length > 10);
    assert.ok(!frame.sheetSidePath.includes(" Q "));
    assert.deepEqual(frame.sheetSidePoints[0], {x: frame.frontX, y: frame.frontY});
  }
});

test("the pulp connection stays bounded and continuous as the crease passes vertical", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      for (const progress of [.82, .85, .865, .87, .8715, .8725, .8732, .8735, .87352, .87354, .874, .88, .90]) {
        const earlier = sampleSectionPaper(progress, width, height, direction);
        const later = sampleSectionPaper(progress + .00001, width, height, direction);
        const byX = new Map(earlier.edgePoints.map((point, i) => [point.x, earlier.backfacePoints[i]]));
        later.edgePoints.forEach((edge, i) => {
          const back = later.backfacePoints[i];
          assert.ok(back.y - edge.y < 110, "the pulp must not stretch down into a hanging tongue");
          const previous = byX.get(edge.x);
          if (previous) assert.ok(Math.hypot(back.x - previous.x, back.y - previous.y) < .5,
            "a tiny scroll step must not switch the tear connection to the other side");
        });
      }
    }
  }
});

test("skipping hidden SVG fold decoration preserves the rendered mask and mesh geometry", () => {
  for (const direction of ["left", "right"]) {
    for (const progress of [.03, .4, .86, .94]) {
      const fallback = sampleSectionPaper(progress, 1440, 900, direction);
      const active = sampleSectionPaper(progress, 1440, 900, direction, 0, false);
      for (const key of ["revealPath", "fiberBandPath", "volumeReliefPath", "edgePath", "backfaceEdgePath",
        "fiberFrayPath", "backfaceFrayPath", "tearCrackPath", "sheetPath", "sheetSidePoints", "rollReturnPoints"]) {
        assert.deepEqual(active[key], fallback[key], `${key} must be identical across rendering modes`);
      }
    }
  }
});

test("pulp width stays on the same material rows while the fold opens or flutters", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      const reference = sampleSectionPaper(.3, width, height, direction);
      for (const progress of [.12, .31, .5, .7]) {
        for (const flutter of [-2, 0, 2]) {
          const frame = sampleSectionPaper(progress, width, height, direction, flutter);
          assert.deepEqual(frame.verticalFiberWidths, reference.verticalFiberWidths,
            "moving the paper must not resample the pulp's width from screen positions");
        }
      }
    }
  }
});

test("an exposed pulp band keeps its thickness after the tear tip moves away", () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      const earlier = sampleSectionPaper(.48, width, height, direction);
      const later = sampleSectionPaper(.65, width, height, direction);
      const before = new Map(earlier.edgePoints.map((edge, i) => [edge.x, {
        x: earlier.backfacePoints[i].x - edge.x,
        y: earlier.backfacePoints[i].y - edge.y,
      }]));
      let checked = 0;
      later.edgePoints.forEach((edge, i) => {
        // Check already exposed paper well away from the moving root joint.
        if (Math.abs(edge.x - earlier.frontX) < 170 || Math.abs(edge.x - later.frontX) < 170) return;
        const previous = before.get(edge.x);
        if (!previous) return;
        assert.ok(Math.abs(later.backfacePoints[i].x - edge.x - previous.x) < 1e-8);
        assert.ok(Math.abs(later.backfacePoints[i].y - edge.y - previous.y) < 1e-8);
        checked++;
      });
      assert.ok(checked > 1);
    }
  }
});

test("the first exposed tear uses the same diagonal contour as the completed page", () => {
  for (const [width, height] of [[1280, 720], [2560, 805], [390, 844]]) {
    for (const direction of ["left", "right"]) {
      const complete = sampleSectionPaper(1, width, height, direction);
      const profile = new Map(complete.edgePoints.map((point, i) => [point.x, {
        y: point.y, width: complete.bandWidths[i],
      }]));
      for (const progress of [.005, .01, .05, .12, .3, .55, .78, .85, .94, .999]) {
        const frame = sampleSectionPaper(progress, width, height, direction);
        let checked = 0;
        frame.edgePoints.forEach((point, i) => {
          const original = profile.get(point.x);
          if (!original) return;
          assert.equal(point.y, original.y,
            "already exposed notches must not change height or rotate during scrolling");
          assert.equal(frame.bandWidths[i], original.width,
            "the paper stock width must be the same at opening and settlement");
          checked++;
        });
        assert.ok(checked > 0);
      }
    }
  }
});

test("exposed notches keep their absolute document position while the content scrolls", () => {
  for (const [width,height,start,end] of [[1280,720,.7291667,.3833333],[2560,805,.7291667,.3833333],[390,844,.675,.37]]) {
    const placement = sampleSectionPaperPagePlacement(width,height,end);
    for (const direction of ["left","right"]) {
      const sectionDocumentTop = 5000;
      const complete = sampleSectionPaper(1,width,height,direction);
      const expected = new Map(complete.edgePoints.map(point => [point.x, sectionDocumentTop + placement.pageOffsetY + point.y]));
      for (const linear of [.015,.05,.2,.5,.8,.99,1,1.1]) {
        const sectionTop = height * (start - (start-end)*linear);
        const scrollY = sectionDocumentTop - sectionTop;
        const progress = sampleSectionPaperProgress(sectionTop,height,start,end,direction === "left" ? "paper-sweep" : "linear");
        const frame = sampleSectionPaper(progress,width,height,direction);
        let checked = 0;
        for (const point of frame.edgePoints) {
          if (!expected.has(point.x)) continue;
          const screenY = sectionTop + placement.layerTop + placement.artOffsetY + point.y;
          assert.ok(Math.abs(screenY + scrollY - expected.get(point.x)) < 1e-8,
            "opening and settlement must preserve the same notch in the document");
          checked++;
        }
        assert.ok(checked > 0);
      }
    }
  }
});

test("the complete seam keeps the reference angle across wide and narrow aspect ratios", () => {
  for (const [width,height] of [[1280,720],[2560,805],[390,844]]) {
    for (const direction of ["left","right"]) {
      const frame = sampleSectionPaper(1,width,height,direction);
      const first = frame.edgePoints[0], last=frame.edgePoints.at(-1);
      const slope = (last.y-first.y)/(last.x-first.x);
      assert.ok(Math.abs(Math.abs(slope) - .1989123674) < 1e-8);
      assert.equal(Math.sign(slope),direction === "left" ? -1 : 1);
    }
  }
});

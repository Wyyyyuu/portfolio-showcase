import { sampleSectionPaperMarginWidth } from "./section-paper-material.ts";

export type SectionPaperDirection = "left" | "right";

// SVG silhouettes and WebGL rows share stable material coordinates, including
// the tip and free end. Viewport-grid insertion made vertices jump on reversal.
export const SECTION_PAPER_AXIAL_COUNT = 257;

export function sampleSectionPaperTearAxis(width: number, height: number, direction: SectionPaperDirection) {
  const slope = Math.tan(Math.PI / 16) * (direction === "left" ? -1 : 1);
  const leftY = height * 0.4795 - width * slope / 2;
  return { leftY, rightY: leftY + width * slope, slope };
}

export interface SectionPaperPoint {
  x: number;
  y: number;
}

export interface SectionPaperFrame {
  progress: number;
  visible: boolean;
  frontX: number;
  frontY: number;
  freeEdgeY: number;
  edgeStartX: number;
  edgeStartY: number;
  edgeEndX: number;
  edgeEndY: number;
  bandWidth: number;
  bandWidths: number[];
  minEdgeY: number;
  maxEdgeY: number;
  edgePoints: SectionPaperPoint[];
  backfacePoints: SectionPaperPoint[];
  sheetSidePoints: SectionPaperPoint[];
  rollReturnPoints: SectionPaperPoint[];
  verticalFiberWidths: number[];
  fiberBandPath: string;
  verticalFiberBandPath: string;
  blueLipPath: string;
  volumeReliefPath: string;
  fiberFrayPath: string;
  backfaceFrayPath: string;
  tearCrackPath: string;
  revealPath: string;
  backfaceEdgePath: string;
  sheetSidePath: string;
  curlFreeEdgePath: string;
  curlCreasePath: string;
  shadowPath: string;
  sheetPath: string;
  edgePath: string;
}

export interface SectionPaperBounds {
  minY: number;
  maxY: number;
}

export interface SectionPaperSettlementPaths {
  toColorPath: string;
  fromColorPath: string;
}

export interface SectionPaperColorMaskPaths {
  toColorPath: string;
  fromColorPath: string;
}

export function sampleSectionPaperProgress(
  sectionTop: number,
  viewportHeight: number,
  startViewportHeights: number,
  endViewportHeights: number,
  curve: "linear" | "paper-sweep" = "linear",
): number {
  if (
    !Number.isFinite(sectionTop) ||
    !Number.isFinite(viewportHeight) ||
    viewportHeight <= 0 ||
    !Number.isFinite(startViewportHeights) ||
    !Number.isFinite(endViewportHeights) ||
    startViewportHeights <= endViewportHeights
  ) {
    return 0;
  }

  const start = viewportHeight * startViewportHeights;
  const end = viewportHeight * endViewportHeights;
  const linearProgress = clamp01((start - sectionTop) / (start - end));
  return curve === "paper-sweep"
    ? 0.525 * linearProgress + 0.475 * linearProgress * linearProgress
    : linearProgress;
}

export function sampleSectionPaper(
  progress: number,
  width: number,
  height: number,
  direction: SectionPaperDirection,
  flutterOffsetPx = 0,
  includeFallbackPaths = true,
): SectionPaperFrame {
  const p = clamp01(progress);
  const validSize = Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;
  const w = validSize ? width : 1;
  const h = validSize ? height : 1;
  const rightToLeft = direction === "left";
  // Finish the edge sweep before the lifted sheet disappears. Otherwise its
  // untextured side remains inside the viewport as a diagonal colour wedge.
  const edgeProgress = lerp(p, 1, smoothstep(0.78, 0.91, p));
  const frontX = rightToLeft ? w * (1 - edgeProgress) : w * edgeProgress;
  const lateFold = smoothstep(0.78, 0.94, p);
  const curlProgress = Math.pow(Math.sin(Math.PI * p), 0.85) * (1 - lateFold);
  // Resting paper coordinates: this complete diagonal exists before the first
  // pixels are exposed. Progress moves the tip along it, never the old notches.
  const roughScale = Math.max(0.78, Math.min(1.25, h / 720));
  const tearAxis = sampleSectionPaperTearAxis(w, h, direction);
  const tearYAt = (x: number) => tearAxis.leftY + tearAxis.slope * x + fiberNoise(x) *
    smoothstep(0, 12, Math.min(x, w - x)) * 5.5 * roughScale;
  const frontY = tearYAt(frontX);
  // The corner is visible only while the tear first opens. As the poster is
  // pulled, the loose sheet extends below the screen; its cut-off corner must
  // not expose an unrelated vertical boundary between the two page colours.
  const posterUnfold = smoothstep(0.07, 0.26, p);
  const nominalCurlLength = h * lerp(0.34, 0.88, posterUnfold);
  const freeEdgeY = frontY + nominalCurlLength * (1 - curlProgress * 0.055);
  const entryX = rightToLeft ? w : 0;
  const entryY = tearYAt(entryX);
  const bandWidth = Math.min(96, Math.max(46, h * 0.105));

  if (!validSize || p <= 0) {
    return {
      progress: p,
      visible: false,
      frontX,
      frontY,
      freeEdgeY,
      edgeStartX: entryX,
      edgeStartY: entryY,
      edgeEndX: frontX,
      edgeEndY: frontY,
      bandWidth,
      bandWidths: [],
      minEdgeY: frontY,
      maxEdgeY: frontY,
      edgePoints: [],
      backfacePoints: [],
      sheetSidePoints: [],
      rollReturnPoints: [],
      verticalFiberWidths: [],
      fiberBandPath: "",
      verticalFiberBandPath: "",
      blueLipPath: "",
      volumeReliefPath: "",
      fiberFrayPath: "",
      backfaceFrayPath: "",
      tearCrackPath: "",
      revealPath: "",
      backfaceEdgePath: "",
      sheetSidePath: "",
      curlFreeEdgePath: "",
      curlCreasePath: "",
      shadowPath: "",
      sheetPath: "",
      edgePath: "",
    };
  }

  const minX = rightToLeft ? frontX : 0;
  const maxX = rightToLeft ? w : frontX;
  const edgeSpacing = w <= 700 ? 3 : 4;
  const fixedEdgeXs: number[] = [minX];
  for (let x = Math.ceil((minX + 0.001) / edgeSpacing) * edgeSpacing; x < maxX - 0.001; x += edgeSpacing) {
    fixedEdgeXs.push(x);
  }
  fixedEdgeXs.push(maxX);
  const edgePoints: SectionPaperPoint[] = [];
  const tipLength = Math.min(32, w * 0.08);
  const exposedEnvelope = (x: number) =>
    smoothstep(0, 12, Math.min(x, w - x)) *
    lerp(smoothstep(0, tipLength, Math.abs(x - frontX)), 1, smoothstep(0.98, 1, edgeProgress));

  for (let index = 0; index < fixedEdgeXs.length; index += 1) {
    const x = fixedEdgeXs[index];
    edgePoints.push({
      x,
      y: tearYAt(x),
    });
  }

  // Straight segments preserve the exact exposed profile even when a new
  // endpoint is inserted; quadratic smoothing used to move the previous end.
  const curvePath = pointsToPath(edgePoints);
  const sweptSign = rightToLeft ? 1 : -1;
  const bandWidths = edgePoints.map((point) => {
    const xRatio = point.x / w;
    const rawSettledWidth = clamp(
      62 +
        Math.sin(xRatio * Math.PI * 4.4 + 0.25) * 27 +
        Math.sin(xRatio * Math.PI * 10.2 + 1.1) * 13 +
        fiberNoise(point.x * 0.23) * 7,
      18,
      106,
    );
    const capBlend = smoothstep(0, Math.max(1, w * 0.1), Math.min(point.x, w - point.x));
    return lerp(18, rawSettledWidth, capBlend);
  });
  let innerPoints = edgePoints.map((point, index) => {
    const tipTaper = lerp(smoothstep(0, tipLength, Math.abs(point.x - frontX)), 1, smoothstep(0.98, 1, edgeProgress));
    const bandDepth = bandWidths[index] * tipTaper;
    const bottomFiberNoise = fiberNoise(point.x + 19) *
      exposedEnvelope(point.x) * 3.8 * roughScale;
    const innerXOffset = bandDepth * 0.42;
    const minimumDepth = Math.sqrt(Math.max(0, (18 * tipTaper) ** 2 - innerXOffset ** 2));
    const innerDepth = Math.max(bandDepth * Math.sqrt(1 - 0.42 * 0.42) + bottomFiberNoise, minimumDepth);
    const atViewportEdge = point.x <= 0.001 || point.x >= w - 0.001;
    const capDirection = point.x <= 0.001 ? -1 : 1;
    return {
      x: point.x + (atViewportEdge ? capDirection : sweptSign) * innerXOffset,
      y: point.y + innerDepth,
    };
  });
  const stillSheetSidePoints = sampleSheetSide(frontX, frontY, freeEdgeY, h, rightToLeft, lateFold);
  const sheetSidePoints = applySheetFlutter(
    stillSheetSidePoints,
    curlProgress > 0.015 ? clamp(finiteOrZero(flutterOffsetPx), -3, 3) : 0,
    rightToLeft,
  );
  const sheetSidePath = includeFallbackPaths ? pointsToPath(sheetSidePoints) : "";
  const fiberSideSign = rightToLeft ? 1 : -1;
  const verticalFiberWidths = includeFallbackPaths && curlProgress > 0.015
    ? sampleVerticalFiberWidths(sheetSidePoints, w, h)
    : [];
  const verticalFiberBandPath = verticalFiberWidths.length > 0
    ? makeVerticalFiberBandPath(sheetSidePoints, verticalFiberWidths, fiberSideSign)
    : "";
  const blueLipPath = includeFallbackPaths && curlProgress > 0.015
    ? makeBlueLipPath(sheetSidePoints, fiberSideSign, h)
    : "";
  const volumeReliefPath = curlProgress > 0.015
    ? makeVolumeReliefPath(sheetSidePoints, fiberSideSign, h, curlProgress)
    : "";
  const rollReturnPoints = sampleRollReturn(
    sheetSidePoints,
    w,
    h,
    p,
    rightToLeft,
  );
  // The lifted sheet remains joined to the exposed pulp for a short distance.
  // A shared point alone left two diverging tangents and a black wedge at the tip.
  const attachedFold = sheetSidePoints === stillSheetSidePoints
    ? rollReturnPoints
    : sampleRollReturn(stillSheetSidePoints, w, h, p, rightToLeft);
  innerPoints = connectTearRoot(innerPoints, attachedFold, w, h, p);
  // Close the colour mask below the entire sheet. Closing at viewportHeight
  // cuts through the enlarged flap and creates a second blue/black seam.
  const maskBottom = Math.max(h, freeEdgeY, rollReturnPoints.at(-1)!.y) + 2;
  const sideEnd = sheetSidePoints.at(-1)!;
  const returnEnd = rollReturnPoints.at(-1)!;
  // Until the corner leaves the screen, the opening ends underneath its free
  // bottom edge. Extending that opening straight down exposes a black column.
  const openingBottom = freeEdgeY < h;
  const bottomReturn = rightToLeft
    ? `${openingBottom
      ? `L ${format(Math.max(w, returnEnd.x))} ${format(returnEnd.y)} L ${format(returnEnd.x)} ${format(returnEnd.y)}`
      : `L ${format(w)} ${format(maskBottom)} L ${format(sideEnd.x)} ${format(maskBottom)}`} ${pointsToPath(
        [...sheetSidePoints].reverse(),
        false,
      )}`
    : `${pointsToPath(sheetSidePoints, false)} ${openingBottom
      ? `L ${format(returnEnd.x)} ${format(returnEnd.y)} L ${format(Math.min(0, returnEnd.x))} ${format(returnEnd.y)}`
      : `L ${format(sideEnd.x)} ${format(maskBottom)} L 0 ${format(maskBottom)}`}`;
  const revealPath = `${curvePath} ${bottomReturn} Z`;
  const reverseInnerPoints = [...innerPoints].reverse();
  const fiberBandPath = `${curvePath} ${pointsToSmoothPath(reverseInnerPoints, false)} Z`;
  const reverseRollReturn = [...rollReturnPoints].reverse();
  const sheetPath = curlProgress > 0.015
    ? `${pointsToPath(sheetSidePoints)} ${pointsToSmoothPath(reverseRollReturn, false)} Z`
    : "";
  const curlFreeEdgePath = includeFallbackPaths && curlProgress > 0.015
    ? pointsToSmoothPath(rollReturnPoints)
    : "";
  const curlCreasePath = includeFallbackPaths && curlProgress > 0.015
    ? pointsToSmoothPath(sheetSidePoints.map((point, index) => ({
        x: lerp(point.x, rollReturnPoints[index].x, 0.48),
        y: lerp(point.y, rollReturnPoints[index].y, 0.48),
      })))
    : "";
  const shadowPath = !includeFallbackPaths || curlProgress <= 0.015
    ? ""
    : `${pointsToSmoothPath(sheetSidePoints.map((point) => ({ ...point, y: point.y + 3 })))} ${pointsToSmoothPath(
        reverseRollReturn.map((point) => ({ ...point, y: point.y + 3 })),
        false,
      )} Z`;
  const minEdgeY = Math.min(...edgePoints.map((point) => point.y));
  const maxEdgeY = Math.max(...edgePoints.map((point) => point.y));
  const fiberScale = Math.max(0.62, Math.min(1.2, h / 720));

  return {
    progress: p,
    visible: true,
    frontX,
    frontY,
    freeEdgeY,
    edgeStartX: entryX,
    edgeStartY: entryY,
    edgeEndX: frontX,
    edgeEndY: frontY,
    bandWidth,
    bandWidths,
    minEdgeY,
    maxEdgeY,
    edgePoints,
    backfacePoints: innerPoints,
    sheetSidePoints,
    rollReturnPoints,
    verticalFiberWidths,
    fiberBandPath,
    verticalFiberBandPath,
    blueLipPath,
    volumeReliefPath,
    fiberFrayPath: makeFrayPath(edgePoints, fiberScale, 0.31, -1),
    backfaceFrayPath: makeFrayPath(innerPoints, fiberScale * 0.68, 0.73, 1),
    tearCrackPath: makeTearCracks(innerPoints, frontX),
    revealPath,
    backfaceEdgePath: pointsToPath(innerPoints),
    sheetSidePath,
    curlFreeEdgePath,
    curlCreasePath,
    shadowPath,
    sheetPath,
    edgePath: curvePath,
  };
}

// Both SVG and WebGL project the same resting paper into page coordinates.
// Keep this offset through opening, reverse scroll and settlement; a fixed
// viewport layer followed by a document layer changes the physical tear.
export function sampleSectionPaperPagePlacement(width: number, height: number, endViewportHeights: number) {
  const referenceTop = height * endViewportHeights;
  const axis = sampleSectionPaperTearAxis(width, height, "left");
  const overscan = Math.max(0, 15 - (Math.min(axis.leftY, axis.rightY) - referenceTop));
  return {
    referenceTop,
    layerTop: -overscan,
    artOffsetY: overscan - referenceTop,
    pageOffsetY: -referenceTop,
  };
}

function applySheetFlutter(
  points: SectionPaperPoint[],
  flutterOffsetPx: number,
  rightToLeft: boolean,
): SectionPaperPoint[] {
  if (flutterOffsetPx === 0 || points.length < 2) return points;
  const directionSign = rightToLeft ? 1 : -1;
  const lastIndex = points.length - 1;

  return points.map((point, index) => {
    const freeEdgeProgress = index / lastIndex;
    const opening = freeEdgeProgress * freeEdgeProgress;
    const lift = 4 * freeEdgeProgress * (1 - freeEdgeProgress);
    return {
      x: point.x + directionSign * flutterOffsetPx * opening,
      y: point.y + flutterOffsetPx * 0.18 * lift,
    };
  });
}

function makeFrayPath(points: SectionPaperPoint[], scale: number, seed: number, outwardY: -1 | 1): string {
  if (points.length < 3) return "";
  const strokes: string[] = [];
  const startX = points[0].x;
  const endX = points[points.length - 1].x;
  const spacing = 7;
  const firstCell = Math.ceil((Math.min(startX, endX) - spacing / 2) / spacing);
  const lastCell = Math.floor((Math.max(startX, endX) - spacing / 2) / spacing);

  for (let cell = firstCell; cell <= lastCell; cell += 1) {
    const grain = stableNoise(cell + seed * 97);
    if (grain < 0.31) continue;
    const cellX = (cell + 0.5) * spacing;
    const point = interpolateByX(points, cellX);
    const previous = interpolateByX(points, cellX - spacing / 2);
    const next = interpolateByX(points, cellX + spacing / 2);
    if (!point || !previous || !next) continue;
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const tangentSlope = Math.abs(dx) < 0.001 ? 0 : dy / dx;
    const length = (0.62 + stableNoise(cell + seed * 131) * 0.88) * scale;
    const angleNoise = stableNoise(cell + seed * 211) - 0.5;
    const endX = point.x + (tangentSlope * 0.22 + angleNoise * 0.46) * length;
    const endY = point.y + outwardY * length;
    const controlX = point.x + (endX - point.x) * 0.42 + angleNoise * 0.2 * length;
    const controlY = point.y + (endY - point.y) * 0.48;
    strokes.push(
      `M ${format(point.x)} ${format(point.y)} Q ${format(controlX)} ${format(controlY)} ${format(endX)} ${format(endY)}`,
    );
  }

  return strokes.join(" ");
}

function interpolateByX(points: SectionPaperPoint[], x: number): SectionPaperPoint | null {
  const first = points[0];
  const last = points.at(-1)!;
  if (x < Math.min(first.x, last.x) || x > Math.max(first.x, last.x)) return null;

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (x < Math.min(start.x, end.x) || x > Math.max(start.x, end.x)) continue;
    const span = end.x - start.x;
    const amount = Math.abs(span) < 0.001 ? 0 : (x - start.x) / span;
    return { x, y: start.y + (end.y - start.y) * amount };
  }

  return null;
}

function stableNoise(value: number): number {
  const wave = Math.sin(value * 127.1 + 311.7) * 43758.5453;
  return wave - Math.floor(wave);
}

export function sampleSectionPaperBounds(frame: SectionPaperFrame, settleTop: number): SectionPaperBounds {
  const margin = 12;
  const backfaceMaxY = frame.backfacePoints.length
    ? Math.max(...frame.backfacePoints.map((point) => point.y))
    : frame.maxEdgeY + frame.bandWidth * 0.88;
  const movingPoints = frame.sheetPath ? [...frame.sheetSidePoints, ...frame.rollReturnPoints] : [];
  const movingMinY = movingPoints.length ? Math.min(...movingPoints.map((point) => point.y)) : frame.minEdgeY;
  const movingMaxY = movingPoints.length ? Math.max(...movingPoints.map((point) => point.y)) : backfaceMaxY;
  return {
    minY: Math.min(frame.minEdgeY, movingMinY) - margin - settleTop,
    maxY: Math.max(backfaceMaxY, movingMaxY) + margin - settleTop,
  };
}

export function sampleSectionPaperColorMaskPaths(
  frame: SectionPaperFrame,
  transitionTop: number,
  width: number,
  height: number,
): SectionPaperColorMaskPaths {
  if (
    !frame.visible ||
    !Number.isFinite(transitionTop) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return { toColorPath: "", fromColorPath: "" };
  }

  const top = Math.max(0, Math.min(height, transitionTop));
  const fullRegion = `M 0 ${format(top)} L ${format(width)} ${format(top)} L ${format(width)} ${format(height)} L 0 ${format(height)} Z`;
  return {
    toColorPath: frame.revealPath,
    fromColorPath: `${fullRegion} ${frame.revealPath}`,
  };
}

export function sampleSectionPaperSettlementPaths(
  frame: SectionPaperFrame,
  sectionTop: number,
  sectionHeight: number,
): SectionPaperSettlementPaths {
  if (!Number.isFinite(sectionTop) || !Number.isFinite(sectionHeight) || sectionHeight <= 0) {
    return { toColorPath: "", fromColorPath: "" };
  }

  const toColorRuns = clipEdgeRuns(frame.edgePoints, sectionTop, true);
  const fromColorRuns = clipEdgeRuns(frame.edgePoints, sectionTop, false);
  const toColorPath = toColorRuns.map((points) => pathToHorizontalEdge(points, sectionTop)).join(" ");
  const fromColorPath = fromColorRuns.map((points) => pathToHorizontalEdge(points, sectionTop)).join(" ");

  return { toColorPath, fromColorPath };
}

export function sectionPaperIntersectsViewport(
  sectionTop: number,
  bounds: SectionPaperBounds,
  viewportHeight: number,
): boolean {
  if (!Number.isFinite(sectionTop) || !Number.isFinite(viewportHeight) || viewportHeight <= 0) return false;
  return sectionTop + bounds.maxY >= 0 && sectionTop + bounds.minY <= viewportHeight;
}

function clipEdgeRuns(
  points: SectionPaperPoint[],
  boundary: number,
  keepBelow: boolean,
): SectionPaperPoint[][] {
  const runs: SectionPaperPoint[][] = [];
  let current: SectionPaperPoint[] | null = null;
  const contains = (point: SectionPaperPoint) => keepBelow ? point.y < boundary : point.y > boundary;

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const startInside = contains(start);
    const endInside = contains(end);

    if (startInside && !current) current = [start];
    if (startInside !== endInside) {
      const ratio = (boundary - start.y) / (end.y - start.y);
      const crossing = {
        x: start.x + (end.x - start.x) * ratio,
        y: boundary,
      };
      if (startInside) {
        current?.push(crossing);
        if (current && current.length > 1) runs.push(current);
        current = null;
      } else {
        current = [crossing, end];
      }
    } else if (endInside) {
      if (!current) current = [start];
      current.push(end);
    } else if (current && current.length > 1) {
      runs.push(current);
      current = null;
    }
  }

  if (current && current.length > 1) runs.push(current);
  return runs;
}

function pathToHorizontalEdge(points: SectionPaperPoint[], y: number): string {
  if (points.length < 2) return "";
  const first = points[0];
  const last = points[points.length - 1];
  return pointsToPath(points) + " L " + format(last.x) + " " + format(y) +
    " L " + format(first.x) + " " + format(y) + " Z";
}

function pointsToPath(points: SectionPaperPoint[], move = true): string {
  if (points.length === 0) return "";
  const first = points[0];
  const prefix = move ? "M" : "L";
  let path = `${prefix} ${format(first.x)} ${format(first.y)}`;
  for (let index = 1; index < points.length; index++) {
    const point = points[index];
    path += ` L ${format(point.x)} ${format(point.y)}`;
  }
  return path;
}

function pointsToSmoothPath(points: SectionPaperPoint[], move = true): string {
  if (points.length === 0) return "";
  if (points.length === 1) return pointsToPath(points, move);

  const first = points[0];
  const prefix = move ? "M" : "L";
  let path = `${prefix} ${format(first.x)} ${format(first.y)}`;

  for (let index = 2; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    path += ` Q ${format(previous.x)} ${format(previous.y)} ${format((previous.x + point.x) / 2)} ${format((previous.y + point.y) / 2)}`;
  }

  const last = points[points.length - 1];
  path += ` L ${format(last.x)} ${format(last.y)}`;
  return path;
}

function format(value: number): string {
  // Keep hundredth-pixel precision without a string -> number -> string round trip.
  return String(Math.round(value * 100) / 100);
}

function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}

function smoothstep(start: number, end: number, value: number): number {
  const t = clamp01((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function fiberNoise(value: number): number {
  return interpolatedNoise(value * 0.075 + 11.7) * 0.68 +
    interpolatedNoise(value * 0.19 + 37.2) * 0.32;
}

function interpolatedNoise(value: number): number {
  const cell = Math.floor(value);
  const fraction = value - cell;
  const eased = fraction * fraction * (3 - 2 * fraction);
  return lerp(stableNoise(cell), stableNoise(cell + 1), eased) * 2 - 1;
}

function sampleSheetSide(
  frontX: number,
  frontY: number,
  freeEdgeY: number,
  height: number,
  rightToLeft: boolean,
  release: number,
): SectionPaperPoint[] {
  const verticalSpan = Math.max(1, freeEdgeY - frontY);
  const points: SectionPaperPoint[] = [];
  const shoulderStrength = lerp(0.15, 0.30, smoothstep(height * 0.36, height * 0.55, verticalSpan));
  for (let index = 0; index < SECTION_PAPER_AXIAL_COUNT; index++) {
    const t = index / (SECTION_PAPER_AXIAL_COUNT - 1);
    const y = frontY + verticalSpan * t;
    const sign = rightToLeft ? 1 : -1;
    // Keep the short opening corner convex. A full-size shoulder on this
    // short sheet folds adjacent surface triangles over one another.
    const shoulder = shoulderStrength * t * Math.exp(-Math.pow((t - 0.075) / 0.12, 2));
    const offset = sign * height * (shoulder - 0.014 * t + 0.010 * Math.sin(t * 12) * smoothstep(0.06, 0.14, t));
    const edgeEnvelope = smoothstep(0, 0.055, t);
    // Torn fibres include irregular notches at several scales, rather than a
    // smooth sine-wave silhouette. Noise is tied to material distance.
    const materialY = t * height * 0.39;
    const microFray = sign * (angularNoise(materialY * 0.16 + 41) * 4.8 +
      angularNoise(materialY * 0.47 + 7) * 2.1 +
      fiberNoise(materialY + 41) * 2.4) * edgeEnvelope;
    points.push({ x: frontX + (offset + microFray) * (1 - release) - sign * height * 0.85 * release * t, y });
  }

  return points;
}

function sampleVerticalFiberWidths(sidePoints: SectionPaperPoint[], width: number, height: number): number[] {
  if (sidePoints.length < 2) return [];
  const maxWidth = Math.min(40, Math.max(18, width * 0.075));
  return sidePoints.map((_, index) => {
    const t = index / (sidePoints.length - 1);
    const growth = smoothstep(0, 0.045, t);
    const targetWidth = clamp(sampleSectionPaperMarginWidth(t * height * 0.88) * 0.45, 12, maxWidth);
    return index === 0 ? 0 : growth * targetWidth;
  });
}

function makeVerticalFiberBandPath(
  sidePoints: SectionPaperPoint[],
  widths: number[],
  fiberSideSign: -1 | 1,
): string {
  if (sidePoints.length < 2) return "";
  return ribbonPath(sidePoints, offsetByNormal(sidePoints, widths, fiberSideSign));
}

function makeBlueLipPath(
  sidePoints: SectionPaperPoint[],
  fiberSideSign: -1 | 1,
  height: number,
): string {
  if (sidePoints.length < 2) return "";
  const firstY = sidePoints[0].y;
  const scale = Math.max(0.62, Math.min(1, height / 720));
  const widths = sidePoints.map((point) => {
    const distance = point.y - firstY;
    const roundedTip = smoothstep(0, 9 * scale, distance);
    const shoulderFalloff = 1 - smoothstep(66 * scale, 152 * scale, distance);
    const softVariation = 0.88 + 0.12 * Math.sin(distance * 0.055 + 0.4);
    return 12 * scale * roundedTip * shoulderFalloff * softVariation;
  });
  const inside = offsetByNormal(sidePoints, widths.map((value) => value * 0.2), fiberSideSign);
  const outside = offsetByNormal(sidePoints, widths, -fiberSideSign as -1 | 1);
  return ribbonPath(inside, outside);
}

function makeVolumeReliefPath(
  sidePoints: SectionPaperPoint[],
  fiberSideSign: -1 | 1,
  height: number,
  lift: number,
): string {
  if (sidePoints.length < 2) return "";
  const baseWidth = clamp(height * 0.19, 90, 180) * (0.3 + 0.7 * lift);
  const startY = sidePoints[0].y;
  const endY = sidePoints.at(-1)!.y;
  const widths = sidePoints.map((point) => {
    const t = (point.y - startY) / Math.max(1, endY - startY);
    const topFade = smoothstep(0, 0.055, t);
    const bottomFade = 1 - smoothstep(0.84, 1, t);
    return baseWidth * topFade * bottomFade * Math.sin(t * Math.PI / 2);
  });
  return ribbonPath(sidePoints, offsetByNormal(sidePoints, widths, -fiberSideSign as -1 | 1));
}

function offsetByNormal(
  points: SectionPaperPoint[],
  distances: number[],
  sideSign: -1 | 1,
): SectionPaperPoint[] {
  return points.map((point, index) => {
    const previous = points[Math.max(0, index - 1)];
    const next = points[Math.min(points.length - 1, index + 1)];
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const length = Math.max(0.001, Math.hypot(dx, dy));
    let nx = dy / length;
    let ny = -dx / length;
    if (nx * sideSign < 0) {
      nx *= -1;
      ny *= -1;
    }
    const distance = distances[index] ?? 0;
    return { x: point.x + nx * distance, y: point.y + ny * distance };
  });
}

function ribbonPath(inner: SectionPaperPoint[], outer: SectionPaperPoint[]): string {
  if (inner.length < 2 || outer.length !== inner.length) return "";
  return `${pointsToSmoothPath(inner)} ${pointsToSmoothPath([...outer].reverse(), false)} Z`;
}

function sampleRollReturn(
  sheetSidePoints: SectionPaperPoint[],
  width: number,
  height: number,
  progress: number,
  rightToLeft: boolean,
): SectionPaperPoint[] {
  const directionSign = rightToLeft ? 1 : -1;
  const denominator = Math.max(1, sheetSidePoints.length - 1);
  const root = sheetSidePoints[0];
  const spreadProgress = smoothstep(0.015, 0.19, progress);
  const release = 1 - smoothstep(0.78, 0.94, progress);
  // Do not clamp this boundary to the viewport. A broad sheet can extend off
  // screen; clipping its vertices created the old small, sail-shaped flap.
  const posterUnfold = smoothstep(0.07, 0.26, progress);
  // The corner enters already folded open. Growing its width from zero left
  // a long white needle beside the exposed background in the first frames.
  const maxSpread = height * Math.max(0.69, lerp(0.69, 1.42, posterUnfold) * spreadProgress) * release;

  return sheetSidePoints.map((point, index) => {
    const t = index / denominator;
    return {
      x: root.x + directionSign * (maxSpread - height * 0.85 * (1 - release)) * t,
      y: root.y + (point.y - root.y) + height * 0.155 * t * release,
    };
  });
}

function angularNoise(value: number): number {
  const cell = Math.floor(value);
  return lerp(stableNoise(cell), stableNoise(cell + 1), value - cell) * 2 - 1;
}

function connectTearRoot(
  inner: SectionPaperPoint[],
  fold: SectionPaperPoint[],
  width: number,
  height: number,
  progress: number,
): SectionPaperPoint[] {
  const root = fold[0];
  const end = fold.at(-1)!;
  const span = end.x - root.x;
  const joining = (1 - smoothstep(0.78, 0.94, progress)) *
    smoothstep(0, height * 0.16, Math.abs(span));
  if (joining === 0 || Math.abs(span) < 1) return inner;
  // As the crease becomes vertical its x-span approaches zero. Limit the
  // connection in material space too, so it cannot pull a long pulp tongue
  // down the fold or suddenly switch sides when the crease passes vertical.
  const joinLength = Math.min(width * 0.085, height * 0.11, 104,
    Math.abs(span) * lerp(1, 0.09, smoothstep(0.72, 0.82, progress)));
  return inner.map((point) => {
    const distance = Math.abs(point.x - root.x);
    const amount = (1 - smoothstep(joinLength * 0.85, joinLength * 1.6, distance)) * joining;
    const along = (point.x - root.x) / span;
    if (amount === 0 || along < 0 || along > 1) return point;
    const index = along * (fold.length - 1);
    const lower = Math.floor(index);
    const next = Math.min(fold.length - 1, lower + 1);
    const foldY = lerp(fold[lower].y, fold[next].y, index - lower);
    const overlap = smoothstep(0, 8, distance) * 1.4;
    return { x: point.x, y: Math.max(point.y, lerp(point.y, foldY + overlap, amount)) };
  });
}

function makeTearCracks(points: SectionPaperPoint[], rootX: number): string {
  const segments: string[] = [];
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return "";
  const minX = Math.min(first.x, last.x);
  const maxX = Math.max(first.x, last.x);
  for (let cell = Math.ceil(minX / 19); cell * 19 <= maxX; cell++) {
    const x = cell * 19;
    const distance = Math.abs(x - rootX);
    // Keep fractures on every revealed material cell. Restricting them to a
    // moving window behind the tip made older cracks disappear during a tear.
    if (distance < 10) continue;
    const point = interpolateByX(points, x);
    if (!point) continue;
    if (stableNoise(cell + 53) < 0.28) continue;
    const length = 3 + stableNoise(cell + 17) * 7;
    const dx = (stableNoise(cell + 91) - 0.5) * length;
    const middle = {x: point.x + dx * 0.45 + 0.8, y: point.y - length * 0.45};
    const tip = {x: point.x + dx, y: point.y - length};
    segments.push(`M ${format(point.x)} ${format(point.y + 0.4)} L ${format(middle.x)} ${format(middle.y)} L ${format(tip.x)} ${format(tip.y)}`);
    if (stableNoise(cell + 33) > 0.55) {
      segments.push(`M ${format(middle.x)} ${format(middle.y)} l ${format(-2 - dx * 0.2)} ${format(-length * 0.3)}`);
    }
  }
  return segments.join(" ");
}

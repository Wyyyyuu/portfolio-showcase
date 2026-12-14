import { SECTION_PAPER_AXIAL_COUNT, type SectionPaperFrame, type SectionPaperPoint } from "./section-paper.ts";

export const SECTION_PAPER_SURFACE_ACROSS_SEGMENTS = 48;
// Preserve the small, irregular bites along the silhouette after resampling.
export const SECTION_PAPER_SURFACE_AXIAL_COUNT = SECTION_PAPER_AXIAL_COUNT;
export const SECTION_PAPER_SURFACE_THICKNESS_PX = 0.85;

export interface SectionPaperSurfaceData {
  axialCount: number;
  acrossSegments: number;
  valid: boolean;
  lift: number;
  depth: number;
  freeEdgeLength: number;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  across: Float32Array;
  indices: Uint32Array;
  edgePositions: Float32Array;
  edgeUvs: Float32Array;
  edgeIndices: Uint32Array;
  shadowPositions: Float32Array;
  materialHeight: number;
  bowProfile: Float64Array;
  depthProfile: Float64Array;
  boundaryIndices: Uint32Array;
}

export function createSectionPaperSurfaceData(
  axialCount: number,
  acrossSegments = SECTION_PAPER_SURFACE_ACROSS_SEGMENTS,
): SectionPaperSurfaceData {
  const safeAxialCount = Math.max(0, Math.floor(axialCount));
  const safeAcrossSegments = Math.max(1, Math.floor(acrossSegments));
  const vertexCount = safeAxialCount * (safeAcrossSegments + 1);
  const edgePointCount = safeAxialCount * 2 + safeAcrossSegments;
  const edgeVertexCount = edgePointCount * 2;
  const rows = safeAcrossSegments + 1;
  const bowProfile = new Float64Array(rows);
  const depthProfile = new Float64Array(rows);
  const across = new Float32Array(vertexCount);
  for (let u = 0; u < rows; u++) {
    const t = u / safeAcrossSegments;
    const fold = Math.max(0, Math.exp(-Math.pow((t - 0.72) / 0.18, 2)) - t * Math.exp(-Math.pow(0.28 / 0.18, 2)));
    bowProfile[u] = Math.sin(Math.PI * t);
    depthProfile[u] = 0.52 * (1 - t) + 0.46 * fold + 0.12 * bowProfile[u];
    for (let v = 0; v < safeAxialCount; v++) across[v * rows + u] = t;
  }
  const boundaryIndices = new Uint32Array(edgePointCount);
  let boundaryIndex = 0;
  for (let v = 0; v < safeAxialCount; v++) boundaryIndices[boundaryIndex++] = v * rows;
  for (let u = 1; u <= safeAcrossSegments; u++) boundaryIndices[boundaryIndex++] = (safeAxialCount - 1) * rows + u;
  for (let v = safeAxialCount - 2; v >= 0; v--) boundaryIndices[boundaryIndex++] = v * rows + safeAcrossSegments;

  return {
    axialCount: safeAxialCount,
    acrossSegments: safeAcrossSegments,
    valid: false,
    lift: 0,
    depth: 0,
    freeEdgeLength: 0,
    positions: new Float32Array(vertexCount * 3),
    normals: new Float32Array(vertexCount * 3),
    uvs: new Float32Array(vertexCount * 2),
    across,
    indices: createGridIndices(safeAxialCount, safeAcrossSegments),
    edgePositions: new Float32Array(edgeVertexCount * 3),
    edgeUvs: new Float32Array(edgeVertexCount * 2),
    edgeIndices: createEdgeIndices(edgePointCount),
    shadowPositions: new Float32Array(vertexCount * 3),
    materialHeight: 0,
    bowProfile,
    depthProfile,
    boundaryIndices,
  };
}

export function sampleSectionPaperCurlLift(progress: number): number {
  const p = clamp01(progress);
  const lateFold = smoothstep(0.78, 0.94, p);
  return Math.pow(Math.sin(Math.PI * p), 0.85) * (1 - lateFold);
}

export function sampleSectionPaperSurface(
  frame: SectionPaperFrame,
  viewportWidth: number,
  viewportHeight: number,
  pageOffsetY = 0,
  acrossSegments = SECTION_PAPER_SURFACE_ACROSS_SEGMENTS,
): SectionPaperSurfaceData {
  const data = createSectionPaperSurfaceData(SECTION_PAPER_SURFACE_AXIAL_COUNT, acrossSegments);
  updateSectionPaperSurfaceData(data, frame, viewportWidth, viewportHeight, pageOffsetY);
  return data;
}

export function updateSectionPaperSurfaceData(
  data: SectionPaperSurfaceData,
  frame: SectionPaperFrame,
  viewportWidth: number,
  viewportHeight: number,
  pageOffsetY = 0,
): boolean {
  const points = resampleBoundary(frame.sheetSidePoints, data.axialCount);
  const returns = resampleBoundary(frame.rollReturnPoints, data.axialCount);
  const validSize = Number.isFinite(viewportWidth) && Number.isFinite(viewportHeight) && viewportWidth > 0 && viewportHeight > 0;
  const validFrame = frame.visible && frame.sheetPath.length > 0 && points.length >= 2 && points.length === returns.length;
  if (!validSize || !validFrame || data.axialCount !== points.length) {
    data.valid = false;
    data.lift = 0;
    data.depth = 0;
    data.freeEdgeLength = 0;
    data.positions.fill(0);
    data.normals.fill(0);
    data.edgePositions.fill(0);
    data.shadowPositions.fill(0);
    return false;
  }

  const width = Math.max(1, viewportWidth);
  const height = Math.max(1, viewportHeight);
  // The shared canvas is fixed; its paper is anchored to the document just
  // like the absolute SVG layer. Only this projection depends on scroll.
  const offsetY = Number.isFinite(pageOffsetY) ? pageOffsetY : 0;
  const lift = sampleSectionPaperCurlLift(frame.progress);
  const maxDepth = height * 0.115 * lift;
  const rows = data.acrossSegments + 1;
  const sign = returns.at(-1)!.x >= points.at(-1)!.x ? 1 : -1;
  let freeEdgeLength = 0;
  if (data.materialHeight !== height) updateMaterialCoordinates(data, height);

  for (let index = 0; index < points.length; index += 1) {
    const side = points[index];
    const hinge = returns[index];
    const axial = index / (points.length - 1);
    if (index > 0) freeEdgeLength += distance(points[index - 1], side);
    const chordX = hinge.x - side.x;
    const chordY = hinge.y - side.y;

    for (let acrossIndex = 0; acrossIndex < rows; acrossIndex += 1) {
      const across = acrossIndex / data.acrossSegments;
      // A conical fold fans out from the tear tip. Most of the paper remains
      // a broad face; curvature is concentrated near a diagonal fold. The
      // torn side is the lifted free edge, not the root of a cylindrical tube.
      const bow = data.bowProfile[acrossIndex];
      const z = maxDepth * axial * data.depthProfile[acrossIndex];
      const x = side.x + chordX * across + sign * height * 0.009 * axial * bow * lift;
      const y = side.y + chordY * across - height * 0.036 * axial * bow * lift;
      const vertexIndex = index * rows + acrossIndex;
      const positionOffset = vertexIndex * 3;
      data.positions[positionOffset] = x - width / 2;
      data.positions[positionOffset + 1] = height / 2 - y;
      data.positions[positionOffset + 2] = z;
      data.shadowPositions[positionOffset] = x - sign * z * 0.44 - width / 2;
      data.shadowPositions[positionOffset + 1] = height / 2 - (y + z * 0.20 + 2);
      data.shadowPositions[positionOffset + 2] = -2;
    }
  }

  writeNormals(data.positions, data.normals, data.axialCount, data.acrossSegments);
  if (sign < 0) {
    for (let index = 0; index < data.normals.length; index += 1) data.normals[index] *= -1;
  }
  writeSheetEdges(data);
  // Compute lighting/perimeter in paper space before projection. Deriving
  // normals from translated Float32 vertices would introduce scroll jitter.
  if (offsetY !== 0) {
    for (const buffer of [data.positions, data.edgePositions, data.shadowPositions]) {
      for (let index = 1; index < buffer.length; index += 3) buffer[index] -= offsetY;
    }
  }
  data.valid = true;
  data.lift = lift;
  data.depth = maxDepth;
  data.freeEdgeLength = freeEdgeLength;
  return true;
}

function writeSheetEdges(data: SectionPaperSurfaceData) {
  // Follow the entire visible silhouette: torn side, lower free edge, then
  // the folded edge back to the tip. Every edge uses the surface's vertices.
  const boundary = data.boundaryIndices;
  for (let i = 0; i < boundary.length; i += 1) {
    const source = boundary[i] * 3;
    const previous = boundary[Math.max(0, i - 1)] * 3;
    const next = boundary[Math.min(boundary.length - 1, i + 1)] * 3;
    const dx = data.positions[next] - data.positions[previous];
    const dy = data.positions[next + 1] - data.positions[previous + 1];
    const length = Math.max(1, Math.hypot(dx, dy));
    const edge = i * 6;
    data.edgePositions[edge] = data.positions[source];
    data.edgePositions[edge + 1] = data.positions[source + 1];
    data.edgePositions[edge + 2] = data.positions[source + 2] + 0.15;
    data.edgePositions[edge + 3] = data.positions[source] + dy / length * SECTION_PAPER_SURFACE_THICKNESS_PX;
    data.edgePositions[edge + 4] = data.positions[source + 1] - dx / length * SECTION_PAPER_SURFACE_THICKNESS_PX;
    data.edgePositions[edge + 5] = data.positions[source + 2] - 0.7;
  }
}

function updateMaterialCoordinates(data: SectionPaperSurfaceData, height: number) {
  // Fixed material coordinates only change on resize, never during a scroll.
  const rows = data.acrossSegments + 1;
  for (let v = 0; v < data.axialCount; v++) {
    const axial = v / (data.axialCount - 1);
    for (let u = 0; u < rows; u++) {
      const offset = (v * rows + u) * 2;
      data.uvs[offset] = u / data.acrossSegments * axial * height * 1.42 / 260;
      data.uvs[offset + 1] = axial * height * 0.88 / 260;
    }
  }
  for (let i = 0; i < data.boundaryIndices.length; i++) {
    const offset = i * 4;
    const y = i / data.boundaryIndices.length * height / 260;
    data.edgeUvs[offset] = 0;
    data.edgeUvs[offset + 1] = y;
    data.edgeUvs[offset + 2] = 1;
    data.edgeUvs[offset + 3] = y;
  }
  data.materialHeight = height;
}

function writeNormals(
  positions: Float32Array,
  normals: Float32Array,
  axialCount: number,
  acrossSegments: number,
) {
  const rows = acrossSegments + 1;

  for (let axialIndex = 0; axialIndex < axialCount; axialIndex += 1) {
    for (let acrossIndex = 0; acrossIndex <= acrossSegments; acrossIndex += 1) {
      const index = axialIndex * rows + acrossIndex;
      const ap = (Math.max(0, axialIndex - 1) * rows + acrossIndex) * 3;
      const an = (Math.min(axialCount - 1, axialIndex + 1) * rows + acrossIndex) * 3;
      // The tip is a fan: its coincident vertices have no across tangent.
      // Use the first open row to give them finite, correctly signed normals.
      const acrossRow = Math.min(axialCount - 1, Math.max(1, axialIndex));
      const up = (acrossRow * rows + Math.max(0, acrossIndex - 1)) * 3;
      const un = (acrossRow * rows + Math.min(acrossSegments, acrossIndex + 1)) * 3;
      const axialX = positions[an] - positions[ap];
      const axialY = positions[an + 1] - positions[ap + 1];
      const axialZ = positions[an + 2] - positions[ap + 2];
      const acrossX = positions[un] - positions[up];
      const acrossY = positions[un + 1] - positions[up + 1];
      const acrossZ = positions[un + 2] - positions[up + 2];
      let normalX = axialY * acrossZ - axialZ * acrossY;
      let normalY = axialZ * acrossX - axialX * acrossZ;
      let normalZ = axialX * acrossY - axialY * acrossX;
      const length = Math.max(0.001, Math.hypot(normalX, normalY, normalZ));
      normalX /= length;
      normalY /= length;
      normalZ /= length;
      const offset = index * 3;
      normals[offset] = normalX;
      normals[offset + 1] = normalY;
      normals[offset + 2] = normalZ;
    }
  }
}

function createGridIndices(axialCount: number, acrossSegments: number): Uint32Array {
  const indices = new Uint32Array(Math.max(0, axialCount - 2) * acrossSegments * 6 +
    (axialCount > 1 ? acrossSegments * 3 : 0));
  const rows = acrossSegments + 1;
  let offset = 0;
  for (let axialIndex = 0; axialIndex < axialCount - 1; axialIndex += 1) {
    for (let acrossIndex = 0; acrossIndex < acrossSegments; acrossIndex += 1) {
      const topLeft = axialIndex * rows + acrossIndex;
      const topRight = topLeft + 1;
      const bottomLeft = topLeft + rows;
      const bottomRight = bottomLeft + 1;
      if (axialIndex > 0) {
        indices[offset++] = topLeft;
        indices[offset++] = bottomLeft;
        indices[offset++] = topRight;
      }
      indices[offset++] = topRight;
      indices[offset++] = bottomLeft;
      indices[offset++] = bottomRight;
    }
  }
  return indices;
}

function createEdgeIndices(axialCount: number): Uint32Array {
  const indices = new Uint32Array(Math.max(0, axialCount - 1) * 6);
  let offset = 0;
  for (let index = 0; index < axialCount - 1; index += 1) {
    const current = index * 2;
    const next = current + 2;
    indices[offset++] = current;
    indices[offset++] = next;
    indices[offset++] = current + 1;
    indices[offset++] = current + 1;
    indices[offset++] = next;
    indices[offset++] = next + 1;
  }
  return indices;
}

function distance(start: SectionPaperPoint, end: SectionPaperPoint): number {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

function resampleBoundary(points: readonly SectionPaperPoint[], count: number): readonly SectionPaperPoint[] {
  if (points.length < 2 || count < 2) return [];
  if (points.length === count) return points;
  return Array.from({ length: count }, (_, index) => {
    const sourceIndex = index / (count - 1) * (points.length - 1);
    const lower = Math.floor(sourceIndex);
    const upper = Math.min(points.length - 1, lower + 1);
    const t = sourceIndex - lower;
    return {
      x: points[lower].x + (points[upper].x - points[lower].x) * t,
      y: points[lower].y + (points[upper].y - points[lower].y) * t,
    };
  });
}

function smoothstep(start: number, end: number, value: number): number {
  const t = clamp01((value - start) / Math.max(0.001, end - start));
  return t * t * (3 - 2 * t);
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}


import { clamp01, type ScrollDirection } from "./progress.ts";

export const TEAR_EDGE_SAMPLE_COUNT = 257;
export const TEAR_EDGE_AMPLITUDE = 0.016;

function seededNoise(count: number, seed: number): number[] {
  let value = seed >>> 0;
  const controlCount = 13;
  const control: number[] = [];
  for (let index = 0; index < controlCount; index += 1) {
    value = (value * 1664525 + 1013904223) >>> 0;
    control.push((value / 0xffffffff) * 2 - 1);
  }

  return Array.from({ length: count }, (_, index) => {
    const x = (index / (count - 1)) * (controlCount - 1);
    const left = Math.floor(x);
    const t = x - left;
    const a = control[Math.max(0, left - 1)];
    const b = control[left];
    const c = control[Math.min(controlCount - 1, left + 1)];
    const d = control[Math.min(controlCount - 1, left + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  });
}

export const TEAR_EDGE_PROFILE = Object.freeze(seededNoise(TEAR_EDGE_SAMPLE_COUNT, 0x5eedc0de));
let activeProfile: readonly number[] = TEAR_EDGE_PROFILE;

export function setTearEdgeProfile(profile: readonly number[]): void {
  if (profile.length < 2 || profile.some((value) => !Number.isFinite(value))) return;
  activeProfile = Object.freeze([...profile]);
}

export function getTearEdgeProfile(): readonly number[] {
  return activeProfile;
}

export function sampleTearProfile(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  const position = Math.max(0, Math.min(1, amount)) * (activeProfile.length - 1);
  const index = Math.min(activeProfile.length - 2, Math.floor(position));
  return activeProfile[index] + (activeProfile[index + 1] - activeProfile[index]) * (position - index);
}

export function sampleTearEdge(
  progress: number,
  direction: ScrollDirection,
  viewportWidth: number,
  verticalProgress: number,
): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0 || !Number.isFinite(verticalProgress)) return 0;
  const p = clamp01(progress);
  const y = clamp01(verticalProgress);
  const noise = sampleTearProfile(y);
  const directionalStart = direction === 1 ? 1 - p : p;
  const edge = directionalStart + noise * TEAR_EDGE_AMPLITUDE * Math.sin(Math.PI * p) * direction;
  return Math.max(0, Math.min(1, edge)) * viewportWidth;
}

export function buildTearCoverPolygon(
  progress: number,
  direction: ScrollDirection,
  viewportWidth: number,
  viewportHeight: number,
): string {
  if (!Number.isFinite(viewportWidth) || !Number.isFinite(viewportHeight) || viewportWidth <= 0 || viewportHeight <= 0) {
    return "polygon(0 0, 100% 0, 100% 100%, 0 100%)";
  }

  const p = clamp01(progress);
  const points: string[] = [];
  const add = (x: number, y: number) => points.push(`${(x * 100).toFixed(3)}% ${(y * 100).toFixed(3)}%`);
  if (direction === 1) {
    add(0, 0);
    add(sampleTearEdge(p, direction, viewportWidth, 0) / viewportWidth, 0);
    for (let index = 1; index < TEAR_EDGE_SAMPLE_COUNT; index += 1) {
      const y = index / (TEAR_EDGE_SAMPLE_COUNT - 1);
      add(sampleTearEdge(p, direction, viewportWidth, y) / viewportWidth, y);
    }
    add(0, 1);
  } else {
    add(100 / 100, 0);
    add(sampleTearEdge(p, direction, viewportWidth, 0) / viewportWidth, 0);
    for (let index = 1; index < TEAR_EDGE_SAMPLE_COUNT; index += 1) {
      const y = index / (TEAR_EDGE_SAMPLE_COUNT - 1);
      add(sampleTearEdge(p, direction, viewportWidth, y) / viewportWidth, y);
    }
    add(1, 1);
  }
  return `polygon(${points.join(",")})`;
}

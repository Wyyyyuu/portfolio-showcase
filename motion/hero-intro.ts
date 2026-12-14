import { clamp01, segmentProgress } from "./progress.ts";
import { sampleTearProfile } from "./tear-edge.ts";

export interface HeroPortraitLayout {
  finalHeight: number;
  finalTop: number;
  introScale: number;
  introTop: number;
}

export interface HeroIntroSample {
  progress: number;
  title: number;
  face: number;
  unroll: number;
  portrait: number;
  headTear: number;
  phase: "face" | "name" | "tear" | "objects" | "complete";
}

export const HEAD_TEAR_START_FRONT = -0.03;
export const HEAD_TEAR_END_FRONT = 1.42;
export const HEAD_TEAR_SLOPE = 0.42;
export const HEAD_PEEL_TAIL_COMPRESSION = 0.4;
export const STICKER_UNROLL_RADIUS = 0.09;
export const STICKER_UNROLL_START = 0.02;
export const HEAD_TEAR_BASE = 0.57;
export const HEAD_TEAR_END_LIFT = 0.034;
export const HEAD_TEAR_CENTER_DIP = 0.018;
export const HEAD_TEAR_SIDE_POWER = 1.35;
export const HEAD_TEAR_NOISE_AMPLITUDE = 0.014;
export const HEAD_TEAR_COARSE_AMPLITUDE = 0.018;
export const HEAD_TEAR_MICRO_AMPLITUDE = 0.0012;
const ZOOM_END_MS = 2380;
const INTRO_TIMING_MS = {
  faceEnd: 110,
  unrollEnd: 1550,
  zoomStart: 650,
  zoomMidpoint: 1650,
  tearStart: ZOOM_END_MS,
  tearEnd: ZOOM_END_MS + 1000,
} as const;

const TITLE_START_MS = INTRO_TIMING_MS.tearEnd + 90;
const TITLE_END_MS = TITLE_START_MS + 1550;
export const HERO_INTRO_DURATION_MS = TITLE_END_MS + 70;

export function advanceHeroIntroElapsed(elapsedMs: number, frameMs: number): number {
  const { tearStart, tearEnd } = INTRO_TIMING_MS;
  const easedFrameMs = Math.min(frameMs, 64);
  if (elapsedMs < tearStart) return Math.min(elapsedMs + easedFrameMs, tearStart);
  // Use real time for the tear, and give the fully open sticker its own frame.
  if (elapsedMs < tearEnd) return Math.min(elapsedMs + frameMs, tearEnd);
  return elapsedMs + easedFrameMs;
}

export function heroIntroPlaybackProgress(elapsedMs: number): number {
  return elapsedMs >= HERO_INTRO_DURATION_MS ? 1 : clamp01(elapsedMs / HERO_INTRO_DURATION_MS);
}

export function heroPortraitLayout(width: number, height: number): HeroPortraitLayout {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 1;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 1;
  if (safeWidth <= 700) {
    const finalHeight = Math.min(safeWidth * 0.98, safeHeight * 0.5);
    const introScale = 2 / 3;
    return {
      finalHeight,
      finalTop: Math.max(110, safeHeight * 0.15),
      introScale,
      introTop: (safeHeight - finalHeight * introScale) / 2,
    };
  }

  const unconstrainedHeight = safeHeight * 1.55;
  const widthLimitedHeight = safeWidth * 1.4 * (1278 / 1230);
  const widthConstrained = unconstrainedHeight > widthLimitedHeight;
  const originalFinalHeight = Math.min(unconstrainedHeight, widthLimitedHeight);
  const originalFinalTop = widthConstrained
    ? safeHeight * 0.51 - originalFinalHeight * 0.43
    : -safeHeight * 0.21;
  const finalHeight = originalFinalHeight * 0.88;
  const finalTop = originalFinalTop + (originalFinalHeight - finalHeight);
  const introScale = 1 / 3;

  return {
    finalHeight,
    finalTop,
    introScale,
    introTop: (safeHeight - finalHeight * introScale) / 2,
  };
}

export function sampleHeroPortraitPlacement(layout: HeroPortraitLayout, progress: number) {
  const t = clamp01(progress);
  if (t === 0) return { top: layout.introTop, scale: layout.introScale };
  if (t === 1) return { top: layout.finalTop, scale: 1 };

  const half = 2 * Math.min(t, 1 - t);
  const exponent = 10;
  const easedHalf = (2 ** (exponent * half) - 1) / (2 ** exponent - 1) / 2;
  const zoom = t < 0.5 ? easedHalf : 1 - easedHalf;

  // A camera push changes apparent size in inverse proportion to its distance.
  const scale = 1 / ((1 - zoom) / layout.introScale + zoom);
  const introCenter = layout.introTop + layout.finalHeight * layout.introScale / 2;
  const finalCenter = layout.finalTop + layout.finalHeight / 2;
  const center = introCenter + (finalCenter - introCenter) * zoom;
  return { top: center - layout.finalHeight * scale / 2, scale };
}

export function sampleHeroIntro(value: number): HeroIntroSample {
  const progress = clamp01(value);
  const at = (ms: number) => ms / HERO_INTRO_DURATION_MS;
  const segment = (start: number, end: number) => segmentProgress(progress, at(start), at(end));
  // Keep the initial camera push and shorten its slow settling half.
  const portrait = progress < at(INTRO_TIMING_MS.zoomMidpoint)
    ? 0.5 * segment(INTRO_TIMING_MS.zoomStart, INTRO_TIMING_MS.zoomMidpoint)
    : 0.5 + 0.5 * segment(INTRO_TIMING_MS.zoomMidpoint, ZOOM_END_MS);
  const phase: HeroIntroSample["phase"] = progress < at(INTRO_TIMING_MS.zoomStart)
    ? "face"
    : progress < at(INTRO_TIMING_MS.tearStart)
      ? "name"
      : progress < at(INTRO_TIMING_MS.tearEnd)
        ? "tear"
        : progress < 1
          ? "objects"
          : "complete";

  return {
    progress,
    face: segment(0, INTRO_TIMING_MS.faceEnd),
    unroll: easePaper(segment(0, INTRO_TIMING_MS.unrollEnd)),
    title: segment(TITLE_START_MS, TITLE_END_MS),
    portrait,
    headTear: easePaper(segment(INTRO_TIMING_MS.tearStart, INTRO_TIMING_MS.tearEnd)),
    phase,
  };
}

function easePaper(progress: number) {
  return progress < .5 ? 2 * progress ** 2 : 1 - 2 * (1 - progress) ** 2;
}

export function shouldPlayHeroIntro(input: {
  hash: string;
  scrollY: number;
  navigationType: string | undefined;
  reducedMotion: boolean;
}): boolean {
  return !input.hash
    && Number.isFinite(input.scrollY)
    && input.scrollY < 2
    && input.navigationType !== "back_forward"
    && !input.reducedMotion;
}

function fract(value: number): number {
  return value - Math.floor(value);
}

function smoothUnit(value: number): number {
  const clamped = clamp01(value);
  return clamped * clamped * (3 - 2 * clamped);
}

function microTear(x: number, width: number): number {
  const position = clamp01(x) * Math.max(width, 1) / 5;
  const cell = Math.floor(position);
  const blend = smoothUnit(fract(position));
  const hash = (index: number) => fract(Math.sin(index * 127.1 + 311.7) * 43758.5453) * 2 - 1;
  return hash(cell) + (hash(cell + 1) - hash(cell)) * blend;
}

function coarseTear(x: number): number {
  const position = clamp01(x) * 13.7;
  const cell = Math.floor(position);
  const blend = smoothUnit(fract(position));
  const hash = (index: number) => fract(Math.sin(index * 37.7 + 91.1) * 43758.5453) * 2 - 1;
  const left = hash(cell);
  const right = hash(cell + 1);
  return left + (right - left) * blend;
}

export function sampleHeadTearContour(x: number): number {
  const normalizedX = clamp01(Number.isFinite(x) ? x : 0.5);
  const sideLift = Math.pow(Math.abs(normalizedX * 2 - 1), HEAD_TEAR_SIDE_POWER);
  return HEAD_TEAR_BASE + sideLift * HEAD_TEAR_END_LIFT - (1 - sideLift) * HEAD_TEAR_CENTER_DIP;
}

export function sampleHeadTearEdge(x: number, width: number, height: number, progress: number): number {
  void progress;
  if (![x, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return HEAD_TEAR_BASE;
  const normalizedX = clamp01(x);
  const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
  const endBlend = smooth((normalizedX - 0.12) / 0.10) * smooth((0.88 - normalizedX) / 0.10);
  return sampleHeadTearContour(normalizedX)
    + (sampleTearProfile(normalizedX) * HEAD_TEAR_NOISE_AMPLITUDE
    + coarseTear(normalizedX) * HEAD_TEAR_COARSE_AMPLITUDE
    + microTear(normalizedX, width) * HEAD_TEAR_MICRO_AMPLITUDE) * endBlend;
}

export function sampleHeadTearFront(progress: number): number {
  return HEAD_TEAR_START_FRONT + (HEAD_TEAR_END_FRONT - HEAD_TEAR_START_FRONT) * clamp01(progress);
}

export function sampleHeadPeelPose(progress: number, width: number, height: number) {
  const t = clamp01(progress);
  const departure = smoothUnit((t - .8) / .2);
  return {
    radius: Math.max(1, width * (.04 + t * .022)),
    shiftX: width * .24 * departure,
    shiftY: -height * .23 * departure,
    opacity: 1 - smoothUnit((t - .91) / .09),
  };
}

export function sampleHeadPeelStrip(q: number, front: number, slope: number, radius: number) {
  const normalLength = Math.hypot(1, slope);
  const distance = Math.max(0, (front - q) / normalLength);
  const angle = Math.min(distance / radius, Math.PI);
  const tail = Math.max(0, distance - Math.PI * radius);
  const curl = distance - radius * Math.sin(angle) + tail * HEAD_PEEL_TAIL_COMPRESSION;
  return { q: q + curl * normalLength, yOffset: curl * slope / normalLength };
}

export function isHeadTearSectionOpen(x: number, progress: number, imageY = sampleHeadTearContour(x)): boolean {
  return Number.isFinite(x) && x + HEAD_TEAR_SLOPE * (1 - imageY) < sampleHeadTearFront(progress);
}

export function sampleHeadTearStage(progress: number): "closed" | "left" | "middle" | "right" | "open" {
  const value = clamp01(progress);
  if (value <= 0.001) return "closed";
  if (value >= 0.999) return "open";
  if (value < 0.33) return "left";
  if (value < 0.66) return "middle";
  return "right";
}

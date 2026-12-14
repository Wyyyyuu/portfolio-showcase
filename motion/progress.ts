export type ScrollDirection = 1 | -1;

export interface JourneyProgress {
  localJourney: number;
  hero: number;
  faceReveal: number;
  headTear: number;
  heroObjects: number;
  paperOne: number;
  interest: number;
  paperTwo: number;
  about: number;
  activeScene: "hero" | "interest" | "about";
  transition: 0 | 1 | 2;
  paperProgress: number;
  paperDirection: ScrollDirection;
}

export const JOURNEY_RANGE = {
  paperOneStart: 0.5,
  paperOneEnd: 0.9,
  paperTwoStart: 1,
  paperTwoEnd: 1,
} as const;

export const MOBILE_JOURNEY_RANGE = {
  paperOneStart: 0.16,
  paperOneEnd: 0.52,
} as const;

export function clamp01(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export function segmentProgress(value: number, start: number, end: number): number {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return clamp01((clamp01(value) - start) / (end - start));
}

export function sampleJourneyProgress(value: number, profile: "desktop" | "mobile" = "desktop"): JourneyProgress {
  const localJourney = clamp01(value);
  const paperOneRange = profile === "mobile" ? MOBILE_JOURNEY_RANGE : JOURNEY_RANGE;
  const hero = segmentProgress(localJourney, 0, 0.42);
  const paperOne = segmentProgress(localJourney, paperOneRange.paperOneStart, paperOneRange.paperOneEnd);
  const interest = segmentProgress(localJourney, paperOneRange.paperOneEnd, 1);
  const paperTwo = 0;
  const about = interest;
  const activeScene: JourneyProgress["activeScene"] = localJourney < paperOneRange.paperOneEnd
    ? "hero"
    : localJourney < 1 ? "interest" : "about";
  const transition: JourneyProgress["transition"] = localJourney >= paperOneRange.paperOneStart && localJourney < paperOneRange.paperOneEnd ? 1 : 0;
  const paperProgress = paperOne;
  const paperDirection: ScrollDirection = 1;

  return {
    localJourney,
    hero,
    faceReveal: hero,
    headTear: 0,
    heroObjects: 0,
    paperOne,
    interest,
    paperTwo,
    about,
    activeScene,
    transition,
    paperProgress,
    paperDirection,
  };
}

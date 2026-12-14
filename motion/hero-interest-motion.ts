export const HERO_INTEREST_MOTION_RISE_MS = 700;
export const HERO_INTEREST_MOTION_STAGGER_MS = 150;
export const HERO_INTEREST_MOTION_CYCLE_MS = HERO_INTEREST_MOTION_RISE_MS * 2 + HERO_INTEREST_MOTION_STAGGER_MS * 2 + 500;
export const HERO_INTEREST_RESUME_DELAY_MS = 2000;
export const HERO_INTEREST_IDLE_LIFT_DESKTOP_PX = 18;
export const HERO_INTEREST_ACTIVE_LIFT_DESKTOP_PX = 24;
export const HERO_INTEREST_ACTIVE_LIFT_MOBILE_PX = 11;

export const HERO_INTEREST_MOTION_INDICES = [0, 1, 2] as const;
export type HeroInterestMotionIndex = typeof HERO_INTEREST_MOTION_INDICES[number];

export type HeroInterestMotionOptions = {
  nowMs: number;
  cycleStartMs?: number;
  smallViewport?: boolean;
  reducedMotion?: boolean;
  paused?: boolean;
  visible?: boolean;
  offscreen?: boolean;
  heroActive?: boolean;
  introComplete?: boolean;
  selectedIndex?: number | null;
  hoveredIndex?: number | null;
  focusedIndex?: number | null;
};

export type HeroInterestMotionSample = {
  idleLiftsPx: readonly [number, number, number];
  activeLiftsPx: readonly [number, number, number];
  idleEnabled: boolean;
};

function isSupportedIndex(index: number | null | undefined): index is HeroInterestMotionIndex {
  return index === 0 || index === 1 || index === 2;
}

function smoothStep(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function sampleHeroInterestMotion({
  nowMs,
  cycleStartMs = 0,
  smallViewport = false,
  reducedMotion = false,
  paused = false,
  visible = true,
  offscreen = false,
  heroActive = true,
  introComplete = true,
  selectedIndex = null,
  hoveredIndex = null,
  focusedIndex = null,
}: HeroInterestMotionOptions): HeroInterestMotionSample {
  const activeAmplitude = smallViewport ? HERO_INTEREST_ACTIVE_LIFT_MOBILE_PX : HERO_INTEREST_ACTIVE_LIFT_DESKTOP_PX;
  const activeLifts: [number, number, number] = [0, 0, 0];
  for (const index of HERO_INTEREST_MOTION_INDICES) {
    if (selectedIndex === index || hoveredIndex === index || focusedIndex === index) activeLifts[index] = activeAmplitude;
  }

  const hasActiveInterest = isSupportedIndex(selectedIndex) || isSupportedIndex(hoveredIndex) || isSupportedIndex(focusedIndex);
  const idleLifts: [number, number, number] = [0, 0, 0];
  const idleEnabled = !smallViewport && !reducedMotion && !paused && !hasActiveInterest && visible && !offscreen && heroActive && introComplete;
  if (!idleEnabled || !Number.isFinite(nowMs) || !Number.isFinite(cycleStartMs)) {
    return { idleLiftsPx: idleLifts, activeLiftsPx: activeLifts, idleEnabled };
  }

  const elapsed = Math.max(0, nowMs - cycleStartMs) % HERO_INTEREST_MOTION_CYCLE_MS;
  for (const index of HERO_INTEREST_MOTION_INDICES) {
    const phase = (elapsed - index * HERO_INTEREST_MOTION_STAGGER_MS) / HERO_INTEREST_MOTION_RISE_MS;
    idleLifts[index] = HERO_INTEREST_IDLE_LIFT_DESKTOP_PX * smoothStep(Math.min(phase, 2 - phase));
  }
  return { idleLiftsPx: idleLifts, activeLiftsPx: activeLifts, idleEnabled };
}

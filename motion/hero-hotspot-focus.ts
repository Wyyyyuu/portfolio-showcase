export type HeroHotspotBounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type HeroHotspotFocusRect = {
  left: number;
  top: number;
  width: number;
  height: number;
  bottom: number;
};

export const HERO_HOTSPOT_FOCUS_MIN_WIDTH = 64;
export const HERO_HOTSPOT_FOCUS_MIN_HEIGHT = 46;
// Keep the full 3px focus outline plus its 4px offset clear of the forehead.
export const HERO_HOTSPOT_TEAR_CLEARANCE = 8;
export const HERO_HOTSPOT_TEAR_SAMPLE_COUNT = 33;

export function resolveHeroHotspotFocusRect(
  bounds: HeroHotspotBounds,
  exposureTearSamples: readonly number[],
  focusTearSamples: readonly number[] = exposureTearSamples,
): HeroHotspotFocusRect | null {
  const values = [bounds.left, bounds.top, bounds.right, bounds.bottom];
  if (!values.every(Number.isFinite) || bounds.right < bounds.left || bounds.bottom < bounds.top) return null;

  const exposureSamples = exposureTearSamples.filter(Number.isFinite);
  const furthestExposedTear = exposureSamples.length ? Math.max(...exposureSamples) : Infinity;
  const exposedBottom = Math.min(bounds.bottom, furthestExposedTear);
  if (exposedBottom <= bounds.top) return null;

  const safeTearSamples = focusTearSamples.filter(Number.isFinite);
  const earliestFocusTear = safeTearSamples.length ? Math.min(...safeTearSamples) : Infinity;
  const bottom = Math.min(bounds.bottom, earliestFocusTear - HERO_HOTSPOT_TEAR_CLEARANCE);
  const width = Math.max(bounds.right - bounds.left, HERO_HOTSPOT_FOCUS_MIN_WIDTH);
  const height = Math.max(bottom - bounds.top, HERO_HOTSPOT_FOCUS_MIN_HEIGHT);
  const centerX = (bounds.left + bounds.right) / 2;

  return {
    left: centerX - width / 2,
    top: bottom - height,
    width,
    height,
    bottom,
  };
}

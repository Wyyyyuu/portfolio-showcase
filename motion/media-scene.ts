// Transform and opacity stay compositor-driven during the positional reveal.
export const MEDIA_ENTRY_DURATION_MS = 891;
export const MEDIA_ENTRY_STAGGER_MS = 100;
export const MEDIA_ENTRY_END_MS = MEDIA_ENTRY_DURATION_MS + 2 * MEDIA_ENTRY_STAGGER_MS;
export const MEDIA_ENTRY_TRAVEL_PX = 64;

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function sampleMediaYaw(stageTop: number, stageHeight: number, viewportHeight: number) {
  const progress = clamp((viewportHeight - stageTop) / Math.max(1, viewportHeight + stageHeight));
  return -22.5 + 45 * progress;
}

export function mediaEntryDelay(group: number) {
  return Math.max(0, Number.isFinite(group) ? Math.floor(group) : 0) * MEDIA_ENTRY_STAGGER_MS;
}

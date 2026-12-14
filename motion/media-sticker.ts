import { MEDIA_ENTRY_DURATION_MS, MEDIA_ENTRY_STAGGER_MS } from "./media-scene.ts";

export const MEDIA_CARD_ENTRY_END_MS = MEDIA_ENTRY_DURATION_MS + 3 * MEDIA_ENTRY_STAGGER_MS;
export const MEDIA_CARD_FOLD_MS = 500;
export const MEDIA_CARD_REST_FOLD = 1;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** Stagger cards as they fan out from the console center. */
export function mediaCardEntryDelay(index: number) {
  return Math.max(0, Number.isFinite(index) ? Math.floor(index) : 0) * MEDIA_ENTRY_STAGGER_MS;
}

/** Accumulate tiny deltas without letting subpixel scroll noise change direction. */
export function sampleMediaScrollDirection(anchorY: number, scrollY: number, previous: -1 | 0 | 1) {
  const delta = scrollY - anchorY;
  if (!Number.isFinite(delta) || Math.abs(delta) <= 2) return { anchorY, direction: previous };
  return { anchorY: scrollY, direction: (delta > 0 ? 1 : -1) as -1 | 1 };
}

export function mediaCardFoldTarget(direction: -1 | 0 | 1) {
  return direction > 0 ? .82 : direction < 0 ? 1.12 : MEDIA_CARD_REST_FOLD;
}

/** Original Card hover easing is quart.out, retargeted from the current shape. */
export function sampleMediaCardFoldTransition(from: number, to: number, elapsedMs: number) {
  const t = clamp(elapsedMs / MEDIA_CARD_FOLD_MS, 0, 1);
  return from + (to - from) * (1 - (1 - t) ** 4);
}

/** Scale the existing curved corner about the pinned bottom-right paper corner. */
export function sampleMediaCardCorner(amount: number) {
  const k = clamp(Number.isFinite(amount) ? amount : 1, .5, 1.35);
  const n = (value: number) => String(Math.round(value * 100000) / 100000);
  const x = (inset: number) => n((340 - inset * k) / 340);
  const y = (inset: number) => n((192 - inset * k) / 192);
  const facePath = `M.065 0 H.935 Q1 0 1 .115 V${y(64)} Q1 ${y(56)} ${x(8)} ${y(48)} L${x(57)} ${y(6)} Q${x(65)} 1 ${x(71)} 1 H.065 Q0 1 0 .885 V.115 Q0 0 .065 0Z`;
  return { facePath, foldTransform: `translate(340 192) scale(${n(k)}) translate(-340 -192)` };
}

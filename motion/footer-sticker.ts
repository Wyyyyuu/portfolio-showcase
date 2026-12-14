export const FOOTER_FOLD_DURATION_MS = 500;

/** Same pinned fold for both sides; direction is an Ewan-site adaptation. */
export function footerFoldTarget(direction: -1 | 0 | 1) {
  return direction > 0 ? 1 : 0;
}

export function sampleFooterFold(from: number, to: number, elapsedMs: number) {
  const t = Math.max(0, Math.min(1, elapsedMs / FOOTER_FOLD_DURATION_MS));
  return from + (to - from) * (1 - (1 - t) ** 4);
}

export function sampleFooterDirection(anchor: number, scroll: number, previous: -1 | 0 | 1) {
  const delta = scroll - anchor;
  if (!Number.isFinite(delta) || Math.abs(delta) <= 2) return { anchor, direction: previous };
  return { anchor: scroll, direction: (delta > 0 ? 1 : -1) as -1 | 1 };
}

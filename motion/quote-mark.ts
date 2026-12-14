const clamp = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

/** Source quote scene scrubs from viewport entry across 75vh of travel. */
export function quoteScrollProgress(top: number, viewportHeight: number) {
  return viewportHeight > 0 ? clamp((viewportHeight - top) / (viewportHeight * .75)) : 1;
}

/** Illustrated adaptation of staggered model clips, not the source GLB animation. */
export function sampleQuoteGlyph(progress: number, index: number) {
  const delay = index === 1 ? .055 : 0;
  const p = clamp((clamp(progress) - delay) / (1 - delay));
  const back = p - 1;
  const eased = p === 1 ? 1 : 1 + 2.1 * back ** 3 + 1.1 * back ** 2;
  return {
    y: (1 - eased) * 20,
    rotateX: (1 - eased) * 64,
    rotateY: (1 - eased) * (index === 1 ? 16 : -20),
    rotateZ: (index === 1 ? 3 : -5) + (1 - eased) * (index === 1 ? 10 : -12),
    scale: .9 + eased * .1,
  };
}

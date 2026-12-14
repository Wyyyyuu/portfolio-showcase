import { clamp01 } from "./progress.ts";

export function sampleHeroNameScroll(scrollY: number, titleTop: number, titleHeight: number, letterCount: number) {
  const scroll = Number.isFinite(scrollY) ? Math.max(0, scrollY) : 0;
  const eraseEnd = Math.max(80, titleTop + titleHeight * 0.85);
  const eraseProgress = clamp01(scroll / eraseEnd);
  const count = Math.max(1, Math.floor(letterCount));
  const stagger = count > 1 ? 0.55 / (count - 1) : 0;
  return {
    letters: Array.from({ length: count }, (_, index) => clamp01((eraseProgress - index * stagger) / (1 - stagger * (count - 1)))),
    compact: eraseProgress >= 1,
    compactReveal: clamp01((scroll - eraseEnd - 12) / 84),
  };
}

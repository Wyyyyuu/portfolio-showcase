"use client";

import { useLayoutEffect, type RefObject } from "react";
import { FOOTER_FOLD_DURATION_MS, footerFoldTarget, sampleFooterDirection, sampleFooterFold } from "@/motion/footer-sticker";

export function useFooterStickerMotion(rootRef: RefObject<HTMLElement | null>, reducedMotion: boolean) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let frame = 0;
    let anchor = window.scrollY;
    let direction: -1 | 0 | 1 = 0;
    let fold = 0;
    let from = 0;
    let target = 0;
    let started = performance.now() - FOOTER_FOLD_DURATION_MS;
    const schedule = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(draw); };
    const draw = (now: number) => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const visible = rect.bottom > 0 && rect.top < window.innerHeight;
      const input = sampleFooterDirection(anchor, window.scrollY, direction);
      anchor = input.anchor;
      direction = input.direction;
      fold = reducedMotion ? 0 : sampleFooterFold(from, target, now - started);
      const next = reducedMotion ? 0 : footerFoldTarget(direction);
      if (next !== target) { from = fold; target = next; started = now; }
      root.style.setProperty("--footer-fold", fold.toFixed(5));
      root.dataset.fold = fold.toFixed(4);
      root.dataset.direction = String(direction);
      if (visible && !reducedMotion && now - started < FOOTER_FOLD_DURATION_MS) schedule();
    };
    const visibility = () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
      else schedule();
    };
    const observer = new IntersectionObserver(schedule);
    observer.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    draw(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", visibility);
      root.style.removeProperty("--footer-fold");
    };
  }, [rootRef, reducedMotion]);
}

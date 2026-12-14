"use client";

import { useLayoutEffect, useRef } from "react";
import { quoteScrollProgress, sampleQuoteGlyph } from "@/motion/quote-mark";

export default function QuoteMark({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const glyphs = Array.from(element.querySelectorAll<HTMLElement>("[data-quote-glyph]"));
    let frame = 0;
    let previousTime = 0;
    let current = reducedMotion ? 1 : quoteScrollProgress(element.getBoundingClientRect().top, innerHeight);
    const draw = (now: number) => {
      frame = 0;
      const target = reducedMotion ? 1 : quoteScrollProgress(element.getBoundingClientRect().top, innerHeight);
      const dt = previousTime ? Math.min((now - previousTime) / 1000, .05) : 1 / 60;
      previousTime = now;
      current += (target - current) * (1 - Math.exp(-14 * dt));
      if (Math.abs(target - current) < .0005) current = target;
      glyphs.forEach((glyph, index) => {
        const pose = sampleQuoteGlyph(current, index);
        glyph.style.transform = `translate3d(0, ${pose.y}px, 0) rotateX(${pose.rotateX}deg) rotateY(${pose.rotateY}deg) rotateZ(${pose.rotateZ}deg) scale(${pose.scale})`;
      });
      element.dataset.quoteProgress = current.toFixed(5);
      if (current !== target) schedule();
    };
    const schedule = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(draw); };
    const onVisibility = () => { previousTime = 0; schedule(); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reducedMotion]);

  return <div className="lower-quote__mark" ref={ref} aria-hidden="true">
    {[0, 1].map(index => <span className="lower-quote__glyph" data-quote-glyph key={index}>
      <svg viewBox="0 0 72 104" focusable="false">
        <path d="M46 8 59 23 48 27Q39 38 41 50L58 49 62 87 28 97 20 79 30 75 29 48Q28 24 46 8Z" fill="#b95f7e" stroke="#623b61" strokeOpacity=".25" strokeWidth="2" strokeLinejoin="round" />
        <path d="M43 5 55 20 44 24Q35 35 37 47L54 46 57 83 24 92 16 75 26 72 25 45Q24 21 43 5Z" fill="#ef99b4" stroke="#ffe4ed" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="m43 5 12 15-11 4-7-8Z" fill="#ffd2e1" />
        <path d="m16 75 34-9 7 17-33 9Z" fill="#e88ca9" stroke="#ffe4ed" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M26 68 25 45Q24 22 42 8M51 49l2 15M50 70l4 10" fill="none" stroke="#fff0f6" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>)}
  </div>;
}

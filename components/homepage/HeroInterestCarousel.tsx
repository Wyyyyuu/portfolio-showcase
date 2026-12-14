"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { HERO_INTEREST_KEYS, type InterestKey } from "@/motion/hero-assets";
import { useLocale } from "@/components/site/LocaleProvider";

const ROTATION_MS = 4500;
const MOBILE_VIEW = "(max-width: 700px)";

export default function HeroInterestCarousel({ current, labels, visible, enabled, reducedMotion, onChange }: {
  current: InterestKey | null;
  labels: Record<InterestKey, string>;
  visible: boolean;
  enabled: boolean;
  reducedMotion: boolean;
  onChange: (key: InterestKey | null) => void;
}) {
  const { t } = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const backward = useRef<SVGCircleElement>(null);
  const forward = useRef<SVGCircleElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const interacted = useRef(false);
  const [direction, setDirection] = useState<-1 | 1>(1);
  const active = current ?? HERO_INTEREST_KEYS[0];

  const advance = useCallback((step: -1 | 1) => {
    const length = HERO_INTEREST_KEYS.length;
    const index = HERO_INTEREST_KEYS.indexOf(active);
    setDirection(step);
    onChange(HERO_INTEREST_KEYS[(index + step + length) % length]);
  }, [active, onChange]);

  useEffect(() => {
    const media = matchMedia(MOBILE_VIEW);
    const sync = () => {
      if (!media.matches) onChange(null);
      else if (visible && current === null) onChange(HERO_INTEREST_KEYS[0]);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [current, onChange, visible]);

  useEffect(() => {
    const node = root.current;
    const circles = [backward.current, forward.current];
    circles.forEach(circle => circle?.setAttribute("stroke-dashoffset", "1"));
    if (!node || !enabled || !visible || reducedMotion) return;

    const media = matchMedia(MOBILE_VIEW);
    const circle = circles[direction === -1 ? 0 : 1];
    let inView = false;
    let frame = 0;
    let elapsed = 0;
    let previous = 0;
    const tick = (now: number) => {
      if (previous && !drag.current && !interacted.current && !document.documentElement.dataset.contactOpen) elapsed += now - previous;
      previous = now;
      circle?.setAttribute("stroke-dashoffset", String(1 - Math.min(elapsed / ROTATION_MS, 1)));
      if (elapsed >= ROTATION_MS) {
        frame = 0;
        advance(direction);
      } else frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (media.matches && inView && !document.hidden) {
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        previous = frame = 0;
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [advance, direction, enabled, visible, reducedMotion]);

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || event.pointerId !== start.id) return;
    drag.current = null;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= 30 && Math.abs(dx) > Math.abs(dy)) advance(dx < 0 ? 1 : -1);
  };

  return (
    <div
      className="hero-carousel" ref={root} hidden={!visible} role="group"
      aria-label={t("兴趣轮播", "Interests carousel")} data-active-interest={active} data-direction={direction}
      onFocus={event => { interacted.current = event.target.matches(":focus-visible"); }}
      onBlur={() => { interacted.current = false; }}
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        advance(event.key === "ArrowLeft" ? -1 : 1);
      }}
      onPointerDown={event => {
        if (!event.isPrimary || (event.target instanceof Element && event.target.closest("button"))) return;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={finishDrag}
      onLostPointerCapture={() => { drag.current = null; }}
    >
      {([-1, 1] as const).map(step => (
        <button key={step} type="button" onClick={() => advance(step)}
          aria-label={step === -1 ? t("上一个兴趣", "Previous interest") : t("下一个兴趣", "Next interest")}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle className="hero-interest-ring-track" cx="20" cy="20" r="18" />
            <circle className="hero-interest-ring-progress" cx="20" cy="20" r="18" pathLength="1"
              strokeDasharray="1" strokeDashoffset="1" ref={step === -1 ? backward : forward} />
            <path d={step === -1 ? "M22 14l-6 6 6 6" : "M18 14l6 6-6 6"} />
          </svg>
        </button>
      ))}
      <div className="hero-interest-slide"><span key={active}>{t(labels[active])}</span></div>
    </div>
  );
}

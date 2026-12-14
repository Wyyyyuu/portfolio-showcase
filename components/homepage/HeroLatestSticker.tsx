"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { sampleLatestSticker, sampleLatestStickerEntrance, sampleLatestStickerFold } from "@/motion/hero-latest-sticker";
import styles from "./HeroLatestSticker.module.css";
import { useLocale } from "@/components/site/LocaleProvider";
import TransitionLink from "@/components/site/TransitionLink";

const paperTexture = "/textures/paper-stock-fine-v3.webp";
const initial = sampleLatestStickerFold(1);

export default function HeroLatestSticker({ artwork, prepare, visible, reducedMotion }: { artwork: string; prepare: boolean; visible: boolean; reducedMotion: boolean }) {
  const { t } = useLocale();
  const id = `latest-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const rootRef = useRef<HTMLAnchorElement>(null);
  const motionRef = useRef<HTMLSpanElement>(null);
  const faceRef = useRef<SVGPathElement>(null);
  const foldRef = useRef<SVGPathElement>(null);
  const foldClipRef = useRef<SVGPathElement>(null);
  const creaseRef = useRef<SVGPathElement>(null);
  const gradientRef = useRef<SVGLinearGradientElement>(null);
  const enteredRef = useRef(false);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const motion = motionRef.current;
    if (!root || !motion) return;
    if (!visible) return;
    let frame = 0;
    let lastKey = "";
    const started = performance.now();
    const skipEntrance = enteredRef.current || window.scrollY > 12 || reducedMotion;
    const draw = (now: number) => {
      frame = 0;
      const entry = skipEntrance ? 1 : sampleLatestStickerEntrance(now - started);
      const state = sampleLatestSticker(window.scrollY, window.innerHeight, entry, reducedMotion, window.innerWidth <= 700);
      const key = `${entry}:${state.scroll}`;
      if (key !== lastKey) {
        lastKey = key;
        const fold = sampleLatestStickerFold(state.fold);
        root.style.setProperty("--tag-shift", String(state.tagShift));
        root.style.setProperty("--text-shift", String(state.textShift));
        root.style.setProperty("--tag-blur", `${state.tagBlur}px`);
        root.style.setProperty("--text-blur", `${state.textBlur}px`);
        root.style.setProperty("--tag-opacity", String(state.tagOpacity));
        root.style.setProperty("--text-opacity", String(state.textOpacity));
        root.dataset.running = String(state.marqueeRunning && !document.hidden);
        root.dataset.peel = state.fold.toFixed(3);
        root.dataset.entry = entry.toFixed(4);
        root.style.visibility = state.hidden ? "hidden" : "visible";
        root.style.pointerEvents = state.hidden ? "none" : "auto";
        root.inert = state.hidden;
        root.setAttribute("aria-hidden", String(state.hidden));
        motion.style.opacity = String(state.opacity);
        faceRef.current?.setAttribute("d", fold.facePath);
        foldRef.current?.setAttribute("d", fold.foldPath);
        foldClipRef.current?.setAttribute("d", fold.foldPath);
        creaseRef.current?.setAttribute("d", fold.creasePath);
        const gradient = gradientRef.current;
        gradient?.setAttribute("x1", String(fold.gradientStart.x));
        gradient?.setAttribute("y1", String(fold.gradientStart.y));
        gradient?.setAttribute("x2", String(fold.gradientEnd.x));
        gradient?.setAttribute("y2", String(fold.gradientEnd.y));
      }
      if (entry < 1 && !document.hidden) frame = requestAnimationFrame(draw);
      else if (entry >= 1) enteredRef.current = true;
    };
    const schedule = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const onVisibility = () => {
      lastKey = "";
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        root.dataset.running = "false";
      } else schedule();
    };
    draw(performance.now());
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [visible, reducedMotion]);

  return (
    <TransitionLink ref={rootRef} className={styles.position} href="#media" aria-label={t("查看作品与灵感", "Explore projects and inspiration.")} data-visible={visible} data-reduced={reducedMotion} data-running="false">
      <span className={styles.motion} ref={motionRef}>
        <span className={styles.angle}>
          <span className={styles.metadata} aria-hidden="true">
            <span className={styles.tag}>{t("最近")}</span>
            <span className={styles.marquee}>
              <span className={styles.track}>
                {[0, 1].map((copy) => <span className={styles.message} key={copy}>{t("作品集", "Portfolio")} <i>·</i> <strong>{t("示例作品", "Sample projects")}</strong> <i>·</i></span>)}
              </span>
            </span>
          </span>
          <svg className={styles.photo} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225" aria-hidden="true" focusable="false">
            <defs>
              <clipPath id={`${id}-rounded`}><rect width="400" height="225" rx="18" /></clipPath>
              <clipPath id={`${id}-face`}><path ref={faceRef} d={initial.facePath} /></clipPath>
              <clipPath id={`${id}-back`}><path ref={foldClipRef} d={initial.foldPath} /></clipPath>
              <linearGradient id={`${id}-backlight`} ref={gradientRef} gradientUnits="userSpaceOnUse" x1={initial.gradientStart.x} y1={initial.gradientStart.y} x2={initial.gradientEnd.x} y2={initial.gradientEnd.y}>
                <stop stopColor="#b9bfbc" /><stop offset=".16" stopColor="#e1e3df" /><stop offset=".48" stopColor="#fffffc" /><stop offset=".82" stopColor="#f8f8f5" /><stop offset="1" stopColor="#e1e2dd" />
              </linearGradient>
              <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#fff" stopOpacity=".18" /><stop offset=".42" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#152033" stopOpacity=".07" />
              </linearGradient>
              <filter id={`${id}-lift`} x="-25%" y="-25%" width="150%" height="160%" colorInterpolationFilters="sRGB">
                <feDropShadow dx="-3" dy="6" stdDeviation="3.5" floodColor="#090e20" floodOpacity=".3" />
              </filter>
            </defs>
            <g clipPath={`url(#${id}-rounded)`}>
              <g clipPath={`url(#${id}-face)`}>
                <image href={prepare ? artwork : undefined} width="400" height="225" preserveAspectRatio="xMidYMid slice" />
                <rect width="400" height="225" fill={`url(#${id}-gloss)`} />
                <rect x=".5" y=".5" width="399" height="224" rx="17.5" fill="none" stroke="#fffdf2" strokeOpacity=".46" />
              </g>
            </g>
            <path ref={foldRef} d={initial.foldPath} fill={`url(#${id}-backlight)`} stroke="#f4f5ef" strokeWidth=".65" filter={`url(#${id}-lift)`} />
            <image href={visible ? paperTexture : undefined} x="-400" y="-80" width="900" height="650" opacity=".09" clipPath={`url(#${id}-back)`} preserveAspectRatio="xMidYMid slice" />
            <path ref={creaseRef} d={initial.creasePath} fill="none" stroke="#fbfcf7" strokeOpacity=".7" strokeWidth=".6" />
          </svg>
        </span>
      </span>
    </TransitionLink>
  );
}

"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import TransitionLink from "@/components/site/TransitionLink";
import { useMediaSceneMotion } from "./useMediaSceneMotion";
import { mediaCardEntryDelay, sampleMediaCardCorner } from "@/motion/media-sticker";
import { MEDIA_ENTRY_DURATION_MS, MEDIA_ENTRY_TRAVEL_PX, mediaEntryDelay } from "@/motion/media-scene";
import styles from "./MediaCollage.module.css";
import { useLocale } from "@/components/site/LocaleProvider";
import { PROJECTS, projectPreview, type ProjectSlug } from "@/content/projects";

const projects = [
  { slug: "project-dock", className: "projectDock" },
  { slug: "finsight-ai", className: "finSight" },
  { slug: "self-evolving-code-review", className: "codeReview" },
  { slug: "ex-libris-atelier", className: "exLibris" },
] as const satisfies readonly { slug: ProjectSlug; className: string }[];

const decorations = [
  { src: "/images/homepage/decorations/cat-curious-v1.webp", className: "cat", width: 512, height: 512, duration: "8.8s", delay: "-1.7s" },
  { src: "/images/homepage/decorations/ghost-portfolio-v1.webp", className: "ghost", width: 512, height: 512, duration: "7.6s", delay: "-3.4s" },
  { src: "/images/homepage/decorations/headphones-render-v2.webp", className: "headphones", width: 410, height: 512, duration: "10s", delay: "-2.2s" },
  { src: "/images/homepage/decorations/media-cup.webp", className: "coffee", width: 512, height: 512, duration: "9.2s", delay: "-5.1s" },
] as const;

const ctaEmojiSequence = ["🔥", "🚀", "⚡", "✨", "🌈", "💡", "🎉"] as const;
const ctaEmojiInterval = 80;

function ProjectSticker({ project, entryIndex, loadImages }: { project: typeof projects[number]; entryIndex: number; loadImages: boolean }) {
  const { locale } = useLocale();
  const preview = projectPreview(PROJECTS[project.slug], locale);
  const id = useId().replaceAll(":", "");
  const foldLeft = project.slug === "self-evolving-code-review";
  const corner = sampleMediaCardCorner(1);
  return (
    <figure
      className={`${styles.sticker} ${styles[project.className]}`}
      data-media-card={project.slug}
      style={{
        "--entry-delay": `${mediaCardEntryDelay(entryIndex)}ms`,
      } as CSSProperties}
    >
      <div className={styles.stickerAngle}>
        <div className={styles.scrollPose} data-media-pose>
          <div className={styles.stickerPaper}>
            <div className={styles.stickerFace} style={{ clipPath: `url(#${id}-cut)` }}>
              <img src={loadImages ? `/images/homepage/projects/${project.slug}.webp` : undefined} alt={preview.title} width="800" height="450" loading="lazy" fetchPriority="low" decoding="async" />
            </div>
            <svg className={styles.curl} viewBox="0 0 340 192" aria-hidden="true" focusable="false">
              <defs>
                <clipPath id={`${id}-cut`} clipPathUnits="objectBoundingBox">
                  <path data-card-cut transform={foldLeft ? "translate(1 0) scale(-1 1)" : undefined} d={corner.facePath} />
                </clipPath>
                <linearGradient id={`${id}-paper`} gradientUnits="userSpaceOnUse" x1="285" y1="135" x2="311" y2="166">
                  <stop stopColor="#fff" />
                  <stop offset=".48" stopColor="#f4f4f2" />
                  <stop offset=".82" stopColor="#dcdedc" />
                  <stop offset="1" stopColor="#b9bfbe" />
                </linearGradient>
                <filter id={`${id}-shadow`} x="-.3" y="-.3" width="1.6" height="1.6">
                  <feGaussianBlur stdDeviation="3" />
                </filter>
                <clipPath id={`${id}-fold-boundary`}>
                  <path d="M22 0 H318 Q340 0 340 22 V170 Q340 192 318 192 H22 Q0 192 0 170 V22 Q0 0 22 0Z" />
                </clipPath>
              </defs>
              <g transform={foldLeft ? "translate(340 0) scale(-1 1)" : undefined}>
                <g clipPath={`url(#${id}-fold-boundary)`}>
                  <g data-card-curl transform={corner.foldTransform}>
                    <path d="M269 193 C277 181 275 150 280 138 Q283 126 298 130 L337 137" fill="none" stroke="#111827" strokeOpacity=".28" strokeWidth="7" filter={`url(#${id}-shadow)`} />
                    <path d="M340 128 C330 145 312 128 294 131 Q281 131 279 144 L275 180 Q274 188 269 192 Q275 192 283 186 L332 144 Q340 136 340 128Z" fill={`url(#${id}-paper)`} />
                    <path d="M337 132 C326 139 310 129 294 132 Q283 132 281 145 L276 180" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".7" />
                  </g>
                </g>
              </g>
            </svg>
          </div>
        </div>
      </div>
    </figure>
  );
}

function PortfolioConsole() {
  const { t } = useLocale();
  return (
    <div className={styles.console} role="img" aria-label={t("Portfolio 作品集，带粉色按键的立体屏幕", "Portfolio console with a 3D screen and pink controls")}>
      <div className={styles.consoleBody} aria-hidden="true">
        <div className={styles.screen}>
          <span className={styles.selection}>
            <span className={styles.portfolioTitle}>PORT<br />FOLIO</span>
            <i /><i /><i /><i />
          </span>
        </div>
        <div className={styles.controls}>
          <span className={styles.controlPill} />
          <span className={styles.controlRing} />
          <span className={styles.controlPill} />
        </div>
      </div>
    </div>
  );
}

export function MediaSection({ reducedMotion, loadImages }: { reducedMotion: boolean; loadImages: boolean }) {
  const { t } = useLocale();
  const stageRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLSpanElement>(null);
  const tiltFrame = useRef(0);
  const pointerPosition = useRef({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const celebrating = hovered || focused;
  const [ctaEmojiIndex, setCtaEmojiIndex] = useState(0);

  useMediaSceneMotion(stageRef, reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimationFrame(tiltFrame.current);
      tiltFrame.current = 0;
      tiltRef.current?.removeAttribute("style");
    }
  }, [reducedMotion]);

  useEffect(() => () => {
    cancelAnimationFrame(tiltFrame.current);
  }, []);

  useEffect(() => {
    setCtaEmojiIndex(0);
    if (!celebrating || reducedMotion) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer);
      if (!document.hidden) timer = setInterval(() => {
        setCtaEmojiIndex(index => (index + 1) % ctaEmojiSequence.length);
      }, ctaEmojiInterval);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [celebrating, reducedMotion]);

  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || event.pointerType !== "mouse") return;
    pointerPosition.current = { x: event.clientX, y: event.clientY };
    if (tiltFrame.current) return;
    tiltFrame.current = requestAnimationFrame(() => {
      tiltFrame.current = 0;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.max(-1, Math.min(1, (pointerPosition.current.x - rect.left) / rect.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (pointerPosition.current.y - rect.top) / rect.height * 2 - 1));
      tiltRef.current?.style.setProperty("--tilt-x", `${-y * 3}deg`);
      tiltRef.current?.style.setProperty("--tilt-y", `${x * 4}deg`);
      tiltRef.current?.style.setProperty("--drift-x", `${x * 4}px`);
      tiltRef.current?.style.setProperty("--drift-y", `${y * 3}px`);
    });
  };

  const resetTilt = () => {
    cancelAnimationFrame(tiltFrame.current);
    tiltFrame.current = 0;
    tiltRef.current?.removeAttribute("style");
  };

  const animateInspirationPress = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (reducedMotion) return;
    // Keep click feedback independent of TransitionLink's same-page scrolling.
    ctaRef.current?.animate([
      { transform: "scale(1)" },
      { transform: "scale(.94)", offset: .4 },
      { transform: "scale(1.025)", offset: .8 },
      { transform: "scale(1)" },
    ], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
  };

  return (
    <section className={styles.section} id="media" tabIndex={-1} aria-labelledby="media-title" data-reduced-motion={reducedMotion}>
      <h2 className={styles.heading} id="media-title" data-copy-reveal-group="media-heading">
        <span data-copy-reveal>{t("从想法，", "From idea")}</span>
        <span className={styles.pink} data-copy-reveal>{t("到上线。", "to launch.")}</span>
      </h2>
      <div
        ref={stageRef}
        className={styles.stage}
        data-media-scene
        data-running="false"
        data-entry-state="pending"
        data-card-entry-state="pending"
        data-entry-warm="false"
        data-entry-enhanced="false"
        style={{
          "--media-entry-duration": `${MEDIA_ENTRY_DURATION_MS}ms`,
          "--media-entry-travel": `${MEDIA_ENTRY_TRAVEL_PX}px`,
        } as CSSProperties}
        role="group"
        aria-label={t("作品集与灵感贴纸拼贴", "Portfolio and inspiration sticker collage")}
        onPointerMove={tilt}
        onPointerLeave={resetTilt}
      >
        {projects.map((project, index) => <ProjectSticker key={project.slug} project={project} entryIndex={index} loadImages={loadImages} />)}
        <div className={styles.portfolioPosition} data-media-origin>
          <div className={styles.motionItem} data-media-entry-group="console" style={{ "--entry-delay": `${mediaEntryDelay(0)}ms`, "--entry-travel": `${MEDIA_ENTRY_TRAVEL_PX}px` } as CSSProperties}>
            <div className={styles.scrollPose} data-media-pose>
              <div ref={tiltRef} className={styles.portfolioTilt} data-portfolio-tilt><PortfolioConsole /></div>
            </div>
          </div>
        </div>
        {decorations.map((item) => (
            <span key={item.className} className={`${styles.decorationPosition} ${styles[item.className]}`} aria-hidden="true" style={{ "--float-duration": item.duration, "--float-delay": item.delay } as CSSProperties}>
            <span className={styles.motionItem} data-media-entry-group="decorations" style={{ "--entry-delay": `${mediaEntryDelay(2)}ms`, "--entry-travel": `${MEDIA_ENTRY_TRAVEL_PX}px` } as CSSProperties}>
              <span className={styles.scrollPose} data-media-pose>
                <img className={styles.decoration} src={loadImages ? item.src : undefined} width={item.width} height={item.height} alt="" loading="lazy" fetchPriority="low" decoding="async" draggable={false} />
              </span>
            </span>
          </span>
        ))}
      </div>
      <TransitionLink className={styles.cta} href="#projects" prefetch={false} anchorScrollBehavior="smooth" onClick={animateInspirationPress}
        onPointerEnter={event => { if (event.pointerType !== "touch") setHovered(true); }}
        onPointerLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        data-celebrating={celebrating}>
        <span ref={ctaRef} className={styles.ctaSurface}>{t("看见我的灵感", "Click Here")} <span className={styles.ctaEmoji} aria-hidden="true">{ctaEmojiSequence[ctaEmojiIndex]}</span></span>
      </TransitionLink>
    </section>
  );
}

"use client";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { PROJECTS, projectPreview } from "@/content/projects";
import {
  BOARD_DECORATIONS,
  BOARD_LAYOUT,
  BOARD_MOBILE_SIZE,
  BOARD_SIZE,
  STICKER_PATHS,
} from "@/content/project-board-layout";
import { useLocale } from "@/components/site/LocaleProvider";
import { useProjectPreviewPosition } from "./useProjectPreviewPosition";
import styles from "./WoodProjectBoard.module.css";

export default function WoodProjectBoard({
  reducedMotion = false,
  standalone = false,
}: {
  reducedMotion?: boolean;
  standalone?: boolean;
}) {
  const { t, locale } = useLocale();
  const uid = useId().replaceAll(":", "");
  const popupId = `${uid}-project-preview`;
  const titleId = `${uid}-projects-title`;
  const sectionRef = useRef<HTMLElement>(null);
  const [artReady, setArtReady] = useState(standalone);
  const [active, setActive] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const popup = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressFocus = useRef<number | null>(null);
  const pointer = useRef({ x: -1, y: -1 });
  const dismissedPointer = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (artReady || !sectionRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setArtReady(true);
        observer.disconnect();
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [artReady]);
  const clearClose = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const close = useCallback(
    (restore = false) => {
      clearClose();
      dismissedPointer.current = pointer.current;
      setActive(null);
      setPinned(false);
      if (restore && active !== null) {
        const button = buttons.current[active];
        // focus() does not fire a new event when the trigger already owns focus.
        suppressFocus.current = document.activeElement === button ? null : active;
        button?.focus({ preventScroll: true });
      }
    },
    [active, clearClose],
  );
  const open = (index: number) => {
    clearClose();
    setActive(index);
  };
  const hover = (event: PointerEvent, index: number) => {
    pointer.current = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== "mouse" || pinned) return;
    const dismissed = dismissedPointer.current;
    if (dismissed && Math.hypot(event.clientX - dismissed.x, event.clientY - dismissed.y) < 6) return;
    dismissedPointer.current = null;
    open(index);
  };
  const leave = () => {
    clearClose();
    if (!pinned && !popup.current?.contains(document.activeElement))
      timer.current = setTimeout(() => setActive(null), 220);
  };
  useEffect(() => clearClose, [clearClose]);
  useEffect(() => {
    if (active === null) return;
    const outside = (event: Event) => {
      const node = event.target as Node;
      if (!popup.current?.contains(node) && !buttons.current.some((button) => button?.contains(node)))
        close();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
    };
  }, [active, close]);
  useProjectPreviewPosition(active, buttons, popup);
  const selected = active === null ? null : projectPreview(PROJECTS[BOARD_LAYOUT[active].slug], locale);

  return (
    <section
      ref={sectionRef}
      id={standalone ? "project-board" : "projects"}
      className={styles.section}
      data-project-board
      data-board-art={artReady ? "ready" : "pending"}
      data-standalone={standalone}
      data-reduced-motion={reducedMotion}
      aria-labelledby={titleId}
    >
      <div className={styles.headingRow}>
        {standalone ? (
          <h1 id={titleId}>
            {t("我的", "My ")}
            <span>{t("作品集", "Portfolio")}</span>
          </h1>
        ) : (
          <h2 id={titleId}>
            {t("我的", "My ")}
            <span>{t("作品集", "Portfolio")}</span>
          </h2>
        )}
      </div>
      <div
        className={styles.frame}
        style={artReady ? undefined : { backgroundImage: "none", backgroundColor: "#ba864e" }}
      >
        <div
          className={styles.board}
          style={
            {
              "--board-ratio": `${BOARD_SIZE.width} / ${BOARD_SIZE.height}`,
              "--board-mobile-ratio": `${BOARD_MOBILE_SIZE.width} / ${BOARD_MOBILE_SIZE.height}`,
            } as CSSProperties
          }
        >
          {BOARD_LAYOUT.map((layout, index) => {
            const { title } = projectPreview(PROJECTS[layout.slug], locale);
            const clipId = `${uid}-cut-${index}`,
              shineId = `${uid}-ink-${index}`;
            const path = "shape" in layout ? STICKER_PATHS[layout.shape] : undefined;
            return (
              <article
                key={layout.slug}
                className={styles.item}
                data-board-item={layout.slug}
                style={
                  {
                    "--x": `${(layout.x / BOARD_SIZE.width) * 100}%`,
                    "--y": `${(layout.y / BOARD_SIZE.height) * 100}%`,
                    "--w": `${(layout.w / BOARD_SIZE.width) * 100}%`,
                    "--mobile-x": `${(layout.mobile.x / BOARD_MOBILE_SIZE.width) * 100}%`,
                    "--mobile-y": `${(layout.mobile.y / BOARD_MOBILE_SIZE.height) * 100}%`,
                    "--mobile-w": `${(layout.mobile.w / BOARD_MOBILE_SIZE.width) * 100}%`,
                    "--turn": `${layout.r}deg`,
                    "--layer": layout.z,
                    "--pin-x": `${layout.pin[0]}%`,
                    "--pin-y": `${layout.pin[1]}%`,
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  className={styles.sticker}
                  ref={(node) => {
                    buttons.current[index] = node;
                  }}
                  aria-label={t(`预览${title}`, `Preview ${title}`)}
                  aria-haspopup="dialog"
                  aria-expanded={active === index}
                  aria-controls={active === index ? popupId : undefined}
                  onPointerMove={(event) => hover(event, index)}
                  onPointerLeave={(event) => {
                    if (event.pointerType === "mouse") leave();
                  }}
                  onFocus={(event) => {
                    if (suppressFocus.current === index) {
                      suppressFocus.current = null;
                      return;
                    }
                    if (event.currentTarget.matches(":focus-visible")) {
                      setPinned(false);
                      open(index);
                    }
                  }}
                  onClick={() => {
                    if (pinned && active === index) {
                      close();
                      return;
                    }
                    setArtReady(true);
                    dismissedPointer.current = null;
                    setPinned(true);
                    open(index);
                  }}
                  onKeyDown={(event) => {
                    if (active === index && event.key === "Tab" && !event.shiftKey) {
                      event.preventDefault();
                      popup.current?.querySelector<HTMLButtonElement>("button")?.focus();
                    }
                  }}
                >
                  <span className={styles.skin} aria-hidden="true">
                    {"asset" in layout ? (
                      <img
                        src={"assetZh" in layout ? t(layout.assetZh, layout.asset) : layout.asset}
                        width={layout.dimensions[0]}
                        height={layout.dimensions[1]}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                      />
                    ) : (
                      <svg viewBox="0 0 1600 900" width="1600" height="900" focusable="false">
                        <defs>
                          <clipPath id={clipId}>
                            <path d={path} />
                          </clipPath>
                          <linearGradient id={shineId} x1="0" y1="1" x2="1" y2="0">
                            <stop stopColor="white" stopOpacity="0" />
                            <stop offset=".49" stopColor="white" stopOpacity="0" />
                            <stop offset=".52" stopColor="white" stopOpacity=".10" />
                            <stop offset=".58" stopColor="white" stopOpacity="0" />
                            <stop offset="1" stopColor="white" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d={path}
                          fill="#fffaf0"
                          stroke="#fffaf0"
                          strokeWidth="21"
                          strokeLinejoin="round"
                        />
                        <g clipPath={`url(#${clipId})`}>
                          {artReady && (
                            <image href={t(layout.imageZh, layout.image)} width="1600" height="900" />
                          )}
                          <path d={path} fill={`url(#${shineId})`} />
                        </g>
                      </svg>
                    )}
                  </span>
                </button>
                {artReady && <span className={styles.pin} aria-hidden="true" />}
              </article>
            );
          })}
          {artReady &&
            BOARD_DECORATIONS.map((decor) => (
              <span
                key={decor.name}
                className={styles.decoration}
                data-decoration={decor.name}
                aria-hidden="true"
                style={
                  {
                    "--x": `${(decor.x / BOARD_SIZE.width) * 100}%`,
                    "--y": `${(decor.y / BOARD_SIZE.height) * 100}%`,
                    "--w": `${(decor.size / BOARD_SIZE.width) * 100}%`,
                    "--turn": `${decor.angle}deg`,
                  } as CSSProperties
                }
              >
                <svg viewBox={decor.view} focusable="false">
                  <image
                    href="/images/homepage/project-stickers/graphic-stickers-v6.webp"
                    width="1280"
                    height="1280"
                  />
                </svg>
              </span>
            ))}
        </div>
      </div>
      {selected &&
        createPortal(
          <div
            id={popupId}
            ref={popup}
            role="dialog"
            aria-labelledby={`${popupId}-title`}
            aria-describedby={`${popupId}-description`}
            className={styles.popover}
            data-project-preview
            data-pinned={pinned}
            onPointerEnter={clearClose}
            onPointerMove={(event) => {
              pointer.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerLeave={leave}
          >
            <button
              className={styles.close}
              type="button"
              aria-label={t("关闭预览", "Close preview")}
              onClick={() => close(true)}
              onKeyDown={(event) => {
                if (event.key !== "Tab" || active === null) return;
                // Return to the trigger before native Tab continues in board order.
                if (event.shiftKey) event.preventDefault();
                buttons.current[active]?.focus({ preventScroll: true });
              }}
            >
              ×
            </button>
            <img className={styles.previewImage} src={selected.image} width={1600} height={900} alt="" />
            <div className={styles.previewCopy}>
              <h3 id={`${popupId}-title`}>{selected.title}</h3>
              <p id={`${popupId}-description`}>{selected.description}</p>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}

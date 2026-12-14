"use client";

import { useCallback, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import styles from "./WoodProjectBoard.module.css";

/** A curved paper back and matching cut, adapted from the site's media stickers. */
export default function PaperHoverCorner({ folded, reducedMotion, children }: { folded: boolean; reducedMotion: boolean; children: ReactNode }) {
  const id = `board-corner-${useId().replaceAll(":", "")}`;
  const face = useRef<HTMLSpanElement>(null);
  const foot = useRef<HTMLSpanElement>(null);
  const cut = useRef<SVGPathElement>(null);
  const canvas = useRef<SVGSVGElement>(null);
  const back = useRef<SVGPathElement>(null);
  const grain = useRef<SVGPathElement>(null);
  const grainTexture = useRef<SVGImageElement>(null);
  const shadow = useRef<SVGPathElement>(null);
  const crease = useRef<SVGPathElement>(null);
  const curl = useRef<SVGGElement>(null);
  const progress = useRef({ value: 0 });
  const size = useRef({ width: 1, height: 1, extent: 1 });

  const draw = useCallback(() => {
    const { width, height, extent } = size.current;
    const amount = Math.max(0, Math.min(1, progress.current.value));
    const k = amount * extent / 96;
    const n = (v: number) => String(Math.round(v * 100000) / 100000);
    const radius = Math.min(20, width * .055, height * .2);
    const restRadius = radius * (1 - amount);
    const x = (inset: number) => width - inset * k - restRadius;
    const y = (inset: number) => height - inset * k;
    // Both the cut and paper back use these exact attachment points, including
    // the rounded corner during intermediate frames. A separately scaled back
    // used to drift away from the cut while the corner was opening/closing.
    const start = [width, y(64) - restRadius];
    const topControl = [width, y(56)];
    const top = [x(8), y(48)];
    const bottom = [x(57), y(6)];
    const bottomControl = [x(65), height];
    const end = [x(71), height];
    const p = (point: number[]) => point.map(n).join(" ");
    const uv = (point: number[]) => `${n(point[0] / width)} ${n(point[1] / height)}`;
    cut.current?.setAttribute("d", `M0 0 H1 V${n(start[1] / height)} Q${uv(topControl)} ${uv(top)} L${uv(bottom)} Q${uv(bottomControl)} ${uv(end)} H${n(radius / width)} Q0 1 0 ${n((height - radius) / height)} Z`);
    const attachment = `M${p(start)} Q${p(topControl)} ${p(top)} L${p(bottom)} Q${p(bottomControl)} ${p(end)}`;
    // At rest this cubic is exactly the same rounded edge as the front cut,
    // so the back grows from zero area and stays opaque during the whole lift.
    const paperBack = `M${p(start)} C${p([width - 10 * k, y(47) - restRadius / 3])} ${p([width - 28 * k - restRadius / 3, y(64)])} ${p([x(46), y(61)])} Q${p([x(59), y(61)])} ${p([x(61), y(48)])} L${p([x(65), y(12)])} Q${p([x(66), y(4)])} ${p(end)} Q${p(bottomControl)} ${p(bottom)} L${p(top)} Q${p(topControl)} ${p(start)} Z`;
    canvas.current?.setAttribute("viewBox", `0 0 ${width} ${height}`);
    back.current?.setAttribute("d", paperBack);
    grain.current?.setAttribute("d", paperBack);
    shadow.current?.setAttribute("d", paperBack);
    shadow.current?.setAttribute("fill-opacity", n(.22 * amount));
    crease.current?.setAttribute("d", attachment);
    crease.current?.setAttribute("stroke-opacity", n(.17 * amount));
    curl.current?.setAttribute("opacity", amount > 0 ? "1" : "0");
    if (face.current) face.current.dataset.cornerAmount = n(amount);
  }, []);

  useLayoutEffect(() => {
    const element = face.current, footer = foot.current, parent = element?.parentElement;
    if (!element || !footer || !parent) return;
    const measure = () => {
      const width = parent.clientWidth;
      const footerHeight = footer.offsetHeight;
      parent.style.setProperty("--paper-foot-height", `${footerHeight}px`);
      const height = parent.clientHeight + footerHeight;
      const extent = Math.min(112, width * .28, height * 1.15);
      size.current = { width: Math.max(1, width), height: Math.max(1, height), extent };
      draw();
    };
    measure();
    const observer = new ResizeObserver(measure); observer.observe(parent); observer.observe(footer);
    return () => observer.disconnect();
  }, [draw]);

  useLayoutEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const state = progress.current;
    if (folded && !grainTexture.current?.hasAttribute("href")) {
      grainTexture.current?.setAttribute("href", "/textures/paper-stock-fine-v3.webp");
    }
    const animate = () => {
      gsap.killTweensOf(state);
      if (reducedMotion || preference.matches) { state.value = folded ? 1 : 0; draw(); return; }
      gsap.to(state, { value: folded ? 1 : 0, duration: folded ? .36 : .26, ease: "power3.out", onUpdate: draw });
    };
    animate(); preference.addEventListener("change", animate);
    return () => { preference.removeEventListener("change", animate); gsap.killTweensOf(state); };
  }, [folded, reducedMotion, draw]);

  return <>
    <span ref={face} className={styles.cornerFace} data-paper-corner-face style={{ clipPath: `url(#${id}-cut)` }}>
      <span className={styles.cornerPrint} />
      <span ref={foot} className={styles.paperFoot}>{children}</span>
    </span>
    <svg ref={canvas} className={styles.paperCurl} viewBox="0 0 96 96" preserveAspectRatio="none" aria-hidden="true" focusable="false" data-paper-corner>
      <defs>
        <clipPath id={`${id}-cut`} clipPathUnits="objectBoundingBox"><path ref={cut} d="M0 0 H1 V1 H0 Z" /></clipPath>
        <linearGradient id={`${id}-back`} x1=".18" y1=".15" x2=".85" y2=".9">
          <stop stopColor="#fffdf7" /><stop offset=".5" stopColor="#f8f6ee" /><stop offset=".83" stopColor="#e5e2d8" /><stop offset="1" stopColor="#bdb9ad" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-.4" y="-.4" width="1.8" height="1.8"><feGaussianBlur stdDeviation="3" /></filter>
        <pattern id={`${id}-grain`} patternUnits="userSpaceOnUse" width="340" height="340">
          <image ref={grainTexture} width="340" height="340" opacity=".16" />
        </pattern>
      </defs>
      <g ref={curl} data-paper-corner-roll opacity="0">
        <path ref={shadow} fill="#30271d" fillOpacity=".22" transform="translate(2 4)" filter={`url(#${id}-shadow)`} />
        <path ref={back} data-paper-corner-back fill={`url(#${id}-back)`} />
        <path ref={grain} fill={`url(#${id}-grain)`} />
        <path ref={crease} data-paper-corner-crease fill="none" stroke="#837e72" strokeOpacity=".17" strokeWidth=".65" />
      </g>
    </svg>
  </>;
}

"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { createSectionPaperRenderer } from "@/components/homepage/SectionPaperRenderer";
import { dampBakedPaperMouse, sampleBakedPaperLayout, sampleBakedPaperMouse, sampleBakedPaperStrength } from "@/motion/baked-paper";
import { shouldUseReducedMotion } from "@/motion/reduced-motion";
import { prepareBakedPaperTextures } from "@/motion/baked-paper-textures";
import type { SectionPaperDirection } from "@/motion/section-paper";

export interface SectionPaperScrollWindow {
  desktop?: readonly [start: number, end: number];
  mobile?: readonly [start: number, end: number];
}
export interface PaperSectionTransitionProps {
  id?: string;
  direction: SectionPaperDirection;
  fromColor: string;
  toColor: string;
  reducedMotion?: boolean;
  className?: string;
  scrollWindow?: SectionPaperScrollWindow;
}

export default function PaperSectionTransition({ id, direction, fromColor, toColor, reducedMotion = false, className, scrollWindow }: PaperSectionTransitionProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const desktopStart = scrollWindow?.desktop?.[0];
  const desktopEnd = scrollWindow?.desktop?.[1];
  const mobileStart = scrollWindow?.mobile?.[0];
  const mobileEnd = scrollWindow?.mobile?.[1];

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;
    section.dataset.paperWebgl = "pending";
    delete section.dataset.paperError;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let runtime: ReturnType<typeof createSectionPaperRenderer> | null = null;
    let disposed = false;
    let visible = false;
    let contextLost = false;
    let generation = 0;
    let started = false;
    let frameRequest = 0;
    let previousTime = 0;
    let mouse = { x: 0, y: 0 };
    let targetMouse = { x: 0, y: 0 };
    const reduced = () => reducedMotion || shouldUseReducedMotion(preference.matches, window.location.search);

    const draw = (now: number) => {
      frameRequest = 0;
      if (disposed || !visible || document.visibilityState === "hidden") return;
      const rect = section.getBoundingClientRect();
      const layout = sampleBakedPaperLayout(rect.height);
      const isReduced = reduced();
      let strength = sampleBakedPaperStrength(rect.top, rect.height, window.innerHeight);
      const start = window.innerWidth <= 700 ? mobileStart : desktopStart;
      const end = window.innerWidth <= 700 ? mobileEnd : desktopEnd;
      if (start !== undefined && end !== undefined && start > end) {
        const p = Math.max(0, Math.min(1, (window.innerHeight * start - rect.top) / (window.innerHeight * (start - end))));
        strength = Math.max(0.0001, 1.15 * p ** 4);
      }
      if (isReduced) strength = 1.15;
      const dt = previousTime ? (now - previousTime) / 1000 : 1 / 60;
      previousTime = now;
      if (isReduced) mouse = targetMouse = { x: 0, y: 0 };
      else mouse = { x: dampBakedPaperMouse(mouse.x, targetMouse.x, dt), y: dampBakedPaperMouse(mouse.y, targetMouse.y, dt) };
      // CSS position never depends on scroll, progress or mouse. All paper pixels move together.
      canvas.style.top = `${layout.planeTop}px`;
      canvas.style.height = `${layout.planeHeight}px`;
      if (!runtime) return;
      try {
        runtime.draw(rect.width, layout.planeHeight, strength, mouse.x, mouse.y);
        section.dataset.paperWebgl = "active";
      } catch (error) {
        fail(error);
        return;
      }
      section.dataset.paperStrength = strength.toFixed(6);
      section.dataset.paperMouse = `${mouse.x.toFixed(5)},${mouse.y.toFixed(5)}`;
      section.dataset.reducedMotion = String(isReduced);
      if (!isReduced && (Math.abs(mouse.x - targetMouse.x) + Math.abs(mouse.y - targetMouse.y) > 0.0001)) requestDraw();
    };
    const requestDraw = () => {
      if (!frameRequest && !disposed && visible && document.visibilityState !== "hidden") frameRequest = requestAnimationFrame(draw);
    };
    const fail = (error: unknown) => {
      generation++;
      section.dataset.paperWebgl = "unavailable";
      section.dataset.paperError = error instanceof Error ? error.message : "paper-initialization-failed";
      runtime?.dispose();
      runtime = null;
    };
    const initialize = () => {
      if (started || disposed || contextLost) return;
      started = true;
      const attempt = ++generation;
      void prepareBakedPaperTextures().then(pixels => {
        if (disposed || attempt !== generation) return;
        runtime = createSectionPaperRenderer(canvas, fromColor, toColor, direction === "right", pixels);
        delete section.dataset.paperError;
        requestDraw();
      }).catch(error => {
        if (!disposed && attempt === generation) {
          started = false;
          fail(error);
        }
      });
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!visible || reduced() || !finePointer.matches || event.pointerType !== "mouse") return;
      targetMouse = sampleBakedPaperMouse(event.clientX, event.clientY, section.getBoundingClientRect());
      requestDraw();
    };
    const onPreference = () => { mouse = targetMouse = { x: 0, y: 0 }; requestDraw(); };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      fail(new Error("paper-context-lost"));
    };
    const onContextRestored = () => {
      contextLost = false;
      started = false;
      initialize();
    };
    const onPageShow = () => { previousTime = 0; requestDraw(); };
    // Warm the GPU before the section enters view, without allocating it at page load.
    const preloadObserver = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting) initialize();
    }, { rootMargin: "150% 0px" });
    preloadObserver.observe(section);
    const observer = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? false;
      if (visible) { previousTime = 0; initialize(); requestDraw(); }
      else if (frameRequest) { cancelAnimationFrame(frameRequest); frameRequest = 0; }
    }, { rootMargin: "50% 0px" });
    observer.observe(section);
    const resizeObserver = new ResizeObserver(requestDraw);
    resizeObserver.observe(section);
    window.addEventListener("scroll", requestDraw, { passive: true });
    window.addEventListener("resize", requestDraw, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", requestDraw);
    preference.addEventListener("change", onPreference);
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);
    return () => {
      disposed = true;
      if (frameRequest) cancelAnimationFrame(frameRequest);
      preloadObserver.disconnect(); observer.disconnect(); resizeObserver.disconnect();
      window.removeEventListener("scroll", requestDraw);
      window.removeEventListener("resize", requestDraw);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", requestDraw);
      preference.removeEventListener("change", onPreference);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      runtime?.dispose();
    };
  }, [direction, fromColor, toColor, reducedMotion, desktopStart, desktopEnd, mobileStart, mobileEnd]);

  return (
    <div ref={sectionRef} id={id} className={["paper-section-transition", className].filter(Boolean).join(" ")}
      style={{ "--paper-transition-to": toColor } as CSSProperties}
      data-paper-direction={direction} data-paper-webgl="pending" aria-hidden="true">
      <canvas ref={canvasRef} className="section-paper-renderer__canvas" />
    </div>
  );
}

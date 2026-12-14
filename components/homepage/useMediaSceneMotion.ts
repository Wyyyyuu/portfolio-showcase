"use client";

import { useLayoutEffect, type RefObject } from "react";
import { MEDIA_ENTRY_END_MS, sampleMediaYaw } from "@/motion/media-scene";
import {
  MEDIA_CARD_ENTRY_END_MS, MEDIA_CARD_FOLD_MS, MEDIA_CARD_REST_FOLD,
  mediaCardFoldTarget, sampleMediaCardCorner, sampleMediaCardFoldTransition,
  sampleMediaScrollDirection,
} from "@/motion/media-sticker";

type IdleDeadlineLike = { didTimeout: boolean; timeRemaining: () => number };
type IdleWindow = Window & {
  requestIdleCallback?: (callback: (deadline: IdleDeadlineLike) => void, options?: { timeout?: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

const IMAGE_PREWARM_MARGIN_PX = 1800;
const LAYER_WARMUP_MARGIN_PX = 420;
const ENTRY_END_MS = Math.max(MEDIA_ENTRY_END_MS, MEDIA_CARD_ENTRY_END_MS);

export function useMediaSceneMotion(stageRef: RefObject<HTMLDivElement | null>, reducedMotion: boolean) {
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let frame = 0;
    let cancelled = false;
    let imagesRequested = false;
    let imagesReady = reducedMotion;
    let transformWarm = false;
    let entryStarted = false;
    let entryComplete = reducedMotion || stage.dataset.entryState === "done" || stage.dataset.cardEntryState === "done";
    let entryTimer = 0;
    let idleTimer = 0;
    let idleHandle: number | null = null;
    let running = false;
    let drawnYaw = Number.NaN;
    let geometryDirty = true;
    let originY = 0;
    let scrollAnchor = window.scrollY;
    let direction: -1 | 0 | 1 = 0;
    let foldFrom = MEDIA_CARD_REST_FOLD;
    let foldTarget = MEDIA_CARD_REST_FOLD;
    let fold = MEDIA_CARD_REST_FOLD;
    let foldStartedAt = performance.now() - MEDIA_CARD_FOLD_MS;
    let drawnFold = MEDIA_CARD_REST_FOLD;

    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-media-card]")).map(element => ({
      element,
      cut: element.querySelector<SVGPathElement>("[data-card-cut]"),
      curl: element.querySelector<SVGGElement>("[data-card-curl]"),
    }));
    const schedule = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(update); };
    const measureOrigin = () => {
      const console = stage.querySelector<HTMLElement>("[data-media-origin]");
      const originX = console ? console.offsetLeft + console.offsetWidth / 2 : stage.offsetWidth / 2;
      originY = console ? console.offsetTop + console.offsetHeight / 2 : stage.offsetHeight / 2;
      for (const card of cards) {
        card.element.style.setProperty("--card-origin-x", `${originX - card.element.offsetLeft - card.element.offsetWidth / 2}px`);
        card.element.style.setProperty("--card-origin-y", `${originY - card.element.offsetTop - card.element.offsetHeight / 2}px`);
      }
      geometryDirty = false;
    };
    const setEntryComplete = (scheduleFoldUpdate: boolean) => {
      if (entryComplete) return;
      entryComplete = true;
      if (entryTimer) window.clearTimeout(entryTimer);
      entryTimer = 0;
      stage.dataset.entryState = "done";
      stage.dataset.cardEntryState = "done";
      stage.dataset.entryWarm = "false";
      stage.dataset.entryEnhanced = "false";
      if (scheduleFoldUpdate) schedule();
    };
    const beginImagePrewarm = () => {
      if (imagesRequested || reducedMotion || entryComplete) return;
      imagesRequested = true;
      stage.dataset.entryEnhanced = "true";
      const images = Array.from(stage.querySelectorAll<HTMLImageElement>("img"));
      images.forEach(image => { image.loading = "eager"; });

      const decodeImages = () => {
        idleHandle = null;
        idleTimer = 0;
        if (cancelled) return;
        void Promise.allSettled(images.map(image => image.decode().catch(() => undefined))).then(() => {
          if (cancelled) return;
          imagesReady = true;
          schedule();
        });
      };

      const idleWindow = window as IdleWindow;
      if (idleWindow.requestIdleCallback) {
        idleHandle = idleWindow.requestIdleCallback(decodeImages, { timeout: 1500 });
      } else {
        idleTimer = window.setTimeout(decodeImages, 120);
      }
    };
    const update = (now: number) => {
      frame = 0;
      const rect = stage.getBoundingClientRect();
      const inView = rect.bottom > 0 && rect.top < window.innerHeight;
      if (geometryDirty && !entryComplete) measureOrigin();
      if (!imagesRequested && rect.bottom > 0 && rect.top < window.innerHeight + IMAGE_PREWARM_MARGIN_PX) beginImagePrewarm();

      const nextRunning = inView && !document.hidden && !reducedMotion;
      if (running !== nextRunning) {
        running = nextRunning;
        stage.dataset.running = String(running);
      }
      const yaw = reducedMotion ? 0 : sampleMediaYaw(rect.top, rect.height, window.innerHeight);
      if (Math.abs(yaw - drawnYaw) > .01 || Number.isNaN(drawnYaw)) {
        stage.style.setProperty("--media-yaw", `${yaw}deg`);
        drawnYaw = yaw;
      }

      // A restored scroll position or fast jump must not leave an unseen entrance pending.
      if (!entryComplete && rect.bottom <= 0) setEntryComplete(false);
      if (!entryComplete && !entryStarted && imagesReady) {
        const nearEntry = rect.bottom > 0 && rect.top < window.innerHeight + LAYER_WARMUP_MARGIN_PX;
        if (nearEntry && !transformWarm) {
          transformWarm = true;
          stage.dataset.entryWarm = "true";
          schedule();
        } else if (inView && transformWarm && rect.top + originY < window.innerHeight * .86) {
          entryStarted = true;
          stage.dataset.entryState = "playing";
          stage.dataset.cardEntryState = "playing";
          entryTimer = window.setTimeout(() => setEntryComplete(true), ENTRY_END_MS);
        }
      }

      const scrollSample = sampleMediaScrollDirection(scrollAnchor, window.scrollY, direction);
      scrollAnchor = scrollSample.anchorY;
      direction = scrollSample.direction;

      // Folding writes SVG geometry, so it starts after the compositor-only entrance settles.
      if (entryComplete) {
        const nextTarget = reducedMotion ? MEDIA_CARD_REST_FOLD : mediaCardFoldTarget(direction);
        fold = sampleMediaCardFoldTransition(foldFrom, foldTarget, now - foldStartedAt);
        if (nextTarget !== foldTarget) {
          foldFrom = fold;
          foldTarget = nextTarget;
          foldStartedAt = now;
        }
        direction = scrollSample.direction;
        if (reducedMotion) fold = MEDIA_CARD_REST_FOLD;
        if (Math.abs(fold - drawnFold) > .0001) {
          const corner = sampleMediaCardCorner(fold);
          for (const card of cards) {
            card.cut?.setAttribute("d", corner.facePath);
            card.curl?.setAttribute("transform", corner.foldTransform);
          }
          drawnFold = fold;
          stage.dataset.cardFold = fold.toFixed(4);
        }
      }

      stage.dataset.scrollDirection = String(direction);
      const folding = entryComplete && !reducedMotion && now - foldStartedAt < MEDIA_CARD_FOLD_MS;
      if (inView && folding) schedule();
    };
    const resized = () => { geometryDirty = true; schedule(); };
    const visibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        if (running) {
          running = false;
          stage.dataset.running = "false";
        }
      } else schedule();
    };
    const observer = new IntersectionObserver(schedule);
    const prewarmObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) beginImagePrewarm();
    }, { rootMargin: `${IMAGE_PREWARM_MARGIN_PX}px 0px` });
    const warmObserver = new IntersectionObserver(schedule, { rootMargin: `${LAYER_WARMUP_MARGIN_PX}px 0px` });
    const resizeObserver = new ResizeObserver(resized);
    observer.observe(stage);
    prewarmObserver.observe(stage);
    warmObserver.observe(stage);
    resizeObserver.observe(stage);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resized, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    if (entryComplete) {
      stage.dataset.entryState = "done";
      stage.dataset.cardEntryState = "done";
      stage.dataset.entryWarm = "false";
      stage.dataset.entryEnhanced = "false";
    }
    update(performance.now());

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (entryTimer) window.clearTimeout(entryTimer);
      if (idleTimer) window.clearTimeout(idleTimer);
      if (idleHandle !== null) (window as IdleWindow).cancelIdleCallback?.(idleHandle);
      observer.disconnect();
      prewarmObserver.disconnect();
      warmObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resized);
      document.removeEventListener("visibilitychange", visibility);
      stage.dataset.running = "false";
      const settleOnCleanup = entryStarted || entryComplete;
      stage.dataset.entryState = settleOnCleanup ? "done" : "pending";
      stage.dataset.cardEntryState = settleOnCleanup ? "done" : "pending";
      stage.dataset.entryWarm = "false";
      stage.dataset.entryEnhanced = "false";
      stage.style.removeProperty("--media-yaw");
      const corner = sampleMediaCardCorner(MEDIA_CARD_REST_FOLD);
      for (const card of cards) {
        card.element.style.removeProperty("--card-origin-x");
        card.element.style.removeProperty("--card-origin-y");
        card.cut?.setAttribute("d", corner.facePath);
        card.curl?.setAttribute("transform", corner.foldTransform);
      }
    };
  }, [stageRef, reducedMotion]);
}

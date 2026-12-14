"use client";

import { useLayoutEffect, type RefObject } from "react";

export function useOnceTextReveal(
  rootRef: RefObject<HTMLElement | null>,
  reducedMotion: boolean,
  selector = "[data-copy-reveal], [data-statement-line]",
) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const elements = Array.from(root.querySelectorAll<HTMLElement>(selector));
    const groups = new Map<HTMLElement, HTMLElement[]>();
    let observer: IntersectionObserver | undefined;
    for (const element of elements) {
      if (reducedMotion || element.dataset.copyState === "done") {
        element.dataset.copyState = "done";
        continue;
      }
      element.dataset.copyState = "pending";
      const group = element.closest<HTMLElement>("[data-copy-reveal-group]") ?? element;
      groups.set(group, [...(groups.get(group) ?? []), element]);
    }
    const reveal = (group: HTMLElement, immediate = false) => {
      const sharedKey = group.dataset.copyRevealGroup;
      for (const [target, members] of groups) {
        if (target !== group && (!sharedKey || target.dataset.copyRevealGroup !== sharedKey)) continue;
        members.forEach((element, index) => {
          if (element.dataset.copyState !== "pending") return;
          element.style.setProperty("--copy-delay", `${index * 90}ms`);
          element.dataset.copyState = immediate || !element.getClientRects().length ? "done" : "playing";
        });
        observer?.unobserve(target);
      }
    };
    const finish = (event: AnimationEvent) => {
      const element = (event.target as HTMLElement).closest<HTMLElement>("[data-copy-state='playing']");
      if (element && root.contains(element)) element.dataset.copyState = "done";
    };
    const revealPageEnd = () => {
      if (window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 3) return;
      for (const target of groups.keys()) {
        const rect = target.getBoundingClientRect();
        if (rect.height && rect.top < window.innerHeight && rect.bottom > 0) reveal(target);
      }
    };
    const connect = () => {
      observer?.disconnect();
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) if (entry.isIntersecting) reveal(entry.target as HTMLElement);
      }, { rootMargin: `0px 0px -${Math.round(window.innerHeight * 0.16)}px 0px`, threshold: 0 });
      for (const [target, members] of groups) {
        if (members.some((element) => element.dataset.copyState === "pending")) observer.observe(target);
      }
      revealPageEnd();
    };
    const onFocus = (event: FocusEvent) => {
      for (const group of groups.keys()) if (group.contains(event.target as Node)) reveal(group, true);
    };
    if (!reducedMotion) connect();
    root.addEventListener("animationend", finish);
    root.addEventListener("focusin", onFocus);
    window.addEventListener("resize", connect);
    window.addEventListener("scroll", revealPageEnd, { passive: true });
    return () => {
      observer?.disconnect();
      root.removeEventListener("animationend", finish);
      root.removeEventListener("focusin", onFocus);
      window.removeEventListener("resize", connect);
      window.removeEventListener("scroll", revealPageEnd);
      for (const element of elements) {
        if (element.dataset.copyState === "playing") element.dataset.copyState = "done";
      }
    };
  }, [rootRef, reducedMotion, selector]);
}

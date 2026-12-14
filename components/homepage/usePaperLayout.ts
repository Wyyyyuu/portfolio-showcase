"use client";

import { useLayoutEffect, type RefObject } from "react";

export function usePaperLayout(rootRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const papers = Array.from(root.querySelectorAll<HTMLElement>("[data-paper-sheet]"));
    const measure = () => {
      const heights = papers.map(paper => paper.querySelector<HTMLImageElement>("img")!.offsetHeight);
      papers.forEach((paper, index) => {
        paper.style.setProperty("--photo-height", `${heights[index]}px`);
        paper.dataset.paperReady = "true";
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [rootRef]);
}

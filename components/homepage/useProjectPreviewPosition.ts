import { useLayoutEffect, type RefObject } from "react";

// Measure the portal before paint. Scrolling moves the preview without re-rendering every sticker.
export function useProjectPreviewPosition(
  active: number | null,
  buttons: RefObject<Array<HTMLButtonElement | null>>,
  popup: RefObject<HTMLDivElement | null>,
) {
  useLayoutEffect(() => {
    if (active === null) return;
    const button = buttons.current[active];
    const panel = popup.current;
    if (!button || !panel) return;

    let frame = 0;
    const reposition = () => {
      frame = 0;
      const anchor = button.getBoundingClientRect();
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      const margin = 16;
      const gap = 18;
      const mobile = window.innerWidth <= 600;
      const maxLeft = window.innerWidth - width - margin;
      const maxTop = window.innerHeight - height - margin;
      const side = anchor.right + gap <= maxLeft ? anchor.right + gap : anchor.left - width - gap;
      const centered = anchor.top + (anchor.height - height) / 2;
      const left = mobile ? (window.innerWidth - width) / 2 : Math.max(margin, Math.min(maxLeft, side));
      const top = Math.max(margin, mobile ? maxTop : Math.min(maxTop, centered));
      panel.style.left = left + "px";
      panel.style.top = top + "px";
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(reposition);
    };

    reposition();
    const observer = new ResizeObserver(schedule);
    observer.observe(panel);
    observer.observe(button);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [active, buttons, popup]);
}

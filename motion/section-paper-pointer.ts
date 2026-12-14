import type { SectionPaperFrame, SectionPaperPoint } from "./section-paper.ts";

export interface SectionPaperPointerSample extends SectionPaperPoint {
  timeMs: number;
}

/** Only motion over the loose sheet adds energy; the document seam has no input. */
export function sampleSectionPaperPointerImpulse(
  previous: SectionPaperPointerSample | null,
  current: SectionPaperPointerSample,
  frame: SectionPaperFrame | null,
  pageOffsetY: number,
): number {
  if (!previous || !frame?.sheetPath || frame.progress < 0.04 || frame.progress > 0.87) return 0;
  const elapsed = current.timeMs - previous.timeMs;
  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  if (elapsed <= 0 || elapsed > 200 || !Number.isFinite(dx + dy + pageOffsetY)) return 0;
  const point = { x: current.x, y: current.y - pageOffsetY };
  const outline = [...frame.sheetSidePoints, ...frame.rollReturnPoints.toReversed()];
  let inside = false;
  let distance = Infinity;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[j];
    const b = outline[i];
    if ((a.y > point.y) !== (b.y > point.y) &&
      point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * vx + (point.y - a.y) * vy) / Math.max(0.001, vx * vx + vy * vy)));
    distance = Math.min(distance, Math.hypot(point.x - a.x - vx * t, point.y - a.y - vy * t));
  }
  const proximity = inside ? 1 : Math.max(0, 1 - distance / 64);
  // One event cannot kick the spring beyond its separately bounded 2.2px travel.
  return Math.max(-65, Math.min(65, (dx + dy * 0.35) * 2.4)) * proximity;
}

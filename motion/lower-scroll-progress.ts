export function lowerRevealProgress(
  documentTop: number,
  scrollY: number,
  viewportHeight: number,
  maxScroll: number,
  finishViewportRatio = 0.44,
): number {
  const height = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 1;
  const pageEnd = Number.isFinite(maxScroll) ? Math.max(0, maxScroll) : 0;
  const top = Number.isFinite(documentTop) ? documentTop : scrollY + height;
  const scroll = Number.isFinite(scrollY) ? scrollY : 0;
  const finishRatio = Number.isFinite(finishViewportRatio)
    ? Math.max(0, Math.min(1, finishViewportRatio))
    : 0.44;
  const requestedStart = top - height * 0.96;
  const requestedEnd = top - height * finishRatio;
  const span = Math.max(1, requestedEnd - requestedStart);
  const end = Math.min(requestedEnd, pageEnd);
  const start = Math.min(requestedStart, end - span);

  return Math.max(0, Math.min(1, (scroll - start) / Math.max(1, end - start)));
}

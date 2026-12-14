/** The original plane is centered on the section and is 1.7 × its DOM height. */
export function sampleBakedPaperLayout(sectionHeight: number) {
  const planeHeight = Math.max(1, sectionHeight * 1.7);
  return { planeHeight, planeTop: (sectionHeight - planeHeight) / 2 };
}

/** SOURCE: iU.setScroll — center ± planeHeight/2 crossing viewport bottom, power3.in. */
export function sampleBakedPaperStrength(sectionTop: number, sectionHeight: number, viewportHeight: number) {
  const { planeHeight, planeTop } = sampleBakedPaperLayout(sectionHeight);
  const progress = Math.max(0, Math.min(1, (viewportHeight - sectionTop - planeTop) / planeHeight));
  // Avoid dividing by zero in the source's bend UV at the initial state.
  return Math.max(0.0001, 1.15 * progress ** 4);
}

export function sampleBakedPaperMouse(clientX: number, clientY: number, bounds: { left: number; top: number; width: number; height: number }) {
  return { x: (clientX - bounds.left) / bounds.width * 2 - 1, y: 1 - (clientY - bounds.top) / bounds.height * 2 };
}

/** Source mouse damping: lambda .1, delta seconds capped at 1/30 and multiplied by 100. */
export function dampBakedPaperMouse(current: number, target: number, elapsedSeconds: number) {
  return current + (target - current) * (1 - Math.exp(-10 * Math.min(Math.max(0, elapsedSeconds), 1 / 30)));
}

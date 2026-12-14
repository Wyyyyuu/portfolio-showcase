// Paper-space dimensions shared by the baked RGBA margin and SVG fallback.
export const SECTION_PAPER_MARGIN_WIDTH = 128;
export const SECTION_PAPER_MARGIN_LENGTH = 2048;

export function sampleSectionPaperMarginWidth(materialY: number): number {
  return 62 + Math.sin(materialY * 0.025) * 18 + Math.sin(materialY * 0.067 + 1.3) * 9;
}

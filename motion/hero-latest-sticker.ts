type Point = { x: number; y: number };

const WIDTH = 400;
const HEIGHT = 225;
const SLOPE = 1.25;
const MAX_FRONT = WIDTH + SLOPE * HEIGHT;
const clamp = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
const ease = (start: number, end: number, value: number) => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};

// The printed face and the fold share the original widget's Expo.out timing.
export const LATEST_STICKER_ENTRY_MS = 1200;
export function sampleLatestStickerEntrance(elapsedMs: number) {
  const t = clamp(elapsedMs / LATEST_STICKER_ENTRY_MS);
  const remaining = 1 - t;
  // GSAP's normalized Expo.out, including its endpoint correction.
  return 1 - (Math.pow(2, -10 * t) * remaining + remaining ** 6 * t);
}

export function sampleLatestSticker(scrollY: number, viewportHeight: number, entrance = 1, reducedMotion = false, compactLayout = false) {
  // The mobile hero is shorter; clear the fixed sticker before the statement enters.
  const range = compactLayout ? Math.max(240, viewportHeight * 0.36) : Math.max(320, viewportHeight * 0.62);
  const scroll = clamp(scrollY / range);
  const progress = reducedMotion ? 0 : scroll;
  const enter = reducedMotion ? 1 : clamp(entrance);
  const peel = ease(0.22, 0.92, progress);
  const tagEntry = 1 - ease(0, 0.5, enter);
  const textEntry = 1 - ease(0, 0.5, enter);
  const tagRetraction = ease(0.04, 0.25, progress);
  const textRetraction = ease(0, 0.17, progress);
  const tagSoftness = Math.max(tagEntry, tagRetraction);
  const textSoftness = Math.max(textEntry, textRetraction);
  return {
    scroll,
    // Reveal the remaining sheet continuously if scrolling interrupts entry.
    // A max(entryFold, scrollFold) switches derivatives at their intersection.
    fold: 1 - enter * (1 - peel),
    tagShift: (tagEntry + tagRetraction) * 166,
    textShift: (textEntry + textRetraction) * 64,
    tagBlur: 3.5 * ease(0.12, 0.86, tagSoftness),
    textBlur: 3 * ease(0.1, 0.84, textSoftness),
    tagOpacity: 1 - ease(0.2, 0.94, tagSoftness),
    textOpacity: 1 - ease(0.18, 0.94, textSoftness),
    // Both entry and scroll use the same fixed paper. Only its fold moves;
    // translating/rotating it too hides the early curl and makes it pop in late.
    x: 0,
    y: 0,
    rotation: 0,
    opacity: 1 - ease(0.94, 1, progress),
    hidden: scroll >= 1 || enter <= 0,
    marqueeRunning: enter > 0.84 && scroll < 0.17 && !reducedMotion,
  };
}

/** A single diagonal peel front shared by the printed face and its white back. */
export function sampleLatestStickerFold(progress: number) {
  const front = 88 + clamp(progress) * (MAX_FRONT - 88);
  const rectangle: Point[] = [{ x: 0, y: 0 }, { x: WIDTH, y: 0 }, { x: WIDTH, y: HEIGHT }, { x: 0, y: HEIGHT }];
  const distance = (point: Point) => WIDTH - point.x + SLOPE * point.y - front;
  const face = clipPolygon(rectangle, distance, true);
  const peeled = clipPolygon(rectangle, distance, false);
  const folded = peeled.map((point) => {
    const amount = 2 * distance(point) / (1 + SLOPE * SLOPE);
    return { x: point.x + amount, y: point.y - amount * SLOPE };
  });
  const crease = peeled.filter((point) => Math.abs(distance(point)) < 0.001);
  const center = crease.length > 1
    ? { x: (crease[0].x + crease.at(-1)!.x) / 2, y: (crease[0].y + crease.at(-1)!.y) / 2 }
    : { x: 0, y: HEIGHT };
  return {
    facePath: polygonPath(face),
    foldPath: roundedFoldPath(folded, peeled.map((point) => Math.abs(distance(point)) < 0.001)),
    creasePath: crease.length > 1 ? `M ${pointString(crease[0])} L ${pointString(crease.at(-1)!)}` : "",
    gradientStart: center,
    gradientEnd: { x: center.x - 58, y: center.y + 72.5 },
    face,
    folded,
  };
}

function clipPolygon(points: Point[], distance: (point: Point) => number, positive: boolean) {
  const output: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const da = distance(a);
    const db = distance(b);
    const insideA = positive ? da >= 0 : da <= 0;
    const insideB = positive ? db >= 0 : db <= 0;
    if (insideA) output.push(a);
    if (insideA !== insideB) {
      const t = da / (da - db);
      output.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return output;
}

const pointString = (p: Point) => `${Math.round(p.x * 100) / 100} ${Math.round(p.y * 100) / 100}`;
const polygonPath = (points: Point[]) => points.length < 3 ? "" : `M ${points.map(pointString).join(" L ")} Z`;

function roundedFoldPath(points: Point[], pinned: boolean[]) {
  if (points.length < 3) return "";
  const corners = points.map((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const before = Math.hypot(previous.x - point.x, previous.y - point.y);
    const after = Math.hypot(next.x - point.x, next.y - point.y);
    const radius = pinned[index] ? 0 : Math.min(24, before * 0.28, after * 0.28);
    const toward = (other: Point, length: number) => ({
      x: point.x + (other.x - point.x) * radius / Math.max(0.001, length),
      y: point.y + (other.y - point.y) * radius / Math.max(0.001, length),
    });
    return { point, entry: toward(previous, before), exit: toward(next, after) };
  });
  return `M ${pointString(corners[0].entry)} ${corners.map(({ point, exit }, index) =>
    `Q ${pointString(point)} ${pointString(exit)} L ${pointString(corners[(index + 1) % corners.length].entry)}`,
  ).join(" ")} Z`;
}

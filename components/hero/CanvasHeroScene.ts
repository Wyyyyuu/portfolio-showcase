import { HERO_OUTLINE, type InterestKey } from "@/motion/hero-assets";
import { HEAD_TEAR_SLOPE, sampleHeadPeelPose, sampleHeadPeelStrip, sampleHeadTearEdge, sampleHeadTearFront, sampleHeadTearStage, sampleHeroIntro, STICKER_UNROLL_RADIUS, STICKER_UNROLL_START } from "@/motion/hero-intro";
import { clamp01, type JourneyProgress } from "@/motion/progress";

export type CanvasHeroProp = {
  image: CanvasImageSource;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  key?: InterestKey;
};

type LayoutProps = (frame: DOMRect, portrait: DOMRect, head: number) => CanvasHeroProp[];

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable");
  return { canvas, context };
}

function makePortraitLayers(photo: HTMLImageElement, outline: HTMLImageElement, paper: HTMLImageElement, width: number, height: number, rim: number) {
  const face = surface(width, height);
  face.context.drawImage(photo, 0, 0, width, height);
  face.context.globalCompositeOperation = "destination-in";
  face.context.drawImage(outline, 0, 0, width, height);

  const sticker = surface(width, height);
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
    sticker.context.drawImage(outline, Math.cos(angle) * rim, Math.sin(angle) * rim, width, height);
  }
  sticker.context.drawImage(face.canvas, 0, 0);
  const back = surface(width, height);
  back.context.drawImage(sticker.canvas, 0, 0);
  back.context.globalCompositeOperation = "source-in";
  back.context.fillStyle = "#eae8df";
  back.context.fillRect(0, 0, width, height);

  const edgeAt = (x: number) => {
    const relativeX = x / width;
    const { left, right } = HERO_OUTLINE.tearSides;
    const radius = Math.max(6, rim * 0.85);
    const arc = 1 - clamp01((Math.min(relativeX - left, right - relativeX) * width + rim) / radius);
    return (1 - sampleHeadTearEdge(relativeX, width, height, 1)) * height
      + radius * (1 - Math.sqrt(Math.max(0, 1 - arc * arc)));
  };
  const edge = new Path2D();
  edge.moveTo(0, edgeAt(0));
  for (let x = 2; x < width; x += 2) edge.lineTo(x, edgeAt(x));
  edge.lineTo(width, edgeAt(width));

  const lower = surface(width, height);
  const lowerPath = new Path2D(edge);
  lowerPath.lineTo(width, height);
  lowerPath.lineTo(0, height);
  lowerPath.closePath();
  lower.context.clip(lowerPath);
  lower.context.drawImage(sticker.canvas, 0, 0);
  lower.context.globalCompositeOperation = "source-atop";
  lower.context.lineWidth = rim * 1.45;
  lower.context.strokeStyle = "#f4f3eb";
  lower.context.stroke(edge);
  const grain = lower.context.createPattern(paper, "repeat");
  if (grain) {
    lower.context.globalAlpha = 0.22;
    lower.context.strokeStyle = grain;
    lower.context.stroke(edge);
  }

  const cap = surface(width, Math.ceil(height * 0.52));
  const upperPath = new Path2D(edge);
  upperPath.lineTo(width, 0);
  upperPath.lineTo(0, 0);
  upperPath.closePath();
  cap.context.clip(upperPath);
  cap.context.drawImage(sticker.canvas, 0, 0);
  // Shear the source once so the moving fold can draw along a diagonal axis.
  const slope = HEAD_TEAR_SLOPE * width / height;
  const diagonal = surface(Math.ceil(width + slope * cap.canvas.height), cap.canvas.height);
  diagonal.context.transform(1, 0, slope, 1, 0, 0);
  diagonal.context.drawImage(cap.canvas, 0, 0);
  const reverse = surface(diagonal.canvas.width, cap.canvas.height);
  reverse.context.drawImage(diagonal.canvas, 0, 0);
  reverse.context.globalCompositeOperation = "source-in";
  reverse.context.fillStyle = "#e4e3d9";
  reverse.context.fillRect(0, 0, diagonal.canvas.width, cap.canvas.height);
  return { closed: sticker.canvas, back: back.canvas, open: lower.canvas, lowerPath, cap: diagonal.canvas, reverse: reverse.canvas, slope, edgeAt };
}

function drawUnrollingSticker(context: CanvasRenderingContext2D, { closed, back }: ReturnType<typeof makePortraitLayers>, progress: number) {
  const { width, height } = closed;
  const front = (STICKER_UNROLL_START + (1 - STICKER_UNROLL_START) * progress) * height;
  const radius = STICKER_UNROLL_RADIUS * height;
  const foldedY = (distance: number) => front + radius * Math.sin(Math.min(Math.PI, distance / radius))
    - Math.max(0, distance - Math.PI * radius) * 0.22;
  context.drawImage(closed, 0, 0, width, front, 0, 0, width, front);
  for (let y = front; y < height; y += 3) {
    const end = Math.min(height, y + 3);
    const y1 = foldedY(y - front);
    const y2 = foldedY(end - front);
    context.drawImage(y1 > y2 ? back : closed, 0, y, width, end - y, 0, Math.min(y1, y2), width, Math.abs(y2 - y1) + 0.4);
  }
}

function drawRolledCap(context: CanvasRenderingContext2D, layers: ReturnType<typeof makePortraitLayers>, progress: number) {
  const { cap, reverse, slope, closed } = layers;
  const front = sampleHeadTearFront(progress) * closed.width;
  const { radius, shiftX, shiftY, opacity } = sampleHeadPeelPose(progress, closed.width, closed.height);
  if (opacity <= 0) return;
  context.save();
  context.globalAlpha *= opacity;
  context.transform(1, 0, -slope, 1, shiftX, shiftY);
  const remaining = Math.max(0, Math.min(cap.width, front));
  const sourceAt = (q: number) => sampleHeadPeelStrip(q, front, slope, radius);
  let start = sourceAt(0);
  for (let x = 0; x < remaining; x += 3) {
    const end = Math.min(remaining, x + 3);
    const next = sourceAt(end);
    const scale = (next.q - start.q) / (end - x);
    const shear = (next.yOffset - start.yOffset) / (end - x);
    if (Math.abs(scale) >= 0.02) {
      context.save();
      context.transform(scale, shear, 0, 1, start.q, start.yOffset);
      const stripWidth = Math.min(cap.width - x, end - x + 0.65);
      context.drawImage(scale < 0 ? reverse : cap, x, 0, stripWidth, cap.height, 0, 0, stripWidth, cap.height);
      context.restore();
    }
    start = next;
  }
  context.restore();
}

function drawOpeningSticker(context: CanvasRenderingContext2D, layers: ReturnType<typeof makePortraitLayers>, progress: number) {
  const { closed, lowerPath, open, slope } = layers;
  const front = sampleHeadTearFront(progress) * closed.width;
  const bottomOfCrease = front - slope * closed.height;
  const attached = new Path2D(lowerPath);
  attached.moveTo(front, 0);
  attached.lineTo(closed.width * 2, 0);
  attached.lineTo(closed.width * 2, closed.height);
  attached.lineTo(bottomOfCrease, closed.height);
  attached.closePath();
  context.save();
  context.clip(attached);
  context.drawImage(closed, 0, 0);
  context.restore();

  context.save();
  context.beginPath();
  context.moveTo(-closed.width, 0);
  context.lineTo(front, 0);
  context.lineTo(bottomOfCrease, closed.height);
  context.lineTo(-closed.width, closed.height);
  context.closePath();
  context.clip();
  context.drawImage(open, 0, 0);
  context.restore();
  drawRolledCap(context, layers, progress);
}

export function createCanvasHeroScene(
  host: HTMLElement,
  portrait: HTMLElement,
  photo: HTMLImageElement,
  outline: HTMLImageElement,
  paper: HTMLImageElement,
  layoutProps: LayoutProps,
) {
  const { canvas, context } = surface(1, 1);
  canvas.className = "scene-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const panel = host.closest<HTMLElement>(".hero-panel");
  const buttons = new Map(Array.from(panel?.querySelectorAll<HTMLButtonElement>("[data-interest-hotspot]") ?? [],
    button => [button.dataset.interestHotspot, button]));
  let layers: ReturnType<typeof makePortraitLayers> | undefined;
  let layerSize = "";

  function render(progress: JourneyProgress, introProgress: number) {
    const frame = host.getBoundingClientRect();
    const portraitRect = portrait.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const canvasWidth = Math.max(1, Math.round(frame.width * pixelRatio));
    const canvasHeight = Math.max(1, Math.round(frame.height * pixelRatio));
    if (canvas.width !== canvasWidth) canvas.width = canvasWidth;
    if (canvas.height !== canvasHeight) canvas.height = canvasHeight;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, frame.width, frame.height);

    const intro = sampleHeroIntro(introProgress);
    const head = Math.max(intro.headTear, progress.headTear);
    host.dataset.headTearStage = sampleHeadTearStage(head);
    host.dataset.storyProgress = progress.localJourney.toFixed(4);
    host.dataset.paperProgress = progress.paperProgress.toFixed(4);
    host.dataset.activeScene = progress.activeScene;
    const visible = progress.activeScene === "hero" || progress.transition === 1;
    if (!visible || portraitRect.width <= 0 || portraitRect.height <= 0) {
      for (const button of buttons.values()) button.hidden = true;
      return;
    }

    const width = Math.max(1, portrait.offsetWidth);
    const height = Math.max(1, portrait.offsetHeight);
    const rim = frame.width <= 700 ? 8 : 16;
    const size = `${width}:${height}:${rim}`;
    if (!layers || size !== layerSize) {
      layers = makePortraitLayers(photo, outline, paper, width, height, rim);
      layerSize = size;
    }
    const left = portraitRect.left - frame.left;
    const top = portraitRect.top - frame.top;
    const scaleX = portraitRect.width / width;
    const scaleY = portraitRect.height / height;
    context.globalAlpha = intro.face * (1 - progress.paperOne);
    const reveal = sampleHeadTearFront(head);
    const props = reveal > 0 ? layoutProps(frame, portraitRect, head) : [];
    const availableButtons = new Set<HTMLButtonElement>();
    context.save();
    if (props.length && head < 0.999) {
      const slope = HEAD_TEAR_SLOPE * portraitRect.width / portraitRect.height;
      const crest = left + reveal * portraitRect.width + slope * top;
      context.beginPath();
      context.moveTo(Math.min(crest - slope * frame.height, 0), 0);
      context.lineTo(crest, 0);
      context.lineTo(crest - slope * frame.height, frame.height);
      context.lineTo(Math.min(crest - slope * frame.height, 0), frame.height);
      context.closePath();
      context.clip();
    }
    for (const prop of props) {
      if (prop.width <= 0 || prop.height <= 0) continue;
      context.save();
      context.translate(prop.x, prop.y);
      context.rotate(prop.rotation);
      context.drawImage(prop.image, -prop.width / 2, -prop.height / 2, prop.width, prop.height);
      context.restore();
      const button = prop.key && buttons.get(prop.key);
      if (!button || head < 0.999 || progress.transition !== 0) continue;
      const halfWidth = (prop.width * Math.abs(Math.cos(prop.rotation)) + prop.height * Math.abs(Math.sin(prop.rotation))) / 2;
      const halfHeight = (prop.height * Math.abs(Math.cos(prop.rotation)) + prop.width * Math.abs(Math.sin(prop.rotation))) / 2;
      const bottom = Math.min(prop.y + halfHeight, top + layers.edgeAt((prop.x - left) / scaleX) * scaleY);
      if (bottom <= prop.y - halfHeight) continue;
      availableButtons.add(button);
      button.hidden = false;
      button.style.left = `${prop.x - halfWidth}px`;
      button.style.top = `${prop.y - halfHeight}px`;
      button.style.width = `${halfWidth * 2}px`;
      button.style.height = `${bottom - (prop.y - halfHeight)}px`;
    }
    context.restore();
    for (const button of buttons.values()) {
      if (!availableButtons.has(button)) button.hidden = true;
    }
    context.save();
    context.translate(left, top);
    context.scale(scaleX, scaleY);
    if (intro.face > 0) {
      if (intro.unroll < 1) drawUnrollingSticker(context, layers, intro.unroll);
      else if (head <= 0.001) context.drawImage(layers.closed, 0, 0);
      else if (head < 0.999) drawOpeningSticker(context, layers, head);
      else context.drawImage(layers.open, 0, 0);
    }
    context.restore();
    context.globalAlpha = 1;
  }

  return { canvas, render, dispose: () => canvas.remove() };
}

export const CANONICAL_PORTRAIT_SIZE = Object.freeze({ width: 1230, height: 1278 });

export type PortraitVariant = "neutral" | "surprised";
export type PortraitOffset = { x: number; y: number };

export function portraitPhotoOffset(variant: PortraitVariant): PortraitOffset {
  return variant === "neutral" ? { x: 0, y: 18 } : { x: 74, y: 21 };
}

export function cleanPortraitOutlineAlpha(
  alpha: ArrayLike<number>,
  width: number,
  height: number,
  threshold = 128,
): Uint8Array {
  if (alpha.length !== width * height || width < 3 || height < 3) {
    throw new Error("The portrait alpha mask has invalid dimensions");
  }
  const foreground = new Uint8Array(alpha.length);
  const visited = new Uint8Array(alpha.length);
  const queue = new Int32Array(alpha.length);
  for (let index = 0; index < alpha.length; index += 1) {
    foreground[index] = alpha[index] >= threshold ? 1 : 0;
  }
  // A single connected hair can otherwise be widened by the row envelope.
  const minimumHairRun = Math.floor(width * 0.004);
  if (minimumHairRun >= 2) {
    for (let y = 0; y < Math.floor(height * 0.62); y++) {
      let start = -1;
      for (let x = 0; x <= width; x++) {
        const inside = x < width && foreground[y * width + x] !== 0;
        if (inside && start < 0) start = x;
        if (!inside && start >= 0) {
          if (x - start < minimumHairRun) foreground.fill(0, y * width + start, y * width + x);
          start = -1;
        }
      }
    }
  }

  let mainComponent = new Int32Array(0);
  let mainComponentLength = 0;
  for (let start = 0; start < foreground.length; start += 1) {
    if (foreground[start] === 0 || visited[start] !== 0) continue;
    let read = 0;
    let write = 0;
    visited[start] = 1;
    queue[write++] = start;
    while (read < write) {
      const current = queue[read++];
      const y = Math.floor(current / width);
      const x = current - y * width;
      for (let dy = -1; dy <= 1; dy += 1) {
        const neighborY = y + dy;
        if (neighborY < 0 || neighborY >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const neighborX = x + dx;
          if (neighborX < 0 || neighborX >= width) continue;
          const neighbor = neighborY * width + neighborX;
          if (foreground[neighbor] === 0 || visited[neighbor] !== 0) continue;
          visited[neighbor] = 1;
          queue[write++] = neighbor;
        }
      }
    }
    if (write > mainComponentLength) {
      mainComponentLength = write;
      mainComponent = queue.slice(0, write);
    }
  }

  const left = new Float32Array(height).fill(Number.NaN);
  const right = new Float32Array(height).fill(Number.NaN);
  for (let index = 0; index < mainComponentLength; index += 1) {
    const pixel = mainComponent[index];
    const y = Math.floor(pixel / width);
    const x = pixel - y * width;
    if (!Number.isFinite(left[y])) {
      left[y] = x;
      right[y] = x + 1;
    } else {
      left[y] = Math.min(left[y], x);
      right[y] = Math.max(right[y], x + 1);
    }
  }

  const bridgeShortGaps = (boundary: Float32Array): Float32Array => {
    const filled = boundary.slice();
    const maxGap = Math.min(64, Math.max(8, Math.round(height * 0.035)));
    let previous = -1;
    for (let row = 0; row < height; row += 1) {
      if (!Number.isFinite(boundary[row])) continue;
      if (previous >= 0 && row - previous > 1 && row - previous <= maxGap + 1) {
        const from = boundary[previous];
        const to = boundary[row];
        for (let gap = previous + 1; gap < row; gap += 1) {
          const amount = (gap - previous) / (row - previous);
          filled[gap] = from + (to - from) * amount;
        }
      }
      previous = row;
    }
    return filled;
  };

  const smoothBoundary = (boundary: Float32Array, side: "left" | "right"): Float32Array => {
    const source = bridgeShortGaps(boundary);
    const radius = Math.min(32, Math.max(3, Math.round(height * 0.025)));
    const sigma = Math.max(1, radius / 2.7);
    const maximumSlope = Math.max(12, Math.min(18, width * 0.012));
    let lastValid = -1;
    for (let row = height - 1; row >= 0; row -= 1) {
      if (Number.isFinite(source[row])) {
        lastValid = row;
        break;
      }
    }
    const inwardLimitedBoundary = new Float32Array(height).fill(Number.NaN);
    for (let row = 0; row < height; row += 1) {
      if (!Number.isFinite(source[row])) continue;
      let total = 0;
      let weightTotal = 0;
      for (let delta = -radius; delta <= radius; delta += 1) {
        const sampleRow = Math.min(height - 1, Math.max(0, row + delta));
        const value = source[sampleRow];
        if (!Number.isFinite(value)) continue;
        const weight = Math.exp(-(delta * delta) / (2 * sigma * sigma));
        total += value * weight;
        weightTotal += weight;
      }
      const filtered = total / Math.max(weightTotal, 1e-6);
      // Hair-mask spikes should not pin the die-cut edge to a noisy source row.
      const inwardAllowance = row < height * 0.62 ? Math.max(3, width * 0.018) : 3;
      const inwardLimit = side === "left"
        ? Math.min(filtered, source[row] + inwardAllowance)
        : Math.max(filtered, source[row] - inwardAllowance);
      // Preserve the inward cap above; the envelope below may only expand the
      // silhouette to remove a one-row cliff left by the Gaussian filter.
      inwardLimitedBoundary[row] = inwardLimit;
    }

    const slopeLimited = inwardLimitedBoundary.slice();
    for (let row = 1; row < height; row += 1) {
      if (!Number.isFinite(slopeLimited[row - 1]) || !Number.isFinite(slopeLimited[row])) continue;
      if (side === "left") {
        slopeLimited[row] = Math.min(slopeLimited[row], slopeLimited[row - 1] + maximumSlope);
      } else {
        slopeLimited[row] = Math.max(slopeLimited[row], slopeLimited[row - 1] - maximumSlope);
      }
    }
    for (let row = height - 2; row >= 0; row -= 1) {
      if (!Number.isFinite(slopeLimited[row]) || !Number.isFinite(slopeLimited[row + 1])) continue;
      if (side === "left") {
        slopeLimited[row] = Math.min(slopeLimited[row], slopeLimited[row + 1] + maximumSlope);
      } else {
        slopeLimited[row] = Math.max(slopeLimited[row], slopeLimited[row + 1] - maximumSlope);
      }
    }

    const smooth = new Float32Array(height).fill(Number.NaN);
    for (let row = 0; row < height; row += 1) {
      if (!Number.isFinite(source[row]) || !Number.isFinite(slopeLimited[row])) continue;
      const tailBlend = lastValid < 0
        ? 0
        : 1 - Math.max(0, Math.min(1, (lastValid - row) / radius));
      const easedTail = tailBlend * tailBlend * (3 - 2 * tailBlend);
      smooth[row] = slopeLimited[row] * (1 - easedTail) + source[row] * easedTail;
    }
    return smooth;
  };

  const smoothLeft = smoothBoundary(left, "left");
  const smoothRight = smoothBoundary(right, "right");
  const cleaned = new Uint8Array(alpha.length);
  for (let y = 0; y < height; y += 1) {
    if (!Number.isFinite(smoothLeft[y]) || !Number.isFinite(smoothRight[y])) continue;
    const start = smoothLeft[y];
    const end = smoothRight[y];
    for (let x = Math.max(0, Math.floor(start - 0.5)); x <= Math.min(width - 1, Math.ceil(end + 0.5)); x += 1) {
      const center = x + 0.5;
      const coverage = Math.max(0, Math.min(1, 0.5 + Math.min(center - start, end - center)));
      cleaned[y * width + x] = Math.round(coverage * 255);
    }
  }
  // Round the crown in both axes as well as the sides. Row-only smoothing leaves
  // horizontal ledges where a tuft begins. This runs once during asset loading.
  const radius = Math.min(20, Math.floor(width / 75));
  if (radius < 2) return cleaned;
  const sigma = radius / 2.5;
  const weights = Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * sigma * sigma)));
  const weightSum = weights.reduce((sum, value) => sum + value, 0);
  const horizontal = new Float32Array(cleaned.length);
  const rounded = cleaned.slice();
  const hairEnd = Math.ceil(height * 0.64);
  for (let y = 0; y < Math.min(height, hairEnd + radius); y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let d = -radius; d <= radius; d++) {
        const sx = x + d;
        if (sx >= 0 && sx < width) sum += cleaned[y * width + sx] * weights[d + radius];
      }
      horizontal[y * width + x] = sum / weightSum;
    }
  }
  for (let y = 0; y < hairEnd; y++) {
    const blend = Math.min(1, (hairEnd - y) / (radius * 2));
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let d = -radius; d <= radius; d++) {
        const sy = y + d;
        if (sy >= 0 && sy < height) sum += horizontal[sy * width + x] * weights[d + radius];
      }
      const coverage = Math.max(0, Math.min(1, (sum / weightSum / 255 - 0.42) / 0.16));
      const aa = coverage * coverage * (3 - 2 * coverage) * 255;
      rounded[y * width + x] = Math.round(cleaned[y * width + x] * (1 - blend) + aa * blend);
    }
  }
  return rounded;
}

export function createCleanPortraitOutline(silhouette: HTMLImageElement) {
  const { width, height } = CANONICAL_PORTRAIT_SIZE;
  if (silhouette.naturalWidth !== width || silhouette.naturalHeight !== height) {
    throw new Error("The portrait outline source does not match the canonical size");
  }
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const sourceContext = source.getContext("2d", { willReadFrequently: true });
  if (!sourceContext) throw new Error("Unable to read the portrait outline source");
  sourceContext.drawImage(silhouette, 0, 0);
  const sourcePixels = sourceContext.getImageData(0, 0, width, height).data;
  const sourceAlpha = new Uint8Array(width * height);
  for (let index = 0; index < sourceAlpha.length; index++) sourceAlpha[index] = sourcePixels[index * 4 + 3];
  const cleanedAlpha = cleanPortraitOutlineAlpha(sourceAlpha, width, height);
  const result = document.createElement("canvas");
  result.width = width;
  result.height = height;
  const resultContext = result.getContext("2d");
  if (!resultContext) throw new Error("Unable to create the portrait outline mask");
  const output = resultContext.createImageData(width, height);
  for (let index = 0; index < cleanedAlpha.length; index += 1) {
    const pixel = index * 4;
    output.data[pixel] = 255;
    output.data[pixel + 1] = 255;
    output.data[pixel + 2] = 255;
    output.data[pixel + 3] = cleanedAlpha[index];
  }
  resultContext.putImageData(output, 0, 0);
  return { canvas: result, alpha: cleanedAlpha, width, height };
}

/**
 * Places the original JPEG pixels in the legacy portrait coordinate system and
 * borrows only the matching PNG alpha. This removes the JPEG's white matte while
 * preserving the new photo's face, eye and mouth pixels.
 */
export function composeCanonicalPortrait(
  photo: HTMLImageElement,
  silhouette: HTMLImageElement,
  variant: PortraitVariant,
): HTMLCanvasElement {
  const { width, height } = CANONICAL_PORTRAIT_SIZE;
  if (!photo.complete || photo.naturalWidth <= 0 || photo.naturalHeight <= 0) {
    throw new Error(`The ${variant} portrait photo is not ready`);
  }
  if (silhouette.naturalWidth !== width || silhouette.naturalHeight !== height) {
    throw new Error("The portrait alpha mask does not match the canonical size");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Unable to create the portrait texture canvas");

  const { x, y } = portraitPhotoOffset(variant);
  context.drawImage(photo, x, y);
  const color = context.getImageData(0, 0, width, height);

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });
  if (!maskContext) throw new Error("Unable to read the portrait alpha mask");
  maskContext.drawImage(silhouette, 0, 0);
  const mask = maskContext.getImageData(0, 0, width, height).data;

  for (let index = 0; index < color.data.length; index += 4) {
    const alphaByte = mask[index + 3];
    const alpha = alphaByte / 255;
    if (alphaByte === 0) {
      color.data[index] = 0;
      color.data[index + 1] = 0;
      color.data[index + 2] = 0;
      color.data[index + 3] = 0;
      continue;
    }

    if (alphaByte < 255) {
      const matte = 255 * (1 - alpha);
      color.data[index] = Math.max(0, Math.min(255, Math.round((color.data[index] - matte) / alpha)));
      color.data[index + 1] = Math.max(0, Math.min(255, Math.round((color.data[index + 1] - matte) / alpha)));
      color.data[index + 2] = Math.max(0, Math.min(255, Math.round((color.data[index + 2] - matte) / alpha)));
    }
    color.data[index + 3] = alphaByte;
  }

  context.putImageData(color, 0, 0);
  return canvas;
}

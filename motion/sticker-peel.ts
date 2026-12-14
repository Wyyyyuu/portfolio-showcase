import { clamp01 } from "./progress.ts";

export interface StickerPeelSilhouette {
  originX: number;
  originY: number;
  minDistance: number;
  maxDistance: number;
}

export interface StickerCurlSample {
  angle: number;
  offset: number;
  depth: number;
  flipped: boolean;
}

export function analyzeStickerAlpha(
  alpha: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 20,
): StickerPeelSilhouette {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || alpha.length < width * height) {
    return { originX: 0.14, originY: 0.24, minDistance: 0, maxDistance: 1 };
  }
  let minDistance = Infinity;
  let maxDistance = -Infinity;
  let originX = 0;
  let originY = 0;
  const stride = Math.max(1, Math.floor(Math.min(width, height) / 800));
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      if (alpha[y * width + x] <= threshold) continue;
      const distance = x + (height - 1 - y);
      if (distance < minDistance) {
        minDistance = distance;
        originX = x / width;
        originY = (height - 1 - y) / height;
      }
      if (distance > maxDistance) maxDistance = distance;
    }
  }
  if (!Number.isFinite(minDistance) || maxDistance <= minDistance) return { originX: 0.14, originY: 0.24, minDistance: 0, maxDistance: 1 };
  return { originX, originY, minDistance, maxDistance };
}

export function sampleStickerCurl(depth: number, curlDepth: number): StickerCurlSample {
  if (!Number.isFinite(depth) || !Number.isFinite(curlDepth) || curlDepth <= 0 || depth <= 0) {
    return { angle: 0, offset: 0, depth: 0, flipped: false };
  }
  const radius = curlDepth / Math.PI;
  const angle = Math.min(depth / radius, Math.PI);
  const offset = depth <= curlDepth ? depth - radius * Math.sin(angle) : 2 * depth - curlDepth;
  const lift = depth <= curlDepth ? radius * (1 - Math.cos(angle)) : 2 * radius;
  return { angle, offset, depth: lift, flipped: angle >= Math.PI / 2 };
}

export function sampleStickerPeelFront(progress: number, silhouette: StickerPeelSilhouette, curlDepth: number): number {
  const start = Math.max(0, silhouette.minDistance);
  const span = Math.max(1, silhouette.maxDistance - start);
  const eased = clamp01(progress) ** 2;
  return start + eased * (span + Math.max(0, curlDepth) * 1.6);
}

export function projectStickerDistance(sourceDistance: number, cssScale: number): number {
  return Math.max(0, sourceDistance) * Math.max(0, cssScale) / Math.SQRT2;
}

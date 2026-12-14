export type SpriteAlphaMask = {
  width: number;
  height: number;
  alpha: Uint8Array | Uint8ClampedArray;
};

export type CroppedInterestSprite = SpriteAlphaMask & {
  canvas: HTMLCanvasElement;
};

export type NormalizedAlphaRange = { left: number; right: number };

export function cropInterestSprite(
  image: HTMLImageElement,
  threshold = 10,
  padding = 2,
): CroppedInterestSprite | null {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!width || !height) return null;

  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const sourceContext = source.getContext("2d", { willReadFrequently: true });
  if (!sourceContext) return null;
  sourceContext.drawImage(image, 0, 0);
  const sourceAlpha = sourceContext.getImageData(0, 0, width, height).data;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (sourceAlpha[(y * width + x) * 4 + 3] < threshold) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return null;

  left = Math.max(0, left - padding);
  top = Math.max(0, top - padding);
  right = Math.min(width - 1, right + padding);
  bottom = Math.min(height - 1, bottom + padding);
  const cropWidth = right - left + 1;
  const cropHeight = bottom - top + 1;
  const canvas = document.createElement("canvas");
  canvas.width = cropWidth;
  canvas.height = cropHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  const croppedAlpha = context.getImageData(0, 0, cropWidth, cropHeight).data;
  const alpha = new Uint8ClampedArray(cropWidth * cropHeight);
  for (let index = 0; index < alpha.length; index += 1) alpha[index] = croppedAlpha[index * 4 + 3];
  return { canvas, width: cropWidth, height: cropHeight, alpha };
}

export function alphaRangeAtRow(
  mask: SpriteAlphaMask,
  normalizedY: number,
  threshold = 24,
  rowRadius = 2,
): NormalizedAlphaRange | null {
  const { width, height, alpha } = mask;
  if (width <= 0 || height <= 0 || alpha.length !== width * height) return null;
  const center = Math.max(0, Math.min(height - 1, Math.round(normalizedY * (height - 1))));
  let left = width;
  let right = -1;
  for (let y = Math.max(0, center - rowRadius); y <= Math.min(height - 1, center + rowRadius); y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (alpha[y * width + x] < threshold) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  if (right < left) return null;
  return { left: left / width, right: (right + 1) / width };
}

export function hitSpriteAlpha(mask: SpriteAlphaMask, u: number, v: number, threshold = 18): boolean {
  if (mask.width <= 0 || mask.height <= 0 || mask.alpha.length !== mask.width * mask.height) return false;
  if (!Number.isFinite(u) || !Number.isFinite(v) || u < 0 || u > 1 || v < 0 || v > 1) return false;
  const x = Math.min(mask.width - 1, Math.floor(u * mask.width));
  const y = Math.min(mask.height - 1, Math.floor((1 - v) * mask.height));
  return mask.alpha[y * mask.width + x] >= threshold;
}

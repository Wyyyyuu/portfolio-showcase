import { HERO_PRIMARY_TEXTURES, HERO_TEXTURE_PACK, type HeroTexture } from "@/motion/hero-assets";

export class SceneAssetError extends Error {}

export async function loadImage(
  src: string,
  signal: AbortSignal,
  priority: "high" | "low",
): Promise<HTMLImageElement> {
  // A transient network/decode failure should not permanently disable the hero.
  try {
    return await loadImageOnce(src, signal, priority);
  } catch {
    return loadImageOnce(src, signal, priority);
  }
}

function loadImageOnce(
  src: string,
  signal: AbortSignal,
  priority: "high" | "low",
): Promise<HTMLImageElement> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = priority;
    let settled = false;
    const abort = () => finish(new SceneAssetError(`Canceled loading ${src}`));
    const timeout = window.setTimeout(
      () => finish(new SceneAssetError(`Timed out loading ${src}`)),
      priority === "high" ? 60000 : 20000,
    );
    const finish = (error?: SceneAssetError) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      image.onload = null;
      image.onerror = null;
      if (error) {
        image.removeAttribute("src");
        reject(error);
      } else if (!image.complete || !image.naturalWidth || !image.naturalHeight)
        reject(new SceneAssetError(`Invalid image ${src}`));
      else resolve(image);
    };
    signal.addEventListener("abort", abort, { once: true });
    image.onload = () => {
      if (typeof image.decode === "function") {
        void image.decode().then(
          () => finish(),
          () => finish(new SceneAssetError(`Unable to decode ${src}`)),
        );
      } else finish();
    };
    image.onerror = () => finish(new SceneAssetError(`Unable to load ${src}`));
    image.src = src;
  });
}

async function loadHeroTexture({ src, fallback }: HeroTexture, signal: AbortSignal) {
  try {
    return await loadImage(src, signal, "high");
  } catch (error) {
    if (!fallback || signal.aborted) throw error;
    return loadImage(fallback, signal, "high");
  }
}

export async function readHeroTexturePack(signal: AbortSignal) {
  signal.throwIfAborted();
  const request = new AbortController();
  const abort = () => request.abort();
  signal.addEventListener("abort", abort, { once: true });
  const timeout = window.setTimeout(abort, 8000);
  try {
    const response = await fetch(HERO_TEXTURE_PACK, { signal: request.signal });
    if (!response.ok) return null;
    const data = await response.arrayBuffer();
    const headerLength = new DataView(data).getUint32(0, true);
    if (headerLength > 4096 || headerLength > data.byteLength - 4) return null;
    const entries: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, headerLength)));
    if (!Array.isArray(entries) || entries.length !== HERO_PRIMARY_TEXTURES.length) return null;
    const images = new Map<string, Blob>();
    let offset = headerLength + 4;
    for (const { src } of HERO_PRIMARY_TEXTURES) {
      const record = entries[images.size];
      if (!Array.isArray(record) || record[0] !== src) return null;
      const length = record[1];
      if (!Number.isSafeInteger(length) || length <= 0 || offset + length > data.byteLength) return null;
      const type = src.endsWith(".avif") ? "image/avif" : "image/webp";
      images.set(src, new Blob([new Uint8Array(data, offset, length)], { type }));
      offset += length;
    }
    return offset === data.byteLength ? images : null;
  } catch {
    signal.throwIfAborted();
    return null;
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
  }
}

export async function loadPackedHeroTexture(
  texture: HeroTexture,
  pack: Map<string, Blob> | null,
  signal: AbortSignal,
) {
  const bytes = pack?.get(texture.src);
  if (!bytes) return loadHeroTexture(texture, signal);
  const url = URL.createObjectURL(bytes);
  try {
    const image = await loadImageOnce(url, signal, "high");
    if (bytes.type === "image/avif") image.dataset.heroCropped = "true";
    return image;
  } catch {
    signal.throwIfAborted();
    return loadImage(texture.fallback ?? texture.src, signal, "high");
  } finally {
    URL.revokeObjectURL(url);
  }
}

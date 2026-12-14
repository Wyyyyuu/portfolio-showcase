export const HERO_TEXTURES = {
  portrait: { src: "/images/hero-portrait-v1.avif", fallback: "/images/hero-portrait-v1.webp" },
  outline: { src: "/images/hero-outline-v1.webp" },
  paper: { src: "/textures/cellulose-curl-web-v3.webp" },
} as const;

export type HeroTexture = { src: string; fallback?: string };

// Measured from hero-outline-v1.webp using the same alpha thresholds as the hero.
export const HERO_OUTLINE = {
  silhouette: { originX: 420 / 1230, originY: 159 / 1278, minDistance: 579, maxDistance: 1996 },
  foreheadRange: { left: 190 / 1230, right: 1033 / 1230 },
  tearSides: { left: 187 / 1230, right: 1038 / 1230 },
} as const;

export const HERO_INTEREST_KEYS = ["music", "photography", "portfolio", "coding"] as const;
export type InterestKey = typeof HERO_INTEREST_KEYS[number];

export const HERO_INTEREST_TEXTURES = {
  music: { src: "/images/interests/microphone-render-v1-hero-v1.avif", fallback: "/images/interests/microphone-render-v1-web-v2.webp" },
  photography: { src: "/images/interests/film-camera-front-v2-hero-v1.avif", fallback: "/images/interests/film-camera-front-v2-web-v2.webp" },
  portfolio: { src: "/images/interests/portfolio-console-v4-hero-v1.avif", fallback: "/images/interests/portfolio-console-v4-web-v2.webp" },
  coding: { src: "/images/interests/codex-icon-v1-hero-v1.avif", fallback: "/images/interests/codex-icon-v1-web-v2.webp" },
} as const satisfies Record<InterestKey, HeroTexture>;

export const HERO_FILLER_TEXTURES = [
  { src: "/images/interests/brain-pink-jade-v1-hero-v1.avif", fallback: "/images/interests/brain-pink-jade-v1-web-v2.webp" },
  { src: "/images/interests/brain-white-jade-v1-hero-v1.avif", fallback: "/images/interests/brain-white-jade-v1-web-v2.webp" },
] as const;

export const HERO_TEXTURE_PACK = "/images/hero-textures-v1.bin";
export const HERO_PRIMARY_TEXTURES = [
  ...Object.values(HERO_TEXTURES),
  ...HERO_INTEREST_KEYS.map((key) => HERO_INTEREST_TEXTURES[key]),
  ...HERO_FILLER_TEXTURES,
];

"use client";
import { flapFragment, flapVertex, portraitFragment, portraitVertex } from "./shaders";
import { loadImage, loadPackedHeroTexture, readHeroTexturePack, SceneAssetError } from "./texture-loader";
import { LocaleText } from "@/components/site/LocaleProvider";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { setTearEdgeProfile, TEAR_EDGE_AMPLITUDE } from "@/motion/tear-edge";
import { heroPaperEdge } from "@/motion/hero-paper-edge";
import { clamp01, sampleJourneyProgress, segmentProgress, type JourneyProgress, type ScrollDirection } from "@/motion/progress";
import {
  HEAD_TEAR_SLOPE,
  sampleHeadTearEdge,
  sampleHeadTearStage,
  sampleHeadPeelPose,
  sampleHeroIntro,
  sampleHeadTearFront,
} from "@/motion/hero-intro";
import { selectGaze, type FaceRect, type GazeState } from "@/motion/gaze";
import { activeGazePointer, clearGazeActivity, GAZE_IDLE_DELAY_MS, recordGazeMovement, type GazeActivity } from "@/motion/gaze-idle";
import { projectStickerDistance, sampleStickerPeelFront, type StickerPeelSilhouette } from "@/motion/sticker-peel";
import { HERO_INTEREST_MOTION_INDICES, HERO_INTEREST_RESUME_DELAY_MS, sampleHeroInterestMotion } from "@/motion/hero-interest-motion";
import { HERO_FILLER_TEXTURES, HERO_INTEREST_KEYS, HERO_INTEREST_TEXTURES, HERO_OUTLINE, HERO_PRIMARY_TEXTURES, HERO_TEXTURES, type HeroTexture, type InterestKey } from "@/motion/hero-assets";
import { composeCanonicalPortrait } from "./portrait-texture";
import gazeManifest from "@/public/images/gaze/manifest.json";
import { cropInterestSprite, hitSpriteAlpha, type NormalizedAlphaRange, type SpriteAlphaMask } from "./interest-sprites";
import { HERO_RENDER_ORDER, setInterestSpriteRenderOrder } from "./hero-render-order";
import { HERO_HOTSPOT_FOCUS_MIN_WIDTH, HERO_HOTSPOT_TEAR_SAMPLE_COUNT, resolveHeroHotspotFocusRect } from "@/motion/hero-hotspot-focus";
import type { CanvasHeroProp, createCanvasHeroScene } from "./CanvasHeroScene";

export interface SceneCanvasHandle {
  setProgress(progress: JourneyProgress): void;
  setHeroIntro(progress: number): void;
}
type Props = {
  selectedInterest: InterestKey | null;
  hoveredInterest: InterestKey | null;
  reducedMotion: boolean;
  onHeroInterestHover: (key: InterestKey | null) => void;
  onHeroInterestSelect: (key: InterestKey) => void;
  onResourceProgress: (progress: number) => void;
  onStatusChange: (status: SceneStatus) => void;
  attempt: number;
};
export type SceneStatus = "loading" | "ready" | "asset-error" | "render-error";
type EyeEntry = { file: string; width: number; height: number; kind: "base" | "eye-patch" };
type GazeManifest = {
  source?: { src?: string; width?: number; height?: number };
  eyeRegion?: {
    x?: number; y?: number; width?: number; height?: number;
    gazeOriginNormalized?: { x: number; y: number };
    noseCenterNormalized?: { x: number; y: number };
    noseRadiusNormalized?: { x: number; y: number };
    bridgeRadiusNormalized?: { x: number; y: number };
    lowerDirectionZoneNormalized?: { x: number; y: number };
  };
  states?: Partial<Record<GazeState, EyeEntry>>;
};
type LiveScene = {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera;
  portrait: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  flap: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  propClip: THREE.Plane;
  heroGroups: THREE.Group[];
  fillerGroups: THREE.Group[];
  sprites: InterestSprite[]; spriteTextures: THREE.Texture[]; foreheadRange: NormalizedAlphaRange;
  fillerTextures: THREE.Texture[];
  portraitElement: HTMLImageElement | null;
  portraitCssSize: THREE.Vector2;
  paperProgress: { value: number }; paperDirection: { value: number };
  transitionMode: { value: number }; headProgress: { value: number };
  gazePatch: { value: THREE.Texture }; gazeEnabled: { value: number };
  peelProgress: { value: number }; surpriseProgress: { value: number };
  introOpacity: { value: number };
  peelStart: { value: number }; peelSpan: { value: number }; peelCurlDepth: { value: number }; peelFront: { value: number };
  drawingSize: THREE.Vector2; viewport: THREE.Vector2;
  gazeTextures: Map<GazeState, THREE.Texture>; baseTexture: THREE.Texture; surprisedTexture: THREE.Texture;
  paperTexture: THREE.Texture; outlineTexture: THREE.Texture; edgeTexture: THREE.DataTexture; silhouette: StickerPeelSilhouette;
};

const SOURCE_WIDTH = 1230;
const SOURCE_HEIGHT = 1278;
const PAPER_BORDER_DESKTOP_PX = 16;
const PAPER_BORDER_MOBILE_PX = 8;
const FALLBACK_CALIBRATION = {
  gazeOrigin: { x: 636 / SOURCE_WIDTH, y: 737 / SOURCE_HEIGHT },
  noseCenter: { x: 636.5 / SOURCE_WIDTH, y: 850 / SOURCE_HEIGHT },
  noseRadius: { x: 60 / SOURCE_WIDTH, y: 105 / SOURCE_HEIGHT },
  bridgeRadius: { x: 78 / SOURCE_WIDTH, y: 55 / SOURCE_HEIGHT },
  lowerDirectionZone: { x: 96 / SOURCE_WIDTH, y: 38 / SOURCE_HEIGHT },
  neutralRadius: 0.012, directionHysteresisDegrees: 6, noseExitScale: 1.25,
};
const GAZE_KEYS: GazeState[] = [
  "neutral", "left", "right", "up", "down", "up-left", "up-right", "down-left", "down-right", "cross",
];

type InterestSprite = {
  image: HTMLImageElement | HTMLCanvasElement;
  width: number;
  height: number;
  mask: SpriteAlphaMask | null;
};

function prepareInterestSprite(image: HTMLImageElement): InterestSprite {
  // The AVIFs have already been cropped, so defer reading their alpha until a pointer hit.
  if (image.dataset.heroCropped === "true" || image.src.endsWith(".avif")) {
    return { image, width: image.naturalWidth, height: image.naturalHeight, mask: null };
  }
  const cropped = cropInterestSprite(image);
  if (!cropped) throw new SceneAssetError("Interest image alpha bounds could not be read");
  return { image: cropped.canvas, width: cropped.width, height: cropped.height, mask: cropped };
}

function readInterestMask({ image, width, height }: InterestSprite): SpriteAlphaMask | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0);
  const rgba = context.getImageData(0, 0, width, height).data;
  const alpha = new Uint8Array(width * height);
  for (let index = 0; index < alpha.length; index++) alpha[index] = rgba[index * 4 + 3];
  return { alpha, width, height };
}

function makeTexture(image: HTMLImageElement | HTMLCanvasElement): THREE.Texture {
  const texture = image instanceof HTMLCanvasElement ? new THREE.CanvasTexture(image) : new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function makeEdgeTexture(profile: typeof heroPaperEdge): THREE.DataTexture {
  const bytes = new Uint8Array(profile.shape.length * 2);
  profile.shape.forEach((value, index) => {
    bytes[index * 2] = Math.round((value * 0.5 + 0.5) * 255);
    bytes[index * 2 + 1] = Math.round(profile.edgeV[index] * 255);
  });
  const texture = new THREE.DataTexture(bytes, 1, profile.shape.length, THREE.RGFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}
function parseManifest(value: unknown): GazeManifest | null {
  if (!value || typeof value !== "object") return null;
  const result = value as GazeManifest;
  return result.eyeRegion && result.states ? result : null;
}
function gazeCalibration(manifest: GazeManifest | null) {
  const eye = manifest?.eyeRegion;
  const origin = eye?.gazeOriginNormalized;
  const nose = eye?.noseCenterNormalized;
  const radius = eye?.noseRadiusNormalized;
  const bridge = eye?.bridgeRadiusNormalized;
  const lower = eye?.lowerDirectionZoneNormalized;
  return {
    gazeOrigin: origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) ? origin : FALLBACK_CALIBRATION.gazeOrigin,
    noseCenter: nose && Number.isFinite(nose.x) && Number.isFinite(nose.y) ? nose : FALLBACK_CALIBRATION.noseCenter,
    noseRadius: radius && Number.isFinite(radius.x) && Number.isFinite(radius.y) && radius.x > 0 && radius.y > 0 ? radius : FALLBACK_CALIBRATION.noseRadius,
    bridgeRadius: bridge && Number.isFinite(bridge.x) && Number.isFinite(bridge.y) && bridge.x > 0 && bridge.y > 0 ? bridge : FALLBACK_CALIBRATION.bridgeRadius,
    lowerDirectionZone: lower && Number.isFinite(lower.x) && Number.isFinite(lower.y) && lower.x > 0 && lower.y > 0 ? lower : FALLBACK_CALIBRATION.lowerDirectionZone,
    neutralRadius: 0.012, directionHysteresisDegrees: 6, noseExitScale: 1.25,
  };
}
function makeInterestSprite(sprite: InterestSprite, texture: THREE.Texture, renderOrder: number, propClip: THREE.Plane): THREE.Group {
  const group = new THREE.Group();
  const aspect = sprite.width / Math.max(sprite.height, 1);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.012,
    clippingPlanes: [propClip],
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const image = new THREE.Mesh(new THREE.PlaneGeometry(aspect, 1), material);
  setInterestSpriteRenderOrder(group, image, renderOrder);
  image.frustumCulled = false;
  group.add(image);
  return group;
}
type HeroBounds = { width: number; height: number };
type InterestLift = { state: { interactionLiftPx?: number }; from: number; to: number; started: number; duration: number };
function cacheHeroBounds(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(group);
  const size = bounds.getSize(new THREE.Vector3());
  (group.userData as { heroBounds?: HeroBounds }).heroBounds = { width: size.x, height: size.y };
}
function setHeroPose(
  groups: THREE.Group[],
  width: number,
  viewportHeight: number,
  canvasHeight: number,
  portraitRect: DOMRect | undefined,
  foreheadRange: NormalizedAlphaRange,
  canvasRect: DOMRect,
  fillerGroups: THREE.Group[] = [],
) {
  const smallViewport = width <= 700;
  const imageRect = portraitRect;
  const imageLeft = imageRect?.left ?? canvasRect.left + width * 0.14;
  const imageWidth = imageRect?.width ?? width * 0.72;
  const cutEdge = sampleHeadTearEdge(0.5, imageWidth, imageRect?.height ?? viewportHeight, 1);
  const tearY = imageRect
    ? imageRect.top + (1 - cutEdge) * imageRect.height
    : canvasRect.top + (1 - cutEdge) * viewportHeight;
  const rangeLeft = imageLeft + imageWidth * foreheadRange.left;
  const rangeRight = imageLeft + imageWidth * foreheadRange.right;
  const openingWidth = Math.max(1, rangeRight - rangeLeft);
  const openingInset = openingWidth * 0.018;
  const openingLeft = rangeLeft + openingInset;
  const openingRight = rangeRight - openingInset;
  const centerFractions = smallViewport ? [0.29, 0.46, 0.64, 0.84] : [0.29, 0.46, 0.64, 0.85];
  const widthFractions = smallViewport ? [0.17, 0.245, 0.33, 0.18] : [0.17, 0.26, 0.35, 0.18];
  const buriedFractions = smallViewport ? [0.22, 0.22, 0.20, 0.20] : [0.22, 0.20, 0.20, 0.20];
  const verticalLiftFractions = smallViewport ? [-0.015, 0.035, 0.005, 0.015] : [-0.025, 0.04, 0.005, 0.02];
  const zRotation = [0.34, 0.00, -0.20, 0.12];
  const depths = [-44, -40, -36, -30];
  const desktopHorizontalMarginFractions = [0.02, 0.06, 0.01, 0.06];
  groups.forEach((group, index) => {
    const base = (group.userData as { heroBounds?: HeroBounds }).heroBounds;
    const baseWidth = base?.width ?? 1;
    const baseHeight = Math.max(1, base?.height ?? 1);
    const aspect = baseWidth / Math.max(1, baseHeight);
    const rotation = zRotation[index];
    const horizontalMargin = openingWidth * (smallViewport ? (index === 0 ? 0.03 : 0.06) : (desktopHorizontalMarginFractions[index] ?? 0.06));
    const availableWidth = Math.max(1, openingRight - openingLeft - horizontalMargin * 2);
    const rotatedWidthPerHeight = aspect * Math.abs(Math.cos(rotation)) + Math.abs(Math.sin(rotation));
    const requestedWidth = openingWidth * widthFractions[index];
    const targetHeight = Math.min(requestedWidth / Math.max(aspect, 0.1), availableWidth / rotatedWidthPerHeight);
    const interactionLift = index < HERO_INTEREST_MOTION_INDICES.length
      ? Number((group.userData as { interactionLiftPx?: number }).interactionLiftPx ?? 0)
      : 0;
    const hoveredHeight = targetHeight;
    const rotatedHalfWidth = hoveredHeight * rotatedWidthPerHeight / 2;
    const desiredX = rangeLeft + openingWidth * centerFractions[index];
    const centerX = THREE.MathUtils.clamp(desiredX, openingLeft + horizontalMargin + rotatedHalfWidth, openingRight - horizontalMargin - rotatedHalfWidth);
    const objectSourceX = THREE.MathUtils.clamp((centerX - imageLeft) / imageWidth, 0, 1);
    const objectCutEdge = sampleHeadTearEdge(objectSourceX, imageWidth, imageRect?.height ?? viewportHeight, 1);
    const objectTearY = imageRect
      ? imageRect.top + (1 - objectCutEdge) * imageRect.height
      : tearY;
    const rotatedHeightPerHeight = Math.abs(Math.cos(rotation)) + aspect * Math.abs(Math.sin(rotation));
    const rotatedHeight = hoveredHeight * rotatedHeightPerHeight;
    const centerY = objectTearY + rotatedHeight * buriedFractions[index] - rotatedHeight / 2 - openingWidth * verticalLiftFractions[index] - interactionLift;
    group.position.set(
      centerX - canvasRect.left - width / 2,
      canvasHeight / 2 - (centerY - canvasRect.top),
      depths[index],
    );
    group.rotation.set(0, 0, rotation);
    group.scale.setScalar(hoveredHeight);
    group.updateMatrixWorld(true);
  });
  const fillerCenters = [0.19, 0.81];
  fillerGroups.forEach((group, index) => {
    const base = (group.userData as { heroBounds?: HeroBounds }).heroBounds;
    const baseWidth = base?.width ?? 1;
    const baseHeight = Math.max(1, base?.height ?? 1);
    const aspect = baseWidth / baseHeight;
    const targetHeight = Math.min(openingWidth * 0.40 / Math.max(aspect, 0.1), openingWidth * 0.29);
    const rotation = index === 0 ? -0.06 : 0.05;
    const rotatedWidthPerHeight = aspect * Math.abs(Math.cos(rotation)) + Math.abs(Math.sin(rotation));
    const rotatedHalfWidth = targetHeight * rotatedWidthPerHeight / 2;
    const desiredX = rangeLeft + openingWidth * fillerCenters[index % fillerCenters.length];
    const centerX = THREE.MathUtils.clamp(desiredX, openingLeft + rotatedHalfWidth, openingRight - rotatedHalfWidth);
    const sourceX = THREE.MathUtils.clamp((centerX - imageLeft) / imageWidth, 0, 1);
    const fillerCutEdge = sampleHeadTearEdge(sourceX, imageWidth, imageRect?.height ?? viewportHeight, 1);
    const fillerTearY = imageRect
      ? imageRect.top + (1 - fillerCutEdge) * imageRect.height
      : tearY;
    const rotatedHeight = targetHeight * (Math.abs(Math.cos(rotation)) + aspect * Math.abs(Math.sin(rotation)));
    const centerY = fillerTearY + rotatedHeight * 0.24 - rotatedHeight / 2;
    group.position.set(
      centerX - canvasRect.left - width / 2,
      canvasHeight / 2 - (centerY - canvasRect.top),
      -54,
    );
    group.rotation.set(0, 0, rotation);
    group.scale.setScalar(targetHeight);
    group.updateMatrixWorld(true);
  });
}
function setPortraitGeometry(live: LiveScene, width: number, height: number, top: number, left: number) {
  const viewportWidth = live.viewport.x;
  const viewportHeight = live.viewport.y;
  const hostRect = live.renderer.domElement.getBoundingClientRect();
  const localLeft = left - hostRect.left;
  const localTop = top - hostRect.top;
  live.portrait.position.set(localLeft + width / 2 - viewportWidth / 2, viewportHeight / 2 - (localTop + height / 2), 0);
  live.portrait.scale.set(width, height, 1);
  // Keep the collage behind the same diagonal crease that removes the print.
  const slope = HEAD_TEAR_SLOPE * width / height;
  const front = live.portrait.position.x + (sampleHeadTearFront(live.headProgress.value) - 0.5) * width;
  const originY = live.portrait.position.y + height / 2;
  live.propClip.setComponents(-1, slope, 0, front - slope * originY).normalize();
  live.portraitCssSize.set(width, height);
  const outlineWidth = viewportWidth <= 700 ? PAPER_BORDER_MOBILE_PX : PAPER_BORDER_DESKTOP_PX;
  live.portrait.material.uniforms.uPortraitCssSize.value.copy(live.portraitCssSize);
  live.portrait.material.uniforms.uOutlineCssPx.value = outlineWidth;
  live.portrait.material.uniforms.uTearBandWidth.value = viewportWidth <= 700 ? PAPER_BORDER_MOBILE_PX : PAPER_BORDER_DESKTOP_PX;
  const scale = Math.min(width / SOURCE_WIDTH, height / SOURCE_HEIGHT);
  live.peelStart.value = projectStickerDistance(live.silhouette.minDistance, scale);
  live.peelSpan.value = Math.max(1, projectStickerDistance(live.silhouette.maxDistance, scale) - live.peelStart.value);
  live.peelCurlDepth.value = THREE.MathUtils.clamp(Math.max(width, height) * 0.12, 100, 190);
  live.peelFront.value = sampleStickerPeelFront(live.peelProgress.value, {
    ...live.silhouette,
    minDistance: live.peelStart.value,
    maxDistance: live.peelStart.value + live.peelSpan.value,
  }, live.peelCurlDepth.value);
  live.portrait.material.uniforms.uPeelSpan.value = live.peelSpan.value;
  live.portrait.material.uniforms.uPeelCurlDepth.value = live.peelCurlDepth.value;
  live.flap.position.set(live.portrait.position.x, live.portrait.position.y, 12);
  live.flap.scale.set(1, 1, 1);
  live.flap.material.uniforms.uHeadSize.value.set(width, height);
  const fold = sampleHeadPeelPose(live.headProgress.value, width, height);
  live.flap.material.uniforms.uHeadPeelPose.value.set(fold.radius, fold.shiftX, fold.shiftY, fold.opacity);
  live.flap.material.uniforms.uPortraitCssSize.value.copy(live.portraitCssSize);
  live.flap.material.uniforms.uOutlineCssPx.value = outlineWidth;
}

function positionHeroHotspots(live: LiveScene, visible: boolean) {
  if (!visible) {
    document.querySelectorAll<HTMLButtonElement>("[data-interest-hotspot]:not([hidden])")
      .forEach((button) => { button.hidden = true; });
    return;
  }
  live.scene.updateMatrixWorld(true);
  const hostRect = live.renderer.domElement.getBoundingClientRect();
  const layer = document.querySelector<HTMLElement>(".hero-hotspot-layer");
  const layerRect = layer?.getBoundingClientRect();
  HERO_INTEREST_KEYS.forEach((key, index) => {
    const button = document.querySelector<HTMLButtonElement>(`[data-interest-hotspot="${key}"]`);
    const group = live.heroGroups[index];
    if (!button || !group) return;
    button.hidden = false;
    const box = new THREE.Box3().setFromObject(group);
    const min = new THREE.Vector2(Infinity, Infinity);
    const max = new THREE.Vector2(-Infinity, -Infinity);
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const point = new THREE.Vector3(x, y, z).project(live.camera);
          const screenX = hostRect.left + (point.x + 1) * live.viewport.x * 0.5;
          const screenY = hostRect.top + (1 - point.y) * live.viewport.y * 0.5;
          min.x = Math.min(min.x, screenX);
          min.y = Math.min(min.y, screenY);
          max.x = Math.max(max.x, screenX);
          max.y = Math.max(max.y, screenY);
        }
      }
    }
    const layerLeft = layerRect?.left ?? 0;
    const layerTop = layerRect?.top ?? 0;
    const portraitRect = live.portraitElement?.getBoundingClientRect();
    const bounds = { left: min.x, top: min.y, right: max.x, bottom: max.y };
    const focusWidth = Math.max(max.x - min.x, HERO_HOTSPOT_FOCUS_MIN_WIDTH);
    const focusCenterX = (min.x + max.x) / 2;
    const sampleTearY = (left: number, right: number) => {
      if (!portraitRect || live.headProgress.value <= 0.001) return [];
      return Array.from({ length: HERO_HOTSPOT_TEAR_SAMPLE_COUNT }, (_, sampleIndex) => {
        const progress = sampleIndex / (HERO_HOTSPOT_TEAR_SAMPLE_COUNT - 1);
        const screenX = left + (right - left) * progress;
        const sourceX = THREE.MathUtils.clamp((screenX - portraitRect.left) / portraitRect.width, 0, 1);
        const cutEdge = sampleHeadTearEdge(sourceX, portraitRect.width, portraitRect.height, live.headProgress.value);
        return portraitRect.top + (1 - cutEdge) * portraitRect.height;
      });
    };
    const focusRect = resolveHeroHotspotFocusRect(
      bounds,
      sampleTearY(min.x, max.x),
      sampleTearY(focusCenterX - focusWidth / 2, focusCenterX + focusWidth / 2),
    );
    if (!focusRect) {
      button.hidden = true;
      return;
    }
    button.style.left = `${focusRect.left - layerLeft}px`;
    button.style.top = `${focusRect.top - layerTop}px`;
    button.style.width = `${focusRect.width}px`;
    button.style.height = `${focusRect.height}px`;
  });
}

const SceneCanvas = forwardRef<SceneCanvasHandle, Props>(function SceneCanvas(
  { selectedInterest, hoveredInterest, reducedMotion, onHeroInterestHover, onHeroInterestSelect, onResourceProgress, onStatusChange, attempt }, ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<LiveScene | null>(null);
  const progressRef = useRef<JourneyProgress | null>(null);
  const reducedRef = useRef(reducedMotion);
  const selectedInterestRef = useRef(selectedInterest);
  const hoveredInterestRef = useRef(hoveredInterest);
  const heroInterestHoverRef = useRef(onHeroInterestHover);
  const heroInterestSelectRef = useRef(onHeroInterestSelect);
  const applyRef = useRef<(progress: JourneyProgress) => void>(() => {});
  const resetGazeRef = useRef<() => void>(() => {});
  const resizeCanvasRef = useRef<() => void>(() => {});
  const heroIntroProgressRef = useRef(0);
  const dirtyRef = useRef(true);
  const [status, setStatus] = useState<SceneStatus>("loading");
  reducedRef.current = reducedMotion;
  selectedInterestRef.current = selectedInterest;
  hoveredInterestRef.current = hoveredInterest;
  heroInterestHoverRef.current = onHeroInterestHover;
  heroInterestSelectRef.current = onHeroInterestSelect;

  useImperativeHandle(ref, () => ({
    setProgress(progress) {
      progressRef.current = progress;
      applyRef.current(progress);
    },
    setHeroIntro(progress) {
      heroIntroProgressRef.current = clamp01(progress);
      if (progressRef.current) applyRef.current(progressRef.current);
    },
  }), []);

  useEffect(() => {
    let disposed = false;
    const imageRequests = new AbortController();
    let visible = !document.hidden;
    let offscreen = false;
    let gazeActivity: GazeActivity = clearGazeActivity();
    let gazeIdleTimer: number | null = null;
    let gaze: GazeState = "neutral";
    let calibration = gazeCalibration(null);
    let manifest: GazeManifest | null = null;
    let loadInteractivePortrait: (() => void) | undefined;
    let live: LiveScene | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let canvasScene: ReturnType<typeof createCanvasHeroScene> | null = null;
    let canvasPending = false;
    let canvasAssets: {
      portrait: HTMLImageElement; photo: HTMLImageElement; outline: HTMLImageElement; paper: HTMLImageElement;
      sprites: InterestSprite[]; fillers: InterestSprite[];
    } | null = null;
    let renderFrame = 0;
    let canvasIdleFrame = 0;
    let canvasIdleLifts: readonly number[] = [0, 0, 0];
    const interestLifts = new Map<number, InterestLift>();
    let staticDrawFrame = 0;
    let refreshingStaticPose = false;
    let drawIfNeeded = () => {};
    let contextLost = false;
    let idleCycleStartedAt = performance.now();
    let idleResumeAt = 0;
    let idleMotionBlocked = true;
    let activeMotionSignature: string | null = null;
    let previousKeyboardFocus = false;
    let lastIdleLiftsPx: readonly [number, number, number] = [0, 0, 0];
    const heroRaycaster = new THREE.Raycaster();
    const heroPointerNdc = new THREE.Vector2();
    let hoveredHeroObject: InterestKey | null = null;
    let hoverAnchorRect: { left: number; top: number; right: number; bottom: number } | null = null;
    const host = hostRef.current;
    if (!host) return;
    const panel = host.closest<HTMLElement>(".hero-panel");
    const isMenuOpen = () => Boolean(document.querySelector('#home-menu[data-open="true"]'));
    setStatus("loading");
    delete host.dataset.sceneError;
    const setRenderer = (mode: "webgl" | "canvas2d") => {
      host.dataset.sceneRenderer = mode;
      if (panel) panel.dataset.heroRenderer = mode;
    };
    const useCanvas = async () => {
      if (disposed || canvasScene || canvasPending) return;
      const assets = canvasAssets;
      if (!assets) {
        setStatus("render-error");
        return;
      }
      canvasPending = true;
      setStatus("loading");
      try {
        const { createCanvasHeroScene } = await import("./CanvasHeroScene");
        if (disposed || !contextLost) return;
        const makeGroup = ({ width, height }: InterestSprite) => {
          const group = new THREE.Group();
          group.userData.heroBounds = { width: width / height, height: 1 };
          return group;
        };
        const groups = assets.sprites.map(makeGroup);
        const fillers = assets.fillers.map(makeGroup);
        canvasScene = createCanvasHeroScene(host, assets.portrait, assets.photo, assets.outline, assets.paper,
          (frame, portrait, head) => {
            const makeProp = (group: THREE.Group, sprite: InterestSprite, key?: InterestKey): CanvasHeroProp => ({
              image: sprite.image,
              x: frame.width / 2 + group.position.x,
              y: frame.height / 2 - group.position.y,
              height: group.scale.y,
              width: group.scale.x * sprite.width / sprite.height,
              rotation: -group.rotation.z,
              key,
            });
            const lifts = sampleHeroInterestMotion({
              nowMs: performance.now(), cycleStartMs: 0, smallViewport: frame.width <= 700,
              reducedMotion: reducedRef.current, paused: true, visible: true, offscreen: false,
              heroActive: true, introComplete: head >= 0.999,
              selectedIndex: selectedInterestRef.current ? HERO_INTEREST_KEYS.indexOf(selectedInterestRef.current) : null,
              hoveredIndex: hoveredInterestRef.current ? HERO_INTEREST_KEYS.indexOf(hoveredInterestRef.current) : null,
            });
            groups.forEach((group, index) => { group.userData.interactionLiftPx = (lifts.activeLiftsPx[index] || canvasIdleLifts[index]) ?? 0; });
            setHeroPose(groups, frame.width, window.innerHeight, frame.height, portrait,
              HERO_OUTLINE.foreheadRange, frame, fillers);
            return [
              ...fillers.map((group, index) => makeProp(group, assets.fillers[index])),
              ...groups.map((group, index) => makeProp(group, assets.sprites[index], HERO_INTEREST_KEYS[index])),
            ];
          });
        canvasScene.render(progressRef.current ?? sampleJourneyProgress(0, window.innerWidth <= 700 ? "mobile" : "desktop"), heroIntroProgressRef.current);
        host.appendChild(canvasScene.canvas);
        if (renderer) renderer.domElement.style.display = "none";
        setRenderer("canvas2d");
        onResourceProgress(1);
        setStatus("ready");
        let previousHover: InterestKey | null = null;
        let wasIdle = false;
        const canvasTick = (now: number) => {
          if (disposed || !canvasScene) return;
          const progress = progressRef.current;
          const hover = hoveredInterestRef.current;
          if (previousHover && !hover) idleResumeAt = now + HERO_INTEREST_RESUME_DELAY_MS;
          previousHover = hover;
          if (!wasIdle) idleCycleStartedAt = now;
          const sample = sampleHeroInterestMotion({
            nowMs: now, cycleStartMs: Math.max(idleCycleStartedAt, idleResumeAt), smallViewport: window.innerWidth <= 700,
            reducedMotion: reducedRef.current, paused: isMenuOpen(), visible, offscreen,
            heroActive: progress?.activeScene === "hero" && progress.transition === 0,
            introComplete: heroIntroProgressRef.current >= 1,
            selectedIndex: selectedInterestRef.current ? HERO_INTEREST_KEYS.indexOf(selectedInterestRef.current) : null,
            hoveredIndex: hoveredInterestRef.current ? HERO_INTEREST_KEYS.indexOf(hoveredInterestRef.current) : null,
          });
          wasIdle = sample.idleEnabled;
          if (sample.idleLiftsPx.some((lift, index) => Math.abs(lift - canvasIdleLifts[index]) > (lift ? 0.1 : 0))) {
            canvasIdleLifts = sample.idleLiftsPx;
            if (progress && visible && !offscreen) canvasScene.render(progress, heroIntroProgressRef.current);
          }
          canvasIdleFrame = requestAnimationFrame(canvasTick);
        };
        cancelAnimationFrame(canvasIdleFrame);
        canvasIdleFrame = requestAnimationFrame(canvasTick);
      } catch (error) {
        if (disposed) return;
        canvasScene?.dispose();
        canvasScene = null;
        host.dataset.sceneError = error instanceof Error ? error.message : "canvas-2d-renderer-failed";
        setStatus("render-error");
      } finally {
        canvasPending = false;
      }
    };
    const dirty = () => {
      dirtyRef.current = true;
      if (!reducedRef.current || staticDrawFrame || refreshingStaticPose) return;
      staticDrawFrame = window.requestAnimationFrame(() => {
        staticDrawFrame = 0;
        if (disposed || !reducedRef.current) return;
        refreshingStaticPose = true;
        try {
          if (live && progressRef.current) applyRef.current(progressRef.current);
        } finally {
          refreshingStaticPose = false;
        }
        drawIfNeeded();
      });
    };
    const clearGazeTimer = () => {
      if (gazeIdleTimer !== null) window.clearTimeout(gazeIdleTimer);
      gazeIdleTimer = null;
    };

    const updateGaze = (pointerMoved = false) => {
      const previous = gaze;
      const pointer = activeGazePointer(gazeActivity, performance.now());
      const progress = progressRef.current;
      if (!live || reducedRef.current || heroIntroProgressRef.current < 1 || !pointer || progress?.transition !== 0 || progress.activeScene !== "hero") gaze = "neutral";
      else {
        // Layout/scroll/intro updates may move the face under a stationary cursor.
        // Only real pointer movement chooses a new direction; other updates may
        // expire or disable it, but must not produce a second glance.
        const image = live.portraitElement ?? document.querySelector<HTMLImageElement>("[data-scene-portrait]");
        if (!image) gaze = "neutral";
        else {
          const rect = image.getBoundingClientRect();
          const face: FaceRect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
          gaze = selectGaze(pointer, face, calibration, gaze, true, pointerMoved);
        }
      }
      if (!live) return;
      const texture = live.gazeTextures.get(gaze);
      if (previous === gaze && live.gazePatch.value === (texture ?? live.baseTexture)) return;
      live.gazePatch.value = texture ?? live.baseTexture;
      live.gazeEnabled.value = texture && gaze !== "neutral" ? 1 : 0;
      host.dataset.gaze = texture ? gaze : "neutral";
      dirty();
    };
    const updateProgress = (progress: JourneyProgress) => {
      progressRef.current = progress;
      const introProgress = heroIntroProgressRef.current;
      if (introProgress >= 1) loadInteractivePortrait?.();
      if (canvasScene) {
        canvasScene.render(progress, introProgress);
        return;
      }
      if (!live || contextLost) return;
      const intro = sampleHeroIntro(introProgress);
      live.paperProgress.value = progress.paperOne;
      live.paperDirection.value = 1;
      live.introOpacity.value = intro.face;
      live.portrait.material.uniforms.uUnroll.value = intro.unroll;
      live.headProgress.value = Math.max(progress.headTear, intro.headTear);
      host.dataset.headTearStage = sampleHeadTearStage(live.headProgress.value);
      live.peelProgress.value = progress.paperOne;
      live.surpriseProgress.value = progress.transition === 1 ? segmentProgress(progress.paperOne, 0, 0.08) : 0;
      live.peelFront.value = sampleStickerPeelFront(live.peelProgress.value, {
        ...live.silhouette,
        minDistance: live.peelStart.value,
        maxDistance: live.peelStart.value + live.peelSpan.value,
      }, live.peelCurlDepth.value);
      live.portrait.material.uniforms.uPeelProgress.value = live.peelProgress.value;
      live.portrait.material.uniforms.uSurpriseProgress.value = live.surpriseProgress.value;
      live.gazeEnabled.value = introProgress >= 1 && progress.transition === 0 && progress.activeScene === "hero" ? live.gazeEnabled.value : 0;
      live.portrait.material.uniforms.uMaskMode.value = 0;
      live.flap.material.uniforms.uMaskMode.value = 0;
      const transitionOne = progress.transition === 1;
      const sceneVisible = progress.activeScene === "hero" || transitionOne;
      live.portrait.visible = sceneVisible && intro.face > 0;
      live.flap.visible = live.portrait.visible && live.headProgress.value > 0.001 && live.headProgress.value < 0.999;
      const objectsVisible = live.portrait.visible && sampleHeadTearFront(live.headProgress.value) > 0;
      live.fillerGroups.forEach((group) => { group.visible = objectsVisible; });
      live.heroGroups.forEach((group) => { group.visible = objectsVisible; });
      const portraitRect = live.portraitElement?.getBoundingClientRect();
      const canvasRect = live.renderer.domElement.getBoundingClientRect();
      if (objectsVisible) setHeroPose(live.heroGroups, live.viewport.x, window.innerHeight, live.viewport.y, portraitRect, live.foreheadRange, canvasRect, live.fillerGroups);
      const hotspotsVisible = !contextLost && progress.activeScene === "hero" && !transitionOne && intro.unroll === 1 && live.headProgress.value >= 0.999;
      positionHeroHotspots(live, hotspotsVisible);
      if (portraitRect) {
        setPortraitGeometry(live, portraitRect.width, portraitRect.height, portraitRect.top, portraitRect.left);
        host.dataset.portraitRect = `${portraitRect.left.toFixed(1)},${portraitRect.top.toFixed(1)},${portraitRect.width.toFixed(1)},${portraitRect.height.toFixed(1)}`;
        updateGaze();
      }
      host.dataset.storyProgress = progress.localJourney.toFixed(4);
      host.dataset.paperProgress = progress.paperProgress.toFixed(4);
      host.dataset.activeScene = progress.activeScene;
      dirty();
    };
    applyRef.current = updateProgress;
    const setHeroHover = (key: InterestKey | null) => {
      if (key !== hoveredHeroObject || !hoverAnchorRect) {
        const rect = key ? document.querySelector<HTMLElement>(`[data-interest-hotspot="${key}"]`)?.getBoundingClientRect() : null;
        hoverAnchorRect = rect ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } : null;
      }
      if (hoveredHeroObject === key) return;
      if (hoveredHeroObject && !key) idleResumeAt = performance.now() + HERO_INTEREST_RESUME_DELAY_MS;
      hoveredHeroObject = key;
      heroInterestHoverRef.current(key);
    };
    const hitHeroInterest = (clientX: number, clientY: number, keepHover = false): InterestKey | null => {
      const current = live;
      const progress = progressRef.current;
      if (!current || !progress || contextLost) return null;
      if (progress.activeScene !== "hero" || progress.transition !== 0) return null;
      if (!HERO_INTEREST_KEYS.some((key) => {
        return !document.querySelector<HTMLButtonElement>(`[data-interest-hotspot="${key}"]`)?.hidden;
      })) return null;

      const canvasRect = current.renderer.domElement.getBoundingClientRect();
      if (clientX < canvasRect.left || clientX > canvasRect.right || clientY < canvasRect.top || clientY > canvasRect.bottom) return null;
      const portraitRect = current.portraitElement?.getBoundingClientRect();
      if (!portraitRect || current.headProgress.value <= 0.001) return null;
      const sourceX = THREE.MathUtils.clamp((clientX - portraitRect.left) / portraitRect.width, 0, 1);
      const tearEdge = sampleHeadTearEdge(sourceX, portraitRect.width, portraitRect.height, current.headProgress.value);
      const tearY = portraitRect.top + (1 - tearEdge) * portraitRect.height;
      if (clientY > tearY) return null;

      heroPointerNdc.set(
        ((clientX - canvasRect.left) / canvasRect.width) * 2 - 1,
        -((clientY - canvasRect.top) / canvasRect.height) * 2 + 1,
      );
      heroRaycaster.setFromCamera(heroPointerNdc, current.camera);
      current.scene.updateMatrixWorld(true);
      const groups = current.heroGroups.filter((group) => group.visible);
      const intersections = heroRaycaster.intersectObjects(groups, true);
      for (const intersection of intersections) {
        let root: THREE.Object3D | null = intersection.object;
        while (root && !current.heroGroups.includes(root as THREE.Group)) root = root.parent;
        const index = root ? current.heroGroups.indexOf(root as THREE.Group) : -1;
        const sprite = current.sprites[index];
        if (!sprite || !intersection.uv) continue;
        const mask = sprite.mask ??= readInterestMask(sprite);
        if (!mask || !hitSpriteAlpha(mask, intersection.uv.x, intersection.uv.y)) continue;
        return HERO_INTEREST_KEYS[index] ?? null;
      }
      // Keep an established hover across the small area vacated by the lift.
      // Fresh entry and clicks still use the sprite alpha, and other hits win.
      if (keepHover && hoveredHeroObject && hoveredHeroObject !== "coding" && hoverAnchorRect) {
        const hotspot = document.querySelector<HTMLElement>(`[data-interest-hotspot="${hoveredHeroObject}"]`);
        const rect = hotspot && !hotspot.hidden ? hotspot.getBoundingClientRect() : null;
        if (rect && clientX >= Math.min(rect.left, hoverAnchorRect.left) - 3
          && clientX <= Math.max(rect.right, hoverAnchorRect.right) + 3
          && clientY >= Math.min(rect.top, hoverAnchorRect.top) - 3
          && clientY <= Math.max(rect.bottom, hoverAnchorRect.bottom) + 3) return hoveredHeroObject;
      }
      return null;
    };
    const resetGaze = () => {
      clearGazeTimer();
      gazeActivity = clearGazeActivity();
      updateGaze();
      setHeroHover(null);
    };
    resetGazeRef.current = resetGaze;
    const expireGaze = () => {
      gazeIdleTimer = null;
      const remaining = gazeActivity.expiresAt - performance.now();
      // Browser timers may fire just before the fractional performance deadline.
      // Re-arm that final fraction instead of leaving the glance stuck until input.
      if (remaining > 0) gazeIdleTimer = window.setTimeout(expireGaze, Math.ceil(remaining));
      else updateGaze();
    };
    const onPointerMove = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.pointerType === "touch" || target?.closest(".site-header, .menu-overlay")) {
        resetGaze();
        return;
      }
      setHeroHover(hitHeroInterest(event.clientX, event.clientY, true));
      if (reducedRef.current) {
        clearGazeTimer();
        gazeActivity = clearGazeActivity();
        updateGaze();
        return;
      }
      const previousActivity = gazeActivity;
      gazeActivity = recordGazeMovement(gazeActivity, { x: event.clientX, y: event.clientY }, performance.now());
      if (gazeActivity !== previousActivity) {
        clearGazeTimer();
        gazeIdleTimer = window.setTimeout(expireGaze, GAZE_IDLE_DELAY_MS);
      }
      updateGaze(gazeActivity !== previousActivity);
    };
    const onHeroPointerClick = (event: MouseEvent) => {
      if (event.detail === 0 || event.button !== 0) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".site-header, .menu-overlay, a, button, [role='tab']")) return;
      const key = hitHeroInterest(event.clientX, event.clientY);
      if (!key) return;
      heroInterestSelectRef.current(key);
    };
    const onVisibility = () => {
      visible = !document.hidden;
      if (visible) dirty();
      else resetGaze();
    };
    const onPageHide = () => resetGaze();
    const onScroll = () => {
      hoverAnchorRect = null;
      updateGaze();
      const journeyProfile = window.innerWidth <= 700 ? "mobile" : "desktop";
      updateProgress(sampleJourneyProgress(window.scrollY / Math.max(window.innerHeight, 1), journeyProfile));
    };
    const onResize = () => {
      hoverAnchorRect = null;
      if (canvasScene && progressRef.current) {
        updateProgress(progressRef.current);
        return;
      }
      if (!live || !renderer) return;
      const hostRect = host.getBoundingClientRect();
      const width = Math.max(hostRect.width, 1);
      const height = Math.max(hostRect.height, 1);
      renderer.setSize(width, height, false);
      live.camera.left = -width / 2;
      live.camera.right = width / 2;
      live.camera.top = height / 2;
      live.camera.bottom = -height / 2;
      live.camera.updateProjectionMatrix();
      renderer.getDrawingBufferSize(live.drawingSize);
      live.viewport.set(width, height);
      const image = document.querySelector<HTMLImageElement>("[data-scene-portrait]");
      live.portraitElement = image;
      const rect = image?.getBoundingClientRect();
      setPortraitGeometry(live, rect?.width ?? Math.min(width * 0.72, 800), rect?.height ?? Math.min(height * 1.1, 1100), rect?.top ?? 0, rect?.left ?? width * 0.14);
      if (progressRef.current) updateProgress(progressRef.current);
      updateGaze();
      dirty();
    };
    const syncHeroInterestMotion = (nowMs = performance.now()) => {
      const current = live;
      const progress = progressRef.current;
      if (!current) return;
      const sceneActive = Boolean(progress && progress.activeScene === "hero" && progress.transition === 0);
      const menuOpen = isMenuOpen();
      const motionVisible = visible && !offscreen && sceneActive && !menuOpen && heroIntroProgressRef.current >= 1;
      const focusedElement = document.activeElement;
      const keyboardFocus = focusedElement instanceof HTMLElement
        && focusedElement.hasAttribute("data-interest-hotspot") && focusedElement.matches(":focus-visible");
      const selectedIndex = selectedInterestRef.current ? HERO_INTEREST_KEYS.indexOf(selectedInterestRef.current) : -1;
      const hoveredIndex = hoveredInterestRef.current ? HERO_INTEREST_KEYS.indexOf(hoveredInterestRef.current) : -1;
      const hasSupportedActive = (selectedIndex < HERO_INTEREST_MOTION_INDICES.length && selectedIndex >= 0)
        || (hoveredIndex < HERO_INTEREST_MOTION_INDICES.length && hoveredIndex >= 0);
      const motionPaused = !motionVisible || reducedRef.current || hasSupportedActive;
      if (motionPaused !== idleMotionBlocked) {
        idleMotionBlocked = motionPaused;
        idleCycleStartedAt = Math.max(nowMs, idleResumeAt);
        lastIdleLiftsPx = [0, 0, 0];
      }
      const sample = sampleHeroInterestMotion({
        nowMs,
        cycleStartMs: idleCycleStartedAt,
        smallViewport: current.viewport.x <= 700,
        reducedMotion: reducedRef.current,
        paused: hasSupportedActive || !motionVisible,
        visible,
        offscreen,
        heroActive: sceneActive,
        introComplete: heroIntroProgressRef.current >= 1,
        selectedIndex: motionVisible ? selectedIndex : null,
        hoveredIndex: motionVisible ? hoveredIndex : null,
      });
      const activeSignature = `${current.viewport.x <= 700 ? "m" : "d"}:${sample.activeLiftsPx.join(",")}:${reducedRef.current ? "r" : "a"}:${motionVisible}:${keyboardFocus}`;
      let liftChanged = false;
      if (activeSignature !== activeMotionSignature) {
        activeMotionSignature = activeSignature;
        HERO_INTEREST_MOTION_INDICES.forEach((index) => {
          const state = current.heroGroups[index]?.userData as { interactionLiftPx?: number } | undefined;
          if (!state) return;
          const target = motionVisible ? sample.activeLiftsPx[index] : 0;
          const currentLift = Number(state.interactionLiftPx ?? 0);
          interestLifts.delete(index);
          if (reducedRef.current || !motionVisible || keyboardFocus || previousKeyboardFocus || Math.abs(currentLift - target) < 0.01) {
            state.interactionLiftPx = target;
            if (Math.abs(currentLift - target) >= 0.01) liftChanged = true;
            return;
          }
          interestLifts.set(index, { state, from: currentLift, to: target, started: nowMs, duration: target > currentLift ? 220 : 280 });
        });
      }
      for (const [index, lift] of interestLifts) {
        const amount = clamp01((nowMs - lift.started) / lift.duration);
        lift.state.interactionLiftPx = lift.from + (lift.to - lift.from) * (1 - (1 - amount) ** 3);
        if (amount === 1) interestLifts.delete(index);
        liftChanged = true;
      }
      const shouldApplyIdle = sample.idleEnabled && motionVisible && !hasSupportedActive && !reducedRef.current;
      if (shouldApplyIdle) {
        if (sample.idleLiftsPx.some((lift, index) => lift !== lastIdleLiftsPx[index]
          && (lift === 0 || Math.abs(lift - lastIdleLiftsPx[index]) > 0.05))) {
          current.heroGroups.forEach((group, index) => {
            if (index >= HERO_INTEREST_MOTION_INDICES.length) return;
            const state = group.userData as { interactionLiftPx?: number };
            state.interactionLiftPx = sample.idleLiftsPx[index];
          });
          lastIdleLiftsPx = sample.idleLiftsPx;
          liftChanged = true;
        }
      } else {
        lastIdleLiftsPx = [0, 0, 0];
      }
      if (liftChanged && progress) applyRef.current(progress);
      previousKeyboardFocus = keyboardFocus;
    };
    resizeCanvasRef.current = onResize;
    drawIfNeeded = () => {
      if (disposed || contextLost || !visible || offscreen || !live || !renderer || !dirtyRef.current) return;
      dirtyRef.current = false;
      try {
        renderer.render(live.scene, live.camera);
      } catch (error) {
        contextLost = true;
        host.dataset.sceneError = error instanceof Error ? error.message : "webgl-render-failed";
        void useCanvas();
      }
    };
    const load = async () => {
      const portraitElement = document.querySelector<HTMLImageElement>("[data-scene-portrait]");
      manifest = parseManifest(gazeManifest);
      calibration = gazeCalibration(manifest);
      const eyeImage = (key: GazeState) => {
        const entry = manifest?.states?.[key];
        return entry?.kind === "eye-patch" ? entry.file : null;
      };
      let completedResources = 0;
      const pack = await readHeroTexturePack(imageRequests.signal);
      const totalResources = HERO_PRIMARY_TEXTURES.length;
      const track = (texture: HeroTexture) => loadPackedHeroTexture(texture, pack, imageRequests.signal).then((image) => {
        completedResources += 1;
        if (!disposed) onResourceProgress(Math.min(completedResources / totalResources, 0.98));
        return image;
      });
      const [portraitImage, outlineImage, spriteImages, fillerImages, cellulose] = await Promise.all([
        track(HERO_TEXTURES.portrait),
        track(HERO_TEXTURES.outline),
        Promise.all(HERO_INTEREST_KEYS.map((key) => track(HERO_INTEREST_TEXTURES[key]))),
        Promise.all(HERO_FILLER_TEXTURES.map(track)),
        track(HERO_TEXTURES.paper),
      ]);
      if (disposed) return;
      if (outlineImage.naturalWidth !== SOURCE_WIDTH || outlineImage.naturalHeight !== SOURCE_HEIGHT) {
        throw new SceneAssetError("Unexpected portrait outline size");
      }
      const spriteBitmaps = spriteImages.map(prepareInterestSprite);
      const fillerBitmaps = fillerImages.map(prepareInterestSprite);
      if (!portraitElement) throw new Error("Missing hero portrait anchor");
      canvasAssets = {
        portrait: portraitElement, photo: portraitImage, outline: outlineImage, paper: cellulose,
        sprites: spriteBitmaps, fillers: fillerBitmaps,
      };
      const baseTexture = makeTexture(portraitImage);
      const paperTexture = makeTexture(cellulose);
      paperTexture.wrapS = paperTexture.wrapT = THREE.RepeatWrapping;
      const outlineTexture = makeTexture(outlineImage);
      const spriteTextures = spriteBitmaps.map((sprite) => makeTexture(sprite.image));
      const fillerTextures = fillerBitmaps.map((sprite) => makeTexture(sprite.image));
      const { silhouette, foreheadRange, tearSides } = HERO_OUTLINE;
      setTearEdgeProfile(heroPaperEdge.shape);
      const headSideBounds = { value: new THREE.Vector2(tearSides.left, tearSides.right) };
      const edgeTexture = makeEdgeTexture(heroPaperEdge);
      const gazeTextures = new Map<GazeState, THREE.Texture>([["neutral", baseTexture]]);
      const hostRect = host.getBoundingClientRect();
      const width = Math.max(hostRect.width, 1);
      const height = Math.max(hostRect.height, 1);
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance", premultipliedAlpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.localClippingEnabled = true;
      renderer.setClearColor(0, 0);
      renderer.debug.onShaderError = (gl, program, vertexShader, fragmentShader) => {
        contextLost = true;
        host.dataset.sceneError = "webgl-shader-error";
        void useCanvas();
        console.error("Canvas shader failed", gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertexShader), gl.getShaderInfoLog(fragmentShader));
      };
      renderer.domElement.className = "scene-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      host.appendChild(renderer.domElement);
      const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 3000);
      camera.position.z = 1000;
      const scene = new THREE.Scene();
      const drawingSize = new THREE.Vector2();
      renderer.getDrawingBufferSize(drawingSize);
      const viewport = new THREE.Vector2(width, height);
      const portraitRect = portraitElement?.getBoundingClientRect();
      const portraitWidth = portraitRect?.width ?? Math.min(width * 0.72, 800);
      const portraitHeight = portraitRect?.height ?? Math.min(height * 1.1, 1100);
      const portraitCssSize = new THREE.Vector2(portraitWidth, portraitHeight);
      const eye = manifest?.eyeRegion;
      const srcWidth = manifest?.source?.width ?? SOURCE_WIDTH;
      const srcHeight = manifest?.source?.height ?? SOURCE_HEIGHT;
      const eyeX = eye?.x ?? 396;
      const eyeY = eye?.y ?? 704;
      const eyeWidth = eye?.width ?? 478;
      const eyeHeight = eye?.height ?? 62;
      const eyeOrigin = new THREE.Vector2(eyeX / srcWidth, 1 - (eyeY + eyeHeight) / srcHeight);
      const eyeSize = new THREE.Vector2(eyeWidth / srcWidth, eyeHeight / srcHeight);
      const paperProgress = { value: 0 };
      const paperDirection = { value: 1 };
      const transitionMode = { value: 0 };
      const headProgress = { value: 0 };
      const peelProgress = { value: 0 };
      const surpriseProgress = { value: 0 };
      const introOpacity = { value: 0 };
      const peelStart = { value: 0 };
      const peelSpan = { value: 1 };
      const peelCurlDepth = { value: 120 };
      const peelFront = { value: 0 };
      const gazePatch = { value: baseTexture as THREE.Texture };
      const gazeEnabled = { value: 0 };
      const profile = { value: edgeTexture as THREE.Texture };
      const commonPortrait = {
        uPortrait: { value: baseTexture }, uOutlineMask: { value: outlineTexture }, uSurprisedPortrait: { value: baseTexture }, uPaperTexture: { value: paperTexture }, uHeadSideBounds: headSideBounds,
        uEyePatch: gazePatch, uTearProfile: profile,
        uEyeOrigin: { value: eyeOrigin }, uEyeSize: { value: eyeSize }, uDrawingSize: { value: drawingSize },
        uPortraitCssSize: { value: portraitCssSize }, uOutlineCssPx: { value: width <= 700 ? PAPER_BORDER_MOBILE_PX : PAPER_BORDER_DESKTOP_PX }, uTearBandWidth: { value: width <= 700 ? PAPER_BORDER_MOBILE_PX : PAPER_BORDER_DESKTOP_PX },
        uGazeEnabled: gazeEnabled, uHeadProgress: headProgress, uPeelProgress: peelProgress,
        uIntroOpacity: introOpacity,
        uUnroll: { value: 0 },
        uSurpriseProgress: surpriseProgress, uPeelFront: peelFront, uPeelSpan: peelSpan, uPeelCurlDepth: peelCurlDepth,
        uPaperProgress: paperProgress,
        uPaperDirection: paperDirection, uMaskMode: transitionMode, uEdgeAmplitude: { value: TEAR_EDGE_AMPLITUDE },
      };
      const portraitMaterial = new THREE.ShaderMaterial({
        uniforms: commonPortrait, vertexShader: portraitVertex, fragmentShader: portraitFragment,
        transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      });
      const portrait = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 96, 96), portraitMaterial);
      portrait.renderOrder = HERO_RENDER_ORDER.portrait;
      scene.add(portrait);
      const flapMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uPortrait: { value: baseTexture }, uOutlineMask: { value: outlineTexture }, uPaperTexture: { value: paperTexture }, uTearProfile: profile, uDrawingSize: { value: drawingSize }, uHeadSideBounds: headSideBounds,
          uHeadSize: { value: new THREE.Vector2(portraitWidth, portraitHeight) }, uHeadPeelPose: { value: new THREE.Vector4(1, 0, 0, 1) },
          uPortraitCssSize: { value: portraitCssSize }, uOutlineCssPx: { value: width <= 700 ? PAPER_BORDER_MOBILE_PX : PAPER_BORDER_DESKTOP_PX },
          uHeadProgress: headProgress, uPaperProgress: paperProgress, uPaperDirection: paperDirection,
          uIntroOpacity: introOpacity,
          uMaskMode: transitionMode, uEdgeAmplitude: { value: TEAR_EDGE_AMPLITUDE },
        },
        vertexShader: flapVertex, fragmentShader: flapFragment, transparent: true, depthTest: true, depthWrite: true, side: THREE.DoubleSide,
      });
      const flap = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 384, 96), flapMaterial);
      flap.renderOrder = HERO_RENDER_ORDER.cap;
      scene.add(flap);
      const propClip = new THREE.Plane(new THREE.Vector3(-1, 0, 0));
      const spriteRenderOrders = [HERO_RENDER_ORDER.microphone, HERO_RENDER_ORDER.filmCamera, HERO_RENDER_ORDER.portfolio, HERO_RENDER_ORDER.codex];
      const heroGroups = spriteBitmaps.map((sprite, index) => {
        const group = makeInterestSprite(sprite, spriteTextures[index], spriteRenderOrders[index], propClip);
        group.visible = false;
        cacheHeroBounds(group);
        scene.add(group);
        return group;
      });
      const fillerGroups = fillerBitmaps.map((sprite, index) => {
        const texture = fillerTextures[index];
        if (!texture) return null;
        const group = makeInterestSprite(sprite, texture, HERO_RENDER_ORDER.filler, propClip);
        group.visible = false;
        cacheHeroBounds(group);
        scene.add(group);
        return group;
      }).filter((group): group is THREE.Group => Boolean(group));
      const initialPortraitRect = portraitElement?.getBoundingClientRect();
      const activeLive: LiveScene = {
        renderer, scene, camera, portrait, flap, propClip, heroGroups, fillerGroups, sprites: spriteBitmaps, spriteTextures, foreheadRange,
        fillerTextures,
        portraitElement, portraitCssSize, paperProgress, paperDirection, transitionMode, headProgress, gazePatch, gazeEnabled,
        peelProgress, surpriseProgress, introOpacity, peelStart, peelSpan, peelCurlDepth, peelFront,
        drawingSize, viewport, gazeTextures, baseTexture, surprisedTexture: baseTexture, paperTexture, outlineTexture, edgeTexture, silhouette,
      };
      live = activeLive;
      liveRef.current = activeLive;
      // Eye tracking and the surprised expression are used once the entrance ends.
      loadInteractivePortrait = () => {
        loadInteractivePortrait = undefined;
        const loadDetail = (src: string) => loadImage(src, imageRequests.signal, "low");
        void Promise.all([
          loadDetail("/images/ewan-surprised-v2.jpg"),
          loadDetail("/images/ewan-surprised-alpha-v1.webp"),
        ]).then(([photo, mask]) => {
          if (disposed) return;
          const texture = makeTexture(composeCanonicalPortrait(photo, mask, "surprised"));
          activeLive.surprisedTexture = texture;
          commonPortrait.uSurprisedPortrait.value = texture;
          dirty();
        }).catch(() => { /* Keep the neutral portrait if the second expression is unavailable. */ });
        for (const key of GAZE_KEYS) {
          const src = key === "neutral" ? null : eyeImage(key);
          if (!src) continue;
          void loadDetail(src).then(patch => {
            if (disposed) return;
            gazeTextures.set(key, makeTexture(patch));
            if (gaze === key) updateGaze();
          }).catch(() => { /* Other gaze directions remain available. */ });
        }
      };
      setPortraitGeometry(activeLive, portraitWidth, portraitHeight, portraitRect?.top ?? 0, portraitRect?.left ?? (hostRect.left + (width - portraitWidth) / 2));
      const initial = progressRef.current ?? {
        localJourney: 0, hero: 0, faceReveal: 0, headTear: 0, heroObjects: 0, paperOne: 0, interest: 0, paperTwo: 0, about: 0,
        activeScene: "hero" as const, transition: 0 as const, paperProgress: 0, paperDirection: 1 as const,
      };
      updateProgress(initial);
      updateGaze();
      renderer.domElement.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        contextLost = true;
        host.dataset.sceneError = "webgl-context-lost";
        void useCanvas();
      });
      renderer.domElement.addEventListener("webglcontextrestored", () => {
        if (disposed || !renderer || !live) return;
        contextLost = false;
        try {
          renderer.compile(live.scene, live.camera);
          if (contextLost) return;
          renderer.render(live.scene, live.camera);
          if (contextLost) return;
          canvasScene?.dispose();
          canvasScene = null;
          renderer.domElement.style.removeProperty("display");
          setRenderer("webgl");
          if (progressRef.current) updateProgress(progressRef.current);
          delete host.dataset.sceneError;
          setStatus("ready");
          dirty();
        } catch {
          contextLost = true;
          void useCanvas();
        }
      });
      renderer.compile(scene, camera);
      if (contextLost) throw new Error("Canvas shaders failed to compile");
      renderer.render(scene, camera);
      if (contextLost) throw new Error("Canvas shaders failed to render");
      setRenderer("webgl");
      onResourceProgress(1);
      setStatus("ready");
      // Warm the textures as the first frames draw instead of uploading all props at startup.
      const pendingTextures = [baseTexture, outlineTexture, paperTexture, edgeTexture, ...spriteTextures, ...fillerTextures];
      let foldCompiled = false;
      const tick = (now: number) => {
        if (disposed) return;
        const texture = contextLost ? undefined : pendingTextures.shift();
        if (texture) renderer?.initTexture(texture);
        if (!texture && !foldCompiled && !contextLost && renderer) {
          foldCompiled = true;
          const visible = flap.visible;
          flap.visible = true;
          try {
            // Compile while the sticker is still unfolding, before the crease is visible.
            renderer.compile(scene, camera);
          } catch {
            contextLost = true;
            host.dataset.sceneError = "webgl-fold-compile-failed";
            void useCanvas();
          } finally {
            flap.visible = visible;
          }
        }
        if (!contextLost) syncHeroInterestMotion(now);
        drawIfNeeded();
        renderFrame = requestAnimationFrame(tick);
      };
      renderFrame = requestAnimationFrame(tick);
      dirty();
      drawIfNeeded();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("click", onHeroPointerClick);
    document.documentElement.addEventListener("pointerleave", resetGaze, { passive: true });
    window.addEventListener("blur", resetGaze);
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", resetGaze, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    const observer = new IntersectionObserver((entries) => {
      offscreen = !entries.some((entry) => entry.isIntersecting);
      if (!offscreen) dirty();
    }, { threshold: 0 });
    const hero = document.querySelector<HTMLElement>(".hero-panel");
    if (hero) observer.observe(hero);
    void load().catch((error: unknown) => {
      if (disposed) return;
      host.dataset.sceneError = error instanceof Error ? error.message : "scene-initialization-failed";
      contextLost = true;
      if (error instanceof SceneAssetError) {
        imageRequests.abort();
        setStatus("asset-error");
      } else {
        void useCanvas();
      }
    });

    return () => {
      disposed = true;
      imageRequests.abort();
      clearGazeTimer();
      if (staticDrawFrame) window.cancelAnimationFrame(staticDrawFrame);
      cancelAnimationFrame(renderFrame);
      cancelAnimationFrame(canvasIdleFrame);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("click", onHeroPointerClick);
      document.documentElement.removeEventListener("pointerleave", resetGaze);
      window.removeEventListener("blur", resetGaze);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", resetGaze);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      applyRef.current = () => {};
      resetGazeRef.current = () => {};
      resizeCanvasRef.current = () => {};
      if (live) {
        const geometrySet = new Set<THREE.BufferGeometry>();
        const materialSet = new Set<THREE.Material>();
        live.scene.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          geometrySet.add(node.geometry);
          (Array.isArray(node.material) ? node.material : [node.material]).forEach((material) => materialSet.add(material));
        });
        geometrySet.forEach((geometry) => geometry.dispose());
        materialSet.forEach((material) => material.dispose());
        live.gazeTextures.forEach((texture) => { if (texture !== live?.baseTexture) texture.dispose(); });
        live.edgeTexture.dispose();
        if (live.surprisedTexture !== live.baseTexture) live.surprisedTexture.dispose();
        live.paperTexture.dispose();
        live.outlineTexture.dispose();
        live.baseTexture.dispose();
      }
      live?.spriteTextures.forEach((texture) => texture.dispose());
      live?.fillerTextures.forEach((texture) => texture.dispose());
      renderer?.dispose();
      renderer?.domElement.remove();
      canvasScene?.dispose();
      delete host.dataset.sceneRenderer;
      if (panel) delete panel.dataset.heroRenderer;
      host.dataset.headTearStage = "closed";
      liveRef.current = null;
    };
  }, [attempt, onResourceProgress]);

  useEffect(() => {
    if (hostRef.current?.dataset.sceneRenderer === "canvas2d") return;
    if (!liveRef.current) return;
    if (progressRef.current) applyRef.current(progressRef.current);
    dirtyRef.current = true;
  }, [selectedInterest]);
  useEffect(() => {
    if (hostRef.current?.dataset.sceneRenderer === "canvas2d" && progressRef.current) {
      applyRef.current(progressRef.current);
    }
  }, [selectedInterest, hoveredInterest]);
  useEffect(() => {
    if (reducedMotion) {
      resetGazeRef.current();
    } else dirtyRef.current = true;
    if (!reducedMotion) resizeCanvasRef.current();
  }, [reducedMotion]);
  useEffect(() => { if (!reducedMotion) dirtyRef.current = true; }, [reducedMotion]);
  useEffect(() => {
    onStatusChange(status);
  }, [status, onStatusChange]);

  return (
    <div className={"scene-layer" + (status === "ready" ? " scene-layer-ready" : "")} aria-hidden="true">
      <div className="scene-host" ref={hostRef} data-head-tear-stage="closed" />
      <span className="sr-only"><LocaleText zh="交互式人物插画与纸张场景" en="Interactive portrait illustration and paper scene" /></span>
    </div>
  );
});

export default SceneCanvas;

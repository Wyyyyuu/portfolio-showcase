"use client";

import * as THREE from "three";
import { bakedPaperFragment, paperFxaaFragment, paperFxaaVertex } from "@/motion/baked-paper-shaders";
import { paperTextureSizes } from "@/motion/paper-format";
import type { prepareBakedPaperTextures } from "@/motion/baked-paper-textures";

// The whole tear (both colours, pulp, fold and shadow) is composited in one draw.
// Its canvas lives in document space; no scroll-driven projection can separate layers.
export function createSectionPaperRenderer(canvas: HTMLCanvasElement, fromColor: string, toColor: string, inverted: boolean, pixels: Awaited<ReturnType<typeof prepareBakedPaperTextures>>) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false, precision: "lowp", powerPreference: "low-power" });
  renderer.debug.onShaderError = () => { throw new Error("Paper shader compilation failed"); };
  let disposed = false;
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  const target = new THREE.WebGLRenderTarget(1, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const geometry = new THREE.PlaneGeometry(2, 2);
  const uniforms = {
    uAspect: { value: 1 }, uTearStrength: { value: 0.0001 }, uRotation: { value: 0 },
    uSectionInset: { value: 0 },
    uMouse: { value: new THREE.Vector2() },
    tBendColor: { value: null as THREE.Texture | null }, tBendData: { value: null as THREE.Texture | null },
    tNoise: { value: null as THREE.Texture | null }, tPaper: { value: null as THREE.Texture | null },
    TEAR_VERTICAL_SHIFT: { value: -0.25 }, TEAR_ROTATION: { value: Math.PI / 16 },
    TEAR_STRENGTH_BASE: { value: 0.04 }, TEAR_STRENGTH_DETAIL: { value: 0.25 },
    TEAR_STRENGTH_GLOBAL: { value: 1 }, TEAR_SHADOW_OPACITY: { value: 0.66 },
    TEAR_DISPLACEMENT_MOVE_INTENSTITY: { value: 0.05 }, TEAR_ALIASING: { value: 0.0025 }, TEAR_LAG: { value: 40 },
    BACKGROUND_COLOR_A: { value: new THREE.Color(inverted ? toColor : fromColor).convertLinearToSRGB() },
    BACKGROUND_COLOR_B: { value: new THREE.Color(inverted ? fromColor : toColor).convertLinearToSRGB() },
  };
  const material = new THREE.ShaderMaterial({
    defines: { IS_INVERTED: inverted ? 1 : 0 }, uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`,
    // The source renderer sits behind its DOM. Our section canvas overlaps its
    // neighbours by 35%; leave only their unchanged flat background transparent
    // so buttons/headings remain visible. Torn pixels keep the verified shader.
    fragmentShader: `uniform float uSectionInset;\n${bakedPaperFragment.replace("gl_FragColor.a = 1.0;", `
      if (vUv.y > 1.0 - uSectionInset && distance(color, backgroundColorA) < 0.000001) discard;
      if (vUv.y < uSectionInset && distance(color, backgroundColorB) < 0.000001) discard;
      gl_FragColor.a = 1.0;
    `)}`,
  });
  scene.add(new THREE.Mesh(geometry, material));
  const post = new THREE.Scene();
  const postMaterial = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: target.texture }, resolution: { value: new THREE.Vector2() } },
    vertexShader: paperFxaaVertex, fragmentShader: paperFxaaFragment, depthTest: false, depthWrite: false,
  });
  post.add(new THREE.Mesh(geometry, postMaterial));
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sizes = paperTextureSizes;
  const bend = new THREE.DataTexture(pixels.bendColor, sizes.bend, sizes.bend);
  const data = new THREE.DataTexture(pixels.bendData, sizes.bend, sizes.bend, THREE.RGBAFormat, THREE.HalfFloatType);
  const noise = new THREE.DataTexture(pixels.noise, sizes.noise, sizes.noise, THREE.RedFormat);
  const paper = new THREE.DataTexture(pixels.paper, sizes.paper, sizes.paper, THREE.RedFormat);
  const textures = [bend, data, noise, paper];

  bend.colorSpace = paper.colorSpace = THREE.LinearSRGBColorSpace;
  noise.wrapS = noise.wrapT = paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
  noise.magFilter = paper.minFilter = paper.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  textures.forEach(texture => { texture.needsUpdate = true; });
  uniforms.tBendColor.value = bend;
  uniforms.tBendData.value = data;
  uniforms.tNoise.value = noise;
  uniforms.tPaper.value = paper;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    textures.forEach(texture => texture.dispose());
    geometry.dispose(); material.dispose(); postMaterial.dispose(); target.dispose(); renderer.dispose();
  };
  try {
    renderer.compile(scene, camera);
    renderer.compile(post, postCamera);
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    draw(nextWidth: number, planeHeight: number, strength: number, mouseX: number, mouseY: number) {
      if (disposed) return;
      if (renderer.getContext().isContextLost()) throw new Error("paper-context-lost");
      const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
      if (width !== nextWidth || height !== planeHeight || pixelRatio !== nextRatio) {
        width = nextWidth;
        height = planeHeight;
        pixelRatio = nextRatio;
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        const bufferSize = renderer.getDrawingBufferSize(new THREE.Vector2());
        target.setSize(bufferSize.x, bufferSize.y);
        postMaterial.uniforms.resolution.value.set(1 / bufferSize.x, 1 / bufferSize.y);
        uniforms.uAspect.value = width / height;
        // Keep the canvas matte over the CSS seam even when the two layers
        // snap to different device pixels at a fractional scale.
        const matteOverlapPx = 3;
        uniforms.uSectionInset.value = (1 - 1 / 1.7) / 2 - matteOverlapPx / height;
      }
      uniforms.uTearStrength.value = Math.max(0.0001, strength);
      uniforms.uMouse.value.set(mouseX, mouseY);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(post, postCamera);
    },
    dispose,
  };
}

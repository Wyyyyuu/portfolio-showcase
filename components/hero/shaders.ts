import { TEAR_EDGE_SAMPLE_COUNT } from "@/motion/tear-edge";
import {
  HEAD_TEAR_BASE,
  HEAD_TEAR_COARSE_AMPLITUDE,
  HEAD_TEAR_CENTER_DIP,
  HEAD_TEAR_END_FRONT,
  HEAD_TEAR_END_LIFT,
  HEAD_TEAR_MICRO_AMPLITUDE,
  HEAD_TEAR_NOISE_AMPLITUDE,
  HEAD_TEAR_SIDE_POWER,
  HEAD_TEAR_SLOPE,
  HEAD_TEAR_START_FRONT,
  HEAD_PEEL_TAIL_COMPRESSION,
  STICKER_UNROLL_RADIUS,
  STICKER_UNROLL_START,
} from "@/motion/hero-intro";

const PAPER_TONE_STRENGTH = 0.50;
const headTearContourGlsl = `
  uniform vec2 uHeadSideBounds;
  float roundHeadTearCorner(float x, float edge) {
    float radius = max(6.0, uOutlineCssPx * 0.85);
    float sideDistance = min(x - uHeadSideBounds.x, uHeadSideBounds.y - x) * uPortraitCssSize.x + uOutlineCssPx;
    float arcX = 1.0 - clamp(sideDistance / radius, 0.0, 1.0);
    float inset = radius * (1.0 - sqrt(max(0.0, 1.0 - arcX * arcX)));
    return edge - inset / max(uPortraitCssSize.y, 1.0);
  }
  float headTearDetailWeight(float x) {
    return smoothstep(0.12, 0.22, x) * (1.0 - smoothstep(0.78, 0.88, x));
  }
  float headTearContour(float x) {
    float normalizedX = clamp(x, 0.0, 1.0);
    float sideLift = pow(abs(normalizedX * 2.0 - 1.0), ${HEAD_TEAR_SIDE_POWER});
    return ${HEAD_TEAR_BASE} + sideLift * ${HEAD_TEAR_END_LIFT} - (1.0 - sideLift) * ${HEAD_TEAR_CENTER_DIP};
  }
`;
const headTearNoiseGlsl = `
  float coarseTear(float x) {
    float position = clamp(x, 0.0, 1.0) * 13.7;
    float cell = floor(position);
    float blend = smoothstep(0.0, 1.0, fract(position));
    float left = fract(sin(cell * 37.7 + 91.1) * 43758.5453) * 2.0 - 1.0;
    float right = fract(sin((cell + 1.0) * 37.7 + 91.1) * 43758.5453) * 2.0 - 1.0;
    return mix(left, right, blend);
  }
`;
const paperOutlineFactorGlsl = `
  float paperFiberAtY(float y, float phase) {
    float position = clamp(y, 0.0, 1.0) * max(uPortraitCssSize.y, 1.0) / 3.2 + phase;
    float cell = floor(position);
    float blend = smoothstep(0.0, 1.0, fract(position));
    float left = fract(sin(cell * 71.3 + phase * 17.1) * 43758.5453) * 2.0 - 1.0;
    float right = fract(sin((cell + 1.0) * 71.3 + phase * 17.1) * 43758.5453) * 2.0 - 1.0;
    return mix(left, right, blend);
  }
  float paperEdgeFactor(vec2 uv) {
    return 1.0;
  }
`;

export const portraitVertex = `
  uniform float uUnroll;
  uniform vec2 uPortraitCssSize;
  uniform float uPeelProgress;
  uniform float uPeelFront;
  uniform float uPeelSpan;
  uniform float uPeelCurlDepth;
  varying vec2 vUv;
  varying float vPeelDepth;
  varying float vPeelLift;
  varying float vPeelProgress;
  varying float vUnrollLight;
  void main() {
    vUv = uv;
    vec3 p = position;
    float width = max(uPortraitCssSize.x, 1.0);
    float height = max(uPortraitCssSize.y, 1.0);
    float depth = uPeelFront - (uv.x * width + uv.y * height) * 0.70710678;
    float curlDepth = max(uPeelCurlDepth, 1.0);
    float radius = curlDepth / 3.14159265;
    float activeDepth = max(depth, 0.0);
    float angle = min(activeDepth / radius, 3.14159265);
    float offset = depth > 0.0 ? (depth <= curlDepth ? depth - radius * sin(angle) : 2.0 * depth - curlDepth) : 0.0;
    float lift = depth > curlDepth ? 2.0 * radius : (depth > 0.0 ? radius * (1.0 - cos(angle)) : 0.0);
    float pullAway = smoothstep(0.36, 0.96, uPeelProgress) * uPeelSpan * 1.45;
    if (depth > curlDepth) offset += pullAway * smoothstep(curlDepth, curlDepth * 1.8, depth);
    p.x += offset * 0.70710678 / width;
    p.y += offset * 0.70710678 / height;
    p.z += lift;
    vUnrollLight = 1.0;
    if (uUnroll < 1.0) {
      float front = mix(${STICKER_UNROLL_START}, 1.0, uUnroll);
      float distance = max(0.0, 1.0 - uv.y - front);
      float radius = ${STICKER_UNROLL_RADIUS};
      float openingAngle = min(distance / radius, 3.14159265);
      float folded = radius * sin(openingAngle) - max(0.0, distance - radius * 3.14159265) * 0.22;
      p.y += distance - folded;
      p.z += radius * (1.0 - cos(openingAngle)) * height;
      vUnrollLight = cos(openingAngle);
    }
    vPeelDepth = depth;
    vPeelLift = lift;
    vPeelProgress = uPeelProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
export const portraitFragment = `
  uniform sampler2D uPortrait;
  uniform sampler2D uOutlineMask;
  uniform sampler2D uSurprisedPortrait;
  uniform sampler2D uPaperTexture;
  uniform sampler2D uEyePatch;
  uniform sampler2D uTearProfile;
  uniform vec2 uEyeOrigin;
  uniform vec2 uEyeSize;
  uniform vec2 uDrawingSize;
  uniform vec2 uPortraitCssSize;
  uniform float uOutlineCssPx;
  uniform float uTearBandWidth;
  uniform float uGazeEnabled;
  uniform float uIntroOpacity;
  uniform float uUnroll;
  uniform float uHeadProgress;
  uniform float uPeelProgress;
  uniform float uSurpriseProgress;
  uniform float uPaperProgress;
  uniform float uPaperDirection;
  uniform float uMaskMode;
  uniform float uEdgeAmplitude;
  varying vec2 vUv;
  varying float vPeelDepth;
  varying float vPeelLift;
  varying float vPeelProgress;
  varying float vUnrollLight;
  float profileAt(float amount) {
    float t = clamp(amount, 0.0, 1.0);
    return texture2D(uTearProfile, vec2(0.5, (t * float(${TEAR_EDGE_SAMPLE_COUNT - 1}) + 0.5) / float(${TEAR_EDGE_SAMPLE_COUNT}))).r * 2.0 - 1.0;
  }
  float edgeVAt(float amount) {
    float t = clamp(amount, 0.0, 1.0);
    return texture2D(uTearProfile, vec2(0.5, (t * float(${TEAR_EDGE_SAMPLE_COUNT - 1}) + 0.5) / float(${TEAR_EDGE_SAMPLE_COUNT}))).g;
  }
  vec3 mattePaper(vec2 uv) {
    vec3 stock = texture2D(uPaperTexture, uv * uPortraitCssSize / 260.0 * 1.6).rgb;
    return mix(vec3(0.97), stock, 0.10);
  }
  float microTear(float x) {
    float position = x * max(uPortraitCssSize.x, 1.0) / 5.0;
    float cell = floor(position);
    float blend = smoothstep(0.0, 1.0, fract(position));
    float a = fract(sin(cell * 127.1 + 311.7) * 43758.5453) * 2.0 - 1.0;
    float b = fract(sin((cell + 1.0) * 127.1 + 311.7) * 43758.5453) * 2.0 - 1.0;
    return mix(a, b, blend);
  }
  float pageEdge(float topY) {
    float start = uPaperDirection > 0.0 ? 1.0 - uPaperProgress : uPaperProgress;
    return clamp(start + profileAt(topY) * uEdgeAmplitude * sin(3.14159265 * uPaperProgress) * uPaperDirection, 0.0, 1.0);
  }
  void applyPageMask() {
    if (uMaskMode < 0.5) return;
    float x = gl_FragCoord.x / max(uDrawingSize.x, 1.0);
    float topY = 1.0 - gl_FragCoord.y / max(uDrawingSize.y, 1.0);
    float side = (x - pageEdge(topY)) * uPaperDirection;
    if (side > 0.0) discard;
  }
${headTearNoiseGlsl}
${paperOutlineFactorGlsl}
${headTearContourGlsl}
  float headEdge(float x) {
    float tornNoise = profileAt(x) * ${HEAD_TEAR_NOISE_AMPLITUDE} + coarseTear(x) * ${HEAD_TEAR_COARSE_AMPLITUDE} + microTear(x) * ${HEAD_TEAR_MICRO_AMPLITUDE};
    return roundHeadTearCorner(x, headTearContour(x) + tornNoise * headTearDetailWeight(x));
  }
  float sourceAlpha(vec2 uv) {
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
    return texture2D(uOutlineMask, uv).a;
  }
  float expandedAlpha(vec2 uv) {
    vec2 delta = vec2(uOutlineCssPx * paperEdgeFactor(uv)) / max(uPortraitCssSize, vec2(1.0));
    float alpha = sourceAlpha(uv);
    alpha = max(alpha, sourceAlpha(uv + vec2(-delta.x, 0.0)));
    alpha = max(alpha, sourceAlpha(uv + vec2(delta.x, 0.0)));
    alpha = max(alpha, sourceAlpha(uv + vec2(0.0, -delta.y)));
    alpha = max(alpha, sourceAlpha(uv + vec2(0.0, delta.y)));
    alpha = max(alpha, sourceAlpha(uv + vec2(-delta.x, -delta.y) * 0.7071));
    alpha = max(alpha, sourceAlpha(uv + vec2(delta.x, -delta.y) * 0.7071));
    alpha = max(alpha, sourceAlpha(uv + vec2(-delta.x, delta.y) * 0.7071));
    alpha = max(alpha, sourceAlpha(uv + vec2(delta.x, delta.y) * 0.7071));
    return alpha;
  }
  void main() {
    float cut = headEdge(vUv.x);
    float front = mix(${HEAD_TEAR_START_FRONT}, ${HEAD_TEAR_END_FRONT}, uHeadProgress);
    float frontDistance = (front - vUv.x - ${HEAD_TEAR_SLOPE} * (1.0 - vUv.y)) * uPortraitCssSize.x;
    // Retain the continuous print on the attached side of the moving crease.
    float cutAA = max(fwidth(vUv.y), 0.65 / uPortraitCssSize.y);
    float upper = smoothstep(cut - cutAA, cut + cutAA, vUv.y);
    float cutAlpha = 1.0 - upper * smoothstep(0.0, 1.6, frontDistance);
    if (cutAlpha < 0.001) discard;
    vec4 neutralFace = texture2D(uPortrait, vUv);
    vec4 surpriseFace = texture2D(uSurprisedPortrait, vUv);
    vec4 face = mix(neutralFace, surpriseFace, uSurpriseProgress);
    face.a *= sourceAlpha(vUv);
    if (uGazeEnabled > 0.5 && uPeelProgress < 0.001) {
      vec2 patchUv = (vUv - uEyeOrigin) / uEyeSize;
      if (patchUv.x >= 0.0 && patchUv.x <= 1.0 && patchUv.y >= 0.0 && patchUv.y <= 1.0) {
        vec4 eyeSample = texture2D(uEyePatch, patchUv);
        face.rgb = mix(face.rgb, eyeSample.rgb, eyeSample.a);
        face.a = max(face.a, eyeSample.a);
      }
    }
    float outlineAlpha = expandedAlpha(vUv);
    float paperAlpha = outlineAlpha * (1.0 - face.a);
    float compositeAlpha = face.a + paperAlpha;
    if (compositeAlpha < 0.012) discard;
    vec3 sidePaper = vec3(1.0);
    if (paperAlpha > 0.001) {
      float sideV = edgeVAt(vUv.x) - 0.055 - clamp(vUv.y, 0.0, 1.0) * 0.045;
      sidePaper = mattePaper(vec2(vUv.x, sideV));
    }
    vec3 compositeColor = (face.rgb * face.a + sidePaper * paperAlpha) / max(compositeAlpha, 0.001);
    if (!gl_FrontFacing && uUnroll < 1.0) {
      compositeColor = mattePaper(vUv) * mix(0.86, 1.0, abs(vUnrollLight));
      compositeAlpha = outlineAlpha;
    }
    if (!gl_FrontFacing && uPeelProgress > 0.001) {
      compositeColor = vec3(1.0);
      compositeAlpha = outlineAlpha;
    }
    if (gl_FrontFacing && uHeadProgress > 0.0001 && face.a > 0.01) {
      float edgeDistancePx = (cut - vUv.y) * max(uPortraitCssSize.y, 1.0);
      float tearCoordinate = vUv.x + ${HEAD_TEAR_SLOPE} * (1.0 - cut);
      float reveal = smoothstep(0.0, 2.5, (front - tearCoordinate) * max(uPortraitCssSize.x, 1.0));
      float sideJoin = smoothstep(0.006, 0.035, min(vUv.x, 1.0 - vUv.x));
      float silhouetteJoin = smoothstep(0.04, 0.72, face.a);
      float widthFactor = clamp(1.0 + profileAt(vUv.x) * 0.35 + coarseTear(vUv.x + 0.07) * 0.46 + microTear(vUv.x + 0.043) * 0.06, 0.5, 1.65);
      float bandWidth = uTearBandWidth * widthFactor;
      float innerWave = profileAt(clamp(vUv.x + 0.037, 0.0, 1.0)) * 2.8 + coarseTear(vUv.x + 0.11) * 3.5 + microTear(vUv.x + 0.043) * 0.65;
      float innerEdge = max(2.0, bandWidth + innerWave);
      float band = (1.0 - smoothstep(innerEdge - 0.8, innerEdge + 1.2, edgeDistancePx))
        * (1.0 - smoothstep(cut - cutAA, cut + cutAA, vUv.y));
      float edge = band * reveal * sideJoin * silhouetteJoin;
      float fiberDepth = clamp(edgeDistancePx / max(bandWidth, 1.0), 0.0, 1.0);
      vec2 fiberUv = vUv * uPortraitCssSize / 260.0 * 1.6;
      vec4 fiberSample = texture2D(uPaperTexture, fiberUv);
      vec3 fiberPaper = mix(vec3(0.96), fiberSample.rgb, ${PAPER_TONE_STRENGTH});
      fiberPaper *= 0.97 + 0.03 * (1.0 - fiberDepth);
      float fiberTexture = 0.72 + fiberSample.a * 0.28;
      compositeColor = mix(compositeColor, fiberPaper, edge * fiberTexture);
      float shadowDistance = abs(edgeDistancePx - innerEdge - 2.0);
      float contactShadow = (1.0 - smoothstep(0.0, 4.0, shadowDistance)) * reveal * sideJoin * silhouetteJoin * 0.12;
      compositeColor *= 1.0 - contactShadow;
    }
    float curlContact = 1.0 - smoothstep(0.0, 42.0, abs(vPeelDepth));
    float curlShadow = curlContact * smoothstep(0.0, 0.08, vPeelProgress) * (0.08 + min(vPeelLift / 90.0, 0.18));
    compositeColor *= 1.0 - curlShadow;
    gl_FragColor = vec4(compositeColor, compositeAlpha * cutAlpha * uIntroOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
export const flapVertex = `
  uniform sampler2D uTearProfile;
  uniform vec2 uHeadSize;
  uniform vec2 uPortraitCssSize;
  uniform float uOutlineCssPx;
  uniform float uHeadProgress;
  uniform vec4 uHeadPeelPose;
  varying float vCurlLight;
  varying float vTearDistance;
  varying vec2 vPrintUv;
  float profileAt(float amount) {
    float t = clamp(amount, 0.0, 1.0);
    return texture2D(uTearProfile, vec2(0.5, (t * float(${TEAR_EDGE_SAMPLE_COUNT - 1}) + 0.5) / float(${TEAR_EDGE_SAMPLE_COUNT}))).r * 2.0 - 1.0;
  }
  float microTear(float x) {
    float position = x * max(uPortraitCssSize.x, 1.0) / 5.0;
    float cell = floor(position);
    float blend = smoothstep(0.0, 1.0, fract(position));
    float a = fract(sin(cell * 127.1 + 311.7) * 43758.5453) * 2.0 - 1.0;
    float b = fract(sin((cell + 1.0) * 127.1 + 311.7) * 43758.5453) * 2.0 - 1.0;
    return mix(a, b, blend);
  }
${headTearNoiseGlsl}
${headTearContourGlsl}
  float headEdge(float x) {
    return roundHeadTearCorner(x, headTearContour(x) + (profileAt(x) * ${HEAD_TEAR_NOISE_AMPLITUDE} + coarseTear(x) * ${HEAD_TEAR_COARSE_AMPLITUDE} + microTear(x) * ${HEAD_TEAR_MICRO_AMPLITUDE}) * headTearDetailWeight(x));
  }
  void main() {
    vec3 p = position;
    float imageY = mix(headEdge(uv.x), 1.0, uv.y);
    vPrintUv = vec2(uv.x, imageY);
    float front = mix(${HEAD_TEAR_START_FRONT}, ${HEAD_TEAR_END_FRONT}, uHeadProgress);
    float coordinate = uv.x + ${HEAD_TEAR_SLOPE} * (1.0 - imageY);
    vec2 normal = normalize(vec2(1.0, -${HEAD_TEAR_SLOPE} * uHeadSize.x / uHeadSize.y));
    vTearDistance = (front - coordinate) * uHeadSize.x * normal.x;
    float distanceFromFront = max(vTearDistance, 0.0);
    float radius = uHeadPeelPose.x;
    float angle = min(distanceFromFront / radius, 3.14159265);
    float tail = max(distanceFromFront - 3.14159265 * radius, 0.0);
    float curl = distanceFromFront - radius * sin(angle) + tail * ${HEAD_PEEL_TAIL_COMPRESSION};
    p.xy = vec2((uv.x - 0.5) * uHeadSize.x, (imageY - 0.5) * uHeadSize.y) + curl * normal + vec2(uHeadPeelPose.y, -uHeadPeelPose.z);
    p.z += radius * (1.0 - cos(angle)) + tail * 0.08;
    vCurlLight = cos(angle);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
export const flapFragment = `
  uniform sampler2D uPortrait;
  uniform sampler2D uOutlineMask;
  uniform sampler2D uPaperTexture;
  uniform sampler2D uTearProfile;
  uniform vec2 uPortraitCssSize;
  uniform float uOutlineCssPx;
  uniform float uIntroOpacity;
  uniform vec4 uHeadPeelPose;
  varying float vCurlLight;
  varying float vTearDistance;
  varying vec2 vPrintUv;
  float edgeVAt(float amount) {
    float t = clamp(amount, 0.0, 1.0);
    return texture2D(uTearProfile, vec2(0.5, (t * float(${TEAR_EDGE_SAMPLE_COUNT - 1}) + 0.5) / float(${TEAR_EDGE_SAMPLE_COUNT}))).g;
  }
  vec3 mattePaper(vec2 uv) {
    vec3 stock = texture2D(uPaperTexture, uv * uPortraitCssSize / 260.0 * 1.6).rgb;
    return mix(vec3(0.97), stock, 0.10);
  }
${paperOutlineFactorGlsl}
  float sourceAlpha(vec2 uv) {
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
    return texture2D(uOutlineMask, uv).a;
  }
  float expandedAlpha(vec2 uv) {
    vec2 delta = vec2(uOutlineCssPx * paperEdgeFactor(uv)) / max(uPortraitCssSize, vec2(1.0));
    float alpha = sourceAlpha(uv);
    alpha = max(alpha, sourceAlpha(uv + vec2(-delta.x, 0.0)));
    alpha = max(alpha, sourceAlpha(uv + vec2(delta.x, 0.0)));
    alpha = max(alpha, sourceAlpha(uv + vec2(0.0, -delta.y)));
    alpha = max(alpha, sourceAlpha(uv + vec2(0.0, delta.y)));
    alpha = max(alpha, sourceAlpha(uv + vec2(-delta.x, -delta.y) * 0.7071));
    alpha = max(alpha, sourceAlpha(uv + vec2(delta.x, -delta.y) * 0.7071));
    alpha = max(alpha, sourceAlpha(uv + vec2(-delta.x, delta.y) * 0.7071));
    alpha = max(alpha, sourceAlpha(uv + vec2(delta.x, delta.y) * 0.7071));
    return alpha;
  }
  void main() {
    float coverage = smoothstep(-0.65, 0.65, vTearDistance) * uHeadPeelPose.w * uIntroOpacity;
    if (coverage < 0.012) discard;
    float imageY = vPrintUv.y;
    vec4 face = texture2D(uPortrait, vPrintUv);
    face.a *= sourceAlpha(vPrintUv);
    float silhouetteAlpha = expandedAlpha(vPrintUv);
    if (silhouetteAlpha < 0.025) discard;
    if (!gl_FrontFacing) {
      vec3 back = mattePaper(vPrintUv) * mix(0.76, 0.98, abs(vCurlLight));
      gl_FragColor = vec4(back, silhouetteAlpha * coverage);
    } else {
      float paperAlpha = silhouetteAlpha * (1.0 - face.a);
      float compositeAlpha = face.a + paperAlpha;
      vec3 sidePaper = vec3(1.0);
      if (paperAlpha > 0.001) {
        float sideV = edgeVAt(vPrintUv.x) - 0.055 - clamp(imageY, 0.0, 1.0) * 0.045;
        sidePaper = mattePaper(vec2(vPrintUv.x, sideV));
      }
      vec3 compositeColor = (face.rgb * face.a + sidePaper * paperAlpha) / max(compositeAlpha, 0.001);
      gl_FragColor = vec4(compositeColor, compositeAlpha * coverage);
    }
    if (gl_FragColor.a < 0.012) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

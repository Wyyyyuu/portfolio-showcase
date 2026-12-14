// Adapted from Trevor Noah / OFF+BRAND deployed paper shader for local study.
// Source and redistribution status are noted in README.md.
// No output gamma pass: the source writes display-space values explicitly.
export const bakedPaperFragment = `varying vec2 vUv;
uniform float uAspect;
uniform sampler2D tBendColor;
uniform sampler2D tBendData;
uniform sampler2D tNoise;
uniform sampler2D tPaper;
uniform float uTearStrength;
uniform float uRotation;
uniform vec2 uMouse;
uniform float TEAR_VERTICAL_SHIFT;
uniform float TEAR_ROTATION;
uniform float TEAR_STRENGTH_BASE;
uniform float TEAR_STRENGTH_DETAIL;
uniform float TEAR_STRENGTH_GLOBAL;
uniform float TEAR_SHADOW_OPACITY;
uniform float TEAR_DISPLACEMENT_MOVE_INTENSTITY;
uniform float TEAR_ALIASING;
uniform float TEAR_LAG;
uniform vec3 BACKGROUND_COLOR_A;
uniform vec3 BACKGROUND_COLOR_B;
vec2 rotate2d(vec2 uv, float angle, vec2 center) {
uv -= center;
float s = sin(angle);
float c = cos(angle);
uv = mat2(c, -s, s, c) * uv;
uv += center;
return uv;
}
vec2 scale2d(vec2 uv, vec2 scale, vec2 origin) {
uv -= origin;
uv /= scale;
uv += origin;
return uv;
}
vec2 scale2dInverse(vec2 uv, vec2 scale, vec2 origin) {
uv = origin + (uv - origin) * scale;
return uv;
}
vec2 twist2d(vec2 uv, vec2 origin, float intensity, float radius) {
vec2 p = uv - origin;
float d = length(p);
float falloff = 1.0 - smoothstep(0.0, radius, d);
float angle = intensity * falloff;
float s = sin(angle);
float c = cos(angle);
p = mat2(c, -s, s, c) * p;
return p + origin;
}
void main() {
#if IS_INVERTED
vec3 backgroundColorA = BACKGROUND_COLOR_B;
vec3 backgroundColorB = BACKGROUND_COLOR_A;
#else
vec3 backgroundColorA = BACKGROUND_COLOR_A;
vec3 backgroundColorB = BACKGROUND_COLOR_B;
#endif
float mouseEffect = max(1.0 - distance(uMouse.x * 0.5 + 0.5, (1.0 - uTearStrength)), 0.0);
float tearStrength = (uTearStrength - uMouse.x * 0.0125 * mouseEffect) * 3.35;
vec2 mainUv = vUv;
mainUv.y -= 0.5 - TEAR_VERTICAL_SHIFT;
mainUv.y /= uAspect;
#if IS_INVERTED
mainUv.x = 1.0 - mainUv.x;
#endif
mainUv = rotate2d(mainUv, TEAR_ROTATION, vec2(0.5, 0.5));
vec2 displacedUv = mainUv;
vec2 bendUv = vec2(1.0 - displacedUv.x, displacedUv.y);
bendUv.y += 1.0;
bendUv = scale2d(bendUv, vec2(tearStrength), vec2(0.0, 1.0));
bendUv = twist2d(bendUv, vec2(0.5, 0.5), uMouse.y * 0.025 * mouseEffect, 0.5);
float bendMask = step(0.0, bendUv.x) * step(bendUv.x, 1.0) * step(0.0, bendUv.y) * step(bendUv.y, 1.0);
vec4 textureBendColor = texture2D(tBendColor, bendUv) * bendMask;
textureBendColor.r = pow(textureBendColor.r, 1.0 / 2.2);
vec4 textureBendData = texture2D(tBendData, bendUv) * bendMask;
vec2 tearUv0 = displacedUv;
vec2 tearUv1 = scale2dInverse(vec2(1.0 - textureBendData.x, (1.0 - textureBendData.y) - 1.0), vec2(tearStrength), vec2(1.0, 0.0));
float edgeArtifactMask = max(smoothstep(0.4125, 0.35, textureBendData.x), step(0.4125, textureBendData.x));
float tearNoise0a = texture2D(tNoise, tearUv0).r;
float tearNoise0b = texture2D(tNoise, tearUv0 * 8.0).r;
float tearNoise0c = texture2D(tNoise, tearUv0 * 0.2).r;
float tearNoise0 = tearNoise0a * mix(1.0, tearNoise0b, TEAR_STRENGTH_DETAIL);
float tearNoise1a = texture2D(tNoise, tearUv1).r;
float tearNoise1b = texture2D(tNoise, tearUv1 * 8.0).r;
float tearNoise1c = texture2D(tNoise, tearUv1 * 0.2).r;
float tearNoise1 = tearNoise1a * mix(1.0, tearNoise1b, TEAR_STRENGTH_DETAIL) * edgeArtifactMask;
float tearOffset0 = tearNoise0c * 0.15 * mix(0.25, 1.0, tearUv0.x);
float tearOffset1 = tearNoise1c * 0.15 * mix(0.25, 1.0, tearUv1.x);
float tearMask0 = smoothstep(tearUv0.y + TEAR_ALIASING, tearUv0.y, -tearNoise0 * TEAR_STRENGTH_BASE);
float tearMask0Highlight = smoothstep(tearUv0.y + 0.0033 + TEAR_ALIASING, tearUv0.y + 0.0033, -tearNoise0 * TEAR_STRENGTH_BASE);;
float tearMask1 = smoothstep(textureBendData.y + TEAR_ALIASING, textureBendData.y, tearNoise1 * (TEAR_STRENGTH_BASE / tearStrength));
float tearMask2 = smoothstep(tearUv0.y + TEAR_ALIASING + tearOffset0, tearUv0.y + tearOffset0, -tearNoise0 * TEAR_STRENGTH_BASE);
float tearMask3 = smoothstep(textureBendData.y - ((tearOffset1 + TEAR_ALIASING) / tearStrength), textureBendData.y - (tearOffset1 / tearStrength), tearNoise1 * (TEAR_STRENGTH_BASE / tearStrength));
float tearMask3Highlight = smoothstep(textureBendData.y - ((tearOffset1 + TEAR_ALIASING * 2.0) / tearStrength) * 0.95, textureBendData.y - (tearOffset1 / tearStrength) * 0.95, tearNoise1 * (TEAR_STRENGTH_BASE / tearStrength));
float tearMaskOuter = (1.0 - tearMask1) * bendMask * (1.0 - textureBendData.b) * textureBendColor.b;
float tearMaskInner = (1.0 - tearMask1) * bendMask * (1.0 - textureBendData.b) * (1.0 - textureBendColor.b);
float rotoMaskBend = textureBendColor.b;
rotoMaskBend = max(rotoMaskBend - tearMaskOuter - tearMask0, 0.0);
float rotoMaskCorner = textureBendData.b * bendMask;
rotoMaskCorner = max(min(rotoMaskCorner + tearMaskInner, 1.0) - tearMask0, 0.0);
float rotoMaskInner = max((1.0 - textureBendData.b) - textureBendColor.b, 0.0);
rotoMaskInner = min(rotoMaskInner + tearMaskOuter, 1.0);
rotoMaskInner = max(rotoMaskInner - tearMaskInner - tearMask0, 0.0);
float rotoMaskInnerUnnoised = max((1.0 - textureBendData.b) - textureBendColor.b, 0.0);
float texturePaper0 = texture2D(tPaper, tearUv0 * 2.0).r;
float texturePaper1 = texture2D(tPaper, tearUv1 * 2.0).r;
float shadowOpacity = textureBendColor.g * (rotoMaskInner + rotoMaskCorner) * TEAR_SHADOW_OPACITY;
shadowOpacity *= smoothstep(1.0, 0.9, uTearStrength);
shadowOpacity = max(shadowOpacity - max(rotoMaskInnerUnnoised - rotoMaskInner, 0.0), 0.0);
float backgroundMask = rotoMaskBend + rotoMaskCorner;
textureBendColor.rb *= tearMask1;
float edgeFix = min(step(textureBendData.r, 0.0025) + step(textureBendData.g, 0.0025), 1.0);
edgeFix *= rotoMaskInner;
edgeFix *= bendMask;
vec3 color = mix(
backgroundColorA,
mix(backgroundColorB, mix(vec3(0.9) * texturePaper0, vec3(0.9), tearMask0Highlight - tearMask0), tearMask2 * backgroundMask),
backgroundMask * (1.0 - tearMask0)
);
color = color * (1.0 - shadowOpacity) + vec3(0.0) * shadowOpacity;
color = color * (1.0 - rotoMaskBend) + mix(textureBendColor.r, mix(
textureBendColor.r * mix(texturePaper1, 1.0, 0.5),
0.85,
tearMask3 - tearMask3Highlight
), tearMask3) * rotoMaskBend;
gl_FragColor.rgb = color;
gl_FragColor.a = 1.0;
}`;

export const paperFxaaVertex = `varying vec2 vUv;
void main() {
vUv = uv;
gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

export const paperFxaaFragment = `uniform sampler2D tDiffuse;
uniform vec2 resolution;
varying vec2 vUv;
#define EDGE_STEP_COUNT 6
#define EDGE_GUESS 8.0
#define EDGE_STEPS 1.0, 1.5, 2.0, 2.0, 2.0, 4.0
const float edgeSteps[EDGE_STEP_COUNT] = float[EDGE_STEP_COUNT]( EDGE_STEPS );
float _ContrastThreshold = 0.0312;
float _RelativeThreshold = 0.063;
float _SubpixelBlending = 1.0;
vec4 Sample( sampler2D  tex2D, vec2 uv ) {
return texture( tex2D, uv );
}
float SampleLuminance( sampler2D tex2D, vec2 uv ) {
return dot( Sample( tex2D, uv ).rgb, vec3( 0.3, 0.59, 0.11 ) );
}
float SampleLuminance( sampler2D tex2D, vec2 texSize, vec2 uv, float uOffset, float vOffset ) {
uv += texSize * vec2(uOffset, vOffset);
return SampleLuminance(tex2D, uv);
}
struct LuminanceData {
float m, n, e, s, w;
float ne, nw, se, sw;
float highest, lowest, contrast;
};
LuminanceData SampleLuminanceNeighborhood( sampler2D tex2D, vec2 texSize, vec2 uv ) {
LuminanceData l;
l.m = SampleLuminance( tex2D, uv );
l.n = SampleLuminance( tex2D, texSize, uv,  0.0,  1.0 );
l.e = SampleLuminance( tex2D, texSize, uv,  1.0,  0.0 );
l.s = SampleLuminance( tex2D, texSize, uv,  0.0, -1.0 );
l.w = SampleLuminance( tex2D, texSize, uv, -1.0,  0.0 );
l.ne = SampleLuminance( tex2D, texSize, uv,  1.0,  1.0 );
l.nw = SampleLuminance( tex2D, texSize, uv, -1.0,  1.0 );
l.se = SampleLuminance( tex2D, texSize, uv,  1.0, -1.0 );
l.sw = SampleLuminance( tex2D, texSize, uv, -1.0, -1.0 );
l.highest = max( max( max( max( l.n, l.e ), l.s ), l.w ), l.m );
l.lowest = min( min( min( min( l.n, l.e ), l.s ), l.w ), l.m );
l.contrast = l.highest - l.lowest;
return l;
}
bool ShouldSkipPixel( LuminanceData l ) {
float threshold = max( _ContrastThreshold, _RelativeThreshold * l.highest );
return l.contrast < threshold;
}
float DeterminePixelBlendFactor( LuminanceData l ) {
float f = 2.0 * ( l.n + l.e + l.s + l.w );
f += l.ne + l.nw + l.se + l.sw;
f *= 1.0 / 12.0;
f = abs( f - l.m );
f = clamp( f / l.contrast, 0.0, 1.0 );
float blendFactor = smoothstep( 0.0, 1.0, f );
return blendFactor * blendFactor * _SubpixelBlending;
}
struct EdgeData {
bool isHorizontal;
float pixelStep;
float oppositeLuminance, gradient;
};
EdgeData DetermineEdge( vec2 texSize, LuminanceData l ) {
EdgeData e;
float horizontal =
abs( l.n + l.s - 2.0 * l.m ) * 2.0 +
abs( l.ne + l.se - 2.0 * l.e ) +
abs( l.nw + l.sw - 2.0 * l.w );
float vertical =
abs( l.e + l.w - 2.0 * l.m ) * 2.0 +
abs( l.ne + l.nw - 2.0 * l.n ) +
abs( l.se + l.sw - 2.0 * l.s );
e.isHorizontal = horizontal >= vertical;
float pLuminance = e.isHorizontal ? l.n : l.e;
float nLuminance = e.isHorizontal ? l.s : l.w;
float pGradient = abs( pLuminance - l.m );
float nGradient = abs( nLuminance - l.m );
e.pixelStep = e.isHorizontal ? texSize.y : texSize.x;
if (pGradient < nGradient) {
e.pixelStep = -e.pixelStep;
e.oppositeLuminance = nLuminance;
e.gradient = nGradient;
} else {
e.oppositeLuminance = pLuminance;
e.gradient = pGradient;
}
return e;
}
float DetermineEdgeBlendFactor( sampler2D  tex2D, vec2 texSize, LuminanceData l, EdgeData e, vec2 uv ) {
vec2 uvEdge = uv;
vec2 edgeStep;
if (e.isHorizontal) {
uvEdge.y += e.pixelStep * 0.5;
edgeStep = vec2( texSize.x, 0.0 );
} else {
uvEdge.x += e.pixelStep * 0.5;
edgeStep = vec2( 0.0, texSize.y );
}
float edgeLuminance = ( l.m + e.oppositeLuminance ) * 0.5;
float gradientThreshold = e.gradient * 0.25;
vec2 puv = uvEdge + edgeStep * edgeSteps[0];
float pLuminanceDelta = SampleLuminance( tex2D, puv ) - edgeLuminance;
bool pAtEnd = abs( pLuminanceDelta ) >= gradientThreshold;
for ( int i = 1; i < EDGE_STEP_COUNT && !pAtEnd; i++ ) {
puv += edgeStep * edgeSteps[i];
pLuminanceDelta = SampleLuminance( tex2D, puv ) - edgeLuminance;
pAtEnd = abs( pLuminanceDelta ) >= gradientThreshold;
}
if ( !pAtEnd ) {
puv += edgeStep * EDGE_GUESS;
}
vec2 nuv = uvEdge - edgeStep * edgeSteps[0];
float nLuminanceDelta = SampleLuminance( tex2D, nuv ) - edgeLuminance;
bool nAtEnd = abs( nLuminanceDelta ) >= gradientThreshold;
for ( int i = 1; i < EDGE_STEP_COUNT && !nAtEnd; i++ ) {
nuv -= edgeStep * edgeSteps[i];
nLuminanceDelta = SampleLuminance( tex2D, nuv ) - edgeLuminance;
nAtEnd = abs( nLuminanceDelta ) >= gradientThreshold;
}
if ( !nAtEnd ) {
nuv -= edgeStep * EDGE_GUESS;
}
float pDistance, nDistance;
if ( e.isHorizontal ) {
pDistance = puv.x - uv.x;
nDistance = uv.x - nuv.x;
} else {
pDistance = puv.y - uv.y;
nDistance = uv.y - nuv.y;
}
float shortestDistance;
bool deltaSign;
if ( pDistance <= nDistance ) {
shortestDistance = pDistance;
deltaSign = pLuminanceDelta >= 0.0;
} else {
shortestDistance = nDistance;
deltaSign = nLuminanceDelta >= 0.0;
}
if ( deltaSign == ( l.m - edgeLuminance >= 0.0 ) ) {
return 0.0;
}
return 0.5 - shortestDistance / ( pDistance + nDistance );
}
vec4 ApplyFXAA( sampler2D  tex2D, vec2 texSize, vec2 uv ) {
LuminanceData luminance = SampleLuminanceNeighborhood( tex2D, texSize, uv );
if ( ShouldSkipPixel( luminance ) ) {
return Sample( tex2D, uv );
}
float pixelBlend = DeterminePixelBlendFactor( luminance );
EdgeData edge = DetermineEdge( texSize, luminance );
float edgeBlend = DetermineEdgeBlendFactor( tex2D, texSize, luminance, edge, uv );
float finalBlend = max( pixelBlend, edgeBlend );
if (edge.isHorizontal) {
uv.y += edge.pixelStep * finalBlend;
} else {
uv.x += edge.pixelStep * finalBlend;
}
return Sample( tex2D, uv );
}
void main() {
gl_FragColor = ApplyFXAA( tDiffuse, resolution.xy, vUv );
}`;

import * as THREE from '../../vendor/three/three.module.min.js';
import { getDepthBlend, UNIT_SCALE } from '../config/depth-config.js';
import { createDepthScenery } from './depth-scenery.js';
export const SEABED_FLOOR_Y = -Infinity;
const DEFAULT_ZONES = {
l1WaterTop: '#2FB6DC',
l1WaterLow: '#1C86BC',
l1Fog: '#4FA9CF',
l1Sun: '#FFF6E0',
l1HemiSky: '#9FE3F2',
l1HemiGround: '#C9B98A',
l2WaterTop: '#1879B2',
l2WaterLow: '#10467E',
l2Fog: '#2A5E93',
l2Sun: '#DCEEFF',
l2HemiSky: '#3E8FBE',
l2HemiGround: '#1B3A5C',
l3WaterTop: '#0C3A6E',
l3WaterDeep: '#071634',
l3WaterAbyss: '#03070F',
l3Fog: '#12284A',
l3FogAbyss: '#0A1426',
l3HemiSky: '#12284A',
l3HemiGround: '#03070F',
l3Rim: '#3A5E8C',
skyZenith: '#168FE0',
skyHorizon: '#8DDCFA',
};
const _cBg1 = new THREE.Color();
const _cBg2 = new THREE.Color();
const _cBg3 = new THREE.Color();
const _cBgOut = new THREE.Color();
const _cFogOut = new THREE.Color();
const _cSky = new THREE.Color(DEFAULT_ZONES.skyHorizon);
const _cHemiSky = new THREE.Color();
const _cHemiGnd = new THREE.Color();
const _cSun = new THREE.Color();
const _cTmp = new THREE.Color();
const _cWhite = new THREE.Color('#FFFFFF');
const _cRimL1 = new THREE.Color('#9FDCF0');
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _euler = new THREE.Euler();
export function createEnvironment(scene, lights, assetLoader) {
const root = new THREE.Group();
root.name = 'SA_Environment';
scene.add(root);
const depthScenery = createDepthScenery(root);
const pal = {
l1Top: new THREE.Color(DEFAULT_ZONES.l1WaterTop),
l1Low: new THREE.Color(DEFAULT_ZONES.l1WaterLow),
l1Fog: new THREE.Color(DEFAULT_ZONES.l1Fog),
l1Sun: new THREE.Color(DEFAULT_ZONES.l1Sun),
l1HemiSky: new THREE.Color(DEFAULT_ZONES.l1HemiSky),
l1HemiGnd: new THREE.Color(DEFAULT_ZONES.l1HemiGround),
l2Top: new THREE.Color(DEFAULT_ZONES.l2WaterTop),
l2Low: new THREE.Color(DEFAULT_ZONES.l2WaterLow),
l2Fog: new THREE.Color(DEFAULT_ZONES.l2Fog),
l2Sun: new THREE.Color(DEFAULT_ZONES.l2Sun),
l2HemiSky: new THREE.Color(DEFAULT_ZONES.l2HemiSky),
l2HemiGnd: new THREE.Color(DEFAULT_ZONES.l2HemiGround),
l3Top: new THREE.Color(DEFAULT_ZONES.l3WaterTop),
l3Deep: new THREE.Color(DEFAULT_ZONES.l3WaterDeep),
l3Abyss: new THREE.Color(DEFAULT_ZONES.l3WaterAbyss),
l3Fog: new THREE.Color(DEFAULT_ZONES.l3Fog),
l3FogAbyss: new THREE.Color(DEFAULT_ZONES.l3FogAbyss),
l3HemiSky: new THREE.Color(DEFAULT_ZONES.l3HemiSky),
l3HemiGnd: new THREE.Color(DEFAULT_ZONES.l3HemiGround),
l3Rim: new THREE.Color(DEFAULT_ZONES.l3Rim),
skyTop: new THREE.Color(DEFAULT_ZONES.skyZenith),
skyHorizon: new THREE.Color(DEFAULT_ZONES.skyHorizon),
};
let fogFarScreensL1 = 4.5;
let fogFarScreensL2 = 3.8;
let fogFarScreensL3 = 2.6;
let time = 0;
let titleMode = false;
let qualityParticleScale = 1.0;
let qualityGodRayCount = 6;
const skyGeo = new THREE.PlaneGeometry(2400, 900, 1, 1);
const skyMat = new THREE.ShaderMaterial({
uniforms: {
uTopColor: { value: pal.skyTop.clone() },
uHorizonColor: { value: pal.skyHorizon.clone() },
uSunColor: { value: new THREE.Color('#FFF8D8') },
},
vertexShader: `
varying vec2 vUv;
void main() {
vUv = uv;
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,
fragmentShader: `
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunColor;
varying vec2 vUv;
void main() {
float h = clamp(vUv.y, 0.0, 1.0);
vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.65));
float sunDist = length(vUv - vec2(0.72, 0.58));
col += uSunColor * smoothstep(0.22, 0.0, sunDist) * 0.45;
gl_FragColor = vec4(col, 1.0);
}
`,
depthWrite: false,
fog: false,
});
const skyMesh = new THREE.Mesh(skyGeo, skyMat);
skyMesh.position.set(0, 445, -380);
skyMesh.renderOrder = -10;
root.add(skyMesh);
const waterGeo = new THREE.PlaneGeometry(1800, 900, 48, 24);
waterGeo.rotateX(-Math.PI / 2);
const waterUniforms = { uTime: { value: 0 }, uScale: { value: 1 }, uDeep: { value: 0 }, uFogColor: { value: new THREE.Color('#4FA9CF') }, uFogDensity: { value: 0.004 }, uSurfaceFade: { value: 1.0 } };
const waterMat = new THREE.ShaderMaterial({
uniforms: waterUniforms,
vertexShader: `
uniform float uTime;
uniform float uScale;
varying vec3 vWaterWorld;
void main() {
vec3 p = position;
vec2 q = (modelMatrix * vec4(p, 1.0)).xz / uScale;
p.y += (sin(q.x * 0.75 + uTime * 1.6) * 0.025 + cos(q.y * 0.9 - uTime * 1.3) * 0.020) * uScale;
vec4 w = modelMatrix * vec4(p, 1.0);
vWaterWorld = w.xyz;
gl_Position = projectionMatrix * viewMatrix * w;
}
`,
fragmentShader: `
uniform float uTime;
uniform float uScale;
uniform float uDeep;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uSurfaceFade;
varying vec3 vWaterWorld;
void main() {
vec2 q = vWaterWorld.xz / uScale;
float a = sin(q.x * 1.35 + q.y * 0.65 + uTime * 1.5);
float b = sin(q.x * -0.72 + q.y * 1.85 - uTime * 1.8);
float c = sin(q.x * 2.8 - q.y * 2.3 + uTime * 2.4);
float d = sin(q.x * 5.1 + q.y * 3.7 - uTime * 3.1 + a);
float waves = (a + b + c * 0.55 + d * 0.25) / 2.8;
vec3 deepBlue = vec3(0.0, 0.30, 0.62);
vec3 turquoise = vec3(0.0, 0.64, 0.76);
vec3 col = mix(deepBlue, turquoise, 0.52 + 0.38 * waves);
float crest = smoothstep(0.84, 0.98, sin(q.y * 2.4 + a * 1.3 + c * 0.45 + uTime * 1.2) * 0.5 + 0.5);
float broken = smoothstep(0.15, 0.8, b * 0.5 + 0.5);
float nearFade = 1.0 - smoothstep(3.0, 18.0, max(0.0, vWaterWorld.z / uScale)) * 0.85;
col = mix(col, vec3(0.65, 0.94, 0.96), crest * broken * 0.30 * nearFade);
float glint = pow(max(0.0, sin(q.x * 3.3 + q.y * 1.1 - uTime * 2.0) * sin(q.y * 4.2 - q.x * 1.7 + uTime * 1.7)), 12.0);
float sunPath = exp(-pow((q.x - cameraPosition.x / uScale) / 24.0 - 0.35, 2.0));
col += vec3(1.0, 0.91, 0.62) * glint * (0.15 + 0.40 * sunPath) * nearFade;
float distWorld = length(cameraPosition - vWaterWorld);
float dist = distWorld / uScale;
col = mix(col, vec3(0.0, 0.48, 0.76), smoothstep(35.0, 180.0, dist) * 0.55);
col = mix(col, col * vec3(0.15, 0.28, 0.45), uDeep);
float alpha = 1.0;
if (cameraPosition.y < 0.0) {
  // Smooth vertical/distance feather into FogExp2 so there is zero hard horizontal underwater seam
  float expFog = 1.0 - exp(-pow(distWorld * uFogDensity * 1.15, 2.0));
  float farFeather = 1.0 - smoothstep(14.0, 68.0, dist);
  col = mix(col, uFogColor, clamp(expFog * 0.92 + (1.0 - farFeather) * 0.85, 0.0, 1.0));
  alpha = 0.78 * farFeather * uSurfaceFade;
  if (alpha < 0.01) discard;
}
gl_FragColor = vec4(col, alpha);
#include <colorspace_fragment>
}
`,
transparent: true,
side: THREE.DoubleSide,
});
const waterMesh = new THREE.Mesh(waterGeo, waterMat);
waterMesh.position.set(0, 0, 0);
root.add(waterMesh);
const BG_FISH_COUNT = 42;
const bgFishGeo = (() => {
const v = [
0.50, 0.00, 0.0,   0.18, 0.15, 0.0,  -0.22, 0.10, 0.0,
0.50, 0.00, 0.0,  -0.22, 0.10, 0.0,  -0.30, 0.00, 0.0,
0.50, 0.00, 0.0,  -0.30, 0.00, 0.0,  -0.22, -0.10, 0.0,
0.50, 0.00, 0.0,  -0.22, -0.10, 0.0,  0.18, -0.15, 0.0,
-0.28, 0.00, 0.0, -0.50, 0.17, 0.0,  -0.42, 0.00, 0.0,
-0.28, 0.00, 0.0, -0.42, 0.00, 0.0,  -0.50, -0.17, 0.0,
];
const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
g.computeVertexNormals();
return g;
})();
const bgFishMat = new THREE.MeshBasicMaterial({
color: new THREE.Color('#FFFFFF'),
transparent: true,
opacity: 0.55,
depthWrite: false,
fog: true,
side: THREE.DoubleSide,
});
const bgFish = new THREE.InstancedMesh(bgFishGeo, bgFishMat, BG_FISH_COUNT);
bgFish.frustumCulled = false;
bgFish.name = 'SA_ParallaxBgFish';
bgFish.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BG_FISH_COUNT * 3), 3);
const bgFx = new Float32Array(BG_FISH_COUNT);
const bgFy = new Float32Array(BG_FISH_COUNT);
const bgFz = new Float32Array(BG_FISH_COUNT);
const bgFvx = new Float32Array(BG_FISH_COUNT);
const bgFsize = new Float32Array(BG_FISH_COUNT);
const bgFphase = new Float32Array(BG_FISH_COUNT);
const bgFpar = new Float32Array(BG_FISH_COUNT);
const SCHOOLS = 6;
const bgSchoolY = new Float32Array(SCHOOLS);
const bgSchoolZ = new Float32Array(SCHOOLS);
for (let sIdx = 0; sIdx < SCHOOLS; sIdx++) {
bgSchoolY[sIdx] = -0.32 + ((sIdx * 0.37) % 0.64);
bgSchoolZ[sIdx] = -18 - ((sIdx * 5.3) % 27);
}
const _bgTintA = new THREE.Color('#1E4F78');
const _bgTintB = new THREE.Color('#3E7CA8');
const _bgCol = new THREE.Color();
for (let i = 0; i < BG_FISH_COUNT; i++) {
const sIdx = i % SCHOOLS;
bgFx[i] = (((i * 7.31) % 1) - 0.5) * 2 * 9 + (sIdx - SCHOOLS / 2) * 14;
bgFy[i] = (((i * 3.77) % 1) - 0.5) * 3.2;
bgFz[i] = bgSchoolZ[sIdx] + (((i * 1.91) % 1) - 0.5) * 3.0;
const dir = sIdx % 2 === 0 ? 1 : -1;
bgFvx[i] = dir * (1.1 + ((i * 0.53) % 0.8));
bgFsize[i] = 0.9 + ((i * 0.29) % 0.7);
bgFphase[i] = (i * 1.37) % 6.283;
bgFpar[i] = 0.55 - 0.30 * ((-bgFz[i] - 18) / 27);
const depthT = (-bgFz[i] - 18) / 27;
_bgCol.copy(_bgTintA).lerp(_bgTintB, depthT);
bgFish.setColorAt(i, _bgCol);
}

bgFish.instanceColor.needsUpdate = true;
root.add(bgFish);
// Deep bioluminescent background fish: one instanced draw, decorative only, behind gameplay.
const GLOW_FISH_COUNT = 96;
const glowFishGeo = (() => {
const v = [
0.46, 0.00, 0.0,  0.10, 0.13, 0.0, -0.28, 0.00, 0.0,
0.46, 0.00, 0.0, -0.28, 0.00, 0.0,  0.10, -0.13, 0.0,
-0.26, 0.00, 0.0, -0.48, 0.12, 0.0, -0.40, 0.00, 0.0,
-0.26, 0.00, 0.0, -0.40, 0.00, 0.0, -0.48, -0.12, 0.0,
];
const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
return g;
})();
const glowFishMat = new THREE.MeshBasicMaterial({
color: new THREE.Color('#8FE6D6'),
transparent: true,
opacity: 0,
depthWrite: false,
fog: false,
blending: THREE.AdditiveBlending,
side: THREE.DoubleSide,
});
const glowFish = new THREE.InstancedMesh(glowFishGeo, glowFishMat, GLOW_FISH_COUNT);
glowFish.frustumCulled = false;
glowFish.name = 'SA_DeepGlowFish';
glowFish.visible = false;
glowFish.renderOrder = -1;
const glowX = new Float32Array(GLOW_FISH_COUNT);
const glowY = new Float32Array(GLOW_FISH_COUNT);
const glowZ = new Float32Array(GLOW_FISH_COUNT);
const glowVx = new Float32Array(GLOW_FISH_COUNT);
const glowSize = new Float32Array(GLOW_FISH_COUNT);
const glowPhase = new Float32Array(GLOW_FISH_COUNT);
const glowPar = new Float32Array(GLOW_FISH_COUNT);
for (let i = 0; i < GLOW_FISH_COUNT; i++) {
glowX[i] = (((i * 5.17) % 1) - 0.5) * 120;
glowY[i] = (((i * 2.63) % 1) - 0.5) * 22;
glowZ[i] = -24 - ((i * 3.11) % 16);
const dir = i % 2 === 0 ? 1 : -1;
glowVx[i] = dir * (0.55 + ((i * 0.41) % 0.55));
glowSize[i] = 0.85 + ((i * 0.23) % 0.55);
glowPhase[i] = (i * 1.91) % 6.283;
glowPar[i] = 0.28 + 0.18 * ((-glowZ[i] - 24) / 16);
}
root.add(glowFish);

const MAX_RAYS = 6;
const rayGeo = new THREE.PlaneGeometry(11, 44, 1, 1);
rayGeo.translate(0, -22, 0);
const rayUniforms = {
uColor: { value: new THREE.Color('#A8F2FF') },
uOpacity: { value: 0.22 },
uMap: { value: null },
uHasMap: { value: 0.0 },
};
const rayMat = new THREE.ShaderMaterial({
uniforms: rayUniforms,
vertexShader: `
varying vec2 vUv;
void main() {
vUv = uv;
vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
gl_Position = projectionMatrix * mvPosition;
}
`,
fragmentShader: `
uniform vec3 uColor;
uniform float uOpacity;
uniform sampler2D uMap;
uniform float uHasMap;
varying vec2 vUv;
void main() {
float horiz = sin(vUv.x * 3.14159265);
horiz = pow(clamp(horiz, 0.0, 1.0), 3.0); // softer horizontal feather (no hard cyan bars)
float vert = smoothstep(0.0, 0.7, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
float texA = uHasMap > 0.5 ? texture2D(uMap, vUv).r : 1.0;
float a = horiz * vert * mix(1.0, texA, 0.65) * uOpacity;
gl_FragColor = vec4(uColor, a);
}
`,
transparent: true,
blending: THREE.AdditiveBlending,
depthWrite: false,
side: THREE.DoubleSide,
});
const rayInst = new THREE.InstancedMesh(rayGeo, rayMat, MAX_RAYS);
rayInst.frustumCulled = false;
root.add(rayInst);
const AMB_COUNT = 80;
const ambPositions = new Float32Array(AMB_COUNT * 3);
const ambVel = new Float32Array(AMB_COUNT * 3);
const AMB_FORE_COUNT = AMB_COUNT >> 1;
for (let i = 0; i < AMB_COUNT; i++) {
ambPositions[i * 3 + 0] = (Math.random() - 0.5) * 70;
ambPositions[i * 3 + 1] = -Math.random() * 55;
ambPositions[i * 3 + 2] = i < AMB_FORE_COUNT ? 2.5 + Math.random() * 3.5 : -18 + Math.random() * 15;
ambVel[i * 3 + 0] = (Math.random() - 0.5) * 0.4;
ambVel[i * 3 + 1] = 0.4 + Math.random() * 1.1;
ambVel[i * 3 + 2] = 0;
}
const bubbleTex = (() => {
if (typeof document === 'undefined') return null;
const S = 32;
const c = document.createElement('canvas');
c.width = S; c.height = S;
const g = c.getContext('2d');
const img = g.createImageData(S, S);
for (let y = 0; y < S; y++) {
for (let x = 0; x < S; x++) {
const dx = (x + 0.5) / S * 2 - 1;
const dy = (y + 0.5) / S * 2 - 1;
const d = Math.sqrt(dx * dx + dy * dy);
let a = 0;
if (d < 1) {
const rim = Math.exp(-Math.pow((d - 0.72) / 0.16, 2));
const core = 0.28 * (1 - d * d);
const e = Math.min(1, Math.max(0, (d - 0.86) / 0.14));
const edge = 1 - e * e * (3 - 2 * e);
const spec = Math.exp(-((dx + 0.3) * (dx + 0.3) + (dy + 0.32) * (dy + 0.32)) / 0.025) * 0.6;
a = Math.min(1, rim * 0.95 + core + spec) * edge;
}
const o = (y * S + x) * 4;
img.data[o] = 235;
img.data[o + 1] = 250;
img.data[o + 2] = 255;
img.data[o + 3] = Math.round(a * 255);
}
}
g.putImageData(img, 0, 0);
const t = new THREE.CanvasTexture(c);
t.colorSpace = THREE.SRGBColorSpace;
t.generateMipmaps = false;
t.minFilter = THREE.LinearFilter;
t.magFilter = THREE.LinearFilter;
t.needsUpdate = true;
return t;
})();
const ambGeo = new THREE.BufferGeometry();
const ambAttr = new THREE.BufferAttribute(ambPositions, 3);
ambAttr.setUsage(THREE.DynamicDrawUsage);
ambGeo.setAttribute('position', ambAttr);
{
const sizes = new Float32Array(AMB_COUNT);
for (let i = 0; i < AMB_COUNT; i++) sizes[i] = i < AMB_FORE_COUNT ? 1.45 : 0.85;
ambGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
}
const ambMat = new THREE.PointsMaterial({
color: new THREE.Color('#D4F2FF'),
map: bubbleTex,
size: 0.42,
transparent: true,
opacity: 0.40,
depthWrite: false,
alphaTest: 0.01,
sizeAttenuation: true,
});
ambMat.onBeforeCompile = (shader) => {
shader.vertexShader = shader.vertexShader
.replace('#include <common>', '#include <common>' + `
attribute float aSize;`)
.replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;');
};
ambMat.customProgramCacheKey = () => 'sa_ambient_bubbles_asize_v1';
const ambPoints = new THREE.Points(ambGeo, ambMat);
ambPoints.frustumCulled = false;
root.add(ambPoints);
const BURST_MAX = 180;
const burstPos = new Float32Array(BURST_MAX * 3);
const burstVel = new Float32Array(BURST_MAX * 3);
const burstLife = new Float32Array(BURST_MAX);
const burstMaxLife = new Float32Array(BURST_MAX);
const burstGravity = new Float32Array(BURST_MAX);
for (let i = 0; i < BURST_MAX; i++) {
burstPos[i * 3 + 1] = 1e6;
burstLife[i] = 0;
}
let burstCursor = 0;
const burstGeo = new THREE.BufferGeometry();
const burstAttr = new THREE.BufferAttribute(burstPos, 3);
burstAttr.setUsage(THREE.DynamicDrawUsage);
burstGeo.setAttribute('position', burstAttr);
const burstMat = new THREE.PointsMaterial({
color: new THREE.Color('#F2FCFF'),
map: bubbleTex,
size: 0.7,
transparent: true,
opacity: 0.52,
depthWrite: false,
alphaTest: 0.01,
sizeAttenuation: true,
});
const burstPoints = new THREE.Points(burstGeo, burstMat);
burstPoints.frustumCulled = false;
root.add(burstPoints);
const WAKE_MAX = 220;
const wakePos = new Float32Array(WAKE_MAX * 3);
const wakeVel = new Float32Array(WAKE_MAX * 3);
const wakeLife = new Float32Array(WAKE_MAX);
const wakeMaxLife = new Float32Array(WAKE_MAX);
const wakeBaseSize = new Float32Array(WAKE_MAX);
const wakeSizeAttrArr = new Float32Array(WAKE_MAX);
const wakeAlphaAttrArr = new Float32Array(WAKE_MAX);
const wakeBoostAttrArr = new Float32Array(WAKE_MAX);
const wakePhase = new Float32Array(WAKE_MAX);
const wakeScaleUnit = new Float32Array(WAKE_MAX);
for (let i = 0; i < WAKE_MAX; i++) {
wakePos[i * 3 + 1] = 1e6;
wakeLife[i] = 0;
wakeAlphaAttrArr[i] = 0;
}
let wakeCursor = 0;
let wakeEmitAccum = 0;
let cachedPlayerNode = null;
let lastSharkX = null;
let lastSharkY = null;
let lastSharkFacing = 1;
let lastVerticalSpanM = 16;
let lastEmitCallTime = -10;
let emitRateEma = 0;
let wakeBoostingUntil = -1;
const wakeGeo = new THREE.BufferGeometry();
const wakePosAttr = new THREE.BufferAttribute(wakePos, 3);
wakePosAttr.setUsage(THREE.DynamicDrawUsage);
const wakeSizeAttr = new THREE.BufferAttribute(wakeSizeAttrArr, 1);
wakeSizeAttr.setUsage(THREE.DynamicDrawUsage);
const wakeAlphaAttr = new THREE.BufferAttribute(wakeAlphaAttrArr, 1);
wakeAlphaAttr.setUsage(THREE.DynamicDrawUsage);
const wakeBoostAttr = new THREE.BufferAttribute(wakeBoostAttrArr, 1);
wakeBoostAttr.setUsage(THREE.DynamicDrawUsage);
wakeGeo.setAttribute('position', wakePosAttr);
wakeGeo.setAttribute('aSize', wakeSizeAttr);
wakeGeo.setAttribute('aAlpha', wakeAlphaAttr);
wakeGeo.setAttribute('aBoost', wakeBoostAttr);
const wakeUniforms = {
uPointScale: { value: 420.0 },
};
const wakeMat = new THREE.ShaderMaterial({
uniforms: wakeUniforms,
vertexShader: `
attribute float aSize;
attribute float aAlpha;
attribute float aBoost;
uniform float uPointScale;
varying float vAlpha;
varying float vBoost;
void main() {
vAlpha = aAlpha;
vBoost = aBoost;
vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
gl_Position = projectionMatrix * mvPosition;
float dist = max(1.0, -mvPosition.z);
gl_PointSize = aAlpha > 0.005 ? clamp(aSize * (uPointScale / dist), 4.5, 34.0) : 0.0;
}
`,
fragmentShader: `
varying float vAlpha;
varying float vBoost;
void main() {
if (vAlpha <= 0.01) discard;
vec2 p = gl_PointCoord * 2.0 - 1.0;
float d = length(p);
if (d > 1.0) discard;
float rim = exp(-pow((d - 0.72) / 0.17, 2.0));
float core = 0.34 * (1.0 - d * d);
float edge = 1.0 - smoothstep(0.84, 1.0, d);
float spec = exp(-dot(p + vec2(0.32, 0.34), p + vec2(0.32, 0.34)) / 0.032) * 0.95;
float ringAlpha = clamp(rim * 0.95 + core + spec, 0.0, 1.0) * edge;
vec3 col = mix(vec3(0.76, 0.95, 1.0), vec3(1.0, 1.0, 1.0), clamp(rim * 0.65 + spec + vBoost * 0.28, 0.0, 1.0));
float outAlpha = ringAlpha * vAlpha;
if (outAlpha < 0.02) discard;
gl_FragColor = vec4(col, outAlpha);
}
`,
transparent: true,
depthWrite: false,
depthTest: true,
});
const wakePoints = new THREE.Points(wakeGeo, wakeMat);
wakePoints.name = 'SA_SharkBubbleWake';
wakePoints.frustumCulled = false;
wakePoints.renderOrder = 3;
root.add(wakePoints);
const FG_MAX = 14;
const fgPos = new Float32Array(FG_MAX * 3);
const fgVel = new Float32Array(FG_MAX * 3);
const fgLife = new Float32Array(FG_MAX);
const fgMaxLife = new Float32Array(FG_MAX);
const fgSizeArr = new Float32Array(FG_MAX);
const fgAlphaArr = new Float32Array(FG_MAX);
const fgPhase = new Float32Array(FG_MAX);
for (let i = 0; i < FG_MAX; i++) {
fgPos[i * 3 + 1] = 1e6;
fgLife[i] = 0;
fgSizeArr[i] = 1.0;
fgAlphaArr[i] = 0;
}
const fgGeo = new THREE.BufferGeometry();
const fgPosAttr = new THREE.BufferAttribute(fgPos, 3);
const fgSizeAttr = new THREE.BufferAttribute(fgSizeArr, 1);
const fgAlphaAttr = new THREE.BufferAttribute(fgAlphaArr, 1);
fgGeo.setAttribute("position", fgPosAttr);
fgGeo.setAttribute("aSize", fgSizeAttr);
fgGeo.setAttribute("aAlpha", fgAlphaAttr);
const fgMat = new THREE.ShaderMaterial({
uniforms: {
uScale: { value: 640.0 },
},
vertexShader: `
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying float vAlpha;
void main() {
vAlpha = aAlpha;
vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
gl_Position = projectionMatrix * mvPos;
float dist = max(1.0, -mvPos.z);
gl_PointSize = clamp((aSize * uScale) / dist, 14.0, 96.0);
}
`,
fragmentShader: `
varying float vAlpha;
void main() {
if (vAlpha <= 0.01) discard;
vec2 uv = gl_PointCoord - vec2(0.5);
float r = length(uv) * 2.0;
if (r > 1.0) discard;
float rim = smoothstep(0.68, 0.96, r) * (1.0 - smoothstep(0.95, 1.0, r));
float body = (1.0 - r * r) * 0.22;
vec2 specUV = uv - vec2(-0.18, -0.18);
float spec = exp(-dot(specUV, specUV) * 34.0) * 0.95;
vec3 col = mix(vec3(0.68, 0.93, 1.0), vec3(1.0, 1.0, 1.0), clamp(rim * 0.8 + spec, 0.0, 1.0));
float outAlpha = clamp(body + rim * 0.78 + spec * 0.85, 0.0, 1.0) * vAlpha;
if (outAlpha < 0.02) discard;
gl_FragColor = vec4(col, outAlpha);
}
`,
transparent: true,
depthWrite: false,
depthTest: true,
});
const fgPoints = new THREE.Points(fgGeo, fgMat);
fgPoints.name = "SA_ForegroundParallaxBubbles";
fgPoints.frustumCulled = false;
fgPoints.renderOrder = 4;
root.add(fgPoints);
let fgCursor = 0;
let fgSpawnTimer = 2.0 + Math.random() * 2.0;
let lastKnownBoostFlag = null;
function spawnForegroundBubble(camX, camY, vSpan, scaleMul = 1.0) {
const idx = fgCursor;
fgCursor = (fgCursor + 1) % FG_MAX;
const o = idx * 3;
const hSpan = Math.max(10.0, vSpan * 1.45);
const bx = camX + (Math.random() - 0.5) * hSpan * 0.88;
const by = Math.min(-0.6, camY - vSpan * 0.56);
const bz = 3.5 + Math.random() * 4.0;
const rise = Math.max(2.2, vSpan * 0.24) * (0.85 + Math.random() * 0.35);
fgPos[o + 0] = bx;
fgPos[o + 1] = by;
fgPos[o + 2] = bz;
fgVel[o + 0] = (Math.random() - 0.5) * 0.35;
fgVel[o + 1] = rise;
fgVel[o + 2] = 0;
const maxL = Math.max(3.2, (vSpan * 1.35) / Math.max(1.0, rise));
fgLife[idx] = maxL;
fgMaxLife[idx] = maxL;
fgSizeArr[idx] = Math.max(0.85, vSpan * 0.06) * (0.85 + Math.random() * 0.55) * scaleMul;
fgAlphaArr[idx] = 0.05;
fgPhase[idx] = Math.random() * Math.PI * 2;
}
function spawnWakeBubble(x, y, z, vx, vy, vz, life, worldSize, scaleUnit, boostFlag) {
const idx = wakeCursor;
wakeCursor = (wakeCursor + 1) % WAKE_MAX;
const o = idx * 3;
wakePos[o + 0] = x;
wakePos[o + 1] = y;
wakePos[o + 2] = z;
wakeVel[o + 0] = vx;
wakeVel[o + 1] = vy;
wakeVel[o + 2] = vz;
wakeLife[idx] = life;
wakeMaxLife[idx] = life;
wakeBaseSize[idx] = worldSize;
wakeSizeAttrArr[idx] = worldSize;
wakeAlphaAttrArr[idx] = boostFlag ? 0.48 : 0.36;
wakeBoostAttrArr[idx] = boostFlag ? 1.0 : 0.0;
wakePhase[idx] = Math.random() * Math.PI * 2;
wakeScaleUnit[idx] = scaleUnit;
}
function emitWakeCluster(px, py, pz, dirX, lenM, speedMps, boostFlag, count) {
if (py >= -0.15) return;
const scaleUnit = Math.max(1.2, lenM, lastVerticalSpanM * 0.22);
const boostMul = boostFlag ? 1.38 : 1.0;
for (let i = 0; i < count; i++) {
const fromGills = false;
const ox = -dirX * lenM * (0.50 + Math.random() * 0.24);
const oy = fromGills
? -lenM * 0.04 + (Math.random() - 0.5) * lenM * 0.10
: (Math.random() - 0.5) * lenM * 0.16;
const oz = (fromGills ? ((Math.random() > 0.5 ? 1 : -1) * lenM * 0.12) : (Math.random() - 0.5) * lenM * 0.14);
const backSpd = (scaleUnit * (1.25 + Math.random() * 1.15) + Math.min(scaleUnit * 2.2, speedMps * 0.28)) * (boostFlag ? 1.45 : 1.0);
const vx = -dirX * backSpd;
const vy = scaleUnit * (0.06 + Math.random() * 0.16) * (boostFlag ? 1.15 : 1.0);
const vz = (Math.random() - 0.5) * scaleUnit * 0.14;
const life = (boostFlag ? 1.65 : 1.45) + Math.random() * (boostFlag ? 1.15 : 1.0);
const worldSize = scaleUnit * (0.068 + Math.random() * 0.082) * boostMul;
spawnWakeBubble(px + ox, Math.min(-0.18, py + oy), pz + oz, vx, vy, vz, life, worldSize, scaleUnit, boostFlag);
}
}
function spawnBurstParticle(x, y, z, vx, vy, vz, life, grav) {
const idx = burstCursor;
burstCursor = (burstCursor + 1) % BURST_MAX;
const o = idx * 3;
burstPos[o + 0] = x;
burstPos[o + 1] = y;
burstPos[o + 2] = z;
burstVel[o + 0] = vx;
burstVel[o + 1] = vy;
burstVel[o + 2] = vz;
burstLife[idx] = life;
burstMaxLife[idx] = life;
burstGravity[idx] = grav;
}
function emitSplash(x, y = 0, z = 0, intensity = 1.0) {
const count = Math.max(6, Math.round(28 * intensity * qualityParticleScale));
for (let i = 0; i < count; i++) {
const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
const spd = (2.5 + Math.random() * 6.5) * Math.sqrt(Math.max(0.5, intensity));
spawnBurstParticle(
x + (Math.random() - 0.5) * 1.6 * intensity,
y + 0.15,
z + (Math.random() - 0.5) * 1.2 * intensity,
Math.cos(ang) * spd * 0.65,
(4.0 + Math.random() * 7.5) * Math.sqrt(Math.max(0.5, intensity)),
Math.sin(ang) * spd * 0.45,
0.55 + Math.random() * 0.55,
-16.5
);
}
}
function emitChomp(x, y, z = 0, scale = 1.0) {
const count = Math.max(4, Math.round(16 * qualityParticleScale));
const s = Math.max(0.5, Math.min(8.0, scale));
for (let i = 0; i < count; i++) {
const a = Math.random() * Math.PI * 2;
const r = (1.0 + Math.random() * 2.8) * s;
spawnBurstParticle(
x + (Math.random() - 0.5) * 0.4 * s,
y + (Math.random() - 0.5) * 0.4 * s,
z + (Math.random() - 0.5) * 0.3 * s,
Math.cos(a) * r,
Math.sin(a) * r + 0.8,
(Math.random() - 0.5) * r * 0.5,
0.35 + Math.random() * 0.35,
1.2
);
}
}
function emitBubbles(x, y, z = 0, count = 4, boostHint) {
if (y >= -0.15) return;
const dtCall = time - lastEmitCallTime;
let instRate = 0;
if (dtCall > 0.005 && dtCall < 0.6) {
instRate = count / dtCall;
emitRateEma = emitRateEma > 0 ? emitRateEma * 0.72 + instRate * 0.28 : instRate;
}
lastEmitCallTime = time;
const inferredBoost = instRate > 13.0 || emitRateEma > 13.0;
const isBoostCall = boostHint === true || (boostHint && boostHint.boost) || lastKnownBoostFlag === true || (lastKnownBoostFlag === null && inferredBoost);
if (!isBoostCall) return;
if (inferredBoost || boostHint === true) {
wakeBoostingUntil = time + 0.18;
}
const lenEst = Math.max(1.2, lastVerticalSpanM * 0.24);
const dirX = lastSharkFacing;
const n = Math.max(1, Math.min(5, Math.round(count * 1.0 * qualityParticleScale)));
for (let i = 0; i < n; i++) {
const scaleUnit = Math.max(1.2, lenEst, lastVerticalSpanM * 0.22);
const backSpd = scaleUnit * (1.15 + Math.random() * 1.05) * 1.45;
const worldSize = scaleUnit * (0.048 + Math.random() * 0.056) * 1.05;
spawnWakeBubble(
x + (Math.random() - 0.5) * scaleUnit * 0.16,
Math.min(-0.18, y + (Math.random() - 0.5) * scaleUnit * 0.14),
z + (Math.random() - 0.5) * scaleUnit * 0.12,
-dirX * backSpd,
scaleUnit * (0.06 + Math.random() * 0.16),
(Math.random() - 0.5) * scaleUnit * 0.14,
1.65 + Math.random() * 1.0,
worldSize,
scaleUnit,
true
);
}
}
function initFromAssets() {
if (!assetLoader) return;
const tex = assetLoader.state.textures;
const zData = assetLoader.state.zones;
if (tex.godray_beam_alpha) {
rayUniforms.uMap.value = tex.godray_beam_alpha;
rayUniforms.uHasMap.value = 1.0;
}
if (zData && zData.zones) {
const z1 = zData.zones.layer_1_safe_sunlit;
const z2 = zData.zones.layer_2_open_water_light_risk;
const z3 = zData.zones.layer_3_deep_abyss;
if (z1?.water?.stops?.[0]?.color) pal.l1Top.set(z1.water.stops[0].color);
if (z1?.water?.stops?.[1]?.color) pal.l1Low.set(z1.water.stops[1].color);
if (z1?.fog?.color) pal.l1Fog.set(z1.fog.color);
if (z1?.fog?.linear_near_far_screens?.[1]) fogFarScreensL1 = z1.fog.linear_near_far_screens[1];
if (z1?.lights?.directional_sun?.color) pal.l1Sun.set(z1.lights.directional_sun.color);
if (z1?.lights?.hemisphere?.sky_color) pal.l1HemiSky.set(z1.lights.hemisphere.sky_color);
if (z1?.lights?.hemisphere?.ground_color) pal.l1HemiGnd.set(z1.lights.hemisphere.ground_color);
if (z2?.water?.stops?.[0]?.color) pal.l2Top.set(z2.water.stops[0].color);
if (z2?.water?.stops?.[1]?.color) pal.l2Low.set(z2.water.stops[1].color);
if (z2?.fog?.color) pal.l2Fog.set(z2.fog.color);
if (z2?.fog?.linear_near_far_screens?.[1]) fogFarScreensL2 = z2.fog.linear_near_far_screens[1];
if (z2?.lights?.directional_sun?.color) pal.l2Sun.set(z2.lights.directional_sun.color);
if (z2?.lights?.hemisphere?.sky_color) pal.l2HemiSky.set(z2.lights.hemisphere.sky_color);
if (z2?.lights?.hemisphere?.ground_color) pal.l2HemiGnd.set(z2.lights.hemisphere.ground_color);
if (z3?.water?.stops?.[0]?.color) pal.l3Top.set(z3.water.stops[0].color);
if (z3?.water?.stops?.[2]?.color) pal.l3Deep.set(z3.water.stops[2].color);
if (z3?.water?.stops?.[3]?.color) pal.l3Abyss.set(z3.water.stops[3].color);
if (z3?.fog?.deep?.color) pal.l3Fog.set(z3.fog.deep.color);
if (z3?.fog?.abyss?.color) pal.l3FogAbyss.set(z3.fog.abyss.color);
if (z3?.fog?.deep?.linear_near_far_screens?.[1]) fogFarScreensL3 = z3.fog.deep.linear_near_far_screens[1];
if (z3?.lights?.hemisphere?.sky_color) pal.l3HemiSky.set(z3.lights.hemisphere.sky_color);
if (z3?.lights?.hemisphere?.ground_color) pal.l3HemiGnd.set(z3.lights.hemisphere.ground_color);
if (z3?.lights?.rim_light?.color) pal.l3Rim.set(z3.lights.rim_light.color);
}
}
function setQuality(tierCfg) {
if (!tierCfg) return;
qualityParticleScale = tierCfg.particleScale ?? 1.0;
qualityGodRayCount = tierCfg.godRayCount ?? 6;
}
function setTitleMode(active) {
titleMode = Boolean(active);
}
function update(dt, state = {}) {
const safeDt = Math.min(0.05, Math.max(0.001, dt || 1 / 60));
time += safeDt;
waterUniforms.uTime.value = time;
const camX = state.camX ?? 0;
const camY = state.camY ?? -4;
const depthRaw = state.depthRaw ?? Math.max(0, -camY / UNIT_SCALE.depthMPerScreenHeight);
const verticalSpanM = Math.max(10, state.verticalSpanM ?? 16);
const blend = getDepthBlend(depthRaw);
const l1T = Math.max(0, Math.min(1, depthRaw / 1.6));
_cBg1.copy(pal.l1Top).lerp(pal.l1Low, l1T);
const l2T = Math.max(0, Math.min(1, (depthRaw - 1.6) / 1.2));
_cBg2.copy(pal.l2Top).lerp(pal.l2Low, l2T);
_cBg3.copy(pal.l3Top).lerp(pal.l3Deep, Math.min(1, blend.abyssT * 1.3)).lerp(pal.l3Abyss, Math.max(0, (blend.abyssT - 0.5) * 2));
_cBgOut.setRGB(
_cBg1.r * blend.l1 + _cBg2.r * blend.l2 + _cBg3.r * blend.l3,
_cBg1.g * blend.l1 + _cBg2.g * blend.l2 + _cBg3.g * blend.l3,
_cBg1.b * blend.l1 + _cBg2.b * blend.l2 + _cBg3.b * blend.l3
);
const airBlend = Math.max(0, Math.min(1, (camY + 0.5) / 4.0));
if (airBlend > 0) {
_cBgOut.lerp(_cSky, airBlend * 0.0); // EGL-66: leap-view water kept as bright/blue as the shallows
}
if (scene.background && scene.background.isColor) {
scene.background.copy(_cBgOut);
}
_cTmp.copy(pal.l3Fog).lerp(pal.l3FogAbyss, blend.abyssT);
_cFogOut.setRGB(
pal.l1Fog.r * blend.l1 + pal.l2Fog.r * blend.l2 + _cTmp.r * blend.l3,
pal.l1Fog.g * blend.l1 + pal.l2Fog.g * blend.l2 + _cTmp.g * blend.l3,
pal.l1Fog.b * blend.l1 + pal.l2Fog.b * blend.l2 + _cTmp.b * blend.l3
);
if (airBlend > 0) {
_cFogOut.lerp(_cSky, airBlend * 0.0); // EGL-66: leap-view fog kept near the shallows water color
}
const farScreens = fogFarScreensL1 * blend.l1 + fogFarScreensL2 * blend.l2 + fogFarScreensL3 * blend.l3;
const farWorldM = Math.max(24, farScreens * verticalSpanM);
const underwaterDensity = Math.max(0.0008, Math.min(0.022, 1.45 / farWorldM));
const finalDensity = underwaterDensity * (1 - airBlend * 0.78);
if (scene.fog && scene.fog.isFogExp2) {
scene.fog.color.copy(_cFogOut);
scene.fog.density = finalDensity;
}
if (lights) {
_cHemiSky.setRGB(
pal.l1HemiSky.r * blend.l1 + pal.l2HemiSky.r * blend.l2 + pal.l3HemiSky.r * blend.l3,
pal.l1HemiSky.g * blend.l1 + pal.l2HemiSky.g * blend.l2 + pal.l3HemiSky.g * blend.l3,
pal.l1HemiSky.b * blend.l1 + pal.l2HemiSky.b * blend.l2 + pal.l3HemiSky.b * blend.l3
);
_cHemiGnd.setRGB(
pal.l1HemiGnd.r * blend.l1 + pal.l2HemiGnd.r * blend.l2 + pal.l3HemiGnd.r * blend.l3,
pal.l1HemiGnd.g * blend.l1 + pal.l2HemiGnd.g * blend.l2 + pal.l3HemiGnd.g * blend.l3,
pal.l1HemiGnd.b * blend.l1 + pal.l2HemiGnd.b * blend.l2 + pal.l3HemiGnd.b * blend.l3
);
lights.hemi.color.copy(_cHemiSky);
lights.hemi.groundColor.copy(_cHemiGnd);
lights.hemi.color.lerp(_cWhite, 0.25 * blend.l1);
lights.hemi.intensity = 1.7 * blend.l1 + 1.0 * blend.l2 + 0.5 * blend.l3 + airBlend * 0.25;
_cSun.copy(pal.l1Sun).lerp(pal.l2Sun, blend.l2);
lights.sun.color.copy(_cSun);
lights.sun.intensity = Math.max(0.05, 2.8 * blend.l1 + 1.35 * blend.l2 + 0.2 * blend.l3 + airBlend * 0.45);
lights.rim.color.copy(_cRimL1).lerp(pal.l3Rim, Math.min(1, blend.l2 * 0.5 + blend.l3));
lights.rim.intensity = 1.05 * blend.l1 + 0.7 * blend.l2 + 0.4 * blend.l3;
if (scene.environment && 'environmentIntensity' in scene) {
scene.environmentIntensity = 1.0 * blend.l1 + 0.6 * blend.l2 + 0.25 * blend.l3;
}
}
// Expand the horizon backdrop as the shark grows, especially for the tanker finale.
const backdropScale = Math.max(1.0, verticalSpanM / 60.0);
skyMesh.scale.setScalar(backdropScale);
skyMesh.position.set(camX, 450 * backdropScale, -380 * backdropScale);
skyMesh.visible = camY > -0.6;
// Challenge Stages 1-6 subtle lighting mood accents on top of the continuous vertical depth system
if (!titleMode && state.modeId === 'challenge' && state.stageId) {
  const stageTint = [
    null,
    [0.02, 0.05, 0.02],   // Stage 1: bright tropical turquoise-gold
    [0.00, 0.03, 0.06],   // Stage 2: crisp coastal azure
    [0.04, -0.02, 0.03],  // Stage 3: volcanic twilight indigo-amber
    [-0.02, 0.01, 0.05],  // Stage 4: moody deep-gate teal-violet
    [0.02, 0.03, 0.08],   // Stage 5: bioluminescent abyssal cyan-violet
    [-0.03, -0.01, 0.04], // Stage 6: dramatic storm-blue tanker finale
  ][Math.max(1, Math.min(6, Math.floor(state.stageId)))];
  if (stageTint) {
    _cBgOut.r = Math.max(0, Math.min(1, _cBgOut.r + stageTint[0] * 0.5));
    _cBgOut.g = Math.max(0, Math.min(1, _cBgOut.g + stageTint[1] * 0.5));
    _cBgOut.b = Math.max(0, Math.min(1, _cBgOut.b + stageTint[2] * 0.5));
    if (scene.background && scene.background.isColor) scene.background.copy(_cBgOut);
    _cFogOut.r = Math.max(0, Math.min(1, _cFogOut.r + stageTint[0] * 0.4));
    _cFogOut.g = Math.max(0, Math.min(1, _cFogOut.g + stageTint[1] * 0.4));
    _cFogOut.b = Math.max(0, Math.min(1, _cFogOut.b + stageTint[2] * 0.4));
    if (scene.fog && scene.fog.isFogExp2) scene.fog.color.copy(_cFogOut);
  }
}
const surfaceFade = titleMode ? 0.65 : Math.max(0, Math.min(1, blend.l1 * 1.0 + blend.l2 * 0.08));
waterMesh.visible = camY >= -0.8 || surfaceFade > 0.015;
waterMesh.position.x = camX;
waterMesh.scale.set(backdropScale, 1, backdropScale);
waterUniforms.uScale.value = Math.max(1.0, verticalSpanM / 12.0);
waterUniforms.uDeep.value = titleMode ? 0.0 : blend.l3 * 0.85;
waterUniforms.uFogColor.value.copy(_cFogOut);
waterUniforms.uFogDensity.value = finalDensity;
waterUniforms.uSurfaceFade.value = surfaceFade;
// Update endless-bottom artistic depth scenery (NEVER stripped by quality tier)
depthScenery.update(safeDt, {
  camX,
  camY,
  camZ: state.camZ,
  depthRaw,
  verticalSpanM,
  blend,
  fogColor: _cFogOut,
  titleMode,
  stageId: state.stageId || 1,
  modeId: state.modeId || 'freeplay',
});
const rayOpacity = (0.18 * blend.l1 + 0.08 * blend.l2) * Math.max(0, 1 - airBlend * 2.2) * (titleMode ? 0.85 : 1.0);
const activeRays = rayOpacity > 0.015 ? Math.min(MAX_RAYS, qualityGodRayCount) : 0;
rayInst.count = activeRays;
rayInst.visible = activeRays > 0;
rayUniforms.uOpacity.value = rayOpacity;
if (activeRays > 0) {
for (let i = 0; i < activeRays; i++) {
const spread = titleMode
? (i < activeRays / 2 ? -12 - i * 4.2 : 12 + (i - activeRays / 2) * 4.2)
: ((i - (activeRays - 1) * 0.5) * (verticalSpanM * 0.38));
const sway = Math.sin(time * 0.65 + i * 1.3) * 1.4;
_pos.set(camX + spread + sway, -0.2, -16 - (i % 3) * 7);
_euler.set(0, 0, -0.14 + Math.sin(time * 0.4 + i) * 0.03);
_quat.setFromEuler(_euler);
const sScale = Math.max(1.0, verticalSpanM / 18);
_scl.set(sScale, sScale, 1);
_mat4.compose(_pos, _quat, _scl);
rayInst.setMatrixAt(i, _mat4);
}
rayInst.instanceMatrix.needsUpdate = true;
}
{
bgFish.visible = true;
{
const fSpanX = Math.max(60, verticalSpanM * 3.2);
const fSpanY = Math.max(26, verticalSpanM * 1.4);
for (let i = 0; i < BG_FISH_COUNT; i++) {
bgFx[i] += bgFvx[i] * safeDt;
const half = fSpanX * 0.5;
if (bgFx[i] > half) bgFx[i] -= fSpanX;
if (bgFx[i] < -half) bgFx[i] += fSpanX;
const sIdx = i % SCHOOLS;
let fy = camY + bgSchoolY[sIdx] * fSpanY * 0.8 + bgFy[i] + Math.sin(time * 0.7 + bgFphase[i]) * 0.35;
if (fy > -1.0) fy = -1.0;
let wx = bgFx[i] + camX * (1 - bgFpar[i]);
let rel = wx - camX;
if (rel > half) { bgFx[i] -= fSpanX; wx -= fSpanX; }
if (rel < -half) { bgFx[i] += fSpanX; wx += fSpanX; }
const dir = bgFvx[i] >= 0 ? 1 : -1;
const sway = Math.sin(time * 6.0 + bgFphase[i]) * 0.18;
_pos.set(wx, fy, bgFz[i]);
_euler.set(0, dir > 0 ? 0 : Math.PI, sway * dir, 'YXZ');
_quat.setFromEuler(_euler);
const depthScale = 1.0 + (-bgFz[i] - 18) * 0.025;
_scl.set(bgFsize[i] * depthScale, bgFsize[i] * depthScale, 1);
_mat4.compose(_pos, _quat, _scl);
bgFish.setMatrixAt(i, _mat4);
}

bgFish.instanceMatrix.needsUpdate = true;
}
}
{
const glowT = Math.max(0, Math.min(1, (depthRaw - 2.9) / 0.8));
const glowFade = glowT * glowT * (3 - 2 * glowT);
const showGlow = !titleMode && glowFade > 0.01;
glowFish.visible = showGlow;
glowFishMat.opacity = showGlow ? 0.35 + 0.55 * glowFade : 0;
if (showGlow) {
const gSpanX = Math.max(70, verticalSpanM * 3.6);
const gSpanY = Math.max(22, verticalSpanM * 1.15);
for (let i = 0; i < GLOW_FISH_COUNT; i++) {
glowX[i] += glowVx[i] * safeDt;
const half = gSpanX * 0.5;
if (glowX[i] > half) glowX[i] -= gSpanX;
if (glowX[i] < -half) glowX[i] += gSpanX;
let fy = camY + glowY[i] * (gSpanY / 22) + Math.sin(time * 0.45 + glowPhase[i]) * 0.28;
if (fy > -2.0) fy = -2.0;
let wx = glowX[i] + camX * (1 - glowPar[i]);
let rel = wx - camX;
if (rel > half) { glowX[i] -= gSpanX; wx -= gSpanX; }
if (rel < -half) { glowX[i] += gSpanX; wx += gSpanX; }
const dir = glowVx[i] >= 0 ? 1 : -1;
const sway = Math.sin(time * 3.2 + glowPhase[i]) * 0.12;
_pos.set(wx, fy, glowZ[i]);
_euler.set(0, dir > 0 ? 0 : Math.PI, sway * dir, 'YXZ');
_quat.setFromEuler(_euler);
_scl.set(glowSize[i], glowSize[i], 1);
_mat4.compose(_pos, _quat, _scl);
glowFish.setMatrixAt(i, _mat4);
}
glowFish.instanceMatrix.needsUpdate = true;
}
}

const spanX = Math.max(36, verticalSpanM * 2.2);
const spanY = Math.max(26, verticalSpanM * 1.4);
for (let i = 0; i < AMB_COUNT; i++) {
const o = i * 3;
let px = ambPositions[o + 0] + ambVel[o + 0] * safeDt;
let py = ambPositions[o + 1] + ambVel[o + 1] * safeDt;
if (px < camX - spanX * 0.5) px += spanX;
if (px > camX + spanX * 0.5) px -= spanX;
if (py > Math.min(-0.3, camY + spanY * 0.5)) py = camY - spanY * 0.5;
if (py < camY - spanY * 0.55) py = Math.min(-0.5, camY + spanY * 0.45);
ambPositions[o + 0] = px;
ambPositions[o + 1] = py;
}
ambAttr.needsUpdate = true;
ambMat.opacity = (0.45 * (1 - airBlend * 0.9)) * qualityParticleScale;
let anyBurst = false;
for (let i = 0; i < BURST_MAX; i++) {
if (burstLife[i] <= 0) continue;
anyBurst = true;
burstLife[i] -= safeDt;
const o = i * 3;
if (burstLife[i] <= 0) {
burstPos[o + 1] = 1e6;
} else {
burstVel[o + 1] += burstGravity[i] * safeDt;
burstPos[o + 0] += burstVel[o + 0] * safeDt;
burstPos[o + 1] += burstVel[o + 1] * safeDt;
burstPos[o + 2] += burstVel[o + 2] * safeDt;
}
}
if (anyBurst) burstAttr.needsUpdate = true;
lastVerticalSpanM = verticalSpanM;
if (typeof window !== 'undefined') {
const dpr = Math.min(2.0, window.devicePixelRatio || 1.0);
const vh = Math.max(320, window.innerHeight || 412);
wakeUniforms.uPointScale.value = vh * dpr * 0.72;
}
if (!titleMode) {
const pState = state.player || state.shark || null;
if (!cachedPlayerNode || !cachedPlayerNode.parent) {
cachedPlayerNode = scene.getObjectByName('SA_PlayerShark') || null;
}
let sx = null;
let sy = null;
let sz = 0;
let sLen = Math.max(1.2, verticalSpanM * 0.24);
let sDirX = lastSharkFacing;
let sSpeed = 0;
const explicitBoostProvided = Boolean(
(pState && (pState.boostActive !== undefined || pState.boost !== undefined || pState.isBoosting !== undefined)) ||
state.boostActive !== undefined || state.isBoosting !== undefined
);
let sBoost = explicitBoostProvided
? Boolean((pState && (pState.boostActive || pState.boost || pState.isBoosting)) || state.boostActive || state.isBoosting)
: (time <= wakeBoostingUntil);
if (explicitBoostProvided) {
lastKnownBoostFlag = sBoost;
if (!sBoost) wakeBoostingUntil = -1;
}
if (pState) {
sx = pState.x ?? 0;
sy = pState.y ?? -4;
sz = pState.z ?? 0;
if (pState.lengthM || pState.lenM) sLen = Math.max(0.8, pState.lengthM ?? pState.lenM);
const vxP = pState.vx ?? 0;
const vyP = pState.vy ?? 0;
sSpeed = Math.hypot(vxP, vyP);
if (Math.abs(vxP) > 0.2) sDirX = vxP >= 0 ? 1 : -1;
else if (pState.facing !== undefined) sDirX = pState.facing < 0 ? -1 : 1;
} else if (cachedPlayerNode && cachedPlayerNode.visible) {
sx = cachedPlayerNode.position.x;
sy = cachedPlayerNode.position.y;
sz = cachedPlayerNode.position.z;
const cosYaw = Math.cos(cachedPlayerNode.rotation.y);
if (Math.abs(cosYaw) > 0.15) sDirX = cosYaw >= 0 ? 1 : -1;
if (lastSharkX !== null && safeDt > 0) {
const dvx = (sx - lastSharkX) / safeDt;
const dvy = (sy - lastSharkY) / safeDt;
sSpeed = Math.hypot(dvx, dvy);
if (Math.abs(dvx) > 0.35) sDirX = dvx >= 0 ? 1 : -1;
}
const nodeLen = Math.max(1.0, (cachedPlayerNode.scale.x || 1.0) * 4.5);
sLen = Math.max(nodeLen, verticalSpanM * 0.20);
}
if (sx !== null && sy !== null) {
lastSharkX = sx;
lastSharkY = sy;
lastSharkFacing = sDirX;
if (sBoost && sy < -0.15) {
const rate = 48.0 * qualityParticleScale;
wakeEmitAccum += safeDt * rate;
if (wakeEmitAccum >= 1.0) {
const emitCount = Math.min(6, Math.floor(wakeEmitAccum));
wakeEmitAccum -= emitCount;
emitWakeCluster(sx, sy, sz, sDirX, sLen, sSpeed, true, emitCount);
}
} else {
wakeEmitAccum = 0;
}
}
}
let anyWake = false;
const hDrag = Math.exp(-1.12 * safeDt);
for (let i = 0; i < WAKE_MAX; i++) {
if (wakeLife[i] <= 0) continue;
anyWake = true;
wakeLife[i] -= safeDt;
const o = i * 3;
if (wakeLife[i] <= 0 || wakePos[o + 1] >= -0.12) {
wakeLife[i] = 0;
wakePos[o + 1] = 1e6;
wakeAlphaAttrArr[i] = 0;
continue;
}
const su = wakeScaleUnit[i] || 3.8;
wakeVel[o + 0] *= hDrag;
wakeVel[o + 2] *= hDrag;
wakeVel[o + 1] = Math.min(su * 1.15, wakeVel[o + 1] + su * 0.52 * safeDt);
const wobble = Math.sin(time * 5.2 + wakePhase[i]) * su * 0.08 * safeDt;
wakePos[o + 0] += wakeVel[o + 0] * safeDt;
wakePos[o + 1] += wakeVel[o + 1] * safeDt;
wakePos[o + 2] += wakeVel[o + 2] * safeDt + wobble;
const lifeT = 1.0 - (wakeLife[i] / Math.max(0.01, wakeMaxLife[i]));
const fadeIn = Math.min(1.0, lifeT * 10.0);
const fadeOut = Math.max(0.0, 1.0 - Math.max(0.0, (lifeT - 0.55) / 0.45));
const peakAlpha = wakeBoostAttrArr[i] > 0.5 ? 0.98 : 0.88;
wakeAlphaAttrArr[i] = fadeIn * fadeOut * peakAlpha * (1.0 - airBlend * 0.7);
wakeSizeAttrArr[i] = wakeBaseSize[i] * (0.88 + 0.32 * lifeT);
}
if (anyWake) {
wakePosAttr.needsUpdate = true;
wakeSizeAttr.needsUpdate = true;
wakeAlphaAttr.needsUpdate = true;
wakeBoostAttr.needsUpdate = true;
}
if (!titleMode && camY < 0.8) {
fgSpawnTimer -= safeDt;
if (fgSpawnTimer <= 0) {
fgSpawnTimer = 2.0 + Math.random() * 2.0;
spawnForegroundBubble(camX, camY, verticalSpanM, 1.0);
if (Math.random() < 0.3) {
spawnForegroundBubble(camX, camY, verticalSpanM, 0.65);
}
}
}
let anyFg = false;
const fgTopCut = Math.min(-0.15, camY + verticalSpanM * 0.72);
for (let i = 0; i < FG_MAX; i++) {
if (fgLife[i] <= 0) continue;
anyFg = true;
fgLife[i] -= safeDt;
const o = i * 3;
if (fgLife[i] <= 0 || fgPos[o + 1] >= fgTopCut) {
fgLife[i] = 0;
fgPos[o + 1] = 1e6;
fgAlphaArr[i] = 0;
continue;
}
fgPos[o + 0] += (fgVel[o + 0] + Math.sin(time * 2.2 + fgPhase[i]) * 0.45) * safeDt;
fgPos[o + 1] += fgVel[o + 1] * safeDt;
const lifeT = 1.0 - (fgLife[i] / Math.max(0.01, fgMaxLife[i]));
const fadeIn = Math.min(1.0, lifeT * 6.0);
const fadeOut = Math.max(0.0, 1.0 - Math.max(0.0, (lifeT - 0.72) / 0.28));
fgAlphaArr[i] = fadeIn * fadeOut * 0.64 * (1.0 - airBlend * 0.8);
}
if (anyFg) {
fgPosAttr.needsUpdate = true;
fgSizeAttr.needsUpdate = true;
fgAlphaAttr.needsUpdate = true;
}
}
function dispose() {
depthScenery.dispose();
scene.remove(root);
skyGeo.dispose();
skyMat.dispose();
waterGeo.dispose();
waterMat.dispose();
bgFishGeo.dispose();
bgFishMat.dispose();
bgFish.dispose();
rayGeo.dispose();
rayMat.dispose();
ambGeo.dispose();
ambMat.dispose();
burstGeo.dispose();
burstMat.dispose();
wakeGeo.dispose();
wakeMat.dispose();
fgGeo.dispose();
fgMat.dispose();
if (bubbleTex) bubbleTex.dispose();
}
return {
root,
initFromAssets,
setQuality,
setTitleMode,
emitSplash,
emitChomp,
emitBubbles,
update,
dispose,
};
}

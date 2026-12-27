import * as THREE from '../../vendor/three/three.module.min.js';
import { PERF_BUDGET } from '../config/depth-config.js';
export function createRenderer(canvas, opts = {}) {
if (!canvas) {
throw new Error('createRenderer requires a canvas element');
}
const renderer = new THREE.WebGLRenderer({
canvas,
antialias: opts.antialias !== false,
alpha: false,
powerPreference: 'high-performance',
preserveDrawingBuffer: Boolean(opts.preserveDrawingBuffer),
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = opts.exposure ?? 1.3;
renderer.shadowMap.enabled = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2FB6DC');
scene.fog = new THREE.FogExp2('#4FA9CF', 0.004);
const initialW = Math.max(1, opts.width || canvas.clientWidth || canvas.width || window.innerWidth || 844);
const initialH = Math.max(1, opts.height || canvas.clientHeight || canvas.height || window.innerHeight || 390);
const camera = new THREE.PerspectiveCamera(opts.fov ?? 48, initialW / initialH, 0.2, 1800);
camera.position.set(0, -4, 18);
camera.lookAt(0, -4, 0);
const hemiLight = new THREE.HemisphereLight(0xb8f0ff, 0x2d6e82, 1.55);
hemiLight.name = 'SA_HemiLight';
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff6e0, 2.6);
sunLight.name = 'SA_SunLight';
sunLight.position.set(6, 14, 16);
sunLight.castShadow = false;
scene.add(sunLight);
const rimLight = new THREE.DirectionalLight(0x9fdcf0, 1.05);
rimLight.name = 'SA_RimLight';
rimLight.position.set(-8, -4, 12);
rimLight.castShadow = false;
scene.add(rimLight);
const lights = { hemi: hemiLight, sun: sunLight, rim: rimLight };
let envRT = null;
function buildUnderwaterEnvironment() {
if (typeof document === 'undefined') return;
let srcTex = null;
let pmrem = null;
try {
const W = 128, H = 64;
const c = document.createElement('canvas');
c.width = W; c.height = H;
const g = c.getContext('2d');
const grad = g.createLinearGradient(0, 0, 0, H);
grad.addColorStop(0.0, '#B8F2FF');
grad.addColorStop(0.22, '#38B6D8');
grad.addColorStop(0.55, '#166890');
grad.addColorStop(1.0, '#2A5866');
g.fillStyle = grad;
g.fillRect(0, 0, W, H);
const sun = g.createRadialGradient(W * 0.55, 2, 1, W * 0.55, 2, W * 0.28);
sun.addColorStop(0, 'rgba(255,252,235,0.95)');
sun.addColorStop(0.35, 'rgba(220,248,255,0.45)');
sun.addColorStop(1, 'rgba(184,242,255,0)');
g.fillStyle = sun;
g.fillRect(0, 0, W, H * 0.5);
srcTex = new THREE.CanvasTexture(c);
srcTex.mapping = THREE.EquirectangularReflectionMapping;
srcTex.colorSpace = THREE.SRGBColorSpace;
pmrem = new THREE.PMREMGenerator(renderer);
envRT = pmrem.fromEquirectangular(srcTex);
scene.environment = envRT.texture;
if ('environmentIntensity' in scene) scene.environmentIntensity = 1.0;
} catch (err) {
envRT = null;
} finally {
if (pmrem) pmrem.dispose();
if (srcTex) srcTex.dispose();
}
}
buildUnderwaterEnvironment();
let qualityTier = Math.max(0, Math.min(PERF_BUDGET.QUALITY_TIERS.length - 1, opts.qualityTier ?? 0));
let currentWidth = initialW;
let currentHeight = initialH;
let currentDpr = 1;
let smoothedFps = 60;
let disposed = false;
const qualityListeners = new Set();
const resizeListeners = new Set();
function getTierConfig() {
return PERF_BUDGET.QUALITY_TIERS[qualityTier] || PERF_BUDGET.QUALITY_TIERS[0];
}
function applyPixelRatio() {
const devDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
const tierCfg = getTierConfig();
const cap = opts.dprCap != null ? Math.min(opts.dprCap, tierCfg.dprCap) : tierCfg.dprCap;
currentDpr = Math.max(0.5, Math.min(devDpr, cap));
renderer.setPixelRatio(currentDpr);
}
function resize(width, height) {
if (disposed) return;
const w = Math.max(1, Math.round(width || window.innerWidth || document.documentElement.clientWidth || 844));
const h = Math.max(1, Math.round(height || window.innerHeight || document.documentElement.clientHeight || 390));
canvas.style.width = w + 'px';
canvas.style.height = h + 'px';
canvas.style.left = '0px';
canvas.style.top = '0px';
currentWidth = w;
currentHeight = h;
applyPixelRatio();
renderer.setSize(w, h, false);
camera.aspect = w / h;
camera.updateProjectionMatrix();
for (const fn of resizeListeners) {
try { fn(w, h, currentDpr); } catch (_) {}
}
}
function setQualityTier(tier) {
const clamped = Math.max(0, Math.min(PERF_BUDGET.QUALITY_TIERS.length - 1, Math.round(Number(tier) || 0)));
if (clamped === qualityTier) return getTierConfig();
qualityTier = clamped;
applyPixelRatio();
renderer.setSize(currentWidth, currentHeight, false);
const cfg = getTierConfig();
for (const fn of qualityListeners) {
try { fn(clamped, cfg); } catch (_) {}
}
return cfg;
}
function recordFrameDt(dt) {
if (dt > 0.0005 && dt < 0.5) {
const instFps = 1 / dt;
smoothedFps = smoothedFps * 0.9 + instFps * 0.1;
}
}
function renderFrame(dt = 1 / 60) {
if (disposed) return;
recordFrameDt(dt);
renderer.render(scene, camera);
}
function getPerfStats() {
const r = renderer.info.render;
const m = renderer.info.memory;
const calls = r.calls || 0;
const triangles = r.triangles || 0;
return {
calls,
triangles,
points: r.points || 0,
lines: r.lines || 0,
geometries: m.geometries || 0,
textures: m.textures || 0,
dpr: currentDpr,
width: currentWidth,
height: currentHeight,
qualityTier,
fps: Math.round(smoothedFps * 10) / 10,
lights: 3,
shadowMaps: 0,
ao: false,
budgetOk: calls <= PERF_BUDGET.maxDrawCalls && triangles <= PERF_BUDGET.targetTrisMax,
};
}
resize(initialW, initialH);
let ro = null;
let orientTimer = null;
const onWindowResize = () => resize();
const onOrientChange = () => {
resize();
if (orientTimer) clearTimeout(orientTimer);
orientTimer = setTimeout(() => resize(), 120);
};
if (typeof ResizeObserver !== 'undefined') {
const observeTarget = canvas.parentElement || canvas;
if (observeTarget) {
ro = new ResizeObserver((entries) => {
for (const entry of entries) {
resize();
}
});
ro.observe(observeTarget);
}
}
if (typeof window !== 'undefined') {
window.addEventListener('resize', onWindowResize, { passive: true });
window.addEventListener('orientationchange', onOrientChange, { passive: true });
if (window.visualViewport) window.visualViewport.addEventListener('resize', onWindowResize, { passive: true });
}
function onQualityChange(fn) {
qualityListeners.add(fn);
return () => qualityListeners.delete(fn);
}
function onResize(fn) {
resizeListeners.add(fn);
return () => resizeListeners.delete(fn);
}
function dispose() {
if (disposed) return;
disposed = true;
if (ro) {
ro.disconnect();
ro = null;
}
if (orientTimer) {
clearTimeout(orientTimer);
orientTimer = null;
}
if (typeof window !== 'undefined') {
window.removeEventListener('resize', onWindowResize);
window.removeEventListener('orientationchange', onOrientChange);
if (window.visualViewport) window.visualViewport.removeEventListener('resize', onWindowResize);
}
qualityListeners.clear();
resizeListeners.clear();
if (envRT) {
if (scene.environment === envRT.texture) scene.environment = null;
envRT.dispose();
envRT = null;
}
renderer.dispose();
}
return {
renderer,
scene,
camera,
lights,
resize,
setQualityTier,
getTierConfig,
renderFrame,
getPerfStats,
onQualityChange,
onResize,
dispose,
};
}

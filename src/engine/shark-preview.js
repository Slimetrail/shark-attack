import * as THREE from '../../vendor/three/three.module.min.js';
import { createArticulatedShark } from './shark-rig.js';
export function createSharkPreview(renderer, sourceCanvas) {
let scene = null, camera = null, current = null, currentKey = null, time = 0, failed = false;
function clear() {
if (!current) return;
scene.remove(current.object);
const geos = new Set();
current.object.traverse((o) => { if (o.geometry) geos.add(o.geometry); });
if (!current.isMeshy) for (const g of geos) g.dispose();
if (current.isMeshy) {
const mats = new Set();
current.object.traverse((o) => { if (o.material) mats.add(o.material); });
for (const m of mats) m.dispose();
} else if (current.material) current.material.dispose();
current = null;
}
return function renderPreview(target, key, dt) {
if (failed || !target || !key || !target.clientWidth || !target.clientHeight) return;
try {
if (!scene) {
scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xd9f6ff, 0x31566b, 2.2));
const light = new THREE.DirectionalLight(0xffffff, 2.8);
light.position.set(3, 5, 8);
scene.add(light);
camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
}
if (currentKey !== key || !current) {
clear();
current = createArticulatedShark(key);
currentKey = key;
scene.add(current.object);
}
time += dt;
current.setJaw(0.5 - 0.5 * Math.cos(time * 1.8));
current.object.rotation.set(0, -0.35 + Math.sin(time * 0.65) * 0.45, 0);
const dpr = Math.min(2, window.devicePixelRatio || 1);
const tw = Math.max(1, Math.round(target.clientWidth * dpr));
const th = Math.max(1, Math.round(target.clientHeight * dpr));
if (target.width !== tw || target.height !== th) {
target.width = tw;
target.height = th;
}
const sw = sourceCanvas.width, sh = sourceCanvas.height;
const aspect = tw / th;
let cw = sw, ch = Math.round(sw / aspect);
if (ch > sh) { ch = sh; cw = Math.round(sh * aspect); }
const x = Math.floor((sw - cw) / 2), y = Math.floor((sh - ch) / 2);
camera.aspect = cw / Math.max(1, ch);
const distance = Math.max(3.6, 2.30 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
camera.position.set(0, 0.15, distance);
camera.lookAt(0, -0.1, 0);
camera.updateProjectionMatrix();
const pr = renderer.getPixelRatio();
const oldClear = renderer.getClearColor(new THREE.Color());
const oldAlpha = renderer.getClearAlpha();
renderer.setViewport(x / pr, y / pr, cw / pr, ch / pr);
renderer.setScissor(x / pr, y / pr, cw / pr, ch / pr);
renderer.setScissorTest(true);
renderer.setClearColor(0x0b3850, 1);
renderer.clear();
renderer.render(scene, camera);
const ctx = target.getContext('2d');
ctx.drawImage(sourceCanvas, x, sh - y - ch, cw, ch, 0, 0, tw, th);
renderer.setScissorTest(false);
renderer.setViewport(0, 0, sw / pr, sh / pr);
renderer.setClearColor(oldClear, oldAlpha);
} catch (err) {
failed = true;
console.warn('[SharkAttack] Preview unavailable:', err);
renderer.setScissorTest(false);
target.parentElement && target.parentElement.classList.add('hide');
}
};
}

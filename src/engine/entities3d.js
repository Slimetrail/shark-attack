import * as THREE from '../../vendor/three/three.module.min.js';
import { SHARK_SPECIES_BY_KEY, SCALE_LADDER } from '../config/depth-config.js';
import { createArticulatedShark, SHARK_DESIGNS } from './shark-rig.js';
import { applySharkSkin, sharkSkinCacheKey, copySharkJawVisibility } from './shark-skin.js';
import { createPerson, createVessel, createBuoy } from './surface-props.js';
export const SPECIES_TO_ARCHETYPE = Object.freeze({
white: 'shark_great_white',
tiger: 'shark_tiger',
mako: 'shark_great_white',
bull: 'shark_great_white',
blacktip: 'shark_great_white',
reef: 'shark_great_white',
lemon: 'shark_great_white',
whitetip: 'shark_great_white',
hammer: 'shark_hammerhead',
thresher: 'shark_thresher',
blue: 'shark_thresher',
whale: 'shark_whale',
megamouth: 'shark_whale',
nurse: 'shark_whale',
greenland: 'shark_whale',
goblin: 'shark_goblin',
sixgill: 'shark_goblin',
cookie: 'shark_goblin',
frilled: 'shark_goblin',
lantern: 'shark_goblin',
megalodon: 'shark_megalodon',
meg: 'shark_megalodon',
});
const UNMODIFIED_HERO_SPECIES = new Set(['white', 'hammer', 'thresher', 'whale', 'goblin', 'tiger', 'megalodon', 'meg']);
const ARCHETYPE_KEYS = [
'shark_great_white',
'shark_hammerhead',
'shark_thresher',
'shark_whale',
'shark_goblin',
'shark_tiger',
'shark_megalodon',
];
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _euler = new THREE.Euler();
const TRI_BUDGET_TARGET = 115000;
const TRI_CAND_MAX = 512;
const _candMode = new Uint8Array(TRI_CAND_MAX);
const _candPool = new Int16Array(TRI_CAND_MAX);
const _candSlot = new Int16Array(TRI_CAND_MAX);
const _candTier = new Uint8Array(TRI_CAND_MAX);
const _candTris = new Float32Array(TRI_CAND_MAX);
const _candDist = new Float32Array(TRI_CAND_MAX);
const _candDrop = new Uint8Array(TRI_CAND_MAX);
const _candOrder = new Int16Array(TRI_CAND_MAX);
function geometryTris(g) {
if (!g) return 0;
const n = g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0);
const start = g.drawRange ? g.drawRange.start : 0;
const cnt = g.drawRange && Number.isFinite(g.drawRange.count) ? Math.min(n - start, g.drawRange.count) : (n - start);
return Math.max(0, Math.floor(cnt / 3));
}
function materialPassMul(m) {
if (!m) return 1;
if (Array.isArray(m)) {
let mx = 1;
for (let i = 0; i < m.length; i++) { const v = materialPassMul(m[i]); if (v > mx) mx = v; }
return mx;
}
return (m.transparent === true && m.side === THREE.DoubleSide && m.forceSinglePass !== true) ? 2 : 1;
}
function subtreeTris(o) {
if (!o.visible) return 0;
let t = 0;
if (o.isMesh && !o.isPoints && !o.isLine) {
const gt = geometryTris(o.geometry) * materialPassMul(o.material);
t += o.isInstancedMesh ? gt * o.count : gt;
}
const ch = o.children;
for (let i = 0; i < ch.length; i++) t += subtreeTris(ch[i]);
return t;
}
export const SWIM_MODES = Object.freeze({
TAIL_S_CURVE: 'tail_s_curve',
FLIPPER_FLAP: 'flipper_flap',
TENTACLE_PULSE: 'tentacle_pulse',
MANTA_GLIDE: 'manta_glide',
CETACEAN_FLUKE: 'cetacean_fluke',
});
export const SWIM_MODE_BY_KIND = Object.freeze({
player_shark: 'tail_s_curve',
enemy_shark: 'tail_s_curve',
prey_school_fish: 'tail_s_curve',
prey_tuna: 'tail_s_curve',
predator_anglerfish: 'tail_s_curve',
predator_orca: 'tail_s_curve',
ichthyosaur: 'tail_s_curve',
mosasaur: 'tail_s_curve',
plankton: 'tail_s_curve',
prey_turtle: 'flipper_flap',
plesiosaur: 'flipper_flap',
deep_critter: 'tentacle_pulse',
octopus: 'tentacle_pulse',
prey_octopus: 'tentacle_pulse',
predator_ichthyosaur: 'tail_s_curve',
predator_mosasaur: 'tail_s_curve',
predator_plesiosaur: 'flipper_flap',
deep_giant_manta: 'manta_glide',
deep_giant_squid: 'tentacle_pulse',
deep_sperm_whale: 'cetacean_fluke',
deep_blue_whale: 'cetacean_fluke',
});
const INST_PHASE_GLSL = `
#ifdef USE_INSTANCING
saInstPhase = fract(sin(float(gl_InstanceID) * 12.9898 + 78.233) * 43758.5453) * 6.2831853;
#endif`
const SWIM_GLSL = {
tail_s_curve: `
float bodyT = clamp((uHalfLen - transformed.x) / max(0.01, uHalfLen * 2.0), 0.0, 1.0);
float wavePhase = uSwimTime * uSwimSpeed - bodyT * 4.4 + saInstPhase;
// Tail-heavy envelope: steady head with a subtle counter-yaw, sinuous mid-body and caudal whip
float lateral = sin(wavePhase) * (uSwimAmp * uHalfLen) * (0.04 + 0.96 * pow(bodyT, 1.65));
lateral -= sin(uSwimTime * uSwimSpeed + saInstPhase) * (uSwimAmp * uHalfLen) * 0.06 * (1.0 - smoothstep(0.0, 0.35, bodyT));
transformed.z += lateral;`,
flipper_flap: `
float spanT = clamp(abs(transformed.z) / max(0.01, uHalfLen * 1.26), 0.0, 1.0);
float flapPhase = uSwimTime * uSwimSpeed + saInstPhase;
// Turtle flippers droop outward; flap grows from the shell edge to the flipper tips (both sides together)
float flapMask = smoothstep(0.30, 1.0, spanT);
transformed.y += sin(flapPhase) * (uSwimAmp * uHalfLen) * 1.6 * flapMask * flapMask;
// Gentle body bob in counter-phase keeps the stroke readable
transformed.y -= sin(flapPhase) * (uSwimAmp * uHalfLen) * 0.25 * (1.0 - flapMask);`,
tentacle_pulse: `
float bodyT = clamp((uHalfLen - transformed.x) / max(0.01, uHalfLen * 2.0), 0.0, 1.0);
float pulsePhase = uSwimTime * uSwimSpeed + saInstPhase;
float pulse = sin(pulsePhase);
// Mantle contraction/expansion (radial in Y/Z), strongest on the leading half
float mantle = 1.0 - smoothstep(0.15, 0.7, bodyT);
transformed.y += transformed.y * pulse * uSwimAmp * 1.4 * mantle;
transformed.z += transformed.z * pulse * uSwimAmp * 1.4 * mantle;
// Trailing tentacle wave toward -X
float trail = pow(bodyT, 1.5);
transformed.y += sin(pulsePhase * 1.15 - bodyT * 5.0) * (uSwimAmp * uHalfLen) * 0.9 * trail;
transformed.z += cos(pulsePhase * 1.15 - bodyT * 5.0) * (uSwimAmp * uHalfLen) * 0.5 * trail;
// Jet pulse pushes the mantle forward slightly
transformed.x += pulse * (uSwimAmp * uHalfLen) * 0.2 * mantle;`,
manta_glide: `
float mBodyT = clamp((uHalfLen - transformed.x) / max(0.01, uHalfLen * 2.0), 0.0, 1.0);
// Spanwise Z wing-flapping wave (manifest_p4: wingspan +/-3.486 m ~ 1.124 * uHalfLen, x in [-0.58, 2.27])
float wingSpanT = clamp(abs(transformed.z) / max(0.01, uHalfLen * 1.12), 0.0, 1.0);
float wingMask = smoothstep(0.10, 0.95, wingSpanT) * smoothstep(-0.22, 0.05, transformed.x / max(0.01, uHalfLen));
float glidePhase = uSwimTime * uSwimSpeed + saInstPhase;
float wingWave = sin(glidePhase - wingSpanT * 1.85 - mBodyT * 0.95);
transformed.y += wingWave * (uSwimAmp * uHalfLen) * 2.15 * wingMask * wingMask;
// Subtle body counter-heave + forward cephalic lobe scoop pitch
transformed.y -= sin(glidePhase) * (uSwimAmp * uHalfLen) * 0.16 * (1.0 - wingMask);
// Slender trailing whip-tail undulation (x < -0.35 m -> nx < -0.11)
float tailMask = smoothstep(-0.11, -0.98, transformed.x / max(0.01, uHalfLen));
transformed.y += sin(glidePhase * 1.35 - mBodyT * 5.2) * (uSwimAmp * uHalfLen) * 0.55 * tailMask * tailMask;
transformed.z += cos(glidePhase * 1.20 - mBodyT * 4.6) * (uSwimAmp * uHalfLen) * 0.35 * tailMask * tailMask;`,
cetacean_fluke: `
float cBodyT = clamp((uHalfLen - transformed.x) / max(0.01, uHalfLen * 2.0), 0.0, 1.0);
float flukePhase = uSwimTime * uSwimSpeed - cBodyT * 3.8 + saInstPhase;
// Dorsoventral Y cetacean undulation: steady head/rostrum, traveling torso wave, high-amplitude fluke stroke
float flukeEnv = 0.03 + 0.97 * pow(cBodyT, 1.85);
transformed.y += sin(flukePhase) * (uSwimAmp * uHalfLen) * 1.15 * flukeEnv;
// Subtle counter-pitch heave on the anterior head so colossal whales glide with weighty momentum
transformed.y -= sin(uSwimTime * uSwimSpeed + saInstPhase) * (uSwimAmp * uHalfLen) * 0.05 * (1.0 - smoothstep(0.0, 0.32, cBodyT));`,
};
const RIG_SWIM_GLSL = `
float rigX = uRigHinge.y > 0.5 ? uRigHinge.x : transformed.x;
float bodyT = clamp((uHalfLen - rigX) / max(0.01, uHalfLen * 2.0), 0.0, 1.0);
float wavePhase = uSwimTime * uSwimSpeed - bodyT * 4.4 + saInstPhase;
// Only the rear body and tail swim; the head and both jaws remain rigid.
float tailMask = smoothstep(0.30, 1.0, bodyT);
transformed.z += sin(wavePhase) * (uSwimAmp * uHalfLen) * pow(tailMask, 1.65);
`;
const MESHY_SWIM_GLSL = String.fromCharCode(10) + [
'float bodyT = clamp((uHalfLen - transformed.x) / max(0.01, uHalfLen * 2.0), 0.0, 1.0);',
'float wavePhase = uSwimTime * uSwimSpeed - bodyT * 4.4 + saInstPhase;',
'float swimStart = min(0.8, uRigHinge.x - 0.08);',
'float tailMask = 1.0 - smoothstep(-2.0, swimStart, transformed.x);',
'transformed.z += sin(wavePhase) * (uSwimAmp * uHalfLen) * pow(tailMask, 1.65);'
].join(String.fromCharCode(10)) + String.fromCharCode(10);
function attachSwimShader(material, lenM = 4.5, opts = {}) {
const mode = SWIM_GLSL[opts.mode] ? opts.mode : SWIM_MODES.TAIL_S_CURVE;
const uniforms = {
uSwimTime: { value: 0 },
uSwimSpeed: { value: opts.swimSpeed ?? 5.5 },
uSwimAmp: { value: opts.swimAmp ?? 0.12 },
uChomp: { value: 0 },
uHalfLen: { value: Math.max(0.15, lenM * 0.5) },
};
uniforms.mode = mode;
uniforms.uRigHinge = { value: new THREE.Vector2(opts.rigHinge ?? 0, opts.rigHead ? 1 : 0) };
material.onBeforeCompile = (shader) => {
shader.uniforms.uSwimTime = uniforms.uSwimTime;
shader.uniforms.uSwimSpeed = uniforms.uSwimSpeed;
shader.uniforms.uSwimAmp = uniforms.uSwimAmp;
shader.uniforms.uChomp = uniforms.uChomp;
shader.uniforms.uHalfLen = uniforms.uHalfLen;
shader.uniforms.uRigHinge = uniforms.uRigHinge;
shader.vertexShader = shader.vertexShader
.replace(
'#include <common>',
`#include <common>
uniform float uSwimTime;
uniform float uSwimSpeed;
uniform float uSwimAmp;
uniform float uChomp;
uniform float uHalfLen;
uniform vec2 uRigHinge;`
)
.replace(
'#include <begin_vertex>',
`#include <begin_vertex>
float saInstPhase = 0.0;` + INST_PHASE_GLSL + (opts.meshy ? (opts.rigHead ? '' : MESHY_SWIM_GLSL) : opts.articulated ? RIG_SWIM_GLSL : SWIM_GLSL[mode]) + `
`
);
applySharkSkin(material, shader);
if (material.userData.meshyGlow) {
shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
'{ float meshyBlue = smoothstep(0.025, 0.16, diffuseColor.b - max(diffuseColor.r, diffuseColor.g * 0.85)); totalEmissiveRadiance += diffuseColor.rgb * meshyBlue * 0.65; }');
}
};
material.customProgramCacheKey = () => `sa_swim_${mode}_${opts.instanced ? 'inst' : 'single'}_${opts.articulated ? 'rig' : 'base'}` + sharkSkinCacheKey(material) + (opts.meshy ? (opts.rigHead ? '_meshy_head' : '_meshy_body') : '') + (material.userData.meshyGlow ? '_meshy_glow' : '');
material.userData.saSwimMode = mode;
material.needsUpdate = true;
return uniforms;
}

// Shark Vision: soft fresnel rim on fish, prey and predators, only in the deepest dark water.
// Strength is computed per vertex from that vertex's world depth, so it is 0 through the surface
// and mid-depth bands (depthRaw < 2.8) and rises through the deep band. No extra draw calls.
const SA_RIM_COLOR = new THREE.Color('#7ED9CF');
const SA_RIM_GAIN = { value: 0.72 };
function attachSharkVisionRim(material) {
if (!material || !material.isMeshStandardMaterial || material.userData.saRim) return;
material.userData.saRim = true;
const prev = material.onBeforeCompile;
const prevKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : null;
material.onBeforeCompile = (shader, renderer) => {
if (prev) prev.call(material, shader, renderer);
shader.uniforms.uSaRimColor = { value: SA_RIM_COLOR };
shader.uniforms.uSaRimGain = SA_RIM_GAIN;
shader.vertexShader = shader.vertexShader
.replace('#include <common>', '#include <common>\nvarying float vSaDepthRaw;')
.replace('#include <project_vertex>', '#include <project_vertex>\n{\nvec4 saWp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nsaWp = instanceMatrix * saWp;\n#endif\nsaWp = modelMatrix * saWp;\nvSaDepthRaw = max(0.0, -saWp.y) / 60.0;\n}');
shader.fragmentShader = shader.fragmentShader
.replace('#include <common>', '#include <common>\nvarying float vSaDepthRaw;\nuniform vec3 uSaRimColor;\nuniform float uSaRimGain;')
.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{\nfloat saDeep = smoothstep(2.8, 3.7, vSaDepthRaw);\nfloat saNdV = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);\nfloat saFres = pow(1.0 - saNdV, 2.4);\ntotalEmissiveRadiance += uSaRimColor * saFres * saDeep * uSaRimGain;\n}');
};
material.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|sa_rim';
material.needsUpdate = true;
}
function attachSharkVisionRimTo(root) {
if (!root) return;
root.traverse((obj) => {
if (!obj.isMesh || !obj.material) return;
const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
for (const m of mats) attachSharkVisionRim(m);
});
}
const SA_RIM_INST_POOLS = new Set([
'prey_school_fish', 'prey_tuna', 'prey_turtle', 'plankton', 'prey_octopus',
'predator_ichthyosaur', 'predator_plesiosaur', 'predator_mosasaur',
'deep_giant_manta', 'deep_giant_squid', 'deep_sperm_whale', 'deep_blue_whale',
]);
const SA_RIM_OBJ_POOLS = new Set([
'enemy_shark', 'predator_anglerfish', 'predator_orca', 'deep_critter',
]);
function attachSwimToGroup(group, lenM, opts = {}) {
const list = [];
group.traverse((obj) => {
if (!obj.isMesh || !obj.material) return;
const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
for (const m of mats) {
if (m && m.isMeshStandardMaterial) list.push(attachSwimShader(m, lenM, opts));
}
});
return list;
}
function angleDelta(from, to) {
let d = (to - from) % (Math.PI * 2);
if (d > Math.PI) d -= Math.PI * 2;
if (d < -Math.PI) d += Math.PI * 2;
return d;
}
const TURN_180_S = 0.28;
const TURN_RATE = Math.PI / TURN_180_S;
function stepYaw(cur, target, dt, dir, rateMul = 1) {
let d = angleDelta(cur, target);
if (Math.abs(Math.abs(d) - Math.PI) < 1e-4) d = dir * Math.PI;
const maxStep = TURN_RATE * rateMul * dt;
if (d > maxStep) d = maxStep;
else if (d < -maxStep) d = -maxStep;
return { yaw: cur + d, delta: d };
}
function cloneTemplateWithSwim(tpl, opts = {}) {
const clone = tpl.scene.clone(true);
let uniforms = null;
let primaryMat = null;
const swimUniforms = [];
clone.traverse((obj) => {
if (obj.isMesh) {
obj.castShadow = false;
obj.receiveShadow = false;
const mat = Array.isArray(obj.material) ? obj.material[0].clone() : obj.material.clone();
if (opts.swim !== false) {
uniforms = attachSwimShader(mat, tpl.lengthM, opts);
swimUniforms.push(uniforms);
}
obj.material = mat;
if (!primaryMat) primaryMat = mat;
}
});
return { object: clone, lengthM: tpl.lengthM, uniforms, swimUniforms, material: primaryMat };
}
function buildArticulatedShark(key, opts = {}) {
const built = createArticulatedShark(key);
if (built.isMeshy) {
const swim = { mode: SWIM_MODES.TAIL_S_CURVE, swimSpeed: opts.swimSpeed ?? 5.5, swimAmp: opts.swimAmp ?? 0.12, articulated: true, meshy: true };
const bodyU = attachSwimShader(built.material, built.lengthM, swim);
const headU = attachSwimShader(built.headMaterial, built.lengthM, { ...swim, rigHead: true });
const mouthU = attachSwimShader(built.mouthMaterial, built.lengthM, { ...swim, rigHead: true });
built.attachMouthShader?.();
built.onMeshyLoad((model) => { bodyU.uRigHinge.value.set(model.pivot.x, 0); });
built.uniforms = bodyU;
built.swimUniforms = [bodyU, headU, mouthU];
return built;
}
const headMat = built.material.clone();
copySharkJawVisibility(built.material, headMat);
built.upperPivot.children[0].material = headMat;
built.lowerPivot.children[0].material = headMat;
built.upperPivot.getObjectByName('SA_ClosedLips').material = headMat;
const swim = { mode: SWIM_MODES.TAIL_S_CURVE, swimSpeed: opts.swimSpeed ?? 5.5, swimAmp: opts.swimAmp ?? 0.12, articulated: true };
const bodyU = attachSwimShader(built.material, built.lengthM, swim);
const headU = attachSwimShader(headMat, built.lengthM, { ...swim, rigHead: true, rigHinge: built.upperPivot.position.x });
built.uniforms = bodyU;
built.swimUniforms = [bodyU, headU];
return built;
}
export function createEntities3D(scene, assetLoader) {
const worldGroup = new THREE.Group();
worldGroup.name = 'SA_WorldEntities';
scene.add(worldGroup);
const titleGroup = new THREE.Group();
titleGroup.name = 'SA_TitleStage';
titleGroup.visible = false;
scene.add(titleGroup);
let initialized = false;
let time = 0;
let playerOrientInit = false;
let playerYaw = 0;
let playerPitch = 0;
let playerRoll = 0;
let lastPlayerScale = -1;
const npcHeadings = new Map();
let syncFrame = 0;
let fallbackCounter = 0;
const fallbackKeys = new Map();
const fallbackUsed = new Map();
const playerHolder = new THREE.Group();
playerHolder.name = 'SA_PlayerShark';
worldGroup.add(playerHolder);
playerHolder.rotation.order = 'YXZ';
const playerArchetypes = Object.create(null);
let activePlayerSlot = null;
let currentSpeciesKey = 'white';
const instancedPools = Object.create(null);
let candN = 0;
let instPoolList = [];
let objPoolList = [];
const triBudgetStats = { baseline: 0, before: 0, after: 0, dropped: 0, droppedTris: 0 };
const INST_CONFIGS = [
{ key: 'prey_school_fish', max: 64, defaultLenM: SCALE_LADDER.small_fish, swimSpeed: 9.0, swimAmp: 0.15 },
{ key: 'prey_tuna', max: 24, defaultLenM: SCALE_LADDER.tuna, swimSpeed: 7.5, swimAmp: 0.11 },
{ key: 'prey_turtle', max: 16, defaultLenM: SCALE_LADDER.turtle, swimSpeed: 3.6, swimAmp: 0.05 },
{ key: 'plankton', max: 48, defaultLenM: 0.16, swimSpeed: 2.0, swimAmp: 0.04, procedural: true },
{ key: 'prey_octopus', max: 12, defaultLenM: 1.2, swimSpeed: 3.2, swimAmp: 0.12, procKind: 'octopus', procLenM: 1.2 },
{ key: 'predator_ichthyosaur', max: 6, defaultLenM: 8.0, swimSpeed: 5.2, swimAmp: 0.11 },
{ key: 'predator_plesiosaur', max: 4, defaultLenM: 12.0, swimSpeed: 3.4, swimAmp: 0.07 },
{ key: 'predator_mosasaur', max: 4, defaultLenM: 16.0, swimSpeed: 4.4, swimAmp: 0.12 },
{ key: 'deep_giant_manta', max: 4, defaultLenM: 6.2052, swimSpeed: 2.2, swimAmp: 0.14 },
{ key: 'deep_giant_squid', max: 4, defaultLenM: 14.0, swimSpeed: 2.8, swimAmp: 0.11 },
{ key: 'deep_sperm_whale', max: 3, defaultLenM: 18.0, swimSpeed: 1.8, swimAmp: 0.10 },
{ key: 'deep_blue_whale', max: 2, defaultLenM: 28.0, swimSpeed: 1.35, swimAmp: 0.085 },
];
const objectPools = Object.create(null);
const POOL_SPECS = [
{ key: 'enemy_shark', tplKey: 'shark_great_white', max: 6, swim: true, swimSpeed: 5.0, swimAmp: 0.11 },
{ key: 'predator_anglerfish', tplKey: 'predator_anglerfish', procKind: 'angler', max: 4, swim: true, swimSpeed: 3.4, swimAmp: 0.08, preserveEmissive: true },
{ key: 'predator_orca', tplKey: 'predator_orca', max: 3, swim: true, swimSpeed: 4.6, swimAmp: 0.10 },
{ key: 'surfer', tplKey: 'surfer', max: 6, swim: false },
{ key: 'swimmer', tplKey: null, procKind: 'swimmer', max: 6, swim: false },
{ key: 'vessel_sailboat', tplKey: 'vessel_sailboat', max: 4, swim: false },
{ key: 'vessel_cargo', tplKey: 'vessel_cargo', max: 3, swim: false },
{ key: 'vessel_tanker', tplKey: 'vessel_tanker', max: 2, swim: false },
{ key: 'deep_critter', tplKey: null, procKind: 'octopus', max: 4, swim: false },
];
let titleShark = null;
let titleSharkUniforms = null;
let titleSharkProcedural = false;
let titleElapsed = 0;
const TITLE_HERO_YAW_OFF = 0.38;
const TITLE_HERO_PITCH = 0.10;
function disposeObjectResources(root, disposeGeometry) {
if (!root) return;
root.traverse((child) => {
if (!child.isMesh) return;
if (disposeGeometry && child.geometry) child.geometry.dispose();
if (child.material) {
if (Array.isArray(child.material)) {
child.material.forEach((m) => m && m.dispose());
} else {
child.material.dispose();
}
}
});
}
function clearBuiltEntities() {
for (const k of Object.keys(playerArchetypes)) {
const slot = playerArchetypes[k];
if (slot && slot.object) {
playerHolder.remove(slot.object);
disposeObjectResources(slot.object, !!slot.isProcedural);
}
delete playerArchetypes[k];
}
activePlayerSlot = null;
for (const k of Object.keys(instancedPools)) {
const p = instancedPools[k];
if (p && p.mesh) {
worldGroup.remove(p.mesh);
if (p.isProcedural && p.mesh.geometry) p.mesh.geometry.dispose();
if (p.mesh.material) p.mesh.material.dispose();
}
delete instancedPools[k];
}
for (const k of Object.keys(objectPools)) {
const pool = objectPools[k];
if (pool && pool.items) {
for (const item of pool.items) {
worldGroup.remove(item.holder);
disposeObjectResources(item.holder, !!item.isProcedural);
}
}
delete objectPools[k];
}
if (titleShark) {
titleGroup.remove(titleShark);
disposeObjectResources(titleShark, titleSharkProcedural);
titleShark = null;
titleSharkUniforms = null;
titleSharkProcedural = false;
}
}
function applySpeciesLook(speciesKey) {
let key = speciesKey;
if (!SHARK_DESIGNS[key]) {
if (key === 'meg') key = 'megalodon';
else key = 'white';
}
currentSpeciesKey = key;
if (!initialized) return;
let slot = playerArchetypes[key];
if (!slot) {
slot = buildArticulatedShark(key, {
swimSpeed: key === 'whale' ? 3.8 : 5.5,
swimAmp: key === 'thresher' ? 0.16 : 0.12,
});
attachSharkVisionRimTo(slot.object);
slot.object.visible = false;
playerHolder.add(slot.object);
playerArchetypes[key] = slot;
}
for (const k of Object.keys(playerArchetypes)) {
playerArchetypes[k].object.visible = (playerArchetypes[k] === slot);
}
activePlayerSlot = slot;
lastPlayerScale = -1;
}
function initFromAssets(force = false) {
if (initialized && !force) return;
if (initialized && force) clearBuiltEntities();
initialized = true;
const gwTpl = assetLoader ? assetLoader.getModel('shark_great_white') : null;
applySpeciesLook(currentSpeciesKey || 'white');
for (const cfg of INST_CONFIGS) {
const tpl = !cfg.procedural && assetLoader ? assetLoader.getModel(cfg.key) : null;
let geo;
let mat;
let baseLenM = cfg.defaultLenM;
if (tpl && tpl.geometry && tpl.material) {
geo = tpl.geometry;
mat = (Array.isArray(tpl.material) ? tpl.material[0] : tpl.material).clone();
baseLenM = tpl.lengthM;
} else if (cfg.procKind) {
const fb = assetLoader.createProceduralFallback(cfg.procKind, 'white');
let fm = null;
fb.group.updateMatrixWorld(true);
fb.group.traverse((o) => { if (!fm && o.isMesh) fm = o; });
geo = fm.geometry.clone();
geo.applyMatrix4(fm.matrixWorld);
mat = (Array.isArray(fm.material) ? fm.material[0] : fm.material).clone();
baseLenM = cfg.procLenM || fb.lengthM;
} else {
geo = new THREE.IcosahedronGeometry(cfg.defaultLenM * 0.5, 0);
mat = new THREE.MeshStandardMaterial({
color: cfg.key === 'plankton' ? '#9CF2C4' : '#7BC5E8',
emissive: cfg.key === 'plankton' ? '#2A9A72' : '#000000',
emissiveIntensity: cfg.key === 'plankton' ? 0.5 : 0,
roughness: 0.45,
metalness: 0.1,
});
}
const swimUniforms = attachSwimShader(mat, baseLenM, {
mode: SWIM_MODE_BY_KIND[cfg.key] || SWIM_MODES.TAIL_S_CURVE,
swimSpeed: cfg.swimSpeed,
swimAmp: cfg.swimAmp,
instanced: true,
});
if (SA_RIM_INST_POOLS.has(cfg.key)) attachSharkVisionRim(mat);
const inst = new THREE.InstancedMesh(geo, mat, cfg.max);
inst.count = 0;
inst.frustumCulled = false;
inst.name = `INST_${cfg.key}`;
worldGroup.add(inst);
instancedPools[cfg.key] = { mesh: inst, max: cfg.max, baseLenM, uniforms: swimUniforms, count: 0, isProcedural: !(tpl && tpl.geometry && tpl.material) };
}
for (const spec of POOL_SPECS) {
const items = [];
const tpl = spec.tplKey && assetLoader ? assetLoader.getModel(spec.tplKey) : null;
for (let i = 0; i < spec.max; i++) {
const holder = new THREE.Group();
let baseLenM = 1.0;
let uniforms = null;
let itemUniforms = [];
let rig = null;
let surfaceProp = null;
if (['surfer', 'swimmer', 'vessel_sailboat', 'vessel_cargo', 'vessel_tanker'].includes(spec.key)) {
surfaceProp = (spec.key === 'surfer' || spec.key === 'swimmer') ? createPerson(spec.key, i) : createVessel(spec.key, i);
holder.add(surfaceProp.object);
baseLenM = surfaceProp.lengthM;
} else if (spec.key === 'enemy_shark') {
const enemyKey = ['white', 'tiger', 'bull', 'megalodon', 'sawshark', 'mako'][i % 6];
const built = buildArticulatedShark(enemyKey, { swimSpeed: spec.swimSpeed, swimAmp: spec.swimAmp });
holder.add(built.object);
baseLenM = built.lengthM;
uniforms = built.uniforms;
itemUniforms = built.swimUniforms;
rig = built;
} else if (tpl) {
const built = cloneTemplateWithSwim(tpl, {
swim: spec.swim,
mode: SWIM_MODE_BY_KIND[spec.key] || SWIM_MODES.TAIL_S_CURVE,
swimSpeed: spec.swimSpeed,
swimAmp: spec.swimAmp,
});
holder.add(built.object);
baseLenM = built.lengthM;
uniforms = built.uniforms;
itemUniforms = built.swimUniforms || [];
if (spec.key === 'enemy_shark' && built.material) {
built.material.color.set('#C5CCD6');
}
} else {
const fb = assetLoader.createProceduralFallback(spec.procKind || 'swimmer', 'white');
holder.add(fb.group);
baseLenM = fb.lengthM;
if (SWIM_MODE_BY_KIND[spec.key] && (spec.swim || spec.key === 'deep_critter')) {
itemUniforms = attachSwimToGroup(fb.group, fb.lengthM, {
mode: SWIM_MODE_BY_KIND[spec.key],
swimSpeed: spec.swimSpeed ?? 3.2,
swimAmp: spec.swimAmp ?? 0.12,
});
uniforms = itemUniforms[0] || null;
}
}
if (SA_RIM_OBJ_POOLS.has(spec.key)) attachSharkVisionRimTo(holder);
holder.visible = false;
worldGroup.add(holder);
items.push({ holder, baseLenM, uniforms, swimUniforms: itemUniforms.length ? itemUniforms : (uniforms ? [uniforms] : []), isProcedural: !tpl || !!rig || !!surfaceProp, rig, surfaceProp });
}
objectPools[spec.key] = { items, used: 0 };
}
refreshPoolLists();
}
function resetTitleAnimation() {
titleElapsed = 0;
}
function updateTitleStage(dt, camera) {
if (!initialized) initFromAssets();
const safeDt = Math.min(0.05, Math.max(0.001, dt || 1 / 60));
time += safeDt;
titleElapsed += safeDt;
worldGroup.visible = false;
// The painted logo is the only shark on the title screen.
titleGroup.visible = false;
const aspect = camera.aspect || 1.77;
const camDist = aspect < 1.0 ? (11.5 / Math.max(0.45, aspect)) * 0.65 : 10.5;
camera.position.set(0, -1.1, camDist);
camera.lookAt(0, -1.3, 0);
}
function classifyEntity(e) {
const raw = String(e.kind || e.type || e.asset || 'small_fish').toLowerCase();
if (raw === 'small_fish' || raw === 'medium_fish' || raw === 'prey_school_fish' || raw === 'fish' || raw === 'sardine') {
return { mode: 'inst', pool: 'prey_school_fish', defaultLen: raw === 'medium_fish' ? SCALE_LADDER.medium_fish : SCALE_LADDER.small_fish };
}
if (raw === 'tuna' || raw === 'large_fish' || raw === 'prey_tuna') {
return { mode: 'inst', pool: 'prey_tuna', defaultLen: SCALE_LADDER.tuna };
}
if (raw === 'turtle' || raw === 'prey_turtle') {
return { mode: 'inst', pool: 'prey_turtle', defaultLen: SCALE_LADDER.turtle };
}
if (raw === 'plankton' || raw === 'glow_fish') {
return { mode: 'inst', pool: 'plankton', defaultLen: raw === 'glow_fish' ? 0.45 : 0.16 };
}
if (raw === 'angler' || raw === 'anglerfish' || raw === 'predator_anglerfish') {
return { mode: 'pool', pool: 'predator_anglerfish', defaultLen: 1.6 };
}
if (raw === 'orca' || raw === 'killer_whale' || raw === 'apex' || raw === 'predator_orca') {
return { mode: 'pool', pool: 'predator_orca', defaultLen: 7.5 };
}
if (raw === 'enemy_shark' || raw === 'shark' || raw === 'predator') {
return { mode: 'pool', pool: 'enemy_shark', defaultLen: 4.5 };
}
if (raw === 'surfer') {
return { mode: 'pool', pool: 'surfer', defaultLen: SCALE_LADDER.surfer, waterline: true };
}
if (raw === 'swimmer') {
return { mode: 'pool', pool: 'swimmer', defaultLen: SCALE_LADDER.swimmer, waterline: true };
}
if (raw === 'sailboat' || raw === 'vessel_sailboat' || raw === 'boat') {
return { mode: 'pool', pool: 'vessel_sailboat', defaultLen: SCALE_LADDER.sailboat, waterline: true };
}
if (raw === 'cargo' || raw === 'cargo_ship' || raw === 'large_ship' || raw === 'vessel_cargo' || raw === 'ship') {
return { mode: 'pool', pool: 'vessel_cargo', defaultLen: SCALE_LADDER.cargo_ship, waterline: true };
}
if (raw === 'tanker' || raw === 'oil_tanker' || raw === 'vessel_tanker') {
return { mode: 'pool', pool: 'vessel_tanker', defaultLen: SCALE_LADDER.oil_tanker, waterline: true };
}
if (raw === 'octopus' || raw === 'prey_octopus') {
return { mode: 'inst', pool: 'prey_octopus', defaultLen: 1.2 };
}
if (raw === 'ichthyosaur' || raw === 'predator_ichthyosaur') {
return { mode: 'inst', pool: 'predator_ichthyosaur', defaultLen: 8.0 };
}
if (raw === 'plesiosaur' || raw === 'predator_plesiosaur') {
return { mode: 'inst', pool: 'predator_plesiosaur', defaultLen: 12.0 };
}
if (raw === 'mosasaur' || raw === 'predator_mosasaur') {
return { mode: 'inst', pool: 'predator_mosasaur', defaultLen: 16.0 };
}
if (raw === 'deep_giant_manta' || raw === 'giant_manta' || raw === 'manta') {
return { mode: 'inst', pool: 'deep_giant_manta', defaultLen: 6.2052 };
}
if (raw === 'deep_giant_squid' || raw === 'giant_squid' || raw === 'squid') {
return { mode: 'inst', pool: 'deep_giant_squid', defaultLen: 14.0 };
}
if (raw === 'deep_sperm_whale' || raw === 'sperm_whale') {
return { mode: 'inst', pool: 'deep_sperm_whale', defaultLen: 18.0 };
}
if (raw === 'deep_blue_whale' || raw === 'blue_whale') {
return { mode: 'inst', pool: 'deep_blue_whale', defaultLen: 28.0 };
}
return { mode: 'inst', pool: 'prey_school_fish', defaultLen: SCALE_LADDER.small_fish };
}
function npcKey(e, poolKey) {
if (e.id !== undefined && e.id !== null) return poolKey + '#' + e.id;
if (e.uid !== undefined && e.uid !== null) return poolKey + '#u' + e.uid;
const n = fallbackUsed.get(poolKey) || 0;
fallbackUsed.set(poolKey, n + 1);
return poolKey + '#f' + n;
}
function syncGameplay(gameState, dt) {
if (!initialized) initFromAssets();
const safeDt = Math.min(0.05, Math.max(0.001, dt || 1 / 60));
time += safeDt;
titleGroup.visible = false;
worldGroup.visible = true;
const p = gameState.player || gameState.shark || {};
const speciesKey = p.species || p.type || currentSpeciesKey;
if (speciesKey !== currentSpeciesKey) applySpeciesLook(speciesKey);
const px = p.x ?? 0;
const py = p.y ?? -6;
const pz = p.z ?? 0;
const playerLenM = Math.max(0.4, p.lengthM ?? p.lenM ?? 2.0);
const baseLenM = activePlayerSlot ? activePlayerSlot.lengthM : 4.5;
const scale = playerLenM / Math.max(0.1, baseLenM);
playerHolder.position.set(px, py, pz);
if (scale !== lastPlayerScale) {
playerHolder.scale.setScalar(scale);
lastPlayerScale = scale;
}
const vx = p.vx ?? 0;
const vy = p.vy ?? 0;
const facingLeft = p.facing !== undefined ? p.facing < 0 : (vx < -0.15);
const speedMag = Math.hypot(vx, vy);
const targetYaw = facingLeft ? Math.PI : 0;
let targetPitch;
if (Number.isFinite(p.pitch)) {
targetPitch = p.pitch;
} else if (speedMag > 0.2) {
targetPitch = Math.atan2(vy, Math.max(2, Math.abs(vx)));
} else {
targetPitch = 0;
}
if (p.airborne) targetPitch = Math.max(targetPitch, Math.min(0.55, Math.atan2(Math.max(0, vy), Math.max(2, Math.abs(vx))) + 0.25));
targetPitch = Math.max(-0.55, Math.min(0.55, targetPitch));
if (!playerOrientInit) {
playerYaw = targetYaw;
playerPitch = targetPitch;
playerRoll = 0;
playerOrientInit = true;
}
const turn = stepYaw(playerYaw, targetYaw, safeDt, -1);
playerYaw = turn.yaw;
const yawVel = turn.delta / safeDt;
const targetRoll = Math.max(-0.35, Math.min(0.35, -yawVel * 0.06));
const kOri = 1 - Math.exp(-safeDt / 0.07);
playerRoll += (targetRoll - playerRoll) * kOri;
playerPitch += (targetPitch - playerPitch) * (1 - Math.exp(-safeDt / 0.09));
playerHolder.rotation.set(playerRoll, playerYaw, playerPitch);
if (activePlayerSlot && activePlayerSlot.uniforms) {
const spdN = Math.min(1, speedMag / Math.max(1, playerLenM * 4.0));
const swimSpeed = p.boost ? 10.5 : (4.2 + 3.6 * spdN);
const swimAmp = (p.boost ? 0.19 : 0.085) + 0.055 * spdN;
const chomp = Math.max(0, Math.min(1, p.jawVisual ?? p.chomp ?? p.bite ?? 0));
if (activePlayerSlot.setJaw) activePlayerSlot.setJaw(chomp);
const us = activePlayerSlot.swimUniforms && activePlayerSlot.swimUniforms.length ? activePlayerSlot.swimUniforms : [activePlayerSlot.uniforms];
for (let u = 0; u < us.length; u++) {
us[u].uSwimTime.value = time;
us[u].uSwimSpeed.value = swimSpeed;
us[u].uSwimAmp.value = swimAmp;
us[u].uChomp.value = chomp;
}
}
updateBuoys(gameState);
syncFrame += 1;
fallbackUsed.clear();
for (const k of Object.keys(instancedPools)) {
instancedPools[k].count = 0;
instancedPools[k].uniforms.uSwimTime.value = time;
}
for (const k of Object.keys(objectPools)) {
objectPools[k].used = 0;
}
candN = 0;
const list = [];
if (Array.isArray(gameState.entities)) {
for (let i = 0; i < gameState.entities.length; i++) list.push(gameState.entities[i]);
}
if (Array.isArray(gameState.prey)) {
for (let i = 0; i < gameState.prey.length; i++) list.push(gameState.prey[i]);
}
if (Array.isArray(gameState.enemies)) {
for (let i = 0; i < gameState.enemies.length; i++) list.push(gameState.enemies[i]);
}
if (Array.isArray(gameState.vessels)) {
for (let i = 0; i < gameState.vessels.length; i++) list.push(gameState.vessels[i]);
}
const kNpc = 1 - Math.exp(-safeDt / 0.08);
for (let i = 0; i < list.length; i++) {
const e = list[i];
if (!e || e.alive === false) continue;
const cls = classifyEntity(e);
const lenM = Math.max(0.05, e.lengthM ?? e.lenM ?? cls.defaultLen);
const ex = e.x ?? 0;
const ey = cls.waterline ? (e.y ?? 0) : (e.y ?? -5);
const ez = e.z ?? 0;
const evx = e.vx ?? 1;
const evy = e.vy ?? 0;
const left = e.facing !== undefined ? e.facing < 0 : (evx < -0.05);
const ePitch = cls.waterline
? Math.sin(time * 1.4 + i) * 0.03
: Math.max(-0.8, Math.min(0.8, Math.atan2(evy, Math.max(0.3, Math.abs(evx)))));
const swimming = !cls.waterline;
let yaw = left ? Math.PI : 0;
let roll = 0;
let pitchOut = ePitch;
if (swimming) {
const key = npcKey(e, cls.pool);
let st = npcHeadings.get(key);
const tYaw = left ? Math.PI : 0;
const tPitch = Math.max(-0.55, Math.min(0.55, ePitch));
if (!st) {
st = { yaw: tYaw, pitch: tPitch, roll: 0, seen: syncFrame };
npcHeadings.set(key, st);
} else if (syncFrame - st.seen > 2) {
st.yaw = tYaw;
st.pitch = tPitch;
st.roll = 0;
}
st.seen = syncFrame;
const turnMul = lenM >= 14 ? 0.45 : (lenM >= 6 ? 0.7 : 1.0);
const t = stepYaw(st.yaw, tYaw, safeDt, -1, turnMul);
st.yaw = t.yaw;
const yv = t.delta / safeDt;
const tRoll = Math.max(-0.3, Math.min(0.3, -yv * 0.05));
st.roll += (tRoll - st.roll) * kNpc;
st.pitch += (tPitch - st.pitch) * kNpc;
yaw = st.yaw;
roll = st.roll;
pitchOut = st.pitch;
}
if (cls.mode === 'inst') {
const pool = instancedPools[cls.pool];
if (!pool || pool.count >= pool.max) continue;
const sc = lenM / Math.max(0.05, pool.baseLenM);
_pos.set(ex, ey, ez);
_euler.set(roll, yaw, pitchOut, 'YXZ');
_quat.setFromEuler(_euler);
_scl.setScalar(sc);
_mat4.compose(_pos, _quat, _scl);
pool.mesh.setMatrixAt(pool.count, _mat4);
recordCandidate(0, pool, pool.count, cls.pool, ex, ey, ez, px, py, pz, playerLenM);
pool.count += 1;
} else {
const pool = objectPools[cls.pool];
if (!pool || pool.used >= pool.items.length) continue;
const item = pool.items[pool.used];
pool.used += 1;
const sc = lenM / Math.max(0.05, item.baseLenM);
item.holder.position.set(ex, ey, ez);
item.holder.rotation.order = 'YXZ';
item.holder.rotation.set(roll, yaw, swimming ? pitchOut : ePitch);
if (item.surfaceProp) {
const phase = time * 1.8 + (Number(e.id) || i) * 1.31;
const amp = cls.pool === 'surfer' ? 0.10 : cls.pool === 'swimmer' ? 0.045 : lenM * 0.004;
item.holder.position.y = Math.sin(phase) * amp + (cls.pool === 'surfer' ? 0.055 * sc : 0);
if (cls.pool === 'surfer') item.holder.position.z = Math.max(ez, 0.35);
// Turn surface objects slightly toward the camera to reveal their depth.
item.holder.rotation.set(Math.sin(phase * 0.8) * 0.025, yaw + (left ? 0.20 : -0.20), Math.sin(phase) * 0.035);
if (item.surfaceProp.animate) item.surfaceProp.animate(time, cls.pool === 'surfer' ? phase : null);
}
item.holder.scale.setScalar(sc);
item.holder.visible = true;
recordCandidate(1, pool, pool.used - 1, cls.pool, ex, ey, ez, px, py, pz, playerLenM);
if (item.swimUniforms && item.swimUniforms.length) {
const eSpd = Math.hypot(evx, evy);
const spdN = Math.min(1, eSpd / Math.max(0.5, lenM * 3.0));
for (let u = 0; u < item.swimUniforms.length; u++) {
const un = item.swimUniforms[u];
un.uSwimTime.value = time + i * 0.7;
un.uSwimSpeed.value = (un.baseSpeed ?? (un.baseSpeed = un.uSwimSpeed.value)) * (0.75 + 0.5 * spdN);
}
if (item.rig) {
const near = Math.hypot(ex - px, ey - py) < (lenM + playerLenM) * 0.85;
const cycle = (time * 1.7 + i * 0.37) % 1;
const enemyOpen = e.chomp ?? (near ? (cycle < 0.45 ? cycle / 0.45 : cycle < 0.60 ? 1 - (cycle - 0.45) / 0.15 : 0) : 0);
item.rig.setJaw(enemyOpen);
}
}
}
}
if ((syncFrame & 127) === 0) {
for (const [k, st] of npcHeadings) {
if (syncFrame - st.seen > 240) npcHeadings.delete(k);
}
if (npcHeadings.size > 1024) npcHeadings.clear();
}
applyTriangleBudget();
for (const k of Object.keys(instancedPools)) {
const pInst = instancedPools[k];
pInst.mesh.count = pInst.count;
pInst.mesh.visible = pInst.count > 0;
if (pInst.count > 0) pInst.mesh.instanceMatrix.needsUpdate = true;
}
for (const k of Object.keys(objectPools)) {
const pool = objectPools[k];
for (let i = pool.used; i < pool.items.length; i++) {
pool.items[i].holder.visible = false;
}
}
}
const GIANT_POOLS = new Set(['deep_giant_manta', 'deep_giant_squid', 'deep_sperm_whale', 'deep_blue_whale']);
const THREAT_POOLS = new Set(['enemy_shark', 'predator_anglerfish', 'predator_orca', 'predator_ichthyosaur', 'predator_plesiosaur', 'predator_mosasaur']);
const BACKGROUND_POOLS = new Set(['prey_school_fish', 'plankton', 'deep_critter']);
function poolIndex(list, pool) {
for (let i = 0; i < list.length; i++) if (list[i] === pool) return i;
return -1;
}
function recordCandidate(mode, pool, slot, key, ex, ey, ez, px, py, pz, playerLenM) {
if (candN >= TRI_CAND_MAX) return;
const pi = poolIndex(mode === 0 ? instPoolList : objPoolList, pool);
if (pi < 0) return;
const dx = ex - px, dy = ey - py, dz = ez - pz;
const d2 = dx * dx + dy * dy + dz * dz;
let tier;
if (GIANT_POOLS.has(key)) tier = 0;
else if (THREAT_POOLS.has(key)) {
const near = Math.max(45, playerLenM * 9);
tier = d2 <= near * near ? 0 : 1;
} else if (BACKGROUND_POOLS.has(key)) tier = 3;
else tier = 2;
let tris;
if (mode === 0) tris = geometryTris(pool.mesh.geometry) * materialPassMul(pool.mesh.material);
else tris = subtreeTris(pool.items[slot].holder);
const c = candN++;
_candMode[c] = mode; _candPool[c] = pi; _candSlot[c] = slot; _candTier[c] = tier;
_candTris[c] = tris; _candDist[c] = d2; _candDrop[c] = 0;
}
function sceneBaselineTris() {
let total = 0;
const top = scene.children;
for (let i = 0; i < top.length; i++) {
const o = top[i];
if (o === worldGroup) {
if (!worldGroup.visible) continue;
const ch = worldGroup.children;
for (let j = 0; j < ch.length; j++) {
const c = ch[j];
if (c.userData && c.userData.saEntityPool) continue;
total += subtreeTris(c);
}
} else if (o === titleGroup) {
continue;
} else {
total += subtreeTris(o);
}
}
return total;
}
function refreshPoolLists() {
instPoolList = [];
objPoolList = [];
for (const k of Object.keys(instancedPools)) {
instancedPools[k].mesh.userData.saEntityPool = 1;
instPoolList.push(instancedPools[k]);
}
for (const k of Object.keys(objectPools)) {
const items = objectPools[k].items;
for (let i = 0; i < items.length; i++) items[i].holder.userData.saEntityPool = 1;
objPoolList.push(objectPools[k]);
}
}
function orderBefore(a, b) {
if (_candTier[a] !== _candTier[b]) return _candTier[a] > _candTier[b];
return _candDist[a] > _candDist[b];
}
function applyTriangleBudget() {
const baseline = sceneBaselineTris();
let entTris = 0;
for (let i = 0; i < candN; i++) entTris += _candTris[i];
let total = baseline + entTris;
triBudgetStats.baseline = baseline;
triBudgetStats.before = total;
let dropped = 0, droppedTris = 0;
if (total > TRI_BUDGET_TARGET && candN > 0) {
for (let i = 0; i < candN; i++) _candOrder[i] = i;
for (let i = 1; i < candN; i++) {
const v = _candOrder[i];
let j = i - 1;
while (j >= 0 && orderBefore(v, _candOrder[j])) { _candOrder[j + 1] = _candOrder[j]; j--; }
_candOrder[j + 1] = v;
}
for (let q = 0; q < candN && total > TRI_BUDGET_TARGET; q++) {
const c = _candOrder[q];
if (_candTier[c] === 0) break;
_candDrop[c] = 1;
total -= _candTris[c];
dropped++; droppedTris += _candTris[c];
}
if (dropped > 0) compactDropped();
}
triBudgetStats.after = total;
triBudgetStats.dropped = dropped;
triBudgetStats.droppedTris = droppedTris;
}
function compactDropped() {
for (let pi = 0; pi < instPoolList.length; pi++) {
const pool = instPoolList[pi];
let w = 0;
let any = false;
for (let s = 0; s < pool.count; s++) {
let drop = false;
for (let c = 0; c < candN; c++) {
if (_candDrop[c] && _candMode[c] === 0 && _candPool[c] === pi && _candSlot[c] === s) { drop = true; break; }
}
if (drop) { any = true; continue; }
if (w !== s) {
const src = pool.mesh.instanceMatrix.array, o1 = s * 16, o2 = w * 16;
for (let m = 0; m < 16; m++) src[o2 + m] = src[o1 + m];
}
w++;
}
if (any) pool.count = w;
}
for (let c = 0; c < candN; c++) {
if (_candDrop[c] && _candMode[c] === 1) {
const pool = objPoolList[_candPool[c]];
if (pool) pool.items[_candSlot[c]].holder.visible = false;
}
}
}
const buoys = [];
for (let i = 0; i < 3; i++) {
const buoy = createBuoy(i);
buoy.object.visible = false;
worldGroup.add(buoy.object);
buoys.push(buoy);
}
function updateBuoys(gameState) {
const p = gameState.player || gameState.shark || {};
const camX = gameState.camera?.x ?? p.x ?? 0;
const span = gameState.camera?.horizontalSpanM ?? Math.max(14, (p.lengthM || 2) * 8);
const vertical = gameState.camera?.verticalSpanM ?? 10;
const vessels = Array.isArray(gameState.vessels) ? gameState.vessels : [];
const size = Math.max(0.65, vertical * 0.065);
for (let i = 0; i < buoys.length; i++) {
const b = buoys[i];
const spacing = span * 1.15;
const offset = i * spacing / buoys.length;
let x = Math.floor((camX - offset) / spacing + 0.5) * spacing + offset;
// Keep decorative buoys behind the playable lane and clear of surface craft.
let blocked = false;
const buoyZ = -Math.max(1.5, vertical * 0.12);
const camDist = vertical * 1.123;
const projectX = (wx, wz) => camX + (wx - camX) * camDist / (camDist - wz);
const projectedBuoy = projectX(x, buoyZ);
for (const v of vessels) {
if (v && v.alive !== false &&
(Math.abs(v.x - x) < (v.lengthM || 2) * 0.5 + size * 0.85 ||
Math.abs(projectX(v.x, v.z || 0) - projectedBuoy) < (v.lengthM || 2) * 0.55 + size * 0.85)) {
blocked = true;
break;
}
}
const o = b.object;
o.visible = !blocked && (gameState.camera?.y ?? p.y ?? 0) >= -0.15;
o.position.set(x, Math.sin(time * 1.7 + i * 2.1) * size * 0.06, -Math.max(1.5, vertical * 0.12));
o.rotation.set(Math.sin(time * 1.3 + i) * 0.045, 0, Math.sin(time * 1.6 + i * 1.7) * 0.065);
o.scale.setScalar(size);
b.lamp.visible = (Math.sin(time * 3.0 + i * 1.4) > -0.35);
}
}
function dispose() {
for (const b of buoys) { worldGroup.remove(b.object); disposeObjectResources(b.object, true); }
buoys.length = 0;
clearBuiltEntities();
npcHeadings.clear();
scene.remove(worldGroup);
scene.remove(titleGroup);
initialized = false;
}
return {
initFromAssets,
rebuildFromAssets: () => initFromAssets(true),
resetTitleAnimation,
updateTitleStage,
syncGameplay,
applySpeciesLook,
dispose,
};
}

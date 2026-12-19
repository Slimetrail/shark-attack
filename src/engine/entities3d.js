/**
 * Shark Attack — Pooled 3D Entity Manager, Vertex-Shader Swim/Chomp Animation & 3D Title Stage
 *
 * Guarantees:
 *   - 1:1 visual-to-hitbox scale parity (1 unit = 1 m)
 *   - 7 verified 3D PBR shark archetypes mapped across all 20 playable species
 *     (P3B upgrades: shark_white -> shark_great_white, shark_hammerhead, shark_tiger, shark_megalodon)
 *   - Phase-3 creatures: prey_octopus (tentacle_pulse), predator_ichthyosaur / predator_mosasaur (tail_s_curve),
 *     predator_plesiosaur (flipper_flap) as 1-draw-call InstancedMesh pools
 *   - Phase-2 Layer 3+ deep/apex predators: predator_anglerfish (cyan emissive esca preserved) & predator_orca
 *   - InstancedMesh pools for schooling prey (<= 60 draw calls on S24 Ultra)
 *   - Vertex-shader swim-tail undulation & jaw chomp (zero CPU skinning)
 *   - Permanent Title Guardrail: front-facing 3D shark chomping whole SHARK ATTACK emblem
 */

import * as THREE from '../../vendor/three/three.module.min.js';
import { SHARK_SPECIES_BY_KEY, SCALE_LADDER } from '../config/depth-config.js';

export const SPECIES_TO_ARCHETYPE = Object.freeze({
  // Great White archetype (classic torpedo apex / reef / requiem sharks) - upgraded P3B shark_white.glb
  white: 'shark_great_white',
  // Tiger Shark archetype (WO-SA-B64-V2A: upgraded P3B shark_tiger.glb, striped body plan)
  tiger: 'shark_tiger',
  mako: 'shark_great_white',
  // Bull keeps the Great White body plan: no shark_bull.glb exists in any pack yet
  bull: 'shark_great_white',
  blacktip: 'shark_great_white',
  reef: 'shark_great_white',
  lemon: 'shark_great_white',
  whitetip: 'shark_great_white',
  // Hammerhead archetype (wide T-cephalofoil)
  hammer: 'shark_hammerhead',
  // Thresher archetype (elongated whip caudal fin / sleek pelagic)
  thresher: 'shark_thresher',
  blue: 'shark_thresher',
  // Whale Shark archetype (broad blunt filter-feeder / massive sluggish body)
  whale: 'shark_whale',
  megamouth: 'shark_whale',
  nurse: 'shark_whale',
  greenland: 'shark_whale',
  // Goblin Shark archetype (elongated deep/abyssal snout & slender deep-sea body)
  goblin: 'shark_goblin',
  sixgill: 'shark_goblin',
  cookie: 'shark_goblin',
  frilled: 'shark_goblin',
  lantern: 'shark_goblin',
  // Megalodon hero mesh (WO-SA-B64-V2A P3B shark_megalodon.glb). Not one of the 20 playable
  // species in depth-config.js; aliases let Game Logic / boss spawns address it by key.
  megalodon: 'shark_megalodon',
  meg: 'shark_megalodon',
});

// Exact hero species whose baked PBR albedo stays 100% unmodified (#FFFFFF multiplier)
const UNMODIFIED_HERO_SPECIES = new Set(['white', 'hammer', 'thresher', 'whale', 'goblin', 'tiger', 'megalodon', 'meg']);

const ARCHETYPE_KEYS = [
  'shark_great_white',
  'shark_hammerhead',
  'shark_thresher',
  'shark_whale',
  'shark_goblin',
  // WO-SA-B64-V2A upgraded hero sharks (assets-v2/models-p3-sharks/)
  'shark_tiger',
  'shark_megalodon',
];

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _euler = new THREE.Euler();

/**
 * WO-SA-B64-V1C / V1C-2: GPU vertex-shader swim deformation + jaw chomp (onBeforeCompile, PBR kept).
 * Model space: nose +X, tail -X, lateral Z, vertical Y; length normalized around [-halfLen, +halfLen].
 *
 * Swim modes (each gets its own material.customProgramCacheKey, + '_inst' for InstancedMesh):
 *   tail_s_curve   - head-anchored travelling S-curve lateral wave, amplitude grows head -> tail
 *   flipper_flap   - vertical flipper flap growing along the lateral span abs(z)
 *   tentacle_pulse - mantle radial pulse + trailing tentacle wave toward -X
 * Instanced pools add a per-instance phase from gl_InstanceID so schools never swim in lockstep.
 */
export const SWIM_MODES = Object.freeze({
  TAIL_S_CURVE: 'tail_s_curve',
  FLIPPER_FLAP: 'flipper_flap',
  TENTACLE_PULSE: 'tentacle_pulse',
});

// Creature kind / pool -> swim mode (Phase-3 GLBs wired in WO-SA-B64-V2A)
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
};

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

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSwimTime = uniforms.uSwimTime;
    shader.uniforms.uSwimSpeed = uniforms.uSwimSpeed;
    shader.uniforms.uSwimAmp = uniforms.uSwimAmp;
    shader.uniforms.uChomp = uniforms.uChomp;
    shader.uniforms.uHalfLen = uniforms.uHalfLen;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSwimTime;
        uniform float uSwimSpeed;
        uniform float uSwimAmp;
        uniform float uChomp;
        uniform float uHalfLen;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float saInstPhase = 0.0;` + INST_PHASE_GLSL + SWIM_GLSL[mode] + `
        float nx = clamp(transformed.x / max(uHalfLen, 0.01), -1.0, 1.0);
        if (uChomp > 0.001 && nx > 0.35) {
          float jawMask = smoothstep(0.35, 0.92, nx);
          float openAmt = uChomp * uHalfLen * 0.22 * jawMask;
          if (transformed.y < 0.0) {
            transformed.y -= openAmt;
          } else {
            transformed.y += openAmt * 0.35;
          }
        }`
      );
  };
  material.customProgramCacheKey = () => `sa_swim_${mode}_${opts.instanced ? 'inst' : 'single'}`;
  material.userData.saSwimMode = mode;
  material.needsUpdate = true;
  return uniforms;
}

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

// Shortest signed angle difference in (-PI, PI]
function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Move 'cur' toward 'target' at a constant angular speed so a 180 deg flip completes in TURN_180_S.
const TURN_180_S = 0.28;
const TURN_RATE = Math.PI / TURN_180_S; // rad/s
function stepYaw(cur, target, dt, dir) {
  let d = angleDelta(cur, target);
  // Exact 180 deg: both arcs are equal; pick the stored turn direction (camera-side, nose toward +Z)
  if (Math.abs(Math.abs(d) - Math.PI) < 1e-4) d = dir * Math.PI;
  const maxStep = TURN_RATE * dt;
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
      // Preserve emissive / emissiveMap / emissiveIntensity (critical for predator_anglerfish cyan esca lure!)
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

  // WO-SA-B64-V1C: persistent player orientation (smooth ~0.28 s 3D turn arc, banking roll, pitch)
  let playerOrientInit = false;
  let playerYaw = 0;
  let playerPitch = 0;
  let playerRoll = 0;
  let lastPlayerScale = -1;

  // WO-SA-B64-V1C-2: per-entity smoothed heading for swimming NPCs, keyed by entity id
  // (stable fallback key when id is omitted). Plain objects, recycled; stale keys pruned.
  const npcHeadings = new Map();
  let syncFrame = 0;
  let fallbackCounter = 0;
  const fallbackKeys = new Map(); // species/pool -> array of keys handed out this frame (positional fallback)
  const fallbackUsed = new Map();

  // Player shark holder + 5 pre-built archetype instances (only 1 visible at a time = 1 draw call)
  const playerHolder = new THREE.Group();
  playerHolder.name = 'SA_PlayerShark';
  worldGroup.add(playerHolder);
  playerHolder.rotation.order = 'YXZ';
  const playerArchetypes = Object.create(null);
  let activePlayerSlot = null;
  let currentSpeciesKey = 'white';

  // Instanced prey pools (1 draw call per species!)
  const instancedPools = Object.create(null);
  const INST_CONFIGS = [
    { key: 'prey_school_fish', max: 64, defaultLenM: SCALE_LADDER.small_fish, swimSpeed: 9.0, swimAmp: 0.15 },
    { key: 'prey_tuna', max: 24, defaultLenM: SCALE_LADDER.tuna, swimSpeed: 7.5, swimAmp: 0.11 },
    { key: 'prey_turtle', max: 16, defaultLenM: SCALE_LADDER.turtle, swimSpeed: 3.6, swimAmp: 0.05 },
    { key: 'plankton', max: 48, defaultLenM: 0.16, swimSpeed: 2.0, swimAmp: 0.04, procedural: true },
    // WO-SA-B64-V2A Phase-3 creatures: 1 draw call per species, gl_InstanceID phase desync,
    // smooth 3D yaw turning via the per-entity heading Map (same path as every swimming NPC).
    { key: 'prey_octopus', max: 12, defaultLenM: 1.2, swimSpeed: 3.2, swimAmp: 0.12, procKind: 'octopus', procLenM: 1.2 },
    { key: 'predator_ichthyosaur', max: 6, defaultLenM: 8.0, swimSpeed: 5.2, swimAmp: 0.11 },
    { key: 'predator_plesiosaur', max: 4, defaultLenM: 12.0, swimSpeed: 3.4, swimAmp: 0.07 },
    { key: 'predator_mosasaur', max: 4, defaultLenM: 16.0, swimSpeed: 4.4, swimAmp: 0.12 },
  ];

  // Pooled individual objects (enemy sharks, Phase-2 deep/apex predators, swimmers, surfers, vessels)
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

  // Title Stage elements (DOM renders the crisp title_shark_attack_v2.png emblem;
  // 3D stage renders the unobstructed lit PBR Great White shark swimming & chomping)
  let titleShark = null;
  let titleSharkUniforms = null;
  let titleSharkProcedural = false;
  let titleElapsed = 0;
  // Title hero pose (WO-SA-FIX-2). Yaw offset sign chosen from rendered screenshots.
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
    // Non-species hero aliases (e.g. 'megalodon' / 'meg') resolve straight to their archetype
    const aliasArch = !SHARK_SPECIES_BY_KEY[speciesKey] ? SPECIES_TO_ARCHETYPE[speciesKey] : null;
    const sp = SHARK_SPECIES_BY_KEY[speciesKey] || SHARK_SPECIES_BY_KEY.white;
    currentSpeciesKey = aliasArch ? speciesKey : sp.key;
    const archKey = aliasArch || SPECIES_TO_ARCHETYPE[sp.key] || 'shark_great_white';
    const slot = playerArchetypes[archKey] || playerArchetypes.shark_great_white;

    for (const k of Object.keys(playerArchetypes)) {
      playerArchetypes[k].object.visible = (playerArchetypes[k] === slot);
    }
    activePlayerSlot = slot;

    if (slot && slot.material) {
      if (UNMODIFIED_HERO_SPECIES.has(currentSpeciesKey)) {
        slot.material.color.set('#FFFFFF');
      } else {
        slot.material.color.set(sp.colors.hi || sp.colors.body).lerp(new THREE.Color('#FFFFFF'), 0.28);
      }
      if (sp.key === 'lantern' || sp.key === 'cookie') {
        slot.material.emissive.set('#1C6F9C');
        slot.material.emissiveIntensity = 0.24;
      } else {
        slot.material.emissive.set('#000000');
        slot.material.emissiveIntensity = 0;
      }
    }
  }

  function initFromAssets(force = false) {
    if (initialized && !force) return;
    if (initialized && force) clearBuiltEntities();
    initialized = true;

    const gwTpl = assetLoader ? assetLoader.getModel('shark_great_white') : null;

    // 1. Build all 5 player shark archetypes (fallback to great white or procedural if absent)
    for (const archKey of ARCHETYPE_KEYS) {
      const tpl = (assetLoader && assetLoader.getModel(archKey)) || gwTpl;
      let built;
      if (tpl) {
        built = cloneTemplateWithSwim(tpl, {
          mode: SWIM_MODE_BY_KIND.player_shark,
          swimSpeed: archKey === 'shark_whale' ? 3.8 : 5.5,
          swimAmp: archKey === 'shark_thresher' ? 0.16 : 0.12,
        });
      } else {
        const fb = assetLoader.createProceduralFallback('shark', 'white');
        const fu = attachSwimToGroup(fb.group, fb.lengthM, { mode: SWIM_MODE_BY_KIND.player_shark });
        built = { object: fb.group, lengthM: fb.lengthM, uniforms: fu[0] || null, swimUniforms: fu, material: null, isProcedural: true };
      }
      built.object.visible = false;
      playerHolder.add(built.object);
      playerArchetypes[archKey] = built;
    }
    applySpeciesLook(currentSpeciesKey || 'white');

    // 2. Instanced prey pools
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
        // Lit procedural fallback shaped for this creature (e.g. octopus), never a bare blob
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

      const inst = new THREE.InstancedMesh(geo, mat, cfg.max);
      inst.count = 0;
      inst.frustumCulled = false;
      inst.name = `INST_${cfg.key}`;
      worldGroup.add(inst);
      instancedPools[cfg.key] = { mesh: inst, max: cfg.max, baseLenM, uniforms: swimUniforms, count: 0, isProcedural: !(tpl && tpl.geometry && tpl.material) };
    }

    // 3. Individual object pools
    for (const spec of POOL_SPECS) {
      const items = [];
      const tpl = spec.tplKey && assetLoader ? assetLoader.getModel(spec.tplKey) : null;
      for (let i = 0; i < spec.max; i++) {
        const holder = new THREE.Group();
        let baseLenM = 1.0;
        let uniforms = null;
        let itemUniforms = [];
        if (tpl) {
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
          // Slightly darken enemy sharks so they contrast with player; NEVER touch predator_anglerfish emissive!
          if (spec.key === 'enemy_shark' && built.material) {
            built.material.color.set('#C5CCD6');
          }
        } else {
          const fb = assetLoader.createProceduralFallback(spec.procKind || 'swimmer', 'white');
          holder.add(fb.group);
          baseLenM = fb.lengthM;
          // Procedural fallbacks for swimming pools (e.g. deep_critter octopus) still get their swim mode
          if (SWIM_MODE_BY_KIND[spec.key] && (spec.swim || spec.key === 'deep_critter')) {
            itemUniforms = attachSwimToGroup(fb.group, fb.lengthM, {
              mode: SWIM_MODE_BY_KIND[spec.key],
              swimSpeed: spec.swimSpeed ?? 3.2,
              swimAmp: spec.swimAmp ?? 0.12,
            });
            uniforms = itemUniforms[0] || null;
          }
        }
        holder.visible = false;
        worldGroup.add(holder);
        items.push({ holder, baseLenM, uniforms, swimUniforms: itemUniforms.length ? itemUniforms : (uniforms ? [uniforms] : []), isProcedural: !tpl });
      }
      objectPools[spec.key] = { items, used: 0 };
    }

    // 4. 3D Title Stage (unobstructed front-facing lit 3D PBR Great White shark;
    // index.html renders the crisp DOM SHARK ATTACK emblem — never draw a 3D/amber fallback slab)
    if (gwTpl) {
      const built = cloneTemplateWithSwim(gwTpl, { mode: SWIM_MODE_BY_KIND.player_shark, swimSpeed: 3.6, swimAmp: 0.08 });
      titleShark = built.object;
      titleSharkUniforms = built.uniforms;
      titleSharkProcedural = false;
    } else {
      titleShark = assetLoader.createProceduralFallback('shark', 'white').group;
      titleSharkUniforms = null;
      titleSharkProcedural = true;
    }
    titleShark.rotation.set(TITLE_HERO_PITCH, -Math.PI / 2 + TITLE_HERO_YAW_OFF, 0);
    titleShark.position.set(0, -1.6, -2.2);
    titleGroup.add(titleShark);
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
    titleGroup.visible = true;

    const aspect = camera.aspect || 1.77;
    const camDist = aspect < 1.0 ? (11.5 / Math.max(0.45, aspect)) * 0.65 : 10.5;
    camera.position.set(0, -1.1, camDist);
    camera.lookAt(0, -1.3, 0);

    if (titleShark) {
      const introT = Math.min(1, titleElapsed / 1.4);
      const easeOut = 1 - Math.pow(1 - introT, 3);
      const zPos = -7.5 + easeOut * 5.6;
      // WO-SA-FIX-2: settle at a dramatic 3/4 hero angle (~22 deg yaw off front-facing -PI/2)
      // with a slight upward pitch so eyes, gills, dorsal + pectoral fins and the countershaded
      // flank read as a lit 3D PBR Great White (was dead front-on silhouette at -PI/2).
      const yaw = -Math.PI * 0.25 - easeOut * (Math.PI * 0.25 - TITLE_HERO_YAW_OFF);
      const idleBob = Math.sin(time * 1.8) * 0.14;
      titleShark.position.set(Math.sin(time * 0.9) * 0.12, -1.55 + idleBob, zPos);
      titleShark.rotation.set(TITLE_HERO_PITCH + Math.sin(time * 1.3) * 0.03, yaw, Math.sin(time * 1.1) * 0.04);
      titleShark.scale.setScalar(0.88 + easeOut * 0.34);

      if (titleSharkUniforms) {
        titleSharkUniforms.uSwimTime.value = time;
        let chomp = 0.65;
        if (titleElapsed > 1.4 && titleElapsed < 1.95) {
          const snapPhase = (titleElapsed - 1.4) / 0.55;
          chomp = 0.85 - Math.sin(snapPhase * Math.PI) * 0.72;
        } else if (titleElapsed >= 1.95) {
          chomp = 0.72 + Math.sin(time * 2.2) * 0.06;
        }
        titleSharkUniforms.uChomp.value = chomp;
      }
    }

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
    // WO-SA-B64-V2A: Phase-3 creatures use their own GLB instanced pools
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
    return { mode: 'inst', pool: 'prey_school_fish', defaultLen: SCALE_LADDER.small_fish };
  }

  // Stable heading key: entity id when present; otherwise pool + occurrence order within the pool
  // this frame is NOT stable, so fall back to a coarse position-independent object tag if provided,
  // else pool + spawn index stored on the entity by the simulation is unavailable -> pool + list order.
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

    // 1. Sync player shark (using active Phase-1/Phase-2 archetype)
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
    // Scale writes only when changed (avoid redundant matrix updates)
    if (scale !== lastPlayerScale) {
      playerHolder.scale.setScalar(scale);
      lastPlayerScale = scale;
    }

    const vx = p.vx ?? 0;
    const vy = p.vy ?? 0;
    const facingLeft = p.facing !== undefined ? p.facing < 0 : (vx < -0.15);
    const speedMag = Math.hypot(vx, vy);
    const targetYaw = facingLeft ? Math.PI : 0;

    // Pitch follows vertical velocity (nose +X up when vy > 0 for both headings, order 'YXZ',
    // pitch stored in rotation.z), clamped to +/-0.55 rad; breaches tilt the nose up.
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
      // Speed-scaled swim: faster, wider tail whip when boosting/chasing; calm glide when cruising
      const spdN = Math.min(1, speedMag / Math.max(1, playerLenM * 4.0));
      const swimSpeed = p.boost ? 10.5 : (4.2 + 3.6 * spdN);
      const swimAmp = (p.boost ? 0.19 : 0.085) + 0.055 * spdN;
      const chomp = Math.max(0, Math.min(1, p.chomp ?? p.bite ?? 0));
      const us = activePlayerSlot.swimUniforms && activePlayerSlot.swimUniforms.length ? activePlayerSlot.swimUniforms : [activePlayerSlot.uniforms];
      for (let u = 0; u < us.length; u++) {
        us[u].uSwimTime.value = time;
        us[u].uSwimSpeed.value = swimSpeed;
        us[u].uSwimAmp.value = swimAmp;
        us[u].uChomp.value = chomp;
      }
    }

    // 2. Reset pool counters
    syncFrame += 1;
    fallbackUsed.clear();
    for (const k of Object.keys(instancedPools)) {
      instancedPools[k].count = 0;
      instancedPools[k].uniforms.uSwimTime.value = time;
    }
    for (const k of Object.keys(objectPools)) {
      objectPools[k].used = 0;
    }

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

    // 3. Populate instanced & individual pools (1:1 metre scale parity)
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

      // Smooth heading for swimming NPCs (tracked by entity id); waterline craft keep direct facing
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
          // Re-appeared after being gone: snap-free reset to its current heading (no spin-in)
          st.yaw = tYaw;
          st.pitch = tPitch;
          st.roll = 0;
        }
        st.seen = syncFrame;
        const t = stepYaw(st.yaw, tYaw, safeDt, -1);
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
        item.holder.scale.setScalar(sc);
        item.holder.visible = true;
        if (item.swimUniforms && item.swimUniforms.length) {
          const eSpd = Math.hypot(evx, evy);
          const spdN = Math.min(1, eSpd / Math.max(0.5, lenM * 3.0));
          for (let u = 0; u < item.swimUniforms.length; u++) {
            const un = item.swimUniforms[u];
            un.uSwimTime.value = time + i * 0.7;
            un.uSwimSpeed.value = (un.baseSpeed ?? (un.baseSpeed = un.uSwimSpeed.value)) * (0.75 + 0.5 * spdN);
          }
          if (item.uniforms) item.uniforms.uChomp.value = e.chomp ?? 0;
        }
      }
    }

    // Prune stale NPC heading keys (~every 2 s) so the Map never grows unbounded
    if ((syncFrame & 127) === 0) {
      for (const [k, st] of npcHeadings) {
        if (syncFrame - st.seen > 240) npcHeadings.delete(k);
      }
      if (npcHeadings.size > 1024) npcHeadings.clear();
    }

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

  function dispose() {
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

/**
 * Shark Attack — Offline assets-v2/ GLB, PBR Texture & Zones Loader
 * + Lit Procedural PBR Fallback for unstaged species & props.
 *
 * Conventions (locked):
 *   - 1 unit = 1 m, Y-up, nose +X, tail -X
 *   - Creatures centered on (0,0,0); surfer & vessels waterline at Y = 0
 *   - Zero CDN calls; zero speculative 404 fetches
 */

import * as THREE from '../../vendor/three/three.module.min.js';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { SHARK_SPECIES_BY_KEY, SCALE_LADDER } from '../config/depth-config.js';

const DEFAULT_ENV_TEXTURES = [
  { key: 'seabed_sand_albedo', file: 'seabed_sand_albedo.png', srgb: true, repeat: true },
  { key: 'seabed_sand_normal', file: 'seabed_sand_normal.png', srgb: false, repeat: true },
  { key: 'seabed_rock_albedo', file: 'seabed_rock_albedo.png', srgb: true, repeat: true },
  { key: 'seabed_rock_normal', file: 'seabed_rock_normal.png', srgb: false, repeat: true },
  { key: 'caustics_tile', file: 'caustics_tile.png', srgb: false, repeat: true },
  { key: 'water_normal_tile', file: 'water_normal_tile.png', srgb: false, repeat: true },
  { key: 'godray_beam_alpha', file: 'godray_beam_alpha.png', srgb: false, repeat: false },
];

const FALLBACK_MODEL_FILES = [
  { filename: 'shark_great_white.glb', target_length_m: 4.5, waterline: false },
  { filename: 'prey_school_fish.glb', target_length_m: 0.35, waterline: false },
  { filename: 'prey_tuna.glb', target_length_m: 1.4, waterline: false },
  { filename: 'prey_turtle.glb', target_length_m: 1.1, waterline: false },
  { filename: 'surfer.glb', target_length_m: 2.2, waterline: true },
  { filename: 'vessel_sailboat.glb', target_length_m: 9.0, waterline: true },
  { filename: 'vessel_cargo.glb', target_length_m: 140.0, waterline: true },
  { filename: 'vessel_tanker.glb', target_length_m: 300.0, waterline: true },
];

function stripExt(filename) {
  return String(filename || '').replace(/\.glb$/i, '');
}

function joinUrl(base, rel) {
  const b = String(base || '').replace(/\/+$/, '');
  const r = String(rel || '').replace(/^\/+/, '');
  return b ? `${b}/${r}` : r;
}

/**
 * Normalize a loaded GLTF scene to 1 unit = 1 m, nose +X, Y-up, and extract primary mesh/geometry/material.
 */
function normalizeModelTemplate(gltfScene, entry) {
  const key = stripExt(entry.filename);
  const root = gltfScene;
  root.name = `TPL_${key}`;

  // Measure raw bounds
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);

  const targetLen = Number(entry.target_length_m) || size.x || 1.0;
  const rawLen = Math.max(size.x, 1e-4);
  const scaleFix = Math.abs(rawLen - targetLen) / targetLen > 0.02 ? (targetLen / rawLen) : 1.0;
  if (scaleFix !== 1.0) {
    root.scale.multiplyScalar(scaleFix);
    root.updateMatrixWorld(true);
    box.setFromObject(root);
    box.getSize(size);
  }

  let primaryMesh = null;
  let triCount = 0;
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      if (!primaryMesh) primaryMesh = obj;
      const g = obj.geometry;
      if (g) {
        if (g.index) triCount += g.index.count / 3;
        else if (g.attributes.position) triCount += g.attributes.position.count / 3;
      }
      // Ensure standard PBR material properties are mobile-friendly
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && m.isMeshStandardMaterial) {
          m.envMapIntensity = m.envMapIntensity ?? 0.6;
        }
      }
    }
  });

  const isWaterline = entry.waterline !== undefined
    ? Boolean(entry.waterline)
    : /waterline/i.test(entry.pivot_convention || '') || /^(surfer|vessel_)/.test(key);

  return {
    key,
    filename: entry.filename,
    scene: root,
    primaryMesh,
    geometry: primaryMesh ? primaryMesh.geometry : null,
    material: primaryMesh ? primaryMesh.material : null,
    lengthM: targetLen,
    bbox: box.clone(),
    size: size.clone(),
    waterline: isWaterline,
    swimUndulationReady: Boolean(entry.swim_undulation_ready),
    triCount: Math.round(triCount),
  };
}

/**
 * Create a clean, lit procedural 3D PBR mesh fallback for any unstaged species or prop.
 * All geometries follow 1 unit = 1 m, nose +X, Y-up.
 */
export function createProceduralFallback(kind, speciesId = 'white') {
  const group = new THREE.Group();
  group.name = `PROC_${kind}_${speciesId}`;

  if (kind === 'shark' || kind === 'player_shark' || kind === 'enemy_shark') {
    const sp = SHARK_SPECIES_BY_KEY[speciesId] || SHARK_SPECIES_BY_KEY.white;
    const len = sp.adultLenM || 4.0;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: sp.colors.body,
      roughness: 0.42,
      metalness: 0.08,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: sp.colors.belly,
      roughness: 0.55,
      metalness: 0.04,
    });

    // Fusiform body aligned along X (length = len)
    const bodyGeo = new THREE.CapsuleGeometry(len * 0.11, len * 0.58, 8, 16);
    bodyGeo.rotateZ(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(body);

    const bellyGeo = new THREE.CapsuleGeometry(len * 0.095, len * 0.50, 6, 12);
    bellyGeo.rotateZ(Math.PI / 2);
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    belly.position.set(0.02 * len, -0.04 * len, 0);
    group.add(belly);

    // Dorsal fin
    const dorsalGeo = new THREE.ConeGeometry(len * 0.08, len * 0.22, 4);
    dorsalGeo.scale(1.2, 1.0, 0.28);
    const dorsal = new THREE.Mesh(dorsalGeo, bodyMat);
    dorsal.position.set(0.04 * len, 0.16 * len, 0);
    dorsal.rotation.z = 0.25;
    group.add(dorsal);

    // Tail fin
    const tailGeo = new THREE.ConeGeometry(len * 0.13, len * 0.26, 4);
    tailGeo.scale(0.8, 1.0, 0.2);
    const tail = new THREE.Mesh(tailGeo, bodyMat);
    tail.position.set(-0.44 * len, 0.04 * len, 0);
    tail.rotation.z = -0.9;
    group.add(tail);

    // Pectoral fins
    const pecGeo = new THREE.BoxGeometry(len * 0.16, len * 0.02, len * 0.38);
    const pec = new THREE.Mesh(pecGeo, bodyMat);
    pec.position.set(0.08 * len, -0.05 * len, 0);
    group.add(pec);

    // Hammerhead T-cephalofoil
    if (sp.hammer) {
      const hammerGeo = new THREE.BoxGeometry(len * 0.09, len * 0.05, len * 0.34);
      const hammer = new THREE.Mesh(hammerGeo, bodyMat);
      hammer.position.set(0.38 * len, 0.01 * len, 0);
      group.add(hammer);
    }

    return { group, lengthM: len };
  }

  if (kind === 'swimmer') {
    const len = SCALE_LADDER.swimmer; // 1.8 m
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d8a37f', roughness: 0.65, metalness: 0.02 });
    const suitMat = new THREE.MeshStandardMaterial({ color: '#e6533c', roughness: 0.55, metalness: 0.05 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.65, 6, 10), suitMat);
    torso.rotation.z = Math.PI / 2;
    group.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skinMat);
    head.position.set(0.58, 0.04, 0);
    group.add(head);
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.68, 6, 8), skinMat);
    legs.rotation.z = Math.PI / 2;
    legs.position.set(-0.52, -0.02, 0);
    group.add(legs);
    return { group, lengthM: len };
  }

  if (kind === 'plankton') {
    const len = SCALE_LADDER.plankton; // 0.06 m (visually slightly plump for readability)
    const mat = new THREE.MeshStandardMaterial({
      color: '#a8f0c6',
      emissive: '#3ab88a',
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), mat);
    group.add(mesh);
    return { group, lengthM: len };
  }

  if (kind === 'angler' || kind === 'octopus' || kind === 'glow_fish') {
    const len = kind === 'octopus' ? 1.6 : 1.1;
    const col = kind === 'angler' ? '#3a2c44' : kind === 'octopus' ? '#b84b44' : '#35d0e8';
    const em = kind === 'glow_fish' ? '#19a8c8' : kind === 'angler' ? '#70e8ff' : '#000000';
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: em,
      emissiveIntensity: kind === 'glow_fish' ? 0.65 : kind === 'angler' ? 0.25 : 0,
      roughness: 0.5,
      metalness: 0.08,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(len * 0.28, 10, 8), mat);
    body.scale.set(1.4, 0.85, 0.85);
    group.add(body);
    return { group, lengthM: len };
  }

  // Generic rock / vent / prop fallback
  const mat = new THREE.MeshStandardMaterial({ color: '#4d5d6b', roughness: 0.85, metalness: 0.05 });
  const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), mat);
  group.add(mesh);
  return { group, lengthM: 1.2 };
}

export function createAssetLoader(opts = {}) {
  const assetBase = opts.assetBase ?? 'assets-v2';
  const modelsBase = opts.modelsBase ?? joinUrl(assetBase, 'models');
  const modelsP2Base = opts.modelsP2Base ?? joinUrl(assetBase, 'models-p2');
  const envBase = opts.envBase ?? joinUrl(assetBase, 'env');
  const uiBase = opts.uiBase ?? joinUrl(assetBase, 'ui');

  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const state = {
    manifest: null,
    manifestP2: null,
    zones: null,
    models: Object.create(null),
    textures: Object.create(null),
    titleTexture: null,
    loaded: false,
  };

  function loadGLB(url) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(url, resolve, undefined, reject);
    });
  }

  function loadTexture(url, srgb, repeat) {
    return new Promise((resolve, reject) => {
      texLoader.load(
        url,
        (tex) => {
          tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
          tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        reject
      );
    });
  }

  async function fetchJson(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
    return resp.json();
  }

  async function loadAll(onProgress) {
    const errors = [];
    let manifestAssets = FALLBACK_MODEL_FILES;

    // 1. Load models/manifest.json + env/underwater_zones_v2.json
    try {
      state.manifest = await fetchJson(joinUrl(modelsBase, 'manifest.json'));
      if (state.manifest && Array.isArray(state.manifest.assets) && state.manifest.assets.length > 0) {
        manifestAssets = state.manifest.assets;
      }
    } catch (err) {
      errors.push(`manifest.json: ${err.message}`);
    }

    try {
      state.zones = await fetchJson(joinUrl(envBase, 'underwater_zones_v2.json'));
    } catch (err) {
      errors.push(`underwater_zones_v2.json: ${err.message}`);
    }

    // Phase-2 GLB pack (assets-v2/models-p2/manifest_p2.json — 6 verified Phase-2 GLBs)
    const extraEntries = [];
    if (opts.loadPhase2 !== false) {
      try {
        state.manifestP2 = await fetchJson(joinUrl(modelsP2Base, 'manifest_p2.json'));
        if (state.manifestP2 && Array.isArray(state.manifestP2.assets)) {
          for (const item of state.manifestP2.assets) {
            extraEntries.push({ entry: item, base: modelsP2Base });
          }
        }
      } catch (err) {
        errors.push(`manifest_p2.json: ${err.message}`);
      }
    }
    if (Array.isArray(opts.extraManifests)) {
      for (const extraUrl of opts.extraManifests) {
        try {
          const ex = await fetchJson(extraUrl);
          const exBase = extraUrl.replace(/\/[^/]*$/, '');
          if (ex && Array.isArray(ex.assets)) {
            for (const item of ex.assets) {
              extraEntries.push({ entry: item, base: exBase });
            }
          }
        } catch (err) {
          errors.push(`extraManifest(${extraUrl}): ${err.message}`);
        }
      }
    }

    const modelJobs = [
      ...manifestAssets.map((entry) => ({ entry, base: modelsBase })),
      ...extraEntries,
    ];
    const total = modelJobs.length + DEFAULT_ENV_TEXTURES.length + 1;
    let done = 0;
    const report = (label) => {
      done += 1;
      if (typeof onProgress === 'function') {
        try { onProgress({ loaded: done, total, label }); } catch (_) {}
      }
    };

    // 2. Load all GLBs in parallel
    let glbsLoaded = 0;
    await Promise.all(
      modelJobs.map(async ({ entry, base }) => {
        const url = joinUrl(base, entry.filename);
        try {
          const gltf = await loadGLB(url);
          const tpl = normalizeModelTemplate(gltf.scene, entry);
          state.models[tpl.key] = tpl;
          glbsLoaded += 1;
        } catch (err) {
          errors.push(`GLB ${entry.filename}: ${err.message}`);
        } finally {
          report(entry.filename);
        }
      })
    );

    // 3. Load all 7 env textures in parallel
    let texturesLoaded = 0;
    await Promise.all(
      DEFAULT_ENV_TEXTURES.map(async (t) => {
        const url = joinUrl(envBase, t.file);
        try {
          const tex = await loadTexture(url, t.srgb, t.repeat);
          state.textures[t.key] = tex;
          texturesLoaded += 1;
        } catch (err) {
          errors.push(`Texture ${t.file}: ${err.message}`);
        } finally {
          report(t.file);
        }
      })
    );

    // 4. Load title emblem texture (assets-v2/ui/title_shark_attack_v2.png)
    let titleLoaded = false;
    try {
      state.titleTexture = await loadTexture(joinUrl(uiBase, 'title_shark_attack_v2.png'), true, false);
      titleLoaded = true;
    } catch (err) {
      errors.push(`title_shark_attack_v2.png: ${err.message}`);
    } finally {
      report('title_shark_attack_v2.png');
    }

    state.loaded = true;
    return {
      ok: errors.length === 0,
      glbsLoaded,
      glbsExpected: modelJobs.length,
      texturesLoaded,
      texturesExpected: DEFAULT_ENV_TEXTURES.length,
      zonesLoaded: Boolean(state.zones),
      titleLoaded,
      errors,
      models: state.models,
      textures: state.textures,
      zones: state.zones,
      titleTexture: state.titleTexture,
      manifest: state.manifest,
      manifestP2: state.manifestP2,
    };
  }

  function getModel(key) {
    return state.models[key] || null;
  }

  function getTexture(key) {
    return state.textures[key] || null;
  }

  function dispose() {
    for (const k of Object.keys(state.textures)) {
      if (state.textures[k]) state.textures[k].dispose();
    }
    if (state.titleTexture) state.titleTexture.dispose();
    for (const k of Object.keys(state.models)) {
      const m = state.models[k];
      if (m && m.scene) {
        m.scene.traverse((obj) => {
          if (obj.isMesh) {
            if (obj.geometry) obj.geometry.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
              if (mat && mat.dispose) mat.dispose();
            }
          }
        });
      }
    }
  }

  return {
    loadAll,
    getModel,
    getTexture,
    createProceduralFallback,
    get state() { return state; },
    dispose,
  };
}

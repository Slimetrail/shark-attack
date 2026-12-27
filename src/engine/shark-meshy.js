import * as THREE from '../../vendor/three/three.module.min.js';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';

export const MESHY_SHARKS = Object.freeze([
  'white', 'hammer', 'tiger', 'blacktip', 'reef', 'lemon', 'nurse', 'whale',
  'mako', 'blue', 'bull', 'whitetip', 'thresher', 'sixgill', 'goblin',
  'megamouth', 'cookie', 'frilled', 'lantern', 'greenland',
]);
const supported = new Set(MESHY_SHARKS);
const cache = new Map();
const pending = new Map();
let loader = null;

export function hasMeshyShark(key) {
  return supported.has(key);
}

function mergeMouth(interior, teeth) {
  const parts = [
    [interior, new THREE.Color().setRGB(0.045, 0.012, 0.014)],
    [teeth, new THREE.Color().setRGB(0.88, 0.84, 0.70)],
  ].filter(([g]) => g);
  let vc = 0, ic = 0;
  for (const [g] of parts) {
    vc += g.attributes.position.count;
    ic += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vc * 3);
  const nor = new Float32Array(vc * 3);
  const col = new Float32Array(vc * 3);
  const idx = new Uint32Array(ic);
  const tooth = new Float32Array(vc);
  let vo = 0, io = 0;
  for (const [g, c] of parts) {
    if (g === teeth) tooth.fill(1, vo, vo + g.attributes.position.count);
    const p = g.attributes.position, n = g.attributes.normal;
    pos.set(p.array, vo * 3);
    nor.set(n.array, vo * 3);
    for (let i = 0; i < p.count; i++) {
      col[(vo + i) * 3] = c.r;
      col[(vo + i) * 3 + 1] = c.g;
      col[(vo + i) * 3 + 2] = c.b;
    }
    const count = g.index ? g.index.count : p.count;
    for (let i = 0; i < count; i++) idx[io++] = vo + (g.index ? g.index.array[i] : i);
    vo += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('saTooth', new THREE.BufferAttribute(tooth, 1));
  out.setIndex(new THREE.BufferAttribute(vc < 65536 ? new Uint16Array(idx) : idx, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export function loadMeshyShark(key) {
  if (!supported.has(key)) return Promise.reject(new Error('No Meshy shark for ' + key));
  if (pending.has(key)) return pending.get(key);
  if (!loader) loader = new GLTFLoader();
  const url = new URL('../../assets-v2/meshy-sharks/' + key + '.glb', import.meta.url).href;
  const fetchModel = async () => {
    let gltf;
    try {
      gltf = await loader.loadAsync(url);
    } catch (err) {
      gltf = await loader.loadAsync(url);
    }
    const scene = gltf.scene;
    const get = (name) => scene.getObjectByName(name);
    const body = get('SA_SharkBody');
    const lower = get('SA_LowerJaw');
    const pivot = get('SA_LowerJawHinge');
    if (!body || !lower || !pivot) throw new Error('Incomplete Meshy shark rig: ' + key);
    const texture = body.material.map;
    if (texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
    }
    const upperInterior = get('SA_UpperMouth');
    const upperTeeth = get('SA_UpperTeeth');
    const lowerInterior = get('SA_LowerMouth');
    const lowerTeeth = get('SA_LowerTeeth');
    const model = {
      body: body.geometry,
      lower: lower.geometry,
      upperMouth: mergeMouth(upperInterior?.geometry, upperTeeth?.geometry),
      lowerMouth: mergeMouth(lowerInterior?.geometry, lowerTeeth?.geometry),
      texture,
      pivot: pivot.position.clone(),
      source: get('SA_Meshy_' + key)?.userData || {},
    };
    for (const m of [upperInterior, upperTeeth, lowerInterior, lowerTeeth]) m?.geometry.dispose();
    body.material.dispose();
    cache.set(key, model);
    return model;
  };
  const promise = fetchModel();
  pending.set(key, promise);
  promise.catch(() => pending.delete(key));
  return promise;
}

export function preloadMeshySharks() {
  return Promise.all(MESHY_SHARKS.map(loadMeshyShark));
}

function attachTeethVisibility(material) {
  const uniform = material.userData.saTeethUniform || { value: 0 };
  material.userData.saTeethUniform = uniform;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(material, shader, renderer);
    shader.uniforms.saTeethVisible = uniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + '\n' + 'attribute float saTooth; varying float vSaTooth;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + '\n' + 'vSaTooth = saTooth;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + '\n' + 'uniform float saTeethVisible; varying float vSaTooth;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + '\n' + 'if (vSaTooth > 0.5 && saTeethVisible < 0.5) discard;');
  };
  const prevKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => prevKey() + '|sa_teeth';
  return uniform;
}

export function createMeshyShark(key) {
  const root = new THREE.Group();
  root.name = 'SA_ArticulatedShark_' + key;
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.48, metalness: 0, side: THREE.DoubleSide,
  });
  material.name = 'SA_MeshySkin_' + key;
  const headMaterial = material.clone();
  headMaterial.name = 'SA_MeshyHead_' + key;
  const mouthMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.65,
    metalness: 0, side: THREE.DoubleSide,
  });
  mouthMaterial.name = 'SA_MeshyMouth_' + key;

  const teethVisible = attachTeethVisibility(mouthMaterial);

  if (key === 'lantern' || key === 'cookie') {
    for (const m of [material, headMaterial]) m.userData.meshyGlow = key;
  }

  const upperPivot = new THREE.Group();
  upperPivot.name = 'SA_UpperSnoutHinge';
  const lowerPivot = new THREE.Group();
  lowerPivot.name = 'SA_LowerJawHinge';
  const body = new THREE.Mesh(new THREE.BufferGeometry(), material);
  body.name = 'SA_SharkBody';
  const upper = new THREE.Mesh(new THREE.BufferGeometry(), headMaterial);
  upper.name = 'SA_UpperSnout';
  upper.visible = false;
  const lower = new THREE.Mesh(new THREE.BufferGeometry(), headMaterial);
  lower.name = 'SA_LowerJaw';
  const upperMouth = new THREE.Mesh(new THREE.BufferGeometry(), mouthMaterial);
  upperMouth.name = 'SA_UpperMouth';
  const lowerMouth = new THREE.Mesh(new THREE.BufferGeometry(), mouthMaterial);
  lowerMouth.name = 'SA_LowerMouth';
  const lips = new THREE.Mesh(new THREE.BufferGeometry(), headMaterial);
  lips.name = 'SA_ClosedLips';
  lips.visible = false;
  upperPivot.add(upper, lips, upperMouth);
  lowerPivot.add(lower, lowerMouth);
  root.add(body, upperPivot, lowerPivot);

  const listeners = [];
  function populate(model) {
    body.geometry = model.body;
    lower.geometry = model.lower;
    upperMouth.geometry = model.upperMouth;
    lowerMouth.geometry = model.lowerMouth;
    upperPivot.position.copy(model.pivot);
    lowerPivot.position.copy(model.pivot);
    for (const m of [material, headMaterial]) {
      m.map = model.texture;
      m.needsUpdate = true;
    }
    root.userData.meshyLoaded = true;
    for (const fn of listeners) fn(model);
  }

  const gape = key === 'megamouth' ? 0.88 : 0.74;
  function setJaw(open) {
    const o = Math.max(0, Math.min(1, Number(open) || 0));
    // Pure rotation about a fixed hinge. Neither the snout nor the jaw deforms.
    lowerPivot.rotation.set(0, 0, -gape * o);
    upperPivot.rotation.set(0, 0, 0);
    root.userData.jawOpen = o;
    teethVisible.value = o > 0.04 ? 1 : 0;
  }
  setJaw(0);
  root.userData.species = key;
  root.userData.articulated = true;
  root.userData.meshy = true;
  root.userData.meshyLoaded = false;

  let ready;
  if (cache.has(key)) {
    populate(cache.get(key));
    ready = Promise.resolve();
  } else if (typeof window !== 'undefined') {
    ready = loadMeshyShark(key).then(populate).catch((err) => {
      console.error('[SharkAttack] Meshy shark unavailable:', key, err);
    });
  } else {
    ready = Promise.resolve();
  }
  return {
    object: root, lengthM: 4, material, headMaterial, mouthMaterial,
    upperPivot, lowerPivot, setJaw, ready, isProcedural: true, isMeshy: true,
    attachMouthShader() { attachTeethVisibility(mouthMaterial); },
    onMeshyLoad(fn) {
      listeners.push(fn);
      if (cache.has(key)) fn(cache.get(key));
    },
  };
}

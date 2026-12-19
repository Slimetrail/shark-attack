/**
 * Shark Attack — 3-Layer Underwater Environment, Surface Water, Caustics, God-Rays & Zero-GC Particles
 * Driven by assets-v2/env/underwater_zones_v2.json and locked depth bands (0-1.6 / 1.6-2.8 / 2.8+).
 */

import * as THREE from '../../vendor/three/three.module.min.js';
import { mergeVertices } from '../../vendor/three/BufferGeometryUtils.js';
import { getDepthBlend, UNIT_SCALE } from '../config/depth-config.js';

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
  skyZenith: '#4EA8E8',
  skyHorizon: '#B8E8F8',
};

// Reusable scratch colors/vectors/matrices — ZERO per-frame GC allocations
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

  // Parsed palette colors (populated in initFromAssets)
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
  let qualityCaustics = true;

  // 1. Above-surface sky backdrop (1 draw call, visible above Y = 0)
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

  // 2. Animated vertex-displaced surface water plane at Y = 0 (1 draw call, DoubleSide for Snell's window + breach)
  const waterGeo = new THREE.PlaneGeometry(1800, 900, 48, 24);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4CD0F0'),
    emissive: new THREE.Color('#1F8EB5'),
    emissiveIntensity: 0.52,
    roughness: 0.18,
    metalness: 0.08,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const waterUniforms = { uTime: { value: 0 } };
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float w1 = sin(transformed.x * 0.18 + uTime * 1.9) * 0.28;
        float w2 = cos(transformed.z * 0.22 - uTime * 1.45) * 0.20;
        float w3 = sin((transformed.x + transformed.z) * 0.07 + uTime * 0.9) * 0.35;
        transformed.y += w1 + w2 + w3;`);
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, 0, 0);
  root.add(waterMesh);

  // 3. Seabed sand shelf (Layer 1/2) & deep basalt floor (Layer 3) — 2 draw calls total
  const seabedGeo = new THREE.PlaneGeometry(1600, 500, 24, 8);
  seabedGeo.rotateX(-Math.PI / 2);
  // Subtle organic undulation baked into seabed vertices once
  const sbPos = seabedGeo.attributes.position;
  for (let i = 0; i < sbPos.count; i++) {
    const x = sbPos.getX(i);
    const z = sbPos.getZ(i);
    sbPos.setY(i, Math.sin(x * 0.03) * 1.8 + Math.cos(z * 0.045) * 1.4);
  }
  seabedGeo.computeVertexNormals();

  const sandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C8BA92'),
    roughness: 0.9,
    metalness: 0.02,
  });
  const sandFloor = new THREE.Mesh(seabedGeo, sandMat);
  sandFloor.position.set(0, -UNIT_SCALE.depthMPerScreenHeight * 1.55, -25);
  root.add(sandFloor);

  // Additive caustics projection plane slightly above sand shelf (1 draw call)
  const causticsGeo = new THREE.PlaneGeometry(1200, 380, 1, 1);
  causticsGeo.rotateX(-Math.PI / 2);
  const causticsMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#8EE6FF'),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const causticsMesh = new THREE.Mesh(causticsGeo, causticsMat);
  causticsMesh.position.set(0, -UNIT_SCALE.depthMPerScreenHeight * 1.52, -25);
  root.add(causticsMesh);

  // 4. Instanced rock formations + deep hydrothermal vents (2 draw calls total)
  const ROCK_COUNT = 28;
  // WO-SA-FIX-2: smooth-shaded rounded boulders (welded vertices -> averaged normals, flatShading false)
  // instead of the faceted Dodecahedron; near-white tint lets seabed_rock_albedo read at its true colour.
  const rockGeo = mergeVertices(new THREE.IcosahedronGeometry(3.2, 3));
  rockGeo.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E6E2DA'),
    flatShading: false,
    roughness: 0.88,
    metalness: 0.06,
  });
  // WO-SA-FIX-2: world-space triplanar projection of seabed_rock_albedo. The sphere UVs pinch at the
  // poles and stretch the cracked-rock texture into horizontal bands; triplanar keeps it as rock.
  rockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + `
        varying vec3 vSaRockPos;
        varying vec3 vSaRockNrm;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + `
        {
          vec4 rp = vec4(transformed, 1.0);
          vec3 rn = objectNormal;
          #ifdef USE_INSTANCING
            rp = instanceMatrix * rp;
            rn = mat3(instanceMatrix) * rn;
          #endif
          vSaRockPos = (modelMatrix * rp).xyz;
          vSaRockNrm = normalize(mat3(modelMatrix) * rn);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + `
        varying vec3 vSaRockPos;
        varying vec3 vSaRockNrm;`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec3 saBw = pow(abs(normalize(vSaRockNrm)), vec3(4.0));
          saBw /= max(1e-4, saBw.x + saBw.y + saBw.z);
          float saSc = 0.11; // ~9 m per texture tile
          vec4 saCx = texture2D(map, vSaRockPos.zy * saSc);
          vec4 saCy = texture2D(map, vSaRockPos.xz * saSc);
          vec4 saCz = texture2D(map, vSaRockPos.xy * saSc);
          vec4 sampledDiffuseColor = saCx * saBw.x + saCy * saBw.y + saCz * saBw.z;
          diffuseColor *= sampledDiffuseColor;
        #endif`);
  };
  rockMat.customProgramCacheKey = () => 'sa_rock_triplanar_v1';
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rockInst.frustumCulled = false;
  const SEABED_Y = -UNIT_SCALE.depthMPerScreenHeight * 1.55; // sand shelf centre Y (-93 m)
  for (let i = 0; i < ROCK_COUNT; i++) {
    const rx = ((i * 53.7) % 260) - 130;
    // Background only: every boulder sits behind the gameplay plane (z <= -12), never mid-water foreground
    const rz = -12 - ((i * 7.1) % 34);
    // Boulder-sized (radius ~2-6 m), not hill-sized: reads as a rocky reef on the shelf
    const sx = 0.7 + (i % 5) * 0.28;
    const sy = 0.55 + (i % 4) * 0.18; // squat boulders resting on the shelf
    const sz = 0.7 + (i % 3) * 0.25;
    // Anchored ON the seabed: follow the baked shelf undulation, sink slightly so the base is buried
    const floorY = SEABED_Y + Math.sin(rx * 0.03) * 1.8 + Math.cos(rz * 0.045) * 1.4;
    const ry = floorY + 3.2 * sy * 0.45;
    _pos.set(rx, ry, rz);
    _euler.set((i % 7) * 0.2, (i % 11) * 0.5, 0);
    _quat.setFromEuler(_euler);
    _scl.set(sx, sy, sz);
    _mat4.compose(_pos, _quat, _scl);
    rockInst.setMatrixAt(i, _mat4);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  root.add(rockInst);

  // Hydrothermal vents in Layer 3 (depthRaw >= 2.8 => Y <= -168 m) — 1 draw call
  const VENT_COUNT = 10;
  const ventGeo = new THREE.CylinderGeometry(0.9, 2.6, 8.5, 7, 1, false);
  const ventMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B2432'),
    emissive: new THREE.Color('#3B2A1E'),
    emissiveIntensity: 0.35, // stays dimmer than creature glow per silhouette_protection
    roughness: 0.92,
    metalness: 0.08,
  });
  const ventInst = new THREE.InstancedMesh(ventGeo, ventMat, VENT_COUNT);
  ventInst.frustumCulled = false;
  for (let i = 0; i < VENT_COUNT; i++) {
    const vx = ((i * 37.3) % 220) - 110;
    const vy = -176 - (i % 4) * 18;
    const vz = -16 - (i % 5) * 5;
    _pos.set(vx, vy, vz);
    _quat.identity();
    _scl.set(1 + (i % 3) * 0.35, 1 + (i % 2) * 0.45, 1 + (i % 3) * 0.35);
    _mat4.compose(_pos, _quat, _scl);
    ventInst.setMatrixAt(i, _mat4);
  }
  ventInst.instanceMatrix.needsUpdate = true;
  root.add(ventInst);

  // 5. Volumetric-look god-ray beams (InstancedMesh of 6 beams = 1 draw call, strictly below Y = 0)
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

  // 6. Zero-GC Pooled Particle System (2 draw calls total: ambient bubbles/snow + dynamic burst splashes/chomp)
  const AMB_COUNT = 80;
  const ambPositions = new Float32Array(AMB_COUNT * 3);
  const ambVel = new Float32Array(AMB_COUNT * 3);
  for (let i = 0; i < AMB_COUNT; i++) {
    ambPositions[i * 3 + 0] = (Math.random() - 0.5) * 70;
    ambPositions[i * 3 + 1] = -Math.random() * 55;
    ambPositions[i * 3 + 2] = (Math.random() - 0.5) * 28 - 4;
    ambVel[i * 3 + 0] = (Math.random() - 0.5) * 0.4;
    ambVel[i * 3 + 1] = 0.4 + Math.random() * 1.1;
    ambVel[i * 3 + 2] = 0;
  }
  // WO-SA-FIX-2: tiny procedural 32x32 round bubble sprite (soft bright rim, translucent watery
  // centre, smooth alpha falloff to 0 at the edge) so points render as round droplets, not squares.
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
          const rim = Math.exp(-Math.pow((d - 0.72) / 0.16, 2)); // soft bright rim
          const core = 0.28 * (1 - d * d);                         // translucent watery centre
          const e = Math.min(1, Math.max(0, (d - 0.86) / 0.14));
          const edge = 1 - e * e * (3 - 2 * e);                    // fade to 0 at edge
          const spec = Math.exp(-((dx + 0.3) * (dx + 0.3) + (dy + 0.32) * (dy + 0.32)) / 0.025) * 0.6; // glint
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
  const ambMat = new THREE.PointsMaterial({
    color: new THREE.Color('#D4F2FF'),
    map: bubbleTex,
    size: 0.42,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    alphaTest: 0.01,
    sizeAttenuation: true,
  });
  const ambPoints = new THREE.Points(ambGeo, ambMat);
  ambPoints.frustumCulled = false;
  root.add(ambPoints);

  // Dynamic burst pool (breach splashes, chomp foam/scale sparkles, trail bubbles)
  const BURST_MAX = 180;
  const burstPos = new Float32Array(BURST_MAX * 3);
  const burstVel = new Float32Array(BURST_MAX * 3);
  const burstLife = new Float32Array(BURST_MAX);
  const burstMaxLife = new Float32Array(BURST_MAX);
  const burstGravity = new Float32Array(BURST_MAX);
  for (let i = 0; i < BURST_MAX; i++) {
    burstPos[i * 3 + 1] = -9999;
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
    opacity: 0.9,
    depthWrite: false,
    alphaTest: 0.01,
    sizeAttenuation: true,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  root.add(burstPoints);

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
        1.2 // gentle bubble buoyancy
      );
    }
  }

  function emitBubbles(x, y, z = 0, count = 4) {
    const n = Math.max(1, Math.round(count * qualityParticleScale));
    for (let i = 0; i < n; i++) {
      spawnBurstParticle(
        x + (Math.random() - 0.5) * 0.6,
        y + (Math.random() - 0.5) * 0.4,
        z + (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.7,
        1.0 + Math.random() * 1.6,
        (Math.random() - 0.5) * 0.4,
        0.6 + Math.random() * 0.8,
        0.9
      );
    }
  }

  function initFromAssets() {
    if (!assetLoader) return;
    const tex = assetLoader.state.textures;
    const zData = assetLoader.state.zones;

    if (tex.water_normal_tile) {
      tex.water_normal_tile.repeat.set(32, 16);
      waterMat.normalMap = tex.water_normal_tile;
      waterMat.normalScale.set(0.6, 0.6);
      waterMat.needsUpdate = true;
    }
    if (tex.seabed_sand_albedo) {
      tex.seabed_sand_albedo.repeat.set(42, 14);
      sandMat.map = tex.seabed_sand_albedo;
      sandMat.needsUpdate = true;
    }
    if (tex.seabed_sand_normal) {
      tex.seabed_sand_normal.repeat.set(42, 14);
      sandMat.normalMap = tex.seabed_sand_normal;
      sandMat.normalScale.set(0.85, 0.85);
      sandMat.needsUpdate = true;
    }
    if (tex.seabed_rock_albedo) {
      tex.seabed_rock_albedo.repeat.set(2, 2);
      rockMat.map = tex.seabed_rock_albedo;
      rockMat.needsUpdate = true;
    }
    if (tex.seabed_rock_normal) {
      tex.seabed_rock_normal.repeat.set(2, 2);
      rockMat.normalMap = tex.seabed_rock_normal;
      rockMat.normalScale.set(0.9, 0.9);
      rockMat.needsUpdate = true;
    }
    if (tex.caustics_tile) {
      tex.caustics_tile.repeat.set(28, 10);
      causticsMat.map = tex.caustics_tile;
      causticsMat.needsUpdate = true;
    }
    if (tex.godray_beam_alpha) {
      rayUniforms.uMap.value = tex.godray_beam_alpha;
      rayUniforms.uHasMap.value = 1.0;
    }

    // Parse locked palette & fog from underwater_zones_v2.json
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
    qualityCaustics = tierCfg.causticsEnabled !== false;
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

    // Compute per-layer water background colors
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

    // Above-surface breach sky blend when camera rises above Y = 0
    const airBlend = Math.max(0, Math.min(1, (camY + 0.5) / 4.0));
    if (airBlend > 0) {
      _cBgOut.lerp(_cSky, airBlend * 0.85);
    }
    if (scene.background && scene.background.isColor) {
      scene.background.copy(_cBgOut);
    }

    // Fog color & world-space Exp2 density converted from screen-span fog distances
    _cTmp.copy(pal.l3Fog).lerp(pal.l3FogAbyss, blend.abyssT);
    _cFogOut.setRGB(
      pal.l1Fog.r * blend.l1 + pal.l2Fog.r * blend.l2 + _cTmp.r * blend.l3,
      pal.l1Fog.g * blend.l1 + pal.l2Fog.g * blend.l2 + _cTmp.g * blend.l3,
      pal.l1Fog.b * blend.l1 + pal.l2Fog.b * blend.l2 + _cTmp.b * blend.l3
    );
    if (airBlend > 0) {
      _cFogOut.lerp(_cSky, airBlend * 0.9);
    }

    const farScreens = fogFarScreensL1 * blend.l1 + fogFarScreensL2 * blend.l2 + fogFarScreensL3 * blend.l3;
    const farWorldM = Math.max(24, farScreens * verticalSpanM);
    const underwaterDensity = Math.max(0.0008, Math.min(0.022, 1.45 / farWorldM));
    const finalDensity = underwaterDensity * (1 - airBlend * 0.78);

    if (scene.fog && scene.fog.isFogExp2) {
      scene.fog.color.copy(_cFogOut);
      scene.fog.density = finalDensity;
    }

    // Update the 3 lights (Hemisphere + Sun + Deep Rim)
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
      // WO-SA-FIX-2: brighter sunlit Layer 1 fill (Echo-the-Dolphin sunlit ocean), moody L2, deep L3
      lights.hemi.color.lerp(_cWhite, 0.25 * blend.l1);
      lights.hemi.intensity = 1.7 * blend.l1 + 1.0 * blend.l2 + 0.5 * blend.l3 + airBlend * 0.25;

      _cSun.copy(pal.l1Sun).lerp(pal.l2Sun, blend.l2);
      lights.sun.color.copy(_cSun);
      lights.sun.intensity = Math.max(0.05, 2.8 * blend.l1 + 1.35 * blend.l2 + 0.2 * blend.l3 + airBlend * 0.45);

      // Front-left bounce fill: cool sunlit cyan in L1, deep rim blue in L3
      lights.rim.color.copy(_cRimL1).lerp(pal.l3Rim, Math.min(1, blend.l2 * 0.5 + blend.l3));
      lights.rim.intensity = 1.05 * blend.l1 + 0.7 * blend.l2 + 0.4 * blend.l3;
      // Scale the procedural underwater IBL with depth so L3 stays a deep abyss (anglerfish esca pops)
      if (scene.environment && 'environmentIntensity' in scene) {
        scene.environmentIntensity = 1.0 * blend.l1 + 0.6 * blend.l2 + 0.25 * blend.l3;
      }
    }

    // Track sky, water & seabed horizontally with camera
    skyMesh.position.x = camX;
    skyMesh.visible = camY > -45;
    waterMesh.position.x = camX;
    if (waterMat.normalMap) {
      waterMat.normalMap.offset.set(time * 0.035, time * 0.02);
    }

    sandFloor.position.x = camX;
    causticsMesh.position.x = camX;
    const causticStrength = qualityCaustics && !titleMode ? (0.48 * blend.l1 + 0.16 * blend.l2) : 0;
    causticsMesh.visible = causticStrength > 0.02;
    causticsMat.opacity = causticStrength;
    if (causticsMat.map && causticsMesh.visible) {
      causticsMat.map.offset.set(time * 0.022, time * 0.014);
    }

    // God-rays: Layer 1 -> Layer 2 -> Layer 3 (0); strictly underwater (Y <= -0.2), center clear on Title Stage
    // WO-SA-FIX-2: peak ~0.22 so Layer 1 reads as rich sunlit ocean blue, not blown-out neon cyan bars
    const rayOpacity = (0.18 * blend.l1 + 0.08 * blend.l2) * Math.max(0, 1 - airBlend * 2.2) * (titleMode ? 0.5 : 1.0);
    const activeRays = rayOpacity > 0.015 ? Math.min(MAX_RAYS, qualityGodRayCount) : 0;
    rayInst.count = activeRays;
    rayInst.visible = activeRays > 0;
    rayUniforms.uOpacity.value = rayOpacity;

    if (activeRays > 0) {
      for (let i = 0; i < activeRays; i++) {
        // On Title Stage push rays to left/right frame edges per title_guardrail
        const spread = titleMode
          ? (i < activeRays / 2 ? -12 - i * 4.2 : 12 + (i - activeRays / 2) * 4.2)
          : ((i - (activeRays - 1) * 0.5) * (verticalSpanM * 0.38));
        const sway = Math.sin(time * 0.65 + i * 1.3) * 1.4;
        _pos.set(camX + spread + sway, -0.2, -14 - (i % 3) * 4);
        _euler.set(0, 0, -0.14 + Math.sin(time * 0.4 + i) * 0.03);
        _quat.setFromEuler(_euler);
        const sScale = Math.max(1.0, verticalSpanM / 18);
        _scl.set(sScale, sScale, 1);
        _mat4.compose(_pos, _quat, _scl);
        rayInst.setMatrixAt(i, _mat4);
      }
      rayInst.instanceMatrix.needsUpdate = true;
    }

    // Update ambient bubbles/marine snow around camera (zero GC)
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

    // Update burst particles (zero GC)
    let anyBurst = false;
    for (let i = 0; i < BURST_MAX; i++) {
      if (burstLife[i] <= 0) continue;
      anyBurst = true;
      burstLife[i] -= safeDt;
      const o = i * 3;
      if (burstLife[i] <= 0) {
        burstPos[o + 1] = -9999;
      } else {
        burstVel[o + 1] += burstGravity[i] * safeDt;
        burstPos[o + 0] += burstVel[o + 0] * safeDt;
        burstPos[o + 1] += burstVel[o + 1] * safeDt;
        burstPos[o + 2] += burstVel[o + 2] * safeDt;
      }
    }
    if (anyBurst) burstAttr.needsUpdate = true;
  }

  function dispose() {
    scene.remove(root);
    skyGeo.dispose();
    skyMat.dispose();
    waterGeo.dispose();
    waterMat.dispose();
    seabedGeo.dispose();
    sandMat.dispose();
    causticsGeo.dispose();
    causticsMat.dispose();
    rockGeo.dispose();
    rockMat.dispose();
    ventGeo.dispose();
    ventMat.dispose();
    rayGeo.dispose();
    rayMat.dispose();
    ambGeo.dispose();
    ambMat.dispose();
    burstGeo.dispose();
    burstMat.dispose();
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

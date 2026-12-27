import * as THREE from '../../vendor/three/three.module.min.js';

// Palettes sampled from the approved painted selection portraits.
// [upper back, flank, underside, markings, belly boundary]
export const SHARK_PALETTES = Object.freeze({
  white:     ['#465d70', '#718392', '#d5d8d3', '#354957', -0.30],
  hammer:    ['#3d5365', '#607384', '#cbd0cc', '#2d414f', -0.36],
  tiger:     ['#58543e', '#898066', '#d0cec0', '#302f24', -0.34],
  blacktip:  ['#77786e', '#a09680', '#dedbd0', '#242522', -0.30],
  reef:      ['#4d6273', '#718392', '#d3d6d2', '#252e36', -0.29],
  lemon:     ['#8b7652', '#ad966e', '#d8cfb7', '#6d5a3c', -0.43],
  nurse:     ['#795c43', '#98785a', '#c7b397', '#5e4532', -0.55],
  whale:     ['#30485c', '#4c667a', '#c8ceca', '#d4d9d1', -0.43],
  mako:      ['#354f78', '#5c7395', '#d6d8d5', '#293e60', -0.12],
  blue:      ['#365d91', '#527eae', '#d5dadd', '#2c4b78', -0.18],
  bull:      ['#5d6360', '#85857b', '#d0cfc4', '#494e49', -0.35],
  whitetip:  ['#65665f', '#898579', '#d0cec2', '#e2dfd2', -0.32],
  thresher:  ['#3c4e60', '#5d7183', '#cbd0ce', '#2e3e4d', -0.35],
  sixgill:   ['#4d4942', '#71685c', '#a69d8e', '#9b9180', -0.57],
  goblin:    ['#8c7076', '#a98b8d', '#cbb1ac', '#765b62', -0.48],
  megamouth: ['#454344', '#69625f', '#aaa29a', '#302f30', -0.55],
  cookie:    ['#5e4e46', '#806957', '#8fb5a6', '#302b29', -0.48],
  frilled:   ['#51443d', '#756156', '#978272', '#3d312c', -0.65],
  lantern:   ['#3e3635', '#5d504b', '#183e55', '#36b8df', -0.40],
  greenland: ['#4d535c', '#6d7075', '#929397', '#414750', -0.55],
  megalodon: ['#343d46', '#56616b', '#c6c3b7', '#a7a69b', -0.30],
  sawshark:  ['#6e5943', '#8d7456', '#cfc3aa', '#4b3b2b', -0.38],
});

const cache = new Map();

function entryFor(key, palette) {
  if (cache.has(key)) return cache.get(key);
  const data = new Uint8Array([255, 255, 255, 255]);
  const fallback = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  fallback.needsUpdate = true;
  const entry = { map: { value: fallback }, ready: { value: 0 }, texture: null };
  cache.set(key, entry);
  if (typeof document !== 'undefined') {
    const url = new URL('../../assets-v2/shark-skins/' + key + '.webp', import.meta.url).href;
    new THREE.TextureLoader().load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = 4;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      entry.texture = tex;
      entry.map.value = tex;
      entry.ready.value = 1;
      fallback.dispose();
    }, undefined, (err) => {
      console.warn('[SharkAttack] Shark skin unavailable:', key, err);
    });
  }
  return entry;
}

export function createSharkMaterial(key) {
  entryFor(key);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.43,
    metalness: 0.0,
    envMapIntensity: 0.72,
  });
  material.name = 'SA_RealisticSkin_' + key;
  material.userData.sharkSkin = key;
  material.onBeforeCompile = (shader) => applySharkSkin(material, shader);
  material.customProgramCacheKey = () => 'sa_skin_v8_' + (key === 'lantern' || key === 'cookie' ? 'glow' : 'skin');
  return material;
}

const jawMap = new WeakMap();
export function createJawVisibility(material) {
  const uniform = { value: 0 };
  jawMap.set(material, uniform);
  return uniform;
}
export function copySharkJawVisibility(from, to) {
  if (jawMap.has(from)) jawMap.set(to, jawMap.get(from));
}

export function sharkSkinCacheKey(material) {
  const key = material?.userData?.sharkSkin;
  return key ? '|sa_skin_v8_' + (key === 'lantern' || key === 'cookie' ? 'glow' : 'skin') : '';
}

export function applySharkSkin(material, shader) {
  const key = material?.userData?.sharkSkin;
  if (!key || !cache.has(key)) return;
  const entry = cache.get(key);
  shader.uniforms.saJawVisible = jawMap.get(material) || { value: 1 };
  shader.uniforms.saSkinMap = entry.map;
  shader.uniforms.saSkinReady = entry.ready;
  shader.uniforms.saGlow = { value: (key === 'lantern' || key === 'cookie') ? 1 : 0 };

  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 saSkin;\nvarying vec4 vSaSkin;\nvarying vec2 vSaUv;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSaSkin = saSkin;\nvSaUv = uv;');

  const glow = key === 'lantern' || key === 'cookie';
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
uniform sampler2D saSkinMap;
uniform float saSkinReady;
uniform float saJawVisible;
uniform float saGlow;
varying vec4 vSaSkin;
varying vec2 vSaUv;
vec3 saSkinColor = vec3(0.0);
float saDermal = 0.0;
`)
    .replace('#include <color_fragment>', `#include <color_fragment>
if (vSaSkin.y < -0.5 && saJawVisible < 0.5) discard;
if (vSaSkin.x > 0.5) {
  vec3 sampledSkin = texture2D(saSkinMap, vSaUv).rgb;
  diffuseColor.rgb = mix(diffuseColor.rgb, sampledSkin, saSkinReady) * 0.62;
  if (saJawVisible < 0.5 && vSaSkin.w > 0.01) {
    float seamWidth = max(0.0032, fwidth(vSaSkin.z) * 0.65);
    float seam = (1.0 - smoothstep(seamWidth * 0.35, seamWidth, abs(vSaSkin.z))) * vSaSkin.w;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.20, 0.19, 0.17), seam * 0.88);
  }
  saSkinColor = diffuseColor.rgb;
  vec2 denticle = vSaUv * vec2(720.0, 390.0);
  float footprint = max(length(dFdx(denticle)), length(dFdy(denticle)));
  float fade = 1.0 - smoothstep(0.65, 2.2, footprint);
  saDermal = sin(denticle.x * 1.31 + denticle.y * 0.47) * sin(denticle.y * 1.17 - denticle.x * 0.39) * fade;
}`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (vSaSkin.x > 0.5) {
  roughnessFactor = clamp(0.39 + 0.07 * saDermal + 0.08 * (1.0 - smoothstep(0.02, 0.3, dot(saSkinColor, vec3(0.333)))), 0.28, 0.65);
} else if (vSaSkin.y > 0.5) {
  roughnessFactor = 0.12;
} else {
  roughnessFactor = 0.62;
}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (vSaSkin.x > 0.5) {
  vec3 sx = dFdx(vViewPosition);
  vec3 sy = dFdy(vViewPosition);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  float height = saDermal * 0.00012;
  vec3 grad = (dFdx(height) * r1 + dFdy(height) * r2) / max(abs(det), 0.0000001) * sign(det);
  normal = normalize(normal - grad);
}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 saV = normalize(vViewPosition);
  float saEdge = 1.0 - clamp(abs(dot(normalize(normal), saV)), 0.0, 1.0);
  if (vSaSkin.x > 0.5) {
    totalEmissiveRadiance += vec3(0.025, 0.050, 0.060) * pow(saEdge, 3.0) * (0.35 + saSkinColor);
  } else if (vSaSkin.y > 0.5) {
    totalEmissiveRadiance += vec3(0.018, 0.022, 0.024) * pow(saEdge, 2.0);
  }
  ${glow ? `if (vSaSkin.x > 0.5) {
    float biolum = smoothstep(0.04, 0.20, saSkinColor.b - max(saSkinColor.r, saSkinColor.g * 0.72));
    totalEmissiveRadiance += saSkinColor * biolum * 0.65;
  }` : ''}
}`);
}

import * as THREE from '../../vendor/three/three.module.min.js';
import { MeshBuilder, vertexMaterial } from './mesh-kit.js';

const SKINS = ['#e0ac85', '#b97d56', '#f0c6a0', '#8d5a3e', '#d69b70', '#c68b63'];
const SUITS = ['#087f8c', '#e4573d', '#315db5', '#7b4fa0', '#e09b22', '#16845d'];

function part(parent, mat, build, x = 0, y = 0, z = 0, name = '') {
  const b = new MeshBuilder();
  build(b);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.name = name;
  const m = new THREE.Mesh(b.build(), mat);
  g.add(m);
  parent.add(g);
  return g;
}
function limb(parent, mat, len, r1, r2, color, x = 0, y = 0, z = 0) {
  return part(parent, mat, b => {
    b.rod([0, 0, 0], [0, -len, 0], r1, r2, color, 8);
    b.shape('small', color, [0, 0, 0], [r1, r1, r1]);
    b.shape('small', color, [0, -len, 0], [r2, r2, r2]);
  }, x, y, z);
}
function head(b, skin, hair, cap = false) {
  b.shape('sphere', skin, [0, 0.13, 0], [0.12, 0.15, 0.12]);
  b.shape('sphere', hair, [-0.025, 0.19, 0], [0.125, cap ? 0.105 : 0.10, 0.126]);
  b.shape('small', skin, [0.12, 0.12, 0], [0.045, 0.04, 0.035]);
  for (const s of [-1, 1]) {
    b.shape('small', '#20252a', [0.085, 0.155, s * 0.087], [0.022, 0.022, 0.018]);
    b.shape('small', skin, [0, 0.12, s * 0.12], [0.03, 0.045, 0.025]);
  }
  if (cap) b.shape('box', '#172b3a', [0.105, 0.16, 0], [0.045, 0.045, 0.22]);
}

export function createPerson(kind, variant = 0) {
  const root = new THREE.Group();
  root.name = kind === 'surfer' ? 'SA_Surfer' : 'SA_Swimmer';
  const mat = vertexMaterial({ roughness: 0.62 });
  const skin = SKINS[variant % SKINS.length];
  const suit = SUITS[variant % SUITS.length];
  const hair = variant % 3 === 0 ? '#3b281d' : variant % 3 === 1 ? '#d2a64e' : '#211d1c';
  const swimmer = kind === 'swimmer';
  const paddler = false;

  if (!swimmer) {
    part(root, mat, b => {
      b.shape('sphere', '#fff4dc', [0, 0.015, 0], [1.10, 0.065, 0.29]);
      b.shape('sphere', suit, [0, 0.035, 0], [0.98, 0.055, 0.12]);
      b.shape('box', '#ffffff', [0, 0.087, 0], [1.65, 0.012, 0.025]);
      b.shape('box', '#333b42', [-0.25, 0.09, 0], [0.48, 0.018, 0.30]);
      b.rod([-0.72, -0.02, 0], [-0.82, -0.23, 0], 0.07, 0.015, '#263d48', 4);
    }, 0, 0, 0, 'Surfboard');
  }

  const body = new THREE.Group();
  root.add(body);
  const hips = part(body, mat, b => {
    b.shape('sphere', swimmer ? suit : '#263b55', [0, 0, 0], [0.14, 0.13, 0.19]);
  });
  const torso = part(hips, mat, b => {
    b.shape('sphere', suit, [0, 0.27, 0], [0.15, 0.32, 0.23]);
    b.shape('sphere', swimmer ? skin : '#f4f0df', [0, 0.30, 0], [0.153, 0.055, 0.232]);
    b.rod([0, 0.49, 0], [0, 0.61, 0], 0.065, 0.06, skin);
    if (!swimmer && !paddler) {
      // Fitted wetsuit belt and contrasting shoulder panels.
      b.shape('sphere', '#263b55', [0, 0.04, 0], [0.145, 0.045, 0.19]);
      for (const s of [-1, 1]) b.shape('sphere', '#f6b83e', [0, 0.43, s * 0.15], [0.105, 0.09, 0.10]);
    }
  });
  const hd = part(torso, mat, b => head(b, skin, swimmer ? suit : hair, swimmer), 0, 0.56, 0);

  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const upper = limb(torso, mat, 0.29, swimmer ? 0.072 : 0.085, swimmer ? 0.058 : 0.070, swimmer ? skin : suit, 0, 0.46, s * 0.23);
    const fore = limb(upper, mat, 0.27, 0.055, 0.041, skin, 0, -0.29, 0);
    part(fore, mat, b => b.shape('small', skin, [0, -0.30, 0], [0.055, 0.075, 0.035]));
    arms.push({ upper, fore, s });
    const thigh = limb(hips, mat, 0.39, 0.095, 0.067, swimmer ? skin : '#263b55', 0, -0.04, s * 0.11);
    const shin = limb(thigh, mat, 0.38, 0.065, 0.043, skin, 0, -0.39, 0);
    part(shin, mat, b => b.shape('small', swimmer ? suit : skin, [0.055, -0.40, 0], [swimmer ? 0.19 : 0.12, 0.035, 0.065]));
    legs.push({ thigh, shin, s });
  }

  function animate(time, wavePhase = null) {
    const t = time + variant * 1.37;
    if (swimmer || paddler) {
      // Prone: local up (+Y) points forward (+X).
      body.rotation.set(0, 0, -Math.PI / 2);
      body.position.set(swimmer ? -0.10 : -0.28, swimmer ? 0.10 + Math.sin(t * 2.2) * 0.025 : 0.19, 0);
      body.rotation.x = Math.sin(t * 3.0) * 0.16;
      torso.rotation.set(0, 0, 0.10);
      hd.rotation.set(0, 0, 1.05 + Math.sin(t * 3) * 0.10);
      for (const a of arms) {
        const ph = t * (swimmer ? 3.4 : 2.8) + (a.s > 0 ? 0 : Math.PI);
        // Shoulder rotation carries the arm through a full freestyle stroke.
        a.upper.rotation.set(a.s * (0.35 + 0.20 * Math.cos(ph)), 0, -ph);
        a.fore.rotation.set(0, 0, 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(ph)));
      }
      for (const l of legs) {
        const ph = t * 7.0 + (l.s > 0 ? 0 : Math.PI);
        l.thigh.rotation.set(l.s * 0.06, 0, Math.sin(ph) * 0.30);
        l.shin.rotation.set(0, 0, -0.12 - 0.38 * (0.5 + 0.5 * Math.cos(ph)));
      }
    } else {
      // Ride the waves: crouch, shift weight and counterbalance with both arms.
      const wave = wavePhase === null ? Math.sin(t * 2.6) : -Math.sin(wavePhase);
      const shift = Math.sin(t * 1.9 + 0.6);
      const crouch = 0.5 + 0.5 * wave;
      const armSwing = Math.sin(wavePhase === null ? t * 2.6 : wavePhase + 0.45);
      body.position.set(0, 0, 0);
      body.rotation.set(0, -0.12, 0.07 * wave);
      hips.position.set(0.13 * shift, 0.78 - 0.29 * crouch, 0);
      hips.rotation.set(0, 0, 0);
      torso.rotation.set(0.10 * shift, 0.12 * shift, -0.12 - 0.40 * crouch + 0.38 * shift);
      hd.rotation.set(-0.06 * shift, 0.12, 0.08 + 0.25 * crouch - 0.20 * shift);
      for (const l of legs) {
        // Two-bone IK keeps both feet planted while the hips rise and fall.
        const hipX = hips.position.x;
        const hipY = hips.position.y - 0.04;
        const footX = l.s > 0 ? 0.34 : -0.32;
        const footY = 0.10;
        const dx = footX - hipX, dy = footY - hipY;
        const L1 = 0.39, L2 = 0.40;
        const dist = Math.min(L1 + L2 - 0.001, Math.hypot(dx, dy));
        const base = Math.atan2(dx, -dy);
        const bend = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist))));
        const thighAngle = base + bend;
        const kneeX = hipX + L1 * Math.sin(thighAngle);
        const kneeY = hipY - L1 * Math.cos(thighAngle);
        const shinAngle = Math.atan2(footX - kneeX, -(footY - kneeY));
        l.thigh.rotation.set(l.s * 0.10, 0, thighAngle);
        l.shin.rotation.set(-l.s * 0.10, 0, shinAngle - thighAngle);
      }
      for (const a of arms) {
        // Spread both arms forward and backward so the counterbalancing is
        // readable from the side-on gameplay camera.
        const front = a.s > 0;
        const upperAngle = front ? 1.55 + 0.80 * armSwing : -1.55 + 0.80 * armSwing;
        a.upper.rotation.set(a.s * 0.12, 0, upperAngle);
        a.fore.rotation.set(0, 0, (front ? 1 : -1) * (0.30 + 0.45 * Math.sin(t * 3.1 + (front ? 0 : 1.4))));
      }
      const board = root.getObjectByName('Surfboard');
      if (board) board.rotation.set(0.04 * shift, 0, 0.07 * wave);
    }
  }
  animate(0);
  return { object: root, lengthM: swimmer ? 1.8 : 2.2, animate };
}

function hull(b, beam, deck, draft, upperColor, lowerColor, deckColor) {
  const N = 20, R = 12;
  const rows = [], top = [];
  const upper = new THREE.Color(upperColor), lower = new THREE.Color(lowerColor);
  const stripe = new THREE.Color('#f5f0df');
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = -0.5 + t;
    let w;
    if (t < 0.12) w = 0.72 + 0.28 * (t / 0.12);
    else if (t < 0.62) w = 1;
    else w = Math.pow(Math.max(0, (1 - t) / 0.38), 0.75);
    w *= beam * 0.5;
    const sheer = deck + (t > 0.65 ? Math.pow((t - 0.65) / 0.35, 2) * deck * 0.55 : 0);
    const row = [];
    for (let j = 0; j <= R; j++) {
      const a = -Math.PI / 2 + Math.PI * j / R;
      const c = Math.cos(a);
      const stem = t > 0.72 ? Math.pow((t - 0.72) / 0.28, 1.6) : 0;
      const bottom = -draft * (1 - 0.65 * Math.pow(t, 5));
      const lowerY = bottom + (sheer - 0.012 - bottom) * stem;
      row.push([x, sheer - (sheer - lowerY) * Math.pow(Math.max(0, c), 0.65), w * Math.sin(a)]);
    }
    rows.push(row);
    top.push([[x, sheer, -w], [x, sheer, w]]);
  }
  const color = (x, y) => y < -draft * 0.12 ? lower : y < deck * 0.30 ? stripe : upper;
  // Reverse winding for a surface travelling underneath from left to right.
  b.surface(rows, color, true);
  b.surface(top, deckColor, false);
  // Closed stern transom with smooth hull-color gradient and outward -X normal (no flat gray cut face).
  const stern = rows[0];
  const sternCenterY = stern[0][1] * 0.55 - draft * 0.18;
  const midRing = stern.map(p => [p[0] - 0.008, p[1] + (sternCenterY - p[1]) * 0.45, p[2] * 0.52]);
  const centerRing = stern.map(p => [p[0] - 0.012, sternCenterY, 0]);
  b.surface([stern, midRing, centerRing], color, false);
  // Subtle gunwale trim cap closing the top edge of the stern transom.
  b.shape('box', deckColor, [stern[0][0] - 0.002, stern[0][1] + 0.003, 0], [0.014, 0.008, Math.abs(stern[0][2]) * 2.02]);
}

function rail(b, x0, x1, y, z, posts, color = '#e8e8df') {
  for (const s of [-1, 1]) {
    b.rod([x0, y, s * z], [x1, y, s * z], 0.0022, 0.0022, color, 5);
    for (let i = 0; i <= posts; i++) {
      const x = x0 + (x1 - x0) * i / posts;
      b.rod([x, y - 0.035, s * z], [x, y, s * z], 0.0018, 0.0018, color, 5);
    }
  }
}
function windows(b, x0, x1, y, z, count, h, color = '#173e55') {
  for (let i = 0; i < count; i++) {
    const x = count === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (count - 1);
    for (const s of [-1, 1]) b.shape('box', color, [x, y, s * z], [Math.abs(x1 - x0) / Math.max(1, count) * 0.65 + 0.008, h, 0.003]);
  }
}
function sailor(b, x, y, z, scale, color) {
  const k = scale;
  b.rod([x, y, z], [x + 0.01 * k, y + 0.45 * k, z], 0.09 * k, 0.07 * k, '#263b55');
  b.shape('small', color, [x + 0.02 * k, y + 0.62 * k, z], [0.12 * k, 0.22 * k, 0.15 * k]);
  b.shape('small', '#d9a47e', [x + 0.04 * k, y + 0.93 * k, z], [0.10 * k, 0.11 * k, 0.10 * k]);
  b.shape('small', '#f4f1e8', [x + 0.04 * k, y + 1.02 * k, z], [0.12 * k, 0.035 * k, 0.12 * k]);
  b.rod([x + 0.03 * k, y + 0.73 * k, z + 0.12 * k], [x + 0.30 * k, y + 0.52 * k, z + 0.10 * k], 0.04 * k, 0.035 * k, color);
}

export function createVessel(kind, variant = 0) {
  const root = new THREE.Group();
  root.name = 'SA_' + kind;
  const mat = vertexMaterial({ roughness: 0.58 });
  const b = new MeshBuilder();
  let lengthM = 9;
  if (kind === 'vessel_sailboat') {
    lengthM = 9;
    const hullColor = ['#f3efe3', '#176b8a', '#b94336', '#e7e0cc'][variant % 4];
    hull(b, 0.29, 0.075, 0.075, hullColor, '#8d302b', '#b98b55');
    b.shape('box', '#684a32', [0, -0.12, 0], [0.12, 0.13, 0.018]);
    b.shape('box', '#e9e5d8', [-0.10, 0.115, 0], [0.25, 0.08, 0.17]);
    b.shape('box', '#c5b79b', [-0.10, 0.16, 0], [0.27, 0.015, 0.18]);
    windows(b, -0.19, -0.01, 0.12, 0.087, 4, 0.032);
    rail(b, -0.43, 0.32, 0.115, 0.125, 8);
    b.rod([0.04, 0.07, 0], [0.04, 1.12, 0], 0.012, 0.007, '#d8d5c8', 8);
    b.rod([0.04, 0.20, 0], [-0.39, 0.20, 0], 0.009, 0.009, '#8a603b', 6);
    const sailRows = (A, B, C) => {
      const rows = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8, row = [];
        for (let j = 0; j <= 6; j++) {
          const v = j / 6;
          const p = [0, 1, 2].map(k => (1 - u) * ((1 - v) * A[k] + v * B[k]) + u * C[k]);
          p[2] += Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * 0.065;
          row.push(p);
        }
        rows.push(row);
      }
      return rows;
    };
    const accent = new THREE.Color(variant % 2 ? '#e8753d' : '#d94b42');
    const cream = new THREE.Color('#fff9e9');
    b.inner(sailRows([0.025, 0.215, 0], [-0.38, 0.215, 0], [0.025, 1.08, 0]),
      (x, y) => (Math.abs(y - 0.43) < 0.035 || Math.abs(y - 0.51) < 0.018) ? accent : cream);
    b.inner(sailRows([0.065, 0.16, 0.008], [0.47, 0.12, 0.008], [0.065, 0.96, 0.008]), '#f4e6c5');
    const rope = '#e5dfcc';
    b.rod([0.04, 1.10, 0], [0.49, 0.11, 0], 0.0025, 0.0025, rope, 4);
    b.rod([0.04, 1.10, 0], [-0.48, 0.08, 0], 0.0025, 0.0025, rope, 4);
    for (const s of [-1, 1]) {
      b.rod([0.04, 0.88, 0], [-0.02, 0.08, s * 0.14], 0.0025, 0.0025, rope, 4);
      b.shape('torus', '#f07832', [-0.32, 0.105, s * 0.135], [0.027, 0.027, 0.027]);
      for (const x of [-0.18, 0.16]) b.shape('sphere', '#f5f2e8', [x, 0.035, s * 0.148], [0.018, 0.038, 0.018]);
    }
    b.inner([[[0.04, 1.12, 0], [0.04, 1.06, 0]], [[-0.08, 1.10, 0], [-0.08, 1.095, 0]]], '#e34c38');
    b.rod([-0.30, 0.08, 0], [-0.30, 0.16, 0], 0.008, 0.008, '#555');
    b.shape('torus', '#5b3c25', [-0.29, 0.18, 0], [0.035, 0.035, 0.035]);
    sailor(b, -0.34, 0.075, 0.055, 0.16, '#e8a52e');
  } else if (kind === 'vessel_cargo') {
    lengthM = 140;
    hull(b, 0.17, 0.065, 0.055, '#245b78', '#8e302b', '#69736f');
    const palette = ['#c94f36', '#e0a33b', '#2d8b83', '#386ca5', '#d8d0b8', '#a94d55'];
    for (let i = 0; i < 7; i++) {
      const x = -0.25 + i * 0.09;
      const levels = i === 6 ? 1 : 2 + ((i + variant) % 2);
      for (let l = 0; l < levels; l++) for (const s of [-1, 1]) {
        const c = palette[(i + l * 2 + (s > 0 ? 1 : 0) + variant) % palette.length];
        b.shape('box', c, [x, 0.087 + l * 0.043, s * 0.036], [0.082, 0.040, 0.066]);
        if (s > 0) for (let k = 0; k < 4; k++) {
          b.shape('box', '#ffffff', [x - 0.03 + k * 0.02, 0.087 + l * 0.043, 0.0695], [0.002, 0.034, 0.001]);
        }
      }
    }
    b.shape('box', '#eeeadd', [-0.37, 0.13, 0], [0.13, 0.13, 0.14]);
    b.shape('box', '#f7f4e9', [-0.365, 0.215, 0], [0.15, 0.045, 0.165]);
    windows(b, -0.425, -0.31, 0.218, 0.084, 6, 0.022);
    windows(b, -0.42, -0.32, 0.15, 0.071, 5, 0.018);
    windows(b, -0.42, -0.32, 0.105, 0.071, 5, 0.018);
    b.shape('cyl', '#c94e32', [-0.425, 0.275, 0], [0.022, 0.09, 0.022]);
    b.shape('cyl', '#252c30', [-0.425, 0.323, 0], [0.023, 0.018, 0.023]);
    b.rod([-0.34, 0.24, 0], [-0.34, 0.34, 0], 0.004, 0.003, '#ddd');
    b.rod([-0.34, 0.31, -0.045], [-0.34, 0.31, 0.045], 0.003, 0.003, '#ddd');
    for (const x of [-0.29, 0.37]) {
      b.rod([x, 0.065, 0], [x, 0.25, 0], 0.008, 0.006, '#e3b43e', 6);
      b.rod([x, 0.24, 0], [x + 0.09, 0.20, 0], 0.005, 0.004, '#e3b43e', 6);
      b.rod([x + 0.085, 0.20, 0], [x + 0.085, 0.14, 0], 0.0015, 0.0015, '#333', 4);
    }
    rail(b, -0.47, 0.40, 0.10, 0.078, 14);
    for (const s of [-1, 1]) {
      b.shape('sphere', '#f07832', [-0.36, 0.10, s * 0.09], [0.045, 0.014, 0.015]);
      b.rod([0.39, 0.055, s * 0.055], [0.39, 0.015, s * 0.055], 0.004, 0.004, '#222b30', 5);
    }
    sailor(b, 0.40, 0.068, 0.025, 0.035, '#f0a52c');
  } else {
    lengthM = 300;
    hull(b, 0.16, 0.055, 0.05, '#343d45', '#9b352b', '#9b5140');
    for (let i = 0; i < 5; i++) {
      const z = -0.045 + i * 0.0225;
      b.rod([-0.29, 0.075, z], [0.39, 0.075, z], 0.0045, 0.0045, i % 2 ? '#c7b89b' : '#d5d1bd', 6);
    }
    for (let i = 0; i < 8; i++) {
      const x = -0.26 + i * 0.09;
      b.shape('box', '#c8bba0', [x, 0.064, 0], [0.012, 0.012, 0.125]);
      b.shape('cyl', '#b8b8aa', [x, 0.075, 0.058], [0.012, 0.035, 0.012]);
      b.shape('torus', '#c64b32', [x, 0.098, 0], [0.012, 0.012, 0.012], [Math.PI / 2, 0, 0]);
    }
    b.shape('box', '#d7c7a5', [0.04, 0.087, 0], [0.70, 0.006, 0.018]);
    b.shape('box', '#f0eadb', [-0.37, 0.12, 0], [0.14, 0.13, 0.135]);
    b.shape('box', '#f7f3e8', [-0.365, 0.205, 0], [0.12, 0.045, 0.155]);
    windows(b, -0.415, -0.315, 0.207, 0.079, 6, 0.02);
    windows(b, -0.425, -0.315, 0.15, 0.069, 6, 0.018);
    windows(b, -0.425, -0.315, 0.105, 0.069, 6, 0.018);
    b.shape('box', '#c94b35', [-0.435, 0.255, 0], [0.035, 0.075, 0.045]);
    b.shape('box', '#22282c', [-0.435, 0.295, 0], [0.037, 0.015, 0.047]);
    b.rod([-0.34, 0.23, 0], [-0.34, 0.33, 0], 0.004, 0.002, '#eee');
    b.rod([-0.34, 0.30, -0.04], [-0.34, 0.30, 0.04], 0.003, 0.003, '#eee');
    b.rod([0.39, 0.06, 0], [0.39, 0.20, 0], 0.005, 0.003, '#e1d7bd');
    rail(b, -0.47, 0.41, 0.09, 0.074, 16);
    for (const s of [-1, 1]) {
      b.shape('sphere', '#f07832', [-0.36, 0.095, s * 0.085], [0.04, 0.013, 0.014]);
      for (let i = 0; i < 10; i++) b.shape('box', '#e8dfca', [-0.42 + i * 0.085, 0.025, s * 0.0805], [0.025, 0.008, 0.002]);
    }
    sailor(b, 0.32, 0.056, 0.04, 0.03, '#f0a52c');
  }
  const vesselMesh = new THREE.Mesh(b.build(), mat);
  // Vessel geometry is modeled at unit length.
  if (kind === 'vessel_sailboat') {
    const pos = vesselMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 0.20) pos.setY(i, 0.20 + (y - 0.20) * 0.68);
    }
    pos.needsUpdate = true;
    vesselMesh.geometry.computeVertexNormals();
    vesselMesh.geometry.computeBoundingBox();
    vesselMesh.geometry.computeBoundingSphere();
  }
  vesselMesh.scale.setScalar(lengthM);
  root.add(vesselMesh);
  return { object: root, lengthM, animate: null };
}

export function createBuoy(variant = 0) {
  const root = new THREE.Group();
  root.name = 'SA_NauticalBuoy';
  const mat = vertexMaterial({ roughness: 0.42 });
  const b = new MeshBuilder();
  const main = variant % 3 === 0 ? '#e44332' : variant % 3 === 1 ? '#168b62' : '#f0b52e';
  const white = '#fff8e8';
  // Upright lathe-like float, with its lower third below the waterline.
  b.shape('sphere', main, [0, 0.02, 0], [0.48, 0.43, 0.48]);
  b.shape('cyl', main, [0, 0.25, 0], [0.43, 0.30, 0.43]);
  b.shape('cyl', white, [0, 0.43, 0], [0.39, 0.16, 0.39]);
  b.shape('cyl', main, [0, 0.62, 0], [0.32, 0.24, 0.32]);
  b.shape('cyl', '#26343a', [0, 0.12, 0], [0.49, 0.12, 0.49]);
  b.shape('torus', white, [0, 0.27, 0], [0.435, 0.435, 0.435], [Math.PI / 2, 0, 0]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.rod([x * 0.23, 0.72, z * 0.23], [x * 0.12, 1.30, z * 0.12], 0.025, 0.022, '#f1eee2', 6);
  }
  b.shape('cyl', main, [0, 1.02, 0], [0.22, 0.10, 0.22]);
  b.shape('cyl', '#303d42', [0, 1.32, 0], [0.20, 0.07, 0.20]);
  b.shape('cyl', '#ffe58a', [0, 1.43, 0], [0.12, 0.17, 0.12]);
  b.shape('cone', main, [0, 1.59, 0], [0.17, 0.17, 0.17]);
  b.shape('torus', '#e8e5d8', [0, 1.75, 0], [0.07, 0.07, 0.07]);
  for (const s of [-1, 1]) {
    b.shape('torus', '#d8d8cc', [s * 0.46, 0.25, 0], [0.10, 0.10, 0.10]);
    b.shape('box', white, [0, 0.61, s * 0.321], [0.20, 0.10, 0.012]);
  }
  for (let i = 0; i < 5; i++) {
    b.shape('torus', '#46545a', [0, -0.43 - i * 0.12, 0], [0.045, 0.075, 0.045], [0, i % 2 ? Math.PI / 2 : 0, 0]);
  }
  root.add(new THREE.Mesh(b.build(), mat));
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff2a6', transparent: true, opacity: 0.9 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), lampMat);
  lamp.position.y = 1.43;
  root.add(lamp);
  return { object: root, lamp };
}

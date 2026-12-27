import * as THREE from '../../vendor/three/three.module.min.js';
import { SHARK_SPECIES_BY_KEY } from '../config/depth-config.js';
import { MeshBuilder, vertexMaterial } from './mesh-kit.js';

// Each selectable species has its own silhouette. Length is normalized to 4 m.
// h/w: body height and width; hinge: back of the mouth; mouth: mouth-line height.
const D = (o = {}) => ({
  h: 0.43, w: 0.34, hinge: 0.98, mouth: -0.13, nose: 2.0, lower: 1.78,
  dorsal: 0.72, dorsalX: 0.05, second: 0.20, pec: 0.85, pecW: 0.30,
  tail: 0.78, tailLow: 0.55, tailBase: -1.40, blunt: 1.0, teeth: 0.105,
  eye: 0.065, gills: 5, pattern: 'plain', ...o,
});
export const SHARK_DESIGNS = Object.freeze({
  white: D({ pattern: 'jagged', teeth: 0.13 }),
  hammer: D({ h: 0.35, w: 0.29, hinge: 1.02, dorsal: 1.02, dorsalX: 0.18, pec: 0.72, tail: 0.88, tailLow: 0.43, head: 'hammer', mouth: -0.12, lower: 1.72 }),
  tiger: D({ h: 0.47, w: 0.42, hinge: 0.91, blunt: 0.48, lower: 1.88, dorsalX: 0.25, dorsal: 0.65, tail: 0.91, tailLow: 0.43, pattern: 'stripes', teeth: 0.12 }),
  blacktip: D({ h: 0.34, w: 0.27, hinge: 1.02, dorsal: 0.79, dorsalX: 0.20, pec: 0.72, tail: 0.73, tailLow: 0.48, pattern: 'blacktips', blunt: 1.35 }),
  reef: D({ h: 0.39, w: 0.31, dorsal: 0.62, dorsalX: -0.05, second: 0.30, pec: 1.02, pecW: 0.39, tail: 0.70, tailLow: 0.62, pattern: 'darkedge', blunt: 0.85 }),
  lemon: D({ h: 0.45, w: 0.37, hinge: 1.08, blunt: 0.55, dorsal: 0.76, dorsalX: 0.30, second: 0.70, pec: 0.92, pecW: 0.40, tail: 0.80, tailLow: 0.40, pattern: 'plain' }),
  nurse: D({ h: 0.29, w: 0.46, hinge: 1.18, mouth: -0.10, blunt: 0.35, lower: 1.80, dorsal: 0.43, dorsalX: -0.48, second: 0.39, pec: 0.72, pecW: 0.48, tail: 0.43, tailLow: 0.15, head: 'nurse', pattern: 'spots', rounded: true, teeth: 0.055 }),
  whale: D({ h: 0.65, w: 0.65, hinge: 1.02, mouth: -0.06, blunt: 0.22, lower: 1.98, dorsal: 0.43, dorsalX: -0.55, second: 0.16, pec: 1.12, pecW: 0.43, tail: 0.72, tailLow: 0.57, head: 'whale', pattern: 'whale', teeth: 0.055, eye: 0.045 }),
  mako: D({ h: 0.35, w: 0.30, hinge: 0.91, blunt: 1.85, lower: 1.62, dorsal: 0.65, dorsalX: 0.12, pec: 0.58, pecW: 0.20, tail: 0.91, tailLow: 0.86, pattern: 'highbelly', teeth: 0.12 }),
  blue: D({ h: 0.29, w: 0.24, hinge: 0.91, blunt: 1.55, lower: 1.65, dorsal: 0.52, dorsalX: -0.12, pec: 1.48, pecW: 0.22, tail: 0.93, tailLow: 0.39, pattern: 'highbelly' }),
  bull: D({ h: 0.59, w: 0.53, hinge: 1.13, mouth: -0.17, blunt: 0.30, lower: 1.94, dorsal: 0.86, dorsalX: 0.35, pec: 0.98, pecW: 0.43, tail: 0.70, tailLow: 0.43, teeth: 0.13, eye: 0.045 }),
  whitetip: D({ h: 0.43, w: 0.38, hinge: 1.02, blunt: 0.55, dorsal: 0.88, dorsalX: 0.28, pec: 1.32, pecW: 0.55, tail: 0.82, tailLow: 0.48, pattern: 'whitetips', rounded: true }),
  thresher: D({ h: 0.37, w: 0.28, hinge: 1.20, blunt: 0.85, lower: 1.77, dorsal: 0.57, dorsalX: 0.45, pec: 1.12, pecW: 0.23, tailBase: -0.48, tail: 1.0, tailLow: 0.30, head: 'thresher', eye: 0.125, teeth: 0.075 }),
  sixgill: D({ h: 0.48, w: 0.40, hinge: 0.88, mouth: -0.12, blunt: 0.40, lower: 1.87, dorsal: 0.43, dorsalX: -0.88, second: 0, pec: 0.67, pecW: 0.40, tail: 0.65, tailLow: 0.20, gills: 6, pattern: 'lateral', eye: 0.09, teeth: 0.09 }),
  goblin: D({ h: 0.32, w: 0.27, hinge: 0.90, mouth: -0.09, nose: 1.65, lower: 1.65, dorsal: 0.35, dorsalX: -0.25, second: 0.30, pec: 0.62, pecW: 0.36, tail: 0.56, tailLow: 0.14, head: 'goblin', eye: 0.035, teeth: 0.15, pattern: 'plain' }),
  megamouth: D({ h: 0.55, w: 0.48, hinge: 0.62, mouth: -0.02, blunt: 0.20, lower: 1.98, dorsal: 0.43, dorsalX: 0.05, second: 0.20, pec: 0.90, pecW: 0.35, tail: 0.78, tailLow: 0.32, head: 'megamouth', teeth: 0.06, eye: 0.055, pattern: 'plain' }),
  cookie: D({ h: 0.25, w: 0.25, hinge: 1.30, mouth: -0.03, blunt: 0.32, lower: 1.96, dorsal: 0.25, dorsalX: -0.85, second: 0.22, pec: 0.36, pecW: 0.23, tail: 0.46, tailLow: 0.43, pattern: 'collar', eye: 0.105, teeth: 0.12 }),
  frilled: D({ h: 0.20, w: 0.18, hinge: 1.05, mouth: -0.01, blunt: 0.65, lower: 1.96, dorsal: 0.23, dorsalX: -1.05, second: 0, pec: 0.36, pecW: 0.25, tail: 0.30, tailLow: 0.12, gills: 6, head: 'frilled', pattern: 'frills', eye: 0.055, teeth: 0.09 }),
  lantern: D({ h: 0.27, w: 0.24, hinge: 1.12, mouth: -0.08, blunt: 1.1, lower: 1.78, dorsal: 0.36, dorsalX: -0.10, second: 0.34, pec: 0.48, pecW: 0.25, tail: 0.61, tailLow: 0.30, head: 'lantern', pattern: 'lantern', eye: 0.11, teeth: 0.08 }),
  greenland: D({ h: 0.52, w: 0.48, hinge: 1.18, mouth: -0.15, blunt: 0.42, lower: 1.88, dorsal: 0.27, dorsalX: -0.40, second: 0.20, pec: 0.43, pecW: 0.30, tail: 0.49, tailLow: 0.35, pattern: 'mottled', eye: 0.04, teeth: 0.08, rounded: true }),
  megalodon: D({ h: 0.65, w: 0.52, hinge: 0.78, mouth: -0.12, blunt: 0.65, lower: 1.91, dorsal: 1.02, dorsalX: 0.0, pec: 1.20, pecW: 0.43, tail: 0.98, tailLow: 0.80, pattern: 'scars', teeth: 0.19, eye: 0.06 }),
  sawshark: D({ h: 0.28, w: 0.36, hinge: 1.05, mouth: -0.08, nose: 1.55, lower: 1.50, dorsal: 0.43, dorsalX: -0.05, second: 0.35, pec: 0.85, pecW: 0.43, tail: 0.52, tailLow: 0.20, head: 'saw', pattern: 'spots', teeth: 0.08, eye: 0.09 }),
});

const EXTRA_COLORS = {
  megalodon: { body: '#3d4650', hi: '#687583', belly: '#d9d5c8', ext: '#20262c' },
  sawshark: { body: '#8b7355', hi: '#b49b75', belly: '#e8dfca', ext: '#4b3b2b' },
};
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createArticulatedShark(speciesKey = 'white') {
  const key = SHARK_DESIGNS[speciesKey] ? speciesKey : (speciesKey === 'meg' ? 'megalodon' : 'white');
  const d = SHARK_DESIGNS[key];
  const colors = SHARK_SPECIES_BY_KEY[key]?.colors || EXTRA_COLORS[key] || EXTRA_COLORS.megalodon;
  const bodyC = new THREE.Color(colors.body), hiC = new THREE.Color(colors.hi);
  const bellyC = new THREE.Color(colors.belly), extC = new THREE.Color(colors.ext);
  const black = new THREE.Color('#15191d'), white = new THREE.Color('#f4f1e5');
  const glow = new THREE.Color('#42d9ef');
  const H = d.hinge, M = d.mouth;
  const body = new MeshBuilder(), upper = new MeshBuilder(), lower = new MeshBuilder();

  function profile(x) {
    let f;
    if (x <= H) {
      const t = Math.max(0, Math.min(1, (x - d.tailBase) / (H - d.tailBase)));
      if (key === 'frilled' || key === 'cookie') f = 0.28 + 0.72 * Math.sin(Math.min(1, t * 1.35) * Math.PI / 2);
      else {
        // Full through the shoulders, tapering to a narrow tail stalk.
        const peak = 0.62;
        f = t < peak ? 0.13 + 0.87 * Math.sin((t / peak) * Math.PI / 2) : 1 - 0.22 * Math.pow((t - peak) / (1 - peak), 1.5);
        if (d.head === 'megamouth' || d.head === 'whale') f = t < peak ? 0.13 + 0.87 * Math.sin((t / peak) * Math.PI / 2) : 1 - 0.05 * (t - peak) / (1 - peak);
      }
      return { top: d.h * f, bot: -d.h * 0.88 * f, w: d.w * f };
    }
    const base = profile(H);
    const t = Math.min(1, (x - H) / (d.nose - H));
    f = Math.pow(Math.max(0, 1 - Math.pow(t, 1.7 / Math.max(0.45, d.blunt))), 0.65 * Math.max(0.55, Math.min(1.5, d.blunt)));
    if (d.head === 'whale' || d.head === 'megamouth') f = Math.pow(Math.max(0, 1 - Math.pow(t, 5)), 0.45);
    if (d.head === 'hammer') f = 1 - 0.35 * t;
    return { top: M + (base.top - M) * f, bot: M + (base.bot - M) * f, w: base.w * (d.head === 'hammer' ? 1 - 0.15 * t : f) };
  }

  function skin(x, y, z) {
    const p = profile(Math.min(x, d.nose));
    const mid = (p.top + p.bot) * 0.5;
    const half = Math.max(0.025, (p.top - p.bot) * 0.5);
    const n = (y - mid) / half;
    let line = -0.30;
    if (d.pattern === 'jagged') line += 0.13 * Math.sin(x * 13.0) + 0.06 * Math.sin(x * 27);
    if (d.pattern === 'highbelly') line = 0.02;
    const c = new THREE.Color();
    const dorsal = smooth(-0.2, 1.0, n);
    c.copy(bodyC).lerp(hiC, 0.30 * dorsal);
    c.lerp(bellyC, 1 - smooth(line - 0.13, line + 0.13, n));
    if (n > -0.35) {
      if (d.pattern === 'stripes') {
        const s = Math.sin(x * 10.5 + Math.sin(n * 4 + x * 2) * 0.8);
        if (s > 0.48 && x < 1.45) c.lerp(extC, 0.88 * smooth(-0.35, 0.05, n));
      } else if (d.pattern === 'whale') {
        const gx = (x + 3) * 5.2, gy = (n + 1) * 3.6;
        const fx = gx - Math.floor(gx) - 0.5, fy = gy - Math.floor(gy) - 0.5;
        if (fx * fx + fy * fy < 0.075) c.lerp(white, 0.88);
        else if (Math.abs(fx) < 0.07 && x < 0.6) c.lerp(hiC, 0.65);
      } else if (d.pattern === 'spots' || d.pattern === 'mottled') {
        const v = Math.sin(x * 17.3 + Math.sin(z * 9) * 2) * Math.sin(y * 21.1 + x * 5.3 + z * 8);
        if (v > 0.62) c.lerp(d.pattern === 'spots' ? extC : hiC, 0.65);
      } else if (d.pattern === 'lateral') {
        if (Math.abs(n - 0.05) < 0.09) c.lerp(hiC, 0.75);
      } else if (d.pattern === 'scars') {
        const s = Math.sin(x * 8 + y * 15);
        if (s > 0.96 && x > -0.8 && x < 0.8) c.lerp(hiC, 0.85);
      }
    }
    if (d.pattern === 'collar' && x > 0.82 && x < 1.13) c.lerp(extC, 0.92);
    if (d.pattern === 'lantern') {
      if (n < -0.25) c.copy(new THREE.Color('#17627e'));
      if (Math.abs(n + 0.12) < 0.16 && Math.sin(x * 24) > 0.25) c.copy(glow);
    }
    return c;
  }

  // Cross-section split exactly along the mouth plane in the head.
  function ringPoint(x, a, part) {
    const p = profile(x);
    const ca = Math.cos(a), sa = Math.sin(a);
    if (part === 'upper') return [x, M + (p.top - M) * ca, p.w * sa];
    if (part === 'lower') {
      const t = Math.max(0, Math.min(1, (x - H) / (d.lower - H)));
      const end = d.lower >= d.nose - 0.01 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(t, 3)));
      const base = profile(H);
      let depth = (M - base.bot) * Math.pow(Math.max(0, 1 - t * t), 0.65);
      let width = Math.min(p.w, base.w * (d.head === 'hammer' ? 1 : end));
      if (d.head === 'whale' || d.head === 'megamouth') {
        depth = (M - p.bot);
        width = p.w;
      }
      if (t >= 1) { depth = 0; width = 0; }
      return [x, M - depth * ca, width * sa];
    }
    const mid = (p.top + p.bot) / 2;
    return [x, mid + (p.top - p.bot) / 2 * ca, p.w * sa];
  }

  // Body: angle 0 = top, increasing toward +z.
  {
    const rows = [];
    const N = 24, R = 18;
    for (let i = 0; i <= N; i++) {
      const x = lerp(d.tailBase, H, i / N);
      const p = profile(x);
      const row = [];
      for (let j = 0; j <= R; j++) {
        // Use the same split parameterization near the hinge and blend into an ellipse behind it.
        const u = j / R;
        let pt;
        const blend = smooth(H - 0.65, H, x);
        const a = u * Math.PI * 2;
        const mid = (p.top + p.bot) / 2;
        const ell = [x, mid + (p.top - p.bot) / 2 * Math.cos(a), p.w * Math.sin(a)];
        if (u <= 0.5) {
          const b = lerp(-Math.PI / 2, Math.PI / 2, u * 2);
          pt = [x, M + (p.top - M) * Math.cos(b), p.w * Math.sin(b)];
        } else {
          const b = lerp(Math.PI / 2, -Math.PI / 2, (u - 0.5) * 2);
          pt = [x, M - (M - p.bot) * Math.cos(b), p.w * Math.sin(b)];
        }
        // The split parameterization starts at the left side; align the ellipse to it.
        const ea = -Math.PI / 2 + a;
        ell[1] = mid + (p.top - p.bot) / 2 * Math.cos(ea);
        ell[2] = p.w * Math.sin(ea);
        row.push([x, lerp(ell[1], pt[1], blend), lerp(ell[2], pt[2], blend)]);
      }
      rows.push(row);
    }
    body.surface(rows, skin, false);
  }

  const upperRows = [], lowerRows = [];
  const HN = 14, HR = 12;
  for (let i = 0; i <= HN; i++) {
    const t = i / HN;
    const xu = lerp(H, d.nose, t);
    const xl = lerp(H, d.lower, t);
    const ur = [], lr = [];
    for (let j = 0; j <= HR; j++) {
      const a = lerp(-Math.PI / 2, Math.PI / 2, j / HR);
      ur.push(ringPoint(xu, a, 'upper'));
      lr.push(ringPoint(xl, -a, 'lower'));
    }
    upperRows.push(ur);
    lowerRows.push(lr);
  }
  upper.surface(upperRows, skin, false);
  lower.surface(lowerRows, skin, true);

  const dark = new THREE.Color('#250609'), red = new THREE.Color('#8e2428');
  const gum = new THREE.Color('#b44743');
  function mouthColor(x, y, z) {
    const t = smooth(H, d.nose, x);
    return dark.clone().lerp(red, 0.25 + 0.65 * t);
  }
  // Palate and floor close the inside of each rigid jaw.
  for (const [builder, rows, sign] of [[upper, upperRows, 1], [lower, lowerRows, -1]]) {
    const cap = [];
    for (const row of rows) {
      const a = row[0], b = row[row.length - 1];
      const line = [];
      for (let j = 0; j <= 8; j++) {
        const u = j / 8;
        const x = lerp(a[0], b[0], u);
        const z = lerp(a[2], b[2], u);
        const recess = sign * 0.035 * Math.sin(Math.PI * u);
        line.push([x, M + recess, z]);
      }
      cap.push(line);
    }
    builder.inner(cap, mouthColor);
  }
  // Dark throat at the hinge, attached to the upper cranium.
  {
    const p = profile(H);
    const rows = [];
    for (let i = 0; i <= 6; i++) {
      const row = [];
      const yy = lerp(p.bot, p.top, i / 6);
      const q = (yy - M) / Math.max(0.001, yy >= M ? p.top - M : M - p.bot);
      const ww = p.w * Math.sqrt(Math.max(0, 1 - q * q));
      for (let j = 0; j <= 4; j++) row.push([H - 0.005, yy, lerp(-ww, ww, j / 4)]);
      rows.push(row);
    }
    body.inner(rows, '#2b080b');
  }

  // Two distinct rows of teeth on each jaw.
  for (const [builder, sign, endX] of [[upper, 1, d.nose], [lower, -1, d.lower]]) {
    for (let row = 0; row < 2; row++) {
      const count = d.head === 'whale' ? 11 : 9;
      for (const side of [-1, 1]) {
        for (let k = 0; k < count; k++) {
          const t = 0.10 + (k + (row ? 0.45 : 0)) / count * 0.84;
          if (t > 0.97) continue;
          const x = lerp(H, endX, t);
          const edge = ringPoint(x, Math.PI / 2, sign > 0 ? 'upper' : 'lower');
          const z = side * Math.max(0.015, Math.abs(edge[2]) * (row ? 0.60 : 0.76) - 0.012);
          const size = d.teeth * (row ? 0.62 : 1) * (0.72 + 0.28 * Math.sin(Math.PI * t));
          const r = Math.max(0.018, size * 0.36);
          builder.rod([x, M + sign * 0.012, z], [x - size * 0.16, M - sign * size, z * 0.97], r, 0.002, row ? '#e9dcc0' : '#fffdf0', 5);
        }
      }
    }
    // Gum line following the lips.
    for (const side of [-1, 1]) {
      for (let k = 0; k < 12; k++) {
        const t0 = 0.04 + k / 12 * 0.92, t1 = 0.04 + (k + 1) / 12 * 0.92;
        const x0 = lerp(H, endX, t0), x1 = lerp(H, endX, t1);
        const p0 = ringPoint(x0, Math.PI / 2, sign > 0 ? 'upper' : 'lower');
        const p1 = ringPoint(x1, Math.PI / 2, sign > 0 ? 'upper' : 'lower');
        builder.rod([x0, M + sign * 0.008, side * p0[2] * 0.78], [x1, M + sign * 0.008, side * p1[2] * 0.78], 0.018, 0.018, d.head === 'megamouth' ? '#f1e8dc' : gum, 5);
      }
    }
  }

  // Thick, curved fins. Points are a base-front, tip and base-back in model space.
  function fin(builder, front, tip, back, normal, thickness = 0.055, tailFin = false) {
    const F = new THREE.Vector3(...front), T = new THREE.Vector3(...tip), B = new THREE.Vector3(...back);
    const N = new THREE.Vector3(...normal).normalize();
    const rows = [];
    const U = 10, V = 8;
    for (let side = 0; side < 2; side++) {
      const s = side === 0 ? 1 : -1;
      const rr = [];
      for (let i = 0; i <= U; i++) {
        const u = i / U;
        const row = [];
        // Sweep the leading edge backward and curve the trailing edge inward.
        const lead = F.clone().lerp(T, u);
        const trail = B.clone().lerp(T, u);
        const bend = Math.sin(Math.PI * u);
        if (d.rounded) {
          lead.lerp(trail, -0.10 * bend);
          trail.lerp(lead, -0.18 * bend);
        } else {
          trail.add(F.clone().sub(B).multiplyScalar(0.24 * bend));
        }
        for (let j = 0; j <= V; j++) {
          const v = j / V;
          const p = lead.clone().lerp(trail, v);
          p.addScaledVector(N, s * thickness * Math.sin(Math.PI * v) * (1 - u * 0.92));
          row.push([p.x, p.y, p.z]);
        }
        rr.push(row);
      }
      rows.push(rr);
    }
    const finColor = (x, y, z) => {
      const p = new THREE.Vector3(x, y, z);
      const base = F.clone().add(B).multiplyScalar(0.5);
      const axis = T.clone().sub(base);
      const u = p.sub(base).dot(axis) / Math.max(0.0001, axis.lengthSq());
      const c = bodyC.clone().lerp(extC, 0.18 + 0.25 * Math.max(0, u));
      if (d.pattern === 'blacktips' && u > 0.70) return black;
      if (d.pattern === 'whitetips' && u > 0.72) return white;
      if (d.pattern === 'darkedge' && tailFin && u > 0.62) return black;
      if (d.pattern === 'whale' && u < 0.75 && Math.sin(x * 24) * Math.sin(y * 25 + z * 20) > 0.55) return white;
      if (d.pattern === 'stripes' && Math.sin(x * 12 + y * 5) > 0.65 && u < 0.7) return extC;
      return c;
    };
    // Determine orientation from the first nondegenerate area.
    const e1 = new THREE.Vector3(...rows[0][1][0]).sub(new THREE.Vector3(...rows[0][0][0]));
    const e2 = new THREE.Vector3(...rows[0][0][1]).sub(new THREE.Vector3(...rows[0][0][0]));
    // surface(rows): a->b is across columns, a->c is across rows.
    const cross = e2.cross(e1);
    const outward = cross.dot(N) >= 0;
    builder.surface(rows[0], finColor, !outward);
    builder.surface(rows[1], finColor, outward);
  }

  function dorsal(x, height, width, second = false) {
    if (height <= 0) return;
    const p = profile(x);
    const y = p.top - 0.035;
    fin(body, [x + width * 0.55, profile(x + width * 0.4).top - 0.04, 0],
      [x - width * 0.38, y + height, 0],
      [x - width * 0.55, profile(x - width * 0.5).top - 0.04, 0],
      [0, 0, 1], second ? 0.045 : 0.075);
  }
  dorsal(d.dorsalX, d.dorsal, key === 'frilled' ? 0.40 : 0.72);
  dorsal(-0.88, d.second, 0.40, true);

  for (const side of [-1, 1]) {
    const x = H - 0.48;
    const p = profile(x);
    const y = -d.h * 0.38;
    fin(body,
      [x + d.pecW * 0.55, y, side * p.w * 0.78],
      [x - d.pec * 0.48, y - d.pec * 0.43, side * (p.w + d.pec * 0.78)],
      [x - d.pecW * 0.55, y - 0.02, side * p.w * 0.76],
      [0, side, 0], 0.055);
    const px = -0.65, pp = profile(px);
    fin(body, [px + 0.17, -pp.top * 0.55, side * pp.w * 0.65],
      [px - 0.30, -pp.top * 0.85 - 0.16, side * (pp.w + 0.25)],
      [px - 0.20, -pp.top * 0.55, side * pp.w * 0.60], [0, side, 0], 0.035);
  }
  {
    const x = -0.91, p = profile(x);
    fin(body, [x + 0.18, p.bot + 0.03, 0], [x - 0.22, p.bot - 0.20, 0], [x - 0.18, p.bot + 0.03, 0], [0, 0, 1], 0.035);
  }

  // Caudal fin.
  {
    const x = d.tailBase + 0.08;
    if (d.head === 'thresher') {
      fin(body, [x + 0.18, 0.08, 0], [-2.0, 0.78, 0], [x - 0.12, -0.04, 0], [0, 0, 1], 0.065, true);
      // Broaden the thresher's whip by adding a second overlapping blade.
      fin(body, [x + 0.05, 0.16, 0], [-2.0, 0.78, 0], [-1.25, 0.25, 0], [0, 0, 1], 0.06, true);
    } else {
      fin(body, [x + 0.16, 0.07, 0], [-1.94, d.tail, 0], [x - 0.22, 0.0, 0], [0, 0, 1], 0.065, true);
    }
    fin(body, [x - 0.20, 0.01, 0], [-1.83, -d.tailLow, 0], [x + 0.16, -0.08, 0], [0, 0, 1], 0.055, true);
    body.shape('sphere', colors.body, [x - 0.02, 0, 0], [0.25, Math.max(0.07, d.h * 0.17), Math.max(0.05, d.w * 0.16)]);
  }

  // Eyes and gills.
  for (const side of [-1, 1]) {
    if (d.head !== 'hammer') {
      const ex = H + (d.nose - H) * (d.head === 'whale' ? 0.68 : 0.30);
      const p = profile(ex);
      const ey = M + (p.top - M) * 0.48;
      const q = (ey - M) / Math.max(0.001, p.top - M);
      const ez = side * p.w * Math.sqrt(Math.max(0.05, 1 - q * q));
      const iris = key === 'cookie' || key === 'lantern' || key === 'sixgill' ? '#8ed6a0' : '#b9c6bd';
      upper.shape('sphere', iris, [ex, ey, ez], [d.eye * 1.18, d.eye * 1.18, d.eye * 0.55]);
      upper.shape('sphere', '#080c10', [ex + d.eye * 0.12, ey, ez + side * d.eye * 0.30], [d.eye * 0.82, d.eye * 0.88, d.eye * 0.43]);
      upper.shape('small', '#ffffff', [ex + d.eye * 0.35, ey + d.eye * 0.35, ez + side * d.eye * 0.70], [d.eye * 0.22, d.eye * 0.22, d.eye * 0.12]);
    }
    for (let g = 0; g < d.gills; g++) {
      const gx = H - 0.13 - g * (d.gills === 6 ? 0.085 : 0.105);
      const p = profile(gx);
      const pts = [];
      for (let j = 0; j <= 4; j++) {
        const yy = lerp(-0.40, 0.43, j / 4) * d.h;
        const mid = (p.top + p.bot) / 2;
        const n = (yy - mid) / ((p.top - p.bot) / 2);
        const zz = side * (p.w * Math.sqrt(Math.max(0.05, 1 - n * n)) + 0.008);
        pts.push([gx + Math.sin(j / 4 * Math.PI) * 0.035, yy, zz]);
      }
      for (let j = 0; j < 4; j++) body.rod(pts[j], pts[j + 1], d.head === 'frilled' ? 0.025 : 0.014, d.head === 'frilled' ? 0.025 : 0.014, d.head === 'frilled' ? colors.hi : colors.ext, 5);
    }
  }

  if (d.head === 'hammer') {
    const p = profile(1.65);
    const hx = 1.72, hy = M + 0.13;
    upper.shape('sphere', colors.body, [hx, hy, 0], [0.28, 0.13, 0.98]);
    upper.shape('sphere', colors.belly, [hx + 0.01, hy - 0.055, 0], [0.26, 0.065, 0.94]);
    for (const side of [-1, 1]) {
      upper.shape('sphere', '#101418', [hx + 0.06, hy + 0.015, side * 0.94], [0.085, 0.085, 0.075]);
      upper.shape('small', '#ffffff', [hx + 0.10, hy + 0.045, side * 0.995], [0.022, 0.022, 0.015]);
    }
  } else if (d.head === 'goblin') {
    upper.shape('sphere', colors.hi, [1.65, M + 0.16, 0], [0.43, 0.075, 0.15]);
    upper.rod([1.40, M + 0.17, 0], [2.0, M + 0.20, 0], 0.13, 0.008, colors.hi, 10);
  } else if (d.head === 'saw') {
    upper.rod([1.35, M + 0.12, 0], [2.0, M + 0.13, 0], 0.12, 0.025, colors.hi, 8);
    for (let k = 0; k < 6; k++) for (const side of [-1, 1]) {
      const x = 1.43 + k * 0.10;
      upper.rod([x, M + 0.12, side * 0.04], [x - 0.025, M + 0.12, side * 0.19], 0.025, 0.002, '#fff8e6', 5);
    }
  } else if (d.head === 'nurse') {
    for (const side of [-1, 1]) upper.rod([1.76, M + 0.02, side * 0.16], [1.91, M - 0.17, side * 0.22], 0.025, 0.008, colors.hi, 6);
  } else if (d.head === 'whale') {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < 12; j++) {
          const x0 = lerp(-1.15, 0.9, j / 12), x1 = lerp(-1.15, 0.9, (j + 1) / 12);
          const pt = (x) => { const p = profile(x); const a = side * (0.65 + k * 0.45); return [x, (p.top + p.bot) / 2 + (p.top - p.bot) / 2 * Math.cos(a), p.w * Math.sin(a)]; };
          body.rod(pt(x0), pt(x1), 0.025, 0.025, colors.hi, 5);
        }
      }
    }
  } else if (d.head === 'lantern') {
    for (const x of [d.dorsalX + 0.20, -0.73]) {
      const p = profile(x);
      body.rod([x, p.top - 0.02, 0], [x - 0.08, p.top + 0.30, 0], 0.035, 0.003, '#d5e5df', 6);
    }
    for (const side of [-1, 1]) for (let k = 0; k < 14; k++) {
      const x = -1.15 + k * 0.15, p = profile(x);
      body.shape('small', '#55e6ff', [x, -p.top * 0.30, side * p.w * 0.96], [0.035, 0.035, 0.018]);
    }
  }

  const root = new THREE.Group();
  root.name = 'SA_ArticulatedShark_' + key;
  const material = vertexMaterial({ roughness: 0.48 });
  if (key === 'lantern' || key === 'cookie') {
    material.emissive.set('#123f55');
    material.emissiveIntensity = 0.35;
  }
  const pivot = [H, M, 0];
  const bodyMesh = new THREE.Mesh(body.build(), material);
  bodyMesh.name = 'SA_SharkBody';
  const upperPivot = new THREE.Group();
  upperPivot.name = 'SA_UpperSnoutHinge';
  upperPivot.position.set(...pivot);
  const lowerPivot = new THREE.Group();
  lowerPivot.name = 'SA_LowerJawHinge';
  lowerPivot.position.set(...pivot);
  const upperMesh = new THREE.Mesh(upper.build(pivot), material);
  upperMesh.name = 'SA_UpperSnout';
  const lowerMesh = new THREE.Mesh(lower.build(pivot), material);
  lowerMesh.name = 'SA_LowerJaw';
  upperPivot.add(upperMesh);
  lowerPivot.add(lowerMesh);
  root.add(bodyMesh, upperPivot, lowerPivot);

  // Outer lips cover the seam and teeth only while the jaws are shut.
  const lips = new MeshBuilder();
  for (const side of [-1, 1]) {
    const rows = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const x = lerp(H, d.nose, t);
      const up = ringPoint(x, Math.PI / 2, 'upper');
      const lo = x < d.lower ? ringPoint(x, Math.PI / 2, 'lower') : [x, M, 0];
      const z = side * (Math.max(Math.abs(up[2]), Math.abs(lo[2])) + 0.012 * (1 - t));
      const taper = Math.min(1, (1 - t) * 12, 0.25 + t * 12);
      rows.push([
        [x, M + 0.035 * taper, z],
        [x, M, z],
        [x, M - 0.12 * taper, z],
      ]);
    }
    lips.inner(rows, (x, y, z) => Math.abs(y - M) < 0.006 ? bodyC.clone().lerp(bellyC, 0.5).lerp(black, 0.35) : skin(x, y, z));
  }
  const lipMesh = new THREE.Mesh(lips.build(pivot), material);
  lipMesh.name = 'SA_ClosedLips';
  upperPivot.add(lipMesh);

  // Keep unusually wide or long designs within a consistent overall length.
  const box = new THREE.Box3().setFromObject(root);
  const span = box.max.x - box.min.x;
  if (span > 4.05) root.scale.setScalar(4 / span);

  const gape = d.head === 'megamouth' || key === 'megalodon' ? 0.90 : 0.82;
  function setJaw(open) {
    const o = Math.max(0, Math.min(1, Number(open) || 0));
    lowerPivot.rotation.set(0, 0, -gape * o);
    upperPivot.rotation.set(0, 0, 0.13 * o);
    lipMesh.visible = o < 0.08;
    root.userData.jawOpen = o;
  }
  setJaw(0);
  root.userData.species = key;
  root.userData.articulated = true;
  return { object: root, lengthM: 4, material, upperPivot, lowerPivot, setJaw, isProcedural: true };
}

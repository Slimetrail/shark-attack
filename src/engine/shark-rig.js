
import * as THREE from '../../vendor/three/three.module.min.js';
import { hasMeshyShark, createMeshyShark } from './shark-meshy.js';
import { SHARK_PALETTES, createSharkMaterial, createJawVisibility } from './shark-skin.js';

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

// Species-specific sculpting: vertical and lateral head taper exponents.
// Larger first exponent keeps the head fuller; smaller second exponent rounds the tip.
const HEAD_SHAPES = {
  white:     [1.45, 0.82, 1.35, 0.88],
  hammer:    [1.50, 0.75, 1.40, 0.70],
  tiger:     [1.65, 0.78, 1.85, 0.62],
  blacktip:  [1.30, 0.95, 1.25, 0.98],
  reef:      [1.45, 0.82, 1.50, 0.80],
  lemon:     [1.75, 0.72, 1.80, 0.65],
  nurse:     [1.80, 0.65, 2.00, 0.55],
  whale:     [2.40, 0.48, 3.40, 0.32],
  mako:      [1.12, 1.12, 1.10, 1.12],
  blue:      [1.20, 1.02, 1.20, 1.00],
  bull:      [1.90, 0.65, 2.05, 0.58],
  whitetip:  [1.65, 0.72, 1.75, 0.66],
  thresher:  [1.55, 0.78, 1.45, 0.82],
  sixgill:   [1.80, 0.68, 1.85, 0.64],
  goblin:    [1.80, 0.65, 1.65, 0.70],
  megamouth: [2.80, 0.45, 2.80, 0.42],
  cookie:    [1.90, 0.62, 1.80, 0.65],
  frilled:   [1.55, 0.72, 1.70, 0.65],
  lantern:   [1.40, 0.85, 1.45, 0.82],
  greenland: [1.70, 0.70, 1.75, 0.68],
  megalodon: [1.50, 0.80, 1.50, 0.80],
  sawshark:  [1.60, 0.70, 1.80, 0.65],
};

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (p) => new THREE.Vector3(...p);

// Monotone cubic interpolation gives a continuous, muscular longitudinal profile.
function curve(points) {
  const n = points.length;
  const dx = [], dy = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0];
    dy[i] = (points[i + 1][1] - points[i][1]) / dx[i];
  }
  m[0] = dy[0]; m[n - 1] = dy[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (dy[i - 1] * dy[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * dx[i] + dx[i - 1], w2 = dx[i] + 2 * dx[i - 1];
      m[i] = (w1 + w2) / (w1 / dy[i - 1] + w2 / dy[i]);
    }
  }
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (i < n - 2 && x > points[i + 1][0]) i++;
    const t = (x - points[i][0]) / dx[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * dx[i] * m[i]
      + (-2 * t3 + 3 * t2) * points[i + 1][1] + (t3 - t2) * dx[i] * m[i + 1];
  };
}

// Indexed mesh: mask 1 = painted skin, 0 = solid detail; gloss 1 = wet eye.
class SharkMesh {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.mask = []; this.idx = []; }

  surface(rows, paint, orient) {
    const R = rows.length, C = rows[0].length;
    const start = this.pos.length / 3;
    const normals = new Float32Array(R * C * 3);
    const tris = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
    let score = 0;
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const p = i * C + j, q = p + 1, r = p + C, s = r + 1;
      for (const tri of [[p, q, r], [q, s, r]]) {
        a.fromArray(rows[Math.floor(tri[0] / C)][tri[0] % C]);
        b.fromArray(rows[Math.floor(tri[1] / C)][tri[1] % C]);
        c.fromArray(rows[Math.floor(tri[2] / C)][tri[2] % C]);
        cr.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
        if (cr.lengthSq() < 1e-16) continue;
        tris.push(tri);
        for (const k of tri) {
          normals[k * 3] += cr.x; normals[k * 3 + 1] += cr.y; normals[k * 3 + 2] += cr.z;
        }
        if (orient !== 'double') {
          const center = [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3];
          const o = typeof orient === 'function' ? orient(center) : orient;
          score += cr.x * o[0] + cr.y * o[1] + cr.z * o[2];
        }
      }
    }
    const flip = orient !== 'double' && score < 0;

    // Weld normals across seams and collapsed tips without merging different UV coordinates.
    const welded = new Map();
    const keys = [];
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      const p = rows[i][j], k = i * C + j;
      const id = p.map((v) => Math.round(v * 100000)).join(',');
      keys.push(id);
      let w = welded.get(id);
      if (!w) { w = [0, 0, 0]; welded.set(id, w); }
      w[0] += normals[k * 3]; w[1] += normals[k * 3 + 1]; w[2] += normals[k * 3 + 2];
    }
    const sides = orient === 'double' ? [1, -1] : [flip ? -1 : 1];
    for (const side of sides) {
      const offset = this.pos.length / 3;
      for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
        const p = rows[i][j], k = i * C + j;
        const w = welded.get(keys[k]);
        const n = new THREE.Vector3(w[0], w[1], w[2]);
        if (n.lengthSq() < 1e-20) n.set(1, 0, 0); else n.normalize();
        n.multiplyScalar(side);
        const info = paint(p[0], p[1], p[2], i / Math.max(1, R - 1), j / Math.max(1, C - 1));
        const col = info.color || info;
        this.pos.push(p[0], p[1], p[2]);
        this.nor.push(n.x, n.y, n.z);
        this.col.push(col.r, col.g, col.b);
        this.uv.push(info.uv ? info.uv[0] : 0, info.uv ? info.uv[1] : 0);
        this.mask.push(info.uv ? 1 : 0, info.gloss || 0, info.mouth || 0, info.seam || 0);
      }
      for (const t of tris) {
        if (side < 0) this.idx.push(offset + t[0], offset + t[2], offset + t[1]);
        else this.idx.push(offset + t[0], offset + t[1], offset + t[2]);
      }
    }
    return start;
  }

  inner(rows, color) { return this.surface(rows, typeof color === 'function' ? color : solid(color), 'double'); }

  ellipsoid(center, ax, ay, az, paint, seg = 12, rings = 8) {
    const C = V(center), X = V(ax), Y = V(ay), Z = V(az);
    const rows = [];
    for (let i = 0; i <= rings; i++) {
      const th = Math.PI * i / rings;
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const ph = 2 * Math.PI * j / seg;
        const p = C.clone().addScaledVector(X, -Math.cos(th))
          .addScaledVector(Y, Math.sin(th) * Math.cos(ph))
          .addScaledVector(Z, Math.sin(th) * Math.sin(ph));
        row.push(p.toArray());
      }
      rows.push(row);
    }
    return this.surface(rows, typeof paint === 'function' ? paint : solid(paint),
      (p) => [p[0] - C.x, p[1] - C.y, p[2] - C.z]);
  }

  rod(a, b, r1, r2, paint, sides = 8, flatten = 1) {
    const A = V(a), B = V(b);
    const dir = B.clone().sub(A).normalize();
    let ref = Math.abs(dir.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const U = new THREE.Vector3().crossVectors(dir, ref).normalize();
    const W = new THREE.Vector3().crossVectors(dir, U).normalize();
    const rows = [];
    for (let i = 0; i <= 2; i++) {
      const t = i / 2, row = [];
      const c = A.clone().lerp(B, t);
      const r = lerp(r1, r2, t);
      for (let j = 0; j <= sides; j++) {
        const ang = j / sides * Math.PI * 2;
        row.push(c.clone().addScaledVector(U, Math.cos(ang) * r).addScaledVector(W, Math.sin(ang) * r * flatten).toArray());
      }
      rows.push(row);
    }
    return this.surface(rows, typeof paint === 'function' ? paint : solid(paint), (p) => {
      const q = V(p).sub(A);
      q.addScaledVector(dir, -q.dot(dir));
      return q.toArray();
    });
  }

  build(offset = null) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(this.pos);
    if (offset) for (let i = 0; i < pos.length; i += 3) {
      pos[i] -= offset[0]; pos[i + 1] -= offset[1]; pos[i + 2] -= offset[2];
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('saSkin', new THREE.Float32BufferAttribute(this.mask, 4));
    g.setIndex(this.idx);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

function solid(color, gloss = 0) {
  const c = color instanceof THREE.Color ? color : new THREE.Color(color);
  return () => ({ color: c, gloss });
}

export function sharkGillPositions(key) {
  const d = SHARK_DESIGNS[key];
  const spacing = d.gills === 6 ? 0.075 : 0.095;
  return Array.from({ length: d.gills }, (_, g) => d.hinge - 0.12 - g * spacing);
}

export function sharkEyePosition(key) {
  const d = SHARK_DESIGNS[key];
  return d.hinge + (d.nose - d.hinge) * (d.head === 'whale' ? 0.72 : d.head === 'goblin' ? 0.40 : 0.32);
}

export function createArticulatedShark(speciesKey = 'white') {
  const key = SHARK_DESIGNS[speciesKey] ? speciesKey : (speciesKey === 'meg' ? 'megalodon' : 'white');
  if (hasMeshyShark(key)) return createMeshyShark(key);
  const d = SHARK_DESIGNS[key];
  const pal = SHARK_PALETTES[key];
  const backC = new THREE.Color(pal[0]), bodyC = new THREE.Color(pal[1]);
  const bellyC = new THREE.Color(pal[2]);
  const H = d.hinge, M = d.mouth;
  const body = new SharkMesh(), upper = new SharkMesh(), lower = new SharkMesh();
  const hs = HEAD_SHAPES[key];

  const elongated = key === 'frilled' || key === 'cookie';
  const heavyHead = d.head === 'whale' || d.head === 'megamouth';
  const hingeFull = heavyHead ? 0.96 : key === 'tiger' || key === 'bull' ? 0.88 : key === 'mako' ? 0.80 : 0.83;
  const torso = curve(elongated
    ? [[0, 0.24], [0.15, 0.43], [0.38, 0.78], [0.62, 1], [0.82, 0.98], [1, 0.90]]
    : [[0, 0.115], [0.12, 0.19], [0.30, 0.43], [0.49, 0.77], [0.65, 1], [0.80, 0.97], [1, hingeFull]]);

  function profile(x) {
    if (x <= H) {
      const t = clamp((x - d.tailBase) / (H - d.tailBase));
      const f = torso(t);
      // Slightly arched back and a flatter, muscular underside.
      const arch = 0.025 * Math.sin(Math.PI * t);
      const widthF = heavyHead ? Math.pow(f, 0.88) : f;
      return { top: d.h * f + arch * f, bot: -d.h * (key === 'nurse' || heavyHead ? 0.76 : 0.84) * f, w: d.w * widthF };
    }
    const base = profile(H);
    const t = clamp((x - H) / (d.nose - H));
    const fy = Math.pow(Math.max(0, 1 - Math.pow(t, hs[0])), hs[1]);
    const fz = Math.pow(Math.max(0, 1 - Math.pow(t, hs[2])), hs[3]);
    if (d.head === 'hammer') {
      const close = Math.sqrt(Math.max(0, 1 - Math.pow(smooth(0.72, 1, t), 2)));
      return {
        top: M + (base.top - M) * (1 - 0.48 * smooth(0, 1, t)) * close,
        bot: M + (base.bot - M) * (1 - 0.55 * t) * close,
        w: base.w * (1 - 0.30 * t) * close,
      };
    }
    // Flatten the upper cranial slope slightly, especially on bottom-dwelling sharks.
    const flat = d.head === 'whale' ? 0.78 : key === 'nurse' ? 0.82 : key === 'tiger' ? 0.94 : 1;
    const topF = t >= 1 ? 0 : Math.min(1, fy * lerp(1, flat, Math.sin(Math.PI * t * 0.5)));
    return {
      top: M + (base.top - M) * topF,
      bot: M + (base.bot - M) * fy,
      w: base.w * fz,
    };
  }

  function normalized(x, y) {
    const p = profile(clamp(x, d.tailBase, d.nose));
    const mid = (p.top + p.bot) * 0.5;
    const half = Math.max(0.018, (p.top - p.bot) * 0.5);
    return clamp((y - mid) / half, -1, 1);
  }

  function skin(x, y, z) {
    const n = normalized(x, y);
    const c = bodyC.clone().lerp(backC, smooth(0.05, 1, n));
    c.lerp(bellyC, 1 - smooth(pal[4] - 0.10, pal[4] + 0.10, n));
    const u = clamp((x + 2) / 4);
    const imageY = 0.012 + (1 - n) * 0.5 * 0.696;
    return { color: c, uv: [lerp(0.004, 0.996, u), 1 - imageY] };
  }

  function finPaint(x, y, z, u, v, tail = false) {
    const imageY = 0.745 + clamp(v) * 0.240;
    const imageX = (tail ? 0.5 : 0) + 0.008 + clamp(u) * 0.484;
    return { color: bodyC.clone().lerp(backC, 0.35), uv: [imageX, 1 - imageY] };
  }

  const ex = sharkEyePosition(key);
  const eyeR = key === 'thresher' || key === 'lantern' || key === 'cookie' ? d.eye * 0.62
    : key === 'goblin' || key === 'greenland' ? 0.027 : 0.039;
  const ep = profile(ex);
  const ey = M + (ep.top - M) * (d.head === 'whale' ? 0.40 : 0.43);

  function sculpt(pt) {
    let [x, y, z] = pt;
    const p = profile(clamp(x, d.tailBase, d.nose));
    const side = Math.sign(z);
    if (d.head !== 'hammer' && Math.abs(z) > 0.001) {
      const dx = (x - ex) / (eyeR * 1.65), dy = (y - ey) / (eyeR * 1.25);
      const socket = Math.exp(-(dx * dx + dy * dy));
      z -= side * eyeR * 0.24 * socket;
      // Low brow ridge above the eye.
      const bx = (x - ex) / (eyeR * 2.5), by = (y - ey - eyeR * 1.35) / (eyeR * 0.8);
      z += side * eyeR * 0.12 * Math.exp(-(bx * bx + by * by));
    }
    if (d.head === 'whale' && x < H + 0.15) {
      const n = normalized(x, y);
      const fade = smooth(d.tailBase, d.tailBase + 0.35, x) * (1 - smooth(H - 0.2, H + 0.15, x));
      const ridge = Math.exp(-Math.pow((n - 0.48) / 0.10, 2)) + 0.65 * Math.exp(-Math.pow((n - 0.05) / 0.10, 2));
      z += side * 0.018 * ridge * fade;
    }
    // Caudal keels on fast pelagic sharks.
    if ((key === 'mako' || key === 'white' || key === 'tiger' || key === 'megalodon') && x < d.tailBase + 0.48) {
      const n = normalized(x, y);
      const k = (1 - smooth(d.tailBase + 0.12, d.tailBase + 0.48, x)) * Math.exp(-Math.pow(n / 0.22, 2));
      z += side * p.w * 0.28 * k;
    }
    return [x, y, z];
  }

  // Cross-section split exactly along the mouth plane in the head.
  function ringPoint(x, a, part) {
    const p = profile(x);
    const ca = Math.cos(a), sa = Math.sin(a);
    const boxy = d.head === 'whale' ? 0.72 : d.head === 'megamouth' ? 0.86 : key === 'nurse' ? 0.88 : 1;
    const cy = boxy === 1 ? ca : Math.sign(ca) * Math.pow(Math.abs(ca), boxy);
    const sz = boxy === 1 ? sa : Math.sign(sa) * Math.pow(Math.abs(sa), boxy);
    if (part === 'upper') return [x, M + (p.top - M) * cy, p.w * sz];
    if (part === 'lower') {
      const t = clamp((x - H) / (d.lower - H));
      const base = profile(H);
      let depth, width;
      if (heavyHead) {
        depth = M - p.bot;
        width = p.w;
      } else {
        const endPower = d.head === 'goblin' ? 2.6 : 2.0;
        depth = (M - base.bot) * Math.pow(Math.max(0, 1 - Math.pow(t, endPower)), 0.78);
        const close = Math.sqrt(Math.max(0, 1 - Math.pow(smooth(0.58, 1, t), 2)));
        width = p.w * close;
        if (d.head === 'hammer') width = p.w * close;
      }
      if (t >= 1) { depth = 0; width = 0; }
      return [x, M - depth * cy, width * sz];
    }
    const mid = (p.top + p.bot) / 2;
    return [x, mid + (p.top - p.bot) / 2 * cy, p.w * sz];
  }

  const axial = (p) => {
    const pr = profile(clamp(p[0], d.tailBase, d.nose));
    return [0, p[1] - (pr.top + pr.bot) / 2, p[2]];
  };

  // Body: continuous cross-section from the caudal peduncle into the jaw hinge.
  {
    const rows = [];
    const N = 36, R = 28;
    for (let i = 0; i <= N; i++) {
      const x = lerp(d.tailBase, H, i / N);
      const p = profile(x);
      const row = [];
      for (let j = 0; j <= R; j++) {
        const u = j / R;
        const blend = smooth(H - 0.65, H, x);
        const ea = -Math.PI / 2 + u * Math.PI * 2;
        const ell = ringPoint(x, ea, 'body');
        let pt;
        if (u <= 0.5) pt = ringPoint(x, lerp(-Math.PI / 2, Math.PI / 2, u * 2), 'upper');
        else pt = ringPoint(x, lerp(Math.PI / 2, -Math.PI / 2, (u - 0.5) * 2), 'lowerBody');
        if (u > 0.5) {
          const b = lerp(Math.PI / 2, -Math.PI / 2, (u - 0.5) * 2);
          const boxy = d.head === 'whale' ? 0.72 : d.head === 'megamouth' ? 0.86 : key === 'nurse' ? 0.88 : 1;
          const cb = Math.cos(b), sb = Math.sin(b);
          pt = [x,
            M - (M - p.bot) * Math.sign(cb) * Math.pow(Math.abs(cb), boxy),
            p.w * Math.sign(sb) * Math.pow(Math.abs(sb), boxy)];
        }
        row.push(sculpt([x, lerp(ell[1], pt[1], blend), lerp(ell[2], pt[2], blend)]));
      }
      rows.push(row);
    }
    body.surface(rows, skin, axial);
  }

  const upperRows = [], lowerRows = [];
  const HN = 22, HR = 14;
  for (let i = 0; i <= HN; i++) {
    // Concentrate a few more rings near the snout.
    const linear = i / HN;
    const t = i === HN ? 1 : 1 - Math.pow(1 - linear, 1.12);
    const xu = lerp(H, d.nose, t), xl = lerp(H, d.lower, t);
    const ur = [], lr = [];
    for (let j = 0; j <= HR; j++) {
      const a = lerp(-Math.PI / 2, Math.PI / 2, j / HR);
      ur.push(sculpt(ringPoint(xu, a, 'upper')));
      lr.push(ringPoint(xl, -a, 'lower'));
    }
    upperRows.push(ur);
    lowerRows.push(lr);
  }
  const headSkin = (x, y, z) => {
    const info = skin(x, y, z);
    info.mouth = y - M;
    info.seam = 1 - smooth(lipBoundary - 0.035, lipBoundary + 0.015, x);
    return info;
  };
  const lipBoundary = heavyHead ? d.nose + 0.02 : d.lower;
  upper.surface(upperRows, headSkin, (p) => [0.15, p[1] - M, p[2]]);
  lower.surface(lowerRows, headSkin, (p) => [0.05, p[1] - M, p[2]]);

  // Cover the torso/head junction with a narrow overlapping skin collar.
  {
    const rings = [];
    for (const [dx, scale] of [[-0.025, 1.003], [0, 1.006], [0.025, 1.003]]) {
      const ring = [];
      for (let j = 0; j <= 28; j++) {
        let pt;
        if (j <= 14) pt = ringPoint(H + dx, lerp(-Math.PI / 2, Math.PI / 2, j / 14), 'upper');
        else pt = ringPoint(H + dx, lerp(Math.PI / 2, -Math.PI / 2, (j - 14) / 14), 'lower');
        const pr = profile(H + dx), mid = (pr.top + pr.bot) / 2;
        ring.push([pt[0], mid + (pt[1] - mid) * scale, pt[2] * scale]);
      }
      rings.push(ring);
    }
    body.surface(rings, skin, axial);
  }

  const dark = new THREE.Color('#250609'), red = new THREE.Color('#8e2428');
  const gum = new THREE.Color('#8d3d39');
  function mouthColor(x) {
    const t = smooth(H, d.nose, x);
    return solid(dark.clone().lerp(red, 0.25 + 0.65 * t))();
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
        const recess = sign * 0.035 * Math.sin(Math.PI * u) * Math.sin(Math.PI * clamp((x - H) / (d.nose - H)));
        line.push([x, M + recess, z]);
      }
      cap.push(line);
    }
    builder.inner(cap, (x, y, z, u, v) => {
      // The underside of an overhanging snout is natural skin, not exposed mouth.
      if (sign > 0 && !heavyHead && x > d.lower - 0.015) {
        const s = skin(x, y, z);
        s.color = bellyC.clone();
        s.uv = [s.uv[0], 1 - (0.012 + 0.94 * 0.696)];
        return s;
      }
      return mouthColor(x);
    });
  }

  // Dark throat at the hinge.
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

  // Preserve the two distinct rows of teeth on each rigid jaw.
  for (const [builder, sign, endX] of [[upper, 1, d.nose], [lower, -1, d.lower]]) {
    const toothEnd = sign > 0 && !heavyHead ? Math.min(endX, d.lower + 0.06) : endX;
    for (let row = 0; row < 2; row++) {
      const count = d.head === 'whale' ? 11 : 9;
      for (const side of [-1, 1]) {
        for (let k = 0; k < count; k++) {
          const t = 0.10 + (k + (row ? 0.45 : 0)) / count * 0.84;
          if (t > 0.97) continue;
          const x = lerp(H, toothEnd, t);
          const edge = ringPoint(x, Math.PI / 2, sign > 0 ? 'upper' : 'lower');
          const z = side * Math.max(0.015, Math.abs(edge[2]) * (row ? 0.60 : 0.76) - 0.012);
          const size = d.teeth * (row ? 0.62 : 1) * (0.72 + 0.28 * Math.sin(Math.PI * t));
          const r = Math.max(0.016, size * 0.34);
          builder.rod([x, M + sign * 0.012, z], [x - size * 0.16, M - sign * size, z * 0.97],
            r, 0.002, solid(row ? '#e9dcc0' : '#fffdf0', -1), 5, 0.65);
        }
      }
    }
    for (const side of [-1, 1]) {
      for (let k = 0; k < 12; k++) {
        const t0 = 0.04 + k / 12 * 0.92, t1 = 0.04 + (k + 1) / 12 * 0.92;
        const x0 = lerp(H, toothEnd, t0), x1 = lerp(H, toothEnd, t1);
        const p0 = ringPoint(x0, Math.PI / 2, sign > 0 ? 'upper' : 'lower');
        const p1 = ringPoint(x1, Math.PI / 2, sign > 0 ? 'upper' : 'lower');
        builder.rod([x0, M + sign * 0.008, side * p0[2] * 0.78],
          [x1, M + sign * 0.008, side * p1[2] * 0.78], 0.014, 0.014,
          solid(d.head === 'megamouth' ? '#e5ddcf' : gum, -1), 5);
      }
    }
  }

  // Curved, tapered fins with an airfoil cross-section and a concave trailing edge.
  function fin(builder, front, tip, back, normal, thickness = 0.05, kind = 'dorsal') {
    const F = V(front), T = V(tip), B = V(back);
    const N = V(normal).normalize();
    const chord = F.clone().sub(B);
    const rounded = (key === 'whitetip' || key === 'nurse' || key === 'greenland') && kind !== 'tail';
    const U = 12, W = 6;

    const bez = (a, b, c, t) => a.clone().multiplyScalar((1 - t) * (1 - t))
      .addScaledVector(b, 2 * (1 - t) * t).addScaledVector(c, t * t);

    let lead, trail;
    if (kind === 'whip') {
      lead = (u) => bez(F, new THREE.Vector3(-1.05, 0.64, 0), T, u);
      trail = (u) => {
        const l = lead(u);
        const width = (0.25 * Math.pow(1 - u, 1.15));
        return l.add(new THREE.Vector3(width * 0.40, -width, 0));
      };
    } else {
      const lc = F.clone().lerp(T, 0.52).addScaledVector(chord, kind === 'tail' ? 0.02 : 0.10);
      // Trailing edge sweeps inward, leaving a sharp, swept tip.
      const tc = B.clone().lerp(T, 0.43).addScaledVector(chord, kind === 'tail' ? 0.48 : 0.43);
      lead = (u) => bez(F, lc, T, u);
      trail = (u) => bez(B, tc, T, u);
      if (rounded) {
        lead = (u) => {
          const c = F.clone().lerp(T, u);
          return c.addScaledVector(chord, 0.16 * Math.sin(Math.PI * u));
        };
        trail = (u) => {
          const c = B.clone().lerp(T, u);
          return c.addScaledVector(chord, -0.30 * Math.sin(Math.PI * u) * (1 - 0.25 * u));
        };
      }
    }

    for (const s of [1, -1]) {
      const rows = [];
      for (let i = 0; i <= U; i++) {
        const u = i / U;
        const L = lead(u), R = trail(u);
        const row = [];
        for (let j = 0; j <= W; j++) {
          const v = j / W;
          const p = L.clone().lerp(R, v);
          const foil = Math.sin(Math.PI * Math.pow(v, 0.78));
          const thick = thickness * foil * Math.pow(1 - u, 0.85);
          p.addScaledVector(N, s * thick);
          row.push(p.toArray());
        }
        rows.push(row);
      }
      builder.surface(rows, (x, y, z, u, v) => finPaint(x, y, z, u, v, kind === 'tail' || kind === 'whip'),
        N.clone().multiplyScalar(s).toArray());
    }
  }

  // Keep rear fins on the torso of the short-bodied thresher.
  const rear = (x) => d.head === 'thresher'
    ? lerp(d.tailBase + 0.12, H, (x + 1.28) / (H + 1.28))
    : x;

  function dorsal(x, height, width, second = false) {
    if (height <= 0) return;
    const p = profile(x);
    const y = p.top - 0.025;
    fin(body,
      [x + width * 0.55, profile(x + width * 0.55).top - 0.035, 0],
      [x - width * (key === 'hammer' ? 0.52 : 0.43), y + height, 0],
      [x - width * 0.60, profile(x - width * 0.60).top - 0.035, 0],
      [0, 0, 1], second ? 0.030 : 0.052, 'dorsal');
  }
  const dorsalWidth = key === 'frilled' ? 0.40 : key === 'whale' ? 0.62 : 0.72;
  dorsal(d.dorsalX, d.dorsal, dorsalWidth);
  dorsal(rear(-0.88), d.second, key === 'lemon' ? 0.60 : 0.38, true);

  for (const side of [-1, 1]) {
    const x = H - 0.48;
    const p = profile(x);
    const y = -d.h * 0.40;
    const baseZ = p.w * 0.72;
    fin(body,
      [x + d.pecW * 0.58, y + 0.015, side * baseZ],
      [x - d.pec * 0.62, y - d.pec * 0.52, side * (p.w + d.pec * 0.64)],
      [x - d.pecW * 0.52, y - 0.025, side * baseZ * 0.98],
      [0, side, 0], 0.038, 'pectoral');

    const px = rear(-0.65), pp = profile(px);
    fin(body,
      [px + 0.16, -pp.top * 0.57, side * pp.w * 0.60],
      [px - 0.30, -pp.top * 0.85 - 0.15, side * (pp.w + 0.22)],
      [px - 0.17, -pp.top * 0.57, side * pp.w * 0.55],
      [0, side, 0], 0.025, 'pelvic');
  }
  if (key !== 'lantern') {
    const x = rear(-0.91), p = profile(x);
    fin(body, [x + 0.17, p.bot + 0.025, 0], [x - 0.27, p.bot - 0.18, 0],
      [x - 0.18, p.bot + 0.025, 0], [0, 0, 1], 0.024, 'anal');
  }

  // Heterocercal caudal fin; the mako retains its nearly symmetrical crescent.
  {
    const x = d.tailBase + 0.08;
    const p = profile(x);
    if (d.head === 'thresher') {
      fin(body, [x + 0.20, p.top * 0.85, 0], [-2.0, 0.80, 0], [x - 0.08, -0.04, 0],
        [0, 0, 1], 0.045, 'whip');
    } else {
      fin(body, [x + 0.20, Math.max(0.055, p.top * 0.85), 0], [-1.98, d.tail, 0],
        [x - 0.23, 0.0, 0], [0, 0, 1], 0.045, 'tail');
    }
    fin(body, [x + 0.16, -Math.max(0.05, -p.bot * 0.85), 0],
      [key === 'mako' ? -1.91 : -1.84, -d.tailLow, 0],
      [x - 0.23, 0.015, 0], [0, 0, 1], 0.038, 'tail');
    body.ellipsoid([x - 0.04, 0, 0], [0.27, 0, 0], [0, Math.max(0.055, p.top * 0.92), 0],
      [0, 0, Math.max(0.035, p.w * 0.95)], skin, 12, 8);
  }

  // Natural dark eyes set into shallow sockets.
  for (const side of [-1, 1]) {
    if (d.head !== 'hammer') {
      const q = (ey - M) / Math.max(0.001, ep.top - M);
      const ez = side * ep.w * Math.sqrt(Math.max(0.05, 1 - q * q));
      // Align the eye with the local head surface.
      const before = profile(ex - 0.025), after = profile(ex + 0.025);
      const slope = (after.w - before.w) / 0.05;
      const normal = new THREE.Vector3(-slope * Math.sqrt(Math.max(0.05, 1 - q * q)), q * 0.65, side).normalize();
      const tangent = new THREE.Vector3(1, 0, side * slope).normalize();
      const vertical = new THREE.Vector3().crossVectors(normal, tangent).normalize();
      if (vertical.y < 0) vertical.negate();

      const center = new THREE.Vector3(ex, ey, ez).addScaledVector(normal, -eyeR * 0.20);
      const arr = (v, s) => v.clone().multiplyScalar(s).toArray();
      upper.ellipsoid(center.toArray(), arr(tangent, eyeR * 1.32), arr(vertical, eyeR * 1.08),
        arr(normal, eyeR * 0.38), solid(backC.clone().multiplyScalar(0.48)), 14, 8);
      const iris = key === 'cookie' || key === 'lantern' ? '#596b50'
        : key === 'greenland' ? '#46504c' : '#171b19';
      const c2 = center.clone().addScaledVector(normal, eyeR * 0.16);
      upper.ellipsoid(c2.toArray(), arr(tangent, eyeR), arr(vertical, eyeR * 0.82),
        arr(normal, eyeR * 0.43), solid(iris, 1), 14, 8);
      const c3 = center.clone().addScaledVector(normal, eyeR * 0.30);
      upper.ellipsoid(c3.toArray(), arr(tangent, eyeR * 0.72), arr(vertical, eyeR * 0.68),
        arr(normal, eyeR * 0.32), solid('#050809', 1), 12, 8);

      // Small nostril slits near the front underside of the snout.
      if (d.head !== 'goblin' && d.head !== 'whale') {
        const nx = lerp(H, d.nose, 0.76), np = profile(nx);
        const ny = M + (np.top - M) * 0.20;
        const nz = side * np.w * Math.sqrt(1 - 0.20 * 0.20);
        upper.ellipsoid([nx, ny, nz], [0.025, 0.006, 0], [0, 0.007, 0], [0, 0, side * 0.006],
          solid(backC.clone().multiplyScalar(0.35)), 8, 4);
      }
    }
  }

  // Gill slits are painted into the skin texture; frilled sharks also have layered gill folds.
  if (d.head === 'frilled') {
    for (const side of [-1, 1]) for (const gx of sharkGillPositions(key)) {
      const rows = [];
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        const n = lerp(-0.65, 0.62, t);
        const p = profile(gx);
        const y = (p.top + p.bot) / 2 + n * (p.top - p.bot) / 2;
        const z = side * p.w * Math.sqrt(Math.max(0, 1 - n * n));
        const lift = Math.sin(Math.PI * t) * 0.018;
        rows.push([[gx + 0.018, y, z], [gx - 0.018, y, z + side * lift], [gx - 0.035, y, z]]);
      }
      body.surface(rows, skin, [0, 0, side]);
    }
  }

  if (d.head === 'hammer') {
    // Swept, flattened cephalofoil with a shallow central notch and eyes at both ends.
    const rows = [];
    const S = 32, R = 16;
    const span = 0.91;
    for (let i = 0; i <= S; i++) {
      const s = lerp(-1, 1, i / S);
      const a = Math.abs(s);
      const end = Math.sqrt(Math.max(0, 1 - Math.pow(smooth(0.82, 1, a), 2)));
      const centerX = 1.80 - 0.13 * a * a - 0.035 * a;
      const halfX = (0.205 - 0.055 * a + 0.025 * Math.sin(Math.PI * a)) * end;
      const halfY = (0.125 - 0.050 * a) * Math.sqrt(end);
      const cy = M + 0.125 - 0.025 * a;
      const row = [];
      for (let j = 0; j <= R; j++) {
        const ang = j / R * Math.PI * 2;
        row.push([centerX + halfX * Math.cos(ang), cy + halfY * Math.sin(ang), s * span]);
      }
      rows.push(row);
    }
    upper.surface(rows, (x, y, z) => {
      const cy = M + 0.125;
      const n = clamp((y - cy) / 0.10, -1, 1);
      const s = skin(x, y, z);
      s.color = n > -0.25 ? bodyC.clone().lerp(backC, smooth(0, 1, n)) : bellyC.clone();
      s.uv = [s.uv[0], 1 - (0.012 + (1 - n) * 0.5 * 0.696)];
      return s;
    }, (p) => {
      const a = Math.abs(p[2]) / span;
      return [p[0] - (1.80 - 0.13 * a * a - 0.035 * a), p[1] - (M + 0.125 - 0.025 * a), 0];
    });
    for (const side of [-1, 1]) {
      upper.ellipsoid([1.635, M + 0.103, side * 0.875], [0.052, 0, 0], [0, 0.043, 0],
        [0, 0, side * 0.039], solid('#080b0c', 1), 12, 8);
    }
  } else if (d.head === 'goblin') {
    // Long, flattened blade-like rostrum.
    const rows = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, row = [];
      const x = lerp(1.30, 2.02, t);
      const f = Math.pow(1 - t, 0.85);
      for (let j = 0; j <= 12; j++) {
        const a = j / 12 * Math.PI * 2;
        row.push([x, M + 0.16 + 0.035 * t + 0.065 * f * Math.cos(a), 0.145 * f * Math.sin(a)]);
      }
      rows.push(row);
    }
    upper.surface(rows, skin, (p) => [0, p[1] - (M + 0.16), p[2]]);
  } else if (d.head === 'saw') {
    const rows = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, row = [];
      for (let j = 0; j <= 10; j++) {
        const a = j / 10 * Math.PI * 2;
        row.push([lerp(1.35, 2.0, t), M + 0.12 + 0.045 * (1 - t * 0.85) * Math.cos(a),
          0.12 * (1 - t * 0.85) * Math.sin(a)]);
      }
      rows.push(row);
    }
    upper.surface(rows, skin, (p) => [0, p[1] - M - 0.12, p[2]]);
    for (let k = 0; k < 6; k++) for (const side of [-1, 1]) {
      const x = 1.43 + k * 0.10;
      upper.rod([x, M + 0.12, side * 0.04], [x - 0.025, M + 0.12, side * 0.19], 0.025, 0.002, '#e8dfc9', 5);
    }
  } else if (d.head === 'nurse') {
    for (const side of [-1, 1]) {
      const p = profile(1.84);
      upper.rod([1.84, M + 0.005, side * p.w * 0.65], [1.94, M - 0.16, side * 0.15],
        0.018, 0.005, solid('#a18465'), 7);
    }
  } else if (d.head === 'lantern') {
    for (const x of [d.dorsalX + 0.20, -0.73]) {
      const p = profile(x);
      body.rod([x, p.top - 0.02, 0], [x - 0.08, p.top + 0.22, 0], 0.022, 0.003, '#a9b5ad', 6);
    }
  }

  // Match shading normals across the joint between torso and cranium.
  {
    const id = (arr, i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]]
      .map((v) => Math.round(v * 10000)).join(',');
    const sums = new Map();
    const meshes = [body, upper, lower];
    for (const mesh of meshes) {
      for (let i = 0; i < mesh.pos.length / 3; i++) {
        if (Math.abs(mesh.pos[i * 3] - H) > 0.0001 || mesh.mask[i * 4] < 0.5) continue;
        const k = id(mesh.pos, i);
        const sum = sums.get(k) || [0, 0, 0];
        for (let j = 0; j < 3; j++) sum[j] += mesh.nor[i * 3 + j];
        sums.set(k, sum);
      }
    }
    for (const mesh of meshes) {
      for (let i = 0; i < mesh.pos.length / 3; i++) {
        if (Math.abs(mesh.pos[i * 3] - H) > 0.0001 || mesh.mask[i * 4] < 0.5) continue;
        const sum = sums.get(id(mesh.pos, i));
        const n = new THREE.Vector3(...sum).normalize();
        mesh.nor[i * 3] = n.x; mesh.nor[i * 3 + 1] = n.y; mesh.nor[i * 3 + 2] = n.z;
      }
    }
  }

  const root = new THREE.Group();
  root.name = 'SA_ArticulatedShark_' + key;
  const material = createSharkMaterial(key);
  const jawVisibility = createJawVisibility(material);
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

  // Retain the named lip object for compatibility with the existing rig interface.
  // The closed seam is now rendered directly on the upper and lower jaw surfaces.
  const lipMesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  lipMesh.name = 'SA_ClosedLips';
  lipMesh.visible = false;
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
    // The jaws now meet directly; the shader draws their natural closed seam.
    lipMesh.visible = false;
    jawVisibility.value = o < 0.08 ? 0 : 1;
    root.userData.jawOpen = o;
  }
  setJaw(0);
  root.userData.species = key;
  root.userData.articulated = true;
  return { object: root, lengthM: 4, material, upperPivot, lowerPivot, setJaw, isProcedural: true };
}

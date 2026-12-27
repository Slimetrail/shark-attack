import * as THREE from '../../vendor/three/three.module.min.js';

// Collects static parts and merges them into one vertex-colored mesh per rigid joint.
export class MeshBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(geo, color, matrix = null, colorFn = null) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const m = matrix || new THREE.Matrix4();
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3();
    const base = new THREE.Color(color || '#ffffff');
    const flip = m.determinant() < 0;
    for (let i = 0; i < p.count; i += 3) {
      const order = flip ? [i, i + 2, i + 1] : [i, i + 1, i + 2];
      for (const k of order) {
        v.fromBufferAttribute(p, k).applyMatrix4(m);
        this.pos.push(v.x, v.y, v.z);
        const c = colorFn ? colorFn(v.x, v.y, v.z) : base;
        this.col.push(c.r, c.g, c.b);
        v.fromBufferAttribute(n, k).applyMatrix3(nm).normalize();
        this.nor.push(v.x, v.y, v.z);
      }
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }
  shape(type, color, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], colorFn = null) {
    let g;
    if (type === 'sphere') g = new THREE.SphereGeometry(1, 12, 8);
    else if (type === 'small') g = new THREE.SphereGeometry(1, 7, 5);
    else if (type === 'box') g = new THREE.BoxGeometry(1, 1, 1);
    else if (type === 'cyl') g = new THREE.CylinderGeometry(1, 1, 1, 12);
    else if (type === 'cyl8') g = new THREE.CylinderGeometry(1, 1, 1, 8);
    else if (type === 'cone') g = new THREE.ConeGeometry(1, 1, 6);
    else if (type === 'torus') g = new THREE.TorusGeometry(1, 0.12, 6, 20);
    else throw new Error('Unknown shape ' + type);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...scale)
    );
    return this.add(g, color, m, colorFn);
  }
  // Cylinder or cone between two points.
  rod(a, b, r1, r2, color, sides = 8) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    const len = d.length();
    if (len < 1e-6) return this;
    const g = new THREE.CylinderGeometry(r2, r1, len, sides);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const m = new THREE.Matrix4().compose(va.add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(g, color, m);
  }
  // Indexed surface with smooth normals.
  surface(rows, colorFn, flip = false) {
    const positions = [], indices = [];
    const cols = rows[0].length;
    for (const row of rows) for (const p of row) positions.push(p[0], p[1], p[2]);
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
        if (flip) indices.push(a, c, b, b, c, d);
        else indices.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const fixed = typeof colorFn === 'function' ? null : new THREE.Color(colorFn);
    return this.add(g, '#ffffff', null, typeof colorFn === 'function' ? colorFn : () => fixed);
  }
  // Double-sided flat surface, used for mouth interiors.
  inner(rows, color) {
    this.surface(rows, color, false);
    this.surface(rows, color, true);
    return this;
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
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
export function vertexMaterial(opts = {}) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.02, ...opts });
}

import * as THREE from '../../vendor/three/three.module.min.js';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _euler = new THREE.Euler();
const TAN_HALF_FOV = Math.tan((48 * Math.PI) / 360);

function buildKelpGeometry() {
  // Lush curved organic kelp frond with tapered stalk + layered sweeping leaves, y in [0, 1]
  const pos = [];
  const uvs = [];
  const segs = 14;
  for (let i = 0; i < segs; i++) {
    const h0 = i / segs;
    const h1 = (i + 1) / segs;
    const w0 = 0.16 * (1 - h0 * 0.62);
    const w1 = 0.16 * (1 - h1 * 0.62);
    const cx0 = Math.sin(h0 * 4.8) * 0.16;
    const cx1 = Math.sin(h1 * 4.8) * 0.16;
    pos.push(
      cx0 - w0, h0, 0,  cx0 + w0, h0, 0,  cx1 + w1, h1, 0,
      cx0 - w0, h0, 0,  cx1 + w1, h1, 0,  cx1 - w1, h1, 0
    );
    uvs.push(0, h0, 1, h0, 1, h1, 0, h0, 1, h1, 0, h1);
    if (i >= 1 && i < segs - 1) {
      const side = (i % 2 === 0) ? 1 : -1;
      const bx = cx0 + side * w0 * 0.55;
      const leafLen = (0.58 + (i % 3) * 0.18) * (1 - h0 * 0.32);
      const midX = bx + side * leafLen * 0.52;
      const tipX = bx + side * leafLen;
      const midY = h0 + 0.045;
      const tipY = h0 + 0.095;
      // Two-triangle curved leaf blade
      pos.push(
        bx, h0 - 0.015, 0,   midX, midY - 0.025, 0,   midX, midY + 0.032, 0,
        bx, h0 - 0.015, 0,   midX, midY + 0.032, 0,   bx, h0 + 0.028, 0,
        midX, midY - 0.025, 0,  tipX, tipY, 0,        midX, midY + 0.032, 0
      );
      uvs.push(
        0.15, h0, 0.65, midY, 0.65, midY + 0.03,
        0.15, h0, 0.65, midY + 0.03, 0.15, h0 + 0.03,
        0.65, midY, 1.0, tipY, 0.65, midY + 0.03
      );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

function buildVolcanoGeometry() {
  // Multi-ridged jagged volcanic cone with crater caldera at top, y in [0, 1], x in [-1, 1]
  const pts = [
    [-1.00, 0.00],
    [-0.84, 0.24],
    [-0.68, 0.38],
    [-0.50, 0.56],
    [-0.32, 0.82],
    [-0.17, 0.99],
    [-0.06, 0.91],
    [ 0.06, 0.90],
    [ 0.19, 1.00],
    [ 0.36, 0.78],
    [ 0.54, 0.52],
    [ 0.74, 0.32],
    [ 0.88, 0.18],
    [ 1.00, 0.00],
  ];
  const pos = [];
  const uvs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    pos.push(
      x0, 0, 0,  x1, 0, 0,  x1, y1, 0,
      x0, 0, 0,  x1, y1, 0, x0, y0, 0
    );
    uvs.push(
      x0 * 0.5 + 0.5, 0,  x1 * 0.5 + 0.5, 0,  x1 * 0.5 + 0.5, y1,
      x0 * 0.5 + 0.5, 0,  x1 * 0.5 + 0.5, y1, x0 * 0.5 + 0.5, y0
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

function buildMonolithGeometry() {
  // Organic strange abyssal spire, y in [0, 1], x in [-0.5, 0.5]
  const g = new THREE.PlaneGeometry(1.0, 1.0, 4, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + 0.5;
    const taper = 0.25 + 0.75 * Math.sin(y * Math.PI);
    const curve = Math.sin(y * 6.283) * 0.08;
    p.setXY(i, x * taper + curve, y);
  }
  p.needsUpdate = true;
  return g;
}

function buildSharkSilhouetteGeometry() {
  const v = [
     0.62,  0.00, 0,   0.18,  0.14, 0,  -0.25,  0.08, 0,
     0.62,  0.00, 0,  -0.25,  0.08, 0,  -0.38,  0.00, 0,
     0.62,  0.00, 0,  -0.38,  0.00, 0,  -0.20, -0.09, 0,
     0.62,  0.00, 0,  -0.20, -0.09, 0,   0.22, -0.10, 0,
     0.14,  0.12, 0,  -0.02,  0.34, 0,  -0.14,  0.09, 0,
     0.18, -0.08, 0,  -0.04, -0.26, 0,  -0.12, -0.08, 0,
    -0.34,  0.00, 0,  -0.66,  0.25, 0,  -0.52,  0.00, 0,
    -0.34,  0.00, 0,  -0.52,  0.00, 0,  -0.60, -0.18, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}

export function createDepthScenery(root) {
  const group = new THREE.Group();
  group.name = 'SA_DepthScenery';
  root.add(group);

  // =========================================================================
  // 1. SUNLIT SHALLOWS — Rooted Swaying Kelp Forest + Soft Foreground Edge
  //    Silhouettes + Continuous Coastal Pier Pilings + Full-Width Reef Ridge
  // =========================================================================
  const KELP_MID_COUNT = 38;
  const kelpGeo = buildKelpGeometry();
  const kelpMidUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 1 },
    uFogColor: { value: new THREE.Color('#4FA9CF') },
    uBaseColor: { value: new THREE.Color('#094246') },
    uTipColor: { value: new THREE.Color('#40C495') },
  };
  const kelpMidMat = new THREE.ShaderMaterial({
    uniforms: kelpMidUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vFogDepth;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float instSeed = instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.31;
        p.x += sin(uTime * 1.35 + instSeed + h * 4.5) * 0.28 * h * h;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uFogColor;
      uniform vec3 uBaseColor;
      uniform vec3 uTipColor;
      varying vec2 vUv;
      varying float vFogDepth;
      void main() {
        if (uOpacity <= 0.01) discard;
        float h = clamp(vUv.y, 0.0, 1.0);
        vec3 col = mix(uBaseColor, uTipColor, pow(h, 0.85));
        float rim = smoothstep(0.45, 1.0, vUv.x);
        col += vec3(0.08, 0.24, 0.18) * rim * h;
        float fogF = clamp((vFogDepth - 18.0) / 52.0, 0.0, 0.68);
        col = mix(col, uFogColor, fogF);
        float tipFade = smoothstep(1.0, 0.88, h);
        gl_FragColor = vec4(col, uOpacity * 0.84 * tipFade);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const kelpMidInst = new THREE.InstancedMesh(kelpGeo, kelpMidMat, KELP_MID_COUNT);
  kelpMidInst.frustumCulled = false;
  kelpMidInst.renderOrder = -4;
  kelpMidInst.name = 'SA_SunlitKelpMid';
  group.add(kelpMidInst);

  // Soft foreground-edge kelp framing (strictly left & right edges, rooted off-bottom)
  const KELP_FG_COUNT = 8;
  const kelpFgUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 1 },
    uColor: { value: new THREE.Color('#052836') },
  };
  const kelpFgMat = new THREE.ShaderMaterial({
    uniforms: kelpFgUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float instSeed = instanceMatrix[3][0] * 0.23;
        p.x += sin(uTime * 1.15 + instSeed + h * 3.8) * 0.24 * h * h;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.01) discard;
        float a = smoothstep(1.0, 0.80, vUv.y) * 0.36 * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const kelpFgInst = new THREE.InstancedMesh(kelpGeo, kelpFgMat, KELP_FG_COUNT);
  kelpFgInst.frustumCulled = false;
  kelpFgInst.renderOrder = 3;
  kelpFgInst.name = 'SA_SunlitKelpForeground';
  group.add(kelpFgInst);

  // Continuous coastal pier pilings running from y = +2.4 straight down to y = -74 (zero detached props)
  const PIER_COUNT = 10;
  const pierGeo = new THREE.BoxGeometry(1.0, 1.0, 1.0);
  const pierMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#164A62'),
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    fog: true,
  });
  const pierInst = new THREE.InstancedMesh(pierGeo, pierMat, PIER_COUNT);
  pierInst.frustumCulled = false;
  pierInst.renderOrder = -5;
  pierInst.name = 'SA_CoastalPierPilings';
  group.add(pierInst);

  // Full-width distant painterly reef silhouette anchored off the bottom edge
  const reefGeo = new THREE.PlaneGeometry(1.0, 1.0, 36, 1);
  const rPos = reefGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    if (y > 0) {
      const h = 0.24 + 0.16 * Math.sin(x * 18.0) + 0.09 * Math.cos(x * 34.0 + 1.1) + 0.05 * Math.sin(x * 55.0);
      rPos.setY(i, h);
    } else {
      rPos.setY(i, -0.5);
    }
  }
  rPos.needsUpdate = true;
  const reefUniforms = {
    uOpacity: { value: 0.35 },
    uColor: { value: new THREE.Color('#125D82') },
    uFogColor: { value: new THREE.Color('#2FB6DC') },
  };
  const reefMat = new THREE.ShaderMaterial({
    uniforms: reefUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.01) discard;
        vec3 col = mix(uColor, uFogColor, smoothstep(0.55, 1.0, vUv.y) * 0.45);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const reefMesh = new THREE.Mesh(reefGeo, reefMat);
  reefMesh.frustumCulled = false;
  reefMesh.renderOrder = -6;
  reefMesh.name = 'SA_SunlitReefRidge';
  group.add(reefMesh);

  // Main menu distant patrolling shark silhouette (titleMode only, upper background clear of PLAY)
  const menuSharkGeo = buildSharkSilhouetteGeometry();
  const menuSharkMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#0E4E70'),
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  const menuSharkMesh = new THREE.Mesh(menuSharkGeo, menuSharkMat);
  menuSharkMesh.frustumCulled = false;
  menuSharkMesh.visible = false;
  menuSharkMesh.renderOrder = -3;
  menuSharkMesh.name = 'SA_MenuPatrolShark';
  group.add(menuSharkMesh);

  // =========================================================================
  // 2. TWILIGHT WATERS — Rooted Underwater Volcanic Cones with Glowing
  //    Molten Lava Fissures + Rising Volcanic Ember/Ash Plumes
  // =========================================================================
  const VOLCANO_COUNT = 12;
  const volcanoGeo = buildVolcanoGeometry();
  const volcanoUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uFogColor: { value: new THREE.Color('#18558A') },
  };
  const volcanoMat = new THREE.ShaderMaterial({
    uniforms: volcanoUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying float vSeed;
      varying float vFogDepth;
      void main() {
        vUv = uv;
        vSeed = instanceMatrix[3][0] * 0.13 + instanceMatrix[3][2] * 0.21;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying float vSeed;
      varying float vFogDepth;
      void main() {
        if (uOpacity <= 0.01) discard;
        vec3 rockDark = vec3(0.03, 0.065, 0.13);
        vec3 rockMid  = vec3(0.075, 0.145, 0.25);
        vec3 col = mix(rockDark, rockMid, smoothstep(0.10, 0.92, vUv.y));

        float crater = exp(-pow((vUv.x - 0.5) / 0.15, 2.0)) * smoothstep(0.68, 0.97, vUv.y);
        float vein1 = abs((vUv.x - 0.5) - sin(vUv.y * 9.5 + vSeed) * 0.12);
        float vein2 = abs((vUv.x - 0.5) + cos(vUv.y * 7.5 - vSeed * 1.3) * 0.17);
        float fissure = (smoothstep(0.025, 0.004, vein1) + smoothstep(0.020, 0.004, vein2) * 0.72) * smoothstep(0.18, 0.86, vUv.y);
        float pulse = 0.78 + 0.22 * sin(uTime * 2.1 + vSeed * 2.0 + vUv.y * 5.0);
        float lava = clamp((crater * 1.25 + fissure * 0.92) * pulse, 0.0, 1.0);

        vec3 lavaDeep = vec3(0.95, 0.24, 0.04);
        vec3 lavaHot  = vec3(1.00, 0.78, 0.26);
        vec3 lavaCol = mix(lavaDeep, lavaHot, smoothstep(0.35, 0.95, lava));
        col = mix(col, lavaCol, lava);

        float fogF = clamp((vFogDepth - 22.0) / 56.0, 0.0, 0.58);
        col = mix(col, uFogColor, fogF * (1.0 - lava * 0.65));

        gl_FragColor = vec4(col, uOpacity * 0.95);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const volcanoInst = new THREE.InstancedMesh(volcanoGeo, volcanoMat, VOLCANO_COUNT);
  volcanoInst.frustumCulled = false;
  volcanoInst.renderOrder = -4;
  volcanoInst.visible = false;
  volcanoInst.name = 'SA_TwilightVolcanoes';
  group.add(volcanoInst);

  // Rising volcanic lava embers & heat ash plumes (distributed vertically across volcanic zone)
  const EMBER_COUNT = 84;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberSeed = new Float32Array(EMBER_COUNT);
  const emberPhaseY = new Float32Array(EMBER_COUNT);
  for (let i = 0; i < EMBER_COUNT; i++) {
    emberPos[i * 3 + 0] = (((i * 7.13) % 1) - 0.5) * 90;
    emberPhaseY[i] = (i * 0.371) % 1.0;
    emberPos[i * 3 + 1] = 0;
    emberPos[i * 3 + 2] = -16 - ((i * 2.17) % 16);
    emberSeed[i] = (i * 1.618) % 6.283;
  }
  const emberGeo = new THREE.BufferGeometry();
  const emberAttr = new THREE.BufferAttribute(emberPos, 3);
  emberAttr.setUsage(THREE.DynamicDrawUsage);
  emberGeo.setAttribute('position', emberAttr);
  const emberUniforms = {
    uOpacity: { value: 0 },
    uTime: { value: 0 },
  };
  const emberMat = new THREE.ShaderMaterial({
    uniforms: emberUniforms,
    vertexShader: `
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(160.0 / max(4.0, -mv.z), 2.5, 9.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      void main() {
        if (uOpacity <= 0.01) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float r = length(uv) * 2.0;
        if (r > 1.0) discard;
        float glow = exp(-r * r * 3.4);
        vec3 col = mix(vec3(1.0, 0.34, 0.06), vec3(1.0, 0.84, 0.36), glow);
        gl_FragColor = vec4(col, glow * uOpacity * 0.78);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  emberPoints.visible = false;
  emberPoints.renderOrder = -2;
  emberPoints.name = 'SA_VolcanicEmbers';
  group.add(emberPoints);

  // =========================================================================
  // 3. THE ABYSS — Endless Pitch-Dark Void with Strange Glowing Abyssal
  //    Objects (Smooth Organic Glowing Spires, Bioluminescent Orbs & Plumes)
  // =========================================================================
  const MONOLITH_COUNT = 12;
  const monolithGeo = buildMonolithGeometry();
  const monolithUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const monolithMat = new THREE.ShaderMaterial({
    uniforms: monolithUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = instanceMatrix[3][0] * 0.19 + instanceMatrix[3][1] * 0.11;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        if (uOpacity <= 0.01) discard;
        float vFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float hFade = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
        vec3 stone = vec3(0.025, 0.055, 0.13);
        float spine = exp(-pow((vUv.x - 0.5) / 0.11, 2.0));
        float waveNode = pow(sin(vUv.y * 15.0 + vSeed) * 0.5 + 0.5, 4.0) * exp(-pow((vUv.x - 0.5) / 0.24, 2.0));
        float pulse = 0.65 + 0.35 * sin(uTime * 1.6 + vSeed * 2.5 + vUv.y * 3.5);
        vec3 glowA = vec3(0.14, 0.90, 1.00);
        vec3 glowB = vec3(0.56, 0.34, 1.00);
        vec3 glowCol = mix(glowA, glowB, sin(vSeed + vUv.y * 3.2) * 0.5 + 0.5);
        float gMask = clamp((spine * 0.55 + waveNode * 0.85) * pulse, 0.0, 1.0);
        vec3 col = mix(stone, glowCol, gMask * 0.9);
        float alpha = (0.48 + gMask * 0.42) * vFade * hFade * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const monolithInst = new THREE.InstancedMesh(monolithGeo, monolithMat, MONOLITH_COUNT);
  monolithInst.frustumCulled = false;
  monolithInst.visible = false;
  monolithInst.renderOrder = -4;
  monolithInst.name = 'SA_AbyssMonoliths';
  group.add(monolithInst);

  // Strange glowing abyssal orbs / deep-sea luminous structures
  const ORB_COUNT = 22;
  const orbGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
  const orbUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const orbMat = new THREE.ShaderMaterial({
    uniforms: orbUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = instanceMatrix[3][0] * 0.27 + instanceMatrix[3][2] * 0.37;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        if (uOpacity <= 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float pulse = 0.72 + 0.28 * sin(uTime * 2.2 + vSeed * 3.0);
        float core = exp(-r * r * 10.0);
        float ring = exp(-pow((r - 0.56) / 0.08, 2.0)) * 0.62;
        float halo = exp(-r * r * 2.4) * 0.36;
        vec3 colA = vec3(0.20, 0.96, 0.92);
        vec3 colB = vec3(0.68, 0.36, 1.00);
        vec3 col = mix(colA, colB, fract(abs(vSeed) * 0.73));
        col = mix(col, vec3(0.92, 1.0, 1.0), core * 0.75);
        float a = clamp((core + ring + halo) * pulse, 0.0, 1.0) * uOpacity * 0.85;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const orbInst = new THREE.InstancedMesh(orbGeo, orbMat, ORB_COUNT);
  orbInst.frustumCulled = false;
  orbInst.visible = false;
  orbInst.renderOrder = -2;
  orbInst.name = 'SA_AbyssGlowingOrbs';
  group.add(orbInst);

  // Subtle vertical thermal/abyssal updraft plume streams (aligned with 44 m lanes)
  const UPDRAFT_COUNT = 6;
  const updraftGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
  const updraftUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const updraftMat = new THREE.ShaderMaterial({
    uniforms: updraftUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.01) discard;
        float h = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float ribbon = pow(sin(vUv.x * 3.14159265), 2.5);
        float filaments = 0.45 + 0.55 * sin(vUv.x * 22.0 + sin(vUv.y * 8.0 - uTime * 3.4) * 1.4);
        float rise = 0.65 + 0.35 * sin(vUv.y * 14.0 - uTime * 4.8);
        float a = h * ribbon * filaments * rise * uOpacity * 0.20;
        if (a < 0.008) discard;
        gl_FragColor = vec4(vec3(0.22, 0.88, 0.96), a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const updraftInst = new THREE.InstancedMesh(updraftGeo, updraftMat, UPDRAFT_COUNT);
  updraftInst.frustumCulled = false;
  updraftInst.visible = false;
  updraftInst.renderOrder = -3;
  updraftInst.name = 'SA_AbyssUpdrafts';
  group.add(updraftInst);

  let elapsed = 0;

  function halfHAtZ(camZ, z) {
    return Math.max(4.0, (camZ - z) * TAN_HALF_FOV);
  }

  function update(dt, ctx) {
    elapsed += dt;
    const { camX, camY, verticalSpanM, blend, fogColor, titleMode } = ctx;
    const vSpan = Math.max(10, verticalSpanM || 16);
    const camZ = Math.max(8, ctx.camZ || (vSpan * 0.5) / TAN_HALF_FOV);
    const hSpan = vSpan * 2.25;

    // ---------------------------------------------------------------------
    // 1. SUNLIT SHALLOWS (Rooted Kelp + Pier Pilings + Full-Width Reef)
    // ---------------------------------------------------------------------
    const l1Vis = titleMode ? 1.0 : blend.l1;
    kelpMidUniforms.uTime.value = elapsed;
    kelpMidUniforms.uOpacity.value = l1Vis;
    kelpMidUniforms.uFogColor.value.copy(fogColor);
    kelpMidInst.visible = l1Vis > 0.01;

    if (kelpMidInst.visible) {
      const zRef = -22.0;
      const halfHRef = halfHAtZ(camZ, zRef);
      const halfWRef = halfHRef * 2.45;
      const spacing = Math.max(2.8, (halfWRef * 2.4) / KELP_MID_COUNT);
      const baseIndex = Math.floor((camX * 0.50) / spacing) - Math.floor(KELP_MID_COUNT / 2);
      for (let i = 0; i < KELP_MID_COUNT; i++) {
        const idx = baseIndex + i;
        const hash = Math.abs(Math.sin(idx * 12.9898) * 43758.5453) % 1;
        const hash2 = Math.abs(Math.sin(idx * 78.233 + 1.7) * 23421.631) % 1;
        const worldX = idx * spacing + (hash - 0.5) * spacing * 0.55;
        const parallaxX = camX + (worldX - camX * 0.50);
        const z = -14.0 - hash2 * 16.0;
        const hh = halfHAtZ(camZ, z);
        // Rooted strictly BELOW the bottom of the camera frustum at depth z (zero floating!)
        const anchorY = camY - hh * 1.12;
        const height = hh * (0.95 + hash * 0.72);
        const width = Math.max(1.2, hh * (0.14 + hash2 * 0.08));
        _pos.set(parallaxX, anchorY, z);
        _euler.set(0, 0, (hash - 0.5) * 0.14);
        _quat.setFromEuler(_euler);
        _scl.set(width, height, 1);
        _mat4.compose(_pos, _quat, _scl);
        kelpMidInst.setMatrixAt(i, _mat4);
      }
      kelpMidInst.instanceMatrix.needsUpdate = true;
    }

    kelpFgUniforms.uTime.value = elapsed;
    kelpFgUniforms.uOpacity.value = l1Vis;
    kelpFgInst.visible = l1Vis > 0.02;
    if (kelpFgInst.visible) {
      for (let i = 0; i < KELP_FG_COUNT; i++) {
        const side = (i % 2 === 0) ? -1 : 1;
        const rank = Math.floor(i / 2);
        const z = 3.2 + (rank % 2) * 1.1;
        const hh = halfHAtZ(camZ, z);
        const hw = hh * 2.15;
        const edgeOff = hw * (0.82 + rank * 0.07);
        const drift = Math.sin(camX * 0.05 + i * 1.9) * hh * 0.06;
        _pos.set(camX + side * edgeOff + drift, camY - hh * 1.12, z);
        _euler.set(0, 0, -side * (0.10 + rank * 0.04));
        _quat.setFromEuler(_euler);
        _scl.set(hh * 0.22, hh * (0.82 + (rank % 3) * 0.18), 1);
        _mat4.compose(_pos, _quat, _scl);
        kelpFgInst.setMatrixAt(i, _mat4);
      }
      kelpFgInst.instanceMatrix.needsUpdate = true;
    }

    // Continuous coastal pier pilings running from y = +2.4 straight down to y = -74
    const showPiers = l1Vis > 0.02 && camY > -65;
    pierInst.visible = showPiers;
    if (showPiers) {
      pierMat.opacity = 0.34 * l1Vis;
      const pierPeriod = 46;
      const firstPier = Math.floor(camX / pierPeriod) - 2;
      let pIdx = 0;
      for (let p = 0; p < 5 && pIdx < PIER_COUNT - 1; p++) {
        const baseX = (firstPier + p) * pierPeriod + 23;
        for (const dx of [-2.4, 2.4]) {
          _pos.set(baseX + dx, -35.8, -16.5);
          _quat.identity();
          _scl.set(1.0, 76.4, 1.0);
          _mat4.compose(_pos, _quat, _scl);
          pierInst.setMatrixAt(pIdx++, _mat4);
        }
      }
      pierInst.instanceMatrix.needsUpdate = true;
    }

    reefMesh.visible = l1Vis > 0.02;
    if (reefMesh.visible) {
      const zReef = -34;
      const hhR = halfHAtZ(camZ, zReef);
      reefUniforms.uOpacity.value = 0.34 * l1Vis;
      reefUniforms.uFogColor.value.copy(fogColor);
      // Full-width & rooted below bottom frustum edge
      reefMesh.position.set(camX, camY - hhR * 0.62, zReef);
      reefMesh.scale.set(hhR * 6.2, hhR * 1.35, 1);
    }

    menuSharkMesh.visible = Boolean(titleMode);
    if (titleMode) {
      const cycle = ((elapsed * 0.14) % 1.0);
      const zS = -18;
      const hhS = halfHAtZ(camZ, zS);
      const sx = camX - hhS * 2.2 + cycle * hhS * 4.4;
      const sy = camY + hhS * 0.42 + Math.sin(elapsed * 0.9) * 0.45;
      menuSharkMesh.position.set(sx, sy, zS);
      menuSharkMesh.scale.set(3.4, 3.4, 1);
      menuSharkMesh.rotation.z = Math.cos(elapsed * 0.9) * 0.06;
    }

    // ---------------------------------------------------------------------
    // 2. TWILIGHT WATERS (Rooted Underwater Volcanoes + Glowing Lava)
    // ---------------------------------------------------------------------
    const l2Vis = titleMode ? 0 : blend.l2;
    volcanoUniforms.uTime.value = elapsed;
    volcanoUniforms.uOpacity.value = l2Vis;
    volcanoUniforms.uFogColor.value.copy(fogColor);
    volcanoInst.visible = l2Vis > 0.01;

    if (volcanoInst.visible) {
      const zRefV = -30.0;
      const hhRefV = halfHAtZ(camZ, zRefV);
      const vSpacing = Math.max(16, (hhRefV * 5.2) / VOLCANO_COUNT);
      const vBase = Math.floor((camX * 0.34) / vSpacing) - Math.floor(VOLCANO_COUNT / 2);
      for (let i = 0; i < VOLCANO_COUNT; i++) {
        const idx = vBase + i;
        const h1 = Math.abs(Math.sin(idx * 19.31) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(idx * 47.77 + 2.1) * 19283.17) % 1;
        const worldX = idx * vSpacing + (h1 - 0.5) * vSpacing * 0.42;
        const px = camX + (worldX - camX * 0.34);
        const z = -22.0 - h2 * 18.0;
        const hh = halfHAtZ(camZ, z);
        // Rooted strictly BELOW the bottom of the camera frustum at depth z (zero floating!)
        const vAnchorY = camY - hh * 1.10;
        const coneH = hh * (1.05 + h1 * 0.65);
        const coneW = coneH * (0.82 + h2 * 0.42);
        _pos.set(px, vAnchorY, z);
        _quat.identity();
        _scl.set(coneW, coneH, 1);
        _mat4.compose(_pos, _quat, _scl);
        volcanoInst.setMatrixAt(i, _mat4);
      }
      volcanoInst.instanceMatrix.needsUpdate = true;
    }

    emberUniforms.uOpacity.value = l2Vis;
    emberUniforms.uTime.value = elapsed;
    emberPoints.visible = l2Vis > 0.02;
    if (emberPoints.visible) {
      const hhE = halfHAtZ(camZ, -22);
      const hwE = hhE * 2.4;
      for (let i = 0; i < EMBER_COUNT; i++) {
        emberPhaseY[i] = (emberPhaseY[i] + dt * (0.08 + (i % 5) * 0.025)) % 1.0;
        const o = i * 3;
        emberPos[o + 0] = camX + ((((i * 7.13) % 1) - 0.5) * 2.0) * hwE + Math.sin(elapsed * 1.3 + emberSeed[i]) * 2.2;
        emberPos[o + 1] = camY - hhE + emberPhaseY[i] * hhE * 2.0;
      }
      emberAttr.needsUpdate = true;
    }

    // ---------------------------------------------------------------------
    // 3. THE ABYSS (Endless Dark Void + Strange Glowing Objects + Updrafts)
    // ---------------------------------------------------------------------
    const l3Vis = titleMode ? 0 : blend.l3;
    monolithUniforms.uTime.value = elapsed;
    monolithUniforms.uOpacity.value = l3Vis;
    monolithInst.visible = l3Vis > 0.01;
    if (monolithInst.visible) {
      const hhM = halfHAtZ(camZ, -32);
      const mSpacing = Math.max(12, (hhM * 5.0) / MONOLITH_COUNT);
      const mBase = Math.floor((camX * 0.30) / mSpacing) - Math.floor(MONOLITH_COUNT / 2);
      for (let i = 0; i < MONOLITH_COUNT; i++) {
        const idx = mBase + i;
        const h1 = Math.abs(Math.sin(idx * 31.17) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(idx * 63.41 + 0.9) * 19283.17) % 1;
        const worldX = idx * mSpacing + (h1 - 0.5) * mSpacing * 0.4;
        const px = camX + (worldX - camX * 0.30);
        const z = -26.0 - h1 * 18.0;
        const hh = halfHAtZ(camZ, z);
        const py = camY + (h2 - 0.5) * hh * 1.1 - hh * 0.5;
        const mh = hh * (1.0 + h2 * 0.7);
        const mw = hh * (0.16 + h1 * 0.14);
        _pos.set(px, py, z);
        _euler.set(0, 0, (h1 - 0.5) * 0.18);
        _quat.setFromEuler(_euler);
        _scl.set(mw, mh, 1);
        _mat4.compose(_pos, _quat, _scl);
        monolithInst.setMatrixAt(i, _mat4);
      }
      monolithInst.instanceMatrix.needsUpdate = true;
    }

    orbUniforms.uTime.value = elapsed;
    orbUniforms.uOpacity.value = l3Vis;
    orbInst.visible = l3Vis > 0.01;
    if (orbInst.visible) {
      const hhO = halfHAtZ(camZ, -22);
      const oSpacing = Math.max(7, (hhO * 4.8) / ORB_COUNT);
      const oBase = Math.floor((camX * 0.44) / oSpacing) - Math.floor(ORB_COUNT / 2);
      for (let i = 0; i < ORB_COUNT; i++) {
        const idx = oBase + i;
        const h1 = Math.abs(Math.sin(idx * 41.7) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(idx * 91.3 + 2.4) * 19283.17) % 1;
        const worldX = idx * oSpacing + (h1 - 0.5) * oSpacing * 0.5;
        const px = camX + (worldX - camX * 0.44) + Math.sin(elapsed * 0.7 + idx) * 0.8;
        const z = -14.0 - h1 * 18.0;
        const hh = halfHAtZ(camZ, z);
        const py = camY + (h2 - 0.5) * hh * 1.55 + Math.cos(elapsed * 0.9 + idx * 1.3) * 0.9;
        const sz = hh * (0.14 + h2 * 0.22);
        _pos.set(px, py, z);
        _quat.identity();
        _scl.set(sz, sz, 1);
        _mat4.compose(_pos, _quat, _scl);
        orbInst.setMatrixAt(i, _mat4);
      }
      orbInst.instanceMatrix.needsUpdate = true;
    }

    updraftUniforms.uTime.value = elapsed;
    updraftUniforms.uOpacity.value = l3Vis;
    updraftInst.visible = l3Vis > 0.02;
    if (updraftInst.visible) {
      const zU = -12.0;
      const hhU = halfHAtZ(camZ, zU);
      const period = 44;
      const firstPlume = Math.floor(camX / period) - 2;
      for (let i = 0; i < UPDRAFT_COUNT; i++) {
        const plumeX = (firstPlume + i) * period + 22;
        _pos.set(plumeX, camY, zU);
        _quat.identity();
        _scl.set(7.5, hhU * 2.2, 1);
        _mat4.compose(_pos, _quat, _scl);
        updraftInst.setMatrixAt(i, _mat4);
      }
      updraftInst.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    kelpGeo.dispose(); kelpMidMat.dispose(); kelpFgMat.dispose();
    pierGeo.dispose(); pierMat.dispose();
    reefGeo.dispose(); reefMat.dispose();
    menuSharkGeo.dispose(); menuSharkMat.dispose();
    volcanoGeo.dispose(); volcanoMat.dispose();
    emberGeo.dispose(); emberMat.dispose();
    monolithGeo.dispose(); monolithMat.dispose();
    orbGeo.dispose(); orbMat.dispose();
    updraftGeo.dispose(); updraftMat.dispose();
    root.remove(group);
  }

  return { update, dispose };
}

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
  g.userData.kelpVerts = pos;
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
    uKelpMaxY: { value: -0.6 },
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
      varying float vWorldY;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float instSeed = instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.31;
        p.x += sin(uTime * 1.35 + instSeed + h * 4.5) * 0.28 * h * h;
        vWorldY = (modelMatrix * instanceMatrix * vec4(p, 1.0)).y;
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
      varying float vWorldY;
      uniform float uKelpMaxY;
      void main() {
        if (uOpacity <= 0.01) discard;
        if (vWorldY > uKelpMaxY) discard;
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
    uKelpMaxY: { value: -0.6 },
    uOpacity: { value: 1 },
    uColor: { value: new THREE.Color('#052836') },
  };
  const kelpFgMat = new THREE.ShaderMaterial({
    uniforms: kelpFgUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWorldY;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float instSeed = instanceMatrix[3][0] * 0.23;
        p.x += sin(uTime * 1.15 + instSeed + h * 3.8) * 0.24 * h * h;
        vWorldY = (modelMatrix * instanceMatrix * vec4(p, 1.0)).y;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vWorldY;
      uniform float uKelpMaxY;
      void main() {
        if (uOpacity <= 0.01) discard;
        if (vWorldY > uKelpMaxY) discard;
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

  // =========================================================================
  // 4. DEEP ABYSS EASTER EGG (t3467u) — Bioluminescent Underwater Mothership
  //    & Floating Glowing Aliens (smoothly fades in at depthRaw 4.2 -> 5.0,
  //    ~252m..300m deep, completely invisible in Shallows/Twilight/upper Abyss)
  // =========================================================================
  const abyssShipGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
  const abyssShipUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const abyssShipMat = new THREE.ShaderMaterial({
    uniforms: abyssShipUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.005) discard;
        // Centered coordinates: x in [-1, 1], y in [-1, 1]
        vec2 p = (vUv - 0.5) * 2.0;
        float ax = abs(p.x);

        // Sweeping organic-crystalline underwater mothership silhouette (The Abyss aesthetic)
        // 1. Main broad sweeping wing-hull
        float wingArch = -0.14 * ax * ax + 0.06 * sin(ax * 4.5);
        float hullTop = (0.34 - 0.28 * pow(ax, 1.35)) + wingArch;
        float hullBot = (-0.22 + 0.16 * pow(ax, 1.6)) + wingArch;
        float inHullX = smoothstep(0.92, 0.78, ax);
        float hullMask = smoothstep(hullBot - 0.04, hullBot + 0.03, p.y)
                       * smoothstep(hullTop + 0.04, hullTop - 0.03, p.y)
                       * inHullX;

        // 2. Upper translucent cathedral spire / dome
        float domeH = 0.54 * exp(-pow(ax / 0.30, 2.0));
        float domeMask = smoothstep(0.0, 0.06, p.y)
                       * smoothstep(domeH + 0.03, domeH - 0.03, p.y)
                       * smoothstep(0.36, 0.22, ax);

        // 3. Lower crystalline keel / light-bell
        float keelD = -0.44 * exp(-pow(ax / 0.26, 2.0));
        float keelMask = smoothstep(0.04, -0.04, p.y)
                       * smoothstep(keelD - 0.04, keelD + 0.03, p.y)
                       * smoothstep(0.32, 0.18, ax);

        // 4. Swept translucent outer manta wingtips
        float finY = -0.06 - 0.10 * ax + 0.03 * sin(uTime * 1.1 + ax * 5.0);
        float finThick = 0.065 * (1.0 - smoothstep(0.45, 0.96, ax));
        float finMask = smoothstep(finThick + 0.03, finThick - 0.01, abs(p.y - finY))
                      * smoothstep(0.35, 0.55, ax)
                      * smoothstep(0.98, 0.84, ax);

        float body = clamp(max(max(hullMask, domeMask), max(keelMask, finMask * 0.85)), 0.0, 1.0);

        // Internal luminous curved ribs
        float ribs = pow(sin(ax * 26.0 - abs(p.y) * 9.0 + uTime * 0.7) * 0.5 + 0.5, 4.0) * body;
        float rimGlow = body * (1.0 - smoothstep(0.0, 0.18, min(abs(p.y - hullTop), abs(p.y - hullBot)))) * 0.85;

        // Pulsing bioluminescent window galleries along central deck & spire
        float deckBand = exp(-pow((p.y - (wingArch + 0.02)) / 0.042, 2.0)) * smoothstep(0.76, 0.58, ax);
        float winDots = smoothstep(0.35, 0.85, sin(p.x * 46.0 + uTime * 0.9) * 0.5 + 0.5);
        float windows = deckBand * winDots;

        float spireBand = exp(-pow((p.y - 0.24) / 0.032, 2.0)) * smoothstep(0.24, 0.14, ax);
        float spireWins = spireBand * smoothstep(0.3, 0.85, sin(p.x * 38.0 - uTime * 1.2) * 0.5 + 0.5);

        // Central pulsing energy core
        float coreDist = length(vec2(p.x * 1.5, (p.y - 0.03) * 1.9));
        float corePulse = 0.78 + 0.22 * sin(uTime * 1.8);
        float coreGlow = exp(-coreDist * coreDist * 5.2) * corePulse;

        // Ethereal outer bioluminescent aura halo & downward light veil
        float auraDist = length(vec2(p.x * 0.95, p.y * 1.35));
        float aura = exp(-auraDist * auraDist * 2.4) * 0.42;
        float downVeil = exp(-pow(ax / 0.34, 2.0)) * smoothstep(0.0, -0.35, p.y) * smoothstep(-0.98, -0.45, p.y) * 0.24;

        // Palette: translucent deep-sea cyan, luminous magenta-violet, warm bioluminescent gold-white
        vec3 hullCol = mix(vec3(0.06, 0.42, 0.62), vec3(0.22, 0.82, 0.96), smoothstep(-0.25, 0.38, p.y));
        vec3 ribCol  = mix(vec3(0.20, 0.95, 1.00), vec3(0.76, 0.38, 1.00), smoothstep(0.15, 0.75, ax));
        vec3 winCol  = vec3(1.00, 0.88, 0.62);
        vec3 auraCol = mix(vec3(0.12, 0.78, 0.96), vec3(0.62, 0.30, 0.98), smoothstep(0.0, 0.8, ax));

        vec3 col = auraCol * (aura + downVeil);
        col = mix(col, hullCol, body * 0.78);
        col += ribCol * (ribs * 0.62 + rimGlow * 0.48);
        col += winCol * (windows * 1.05 + spireWins * 0.95);
        col += vec3(0.65, 0.96, 1.00) * coreGlow * 0.85;

        float alpha = clamp(body * 0.82 + aura * 0.85 + downVeil + coreGlow * 0.45 + (windows + spireWins) * 0.5, 0.0, 1.0) * uOpacity;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const abyssShipMesh = new THREE.Mesh(abyssShipGeo, abyssShipMat);
  abyssShipMesh.frustumCulled = false;
  abyssShipMesh.visible = false;
  abyssShipMesh.renderOrder = -3;
  abyssShipMesh.name = 'SA_AbyssEasterSpaceship';
  group.add(abyssShipMesh);

  // 10 Graceful Floating Glowing Aliens orbiting around the Abyss Spaceship
  const ALIEN_COUNT = 10;
  const abyssAlienGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
  const abyssAlienUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const abyssAlienMat = new THREE.ShaderMaterial({
    uniforms: abyssAlienUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][1] * 0.23;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vSeed;

      void main() {
        if (uOpacity <= 0.005) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float ax = abs(p.x);
        float sway = sin(uTime * 2.1 + vSeed * 4.0);

        // Luminous alien head (slender translucent oval at top)
        vec2 hp = vec2(p.x * 2.3, (p.y - 0.44) * 1.9);
        float head = exp(-dot(hp, hp) * 6.0);
        // Subtle bright alien eyes
        float eyes = exp(-dot(vec2((ax - 0.09) * 11.0, (p.y - 0.45) * 14.0), vec2((ax - 0.09) * 11.0, (p.y - 0.45) * 14.0)));

        // Slender glowing torso / core
        vec2 tp = vec2(p.x * 3.4, (p.y - 0.04) * 1.45);
        float torso = exp(-dot(tp, tp) * 4.2);

        // Graceful sweeping bioluminescent wing-arms (undulating gently)
        float wingCurve = 0.16 + 0.14 * sin(ax * 3.4 - sway * 0.55) - 0.22 * ax * ax;
        float wingThick = 0.14 * (1.0 - smoothstep(0.15, 0.88, ax));
        float wings = exp(-pow((p.y - wingCurve) / max(0.035, wingThick), 2.0))
                    * smoothstep(0.92, 0.12, ax) * 0.88;

        // Flowing translucent lower tendrils / tail
        float tailWiggle = sin(p.y * 9.0 - uTime * 3.2 + vSeed * 3.0) * 0.10 * max(0.0, -p.y);
        float t1 = exp(-pow((p.x - tailWiggle) / 0.09, 2.0));
        float t2 = exp(-pow((ax - 0.16 - tailWiggle * 0.5) / 0.06, 2.0)) * 0.65;
        float tendrils = (t1 + t2) * smoothstep(0.05, -0.18, p.y) * smoothstep(-0.96, -0.35, p.y);

        // Soft surrounding bioluminescent halo
        float halo = exp(-dot(p, p) * 2.2) * 0.30;

        float body = clamp(head * 1.15 + torso + wings * 0.85 + tendrils * 0.8, 0.0, 1.0);
        float pulse = 0.78 + 0.22 * sin(uTime * 2.4 + vSeed * 5.0);

        float huePick = fract(abs(vSeed) * 1.37);
        vec3 colCyan   = vec3(0.24, 0.96, 1.00);
        vec3 colViolet = vec3(0.78, 0.42, 1.00);
        vec3 colRose   = vec3(1.00, 0.58, 0.88);
        vec3 baseCol = huePick < 0.5 ? mix(colCyan, colViolet, huePick * 2.0) : mix(colViolet, colRose, (huePick - 0.5) * 2.0);

        vec3 col = baseCol * (body * 0.95 + halo) + vec3(0.95, 1.0, 1.0) * (head * 0.55 + torso * 0.35 + eyes * 0.8);
        float alpha = clamp((body * 0.92 + halo * 0.75) * pulse, 0.0, 1.0) * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const abyssAlienInst = new THREE.InstancedMesh(abyssAlienGeo, abyssAlienMat, ALIEN_COUNT);
  abyssAlienInst.frustumCulled = false;
  abyssAlienInst.visible = false;
  abyssAlienInst.renderOrder = -2;
  abyssAlienInst.name = 'SA_AbyssEasterAliens';
  group.add(abyssAlienInst);



  // t3487u: kelp must never poke above the water surface. Exact top of an instance:
  // local vertex -> non-uniform scale (width, height) -> rotation about Z -> + anchorY.
  const kelpVerts = kelpGeo.userData.kelpVerts;
  function kelpInstanceTop(anchorY, width, height, theta) {
    const c = Math.cos(theta), sn = Math.sin(theta);
    let top = -Infinity;
    for (let k = 0; k < kelpVerts.length; k += 3) {
      // Three.js Rz: y' = x*sin(theta) + y*cos(theta); sway shifts local x by up to 0.28.
      const sx = width * kelpVerts[k] * sn;
      const sw = width * 0.28 * Math.abs(sn);
      const y = height * kelpVerts[k + 1] * c + Math.abs(sx) + sw;
      if (y > top) top = y;
    }
    return anchorY + top;
  }
  // Largest height whose instance top stays <= maxY (bisection); 0 if even a flat instance would exceed it.
  function kelpHeightBelow(anchorY, width, height, theta, maxY) {
    if (kelpInstanceTop(anchorY, width, height, theta) <= maxY) return height;
    if (kelpInstanceTop(anchorY, width, 0, theta) > maxY) return 0;
    let lo = 0, hi = height;
    for (let it = 0; it < 18; it++) {
      const mid = (lo + hi) * 0.5;
      if (kelpInstanceTop(anchorY, width, mid, theta) <= maxY) lo = mid; else hi = mid;
    }
    return lo;
  }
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

    // Water surface is the plane y = 0; its vertex waves dip to -(0.025 + 0.020) * uScale.
    // Keep every kelp top below the deepest trough with comfortable clearance.
    const waterWaveScale = Math.max(1.0, vSpan / 12.0);
    const kelpMaxY = -(0.045 * waterWaveScale) - Math.max(0.6, vSpan * 0.03);
    kelpMidUniforms.uKelpMaxY.value = kelpMaxY;
    kelpFgUniforms.uKelpMaxY.value = kelpMaxY;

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
        const width = Math.max(1.2, hh * (0.14 + hash2 * 0.08));
        const tilt = (hash - 0.5) * 0.14;
        const height = kelpHeightBelow(anchorY, width, hh * (0.95 + hash * 0.72), tilt, kelpMaxY);
        _pos.set(parallaxX, anchorY, z);
        _euler.set(0, 0, tilt);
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
        const fgAnchorY = camY - hh * 1.12;
        const fgTilt = -side * (0.10 + rank * 0.04);
        const fgWidth = hh * 0.22;
        const fgHeight = kelpHeightBelow(fgAnchorY, fgWidth, hh * (0.82 + (rank % 3) * 0.18), fgTilt, kelpMaxY);
        _pos.set(camX + side * edgeOff + drift, fgAnchorY, z);
        _euler.set(0, 0, fgTilt);
        _quat.setFromEuler(_euler);
        _scl.set(fgWidth, fgHeight, 1);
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

    // ---------------------------------------------------------------------
    // 4. DEEP ABYSS EASTER EGG (t3467u): Bioluminescent Spaceship + Aliens
    //    Fades in smoothly only when really deep (depthRaw 4.2 -> 5.0, ~252m..300m)
    // ---------------------------------------------------------------------
    const depthRaw = Number.isFinite(ctx.depthRaw) ? ctx.depthRaw : Math.max(0, -camY / 60);
    const eT = Math.max(0, Math.min(1, (depthRaw - 4.2) / 0.8));
    const easterVis = titleMode ? 0 : (eT * eT * (3 - 2 * eT));

    abyssShipUniforms.uTime.value = elapsed;
    abyssShipUniforms.uOpacity.value = easterVis;
    abyssShipMesh.visible = easterVis > 0.01;

    abyssAlienUniforms.uTime.value = elapsed;
    abyssAlienUniforms.uOpacity.value = easterVis;
    abyssAlienInst.visible = easterVis > 0.01;

    if (easterVis > 0.01) {
      const zShip = -34.0;
      const hhShip = halfHAtZ(camZ, zShip);
      // Gentle slow horizontal parallax & majestic distant hover
      const shipOffsetX = Math.sin(camX * 0.008 + elapsed * 0.08) * hhShip * 0.45;
      const shipX = camX + shipOffsetX;
      const shipY = camY + hhShip * 0.14 + Math.sin(elapsed * 0.45) * hhShip * 0.06;
      const shipW = hhShip * 2.15;
      const shipH = hhShip * 1.18;
      abyssShipMesh.position.set(shipX, shipY, zShip);
      abyssShipMesh.scale.set(shipW, shipH, 1);

      // 10 floating glowing aliens orbiting gracefully around the spaceship
      for (let i = 0; i < ALIEN_COUNT; i++) {
        const ang = (i / ALIEN_COUNT) * Math.PI * 2 + elapsed * (0.16 + (i % 3) * 0.05) * (i % 2 === 0 ? 1 : -1);
        const orbitRx = shipW * (0.36 + (i % 4) * 0.10);
        const orbitRy = shipH * (0.34 + ((i + 1) % 3) * 0.14);
        const ax = shipX + Math.cos(ang) * orbitRx;
        const ay = shipY + Math.sin(ang) * orbitRy + Math.sin(elapsed * 1.1 + i * 1.7) * hhShip * 0.04;
        const az = -26.0 - (i % 4) * 1.8;
        const aSize = hhShip * (0.20 + (i % 3) * 0.055);
        _pos.set(ax, ay, az);
        _euler.set(0, 0, Math.sin(elapsed * 0.9 + i * 1.3) * 0.16);
        _quat.setFromEuler(_euler);
        _scl.set(aSize, aSize * 1.25, 1);
        _mat4.compose(_pos, _quat, _scl);
        abyssAlienInst.setMatrixAt(i, _mat4);
      }
      abyssAlienInst.instanceMatrix.needsUpdate = true;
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
    abyssShipGeo.dispose(); abyssShipMat.dispose();
    abyssAlienGeo.dispose(); abyssAlienMat.dispose();
    root.remove(group);
  }

  return { update, dispose };
}

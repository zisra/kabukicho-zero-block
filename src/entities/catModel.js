// A cat built from scratch: an implicit-surface body polygonised with surface
// nets, auto skin weights, shell fur, glassy slit-pupil eyes and whiskers.
import * as THREE from 'three';
import { patch } from '../core/materials.js';
import { rand, mulberry32 } from '../core/utils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Rest-pose joints (metres, facing +z).
export const REST = {
  hips: [0, 0.232, -0.125], spine: [0, 0.236, -0.025], chest: [0, 0.232, 0.072], neck: [0, 0.254, 0.128],
  head: [0, 0.312, 0.19], nose: [0, 0.298, 0.252],
  t0: [0, 0.248, -0.172], t1: [0, 0.252, -0.228], t2: [0, 0.268, -0.282], t3: [0, 0.296, -0.328],
  t4: [0, 0.336, -0.36], t5: [0, 0.385, -0.374], t6: [0, 0.432, -0.366],
};
for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
  REST[`fs${k}`] = [s * 0.043, 0.212, 0.094];
  REST[`fe${k}`] = [s * 0.049, 0.132, 0.068];
  REST[`fw${k}`] = [s * 0.049, 0.043, 0.092];
  REST[`fp${k}`] = [s * 0.049, 0.014, 0.114];
  REST[`bh${k}`] = [s * 0.046, 0.215, -0.128];
  REST[`bk${k}`] = [s * 0.059, 0.138, -0.078];
  REST[`ba${k}`] = [s * 0.054, 0.07, -0.158];
  REST[`bp${k}`] = [s * 0.054, 0.014, -0.128];
}

export const BONES = [
  ['hips', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['head', 'nose'],
  ['t0', 't1'], ['t1', 't2'], ['t2', 't3'], ['t3', 't4'], ['t4', 't5'], ['t5', 't6'],
  ['fsL', 'feL'], ['feL', 'fwL'], ['fwL', 'fpL'], ['fsR', 'feR'], ['feR', 'fwR'], ['fwR', 'fpR'],
  ['bhL', 'bkL'], ['bkL', 'baL'], ['baL', 'bpL'], ['bhR', 'bkR'], ['bkR', 'baR'], ['baR', 'bpR'],
];
const HEAD_BONE = 4;

function primitives() {
  const P = [];
  const cone = (bone, a, b, r1, r2) => P.push({ bone, type: 0, a: V(...a), b: V(...b), r1, r2 });
  const ell = (bone, c, r) => P.push({ bone, type: 1, c: V(...c), r: V(...r) });
  ell(0, [0, 0.222, -0.122], [0.063, 0.068, 0.08]);
  cone(1, [0, 0.214, -0.085], [0, 0.214, 0.045], 0.062, 0.064);
  ell(2, [0, 0.218, 0.07], [0.06, 0.076, 0.07]);
  ell(2, [0, 0.212, 0.108], [0.046, 0.054, 0.04]);
  cone(3, [0, 0.232, 0.112], [0, 0.298, 0.178], 0.045, 0.036);
  ell(4, [0, 0.317, 0.199], [0.049, 0.044, 0.045]);
  ell(4, [0.024, 0.299, 0.215], [0.028, 0.023, 0.025]);
  ell(4, [-0.024, 0.299, 0.215], [0.028, 0.023, 0.025]);
  ell(4, [0.0085, 0.2955, 0.243], [0.0135, 0.0115, 0.013]);
  ell(4, [-0.0085, 0.2955, 0.243], [0.0135, 0.0115, 0.013]);
  ell(4, [0, 0.282, 0.234], [0.014, 0.01, 0.013]);
  cone(4, [0, 0.333, 0.222], [0, 0.308, 0.249], 0.017, 0.0085);
  const tail = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];
  for (let i = 0; i < 6; i++) cone(5 + i, REST[tail[i]], REST[tail[i + 1]], 0.0225 - i * 0.0016, 0.021 - i * 0.0016);
  cone(0, [0, 0.235, -0.15], REST.t0, 0.045, 0.024);
  for (const [k, f, b] of [['L', 11, 17], ['R', 14, 20]]) {
    cone(f, REST[`fs${k}`], REST[`fe${k}`], 0.031, 0.0205);
    cone(f + 1, REST[`fe${k}`], REST[`fw${k}`], 0.0195, 0.0135);
    cone(f + 2, REST[`fw${k}`], REST[`fp${k}`], 0.0138, 0.0145);
    ell(f + 2, [REST[`fp${k}`][0], 0.0135, 0.121], [0.0188, 0.0135, 0.025]);
    cone(b, REST[`bh${k}`], REST[`bk${k}`], 0.046, 0.025);
    cone(b + 1, REST[`bk${k}`], REST[`ba${k}`], 0.024, 0.0128);
    cone(b + 2, REST[`ba${k}`], REST[`bp${k}`], 0.013, 0.0138);
    ell(b + 2, [REST[`bp${k}`][0], 0.0135, -0.118], [0.0185, 0.0135, 0.026]);
  }
  for (const p of P) {
    const pad = 0.03;
    if (p.type === 0) {
      const r = Math.max(p.r1, p.r2) + pad;
      p.min = p.a.clone().min(p.b).subScalar(r);
      p.max = p.a.clone().max(p.b).addScalar(r);
      p.ba = p.b.clone().sub(p.a);
      p.l2 = p.ba.lengthSq();
    } else {
      p.min = p.c.clone().sub(p.r).subScalar(pad);
      p.max = p.c.clone().add(p.r).addScalar(pad);
    }
  }
  return P;
}

function dist(p, x, y, z) {
  if (p.type === 0) {
    const px = x - p.a.x, py = y - p.a.y, pz = z - p.a.z;
    let h = (px * p.ba.x + py * p.ba.y + pz * p.ba.z) / p.l2;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - p.ba.x * h, dy = py - p.ba.y * h, dz = pz - p.ba.z * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.r1 + (p.r2 - p.r1) * h);
  }
  const dx = x - p.c.x, dy = y - p.c.y, dz = z - p.c.z;
  const k0 = Math.hypot(dx / p.r.x, dy / p.r.y, dz / p.r.z);
  const k1 = Math.hypot(dx / (p.r.x * p.r.x), dy / (p.r.y * p.r.y), dz / (p.r.z * p.r.z));
  return k1 > 1e-8 ? (k0 * (k0 - 1)) / k1 : -Math.min(p.r.x, p.r.y, p.r.z);
}

function field(P, x, y, z) {
  let d = 1;
  for (const p of P) {
    if (x < p.min.x || x > p.max.x || y < p.min.y || y > p.max.y || z < p.min.z || z > p.max.z) continue;
    const e = dist(p, x, y, z);
    const k = p.bone === HEAD_BONE ? 0.009 : p.bone > 4 ? 0.01 : 0.022;
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
}

function surfaceNets(P, cell) {
  const min = V(-0.12, -0.012, -0.425);
  const max = V(0.12, 0.465, 0.285);
  const nx = Math.ceil((max.x - min.x) / cell) + 1;
  const ny = Math.ceil((max.y - min.y) / cell) + 1;
  const nz = Math.ceil((max.z - min.z) / cell) + 1;
  const F = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    F[i + nx * (j + ny * k)] = field(P, min.x + i * cell, min.y + j * cell, min.z + k * cell);
  }
  const at = (i, j, k) => F[i + nx * (j + ny * k)];
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      val[c] = at(i + corners[c][0], j + corners[c][1], k + corners[c][2]);
      if (val[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if (val[a] < 0 === val[b] < 0) continue;
      const t = val[a] / (val[a] - val[b]);
      sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
      sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
      sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
      n++;
    }
    vid[i + nx * (j + ny * k)] = pos.length / 3;
    pos.push(min.x + (i + sx / n) * cell, min.y + (j + sy / n) * cell, min.z + (k + sz / n) * cell);
  }
  const idx = [];
  const V_ = (i, j, k) => vid[i + nx * (j + ny * k)];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = at(i, j, k) < 0;
    if (s !== at(i + 1, j, k) < 0) quad(V_(i, j - 1, k - 1), V_(i, j, k - 1), V_(i, j, k), V_(i, j - 1, k), !s);
    if (s !== at(i, j + 1, k) < 0) quad(V_(i - 1, j, k - 1), V_(i - 1, j, k), V_(i, j, k), V_(i, j, k - 1), !s);
    if (s !== at(i, j, k + 1) < 0) quad(V_(i - 1, j - 1, k), V_(i, j - 1, k), V_(i, j, k), V_(i - 1, j, k), !s);
  }
  return { pos, idx };
}

/** Distance along -z from the front until the surface is hit. */
function frontZ(P, x, y) {
  for (let z = 0.285; z > 0.17; z -= 0.0005) if (field(P, x, y, z) < 0) return z;
  return 0.24;
}

const cache = new Map();

export function catGeometry(cellSize = 0.0052) {
  if (cache.has(cellSize)) return cache.get(cellSize);
  const P = primitives();
  const { pos, idx } = surfaceNets(P, cellSize);
  const count = pos.length / 3;
  const nrm = [], skinI = [], skinW = [], fur = [], part = [];
  const eyeY = 0.3215, eyeX = 0.0205;
  const eyeZ = frontZ(P, eyeX, eyeY);
  const noseZ = frontZ(P, 0, 0.303);
  const e = 0.003;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const n = V(field(P, x + e, y, z) - field(P, x - e, y, z), field(P, x, y + e, z) - field(P, x, y - e, z), field(P, x, y, z + e) - field(P, x, y, z - e)).normalize();
    nrm.push(n.x, n.y, n.z);
    const best = new Map();
    let dmin = 9;
    for (const p of P) {
      if (x < p.min.x - 0.02 || x > p.max.x + 0.02 || y < p.min.y - 0.02 || y > p.max.y + 0.02 || z < p.min.z - 0.02 || z > p.max.z + 0.02) continue;
      const d = dist(p, x, y, z);
      dmin = Math.min(dmin, d);
      if (!best.has(p.bone) || d < best.get(p.bone)) best.set(p.bone, d);
    }
    const w = [...best].map(([b, d]) => [b, Math.exp(-(d - dmin) / 0.0085)]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = w.reduce((a, b) => a + b[1], 0) || 1;
    for (let k = 0; k < 4; k++) {
      skinI.push(w[k] ? w[k][0] : 0);
      skinW.push(w[k] ? w[k][1] / sum : 0);
    }
    // fur length: short on face and paws, plush on ruff and tail
    let f = 1;
    if (z > 0.165 && y > 0.26) f = 0.55;
    if (z > 0.222 && y < 0.34) f = 0.28;
    if (y < 0.05) f = 0.3;
    else if (y < 0.13) f = 0.55;
    if (z < -0.19) f = 1.35;
    if (z > 0.08 && z < 0.16 && y < 0.27) f = 1.35;
    for (const s of [-1, 1]) f *= THREE.MathUtils.smoothstep(Math.hypot(x - s * eyeX, y - eyeY, z - eyeZ), 0.0095, 0.021);
    f *= 0.15 + 0.85 * THREE.MathUtils.smoothstep(Math.hypot(x, y - 0.303, z - noseZ), 0.006, 0.016);
    fur.push(f);
    part.push(0);
  }

  const addVert = (p, n, bone, f, kind) => {
    pos.push(p.x, p.y, p.z);
    nrm.push(n.x, n.y, n.z);
    skinI.push(bone, 0, 0, 0);
    skinW.push(1, 0, 0, 0);
    fur.push(f);
    part.push(kind);
    return pos.length / 3 - 1;
  };
  const addGeo = (g, kind, bone, f) => {
    const base = pos.length / 3;
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) addVert(V(p.getX(i), p.getY(i), p.getZ(i)), V(n.getX(i), n.getY(i), n.getZ(i)), bone, f, kind);
    for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
  };

  // ears: cupped triangles with thickness
  for (const s of [-1, 1]) {
    const base = V(s * 0.0305, 0.346, 0.196);
    const tip = V(s * 0.047, 0.398, 0.19);
    const across = V(0.9, -0.28 * s, -0.3 * s).normalize();
    const up = tip.clone().sub(base);
    const fwd = across.clone().cross(up).normalize();
    if (fwd.z < 0) fwd.negate();
    const NU = 12, NVs = 10;
    for (const face of [1, -1]) {
      const g = [];
      for (let j = 0; j <= NVs; j++) {
        const v = j / NVs;
        const half = 0.026 * Math.pow(1 - v, 0.8) + 0.0012;
        for (let i = 0; i <= NU; i++) {
          const u = (i / NU) * 2 - 1;
          const cup = (u * u - 0.55) * 0.012 * (1 - v * 0.6);
          const p = base.clone().addScaledVector(up, v).addScaledVector(across, u * half).addScaledVector(fwd, cup + (face > 0 ? 0 : -0.0045 * (1 - Math.abs(u)) - 0.001));
          const n = fwd.clone().multiplyScalar(face).addScaledVector(across, -u * 0.6 * face).normalize();
          const inner = face > 0 && Math.abs(u) < 0.68 && v < 0.82 ? 1 : 0;
          g.push(addVert(p, n, HEAD_BONE, inner ? 0.1 : 0.38, inner));
        }
      }
      for (let j = 0; j < NVs; j++) for (let i = 0; i < NU; i++) {
        const a = g[j * (NU + 1) + i], b = g[j * (NU + 1) + i + 1], c = g[(j + 1) * (NU + 1) + i + 1], d = g[(j + 1) * (NU + 1) + i];
        const flip = (face > 0) !== (across.clone().cross(up).dot(fwd) > 0);
        if (flip) idx.push(a, c, b, a, d, c);
        else idx.push(a, b, c, a, c, d);
      }
    }
  }
  const nose = new THREE.SphereGeometry(1, 16, 12);
  nose.scale(0.0074, 0.0048, 0.0045);
  nose.translate(0, 0.304, noseZ + 0.0006);
  addGeo(nose, 2, HEAD_BONE, 0);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinI, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinW, 4));
  g.setAttribute('aFur', new THREE.Float32BufferAttribute(fur, 1));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx);
  const out = { geometry: g, eye: V(eyeX, eyeY, eyeZ - 0.0062), noseZ };
  cache.set(cellSize, out);
  return out;
}

// ---------------------------------------------------------------------------
const COATS = {
  ginger: { type: 0, a: 0xc8742a, b: 0x7a350c, w: 0xe8dcc8, eye: 0xd89a18, len: 0.0115 },
  black: { type: 1, a: 0x0e0c0c, b: 0x070606, w: 0x161210, eye: 0xb8c420, len: 0.0108 },
  calico: { type: 2, a: 0xc66a20, b: 0x15100e, w: 0xe6e0d4, eye: 0x88a830, len: 0.0106 },
  tabby: { type: 0, a: 0x7c6a54, b: 0x1d1711, w: 0xbcb09c, eye: 0xa8b438, len: 0.0104 },
  tuxedo: { type: 3, a: 0x100e0f, b: 0x080707, w: 0xe4e2de, eye: 0xd0a820, len: 0.0132 },
};

const FUR_FRAG = /* glsl */ `
uniform vec3 uCoatA, uCoatB, uCoatW; uniform float uType, uSeed;
varying float vShell; varying float vFurAmt; varying float vPart; varying vec3 vRest;
float hh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x), mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x), mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y), f.z); }
vec3 coat(vec3 p){
  float warp = n3(p * 31.0 + uSeed) * 2.4 + n3(p * 83.0) * 0.9;
  float muzzle = 1.0 - smoothstep(0.022, 0.032, length((p - vec3(0.0, 0.284, 0.245)) * vec3(0.85, 1.15, 0.8)));
  float bib = (1.0 - smoothstep(0.044, 0.062, length((p - vec3(0.0, 0.2, 0.135)) * vec3(1.15, 0.75, 1.0))));
  float paws = 1.0 - smoothstep(0.04, 0.056, p.y + (n3(p * 90.0) - 0.5) * 0.02);
  float belly = (1.0 - smoothstep(0.158, 0.182, p.y + (warp - 1.6) * 0.008)) * smoothstep(0.108, 0.128, p.y) * step(-0.09, p.z) * step(p.z, 0.1) * (1.0 - smoothstep(0.018, 0.032, abs(p.x)));
  float white = max(max(muzzle, bib), max(belly, 0.0));
  vec3 c;
  if (uType < 0.5) {
    float s = sin(p.z * 175.0 + warp * 2.7 + abs(p.x) * 55.0);
    if (p.y < 0.15) s = sin(p.y * 230.0 + warp * 2.0);
    if (p.z < -0.17) s = sin((p.y - p.z) * 150.0 + warp);
    if (p.z > 0.16 && p.y > 0.325) s = sin(p.x * 330.0 + warp * 1.6);
    float spine = (1.0 - smoothstep(0.006, 0.026, abs(p.x))) * smoothstep(0.255, 0.29, p.y) * step(p.z, 0.12);
    float st = max(smoothstep(0.25, 0.85, s), spine * 0.9);
    c = mix(uCoatA, uCoatB, st);
    c = mix(c, uCoatW, max(white, paws * step(0.5, fract(uSeed * 3.7))));
  } else if (uType < 1.5) {
    c = mix(uCoatA, uCoatB, n3(p * 40.0));
    c = mix(c, uCoatW, n3(p * 210.0) * 0.4);
  } else if (uType < 2.5) {
    float a = n3(p * 13.0 + uSeed * 3.0) + n3(p * 38.0) * 0.28;
    float b = n3(p * 15.0 + 7.3 + uSeed) + n3(p * 41.0) * 0.28;
    c = uCoatW;
    c = mix(c, uCoatA * (0.85 + 0.3 * smoothstep(0.2, 0.8, sin(p.z * 190.0 + warp * 3.0))), smoothstep(0.69, 0.73, a));
    c = mix(c, uCoatB, smoothstep(0.73, 0.76, b));
    c = mix(c, uCoatW, max(white, paws));
  } else {
    float blaze = (1.0 - smoothstep(0.004, 0.012, abs(p.x))) * step(0.215, p.z) * (1.0 - smoothstep(0.34, 0.355, p.y));
    c = mix(uCoatA, uCoatW, clamp(max(max(muzzle, bib * 1.2), max(paws, blaze)), 0.0, 1.0));
  }
  return c;
}`;

function furMaterial(coat, seed) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, envMapIntensity: 0.25, side: THREE.DoubleSide });
  const c = (h) => ({ value: new THREE.Color(h) });
  patch(mat, {
    key: 'fur',
    wet: 0,
    grime: 0,
    ao: 0,
    wrap: 0.55,
    uniforms: { uCoatA: c(coat.a), uCoatB: c(coat.b), uCoatW: c(coat.w), uType: { value: coat.type }, uSeed: { value: seed }, uFurLen: { value: coat.len } },
    vertexHead: /* glsl */ `
      attribute float aShell; attribute float aFur; attribute float aPart; uniform float uFurLen;
      varying float vShell; varying float vFurAmt; varying float vPart; varying vec3 vRest;`,
    vertexBody: /* glsl */ `
      vShell = aShell; vFurAmt = aFur; vPart = aPart; vRest = position;
      {
        vec3 nn = normalize(objectNormal);
        float L = aShell * aFur * uFurLen * 0.74;
        // guard hairs lie back along the body and droop
        vec3 comb = vec3(0.0, -0.5, -0.86);
        comb -= nn * dot(comb, nn);
        transformed += nn * L * 0.82;
        transformed += comb * aShell * L * 1.25;
      }`,
    fragHead: FUR_FRAG,
    fragColor: /* glsl */ `
      {
        // locks of hair: cells stretched along the lie of the coat
        float clump = n3(vRest * vec3(330.0, 250.0, 120.0) + uSeed);
        vec3 q = vRest * vec3(1480.0, 1270.0, 1060.0);
        q.y += (clump - 0.5) * 2.2 + vRest.z * 260.0 * vShell * 0.02;
        q += vec3(0.0, 0.3, 0.42) * vShell * 6.0;
        vec3 cell = floor(q);
        float strand = hh(cell) * 0.72 + clump * 0.38;
        if (uAnime > 0.5 && vShell > 0.001) discard;
        if (vShell > 0.001) {
          float radius = length(fract(q) - 0.5);
          if (vShell * vFurAmt < 0.001 || strand < vShell * 0.9 || radius > 0.95 - vShell * 0.45) discard;
        }
        vec3 col = coat(vRest);
        if (vPart > 1.5) col = vec3(0.34, 0.12, 0.11);
        else if (vPart > 0.5) col = mix(vec3(0.42, 0.19, 0.17), col, smoothstep(0.02, 0.2, vShell));
        animeBase = col;
        float shade = 0.46 + 0.74 * vShell + (hh(cell + 11.0) - 0.5) * 0.42 + (clump - 0.5) * 0.55;
        if (vPart > 1.5) shade = 1.0;
        // toes: grooves at the front of each paw
        if (vRest.y < 0.032) {
          bool fore = vRest.z > 0.0;
          float dx = abs(abs(vRest.x) - (fore ? 0.049 : 0.054));
          float tip = fore ? smoothstep(0.127, 0.136, vRest.z) : smoothstep(-0.111, -0.102, vRest.z);
          float groove = 1.0 - smoothstep(0.0006, 0.0019, min(dx, abs(dx - 0.0078)));
          col *= 1.0 - groove * tip * 0.62;
        }
        // a street cat: dingy patches, grubby paws, shadowed underside
        float dingy = smoothstep(0.52, 0.8, n3(vRest * 34.0 + uSeed * 5.0));
        col *= mix(vec3(1.0), vec3(0.72, 0.66, 0.58), dingy * 0.55);
        col *= mix(vec3(0.62, 0.55, 0.47), vec3(1.0), smoothstep(0.012, 0.085, vRest.y));
        col *= 0.66 + 0.34 * smoothstep(-0.75, 0.45, wN.y);
        diffuseColor.rgb = col * mix(1.0, shade, step(0.01, vFurAmt));
        roughnessFactor = vPart > 1.5 ? 0.28 : 0.82;
        contactAO = mix(0.55, 1.0, smoothstep(0.0, 0.2, vRest.y));
      }`,
    fragEnd: /* glsl */ `
      {
        // light catching the outer hairs
        vec3 V = normalize(cameraPosition - vWPos);
        float rim = pow(1.0 - clamp(abs(dot(wN, V)), 0.0, 1.0), 2.5) * vShell;
        outgoingLight += (reflectedLight.directDiffuse * 1.6 + vec3(0.012, 0.014, 0.022)) * rim;
        outgoingLight -= reflectedLight.directSpecular * 0.7 * step(vPart, 1.5);
        outgoingLight += diffuseColor.rgb * vec3(0.05, 0.043, 0.056) * contactAO;
      }`,
  });
  return mat;
}

/** Wisps that stand proud of the coat, so the outline is soft like real fur. */
let wisps;
function hairGeometry() {
  if (wisps) return wisps;
  const { geometry } = catGeometry();
  const { position: P, normal: N, aFur, aPart, skinIndex: SI, skinWeight: SW } = geometry.attributes;
  const dice = mulberry32(5521);
  const pos = [], nrm = [], root = [], tip = [], skinI = [], skinW = [];
  const n = new THREE.Vector3(), c = new THREE.Vector3(), side = new THREE.Vector3(), base = new THREE.Vector3(), end = new THREE.Vector3();
  let made = 0;
  for (let tries = 0; made < 6500 && tries < 60000; tries++) {
    const i = Math.floor(dice() * P.count);
    const f = aFur.getX(i);
    if (f < 0.2 || aPart.getX(i) > 1.5 || dice() > f) continue;
    n.fromBufferAttribute(N, i).normalize();
    base.fromBufferAttribute(P, i).add(c.set(dice() - 0.5, dice() - 0.5, dice() - 0.5).multiplyScalar(0.005));
    c.set(0, -0.5, -0.86).addScaledVector(n, -c.dot(n)).normalize();
    side.crossVectors(n, c).normalize().multiplyScalar(0.00023);
    const L = Math.min(f, 1.35) * (0.0085 + dice() * dice() * 0.013);
    end.copy(base).addScaledVector(n, L * (0.7 + dice() * 0.45)).addScaledVector(c, L * 0.95);
    end.x += (dice() - 0.5) * 0.004;
    end.y += (dice() - 0.5) * 0.004;
    for (const [v, t] of [[base.clone().sub(side), 0], [base.clone().add(side), 0], [end, 1]]) {
      pos.push(v.x, v.y, v.z);
      nrm.push(n.x, n.y, n.z);
      root.push(base.x, base.y, base.z);
      tip.push(t);
      skinI.push(SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i));
      skinW.push(SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i));
    }
    made++;
  }
  wisps = new THREE.BufferGeometry();
  wisps.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wisps.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  wisps.setAttribute('aRoot', new THREE.Float32BufferAttribute(root, 3));
  wisps.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  wisps.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinI, 4));
  wisps.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinW, 4));
  return wisps;
}

function hairMaterial(coat, seed) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, envMapIntensity: 0.25, side: THREE.DoubleSide });
  const c = (h) => ({ value: new THREE.Color(h) });
  patch(mat, {
    key: 'wisp', wet: 0, grime: 0, ao: 0, wrap: 0.75, detail: 'none',
    uniforms: { uCoatA: c(coat.a), uCoatB: c(coat.b), uCoatW: c(coat.w), uType: { value: coat.type }, uSeed: { value: seed } },
    vertexHead: /* glsl */ `
      attribute vec3 aRoot; attribute float aTip;
      varying float vShell; varying float vFurAmt; varying float vPart; varying vec3 vRest; varying float vTip;`,
    vertexBody: 'vShell = 1.0; vFurAmt = 1.0; vPart = 0.0; vRest = aRoot; vTip = aTip;',
    fragHead: `${FUR_FRAG}
      varying float vTip;`,
    fragColor: /* glsl */ `
      {
        if (uAnime > 0.5) discard;
        vec3 col = coat(vRest);
        col *= mix(vec3(1.0), vec3(0.72, 0.66, 0.58), smoothstep(0.52, 0.8, n3(vRest * 34.0 + uSeed * 5.0)) * 0.55);
        diffuseColor.rgb = col * (0.9 + vTip * 0.5);
        contactAO = mix(0.55, 1.0, smoothstep(0.0, 0.2, vRest.y));
      }`,
    fragEnd: 'outgoingLight += diffuseColor.rgb * vec3(0.055, 0.047, 0.062) * contactAO;',
  });
  return mat;
}

function eyeMaterial(iris) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, envMapIntensity: 1.6 });
  const pupil = { value: 0.3 };
  patch(mat, {
    key: 'eye',
    wet: 0,
    grime: 0,
    ao: 0,
    uniforms: { uIris: { value: new THREE.Color(iris) }, uPupil: pupil },
    vertexHead: 'varying vec3 vObj;',
    vertexBody: 'vObj = normalize(position);',
    fragHead: 'uniform vec3 uIris; uniform float uPupil; varying vec3 vObj; vec3 gGlow;',
    fragColor: /* glsl */ `
      {
        vec3 d = normalize(vObj);
        float r = length(d.xy);
        float front = step(0.0, d.z);
        float irisM = (1.0 - smoothstep(0.76, 0.82, r)) * front;
        float slit = length(d.xy / vec2(uPupil, 0.66));
        float pup = 1.0 - smoothstep(0.8, 1.0, slit);
        float fibres = 0.8 + 0.2 * sin(atan(d.y, d.x) * 34.0) * sin(atan(d.y, d.x) * 13.0 + 2.0);
        vec3 ic = uIris * fibres * mix(1.25, 0.45, smoothstep(0.2, 0.78, r));
        ic = mix(ic, vec3(0.003), pup * irisM);
        ic *= 1.0 - smoothstep(0.12, 0.6, d.y) * 0.7;
        diffuseColor.rgb = mix(vec3(0.02, 0.012, 0.008), ic, irisM);
        gGlow = uIris * irisM * (1.0 - pup) * 0.22 + vec3(0.25, 0.5, 0.2) * pup * irisM * 0.06;
        roughnessFactor = 0.04;
        animeBase = diffuseColor.rgb;
      }`,
    fragEnd: /* glsl */ `
      {
        vec3 V = normalize(cameraPosition - vWPos);
        float facing = pow(clamp(dot(wN, V), 0.0, 1.0), 3.0);
        outgoingLight += gGlow * (0.35 + facing * 0.9);
        vec3 H = normalize(V + normalize(vec3(0.3, 0.8, 0.25)));
        outgoingLight += vec3(1.4, 1.2, 1.5) * pow(max(dot(wN, H), 0.0), 220.0);
        // big bright anime eyes with a hard white glint
        if (uAnime > 0.5) gAnimeAdd = gGlow * 2.0 + vec3(1.0) * step(0.5, pow(max(dot(wN, H), 0.0), 50.0));
      }`,
  });
  mat.userData.pupil = pupil;
  return mat;
}

// level of detail: fur layers and mesh density by distance from the lens
const LODS = [
  { upTo: 2.6, cell: 0.0052, shells: 22 },
  { upTo: 4.8, cell: 0.0058, shells: 14 },
  { upTo: 9.5, cell: 0.0085, shells: 8 },
  { upTo: Infinity, cell: 0.0105, shells: 4 },
];

function shellGeometry({ cell, shells }) {
  const { geometry } = catGeometry(cell);
  const inst = new THREE.InstancedBufferGeometry();
  for (const [k, a] of Object.entries(geometry.attributes)) inst.setAttribute(k, a);
  inst.setIndex(geometry.index);
  const layer = new Float32Array(shells);
  for (let i = 0; i < shells; i++) layer[i] = i / (shells - 1);
  inst.setAttribute('aShell', new THREE.InstancedBufferAttribute(layer, 1));
  inst.instanceCount = shells;
  return inst;
}

let lodGeometries = null;

export function createCat(coatName, seed = rand(0, 10)) {
  const coat = COATS[coatName];
  const { eye } = catGeometry();
  lodGeometries ||= LODS.map(shellGeometry);

  const group = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(lodGeometries[0], furMaterial(coat, seed));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.6);
  const bones = [];
  const inverses = [];
  for (const [a] of BONES) {
    const b = new THREE.Bone();
    b.position.set(...REST[a]);
    group.add(b);
    bones.push(b);
    inverses.push(new THREE.Matrix4().makeTranslation(-REST[a][0], -REST[a][1], -REST[a][2]));
  }
  group.add(mesh);
  mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
  const hair = new THREE.SkinnedMesh(hairGeometry(), hairMaterial(coat, seed));
  hair.boundingSphere = mesh.boundingSphere;
  group.add(hair);
  hair.bind(mesh.skeleton, new THREE.Matrix4());

  const head = bones[HEAD_BONE];
  const hr = V(...REST.head);
  const eyeMat = eyeMaterial(coat.eye);
  const eyes = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.0094, 24, 18), eyeMat);
    m.position.set(s * eye.x, eye.y, eye.z + 0.0008).sub(hr);
    m.rotation.set(0, s * 0.24, s * 0.14);
    head.add(m);
    return m;
  });
  // dark rims and mouth
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x0a0605, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0092, 0.0011, 6, 28), rimMat);
    rim.position.set(s * eye.x, eye.y, eye.z + 0.0056).sub(hr);
    rim.rotation.y = s * 0.24;
    rim.scale.set(1.06, 0.8, 1);
    rim.rotation.z = s * 0.14;
    head.add(rim);
    eyes.push(rim);
  }
  const mouth = [];
  const nz = catGeometry().noseZ;
  mouth.push(0, 0.2995, nz + 0.003, 0, 0.292, nz + 0.001);
  for (const s of [-1, 1]) mouth.push(0, 0.292, nz + 0.001, s * 0.008, 0.2885, nz - 0.003);
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.Float32BufferAttribute(mouth.map((v, i) => v - [hr.x, hr.y, hr.z][i % 3]), 3));
  head.add(new THREE.LineSegments(mg, new THREE.LineBasicMaterial({ color: 0x120808 })));
  const wh = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      let p = V(s * (0.013 + rand(0, 0.006)), 0.293 + rand(-0.006, 0.006), nz - 0.006);
      const dir = V(s * 1, rand(-0.25, 0.28), rand(-0.15, 0.4)).normalize();
      const len = rand(0.04, 0.072);
      for (let k = 0; k < 7; k++) {
        const q = p.clone().addScaledVector(dir, len / 7);
        q.y -= k * k * 0.00022;
        wh.push(p.x, p.y, p.z, q.x, q.y, q.z);
        p = q;
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = V(s * (0.014 + i * 0.004), 0.337, 0.236);
      wh.push(a.x, a.y, a.z, a.x + s * (0.006 + i * 0.005), a.y + 0.018 + rand(0, 0.008), a.z + 0.012);
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wh.map((v, i) => v - [hr.x, hr.y, hr.z][i % 3]), 3));
  head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: new THREE.Color(0.35, 0.33, 0.32), transparent: true, opacity: 0.55, depthWrite: false })));

  const setLod = (distance) => {
    const i = LODS.findIndex((l) => distance < l.upTo);
    mesh.geometry = lodGeometries[i < 0 ? LODS.length - 1 : i];
    hair.visible = distance < 5.5;
  };
  return { group, bones, eyes, pupil: eyeMat.userData.pupil, mesh, setLod };
}

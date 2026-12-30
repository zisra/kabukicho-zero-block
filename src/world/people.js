// People. One jointed figure, shaped from smooth cross-sections, that can stand,
// sit, walk, work a counter, or be flattened into a silhouette for a window.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import { std } from '../core/materials.js';

const noise = new ImprovedNoise();
const V = THREE.Vector3;
const PI = Math.PI;
const ss = THREE.MathUtils.smoothstep;

// ---- materials ---------------------------------------------------------------

const matCache = new Map();
function mat(color, roughness, detail = 'cloth', wrap = 0.35, extra) {
  const key = `${color},${roughness},${detail}`;
  if (!matCache.has(key)) matCache.set(key, std({ color, roughness, envMapIntensity: 0.4, ...extra }, { wet: 0, grime: 0, ao: 0.25, wrap, detail }));
  return matCache.get(key);
}
const SKIN = [0xb28872, 0xa27862, 0xc09c88, 0x906a56];
const HAIR = [0x0b0807, 0x150d08, 0x2a190c, 0x4a2e18, 0x55504c];
const skinMat = (i) => mat(SKIN[i % SKIN.length], 0.52, 'skin', 0.55);

/** The same skin with warmth in the cheeks and nose, shade round the eyes, and stubble. */
const faces = new Map();
function faceMat(i, stubble) {
  const key = `${i % SKIN.length},${stubble}`;
  if (!faces.has(key)) {
    faces.set(key, std({ color: SKIN[i % SKIN.length], roughness: 0.5, envMapIntensity: 0.4 }, {
      wet: 0, grime: 0, ao: 0.25, wrap: 0.55, detail: 'skin', key: 'face',
      uniforms: { uStubble: { value: stubble } },
      fragHead: 'uniform float uStubble;',
      fragColor: `
        {
          vec3 h = vDet;
          if (abs(h.x) < 0.09 && abs(h.y) < 0.12 && h.z > 0.02 && h.z < 0.13) {
            vec2 q = vec2(abs(h.x), h.y);
            float cheek = exp(-dot((q - vec2(0.038, -0.025)) / vec2(0.019, 0.015), (q - vec2(0.038, -0.025)) / vec2(0.019, 0.015)));
            float nose = exp(-dot((q - vec2(0.0, -0.033)) / vec2(0.012, 0.011), (q - vec2(0.0, -0.033)) / vec2(0.012, 0.011)));
            float socket = exp(-dot((q - vec2(0.027, 0.007)) / vec2(0.019, 0.012), (q - vec2(0.027, 0.007)) / vec2(0.019, 0.012)));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 0.86, 0.84), clamp(cheek * 0.6 + nose * 0.35, 0.0, 1.0));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.76, 0.66, 0.66), socket * 0.75);
            float jaw = smoothstep(-0.038, -0.062, h.y) * uStubble;
            jaw *= 0.55 + 0.9 * texture2D(uNoise, h.xy * 41.0).a;
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.62, 0.66), clamp(jaw, 0.0, 1.0));
            diffuseColor.rgb *= 0.93 + 0.14 * texture2D(uNoise, h.xy * 9.0 + 0.3).r;
          }
        }`,
    }));
  }
  return faces.get(key);
}
const lipMat = () => mat(0x8c4a46, 0.35, 'skin', 0.4);
const hairMat = (i) => mat(HAIR[i % HAIR.length], 0.42, [1.6, 1.3, 0, 0], 0.2);
const fabric = (c, r = 0.82) => mat(c, r);
const leather = () => mat(0x0b0908, 0.26, 'plastic', 0.1);

// ---- shapes ------------------------------------------------------------------

function tidy(g) {
  // a vertex with no normal shades as a black speck, so give every one a direction
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.5) n.setXYZ(i, 0, 1, 0);
  }
  return g;
}

const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** A closed form through elliptical cross-sections: [y, halfWidth, halfDepth, zShift]. */
function form(sections, { seg = 22, rings = 4, power = 2, fold } = {}) {
  const s = sections.map(([y, x, z, d = 0]) => [y, x, z, d]).sort((a, b) => a[0] - b[0]);
  const rows = [];
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(s.length - 1, i + 2)];
    for (let k = 0; k < rings; k++) rows.push([0, 1, 2, 3].map((j) => catmull(a[j], b[j], c[j], d[j], k / rings)));
  }
  rows.push(s[s.length - 1]);
  const pos = [], idx = [];
  for (const [y, rx, rz, dz] of rows) {
    for (let a = 0; a < seg; a++) {
      const th = (a / seg) * PI * 2;
      const c = Math.cos(th), n = Math.sin(th);
      const k = fold ? 1 + fold(y, th) : 1;
      pos.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / power) * Math.max(rx, 0.002) * k, y, Math.sign(n) * Math.pow(Math.abs(n), 2 / power) * Math.max(rz, 0.002) * k + dz);
    }
  }
  for (let i = 0; i < rows.length - 1; i++) {
    for (let a = 0; a < seg; a++) {
      const p = i * seg + a, q = i * seg + ((a + 1) % seg);
      idx.push(p, p + seg, q, q, p + seg, q + seg);
    }
  }
  const lo = pos.length / 3;
  pos.push(0, rows[0][0] - 0.004, rows[0][3]);
  const last = rows[rows.length - 1];
  pos.push(0, last[0] + 0.004, last[3]);
  const t0 = (rows.length - 1) * seg;
  for (let a = 0; a < seg; a++) {
    idx.push(lo, a, (a + 1) % seg);
    idx.push(lo + 1, t0 + ((a + 1) % seg), t0 + a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return tidy(g);
}

/** Cloth bunching round a joint. */
const crease = (at, spread, amp, freq = 95) => (y, th) =>
  amp * Math.exp(-(((y - at) / spread) ** 2)) * (Math.sin(y * freq + Math.sin(th * 2) * 2.6 + th * 1.4) + noise.noise(y * 31, th * 2.7, at * 9) * 1.3);

function deform(base, fn) {
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const g = mergeVertices(base, 1e-5);
  const p = g.attributes.position;
  const v = new V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return tidy(g);
}

/** Skull, jaw, nose, eye sockets and lips. Centred, facing +z. */
function headShape(female, seg) {
  const bump = (n, x, y, rx, ry) => Math.exp(-(((n.x - x) / rx) ** 2) - ((n.y - y) / ry) ** 2);
  return deform(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.8)), (v) => {
    const n = v.clone();
    const low = ss(-n.y, 0, 1);
    v.set(n.x * 0.075, n.y * 0.113, n.z * 0.093);
    v.x *= 1 - low * low * (female ? 0.46 : 0.33);
    v.z *= n.z > 0 ? 1 - low * low * 0.08 : 1 - low * 0.42;
    if (n.z <= 0) return;
    const f = Math.min(1, n.z * 1.7);
    v.z += f * ((female ? 0.017 : 0.022) * bump(n, 0, -0.2, 0.085, 0.15) + 0.006 * bump(n, 0, -0.3, 0.14, 0.06)
      - 0.011 * (bump(n, -0.35, 0.03, 0.15, 0.095) + bump(n, 0.35, 0.03, 0.15, 0.095))
      + (female ? 0.003 : 0.006) * bump(n, 0, 0.19, 0.5, 0.07)
      + 0.0055 * bump(n, 0, -0.5, 0.2, 0.045) - 0.0045 * bump(n, 0, -0.575, 0.2, 0.022) + 0.0045 * bump(n, 0, -0.65, 0.17, 0.04)
      - 0.003 * bump(n, 0, -0.75, 0.25, 0.045) + (female ? 0.006 : 0.01) * bump(n, 0, -0.87, 0.23, 0.1));
    v.x += Math.sign(n.x) * 0.005 * (bump(n, 0.65, -0.18, 0.2, 0.17) + bump(n, -0.65, -0.18, 0.2, 0.17));
  });
}

const HAIRLINES = { crop: [0.66, 0.24, -0.35], short: [0.56, 0.06, -0.52], bob: [0.44, -0.7, -0.78], long: [0.52, -0.86, -0.95] };
function hairShape(style, seed, seg) {
  const [fore, side, nape] = HAIRLINES[style];
  const full = style === 'bob' || style === 'long';
  return deform(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.8)), (v) => {
    const n = v.clone();
    const front = ss(n.z, 0.15, 0.75), back = ss(-n.z, 0.1, 0.8);
    const line = side + (fore - side) * front + (nape - side) * back;
    const az = Math.atan2(n.x, n.z);
    const strands = noise.noise(az * 12 + seed, n.y * 2.2, seed) * 0.6 + noise.noise(az * 31, n.y * 5, seed + 3) * 0.4;
    const over = n.y - line - noise.noise(az * 17 + seed, 0.37, seed) * 0.09 + (style !== 'crop' ? front * n.x * 0.22 : 0);
    let s = 1.09 + strands * 0.055 + (style === 'crop' ? 0 : 0.035 * Math.max(0, n.y));
    if (over < 0) s = 0.55;
    else if (over < 0.09) s = 0.98 + (s - 0.98) * (over / 0.09);
    v.set(n.x * 0.075 * s, n.y * 0.113 * s + 0.002, n.z * 0.093 * s - 0.003);
    if (full && over > 0) {
      const drop = Math.max(0, -n.y);
      v.x *= 1 + drop * 0.5;
      if (n.z < 0.2) v.z *= 1 + drop * 0.35;
      if (style === 'long' && n.z < 0.3) v.y -= drop * drop * 0.09;
    }
  });
}

const sphere = (r, sx, sy, sz, x, y, z, seg = 12) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)).scale(sx, sy, sz).translate(x, y, z);
const strip = (pts, r, seg = 12, radial = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), seg, r, radial, false);
const capsule = (r, a, b) => {
  const A = new V(...a), B = new V(...b);
  const d = B.clone().sub(A);
  const g = new THREE.CapsuleGeometry(r, d.length(), 3, 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
};

/** A ribbon lying on the front of the chest between two edges. */
function onChest(front, y0, y1, left, right, lift, nx = 6, ny = 16) {
  const g = new THREE.PlaneGeometry(1, 1, nx, ny);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, t = p.getY(i) + 0.5;
    const x = left(t) + (right(t) - left(t)) * u;
    const y = y0 + (y1 - y0) * t;
    p.setXYZ(i, x, y, front(x, y) + lift);
  }
  g.computeVertexNormals();
  return tidy(g);
}

/** One folded-down point of a shirt collar. */
function collarPoint(front, s) {
  const at = (x, y, lift) => [s * x, y, front(x, y) + lift];
  const pts = [at(0.006, 0.494, 0.013), at(0.046, 0.502, 0.012), at(0.04, 0.458, 0.015)];
  if (s < 0) pts.reverse();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  g.setIndex([0, 2, 1]);
  g.computeVertexNormals();
  return tidy(g);
}

// ---- the figure --------------------------------------------------------------

/** Gathers parts per joint, then merges them so a person costs few draw calls. */
class Joint extends THREE.Group {
  constructor(parent, x = 0, y = 0, z = 0) {
    super();
    this.position.set(x, y, z);
    this.bits = new Map();
    parent.add(this);
  }

  put(geo, material) {
    if (!this.bits.has(material)) this.bits.set(material, []);
    this.bits.get(material).push(geo);
    return this;
  }

  seal() {
    for (const [material, list] of this.bits) {
      const same = list.map((g) => {
        const c = g.index ? g.toNonIndexed() : g.clone();
        for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal') c.deleteAttribute(k);
        c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
        return c;
      });
      this.add(new THREE.Mesh(mergeGeometries(same, false), material));
    }
    this.bits.clear();
  }
}

/**
 * outfit: suit | coat | hoodie | chef | dress
 * lod 1 has a face and fingers; lod 0 is for people seen from across the road.
 */
export function makePerson(opts = {}) {
  const o = { female: false, outfit: 'suit', skin: 0, hairStyle: null, hairColor: 0, top: 0x171b26, bottom: 0x121419, shirt: 0xd4d4d0, tie: 0x5a1016, lod: 1, glasses: false, mask: false, seed: 1, ...opts };
  const fine = o.lod > 0;
  const seg = fine ? 22 : 12;
  const rings = fine ? 3 : 2;
  const shape = (s, extra) => form(s, { seg, rings, ...extra });
  const skin = skinMat(o.skin);
  const hair = hairMat(o.hairColor);
  const top = fabric(o.top);
  const bottom = fabric(o.bottom, 0.86);
  const shirt = fabric(o.shirt, 0.75);
  const shoe = leather();
  const w = o.female ? 0.88 : 1;

  const group = new THREE.Group();
  const pelvis = new Joint(group, 0, 0.95, 0);
  const torso = new Joint(pelvis, 0, 0.07, 0);
  const neck = new Joint(torso, 0, 0.49, -0.004);
  const head = new Joint(neck, 0, 0.113, 0.012);

  pelvis.put(shape([[-0.11, 0.07, 0.06], [-0.05, 0.148 * (o.female ? 1.02 : 1), 0.098], [0.04, 0.146, 0.097], [0.12, 0.125 * w, 0.085]]), bottom);

  const long = o.outfit === 'coat';
  const hem = long ? [[-0.42, 0.176, 0.118], [-0.28, 0.164, 0.112], [-0.14, 0.155, 0.106]] : [[-0.1, 0.15, 0.104]];
  const body = [
    ...hem.map(([y, x, z]) => [y, x * (o.female ? 0.97 : 1), z]),
    [-0.02, 0.141 * w, 0.097], [0.06, 0.136 * w * (o.female ? 0.94 : 1), 0.093],
    [0.17, 0.152 * w, 0.108, 0.006], [0.28, 0.17 * w, o.female ? 0.122 : 0.117, o.female ? 0.012 : 0.006],
    [0.36, 0.188 * w, 0.105], [0.415, 0.186 * w, 0.087, -0.007], [0.452, 0.14 * w, 0.071, -0.01], [0.482, 0.085 * w, 0.058, -0.008], [0.505, 0.048, 0.048, -0.004],
  ];
  torso.put(shape(body, { power: 2.35, fold: fine ? crease(0.05, 0.07, 0.022) : undefined }), top);

  /** Depth of the chest surface at (x, y), for laying details on it. */
  const front = (x, y) => {
    let i = 0;
    while (i < body.length - 2 && body[i + 1][0] < y) i++;
    const a = body[i], b = body[i + 1];
    const t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
    const rx = a[1] + (b[1] - a[1]) * t, rz = a[2] + (b[2] - a[2]) * t, dz = (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * t;
    const k = Math.min(0.96, Math.abs(x) / rx);
    return rz * Math.pow(1 - Math.pow(k, 2.35), 1 / 2.35) + dz;
  };

  if (fine) {
    if (o.outfit === 'suit' || o.outfit === 'coat') {
      const vee = (t) => 0.004 + t * 0.044;
      torso.put(onChest(front, 0.21, 0.504, (t) => -vee(t), vee, 0.0045), shirt);
      for (const s of [-1, 1]) {
        const inner = (t) => s * vee(t);
        const outer = (t) => s * (vee(t) + 0.012 + 0.034 * Math.sin(PI * Math.min(1, t * 1.15)) - (t > 0.72 && t < 0.8 ? 0.016 : 0));
        torso.put(onChest(front, 0.2, 0.498, s < 0 ? outer : inner, s < 0 ? inner : outer, 0.0095, 3, 20), fabric(o.top, 0.6));
        torso.put(collarPoint(front, s), shirt);
        torso.put(new THREE.BoxGeometry(0.07, 0.012, 0.006).translate(s * 0.092 * w, -0.04, front(0.092 * w, -0.04) + 0.002), fabric(o.top, 0.6));
      }
      if (o.outfit === 'suit' && !o.female) {
        const tie = fabric(o.tie, 0.45);
        torso.put(onChest(front, 0.19, 0.47, (t) => -0.019 + t * 0.009, (t) => 0.019 - t * 0.009, 0.0105, 3, 14), tie);
        torso.put(sphere(0.0135, 1.05, 0.95, 0.55, 0, 0.476, front(0, 0.476) + 0.012), tie);
      }
      for (const y of long ? [0.19, 0.07, -0.05, -0.17] : [0.18, 0.08]) torso.put(sphere(0.0085, 1, 1, 0.5, 0.012, y, front(0.012, y) + 0.004, 10), shoe);
      torso.put(onChest(front, long ? -0.4 : -0.09, 0.2, () => 0.001, () => 0.0042, 0.003, 1, 24), shoe);
      torso.put(new THREE.BoxGeometry(0.052, 0.007, 0.005).translate(-0.095 * w, 0.315, front(0.095 * w, 0.315) + 0.003), fabric(o.top, 0.6));
    } else if (o.outfit === 'hoodie') {
      torso.put(new THREE.TorusGeometry(0.085, 0.038, 10, 26).rotateX(PI / 2 - 0.5).translate(0, 0.475, -0.035), top);
      torso.put(sphere(0.1, 1.05, 0.9, 0.55, 0, 0.38, -0.1, 16), top);
      for (const s of [-1, 1]) torso.put(strip([[s * 0.028, 0.45, front(0.03, 0.45) + 0.012], [s * 0.04, 0.34, front(0.04, 0.34) + 0.012], [s * 0.034, 0.25, front(0.03, 0.25) + 0.01]], 0.0035), shirt);
      torso.put(onChest(front, -0.04, 0.12, (t) => -0.11 + t * 0.03, (t) => 0.11 - t * 0.03, 0.007), fabric(o.top, 0.9));
    } else if (o.outfit === 'chef') {
      // a crossed kitchen jacket with a dark facing, tied at the waist
      torso.put(onChest(front, 0.07, 0.502, (t) => -0.106 + t * 0.146, (t) => -0.08 + t * 0.146, 0.0095, 3, 20), bottom);
      torso.put(onChest(front, 0.33, 0.502, (t) => -0.008 - t * 0.047, (t) => 0.016 - t * 0.047, 0.007, 3, 10), bottom);
      torso.put(shape([[0.0, 0.144, 0.101], [0.035, 0.143, 0.1], [0.07, 0.142, 0.099]], { power: 2.35 }), bottom);
      torso.put(sphere(0.02, 1.4, 0.8, 0.7, -0.05, 0.035, 0.106), bottom);
      for (const dx of [-0.07, -0.045]) torso.put(strip([[-0.05, 0.03, 0.115], [dx, -0.07, 0.12], [dx - 0.005, -0.13, 0.115]], 0.006), bottom);
      pelvis.put(shape([[-0.48, 0.165, 0.062, 0.072], [-0.24, 0.158, 0.066, 0.066], [0.0, 0.14, 0.05, 0.07], [0.07, 0.135, 0.045, 0.068]], { power: 3.2, fold: crease(-0.3, 0.2, 0.025, 30) }), fabric(0x2a2d38));
    } else if (o.outfit === 'dress') {
      torso.put(onChest(front, 0.4, 0.48, (t) => -0.02 - t * 0.04, (t) => 0.02 + t * 0.04, 0.004), skin);
      torso.put(shape([[0.045, 0.131, 0.093], [0.07, 0.129, 0.092], [0.09, 0.133, 0.095]], { power: 2.35 }), shoe);
    }
  }
  if (o.outfit === 'dress') pelvis.put(shape([[-0.43, 0.185, 0.135], [-0.26, 0.17, 0.122], [-0.06, 0.153, 0.103], [0.1, 0.126, 0.089]], { fold: (y, th) => (y < -0.1 ? Math.sin(th * 14) * 0.035 * Math.min(1, (-0.1 - y) * 5) : 0) }), top);

  neck.put(shape([[-0.025, 0.05 * w, 0.052], [0.03, 0.043 * w, 0.045, 0.002], [0.085, 0.042 * w, 0.044, 0.008]]), skin);
  if (o.outfit === 'suit' || o.outfit === 'coat') neck.put(new THREE.TorusGeometry(0.049, 0.009, 6, 24).rotateX(PI / 2 - 0.15).translate(0, 0.012, 0), shirt);

  // ---- head
  head.put(headShape(o.female, fine ? 46 : 16), fine ? faceMat(o.skin, o.female ? 0 : o.seed % 3 === 0 ? 0.75 : 0.3) : skin);
  const style = o.hairStyle || (o.female ? 'long' : 'short');
  head.put(hairShape(style, o.seed, fine ? 52 : 18), hair);
  if (style === 'long') head.put(shape([[-0.27, 0.06, 0.016, -0.085], [-0.18, 0.093, 0.032, -0.078], [-0.08, 0.098, 0.046, -0.05], [0.02, 0.082, 0.06, -0.03]], { fold: (y, th) => noise.noise(th * 11, y * 5, o.seed) * 0.12 }), hair);
  if (fine) {
    const white = mat(0x9a908a, 0.2, 'none', 0.2);
    const iris = mat(0x140a05, 0.08, 'none', 0);
    for (const s of [-1, 1]) {
      head.put(sphere(0.0082, 1.3, 0.78, 0.8, s * 0.0262, 0.004, 0.0728), white);
      head.put(sphere(0.0036, 1, 1, 0.6, s * 0.0258, 0.0038, 0.0794, 10), iris);
      head.put(strip([[s * 0.0148, 0.006, 0.079], [s * 0.026, 0.0108, 0.0818], [s * 0.039, 0.006, 0.0762]], 0.0017), skin);
      head.put(strip([[s * 0.0152, 0.0085, 0.0812], [s * 0.026, 0.0118, 0.0835], [s * 0.0388, 0.0078, 0.0782]], 0.00075, 10, 4), hair);
      head.put(strip([[s * 0.016, 0.0012, 0.079], [s * 0.027, -0.0022, 0.0806], [s * 0.037, 0.0018, 0.076]], 0.0013), skin);
      head.put(strip([[s * 0.011, 0.0195, 0.0868], [s * 0.027, 0.025, 0.0866], [s * 0.046, 0.019, 0.0768]], o.female ? 0.00125 : 0.0021), hair);
      head.put(new THREE.TorusGeometry(0.0158, 0.0058, 8, 18).scale(0.82, 1.3, 1).rotateY(PI / 2).translate(s * 0.0752, -0.008, -0.006), skin);
      head.put(sphere(0.012, 0.35, 1.1, 0.8, s * 0.0742, -0.01, -0.006), lipMat());
      head.put(sphere(0.0042, 1.2, 0.75, 1, s * 0.0068, -0.0345, 0.0935, 8), skin);
    }
    head.put(sphere(0.0052, 1, 0.85, 0.9, 0, -0.0312, 0.0992), skin);
    head.put(strip([[-0.0195, -0.0568, 0.0795], [-0.0075, -0.0535, 0.0866], [0, -0.0552, 0.0868], [0.0075, -0.0535, 0.0866], [0.0195, -0.0568, 0.0795]], o.female ? 0.0026 : 0.002, 18, 6), lipMat());
    head.put(strip([[-0.017, -0.058, 0.0802], [0, -0.0636, 0.0866], [0.017, -0.058, 0.0802]], o.female ? 0.0033 : 0.0027, 14, 6), lipMat());
    if (o.glasses) {
      const frame = mat(0x0c0c0e, 0.2, 'none', 0);
      for (const s of [-1, 1]) {
        head.put(new THREE.TorusGeometry(0.017, 0.0013, 5, 26).scale(1.2, 0.85, 1).translate(s * 0.027, 0.002, 0.095), frame);
        head.put(strip([[s * 0.047, 0.006, 0.093], [s * 0.074, 0.008, 0.06], [s * 0.079, 0.006, -0.004], [s * 0.072, -0.02, -0.022]], 0.0013, 20, 4), frame);
      }
      head.put(strip([[-0.0066, 0.006, 0.0955], [0, 0.0095, 0.099], [0.0066, 0.006, 0.0955]], 0.0012, 8, 4), frame);
    }
    if (o.mask) {
      const cloth = mat(0xc4cad0, 0.8, 'paper', 0.5);
      head.put(deform(new THREE.SphereGeometry(1, 24, 18), (v) => {
        const n = v.clone();
        v.set(n.x * 0.058, n.y * 0.042 - 0.052, Math.max(0, n.z) * 0.055 + 0.056 - Math.abs(n.x) * 0.02 + Math.sin(n.y * 17) * 0.0016);
      }), cloth);
      for (const s of [-1, 1]) head.put(strip([[s * 0.052, -0.022, 0.07], [s * 0.078, -0.004, 0.02], [s * 0.074, -0.04, 0.012], [s * 0.05, -0.078, 0.058]], 0.0014, 18, 4), cloth);
    }
  }
  if (o.outfit === 'chef') {
    const band = fabric(0xe8e6de);
    head.put(shape([[0.036, 0.0805, 0.0995, -0.003], [0.056, 0.0815, 0.1, -0.005], [0.076, 0.077, 0.096, -0.006]]), band);
    head.put(sphere(0.018, 1.4, 0.9, 0.8, 0.02, 0.05, -0.105), band);
  }

  // ---- arms
  const bare = o.outfit === 'dress';
  const arms = [-1, 1].map((s) => {
    const shoulder = new Joint(torso, s * 0.17 * w, 0.388, -0.007);
    shoulder.rotation.z = s * 0.09;
    // set in towards the neck so the top of the sleeve melts into the shoulder
    shoulder.put(shape([[0.043, 0.008, 0.018], [0.026, 0.031 * w, 0.04], [-0.012, 0.047 * w, 0.052], [-0.07, 0.05 * w, 0.053], [-0.17, 0.042 * w, 0.045], [-0.27, 0.039 * w, 0.041], [-0.315, 0.027, 0.028]], { fold: fine ? crease(-0.26, 0.05, 0.07) : undefined }), top);
    const elbow = new Joint(shoulder, 0, -0.29, 0);
    const sleeve = bare || o.outfit === 'chef' ? skin : top;
    elbow.put(shape([[0.03, 0.03, 0.031], [-0.04, 0.042 * w, 0.043], [-0.15, 0.033 * w, 0.034], [-0.235, 0.024 * w, 0.026], [-0.258, 0.022, 0.024]], { fold: fine && sleeve === top ? crease(-0.01, 0.045, 0.085) : undefined }), sleeve);
    if (o.outfit === 'chef') elbow.put(shape([[-0.075, 0.044, 0.045], [-0.04, 0.05, 0.051], [0.03, 0.04, 0.041]], { fold: crease(-0.04, 0.03, 0.09, 180) }), top);
    else if (sleeve === top) {
      elbow.put(new THREE.CylinderGeometry(0.0265, 0.0265, 0.016, 16).translate(0, -0.25, 0), shirt);
      if (fine) elbow.put(new THREE.CylinderGeometry(0.0295, 0.029, 0.018, 16, 1, true).translate(0, -0.232, 0), fabric(o.top, 0.55));
    }
    const hand = new Joint(elbow, 0, -0.258, 0);
    hand.put(shape([[-0.082, 0.009, 0.026], [-0.06, 0.014, 0.036, 0.002], [-0.025, 0.017, 0.032], [0.006, 0.019, 0.024]], { power: 2.6 }), skin);
    if (fine) {
      for (let i = 0; i < 4; i++) {
        const z = -0.021 + i * 0.0142;
        const len = [0.034, 0.045, 0.049, 0.042][i];
        hand.put(capsule(0.0068, [0, -0.074, z], [-s * 0.006, -0.074 - len * 0.62, z * 1.04]), skin);
        hand.put(capsule(0.0058, [-s * 0.006, -0.074 - len * 0.62, z * 1.04], [-s * 0.018, -0.074 - len, z * 1.05]), skin);
      }
      hand.put(capsule(0.0096, [-s * 0.004, -0.02, 0.025], [-s * 0.012, -0.056, 0.047]), skin);
      hand.put(capsule(0.0072, [-s * 0.012, -0.056, 0.047], [-s * 0.016, -0.082, 0.049]), skin);
    } else hand.put(sphere(0.03, 0.45, 1.1, 0.9, 0, -0.085, 0, 8), skin);
    return { shoulder, elbow, hand, s };
  });

  // ---- legs
  const legs = [-1, 1].map((s) => {
    const hip = new Joint(pelvis, s * 0.083, -0.03, 0);
    const leg = bare ? skin : bottom;
    const slim = bare ? 0.84 : 1;
    hip.put(shape([[0.05, 0.062, 0.068], [-0.06, 0.079 * slim, 0.083 * slim], [-0.22, 0.065 * slim, 0.069 * slim], [-0.38, 0.05 * slim, 0.054 * slim], [-0.462, 0.043 * slim, 0.047 * slim]], { fold: fine && !bare ? crease(-0.39, 0.06, 0.05) : undefined }), leg);
    const knee = new Joint(hip, 0, -0.43, 0);
    knee.put(shape([[0.032, 0.046 * slim, 0.049 * slim], [-0.1, 0.052 * slim, 0.058 * slim, -0.008], [-0.25, 0.042 * slim, 0.044 * slim, -0.004], [-0.37, bare ? 0.027 : 0.043, bare ? 0.029 : 0.045], [-0.418, bare ? 0.027 : 0.048, bare ? 0.029 : 0.05]], { fold: fine && !bare ? crease(-0.37, 0.04, 0.08, 120) : undefined }), leg);
    const ankle = new Joint(knee, 0, -0.43, 0);
    ankle.put(shape([[-0.046, 0.048, 0.122, 0.046], [-0.03, 0.053, 0.128, 0.046], [-0.006, 0.047, 0.094, 0.028], [0.018, 0.034, 0.048, 0.002], [0.032, 0.026, 0.032]], { power: 2.4 }), shoe);
    ankle.put(new THREE.BoxGeometry(0.092, 0.012, 0.235).translate(0, -0.05, 0.046), mat(0x050505, 0.7, 'rubber', 0));
    if (bare) ankle.put(new THREE.CylinderGeometry(0.009, 0.006, 0.05, 8).translate(0, -0.075, -0.035), shoe);
    return { hip, knee, ankle, s };
  });

  const joints = [pelvis, torso, neck, head, ...arms.flatMap((a) => [a.shoulder, a.elbow, a.hand]), ...legs.flatMap((l) => [l.hip, l.knee, l.ankle])];
  joints.forEach((j) => j.seal());
  return { group, pelvis, torso, neck, head, arms, legs };
}

/** Freezes a posed figure into the static batch at the frame's origin. */
export function bakePerson(F, rig) {
  rig.group.updateMatrixWorld(true);
  rig.group.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    F.geo(g, m.material);
    g.dispose();
  });
}

/** Perched on a stool, elbows on the counter. Faces +z in its own space. */
export function seat(rig, lean = 0, height = 0.66) {
  rig.pelvis.position.set(0, height, -0.02);
  rig.torso.rotation.set(0.27, lean * 0.16, lean * 0.06);
  rig.neck.rotation.set(0.04, lean * 0.45, 0);
  rig.head.rotation.set(-0.12, lean * 0.2, -lean * 0.08);
  rig.arms.forEach(({ shoulder, elbow, hand, s }) => {
    shoulder.rotation.set(-0.95 - (s * lean > 0 ? 0.08 : 0), 0, s * 0.2);
    elbow.rotation.set(-1.4, 0, -s * (0.52 + (s * lean > 0 ? 0.18 : 0)));
    hand.rotation.set(0.1, 0, -s * 0.2);
  });
  rig.legs.forEach(({ hip, knee, ankle, s }) => {
    hip.rotation.set(-1.47, s * 0.13, 0);
    knee.rotation.set(1.62 + s * lean * 0.12, 0, 0);
    ankle.rotation.set(-0.1, 0, 0);
  });
}

// ---- silhouettes ---------------------------------------------------------------

/** Flattens a posed figure onto a 2D canvas, so shadows are real human shapes. */
export function silhouette(g, rig, cx, floorY, sx, sy, yaw, fill) {
  rig.group.rotation.y = yaw;
  rig.group.updateMatrixWorld(true);
  const a = new V(), b = new V(), c = new V();
  g.fillStyle = fill;
  g.beginPath();
  rig.group.traverse((m) => {
    if (!m.isMesh) return;
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(p, i + 1).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(p, i + 2).applyMatrix4(m.matrixWorld);
      const ax = cx + a.x * sx, ay = floorY - a.y * sy;
      let bx = cx + b.x * sx, by = floorY - b.y * sy, ex = cx + c.x * sx, ey = floorY - c.y * sy;
      // every triangle wound the same way, so overlaps add instead of cancelling
      if ((bx - ax) * (ey - ay) - (by - ay) * (ex - ax) < 0) [bx, by, ex, ey] = [ex, ey, bx, by];
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.lineTo(ex, ey);
      g.closePath();
    }
  });
  g.fill();
}

const poseArm = (rig, i, sx, sz, ex, ez = 0) => {
  rig.arms[i].shoulder.rotation.set(sx, 0, sz * rig.arms[i].s);
  rig.arms[i].elbow.rotation.set(ex, 0, ez * rig.arms[i].s);
};

/** A small cast of ordinary poses for anyone seen only as an outline. */
let cast;
export function silhouetteCast() {
  if (cast) return cast;
  const p = (o) => makePerson({ lod: 0, ...o });
  const phone = p({ outfit: 'suit', seed: 2 });
  poseArm(phone, 1, -0.35, 0.05, -1.75, -0.45);
  phone.head.rotation.x = 0.35;
  const woman = p({ female: true, outfit: 'dress', seed: 3 });
  poseArm(woman, 0, 0, 0.12, -0.1);
  poseArm(woman, 1, -0.2, 0.3, -2.1, -0.8);
  const drink = p({ outfit: 'hoodie', seed: 4, hairStyle: 'crop' });
  poseArm(drink, 0, -0.9, 0.35, -1.6, -0.3);
  drink.head.rotation.x = -0.15;
  const walk = p({ outfit: 'coat', seed: 5 });
  walk.legs[0].hip.rotation.x = -0.42;
  walk.legs[1].hip.rotation.x = 0.34;
  walk.legs[1].knee.rotation.x = 0.35;
  poseArm(walk, 0, 0.3, 0.08, -0.25);
  poseArm(walk, 1, -0.35, 0.08, -0.4);
  const sit = p({ outfit: 'suit', seed: 6, hairStyle: 'crop' });
  seat(sit, 0.2);
  const bob = p({ female: true, outfit: 'coat', hairStyle: 'bob', seed: 7 });
  poseArm(bob, 0, -0.25, 0.1, -1.9, -0.7);
  bob.head.rotation.x = 0.2;
  const strap = p({ outfit: 'suit', seed: 8 });
  poseArm(strap, 1, 0.05, 2.55, -0.55, -0.2);
  poseArm(strap, 0, -0.1, 0.06, -0.3);
  const back = p({ female: true, outfit: 'hoodie', hairStyle: 'long', seed: 9 });
  poseArm(back, 0, -0.5, 0.25, -1.2, -0.6);
  poseArm(back, 1, 0.1, 0.1, -0.2);
  cast = [
    { rig: phone, yaw: 0.9 }, { rig: woman, yaw: 0.35 }, { rig: drink, yaw: -1.3 }, { rig: walk, yaw: 1.57 },
    { rig: sit, yaw: -1.4 }, { rig: bob, yaw: -0.8 }, { rig: strap, yaw: 0.25 }, { rig: back, yaw: 2.9 },
  ];
  return cast;
}

/** Eight outlines in a 4×2 sheet; alpha is the shape. 1.8 m fills a cell's height. */
let sheet;
export function silhouetteSheet() {
  if (sheet) return sheet;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  silhouetteCast().forEach(({ rig, yaw }, i) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 512;
    g.save();
    g.beginPath();
    g.rect(x + 2, y + 2, 252, 508);
    g.clip();
    silhouette(g, rig, x + 128, y + 508, 280, 280, yaw, '#fff');
    g.restore();
  });
  sheet = new THREE.CanvasTexture(c);
  sheet.anisotropy = 4;
  return sheet;
}

/** Lit carriage windows with passengers sitting, hanging on and looking at phones. */
export function trainSheet() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 2048, 256);
  const people = silhouetteCast();
  const dice = (n) => {
    const s = Math.sin(n * 91.7 + 4.3) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i < 12; i++) {
    const door = i % 4 === 1;
    const x = 20 + i * 170;
    const ww = door ? 96 : 144, hh = door ? 192 : 124;
    g.save();
    g.beginPath();
    g.roundRect(x, 44, ww, hh, door ? 6 : 14);
    g.clip();
    const gr = g.createLinearGradient(0, 44, 0, 44 + hh);
    gr.addColorStop(0, '#fffdf0');
    gr.addColorStop(0.55, '#e4ead8');
    gr.addColorStop(1, '#aeb6a4');
    g.fillStyle = gr;
    g.fillRect(x, 44, ww, hh);
    // the far side of the carriage: its windows, adverts, a luggage rack
    g.fillStyle = '#8f9a96';
    g.fillRect(x + 8, 78, ww - 16, 56);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = `hsl(${dice(i * 7 + k) * 360},55%,${50 + dice(i + k * 3) * 30}%)`;
      g.fillRect(x + 10 + k * 44, 50, 36, 17);
      g.fillStyle = '#333';
      g.fillRect(x + 14 + k * 44, 55, 24, 3);
      g.fillRect(x + 14 + k * 44, 61, 17, 2);
    }
    g.fillStyle = '#6d7470';
    g.fillRect(x, 70, ww, 4);
    // hanging straps
    g.strokeStyle = '#4a4e4c';
    g.lineWidth = 2.5;
    for (let sx = x + 18; sx < x + ww; sx += 34) {
      g.beginPath();
      g.moveTo(sx, 44);
      g.lineTo(sx, 80);
      g.stroke();
      g.beginPath();
      g.arc(sx, 87, 7, 0, 7);
      g.stroke();
    }
    // passengers: the further ones fainter
    const n = door ? 1 : 2 + Math.floor(dice(i * 3.1) * 2);
    for (let k = 0; k < n; k++) {
      const far = k === 0 && n > 2;
      const pick = door ? 6 : [4, 0, 6, 4, 1, 5, 7, 2][Math.floor(dice(i * 13 + k * 5) * 8)];
      const px = x + (door ? ww * 0.5 : ((k + 0.5) / n) * ww + (dice(i + k * 17) - 0.5) * 22);
      const seated = pick === 4;
      const floor = door ? 306 : seated ? 310 : 322;
      silhouette(g, people[pick].rig, px, floor, far ? 128 : 148, far ? 162 : 186, people[pick].yaw + (dice(k + i * 9) - 0.5), far ? 'rgba(70,72,76,0.75)' : 'rgba(24,22,28,0.95)');
    }
    // a pole, and the glare on the glass
    g.fillStyle = '#c8cec8';
    if (!door) g.fillRect(x + ww * (0.2 + dice(i) * 0.6), 44, 3, hh);
    const glare = g.createLinearGradient(x, 44, x + ww, 44 + hh);
    glare.addColorStop(0.3, 'rgba(255,255,255,0)');
    glare.addColorStop(0.42, 'rgba(255,255,255,0.2)');
    glare.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = glare;
    g.fillRect(x, 44, ww, hh);
    g.restore();
    g.strokeStyle = '#3a3e40';
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(x, 44, ww, hh, door ? 6 : 14);
    g.stroke();
    if (door) g.fillRect(x + ww / 2 - 2, 44, 4, hh);
    else g.fillRect(x, 96, ww, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** One dark, merged outline-person, for the glass lifts. */
export function figureGeometry(i) {
  const { rig, yaw } = silhouetteCast()[i % 8];
  rig.group.rotation.y = yaw;
  rig.group.updateMatrixWorld(true);
  const list = [];
  rig.group.traverse((m) => {
    if (m.isMesh) list.push(m.geometry.clone().applyMatrix4(m.matrixWorld));
  });
  return mergeGeometries(list, false);
}

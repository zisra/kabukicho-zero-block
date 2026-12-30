// Street furniture: the clutter that makes a back street read as real.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { rand, randInt, pick, chance, noise1 } from '../core/utils.js';
import { emissiveMat } from './signs.js';
import { makePerson, seat, bakePerson } from './people.js';

const noise = new ImprovedNoise();
const Y = new THREE.Vector3(0, 1, 0);

/** Cylinder between two local points. */
export function rod(F, mat, a, b, r, seg = 8) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(1, 1, 1)));
  F.geo(g, mat);
}

// the machines, cones and crates are built part by part in their own file
export { vendingMachine, recycleBin, acUnit, beerCrate, bicycle, cone, spareDraw } from './machines.js';

const bagGeos = [];
function bagGeometry(v) {
  if (bagGeos[v]) return bagGeos[v];
  const g = new THREE.SphereGeometry(0.25, 64, 48);
  const p = g.attributes.position;
  const q = new THREE.Vector3();
  const ridge = (x, y, z) => 1 - Math.abs(noise.noise(x, y, z)) * 2;
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const n = q.clone().normalize();
    const lump = noise.noise(n.x * 1.6 + v * 5, n.y * 1.6, n.z * 1.6) * 0.3;
    // film stretched over contents: sharp creases that gather towards the knot
    const gather = Math.max(0, n.y);
    const a = Math.atan2(n.z, n.x);
    const pleat = Math.pow(Math.abs(Math.sin(a * 5 + noise.noise(n.y * 4, v, a) * 3)), 0.35) - 0.8;
    const crease = Math.pow(Math.max(0, ridge(n.x * 3.6 + v, n.y * 5, n.z * 3.6)), 3) * 0.075;
    const fine = Math.pow(Math.max(0, ridge(n.x * 9, n.y * 11 + v, n.z * 9)), 4) * 0.035;
    q.multiplyScalar(1 + lump + crease + fine - 0.05 + pleat * gather * gather * 0.22);
    if (n.y > 0.6) {
      const k = (n.y - 0.6) / 0.4;
      const pinch = 1 - Math.min(1, k * 1.25) * 0.86;
      q.x *= pinch;
      q.z *= pinch;
      q.y += k * k * 0.07;
      if (k > 0.82) {
        const flare = 1 + (k - 0.82) * 9 * Math.abs(Math.sin(a * 2 + v));
        q.x *= flare;
        q.z *= flare;
        q.y += (k - 0.82) * 0.28;
      }
    }
    if (q.y < -0.13) {
      q.x *= 1 + (-0.13 - q.y) * 1.1;
      q.z *= 1 + (-0.13 - q.y) * 1.1;
      q.y = -0.13 + (q.y + 0.13) * 0.12;
    }
    p.setXYZ(i, q.x, q.y + 0.145, q.z);
  }
  g.computeVertexNormals();
  bagGeos[v] = g;
  return g;
}

export function trashPile(W, F, n = 5) {
  for (let i = 0; i < n; i++) {
    const s = rand(0.7, 1.15);
    const g = bagGeometry(randInt(0, 3)).clone().scale(s, s * rand(0.85, 1.1), s);
    const x = rand(-0.5, 0.5) * Math.min(1.2, n * 0.22);
    const z = rand(-0.12, 0.18);
    const y = i > 2 ? rand(0.2, 0.3) : 0;
    F.geo(g, chance(0.74) ? W.M.bagBlack : W.M.bagWhite, x, y, z, 0, rand(0, 6), rand(-0.15, 0.15));
    g.dispose();
  }
}

export function cardboard(W, F, w, h, d) {
  F.rbox(W.M.cardboard, w, h, d, 0.008, 0, h / 2, 0);
  F.box(W.M.plasticYellow, w * 0.16, 0.004, d + 0.004, 0, h + 0.001, 0);
}

/** Free-standing lit pavement sign. */
export function standSign(W, F, { text, sub, bg = '#f4e9c8', fg = '#b3121b', w = 0.48, h = 1.0 }) {
  const art = C.lightbox({ wm: w, hm: h, text, sub, style: { bg, fg, accent: '#1a1410' }, ppm: 360 });
  const mat = emissiveMat(art.texture, 1.0);
  F.rbox(W.M.plasticBlack, w + 0.06, h + 0.06, 0.2, 0.025, 0, h / 2 + 0.17, 0);
  for (const s of [1, -1]) F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), 0, h / 2 + 0.17, s * 0.102, 0, s > 0 ? 0 : Math.PI, 0);
  F.box(W.M.iron, 0.05, 0.16, 0.36, -w * 0.4, 0.08, 0);
  F.box(W.M.iron, 0.05, 0.16, 0.36, w * 0.4, 0.08, 0);
  F.tube(W.M.rubber, [[w * 0.3, 0.12, -0.1], [w * 0.55, 0.012, -0.22], [w * 0.2, 0.012, -0.45]], 0.01, 14, 4);
  W.lights.add({ pos: F.world(0, 0.7, 0.25), color: bg, intensity: 0.7, range: 3.2, radius: 0.2, axis: new THREE.Vector3(0, 0.3, 0), normal: F.dir(0, 0, 1), directional: 0.5 });
}

const lanternMats = new Map();
export function chochin(W, F, x, y, z, { text = '酒', color = '#d8261a', fg, size = 1, light = true, intensity = 1.15 } = {}) {
  const key = text + color;
  if (!lanternMats.has(key)) {
    const t = C.lantern(text, color, fg);
    lanternMats.set(key, std({ map: t, emissiveMap: t, emissive: 0xffd2a8, emissiveIntensity: 2.1, roughness: 0.65 }, { wet: 0.3, grime: 0, ao: 0, wrap: 0.5 }));
  }
  const pts = [];
  const N = 26;
  for (let i = 0; i <= N; i++) {
    const v = i / N;
    const rib = 1 + (i % 2 ? 0.018 : -0.012);
    pts.push(new THREE.Vector2((0.09 + 0.085 * Math.pow(Math.sin(Math.PI * (0.06 + v * 0.88)), 0.6)) * rib, (v - 0.5) * 0.46));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28, -Math.PI / 2), lanternMats.get(key));
  const capG = new THREE.CylinderGeometry(0.1, 0.1, 0.045, 20);
  const top = new THREE.Mesh(capG, W.M.plasticBlack);
  top.position.y = 0.245;
  const bot = new THREE.Mesh(capG, W.M.plasticBlack);
  bot.position.y = -0.245;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 5), W.M.rubber);
  cord.position.y = 0.34;
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(body, top, bot, cord);
  inner.position.y = -0.4;
  group.add(inner);
  F.object(W.scene, group, x, y + 0.4 * size, z);
  group.scale.multiplyScalar(size);
  const phase = rand(0, 10);
  const base = group.quaternion.clone();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  W.animators.push((t) => {
    e.set(noise1(t * 0.6 + phase) * 0.07, 0, noise1(t * 0.8 + phase + 5) * 0.07);
    group.quaternion.copy(base).multiply(q.setFromEuler(e));
  });
  if (light) W.lights.add({ pos: F.world(x, y, z + 0.05), color: color === '#d8261a' ? 0xff4a22 : 0xffc98a, intensity: intensity * size, range: 4.2, radius: 0.17 * size });
}

export function planter(W, F, { r = 0.17, h = 0.28, leaves = 130, spread = 0.26 } = {}) {
  F.cyl(chance(0.5) ? W.M.plasticBlack : W.M.copper, r, r * 0.75, h, 0, h / 2, 0, 0, 0, 0, 18);
  F.cyl(W.M.soil, r * 0.9, r * 0.9, 0.02, 0, h, 0, 0, 0, 0, 18);
  const leaf = leafGeometry();
  for (let i = 0; i < leaves; i++) {
    const a = rand(0, Math.PI * 2);
    const rr = Math.sqrt(rand(0, 1)) * spread;
    const hh = rand(0, 0.45) * (1 - rr / spread * 0.5);
    const s = rand(0.6, 1.4);
    F.geo(leaf.clone().scale(s, s, s), W.M.leaf, Math.cos(a) * rr, h + 0.05 + hh, Math.sin(a) * rr, rand(-0.9, 0.5), rand(0, 6.3), rand(-0.6, 0.6));
  }
  for (let i = 0; i < 6; i++) rod(F, W.M.cedar, [0, h, 0], [rand(-0.12, 0.12), h + rand(0.2, 0.42), rand(-0.12, 0.12)], 0.005, 4);
}

let _leaf;
export function leafGeometry() {
  if (_leaf) return _leaf;
  const g = new THREE.PlaneGeometry(0.05, 0.1, 2, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const t = (y + 0.05) / 0.1;
    p.setX(i, x * Math.sin(Math.PI * Math.min(0.98, t * 0.9 + 0.04)) * 1.1);
    p.setZ(i, Math.abs(x) * 0.5 + (t - 0.5) * (t - 0.5) * 0.07);
  }
  g.computeVertexNormals();
  _leaf = g;
  return g;
}

export function bambooCluster(W, F, n = 7, height = 2.1) {
  const leaf = leafGeometry();
  for (let i = 0; i < n; i++) {
    const x = rand(-0.18, 0.18), z = rand(-0.08, 0.08), h = height * rand(0.65, 1);
    const lean = rand(-0.07, 0.07);
    let y = 0;
    while (y < h) {
      const seg = rand(0.24, 0.32);
      rod(F, W.M.bamboo, [x + lean * y, y, z], [x + lean * (y + seg - 0.008), y + seg - 0.008, z], 0.017, 8);
      F.cyl(W.M.bamboo, 0.021, 0.021, 0.012, x + lean * (y + seg), y + seg, z, 0, 0, 0, 8);
      y += seg;
      if (y > h * 0.45) {
        const a = rand(0, 6.3);
        for (let k = 0; k < 7; k++) {
          const d = 0.05 + k * 0.025;
          F.geo(leaf.clone().scale(0.55, 1.35, 1), W.M.leaf, x + lean * y + Math.cos(a + k * 0.5) * d, y - k * 0.012, z + Math.sin(a + k * 0.5) * d * 0.7, rand(0.8, 2.0), a + rand(-0.8, 0.8), rand(-0.7, 0.7));
        }
      }
    }
  }
}

export function umbrellaStand(W, F) {
  F.cyl(W.M.steel, 0.14, 0.14, 0.4, 0, 0.2, 0, 0, 0, 0, 20, true);
  F.cyl(W.M.steel, 0.14, 0.14, 0.02, 0, 0.01, 0);
  const clear = W.M.bagWhite;
  for (let i = 0; i < 6; i++) {
    const x = rand(-0.07, 0.07), z = rand(-0.07, 0.07);
    const tx = x * 2.4, tz = z * 2.4;
    const m = chance(0.5) ? clear : pick([W.M.plasticBlack, W.M.plasticBlue, W.M.plasticRed]);
    const base = new THREE.Vector3(x, 0.05, z);
    const top = new THREE.Vector3(tx, 0.92, tz);
    const mid = base.clone().lerp(top, 0.42);
    const g = new THREE.CylinderGeometry(0.036, 0.006, 0.62, 9);
    const dir = top.clone().sub(base).normalize();
    g.applyMatrix4(new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(Y, dir), new THREE.Vector3(1, 1, 1)));
    F.geo(g, m);
    rod(F, W.M.alu, [x, 0.05, z], [tx, 0.92, tz], 0.006, 5);
    F.tube(W.M.rubber, [[tx, 0.92, tz], [tx * 1.08, 0.99, tz * 1.08], [tx * 1.08 + 0.05, 0.98, tz * 1.08], [tx * 1.08 + 0.055, 0.93, tz * 1.08]], 0.011, 10, 6);
  }
}

/** Sagging cable between two world points. */
export function cable(W, F, a, b, sag = 0.4, r = 0.011) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  F.tube(W.M.rubber, pts, r, 24, 4);
}

export function utilityPole(W, F) {
  const m = W.M;
  F.cyl(m.concrete, 0.12, 0.17, 10.6, 0, 5.3, 0, 0, 0, 0, 20);
  for (const [y, len] of [[10.2, 1.5], [9.5, 1.2], [8.3, 0.9]]) {
    F.box(m.steel, len, 0.08, 0.08, 0, y, 0);
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      F.cyl(m.ceramic, 0.028, 0.04, 0.1, (i / 2) * (len / 2 - 0.08), y + 0.09, 0, 0, 0, 0, 10);
    }
  }
  F.cyl(m.paintGray, 0.27, 0.27, 0.78, 0.36, 7.4, 0, 0, 0, 0, 24);
  F.cyl(m.paintGray, 0.29, 0.29, 0.05, 0.36, 7.81, 0, 0, 0, 0, 24);
  F.box(m.steel, 0.6, 0.06, 0.5, 0.28, 6.98, 0);
  F.rbox(m.paintCream, 0.3, 0.46, 0.2, 0.02, 0, 5.4, 0.2);
  F.rbox(m.paintGray, 0.22, 0.3, 0.16, 0.02, 0, 4.4, -0.19);
  for (let y = 2.4; y < 9; y += 0.42) rod(F, m.steel, [0, y, 0], [(Math.round(y / 0.42) % 2 ? 0.27 : -0.27), y, 0], 0.012);
  // reflective guard sleeve
  for (let i = 0; i < 9; i++) F.cyl(i % 2 ? m.plasticBlack : m.plasticYellow, 0.178, 0.178, 0.14, 0, 0.5 + i * 0.14, 0, 0, 0, 0, 20, true);
  for (let i = 0; i < 6; i++) {
    const a = rand(0, 6.3);
    F.tube(m.rubber, [[0, 9.4, 0], [Math.cos(a) * 0.35, rand(7.8, 8.8), Math.sin(a) * 0.35], [Math.cos(a) * 0.17, rand(5.4, 7), Math.sin(a) * 0.17], [Math.cos(a) * 0.14, rand(3, 5), Math.sin(a) * 0.14]], 0.011, 24, 4);
  }
  // coiled spare cable
  for (let i = 0; i < 4; i++) F.geo(new THREE.TorusGeometry(0.24 + i * 0.008, 0.009, 5, 30), m.rubber, 0.05, 6.1 - i * 0.02, 0.2 + i * 0.012, 0.15 * i, 0.1, 0);
}

export function meterBox(W, F) {
  F.rbox(W.M.paintGray, 0.34, 0.46, 0.14, 0.02, 0, 0, 0);
  F.cyl(W.M.glass, 0.09, 0.09, 0.05, 0, 0.07, 0.09, Math.PI / 2, 0, 0, 20);
  F.cyl(W.M.plasticWhite, 0.075, 0.075, 0.02, 0, 0.07, 0.075, Math.PI / 2, 0, 0, 20);
  F.tube(W.M.plasticBlack, [[-0.1, -0.23, 0], [-0.1, -0.8, 0], [-0.14, -1.3, 0.01]], 0.018, 10, 6);
  F.tube(W.M.alu, [[0.1, 0.23, 0], [0.1, 0.8, 0]], 0.02, 4, 6);
}

let patrons = 0;
/** Someone hunched over a counter with their back to the street (+z). */
export function patron(W, F, color = 0x1b1f28, lean = 0) {
  const n = patrons++;
  const female = n % 5 === 2;
  const rig = makePerson({
    female, top: color, outfit: ['suit', 'hoodie', 'coat', 'hoodie', 'suit', 'suit'][n % 6],
    hairStyle: female ? 'long' : n % 2 ? 'crop' : 'short', hairColor: n % 3, skin: n % 4, seed: 20 + n,
  });
  seat(rig, lean);
  bakePerson(F.child(0, 0, 0, Math.PI), rig);
}

export function stool(W, F, seat) {
  F.cyl(seat || W.M.plasticRed, 0.16, 0.16, 0.07, 0, 0.47, 0, 0, 0, 0, 20);
  F.cyl(W.M.chrome, 0.168, 0.168, 0.02, 0, 0.43, 0, 0, 0, 0, 20);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    rod(F, W.M.steel, [Math.cos(a) * 0.1, 0.43, Math.sin(a) * 0.1], [Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18], 0.012);
  }
  F.geo(new THREE.TorusGeometry(0.145, 0.007, 5, 24), W.M.steel, 0, 0.18, 0, Math.PI / 2);
}

export function posterPatch(W, F, x, y, z, n = 4, spread = 1) {
  for (let i = 0; i < n; i++) {
    const mat = std({ map: C.poster(), roughness: 0.35, transparent: false, alphaTest: 0.5 }, { wet: 0.5, grime: 0.6 });
    const w = rand(0.28, 0.46);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.414), mat);
    F.object(W.scene, m, x + (i - (n - 1) / 2) * 0.4 * spread + rand(-0.06, 0.06), y + rand(-0.16, 0.16), z + i * 0.0015, 0, 0, rand(-0.07, 0.07));
  }
}

/** Marks a spot for paint. The art itself goes on later, in graffiti.js. */
export function graffitiDecal(W, F, x, y, z, w = 1.8, h = 0.9, shutter = false) {
  C.graffiti().dispose(); // still drawn, so the street's dice fall the same way
  (W.graffiti ||= []).push({ F, x, y, z, w, h, shutter });
}

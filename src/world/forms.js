// Shapes for the upper city: floor outlines carried up into towers, sections
// swept along curves, and the steelwork, gardens and lamps that dress them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLASS, STEEL, LAMP, LEAF } from './glass.js';

const UP = new THREE.Vector3(0, 1, 0);
const colour = new THREE.Color();
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Collects every part of the upper city and merges it by neighbourhood. */
export class Skin {
  constructor() {
    this.chunks = new Map();
    this.triangles = 0;
  }

  add(geo, kind, { seed = 0, style = 0, w = 3.8, color = 0xffffff } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const count = p.count;
    const own = g.attributes.aF;
    const f = own ? new Float32Array(own.array) : new Float32Array(count * 2);
    const tan = new Float32Array(count * 3);
    const s = new Float32Array(count * 4);
    const c = new Float32Array(count * 3);
    colour.set(color);
    let cx = 0, cz = 0;
    for (let i = 0; i < count; i++) {
      // "along the facade" is up × normal
      let tx = n.getZ(i), tz = -n.getX(i);
      const len = Math.hypot(tx, tz);
      if (len < 1e-3) { tx = 1; tz = 0; } else { tx /= len; tz /= len; }
      tan.set([tx, 0, tz], i * 3);
      s.set([kind, seed, style, w], i * 4);
      c.set([colour.r, colour.g, colour.b], i * 3);
      if (!own) { f[i * 2] = p.getX(i) * tx + p.getZ(i) * tz; f[i * 2 + 1] = p.getY(i); }
      cx += p.getX(i);
      cz += p.getZ(i);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.array), 3));
    out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n.array), 3));
    out.setAttribute('aF', new THREE.BufferAttribute(f, 2));
    out.setAttribute('aTan', new THREE.BufferAttribute(tan, 3));
    out.setAttribute('aS', new THREE.BufferAttribute(s, 4));
    out.setAttribute('aC', new THREE.BufferAttribute(c, 3));
    cx /= count;
    cz /= count;
    const key = `${Math.floor(cz / 55)}:${cx < -22 ? 0 : cx < 0 ? 1 : cx < 22 ? 2 : 3}`;
    if (!this.chunks.has(key)) this.chunks.set(key, []);
    this.chunks.get(key).push(out);
    this.triangles += count / 3;
  }

  build(parent, material) {
    for (const list of this.chunks.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), material);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 1; // after the street, so hidden panes are never shaded
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
    this.chunks.clear();
  }
}

// ---- floor outlines (anticlockwise seen from above) ----------------------------

const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(-(i / n) * Math.PI * 2));
const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
/** e = 2 is an ellipse; higher values square it off. */
export const superPlan = (a, b, e = 4, n = 48) => ring(n, (t) => [a * pow(Math.cos(t), 2 / e), b * pow(Math.sin(t), 2 / e)]);
export const polyPlan = (r, sides, rot = 0) => ring(sides, (t) => [r * Math.cos(t + rot), r * Math.sin(t + rot)]);
/** Two arcs meeting in knife edges at ±a along x. */
export const lensPlan = (a, b, n = 48) => ring(n, (t) => [a * Math.cos(t), b * Math.sin(t) * Math.abs(Math.sin(t))]);
export const lobePlan = (r, lobes, depth, n = 60) => ring(n, (t) => {
  const k = r * (1 + depth * Math.cos(lobes * t));
  return [k * Math.cos(t), k * Math.sin(t)];
});
export const grow = (plan, d) => plan.map(([x, z]) => {
  const l = Math.hypot(x, z) || 1;
  return [x * (1 + d / l), z * (1 + d / l)];
});

// ---- bodies --------------------------------------------------------------------

/** World position of outline point (x, z) at height fraction t. */
export function placeAt(o, x, z, t, k = 1) {
  const s = (o.scale ? o.scale(t) : 1) * k;
  const a = o.turn ? o.turn(t) : 0;
  const [dx, dz] = o.shift ? o.shift(t) : [0, 0];
  return v3(
    o.x + (x * Math.cos(a) - z * Math.sin(a)) * s + dx,
    o.y0 + (o.y1 - o.y0) * t,
    o.z + (x * Math.sin(a) + z * Math.cos(a)) * s + dz,
  );
}

function toGeometry(pos, nrm, f) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(f, 2));
  return g;
}

/**
 * Carries an outline from y0 to y1, scaling, turning and shifting it on the way.
 * `sharp` lists outline points that stay creased; `jitter(i, j)` roughens facets.
 */
export function loft(o) {
  const { plan, levels = 24, flat = false, sharp = [], jitter, capTop = true, capBottom = true } = o;
  const n = plan.length;
  const arc = [0];
  for (let i = 0; i < n; i++) {
    const a = plan[i], b = plan[(i + 1) % n];
    arc.push(arc[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const grid = [];
  for (let j = 0; j <= levels; j++) grid.push(plan.map(([x, z], i) => placeAt(o, x, z, j / levels, jitter ? jitter(i, j) : 1)));
  const at = (i, j) => grid[j][(i + n) % n];
  const normalAt = (i, j, right) => {
    const k = (i + n) % n;
    let a = at(i - 1, j), b = at(i + 1, j);
    if (sharp.includes(k)) { if (right) b = at(i, j); else a = at(i, j); }
    const du = b.clone().sub(a);
    const dv = at(i, Math.min(j + 1, levels)).clone().sub(at(i, Math.max(j - 1, 0)));
    return du.cross(dv).normalize();
  };
  const pos = [], nrm = [], f = [];
  const push = (p, m, u, v) => {
    pos.push(p.x, p.y, p.z);
    nrm.push(m.x, m.y, m.z);
    f.push(u, v);
  };
  for (let j = 0; j < levels; j++) {
    for (let i = 0; i < n; i++) {
      const q = [[i, j, 0], [i + 1, j, 1], [i + 1, j + 1, 1], [i, j + 1, 0]];
      const P = q.map(([a, b]) => at(a, b));
      for (const tri of [[0, 1, 2], [0, 2, 3]]) {
        const face = flat ? P[tri[1]].clone().sub(P[tri[0]]).cross(P[tri[2]].clone().sub(P[tri[0]])).normalize() : null;
        for (const k of tri) {
          const [a, b, right] = q[k];
          push(P[k], face || normalAt(a, b, right), right ? arc[i + 1] : arc[i], P[k].y);
        }
      }
    }
  }
  const cap = (j, up) => {
    const r = grid[j];
    const c = r.reduce((s, p) => s.add(p), v3(0, 0, 0)).divideScalar(n);
    const m = v3(0, up ? 1 : -1, 0);
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n];
      for (const p of up ? [c, a, b] : [c, b, a]) push(p, m, p.x, p.z);
    }
  };
  if (capTop) cap(levels, true);
  if (capBottom) cap(0, false);
  return toGeometry(pos, nrm, f);
}

/** Carries a cross-section of [sideways, up] points along path(t). */
export function sweep({ path, section, steps = 40 }) {
  const pts = [], arc = [0];
  for (let j = 0; j <= steps; j++) {
    pts.push(path(j / steps));
    if (j) arc.push(arc[j - 1] + pts[j].distanceTo(pts[j - 1]));
  }
  const frames = pts.map((p, j) => {
    const fwd = pts[Math.min(j + 1, steps)].clone().sub(pts[Math.max(j - 1, 0)]).normalize();
    const side = fwd.clone().cross(UP).normalize();
    return { p, fwd, side, up: side.clone().cross(fwd).normalize() };
  });
  const n = section.length;
  const low = Math.min(...section.map((s) => s[1]));
  const at = (k, j) => {
    const fr = frames[j], [a, b] = section[(k + n) % n];
    return fr.p.clone().addScaledVector(fr.side, a).addScaledVector(fr.up, b);
  };
  const pos = [], nrm = [], f = [];
  for (let j = 0; j < steps; j++) {
    for (let k = 0; k < n; k++) {
      const q = [[k, j], [k + 1, j], [k + 1, j + 1], [k, j + 1]];
      const P = q.map(([a, b]) => at(a, b));
      const mid = P[0].clone().add(P[2]).multiplyScalar(0.5);
      const core = pts[j].clone().add(pts[j + 1]).multiplyScalar(0.5);
      const face = P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[1])).normalize();
      const flip = face.dot(mid.clone().sub(core)) < 0;
      if (flip) face.negate();
      // make the winding agree with the outward normal
      const wound = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).dot(face) >= 0;
      for (const i of wound ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
        const [a, b] = q[i];
        pos.push(P[i].x, P[i].y, P[i].z);
        nrm.push(face.x, face.y, face.z);
        const along = face.z * frames[b].fwd.x - face.x * frames[b].fwd.z >= 0 ? arc[b] : -arc[b];
        f.push(along, section[(a + n) % n][1] - low + 0.02);
      }
    }
  }
  return toGeometry(pos, nrm, f);
}

// ---- dressing ------------------------------------------------------------------

export function box(w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
}

/** A round bar from a to b. */
export function strut(a, b, r, r2 = r, seg = 8) {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), seg, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

export function tube(points, r, seg = points.length * 2, closed = false, radial = 5) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'centripetal'), seg, r, radial, closed);
}

/** A line of light following an outline at height fraction t. */
/** How hard an outline light burns: coloured ones keep some punch, pale ones are barely on. */
function glow(color) {
  const c = new THREE.Color(color);
  return Math.min(c.r, c.g, c.b) > 0.4 ? 0.22 : 0.46;
}

export function rim(S, o, t, color, { out = 0.15, r = 0.09, k = 3.5, style = 0, seed = 0 } = {}) {
  const pts = grow(o.plan, out).map(([x, z]) => placeAt(o, x, z, t));
  const curve = new THREE.CurvePath();
  for (let i = 0; i < pts.length; i++) curve.add(new THREE.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
  // a slim cove light, not an outline drawn round the building; white ones gentlest of all
  S.add(new THREE.TubeGeometry(curve, Math.max(32, pts.length), r * 0.6, 3, true), LAMP, { color, w: k * glow(color), style, seed });
}

/** A line of light running up the body along outline point i. */
export function edge(S, o, i, color, { out = 0.12, r = 0.1, k = 3, style = 0, seed = 0, steps = 22 } = {}) {
  const [x, z] = grow([o.plan[i]], out)[0];
  const pts = Array.from({ length: steps + 1 }, (_, j) => placeAt(o, x, z, j / steps));
  S.add(tube(pts, r * 0.65, steps, false, 3), LAMP, { color, w: k * glow(color), style, seed });
}

/** A projecting steel collar around the body. */
export function belt(S, o, t, { out = 0.45, h = 0.45, color = 0x6a7488 } = {}) {
  const dt = h / (o.y1 - o.y0);
  S.add(loft({ ...o, plan: grow(o.plan, out), y0: o.y0 + (o.y1 - o.y0) * t, y1: o.y0 + (o.y1 - o.y0) * t + h, levels: 1,
    scale: () => (o.scale ? o.scale(t) : 1), turn: () => (o.turn ? o.turn(t + dt / 2) : 0), shift: () => (o.shift ? o.shift(t) : [0, 0]), jitter: null }), STEEL, { color });
}

export function beacon(S, x, y, z, seed, color = 0xff2a18) {
  S.add(new THREE.SphereGeometry(0.42, 8, 6).translate(x, y, z), LAMP, { color, w: 11, style: 1, seed });
}

export function spire(S, x, y, z, h, seed, r = 0.45) {
  S.add(strut(v3(x, y, z), v3(x, y + h, z), r, 0.06, 6), STEEL, { color: 0x8a94a8 });
  for (let i = 1; i < 4; i++) S.add(new THREE.TorusGeometry(r * (3.2 - i * 0.6), 0.07, 4, 16).rotateX(Math.PI / 2).translate(x, y + h * (i * 0.19), z), STEEL, { color: 0x9aa4b8 });
  beacon(S, x, y + h + 0.2, z, seed);
}

const leafBall = (r, rnd) => {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position;
  const bend = [rnd() * 9, rnd() * 9, rnd() * 9];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // the same corner always moves the same way, so the ball stays closed
    const k = 1 + 0.38 * Math.sin((x * 5.1) / r + bend[0]) * Math.sin((y * 4.3) / r + bend[1]) + 0.22 * Math.sin((z * 7.7) / r + bend[2]);
    p.setXYZ(i, x * k, y * k * 0.82, z * k);
  }
  g.computeVertexNormals();
  return g;
};

export function tree(S, x, y, z, size, rnd, light = 0xffb45a) {
  S.add(strut(v3(x, y, z), v3(x, y + size, z), size * 0.09, size * 0.05, 5), STEEL, { color: 0x30221a });
  for (let i = 0; i < 3; i++) {
    const g = leafBall(size * (0.42 + rnd() * 0.3), rnd);
    S.add(g.translate(x + (rnd() - 0.5) * size, y + size * (0.9 + rnd() * 0.65), z + (rnd() - 0.5) * size), LEAF, { color: light });
  }
}

/** Planting around the edge of a terrace, spilling a little over the side. */
export function garden(S, o, t, rnd, { count = 12, inset = -0.4, size = 1.6, light = 0xffb45a } = {}) {
  const pts = grow(o.plan, inset);
  const step = Math.max(1, Math.floor(pts.length / count));
  for (let i = 0; i < pts.length; i += step) {
    const p = placeAt(o, pts[i][0], pts[i][1], t);
    tree(S, p.x, p.y, p.z, size * (0.6 + rnd() * 0.7), rnd, light);
    if (rnd() < 0.5) {
      const hang = leafBall(size * 0.35, rnd);
      const q = placeAt(o, pts[i][0] * 1.1, pts[i][1] * 1.1, t);
      S.add(hang.scale(1, 2.2, 1).translate(q.x, q.y - size * 0.6, q.z), LEAF, { color: light });
    }
  }
}

export { GLASS, STEEL, LAMP, LEAF };

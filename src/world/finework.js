// The small stuff that makes a tower look built, not drawn: every glazing bar
// standing proud of the glass, its fixing brackets, sunshades, balconies with
// planting, the window cleaners' cradle, and the equipment crowding each roof.
// All of it is the sort of thing a real building carries.
import * as THREE from 'three';
import { mulberry32 } from '../core/utils.js';
import { shared } from '../core/materials.js';
import { canvas, toTexture, vText, GOTHIC, MINCHO } from '../core/canvas.js';
import { placeAt, v3 } from './forms.js';
import { GLASS, STEEL, LAMP, LEAF, CURTAIN } from './glass.js';

const rnd = mulberry32(70923); // its own dice
const between = (a, b) => a + (b - a) * rnd();
const oneOf = (list) => list[Math.floor(rnd() * list.length)];
const UP = v3(0, 1, 0);
const TAU = Math.PI * 2;

/** Thousands of small boxes poured into one geometry. */
export class Parts {
  constructor() {
    this.pos = [];
    this.nrm = [];
  }

  /** A box centred on c with its edges along the right-handed unit axes x, y, z. */
  box(c, x, y, z, w, h, d) {
    const axes = [x, y, z], half = [w / 2, h / 2, d / 2];
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3, v = (a + 2) % 3;
      for (const s of [1, -1]) {
        const A = axes[a], U = axes[u], V = axes[v];
        const corner = (i, j) => [
          c.x + A.x * half[a] * s + U.x * half[u] * i + V.x * half[v] * j,
          c.y + A.y * half[a] * s + U.y * half[u] * i + V.y * half[v] * j,
          c.z + A.z * half[a] * s + U.z * half[u] * i + V.z * half[v] * j,
        ];
        const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
        for (const i of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
          this.pos.push(q[i][0], q[i][1], q[i][2]);
          this.nrm.push(A.x * s, A.y * s, A.z * s);
        }
      }
    }
  }

  /** A bar from a to b: `d` deep toward n, `w` thick the other way. */
  bar(a, b, n, w, d = w) {
    const y = b.clone().sub(a);
    const len = y.length();
    if (len < 0.02) return;
    y.divideScalar(len);
    const z = n.clone().addScaledVector(y, -n.dot(y));
    if (z.lengthSq() < 1e-6) z.set(1, 0, 0).addScaledVector(y, -y.x);
    z.normalize();
    this.box(a.clone().add(b).multiplyScalar(0.5), y.clone().cross(z), y, z, w, len, d);
  }

  /** An upright box at p, facing n. */
  at(p, n, w, h, d) {
    this.box(p, UP.clone().cross(n).normalize(), UP, n, w, h, d);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    return g;
  }
}

/** Points every `spacing` metres round an outline, lined up with the panes. */
function samples(o, spacing) {
  const out = [];
  let next = 0;
  const { plan } = o;
  for (let i = 0; i < plan.length; i++) {
    const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % plan.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-4) continue;
    for (; next < len; next += spacing) {
      out.push({ x: ax + ((bx - ax) * next) / len, z: az + ((bz - az) * next) / len, nx: -(bz - az) / len, nz: (bx - ax) / len });
    }
    next -= len;
  }
  return out;
}

const frac = (o, y) => Math.min(1, Math.max(0, (y - o.y0) / (o.y1 - o.y0)));
/** World point on a body's skin at height y, pushed `out` from the glass. */
const skin = (o, s, y, out = 0) => placeAt(o, s.x + s.nx * out, s.z + s.nz * out, frac(o, y));
const facing = (o, s, y) => {
  const a = o.turn ? o.turn(frac(o, y)) : 0;
  return v3(s.nx * Math.cos(a) - s.nz * Math.sin(a), 0, s.nx * Math.sin(a) + s.nz * Math.cos(a)).normalize();
};

/** Runs of `span` neighbouring points that look toward the street. */
function streetRun(o, list, toStreet, y, span) {
  const good = list.map((_, i) => i).filter((i) => facing(o, list[i], y).dot(toStreet) > 0.35);
  const from = good.length ? oneOf(good) : Math.floor(rnd() * list.length);
  return Array.from({ length: span + 1 }, (_, k) => list[(from + k) % list.length]);
}

// ---- parts shared by both kinds of tower ----------------------------------------

/** A balcony: slab, glass-rail posts, two handrails, planters, a lamp underneath. */
function balcony(kit, o, run, y, depth = 1.35) {
  for (let k = 0; k + 1 < run.length; k++) {
    const a = run[k], b = run[k + 1];
    const edge = (s, out, lift) => skin(o, s, y, out).add(v3(0, lift, 0));
    if (edge(a, 0, 0).distanceTo(edge(b, 0, 0)) > 4) continue;
    kit.slab.bar(edge(a, depth / 2, 0), edge(b, depth / 2, 0), UP, depth, 0.17);
    for (const lift of [0.62, 1.13]) kit.rail.bar(edge(a, depth - 0.04, lift), edge(b, depth - 0.04, lift), UP, 0.075, 0.06);
    const n = facing(o, a, y);
    kit.rail.bar(edge(a, depth - 0.04, 0.05), edge(a, depth - 0.04, 1.13), n, 0.055);
    const mid = edge(a, depth - 0.04, 0.05).lerp(edge(b, depth - 0.04, 0.05), 0.5);
    kit.rail.bar(mid, mid.clone().add(v3(0, 1.06, 0)), n, 0.03);
    kit.warm.bar(edge(a, depth - 0.2, -0.12), edge(b, depth - 0.2, -0.12), UP, 0.07, 0.04);
    const p = edge(a, depth - 0.38, 0.27).lerp(edge(b, depth - 0.38, 0.27), 0.5);
    if (rnd() < 0.75) {
      kit.dark.at(p, n, 0.95, 0.36, 0.38);
      for (let i = 0; i < 3; i++) kit.leaves.push({ p: p.clone().add(v3(between(-0.32, 0.32), between(0.27, 0.46), between(-0.12, 0.12))), r: between(0.17, 0.36) });
    } else {
      // a table and two chairs
      kit.rail.at(p.clone().add(v3(0, 0.38, 0)), n, 0.62, 0.05, 0.5);
      kit.dark.at(p.clone().add(v3(0, 0.13, 0)), n, 0.07, 0.5, 0.07);
      for (const side of [-1, 1]) {
        const c = p.clone().addScaledVector(UP.clone().cross(n), side * 0.55);
        kit.dark.at(c, n, 0.34, 0.07, 0.34);
        kit.dark.at(c.clone().add(v3(0, 0.28, 0)).addScaledVector(n, -0.15), n, 0.34, 0.5, 0.05);
      }
    }
  }
}

/** The window cleaners' cradle, two people in it, hung from arms on the roof. */
function cradle(kit, o, run, y, top) {
  const a = run[0], b = run[run.length - 1];
  const hang = (s, h) => skin(o, s, h, 1.15);
  const ends = [hang(a, y), hang(b, y)];
  if (ends[0].distanceTo(ends[1]) > 6) return;
  const n = facing(o, a, y);
  for (const s of [a, b]) {
    const head = hang(s, top).add(v3(0, 1.5, 0));
    kit.rail.bar(skin(o, s, top, -1.1).add(v3(0, 1.5, 0)), head, UP, 0.16, 0.2);
    kit.rail.bar(skin(o, s, top, -0.5).add(v3(0, 0.4, 0)), skin(o, s, top, -0.5).add(v3(0, 1.5, 0)), n, 0.18);
    kit.dark.bar(head, hang(s, y).add(v3(0, 1.1, 0)), n, 0.035);
  }
  const lift = (p, h) => p.clone().add(v3(0, h, 0));
  kit.slab.bar(ends[0], ends[1], UP, 0.75, 0.12);
  for (const h of [0.55, 1.1]) kit.rail.bar(lift(ends[0], h), lift(ends[1], h), UP, 0.06, 0.05);
  for (let k = 0; k <= 4; k++) {
    const p = ends[0].clone().lerp(ends[1], k / 4);
    kit.rail.bar(p, lift(p, 1.1), n, 0.05);
  }
  for (const k of [0.3, 0.72]) {
    const p = ends[0].clone().lerp(ends[1], k);
    kit.dark.at(lift(p, 0.45), n, 0.17, 0.8, 0.2);
    kit.vest.at(lift(p, 1.1), n, 0.42, 0.6, 0.27);
    kit.dark.at(lift(p, 1.57), n, 0.22, 0.24, 0.22);
    kit.warm.at(lift(p, 1.68).addScaledVector(n, 0.12), n, 0.09, 0.06, 0.04);
  }
}

/** Cooling units, ducts, tanks, aerials and a guard rail. */
function roofKit(kit, o, y, level) {
  const list = samples(o, 1.35);
  const centre = placeAt(o, 0, 0, 1);
  const on = (k, j) => {
    const s = list[j % list.length];
    return placeAt(o, s.x * k, s.z * k, 1).setY(y);
  };
  const pick = () => Math.floor(rnd() * list.length);
  list.forEach((s, i) => {
    const p = on(0.95, i), q = on(0.95, i + 1);
    if (p.distanceTo(q) > 4) return;
    kit.rail.bar(p, p.clone().add(v3(0, 1.15, 0)), facing(o, s, o.y1), 0.06);
    for (const h of [0.6, 1.15]) kit.rail.bar(p.clone().add(v3(0, h, 0)), q.clone().add(v3(0, h, 0)), UP, 0.055, 0.05);
  });
  for (let i = 0; i < (level > 1 ? 9 : 4); i++) {
    const p = on(between(0.1, 0.68), pick());
    const n = v3(Math.cos(i * 2.4), 0, Math.sin(i * 2.4));
    const w = between(0.7, 1.6), h = between(0.45, 1.25);
    kit.slab.at(p.clone().add(v3(0, h / 2 + 0.18, 0)), n, w, h, w * 0.75);
    for (const sx of [-0.4, 0.4]) for (const sz of [-0.28, 0.28]) {
      kit.dark.at(p.clone().add(v3(0, 0.1, 0)).addScaledVector(UP.clone().cross(n), sx * w).addScaledVector(n, sz * w), n, 0.09, 0.2, 0.09);
    }
    // louvres on one side, a fan guard on top
    for (let k = 0; k < 5; k++) kit.dark.at(p.clone().add(v3(0, 0.28 + (k * h) / 5.5, 0)).addScaledVector(n, w * 0.385), n, w * 0.82, 0.05, 0.03);
    for (let k = 0; k < 3; k++) kit.dark.box(p.clone().add(v3(0, h + 0.22, 0)), v3(Math.cos((k * TAU) / 6), 0, Math.sin((k * TAU) / 6)), UP, v3(-Math.sin((k * TAU) / 6), 0, Math.cos((k * TAU) / 6)), w * 0.62, 0.05, 0.07);
    // a duct running off toward the core
    const to = centre.clone().setY(y + 0.35).lerp(p.clone().setY(y + 0.35), between(0.15, 0.5));
    kit.slab.bar(p.clone().setY(y + 0.35), to, UP, 0.3, 0.26);
  }
  for (let i = 0; i < (level > 1 ? 6 : 2); i++) {
    const p = on(between(0.2, 0.8), pick());
    const h = between(2.2, 6.5);
    kit.rail.bar(p, p.clone().add(v3(0, h, 0)), v3(1, 0, 0), 0.09);
    for (let k = 1; k <= 3; k++) {
      const c = p.clone().add(v3(0, h * (0.45 + k * 0.17), 0));
      const dir = v3(Math.cos(i * 1.9), 0, Math.sin(i * 1.9));
      const half = 0.55 - k * 0.12;
      kit.rail.bar(c.clone().addScaledVector(dir, -half), c.clone().addScaledVector(dir, half), UP, 0.05);
      for (const e of [-half, half]) kit.slab.at(c.clone().addScaledVector(dir, e), dir, 0.11, 0.42, 0.07);
    }
    if (i % 2 === 0) kit.red.push(p.clone().add(v3(0, h + 0.15, 0)));
  }
  for (let i = 0; i < 3; i++) {
    const p = on(between(0.3, 0.7), pick());
    kit.tanks.push({ p, r: between(0.35, 0.7), h: between(0.7, 1.5) });
  }
}

const newKit = () => ({ steel: new Parts(), slab: new Parts(), rail: new Parts(), dark: new Parts(), vest: new Parts(), warm: new Parts(), leaves: [], red: [], tanks: [] });

// ---- the silver towers ----------------------------------------------------------

// their shader's kinds
const G_METAL = 1, G_LIGHT = 2, G_BEACON = 3, G_PLANT = 4;

/** Cuts a flat face with a plane and returns the two ends of the cut. */
function cut(points, measure, value) {
  const hits = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const fa = measure(a) - value, fb = measure(b) - value;
    if (fa < 0 !== fb < 0) hits.push(a.clone().lerp(b, fa / (fa - fb)));
  }
  return hits.length >= 2 ? hits : null;
}

/** Floor ledges, mullions and brackets across one flat facet. */
function gridFace(kit, { points, cx, cz, floor, bay }, level) {
  const n = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
  const mid = points.reduce((s, p) => s.add(p), v3(0, 0, 0)).divideScalar(points.length);
  if (n.x * (mid.x - cx) + n.z * (mid.z - cz) < 0) n.negate();
  const T = v3(n.z, 0, -n.x).normalize();
  const across = (p) => p.dot(T), up = (p) => p.y;
  const range = (f) => [Math.min(...points.map(f)), Math.max(...points.map(f))];
  const stepY = level > 1 ? floor : floor * 2, stepU = level > 1 ? bay : bay * 2;
  const proud = (p, d) => p.clone().addScaledVector(n, d);
  const [y0, y1] = range(up);
  const [u0, u1] = range(across);
  for (let y = Math.ceil(y0 / stepY) * stepY; y < y1; y += stepY) {
    const c = cut(points, up, y);
    if (!c) continue;
    kit.steel.bar(proud(c[0], 0.07), proud(c[1], 0.07), n, 0.1, 0.15);
    if (level < 2) continue;
    // a bracket wherever a mullion crosses, and a shade slung under every third floor
    const [a, b] = across(c[0]) < across(c[1]) ? c : [c[1], c[0]];
    const span = across(b) - across(a);
    for (let u = Math.ceil(across(a) / bay) * bay; u < across(b); u += bay) {
      kit.steel.at(proud(a.clone().lerp(b, (u - across(a)) / span), 0.19), v3(n.x, 0, n.z).normalize(), 0.16, 0.14, 0.12);
    }
    if (Math.round(y / floor) % 3 === 0 && span > 1) {
      for (const [out, drop] of [[0.28, 0.62], [0.47, 0.66], [0.66, 0.7]]) kit.rail.bar(proud(a, out).setY(y - drop), proud(b, out).setY(y - drop), UP, 0.12, 0.03);
    }
  }
  for (let u = Math.ceil(u0 / stepU) * stepU; u < u1; u += stepU) {
    const c = cut(points, across, u);
    if (c) kit.steel.bar(proud(c[0], 0.07), proud(c[1], 0.07), n, level > 1 ? 0.065 : 0.12, 0.15);
  }
}

/** Fine detail for one silver tower: `R.bodies` and `R.faces` say what it is made of. */
export function outfitGlass(R, t, level) {
  const bodies = R.bodies.splice(0), faces = R.faces.splice(0);
  if (!level) return;
  const kit = newKit();
  const toStreet = v3(-Math.sign(t.x), 0, 0.35).normalize();
  const top = bodies.reduce((a, b) => (!a || b.o.y1 > a.o.y1 ? b : a), null);
  let hung = false;
  // towers that stand flush with the shop fronts have a glass lift up the street face: keep its path empty
  const inLift = (q) => Math.abs(q.x) < 5.8 && Math.abs(q.z - t.z - 2.5) < 2.3 && q.y < t.y0 + 31;
  const free = (o, run, y) => run.every((s) => !inLift(skin(o, s, y, 1.3)));

  for (const body of bodies) {
    const { o, floor, bay, roof } = body;
    const H = o.y1 - o.y0;
    if (H < 3) continue;
    const list = samples(o, level > 1 ? bay : bay * 2);
    const straight = !o.turn && !o.scale && !o.shift;
    const rise = straight ? 1 : Math.max(2, Math.ceil(H / 4.5));
    const floors = [];
    for (let y = Math.ceil((o.y0 + 0.5) / floor) * floor; y < o.y1 - 0.5; y += floor) floors.push(y);

    // mullions the whole way up
    for (const s of list) {
      for (let j = 0; j < rise; j++) {
        const a = o.y0 + (H * j) / rise, b = o.y0 + (H * (j + 1)) / rise;
        kit.steel.bar(skin(o, s, a, 0.08), skin(o, s, b, 0.08), facing(o, s, (a + b) / 2), level > 1 ? 0.065 : 0.12, 0.17);
      }
    }
    const shaded = rnd() < 0.8;
    floors.forEach((y, j) => {
      if (level < 2 && j % 2) return;
      for (let i = 0; i < list.length; i++) {
        const s = list[i], next = list[(i + 1) % list.length];
        const a = skin(o, s, y, 0.07), b = skin(o, next, y, 0.07);
        if (a.distanceTo(b) > 6) continue;
        const n = facing(o, s, y);
        kit.steel.bar(a, b, n, 0.1, 0.16);
        if (level < 2) continue;
        kit.steel.at(skin(o, s, y, 0.2), n, 0.16, 0.14, 0.12);
        // sunshades: three blades on arms, in bands, on the side facing the street
        if (shaded && j % 5 < 2 && n.dot(toStreet) > 0.45 && free(o, [s, next], y + 2.9)) {
          for (const [out, dy] of [[0.28, 2.95], [0.48, 2.91], [0.68, 2.87]]) kit.rail.bar(skin(o, s, y + dy, out), skin(o, next, y + dy, out), UP, 0.12, 0.03);
          if (i % 2 === 0) kit.steel.bar(skin(o, s, y + 2.95, 0.04), skin(o, s, y + 2.86, 0.76), UP, 0.05, 0.08);
        }
      }
    });

    if (level > 1) {
      for (let j = 3 + Math.floor(rnd() * 3); j < floors.length - 1; j += 4 + Math.floor(rnd() * 3)) {
        const run = streetRun(o, list, toStreet, floors[j], 3 + Math.floor(rnd() * 3));
        if (free(o, run, floors[j])) balcony(kit, o, run, floors[j]);
      }
      if (!hung && !o.shift && H > 18) {
        const y = o.y0 + H * between(0.3, 0.6);
        const run = streetRun(o, list, toStreet, y, 2);
        if (free(o, run, y)) {
          cradle(kit, o, run, y, o.y1);
          hung = true;
        }
      }
    }
    for (const k of [0.34, 0.67, 1]) {
      for (let i = 0; i < 3; i++) kit.red.push(skin(o, list[Math.floor((i * list.length) / 3)], o.y0 + H * k, 0.34));
    }
    if (level > 1 || body === top) roofKit(kit, o, roof, level);
  }
  for (const face of faces) gridFace(kit, face, level);

  const metal = (parts, seed) => parts.pos.length && R.add(parts.geometry(), G_METAL, { seed });
  metal(kit.steel, 2);
  metal(kit.slab, 9);
  metal(kit.rail, 17);
  metal(kit.dark, 31);
  metal(kit.vest, 4);
  if (kit.warm.pos.length) R.add(kit.warm.geometry(), G_LIGHT, { base: 1.8 });
  for (const { p, r } of kit.leaves) R.add(leafClump(r).translate(p.x, p.y, p.z), G_PLANT, { seed: r * 40 });
  kit.red.forEach((p, i) => R.add(new THREE.OctahedronGeometry(0.13, 0).translate(p.x, p.y, p.z), G_BEACON, { base: 7, seed: i * 0.13 }));
  for (const { p, r, h } of kit.tanks) {
    R.add(new THREE.CylinderGeometry(r, r, h, 14).translate(p.x, p.y + h / 2 + 0.3, p.z), G_METAL, { seed: r });
    R.add(new THREE.ConeGeometry(r * 1.08, r * 0.45, 14).translate(p.x, p.y + h + 0.3 + r * 0.22, p.z), G_METAL, { seed: h });
    for (const k of [0.25, 0.75]) R.add(new THREE.TorusGeometry(r * 1.02, 0.035, 4, 18).rotateX(Math.PI / 2).translate(p.x, p.y + 0.3 + h * k, p.z), G_METAL);
  }
}

/** A small bush: a few dozen single leaves, each facing its own way. */
function leafClump(r) {
  const pos = [], nrm = [];
  const n = v3(0, 0, 0), a = v3(0, 0, 0), b = v3(0, 0, 0), p = v3(0, 0, 0);
  for (let i = 0; i < 34; i++) {
    p.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(r * 1.15 * Math.cbrt(rnd()));
    n.set(rnd() - 0.5, rnd() * 0.8, rnd() - 0.5).normalize();
    a.crossVectors(n, Math.abs(n.y) > 0.9 ? v3(1, 0, 0) : UP).normalize().applyAxisAngle(n, rnd() * TAU);
    b.crossVectors(n, a);
    const len = r * between(0.34, 0.6);
    const q = [
      p.clone().addScaledVector(a, len), p.clone().addScaledVector(b, len * 0.45),
      p.clone().addScaledVector(a, -len * 0.7), p.clone().addScaledVector(b, -len * 0.45),
    ];
    for (const j of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
      const side = pos.length % 36 < 18 ? 1 : -1;
      pos.push(q[j].x, q[j].y, q[j].z);
      nrm.push(n.x * side, n.y * side, n.z * side);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

// ---- the neon towers ------------------------------------------------------------

// eight signs, painted once into one sheet: [words, ink, ground, serif]
const SIGNS = [
  ['カラオケ館', '#ff5aa8', '#1c0612', false], ['麻雀倶楽部', '#5ee6ff', '#04141c', true],
  ['空中酒場', '#ffb53a', '#1a0e02', true], ['ホテル雲海', '#58ffc4', '#031610', false],
  ['寿司天国', '#fff1dc', '#8a0c10', true], ['電脳質屋', '#ff5034', '#150403', false],
  ['天上温泉', '#e6f2ff', '#0a1c52', true], ['喫茶月光', '#c49aff', '#110620', false],
];
const faces = []; // every sign face on every tower, drawn together at the end
let nextSign = 0;

/** A vertical shop sign hung off the glass: a dark box, lit lettering, a neon edge. */
function sign(kit, S, p, n) {
  const which = (nextSign += 3) % SIGNS.length; // neighbours never match
  const [words, ink] = SIGNS[which];
  const w = between(0.75, 1.15);
  const h = w * words.length * 0.96;
  const side = UP.clone().cross(n).normalize();
  const c = p.clone().addScaledVector(n, 0.6);
  kit.dark.at(c, n, w + 0.2, h + 0.2, 0.2);
  for (const dy of [-h / 2 + 0.2, h / 2 - 0.2]) kit.rail.bar(p.clone().add(v3(0, dy, 0)), c.clone().add(v3(0, dy, 0)), UP, 0.07);
  faces.push({ c: c.clone().addScaledVector(n, 0.115), side, w, h, which, length: words.length });
  const edge = new Parts();
  const face = c.clone().addScaledVector(n, 0.12);
  for (const x of [-(w + 0.12) / 2, (w + 0.12) / 2]) edge.at(face.clone().addScaledVector(side, x), n, 0.05, h + 0.14, 0.04);
  for (const y of [-(h + 0.12) / 2, (h + 0.12) / 2]) edge.at(face.clone().add(v3(0, y, 0)), n, w + 0.16, 0.05, 0.04);
  S.add(edge.geometry(), LAMP, { color: new THREE.Color(ink).getHex(), w: 3.4 });
}

/** One mesh carrying the lettering of every hung sign. */
export function signLettering() {
  const [c, g] = canvas(1024, 768);
  SIGNS.forEach(([words, ink, ground, serif], i) => {
    const x = i * 128;
    g.fillStyle = ground;
    g.fillRect(x, 0, 128, words.length * 128);
    g.fillStyle = ink;
    g.shadowColor = ink;
    g.shadowBlur = 12;
    vText(g, words, x + 64, 12, words.length * 128 - 12, 104, serif ? MINCHO : GOTHIC, 900);
    g.shadowBlur = 0;
  });
  const pos = [], uv = [];
  for (const { c: m, side, w, h, which, length } of faces.splice(0)) {
    const corner = (sx, sy) => [m.x + side.x * sx * w / 2, m.y + sy * h / 2, m.z + side.z * sx * w / 2];
    const u0 = which / 8, u1 = (which + 1) / 8, v0 = 1 - (length * 128) / 768;
    const q = [[corner(-1, -1), u0, v0], [corner(1, -1), u1, v0], [corner(1, 1), u1, 1], [corner(-1, 1), u0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...q[i][0]);
      uv.push(q[i][1], q[i][2]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { tSign: { value: toTexture(c) }, uTime: shared.uTime, uAnime: shared.uAnime },
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tSign; uniform float uTime, uAnime; varying vec2 vUv; varying vec3 vW;
      void main(){
        float dist = length(vW - cameraPosition);
        // fine LED rows, seen only from close by
        float rows = mix(1.0, 0.72 + 0.28 * step(0.3, fract(vW.y * 14.0)), clamp(1.4 - fwidth(vW.y * 14.0) * 2.5, 0.0, 1.0) * (1.0 - uAnime));
        vec3 col = texture2D(tSign, vUv).rgb * mix(2.1, 1.15, uAnime) * rows;
        vec3 haze = vec3(0.060, 0.034, 0.064);
        gl_FragColor = vec4(mix(col, haze, 1.0 - exp(-max(dist - 40.0, 0.0) * 0.0030)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}

/** A glazed room jutting out of the wall. */
function bay(kit, S, p, n, accent, seed) {
  const w = between(1.6, 2.8), h = between(2.2, 3.4), d = between(0.7, 1.3);
  const c = p.clone().addScaledVector(n, d / 2);
  const room = new Parts();
  room.at(c, n, w, h, d);
  S.add(room.geometry(), GLASS, { style: CURTAIN, color: accent, seed, w: h });
  for (const dy of [-h / 2, h / 2]) kit.slab.at(c.clone().add(v3(0, dy, 0)), n, w + 0.22, 0.14, d + 0.18);
  const side = UP.clone().cross(n).normalize();
  for (const x of [-w / 2, w / 2]) kit.rail.at(c.clone().addScaledVector(side, x).addScaledVector(n, d / 2), n, 0.09, h, 0.09);
  kit.warm.at(c.clone().add(v3(0, -h / 2 - 0.12, 0)).addScaledVector(n, d / 2), n, w, 0.05, 0.05);
  // struts underneath
  for (const x of [-w * 0.38, w * 0.38]) {
    const foot = p.clone().addScaledVector(side, x).add(v3(0, -h / 2 - 0.9, 0));
    kit.rail.bar(foot, c.clone().addScaledVector(side, x).addScaledVector(n, d * 0.3).add(v3(0, -h / 2, 0)), n, 0.08);
  }
}

/** A caged service ladder. */
function ladder(kit, o, s, from, to) {
  for (let y = from; y < to; y += 0.45) {
    const n = facing(o, s, y);
    const side = UP.clone().cross(n).normalize().multiplyScalar(0.27);
    const p = skin(o, s, y, 0.62), q = skin(o, s, Math.min(to, y + 0.45), 0.62);
    for (const k of [-1, 1]) kit.rail.bar(p.clone().addScaledVector(side, k), q.clone().addScaledVector(side, k), n, 0.05);
    kit.rail.bar(p.clone().sub(side), p.clone().add(side), UP, 0.035);
    if (Math.round(y / 0.45) % 4 === 0) {
      const hoop = [p.clone().sub(side), p.clone().sub(side).addScaledVector(n, 0.5), p.clone().add(side).addScaledVector(n, 0.5), p.clone().add(side)];
      for (let i = 0; i < 3; i++) kit.rail.bar(hoop[i], hoop[i + 1], UP, 0.045);
    }
  }
}

/** Fine detail for one neon tower, from the bodies remembered while it was built. */
export function outfitNeon(S, t, level) {
  const kit = newKit();
  const toStreet = v3(-Math.sign(t.x), 0, 0.35).normalize();
  let top = null;
  let hung = false;
  for (const { o, floor } of t.bodies || []) {
    const H = o.y1 - o.y0;
    if (H < 5 || o.jitter) continue;
    if (!top || o.y1 > top.y1) top = o;
    const list = samples(o, level > 1 ? 1.8 : 3.6);
    if (list.length < 6) continue;
    const anywhere = () => {
      const y = o.y0 + between(0.06, 0.94) * H;
      const s = rnd() < 0.7 ? streetRun(o, list, toStreet, y, 0)[0] : oneOf(list);
      return { y, s, p: skin(o, s, y, 0.08), n: facing(o, s, y) };
    };
    const rise = !o.turn && !o.scale && !o.shift ? 1 : Math.max(2, Math.ceil(H / 4.5));
    for (const s of list) {
      for (let j = 0; j < rise; j++) {
        const a = o.y0 + (H * j) / rise, b = o.y0 + (H * (j + 1)) / rise;
        kit.steel.bar(skin(o, s, a, 0.07), skin(o, s, b, 0.07), facing(o, s, (a + b) / 2), level > 1 ? 0.06 : 0.12, 0.14);
      }
    }
    if (level > 1) {
      // the floors between the heavier ledges, and the brackets that hold them
      let j = 0;
      for (let y = floor; y < H - 0.6; y += floor, j++) {
        for (let i = 0; i < list.length; i++) {
          const a = skin(o, list[i], o.y0 + y, 0.07), b = skin(o, list[(i + 1) % list.length], o.y0 + y, 0.07);
          if (a.distanceTo(b) > 6) continue;
          if (j % 2 === 0) kit.steel.bar(a, b, facing(o, list[i], o.y0 + y), 0.07, 0.13);
          kit.slab.at(skin(o, list[i], o.y0 + y, 0.17), facing(o, list[i], o.y0 + y), 0.13, 0.12, 0.1);
        }
      }
    }
    const scale = level > 1 ? 1 : 0.4;
    for (let i = 0; i < Math.ceil((H / 4.5) * scale); i++) {
      const y = o.y0 + between(0.08, 0.92) * H;
      balcony(kit, o, streetRun(o, list, toStreet, y, 1 + Math.floor(rnd() * 3)), y, between(0.9, 1.4));
    }
    for (let i = 0; i < Math.ceil((H / 8) * scale); i++) {
      const q = anywhere();
      bay(kit, S, q.p, q.n, t.accent, t.seed + i * 1.7);
    }
    for (let i = 0; i < Math.ceil((H / 9) * scale); i++) {
      const q = anywhere();
      sign(kit, S, q.p, q.n);
    }
    if (level > 1) {
      for (let i = 0; i < 2; i++) {
        const y = o.y0 + H * between(0.05, 0.45);
        ladder(kit, o, streetRun(o, list, toStreet, y, 0)[0], y, Math.min(o.y1, y + H * between(0.25, 0.5)));
      }
      // loose runs of cable sagging from floor to floor
      for (let i = 0; i < H / 5; i++) {
        const a = anywhere();
        const j = list.indexOf(a.s);
        const b = list[(j + 2 + Math.floor(rnd() * 3)) % list.length];
        const end = skin(o, b, a.y + between(-3, 3), 0.5);
        const start = a.p.clone().addScaledVector(a.n, 0.4);
        if (start.distanceTo(end) > 9) continue;
        let last = start;
        for (let k = 1; k <= 6; k++) {
          const u = k / 6;
          const next = start.clone().lerp(end, u).add(v3(0, -Math.sin(Math.PI * u) * 0.9, 0));
          kit.dark.bar(last, next, a.n, 0.045);
          last = next;
        }
      }
      // vent hoods with a pipe elbow
      for (let i = 0; i < H / 4; i++) {
        const q = anywhere();
        kit.slab.at(q.p.clone().addScaledVector(q.n, 0.22), q.n, 0.55, 0.38, 0.44);
        kit.dark.at(q.p.clone().addScaledVector(q.n, 0.45), q.n, 0.45, 0.24, 0.03);
        kit.rail.bar(q.p.clone().addScaledVector(q.n, 0.2).add(v3(0, -0.2, 0)), q.p.clone().addScaledVector(q.n, 0.2).add(v3(0, -between(0.8, 2.6), 0)), q.n, 0.14);
      }
      if (!hung && !o.shift && H > 18) {
        const y = o.y0 + H * between(0.4, 0.7);
        cradle(kit, o, streetRun(o, list, toStreet, y, 2), y, o.y1);
        hung = true;
      }
    }
  }
  if (top) roofKit(kit, top, top.y1 + 0.05, level);

  const metal = (parts, color) => parts.pos.length && S.add(parts.geometry(), STEEL, { color });
  metal(kit.steel, 0x8d99ad);
  metal(kit.slab, 0xaab6c8);
  metal(kit.rail, 0xc0cad8);
  metal(kit.dark, 0x1b212c);
  metal(kit.vest, 0xd07018);
  if (kit.warm.pos.length) S.add(kit.warm.geometry(), LAMP, { color: 0xffc27a, w: 3 });
  for (const { p, r } of kit.leaves) S.add(leafClump(r).translate(p.x, p.y, p.z), LEAF, { color: 0xffb45a });
  kit.red.forEach((p, i) => S.add(new THREE.OctahedronGeometry(0.16, 0).translate(p.x, p.y, p.z), LAMP, { color: 0xff2a18, w: 9, style: 1, seed: i * 0.23 }));
  for (const { p, r, h } of kit.tanks) {
    S.add(new THREE.CylinderGeometry(r, r, h, 14).translate(p.x, p.y + h / 2 + 0.3, p.z), STEEL, { color: 0x9aa4b6 });
    S.add(new THREE.ConeGeometry(r * 1.08, r * 0.45, 14).translate(p.x, p.y + h + 0.3 + r * 0.22, p.z), STEEL, { color: 0x6a7486 });
  }
}

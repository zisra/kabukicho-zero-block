// The upper city: glass towers standing on stilts above every old roof, bridged
// across the street, and crowding the sky until the cloud takes them.
// No two of the near ones share a silhouette.
import * as THREE from 'three';
import { mulberry32, lerp } from '../core/utils.js';
import { createGlassMaterial, CURTAIN, RIBBON, FINS, DIAGRID, MIRROR } from './glass.js';
import {
  Skin, GLASS, STEEL, LAMP, v3, superPlan, polyPlan, lensPlan, lobePlan, grow, placeAt,
  loft, sweep, box, strut, tube, rim, edge, belt, beacon, spire, tree, garden,
} from './forms.js';
import { Facades, lakeshore, prism, splinter, braid, eye, pinwheel, ripple, chisel } from './supertowers.js';
import { dress, blossom, lanternStack, orb, skyGate } from './wonders.js';
import { outfitGlass, outfitNeon, signLettering } from './finework.js';

const CYAN = 0x25d6ff, PINK = 0xff2f92, VIOLET = 0x8c52ff, AMBER = 0xffa324, TEAL = 0x2dffbe, RED = 0xff3a20, BLUE = 0x3d7dff;
const ACCENTS = [CYAN, PINK, VIOLET, AMBER, TEAL, BLUE];
const WHITE = 0xdcecff;
const TAU = Math.PI * 2;

// its own dice, so the street below comes out exactly as before
const rnd = mulberry32(88123);
const between = (a, b) => a + (b - a) * rnd();

const body = (S, o, style, t, seed = t.seed, floor = 3.8) => {
  (t.bodies ||= []).push({ o, floor }); // remembered, so the clutter can be bolted on
  S.add(loft(o), GLASS, { style, seed, w: floor, color: t.accent });
};
const shape = (t, extra) => ({ x: t.x, z: t.z, y0: t.y0, y1: t.y1, levels: t.lv, ...extra });
const steel = (S, geo, color = 0x8591a8) => S.add(geo, STEEL, { color });
const lamp = (S, geo, color, k = 3, style = 0, seed = 0) => S.add(geo, LAMP, { color, w: k, style, seed });
// a slim band of light; pale ones only just on, so they don't read as white paint
const halo = (S, x, y, z, r, color, k = 3.5, thick = 0.14) => {
  const c = new THREE.Color(color);
  const pale = Math.min(c.r, c.g, c.b) > 0.4;
  lamp(S, new THREE.TorusGeometry(r, thick * 0.55, 3, Math.round(Math.min(48, 8 + r * 5))).rotateX(Math.PI / 2).translate(x, y, z), color, k * (pale ? 0.2 : 0.55));
};

// ---- the shapes ----------------------------------------------------------------

/** A square shaft wrung through a quarter turn, light running up its corners. */
function twisted(S, t) {
  const o = shape(t, { plan: superPlan(t.r, t.r * 0.88, 4.2, t.n), turn: (k) => 0.35 + k * 1.75, scale: (k) => 1 - 0.3 * k * k });
  body(S, o, CURTAIN, t);
  const q = t.n / 8;
  for (const i of [q, q * 3, q * 5, q * 7]) edge(S, o, i, t.accent, { k: 2.4, style: 2, seed: i });
  for (let k = 0.14; k < 0.95; k += 0.17) belt(S, o, k);
  rim(S, o, 0, t.accent);
  rim(S, o, 1, WHITE, { k: 4 });
  for (let i = 0; i < 3; i++) halo(S, t.x, t.y1 + 2.5 + i * 3, t.z, t.r * (0.72 - i * 0.16), i === 1 ? WHITE : t.accent);
  spire(S, t.x, t.y1, t.z, 20, t.seed);
}

/** Floor slabs that ripple around the core, each a different curve. */
function wave(S, t) {
  body(S, shape(t, { plan: superPlan(t.r * 0.72, t.r * 0.8, 3, t.n), levels: 2 }), RIBBON, t, t.seed, 3.6);
  const base = superPlan(t.r * 0.9, t.r * 0.98, 3, t.n);
  let floor = 0;
  for (let y = t.y0; y < t.y1; y += t.detail ? 3.6 : 7.2, floor++) {
    const plan = base.map(([x, z], i) => {
      const a = (i / t.n) * TAU;
      const k = 1 + 0.15 * Math.sin(a * 3 + y * 0.19 + t.seed) + 0.08 * Math.sin(a * 5 - y * 0.13);
      return [x * k, z * k];
    });
    const slab = { x: t.x, z: t.z, y0: y - 0.14, y1: y + 0.16, plan, levels: 1 };
    steel(S, loft(slab), 0xc2cee0);
    if (floor % 3 === 0) rim(S, slab, 0, t.accent, { out: 0.03, r: 0.06, k: 2.6 });
    if (t.detail && floor % 3 === 1) {
      for (let j = 0; j < 3; j++) {
        const [x, z] = plan[Math.floor(rnd() * t.n)];
        tree(S, t.x + x * 0.9, y + 0.16, t.z + z * 0.9, between(0.75, 1.15), rnd);
      }
    }
  }
  const roof = shape(t, { plan: base });
  garden(S, roof, 1, rnd, { count: 10, size: 1.8 });
  spire(S, t.x, t.y1, t.z, 14, t.seed);
}

/** Stacked glass boxes, none of them lined up, with gardens on every ledge. */
function boxes(S, t) {
  body(S, shape(t, { plan: superPlan(t.r * 0.42, t.r * 0.42, 8, 24), levels: 1 }), FINS, t);
  let y = t.y0;
  for (let i = 0; y < t.y1 - 7; i++) {
    const h = Math.min(between(9, 16), t.y1 - y);
    const turn = between(-0.42, 0.42);
    const o = {
      x: t.x + between(-1.5, 1.5), z: t.z + between(-2, 2), y0: y, y1: y + h, levels: 1, turn: () => turn,
      plan: superPlan(t.r * between(0.7, 1.08), t.r * between(0.7, 1.08), 11, 40),
    };
    body(S, o, [CURTAIN, MIRROR, FINS, CURTAIN][i % 4], t, t.seed + i * 7.3);
    rim(S, o, 0, i % 2 ? t.accent : WHITE, { k: 3.2 });
    belt(S, o, 1, { out: 0.25, h: 0.45 });
    if (t.detail) garden(S, o, 1 + 0.45 / h, rnd, { count: 10, inset: -0.55, size: 1.35 });
    y += h + 2.4;
  }
  spire(S, t.x, y - 2, t.z, 16, t.seed);
}

/** A leaning sail with two knife edges. */
function sail(S, t) {
  const lean = -Math.sign(t.x) * 3.4;
  const o = shape(t, {
    plan: lensPlan(t.r * 1.35, t.r * 0.74, t.n),
    turn: () => Math.PI / 2,
    scale: (k) => (0.55 + 0.52 * Math.sin(Math.PI * (0.13 + 0.72 * k))) * (1 - 0.5 * k ** 5),
    shift: (k) => [lean * k * k, 0],
  });
  body(S, { ...o, sharp: [0, t.n / 2] }, RIBBON, t);
  for (const i of [0, t.n / 2]) edge(S, o, i, t.accent, { k: 3.6, r: 0.17 });
  for (const k of [0.22, 0.46, 0.7]) belt(S, o, k, { out: 0.6, h: 0.35 });
  rim(S, o, 0, t.accent);
  rim(S, o, 1, WHITE);
  const tip = placeAt(o, o.plan[0][0], 0, 1);
  spire(S, tip.x, tip.y, tip.z, 22, t.seed);
}

/** Flying-saucer decks threaded on a single slim core. */
function pods(S, t) {
  const H = t.y1 - t.y0;
  const core = t.r * 0.3;
  body(S, shape(t, { plan: polyPlan(core, 10), levels: 1, flat: true }), FINS, t);
  [[0, 1.12], [0.27, 0.82], [0.5, 1.22], [0.79, 0.7]].forEach(([at, size], i) => {
    const R = t.r * size;
    const o = {
      x: t.x, z: t.z, y0: t.y0 + H * at, y1: t.y0 + H * (at + 0.15), levels: 10,
      plan: superPlan(R, R, 2, t.n),
      scale: (k) => 0.46 + 0.54 * Math.sqrt(Math.max(0, 1 - (2 * k - 1) ** 2)),
    };
    body(S, o, CURTAIN, t, t.seed + i * 3.7, 3.2);
    belt(S, o, 0.5, { out: 0.35, h: 0.3 });
    rim(S, o, 0.5, t.accent, { out: 0.75, r: 0.15, k: 3.8, style: 3 });
    rim(S, o, 0, WHITE, { k: 2.6 });
    for (let s = 0; s < 7; s++) {
      const a = (s / 7) * TAU;
      steel(S, strut(v3(t.x + Math.cos(a) * core, o.y0 - 5, t.z + Math.sin(a) * core), v3(t.x + Math.cos(a) * R * 0.46, o.y0 + 0.1, t.z + Math.sin(a) * R * 0.46), 0.17));
    }
    if (t.detail && i % 2) garden(S, o, 1, rnd, { count: 9, size: 1.1 });
  });
  spire(S, t.x, t.y1, t.z, 18, t.seed);
}

/** A neon pagoda: octagonal glass tiers under deep, lit eaves. */
function pagoda(S, t) {
  const tiers = 6;
  const h = (t.y1 - t.y0) / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = t.y0 + i * h;
    const r = t.r * (1.04 - i * 0.095);
    body(S, { x: t.x, z: t.z, y0: y, y1: y + h - 1.8, plan: polyPlan(r, 8, Math.PI / 8), levels: 1, flat: true }, FINS, t, t.seed + i * 5.1, 3.4);
    const eave = { x: t.x, z: t.z, y0: y + h - 1.8, y1: y + h, plan: polyPlan(r * 1.46, 8, Math.PI / 8), levels: 4, flat: true, scale: (k) => 1 - 0.42 * Math.sqrt(k) };
    steel(S, loft({ ...eave, capBottom: false }), 0x3a465e);
    S.add(loft({ ...eave, y1: eave.y0 + 0.04, levels: 1, scale: () => 1, capTop: false }), GLASS, { color: t.accent, seed: t.seed });
    rim(S, eave, 0, t.accent, { out: 0.06, r: 0.12, k: 4.2 });
    for (const [x, z] of eave.plan) {
      const a = v3(t.x + x, eave.y0, t.z + z);
      const b = v3(t.x + x * 1.13, eave.y0 + 1.3, t.z + z * 1.13);
      steel(S, strut(a, b, 0.2, 0.08, 5), 0x5a6478);
      lamp(S, new THREE.SphereGeometry(0.2, 7, 5).translate(b.x, b.y, b.z), AMBER, 6);
    }
  }
  for (let i = 0; i < 6; i++) halo(S, t.x, t.y1 + 2 + i * 1.7, t.z, 1.9 - i * 0.22, AMBER, 2.6, 0.11);
  spire(S, t.x, t.y1, t.z, 15, t.seed);
}

/** A faceted shard of dark mirror with lit creases. */
function crystal(S, t) {
  const jitter = (i, j) => {
    const k = Math.sin((i * 12.9898 + j * 78.233 + t.seed) * 1.7) * 43758.5453;
    return 0.74 + 0.46 * (k - Math.floor(k));
  };
  const o = shape(t, { plan: polyPlan(t.r, 7, 0.3), levels: 7, flat: true, jitter, turn: (k) => k * 0.9, scale: (k) => 1 - 0.62 * k ** 1.6 });
  body(S, o, MIRROR, t);
  for (const i of [0, 2, 4, 5]) {
    for (let j = 0; j < 7; j++) {
      const at = (n) => placeAt(o, o.plan[i][0] * 1.015, o.plan[i][1] * 1.015, n / 7, jitter(i, n));
      lamp(S, strut(at(j), at(j + 1), 0.13, 0.13, 5), t.accent, 3.2, 2, i * 2);
    }
  }
  spire(S, t.x, t.y1, t.z, 24, t.seed);
}

/** A waisted drum caged in a crossing steel lattice, landing deck on top. */
function hourglass(S, t) {
  const o = shape(t, { plan: superPlan(t.r, t.r, 2, t.n), scale: (k) => 0.62 + 0.48 * (2 * k - 1) ** 2 });
  body(S, o, CURTAIN, t);
  for (let i = 0; i < 7; i++) {
    for (const dir of [1, -1]) {
      const path = (out) => Array.from({ length: 29 }, (_, j) => {
        const a = (i / 7) * TAU + dir * (j / 28) * 2.3;
        return placeAt(o, Math.cos(a) * (t.r + out), Math.sin(a) * (t.r + out), j / 28);
      });
      steel(S, tube(path(0.55), 0.23, 56), 0xaab8d2);
      if (dir > 0 && i % 2 === 0) lamp(S, tube(path(0.85), 0.07, 56, false, 4), t.accent, 3.4, 2, i);
    }
  }
  rim(S, o, 0.5, t.accent, { out: 1.1, r: 0.2, k: 3.6, style: 3 });
  rim(S, o, 0, WHITE);
  const pad = { x: t.x, z: t.z, y0: t.y1 + 2.2, y1: t.y1 + 3, plan: superPlan(t.r * 1.35, t.r * 1.35, 2, 40), levels: 1 };
  steel(S, loft(pad));
  rim(S, pad, 1, t.accent, { k: 4 });
  for (let i = 0; i < 8; i++) beacon(S, t.x + Math.cos((i / 8) * TAU) * t.r * 1.3, t.y1 + 3.3, t.z + Math.sin((i / 8) * TAU) * t.r * 1.3, i * 0.125, AMBER);
  steel(S, strut(v3(t.x, t.y1, t.z), v3(t.x, t.y1 + 2.4, t.z), 1.4));
}

/** Two hanging-garden ramps spiralling around a finned core. */
function helix(S, t) {
  body(S, shape(t, { plan: superPlan(t.r * 0.56, t.r * 0.56, 2, 32), levels: 2 }), FINS, t);
  const turns = 3.2;
  const H = t.y1 - t.y0 - 5;
  const mid = t.r * 0.9, width = t.r * 0.68;
  for (const phase of [0, Math.PI]) {
    const at = (u, r, dy = 0) => {
      const a = phase + u * turns * TAU;
      return v3(t.x + Math.cos(a) * r, t.y0 + 0.5 + u * H + dy, t.z + Math.sin(a) * r);
    };
    steel(S, sweep({ path: (u) => at(u, mid), steps: 130, section: [[-width / 2, -0.35], [width / 2, -0.2], [width / 2, 0.14], [-width / 2, 0.14]] }), 0xc6d0e2);
    lamp(S, tube(Array.from({ length: 131 }, (_, i) => at(i / 130, mid + width / 2 + 0.06, -0.15)), 0.09, 260, false, 4), t.accent, 3.6, 3, phase);
    lamp(S, tube(Array.from({ length: 131 }, (_, i) => at(i / 130, mid, -0.38)), 0.05, 220, false, 4), 0xffd9a8, 2.4);
    if (t.detail) {
      for (let i = 1; i < 30; i++) {
        const p = at(i / 30, mid + width * 0.24, 0.14);
        tree(S, p.x, p.y, p.z, between(0.55, 0.95), rnd, TEAL);
      }
    }
  }
  for (let i = 0; i < 3; i++) halo(S, t.x, t.y1 + 1 + i * 1.6, t.z, t.r * (0.9 - i * 0.2), t.accent);
  spire(S, t.x, t.y1, t.z, 17, t.seed);
}

/** Three lobes twisting together, wrapped in a diagonal frame. */
function trefoil(S, t) {
  const n = 60;
  const o = shape(t, { plan: lobePlan(t.r * 0.94, 3, 0.3, n), turn: (k) => k * 2.2, scale: (k) => 1 - 0.34 * k });
  body(S, o, DIAGRID, t);
  for (const i of [0, 20, 40]) edge(S, o, i, t.accent, { k: 3.4, r: 0.15 });
  for (let k = 0.12; k < 1; k += 0.22) belt(S, o, k, { out: 0.3, h: 0.28 });
  rim(S, o, 0, t.accent);
  rim(S, o, 1, WHITE, { k: 4.5 });
  for (const i of [0, 20, 40]) {
    const p = placeAt(o, o.plan[i][0] * 0.8, o.plan[i][1] * 0.8, 1);
    spire(S, p.x, p.y, p.z, 11 + i * 0.16, t.seed + i, 0.3);
  }
}

/** Setback on setback, each roof a park. */
function terraces(S, t) {
  const away = Math.sign(t.x);
  let y = t.y0;
  [0.29, 0.23, 0.2, 0.16, 0.12].forEach((share, i) => {
    const k = 1.14 - i * 0.17;
    const o = { x: t.x + away * i * 0.8, z: t.z + (i % 2 ? 0.9 : -0.9), y0: y, y1: y + (t.y1 - t.y0) * share, levels: 1, plan: superPlan(t.r * k, t.r * k * 1.12, 4.5, 40) };
    body(S, o, i % 2 ? CURTAIN : RIBBON, t, t.seed + i * 4.4, 3.7);
    belt(S, o, 1, { out: 0.5, h: 0.5, color: 0xaab6cc });
    rim(S, o, 1, i % 2 ? t.accent : 0xffd9a8, { out: 0.55, k: 3 });
    garden(S, o, 1.03, rnd, { count: t.detail ? 14 : 7, inset: -0.5, size: 1.5 });
    y = o.y1;
  });
  spire(S, t.x + away * 3.2, y, t.z, 16, t.seed);
}

/** A tower cleft in two, bridged, with a column of light in the gap. */
function split(S, t) {
  const n = t.n;
  for (const s of [-1, 1]) {
    const plan = superPlan(t.r * 0.95, t.r * 0.82, 2.4, n).map(([x, z]) => [x, s > 0 ? Math.max(z, 0) : Math.min(z, 0)]);
    const o = { x: t.x, z: t.z + s * 1.7, y0: t.y0 + (s > 0 ? 0 : 2.5), y1: s > 0 ? t.y1 : t.y1 - 17, plan, levels: t.lv, scale: (k) => 1 - 0.2 * k * k };
    body(S, { ...o, sharp: [0, n / 2] }, CURTAIN, t, t.seed + s);
    rim(S, o, 0, t.accent);
    rim(S, o, 1, t.accent, { k: 4.5 });
    for (const i of [0, n / 2]) edge(S, o, i, t.accent, { k: 3 });
    spire(S, t.x, o.y1, t.z + s * 4, 10 + s * 3, t.seed + s);
  }
  lamp(S, strut(v3(t.x, t.y0, t.z), v3(t.x, t.y1 - 18, t.z), 0.42), t.accent, 3, 2);
  for (let y = t.y0 + 11; y < t.y1 - 22; y += between(11, 17)) {
    const w = between(2.4, 4.2), x = t.x + between(-2.5, 2.5);
    S.add(box(w, 3.4, 3.6, x, y, t.z), GLASS, { color: t.accent, seed: y, style: CURTAIN, w: 3.4 });
    steel(S, box(w + 0.5, 0.25, 3.7, x, y - 1.82, t.z));
    lamp(S, box(w + 0.6, 0.09, 0.09, x, y - 1.98, t.z), WHITE, 4);
  }
}

/** A flower of glass: narrow at the foot, flaring to a crown of petals. */
function chalice(S, t) {
  const o = shape(t, { plan: superPlan(t.r, t.r, 2.3, t.n), scale: (k) => 0.42 + 0.8 * k ** 2.3, turn: (k) => k * 0.5 });
  body(S, o, FINS, t);
  rim(S, o, 1, t.accent, { k: 4.8, r: 0.22 });
  rim(S, o, 0, WHITE);
  for (const k of [0.5, 0.76]) belt(S, o, k);
  const q = Math.floor(t.n / 8);
  for (let i = 0; i < 8; i++) {
    edge(S, o, i * q, t.accent, { k: 1.8, r: 0.08, style: 2, seed: i });
    const [x, z] = o.plan[i * q];
    const base = placeAt(o, x, z, 1);
    const ox = base.x - t.x, oz = base.z - t.z;
    const petal = (lift) => [
      v3(base.x, base.y + lift, base.z), v3(base.x + ox * 0.28, base.y + 6 + lift, base.z + oz * 0.28),
      v3(base.x + ox * 0.2, base.y + 12 + lift, base.z + oz * 0.2), v3(base.x - ox * 0.12, base.y + 17 + lift, base.z - oz * 0.12),
    ];
    steel(S, tube(petal(0), 0.34, 22), 0xb0bcd4);
    lamp(S, tube(petal(0.42), 0.09, 22, false, 4), t.accent, 4);
  }
  lamp(S, strut(v3(t.x, t.y1, t.z), v3(t.x, t.y1 + 20, t.z), 0.5, 0.08), WHITE, 3.5, 2);
}

// ---- how they stand over the street ---------------------------------------------

// the old roofs underneath: [from z, to z, floors]
const ROOFS = {
  [-1]: [[19, 9.5, 4], [9.5, 1.5, 5], [1.5, -4.8, 3], [-4.8, -12.6, 4], [-12.6, -18.8, 6], [-18.8, -27.4, 2], [-30.4, -40, 4], [-40, -47.8, 5], [-47.8, -56.6, 6], [-56.6, -63.6, 4], [-63.6, -73, 7]],
  [1]: [[19, 8.6, 5], [8.6, 0, 4], [0, -8.4, 3], [-8.4, -13.8, 6], [-13.8, -23.8, 4], [-26.4, -34.6, 5], [-34.6, -43.8, 4], [-43.8, -51.4, 6], [-51.4, -61.6, 5], [-61.6, -73, 7]],
};
function roofAt(side, z) {
  const b = ROOFS[side].find(([a, c]) => z <= a && z >= c);
  return b ? 3.3 + b[2] * 2.9 : 9;
}

/** The slab a tower sits on, seen mostly from underneath. */
function deck(S, t) {
  const plan = superPlan(t.r * 0.98, t.r * 1.06, 3.4, 40);
  const o = { x: t.x, z: t.z, y0: t.y0 - 1.7, y1: t.y0, plan, levels: 1 };
  steel(S, loft({ ...o, capBottom: false }), 0x56627a);
  S.add(loft({ ...o, y1: o.y0 + 0.04, capTop: false }), GLASS, { color: t.accent, seed: t.seed });
  rim(S, o, 0, t.accent, { out: 0.1, r: 0.12, k: 4 });
  rim(S, o, 1, 0xffd9a8, { out: 0.05, r: 0.045, k: 2 });
  garden(S, o, 1, rnd, { count: 11, inset: -0.35, size: 1.15 });
  // a second, smaller plate with service pods slung beneath
  const under = { x: t.x, z: t.z, y0: o.y0 - 1.1, y1: o.y0, plan: superPlan(t.r * 0.55, t.r * 0.6, 3, 32), levels: 1 };
  steel(S, loft({ ...under, capBottom: false }), 0x3c465a);
  S.add(loft({ ...under, y1: under.y0 + 0.04, capTop: false }), GLASS, { color: t.accent, seed: t.seed + 3 });
  rim(S, under, 0, WHITE, { out: 0.05, r: 0.06, k: 2.6 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.7;
    const x = t.x + Math.cos(a) * t.r * 0.8, z = t.z + Math.sin(a) * t.r * 0.84;
    steel(S, new THREE.SphereGeometry(0.75, 14, 10).scale(1, 0.7, 1).translate(x, o.y0 - 0.45, z), 0x8a96ac);
    halo(S, x, o.y0 - 0.5, z, 0.78, i % 2 ? t.accent : WHITE, 3, 0.05);
    beacon(S, x, o.y0 - 1.15, z, i * 0.27);
  }
}

/** Steel legs reaching down to the old rooftops. */
function stilts(S, t) {
  const side = Math.sign(t.x);
  const feet = [[side * 6.5, t.z - 3.3], [side * 8.7, t.z + 3.4], [side * 8.9, t.z - 0.6]];
  const legs = feet.map(([x, z]) => {
    const foot = v3(x, roofAt(side, z) - 0.15, z);
    const head = v3(lerp(x, t.x, 0.34), t.y0 - 1.6, lerp(z, t.z, 0.34));
    steel(S, strut(foot, head, 0.34, 0.58, 10), 0x7a869e);
    steel(S, box(1.4, 0.35, 1.4, foot.x, foot.y + 0.17, foot.z), 0x404a5c);
    for (const k of [0.3, 0.64, 0.93]) {
      const p = foot.clone().lerp(head, k);
      halo(S, p.x, p.y, p.z, lerp(0.42, 0.66, k), k > 0.9 ? WHITE : t.accent, 3.2, 0.06);
    }
    // service pipe up the side
    lamp(S, strut(foot.clone().add(v3(-side * 0.55, 0, 0)), head.clone().add(v3(-side * 0.75, 0, 0)), 0.035), t.accent, 1.8, 2, z);
    return [foot, head];
  });
  for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const p = (leg, k) => legs[leg][0].clone().lerp(legs[leg][1], k);
    for (const [k0, k1] of [[0.12, 0.55], [0.55, 0.12], [0.55, 0.94], [0.94, 0.55]]) steel(S, strut(p(a, k0), p(b, k1), 0.085, 0.085, 6), 0x5c687e);
    steel(S, strut(p(a, 0.55), p(b, 0.55), 0.12, 0.12, 6), 0x5c687e);
  }
}

// [shape, x, z, bottom, top, radius, accent]
// bottom = null: glass that stands straight on the old roofs, flush with the shop fronts
const NEAR = [
  [pagoda, -12.4, 17, 29, 84, 5.5, RED],
  [pinwheel, -11.75, 2, null, 124, 5.7, WHITE],
  [wave, -11.9, -13.5, 28, 82, 5.5, AMBER],
  [splinter, -12.3, -29, 31, 130, 6.2, WHITE],
  [ripple, -12.75, -45, null, 128, 5.7, WHITE],
  [pods, -13.2, -61, 53, 118, 6.8, TEAL],
  [lanternStack, -15, -77, 55, 132, 7.4, AMBER],
  [orb, 12.4, 12.5, 32, 92, 5.7, BLUE],
  [lakeshore, 10.65, -6, null, 126, 6.2, WHITE],
  [eye, 10.55, -23, null, 122, 5.4, WHITE],
  [prism, 12.9, -40, 32, 130, 5.8, WHITE],
  [chisel, 11.45, -57, null, 126, 6.2, WHITE],
  [blossom, 14.4, -74, 56, 112, 7, PINK],
];

/** A glazed walkway slung across the street between two towers. */
function bridge(S, z0, z1, y, accent, seed) {
  const path = (u) => v3(lerp(-10.8, 10.8, u), y + 1.5 * Math.sin(Math.PI * u), lerp(z0, z1, u));
  const section = superPlan(1.55, 1.7, 5, 20);
  S.add(sweep({ path, section, steps: 30 }), GLASS, { style: CURTAIN, color: accent, seed, w: 3.4 });
  for (let i = 1; i < 12; i++) {
    const p = path(i / 12), q = path(i / 12 + 0.01);
    const fwd = q.sub(p).normalize();
    const side = fwd.clone().cross(v3(0, 1, 0)).normalize();
    const up = side.clone().cross(fwd);
    const frame = grow(section, 0.14).map(([a, b]) => p.clone().addScaledVector(side, a).addScaledVector(up, b));
    steel(S, tube(frame, 0.1, 40, true), 0xa4b0c8);
  }
  for (const off of [-1.15, 1.15]) {
    lamp(S, tube(Array.from({ length: 21 }, (_, i) => path(i / 20).add(v3(0, -1.85, off))), 0.07, 40, false, 4), accent, 4, 3, off);
    steel(S, tube(Array.from({ length: 21 }, (_, i) => path(i / 20).add(v3(0, -2.3 - 1.5 * Math.sin(Math.PI * (i / 20)), off * 0.7))), 0.11, 40), 0x8a96ae);
    for (let i = 2; i < 20; i += 3) steel(S, strut(path(i / 20).add(v3(0, -1.7, off * 0.9)), path(i / 20).add(v3(0, -2.3 - 1.5 * Math.sin(Math.PI * (i / 20)), off * 0.7)), 0.06, 0.06, 5), 0x8a96ae);
  }
  beacon(S, 0, y - 2.4, (z0 + z1) / 2, seed);
}

/** A great inhabited ring hanging in the air above the street. */
function skyRing(S, x, y, z, R, accent, seed) {
  const path = (u) => v3(x + Math.cos(u * TAU) * R, y, z + Math.sin(u * TAU) * R);
  S.add(sweep({ path, section: superPlan(2, 2.7, 5, 20), steps: 120 }), GLASS, { style: CURTAIN, color: accent, seed, w: 2.7 });
  for (const [dr, dy, c] of [[-1.95, -2.5, accent], [1.95, -2.5, WHITE], [-1.9, 2.55, WHITE], [1.9, 2.55, accent]]) halo(S, x, y + dy, z, R + dr, c, 4, 0.13);
  for (let i = 0; i < 12; i++) {
    const p = path(i / 12);
    steel(S, new THREE.CylinderGeometry(0.9, 0.5, 1.5, 14).translate(p.x, p.y - 3.4, p.z), 0x7a869e);
    lamp(S, new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14).translate(p.x, p.y - 4.2, p.z), accent, 7);
  }
}

export function buildUpperCity(W) {
  const S = new Skin();
  const anchors = { lifts: [], rings: [], banners: [] };
  const group = new THREE.Group();
  const R = new Facades(group); // the real-world glass has its own shader
  const make = (form, x, z, y0, y1, r, accent, near) => {
    const t = { x, z, y0, y1, r, accent, seed: between(1, 60), detail: near, n: near ? 48 : 32, lv: near ? 40 : 22, group };
    // how much fine detail: all of it over the street, less on the second row, none far off
    const level = near ? 2 : Math.abs(x) < 40 && z > -150 ? 1 : 0;
    if (form.real) {
      form(R, t);
      outfitGlass(R, t, level);
      R.finish();
    } else {
      form(S, t);
      if (level) outfitNeon(S, t, level);
    }
    return t;
  };

  for (const [form, x, z, y0, y1, r, accent] of NEAR) {
    if (y0 === null) {
      const side = Math.sign(x);
      const foot = roofAt(side, z) - 0.3;
      make(form, x, z, foot, y1, r, accent, true);
      steel(S, loft({ x, z, y0: foot - 0.5, y1: foot, plan: superPlan(r * 0.9, r * 0.9, 3, 32), levels: 1 }), 0x3c465a);
      // a glass lift on steel rails up the street face
      const lift = v3(side * 3.9, foot + 1.4, z + 2.5);
      anchors.lifts.push({ from: lift, to: v3(lift.x, foot + 26, lift.z), color: accent });
      for (const dz of [-0.9, 0.9]) steel(S, strut(v3(side * 4.3, foot - 0.5, lift.z + dz), v3(side * 4.3, foot + 28, lift.z + dz), 0.08, 0.08, 6));
      continue;
    }
    const t = make(form, x, z, y0, y1, r, accent, true);
    if (!form.real) dress(S, t);
    deck(S, t);
    stilts(S, t);
    // a lift runs down the street-side leg of each
    const side = Math.sign(x);
    anchors.lifts.push({ from: v3(side * 5.75, roofAt(side, z - 3.3) + 1, z - 3.3), to: v3(lerp(side * 6.5, x, 0.34) - side * 0.85, y0 - 3, lerp(z - 3.3, z, 0.34)), color: accent });
  }
  anchors.rings.push(
    { x: 12.4, y: 64, z: 12.5, r: 7.4, text: '夢を買え　NEO KABUKI　', color: PINK },
    { x: -11.9, y: 68, z: -13.5, r: 8.4, text: '零番街上層 ✦ SKY DISTRICT ✦ ', color: CYAN },
    { x: -13.2, y: 76, z: -61, r: 9.4, text: '電脳酒　不眠都市　本日も営業中　', color: AMBER },
  );
  anchors.banners.push(
    { x: -6.2, y: 47, z: -27.5, w: 3, h: 15, ry: 0.5, text: '空中楼閣', color: PINK },
    { x: 6.4, y: 50, z: -50, w: 3.4, h: 17, ry: -0.35, text: '天上温泉', color: CYAN },
    { x: -6.6, y: 52, z: 9, w: 2.8, h: 13, ry: 0.9, text: '雲上鮨', color: AMBER },
  );

  bridge(S, 3.5, 8.5, 61, CYAN, 4);
  bridge(S, -13, -8.5, 42, PINK, 11);
  bridge(S, -29, -24, 56, AMBER, 19);
  bridge(S, -44.5, -39, 40.5, TEAL, 27);
  bridge(S, -60, -56.5, 70, VIOLET, 33);
  skyRing(S, 0, 94, -33, 21, CYAN, 7);

  // second and third rows either side, in every shape
  const forms = [twisted, sail, lakeshore, hourglass, trefoil, splinter, boxes, pods, prism, chalice, crystal, orb, terraces, lakeshore, split, blossom, wave, pagoda, helix];
  let next = 3;
  const another = () => forms[(next += 5) % forms.length];
  for (const side of [-1, 1]) {
    for (let z = 52; z > -76; z -= between(17, 21)) {
      const x = side * between(28, 35);
      make(another(), x, z, between(8, 24), between(74, 150), between(5.5, 7.5), ACCENTS[Math.floor(rnd() * ACCENTS.length)], false);
    }
    for (let z = 66; z > -80; z -= between(26, 32)) {
      make(another(), side * between(52, 68), z + between(-5, 5), 5, between(108, 138), between(7.5, 11), ACCENTS[Math.floor(rnd() * ACCENTS.length)], false);
    }
  }
  // beyond the railway, leaving the long view down the middle open
  // (z kept clear of the lanes of flying traffic)
  [
    [-24, -104, 92], [27, -101, 78], [-46, -108, 132], [48, -111, 120], [-68, -100, 104], [70, -98, 96],
    [-20, -138, 66], [22, -135, 88], [-36, -142, 118], [41, -139, 140], [-60, -134, 150], [63, -141, 112],
    [-86, -118, 128], [90, -122, 142],
  ].forEach(([x, z, top], i) => make(another(), x, z, 6, top, 6 + (i % 3) * 1.4, ACCENTS[i % ACCENTS.length], false));
  // an arch leaping the whole district beyond the tracks
  const arch = (u) => v3(lerp(-39, 39, u), 6 + 78 * Math.sin(Math.PI * u) ** 0.62, -97);
  S.add(sweep({ path: arch, section: superPlan(3.2, 2.6, 5, 20), steps: 90 }), GLASS, { style: DIAGRID, color: PINK, seed: 13, w: 3.2 });
  for (const off of [-3.35, 3.35]) lamp(S, tube(Array.from({ length: 61 }, (_, i) => arch(i / 60).add(v3(0, 0, off * 0.82))), 0.22, 120, false, 4), PINK, 3.2, 3, off);

  // behind you: more of the same, and a standing ring you could fly through
  [
    [-13, 42, 20, 96], [14, 37, 18, 116], [-27, 66, 8, 140], [29, 61, 8, 104], [-9, 98, 8, 150], [17, 106, 8, 124], [-46, 34, 8, 92], [47, 30, 8, 128],
  ].forEach(([x, z, y0, y1], i) => make(another(), x, z, y0, y1, 5.6 + (i % 3) * 0.9, ACCENTS[(i + 2) % ACCENTS.length], i < 2));
  const hoop = (u) => v3(Math.cos(u * TAU) * 17, 66 + Math.sin(u * TAU) * 17, 70);
  S.add(sweep({ path: hoop, section: superPlan(2.4, 2.4, 4, 20), steps: 110 }), GLASS, { style: MIRROR, color: VIOLET, seed: 21, w: 3.2 });
  for (const [r, z, c] of [[14.5, 67.6, VIOLET], [19.5, 67.6, CYAN]]) lamp(S, new THREE.TorusGeometry(r, 0.17, 5, 90).translate(0, 66, z), c, 4);
  for (const x of [-8, 8]) steel(S, strut(v3(x * 1.4, 6, 72), v3(x, 51.5, 70), 1.3, 0.8));

  // a torii gate hung over the far end of the street
  skyGate(S, group, { z: -66, foot: roofAt(1, -66), top: 54 });

  // two more silver towers past the far end, the same size as their neighbours
  make(braid, -14, -176, 0, 132, 7.6, WHITE, false);
  make(eye, 17, -171, 0, 126, 7, WHITE, false);

  S.build(group, createGlassMaterial());
  group.add(signLettering());
  W.scene.add(group);
  W.upper = { group, triangles: Math.round(S.triangles + R.triangles) };
  console.log(`[build] upper city ${W.upper.triangles} triangles in ${group.children.length} pieces`);
  return anchors;
}

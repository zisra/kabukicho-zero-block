// The third bike: a TSUNAMI pursuit machine after a modern track time-trial frame.
// One deep, flat-sided carbon shell with the top tube running level into an
// integrated stem, a four-spoke front wheel, a rear disc and a ram's-horn bar.
// Its finish is porcelain white and black urushi lacquer, "broken" and mended
// with seams of gold in the manner of kintsugi, with a gold chain to match and
// a traffic-safety omamori charm swinging from the saddle.
// Real dimensions in metres; +x is forward, +z is the chain side.
import * as THREE from 'three';
import { std } from '../core/materials.js';
import { canvas, toTexture, MINCHO } from '../core/canvas.js';
import { mulberry32 } from '../core/utils.js';
import {
  aero, sweep, revolve, profile, printRing, wheelSheet, sprocket, saddle, cranks, chain, word,
  parts, printed, sheet, lacquer, RA, FA, BB, SPORT,
} from './tsunami.js';

const V2 = THREE.Vector2;
const PI = Math.PI;
const TAU = PI * 2;
const DEG = PI / 180;
const rnd = mulberry32(5150);
const between = (a, b) => a + (b - a) * rnd();

const PORCELAIN = '#f2efe7';
const URUSHI = '#0b0b0d';
const GOLD = '#d9a93a';
const INK = '#f5f2ea';

// ---- kintsugi --------------------------------------------------------------------

const wobble = (i, s) => 0.5 + 0.5 * Math.sin(i * 1.3 + s) * Math.sin(i * 0.47 + s * 2.3);

/** A crack: a wandering line that forks now and then, until it leaves `inside`. */
function crackPaths({ x, y, angle, length, step, inside, depth = 2, fork = 0.06 }) {
  const paths = [];
  const walk = (x, y, a, len, level) => {
    const pts = [[x, y]];
    for (let d = 0; d < len; d += step) {
      a += (rnd() - 0.5) * 0.75;
      if (rnd() < 0.08) a += (rnd() < 0.5 ? -1 : 1) * between(0.5, 1.1);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      if (!inside(x, y)) break;
      pts.push([x, y]);
      if (level < depth && rnd() < fork) {
        walk(x, y, a + (rnd() < 0.5 ? -1 : 1) * between(0.45, 1.05), (len - d) * between(0.35, 0.65), level + 1);
      }
    }
    if (pts.length > 1) paths.push({ pts, level });
  };
  walk(x, y, angle, length, 0);
  return paths;
}

/** A crack filled with gold: it swells and thins, pools here and there and sheds dust. */
function seam(g, { pts, level }, w) {
  const w0 = w * 0.7 ** level, salt = rnd() * 9;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const pass = (style, k) => {
    g.strokeStyle = style;
    for (let i = 1; i < pts.length; i++) {
      g.beginPath();
      g.moveTo(pts[i - 1][0], pts[i - 1][1]);
      g.lineTo(pts[i][0], pts[i][1]);
      g.lineWidth = w0 * k * (1 - 0.5 * (i / pts.length)) * (0.6 + 0.95 * wobble(i, salt));
      g.stroke();
    }
  };
  pass('rgba(50,32,8,0.5)', 1.7);
  pass('#c4932a', 1);
  pass('#f3dc96', 0.34);
  for (let i = 2; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    if (rnd() < 0.08) {
      g.fillStyle = '#d6a82f';
      g.beginPath();
      g.ellipse(px, py, w0 * between(0.8, 1.5), w0 * between(0.7, 1.2), rnd() * PI, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,240,190,0.7)';
      g.beginPath();
      g.arc(px - w0 * 0.2, py - w0 * 0.2, w0 * 0.25, 0, TAU);
      g.fill();
    }
    if (rnd() < 0.2) {
      g.fillStyle = '#f2d77f';
      g.beginPath();
      g.arc(px + between(-3, 3) * w0, py + between(-3, 3) * w0, w0 * between(0.12, 0.3), 0, TAU);
      g.fill();
    }
  }
}

/** Hairline crazing in the glaze. */
function craze(g, inside, W, H, n, step) {
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(80,68,48,0.2)';
  for (let i = 0; i < n; i++) {
    for (const { pts } of crackPaths({ x: rnd() * W, y: rnd() * H, angle: rnd() * TAU, length: between(18, 60), step, inside, depth: 1, fork: 0.12 })) {
      g.lineWidth = 0.35;
      g.beginPath();
      pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  }
}

/** A missing piece of the glaze, made good with solid gold. */
function shard(g, x, y, r) {
  const n = 7, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + between(-0.25, 0.25);
    pts.push([x + Math.cos(a) * r * between(0.6, 1.1), y + Math.sin(a) * r * between(0.5, 0.9)]);
  }
  const f = g.createLinearGradient(x - r, y - r, x + r, y + r);
  f.addColorStop(0, '#f6e0a0');
  f.addColorStop(0.45, '#cf9d2b');
  f.addColorStop(1, '#94670f');
  g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
  g.closePath();
  g.fillStyle = f;
  g.fill();
  g.strokeStyle = 'rgba(50,32,8,0.6)';
  g.lineWidth = 0.9;
  g.lineJoin = 'round';
  g.stroke();
  // brushed highlights
  g.strokeStyle = 'rgba(255,238,180,0.45)';
  g.lineWidth = 0.5;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(x - r * 0.6 + i * r * 0.2, y - r * 0.4);
    g.lineTo(x - r * 0.3 + i * r * 0.2, y + r * 0.35);
    g.stroke();
  }
}

// ---- frame paintwork -----------------------------------------------------------------

// where each tube's artwork lives: [first row, tube length mm, face height mm]
const ART = {
  down: [0, 640, 104], top: [2, 610, 70], head: [4, 190, 84],
  fork: [6, 400, 52], seat: [8, 720, 92], stay: [10, 420, 34],
};

function paintwork() {
  return sheet(ART, (g, paint) => {
    const fill = (L, d, c) => {
      g.fillStyle = c;
      g.fillRect(-2, -2, L + 4, d + 4);
    };
    const within = (L, d) => (x, y) => x > -2 && x < L + 2 && y > -2 && y < d + 2;
    const toward = (X, a, b) => (X(b) >= X(a) ? 0 : PI);
    /** A crack that starts at position t, a fraction y of the way up, and runs towards `to`. */
    const run = (X, L, d, t, y, to, length, width = 2.2, extra = {}) => {
      for (const p of crackPaths({ x: X(t), y: y * d, angle: toward(X, t, to) + between(-0.28, 0.28), length, step: 4, inside: within(L, d), ...extra })) seam(g, p, width);
    };
    /** Paint the stretch of tube between t0 and t1 a new colour, with a slanted cut. */
    const band = (X, t0, t1, d, slant, color) => {
      const a = X(t0), b = X(t1), s = a < b ? slant : -slant;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(a, -2);
      g.lineTo(b, -2);
      g.lineTo(b, d + 2);
      g.lineTo(a + s, d + 2);
      g.fill();
      // a gold pinstripe along the cut
      g.strokeStyle = GOLD;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(a + (s ? 0 : 0), -2);
      g.lineTo(a + s, d + 2);
      g.stroke();
    };

    paint('down', (X, L, d) => {
      fill(L, d, URUSHI);
      run(X, L, d, 0.99, 0.3, 0, 380, 2.6);
      run(X, L, d, 0.99, 0.8, 0, 230, 2.6);
      run(X, L, d, 0.02, 0.5, 1, 150, 2.4);
      word(g, 'TSUNAMI', X(0.5), d * 0.5, L * 0.6, d * 0.5, INK);
    });
    paint('top', (X, L, d) => {
      fill(L, d, PORCELAIN);
      craze(g, within(L, d), L, d, 16, 3.5);
      run(X, L, d, 0.99, 0.35, 0, 360);
      run(X, L, d, 0.99, 0.75, 0, 170);
      run(X, L, d, 0.03, 0.6, 1, 150);
      for (const p of crackPaths({ x: X(0.56), y: -1, angle: PI / 2 + between(-0.35, 0.35), length: 70, step: 3.5, inside: within(L, d) })) seam(g, p, 2);
      word(g, 'TSUNAMI', X(0.24), d * 0.5, 96, d * 0.24, URUSHI);
      word(g, '津波', X(0.4), d * 0.5, 44, d * 0.36, URUSHI);
    });
    paint('head', (X, L, d) => {
      fill(L, d, PORCELAIN);
      craze(g, within(L, d), L, d, 10, 3.5);
      // the cracks radiate from a piece that has been replaced with gold
      const cx = X(0.5), cy = d * 0.5;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + between(-0.3, 0.3);
        for (const p of crackPaths({ x: cx + Math.cos(a) * 20, y: cy + Math.sin(a) * 15, angle: a, length: between(50, 110), step: 3.5, inside: within(L, d) })) seam(g, p, 2);
      }
      shard(g, cx, cy, 28);
    });
    paint('fork', (X, L, d) => {
      fill(L, d, URUSHI);
      band(X, 0.72, 1.02, d, 9, PORCELAIN);
      run(X, L, d, 0.99, 0.5, 0.72, 120);
      word(g, 'TSUNAMI', X(0.34), d * 0.5, 150, d * 0.36, INK);
    });
    paint('seat', (X, L, d) => {
      fill(L, d, URUSHI);
      band(X, 0.64, 1.02, d, 12, PORCELAIN);
      run(X, L, d, 0.99, 0.3, 0.64, 220);
      run(X, L, d, 0.99, 0.75, 0.64, 140);
      run(X, L, d, 0.5, 0.5, 0, 100, 2.4);
      word(g, 'TSUNAMI', X(0.3), d * 0.5, 190, d * 0.3, INK);
      word(g, '津波', X(0.83), d * 0.5, 50, d * 0.32, URUSHI);
    });
    paint('stay', (X, L, d) => {
      fill(L, d, URUSHI);
      word(g, 'TSUNAMI', X(0.55), d * 0.5, 150, d * 0.46, INK);
    });
  });
}

// ---- wheel artwork -------------------------------------------------------------------

const R0 = 0.3125;

/** The carbon weave seen through the lacquer, big enough to read from the street. */
function weave(g, k) {
  const step = 0.0285 * k;
  for (let j = 0; j * step < 2048; j++) {
    for (let i = 0; i * step < 2048; i++) {
      g.fillStyle = (i + j) % 2 ? '#18181b' : '#0c0c0e';
      g.fillRect(i * step, j * step, step + 1, step + 1);
    }
  }
}

/** Cracks running out from the hub, as if the whole wheel were a plate that had broken. */
function hubSeams(g, k, seeds, width) {
  const C = 1024, lim = 0.3 * k;
  const inside = (x, y) => Math.hypot(x - C, y - C) < lim;
  for (const [deg, r0, len] of seeds) {
    const a = -deg * DEG;
    for (const p of crackPaths({ x: C + Math.cos(a) * r0 * k, y: C + Math.sin(a) * r0 * k, angle: a + between(-0.2, 0.2), length: len * k, step: 0.006 * k, inside, depth: 2, fork: 0.05 })) {
      seam(g, p, width * k);
    }
  }
}

const rearSheet = () => wheelSheet(R0, ({ g, pt, k, curved }) => {
  weave(g, k);
  hubSeams(g, k, [[20, 0.05, 0.25], [70, 0.05, 0.2], [125, 0.05, 0.26], [185, 0.05, 0.18], [235, 0.05, 0.25], [290, 0.05, 0.22], [335, 0.05, 0.18]], 0.0042);
  // a gold ring round the hub cover, and the little inflation window below it
  g.strokeStyle = GOLD;
  g.lineWidth = 0.004 * k;
  g.beginPath();
  g.arc(1024, 1024, 0.047 * k, 0, TAU);
  g.stroke();
  const [wx, wy] = pt(-62, 0.205);
  g.fillStyle = '#08080a';
  g.beginPath();
  g.arc(wx, wy, 0.021 * k, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(wx, wy, 0.0215 * k, 0, TAU);
  g.stroke();
  g.fillStyle = INK;
  g.beginPath();
  g.arc(wx, wy, 0.0042 * k, 0, TAU);
  g.fill();
  for (const turn of [0, 180]) curved('TSUNAMI', turn + 114, 0.283, 0.03, INK);
});

const frontSheet = () => wheelSheet(R0, ({ g, pt, k, curved }) => {
  weave(g, k);
  hubSeams(g, k, [[8, 0.105, 0.14], [96, 0.105, 0.13], [188, 0.105, 0.12], [262, 0.105, 0.14]], 0.0042);
  g.strokeStyle = GOLD;
  g.lineWidth = 0.004 * k;
  g.beginPath();
  g.arc(1024, 1024, 0.058 * k, 0, TAU);
  g.stroke();
  // the name along the rear spoke, the seal's two characters up the top one
  word(g, 'TSUNAMI', ...pt(180, 0.168), 0.132 * k, 0.034 * k, INK);
  word(g, '津', ...pt(90, 0.2), 0.034 * k, 0.034 * k, GOLD);
  word(g, '波', ...pt(90, 0.158), 0.034 * k, 0.034 * k, GOLD);
  for (const turn of [0, 180]) curved('T S U N A M I', turn + 128, 0.274, 0.026, INK);
});

/** Gum-wall tubulars: tan sidewalls, a little brown print. */
const tyreSheet = () => wheelSheet(0.335, ({ g, k, curved }) => {
  g.fillStyle = '#c8b182';
  g.beginPath();
  g.arc(1024, 1024, 0.3315 * k, 0, TAU);
  g.arc(1024, 1024, 0.3095 * k, 0, TAU, true);
  g.fill();
  g.strokeStyle = 'rgba(90,66,30,0.4)';
  g.lineWidth = 0.0008 * k;
  for (const r of [0.3115, 0.3302]) {
    g.beginPath();
    g.arc(1024, 1024, r * k, 0, TAU);
    g.stroke();
  }
  for (const turn of [0, 180]) {
    curved('TSUNAMI  TUBULAR', turn + 122, 0.3205, 0.0072, '#33281a');
    curved('700×23C', turn + 30, 0.3205, 0.0066, '#4a3a24');
  }
});

// ---- small things --------------------------------------------------------------------

/** Black tape with a gold band at each end. */
function tapeSheet() {
  const [c, g] = canvas(2048, 170);
  g.fillStyle = '#0d0d0f';
  g.fillRect(0, 0, 2048, 170);
  g.strokeStyle = 'rgba(46,46,54,0.9)';
  g.lineWidth = 3;
  for (let x = -100; x < 2150; x += 44) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 62, 170);
    g.stroke();
  }
  g.fillStyle = GOLD;
  g.fillRect(0, 0, 26, 170);
  g.fillRect(2022, 0, 26, 170);
  const t = toTexture(c);
  t.anisotropy = 16;
  return t;
}

/** A traffic-safety omamori: red brocade, a gold border and 交通安全 in gold. */
function charmSheet() {
  const [c, g] = canvas(192, 288);
  g.fillStyle = '#a3112a';
  g.fillRect(0, 0, 192, 288);
  g.fillStyle = 'rgba(255,215,130,0.16)';
  for (let y = 8; y < 288; y += 16) {
    for (let x = ((y / 16) % 2) * 8; x < 192; x += 16) {
      g.beginPath();
      g.moveTo(x, y - 4);
      g.lineTo(x + 4, y);
      g.lineTo(x, y + 4);
      g.lineTo(x - 4, y);
      g.fill();
    }
  }
  g.strokeStyle = GOLD;
  g.lineWidth = 6;
  g.strokeRect(10, 10, 172, 268);
  g.fillStyle = '#f0cf7a';
  g.font = `900 46px ${MINCHO}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...'交通安全'].forEach((ch, i) => g.fillText(ch, 96, 64 + i * 49));
  g.font = `900 26px ${MINCHO}`;
  g.fillText('御守', 96, 256);
  return toTexture(c);
}

function materials() {
  const art = paintwork();
  const tape = tapeSheet();
  const cloth = { wet: 0.2, grime: 0, ao: 0, detail: 'cloth' };
  return {
    ...parts(),
    painted: std({ map: art, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.14, roughness: 0.26, metalness: 0.1, envMapIntensity: 1.3 }, lacquer),
    white: std({ color: 0xefece4, emissive: 0xefece4, emissiveIntensity: 0.14, roughness: 0.26, metalness: 0.1, envMapIntensity: 1.3 }, lacquer),
    gold: std({ color: 0xd9a63a, emissive: 0x2b1b04, roughness: 0.24, metalness: 1, envMapIntensity: 1.7 }, { wet: 0.15, grime: 0, ao: 0, detail: [0.12, 0.25, 0, 0.7] }),
    tape: std({ map: tape, emissive: 0xffffff, emissiveMap: tape, emissiveIntensity: 0.1, roughness: 0.62 }, { wet: 0.15, grime: 0, ao: 0, detail: 'rubber' }),
    front: printed(frontSheet(), 0.12),
    rear: printed(rearSheet(), 0.12),
    tyre: printed(tyreSheet(), 0.1),
    charm: printed(charmSheet(), 0.25),
    cloth: std({ color: 0x8c1024, roughness: 0.75 }, cloth),
  };
}

// ---- wheels ----------------------------------------------------------------------------

// half-thickness against radius
const RIM = [[0.236, 0.0004], [0.2405, 0.0062], [0.256, 0.0112], [0.275, 0.0134], [0.292, 0.0141], [0.307, 0.013], [0.3125, 0.0095]];
const DISC = [[0.026, 0.037], [0.065, 0.03], [0.13, 0.022], [0.236, 0.0148], [0.275, 0.0142], [0.307, 0.013], [0.3125, 0.0095]];

/** Round the corners of a closed polygon. */
function smooth(pts, passes) {
  for (let n = 0; n < passes; n++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      out.push(new V2(a.x * 0.75 + b.x * 0.25, a.y * 0.75 + b.y * 0.25), new V2(a.x * 0.25 + b.x * 0.75, a.y * 0.25 + b.y * 0.75));
    }
    pts = out;
  }
  return pts;
}

/** Four broad spokes, a plus sign flaring into the hub and the rim. */
function fourBlades() {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.241, 0, TAU, false);
  const half = (r) => 0.043 + 0.04 * Math.exp(-(r - 0.05) / 0.03) + 0.022 * Math.exp(-(0.236 - r) / 0.014);
  const edge = (r) => Math.asin(Math.min(0.98, half(r) / r));
  const inner = 0.1, outer = 0.2335;
  for (let k = 0; k < 4; k++) {
    const a0 = (k * TAU) / 4, a1 = a0 + TAU / 4;
    const pts = [];
    const add = (r, a) => pts.push(new V2(Math.cos(a) * r, Math.sin(a) * r));
    for (let i = 0; i <= 5; i++) {
      const r = inner + ((outer - inner) * i) / 5;
      add(r, a0 + edge(r));
    }
    for (let i = 1; i < 5; i++) add(outer, a0 + edge(outer) + ((a1 - a0 - 2 * edge(outer)) * i) / 5);
    for (let i = 5; i >= 0; i--) {
      const r = inner + ((outer - inner) * i) / 5;
      add(r, a1 - edge(r));
    }
    shape.holes.push(new THREE.Path(smooth(pts, 3)));
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.011, bevelThickness: 0.0058, bevelSize: 0.0042, bevelSegments: 5, curveSegments: 120 }).translate(0, 0, -0.0055);
  return { geo, shape };
}

/** A flat skin lying on the face of the spokes, carrying printed artwork. */
function faceSkin(shape, side, z) {
  const g = new THREE.ShapeGeometry(shape, 120);
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2), nrm = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) / R0 + 1) / 2;
    uv[i * 2] = side > 0 ? u : 1 - u;
    uv[i * 2 + 1] = (p.getY(i) / R0 + 1) / 2;
    p.setZ(i, side * z);
    nrm[i * 3 + 2] = side;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (side < 0) {
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  return g;
}

let blades;

function wheel(F, m, [x, y], solid) {
  const list = solid ? DISC : RIM;
  const half = profile(list);
  const tyre = (r) => Math.sqrt(Math.max(0, 0.0135 ** 2 - (r - 0.3215) ** 2));
  F.geo(new THREE.TorusGeometry(0.3215, 0.0135, 20, 200), m.rubber, x, y, 0);
  for (const s of [-1, 1]) F.geo(new THREE.TorusGeometry(0.3115, 0.0016, 6, 200), m.ano, x, y, s * 0.01);
  F.geo(revolve(list), solid ? m.gloss : m.carbon, x, y, 0);
  if (!solid) {
    blades ||= fourBlades();
    F.geo(blades.geo, m.carbon, x, y, 0);
  }
  for (const s of [-1, 1]) {
    F.geo(solid ? printRing(0.04, 0.3095, half, s, R0, 60) : printRing(0.239, 0.3095, half, s, R0), solid ? m.rear : m.front, x, y, 0);
    F.geo(printRing(0.3125, 0.3305, tyre, s, 0.335, 8), m.tyre, x, y, 0);
    if (!solid) F.geo(faceSkin(blades.shape, s, 0.0121), m.front, x, y, 0);
  }
  // valve with a gold cap
  F.cyl(m.silver, 0.0032, 0.0032, 0.03, x, y - (solid ? 0.2 : 0.226), solid ? 0.022 : 0, 0, 0, 0, 10);
  F.cyl(m.gold, 0.0042, 0.0042, 0.01, x, y - (solid ? 0.182 : 0.208), solid ? 0.022 : 0, 0, 0, 0, 10);
  // hub
  const wide = solid ? 0.098 : 0.078;
  F.cyl(m.ano, 0.022, 0.022, wide, x, y, 0, PI / 2, 0, 0, 32);
  F.cyl(m.silver, 0.007, 0.007, wide + 0.04, x, y, 0, PI / 2, 0, 0, 16);
  for (const s of [-1, 1]) {
    if (!solid) F.cyl(m.gloss, 0.034, 0.034, 0.008, x, y, s * 0.0165, PI / 2, 0, 0, 40);
    F.geo(new THREE.TorusGeometry(0.019, 0.0022, 8, 40), m.silver, x, y, s * (wide / 2));
    F.cyl(m.gold, 0.0125, 0.0125, 0.008, x, y, s * (wide / 2 + 0.014), PI / 2, 0, 0, 6);
    F.cyl(m.steel, 0.0055, 0.0055, 0.006, x, y, s * (wide / 2 + 0.022), PI / 2, 0, 0, 6);
  }
}

// ---- drivetrain ------------------------------------------------------------------------

const PITCH = 0.0127 / TAU; // pitch radius per tooth

function drivetrain(F, m) {
  const Z = 0.049;
  const big = 56 * PITCH, small = 18 * PITCH;
  F.geo(sprocket(56, big, 5), m.ano, BB[0], BB[1], Z);
  F.geo(new THREE.TorusGeometry(big - 0.0105, 0.0011, 6, 140), m.gold, BB[0], BB[1], Z + 0.002);
  F.geo(sprocket(18, small), m.silver, RA[0], RA[1], Z);
  F.cyl(m.gold, 0.019, 0.019, 0.012, RA[0], RA[1], Z + 0.006, PI / 2, 0, 0, 6);
  const { links, pins } = chain(RA, small, BB, big);
  F.geo(links, m.gold, 0, 0, Z);
  F.geo(pins, m.silver, 0, 0, Z);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.02;
    F.cyl(m.gold, 0.0048, 0.0048, 0.008, BB[0] + Math.cos(a) * 0.031, BB[1] + Math.sin(a) * 0.031, Z + 0.004, PI / 2, 0, 0, 12);
  }
  cranks(F, m, true);
}

// ---- frame -----------------------------------------------------------------------------

function frame(F, m) {
  const tube = (o) => F.geo(aero(o), o.art ? m.painted : o.white ? m.white : m.carbon);
  const rearClear = [RA[0], RA[1], 0.3445];
  // the black down tube carries the name, dead straight from the bottom bracket to the head
  tube({ art: 'down', path: [[BB[0] - 0.008, BB[1] + 0.004], [0.372, 0.705]], depth: [0.092, 0.104, 0.104, 0.096], width: [0.07, 0.078, 0.078, 0.066] });
  // the top tube is a deep level slab, white
  tube({ art: 'top', path: [[-0.27, 0.775], [-0.1, 0.78], [0.12, 0.783], [0.33, 0.79]], depth: [0.07, 0.066, 0.066, 0.09], width: [0.04, 0.034, 0.034, 0.058] });
  tube({ art: 'head', path: [[0.395, 0.668], [0.37, 0.75], [0.345, 0.835]], depth: [0.085, 0.08, 0.085], width: [0.07, 0.062, 0.062], rings: 24 });
  // seat tube and mast in one, cut away where the disc runs close
  tube({ art: 'seat', path: [[BB[0] + 0.004, BB[1] - 0.012], [-0.15, 0.47], [-0.225, 0.7], [-0.295, 0.945]], depth: [0.072, 0.092, 0.084, 0.058], width: [0.052, 0.036, 0.034, 0.03], clear: rearClear });
  for (const s of [-1, 1]) {
    tube({ art: 'stay', path: [[RA[0] - 0.004, RA[1]], [-0.355, 0.304], [-0.23, 0.279], [BB[0] - 0.008, BB[1]]], depth: [0.026, 0.028, 0.034, 0.048], width: [0.012, 0.016, 0.018, 0.022], z: [s * 0.058, s * 0.052, s * 0.037, s * 0.027] });
    // flat white seat stays that wrap the top of the disc
    tube({ white: true, path: [[-0.215, 0.6], [-0.29, 0.525], [-0.385, 0.44], [RA[0] - 0.003, RA[1] + 0.003]], depth: [0.1, 0.066, 0.042, 0.03], width: [0.03, 0.02, 0.015, 0.012], z: [s * 0.02, s * 0.034, s * 0.05, s * 0.058] });
    tube({ art: 'fork', path: [[FA[0] + 0.001, FA[1] - 0.008], [0.488, 0.44], [0.44, 0.585], [0.395, 0.69]], depth: [0.026, 0.04, 0.052, 0.068], width: [0.013, 0.017, 0.02, 0.026], z: [s * 0.057, s * 0.052, s * 0.043, s * 0.025] });
    F.cyl(m.carbon, 0.019, 0.019, 0.011, RA[0], RA[1], s * 0.058, PI / 2, 0, 0, 24);
    F.cyl(m.carbon, 0.016, 0.016, 0.011, FA[0], FA[1], s * 0.057, PI / 2, 0, 0, 24);
  }
  // the fork crown wraps the bottom of the head tube
  tube({ white: true, path: [[0.404, 0.656], [0.388, 0.706]], depth: [0.07, 0.08], width: [0.09, 0.07], rings: 12 });
}

// ---- front end -------------------------------------------------------------------------

function cockpit(F, m) {
  // the stem is a flat white wing that rises out of the head tube and runs into the bar
  F.geo(aero({ path: [[0.31, 0.82], [0.375, 0.842], [0.43, 0.852]], depth: [0.08, 0.046, 0.026], width: [0.066, 0.074, 0.074], rings: 26, power: 2.8 }), m.white);
  const half = [[0.425, 0.862, 0], [0.44, 0.864, 0.06], [0.45, 0.862, 0.12], [0.458, 0.858, 0.17], [0.485, 0.853, 0.196], [0.52, 0.848, 0.2],
    [0.56, 0.828, 0.2], [0.585, 0.785, 0.2], [0.572, 0.74, 0.2], [0.54, 0.708, 0.2], [0.48, 0.696, 0.198], [0.4, 0.7, 0.196]];
  const bar = [...half.slice(1).reverse().map(([x, y, z]) => [x, y, -z]), ...half];
  // flat on top, round where the hands wrap it
  const flat = (t) => 1 - THREE.MathUtils.smoothstep(Math.abs(t - 0.5), 0.14, 0.235);
  F.geo(sweep({ pts: bar, wide: [0, 0, 1], a: (t) => 0.0125 + 0.0105 * flat(t), b: (t) => 0.0125 - 0.0042 * flat(t), power: 2.4, segs: 220, seg: 28 }), m.tape);
  for (const s of [-1, 1]) F.cyl(m.gold, 0.0138, 0.0138, 0.006, 0.397, 0.7, s * 0.196, 0, 0, PI / 2, 24);
}

/** An omamori on a cord from the saddle rail, hanging straight down whatever the bike does. */
function charm(F, m, lean) {
  const a = [-0.405, 0.98, 0.04];
  const down = [0, -Math.cos(lean), -Math.sin(lean)];
  const at = (d, side = 0) => [a[0], a[1] + down[1] * d - Math.sin(lean) * side, a[2] + down[2] * d + Math.cos(lean) * side];
  const top = at(0.045), mid = at(0.071), end = at(0.097);
  F.tube(m.gold, [a, at(0.02), top], 0.0012, 12, 5);
  F.sphere(m.gold, 0.0035, top[0], top[1], top[2]);
  F.rbox(m.cloth, 0.034, 0.052, 0.011, 0.004, mid[0], mid[1], mid[2], lean, 0, 0);
  for (const side of [1, -1]) {
    const p = at(0.071, side * 0.0058);
    F.plane(m.charm, 0.031, 0.0465, p[0], p[1], p[2], lean, side > 0 ? 0 : PI, 0);
  }
  // a little gold tassel
  for (const dx of [-0.006, 0, 0.006]) F.tube(m.gold, [end, [end[0] + dx, end[1] + down[1] * 0.012, end[2] + down[2] * 0.012], [end[0] + dx * 1.6, end[1] + down[1] * 0.026, end[2] + down[2] * 0.026]], 0.0011, 8, 4);
}

// ---- assembly --------------------------------------------------------------------------

/**
 * `F` is where the tyres meet the road, with its +z side facing the street. The
 * bike rolls about that line towards its left, so its saddle comes to rest against
 * a post at local x -0.383, z -0.42.
 */
export function kintsugiBike(W, F, lean = 0.19) {
  const m = materials();
  const bike = F.child(0, 0, 0, 0, -lean);
  wheel(bike, m, RA, true);
  wheel(bike, m, FA, false);
  frame(bike, m);
  drivetrain(bike, m);
  cockpit(bike, m);
  saddle(bike, m);
  charm(bike, m, lean);
  // soft white key from the street, a warm gold fill behind and a cool light overhead
  W.lights.add({ pos: F.world(0.25, 1.6, 1.2), color: 0xfff0dc, intensity: 2.6, range: 4.2, radius: 0.26 });
  W.lights.add({ pos: F.world(-0.9, 0.8, 0.8), color: 0xffc46a, intensity: 0.8, range: 2.6, radius: 0.2, fog: 0.2 });
  W.lights.add({ pos: F.world(0.4, 1.9, 0.1), color: 0xdbe8ff, intensity: 1.2, range: 3, radius: 0.12, fog: 0.1 });
}

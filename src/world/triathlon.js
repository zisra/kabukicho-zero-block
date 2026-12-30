// The second bike: a TSUNAMI time-trial machine after a modern aero triathlon
// frame. A deep, flat-sided tube set, a tall one-piece front end carrying the
// base bar and aerobars, deep spoked wheels, disc brakes, a 12-speed cassette
// and derailleur. Black carbon, with oil-slick holographic lettering, rolling
// seigaiha waves up from the bottom bracket and a vermilion hanko seal.
// Real dimensions in metres; +x is forward, +z is the chain side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { std } from '../core/materials.js';
import { mulberry32 } from '../core/utils.js';
import {
  aero, sweep, rodGeo, disc, revolve, profile, printRing, wheelSheet, sprocket, saddle, cranks, chainAround,
  parts, printed, sheet, lacquer, RA, FA, BB, SPORT,
} from './tsunami.js';

const PI = Math.PI;
const TAU = PI * 2;
const DEG = PI / 180;
const rnd = mulberry32(31337);
const between = (a, b) => a + (b - a) * rnd();
const MINCHO = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';
const GROUND = '#0b0b0d';

// ---- painting ----------------------------------------------------------------

// where each tube's artwork lives: [first row, tube length mm, face height mm]
const ART = {
  down: [0, 634, 118], top: [2, 560, 40], head: [4, 200, 76],
  fork: [6, 390, 70], seat: [8, 520, 100], stay: [10, 400, 46],
};

/** Oil-slick film: the colours slide from cyan through violet and pink to gold. */
function holo(g, x0, x1, y0 = 0, y1 = 0) {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  [[0, '#6fe6ff'], [0.22, '#a49bff'], [0.45, '#ff8fd0'], [0.68, '#ffd98c'], [0.85, '#9bffc9'], [1, '#6fd0ff']].forEach(([o, c]) => f.addColorStop(o, c));
  return f;
}

/** Wide upright capitals in holographic film, fitted to a box centred on (x, y). */
function holoWord(g, text, x, y, w, h, slant = 0) {
  g.save();
  g.translate(x, y);
  g.font = `900 100px ${SPORT}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(text);
  const cap = m.actualBoundingBoxAscent || 72;
  g.scale(w / m.width, h / cap);
  g.transform(1, 0, slant, 1, 0, 0);
  const f = holo(g, -m.width / 2, m.width / 2, -cap / 2, cap / 2);
  g.fillStyle = f;
  g.strokeStyle = f;
  g.lineWidth = 3;
  g.fillText(text, 0, cap / 2);
  g.strokeText(text, 0, cap / 2);
  g.restore();
}

/**
 * Seigaiha: rows of overlapping scales, each a few rings of wave. Painted over the
 * band between tube positions t0 and t1 and faded out towards `to`.
 */
function waves(g, X, [t0, t1], d, R, [from, to], ink = 0.9) {
  const xa = Math.min(X(t0), X(t1)), xb = Math.max(X(t0), X(t1));
  g.save();
  g.beginPath();
  g.rect(xa, 0, xb - xa, d);
  g.clip();
  const f = holo(g, xa, xb);
  g.lineWidth = R * 0.075;
  for (let j = -1; j < Math.ceil(d / (R * 0.5)) + 2; j++) {
    for (let i = -2; i < Math.ceil((xb - xa) / (R * 2)) + 3; i++) {
      const cx = xa + i * R * 2 + (j % 2 ? R : 0), cy = j * R * 0.5;
      g.fillStyle = GROUND;
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.fill();
      g.strokeStyle = f;
      g.globalAlpha = ink;
      for (const k of [1, 0.78, 0.56, 0.34, 0.12]) {
        g.beginPath();
        g.arc(cx, cy, R * k, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
  // fade the waves back into plain carbon
  const fade = g.createLinearGradient(X(from), 0, X(to), 0);
  fade.addColorStop(0, 'rgba(11,11,13,0)');
  fade.addColorStop(1, 'rgba(11,11,13,1)');
  g.fillStyle = fade;
  g.fillRect(xa, 0, xb - xa, d);
  g.restore();
}

/** A vermilion hanko: the maker's seal, characters cut out of the red. */
function hanko(g, x, y, s, text = ['津', '波']) {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#d4322a';
  g.beginPath();
  g.roundRect(-s / 2, -s / 2, s, s, s * 0.09);
  g.fill();
  // the pad never inks evenly: a thin inset border and a few worn flecks
  g.strokeStyle = GROUND;
  g.lineWidth = s * 0.028;
  g.beginPath();
  g.roundRect(-s * 0.43, -s * 0.43, s * 0.86, s * 0.86, s * 0.05);
  g.stroke();
  g.fillStyle = GROUND;
  g.font = `900 ${s * 0.44}px ${MINCHO}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text[0], 0, -s * 0.215);
  g.fillText(text[1], 0, s * 0.235);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = '#d4322a';
    g.globalAlpha = 0.9;
    g.beginPath();
    g.arc(between(-0.45, 0.45) * s, between(-0.45, 0.45) * s, between(0.006, 0.02) * s, 0, TAU);
    g.fill();
  }
  g.restore();
}

function paintwork() {
  return sheet(ART, (g, paint) => {
    paint('down', (X, L, d) => {
      holoWord(g, 'TSUNAMI', X(0.55), d * 0.5, L * 0.7, d * 0.6);
      waves(g, X, [0, 0.2], d, 15, [0.04, 0.2]);
      holoWord(g, '津波', X(0.93), d * 0.5, 40, d * 0.26);
    });
    paint('top', (X, L, d) => {
      hanko(g, X(0.84), d * 0.5, d * 0.78);
      holoWord(g, 'TSUNAMI', X(0.58), d * 0.5, 92, d * 0.3);
      holoWord(g, 'TT', X(0.46), d * 0.5, 22, d * 0.3);
    });
    paint('head', (X, L, d) => {
      waves(g, X, [0, 1], d, 9, [0.25, 0.85], 0.8);
    });
    paint('fork', (X, L, d) => {
      holoWord(g, 'TSUNAMI', X(0.34), d * 0.5, 150, d * 0.2);
      waves(g, X, [0.56, 1], d, 11, [0.58, 0.86]);
    });
    paint('seat', (X, L, d) => {
      waves(g, X, [0, 0.6], d, 15, [0.1, 0.6]);
      holoWord(g, '津波', X(0.79), d * 0.5, 54, d * 0.34);
    });
    paint('stay', (X, L, d) => holoWord(g, 'TSUNAMI', X(0.56), d * 0.5, 150, d * 0.46));
  });
}

// ---- wheels --------------------------------------------------------------------

const R0 = 0.3125;
const RIM = [[0.236, 0.0004], [0.2405, 0.0062], [0.256, 0.0112], [0.275, 0.0134], [0.292, 0.0141], [0.307, 0.013], [0.3125, 0.0095]];

/** Big widely spaced capitals round the rim, a white patch carrying a red sun. */
const rimGraphics = (depth, tag) => wheelSheet(R0, ({ sector, curved, g, pt, k }) => {
  const mid = R0 - depth / 2;
  for (const turn of [0, 180]) {
    curved('T S U N A M I', turn + 168, mid, depth * 0.68, '#e4e4e0');
    curved(tag, turn + 12, R0 - depth * 0.34, 0.0085, '#a9a9a4');
  }
  // a pale patch with a red sun on it
  sector(-7, 7, R0 - depth + 0.002, R0 - 0.004, '#d6d6d2');
  g.fillStyle = '#cf2a2a';
  g.beginPath();
  g.arc(...pt(0, mid), depth * 0.2 * k, 0, TAU);
  g.fill();
});

function tyrePrint() {
  return wheelSheet(0.335, ({ curved }) => {
    for (const turn of [0, 180]) {
      curved('TSUNAMI  RACE F1', turn + 118, 0.322, 0.0092, '#d6d6d0');
      curved('700×28C', turn + 24, 0.322, 0.0078, '#9a9a94');
    }
  });
}

/**
 * A deep carbon rim laced with bladed spokes. `cross` is how many spokes each
 * one crosses; the two flanges can sit at different distances to dish the wheel.
 */
function wheel(F, m, [x, y], { depth, n, cross, flange, hub, tag }) {
  const f = depth / (R0 - RIM[0][0]);
  const list = RIM.map(([r, z]) => [R0 - (R0 - r) * f, z]);
  const Rin = list[0][0];
  F.geo(new THREE.TorusGeometry(0.3215, 0.0135, 20, 200), m.rubber, x, y, 0);
  for (const s of [-1, 1]) F.geo(new THREE.TorusGeometry(0.3115, 0.0016, 6, 200), m.ano, x, y, s * 0.01);
  F.geo(revolve(list), m.carbon, x, y, 0);
  const half = profile(list);
  const tyre = (r) => Math.sqrt(Math.max(0, 0.0135 ** 2 - (r - 0.3215) ** 2));
  const rim = printed(rimGraphics(depth, tag));
  for (const s of [-1, 1]) {
    F.geo(printRing(Rin + 0.004, 0.3095, half, s, R0), rim, x, y, 0);
    F.geo(printRing(0.3155, 0.3285, tyre, s, 0.335), m.tyre, x, y, 0);
  }
  // spokes: thin bladed wire from each flange out to the rim bed
  const per = n / 2, rh = 0.0215, rs = Rin + 0.003;
  const wires = [];
  for (const side of [1, -1]) {
    const zf = side > 0 ? flange[1] : flange[0];
    const c = side > 0 ? cross[1] : cross[0];
    for (let k = 0; k < per; k++) {
      const ah = (k / per) * TAU + (side > 0 ? 0 : PI / per) + 0.06;
      const lead = k % 2 ? 1 : -1;
      const ar = ah + lead * c * (TAU / per) * 0.5;
      wires.push(rodGeo([x + Math.cos(ah) * rh, y + Math.sin(ah) * rh, zf], [x + Math.cos(ar) * rs, y + Math.sin(ar) * rs, side * 0.0016], 0.0011, 4));
    }
  }
  F.geo(mergeGeometries(wires, false), m.spoke);
  // valve
  F.cyl(m.silver, 0.0032, 0.0032, 0.03, x, y - (Rin - 0.011), 0.0, 0, 0, 0, 10);
  F.cyl(m.ano, 0.0042, 0.0042, 0.01, x, y - (Rin - 0.025), 0.0, 0, 0, 0, 10);
  // hub: shell, flanges, axle ends
  const [zl, zr] = flange;
  F.cyl(m.ano, 0.0125, 0.0125, zr - zl, x, y, (zl + zr) / 2, PI / 2, 0, 0, 24);
  for (const z of flange) F.cyl(m.ano, 0.0225, 0.0225, 0.0045, x, y, z, PI / 2, 0, 0, 36);
  F.cyl(m.silver, 0.0072, 0.0072, hub * 2 + 0.014, x, y, 0, PI / 2, 0, 0, 16);
  for (const s of [-1, 1]) {
    F.geo(new THREE.TorusGeometry(0.0125, 0.0018, 8, 30), m.silver, x, y, s * hub);
    F.cyl(m.silver, 0.0098, 0.0098, 0.006, x, y, s * (hub + 0.0065), PI / 2, 0, 0, 6);
  }
}

// ---- drivetrain ----------------------------------------------------------------

const COGS = [33, 28, 24, 21, 19, 17, 15, 14, 13, 12, 11, 10];
const PITCH = 0.0127 / TAU; // pitch radius per tooth
const CHAIN_Z = 0.0469;

function drivetrain(F, m) {
  const Z = CHAIN_Z;
  const ring = 54 * PITCH;
  F.geo(sprocket(54, ring, 5), m.ano, BB[0], BB[1], Z);
  F.geo(new THREE.TorusGeometry(ring - 0.0105, 0.0011, 6, 140), m.silver, BB[0], BB[1], Z + 0.002);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.02;
    F.cyl(m.silver, 0.0048, 0.0048, 0.008, BB[0] + Math.cos(a) * 0.031, BB[1] + Math.sin(a) * 0.031, Z + 0.004, PI / 2, 0, 0, 12);
  }
  // cassette: twelve cogs, the biggest few cut away, on a freehub body
  COGS.forEach((t, i) => {
    const R = t * PITCH, z = 0.0345 + i * 0.0031;
    F.geo(sprocket(t, R, i < 2 ? 5 : 0), i < 4 ? m.ano : m.steel, RA[0], RA[1], z);
  });
  F.cyl(m.ano, 0.0175, 0.0175, 0.044, RA[0], RA[1], 0.0535, PI / 2, 0, 0, 24);
  F.cyl(m.silver, 0.0125, 0.0125, 0.004, RA[0], RA[1], 0.0725, PI / 2, 0, 0, 24);

  // the cage hangs below the cassette; the chain makes its S through it
  const cog = COGS[4] * PITCH, pulley = 12 * PITCH;
  const P1 = [RA[0] + 0.006, RA[1] - 0.077], P2 = [P1[0] - 0.01, P1[1] - 0.058];
  const { links, pins } = chainAround([
    { c: RA, r: cog, dir: 1 },
    { c: P1, r: pulley, dir: -1 },
    { c: P2, r: pulley, dir: 1 },
    { c: BB, r: ring, dir: 1 },
  ]);
  F.geo(links, m.steel, 0, 0, Z);
  F.geo(pins, m.silver, 0, 0, Z);
  for (const P of [P1, P2]) {
    F.geo(sprocket(12, pulley), m.ano, P[0], P[1], Z);
    F.cyl(m.silver, 0.0075, 0.0075, 0.02, P[0], P[1], Z, PI / 2, 0, 0, 10);
  }
  const ang = Math.atan2(P1[1] - P2[1], P1[0] - P2[0]);
  const mid = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2];
  for (const z of [Z - 0.0095, Z + 0.0095]) {
    F.rbox(m.gloss, 0.011, P1[1] - P2[1] + 0.055, 0.0032, 0.0014, mid[0], mid[1], z, 0, 0, ang - PI / 2);
  }
  // the body hangs from the hanger bolt, outboard of the dropout and clear of the cogs
  F.rbox(m.ano, 0.026, 0.03, 0.006, 0.002, RA[0] + 0.004, RA[1] - 0.008, 0.083);
  F.cyl(m.silver, 0.0055, 0.0055, 0.01, RA[0], RA[1] - 0.004, 0.092, PI / 2, 0, 0, 10);
  for (const dx of [0, 0.014]) F.rbox(m.gloss, 0.009, 0.062, 0.006, 0.003, RA[0] + 0.006 + dx, RA[1] - 0.045, 0.085, 0, 0, -0.08);
  F.rbox(m.gloss, 0.036, 0.044, 0.024, 0.008, P1[0] + 0.004, P1[1] + 0.012, 0.0795);
  F.cyl(m.ano, 0.0105, 0.0105, 0.034, P1[0], P1[1], Z + 0.0285, PI / 2, 0, 0, 16);
  cranks(F, m, true);
}

// ---- frame ---------------------------------------------------------------------

function frame(F, m) {
  const tube = (o) => F.geo(aero(o), o.art ? m.painted : m.carbon);
  const rearClear = [RA[0], RA[1], 0.3445];
  const frontClear = [FA[0], FA[1], 0.3445];
  // deep, flat-sided tubes: the down tube is tall enough to carry the name
  tube({ art: 'down', path: [[BB[0] - 0.008, BB[1] + 0.004], [0.344, 0.728]], depth: [0.1, 0.122, 0.122, 0.104], width: [0.076, 0.082, 0.082, 0.068], clear: frontClear, rings: 64 });
  tube({ art: 'top', path: [[-0.24, 0.738], [-0.05, 0.741], [0.15, 0.746], [0.318, 0.753]], depth: [0.05, 0.034, 0.034, 0.056], width: [0.05, 0.05, 0.05, 0.062] });
  tube({ art: 'head', path: [[0.3585, 0.676], [0.336, 0.742], [0.314, 0.82]], depth: [0.088, 0.078, 0.07], width: [0.07, 0.058, 0.052], rings: 24 });
  // the seat tube is steep and cut away round the rear wheel
  tube({ art: 'seat', path: [[BB[0] + 0.004, BB[1] - 0.014], [-0.146, 0.452], [-0.196, 0.614], [-0.238, 0.756]], depth: [0.104, 0.112, 0.088, 0.062], width: [0.058, 0.038, 0.034, 0.034], clear: rearClear });
  tube({ path: [[-0.241, 0.768], [-0.299, 0.962]], depth: [0.066, 0.05], width: 0.02, rings: 20, power: 2.8 });
  for (const s of [-1, 1]) {
    // wide, flat stays that close the rear triangle
    tube({ art: 'stay', path: [[RA[0] - 0.004, RA[1]], [-0.36, 0.294], [-0.23, 0.274], [BB[0] - 0.008, BB[1]]], depth: [0.026, 0.04, 0.056, 0.074], width: [0.012, 0.016, 0.019, 0.024], z: [s * 0.0745, s * 0.062, s * 0.042, s * 0.029] });
    tube({ path: [[RA[0] - 0.002, RA[1] + 0.003], [-0.372, 0.462], [-0.268, 0.57], [-0.176, 0.642]], depth: [0.02, 0.038, 0.052, 0.064], width: [0.012, 0.013, 0.014, 0.018], z: [s * 0.0745, s * 0.052, s * 0.03, s * 0.012] });
    // a fork that is a deep blade from crown to dropout
    tube({ art: 'fork', path: [[FA[0] + 0.001, FA[1] - 0.008], [0.474, 0.44], [0.412, 0.575], [0.358, 0.7]], depth: [0.03, 0.05, 0.064, 0.084], width: [0.014, 0.018, 0.022, 0.03], z: [s * 0.057, s * 0.052, s * 0.043, s * 0.025] });
    F.cyl(m.carbon, 0.019, 0.019, 0.011, RA[0], RA[1], s * 0.0745, PI / 2, 0, 0, 24);
    F.cyl(m.carbon, 0.016, 0.016, 0.011, FA[0], FA[1], s * 0.057, PI / 2, 0, 0, 24);
  }
  // crown and a fillet where the top tube meets the head
  tube({ path: [[0.378, 0.644], [0.352, 0.71]], depth: [0.074, 0.086], width: [0.094, 0.072], rings: 12 });
  const fillet = new THREE.Shape();
  fillet.moveTo(0.2, 0.728);
  fillet.quadraticCurveTo(0.3, 0.722, 0.328, 0.68);
  fillet.lineTo(0.352, 0.72);
  fillet.lineTo(0.322, 0.778);
  fillet.lineTo(0.2, 0.764);
  F.geo(new THREE.ExtrudeGeometry(fillet, { depth: 0.03, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 5, curveSegments: 24 }).translate(0, 0, -0.015), m.carbon);
  // seat collar
  F.rbox(m.ano, 0.062, 0.012, 0.042, 0.004, -0.244, 0.762, 0, 0, 0, 0.29);
  F.cyl(m.silver, 0.0035, 0.0035, 0.046, -0.27, 0.764, 0, PI / 2, 0, 0, 8);
  // disc brakes on the left
  disc(F, m, FA, -0.0455, 135 * DEG);
  disc(F, m, RA, -0.0555, 52 * DEG);
}

// ---- front end -------------------------------------------------------------------

function cockpit(F, m) {
  // a tall one-piece column carries everything: base bar below, aerobars above
  F.geo(aero({ path: [[0.328, 0.79], [0.314, 0.835], [0.304, 0.874]], depth: [0.062, 0.05, 0.044], width: [0.056, 0.046, 0.044], rings: 20, power: 2.8 }), m.carbon);
  F.rbox(m.gloss, 0.054, 0.006, 0.05, 0.002, 0.3, 0.878, 0, 0, 0, 0.24);
  // armrest bracket and pads
  F.geo(aero({ path: [[0.265, 0.884], [0.335, 0.888], [0.405, 0.889]], depth: 0.013, width: [0.13, 0.17, 0.15], rings: 18, power: 2.4 }), m.carbon);
  for (const s of [-1, 1]) {
    F.rbox(m.rubber, 0.092, 0.024, 0.064, 0.011, 0.328, 0.903, s * 0.095, 0, 0, 0.03);
    F.rbox(m.gloss, 0.04, 0.016, 0.02, 0.004, 0.395, 0.9, s * 0.095);
    for (const x of [0.29, 0.372]) F.cyl(m.silver, 0.0034, 0.0034, 0.004, x, 0.893, s * 0.095, 0, 0, 0, 6);
  }
  // the pod between the extensions
  F.geo(aero({ path: [[0.375, 0.894], [0.43, 0.914], [0.492, 0.903]], depth: [0.02, 0.042, 0.022], width: [0.07, 0.084, 0.06], rings: 26, power: 2.4 }), m.gloss);

  // extensions: flat blades off the pads, then taped grips curling up at the tip
  for (const s of [-1, 1]) {
    const e = [[0.33, 0.9, s * 0.09], [0.42, 0.9, s * 0.081], [0.52, 0.908, s * 0.073], [0.6, 0.924, s * 0.069]];
    F.geo(sweep({ pts: e, wide: [0, 1, 0], a: [0.014, 0.0135, 0.0125, 0.0118], b: [0.0125, 0.0122, 0.012, 0.0117], power: 2.5, segs: 60 }), m.carbon);
    const g = [[0.58, 0.919, s * 0.07], [0.64, 0.937, s * 0.067], [0.688, 0.962, s * 0.066], [0.706, 0.994, s * 0.0665]];
    F.geo(sweep({ pts: g, wide: [0, 1, 0], a: 0.0118, b: 0.0117, power: 2, segs: 50 }), m.rubber);
    F.rbox(m.gloss, 0.016, 0.014, 0.014, 0.005, 0.585, 0.917, s * 0.07);
    // a shifter blip at each tip
    F.rbox(m.ano, 0.013, 0.01, 0.012, 0.004, 0.693, 0.965, s * 0.055);
  }

  // base bar: a flat wing from the column, then round grips forward
  const wing = [[0.355, 0.757, -0.2], [0.348, 0.757, -0.1], [0.346, 0.758, 0], [0.348, 0.757, 0.1], [0.355, 0.757, 0.2]];
  F.geo(sweep({ pts: wing, wide: [1, 0, 0], a: 0.0215, b: 0.0075, power: 2.4, segs: 70 }), m.carbon);
  for (const s of [-1, 1]) {
    const grip = [[0.36, 0.756, s * 0.19], [0.42, 0.753, s * 0.205], [0.49, 0.75, s * 0.209], [0.556, 0.75, s * 0.209]];
    F.geo(sweep({ pts: grip, wide: [0, 1, 0], a: 0.0118, b: 0.0118, power: 2, segs: 50 }), m.rubber);
    F.cyl(m.gloss, 0.012, 0.012, 0.006, 0.558, 0.75, s * 0.209, 0, 0, PI / 2, 16);
    // brake lever blade and its body
    F.rbox(m.gloss, 0.04, 0.026, 0.026, 0.008, 0.536, 0.758, s * 0.206);
    F.geo(aero({ path: [[0.548, 0.744], [0.58, 0.722], [0.592, 0.686], [0.584, 0.652]], depth: [0.016, 0.012, 0.011, 0.007], width: [0.011, 0.008, 0.008, 0.007], z: s * 0.206, rings: 22, seg: 20 }), m.ano);
  }
  // hydraulic hoses from the base of the column out to the levers
  for (const s of [-1, 1]) {
    F.tube(m.rubber, [[0.33, 0.77, s * 0.01], [0.372, 0.768, s * 0.07], [0.43, 0.756, s * 0.18], [0.5, 0.752, s * 0.2]], 0.0024, 30, 6);
  }
}

// ---- assembly --------------------------------------------------------------------

function materials() {
  const art = paintwork();
  return {
    ...parts(),
    painted: std({ map: art, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.13, roughness: 0.3, metalness: 0.2, envMapIntensity: 1.3 }, lacquer),
    tyre: printed(tyrePrint(), 0.08),
    spoke: std({ color: 0x24262b, roughness: 0.26, metalness: 0.95, envMapIntensity: 1.5 }, { wet: 0.15, grime: 0, ao: 0, detail: 'none' }),
  };
}

/**
 * `F` is where the tyres meet the road. The bike rolls about that line towards its
 * left, so its left base-bar grip comes to rest against the wall beside it.
 */
export function triathlonBike(W, F, lean = 0.19) {
  const m = materials();
  const bike = F.child(0, 0, 0, 0, -lean);
  wheel(bike, m, FA, { depth: 0.048, n: 20, cross: [1, 1], flange: [-0.0262, 0.0262], hub: 0.05, tag: '48 | 700C' });
  wheel(bike, m, RA, { depth: 0.058, n: 24, cross: [0, 2], flange: [-0.0385, 0.03], hub: 0.0705, tag: '58 | 700C' });
  frame(bike, m);
  drivetrain(bike, m);
  cockpit(bike, m);
  saddle(bike, m);
  // a pair of soft lights, so the film catches wherever you come across it
  W.lights.add({ pos: F.world(0.3, 1.55, 1.15), color: 0xeef3ff, intensity: 2.6, range: 4.2, radius: 0.26 });
  W.lights.add({ pos: F.world(0.45, 1.9, 0.15), color: 0xdbe8ff, intensity: 1.3, range: 3, radius: 0.12, fog: 0.1 });
  W.lights.add({ pos: F.world(-0.85, 0.9, 0.8), color: 0xff7ab8, intensity: 0.7, range: 2.6, radius: 0.2, fog: 0.2 });
}

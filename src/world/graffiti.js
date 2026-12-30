// Graffiti, the way it really collects on a street: paint on the shutters that
// stay down all night, tags in the alley, stickers on anything at hand height,
// and one big painted cat. All of it ordinary paint and paper. Nothing glows.
// It stays off the sushi counter and the other storefronts that are open.
import * as THREE from 'three';
import { std } from '../core/materials.js';
import { Frame } from '../core/build.js';
import { mulberry32 } from '../core/utils.js';
import { toTexture } from '../core/canvas.js';
import { mural } from './mural.js';

const rnd = mulberry32(2718); // its own dice, so the street's layout does not shift
const between = (a, b) => a + (b - a) * rnd();
const oneOf = (list) => list[Math.floor(rnd() * list.length)];

function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// ---- handwriting ----------------------------------------------------------------

// each letter as the strokes a hand would make, in a box one unit tall
const GLYPHS = {
  A: [[[0.02, 1], [0.45, 0], [0.82, 1.02]], [[0.15, 0.66], [0.72, 0.58]]],
  E: [[[0.8, 0.08], [0.12, 0.02], [0.06, 0.96], [0.8, 0.9]], [[0.1, 0.5], [0.62, 0.45]]],
  I: [[[0.42, 0.02], [0.32, 1]]],
  K: [[[0.14, 0], [0.04, 1.05]], [[0.8, 0.05], [0.12, 0.56], [0.84, 1]]],
  M: [[[0, 1], [0.16, 0.05], [0.45, 0.62], [0.74, 0.02], [0.88, 1]]],
  N: [[[0.04, 1], [0.12, 0], [0.72, 0.96], [0.86, -0.06]]],
  O: [[[0.5, 0.02], [0.1, 0.34], [0.12, 0.84], [0.46, 1], [0.82, 0.72], [0.8, 0.2], [0.44, 0], [0.26, 0.14]]],
  R: [[[0.1, 1.05], [0.14, 0.02], [0.76, 0.12], [0.68, 0.46], [0.16, 0.55], [0.86, 1]]],
  S: [[[0.8, 0.1], [0.36, 0], [0.12, 0.28], [0.72, 0.62], [0.56, 0.98], [0.04, 0.9]]],
  U: [[[0.08, 0], [0.1, 0.8], [0.4, 1], [0.7, 0.76], [0.8, 0], [0.84, 1]]],
  Y: [[[0.06, 0], [0.42, 0.52], [0.84, 0]], [[0.46, 0.5], [0.28, 1.12]]],
  Z: [[[0.06, 0.1], [0.8, 0], [0.08, 0.98], [0.92, 0.86]], [[0.26, 0.52], [0.68, 0.46]]],
};
const NAMES = ['NEKO', 'ZERO', 'YORU', 'KAZE', 'SORA', 'NOISE', 'KAMI', 'MIYA', 'RAIN', 'ASAZ'];

function letters(text, x, y, h, { spacing = 0.8, slant = 0.22, jitter = 0.07 } = {}) {
  const out = [];
  let at = x;
  for (const ch of text) {
    const s = h * between(0.88, 1.12);
    const lift = between(-0.07, 0.07) * h;
    out.push((GLYPHS[ch] || []).map((line) => line.map(([px, py]) => [
      at + (px + between(-jitter, jitter)) * s * 0.78 + (1 - py) * s * slant,
      y + (py + between(-jitter, jitter) * 0.6) * s + lift,
    ])));
    at += s * spacing;
  }
  return out;
}

/** Draws a stroke with its corners eased, as a moving arm would. */
function curve(g, pts) {
  const dense = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    for (const k of [0.2, 0.8, 1]) dense.push([ax + (bx - ax) * k, ay + (by - ay) * k]);
  }
  g.beginPath();
  g.moveTo(dense[0][0], dense[0][1]);
  for (let i = 1; i < dense.length - 1; i++) {
    g.quadraticCurveTo(dense[i][0], dense[i][1], (dense[i][0] + dense[i + 1][0]) / 2, (dense[i][1] + dense[i + 1][1]) / 2);
  }
  g.lineTo(...dense[dense.length - 1]);
  g.stroke();
}

function drip(g, x, y, len, w) {
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + between(-1.5, 1.5), y + len);
  g.stroke();
  g.beginPath();
  g.arc(x, y + len, w * 0.85, 0, 7);
  g.fill();
}

/** A one-colour signature, sprayed (soft edged, runs) or written with a paint marker. */
function tag(g, text, x, y, h, color, w, { spray = true, drips = 2, underline = true, alpha = 0.95 } = {}) {
  const strokes = letters(text, x, y, h).flat();
  const width = text.length * h * 0.8;
  g.save();
  g.strokeStyle = g.fillStyle = color;
  g.lineCap = g.lineJoin = 'round';
  g.globalAlpha = alpha;
  g.lineWidth = w;
  if (spray) {
    g.shadowColor = color;
    g.shadowBlur = w * 0.9;
  }
  strokes.forEach((s) => curve(g, s));
  if (underline) {
    const by = y + h * 1.2;
    curve(g, [[x - h * 0.15, by + h * 0.1], [x + width * 0.45, by - h * 0.03], [x + width * 0.92, by + h * 0.03], [x + width * 1.04, by - h * 0.2]]);
    curve(g, [[x + width * 0.94, by - h * 0.17], [x + width * 1.04, by - h * 0.2], [x + width * 1.07, by - h * 0.08]]);
  }
  g.shadowBlur = 0;
  for (let i = 0; i < drips; i++) {
    const s = oneOf(strokes);
    drip(g, ...s[s.length - 1], between(h * 0.25, h * 0.9), w * 0.36);
  }
  g.restore();
}

/** Fat bubble letters: shadow, black outline, a fill colour, a few highlights. */
function throwUp(g, text, x, y, h, [fill, line, shine]) {
  const word = letters(text, x, y, h, { spacing: 0.76, slant: 0.1, jitter: 0.045 });
  const fat = h * 0.25;
  g.save();
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = line;
  g.lineWidth = fat + h * 0.1;
  g.save();
  g.translate(h * 0.07, h * 0.065);
  word.flat().forEach((s) => curve(g, s));
  g.restore();
  for (const letter of word) {
    g.strokeStyle = line;
    g.lineWidth = fat + h * 0.09;
    letter.forEach((s) => curve(g, s));
    g.strokeStyle = fill;
    g.lineWidth = fat;
    letter.forEach((s) => curve(g, s));
    g.save();
    g.translate(-fat * 0.2, -fat * 0.24);
    g.strokeStyle = shine;
    g.lineWidth = h * 0.028;
    g.setLineDash([h * 0.13, h * 0.52]);
    letter.forEach((s) => curve(g, s));
    g.restore();
  }
  g.strokeStyle = g.fillStyle = fill;
  for (let i = 0; i < 5; i++) {
    const s = oneOf(word.flat());
    const [px, py] = s[s.length - 1];
    drip(g, px + between(-fat, fat) * 0.3, py + fat * 0.4, between(h * 0.15, h * 0.55), h * 0.022);
  }
  g.restore();
}

/** A little cat's head cut from a stencil. */
function stencilCat(g, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.fillStyle = g.strokeStyle = color;
  g.beginPath();
  g.ellipse(0, 0, s, s * 0.82, 0, 0, 7);
  g.fill();
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(k * s * 0.95, -s * 0.2);
    g.lineTo(k * s * 0.82, -s * 1.25);
    g.lineTo(k * s * 0.18, -s * 0.74);
    g.fill();
  }
  g.lineWidth = s * 0.07;
  for (const k of [-1, 1]) {
    for (const dy of [0.12, 0.34]) curve(g, [[k * s * 0.6, s * dy], [k * s * 1.5, s * (dy * 1.6 - 0.12)]]);
  }
  g.globalCompositeOperation = 'destination-out';
  for (const k of [-1, 1]) {
    g.beginPath();
    g.ellipse(k * s * 0.4, -s * 0.12, s * 0.2, s * 0.12, k * -0.35, 0, 7);
    g.fill();
  }
  g.beginPath();
  g.moveTo(-s * 0.12, s * 0.18);
  g.lineTo(s * 0.12, s * 0.18);
  g.lineTo(0, s * 0.34);
  g.fill();
  g.restore();
}

/** Where someone rolled grey paint over last month's work. */
function paintedOver(g, x, y, w, h, color) {
  g.save();
  g.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i++) g.lineTo(x + (w * i) / n, y + between(-9, 9));
  for (let i = n; i >= 0; i--) g.lineTo(x + (w * i) / n + between(-8, 8), y + h + between(-18, 18));
  g.closePath();
  g.globalAlpha = 0.9;
  g.fillStyle = color;
  g.fill();
  g.clip();
  for (let i = 0; i < 18; i++) {
    g.globalAlpha = between(0.05, 0.16);
    g.fillStyle = rnd() > 0.5 ? '#ffffff' : '#000000';
    g.fillRect(x + between(0, w), y - 20, between(8, 36), h * between(0.5, 1.2));
  }
  g.restore();
}

/** Flaking, and (on shutters) the grooves between slats where paint never got. */
function weather(g, w, h, flakes, pitch) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < flakes; i++) {
    g.globalAlpha = between(0.2, 0.95);
    g.fillRect(between(0, w), between(0, h), between(1, 4), between(1, 3));
  }
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = between(0.04, 0.14);
    g.beginPath();
    g.ellipse(between(0, w), between(0, h), between(20, 110), between(8, 45), between(-0.5, 0.5), 0, 7);
    g.fill();
  }
  if (pitch) {
    for (let y = pitch; y < h; y += pitch) {
      g.globalAlpha = 0.65;
      g.fillRect(0, y, w, Math.max(2, pitch * 0.13));
    }
  }
  g.restore();
}

const SCHEMES = [
  ['#c9ced4', '#14161a', '#ffffff'], ['#cf3f52', '#16090c', '#ffd0d4'], ['#2f93b5', '#081824', '#d8f6ff'],
  ['#d3a82c', '#1f1104', '#fff2c0'], ['#4c9a5c', '#09180d', '#dcffd8'], ['#8d5cba', '#12081e', '#f0e0ff'],
];

/** A shutter's worth of history, `wm` by `hm` metres. */
function wallPiece(wm, hm, { shutter = false, big = true } = {}) {
  const w = 1024, h = Math.round((1024 * hm) / wm);
  const [c, g] = sheet(w, h);
  tag(g, oneOf(NAMES), between(30, w * 0.4), between(h * 0.08, h * 0.4), h * between(0.2, 0.3), '#232328', 9, { alpha: 0.7, underline: false });
  paintedOver(g, between(10, w * 0.4), between(h * 0.06, h * 0.34), w * between(0.32, 0.54), h * between(0.34, 0.52), oneOf(['#85888a', '#767a6e', '#938f85']));
  if (big) {
    const name = oneOf(NAMES).slice(0, 4);
    const size = Math.min(h * 0.5, (w * 0.84) / (name.length * 0.76 + 0.25));
    throwUp(g, name, (w - size * (name.length * 0.76 + 0.2)) / 2, h * between(0.28, 0.38), size, oneOf(SCHEMES));
  }
  for (let i = 0; i < (big ? 3 : 4); i++) {
    const size = h * between(0.09, 0.16);
    tag(g, oneOf(NAMES), between(20, w - size * 4), between(h * 0.06, h * 0.72), size, oneOf(['#e8e8e8', '#0e0e10', '#c82c42', '#2563c4', '#e8e8e8']), between(5, 9), { drips: rnd() > 0.5 ? 2 : 0, underline: rnd() > 0.4, alpha: between(0.7, 0.95) });
  }
  stencilCat(g, between(w * 0.1, w * 0.9), between(h * 0.6, h * 0.82), h * 0.07, oneOf(['#0e0e10', '#e8e8e8', '#c82c42']));
  weather(g, w, h, 3200, shutter ? h / (hm / 0.085) : 0);
  return toTexture(c);
}

const paintMaterial = (map) => std({ map, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }, { wet: 0.35, grime: 0.35, ao: 0.2 });

function decal(W, F, x, y, z, w, h, map, spin = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paintMaterial(map));
  F.object(W.scene, m, x, y, z);
  if (spin) m.rotateZ(spin);
}

// ---- stickers and marker tags: one sheet each, sixteen to a sheet ----------------

function stickerSheet() {
  const [c, g] = sheet(1024, 1024);
  const text = (t, x, y, size, color, font = 'sans-serif') => {
    g.fillStyle = color;
    g.font = `900 ${size}px "Hiragino Kaku Gothic ProN", "Yu Gothic", ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, x, y);
  };
  const card = (w, h, fill, radius = 16) => {
    g.fillStyle = '#e9e6de';
    g.beginPath();
    g.roundRect(128 - w / 2, 128 - h / 2, w, h, radius);
    g.fill();
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(128 - w / 2 + 9, 128 - h / 2 + 9, w - 18, h - 18, Math.max(2, radius - 7));
    g.fill();
  };
  const disc = (r, fill) => {
    g.fillStyle = '#e9e6de';
    g.beginPath();
    g.arc(128, 128, r, 0, 7);
    g.fill();
    g.fillStyle = fill;
    g.beginPath();
    g.arc(128, 128, r - 9, 0, 7);
    g.fill();
  };
  const designs = [
    () => { card(232, 168, '#f2efe8'); g.fillStyle = '#c4202c'; g.fillRect(21, 53, 214, 46); text('こんにちは', 128, 77, 28, '#fff'); tag(g, 'NEKO', 56, 118, 44, '#111', 8, { spray: false, drips: 0, underline: false }); },
    () => { disc(104, '#16161a'); stencilCat(g, 128, 142, 48, '#eeeae0'); },
    () => { card(226, 126, '#e2b91e', 8); text('零番', 128, 130, 74, '#15120a'); },
    () => { card(160, 160, '#b81d24', 10); text('雨', 128, 133, 108, '#f4ede0'); },
    () => { card(220, 124, '#f4f2ec', 6); for (let x = 36; x < 218;) { const w = 2 + Math.floor(rnd() * 7); g.fillStyle = '#111'; g.fillRect(x, 84, w, 64); x += w + 3 + Math.floor(rnd() * 5); } text('No.2718', 128, 166, 24, '#111'); },
    () => { disc(100, '#e58aa6'); g.fillStyle = '#fbe9ee'; for (let i = 0; i < 5; i++) { g.save(); g.translate(128, 128); g.rotate((i / 5) * Math.PI * 2); g.beginPath(); g.ellipse(0, -40, 23, 38, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#c4204c'; g.beginPath(); g.arc(128, 128, 14, 0, 7); g.fill(); },
    () => { card(210, 170, '#1d4f86', 22); g.strokeStyle = '#e8eef2'; g.lineWidth = 9; for (let k = 0; k < 3; k++) curve(g, [[40, 105 + k * 32], [75, 80 + k * 32], [105, 108 + k * 32], [140, 80 + k * 32], [172, 108 + k * 32], [214, 86 + k * 32]]); },
    () => { disc(96, '#e8e04a'); g.fillStyle = '#161408'; for (const x of [98, 158]) { g.beginPath(); g.ellipse(x, 104, 11, 20, 0, 0, 7); g.fill(); } g.strokeStyle = '#161408'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 48, 0.35, 2.8); g.stroke(); },
    () => { card(172, 226, '#efece2', 4); text('迷い猫', 128, 48, 36, '#111'); stencilCat(g, 128, 126, 36, '#3a3430'); text('探しています', 128, 190, 22, '#b0141c'); text('白黒・赤い首輪', 128, 218, 16, '#222'); },
    () => { card(236, 96, '#101014', 6); text('ZERO BLOCK', 128, 130, 31, '#f0ece4'); },
    () => { disc(86, '#2f8a5a'); text('猫', 128, 133, 84, '#eef6ee'); },
    () => { card(180, 180, '#f4f2ec', 6); g.fillStyle = '#111'; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if (rnd() > 0.52) g.fillRect(56 + i * 12, 56 + j * 12, 12, 12); for (const [x, y] of [[56, 56], [164, 56], [56, 164]]) { g.fillStyle = '#111'; g.fillRect(x, y, 36, 36); g.fillStyle = '#f4f2ec'; g.fillRect(x + 7, y + 7, 22, 22); g.fillStyle = '#111'; g.fillRect(x + 13, y + 13, 10, 10); } },
    () => { g.fillStyle = '#e9e6de'; g.beginPath(); g.moveTo(128, 18); g.lineTo(240, 214); g.lineTo(16, 214); g.fill(); g.fillStyle = '#d8641c'; g.beginPath(); g.moveTo(128, 40); g.lineTo(220, 201); g.lineTo(36, 201); g.fill(); text('!', 128, 146, 96, '#fff'); },
    () => { card(228, 110, '#a9b0b6', 12); tag(g, 'SORA', 48, 98, 52, '#141418', 9, { spray: false, drips: 0, underline: false }); },
    () => { card(224, 130, '#f4f2ec', 8); tag(g, 'YORU', 46, 88, 62, '#b3162a', 10, { spray: false, drips: 1, underline: false }); },
    () => { g.fillStyle = '#c9c4b6'; g.beginPath(); g.moveTo(50, 70); for (const [x, y] of [[190, 58], [176, 100], [212, 128], [150, 150], [164, 196], [96, 168], [52, 190], [68, 128]]) g.lineTo(x, y); g.fill(); g.fillStyle = '#6a6458'; g.fillRect(80, 100, 70, 9); g.fillRect(86, 122, 46, 7); },
  ];
  designs.forEach((draw, i) => {
    g.save();
    g.translate((i % 4) * 256, Math.floor(i / 4) * 256);
    draw();
    // sun-faded and scuffed
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = between(0.04, 0.3);
    g.fillStyle = '#8a8578';
    g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 160; k++) {
      g.globalAlpha = between(0.3, 1);
      g.fillRect(between(0, 256), between(0, 256), between(1, 7), between(1, 2.5));
    }
    g.restore();
  });
  return toTexture(c);
}

/** Paint-marker tags, white and silver for dark surfaces (0-7), black for pale ones (8-15). */
function markerSheet() {
  const [c, g] = sheet(1024, 1024);
  for (let i = 0; i < 16; i++) {
    const name = oneOf(NAMES).slice(0, 4);
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 256;
    const color = i < 8 ? oneOf(['#e8e8e4', '#b9c0c6', '#e8e8e4', '#d8c25a']) : oneOf(['#0c0c0e', '#0c0c0e', '#8a1020', '#14285a']);
    tag(g, name, x + 128 - name.length * 21, y + 88, 52, color, between(5, 8), { spray: false, drips: rnd() > 0.6 ? 1 : 0, underline: rnd() > 0.5 });
    if (rnd() > 0.65) stencilCat(g, x + 128, y + 196, 17, color);
  }
  return toTexture(c);
}

function cell(geo, i) {
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 4) + uv.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / 4);
  return geo;
}

function paperMaterial(map, roughness) {
  const m = std({ map, alphaTest: 0.45, roughness, polygonOffset: true, polygonOffsetFactor: -2 }, { wet: 0.3, grime: 0.3, ao: 0 });
  m.userData.noReflect = true; // too small to find in a puddle
  return m;
}

export function paintStreet(W) {
  const stickers = paperMaterial(stickerSheet(), 0.32);
  const markers = paperMaterial(markerSheet(), 0.4);

  /** A sticker flat on a wall or panel. */
  const flat = (F, x, y, z, size, ry = 0) => F.geo(cell(new THREE.PlaneGeometry(size, size), Math.floor(rnd() * 16)), stickers, x, y, z, 0, ry, between(-0.28, 0.28));
  const scrawl = (F, x, y, z, size, pale, ry = 0) => F.geo(cell(new THREE.PlaneGeometry(size, size), (pale ? 8 : 0) + Math.floor(rnd() * 8)), markers, x, y, z, 0, ry, between(-0.2, 0.2));
  /** Stickers wrapped round a post of radius `radius(y)`, facing angles `a0` to `a1`. */
  const wrap = (x, z, radius, y0, y1, a0, a1, count, size) => {
    const F = new Frame(W.batch);
    for (let i = 0; i < count; i++) {
      const y = y0 + ((y1 - y0) * (i + rnd() * 0.8)) / count;
      const s = size * between(0.75, 1.2);
      const r = radius(y) + 0.002 + i * 0.00012;
      const arc = Math.min(2.6, s / r);
      F.geo(cell(new THREE.CylinderGeometry(r, r, s, 10, 1, true, between(a0, a1) - arc / 2, arc), Math.floor(rnd() * 16)), stickers, x, y, z);
    }
  };

  // utility poles: thick enough for whole stickers, on the sleeve and above it
  for (const [x, z] of [[-3.65, 9.45], [3.62, -10.8], [-3.65, -39.9], [3.62, -57], [3.62, -24.4]]) {
    const [a0, a1] = x < 0 ? [0.1, 1.7] : [-1.7, -0.1];
    wrap(x, z, () => 0.18, 0.85, 1.7, a0, a1, 4, 0.14);
    wrap(x, z, (y) => 0.17 - 0.0047 * y, 1.84, 2.34, a0, a1, 5, 0.13);
  }
  // lamp posts and the legs of the red gate
  for (const [x, z] of [[-3.45, -16.2], [3.45, -31.5], [-3.45, -52.5]]) wrap(x, z, (y) => 0.065 - 0.0057 * y, 1.05, 1.85, x < 0 ? 0.2 : -1.6, x < 0 ? 1.6 : -0.2, 5, 0.085);
  for (const s of [-1, 1]) wrap(s * 3.55, -3.2, (y) => 0.13 - 0.0041 * y, 0.9, 2.0, s < 0 ? 0 : -1.7, s < 0 ? 1.7 : 0, 5, 0.11);
  // the drain pipes in the alley
  for (const x of [-4.9, -7.3]) wrap(x, -30.2, () => 0.06, 0.8, 1.9, 0, 1.5, 5, 0.09);

  // vending machines: the sides, and the corners of the lower panel
  for (const F of W.vending || []) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) flat(F, s * (0.502 + i * 0.0004), between(0.55, 1.5), between(-0.24, 0.2), between(0.1, 0.19), (s * Math.PI) / 2);
      scrawl(F, s * 0.504, between(0.75, 1.25), between(-0.14, 0.1), 0.38, false, (s * Math.PI) / 2);
    }
    for (const s of [-1, 1]) if (rnd() > 0.3) flat(F, s * between(0.34, 0.4), between(0.2, 0.62), 0.343, between(0.08, 0.12));
  }

  // the two bar doorways: tags on the tile either side, stickers on the frame and door
  for (const F of W.barDoors || []) {
    scrawl(F, -0.42, 1.14, -0.044, 0.42, false);
    scrawl(F, 1.2, 1.5, -0.044, 0.38, false);
    scrawl(F, 1.18, 0.62, -0.044, 0.34, false);
    for (const [x, y] of [[-0.31, 1.72], [-0.34, 1.52], [1.1, 1.03], [1.13, 0.9]]) flat(F, x, y, -0.043, between(0.09, 0.13));
    for (const [x, y] of [[0.18, 1.62], [0.23, 1.14], [0.62, 1.05]]) flat(F, x, y, -2.322, between(0.08, 0.11));
  }

  // paint on every shutter that is down
  for (const spot of W.graffiti || []) {
    const shutter = spot.shutter;
    const w = Math.min(spot.w * (shutter ? 1.35 : 1.1), 3.3), h = shutter ? 1.75 : spot.h * 1.15;
    decal(W, spot.F, spot.x, shutter ? Math.max(spot.y, 1.15) : spot.y, spot.z, w, h, wallPiece(w, h, { shutter }));
  }
  // the roll-down door in the gap by the utility pole
  decal(W, Frame.at(W.batch, 5.665, 1.12, -25.1, -Math.PI / 2), 0, 0, 0, 2.3, 1.8, wallPiece(2.3, 1.8, { shutter: true }));

  // the side alley, where nobody ever paints it out for long
  const left = (x, y) => Frame.at(W.batch, x, y, -30.264, 0);
  const right = (x, y) => Frame.at(W.batch, x, y, -27.536, Math.PI);
  decal(W, right(-8.1, 1.35), 0, 0, 0, 2.2, 1.35, wallPiece(2.2, 1.35));
  decal(W, left(-8.9, 1.5), 0, 0, 0, 1.7, 1.2, wallPiece(1.7, 1.2, { big: false }));
  decal(W, right(-6.1, 1.3), 0, 0, 0, 1.5, 1.1, wallPiece(1.5, 1.1, { big: false }));
  for (const [F, x] of [[left, -4.45], [left, -5.45], [left, -7.8], [right, -4.4], [right, -7.0], [right, -9.4]]) {
    scrawl(F(x, between(1.0, 1.9)), 0, 0, 0, between(0.45, 0.75), false);
  }
  for (let i = 0; i < 14; i++) flat((i % 2 ? left : right)(between(-7.5, -4.3), between(0.9, 2.0)), 0, 0, 0.001 + i * 0.0001, between(0.09, 0.16));

  if (W.mural) mural(W, W.mural.F, W.mural.width);
}

// Manufactured things you can walk right up to: vending machines, air
// conditioners, bicycles, bins, crates and cones, built part by part.
import * as THREE from 'three';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { mulberry32, rand, pick, chance } from '../core/utils.js';
import { rod } from './props.js';
import { atlasPlane } from './facade.js';

// separate dice for decoration, so the shared sequence (and the layout) holds
const R = mulberry32(31337);
const own = (a, b) => a + (b - a) * R();
const ownPick = (arr) => arr[Math.floor(R() * arr.length)];
/** Takes the one draw a bicycle's paint pick takes, where a bicycle used to stand, so nothing built after it changes. */
export const spareDraw = () => R();
const PI = Math.PI;

const ringCache = new Map();
function ring(r, t, radial = 4, seg = 28) {
  const key = `${r.toFixed(4)},${t},${radial},${seg}`;
  if (!ringCache.has(key)) ringCache.set(key, new THREE.TorusGeometry(r, t, radial, seg));
  return ringCache.get(key);
}

// ---- artwork -----------------------------------------------------------------

const DRINKS = [
  ['緑茶', '#1f5c2a', '#e8f0c8', 'leaf'], ['珈琲', '#2a160c', '#e0b878', 'bean'], ['天然水', '#d8eef8', '#14589a', 'peak'], ['麦茶', '#9a6a18', '#fff0c8', 'grain'],
  ['COLA', '#b01218', '#ffffff', 'wave'], ['檸檬', '#e8c818', '#1a4a14', 'slice'], ['ココア', '#6a3218', '#ffe0c0', 'bean'], ['烏龍', '#1c1a16', '#d8a840', 'leaf'],
];

function drinkSheet() {
  const [c, g] = C.canvas(1024, 512);
  DRINKS.forEach(([name, bg, fg, art], k) => {
    const x = (k % 4) * 256, y = Math.floor(k / 4) * 256;
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, 256, 256);
    g.clip();
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, bg);
    gr.addColorStop(0.5, bg);
    gr.addColorStop(1, bg);
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = fg;
    g.fillRect(0, 14, 256, 6);
    g.fillRect(0, 232, 256, 10);
    g.globalAlpha = 0.85;
    g.strokeStyle = fg;
    g.lineWidth = 5;
    if (art === 'peak') {
      g.beginPath();
      g.moveTo(68, 190);
      g.lineTo(112, 128);
      g.lineTo(132, 154);
      g.lineTo(154, 118);
      g.lineTo(196, 190);
      g.closePath();
      g.fill();
    } else if (art === 'wave') {
      for (let j = 0; j < 3; j++) {
        g.beginPath();
        for (let t = 0; t <= 256; t += 8) g.lineTo(t, 160 + j * 20 + Math.sin(t / 26 + j) * 14);
        g.stroke();
      }
    } else if (art === 'slice') {
      g.beginPath();
      g.arc(128, 168, 42, 0, 7);
      g.stroke();
      for (let j = 0; j < 8; j++) {
        g.beginPath();
        g.moveTo(128, 168);
        g.lineTo(128 + Math.cos(j * 0.785) * 40, 168 + Math.sin(j * 0.785) * 40);
        g.stroke();
      }
    } else {
      for (let j = 0; j < 5; j++) {
        g.save();
        g.translate(92 + j * 18, 160 + (j % 2) * 24);
        g.rotate(j - 2);
        g.beginPath();
        g.ellipse(0, 0, art === 'grain' ? 5 : 11, art === 'bean' ? 16 : 22, 0, 0, 7);
        g.fill();
        g.strokeStyle = bg;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -16);
        g.lineTo(0, 16);
        g.stroke();
        g.restore();
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = fg;
    C.fitText(g, name, 128, 76, 118, 62, name === 'COLA' ? C.GOTHIC : C.MINCHO, 900);
    C.fitText(g, 'PREMIUM SELECT', 128, 118, 108, 15, C.GOTHIC, 700);
    C.fitText(g, '500ml 清涼飲料水', 128, 216, 104, 12, C.GOTHIC, 500);
    // small print and a barcode round the back
    for (let j = 0; j < 12; j++) g.fillRect(8, 50 + j * 11, own(24, 46), 3);
    g.fillStyle = '#fff';
    g.fillRect(212, 150, 38, 56);
    g.fillStyle = '#111';
    for (let j = 0; j < 22; j++) g.fillRect(215 + j * 1.5, 154, R() > 0.5 ? 1 : 0.6, 46);
    // a highlight, as printed on the can
    const hl = g.createLinearGradient(80, 0, 110, 0);
    hl.addColorStop(0, 'rgba(255,255,255,0)');
    hl.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl;
    g.fillRect(80, 0, 30, 256);
    g.restore();
  });
  return C.toTexture(c);
}

/** Price cards (cold in the top two rows, hot below) and the plates. 4×4. */
function tagSheet() {
  const [c, g] = C.canvas(512, 256);
  const prices = [110, 130, 140, 160, 180, 120, 150, 100];
  for (let k = 0; k < 16; k++) {
    const x = (k % 4) * 128, y = Math.floor(k / 4) * 64;
    const hot = k >= 8;
    g.fillStyle = '#f4f4ee';
    g.fillRect(x, y, 128, 64);
    g.fillStyle = '#111';
    C.fitText(g, `¥${prices[k % 8]}`, x + 64, y + 21, 110, 36, C.GOTHIC, 900);
    g.fillStyle = hot ? '#c8201a' : '#1468c8';
    g.fillRect(x + 4, y + 40, 120, 21);
    g.fillStyle = '#fff';
    C.fitText(g, hot ? 'あったか〜い' : 'つめた〜い', x + 64, y + 51, 110, 17, C.GOTHIC, 800);
  }
  return C.toTexture(c);
}

function plateSheet() {
  const [c, g] = C.canvas(512, 256);
  // left: rating plate. right top: pickup flap. right bottom: recycling label
  g.fillStyle = '#d8d8d0';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#1a1a1a';
  C.fitText(g, 'ルームエアコン 室外機', 128, 28, 230, 22);
  for (let j = 0; j < 9; j++) {
    g.fillRect(16, 56 + j * 20, 90, 4);
    g.fillRect(124, 56 + j * 20, own(40, 116), 4);
  }
  g.strokeStyle = '#333';
  g.lineWidth = 3;
  g.strokeRect(8, 8, 240, 240);
  g.fillStyle = '#14161a';
  g.fillRect(256, 0, 256, 128);
  g.fillStyle = '#e8e8e0';
  C.fitText(g, '取り出し口', 384, 52, 220, 40);
  C.fitText(g, 'PUSH', 384, 96, 200, 28);
  g.fillStyle = '#f2f2ea';
  g.fillRect(256, 128, 256, 128);
  g.fillStyle = '#146a34';
  C.fitText(g, 'あき容器入れ', 384, 164, 226, 38);
  C.fitText(g, 'カン・ビン・ペット', 384, 218, 226, 30);
  return C.toTexture(c);
}

/** Light spilling down the back of the cabinet from the tube over each shelf. */
function cabinetGlow() {
  const [c, g] = C.canvas(256, 512);
  const yOf = (m) => 512 - ((m - 0.759) / 0.952) * 512;
  g.fillStyle = '#7c848e';
  g.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 3; row++) {
    const top = yOf(0.836 + row * 0.314 + 0.287), bottom = yOf(0.836 + row * 0.314);
    const gr = g.createLinearGradient(0, top, 0, bottom);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.18, '#e4eaf0');
    gr.addColorStop(1, '#6e7680');
    g.fillStyle = gr;
    g.fillRect(0, top, 256, bottom - top);
  }
  const side = g.createLinearGradient(0, 0, 256, 0);
  side.addColorStop(0, 'rgba(0,0,0,0.5)');
  side.addColorStop(0.14, 'rgba(0,0,0,0)');
  side.addColorStop(0.86, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = side;
  g.fillRect(0, 0, 256, 512);
  // the ribbed liner
  g.fillStyle = 'rgba(0,0,0,0.09)';
  for (let x = 4; x < 256; x += 9) g.fillRect(x, 0, 2, 512);
  return C.toTexture(c);
}

let kit;
function getKit() {
  if (kit) return kit;
  const drinks = drinkSheet();
  const tags = tagSheet();
  const plates = plateSheet();
  const lit = (color, intensity) => std({ color: 0x101010, emissive: color, emissiveIntensity: intensity, roughness: 0.3 }, { wet: 0, grime: 0, ao: 0, detail: 'none' });
  const clean = { wet: 0, grime: 0, ao: 0, detail: 'none' };
  kit = {
    label: std({ map: drinks, emissiveMap: drinks, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.22, metalness: 0.2 }, clean),
    tag: std({ map: tags, emissiveMap: tags, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.3 }, clean),
    plate: std({ map: plates, emissiveMap: plates, emissive: 0xffffff, emissiveIntensity: 0.07, roughness: 0.45 }, { wet: 0.3, grime: 0.4, ao: 0, detail: 'plastic' }),
    liquids: [0x6a5a10, 0x8ab4c8, 0x3a1c08, 0x1c0903, 0xb89a10, 0xa84a0c].map((c) => std({ color: c, emissive: c, emissiveIntensity: 0.45, roughness: 0.07, envMapIntensity: 1.3 }, clean)),
    cabinet: std({ color: 0x30343a, emissive: 0xdfeaff, emissiveMap: cabinetGlow(), emissiveIntensity: 2.7, roughness: 0.35 }, clean),
    strip: lit(0xf4f8ff, 4.2),
    rim: lit(0x35b8ff, 3.4),
    blue: lit(0x2a8cff, 2.6),
    red: lit(0xff3418, 2.6),
    green: lit(0x40ff90, 2.2),
    flap: std({ color: 0x0c1014, roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 1.6 }, clean),
    void: std({ color: 0x030303, roughness: 1 }, clean),
    fender: std({ color: 0xaeb4ba, metalness: 0.9, roughness: 0.28, side: THREE.DoubleSide }, { wet: 0.8, grime: 0.45, ao: 0.3, detail: 'metal' }),
  };
  return kit;
}

// ---- vending machine ---------------------------------------------------------

const VENDING = [
  { body: '#c3161c', accent: '#8e0d12', name: 'あおぞら飲料', promo: '新発売' },
  { body: '#e8e8e4', accent: '#1463b8', name: 'MIZU 水の都', promo: 'ホット&コールド' },
  { body: '#123a72', accent: '#0a2248', name: 'BOSS猫 珈琲', promo: '深夜の一杯' },
];
const frontCache = [];

function cellUV(g, cell, cols, rows) {
  const uv = g.attributes.uv;
  const i = cell % cols, j = Math.floor(cell / cols);
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k) * 0.996 + 0.002) / cols, 1 - (j + 1 - uv.getY(k) * 0.996 - 0.002) / rows);
  return g;
}

/** A piece of the old painted front, reused for the lit panels. */
function crop(w, h, x0, y0, x1, y1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (x0 + uv.getX(k) * (x1 - x0)) / 512, 1 - (y1 - uv.getY(k) * (y1 - y0)) / 920);
  return g;
}

const canGeo = new Map();
function wrapGeo(r, h, cell) {
  const key = `${r},${h},${cell}`;
  if (!canGeo.has(key)) canGeo.set(key, cellUV(new THREE.CylinderGeometry(r, r, h, 22, 1, true, PI), cell, 4, 2));
  return canGeo.get(key);
}

const shoulderGeo = new THREE.LatheGeometry([[0.033, 0], [0.0315, 0.011], [0.024, 0.026], [0.0135, 0.036], [0.012, 0.045]].map(([x, y]) => new THREE.Vector2(x, y)), 20);

function can(F, k, M, x, y, z, cell, slim) {
  const h = slim ? 0.108 : 0.13, r = slim ? 0.027 : 0.033;
  F.geo(wrapGeo(r, h - 0.016, cell), k.label, x, y + h / 2, z);
  F.cyl(M.alu, r * 0.84, r, 0.009, x, y + h - 0.0045, z, 0, 0, 0, 20);
  F.cyl(M.alu, r, r * 0.84, 0.009, x, y + 0.0045, z, 0, 0, 0, 20);
  F.geo(ring(r * 0.82, 0.0018, 4, 20), M.chrome, x, y + h + 0.0005, z, PI / 2);
  F.box(M.steel, 0.012, 0.002, 0.02, x, y + h + 0.001, z + 0.006);
}

function bottle(F, k, M, x, y, z, cell, liquid, cap) {
  F.cyl(liquid, 0.033, 0.026, 0.014, x, y + 0.007, z, 0, 0, 0, 20);
  F.cyl(liquid, 0.033, 0.033, 0.042, x, y + 0.035, z, 0, 0, 0, 20);
  F.geo(ring(0.0322, 0.0022, 4, 22), liquid, x, y + 0.028, z, PI / 2);
  F.geo(ring(0.0322, 0.0022, 4, 22), liquid, x, y + 0.045, z, PI / 2);
  F.geo(wrapGeo(0.0338, 0.074, cell), k.label, x, y + 0.093, z);
  F.cyl(liquid, 0.033, 0.033, 0.016, x, y + 0.138, z, 0, 0, 0, 20);
  F.geo(shoulderGeo, liquid, x, y + 0.146, z);
  F.geo(ring(0.0135, 0.0022, 4, 16), M.plasticWhite, x, y + 0.19, z, PI / 2);
  F.cyl(cap, 0.015, 0.015, 0.018, x, y + 0.202, z, 0, 0, 0, 16);
}

export function vendingMachine(W, F, variant = 0) {
  (W.vending ||= []).push(F); // for the stickers
  const v = variant % 3;
  const th = VENDING[v];
  if (!frontCache[v]) {
    const art = C.vendingFront(th);
    frontCache[v] = std({ map: art.map, emissiveMap: art.emissive, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.18 }, { wet: 0.25, grime: 0.15, ao: 0.2, detail: 'gloss' });
  }
  const front = frontCache[v];
  const k = getKit();
  const M = W.M;
  const body = [M.paintRed, M.paintWhite, M.paintBlue][v];

  // carcass, and a door built around the display window
  F.rbox(body, 1.0, 1.84, 0.5, 0.03, 0, 0.98, -0.09);
  F.rbox(body, 1.0, 0.7, 0.19, 0.022, 0, 0.41, 0.245);
  F.rbox(body, 1.0, 0.19, 0.19, 0.022, 0, 1.805, 0.245);
  for (const s of [-1, 1]) F.box(body, 0.064, 0.96, 0.184, s * 0.468, 1.235, 0.243);
  F.plane(k.cabinet, 0.874, 0.952, 0, 1.235, 0.172);

  const offset = v * 3;
  for (let row = 0; row < 3; row++) {
    const y = 0.836 + row * 0.314;
    F.box(M.plasticWhite, 0.874, 0.012, 0.15, 0, y - 0.006, 0.236);
    F.box(k.strip, 0.86, 0.007, 0.012, 0, y + 0.287, 0.302);
    F.box(M.alu, 0.874, 0.06, 0.012, 0, y - 0.042, 0.314);
    for (let i = 0; i < 8; i++) {
      const x = -0.378 + i * 0.108;
      // two of each, as they are stocked
      const cell = (offset + row * 3 + (i >> 1)) % 8;
      const hot = row === 0 && i > 3;
      if (row === 0) can(F, k, M, x, y, 0.262, cell, i % 4 > 1);
      else if (row === 1 && i > 5) can(F, k, M, x, y, 0.262, cell, false);
      else bottle(F, k, M, x, y, 0.262, cell, k.liquids[[0, 2, 1, 5, 3, 4, 2, 3][cell]], [M.plasticGreen, M.plasticBlack, M.plasticWhite, M.plasticYellow, M.plasticRed, M.plasticYellow, M.plasticRed, M.plasticBlack][cell]);
      // the one waiting behind
      F.geo(wrapGeo(0.0338, 0.074, cell), k.label, x + 0.008, y + (row === 0 ? 0.06 : 0.093), 0.2);
      F.geo(atlasPlane(0.074, 0.034, (i + row + v) % 4, (hot ? 2 : 0) + ((i + row) >> 2) % 2, 4, 4), k.tag, x, y - 0.03, 0.3215);
      F.rbox(M.chrome, 0.056, 0.022, 0.008, 0.003, x, y - 0.061, 0.322);
      F.rbox(hot ? k.red : k.blue, 0.044, 0.012, 0.008, 0.003, x, y - 0.061, 0.3265);
    }
  }
  F.plane(M.glass, 0.874, 0.952, 0, 1.235, 0.336);
  // a cold LED rim up both sides of the window, as on the newer machines
  for (const s of [-1, 1]) F.box(k.rim, 0.009, 0.97, 0.007, s * 0.4575, 1.235, 0.3495);
  F.box(k.rim, 0.9, 0.009, 0.007, 0, 1.7255, 0.3495);
  // window frame with its gasket
  for (const [w, h, x, y] of [[0.92, 0.022, 0, 1.719], [0.92, 0.022, 0, 0.751], [0.022, 0.99, -0.448, 1.235], [0.022, 0.99, 0.448, 1.235]]) {
    F.box(M.alu, w, h, 0.016, x, y, 0.342);
    F.box(M.rubber, w > h ? w - 0.03 : 0.007, w > h ? 0.007 : h - 0.03, 0.006, x * 0.975, 1.235 + (y - 1.235) * 0.976, 0.346);
  }

  // lit name across the top, advert below
  F.geo(crop(0.89, 0.12, 28, 22, 484, 70), front, 0, 1.808, 0.3415);
  F.geo(crop(0.5, 0.275, 32, 612, 302, 762), front, -0.19, 0.575, 0.3415);
  for (const [w, h, x, y] of [[0.52, 0.01, -0.19, 0.718], [0.52, 0.01, -0.19, 0.432], [0.01, 0.29, -0.447, 0.575], [0.01, 0.29, 0.067, 0.575]]) F.box(M.alu, w, h, 0.008, x, y, 0.343);

  // the money end
  F.rbox(M.alu, 0.3, 0.31, 0.012, 0.012, 0.27, 0.575, 0.343);
  F.box(M.plasticBlack, 0.13, 0.05, 0.008, 0.2, 0.686, 0.352);
  for (let i = 0; i < 4; i++) F.box(k.green, 0.014, 0.024, 0.002, 0.164 + i * 0.024, 0.686, 0.357);
  F.rbox(M.chrome, 0.055, 0.09, 0.016, 0.01, 0.362, 0.664, 0.354);
  F.box(M.plasticBlack, 0.006, 0.048, 0.004, 0.362, 0.668, 0.3635);
  F.rbox(M.plasticBlack, 0.17, 0.044, 0.018, 0.007, 0.222, 0.605, 0.354);
  F.box(M.chrome, 0.12, 0.006, 0.004, 0.215, 0.605, 0.364);
  F.box(k.green, 0.009, 0.009, 0.004, 0.292, 0.605, 0.364);
  F.cyl(M.paintBlue, 0.046, 0.046, 0.014, 0.208, 0.51, 0.354, PI / 2, 0, 0, 28);
  F.geo(ring(0.046, 0.0045, 6, 32), k.blue, 0.208, 0.51, 0.362);
  F.geo(ring(0.022, 0.0025, 4, 24), M.plasticWhite, 0.208, 0.51, 0.362);
  F.rbox(M.chrome, 0.036, 0.036, 0.03, 0.012, 0.33, 0.525, 0.362);
  F.cyl(M.chrome, 0.015, 0.015, 0.012, 0.385, 0.462, 0.353, PI / 2, 0, 0, 18);
  F.box(M.plasticBlack, 0.003, 0.016, 0.003, 0.385, 0.462, 0.36);
  for (const sx of [0.135, 0.405]) for (const sy of [0.437, 0.713]) F.cyl(M.steel, 0.006, 0.006, 0.006, sx, sy, 0.351, PI / 2, 0, 0, 8);

  // change cup and delivery flap
  F.rbox(M.chrome, 0.1, 0.066, 0.036, 0.014, 0.355, 0.345, 0.346);
  F.rbox(k.void, 0.072, 0.038, 0.012, 0.01, 0.355, 0.35, 0.362);
  F.rbox(M.plasticBlack, 0.7, 0.18, 0.024, 0.012, -0.09, 0.265, 0.34);
  F.geo(atlasPlane(0.2, 0.08, 1, 0, 2, 2), k.plate, -0.09, 0.265, 0.353);
  F.box(k.flap, 0.65, 0.135, 0.006, -0.09, 0.264, 0.368, 0.09);
  F.rbox(M.alu, 0.72, 0.018, 0.045, 0.006, -0.09, 0.168, 0.355);

  // seams, hinges, side vents, rain cap, feet, anchor plates
  F.box(M.rubber, 0.99, 0.004, 0.004, 0, 0.737, 0.3405);
  F.box(M.rubber, 0.99, 0.004, 0.004, 0, 0.405 - 0.253, 0.3405);
  for (const y of [0.35, 1.0, 1.62]) F.cyl(M.steel, 0.012, 0.012, 0.09, -0.502, y, 0.315, 0, 0, 0, 10);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) F.box(M.plasticBlack, 0.004, 0.011, 0.26, s * 0.5015, 0.16 + i * 0.028, -0.1);
    for (const y of [0.1, 0.6, 1.2, 1.8]) F.cyl(M.steel, 0.008, 0.008, 0.006, s * 0.501, y, 0.1, 0, 0, PI / 2, 8);
    for (const z of [-0.26, 0.28]) F.cyl(M.iron, 0.024, 0.032, 0.05, s * 0.42, 0.025, z, 0, 0, 0, 12);
    F.box(M.steel, 0.1, 0.008, 0.1, s * 0.46, 0.008, 0.34);
    F.cyl(M.iron, 0.012, 0.012, 0.018, s * 0.47, 0.018, 0.36, 0, 0, 0, 6);
  }
  F.box(M.plasticBlack, 0.93, 0.05, 0.62, 0, 0.055, 0);
  F.rbox(M.steel, 1.035, 0.026, 0.72, 0.01, 0, 1.912, 0);
  F.geo(atlasPlane(0.17, 0.13, 0, 0, 2, 1), k.plate, 0.503, 1.3, -0.05, 0, PI / 2);
  F.geo(atlasPlane(0.22, 0.11, 1, 1, 2, 2), k.plate, -0.503, 1.1, -0.04, 0, -PI / 2, 0.04);
  F.tube(M.rubber, [[0.44, 0.34, -0.33], [0.56, 0.18, -0.28], [0.62, 0.02, -0.05], [0.55, 0.012, -0.3]], 0.013, 20, 6);

  const normal = F.dir(0, 0, 1);
  W.lights.add({ pos: F.world(0, 1.35, 0.52), color: v === 0 ? 0xffd9d0 : 0xd6e8ff, intensity: 2.4, range: 5.2, radius: 0.35, axis: F.dir(1, 0, 0).multiplyScalar(0.35), normal, directional: 0.9 });
  W.emitters.push({ type: 'hum', pos: F.world(0, 0.5, 0.2) });
}

// ---- air conditioner ---------------------------------------------------------

const bladeGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0.03, -0.014);
  s.quadraticCurveTo(0.09, -0.08, 0.183, -0.062);
  s.quadraticCurveTo(0.208, 0.0, 0.17, 0.068);
  s.quadraticCurveTo(0.1, 0.052, 0.03, 0.022);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 7);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getY(i) * 0.1);
  g.computeVertexNormals();
  return g;
})();

const _z = new THREE.Vector3(0, 0, 1);
/** A pipe lagged in white tape, wound turn by turn. */
function lagged(F, M, pts, r) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  F.geo(new THREE.TubeGeometry(curve, 20, r, 8, false), M.plasticWhite);
  const n = Math.floor(curve.getLength() / 0.034);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const g = ring(r, 0.0016, 3, 10).clone();
    const p = curve.getPointAt(t);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_z, curve.getTangentAt(t).add(new THREE.Vector3(0.18, 0, 0)).normalize()));
    F.geo(g, i % 5 === 0 ? M.paintGray : M.paintCream, p.x, p.y, p.z);
    g.dispose();
  }
}

export function acUnit(W, F, w = 0.78) {
  const M = W.M;
  const k = getKit();
  F.rbox(M.paintCream, w, 0.55, 0.3, 0.022, 0, 0, 0);
  F.rbox(M.paintCream, w + 0.022, 0.026, 0.325, 0.009, 0, 0.278, 0.002);

  // fan in its bell mouth, behind a wire guard
  const cx = -w * 0.15;
  F.cyl(k.void, 0.218, 0.218, 0.006, cx, 0, 0.151, PI / 2, 0, 0, 32);
  F.geo(ring(0.226, 0.016, 8, 40), M.paintCream, cx, 0, 0.158);
  const spin = own(0, 1.5);
  for (let i = 0; i < 4; i++) F.geo(bladeGeo, M.paintGray, cx, 0, 0.162, 0, 0, spin + (i * PI) / 2);
  F.cyl(M.plasticBlack, 0.044, 0.044, 0.014, cx, 0, 0.165, PI / 2, 0, 0, 18);
  for (let r = 0.052; r < 0.225; r += 0.028) F.geo(ring(r, 0.0024, 4, 32), M.paintCream, cx, 0, 0.19 - r * r * 0.3);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + 0.1;
    rod(F, M.paintCream, [cx + Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.193], [cx + Math.cos(a) * 0.228, Math.sin(a) * 0.228, 0.172], 0.0024, 4);
  }
  F.cyl(M.paintCream, 0.036, 0.036, 0.01, cx, 0, 0.193, PI / 2, 0, 0, 18);
  F.cyl(M.chrome, 0.013, 0.013, 0.006, cx, 0, 0.2, PI / 2, 0, 0, 12);

  // service side: seam, badge, rating plate, slots, screws
  F.box(M.rubber, 0.004, 0.5, 0.003, w * 0.2, -0.005, 0.1505);
  F.rbox(M.chrome, 0.072, 0.02, 0.005, 0.0024, w * 0.345, 0.2, 0.1525);
  F.geo(atlasPlane(0.095, 0.095, 0, 0, 2, 1), k.plate, w * 0.345, 0.09, 0.1515);
  for (let i = 0; i < 7; i++) F.rbox(M.paintGray, w * 0.2, 0.01, 0.006, 0.003, w * 0.345, -0.02 - i * 0.029, 0.1505);
  for (const sx of [-w / 2 + 0.032, w * 0.2 - 0.025, w * 0.2 + 0.025, w / 2 - 0.032]) for (const sy of [-0.235, 0.235]) F.cyl(M.steel, 0.0075, 0.0075, 0.006, sx, sy, 0.151, PI / 2, 0, 0, 8);
  // coil fins showing down the other side
  for (let i = 0; i < 17; i++) F.box(M.alu, 0.004, 0.43, 0.0045, -w / 2 - 0.0012, -0.01, -0.135 + i * 0.0115);
  for (const y of [-0.12, 0.1]) F.box(M.copper, 0.006, 0.012, 0.21, -w / 2 - 0.003, y, -0.04);

  // angle brackets bolted to the wall
  for (const s of [-1, 1]) {
    const x = s * w * 0.35;
    F.box(M.iron, 0.034, 0.03, 0.38, x, -0.297, -0.005);
    F.box(M.iron, 0.04, 0.3, 0.012, x, -0.4, -0.192);
    rod(F, M.iron, [x, -0.52, -0.19], [x, -0.305, 0.12], 0.011, 6);
    for (const y of [-0.29, -0.52]) F.cyl(M.steel, 0.012, 0.012, 0.012, x, y, -0.182, PI / 2, 0, 0, 6);
    F.box(M.rubber, 0.062, 0.016, 0.055, x, -0.278, 0.07);
  }
  // refrigerant lines into the wall, drain hose, power lead
  F.rbox(M.paintCream, 0.048, 0.17, 0.13, 0.012, w / 2 + 0.022, -0.12, -0.012);
  for (const [dz, r] of [[0.03, 0.017], [-0.025, 0.012]]) {
    F.cyl(M.copper, r * 0.8, r * 0.8, 0.03, w / 2 + 0.055, -0.17, dz, 0, 0, PI / 2, 6);
    lagged(F, M, [[w / 2 + 0.055, -0.17, dz], [w / 2 + 0.125, -0.22, dz - 0.035], [w / 2 + 0.13, -0.42, -0.1 + dz * 0.4], [w / 2 + 0.09, -0.49, -0.2]], r);
  }
  F.cyl(M.plasticWhite, 0.048, 0.048, 0.02, w / 2 + 0.09, -0.49, -0.19, PI / 2, 0, 0, 18);
  F.tube(M.paintGray, [[w * 0.28, -0.28, -0.02], [w * 0.33, -0.45, -0.1], [w * 0.3, -0.72, -0.17], [w * 0.31, -0.98, -0.17]], 0.012, 18, 6);
  F.tube(M.plasticBlack, [[w / 2 + 0.03, -0.05, -0.05], [w / 2 + 0.11, 0.02, -0.12], [w / 2 + 0.09, 0.3, -0.19]], 0.007, 12, 5);
  F.rbox(M.plasticWhite, 0.05, 0.08, 0.025, 0.006, w / 2 + 0.09, 0.32, -0.182);
}

// ---- bicycle -----------------------------------------------------------------

function wheel(F, M, x, y) {
  F.geo(ring(0.312, 0.021, 10, 72), M.rubber, x, y, 0);
  for (let i = 0; i < 80; i++) {
    const a = (i / 80) * PI * 2;
    F.box(M.rubber, 0.01, 0.007, 0.03, x + Math.cos(a) * 0.332, y + Math.sin(a) * 0.332, 0, 0, 0, a - PI / 2);
  }
  for (const s of [-1, 1]) F.geo(ring(0.298, 0.0032, 4, 72), M.cardboard, x, y, s * 0.018);
  F.geo(ring(0.278, 0.0115, 8, 72), M.chrome, x, y, 0);
  F.geo(ring(0.264, 0.0038, 5, 72), M.steel, x, y, 0);
  for (let i = 0; i < 32; i++) {
    const side = i % 2 ? 1 : -1;
    const a = (i / 32) * PI * 2;
    const b = a + (i % 4 < 2 ? 0.8 : -0.8);
    rod(F, M.chrome, [x + Math.cos(b) * 0.03, y + Math.sin(b) * 0.03, side * 0.028], [x + Math.cos(a) * 0.266, y + Math.sin(a) * 0.266, side * 0.003], 0.0013, 3);
  }
  F.cyl(M.steel, 0.017, 0.017, 0.092, x, y, 0, PI / 2, 0, 0, 14);
  for (const s of [-1, 1]) {
    F.cyl(M.chrome, 0.034, 0.034, 0.005, x, y, s * 0.029, PI / 2, 0, 0, 22);
    F.cyl(M.steel, 0.011, 0.011, 0.016, x, y, s * 0.058, PI / 2, 0, 0, 6);
  }
  rod(F, M.chrome, [x, y - 0.262, 0], [x, y - 0.225, 0], 0.0038, 6);
}

function fender(F, mat, x, y, a0, a1) {
  const N = 40, J = 8;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((a1 - a0) * i) / N;
    for (let j = 0; j <= J; j++) {
      const s = (j / J) * 2 - 1;
      const r = 0.36 - s * s * 0.018 + (j === 0 || j === J ? -0.004 : 0);
      pos.push(Math.cos(a) * r, Math.sin(a) * r, s * 0.036);
      uv.push(i / N, j / J);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < J; j++) {
      const p = i * (J + 1) + j, q = p + J + 1;
      idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  F.geo(g, mat, x, y, 0);
}

const saddleGeo = (() => {
  const g = new THREE.SphereGeometry(1, 28, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nose = THREE.MathUtils.smoothstep(x, -0.2, 0.75);
    p.setXYZ(i, x * 0.14, y * (y > 0 ? 0.035 : 0.022) + (y > 0 ? x * x * 0.008 : 0), z * 0.095 * (1 - nose * 0.74));
  }
  g.computeVertexNormals();
  return g;
})();

export function bicycle(W, F, paint) {
  const M = W.M;
  const k = getKit();
  const f = paint || ownPick([M.paintDark, M.paintRed, M.paintGreen]);
  const hy = 0.34;
  wheel(F, M, -0.54, hy);
  wheel(F, M, 0.54, hy);
  fender(F, k.fender, -0.54, hy, 0.3, 3.35);
  fender(F, k.fender, 0.54, hy, 0.5, 2.75);
  for (const s of [-1, 1]) {
    rod(F, M.chrome, [-0.54, hy, s * 0.05], [-0.88, 0.45, s * 0.034], 0.0035, 5);
    rod(F, M.chrome, [0.54, hy, s * 0.055], [0.23, 0.52, s * 0.034], 0.0035, 5);
  }

  // step-through frame
  F.tube(f, [[0.345, 0.7, 0], [0.22, 0.46, 0], [0.07, 0.32, 0], [-0.08, 0.29, 0]], 0.021, 24, 10);
  F.tube(f, [[0.37, 0.62, 0], [0.25, 0.43, 0], [0.12, 0.37, 0], [-0.11, 0.4, 0]], 0.012, 20, 8);
  rod(F, f, [-0.08, 0.29, 0], [-0.205, 0.72, 0], 0.019, 12);
  rod(F, M.chrome, [-0.2, 0.7, 0], [-0.238, 0.83, 0], 0.012, 10);
  for (const s of [-1, 1]) {
    rod(F, f, [-0.08, 0.29, s * 0.024], [-0.54, hy, s * 0.05], 0.0105, 8);
    rod(F, f, [-0.185, 0.655, s * 0.018], [-0.54, hy, s * 0.047], 0.0095, 8);
    F.tube(M.chrome, [[0.375, 0.6, s * 0.03], [0.43, 0.52, s * 0.048], [0.505, 0.4, s * 0.05], [0.54, hy, s * 0.05]], 0.0105, 14, 8);
  }
  F.cyl(f, 0.04, 0.04, 0.07, -0.08, 0.29, 0, PI / 2, 0, 0, 16);
  rod(F, f, [0.378, 0.59, 0], [0.322, 0.835, 0], 0.023, 14);
  F.cyl(M.chrome, 0.029, 0.029, 0.014, 0.321, 0.84, 0, 0, 0, 0.23, 16);
  F.cyl(M.chrome, 0.029, 0.029, 0.014, 0.378, 0.592, 0, 0, 0, 0.23, 16);
  rod(F, M.chrome, [0.322, 0.84, 0], [0.292, 0.975, 0], 0.011, 10);
  F.tube(M.chrome, [[0.1, 0.965, -0.28], [0.2, 0.97, -0.265], [0.3, 1.0, -0.16], [0.292, 0.98, 0], [0.3, 1.0, 0.16], [0.2, 0.97, 0.265], [0.1, 0.965, 0.28]], 0.0105, 40, 8);
  for (const s of [-1, 1]) {
    F.cyl(M.rubber, 0.017, 0.017, 0.12, 0.13, 0.966, s * 0.276, 0, s * -0.14, PI / 2, 14);
    F.cyl(M.rubber, 0.021, 0.021, 0.008, 0.19, 0.97, s * 0.267, 0, s * -0.14, PI / 2, 14);
    F.tube(M.alu, [[0.255, 0.983, s * 0.225], [0.22, 0.945, s * 0.235], [0.13, 0.932, s * 0.25]], 0.0055, 10, 6);
    F.tube(M.rubber, [[0.255, 0.985, s * 0.22], [0.42, 1.04, s * 0.1], [0.42, 0.78, s * 0.04], s > 0 ? [0.44, 0.55, 0.04] : [0.1, 0.36, -0.03], s > 0 ? [0.49, 0.43, 0.05] : [-0.46, 0.36, -0.05]], 0.0042, 40, 5);
  }
  F.geo(domeGeo, M.chrome, 0.296, 1.008, -0.135);
  F.cyl(M.plasticBlack, 0.031, 0.031, 0.008, 0.296, 1.006, -0.135, 0, 0, 0, 18);

  // sprung saddle
  F.geo(saddleGeo, M.rubber, -0.245, 0.865, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) F.geo(ring(0.018, 0.0032, 4, 14), M.steel, -0.31, 0.81 + i * 0.009, s * 0.048, PI / 2 + 0.12);
    rod(F, M.steel, [-0.31, 0.808, s * 0.048], [-0.18, 0.835, s * 0.018], 0.004, 5);
  }

  // full chain case, chain ring, cranks and pedals
  F.rbox(f, 0.46, 0.082, 0.022, 0.01, -0.31, 0.315, 0.066, 0, 0, -0.11);
  F.cyl(f, 0.1, 0.1, 0.022, -0.08, 0.29, 0.066, PI / 2, 0, 0, 32);
  F.cyl(f, 0.06, 0.06, 0.022, -0.54, hy, 0.066, PI / 2, 0, 0, 24);
  F.geo(ring(0.082, 0.004, 4, 32), M.chrome, -0.08, 0.29, 0.079);
  for (const s of [-1, 1]) {
    const ex = -0.08 + s * 0.115, ey = 0.29 - s * 0.108, z = s > 0 ? 0.095 : -0.07;
    rod(F, M.chrome, [-0.08, 0.29, z], [ex, ey, z], 0.0095, 8);
    rod(F, M.steel, [ex, ey, z], [ex, ey, z + (s > 0 ? 0.04 : -0.04)], 0.006, 6);
    const pz = z + (s > 0 ? 0.062 : -0.062);
    F.rbox(M.rubber, 0.095, 0.024, 0.062, 0.006, ex, ey, pz);
    for (const dx of [-0.049, 0.049]) F.box(M.plasticYellow, 0.004, 0.014, 0.04, ex + dx, ey, pz);
  }

  // wire basket
  const rim = (y, x0, x1, hz, r) => {
    const pts = [[x0, y, -hz], [x1, y, -hz], [x1, y, hz], [x0, y, hz]];
    for (let i = 0; i < 4; i++) rod(F, M.alu, pts[i], pts[(i + 1) % 4], r, 6);
  };
  const lv = [[0.7, 0.43, 0.66, 0.13], [0.8, 0.422, 0.682, 0.148], [0.875, 0.416, 0.698, 0.158], [0.95, 0.41, 0.715, 0.17]];
  lv.forEach(([y, a, b, hz], i) => rim(y, a, b, hz, i === 0 || i === 3 ? 0.005 : 0.0025));
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    for (const s of [-1, 1]) rod(F, M.alu, [0.43 + 0.23 * t, 0.7, s * 0.13], [0.41 + 0.305 * t, 0.95, s * 0.17], 0.002, 4);
    rod(F, M.alu, [0.43, 0.7, -0.13 + 0.26 * t], [0.41, 0.95, -0.17 + 0.34 * t], 0.002, 4);
    rod(F, M.alu, [0.66, 0.7, -0.13 + 0.26 * t], [0.715, 0.95, -0.17 + 0.34 * t], 0.002, 4);
    rod(F, M.alu, [0.43, 0.7, -0.13 + 0.26 * t], [0.66, 0.7, -0.13 + 0.26 * t], 0.002, 4);
  }
  rod(F, M.steel, [0.36, 0.7, 0], [0.45, 0.7, 0], 0.007, 6);
  rod(F, M.steel, [0.54, 0.7, 0], [0.5, 0.42, 0.058], 0.004, 5);
  // lamp, reflector, carrier, wheel lock, stand, police sticker
  F.cyl(M.plasticBlack, 0.032, 0.024, 0.06, 0.49, 0.56, 0.085, 0, 0, -PI / 2, 18);
  F.cyl(M.ceramic, 0.027, 0.027, 0.006, 0.523, 0.56, 0.085, 0, 0, -PI / 2, 18);
  F.geo(ring(0.03, 0.004, 5, 20), M.chrome, 0.525, 0.56, 0.085, 0, PI / 2);
  F.rbox(M.plasticRed, 0.018, 0.045, 0.07, 0.006, -0.9, 0.52, 0);
  for (const s of [-1, 1]) {
    rod(F, M.alu, [-0.84, 0.74, s * 0.075], [-0.36, 0.74, s * 0.075], 0.0065, 7);
    rod(F, M.alu, [-0.54, hy, s * 0.064], [-0.68, 0.74, s * 0.075], 0.0065, 7);
    rod(F, M.alu, [-0.54, hy, s * 0.064], [-0.46, 0.74, s * 0.075], 0.005, 6);
    rod(F, M.steel, [-0.52, 0.32, s * 0.062], [-0.66, 0.014, s * 0.15], 0.0085, 7);
    F.box(M.rubber, 0.04, 0.014, 0.03, -0.662, 0.008, s * 0.152);
  }
  for (const x of [-0.83, -0.72, -0.6, -0.48, -0.37]) rod(F, M.alu, [x, 0.74, -0.075], [x, 0.74, 0.075], 0.0045, 6);
  rod(F, M.steel, [-0.66, 0.02, -0.15], [-0.66, 0.02, 0.15], 0.008, 7);
  F.geo(new THREE.TorusGeometry(0.075, 0.009, 6, 26, 4.4), M.plasticBlack, -0.33, 0.52, 0, 0, PI / 2, 0.6);
  F.rbox(M.plasticBlack, 0.05, 0.06, 0.04, 0.01, -0.31, 0.575, 0.055);
  F.box(M.plasticYellow, 0.045, 0.026, 0.003, -0.17, 0.55, 0.02);
  void k;
}

const domeGeo = new THREE.SphereGeometry(0.03, 20, 10, 0, PI * 2, 0, PI / 2);

// ---- bins, crates, cones -----------------------------------------------------

export function recycleBin(W, F) {
  const M = W.M;
  const k = getKit();
  F.rbox(M.plasticBlue, 0.36, 0.82, 0.38, 0.04, 0, 0.42, 0);
  F.rbox(M.plasticWhite, 0.385, 0.09, 0.405, 0.022, 0, 0.87, 0);
  for (const x of [-0.082, 0.082]) {
    F.cyl(k.void, 0.056, 0.056, 0.006, x, 0.916, 0.02, 0, 0, 0, 24);
    F.geo(ring(0.062, 0.01, 8, 28), M.rubber, x, 0.918, 0.02, PI / 2);
  }
  F.geo(atlasPlane(0.27, 0.135, 1, 1, 2, 2), k.plate, 0, 0.63, 0.1915);
  for (const y of [0.1, 0.16, 0.22, 0.28]) F.rbox(M.plasticBlue, 0.28, 0.022, 0.012, 0.005, 0, y, 0.19);
  for (const s of [-1, 1]) F.rbox(M.rubber, 0.09, 0.03, 0.012, 0.005, s * 0.1, 0.78, 0.188);
  for (let i = 0; i < 4; i++) {
    const m = pick([M.alu, M.plasticRed, M.bottleGreen]);
    const x = rand(-0.3, 0.3), z = rand(0.24, 0.42), ry = rand(0, 3);
    F.cyl(m, 0.033, 0.033, 0.11, x, 0.034, z, PI / 2, ry, 0, 14);
    const dx = Math.sin(ry) * 0.059, dz = Math.cos(ry) * 0.059;
    F.cyl(M.chrome, 0.027, 0.027, 0.008, x + dx, 0.034, z + dz, PI / 2, ry, 0, 14);
    F.cyl(M.chrome, 0.027, 0.027, 0.008, x - dx, 0.034, z - dz, PI / 2, ry, 0, 14);
  }
}

export function beerCrate(W, F, mat) {
  const M = W.M;
  const m = mat || pick([M.plasticYellow, M.plasticRed, M.plasticBlue, M.plasticGreen]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.rbox(m, 0.045, 0.31, 0.045, 0.012, sx * 0.21, 0.155, sz * 0.15);
  for (const y of [0.025, 0.15, 0.287]) {
    for (const sz of [-1, 1]) F.rbox(m, 0.46, 0.042, 0.018, 0.006, 0, y, sz * 0.165);
    for (const sx of [-1, 1]) F.rbox(m, 0.018, 0.042, 0.34, 0.006, sx * 0.221, y, 0);
  }
  for (const sz of [-1, 1]) {
    for (let i = -3; i <= 3; i++) F.box(m, 0.012, 0.25, 0.01, i * 0.052, 0.155, sz * 0.164);
    F.box(M.plasticWhite, 0.16, 0.05, 0.004, 0, 0.15, sz * 0.176);
  }
  for (const sx of [-1, 1]) for (let i = -2; i <= 2; i++) F.box(m, 0.01, 0.25, 0.012, sx * 0.22, 0.155, i * 0.052);
  for (let i = -3; i <= 3; i++) F.box(m, 0.008, 0.012, 0.32, i * 0.06, 0.02, 0);
  for (const x of [-0.1, 0, 0.1]) F.box(m, 0.008, 0.07, 0.31, x, 0.06, 0);
  for (const z of [-0.05, 0.05]) F.box(m, 0.42, 0.07, 0.008, 0, 0.06, z);
  if (chance(0.6)) {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        if (chance(0.25)) continue;
        const bm = chance(0.7) ? M.bottleBrown : M.bottleGreen;
        const x = -0.15 + i * 0.1, z = -0.1 + j * 0.1;
        F.cyl(bm, 0.036, 0.036, 0.2, x, 0.13, z, 0, 0, 0, 16);
        F.cyl(bm, 0.0135, 0.036, 0.062, x, 0.261, z, 0, 0, 0, 16);
        F.cyl(bm, 0.0135, 0.0135, 0.045, x, 0.313, z, 0, 0, 0, 12);
        F.geo(ring(0.0145, 0.0028, 4, 14), bm, x, 0.332, z, PI / 2);
        if ((i + j) % 3) F.cyl(M.gold, 0.0155, 0.0155, 0.01, x, 0.341, z, 0, 0, 0, 14);
        F.cyl(M.cardboard, 0.0368, 0.0368, 0.075, x, 0.13, z, 0, 0, 0, 16, true);
      }
    }
  }
}

const coneGeo = new THREE.LatheGeometry([[0.15, 0], [0.142, 0.028], [0.12, 0.05], [0.105, 0.13], [0.03, 0.66], [0.024, 0.685], [0.012, 0.695], [0.0, 0.696]].map(([x, y]) => new THREE.Vector2(x, y)), 28);

export function cone(W, F) {
  const M = W.M;
  F.rbox(M.rubber, 0.37, 0.036, 0.37, 0.014, 0, 0.018, 0);
  F.geo(coneGeo, M.plasticRed, 0, 0.032, 0);
  for (const [y, h] of [[0.3, 0.085], [0.47, 0.06]]) {
    const at = (yy) => 0.105 - ((yy - 0.162) / 0.53) * 0.075 + 0.0015;
    F.cyl(M.plasticWhite, at(y + h / 2), at(y - h / 2), h, 0, y, 0, 0, 0, 0, 28, true);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.cyl(M.iron, 0.016, 0.016, 0.008, sx * 0.14, 0.04, sz * 0.14, 0, 0, 0, 8);
}

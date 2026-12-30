// Ground-floor businesses.
import * as THREE from 'three';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { rand, randInt, pick, chance, mulberry32 } from '../core/utils.js';
import { GROUND_H } from './buildings.js';
import * as P from './props.js';
import { wallSign, bladeSign, neonSign, tube, emissiveMat } from './signs.js';
import { norenCloth, chef } from './sushi.js';
import { ramen } from './food.js';

const behind = (W, F, width, mat, z = -0.3) => F.box(mat, width, GROUND_H, 5.2 + z, 0, GROUND_H / 2, z - (5.2 + z) / 2);

function interior(W, F, width, depth, wall, floor) {
  const hw = width / 2;
  F.box(floor, width, 0.04, depth, 0, 0.005, -depth / 2);
  F.box(wall, width, 0.1, depth, 0, GROUND_H - 0.05, -depth / 2);
  F.box(wall, width, GROUND_H, 0.12, 0, GROUND_H / 2, -depth);
  for (const s of [-1, 1]) F.box(wall, 0.14, GROUND_H, depth, s * (hw - 0.07), GROUND_H / 2, -depth / 2);
  F.box(W.M.concreteDark, width, GROUND_H, 5.2 - depth, 0, GROUND_H / 2, -depth - (5.2 - depth) / 2);
}

const lit = (tex, i, extra) => emissiveMat(tex, i, extra);
const panel = (W, F, mat, w, h, x, y, z) => F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), x, y, z);

export function shutterShop(opts = {}) {
  return (W, F, width) => {
    const M = W.M;
    const hw = width / 2;
    behind(W, F, width, M.concreteDark, -0.28);
    const mat = pick([M.shutter, M.shutterGreen, M.shutterBrown]);
    const sw = width - 0.7;
    F.box(mat, sw, 2.55, 0.05, 0, 1.275, -0.14);
    F.rbox(M.paintGray, sw + 0.2, 0.34, 0.3, 0.04, 0, 2.72, -0.02);
    for (const s of [-1, 1]) {
      F.box(M.alu, 0.07, 2.6, 0.13, (s * sw) / 2, 1.3, -0.09);
      F.box(M.concrete, 0.32, GROUND_H, 0.32, s * (hw - 0.16), GROUND_H / 2, -0.12);
    }
    F.box(M.concrete, width, 0.45, 0.3, 0, 3.1, -0.13);
    F.box(M.steel, 0.2, 0.04, 0.04, 0, 0.32, -0.09);
    // the mural's shutter gets no tags or posters over it (the calls still run, into nowhere)
    const paper = opts.mural ? { scene: new THREE.Group() } : W;
    P.graffitiDecal(paper, F, rand(-sw / 5, sw / 5), rand(0.9, 1.4), -0.108, Math.min(sw * 0.75, 2.4), 1.15, true);
    P.posterPatch(paper, F, -sw / 2 + 0.55, 1.55, -0.1, randInt(2, 3));
    if (opts.mural) W.mural = { F, width: sw };
    if (opts.name) wallSign(W, F, { x: 0, y: 3.08, z: 0.06, w: sw * 0.86, h: 0.42, text: opts.name, intensity: 0.45, light: false });
    if (opts.lamp !== false && !opts.mural) {
      F.rbox(M.paintDark, 0.7, 0.09, 0.16, 0.02, 0.3, 2.5, 0.06);
      F.box(M.glowWhite, 0.62, 0.012, 0.1, 0.3, 2.45, 0.07);
      W.lights.add({ pos: F.world(0.3, 2.35, 0.25), color: 0xc8e0ff, intensity: 0.8, range: 4, radius: 0.12, axis: F.dir(1, 0, 0).multiplyScalar(0.3), normal: new THREE.Vector3(0, -1, 0), directional: 0.5 });
    }
    if (opts.trash) {
      P.trashPile(W, F.child(sw / 2 - 0.65, 0, 0.3), 6);
      P.cardboard(W, F.child(sw / 2 - 1.55, 0, 0.26, 0.3), 0.5, 0.34, 0.36);
      P.cardboard(W, F.child(sw / 2 - 1.55, 0.34, 0.27, -0.1), 0.38, 0.26, 0.3);
    }
    if (opts.bike) P.bicycle(W, F.child(-sw / 2 + 1.1, 0, 0.35, 0.04));
  };
}

export function vendingNook(W, F, width) {
  const M = W.M;
  behind(W, F, width, M.concreteWarm, -0.12);
  F.box(M.tileDark, width, 2.3, 0.05, 0, 1.15, -0.1);
  P.vendingMachine(W, F.child(-1.3, 0, 0.27), 0);
  P.vendingMachine(W, F.child(-0.24, 0, 0.27), 1);
  P.vendingMachine(W, F.child(0.82, 0, 0.27), 2);
  P.recycleBin(W, F.child(1.62, 0, 0.28));
  // corrugated canopy
  F.box(M.shutterGreen, 3.8, 0.035, 0.82, -0.15, 2.38, 0.3, 0.17);
  for (const x of [-1.9, -0.15, 1.6]) P.rod(F, M.iron, [x, 2.16, 0.02], [x, 2.31, 0.62], 0.014);
  for (let x = -1.9; x < 1.6; x += 0.45) W.drips.push(F.world(x, 2.28, 0.72));
  W.emitters.push({ type: 'tin', pos: F.world(-0.15, 2.4, 0.4) });
  wallSign(W, F, { x: -0.15, y: 2.88, z: 0.06, w: 3.3, h: 0.5, text: 'たばこ・自販機コーナー', style: { bg: '#f4f1e4', fg: '#135c3a', accent: '#c4101c' }, intensity: 0.8 });
  const hw = width / 2;
  P.posterPatch(W, F, -hw + 0.55, 1.5, -0.065, 2);
  P.beerCrate(W, F.child(hw - 0.4, 0, 0.26, 0.2));
  P.beerCrate(W, F.child(hw - 0.39, 0.3, 0.25, -0.1));
  W.points.vending = F.world(-0.24, 1.1, 0.3);
  if (!W.points.crateTop) {
    // the first corner is the black cat's: give it a work lamp to sit under
    W.points.crateTop = F.world(hw - 0.39, 0.6, 0.25);
    F.cyl(M.iron, 0.03, 0.09, 0.09, hw - 0.12, 1.72, 0.12, 0, 0, 0.5, 16);
    F.sphere(M.glowWarm, 0.035, hw - 0.14, 1.67, 0.13);
    W.lights.add({ pos: F.world(hw - 0.12, 1.55, 0.3), color: 0xffc890, intensity: 1.5, range: 3.2, radius: 0.05 });
    W.lights.add({ pos: F.world(hw - 0.9, 1.05, 0.75), color: 0xbfe0ff, intensity: 0.8, range: 2.6, radius: 0.25, fog: 0.3 });
  }
}

export function ramenShop(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  interior(W, F, width, 3.0, M.plasterOchre, M.concreteDark);
  // counter and kitchen
  F.rbox(M.cedar, width - 0.9, 0.08, 0.46, 0.02, 0, 1.03, -0.95);
  F.box(M.paintRed, width - 1.0, 1.0, 0.1, 0, 0.5, -1.1);
  for (let x = -hw + 0.9; x < hw - 0.7; x += 0.72) {
    P.stool(W, F.child(x, 0, -0.45), M.plasticRed);
    ramen(F, x, 1.07, -0.92);
  }
  F.box(M.steel, width - 0.6, 0.9, 0.7, 0, 0.45, -2.45);
  for (const x of [-1.3, -0.4, 0.7]) {
    F.cyl(M.steel, 0.26, 0.26, 0.42, x, 1.11, -2.42, 0, 0, 0, 24);
    F.cyl(M.chrome, 0.28, 0.28, 0.02, x, 1.33, -2.42, 0, 0, 0, 24);
    W.steam.push({ pos: F.world(x, 1.4, -2.42), rate: 1.3, size: 0.4, rise: 0.55, tint: 0xfff0dc });
  }
  F.box(M.chrome, 2.8, 0.45, 0.75, -0.3, 2.45, -2.45);
  const menuMat = lit(C.board({ wm: 2.9, hm: 0.42, bg: '#f2e2b4', rows: [['醤油 850　味噌 900　塩 850　特製 1,200　餃子 450　麦酒 600', 1, '#3a0f08']], wear: 0.3 }), 0.55);
  panel(W, F, menuMat, 2.9, 0.4, 0, 2.15, -2.9);
  F.box(M.glowWarm, width - 1.2, 0.04, 0.12, 0, 3.12, -1.4);
  W.lights.add({ pos: F.world(0, 2.7, -1.5), color: 0xffb060, intensity: 5.5, range: 6, radius: 0.3, axis: F.dir(1, 0, 0).multiplyScalar(width * 0.3) });
  for (const x of [-width * 0.26, width * 0.26]) W.lights.add({ pos: F.world(x, 2.35, -2.2), color: 0xffe0b8, intensity: 2.8, range: 3.8, radius: 0.2 });
  W.lights.add({ pos: F.world(0.2, 1.75, -0.75), color: 0xffc080, intensity: 1.6, range: 3, radius: 0.2, fog: 0.4 });
  chef(W, F, 0.15, -1.75, 3.7);
  P.patron(W, F.child(-hw + 1.62, 0, -0.42), 0x232b38, 0.5);
  if (width > 6) P.patron(W, F.child(-hw + 0.9 + 0.72 * Math.round((width - 3.4) / 0.72), 0, -0.42), 0x4a2a22, -0.7);
  // lit back wall with jars and a calendar
  F.box(M.glowSoft, width * 0.55, 0.025, 0.04, 0, 1.78, -2.9);
  for (let i = 0; i < 14; i++) F.cyl(pick([M.bottleBrown, M.ceramic, M.paintRed, M.bottleGreen]), 0.055, 0.055, rand(0.14, 0.26), -width * 0.34 + i * width * 0.05, 1.66, -2.86, 0, 0, 0, 12);
  F.box(M.hinokiDry, width * 0.74, 0.04, 0.2, 0, 1.52, -2.84);
  W.lights.add({ pos: F.world(0, 2.1, 0.2), color: 0xff9a40, intensity: 1.2, range: 5, radius: 0.5, axis: F.dir(1, 0, 0).multiplyScalar(width * 0.3), normal: F.dir(0, 0, 1) });
  // frame
  for (const x of [-hw + 0.12, hw - 0.12]) F.box(M.cedar, 0.2, 2.75, 0.22, x, 1.375, 0);
  F.box(M.cedar, width, 0.2, 0.24, 0, 2.66, 0.01);
  F.box(M.cedar, width, 0.5, 0.12, 0, 3.05, -0.06);
  const cloth = C.noren({ bg: '#a3140f', fg: '#f6ead2', main: 'らーめん', panels: 5, w: 1280, h: 300 });
  P.rod(F, M.cedar, [-hw + 0.2, 2.5, 0.14], [hw - 0.2, 2.5, 0.14], 0.018);
  norenCloth(W, F, { x: 0, y: 2.49, z: 0.14, w: width - 0.5, h: 0.58, texture: cloth, panels: 5, amp: 0.06 });
  wallSign(W, F, { x: 0, y: 3.45, z: 0.14, w: width - 0.8, h: 0.78, text: '麺屋 龍神', sub: '濃厚豚骨醤油・深夜四時まで', style: { bg: '#f6c21a', fg: '#8d0d08', accent: '#14100c' }, intensity: 1.15 });
  for (let i = 0; i < 5; i++) P.chochin(W, F, -hw + 0.55 + i * ((width - 1.1) / 4), 2.58, 0.48, { text: pick(['拉麺', '龍', '酒', '麺']), size: 0.85, light: i % 2 === 0 });
  // ticket machine
  const tk = F.child(hw - 0.5, 0, 0.2);
  tk.rbox(M.paintRed, 0.5, 1.55, 0.36, 0.03, 0, 0.78, 0);
  panel(W, tk, lit(C.board({ wm: 0.4, hm: 0.7, bg: '#e9f0f2', rows: [['食券', 1.4, '#b00'], ['醤油 ¥850', 1, '#111'], ['味噌 ¥900', 1, '#111'], ['特製 ¥1200', 1, '#111'], ['餃子 ¥450', 1, '#111']], wear: 0.3 }), 0.7), 0.4, 0.7, 0, 1.08, 0.183);
  P.standSign(W, F.child(-hw + 0.4, 0, 0.5, 0.25), { text: '営業中', sub: '麺屋龍神', bg: '#c9111b', fg: '#fff4e0', w: 0.4, h: 0.82 });
  W.steam.push({ pos: F.world(-hw + 1.2, 3.0, 0.45), rate: 1.2, size: 0.6, rise: 0.7, tint: 0xffe8d0 });
  W.emitters.push({ type: 'sizzle', pos: F.world(0, 1.4, -1.5) });
  W.points.ramen = F.world(0, 1.7, 0);
}

export function izakaya(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  behind(W, F, width, M.cedar, -0.25);
  const paper = std({ color: 0x5a4020, emissive: 0xffa040, emissiveIntensity: 0.75, roughness: 0.85 }, { wet: 0, grime: 0.55, ao: 0.4 });
  const dw = Math.min(width - 1.4, 3.4);
  F.box(paper, dw, 2.0, 0.03, -0.2, 1.08, -0.22);
  for (let x = -0.2 - dw / 2; x <= -0.2 + dw / 2 + 0.01; x += dw / 14) F.box(M.cedar, 0.025, 2.05, 0.04, x, 1.08, -0.19);
  for (const y of [0.12, 0.62, 1.12, 1.62, 2.1]) F.box(M.cedar, dw, 0.03, 0.045, -0.2, y, -0.18);
  for (let i = 0; i <= 4; i++) F.box(M.cedar, 0.09, 2.2, 0.09, -0.2 - dw / 2 + (i * dw) / 4, 1.1, -0.16);
  F.box(M.cedar, width, 0.22, 0.3, 0, 2.34, 0);
  F.box(M.plasterOchre, width, 0.8, 0.12, 0, 2.85, -0.1);
  F.box(M.roofTile, width, 0.05, 0.62, 0, 2.55, 0.24, 0.4);
  for (let x = -hw + 0.1; x < hw; x += 0.18) F.cyl(M.roofTile, 0.036, 0.036, 0.62, x, 2.58, 0.24, Math.PI / 2 + 0.4, 0, 0, 8);
  for (let x = -hw + 0.3; x < hw; x += 0.7) W.drips.push(F.world(x, 2.4, 0.55));
  wallSign(W, F, { x: 0, y: 3.04, z: 0.09, w: width - 1.2, h: 0.56, text: '炭火やきとり 鳥丸', style: { bg: '#1a100a', fg: '#ffd070', accent: '#d8321a', mincho: true }, intensity: 1.0 });
  const n = 6;
  for (let i = 0; i < n; i++) P.chochin(W, F, -hw + 0.4 + (i * (width - 0.8)) / (n - 1), 2.02, 0.42, { text: 'やきとり'.slice(0, 4), size: 0.92, light: i % 2 === 1 });
  W.lights.add({ pos: F.world(-0.2, 1.2, 0.2), color: 0xff9838, intensity: 1.5, range: 5, radius: 0.5, axis: F.dir(1, 0, 0).multiplyScalar(dw * 0.4), normal: F.dir(0, 0, 1) });
  P.beerCrate(W, F.child(hw - 0.42, 0, 0.28, 0.1), M.plasticYellow);
  P.beerCrate(W, F.child(hw - 0.4, 0.3, 0.28, -0.08), M.plasticYellow);
  P.beerCrate(W, F.child(hw - 0.43, 0.6, 0.27, 0.04), M.plasticRed);
  for (const x of [-hw + 0.45, -hw + 0.98]) P.stool(W, F.child(x, 0, 0.38), M.plasticYellow);
  // steel kegs
  for (const [x, y] of [[hw - 1.1, 0], [hw - 1.1, 0.46]]) {
    F.cyl(M.steel, 0.18, 0.18, 0.43, x, y + 0.22, 0.2, 0, 0, 0, 24);
    for (const dy of [0.03, 0.41]) F.geo(new THREE.TorusGeometry(0.17, 0.016, 8, 28), M.steel, x, y + dy, 0.2, Math.PI / 2);
  }
  W.steam.push({ pos: F.world(1.4, 2.1, 0.1), rate: 1.5, size: 0.5, rise: 0.6, tint: 0xd8d0c8 });
  W.emitters.push({ type: 'sizzle', pos: F.world(1.2, 1.2, 0) });
  W.emitters.push({ type: 'chatter', pos: F.world(-0.2, 1.4, -0.5) });
}

function butterfly(W, F, x, y, z, s) {
  const wing = (m) => [[0, 0], [0.18, 0.34], [0.5, 0.44], [0.55, 0.22], [0.3, 0.05], [0.08, 0.0], [0.34, -0.08], [0.38, -0.3], [0.2, -0.36], [0.04, -0.16], [0, -0.04]].map(([a, b]) => [x + a * s * m, y + b * s, z]);
  F.tube(W.M.glowPink, wing(1), 0.014 * s, 70, 7);
  F.tube(W.M.glowPink, wing(-1), 0.014 * s, 70, 7);
  F.tube(W.M.glowCyan, [[x, y - 0.18 * s, z], [x, y + 0.14 * s, z]], 0.022 * s, 6, 7);
  for (const m of [-1, 1]) {
    F.tube(W.M.glowCyan, [[x, y + 0.14 * s, z], [x + m * 0.07 * s, y + 0.3 * s, z], [x + m * 0.14 * s, y + 0.36 * s, z]], 0.008 * s, 12, 5);
    F.tube(W.M.glowPurple, [[x + m * 0.1 * s, y + 0.1 * s, z], [x + m * 0.3 * s, y + 0.27 * s, z], [x + m * 0.42 * s, y + 0.3 * s, z]], 0.008 * s, 14, 5);
  }
}

export function soapland(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  // stone frontage with a deep entrance
  F.box(M.concreteDark, width, GROUND_H, 3.4, 0, GROUND_H / 2, -3.5);
  const doorW = 2.2;
  for (const s of [-1, 1]) {
    const w = (width - doorW) / 2;
    F.box(M.marbleDark, w, GROUND_H, 1.8, s * (doorW / 2 + w / 2), GROUND_H / 2, -0.95);
  }
  F.box(M.marbleDark, doorW, GROUND_H - 2.55, 1.8, 0, 2.55 + (GROUND_H - 2.55) / 2, -0.95);
  F.box(M.marbleDark, doorW, 0.1, 1.8, 0, 0.0, -0.95);
  // vestibule: velvet curtain, lit from the side, red carpet and two steps
  const velvet = new THREE.PlaneGeometry(doorW, 2.5, 80, 1);
  const vp = velvet.attributes.position;
  for (let i = 0; i < vp.count; i++) vp.setZ(i, Math.sin(vp.getX(i) * 24) * 0.06 + Math.sin(vp.getX(i) * 9.3) * 0.03);
  velvet.computeVertexNormals();
  F.geo(velvet, M.clothVelvet, 0, 1.3, -1.68);
  F.box(M.clothRed, 1.35, 0.025, 1.9, 0, 0.17, -0.72);
  F.box(M.marbleDark, 1.9, 0.14, 1.7, 0, 0.08, -0.82);
  F.box(M.clothRed, 1.35, 0.02, 0.75, 0, 0.012, 0.45);
  for (const s of [-1, 1]) {
    tube(W, F, [s * 1.04, 0.18, -1.55], [s * 1.04, 2.45, -1.55], M.glowPink, 0xff3d93, 0.7);
    tube(W, F, [s * 1.07, 0.2, -0.12], [s * 1.07, 2.5, -0.12], M.glowPurple, 0x9a3cff, 0);
  }
  tube(W, F, [-1.04, 2.46, -1.55], [1.04, 2.46, -1.55], M.glowPink, 0xff3d93, 0.5);
  F.cyl(M.glowSoft, 0.14, 0.14, 0.05, 0, 2.52, -0.7, 0, 0, 0, 24);
  W.lights.add({ pos: F.world(0, 2.2, -0.7), color: 0xff9ab8, intensity: 1.4, range: 4.2, radius: 0.15 });
  // gilded fluted columns
  for (const s of [-1, 1]) {
    const x = s * (doorW / 2 + 0.2);
    F.cyl(M.gold, 0.13, 0.13, 2.4, x, 1.38, 0.1, 0, 0, 0, 28);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      F.cyl(M.gold, 0.016, 0.016, 2.3, x + Math.cos(a) * 0.132, 1.38, 0.1 + Math.sin(a) * 0.132, 0, 0, 0, 8);
    }
    F.cyl(M.gold, 0.19, 0.15, 0.14, x, 2.65, 0.1, 0, 0, 0, 28);
    F.cyl(M.gold, 0.15, 0.2, 0.18, x, 0.09, 0.1, 0, 0, 0, 28);
  }
  F.rbox(M.gold, doorW + 1.0, 0.13, 0.36, 0.03, 0, 2.79, 0.08);
  // chasing marquee bulbs
  const bulbs = [[], [], []];
  const bulbPos = [];
  for (let x = -1.55; x <= 1.551; x += 0.155) bulbPos.push([x, 2.93]);
  const bulbGeo = new THREE.SphereGeometry(0.032, 12, 10);
  const mats = [0, 1, 2].map(() => std({ color: 0x221008, emissive: 0xffc070, emissiveIntensity: 3, roughness: 0.2 }, { wet: 0, grime: 0, ao: 0 }));
  bulbPos.forEach(([x, y], i) => {
    const m = new THREE.Mesh(bulbGeo, mats[i % 3]);
    F.object(W.scene, m, x, y, 0.28);
    bulbs[i % 3].push(m);
  });
  W.animators.push((t) => mats.forEach((m, i) => (m.emissiveIntensity = (Math.floor(t * 6) % 3) === i ? 6 : 0.9)));
  W.lights.add({ pos: F.world(0, 2.75, 0.45), color: 0xffbd72, intensity: 1.3, range: 4.5, radius: 0.1, axis: F.dir(1, 0, 0).multiplyScalar(1.4) });
  // headline neon
  neonSign(W, F, { x: 0, y: 3.72, z: 0.2, w: 3.1, h: 1.05, text: '夢蝶', sub: 'ソープランド', color: '#ff2f95', subColor: '#7ae8ff', intensity: 4.2 });
  butterfly(W, F, -2.35, 3.72, 0.16, 1.15);
  butterfly(W, F, 2.35, 3.72, 0.16, 1.15);
  W.lights.add({ pos: F.world(-2.35, 3.7, 0.4), color: 0xff3d93, intensity: 1.2, range: 5, radius: 0.4 });
  W.lights.add({ pos: F.world(2.35, 3.7, 0.4), color: 0xff3d93, intensity: 1.2, range: 5, radius: 0.4 });
  // vertical blade
  bladeSign(W, F, { x: -hw + 0.35, y: 5.9, w: 0.82, h: 4.2, text: 'ソープランド', tag: 'SOAP', style: { bg: '#e61a78', fg: '#ffffff', accent: '#ffe3f0' }, intensity: 1.35 });
  bladeSign(W, F, { x: hw - 0.35, y: 5.0, w: 0.64, h: 2.3, text: '泡の楽園', style: { bg: '#2a0a3c', fg: '#ff9ad2', accent: '#7ae8ff', mincho: true }, intensity: 1.6, flicker: true });
  // price board
  const price = C.board({ wm: 0.84, hm: 1.35, bg: '#fff0f6', rows: [['ご入浴料', 1.4, '#c0105e'], ['60分　¥12,000', 1, '#241018'], ['90分　¥18,000', 1, '#241018'], ['120分　¥24,000', 1, '#241018'], ['営業 AM9:00〜AM0:00', 0.7, '#5a2040'], ['会員様募集中', 0.9, '#c0105e'], ['18歳未満の方はお断りします', 0.55, '#333333']], border: '#d4a34a', wear: 0.45 });
  const pb = F.child(doorW / 2 + 1.12, 1.48, 0.03);
  pb.rbox(M.gold, 0.94, 1.45, 0.07, 0.02, 0, 0, -0.01);
  panel(W, pb, lit(price, 0.85), 0.84, 1.35, 0, 0, 0.03);
  W.lights.add({ pos: pb.world(0, 0, 0.3), color: 0xffd0e4, intensity: 0.6, range: 3, radius: 0.4, normal: F.dir(0, 0, 1) });
  const pb2 = F.child(-(doorW / 2 + 1.1), 1.52, 0.03);
  pb2.rbox(M.gold, 0.78, 1.14, 0.07, 0.02, 0, 0, -0.01);
  panel(W, pb2, lit(C.board({ wm: 0.7, hm: 1.05, bg: '#1c0612', rows: [['高級', 0.8, '#e8c478'], ['夢蝶', 2.2, '#ff7ab8'], ['極上の癒し', 0.9, '#f4e0c0'], ['YUMECHO', 0.6, '#e8c478']], font: C.MINCHO, border: '#c89a48', wear: 0.35 }), 0.9), 0.7, 1.05, 0, 0, 0.03);
  P.planter(W, F.child(-1.85, 0, 0.42), { r: 0.15, h: 0.4, leaves: 90, spread: 0.2 });
  P.standSign(W, F.child(hw - 0.55, 0, 0.5, -0.5), { text: '案内中', sub: '待ち時間なし', bg: '#ff4f9e', fg: '#ffffff', w: 0.4, h: 0.8 });
  W.emitters.push({ type: 'club', pos: F.world(0, 1.5, -1.2) });
  W.points.soapland = F.world(0, 2.6, 0);
}

export function pachinko(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  behind(W, F, width, M.paintDark, -1.0);
  const hall = lit(C.pachinkoInterior(), 1.35);
  panel(W, F, hall, width - 0.5, 2.25, 0, 1.2, -0.95);
  F.box(M.alu, width - 0.4, 0.08, 0.9, 0, 0.05, -0.5);
  F.box(M.glowWhite, width - 0.8, 0.025, 0.1, 0, 2.42, -0.5);
  for (let i = 0; i <= 5; i++) F.box(M.chrome, 0.06, 2.4, 0.07, -hw + 0.25 + (i * (width - 0.5)) / 5, 1.22, -0.08);
  F.box(M.glass, width - 0.5, 2.35, 0.008, 0, 1.22, -0.07);
  for (const s of [-1, 1]) F.box(M.chrome, 0.22, GROUND_H, 0.3, s * (hw - 0.11), GROUND_H / 2, -0.06);
  F.box(M.paintDark, width, 0.82, 0.22, 0, 2.9, -0.06);
  wallSign(W, F, { x: 0, y: 3.55, z: 0.16, w: width - 0.7, h: 1.15, text: 'パーラー銀河', sub: '新台入替  777  全台出玉解放中', style: { bg: '#f2e11c', fg: '#d30f16', accent: '#1032a8' }, intensity: 1.7 });
  const mats = [M.glowRed, M.glowAmber, M.glowCyan, M.glowPink];
  const cols = [0xff2a14, 0xffa012, 0x2fd8ff, 0xff2f8e];
  // concentric light frames
  for (let k = 0; k < 3; k++) {
    const y = 2.62 + k * 0.15;
    tube(W, F, [-hw + 0.3, y, 0.1 + k * 0.012], [hw - 0.3, y, 0.1 + k * 0.012], mats[k], cols[k], k === 0 ? 1.2 : 0);
  }
  for (let i = 0; i < 9; i++) {
    const x = -hw + 0.35 + (i * (width - 0.7)) / 8;
    tube(W, F, [x, 4.22, 0.14], [x, 5.0 + (i % 3) * 0.16, 0.14], mats[i % 4], cols[i % 4], i % 3 === 1 ? 0.8 : 0);
  }
  W.lights.add({ pos: F.world(0, 1.7, 0.35), color: 0xfff0e0, intensity: 3.4, range: 7.5, radius: 0.6, axis: F.dir(1, 0, 0).multiplyScalar(width * 0.4), normal: F.dir(0, 0, 1) });
  bladeSign(W, F, { x: hw - 0.3, y: 7.1, w: 0.95, h: 4.8, text: 'パチンコ', tag: '777', style: { bg: '#d30f16', fg: '#fff23a', accent: '#ffffff' }, intensity: 1.6 });
  for (let i = 0; i < 2; i++) P.standSign(W, F.child(-hw + 0.7 + i * 0.62, 0, 0.45, 0.2 - i * 0.3), { text: i ? '新装開店' : '大当り', bg: i ? '#1238a8' : '#c9111b', fg: '#fff23a', w: 0.42, h: 0.9 });
  W.emitters.push({ type: 'pachinko', pos: F.world(0, 1.5, -0.4) });
  W.points.pachinko = F.world(0, 2.8, 0);
}

export function infoCenter(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  behind(W, F, width, M.paintWhite, -0.6);
  F.box(M.glowSoft, width - 0.6, 0.04, 0.35, 0, 2.5, -0.35);
  for (let i = 0; i < 5; i++) {
    const w = (width - 0.7) / 5;
    const x = -hw + 0.35 + w * (i + 0.5);
    panel(W, F, lit(C.poster(), 0.7), w - 0.08, 0.74, x, 1.75, -0.58);
    panel(W, F, lit(C.poster(), 0.7), w - 0.08, 0.74, x, 0.9, -0.58);
  }
  for (const s of [-1, 1]) F.box(M.paintYellow, 0.2, GROUND_H, 0.34, s * (hw - 0.1), GROUND_H / 2, -0.12);
  wallSign(W, F, { x: 0, y: 2.98, z: 0.1, w: width - 0.5, h: 0.74, text: '無料案内所', sub: 'FREE INFORMATION・安心優良店のみ紹介', style: { bg: '#ffe013', fg: '#c2070f', accent: '#101010' }, intensity: 1.3 });
  W.lights.add({ pos: F.world(0, 1.6, 0.2), color: 0xfff3da, intensity: 2.2, range: 6, radius: 0.6, axis: F.dir(1, 0, 0).multiplyScalar(width * 0.38), normal: F.dir(0, 0, 1) });
  P.standSign(W, F.child(hw - 0.5, 0, 0.48, -0.3), { text: '無料案内', bg: '#fff3b0', fg: '#c2070f' });
  P.cone(W, F.child(-hw + 0.3, 0, 0.5));
}

/**
 * The free-standing screen that hides who is going in: well clear of the door,
 * so you slip round either end of it.
 */
function privacyScreen(W, F) {
  const M = W.M;
  const z = 0.75;
  F.box(M.stone, 1.64, 0.1, 0.24, 0, 0.05, z);                  // footing
  F.box(M.tileDark, 1.5, 1.66, 0.14, 0, 0.93, z);               // the panel
  for (const x of [-0.77, 0.77]) F.box(M.chrome, 0.04, 1.66, 0.17, x, 0.93, z);
  F.box(M.stone, 1.7, 0.09, 0.34, 0, 1.805, z + 0.03);          // coping, overhanging the front
  tube(W, F, [-0.74, 1.744, z + 0.15], [0.74, 1.744, z + 0.15], M.glowPurple, 0x9a3cff, 0.9);

  // a long planter against its foot, with a light strip along the pavement
  const bed = z + 0.24;
  F.box(M.plasticBlack, 1.52, 0.26, 0.22, 0, 0.13, bed);
  F.box(M.soil, 1.46, 0.02, 0.18, 0, 0.262, bed);
  tube(W, F, [-0.72, 0.04, bed + 0.125], [0.72, 0.04, bed + 0.125], M.glowPurple, 0x9a3cff, 0.5);
  const dice = mulberry32(4417); // its own, so the rest of the street stays as it was
  const between = (a, b) => a + (b - a) * dice();
  const leaf = P.leafGeometry();
  for (let clump = 0; clump < 9; clump++) {
    const x = -0.64 + clump * 0.16 + between(-0.04, 0.04);
    const tall = between(0.14, 0.34);
    for (let i = 0; i < 46; i++) {
      const up = dice();
      const k = between(0.7, 1.35);
      F.geo(leaf.clone().scale(k, k, k), M.leaf,
        x + between(-0.11, 0.11) * (1 - up * 0.5), 0.29 + up * tall, bed + between(-0.09, 0.09) * (1 - up * 0.4),
        between(-0.9, 0.5), between(0, 6.3), between(-0.6, 0.6));
    }
  }
}

export function loveHotel(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  F.box(M.concreteDark, width, GROUND_H, 4.0, 0, GROUND_H / 2, -3.2);
  for (const s of [-1, 1]) F.box(M.stone, width / 2 - 0.9, GROUND_H, 1.2, s * (width / 4 + 0.45), GROUND_H / 2, -0.65);
  F.box(M.stone, 1.8, 0.8, 1.2, 0, 2.9, -0.65);
  const frost = std({ color: 0x3a3040, emissive: 0xd9a8ff, emissiveIntensity: 0.45, roughness: 0.3 }, { wet: 0.2, grime: 0.3, ao: 0 });
  F.box(frost, 1.7, 2.45, 0.04, 0, 1.23, -1.2);
  for (const x of [-0.85, 0, 0.85]) F.box(M.chrome, 0.035, 2.45, 0.05, x, 1.23, -1.17);
  privacyScreen(W, F);
  neonSign(W, F, { x: 0.2, y: 3.4, z: 0.2, w: 2.5, h: 0.82, text: 'HOTEL 月の雫', color: '#a95cff', subColor: '#ff5fd0', intensity: 3.8, frame: true });
  panel(W, F, lit(C.board({ wm: 0.7, hm: 0.9, bg: '#f1eaff', rows: [['空室あり', 1.3, '#0d8a3c'], ['休憩 ¥4,800〜', 1, '#22143a'], ['宿泊 ¥9,800〜', 1, '#22143a'], ['サービスタイム 5:00〜', 0.7, '#5a3a7a']], border: '#7a4ab8', wear: 0.4 }), 0.85), 0.68, 0.88, hw - 0.75, 1.45, -0.04);
  for (let x = -hw + 0.4; x < -1.4; x += 0.42) P.planter(W, F.child(x, 0, 0.25), { r: 0.15, h: 0.3, leaves: 110, spread: 0.22 });
  W.lights.add({ pos: F.world(0.4, 1.8, -0.5), color: 0xd9a8ff, intensity: 1.2, range: 4, radius: 0.3 });
}

export function karaoke(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  interior(W, F, width, 1.8, M.paintWhite, M.stone);
  F.box(M.glowSoft, width - 1.2, 0.04, 0.5, 0, 3.12, -0.9);
  F.rbox(M.paintRed, 1.8, 1.05, 0.5, 0.03, -0.8, 0.52, -1.35);
  for (let i = 0; i < 4; i++) panel(W, F, lit(C.poster(), 0.75), 0.52, 0.74, -hw + 0.8 + i * 0.66, 1.9, -1.73);
  for (let i = 0; i <= 4; i++) F.box(M.alu, 0.06, 2.45, 0.08, -hw + 0.1 + (i * (width - 0.2)) / 4, 1.23, 0);
  F.box(M.glass, width - 0.2, 2.4, 0.008, 0, 1.22, -0.02);
  F.box(M.paintRed, width, 0.8, 0.2, 0, 2.9, -0.02);
  wallSign(W, F, { x: 0, y: 2.92, z: 0.16, w: width - 0.7, h: 0.66, text: 'カラオケ歌王', sub: '30分 ¥150〜・全室個室・朝5時まで', style: { bg: '#e8101c', fg: '#ffffff', accent: '#ffe83a' }, intensity: 1.25 });
  bladeSign(W, F, { x: -hw + 0.32, y: 7.4, w: 0.86, h: 5.4, text: 'カラオケ', tag: '歌王', style: { bg: '#f6f4ee', fg: '#e8101c', accent: '#131a6e' }, intensity: 1.25 });
  W.lights.add({ pos: F.world(0, 1.8, 0.25), color: 0xffeede, intensity: 2.2, range: 6, radius: 0.6, axis: F.dir(1, 0, 0).multiplyScalar(width * 0.38), normal: F.dir(0, 0, 1) });
  W.emitters.push({ type: 'karaoke', pos: F.world(0, 2.4, -1) });
}

/** A bar's front door: dark wood, brass fittings, and a porthole with the light on inside. */
function barDoor(W, F, x, y, z) {
  const M = W.M;
  const w = 0.86, h = 1.9;
  for (const s of [-1, 1]) F.box(M.iron, 0.07, h + 0.07, 0.1, x + s * (w / 2 + 0.035), y + (h + 0.07) / 2, z + 0.02);
  F.box(M.iron, w + 0.14, 0.07, 0.1, x, y + h + 0.035, z + 0.02);
  F.box(M.cedar, w, h, 0.05, x, y + h / 2, z);
  for (const [cy, ph] of [[0.4, 0.36], [0.9, 0.44]]) {
    F.rbox(M.yakisugi, w - 0.18, ph + 0.05, 0.016, 0.006, x, y + cy, z + 0.027);
    F.rbox(M.cedar, w - 0.26, ph - 0.03, 0.024, 0.008, x, y + cy, z + 0.034);
  }
  F.box(M.gold, w - 0.08, 0.13, 0.006, x, y + 0.09, z + 0.029);
  const win = y + 1.46;
  F.cyl(M.glowSoft, 0.13, 0.13, 0.012, x, win, z + 0.028, Math.PI / 2, 0, 0, 32);
  F.geo(new THREE.TorusGeometry(0.14, 0.018, 10, 40), M.gold, x, win, z + 0.036);
  F.box(M.gold, 0.26, 0.012, 0.01, x, win, z + 0.04);
  F.box(M.gold, 0.012, 0.26, 0.01, x, win, z + 0.04);
  // pull handle, lock and hinges
  F.cyl(M.gold, 0.015, 0.015, 0.32, x + 0.31, y + 1.02, z + 0.085, 0, 0, 0, 12);
  for (const dy of [-0.13, 0.13]) F.cyl(M.gold, 0.01, 0.01, 0.06, x + 0.31, y + 1.02 + dy, z + 0.055, Math.PI / 2, 0, 0, 8);
  F.cyl(M.gold, 0.022, 0.022, 0.012, x + 0.31, y + 0.77, z + 0.03, Math.PI / 2, 0, 0, 16);
  for (const hy of [0.22, 0.95, 1.68]) F.cyl(M.iron, 0.012, 0.012, 0.12, x - w / 2 + 0.006, y + hy, z + 0.036, 0, 0, 0, 8);
  // a small plate under the window
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = '#1c120a';
  g.fillRect(0, 0, 256, 80);
  g.strokeStyle = '#c89a4a';
  g.lineWidth = 4;
  g.strokeRect(6, 6, 244, 68);
  g.fillStyle = '#ecd49a';
  g.font = 'bold 44px "Hiragino Mincho ProN", "Yu Mincho", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('営業中', 128, 43);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  panel(W, F, lit(tex, 0.55), 0.27, 0.085, x, y + 1.19, z + 0.049);
}

export function stairBar(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  F.box(M.concreteDark, width, GROUND_H, 2.8, 0, GROUND_H / 2, -3.8);
  const gap = 1.2;
  F.box(M.tileBrown, hw - gap / 2 + 0.4, GROUND_H, 2.4, -(gap / 2 + (hw - gap / 2 + 0.4) / 2) + 0.4, GROUND_H / 2, -1.25);
  F.box(M.tileBrown, hw - gap / 2 - 0.4, GROUND_H, 2.4, gap / 2 + 0.4 + (hw - gap / 2 - 0.4) / 2, GROUND_H / 2, -1.25);
  const ceiling = 2.85;
  F.box(M.tileBrown, gap, GROUND_H - ceiling, 2.4, 0.4, (GROUND_H + ceiling) / 2, -1.25);
  // a short flight up to a landing, and the bar's own front door
  const steps = 4, rise = 0.18, tread = 0.28, back = -2.4;
  const landing = steps * rise;
  const edge = -0.1 - steps * tread;
  for (let i = 0; i < steps; i++) {
    const z = -0.1 - i * tread;
    F.box(M.concrete, gap, rise * (i + 1), tread, 0.4, (rise * (i + 1)) / 2, z - tread / 2);
    F.box(M.alu, gap, 0.012, 0.04, 0.4, rise * (i + 1) + 0.006, z - 0.02);
  }
  F.box(M.concrete, gap, landing, edge - back, 0.4, landing / 2, (edge + back) / 2);
  F.box(M.alu, gap, 0.012, 0.04, 0.4, landing + 0.006, edge - 0.02);
  F.rbox(M.rubber, 0.66, 0.018, 0.4, 0.006, 0.4, landing + 0.009, back + 0.34);
  barDoor(W, F, 0.4, landing, back + 0.03);
  (W.barDoors ||= []).push(F);
  // handrail up the left wall and along the landing, on bolted brackets
  const wall = -0.2, x = wall + 0.075;
  const rail = [[x, 0.98, -0.07], [x, landing + 0.9, edge], [x, landing + 0.9, back + 0.42]];
  P.rod(F, M.chrome, rail[0], rail[1], 0.02, 12);
  P.rod(F, M.chrome, rail[1], rail[2], 0.02, 12);
  for (const end of [rail[0], rail[2]]) P.rod(F, M.chrome, end, [wall, end[1], end[2]], 0.02, 12);
  const mid = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  for (const p of [mid(rail[0], rail[1], 0.12), mid(rail[0], rail[1], 0.62), rail[1], mid(rail[1], rail[2], 0.8)]) {
    P.rod(F, M.iron, [wall, p[1] - 0.075, p[2]], [p[0], p[1] - 0.012, p[2]], 0.009);
    F.cyl(M.iron, 0.032, 0.032, 0.012, wall + 0.006, p[1] - 0.075, p[2], 0, 0, Math.PI / 2, 16);
    for (const dy of [-0.019, 0.019]) F.cyl(M.chrome, 0.006, 0.006, 0.008, wall + 0.014, p[1] - 0.075 + dy, p[2], 0, 0, Math.PI / 2, 6);
  }
  // a warm lamp over the door, light through its little window, a red tube at the entrance
  F.cyl(M.iron, 0.11, 0.11, 0.035, 0.4, ceiling - 0.02, back + 0.55, 0, 0, 0, 20);
  F.cyl(M.glowSoft, 0.075, 0.075, 0.03, 0.4, ceiling - 0.045, back + 0.55, 0, 0, 0, 20);
  W.lights.add({ pos: F.world(0.4, ceiling - 0.2, back + 0.6), color: 0xffb878, intensity: 1.5, range: 3.2, radius: 0.09 });
  W.lights.add({ pos: F.world(0.4, landing + 1.46, back + 0.3), color: 0xffa050, intensity: 0.45, range: 1.8, radius: 0.1 });
  W.lights.add({ pos: F.world(0.4, 2.35, -0.45), color: 0xff5030, intensity: 0.6, range: 2.4, radius: 0.1 });
  F.box(M.glowRed, 0.5, 0.035, 0.045, 0.4, ceiling - 0.02, -0.3);
  neonSign(W, F, { x: 0.4, y: 3.06, z: 0.12, w: 1.15, h: 0.46, text: 'BAR 九龍', color: '#ff3a20', subColor: '#ffb020', intensity: 3.2, flicker: true });
  // tenant directory
  const names = ['4F スナック蘭', '3F BAR 黒猫', '2F 麻雀 東風', 'B1 LIVE 地下室'];
  F.box(M.alu, 0.74, 1.3, 0.05, -1.0, 1.55, -0.03);
  names.forEach((n, i) => {
    const art = C.lightbox({ wm: 0.66, hm: 0.27, text: n, style: pick(C.SIGN_STYLES) });
    panel(W, F, lit(art.texture, 0.8), 0.66, 0.27, -1.0, 2.02 - i * 0.31, 0.0);
  });
  W.lights.add({ pos: F.world(-1.0, 1.6, 0.3), color: 0xfff0d0, intensity: 0.6, range: 3, radius: 0.3, normal: F.dir(0, 0, 1) });
  P.umbrellaStand(W, F.child(-hw + 0.35, 0, 0.25));
  P.planter(W, F.child(hw - 0.35, 0, 0.28));
  P.posterPatch(W, F, 1.65, 1.55, -0.04, 2, 0.9);
}

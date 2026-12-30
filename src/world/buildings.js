// Mid-rise "zakkyo" buildings: recessed windows, ledges, air conditioners,
// pipes, fire escapes, tenant sign columns and roof clutter.
import * as THREE from 'three';
import { Frame } from '../core/build.js';
import { rand, randInt, pick, chance } from '../core/utils.js';
import { SIGN_STYLES } from '../core/canvas.js';
import { acUnit, rod, meterBox, cable } from './props.js';
import { bladeSign, wallSign, tube, neonSign } from './signs.js';

export const HALF_STREET = 4;
export const GROUND_H = 3.3;
const FLOOR_H = 2.9;

export function facadeFrame(W, side, zCenter, inset = 0) {
  return Frame.at(W.batch, side * (HALF_STREET + inset), 0, zCenter, side < 0 ? Math.PI / 2 : -Math.PI / 2);
}

const TENANTS = [
  'スナック蘭', 'BAR 黒猫', '麻雀 東風', 'クラブ紫苑', '居酒屋とら', 'ガールズバー', 'カラオケ喫茶', '整体院',
  '占いの館', 'バー月光', '焼肉 牛王', '串かつ一番', 'ホストクラブ帝', 'パブ薔薇', '深夜食堂', '将棋道場',
  'メイド酒場', '個室居酒屋', 'もつ鍋 博多', '立呑み 源', 'DARTS & BAR', '中華 飯店', 'ネットカフェ', '金融相談',
  'マッサージ', 'スナック純子', '寿し処', '餃子の満州里', 'LOUNGE 零', 'タトゥー彫龍',
];

export function building(W, o) {
  const { side, z0, z1, floors = 4, wall = 'tileBeige', ground, signSide = pick([-1, 1]), signs = true, balcony = false, escape = false, roofSign } = o;
  const width = z0 - z1;
  const F = facadeFrame(W, side, (z0 + z1) / 2);
  const M = W.M;
  const wm = M[wall];
  const H = GROUND_H + floors * FLOOR_H;
  const depth = 5.5;

  // mass behind the window layer
  F.box(wm, width, H - GROUND_H, depth - 0.34, 0, (H + GROUND_H) / 2, -0.34 - (depth - 0.34) / 2);

  const nWin = Math.max(1, Math.floor(width / rand(1.9, 2.5)));
  const winW = Math.min(1.6, (width / nWin) * rand(0.55, 0.72));
  const bay = width / nWin;
  const sill = 0.85;
  const winH = rand(1.25, 1.65);
  const trim = pick([M.alu, M.paintDark, M.paintCream, M.alu]);
  const sliver = signSide * (width / 2 - 0.36);

  for (let f = 0; f < floors; f++) {
    const y0 = GROUND_H + f * FLOOR_H;
    // spandrel + header
    F.box(wm, width, sill, 0.34, 0, y0 + sill / 2, -0.17);
    F.box(wm, width, FLOOR_H - sill - winH, 0.34, 0, y0 + sill + winH + (FLOOR_H - sill - winH) / 2, -0.17);
    for (let i = 0; i <= nWin; i++) {
      const gap = bay - winW;
      const pw = i === 0 || i === nWin ? gap / 2 : gap;
      let px = -width / 2 + i * bay;
      if (i === 0) px += pw / 2;
      if (i === nWin) px -= pw / 2;
      F.box(wm, pw, winH, 0.34, px, y0 + sill + winH / 2, -0.17);
    }
    // ledge with drip edge
    F.box(M.concreteDark, width + 0.02, 0.11, 0.18, 0, y0 + 0.02, 0.05);
    const lightFloor = chance(0.22);
    for (let i = 0; i < nWin; i++) {
      const x = -width / 2 + (i + 0.5) * bay;
      const cy = y0 + sill + winH / 2;
      const lit = lightFloor ? rand(0.6, 1.25) : chance(0.5) ? rand(0.25, 1.1) : rand(0, 0.04);
      W.windows.add(F, x, cy, -0.2, winW, winH, rand(0, 100), lit);
      F.box(trim, winW + 0.08, 0.055, 0.1, x, cy + winH / 2, -0.15);
      F.box(trim, winW + 0.14, 0.05, 0.2, x, cy - winH / 2, -0.09);
      F.box(trim, 0.05, winH, 0.09, x - winW / 2, cy, -0.16);
      F.box(trim, 0.05, winH, 0.09, x + winW / 2, cy, -0.16);
      F.box(trim, 0.035, winH, 0.04, x + (chance(0.5) ? 0 : winW * 0.17), cy, -0.18);
      if (chance(0.3)) F.box(trim, winW, 0.03, 0.04, x, cy + winH * 0.22, -0.18);
      if (lit > 0.6 && chance(0.28) && f < 3) {
        const warm = pick([0xffb878, 0xcfe2ff, 0xff6aa8, 0xffd8a0]);
        W.lights.add({ pos: F.world(x, cy, 0.1), color: warm, intensity: 0.55, range: 4, radius: 0.5, axis: F.dir(1, 0, 0).multiplyScalar(winW * 0.4), normal: F.dir(0, 0, 1) });
      }
      if (chance(0.3) && !balcony) {
        // security grille
        for (let k = 0; k <= 8; k++) F.box(M.iron, 0.014, winH * 0.92, 0.014, x - winW / 2 + (k / 8) * winW, cy, 0.01);
        F.box(M.iron, winW + 0.04, 0.025, 0.025, x, cy + winH * 0.42, 0.01);
        F.box(M.iron, winW + 0.04, 0.025, 0.025, x, cy - winH * 0.42, 0.01);
      }
      if (chance(0.34) && Math.abs(x - sliver) > 0.9) {
        acUnit(W, F.child(x + rand(-0.3, 0.3), y0 + 0.43, 0.2), rand(0.66, 0.82));
        if (chance(0.3) && f < 2) W.drips.push(F.world(x + 0.3, y0 + 0.1, 0.32));
      }
      if (chance(0.14)) {
        // little awning
        F.box(pick([M.paintGreen, M.paintRed, M.paintGray]), winW + 0.2, 0.03, 0.42, x, cy + winH / 2 + 0.16, 0.18, 0.38);
      }
    }
    if (balcony && f < floors - 1 && f % 1 === 0) {
      F.box(M.concrete, width - 0.1, 0.1, 0.66, 0, y0 + 0.02, 0.33);
      const n = Math.floor((width - 0.2) / 0.13);
      for (let k = 0; k <= n; k++) F.box(M.iron, 0.018, 0.98, 0.018, -width / 2 + 0.1 + (k * (width - 0.2)) / n, y0 + 0.56, 0.62);
      F.box(M.steel, width - 0.16, 0.045, 0.06, 0, y0 + 1.07, 0.62);
    }
  }

  // roof
  F.box(wm, width, 0.62, 0.34, 0, H + 0.31, -0.17);
  F.box(M.concreteDark, width + 0.08, 0.08, 0.44, 0, H + 0.65, -0.17);
  F.box(M.concreteDark, width, 0.1, depth, 0, H, -depth / 2);
  if (chance(0.6)) {
    const tx = rand(-width / 3, width / 3);
    F.cyl(M.paintCream, 0.75, 0.75, 1.3, tx, H + 1.45, -1.8, 0, 0, 0, 24);
    F.cyl(M.paintCream, 0.1, 0.78, 0.3, tx, H + 2.25, -1.8, 0, 0, 0, 24);
    for (const sx of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) rod(F, M.steel, [tx + sx, H, -1.8 + sz], [tx + sx, H + 0.85, -1.8 + sz], 0.04);
  }
  for (let i = 0; i < randInt(1, 3); i++) {
    const ax = rand(-width / 2, width / 2), ah = rand(1.2, 3);
    rod(F, M.steel, [ax, H, -0.7], [ax, H + ah, -0.7], 0.02);
    for (let k = 0; k < 4; k++) rod(F, M.steel, [ax - 0.3 + k * 0.05, H + ah - k * 0.22, -0.7], [ax + 0.3 - k * 0.05, H + ah - k * 0.22, -0.7], 0.008);
  }
  for (let x = -width / 2; x <= width / 2; x += 0.9) rod(F, M.iron, [x, H + 0.65, -0.05], [x, H + 1.25, -0.05], 0.016);
  rod(F, M.iron, [-width / 2, H + 1.25, -0.05], [width / 2, H + 1.25, -0.05], 0.022);

  // downpipes and conduit runs
  for (const s of [-1, 1]) {
    if (chance(0.35)) continue;
    const px = s * (width / 2 - rand(0.08, 0.2));
    rod(F, pick([M.paintGray, M.paintCream, M.copper]), [px, 0.12, 0.1], [px, H, 0.1], 0.048, 10);
    for (let y = 0.8; y < H; y += 1.6) {
      F.box(M.steel, 0.14, 0.04, 0.12, px, y, 0.08);
      for (const b of [-0.055, 0.055]) F.cyl(M.iron, 0.008, 0.008, 0.015, px + b, y, 0.147, Math.PI / 2, 0, 0, 6);
      F.cyl(M.paintGray, 0.062, 0.062, 0.085, px, y + 0.75, 0.1, 0, 0, 0, 14);
      F.cyl(M.rubber, 0.064, 0.064, 0.012, px, y + 0.75, 0.1, 0, 0, 0, 14);
    }
    F.tube(M.paintGray, [[px, 0.16, 0.1], [px, 0.04, 0.2], [px, 0.02, 0.36]], 0.048, 8, 8);
    W.drips.push(F.world(px, 0.1, 0.38));
  }
  for (let i = 0; i < 4; i++) {
    const y = GROUND_H + rand(-0.12, 0.35) + (i > 2 ? FLOOR_H : 0);
    cable(W, F, [-width / 2, y + rand(-0.1, 0.1), 0.13], [width / 2, y + rand(-0.1, 0.1), 0.13], rand(0.02, 0.18), rand(0.007, 0.018));
  }
  for (let i = 0; i < randInt(1, 3); i++) {
    const px = rand(-width / 2 + 0.3, width / 2 - 0.3);
    rod(F, M.alu, [px, GROUND_H, 0.07], [px, H - rand(0, 4), 0.07], 0.018);
  }
  if (chance(0.7)) meterBox(W, F.child((chance(0.5) ? 1 : -1) * (width / 2 - 0.42), GROUND_H - 0.35, 0.18));

  // external stair / fire escape
  if (escape) {
    const ex = -signSide * (width / 2 - 1.15);
    for (let f = 0; f < floors; f++) {
      const y = GROUND_H + f * FLOOR_H + 0.12;
      F.box(M.iron, 1.9, 0.05, 0.75, ex, y, 0.42);
      for (let k = 0; k <= 10; k++) rod(F, M.iron, [ex - 0.93 + k * 0.186, y, 0.76], [ex - 0.93 + k * 0.186, y + 0.95, 0.76], 0.01, 5);
      rod(F, M.iron, [ex - 0.95, y + 0.95, 0.76], [ex + 0.95, y + 0.95, 0.76], 0.022);
      if (f < floors - 1) {
        const dir = f % 2 ? -1 : 1;
        for (let k = 0; k < 11; k++) F.box(M.iron, 0.2, 0.025, 0.55, ex + dir * (-0.75 + k * 0.15), y + (k + 1) * (FLOOR_H / 12), 0.42);
        rod(F, M.iron, [ex - dir * 0.8, y + 0.95, 0.72], [ex + dir * 0.8, y + FLOOR_H + 0.7, 0.72], 0.018);
      }
    }
  }

  // stacked tenant signs
  if (signs) {
    const style = chance(0.35) ? pick(SIGN_STYLES) : null;
    let y = GROUND_H + 0.35;
    const colW = rand(0.55, 0.72);
    const top = GROUND_H + Math.min(floors, 4) * FLOOR_H;
    const mode = chance(0.45) ? 'stack' : 'tall';
    if (mode === 'tall') {
      const h = Math.min(top - y, rand(3.6, 6));
      bladeSign(W, F, { x: sliver, y: y + h / 2 + 0.3, w: colW + 0.08, h, text: pick(TENANTS), tag: pick(['2F', '3F', 'B1', '4F', '']), style: pick(SIGN_STYLES), flicker: chance(0.12) });
    } else {
      let n = 1;
      while (y < top - 1.2) {
        const h = rand(0.85, 1.5);
        bladeSign(W, F, { x: sliver, y: y + h / 2, w: colW, h, text: pick(TENANTS).slice(0, 5), tag: `${++n}F`, style: style && chance(0.5) ? style : pick(SIGN_STYLES), flicker: chance(0.08), light: n % 2 === 0 });
        y += h + rand(0.08, 0.2);
      }
    }
    // second, smaller sign on the other edge
    if (width > 6 && chance(0.7)) {
      const h = rand(1.4, 2.6);
      bladeSign(W, F, { x: -sliver, y: GROUND_H + rand(0.6, 3) + h / 2, w: 0.5, h, text: pick(TENANTS).slice(0, 6), style: pick(SIGN_STYLES) });
    }
    // flat banner between floors
    if (chance(0.75)) {
      const bw = Math.min(width * rand(0.45, 0.75), 4.5);
      const fy = GROUND_H + randInt(1, Math.max(1, Math.min(2, floors - 1))) * FLOOR_H + 0.4;
      wallSign(W, F, { x: -signSide * 0.5, y: fy, z: 0.1, w: bw, h: 0.62, text: pick(TENANTS), sub: pick(['朝まで営業中', '年中無休 18:00〜', '一時間 ¥3,000', 'ご新規様歓迎', 'TEL 03-0000-0000']) });
    }
    if (chance(0.45)) {
      const nx = rand(-width / 4, width / 4);
      neonSign(W, F, { x: nx, y: GROUND_H + FLOOR_H + 1.4, z: 0.16, w: rand(1.2, 2.2), h: 0.62, text: pick(['BAR', 'スナック', '酒場', 'LIVE', '麻雀', 'OPEN', 'CLUB']), color: pick(['#ff2fa0', '#2fd8ff', '#ff4020', '#a050ff', '#30ff90', '#ffb020']), subColor: pick(['#53e8ff', '#ff4fd0', '#ffd23f']), flicker: chance(0.25) });
    }
  }

  // edge-lit corner strip on some buildings
  if (chance(0.28)) {
    const col = pick([[M.glowPink, 0xff2f8e], [M.glowCyan, 0x2fd8ff], [M.glowPurple, 0x9a3cff], [M.glowAmber, 0xffa012]]);
    const ex = -signSide * (width / 2 - 0.04);
    tube(W, F, [ex, GROUND_H + 0.2, 0.08], [ex, H - 0.2, 0.08], col[0], col[1], 0.7);
  }

  if (roofSign) {
    const w = Math.min(width - 0.6, 6);
    wallSign(W, F, { x: 0, y: H + 2, z: -0.5, w, h: 1.9, text: roofSign[0], sub: roofSign[1], intensity: 1.6 });
    for (let x = -w / 2 + 0.3; x <= w / 2 - 0.2; x += (w - 0.6) / 3) rod(F, M.iron, [x, H, -1.2], [x, H + 2.6, -0.62], 0.05);
  }

  // remembered for the detail pass that follows
  (W.facades ||= []).push({ F, width, H, floors, nWin, bay, winW, winH, sill, balcony, escape, signSide });

  // ground floor
  if (ground) ground(W, F, width);
  return { F, width, H };
}

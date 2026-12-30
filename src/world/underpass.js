// Under the tracks: an all-night convenience store glowing across the crossing,
// yakitori and oden stalls tucked between the bridge piers, and signals.
import * as cook from './food.js';
import * as THREE from 'three';
import { Frame } from '../core/build.js';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { rand, pick, chance, randInt } from '../core/utils.js';
import { wallSign, bladeSign, emissiveMat } from './signs.js';
import * as P from './props.js';
import { norenCloth } from './sushi.js';

/** Painted view into a brightly stocked shop: tubes, shelves, coolers, counter. */
function shopInterior(wm, hm) {
  const ppm = 190;
  const [c, g] = C.canvas(wm * ppm, hm * ppm);
  const w = c.width, h = c.height;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f4fbff');
  sky.addColorStop(0.25, '#d8e4e6');
  sky.addColorStop(1, '#8d979a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // ceiling tubes in perspective
  g.fillStyle = '#ffffff';
  for (let row = 0; row < 3; row++) {
    const y = h * (0.03 + row * 0.065);
    const tw = w * (0.12 - row * 0.02);
    for (let i = 0; i < 6; i++) g.fillRect(w * 0.04 + i * w * 0.165 + row * w * 0.012, y, tw, h * (0.022 - row * 0.005));
  }
  const goods = ['#d8322a', '#f09a1a', '#f4d23a', '#2f9a52', '#2a6cc0', '#7a3aa0', '#e86a9a', '#f4f0e6', '#7a4a22', '#1d1d22'];
  // drink coolers along the back
  for (let d = 0; d < 6; d++) {
    const x = w * 0.5 + d * w * 0.082;
    g.fillStyle = '#c8e8f4';
    g.fillRect(x, h * 0.24, w * 0.076, h * 0.55);
    for (let r = 0; r < 5; r++) {
      for (let k = 0; k < 6; k++) {
        const bx = x + 4 + k * ((w * 0.076 - 8) / 6);
        const by = h * (0.28 + r * 0.103);
        g.fillStyle = goods[randInt(0, goods.length - 1)];
        g.fillRect(bx + 1, by + h * 0.02, (w * 0.076 - 8) / 6 - 3, h * 0.062);
        g.fillRect(bx + 4, by, (w * 0.076 - 8) / 6 - 9, h * 0.022);
        g.fillStyle = 'rgba(255,255,255,.75)';
        g.fillRect(bx + 2, by + h * 0.044, (w * 0.076 - 8) / 6 - 5, h * 0.018);
      }
      g.fillStyle = '#8a9aa0';
      g.fillRect(x, h * (0.372 + r * 0.103), w * 0.076, 3);
    }
    g.strokeStyle = '#56646a';
    g.lineWidth = 5;
    g.strokeRect(x, h * 0.24, w * 0.076, h * 0.55);
  }
  // gondola shelves
  const shelf = (x0, x1, y0, rows, rh) => {
    g.fillStyle = '#e4e6e2';
    g.fillRect(x0, y0, x1 - x0, rows * rh + 8);
    for (let r = 0; r < rows; r++) {
      let x = x0 + 5;
      while (x < x1 - 12) {
        const gw = rand(9, 24), gh = rh * rand(0.55, 0.86);
        const col = pick(goods);
        const n = randInt(2, 4);
        for (let k = 0; k < n && x < x1 - gw; k++, x += gw + 2) {
          g.fillStyle = col;
          g.fillRect(x, y0 + (r + 1) * rh - gh, gw, gh);
          g.fillStyle = 'rgba(255,255,255,.7)';
          g.fillRect(x + 2, y0 + (r + 1) * rh - gh * 0.65, gw - 4, gh * 0.22);
        }
        x += 3;
      }
      g.fillStyle = '#9aa29c';
      g.fillRect(x0, y0 + (r + 1) * rh, x1 - x0, 5);
      g.fillStyle = '#ffd84a';
      for (let k = x0 + 12; k < x1 - 20; k += 34) g.fillRect(k, y0 + (r + 1) * rh + 1, 15, 4);
    }
  };
  shelf(w * 0.02, w * 0.24, h * 0.3, 4, h * 0.115);
  shelf(w * 0.27, w * 0.47, h * 0.42, 4, h * 0.1);
  // clerk behind the counter
  g.fillStyle = '#2a7a52';
  g.beginPath();
  g.roundRect(w * 0.115, h * 0.6, w * 0.05, h * 0.2, 18);
  g.fill();
  g.fillStyle = '#c89878';
  g.beginPath();
  g.arc(w * 0.14, h * 0.565, h * 0.045, 0, 7);
  g.fill();
  g.fillStyle = '#17120f';
  g.beginPath();
  g.arc(w * 0.14, h * 0.55, h * 0.047, Math.PI, Math.PI * 2);
  g.fill();
  g.fillStyle = '#b8bcb6';
  g.fillRect(w * 0.04, h * 0.75, w * 0.2, h * 0.2);
  g.fillStyle = '#e25a1c';
  g.fillRect(w * 0.04, h * 0.77, w * 0.2, h * 0.025);
  // hanging promo cards
  for (const [x, t, bg] of [[0.3, 'おでん', '#d8261a'], [0.37, '新発売', '#f09a1a'], [0.44, 'ホット', '#c0105e']]) {
    g.fillStyle = bg;
    g.fillRect(w * x, h * 0.22, w * 0.055, h * 0.11);
    g.fillStyle = '#fff';
    C.fitText(g, t, w * (x + 0.0275), h * 0.277, w * 0.05, h * 0.06);
  }
  // floor shine
  const floor = g.createLinearGradient(0, h * 0.86, 0, h);
  floor.addColorStop(0, 'rgba(220,226,222,.0)');
  floor.addColorStop(1, 'rgba(240,244,240,.75)');
  g.fillStyle = floor;
  g.fillRect(0, h * 0.86, w, h * 0.14);
  return C.toTexture(c);
}

function konbini(W) {
  const M = W.M;
  const W0 = 12.6, X = 2.4;
  const F = Frame.at(W.batch, X, 0, -93.5, -0.04).child(0, 0, 0.11);
  const interior = emissiveMat(shopInterior(W0 - 0.5, 2.9), 1.05, { roughness: 0.4, envMapIntensity: 0.2 });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(W0 - 0.5, 2.9), interior), 0, 1.58, 0.0);
  for (let x = -W0 / 2 + 0.25; x <= W0 / 2 - 0.2; x += (W0 - 0.5) / 8) F.box(M.alu, 0.07, 3.0, 0.1, x, 1.55, 0.09);
  F.box(M.alu, W0 - 0.4, 0.08, 0.12, 0, 2.52, 0.09);
  F.box(M.alu, W0 - 0.4, 0.14, 0.16, 0, 0.09, 0.09);
  // magazine rack against the glass
  for (let x = 1.2; x < 5.6; x += 0.24) F.box(pick([M.plasticRed, M.plasticBlue, M.plasticWhite, M.plasticYellow]), 0.2, 0.28, 0.02, x, 0.72, 0.06);
  F.box(M.paintGray, 4.6, 0.06, 0.2, 3.4, 0.54, 0.1);
  F.box(M.glass, W0 - 0.5, 2.9, 0.01, 0, 1.58, 0.14);
  wallSign(W, F, { x: 0, y: 3.55, z: 0.16, w: W0 - 0.2, h: 0.86, text: 'ミッドナイトマート　24', style: { bg: '#f6f8f4', fg: '#0d7a43', accent: '#ee6a12' }, intensity: 1.15, light: false });
  F.box(M.glowGreen, W0, 0.09, 0.08, 0, 4.07, 0.2);
  F.box(M.glowAmber, W0, 0.06, 0.08, 0, 3.07, 0.2);
  for (let x = -4.6; x <= 4.7; x += 3.05) {
    W.lights.add({ pos: F.world(x, 2.5, 0.9), color: 0xe4f4ff, intensity: 7, range: 11, radius: 0.5, axis: new THREE.Vector3(1.1, 0, 0), normal: new THREE.Vector3(0, -0.25, 1), directional: 0.55 });
  }
  // floors above: windows and tenant signs
  for (let x = -5; x <= 5.1; x += 1.7) W.windows.add(F, x, 5.55, 0.14, 1.25, 1.35, rand(0, 100), chance(0.65) ? rand(0.4, 1.2) : 0.03);
  bladeSign(W, F, { x: -5.7, y: 5.6, w: 0.75, h: 2.6, off: 0.15, text: 'まんが喫茶', style: { bg: '#f4d21c', fg: '#16120a', accent: '#d8261a' }, light: false });
  bladeSign(W, F, { x: 5.7, y: 5.4, w: 0.75, h: 2.4, off: 0.15, text: '深夜食堂', style: { bg: '#c8141c', fg: '#fff4e0', accent: '#ffd23f', mincho: true }, light: false });
  P.vendingMachine(W, F.child(-W0 / 2 - 0.75, 0, 0.2), 2);
  P.vendingMachine(W, F.child(W0 / 2 + 0.75, 0, 0.2), 1);
  P.recycleBin(W, F.child(-4.9, 0, 0.55));
  P.umbrellaStand(W, F.child(-1.1, 0, 0.5));
  W.points.konbini = F.world(0, 1.6, 0);
}

/** A tiny counter bar squeezed under the bridge. */
function stall(W, x, z, name, food, noren) {
  const M = W.M;
  const F = Frame.at(W.batch, x, 0, z);
  F.box(M.cedar, 3.3, 0.07, 0.55, 0, 1.0, 0.45);
  F.box(M.yakisugi, 3.2, 0.95, 0.1, 0, 0.49, 0.35);
  F.box(M.hinokiDry, 3.4, 2.5, 0.1, 0, 1.25, -0.9);
  for (const s of [-1, 1]) F.box(M.cedar, 0.09, 2.55, 0.09, s * 1.65, 1.27, 0.6);
  F.box(M.paintDark, 3.7, 0.08, 1.9, 0, 2.62, -0.05, 0.07);
  const cloth = C.noren({ bg: noren, fg: '#fff1dc', main: name, sides: [], panels: 5, w: 1024, h: 192 });
  norenCloth(W, F, { x: 0, y: 2.52, z: 0.72, w: 3.25, h: 0.55, texture: cloth, panels: 5, amp: 0.035 });
  for (let i = 0; i < 4; i++) P.chochin(W, F, -1.25 + i * 0.83, 1.9, 0.95, { text: food, size: 0.72, light: i % 2 === 0, intensity: 1.4 });
  for (let i = 0; i < 4; i++) P.stool(W, F.child(-1.15 + i * 0.77, 0, 1.15), M.plasticRed);
  for (let i = 0; i < 16; i++) F.cyl(pick([M.bottleBrown, M.bottleGreen]), 0.045, 0.045, 0.28, -1.45 + i * 0.19, 1.6, -0.76, 0, 0, 0, 12);
  F.box(M.hinokiDry, 3.1, 0.05, 0.24, 0, 1.45, -0.76);
  F.box(M.steel, 1.2, 0.16, 0.4, 0.4, 1.09, 0.05);
  if (food === 'おでん') cook.oden(F, 0.4, 1.17, 0.05);
  else cook.yakitori(F, 0.4, 1.17, 0.05);
  W.lights.add({ pos: F.world(0, 2.2, 0.1), color: 0xffb060, intensity: 3.2, range: 5.5, radius: 0.3 });
  W.steam.push({ pos: F.world(0.4, 1.25, 0.1), rate: 1.6, size: 0.55, rise: 0.65, tint: 0xffe4c8 });
  W.emitters.push({ type: 'sizzle', pos: F.world(0.4, 1.2, 0.2) });
  W.emitters.push({ type: 'chatter', pos: F.world(-0.5, 1.3, 1.0) });
  // two regulars hunched over the counter, backs to the street
  P.patron(W, F.child(-0.38, 0, 1.12), 0x1b1f28, -0.5);
  P.patron(W, F.child(0.39, 0, 1.12), 0x3a3026, 0.6);
}

function signal(W, x, z, facing) {
  const M = W.M;
  const F = Frame.at(W.batch, x, 0, z, facing);
  F.cyl(M.steel, 0.065, 0.075, 3.3, 0, 1.65, 0, 0, 0, 0, 14);
  F.rbox(M.paintDark, 0.34, 0.72, 0.2, 0.04, 0, 2.95, 0.08);
  const red = std({ color: 0x200404, emissive: 0xff2214, emissiveIntensity: 5 }, { wet: 0, grime: 0, ao: 0 });
  const green = std({ color: 0x04200c, emissive: 0x20ffb0, emissiveIntensity: 0.05 }, { wet: 0, grime: 0, ao: 0 });
  const g = new THREE.PlaneGeometry(0.24, 0.27);
  F.object(W.scene, new THREE.Mesh(g, red), 0, 3.12, 0.185);
  F.object(W.scene, new THREE.Mesh(g, green), 0, 2.79, 0.185);
  const L = W.lights.add({ pos: F.world(0, 3.0, 0.4), color: 0xff3020, intensity: 0.7, range: 3.5, radius: 0.1 });
  const cR = new THREE.Color(0xff3020), cG = new THREE.Color(0x20ffb0);
  W.animators.push((t) => {
    const walk = t % 31 > 19;
    red.emissiveIntensity = walk ? 0.05 : 5;
    green.emissiveIntensity = walk ? (t % 31 > 28 && (t * 3) % 1 > 0.5 ? 0.05 : 5) : 0.05;
    if (L) {
      L.color.copy(walk ? cG : cR);
      W.lights.write(L);
      W.lights.tex.needsUpdate = true;
    }
  });
}

export function buildUnderpass(W) {
  konbini(W);
  stall(W, -8.6, -84.6, 'やきとり', '焼鳥', '#8a1410');
  stall(W, 12.3, -84.2, 'おでん', 'おでん', '#12305a');
  signal(W, 3.55, -73.9, 0);
  signal(W, -3.55, -73.9, 0);
  wallSign(W, Frame.at(W.batch, -6.4, 0, -78.45), { x: 0, y: 3.2, z: 0, w: 1.1, h: 0.5, text: '止まれ', style: { bg: '#d8261a', fg: '#ffffff', accent: '#ffffff' }, intensity: 0.5, light: false });
}

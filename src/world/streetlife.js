// Lived-in back-alley set dressing, built last and from its own dice so the street
// keeps the layout it already has: giant paper lanterns hung on iron arms, caged
// lamps, an outdoor ramen counter with stools and bowls, a kei truck parked with its
// tail lights on, vertical signs at every height, a tangle of cable and potted plants.
import * as THREE from 'three';
import { Frame } from '../core/build.js';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { mulberry32, noise1 } from '../core/utils.js';
import { facadeFrame } from './buildings.js';
import * as P from './props.js';
import { bladeSign, emissiveMat } from './signs.js';
import { ramen } from './food.js';

const PI = Math.PI;
const dice = mulberry32(7731);
const between = (a, b) => a + (b - a) * dice();
const choose = (list) => list[Math.floor(dice() * list.length)];

// ---- giant paper lanterns ---------------------------------------------------------

const skins = new Map();

/** Red paper with black bamboo hoops and the name in brush strokes on both long sides. */
function lanternSkin(text, bg, fg, seal) {
  const [c, g] = C.canvas(1024, 512);
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 512);
  const glow = g.createLinearGradient(0, 0, 0, 512);
  glow.addColorStop(0, 'rgba(0,0,0,.6)');
  glow.addColorStop(0.2, 'rgba(0,0,0,0)');
  glow.addColorStop(0.5, 'rgba(255,196,96,.34)');
  glow.addColorStop(0.8, 'rgba(0,0,0,0)');
  glow.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = 'rgba(28,4,0,.82)';
  for (let y = 12; y < 512; y += 16) g.fillRect(0, y, 1024, 3);
  for (const cx of [256, 768]) {
    g.fillStyle = fg;
    g.strokeStyle = fg;
    g.lineWidth = 6;
    C.vText(g, text, cx, 40, 472, 190, C.MINCHO, 900, true);
    g.fillStyle = '#f6ead0';
    g.fillRect(cx + 86, 392, 46, 46);
    g.fillStyle = '#b01810';
    g.font = `900 34px ${C.MINCHO}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(seal, cx + 109, 416);
  }
  C.weather(g, 1024, 512, 0.45);
  return C.toTexture(c);
}

/**
 * One big lantern on a bolted iron arm. F is a facade frame; (x, z) is where it hangs
 * and yTop where the cord meets the lantern.
 */
function giantLantern(W, F, { x, yTop = 3.0, z = 1.15, text, bg = '#d7261a', fg = '#120604', seal = '麺', glow = 0xff5424, size = 1 }) {
  const M = W.M;
  const key = text + bg;
  if (!skins.has(key)) {
    const t = lanternSkin(text, bg, fg, seal);
    skins.set(key, std({ map: t, emissiveMap: t, emissive: 0xffd6aa, emissiveIntensity: 2.1, roughness: 0.6 }, { wet: 0.25, grime: 0, ao: 0, wrap: 0.5 }));
  }
  const H = 0.95;
  const pts = [];
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const v = i / N;
    const belly = Math.pow(Math.sin(PI * (0.05 + 0.9 * v)), 0.5);
    const hoop = 1 + 0.011 * Math.cos(v * 24 * PI * 2);
    pts.push(new THREE.Vector2((0.18 + 0.18 * belly) * hoop, (v - 0.5) * H));
  }
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40, 0), skins.get(key)));
  const cap = new THREE.CylinderGeometry(0.2, 0.2, 0.07, 28);
  const top = new THREE.Mesh(cap, M.plasticBlack);
  top.position.y = H / 2 + 0.025;
  const bottom = new THREE.Mesh(cap, M.plasticBlack);
  bottom.position.y = -H / 2 - 0.025;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 6, 36).rotateX(PI / 2), M.gold);
  ring.position.y = H / 2 + 0.062;
  const ring2 = ring.clone();
  ring2.position.y = -H / 2 - 0.062;
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.05, 0.22, 10), M.paintRed);
  tassel.position.y = -H / 2 - 0.19;
  inner.add(top, bottom, ring, ring2, tassel);
  inner.position.y = -(H / 2 + 0.06);
  group.add(inner);
  group.scale.setScalar(size);
  F.object(W.scene, group, x, yTop, z);
  const base = group.quaternion.clone();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const phase = between(0, 10);
  W.animators.push((t) => {
    e.set(noise1(t * 0.5 + phase) * 0.035, 0, noise1(t * 0.65 + phase + 5) * 0.035);
    group.quaternion.copy(base).multiply(q.setFromEuler(e));
  });
  // the iron arm, its brace and the cord
  const arm = yTop + 0.34 * size;
  P.rod(F, M.iron, [x, arm, 0.2], [x, arm, z], 0.017);
  P.rod(F, M.iron, [x, arm - 0.42, 0.2], [x, arm, z * 0.78], 0.011);
  F.box(M.steel, 0.12, 0.12, 0.012, x, arm, 0.205);
  P.rod(F, M.rubber, [x, arm, z], [x, yTop + 0.01, z], 0.007);
  const centre = yTop - (H / 2 + 0.06) * size;
  W.lights.add({ pos: F.world(x, centre, z), color: glow, intensity: 3.6 * size, range: 7.5, radius: 0.34 * size });
  W.lights.add({ pos: F.world(x, centre - 0.5, z + 0.1), color: glow, intensity: 1.3 * size, range: 5, radius: 0.2, normal: new THREE.Vector3(0, -1, 0), directional: 0.5, fog: 0.4 });
}

// ---- caged lamps ----------------------------------------------------------------------

/** A bulb in a wire cage on a short arm, the sort that lights every alley door. */
function cagedLamp(W, F, x, y, z, { color = 0xffb050, intensity = 1.5, drop = 0 } = {}) {
  const M = W.M;
  if (drop) P.rod(F, M.steel, [x, y + 0.2 + drop, z], [x, y + 0.2, z], 0.006);
  else {
    P.rod(F, M.iron, [x, y + 0.2, 0.05], [x, y + 0.2, z], 0.011);
    P.rod(F, M.iron, [x, y + 0.04, 0.05], [x, y + 0.2, z * 0.62], 0.008);
  }
  F.cyl(M.iron, 0.03, 0.03, 0.05, x, y + 0.165, z, 0, 0, 0, 12);
  F.cyl(M.paintDark, 0.04, 0.115, 0.07, x, y + 0.12, z, 0, 0, 0, 20);
  F.sphere(M.glowWarm, 0.058, x, y + 0.02, z, 16, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    F.cyl(M.iron, 0.0035, 0.0035, 0.19, x + Math.cos(a) * 0.082, y + 0.025, z + Math.sin(a) * 0.082, 0, 0, 0, 5);
  }
  for (const dy of [-0.07, 0.07]) F.geo(new THREE.TorusGeometry(0.082, 0.0038, 5, 22), M.iron, x, y + 0.02 + dy, z, PI / 2);
  W.lights.add({ pos: F.world(x, y, z), color, intensity, range: 4.6, radius: 0.09, fog: 0.55 });
}

// ---- the kei truck ---------------------------------------------------------------------------

/** A tiny flat-bed truck, seen from behind: its brake lights tint the wet road red. */
function keiTruck(W, F) {
  const M = W.M;
  // factory white, kept clean: no rust, only road film
  const body = std({ color: 0xdedcd4, roughness: 0.3, metalness: 0.12, envMapIntensity: 0.9 }, { wet: 0.55, grime: 0.12, ao: 1, detail: 'gloss' });
  const bedFloor = std({ color: 0x6c7074, roughness: 0.45, metalness: 0.5 }, { wet: 0.5, grime: 0.3, ao: 1, detail: 'metal' });
  const lampRed = std({ color: 0x1a0402, emissive: 0xff1608, emissiveIntensity: 2.6, roughness: 0.2 }, { wet: 0.2, grime: 0, ao: 0, detail: 'none' });
  const lampAmber = std({ color: 0x1a0c02, emissive: 0xff8a10, emissiveIntensity: 2.2, roughness: 0.2 }, { wet: 0.2, grime: 0, ao: 0, detail: 'none' });
  // chassis and bed
  F.box(M.iron, 1.12, 0.14, 3.3, 0, 0.47, 0.1);
  F.box(bedFloor, 1.46, 0.06, 1.95, 0, 0.8, 0.82);
  for (const s of [-1, 1]) {
    F.box(body, 0.045, 0.34, 1.95, s * 0.72, 1.0, 0.82);
    F.box(M.chrome, 0.05, 0.03, 1.95, s * 0.72, 1.18, 0.82);
  }
  F.box(body, 1.46, 0.34, 0.045, 0, 1.0, 1.8);
  F.box(M.chrome, 1.46, 0.03, 0.05, 0, 1.18, 1.8);
  // a load under a blue tarp, lashed down
  F.rbox(M.plasticBlue, 1.32, 0.56, 1.34, 0.07, 0, 1.26, 0.9);
  for (const z of [0.5, 0.95, 1.4]) F.box(M.rubber, 1.36, 0.02, 0.025, 0, 1.43, z);
  for (const s of [-1, 1]) F.box(M.cardboard, 0.4, 0.3, 0.4, s * 0.3, 1.0, 1.35);
  // cab
  F.rbox(body, 1.46, 1.25, 1.45, 0.08, 0, 1.32, -0.95);
  F.rbox(body, 1.4, 0.2, 1.4, 0.05, 0, 0.62, -0.95);
  F.box(M.glass, 1.1, 0.5, 0.012, 0, 1.55, -0.225);
  F.box(M.plasticBlack, 1.18, 0.55, 0.01, 0, 1.55, -0.222);
  for (const s of [-1, 1]) F.box(M.glass, 0.012, 0.44, 0.7, s * 0.735, 1.55, -0.85);
  F.box(M.steel, 1.48, 0.03, 0.04, 0, 1.78, -0.22);
  // wheels
  for (const [x, z] of [[-0.62, 1.15], [0.62, 1.15], [-0.62, -1.15], [0.62, -1.15]]) {
    F.cyl(M.rubber, 0.285, 0.285, 0.17, x, 0.285, z, 0, 0, PI / 2, 28);
    F.cyl(M.steel, 0.17, 0.17, 0.18, x, 0.285, z, 0, 0, PI / 2, 20);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2;
      F.cyl(M.chrome, 0.012, 0.012, 0.19, x, 0.285 + Math.cos(a) * 0.1, z + Math.sin(a) * 0.1, 0, 0, PI / 2, 6);
    }
  }
  // tail lamps, turn signals and the plate, a step bumper
  for (const s of [-1, 1]) {
    F.rbox(lampRed, 0.14, 0.24, 0.03, 0.01, s * 0.67, 0.9, 1.832);
    F.rbox(lampAmber, 0.14, 0.09, 0.03, 0.01, s * 0.67, 0.72, 1.832);
    W.lights.add({ pos: F.world(s * 0.67, 0.86, 2.0), color: 0xff2210, intensity: 2.0, range: 6.5, radius: 0.1, normal: F.dir(0, 0, 1), directional: 0.6, fog: 0.9 });
  }
  F.box(M.plasticBlack, 1.1, 0.12, 0.2, 0, 0.5, 1.82);
  const plate = C.board({ wm: 0.33, hm: 0.165, bg: '#f2f2ea', rows: [['品川 480', 0.8, '#18231c'], ['す 12-34', 1.4, '#18231c']], ppm: 500, wear: 0.4, border: '#18231c' });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.165), emissiveMat(plate, 0.45)), 0, 0.62, 1.853);
  F.rbox(M.plasticBlack, 0.36, 0.2, 0.02, 0.01, 0, 0.62, 1.843);
  // mirrors, a roof lamp and the headache rack
  for (const s of [-1, 1]) {
    P.rod(F, M.steel, [s * 0.74, 1.7, -0.42], [s * 0.95, 1.7, -0.62], 0.01);
    F.rbox(M.plasticBlack, 0.05, 0.22, 0.14, 0.015, s * 0.97, 1.66, -0.64);
  }
  F.rbox(body, 1.3, 0.08, 0.5, 0.03, 0, 1.97, -0.95);
  for (const s of [-1, 1]) P.rod(F, M.steel, [s * 0.65, 1.0, -0.15], [s * 0.65, 1.75, -0.15], 0.018);
  P.rod(F, M.steel, [-0.65, 1.75, -0.15], [0.65, 1.75, -0.15], 0.018);
  W.steam.push({ pos: F.world(0.4, 0.3, 2.1), rate: 0.5, size: 0.3, rise: 0.35, tint: 0xb8c0cc });
}

// ---- vertical signs ----------------------------------------------------------------------------

const BLADE_STYLES = [
  { bg: '#d3141f', fg: '#fff4e6', accent: '#ffd84a' },
  { bg: '#c9156f', fg: '#ffffff', accent: '#ffe6f4' },
  { bg: '#0d2f6e', fg: '#9df4ff', accent: '#ff5fa8' },
  { bg: '#f4f1e6', fg: '#c4101c', accent: '#131a6e', mincho: true },
  { bg: '#0f6a4b', fg: '#f4ffe9', accent: '#ffe05a', mincho: true },
  { bg: '#ffcf1f', fg: '#1a1208', accent: '#d0121a' },
  { bg: '#3a0f6a', fg: '#ffb8ee', accent: '#6ff0ff' },
  { bg: '#d3141f', fg: '#ffffff', accent: '#fff0a0', mincho: true },
];
const BLADE_WORDS = ['餃子', '居酒屋', 'カラオケ', 'ホテル', '明け方まで', '珈琲', '薬局', '麻雀', 'ラウンジ', '焼鳥', 'もつ鍋', 'ネットカフェ', '占い', '整体', '立呑み', '寿司', 'サウナ', 'バー', 'ダーツ', '酒場', '中華', '漫画喫茶', '深夜営業'];
const BLADE_TAGS = ['BAR', '24H', 'HOTEL', 'KARAOKE', 'OPEN', 'LOUNGE', 'CAFE', 'IZAKAYA'];

// [z0, z1, floors] for each building, as street.js lays them out
const LEFT = [[19, 9.5, 4], [9.5, 1.5, 5], [1.5, -4.8, 3], [-4.8, -12.6, 4], [-12.6, -18.8, 6], [-18.8, -27.4, 2], [-30.4, -40, 4], [-40, -47.8, 5], [-47.8, -56.6, 6], [-56.6, -63.6, 4], [-63.6, -73, 7]];
const RIGHT = [[19, 8.6, 5], [8.6, 0, 4], [0, -8.4, 3], [-8.4, -13.8, 6], [-13.8, -23.8, 4], [-26.4, -34.6, 5], [-34.6, -43.8, 4], [-43.8, -51.4, 6], [-51.4, -61.6, 5], [-61.6, -73, 7]];

function verticalSigns(W) {
  let n = 0;
  for (const [side, row] of [[-1, LEFT], [1, RIGHT]]) {
    for (const [z0, z1, floors] of row) {
      if (z0 > 12) continue;
      const roof = 3.3 + floors * 2.9;
      const count = Math.max(1, Math.round((z0 - z1) / 6));
      for (let i = 0; i < count; i++) {
        const z = z0 - ((i + 0.5) / count) * (z0 - z1) + between(-0.7, 0.7);
        const top = between(Math.min(6.6, roof - 0.5), roof - 0.5);
        const h = Math.min(between(1.9, 4.2), top - 3.95);
        bladeSign(W, facadeFrame(W, side, z), {
          x: 0, y: top - h / 2, w: between(0.55, 0.85), h, off: 0.18,
          text: choose(BLADE_WORDS), tag: dice() < 0.4 ? choose(BLADE_TAGS) : undefined, style: choose(BLADE_STYLES),
          intensity: between(1.1, 1.6), light: n++ % 2 === 0,
        });
      }
    }
  }
}

// ---- plants, the pieces -----------------------------------------------------------------

function plants(W) {
  const spots = [[-1, 7.5], [1, 5.2], [-1, -3.4], [1, -9.2], [-1, -17.6], [1, -22.1], [-1, -30], [1, -36.8], [-1, -45.6], [1, -49.6], [-1, -55.2], [1, -63.1], [-1, -69.2], [1, -41.5]];
  for (const [side, z] of spots) {
    const f = Frame.at(W.batch, side * between(3.35, 3.85), 0, z + between(-0.4, 0.4), between(0, PI * 2));
    P.planter(W, f, { r: between(0.15, 0.22), h: between(0.3, 0.52), leaves: Math.round(between(110, 190)), spread: between(0.24, 0.36) });
    if (dice() < 0.5) P.planter(W, f.child(between(0.3, 0.5), 0, between(-0.2, 0.2)), { r: 0.13, h: 0.3, leaves: 100, spread: 0.22 });
  }
}

export function buildStreetLife(W) {
  const M = W.M;
  void M;
  verticalSigns(W);
  plants(W);

  // lanterns the size of a person, hung over the ramen and izakaya doors
  giantLantern(W, facadeFrame(W, -1, -8.7), { x: -2.4, text: 'ラーメン', seal: '麺' });
  giantLantern(W, facadeFrame(W, -1, -8.7), { x: 2.55, text: '餃子', bg: '#f1e6cf', fg: '#a8120e', seal: '福', glow: 0xffc890, size: 0.78, yTop: 2.9 });
  giantLantern(W, facadeFrame(W, 1, -56.5), { x: -0.8, text: '中華そば', bg: '#f1e6cf', fg: '#a8120e', seal: '龍', glow: 0xffc890 });
  giantLantern(W, facadeFrame(W, 1, -4.2), { x: 0.2, text: 'やきとり', bg: '#d7261a', seal: '鳥', size: 0.9, yTop: 2.95 });
  giantLantern(W, facadeFrame(W, -1, -43.9), { x: -0.5, text: '居酒屋', bg: '#d7261a', seal: '酒', size: 0.85, yTop: 2.95 });

  // a caged lamp at the foot of every shopfront column
  const left = [19, 9.5, 1.5, -4.8, -12.6, -18.8, -27.4, -30.4, -40, -47.8, -56.6, -63.6];
  const right = [19, 8.6, 0, -8.4, -13.8, -23.8, -26.4, -34.6, -43.8, -51.4, -61.6];
  for (const z of left.slice(1)) cagedLamp(W, facadeFrame(W, -1, z), 0, 3.0, 0.55);
  for (const z of right.slice(1)) cagedLamp(W, facadeFrame(W, 1, z), 0, 3.0, 0.55);

  // a bank of machines humming in front of a closed shutter, the one dead stretch on the right
  const bank = facadeFrame(W, 1, -11.1);
  P.vendingMachine(W, bank.child(-0.65, 0, 0.42), 0);
  P.vendingMachine(W, bank.child(0.42, 0, 0.42), 2);
  P.recycleBin(W, bank.child(1.3, 0, 0.4));
  cagedLamp(W, bank, 0, 3.0, 0.7);
  W.lights.add({ pos: bank.world(-0.1, 1.2, 1.4), color: 0x7fd4ff, intensity: 1.5, range: 3.8, radius: 0.5, fog: 0.4 });

  // parked at the curb near the end of the street, tail towards you
  keiTruck(W, Frame.at(W.batch, 3.1, 0, -67.8, 0));
}

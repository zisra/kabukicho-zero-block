// 鮨 月詠, the rest of the room. sushi.js builds the shell, the counter and the chef;
// this fills in everything a working omakase counter has: guests on the stools, the
// prep bench behind the chef with its fridges and rice tub, fuda menu tags and a
// shrine shelf on the wall, and an entry with a coat rail, umbrellas, a waiting bench
// and a tokonoma alcove with a cherry branch. It runs from its own dice, so the shared
// random sequence is untouched.
import * as THREE from 'three';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { mulberry32 } from '../core/utils.js';
import { facadeFrame } from './buildings.js';
import * as P from './props.js';
import { emissiveMat } from './signs.js';
import { makePerson, seat, bakePerson } from './people.js';

const PI = Math.PI;
const dice = mulberry32(5521);
const between = (a, b) => a + (b - a) * dice();

const clean = { wet: 0, grime: 0, ao: 0, detail: 'none' };
const lathe = (pts, seg = 26) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

let K;
function kit(W) {
  if (K) return K;
  const glaze = (color, rough = 0.18) => std({ color, roughness: rough, envMapIntensity: 1.2 }, { wet: 0.05, grime: 0.04, ao: 0, detail: 'gloss' });
  K = {
    M: W.M,
    white: glaze(0xe9e4d8),
    black: glaze(0x141414, 0.25),
    iron: std({ color: 0x1a1a1c, roughness: 0.45, metalness: 0.85 }, { wet: 0.1, grime: 0.15, ao: 0, detail: 'metal' }),
    ink: std({ color: 0x0c0a08, roughness: 0.6 }, clean),
    led: std({ color: 0x101010, emissive: 0xfff2dc, emissiveIntensity: 3.0, roughness: 0.3 }, clean),
    inside: std({ color: 0x3a342c, emissive: 0xffe6c0, emissiveIntensity: 0.9, roughness: 0.6 }, clean),
    tai: std({ color: 0xd8584a, roughness: 0.32, metalness: 0.15, emissive: 0x3a0e08, emissiveIntensity: 0.3 }, { wet: 0.4, grime: 0, ao: 0, detail: 'gloss' }),
    belly: std({ color: 0xf0d8c8, roughness: 0.35 }, clean),
    cloth: std({ color: 0xf0ece0, roughness: 0.88, side: THREE.DoubleSide }, { wet: 0.2, grime: 0.15, ao: 0, wrap: 0.5, detail: 'cloth' }),
    coat: std({ color: 0x232733, roughness: 0.9 }, { wet: 0.35, grime: 0.25, ao: 0, wrap: 0.4, detail: 'cloth' }),
    coat2: std({ color: 0x5a4a38, roughness: 0.9 }, { wet: 0.2, grime: 0.25, ao: 0, wrap: 0.4, detail: 'cloth' }),
    plum: std({ color: 0x3a1a2a, roughness: 0.55 }, { wet: 0.1, grime: 0.1, ao: 0, detail: 'cloth' }),
    umbrella: std({ color: 0x14161c, roughness: 0.6 }, { wet: 0.6, grime: 0.1, ao: 0, detail: 'gloss' }),
    umbrellaClear: std({ color: 0xcfdcd8, roughness: 0.25, transparent: true, opacity: 0.6 }, clean),
    blossom: std({ color: 0xf2b9c8, emissive: 0xf2b9c8, emissiveIntensity: 0.3, roughness: 0.6 }, clean),
    blossomW: std({ color: 0xf8e8ee, emissive: 0xf8e8ee, emissiveIntensity: 0.3, roughness: 0.6 }, clean),
    twig: std({ color: 0x2a1c14, roughness: 0.9 }, { wet: 0.1, grime: 0.2, ao: 0, detail: 'surface' }),
    green: std({ color: 0x4f7a2a, roughness: 0.6 }, clean),
    gold: std({ color: 0xe0b040, metalness: 0.9, roughness: 0.25 }, clean),
    amber: std({ color: 0xc8751a, emissive: 0xc8751a, emissiveIntensity: 0.4, roughness: 0.1 }, clean),
    sake: std({ color: 0xcfe0dc, roughness: 0.06, transparent: true, opacity: 0.55, envMapIntensity: 1.4 }, clean),
    sakeLabel: std({ color: 0xf2eee2, roughness: 0.6 }, clean),
    rope: std({ color: 0xcdb27a, roughness: 0.95 }, { wet: 0.1, grime: 0.3, ao: 0, detail: 'paper' }),
    ricewood: std({ color: 0xc89a60, roughness: 0.5 }, { wet: 0.4, grime: 0.15, ao: 0, detail: 'surface' }),
    frost: std({ color: 0xa89d84, emissive: 0xffd9a0, emissiveIntensity: 0.16, roughness: 0.5 }, clean),
    face: std({ color: 0xece6d8, emissive: 0xfff0d0, emissiveIntensity: 0.22, roughness: 0.4 }, clean),
  };
  return K;
}

// ---- guests ----------------------------------------------------------------------

function guest(F, x, z, opts, lean) {
  const rig = makePerson(opts);
  seat(rig, lean);
  bakePerson(F.child(x, 0.025, z, PI), rig);
}

// ---- tableware at each seat -----------------------------------------------------

const CUP = lathe([[0.001, 0], [0.02, 0], [0.026, 0.012], [0.03, 0.05], [0.027, 0.05], [0.022, 0.012], [0.001, 0.006]], 18);
const CHOKO = lathe([[0.001, 0], [0.014, 0], [0.02, 0.01], [0.022, 0.03], [0.02, 0.03], [0.016, 0.01], [0.001, 0.005]], 16);
const TOKKURI = lathe([[0.001, 0], [0.032, 0], [0.04, 0.03], [0.036, 0.075], [0.016, 0.1], [0.012, 0.13], [0.016, 0.135], [0.012, 0.136], [0.008, 0.134], [0.001, 0.13]], 20);
const SOUP = lathe([[0.001, 0], [0.03, 0], [0.04, 0.012], [0.05, 0.05], [0.048, 0.05], [0.038, 0.016], [0.001, 0.008]], 22);

function seatDetail(W, F, x, i) {
  const k = kit(W);
  const y = 1.0975;
  // a rolled hot towel on its rest
  F.rbox(k.black, 0.075, 0.008, 0.026, 0.002, x - 0.115, y + 0.004, -1.235);
  F.cyl(k.cloth, 0.017, 0.017, 0.062, x - 0.115, y + 0.025, -1.235, 0, 0, PI / 2, 14);
  if (i % 2 === 1) {
    F.geo(TOKKURI, k.white, x + 0.31, y, -1.45);
    F.geo(CHOKO, k.white, x + 0.25, y, -1.3);
    F.geo(CHOKO, k.white, x + 0.31, y, -1.28);
  } else {
    // a lidded soup bowl, steaming
    F.geo(SOUP, k.black, x - 0.33, y, -1.3);
    F.cyl(k.black, 0.047, 0.047, 0.008, x - 0.33, y + 0.052, -1.3, 0, 0, 0, 22);
    F.geo(new THREE.TorusGeometry(0.047, 0.0025, 6, 28).rotateX(PI / 2), k.gold, x - 0.33, y + 0.058, -1.3);
    F.sphere(k.gold, 0.007, x - 0.33, y + 0.062, -1.3, 8, 6);
    W.steam.push({ pos: F.world(x - 0.33, y + 0.1, -1.3), rate: 0.25, size: 0.14, rise: 0.25, tint: 0xfff4e6 });
  }
  void between;
}

// ---- the prep bench behind the chef ------------------------------------------------

function bottle(F, mat, label, x, y, z, h = 0.2, r = 0.028) {
  F.cyl(mat, r, r, h, x, y + h / 2, z, 0, 0, 0, 12);
  F.cyl(mat, r * 0.38, r, h * 0.3, x, y + h + h * 0.15, z, 0, 0, 0, 12);
  if (label) F.cyl(label, r + 0.001, r + 0.001, h * 0.4, x, y + h * 0.4, z, 0, 0, 0, 12, true);
}

function fridge(W, F, cx, w, kind) {
  const k = kit(W);
  const M = W.M;
  const z = -3.1, d = 0.6;
  F.box(M.steel, 0.025, 0.84, d, cx - w / 2 + 0.0125, 0.43, z);
  F.box(M.steel, 0.025, 0.84, d, cx + w / 2 - 0.0125, 0.43, z);
  F.box(M.steel, w, 0.03, d, cx, 0.06, z);
  F.box(k.inside, w - 0.05, 0.7, 0.02, cx, 0.45, z - d / 2 + 0.02);
  F.box(k.led, w - 0.08, 0.012, 0.02, cx, 0.78, z + d / 2 - 0.1);
  for (const y of [0.1, 0.4]) F.box(M.chrome, w - 0.05, 0.01, d - 0.08, cx, y, z);
  for (const [y, row] of [[0.105, 0], [0.405, 1]]) {
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 5; i++) {
        const bx = cx - w / 2 + 0.1 + i * ((w - 0.2) / 4);
        const bz = z + 0.08 - j * 0.15;
        if (kind === 'beer') bottle(F, M.bottleBrown, row === 0 ? k.sakeLabel : null, bx, y, bz, 0.19, 0.03);
        else bottle(F, row === 0 ? M.bottleGreen : k.sake, k.sakeLabel, bx, y, bz, 0.24, 0.032);
      }
    }
  }
  F.box(M.glass, w - 0.04, 0.76, 0.006, cx, 0.46, z + d / 2 + 0.003);
  for (const s of [-1, 1]) F.box(M.steel, 0.02, 0.8, 0.03, cx + s * (w / 2 - 0.02), 0.44, z + d / 2);
  F.box(M.steel, w, 0.03, 0.03, cx, 0.86, z + d / 2);
  F.rbox(M.chrome, 0.018, 0.34, 0.02, 0.005, cx + w / 2 - 0.06, 0.46, z + d / 2 + 0.03);
  W.lights.add({ pos: F.world(cx, 0.6, -2.5), color: 0xffe6c0, intensity: 0.22, range: 1.3, radius: 0.2 });
}

function tai(F, k, x, y, z) {
  // a whole sea bream on a hinoki board, ready to be broken down
  F.box(k.M.hinoki, 0.5, 0.03, 0.26, x, y + 0.015, z);
  F.geo(new THREE.SphereGeometry(1, 20, 12).scale(0.17, 0.058, 0.044), k.tai, x - 0.02, y + 0.075, z);
  F.geo(new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, PI / 2, PI / 2).scale(0.16, 0.03, 0.04), k.belly, x - 0.02, y + 0.065, z);
  F.geo(new THREE.ConeGeometry(0.05, 0.13, 3).rotateZ(-PI / 2).scale(1, 1, 0.12), k.tai, x + 0.21, y + 0.075, z);
  F.geo(new THREE.ConeGeometry(0.045, 0.1, 3).scale(0.22, 1, 1), k.tai, x - 0.02, y + 0.145, z, 0, 0, PI);
  F.sphere(k.black, 0.008, x - 0.15, y + 0.09, z + 0.036, 8, 6);
  F.cyl(k.cloth, 0.016, 0.016, 0.22, x + 0.2, y + 0.04, z + 0.18, 0, 0, PI / 2, 12);
}

function kettle(W, F, x, y, z) {
  const k = kit(W);
  F.box(W.M.steel, 0.3, 0.04, 0.3, x, y + 0.02, z);
  F.geo(lathe([[0.001, 0], [0.09, 0], [0.105, 0.04], [0.108, 0.09], [0.09, 0.15], [0.06, 0.18], [0.001, 0.18]], 24), k.iron, x, y + 0.04, z);
  F.cyl(k.iron, 0.062, 0.062, 0.012, x, y + 0.228, z, 0, 0, 0, 20);
  F.sphere(k.gold, 0.012, x, y + 0.245, z, 8, 6);
  F.cyl(k.iron, 0.018, 0.03, 0.12, x + 0.13, y + 0.15, z, 0, 0, -0.9, 10);
  F.geo(new THREE.TorusGeometry(0.09, 0.008, 6, 20, PI), k.iron, x, y + 0.2, z, 0, 0, 0);
  W.steam.push({ pos: F.world(x + 0.19, y + 0.24, z), rate: 0.35, size: 0.12, rise: 0.3, tint: 0xfff4e6 });
  // five cups on a lacquer tray beside it
  F.rbox(k.black, 0.34, 0.015, 0.2, 0.004, x + 0.4, y + 0.0075, z);
  for (let i = 0; i < 5; i++) F.geo(CUP, k.white, x + 0.28 + (i % 3) * 0.08, y + 0.015, z - 0.04 + Math.floor(i / 3) * 0.09);
}

function ricePrep(W, F, x, y, z) {
  const k = kit(W);
  const M = W.M;
  // the ohitsu: a wooden tub with a lid, a damp cloth and the paddle leaning on it
  F.cyl(k.ricewood, 0.19, 0.17, 0.22, x, y + 0.11, z, 0, 0, 0, 28);
  for (const dy of [0.04, 0.18]) F.geo(new THREE.TorusGeometry(0.182 - (0.22 - dy) * 0.02, 0.006, 6, 36).rotateX(PI / 2), M.copper, x, y + dy, z);
  F.cyl(k.ricewood, 0.19, 0.19, 0.02, x, y + 0.23, z, 0, 0, 0, 28);
  F.rbox(k.cloth, 0.28, 0.02, 0.22, 0.008, x, y + 0.25, z, 0, 0.4, 0);
  F.cyl(k.ricewood, 0.01, 0.01, 0.2, x + 0.17, y + 0.33, z - 0.07, 0.5, 0, -0.6, 8);
  F.geo(new THREE.SphereGeometry(0.05, 12, 8).scale(1, 0.3, 0.7), k.ricewood, x + 0.115, y + 0.245, z - 0.115, 0, 0.4, 0);
  // the hand-vinegar bowl and a pile of damp towels
  F.geo(lathe([[0.001, 0], [0.04, 0], [0.055, 0.04], [0.06, 0.07], [0.056, 0.07], [0.05, 0.04], [0.036, 0.006], [0.001, 0.006]], 20), k.white, x - 0.4, y, z + 0.1);
  for (let i = 0; i < 3; i++) F.cyl(k.cloth, 0.02, 0.02, 0.09, x - 0.55, y + 0.02 + i * 0.038, z + 0.1, 0, 0, PI / 2, 12);
  // a covered electric cooker keeping the rice warm
  F.rbox(M.plasticWhite, 0.3, 0.27, 0.3, 0.03, x + 0.55, y + 0.135, z);
  F.rbox(M.chrome, 0.27, 0.04, 0.27, 0.015, x + 0.55, y + 0.285, z);
  F.box(k.green, 0.04, 0.012, 0.004, x + 0.51, y + 0.2, z + 0.152);
  F.box(M.paintRed, 0.025, 0.025, 0.006, x + 0.6, y + 0.2, z + 0.152);
  W.steam.push({ pos: F.world(x + 0.55, y + 0.36, z), rate: 0.4, size: 0.18, rise: 0.35, tint: 0xfff4e6 });
}

function knives(W, F, x, y, z) {
  const k = kit(W);
  const M = W.M;
  F.rbox(M.steel, 0.68, 0.035, 0.03, 0.006, x, y, z);
  [[0.36, 0.03, 0.09], [0.26, 0.05, 0.095], [0.2, 0.035, 0.09], [0.14, 0.028, 0.08]].forEach(([len, h, grip], i) => {
    const kx = x - 0.24 + i * 0.16;
    F.box(M.chrome, 0.004, len, h, kx, y - 0.03 - len / 2, z + 0.02);
    F.rbox(M.hinokiDry, 0.016, grip, 0.022, 0.004, kx, y - 0.03 + grip / 2 + 0.02 - 0.0, z + 0.02);
    F.box(k.iron, 0.018, 0.012, 0.024, kx, y + 0.0, z + 0.02);
  });
}

function shrineShelf(W, F, x, y) {
  const k = kit(W);
  const M = W.M;
  const z = -3.3;
  F.rbox(M.hinoki, 0.66, 0.03, 0.22, 0.006, x, y, z);
  for (const s of [-1, 1]) F.box(M.cedar, 0.03, 0.14, 0.2, x + s * 0.3, y - 0.085, z);
  // the miniature shrine, with a roof of thin copper
  F.box(M.hinoki, 0.24, 0.17, 0.13, x, y + 0.1, z);
  F.box(k.ink, 0.07, 0.12, 0.006, x, y + 0.095, z + 0.067);
  const roof = F.child(x, y + 0.2, z);
  for (const s of [-1, 1]) roof.box(M.copper, 0.15, 0.012, 0.19, s * 0.062, 0.017, 0, 0, 0, -s * 0.38);
  roof.cyl(M.copper, 0.007, 0.007, 0.28, 0, 0.045, 0, 0, 0, PI / 2, 8);
  // sakaki in two vases, a sake offering and salt
  for (const s of [-1, 1]) {
    F.cyl(k.white, 0.014, 0.011, 0.07, x + s * 0.26, y + 0.05, z, 0, 0, 0, 12);
    for (let i = 0; i < 6; i++) F.geo(new THREE.SphereGeometry(0.014, 6, 5).scale(1, 0.5, 1.6), k.green, x + s * 0.26 + between(-0.03, 0.03), y + 0.1 + i * 0.016, z + between(-0.02, 0.02), between(-0.5, 0.5), between(0, 3), 0);
  }
  F.cyl(k.white, 0.02, 0.016, 0.05, x - 0.15, y + 0.04, z + 0.08, 0, 0, 0, 12);
  F.cyl(k.white, 0.022, 0.018, 0.012, x + 0.16, y + 0.021, z + 0.08, 0, 0, 0, 12);
  F.geo(new THREE.ConeGeometry(0.018, 0.026, 12), W.M.salt || k.white, x + 0.16, y + 0.04, z + 0.08);
  // a short rope with paper streamers across the front
  F.tube(k.rope, [[x - 0.31, y + 0.24, z + 0.12], [x, y + 0.2, z + 0.14], [x + 0.31, y + 0.24, z + 0.12]], 0.006, 12, 6);
  for (const dx of [-0.16, 0.0, 0.16]) F.box(k.sakeLabel, 0.016, 0.06, 0.002, x + dx, y + 0.17, z + 0.14, 0, 0, between(-0.2, 0.2));
  W.lights.add({ pos: F.world(x, y + 0.35, z + 0.4), color: 0xffd8a0, intensity: 0.5, range: 1.6, radius: 0.1 });
}

function fuda(W, F, x0, y, n) {
  const k = kit(W);
  const names = ['大とろ', '中とろ', '赤身', '鯛', '鰹', '穴子', '海老', '雲丹', '玉子', '烏賊'];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 0.2;
    const word = [...names[i % names.length]];
    const tex = C.board({ wm: 0.085, hm: 0.3, bg: '#d9b676', rows: word.map((ch) => [ch, 1, '#1a0f08']), font: C.MINCHO, ppm: 600, wear: 0.4 });
    F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.3), std({ map: tex, roughness: 0.6 }, { wet: 0, grime: 0.2, ao: 0, detail: 'surface' })), x, y, -3.385);
    F.cyl(k.iron, 0.004, 0.004, 0.02, x, y + 0.16, -3.39, PI / 2, 0, 0, 6);
  }
}

function backBench(W, F, hw) {
  const k = kit(W);
  const M = W.M;
  const z = -3.1;
  const x0 = 0.15, x1 = hw - 0.15;
  // carcass with two glass-door fridges set in it
  F.box(M.steel, 0.9, 0.84, 0.6, x0 + 0.45, 0.43, z);
  for (const x of [x0 + 0.225, x0 + 0.675]) F.rbox(M.chrome, 0.012, 0.3, 0.014, 0.004, x + 0.17, 0.52, z + 0.31);
  fridge(W, F, 1.5, 0.95, 'beer');
  F.box(M.steel, 0.2, 0.84, 0.6, 2.075, 0.43, z);
  fridge(W, F, 2.65, 0.95, 'sake');
  F.box(M.steel, x1 - 3.125, 0.84, 0.6, (3.125 + x1) / 2, 0.43, z);
  F.box(M.hinoki, x1 - x0 + 0.04, 0.045, 0.64, (x0 + x1) / 2, 0.88, z);
  F.box(M.steel, x1 - x0 + 0.04, 0.012, 0.66, (x0 + x1) / 2, 0.855, z);
  // sink with a gooseneck tap
  F.box(k.iron, 0.46, 0.012, 0.34, x0 + 0.34, 0.9, z + 0.04);
  F.box(M.steel, 0.5, 0.016, 0.4, x0 + 0.34, 0.9, z + 0.04);
  F.rbox(k.iron, 0.4, 0.004, 0.28, 0.002, x0 + 0.34, 0.91, z + 0.04);
  P.rod(F, M.chrome, [x0 + 0.34, 0.9, z - 0.24], [x0 + 0.34, 1.22, z - 0.24], 0.011, 10);
  P.rod(F, M.chrome, [x0 + 0.34, 1.22, z - 0.24], [x0 + 0.34, 1.25, z - 0.08], 0.011, 10);
  P.rod(F, M.chrome, [x0 + 0.34, 1.25, z - 0.08], [x0 + 0.34, 1.2, z - 0.06], 0.011, 10);
  // the things on it
  tai(F, k, 1.35, 0.9, z + 0.05);
  ricePrep(W, F, 2.3, 0.9, z);
  kettle(W, F, 3.7, 0.9, z + 0.02);
  F.rbox(M.chrome, 0.28, 0.22, 0.26, 0.012, x0 + 0.95, 1.01, z);
  F.rbox(M.chrome, 0.26, 0.03, 0.24, 0.01, x0 + 0.95, 1.135, z, 0, 0.0, 0.0);
  W.steam.push({ pos: F.world(x0 + 0.95, 1.2, z), rate: 0.3, size: 0.14, rise: 0.3, tint: 0xfff4e6 });
  knives(W, F, 3.4, 1.12, -3.385);
}

function wallClock(W, F, x, y) {
  const k = kit(W);
  F.cyl(W.M.cedar, 0.13, 0.13, 0.03, x, y, -3.395, PI / 2, 0, 0, 28);
  F.cyl(k.face, 0.115, 0.115, 0.012, x, y, -3.375, PI / 2, 0, 0, 28);
  F.box(k.ink, 0.006, 0.075, 0.004, x, y + 0.03, -3.366, 0, 0, 0.3);
  F.box(k.ink, 0.006, 0.05, 0.004, x + 0.015, y, -3.366, 0, 0, -1.2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    F.box(k.ink, 0.004, i % 3 ? 0.008 : 0.016, 0.003, x + Math.sin(a) * 0.1, y + Math.cos(a) * 0.1, -3.366, 0, 0, -a);
  }
}

// ---- the entry -------------------------------------------------------------------------

function seigaiha() {
  const [c, g] = C.canvas(512, 360);
  g.fillStyle = '#10204a';
  g.fillRect(0, 0, 512, 360);
  const r = 46;
  for (let row = 0; row < 16; row++) {
    for (let col = -1; col < 8; col++) {
      const cx = col * r * 2 + (row % 2 ? r : 0), cy = row * r * 0.5 + r * 0.6;
      g.fillStyle = '#10204a';
      g.beginPath();
      g.arc(cx, cy, r, PI, 0);
      g.closePath();
      g.fill();
      g.strokeStyle = '#d8e0ea';
      for (let k = 0; k < 4; k++) {
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(cx, cy, r * (1 - k * 0.2), PI, 0);
        g.stroke();
      }
    }
  }
  g.strokeStyle = '#d8e0ea';
  g.lineWidth = 10;
  g.strokeRect(5, 5, 502, 350);
  C.weather(g, 512, 360, 0.6);
  return C.toTexture(c);
}

function entryMat(W, F, x, z) {
  const mat = std({ map: seigaiha(), roughness: 0.96 }, { wet: 0.5, grime: 0.3, ao: 0, wrap: 0.3, detail: 'cloth' });
  F.geo(new THREE.PlaneGeometry(1.0, 0.7).rotateX(-PI / 2), mat, x, 0.034, z);
}

function umbrellaStand(W, F, x, z) {
  const k = kit(W);
  const M = W.M;
  F.cyl(M.ceramic, 0.11, 0.095, 0.48, x, 0.265, z, 0, 0, 0, 22);
  F.geo(new THREE.TorusGeometry(0.11, 0.01, 6, 26).rotateX(PI / 2), M.ceramic, x, 0.5, z);
  F.cyl(k.black, 0.09, 0.09, 0.01, x, 0.5, z, 0, 0, 0, 22);
  const list = [[-0.03, 0.02, 0.15, 0.08, k.umbrella], [0.04, -0.03, -0.1, 0.12, k.umbrella], [0.0, 0.05, 0.05, -0.1, k.umbrellaClear], [-0.04, -0.04, -0.12, -0.1, k.umbrella]];
  for (const [dx, dz, tx, tz, mat] of list) {
    F.cyl(mat, 0.022, 0.014, 0.8, x + dx, 0.88, z + dz, tz, 0, -tx, 12);
    F.geo(new THREE.TorusGeometry(0.035, 0.008, 6, 14, PI * 1.2), k.ricewood, x + dx - tx * 0.4, 1.3, z + dz + tz * 0.4, 0, between(0, 3), 0);
  }
  // a dripping puddle where the stand leaks
  F.geo(new THREE.CircleGeometry(0.24, 20).rotateX(-PI / 2), k.sake, x + 0.02, 0.03, z + 0.03);
}

function coatRail(W, F, hw) {
  const k = kit(W);
  const M = W.M;
  const wallX = -hw + 0.12;
  F.rbox(M.cedar, 0.05, 0.07, 1.9, 0.01, wallX + 0.025, 1.8, -1.9);
  for (const zz of [-1.1, -1.7, -2.3, -2.9]) {
    F.cyl(M.iron, 0.008, 0.008, 0.1, wallX + 0.075, 1.8, zz, 0, 0, PI / 2, 8);
    F.sphere(M.iron, 0.014, wallX + 0.125, 1.8, zz, 8, 6);
  }
  const coat = (zz, mat, long) => {
    const h = long ? 1.0 : 0.82;
    F.rbox(mat, 0.1, h, 0.4, 0.04, wallX + 0.13, 1.75 - h / 2 - 0.04, zz);
    F.rbox(mat, 0.12, 0.1, 0.5, 0.04, wallX + 0.13, 1.7, zz);
    for (const s of [-1, 1]) F.rbox(mat, 0.09, 0.62, 0.12, 0.04, wallX + 0.14, 1.34, zz + s * 0.24, s * 0.08);
    F.box(M.iron, 0.01, 0.04, 0.014, wallX + 0.18, 1.78, zz);
    F.box(mat, 0.08, 0.07, 0.16, wallX + 0.15, 1.72, zz);
  };
  coat(-1.7, k.coat, true);
  coat(-2.3, k.coat2, false);
  // a long umbrella hooked on the first peg, and a bag
  F.cyl(k.umbrellaClear, 0.02, 0.012, 0.85, wallX + 0.16, 1.38, -1.1, 0, 0, 0.06, 10);
  F.rbox(k.plum, 0.12, 0.3, 0.28, 0.04, wallX + 0.14, 1.52, -2.9);
}

function waitingBench(W, F, x, z, len = 1.3) {
  const k = kit(W);
  const M = W.M;
  F.rbox(M.hinoki, len, 0.045, 0.38, 0.01, x, 0.43, z);
  for (const s of [-1, 1]) {
    for (const dz of [-0.14, 0.14]) P.rod(F, M.cedar, [x + s * (len / 2 - 0.08), 0.43, z + dz], [x + s * (len / 2 - 0.05), 0.02, z + dz * 1.2], 0.022);
  }
  F.box(M.cedar, len - 0.16, 0.04, 0.03, x, 0.2, z);
  for (const dx of [-0.32, 0.32]) F.rbox(k.plum, 0.48, 0.045, 0.34, 0.02, x + dx, 0.475, z);
  // a small table with a tea tray and a visitor's book
  const tx = x + len / 2 + 0.42;
  F.rbox(M.hinoki, 0.5, 0.04, 0.34, 0.01, tx, 0.5, z);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.rod(F, M.cedar, [tx + sx * 0.2, 0.5, z + sz * 0.13], [tx + sx * 0.22, 0.02, z + sz * 0.14], 0.016);
  F.rbox(k.black, 0.26, 0.016, 0.18, 0.004, tx - 0.06, 0.528, z);
  F.geo(TOKKURI.clone().scale(0.8, 0.8, 0.8), k.white, tx - 0.1, 0.536, z);
  for (let i = 0; i < 2; i++) F.geo(CUP, k.white, tx + 0.0 + i * 0.07, 0.536, z + 0.02);
  F.box(k.plum, 0.14, 0.02, 0.2, tx + 0.15, 0.53, z + 0.03, 0, 0.3, 0);
}

function toiletDoor(W, F, x) {
  const k = kit(W);
  const M = W.M;
  F.box(M.cedar, 0.1, 2.1, 0.12, x - 0.45, 1.05, -3.36);
  F.box(M.cedar, 0.1, 2.1, 0.12, x + 0.45, 1.05, -3.36);
  F.box(M.cedar, 1.0, 0.1, 0.12, x, 2.1, -3.36);
  F.rbox(M.hinoki, 0.8, 1.98, 0.035, 0.01, x, 1.0, -3.34);
  for (let i = 1; i < 6; i++) F.box(M.cedar, 0.012, 1.9, 0.02, x - 0.4 + i * 0.133, 1.0, -3.32);
  F.box(k.frost, 0.5, 0.34, 0.008, x, 1.52, -3.31);
  F.box(M.cedar, 0.52, 0.02, 0.024, x, 1.7, -3.315);
  F.box(M.cedar, 0.52, 0.02, 0.024, x, 1.35, -3.315);
  F.rbox(M.chrome, 0.024, 0.16, 0.03, 0.01, x + 0.32, 1.0, -3.3);
  const tex = C.board({ wm: 0.22, hm: 0.075, bg: '#e9e0c8', rows: [['お手洗い', 1, '#1a120c']], font: C.MINCHO, ppm: 600, wear: 0.3, border: '#6a5230' });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.075), emissiveMat(tex, 0.5)), x, 2.0, -3.27);
}

function tokonoma(W, F, cx) {
  const k = kit(W);
  const M = W.M;
  const w = 1.7, z = -3.2;
  // the raised floor, a plaster back panel and the polished corner post
  F.box(M.hinoki, w, 0.13, 0.5, cx, 0.09, z);
  F.box(M.plaster, w, 2.3, 0.03, cx, 1.19, -3.36);
  F.box(M.cedar, 0.11, 2.6, 0.11, cx - w / 2 - 0.03, 1.3, -3.2);
  F.box(M.cedar, w + 0.2, 0.08, 0.14, cx, 2.34, -3.32);
  // the hanging scroll: a single character, 波
  const tex = C.board({ wm: 0.34, hm: 0.96, bg: '#e6dcc2', rows: [['波', 2.4, '#17120e']], font: C.MINCHO, wear: 0.2, border: '#6a5230' });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.96), std({ map: tex, roughness: 0.9 }, { wet: 0, grime: 0.1, ao: 0, detail: 'paper' })), cx + 0.15, 1.5, -3.335);
  F.box(M.cedar, 0.4, 0.025, 0.03, cx + 0.15, 2.0, -3.33);
  F.cyl(M.cedar, 0.014, 0.014, 0.42, cx + 0.15, 1.0, -3.33, 0, 0, PI / 2, 8);
  // a tall vase with a flowering cherry branch
  const vx = cx - 0.5;
  F.geo(lathe([[0.001, 0], [0.05, 0], [0.07, 0.07], [0.06, 0.2], [0.03, 0.28], [0.034, 0.31], [0.001, 0.31]], 20), M.ceramic, vx, 0.155, z);
  const stem = [[vx, 0.46, z], [vx + 0.05, 0.75, z + 0.0], [vx + 0.16, 1.0, z - 0.02], [vx + 0.3, 1.2, z - 0.04], [vx + 0.42, 1.34, z - 0.05]];
  F.tube(k.twig, stem, 0.012, 20, 6);
  F.tube(k.twig, [[vx + 0.12, 0.93, z - 0.01], [vx + 0.2, 1.0, z + 0.06], [vx + 0.3, 1.04, z + 0.1]], 0.007, 12, 5);
  F.tube(k.twig, [[vx + 0.24, 1.12, z - 0.03], [vx + 0.2, 1.26, z - 0.02], [vx + 0.14, 1.36, z]], 0.006, 12, 5);
  for (let i = 0; i < 46; i++) {
    const t = between(0.35, 1.0);
    const bx = vx + t * 0.42 + between(-0.1, 0.1), by = 0.55 + t * 0.8 + between(-0.12, 0.12), bz = z + between(-0.1, 0.12);
    F.sphere(i % 4 ? k.blossom : k.blossomW, between(0.011, 0.02), bx, by, bz, 8, 6);
  }
  // incense, a cup and a folding fan on the platform
  F.geo(lathe([[0.001, 0], [0.04, 0], [0.05, 0.03], [0.044, 0.04], [0.001, 0.04]], 18), k.iron, cx + 0.55, 0.155, z + 0.08);
  F.cyl(k.ink, 0.002, 0.002, 0.08, cx + 0.55, 0.22, z + 0.08, 0.1, 0, 0, 4);
  W.steam.push({ pos: F.world(cx + 0.55, 0.3, z + 0.08), rate: 0.18, size: 0.07, rise: 0.25, tint: 0xd8d0c8 });
  W.lights.add({ pos: F.world(cx, 2.1, -2.9), color: 0xffd9a8, intensity: 1.3, range: 2.4, radius: 0.15, normal: F.dir(0, -0.2, -1), directional: 0.5 });
}

function ceiling(W, F, hw) {
  const k = kit(W);
  const M = W.M;
  // cross beams under the plank ceiling
  for (const z of [-0.55, -2.0, -3.1]) F.box(M.cedar, hw * 2 - 0.2, 0.15, 0.13, 0, 2.84, z);
  // washi pendants for the entry, so the light there has a source
  for (const [x, z] of [[-1.2, -1.3], [-3.0, -1.6]]) {
    F.cyl(M.glowSoft, 0.11, 0.15, 0.2, x, 2.28, z, 0, 0, 0, 24);
    F.cyl(M.cedar, 0.115, 0.115, 0.025, x, 2.39, z, 0, 0, 0, 24);
    P.rod(F, M.rubber, [x, 2.4, z], [x, 2.84, z], 0.006);
  }
  W.lights.add({ pos: F.world(-3.0, 2.05, -1.6), color: 0xffbf80, intensity: 1.6, range: 3.4, radius: 0.14, normal: new THREE.Vector3(0, -1, 0), directional: 0.5 });
  W.lights.add({ pos: F.world(-3.7, 1.9, -2.1), color: 0xffc890, intensity: 1.1, range: 2.8, radius: 0.2 });
  // the two spots that wash the back wall
  for (const [x, z] of [[0.4, -2.4], [1.7, -2.9]]) {
    F.cyl(k.iron, 0.045, 0.05, 0.07, x, 2.885, z, 0, 0, 0, 14);
    F.cyl(M.glowWarm, 0.035, 0.035, 0.01, x, 2.845, z, 0, 0, 0, 14);
  }
}

function frontDetails(W, F, doorL, doorR) {
  const k = kit(W);
  const M = W.M;
  // a wooden plaque on the door post, turned to "open"
  const tex = C.board({ wm: 0.12, hm: 0.34, bg: '#c89a60', rows: [['営', 1, '#1a0f08'], ['業', 1, '#1a0f08'], ['中', 1, '#1a0f08']], font: C.MINCHO, ppm: 600, wear: 0.5 });
  F.box(M.iron, 0.012, 0.02, 0.05, doorR + 0.02, 1.76, 0.1);
  P.rod(F, M.iron, [doorR + 0.02, 1.75, 0.1], [doorR + 0.02, 1.7, 0.1], 0.003);
  F.rbox(M.cedar, 0.14, 0.36, 0.02, 0.006, doorR + 0.02, 1.52, 0.1);
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.34), std({ map: tex, roughness: 0.6 }, { wet: 0, grime: 0.2, ao: 0, detail: 'surface' })), doorR + 0.02, 1.52, 0.112);
  // a wooden pail and bamboo ladle, for watering down the step
  const bx = doorL - 1.45, bz = 0.55;
  F.cyl(M.hinoki, 0.14, 0.12, 0.22, bx, 0.11, bz, 0, 0, 0, 22);
  for (const dy of [0.05, 0.17]) F.geo(new THREE.TorusGeometry(0.13 - (0.22 - dy) * 0.05, 0.005, 6, 28).rotateX(PI / 2), M.copper, bx, dy, bz);
  F.cyl(k.sake, 0.125, 0.125, 0.002, bx, 0.18, bz, 0, 0, 0, 22);
  F.cyl(M.bamboo || M.hinoki, 0.012, 0.012, 0.42, bx + 0.08, 0.3, bz + 0.02, 0.25, 0, -0.4, 8);
  F.cyl(M.bamboo || M.hinoki, 0.04, 0.04, 0.05, bx + 0.24, 0.37, bz + 0.07, 0.25, 0, -0.4, 14);
}

// ---------------------------------------------------------------------------------------

export function buildOmakase(W) {
  const F = facadeFrame(W, -1, -23.1);
  const width = 8.6;
  const hw = width / 2;
  const doorL = -1.9, doorR = -0.35;
  // guests: one woman, two men, in the coats they came in
  guest(F, 0.55, -0.79, { female: true, outfit: 'coat', top: 0x4a2a2a, hairStyle: 'long', hairColor: 1, skin: 1, seed: 71 }, 0.5);
  guest(F, 1.99, -0.79, { outfit: 'suit', top: 0x1c2230, hairStyle: 'short', hairColor: 0, skin: 0, seed: 72 }, -0.3);
  guest(F, 2.71, -0.79, { outfit: 'suit', top: 0x2e3238, hairStyle: 'crop', hairColor: 2, skin: 2, seed: 73 }, 0.4);
  [0.55, 1.27, 1.99, 2.71, 3.43].forEach((x, i) => seatDetail(W, F, x, i));
  backBench(W, F, hw);
  fuda(W, F, 1.5, 2.55, 9);
  shrineShelf(W, F, 0.8, 2.5);
  wallClock(W, F, hw - 0.55, 2.45);
  // the entry
  tokonoma(W, F, -1.9);
  toiletDoor(W, F, -3.6);
  waitingBench(W, F, -3.2, -0.4);
  coatRail(W, F, hw);
  umbrellaStand(W, F, -2.38, -0.4);
  entryMat(W, F, -1.1, -0.7);
  P.planter(W, F.child(-4.0, 0, -3.05), { r: 0.2, h: 0.42, leaves: 170, spread: 0.3 });
  ceiling(W, F, hw);
  frontDetails(W, F, doorL, doorR);
}

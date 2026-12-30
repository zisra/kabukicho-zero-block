// Restaurant detail, built last and from its own dice: the things that make a food
// street look worked in. Sample-food display cases, stacks of bowls, rice cookers
// and noodle boilers behind the ramen counters, condiments between the bowls, a
// lucky cat waving from its shelf, sake barrels, standing tables, a charcoal grill,
// an oden cart, noren and nobori flags, a chalkboard, and and stair-bar fronts.
import * as THREE from 'three';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { mulberry32, noise1 } from '../core/utils.js';
import { facadeFrame } from './buildings.js';
import * as P from './props.js';
import { emissiveMat } from './signs.js';
import { norenCloth } from './sushi.js';
import { ramen, yakitori, oden } from './food.js';
import { buildOmakase } from './omakase.js';
import { chef } from './sushi.js';
import { makePerson, seat, bakePerson } from './people.js';

const PI = Math.PI;
const dice = mulberry32(9161);
const between = (a, b) => a + (b - a) * dice();

// ---- materials -------------------------------------------------------------------------

let K;
function kit(W) {
  if (K) return K;
  const M = W.M;
  const clean = { wet: 0, grime: 0, ao: 0, detail: 'none' };
  const glaze = (color) => std({ color, roughness: 0.16, envMapIntensity: 1.2 }, { wet: 0.1, grime: 0.05, ao: 0, detail: 'gloss' });
  // things in a lit display case glow a little of their own
  const replica = (color, glow = 0.22, rough = 0.4) => std({ color, emissive: color, emissiveIntensity: glow, roughness: rough }, clean);
  K = {
    M,
    white: glaze(0xe9e4d8),
    red: glaze(0xb3231a),
    black: glaze(0x141414),
    indigo: glaze(0x1f3f7a),
    foam: replica(0xf2eee2, 0.3, 0.9),
    amber: std({ color: 0xc8751a, emissive: 0xc8751a, emissiveIntensity: 0.55, roughness: 0.08, envMapIntensity: 1.4 }, clean),
    glassT: std({ color: 0xc8dcd8, roughness: 0.04, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.6 }, clean),
    pod: replica(0x5e8a2a, 0.3, 0.5),
    skin: replica(0xdcb46a, 0.3, 0.45),
    char: replica(0x8a5522, 0.25, 0.5),
    rice: replica(0xdcb04c, 0.3, 0.65),
    egg: replica(0xf2d34a, 0.3, 0.6),
    onion: replica(0x4a8a2a, 0.25, 0.6),
    ham: replica(0xd0584a, 0.25, 0.6),
    katsu: replica(0xb87a2e, 0.32, 0.55),
    cabbage: replica(0xaed27a, 0.3, 0.55),
    lemon: replica(0xf0d020, 0.35, 0.5),
    soy: replica(0x2a0f06, 0.1, 0.1),
    meat: replica(0x7a3a1c, 0.2, 0.5),
    led: std({ color: 0x101010, emissive: 0xfff0d8, emissiveIntensity: 3.2, roughness: 0.3 }, clean),
    back: std({ color: 0x40362a, emissive: 0xffe2b4, emissiveIntensity: 1.1, roughness: 0.6 }, clean),
    bamboo: std({ color: 0xb08a40, roughness: 0.5 }, { wet: 0.2, grime: 0.2, ao: 0, detail: 'surface' }),
    bulb: std({ color: 0x201004, emissive: 0xffd9a0, emissiveIntensity: 3.4, roughness: 0.3 }, clean),
    straw: std({ color: 0xc9a85a, roughness: 0.9 }, { wet: 0.1, grime: 0.3, ao: 0, detail: 'paper' }),
    cloth: std({ color: 0xf0ece0, emissive: 0xffe0b8, emissiveIntensity: 0.28, roughness: 0.85, side: THREE.DoubleSide }, { wet: 0.2, grime: 0.15, ao: 0, wrap: 0.5, detail: 'cloth' }),
    lucky: replica(0xf4efe6, 0.18, 0.35),
    gold: std({ color: 0xe0b040, metalness: 0.9, roughness: 0.25, emissive: 0x5a3a08, emissiveIntensity: 0.3 }, clean),
    pink: replica(0xe08a9a, 0.2, 0.4),
    chashu: replica(0xcf9078, 0.22, 0.5),
    chashuRim: replica(0x6e3c1c, 0.18, 0.55),
    negi: replica(0x6ca83a, 0.28, 0.55),
    menma: replica(0xb88a44, 0.25, 0.6),
    ember: std({ color: 0x1a0800, emissive: 0xff5a14, emissiveIntensity: 4.2, roughness: 0.6 }, clean),
  };
  return K;
}

const tagCache = new Map();
/** A little lit price plate. */
function tag(W, text, w = 0.085, h = 0.045) {
  if (!tagCache.has(text)) {
    const tex = C.board({ wm: w, hm: h, bg: '#fff6dc', rows: [[text, 1, '#7a0e08']], ppm: 900, wear: 0.15, border: '#a01810' });
    tagCache.set(text, emissiveMat(tex, 0.9));
  }
  return tagCache.get(text);
}
const tagAt = (W, F, text, x, y, z, tilt = -0.35) => F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.045), tag(W, text)), x, y, z, tilt);

// ---- tableware and replica food ------------------------------------------------------

const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const BOWL = lathe([[0.001, 0], [0.04, 0], [0.045, 0.01], [0.075, 0.04], [0.095, 0.075], [0.1, 0.09], [0.094, 0.09], [0.09, 0.075], [0.07, 0.045], [0.035, 0.022], [0.001, 0.02]]);
const PLATE = lathe([[0.001, 0.002], [0.07, 0.002], [0.1, 0.008], [0.118, 0.018], [0.114, 0.02], [0.098, 0.012], [0.06, 0.008], [0.001, 0.008]]);
const SMALL = lathe([[0.001, 0], [0.025, 0], [0.04, 0.02], [0.044, 0.035], [0.04, 0.035], [0.036, 0.02], [0.02, 0.006], [0.001, 0.006]], 20);

function plate(F, k, x, y, z, s = 1, mat) {
  F.geo(PLATE.clone().scale(s, 1, s), mat || k.white, x, y, z);
}

function bowlStack(F, k, x, y, z, n, s = 1) {
  for (let i = 0; i < n; i++) {
    const yy = y + i * 0.046 * s;
    F.geo(BOWL.clone().scale(s, s, s), k.white, x, yy, z);
    F.geo(new THREE.TorusGeometry(0.0975 * s, 0.0035 * s, 6, 30).rotateX(PI / 2), k.red, x, yy + 0.083 * s, z);
  }
}

function gyoza(F, k, x, y, z) {
  plate(F, k, x, y, z, 1.05);
  const half = new THREE.SphereGeometry(1, 14, 8, 0, PI * 2, 0, PI / 2).scale(0.03, 0.016, 0.02);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2, r = 0.066;
    const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r * 0.9;
    F.geo(half, k.skin, gx, y + 0.014, gz, 0, -a + PI / 2, 0);
    F.geo(new THREE.CircleGeometry(1, 14).rotateX(-PI / 2).scale(0.03, 1, 0.02), k.char, gx, y + 0.0135, gz, 0, -a + PI / 2, 0);
  }
  F.geo(SMALL.clone().scale(0.7, 0.7, 0.7), k.white, x, y + 0.008, z);
  F.cyl(k.soy, 0.022, 0.022, 0.003, x, y + 0.03, z, 0, 0, 0, 14);
}

function friedRice(F, k, x, y, z) {
  plate(F, k, x, y, z, 1.05);
  F.geo(new THREE.SphereGeometry(0.075, 20, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.62, 1), k.rice, x, y + 0.012, z);
  for (let i = 0; i < 26; i++) {
    const a = between(0, PI * 2), r = Math.sqrt(dice()) * 0.065;
    const m = [k.egg, k.onion, k.ham][i % 3];
    const h = 0.046 * (1 - (r / 0.075) ** 2) + 0.02;
    F.box(m, 0.011, 0.005, 0.011, x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, between(-0.5, 0.5), between(0, 3), between(-0.5, 0.5));
  }
  F.cyl(k.M.steel, 0.004, 0.004, 0.12, x + 0.06, y + 0.06, z + 0.06, 0.3, 0.8, PI / 2 - 0.5, 6);
}

function tonkatsu(F, k, x, y, z) {
  plate(F, k, x, y, z, 1.1);
  for (let i = 0; i < 5; i++) {
    F.rbox(k.katsu, 0.034, 0.018, 0.075, 0.006, x - 0.045 + i * 0.026, y + 0.026, z + 0.02, 0.35, 0, between(-0.05, 0.05));
    F.box(k.foam, 0.028, 0.002, 0.012, x - 0.045 + i * 0.026, y + 0.0365, z + 0.032, 0.35);
  }
  for (let i = 0; i < 12; i++) F.geo(new THREE.SphereGeometry(0.014, 8, 6).scale(1, 0.6, 1), k.cabbage, x - 0.03 + between(-0.04, 0.05), y + 0.02 + between(0, 0.02), z - 0.065 + between(-0.02, 0.02));
  F.geo(new THREE.SphereGeometry(0.02, 12, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.7, 1.5), k.lemon, x + 0.075, y + 0.012, z - 0.05, 0, 0.5, 0);
}

function beerMug(F, k, x, y, z, big = true) {
  const h = big ? 0.15 : 0.11, r = big ? 0.043 : 0.034;
  F.cyl(k.glassT, r, r * 0.92, h, x, y + h / 2, z, 0, 0, 0, 20);
  F.cyl(k.amber, r * 0.9, r * 0.84, h * 0.76, x, y + h * 0.4, z, 0, 0, 0, 20);
  F.cyl(k.foam, r * 0.92, r * 0.92, h * 0.17, x, y + h * 0.89, z, 0, 0, 0, 20);
  if (big) F.geo(new THREE.TorusGeometry(0.03, 0.006, 8, 16, PI), k.glassT, x + r + 0.004, y + h * 0.5, z, 0, 0, -PI / 2);
}

function edamame(F, k, x, y, z) {
  F.geo(SMALL.clone().scale(1.6, 1.4, 1.6), k.indigo, x, y, z);
  for (let i = 0; i < 14; i++) {
    const a = between(0, PI * 2), r = Math.sqrt(dice()) * 0.04;
    F.geo(new THREE.SphereGeometry(0.011, 8, 6).scale(1.5, 0.75, 0.9), k.pod, x + Math.cos(a) * r, y + 0.03 + between(0, 0.014), z + Math.sin(a) * r, between(-0.5, 0.5), between(0, 3), 0);
  }
}

function skewerPlate(F, k, x, y, z) {
  const M = k.M;
  F.rbox(M.hinokiDry, 0.2, 0.008, 0.11, 0.003, x, y + 0.004, z);
  for (let i = 0; i < 4; i++) {
    const zz = z - 0.04 + i * 0.027;
    F.cyl(M.hinokiDry, 0.0018, 0.0018, 0.17, x, y + 0.012, zz, 0, 0, PI / 2, 5);
    for (let j = 0; j < 4; j++) F.geo(new THREE.SphereGeometry(0.0125, 8, 6).scale(1.1, 0.8, 0.9), k.meat, x - 0.045 + j * 0.03, y + 0.014, zz);
  }
}

// ---- the lucky cat ------------------------------------------------------------------------------

function manekiNeko(W, F, x, y, z, s = 1) {
  const k = kit(W);
  const g = new THREE.Group();
  const add = (geo, mat, px, py, pz, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    parent.add(m);
    return m;
  };
  add(new THREE.CylinderGeometry(0.058, 0.062, 0.016, 20), k.red, 0, 0.008, 0);
  add(new THREE.SphereGeometry(0.056, 20, 14).scale(1, 1.15, 0.85), k.lucky, 0, 0.07, 0);
  add(new THREE.SphereGeometry(0.05, 20, 14).scale(1.2, 0.95, 0.95), k.lucky, 0, 0.165, 0.004);
  for (const sx of [-1, 1]) {
    const ear = add(new THREE.ConeGeometry(0.018, 0.042, 10), k.lucky, sx * 0.037, 0.212, 0);
    ear.rotation.z = -sx * 0.25;
    const inner = add(new THREE.ConeGeometry(0.01, 0.028, 8), k.pink, sx * 0.037, 0.21, 0.008);
    inner.rotation.z = -sx * 0.25;
    add(new THREE.SphereGeometry(0.0062, 8, 6), k.black, sx * 0.02, 0.176, 0.046);
    for (const wy of [-0.004, 0.006]) {
      const wh = add(new THREE.CylinderGeometry(0.0007, 0.0007, 0.045, 4), k.black, sx * 0.052, 0.158 + wy, 0.04);
      wh.rotation.z = PI / 2 + sx * wy * 6;
    }
  }
  add(new THREE.SphereGeometry(0.006, 8, 6), k.pink, 0, 0.16, 0.05);
  const collar = add(new THREE.TorusGeometry(0.044, 0.006, 6, 24), k.red, 0, 0.12, 0.006);
  collar.rotation.x = PI / 2 - 0.2;
  add(new THREE.SphereGeometry(0.011, 10, 8), k.gold, 0, 0.108, 0.046);
  const koban = add(new THREE.CylinderGeometry(0.03, 0.03, 0.005, 20).scale(0.75, 1, 1.35), k.gold, -0.032, 0.07, 0.05);
  koban.rotation.set(PI / 2 - 0.2, 0, 0.1);
  // the raised paw, beckoning
  const pivot = new THREE.Group();
  pivot.position.set(0.045, 0.1, 0.018);
  g.add(pivot);
  add(new THREE.CylinderGeometry(0.014, 0.017, 0.075, 12), k.lucky, 0.006, 0.037, 0, pivot);
  add(new THREE.SphereGeometry(0.019, 12, 10), k.lucky, 0.006, 0.083, 0, pivot);
  W.animators.push((t) => {
    pivot.rotation.z = -0.15 + Math.sin(t * 2.6) * 0.32;
  });
  g.scale.setScalar(s);
  F.object(W.scene, g, x, y, z);
}

// ---- the display case --------------------------------------------------------------------------------

function sampleCase(W, F, x, z, kind) {
  const k = kit(W);
  const M = W.M;
  const w = 0.78, d = 0.46;
  const c = F.child(x, 0, z);
  c.box(M.paintDark, w, 0.5, d, 0, 0.25, 0);
  c.box(M.alu, w + 0.02, 0.03, d + 0.02, 0, 0.515, 0);
  c.box(k.back, w - 0.04, 1.16, 0.015, 0, 1.1, -d / 2 + 0.012);
  for (const s of [-1, 1]) {
    c.box(M.alu, 0.025, 1.2, 0.025, s * (w / 2 - 0.0125), 1.12, d / 2 - 0.0125);
    c.box(M.alu, 0.025, 1.2, 0.025, s * (w / 2 - 0.0125), 1.12, -d / 2 + 0.0125);
    c.box(M.glass, 0.006, 1.16, d - 0.04, s * (w / 2 - 0.004), 1.1, 0);
  }
  c.box(M.paintDark, w, 0.14, d, 0, 1.79, 0);
  const sign = emissiveMat(C.board({ wm: 0.7, hm: 0.11, bg: '#a30f0a', rows: [['ご注文は券売機で', 0.78, '#fff2d0']], ppm: 600, wear: 0.3 }), 1.1);
  c.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.11), sign), 0, 1.79, d / 2 + 0.002);
  const shelves = [0.78, 1.14, 1.5];
  for (const y of shelves) {
    c.box(M.chrome, w - 0.06, 0.012, d - 0.06, 0, y - 0.006, 0);
    c.box(k.led, w - 0.12, 0.008, 0.016, 0, y + 0.2, d / 2 - 0.05);
  }
  const items = {
    ramen: [
      () => { ramen(c, -0.17, shelves[0], 0.0); ramen(c, 0.17, shelves[0], 0.0); tagAt(W, c, '¥850', -0.17, shelves[0] + 0.012, d / 2 - 0.06); tagAt(W, c, '¥1,200', 0.17, shelves[0] + 0.012, d / 2 - 0.06); },
      () => { gyoza(c, k, -0.2, shelves[1], 0.02); friedRice(c, k, 0.2, shelves[1], 0.02); tagAt(W, c, '¥450', -0.2, shelves[1] + 0.012, d / 2 - 0.06); tagAt(W, c, '¥700', 0.2, shelves[1] + 0.012, d / 2 - 0.06); },
      () => { beerMug(c, k, -0.26, shelves[2], 0.0); beerMug(c, k, -0.14, shelves[2], 0.04, false); edamame(c, k, 0.1, shelves[2], 0.02); tonkatsu(c, k, 0.27, shelves[2] - 0.0, 0.03); tagAt(W, c, '¥600', -0.2, shelves[2] + 0.012, d / 2 - 0.06); },
    ],
  }[kind];
  items.forEach((fn) => fn());
  c.box(M.glass, w - 0.04, 1.16, 0.008, 0, 1.1, d / 2 - 0.02);
  W.lights.add({ pos: F.world(x, 1.3, z + 0.5), color: 0xffe0b0, intensity: 1.5, range: 3.2, radius: 0.3, normal: F.dir(0, 0, 1), directional: 0.7 });
}

// ---- inside a ramen shop -------------------------------------------------------------------------------

function condiments(F, k, x, y, z, withJug) {
  const M = k.M;
  F.cyl(M.chrome, 0.044, 0.04, 0.1, x - 0.17, y + 0.05, z, 0, 0, 0, 18);
  for (let i = 0; i < 14; i++) {
    const a = between(0, PI * 2), r = Math.sqrt(dice()) * 0.03;
    F.cyl(M.hinokiDry, 0.0028, 0.0028, 0.2, x - 0.17 + Math.cos(a) * r, y + 0.16, z + Math.sin(a) * r, between(-0.1, 0.1), 0, between(-0.1, 0.1), 5);
  }
  F.cyl(k.soy, 0.025, 0.025, 0.1, x - 0.09, y + 0.05, z, 0, 0, 0, 16);
  F.cyl(M.plasticRed, 0.017, 0.017, 0.03, x - 0.09, y + 0.115, z, 0, 0, 0, 12);
  F.cyl(k.amber, 0.025, 0.025, 0.1, x - 0.03, y + 0.05, z, 0, 0, 0, 16);
  F.cyl(M.plasticGreen, 0.017, 0.017, 0.03, x - 0.03, y + 0.115, z, 0, 0, 0, 12);
  F.cyl(k.red, 0.032, 0.032, 0.07, x + 0.05, y + 0.035, z, 0, 0, 0, 18);
  F.cyl(M.chrome, 0.034, 0.034, 0.012, x + 0.05, y + 0.076, z, 0, 0, 0, 18);
  F.cyl(k.glassT, 0.022, 0.022, 0.085, x + 0.12, y + 0.043, z, 0, 0, 0, 14);
  F.cyl(M.chrome, 0.023, 0.023, 0.014, x + 0.12, y + 0.092, z, 0, 0, 0, 14);
  F.rbox(M.chrome, 0.07, 0.1, 0.06, 0.008, x + 0.2, y + 0.05, z);
  if (withJug) {
    F.cyl(k.glassT, 0.06, 0.055, 0.2, x + 0.04, y + 0.1, z - 0.1, 0, 0, 0, 22);
    F.cyl(k.glassT, 0.052, 0.05, 0.15, x + 0.04, y + 0.075, z - 0.1, 0, 0, 0, 22);
    for (const dx of [-0.1, 0.0]) F.cyl(M.steel, 0.03, 0.026, 0.07, x - 0.2 + dx * 0.5, y + 0.035, z - 0.1, 0, 0, 0, 16);
  }
}

function ramenKitchen(W, F, width) {
  const k = kit(W);
  const M = W.M;
  const hw = width / 2;
  const top = 0.9;
  const z = -2.45;
  // stacks of bowls on the steel counter, and more on the high shelf
  for (const [x, n] of [[-hw + 0.8, 7], [-hw + 1.3, 5], [1.22, 6]]) bowlStack(F, k, x, top, z + 0.05, n);
  for (const [x, n] of [[-width * 0.365, 5], [width * 0.345, 4]]) bowlStack(F, k, x, 1.545, -2.84, n, 0.8);
  // a noodle boiler with its wire baskets, steaming
  const bx = hw - 2.0;
  F.rbox(M.steel, 0.86, 0.2, 0.52, 0.01, bx, top + 0.1, z);
  F.box(M.steel, 0.86, 0.22, 0.02, bx, top + 0.32, z - 0.27);
  for (let i = 0; i < 3; i++) {
    const cx = bx - 0.27 + i * 0.27;
    F.box(k.soy, 0.2, 0.004, 0.4, cx, top + 0.202, z);
    F.cyl(M.chrome, 0.075, 0.07, 0.15, cx, top + 0.24, z + 0.02, 0, 0, 0, 20, true);
    P.rod(F, M.steel, [cx + 0.07, top + 0.3, z + 0.02], [cx + 0.15, top + 0.31, z + 0.28], 0.006);
    W.steam.push({ pos: F.world(cx, top + 0.35, z), rate: 0.9, size: 0.3, rise: 0.5, tint: 0xfff0dc });
  }
  // rice cooker, and a griddle of gyoza with its lid propped
  const rx = hw - 1.25;
  F.rbox(M.plasticWhite, 0.34, 0.3, 0.32, 0.03, rx, top + 0.15, z);
  F.rbox(M.chrome, 0.3, 0.05, 0.28, 0.02, rx, top + 0.33, z);
  F.box(M.plasticRed, 0.03, 0.03, 0.01, rx + 0.1, top + 0.18, z + 0.165);
  F.box(M.glowGreen, 0.02, 0.012, 0.004, rx - 0.08, top + 0.18, z + 0.167);
  W.steam.push({ pos: F.world(rx, top + 0.4, z), rate: 0.6, size: 0.24, rise: 0.4, tint: 0xfff4e6 });
  const gx = hw - 0.5;
  F.box(M.steel, 0.46, 0.05, 0.42, gx, top + 0.025, z);
  F.box(M.iron, 0.42, 0.012, 0.38, gx, top + 0.056, z);
  for (let i = 0; i < 8; i++) F.geo(new THREE.SphereGeometry(1, 10, 6, 0, PI * 2, 0, PI / 2).scale(0.026, 0.012, 0.018), k.skin, gx - 0.15 + (i % 4) * 0.1, top + 0.06, z - 0.08 + Math.floor(i / 4) * 0.12);
  F.geo(new THREE.SphereGeometry(0.2, 18, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.18, 1), M.chrome, gx + 0.02, top + 0.2, z - 0.28, 0.45);
  W.steam.push({ pos: F.world(gx, top + 0.15, z), rate: 0.7, size: 0.26, rise: 0.45, tint: 0xfff0dc });
  // ladles, strainers and a towel on the side wall rail
  for (const s of [-1, 1]) {
    const wx = s * (hw - 0.16);
    P.rod(F, M.steel, [wx, 1.75, -2.6], [wx, 1.75, -1.7], 0.008);
    for (let i = 0; i < 5; i++) {
      const zz = -2.5 + i * 0.18;
      P.rod(F, M.steel, [wx, 1.75, zz], [wx, 1.45 - (i % 2) * 0.1, zz], 0.004);
      F.geo(new THREE.SphereGeometry(0.042, 12, 8, 0, PI * 2, PI / 2, PI / 2), M.steel, wx, 1.41 - (i % 2) * 0.1, zz);
    }
    F.box(k.cloth, 0.02, 0.45, 0.26, wx, 1.5, -1.95);
  }
  // pendant lamps in a line over the counter
  const n = Math.round(width / 1.4);
  for (let i = 0; i < n; i++) {
    const x = -hw + 0.7 + (i * (width - 1.4)) / (n - 1);
    P.rod(F, M.rubber, [x, 3.25, -0.62], [x, 2.55, -0.62], 0.004);
    F.cyl(M.paintDark, 0.02, 0.15, 0.12, x, 2.49, -0.62, 0, 0, 0, 24);
    F.sphere(k.bulb, 0.05, x, 2.42, -0.62, 14, 10);
  }
  // sets of condiments between the bowls
  const left = -hw + 0.9;
  for (let x = left + 0.36, i = 0; x < hw - 0.95; x += 0.72, i++) condiments(F, k, x, 1.07, -1.0, i % 2 === 0);
  // a shrine shelf with the lucky cat
  F.rbox(M.cedar, 0.5, 0.03, 0.2, 0.008, hw - 0.8, 2.22, -2.84);
  F.box(M.cedar, 0.02, 0.12, 0.18, hw - 1.04, 2.15, -2.84);
  F.box(M.cedar, 0.02, 0.12, 0.18, hw - 0.56, 2.15, -2.84);
  manekiNeko(W, F, hw - 0.9, 2.235, -2.84, 1.25);
  F.cyl(M.ceramic, 0.03, 0.026, 0.05, hw - 0.62, 2.26, -2.84, 0, 0, 0, 14);
  F.cyl(M.paintRed, 0.014, 0.014, 0.012, hw - 0.62, 2.29, -2.84, 0, 0, 0, 10);
  // a calendar and a clock
  F.box(M.paintWhite, 0.3, 0.42, 0.012, -hw + 0.45, 2.1, -2.925);
  F.box(M.paintRed, 0.3, 0.1, 0.014, -hw + 0.45, 2.26, -2.92);
  menuStrips(W, F, width);
  extraKitchen(W, F, width);
}


// ---- ramen shop: the rest of the room -------------------------------------------------------

/** Someone on a stool at the counter, back to the street. */
function sitter(F, x, opts, lean) {
  const rig = makePerson(opts);
  seat(rig, lean);
  bakePerson(F.child(x, 0, -0.42, PI), rig);
}

/** Paper menu strips on a rail hung from the ceiling, over the pass between counter and kitchen. */
function menuStrips(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  const z = -1.32;
  P.rod(F, M.cedar, [-hw + 0.5, 2.2, z], [hw - 0.5, 2.2, z], 0.016);
  for (const s of [-1, 1]) P.rod(F, M.rubber, [s * (hw - 0.7), 2.2, z], [s * (hw - 0.7), 3.25, z], 0.005);
  const words = ['味玉', '特製', '醤油', '味噌', '塩', '豚骨', '餃子', '替玉', '麦酒', '焼豚', '白飯', '海苔', '唐揚', '煮卵'];
  const n = Math.floor((width - 2.2) / 0.5) + 1;
  for (let i = 0; i < n; i++) {
    const x = -((n - 1) * 0.5) / 2 + i * 0.5;
    const word = [...words[i % words.length]];
    const tex = C.board({ wm: 0.15, hm: 0.4, bg: '#f4e5b8', rows: word.map((ch) => [ch, 1, i % 3 === 0 ? '#a01010' : '#2a0c06']), ppm: 520, wear: 0.4, font: C.MINCHO });
    const mat = emissiveMat(tex, 0.8);
    F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.4), mat), x, 1.98, z + 0.004);
    F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.4), mat), x, 1.98, z - 0.004, 0, PI, 0);
    F.box(M.cedar, 0.17, 0.014, 0.014, x, 2.185, z);
  }
}

function wallTV(W, F, x, y, z) {
  const M = W.M;
  const tex = C.board({ wm: 0.9, hm: 0.5, bg: '#0f2a52', rows: [['深夜ニュース', 1.3, '#ffffff'], ['東京　小雨　12℃', 0.8, '#9fe8ff']], ppm: 380, wear: 0.05, border: '#d8261a' });
  F.rbox(M.plasticBlack, 0.98, 0.58, 0.05, 0.02, x, y, z);
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), emissiveMat(tex, 1.5)), x, y, z + 0.027);
  F.box(M.steel, 0.12, 0.05, 0.03, x, y - 0.32, z);
  W.lights.add({ pos: F.world(x, y - 0.1, z + 0.8), color: 0x9fc0ff, intensity: 0.5, range: 2.2, radius: 0.3, normal: F.dir(0, 0, 1), directional: 0.5 });
}

function cartons(W, F, x, z) {
  const M = W.M;
  for (let i = 0; i < 3; i++) {
    const w = 0.42 - i * 0.015;
    F.box(M.cardboard, w, 0.28, 0.32, x + between(-0.02, 0.02), 0.14 + i * 0.28, z, 0, between(-0.15, 0.15), 0);
    F.box(M.paintWhite, 0.18, 0.08, 0.004, x, 0.17 + i * 0.28, z + 0.162);
    F.box(M.paintRed, 0.05, 0.05, 0.005, x + 0.07, 0.17 + i * 0.28, z + 0.164);
  }
}

function steelBin(W, F, x, z) {
  const M = W.M;
  F.cyl(M.steel, 0.17, 0.15, 0.55, x, 0.28, z, 0, 0, 0, 20);
  F.cyl(M.chrome, 0.175, 0.175, 0.02, x, 0.57, z, 0, 0, 0, 20);
  F.cyl(M.chrome, 0.03, 0.03, 0.012, x, 0.59, z, 0, 0, 0, 10);
}

/** A tray of toppings for the next bowls. */
function prepTray(W, F, x, y, z) {
  const k = kit(W);
  const M = W.M;
  F.rbox(M.steel, 0.62, 0.02, 0.4, 0.006, x, y + 0.01, z);
  // a board with a slab of chashu and the slices fanned off it
  F.box(M.hinoki, 0.34, 0.025, 0.2, x - 0.12, y + 0.0325, z - 0.04);
  F.cyl(k.chashuRim, 0.052, 0.052, 0.17, x - 0.2, y + 0.085, z - 0.06, 0, 0, PI / 2, 16);
  for (let i = 0; i < 7; i++) {
    F.cyl(k.chashuRim, 0.04, 0.04, 0.009, x - 0.07 + i * 0.016, y + 0.06 + i * 0.002, z + 0.0, PI / 2 - 0.25, 0, 0, 16);
    F.cyl(k.chashu, 0.034, 0.034, 0.011, x - 0.07 + i * 0.016, y + 0.06 + i * 0.002, z + 0.0, PI / 2 - 0.25, 0, 0, 16);
  }
  F.rbox(M.chrome, 0.2, 0.004, 0.034, 0.001, x - 0.2, y + 0.052, z + 0.07, 0, 0.2, 0);
  // a bowl of chopped negi, a bowl of halved eggs, a jar of menma
  F.geo(BOWL.clone().scale(0.85, 0.85, 0.85), k.white, x + 0.12, y + 0.02, z - 0.08);
  for (let i = 0; i < 40; i++) {
    const a = between(0, PI * 2), r = Math.sqrt(dice()) * 0.065;
    F.box(k.negi, 0.014, 0.004, 0.006, x + 0.12 + Math.cos(a) * r, y + 0.058 + (1 - r / 0.07) * 0.02, z - 0.08 + Math.sin(a) * r, 0, between(0, 3), 0);
  }
  F.geo(BOWL.clone().scale(0.85, 0.85, 0.85), k.white, x + 0.12, y + 0.02, z + 0.11);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.4, r = 0.034;
    F.geo(new THREE.SphereGeometry(1, 12, 8).scale(0.022, 0.016, 0.017), k.foam, x + 0.12 + Math.cos(a) * r, y + 0.058, z + 0.11 + Math.sin(a) * r, 0, a, 0);
    F.sphere(k.egg, 0.009, x + 0.12 + Math.cos(a) * r, y + 0.066, z + 0.11 + Math.sin(a) * r, 8, 6);
  }
  F.cyl(k.glassT, 0.05, 0.05, 0.13, x + 0.25, y + 0.085, z + 0.06, 0, 0, 0, 18);
  F.cyl(k.menma, 0.043, 0.043, 0.09, x + 0.25, y + 0.065, z + 0.06, 0, 0, 0, 14);
  F.cyl(k.red, 0.052, 0.052, 0.014, x + 0.25, y + 0.157, z + 0.06, 0, 0, 0, 18);
}

/** What stands on the street in front of a ramen shop: a queue bench, a waiting list, umbrellas. */
function queueArea(W, F, width) {
  const k = kit(W);
  const M = W.M;
  const hw = width / 2;
  const bx = -hw + 2.2, z = 0.66;
  F.rbox(M.cedar, 1.3, 0.04, 0.34, 0.01, bx, 0.44, z);
  for (const s of [-1, 1]) {
    for (const dz of [-0.12, 0.12]) P.rod(F, M.steel, [bx + s * 0.55, 0.43, z + dz], [bx + s * 0.57, 0.02, z + dz * 1.3], 0.014);
    F.box(M.steel, 0.02, 0.02, 0.3, bx + s * 0.56, 0.2, z);
  }
  for (const dx of [-0.32, 0.32]) F.rbox(k.red, 0.5, 0.05, 0.32, 0.02, bx + dx, 0.485, z);
  // the waiting list: a clipboard on a wooden easel with a pen on a string
  const ex = bx + 1.05;
  const tex = C.board({ wm: 0.26, hm: 0.36, bg: '#f4f0e0', rows: [['順番待ち', 1, '#a01010'], ['お名前をどうぞ', 0.7, '#222'], ['田中 ２名', 0.7, '#222'], ['佐藤 １名', 0.7, '#222']], font: C.MARU, ppm: 420, wear: 0.4, border: '#a01010' });
  F.rbox(M.cedar, 0.3, 0.4, 0.02, 0.006, ex, 1.0, z);
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.36), std({ map: tex, roughness: 0.8 }, { wet: 0.1, grime: 0.15, ao: 0, detail: 'paper' })), ex, 1.0, z + 0.011);
  F.box(M.chrome, 0.08, 0.03, 0.02, ex, 1.21, z + 0.012);
  P.rod(F, M.cedar, [ex - 0.12, 0.8, z], [ex - 0.2, 0.0, z - 0.12], 0.014);
  P.rod(F, M.cedar, [ex + 0.12, 0.8, z], [ex + 0.2, 0.0, z - 0.12], 0.014);
  P.rod(F, M.cedar, [ex, 0.8, z], [ex, 0.0, z + 0.3], 0.014);
  // a steel bucket of umbrellas by the door post
  const ux = -hw + 1.05, uz = 0.42;
  F.cyl(M.steel, 0.12, 0.1, 0.42, ux, 0.21, uz, 0, 0, 0, 20);
  F.geo(new THREE.TorusGeometry(0.12, 0.008, 6, 24).rotateX(PI / 2), M.chrome, ux, 0.42, uz);
  for (const [dx, dz, tx, tz] of [[-0.03, 0.02, 0.12, 0.06], [0.04, -0.03, -0.1, 0.08], [0.0, 0.05, 0.02, -0.12]]) {
    F.cyl(k.indigo, 0.024, 0.014, 0.85, ux + dx, 0.85, uz + dz, tz, 0, -tx, 10);
  }
}

function extraKitchen(W, F, width) {
  const hw = width / 2;
  const M = W.M;
  prepTray(W, F, -2.05, 0.9, -2.45);
  if (width > 9) prepTray(W, F, -3.1, 0.9, -2.45);
  wallTV(W, F, -hw + 1.1, 2.5, -2.955);
  F.box(M.steel, 0.55, 0.65, 0.45, -0.3, 2.99, -2.45);
  cartons(W, F, -hw + 0.42, -1.55);
  steelBin(W, F, hw - 0.4, -1.6);
}

// ---- in front of the izakaya ------------------------------------------------------------------------------

function sakeBarrel(W, F, x, y, z, name) {
  const k = kit(W);
  const M = W.M;
  F.cyl(M.hinoki, 0.28, 0.255, 0.5, x, y + 0.25, z, 0, 0, 0, 28);
  F.cyl(M.hinokiDry, 0.272, 0.272, 0.02, x, y + 0.505, z, 0, 0, 0, 28);
  for (const dy of [0.06, 0.16, 0.34, 0.44]) F.geo(new THREE.TorusGeometry(0.283 - (0.5 - dy) * 0.04, 0.0065, 6, 36), k.bamboo, x, y + dy, z, PI / 2);
  F.geo(new THREE.TorusGeometry(0.26, 0.02, 8, 30), k.straw, x, y + 0.5, z, PI / 2);
  const label = std({ map: C.board({ wm: 0.2, hm: 0.32, bg: '#f4eede', rows: [[name, 1.5, '#a3120e'], ['純米酒', 0.8, '#222']], font: C.MINCHO, ppm: 520, wear: 0.4 }), roughness: 0.7 }, { wet: 0.1, grime: 0.3, ao: 0, detail: 'paper' });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), label), x, y + 0.26, z + 0.272);
  F.rbox(M.cedar, 0.1, 0.06, 0.05, 0.01, x - 0.12, y + 0.52, z, 0, 0.3, 0);
}

function barrelTable(W, F, x, z) {
  const k = kit(W);
  const M = W.M;
  F.cyl(M.hinoki, 0.33, 0.3, 1.0, x, 0.5, z, 0, 0, 0, 24);
  for (const dy of [0.12, 0.5, 0.88]) F.geo(new THREE.TorusGeometry(0.31, 0.01, 6, 40), M.steel, x, dy, z, PI / 2);
  F.cyl(M.cedar, 0.36, 0.36, 0.035, x, 1.015, z, 0, 0, 0, 32);
  beerMug(F, k, x - 0.14, 1.033, z + 0.08);
  beerMug(F, k, x + 0.13, 1.033, z - 0.1);
  skewerPlate(F, k, x + 0.0, 1.033, z + 0.12);
  edamame(F, k, x - 0.1, 1.033, z - 0.14);
  F.cyl(M.ceramic, 0.025, 0.025, 0.012, x + 0.2, 1.039, z + 0.1, 0, 0, 0, 14);
  F.cyl(M.chrome, 0.05, 0.045, 0.012, x - 0.26, 1.039, z - 0.02, 0, 0, 0, 16);
  F.cyl(M.bottleBrown, 0.032, 0.032, 0.2, x + 0.25, 1.133, z - 0.12, 0, 0, 0, 16);
  F.cyl(M.bottleBrown, 0.012, 0.016, 0.06, x + 0.25, 1.263, z - 0.12, 0, 0, 0, 12);
  F.cyl(M.paintRed, 0.034, 0.034, 0.05, x + 0.25, 1.12, z - 0.12, 0, 0, 0, 16);
  W.lights.add({ pos: F.world(x, 1.5, z), color: 0xffb870, intensity: 0.7, range: 2.2, radius: 0.15, fog: 0.3 });
}

function grillStand(W, F, x, z) {
  const k = kit(W);
  const M = W.M;
  const wall = -0.08; // the paper door frame behind it
  F.rbox(M.steel, 1.15, 0.76, 0.42, 0.012, x, 0.38, z);
  F.box(M.paintDark, 1.1, 0.5, 0.02, x, 0.38, z + 0.215);
  // the air vent glows where the coals show through
  for (let i = 0; i < 6; i++) F.box(k.ember, 0.12, 0.014, 0.01, x - 0.25, 0.2 + i * 0.045, z + 0.227);
  F.box(M.paintDark, 0.02, 0.3, 0.012, x - 0.25 + 0.07, 0.31, z + 0.228);
  F.box(M.paintDark, 0.02, 0.3, 0.012, x - 0.25 - 0.07, 0.31, z + 0.228);
  F.box(k.ember, 0.5, 0.012, 0.01, x + 0.2, 0.66, z + 0.226);
  F.box(M.chrome, 1.15, 0.03, 0.44, x, 0.775, z);
  yakitori(F, x, 0.79, z);
  // the hood is bolted to the wall: a back plate, a sloped face, two braces and a flue into the eave
  F.box(M.steel, 1.3, 0.55, 0.03, x, 1.95, wall);
  F.box(M.steel, 1.3, 0.04, 0.78, x, 1.72, wall + 0.38, 0.32);
  for (const s of [-1, 1]) {
    F.box(M.steel, 0.03, 0.4, 0.72, x + s * 0.64, 1.86, wall + 0.34, 0.32);
    P.rod(F, M.steel, [x + s * 0.55, 2.1, wall], [x + s * 0.55, 1.68, wall + 0.62], 0.01);
  }
  F.box(k.ember, 1.0, 0.012, 0.03, x, 1.63, wall + 0.6);
  F.cyl(M.steel, 0.11, 0.11, 1.0, x, 2.45, wall + 0.1, 0, 0, 0, 18);
  F.cyl(M.steel, 0.125, 0.125, 0.04, x, 2.0, wall + 0.1, 0, 0, 0, 18);
  // a paddle fan hung from the hood's lip, a charcoal bin and the tare pot
  P.rod(F, M.iron, [x + 0.5, 1.64, wall + 0.62], [x + 0.5, 1.42, wall + 0.62], 0.004);
  F.cyl(M.hinokiDry, 0.11, 0.11, 0.008, x + 0.5, 1.31, wall + 0.62, PI / 2, 0, 0, 18);
  P.rod(F, M.hinokiDry, [x + 0.5, 1.2, wall + 0.62], [x + 0.5, 1.02, wall + 0.62], 0.012);
  F.cyl(M.iron, 0.12, 0.1, 0.3, x - 0.85, 0.15, z + 0.05, 0, 0, 0, 20);
  F.geo(new THREE.TorusGeometry(0.12, 0.008, 6, 24), M.iron, x - 0.85, 0.3, z + 0.05, PI / 2);
  F.cyl(k.red, 0.08, 0.07, 0.18, x + 0.78, 0.86, z - 0.12, 0, 0, 0, 18);
  W.lights.add({ pos: F.world(x, 1.0, z + 0.25), color: 0xff6a22, intensity: 1.7, range: 3.2, radius: 0.2, fog: 0.7 });
  W.steam.push({ pos: F.world(x, 1.15, z), rate: 1.4, size: 0.5, rise: 0.8, tint: 0xa8a8b4 });
}

function odenCart(W, F, x, z) {
  const k = kit(W);
  const M = W.M;
  // a two-wheeled handcart: boxed body, a shelf of dishes, a rail for the lantern
  F.rbox(M.paintDark, 1.3, 0.78, 0.5, 0.02, x, 0.43, z);
  F.box(M.chrome, 1.3, 0.025, 0.52, x, 0.825, z);
  oden(F, x, 0.84, z);
  for (const s of [-1, 1]) {
    F.cyl(M.rubber, 0.16, 0.16, 0.05, x + s * 0.68, 0.16, z, 0, 0, PI / 2, 22);
    F.cyl(M.steel, 0.06, 0.06, 0.056, x + s * 0.68, 0.16, z, 0, 0, PI / 2, 14);
    P.rod(F, M.iron, [x + s * 0.55, 0.4, z + 0.2], [x + s * 0.5, 0.05, z + 0.46], 0.014);
  }
  for (const s of [-1, 1]) P.rod(F, M.steel, [x + s * 0.64, 0.84, z + 0.22], [x + s * 0.64, 1.78, z + 0.22], 0.014);
  F.box(M.steel, 1.34, 0.025, 0.025, x, 1.78, z + 0.22);
  P.chochin(W, F, x, 1.5, z + 0.22, { text: 'おでん', size: 0.7, light: true, intensity: 1.0 });
  // bowls, a ladle, bottles of mustard and soy on the shelf behind
  for (let i = 0; i < 4; i++) F.geo(BOWL.clone().scale(0.75, 0.75, 0.75), k.white, x - 0.45 + i * 0.1, 0.85, z + 0.22);
  F.cyl(M.chrome, 0.04, 0.04, 0.012, x + 0.45, 0.835, z + 0.2, 0, 0, 0, 14);
  F.cyl(M.paintRed, 0.022, 0.022, 0.1, x + 0.55, 0.88, z + 0.2, 0, 0, 0, 12);
  F.cyl(k.amber, 0.022, 0.022, 0.1, x + 0.6, 0.88, z + 0.2, 0, 0, 0, 12);
  W.steam.push({ pos: F.world(x, 1.0, z), rate: 1.2, size: 0.45, rise: 0.7, tint: 0xfff0dc });
  W.emitters.push({ type: 'sizzle', pos: F.world(x, 1.0, z) });
}

function nobori(W, F, x, z, text, bg, fg) {
  const k = kit(W);
  const M = W.M;
  P.rod(F, M.iron, [x, 0, z], [x, 2.75, z], 0.014);
  F.cyl(M.iron, 0.11, 0.13, 0.05, x, 0.025, z, 0, 0, 0, 18);
  P.rod(F, M.iron, [x, 2.65, z], [x + 0.5, 2.65, z], 0.01);
  const [c, g] = C.canvas(276, 1050);
  g.fillStyle = bg;
  g.fillRect(0, 0, 276, 1050);
  g.fillStyle = fg;
  g.fillRect(0, 0, 276, 26);
  g.fillRect(0, 1024, 276, 26);
  g.strokeStyle = fg;
  g.lineWidth = 5;
  g.strokeRect(20, 50, 236, 950);
  C.vText(g, text, 138, 90, 960, 200, C.MINCHO, 900, false);
  C.weather(g, 276, 1050, 0.5);
  const tex = C.toTexture(c);
  const geo = new THREE.PlaneGeometry(0.46, 1.75, 2, 14);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) + 0.9) * 3.4) * 0.03 * (0.4 + (0.875 - p.getY(i)) / 1.75));
  geo.computeVertexNormals();
  const mat = std({ map: tex, emissiveMap: tex, emissive: 0xffe0b8, emissiveIntensity: 0.32, roughness: 0.85, side: THREE.DoubleSide }, { wet: 0.2, grime: 0.15, ao: 0, wrap: 0.5, detail: 'cloth' });
  const flag = new THREE.Mesh(geo, mat);
  const group = new THREE.Group();
  group.add(flag);
  flag.position.y = -0.875;
  F.object(W.scene, group, x + 0.27, 2.64, z);
  const base = group.quaternion.clone();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const phase = between(0, 10);
  W.animators.push((t) => {
    e.set(0, noise1(t * 0.35 + phase) * 0.12, noise1(t * 0.5 + phase + 3) * 0.04);
    group.quaternion.copy(base).multiply(q.setFromEuler(e));
  });
  void k;
}

function chalkboard(W, F, x, z, ry, rows) {
  const M = W.M;
  const f = F.child(x, 0, z, ry);
  const tex = C.board({ wm: 0.5, hm: 0.8, bg: '#16221c', rows, font: C.MARU, ppm: 420, wear: 0.9 });
  f.rbox(M.cedar, 0.56, 0.86, 0.035, 0.01, 0, 0.98, 0);
  f.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), std({ map: tex, roughness: 0.9 }, { wet: 0.2, grime: 0.2, ao: 0, detail: 'paper' })), 0, 0.98, 0.019);
  P.rod(f, M.cedar, [-0.24, 0.55, -0.02], [-0.3, 0, -0.34], 0.014);
  P.rod(f, M.cedar, [0.24, 0.55, -0.02], [0.3, 0, -0.34], 0.014);
  P.rod(f, M.cedar, [0, 0.55, -0.02], [0, 0, 0.3], 0.014);
}

function izakayaFront(W, F, width, { grill }) {
  const k = kit(W);
  const hw = width / 2;
  // a short noren across the doorway
  const cloth = C.noren({ bg: '#1b2c5e', fg: '#f4ead0', main: 'やきとり', panels: 3, w: 768, h: 300 });
  P.rod(F, W.M.cedar, [-0.9, 2.2, 0.17], [0.5, 2.2, 0.17], 0.015);
  norenCloth(W, F, { x: -0.2, y: 1.9, z: 0.17, w: 1.3, h: 0.56, texture: cloth, panels: 3, amp: 0.05 });
  // a door pull and the plate beside it
  F.rbox(W.M.cedar, 0.03, 0.3, 0.04, 0.01, 1.28, 1.05, -0.12);
  F.rbox(W.M.gold, 0.012, 0.12, 0.008, 0.004, 1.28, 1.05, -0.095);
  // barrels, a standing table with its drinks, nobori flags, a chalkboard, the grill or the oden cart
  const bx = grill ? 1.15 : 0.95;
  sakeBarrel(W, F, bx, 0, 0.5, '雪椿');
  sakeBarrel(W, F, bx, 0.51, 0.5, '龍泉');
  barrelTable(W, F, -2.55, 0.85);
  nobori(W, F, -1.95, 0.8, '生ビール', '#f4f0e6', '#b3121b');
  nobori(W, F, hw - 0.75, 0.9, '焼酎', '#c0121b', '#fff4e0');
  chalkboard(W, F, -0.9, 1.05, 0.15, [['本日のおすすめ', 0.9, '#f2f0e0'], ['もも　¥180', 0.7, '#ffd86a'], ['ねぎま ¥200', 0.7, '#ffd86a'], ['つくね ¥220', 0.7, '#ffd86a'], ['ビール ¥490', 0.7, '#9fe8ff']]);
  if (grill) grillStand(W, F, 2.0, 0.4);
  else odenCart(W, F, 2.05, 0.6);
  void k;
}


// ---- the bars up the stairs --------------------------------------------------------------------------------

function bottleCrate(W, F, x, y, z, ry, bottles = true) {
  const k = kit(W);
  const M = W.M;
  const c = F.child(x, y, z, ry);
  c.box(M.plasticYellow, 0.4, 0.02, 0.3, 0, 0.01, 0);
  for (const sx of [-1, 1]) c.box(M.plasticYellow, 0.02, 0.3, 0.3, sx * 0.19, 0.15, 0);
  for (const sz of [-1, 1]) c.box(M.plasticYellow, 0.4, 0.3, 0.02, 0, 0.15, sz * 0.14);
  if (bottles) {
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 3; j++) {
        const bx = -0.16 + i * 0.08, bz = -0.08 + j * 0.08;
        c.cyl(M.bottleBrown, 0.026, 0.026, 0.2, bx, 0.14, bz, 0, 0, 0, 10);
        c.cyl(M.bottleBrown, 0.011, 0.024, 0.07, bx, 0.275, bz, 0, 0, 0, 10);
        c.cyl(M.paintRed, 0.013, 0.013, 0.008, bx, 0.315, bz, 0, 0, 0, 8);
      }
    }
  }
  void k;
}

function ashtrayStand(W, F, x, z) {
  const M = W.M;
  F.cyl(M.steel, 0.14, 0.15, 0.05, x, 0.025, z, 0, 0, 0, 22);
  F.cyl(M.steel, 0.1, 0.1, 0.8, x, 0.45, z, 0, 0, 0, 22);
  F.cyl(M.chrome, 0.1, 0.1, 0.012, x, 0.855, z, 0, 0, 0, 22);
  F.cyl(M.steel, 0.115, 0.1, 0.14, x, 0.93, z, 0, 0, 0, 22);
  F.cyl(M.soil, 0.1, 0.1, 0.01, x, 1.0, z, 0, 0, 0, 22);
  for (let i = 0; i < 6; i++) F.cyl(M.paintWhite, 0.004, 0.004, 0.03, x + between(-0.07, 0.07), 1.01, z + between(-0.07, 0.07), 0.2, between(0, 3), PI / 2 + between(-0.4, 0.4), 6);
  F.box(M.paintRed, 0.18, 0.11, 0.003, x, 0.55, z + 0.101);
  W.lights.add({ pos: F.world(x, 1.05, z), color: 0xff5a14, intensity: 0.12, range: 0.9, radius: 0.03 });
}

function menuCase(W, F, x, y, rows) {
  const M = W.M;
  F.box(M.paintDark, 0.62, 0.92, 0.07, x, y, 0.0);
  F.box(M.alu, 0.66, 0.025, 0.09, x, y + 0.475, 0.0);
  F.box(M.alu, 0.66, 0.025, 0.09, x, y - 0.475, 0.0);
  const tex = C.board({ wm: 0.56, hm: 0.84, bg: '#fff3d6', rows, ppm: 380, wear: 0.25, border: '#7a1010' });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.84), emissiveMat(tex, 1.1)), x, y, 0.04);
  F.box(M.glass, 0.56, 0.84, 0.004, x, y, 0.047);
  W.lights.add({ pos: F.world(x, y, 0.4), color: 0xffe2b0, intensity: 0.5, range: 2.0, radius: 0.2, normal: F.dir(0, 0, 1), directional: 0.7 });
}

function barFront(W, F, width, entranceX = 0.4) {
  const hw = width / 2;
  const left = -hw + 0.55;
  // a stack of beer crates and a few loose bottles by the wall
  bottleCrate(W, F, left, 0, 0.32, 0.1);
  bottleCrate(W, F, left, 0.32, 0.32, -0.05);
  bottleCrate(W, F, left, 0.64, 0.32, 0.08, false);
  bottleCrate(W, F, left + 0.45, 0, 0.3, -0.12);
  for (let i = 0; i < 4; i++) F.cyl(W.M.bottleBrown, 0.03, 0.03, 0.22, left + 0.9 + i * 0.07, 0.11, 0.18 + i * 0.03, 0, 0, 0, 10);
  // lit menu of the bar's snacks on the brick, and a pair of standing ashtrays
  menuCase(W, F, entranceX + 1.65, 1.5, [['おつまみ', 0.9, '#7a0e08'], ['枝豆　　¥400', 0.62, '#222'], ['唐揚げ　¥600', 0.62, '#222'], ['冷奴　　¥350', 0.62, '#222'], ['お通し　¥500', 0.62, '#222']]);
  ashtrayStand(W, F, entranceX + 1.2, 0.34);
  // a hand-lettered chalkboard A-frame by the kerb
  chalkboard(W, F, Math.min(hw - 0.5, entranceX + 2.5), 0.62, 0.25, [['本日のカクテル', 0.9, '#f2f0e0'], ['ハイボール ¥500', 0.7, '#ffd86a'], ['レモンサワー ¥550', 0.7, '#ffd86a'], ['ウーロン ¥400', 0.7, '#9fe8ff']]);
  // a short run of paper lanterns strung over the stair
  for (let i = 0; i < 4; i++) P.chochin(W, F, entranceX - 0.45 + i * 0.3, 2.7 - (i % 2) * 0.05, 0.42, { text: '酒', size: 0.55, light: i % 2 === 0, intensity: 0.8 });
}

export function buildEateries(W) {
  buildOmakase(W);
  // both ramen shops: the kitchen behind the counter and a case of sample food at the door
  const lr = facadeFrame(W, -1, -8.7);
  ramenKitchen(W, lr, 7.8);
  sampleCase(W, lr, 2.4, 0.38, 'ramen');
  queueArea(W, lr, 7.8);
  const rr = facadeFrame(W, 1, -56.5);
  ramenKitchen(W, rr, 10.2);
  sampleCase(W, rr, 3.4, 0.38, 'ramen');
  queueArea(W, rr, 10.2);
  // more people at the counters and a second cook in each kitchen
  const stool = (hw, i) => -hw + 0.9 + 0.72 * i;
  sitter(lr, stool(3.9, 4), { outfit: 'hoodie', top: 0x2a3a4a, hairStyle: 'short', hairColor: 1, skin: 1, seed: 81 }, 0.2);
  sitter(lr, stool(3.9, 8), { outfit: 'coat', top: 0x4a3a2a, hairStyle: 'crop', hairColor: 0, skin: 0, seed: 82 }, -0.4);
  sitter(rr, stool(5.1, 4), { outfit: 'suit', top: 0x1c2230, hairStyle: 'short', hairColor: 2, skin: 2, seed: 83 }, 0.3);
  sitter(rr, stool(5.1, 5), { female: true, outfit: 'hoodie', top: 0x7a3a4a, hairStyle: 'long', hairColor: 0, skin: 1, seed: 84 }, -0.5);
  sitter(rr, stool(5.1, 11), { outfit: 'coat', top: 0x2a3a2a, hairStyle: 'crop', hairColor: 3, skin: 3, seed: 85 }, 0.4);
  chef(W, lr, 2.35, -1.75, 6.1);
  chef(W, rr, 3.1, -1.75, 8.3);
  // the izakaya, right of the start and left of the middle
  izakayaFront(W, facadeFrame(W, 1, -4.2), 8.4, { grill: true });
  izakayaFront(W, facadeFrame(W, -1, -43.9), 7.8, { grill: false });
  // the two stair bars
  barFront(W, facadeFrame(W, -1, -15.7), 6.2);
  barFront(W, facadeFrame(W, 1, -30.5), 8.2);
}

// Food worth leaning in for: nigiri with separate grains of rice, bowls of
// ramen, skewers over live charcoal and a divided pot of oden.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { std } from '../core/materials.js';
import { canvas, toTexture } from '../core/canvas.js';
import { mulberry32 } from '../core/utils.js';

const rnd = mulberry32(9371); // its own dice, so the street's layout never shifts
const between = (a, b) => a + (b - a) * rnd();
const PI = Math.PI;
const V = THREE.Vector3;

const moist = (color, roughness, extra = {}) => std({ color, roughness, envMapIntensity: 0.9, ...extra }, { wet: 0, grime: 0, ao: 0, wrap: 0.55, detail: 'none' });

function painted(draw, roughness = 0.24) {
  const [c, g] = canvas(256, 128);
  draw(g);
  const map = toTexture(c);
  return moist(0xffffff, roughness, { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.08 });
}

/** Flesh with its grain: a base colour, fine speckle and the lines of fat. */
const flesh = (base, line, width, count, slant) => painted((g) => {
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(40,0,0,0.09)';
    g.fillRect(rnd() * 256, rnd() * 128, between(2, 10), between(1, 3));
  }
  g.strokeStyle = line;
  for (let i = 0; i < count; i++) {
    const x = (i / count) * 330 - 40 + between(-7, 7);
    g.lineWidth = width * between(0.5, 1.4);
    g.beginPath();
    g.moveTo(x, -5);
    g.quadraticCurveTo(x + slant * 0.9, 64, x + slant * between(0.7, 1.3), 133);
    g.stroke();
  }
});

let kit;
function getKit() {
  if (kit) return kit;
  const tamago = painted((g) => {
    g.fillStyle = '#eeb62c';
    g.fillRect(0, 0, 256, 128);
    for (let y = 6; y < 128; y += 13) {
      g.fillStyle = 'rgba(190,110,10,0.45)';
      g.fillRect(0, y + between(-2, 2), 256, between(1, 3));
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(150,80,0,0.35)';
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 128, between(3, 12), between(2, 6), 0, 0, 7);
      g.fill();
    }
  }, 0.4);
  const chashu = painted((g) => {
    g.fillStyle = '#a0603e';
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#e8c8a4';
    for (let i = 0; i < 6; i++) {
      g.lineWidth = between(3, 9);
      g.beginPath();
      g.ellipse(128 + between(-30, 30), 64 + between(-14, 14), 20 + i * 17, 10 + i * 9, between(-0.5, 0.5), between(0, 2), between(3.6, 6));
      g.stroke();
    }
    g.strokeStyle = '#4a1c0a';
    g.lineWidth = 12;
    g.beginPath();
    g.ellipse(128, 64, 126, 62, 0, 0, 7);
    g.stroke();
  }, 0.28);
  kit = {
    rice: moist(0xeceadd, 0.38, { emissive: 0x1c1b15 }),
    tuna: flesh('#93101a', 'rgba(238,128,120,0.55)', 3, 14, 40),
    salmon: flesh('#ee6a28', 'rgba(255,222,196,0.92)', 5, 11, 62),
    bream: flesh('#ecd9cf', 'rgba(208,70,72,0.5)', 4, 8, 20),
    ebi: flesh('#f6cfae', 'rgba(226,78,30,0.88)', 11, 8, 26),
    tamago,
    chashu,
    nori: moist(0x0c150d, 0.42),
    ikura: moist(0xff6410, 0.07, { emissive: 0x6a1a00, envMapIntensity: 1.6 }),
    wasabi: moist(0x93b53c, 0.7),
    gari: moist(0xf2aea6, 0.28, { side: THREE.DoubleSide, emissive: 0x2a0e0c }),
    soy: moist(0x170802, 0.04, { envMapIntensity: 1.8 }),
    dish: moist(0x1c2530, 0.16, { side: THREE.DoubleSide }),
    celadon: moist(0xb4cbbe, 0.14, { side: THREE.DoubleSide, envMapIntensity: 1.2 }),
    stick: moist(0x2a1208, 0.3),
    tip: moist(0xc9a36a, 0.55),
    lacquer: moist(0x8a100c, 0.14, { envMapIntensity: 1.3 }),
    glaze: moist(0xeee5cf, 0.17, { side: THREE.DoubleSide }),
    broth: moist(0xa4621a, 0.04, { emissive: 0x2c1702, envMapIntensity: 1.7 }),
    noodle: moist(0xeccb62, 0.3, { emissive: 0x30220a }),
    white: moist(0xf1ede0, 0.25, { emissive: 0x201d16 }),
    yolk: moist(0xf08a0a, 0.15, { emissive: 0x5a2600 }),
    negi: moist(0x5fa832, 0.4, { emissive: 0x0e2004 }),
    pale: moist(0xdcebb4, 0.4),
    menma: moist(0x8c5c26, 0.35),
    meat: moist(0x7a3410, 0.2, { emissive: 0x1e0a02 }),
    char: moist(0x26100a, 0.45),
    bamboo: moist(0xcbab6c, 0.65),
    coal: moist(0x14100e, 0.9),
    ember: std({ color: 0x2a0600, emissive: 0xff4d08, emissiveIntensity: 3.2, roughness: 0.8 }, { wet: 0, grime: 0, ao: 0, detail: 'none' }),
    steel: std({ color: 0xaeb2b6, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.1 }, { wet: 0, grime: 0.25, ao: 0, detail: 'gloss' }),
    daikon: moist(0xdcc890, 0.2, { emissive: 0x1e1605 }),
    konnyaku: moist(0x5c5852, 0.3),
    fishcake: moist(0xd9a862, 0.3, { emissive: 0x1c1004 }),
    stock: moist(0x8a5410, 0.03, { transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.8 }),
  };
  for (const m of Object.values(kit)) m.userData.noReflect = true;
  return kit;
}

// ---- shapes ------------------------------------------------------------------

function lumpy(geo, amount, freq = 190) {
  const p = geo.attributes.position;
  const phase = rnd() * 20;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amount * (Math.sin(x * freq + phase) * Math.sin(y * freq * 1.3 + phase * 2) + Math.sin(z * freq * 0.8 + phase));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A hand-pressed mound made of individual grains. */
let mound;
function riceGeometry() {
  if (mound) return mound;
  const core = new THREE.SphereGeometry(1, 20, 14);
  const p = core.attributes.position;
  const squared = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, squared(p.getX(i), 0.75) * 0.0132, squared(p.getY(i), 0.75) * 0.0092, squared(p.getZ(i), 0.75) * 0.026);
  core.computeVertexNormals();
  const parts = [core.toNonIndexed()];
  const grain = new THREE.SphereGeometry(1, 5, 3).scale(0.0021, 0.0018, 0.0037);
  for (let i = 0; i < 130; i++) {
    const a = rnd() * PI * 2, h = rnd() * 2 - 1, s = Math.sqrt(1 - h * h);
    const g = grain.clone();
    g.rotateY(rnd() * PI).rotateX(between(-0.5, 0.5));
    g.translate(squared(s * Math.cos(a), 0.75) * 0.0138, squared(h, 0.75) * 0.0098, squared(s * Math.sin(a), 0.75) * 0.027);
    parts.push(g.toNonIndexed());
  }
  mound = mergeGeometries(parts, false);
  return mound;
}

/** A slice of fish draped over the rice, thinning and drooping at both ends. */
function slice(length = 0.078, width = 0.036, thick = 0.0075, droop = 0.012) {
  const g = new THREE.BoxGeometry(width, thick, length, 10, 2, 22);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = x / (width / 2), v = z / (length / 2);
    const edge = 1 - 0.75 * Math.pow(Math.abs(u), 3);
    p.setXYZ(i, x * (1 - 0.35 * v ** 4), y * edge - droop * Math.pow(Math.abs(v), 2.4) - 0.0035 * u * u + Math.sin(v * 9 + u * 3) * 0.0004, z);
    uv.setXY(i, v * 0.5 + 0.5, u * 0.5 + 0.5);
  }
  g.computeVertexNormals();
  return g;
}

const KINDS = ['tuna', 'salmon', 'bream', 'ebi', 'tamago', 'ikura'];

export function nigiri(F, x, y, z, ry, which) {
  const k = getKit();
  const kind = KINDS[which % KINDS.length];
  const f = F.child(x, y, z, ry + between(-0.12, 0.12));
  f.geo(riceGeometry(), k.rice, 0, 0.0105, 0);
  if (kind === 'ikura') {
    // a battleship: nori wall round the rice, heaped with roe
    f.geo(new THREE.CylinderGeometry(1, 1, 0.026, 32, 1, true).scale(0.017, 1, 0.029), k.nori, 0, 0.0145, 0);
    const egg = new THREE.SphereGeometry(0.0036, 10, 8);
    for (let i = 0; i < 34; i++) {
      const a = rnd() * PI * 2, r = Math.sqrt(rnd());
      f.geo(egg, k.ikura, Math.cos(a) * r * 0.0125, 0.026 + (1 - r * r) * 0.006 + between(0, 0.002), Math.sin(a) * r * 0.023);
    }
    return;
  }
  if (kind === 'tamago') {
    f.rbox(k.tamago, 0.031, 0.017, 0.066, 0.003, 0, 0.029, 0);
    f.geo(new THREE.CylinderGeometry(1, 1, 0.012, 28, 1, true).rotateX(PI / 2).scale(0.0172, 0.0206, 1), k.nori, 0, 0.0195, 0);
    return;
  }
  f.geo(slice(), k[kind], 0, 0.0245, 0);
  if (kind === 'ebi') {
    for (const s of [-1, 1]) f.geo(slice(0.022, 0.012, 0.002, -0.004), k.ebi, s * 0.007, 0.016, 0.047, 0, s * 0.45, 0);
  }
}

/** The garnish at the end of the board, a soy dish and chopsticks on their rest. */
export function setting(F, x, y, z) {
  const k = getKit();
  F.geo(lumpy(new THREE.SphereGeometry(0.0115, 14, 10).scale(1, 0.72, 1), 0.06, 900), k.wasabi, x + 0.108, y + 0.005, z - 0.03);
  for (let i = 0; i < 9; i++) {
    const petal = new THREE.SphereGeometry(0.016, 12, 6, 0, PI * 1.5, 0.2, 1.1).scale(1, 0.28, between(0.6, 0.95));
    F.geo(petal, k.gari, x + 0.112 + between(-0.014, 0.014), y + 0.002 + i * 0.0011, z + 0.032 + between(-0.014, 0.014), between(-0.25, 0.25), rnd() * 6, between(-0.25, 0.25));
  }
  F.cyl(k.celadon, 0.037, 0.027, 0.016, x - 0.2, y - 0.032, z - 0.045, 0, 0, 0, 28, true);
  F.cyl(k.celadon, 0.027, 0.027, 0.003, x - 0.2, y - 0.039, z - 0.045, 0, 0, 0, 28);
  F.cyl(k.soy, 0.023, 0.023, 0.002, x - 0.2, y - 0.0355, z - 0.045, 0, 0, 0, 28);
  F.geo(new THREE.TorusGeometry(0.037, 0.0018, 6, 40).rotateX(PI / 2), k.celadon, x - 0.2, y - 0.024, z - 0.045);
  F.rbox(k.dish, 0.016, 0.01, 0.05, 0.004, x - 0.06, y - 0.035, z + 0.098);
  for (const dz of [-0.007, 0.007]) {
    F.cyl(k.stick, 0.0034, 0.0027, 0.15, x - 0.005, y - 0.028, z + 0.098 + dz, 0, 0, PI / 2, 10);
    F.cyl(k.tip, 0.0027, 0.0016, 0.07, x - 0.115, y - 0.028, z + 0.098 + dz, 0, 0, PI / 2, 10);
  }
}

/** A whole fillet resting in the chilled case. */
export function fillet(F, x, y, z, turn, which) {
  const k = getKit();
  const kind = ['tuna', 'salmon', 'tuna', 'bream', 'salmon'][which % 5];
  F.geo(slice(0.14, 0.082, 0.036, 0.006), k[kind], x, y, z, 0, turn, 0);
  // a leaf between neighbours
  F.box(k.negi, 0.003, 0.03, 0.12, x + 0.055, y - 0.004, z, 0, turn, 0.15);
}

// ---- ramen -------------------------------------------------------------------

const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 48);

export function ramen(F, x, y, z) {
  const k = getKit();
  const f = F.child(x, y, z, between(-0.6, 0.6));
  f.geo(lathe([[0.001, 0.0], [0.047, 0.0], [0.05, 0.009], [0.084, 0.03], [0.108, 0.063], [0.117, 0.09]]), k.lacquer);
  f.geo(lathe([[0.117, 0.09], [0.11, 0.088], [0.101, 0.066], [0.078, 0.038], [0.04, 0.024], [0.001, 0.022]].reverse()), k.glaze);
  f.geo(new THREE.TorusGeometry(0.1135, 0.0036, 8, 64).rotateX(PI / 2), k.glaze, 0, 0.0895, 0);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 2;
    f.box(k.glaze, 0.012, 0.0035, 0.002, Math.cos(a) * 0.1115, 0.076, Math.sin(a) * 0.1115, 0, -a + PI / 2, 0);
  }
  const level = 0.07;
  f.geo(new THREE.CircleGeometry(0.1025, 48).rotateX(-PI / 2), k.broth, 0, level, 0);
  // noodles looping just through the surface
  for (let i = 0; i < 24; i++) {
    const a = rnd() * PI * 2, r = between(0.012, 0.068), turn = between(1.2, 3.2);
    const pts = [];
    for (let j = 0; j <= 8; j++) {
      const t = a + (j / 8) * turn;
      const rr = r + Math.sin(j * 2.1 + i) * 0.007;
      pts.push(new V(Math.cos(t) * rr * 0.9 + 0.012, level + Math.sin(j * 1.7 + i * 2) * 0.0026 + between(-0.001, 0.0015), Math.sin(t) * rr * 0.9 + 0.008));
    }
    f.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0017, 4), k.noodle);
  }
  for (const [px, pz, tilt] of [[-0.046, -0.028, 0.16], [-0.058, 0.014, 0.24]]) {
    f.geo(lumpy(new THREE.CylinderGeometry(0.033, 0.033, 0.006, 32).scale(1, 1, 0.82), 0.012, 240), k.chashu, px, level + 0.008, pz, tilt, rnd() * 3, 0.1);
  }
  // half a marinated egg
  f.geo(new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, PI / 2, PI / 2).scale(0.022, 0.016, 0.029), k.white, 0.043, level + 0.012, -0.034, 0.1, 0.5, 0);
  f.geo(new THREE.CircleGeometry(1, 24).rotateX(-PI / 2).scale(0.022, 1, 0.029), k.white, 0.043, level + 0.012, -0.034, 0.1, 0.5, 0);
  f.geo(new THREE.SphereGeometry(0.0115, 20, 10).scale(1, 0.32, 1.15), k.yolk, 0.043, level + 0.0135, -0.034, 0.1, 0.5, 0);
  f.geo(new THREE.PlaneGeometry(0.062, 0.072, 4, 4), k.nori, 0.004, level + 0.028, -0.085, -0.35, 0, 0.04);
  f.geo(new THREE.PlaneGeometry(0.062, 0.072), k.nori, 0.004, level + 0.028, -0.0855, -0.35 + PI, 0, -0.04);
  const ring = new THREE.TorusGeometry(0.0042, 0.0016, 6, 14).rotateX(PI / 2);
  for (let i = 0; i < 26; i++) f.geo(ring, i % 3 ? k.negi : k.pale, 0.03 + between(-0.024, 0.024), level + between(0.003, 0.011), 0.036 + between(-0.022, 0.022), between(-0.6, 0.6), 0, between(-0.6, 0.6));
  for (let i = 0; i < 5; i++) f.rbox(k.menma, 0.011, 0.004, 0.05, 0.0015, -0.006 + i * 0.011, level + 0.005 + (i % 2) * 0.003, 0.062 - i * 0.004, 0, 0.9 + between(-0.2, 0.2), 0);
  // chopsticks laid across, and a china spoon leaning in
  for (const dz of [-0.007, 0.008]) f.cyl(k.tip, 0.0033, 0.0021, 0.25, 0.012, 0.096, 0.088 + dz, 0, 0.12 + dz, PI / 2, 10);
  f.geo(new THREE.SphereGeometry(0.022, 20, 10, 0, PI * 2, PI * 0.55, PI * 0.45).scale(0.8, 0.65, 1), k.glaze, 0.074, level + 0.012, 0.014, 0, -0.6, 0);
  f.rbox(k.glaze, 0.012, 0.006, 0.09, 0.003, 0.104, level + 0.036, -0.026, 0.55, -0.6, 0);
}

// ---- yakitori and oden -------------------------------------------------------

function skewer(F, x, y, z, ry) {
  const k = getKit();
  const f = F.child(x, y, z, ry);
  f.cyl(k.bamboo, 0.0022, 0.0022, 0.25, 0, 0, 0.012, PI / 2, 0, 0, 6);
  const leek = rnd() > 0.55;
  for (let i = 0; i < 4; i++) {
    const zz = -0.062 + i * 0.029;
    if (leek && i % 2) f.geo(new THREE.CylinderGeometry(0.0105, 0.0105, 0.019, 14).rotateZ(PI / 2), k.pale, 0, 0, zz, rnd(), 0, 0);
    else {
      f.geo(lumpy(new THREE.SphereGeometry(0.0145, 12, 9).scale(1.05, 0.78, 0.95), 0.1, 330), k.meat, 0, 0, zz, 0, rnd() * 3, between(-0.3, 0.3));
      if (rnd() > 0.45) f.geo(lumpy(new THREE.SphereGeometry(0.007, 8, 6).scale(1, 0.3, 1), 0.2, 500), k.char, between(-0.006, 0.006), 0.0105, zz + between(-0.006, 0.006));
    }
  }
}

/** A trough of charcoal with a row of skewers over it; `y` is the top of the grill box. */
export function yakitori(F, x, y, z) {
  const k = getKit();
  F.box(k.coal, 1.08, 0.012, 0.3, x, y + 0.004, z);
  const lump = lumpy(new THREE.SphereGeometry(0.022, 8, 6).scale(1.4, 0.7, 1), 0.22, 150);
  for (let i = 0; i < 95; i++) F.geo(lump, rnd() > 0.68 ? k.ember : k.coal, x + between(-0.5, 0.5), y + between(0.008, 0.018), z + between(-0.11, 0.11), 0, rnd() * 6, 0);
  for (const dz of [-0.145, 0.145]) F.box(k.steel, 1.12, 0.045, 0.016, x, y + 0.028, z + dz);
  for (const dx of [-0.552, 0.552]) F.box(k.steel, 0.016, 0.045, 0.3, x + dx, y + 0.028, z);
  for (const dz of [-0.06, 0.06]) F.cyl(k.steel, 0.0035, 0.0035, 1.09, x, y + 0.052, z + dz, 0, 0, PI / 2, 8);
  for (let i = 0; i < 17; i++) skewer(F, x - 0.48 + i * 0.06, y + 0.068, z + between(-0.012, 0.02), between(-0.07, 0.07));
  // a plate of finished ones and the sauce jar
  F.cyl(k.dish, 0.13, 0.11, 0.012, x - 0.82, y - 0.128, z + 0.4, 0, 0, 0, 32);
  for (let i = 0; i < 4; i++) skewer(F, x - 0.88 + i * 0.038, y - 0.106, z + 0.4, 0.3 + i * 0.05);
  F.cyl(k.dish, 0.055, 0.048, 0.13, x + 0.72, y - 0.07, z + 0.02, 0, 0, 0, 24);
  F.cyl(k.soy, 0.048, 0.048, 0.004, x + 0.72, y - 0.003, z + 0.02, 0, 0, 0, 24);
}

/** The square steel pot, divided into bays, each with its own thing simmering. */
export function oden(F, x, y, z) {
  const k = getKit();
  F.box(k.steel, 1.1, 0.012, 0.32, x, y + 0.006, z);
  for (const dz of [-0.16, 0.16]) F.box(k.steel, 1.12, 0.1, 0.012, x, y + 0.05, z + dz);
  for (let i = 0; i <= 5; i++) F.box(k.steel, 0.012, 0.095, 0.32, x - 0.55 + i * 0.22, y + 0.048, z);
  for (let bay = 0; bay < 5; bay++) {
    const cx = x - 0.44 + bay * 0.22;
    for (let i = 0; i < 9; i++) {
      const px = cx + ((i % 3) - 1) * 0.058 + between(-0.008, 0.008);
      const pz = z + (Math.floor(i / 3) - 1) * 0.09 + between(-0.01, 0.01);
      const py = y + 0.055 + between(-0.008, 0.012);
      if (bay === 0) F.cyl(k.daikon, 0.03, 0.03, 0.034, px, py, pz, between(-0.2, 0.2), 0, between(-0.2, 0.2), 24);
      else if (bay === 1) F.geo(new THREE.SphereGeometry(0.025, 18, 14).scale(1, 0.92, 1.22), k.fishcake, px, py, pz, 0, rnd() * 3, 0);
      else if (bay === 2) F.geo(new THREE.CylinderGeometry(0.038, 0.038, 0.016, 3), k.konnyaku, px, py + 0.004, pz, between(-0.3, 0.3), rnd() * 3, 0);
      else if (bay === 3) F.geo(new THREE.TorusGeometry(0.017, 0.01, 10, 24).scale(1, 1, 2.4), k.fishcake, px, py, pz, 0, between(-0.4, 0.4), 0);
      else F.rbox(i % 2 ? k.white : k.daikon, 0.048, 0.03, 0.062, 0.012, px, py, pz, 0, between(-0.3, 0.3), 0);
    }
  }
  F.box(k.stock, 1.09, 0.002, 0.31, x, y + 0.062, z);
}

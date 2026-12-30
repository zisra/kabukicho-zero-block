// The stranger things in the sky: a cherry tree the size of a block, a stack of
// colossal paper lanterns, a glass world held in three claws, a torii gate
// hung over the whole street. Plus the working clutter that every tower grows.
import * as THREE from 'three';
import { mulberry32, lerp } from '../core/utils.js';
import { shared } from '../core/materials.js';
import { ANIME_GLSL } from '../core/anime.js';
import { canvas, toTexture, MINCHO } from '../core/canvas.js';
import { CURTAIN, FINS } from './glass.js';
import {
  GLASS, STEEL, LAMP, v3, superPlan, grow, placeAt, loft, strut, tube, rim, edge, belt, beacon, spire,
} from './forms.js';

const rnd = mulberry32(41077); // its own dice
const between = (a, b) => a + (b - a) * rnd();
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

const steel = (S, geo, color = 0x8591a8) => S.add(geo, STEEL, { color });
const lamp = (S, geo, color, k = 3, style = 0, seed = 0) => S.add(geo, LAMP, { color, w: k, style, seed });
const ring = (r, thick, x, y, z, seg = 48) => new THREE.TorusGeometry(r, thick, 5, seg).rotateX(Math.PI / 2).translate(x, y, z);

// ---- the clutter that makes a tower look lived in ---------------------------------

/** Ledges, ribs, railed walkways, pipes, condenser banks and roof aerials. */
export function dress(S, t) {
  let top = null;
  for (const { o, floor } of t.bodies || []) {
    const H = o.y1 - o.y0;
    if (H < 5) continue;
    if (!top || o.y1 > top.y1) top = o;
    if (o.jitter) continue;
    const n = o.plan.length;

    // a real ledge every other floor, so the floors have depth
    for (let y = floor * 2; y < H - 1; y += floor * 2) belt(S, o, y / H, { out: 0.14, h: 0.13, color: 0x8d99ad });

    // slim ribs the whole height
    const skin = grow(o.plan, 0.2);
    for (let i = 0; i < n; i += Math.max(1, Math.round(n / 14))) {
      steel(S, tube(Array.from({ length: 15 }, (_, j) => placeAt(o, skin[i][0], skin[i][1], j / 14)), 0.065, 28, false, 4), 0x9aa6ba);
    }

    // window cleaners' walkways with handrails and lamps
    if (H > 18) {
      for (const k of [0.31, 0.69]) {
        belt(S, o, k, { out: 1.0, h: 0.16, color: 0x555f73 });
        const lip = grow(o.plan, 0.95).map(([x, z]) => placeAt(o, x, z, k).add(v3(0, 0.16, 0)));
        const high = lip.map((p) => p.clone().add(v3(0, 1.1, 0)));
        lip.forEach((p, i) => {
          steel(S, strut(p, high[i], 0.045, 0.045, 4), 0xaab4c6);
          steel(S, strut(high[i], high[(i + 1) % n], 0.05, 0.05, 4), 0xaab4c6);
          if (i % Math.max(1, Math.round(n / 8)) === 0) lamp(S, new THREE.SphereGeometry(0.14, 6, 5).translate(p.x, p.y + 0.18, p.z), 0xffd9a8, 6);
        });
      }
    }

    // banks of air conditioners bolted to the glass
    for (let c = 0; c < Math.min(10, H / 8); c++) {
      const i = Math.floor(rnd() * n);
      const [x, z] = grow([o.plan[i]], 0.45)[0];
      const p = placeAt(o, x, z, between(0.05, 0.93));
      const yaw = Math.atan2(p.x - o.x, p.z - o.z);
      const out = v3(Math.sin(yaw), 0, Math.cos(yaw));
      const side = v3(Math.cos(yaw), 0, -Math.sin(yaw));
      const count = 2 + Math.floor(rnd() * 3);
      for (let u = 0; u < count; u++) {
        const q = p.clone().addScaledVector(side, (u - (count - 1) / 2) * 1.02);
        steel(S, new THREE.BoxGeometry(0.88, 0.72, 0.48).rotateY(yaw).translate(q.x, q.y, q.z), 0xc4ccd8);
        const face = q.clone().addScaledVector(out, 0.26);
        steel(S, new THREE.TorusGeometry(0.25, 0.04, 5, 16).rotateY(yaw).translate(face.x, face.y, face.z), 0x1c222c);
        steel(S, new THREE.CircleGeometry(0.23, 14).rotateY(yaw).translate(face.x - out.x * 0.01, face.y, face.z - out.z * 0.01), 0x0a0d12);
      }
      steel(S, new THREE.BoxGeometry(count * 1.05, 0.08, 0.7).rotateY(yaw).translate(p.x, p.y - 0.42, p.z), 0x4a5466);
      lamp(S, new THREE.SphereGeometry(0.07, 5, 4).translate(p.x + out.x * 0.3, p.y + 0.5, p.z + out.z * 0.3), c % 2 ? 0x40ff80 : 0xff5030, 7);
    }

    // fat service pipes with clamps
    for (const at of [0.12, 0.58]) {
      const [x, z] = grow([o.plan[Math.floor(at * n)]], 0.42)[0];
      const pts = Array.from({ length: 15 }, (_, j) => placeAt(o, x, z, j / 14));
      steel(S, tube(pts, 0.19, 28, false, 6), 0x6a7486);
      steel(S, tube(pts.map((p) => p.clone().add(v3(0.42, 0, 0.12))), 0.08, 28, false, 5), 0x8a5a44);
      for (let y = 4; y < H; y += 6) {
        const p = placeAt(o, x, z, y / H);
        steel(S, ring(0.27, 0.07, p.x, p.y, p.z, 10), 0xaab4c6);
      }
    }
  }

  if (!top) return;
  const n = top.plan.length;
  for (let i = 0; i < 7; i++) {
    const k = between(0.2, 0.75);
    const j = Math.floor(rnd() * n);
    const p = placeAt(top, top.plan[j][0] * k, top.plan[j][1] * k, 1);
    const h = between(2.5, 8);
    steel(S, strut(p, p.clone().add(v3(0, h, 0)), 0.09, 0.03, 5), 0xaab4c6);
    for (let b = 1; b < 4; b++) steel(S, new THREE.BoxGeometry(1.1 - b * 0.22, 0.05, 0.05).rotateY(i).translate(p.x, p.y + (h * b) / 4, p.z), 0xaab4c6);
    if (i % 3 === 0) beacon(S, p.x, p.y + h, p.z, rnd());
    if (i % 2 === 0) {
      const dish = new THREE.SphereGeometry(0.9, 14, 6, 0, TAU, 0, 0.9).rotateX(Math.PI + between(0.5, 1.1)).rotateY(rnd() * TAU);
      steel(S, dish.translate(p.x + 1.1, p.y + 1.4, p.z), 0xd0d8e4);
      steel(S, strut(p.clone().add(v3(1.1, 0, 0)), p.clone().add(v3(1.1, 0.8, 0)), 0.1, 0.1, 5), 0x6a7486);
    }
  }
}

// ---- a cherry tree on top of the world --------------------------------------------

/** A cloud of single petals. */
function petals(S, centre, radius, count, color, k) {
  const pos = [], nrm = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    p.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(radius * Math.pow(rnd(), 0.45));
    p.y *= 0.68;
    p.add(centre);
    n.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    a.crossVectors(n, Math.abs(n.y) > 0.9 ? v3(1, 0, 0) : UP).normalize();
    b.crossVectors(n, a);
    const s = between(0.18, 0.36);
    const quad = [
      p.clone().addScaledVector(a, s), p.clone().addScaledVector(b, s * 0.62),
      p.clone().addScaledVector(a, -s * 0.72), p.clone().addScaledVector(b, -s * 0.62),
    ];
    // both faces, since petals are seen from every side
    for (const j of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
      pos.push(quad[j].x, quad[j].y, quad[j].z);
      nrm.push(n.x, n.y, n.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  S.add(g, LAMP, { color, w: k });
}

export function blossom(S, t) {
  const crownY = t.y1 - 12;
  const trunk = { x: t.x, z: t.z, y0: t.y0, y1: crownY, plan: superPlan(t.r * 0.66, t.r * 0.66, 2.2, t.n), levels: t.lv, turn: (k) => k * 1.4, scale: (k) => 1.1 - 0.62 * Math.sin(k * Math.PI * 0.85) * 0.5 - 0.35 * k };
  S.add(loft(trunk), GLASS, { style: FINS, seed: t.seed, w: 3.8, color: 0xff7ab8 });
  (t.bodies ||= []).push({ o: trunk, floor: 3.8 });
  // roots of steel climbing the glass and splitting into boughs
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const root = Array.from({ length: 12 }, (_, j) => {
      const k = j / 11;
      const w = a + k * 1.4 + Math.sin(k * 7 + i) * 0.12;
      const r = t.r * 0.7 * (trunk.scale(k) + 0.08);
      return v3(t.x + Math.cos(w) * r, lerp(t.y0, crownY, k), t.z + Math.sin(w) * r);
    });
    steel(S, tube(root, 0.3, 40, false, 6), 0x6a4a40);
    const from = root[11];
    const dir = v3(Math.cos(a + 1.4), 0, Math.sin(a + 1.4));
    const reach = t.r * between(1.2, 1.75);
    const lift = between(5, 15);
    const bough = [
      from,
      from.clone().addScaledVector(dir, reach * 0.32).add(v3(0, lift * 0.55, 0)),
      from.clone().addScaledVector(dir, reach * 0.7).add(v3(between(-1, 1), lift * 0.82, between(-1, 1))),
      from.clone().addScaledVector(dir, reach).add(v3(between(-1, 1), lift, between(-1, 1))),
    ];
    steel(S, tube(bough, 0.34, 18, false, 6), 0x6a4a40);
    lamp(S, tube(bough.map((p) => p.clone().add(v3(0, -0.4, 0))), 0.05, 18, false, 4), 0xffc080, 3);
    for (let s = 0; s < 4; s++) {
      const base = s === 3 ? bough[3] : bough[1 + (s % 3)];
      const tip = base.clone().add(v3(between(-3.4, 3.4), between(0.5, 4.2), between(-3.4, 3.4)));
      steel(S, strut(base, tip, 0.16, 0.05, 5), 0x6a4a40);
      petals(S, tip, between(2.2, 3.4), t.detail ? 240 : 90, [0xff9cca, 0xffc9e2, 0xff74b4][(i + s) % 3], between(0.75, 1.35));
      // strings of blossom trailing down
      if (s % 2 === 0) petals(S, tip.clone().add(v3(0, -3.4, 0)), 1.2, t.detail ? 60 : 20, 0xffb4d6, 0.8);
    }
  }
  petals(S, v3(t.x, crownY + 12, t.z), t.r * 0.75, t.detail ? 520 : 180, 0xffd4e8, 1.0);
  rim(S, trunk, 0, 0xff7ab8);
  rim(S, trunk, 1, 0xffd9a8, { k: 3 });
  beacon(S, t.x, t.y1 + 7, t.z, t.seed);
}

// ---- colossal paper lanterns ------------------------------------------------------

const skins = new Map();
function lanternSkin(word) {
  if (skins.has(word)) return skins.get(word);
  const [c, g] = canvas(1536, 512);
  const glow = g.createLinearGradient(0, 0, 0, 512);
  glow.addColorStop(0, '#4a0502');
  glow.addColorStop(0.3, '#d2200a');
  glow.addColorStop(0.52, '#ff6a24');
  glow.addColorStop(0.74, '#cc1c08');
  glow.addColorStop(1, '#420402');
  g.fillStyle = glow;
  g.fillRect(0, 0, 1536, 512);
  // paper fibres and old water stains
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,190,120,0.09)' : 'rgba(50,0,0,0.10)';
    g.fillRect(rnd() * 1536, rnd() * 512, between(1, 3), between(6, 34));
  }
  g.font = `900 250px ${MINCHO}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    g.lineWidth = 12;
    g.strokeStyle = 'rgba(255,200,120,0.55)';
    g.strokeText(word, 256 + i * 512, 262);
    g.fillStyle = '#100302';
    g.fillText(word, 256 + i * 512, 262);
  }
  // bamboo hoops showing through
  for (let y = 12; y < 512; y += 21) {
    g.fillStyle = 'rgba(30,0,0,0.55)';
    g.fillRect(0, y, 1536, 3);
    g.fillStyle = 'rgba(255,205,140,0.30)';
    g.fillRect(0, y + 3, 1536, 2);
  }
  for (let x = 0; x < 1536; x += 96) {
    g.fillStyle = 'rgba(30,0,0,0.20)';
    g.fillRect(x, 0, 2, 512);
  }
  const mat = new THREE.MeshBasicMaterial({ map: toTexture(c), color: new THREE.Color(1.15, 1.1, 1.05), fog: false });
  skins.set(word, mat);
  return mat;
}

export function lanternStack(S, t) {
  const count = 4;
  const slot = (t.y1 - t.y0) / count;
  steel(S, strut(v3(t.x, t.y0, t.z), v3(t.x, t.y1 + 4, t.z), 1.1, 0.7, 12), 0x30262a);
  ['夢', '祭', '空', '桜'].forEach((word, i) => {
    const R = t.r * (1.0 - i * 0.07);
    const h = slot - 4.2;
    const y = t.y0 + i * slot + 2;
    const profile = Array.from({ length: 25 }, (_, j) => {
      const v = j / 24;
      return new THREE.Vector2(R * (0.56 + 0.44 * Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.55)), v * h);
    });
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 56, i * 0.7), lanternSkin(word));
    mesh.position.set(t.x, y, t.z);
    t.group.add(mesh);
    // hoops standing proud of the paper
    for (let j = 2; j < 23; j += 2) steel(S, ring(profile[j].x + 0.05, 0.07, t.x, y + profile[j].y, t.z, 56), 0x2a0c08);
    // black lacquer caps with brass bands
    for (const [yy, dir] of [[y, -1], [y + h, 1]]) {
      steel(S, new THREE.CylinderGeometry(R * (dir > 0 ? 0.5 : 0.6), R * (dir > 0 ? 0.6 : 0.5), 1.5, 40).translate(t.x, yy + dir * 0.75, t.z), 0x14100e);
      lamp(S, ring(R * 0.61, 0.09, t.x, yy + dir * 0.1, t.z), 0xffb440, 3.2);
      lamp(S, ring(R * 0.51, 0.07, t.x, yy + dir * 1.45, t.z), 0xffb440, 2.4);
    }
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU + i;
      steel(S, strut(v3(t.x + Math.cos(a) * R * 0.5, y + h + 1.4, t.z + Math.sin(a) * R * 0.5), v3(t.x, y + h + 3.2, t.z), 0.12, 0.12, 5), 0x8a6a30);
    }
  });
  // a tassel hanging under the lowest
  for (let i = 0; i < 40; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 1.9;
    lamp(S, strut(v3(t.x + Math.cos(a) * r * 0.5, t.y0 - 0.4, t.z + Math.sin(a) * r * 0.5), v3(t.x + Math.cos(a) * r, t.y0 - between(5, 8), t.z + Math.sin(a) * r), 0.07, 0.04, 4), 0xffa030, 1.3);
  }
  spire(S, t.x, t.y1 + 4, t.z, 16, t.seed);
}

// ---- a glass world held aloft ----------------------------------------------------

export function orb(S, t) {
  const R = t.r * 1.28;
  const cy = t.y1 - R * 0.6;
  const shaft = { x: t.x, z: t.z, y0: t.y0, y1: cy - R - 2.5, plan: superPlan(t.r * 0.58, t.r * 0.58, 2.6, t.n), levels: t.lv, turn: (k) => -k * 0.9, scale: (k) => 1 - 0.42 * Math.sin(Math.PI * k * 0.9) };
  S.add(loft(shaft), GLASS, { style: FINS, seed: t.seed, w: 3.8, color: t.accent });
  (t.bodies ||= []).push({ o: shaft, floor: 3.8 });
  rim(S, shaft, 1, t.accent, { k: 4 });
  S.add(new THREE.SphereGeometry(R, 48, 32).translate(t.x, cy, t.z), GLASS, { style: CURTAIN, color: t.accent, seed: t.seed + 5, w: 3.1 });
  // floor lines and meridians
  for (let k = -0.72; k < 0.75; k += 0.24) steel(S, ring(R * Math.sqrt(1 - k * k) + 0.08, 0.13, t.x, cy + R * k, t.z, 64), 0xaab6cc);
  for (let i = 0; i < 9; i++) steel(S, new THREE.TorusGeometry(R + 0.1, 0.08, 4, 72).rotateY((i / 9) * Math.PI).translate(t.x, cy, t.z), 0x9aa6bc);
  // three claws cupping it
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const at = (r, y) => v3(t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r);
    const claw = [at(t.r * 0.45, shaft.y1 - 9), at(R * 0.82, cy - R * 0.9), at(R * 1.2, cy - R * 0.3), at(R * 1.18, cy + R * 0.42), at(R * 0.72, cy + R * 0.94)];
    steel(S, tube(claw, 0.62, 48, false, 8), 0xc0cade);
    lamp(S, tube(claw.map((p) => at(Math.hypot(p.x - t.x, p.z - t.z) + 0.7, p.y)), 0.1, 48, false, 4), t.accent, 4, 2, i);
    beacon(S, claw[4].x, claw[4].y + 0.8, claw[4].z, i * 0.33);
  }
  // a tilted ring turning round it, strung with lights
  const tilt = new THREE.Euler(0.34, 0, 0.2);
  const circle = (r, y = 0) => Array.from({ length: 73 }, (_, i) => v3(Math.cos((i / 72) * TAU) * r, y, Math.sin((i / 72) * TAU) * r).applyEuler(tilt).add(v3(t.x, cy, t.z)));
  steel(S, tube(circle(R * 1.55), 0.34, 144, false, 6), 0x8a96ae);
  lamp(S, tube(circle(R * 1.55, 0.42), 0.09, 144, false, 4), t.accent, 4.2, 3, 1);
  lamp(S, tube(circle(R * 1.66), 0.06, 144, false, 4), 0xdcecff, 3);
  for (let i = 0; i < 24; i++) {
    const p = circle(R * 1.55, -0.55)[i * 3];
    lamp(S, new THREE.SphereGeometry(0.2, 6, 5).translate(p.x, p.y, p.z), 0xffd9a8, 6);
  }
  edge(S, shaft, 0, t.accent, { k: 3 });
  spire(S, t.x, cy + R, t.z, 18, t.seed);
  S.add(ring(R * 0.34, 0.4, t.x, cy + R * 0.95, t.z), STEEL, { color: 0xaab6cc });
  lamp(S, ring(R * 0.38, 0.09, t.x, cy + R * 0.98, t.z), t.accent, 4);
}

// ---- the sky gate ----------------------------------------------------------------

/** Lacquer, lit from the roofs below. */
function lacquer(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uNoise: shared.uNoise, uAnime: shared.uAnime },
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform sampler2D uNoise; varying vec3 vW; varying vec3 vN;
      ${ANIME_GLSL}
      void main(){
        vec3 N = normalize(vN);
        vec3 toP = vW - cameraPosition;
        vec3 V = normalize(toP);
        if (uAnime > 0.5) {
          float face = step(0.1, dot(N, normalize(vec3(0.25, -0.35, 0.9))));
          gl_FragColor = vec4(animeHaze(animePaint(uColor) * (face > 0.5 ? 1.0 : 0.55), vW), 1.0);
          return;
        }
        float grain = textureLod(uNoise, vec2((vW.x + vW.z) * 0.9, vW.y * 0.06), 0.0).r;
        float flake = textureLod(uNoise, vec2(vW.x * 0.23 + vW.z * 0.31, vW.y * 0.27), 0.0).g;
        float under = max(-N.y, 0.0);
        float face = max(dot(N, normalize(vec3(0.25, -0.35, 0.9))), 0.0);
        vec3 col = uColor * (0.16 + under * 0.85 + face * 0.42) * (0.7 + 0.6 * grain);
        col += uColor * exp(-max(vW.y - 26.0, 0.0) / 13.0) * 0.55;
        col = mix(col, col * 0.35 + vec3(0.012, 0.009, 0.008), smoothstep(0.66, 0.74, flake));
        vec3 r = reflect(V, N);
        col += vec3(0.45, 0.6, 0.95) * pow(max(dot(r, normalize(vec3(0.74, 0.42, -0.52))), 0.0), 24.0) * 0.5;
        col += vec3(0.9, 0.42, 0.22) * pow(max(dot(r, normalize(vec3(-0.82, 0.2, 0.55))), 0.0), 16.0) * 0.35;
        col += vec3(0.10, 0.055, 0.095) * pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 3.0);
        gl_FragColor = vec4(mix(col, vec3(0.07, 0.037, 0.063), 1.0 - exp(-max(length(toP) - 40.0, 0.0) * 0.003)), 1.0);
      }`,
  });
}

export function skyGate(S, group, { z, foot, top = 56 }) {
  const red = lacquer(0xd8260c), black = lacquer(0x1a1416);
  const put = (geo, mat, x = 0, y = 0, dz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z + dz);
    group.add(m);
    return m;
  };
  for (const s of [-1, 1]) {
    const a = v3(s * 8.4, foot, z), b = v3(s * 7.3, top + 1, z);
    put(strut(a.clone().setZ(0), b.clone().setZ(0), 0.95, 0.78, 28), red);
    put(new THREE.CylinderGeometry(1.2, 1.3, 2.4, 28), black, s * 8.4, foot + 1.2);
    for (const k of [0.2, 0.52, 0.9]) {
      const p = a.clone().lerp(b, k);
      lamp(S, ring(lerp(1.05, 0.9, k), 0.07, p.x, p.y, z, 40), 0xffb440, 2.6);
    }
  }
  // the lower tie beam and its wedges
  put(new THREE.BoxGeometry(19.4, 1.25, 0.85), red, 0, top - 5.6);
  for (const s of [-1, 1]) for (const d of [-0.62, 0.62]) put(new THREE.BoxGeometry(0.7, 1.7, 0.42), black, s * 8.5, top - 5.6, d);
  // the great top beam, sweeping up at both ends
  const beam = (y, thick, half, curl, depth, mat) => {
    const sh = new THREE.Shape();
    const rise = (x) => curl * Math.pow(Math.abs(x) / half, 3.2);
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const x = -half + (2 * half * i) / steps;
      if (i) sh.lineTo(x, y + rise(x));
      else sh.moveTo(x, y + rise(x));
    }
    for (let i = steps; i >= 0; i--) {
      const x = -half + (2 * half * i) / steps;
      const lean = (x / half) * 0.5 * Math.pow(Math.abs(x) / half, 8);
      sh.lineTo(x + lean, y + thick + rise(x) * 1.12);
    }
    put(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 2 }).translate(0, 0, -depth / 2), mat);
  };
  beam(top, 1.15, 11.4, 2.1, 1.3, red);
  beam(top + 1.15, 1.25, 12.3, 2.5, 1.9, black);
  beam(top + 2.4, 0.18, 12.5, 2.62, 2.15, black);
  // the name board
  const [c, g] = canvas(320, 512);
  g.fillStyle = '#0b0807';
  g.fillRect(0, 0, 320, 512);
  g.strokeStyle = '#d9a441';
  g.lineWidth = 16;
  g.strokeRect(14, 14, 292, 484);
  g.lineWidth = 4;
  g.strokeRect(34, 34, 252, 444);
  g.fillStyle = '#ffd477';
  g.font = `900 132px ${MINCHO}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ['零', '番', '天'].forEach((ch, i) => g.fillText(ch, 160, 116 + i * 140));
  const board = new THREE.MeshBasicMaterial({ map: toTexture(c), color: new THREE.Color(1.5, 1.4, 1.25), fog: false });
  put(new THREE.BoxGeometry(3.1, 4.7, 0.6), black, 0, top - 2.5);
  put(new THREE.PlaneGeometry(2.8, 4.4), board, 0, top - 2.5, 0.32);
  put(new THREE.PlaneGeometry(2.8, 4.4), board, 0, top - 2.5, -0.32).rotation.y = Math.PI;
  // a thick sacred rope with paper streamers, and a line of lanterns
  const sag = (u, dy = 0) => v3(lerp(-7.4, 7.4, u), top - 7.3 - 1.4 * Math.sin(Math.PI * u) + dy, z + 0.5);
  for (const phase of [0, 2.1, 4.2]) {
    steel(S, tube(Array.from({ length: 90 }, (_, i) => {
      const u = i / 89;
      const r = 0.13 + 0.24 * Math.sin(Math.PI * u);
      return sag(u).add(v3(0, Math.sin(u * 52 + phase) * r, Math.cos(u * 52 + phase) * r));
    }), 0.17, 150, false, 6), 0xe8c98c);
  }
  for (let i = 1; i < 8; i++) {
    const p = sag(i / 8, -0.5);
    for (let k = 0; k < 4; k++) lamp(S, new THREE.PlaneGeometry(0.42, 0.62).translate(p.x + (k % 2) * 0.3, p.y - 0.3 - k * 0.55, p.z + 0.05), 0xf4f0e4, 0.75);
  }
  for (let i = 0; i < 11; i++) {
    const x = -6 + i * 1.2;
    lamp(S, new THREE.SphereGeometry(0.34, 12, 10).scale(1, 1.3, 1).translate(x, top - 4.95 + 0.0, z - 0.75), i % 2 ? 0xff4a1c : 0xffb046, 3.2);
  }
}

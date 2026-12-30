// 鮨 月詠 — a five-seat omakase counter: charred cedar, hinoki, linen noren,
// tiled eave, and a chef at work behind the glass.
import * as THREE from 'three';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { rand, noise1 } from '../core/utils.js';
import { GROUND_H } from './buildings.js';
import { rod, bambooCluster, planter } from './props.js';
import { emissiveMat } from './signs.js';
import { makePerson } from './people.js';
import * as food from './food.js';

const WARM = 0xffb268;

/** Linen panels on a rod: pleated, stitched at the hem, stirring in the breeze. */
export function norenCloth(W, F, { x, y, z, w, h, texture, panels = 4, amp = 0.045 }) {
  const mat = std({ map: texture, side: THREE.DoubleSide, roughness: 0.95, alphaTest: 0.4, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.09 }, {
    wet: 0.1, grime: 0.15, ao: 0, wrap: 0.6, detail: 'cloth', key: 'noren',
    uniforms: { uHem: { value: -h / 2 } },
    fragHead: 'uniform float uHem;',
    fragColor: `
      {
        // crossed threads of uneven weight, and a stitched hem
        vec2 th = vDet.xy * 1700.0;
        float seen = 1.0 - smoothstep(0.9, 2.6, fwidth(th.x));
        float slub = texture2D(uNoise, vec2(vDet.x * 21.0, vDet.y * 1.6)).r - 0.5;
        float weft = texture2D(uNoise, vec2(vDet.x * 1.4, vDet.y * 29.0)).g - 0.5;
        diffuseColor.rgb *= 1.0 + sin(th.x) * sin(th.y) * 0.26 * seen + (slub + weft) * 0.3;
        float low = vDet.y - uHem;
        diffuseColor.rgb *= 1.0 - 0.26 * (1.0 - smoothstep(0.022, 0.026, low));
        float stitch = (1.0 - smoothstep(0.0008, 0.0018, abs(low - 0.019))) * step(0.45, fract(vDet.x * 160.0));
        diffuseColor.rgb += vec3(0.12, 0.1, 0.08) * stitch * seen;
      }`,
  });
  const geo = new THREE.PlaneGeometry(w, h, panels * 22, 30);
  const base = geo.attributes.position.array.slice();
  const mesh = new THREE.Mesh(geo, mat);
  F.object(W.scene, mesh, x, y - h / 2, z);
  mesh.frustumCulled = false;
  // the rod it hangs from, with a cloth loop over it at either side of each panel
  F.cyl(W.M.cedar, 0.012, 0.012, w + 0.12, x, y + 0.022, z - 0.006, 0, 0, Math.PI / 2, 14);
  const loop = new THREE.TorusGeometry(0.019, 0.0048, 6, 18).rotateY(Math.PI / 2).scale(3.2, 1, 1);
  for (let i = 0; i < panels; i++) {
    for (const k of [0.2, 0.8]) F.geo(loop, W.M.cloth, x - w / 2 + ((i + k) * w) / panels, y + 0.014, z - 0.004);
  }
  W.animators.push((t) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1];
      const u = bx / w + 0.5;
      // the top edge can round to a hair below zero, and a power of that is NaN
      const down = Math.max(0, 0.5 - by / h);
      const hang = Math.pow(down, 1.6);
      const panel = Math.min(panels - 1, Math.floor(u * panels));
      const across = u * panels - panel;
      const gust = noise1(t * 0.7 + panel * 0.31) * 0.8 + noise1(t * 1.9 + panel * 1.7) * 0.35;
      // soft pleats, deepening towards the hem, and edges that curl as it moves
      const fold = (Math.sin(across * Math.PI * 4 + panel * 2.3 + by * 4) * 0.012 + Math.sin(across * Math.PI * 9 + panel) * 0.0035) * (0.4 + down * 0.95);
      const curl = Math.pow(Math.abs(across - 0.5) * 2, 3) * hang * 0.022 * Math.sin(t * 1.3 + panel * 3.1);
      p.setZ(i, fold + curl + hang * (gust * amp + Math.sin(t * 2.1 + u * 7 + by * 5) * amp * 0.18));
      p.setY(i, by - Math.sin(across * Math.PI) * 0.009 * down + Math.sin(across * Math.PI * 5 + panel) * 0.0025 * down);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return mesh;
}

export function chef(W, F, px = 1.65, pz = -2.15, phase = 0) {
  const rig = makePerson({ outfit: 'chef', top: 0xdedcd2, bottom: 0x1a2038, hairStyle: 'crop', skin: phase ? 1 : 0, seed: 40 + Math.round(phase) });
  const body = rig.group;
  F.object(W.scene, body, px, 0.02, pz);
  const baseQ = body.quaternion.clone();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  W.animators.push((time) => {
    const t = time + phase;
    // hands busy, then looking up to greet
    const cycle = t % 11;
    const working = THREE.MathUtils.smoothstep(cycle, 0, 0.6) * (1 - THREE.MathUtils.smoothstep(cycle, 7.2, 7.9));
    const press = Math.sin(t * 7.2) * 0.5 + 0.5;
    rig.arms.forEach((a, i) => {
      const p = (i ? 1 - press : press) * working;
      a.shoulder.rotation.set(-0.42 - p * 0.08, 0, a.s * 0.15);
      a.elbow.rotation.set(-1.1 - p * 0.15, 0, -a.s * (0.55 + p * 0.1));
      a.hand.rotation.set(0.2 - p * 0.3, 0, -a.s * 0.15);
    });
    rig.torso.rotation.x = 0.04 + 0.12 * working;
    rig.head.rotation.x = 0.3 * working;
    rig.head.rotation.y = noise1(t * 0.31) * 0.25;
    e.set(0, noise1(t * 0.17 + 3) * 0.22, 0);
    body.quaternion.copy(baseQ).multiply(q.setFromEuler(e));
  });
}

export function sushiShop(W, F, width) {
  const M = W.M;
  const hw = width / 2;
  const doorL = -1.9, doorR = -0.35;
  const winL = 0.15, winR = hw - 0.45;
  const depth = 3.5;

  // ---- interior shell -------------------------------------------------------
  F.box(M.stone, width, 0.04, depth, 0, 0.005, -depth / 2);
  F.box(M.hinokiDry, width, 0.08, depth, 0, GROUND_H - 0.34, -depth / 2);
  F.box(M.plaster, width, GROUND_H, 0.12, 0, GROUND_H / 2, -depth);
  for (const s of [-1, 1]) F.box(M.hinokiDry, 0.12, GROUND_H, depth, s * (hw - 0.06), GROUND_H / 2, -depth / 2);
  F.box(M.concreteDark, width, GROUND_H, 1.9, 0, GROUND_H / 2, -depth - 1.05);
  // back wall: slatted hinoki, shelves, scroll
  for (let x = -hw + 0.2; x < hw - 0.2; x += 0.11) F.box(M.hinokiDry, 0.055, 2.7, 0.04, x, 1.37, -depth + 0.08);
  for (const y of [1.35, 1.85]) {
    F.box(M.hinokiDry, 2.0, 0.045, 0.26, 2.15, y, -depth + 0.23);
    for (let i = 0; i < 9; i++) {
      const x = 1.28 + i * 0.215;
      if (y > 1.5) {
        const bm = i % 3 ? M.bottleBrown : M.bottleGreen;
        F.cyl(bm, 0.048, 0.048, 0.24, x, y + 0.14, -depth + 0.23, 0, 0, 0, 16);
        F.cyl(bm, 0.016, 0.046, 0.08, x, y + 0.3, -depth + 0.23, 0, 0, 0, 12);
        F.cyl(M.paintCream, 0.05, 0.05, 0.09, x, y + 0.13, -depth + 0.23, 0, 0, 0, 16, true);
      } else {
        F.cyl(M.ceramic, 0.065, 0.04, rand(0.05, 0.12), x, y + 0.07, -depth + 0.23, 0, 0, 0, 20);
      }
    }
  }
  const scroll = std({ map: C.board({ wm: 0.5, hm: 1.3, bg: '#e8ddc4', rows: [['一', 1, '#17120e'], ['期', 1, '#17120e'], ['一', 1, '#17120e'], ['会', 1, '#17120e']], font: C.MINCHO, wear: 0.15, border: '#6a5230' }), roughness: 0.9 }, { wet: 0, grime: 0, ao: 0 });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.2), scroll), 0.35, 1.7, -depth + 0.12);

  // ---- counter --------------------------------------------------------------
  const cx = (0.0 + hw - 0.15) / 2, cw = hw - 0.15;
  F.rbox(M.hinoki, cw, 0.075, 0.52, 0.012, cx, 1.02, -1.45);
  F.box(M.hinokiDry, cw - 0.1, 0.98, 0.09, cx, 0.49, -1.56);
  for (let x = 0.15; x < hw - 0.3; x += 0.16) F.box(M.cedar, 0.05, 0.9, 0.02, x, 0.49, -1.5);
  // chilled neta case
  F.box(M.cedar, 1.5, 0.05, 0.22, 2.15, 1.085, -1.62);
  F.box(M.glass, 1.5, 0.17, 0.22, 2.15, 1.195, -1.62);
  F.box(M.chrome, 1.52, 0.012, 0.23, 2.15, 1.285, -1.62);
  for (let i = 0; i < 12; i++) food.fillet(F, 1.5 + i * 0.118, 1.135, -1.62, rand(-0.12, 0.12), i);
  // place settings
  for (let x = 0.55; x < hw - 0.5; x += 0.72) {
    F.box(M.cedar, 0.28, 0.025, 0.15, x, 1.085, -1.34);
    for (let k = 0; k < 3; k++) food.nigiri(F, x - 0.075 + k * 0.075, 1.0975, -1.34, 0.4, Math.floor(rand(0, 2.7)) + k * 2);
    food.setting(F, x, 1.0975, -1.34);
    F.cyl(M.ceramic, 0.028, 0.022, 0.055, x + 0.22, 1.09, -1.36, 0, 0, 0, 16);
    // stool
    F.cyl(M.cedar, 0.17, 0.17, 0.06, x, 0.47, -0.82, 0, 0, 0, 20);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.5708 + 0.78;
      rod(F, M.cedar, [x + Math.cos(a) * 0.11, 0.45, -0.82 + Math.sin(a) * 0.11], [x + Math.cos(a) * 0.15, 0, -0.82 + Math.sin(a) * 0.15], 0.018);
    }
  }
  chef(W, F);
  // washi pendants
  for (const x of [0.75, 1.75, 2.75]) {
    if (x > hw - 0.4) continue;
    F.cyl(M.glowSoft, 0.11, 0.15, 0.2, x, 2.28, -1.38, 0, 0, 0, 24);
    F.cyl(M.cedar, 0.115, 0.115, 0.025, x, 2.39, -1.38, 0, 0, 0, 24);
    rod(F, M.rubber, [x, 2.4, -1.38], [x, GROUND_H - 0.36, -1.38], 0.006);
    W.lights.add({ pos: F.world(x, 2.05, -1.35), color: WARM, intensity: 2.7, range: 4.2, radius: 0.14, normal: new THREE.Vector3(0, -1, 0), directional: 0.5 });
  }
  W.lights.add({ pos: F.world(1.7, 2.5, -2.9), color: 0xffc27a, intensity: 3.0, range: 4, radius: 0.3 });
  W.lights.add({ pos: F.world(0.4, 2.3, -2.4), color: 0xffb870, intensity: 1.6, range: 3.6, radius: 0.3 });
  // warm spill from the doorway onto the wet step
  W.lights.add({ pos: F.world((doorL + doorR) / 2 + 0.2, 1.7, 0.55), color: 0xffb064, intensity: 1.5, range: 4.5, radius: 0.35, normal: F.dir(0, -0.4, 1), directional: 0.6, fog: 0.5 });
  W.lights.add({ pos: F.world(-1.2, 2.2, -1.3), color: WARM, intensity: 3.2, range: 4.5, radius: 0.3 });

  // ---- facade ---------------------------------------------------------------
  const post = (x, w = 0.11) => F.box(M.cedar, w, 2.62, 0.15, x, 1.31, 0.0);
  // charred cedar wall to the left of the door, with a koshi lattice window
  const lw = doorL - -hw;
  const lcx = -hw + lw / 2;
  F.box(M.yakisugi, lw, 0.82, 0.14, lcx, 0.41, -0.04);
  F.box(M.yakisugi, lw, 0.5, 0.14, lcx, 2.37, -0.04);
  const shoji = std({ color: 0x4a3a24, emissive: 0xffb566, emissiveIntensity: 0.95, roughness: 0.9 }, { wet: 0, grime: 0.35, ao: 0 });
  F.box(shoji, lw - 0.14, 1.3, 0.02, lcx, 1.47, -0.16);
  for (let x = -hw + 0.12; x < doorL - 0.08; x += 0.085) F.box(M.cedar, 0.03, 1.32, 0.045, x, 1.47, 0.0);
  for (const y of [0.84, 1.18, 1.75, 2.11]) F.box(M.cedar, lw, 0.035, 0.06, lcx, y, -0.005);
  W.lights.add({ pos: F.world(lcx, 1.5, 0.12), color: WARM, intensity: 0.7, range: 3.5, radius: 0.35, axis: F.dir(1, 0, 0).multiplyScalar(lw * 0.35), normal: F.dir(0, 0, 1) });

  // sliding door: one leaf pushed open
  post(doorL);
  post(doorR);
  F.box(M.cedar, doorR - doorL, 0.1, 0.16, (doorL + doorR) / 2, 2.3, 0);
  F.box(M.stone, doorR - doorL + 0.2, 0.07, 0.34, (doorL + doorR) / 2, 0.035, 0.1);
  const leaf = F.child(doorL + 0.36, 0, -0.12);
  for (const x of [-0.31, 0.31]) leaf.box(M.hinoki, 0.06, 2.2, 0.045, x, 1.15, 0);
  for (const y of [0.1, 0.62, 2.22]) leaf.box(M.hinoki, 0.62, 0.07, 0.04, 0, y, 0);
  leaf.box(M.hinoki, 0.6, 0.46, 0.02, 0, 0.36, 0);
  for (let x = -0.22; x <= 0.23; x += 0.088) leaf.box(M.hinoki, 0.016, 1.6, 0.025, x, 1.42, 0.005);
  leaf.box(M.glass, 0.58, 1.56, 0.006, 0, 1.42, -0.008);

  // solid wall between door and window
  F.box(M.yakisugi, winL - doorR, 2.62, 0.14, (winL + doorR) / 2, 1.31, -0.04);
  // counter window
  const wcx = (winL + winR) / 2, ww = winR - winL;
  F.box(M.stone, ww + 0.1, 0.78, 0.18, wcx, 0.39, -0.02);
  F.box(M.hinoki, ww + 0.14, 0.06, 0.28, wcx, 0.8, 0.02);
  F.box(M.yakisugi, ww, 0.42, 0.14, wcx, 2.41, -0.04);
  for (const x of [winL, winL + ww / 3, winL + (2 * ww) / 3, winR]) F.box(M.cedar, 0.055, 1.4, 0.09, x, 1.5, -0.02);
  F.box(M.cedar, ww, 0.05, 0.08, wcx, 2.19, -0.02);
  F.box(M.glass, ww, 1.38, 0.008, wcx, 1.5, -0.05);
  F.box(M.yakisugi, hw - winR, 2.62, 0.16, (hw + winR) / 2, 1.31, -0.03);
  F.box(M.cedar, width, 0.16, 0.2, 0, 2.66, 0.02);
  F.box(M.yakisugi, width, 0.58, 0.12, 0, 3.02, -0.08);

  // ---- tiled eave -----------------------------------------------------------
  const eave = F.child(0, 2.96, 0.36, 0, 0.36);
  eave.box(M.roofTile, width - 0.1, 0.06, 0.86, 0, 0, 0);
  for (let x = -hw + 0.12; x < hw - 0.08; x += 0.178) {
    eave.cyl(M.roofTile, 0.04, 0.04, 0.86, x, 0.045, 0, Math.PI / 2, 0, 0, 10);
    eave.cyl(M.roofTile, 0.052, 0.052, 0.03, x, 0.04, 0.44, Math.PI / 2, 0, 0, 14);
  }
  eave.cyl(M.roofTile, 0.07, 0.07, width - 0.1, 0, 0.08, -0.4, 0, 0, Math.PI / 2, 14);
  for (let x = -hw + 0.2; x < hw - 0.15; x += 0.34) eave.box(M.cedar, 0.055, 0.075, 0.82, x, -0.065, 0);
  eave.box(M.copper, width - 0.06, 0.035, 0.07, 0, -0.04, 0.47);
  for (let x = -hw + 0.3; x < hw; x += rand(0.4, 0.9)) W.drips.push(F.world(x, 2.76, 0.78));

  // downlight under the eave
  for (const x of [doorL + 0.75, wcx]) {
    F.cyl(M.glowWarm, 0.035, 0.035, 0.02, x, 2.62, 0.3, 0, 0, 0, 14);
    W.lights.add({ pos: F.world(x, 2.5, 0.36), color: WARM, intensity: 2.1, range: 4.2, radius: 0.1, normal: new THREE.Vector3(0, -1, 0), directional: 0.75 });
  }

  // noren
  const cloth = C.noren({ bg: '#10182f', fg: '#ece4d2', main: '鮨', sides: ['月詠', 'おまかせ'], panels: 4 });
  rod(F, M.cedar, [doorL - 0.08, 2.24, 0.14], [doorR + 0.08, 2.24, 0.14], 0.018, 10);
  norenCloth(W, F, { x: (doorL + doorR) / 2, y: 2.235, z: 0.14, w: doorR - doorL - 0.04, h: 0.74, texture: cloth });

  // carved signboard above the eave, picture-lit
  const nameTex = C.board({ wm: 2.2, hm: 0.5, bg: '#2a1a0e', rows: [['鮨　月詠', 1, '#f1d79a']], font: C.MINCHO, wear: 0.25, border: '#8a6a34' });
  const nameMat = std({ map: nameTex, roughness: 0.35, emissive: 0xffffff, emissiveMap: nameTex, emissiveIntensity: 0.55 }, { wet: 0.2, grime: 0.15, ao: 0 });
  F.box(M.cedar, 2.32, 0.6, 0.08, -0.2, 3.52, 0.07);
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), nameMat), -0.2, 3.52, 0.115);
  for (const x of [-0.85, 0.45]) {
    F.tube(M.iron, [[x, 3.88, 0.04], [x, 3.98, 0.22], [x, 3.9, 0.34]], 0.012, 12, 6);
    F.cyl(M.iron, 0.025, 0.055, 0.08, x, 3.87, 0.34, -0.5, 0, 0, 14);
    F.cyl(M.glowWarm, 0.04, 0.04, 0.01, x, 3.828, 0.32, -0.5, 0, 0, 14);
    W.lights.add({ pos: F.world(x, 3.78, 0.34), color: WARM, intensity: 0.8, range: 2.6, radius: 0.05 });
  }

  // andon floor lantern
  const andon = C.board({ wm: 0.3, hm: 0.7, bg: '#f4e4bd', rows: [['お', 1, '#1b130c'], ['ま', 1, '#1b130c'], ['か', 1, '#1b130c'], ['せ', 1, '#1b130c'], ['鮨', 1.5, '#8f1410']], font: C.MINCHO, wear: 0.35 });
  const andonMat = emissiveMat(andon, 1.25);
  const a = F.child(doorR + 0.27, 0, 0.42, 0.12);
  a.box(M.stone, 0.4, 0.09, 0.34, 0, 0.045, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(M.cedar, 0.03, 0.82, 0.03, sx * 0.155, 0.5, sz * 0.12);
  a.box(M.cedar, 0.38, 0.045, 0.31, 0, 0.93, 0);
  a.box(M.cedar, 0.34, 0.025, 0.27, 0, 0.18, 0);
  a.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.69), andonMat), 0, 0.55, 0.121);
  for (const s of [-1, 1]) a.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.69), andonMat), s * 0.156, 0.55, 0, 0, (s * Math.PI) / 2, 0);
  W.lights.add({ pos: a.world(0, 0.6, 0.2), color: 0xffc682, intensity: 1.1, range: 3.2, radius: 0.15 });

  // menu board
  const menu = C.board({ wm: 0.5, hm: 0.66, bg: '#1a130d', rows: [['おまかせ', 1.3, '#f3e6c8'], ['握り 十二貫  ¥18,000', 0.8, '#e8d9b6'], ['月詠コース  ¥28,000', 0.8, '#e8d9b6'], ['十八時より・要予約', 0.7, '#c9a86a'], ['全五席', 0.7, '#c9a86a']], font: C.MINCHO, wear: 0.3, border: '#7b5c2c' });
  F.box(M.cedar, 0.56, 0.72, 0.04, -0.1, 1.45, 0.06);
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66), std({ map: menu, roughness: 0.4, emissive: 0xffffff, emissiveMap: menu, emissiveIntensity: 0.14 }, { wet: 0.15, grime: 0.1, ao: 0 })), -0.1, 1.45, 0.083);

  // morishio: salt cones on little dishes either side of the threshold
  for (const x of [doorL - 0.02, doorR + 0.02]) {
    F.cyl(M.ceramic, 0.06, 0.045, 0.018, x, 0.08, 0.29, 0, 0, 0, 24);
    F.cyl(M.salt, 0.002, 0.036, 0.07, x, 0.123, 0.29, 0, 0, 0, 24);
  }
  // bamboo in a stone trough, with gravel
  F.rbox(M.stone, 0.62, 0.3, 0.3, 0.03, doorL - 0.5, 0.15, 0.28);
  bambooCluster(W, F.child(doorL - 0.5, 0.28, 0.27), 8, 1.9);
  planter(W, F.child(hw - 0.3, 0, 0.3), { r: 0.16, h: 0.24, leaves: 150, spread: 0.24 });
  for (let i = 0; i < 90; i++) F.sphere(M.stone, rand(0.012, 0.028), doorL - 0.5 + rand(-0.27, 0.27), 0.305, 0.28 + rand(-0.11, 0.11), 7, 5);

  W.emitters.push({ type: 'koto', pos: F.world((doorL + doorR) / 2, 1.7, -0.5) });
  W.emitters.push({ type: 'chime', pos: F.world(doorR + 0.5, 2.5, 0.6) });
  W.steam.push({ pos: F.world(hw - 0.25, 3.15, 0.25), rate: 0.5, size: 0.35, rise: 0.5, tint: 0xffe6c8 });
  W.points.sushi = F.world((doorL + doorR) / 2, 1.5, 0);
  W.points.sushiWindow = F.world(1.6, 1.35, -1.5);
}

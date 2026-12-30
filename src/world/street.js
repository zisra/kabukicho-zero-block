// Layout of 歌舞伎町零番街: who sits where, the gate, the alley, overhead wiring.
import * as THREE from 'three';
import { Frame } from '../core/build.js';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { rand, randInt, pick, chance } from '../core/utils.js';
import { building } from './buildings.js';
import * as S from './shops.js';
import { sushiShop } from './sushi.js';
import { dressFacades } from './facade.js';
import { tsunamiBike } from './tsunami.js';
import { triathlonBike } from './triathlon.js';
import { kintsugiBike } from './kintsugi.js';
import { paintStreet } from './graffiti.js';
import * as P from './props.js';
import { emissiveMat, neonSign, tube, bladeSign, wallSign, stutter } from './signs.js';

export function buildStreet(W) {
  const L = -1, R = 1;

  // ---- left side ------------------------------------------------------------
  building(W, { side: L, z0: 19, z1: 9.5, floors: 4, wall: 'concrete', ground: S.shutterShop({ name: '山田電器', trash: true }) });
  building(W, { side: L, z0: 9.5, z1: 1.5, floors: 5, wall: 'tileBrown', signSide: 1, escape: true, ground: S.shutterShop({ trash: true, mural: true }) });
  building(W, { side: L, z0: 1.5, z1: -4.8, floors: 3, wall: 'plasterBlue', signSide: -1, ground: S.vendingNook, roofSign: ['零番街ビル', 'テナント募集中'] });
  building(W, { side: L, z0: -4.8, z1: -12.6, floors: 4, wall: 'tileBeige', signSide: 1, ground: S.ramenShop });
  building(W, { side: L, z0: -12.6, z1: -18.8, floors: 6, wall: 'tileDark', balcony: true, ground: S.stairBar });
  building(W, { side: L, z0: -18.8, z1: -27.4, floors: 2, wall: 'plaster', signs: false, ground: sushiShop });
  building(W, { side: L, z0: -30.4, z1: -40, floors: 4, wall: 'tileWhite', signSide: 1, ground: S.pachinko });
  building(W, { side: L, z0: -40, z1: -47.8, floors: 5, wall: 'concreteWarm', escape: true, ground: S.izakaya });
  building(W, { side: L, z0: -47.8, z1: -56.6, floors: 6, wall: 'tilePink', signSide: -1, ground: S.karaoke });
  building(W, { side: L, z0: -56.6, z1: -63.6, floors: 4, wall: 'tileGreen', ground: S.shutterShop({ name: '質屋まるや' }) });
  building(W, { side: L, z0: -63.6, z1: -73, floors: 7, wall: 'tileBeige', signSide: -1, ground: S.infoCenter, roofSign: ['激安の王様', '二十四時間営業'] });

  // ---- right side -----------------------------------------------------------
  building(W, { side: R, z0: 19, z1: 8.6, floors: 5, wall: 'tileGreen', ground: S.shutterShop({ name: '丸福不動産' }) });
  building(W, { side: R, z0: 8.6, z1: 0, floors: 4, wall: 'tileWhite', signSide: -1, ground: S.infoCenter });
  building(W, { side: R, z0: 0, z1: -8.4, floors: 3, wall: 'plasterOchre', signSide: 1, ground: S.izakaya });
  building(W, { side: R, z0: -8.4, z1: -13.8, floors: 6, wall: 'concrete', escape: true, signSide: -1, ground: S.shutterShop({ trash: true, name: '氷室酒店' }) });
  building(W, { side: R, z0: -13.8, z1: -23.8, floors: 4, wall: 'tilePink', signs: false, ground: S.soapland });
  building(W, { side: R, z0: -26.4, z1: -34.6, floors: 5, wall: 'tileBrown', signSide: 1, ground: S.stairBar });
  building(W, { side: R, z0: -34.6, z1: -43.8, floors: 4, wall: 'concreteDark', signSide: -1, ground: S.loveHotel });
  building(W, { side: R, z0: -43.8, z1: -51.4, floors: 6, wall: 'tileBeige', ground: S.vendingNook });
  building(W, { side: R, z0: -51.4, z1: -61.6, floors: 5, wall: 'plaster', balcony: true, ground: S.ramenShop });
  building(W, { side: R, z0: -61.6, z1: -73, floors: 7, wall: 'tileDark', signSide: 1, ground: S.pachinko, roofSign: ['ネオン金融', 'ご利用は計画的に'] });

  alley(W);
  gap(W);
  gate(W, -3.2);
  overhead(W);
  streetDetails(W);
  closingWalls(W);
  dressFacades(W);
  // the showpiece, leaning on the lamp post at (3.45, 2.2) just where the walk begins
  tsunamiBike(W, Frame.at(W.batch, 3.177, 0, 2.612, -1.4708));
  paintStreet(W);
}

/** Narrow service alley beside the sushi shop. */
function alley(W) {
  const M = W.M;
  const F = new Frame(W.batch);
  const zA = -27.4, zB = -30.4, zc = (zA + zB) / 2;
  // spill from a kitchen window catches whoever is resting by the entrance
  W.lights.add({ pos: new THREE.Vector3(-4.25, 1.35, -28.15), color: 0xffbc80, intensity: 1.5, range: 3.4, radius: 0.12, fog: 0.25 });
  F.box(M.concreteDark, 6.2, 8, 0.12, -7.15, 4, zA - 0.07);
  F.box(M.plaster, 6.2, 9, 0.12, -7.15, 4.5, zB + 0.07);
  F.box(M.concrete, 0.3, 10, 3.2, -10.3, 5, zc);
  // pipes, meters, air conditioners
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? zA - 0.2 : zB + 0.2;
    const x = rand(-9.5, -4.6), y = rand(1.7, 6);
    const fr = Frame.at(W.batch, x, y, side, i % 2 ? Math.PI : 0);
    P.acUnit(W, fr, 0.72);
    if (chance(0.5)) W.drips.push(new THREE.Vector3(x, y - 0.35, side));
  }
  for (let i = 0; i < 9; i++) {
    const z = chance(0.5) ? zA - 0.18 : zB + 0.18;
    const y = rand(0.5, 5.5);
    F.tube(pick([M.paintGray, M.copper, M.rubber]), [[-4.15, y, z], [rand(-6, -5), y + rand(-0.1, 0.1), z], [rand(-8, -6.5), y + rand(-0.4, 0.4), z], [-10.1, y + rand(-0.2, 0.6), z]], rand(0.015, 0.05), 30, 8);
  }
  for (const x of [-4.9, -7.3]) P.rod(F, M.paintCream, [x, 0, zB + 0.2], [x, 8, zB + 0.2], 0.06);
  P.trashPile(W, Frame.at(W.batch, -5.4, 0, zA - 0.5, Math.PI), 7);
  P.beerCrate(W, Frame.at(W.batch, -6.6, 0, zB + 0.42, 0.1));
  P.beerCrate(W, Frame.at(W.batch, -6.58, 0.3, zB + 0.42, -0.12));
  P.cardboard(W, Frame.at(W.batch, -7.4, 0, zA - 0.5, 0.5), 0.62, 0.44, 0.46);
  P.cardboard(W, Frame.at(W.batch, -8.1, 0, zB + 0.5, -0.3), 0.5, 0.3, 0.4);
  P.trashPile(W, Frame.at(W.batch, -9.1, 0, zc, Math.PI / 2), 6);
  P.graffitiDecal(W, Frame.at(W.batch, -6.4, 1.4, zB + 0.145, 0), 0, 0, 0, 2.2, 1.1);
  P.graffitiDecal(W, Frame.at(W.batch, -10.13, 1.7, zc, Math.PI / 2), 0, 0, 0, 2.4, 1.3);
  P.posterPatch(W, Frame.at(W.batch, -5.2, 1.5, zA - 0.14, Math.PI), 0, 0, 0, 3);
  // a single bare lamp deep in the alley
  F.box(M.iron, 0.2, 0.12, 0.2, -8.4, 3.2, zA - 0.22);
  F.sphere(M.glowAmber, 0.065, -8.4, 3.08, zA - 0.24);
  W.lights.add({ pos: new THREE.Vector3(-8.4, 2.95, zA - 0.4), color: 0xffa638, intensity: 5.5, range: 8, radius: 0.07 });
  // a vending machine humming at the dead end, a dying tube, a bar lantern
  P.vendingMachine(W, Frame.at(W.batch, -9.72, 0, zc + 0.45, Math.PI / 2), 1);
  const dying = stutter(31);
  F.box(M.paintGray, 1.0, 0.09, 0.07, -6.1, 2.5, zA - 0.16);
  F.box(M.glowWhite, 0.9, 0.04, 0.03, -6.1, 2.47, zA - 0.2);
  W.lights.add({ pos: new THREE.Vector3(-6.1, 2.38, zA - 0.4), color: 0xbfe0ff, intensity: 2.2, range: 5.5, radius: 0.05, axis: new THREE.Vector3(0.45, 0, 0), flicker: dying });
  W.emitters.push({ type: 'buzz', pos: new THREE.Vector3(-6.1, 2.45, zA - 0.25), flicker: dying });
  P.chochin(W, F, -4.5, 2.05, zB + 0.42, { text: '呑', size: 0.8, intensity: 2.1 });
  W.lights.add({ pos: new THREE.Vector3(-5.6, 4.6, zc), color: 0x3fd0b8, intensity: 0.9, range: 5.5, radius: 0.2 });
  neonSign(W, Frame.at(W.batch, -7.6, 3.7, zB + 0.22, 0), { x: 0, y: 0, z: 0, w: 1.0, h: 0.44, text: '裏口', color: '#2fffd0', subColor: '#2fffd0', intensity: 2.4, flicker: true, light: false });
  for (let i = 0; i < 4; i++) P.cable(W, F, [rand(-9, -4.5), rand(3.5, 6.5), zA], [rand(-9, -4.5), rand(3.5, 6.5), zB], rand(0.2, 0.7));
  W.steam.push({ pos: new THREE.Vector3(-6.2, 0.05, zc), rate: 2.2, size: 0.75, rise: 0.55, tint: 0xc8d4dc });
  W.drips.push(new THREE.Vector3(-4.8, 4.2, zc + 0.4));
  W.points.alley = new THREE.Vector3(-6, 0.9, zc);
}

/** A steel dish of kibble and an empty tin, left out for the strays. */
function catDish(W, F) {
  const steel = std({ color: 0xaab2b6, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }, { wet: 0.4, grime: 0.35, ao: 0 });
  const kibble = std({ color: 0x7a4a22, roughness: 0.6 }, { wet: 0.2, grime: 0.2, ao: 0 });
  const profile = [[0, 0.008], [0.052, 0.009], [0.066, 0.031], [0.078, 0.031], [0.07, 0.002], [0, 0.001]].map(([x, y]) => new THREE.Vector2(x, y));
  F.geo(new THREE.LatheGeometry(profile, 32), steel, 0, 0, 0);
  for (let i = 0; i < 34; i++) {
    const a = rand(0, 6.3), r = Math.sqrt(rand(0, 1)) * 0.047;
    F.geo(new THREE.DodecahedronGeometry(rand(0.005, 0.008), 0), kibble, Math.cos(a) * r, 0.013 + rand(0, 0.008) * (1 - r / 0.05), Math.sin(a) * r);
  }
  F.geo(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 24, 1, true), steel, 0.17, 0.017, 0.06);
}

/** Gap on the right with a utility pole, refuse and a vent. */
function gap(W) {
  const M = W.M;
  const F = new Frame(W.batch);
  F.box(M.concreteDark, 0.3, 9, 2.7, 5.9, 4.5, -25.1);
  F.box(M.shutterBrown, 0.06, 2.2, 2.4, 5.7, 1.1, -25.1);
  P.utilityPole(W, Frame.at(W.batch, 3.62, 0, -24.4));
  P.trashPile(W, Frame.at(W.batch, 4.6, 0, -24.7, -Math.PI / 2), 8);
  P.trashPile(W, Frame.at(W.batch, 4.9, 0, -25.8, -Math.PI / 2), 5);
  P.cardboard(W, Frame.at(W.batch, 4.1, 0, -25.9, 0.4), 0.55, 0.4, 0.42);
  // a pursuit bike in a kintsugi finish, its saddle resting against the pole
  P.spareDraw();
  kintsugiBike(W, Frame.at(W.batch, 3.2, 0, -24.02, -Math.PI / 2));
  for (let i = 0; i < 3; i++) P.acUnit(W, Frame.at(W.batch, 5.5, 2.5 + i * 0.75, -24.5 - i * 0.5, -Math.PI / 2));
  neonSign(W, Frame.at(W.batch, 5.68, 3.0, -25.6, -Math.PI / 2), { x: 0, y: 0, z: 0, w: 1.1, h: 0.5, text: '酒場', color: '#ffb020', subColor: '#ff4020', intensity: 2.8 });
  W.steam.push({ pos: new THREE.Vector3(4.4, 0.05, -25.3), rate: 1.4, size: 0.6, rise: 0.5, tint: 0xd0ccd8 });
  F.box(M.glowWhite, 0.05, 0.06, 0.5, 5.66, 2.25, -24.7);
  W.lights.add({ pos: new THREE.Vector3(5.2, 2.15, -24.8), color: 0xcfe0ff, intensity: 3.8, range: 6, radius: 0.05, axis: new THREE.Vector3(0, 0, 0.25) });
  W.lights.add({ pos: new THREE.Vector3(1.75, 1.9, -25.1), color: 0xffb474, intensity: 2.6, range: 4.5, radius: 0.1, fog: 0.25 });
  catDish(W, Frame.at(W.batch, 2.81, 0, -24.64));
  W.points.trash = new THREE.Vector3(4.2, 0.3, -24.9);
}

/** The red entrance arch. */
function gate(W, z) {
  const M = W.M;
  const F = new Frame(W.batch);
  const red = std({ color: 0x4a0604, emissive: 0xff1c10, emissiveIntensity: 1.25, roughness: 0.22 }, { wet: 0.2, grime: 0.4, ao: 0 });
  for (const s of [-1, 1]) {
    F.cyl(M.paintRed, 0.11, 0.13, 4.9, s * 3.55, 2.45, z, 0, 0, 0, 24);
    F.cyl(M.iron, 0.19, 0.22, 0.3, s * 3.55, 0.15, z, 0, 0, 0, 24);
    F.cyl(M.chrome, 0.14, 0.14, 0.07, s * 3.55, 4.9, z, 0, 0, 0, 24);
  }
  const arc = (r, y) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([-3.55 + 7.1 * t, y + Math.sin(Math.PI * t) * r, z]);
    }
    return pts;
  };
  F.tube(red, arc(1.25, 4.85), 0.15, 60, 14);
  F.tube(M.paintRed, arc(0.85, 4.45), 0.075, 60, 10);
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const x = -3.55 + 7.1 * t;
    P.rod(F, M.paintRed, [x, 4.45 + Math.sin(Math.PI * t) * 0.85, z], [x, 4.85 + Math.sin(Math.PI * t) * 1.25, z], 0.025);
  }
  const bulbGeo = new THREE.SphereGeometry(0.045, 10, 8);
  const mats = [0, 1, 2, 3].map(() => std({ color: 0x201004, emissive: 0xffd9a0, emissiveIntensity: 3, roughness: 0.3 }, { wet: 0, grime: 0, ao: 0 }));
  arc(1.45, 4.85).forEach(([x, y], i) => {
    for (const dz of [0.04, -0.04]) {
      const m = new THREE.Mesh(bulbGeo, mats[i % 4]);
      m.position.set(x, y + 0.02, z + dz);
      W.scene.add(m);
    }
  });
  W.animators.push((t) => mats.forEach((m, i) => (m.emissiveIntensity = 1.4 + 4 * Math.max(0, Math.sin(t * 4 - i * 1.5708)))));
  const art = C.lightbox({ wm: 4.1, hm: 0.74, text: '歌舞伎町零番街', style: { bg: '#f6f0e4', fg: '#d0101a', accent: '#d0101a', mincho: true }, wear: 0.45, ppm: 320 });
  const mat = emissiveMat(art.texture, 1.35);
  F.rbox(M.paintRed, 4.28, 0.9, 0.2, 0.05, 0, 5.2, z);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 0.74), mat);
    m.position.set(0, 5.2, z + s * 0.105);
    if (s < 0) m.rotation.y = Math.PI;
    W.scene.add(m);
  }
  for (const s of [-1, 1]) {
    W.lights.add({ pos: new THREE.Vector3(0, 5.15, z + s * 0.4), color: 0xffe2d0, intensity: 2.1, range: 6.5, radius: 0.35, axis: new THREE.Vector3(1.8, 0, 0), normal: new THREE.Vector3(0, -0.4, s) });
    W.lights.add({ pos: new THREE.Vector3(s * 2.8, 5.4, z), color: 0xff2414, intensity: 2.2, range: 6, radius: 0.15 });
  }
  W.points.gate = new THREE.Vector3(0, 5.3, z);
}

/** The tangle: poles, power lines, lantern strings, lamp posts. */
function overhead(W) {
  const M = W.M;
  const F = new Frame(W.batch);
  // (the first one stands at the end of the shopfront, clear of the cat mural)
  const poles = [[-3.65, 9.45], [3.62, -10.8], [-3.65, -39.9], [3.62, -57]];
  for (const [x, z] of poles) P.utilityPole(W, Frame.at(W.batch, x, 0, z, x < 0 ? 0 : Math.PI));
  poles.push([3.62, -24.4]);
  poles.sort((a, b) => b[1] - a[1]);
  const spans = [[8, 22], ...poles.map((p) => [p[1], p[0]])];
  for (let i = 0; i < poles.length; i++) {
    const a = poles[i];
    const b = poles[i + 1] || [-3.6, -73];
    for (let k = 0; k < 6; k++) {
      const y = [10.2, 10.2, 9.5, 9.5, 8.3, 6.4][k];
      const dx = rand(-0.55, 0.55);
      P.cable(W, F, [a[0] + dx, y + rand(-0.15, 0.1), a[1]], [b[0] + dx, y + rand(-0.15, 0.1), b[1]], rand(0.2, 0.75), k > 3 ? 0.022 : 0.009);
    }
  }
  void spans;
  for (const [x, z] of [[-3.65, 16], [3.62, 16]]) P.cable(W, F, [x, 9.8, z], [-3.65, 10.1, 9.45], 0.5);
  // drop lines to buildings
  for (let i = 0; i < 70; i++) {
    const z = rand(-70, 14);
    const y = rand(5.2, 10.5);
    P.cable(W, F, [-4, y, z], [4, y + rand(-1.6, 1.6), z + rand(-5, 5)], rand(0.12, 0.65), rand(0.005, 0.013));
  }
  for (const [x, z] of poles) {
    for (let k = 0; k < 4; k++) P.cable(W, F, [x, rand(5.8, 9), z], [-Math.sign(x) * 4, rand(4.2, 8), z + rand(-6, 6)], rand(0.2, 0.6));
  }
  // lantern strings across the street
  for (const [z, y] of [[-41.5, 4.9], [-45.5, 5.1], [-8.9, 4.55]]) {
    P.cable(W, F, [-4, y + 0.5, z], [4, y + 0.5, z], 0.35, 0.008);
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      const x = -4 + 8 * t;
      P.chochin(W, F, x, y + 0.5 - 0.35 * 4 * t * (1 - t) - 0.26, z, { text: i % 2 ? '祭' : '酒', color: i % 2 ? '#d8261a' : '#f0dcae', size: 0.72, light: i % 3 === 1, intensity: 1.2 });
    }
  }
  // pooled glow from signs and lanterns along the middle of the road
  for (const [z, color, k] of [[-5.4, 0xffcaa0, 2.6], [-14.5, 0xff9ac0, 1.5], [-23.5, 0xffc890, 1.3], [-35.5, 0xbfd4ff, 1.5], [-47, 0xffb880, 1.6], [-61, 0xd0b0ff, 1.5]]) {
    W.lights.add({ pos: new THREE.Vector3(0.4, 3.9, z), color, intensity: k, range: 7.5, radius: 0.5, normal: new THREE.Vector3(0, -1, 0), directional: 0.8, fog: 0.15 });
  }
  // ornamental street lamps
  for (const [x, z] of [[3.45, 2.2], [-3.45, -16.2], [3.45, -31.5], [-3.45, -52.5]]) {
    const f = Frame.at(W.batch, x, 0, z);
    f.cyl(M.iron, 0.045, 0.065, 3.5, 0, 1.75, 0, 0, 0, 0, 14);
    f.cyl(M.iron, 0.11, 0.13, 0.22, 0, 0.11, 0, 0, 0, 0, 14);
    const dir = -Math.sign(x);
    f.tube(M.iron, [[0, 3.45, 0], [dir * 0.08, 3.74, 0], [dir * 0.3, 3.76, 0], [dir * 0.38, 3.62, 0]], 0.022, 16, 8);
    f.cyl(M.iron, 0.04, 0.15, 0.11, dir * 0.38, 3.57, 0, 0, 0, 0, 16);
    f.cyl(M.glowSoft, 0.14, 0.09, 0.26, dir * 0.38, 3.38, 0, 0, 0, 0, 6);
    f.cyl(M.iron, 0.095, 0.095, 0.03, dir * 0.38, 3.24, 0, 0, 0, 0, 6);
    W.lights.add({ pos: new THREE.Vector3(x + dir * 0.42, 3.15, z), color: 0xffd6a0, intensity: 2.4, range: 8, radius: 0.12 });
  }
}

function streetDetails(W) {
  const M = W.M;
  const F = new Frame(W.batch);
  // manholes
  const art = C.manhole();
  const mm = std({ map: art.map, bumpMap: art.bump, bumpScale: 2.5, roughness: 0.28, metalness: 0.75, envMapIntensity: 0.9 }, { wet: 0.35, grime: 0.2, ao: 0 });
  for (const [x, z, r] of [[0.55, -0.6, 0.36], [-1.1, -17.4, 0.36], [0.85, -34, 0.3], [-0.35, -50.5, 0.36], [1.5, -21.5, 0.22]]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), mm);
    m.rotation.set(-Math.PI / 2, 0, rand(0, 6));
    m.position.set(x, 0.006, z);
    m.layers.set(1);
    W.scene.add(m);
    if (z === -17.4) W.steam.push({ pos: new THREE.Vector3(x, 0.03, z), rate: 1.0, size: 0.55, rise: 0.45, tint: 0xc8c0d0 });
  }
  // drain grates in the gutters
  for (let z = 7; z > -66; z -= 7.5) {
    for (const x of [-2.62, 2.62]) {
      const zz = z + rand(-1, 1);
      F.box(M.rubber, 0.26, 0.006, 0.7, x, 0.003, zz);
      for (let k = 0; k < 12; k++) F.box(M.steel, 0.24, 0.012, 0.022, x, 0.008, zz - 0.32 + k * 0.058);
      F.box(M.steel, 0.025, 0.014, 0.72, x - 0.13, 0.008, zz);
      F.box(M.steel, 0.025, 0.014, 0.72, x + 0.13, 0.008, zz);
    }
  }
  litter(W);
  // loose street furniture
  P.cone(W, Frame.at(W.batch, 2.72, 0, -12.3, 0.4));
  P.cone(W, Frame.at(W.batch, 2.5, 0, -12.9, 1.1));
  P.cone(W, Frame.at(W.batch, -2.9, 0, -57.4, 0.4));
  P.standSign(W, Frame.at(W.batch, 2.95, 0, -3.1, -0.35), { text: '生ビール', sub: '一杯 ¥290', bg: '#fff0c0', fg: '#b3121b' });
  P.standSign(W, Frame.at(W.batch, -3.1, 0, -15.1, 0.3), { text: 'BAR九龍', sub: '4F', bg: '#16101c', fg: '#ff5fd0' });
  P.standSign(W, Frame.at(W.batch, 3.05, 0, -33.6, -0.2), { text: '麻雀', sub: '朝まで', bg: '#0f5f45', fg: '#fff4c0' });
  // a time-trial machine propped against the shutter near the end of the street
  P.spareDraw();
  triathlonBike(W, Frame.at(W.batch, -3.75, 0, -60.2, Math.PI / 2));
}

function litter(W) {
  const M = W.M;
  const scatterX = () => (chance(0.82) ? (chance(0.5) ? 1 : -1) * (2.35 + Math.pow(rand(0, 1), 0.7) * 1.4) : rand(-2.4, 2.4));
  const dummy = new THREE.Object3D();
  const make = (geo, mat, n, fn) => {
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) {
      dummy.scale.set(1, 1, 1);
      fn(dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    W.scene.add(mesh);
  };
  // cigarette butts
  make(new THREE.CylinderGeometry(0.0042, 0.0042, 0.032, 6), M.plasticWhite, 420, (d) => {
    d.position.set(scatterX(), 0.006, rand(-70, 12));
    d.rotation.set(Math.PI / 2, 0, rand(0, 6.3));
  });
  // paper scraps and flyers
  const paper = new THREE.PlaneGeometry(0.1, 0.14, 4, 4);
  const pp = paper.attributes.position;
  for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getX(i) * 60) * 0.004 + Math.cos(pp.getY(i) * 47) * 0.005);
  paper.computeVertexNormals();
  const flyer = std({ map: C.poster(), side: THREE.DoubleSide, roughness: 0.4 }, { wet: 0.6, grime: 0.5, ao: 0 });
  make(paper, flyer, 60, (d) => {
    d.position.set(scatterX(), 0.012, rand(-68, 10));
    d.rotation.set(-Math.PI / 2 + rand(-0.06, 0.06), 0, rand(0, 6.3));
    d.scale.setScalar(rand(0.6, 1.3));
  });
  // fallen leaves
  const dead = std({ color: 0x6a4210, side: THREE.DoubleSide, roughness: 0.35 }, { wet: 0.7, grime: 0.3, ao: 0 });
  make(P.leafGeometry(), dead, 380, (d) => {
    d.position.set(scatterX(), 0.008, rand(-70, 12));
    d.rotation.set(-Math.PI / 2 + rand(-0.2, 0.2), 0, rand(0, 6.3));
    d.scale.setScalar(rand(0.4, 1));
  });
  // grit and pebbles
  make(new THREE.DodecahedronGeometry(0.012, 0), M.concreteDark, 700, (d) => {
    const s = chance(0.5) ? 1 : -1;
    d.position.set(s * (chance(0.5) ? rand(2.65, 2.85) : rand(3.4, 3.95)), 0.004, rand(-70, 12));
    d.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    d.scale.set(rand(0.4, 1.6), rand(0.3, 0.8), rand(0.4, 1.6));
  });
  // crushed cans
  make(new THREE.CylinderGeometry(0.033, 0.033, 0.11, 12), M.alu, 18, (d) => {
    d.position.set(scatterX(), 0.025, rand(-66, 8));
    d.rotation.set(Math.PI / 2, 0, rand(0, 6.3));
    d.scale.set(1, rand(0.7, 1), 0.7);
  });
}

/** What you see behind you and past the far crossing. */
function closingWalls(W) {
  const M = W.M;
  const faces = [
    // behind the starting point
    { x: -5.5, z: 24, ry: Math.PI, w: 7, h: 17, wall: 'tileBeige' },
    { x: 1.5, z: 25.5, ry: Math.PI, w: 7, h: 22, wall: 'concrete' },
    { x: 8, z: 24, ry: Math.PI, w: 6, h: 14, wall: 'tileBrown' },
    // far side of the cross street, flanking the view to the towers
    { x: -11, z: -94, ry: 0, w: 9, h: 15, wall: 'tileDark' },
    { x: 12, z: -95, ry: 0, w: 10, h: 13, wall: 'concrete' },
    { x: -22, z: -92, ry: 0, w: 11, h: 20, wall: 'tileBrown' },
    { x: 24, z: -93, ry: 0, w: 12, h: 22, wall: 'tileGreen' },
    { x: -10.5, z: -73.2, ry: 0, w: 7, h: 0, wall: 'concrete' },
  ];
  for (const f of faces) {
    if (!f.h) continue;
    const F = Frame.at(W.batch, f.x, 0, f.z, f.ry);
    F.box(M[f.wall], f.w, f.h, 3, 0, f.h / 2, -1.7);
    for (let y = 4; y < f.h - 1.5; y += 2.9) {
      F.box(M.concreteDark, f.w, 0.12, 0.2, 0, y - 1.05, -0.12);
      for (let x = -f.w / 2 + 1.1; x < f.w / 2 - 0.6; x += 1.9) W.windows.add(F, x, y, -0.18, 1.3, 1.35, rand(0, 100), chance(0.5) ? rand(0.3, 1.1) : 0.02);
    }
    F.box(M.glowSoft, f.w * 0.7, 1.6, 0.05, 0, 1.2, -0.17);
    for (let x = -f.w / 2 + 0.4; x < f.w / 2; x += 0.8) F.box(M.iron, 0.06, 2.5, 0.08, x, 1.25, -0.1);
    wallSign(W, F, { x: 0, y: 2.8, z: 0, w: f.w * 0.8, h: 0.75, text: pick(['ドンキ横丁', '深夜薬局', '龍宮城ビル', '串焼き横丁', '質・買取']), light: false });
    for (let i = 0; i < 2; i++) bladeSign(W, F, { x: (i ? 1 : -1) * (f.w / 2 - 0.5), y: rand(6, 9), w: 0.9, h: rand(3, 5.5), off: 0, text: pick(['サウナ', 'カプセル', 'ビリヤード', '整体', '麻雀荘', '焼肉']), light: false });
  }
  // cross street side walls
  const F = new Frame(W.batch);
  F.box(M.concreteDark, 22, 12, 0.5, -15.2, 6, -73.4);
  F.box(M.concreteDark, 22, 12, 0.5, 15.2, 6, -73.4);
  for (const s of [-1, 1]) {
    const f = Frame.at(W.batch, s * 7, 0, -73.8, Math.PI);
    for (let y = 4.2; y < 11; y += 2.9) for (let x = -2; x <= 2; x += 1.9) W.windows.add(f, x, y, 0.02, 1.3, 1.35, rand(0, 100), chance(0.55) ? rand(0.3, 1) : 0.02);
  }
  void randInt;
  void tube;
}

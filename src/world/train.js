// Elevated line across the end of the street, with a commuter train that comes
// through every so often, and umbrellas moving through the crossing below.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Frame } from '../core/build.js';
import * as C from '../core/canvas.js';
import { std } from '../core/materials.js';
import { rand, pick, chance } from '../core/utils.js';
import { rod } from './props.js';
import { makePerson, trainSheet } from './people.js';
import { wallSign, emissiveMat } from './signs.js';

const TRACK_Z = -81;
const DECK_Y = 7.4;

export function buildRailway(W) {
  const M = W.M;
  const F = new Frame(W.batch);
  // deck and plate girders
  F.box(M.concreteDark, 150, 0.45, 5.6, 0, DECK_Y + 0.1, TRACK_Z);
  for (const z of [TRACK_Z + 2.75, TRACK_Z - 2.75]) {
    F.box(M.paintGreen, 150, 1.15, 0.12, 0, DECK_Y - 0.42, z);
    F.box(M.paintGreen, 150, 0.1, 0.36, 0, DECK_Y - 0.98, z);
    F.box(M.paintGreen, 150, 0.1, 0.36, 0, DECK_Y + 0.14, z);
    for (let x = -40; x <= 40; x += 1.25) F.box(M.paintGreen, 0.07, 1.1, 0.24, x, DECK_Y - 0.42, z);
  }
  for (let x = -40; x <= 40; x += 2.5) F.box(M.iron, 0.22, 0.32, 5.4, x, DECK_Y - 0.28, TRACK_Z);
  for (const x of [-30, -18, -6.4, 6.4, 18, 30]) {
    for (const z of [TRACK_Z + 2, TRACK_Z - 2]) {
      F.rbox(M.concrete, 0.8, DECK_Y - 0.9, 0.8, 0.08, x, (DECK_Y - 0.9) / 2, z);
      for (let i = 0; i < 6; i++) F.box(i % 2 ? M.plasticBlack : M.plasticYellow, 0.83, 0.2, 0.83, x, 0.3 + i * 0.2, z);
    }
    F.box(M.concrete, 1.1, 0.4, 5.2, x, DECK_Y - 1.1, TRACK_Z);
  }
  // rails, handrail, overhead wire gantries
  for (const z of [TRACK_Z + 1.5, TRACK_Z + 0.4, TRACK_Z - 0.4, TRACK_Z - 1.5]) F.box(M.steel, 150, 0.09, 0.07, 0, DECK_Y + 0.42, z);
  for (let x = -40; x <= 40; x += 1.5) rod(F, M.iron, [x, DECK_Y + 0.3, TRACK_Z + 2.75], [x, DECK_Y + 1.15, TRACK_Z + 2.75], 0.025);
  rod(F, M.iron, [-60, DECK_Y + 1.15, TRACK_Z + 2.75], [60, DECK_Y + 1.15, TRACK_Z + 2.75], 0.035);
  for (let x = -36; x <= 36; x += 12) {
    for (const z of [TRACK_Z + 2.6, TRACK_Z - 2.6]) rod(F, M.steel, [x, DECK_Y, z], [x, DECK_Y + 5.4, z], 0.07);
    rod(F, M.steel, [x, DECK_Y + 5.3, TRACK_Z + 2.6], [x, DECK_Y + 5.3, TRACK_Z - 2.6], 0.05);
  }
  rod(F, M.rubber, [-70, DECK_Y + 4.8, TRACK_Z], [70, DECK_Y + 4.8, TRACK_Z], 0.012);
  // under-bridge lamps and clearance sign
  for (const x of [-10, -3, 3, 10]) {
    F.box(M.glowAmber, 0.9, 0.06, 0.12, x, DECK_Y - 1.05, TRACK_Z + 0.4);
    W.lights.add({ pos: new THREE.Vector3(x, DECK_Y - 1.35, TRACK_Z + 0.6), color: 0xffa030, intensity: 4.5, range: 10, radius: 0.25, axis: new THREE.Vector3(0.4, 0, 0) });
  }
  wallSign(W, Frame.at(W.batch, 0, 0, TRACK_Z + 2.92), { x: 0, y: DECK_Y - 0.42, z: 0, w: 4.2, h: 0.7, text: '零番街ガード下', sub: '制限高 4.5m', style: { bg: '#103f8a', fg: '#ffffff', accent: '#ffe040' }, intensity: 0.9, light: false });
  train(W);
  pedestrians(W);
}

function train(W) {
  C.trainWindows(); // still drawn so the dice stay in step with everything after
  const winMat = emissiveMat(trainSheet(), 2.0);
  const steel = std({ color: 0xb8bec4, roughness: 0.28, metalness: 0.85 }, { wet: 0.6, grime: 0.3, ao: 0 });
  const stripe = std({ color: 0x1fa05a, roughness: 0.35, emissive: 0x0b4a28, emissiveIntensity: 0.8 }, { wet: 0.4, grime: 0.2, ao: 0 });
  const dark = std({ color: 0x15171a, roughness: 0.5, metalness: 0.5 }, { wet: 0.5, grime: 0.3, ao: 0 });
  const group = new THREE.Group();
  const CAR = 15, N = 7;
  const body = new THREE.BoxGeometry(CAR - 0.5, 2.7, 2.7);
  const winPlane = new THREE.PlaneGeometry(CAR - 1.2, 1.35);
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * CAR;
    const add = (g, m, px, py, pz, ry = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x + px, py, pz);
      mesh.rotation.y = ry;
      group.add(mesh);
    };
    add(body, steel, 0, 1.85, 0);
    add(new THREE.BoxGeometry(CAR - 0.9, 0.22, 2.4), dark, 0, 3.3, 0);
    add(winPlane, winMat, 0, 2.05, 1.356);
    add(winPlane, winMat, 0, 2.05, -1.356, Math.PI);
    add(new THREE.BoxGeometry(CAR - 0.5, 0.2, 2.73), stripe, 0, 1.18, 0);
    add(new THREE.BoxGeometry(CAR - 0.5, 0.07, 2.73), stripe, 0, 2.88, 0);
    add(new THREE.BoxGeometry(CAR - 2.5, 0.45, 2.2), dark, 0, 0.3, 0);
    add(new THREE.BoxGeometry(0.5, 2.3, 2.0), dark, CAR / 2, 1.8, 0);
    for (const bx of [-CAR / 2 + 2, CAR / 2 - 2]) for (const dx of [-0.65, 0.65]) {
      for (const dz of [-0.75, 0.75]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 16), dark);
        w.rotation.x = Math.PI / 2;
        w.position.set(x + bx + dx, 0.18, dz);
        group.add(w);
      }
    }
  }
  const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 13, 10) });
  const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.3, 0.15) });
  const ends = [];
  for (const s of [-1, 1]) for (const dz of [-0.8, 0.8]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), headMat);
    m.position.set(s * ((N * CAR) / 2 - 0.2), 1.0, dz);
    group.add(m);
    ends.push({ m, s });
  }
  group.position.set(-400, DECK_Y + 0.35, TRACK_Z - 0.9);
  group.traverse((o) => (o.frustumCulled = false));
  W.scene.add(group);

  const half = (N * CAR) / 2;
  const speed = 17;
  const state = { start: 14, dir: 1, active: false, x: -400 };
  W.train = state;
  W.animators.push((t) => {
    if (!state.active && t >= state.start) {
      state.active = true;
      state.t0 = t;
      W.events.push({ type: 'train', dir: state.dir });
      ends.forEach(({ m, s }) => (m.material = s === state.dir ? headMat : tailMat));
    }
    if (state.active) {
      state.x = state.dir * (-(half + 75) + (t - state.t0) * speed);
      group.position.x = state.x;
      if (state.x * state.dir > half + 75) {
        state.active = false;
        state.start = t + rand(22, 38);
        state.dir *= -1;
        group.position.x = -400;
      }
    }
    group.visible = state.active;
  });
  W.trainControl = (t, dir) => {
    state.start = t;
    state.active = false;
    if (dir) state.dir = dir;
  };
}

/** Late-night walkers crossing beneath the tracks, most of them under umbrellas. */
function pedestrians(W) {
  const cloth = (color, roughness = 0.78) => std({ color, roughness }, { wet: 0.3, grime: 0.15, ao: 0.35 });
  const coats = [0x1b1e26, 0x2e2a24, 0x222d3c, 0x44161e, 0x38383e, 0x5a5242];
  const trousers = [0x101218, 0x1a1c22, 0x222428];
  const skins = [0, 1, 2];
  const shoe = cloth(0x0b0a0a, 0.3);
  const clear = new THREE.MeshStandardMaterial({ color: 0xcfe4f0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 });
  const rib = std({ color: 0xaab0b6, roughness: 0.3, metalness: 0.8 }, { wet: 0, grime: 0, ao: 0 });
  const bag = new THREE.CapsuleGeometry(0.06, 0.18, 6, 12).scale(0.9, 1, 2.1).translate(0, 0.88, 0);

  const domeG = new THREE.SphereGeometry(0.62, 32, 8, 0, Math.PI * 2, 0, Math.PI * 0.3).translate(0, 0.12, 0);
  const frameG = mergeGeometries([
    new THREE.CylinderGeometry(0.007, 0.007, 0.74, 8).translate(0, 0.37, 0),
    new THREE.TorusGeometry(0.62 * Math.sin(Math.PI * 0.3), 0.005, 4, 48).rotateX(Math.PI / 2).translate(0, 0.12 + 0.62 * Math.cos(Math.PI * 0.3), 0),
    // four arcs over the crown make eight ribs
    ...[0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.622, 0.0035, 4, 20, Math.PI * 0.6).rotateZ(Math.PI * 0.2).rotateY((k / 4) * Math.PI).translate(0, 0.12, 0)),
    new THREE.CylinderGeometry(0.004, 0.009, 0.08, 8).translate(0, 0.77, 0),
  ]);

  const people = [];
  for (let i = 0; i < 11; i++) {
    const coat = pick(coats);
    const legColor = pick(trousers);
    const skin = pick(skins);
    const longCoat = chance(0.55);
    const female = chance(0.4);
    const rig = makePerson({
      lod: 0, female, skin, top: coat, bottom: legColor, seed: 50 + i,
      outfit: longCoat ? 'coat' : female ? 'dress' : i % 2 ? 'hoodie' : 'suit',
      hairStyle: female ? (i % 3 ? 'long' : 'bob') : i % 2 ? 'crop' : 'short',
    });
    const g = rig.group;
    const part = (geo, mat, parent = g, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const joint = (parent, x, y, z) => {
      const j = new THREE.Group();
      j.position.set(x, y, z);
      parent.add(j);
      return j;
    };
    const open = i % 4 !== 3;
    const legs = rig.legs.map((l) => ({ top: l.hip, knee: l.knee }));
    const arms = rig.arms.map((a) => ({ top: a.shoulder, elbow: a.elbow, holds: open && a.s > 0 }));
    if (chance(0.4)) part(bag, shoe, g, -0.29, 0, -0.02);
    if (open) {
      const u = joint(g, 0.18, 1.19, 0.31);
      u.rotation.set(-0.28, 0, 0.1);
      part(frameG, rib, u);
      part(domeG, i % 3 === 0 ? pick([W.M.plasticBlack, W.M.plasticRed, W.M.plasticBlue]) : clear, u);
    }
    g.scale.setScalar(rand(0.93, 1.05));
    W.scene.add(g);
    const dir = i % 2 ? 1 : -1;
    people.push({ g, legs, arms, dir, speed: rand(0.75, 1.25), x: rand(-18, 18), z: rand(-77.5, -74.8), ph: rand(0, 6) });
  }
  W.people = people;
  W.animators.push((t, dt, camera) => {
    for (const p of people) {
      const x = ((((p.x + t * p.speed * p.dir + 18) % 36) + 36) % 36) - 18;
      // too far to make out through the rain
      p.g.visible = Math.hypot(camera.position.x - x, camera.position.z - p.z) < 62;
      if (!p.g.visible) continue;
      const w = t * p.speed * 4.5 + p.ph;
      p.g.position.set(x, (Math.abs(Math.cos(w)) - 0.6) * 0.035 + 0.012, p.z);
      p.g.rotation.set(0.035, (p.dir * Math.PI) / 2, Math.sin(w) * 0.018, 'YXZ');
      p.legs.forEach((leg, i) => {
        const a = w + i * Math.PI;
        leg.top.rotation.x = -Math.sin(a) * 0.4;
        // the knee folds while the foot swings through
        leg.knee.rotation.x = 0.06 + Math.pow(Math.max(0, Math.cos(a)), 2) * 0.95;
      });
      p.arms.forEach((arm, i) => {
        if (arm.holds) {
          arm.top.rotation.x = -0.28;
          arm.elbow.rotation.x = -1.55;
        } else {
          const swing = Math.sin(w + i * Math.PI);
          arm.top.rotation.x = swing * 0.28;
          arm.elbow.rotation.x = -0.2 - Math.max(0, -swing) * 0.3;
        }
      });
    }
  });
}

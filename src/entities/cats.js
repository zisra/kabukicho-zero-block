// Stray cat behaviour: gait with planted feet (two-bone IK), sitting, loafing,
// sniffing, watching you, blinking and meowing.
import * as THREE from 'three';
import { createCat, REST, BONES } from './catModel.js';
import { clamp, damp, lerp, rand, noise1, smoothstep } from '../core/utils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const JOINTS = Object.keys(REST);

function poseFrom(overrides) {
  const out = {};
  for (const j of JOINTS) out[j] = V(...(overrides[j] || REST[j]));
  return out;
}

function mirrored(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (k.endsWith('*')) {
      const n = k.slice(0, -1);
      out[`${n}L`] = v;
      out[`${n}R`] = [-v[0], v[1], v[2]];
    } else out[k] = v;
  }
  return out;
}

const POSES = {
  stand: poseFrom({}),
  sit: poseFrom(mirrored({
    hips: [0, 0.082, -0.095], spine: [0, 0.14, -0.05], chest: [0, 0.212, 0.0], neck: [0, 0.268, 0.035], head: [0, 0.338, 0.075],
    t0: [0, 0.052, -0.13], t1: [0.05, 0.026, -0.158], t2: [0.105, 0.022, -0.125], t3: [0.128, 0.021, -0.07],
    t4: [0.125, 0.021, -0.012], t5: [0.102, 0.022, 0.042], t6: [0.065, 0.024, 0.078],
    'fs*': [0.04, 0.198, 0.032], 'fe*': [0.044, 0.115, 0.022], 'fw*': [0.038, 0.042, 0.052], 'fp*': [0.037, 0.014, 0.076],
    'bh*': [0.052, 0.082, -0.095], 'bk*': [0.082, 0.098, -0.002], 'ba*': [0.074, 0.026, -0.082], 'bp*': [0.076, 0.014, -0.025],
  })),
  loaf: poseFrom(mirrored({
    hips: [0, 0.085, -0.12], spine: [0, 0.096, -0.025], chest: [0, 0.1, 0.07], neck: [0, 0.128, 0.118], head: [0, 0.196, 0.16],
    t0: [0, 0.062, -0.168], t1: [0.055, 0.028, -0.19], t2: [0.108, 0.023, -0.155], t3: [0.128, 0.022, -0.098],
    t4: [0.125, 0.022, -0.038], t5: [0.108, 0.022, 0.018], t6: [0.078, 0.025, 0.06],
    'fs*': [0.04, 0.08, 0.09], 'fe*': [0.062, 0.032, 0.05], 'fw*': [0.038, 0.022, 0.112], 'fp*': [0.022, 0.018, 0.14],
    'bh*': [0.048, 0.078, -0.12], 'bk*': [0.08, 0.062, -0.05], 'ba*': [0.078, 0.024, -0.13], 'bp*': [0.078, 0.015, -0.075],
  })),
};

const len = (a, b) => V(...REST[a]).distanceTo(V(...REST[b]));

/** Two-bone IK: returns the middle joint, bent towards `pole`. */
function ik(a, c, l1, l2, pole, out) {
  const dir = c.clone().sub(a);
  const d = clamp(dir.length(), Math.abs(l1 - l2) + 0.002, l1 + l2 - 0.001);
  dir.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  const perp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return out.copy(a).addScaledVector(dir, x).addScaledVector(perp, h);
}

const LEGS = [
  { front: true, k: 'L', off: 0.25 },
  { front: true, k: 'R', off: 0.75 },
  { front: false, k: 'L', off: 0.0 },
  { front: false, k: 'R', off: 0.5 },
];
const STRIDE = 0.2;
const DUTY = 0.64;

export class Cat {
  constructor(W, { coat, pos, heading = 0, behaviour, path, scale = 1, voice = 1, seed }) {
    this.model = createCat(coat, seed);
    this.group = this.model.group;
    this.group.position.copy(pos);
    this.group.rotation.y = heading;
    this.group.scale.setScalar(scale);
    this.heading = heading;
    this.behaviour = behaviour;
    this.path = path;
    this.voice = voice;
    this.lodBias = 0;
    this.joints = poseFrom({});
    this.pose = { sit: behaviour === 'sit' ? 1 : 0, loaf: behaviour === 'loaf' ? 1 : 0, eat: 0 };
    this.target = { ...this.pose };
    this.phase = rand(0, 1);
    this.speed = 0;
    this.walkAmt = 0;
    this.headYaw = 0;
    this.headPitch = 0;
    this.t0 = rand(0, 100);
    this.blink = 0;
    this.nextBlink = rand(1, 4);
    this.nextMeow = rand(6, 14);
    this.wp = 0;
    this.state = 'idle';
    this.timer = rand(1, 3);
    this.W = W;
    W.scene.add(this.group);
    W.cats.push(this);
  }

  worldHead(out = new THREE.Vector3()) {
    return out.copy(this.joints.head).applyMatrix4(this.group.matrixWorld);
  }

  meow() {
    this.W.events.push({ type: 'meow', pos: this.worldHead(), pitch: this.voice });
    this.mouthOpen = 0.6;
  }

  think(t, dt, camera) {
    const p = this.group.position;
    const camD = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
    this.camD = camD;
    this.speed = 0;
    if (this.behaviour === 'walker') {
      this.timer -= dt;
      if (this.state === 'idle') {
        if (this.timer < 0) this.state = 'walk';
      } else {
        const goal = this.path[this.wp];
        const dx = goal[0] - p.x, dz = goal[1] - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.12) {
          this.wp = (this.wp + 1) % this.path.length;
          if (goal[2]) {
            this.state = 'idle';
            this.timer = goal[2];
          }
        } else this.steer(dx, dz, d, 0.34, dt);
      }
      this.target.sit = this.state === 'idle' && this.timer > 0.8 ? 1 : 0;
      this.target.loaf = 0;
    } else if (this.behaviour === 'crosser') {
      // waits, then trots across your path as you approach
      if (this.state === 'idle') {
        this.target.sit = 1;
        if (camD < 8.5 && camera.position.z > p.z) {
          this.state = 'rise';
          this.timer = 0.5;
          this.meow();
        }
      } else if (this.state === 'rise') {
        this.target.sit = 0;
        this.timer -= dt;
        if (this.timer < 0) this.state = 'walk';
      } else if (this.state === 'walk') {
        const goal = this.path[this.wp];
        const dx = goal[0] - p.x, dz = goal[1] - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.12) {
          if (this.wp < this.path.length - 1) this.wp++;
          else {
            this.state = 'rest';
            this.timer = 22;
          }
        } else this.steer(dx, dz, d, 0.5, dt);
      } else {
        this.target.sit = 1;
        this.timer -= dt;
        // wander back once you have gone
        if (this.timer < 0 && camD > 12) {
          this.path.reverse();
          this.wp = 1;
          this.state = 'rise';
          this.timer = 0.5;
        }
      }
    } else if (this.behaviour === 'sit') {
      this.target.sit = 1;
    } else if (this.behaviour === 'loaf') {
      this.target.loaf = 1;
    } else if (this.behaviour === 'eat') {
      const looking = camD < 1.6 || (t + this.t0) % 13 > 10;
      this.target.eat = looking ? 0 : 1;
    }
    this.nextMeow -= dt;
    if (camD < 3.4 && this.nextMeow < 0 && this.behaviour !== 'eat') {
      this.meow();
      this.nextMeow = rand(7, 15);
    }
  }

  steer(dx, dz, d, speed, dt) {
    const want = Math.atan2(dx, dz);
    let diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += clamp(diff, -2.6 * dt, 2.6 * dt);
    if (this.pose.sit > 0.15) return;
    this.speed = speed * clamp(1 - Math.abs(diff) * 0.55, 0.25, 1);
    const step = Math.min(d, this.speed * dt);
    this.group.position.x += Math.sin(this.heading) * step;
    this.group.position.z += Math.cos(this.heading) * step;
  }

  update(t, dt, camera) {
    this.think(t, dt, camera);
    // a longer lens deserves more detail
    this.lodDistance = (this.camD + this.lodBias) * Math.min(1, camera.fov / 55);
    this.model.setLod(this.lodDistance);
    this.group.rotation.y = this.heading;
    for (const k of Object.keys(this.pose)) this.pose[k] = damp(this.pose[k], this.target[k] || 0, 4.5, dt);
    this.walkAmt = damp(this.walkAmt, this.speed > 0.02 ? 1 : 0, 7, dt);
    const scale = this.group.scale.x;
    if (this.speed > 0) this.phase = (this.phase + (this.speed * dt * DUTY) / (STRIDE * scale)) % 1;

    const J = this.joints;
    const { sit, loaf, eat } = this.pose;
    for (const j of JOINTS) {
      J[j].copy(POSES.stand[j]);
      if (sit > 0.001) J[j].lerp(POSES.sit[j], smoothstep(0, 1, sit));
      if (loaf > 0.001) J[j].lerp(POSES.loaf[j], smoothstep(0, 1, loaf));
    }
    const tt = t + this.t0;
    const w = this.walkAmt;
    const ph = this.phase * Math.PI * 2;

    if (w > 0.001) {
      const bob = Math.sin(ph * 2) * 0.0055 * w;
      const sway = Math.sin(ph) * 0.007 * w;
      for (const j of ['hips', 'bhL', 'bhR', 't0']) {
        J[j].y += Math.sin(ph * 2) * 0.006 * w - 0.006 * w;
        J[j].x += sway;
      }
      J.spine.x += sway * 0.3;
      J.spine.y += bob * 0.4 - 0.006 * w;
      for (const j of ['chest', 'fsL', 'fsR']) {
        J[j].y += Math.sin(ph * 2 + 1.6) * 0.0055 * w - 0.006 * w;
        J[j].x -= sway * 0.7;
      }
      J.neck.y += bob * 0.4 - 0.012 * w;
      J.head.y += bob * 0.25 - 0.022 * w;
      J.head.z += 0.012 * w;
      J.fsL.z += Math.sin(ph + Math.PI * 0.5) * 0.012 * w;
      J.fsR.z -= Math.sin(ph + Math.PI * 0.5) * 0.012 * w;
      for (const leg of LEGS) {
        const p = (this.phase + leg.off) % 1;
        let z, y = 0, lift = 0;
        if (p < DUTY) z = STRIDE * (0.5 - p / DUTY);
        else {
          const s = (p - DUTY) / (1 - DUTY);
          z = STRIDE * (-0.5 + smoothstep(0, 1, s));
          lift = Math.sin(Math.PI * s);
          y = lift * 0.032;
        }
        const k = leg.k;
        const n = leg.front ? ['fs', 'fe', 'fw', 'fp'] : ['bh', 'bk', 'ba', 'bp'];
        const [A, B, C, D] = n.map((x) => x + k);
        const paw = V(...REST[D]);
        paw.z += z * w + (leg.front ? -0.012 : 0.005);
        paw.y += y * w;
        const ankle = V(...REST[C]).sub(V(...REST[D])).add(paw);
        if (leg.front) {
          ankle.z -= lift * 0.02;
          ankle.y -= lift * 0.004;
          paw.y -= lift * 0.012;
          paw.z -= lift * 0.025;
        } else {
          ankle.z -= lift * 0.006;
          ankle.y += lift * 0.01;
        }
        const mid = ik(J[A], ankle, len(A, B) * 1.03, len(B, C) * 1.03, V(0, 0, leg.front ? -1 : 1), V(0, 0, 0));
        J[B].lerp(mid, w);
        J[C].lerp(ankle, w);
        J[D].lerp(paw, w);
      }
    }
    // breathing
    const br = Math.sin(tt * (loaf > 0.5 ? 2.1 : 2.8)) * 0.0016;
    J.chest.y += br;
    J.spine.y += br * 0.7;
    // sniffing at the ground
    if (eat > 0.001) {
      const e = smoothstep(0, 1, eat);
      J.chest.y -= 0.022 * e;
      J.fsL.y -= 0.02 * e;
      J.fsR.y -= 0.02 * e;
      for (const k of ['L', 'R']) ik(J[`fs${k}`], J[`fw${k}`], len(`fs${k}`, `fe${k}`), len(`fe${k}`, `fw${k}`), V(0, 0, -1), J[`fe${k}`]);
      J.neck.lerp(V(0, 0.186, 0.15), e);
      J.head.lerp(V(0, 0.108 + Math.abs(Math.sin(tt * 7)) * 0.007, 0.21), e);
    }
    // tail: carried high on the move, idle flick when resting
    const tailRest = Math.max(sit, loaf);
    const names = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];
    if (w > 0.01) {
      const high = [[0, 0, 0], [0, 0.04, -0.04], [0, 0.092, -0.062], [0, 0.148, -0.07], [0, 0.202, -0.064], [0, 0.248, -0.045], [0, 0.28, -0.015]];
      for (let i = 1; i < 7; i++) J[names[i]].lerp(V(J.t0.x + high[i][0], J.t0.y + high[i][1], J.t0.z + high[i][2]), w);
    }
    for (let i = 1; i < 7; i++) {
      const u = i / 6;
      J[names[i]].x += Math.sin(tt * 2.2 - i * 0.7) * 0.014 * u * (1 - tailRest) + noise1(tt * 0.7 + i * 0.12) * 0.012 * u;
      if (i > 4 && tailRest > 0.5) J[names[i]].y += Math.max(0, noise1(tt * 0.9) - 0.25) * 0.07 * (i - 4) * Math.abs(Math.sin(tt * 5));
    }

    // head tracking
    this.group.updateMatrixWorld();
    const local = this.group.worldToLocal(camera.position.clone()).sub(J.head);
    let yaw = Math.atan2(local.x, local.z);
    let pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
    const attentive = this.camD < 7 && Math.abs(yaw) < 2.0 && eat < 0.5;
    if (!attentive) {
      yaw = noise1(tt * 0.23) * 0.7 * (1 - w * 0.7);
      pitch = noise1(tt * 0.31 + 9) * 0.18;
    }
    yaw = clamp(yaw, -1.15, 1.15);
    pitch = clamp(pitch, -0.35, 0.72) * (1 - eat) - eat * 0.75;
    this.headYaw = damp(this.headYaw, yaw * (1 - eat * 0.8), 3.4, dt);
    this.headPitch = damp(this.headPitch, pitch, 3.4, dt);
    // swing the neck part of the way
    const neckOff = J.head.clone().sub(J.neck).applyAxisAngle(V(0, 1, 0), this.headYaw * 0.35);
    J.head.copy(J.neck).add(neckOff);

    // write bones
    const bones = this.model.bones;
    const q = new THREE.Quaternion();
    for (let i = 0; i < BONES.length; i++) {
      const [a, b] = BONES[i];
      const bone = bones[i];
      bone.position.copy(J[a]);
      if (a === 'head') {
        const meow = this.mouthOpen > 0 ? Math.sin((this.mouthOpen / 0.6) * Math.PI) : 0;
        bone.quaternion.setFromEuler(new THREE.Euler(-this.headPitch - meow * 0.22, this.headYaw, noise1(tt * 0.4 + 4) * 0.09, 'YXZ'));
        continue;
      }
      const rd = V(...REST[b]).sub(V(...REST[a])).normalize();
      const pd = J[b].clone().sub(J[a]);
      const l = pd.length();
      pd.divideScalar(l || 1);
      bone.quaternion.copy(q.setFromUnitVectors(rd, pd));
    }
    if (this.mouthOpen > 0) this.mouthOpen -= dt;

    // blinking, pupils widen in shadow
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blink = 0.22;
      this.nextBlink = rand(2.2, 7);
    }
    let lid = 1;
    if (this.blink > 0) {
      this.blink -= dt;
      lid = 1 - Math.sin(clamp(1 - this.blink / 0.22, 0, 1) * Math.PI) * 0.94;
    }
    if (loaf > 0.5 && Math.sin(tt * 0.37) > 0.35) lid *= 0.14;
    for (const e of this.model.eyes) e.scale.y = e.geometry.type === 'TorusGeometry' ? 0.72 * lid : 0.82 * lid;
    this.model.pupil.value = lerp(0.2, 0.46, noise1(tt * 0.2) * 0.5 + 0.5);
    this.purring = this.camD < 2.2 && (sit > 0.7 || loaf > 0.7);
  }
}

export function populateCats(W) {
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  // ginger tom that crosses in front of you near the gate
  new Cat(W, { coat: 'ginger', pos: P(-2.45, 0, -4.6), heading: 1.1, behaviour: 'crosser', path: [[-2.45, -4.6], [-0.7, -4.9], [1.2, -5.8], [2.35, -6.9]], scale: 1.05, voice: 0.85, seed: 1.3 });
  // black cat keeping watch from the beer crates by the vending machines
  const c = W.points.crateTop;
  new Cat(W, { coat: 'black', pos: P(c.x + 0.02, c.y, c.z), heading: 1.15, behaviour: 'sit', voice: 1.1, scale: 0.98 });
  // calico waiting at the sushi door for scraps
  new Cat(W, { coat: 'calico', pos: P(-3.0, 0, -21.05), heading: 0.62, behaviour: 'sit', voice: 1.3, seed: 4.2 });
  // tabby going through the refuse
  new Cat(W, { coat: 'tabby', pos: P(2.75, 0, -24.35), heading: 2.9, behaviour: 'eat', voice: 1.0, seed: 7.7 });
  // tuxedo loafing on a box in the alley
  new Cat(W, { coat: 'tuxedo', pos: P(-5.05, 0, -29.55), heading: 0.42, behaviour: 'loaf', voice: 0.9 });
  // two on patrol
  new Cat(W, { coat: 'tabby', pos: P(-2.2, 0, -33), heading: Math.PI, behaviour: 'walker', path: [[-2.5, -39, 0], [-1.4, -45, 6], [-2.7, -52, 0], [-2.9, -43, 0], [-2.2, -33, 5]], voice: 1.2, seed: 2.9, scale: 0.92 });
  new Cat(W, { coat: 'ginger', pos: P(2.35, 0, -13), heading: Math.PI, behaviour: 'walker', path: [[2.2, -17, 4], [0.6, -21, 0], [-2.0, -26, 7], [0.8, -22, 0], [2.4, -14, 6]], voice: 1.35, seed: 8.8, scale: 0.86 });
}

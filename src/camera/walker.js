// The person holding the camera: a guided stroll that looks around like a real
// person would, or free walking with mouse and keys. Footfalls, sway, breathing
// and hand tremor are all layered on top.
import * as THREE from 'three';
import { clamp, damp, fbm1, noise1, lerp, smoothstep } from '../core/utils.js';

const EYE = 1.6;

// Where you can walk, as [minX, maxX, minZ, maxZ]. Beyond these the illusion
// breaks: props fill the lens, the alley ends in a flat wall, and under the
// tracks you can get behind the buildings into empty black.
const WALKABLE = [
  [-2.3, 2.3, -69, 8], // the street, a step back from the shopfronts
  [-4.4, -2.0, -29.4, -28.4], // a few paces into the alley
];
const CAT_SPACE = 0.75;

// [seconds, [x, z], [lookX, lookY, lookZ], zoom 0..1, lens height]
// Zoom and height are for the moments when you crouch to film something small.
const TOUR = [
  [0, [0.25, 6.6], [-0.1, 12, -24]],
  [5.5, [0.2, 5.7], [-3.5, 28, -20]], // up into the glass
  [11, [0.15, 4.3], [2.5, 38, -15]],
  [15.5, [1.15, 3.15], [3.15, 0.5, 2.6], 0.15, 1.2], // the bike
  [20, [1.75, 3.6], [3.12, 0.68, 2.85], 0.35, 1.05],
  [24, [-0.15, -2.2], [-0.5, 0.35, -6.0], 0.2, 1.35],
  [28, [0.15, -3.9], [1.9, 0.5, -7.0]],
  [32, [-0.5, -5.4], [3.9, 1.7, -7.4]],
  [37, [0.35, -8.6], [-4.0, 1.9, -9.0]],
  [42, [0.1, -10.4], [-4.1, 1.5, -10.2]],
  [47, [-0.1, -13.2], [1.6, 7, -22]],
  [52.5, [-0.4, -15.0], [3.5, 32, -28]], // the spiral gardens
  [59, [-0.9, -16.8], [4.2, 2.6, -19.2]],
  [64, [-0.5, -18.2], [4.1, 2.0, -19.4]],
  [69, [0.2, -19.3], [-3.9, 1.7, -22.4]],
  [75, [-1.35, -20.0], [-3.1, 0.35, -21.2], 0.2, 1.2],
  [80.5, [-1.6, -20.55], [-3.05, 0.3, -21.15], 0.4, 0.88],
  [86, [-1.2, -22.4], [-4.7, 1.45, -22.2]],
  [93, [-1.35, -24.0], [-5.0, 1.3, -24.6]],
  [98, [0.55, -23.8], [2.9, 0.2, -24.2], 0.35, 1.15],
  [103, [0.9, -25.4], [2.8, 0.22, -24.2], 0.5, 0.95],
  [108, [-1.3, -28.4], [-6.0, 0.9, -28.9]],
  [114, [-2.75, -28.95], [-5.15, 0.2, -29.5], 0.35, 1.05],
  [120, [-0.3, -31.6], [-4.0, 3.0, -37]],
  [126, [0.0, -33.6], [-0.5, 46, -47]], // straight up at the ring
  [133, [0.3, -37.5], [-1.6, 0.5, -44]],
  [138, [0.35, -42.5], [1.2, 5.0, -56]],
  [145, [0.2, -50], [1.0, 27, -92]],
  [153, [0.1, -58], [2.2, 17.0, -91]],
  [160, [0.0, -63.5], [-4, 8.5, -81]],
  [167, [0.0, -65.5], [-18, 52, -140]],
  [174, [0.1, -66], [20, 56, -130]],
  [180, [0.4, -63], [6, 7, -66]],
  [188, [0.6, -54], [-1.2, 10, -30]],
  [200, [-0.3, -38], [1.5, 15, -18]],
  [210, [0.4, -25], [-2, 1.9, -8]],
  [222, [-0.1, -10], [0.3, 28, 32]], // the standing ring behind you
  [231, [0.6, 0.5], [2.0, 17, 24]],
  [238, [0.9, 6.0], [-1.0, 5.0, 14]],
  [245, [0.5, 7.6], [-3.5, 2.5, -2]],
  [251, [0.25, 6.6], [-0.1, 12, -24]],
];
export const TOUR_LENGTH = TOUR[TOUR.length - 1][0];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Monotone-ish Hermite across uneven key times. */
function sample(time) {
  const n = TOUR.length;
  const t = ((time % TOUR_LENGTH) + TOUR_LENGTH) % TOUR_LENGTH;
  let i = 0;
  while (i < n - 2 && TOUR[i + 1][0] <= t) i++;
  const a = TOUR[i], b = TOUR[i + 1];
  const u = (t - a[0]) / (b[0] - a[0]);
  const prev = TOUR[i - 1] || TOUR[n - 2];
  const next = TOUR[i + 2] || TOUR[1];
  // ease between linear and smooth so the walker slows at points of interest
  const s = lerp(u, u * u * (3 - 2 * u), 0.55);
  const x = catmull(prev[1][0], a[1][0], b[1][0], next[1][0], s);
  const z = catmull(prev[1][1], a[1][1], b[1][1], next[1][1], s);
  const g = smoothstep(0, 0.75, u);
  const look = [0, 1, 2].map((k) => lerp(a[2][k], b[2][k], g));
  const zoom = lerp(a[3] ?? 0, b[3] ?? 0, g);
  const height = lerp(a[4] ?? EYE, b[4] ?? EYE, g);
  return { x, z, look, zoom, height };
}

export class Walker {
  constructor(camera, dom, W) {
    this.camera = camera;
    this.dom = dom;
    this.W = W;
    this.mode = 'tour';
    this.tourTime = 0;
    this.pos = new THREE.Vector3(0.25, EYE, 6.6);
    this.vel = new THREE.Vector2();
    this.yaw = 0;
    this.pitch = 0.08;
    this.tYaw = 0;
    this.tPitch = 0.08;
    this.lookOffset = { yaw: 0, pitch: 0 };
    this.bob = 0;
    this.speed = 0;
    this.focus = 14;
    this.keys = new Set();
    this.dragging = false;
    this.onMode = null;
    this.onStep = null;
    this.baseFov = 60;
    this.zoom = 0;
    this.eye = EYE;
    this.tourZoom = 0;
    this.bind();
    const s = sample(0);
    const a = this.angles(s.x, s.z, s.look);
    this.yaw = this.tYaw = a.yaw;
    this.pitch = this.tPitch = a.pitch;
  }

  bind() {
    const moveKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey) this.toggleFly();
      if (e.code === 'Space' && this.flying) e.preventDefault();
      if (moveKeys.includes(e.code)) {
        e.preventDefault();
        this.setMode('free');
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    this.dom.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragDist = 0;
    });
    addEventListener('pointerup', (e) => {
      if (this.dragging && this.dragDist < 5 && e.pointerType === 'mouse' && this.dom.requestPointerLock) {
        try {
          const r = this.dom.requestPointerLock();
          if (r && r.catch) r.catch(() => {});
        } catch {
          /* not available in this frame */
        }
      }
      this.dragging = false;
    });
    addEventListener('pointermove', (e) => {
      const locked = document.pointerLockElement === this.dom;
      let dx = 0, dy = 0;
      if (locked) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (this.dragging) {
        dx = e.clientX - this.lastX;
        dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.dragDist += Math.abs(dx) + Math.abs(dy);
      } else return;
      const k = locked ? 0.0021 : 0.0034;
      if (this.mode === 'free') {
        this.tYaw -= dx * k;
        this.tPitch = clamp(this.tPitch - dy * k, this.flying ? -1.5 : -1.15, 1.3);
      } else {
        // glance around without leaving the guided walk
        this.lookOffset.yaw = clamp(this.lookOffset.yaw - dx * k, -2.4, 2.4);
        this.lookOffset.pitch = clamp(this.lookOffset.pitch - dy * k, -0.9, 0.9);
        this.lastLook = performance.now();
      }
    });
    this.dom.addEventListener('wheel', (e) => {
      this.zoom = clamp(this.zoom - e.deltaY * 0.001, 0, 1);
      e.preventDefault();
    }, { passive: false });
  }

  /** F takes off to a lookout above the street; F again comes back down. */
  toggleFly() {
    this.setMode('free');
    this.flying = !this.flying;
    this.rising = this.flying;
    this.landing = !this.flying;
    this.vel.set(0, 0);
    this.tPitch = this.flying ? -0.6 : 0;
  }

  setMode(mode) {
    if (mode === this.mode) return;
    if (mode === 'tour') this.flying = this.rising = this.landing = false;
    if (mode === 'free') {
      this.tYaw = this.yaw;
      this.tPitch = this.pitch;
      this.lookOffset.yaw = this.lookOffset.pitch = 0;
    } else {
      // resume the tour from the closest point
      let best = 0, bd = 1e9;
      for (let t = 0; t < TOUR_LENGTH; t += 0.5) {
        const s = sample(t);
        const d = (s.x - this.pos.x) ** 2 + (s.z - this.pos.z) ** 2;
        if (d < bd) {
          bd = d;
          best = t;
        }
      }
      this.tourTime = best;
    }
    this.mode = mode;
    if (this.onMode) this.onMode(mode);
  }

  jump(t) {
    this.mode = 'tour';
    this.flying = this.rising = this.landing = false;
    this.tourTime = t;
    const s = sample(t);
    this.pos.set(s.x, EYE, s.z);
    this.eye = s.height;
    this.tourZoom = s.zoom;
    this.camera.fov = this.baseFov - s.zoom * 30;
    const a = this.angles(s.x, s.z, s.look);
    this.yaw = this.tYaw = a.yaw;
    this.pitch = this.tPitch = a.pitch;
    this.focus = Math.hypot(s.look[0] - s.x, s.look[1] - s.height, s.look[2] - s.z);
  }

  angles(x, z, look) {
    const dx = look[0] - x, dy = look[1] - this.eye, dz = look[2] - z;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  /** Keeps the free walker where the street still looks good. */
  collide(x, z) {
    // cats: you can walk up to one, but not over or through it. If it walks up
    // to you, you are only stopped from getting closer, never shoved.
    for (const c of this.W.cats) {
      const p = c.group.position;
      const keep = Math.min(CAT_SPACE, Math.hypot(this.pos.x - p.x, this.pos.z - p.z));
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < keep && d > 1e-4) {
        x = p.x + (dx / d) * keep;
        z = p.z + (dz / d) * keep;
      }
    }
    // nearest allowed spot, so you slide along an edge instead of jumping
    let best = [x, z], bestD = Infinity;
    for (const [x0, x1, z0, z1] of WALKABLE) {
      const cx = clamp(x, x0, x1), cz = clamp(z, z0, z1);
      const d = (cx - x) ** 2 + (cz - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = [cx, cz];
      }
    }
    return best;
  }

  /** Distance to whatever is in the middle of the frame, for focusing. */
  sightDistance(dir) {
    const p = this.camera.position;
    let best = 60;
    const hit = (t, cond = true) => {
      if (t > 0.2 && t < best && cond) best = t;
    };
    if (dir.y < -0.01) hit(-p.y / dir.y);
    for (const wx of [-4, 4]) if (Math.abs(dir.x) > 0.01) {
      const t = (wx - p.x) / dir.x;
      const z = p.z + dir.z * t;
      // the alley on the left and the gap on the right are open: look into them
      const open = wx < 0 ? z < -27.4 && z > -30.4 : z < -23.8 && z > -26.4;
      hit(t, !open && p.y + dir.y * t < 14);
    }
    if (dir.z < -0.01) {
      const t = (-81 - p.z) / dir.z;
      hit(t, p.y + dir.y * t < 12);
    }
    for (const c of this.W.cats) {
      const h = c.worldHead(new THREE.Vector3()).sub(p);
      const along = h.dot(dir);
      if (along > 0 && h.lengthSq() - along * along < 0.12 + along * along * 0.004) hit(along);
    }
    return best;
  }

  update(t, dt) {
    const cam = this.camera;
    let px = this.pos.x, pz = this.pos.z;
    if (this.mode === 'tour') {
      this.tourTime += dt;
      const s = sample(this.tourTime);
      // follow the path with a little inertia
      this.pos.x = damp(this.pos.x, s.x, 3.5, dt);
      this.pos.z = damp(this.pos.z, s.z, 3.5, dt);
      this.eye = damp(this.eye, s.height, 3, dt);
      this.tourZoom = damp(this.tourZoom, s.zoom, 2.2, dt);
      const a = this.angles(this.pos.x, this.pos.z, s.look);
      let dy = Math.atan2(Math.sin(a.yaw - this.tYaw), Math.cos(a.yaw - this.tYaw));
      this.tYaw += dy * (1 - Math.exp(-2.4 * dt));
      this.tPitch = damp(this.tPitch, a.pitch, 2.4, dt);
      if (!this.dragging && document.pointerLockElement !== this.dom && performance.now() - (this.lastLook || 0) > 2200) {
        this.lookOffset.yaw = damp(this.lookOffset.yaw, 0, 1.2, dt);
        this.lookOffset.pitch = damp(this.lookOffset.pitch, 0, 1.2, dt);
      }
    } else if (this.flying) {
      this.tourZoom = damp(this.tourZoom, 0, 3, dt);
      const k = this.keys;
      const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      const r = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const lift = k.has('Space') ? 1 : 0;
      const fast = k.has('ShiftLeft') || k.has('ShiftRight') ? 30 : 12;
      if (f || r || lift) this.rising = false;
      if (this.rising) {
        this.eye = damp(this.eye, 49, 1.4, dt);
        this.pos.x = damp(this.pos.x, 0.7, 1.4, dt);
        if (this.eye > 48.5) this.rising = false;
      }
      // you fly where you look
      const sy = Math.sin(this.tYaw), cy = Math.cos(this.tYaw);
      const level = Math.cos(this.tPitch);
      this.vel.x = damp(this.vel.x, (-sy * level * f + cy * r) * fast, 4, dt);
      this.vel.y = damp(this.vel.y, (-cy * level * f - sy * r) * fast, 4, dt);
      this.pos.x = clamp(this.pos.x + this.vel.x * dt, -60, 60);
      this.pos.z = clamp(this.pos.z + this.vel.y * dt, -150, 70);
      this.eye = clamp(this.eye + (Math.sin(this.tPitch) * f + lift) * fast * dt, EYE, 170);
    } else if (this.landing && this.eye > EYE + 0.3) {
      const [lx, lz] = this.collide(this.pos.x, this.pos.z);
      this.pos.x = damp(this.pos.x, lx, 2.4, dt);
      this.pos.z = damp(this.pos.z, lz, 2.4, dt);
      this.eye = damp(this.eye, EYE, 1.7, dt);
    } else {
      this.landing = false;
      this.eye = damp(this.eye, EYE, 4, dt);
      this.tourZoom = damp(this.tourZoom, 0, 3, dt);
      const k = this.keys;
      let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      let r = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const run = k.has('ShiftLeft') || k.has('ShiftRight') ? 4.5 : 2.4;
      const n = Math.hypot(f, r) || 1;
      f /= n;
      r /= n;
      const sy = Math.sin(this.tYaw), cy = Math.cos(this.tYaw);
      this.vel.x = damp(this.vel.x, (-sy * f + cy * r) * run, 6, dt);
      this.vel.y = damp(this.vel.y, (-cy * f - sy * r) * run, 6, dt);
      const [nx, nz] = this.collide(this.pos.x + this.vel.x * dt, this.pos.z + this.vel.y * dt);
      this.pos.x = nx;
      this.pos.z = nz;
    }
    const moved = Math.hypot(this.pos.x - px, this.pos.z - pz);
    this.speed = damp(this.speed, dt > 0 ? Math.min(5, moved / dt) : 0, 5, dt);

    // gait
    const walking = this.flying || this.landing ? 0 : smoothstep(0.08, 0.6, this.speed);
    // strides per second x2; running lengthens the stride more than it quickens it
    const cadence = 0.8 + Math.min(this.speed, 2.4) * 0.62 + clamp(this.speed - 2.4, 0, 2.1) * 0.3;
    const prev = this.bob;
    if (walking > 0.05) this.bob += dt * cadence * Math.PI;
    if (walking > 0.25 && Math.floor(prev / Math.PI + 0.5) !== Math.floor(this.bob / Math.PI + 0.5)) {
      if (this.onStep) this.onStep(Math.floor(this.bob / Math.PI + 0.5) % 2 ? 1 : -1, this.speed);
    }
    const bobY = (Math.abs(Math.cos(this.bob)) - 0.6) * 0.04 * walking;
    const bobX = Math.sin(this.bob) * 0.022 * walking;
    const breathe = Math.sin(t * 1.65) * 0.004;

    // hands are never perfectly still
    const handYaw = fbm1(t * 0.55) * 0.011 + noise1(t * 3.1) * 0.0018 + Math.sin(this.bob) * 0.004 * walking;
    const handPitch = fbm1(t * 0.62 + 31) * 0.009 + noise1(t * 3.7 + 9) * 0.0016 - Math.abs(Math.sin(this.bob)) * 0.005 * walking;
    const roll = fbm1(t * 0.4 + 71) * 0.007 + Math.sin(this.bob) * 0.0045 * walking;

    this.yaw = damp(this.yaw, this.tYaw + this.lookOffset.yaw, 11, dt) ;
    // keep angles continuous
    this.pitch = damp(this.pitch, clamp(this.tPitch + this.lookOffset.pitch, this.flying ? -1.5 : -1.2, 1.35), 11, dt);

    cam.position.set(
      this.pos.x + Math.cos(this.yaw) * bobX,
      this.eye + bobY + breathe,
      this.pos.z - Math.sin(this.yaw) * bobX,
    );
    cam.rotation.set(this.pitch + handPitch, this.yaw + handYaw, roll, 'YXZ');

    const dir = new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation);
    const dist = this.sightDistance(dir);
    // focus pulls like a camera: quick, with a touch of lag
    this.focus = Math.exp(damp(Math.log(this.focus), Math.log(clamp(dist, 0.7, 60)), 3.2, dt));

    const aspect = cam.aspect;
    let fov = this.baseFov - clamp(this.zoom + this.tourZoom, 0, 1) * 30;
    if (aspect < 1) fov = Math.min(82, fov + (1 - aspect) * 30);
    if (aspect > 2) fov -= 5;
    cam.fov = damp(cam.fov, fov + Math.sin(t * 0.13) * 0.4, 8, dt);
    cam.updateProjectionMatrix();
  }
}

// Sign factory. Every sign also registers the light it throws on the street.
import * as THREE from 'three';
import { std, patch } from '../core/materials.js';
import { lightbox, neon } from '../core/canvas.js';
import { noise1, rand, chance } from '../core/utils.js';

/** A tired ballast: long steady stretches broken by stutters. */
export function stutter(seed) {
  return (t) => {
    const n = noise1(t * 0.55 + seed * 13.7);
    if (n < 0.42) return 1;
    const f = Math.sin(t * 47 + seed) * Math.sin(t * 13.3 + seed * 3);
    return f > 0.15 ? 1 : 0.12;
  };
}

export function emissiveMat(texture, intensity, extra = {}) {
  return std({
    color: 0x0d0d0d,
    emissive: 0xffffff,
    emissiveMap: texture,
    emissiveIntensity: intensity,
    roughness: 0.18,
    envMapIntensity: 0.5,
    ...extra,
  }, { wet: 0.25, grime: 0, ao: 0 });
}

function registerFlicker(W, mat, light, base, fn, pos) {
  if (light) light.flicker = fn;
  W.animators.push((t) => {
    mat.emissiveIntensity = base * fn(t);
  });
  W.emitters.push({ type: 'buzz', pos, flicker: fn });
}

/**
 * Projecting vertical sign (sode kanban). `F` is a facade frame (+z = street);
 * (x, y) is the sign centre and `off` the gap from the wall.
 */
export function bladeSign(W, F, { x, y, w = 0.6, h = 1.8, off = 0.12, text, sub, tag, style, intensity = 1.25, flicker = false, light = true }) {
  const art = lightbox({ wm: w, hm: h, text, sub, tag, style });
  const mat = emissiveMat(art.texture, intensity);
  const zc = off + w / 2;
  F.rbox(W.M.paintDark, 0.15, h + 0.08, w + 0.08, 0.025, x, y, zc);
  const geo = new THREE.PlaneGeometry(w, h);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(geo, mat);
    F.object(W.scene, m, x + s * 0.0775, y, zc, 0, (s * Math.PI) / 2, 0);
  }
  F.box(W.M.iron, 0.04, 0.04, off + 0.1, x, y + h / 2 - 0.12, off / 2);
  F.box(W.M.iron, 0.04, 0.04, off + 0.1, x, y - h / 2 + 0.12, off / 2);
  F.tube(W.M.rubber, [[x, y + h / 2 + 0.04, zc], [x + rand(-0.1, 0.1), y + h / 2 + 0.22, zc * 0.5], [x, y + h / 2 + 0.1, 0]], 0.012, 10, 5);
  // pressed trim and screws round each face, a rain cap, bolted wall plates
  const M = W.M;
  const rows = Math.max(2, Math.round(h / 0.42));
  for (const s of [-1, 1]) {
    const fx = x + s * 0.082;
    for (const e of [-1, 1]) {
      F.box(M.alu, 0.012, 0.022, w + 0.035, fx, y + e * (h / 2 + 0.008), zc);
      F.box(M.alu, 0.012, h + 0.035, 0.022, fx, y, zc + e * (w / 2 + 0.008));
      for (let i = 0; i <= rows; i++) F.cyl(M.steel, 0.0075, 0.0075, 0.006, fx + s * 0.008, y - h / 2 + (i * h) / rows, zc + e * (w / 2 + 0.008), 0, 0, Math.PI / 2, 8);
    }
  }
  F.rbox(M.steel, 0.2, 0.018, w + 0.13, 0.006, x, y + h / 2 + 0.052, zc);
  F.cyl(M.rubber, 0.012, 0.012, 0.03, x, y - h / 2 - 0.05, zc + w * 0.3, 0, 0, 0, 8);
  for (const e of [-1, 1]) {
    const yy = y + e * (h / 2 - 0.12);
    F.box(M.steel, 0.15, 0.15, 0.012, x, yy, 0.007);
    for (const bx of [-0.052, 0.052]) for (const by of [-0.052, 0.052]) F.cyl(M.iron, 0.011, 0.011, 0.018, x + bx, yy + by, 0.018, Math.PI / 2, 0, 0, 6);
    F.box(M.iron, 0.012, 0.09, off * 0.7, x, yy - 0.05, off * 0.35, 0.6);
  }
  F.tube(M.steel, [[x, y + h / 2 + 0.05, zc + w * 0.32], [x, y + h / 2 + 0.5, 0.01]], 0.006, 1, 5);
  let L = null;
  const pos = F.world(x, y, zc);
  if (light) {
    L = W.lights.add({
      pos,
      color: art.color,
      intensity: Math.min(3.2, 1.5 * Math.sqrt(w * h) * intensity),
      range: 5.5 + h,
      radius: w * 0.45,
      axis: new THREE.Vector3(0, h * 0.4, 0),
    });
  }
  if (flicker) registerFlicker(W, mat, L, intensity, stutter(rand(0, 99)), pos);
  return { mat, light: L };
}

/** Flat sign on the wall, facing the street. */
export function wallSign(W, F, { x, y, z = 0.06, w = 2, h = 0.6, text, sub, tag, style, intensity = 1.2, flicker = false, light = true, texture }) {
  const art = texture ? { texture, color: new THREE.Color(0xfff0d8) } : lightbox({ wm: w, hm: h, text, sub, tag, style });
  const mat = emissiveMat(art.texture, intensity);
  F.rbox(W.M.paintDark, w + 0.09, h + 0.09, 0.12, 0.02, x, y, z);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  F.object(W.scene, m, x, y, z + 0.062);
  for (const e of [-1, 1]) {
    F.box(W.M.alu, w + 0.05, 0.02, 0.014, x, y + e * (h / 2 + 0.012), z + 0.065);
    F.box(W.M.alu, 0.02, h + 0.05, 0.014, x + e * (w / 2 + 0.012), y, z + 0.065);
    const n = Math.max(2, Math.round(w / 0.45));
    for (let i = 0; i <= n; i++) F.cyl(W.M.steel, 0.0075, 0.0075, 0.007, x - w / 2 + (i * w) / n, y + e * (h / 2 + 0.012), z + 0.074, Math.PI / 2, 0, 0, 8);
  }
  F.rbox(W.M.steel, w + 0.14, 0.016, 0.17, 0.006, x, y + h / 2 + 0.056, z + 0.012);
  for (let i = -1; i <= 1; i += 2) F.cyl(W.M.rubber, 0.011, 0.011, 0.035, x + i * w * 0.4, y - h / 2 - 0.06, z + 0.02, 0, 0, 0, 8);
  let L = null;
  const pos = F.world(x, y, z + 0.25);
  if (light) {
    const horiz = w >= h;
    L = W.lights.add({
      pos,
      color: art.color,
      intensity: Math.min(3.5, 1.7 * Math.sqrt(w * h) * intensity),
      range: 4.5 + Math.max(w, h),
      radius: Math.min(w, h) * 0.45,
      axis: horiz ? F.dir(1, 0, 0).multiplyScalar(w * 0.4) : new THREE.Vector3(0, h * 0.4, 0),
      normal: F.dir(0, 0, 1),
      directional: 0.85,
    });
  }
  if (flicker) registerFlicker(W, mat, L, intensity, stutter(rand(0, 99)), pos);
  return { mat, light: L };
}

/** Neon tubing mounted just proud of a surface. */
export function neonSign(W, F, { x, y, z = 0.1, w = 1.6, h = 0.7, ry = 0, text, sub, color = '#ff2fa0', subColor = '#53e8ff', intensity = 3.2, flicker = false, backing = true, frame = true, light = true }) {
  const tex = neon({ wm: w, hm: h, text, sub, color, subColor, frame });
  const mat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: intensity,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    envMapIntensity: 0,
  });
  patch(mat, { wet: 0, grime: 0, ao: 0, key: 'neon', fragEnd: 'outgoingLight = totalEmissiveRadiance;' });
  const sub1 = F.child(x, y, z, ry);
  if (backing) {
    sub1.box(W.M.plasticBlack, w * 0.96, h * 0.92, 0.025, 0, 0, -0.035);
    sub1.box(W.M.iron, 0.03, 0.03, 0.09, -w * 0.4, h * 0.3, -0.07);
    sub1.box(W.M.iron, 0.03, 0.03, 0.09, w * 0.4, -h * 0.3, -0.07);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.renderOrder = 2;
  sub1.object(W.scene, m, 0, 0, 0);
  const pos = sub1.world(0, 0, 0.22);
  let L = null;
  if (light) {
    L = W.lights.add({
      pos,
      color,
      intensity: 1.2 * Math.sqrt(w * h) + 0.5,
      range: 5.5,
      radius: Math.min(w, h) * 0.35,
      axis: w >= h ? sub1.dir(1, 0, 0).multiplyScalar(w * 0.4) : new THREE.Vector3(0, h * 0.4, 0),
      normal: sub1.dir(0, 0, 1),
      directional: 0.6,
    });
  }
  if (flicker) registerFlicker(W, mat, L, intensity, stutter(rand(0, 99)), pos);
  else if (chance(0.25)) W.emitters.push({ type: 'buzz', pos });
  return { mat, light: L };
}

/** A bare neon / LED tube between two local points. */
export function tube(W, F, a, b, mat, color, lightIntensity = 0.8, radius = 0.014) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const mid = A.clone().add(B).multiplyScalar(0.5);
  const dir = B.clone().sub(A);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const g = new THREE.CylinderGeometry(radius, radius, len, 8);
  g.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  F.geo(g, mat);
  if (lightIntensity > 0) {
    const wa = F.world(...a);
    const wb = F.world(...b);
    W.lights.add({
      pos: wa.clone().add(wb).multiplyScalar(0.5).add(F.dir(0, 0, 0.08)),
      color,
      intensity: lightIntensity,
      range: 4.5,
      radius: 0.05,
      axis: wb.sub(wa).multiplyScalar(0.5),
    });
  }
}

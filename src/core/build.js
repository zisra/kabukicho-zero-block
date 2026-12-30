// Geometry batching: every static part of the city is merged per material and per
// street chunk, so thousands of props cost a few hundred draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const _v = new THREE.Vector3();

/** Re-projects UVs from world position so textures keep a constant real-world scale. */
function worldUV(g, scale) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) {
      u = p.getZ(i) * -Math.sign(n.getX(i) || 1);
      v = p.getY(i);
    } else if (ay >= az) {
      u = p.getX(i);
      v = p.getZ(i);
    } else {
      u = p.getX(i) * Math.sign(n.getZ(i) || 1);
      v = p.getY(i);
    }
    uv.setXY(i, u / scale, v / scale);
  }
}

export class Batcher {
  constructor() {
    this.map = new Map();
  }

  add(geo, mat, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    g.morphAttributes = {};
    if (mat.userData.worldUV) worldUV(g, mat.userData.worldUV);
    g.computeBoundingBox();
    g.boundingBox.getCenter(_v);
    const chunk = Math.floor(_v.z / 18);
    const key = `${mat.uuid}:${chunk}`;
    if (!this.map.has(key)) this.map.set(key, { mat, list: [] });
    this.map.get(key).list.push(g);
  }

  build(parent) {
    for (const { mat, list } of this.map.values()) {
      const merged = mergeGeometries(list, false);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.matrixAutoUpdate = false;
      if (mat.userData.noReflect) mesh.layers.set(1);
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
    this.map.clear();
  }
}

const geoCache = new Map();
const cached = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};

/**
 * Local coordinate frame for assembling props. All helpers take the centre of the
 * part in local space plus optional Euler rotation.
 */
export class Frame {
  constructor(batch, matrix = new THREE.Matrix4()) {
    this.batch = batch;
    this.m = matrix;
  }

  static at(batch, x, y, z, ry = 0) {
    const m = new THREE.Matrix4().makeRotationY(ry);
    m.setPosition(x, y, z);
    return new Frame(batch, m);
  }

  child(x, y, z, ry = 0, rx = 0, rz = 0) {
    return new Frame(this.batch, this.m.clone().multiply(compose(x, y, z, rx, ry, rz)));
  }

  /** World position of a local point. */
  world(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.m);
  }

  /** World direction of a local direction. */
  dir(x, y, z) {
    return new THREE.Vector3(x, y, z).transformDirection(this.m);
  }

  geo(g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.batch.add(g, mat, this.m.clone().multiply(compose(x, y, z, rx, ry, rz)));
    return this;
  }

  box(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = cached(`b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)}`, () => new THREE.BoxGeometry(w, h, d));
    return this.geo(g, mat, x, y, z, rx, ry, rz);
  }

  rbox(mat, w, h, d, r, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = cached(`r${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
    return this.geo(g, mat, x, y, z, rx, ry, rz);
  }

  cyl(mat, rt, rb, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 12, open = false) {
    const g = cached(`c${rt},${rb},${h.toFixed(3)},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
    return this.geo(g, mat, x, y, z, rx, ry, rz);
  }

  sphere(mat, r, x, y, z, ws = 16, hs = 12) {
    const g = cached(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
    return this.geo(g, mat, x, y, z);
  }

  plane(mat, w, h, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = cached(`p${w.toFixed(3)},${h.toFixed(3)}`, () => new THREE.PlaneGeometry(w, h));
    return this.geo(g, mat, x, y, z, rx, ry, rz);
  }

  /** A tube through local-space points (pipes, cables, rails). */
  tube(mat, pts, radius, seg = 24, radial = 6) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15);
    return this.geo(new THREE.TubeGeometry(curve, seg, radius, radial, false), mat);
  }

  /** Adds a non-batched object (animated or uniquely textured) at a local transform. */
  object(parent, obj, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = this.m.clone().multiply(compose(x, y, z, rx, ry, rz));
    m.decompose(obj.position, obj.quaternion, obj.scale);
    parent.add(obj);
    return obj;
  }
}

export function compose(x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Matrix4();
  if (rx || ry || rz) m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.setPosition(x, y, z);
  return m;
}

// Everything that moves up there: lifts on the stilts, hover cars threading the
// bridges, holograms and paper lanterns.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as C from '../core/canvas.js';
import { shared } from '../core/materials.js';
import { mulberry32, clamp, smoothstep } from '../core/utils.js';
import { figureGeometry } from './people.js';

const rnd = mulberry32(4411);
const between = (a, b) => a + (b - a) * rnd();
const TAU = Math.PI * 2;
const dummy = new THREE.Object3D();

/** Gives a part one flat colour (above 1 it glows) so parts can be merged. */
function paint(geo, r, g, b) {
  const part = geo.index ? geo.toNonIndexed() : geo;
  const n = part.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([r, g, b], i * 3);
  part.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return part;
}

function instanced(group, parts, count, extra = {}) {
  const mesh = new THREE.InstancedMesh(mergeGeometries(parts, false), new THREE.MeshBasicMaterial({ vertexColors: true, ...extra }), count);
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
}

function put(mesh, i, x, y, z, ry = 0, s = 1) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, ry, 0);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

// ---- glass lifts ----------------------------------------------------------------
function lifts(W, group, list) {
  const parts = [
    paint(new THREE.CylinderGeometry(0.52, 0.52, 1.3, 24, 1, true).scale(-1, 1, 1), 1.25, 0.92, 0.6),
    paint(new THREE.CylinderGeometry(0.62, 0.46, 0.28, 24).translate(0, 0.78, 0), 0.025, 0.03, 0.045),
    paint(new THREE.CylinderGeometry(0.46, 0.62, 0.28, 24).translate(0, -0.78, 0), 0.025, 0.03, 0.045),
    paint(new THREE.TorusGeometry(0.6, 0.03, 4, 32).rotateX(Math.PI / 2).translate(0, 0.65, 0), 2.6, 3.1, 4),
    paint(new THREE.TorusGeometry(0.6, 0.03, 4, 32).rotateX(Math.PI / 2).translate(0, -0.65, 0), 2.6, 3.1, 4),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    parts.push(paint(new THREE.BoxGeometry(0.035, 1.3, 0.035).translate(Math.cos(a) * 0.53, 0, Math.sin(a) * 0.53), 0.03, 0.035, 0.05));
  }
  // passengers in silhouette against the lit cabin
  [0.4, 1.9, 3.7, 5.2].forEach((a, i) => {
    const g = figureGeometry([0, 1, 5, 3][i]).scale(0.66, 0.66, 0.66).translate(Math.cos(a) * 0.3, -0.64, Math.sin(a) * 0.3);
    parts.push(paint(g, 0.035, 0.027, 0.03));
  });
  // a rail round the inside at hand height
  parts.push(paint(new THREE.TorusGeometry(0.47, 0.012, 4, 32).rotateX(Math.PI / 2).translate(0, -0.05, 0), 0.05, 0.04, 0.035));
  const cabins = instanced(group, parts, list.length);
  const rails = list.map(({ from, to }) => {
    const d = to.clone().sub(from);
    const g = new THREE.CylinderGeometry(0.045, 0.045, d.length() + 2, 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    return paint(g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), 0.12, 0.17, 0.26);
  });
  group.add(new THREE.Mesh(mergeGeometries(rails, false), new THREE.MeshBasicMaterial({ vertexColors: true })));
  const trips = list.map((l) => ({ ...l, period: l.from.distanceTo(l.to) * 1.25 + 8, offset: rnd() }));
  const p = new THREE.Vector3();
  W.animators.push((t) => {
    trips.forEach((l, i) => {
      // up, wait, down, wait
      const k = (t / l.period + l.offset) % 1;
      const u = k < 0.5 ? smoothstep(0, 0.4, k) : 1 - smoothstep(0.5, 0.9, k);
      p.lerpVectors(l.from, l.to, u);
      put(cabins, i, p.x, p.y, p.z);
    });
    cabins.instanceMatrix.needsUpdate = true;
  });
}

// ---- hover cars -----------------------------------------------------------------
/** Shades a part as dark paintwork: cool from the sky above, neon from below. */
function lacquer(geo, tint = 1) {
  const part = geo.index ? geo.toNonIndexed() : geo;
  const n = part.attributes.normal;
  const c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const up = n.getY(i) * 0.5 + 0.5;
    const sheen = Math.max(0, 1 - Math.abs(n.getY(i) + 0.25) * 2.2) * 0.07 + Math.abs(n.getZ(i)) * 0.012;
    c.set([(0.07 - 0.05 * up + sheen * 0.7) * tint, (0.026 + 0.026 * up + sheen) * tint, (0.045 + 0.05 * up + sheen * 1.6) * tint], i * 3);
  }
  part.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return part;
}

/** A long, low police-spinner shape: wedge nose, glass cabin, four ducted lifters. */
function carParts() {
  const round = (w, h, d, r, x, y, z) => new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z);
  const nose = new RoundedBoxGeometry(1.3, 0.34, 1.3, 3, 0.14);
  const p = nose.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = clamp((p.getZ(i) + 0.65) / 1.3, 0, 1); // narrows and drops to the front
    p.setXYZ(i, p.getX(i) * (1 - 0.34 * k), p.getY(i) * (1 - 0.5 * k) - 0.07 * k, p.getZ(i));
  }
  nose.computeVertexNormals();
  const parts = [
    lacquer(round(1.45, 0.46, 2.5, 0.17, 0, 0, -0.35)),
    lacquer(nose.translate(0, -0.03, 1.4)),
    lacquer(round(1.12, 0.42, 1.35, 0.18, 0, 0.34, -0.35), 1.2),
    // cabin glass, lit from the instruments
    paint(round(1.15, 0.22, 1.02, 0.08, 0, 0.37, -0.3), 0.09, 0.34, 0.46),
    paint(new THREE.BoxGeometry(0.9, 0.2, 0.03).translate(0, 0.37, 0.335), 0.14, 0.46, 0.6),
    // tail lamps and a light strip along each sill
    paint(new THREE.BoxGeometry(1.1, 0.07, 0.04).translate(0, 0.06, -1.62), 13, 0.45, 0.25),
  ];
  for (const x of [-0.735, 0.735]) parts.push(paint(new THREE.BoxGeometry(0.025, 0.035, 2.1).translate(x, -0.08, -0.35), 1.8, 0.35, 1.3));
  for (const x of [-0.34, 0.34]) parts.push(paint(new THREE.BoxGeometry(0.22, 0.07, 0.05).translate(x, -0.12, 2.04), 20, 18, 15));
  for (const x of [-0.86, 0.86]) {
    for (const z of [-1.18, 0.82]) {
      parts.push(lacquer(round(0.5, 0.34, 0.86, 0.13, x, -0.12, z), 0.8));
      parts.push(paint(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 18).translate(x, -0.3, z), 0.9, 4.4, 6.2));
      parts.push(paint(new THREE.TorusGeometry(0.21, 0.016, 4, 24).rotateX(Math.PI / 2).translate(x, -0.295, z), 0.1, 0.5, 0.75));
    }
  }
  // exhaust vents and a roof beacon
  for (const x of [-0.42, 0.42]) parts.push(paint(new THREE.CircleGeometry(0.11, 14).rotateY(Math.PI).translate(x, -0.08, -1.61), 3.5, 1.4, 0.5));
  parts.push(paint(new THREE.BoxGeometry(0.34, 0.05, 0.12).translate(0, 0.575, -0.45), 3, 0.3, 4));
  return parts;
}

function trailGeometry() {
  const parts = [-0.36, 0.36].map((x) => {
    const g = new THREE.PlaneGeometry(0.07, 8, 1, 16).rotateX(Math.PI / 2).translate(x, 0.06, -5.65).toNonIndexed();
    const p = g.attributes.position;
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const k = clamp((p.getZ(i) + 9.65) / 8, 0, 1) ** 2.4;
      c.set([1.6 * k, 0.1 * k, 0.12 * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  });
  return parts;
}

// lanes down the middle, at heights that clear every bridge
const LANES = [
  { x: -1.7, y: 33.2, dir: 1, speed: 11, n: 3, audible: true },
  { x: 2.3, y: 34.8, dir: -1, speed: 14, n: 3, audible: true },
  { x: 0.7, y: 49, dir: 1, speed: 19, n: 3 },
  { x: -3.1, y: 76, dir: -1, speed: 23, n: 4 },
  { x: 3.4, y: 79.2, dir: 1, speed: 26, n: 4 },
];
const FAR_Z = -190, NEAR_Z = 62, SPAN = NEAR_Z - FAR_Z;

function cars(W, group) {
  const list = LANES.flatMap((lane, l) => Array.from({ length: lane.n }, (_, i) => ({
    lane, at: ((i + between(-0.25, 0.25)) / lane.n) * SPAN + l * 37, wobble: rnd() * TAU, ahead: -1,
  })));
  const bodies = instanced(group, carParts(), list.length);
  const trails = instanced(group, trailGeometry(), list.length, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  let quietUntil = 0;
  W.animators.push((t, dt, camera) => {
    list.forEach((c, i) => {
      const { lane } = c;
      const run = (((c.at + t * lane.speed) % SPAN) + SPAN) % SPAN;
      const z = lane.dir > 0 ? FAR_Z + run : NEAR_Z - run;
      const x = lane.x + Math.sin(t * 0.7 + c.wobble) * 0.35;
      const y = lane.y + Math.sin(t * 1.3 + c.wobble * 2) * 0.22;
      // they shrink away at the ends of the lane instead of popping
      const s = clamp(Math.min(run, SPAN - run) / 14, 0, 1) * 1.12;
      const ry = lane.dir > 0 ? 0 : Math.PI;
      put(bodies, i, x, y, z, ry, s);
      put(trails, i, x, y, z, ry, s);
      if (lane.audible) {
        // sound it as it approaches, so the loudest moment is overhead
        const ahead = (camera.position.z - z) * lane.dir;
        const lead = lane.speed * 1.7;
        // only now and then, or the street never goes quiet
        if (c.ahead > lead && ahead <= lead && ahead > 0 && t > quietUntil) {
          quietUntil = t + 9;
          W.events.push({ type: 'flyby', pos: new THREE.Vector3(x, y, camera.position.z), speed: lane.speed * lane.dir });
        }
        c.ahead = ahead;
      }
    });
    bodies.instanceMatrix.needsUpdate = true;
    trails.instanceMatrix.needsUpdate = true;
  });
}

// ---- holograms ------------------------------------------------------------------
const HOLO_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const additive = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({
  uniforms: { uTime: shared.uTime, ...uniforms }, vertexShader, fragmentShader,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});

/** Lettering that circles a tower. */
function holoRing(group, { x, y, z, r, text, color }, i) {
  const [c, g] = C.canvas(2048, 112);
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  C.fitText(g, text.repeat(2), 1024, 58, 2020, 82, C.GOTHIC, 900);
  const tex = C.toTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  const mat = additive({ tText: { value: tex }, uColor: { value: new THREE.Color(color) }, uSpeed: { value: (i % 2 ? -1 : 1) * 0.018 } }, HOLO_VERT, /* glsl */ `
    uniform float uTime, uSpeed; uniform sampler2D tText; uniform vec3 uColor; varying vec2 vUv; varying vec3 vW;
    void main(){
      // seen from inside the ring the letters are reversed, so show them faintly
      float face = gl_FrontFacing ? 1.0 : 0.2;
      float txt = texture2D(tText, vec2(vUv.x + uTime * uSpeed, vUv.y)).r;
      float lines = step(abs(vUv.y - 0.035), 0.022) + step(abs(vUv.y - 0.965), 0.022);
      float scan = 0.74 + 0.26 * sin(vW.y * 26.0 - uTime * 9.0);
      gl_FragColor = vec4(uColor * (txt * 2.1 + lines * 1.1 + 0.055) * scan * face, 1.0);
    }`);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.34, 96, 1, true), mat);
  m.position.set(x, y, z);
  m.rotation.set(0.05, i * 2, i % 2 ? 0.07 : -0.06);
  group.add(m);
}

/** A tall sign made of light, hanging in the gap between towers. */
function holoBanner(group, { x, y, z, w, h, ry, text, color }, i) {
  const [c, g] = C.canvas(192, 192 * Math.round(h / w));
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  C.vText(g, text, 96, 44, c.height - 44, 138, C.MINCHO, 900);
  const mat = additive({ tText: { value: C.toTexture(c) }, uColor: { value: new THREE.Color(color) }, uSeed: { value: i * 3.7 }, uAspect: { value: h / w } }, HOLO_VERT, /* glsl */ `
    uniform float uTime, uSeed, uAspect; uniform sampler2D tText; uniform vec3 uColor; varying vec2 vUv; varying vec3 vW;
    void main(){
      vec2 uv = vUv;
      if (!gl_FrontFacing) uv.x = 1.0 - uv.x;
      float band = floor(uv.y * 38.0);
      float jump = step(0.975, fract(sin(band * 12.9 + floor(uTime * 7.0 + uSeed) * 78.2) * 43758.5));
      uv.x += jump * 0.07;
      float txt = texture2D(tText, uv).r;
      vec2 e = min(uv, 1.0 - uv) * vec2(1.0, uAspect);
      float frame = step(abs(min(e.x, e.y) - 0.045), 0.011);
      float scan = 0.7 + 0.3 * sin(vW.y * 31.0 - uTime * 8.0);
      float sweep = exp(-pow((fract(uv.y * 0.7 + uTime * 0.16 + uSeed) - 0.5) * 11.0, 2.0));
      vec3 col = uColor * (txt * 1.7 + frame * 1.2 + 0.045 + sweep * 0.14) + vec3(txt * 0.35);
      gl_FragColor = vec4(col * scan, 1.0);
    }`);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  group.add(m);
  return m;
}

/** Paper lanterns released from the sky gardens, rising through the rain. */
function skyLanterns(W, group) {
  const parts = [
    paint(new THREE.CylinderGeometry(0.2, 0.14, 0.4, 12, 1, true), 3.4, 1.35, 0.38),
    paint(new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).translate(0, 0.2, 0), 1.6, 0.5, 0.14),
    paint(new THREE.CircleGeometry(0.09, 10).rotateX(Math.PI / 2).translate(0, -0.2, 0), 9, 5.5, 2),
    paint(new THREE.TorusGeometry(0.14, 0.012, 3, 14).rotateX(Math.PI / 2).translate(0, -0.2, 0), 0.12, 0.04, 0.02),
  ];
  const list = Array.from({ length: 46 }, () => ({ x: between(-8, 8), z: between(-74, 24), h: rnd() * 70, v: between(0.35, 0.85), w: rnd() * TAU }));
  const mesh = instanced(group, parts, list.length, { side: THREE.DoubleSide });
  W.animators.push((t) => {
    list.forEach((l, i) => {
      const h = (l.h + t * l.v) % 70;
      const s = clamp(Math.min(h, 70 - h) / 6, 0, 1);
      put(mesh, i, l.x + Math.sin(t * 0.23 + l.w) * 1.3, 24 + h, l.z + Math.cos(t * 0.19 + l.w) * 1.1, t * 0.2 + l.w, s);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
}

export function buildSkyLife(W, anchors) {
  const group = new THREE.Group();
  W.scene.add(group);
  lifts(W, group, anchors.lifts);
  cars(W, group);
  anchors.rings.forEach((r, i) => holoRing(group, r, i));
  anchors.banners.forEach((b, i) => holoBanner(group, b, i));
  skyLanterns(W, group);
}

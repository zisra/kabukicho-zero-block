// What stands proud of the far towers: ledges every few floors, fins running up
// the corners, a parapet, and a roof full of plant rooms, tanks and aerials.
// Everything is poured into a single mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/utils.js';
import { v3 } from './forms.js';
import { Parts } from './finework.js';
import { shared } from '../core/materials.js';
import { ANIME_GLSL } from '../core/anime.js';

const rnd = mulberry32(55021); // its own dice
const between = (a, b) => a + (b - a) * rnd();
const UP = v3(0, 1, 0);
const pieces = [];

function keep(parts, r, g, b) {
  if (!parts.pos.length) return;
  const geo = parts.geometry();
  const count = geo.attributes.position.count;
  const c = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.set([r, g, b], i * 3);
  geo.setAttribute('aC', new THREE.BufferAttribute(c, 3));
  pieces.push(geo);
}

/** `shape` is the tower's height and its outline at any fraction of that height. */
export function trimTower(mesh, shape, accent) {
  if (!shape) return;
  mesh.updateMatrix();
  const { h, outline, corners } = shape;
  const dark = new Parts(), pale = new Parts(), warm = new Parts(), neon = new Parts(), red = new Parts();
  const at = (x, y, z) => v3(x, y, z).applyMatrix4(mesh.matrix);
  const ring = (t) => outline(t).map(([x, z]) => at(x, t * h, z));
  const outward = (p) => p.clone().sub(mesh.position).setY(0).normalize();
  const hoop = (list, kit, tall, deep) => {
    for (let i = 0; i < list.length; i++) {
      const a = list[i], b = list[(i + 1) % list.length];
      kit.bar(a, b, outward(a.clone().lerp(b, 0.5)), tall, deep);
    }
  };
  const tall = h > 10;

  // ledges
  const gap = between(7.8, 15.6);
  for (let y = gap; y < h - 2; y += gap) hoop(ring(y / h), rnd() < 0.2 ? pale : dark, 0.55, 0.85);

  // fins: at the corners, and two more along every flat face
  if (tall) {
    const steps = Math.max(4, Math.ceil(h / 14));
    const rows = Array.from({ length: steps + 1 }, (_, j) => {
      const list = ring(j / steps);
      if (!corners) return list.filter((_, i) => i % 2 === 0);
      return list.flatMap((a, i) => [0, 1 / 3, 2 / 3].map((k) => a.clone().lerp(list[(i + 1) % list.length], k)));
    });
    for (let j = 0; j < steps; j++) {
      rows[j].forEach((p, i) => {
        const corner = corners && i % 3 === 0;
        (corner ? pale : dark).bar(p, rows[j + 1][i], outward(p), corner ? 0.7 : 0.35, corner ? 1.0 : 0.65);
      });
    }
    // little lamps up one corner
    for (let y = 6; y < h; y += between(9, 14)) {
      const p = ring(y / h)[0];
      warm.at(p.clone().addScaledVector(outward(p), 0.7), outward(p), 0.5, 0.35, 0.4);
    }
  }

  // the roof
  const top = ring(1);
  const centre = at(0, h, 0);
  const lift = (p, y) => p.clone().add(v3(0, y, 0));
  hoop(top.map((p) => lift(p, 0.6)), pale, 1.2, 0.7);
  if (rnd() < 0.55) hoop(top.map((p) => lift(p, 0.15)), neon, 0.22, 1.05);
  const inside = () => centre.clone().lerp(top[Math.floor(rnd() * top.length)], between(0.1, 0.68));
  for (let i = 0; i < 7; i++) {
    const w = between(1.4, 4.6), y = between(0.9, 3.6);
    const n = v3(Math.cos(i), 0, Math.sin(i));
    const p = lift(inside(), y / 2);
    (i % 2 ? pale : dark).at(p, n, w, y, w * between(0.6, 1.1));
    if (i % 3 === 0) warm.at(p.clone().addScaledVector(n, w * 0.57), n, 0.45, 0.5, 0.08);
  }
  for (let i = 0; i < 3; i++) {
    const p = inside();
    const y = between(5, 15);
    pale.bar(p, lift(p, y), v3(1, 0, 0), 0.3);
    for (const k of [0.55, 0.75, 0.92]) pale.bar(lift(p, y * k).add(v3(-1.1 + k, 0, 0)), lift(p, y * k).add(v3(1.1 - k, 0, 0)), UP, 0.18);
    red.at(lift(p, y + 0.3), v3(0, 0, 1), 0.55, 0.55, 0.55);
  }
  // some wear an open steel crown
  if (tall && rnd() < 0.3) {
    const y = between(4, 8);
    const crown = top.map((p) => lift(centre.clone().lerp(p, 0.86), y));
    hoop(crown, pale, 0.45, 0.45);
    top.forEach((p, i) => pale.bar(centre.clone().lerp(p, 0.86), crown[i], outward(p), 0.35));
  }

  keep(dark, 0.010, 0.013, 0.024);
  keep(pale, 0.040, 0.052, 0.082);
  keep(warm, 1.7, 1.15, 0.6);
  keep(neon, accent.r * 1.8, accent.g * 1.8, accent.b * 1.8);
  keep(red, 5, 0.25, 0.15);
}

export function trimMesh(haze) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uAnime: shared.uAnime },
    vertexShader: `attribute vec3 aC; varying vec3 vC; varying vec3 vW; varying vec3 vN;
      void main(){ vC = aC; vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vC; varying vec3 vW; varying vec3 vN;
      ${haze}
      ${ANIME_GLSL}
      void main(){
        if (uAnime > 0.5) {
          float m = max(vC.r, max(vC.g, vC.b));
          vec3 flatC = m > 0.3 ? vC / m : m > 0.05 ? vec3(0.17,0.18,0.40) : vec3(0.045,0.042,0.140);
          gl_FragColor = vec4(animeHaze(flatC, vW), 1.0);
          return;
        }
        // lit from the sky above and the street's glow below
        vec3 col = vC;
        if (max(vC.r, vC.b) < 0.3) col *= 1.0 + max(vN.y, 0.0) * 1.1 + max(-vN.y, 0.0) * vec3(1.4, 0.2, 0.5) * exp(-vW.y / 60.0) + 0.45 * max(dot(vN, normalize(vec3(-0.82, 0.2, 0.55))), 0.0);
        gl_FragColor = vec4(haze(col, vW), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(mergeGeometries(pieces, false), material);
  mesh.matrixAutoUpdate = false;
  pieces.forEach((g) => g.dispose());
  pieces.length = 0;
  return mesh;
}

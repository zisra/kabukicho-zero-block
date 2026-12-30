// The city beyond: megatowers, holograms, aerial traffic, searchlights, sky.
import * as THREE from 'three';
import * as C from '../core/canvas.js';
import { shared } from '../core/materials.js';
import { rand, randInt, pick, chance } from '../core/utils.js';
import { trimTower, trimMesh } from './skytrim.js';
import { ANIME_GLSL } from '../core/anime.js';

const HAZE = /* glsl */ `
vec3 haze(vec3 col, vec3 wpos){
  float d = length(wpos - cameraPosition);
  float low = exp(-max(wpos.y, 0.0) / 90.0);
  vec3 hc = mix(vec3(0.020,0.028,0.062), vec3(0.085,0.040,0.072), low);
  float f = 1.0 - exp(-max(d - 50.0, 0.0) * (0.0011 + 0.0019 * low));
  return mix(col, hc, f);
}`;

function towerMaterial({ seed, tint, accent, style, bands, height }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uAnime: shared.uAnime,
      uSeed: { value: seed },
      uTint: { value: new THREE.Color(tint) },
      uAccent: { value: new THREE.Color(accent) },
      uStyle: { value: style },
      uBands: { value: bands },
      uHeight: { value: height },
    },
    vertexShader: `
      attribute vec2 aM; varying vec2 vM; varying vec3 vW; varying vec3 vN;
      void main(){
        vM = aM;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uTime, uSeed, uStyle, uBands, uHeight; uniform vec3 uTint, uAccent;
      varying vec2 vM; varying vec3 vW; varying vec3 vN;
      ${HAZE}
      ${ANIME_GLSL}
      float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      void main(){
        if (uAnime > 0.5) {
          // anime mode: indigo silhouettes with big square windows
          vec2 g = vM / vec2(4.2, 7.8), id = floor(g), f = fract(g), fw = fwidth(g);
          float face = step(0.0, dot(normalize(vN), normalize(vec3(0.6, 0.2, 0.75))));
          vec3 col = (face > 0.5 ? vec3(0.085,0.082,0.250) : vec3(0.036,0.034,0.130)) * (1.0 + 0.6 * step(0.55, h12(vec2(uSeed, 4.0))));
          vec3 lamp = h12(id * 1.7 + uSeed) > 0.4 ? vec3(0.98,0.72,0.30) : vec3(0.42,0.82,1.0);
          float far = smoothstep(0.3, 0.75, max(fw.x, fw.y));
          col = mix(col, lamp, step(0.68, h12(id + uSeed)) * mix(animeRect(f, vec2(0.18, 0.28), vec2(0.82, 0.76), fw), 0.2, far));
          float band = 1.0 - smoothstep(0.0, 0.016 + fwidth(vM.y / uBands), abs(fract(vM.y / uBands) - 0.5));
          col += uAccent * band * 1.1;
          if (abs(vN.y) > 0.8) col = vec3(0.07,0.06,0.18);
          gl_FragColor = vec4(animeHaze(col, vW), 1.0);
          return;
        }
        vec2 cell = uStyle < 0.5 ? vec2(2.1, 3.9) : uStyle < 1.5 ? vec2(7.5, 4.2) : vec2(1.25, 7.8);
        vec2 g = vM / cell;
        vec2 id = floor(g), f = fract(g);
        vec2 fw = fwidth(g);
        float h = h12(id + uSeed);
        float fl = h12(vec2(id.y, uSeed * 3.1));
        float cluster = h12(floor(id / vec2(5.0, 3.0)) + uSeed * 1.7);
        float on = step(0.62, h * 0.65 + cluster * 0.45);
        if (fl > 0.9) on = 1.0;
        if (fl < 0.16) on = 0.0;
        vec2 lo = uStyle < 1.5 ? vec2(0.1, 0.26) : vec2(0.3, 0.04);
        vec2 hi = uStyle < 1.5 ? vec2(0.9, 0.82) : vec2(0.7, 0.96);
        vec2 m = smoothstep(lo - fw, lo + fw, f) * (1.0 - smoothstep(hi - fw, hi + fw, f));
        float win = m.x * m.y;
        vec3 wc = mix(vec3(1.0,0.74,0.42), vec3(0.66,0.84,1.0), step(0.55, h12(id * 1.7 + uSeed)));
        if (h12(vec2(uSeed, 2.0)) > 0.7) wc = mix(wc, uAccent, 0.35);
        float inner = 0.55 + 0.45 * smoothstep(0.2, 0.9, f.y);
        // as much of each room as its handful of pixels can carry
        float res = 1.0 - smoothstep(0.09, 0.32, max(fw.x, fw.y));
        float panes = uStyle < 0.5 ? 2.0 : uStyle < 1.5 ? 5.0 : 1.0;
        float h2 = h12(id * 2.3 + uSeed + 5.0);
        float up = (f.y - lo.y) / (hi.y - lo.y);
        float bars = step(fract(f.x * panes), 0.08) * step(1.5, panes) + step(abs(up - 0.68), 0.028);
        float blind = step(0.70, h2) * step(1.0 - fract(h2 * 7.0) * 0.85, up);
        float furniture = step(up, 0.14 + 0.34 * h12(vec2(floor(f.x * cell.x / 0.75), id.y * 3.0 + id.x) + uSeed));
        float tube = step(abs(up - 0.9), 0.04) * step(0.24, fract(f.x * cell.x / 1.05));
        float slats = 0.45 + 0.2 * step(0.5, fract(up * 11.0));
        float look = mix(1.0 - furniture * 0.55 + tube * 1.4, slats, blind);
        vec3 detail = wc * win * on * (0.22 + h * h * 1.25) * inner * mix(1.0, look, res) * (1.0 - clamp(bars, 0.0, 1.0) * 0.85 * res);
        vec3 avg = wc * 0.13 * (0.4 + cluster);
        vec3 col = mix(detail, avg, smoothstep(0.45, 1.1, max(fw.x, fw.y)));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(max(1.0 - abs(dot(normalize(vN), V)), 0.0), 3.0);
        vec3 glass = uTint * (0.012 + 0.09 * fres) + vec3(0.05,0.02,0.045) * exp(-vM.y / 40.0);
        glass *= 0.75 + 0.25 * step(0.06, f.y);
        // dark panes catch the sky unevenly
        glass *= 1.0 + (h12(id + uSeed * 4.0) - 0.5) * 0.7 * res;
        col += glass;
        // slab edges, structural columns, glazing bars
        float lines = 1.0 - smoothstep(0.28, 0.75, max(fw.x, fw.y));
        float slab = 1.0 - smoothstep(0.045, 0.045 + fw.y, min(f.y, 1.0 - f.y));
        float column = 1.0 - smoothstep(0.022, 0.022 + fw.x * 0.25, abs(fract(g.x * 0.25) - 0.5));
        float thin = step(fract(f.x * panes), 0.05) * res;
        col += (uTint * 0.085 + vec3(0.006,0.008,0.014)) * (slab * 1.0 + column * 1.5 + thin * 0.5) * lines;
        // every so often a plant floor: dark louvres and a few service lamps
        float storey = mod(id.y + floor(uSeed), 15.0);
        if (storey < 1.0) {
          vec3 louvre = uTint * (0.012 + 0.055 * step(0.5, fract(vM.y / 0.8)) * res);
          louvre += vec3(1.8,0.55,0.2) * step(0.93, h12(vec2(floor(g.x * 3.0), id.y))) * step(abs(f.y - 0.5), 0.1) * step(abs(fract(g.x * 3.0) - 0.5), 0.16);
          col = mix(col, louvre, lines * 0.92);
        }
        float bandPos = fract(vM.y / uBands);
        float band = 1.0 - smoothstep(0.0, 0.012 + fwidth(vM.y / uBands), abs(bandPos - 0.5));
        col += uAccent * band * 2.4;
        float pulse = exp(-pow((fract(vM.y / uHeight - uTime * 0.055 + uSeed) - 0.5) * 34.0, 2.0));
        col += uAccent * pulse * 0.55 * step(0.6, h12(vec2(uSeed, 8.0)));
        if (abs(vN.y) > 0.8) col = uTint * 0.03;
        gl_FragColor = vec4(haze(col, vW), 1.0);
      }`,
  });
}

/** Adds a metre-scaled facade coordinate before any deformation. */
function facadeCoords(g, radius) {
  g.computeBoundingBox();
  const base = g.boundingBox.min.y;
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const a = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    if (radius) a[i * 2] = g.attributes.uv.getX(i) * Math.PI * 2 * radius;
    else a[i * 2] = Math.abs(n.getX(i)) > 0.7 ? p.getZ(i) : p.getX(i);
    a[i * 2 + 1] = p.getY(i) - base;
  }
  g.setAttribute('aM', new THREE.BufferAttribute(a, 2));
  return g;
}

function boxTower(w, h, d, { twist = 0, taper = 0 } = {}) {
  const g = facadeCoords(new THREE.BoxGeometry(w, h, d, 1, 48, 1));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5;
    const s = 1 - taper * t;
    const a = twist * t;
    const x = p.getX(i) * s, z = p.getZ(i) * s;
    p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), p.getY(i) + h / 2, x * Math.sin(a) + z * Math.cos(a));
  }
  g.computeVertexNormals();
  g.userData.shape = {
    h,
    corners: true,
    outline: (t) => {
      const s = 1 - taper * t, a = twist * t;
      return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => {
        const x = (i * w * s) / 2, z = (j * d * s) / 2;
        return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
      });
    },
  };
  return g;
}

function roundTower(r0, r1, h, waist = 0, seg = 40) {
  const g = facadeCoords(new THREE.CylinderGeometry(r1, r0, h, seg, 40, false), (r0 + r1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5;
    const k = 1 - waist * Math.sin(Math.PI * t);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) + h / 2, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  g.userData.shape = {
    h,
    outline: (t) => {
      const r = (r0 + (r1 - r0) * t) * (1 - waist * Math.sin(Math.PI * t));
      return Array.from({ length: 20 }, (_, i) => [r * Math.sin((-i / 20) * Math.PI * 2 + Math.PI), r * Math.cos((-i / 20) * Math.PI * 2 + Math.PI)]);
    },
  };
  return g;
}

const ACCENTS = [0x20d8ff, 0xff2a8c, 0x8a48ff, 0xffa020, 0x30ffb0, 0xff3028, 0x3a7cff];

function glowRing(scene, r, thickness, color, x, y, z, tiltX = Math.PI / 2, tiltY = 0) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, thickness, 10, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3.2) }));
  m.position.set(x, y, z);
  m.rotation.set(tiltX, tiltY, 0);
  scene.add(m);
  return m;
}

export function buildSkyline(W) {
  const scene = new THREE.Group();
  W.scene.add(scene);
  const beacons = [];
  const add = (geo, x, z, ry, o) => {
    const m = new THREE.Mesh(geo, towerMaterial({
      seed: rand(0, 50),
      tint: o.tint ?? pick([0x31527a, 0x523a6e, 0x285f66, 0x6a3a4e]),
      accent: o.accent ?? pick(ACCENTS),
      style: o.style ?? randInt(0, 2),
      bands: o.bands ?? pick([24, 38, 61, 400]),
      height: o.h,
    }));
    m.position.set(x, o.y ?? 0, z);
    m.rotation.y = ry;
    scene.add(m);
    trimTower(m, geo.userData.shape, m.material.uniforms.uAccent.value);
    return m;
  };
  const spire = (x, y, z, h) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.9, h, 8), new THREE.MeshBasicMaterial({ color: 0x1a2030 }));
    s.position.set(x, y + h / 2, z);
    scene.add(s);
    beacons.push(new THREE.Vector3(x, y + h, z));
  };

  // 1. the helix: a twisting tower dead ahead, left of centre
  add(boxTower(32, 192, 32, { twist: 1.7, taper: 0.3 }), -38, -255, 0.3, { h: 192, accent: 0x20d8ff, style: 0, bands: 19 });
  spire(-38, 192, -255, 14);
  // 2. waisted cylinder with halo rings, right of centre
  add(roundTower(21, 17, 184, 0.32), 44, -215, 0, { h: 184, accent: 0xff2a8c, style: 1, bands: 17, tint: 0x4a2a60 });
  spire(44, 184, -215, 14);
  const rings = [
    glowRing(scene, 29, 0.7, 0xff2a8c, 44, 138, -215),
    glowRing(scene, 25, 0.45, 0x20d8ff, 44, 152, -215),
    glowRing(scene, 35, 0.35, 0x8a48ff, 44, 94, -215),
  ];
  // 3. a ringed drum, far centre
  add(roundTower(28, 22, 205, 0.18), 8, -520, 0, { h: 205, accent: 0x8a48ff, style: 2, bands: 21 });
  spire(8, 205, -520, 16);
  glowRing(scene, 46, 1.4, 0x20d8ff, 8, 150, -520, Math.PI / 2 - 0.2, 0.2);
  // 4. twin slabs joined by bridges
  for (const dx of [-17, 17]) add(boxTower(20, 190, 24, { taper: 0.12 }), -112 + dx, -190, 0.4, { h: 190, accent: 0xffa020, style: 0, bands: 44 });
  for (const y of [74, 128, 172]) add(boxTower(18, 7, 8), -112, -190, 0.4, { h: 7, y, style: 1, accent: 0xffa020, bands: 7 });
  // 5. stepped ziggurat
  let y = 0;
  for (const [w, h] of [[62, 60], [50, 44], [38, 40], [26, 36], [14, 34]]) {
    add(boxTower(w, h, w * 0.8), 128, -250, -0.35, { h, y, style: 1, accent: 0x30ffb0, bands: h * 2, tint: 0x285f66 });
    y += h;
  }
  spire(128, y, -250, 10);
  // a ring of supporting towers all around
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * Math.PI * 2 + rand(-0.05, 0.05);
    const ahead = Math.sin(a) < -0.3;
    const dist = rand(ahead ? 150 : 110, ahead ? 460 : 300);
    const x = Math.cos(a) * dist;
    const z = -40 + Math.sin(a) * dist;
    if (Math.abs(x) < 75 && z < -130 && z > -330) continue;
    const h = rand(45, ahead ? 190 : 130);
    const w = rand(13, 30);
    const geo = chance(0.7) ? boxTower(w, h, w * rand(0.6, 1.3), { taper: chance(0.3) ? rand(0.1, 0.4) : 0, twist: chance(0.12) ? rand(0.4, 1.2) : 0 }) : roundTower(w / 2, w / 2.6, h, chance(0.4) ? 0.2 : 0, 28);
    add(geo, x, z, rand(0, 3), { h });
    if (chance(0.4)) spire(x, h, z, rand(6, 22));
  }
  // mid-distance blocks just past the tracks
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * rand(14, 75);
    const z = rand(-150, -104);
    const h = rand(18, 52);
    add(boxTower(rand(10, 18), h, rand(8, 14)), x, z, rand(-0.2, 0.2), { h, style: 0, bands: 400 });
  }
  // behind the near buildings
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const h = rand(14, 40);
    add(boxTower(rand(7, 13), h, rand(8, 14)), side * rand(17, 55), rand(-75, 35), 0, { h, style: 0, bands: 400 });
  }

  // aviation beacons
  const bg = new THREE.SphereGeometry(1.1, 10, 8);
  const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.35, 0.2) });
  const bmeshes = beacons.map((p) => {
    const m = new THREE.Mesh(bg, bm);
    m.position.copy(p);
    scene.add(m);
    return m;
  });
  W.animators.push((t) => {
    bmeshes.forEach((m, i) => (m.visible = (t * 0.7 + i * 0.37) % 1 < 0.55));
    rings.forEach((r, i) => {
      r.rotation.x = Math.PI / 2 + Math.sin(t * 0.21 + i * 2) * 0.08;
      r.rotation.y = Math.cos(t * 0.17 + i) * 0.08;
    });
  });

  scene.add(trimMesh(HAZE));
  screens(W, scene);
  koi(W, scene);
  traffic(W, scene);
  searchlights(W, scene);
  sky(W);
  return scene;
}

/** Skyscraper-sized video advertising. */
function screens(W, scene) {
  const words = ['夢を買え', '零番', 'NEO SHINJUKU', '電脳酒', '不眠都市'];
  const make = (text, vertical, hueA, hueB, w, h, x, y, z, ry) => {
    const [c, g] = C.canvas(vertical ? 192 : 768, vertical ? 768 : 192);
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff';
    if (vertical) C.vText(g, text, 96, 30, 738, 150, C.GOTHIC, 900);
    else C.fitText(g, text, 384, 100, 710, 130, C.GOTHIC, 900);
    const mat = new THREE.ShaderMaterial({
      uniforms: { tText: { value: C.toTexture(c) }, uTime: shared.uTime, uA: { value: new THREE.Color(hueA) }, uB: { value: new THREE.Color(hueB) }, uPhase: { value: rand(0, 9) } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform sampler2D tText; uniform float uTime, uPhase; uniform vec3 uA, uB; varying vec2 vUv; varying vec3 vW; ${HAZE}
        void main(){
          float t = uTime * 0.35 + uPhase;
          float wave = sin(vUv.y * 5.0 - t * 2.0 + sin(vUv.x * 4.0 + t)) * 0.5 + 0.5;
          vec3 bg = mix(uA, uB, wave) * 0.75;
          float txt = texture2D(tText, vUv).r;
          vec3 col = mix(bg, vec3(2.2), txt * step(0.12, fract(t * 0.25)));
          float ring = abs(length((vUv - 0.5) * vec2(1.0, 1.6)) - fract(t * 0.5));
          col += uB * smoothstep(0.03, 0.0, ring) * 1.4;
          vec2 px = fract(vUv * vec2(90.0, 120.0));
          float led = mix(0.8, smoothstep(0.55, 0.25, length(px - 0.5)) * 1.7, clamp(1.0 - fwidth(vUv.x * 90.0) * 2.0, 0.0, 1.0));
          gl_FragColor = vec4(haze(col * led * 1.25, vW), 1.0);
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };
  make(words[0], true, 0xb0105a, 0x30106a, 13, 52, 24, 112, -190, -0.15);
  make(words[1], true, 0x0a5a8a, 0x08183a, 10, 40, -62, 96, -228, 0.28);
  make(words[2], false, 0x103a9a, 0x9a1060, 44, 11, 66, 74, -196, -0.3);
  make(words[3], false, 0x9a4a08, 0x5a0828, 30, 8, -96, 122, -168, 0.4);
  make(words[4], true, 0x087a52, 0x06283a, 8, 32, 92, 66, -160, -0.5);
}

/** Two holographic koi the size of buses swimming through the rain. */
function koi(W, scene) {
  const body = [];
  const idx = [];
  const uvs = [];
  const NZ = 64, NA = 28;
  const radius = (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.02)), 0.75) * (1 - Math.max(0, t - 0.55) * 1.25);
  for (let i = 0; i <= NZ; i++) {
    const t = i / NZ;
    const r = Math.max(0.012, radius(t));
    for (let a = 0; a <= NA; a++) {
      const th = (a / NA) * Math.PI * 2;
      body.push(Math.cos(th) * r * 0.085, Math.sin(th) * r * 0.13, 0.5 - t);
      uvs.push(t, a / NA);
    }
  }
  for (let i = 0; i < NZ; i++) for (let a = 0; a < NA; a++) {
    const p = i * (NA + 1) + a;
    idx.push(p, p + NA + 1, p + 1, p + 1, p + NA + 1, p + NA + 2);
  }
  const addFin = (pts, root) => {
    // fan of membrane from `root` through the outline points
    for (let i = 0; i < pts.length - 1; i++) {
      for (let s = 0; s < 4; s++) {
        const a = new THREE.Vector3(...pts[i]).lerp(new THREE.Vector3(...pts[i + 1]), s / 4);
        const b = new THREE.Vector3(...pts[i]).lerp(new THREE.Vector3(...pts[i + 1]), (s + 1) / 4);
        const r = new THREE.Vector3(...root);
        const n = body.length / 3;
        body.push(r.x, r.y, r.z, a.x, a.y, a.z, b.x, b.y, b.z);
        uvs.push(2, 0, 3, (i + s / 4) / pts.length, 3, (i + (s + 1) / 4) / pts.length);
        idx.push(n, n + 1, n + 2);
      }
    }
  };
  addFin([[0, 0.02, -0.45], [0, 0.2, -0.66], [0, 0.27, -0.94], [0, 0.1, -0.82], [0, 0.01, -0.7], [0, -0.09, -0.83], [0, -0.23, -0.9], [0, -0.17, -0.64], [0, -0.02, -0.45]], [0, 0, -0.42]);
  addFin([[0, 0.12, 0.14], [0, 0.27, 0.0], [0, 0.25, -0.2], [0, 0.17, -0.4], [0, 0.07, -0.28]], [0, 0.07, -0.02]);
  for (const s of [-1, 1]) {
    addFin([[s * 0.07, -0.04, 0.26], [s * 0.3, -0.13, 0.15], [s * 0.32, -0.23, -0.06], [s * 0.17, -0.17, 0.0], [s * 0.07, -0.07, 0.13]], [s * 0.065, -0.045, 0.2]);
    addFin([[s * 0.05, -0.08, -0.12], [s * 0.14, -0.16, -0.22], [s * 0.04, -0.08, -0.22]], [s * 0.045, -0.075, -0.14]);
    addFin([[s * 0.025, -0.03, 0.49], [s * 0.09, -0.08, 0.53], [s * 0.13, -0.17, 0.43]], [s * 0.025, -0.04, 0.48]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(body, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const make = (base, spot, seed) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, uBase: { value: new THREE.Color(base) }, uSpot: { value: new THREE.Color(spot) }, uSeed: { value: seed } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uSeed; varying vec2 vUv; varying vec3 vL; varying vec3 vW; varying vec3 vN;
        void main(){
          vUv = uv; vL = position;
          vec3 p = position;
          float tail = pow(clamp(0.5 - p.z, 0.0, 1.4), 1.7);
          p.x += sin(uTime * 2.3 + p.z * 6.0 + uSeed) * 0.105 * tail;
          p.y += sin(uTime * 3.1 + p.z * 11.0) * 0.014 * step(1.5, uv.x);
          vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uTime, uSeed; uniform sampler2D uNoise; uniform vec3 uBase, uSpot;
        varying vec2 vUv; varying vec3 vL; varying vec3 vW; varying vec3 vN;
        ${HAZE}
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float fres = pow(max(1.0 - abs(dot(normalize(vN), V)), 0.0), 2.0);
          float patchN = texture2D(uNoise, vL.zy * vec2(0.9, 1.6) + uSeed).r + texture2D(uNoise, vL.xz * 2.0).g * 0.35;
          vec3 col = mix(uBase, uSpot, smoothstep(0.72, 0.76, patchN));
          float alpha;
          if (vUv.x > 1.5) {
            float ray = pow(abs(sin(vUv.y * 90.0)), 6.0);
            float edge = smoothstep(2.0, 3.0, vUv.x);
            alpha = 0.2 + ray * 0.55 + pow(edge, 8.0) * 0.7;
            alpha *= 1.0 - edge * 0.25;
          } else {
            vec2 sc = vec2(vUv.x * 46.0, vUv.y * 38.0);
            sc.x += mod(floor(sc.y), 2.0) * 0.5;
            float scale = smoothstep(0.36, 0.5, length(fract(sc) - vec2(0.2, 0.5)) * 0.8);
            alpha = 0.09 + fres * 0.9 + scale * 0.2;
            float eye = length((vL.zy - vec2(0.38, 0.025)) * vec2(1.0, 1.15));
            if (abs(vL.x) > 0.02) {
              col = mix(col, vec3(0.0), smoothstep(0.019, 0.015, eye));
              col += vec3(3.0) * smoothstep(0.005, 0.0, abs(eye - 0.024));
              alpha = mix(alpha, 1.0, smoothstep(0.03, 0.02, eye));
            }
          }
          float scan = 0.72 + 0.28 * sin(vW.y * 7.0 - uTime * 9.0);
          float glitch = step(0.985, fract(sin(floor(uTime * 9.0) * 7.31 + floor(vW.y * 1.3)) * 437.5));
          vec3 c = haze(col * (1.25 + glitch * 2.0), vW) * alpha * scan;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const a = make(0xffd8c8, 0xff3a10, 0.2);
  const b = make(0xa8e8ff, 0x2860ff, 3.9);
  const place = (m, t, cx, cy, cz, rx, rz, speed, phase, scale, bob) => {
    const at = (s) => new THREE.Vector3(cx + Math.cos(s) * rx, cy + Math.sin(s * 2.3) * bob, cz + Math.sin(s) * rz);
    const s = t * speed + phase;
    m.position.copy(at(s));
    m.lookAt(at(s + 0.03 * Math.sign(speed)));
    m.scale.setScalar(scale);
  };
  W.koi = [a, b];
  W.animators.push((t) => {
    place(a, t, 2, 39, -88, 24, 30, 0.082, 4.17, 24, 3.5);
    place(b, t, -6, 92, -190, 62, 40, -0.06, 2.4, 38, 8);
  });
}

/** Lanes of flying cars. */
function traffic(W, scene) {
  const lanes = [
    { y: 74, z: -150, dir: 1, c: [6, 0.5, 0.3] },
    { y: 79, z: -156, dir: -1, c: [3.5, 4.5, 6] },
    { y: 138, z: -230, dir: 1, c: [6, 4, 1] },
    { y: 143, z: -236, dir: -1, c: [1, 5, 6] },
    { y: 52, z: -120, dir: -1, c: [6, 5, 4] },
  ];
  const per = 14;
  const geo = new THREE.BoxGeometry(2.6, 0.22, 0.4);
  const cars = [];
  for (const l of lanes) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...l.c) }), per);
    mesh.frustumCulled = false;
    scene.add(mesh);
    cars.push({ mesh, l, o: Array.from({ length: per }, () => ({ x: rand(-260, 260), s: rand(16, 30), dy: rand(-2, 2), dz: rand(-3, 3) })) });
  }
  const d = new THREE.Object3D();
  W.animators.push((t) => {
    for (const { mesh, l, o } of cars) {
      o.forEach((c, i) => {
        const x = ((((c.x + t * c.s * l.dir) % 520) + 520) % 520) - 260;
        d.position.set(x, l.y + c.dy + Math.sin(t + i) * 0.4, l.z + c.dz);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  });
}

function searchlights(W, scene) {
  const geo = new THREE.CylinderGeometry(14, 0.6, 340, 28, 1, true);
  geo.translate(0, 170, 0);
  const beams = [[-70, -300, 0x7ab0ff], [90, -330, 0xff8ad0], [30, -420, 0xb0a0ff]].map(([x, z, color], i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV; void main(){ vH = position.y / 340.0; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor; varying float vH; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.5); gl_FragColor = vec4(uColor * f * pow(max(1.0 - vH, 0.0), 1.7) * 0.085, 1.0); }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, 20, z);
    scene.add(m);
    return { m, i };
  });
  W.animators.push((t) => beams.forEach(({ m, i }) => m.rotation.set(Math.sin(t * 0.11 + i * 2.1) * 0.35, 0, Math.sin(t * 0.083 + i * 4) * 0.5)));
}

/** Low rain cloud lit from underneath by the city, and stars in the gaps. */
function sky(W) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uAnime: shared.uAnime, uNoise: shared.uNoise },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform float uTime, uAnime; uniform sampler2D uNoise; varying vec3 vD;
      vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }

      // one depth of stars: at most one in each cell of a grid wrapped round the sky
      vec3 stars(vec3 d, float cells, float share, float power, float size, float pix){
        vec3 id = floor(d * cells);
        vec3 h = h33(id + cells);
        if (h.x > share) return vec3(0.0);
        vec3 k = h33(id + cells + 41.3);
        float r = length(d - normalize(id + 0.25 + 0.5 * k));
        // never narrower than a pixel, so they hold still instead of sparkling
        float mag = pow(h.y, 5.0);
        float w = max(size * (0.7 + mag), pix * 0.62);
        float core = exp(-r * r / (w * w)) + exp(-r / (w * 2.6)) * 0.07 * mag;
        vec3 tint = h.z < 0.62 ? mix(vec3(0.66,0.78,1.0), vec3(1.0), h.z * 1.6) : mix(vec3(1.0), vec3(1.0,0.76,0.52), (h.z - 0.62) * 2.6);
        float twinkle = 0.82 + 0.18 * sin(uTime * (1.3 + 3.5 * k.x) + k.y * 40.0);
        return tint * core * power * (0.16 + mag * 1.9) * twinkle;
      }

      void main(){
        vec3 d = normalize(vD);
        float h = max(d.y, 0.0);
        float pix = length(fwidth(d));
        if (uAnime > 0.5) {
          // a painted anime sky: clean gradient, big hard-edged clouds, bright stars
          vec3 c = mix(vec3(0.330,0.085,0.265), vec3(0.036,0.056,0.285), smoothstep(0.02, 0.40, h));
          c = mix(c, vec3(0.003,0.007,0.072), smoothstep(0.40, 0.96, h));
          vec2 at = d.xz / (h + 0.28) + vec2(uTime * 0.0045, 0.0);
          float n = texture2D(uNoise, at * 0.135).r * 0.80 + texture2D(uNoise, at * 0.43).g * 0.20;
          float aa = fwidth(n) + 0.0015;
          float up = smoothstep(0.03, 0.22, h);
          float rim = smoothstep(0.535 - aa, 0.535 + aa, n) * up;
          float top = smoothstep(0.605 - aa, 0.605 + aa, n) * up;
          vec3 st = stars(d, 38.0, 0.075, 3.4, 0.0017, pix) + stars(d, 95.0, 0.085, 1.3, 0.0011, pix);
          c += st * (1.0 - rim) * smoothstep(0.08, 0.4, h);
          c = mix(c, vec3(0.115,0.075,0.320), rim);
          c = mix(c, vec3(0.345,0.165,0.420), top);
          gl_FragColor = vec4(c, 1.0);
          return;
        }
        vec3 col = mix(vec3(0.085,0.040,0.072), vec3(0.020,0.028,0.062), smoothstep(0.0, 0.28, h));
        col = mix(col, vec3(0.006,0.010,0.024), smoothstep(0.28, 0.9, h));
        vec2 uv = d.xz / (h + 0.22);
        vec2 drift = vec2(uTime * 0.0025, 0.0);

        // the same two broad layers of cloud...
        float broad = texture2D(uNoise, uv * 0.16 + drift).r * 0.65
                    + texture2D(uNoise, uv * 0.43 - vec2(uTime * 0.004, uTime * 0.001)).g * 0.35;
        // ...now torn at the edges and grained all the way down
        vec2 curl = vec2(texture2D(uNoise, uv * 0.31 + drift).b, texture2D(uNoise, uv * 0.31 - drift + 0.5).b) - 0.5;
        vec2 q = uv + curl * 0.55;
        float mid = texture2D(uNoise, q * 0.92 + drift * 2.0).g - 0.5;
        float fine = texture2D(uNoise, q * 2.3 - drift * 3.0).r - 0.5;
        float grain = texture2D(uNoise, q * 1.35 + drift * 4.0).a - 0.5;
        float dust = texture2D(uNoise, q * 3.9 - drift * 5.0).a - 0.5;
        float n = broad + mid * 0.17 + fine * 0.10 + grain * 0.065 + dust * 0.04;
        float seen = smoothstep(0.02, 0.25, h);
        float cloud = smoothstep(0.455, 0.69, n) * seen;
        float thick = smoothstep(0.56, 0.80, n);

        vec3 under = mix(vec3(0.115,0.052,0.085), vec3(0.040,0.050,0.095), smoothstep(0.1, 0.7, h));
        // light from different quarters of the city pools on the belly of the cloud
        float pool = texture2D(uNoise, uv * 0.21 + 0.37).b;
        under = mix(under, under * vec3(1.45,0.92,0.84), smoothstep(0.52, 0.74, pool));
        under = mix(under, under * vec3(0.70,1.02,1.32), smoothstep(0.48, 0.28, pool));
        // relief: compare with the cloud a little way toward the zenith
        float above = texture2D(uNoise, (q * 0.965) * 0.92 + drift * 2.0).g - 0.5;
        float aboveFine = texture2D(uNoise, (q * 0.985) * 2.3 - drift * 3.0).r - 0.5;
        float relief = clamp((mid - above) * 3.2 + (fine - aboveFine) * 2.2, -0.5, 0.6);
        vec3 body = under * (1.0 + relief + grain * 0.75 + dust * 0.45) * (1.0 - thick * 0.34);
        // thin edges let a little more of the glow through
        body += under * cloud * (1.0 - cloud) * 0.9;

        // high thin streaks, far above the rain cloud
        vec2 s = mat2(0.86, -0.51, 0.51, 0.86) * q;
        float streak = texture2D(uNoise, s * vec2(0.22, 1.25) + drift * 0.6).r * 0.7 + texture2D(uNoise, s * vec2(0.55, 3.4)).a * 0.3;
        float veil = smoothstep(0.50, 0.74, streak) * smoothstep(0.12, 0.5, h);
        col += vec3(0.010,0.014,0.027) * veil;

        // stars: thickest overhead, washed out near the glow of the horizon
        float clear = (1.0 - clamp(cloud * 1.35, 0.0, 1.0)) * smoothstep(0.07, 0.5, h) * (1.0 - veil * 0.55);
        if (clear > 0.002) {
          float crowd = 0.55 + 0.9 * smoothstep(0.38, 0.68, texture2D(uNoise, d.xz * 0.42 + d.y * 0.27).g);
          vec3 st = stars(d, 38.0, 0.050 * crowd, 1.25, 0.00120, pix)
                  + stars(d, 95.0, 0.065 * crowd, 0.46, 0.00082, pix)
                  + stars(d, 210.0, 0.055 * crowd, 0.17, 0.00060, pix);
          col += st * clear;
        }

        col = mix(col, body, cloud * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  W.scene.add(m);
}

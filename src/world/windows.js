// Windows with interior mapping: each pane ray-marches into a little furnished
// room, with curtains or blinds and a dirty reflective glass layer on top.
import * as THREE from 'three';
import { shared, ATMOS_GLSL } from '../core/materials.js';
import { ANIME_GLSL } from '../core/anime.js';
import { silhouetteSheet } from './people.js';

export class Windows {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.tan = [];
    this.uv = [];
    this.info = [];
    this.uniforms = {
      uEnv: { value: null },
      uHasEnv: { value: 0 },
      tPeople: { value: null },
    };
  }

  add(F, x, y, z, w, h, seed, lit) {
    const n = F.dir(0, 0, 1);
    const t = F.dir(1, 0, 0);
    const c = [[-w / 2, -h / 2, 0, 0], [w / 2, -h / 2, 1, 0], [w / 2, h / 2, 1, 1], [-w / 2, h / 2, 0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [dx, dy, u, v] = c[i];
      const p = F.world(x + dx, y + dy, z);
      this.pos.push(p.x, p.y, p.z);
      this.nrm.push(n.x, n.y, n.z);
      this.tan.push(t.x, t.y, t.z);
      this.uv.push(u, v);
      this.info.push(w, h, seed, lit);
    }
  }

  build(scene) {
    this.uniforms.tPeople.value = silhouetteSheet();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aTan', new THREE.Float32BufferAttribute(this.tan, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, ...this.uniforms },
      vertexShader: /* glsl */ `
        attribute vec3 aTan; attribute vec4 aInfo;
        varying vec2 vUv; varying vec4 vInfo; varying vec3 vW; varying vec3 vN; varying vec3 vT;
        void main(){
          vUv = uv; vInfo = aInfo; vN = normal; vT = aTan;
          vW = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise; uniform float uTime; uniform samplerCube uEnv; uniform float uHasEnv; uniform sampler2D tPeople;
        varying vec2 vUv; varying vec4 vInfo; varying vec3 vW; varying vec3 vN; varying vec3 vT;
        ${ATMOS_GLSL}
        ${ANIME_GLSL}
        float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
        float box(vec2 p, vec2 c, vec2 s){ vec2 d = abs(p - c) - s; return step(max(d.x, d.y), 0.0); }
        void main(){
          float w = vInfo.x, h = vInfo.y, seed = vInfo.z, lit = vInfo.w;
          vec3 N = normalize(vN), T = normalize(vT), B = cross(N, T);
          vec3 V = normalize(vW - cameraPosition);
          vec3 d = vec3(dot(V,T), dot(V,B), max(-dot(V,N), 0.02));
          vec3 p = vec3(vUv.x * w, vUv.y * h, 0.0);
          float depth = 1.4 + h11(seed + 1.3) * 2.0;
          vec3 mn = vec3(-0.35, -0.95, -0.01), mx = vec3(w + 0.35, h + 0.3, depth);
          vec3 inv = 1.0 / (d + vec3(1e-5));
          vec3 tf = max((mn - p) * inv, (mx - p) * inv);
          float t = min(min(tf.x, tf.y), tf.z);
          vec3 q = p + d * t;
          float kind = h11(seed + 4.1);
          vec3 lamp = kind < 0.5 ? vec3(1.0, 0.68, 0.36) : kind < 0.74 ? vec3(0.78, 0.9, 1.0)
                    : kind < 0.86 ? vec3(1.0, 0.26, 0.55) : kind < 0.93 ? vec3(0.45, 0.38, 1.0) : vec3(0.55, 1.0, 0.75);
          vec3 wallC = mix(vec3(0.55,0.47,0.36), vec3(0.32,0.34,0.38), h11(seed + 2.2));
          if (uAnime > 0.5) {
            // flat lamp colour or night blue, curtains, two slanted shines, an inked frame
            float on = step(0.12, lit);
            vec3 c = mix(vec3(0.026,0.048,0.180), lamp * 0.82, on);
            c *= 1.0 + 0.28 * step(0.60, vUv.y) * on;
            if (h11(seed + 5.7) < 0.36) c = mix(c, c * vec3(0.76,0.42,0.52), step(0.60, abs(vUv.x - 0.5) * 2.0 + sin(vUv.y * 9.0) * 0.04));
            float slant = fract((vUv.x * w + vUv.y * h * 0.8) * 0.55 + seed);
            float shine = step(abs(slant - 0.30), 0.07) + step(abs(slant - 0.46), 0.022);
            c = mix(c, c * 1.35 + vec3(0.075,0.115,0.230), shine);
            vec2 e = min(vUv, 1.0 - vUv) * vec2(w, h);
            float bar = max(1.0 - smoothstep(0.045, 0.055, min(e.x, e.y)), 1.0 - smoothstep(0.018, 0.026, abs(vUv.x - 0.5) * w));
            gl_FragColor = vec4(animeHaze(mix(c, vec3(0.010,0.008,0.030), bar), vW), 1.0);
            return;
          }
          vec3 col;
          if (t == tf.z) {
            col = wallC;
            vec2 b = vec2(q.x, q.y);
            // shelves, a cabinet, a framed print
            float sx = h11(seed + 7.0) * w;
            float shelf = box(b, vec2(sx, 0.05), vec2(0.35, 0.75));
            col = mix(col, vec3(0.13,0.08,0.05), shelf);
            if (shelf > 0.5) {
              float book = h11(floor(q.x * 22.0) + floor(q.y * 4.0) * 31.0 + seed);
              col = mix(col, vec3(book, h11(book * 9.0), h11(book * 5.0)) * 0.45, step(0.18, fract(q.y * 4.0)));
            }
            col = mix(col, vec3(0.5,0.2,0.16), box(b, vec2(w - sx * 0.7, h * 0.65), vec2(0.17, 0.22)));
            col = mix(col, vec3(0.07,0.06,0.06), box(b, vec2(h11(seed+9.0) * w, -0.55), vec2(0.5, 0.28)));
          } else if (t == tf.y) {
            if (d.y > 0.0) {
              col = vec3(0.5, 0.48, 0.44);
              vec2 lp = vec2(q.x - w * 0.5, q.z - depth * 0.5);
              col += smoothstep(0.3, 0.12, abs(lp.x)) * smoothstep(0.14, 0.05, abs(lp.y)) * 7.0;
            } else col = vec3(0.17, 0.11, 0.07) * (0.8 + 0.4 * step(0.5, fract(q.x * 5.0)));
          } else col = wallC * 0.72;
          vec3 lampPos = vec3(w * 0.5, h + 0.2, depth * 0.5);
          float fall = 1.0 / (1.0 + dot(q - lampPos, q - lampPos) * 0.55);
          vec3 interior = col * lamp * (0.16 + fall * 1.35);
          // someone at home in a few rooms
          if (h11(seed + 11.0) > 0.82) {
            float tz = (depth * 0.42) / d.z;
            vec3 s = p + d * tz;
            float cx = w * (0.3 + 0.4 * h11(seed + 3.0)) + sin(uTime * 0.23 + seed * 6.0) * 0.12;
            vec2 m = vec2((s.x - cx) / 0.914 + 0.5, (s.y + 0.98) / 1.83);
            if (tz < t && m.x > 0.0 && m.x < 1.0 && m.y > 0.0 && m.y < 1.0) {
              float k = floor(h11(seed + 17.0) * 8.0);
              float a = textureLod(tPeople, vec2((mod(k, 4.0) + m.x) * 0.25, (m.y + 1.0 - floor(k / 4.0)) * 0.5), 1.0).a;
              interior *= 1.0 - a * 0.9;
            }
          }
          float dressing = h11(seed + 5.7);
          if (dressing < 0.36) {
            // curtains
            float open = 0.12 + h11(seed + 8.0) * 0.42;
            float edge = abs(vUv.x - 0.5) * 2.0;
            float cur = step(1.0 - (1.0 - open), edge);
            float fold = 0.7 + 0.3 * sin(vUv.x * w * 44.0 + sin(vUv.x * 13.0) * 2.0);
            vec3 cc = mix(vec3(0.75,0.62,0.45), vec3(0.5,0.12,0.16), step(0.65, h11(seed + 6.0)));
            interior = mix(interior, cc * lamp * 0.55 * fold, cur);
          } else if (dressing < 0.6) {
            // venetian blinds
            float drop = step(1.0 - (0.35 + h11(seed + 8.0) * 0.75), vUv.y);
            float slat = fract(vUv.y * h * 17.0);
            vec3 bc = lamp * (0.22 + 0.35 * smoothstep(0.1, 0.9, slat)) * step(0.18, slat);
            interior = mix(interior, bc + interior * step(slat, 0.18), drop);
          } else if (dressing < 0.72) {
            // frosted privacy glass
            float n = texture2D(uNoise, vUv * vec2(w, h) * 2.3 + seed).a;
            vec2 u = vUv - vec2(0.5, 0.7);
            interior = lamp * (0.28 + 0.5 * exp(-dot(u, u) * 5.0)) * (0.8 + n * 0.4);
          }
          if (dressing >= 0.6 && dressing < 0.72 && h11(seed + 13.0) > 0.45) {
            // wired safety glass
            vec2 m = vec2(vUv.x * w, vUv.y * h) * 17.0;
            vec2 k = abs(fract(vec2(m.x + m.y, m.x - m.y) * 0.5) - 0.5);
            interior *= 1.0 - 0.45 * (1.0 - smoothstep(0.015, 0.06, min(k.x, k.y)));
          } else if (dressing >= 0.72) {
            // things left on the sill: bottles, a plant, a stack of magazines
            float sx = vUv.x * w;
            float cell = floor(sx * 7.0);
            float r = h11(cell + seed * 17.0);
            if (r > 0.55) {
              float fx = abs(fract(sx * 7.0) - 0.5);
              float top = 0.07 + h11(cell + seed * 3.0) * 0.17;
              float y = vUv.y * h;
              float shape = r > 0.8 ? step(length(vec2(fx / 7.0, y - top * 0.7)), 0.07) + step(fx, 0.12) * step(y, top * 0.6)
                                    : step(fx, y < top * 0.65 ? 0.22 : 0.08) * step(y, top);
              interior *= 1.0 - min(shape, 1.0) * 0.82;
            }
          }
          interior *= lit;
          interior += vec3(0.004, 0.005, 0.009);
          vec4 grime = texture2D(uNoise, vec2(vUv.x * w * 0.4 + seed, vUv.y * h * 0.12));
          interior *= 1.0 - smoothstep(0.5, 0.8, grime.r) * 0.45 - (1.0 - smoothstep(0.0, 0.25, vUv.y)) * 0.25;
          vec3 R = reflect(V, N);
          R.xy += (texture2D(uNoise, vUv * 0.6 + seed).rg - 0.5) * 0.06;
          vec3 refl = uHasEnv > 0.5 ? textureLod(uEnv, R, 1.0).rgb : vec3(0.02);
          float F = 0.05 + 0.95 * pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 4.0);
          vec3 c = interior * (1.0 - F) + refl * F * 1.3 + vec3(0.012,0.01,0.009) * grime.g;
          float dist = distance(cameraPosition, vW);
          if (dist < 26.0) {
            float near = 1.0 - smoothstep(12.0, 26.0, dist);
            // rain on the pane: standing beads and the odd runner
            vec2 g = vec2(vUv.x * w, vUv.y * h) * 46.0 + seed;
            vec2 id = floor(g), f = fract(g) - 0.5;
            float k = h11(id.x * 17.3 + id.y * 91.7);
            float bead = k > 0.82 ? 1.0 - smoothstep(0.1, 0.26, length(f - (vec2(h11(k * 31.0), h11(k * 57.0)) - 0.5) * 0.5)) : 0.0;
            float lane = floor(vUv.x * w * 23.0);
            float wob = sin(vUv.y * h * 23.0 + lane) * 0.14;
            float run = fract(vUv.y * h * 0.55 + uTime * (0.03 + 0.08 * h11(lane + seed)) + h11(lane * 7.0 + seed));
            float runner = step(0.86, h11(lane * 3.0 + seed * 5.0)) * (1.0 - smoothstep(0.05, 0.16, abs(fract(vUv.x * w * 23.0) - 0.5 + wob))) * smoothstep(0.3, 0.0, run);
            float drop = max(bead, runner) * near;
            c += drop * (interior * 0.55 + refl * 0.35 + vec3(0.012, 0.014, 0.02));
            // dirt packed into the corners of the frame
            vec2 e = min(vUv, 1.0 - vUv) * vec2(w, h);
            c *= 1.0 - (1.0 - smoothstep(0.0, 0.13, min(e.x, e.y))) * 0.5 * near;
          }
          gl_FragColor = vec4(applyAtmosphere(c, vW), 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
}

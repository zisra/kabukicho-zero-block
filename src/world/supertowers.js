// Towers of the kind that really get built: mirror-glass supertalls with
// stainless fins, spandrels, plant floors, setback terraces and white spires.
// No neon. What makes them read as real is the glass: every pane sits a hair off
// true, so the sky and the city break up across it the way they do in photographs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../core/materials.js';
import { ANIME_GLSL } from '../core/anime.js';
import { mulberry32 } from '../core/utils.js';
import { loft, grow, superPlan, strut, tube, placeAt, v3 } from './forms.js';

const rnd = mulberry32(60217); // its own dice
const between = (a, b) => a + (b - a) * rnd();
const TAU = Math.PI * 2;

// what a surface is
const GLASS = 0, METAL = 1, LIGHT = 2, BEACON = 3;
// which glass: bay width, floor height and coating differ
const SILVER = 0, AQUA = 1, COBALT = 2, CLEAR = 3;

const vertexShader = /* glsl */ `
attribute vec2 aF; attribute vec3 aT; attribute vec4 aP;
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec2 vF; varying vec4 vP;
void main(){
  vW = position; vN = normal; vT = aT; vF = aF; vP = aP;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform float uTime; uniform sampler2D uNoise;
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec2 vF; varying vec4 vP;
vec2 gFw; float gPix;

${ANIME_GLSL}
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec4 noiseAt(vec2 uv){ return textureLod(uNoise, uv, 0.0); }
float stripe(float d, float w, float aa){
  return (1.0 - smoothstep(w - aa * 0.5, w + aa * 0.5, abs(d))) * clamp(2.0 * w / max(aa, 1e-4) + 0.2, 0.0, 1.0);
}

// The world a mirror wall sees: the last of the dusk low in the west, a high
// moon, broken cloud, two ranks of towers with their windows, the street below.
// What a polished underside sees looking down: the lit street far below,
// its signs, and windows scattered across the roofs either side.
vec3 streetBelow(vec3 p, vec3 r){
  vec2 q = p.xz + r.xz * min(p.y / max(-r.y, 0.12), 260.0);
  float lane = 1.0 - smoothstep(3.0, 15.0, abs(q.x));
  vec3 col = vec3(0.040,0.040,0.068) + vec3(0.34,0.17,0.15) * lane;
  vec2 cell = floor(q / vec2(3.2, 4.6));
  vec2 d = fract(q / vec2(3.2, 4.6)) - 0.5;
  float h = h12(cell + 17.0);
  vec3 neon = h < 0.3 ? vec3(1.5,0.12,0.65) : h < 0.55 ? vec3(0.10,0.85,1.45) : h < 0.82 ? vec3(1.55,0.80,0.16) : vec3(1.4,0.12,0.06);
  col += neon * smoothstep(0.52, 0.08, length(d)) * step(0.42, h12(cell + 7.0)) * (lane * 0.9 + 0.07);
  col += vec3(0.85,0.60,0.34) * step(0.90, h12(floor(q / 1.9) + 3.0)) * (1.0 - lane) * 0.5;
  return col;
}

vec3 environment(vec3 r, float blur){
  float y = r.y;
  float az = atan(r.z, r.x + 1e-5);
  vec3 col = mix(vec3(0.40,0.23,0.31), vec3(0.21,0.33,0.57), smoothstep(0.0, 0.24, y));
  col = mix(col, vec3(0.088,0.145,0.290), smoothstep(0.30, 1.0, y));
  float west = max(dot(r, normalize(vec3(-0.82, 0.20, 0.55))), 0.0);
  col += vec3(1.25,0.56,0.27) * pow(west, 12.0) + vec3(0.17,0.19,0.32) * west * west;
  float moon = max(dot(r, normalize(vec3(0.74, 0.42, -0.52))), 0.0);
  col += vec3(0.30,0.46,0.80) * pow(moon, 5.0) + vec3(1.6,1.9,2.3) * pow(moon, 220.0);
  vec2 cu = r.xz / (abs(y) + 0.28);
  float n = noiseAt(cu * 0.19 + vec2(uTime * 0.002, 0.0)).r * 0.68 + noiseAt(cu * 0.57).g * 0.32;
  float cloud = smoothstep(0.44, 0.66, n) * smoothstep(-0.02, 0.2, y);
  col = mix(col, col * 0.40 + vec3(0.34,0.21,0.30), cloud * 0.9);
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float a = az * (4.0 + fk * 4.0) + fk * 3.7;
    float id = floor(a), fx = fract(a);
    float h = h11(id * 1.7 + fk * 13.0 + 40.0);
    float top = 0.04 + h * (0.52 - fk * 0.26);
    float wide = 0.31 + 0.17 * h11(id * 3.1 + fk + 40.0);
    // flat, slanted or notched roofs, a different one on each
    float roof = h11(id * 7.7 + 3.0);
    top -= roof < 0.45 ? 0.035 * step(0.5, fx) : 0.0;
    float here = step(0.45, h11(id * 5.3 + fk * 2.0 + 40.0));
    float body = (1.0 - smoothstep(wide - 0.008, wide + 0.008, abs(fx - 0.5))) * (1.0 - smoothstep(top - 0.005, top + 0.005, y)) * here;
    vec2 wg = vec2(a * 15.0, y * (75.0 + fk * 45.0));
    float lit = step(0.70, h12(floor(wg) + id * 5.0)) * step(0.25, fract(wg.x)) * step(0.45, fract(wg.y));
    // seen through night haze, so the sky behind shows in them a little; more in the farther row
    vec3 tower = mix(vec3(0.012,0.018,0.036), col, 0.34 + fk * 0.22) + vec3(1.0,0.74,0.46) * mix(lit * 0.55, 0.06, blur);
    tower += vec3(0.028,0.040,0.068) * (step(fract(wg.y * 0.5), 0.16) + step(abs(fract(a * 3.0) - 0.5), 0.05)) * (1.0 - blur);
    tower += vec3(1.0,0.2,0.12) * step(abs(y - top + 0.006), 0.005) * step(abs(fx - 0.5), 0.03) * (1.0 - blur);
    col = mix(col, tower, body * 0.93);
  }
  // the towers across the way, climbing right overhead, floor after floor of lights
  float a2 = az * 2.2 + 1.9;
  float id2 = floor(a2), fx2 = fract(a2);
  float top2 = 0.55 + 0.42 * h11(id2 * 2.3 + 71.0);
  float over = (1.0 - smoothstep(0.29, 0.32, abs(fx2 - 0.5))) * (1.0 - smoothstep(top2 - 0.012, top2 + 0.012, y))
             * smoothstep(0.14, 0.34, y) * step(0.38, h11(id2 * 4.1 + 12.0));
  float storey = y * 44.0;
  float band = step(0.45, fract(storey)) * step(0.60, h12(vec2(floor(storey), id2)))
             * step(0.28, h12(vec2(floor(a2 * 12.0), floor(storey) + id2 * 3.0)));
  vec3 warm = h11(id2 * 9.0) > 0.35 ? vec3(1.10,0.76,0.45) : vec3(0.60,0.86,1.10);
  col = mix(col, col * 0.42 + warm * mix(band * 0.70, 0.11, blur), over);
  float low = smoothstep(0.03, -0.32, y);
  float blot = smoothstep(0.5, 0.82, noiseAt(vec2(az * 0.7, y * 0.9)).g);
  vec3 neon = h11(floor(az * 4.0) + 2.0) > 0.5 ? vec3(0.75,0.20,0.40) : vec3(0.80,0.48,0.18);
  return mix(col, vec3(0.045,0.026,0.036) + neon * blot, low);
}

// the spines on a shelf
vec3 spine(float k){
  return k < 0.25 ? vec3(0.52,0.11,0.08) : k < 0.48 ? vec3(0.10,0.19,0.42) : k < 0.70 ? vec3(0.66,0.60,0.48) : k < 0.86 ? vec3(0.09,0.28,0.20) : vec3(0.74,0.50,0.12);
}

float blob(vec2 p, vec2 r){ return step(length(p / r), 1.0); }

// The office behind the glass, found by following the view ray inside: ceiling
// grid and downlights, a back wall with shelves, doors and screens, planting and
// partitions half way, and desks by the window with whoever is still at them.
// 'glow' comes back with anything that shines by itself.
vec3 office(vec3 p, vec3 d, float H, vec2 id, float seed, out vec3 glow){
  glow = vec3(0.0);
  float ty = d.y > 0.0 ? (H - p.y) / max(d.y, 1e-4) : p.y / max(-d.y, 1e-4);
  float tz = 7.0 / d.z;
  float hit = min(ty, tz);
  vec3 q = p + d * hit;
  float seen = 1.0 - smoothstep(0.05, 0.17, gPix);   // can single objects be made out?
  vec3 room;
  if (ty < tz) {
    if (d.y > 0.0) {
      vec2 c = fract(vec2(q.x / 2.4, q.z / 1.6));
      float fitting = (1.0 - smoothstep(0.07, 0.13, abs(c.y - 0.5))) * step(0.22, c.x);
      room = vec3(0.30) + mix(fitting * 3.4, 0.5, clamp(gPix * 1.6, 0.0, 1.0));
      room *= 1.0 - 0.5 * stripe(fract(q.x / 4.8) - 0.5, 0.012, 0.01);
      vec2 tile = fract(q.xz / 0.6);
      room *= 1.0 - 0.30 * seen * max(step(tile.x, 0.07), step(tile.y, 0.07));
      vec2 can = fract(q.xz / 1.2 + 0.25) - 0.5;
      float h = h12(floor(q.xz / 1.2 + 0.25) + id.y);
      if (h > 0.84) room *= 1.0 - 0.7 * seen * step(max(abs(can.x), abs(can.y)), 0.19) * step(0.35, fract(can.y * 14.0));
      else if (h < 0.5) room += seen * 3.2 * (1.0 - smoothstep(0.05, 0.085, length(can)));
    } else {
      room = vec3(0.11,0.085,0.065) * (0.6 + 0.8 * h12(floor(q.xz / 0.6) + id.y));
    }
    room *= 1.0 - 0.4 * clamp(q.z / 7.0, 0.0, 1.0);
  } else {
    float cell = floor(q.x / 2.9);
    float k = h12(vec2(cell, id.y + seed));
    float u = fract(q.x / 2.9), v = q.y / H;
    room = mix(vec3(0.40,0.32,0.23), vec3(0.17,0.22,0.27), step(0.5, fract(k * 7.0)));
    if (k < 0.24) {
      float row = floor(q.y / 0.38), book = floor(q.x / 0.085);
      float level = fract(q.y / 0.38);
      vec3 shelf = spine(h12(vec2(book, row + cell))) * step(level, 0.45 + 0.45 * h12(vec2(book + 3.0, row))) + vec3(0.03,0.02,0.015);
      shelf = mix(shelf, vec3(0.46,0.34,0.22), step(level, 0.10));
      room = mix(room, mix(vec3(0.24,0.17,0.12), shelf, seen), step(0.07, u) * step(u, 0.93) * step(v, 0.86));
    } else if (k < 0.40) {
      float door = step(abs(u - 0.5), 0.17) * step(v, 0.76);
      float frame = step(abs(u - 0.5), 0.205) * step(v, 0.795) - door;
      room = mix(room, vec3(0.075,0.050,0.038), door);
      room = mix(room, vec3(0.75,0.68,0.58), frame * seen);
      room += seen * vec3(0.9,0.8,0.5) * blob(vec2((u - 0.615) * 2.9, q.y - 1.05), vec2(0.05, 0.05)) * door;
      room += seen * vec3(0.2,1.6,0.6) * step(abs(u - 0.5), 0.07) * step(abs(v - 0.86), 0.028);
    } else if (k < 0.52) {
      float screen = step(abs(u - 0.5), 0.29) * step(abs(v - 0.56), 0.18);
      float bars = 0.35 + 0.9 * step(h12(vec2(floor(q.x * 7.0), cell)), (v - 0.38) * -2.6 + 0.9) * step(0.25, fract(q.x * 7.0));
      room = mix(room, vec3(0.04), step(abs(u - 0.5), 0.31) * step(abs(v - 0.56), 0.20));
      glow += vec3(0.16,0.48,0.95) * screen * mix(0.75, bars, seen) * 0.55;
    } else if (k < 0.68) {
      vec2 fr = vec2(fract(q.x / 0.97) - 0.5, v - 0.56);
      float art = step(abs(fr.x), 0.32) * step(abs(fr.y), 0.15) * seen;
      room = mix(room, vec3(0.06), step(abs(fr.x), 0.36) * step(abs(fr.y), 0.18) * seen);
      room = mix(room, spine(h12(vec2(floor(q.x / 0.97), id.y))) * (0.8 + 1.2 * step(0.0, fr.y + fr.x * 0.4)), art);
    } else if (k < 0.84) {
      // a glazed meeting room, its table and chair backs
      room *= 0.7;
      float table = step(abs(v - 0.29), 0.022) * step(abs(u - 0.5), 0.36);
      float chairs = blob(vec2(fract(q.x / 0.62) - 0.5, (q.y - 1.0) / 0.62), vec2(0.27, 0.42)) * step(abs(u - 0.5), 0.34);
      room = mix(room, vec3(0.03,0.028,0.03), max(table, chairs) * seen);
      room = mix(room, vec3(0.85), stripe(fract(q.x / 0.97) - 0.5, 0.017, 0.02) * seen);
    }
    room *= 0.65 + 0.7 * smoothstep(0.3, 1.0, v);
  }
  // half way back: pot plants and low screens between teams
  float t2 = 3.6 / d.z;
  if (t2 < hit) {
    vec3 m = p + d * t2;
    float cell = floor(m.x / 2.3);
    float k = h12(vec2(cell, id.y * 5.0 + seed));
    float u = (fract(m.x / 2.3) - 0.5) * 2.3;
    if (k > 0.78) {
      float leaf = step(length(vec2(u / 0.42, (m.y - 1.05) / 0.62)) + (noiseAt(m.xy * 0.83 + cell).a - 0.5) * 2.6, 1.0);
      room = mix(room, vec3(0.025,0.115,0.032) * (0.5 + 1.2 * noiseAt(m.xy * 1.9).a), leaf);
      room = mix(room, vec3(0.16,0.085,0.045), step(abs(u), 0.19) * step(m.y, 0.46));
    } else if (k < 0.24) {
      room = mix(room, room * 0.45 + vec3(0.07,0.085,0.10), step(m.y, 1.42) * step(abs(u), 0.98));
      room = mix(room, vec3(0.5), step(abs(m.y - 1.42), 0.022) * step(abs(u), 0.98) * seen);
    }
  }
  // by the window: desks, screens, chairs, and someone working late
  float t1 = 1.4 / d.z;
  if (t1 < hit) {
    vec3 m = p + d * t1;
    float desk = floor(m.x / 1.7);
    float u = fract(m.x / 1.7) * 1.7;
    float used = step(0.34, h12(vec2(desk, id.y + seed + 2.0)));
    float h = h12(vec2(desk * 3.1, id.y + seed));
    float top = step(abs(m.y - 0.74), 0.032) * step(abs(u - 0.82), 0.74);
    float legs = step(m.y, 0.74) * max(step(abs(u - 0.14), 0.028), step(abs(u - 1.50), 0.028));
    float cabinet = step(m.y, 0.68) * step(abs(u - 0.36), 0.17);
    float stand = step(abs(u - 0.70), 0.022) * step(0.74, m.y) * step(m.y, 0.90);
    float chair = max(blob(vec2(u - 1.30, m.y - 0.86), vec2(0.21, 0.31)), step(abs(u - 1.30), 0.035) * step(m.y, 0.6));
    float screen = step(abs(u - 0.70), 0.27) * step(abs(m.y - 1.08), 0.175);
    float solid = used * max(max(top, legs), max(cabinet, max(stand, max(chair, screen))));
    room = mix(room, vec3(0.022,0.020,0.021), solid * mix(0.75, 1.0, seen));
    float lit = used * screen * step(0.46, h) * step(abs(u - 0.70), 0.245) * step(abs(m.y - 1.08), 0.15);
    glow += vec3(0.20,0.48,0.80) * lit * mix(0.6, 0.35 + 0.8 * step(0.4, fract(m.y * 21.0)) * step(h12(vec2(floor(m.y * 21.0), desk)) * 0.5 - 0.1, u - 0.45), seen);
    // desk lamp, papers, a mug
    if (h > 0.82) glow += vec3(2.2,1.35,0.55) * used * blob(vec2(u - 1.12, m.y - 1.10), vec2(0.07, 0.05)) * seen;
    room = mix(room, vec3(0.8), used * step(abs(m.y - 0.79), 0.018) * step(abs(u - 1.02), 0.11) * seen);
    if (h12(vec2(desk, id.y * 3.3 + seed)) > 0.87) {
      float who = max(blob(vec2(u - 1.27, m.y - 1.42), vec2(0.115, 0.14)), blob(vec2(u - 1.30, m.y - 1.02), vec2(0.22, 0.33)));
      room = mix(room, vec3(0.018,0.014,0.014), used * who);
    }
  }
  return room;
}

vec3 glassWall(vec3 N, vec3 V){
  float tint = floor(vP.w + 0.5);
  float seed = vP.y;
  float bay = tint < 0.5 ? 1.4 : tint < 1.5 ? 1.55 : tint < 2.5 ? 1.5 : 1.25;
  float fh = tint > 2.5 ? 3.5 : 3.9;
  vec3 T = normalize(vT - N * dot(vT, N));
  vec3 B = cross(N, T);
  vec2 g = vec2(vF.x / bay, vF.y / fh);
  vec2 fw = gFw / vec2(bay, fh);
  vec2 id = floor(g), f = fract(g);
  float far = smoothstep(0.3, 0.85, max(fw.x, fw.y));
  float px = max(gFw.x, gFw.y);                    // metres of wall under one pixel
  float mid = 1.0 - smoothstep(0.12, 0.34, px);    // near enough for the extra bars
  float fine = 1.0 - smoothstep(0.035, 0.095, px); // near enough for handles and screws

  const float sill = 0.23, vent = 0.43, head = 0.84;
  float low = step(sill, f.y) * step(f.y, vent);   // the small window under each pane
  float open = low * step(0.91, h12(id * 1.91 + seed + 15.0)) * mid;

  // each pane is set a fraction off true and bellies in the middle; the whole wall ripples
  float light = step(vent, f.y) + step(head, f.y);
  vec2 set = vec2(h12(id + seed), h12(id * 1.37 + seed + 7.0)) - 0.5;
  vec2 own = vec2(h12(id + light * 17.0 + seed), h12(id * 1.53 + light * 5.0 + seed)) - 0.5;
  float belly = h12(id + seed + 3.0) - 0.3;
  vec2 ripple = vec2(noiseAt(vF * 0.019 + seed).r, noiseAt(vF * 0.016 + seed + 0.37).g) - 0.5;
  vec2 bend = (set * 0.024 + own * 0.018 + (f - 0.5) * belly * 0.060) * (1.0 - far) + ripple * 0.050;
  bend.y += open * 0.24;
  vec3 Np = normalize(N + T * bend.x + B * bend.y);
  float cosi = clamp(dot(-V, Np), 0.0, 1.0);
  float F0 = tint < 0.5 ? 0.46 : tint < 1.5 ? 0.40 : tint < 2.5 ? 0.48 : 0.30;
  float F = F0 + (1.0 - F0) * pow(1.0 - cosi, 4.0);
  vec3 coat = tint < 0.5 ? vec3(0.88,0.97,1.08) : tint < 1.5 ? vec3(0.58,1.00,1.02) : tint < 2.5 ? vec3(0.58,0.80,1.22) : vec3(0.96,1.03,1.03);
  vec3 refl = environment(reflect(V, Np), far) * coat * (1.0 + (h12(id + seed + 11.0) - 0.5) * 0.22 * (1.0 - far));
  // the odd replaced pane never quite matches
  refl *= mix(vec3(1.0), vec3(0.74,0.93,0.84), step(0.955, h12(id + light + seed + 31.0)) * (1.0 - far));

  // whole floors of offices left on, and the odd room besides
  float zone = floor(vF.x / (bay * 7.0) + h11(id.y + seed) * 5.0);
  float fr = h12(vec2(id.y, seed * 3.1));
  float zr = h12(vec2(zone, id.y) + seed);
  float on = fr > 0.72 ? step(0.16, zr) : step(0.82, zr);
  vec3 lamp = h12(vec2(zone * 3.0, floor(id.y / 4.0) + seed)) > 0.28 ? vec3(1.0,0.74,0.47) : vec3(0.78,0.90,1.0);
  float power = on * (0.45 + 0.75 * h12(vec2(zone, id.y * 7.0)));

  vec3 inside = lamp * power * 0.22;
  if (far < 0.999) {
    float H = fh * (1.0 - sill);
    vec3 d = vec3(dot(V, T), dot(V, B), max(-dot(V, N), 0.05));
    vec3 p = vec3(vF.x, clamp((f.y - sill) * fh, 0.02, H - 0.02), 0.0);
    vec3 glow;
    vec3 room = office(p, d, H, id, seed, glow);
    vec3 close = room * lamp * (power * 0.80 + 0.007) + glow * (0.22 + power * 0.25);
    // columns behind the glass
    close *= 1.0 - 0.92 * stripe(fract(vF.x / (bay * 5.0)) - 0.5, 0.032, gFw.x / (bay * 5.0));
    float shade = h12(id + seed + 21.0);
    vec3 cloth = lamp * (power * 0.24 + 0.008);
    if (shade > 0.80) {
      // slatted blinds drawn to different heights, with their pull cord
      float drop = step(1.0 - 0.8 * h12(id + 5.0), (f.y - sill) / (1.0 - sill));
      float slat = mix(0.78, 0.50 + 0.55 * smoothstep(0.15, 0.55, fract(f.y * fh / 0.12)), mid);
      close = mix(close, cloth * slat * 1.2, drop);
      close = mix(close, cloth * 1.6, stripe(f.x - 0.86, 0.006, fw.x) * mid * step(sill, f.y));
    } else if (shade > 0.73) {
      // upright blinds, turned part open
      float blade = fract(f.x * bay / 0.14);
      close = mix(close, cloth * (0.65 + 0.6 * blade), mix(0.55, step(blade, 0.72), mid) * step(f.y, head));
    } else if (shade < 0.07) {
      // a curtain bunched to one side
      float side = h12(id + 8.0) > 0.5 ? f.x : 1.0 - f.x;
      close = mix(close, cloth * vec3(1.1,0.72,0.55) * (0.6 + 0.5 * sin(f.x * 46.0)), step(side, 0.28 + 0.05 * sin(f.y * 7.0)));
    }
    inside = mix(close, inside, far);
  }
  F *= 1.0 - 0.22 * on * (1.0 - far);
  vec3 col = inside * (1.0 - F * 0.7) + refl * F;

  // frames are duller than the glass they hold
  vec3 sheen = refl * 0.52 + vec3(0.018,0.023,0.033);
  float ex = f.x * bay, ey = f.y * fh;
  // spandrel: the back-painted strip that hides each floor slab, finely ribbed
  float sp = mix(1.0 - smoothstep(sill - fw.y * 0.5, sill + fw.y * 0.5, f.y), sill, clamp(fw.y * 1.6 - 0.5, 0.0, 1.0));
  col = mix(col, refl * F * (tint < 1.5 ? 0.80 : 0.66) + vec3(0.005,0.007,0.012), sp);
  col *= 1.0 - 0.34 * sp * mid * stripe(fract(ey / 0.17) - 0.5, 0.15, gFw.y / 0.17);
  // some spandrel panels are air intakes
  float intake = step(0.84, h12(id + seed + 61.0)) * step(abs(f.x - 0.5), 0.32) * step(abs(ey - 0.45), 0.24) * mid;
  col = mix(col, mix(vec3(0.003), sheen * 0.55, step(0.55, fract(ex / 0.075))), intake);

  float transom = stripe(f.y - sill, 0.028 / fh, fw.y) + stripe(min(f.y, 1.0 - f.y), (tint > 0.5 && tint < 1.5 ? 0.15 : 0.035) / fh, fw.y);
  float mullion = stripe(min(f.x, 1.0 - f.x), (tint > 1.5 && tint < 2.5 ? 0.014 : 0.030) / bay, fw.x);
  // finer glazing bars cut every pane into lights
  float bars = stripe(f.y - vent, 0.022 / fh, fw.y) + stripe(f.y - head, 0.016 / fh, fw.y) + stripe(f.x - 0.5, 0.011 / bay, fw.x) * low;
  col = mix(col, sheen, clamp(transom, 0.0, 1.0) * 0.9);
  col = mix(col, sheen * 0.85, clamp(bars, 0.0, 1.0) * 0.85);
  col = mix(col, sheen * 0.7, mullion * 0.85);
  // every frame has a bright edge and a shadow edge, so it stands proud of the glass
  float lip = stripe(ex - 0.058, 0.009, gFw.x) + stripe(ey - sill * fh - 0.052, 0.009, gFw.y) + stripe(ey - vent * fh - 0.040, 0.008, gFw.y);
  float under = stripe(ex - bay + 0.058, 0.017, gFw.x) + stripe(ey - sill * fh + 0.056, 0.017, gFw.y)
              + stripe(ey - vent * fh + 0.042, 0.013, gFw.y) + stripe(ey - head * fh + 0.036, 0.012, gFw.y);
  col += (refl * 0.45 + vec3(0.055,0.068,0.090)) * clamp(lip, 0.0, 1.0) * mid;
  col *= 1.0 - 0.7 * clamp(under, 0.0, 1.0) * mid;
  // an open window: the dark gap under the sash, its bright bottom rail, the stay arms
  col = mix(col, vec3(0.003), open * step(f.y, sill + 0.05));
  col += (refl + vec3(0.18,0.22,0.28)) * open * stripe(ey - (sill + 0.056) * fh, 0.024, gFw.y);
  col = mix(col, sheen, open * stripe(abs(f.x - 0.5) - 0.36, 0.006, fw.x) * step(f.y, sill + 0.05));

  if (fine > 0.0) {
    float handle = low * step(abs(ex - bay * 0.25), 0.095) * step(abs(ey - sill * fh - 0.15), 0.02);
    col = mix(col, vec3(0.36,0.40,0.46), handle * fine);
    vec2 corner = vec2(min(ex, bay - ex), min(ey, fh - ey));
    float screw = 1.0 - smoothstep(0.022, 0.022 + px, length(corner - 0.105));
    col = mix(col, sheen * 2.0 + 0.06, screw * fine);
    // rubber gasket, and raindrops standing on the glass
    col *= 1.0 - 0.75 * fine * clamp(stripe(corner.x - 0.036, 0.008, gFw.x) + stripe(corner.y - 0.036, 0.008, gFw.y), 0.0, 1.0);
    vec2 dg = vF / 0.095;
    float wet = h12(floor(dg) + seed);
    vec2 at = fract(dg) - 0.5 - (vec2(fract(wet * 13.0), fract(wet * 29.0)) - 0.5) * 0.5;
    float bead = step(0.90, wet) * (1.0 - smoothstep(0.08, 0.2, length(at)));
    col += (refl * 0.30 + 0.018) * bead * fine * (1.0 - sp) * step(0.0, at.y + 0.04);
  }
  // rain runs off every ledge and leaves its tracks down the glass below
  float track = noiseAt(vec2(vF.x * 0.37, vF.y * 0.019) + seed).g;
  col *= 1.0 - smoothstep(0.54, 0.78, track) * smoothstep(0.3, 1.0, f.y) * 0.28;
  col *= 0.92 + 0.16 * noiseAt(vF * 0.23 + seed).a;

  if (tint < 0.5) {
    // stainless blades standing off the wall: they widen as you look along it
    float graze = dot(V, T);
    float w = 0.05 + min(abs(graze) / max(-dot(V, N), 0.12) * 0.13, 0.36);
    float x = graze > 0.0 ? f.x : 1.0 - f.x;
    float fin = mix(1.0 - smoothstep(w - fw.x * 0.5, w + fw.x * 0.5, x), w, clamp(fw.x * 2.0 - 0.5, 0.0, 1.0));
    vec3 side = T * (graze > 0.0 ? -1.0 : 1.0);
    float lit = dot(side, normalize(vec3(-0.82, 0.20, 0.55))) * 0.5 + 0.5;
    vec3 blade = mix(vec3(0.055,0.075,0.115), vec3(0.62,0.54,0.52), lit * lit);
    // fixing brackets down each blade
    blade *= 1.0 - 0.5 * stripe(fract(ey / 0.975) - 0.5, 0.02, gFw.y / 0.975) * mid;
    col = mix(col, blade, fin * 0.92);
    col += vec3(0.55,0.62,0.75) * stripe(x - w, 0.010, fw.x) * 0.55;
  }

  // plant floors: banks of louvres every couple of dozen storeys
  float every = tint < 0.5 ? 19.0 : 16.0;
  if (mod(id.y + floor(h11(seed) * 3.0), every) < 2.0) {
    float s = fract(vF.y / 0.42);
    float aa = clamp(gFw.y / 0.42, 0.0, 1.0);
    float blade = mix(smoothstep(0.0, 0.3, s) * (1.0 - smoothstep(0.55, 0.75, s)), 0.45, clamp(aa * 1.6 - 0.2, 0.0, 1.0));
    vec3 louvre = mix(vec3(0.004,0.005,0.008), refl * 0.5 + 0.035, blade);
    // round exhaust mouths set among them
    vec2 fan = vec2(ex - bay * 0.5, mod(vF.y, fh) - fh * 0.5);
    float has = step(0.72, h12(id + seed + 77.0)) * mid;
    float r = length(fan);
    louvre = mix(louvre, vec3(0.003) + sheen * 0.35 * step(0.5, fract(atan(fan.y, fan.x + 1e-5) * 1.91 + uTime * 3.0)), has * (1.0 - smoothstep(0.5, 0.5 + px, r)));
    louvre = mix(louvre, sheen, has * stripe(r - 0.55, 0.045, px));
    col = mix(louvre, sheen, mullion * 0.6 + stripe(min(f.y, 1.0 - f.y), 0.05, fw.y));
  }

  // floodlights on each setback wash up the first floors above it
  if (vP.z > 0.5) {
    float up = vF.y - vP.z;
    col += vec3(1.0,0.83,0.60) * step(0.0, up) * exp(-max(up, 0.0) / 5.5) * (0.10 + mullion * 0.55 + transom * 0.12);
  }
  return col;
}

// the mirrored panels under every overhang
vec3 underSkin(vec3 N, vec3 V){
  vec2 g = vW.xz / 1.5;
  vec2 f = fract(g), id = floor(g);
  float aa = gPix / 1.5;
  vec2 lean = (vec2(h12(id + 3.0), h12(id * 1.7 + 9.0)) - 0.5) * clamp(1.4 - aa * 2.0, 0.0, 1.0);
  vec2 warp = vec2(noiseAt(vW.xz * 0.031).r, noiseAt(vW.xz * 0.027 + 0.4).g) - 0.5;
  vec3 Np = normalize(N + vec3(lean.x * 0.06 + warp.x * 0.18, 0.0, lean.y * 0.06 + warp.y * 0.18));
  float F = 0.34 + 0.66 * pow(1.0 - clamp(dot(-V, Np), 0.0, 1.0), 3.0);
  vec3 col = streetBelow(vW, reflect(V, Np)) * F * vec3(0.86,0.95,1.10) + vec3(0.010,0.014,0.026);
  return col * (1.0 - 0.45 * stripe(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), 0.012, aa));
}

vec3 metalSkin(vec3 N, vec3 V){
  vec3 r = reflect(V, N);
  vec3 col = environment(r, 0.8) * 0.78 + vec3(0.030,0.036,0.048) * (1.0 + max(N.y, 0.0));
  col *= 0.86 + 0.28 * noiseAt(vec2(vF.x * 0.8, vF.y * 0.045) + vP.y).r;
  col *= 1.0 - 0.45 * stripe(fract(vF.y / 3.9) - 0.5, 0.004, gFw.y / 3.9);
  if (N.y < -0.7) col = underSkin(N, V) * 0.85;
  return col;
}

vec3 plantSkin(vec3 N){
  float a = noiseAt(vW.xz * 1.7 + vW.y * 0.9).a, b = noiseAt(vW.xy * 0.8 + vW.z * 0.4).g;
  float m = smoothstep(0.34, 0.68, a * 0.65 + b * 0.35);
  vec3 col = mix(vec3(0.002,0.009,0.006), vec3(0.020,0.078,0.032), m);
  // lit from the lamps on the balcony below
  col += vec3(0.11,0.085,0.030) * pow(clamp(0.35 - N.y * 0.65, 0.0, 1.0), 2.0) * m;
  return col + vec3(0.018,0.032,0.060) * max(N.y, 0.0) * a;
}

vec3 roofSkin(){
  vec2 g = vW.xz / 1.25;
  vec2 f = fract(g);
  float seam = max(stripe(min(f.x, 1.0 - f.x), 0.02, gPix / 1.25), stripe(min(f.y, 1.0 - f.y), 0.02, gPix / 1.25));
  return vec3(0.030,0.036,0.050) * (0.75 + 0.55 * h12(floor(g))) * (1.0 - seam * 0.6);
}

vec3 air(vec3 col, float dist){
  float h = clamp(vW.y / 300.0, 0.0, 1.0);
  vec3 hc = mix(vec3(0.085,0.044,0.074), vec3(0.030,0.044,0.095), sqrt(h));
  col = mix(col, hc, 1.0 - exp(-max(dist - 60.0, 0.0) * mix(0.0025, 0.0008, h)));
  // a ribbon of cloud snagged around the upper floors
  float n = noiseAt(vW.xz * 0.006 + vec2(uTime * 0.005, vW.y * 0.003)).r;
  float t = (vW.y - 205.0) / 17.0;
  return mix(col, vec3(0.135,0.078,0.118), exp(-t * t) * smoothstep(0.38, 0.72, n) * 0.8);
}

// anime mode: sky-blue glass, white floor lines, one broad slanting shine
vec3 animeSilver(vec3 N, float kind){
  float face = step(0.12, dot(N, normalize(vec3(0.6, 0.35, 0.7))));
  if (kind > 3.5) return mix(vec3(0.016,0.085,0.075), vec3(0.075,0.290,0.150), step(0.0, N.y + (noiseAt(vW.xz * 0.45 + vW.y * 0.31).g - 0.5) * 1.6));
  if (kind > 2.5) return vec3(1.0,0.10,0.08) * (0.1 + step(fract(uTime * 0.55 + vP.y), 0.16));
  if (kind > 1.5) return vec3(1.0,0.84,0.56);
  if (N.y < -0.7) {
    vec2 g = vW.xz / 3.0;
    return mix(vec3(0.030,0.026,0.095), vec3(0.130,0.115,0.285), animeRect(fract(g), vec2(0.04), vec2(0.96), fwidth(g) * 1.2));
  }
  if (kind > 0.5) return face > 0.5 ? vec3(0.37,0.41,0.66) : vec3(0.12,0.12,0.31);
  if (N.y > 0.9) return vec3(0.15,0.15,0.29);
  float tint = floor(vP.w + 0.5);
  float bay = tint < 0.5 ? 1.4 : tint < 1.5 ? 1.55 : tint < 2.5 ? 1.5 : 1.25;
  vec2 g = vec2(vF.x / (bay * 2.0), vF.y / (tint > 2.5 ? 3.5 : 3.9));
  vec2 id = floor(g), f = fract(g), fw = fwidth(g);
  float far = smoothstep(0.22, 0.6, max(fw.x, fw.y));
  vec3 body = tint < 0.5 ? vec3(0.150,0.360,0.660) : tint < 1.5 ? vec3(0.045,0.400,0.520) : tint < 2.5 ? vec3(0.060,0.185,0.600) : vec3(0.250,0.470,0.690);
  body *= face > 0.5 ? 1.0 : 0.46;
  body = mix(body * 0.42, body * 0.88 + 0.012, smoothstep(30.0, 150.0, vW.y));
  float d = fract((vF.x + vF.y * 0.55) / 27.0 + vP.y * 0.13);
  body = mix(body, mix(body, vec3(0.80,0.92,1.0), 0.5), step(d, 0.15) + step(0.19, d) * step(d, 0.215));
  float on = step(0.77, h12(vec2(floor(g.x / 3.5), id.y) + vP.y));
  vec3 col = mix(body, vec3(0.98,0.72,0.34), on * mix(animeRect(f, vec2(-1.0, 0.28), vec2(2.0, 0.84), fw), 0.45, far));
  col = mix(col, vec3(0.012,0.018,0.072), (1.0 - animeRect(f, vec2(0.035, -1.0), vec2(0.965, 2.0), fw)) * (1.0 - far));
  col = mix(col, face > 0.5 ? vec3(0.46,0.53,0.80) : vec3(0.17,0.19,0.42), (1.0 - animeRect(f, vec2(-1.0, 0.085), vec2(2.0, 1.5), fw)) * (1.0 - far * 0.75));
  return col;
}

void main(){
  vec3 N = normalize(vN);
  vec3 toP = vW - cameraPosition;
  float dist = length(toP);
  vec3 V = toP / dist;
  gFw = fwidth(vF);
  gPix = length(fwidth(vW)) * 0.75;
  float kind = floor(vP.x + 0.5);
  if (uAnime > 0.5) { gl_FragColor = vec4(animeHaze(animeSilver(N, kind), vW), 1.0); return; }
  vec3 col;
  if (kind < 0.5) col = N.y > 0.9 ? roofSkin() : N.y < -0.7 ? underSkin(N, V) : glassWall(N, V);
  else if (kind < 1.5) col = metalSkin(N, V);
  else if (kind < 2.5) col = vec3(1.0,0.86,0.68) * vP.z * 0.45 / (1.0 + max(dist - 60.0, 0.0) / 220.0);
  else if (kind < 3.5) col = vec3(1.0,0.07,0.03) * vP.z * (0.04 + step(fract(uTime * 0.55 + vP.y), 0.16));
  else col = plantSkin(N);
  gl_FragColor = vec4(air(col, dist), 1.0);
}`;

/** Collects a tower's parts and turns them into one mesh. */
export class Facades {
  constructor(group) {
    this.group = group;
    this.material = new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime, uAnime: shared.uAnime, uNoise: shared.uNoise }, vertexShader, fragmentShader });
    this.parts = [];
    this.bodies = []; // what the current tower is made of, for finework.js
    this.faces = [];
    this.triangles = 0;
  }

  /** `base` is the setback height for glass, or the brightness for lights. */
  add(geo, kind, { seed = 0, base = 0, tint = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal, own = g.attributes.aF;
    const f = new Float32Array(p.count * 2), t = new Float32Array(p.count * 3), s = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      let tx = n.getZ(i), tz = -n.getX(i);
      const len = Math.hypot(tx, tz);
      if (len < 1e-3) { tx = 1; tz = 0; } else { tx /= len; tz /= len; }
      t.set([tx, 0, tz], i * 3);
      s.set([kind, seed, base, tint], i * 4);
      f[i * 2] = own ? own.getX(i) : p.getX(i) * tx + p.getZ(i) * tz;
      f[i * 2 + 1] = own ? own.getY(i) : p.getY(i);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.array), 3));
    out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n.array), 3));
    out.setAttribute('aF', new THREE.BufferAttribute(f, 2));
    out.setAttribute('aT', new THREE.BufferAttribute(t, 3));
    out.setAttribute('aP', new THREE.BufferAttribute(s, 4));
    this.parts.push(out);
  }

  finish() {
    if (!this.parts.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(this.parts, false), this.material);
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.triangles += mesh.geometry.attributes.position.count / 3;
    this.parts.forEach((g) => g.dispose());
    this.parts.length = 0;
  }
}

// ---- parts ----------------------------------------------------------------------

/** Calls fn every `spacing` metres round an outline, with the outward direction. */
function around(plan, spacing, fn) {
  let next = spacing / 2;
  for (let i = 0; i < plan.length; i++) {
    const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % plan.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-4) continue;
    for (; next < len; next += spacing) fn(ax + ((bx - ax) * next) / len, az + ((bz - az) * next) / len, -(bz - az) / len, (bx - ax) / len);
    next -= len;
  }
}

/** A glass balustrade's steelwork: posts and a handrail. */
function rail(R, cx, cz, plan, y) {
  around(plan, 1.25, (x, z) => R.add(new THREE.BoxGeometry(0.06, 1.1, 0.06).translate(cx + x, y + 0.55, cz + z), METAL));
  for (let i = 0; i < plan.length; i++) {
    const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % plan.length];
    if (Math.hypot(bx - ax, bz - az) > 0.05) R.add(strut(v3(cx + ax, y + 1.12, cz + az), v3(cx + bx, y + 1.12, cz + bz), 0.045, 0.045, 5), METAL);
  }
}

/** Rooftop machinery. */
function plant(R, x, y, z, spread) {
  for (let i = 0; i < 4; i++) {
    const w = between(0.7, 1.9), h = between(0.5, 1.5), d = between(0.7, 1.7);
    const px = x + between(-spread, spread), pz = z + between(-spread, spread);
    R.add(new THREE.BoxGeometry(w, h, d).translate(px, y + h / 2, pz), METAL, { seed: i });
    R.add(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12).translate(px, y + h + 0.1, pz), METAL, { seed: i + 3 });
  }
}

/** The window cleaners' crane, parked on a ledge with its cradle hanging. */
function crane(R, x, y, z, dx, dz) {
  const head = v3(x, y + 3.2, z), tip = v3(x + dx * 5, y + 4.1, z + dz * 5);
  R.add(new THREE.BoxGeometry(1.8, 1.0, 1.8).translate(x, y + 0.5, z), METAL, { seed: 5 });
  R.add(strut(v3(x, y + 1, z), head, 0.32, 0.26, 10), METAL, { seed: 2 });
  R.add(strut(v3(x - dx * 2, y + 2.9, z - dz * 2), tip, 0.2, 0.12, 8), METAL, { seed: 8 });
  const low = tip.y - 7.5;
  for (const k of [-0.8, 0.8]) R.add(strut(tip, v3(tip.x - dz * k, low, tip.z + dx * k), 0.025, 0.025, 4), METAL);
  R.add(new THREE.BoxGeometry(2, 0.8, 0.7).rotateY(Math.atan2(dx, dz)).translate(tip.x, low - 0.4, tip.z), METAL, { seed: 9 });
  R.add(new THREE.SphereGeometry(0.14, 8, 6).translate(tip.x, tip.y + 0.2, tip.z), LIGHT, { base: 8 });
}

/** One straight run of curtain wall, with everything that finishes it off at the top. */
function tier(R, o, { seed, tint, base = 0, fins = 0, finDepth = 0.32, ledges = false, rails = false }) {
  R.add(loft({ ...o, levels: 1, capBottom: false, capTop: false }), GLASS, { seed, tint, base });
  const top = o.y1;
  R.bodies.push({ o: { ...o, levels: 1 }, floor: tint === CLEAR ? 3.5 : 3.9, bay: [1.4, 1.55, 1.5, 1.25][tint], roof: top + 0.9 });
  R.add(loft({ ...o, y0: top, y1: top + 0.9, plan: grow(o.plan, 0.24), levels: 1 }), METAL, { seed });
  R.add(loft({ ...o, y0: top - 0.2, y1: top, plan: grow(o.plan, 0.2), levels: 1, capTop: false }), LIGHT, { base: 1.7 });
  if (rails) rail(R, o.x, o.z, grow(o.plan, 0.06), top + 0.9);
  if (fins) {
    around(o.plan, fins, (x, z, nx, nz) => {
      const h = top - o.y0 + 2.2;
      R.add(new THREE.BoxGeometry(0.13, h, finDepth).rotateY(Math.atan2(nx, nz)).translate(o.x + x + nx * finDepth * 0.5, o.y0 + h / 2, o.z + z + nz * finDepth * 0.5), METAL, { seed: x });
    });
  }
  if (ledges) {
    for (let y = Math.ceil((o.y0 + 1) / 3.9) * 3.9; y < top - 1; y += 3.9) {
      R.add(loft({ ...o, y0: y - 0.1, y1: y + 0.1, plan: grow(o.plan, 0.2), levels: 1 }), METAL, { seed: y });
    }
  }
}

/** A mast in diminishing stages with a collar of light at each joint. */
function needle(R, x, y, z, h, r) {
  let at = y, w = r;
  for (const share of [0.34, 0.28, 0.22, 0.16]) {
    const len = h * share;
    R.add(new THREE.CylinderGeometry(w * 0.68, w, len, 16).translate(x, at + len / 2, z), METAL, { seed: share * 9 });
    R.add(new THREE.TorusGeometry(w * 1.16, w * 0.13, 6, 24).rotateX(Math.PI / 2).translate(x, at + 0.2, z), LIGHT, { base: 3.2 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      R.add(strut(v3(x + Math.cos(a) * w * 2.2, at, z + Math.sin(a) * w * 2.2), v3(x + Math.cos(a) * w * 0.4, at + len * 0.7, z + Math.sin(a) * w * 0.4), w * 0.09, w * 0.06, 5), METAL);
    }
    at += len;
    w *= 0.56;
  }
  R.add(new THREE.SphereGeometry(Math.max(0.32, r * 0.35), 10, 8).translate(x, at + 0.3, z), BEACON, { base: 13, seed: rnd() });
}

/** A flat facet through the given corners, facing away from the tower's axis. */
function facet(points, cx, cz, inward = false) {
  let list = points;
  const normal = list[1].clone().sub(list[0]).cross(list[2].clone().sub(list[0])).normalize();
  const mid = list.reduce((s, p) => s.add(p), v3(0, 0, 0)).divideScalar(list.length);
  if ((normal.x * (mid.x - cx) + normal.z * (mid.z - cz) + (Math.abs(normal.y) > 0.95 ? 1e6 * normal.y : 0) < 0) !== inward) {
    list = [...points].reverse();
    normal.negate();
  }
  const pos = [], nrm = [];
  for (let i = 1; i < list.length - 1; i++) {
    for (const p of [list[0], list[i], list[i + 1]]) {
      pos.push(p.x, p.y, p.z);
      nrm.push(normal.x, normal.y, normal.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

// ---- the towers -----------------------------------------------------------------

/** A steel band following a curved tower's outline at height fraction k. */
function ledge(R, o, k, { out = 0.18, thick = 0.2, kind = METAL, base = 0, drop = 0 } = {}) {
  const y = o.y0 + (o.y1 - o.y0) * k - drop;
  R.add(loft({
    x: o.x, z: o.z, y0: y - thick / 2, y1: y + thick / 2, plan: grow(o.plan, out), levels: 1,
    turn: o.turn && (() => o.turn(k)),
    scale: o.scale && (() => o.scale(k)),
    shift: o.shift && (() => o.shift(k)),
  }), kind, { seed: k * 31, base });
}

/** A curved run of silver curtain wall: floor ledges, steel blades riding the curve, a lit crown. */
function shaft(R, o, { seed, detail, every = 11.7, blades = 6 }) {
  R.add(loft({ ...o, capBottom: false, capTop: false }), GLASS, { seed, tint: SILVER });
  R.bodies.push({ o, floor: 3.9, bay: 1.4, roof: o.y1 + 0.45 });
  const H = o.y1 - o.y0;
  const step = detail ? every : every * 2;
  for (let h = step; h < H - 3; h += step) ledge(R, o, h / H);
  const edgeLine = grow(o.plan, 0.2);
  for (let i = 0; i < edgeLine.length; i += detail ? blades : blades * 2) {
    const path = Array.from({ length: o.levels / 2 + 1 }, (_, j) => placeAt(o, edgeLine[i][0], edgeLine[i][1], (j * 2) / o.levels));
    R.add(tube(path, 0.09, o.levels, false, 5), METAL, { seed: i });
  }
  ledge(R, o, 1, { out: 0.26, thick: 0.9 });
  ledge(R, o, 1, { out: 0.3, kind: LIGHT, base: 1.7, drop: 0.65 });
}

/** Three slim towers plaited round one another, parting at the waist and meeting again at the top. */
export function braid(R, t) {
  const H = t.y1 - t.y0;
  const spread = (k) => t.r * (0.62 + 0.4 * Math.sin(Math.PI * k) - 0.3 * k ** 4);
  const angle = (i, k) => (i / 3) * TAU + k * TAU * 0.85;
  const strands = [0, 1, 2].map((i) => ({
    x: t.x, z: t.z, y0: t.y0, y1: t.y1, levels: 64,
    plan: superPlan(t.r * 0.46, t.r * 0.46, 2, 28),
    scale: (k) => 1 - 0.38 * k,
    shift: (k) => [Math.cos(angle(i, k)) * spread(k), Math.sin(angle(i, k)) * spread(k)],
  }));
  strands.forEach((o, i) => shaft(R, o, { seed: t.seed + i * 4.1, detail: t.detail, blades: 4 }));
  // steel hoops tie the three together
  for (const k of [0.22, 0.5, 0.76]) {
    const y = t.y0 + H * k;
    R.add(new THREE.TorusGeometry(spread(k), 0.42, 8, 64).rotateX(Math.PI / 2).translate(t.x, y, t.z), METAL, { seed: k });
    R.add(new THREE.TorusGeometry(spread(k), 0.1, 6, 64).rotateX(Math.PI / 2).translate(t.x, y - 0.6, t.z), LIGHT, { base: 3 });
  }
  for (const o of strands) R.add(strut(placeAt(o, 0, 0, 1), v3(t.x, t.y1 + 8, t.z), 0.28, 0.12, 8), METAL);
  R.add(new THREE.SphereGeometry(0.45, 10, 8).translate(t.x, t.y1 + 8.2, t.z), BEACON, { base: 13, seed: rnd() });
}
braid.real = true;

/** One slab that parts around a tall almond of open sky and closes again above it. */
export function eye(R, t) {
  const yaw = Math.atan2(t.x, t.detail ? 17 : -t.z); // the opening faces down the street
  const half = t.r * 0.46;
  const from = 0.43, to = 0.92;
  const open = (k) => (k > from && k < to ? Math.sin((Math.PI * (k - from)) / (to - from)) ** 0.8 * t.r * 0.5 : 0);
  const scale = (k) => 1 - 0.2 * k * k;
  const legs = [-1, 1].map((side) => ({
    side, x: t.x, z: t.z, y0: t.y0, y1: t.y1, levels: 64,
    plan: superPlan(half, t.r * 0.7, 3.4, 36),
    turn: () => yaw,
    scale,
    shift: (k) => {
      const d = side * (half * 0.9 * scale(k) + open(k));
      return [Math.cos(yaw) * d, Math.sin(yaw) * d];
    },
  }));
  for (const o of legs) {
    shaft(R, o, { seed: t.seed + o.side * 3.3, detail: t.detail });
    // polished steel round the inside of the opening, with a line of light
    const lip = (out) => Array.from({ length: 33 }, (_, j) => placeAt(o, -o.side * (half + out), 0, from + ((to - from) * j) / 32));
    R.add(tube(lip(0.2), 0.32, 64, false, 8), METAL, { seed: o.side });
    R.add(tube(lip(0.6), 0.09, 64, false, 5), LIGHT, { base: 2.8 });
    const roof = placeAt(o, 0, 0, 1);
    if (t.detail) plant(R, roof.x, roof.y + 0.45, roof.z, half * 0.4);
  }
  // a slim sky bridge across the middle of the opening
  const [a, b] = legs.map((o) => placeAt(o, -o.side * half, 0, (from + to) / 2));
  R.add(strut(a, b, 0.55, 0.55, 12), METAL, { seed: 3 });
  R.add(strut(a.clone().add(v3(0, -0.65, 0)), b.clone().add(v3(0, -0.65, 0)), 0.09, 0.09, 6), LIGHT, { base: 3 });
}
eye.real = true;

/** Silver blocks stacked like a fanned deck of cards, a lit terrace at every step. */
export function pinwheel(R, t) {
  const blocks = 7;
  const h = (t.y1 - t.y0) / blocks;
  const turned = (i) => {
    const a = i * 0.3 * (t.x < 0 ? 1 : -1) + 0.2;
    const c = Math.cos(a), s = Math.sin(a);
    return superPlan(t.r * 1.08, t.r * 0.72, 7, 44).map(([x, z]) => [x * c - z * s, x * s + z * c]);
  };
  for (let i = 0; i < blocks; i++) {
    const y = t.y0 + i * h;
    tier(R, { x: t.x, z: t.z, y0: y, y1: y + h - 0.9, plan: turned(i) }, { seed: t.seed + i * 2.7, tint: SILVER, fins: t.detail ? 2.1 : 0, base: i ? y : 0, rails: t.detail });
  }
  // the next turn of the deck, drawn in open steel
  const crown = turned(blocks);
  const at = ([x, z], lift, k = 1) => v3(t.x + x * k, t.y1 + lift, t.z + z * k);
  for (let i = 0; i < crown.length; i++) {
    const p = crown[i], q = crown[(i + 1) % crown.length];
    if (i % 5 === 0) R.add(strut(at(p, -0.2, 0.6), at(p, 4.6), 0.14, 0.14, 6), METAL, { seed: i });
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05) continue;
    for (const lift of [2.4, 4.6]) R.add(strut(at(p, lift), at(q, lift), 0.16, 0.16, 6), METAL, { seed: i });
    R.add(strut(at(p, 4.95), at(q, 4.95), 0.07, 0.07, 5), LIGHT, { base: 3 });
  }
  if (t.detail) plant(R, t.x, t.y1, t.z, t.r * 0.35);
}
pinwheel.real = true;

/** An oval slab that sways and turns as it climbs, like cloth in a slow wind. */
export function ripple(R, t) {
  const o = {
    x: t.x, z: t.z, y0: t.y0, y1: t.y1, levels: 64,
    plan: superPlan(t.r * 1.02, t.r * 0.66, 2.6, 48),
    turn: (k) => 0.55 + 0.8 * Math.sin(k * Math.PI * 2.2),
    scale: (k) => 1 + 0.13 * Math.sin(k * Math.PI * 4) - 0.24 * k ** 3,
    shift: (k) => [1.5 * Math.sin(k * Math.PI * 3), 1.2 * Math.sin(k * Math.PI * 2)],
  };
  shaft(R, o, { seed: t.seed, detail: t.detail, every: 7.8, blades: 8 });
  // the two ends of the oval run on past the roof and curl toward each other
  for (const s of [-1, 1]) {
    const x = s * t.r * 1.02;
    const rise = (k, up) => placeAt(o, x * k, 0, 1).add(v3(0, up, 0));
    const path = [rise(1, 0), rise(0.98, 5), rise(0.72, 9.5 + s * 1.5), rise(0.28, 11.5 + s * 2)];
    R.add(tube(path, 0.3, 32, false, 8), METAL, { seed: s });
    R.add(tube(path.map((p) => p.clone().add(v3(0, 0.45, 0))), 0.08, 32, false, 5), LIGHT, { base: 3 });
  }
  const roof = placeAt(o, 0, 0, 1);
  if (t.detail) plant(R, roof.x, roof.y + 0.45, roof.z, t.r * 0.3);
}
ripple.real = true;

/** A three-sided cut stone of silver glass, its head sliced off on the slant. */
export function chisel(R, t) {
  const a = t.r * 1.25;
  const street = t.x > 0 ? -1 : 1;
  const plan = [];
  for (let i = 0; i < 3; i++) {
    const mid = (t.x > 0 ? 0.35 : 2.8) - (i / 3) * TAU;
    for (const d of [0.24, -0.24]) plan.push([Math.cos(mid + d) * a, Math.sin(mid + d) * a]);
  }
  const H = t.y1 - t.y0;
  const foot = plan.map(([x, z]) => v3(t.x + x, t.y0, t.z + z));
  const head = plan.map(([x, z]) => v3(t.x + x * 0.78, t.y1 - H * 0.3 * (0.5 + (x * street) / (2 * a)), t.z + z * 0.78));
  const step = t.detail ? 7.8 : 15.6;
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    const seed = t.seed + i * 2.2;
    R.add(facet([foot[i], foot[j], head[i]], t.x, t.z), GLASS, { seed, tint: SILVER });
    R.add(facet([foot[j], head[j], head[i]], t.x, t.z), GLASS, { seed, tint: SILVER });
    for (const points of [[foot[i], foot[j], head[i]], [foot[j], head[j], head[i]]]) R.faces.push({ points, cx: t.x, cz: t.z, floor: 3.9, bay: 1.4 });
    R.add(strut(foot[i], head[i], 0.22, 0.18, 8), METAL, { seed: i });
    R.add(strut(head[i], head[j], 0.32, 0.32, 8), METAL, { seed: i });
    R.add(strut(head[i].clone().add(v3(0, -0.6, 0)), head[j].clone().add(v3(0, -0.6, 0)), 0.12, 0.12, 6), LIGHT, { base: 2.6 });
    // steel ledges, bent where they cross the crease between the two panes of each face
    const along = (from, to, y) => from.clone().lerp(to, (y - t.y0) / (to.y - t.y0));
    for (let y = t.y0 + step; y < Math.min(head[i].y, head[j].y) - 2; y += step) {
      const crease = along(foot[j], head[i], y);
      R.add(strut(along(foot[i], head[i], y), crease, 0.13, 0.13, 5), METAL, { seed: y });
      R.add(strut(crease, along(foot[j], head[j], y), 0.13, 0.13, 5), METAL, { seed: y });
    }
  }
  let roof = facet(head, t.x, t.z);
  if (roof.attributes.normal.getY(0) < 0) roof = facet(head, t.x, t.z, true);
  R.add(roof, GLASS, { seed: t.seed + 17, tint: SILVER });
}
chisel.real = true;

/** Curved aqua glass that steps back three times, a steel line at every floor. */
export function lakeshore(R, t) {
  const H = t.y1 - t.y0;
  const dir = t.z > -20 ? 1 : -1;
  const long = t.r * 1.14;
  let y = t.y0;
  [[1.0, 0.37], [0.83, 0.25], [0.65, 0.21], [0.46, 0.17]].forEach(([k, share], i) => {
    const b = long * k;
    const o = { x: t.x, z: t.z + dir * (long - b), y0: y, y1: y + H * share, plan: superPlan(t.r * (0.98 - i * 0.055), b, 2.7, 56) };
    tier(R, o, { seed: t.seed + i * 3.1, tint: AQUA, base: i ? y : 0, ledges: t.detail, rails: t.detail, fins: t.detail ? 3.1 : 0, finDepth: 0.14 });
    if (t.detail) plant(R, o.x, o.y1 + 0.9, o.z - dir * b * 0.2, t.r * 0.35);
    if (t.detail && i === 1) crane(R, o.x, o.y1 + 0.9, o.z - dir * b * 0.65, 0, -dir);
    y = o.y1 + 0.9;
  });
  needle(R, t.x, y, t.z + dir * long * 0.5, H * 0.09, t.r * 0.09);
}
lakeshore.real = true;

/** A square foot twisting into a square crown, cut into eight long triangles. */
export function prism(R, t) {
  const a = t.r * 0.98, b = t.r * 0.94;
  const y0 = t.y0 + 5, y1 = t.y1;
  const square = [[a, a], [a, -a], [-a, -a], [-a, a]];
  tier(R, { x: t.x, z: t.z, y0: t.y0, y1: y0 - 0.9, plan: square, sharp: [0, 1, 2, 3], flat: true }, { seed: t.seed, tint: COBALT, fins: t.detail ? 1.5 : 0, rails: false });
  const foot = [[-a, a], [a, a], [a, -a], [-a, -a]].map(([x, z]) => v3(t.x + x, y0, t.z + z));
  const crown = [[0, b], [b, 0], [0, -b], [-b, 0]].map(([x, z]) => v3(t.x + x, y1, t.z + z));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    R.add(facet([foot[i], foot[j], crown[i]], t.x, t.z), GLASS, { seed: t.seed + i * 2.2, tint: COBALT });
    R.add(facet([foot[j], crown[j], crown[i]], t.x, t.z), GLASS, { seed: t.seed + i * 2.2 + 1.1, tint: COBALT });
    for (const points of [[foot[i], foot[j], crown[i]], [foot[j], crown[j], crown[i]]]) R.faces.push({ points, cx: t.x, cz: t.z, floor: 3.9, bay: 1.5 });
    // polished steel down every crease
    for (const [p, q] of [[foot[i], crown[i]], [foot[j], crown[i]]]) R.add(strut(p, q, 0.17, 0.13, 8), METAL, { seed: i });
    R.add(strut(crown[i], crown[j], 0.3, 0.3, 8), METAL, { seed: i });
    R.add(strut(crown[i].clone().add(v3(0, -0.45, 0)), crown[j].clone().add(v3(0, -0.45, 0)), 0.14, 0.14, 6), LIGHT, { base: 2.6 });
  }
  R.add(facet(crown, t.x, t.z), GLASS, { seed: t.seed });
  if (t.detail) plant(R, t.x, y1, t.z, t.r * 0.35);
  R.add(new THREE.TorusGeometry(t.r * 0.52, 0.3, 8, 40).rotateX(Math.PI / 2).translate(t.x, y1 + 3, t.z), METAL);
  R.add(new THREE.TorusGeometry(t.r * 0.52, 0.09, 6, 40).rotateX(Math.PI / 2).translate(t.x, y1 + 3.45, t.z), LIGHT, { base: 3 });
  for (let i = 0; i < 4; i++) R.add(strut(crown[i].clone().lerp(v3(t.x, y1, t.z), 0.45), v3(t.x, y1 + 3, t.z), 0.14, 0.14, 6), METAL);
  needle(R, t.x, y1, t.z, (y1 - t.y0) * 0.1, t.r * 0.09);
}
prism.real = true;

/** Eight leaning panes of clear glass that never quite meet at the top. */
export function splinter(R, t) {
  const n = 8;
  const H = t.y1 - t.y0;
  const corners = Array.from({ length: n }, (_, i) => {
    const a = -(i / n) * TAU + 0.4;
    const r = t.r * (i % 2 ? 1.16 : 0.96);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const point = (i, y, push) => {
    const [x, z] = corners[i % n];
    const k = (1 - 0.84 * ((y - t.y0) / (H * 1.12))) * push;
    return v3(t.x + x * k, y, t.z + z * k);
  };
  const tops = [0.99, 0.89, 1.08, 0.93, 1.02, 0.86, 1.11, 0.92];
  for (let i = 0; i < n; i++) {
    const top = t.y0 + H * tops[i];
    const push = i % 2 ? 1.045 : 1;
    const quad = (k) => [point(i, t.y0, push * k), point(i + 1, t.y0, push * k), point(i + 1, top, push * k), point(i, top, push * k)];
    R.add(facet(quad(1), t.x, t.z), GLASS, { seed: t.seed + i * 1.9, tint: CLEAR });
    R.faces.push({ points: quad(1), cx: t.x, cz: t.z, floor: 3.5, bay: 1.25 });
    R.add(facet(quad(0.955), t.x, t.z, true), METAL, { seed: i });
    for (const c of [i, i + 1]) R.add(strut(point(c, t.y0, push), point(c, top, push), 0.11, 0.07, 6), METAL, { seed: c });
    R.add(strut(point(i, top, push), point(i + 1, top, push), 0.09, 0.09, 6), LIGHT, { base: 2.4 });
    if (t.detail) {
      for (let y = t.y0 + 14; y < top - 6; y += 14) R.add(strut(point(i, y, push * 1.012), point(i + 1, y, push * 1.012), 0.09, 0.09, 6), METAL, { seed: y });
    }
  }
  R.add(new THREE.CylinderGeometry(0.4, t.r * 0.34, H * 0.9, 8).translate(t.x, t.y0 + H * 0.45, t.z), METAL, { seed: 4 });
  for (let y = t.y0 + H * 0.8; y < t.y0 + H * 0.95; y += 3.4) R.add(new THREE.TorusGeometry(0.85, 0.07, 5, 20).rotateX(Math.PI / 2).translate(t.x, y, t.z), LIGHT, { base: 3 });
  needle(R, t.x, t.y0 + H * 0.9, t.z, H * 0.13, 0.4);
}
splinter.real = true;

// The skin of the upper city. One shader draws all of it (glass, steel, lamps,
// leaves), so thousands of panes and ribs cost a handful of draw calls.
//
// Per vertex:
//   aF    metres along and up the facade
//   aTan  which way "along" points
//   aS    kind, seed, style, floor height (glass) or brightness (lamps)
//   aC    accent colour (glass, lamps) or base colour (steel)
import * as THREE from 'three';
import { silhouetteSheet } from './people.js';
import { shared } from '../core/materials.js';
import { ANIME_GLSL } from '../core/anime.js';

export const GLASS = 0;
export const STEEL = 1;
export const LAMP = 2;
export const LEAF = 3;

/** Glass styles. */
export const CURTAIN = 0; // fine grid curtain wall
export const RIBBON = 1; // deep pale floor bands
export const FINS = 2; // vertical blades that close up at a glancing angle
export const DIAGRID = 3; // diagonal exoskeleton
export const MIRROR = 4; // near-frameless dark mirror

const vertexShader = /* glsl */ `
attribute vec2 aF; attribute vec3 aTan; attribute vec4 aS; attribute vec3 aC;
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec3 vC; varying vec2 vF; varying vec4 vS;
void main(){
  vW = position; vN = normal; vT = aTan; vC = aC; vF = aF; vS = aS;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform float uTime; uniform sampler2D uNoise; uniform sampler2D tPeople;
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec3 vC; varying vec2 vF; varying vec4 vS;
${ANIME_GLSL}
vec2 gFw;     // size of a pixel in facade metres
float gPix;   // size of a pixel in world metres

float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec4 noiseAt(vec2 uv){ return textureLod(uNoise, uv, 0.0); }

// 1 inside a line of half-width w around d = 0, anti-aliased, fading to its
// average coverage once it is thinner than a pixel
float stripe(float d, float w, float aa){
  return (1.0 - smoothstep(w - aa * 0.5, w + aa * 0.5, abs(d))) * clamp(2.0 * w / max(aa, 1e-4) + 0.25, 0.0, 1.0);
}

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

// What a pane of glass sees: cloud lit from below, the towers all around and
// overhead with their own windows, and the neon street far underneath.
vec3 cityMirror(vec3 r, float seed, float sharp){
  float up = r.y;
  vec3 col = mix(vec3(0.150,0.086,0.160), vec3(0.075,0.130,0.255), smoothstep(0.0, 0.35, up));
  col = mix(col, vec3(0.042,0.072,0.150), smoothstep(0.40, 1.0, up));
  // cloud overhead, lit pink from underneath by the whole city
  vec2 cp = r.xz / (abs(up) + 0.35);
  float cl = noiseAt(cp * 0.23 + vec2(uTime * 0.002, 0.0)).r * 0.72 + noiseAt(cp * 0.71).g * 0.28;
  col = mix(col, vec3(0.235,0.145,0.215), smoothstep(0.44, 0.68, cl) * smoothstep(-0.05, 0.3, up) * 0.88);
  float west = max(dot(r, normalize(vec3(-0.82, 0.20, 0.55))), 0.0);
  col += vec3(0.62,0.27,0.13) * pow(west, 11.0) + vec3(0.050,0.056,0.100) * west * west;
  float moon = max(dot(r, normalize(vec3(0.74, 0.42, -0.52))), 0.0);
  col += vec3(0.075,0.120,0.230) * pow(moon, 5.0) + vec3(0.9,1.1,1.4) * pow(moon, 220.0);
  float az = atan(r.z, r.x + 1e-5) * 5.0 + seed * 0.13;
  float el = asin(clamp(up, -1.0, 1.0));
  float id = floor(az), fx = fract(az);
  float h = h11(id + 31.7);
  float top = 0.2 + 1.15 * h;
  float body = step(0.34, h11(id * 1.37 + 9.1)) * step(0.07, fx) * step(fx, 0.93)
             * (1.0 - smoothstep(top - 0.015, top + 0.015, el)) * smoothstep(-0.14, -0.04, el);
  vec2 wg = vec2(az * 9.0, el * 44.0);
  vec2 wid = floor(wg), wf = fract(wg);
  float lit = step(0.64, h12(wid + id * 7.0)) * step(0.2, wf.x) * step(0.4, wf.y);
  vec3 wc = h12(wid * 0.371 + 4.0) > 0.45 ? vec3(1.0,0.70,0.40) : vec3(0.45,0.76,1.0);
  vec3 tower = vec3(0.007,0.011,0.023) + wc * mix(0.11, lit * 0.95, sharp);
  tower += (h > 0.5 ? vec3(0.08,0.75,0.95) : vec3(0.95,0.10,0.50)) * step(abs(fx - 0.11), 0.022) * step(0.55, h11(id * 2.9));
  col = mix(col, tower, body * 0.94);
  float low = smoothstep(0.02, -0.45, up);
  float hue = h11(floor(az * 1.3) + 2.0);
  vec3 neon = hue < 0.4 ? vec3(0.85,0.08,0.42) : hue < 0.7 ? vec3(0.07,0.52,0.78) : vec3(0.90,0.44,0.08);
  float blot = smoothstep(0.55, 0.85, noiseAt(vec2(az * 0.13, el * 0.55)).g);
  return mix(col, vec3(0.040,0.020,0.028) + neon * blot, low);
}

// A room behind the pane, found by following the view ray into a box.
vec3 room(vec3 p, vec3 d, vec3 size, vec2 id, float seed, vec3 lamp, float bright, float style){
  vec3 safe = mix(vec3(-1.0), vec3(1.0), step(0.0, d)) * max(abs(d), vec3(1e-4));
  vec3 tf = (step(0.0, safe) * size - p) / safe;
  float t = min(tf.x, min(tf.y, tf.z));
  vec3 q = p + safe * t;
  float r1 = h12(id + seed + 4.7);
  vec3 wall = mix(vec3(0.46,0.38,0.30), vec3(0.20,0.27,0.34), r1);
  vec3 c;
  if (tf.y <= t) {
    if (d.y > 0.0) {
      // ceiling: runs of recessed light panels
      float panel = step(abs(fract(q.z * 0.55) - 0.5), 0.09) * step(0.16, fract(q.x * 0.42 + r1));
      c = vec3(0.55) + panel * 3.8;
      // ceiling tiles and round downlights
      float seen = 1.0 - smoothstep(0.05, 0.17, gPix);
      c *= 1.0 - 0.3 * seen * max(step(fract(q.x / 0.6), 0.07), step(fract(q.z / 0.6), 0.07));
      c += seen * 3.0 * (1.0 - smoothstep(0.05, 0.085, length(fract(q.xz / 1.2 + 0.25) - 0.5))) * step(0.5, h12(floor(q.xz / 1.2) + id));
    } else {
      c = vec3(0.11,0.08,0.062) + 0.11 * smoothstep(0.3, 0.0, abs(fract(q.z * 0.55) - 0.5));
    }
  } else if (tf.z <= t) {
    c = wall;
    float hh = q.y / size.y;
    float cell = floor(q.x * 0.85 + r1 * 5.0);
    float k = h12(vec2(cell, id.y) + seed);
    float fx = fract(q.x * 0.85 + r1 * 5.0);
    float seen = 1.0 - smoothstep(0.05, 0.17, gPix);
    if (k < 0.22) {
      // shelves of books and boxes
      float row = floor(q.y / 0.38), book = floor(q.x / 0.09), level = fract(q.y / 0.38);
      float pick = h12(vec2(book, row + cell));
      vec3 spine = pick < 0.3 ? vec3(0.55,0.12,0.09) : pick < 0.55 ? vec3(0.10,0.20,0.45) : pick < 0.8 ? vec3(0.70,0.62,0.46) : vec3(0.10,0.30,0.20);
      vec3 shelf = spine * step(level, 0.45 + 0.45 * h12(vec2(book + 3.0, row))) + vec3(0.03,0.02,0.015);
      shelf = mix(shelf, vec3(0.5,0.36,0.22), step(level, 0.1));
      c = mix(c, mix(vec3(0.25,0.18,0.12), shelf, seen), step(0.08, fx) * step(fx, 0.92) * step(hh, 0.84));
    } else if (k < 0.32) {
      // a screen left running
      float scr = step(abs(fx - 0.5), 0.34) * step(abs(hh - 0.55), 0.18);
      float graph = 0.4 + 1.2 * step(h12(vec2(floor(q.x * 8.0), cell)), (0.72 - hh) * 2.8) * step(0.25, fract(q.x * 8.0));
      c = mix(c, vec3(0.35,1.0,1.9) * mix(0.9, graph, seen), scr);
    } else if (k > 0.80) c = mix(c, vec3(0.045,0.035,0.035), step(hh, 0.74) * step(0.12, fx) * step(fx, 0.88));
    else if (k > 0.70) c = mix(c, vC * 2.2 + 0.1, step(abs(hh - 0.52), 0.17) * step(abs(fx - 0.5), 0.36));
    else if (k > 0.56) c *= 0.55 + 0.45 * step(0.3, fract(q.y * 2.6)) * step(0.06, fx);
    c *= 0.72 + 0.55 * smoothstep(0.55, 1.0, hh);
  } else c = wall * 0.6;
  // half way back: desks, people, planting
  float tm = (size.z * 0.5 - p.z) / safe.z;
  if (tm > 0.0 && tm < t) {
    vec2 s = (p + safe * tm).xy;
    float desk = step(s.y, 0.82) * step(0.5, h12(vec2(floor(s.x * 0.8 + r1 * 9.0), id.y + seed)));
    float px = (0.15 + 0.7 * fract(r1 * 7.3)) * size.x + sin(uTime * 0.19 + r1 * 40.0) * 0.7;
    float person = 0.0;
    vec2 m = vec2((s.x - px) / 0.914 + 0.5, s.y / 1.83);
    if (fract(r1 * 13.1) > 0.62 && m.x > 0.0 && m.x < 1.0 && m.y > 0.0 && m.y < 1.0) {
      float k = floor(fract(r1 * 29.7) * 8.0);
      person = textureLod(tPeople, vec2((mod(k, 4.0) + m.x) * 0.25, (m.y + 1.0 - floor(k / 4.0)) * 0.5), 2.0).a;
    }
    float px2 = fract(r1 * 3.9) * size.x;
    float plant = step(0.72, fract(r1 * 5.7)) * step(length((s - vec2(px2, 0.8)) / vec2(0.5, 1.0)) + noiseAt(s * 0.6).g * 0.8 - 0.4, 1.0);
    c = mix(c, vec3(0.022,0.020,0.024), max(desk, person));
    // a screen on most desks, a chair pulled out beside it
    float u = fract(s.x * 0.8 + r1 * 9.0) / 0.8;
    float used = step(0.5, h12(vec2(floor(s.x * 0.8 + r1 * 9.0), id.y + seed)));
    float screen = used * step(abs(u - 0.42), 0.24) * step(abs(s.y - 1.10), 0.16);
    float chair = used * step(length((s - vec2(s.x - u + 0.98, 0.98)) / vec2(0.19, 0.30)), 1.0);
    c = mix(c, vec3(0.020,0.018,0.022), max(chair, used * step(abs(u - 0.42), 0.02) * step(abs(s.y - 0.88), 0.08)));
    c = mix(c, vec3(0.45,0.95,1.7) * (0.65 + 0.5 * step(0.45, fract(s.y * 20.0))), screen);
    c = mix(c, vec3(0.025,0.085,0.030), plant);
  }
  return c * lamp * bright * 1.5 * (1.0 - 0.34 * clamp(q.z / size.z, 0.0, 1.0));
}

vec3 glassSkin(vec3 N, vec3 V, float dist){
  float style = floor(vS.z + 0.5);
  float seed = vS.y;
  float fh = vS.w;
  float bay = style == 0.0 ? 1.45 : style == 1.0 ? 2.7 : style == 2.0 ? 1.15 : style == 3.0 ? 1.8 : 2.3;
  vec3 T = normalize(vT - N * dot(vT, N));
  vec3 B = cross(N, T);
  vec2 g = vec2(vF.x / bay, vF.y / fh);
  vec2 fw = gFw / vec2(bay, fh);
  vec2 id = floor(g), f = fract(g);
  float roomBays = style == 1.0 ? 2.0 : 3.0;
  vec2 roomId = vec2(floor(g.x / roomBays), id.y);
  float fl = h12(vec2(id.y, seed));
  float rm = h12(roomId + seed * 7.13);
  float cluster = h12(floor(roomId / vec2(3.0, 4.0)) + seed * 3.31);
  float on = step(0.57, rm * 0.62 + cluster * 0.5);
  if (fl > 0.87) on = 1.0; else if (fl < 0.2) on = 0.0;
  float bright = on * (0.55 + 1.35 * h12(roomId * 1.7 + seed)) + 0.016;
  float mood = h12(vec2(floor(id.y / 6.0), seed * 2.7));
  vec3 lamp = h12(vec2(floor(id.y / 3.0), seed * 5.1)) > 0.42 ? vec3(1.0,0.72,0.43) : vec3(0.70,0.86,1.0);
  if (mood > 0.84) { lamp = mix(vC, vec3(1.0), 0.12); bright = max(bright, 0.55); }
  if (style == 4.0) bright *= 0.75;

  // no two sheets of glass hang perfectly flat: each catches the city differently
  vec2 tilt = vec2(h12(id + seed), h12(id * 1.31 + seed + 9.0)) - 0.5;
  vec2 bow = (f - 0.5) * (h12(id + seed + 3.0) - 0.5);
  float near = clamp(1.6 - max(fw.x, fw.y) * 2.4, 0.0, 1.0);
  vec3 Np = normalize(N + (T * (tilt.x * 0.075 + bow.x * 0.07) + B * (tilt.y * 0.075 + bow.y * 0.07)) * near);
  float cosi = clamp(dot(-V, Np), 0.0, 1.0);
  float F = 0.30 + 0.62 * pow(1.0 - cosi, 3.0);
  if (style == 4.0) F = 0.42 + 0.46 * pow(1.0 - cosi, 2.6);
  float sharp = clamp(1.35 - dist / 130.0, 0.0, 1.0);
  vec3 coat = mix(vec3(0.78,0.95,1.12), vec3(0.7) + vC * 0.55, step(0.62, h11(seed + 12.0)));
  vec3 refl = cityMirror(reflect(V, Np), seed, sharp) * coat;
  // a soft broad glint, so curved bodies read as curved
  float glint = pow(max(dot(reflect(V, N), normalize(vec3(0.35, 0.25, 0.9))), 0.0), 14.0)
              + pow(max(dot(reflect(V, N), normalize(vec3(-0.8, 0.12, -0.45))), 0.0), 22.0);
  refl += glint * mix(vec3(0.16,0.07,0.13), vec3(0.06,0.13,0.2), h11(seed + 2.0));

  float detail = 1.0 - smoothstep(0.3, 0.8, max(fw.x, fw.y));
  vec3 inside = lamp * mix(bright, 0.15 + cluster * 0.55, smoothstep(0.6, 1.6, max(fw.x, fw.y))) * 0.42;
  if (detail > 0.001) {
    vec3 d = vec3(dot(V, T), dot(V, B), max(-dot(V, N), 0.06));
    vec3 size = vec3(bay * roomBays, fh, 5.5);
    vec3 p = vec3(fract(g.x / roomBays) * size.x, f.y * fh, 0.0);
    vec3 full = room(p, d, size, roomId, seed, lamp, bright, style);
    if (rm < 0.17) {
      // blinds part way down
      float drop = step(1.0 - h12(roomId + 2.0), f.y);
      full = mix(full, lamp * bright * (0.24 + 0.16 * step(0.4, fract(f.y * fh * 4.0))), drop);
    }
    inside = mix(inside, full, detail);
  }
  // far off, a lit window is just a bright point: let it carry
  inside *= 1.0 + smoothstep(45.0, 130.0, dist) * 0.9;
  vec3 col = inside * (1.0 - F) + refl * F;

  vec3 sky = mix(vec3(0.070,0.036,0.055), vec3(0.060,0.090,0.165), B.y * 0.5 + 0.5);
  vec3 steel = vec3(0.016,0.019,0.028) + sky * 0.22;
  float sh = style == 1.0 ? 0.26 : style == 4.0 ? 0.025 : 0.085;
  float slab = stripe(f.y - sh * 0.5, sh * 0.5, fw.y);
  float mull = style == 2.0 ? 0.0 : stripe(min(f.x, 1.0 - f.x), (style == 4.0 ? 0.012 : 0.035) / bay, fw.x);
  vec3 band = steel;
  if (style == 1.0) band = vec3(0.075,0.082,0.100) + sky * 0.5 + lamp * on * 0.03;
  col = mix(col, steel, mull * 0.92);
  col = mix(col, band, slab * 0.95);
  // the lip of every floor catches the sky
  col += sky * stripe(f.y - sh, 0.012, fw.y) * 1.5;

  if (style == 2.0) {
    float graze = dot(V, T);
    float finW = 0.09 + min(abs(graze) / max(-dot(V, N), 0.14) * 0.2, 0.55);
    float x = graze > 0.0 ? f.x : 1.0 - f.x;
    float fin = mix(finW, 1.0 - smoothstep(finW - fw.x * 0.5, finW + fw.x * 0.5, x), clamp(1.4 - fw.x * 2.4, 0.0, 1.0));
    col = mix(col, steel * 1.5 + vC * 0.035, fin);
    if (h11(seed + 4.0) > 0.45) col += vC * stripe(x - finW, 0.022, fw.x) * 0.85;
  }
  if (style == 3.0) {
    vec2 dg = vec2(vF.x + vF.y * 0.62, vF.x - vF.y * 0.62) / 11.0;
    vec2 m2 = (0.5 - abs(fract(dg) - 0.5)) * 11.0;
    float m = min(m2.x, m2.y);
    float aa = gFw.x + gFw.y * 0.62;
    col = mix(col, steel * 2.0, stripe(m, 0.34, aa));
    col += vC * stripe(m - 0.38, 0.045, aa) * 1.5;
  }

  // finer glazing bars cut every pane into lights, each frame with a bright and a shadowed edge
  float mid = 1.0 - smoothstep(0.12, 0.34, max(gFw.x, gFw.y));
  if (mid > 0.0) {
    vec2 at = f * vec2(bay, fh);
    float low = step(sh, f.y) * step(f.y, 0.42);
    float bars = stripe(at.y - 0.42 * fh, 0.022, gFw.y) + stripe(at.y - 0.83 * fh, 0.015, gFw.y) + stripe(at.x - bay * 0.5, 0.012, gFw.x) * low;
    col = mix(col, steel * 2.4 + sky * 0.2, clamp(bars, 0.0, 1.0) * mid * (style == 4.0 ? 0.55 : 0.9));
    col += sky * 1.3 * mid * (stripe(at.x - 0.075, 0.009, gFw.x) + stripe(at.y - 0.42 * fh - 0.042, 0.008, gFw.y));
    col *= 1.0 - 0.6 * mid * clamp(stripe(at.x - bay + 0.075, 0.016, gFw.x) + stripe(at.y - 0.42 * fh + 0.044, 0.013, gFw.y), 0.0, 1.0);
    // some of the small windows are pushed open
    float open = low * step(0.90, h12(id * 1.91 + seed + 15.0));
    col = mix(col, vec3(0.002), open * mid * step(f.y, sh + 0.055));
    col += (sky * 3.0 + lamp * on * 0.35) * open * mid * stripe(at.y - (sh + 0.062) * fh, 0.022, gFw.y);
    col *= 1.0 - 0.35 * step(f.y, sh) * mid * stripe(fract(at.y / 0.13) - 0.5, 0.15, gFw.y / 0.13);
  }

  // close enough to see how it is put together: rubber seals, a bright bevel, bolt heads
  float close = clamp(1.5 - max(gFw.x, gFw.y) * 9.0, 0.0, 1.0);
  if (close > 0.0) {
    vec2 e = min(f, 1.0 - f) * vec2(bay, fh);
    float seal = max(stripe(e.x - 0.065, 0.014, gFw.x), stripe(e.y - 0.065, 0.014, gFw.y));
    col = mix(col, vec3(0.002), seal * 0.85 * close);
    col += sky * max(stripe(e.x - 0.034, 0.006, gFw.x), stripe(e.y - 0.034, 0.006, gFw.y)) * 1.1 * close;
    float bolt = 1.0 - smoothstep(0.024, 0.024 + gFw.x, length(e - 0.15));
    col = mix(col, steel * 4.0 + sky * 0.5, bolt * close);
    // raindrops standing on the glass
    vec2 dg = vF / 0.095;
    float wet = h12(floor(dg) + seed);
    float bead = step(0.90, wet) * (1.0 - smoothstep(0.08, 0.2, length(fract(dg) - 0.5 - (fract(wet * vec2(13.0, 29.0)) - 0.5) * 0.5)));
    col += (refl * 0.25 + 0.015) * bead * close;
  }
  // rain runs off every ledge and leaves its tracks down the pane below
  float track = noiseAt(vec2(vF.x * 0.42, vF.y * 0.021) + seed).g;
  col *= 1.0 - smoothstep(0.52, 0.76, track) * smoothstep(0.25, 1.0, f.y) * 0.45;
  col *= 0.9 + 0.2 * noiseAt(vF * 0.11 + seed).r;

  // lines of light every few floors, and on some towers a pulse that climbs
  float every = 5.0 + floor(h11(seed + 1.9) * 9.0);
  col += vC * step(mod(id.y, every), 0.5) * stripe(f.y - sh * 0.5, 0.022, fw.y) * 2.6;
  if (h11(seed + 6.3) > 0.68) col += vC * slab * exp(-pow((fract(vF.y / 85.0 - uTime * 0.07 + seed * 0.1) - 0.5) * 20.0, 2.0)) * 3.0;
  return col;
}

// Undersides, which is most of what you see from the street: big polished
// panels that mirror the lights below, a few downlights, and glass floors.
vec3 soffit(vec3 N, vec3 V){
  vec2 g = vW.xz / 1.35;
  vec2 f = fract(g), id = floor(g);
  float aa = gPix / 1.35;
  vec2 bg = vW.xz / 4.05;
  vec2 bf = fract(bg);
  float baa = gPix / 4.05;
  float bd = min(min(bf.x, 1.0 - bf.x), min(bf.y, 1.0 - bf.y));
  float h = h12(id + vS.y);
  // no two panels hang quite level, so the reflection breaks at every joint
  vec2 lean = (vec2(h12(id + vS.y + 3.0), h12(id * 1.7 + vS.y)) - 0.5) * clamp(1.4 - aa * 2.0, 0.0, 1.0);
  vec2 warp = vec2(noiseAt(vW.xz * 0.031 + vS.y).r, noiseAt(vW.xz * 0.027 + 0.4).g) - 0.5;
  vec2 bend = lean * 0.07 + warp * 0.20;
  vec3 Np = normalize(N + vec3(bend.x, 0.0, bend.y));
  float F = 0.34 + 0.66 * pow(1.0 - clamp(dot(-V, Np), 0.0, 1.0), 3.0);
  vec3 tint = h11(vS.y + 3.3) > 0.7 ? vec3(1.06,0.92,0.78) : vec3(0.84,0.94,1.10);
  vec3 col = streetBelow(vW, reflect(V, Np)) * F * tint * (0.86 + 0.28 * h) + vec3(0.010,0.014,0.026);
  float seam = stripe(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), 0.014, aa);
  col *= 1.0 - seam * 0.5;
  col *= 0.82 + 0.36 * noiseAt(vW.xz * 0.09).r;
  float r = length(f - 0.5);
  float sub = clamp(1.3 - aa * 5.0, 0.0, 1.0);
  float big = h12(floor(bg) + vS.y * 1.7);
  if (big > 0.76) {
    // follow the view up into the room above to find its ceiling lights
    vec2 ceil = vW.xz + V.xz / max(V.y, 0.25) * 3.2;
    float lamps = smoothstep(0.24, 0.12, length(fract(ceil / 1.2) - 0.5));
    float stuff = step(0.6, noiseAt(floor(vW.xz * 1.5) * 0.083 + vS.y).g);
    vec3 lc = big > 0.9 ? mix(vC, vec3(1.0), 0.4) : vec3(1.0,0.74,0.47);
    vec3 lobby = lc * (0.11 + lamps * 1.1) * (1.0 - stuff * 0.75);
    lobby *= 1.0 - stripe(fract(bg.x * 3.0) - 0.5, 0.025, baa * 3.0) * 0.8;
    // it is still glass: the street shows on top of the room
    col = mix(col, lobby + col * 0.55, smoothstep(0.1, 0.1 + baa, bd));
  } else if (h > 0.90) {
    vec3 lc = vec3(3.4,2.7,1.9);
    col += lc * mix(0.02, 1.0 - smoothstep(0.08, 0.08 + aa, r), sub);
    col += lc * exp(-r * r * 18.0) * 0.016;
  } else if (h < 0.05) {
    float a = atan(f.y - 0.5, f.x - 0.5) + uTime * (2.0 + h * 30.0);
    float blade = step(0.45, fract(a * 0.955));
    col = mix(col, vec3(0.006) + blade * vec3(0.030,0.034,0.046), (1.0 - smoothstep(0.38, 0.38 + aa, r)) * sub);
    col += vec3(0.05,0.065,0.095) * stripe(r - 0.41, 0.02, aa);
  }
  // the beams between bays, soft-edged
  col *= 1.0 - 0.62 * stripe(bd, 0.04, baa);
  col += vec3(0.035,0.042,0.065) * stripe(bd - 0.044, 0.005, baa);
  return col;
}

vec3 steelSkin(vec3 N, vec3 V){
  vec3 amb = mix(vec3(0.062,0.036,0.054), vec3(0.080,0.108,0.185), N.y * 0.5 + 0.5);
  float rim = pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 3.0);
  vec3 col = vC * amb * 1.8 + cityMirror(reflect(V, N), vS.y, 0.0) * (0.14 + 0.5 * rim);
  vec4 n = noiseAt(vF * 0.045 + vS.y);
  col *= 0.78 + 0.45 * n.r;
  if (N.y < -0.7) {
    // the underside of a balcony or ramp: slatted timber-dark panels, joints, downlights
    vec2 g = vW.xz / 0.95;
    vec2 f = fract(g), id = floor(g);
    float aa = gPix / 0.95;
    float h = h12(id + vS.y);
    col *= 0.28 + 0.5 * h;
    col *= 1.0 - 0.6 * stripe(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), 0.03, aa);
    col *= 0.7 + 0.3 * smoothstep(0.35, 0.65, fract((vW.x + vW.z) * 3.1)) * clamp(1.2 - aa * 5.0, 0.0, 1.0);
    if (h > 0.8) {
      float r = length(f - 0.5);
      col += vec3(3.4,2.5,1.6) * mix(0.035, 1.0 - smoothstep(0.1, 0.1 + aa, r), clamp(1.3 - aa * 4.0, 0.0, 1.0));
      col += vec3(0.12,0.08,0.045) * exp(-r * r * 9.0);
    }
  } else {
    // sheet cladding: seams both ways, rivets along them, streaks of dirt
    col *= 1.0 - 0.45 * stripe(fract(vF.y / 2.6) - 0.5, 0.008, gFw.y / 2.6);
    col *= 1.0 - 0.38 * stripe(fract(vF.x / 1.7) - 0.5, 0.007, gFw.x / 1.7);
    vec2 rv = vec2((fract(vF.x / 0.34) - 0.5) * 0.34, (fract(vF.y / 2.6) - 0.43) * 2.6);
    col += vC * amb * (1.0 - smoothstep(0.025, 0.025 + gFw.y, length(rv))) * 2.8 * clamp(1.3 - gFw.x * 14.0, 0.0, 1.0);
    col *= 1.0 - smoothstep(0.54, 0.8, noiseAt(vec2(vF.x * 0.75, vF.y * 0.045) + vS.y).g) * 0.4;
  }
  // the dusk and the moon pick out one side of every beam
  vec3 rr = reflect(V, N);
  col += vC * (pow(max(dot(rr, normalize(vec3(-0.82, 0.20, 0.55))), 0.0), 14.0) * vec3(0.85,0.46,0.26)
             + pow(max(dot(rr, normalize(vec3(0.74, 0.42, -0.52))), 0.0), 24.0) * vec3(0.45,0.65,1.05));
  return col;
}

vec3 lampSkin(float dist){
  float style = floor(vS.z + 0.5);
  float k = vS.w;
  if (style == 1.0) k *= 0.04 + step(fract(uTime * 0.55 + vS.y), 0.16);
  else if (style == 2.0) k *= 0.3 + 1.5 * pow(0.5 + 0.5 * sin(vW.y * 0.32 - uTime * 2.6 + vS.y), 6.0);
  else if (style == 3.0) k *= 0.35 + 1.4 * pow(0.5 + 0.5 * sin((vW.x + vW.z) * 0.7 - uTime * 3.4 + vS.y), 8.0);
  return vC * k * 0.50 / (1.0 + max(dist - 40.0, 0.0) / 110.0);
}

vec3 leafSkin(vec3 N){
  vec4 n = noiseAt(vW.xz * 0.61 + vW.y * 0.37);
  float n2 = noiseAt(vW.xy * 1.7 + vW.z * 0.31).a;
  float m = smoothstep(0.3, 0.75, n.g * 0.4 + n2 * 0.6);
  vec3 col = mix(vec3(0.001,0.005,0.004), vec3(0.012,0.052,0.024), m);
  // uplit by lamps in the planters
  col += vC * vec3(0.5, 1.0, 0.6) * pow(clamp(0.3 - N.y * 0.7, 0.0, 1.0), 2.0) * 0.085 * m * m;
  col += vec3(0.014,0.026,0.055) * max(N.y, 0.0) * n.r;
  return col;
}

vec3 upperHaze(vec3 col, float dist){
  float h = clamp(vW.y / 170.0, 0.0, 1.0);
  vec3 hc = mix(vec3(0.072,0.036,0.064), vec3(0.022,0.032,0.068), sqrt(h));
  // neon from the street washes the lowest floors
  col += vec3(0.014,0.005,0.011) * exp(-max(vW.y - 18.0, 0.0) / 18.0);
  col = mix(col, hc, 1.0 - exp(-max(dist - 40.0, 0.0) * mix(0.0036, 0.0019, h)));
  // the very tops disappear into low cloud
  float n = noiseAt(vW.xz * 0.0055 + vec2(uTime * 0.006, 0.0)).r;
  float cloud = smoothstep(140.0, 225.0, vW.y + (n - 0.5) * 110.0);
  return mix(col, vec3(0.082,0.044,0.075), cloud * 0.9);
}

// anime mode: the same towers as flat paint
vec3 animeUpper(vec3 N, float kind){
  float face = step(0.12, dot(N, normalize(vec3(0.6, 0.35, 0.7))));
  if (kind > 2.5) {
    float tuft = step(0.0, N.y + (noiseAt(vW.xz * 0.45 + vW.y * 0.31).g - 0.5) * 1.6);
    return mix(vec3(0.016,0.085,0.075), vec3(0.075,0.290,0.150), tuft);
  }
  if (kind > 1.5) {
    float blink = floor(vS.z + 0.5) == 1.0 ? 0.04 + step(fract(uTime * 0.55 + vS.y), 0.16) : 1.0;
    return mix(vC, vec3(1.0), 0.12) * clamp(vS.w * 0.45, 0.3, 1.2) * blink;
  }
  if (kind > 0.5) return animePaint(vC * 0.30) * (N.y < -0.7 ? 0.45 : face > 0.5 ? 0.90 : 0.52) * vec3(0.90,0.93,1.18);
  if (N.y < -0.72) {
    // undersides: flat violet ruled into big panels, a few round lamps
    vec2 g = vW.xz / 4.05;
    vec2 aa = fwidth(g) * 1.2;
    float panel = animeRect(fract(g), vec2(0.04), vec2(0.96), aa);
    vec3 col = mix(vec3(0.026,0.020,0.080), vec3(0.120,0.090,0.250), panel);
    float lamp = step(0.74, h12(floor(g) + vS.y)) * (1.0 - smoothstep(0.1, 0.1 + aa.x, length(fract(g) - 0.5)));
    return col + vec3(1.0,0.80,0.45) * lamp;
  }
  if (N.y > 0.72) return vec3(0.10,0.09,0.21);
  vec2 g = vec2(vF.x / 2.9, vF.y / vS.w);
  vec2 id = floor(g), f = fract(g), fw = fwidth(g);
  float far = smoothstep(0.22, 0.6, max(fw.x, fw.y));
  float hue = h11(vS.y + 12.0);
  vec3 body = hue < 0.34 ? vec3(0.045,0.160,0.360) : hue < 0.67 ? vec3(0.150,0.085,0.345) : vec3(0.022,0.225,0.300);
  body *= (face > 0.5 ? 1.2 : 0.62) * (0.85 + 0.35 * smoothstep(20.0, 160.0, vW.y));
  // the broad slanting glint every drawn window has
  float d = fract((vF.x + vF.y * 0.75) / 21.0 + vS.y * 0.13);
  body = mix(body, body * 1.75 + vec3(0.035,0.060,0.095), step(d, 0.13) + step(0.17, d) * step(d, 0.20));
  float lit = step(0.72, h12(vec2(floor(id.x / 2.0), id.y) + vS.y));
  vec3 lamp = h12(vec2(id.y, vS.y)) > 0.42 ? vec3(0.98,0.66,0.26) : vec3(0.40,0.80,0.98);
  float pane = animeRect(f, vec2(0.07, 0.20), vec2(0.93, 0.86), fw);
  vec3 col = mix(body, lamp * 0.85, mix(pane * lit, lit * 0.45, far));
  float frame = 1.0 - animeRect(f, vec2(0.045, 0.08), vec2(0.955, 1.5), fw);
  col = mix(col, vec3(0.010,0.008,0.036), frame * (1.0 - far));
  // a stripe of the tower's own colour every few floors
  col += vC * step(mod(id.y, 7.0), 0.5) * step(f.y, 0.12) * (1.0 - far);
  return col;
}

void main(){
  vec3 N = normalize(vN);
  vec3 toP = vW - cameraPosition;
  float dist = length(toP);
  vec3 V = toP / dist;
  gFw = fwidth(vF);
  gPix = length(fwidth(vW)) * 0.75;
  float kind = floor(vS.x + 0.5);
  if (uAnime > 0.5) { gl_FragColor = vec4(animeHaze(animeUpper(N, kind), vW), 1.0); return; }
  vec3 col;
  if (kind < 0.5) col = N.y < -0.72 ? soffit(N, V) : N.y > 0.72 ? steelSkin(N, V) * 0.6 : glassSkin(N, V, dist);
  else if (kind < 1.5) col = steelSkin(N, V);
  else if (kind < 2.5) col = lampSkin(dist);
  else col = leafSkin(N);
  gl_FragColor = vec4(upperHaze(col, dist), 1.0);
}`;

export function createGlassMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uAnime: shared.uAnime, uNoise: shared.uNoise, tPeople: { value: silhouetteSheet() } },
    vertexShader,
    fragmentShader,
  });
}

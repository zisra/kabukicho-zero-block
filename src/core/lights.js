// Clustered forward lighting. Every neon tube, light box, lantern and window is a
// real light with a size (sphere or tube) so wet surfaces show believable,
// elongated highlights. Lights are binned into a 2D grid over the street.
import * as THREE from 'three';

export const MAX_LIGHTS = 512;
export const PER_CELL = 24;
const CELL = 4;
const MIN_X = -28;
const MIN_Z = -108;
const NX = 14;
const NZ = 33;

// shadow atlas: six square tiles per shadowed light
export const SHADOW_TILE = 160;
export const SHADOW_ROW = 24;
export const SHADOW_SLOTS = 96;
export const SHADOW_SPREAD = 1 + 4 / SHADOW_TILE; // a few pixels past 90° hides the seams
export const MAX_BLOBS = 24;

export class LightSystem {
  constructor() {
    this.list = [];
    this.data = new Float32Array(MAX_LIGHTS * 20);
    this.tex = new THREE.DataTexture(this.data, 5, MAX_LIGHTS, THREE.RGBAFormat, THREE.FloatType);
    this.grid = new Float32Array(PER_CELL * NX * NZ).fill(-1);
    this.gridTex = new THREE.DataTexture(this.grid, PER_CELL, NX * NZ, THREE.RedFormat, THREE.FloatType);
    this.uniforms = {
      uLightTex: { value: this.tex },
      uGridTex: { value: this.gridTex },
      uGridMin: { value: new THREE.Vector2(MIN_X, MIN_Z) },
      uCellSize: { value: CELL },
      uGridDim: { value: new THREE.Vector2(NX, NZ) },
      uShadowTex: { value: null },
      uSkyTex: { value: null },
      uSkyBox: { value: new THREE.Vector4(0, 0, 1, 1) },
      uSkyY: { value: new THREE.Vector2(1, 1) },
      uBlobs: { value: Array.from({ length: MAX_BLOBS }, () => new THREE.Vector4()) },
    };
  }

  /**
   * @param o {pos, color, intensity, range, radius, axis (half-length vector for tubes),
   *           normal, directional (0..1), flicker (fn(t)=>0..1), fog (volumetric weight)}
   */
  add(o) {
    if (this.list.length >= MAX_LIGHTS) return null;
    const L = {
      pos: o.pos.clone(),
      color: new THREE.Color(o.color),
      intensity: o.intensity ?? 2,
      range: o.range ?? 7,
      radius: o.radius ?? 0.15,
      axis: o.axis ? o.axis.clone() : new THREE.Vector3(),
      normal: o.normal ? o.normal.clone().normalize() : new THREE.Vector3(),
      directional: o.normal ? o.directional ?? 1 : 0,
      flicker: o.flicker || null,
      fog: o.fog ?? 1,
      level: 1,
      index: this.list.length,
      shadow: -1,
      near: 0.2,
      soft: 1.5,
    };
    this.list.push(L);
    return L;
  }

  write(L) {
    const d = this.data;
    const o = L.index * 20;
    const k = L.intensity * L.level;
    d[o] = L.pos.x; d[o + 1] = L.pos.y; d[o + 2] = L.pos.z; d[o + 3] = L.range;
    d[o + 4] = L.color.r * k; d[o + 5] = L.color.g * k; d[o + 6] = L.color.b * k; d[o + 7] = L.radius;
    d[o + 8] = L.axis.x; d[o + 9] = L.axis.y; d[o + 10] = L.axis.z; d[o + 11] = 0;
    d[o + 12] = L.normal.x; d[o + 13] = L.normal.y; d[o + 14] = L.normal.z; d[o + 15] = L.directional;
    d[o + 16] = L.shadow; d[o + 17] = L.near; d[o + 18] = L.soft; d[o + 19] = 0;
  }

  build() {
    this.list.forEach((L) => this.write(L));
    this.tex.needsUpdate = true;
    const scored = [];
    for (let cz = 0; cz < NZ; cz++) {
      for (let cx = 0; cx < NX; cx++) {
        const x0 = MIN_X + cx * CELL;
        const z0 = MIN_Z + cz * CELL;
        scored.length = 0;
        for (const L of this.list) {
          const ex = Math.abs(L.axis.x);
          const ez = Math.abs(L.axis.z);
          const dx = Math.max(x0 - (L.pos.x + ex), 0, L.pos.x - ex - (x0 + CELL));
          const dz = Math.max(z0 - (L.pos.z + ez), 0, L.pos.z - ez - (z0 + CELL));
          const d2 = dx * dx + dz * dz;
          if (d2 >= L.range * L.range) continue;
          const lum = L.color.r * 0.3 + L.color.g * 0.6 + L.color.b * 0.2 + 0.1;
          scored.push([(L.intensity * lum) / (1 + d2 + L.pos.y * L.pos.y * 0.04), L.index]);
        }
        scored.sort((a, b) => b[0] - a[0]);
        const row = (cz * NX + cx) * PER_CELL;
        for (let i = 0; i < PER_CELL; i++) this.grid[row + i] = i < scored.length ? scored[i][1] : -1;
      }
    }
    this.gridTex.needsUpdate = true;
  }

  update(t) {
    let dirty = false;
    for (const L of this.list) {
      if (!L.flicker) continue;
      const lv = L.flicker(t);
      if (Math.abs(lv - L.level) > 0.01) {
        L.level = lv;
        this.write(L);
        dirty = true;
      }
    }
    if (dirty) this.tex.needsUpdate = true;
  }
}

/** GLSL: evaluates the clustered lights with a GGX specular lobe. */
export const LIGHT_GLSL = /* glsl */ `
uniform highp sampler2D uLightTex;
uniform highp sampler2D uGridTex;
uniform vec2 uGridMin;
uniform float uCellSize;
uniform vec2 uGridDim;
uniform highp sampler2DShadow uShadowTex;

// v runs from the light to the surface. Picks the cube face it falls on and
// takes four filtered samples around that spot.
float lightShadow(float slot, vec3 v, float range, float near, float soft, bool fine) {
  vec3 a = abs(v);
  float ma, face; vec2 uv;
  if (a.x >= a.y && a.x >= a.z) { ma = a.x; face = v.x > 0.0 ? 0.0 : 1.0; uv = vec2(v.x > 0.0 ? v.z : -v.z, v.y); }
  else if (a.y >= a.z) { ma = a.y; face = v.y > 0.0 ? 2.0 : 3.0; uv = vec2(v.y > 0.0 ? v.x : -v.x, v.z); }
  else { ma = a.z; face = v.z > 0.0 ? 4.0 : 5.0; uv = vec2(v.z > 0.0 ? -v.x : v.x, v.y); }
  float z = ma - (0.018 + ma * 0.014);
  if (z <= near) return 1.0;
  uv = uv / ma * ${(0.5 / SHADOW_SPREAD).toFixed(6)} + 0.5;
  float tile = slot * 6.0 + face;
  float row = floor((tile + 0.5) / ${SHADOW_ROW}.0);
  vec2 base = vec2(tile - row * ${SHADOW_ROW}.0, row);
  float ref = (range / (range - near)) * (1.0 - near / z);
  float r = soft / ${SHADOW_TILE}.0;
  float edge = 0.75 / ${SHADOW_TILE}.0;
  // one sample is plenty for what is far off
  if (!fine) return texture(uShadowTex, vec3((base + clamp(uv, edge, 1.0 - edge)) / ${SHADOW_ROW}.0, ref));
  vec2 o1 = vec2(r, r * 0.4), o2 = vec2(-r * 0.4, r);
  float s = texture(uShadowTex, vec3((base + clamp(uv + o1, edge, 1.0 - edge)) / ${SHADOW_ROW}.0, ref))
          + texture(uShadowTex, vec3((base + clamp(uv - o1, edge, 1.0 - edge)) / ${SHADOW_ROW}.0, ref))
          + texture(uShadowTex, vec3((base + clamp(uv + o2, edge, 1.0 - edge)) / ${SHADOW_ROW}.0, ref))
          + texture(uShadowTex, vec3((base + clamp(uv - o2, edge, 1.0 - edge)) / ${SHADOW_ROW}.0, ref));
  return s * 0.25;
}

void cityLights(vec3 P, vec3 N, vec3 V, vec3 diffCol, vec3 F0, float rough, float wrap,
                inout vec3 outDiff, inout vec3 outSpec) {
  ivec2 c = ivec2(floor((P.xz - uGridMin) / uCellSize));
  c = clamp(c, ivec2(0), ivec2(uGridDim) - 1);
  int row = c.y * int(uGridDim.x) + c.x;
  float a = max(rough * rough, 0.004);
  float a2 = a * a;
  float NdV = max(dot(N, V), 1e-4);
  vec3 R = reflect(-V, N);
  bool near = distance(cameraPosition, P) < 8.0;
  for (int i = 0; i < ${PER_CELL}; i++) {
    float fi = texelFetch(uGridTex, ivec2(i, row), 0).r;
    if (fi < 0.0) break;
    int li = int(fi + 0.5);
    vec4 d0 = texelFetch(uLightTex, ivec2(0, li), 0);
    vec3 toC = d0.xyz - P;
    vec4 d2 = texelFetch(uLightTex, ivec2(2, li), 0);
    vec3 ax = d2.xyz;
    float al2 = dot(ax, ax);
    float t = al2 > 0.0 ? clamp(-dot(toC, ax) / al2, -1.0, 1.0) : 0.0;
    vec3 Ld = toC + ax * t;
    float dist2 = dot(Ld, Ld);
    float range = d0.w;
    if (dist2 > range * range) continue;
    vec4 d1 = texelFetch(uLightTex, ivec2(1, li), 0);
    vec4 d3 = texelFetch(uLightTex, ivec2(3, li), 0);
    float dist = sqrt(dist2);
    vec3 L = Ld / max(dist, 1e-4);
    float q = dist2 / (range * range);
    float win = clamp(1.0 - q * q, 0.0, 1.0);
    float sr = d1.w;
    float atten = win * win / (dist2 + sr * sr + 0.12);
    if (d3.w > 0.0) atten *= mix(1.0, smoothstep(-0.2, 0.65, dot(-L, d3.xyz)), d3.w);
    vec3 radiance = d1.rgb * atten;
    float peak = max(radiance.r, max(radiance.g, radiance.b));
    if (peak < 0.0012) continue;
    // a little light still leaks round, as it would by bouncing
    if (peak > 0.014 && dot(N, L) > -wrap - 0.08) {
      vec4 d4 = texelFetch(uLightTex, ivec2(4, li), 0);
      if (d4.x >= 0.0) radiance *= mix(0.06, 1.0, lightShadow(d4.x, P + N * 0.03 - d0.xyz, range, d4.y, d4.z, near));
    }
    float NdL = max((dot(N, L) + wrap) / (1.0 + wrap), 0.0);
    outDiff += radiance * NdL * diffCol * RECIPROCAL_PI;

    vec3 Ls = toC;
    if (al2 > 0.0) {
      vec3 L0 = toC - ax;
      vec3 seg = 2.0 * ax;
      float RdL0 = dot(R, L0), Rds = dot(R, seg), L0ds = dot(L0, seg), sds = dot(seg, seg);
      float den = sds - Rds * Rds;
      float s = den > 1e-5 ? clamp((RdL0 * Rds - L0ds) / den, 0.0, 1.0) : 0.5;
      Ls = L0 + seg * s;
    }
    vec3 c2r = dot(Ls, R) * R - Ls;
    Ls += c2r * clamp(sr / max(length(c2r), 1e-4), 0.0, 1.0);
    float lsLen = length(Ls);
    vec3 l = Ls / max(lsLen, 1e-4);
    float NdLs = dot(N, l);
    if (NdLs > 0.0) {
      vec3 H = normalize(l + V);
      float NdH = max(dot(N, H), 0.0);
      float VdH = max(dot(V, H), 0.0);
      float den = NdH * NdH * (a2 - 1.0) + 1.0;
      float D = a2 / (PI * den * den + 1e-7);
      float widen = a / clamp(a + sr / (2.0 * lsLen + 1e-3), 0.0, 1.0);
      float k = a * 0.5;
      float Vis = 0.25 / ((NdLs * (1.0 - k) + k) * (NdV * (1.0 - k) + k));
      float f = pow(max(1.0 - VdH, 0.0), 5.0);
      vec3 F = F0 + (1.0 - F0) * f;
      outSpec += min(radiance * D * Vis * F * NdLs * widen * widen, vec3(40.0));
    }
  }
}
`;

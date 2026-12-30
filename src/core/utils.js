// Small math / random helpers shared by the whole scene.

export function mulberry32(seed) {
  let a = seed >>> 0;
  const next = function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // the state can be put aside and brought back, so a later pass may draw freely
  // without moving the dice for everything built after it
  next.save = () => a;
  next.restore = (state) => {
    a = state;
  };
  return next;
}

export const rng = mulberry32(20771);
export const rand = (a = 0, b = 1) => a + (b - a) * rng();
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(rng() * arr.length)];
export const chance = (p) => rng() < p;

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// Frame-rate independent exponential approach.
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));

function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
/** Smooth 1D value noise in [-1, 1]. */
export function noise1(t) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return lerp(hash1(i), hash1(i + 1), u) * 2 - 1;
}
export function fbm1(t) {
  return noise1(t) * 0.62 + noise1(t * 2.13 + 17.3) * 0.27 + noise1(t * 4.41 + 41.9) * 0.11;
}

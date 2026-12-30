// Anime mode: the same city drawn as a cel. One switch (shared.uAnime) that every
// shader reads, so flipping it is instant. Surfaces lose their textures and get
// one flat paint in a few hard-edged tones; ink lines are added afterwards.

/** For any shader: the switch, plus the paint, the air and a crisp rectangle. */
export const ANIME_GLSL = /* glsl */ `
uniform float uAnime;
// clean paint: grimy dark materials brought up and given back their colour
vec3 animePaint(vec3 c){
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return pow(max(mix(vec3(l), c, 1.35), 0.0), vec3(0.64)) * 0.95;
}
// distance fades to a clear violet-blue, as painted backgrounds do
vec3 animeHaze(vec3 c, vec3 w){
  float d = length(w - cameraPosition);
  vec3 air = mix(vec3(0.098, 0.048, 0.160), vec3(0.030, 0.042, 0.150), clamp(w.y / 90.0, 0.0, 1.0));
  return mix(c, air, (1.0 - exp(-max(d - 18.0, 0.0) * 0.0046)) * 0.85);
}
// 1 inside lo..hi of a repeating cell, with edges one pixel soft
float animeRect(vec2 f, vec2 lo, vec2 hi, vec2 aa){
  vec2 m = smoothstep(lo - aa * 0.5, lo + aa * 0.5, f) * (1.0 - smoothstep(hi - aa * 0.5, hi + aa * 0.5, f));
  return m.x * m.y;
}
`;

/** Extra for the standard materials: three hard-edged tones of light. */
export const ANIME_SHADE_GLSL = /* glsl */ `
uniform float uFlat;      // how far a texture is blurred away
uniform float uAdditive;  // glows are added on top, so they take no air colour
vec3 gAnimeAdd = vec3(0.0);
vec3 animeShade(vec3 base, vec3 light, vec3 n){
  float e = dot(light, vec3(0.2126, 0.7152, 0.0722));
  vec3 hue = light / max(max(light.r, max(light.g, light.b)), 1e-4);
  // night colours: shadows go deep blue, only what a lamp reaches turns warm
  vec3 shade = vec3(0.17, 0.17, 0.43);
  vec3 mid = mix(vec3(0.43, 0.40, 0.62), hue * 0.58, 0.42);
  vec3 bright = mix(vec3(0.98, 0.88, 0.84), hue * 1.12, 0.45);
  float soft = fwidth(e) * 0.7 + 0.004;
  vec3 tone = mix(shade, mid, smoothstep(0.155 - soft, 0.155 + soft, e));
  tone = mix(tone, bright, smoothstep(0.62 - soft, 0.62 + soft, e));
  // faces turned up toward the sky sit half a shade lighter
  tone *= 0.84 + 0.16 * step(0.3, dot(n, normalize(vec3(0.35, 0.8, 0.3))));
  return animePaint(base) * tone;
}
`;

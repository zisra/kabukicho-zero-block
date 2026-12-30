// World material: MeshStandardMaterial extended with clustered city lights,
// rain wetness, vertical grime streaks, ground-contact occlusion and haze.
import * as THREE from 'three';
import { LIGHT_GLSL } from './lights.js';
import { ANIME_GLSL, ANIME_SHADE_GLSL } from './anime.js';

export const shared = {
  uTime: { value: 0 },
  uAnime: { value: 0 }, // 1 = anime mode
  uNoise: { value: null },
  uFogLow: { value: new THREE.Color(0.016, 0.04, 0.088) },
  uFogHigh: { value: new THREE.Color(0.008, 0.024, 0.07) },
  uFogDensity: { value: 0.0066 },
};

export function bindLights(lightSystem) {
  Object.assign(shared, lightSystem.uniforms);
}

/** How much of the ground at p is under something: x = resting on it, y = overhead. */
const COVER_GLSL = /* glsl */ `
uniform highp sampler2DShadow uSkyTex;
uniform vec4 uSkyBox;
uniform vec2 uSkyY;
vec2 groundCover(vec3 p) {
  vec2 uv = vec2((p.x - uSkyBox.x) / uSkyBox.z, (uSkyBox.y - p.z) / uSkyBox.w);
  if (uv.x <= 0.0 || uv.x >= 1.0 || uv.y <= 0.0 || uv.y >= 1.0) return vec2(0.0);
  float low = (uSkyY.x - p.y - 0.035) / uSkyY.y;
  float high = (uSkyY.x - p.y - 0.85) / uSkyY.y;
  vec2 a = vec2(0.075, 0.03) / uSkyBox.zw, b = vec2(-0.065, 0.15) / uSkyBox.zw;
  float openLow = (texture(uSkyTex, vec3(uv + a, low)) + texture(uSkyTex, vec3(uv - a, low))
                 + texture(uSkyTex, vec3(uv + b, low)) + texture(uSkyTex, vec3(uv - b, low))) * 0.25;
  float openHigh = (texture(uSkyTex, vec3(uv + b * 2.6, high)) + texture(uSkyTex, vec3(uv - b * 2.6, high))) * 0.5;
  return vec2(clamp(openHigh - openLow, 0.0, 1.0), 1.0 - openHigh);
}
`;

export const ATMOS_GLSL = /* glsl */ `
uniform vec3 uFogLow;
uniform vec3 uFogHigh;
uniform float uFogDensity;
vec3 applyAtmosphere(vec3 col, vec3 wpos) {
  vec3 d = wpos - cameraPosition;
  float dist = length(d);
  float h = clamp(wpos.y / 90.0, 0.0, 1.0);
  vec3 fogC = mix(uFogLow, uFogHigh, sqrt(h));
  float dens = uFogDensity * mix(1.0, 0.55, h);
  float f = 1.0 - exp(-dens * max(dist - 7.0, 0.0));
  return mix(col, fogC, f);
}
`;

/** Close-up surface character: [bumps, colour grain, wear and rust, raindrops]. */
export const DETAIL = {
  surface: [0.7, 0.75, 0.12, 1],
  metal: [0.4, 0.75, 0.75, 1],
  plastic: [0.3, 0.6, 0.28, 1],
  rubber: [1.0, 0.6, 0, 0.8],
  paper: [1.3, 1.1, 0, 0.5],
  cloth: [0.9, 0.9, 0, 0],
  skin: [0.35, 0.35, 0, 0],
  gloss: [0.08, 0.2, 0, 1],
  none: [0, 0, 0, 0],
};

/** Grain, scratches, rust and beads of rain, sized in real millimetres. */
const DETAIL_GLSL = /* glsl */ `
uniform vec4 uDetail;
varying vec3 vDet;
varying vec3 vDetN;
float dh12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void surfaceDetail(inout vec4 base, inout float rough, inout float metal, inout vec3 nrm, vec3 viewPos, float camDist, float wet) {
  if (camDist > 18.0) return;
  float near = 1.0 - smoothstep(8.0, 18.0, camDist);
  vec3 an = abs(vDetN);
  vec2 q = an.y > an.x && an.y > an.z ? vDet.xz : (an.x > an.z ? vDet.zy : vDet.xy);
  vec4 coarse = texture2D(uNoise, q * 0.83 + 0.21);
  vec4 fine = texture2D(uNoise, q * 4.7 + 0.57);
  float grit = texture2D(uNoise, q * 19.0).a;
  float grain = (fine.a - 0.5) * 1.1 + (grit - 0.5) * 0.8 + (coarse.a - 0.5) * 0.7;
  base.rgb *= 1.0 + clamp(grain, -0.6, 0.6) * uDetail.y * near;
  rough = clamp(rough + ((coarse.g - 0.5) * 0.8 + (fine.g - 0.5) * 0.5) * uDetail.y, 0.04, 1.0);
  float height = (fine.a * 0.0022 + grit * 0.0009) * uDetail.x;
  if (uDetail.z > 0.0) {
    // rust blooms with darker pitted hearts, and fine scratches through the finish
    float bloom = coarse.r * 0.75 + fine.r * 0.4;
    float rust = smoothstep(0.66, 0.74, bloom) * uDetail.z;
    float halo = smoothstep(0.59, 0.7, bloom) * uDetail.z;
    base.rgb *= mix(vec3(1.0), vec3(0.72, 0.5, 0.33), halo * 0.7);
    base.rgb = mix(base.rgb, mix(vec3(0.032, 0.012, 0.005), vec3(0.16, 0.062, 0.016), smoothstep(0.4, 0.65, grit)), rust);
    float scratch = smoothstep(0.665, 0.72, texture2D(uNoise, vec2(q.x * 1.3 + q.y * 0.7, q.y * 21.0 - q.x * 3.0)).a)
                  * smoothstep(0.5, 0.62, coarse.b);
    base.rgb = mix(base.rgb, base.rgb * 1.5 + 0.06, scratch * min(uDetail.z * 1.6, 1.0) * (1.0 - rust));
    rough = mix(rough, 0.88, rust);
    metal = mix(metal, 0.05, rust);
    height -= rust * grit * 0.0016 + scratch * 0.0006;
  }
  if (uDetail.w > 0.0 && wet > 0.15 && camDist < 7.0) {
    // beads of rain sitting on the surface
    for (int k = 0; k < 2; k++) {
      vec2 c = q * (k == 0 ? 62.0 : 131.0) + float(k) * 7.3;
      vec2 id = floor(c), f = fract(c) - 0.5;
      float h = dh12(id);
      if (h < 0.8) continue;
      vec2 off = vec2(dh12(id + 3.1), dh12(id + 9.7)) - 0.5;
      float r = 0.14 + 0.2 * fract(h * 37.0);
      vec2 d = (f - off * (0.9 - 2.0 * r)) * vec2(1.0, 0.82);
      float x = dot(d, d) / (r * r);
      if (x < 1.0) {
        float fade = (1.0 - smoothstep(3.5, 7.0, camDist)) * uDetail.w * min(wet * 1.6, 1.0);
        height += sqrt(1.0 - x) * r * (k == 0 ? 0.0085 : 0.004) * fade;
        rough = mix(rough, 0.05, fade);
        base.rgb *= 1.0 - 0.2 * fade;
      }
    }
  }
  // bend the normal by the slope of that height
  vec3 sx = dFdx(viewPos), sy = dFdy(viewPos);
  vec3 r1 = cross(sy, nrm), r2 = cross(nrm, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  vec3 bent = abs(det) * nrm - grad * near;
  float bl = length(bent);
  if (bl > 1e-14) nrm = bent / bl; // never normalise nothing: that is a black pixel
}
`;

/**
 * @param opts {wet, grime, ao, wrap, detail, vertexHead, vertexBody, fragHead, fragColor, fragEnd, key, uniforms}
 */
export function patch(mat, opts = {}) {
  const o = { wet: 0.7, grime: 0.7, ao: 1, wrap: 0, detail: 'surface', ...opts };
  const detail = [...(DETAIL[o.detail] || o.detail)]; // a copy: the palette retunes some in place
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, {
      uWet: { value: o.wet },
      uGrime: { value: o.grime },
      uAO: { value: o.ao },
      uWrap: { value: o.wrap },
      uDetail: { value: new THREE.Vector4(...detail) },
      // anime mode: painted pictures (signs, posters) stay, surface textures blur to one colour
      uFlat: { value: mat.map?.isCanvasTexture ? 1.5 : 4096 },
      uAdditive: { value: mat.blending === THREE.AdditiveBlending ? 1 : 0 },
    }, o.uniforms || {});
    mat.userData.shader = shader;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos;
        varying vec3 vDet;
        varying vec3 vDetN;
        ${o.vertexHead || ''}`)
      .replace('#include <project_vertex>', `${o.vertexBody || ''}
        #include <project_vertex>
        {
          vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          vWPos = (modelMatrix * wp).xyz;
          // detail sticks to the object, so it travels with things that move
          vDet = transformed;
          vDetN = objectNormal;
        }`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos;
        uniform float uTime;
        uniform sampler2D uNoise;
        uniform float uWet;
        uniform float uGrime;
        uniform float uAO;
        uniform float uWrap;
        ${LIGHT_GLSL}
        ${ATMOS_GLSL}
        ${COVER_GLSL}
        ${DETAIL_GLSL}
        ${ANIME_GLSL}
        ${ANIME_SHADE_GLSL}
        ${o.fragHead || ''}`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D(map, vMapUv);
          if (uAnime > 0.5) sampledDiffuseColor.rgb = textureGrad(map, vMapUv, dFdx(vMapUv) * uFlat, dFdy(vMapUv) * uFlat).rgb;
          diffuseColor *= sampledDiffuseColor;
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 animeBase = diffuseColor.rgb; // the colour before any grime goes on`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uAnime < 0.5) surfaceDetail(diffuseColor, roughnessFactor, metalnessFactor, normal, -vViewPosition, length(vViewPosition), uWet);
        vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
        float contactAO = 1.0;
        float coverAO = 1.0;
        float shadowK = 1.0;
        {
          float horiz = vWPos.x + vWPos.z * 0.9;
          vec4 n1 = texture2D(uNoise, vec2(horiz * 0.13, vWPos.y * 0.11));
          vec4 n2 = texture2D(uNoise, vec2(horiz * 0.71, vWPos.y * 0.055));
          vec4 n3 = texture2D(uNoise, vWPos.xz * 0.19 + vWPos.y * 0.07);
          float vert = 1.0 - smoothstep(0.35, 0.8, abs(wN.y));
          // dirt streaks running down walls, splash-back grime at the base
          float streak = smoothstep(0.52, 0.82, n2.r) * vert;
          float base = (1.0 - smoothstep(0.05, 1.1, vWPos.y + (n1.g - 0.5) * 0.9)) * vert;
          float blot = smoothstep(0.45, 0.8, n1.b);
          float dirt = clamp(streak * 0.55 + base * 0.7 + blot * 0.3, 0.0, 1.0) * uGrime * (1.0 - uAnime);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.36, 0.31, 0.26), dirt);
          roughnessFactor = mix(roughnessFactor, 0.85, dirt * 0.4);
          // wetness
          float up = smoothstep(0.55, 0.9, wN.y);
          float runoff = smoothstep(0.55, 0.72, texture2D(uNoise, vec2(horiz * 0.93, vWPos.y * 0.09 + n3.r * 0.1)).g);
          float wet = uWet * max(up * (0.75 + 0.25 * n3.g), vert * max(runoff, 0.25 * n1.r)) * (1.0 - uAnime);
          diffuseColor.rgb *= 1.0 - 0.38 * wet;
          roughnessFactor = mix(roughnessFactor, mix(0.22, 0.07, up * n3.b), wet * 0.85);
          // occlusion where walls meet the ground
          contactAO = mix(1.0, mix(0.35, 1.0, smoothstep(0.0, 0.7, vWPos.y)), vert * uAO);
        }
        ${o.fragColor || ''}
        {
          // contact shadows under whatever stands on this surface
          float flatUp = smoothstep(0.6, 0.92, wN.y);
          if (flatUp > 0.0 && vWPos.y < 2.2 && distance(cameraPosition, vWPos) < 30.0) {
            vec2 cover = groundCover(vWPos);
            shadowK *= 1.0 - cover.x * 0.7 * flatUp;
            coverAO = 1.0 - cover.y * 0.42 * flatUp;
          }
          contactAO *= shadowK;
        }
        if (uAnime > 0.5) {
          // light it as smooth grey paper; it gets coloured in at the end
          diffuseColor.rgb = vec3(0.5);
          roughnessFactor = 1.0;
          metalnessFactor = 0.0;
          normal = nonPerturbedNormal;
          wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec3 V = normalize(cameraPosition - vWPos);
          vec3 dD = vec3(0.0), dS = vec3(0.0);
          cityLights(vWPos, wN, V, material.diffuseContribution, material.specularColorBlended,
                     material.roughness, uWrap, dD, dS);
          reflectedLight.directDiffuse += dD * contactAO;
          reflectedLight.directSpecular += dS * mix(1.0, contactAO, 0.6);
          // soft sky glow of the city, plus warm bounce from the street
          vec3 amb = mix(vec3(0.05, 0.036, 0.052), vec3(0.03, 0.115, 0.27), wN.y * 0.5 + 0.5);
          float high = smoothstep(3.0, 22.0, vWPos.y);
          amb *= 1.0 + high * 0.5;
          // The lit street opposite throws a soft coloured fill onto each facade,
          // from slightly above and to one side, so every ledge and pipe has a
          // bright edge and a dark one.
          if (abs(vWPos.x) < 6.5 && vWPos.y < 24.0) {
            float side = vWPos.x > 0.0 ? -1.0 : 1.0;
            float key = max(dot(wN, vec3(side * 0.7, 0.57, 0.43)), 0.0);
            vec3 fill = mix(vec3(0.4, 0.2, 0.13), vec3(0.05, 0.24, 0.46), 0.5 + 0.5 * sin(vWPos.z * 0.21 + vWPos.x * 0.4));
            amb += fill * key * key * 1.25 * (1.0 - smoothstep(9.0, 24.0, vWPos.y) * 0.75);
          }
          reflectedLight.indirectDiffuse += amb * material.diffuseContribution * contactAO * coverAO;
          reflectedLight.indirectSpecular *= contactAO * coverAO;
        }`)
      .replace('#include <opaque_fragment>', `
        ${o.fragEnd || ''}
        outgoingLight = applyAtmosphere(outgoingLight, vWPos);
        if (uAnime > 0.5) {
          vec3 light = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * 2.0;
          vec3 cel = animeShade(animeBase, light, wN) + totalEmissiveRadiance + gAnimeAdd;
          outgoingLight = uAdditive > 0.5 ? totalEmissiveRadiance * exp(-length(vWPos - cameraPosition) * 0.004) : animeHaze(cel, vWPos);
        }
        #include <opaque_fragment>`);
  };
  const key = `city:${o.key || ''}`;
  mat.userData.detail = detail;
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Convenience constructor for a patched standard material. */
export function std(params = {}, opts = {}) {
  const { worldUV, noReflect, ...rest } = params;
  const m = new THREE.MeshStandardMaterial({ envMapIntensity: 0.55, ...rest });
  if (worldUV) m.userData.worldUV = worldUV;
  if (noReflect) m.userData.noReflect = true;
  return patch(m, opts);
}

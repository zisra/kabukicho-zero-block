// Rain-soaked road: asphalt and pavers, worn paint, puddles with raindrop
// ripples, and a planar reflection blurred according to roughness.
import * as THREE from 'three';
import { patch } from '../core/materials.js';

export function createGround(W) {
  const T = W.T;
  const uniforms = {
    tAsA: { value: T.asphalt.map },
    tAsO: { value: T.asphalt.orm },
    tAsN: { value: T.asphalt.normalMap },
    tPvA: { value: T.paving.map },
    tPvO: { value: T.paving.orm },
    tPvN: { value: T.paving.normalMap },
    tRefl: { value: null },
    tReflMid: { value: null },
    tReflWide: { value: null },
    uReflMat: { value: new THREE.Matrix4() },
  };

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0 });
  patch(mat, {
    key: 'ground',
    wet: 0,
    grime: 0,
    ao: 0,
    detail: 'none',
    uniforms,
    fragHead: /* glsl */ `
      uniform sampler2D tAsA, tAsO, tAsN, tPvA, tPvO, tPvN, tRefl, tReflMid, tReflWide;
      uniform mat4 uReflMat;
      uniform vec4 uBlobs[24];
      float gPuddle; float gRough;
      vec2 h22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
      vec2 ripples(vec2 p, float t){
        vec2 acc = vec2(0.0);
        for (int layer = 0; layer < 2; layer++) {
          vec2 q = p * (layer == 0 ? 3.3 : 4.9) + float(layer) * 17.31;
          vec2 cell = floor(q);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 c = cell + vec2(i, j);
            vec2 h = h22(c);
            float tt = t / (0.7 + h.x * 0.9) + h.y;
            float age = fract(tt);
            vec2 d = q - (c + h22(c + mod(floor(tt), 61.0) * 1.37));
            float r = length(d);
            float x = (r - age * 0.6) * 46.0;
            float fade = (1.0 - age) * (1.0 - age) * (1.0 - age);
            if (abs(x) < 7.0) acc += d / max(r, 1e-3) * sin(x) * exp(-x * x * 0.14) * fade;
          }
        }
        return acc;
      }`,
    fragColor: /* glsl */ `
      {
        vec2 wp = vWPos.xz;
        float ax = abs(wp.x);
        float walk = smoothstep(2.755, 2.765, ax) * step(-73.0, wp.y);
        vec2 uvA = wp / 3.4;
        vec2 uvP = wp.yx / 1.5;
        vec3 aA = texture2D(tAsA, uvA).rgb;
        vec4 oA = texture2D(tAsO, uvA);
        vec3 nA = texture2D(tAsN, uvA).xyz * 2.0 - 1.0;
        vec3 aP = texture2D(tPvA, uvP).rgb;
        vec4 oP = texture2D(tPvO, uvP);
        vec3 nP = texture2D(tPvN, uvP).xyz * 2.0 - 1.0;
        float macro = texture2D(uNoise, wp * 0.037).r;
        float macro2 = texture2D(uNoise, wp * 0.11 + 0.4).b;
        aA *= 0.55 + macro * 0.9;
        aP *= 0.5 + macro2 * 0.8;
        vec3 alb = mix(aA, aP, walk);
        float rough = mix(oA.g, oP.g, walk);
        float hgt = mix(oA.a, oP.a, walk);
        vec2 nxy = mix(nA.xy, nP.yx, walk);

        vec4 pn = texture2D(uNoise, wp * vec2(0.083, 0.061) + vec2(0.13, 0.41));
        vec4 pn2 = texture2D(uNoise, wp * 0.27);
        float gutter = exp(-pow((ax - 2.52) * 2.6, 2.0));
        float h = pn.r * 0.82 + pn2.g * 0.22 + gutter * 0.075 - walk * 0.035 - (hgt - 0.5) * 0.07;
        float puddle = smoothstep(0.567, 0.592, h);
        float damp = smoothstep(0.47, 0.575, h);

        // worn road paint
        float wear = smoothstep(0.36, 0.6, texture2D(uNoise, wp * vec2(0.9, 0.37)).g * 0.75 + texture2D(uNoise, wp * 2.7).a * 0.35);
        float edgeLine = (1.0 - smoothstep(0.055, 0.062, abs(ax - 2.4))) * step(-67.0, wp.y);
        float zebra = step(-72.6, wp.y) * step(wp.y, -69.0) * step(fract(wp.x * 1.1), 0.52) * step(ax, 2.5);
        float stop = step(-68.4, wp.y) * step(wp.y, -68.05) * step(ax, 2.4);
        float paint = max(edgeLine, max(zebra, stop)) * wear;
        alb = mix(alb, vec3(0.42, 0.42, 0.39), paint);
        rough = mix(rough, 0.55, paint);
        // tactile guide strip
        float tac = (1.0 - smoothstep(0.145, 0.15, abs(wp.x + 3.12))) * walk;
        if (tac > 0.0) {
          vec2 cellT = fract(vec2((wp.x + 3.27) / 0.075, wp.y / 0.3)) - 0.5;
          float bar = 1.0 - smoothstep(0.18, 0.3, abs(cellT.x));
          float joint = step(0.015, fract(wp.y / 0.3));
          alb = mix(alb, vec3(0.5, 0.31, 0.015) * (0.45 + macro2 * 0.7 + bar * 0.25) * (0.5 + 0.5 * joint), tac * (0.6 + 0.4 * wear));
          nxy = mix(nxy, vec2(-sign(cellT.x) * smoothstep(0.12, 0.22, abs(cellT.x)) * (1.0 - smoothstep(0.3, 0.36, abs(cellT.x))) * 0.7, 0.0), tac);
        }
        // kerb gutter channel
        float chan = 1.0 - smoothstep(0.03, 0.045, abs(ax - 2.76));
        alb *= 1.0 - chan * 0.65 * step(-73.0, wp.y);

        float dist = length(cameraPosition - vWPos);
        vec2 rip = ripples(wp, uTime) * (1.0 - smoothstep(10.0, 24.0, dist));
        vec2 flow = (texture2D(uNoise, wp * 0.6 + vec2(uTime * 0.021, uTime * 0.013)).rg - 0.5)
                  + (texture2D(uNoise, wp * 1.3 - vec2(uTime * 0.017, -uTime * 0.025)).gb - 0.5);
        vec2 slope = nxy * (1.0 - puddle) * mix(0.85, 0.32, damp);
        slope += rip * (puddle * 0.27 + damp * (1.0 - puddle) * 0.05);
        slope += flow * puddle * 0.022;
        vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
        wN = n;
        normal = normalize((viewMatrix * vec4(n, 0.0)).xyz);

        diffuseColor.rgb = alb * mix(mix(0.62, 0.46, damp), 0.26, puddle);
        roughnessFactor = mix(mix(rough * 0.58, 0.19 + macro2 * 0.1, damp), 0.045, puddle);
        metalnessFactor = 0.0;
        gPuddle = puddle;
        gRough = clamp(roughnessFactor + (1.0 - puddle) * (1.0 - damp) * (hgt - 0.4) * 0.12, 0.03, 0.8);
        contactAO = mix(0.5, 1.0, 1.0 - smoothstep(3.35, 4.0, ax) * step(-73.0, wp.y));
        for (int i = 0; i < 24; i++) {
          vec4 b = uBlobs[i];
          if (b.z <= 0.0) break;
          vec2 d = wp - b.xy;
          shadowK *= 1.0 - b.w * exp(-dot(d, d) / (b.z * b.z));
        }
        if (uAnime > 0.5) {
          // flat road and pavement, painted lines, crisp-edged puddles
          vec3 flatG = walk > 0.5 ? vec3(0.110, 0.085, 0.135) : vec3(0.038, 0.048, 0.090);
          flatG = mix(flatG, vec3(0.55, 0.56, 0.64), step(0.5, max(edgeLine, max(zebra, stop))));
          flatG = mix(flatG, vec3(0.58, 0.37, 0.02), step(0.5, tac));
          flatG *= 1.0 - 0.7 * step(0.5, chan) * step(-73.0, wp.y);
          animeBase = flatG;
          gPuddle = smoothstep(0.4, 0.6, puddle);
        }
      }`,
    fragEnd: /* glsl */ `
      {
        outgoingLight -= reflectedLight.directSpecular * gPuddle * 0.85;
        vec3 V = normalize(cameraPosition - vWPos);
        float NdV = clamp(dot(wN, V), 0.0, 1.0);
        float F = 0.025 + 0.975 * pow(1.0 - NdV, 4.2);
        vec4 rc = uReflMat * vec4(vWPos.x, 0.0, vWPos.z, 1.0);
        vec2 uvR = rc.xy / rc.w;
        float dist = length(cameraPosition - vWPos);
        vec2 off = vec2(wN.x * 0.55, wN.z * 0.8) / (1.0 + dist * 0.16);
        uvR += off * mix(0.55, 0.4, gPuddle);
        vec3 sharp = texture2D(tRefl, uvR).rgb;
        vec3 mid = texture2D(tReflMid, uvR).rgb;
        vec3 wide = texture2D(tReflWide, uvR).rgb;
        vec3 refl = gRough < 0.16 ? mix(sharp, mid, smoothstep(0.045, 0.16, gRough))
                                  : mix(mid, wide, smoothstep(0.16, 0.42, gRough));
        float gloss = 1.0 - smoothstep(0.2, 0.75, gRough) * 0.8;
        float boost = mix(1.15, 1.0, gPuddle);
        outgoingLight += refl * clamp(F * boost + 0.012, 0.0, 1.0) * gloss * mix(0.35, 1.0, shadowK);
        if (uAnime > 0.5) {
          // reflections drawn as clean mirrored colour that shivers a little
          vec2 shiver = vec2(sin(vWPos.z * 4.0 + uTime * 1.6) * 0.0008, 0.0);
          gAnimeAdd = texture2D(tRefl, rc.xy / rc.w + shiver).rgb * mix(0.04, 0.34, gPuddle);
        }
      }`,
  });

  const geo = new THREE.PlaneGeometry(120, 160, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -50);
  mesh.layers.set(1);
  W.scene.add(mesh);
  return { mesh, uniforms };
}

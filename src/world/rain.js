// Weather: rain streaks that pick up the colour of nearby neon, splashes,
// drips from awnings and pipes, and steam from vents and kitchens.
import * as THREE from 'three';
import { shared } from '../core/materials.js';
import { LIGHT_GLSL } from '../core/lights.js';
import { steamPuff } from '../core/canvas.js';
import { rand } from '../core/utils.js';

// Cheap in-air lighting: sum the lights of the particle's cell.
const AIR_LIGHT = /* glsl */ `
uniform highp sampler2D uLightTex;
uniform highp sampler2D uGridTex;
uniform vec2 uGridMin;
uniform float uCellSize;
uniform vec2 uGridDim;
vec3 airLight(vec3 P, vec3 viewDir){
  ivec2 c = clamp(ivec2(floor((P.xz - uGridMin) / uCellSize)), ivec2(0), ivec2(uGridDim) - 1);
  int row = c.y * int(uGridDim.x) + c.x;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float fi = texelFetch(uGridTex, ivec2(i, row), 0).r;
    if (fi < 0.0) break;
    int li = int(fi + 0.5);
    vec4 d0 = texelFetch(uLightTex, ivec2(0, li), 0);
    vec3 L = d0.xyz - P;
    float d2 = dot(L, L);
    float q = d2 / (d0.w * d0.w);
    if (q > 1.0) continue;
    vec3 col = texelFetch(uLightTex, ivec2(1, li), 0).rgb;
    float forward = 0.35 + 1.4 * pow(max(dot(viewDir, L / sqrt(d2 + 1e-4)), 0.0), 6.0);
    sum += col * (1.0 - q) * forward / (d2 + 0.6);
  }
  return sum;
}`;

function quad(count, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size, fn] of attrs) {
    const a = new Float32Array(count * size);
    for (let i = 0; i < count; i++) a.set(fn(i), i * size);
    g.setAttribute(name, new THREE.InstancedBufferAttribute(a, size));
  }
  g.instanceCount = count;
  return g;
}

function addFx(W, geo, mat, order = 5) {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = order;
  m.layers.set(1);
  W.scene.add(m);
  return m;
}

export function buildRain(W) {
  const lightU = W.lights.uniforms;
  const r4 = () => [rand(0, 1), rand(0, 1), rand(0, 1), rand(0, 1)];

  // ---- falling rain ---------------------------------------------------------
  const rainMat = new THREE.ShaderMaterial({
    uniforms: { ...lightU, uTime: shared.uTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime; attribute vec4 aSeed; varying vec3 vCol; varying vec2 vUv;
      ${AIR_LIGHT}
      void main(){
        vec3 box = vec3(22.0, 13.0, 26.0);
        float speed = 8.5 + aSeed.w * 3.5;
        vec3 vel = normalize(vec3(0.07, -1.0, 0.035));
        vec3 c = cameraPosition;
        vec3 fwd = -vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2]);
        vec3 centre = c + fwd * 8.0;
        vec3 p;
        float fall = uTime * speed;
        p.x = mod(aSeed.x * box.x + fall * 0.07 - centre.x, box.x) - box.x * 0.5 + centre.x;
        p.z = mod(aSeed.z * box.z + fall * 0.035 - centre.z, box.z) - box.z * 0.5 + centre.z;
        p.y = mod(aSeed.y * box.y - fall, box.y);
        float len = 0.16 + aSeed.w * 0.2;
        vec3 side = normalize(cross(vel, c - p));
        float dist = length(p - c);
        float width = max(0.0016, dist * 0.00055);
        vec3 wp = p - vel * position.y * len + side * position.x * width;
        vUv = vec2(position.x, position.y);
        vec3 vd = normalize(p - c);
        vec3 lightC = airLight(p, vd);
        float inside = 1.0 - smoothstep(3.75, 4.0, abs(p.x)) * step(p.y, 10.0) * step(-73.0, p.z);
        float nearFade = smoothstep(0.35, 1.4, dist);
        float farFade = 1.0 - smoothstep(10.0, 17.0, dist);
        vCol = (lightC * 0.17 + vec3(0.014, 0.018, 0.028)) * inside * nearFade * farFade * (0.0016 / width) * 0.9;
        vCol = min(vCol, vec3(0.65));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: `varying vec3 vCol; varying vec2 vUv;
      void main(){
        float a = (1.0 - vUv.x * vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
  });
  addFx(W, quad(5200, [['aSeed', 4, r4]]), rainMat);

  // ---- splashes -------------------------------------------------------------
  const splashMat = new THREE.ShaderMaterial({
    uniforms: { ...lightU, uTime: shared.uTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime; attribute vec4 aSeed; varying vec3 vCol; varying vec2 vUv; varying float vAge; varying float vR;
      ${AIR_LIGHT}
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        float rate = 2.4 + aSeed.w * 1.6;
        float tt = uTime * rate + aSeed.z * 10.0;
        float cyc = mod(floor(tt), 97.0);
        vAge = fract(tt);
        vec3 c = cameraPosition;
        vec3 fwd = -vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2]);
        vec2 box = vec2(7.4, 18.0);
        float x = (h(aSeed.x * 91.7 + cyc * 3.17) - 0.5) * box.x;
        float zc = c.z + fwd.z * 7.0;
        float z = mod(h(aSeed.y * 53.3 + cyc * 7.73) * box.y - zc, box.y) - box.y * 0.5 + zc;
        vec3 p = vec3(x, 0.004, z);
        float size = 0.035 + aSeed.w * 0.03;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 wp = p + right * position.x * size + vec3(0.0, position.y * size * 1.1, 0.0);
        vUv = vec2(position.x, position.y);
        vR = h(aSeed.x * 13.0 + cyc);
        vCol = min(airLight(p + vec3(0.0, 0.1, 0.0), normalize(p - c)) * 0.16 + vec3(0.02, 0.024, 0.034), vec3(0.55));
        vCol *= 1.0 - smoothstep(9.0, 15.0, length(p - c));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: `varying vec3 vCol; varying vec2 vUv; varying float vAge; varying float vR;
      void main(){
        float a = 0.0;
        float t = vAge * 2.2;
        if (t > 1.0) discard;
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float vx = (fract(vR * (7.3 + fi * 3.1)) - 0.5) * 1.7;
          float vy = 1.4 + fract(vR * (3.7 + fi * 5.9)) * 1.9;
          vec2 d = vUv - vec2(vx * t, vy * t - 2.4 * t * t + 0.05);
          a += smoothstep(0.13, 0.02, length(d * vec2(1.0, 0.8)));
        }
        a += smoothstep(0.12, 0.0, abs(vUv.y - 0.04)) * smoothstep(0.12, 0.0, abs(abs(vUv.x) - t * 0.9)) * 1.5;
        gl_FragColor = vec4(vCol * a * (1.0 - t), 1.0);
      }`,
  });
  addFx(W, quad(420, [['aSeed', 4, r4]]), splashMat);

  // ---- drips ----------------------------------------------------------------
  const drips = W.drips;
  const dripMat = new THREE.ShaderMaterial({
    uniforms: { ...lightU, uTime: shared.uTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime; attribute vec3 aPos; attribute vec4 aSeed; varying vec3 vCol; varying vec2 vUv;
      ${AIR_LIGHT}
      void main(){
        float period = 0.9 + aSeed.x * 2.2;
        float t = mod(uTime + aSeed.y * 9.0, period);
        float y = aPos.y - 4.9 * t * t;
        float vis = step(0.03, y);
        float len = clamp(9.8 * t * 0.022, 0.012, 0.14);
        vec3 p = vec3(aPos.x, max(y, 0.0), aPos.z);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p));
        vec3 wp = p + vec3(0.0, position.y * len, 0.0) + side * position.x * 0.0045;
        vUv = position.xy;
        vCol = min(airLight(p, normalize(p - cameraPosition)) * 0.42 + vec3(0.07, 0.085, 0.11), vec3(0.9)) * vis;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: `varying vec3 vCol; varying vec2 vUv;
      void main(){ gl_FragColor = vec4(vCol * (1.0 - vUv.x * vUv.x) * (1.0 - vUv.y * 0.7), 1.0); }`,
  });
  const dripCount = drips.length * 2;
  addFx(W, quad(dripCount, [
    ['aPos', 3, (i) => { const p = drips[Math.floor(i / 2)]; return [p.x + rand(-0.02, 0.02), p.y, p.z + rand(-0.02, 0.02)]; }],
    ['aSeed', 4, r4],
  ]), dripMat);

  buildSteam(W);
}

function buildSteam(W) {
  const puffs = [];
  for (const s of W.steam) {
    const n = Math.round(10 + s.rate * 9);
    for (let i = 0; i < n; i++) puffs.push({ s, phase: i / n + rand(-0.03, 0.03) });
  }
  const tex = steamPuff();
  const g = quad(puffs.length, [
    ['aPos', 3, (i) => puffs[i].s.pos.toArray()],
    ['aInfo', 4, (i) => [puffs[i].phase, puffs[i].s.size, puffs[i].s.rise, rand(0, 100)]],
    ['aTint', 3, (i) => new THREE.Color(puffs[i].s.tint).toArray()],
  ]);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...W.lights.uniforms, uTime: shared.uTime, tPuff: { value: tex } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime; attribute vec3 aPos; attribute vec4 aInfo; attribute vec3 aTint;
      varying vec3 vCol; varying vec2 vUv; varying float vA;
      ${AIR_LIGHT}
      void main(){
        float life = 3.4;
        float age = fract(uTime / life + aInfo.x);
        float seed = aInfo.w;
        vec3 p = aPos;
        p.y += age * aInfo.z * life * (1.0 - age * 0.3);
        p.x += sin(uTime * 0.7 + seed) * age * 0.28 + age * age * 0.35;
        p.z += cos(uTime * 0.53 + seed * 1.7) * age * 0.22;
        float size = aInfo.y * (0.35 + age * 1.5);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float rot = seed + uTime * 0.25 * (fract(seed) - 0.5);
        vec2 c = vec2(position.x, position.y * 2.0 - 1.0);
        mat2 R = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        mv.xy += R * c * size * 0.75;
        vUv = c * 0.5 + 0.5;
        vec3 lightC = airLight(p, normalize(p - cameraPosition));
        vCol = aTint * (lightC * 0.15 + vec3(0.028, 0.026, 0.036));
        vCol = min(vCol, vec3(0.75));
        vA = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.35, 1.0, age)) * smoothstep(0.5, 1.8, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D tPuff; varying vec3 vCol; varying vec2 vUv; varying float vA;
      void main(){
        float a = texture2D(tPuff, vUv).a * vA * 0.62;
        gl_FragColor = vec4(vCol, a);
      }`,
  });
  addFx(W, g, mat, 4);
}

export { LIGHT_GLSL };

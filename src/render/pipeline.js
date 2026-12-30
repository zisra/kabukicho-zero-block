// HDR post pipeline that shows the street the way sharp eyes would see it:
// ambient occlusion, light scattering in the wet air, temporal anti-aliasing that
// also rebuilds full screen resolution, a little glow around bright lights,
// filmic tone mapping and sharpening. The grit lives on the objects, not on a
// lens: no grain, focus blur, motion blur or vignette.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { shared } from '../core/materials.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const VOL = 40;

const DEPTH_FNS = /* glsl */ `
uniform sampler2D tDepth;
uniform float uNear, uFar;
float linDepth(vec2 uv){
  float d = texture2D(tDepth, uv).x;
  return (uNear * uFar) / (uFar - d * (uFar - uNear));
}`;

function shader(uniforms, fragmentShader) {
  return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));

function halton(i, b) {
  let f = 1, r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
}

export class Pipeline {
  constructor(renderer, scene, camera, lights) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.lights = lights;
    this.quad = new FullScreenQuad();
    this.frame = 0;
    this.prevVP = new THREE.Matrix4();
    this.vp = new THREE.Matrix4();
    this.invVP = new THREE.Matrix4();
    const rt = (opts = {}) => new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, ...opts });
    this.sceneRT = rt({ depthBuffer: true, samples: 4 });
    this.sceneRT.depthTexture = new THREE.DepthTexture(8, 8, THREE.UnsignedIntType);
    this.aoRT = rt(); // half float: its depth channel guides the blur and needs the precision
    this.volRT = rt();
    this.compRT = rt();
    this.hist = [rt(), rt()];
    this.down = Array.from({ length: 6 }, () => rt());
    this.up = Array.from({ length: 5 }, () => rt());

    const cam = { uNear: { value: camera.near }, uFar: { value: camera.far } };
    const depth = { tDepth: { value: this.sceneRT.depthTexture } };

    this.ao = shader({
      ...cam, ...depth,
      uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() },
    }, /* glsl */ `
      ${DEPTH_FNS}
      uniform mat4 uProj, uInvProj; uniform vec2 uTexel; varying vec2 vUv;
      // Depth is point-sampled, so read it and rebuild the position from the same
      // texel centre. Sampling between texels striped walls with vertical bars.
      vec3 viewPos(vec2 uv){
        uv = (floor(uv / uTexel) + 0.5) * uTexel;
        float z = linDepth(uv);
        vec2 n = uv * 2.0 - 1.0;
        return vec3(n.x / uProj[0][0], n.y / uProj[1][1], -1.0) * z;
      }
      void main(){
        // this half-size pixel sits on a corner of four depth texels: pick one
        vec2 at = vUv - uTexel * 0.25;
        vec3 p = viewPos(at);
        if (-p.z > 60.0) { gl_FragColor = vec4(1.0); return; }
        vec3 r = viewPos(at + vec2(uTexel.x, 0.0)) - p, l = p - viewPos(at - vec2(uTexel.x, 0.0));
        vec3 u = viewPos(at + vec2(0.0, uTexel.y)) - p, d = p - viewPos(at - vec2(0.0, uTexel.y));
        vec3 dx = abs(r.z) < abs(l.z) ? r : l;
        vec3 dy = abs(u.z) < abs(d.z) ? u : d;
        vec3 n = normalize(cross(dx, dy));
        float radius = 0.55;
        float sr = clamp(radius * uProj[1][1] * 0.5 / -p.z, 0.004, 0.12);
        ivec2 q = ivec2(gl_FragCoord.xy) & 3;
        float noise = float((q.x * 4 + q.y * 7) & 15) / 16.0;
        float occ = 0.0;
        for (int i = 0; i < 12; i++) {
          float fi = (float(i) + 0.5) / 12.0;
          float a = float(i) * 2.399963 + noise * 6.2831;
          vec2 o = vec2(cos(a) * uProj[0][0] / uProj[1][1], sin(a)) * sr * sqrt(fi);
          vec3 v = viewPos(at + o) - p;
          float d2 = dot(v, v);
          occ += max(dot(n, v) - 0.012 + p.z * 0.0012, 0.0) / (d2 + 0.012) * smoothstep(radius * radius * 3.0, 0.0, d2);
        }
        float ao = clamp(1.0 - occ * 0.115, 0.0, 1.0);
        gl_FragColor = vec4(ao * ao, -p.z / 60.0, 0.0, 1.0);
      }`);

    this.vol = shader({
      ...cam, ...depth,
      uInvVP: { value: this.invVP }, uCam: { value: new THREE.Vector3() },
      uP: { value: Array.from({ length: VOL }, () => new THREE.Vector4()) },
      uC: { value: Array.from({ length: VOL }, () => new THREE.Vector3()) },
      uTime: { value: 0 },
    }, /* glsl */ `
      ${DEPTH_FNS}
      uniform mat4 uInvVP; uniform vec3 uCam; uniform vec4 uP[${VOL}]; uniform vec3 uC[${VOL}]; uniform float uTime; varying vec2 vUv;
      void main(){
        float d = texture2D(tDepth, vUv).x;
        vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        vec3 wp = w.xyz / w.w;
        vec3 ray = wp - uCam;
        float tmax = min(length(ray), 70.0);
        vec3 rd = normalize(ray);
        vec3 sum = vec3(0.0);
        for (int i = 0; i < ${VOL}; i++) {
          vec3 q = uP[i].xyz - uCam;
          float b = dot(q, rd);
          float h = sqrt(max(dot(q, q) - b * b, 0.0) + uP[i].w);
          float integ = (atan((tmax - b) / h) - atan(-b / h)) / h;
          sum += uC[i] * integ * exp(-h * h * 0.16);
        }
        gl_FragColor = vec4(sum * 0.0104, 1.0);
      }`);

    this.comp = shader({
      ...cam, ...depth,
      tScene: { value: this.sceneRT.texture }, tAO: { value: this.aoRT.texture }, tVol: { value: this.volRT.texture }, uAoTexel: { value: new THREE.Vector2() },
      uAnime: shared.uAnime, uTexel: { value: new THREE.Vector2() }, uLine: { value: 1 },
    }, /* glsl */ `
      ${DEPTH_FNS}
      uniform sampler2D tScene, tAO, tVol; uniform vec2 uAoTexel, uTexel; uniform float uAnime, uLine; varying vec2 vUv;
      vec3 flatten(vec3 c){ return c / (1.0 + c); }
      // anime mode: ink wherever the shape bends or breaks, and where two paints meet.
      // Done before anti-aliasing, so the lines come out smooth and hold still.
      vec3 inked(){
        vec2 o = uTexel * uLine;
        vec2 ox = vec2(o.x, 0.0), oy = vec2(0.0, o.y);
        float z = linDepth(vUv);
        float c0 = 1.0 / z;
        // one over depth runs evenly across any flat surface, however it is tilted
        float bend = (abs(1.0 / linDepth(vUv - ox) + 1.0 / linDepth(vUv + ox) - 2.0 * c0)
                    + abs(1.0 / linDepth(vUv - oy) + 1.0 / linDepth(vUv + oy) - 2.0 * c0)) / c0;
        float ink = smoothstep(0.0045, 0.013, bend);
        vec3 m = texture2D(tScene, vUv).rgb;
        float jump = length(flatten(m) - flatten(texture2D(tScene, vUv + ox).rgb)) + length(flatten(m) - flatten(texture2D(tScene, vUv + oy).rgb));
        ink = max(ink, smoothstep(0.17, 0.32, jump) * 0.6 * (1.0 - smoothstep(22.0, 55.0, z)));
        // lighter lines far away, or the distance turns to scribble
        ink *= 1.0 - smoothstep(45.0, 200.0, z) * 0.72;
        vec3 c = m + texture2D(tVol, vUv).rgb * 0.2;
        return mix(c, vec3(0.006, 0.003, 0.018), ink);
      }
      void main(){
        if (uAnime > 0.5) {
          vec3 a = inked();
          if (any(isnan(a))) a = vec3(0.0);
          gl_FragColor = vec4(clamp(a, 0.0, 200.0), 1.0);
          return;
        }
        vec3 c = texture2D(tScene, vUv).rgb;
        float z = min(linDepth(vUv), 60.0) / 60.0;
        float ao = 0.0, wsum = 0.0;
        for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
          vec2 s = texture2D(tAO, vUv + (vec2(x, y) - 0.5) * uAoTexel).rg;
          float w = max(1.0 - abs(s.g - z) / (z * 0.12 + 0.002), 0.0) + 0.001;
          if (z >= 0.999) w = 1.0;
          ao += s.r * w; wsum += w;
        }
        ao /= wsum;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= mix(ao, 1.0, smoothstep(0.5, 2.0, lum));
        c += texture2D(tVol, vUv).rgb * 0.65;
        if (any(isnan(c))) c = vec3(0.0);
        gl_FragColor = vec4(clamp(c, 0.0, 200.0), 1.0);
      }`);

    this.taa = shader({
      ...depth,
      tCur: { value: this.compRT.texture }, tHist: { value: null },
      uTexel: { value: new THREE.Vector2() }, uOutSize: { value: new THREE.Vector2() }, uJitter: { value: new THREE.Vector2() },
      uInvVP: { value: this.invVP }, uPrevVP: { value: new THREE.Matrix4() }, uReset: { value: 1 },
    }, /* glsl */ `
      uniform sampler2D tCur, tHist, tDepth; uniform vec2 uTexel, uOutSize, uJitter; uniform mat4 uInvVP, uPrevVP; uniform float uReset; varying vec2 vUv;
      vec3 map(vec3 c){ return c / (1.0 + max(c.r, max(c.g, c.b))); }
      vec3 unmap(vec3 c){ return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
      vec4 H(float x, float y, float w){ return vec4(map(texture2D(tHist, vec2(x, y)).rgb), 1.0) * w; }
      // Catmull-Rom keeps the history sharp when it is resampled while you move
      vec3 history(vec2 uv){
        vec2 p = uv * uOutSize;
        vec2 c = floor(p - 0.5) + 0.5;
        vec2 f = p - c;
        vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
        vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
        vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
        vec2 w3 = f * f * (-0.5 + 0.5 * f);
        vec2 w12 = w1 + w2;
        vec2 a = (c - 1.0) / uOutSize, b = (c + w2 / w12) / uOutSize, d = (c + 2.0) / uOutSize;
        vec4 s = H(b.x, a.y, w12.x * w0.y) + H(a.x, b.y, w0.x * w12.y) + H(b.x, b.y, w12.x * w12.y)
               + H(d.x, b.y, w3.x * w12.y) + H(b.x, d.y, w12.x * w3.y);
        return max(s.rgb / s.a, 0.0);
      }
      void main(){
        // the rendered sample that landed closest to this screen pixel this frame
        vec2 p = vUv / uTexel;
        vec2 cell = floor(p - uJitter) + 0.5;
        vec2 at = cell * uTexel;
        vec3 cur = map(texture2D(tCur, at).rgb);
        vec3 mn = cur, mx = cur, m1 = cur, m2 = cur * cur;
        float dmin = texture2D(tDepth, at).x; vec2 doff = vec2(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          if (x == 0 && y == 0) continue;
          vec2 o = vec2(x, y) * uTexel;
          vec3 s = map(texture2D(tCur, at + o).rgb);
          mn = min(mn, s); mx = max(mx, s); m1 += s; m2 += s * s;
          float d = texture2D(tDepth, at + o).x;
          if (d < dmin) { dmin = d; doff = o; }
        }
        m1 /= 9.0; m2 /= 9.0;
        vec3 sig = sqrt(max(m2 - m1 * m1, 0.0));
        vec3 lo = max(mn, m1 - sig * 1.25), hi = min(mx, m1 + sig * 1.25);
        vec2 duv = vUv + doff;
        vec4 w = uInvVP * vec4(duv * 2.0 - 1.0, dmin * 2.0 - 1.0, 1.0);
        vec4 q = uPrevVP * vec4(w.xyz / w.w, 1.0);
        vec2 puv = q.xy / q.w * 0.5 + 0.5 - doff;
        if (uReset > 0.5 || puv.x < 0.0 || puv.x > 1.0 || puv.y < 0.0 || puv.y > 1.0) {
          gl_FragColor = vec4(texture2D(tCur, vUv - uJitter * uTexel).rgb, 1.0);
          return;
        }
        vec3 h = clamp(history(puv), lo, hi);
        float motion = length((puv - vUv) / uTexel);
        // trust this frame more when its sample sits right on the pixel
        vec2 off = (cell + uJitter - p) * uTexel * uOutSize;
        float near = exp(-dot(off, off) * 2.0);
        float a = mix(0.1, 0.22, clamp(motion / 12.0, 0.0, 1.0)) * (0.2 + 1.3 * near);
        gl_FragColor = vec4(unmap(mix(h, cur, a)), 1.0);
      }`);

    this.downMat = shader({ tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uKaris: { value: 0 } }, /* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uKaris; varying vec2 vUv;
      vec3 S(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
      float k(vec3 c){ return mix(1.0, 1.0 / (1.0 + dot(c, vec3(0.2126,0.7152,0.0722))), uKaris); }
      void main(){
        vec3 a=S(-2.,2.), b=S(0.,2.), c=S(2.,2.), d=S(-2.,0.), e=S(0.,0.), f=S(2.,0.), g=S(-2.,-2.), h=S(0.,-2.), i=S(2.,-2.),
             j=S(-1.,1.), l=S(1.,1.), m=S(-1.,-1.), n=S(1.,-1.);
        vec3 g0=(j+l+m+n)*0.25, g1=(a+b+d+e)*0.25, g2=(b+c+e+f)*0.25, g3=(d+e+g+h)*0.25, g4=(e+f+h+i)*0.25;
        float w0=0.5*k(g0), w1=0.125*k(g1), w2=0.125*k(g2), w3=0.125*k(g3), w4=0.125*k(g4);
        vec3 col = (g0*w0 + g1*w1 + g2*w2 + g3*w3 + g4*w4) / (w0+w1+w2+w3+w4);
        gl_FragColor = vec4(min(col, vec3(60.0)), 1.0);
      }`);
    this.upMat = shader({ tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() } }, /* glsl */ `
      uniform sampler2D tSrc, tBase; uniform vec2 uTexel; varying vec2 vUv;
      vec3 S(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
      void main(){
        vec3 u = S(0.,0.)*4. + (S(-1.,0.)+S(1.,0.)+S(0.,-1.)+S(0.,1.))*2. + S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.);
        gl_FragColor = vec4(texture2D(tBase, vUv).rgb + u / 16.0 * 0.82, 1.0);
      }`);

    this.final = shader({
      tImg: { value: null }, tBloom: { value: this.up[0].texture }, tExp: { value: null },
      uTime: { value: 0 }, uRes: { value: new THREE.Vector2() }, uExposure: { value: 1.12 }, uFade: { value: 0 }, uAnime: shared.uAnime,
    }, /* glsl */ `
      uniform sampler2D tImg, tBloom, tExp;
      uniform float uTime, uExposure, uFade, uAnime; uniform vec2 uRes; varying vec2 vUv;
      float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      vec3 aces(vec3 v){
        mat3 i = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
        mat3 o = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
        v = i * v;
        vec3 a = v * (v + 0.0245786) - 0.000090537;
        vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
        return clamp(o * (a / b), 0.0, 1.0);
      }
      vec3 S(vec2 o){ vec3 c = texture2D(tImg, vUv + o / uRes).rgb; return c / (1.0 + max(c.r, max(c.g, c.b))); }
      void main(){
        if (uAnime > 0.5) {
          // no film curve: paint goes to the screen as painted, with a soft glow around lights
          vec3 a = texture2D(tImg, vUv).rgb;
          a += texture2D(tBloom, vUv).rgb / 5.0 * 0.075;
          float m = max(a.r, max(a.g, a.b));
          if (m > 0.82) a *= (0.82 + 0.18 * (1.0 - exp(-(m - 0.82) * 2.0))) / m; // keeps neon coloured
          a += smoothstep(1.8, 7.0, m) * 0.3;
          float l = dot(a, vec3(0.2126, 0.7152, 0.0722));
          a = pow(clamp(mix(vec3(l), a, 1.1), 0.0, 1.0), vec3(1.0 / 2.2));
          gl_FragColor = vec4(a * uFade, 1.0);
          return;
        }
        // contrast-adaptive sharpening: crisp edges without bright halos
        vec3 e = S(vec2(0.0)), n = S(vec2(0.0, 1.0)), s = S(vec2(0.0, -1.0)), l = S(vec2(-1.0, 0.0)), r = S(vec2(1.0, 0.0));
        vec3 mn = min(e, min(min(n, s), min(l, r)));
        vec3 mx = max(e, max(max(n, s), max(l, r)));
        vec3 k = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-4), 0.0, 1.0)) * -0.18;
        vec3 col = clamp((e + (n + s + l + r) * k) / (1.0 + 4.0 * k), 0.0, 0.999);
        col /= 1.0 - max(col.r, max(col.g, col.b));

        // just the glow your eyes would see around neon
        col = mix(col, texture2D(tBloom, vUv).rgb / 5.0, 0.028);

        col *= uExposure * texture2D(tExp, vec2(0.5)).r;
        col = aces(col * 1.05);
        // grade: cool shadows, warm highlights, gentle contrast
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        // cobalt shadows: tint what is there rather than fog the blacks over
        float shade = 1.0 - smoothstep(0.0, 0.36, lum);
        col *= mix(vec3(1.0), vec3(0.74, 0.96, 1.55), shade);
        col += vec3(-0.006, 0.003, 0.012) * shade;
        col *= mix(vec3(1.0), vec3(1.04, 1.0, 0.95), smoothstep(0.4, 1.0, lum));
        col = mix(vec3(lum), col, 1.18);
        col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
        // one step of dither, invisible, so dark skies do not band
        vec2 seed = gl_FragCoord.xy + fract(uTime) * 61.0;
        col += (h12(seed) - h12(seed + 17.0)) / 255.0;
        gl_FragColor = vec4(col * uFade, 1.0);
      }`);

    // the camera's auto exposure: meter a small mip, adapt over a second or so
    this.expRT = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.meter = shader({ tSrc: { value: null }, tPrev: { value: null }, uRate: { value: 1 } }, /* glsl */ `
      uniform sampler2D tSrc, tPrev; uniform float uRate; varying vec2 vUv;
      void main(){
        float sum = 0.0, wsum = 0.0;
        for (int y = 0; y < 9; y++) for (int x = 0; x < 12; x++) {
          vec2 uv = (vec2(x, y) + 0.5) / vec2(12.0, 9.0);
          float l = dot(texture2D(tSrc, uv).rgb, vec3(0.2126, 0.7152, 0.0722));
          float w = max(1.0 - length((uv - vec2(0.5, 0.45)) * 1.35), 0.12);
          sum += log(l + 0.006) * w; wsum += w;
        }
        float avg = exp(sum / wsum);
        float target = clamp(pow(0.092 / avg, 0.62), 0.74, 2.5);
        float prev = texture2D(tPrev, vec2(0.5)).r;
        gl_FragColor = vec4(mix(prev, target, uRate), 0.0, 0.0, 1.0);
      }`);

    this.jitter = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);
    this.reset = true;
    this.volPick = [];
  }

  /** w × h is what the 3D is drawn at; outW × outH is what the screen shows. */
  setSize(w, h, outW = w, outH = h) {
    this.w = w;
    this.h = h;
    const hw = Math.max(4, w >> 1), hh = Math.max(4, h >> 1);
    this.sceneRT.setSize(w, h);
    this.aoRT.setSize(hw, hh);
    this.volRT.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2));
    this.compRT.setSize(w, h);
    this.hist.forEach((r) => r.setSize(outW, outH));
    let bw = hw, bh = hh;
    this.down.forEach((r, i) => {
      r.setSize(bw, bh);
      if (i < 5) this.up[i].setSize(bw, bh);
      bw = Math.max(2, bw >> 1);
      bh = Math.max(2, bh >> 1);
    });
    this.ao.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.comp.uniforms.uAoTexel.value.set(1 / hw, 1 / hh);
    this.comp.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.comp.uniforms.uLine.value = Math.max(1, h / 850); // ink as thick on a sharp screen as on a coarse one
    this.taa.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.taa.uniforms.uOutSize.value.set(outW, outH);
    this.final.uniforms.uRes.value.set(outW, outH);
    this.reset = true;
  }

  pickVolumeLights() {
    const cam = this.camera.position;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const scored = [];
    for (const L of this.lights.list) {
      if (L.fog <= 0) continue;
      const dx = L.pos.x - cam.x, dy = L.pos.y - cam.y, dz = L.pos.z - cam.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > 55) continue;
      const facing = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / (d + 0.01);
      if (facing < -0.3 && d > 8) continue;
      const lum = L.color.r * 0.35 + L.color.g * 0.5 + L.color.b * 0.35;
      scored.push({ L, s: (L.intensity * lum) / (d + 7), d });
    }
    scored.sort((a, b) => b.s - a.s);
    const P = this.vol.uniforms.uP.value;
    const Cc = this.vol.uniforms.uC.value;
    for (let i = 0; i < VOL; i++) {
      const e = scored[i];
      if (!e) {
        P[i].set(0, -100, 0, 1);
        Cc[i].set(0, 0, 0);
        continue;
      }
      const L = e.L;
      P[i].set(L.pos.x, L.pos.y, L.pos.z, Math.max(0.12, L.radius * L.radius * 2));
      // fade at the cut-off so lights never pop
      const fade = Math.min(1, (55 - e.d) / 12) * (i > VOL - 8 ? (VOL - i) / 8 : 1);
      const k = L.intensity * L.level * L.fog * fade;
      Cc[i].set(L.color.r * k, L.color.g * k, L.color.b * k);
    }
  }

  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }

  render(t, { fade = 1, beforeScene } = {}) {
    const { renderer, camera } = this;
    this.frame++;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (beforeScene) beforeScene();

    // jittered main pass
    const [jx, jy] = this.jitter[this.frame % 16];
    this.taa.uniforms.uJitter.value.set(jx, jy);
    camera.projectionMatrix.elements[8] += (jx * 2) / this.w;
    camera.projectionMatrix.elements[9] += (jy * 2) / this.h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.invVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    renderer.setRenderTarget(this.sceneRT);
    renderer.clear();
    renderer.render(this.scene, camera);

    this.ao.uniforms.uProj.value.copy(camera.projectionMatrix);
    this.pass(this.ao, this.aoRT);

    this.pickVolumeLights();
    this.vol.uniforms.uCam.value.copy(camera.position);
    this.pass(this.vol, this.volRT);
    this.pass(this.comp, this.compRT);

    // temporal resolve
    camera.updateProjectionMatrix();
    this.invVP.copy(this.vp).invert();
    const cur = this.hist[this.frame % 2];
    const prev = this.hist[(this.frame + 1) % 2];
    this.taa.uniforms.tHist.value = prev.texture;
    this.taa.uniforms.uPrevVP.value.copy(this.reset ? this.vp : this.prevVP);
    this.taa.uniforms.uReset.value = this.reset ? 1 : 0;
    this.pass(this.taa, cur);

    let src = cur;
    for (let i = 0; i < 6; i++) {
      this.downMat.uniforms.tSrc.value = src.texture;
      this.downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.downMat.uniforms.uKaris.value = i === 0 ? 1 : 0;
      this.pass(this.downMat, this.down[i]);
      src = this.down[i];
    }
    for (let i = 4; i >= 0; i--) {
      const s = i === 4 ? this.down[5] : this.up[i + 1];
      this.upMat.uniforms.tSrc.value = s.texture;
      this.upMat.uniforms.tBase.value = this.down[i].texture;
      this.upMat.uniforms.uTexel.value.set(1 / s.width, 1 / s.height);
      this.pass(this.upMat, this.up[i]);
    }

    const dt = clamp01(t - (this.lastT ?? t));
    this.lastT = t;
    const e0 = this.expRT[this.frame % 2], e1 = this.expRT[(this.frame + 1) % 2];
    this.meter.uniforms.tSrc.value = this.down[4].texture;
    this.meter.uniforms.tPrev.value = e1.texture;
    this.meter.uniforms.uRate.value = this.reset ? 1 : 1 - Math.exp(-dt * 1.6);
    this.pass(this.meter, e0);

    const f = this.final.uniforms;
    f.tExp.value = e0.texture;
    f.tImg.value = cur.texture;
    f.uTime.value = t;
    f.uFade.value = fade;
    this.pass(this.final, null);

    this.prevVP.copy(this.vp);
    this.reset = false;
  }
}

// GPU texture baker: each surface is described in GLSL and baked to
// albedo + roughness/height + normal maps at startup. Everything tiles.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vn(vec2 p, vec2 per){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  vec2 a = mod(i, per), b = mod(i + 1., per);
  return mix(mix(hash12(a), hash12(vec2(b.x,a.y)), f.x), mix(hash12(vec2(a.x,b.y)), hash12(b), f.x), f.y);
}
float fbm(vec2 uv, vec2 freq, int oct){
  float s = 0., a = .5, n = 0.;
  for (int i = 0; i < oct; i++) { s += a * vn(uv * freq, freq); n += a; freq *= 2.; a *= .55; }
  return s / n;
}
// returns (F1, F2, cell id)
vec3 worley(vec2 uv, float freq){
  vec2 p = uv * freq, i = floor(p), f = fract(p);
  float d1 = 9., d2 = 9., id = 0.;
  for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
    vec2 g = vec2(x,y); vec2 c = mod(i+g, freq);
    vec2 o = hash22(c);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = hash12(c + 7.7); } else if (d < d2) d2 = d;
  }
  return vec3(d1, d2, id);
}
`;

// Each surface sets: albedo (linear), rough, metal, height (0..1)
const SURFACES = {
  asphalt: `
    vec3 w = worley(uv, 150.);
    vec3 w2 = worley(uv + .37, 61.);
    float grain = fbm(uv, vec2(380.), 2);
    float big = fbm(uv, vec2(4.), 5);
    float stone = smoothstep(.62, .25, w.x);
    // rolled flat: chippings sit level with the binder, a few stand proud
    float proud = smoothstep(.5, .34, w.x) * (.35 + .65 * step(.7, w.z));
    albedo = vec3(.026,.025,.026) + stone * mix(vec3(.01), vec3(.085,.078,.07), w.z*w.z) + (grain-.5)*.022;
    albedo += smoothstep(.45,.2,w2.x) * step(.82, w2.z) * vec3(.07,.062,.05);
    albedo *= .72 + big * .6;
    vec2 warp = vec2(fbm(uv, vec2(9.), 4), fbm(uv+.5, vec2(9.), 4)) - .5;
    vec3 cr = worley(uv + warp*.16, 5.);
    float crack = (1. - smoothstep(.0, .022, cr.y - cr.x)) * smoothstep(.45,.68, fbm(uv+.21, vec2(3.),3));
    vec3 cr2 = worley(uv + warp*.09 + .13, 13.);
    crack = max(crack, (1. - smoothstep(.0,.016, cr2.y-cr2.x)) * smoothstep(.62,.75, fbm(uv+.71, vec2(5.),3)));
    // utility-trench patch with tar seam
    vec2 pq = abs(fract(uv + vec2(.17,.31)) - .5) - vec2(.17,.11);
    float pd = max(pq.x, pq.y) + (fbm(uv, vec2(40.),3)-.5)*.012;
    float patchM = smoothstep(.003, -.003, pd);
    albedo = mix(albedo, albedo*.62 + vec3(.004), patchM);
    float seam = 1. - smoothstep(.002,.007, abs(pd));
    albedo = mix(albedo, vec3(.008), max(seam, crack*.85));
    rough = .86 - stone*.12 - seam*.4;
    metal = 0.;
    height = proud * .17 + grain*.13 + big*.34 - crack*.62 - patchM*.05 + .36;
  `,
  paving: `
    vec2 g = uv * vec2(5., 10.);
    float row = floor(g.y);
    g.x += mod(row, 2.) * .5;
    vec2 id = mod(floor(g), vec2(5.,10.));
    vec2 f = fract(g);
    vec2 d = min(f, 1.-f) * vec2(1., .5);
    float edge = min(d.x, d.y) + (fbm(uv, vec2(60.),3)-.5)*.035;
    float grout = 1. - smoothstep(.012,.03, edge);
    float h = hash12(id);
    float n = fbm(uv, vec2(24.), 5);
    float speck = fbm(uv, vec2(300.), 2);
    albedo = mix(vec3(.12,.11,.10), vec3(.16,.115,.09), step(.78,h)) * (.7 + h*.45) * (.75 + n*.5) + (speck-.5)*.06;
    float stain = smoothstep(.55,.75, fbm(uv+.3, vec2(7.),5));
    albedo *= 1. - stain*.5;
    vec3 gum = worley(uv, 23.);
    float spot = smoothstep(.13,.09,gum.x) * step(.82,gum.z);
    albedo = mix(albedo, vec3(.018,.017,.016), spot);
    float moss = grout * smoothstep(.55,.75, fbm(uv+.8, vec2(11.),4));
    albedo = mix(albedo, vec3(.025,.022,.018), grout);
    albedo = mix(albedo, vec3(.022,.034,.012), moss);
    vec3 cr = worley(uv + vec2(n)*.07, 7.);
    float crack = (1.-smoothstep(0.,.018,cr.y-cr.x)) * step(.7,h);
    albedo *= 1. - crack*.7;
    rough = .78 - stain*.25 - spot*.2;
    metal = 0.;
    height = (1.-grout) * (.7 + h*.08) * smoothstep(.0,.09,edge) + n*.12 + speck*.06 - crack*.3;
  `,
  concrete: `
    float n = fbm(uv, vec2(5.), 6);
    float m = fbm(uv+.4, vec2(19.), 5);
    float fine = fbm(uv, vec2(220.), 2);
    albedo = vec3(.27,.26,.24) * (.6 + n*.7) + (fine-.5)*.07;
    float streak = smoothstep(.5,.85, fbm(uv, vec2(34.,3.), 5));
    albedo *= 1. - streak*.42;
    albedo = mix(albedo, vec3(.13,.09,.055), smoothstep(.62,.8,fbm(uv+.15, vec2(9.,2.),5))*.55);
    vec3 pore = worley(uv, 70.);
    float hole = smoothstep(.16,.08,pore.x) * step(.72,pore.z);
    albedo *= 1. - hole*.55;
    vec2 gl = fract(uv * vec2(2.,3.));
    float line = 1. - smoothstep(.002,.008, min(gl.x/2., gl.y/3.));
    albedo *= 1. - line*.45;
    vec2 tie = (fract(uv*vec2(4.,3.)) - .5) / vec2(4.,3.);
    float th = smoothstep(.012,.008,length(tie));
    albedo *= 1. - th*.4;
    vec3 cr = worley(uv + (vec2(m,n)-.5)*.2, 4.);
    float crack = (1.-smoothstep(0.,.008,cr.y-cr.x)) * smoothstep(.5,.65,fbm(uv+.9,vec2(3.),3));
    albedo *= 1. - crack*.75;
    rough = .86 - streak*.1;
    metal = 0.;
    height = .5 + n*.18 + m*.1 + fine*.07 - hole*.35 - line*.3 - th*.25 - crack*.4;
  `,
  tile: `
    vec2 g = uv * vec2(8., 18.);
    float row = floor(g.y);
    vec2 id = mod(floor(g), vec2(8.,18.));
    vec2 f = fract(g);
    vec2 d = min(f, 1.-f) * vec2(1., .46);
    float edge = min(d.x, d.y);
    float grout = 1. - smoothstep(.018,.04, edge);
    float h = hash12(id), h2 = hash12(id+31.);
    float n = fbm(uv, vec2(30.), 4);
    albedo = vec3(.62,.6,.57) * (.74 + h*.34) * (.9 + n*.2);
    albedo *= mix(vec3(1.), vec3(1.04,.97,.9), h2);
    float broken = step(.975, h2);
    albedo = mix(albedo, vec3(.2,.17,.14)*(.6+n), broken);
    albedo = mix(albedo, vec3(.2,.19,.17), grout);
    float streak = smoothstep(.52,.86, fbm(uv, vec2(26.,2.), 5));
    albedo *= mix(vec3(1.), vec3(.45,.4,.33), streak*.7);
    albedo *= 1. - smoothstep(.5,.75,fbm(uv+.5, vec2(4.),5))*.3;
    rough = mix(.24 + h*.14 + streak*.4, .9, max(grout, broken));
    metal = 0.;
    height = (1.-grout)*(.65 + (h-.5)*.08) * smoothstep(0.,.07,edge) + n*.05 - broken*.2 + .15;
  `,
  shutter: `
    float slat = fract(uv.y * 24.);
    float prof = sin(slat * 3.14159);
    float seam = 1. - smoothstep(.0,.09, min(slat, 1.-slat));
    float n = fbm(uv, vec2(8.), 6);
    float dent = fbm(uv+.2, vec2(5.,9.), 3);
    albedo = vec3(.42,.43,.43) * (.8 + n*.35);
    float streak = smoothstep(.5,.85, fbm(uv, vec2(48.,2.), 5));
    albedo *= 1. - streak*.4;
    float rustM = smoothstep(.62,.72, fbm(uv, vec2(11.), 6) + (1.-smoothstep(.0,.25,uv.y))*.2 + seam*.04);
    vec3 rustC = mix(vec3(.16,.055,.014), vec3(.07,.025,.01), fbm(uv,vec2(90.),3));
    albedo = mix(albedo, rustC, rustM);
    float scratch = smoothstep(.76,.82, fbm(uv + vec2(0., n*.1), vec2(6.,160.), 3));
    albedo = mix(albedo, vec3(.5), scratch*.35);
    albedo *= 1. - seam*.5;
    rough = mix(.38 + streak*.3, .85, rustM);
    metal = mix(.75, .1, rustM);
    height = prof*.6 + dent*.3 - seam*.2 + rustM*fbm(uv,vec2(140.),2)*.08;
  `,
  wood: `
    float plank = floor(uv.x * 7.);
    float f = fract(uv.x * 7.);
    float h = hash12(vec2(mod(plank,7.), 3.));
    vec2 q = vec2(uv.x, uv.y + h*7.);
    float warp = fbm(q, vec2(7.,3.), 4);
    float rings = fract((q.x*7. + warp*2.6) * 3.2 + fbm(q,vec2(14.,2.),3)*2.);
    float grain = smoothstep(.0,.45,rings) * smoothstep(1.,.55,rings);
    float fiber = fbm(uv, vec2(260.,7.), 3);
    albedo = mix(vec3(.30,.16,.065), vec3(.52,.33,.16), grain*.75 + fiber*.35) * (.75 + h*.45);
    vec3 kn = worley(uv*vec2(1.,.5), 6.);
    float knot = smoothstep(.11,.04,kn.x) * step(.75,kn.z);
    albedo = mix(albedo, vec3(.07,.03,.012), knot);
    float gap = 1. - smoothstep(.008,.025, min(f,1.-f));
    albedo *= 1. - gap*.82;
    albedo *= .82 + fbm(uv, vec2(5.),5)*.36;
    rough = .55 + (1.-grain)*.15;
    metal = 0.;
    height = .5 + grain*.12 + fiber*.16 - gap*.5 - knot*.05;
  `,
  paint: `
    float n = fbm(uv, vec2(7.), 6);
    float fine = fbm(uv, vec2(180.), 3);
    albedo = vec3(.68) * (.86 + n*.24) + (fine-.5)*.04;
    float streak = smoothstep(.55,.85, fbm(uv, vec2(40.,3.), 5));
    albedo *= mix(vec3(1.), vec3(.5,.43,.34), streak*.65);
    float r = smoothstep(.66,.71, fbm(uv+.6, vec2(13.), 6));
    float halo = smoothstep(.57,.71, fbm(uv+.6, vec2(13.), 6));
    albedo *= mix(vec3(1.), vec3(.75,.5,.3), halo*.6);
    albedo = mix(albedo, mix(vec3(.14,.05,.012), vec3(.045,.02,.01), fine), r);
    float sc = smoothstep(.77,.83, fbm(uv, vec2(120.,5.), 3));
    albedo = mix(albedo, vec3(.35), sc*.4);
    rough = mix(.42 + streak*.25, .82, r);
    metal = r*.3;
    height = .5 + fine*.08 + n*.05 - r*.15 + halo*.05;
  `,
  plaster: `
    float n = fbm(uv, vec2(6.), 6);
    float bump = fbm(uv, vec2(90.), 4);
    albedo = vec3(.55,.52,.46) * (.78 + n*.4);
    float streak = smoothstep(.48,.84, fbm(uv, vec2(28.,2.), 5));
    albedo *= mix(vec3(1.), vec3(.42,.37,.29), streak*.75);
    float peel = smoothstep(.66,.675, fbm(uv+.33, vec2(6.), 6));
    albedo = mix(albedo, vec3(.2,.19,.17)*(.7+bump*.6), peel);
    vec3 cr = worley(uv + (vec2(n, fbm(uv+.1,vec2(8.),4))-.5)*.25, 5.);
    float crack = (1.-smoothstep(0.,.007,cr.y-cr.x)) * smoothstep(.45,.6,fbm(uv+.9,vec2(3.),3));
    albedo *= 1. - crack*.7;
    rough = .9;
    metal = 0.;
    height = .5 + bump*.3 - peel*.25 - crack*.35;
  `,
  stone: `
    vec2 g = uv * vec2(3., 5.);
    float row = floor(g.y);
    g.x += hash12(vec2(mod(row,5.), 9.));
    vec2 id = mod(floor(g), vec2(3.,5.));
    vec2 f = fract(g);
    float edge = min(min(f.x,1.-f.x)/3., min(f.y,1.-f.y)/5.);
    float grout = 1. - smoothstep(.002,.006, edge);
    float h = hash12(id);
    vec3 w = worley(uv, 170.);
    vec3 w2 = worley(uv+.5, 80.);
    float n = fbm(uv + h, vec2(6.), 6);
    albedo = vec3(.2,.195,.19) * (.7+h*.4) * (.75 + n*.5);
    albedo = mix(albedo, vec3(.5,.47,.43), step(.8,w.z)*smoothstep(.6,.3,w.x)*.8);
    albedo = mix(albedo, vec3(.02), step(.78,w2.z)*smoothstep(.5,.2,w2.x)*.9);
    float vein = 1. - smoothstep(.0,.035, abs(fbm(uv + n*.4, vec2(4.),5) - .5));
    albedo += vein*.06;
    albedo = mix(albedo, vec3(.04,.037,.032), grout);
    rough = .32 + n*.22 + grout*.5;
    metal = 0.;
    height = (1.-grout)*.6*smoothstep(0.,.016,edge) + n*.14 + w.x*.05;
  `,
  roofTile: `
    vec2 g = uv * vec2(9., 6.);
    vec2 f = fract(g);
    vec2 id = mod(floor(g), vec2(9.,6.));
    float barrel = sqrt(max(0., 1. - pow((f.x-.5)*2.,2.)));
    float lap = smoothstep(.0,.12,f.y);
    float n = fbm(uv, vec2(30.),4);
    albedo = vec3(.065,.07,.078) * (.7 + hash12(id)*.5) * (.8 + n*.4);
    float moss = smoothstep(.62,.75,fbm(uv+.2,vec2(9.),5)) * (1.-barrel*.7);
    albedo = mix(albedo, vec3(.03,.045,.012), moss);
    rough = .35 + moss*.5;
    metal = .15;
    height = barrel*.7*lap + f.y*.15 + n*.04;
  `,
  fabric: `
    vec2 g = uv * 190.;
    float weave = (sin(g.x*3.14159*1.)*.5+.5) * (sin(g.y*3.14159)*.5+.5);
    float n = fbm(uv, vec2(7.),5);
    float slub = fbm(uv, vec2(180.,12.),2);
    albedo = vec3(.7) * (.82 + weave*.22 + (slub-.5)*.25) * (.85 + n*.3);
    rough = .92;
    metal = 0.;
    height = .4 + weave*.3 + slub*.2;
  `,
};

const NORMAL_STRENGTH = {
  asphalt: 2.1, paving: 4.2, concrete: 3.0, tile: 3.2, shutter: 7.0, wood: 2.0,
  paint: 1.5, plaster: 3.0, stone: 3.0, roofTile: 9.0, fabric: 1.6,
};

function makeRT(size, type, srgb) {
  const rt = new THREE.WebGLRenderTarget(size, size, {
    type,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  if (srgb) rt.texture.colorSpace = THREE.SRGBColorSpace;
  return rt;
}

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export function bakeTextures(renderer) {
  const quad = new FullScreenQuad();
  const out = {};
  const normalMat = new THREE.ShaderMaterial({
    uniforms: { tH: { value: null }, uTexel: { value: 0 }, uStrength: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tH; uniform float uTexel; uniform float uStrength; varying vec2 vUv;
      float H(vec2 o){ return textureLod(tH, vUv + o * uTexel, 0.).a; }
      void main(){
        float tl=H(vec2(-1,1)), t=H(vec2(0,1)), tr=H(vec2(1,1)), l=H(vec2(-1,0)), r=H(vec2(1,0)),
              bl=H(vec2(-1,-1)), b=H(vec2(0,-1)), br=H(vec2(1,-1));
        float dx = (tr + 2.*r + br - tl - 2.*l - bl);
        float dy = (tl + 2.*t + tr - bl - 2.*b - br);
        vec3 n = normalize(vec3(-dx * uStrength * .5, -dy * uStrength * .5, 1.));
        gl_FragColor = vec4(n * .5 + .5, 1.);
      }`,
  });

  for (const [name, body] of Object.entries(SURFACES)) {
    const size = name === 'asphalt' || name === 'paving' ? 2048 : 1024;
    const frag = `
      uniform int uPass; varying vec2 vUv;
      ${NOISE}
      void main(){
        vec2 uv = vUv;
        vec3 albedo = vec3(.5); float rough = .8; float metal = 0.; float height = .5;
        ${body}
        if (uPass == 0) gl_FragColor = vec4(clamp(albedo, 0., 1.), 1.);
        else gl_FragColor = vec4(1., clamp(rough,0.,1.), clamp(metal,0.,1.), clamp(height,0.,1.));
      }`;
    const mat = new THREE.ShaderMaterial({ uniforms: { uPass: { value: 0 } }, vertexShader: VERT, fragmentShader: frag });
    const albedo = makeRT(size, THREE.UnsignedByteType, true);
    const orm = makeRT(size, THREE.HalfFloatType, false);
    const normal = makeRT(size, THREE.UnsignedByteType, false);
    quad.material = mat;
    renderer.setRenderTarget(albedo);
    quad.render(renderer);
    mat.uniforms.uPass.value = 1;
    renderer.setRenderTarget(orm);
    quad.render(renderer);
    normalMat.uniforms.tH.value = orm.texture;
    normalMat.uniforms.uTexel.value = 1 / size;
    normalMat.uniforms.uStrength.value = NORMAL_STRENGTH[name];
    quad.material = normalMat;
    renderer.setRenderTarget(normal);
    quad.render(renderer);
    out[name] = { map: albedo.texture, orm: orm.texture, normalMap: normal.texture };
    mat.dispose();
  }

  // general purpose 4-channel tileable noise
  const noiseMat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: `varying vec2 vUv; ${NOISE}
      void main(){
        gl_FragColor = vec4(fbm(vUv, vec2(8.),6), fbm(vUv+.31, vec2(8.),6), fbm(vUv+.67, vec2(5.),6), fbm(vUv+.13, vec2(32.),4));
      }`,
  });
  const noise = makeRT(1024, THREE.UnsignedByteType, false);
  quad.material = noiseMat;
  renderer.setRenderTarget(noise);
  quad.render(renderer);
  out.noise = noise.texture;

  renderer.setRenderTarget(null);
  quad.dispose();
  return out;
}

/** Texture set -> material params. `scale` is metres per texture repeat. */
export function surface(T, name, scale, extra = {}) {
  const s = T[name];
  return {
    map: s.map,
    roughnessMap: s.orm,
    metalnessMap: s.orm,
    normalMap: s.normalMap,
    roughness: 1,
    metalness: 1,
    worldUV: scale,
    ...extra,
  };
}

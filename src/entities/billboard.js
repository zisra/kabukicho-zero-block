// The giant 3D cat on the curved LED wall past the tracks. It is the same cat
// model, living in its own little box and rendered to the screen.
import * as THREE from 'three';
import { Cat } from './cats.js';
import { Frame } from '../core/build.js';
import { shared } from '../core/materials.js';
import { wallSign } from '../world/signs.js';

export function buildCatVision(W) {
  const scene = new THREE.Scene();
  const O = new THREE.Vector3(0, 0, 600);
  const rt = new THREE.WebGLRenderTarget(960, 600, { type: THREE.HalfFloatType, samples: 4 });
  const cam = new THREE.PerspectiveCamera(19.5, 1.6, 0.05, 10);
  const stub = { scene, cats: [], events: [] };
  const cat = new Cat(stub, { coat: 'calico', pos: O.clone().add(new THREE.Vector3(0.02, -0.2, 0)), heading: 0.28, behaviour: 'loaf', seed: 6.4 });

  cat.lodBias = 4;
  const std = (color, rough = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rough });
  const room = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(O.x + x, O.y + y, O.z + z);
    scene.add(m);
  };
  room(1.4, 0.9, 0.05, 0, 0.02, -0.52, std(0x1a3550));
  room(0.05, 0.9, 0.9, -0.56, 0.02, -0.1, std(0x2c5878));
  room(0.05, 0.9, 0.9, 0.56, 0.02, -0.1, std(0x2c5878));
  room(1.12, 0.07, 0.62, 0, -0.238, -0.05, std(0x8a2438, 0.45));
  room(1.12, 0.025, 0.03, 0, -0.198, 0.27, std(0xd8a848, 0.3));
  for (let i = -3; i <= 3; i++) room(0.025, 0.9, 0.025, i * 0.17, 0.02, -0.48, std(0x35688c));
  const key = new THREE.DirectionalLight(0xfff0e0, 3.4);
  key.position.set(O.x + 0.6, O.y + 1.0, O.z + 1.0);
  key.target.position.copy(O);
  const rim = new THREE.DirectionalLight(0xff58b0, 3.0);
  rim.position.set(O.x - 1.0, O.y + 0.3, O.z - 0.2);
  rim.target.position.copy(O);
  scene.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0x9fd0ff, 0x402030, 1.4));

  // the screen itself
  const SW = 12.5, SH = 7.8;
  const geo = new THREE.PlaneGeometry(SW, SH, 48, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (SW / 2);
    p.setZ(i, -Math.pow(Math.abs(u), 3) * 1.5);
  }
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: rt.texture }, uTime: shared.uTime, uAnime: shared.uAnime },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform sampler2D tMap; uniform float uTime, uAnime; varying vec2 vUv; varying vec3 vW;
      void main(){
        vec3 c = texture2D(tMap, vUv).rgb * 1.35 + vec3(0.004, 0.006, 0.01);
        vec2 grid = vUv * vec2(300.0, 188.0);
        vec2 f = fract(grid) - 0.5;
        float amt = clamp(1.0 - max(fwidth(grid.x), fwidth(grid.y)) * 1.8, 0.0, 1.0) * (1.0 - uAnime);
        c *= mix(1.0, smoothstep(0.55, 0.22, length(f)) * 1.75, amt);
        c *= 0.97 + 0.03 * sin(vUv.y * 40.0 - uTime * 6.0);
        float d = length(vW - cameraPosition);
        c = mix(c, vec3(0.05, 0.03, 0.05), 1.0 - exp(-max(d - 40.0, 0.0) * 0.0035));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const X = 2.4, Y = 17.6, Z = -91.5;
  const screen = new THREE.Mesh(geo, mat);
  screen.position.set(X, Y, Z);
  screen.rotation.y = -0.04;
  W.scene.add(screen);
  const F = Frame.at(W.batch, X, 0, Z - 2.0, -0.04);
  F.box(W.M.concreteDark, SW + 0.8, Y + SH / 2 + 0.6, 3, 0, (Y + SH / 2 + 0.6) / 2, -1.5);
  F.box(W.M.paintDark, SW + 0.6, 0.35, 2.4, 0, Y + SH / 2 + 0.2, 0.9);
  F.box(W.M.paintDark, SW + 0.6, 0.35, 2.4, 0, Y - SH / 2 - 0.2, 0.9);
  F.box(W.M.glowPink, SW + 0.5, 0.09, 0.1, 0, Y + SH / 2 + 0.42, 2.08);
  F.box(W.M.glowCyan, SW + 0.5, 0.09, 0.1, 0, Y - SH / 2 - 0.42, 2.08);
  for (const s of [-1, 1]) F.box(W.M.paintDark, 0.3, SH + 0.7, 0.8, s * (SW / 2 + 0.2), Y, 0.2);
  wallSign(W, F, { x: 0, y: Y - SH / 2 - 1.3, z: 0.1, w: 7.5, h: 1.1, text: '零番街ねこビジョン', style: { bg: '#10101c', fg: '#ffffff', accent: '#ff4fa8' }, intensity: 1.5, light: false });

  let frame = 0;
  const look = new THREE.Vector3(), toScreen = new THREE.Vector3();
  const clearColor = new THREE.Color();
  W.points.catVision = new THREE.Vector3(X, Y, Z);
  return {
    render(renderer, t, dt, camera) {
      // only bother when the screen could be seen
      camera.getWorldDirection(look);
      toScreen.copy(W.points.catVision).sub(camera.position).normalize();
      if (look.dot(toScreen) < 0.4) return;
      frame++;
      const swing = Math.sin(t * 0.21) * 0.3;
      cam.position.set(O.x + swing, O.y + 0.12 + Math.sin(t * 0.33) * 0.05, O.z + 1.26);
      cam.lookAt(O.x, O.y + 0.0, O.z);
      cat.update(t, dt, cam);
      if (frame % 2) return;
      const prev = renderer.getRenderTarget();
      renderer.getClearColor(clearColor);
      const a = renderer.getClearAlpha();
      renderer.setClearColor(0x0a1420, 1);
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(prev);
      renderer.setClearColor(clearColor, a);
    },
  };
}

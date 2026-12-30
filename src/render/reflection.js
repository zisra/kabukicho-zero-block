// Planar reflection of the street for the wet ground, with two progressively
// blurred copies (stretched vertically, the way rough wet asphalt smears light).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class GroundReflection {
  constructor(uniforms) {
    const opts = { type: THREE.HalfFloatType };
    this.rt = new THREE.WebGLRenderTarget(8, 8, { ...opts, samples: 0 });
    this.midA = new THREE.WebGLRenderTarget(8, 8, { ...opts, depthBuffer: false });
    this.mid = new THREE.WebGLRenderTarget(8, 8, { ...opts, depthBuffer: false });
    this.wideA = new THREE.WebGLRenderTarget(8, 8, { ...opts, depthBuffer: false });
    this.wide = new THREE.WebGLRenderTarget(8, 8, { ...opts, depthBuffer: false });
    this.camera = new THREE.PerspectiveCamera();
    this.camera.layers.set(0);
    this.uniforms = uniforms;
    uniforms.tRefl.value = this.rt.texture;
    uniforms.tReflMid.value = this.mid.texture;
    uniforms.tReflWide.value = this.wide.texture;
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uStep: { value: new THREE.Vector2() } },
      vertexShader: VERT,
      fragmentShader: `uniform sampler2D tSrc; uniform vec2 uStep; varying vec2 vUv;
        vec3 S(vec2 uv){ vec3 c = texture2D(tSrc, uv).rgb; return any(isnan(c)) ? vec3(0.0) : min(c, vec3(200.0)); }
        void main(){
          vec3 c = S(vUv) * 0.227;
          float w[4] = float[](0.1945, 0.1216, 0.054, 0.0162);
          for (int i = 0; i < 4; i++) {
            vec2 o = uStep * float(i + 1);
            c += (S(vUv + o) + S(vUv - o)) * w[i];
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.blur);
  }

  setSize(w, h) {
    const hw = Math.max(8, Math.round(w * 0.55)), hh = Math.max(8, Math.round(h * 0.55));
    this.rt.setSize(hw, hh);
    this.midA.setSize(hw >> 1, hh >> 1);
    this.mid.setSize(hw >> 1, hh >> 1);
    this.wideA.setSize(hw >> 2, hh >> 2);
    this.wide.setSize(hw >> 2, hh >> 2);
  }

  pass(renderer, src, dst, x, y) {
    this.blur.uniforms.tSrc.value = src.texture;
    this.blur.uniforms.uStep.value.set(x, y);
    renderer.setRenderTarget(dst);
    this.quad.render(renderer);
  }

  render(renderer, scene, camera) {
    const v = this.camera;
    const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(camPos);
    v.position.set(camPos.x, -camPos.y, camPos.z);
    v.up.set(0, 1, 0).applyMatrix4(rot);
    v.up.y *= -1;
    v.lookAt(look.x, -look.y, look.z);
    v.far = camera.far;
    v.updateMatrixWorld();
    v.projectionMatrix.copy(camera.projectionMatrix);

    const tm = this.uniforms.uReflMat.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(v.projectionMatrix);
    tm.multiply(v.matrixWorldInverse);

    // oblique near plane so nothing below the road leaks in
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(v.matrixWorldInverse);
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = v.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x;
    p[6] = clip.y;
    p[10] = clip.z + 1 - 0.003;
    p[14] = clip.w;

    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, v);

    const w = this.rt.width, h = this.rt.height;
    this.pass(renderer, this.rt, this.midA, 1.1 / w, 0);
    this.pass(renderer, this.midA, this.mid, 0, 3.2 / h);
    this.pass(renderer, this.mid, this.wideA, 3.2 / w, 0);
    this.pass(renderer, this.wideA, this.wide, 0, 11 / h);
  }
}

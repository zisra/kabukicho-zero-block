// Shadows. The street never moves, so the strongest lights near the ground each
// get a small cube of depth maps rendered once while the scene loads. A second
// top-down map grounds everything that stands on the road, and the things that do
// move (cats, people) carry soft shadows with them.
import * as THREE from 'three';
import { SHADOW_TILE, SHADOW_ROW, SHADOW_SLOTS, SHADOW_SPREAD, MAX_BLOBS } from '../core/lights.js';
import { clamp } from '../core/utils.js';

// forward and up for each cube face, matching lightShadow() in the light shader
const FACES = [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0], [0, 0, -1, 0, 1, 0]];

function depthTarget(w, h) {
  const depth = new THREE.DepthTexture(w, h, THREE.UnsignedShortType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.magFilter = depth.minFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(w, h, { depthTexture: depth, format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false });
}

/** The lights whose shadows you would actually notice, spread out along the street. */
function chooseLights(list) {
  const scored = list
    .filter((L) => L.pos.y > 0.2 && L.pos.y < 8.5 && Math.abs(L.pos.x) < 9.5 && L.pos.z < 16 && L.pos.z > -84 && L.range >= 2)
    .map((L) => {
      const lum = L.color.r * 0.35 + L.color.g * 0.5 + L.color.b * 0.3;
      return { L, s: (L.intensity * lum * Math.min(L.range, 7)) / (1 + Math.max(0, L.pos.y - 3) * 0.3) };
    })
    .sort((a, b) => b.s - a.s);
  const out = [];
  for (const spacing of [1.5, 0.7]) {
    for (const { L } of scored) {
      if (out.length >= SHADOW_SLOTS) break;
      if (out.includes(L) || out.some((o) => o.pos.distanceTo(L.pos) < spacing)) continue;
      out.push(L);
    }
  }
  return out;
}

/** Light sources, glass and anything that moves must not block the bake. */
function casts(m) {
  if (Array.isArray(m)) return true;
  if (!m || m.transparent || m.isShaderMaterial || m.userData.noShadow) return false;
  if (m.emissive && m.emissiveIntensity > 0.45 && m.emissive.r + m.emissive.g + m.emissive.b > 0.3) return false;
  return true;
}

export function bakeShadows(renderer, scene, lights, W) {
  const hidden = [];
  const hide = (o) => {
    if (o && o.visible) {
      o.visible = false;
      hidden.push(o);
    }
  };
  scene.traverse((o) => {
    if (o.isPoints || o.isLine || o.isSprite || (o.isMesh && !casts(o.material))) hide(o);
  });
  W.cats.forEach((c) => hide(c.group));
  (W.people || []).forEach((p) => hide(p.g));
  (W.movers || []).forEach(hide);
  const background = scene.background;
  scene.background = null;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });

  // ---- cube maps for the chosen lights ------------------------------------
  const size = SHADOW_TILE * SHADOW_ROW;
  const atlas = depthTarget(size, size);
  atlas.scissorTest = true;
  const cam = new THREE.PerspectiveCamera((2 * Math.atan(SHADOW_SPREAD) * 180) / Math.PI, 1, 0.1, 5);
  cam.layers.set(0);
  const picked = chooseLights(lights.list);
  picked.forEach((L, slot) => {
    L.shadow = slot;
    L.near = clamp(L.radius * 1.25, 0.12, 0.32);
    L.soft = clamp(1.0 + L.radius * 5 + L.axis.length() * 1.6, 1.1, 3.4);
    cam.near = L.near;
    cam.far = L.range;
    cam.updateProjectionMatrix();
    FACES.forEach(([fx, fy, fz, ux, uy, uz], f) => {
      cam.position.copy(L.pos);
      cam.up.set(ux, uy, uz);
      cam.lookAt(L.pos.x + fx, L.pos.y + fy, L.pos.z + fz);
      cam.updateMatrixWorld();
      const tile = slot * 6 + f;
      const x = (tile % SHADOW_ROW) * SHADOW_TILE, y = Math.floor(tile / SHADOW_ROW) * SHADOW_TILE;
      atlas.viewport.set(x, y, SHADOW_TILE, SHADOW_TILE);
      atlas.scissor.set(x, y, SHADOW_TILE, SHADOW_TILE);
      renderer.setRenderTarget(atlas);
      renderer.render(scene, cam);
    });
  });

  // ---- what stands over each patch of ground --------------------------------
  const box = { minX: -8, maxZ: 14, w: 16, d: 92, top: 4.6, depth: 4.8 };
  const sky = depthTarget(640, 3680);
  const down = new THREE.OrthographicCamera(-box.w / 2, box.w / 2, box.d / 2, -box.d / 2, 0, box.depth);
  down.layers.set(0);
  down.position.set(box.minX + box.w / 2, box.top, box.maxZ - box.d / 2);
  down.up.set(0, 0, -1);
  down.lookAt(down.position.x, 0, down.position.z);
  down.updateMatrixWorld();
  renderer.setRenderTarget(sky);
  renderer.render(scene, down);
  renderer.setRenderTarget(null);

  scene.overrideMaterial.dispose();
  scene.overrideMaterial = null;
  scene.background = background;
  hidden.forEach((o) => (o.visible = true));

  const u = lights.uniforms;
  u.uShadowTex.value = atlas.depthTexture;
  u.uSkyTex.value = sky.depthTexture;
  u.uSkyBox.value.set(box.minX, box.maxZ, box.w, box.d);
  u.uSkyY.value.set(box.top, box.depth);
  lights.build();
  console.log(`[build] shadows for ${picked.length} lights`);
  movingShadows(W, u);
}

/** Soft contact shadows that follow the nearest cats and people. */
function movingShadows(W, u) {
  const blobs = [];
  W.animators.push((t, dt, camera) => {
    blobs.length = 0;
    for (const c of W.cats) {
      const p = c.group.position;
      if (p.y < 0.15) blobs.push({ p, r: 0.24 * c.group.scale.x, k: 0.72 });
    }
    for (const person of W.people || []) {
      if (person.g.visible && Math.abs(person.g.position.y) < 0.3) blobs.push({ p: person.g.position, r: 0.36, k: 0.7 });
    }
    for (const b of blobs) b.d = (b.p.x - camera.position.x) ** 2 + (b.p.z - camera.position.z) ** 2;
    blobs.sort((a, b) => a.d - b.d);
    for (let i = 0; i < MAX_BLOBS; i++) {
      const b = blobs[i];
      if (b) u.uBlobs.value[i].set(b.p.x, b.p.z, b.r, b.k);
      else u.uBlobs.value[i].set(0, 0, 0, 0);
    }
  });
}

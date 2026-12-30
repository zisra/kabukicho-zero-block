// 歌舞伎町零番街 — entry point: builds the district, then walks you through it.
import * as THREE from 'three';
import { Batcher } from './core/build.js';
import { LightSystem } from './core/lights.js';
import { bindLights, shared } from './core/materials.js';
import { bakeTextures } from './core/textures.js';
import { createPalette } from './world/palette.js';
import { Windows } from './world/windows.js';
import { createGround } from './world/ground.js';
import { buildStreet } from './world/street.js';
import { buildRailway } from './world/train.js';
import { buildUnderpass } from './world/underpass.js';
import { buildSkyline } from './world/skyline.js';
import { buildUpperCity } from './world/upper.js';
import { buildSkyLife } from './world/skylife.js';
import { buildRain } from './world/rain.js';
import { buildStreetLife } from './world/streetlife.js';
import { buildEateries } from './world/eateries.js';
import { buildCatVision } from './entities/billboard.js';
import { populateCats } from './entities/cats.js';
import { GroundReflection } from './render/reflection.js';
import { bakeShadows } from './render/shadows.js';
import { Pipeline } from './render/pipeline.js';
import { Walker, TOUR_LENGTH } from './camera/walker.js';
import { AudioEngine } from './audio/audio.js';
import { clamp, rng } from './core/utils.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const errors = [];
addEventListener('error', (e) => errors.push(String(e.message)));

const nextPaint = () => new Promise((r) => {
  let done = false;
  const go = () => {
    if (!done) {
      done = true;
      r();
    }
  };
  requestAnimationFrame(() => setTimeout(go, 0));
  setTimeout(go, 120);
});

async function step(label, p, fn) {
  $('status').textContent = label;
  $('bar').style.transform = `scaleX(${p})`;
  await nextPaint();
  const t0 = performance.now();
  const out = fn();
  console.log(`[build] ${label} ${Math.round(performance.now() - t0)}ms`);
  return out;
}

async function main() {
  const canvas = $('view');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (e) {
    $('status').textContent = 'This scene needs WebGL 2, which this browser could not start.';
    throw e;
  }
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060c);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.06, 1500);
  camera.layers.enable(1);

  const lights = new LightSystem();
  bindLights(lights);

  const T = await step('舗装と壁を焼き付けています · surfaces', 0.08, () => bakeTextures(renderer));
  shared.uNoise.value = T.noise;

  const W = {
    scene,
    T,
    M: createPalette(T),
    batch: new Batcher(),
    lights,
    windows: new Windows(),
    animators: [],
    emitters: [],
    steam: [],
    drips: [],
    events: [],
    cats: [],
    points: {},
  };

  const ground = await step('路面 · wet pavement', 0.18, () => createGround(W));
  await step('店と看板 · shops and signs', 0.28, () => buildStreet(W));
  await step('高架線 · the railway', 0.48, () => {
    buildRailway(W);
    buildUnderpass(W);
  });
  await step('摩天楼 · towers', 0.56, () => buildSkyline(W));
  await step('空中都市 · the city above', 0.6, () => buildSkyLife(W, buildUpperCity(W)));
  const catVision = await step('猫ビジョン · big screen', 0.64, () => buildCatVision(W));
  await step('野良猫 · stray cats', 0.7, () => populateCats(W));
  await step('街の灯 · lanterns and lamps', 0.76, () => {
    const dice = rng.save();
    buildStreetLife(W);
    buildEateries(W);
    rng.restore(dice); // whatever is built next draws exactly what it did before
  });
  await step('雨と湯気 · rain and steam', 0.8, () => buildRain(W));
  await step('組み立て · assembling', 0.86, () => {
    W.batch.build(scene);
    W.windows.build(scene);
    lights.build();
    console.log(`[build] ${lights.list.length} lights, ${W.emitters.length} sound sources`);
  });

  await step('影 · shadows', 0.89, () => bakeShadows(renderer, scene, lights, W));

  const walker = new Walker(camera, canvas, W);
  const audio = new AudioEngine(W);
  walker.onStep = (foot, speed) => audio.step(foot, speed, Math.random() < 0.3);

  // reflections of the finished street light up glass, metal and water
  await step('反射 · reflections', 0.92, () => {
    const cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cubeCam = new THREE.CubeCamera(0.2, 1500, cube);
    cubeCam.position.set(0, 3.4, -23);
    scene.add(cubeCam);
    cubeCam.update(renderer, scene);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromCubemap(cube.texture).texture;
    pmrem.dispose();
    W.windows.uniforms.uEnv.value = cube.texture;
    W.windows.uniforms.uHasEnv.value = 1;
    scene.remove(cubeCam);
  });

  const reflection = new GroundReflection(ground.uniforms);
  const pipeline = new Pipeline(renderer, scene, camera, lights);

  // ---- resolution ------------------------------------------------------------
  // The screen is always filled at its own resolution. The 3D inside may be drawn
  // a little smaller, and the extra detail is gathered back over several frames.
  const quality = { scale: 1, maxPixels: 1920 * 1080 * 0.9, maxScreen: 2560 * 1600, auto: !params.has('hq') };
  if (params.has('hq')) quality.maxPixels = quality.maxScreen;
  function resize() {
    const cw = Math.max(320, innerWidth), ch = Math.max(240, innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = cw * dpr, h = ch * dpr;
    const fit = (max) => Math.min(1, Math.sqrt(max / (w * h)));
    const screen = fit(quality.maxScreen);
    const draw = Math.min(screen, fit(quality.maxPixels) * quality.scale);
    const outW = Math.round(w * screen), outH = Math.round(h * screen);
    const drawW = Math.round(w * draw), drawH = Math.round(h * draw);
    renderer.setSize(outW, outH, false);
    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
    pipeline.setSize(drawW, drawH, outW, outH);
    reflection.setSize(drawW, drawH);
  }
  resize();
  addEventListener('resize', resize);

  // ---- frame loop ------------------------------------------------------------
  let t = 0;
  let fade = 0;
  let entered = false;
  let paused = false;
  let last = performance.now();
  const stats = { frames: 0, acc: 0, fps: 0, since: 0 };

  function tick(dt) {
    t += dt;
    shared.uTime.value = t;
    walker.update(t, dt);
    for (const a of W.animators) a(t, dt, camera);
    camera.updateMatrixWorld();
    for (const c of W.cats) c.update(t, dt, camera);
    lights.update(t);
    audio.update(t, dt, camera);
    while (W.events.length) audio.handle(W.events.shift());
    fade = Math.min(1, fade + dt * 0.7);
    pipeline.render(t, {
      focus: walker.focus,
      fade,
      beforeScene: () => {
        catVision.render(renderer, t, dt, camera);
        mirror();
      },
    });
  }

  /** The puddle reflection is soft, so cats can be much simpler in it. */
  function mirror() {
    for (const c of W.cats) c.model.setLod(Math.max(c.lodDistance + 4, 7));
    reflection.render(renderer, scene, camera);
    for (const c of W.cats) c.model.setLod(c.lodDistance);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000;
    last = now;
    if (paused) return;
    const dt = clamp(raw, 0.001, 0.05);
    tick(dt);
    stats.frames++;
    stats.acc += Math.min(raw, 0.25);
    if (stats.acc > 1) {
      stats.fps = stats.frames / stats.acc;
      stats.frames = 0;
      stats.acc = 0;
      // trade a little resolution for smoothness on slower machines
      if (quality.auto && ++stats.since >= 3 && document.visibilityState === 'visible') {
        if (stats.fps < 38 && quality.scale > 0.7) {
          quality.scale *= 0.86;
          resize();
          stats.since = 0;
        } else if (stats.fps > 57 && quality.scale < 0.999) {
          quality.scale = Math.min(1, quality.scale * 1.08);
          resize();
          stats.since = 0;
        }
      }
      if (hud.classList.contains('on')) $('fps').textContent = `${Math.round(stats.fps)} fps`;
    }
    if (hud.classList.contains('on')) updateHud();
  }

  // ---- interface -------------------------------------------------------------
  const hud = $('hud');
  const ui = $('ui');
  let hintTimer;
  function showHint(ms = 7000) {
    const el = $('hint');
    el.classList.add('on');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => el.classList.remove('on'), ms);
  }
  function updateHud() {
    const s = Math.floor(t);
    $('tc').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(Math.floor((t % 1) * 30)).padStart(2, '0')}`;
    $('lens').textContent = `${Math.round(24 + Math.min(1, walker.zoom + walker.tourZoom) * 28)}mm  f/1.8  ISO 3200`;
  }
  function enter() {
    if (entered) return;
    entered = true;
    audio.start();
    $('cover').classList.add('gone');
    fade = 0;
    walker.jump(0);
    pipeline.reset = true;
    showHint();
  }
  const setMuted = (m) => {
    audio.setMuted(m);
    $('mute').textContent = m ? 'Sound off' : 'Sound on';
    $('mute').setAttribute('aria-pressed', String(m));
  };
  $('enter').addEventListener('click', enter);
  $('mute').addEventListener('click', () => setMuted(!audio.muted));
  $('mode').addEventListener('click', () => walker.setMode(walker.mode === 'tour' ? 'free' : 'tour'));
  walker.onMode = (m) => {
    $('mode').textContent = m === 'tour' ? 'Walk yourself' : 'Guided walk';
    showHint(4000);
  };
  // V redraws the whole city as anime, and back. Every shader reads the one switch.
  const setAnime = (on) => {
    shared.uAnime.value = on ? 1 : 0;
    pipeline.reset = true; // don't blend the last frame of one style into the other
    showHint(2500);
  };
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!entered && (e.code === 'Enter' || e.code === 'Space')) enter();
    else if (e.code === 'KeyT') walker.setMode(walker.mode === 'tour' ? 'free' : 'tour');
    else if (e.code === 'KeyM') setMuted(!audio.muted);
    else if (e.code === 'KeyH') ui.classList.toggle('hidden');
    else if (e.code === 'KeyC') hud.classList.toggle('on');
    else if (e.code === 'KeyV' && !e.repeat) setAnime(!shared.uAnime.value);
  });
  addEventListener('pointermove', () => {
    ui.classList.add('awake');
    clearTimeout(ui.sleep);
    ui.sleep = setTimeout(() => ui.classList.remove('awake'), 2500);
  });
  document.addEventListener('visibilitychange', () => {
    if (!audio.ready) return;
    if (document.hidden) audio.ctx.suspend();
    else audio.ctx.resume();
    last = performance.now();
  });

  await step('まもなく · warming up', 0.98, () => {
    walker.jump(0);
    tick(1 / 30);
    tick(1 / 30);
  });
  $('bar').style.transform = 'scaleX(1)';
  $('cover').classList.add('ready');
  $('enter').disabled = false;
  $('status').textContent = '';

  // handles for inspection from the console
  window.__zero = {
    W,
    walker,
    camera,
    renderer,
    pipeline,
    reflection,
    audio,
    quality,
    stats,
    errors,
    TOUR_LENGTH,
    enter,
    resize,
    anime: setAnime,
    /** Show an exact moment of the guided walk, holding still there. */
    shot(time, frames = 24, hold = true) {
      if (!entered) {
        entered = true;
        $('cover').classList.add('gone');
      }
      paused = hold;
      walker.jump(time);
      fade = 1;
      pipeline.reset = true;
      for (let i = 0; i < frames; i++) {
        walker.tourTime = time;
        tick(1 / 30);
      }
      return { x: walker.pos.x, z: walker.pos.z, focus: walker.focus, calls: renderer.info.render.calls };
    },
    /** Free camera for close inspection. */
    view(pos, target, fov = 50, frames = 16) {
      paused = true;
      fade = 1;
      pipeline.reset = true;
      const d = new THREE.Vector3().fromArray(target).sub(new THREE.Vector3().fromArray(pos));
      for (let i = 0; i < frames; i++) {
        t += 1 / 30;
        shared.uTime.value = t;
        for (const a of W.animators) a(t, 1 / 30, camera);
        camera.position.fromArray(pos);
        camera.lookAt(...target);
        camera.fov = fov;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        for (const c of W.cats) c.update(t, 1 / 30, camera);
        lights.update(t);
        pipeline.render(t, {
          focus: d.length(),
          fade: 1,
          beforeScene: () => {
            catVision.render(renderer, t, 1 / 30, camera);
            mirror();
          },
        });
      }
    },
    play() {
      paused = false;
      last = performance.now();
    },
    /** Advance the world by hand. */
    step(dt = 1 / 30, n = 1) {
      for (let i = 0; i < n; i++) tick(dt);
    },
    pause() {
      paused = true;
    },
    /** Milliseconds per frame, GPU-synchronised. */
    bench(frames = 40) {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      const t0 = performance.now();
      for (let i = 0; i < frames; i++) tick(1 / 60);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { msPerFrame: (performance.now() - t0) / frames, size: renderer.getSize(new THREE.Vector2()).toArray(), calls: renderer.info.render.calls };
    },
  };

  requestAnimationFrame(loop);
}

main().catch((e) => {
  console.error(e);
  const s = document.getElementById('status');
  if (s) s.textContent = `Something went wrong while building the street: ${e.message}`;
});

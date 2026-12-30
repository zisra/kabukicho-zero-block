// Every sound is synthesised here: rain, wet footsteps, cats, neon ballasts,
// kitchens, pachinko, club bass through a wall, koto from the sushi counter,
// the train overhead and the far-off city. Positional sources use HRTF panning
// into a shared "narrow street" reverb.
import * as THREE from 'three';
import { clamp, mulberry32 } from '../core/utils.js';

const R = mulberry32(99);
const rnd = (a = 0, b = 1) => a + (b - a) * R();

export class AudioEngine {
  constructor(W) {
    this.W = W;
    this.ready = false;
    this.muted = false;
    this.timers = { drip: 0.4, chime: 6, siren: 28, car: 4, koto: 2, crossing: 17, clack: 0 };
    this.buzzVoices = [];
    this.fwd = new THREE.Vector3();
    this.up = new THREE.Vector3();
  }

  start() {
    if (this.ready) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    ctx.resume();
    this.sr = ctx.sampleRate;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.008;
    comp.release.value = 0.28;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2.5);
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.analyser = ctx.createAnalyser();
    comp.connect(this.analyser);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.1);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.reverb.connect(wet);
    wet.connect(this.master);

    this.white = this.noise('white', 3);
    this.pink = this.noise('pink', 5);
    this.brown = this.noise('brown', 6);

    this.beds();
    this.emitters();
    this.trainVoice();
    this.purrVoice();
    this.ready = true;
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ready) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.15);
  }

  // ---- buffer synthesis ------------------------------------------------------
  buffer(seconds, channels, fill) {
    const b = this.ctx.createBuffer(channels, Math.floor(seconds * this.sr), this.sr);
    const data = Array.from({ length: channels }, (_, i) => b.getChannelData(i));
    fill(data, b.length);
    return b;
  }

  noise(kind, seconds) {
    return this.buffer(seconds, 2, (chs, n) => {
      for (const d of chs) {
        let b0 = 0, b1 = 0, b2 = 0, last = 0;
        for (let i = 0; i < n; i++) {
          const w = R() * 2 - 1;
          if (kind === 'white') d[i] = w * 0.5;
          else if (kind === 'pink') {
            b0 = 0.99765 * b0 + w * 0.099046;
            b1 = 0.963 * b1 + w * 0.2965164;
            b2 = 0.57 * b2 + w * 1.0526913;
            d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
          } else {
            last = (last + 0.02 * w) / 1.02;
            d[i] = last * 3.2;
          }
        }
        // crossfade the seam
        const f = Math.floor(this.sr * 0.05);
        for (let i = 0; i < f; i++) {
          const k = i / f;
          d[i] = d[i] * k + d[n - f + i] * (1 - k);
        }
      }
    });
  }

  impulse(seconds) {
    return this.buffer(seconds, 2, (chs, n) => {
      chs.forEach((d, c) => {
        let lp = 0;
        for (let i = 0; i < n; i++) {
          const t = i / this.sr;
          lp += ((R() * 2 - 1) - lp) * (0.65 - 0.5 * Math.min(1, t / seconds));
          d[i] = lp * Math.exp(-t * 3.4) * 0.5;
        }
        // slap echoes off facades eight metres apart
        for (const [ms, g] of [[11, 0.5], [23, 0.42], [31, 0.28], [47, 0.3], [70, 0.2], [95, 0.14], [142, 0.1]]) {
          const i = Math.floor(((ms + c * 3.3) / 1000) * this.sr);
          for (let k = 0; k < 60; k++) d[i + k] += (R() * 2 - 1) * g * (1 - k / 60);
        }
      });
    });
  }

  /** Scatter thousands of tiny impacts to build a rain texture. */
  droplets(seconds, count, fLo, fHi, decLo, decHi, amp, bed = 0) {
    return this.buffer(seconds, 2, (chs, n) => {
      const [L, Rr] = chs;
      if (bed) {
        for (const d of chs) {
          let a = 0, b = 0;
          for (let i = 0; i < n; i++) {
            const w = R() * 2 - 1;
            a += (w - a) * 0.45;
            b += (a - b) * 0.06;
            d[i] = (a - b) * bed;
          }
        }
      }
      for (let k = 0; k < count; k++) {
        const start = Math.floor(R() * n);
        const f = fLo * Math.pow(fHi / fLo, R());
        const dec = rnd(decLo, decHi);
        const len = Math.floor(dec * 5 * this.sr);
        const a = Math.pow(R(), 3.5) * amp;
        const pan = R();
        const gl = Math.cos(pan * Math.PI / 2), gr = Math.sin(pan * Math.PI / 2);
        const w = (2 * Math.PI * f) / this.sr;
        const glide = rnd(-0.2, 0.5) / len;
        let ph = R() * 6.28;
        for (let i = 0; i < len; i++) {
          ph += w * (1 + glide * i);
          const e = Math.exp(-i / (dec * this.sr));
          const s = (Math.sin(ph) * 0.65 + (R() * 2 - 1) * 0.55 * Math.exp(-i / (dec * this.sr * 0.35))) * e * a;
          const j = (start + i) % n;
          L[j] += s * gl;
          Rr[j] += s * gr;
        }
      }
    });
  }

  // ---- graph helpers ---------------------------------------------------------
  loop(buffer, { rate = 1, offset } = {}) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(0, offset ?? R() * buffer.duration);
    return s;
  }

  filter(type, freq, q = 0.7) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  gain(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  chain(...nodes) {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    return nodes[nodes.length - 1];
  }

  panner(pos, { ref = 1.5, roll = 1.4, send = 0.35, max = 80 } = {}) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = ref;
    p.rolloffFactor = roll;
    p.maxDistance = max;
    this.place(p, pos);
    p.connect(this.master);
    if (send) {
      const s = this.gain(send);
      p.connect(s);
      s.connect(this.reverb);
    }
    return p;
  }

  place(p, v) {
    if (p.positionX) {
      p.positionX.value = v.x;
      p.positionY.value = v.y;
      p.positionZ.value = v.z;
    } else p.setPosition(v.x, v.y, v.z);
  }

  // ---- continuous layers -------------------------------------------------------
  beds() {
    const out = this.master;
    // fine, wide rain
    const rain = this.droplets(11, 15000, 2200, 9000, 0.0008, 0.004, 0.2, 0.07);
    const g1 = this.gain(0.34);
    this.chain(this.loop(rain), this.filter('highpass', 450), this.filter('lowpass', 8200), g1, out);
    // closer, heavier drops
    const near = this.droplets(7.3, 520, 600, 3200, 0.002, 0.012, 0.5);
    const g2 = this.gain(0.3);
    this.chain(this.loop(near), g2, out);
    g2.connect(this.reverb);
    // low city roar
    this.chain(this.loop(this.brown), this.filter('lowpass', 170), this.gain(0.2), out);
    // air moving between buildings
    const wind = this.gain(0.045);
    this.chain(this.loop(this.pink, { rate: 0.7 }), this.filter('bandpass', 340, 0.8), wind, out);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.083;
    const depth = this.gain(0.03);
    this.chain(lfo, depth);
    depth.connect(wind.gain);
    lfo.start();
    // distant crowd at the crossing
    this.chatterBuf = this.babble(9.5);
    const far = this.panner(new THREE.Vector3(0, 1.5, -76), { ref: 7, roll: 1.1, send: 0.8 });
    this.chain(this.loop(this.chatterBuf), this.filter('lowpass', 1500), this.gain(0.5), far);
  }

  /** Unintelligible voices: pulse trains through moving formants. */
  babble(seconds) {
    const sr = this.sr;
    return this.buffer(seconds, 1, ([d], n) => {
      for (let v = 0; v < 6; v++) {
        const pitch = rnd(105, 235);
        let t = rnd(0, 1);
        while (t < seconds) {
          const len = rnd(0.09, 0.24);
          const f1 = rnd(320, 820), f2 = rnd(950, 2300);
          const amp = rnd(0.05, 0.16);
          const s0 = Math.floor(t * sr), L = Math.floor(len * sr);
          const res = [f1, f2].map((f) => {
            const r = Math.exp((-Math.PI * 110) / sr);
            return { a: 2 * r * Math.cos((2 * Math.PI * f) / sr), b: -r * r, y1: 0, y2: 0 };
          });
          let ph = 0;
          for (let i = 0; i < L; i++) {
            ph += (pitch * (1 + 0.12 * Math.sin((i / L) * 3))) / sr;
            const src = (ph % 1) < 0.12 ? 1 : -0.12;
            let s = 0;
            for (const q of res) {
              const y = src * 0.06 + q.a * q.y1 + q.b * q.y2;
              q.y2 = q.y1;
              q.y1 = y;
              s += y;
            }
            d[(s0 + i) % n] += s * Math.sin((Math.PI * i) / L) * amp;
          }
          t += len + (R() < 0.18 ? rnd(0.4, 1.6) : rnd(0.01, 0.08));
        }
      }
    });
  }

  clubLoop() {
    const sr = this.sr;
    const beat = 60 / 122;
    return this.buffer(beat * 16, 1, ([d], n) => {
      const add = (at, len, fn) => {
        const s = Math.floor(at * sr);
        for (let i = 0; i < len * sr; i++) d[(s + i) % n] += fn(i / sr);
      };
      for (let b = 0; b < 16; b++) {
        let ph = 0;
        add(b * beat, 0.3, (t) => {
          ph += (2 * Math.PI * (48 + 80 * Math.exp(-t * 30))) / sr;
          return Math.sin(ph) * Math.exp(-t * 11) * 0.9;
        });
        const note = [55, 55, 65.4, 49][Math.floor(b / 4)];
        add((b + 0.5) * beat, beat * 0.42, (t) => (Math.sin(2 * Math.PI * note * t) + 0.4 * Math.sin(4 * Math.PI * note * t)) * 0.35 * Math.min(1, t * 60) * Math.exp(-t * 4));
        add((b + 0.5) * beat, 0.05, (t) => (R() * 2 - 1) * Math.exp(-t * 90) * 0.18);
        if (b % 2) add(b * beat, 0.12, (t) => (R() * 2 - 1) * Math.exp(-t * 35) * 0.3);
        if (b % 4 === 0) for (const m of [3.0, 3.57, 4.5]) add(b * beat, beat * 3, (t) => Math.sin(2 * Math.PI * note * m * t) * 0.05 * Math.sin(Math.PI * t / (beat * 3)));
      }
    });
  }

  karaokeLoop() {
    const sr = this.sr;
    const beat = 60 / 92;
    const melody = [0, 3, 5, 7, 5, 3, 7, 10, 12, 10, 7, 5, 3, 5, 0, 0];
    return this.buffer(beat * 16, 1, ([d], n) => {
      let ph = 0;
      for (let b = 0; b < 16; b++) {
        const f = 293.7 * Math.pow(2, melody[b] / 12);
        const s = Math.floor(b * beat * sr);
        const L = Math.floor(beat * 0.92 * sr);
        for (let i = 0; i < L; i++) {
          const t = i / sr;
          const vib = 1 + Math.sin(2 * Math.PI * 5.6 * t) * 0.018 * Math.min(1, t * 3);
          ph += (f * vib) / sr;
          const voice = Math.sin(2 * Math.PI * ph) + 0.55 * Math.sin(4 * Math.PI * ph) + 0.28 * Math.sin(6 * Math.PI * ph);
          d[(s + i) % n] += voice * 0.12 * Math.min(1, t * 20) * Math.min(1, (L - i) / (sr * 0.08));
          const root = [146.8, 116.5, 130.8, 146.8][Math.floor(b / 4)];
          d[(s + i) % n] += (Math.sin(2 * Math.PI * root * t) * 0.14 + Math.sin(2 * Math.PI * root * 1.5 * t) * 0.07) * Math.exp(-t * 2.5);
          if (t < 0.12) d[(s + i) % n] += (R() * 2 - 1) * Math.exp(-t * 40) * (b % 2 ? 0.18 : 0.06);
        }
      }
    });
  }

  pachinkoLoop() {
    const sr = this.sr;
    const balls = this.droplets(6, 1400, 2800, 7800, 0.002, 0.009, 0.55);
    const L = balls.getChannelData(0), Rr = balls.getChannelData(1);
    const scale = [880, 1109, 1319, 1760, 1480, 1175];
    for (let j = 0; j < 9; j++) {
      const start = R() * 5.3;
      const steps = Math.floor(rnd(4, 10));
      for (let k = 0; k < steps; k++) {
        const f = scale[Math.floor(R() * scale.length)] * (R() < 0.3 ? 2 : 1);
        const s = Math.floor((start + k * 0.075) * sr);
        for (let i = 0; i < sr * 0.07; i++) {
          const v = (Math.sin((2 * Math.PI * f * i) / sr) > 0 ? 1 : -1) * 0.055 * Math.exp(-i / (sr * 0.04));
          L[(s + i) % L.length] += v;
          Rr[(s + i) % Rr.length] += v;
        }
      }
    }
    return balls;
  }

  sizzleLoop() {
    const sr = this.sr;
    return this.buffer(5, 1, ([d], n) => {
      let hp = 0, env = 0.3;
      for (let i = 0; i < n; i++) {
        const w = R() * 2 - 1;
        hp += (w - hp) * 0.35;
        if (R() < 0.0006) env = rnd(0.2, 1);
        env += (0.25 - env) * 0.0004;
        d[i] = (w - hp) * env * 0.22;
        if (R() < 0.0009) {
          const a = rnd(0.2, 0.8);
          for (let k = 0; k < sr * 0.003 && i + k < n; k++) d[i + k] += (R() * 2 - 1) * a * Math.exp(-k / (sr * 0.0007));
        }
      }
      // simmering pot
      for (let j = 0; j < 60; j++) {
        const s = Math.floor(R() * n), f = rnd(180, 520);
        let ph = 0;
        for (let i = 0; i < sr * 0.05; i++) {
          ph += (2 * Math.PI * f * (1 + i / (sr * 0.05))) / sr;
          d[(s + i) % n] += Math.sin(ph) * 0.12 * Math.sin((Math.PI * i) / (sr * 0.05));
        }
      }
    });
  }

  emitters() {
    const ctx = this.ctx;
    const buffers = {};
    const get = (k, make) => (buffers[k] ||= make());
    let hums = 0;
    for (const e of this.W.emitters) {
      if (e.type === 'hum' && hums++ % 3 === 0) {
        const p = this.panner(e.pos, { ref: 0.7, roll: 2.2, send: 0.15 });
        const g = this.gain(0.055);
        g.connect(p);
        for (const [f, a] of [[50, 0.5], [100, 1], [200, 0.35], [300, 0.12]]) {
          const o = ctx.createOscillator();
          o.frequency.value = f * rnd(0.997, 1.003);
          this.chain(o, this.gain(a), g);
          o.start();
        }
        this.chain(this.loop(this.pink), this.filter('bandpass', 900, 1.2), this.gain(0.7), g);
      } else if (e.type === 'sizzle') {
        const p = this.panner(e.pos, { ref: 1.1, roll: 1.9 });
        this.chain(this.loop(get('sizzle', () => this.sizzleLoop())), this.filter('highpass', 150), this.gain(0.42), p);
      } else if (e.type === 'club') {
        const p = this.panner(e.pos, { ref: 1.8, roll: 1.7, send: 0.2 });
        this.chain(this.loop(get('club', () => this.clubLoop()), { offset: 0 }), this.filter('lowpass', 230, 1.1), this.gain(0.8), p);
      } else if (e.type === 'karaoke') {
        const p = this.panner(e.pos, { ref: 1.6, roll: 1.8, send: 0.5 });
        this.chain(this.loop(get('kara', () => this.karaokeLoop()), { offset: 0 }), this.filter('lowpass', 850), this.gain(0.4), p);
      } else if (e.type === 'pachinko') {
        const p = this.panner(e.pos, { ref: 1.8, roll: 1.6, send: 0.4 });
        this.chain(this.loop(get('pach', () => this.pachinkoLoop())), this.filter('lowpass', 5200), this.gain(0.38), p);
      } else if (e.type === 'tin') {
        const p = this.panner(e.pos, { ref: 1, roll: 1.8 });
        this.chain(this.loop(get('tin', () => this.droplets(6.1, 380, 900, 2600, 0.006, 0.03, 0.6))), this.gain(0.42), p);
      } else if (e.type === 'chatter') {
        const p = this.panner(e.pos, { ref: 1, roll: 2 });
        this.chain(this.loop(this.chatterBuf), this.filter('lowpass', 1100), this.gain(0.7), p);
      }
    }
    // ballast buzz: three voices that follow the nearest faulty signs
    this.buzzEmitters = this.W.emitters.filter((e) => e.type === 'buzz');
    const crackle = this.buffer(2, 1, ([d], n) => {
      for (let i = 0; i < n; i++) d[i] = R() < 0.004 ? (R() * 2 - 1) * 0.9 : d[i - 1] * 0.6 || 0;
    });
    for (let i = 0; i < 3; i++) {
      const p = this.panner(new THREE.Vector3(0, -50, 0), { ref: 0.6, roll: 2.4, send: 0.1 });
      const g = this.gain(0.05);
      g.connect(p);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 100 * rnd(0.995, 1.005);
      this.chain(o, this.filter('bandpass', 1900, 1.4), this.gain(0.8), g);
      o.start();
      this.chain(this.loop(crackle), this.filter('highpass', 2500), this.gain(0.35), g);
      this.buzzVoices.push({ p, g, e: null });
    }
    this.kotoPos = this.W.emitters.find((e) => e.type === 'koto')?.pos;
    this.chimePos = this.W.emitters.find((e) => e.type === 'chime')?.pos;
    if (this.kotoPos) this.kotoOut = this.panner(this.kotoPos, { ref: 1.4, roll: 1.8, send: 0.45 });
    this.kotoNotes = [146.8, 220, 233.1, 293.7, 311.1, 392, 440, 466.2, 587.3].map((f) => this.pluck(f));
  }

  /** Karplus-Strong string. */
  pluck(freq) {
    return this.buffer(2.6, 1, ([d], n) => {
      const N = Math.round(this.sr / freq);
      const ring = new Float32Array(N);
      let lp = 0;
      for (let i = 0; i < N; i++) {
        lp += ((R() * 2 - 1) - lp) * 0.6;
        ring[i] = lp;
      }
      let idx = 0;
      for (let i = 0; i < n; i++) {
        const nx = (idx + 1) % N;
        const v = ring[idx];
        ring[idx] = (v + ring[nx]) * 0.4985;
        d[i] = v * 0.7;
        idx = nx;
      }
    });
  }

  trainVoice() {
    const p = this.panner(new THREE.Vector3(-200, 9, -81), { ref: 11, roll: 1.5, send: 0.5, max: 400 });
    const g = this.gain(0);
    g.connect(p);
    this.chain(this.loop(this.brown), this.filter('lowpass', 260), this.gain(2.4), g);
    this.chain(this.loop(this.pink), this.filter('bandpass', 720, 0.9), this.gain(1.1), g);
    const squeal = this.gain(0.012);
    for (const f of [2840, 3410]) {
      const o = this.ctx.createOscillator();
      o.frequency.value = f;
      o.connect(squeal);
      o.start();
    }
    squeal.connect(g);
    this.train = { p, g, pos: new THREE.Vector3() };
  }

  purrVoice() {
    const p = this.panner(new THREE.Vector3(0, -50, 0), { ref: 0.5, roll: 2.2, send: 0.05 });
    const breath = this.gain(0);
    breath.connect(p);
    const am = this.gain(0.5);
    am.connect(breath);
    this.chain(this.loop(this.brown, { rate: 1.3 }), this.filter('lowpass', 420), this.gain(1.8), am);
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 25;
    const depth = this.gain(0.5);
    this.chain(o, depth);
    depth.connect(am.gain);
    o.start();
    this.purr = { p, g: breath };
  }

  // ---- one-shots ---------------------------------------------------------------
  burst(dest, { buffer = this.white, type = 'bandpass', freq = 1000, q = 1, gain = 0.2, attack = 0.002, decay = 0.08, when = 0 }) {
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    const f = this.filter(type, freq, q);
    const g = this.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + attack + decay);
    this.chain(s, f, g, dest);
    s.start(t, R() * (buffer.duration - 1));
    s.stop(t + attack + decay + 0.05);
    return { f, g };
  }

  tone(dest, { type = 'sine', f0, f1 = f0, gain = 0.1, attack = 0.003, decay = 0.1, when = 0 }) {
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
    const g = this.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0003, t + attack + decay);
    this.chain(o, g, dest);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  /** A shoe on wet pavement: heel thud, sole slap, water thrown. */
  step(foot, speed, puddle) {
    if (!this.ready) return;
    const out = this.gain(clamp(0.6 + speed * 0.2, 0.5, 1.2));
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = foot * 0.13;
    this.chain(out, pan, this.master);
    const send = this.gain(0.25);
    pan.connect(send);
    send.connect(this.reverb);
    this.tone(out, { f0: rnd(95, 125), f1: 42, gain: 0.17, decay: 0.07 });
    this.burst(out, { freq: rnd(1500, 2600), q: 0.9, gain: 0.12, decay: 0.045 });
    this.burst(out, { type: 'lowpass', freq: rnd(500, 800), gain: 0.14, decay: 0.075, when: 0.006 });
    this.burst(out, { type: 'highpass', freq: 3800, gain: puddle ? 0.12 : 0.045, attack: 0.012, decay: puddle ? 0.2 : 0.09, when: 0.035 });
    if (puddle) {
      this.burst(out, { freq: rnd(900, 1500), q: 1.4, gain: 0.17, attack: 0.008, decay: 0.15, when: 0.02 });
      for (let i = 0; i < 6; i++) {
        const f = rnd(900, 2600);
        this.tone(out, { f0: f, f1: f * 1.7, gain: rnd(0.008, 0.028), decay: rnd(0.012, 0.035), when: rnd(0.06, 0.26) });
      }
    }
    setTimeout(() => out.disconnect(), 900);
  }

  meow(pos, pitch = 1) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = rnd(0.55, 0.95);
    const p = this.panner(pos, { ref: 1.2, roll: 1.4, send: 0.45 });
    const env = this.gain(0);
    env.connect(p);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.16, t + 0.07);
    env.gain.linearRampToValueAtTime(0.46, t + dur * 0.36);
    env.gain.linearRampToValueAtTime(0.28, t + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const base = 480 * pitch * rnd(0.92, 1.1);
    const src = this.gain(1);
    for (const [type, mult, amp] of [['sawtooth', 1, 0.6], ['triangle', 1.004, 0.6], ['sine', 2.01, 0.2]]) {
      const o = ctx.createOscillator();
      o.type = type;
      const f = base * mult;
      o.frequency.setValueAtTime(f * 0.92, t);
      o.frequency.linearRampToValueAtTime(f * 1.42, t + dur * 0.32);
      o.frequency.linearRampToValueAtTime(f * 1.28, t + dur * 0.6);
      o.frequency.exponentialRampToValueAtTime(f * 0.84, t + dur);
      const vib = ctx.createOscillator();
      vib.frequency.value = rnd(5.5, 7.5);
      const vd = this.gain(f * 0.016);
      this.chain(vib, vd);
      vd.connect(o.frequency);
      this.chain(o, this.gain(amp), src);
      o.start(t);
      vib.start(t);
      o.stop(t + dur + 0.05);
      vib.stop(t + dur + 0.05);
    }
    // vowel glide "m - ee - a - ow"
    const formant = (points, q, g) => {
      const f = this.filter('bandpass', points[0], q);
      points.forEach((v, i) => f.frequency.linearRampToValueAtTime(v * (0.8 + 0.2 * pitch), t + (dur * i) / (points.length - 1)));
      this.chain(src, f, this.gain(g), env);
    };
    formant([380, 760, 1150, 900, 560], 5, 1.5);
    formant([1500, 2700, 2000, 1500, 1050], 8, 1.1);
    formant([3100, 3600, 3300, 3000, 2800], 10, 0.35);
    this.burst(env, { freq: 3000, q: 0.8, gain: 0.07, attack: 0.1, decay: dur * 0.7 });
    setTimeout(() => p.disconnect(), (dur + 2) * 1000);
  }

  drip(pos) {
    const p = this.panner(pos, { ref: 0.7, roll: 1.8, send: 0.5 });
    const f = rnd(700, 1500);
    this.tone(p, { f0: f, f1: f * rnd(1.6, 2.4), gain: rnd(0.07, 0.16), decay: rnd(0.025, 0.06) });
    this.burst(p, { type: 'highpass', freq: 4000, gain: 0.05, decay: 0.012 });
    setTimeout(() => p.disconnect(), 700);
  }

  /** Furin wind chime. */
  chime(pos) {
    const p = this.panner(pos, { ref: 1.2, roll: 1.4, send: 0.6 });
    const hits = Math.floor(rnd(1, 4));
    for (let h = 0; h < hits; h++) {
      for (const [f, a, d] of [[2093, 0.05, 1.8], [2102, 0.03, 1.6], [3520, 0.022, 1.0], [5310, 0.012, 0.5]]) {
        this.tone(p, { f0: f, gain: a / (1 + h * 0.5), decay: d, when: h * rnd(0.16, 0.34) });
      }
    }
    setTimeout(() => p.disconnect(), 3500);
  }

  /** Japanese ambulance, several blocks away. */
  siren() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    const lp = this.filter('lowpass', 1300);
    const g = this.gain(0);
    const pan = this.ctx.createStereoPanner();
    this.chain(o, lp, g, pan, this.reverb);
    const dry = this.gain(0.3);
    pan.connect(dry);
    dry.connect(this.master);
    const dur = 12;
    for (let i = 0; i < dur / 0.65; i++) o.frequency.setTargetAtTime(i % 2 ? 770 : 960, t + i * 0.65, 0.012);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    pan.pan.setValueAtTime(-0.8, t);
    pan.pan.linearRampToValueAtTime(0.7, t + dur);
    o.start(t);
    o.stop(t + dur);
  }

  carPass() {
    const t = this.ctx.currentTime;
    const dur = rnd(3.5, 6);
    const s = this.ctx.createBufferSource();
    s.buffer = this.pink;
    s.loop = true;
    const f = this.filter('bandpass', 300, 0.8);
    f.frequency.setValueAtTime(260, t);
    f.frequency.linearRampToValueAtTime(rnd(700, 1100), t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(220, t + dur);
    const g = this.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(rnd(0.05, 0.12), t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const pan = this.ctx.createStereoPanner();
    const dir = R() < 0.5 ? 1 : -1;
    pan.pan.setValueAtTime(-dir, t);
    pan.pan.linearRampToValueAtTime(dir, t + dur);
    this.chain(s, f, g, pan, this.master);
    pan.connect(this.reverb);
    s.start(t);
    s.stop(t + dur + 0.1);
  }

  /** A hover car going over: rushing air, and a motor note that sags as it leaves. */
  flyby(pos, speed) {
    const t = this.ctx.currentTime;
    const dur = 3.4;
    const p = this.panner(pos, { ref: 16, roll: 1.1, send: 0.55, max: 300 });
    if (p.positionZ) {
      p.positionZ.setValueAtTime(pos.z - (speed * dur) / 2, t);
      p.positionZ.linearRampToValueAtTime(pos.z + (speed * dur) / 2, t + dur);
    }
    const swell = (peak) => {
      const g = this.gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + dur * 0.5);
      g.gain.linearRampToValueAtTime(0, t + dur);
      return g;
    };
    const air = this.ctx.createBufferSource();
    air.buffer = this.pink;
    air.loop = true;
    const band = this.filter('bandpass', 900, 0.9);
    band.frequency.setValueAtTime(950, t);
    band.frequency.exponentialRampToValueAtTime(300, t + dur);
    this.chain(air, band, swell(0.55), p);
    const motor = this.ctx.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(126, t);
    motor.frequency.setValueAtTime(126, t + dur * 0.42);
    motor.frequency.exponentialRampToValueAtTime(91, t + dur * 0.62);
    this.chain(motor, this.filter('lowpass', 420, 2), swell(0.17), p);
    for (const s of [air, motor]) {
      s.start(t);
      s.stop(t + dur + 0.1);
    }
    setTimeout(() => p.disconnect(), (dur + 2.5) * 1000);
  }

  koto() {
    const phraseLen = Math.floor(rnd(2, 6));
    let idx = Math.floor(rnd(2, 7));
    let when = 0;
    for (let i = 0; i < phraseLen; i++) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.kotoNotes[idx];
      const g = this.gain(rnd(0.12, 0.22));
      this.chain(s, g, this.kotoOut);
      s.start(this.ctx.currentTime + when);
      if (R() < 0.18) {
        const s2 = this.ctx.createBufferSource();
        s2.buffer = this.kotoNotes[Math.max(0, idx - 4)];
        this.chain(s2, this.gain(0.12), this.kotoOut);
        s2.start(this.ctx.currentTime + when + 0.03);
      }
      idx = clamp(idx + Math.floor(rnd(-2, 3)), 0, this.kotoNotes.length - 1);
      when += [0.32, 0.46, 0.64, 0.92][Math.floor(R() * 4)];
    }
    return when;
  }

  /** Pedestrian crossing "cuckoo". */
  crossing() {
    const p = this.panner(new THREE.Vector3(6, 3, -75), { ref: 6, roll: 1.2, send: 0.7 });
    for (let i = 0; i < 4; i++) {
      this.tone(p, { f0: 1160, gain: 0.12, attack: 0.01, decay: 0.12, when: i * 0.85 });
      this.tone(p, { f0: 920, gain: 0.12, attack: 0.01, decay: 0.26, when: i * 0.85 + 0.17 });
    }
    setTimeout(() => p.disconnect(), 5000);
  }

  update(t, dt, camera) {
    if (!this.ready) return;
    const l = this.ctx.listener;
    const p = camera.position;
    this.fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (l.positionX) {
      l.positionX.value = p.x;
      l.positionY.value = p.y;
      l.positionZ.value = p.z;
      l.forwardX.value = this.fwd.x;
      l.forwardY.value = this.fwd.y;
      l.forwardZ.value = this.fwd.z;
      l.upX.value = this.up.x;
      l.upY.value = this.up.y;
      l.upZ.value = this.up.z;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(this.fwd.x, this.fwd.y, this.fwd.z, this.up.x, this.up.y, this.up.z);
    }
    const T = this.timers;
    const tick = (k, fn) => {
      T[k] -= dt;
      if (T[k] <= 0) T[k] = fn();
    };
    tick('drip', () => {
      const near = this.W.drips.filter((d) => Math.abs(d.z - p.z) < 7);
      if (near.length) this.drip(near[Math.floor(R() * near.length)]);
      return rnd(0.12, 0.6);
    });
    tick('chime', () => {
      if (this.chimePos && this.chimePos.distanceTo(p) < 14) this.chime(this.chimePos);
      return rnd(7, 17);
    });
    tick('siren', () => (this.siren(), rnd(70, 130)));
    tick('car', () => (this.carPass(), rnd(6, 15)));
    tick('crossing', () => (this.crossing(), rnd(25, 40)));
    tick('koto', () => (this.kotoOut && this.kotoPos.distanceTo(p) < 18 ? this.koto() + rnd(0.9, 3) : 2));

    // buzzing signs
    if (!this.buzzT || t - this.buzzT > 0.6) {
      this.buzzT = t;
      const near = [...this.buzzEmitters].sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p)).slice(0, 3);
      this.buzzVoices.forEach((v, i) => {
        if (near[i] && v.e !== near[i]) {
          v.e = near[i];
          this.place(v.p, near[i].pos);
        }
      });
    }
    for (const v of this.buzzVoices) {
      const lv = v.e?.flicker ? v.e.flicker(t) : 1;
      v.g.gain.setTargetAtTime(v.e?.flicker ? (lv > 0.5 ? 0.085 : 0.006) : 0.03, this.ctx.currentTime, 0.006);
    }

    // train
    const tr = this.W.train;
    if (tr.active) {
      const x = clamp(p.x, tr.x - 52, tr.x + 52);
      this.train.pos.set(x, 8.5, -81.9);
      this.place(this.train.p, this.train.pos);
      this.train.g.gain.setTargetAtTime(0.75, this.ctx.currentTime, 0.4);
      T.clack -= dt;
      if (T.clack <= 0) {
        T.clack = 0.44;
        for (const w of [0, 0.095, 0.2, 0.295]) {
          this.burst(this.train.p, { freq: 380, q: 1.8, gain: 1.1, decay: 0.07, when: w });
          this.burst(this.train.p, { freq: 2300, q: 2.5, gain: 0.35, decay: 0.03, when: w });
        }
      }
    } else this.train.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5);

    // purring
    const purrer = this.W.cats.find((c) => c.purring);
    if (purrer) this.place(this.purr.p, purrer.worldHead());
    const breath = 0.55 + 0.45 * Math.sin(t * 2.9);
    this.purr.g.gain.setTargetAtTime(purrer ? 0.55 * breath : 0, this.ctx.currentTime, 0.12);
  }

  handle(ev) {
    if (!this.ready) return;
    if (ev.type === 'meow') this.meow(ev.pos, ev.pitch);
    if (ev.type === 'train') this.timers.clack = 0;
    if (ev.type === 'flyby') this.flyby(ev.pos, ev.speed);
  }

  level() {
    if (!this.ready) return null;
    const d = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(d);
    let s = 0, peak = 0;
    for (const v of d) {
      s += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    return { rms: Math.sqrt(s / d.length), peak, state: this.ctx.state };
  }
}

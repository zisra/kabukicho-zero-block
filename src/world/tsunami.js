// The showpiece: a matte black TSUNAMI aero track bike with sakura paintwork, a
// three-blade front wheel and a solid disc behind. Real dimensions in metres;
// +x is forward, +z is the chain side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { std } from '../core/materials.js';
import { canvas, toTexture } from '../core/canvas.js';
import { mulberry32 } from '../core/utils.js';

const V = THREE.Vector3;
const PI = Math.PI;
const TAU = PI * 2;
const DEG = PI / 180;
const rnd = mulberry32(8123);
const between = (a, b) => a + (b - a) * rnd();

export const RA = [-0.495, 0.335]; // rear axle
export const FA = [0.505, 0.335]; // front axle
export const BB = [-0.095, 0.268]; // bottom bracket

export const SPORT = '"Arial Black","Helvetica Neue",Arial,"Hiragino Kaku Gothic ProN",sans-serif';
const PINK = '#ff5fae';
export const WHITE = '#f7f7f5';

// ---- painting ----------------------------------------------------------------

/** A five-petal cherry blossom with notched tips and stamens. */
function blossom(g, x, y, r, turn = rnd() * TAU, pale = rnd()) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  const fill = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  fill.addColorStop(0, pale > 0.72 ? '#ff8dbb' : '#e0407f');
  fill.addColorStop(0.45, pale > 0.72 ? '#ffc6dd' : '#ff82b5');
  fill.addColorStop(1, pale > 0.72 ? '#fff2f7' : '#ffadd0');
  g.fillStyle = fill;
  for (let i = 0; i < 5; i++) {
    g.rotate(TAU / 5);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-r * 0.5, -r * 0.24, -r * 0.66, -r * 0.86, -r * 0.22, -r);
    g.lineTo(0, -r * 0.79);
    g.lineTo(r * 0.22, -r);
    g.bezierCurveTo(r * 0.66, -r * 0.86, r * 0.5, -r * 0.24, 0, 0);
    g.fill();
  }
  g.fillStyle = '#a81e58';
  g.beginPath();
  g.arc(0, 0, r * 0.16, 0, TAU);
  g.fill();
  g.strokeStyle = '#b42862';
  g.lineWidth = r * 0.055;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42);
    g.stroke();
    g.fillStyle = '#ffe6a0';
    g.beginPath();
    g.arc(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, r * 0.06, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** One fallen petal. */
function petal(g, x, y, r) {
  g.save();
  g.translate(x, y);
  g.rotate(rnd() * TAU);
  g.fillStyle = rnd() > 0.5 ? '#ff93bf' : '#ffcbe0';
  g.beginPath();
  g.moveTo(0, r);
  g.bezierCurveTo(-r * 0.9, r * 0.2, -r * 0.65, -r * 0.95, -r * 0.2, -r * 0.8);
  g.lineTo(0, -r * 0.52);
  g.lineTo(r * 0.2, -r * 0.8);
  g.bezierCurveTo(r * 0.65, -r * 0.95, r * 0.9, r * 0.2, 0, r);
  g.fill();
  g.restore();
}

/** Wide italic sports lettering, fitted to a box centred on (x, y). */
export function word(g, text, x, y, w, h, color = WHITE) {
  g.save();
  g.translate(x, y);
  g.font = `italic 900 100px ${SPORT}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(text);
  const cap = m.actualBoundingBoxAscent || 72;
  g.scale(w / m.width, h / cap);
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = 2.5;
  g.fillText(text, 0, cap / 2);
  g.strokeText(text, 0, cap / 2);
  g.restore();
}

const SHEET = 2048;
const ROW = 170;
// where each tube's artwork lives: [first row, tube length mm, face height mm]
const ART = {
  down: [0, 630, 96], top: [2, 590, 48], head: [4, 200, 74],
  fork: [6, 390, 46], seat: [8, 550, 66], stay: [10, 400, 32],
};

/**
 * One sheet of frame paintwork: a row for each side of each tube. `art` says where
 * each tube's rows are and how big its face is in millimetres; `drawAll` paints.
 */
export function sheet(art, drawAll) {
  const [c, g] = canvas(SHEET, SHEET);
  g.fillStyle = '#0b0b0d';
  g.fillRect(0, 0, SHEET, SHEET);
  // draw in millimetres; X(t) finds a point along the tube on either side
  const paint = (key, draw) => {
    const [row, L, d] = art[key];
    for (const side of [1, -1]) {
      const y0 = (row + (side > 0 ? 0 : 1)) * ROW;
      g.save();
      g.beginPath();
      g.rect(0, y0, SHEET, ROW);
      g.clip();
      g.setTransform(SHEET / L, 0, 0, ROW / d, 0, y0);
      draw((t) => (side > 0 ? t : 1 - t) * L, L, d);
      g.restore();
    }
  };
  drawAll(g, paint);
  const t = toTexture(c);
  t.anisotropy = 16;
  return t;
}

/** All the road bike's paintwork. */
function paintwork() {
  return sheet(ART, (g, paint) => {
    paint('down', (X, L, d) => {
      word(g, 'TSUNAMI', X(0.47), d * 0.5, L * 0.66, d * 0.56);
      for (let i = 0; i < 12; i++) blossom(g, X(between(0.88, 1)), between(4, d - 4), between(4, 9));
      for (let i = 0; i < 10; i++) petal(g, X(between(0.82, 0.93)), rnd() * d, between(1.6, 3));
    });
    paint('top', (X, L, d) => {
      // blossoms spill back from the head tube, thinning as they go
      for (let i = 0; i < 70; i++) {
        const back = Math.pow(rnd(), 1.7);
        blossom(g, X(1 - back * 0.58), between(0.14, 0.86) * d, between(5.5, 11.5) * (1 - back * 0.55));
      }
      for (let i = 0; i < 55; i++) petal(g, X(1 - rnd() * 0.68), rnd() * d, between(1.4, 3));
      word(g, '津波 TSUNAMI', X(0.17), d * 0.52, 112, d * 0.3);
    });
    paint('head', (X, L, d) => {
      for (let i = 0; i < 34; i++) blossom(g, X(rnd()), between(0.05, 0.95) * d, between(7, 14));
      for (let i = 0; i < 24; i++) petal(g, X(rnd()), rnd() * d, between(2, 3.5));
    });
    paint('fork', (X, L, d) => {
      word(g, 'TSUNAMI', X(0.27), d * 0.5, 132, d * 0.36);
      for (let i = 0; i < 36; i++) {
        const down = Math.pow(rnd(), 1.5);
        blossom(g, X(1 - down * 0.34), between(0.1, 0.9) * d, between(5.5, 12) * (1 - down * 0.45));
      }
      for (let i = 0; i < 16; i++) petal(g, X(1 - rnd() * 0.46), rnd() * d, between(1.5, 2.8));
      // the little flag sticker
      const x = X(0.555);
      g.fillStyle = '#f4f2ec';
      g.fillRect(x - 12, d * 0.5 - 17, 24, 34);
      g.fillStyle = '#c4102a';
      g.beginPath();
      g.arc(x, d * 0.5, 7.2, 0, TAU);
      g.fill();
    });
    paint('seat', (X, L, d) => {
      word(g, '津波', X(0.74), d * 0.5, 52, d * 0.34);
      g.fillStyle = WHITE;
      g.fillRect(X(0.6) - 2.5, d * 0.22, 5, d * 0.56);
      g.fillRect(X(0.57) - 1, d * 0.22, 2, d * 0.56);
    });
    paint('stay', (X, L, d) => word(g, 'TSUNAMI', X(0.55), d * 0.5, 150, d * 0.4));
  });
}

/** Graphics laid out round a wheel; radii in metres, angles in degrees. */
export function wheelSheet(R, draw) {
  const S = 2048;
  const [c, g] = canvas(S, S);
  const k = S / 2 / R;
  const pt = (a, r) => [S / 2 + Math.cos(a * DEG) * r * k, S / 2 - Math.sin(a * DEG) * r * k];
  const sector = (a0, a1, r0, r1, color, slant = 0) => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i <= 10; i++) g.lineTo(...pt(a0 + ((a1 - a0) * i) / 10 + slant, r1));
    for (let i = 10; i >= 0; i--) g.lineTo(...pt(a0 + ((a1 - a0) * i) / 10, r0));
    g.fill();
  };
  const swoosh = (a0, a1, r, thick, color) => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i <= 40; i++) g.lineTo(...pt(a0 + ((a1 - a0) * i) / 40, r));
    for (let i = 40; i >= 0; i--) g.lineTo(...pt(a0 + ((a1 - a0) * i) / 40, r - thick * (1 - i / 40) - 0.0008));
    g.fill();
  };
  /** A leaning block capital F standing on the circle. */
  const bigF = (a, r, h, color) => {
    g.save();
    g.translate(...pt(a, r));
    g.rotate(PI / 2 - a * DEG);
    g.scale(k, k);
    g.transform(1, 0, -0.34, 1, 0, 0);
    const w = h * 0.82, s = h * 0.27;
    g.fillStyle = color;
    g.beginPath();
    [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + s], [-w / 2 + s, -h / 2 + s], [-w / 2 + s, -s * 0.45],
      [w * 0.34, -s * 0.45], [w * 0.34, s * 0.5], [-w / 2 + s, s * 0.5], [-w / 2 + s, h / 2], [-w / 2, h / 2]].forEach((p) => g.lineTo(...p));
    g.fill();
    g.restore();
  };
  const curved = (text, a, r, size, color) => {
    g.save();
    g.fillStyle = color;
    g.font = `italic 900 ${size * k}px ${SPORT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let at = a;
    for (const ch of text) {
      const step = g.measureText(ch).width / k / r / DEG;
      at -= step / 2;
      g.save();
      g.translate(...pt(at, r));
      g.rotate(PI / 2 - at * DEG);
      g.fillText(ch, 0, 0);
      g.restore();
      at -= step / 2;
    }
    g.restore();
  };
  draw({ sector, swoosh, bigF, curved, g, pt, k });
  const t = toTexture(c);
  t.anisotropy = 16;
  return t;
}

const frontGraphics = () => wheelSheet(0.3125, ({ sector, swoosh, bigF, curved }) => {
  for (const turn of [0, 180]) {
    bigF(turn + 88, 0.2725, 0.059, WHITE);
    bigF(turn + 73.5, 0.2725, 0.059, WHITE);
    for (const [a, b] of [[53, 61.5], [41.5, 48.5], [31.5, 36.5]]) sector(turn + a, turn + b, 0.251, 0.296, PINK, -3.6);
    swoosh(turn + 27, turn - 44, 0.299, 0.036, PINK);
    swoosh(turn + 14, turn - 30, 0.253, 0.006, WHITE);
    curved('TSUNAMI', turn + 5, 0.2655, 0.0125, WHITE);
  }
});

const rearGraphics = () => wheelSheet(0.3125, ({ sector, swoosh, bigF, curved }) => {
  for (const turn of [0, 180]) {
    bigF(turn + 87, 0.2715, 0.061, WHITE);
    bigF(turn + 72, 0.2715, 0.061, WHITE);
    for (const [a, b] of [[52, 59], [41.5, 46.5], [33.5, 36]]) sector(turn + a, turn + b, 0.256, 0.292, WHITE, -3.2);
    sector(turn + 23, turn + 30, 0.27, 0.2765, WHITE);
    swoosh(turn + 17, turn - 40, 0.298, 0.022, WHITE);
    curved('TSUNAMI RACING', turn + 3, 0.262, 0.011, WHITE);
  }
});

const tyreGraphics = () => wheelSheet(0.335, ({ curved }) => {
  for (const turn of [0, 180]) {
    curved('TSUNAMI  RACE', turn + 122, 0.322, 0.0092, '#d6d6d0');
    curved('700×25C', turn + 30, 0.322, 0.0078, '#9a9a94');
  }
});

/** Bar tape: a thicket of blossom, plain black where it meets the stem. */
function tapeSheet() {
  const [c, g] = canvas(2048, 170);
  g.fillStyle = '#0d0d0f';
  g.fillRect(0, 0, 2048, 170);
  for (const [u0, u1] of [[0, 0.4], [0.6, 1]]) {
    g.save();
    g.beginPath();
    g.rect(u0 * 2048, 0, (u1 - u0) * 2048, 170);
    g.clip();
    g.fillStyle = '#4a1630';
    g.fillRect(0, 0, 2048, 170);
    for (let i = 0; i < 150; i++) {
      const x = between(u0, u1) * 2048, y = rnd() * 170, r = between(13, 30), turn = rnd() * TAU, pale = rnd();
      // drawn three times so the pattern meets itself round the bar
      for (const dy of [-170, 0, 170]) blossom(g, x, y + dy, r, turn, pale);
    }
    g.restore();
  }
  g.strokeStyle = 'rgba(10,2,6,0.6)';
  g.lineWidth = 3;
  for (let x = -100; x < 2150; x += 44) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 62, 170);
    g.stroke();
  }
  const t = toTexture(c);
  t.anisotropy = 16;
  return t;
}

// ---- materials ---------------------------------------------------------------

const WEAVE = /* glsl */ `
  {
    // twill weave under the lacquer, seen only up close
    vec2 a = vec2(vDet.x + vDet.z, vDet.y - vDet.z * 0.6) * 380.0;
    float twill = step(0.5, fract((floor(a.x) + floor(a.y)) * 0.25));
    float seen = 1.0 - smoothstep(0.35, 0.9, fwidth(a.x));
    float black = 1.0 - smoothstep(0.012, 0.06, diffuseColor.g);
    diffuseColor.rgb += (twill - 0.5) * 0.006 * seen * black;
    roughnessFactor = clamp(roughnessFactor + (twill - 0.5) * 0.13 * seen * black, 0.06, 1.0);
  }`;

export const lacquer = { wet: 0.25, grime: 0, ao: 0.1, detail: 'gloss', key: 'weave', fragColor: WEAVE };
const metal = { wet: 0.15, grime: 0, ao: 0, detail: [0.12, 0.25, 0, 0.7] };

/** A printed decal: transparent where there is no ink. */
export const printed = (map, glow = 0.15) => std({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, roughness: 0.34, alphaTest: 0.42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { wet: 0.15, grime: 0, ao: 0, detail: 'none' });

/** Everything a bike is made of apart from its own paint and decals. */
export function parts() {
  return {
    carbon: std({ color: 0x0b0b0d, roughness: 0.32, metalness: 0.25, envMapIntensity: 1.35 }, lacquer),
    gloss: std({ color: 0x060607, roughness: 0.2, metalness: 0.3, envMapIntensity: 1.3 }, lacquer),
    silver: std({ color: 0xd8dce2, roughness: 0.24, metalness: 0.95, envMapIntensity: 1.5, emissive: 0x0e0f11 }, metal),
    steel: std({ color: 0xa4a9b0, roughness: 0.3, metalness: 0.92, envMapIntensity: 1.35, emissive: 0x0c0d0f }, metal),
    ano: std({ color: 0x1b1c20, roughness: 0.3, metalness: 0.8, envMapIntensity: 1.3 }, metal),
    rubber: std({ color: 0x0a0a0a, roughness: 0.7 }, { wet: 0.3, grime: 0.05, ao: 0, detail: 'rubber' }),
    leather: std({ color: 0x0e0e10, roughness: 0.46 }, { wet: 0.3, grime: 0, ao: 0, detail: 'rubber' }),
    strap: std({ color: 0xe06a9c, roughness: 0.6, emissive: 0x3a0c1e }, { wet: 0.2, grime: 0, ao: 0, detail: 'cloth' }),
  };
}

function materials() {
  const art = paintwork();
  const tape = tapeSheet();
  return {
    ...parts(),
    painted: std({ map: art, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.13, roughness: 0.34, metalness: 0.18, envMapIntensity: 1.25 }, lacquer),
    tape: std({ map: tape, emissive: 0xffffff, emissiveMap: tape, emissiveIntensity: 0.12, roughness: 0.6 }, { wet: 0.15, grime: 0, ao: 0, detail: 'rubber' }),
    front: printed(frontGraphics()),
    rear: printed(rearGraphics()),
    tyre: printed(tyreGraphics(), 0.08),
  };
}

// ---- shapes ------------------------------------------------------------------

export const sample = (v, t) => {
  if (typeof v === 'function') return v(t);
  if (!Array.isArray(v)) return v;
  const f = t * (v.length - 1), i = Math.min(v.length - 2, Math.floor(f));
  return v[i] + (v[i + 1] - v[i]) * (f - i);
};

/**
 * A flattened aero tube swept along a path in the side plane. `depth` is its
 * height seen from the side, `width` how thick it is; the squared-off ellipse
 * section gives the flat flanks of a moulded carbon frame.
 */
export function aero({ path, depth, width, z = 0, art, power = 3.2, rings = 56, seg = 40, clear }) {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new V(x, y, 0)), false, 'centripetal');
  const pos = [], nrm = [], uv = [], idx = [];
  const H = seg / 2;
  const frame = (t) => {
    const P = curve.getPointAt(t), T = curve.getTangentAt(t);
    return { P, T, N: new V(-T.y, T.x, 0).normalize() };
  };
  const point = (t, th) => {
    const { P, N } = frame(t);
    const a = sample(depth, t) / 2, b = sample(width, t) / 2;
    const c = Math.cos(th), s = Math.sin(th);
    const su = Math.sign(c) * Math.pow(Math.abs(c), 2 / power), sv = Math.sign(s) * Math.pow(Math.abs(s), 2 / power);
    const p = P.clone().addScaledVector(N, su * a);
    p.z = sv * b + sample(z, t);
    // hollow the tube where a wheel runs close to it
    if (clear) {
      const dx = p.x - clear[0], dy = p.y - clear[1], d = Math.hypot(dx, dy);
      if (d < clear[2]) {
        p.x = clear[0] + (dx / d) * clear[2];
        p.y = clear[1] + (dy / d) * clear[2];
      }
    }
    const n = N.clone().multiplyScalar(Math.sign(su) * Math.pow(Math.abs(su), power - 1) / a);
    n.z = Math.sign(sv) * Math.pow(Math.abs(sv), power - 1) / b;
    return { p, n: n.normalize(), su };
  };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      for (let j = 0; j <= H; j++) {
        const { p, n, su } = point(t, (side > 0 ? 0 : PI) + (j / H) * PI);
        pos.push(p.x, p.y, p.z);
        nrm.push(n.x, n.y, n.z);
        if (art) {
          const row = ART[art][0] + (side > 0 ? 0 : 1);
          uv.push(side > 0 ? t : 1 - t, 1 - ((row + 0.5 - su * 0.495) * ROW) / SHEET);
        } else uv.push(0.999, 0.001);
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < H; j++) {
        const a = base + i * (H + 1) + j, b = a + H + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  for (const end of [0, 1]) {
    const { P, T } = frame(end);
    const n = T.clone().multiplyScalar(end ? 1 : -1);
    const base = pos.length / 3;
    pos.push(P.x, P.y, sample(z, end));
    nrm.push(n.x, n.y, 0);
    uv.push(0.999, 0.001);
    for (let j = 0; j <= seg; j++) {
      const { p } = point(end, (j / seg) * TAU);
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, 0);
      uv.push(0.999, 0.001);
    }
    for (let j = 0; j < seg; j++) {
      if (end) idx.push(base, base + 1 + j, base + 2 + j);
      else idx.push(base, base + 2 + j, base + 1 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * A tube swept along a 3D path. The section is a squared-off ellipse, `a` wide
 * along the `wide` direction and `b` the other way, so a bar can be a flat wing
 * on top and round where the hands wrap it. The section is carried along the
 * path without twisting, so its flat side follows the bends.
 */
export function sweep({ pts, a, b = a, wide = [1, 0, 0], power = 2.6, segs = 140, seg = 28, caps = true }) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)), false, 'centripetal');
  const pos = [], nrm = [], uv = [], idx = [];
  let T0 = curve.getTangentAt(0);
  const B = new V(...wide);
  B.addScaledVector(T0, -B.dot(T0)).normalize();
  const rows = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const T = curve.getTangentAt(t);
    if (i) {
      B.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T0, T));
      B.addScaledVector(T, -B.dot(T)).normalize();
    }
    T0 = T;
    rows.push({ P: curve.getPointAt(t), T, B: B.clone(), C: new V().crossVectors(T, B).normalize() });
  }
  const ring = (i, j) => {
    const { P, B, C } = rows[i];
    const t = i / segs, th = (j / seg) * TAU;
    const wa = sample(a, t), wb = sample(b, t);
    const c = Math.cos(th), s = Math.sin(th);
    const su = Math.sign(c) * Math.pow(Math.abs(c), 2 / power), sv = Math.sign(s) * Math.pow(Math.abs(s), 2 / power);
    const p = P.clone().addScaledVector(B, su * wa).addScaledVector(C, sv * wb);
    const n = B.clone().multiplyScalar(Math.sign(su) * Math.pow(Math.abs(su), power - 1) / wa).addScaledVector(C, Math.sign(sv) * Math.pow(Math.abs(sv), power - 1) / wb).normalize();
    return { p, n };
  };
  for (let i = 0; i <= segs; i++) {
    for (let j = 0; j <= seg; j++) {
      const { p, n } = ring(i, j);
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
      uv.push(i / segs, j / seg);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < seg; j++) {
      const p = i * (seg + 1) + j, q = p + seg + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
  }
  if (caps) {
    for (const end of [0, 1]) {
      const i = end ? segs : 0, base = pos.length / 3, { P, T } = rows[i];
      const n = T.clone().multiplyScalar(end ? 1 : -1);
      pos.push(P.x, P.y, P.z);
      nrm.push(n.x, n.y, n.z);
      uv.push(0.5, 0.5);
      for (let j = 0; j <= seg; j++) {
        const { p } = ring(i, j);
        pos.push(p.x, p.y, p.z);
        nrm.push(n.x, n.y, n.z);
        uv.push(0.5, 0.5);
      }
      for (let j = 0; j < seg; j++) {
        if (end) idx.push(base, base + 1 + j, base + 2 + j);
        else idx.push(base, base + 2 + j, base + 1 + j);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** A thin round rod between two points, as a single mergeable geometry. */
export function rodGeo([ax, ay, az], [bx, by, bz], r, seg = 5) {
  const a = new V(ax, ay, az), b = new V(bx, by, bz);
  const d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true).toNonIndexed();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()));
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

export const profile = (list) => (r) => {
  let i = 0;
  while (i < list.length - 2 && list[i + 1][0] < r) i++;
  const [r0, z0] = list[i], [r1, z1] = list[i + 1];
  return z0 + (z1 - z0) * THREE.MathUtils.clamp((r - r0) / (r1 - r0), 0, 1);
};
// half-thickness against radius
const RIM = [[0.236, 0.0004], [0.2405, 0.0062], [0.256, 0.0112], [0.275, 0.0134], [0.292, 0.0141], [0.307, 0.013], [0.3125, 0.0095]];
const DISC = [[0.026, 0.037], [0.065, 0.03], [0.13, 0.022], [0.236, 0.0148], [0.275, 0.0142], [0.307, 0.013], [0.3125, 0.0095]];

export function revolve(list) {
  const pts = [...list.map(([r, z]) => new THREE.Vector2(r, -z)), ...list.slice().reverse().map(([r, z]) => new THREE.Vector2(r, z))];
  return new THREE.LatheGeometry(pts, 180).rotateX(PI / 2);
}

/** A flat ring lying on a wheel face, carrying printed graphics. */
export function printRing(r0, r1, half, side, R, nr = 10) {
  const na = 200;
  const pos = [], nrm = [], uv = [], idx = [];
  for (let i = 0; i <= nr; i++) {
    const r = r0 + ((r1 - r0) * i) / nr;
    for (let k = 0; k <= na; k++) {
      const a = (k / na) * TAU;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      pos.push(x, y, side * (half(r) + 0.0008));
      nrm.push(0, 0, side);
      const u = (x / R + 1) / 2;
      uv.push(side > 0 ? u : 1 - u, (y / R + 1) / 2);
    }
  }
  for (let i = 0; i < nr; i++) {
    for (let k = 0; k < na; k++) {
      const a = i * (na + 1) + k, b = a + na + 1;
      if (side > 0) idx.push(a, b, b + 1, a, b + 1, a + 1);
      else idx.push(a, b + 1, b, a, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** The three broad blades, flaring into hub and rim. */
function triBlades(phase) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.241, 0, TAU, false);
  const half = (r) => 0.0175 + 0.03 * Math.exp(-(r - 0.05) / 0.026) + 0.037 * Math.exp(-(0.236 - r) / 0.017);
  const edge = (r) => Math.asin(Math.min(0.98, half(r) / r));
  const inner = 0.07, outer = 0.2335;
  for (let k = 0; k < 3; k++) {
    const a0 = phase + (k * TAU) / 3, a1 = a0 + TAU / 3;
    const pts = [];
    const add = (r, a) => pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    for (let i = 0; i <= 30; i++) {
      const r = inner + ((outer - inner) * i) / 30;
      add(r, a0 + edge(r));
    }
    for (let i = 1; i < 24; i++) add(outer, a0 + edge(outer) + ((a1 - a0 - 2 * edge(outer)) * i) / 24);
    for (let i = 30; i >= 0; i--) {
      const r = inner + ((outer - inner) * i) / 30;
      add(r, a1 - edge(r));
    }
    for (let i = 1; i < 10; i++) add(inner - Math.sin((i / 10) * PI) * 0.008, a1 - edge(inner) - ((a1 - a0 - 2 * edge(inner)) * i) / 10);
    shape.holes.push(new THREE.Path(pts));
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.011, bevelThickness: 0.0058, bevelSize: 0.0042, bevelSegments: 5, curveSegments: 120 }).translate(0, 0, -0.0055);
}

function wheel(F, m, [x, y], solid) {
  F.geo(new THREE.TorusGeometry(0.3215, 0.0135, 20, 200), m.rubber, x, y, 0);
  // the seam where the tyre meets the rim
  for (const s of [-1, 1]) F.geo(new THREE.TorusGeometry(0.3115, 0.0016, 6, 200), m.ano, x, y, s * 0.01);
  F.geo(revolve(solid ? DISC : RIM), solid ? m.gloss : m.carbon, x, y, 0);
  if (!solid) F.geo(triBlades(112 * DEG), m.carbon, x, y, 0);
  const half = profile(solid ? DISC : RIM);
  const tyre = (r) => Math.sqrt(Math.max(0, 0.0135 ** 2 - (r - 0.3215) ** 2));
  for (const s of [-1, 1]) {
    F.geo(printRing(0.239, 0.3095, half, s, 0.3125), solid ? m.rear : m.front, x, y, 0);
    F.geo(printRing(0.3155, 0.3285, tyre, s, 0.335), m.tyre, x, y, 0);
  }
  // valve
  F.cyl(m.silver, 0.0032, 0.0032, 0.03, x, y - (solid ? 0.2 : 0.226), solid ? 0.022 : 0, 0, 0, 0, 10);
  F.cyl(m.ano, 0.0042, 0.0042, 0.01, x, y - (solid ? 0.182 : 0.208), solid ? 0.022 : 0, 0, 0, 0, 10);
  // hub
  const wide = solid ? 0.098 : 0.078;
  F.cyl(m.ano, 0.022, 0.022, wide, x, y, 0, PI / 2, 0, 0, 32);
  F.cyl(m.silver, 0.007, 0.007, wide + 0.04, x, y, 0, PI / 2, 0, 0, 16);
  for (const s of [-1, 1]) {
    if (!solid) F.cyl(m.gloss, 0.034, 0.034, 0.008, x, y, s * 0.016, PI / 2, 0, 0, 40);
    F.geo(new THREE.TorusGeometry(0.019, 0.0022, 8, 40), m.silver, x, y, s * (wide / 2));
    F.cyl(m.silver, 0.0125, 0.0125, 0.008, x, y, s * (wide / 2 + 0.014), PI / 2, 0, 0, 6);
    F.cyl(m.steel, 0.0055, 0.0055, 0.006, x, y, s * (wide / 2 + 0.022), PI / 2, 0, 0, 6);
  }
}

export function sprocket(teeth, R, arms = 0) {
  const shape = new THREE.Shape();
  const step = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    [[0, R - 0.0034], [0.3, R + 0.0032], [0.52, R + 0.0032], [0.82, R - 0.0034]].forEach(([f, r], j) => {
      const a = (i + f) * step;
      if (i === 0 && j === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    });
  }
  for (let k = 0; k < arms; k++) {
    const a0 = (k * TAU) / arms + 0.17, a1 = a0 + TAU / arms - 0.34;
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const a = a0 + ((a1 - a0) * i) / 16;
      pts.push(new THREE.Vector2(Math.cos(a) * (R - 0.015), Math.sin(a) * (R - 0.015)));
    }
    for (let i = 16; i >= 0; i--) {
      const a = a0 + 0.17 + ((a1 - a0 - 0.34) * i) / 16;
      pts.push(new THREE.Vector2(Math.cos(a) * 0.037, Math.sin(a) * 0.037));
    }
    shape.holes.push(new THREE.Path(pts));
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.0028, bevelThickness: 0.0006, bevelSize: 0.0005, bevelSegments: 1 }).translate(0, 0, -0.0014);
}

const lineRun = (a, b) => ({ len: Math.hypot(b[0] - a[0], b[1] - a[1]), at: (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] });
const arcRun = (c, r, from, to) => ({ len: r * Math.abs(to - from), at: (t) => [c[0] + Math.cos(from + (to - from) * t) * r, c[1] + Math.sin(from + (to - from) * t) * r] });

/** A real chain: plates and rollers, link by link round both sprockets. */
export function chain(c1, r1, c2, r2) {
  const dx = c2[0] - c1[0], dy = c2[1] - c1[1];
  const D = Math.hypot(dx, dy), base = Math.atan2(dy, dx), open = Math.acos((r1 - r2) / D);
  const top = base + open, bot = base - open;
  const on = (c, r, a) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
  const runs = [lineRun(on(c1, r1, top), on(c2, r2, top)), arcRun(c2, r2, top, bot), lineRun(on(c2, r2, bot), on(c1, r1, bot)), arcRun(c1, r1, bot, top - TAU)];
  return chainFromRuns(runs);
}

/**
 * The same chain round any number of wheels, taken in order. `dir` is +1 where the
 * chain turns anticlockwise round a wheel and -1 where it turns clockwise, which is
 * what makes the S through a derailleur cage.
 */
export function chainAround(wheels) {
  const n = wheels.length;
  const tan = [];
  for (let i = 0; i < n; i++) {
    const A = wheels[i], B = wheels[(i + 1) % n];
    const dx = B.c[0] - A.c[0], dy = B.c[1] - A.c[1];
    const phi = Math.atan2(dy, dx) - Math.asin((B.dir * B.r - A.dir * A.r) / Math.hypot(dx, dy));
    // the left-hand normal of the run, and where it touches each wheel
    const nx = -Math.sin(phi), ny = Math.cos(phi);
    tan.push({ phi, a: [A.c[0] - A.dir * nx * A.r, A.c[1] - A.dir * ny * A.r], b: [B.c[0] - B.dir * nx * B.r, B.c[1] - B.dir * ny * B.r] });
  }
  const runs = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, W = wheels[j];
    const at = (t) => Math.atan2(-W.dir * Math.cos(t.phi), W.dir * Math.sin(t.phi));
    const from = at(tan[i]);
    let to = at(tan[j]);
    if (W.dir > 0) while (to < from) to += TAU;
    else while (to > from) to -= TAU;
    runs.push(lineRun(tan[i].a, tan[i].b), arcRun(W.c, W.r, from, to));
  }
  return chainFromRuns(runs);
}

function chainFromRuns(runs) {
  const total = runs.reduce((a, r) => a + r.len, 0);
  const at = (s) => {
    let d = ((s % total) + total) % total;
    for (const r of runs) {
      if (d <= r.len) return r.at(d / r.len);
      d -= r.len;
    }
    return runs[0].at(0);
  };
  const n = Math.round(total / 0.0127 / 2) * 2, pitch = total / n;
  const outline = new THREE.Shape();
  outline.absarc(pitch / 2, 0, 0.0042, -PI / 2, PI / 2, false);
  outline.absarc(-pitch / 2, 0, 0.0042, PI / 2, PI * 1.5, false);
  const plate = new THREE.ExtrudeGeometry(outline, { depth: 0.001, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.0005);
  const roller = new THREE.CylinderGeometry(0.0036, 0.0036, 0.0068, 8).rotateX(PI / 2).toNonIndexed();
  const pin = new THREE.CylinderGeometry(0.0017, 0.0017, 0.0112, 6).rotateX(PI / 2).toNonIndexed();
  const plates = [], pins = [];
  for (let i = 0; i < n; i++) {
    const a = at(i * pitch), b = at((i + 1) * pitch);
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const s of [-1, 1]) plates.push(plate.clone().rotateZ(angle).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, s * (i % 2 ? 0.0032 : 0.0044)));
    plates.push(roller.clone().translate(a[0], a[1], 0));
    pins.push(pin.clone().translate(a[0], a[1], 0));
  }
  return { links: mergeGeometries(plates, false), pins: mergeGeometries(pins, false) };
}

function drivetrain(F, m) {
  const Z = 0.049;
  const big = 0.0985, small = 0.0325;
  F.geo(sprocket(48, big, 5), m.ano, BB[0], BB[1], Z);
  F.geo(new THREE.TorusGeometry(big - 0.0095, 0.0011, 6, 120), m.silver, BB[0], BB[1], Z + 0.002);
  F.geo(sprocket(16, small), m.silver, RA[0], RA[1], Z);
  F.cyl(m.ano, 0.019, 0.019, 0.012, RA[0], RA[1], Z + 0.006, PI / 2, 0, 0, 6);
  const { links, pins } = chain(RA, small, BB, big);
  F.geo(links, m.steel, 0, 0, Z);
  F.geo(pins, m.silver, 0, 0, Z);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.02;
    F.cyl(m.silver, 0.0048, 0.0048, 0.008, BB[0] + Math.cos(a) * 0.031, BB[1] + Math.sin(a) * 0.031, Z + 0.004, PI / 2, 0, 0, 12);
  }
  cranks(F, m, false);
}

/** Bottom bracket shell, spindle, both crank arms and pedals. */
export function cranks(F, m, clipless) {
  F.cyl(m.carbon, 0.037, 0.037, 0.074, BB[0], BB[1], 0, PI / 2, 0, 0, 40);
  F.cyl(m.ano, 0.026, 0.026, 0.116, BB[0], BB[1], 0, PI / 2, 0, 0, 32);

  const arm = new THREE.Shape();
  arm.moveTo(0, 0.021);
  arm.lineTo(0.17, 0.012);
  arm.absarc(0.17, 0, 0.012, PI / 2, -PI / 2, true);
  arm.lineTo(0, -0.021);
  arm.absarc(0, 0, 0.021, -PI / 2, PI / 2, true);
  const armG = new THREE.ExtrudeGeometry(arm, { depth: 0.008, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 3 }).translate(0, 0, -0.004);
  for (const [s, a] of [[1, -32 * DEG], [-1, 148 * DEG]]) {
    F.geo(armG, m.gloss, BB[0], BB[1], s * 0.069, 0, 0, a);
    F.cyl(m.silver, 0.0095, 0.0095, 0.006, BB[0], BB[1], s * 0.078, PI / 2, 0, 0, 6);
    const px = BB[0] + Math.cos(a) * 0.17, py = BB[1] + Math.sin(a) * 0.17;
    F.cyl(m.silver, 0.0055, 0.0055, 0.05, px, py, s * 0.097, PI / 2, 0, 0, 12);
    F.cyl(m.silver, 0.0085, 0.0085, 0.006, px, py, s * 0.077, PI / 2, 0, 0, 6);
    const z = s * 0.113;
    if (clipless) {
      // a clipless pedal: slim axle, a broad body and the shoe's cleat plate
      F.cyl(m.silver, 0.006, 0.006, 0.05, px, py, z - s * 0.012, PI / 2, 0, 0, 12);
      F.rbox(m.gloss, 0.1, 0.017, 0.056, 0.007, px, py, z + s * 0.012);
      F.rbox(m.ano, 0.086, 0.004, 0.044, 0.002, px, py + 0.0105, z + s * 0.012);
      F.cyl(m.silver, 0.004, 0.004, 0.006, px + 0.032, py, z + s * 0.012, 0, 0, 0, 8);
      continue;
    }
    // pedal: axle housing, two cage plates with teeth, a toe clip and pink strap
    F.cyl(m.ano, 0.01, 0.01, 0.058, px, py, z, PI / 2, 0, 0, 16);
    for (const dx of [-0.031, 0.031]) {
      F.rbox(m.ano, 0.008, 0.017, 0.068, 0.002, px + dx, py, z);
      for (let k = -3; k <= 3; k++) F.box(m.silver, 0.004, 0.004, 0.004, px + dx, py + 0.0105, z + k * 0.0095);
    }
    for (const dz of [-0.03, 0.03]) F.rbox(m.ano, 0.07, 0.012, 0.005, 0.002, px, py, z + dz);
    F.tube(m.steel, [[px + 0.034, py + 0.006, z - 0.018], [px + 0.068, py + 0.016, z - 0.012], [px + 0.07, py + 0.042, z], [px + 0.04, py + 0.05, z]], 0.0022, 20, 6);
    F.tube(m.strap, [[px, py - 0.004, z - 0.032], [px + 0.004, py + 0.046, z - 0.022], [px + 0.004, py + 0.056, z], [px + 0.004, py + 0.046, z + 0.022], [px, py - 0.004, z + 0.032]], 0.0052, 28, 6);
  }
}

let rotorGeo;

/** A 160 mm rotor on the left of a hub, with a flat-mount caliper straddling it. */
export function disc(F, m, [x, y], z, angle) {
  if (!rotorGeo) {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.08, 0, TAU, false);
    const bore = new THREE.Path();
    bore.absarc(0, 0, 0.0525, 0, TAU, true);
    s.holes.push(bore);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU, h = new THREE.Path();
      h.absarc(Math.cos(a) * 0.0665, Math.sin(a) * 0.0665, 0.0034, 0, TAU, true);
      s.holes.push(h);
    }
    rotorGeo = new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.001);
  }
  F.geo(rotorGeo, m.steel, x, y, z);
  // spider, bolts
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3;
    F.box(m.ano, 0.032, 0.0075, 0.003, x + Math.cos(a) * 0.036, y + Math.sin(a) * 0.036, z, 0, 0, a);
    F.cyl(m.silver, 0.0026, 0.0026, 0.004, x + Math.cos(a) * 0.0485, y + Math.sin(a) * 0.0485, z + 0.0015, PI / 2, 0, 0, 6);
  }
  F.cyl(m.ano, 0.02, 0.02, 0.003, x, y, z, PI / 2, 0, 0, 24);
  // caliper
  const cx = x + Math.cos(angle) * 0.073, cy = y + Math.sin(angle) * 0.073;
  F.rbox(m.ano, 0.048, 0.03, 0.028, 0.007, cx, cy, z, 0, 0, angle + PI / 2);
  F.rbox(m.gloss, 0.03, 0.012, 0.03, 0.004, cx + Math.cos(angle) * 0.017, cy + Math.sin(angle) * 0.017, z, 0, 0, angle + PI / 2);
  for (const d of [-0.014, 0.014]) {
    F.cyl(m.silver, 0.0032, 0.0032, 0.006, cx - Math.sin(angle) * d, cy + Math.cos(angle) * d, z - 0.0145, PI / 2, 0, 0, 6);
  }
}

function frameSet(F, m) {
  const tube = (o) => F.geo(aero(o), o.art ? m.painted : m.carbon);
  const rearClear = [RA[0], RA[1], 0.3445];
  // The down tube: dead straight, deep and wide, the same all the way. A straight
  // line between its joints already clears the front tyre.
  tube({ art: 'down', path: [[BB[0] - 0.006, BB[1] + 0.002], [0.346, 0.72]], depth: [0.088, 0.096, 0.096, 0.09], width: [0.07, 0.074, 0.074, 0.064] });
  // The top tube starts low on the seat tube and climbs, thin in the middle,
  // swelling into the head tube.
  tube({ art: 'top', path: [[-0.24, 0.748], [-0.05, 0.764], [0.17, 0.795], [0.318, 0.826]], depth: [0.05, 0.034, 0.04, 0.072], width: [0.034, 0.026, 0.034, 0.056] });
  tube({ art: 'head', path: [[0.3585, 0.676], [0.334, 0.76], [0.3075, 0.852]], depth: [0.078, 0.07, 0.072], width: [0.062, 0.054, 0.056], rings: 24 });
  tube({ art: 'seat', path: [[BB[0] + 0.004, BB[1] - 0.014], [-0.148, 0.455], [-0.204, 0.648], [-0.249, 0.803]], depth: [0.07, 0.092, 0.066, 0.048], width: [0.052, 0.034, 0.03, 0.03], clear: rearClear });
  tube({ path: [[-0.241, 0.768], [-0.299, 0.962]], depth: [0.042, 0.036], width: 0.018, rings: 16, power: 2.8 });
  for (const s of [-1, 1]) {
    tube({ art: 'stay', path: [[RA[0] - 0.004, RA[1]], [-0.355, 0.304], [-0.23, 0.279], [BB[0] - 0.008, BB[1]]], depth: [0.026, 0.028, 0.034, 0.048], width: [0.012, 0.016, 0.018, 0.022], z: [s * 0.058, s * 0.052, s * 0.037, s * 0.027] });
    tube({ path: [[RA[0] - 0.002, RA[1] + 0.002], [-0.372, 0.47], [-0.268, 0.598], [-0.196, 0.668]], depth: [0.022, 0.018, 0.022, 0.044], width: [0.011, 0.012, 0.013, 0.018], z: [s * 0.058, s * 0.044, s * 0.024, s * 0.01] });
    tube({ art: 'fork', path: [[FA[0] + 0.001, FA[1] - 0.008], [0.474, 0.44], [0.415, 0.57], [0.362, 0.69]], depth: [0.024, 0.038, 0.048, 0.062], width: [0.013, 0.017, 0.02, 0.026], z: [s * 0.057, s * 0.052, s * 0.043, s * 0.025] });
    // dropouts
    F.cyl(m.carbon, 0.019, 0.019, 0.011, RA[0], RA[1], s * 0.058, PI / 2, 0, 0, 24);
    F.cyl(m.carbon, 0.016, 0.016, 0.011, FA[0], FA[1], s * 0.057, PI / 2, 0, 0, 24);
  }
  // The fork crown wraps the bottom of the head tube, wide and low, and a swept
  // fillet fills the corner under the top tube so the front is one moulding.
  tube({ path: [[0.376, 0.646], [0.352, 0.708]], depth: [0.072, 0.082], width: [0.092, 0.07], rings: 12 });
  const fillet = new THREE.Shape();
  fillet.moveTo(0.17, 0.792);
  fillet.quadraticCurveTo(0.3, 0.775, 0.322, 0.7);
  fillet.lineTo(0.35, 0.74);
  fillet.lineTo(0.32, 0.84);
  fillet.lineTo(0.17, 0.815);
  const nose = new THREE.ExtrudeGeometry(fillet, { depth: 0.03, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 5, curveSegments: 24 }).translate(0, 0, -0.015);
  F.geo(nose, m.carbon);
  // the hinged cover over the stem clamp, a flat plate with its seam
  F.rbox(m.gloss, 0.05, 0.004, 0.058, 0.0015, 0.31, 0.867, 0, 0, 0, 0.28);
  for (const z of [-0.02, 0.02]) F.cyl(m.silver, 0.0032, 0.0032, 0.003, 0.314, 0.871, z, 0, 0, 0.28, 6);

  // seat clamp: a black collar where the mast leaves the frame
  const lean = 0.288;
  F.rbox(m.ano, 0.056, 0.012, 0.038, 0.004, -0.249, 0.805, 0, 0, 0, lean);
  F.cyl(m.silver, 0.0035, 0.0035, 0.044, -0.274, 0.806, 0, PI / 2, 0, 0, 8);

  // disc brakes, front and rear, on the left
  disc(F, m, FA, -0.0455, 135 * DEG);
  disc(F, m, RA, -0.054, 52 * DEG);
}

function cockpit(F, m) {
  // One piece from head tube to bar: the stem rises out of the frame as a flat
  // wing and runs straight into the bar tops. No spacers, no clamp, no cables.
  F.geo(aero({ path: [[0.282, 0.846], [0.345, 0.868], [0.41, 0.884]], depth: [0.05, 0.032, 0.022], width: [0.074, 0.078, 0.074], rings: 26, power: 2.8 }), m.carbon);
  const half = [[0.405, 0.884, 0], [0.425, 0.886, 0.06], [0.44, 0.884, 0.12], [0.452, 0.88, 0.175], [0.49, 0.876, 0.2], [0.53, 0.872, 0.208],
    [0.57, 0.851, 0.208], [0.585, 0.811, 0.208], [0.57, 0.771, 0.208], [0.53, 0.746, 0.208], [0.47, 0.738, 0.206], [0.4, 0.745, 0.204]];
  const bar = [...half.slice(1).reverse().map(([x, y, z]) => [x, y, -z]), ...half];
  // flat on top, round where the hands wrap it
  const flat = (t) => 1 - THREE.MathUtils.smoothstep(Math.abs(t - 0.5), 0.14, 0.235);
  F.geo(sweep({ pts: bar, wide: [0, 0, 1], a: (t) => 0.0125 + 0.0105 * flat(t), b: (t) => 0.0125 - 0.0042 * flat(t), power: 2.4, segs: 220, seg: 28 }), m.tape);
  for (const s of [-1, 1]) {
    F.cyl(m.silver, 0.0138, 0.0138, 0.006, 0.4, 0.745, s * 0.2, 0, 0, PI / 2, 24);
    // hood and lever
    F.geo(aero({ path: [[0.507, 0.877], [0.55, 0.88], [0.58, 0.893], [0.595, 0.916]], depth: [0.03, 0.042, 0.038, 0.016], width: [0.03, 0.038, 0.03, 0.016], z: s * 0.208, power: 2.4, rings: 26, seg: 24 }), m.leather);
    F.geo(aero({ path: [[0.58, 0.876], [0.603, 0.846], [0.605, 0.802], [0.589, 0.768]], depth: [0.018, 0.014, 0.013, 0.009], width: [0.012, 0.009, 0.009, 0.008], z: s * 0.208, rings: 24, seg: 20 }), m.ano);
    F.cyl(m.silver, 0.004, 0.004, 0.026, 0.585, 0.874, s * 0.208, PI / 2, 0, 0, 10);
  }
}

export function saddle(F, m) {
  F.geo(aero({
    path: [[-0.428, 1.0], [-0.37, 0.989], [-0.28, 0.985], [-0.158, 0.989]],
    depth: [0.012, 0.03, 0.032, 0.027, 0.022, 0.02, 0.012],
    width: [0.07, 0.142, 0.104, 0.056, 0.036, 0.032, 0.012],
    power: 2.3,
  }), m.leather);
  for (const s of [-1, 1]) {
    F.tube(m.silver, [[-0.405, 0.98, s * 0.038], [-0.35, 0.958, s * 0.022], [-0.255, 0.958, s * 0.02], [-0.185, 0.98, s * 0.006]], 0.0035, 30, 8);
    F.cyl(m.silver, 0.0055, 0.0055, 0.006, -0.298, 0.957, s * 0.028, PI / 2, 0, 0, 6);
  }
  F.rbox(m.ano, 0.05, 0.018, 0.048, 0.005, -0.298, 0.957, 0);
  // a pale stitched panel down the middle
  F.tube(m.ano, [[-0.405, 1.012, 0], [-0.34, 1.004, 0], [-0.26, 1.0, 0], [-0.2, 1.0, 0]], 0.0016, 24, 6);
}

/** How far the bike tips over (radians) to rest its saddle on whatever is beside it. */
const LEAN = 0.19;

/**
 * `F` is where the tyres meet the road. The bike rolls about that line towards
 * its left side, so a post at local x -0.383, z -0.313 just meets the saddle.
 */
export function tsunamiBike(W, F) {
  const m = materials();
  const tipped = F.child(0, 0, 0, 0, -LEAN);
  wheel(tipped, m, RA, true);
  wheel(tipped, m, FA, false);
  frameSet(tipped, m);
  drivetrain(tipped, m);
  cockpit(tipped, m);
  saddle(tipped, m);
  // its own little photo shoot: soft white key, pink and blue edges
  W.lights.add({ pos: F.world(0.4, 1.7, 0.95), color: 0xfff1e8, intensity: 2.7, range: 4.4, radius: 0.28 });
  W.lights.add({ pos: F.world(0, 1.45, 0.38), color: 0xe8f0ff, intensity: 0.85, range: 2.4, radius: 0.06, axis: F.dir(1, 0, 0).multiplyScalar(0.75), fog: 0 });
  W.lights.add({ pos: F.world(-0.95, 0.75, 0.55), color: 0xff66ae, intensity: 0.75, range: 2.6, radius: 0.2, fog: 0.2 });
  W.lights.add({ pos: F.world(0.85, 1.35, -0.55), color: 0x9accff, intensity: 0.9, range: 2.8, radius: 0.2, fog: 0.2 });
}

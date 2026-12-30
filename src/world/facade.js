// A second pass over every building: the small things that make a wall read as a
// real one. Window hardware, the stains every sill leaves, vents, ducts, pipe
// runs, meters, cameras, dishes, washing and rooftop plant.
import * as THREE from 'three';
import { std, shared } from '../core/materials.js';
import { mulberry32 } from '../core/utils.js';
import { GOTHIC, MINCHO, fitText } from '../core/canvas.js';
import { rod, leafGeometry } from './props.js';

// its own dice, so the street layout underneath stays exactly as it was
const R = mulberry32(5150);
const rand = (a = 0, b = 1) => a + (b - a) * R();
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(R() * arr.length)];
const chance = (p) => R() < p;

const FLOOR_H = 2.9;
const GROUND_H = 3.3;

function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function texture(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A quad showing one cell of an atlas. */
export function atlasPlane(w, h, i, j, cols, rows, sx = 1, sy = 1) {
  const g = new THREE.PlaneGeometry(w, h, sx, sy);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) {
    uv.setXY(k, (i + uv.getX(k) * 0.98 + 0.01) / cols, 1 - (j + 1 - (uv.getY(k) * 0.98 + 0.01)) / rows);
  }
  return g;
}

// ---- painted sheets ----------------------------------------------------------

/** Dirt as a multiplier: white leaves the wall alone. 4×4 cells. */
function stainSheet() {
  const S = 256;
  const [c, g] = sheet(S * 4, S * 4);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, S * 4, S * 4);
  const cell = (i, j, draw) => {
    g.save();
    g.translate(i * S, j * S);
    g.beginPath();
    g.rect(3, 3, S - 6, S - 6);
    g.clip();
    draw();
    g.restore();
  };
  const run = (x, y0, len, w, rgb, a) => {
    const gr = g.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(0.55, `rgba(${rgb},${a * 0.6})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    const left = [], right = [];
    let px = x;
    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      px += rand(-1.6, 1.6);
      const ww = w * (1 - t * 0.7);
      left.push([px - ww / 2, y0 + len * t]);
      right.unshift([px + ww / 2, y0 + len * t]);
    }
    g.beginPath();
    [...left, ...right].forEach(([a1, b1], k) => (k ? g.lineTo(a1, b1) : g.moveTo(a1, b1)));
    g.fill();
  };
  const bloom = (x, y, r, rgb, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 4; i++) {
    // rain washing dirt off a sill
    cell(i, 0, () => {
      const gr = g.createLinearGradient(0, 0, 0, 80);
      gr.addColorStop(0, 'rgba(40,34,26,0.6)');
      gr.addColorStop(1, 'rgba(40,34,26,0)');
      g.fillStyle = gr;
      g.fillRect(14, 0, S - 28, 80);
      for (let k = 0; k < 42; k++) run(rand(14, S - 14), rand(0, 22), rand(40, 150) * (chance(0.18) ? 1.7 : 1), rand(1.5, 9), '45,36,26', rand(0.2, 0.62));
      for (const x of [24, S - 24]) for (let k = 0; k < 5; k++) run(x + rand(-8, 8), 0, rand(150, 250), rand(3, 11), '28,22,14', rand(0.3, 0.6));
    });
    // rust bleeding from a fixing
    cell(i, 1, () => {
      for (let k = 0; k < 20; k++) run(S / 2 + rand(-18, 18) * (i + 1), rand(4, 30), rand(60, 225), rand(1.5, 10), chance(0.5) ? '150,72,20' : '105,45,12', rand(0.35, 0.85));
      for (let k = 0; k < 70; k++) bloom(S / 2 + rand(-40, 40), rand(8, 40), rand(2, 9), '115,50,10', rand(0.3, 0.9));
    });
    // soot (left two) and green damp (right two)
    cell(i, 2, () => {
      const rgb = i < 2 ? '18,16,14' : '46,56,28';
      for (let k = 0; k < 230; k++) {
        const a = rand(0, 6.28), r = Math.pow(R(), 0.8) * 96;
        bloom(S / 2 + Math.cos(a) * r * 0.8, S / 2 + Math.sin(a) * r, rand(5, 28) * (1 - r / 140), rgb, rand(0.07, 0.25));
      }
      for (let k = 0; k < 12; k++) run(S / 2 + rand(-60, 60), rand(100, 150), rand(40, 100), rand(2, 6), rgb, rand(0.2, 0.45));
    });
  }
  const crack = (x, y, a, len, w) => {
    g.strokeStyle = 'rgba(14,11,9,0.85)';
    g.lineWidth = w;
    for (let k = 0; k < len / 8; k++) {
      const nx = x + Math.cos(a) * 8, ny = y + Math.sin(a) * 8;
      g.lineWidth = w * (1 - (k * 8) / len) + 0.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      x = nx;
      y = ny;
      a += rand(-0.55, 0.55);
      if (w > 1 && chance(0.09)) crack(x, y, a + rand(-1.3, 1.3), len * 0.35, w * 0.55);
    }
  };
  for (let i = 0; i < 2; i++) {
    cell(i, 3, () => {
      crack(S / 2 + rand(-30, 30), 10, Math.PI / 2 + rand(-0.3, 0.3), 240, 3.2);
      crack(S / 2 + rand(-30, 30), S * 0.45, rand(-0.5, 0.5), 110, 2);
    });
  }
  // a patch of newer render, trowelled over something
  cell(2, 3, () => {
    g.fillStyle = 'rgba(105,100,92,0.5)';
    g.beginPath();
    [[40, 56], [128, 44], [214, 62], [206, 138], [220, 196], [120, 188], [36, 204], [50, 126]].forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(40,34,28,0.55)';
    g.lineWidth = 3;
    g.stroke();
    for (let k = 0; k < 90; k++) bloom(rand(40, 210), rand(50, 195), rand(3, 14), '60,52,42', rand(0.1, 0.3));
  });
  // old tape and paste where posters were torn down
  cell(3, 3, () => {
    for (let k = 0; k < 9; k++) {
      g.save();
      g.translate(rand(50, 200), rand(50, 200));
      g.rotate(rand(-0.3, 0.3));
      const w = rand(30, 80), h = rand(30, 90);
      g.fillStyle = `rgba(150,136,104,${rand(0.2, 0.4)})`;
      g.fillRect(-w / 2, -h / 2, w, h);
      g.strokeStyle = 'rgba(60,50,34,0.5)';
      g.lineWidth = 2;
      g.strokeRect(-w / 2, -h / 2, w, h);
      g.fillStyle = 'rgba(80,66,38,0.6)';
      g.fillRect(-w / 2 - 6, -h / 2 - 3, 18, 8);
      g.fillRect(w / 2 - 12, h / 2 - 5, 18, 8);
      g.restore();
    }
  });
  return texture(c, false);
}

/** Cut vinyl stuck inside upstairs windows. 2×8 cells. */
const LETTERS = [
  ['麻雀', '#ffffff', '#c8102e'], ['カラオケ24H', '#ffe14a', '#141414'], ['整体もみほぐし', '#ffffff', '#1f7a4a'], ['BAR蘭', '#ff7ac8', '#2a0a1a'],
  ['占い鑑定', '#efe2ff', '#3a1a6a'], ['テナント募集', '#d0101a', '#f4f1e8'], ['即日ご融資', '#ffffff', '#d0501a'], ['居酒屋2F', '#ffffff', '#8a1010'],
  ['歯科医院', '#1a5ab8', '#f4f6f8'], ['まんが喫茶', '#ffd23f', '#12305a'], ['韓国料理', '#ffffff', '#a01818'], ['法律相談', '#14213d', '#eef0f2'],
  ['雀荘リーチ', '#9affc0', '#0a2a18'], ['美容室HANA', '#ffffff', '#c04a7a'], ['個室サウナ', '#ffffff', '#1a3a4a'], ['朝まで営業', '#d0101a', '#ffe14a'],
];
function letterSheet() {
  const [c, g] = sheet(1024, 1024);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  LETTERS.forEach(([text, fg, bg], k) => {
    const x = (k % 2) * 512, y = Math.floor(k / 2) * 128;
    const chars = [...text];
    if (chars.length <= 5 && k % 3 !== 1) {
      // one pane per character, the way they are stuck up
      const cw = Math.min(104, 480 / chars.length);
      chars.forEach((ch, i) => {
        const cx = x + 256 + (i - (chars.length - 1) / 2) * (cw + 8);
        g.fillStyle = bg;
        g.fillRect(cx - cw / 2, y + 14, cw, 100);
        g.fillStyle = fg;
        g.font = `900 ${Math.min(84, cw * 0.88)}px ${GOTHIC}`;
        g.fillText(ch, cx, y + 68);
      });
    } else {
      g.lineJoin = 'round';
      g.strokeStyle = bg;
      g.lineWidth = 18;
      g.font = `900 80px ${k % 4 === 3 ? MINCHO : GOTHIC}`;
      g.strokeText(text, x + 256, y + 66, 476);
      g.fillStyle = fg;
      g.fillText(text, x + 256, y + 66, 476);
    }
    // scuffs and a peeling corner
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 140; i++) {
      g.globalAlpha = rand(0.3, 1);
      g.fillRect(x + rand(0, 512), y + rand(0, 128), rand(1, 5), rand(1, 3));
    }
    g.restore();
  });
  return texture(c);
}

/** Plates, warnings and slapped-on stickers. 4×4 cells. */
function labelSheet() {
  const S = 128;
  const [c, g] = sheet(S * 4, S * 4);
  const labels = [
    ['高圧危険', '#ffd21a', '#111'], ['禁煙', '#f2f0ea', '#c8101a'], ['駐輪禁止', '#c8141c', '#fff'], ['消火栓', '#b81018', '#fff'],
    ['ガス', '#14589a', '#fff'], ['防犯カメラ', '#f2f0ea', '#14213d'], ['貼紙禁止', '#e8e4d8', '#222'], ['非常口', '#0a8a4a', '#fff'],
    ['送水口', '#a81414', '#f8e8c0'], ['注意', '#ffcc00', '#111'], ['空室あり', '#f4f2ec', '#c8101a'], ['立入禁止', '#f4f2ec', '#c8101a'],
  ];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  labels.forEach(([text, bg, fg], k) => {
    const x = (k % 4) * S, y = Math.floor(k / 4) * S;
    g.fillStyle = bg;
    g.fillRect(x + 4, y + 20, S - 8, S - 40);
    g.strokeStyle = fg;
    g.lineWidth = 3;
    g.strokeRect(x + 10, y + 26, S - 20, S - 52);
    g.fillStyle = fg;
    fitText(g, text, x + S / 2, y + 58, S - 26, 34);
    g.font = `500 11px ${GOTHIC}`;
    g.fillText('新宿区 管理番号 ' + randInt(1000, 9999), x + S / 2, y + 88, S - 24);
  });
  for (let k = 12; k < 16; k++) {
    const x = (k % 4) * S + S / 2, y = 3 * S + S / 2;
    for (let i = 0; i < 5; i++) {
      g.save();
      g.translate(x + rand(-26, 26), y + rand(-26, 26));
      g.rotate(rand(-0.8, 0.8));
      g.fillStyle = `hsl(${rand(0, 360)},${rand(40, 90)}%,${rand(35, 75)}%)`;
      const w = rand(24, 56), h = rand(16, 36);
      if (chance(0.4)) {
        g.beginPath();
        g.ellipse(0, 0, w / 2, w / 2, 0, 0, 7);
        g.fill();
      } else g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle = chance(0.5) ? '#111' : '#fff';
      g.font = `900 ${h * 0.55}px ${GOTHIC}`;
      g.fillText(pick(['ZERO', '零', 'NEKO', '猫', '808', 'RAIN', '夜', 'ACE']), 0, 0, w - 4);
      g.restore();
    }
  }
  // sun-fade and grime over everything that was painted
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${chance(0.7) ? '60,44,26' : '220,215,200'},${rand(0.08, 0.35)})`;
    g.fillRect(rand(0, 512), rand(0, 512), rand(1, 9), rand(1, 22));
  }
  return texture(c);
}

/** Washing: shirt, tee, trousers, towel. 4×1 cells. */
function laundrySheet() {
  const S = 256;
  const [c, g] = sheet(S * 4, S);
  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  const seam = (pts, a = 0.35) => {
    g.strokeStyle = `rgba(0,0,0,${a})`;
    g.lineWidth = 2;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const shirt = [[96, 14], [58, 30], [14, 112], [46, 126], [70, 82], [64, 240], [192, 240], [186, 82], [210, 126], [242, 112], [198, 30], [160, 14], [128, 34]];
  poly(shirt, '#d9dcd8');
  seam([[96, 14], [128, 60], [160, 14]], 0.5);
  seam([[128, 60], [128, 240]]);
  for (let y = 78; y < 232; y += 28) {
    g.fillStyle = '#8a8c88';
    g.beginPath();
    g.arc(134, y, 3.4, 0, 7);
    g.fill();
  }
  seam([[150, 92], [176, 92], [176, 120], [150, 120], [150, 92]]);
  seam([[70, 82], [74, 40]]);
  seam([[186, 82], [182, 40]]);
  g.translate(S, 0);
  poly(shirt, '#2c3348');
  seam([[96, 14], [128, 36], [160, 14]], 0.7);
  seam([[66, 226], [190, 226]]);
  g.fillStyle = '#c7a24a';
  g.font = `900 30px ${GOTHIC}`;
  g.textAlign = 'center';
  g.fillText('零番街', 128, 122);
  g.translate(S, 0);
  poly([[70, 12], [186, 12], [200, 244], [146, 244], [128, 92], [110, 244], [56, 244]], '#454a52');
  seam([[70, 34], [186, 34]], 0.6);
  seam([[128, 34], [128, 92]]);
  seam([[84, 40], [78, 70], [104, 72]]);
  seam([[172, 40], [178, 70], [152, 72]]);
  seam([[92, 40], [82, 236]], 0.2);
  seam([[164, 40], [174, 236]], 0.2);
  g.translate(S, 0);
  poly([[44, 8], [212, 8], [216, 236], [40, 236]], '#b9606a');
  for (const [y, h, f] of [[34, 12, '#e8dccb'], [52, 5, '#e8dccb'], [186, 5, '#e8dccb'], [198, 12, '#e8dccb']]) {
    g.fillStyle = f;
    g.fillRect(42, y, 172, h);
  }
  for (let x = 44; x < 214; x += 7) seam([[x, 236], [x + rand(-3, 3), 250]], 0.4);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // weave and creases
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${chance(0.5) ? '0,0,0' : '255,255,255'},${rand(0.03, 0.11)})`;
    g.fillRect(rand(0, S * 4), rand(0, S), rand(1, 3), rand(2, 14));
  }
  for (let i = 0; i < 44; i++) {
    const x = rand(0, S * 4), w = rand(8, 22);
    const gr = g.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.5, `rgba(0,0,0,${rand(0.12, 0.3)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - w, rand(20, 120), w * 2, rand(60, 180));
  }
  return texture(c);
}

function materials() {
  const stain = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: stainSheet() }, uAnime: shared.uAnime },
    vertexShader: `varying vec2 vUv; varying vec3 vW;
      void main(){ vUv = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uAnime; varying vec2 vUv; varying vec3 vW;
      void main(){
        float k = (1.0 - smoothstep(28.0, 50.0, distance(cameraPosition, vW))) * (1.0 - uAnime); // no stains in anime mode
        gl_FragColor = vec4(mix(vec3(1.0), texture2D(tMap, vUv).rgb, k), 1.0);
      }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  stain.userData.noReflect = true;
  const letters = letterSheet();
  const labels = labelSheet();
  const wash = laundrySheet();
  return {
    stain,
    letter: std({ map: letters, emissiveMap: letters, emissive: 0xffffff, emissiveIntensity: 0.42, alphaTest: 0.5, roughness: 0.3 }, { wet: 0.2, grime: 0.25, ao: 0, detail: 'gloss' }),
    label: std({ map: labels, emissiveMap: labels, emissive: 0xffffff, emissiveIntensity: 0.06, alphaTest: 0.4, roughness: 0.4 }, { wet: 0.4, grime: 0.35, ao: 0, detail: 'plastic' }),
    wash: std({ map: wash, alphaTest: 0.5, roughness: 0.92, side: THREE.DoubleSide }, { wet: 0.1, grime: 0.15, ao: 0, wrap: 0.6, detail: 'cloth' }),
    futon: std({ color: 0x9a8f86, roughness: 0.95, side: THREE.DoubleSide }, { wet: 0.25, grime: 0.4, ao: 0, wrap: 0.5, detail: 'cloth' }),
    galv: std({ color: 0x8d9396, roughness: 0.42, metalness: 0.85 }, { wet: 0.6, grime: 0.7, detail: [0.25, 0.9, 0.55, 1] }),
    rustPipe: std({ color: 0x5a3a26, roughness: 0.6, metalness: 0.55 }, { wet: 0.6, grime: 0.5, detail: [0.9, 1.0, 1.0, 1] }),
    led: std({ color: 0x200000, emissive: 0xff2010, emissiveIntensity: 6 }, { wet: 0, grime: 0, ao: 0, detail: 'none' }),
  };
}

// ---- parts -------------------------------------------------------------------

const domeGeo = new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1);
const dishGeo = new THREE.SphereGeometry(0.42, 24, 6, 0, Math.PI * 2, 0, 0.62).translate(0, -0.42, 0);

function ventCap(W, F, m, x, y, r = 0.075) {
  const M = W.M;
  F.cyl(m.galv, r * 1.3, r * 1.3, 0.012, x, y, 0.007, Math.PI / 2, 0, 0, 20);
  F.cyl(m.galv, r * 0.82, r, 0.06, x, y, 0.04, Math.PI / 2, 0, 0, 18);
  F.geo(domeGeo.clone().scale(r * 1.05, r * 1.05, r * 1.05), M.alu, x, y, 0.07, Math.PI / 2);
  for (let k = -2; k <= 2; k++) F.box(M.plasticBlack, r * 1.35 - Math.abs(k) * r * 0.2, 0.007, 0.006, x, y + k * r * 0.3, 0.071 + (r * 0.55) * (1 - (k * k) / 14));
  for (let k = 0; k < 4; k++) F.box(M.iron, 0.01, 0.01, 0.008, x + Math.cos(k * 1.571 + 0.78) * r * 1.15, y + Math.sin(k * 1.571 + 0.78) * r * 1.15, 0.016);
}

function louvre(W, F, m, x, y, w = 0.34, h = 0.24) {
  F.box(m.galv, w, h, 0.025, x, y, 0.012);
  F.box(W.M.plasticBlack, w - 0.05, h - 0.05, 0.006, x, y, 0.026);
  for (let k = 0; k < 7; k++) F.box(m.galv, w - 0.05, 0.012, 0.035, x, y - h / 2 + 0.045 + (k * (h - 0.09)) / 6, 0.036, 0.6);
}

function camera(W, F, m, x, y) {
  const M = W.M;
  F.box(M.paintWhite, 0.09, 0.11, 0.02, x, y, 0.012);
  rod(F, M.paintWhite, [x, y, 0.02], [x, y - 0.03, 0.17], 0.014, 8);
  const head = F.child(x, y - 0.05, 0.2, rand(-0.6, 0.6), 0.42);
  head.cyl(M.paintWhite, 0.045, 0.045, 0.17, 0, 0, 0.02, Math.PI / 2, 0, 0, 16);
  head.cyl(M.plasticBlack, 0.048, 0.048, 0.03, 0, 0, 0.11, Math.PI / 2, 0, 0, 16);
  head.cyl(M.chrome, 0.022, 0.022, 0.008, 0, 0, 0.128, Math.PI / 2, 0, 0, 14);
  head.box(M.paintWhite, 0.12, 0.008, 0.2, 0, 0.052, 0.045);
  head.sphere(m.led, 0.006, 0.026, -0.02, 0.128, 6, 4);
  F.tube(M.rubber, [[x, y - 0.02, 0.03], [x - 0.1, y - 0.16, 0.02], [x - 0.16, y + 0.1, 0.015]], 0.006, 10, 4);
}

function dish(W, F, x, y) {
  const M = W.M;
  F.box(M.steel, 0.07, 0.12, 0.03, x, y, 0.016);
  rod(F, M.steel, [x, y, 0.02], [x, y + 0.04, 0.2], 0.014, 8);
  const d = F.child(x, y + 0.05, 0.24, rand(-0.7, 0.7), -0.35);
  d.geo(dishGeo, M.paintWhite, 0, 0, 0, -Math.PI / 2);
  d.geo(new THREE.TorusGeometry(0.243, 0.008, 5, 32), M.alu, 0, 0, 0.078);
  rod(d, M.alu, [0, -0.24, 0.08], [0, -0.03, 0.29], 0.006, 6);
  d.cyl(M.plasticWhite, 0.026, 0.02, 0.07, 0, -0.02, 0.31, 1.1, 0, 0, 10);
  F.tube(M.rubber, [[x, y - 0.03, 0.03], [x + 0.18, y - 0.4, 0.02], [x + 0.1, y - 0.9, 0.012]], 0.007, 14, 4);
}

function gasMeters(W, F, m, x, y, n) {
  const M = W.M;
  rod(F, m.galv, [x - 0.1, y + 0.26, 0.07], [x + n * 0.27 - 0.1, y + 0.26, 0.07], 0.022, 8);
  for (let i = 0; i < n; i++) {
    const cx = x + i * 0.27;
    F.rbox(M.paintGray, 0.19, 0.25, 0.13, 0.035, cx, y, 0.085);
    F.rbox(M.paintCream, 0.13, 0.09, 0.012, 0.004, cx, y + 0.035, 0.153);
    F.box(M.plasticBlack, 0.085, 0.026, 0.004, cx, y + 0.05, 0.161);
    for (let k = 0; k < 4; k++) F.box(M.plasticWhite, 0.012, 0.016, 0.002, cx - 0.027 + k * 0.018, y + 0.05, 0.164);
    F.geo(atlasPlane(0.1, 0.1, 0, 1, 4, 4), m.label, cx, y - 0.055, 0.153);
    for (const s of [-1, 1]) {
      rod(F, m.galv, [cx + s * 0.055, y + 0.12, 0.08], [cx + s * 0.055, y + (s > 0 ? 0.26 : 0.17), 0.07], 0.015, 8);
      F.cyl(M.copper, 0.023, 0.023, 0.025, cx + s * 0.055, y + 0.145, 0.08, 0, 0, 0, 8);
    }
    rod(F, m.rustPipe, [cx - 0.055, y - 0.12, 0.08], [cx - 0.055, y - 0.42, 0.04], 0.014, 8);
  }
}

function junction(W, F, m, x, y) {
  const M = W.M;
  const w = rand(0.14, 0.32), h = rand(0.16, 0.38);
  F.rbox(pick([M.paintGray, M.paintCream, m.galv]), w, h, 0.09, 0.012, x, y, 0.05);
  F.box(M.steel, w - 0.03, h - 0.03, 0.006, x, y, 0.098);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) F.cyl(M.iron, 0.007, 0.007, 0.008, x + sx * (w / 2 - 0.028), y + sy * (h / 2 - 0.028), 0.103, Math.PI / 2, 0, 0, 6);
  F.box(M.chrome, 0.012, 0.045, 0.012, x + w / 2 - 0.035, y, 0.106);
  F.geo(atlasPlane(Math.min(w, 0.14), Math.min(w, 0.14), pick([0, 1]), pick([0, 2]), 4, 4), m.label, x - 0.01, y, 0.104);
  const n = randInt(1, 3);
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + ((i + 1) * w) / (n + 1);
    const up = chance(0.5) ? 1 : -1;
    const len = rand(0.3, 1.4);
    F.tube(pick([M.rubber, M.alu, M.plasticBlack]), [[px, y + (up * h) / 2, 0.05], [px, y + up * (h / 2 + len * 0.6), 0.025], [px + rand(-0.25, 0.25), y + up * (h / 2 + len), 0.02]], rand(0.007, 0.014), 14, 5);
  }
  if (chance(0.4)) F.geo(atlasPlane(0.18, rand(0.4, 0.8), randInt(0, 3), 1, 4, 4), m.stain, x, y - h / 2 - 0.3, 0.004);
}

/** Parallel risers with clamps, couplings and the odd valve. */
function risers(W, F, m, x, y0, y1) {
  const M = W.M;
  const n = randInt(2, 4);
  const radii = [];
  for (let i = 0; i < n; i++) radii.push(rand(0.014, 0.036));
  for (let i = 0; i < n; i++) {
    const px = x + (i - (n - 1) / 2) * 0.085;
    const top = y1 - rand(0, 2.2);
    const mat = pick([m.galv, m.rustPipe, M.paintGray, M.paintCream, M.copper]);
    rod(F, mat, [px, y0, 0.065], [px, top, 0.065], radii[i], 10);
    F.tube(mat, [[px, top - 0.02, 0.065], [px, top + 0.06, 0.05], [px, top + 0.08, -0.02]], radii[i], 8, 8);
    for (let y = y0 + rand(0.4, 1.4); y < top - 0.3; y += rand(1.2, 2.4)) F.cyl(mat, radii[i] * 1.35, radii[i] * 1.35, 0.07, px, y, 0.065, 0, 0, 0, 10);
    if (chance(0.45)) {
      const vy = rand(y0 + 0.3, Math.max(y0 + 0.4, top - 0.5));
      F.cyl(m.rustPipe, radii[i] * 1.5, radii[i] * 1.5, 0.09, px, vy, 0.065, 0, 0, 0, 10);
      rod(F, M.steel, [px, vy, 0.065], [px, vy, 0.15], 0.008, 6);
      F.geo(new THREE.TorusGeometry(0.038, 0.007, 6, 18), chance(0.5) ? M.paintRed : M.paintYellow, px, vy, 0.152);
      for (let k = 0; k < 3; k++) F.box(M.steel, 0.07, 0.006, 0.006, px, vy, 0.152, 0, 0, k * 1.047);
    }
  }
  for (let y = y0 + 0.35; y < y1 - 2.2; y += 0.95) {
    F.box(M.steel, n * 0.085 + 0.07, 0.028, 0.018, x, y, 0.1);
    for (const s of [-1, 1]) F.box(M.iron, 0.02, 0.045, 0.09, x + s * (n * 0.043 + 0.025), y, 0.05);
    if (chance(0.28)) F.geo(atlasPlane(n * 0.1, rand(0.4, 0.9), randInt(0, 3), 1, 4, 4), m.stain, x, y - 0.3, 0.005);
  }
}

/** Kitchen exhaust: square galvanised duct from the shop up past the roof. */
function duct(W, F, m, x, top) {
  const M = W.M;
  F.box(m.galv, 0.3, 0.28, 0.4, x, GROUND_H - 0.02, 0.17);
  for (let y = GROUND_H + 0.12; y < top; y += 0.92) {
    const h = Math.min(0.92, top - y);
    F.box(m.galv, 0.28, h, 0.2, x, y + h / 2, 0.27);
    F.box(m.galv, 0.33, 0.026, 0.25, x, y + 0.013, 0.27);
    for (const bx of [-0.15, -0.05, 0.05, 0.15]) F.box(M.iron, 0.016, 0.04, 0.012, x + bx, y + 0.013, 0.4);
    F.box(M.steel, 0.008, h - 0.08, 0.006, x - 0.06, y + h / 2, 0.373, 0, 0, 0.28);
    F.box(M.steel, 0.008, h - 0.08, 0.006, x - 0.06, y + h / 2, 0.374, 0, 0, -0.28);
    F.box(M.iron, 0.42, 0.03, 0.03, x, y + h * 0.55, 0.37);
    for (const s of [-1, 1]) F.box(M.iron, 0.025, 0.03, 0.38, x + s * 0.2, y + h * 0.55, 0.19);
  }
  F.box(m.galv, 0.44, 0.05, 0.38, x, top + 0.2, 0.27);
  F.box(m.galv, 0.3, 0.16, 0.22, x, top + 0.09, 0.27);
  F.geo(atlasPlane(0.8, 1.5, randInt(0, 1), 2, 4, 4), m.stain, x, GROUND_H + 0.7, 0.005);
}

function hanging(W, F, m, x, y, z, width) {
  const M = W.M;
  rod(F, M.alu, [x - width / 2, y, z], [x + width / 2, y, z], 0.012, 8);
  let px = x - width / 2 + 0.2;
  while (px < x + width / 2 - 0.15) {
    const k = randInt(0, 3);
    const s = rand(0.5, 0.68);
    const g = atlasPlane(s, s, k, 0, 4, 1, 12, 12);
    const p = g.attributes.position;
    const phase = rand(0, 6);
    for (let i = 0; i < p.count; i++) {
      const hang = 0.5 - p.getY(i) / s;
      p.setZ(i, (Math.sin(p.getX(i) * 23 + phase) * 0.022 + Math.sin(p.getY(i) * 11 + p.getX(i) * 9 + phase) * 0.012) * Math.max(0, hang));
    }
    g.computeVertexNormals();
    F.geo(g, m.wash, px, y - s / 2 + 0.012, z, 0, rand(-0.2, 0.2), rand(-0.04, 0.04));
    F.geo(new THREE.TorusGeometry(0.025, 0.003, 4, 10, 4.7), M.alu, px, y + 0.016, z, 0, 1.57, -0.7);
    for (const d of [-0.07, 0.07]) F.box(pick([M.plasticBlue, M.plasticRed, M.plasticWhite]), 0.014, 0.045, 0.02, px + d, y - 0.012, z + 0.008);
    px += s * rand(0.62, 0.85);
  }
}

/** A quilt thrown over a railing to air. */
function futon(F, m, x, railY, z, w) {
  const profile = [[-0.5, -0.1], [-0.16, -0.065], [0.03, -0.05], [0.06, 0], [0.035, 0.055], [-0.2, 0.08], [-0.66, 0.1]];
  const curve = new THREE.CatmullRomCurve3(profile.map(([y, d]) => new THREE.Vector3(0, y, d)));
  const g = new THREE.PlaneGeometry(w, 1, 24, 30);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), t = p.getY(i) + 0.5;
    const q = curve.getPoint(t);
    const quilt = Math.abs(Math.sin(u * 19)) * Math.abs(Math.sin(t * 17)) * 0.022;
    p.setXYZ(i, u + Math.sin(t * 9) * 0.012, q.y + Math.sin(u * 7) * 0.012, q.z + (q.z > 0 ? quilt : -quilt));
  }
  g.computeVertexNormals();
  F.geo(g, m.futon, x, railY, z);
}

function condenser(W, F, m, x, y, z) {
  const M = W.M;
  F.rbox(M.paintCream, 0.86, 0.66, 0.36, 0.025, x, y + 0.4, z);
  F.cyl(M.plasticBlack, 0.25, 0.25, 0.02, x - 0.12, y + 0.4, z + 0.182, Math.PI / 2, 0, 0, 24);
  for (const r of [0.08, 0.15, 0.22, 0.265]) F.geo(new THREE.TorusGeometry(r, 0.006, 4, 28), M.alu, x - 0.12, y + 0.4, z + 0.2);
  for (let k = 0; k < 8; k++) F.box(M.iron, 0.22, 0.016, 0.012, x + 0.28, y + 0.16 + k * 0.065, z + 0.185);
  for (const s of [-1, 1]) F.box(M.iron, 0.06, 0.08, 0.5, x + s * 0.33, y + 0.04, z);
  F.tube(M.paintWhite, [[x + 0.43, y + 0.22, z], [x + 0.6, y + 0.1, z - 0.1], [x + 0.62, y + 0.04, z - 0.8]], 0.03, 12, 7);
}

// ---- one building ------------------------------------------------------------

function dress(W, m, b) {
  const { F, width, H, floors, nWin, bay, winW, winH, sill, balcony, escape, signSide } = b;
  const M = W.M;
  const sash = pick([M.alu, M.alu, M.paintDark, M.copper]);
  const decal = (i, j, w, h, x, y, z = 0.004) => F.geo(atlasPlane(w, h, i, j, 4, 4), m.stain, x, y, z);
  const hasDuct = !escape && !balcony && chance(0.55);
  const ductX = -signSide * (width / 2 - 0.25);

  for (let f = 0; f < floors; f++) {
    const y0 = GROUND_H + f * FLOOR_H;
    const header = FLOOR_H - sill - winH;
    for (let i = 0; i < nWin; i++) {
      const x = -width / 2 + (i + 0.5) * bay;
      const cy = y0 + sill + winH / 2;
      // two sliding leaves, one running behind the other
      const leaf = winW / 2 + 0.02;
      for (const [s, z] of [[-1, -0.172], [1, -0.188]]) {
        const lx = x + s * (winW / 4 - 0.01);
        F.box(sash, leaf, 0.03, 0.014, lx, cy + winH / 2 - 0.045, z);
        F.box(sash, leaf, 0.045, 0.014, lx, cy - winH / 2 + 0.048, z);
        F.box(sash, 0.028, winH - 0.06, 0.014, lx - leaf / 2 + 0.014, cy, z);
        F.box(sash, 0.028, winH - 0.06, 0.014, lx + leaf / 2 - 0.014, cy, z);
        F.box(M.rubber, leaf - 0.056, 0.007, 0.006, lx, cy + winH / 2 - 0.064, z + 0.006);
      }
      F.box(M.plasticBlack, 0.016, 0.075, 0.018, x - 0.018, cy - 0.05, -0.158);
      F.box(M.chrome, 0.045, 0.012, 0.012, x - 0.004, cy - 0.02, -0.152);
      // pressed-metal sill with turned-up ends and a drip lip
      F.box(M.alu, winW + 0.2, 0.012, 0.085, x, cy - winH / 2 - 0.036, 0.036, 0.14);
      F.box(M.alu, winW + 0.2, 0.024, 0.007, x, cy - winH / 2 - 0.053, 0.077);
      for (const s of [-1, 1]) {
        F.box(M.alu, 0.012, 0.045, 0.09, x + s * (winW / 2 + 0.105), cy - winH / 2 - 0.03, 0.036);
        for (const k of [-0.36, 0, 0.36]) F.cyl(M.steel, 0.007, 0.007, 0.006, x + s * (winW / 2), cy + k * winH, -0.11, Math.PI / 2, 0, 0, 6);
      }
      F.box(M.concreteDark, winW + 0.16, 0.035, 0.055, x, cy + winH / 2 + 0.05, 0.027);
      if (chance(0.82)) {
        const h = rand(0.45, 0.76);
        decal(randInt(0, 3), 0, winW + 0.24, h, x, cy - winH / 2 - 0.055 - h / 2);
      }

      const extra = R();
      if (extra < 0.2 && f < 3) {
        const k = randInt(0, 15);
        const w = winW * 0.94;
        F.geo(atlasPlane(w, w / 4, k % 2, k >> 1, 2, 8), m.letter, x, cy + rand(-0.12, 0.24) * winH, -0.15);
      } else if (extra < 0.3) {
        for (let k = 0; k < randInt(1, 3); k++) {
          const s = rand(0.18, 0.3);
          F.geo(atlasPlane(s, s, randInt(0, 3), randInt(1, 3), 4, 4), m.label, x + rand(-0.35, 0.35) * winW, cy + rand(-0.35, 0.2) * winH, -0.152 + k * 0.001);
        }
      } else if (extra < 0.37) {
        // extractor fan let into one pane
        const fx = x + winW * 0.24, fy = cy + winH * 0.24;
        F.rbox(M.paintCream, 0.34, 0.34, 0.12, 0.02, fx, fy, -0.12);
        for (let k = 0; k < 7; k++) F.box(M.paintGray, 0.28, 0.015, 0.04, fx, fy - 0.12 + k * 0.04, -0.052, 0.55);
        decal(1, 2, 0.55, 0.8, fx, cy - winH / 2 - 0.3, 0.006);
      } else if (extra < 0.45 && !balcony && f < floors - 1) {
        const y = cy - winH * 0.1;
        for (const s of [-1, 1]) {
          rod(F, M.steel, [x + s * (winW / 2 + 0.06), y + 0.1, 0], [x + s * (winW / 2 + 0.06), y, 0.34], 0.01, 6);
          rod(F, M.steel, [x + s * (winW / 2 + 0.06), y - 0.14, 0], [x + s * (winW / 2 + 0.06), y, 0.34], 0.008, 6);
        }
        hanging(W, F, m, x, y, 0.34, winW + 0.2);
      } else if (extra < 0.5 && !balcony) {
        // window box gone to seed
        const y = cy - winH / 2 + 0.02;
        F.rbox(M.copper, winW * 0.8, 0.11, 0.14, 0.015, x, y, 0.09);
        for (let k = 0; k < 70; k++) {
          const s = rand(0.5, 1.1);
          F.geo(leafGeometry().clone().scale(s, s, s), M.leaf, x + rand(-0.4, 0.4) * winW, y + rand(0.04, 0.2), rand(0.04, 0.17), rand(-1, 0.7), rand(0, 6.3), rand(-1, 1));
        }
      }
    }

    // vents between the openings
    for (let i = 0; i <= nWin; i++) {
      if (!chance(0.32)) continue;
      const x = Math.max(-width / 2 + 0.22, Math.min(width / 2 - 0.22, -width / 2 + i * bay + rand(-0.12, 0.12)));
      const y = y0 + sill + winH + header * rand(0.35, 0.7);
      if (chance(0.7)) ventCap(W, F, m, x, y, rand(0.055, 0.085));
      else louvre(W, F, m, x, y, rand(0.26, 0.4), Math.min(header - 0.1, rand(0.18, 0.28)));
      decal(randInt(0, 1), 2, rand(0.3, 0.55), rand(0.5, 0.95), x, y - rand(0.25, 0.4), 0.0055);
    }
    // age: cracks, patches and paste marks on the solid bands
    for (let k = 0; k < randInt(2, 5); k++) {
      const s = Math.min(header - 0.04, rand(0.28, 0.62));
      if (s < 0.2) continue;
      const kind = R();
      const [ci, cj] = kind < 0.45 ? [randInt(0, 1), 3] : kind < 0.62 ? [2, 3] : kind < 0.74 ? [3, 3] : [randInt(0, 3), 2];
      decal(ci, cj, s * rand(0.8, 1.8), s, rand(-width / 2 + 0.6, width / 2 - 0.6), y0 + sill + winH + header / 2, 0.003 + k * 0.0003);
    }
    // grime hanging under the ledge
    if (f > 0) {
      const n = Math.ceil(width / 1.7);
      for (let k = 0; k < n; k++) decal(randInt(0, 3), 0, width / n, rand(0.14, Math.min(0.34, FLOOR_H - sill - winH)), -width / 2 + ((k + 0.5) * width) / n, y0 - 0.19, 0.0035);
    }
    // dentil joints and the ledge's metal capping
    F.box(m.galv, width + 0.04, 0.014, 0.2, 0, y0 + 0.082, 0.056);
    for (let x = -width / 2 + 0.9; x < width / 2 - 0.3; x += 0.9) F.box(M.rubber, 0.012, 0.115, 0.012, x, y0 + 0.02, 0.141);
    if (f < 2 && chance(0.3)) {
      for (let x = -width / 2 + 0.1; x < width / 2 - 0.1; x += 0.055) rod(F, M.steel, [x, y0 + 0.09, 0.11], [x + rand(-0.025, 0.025), y0 + rand(0.15, 0.19), 0.11 + rand(-0.035, 0.035)], 0.0018, 3);
    }

    if (balcony && f < floors - 1) {
      const y = y0 + 0.07;
      const lx = rand(-width / 2 + 1.2, width / 2 - 1.2);
      for (const s of [-1, 1]) rod(F, M.steel, [lx + s * 0.9, y0 + 2.25, -0.02], [lx + s * 0.9, y0 + 1.95, 0.45], 0.012, 6);
      hanging(W, F, m, lx, y0 + 1.95, 0.45, 1.9);
      if (chance(0.55)) futon(F, m, rand(-width / 2 + 0.7, width / 2 - 0.7), y0 + 1.1, 0.62, rand(0.8, 1.15));
      for (let k = 0; k < randInt(2, 5); k++) {
        const px = rand(-width / 2 + 0.3, width / 2 - 0.3);
        const r = rand(0.07, 0.12);
        F.cyl(pick([M.copper, M.plasticBlack, M.plasticWhite]), r, r * 0.75, r * 1.6, px, y + r * 0.8, 0.4, 0, 0, 0, 12);
        for (let j = 0; j < 36; j++) {
          const s = rand(0.5, 1.3);
          F.geo(leafGeometry().clone().scale(s, s, s), M.leaf, px + rand(-r, r) * 1.4, y + r * 1.7 + rand(0, 0.22), 0.4 + rand(-r, r), rand(-1, 0.7), rand(0, 6.3), rand(-1, 1));
        }
      }
      // escape partition with its warning plate
      const px = rand(-width / 4, width / 4);
      F.box(M.paintCream, 0.035, 1.9, 0.6, px, y + 0.98, 0.31);
      F.geo(atlasPlane(0.3, 0.3, 3, 1, 4, 4), m.label, px + 0.02, y + 1.2, 0.34, 0, Math.PI / 2);
    }
  }

  const top = GROUND_H + floors * FLOOR_H;
  if (hasDuct) duct(W, F, m, ductX, H + 0.5);
  if (chance(0.8)) risers(W, F, m, signSide * (width / 2 - 0.24), GROUND_H + 0.1, top);
  if (!hasDuct && !escape && chance(0.6)) risers(W, F, m, ductX, GROUND_H + 0.1, top - rand(1, 4));
  if (chance(0.65)) gasMeters(W, F, m, rand(-width / 2 + 0.5, width / 2 - 1.3), GROUND_H + 0.46, randInt(2, 4));
  const free = () => {
    const s = chance(0.5) ? 1 : -1;
    return [s * rand(width * 0.12, width / 2 - 0.55), GROUND_H + randInt(0, floors - 1) * FLOOR_H + sill + winH + (FLOOR_H - sill - winH) * 0.5];
  };
  for (let k = 0; k < randInt(2, 5); k++) {
    const [x] = free();
    const bayX = -width / 2 + randInt(1, Math.max(1, nWin - 1)) * bay;
    junction(W, F, m, nWin > 1 ? bayX + rand(-0.06, 0.06) : x, GROUND_H + rand(0.35, floors * FLOOR_H - 0.7));
  }
  for (let k = 0; k < randInt(1, 2); k++) camera(W, F, m, rand(-width / 2 + 0.4, width / 2 - 0.4), GROUND_H + rand(0.22, 0.5));
  for (let k = 0; k < randInt(0, 2); k++) dish(W, F, ...free());
  // cable runs stapled across the front, with spare coiled up
  for (let k = 0; k < 3; k++) {
    const y = GROUND_H + randInt(0, floors - 1) * FLOOR_H + rand(0.12, 0.3);
    const sag = rand(0.01, 0.05);
    for (let j = 0; j < 3; j++) {
      const pts = [];
      for (let s = 0; s <= 12; s++) pts.push([-width / 2 + (s / 12) * width, y + j * 0.022 - (s % 2) * sag * rand(0.5, 1.5), 0.16 + j * 0.006]);
      F.tube(j === 1 ? M.plasticWhite : M.rubber, pts, 0.006, 48, 4);
    }
    for (let x = -width / 2 + 0.4; x < width / 2; x += width / 6) F.box(M.steel, 0.018, 0.085, 0.02, x, y + 0.02, 0.165);
    if (chance(0.5)) {
      const cx = rand(-width / 3, width / 3);
      for (let j = 0; j < 4; j++) F.geo(new THREE.TorusGeometry(0.13 + j * 0.007, 0.006, 4, 26), M.rubber, cx + j * 0.008, y - 0.11 - j * 0.006, 0.17 + j * 0.006, 0, 0, 0);
    }
  }
  // stickers at the height a hand can reach, on the ends of the shop fronts
  for (const s of [-1, 1]) {
    for (let k = 0; k < randInt(1, 4); k++) {
      const q = rand(0.12, 0.24);
      F.geo(atlasPlane(q, q, randInt(0, 3), randInt(0, 3), 4, 4), m.label, s * (width / 2 - 0.12 + rand(-0.05, 0.03)), rand(0.9, 2.3), 0.015 + k * 0.001, 0, 0, rand(-0.3, 0.3));
    }
  }

  // roof edge: plant crowding the parapet
  let rx = -width / 2 + rand(0.7, 1.6);
  while (rx < width / 2 - 0.7) {
    const kind = R();
    if (kind < 0.45) condenser(W, F, m, rx, H + 0.34, -0.85);
    else if (kind < 0.65) {
      // flue with a rain cap
      const h = rand(0.9, 1.8);
      rod(F, m.galv, [rx, H, -0.5], [rx, H + h, -0.5], 0.09, 14);
      F.cyl(m.galv, 0.02, 0.17, 0.09, rx, H + h + 0.12, -0.5, 0, 0, 0, 14);
      for (let k = 0; k < 3; k++) F.cyl(M.iron, 0.098, 0.098, 0.025, rx, H + 0.3 + (k * (h - 0.3)) / 3, -0.5, 0, 0, 0, 14);
    } else if (kind < 0.8) {
      // sector antennas on a mast
      const h = rand(1.8, 2.8);
      rod(F, M.steel, [rx, H, -0.35], [rx, H + h, -0.35], 0.035, 8);
      for (const s of [-1, 0, 1]) F.rbox(M.paintWhite, 0.11, 0.8, 0.06, 0.02, rx + s * 0.17, H + h - 0.35, -0.3 + (s ? -0.06 : 0.02), 0, s * 0.6);
    }
    rx += rand(1.2, 2.3);
  }
  // gutter pipe along the parapet and lamps on arms
  rod(F, m.galv, [-width / 2, H + 0.12, 0.07], [width / 2, H + 0.12, 0.07], 0.04, 8);
  for (let x = -width / 2 + 0.6; x < width / 2 - 0.3; x += rand(1.6, 2.6)) {
    F.box(M.steel, 0.05, 0.1, 0.12, x, H + 0.12, 0.06);
    decal(randInt(0, 3), 1, 0.3, rand(0.4, 0.9), x, H - 0.42, 0.006);
  }
}

export function dressFacades(W) {
  const m = materials();
  for (const b of W.facades || []) dress(W, m, b);
}

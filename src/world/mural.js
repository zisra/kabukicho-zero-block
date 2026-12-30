// The big one: a calico the length of a shopfront, painted across a shutter
// that never goes up any more, in honour of the strays. Ordinary wall paint.
import * as THREE from 'three';
import { std } from '../core/materials.js';
import { mulberry32 } from '../core/utils.js';
import { toTexture } from '../core/canvas.js';
import { rod } from './props.js';

const rnd = mulberry32(9090);
const between = (a, b) => a + (b - a) * rnd();
const TAU = Math.PI * 2;

const W_PX = 2304, H_PX = 800;
const LINE = '#14121a', WHITE = '#ece4d4', ORANGE = '#d27a28', BLACK = '#2a2422', PINK = '#d9878a';

function path(g, start, curves) {
  g.beginPath();
  g.moveTo(...start);
  for (const c of curves) (c.length === 6 ? g.bezierCurveTo(...c) : c.length === 4 ? g.quadraticCurveTo(...c) : g.lineTo(...c));
}

/** An irregular patch of colour. */
function blob(g, x, y, rx, ry, color) {
  const n = 14;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, k = between(0.76, 1.2);
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
  });
  g.beginPath();
  g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n];
    g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  });
  g.fillStyle = color;
  g.fill();
}

/** Short brush strokes that follow the lie of the fur. */
function fur(g, x, y, rx, ry, count, angle) {
  g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const px = x + between(-rx, rx), py = y + between(-ry, ry);
    const a = angle(px, py) + between(-0.2, 0.2), len = between(12, 34);
    g.strokeStyle = rnd() > 0.5 ? 'rgba(255,250,235,0.28)' : 'rgba(40,20,10,0.17)';
    g.lineWidth = between(2, 4.5);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
    g.stroke();
  }
}

function outline(g, width = 16) {
  g.lineWidth = width;
  g.strokeStyle = LINE;
  g.lineJoin = 'round';
  g.stroke();
}

function scenery(g) {
  const sky = g.createLinearGradient(0, 0, 0, H_PX);
  sky.addColorStop(0, '#162340');
  sky.addColorStop(1, '#25446a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W_PX, H_PX);
  for (let i = 0; i < 420; i++) blob(g, between(0, W_PX), between(0, H_PX), between(20, 110), between(10, 40), rnd() > 0.5 ? 'rgba(80,120,170,0.07)' : 'rgba(5,8,20,0.09)');
  // a low red sun behind the head
  g.fillStyle = '#bf3b28';
  g.beginPath();
  g.arc(640, 370, 345, 0, TAU);
  g.fill();
  g.strokeStyle = '#e0713f';
  g.lineWidth = 16;
  g.beginPath();
  g.arc(640, 370, 316, 0, TAU);
  g.stroke();
  // rows of waves
  for (let row = 0; row < 6; row++) {
    const y = 600 + row * 48;
    for (let x = (row % 2) * 70 - 40; x < W_PX + 80; x += 140) {
      g.fillStyle = '#1d4b70';
      g.beginPath();
      g.arc(x, y + 40, 78, Math.PI, 0);
      g.fill();
      [72, 52, 32, 13].forEach((r, i) => {
        g.strokeStyle = i % 2 ? '#6fa6bd' : '#cfe0dc';
        g.lineWidth = i ? 7 : 9;
        g.beginPath();
        g.arc(x, y + 40, r, Math.PI, 0);
        g.stroke();
      });
    }
  }
  // blossom on the wind
  for (let i = 0; i < 90; i++) {
    g.save();
    g.translate(between(1000, W_PX - 40), between(30, 520));
    g.rotate(between(0, TAU));
    const s = between(9, 21);
    g.fillStyle = rnd() > 0.35 ? '#e9a3b8' : '#f6d3dc';
    path(g, [0, -s], [[s, -s * 0.8, s * 0.7, s * 0.6, 0, s], [-s * 0.7, s * 0.6, -s, -s * 0.8, -s * 0.15, -s * 0.95], [0, -s * 0.6]]);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#efe6d2';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 190px "Hiragino Mincho ProN", "Yu Mincho", serif';
  g.strokeStyle = LINE;
  g.lineWidth = 22;
  g.lineJoin = 'round';
  [['夜', 150], ['猫', 355]].forEach(([ch, y]) => {
    g.strokeText(ch, 2180, y);
    g.fillText(ch, 2180, y);
  });
}

function tail(g) {
  const draw = () => path(g, [1660, 660], [[1900, 760, 2040, 660, 1985, 500], [1930, 350, 1790, 330, 1850, 220], [1885, 160, 1960, 165, 1975, 205]]);
  g.lineCap = 'round';
  draw();
  g.strokeStyle = LINE;
  g.lineWidth = 152;
  g.stroke();
  draw();
  g.strokeStyle = ORANGE;
  g.lineWidth = 122;
  g.stroke();
  g.save();
  g.lineCap = 'butt';
  g.setLineDash([46, 108]);
  draw();
  g.strokeStyle = BLACK;
  g.lineWidth = 122;
  g.stroke();
  g.restore();
}

function body(g) {
  const shape = () => {
    path(g, [720, 330], [[960, 215, 1390, 225, 1610, 405], [1800, 520, 1850, 690, 1700, 765], [1500, 815, 900, 810, 600, 775], [430, 720, 440, 560, 520, 480]]);
    g.closePath();
  };
  shape();
  g.fillStyle = WHITE;
  g.fill();
  g.save();
  shape();
  g.clip();
  blob(g, 1010, 300, 200, 160, BLACK);
  blob(g, 1430, 370, 260, 190, ORANGE);
  blob(g, 1780, 690, 150, 130, BLACK);
  blob(g, 1110, 700, 130, 80, ORANGE);
  fur(g, 1150, 520, 700, 320, 1300, (x, y) => 0.25 + (y - 420) / 600);
  const shade = g.createLinearGradient(0, 480, 0, 800);
  shade.addColorStop(0, 'rgba(30,20,60,0)');
  shade.addColorStop(1, 'rgba(30,20,60,0.42)');
  g.fillStyle = shade;
  g.fillRect(380, 200, 1550, 640);
  g.restore();
  shape();
  outline(g);
  // the folded hind leg and its paw
  path(g, [1330, 750], [[1350, 540, 1520, 430, 1660, 500], [1760, 560, 1765, 660, 1700, 720]]);
  outline(g, 12);
  paw(g, 1400, 748, 135, 46);
}

function paw(g, x, y, rx, ry) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fillStyle = WHITE;
  g.fill();
  outline(g, 12);
  for (const k of [-0.4, 0, 0.4]) {
    path(g, [x + rx * k - 10, y + ry * 0.92], [[x + rx * k - 18, y + ry * 0.35, x + rx * k + 4, y + ry * 0.12]]);
    outline(g, 8);
  }
}

function ear(g, a, tip, b, color) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  path(g, a, [[a[0] - 8, (a[1] + tip[1]) / 2, ...tip], [(tip[0] + b[0]) / 2 + 12, (tip[1] + b[1]) / 2 - 18, ...b]]);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  outline(g);
  const toward = (p, k) => [mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k];
  path(g, toward(a, 0.58), [toward(tip, 0.74), toward(b, 0.58)]);
  g.closePath();
  g.fillStyle = PINK;
  g.fill();
  g.strokeStyle = '#f4ead8';
  g.lineWidth = 5;
  for (let i = 0; i < 9; i++) {
    const [x, y] = toward(a, between(0.1, 0.5));
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + between(0, 25), y - between(25, 50), ...toward(tip, between(0.2, 0.55)));
    g.stroke();
  }
}

function head(g) {
  ear(g, [385, 300], [392, 42], [590, 175], BLACK);
  ear(g, [690, 170], [905, 40], [900, 305], ORANGE);
  const shape = () => {
    g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * TAU;
      // tufted cheeks
      const cheek = Math.sin(a) > 0.05 && Math.sin(a) < 0.75;
      const k = cheek ? (i % 4 === 0 ? 1.12 : i % 4 === 2 ? 1.0 : 1.04) : 1;
      g.lineTo(645 + Math.cos(a) * 290 * k, 385 + Math.sin(a) * 248 * (cheek ? 0.5 + k * 0.5 : 1));
    }
    g.closePath();
  };
  shape();
  g.fillStyle = WHITE;
  g.fill();
  g.save();
  shape();
  g.clip();
  blob(g, 830, 235, 215, 190, ORANGE);
  blob(g, 420, 235, 175, 150, BLACK);
  g.strokeStyle = '#8a4a14';
  g.lineCap = 'round';
  for (const [x, len, w] of [[600, 85, 17], [650, 115, 22], [702, 85, 17]]) {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, 148);
    g.quadraticCurveTo(x + 4, 148 + len * 0.6, x - 2, 148 + len);
    g.stroke();
  }
  fur(g, 645, 385, 300, 260, 650, (x, y) => Math.atan2(y - 480, x - 645));
  g.restore();
  shape();
  outline(g);

  for (const [x, side] of [[515, -1], [775, 1]]) {
    const y = 368;
    const eye = () => {
      path(g, [x - 88 * side, y + 16], [[x - 20 * side, y - 90, x + 90 * side, y - 22], [x + 14 * side, y + 76, x - 88 * side, y + 16]]);
      g.closePath();
    };
    const iris = g.createRadialGradient(x, y, 6, x, y, 90);
    iris.addColorStop(0, '#f7dc3c');
    iris.addColorStop(0.6, '#d3b72a');
    iris.addColorStop(1, '#5d8a2a');
    eye();
    g.fillStyle = iris;
    g.fill();
    g.save();
    eye();
    g.clip();
    g.fillStyle = '#0b0a0c';
    g.beginPath();
    g.ellipse(x, y - 2, 21, 58, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#fffdf4';
    for (const [dx, dy, r] of [[24, -22, 15], [-17, 20, 7]]) {
      g.beginPath();
      g.arc(x + dx, y + dy, r, 0, TAU);
      g.fill();
    }
    g.restore();
    eye();
    outline(g, 15);
  }

  for (const k of [-1, 1]) {
    g.beginPath();
    g.ellipse(645 + k * 50, 515, 68, 50, 0, 0, TAU);
    g.fillStyle = '#f7f1e4';
    g.fill();
  }
  path(g, [603, 464], [[645, 446, 687, 464], [668, 497, 645, 504], [622, 497, 603, 464]]);
  g.fillStyle = PINK;
  g.fill();
  outline(g, 9);
  g.lineCap = 'round';
  path(g, [645, 504], [[645, 534]]);
  outline(g, 10);
  for (const k of [-1, 1]) {
    path(g, [645, 534], [[645 + k * 22, 566, 645 + k * 74, 540]]);
    outline(g, 10);
    g.fillStyle = LINE;
    for (const [dx, dy] of [[45, 500], [66, 512], [48, 522], [84, 496]]) {
      g.beginPath();
      g.arc(645 + k * dx, dy, 4.5, 0, TAU);
      g.fill();
    }
  }

  // collar and bell
  path(g, [432, 575], [[645, 700, 862, 575]]);
  g.strokeStyle = LINE;
  g.lineWidth = 58;
  g.stroke();
  g.strokeStyle = '#bd2630';
  g.lineWidth = 38;
  g.stroke();
  const bell = g.createRadialGradient(630, 655, 4, 645, 670, 52);
  bell.addColorStop(0, '#ffe9a0');
  bell.addColorStop(1, '#b77c16');
  g.beginPath();
  g.arc(645, 672, 45, 0, TAU);
  g.fillStyle = bell;
  g.fill();
  outline(g, 10);
  path(g, [606, 678], [[684, 678]]);
  outline(g, 9);
  path(g, [645, 680], [[645, 710]]);
  outline(g, 9);

  // whiskers last, over everything
  for (const k of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      path(g, [645 + k * 82, 494 + j * 15], [[645 + k * 260, 450 + j * 30, 645 + k * (440 - j * 16), 440 + j * 62]]);
      g.strokeStyle = 'rgba(20,18,26,0.75)';
      g.lineWidth = 9;
      g.stroke();
      g.strokeStyle = '#fbf6ea';
      g.lineWidth = 5;
      g.stroke();
    }
  }
}

/** Years on the street: slats, rain streaks, splashed grime, flakes gone. */
function age(g) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (let y = 27; y < H_PX; y += 27) {
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.fillRect(0, y, W_PX, 4);
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(0, y + 4, W_PX, 3);
  }
  for (let i = 0; i < 150; i++) {
    const x = between(0, W_PX), y = between(-40, H_PX * 0.5), len = between(80, 460);
    const streak = g.createLinearGradient(0, y, 0, y + len);
    streak.addColorStop(0, 'rgba(18,14,10,0)');
    streak.addColorStop(0.3, `rgba(18,14,10,${between(0.05, 0.2)})`);
    streak.addColorStop(1, 'rgba(18,14,10,0)');
    g.fillStyle = streak;
    g.fillRect(x, y, between(3, 14), len);
  }
  const splash = g.createLinearGradient(0, H_PX - 170, 0, H_PX);
  splash.addColorStop(0, 'rgba(45,34,22,0)');
  splash.addColorStop(1, 'rgba(45,34,22,0.6)');
  g.fillStyle = splash;
  g.fillRect(0, H_PX - 170, W_PX, 170);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 4200; i++) {
    g.globalAlpha = between(0.3, 1);
    g.fillRect(between(0, W_PX), between(0, H_PX), between(1, 5), between(1, 3));
  }
  g.globalAlpha = 0.75;
  for (let i = 0; i < 26; i++) blob(g, between(0, W_PX), rnd() > 0.5 ? between(0, 60) : between(640, H_PX), between(8, 38), between(5, 18), '#000');
  g.restore();
}

function artwork() {
  const c = document.createElement('canvas');
  c.width = W_PX;
  c.height = H_PX;
  const g = c.getContext('2d');
  scenery(g);
  tail(g);
  body(g);
  paw(g, 440, 745, 118, 52);
  paw(g, 880, 752, 118, 52);
  head(g);
  g.fillStyle = '#efe6d2';
  g.font = '700 46px "Hiragino Mincho ProN", "Yu Mincho", serif';
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText('零番街の猫へ  2026', W_PX - 40, H_PX - 56);
  age(g);
  return toTexture(c);
}

/** The corrugations, so light catches each slat under the paint. */
function slats() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = H_PX;
  const g = c.getContext('2d');
  for (let y = 0; y < H_PX; y++) {
    const k = (y % 27) / 27;
    const v = Math.round(k < 0.2 ? 40 + k * 900 : 220 - (k - 0.2) * 60);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(0, y, 4, 1);
  }
  return toTexture(c, { srgb: false });
}

export function mural(W, F, width) {
  const M = W.M;
  const paint = std({ map: artwork(), bumpMap: slats(), bumpScale: 2.2, transparent: true, depthWrite: false, roughness: 0.52, polygonOffset: true, polygonOffsetFactor: -2 }, { wet: 0.3, grime: 0.18, ao: 0.2 });
  F.object(W.scene, new THREE.Mesh(new THREE.PlaneGeometry(width - 0.08, 2.5), paint), 0, 1.27, -0.111);
  // two gooseneck lamps bolted above it
  for (const x of [-2.2, 1.55]) {
    rod(F, M.iron, [x, 2.84, 0.1], [x, 3.08, 0.24], 0.014);
    rod(F, M.iron, [x, 3.08, 0.24], [x, 3.0, 0.6], 0.014);
    F.cyl(M.iron, 0.04, 0.12, 0.11, x, 2.955, 0.61, -0.45, 0, 0, 20);
    F.cyl(M.glowSoft, 0.075, 0.075, 0.012, x, 2.897, 0.636, -0.45, 0, 0, 20);
    W.lights.add({ pos: F.world(x, 2.72, 0.7), color: 0xffe9cc, intensity: 1.7, range: 4.4, radius: 0.12 });
  }
}

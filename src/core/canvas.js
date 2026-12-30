// Hand-painted signage, posters, machines and cloth, drawn to canvas.
// All names are fictional.
import * as THREE from 'three';
import { rng, rand, randInt, pick, chance } from './utils.js';

export const GOTHIC = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",sans-serif';
export const MARU = '"Hiragino Maru Gothic ProN","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
export const MINCHO = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP",serif';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(w));
  c.height = Math.max(8, Math.round(h));
  return [c, c.getContext('2d')];
}

export function toTexture(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const ROTATE = new Set(['ー', '〜', '～', '-', '(', ')', '（', '）', '「', '」', '→']);

export function fitText(g, text, cx, cy, maxW, size, font = GOTHIC, weight = 800) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${weight} ${size}px ${font}`;
  const w = g.measureText(text).width;
  g.save();
  g.translate(cx, cy);
  if (w > maxW) g.scale(maxW / w, 1);
  g.fillText(text, 0, 0);
  g.restore();
}

export function vText(g, text, cx, top, bottom, size, font = GOTHIC, weight = 800, stroke = false) {
  const chars = [...text];
  const step = Math.min((bottom - top) / chars.length, size * 1.14);
  const s = Math.min(size, step * 0.96);
  const start = (top + bottom) / 2 - (step * chars.length) / 2 + step / 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${weight} ${s}px ${font}`;
  chars.forEach((ch, i) => {
    g.save();
    g.translate(cx, start + i * step);
    if (ROTATE.has(ch)) g.rotate(Math.PI / 2);
    if (stroke) g.strokeText(ch, 0, 0);
    g.fillText(ch, 0, 0);
    g.restore();
  });
}

/** Rain streaks, grime, dead insects, sun fade. */
export function weather(g, w, h, amount = 1) {
  g.save();
  for (let i = 0; i < 14 * amount; i++) {
    const x = rand(0, w), y = chance(0.5) ? rand(0, h) : pick([rand(0, h * 0.12), rand(h * 0.85, h)]);
    const r = rand(0.05, 0.35) * Math.min(w, h);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(38,28,16,${rand(0.08, 0.26) * amount})`);
    gr.addColorStop(1, 'rgba(38,28,16,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < w * 0.09 * amount; i++) {
    const x = rand(0, w), y = chance(0.7) ? 0 : rand(0, h * 0.7);
    const len = rand(0.1, 0.8) * h;
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(30,22,12,${rand(0.05, 0.22)})`);
    gr.addColorStop(1, 'rgba(30,22,12,0)');
    g.fillStyle = gr;
    g.fillRect(x, y, rand(0.5, 3.5), len);
  }
  for (let i = 0; i < w * h * 0.0009 * amount; i++) {
    g.fillStyle = `rgba(${randInt(10, 60)},${randInt(10, 45)},${randInt(5, 30)},${rand(0.15, 0.6)})`;
    g.fillRect(rand(0, w), rand(0, h), rand(0.5, 2.2), rand(0.5, 2.2));
  }
  const e = Math.min(w, h) * 0.09;
  for (const [x0, y0, x1, y1] of [[0, 0, 0, e], [0, h, 0, h - e], [0, 0, e, 0], [w, 0, w - e, 0]]) {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, `rgba(20,14,8,${0.45 * amount})`);
    gr.addColorStop(1, 'rgba(20,14,8,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}

/** Uneven fluorescent backlight behind acrylic. */
function backlight(g, w, h, vertical) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  const gr = vertical ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#9a9a9a');
  gr.addColorStop(0.28, '#ffffff');
  gr.addColorStop(0.5, '#d8d8d8');
  gr.addColorStop(0.72, '#ffffff');
  gr.addColorStop(1, '#909090');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  if (chance(0.45)) {
    const y = rand(0, h);
    const r = g.createRadialGradient(w / 2, y, 0, w / 2, y, Math.max(w, h) * 0.3);
    r.addColorStop(0, 'rgba(110,100,90,1)');
    r.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}

export const SIGN_STYLES = [
  { bg: '#f2ede0', fg: '#c4101c', accent: '#14100e' },
  { bg: '#c9111b', fg: '#fff6e8', accent: '#ffd84a' },
  { bg: '#ffd21f', fg: '#161008', accent: '#d0121a' },
  { bg: '#0c0b10', fg: '#ffcf63', accent: '#ff3b4e', mincho: true },
  { bg: '#1238a8', fg: '#ffffff', accent: '#6ff0ff' },
  { bg: '#f6f4ee', fg: '#131a6e', accent: '#e8442a' },
  { bg: '#d11f77', fg: '#ffffff', accent: '#ffe6f4' },
  { bg: '#0f5f45', fg: '#f4ffe9', accent: '#ffe05a', mincho: true },
  { bg: '#101014', fg: '#7df4ff', accent: '#ff58c8' },
  { bg: '#f4f1e6', fg: '#101010', accent: '#c9111b', mincho: true },
];

/**
 * Backlit acrylic signboard. wm/hm are metres; returns {texture, color} where
 * color is the average light it throws.
 */
export function lightbox({ wm, hm, text, sub = '', tag = '', style, ppm = 300, wear = 0.8 }) {
  const s = style || pick(SIGN_STYLES);
  const scale = Math.min(ppm, 1400 / Math.max(wm, hm));
  const [c, g] = canvas(wm * scale, hm * scale);
  const w = c.width, h = c.height;
  const vertical = h > w * 1.35;
  const font = s.mincho ? MINCHO : GOTHIC;
  g.fillStyle = s.bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = s.accent;
  g.lineWidth = Math.min(w, h) * 0.028;
  g.strokeRect(g.lineWidth * 1.6, g.lineWidth * 1.6, w - g.lineWidth * 3.2, h - g.lineWidth * 3.2);
  if (vertical) {
    let top = h * 0.035, bottom = h * 0.965;
    if (tag) {
      g.fillStyle = s.accent;
      g.fillRect(w * 0.1, top, w * 0.8, w * 0.46);
      g.fillStyle = s.bg;
      fitText(g, tag, w / 2, top + w * 0.24, w * 0.7, w * 0.32, GOTHIC, 900);
      top += w * 0.52;
    }
    g.fillStyle = s.fg;
    if (sub) {
      vText(g, text, w * 0.62, top, bottom, w * 0.62, font, 900);
      g.fillStyle = s.accent;
      vText(g, sub, w * 0.17, top + h * 0.04, bottom - h * 0.1, w * 0.2, GOTHIC, 700);
    } else {
      vText(g, text, w * 0.5, top, bottom, w * 0.76, font, 900);
    }
  } else {
    g.fillStyle = s.fg;
    const hasSub = sub || tag;
    fitText(g, text, w / 2, h * (hasSub ? 0.4 : 0.53), w * 0.9, h * (hasSub ? 0.56 : 0.72), font, 900);
    if (hasSub) {
      g.fillStyle = s.accent;
      fitText(g, sub || tag, w / 2, h * 0.8, w * 0.86, h * 0.2, GOTHIC, 700);
    }
  }
  backlight(g, w, h, vertical);
  weather(g, w, h, wear);
  return { texture: toTexture(c), color: new THREE.Color(isDark(s.bg) ? s.fg : s.bg) };
}

function isDark(hex) {
  const c = new THREE.Color(hex);
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 < 0.03;
}

/** Glowing glass tubing on a transparent ground. */
export function neon({ wm, hm, text, color = '#ff2fa0', sub = '', subColor = '#53e8ff', ppm = 300, font = MARU, frame = true }) {
  const [c, g] = canvas(wm * ppm, hm * ppm);
  const w = c.width, h = c.height;
  const vertical = h > w * 1.35;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const draw = (col, lw, blur, alpha) => {
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = col;
    g.fillStyle = 'rgba(0,0,0,0)';
    g.shadowColor = color;
    g.shadowBlur = blur;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const u = Math.min(w, h);
    if (vertical) vText(g, text, w / 2, h * 0.08, h * 0.92, w * 0.62, font, 600, true);
    else {
      const fs = h * (sub ? 0.44 : 0.6);
      g.font = `600 ${fs}px ${font}`;
      const tw = g.measureText(text).width;
      g.translate(w / 2, h * (sub ? 0.4 : 0.52));
      if (tw > w * 0.86) g.scale((w * 0.86) / tw, 1);
      g.strokeText(text, 0, 0);
    }
    g.restore();
    if (sub && !vertical) {
      g.save();
      g.globalAlpha = alpha;
      g.strokeStyle = col === color ? subColor : col;
      g.shadowColor = subColor;
      g.shadowBlur = blur;
      g.lineWidth = lw * 0.55;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `600 ${h * 0.17}px ${font}`;
      g.strokeText(sub, w / 2, h * 0.76);
      g.restore();
    }
    if (frame) {
      g.save();
      g.globalAlpha = alpha;
      g.strokeStyle = col === color ? subColor : col;
      g.shadowColor = subColor;
      g.shadowBlur = blur;
      g.lineWidth = lw * 0.8;
      g.beginPath();
      g.roundRect(u * 0.05, u * 0.05, w - u * 0.1, h - u * 0.1, u * 0.12);
      g.stroke();
      g.restore();
    }
  };
  const u = Math.min(w, h);
  draw(color, u * 0.05, u * 0.18, 0.55);
  draw(color, u * 0.03, u * 0.07, 1);
  draw('#fff4fb', u * 0.01, u * 0.02, 0.95);
  return toTexture(c);
}

export function poster() {
  const [c, g] = canvas(256, 362);
  const kind = randInt(0, 5);
  if (kind === 0) {
    // host club: silhouettes under spotlights
    const gr = g.createLinearGradient(0, 0, 0, 362);
    gr.addColorStop(0, pick(['#2a0838', '#08152e', '#33060f']));
    gr.addColorStop(1, '#050305');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 362);
    for (let i = 0; i < 3; i++) {
      const x = 50 + i * 78 + rand(-8, 8), y = 150 + (i === 1 ? -14 : 12);
      const sp = g.createRadialGradient(x, y - 40, 4, x, y, 100);
      sp.addColorStop(0, 'rgba(255,220,190,.55)');
      sp.addColorStop(1, 'rgba(255,220,190,0)');
      g.fillStyle = sp;
      g.fillRect(x - 100, y - 130, 200, 230);
      g.fillStyle = '#0b070a';
      g.beginPath();
      g.ellipse(x, y - 30, 21, 28, rand(-0.2, 0.2), 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(x - 46, y + 110);
      g.quadraticCurveTo(x - 38, y - 2, x, y);
      g.quadraticCurveTo(x + 38, y - 2, x + 46, y + 110);
      g.fill();
      g.beginPath();
      g.ellipse(x + rand(-8, 8), y - 48, 27, 17, rand(-0.6, 0.6), 0, 7);
      g.fill();
    }
    g.fillStyle = '#f7d98a';
    fitText(g, pick(['CLUB 帝', 'CLUB ROYAL', '冬月グループ', 'AXIS -極-']), 128, 40, 230, 44, MINCHO);
    g.fillStyle = '#fff';
    fitText(g, pick(['年間売上No.1', '新人キャスト募集', '初回¥1,000', '本日営業中']), 128, 305, 230, 34);
    g.fillStyle = '#ff5fa8';
    fitText(g, '歌舞伎町零番街 5F', 128, 342, 220, 18);
  } else if (kind === 1) {
    g.fillStyle = '#f2e24a';
    g.fillRect(0, 0, 256, 362);
    g.fillStyle = '#c40d14';
    g.fillRect(0, 0, 256, 84);
    g.fillStyle = '#fff';
    fitText(g, '急募', 128, 44, 230, 62, GOTHIC, 900);
    g.fillStyle = '#111';
    fitText(g, 'アルバイト', 128, 132, 230, 50, GOTHIC, 900);
    fitText(g, '時給 ¥2,400〜', 128, 196, 230, 36);
    fitText(g, '未経験OK・日払い可', 128, 244, 230, 22);
    g.fillStyle = '#c40d14';
    fitText(g, '☎ 03-0000-0000', 128, 312, 230, 28);
  } else if (kind === 2) {
    g.fillStyle = '#e9e4d6';
    g.fillRect(0, 0, 256, 362);
    g.fillStyle = '#b3121b';
    vText(g, '貼紙禁止', 170, 20, 340, 76, MINCHO);
    g.fillStyle = '#222';
    vText(g, '新宿零番街商店会', 62, 40, 320, 28, MINCHO, 500);
  } else if (kind === 3) {
    const hue = randInt(0, 360);
    g.fillStyle = `hsl(${hue},75%,45%)`;
    g.fillRect(0, 0, 256, 362);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `hsla(${hue + randInt(40, 220)},85%,${randInt(40, 70)}%,.55)`;
      g.beginPath();
      g.arc(rand(0, 256), rand(40, 260), rand(10, 80), 0, 7);
      g.fill();
    }
    g.fillStyle = '#fff';
    fitText(g, pick(['電脳祭', 'NEON RAVE', '夜行性', '零 -ZERO-']), 128, 130, 236, 84, GOTHIC, 900);
    g.fillStyle = '#0a0a0a';
    g.fillRect(0, 270, 256, 92);
    g.fillStyle = '#fff';
    fitText(g, '12.31 SAT  OPEN 23:00', 128, 296, 230, 22);
    fitText(g, 'LIVE HOUSE 地下室 B2F', 128, 332, 230, 20);
  } else if (kind === 4) {
    g.fillStyle = '#f4f2ec';
    g.fillRect(0, 0, 256, 362);
    g.fillStyle = '#12357a';
    g.fillRect(0, 0, 256, 70);
    g.fillStyle = '#fff';
    fitText(g, '防犯カメラ', 128, 36, 236, 40, GOTHIC, 900);
    g.strokeStyle = '#c4101c';
    g.lineWidth = 14;
    g.beginPath();
    g.arc(128, 180, 66, 0, 7);
    g.stroke();
    g.fillStyle = '#222';
    g.fillRect(96, 160, 56, 34);
    g.beginPath();
    g.moveTo(152, 170);
    g.lineTo(176, 158);
    g.lineTo(176, 198);
    g.lineTo(152, 186);
    g.fill();
    fitText(g, '２４時間作動中', 128, 296, 230, 30, GOTHIC, 900);
    fitText(g, '新宿零番街警察署', 128, 336, 230, 20);
  } else {
    g.fillStyle = '#100a0c';
    g.fillRect(0, 0, 256, 362);
    g.fillStyle = '#d6b15e';
    vText(g, pick(['地酒と炉端', '深夜食堂', '秘密の酒場', '熟成焼肉']), 156, 24, 338, 62, MINCHO);
    g.fillStyle = '#e8e0d0';
    vText(g, '朝五時まで営業', 54, 60, 310, 26, MINCHO, 500);
  }
  // creases, tears, wet cockling
  for (let i = 0; i < 9; i++) {
    g.strokeStyle = `rgba(${chance(0.5) ? '255,255,255' : '0,0,0'},${rand(0.05, 0.2)})`;
    g.lineWidth = rand(0.5, 2.5);
    g.beginPath();
    g.moveTo(rand(0, 256), rand(0, 362));
    g.lineTo(rand(0, 256), rand(0, 362));
    g.stroke();
  }
  weather(g, 256, 362, 1.2);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < randInt(1, 4); i++) {
    const cx = chance(0.5) ? 0 : 256, cy = rand(0, 362);
    g.beginPath();
    g.moveTo(cx, cy);
    for (let k = 0; k < 7; k++) g.lineTo(cx + (cx ? -1 : 1) * rand(0, 52), cy + k * rand(3, 14));
    g.lineTo(cx, cy + 90);
    g.fill();
  }
  return toTexture(c);
}

export function graffiti(w = 512, h = 256) {
  const [c, g] = canvas(w, h);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let t = 0; t < randInt(3, 6); t++) {
    const col = pick(['#e9e9e9', '#101010', '#d8344a', '#3fb6c9', '#c9b23f', '#8f58c9']);
    g.strokeStyle = col;
    g.lineWidth = rand(3, 9);
    g.globalAlpha = rand(0.55, 0.92);
    let x = rand(30, w * 0.7), y = rand(h * 0.25, h * 0.75);
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < randInt(5, 11); i++) {
      const nx = x + rand(-26, 66), ny = Math.min(h - 20, Math.max(20, y + rand(-60, 60)));
      g.bezierCurveTo(x + rand(-50, 50), y + rand(-60, 60), nx + rand(-40, 40), ny + rand(-50, 50), nx, ny);
      x = nx;
      y = ny;
    }
    g.stroke();
    g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const dx = x - rand(0, 120), dy = y + rand(-20, 20);
      g.beginPath();
      g.moveTo(dx, dy);
      g.lineTo(dx, dy + rand(15, 80));
      g.stroke();
    }
  }
  g.globalAlpha = 0.85;
  g.fillStyle = pick(['#f0f0f0', '#ff3d7f', '#35e0c0']);
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(rand(-0.15, 0.15));
  g.font = `italic 900 ${h * 0.34}px ${GOTHIC}`;
  g.textAlign = 'center';
  g.strokeStyle = '#111';
  g.lineWidth = 8;
  const word = pick(['夜猫', 'ZERO', '零番', 'NEKO', '雨', 'KAOS']);
  g.strokeText(word, 0, 0);
  g.fillText(word, 0, 0);
  g.restore();
  // overspray + flaking
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) {
    g.globalAlpha = rand(0.2, 0.9);
    g.fillRect(rand(0, w), rand(0, h), rand(1, 4), rand(1, 3));
  }
  return toTexture(c);
}

export function vendingFront(theme) {
  const W = 512, H = 920;
  const [c, g] = canvas(W, H);
  const [e, eg] = canvas(W, H);
  g.fillStyle = theme.body;
  g.fillRect(0, 0, W, H);
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, W, H);
  // display window
  const grd = g.createLinearGradient(0, 40, 0, 590);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(0.5, '#e8eef2');
  grd.addColorStop(1, '#cfd8de');
  g.fillStyle = grd;
  g.fillRect(28, 80, W - 56, 500);
  g.fillStyle = theme.accent;
  g.fillRect(28, 22, W - 56, 48);
  g.fillStyle = '#fff';
  fitText(g, theme.name, W / 2, 47, W - 100, 34, GOTHIC, 900);
  const drinks = ['#2f7d32', '#c62828', '#f9a825', '#1565c0', '#6d4c41', '#eeeeee', '#ef6c00', '#00897b', '#222222', '#8e24aa'];
  for (let row = 0; row < 3; row++) {
    const base = 218 + row * 164;
    for (let i = 0; i < 7; i++) {
      const x = 44 + i * 61.5;
      const can = row === 2 ? chance(0.8) : chance(0.2);
      const col = pick(drinks);
      const bw = can ? 40 : 38, bh = can ? 74 : 112;
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.beginPath();
      g.ellipse(x + 24, base, 24, 5, 0, 0, 7);
      g.fill();
      g.fillStyle = can ? col : 'rgba(190,150,90,.85)';
      if (!can && chance(0.4)) g.fillStyle = 'rgba(210,235,245,.95)';
      g.beginPath();
      if (can) g.roundRect(x + 4, base - bh, bw, bh, 6);
      else {
        g.roundRect(x + 5, base - bh * 0.72, bw, bh * 0.72, 8);
        g.roundRect(x + 15, base - bh, bw - 20, bh * 0.34, 4);
      }
      g.fill();
      if (!can) {
        g.fillStyle = col;
        g.fillRect(x + 5, base - bh * 0.5, bw, bh * 0.28);
        g.fillStyle = pick(drinks);
        g.fillRect(x + 15, base - bh - 6, bw - 20, 10);
      }
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.save();
      g.translate(x + 24, base - bh * (can ? 0.5 : 0.36));
      g.font = `900 13px ${GOTHIC}`;
      g.textAlign = 'center';
      g.fillText(pick(['緑茶', '珈琲', '天然水', '麦茶', 'COLA', '檸檬', 'ココア', '烏龍']), 0, 4);
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fillRect(x + 9, base - bh * (can ? 0.92 : 0.68), 6, bh * (can ? 0.82 : 0.6));
      const hot = row === 2 && i > 3;
      g.fillStyle = hot ? '#d32f2f' : '#1976d2';
      g.fillRect(x + 2, base + 8, 46, 16);
      g.fillStyle = '#fff';
      g.font = `700 11px ${GOTHIC}`;
      g.textAlign = 'center';
      g.fillText(hot ? 'あったか〜い' : 'つめた〜い', x + 25, base + 20, 44);
      g.fillStyle = '#111';
      g.font = `800 15px ${GOTHIC}`;
      g.fillText(`¥${pick([110, 130, 140, 160, 180])}`, x + 25, base + 41);
      g.fillStyle = hot ? '#ff6b4a' : '#4ab8ff';
      g.fillRect(x + 12, base + 47, 26, 8);
    }
  }
  eg.drawImage(c, 28, 80, W - 56, 500, 28, 80, W - 56, 500);
  eg.drawImage(c, 28, 22, W - 56, 48, 28, 22, W - 56, 48);
  // controls
  g.fillStyle = '#c9ccce';
  g.fillRect(330, 610, 150, 150);
  g.fillStyle = '#111';
  g.fillRect(345, 628, 80, 30);
  g.fillRect(445, 630, 10, 40);
  g.fillRect(345, 680, 120, 14);
  g.fillStyle = '#7dff9a';
  g.font = `800 22px monospace`;
  g.textAlign = 'left';
  g.fillText('¥ 000', 350, 651);
  eg.fillStyle = '#7dff9a';
  eg.font = g.font;
  eg.fillText('¥ 000', 350, 651);
  g.fillStyle = theme.accent;
  g.fillRect(32, 612, 270, 150);
  g.fillStyle = '#fff';
  fitText(g, theme.promo, 167, 668, 250, 50, GOTHIC, 900);
  fitText(g, 'ICカード対応', 167, 725, 240, 24);
  eg.globalAlpha = 0.6;
  eg.drawImage(c, 32, 612, 270, 150, 32, 612, 270, 150);
  eg.globalAlpha = 1;
  g.fillStyle = '#0c0c0c';
  g.fillRect(60, 790, W - 120, 84);
  g.fillStyle = '#2c2c2c';
  g.fillRect(70, 798, W - 140, 20);
  for (let i = 0; i < 7; i++) {
    g.save();
    g.translate(rand(40, W - 60), rand(600, 780));
    g.rotate(rand(-0.3, 0.3));
    g.fillStyle = pick(['#fff', '#ffe14a', '#ff77aa', '#9ad8ff']);
    g.fillRect(0, 0, rand(30, 60), rand(18, 34));
    g.fillStyle = '#222';
    g.fillRect(5, 7, 22, 3);
    g.fillRect(5, 13, 16, 3);
    g.restore();
  }
  weather(g, W, H, 0.75);
  return { map: toTexture(c), emissive: toTexture(e) };
}

export function noren({ bg, fg, main, sides = [], panels = 4, w = 768, h = 384 }) {
  const [c, g] = canvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  fitText(g, main, w / 2, h * 0.53, w * 0.5, h * 0.66, MINCHO, 700);
  if (sides[0]) vText(g, sides[0], w * 0.875, h * 0.15, h * 0.88, h * 0.14, MINCHO, 600);
  if (sides[1]) vText(g, sides[1], w * 0.125, h * 0.15, h * 0.88, h * 0.14, MINCHO, 600);
  // cloth shading folds
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * w + rand(-10, 10);
    const gr = g.createLinearGradient(x, 0, x + 34, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.5, `rgba(${chance(0.5) ? '0,0,0' : '255,255,255'},${rand(0.03, 0.1)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x, 0, 34, h);
  }
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(${chance(0.5) ? '0,0,0' : '255,255,255'},.07)`;
    g.fillRect(rand(0, w), rand(0, h), rand(1, 6), 1);
  }
  const hem = g.createLinearGradient(0, h * 0.75, 0, h);
  hem.addColorStop(0, 'rgba(25,18,10,0)');
  hem.addColorStop(1, 'rgba(25,18,10,.38)');
  g.fillStyle = hem;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 1; i < panels; i++) g.fillRect((w * i) / panels - 3, h * 0.17, 6, h);
  return toTexture(c);
}

export function lantern(text, bg = '#d8261a', fg = '#140a06') {
  const [c, g] = canvas(512, 256);
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = fg;
  vText(g, text, 128, 34, 222, 86, MINCHO, 800);
  vText(g, text, 384, 34, 222, 86, MINCHO, 800);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(0,0,0,.5)');
  gr.addColorStop(0.25, 'rgba(0,0,0,0)');
  gr.addColorStop(0.55, 'rgba(255,230,160,.16)');
  gr.addColorStop(0.8, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = 'rgba(40,8,0,.35)';
  for (let y = 8; y < 256; y += 13) g.fillRect(0, y, 512, 2);
  weather(g, 512, 256, 0.9);
  return toTexture(c);
}

/** Generic text board: rows of [text, size(0..1 of width), colour]. */
export function board({ wm, hm, bg, rows, font = GOTHIC, ppm = 420, wear = 0.5, border }) {
  const [c, g] = canvas(wm * ppm, hm * ppm);
  const w = c.width, h = c.height;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = w * 0.015;
    g.strokeRect(w * 0.035, w * 0.035, w * 0.93, h - w * 0.07);
  }
  const total = rows.reduce((a, r) => a + r[1], 0);
  let y = h * 0.07;
  for (const [text, size, color] of rows) {
    const rh = (h * 0.86 * size) / total;
    g.fillStyle = color;
    fitText(g, text, w / 2, y + rh / 2, w * 0.86, rh * 0.74, font, 700);
    y += rh;
  }
  weather(g, w, h, wear);
  return toTexture(c);
}

export function manhole() {
  const S = 512;
  const [c, g] = canvas(S, S);
  const [b, bg] = canvas(S, S);
  const both = (fn, col, h) => {
    g.fillStyle = g.strokeStyle = col;
    bg.fillStyle = bg.strokeStyle = h;
    fn(g);
    fn(bg);
  };
  both((x) => x.fillRect(0, 0, S, S), '#2c2926', '#222');
  const ring = (r, lw, col, h) => both((x) => { x.lineWidth = lw; x.beginPath(); x.arc(256, 256, r, 0, 7); x.stroke(); }, col, h);
  ring(244, 18, '#57504a', '#ddd');
  ring(212, 8, '#4a443e', '#bbb');
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    both((x) => { x.save(); x.translate(256 + Math.cos(a) * 228, 256 + Math.sin(a) * 228); x.rotate(a); x.fillRect(-7, -5, 14, 10); x.restore(); }, '#625a52', '#eee');
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    for (let p = 0; p < 5; p++) {
      const pa = a + (p / 5) * Math.PI * 2;
      const cx = 256 + Math.cos(a) * 142, cy = 256 + Math.sin(a) * 142;
      both((x) => { x.beginPath(); x.ellipse(cx + Math.cos(pa) * 24, cy + Math.sin(pa) * 24, 23, 13, pa, 0, 7); x.fill(); }, '#675d52', '#ccc');
    }
  }
  ring(82, 10, '#5d554d', '#ddd');
  both((x) => { x.font = `900 50px ${GOTHIC}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('零番街', 256, 236); x.font = `700 34px ${GOTHIC}`; x.fillText('おすい', 256, 292); }, '#7a6f62', '#fff');
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${pick(['110,60,25', '0,0,0', '150,140,130'])},${rand(0.1, 0.5)})`;
    g.fillRect(rand(0, S), rand(0, S), rand(1, 5), rand(1, 5));
  }
  return { map: toTexture(c), bump: toTexture(b, { srgb: false }) };
}

/** Rows of glowing slot cabinets seen through a parlour's glass. */
export function pachinkoInterior() {
  const [c, g] = canvas(1024, 384);
  g.fillStyle = '#1b1418';
  g.fillRect(0, 0, 1024, 384);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = '#fff8e8';
    g.fillRect(i * 52 + 8, 14, 34, 7);
  }
  for (let row = 0; row < 2; row++) {
    const y = row ? 200 : 74, s = row ? 1 : 0.78, step = 96 * s;
    for (let x = 8; x < 1024; x += step) {
      const hue = randInt(0, 360);
      g.fillStyle = `hsl(${hue},60%,22%)`;
      g.fillRect(x, y, step - 10, 160 * s);
      const rg = g.createRadialGradient(x + step / 2, y + 58 * s, 4, x + step / 2, y + 58 * s, 46 * s);
      rg.addColorStop(0, `hsl(${hue + 60},100%,86%)`);
      rg.addColorStop(0.55, `hsl(${hue},95%,55%)`);
      rg.addColorStop(1, `hsl(${hue},80%,24%)`);
      g.fillStyle = rg;
      g.beginPath();
      g.arc(x + step / 2 - 5, y + 62 * s, 38 * s, 0, 7);
      g.fill();
      g.fillStyle = `hsl(${hue + 180},100%,65%)`;
      g.fillRect(x + 8, y + 6, step - 26, 14 * s);
      for (let k = 0; k < 26; k++) {
        g.fillStyle = `hsl(${randInt(0, 360)},100%,${randInt(60, 92)}%)`;
        g.fillRect(x + rand(4, step - 14), y + rand(20, 120 * s), 3, 3);
      }
      g.fillStyle = '#c8c8d0';
      g.fillRect(x + 10, y + 116 * s, step - 30, 16 * s);
    }
  }
  // seated silhouettes
  for (let i = 0; i < 7; i++) {
    const x = rand(30, 990);
    g.fillStyle = 'rgba(8,5,8,.93)';
    g.beginPath();
    g.arc(x, 270, 26, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(x, 360, 52, 72, 0, 0, 7);
    g.fill();
  }
  return toTexture(c);
}

export function trainWindows() {
  const [c, g] = canvas(1024, 128);
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 12; i++) {
    const x = 10 + i * 85;
    const door = i % 4 === 1;
    const gr = g.createLinearGradient(0, 22, 0, 100);
    gr.addColorStop(0, '#fffef2');
    gr.addColorStop(1, '#cfd8c8');
    g.fillStyle = gr;
    g.fillRect(x, 22, door ? 48 : 72, door ? 96 : 62);
    for (let k = 0; k < (door ? 1 : randInt(0, 3)); k++) {
      const px = x + rand(12, door ? 36 : 60);
      g.fillStyle = 'rgba(25,22,28,.9)';
      g.beginPath();
      g.arc(px, 52 + rand(-4, 8), 9, 0, 7);
      g.fill();
      g.fillRect(px - 12, 60, 24, door ? 56 : 24);
    }
    g.fillStyle = 'rgba(40,40,40,.8)';
    if (door) g.fillRect(x + 23, 22, 3, 96);
  }
  return toTexture(c);
}

/** Soft round sprite with wispy structure for steam. */
export function steamPuff() {
  const [c, g] = canvas(128, 128);
  for (let i = 0; i < 46; i++) {
    const a = rand(0, 7), d = rng() * 34;
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = rand(10, 30);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${rand(0.05, 0.16)})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return toTexture(c, { srgb: false });
}

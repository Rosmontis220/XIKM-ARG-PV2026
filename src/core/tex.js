// 程序化纹理工厂（全部用 Canvas2D 生成，无外部图片依赖）
import * as THREE from 'three';
import { mulberry32, hash } from './util.js';

export function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  return { c, x, w, h };
}

export function tex(c, opts = {}) {
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
  if (opts.wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = opts.aniso ?? 4;
  t.minFilter = opts.min || THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// 径向光晕（颜色 stops: [[offset,[r,g,b,a]],...]）
export function glowCanvas(stops, size = 256) {
  const { c, x } = cv(size, size);
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, `rgba(${Math.round(col[0] * 255)},${Math.round(col[1] * 255)},${Math.round(col[2] * 255)},${col[3]})`);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return c;
}
let _glowCache = {};
export function glowTex(name = 'white') {
  if (_glowCache[name]) return _glowCache[name];
  const defs = {
    white: [[0, [1, 1, 1, 1]], [0.18, [1, 1, 1, 0.75]], [0.45, [0.85, 0.95, 1, 0.22]], [1, [0.7, 0.9, 1, 0]]],
    teal: [[0, [0.85, 1, 1, 1]], [0.25, [0.5, 0.85, 0.9, 0.5]], [0.6, [0.25, 0.6, 0.68, 0.14]], [1, [0.1, 0.35, 0.45, 0]]],
    warm: [[0, [1, 0.97, 0.85, 1]], [0.22, [1, 0.9, 0.66, 0.62]], [0.55, [1, 0.72, 0.35, 0.16]], [1, [1, 0.6, 0.2, 0]]],
    cream: [[0, [1, 1, 0.94, 1]], [0.2, [0.97, 0.93, 0.76, 0.7]], [0.5, [0.85, 0.82, 0.62, 0.2]], [1, [0.7, 0.68, 0.5, 0]]],
    blue: [[0, [0.9, 0.97, 1, 1]], [0.25, [0.5, 0.72, 1, 0.5]], [0.6, [0.25, 0.42, 0.85, 0.15]], [1, [0.1, 0.2, 0.5, 0]]],
    pink: [[0, [1, 0.9, 0.95, 1]], [0.3, [1, 0.45, 0.65, 0.6]], [0.65, [0.95, 0.3, 0.5, 0.14]], [1, [0.6, 0.1, 0.3, 0]]],
    dark: [[0, [0, 0, 0, 0.9]], [0.5, [0, 0, 0, 0.5]], [1, [0, 0, 0, 0]]],
  };
  _glowCache[name] = tex(glowCanvas(defs[name] || defs.white, 256), { srgb: false });
  return _glowCache[name];
}

// 水平拉丝光斑（带内芯）
export function streakTex(color = [200, 240, 240], w = 1024, h = 96) {
  const { c, x } = cv(w, h);
  const g = x.createLinearGradient(0, 0, w, 0);
  const [r, gg, b] = color;
  g.addColorStop(0, `rgba(${r},${gg},${b},0)`);
  g.addColorStop(0.35, `rgba(${r},${gg},${b},0.16)`);
  g.addColorStop(0.48, `rgba(255,255,255,0.85)`);
  g.addColorStop(0.52, `rgba(255,255,255,0.85)`);
  g.addColorStop(0.65, `rgba(${r},${gg},${b},0.16)`);
  g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  x.fillStyle = g;
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const hh = [h, h * 0.5, h * 0.22, h * 0.08][i];
    x.globalAlpha = 0.9;
    x.fillRect(0, (h - hh) / 2, w, hh);
  }
  return tex(c, { srgb: false, wrap: true });
}

// 放射状光针（starburst）
export function raysTex(seed = 1, n = 90, size = 1024, color = [255, 255, 255]) {
  const { c, x } = cv(size, size);
  const rnd = mulberry32(seed * 7919 + 13);
  const R = size / 2;
  x.translate(R, R);
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const len = (0.3 + rnd() * 0.7) * R;
    const wdt = 0.6 + rnd() * rnd() * 5.5;
    const al = 0.16 + rnd() * 0.6;
    const g = x.createLinearGradient(Math.cos(a) * R * 0.05, Math.sin(a) * R * 0.05, Math.cos(a) * len, Math.sin(a) * len);
    const [r, gg, b] = color;
    g.addColorStop(0, `rgba(${r},${gg},${b},${al})`);
    g.addColorStop(0.55, `rgba(${r},${gg},${b},${al * 0.55})`);
    g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(Math.cos(a - 0.01) * R * 0.02, Math.sin(a - 0.01) * R * 0.02);
    x.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    x.lineTo(Math.cos(a + 0.01) * R * 0.02, Math.sin(a + 0.01) * R * 0.02);
    x.closePath();
    x.lineWidth = wdt; x.strokeStyle = x.fillStyle; x.globalAlpha = 1;
    x.fill();
  }
  return tex(c, { srgb: false });
}

// 蓝图网格
export function gridTex(cell = 64, size = 512, line = 'rgba(255,255,255,0.5)', thick = 2, major = 4) {
  const { c, x } = cv(size, size);
  x.strokeStyle = line;
  for (let i = 0; i <= size; i += cell) {
    const isM = Math.round(i / cell) % major === 0;
    x.lineWidth = isM ? thick * 1.6 : thick * 0.8;
    x.globalAlpha = isM ? 1 : 0.55;
    x.beginPath(); x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, size); x.stroke();
    x.beginPath(); x.moveTo(0, i + 0.5); x.lineTo(size, i + 0.5); x.stroke();
  }
  return tex(c, { repeat: [1, 1], wrap: true });
}

// 通用噪点
export function noiseTex(size = 256, alpha = 0.5) {
  const { c, x } = cv(size, size);
  const id = x.createImageData(size, size);
  const rnd = mulberry32(99);
  for (let i = 0; i < size * size; i++) {
    const v = Math.floor(rnd() * 255);
    id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = Math.floor(rnd() * 255 * alpha);
  }
  x.putImageData(id, 0, 0);
  return tex(c, { srgb: false, wrap: true });
}

// 半调网点渐变（径向/线性）
export function halftoneTex(w = 512, h = 256, step = 8, mode = 'linear', color = '255,255,255') {
  const { c, x } = cv(w, h);
  for (let yy = step / 2; yy < h; yy += step) {
    for (let xx = step / 2; xx < w; xx += step) {
      const u = xx / w, v = yy / h;
      const k = mode === 'linear' ? u : mode === 'radial' ? Math.hypot(u - 0.5, v - 0.5) * 1.8 : (u + v) * 0.5;
      const r = step * 0.62 * (1 - k) * (1 - k);
      if (r <= 0.15) continue;
      x.fillStyle = `rgba(${color},${0.55 + 0.45 * (1 - k)})`;
      x.beginPath(); x.arc(xx, yy, r, 0, Math.PI * 2); x.fill();
    }
  }
  return tex(c, { srgb: false, wrap: true });
}

// 故障条带（VHS 撕裂条）
export function glitchTex(seed = 1, w = 64, h = 512) {
  const { c, x } = cv(w, h);
  const rnd = mulberry32(seed * 977 + 5);
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  let y = 0;
  while (y < h) {
    const bh = 1 + Math.floor(rnd() * 9);
    const v = rnd();
    if (v > 0.55) {
      const g = Math.floor(60 + rnd() * 195);
      x.fillStyle = `rgb(${g},${Math.min(255, g + 12)},${Math.min(255, g + 6)})`;
      x.globalAlpha = 0.35 + rnd() * 0.65;
      const xo = Math.floor(rnd() * w * 0.7);
      x.fillRect(xo, y, w * (0.1 + rnd() * 0.9), bh);
    }
    y += bh;
  }
  x.globalAlpha = 1;
  return tex(c, { srgb: false, wrap: true, min: THREE.NearestFilter });
}

// ============================================================================
// 环形图案面板（本片最核心的视觉母题：深色板上印着米白色圆环 + 连接杆 + 刻度）
// 返回 { map(整块板底色+图案), mask(纯图案 alpha 用于发光) }
// variant: 0=3大环 1=6小环双排 2=双环横杆 3=4环 4=徽记单环
// ============================================================================
function drawRing(x, cx, cy, r, o = {}) {
  const lw = r * (o.lw || 0.16);
  x.save();
  x.strokeStyle = o.col || '#f4ecd2';
  x.fillStyle = o.col || '#f4ecd2';
  x.lineCap = 'butt';
  // 外环（带断口）
  const gapA = o.gap ?? 0.28;
  const a0 = (o.rot || 0) - Math.PI / 2 + gapA / 2;
  const a1 = a0 + Math.PI * 2 - gapA;
  x.lineWidth = lw;
  x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke();
  // 顶部缺口内的小方括号 "U"
  if (o.bracket !== false) {
    const bw = r * 0.2, bh = r * 0.26, top = cy - r - lw * 0.5;
    x.lineWidth = Math.max(2, lw * 0.42);
    x.beginPath();
    x.moveTo(cx - bw, top - bh); x.lineTo(cx - bw, top + lw * 0.2); x.lineTo(cx + bw, top + lw * 0.2); x.lineTo(cx + bw, top - bh);
    x.stroke();
  }
  // 内圈细线
  if (o.inner !== false) {
    x.lineWidth = Math.max(1.5, lw * 0.34);
    x.beginPath(); x.arc(cx, cy, r - lw * 0.95, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
    x.beginPath(); x.arc(cx, cy, r - lw * 0.95, 1.15 * Math.PI, 1.85 * Math.PI); x.stroke();
  }
  // 侧边小刻度块
  if (o.ticks !== false) {
    x.lineWidth = Math.max(2, lw * 0.4);
    for (const s of [-0.5, 0.5, 0, 1]) {
      const a = (o.rot || 0) + s * Math.PI * 0.5;
      const r0 = r + lw * 0.7, r1 = r + lw * 1.55;
      x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke();
    }
  }
  x.restore();
}

// 在 1024 画布上画一块板的线稿（坐标归一化 0..1024）
function drawPanelPattern(x, variant, col = '#f4ecd2') {
  x.save();
  x.strokeStyle = col; x.fillStyle = col; x.lineCap = 'butt'; x.lineJoin = 'miter';
  const bar = (x0, y0, x1, y1, lw = 6) => { x.lineWidth = lw; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  const tick = (cx, cy, s = 9) => { x.fillRect(cx - s / 2, cy - s / 2, s, s); };
  if (variant === 0) {
    // 3 大环 + 连接杆（参考 38.0s 的 3 环板）
    drawRing(x, 250, 300, 120, { col, rot: -0.2 });
    drawRing(x, 660, 250, 108, { col, rot: 0.15 });
    drawRing(x, 520, 690, 122, { col, rot: 0.05 });
    bar(120, 470, 900, 470, 7); bar(120, 492, 900, 492, 4);
    bar(360, 300, 560, 262, 5); bar(360, 322, 560, 284, 4);
    bar(420, 560, 420, 840, 5); bar(444, 560, 444, 840, 4);
    bar(680, 690, 900, 760, 5);
    for (const [px, py] of [[130, 470], [900, 470], [420, 856], [700, 250], [180, 690], [880, 600], [300, 130]]) tick(px, py, 10);
    // 小 U 形标记
    for (const [px, py] of [[250, 150], [520, 540], [820, 330]]) { x.lineWidth = 5; x.beginPath(); x.moveTo(px - 14, py - 16); x.lineTo(px - 14, py); x.lineTo(px + 14, py); x.lineTo(px + 14, py - 16); x.stroke(); }
  } else if (variant === 1) {
    // 6 小环双排（参考 39.0s 右侧板）
    const rr = 72;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      drawRing(x, 250 + i * 260, 330 + j * 280, rr, { col, rot: (i + j) * 0.6, lw: 0.2, ticks: false });
    }
    for (const yy of [190, 500, 760]) { bar(120, yy, 920, yy, 5); }
    bar(380, 250, 380, 430, 5); bar(640, 250, 640, 430, 5); bar(380, 520, 380, 700, 5); bar(640, 520, 640, 700, 5);
    for (const [px, py] of [[130, 190], [920, 190], [130, 760], [920, 760], [500, 120], [760, 860], [200, 900]]) tick(px, py, 12);
  } else if (variant === 2) {
    // 双排大环 + 斜向横杆
    drawRing(x, 300, 330, 125, { col, rot: 0.05 });
    drawRing(x, 690, 300, 112, { col, rot: -0.1 });
    drawRing(x, 260, 720, 118, { col, rot: 0.5 });
    drawRing(x, 680, 690, 128, { col, rot: 0.15 });
    bar(80, 500, 560, 560, 7); bar(80, 522, 560, 582, 4);
    bar(560, 560, 960, 640, 7); bar(560, 582, 960, 662, 4);
    bar(430, 60, 430, 210, 6); bar(452, 60, 452, 210, 4); bar(560, 60, 560, 180, 6);
    for (const [px, py] of [[90, 500], [960, 640], [430, 200], [300, 880], [820, 480], [180, 180], [880, 880]]) tick(px, py, 12);
  } else if (variant === 3) {
    // 单环横杆（参考 41s 的 2 环板）
    drawRing(x, 350, 400, 138, { col, rot: -0.15 });
    drawRing(x, 650, 560, 150, { col, rot: 0.1 });
    bar(100, 300, 920, 240, 7); bar(100, 326, 920, 266, 4);
    bar(100, 660, 920, 720, 7); bar(100, 686, 920, 746, 4);
    bar(500, 120, 500, 880, 5); bar(524, 120, 524, 880, 4);
    for (const [px, py] of [[100, 300], [920, 720], [500, 880], [740, 240], [160, 860], [860, 130]]) tick(px, py, 12);
    for (const [px, py] of [[330, 530], [700, 250]]) { x.lineWidth = 6; x.beginPath(); x.moveTo(px - 16, py - 18); x.lineTo(px - 16, py); x.lineTo(px + 16, py); x.lineTo(px + 16, py - 18); x.stroke(); }
  } else {
    // 4 环 + 十字杆（参考 42.0s 的 4 环板）
    drawRing(x, 280, 280, 96, { col, rot: 0.2 });
    drawRing(x, 540, 250, 88, { col, rot: -0.1 });
    drawRing(x, 300, 700, 104, { col, rot: 0.1 });
    drawRing(x, 660, 690, 100, { col, rot: 0.4 });
    bar(140, 470, 900, 470, 7); bar(140, 494, 900, 494, 4);
    bar(500, 100, 500, 920, 6); bar(524, 100, 524, 920, 4);
    bar(200, 560, 200, 900, 5); bar(760, 220, 760, 420, 5);
    for (const [px, py] of [[140, 470], [900, 470], [500, 920], [500, 100], [820, 820], [180, 180]]) tick(px, py, 12);
  }
  // 细微折线 / 碎线，增加机械感
  const rnd = mulberry32(variant * 131 + 7);
  x.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const px = 90 + rnd() * 840, py = 90 + rnd() * 840, a = rnd() * Math.PI, l = 24 + rnd() * 56;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  x.restore();
}

export function ringPanelTex(variant = 0, size = 1024) {
  const { c, x } = cv(size, size);
  x.fillStyle = '#0b1517'; x.fillRect(0, 0, size, size);
  x.save(); x.scale(size / 1024, size / 1024);
  // 板底轻微渐变 & 边框
  const g = x.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, 'rgba(40,70,74,0.55)'); g.addColorStop(1, 'rgba(4,10,12,0.6)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  drawPanelPattern(x, variant);
  x.strokeStyle = 'rgba(244,236,210,0.55)'; x.lineWidth = 5; x.strokeRect(6, 6, 1012, 1012);
  x.restore();
  return tex(c);
}

export function ringPanelAlphaTex(variant = 0, size = 1024) {
  const { c, x } = cv(size, size);
  x.fillStyle = '#000'; x.fillRect(0, 0, size, size);
  x.save(); x.scale(size / 1024, size / 1024);
  drawPanelPattern(x, variant, '#ffffff');
  x.restore();
  return tex(c, { srgb: false });
}

// 迷你徽章/卡面图标（uiv 场景的图标卡）：在 128 画布上画几何象形符号
export function glyphTex(kind = 0, inverted = false, size = 128) {
  const { c, x } = cv(size, size);
  const fg = inverted ? '#0c0f0c' : '#eef3e2';
  const bg = inverted ? '#eef3e2' : '#0c0f0c';
  x.fillStyle = bg; x.fillRect(0, 0, size, size);
  x.fillStyle = fg; x.strokeStyle = fg; x.lineWidth = size * 0.07; x.lineJoin = 'miter'; x.lineCap = 'butt';
  const s = size, u = s / 16;
  const poly = (pts) => { x.beginPath(); x.moveTo(pts[0][0] * u, pts[0][1] * u); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0] * u, pts[i][1] * u); x.closePath(); x.fill(); };
  const line = (x0, y0, x1, y1) => { x.beginPath(); x.moveTo(x0 * u, y0 * u); x.lineTo(x1 * u, y1 * u); x.stroke(); };
  const ring = (cx, cy, r) => { x.beginPath(); x.arc(cx * u, cy * u, r * u, 0, Math.PI * 2); x.stroke(); };
  const dot = (cx, cy, r) => { x.beginPath(); x.arc(cx * u, cy * u, r * u, 0, Math.PI * 2); x.fill(); };
  const rect = (x0, y0, w, h) => x.fillRect(x0 * u, y0 * u, w * u, h * u);
  switch (kind % 12) {
    case 0: // 盾牌
      poly([[8, 2.5], [13, 4.5], [13, 9], [8, 13.5], [3, 9], [3, 4.5]]);
      x.fillStyle = bg; poly([[8, 5], [10.8, 6.2], [10.8, 8.6], [8, 11.2], [5.2, 8.6], [5.2, 6.2]]);
      break;
    case 1: // 药丸瓶 + 十字
      rect(6.2, 5.2, 3.6, 8.4); rect(5, 3.2, 6, 1.6);
      x.fillStyle = bg; rect(7.3, 7.4, 1.4, 4); rect(5.9, 8.8, 4.2, 1.4);
      break;
    case 2: // 层叠塔/棋子
      dot(8, 3.6, 1.8); poly([[5, 6.8], [11, 6.8], [9.6, 9.4], [6.4, 9.4]]); rect(5.6, 10.6, 4.8, 1.3); rect(4.4, 12.4, 7.2, 1.3);
      break;
    case 3: // 双十字星
      rect(7.2, 3, 1.6, 10); rect(3, 7.2, 10, 1.6); rect(5.2, 5.2, 5.6, 5.6); x.fillStyle = bg; rect(6.2, 6.2, 3.6, 3.6);
      break;
    case 4: // 箭头/飞镖
      poly([[8, 2.5], [13.5, 13], [8, 10.2], [2.5, 13]]); x.fillStyle = bg; poly([[8, 5.6], [10.4, 11], [8, 9.4], [5.6, 11]]);
      break;
    case 5: // 菱形四叶
      poly([[8, 2.2], [10.4, 8], [8, 13.8], [5.6, 8]]); x.fillStyle = bg; poly([[8, 4.6], [9.2, 8], [8, 11.4], [6.8, 8]]);
      x.fillStyle = fg; poly([[2.2, 8], [5.4, 6.2], [5.4, 9.8]]); poly([[13.8, 8], [10.6, 6.2], [10.6, 9.8]]);
      break;
    case 6: // 齿轮圈
      ring(8, 8, 4.6); dot(8, 8, 1.6);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rect(8 + Math.cos(a) * 5.6 - 0.8, 8 + Math.sin(a) * 5.6 - 0.8, 1.6, 1.6); }
      break;
    case 7: // 酒杯/奖杯
      poly([[4.5, 3.5], [11.5, 3.5], [10, 8], [6, 8]]); rect(7.3, 8, 1.4, 3.6); rect(5, 12, 6, 1.4);
      x.fillStyle = bg; rect(4.5, 4.6, 7, 1.1);
      break;
    case 8: // 文档/书页
      poly([[4, 2.6], [10, 2.6], [12, 4.6], [12, 13.4], [4, 13.4]]); x.fillStyle = bg;
      rect(5.6, 5.4, 4.8, 1); rect(5.6, 7.6, 4.8, 1); rect(5.6, 9.8, 3.2, 1); x.fillStyle = fg;
      break;
    case 9: // 靶心 + 角标
      ring(8, 8, 5.2); ring(8, 8, 2.8); dot(8, 8, 1.1);
      break;
    case 10: // 三角警示
      poly([[8, 2.5], [14, 13.2], [2, 13.2]]); x.fillStyle = bg; rect(7.2, 6, 1.6, 4); rect(7.2, 10.8, 1.6, 1.4); x.fillStyle = fg;
      break;
    default: // 半圆+点
      x.beginPath(); x.arc(8 * u, 9 * u, 4.6 * u, Math.PI, 0); x.closePath(); x.fill(); dot(8, 11.6, 1.3); line(4, 5.2, 4, 3); line(12, 5.2, 12, 3);
  }
  // 角标：小三角/短划线
  x.fillStyle = fg;
  x.fillRect(1.6 * u, 1.6 * u, 1.6 * u, 1.6 * u);
  x.fillRect(12.8 * u, 12.8 * u, 1.6 * u, 1.6 * u);
  return tex(c);
}

// 竖排"故障窗格"纹理（tablets 镜头用）：黑底 + 白/青亮块 + 横条噪点
export function tabletGlitchTex(seed = 1, w = 256, h = 512) {
  const { c, x } = cv(w, h);
  const rnd = mulberry32(seed * 733 + 21);
  x.fillStyle = '#04090b'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const g = rnd();
    const y = Math.floor(rnd() * h), bh = 2 + Math.floor(rnd() * (rnd() > 0.8 ? 42 : 10));
    const x0 = Math.floor(rnd() * w * 0.75), bw = 8 + rnd() * w * 0.7;
    if (g > 0.72) x.fillStyle = `rgba(215,245,245,${0.55 + rnd() * 0.45})`;
    else if (g > 0.4) x.fillStyle = `rgba(120,175,180,${0.25 + rnd() * 0.45})`;
    else x.fillStyle = `rgba(30,55,62,${0.4 + rnd() * 0.4})`;
    x.fillRect(x0, y, bw, bh);
  }
  // 竖向行扫描噪点
  for (let y = 0; y < h; y += 3) {
    if (rnd() > 0.55) {
      x.fillStyle = `rgba(200,235,235,${rnd() * 0.38})`;
      x.fillRect(rnd() * w * 0.3, y, w * (0.3 + rnd() * 0.7), 1);
    }
  }
  // 亮窗格线
  x.strokeStyle = 'rgba(235,248,248,0.85)'; x.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const yy = Math.floor(rnd() * h * 0.9); x.strokeRect(4 + rnd() * w * 0.2, yy, w * (0.25 + rnd() * 0.6), 10 + rnd() * 40); }
  return tex(c, { srgb: false, min: THREE.LinearFilter });
}

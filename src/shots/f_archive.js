// ════════════════════════════════════════════════════════════════════════════
// 21 archive [70.80, 77.00) — 「档案蒙太奇」：替换原皮肤展示段的 6.2 秒
// ----------------------------------------------------------------------------
// 元素取自「档案文明 / 開發部」频道（XIKM_HLQA_ONYIEN）的 8 支视频与 ARG 资产，
// 按原片皮肤段的快切节奏重组为 7 个子镜头：
//   A 70.80–71.62 暗青档案终端   （NOTICE OF DISTRIBUTION 暗场页）
//   B 71.62–72.58 奶油公告页     （NOTICE OF DISTRIBUTION 纸张页）
//   C 72.58–73.52 黑白报纸       （The Mapper Programme 报刊）
//   D 73.52–74.50 荧光绿终端     （ABANDON 录屏卡）
//   E 74.50–75.46 VHS 桌面       （ABANDON 桌面卡）
//   F 75.46–76.34 大理石主视觉   （抹除體 / STAGE III 主视觉）
//   G 76.34–77.00 白雾房间       （FRAGMENTS 白房）
// 全部为 DOM + Canvas2D 程序化绘制；文字全部走 content.js 的 TXT.arc* 占位键。
// ════════════════════════════════════════════════════════════════════════════
import { TXT } from '../content.js';
import { clamp, lerp, seg, smooth, easeInCubic, easeOutCubic, easeOutQuint, mulberry32 } from '../core/util.js';
import { T } from '../core/dom.js';
import { makeDOM } from './_h.js';

const TAU = Math.PI * 2;
const ARC = () => new URL('./assets/arg/', document.baseURI).href;

// ── 小工具 ──────────────────────────────────────────────────────────────────
function D(parent, css) { const e = document.createElement('div'); if (css) Object.assign(e.style, css); parent.appendChild(e); return e; }
function CV(parent, w, h, css, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  Object.assign(c.style, css || {}); if (parent) parent.appendChild(c);
  const x = c.getContext('2d'); if (draw) draw(x, w, h); return c;
}
function IMG(parent, name, size, css) {
  const i = document.createElement('img'); i.src = ARC() + name; i.draggable = false;
  Object.assign(i.style, { width: size + 'px', height: size + 'px', display: 'block', ...(css || {}) });
  if (parent) parent.appendChild(i); return i;
}
let _noiseURL = null;
function noiseURL() {
  if (_noiseURL) return _noiseURL;
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d'); const im = x.createImageData(160, 160); const r = mulberry32(4242);
  for (let i = 0; i < 160 * 160; i++) { const v = 60 + r() * 195; im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 26 + r() * 78; }
  x.putImageData(im, 0, 0); _noiseURL = c.toDataURL('image/png'); return _noiseURL;
}
function grainEl(parent, blend = 'overlay', op = 0.55) {
  return D(parent, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', backgroundImage: `url(${noiseURL()})`, backgroundSize: '190px 190px', mixBlendMode: blend, opacity: String(op), pointerEvents: 'none' });
}
function scanEl(parent, period = 4, alpha = 0.16) {
  return D(parent, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', backgroundImage: `repeating-linear-gradient(180deg, rgba(0,0,0,${alpha}) 0px, rgba(0,0,0,${alpha}) ${period / 2}px, rgba(0,0,0,0) ${period / 2}px, rgba(0,0,0,0) ${period}px)`, pointerEvents: 'none' });
}
function vigEl(parent, inner = 0.42, outer = 0.72, rgb = '0,0,0') {
  return D(parent, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: `radial-gradient(ellipse at 50% 50%, rgba(${rgb},0) ${inner * 100}%, rgba(${rgb},${outer}) 112%)`, pointerEvents: 'none' });
}
function rule(parent, x, y, w, h, color) {
  return D(parent, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', background: color });
}
function bracket(parent, x, y, s, color, corner = 'tl') {
  const css = { position: 'absolute', left: x + 'px', top: y + 'px', width: s + 'px', height: s + 'px', borderStyle: 'solid', borderColor: color, borderWidth: '0', pointerEvents: 'none' };
  if (corner === 'tl') { css.borderLeftWidth = '1.5px'; css.borderTopWidth = '1.5px'; }
  if (corner === 'bl') { css.borderLeftWidth = '1.5px'; css.borderBottomWidth = '1.5px'; }
  if (corner === 'tr') { css.borderRightWidth = '1.5px'; css.borderTopWidth = '1.5px'; }
  if (corner === 'br') { css.borderRightWidth = '1.5px'; css.borderBottomWidth = '1.5px'; }
  return D(parent, css);
}
function setClip(e, r) {
  e.style.clipPath = r >= 0.999 ? 'none' : `inset(0 ${((1 - clamp(r, 0, 1)) * 100).toFixed(2)}% 0 0)`;
}

// ── 线稿档案架（透视图）：暗场 / 纸张两种都用它 ──────────────────────────────
function drawShelves(x, W, H, o) {
  const { ink, walls, vx, vy, yTop, yBot, rnd, cols = 8, rows = 8, lineW = 1, hatch = true } = o;
  const R = (a) => `rgba(${ink[0]},${ink[1]},${ink[2]},${a.toFixed(3)})`;
  x.lineWidth = lineW; x.lineCap = 'butt';
  // 地面透视线
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const xb = lerp(vx - (vx - walls[0].x) * 0.9, vx + (walls[1].x - vx) * 0.9, t), yb = yBot;
    x.strokeStyle = R(0.10 + 0.10 * rnd());
    x.beginPath(); x.moveTo(lerp(vx, xb, 0.06), lerp(vy, yb, 0.06)); x.lineTo(xb, yb); x.stroke();
  }
  for (const w of walls) {
    const near = w.x, dir = Math.sign(vx - near);
    const pCol = (k) => Math.pow(k / cols, 1.55);
    const geo = (p) => {
      const k = Math.pow(p, 1 / 1.55);
      const px = lerp(near, vx, k);
      const kt = Math.pow(k, 1.3);
      return { px, top: lerp(yTop * w.sy, vy - 0.05 * H, kt), bot: lerp(yBot * w.sy, vy + 0.06 * H, kt) };
    };
    // 竖线 + 横档
    for (let k = 0; k <= cols; k++) {
      const p = Math.pow(k / cols, 1.55);
      const g = geo(p);
      x.strokeStyle = R(0.16 + 0.30 * rnd() + (k === 0 ? 0.2 : 0));
      x.beginPath(); x.moveTo(g.px, g.top); x.lineTo(g.px, g.bot); x.stroke();
      // 细分竖线（书架立板）
      for (let s = 1; s < 3; s++) {
        const gs = geo(Math.pow((k + s / 3) / cols, 1.55));
        x.strokeStyle = R(0.07 + 0.12 * rnd());
        x.beginPath(); x.moveTo(gs.px, gs.top); x.lineTo(gs.px, gs.bot); x.stroke();
      }
    }
    for (let j = 0; j <= rows; j++) {
      const f = j / rows;
      x.strokeStyle = R(0.12 + 0.22 * rnd());
      x.beginPath();
      for (let k = 0; k <= cols; k++) {
        const g = geo(Math.pow(k / cols, 1.55));
        const y = lerp(g.top, g.bot, f);
        if (k === 0) x.moveTo(g.px, y); else x.lineTo(g.px, y);
      }
      x.stroke();
    }
    // 格子里的斜线 / 书脊小竖线
    if (hatch) {
      for (let k = 0; k < cols; k++) {
        for (let j = 0; j < rows; j++) {
          if (rnd() > 0.42) continue;
          const g0 = geo(Math.pow(k / cols, 1.55)), g1 = geo(Math.pow((k + 1) / cols, 1.55));
          const y0 = lerp(g0.top, g0.bot, j / rows), y1 = lerp(g0.top, g0.bot, (j + 1) / rows);
          const y0b = lerp(g1.top, g1.bot, j / rows), y1b = lerp(g1.top, g1.bot, (j + 1) / rows);
          const xa0 = lerp(g0.px, g1.px, 0.12), xa1 = lerp(g0.px, g1.px, 0.88);
          x.strokeStyle = R(0.10 + 0.16 * rnd());
          if (rnd() > 0.5) { x.beginPath(); x.moveTo(xa0, y1); x.lineTo(xa1, y0); x.stroke(); }
          else { for (let q = 0; q < 5; q++) { const fx = lerp(xa0, xa1, rnd()); x.beginPath(); x.moveTo(fx, y0 + 2); x.lineTo(fx, lerp(y0, y1, 0.55 + 0.4 * rnd())); x.stroke(); } }
        }
      }
    }
    // 大弧线（拱顶 / 筒形结构）
    for (let a = 0; a < 4; a++) {
      const cx = lerp(near, vx, 0.2 + a * 0.22), cy = yTop - 0.1 * H - a * 12, r = (Math.abs(vx - near) * (0.18 + a * 0.16));
      x.strokeStyle = R(0.08 + 0.06 * a);
      x.beginPath(); x.ellipse(cx, cy + r * 0.55, r, r * 0.8, 0, 0.05 * Math.PI, 0.95 * Math.PI); x.stroke();
    }
  }
}

// ── 半调网点照片（报纸配图）──────────────────────────────────────────────────
function drawHalftone(x, W, H) {
  // 先画一张灰度底图（正面编号牌人像：身高标尺墙 + 正面半身 + 胸前编号牌），再转成半调网点
  const src = document.createElement('canvas'); src.width = W; src.height = H;
  const g = src.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#cfcfcf'); bg.addColorStop(0.62, '#b8b8b8'); bg.addColorStop(1, '#8f8f8f');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // 身高标尺墙：横线 + 刻度
  g.strokeStyle = 'rgba(38,38,38,0.5)'; g.lineWidth = 2;
  g.textAlign = 'right'; g.font = 'bold 14px Georgia, serif';
  for (let i = 0; i < 8; i++) {
    const y = 40 + i * 37;
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    g.fillStyle = 'rgba(30,30,30,0.78)';
    g.fillRect(0, y - 1.5, 22, 3);
    g.fillText(String(190 - i * 10), W - 22, y - 6);
  }
  // 右侧墙面小黑牌（立案编号）
  g.fillStyle = '#2a2a2a'; g.fillRect(W - 196, 56, 138, 48);
  g.fillStyle = '#d6d6d6'; g.textAlign = 'center'; g.font = 'bold 14px Consolas, monospace';
  g.fillText('EXHIBIT 00', W - 127, 78); g.fillText('FILE: INVALID', W - 127, 95);
  // 背景暗角
  const vg = g.createRadialGradient(W * 0.46, H * 0.42, H * 0.16, W * 0.5, H * 0.5, W * 0.68);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(16,16,16,0.46)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);

  const cx = W * 0.455;
  // 外套 / 肩膀
  g.fillStyle = '#222222';
  g.beginPath();
  g.moveTo(cx - 150, H + 6); g.quadraticCurveTo(cx - 140, 212, cx - 64, 190);
  g.lineTo(cx - 28, 176); g.lineTo(cx + 28, 176); g.lineTo(cx + 64, 190);
  g.quadraticCurveTo(cx + 140, 212, cx + 150, H + 6); g.closePath(); g.fill();
  // 外套高光与衣缝
  g.strokeStyle = 'rgba(160,160,160,0.32)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(cx - 110, 220); g.quadraticCurveTo(cx - 94, 270, cx - 98, H); g.stroke();
  g.beginPath(); g.moveTo(cx + 110, 220); g.quadraticCurveTo(cx + 94, 270, cx + 98, H); g.stroke();
  g.beginPath(); g.moveTo(cx, 212); g.lineTo(cx, 250); g.stroke();
  // 领口
  g.fillStyle = '#3c3c3c';
  g.beginPath(); g.moveTo(cx - 36, 170); g.lineTo(cx, 214); g.lineTo(cx + 36, 170); g.lineTo(cx + 22, 163); g.lineTo(cx, 190); g.lineTo(cx - 22, 163); g.closePath(); g.fill();
  // 脖子
  g.fillStyle = '#6d6d6d';
  g.beginPath(); g.moveTo(cx - 25, 138); g.lineTo(cx - 32, 184); g.quadraticCurveTo(cx, 202, cx + 32, 184); g.lineTo(cx + 25, 138); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.30)'; g.beginPath(); g.ellipse(cx, 156, 32, 14, 0, 0, Math.PI * 2); g.fill();
  // 头部（略低，正面）
  g.fillStyle = '#9c9c9c';
  g.beginPath(); g.ellipse(cx, 92, 51, 63, 0, 0, Math.PI * 2); g.fill();
  const fg = g.createLinearGradient(cx - 54, 36, cx + 54, 152);
  fg.addColorStop(0, 'rgba(255,255,255,0.28)'); fg.addColorStop(0.45, 'rgba(120,120,120,0)'); fg.addColorStop(1, 'rgba(0,0,0,0.40)');
  g.fillStyle = fg; g.beginPath(); g.ellipse(cx, 92, 51, 63, 0, 0, Math.PI * 2); g.fill();
  // 耳朵
  g.fillStyle = '#848484';
  g.beginPath(); g.ellipse(cx - 52, 96, 8, 16, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx + 52, 96, 8, 16, 0, 0, Math.PI * 2); g.fill();
  // 头发（短寸）
  g.fillStyle = '#1b1b1b';
  g.beginPath();
  g.moveTo(cx - 52, 90); g.quadraticCurveTo(cx - 60, 24, cx, 22); g.quadraticCurveTo(cx + 60, 24, cx + 52, 90);
  g.quadraticCurveTo(cx + 42, 58, cx + 22, 53); g.quadraticCurveTo(cx, 47, cx - 22, 53); g.quadraticCurveTo(cx - 42, 58, cx - 52, 90);
  g.closePath(); g.fill();
  // 低垂的眉眼
  g.fillStyle = 'rgba(16,16,16,0.88)';
  g.beginPath(); g.ellipse(cx - 21, 89, 13, 6, 0.08, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx + 21, 89, 13, 6, -0.08, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(200,200,200,0.42)';
  g.fillRect(cx - 32, 81, 22, 3); g.fillRect(cx + 10, 81, 22, 3);
  // 鼻影 / 嘴 / 下颌
  g.fillStyle = 'rgba(0,0,0,0.26)';
  g.beginPath(); g.moveTo(cx + 3, 92); g.lineTo(cx + 8, 115); g.lineTo(cx - 5, 117); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(20,20,20,0.78)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(cx - 13, 129); g.quadraticCurveTo(cx, 126, cx + 13, 129); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath(); g.ellipse(cx, 141, 26, 12, 0, 0, Math.PI * 2); g.fill();
  // 胸前编号牌 + 双手
  const bx = cx - 86, by = 220, bw = 172, bh = 68;
  g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(bx + 5, by + 8, bw, bh);
  g.fillStyle = '#dcdcdc'; g.fillRect(bx, by, bw, bh);
  g.strokeStyle = '#242424'; g.lineWidth = 3; g.strokeRect(bx, by, bw, bh);
  g.fillStyle = '#161616'; g.textAlign = 'center'; g.font = 'bold 42px "Arial Narrow", Arial, sans-serif';
  g.fillText('No. 0000', cx, by + 49);
  g.fillStyle = '#8c8c8c';
  g.beginPath(); g.ellipse(bx - 4, by + bh - 6, 17, 23, 0.32, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(bx + bw + 4, by + bh - 6, 17, 23, -0.32, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(bx - 16, by + bh - 5, 24, 8); g.fillRect(bx + bw - 8, by + bh - 5, 24, 8);

  // 采样 → 半调网点
  const sd = g.getImageData(0, 0, W, H).data;
  const rnd = mulberry32(515);
  const sw = Math.ceil(W / 5), sh = Math.ceil(H / 5);
  x.fillStyle = '#d6d2c2'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#171712';
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    let v = 0, n = 0;
    for (let dy = 1; dy < 5; dy += 2) for (let dx = 1; dx < 5; dx += 2) {
      const px = Math.min(W - 1, i * 5 + dx), py = Math.min(H - 1, j * 5 + dy);
      const k = (py * W + px) * 4;
      v += (sd[k] * 0.299 + sd[k + 1] * 0.587 + sd[k + 2] * 0.114) / 255; n++;
    }
    v /= n;
    const r = (1 - v) * 3.45;
    x.beginPath(); x.arc(i * 5 + 2.5, j * 5 + 2.5, Math.max(0.2, r), 0, TAU); x.fill();
  }
  // 轻微漏光 / 划痕
  x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1;
  for (let k = 0; k < 5; k++) { const yy = rnd() * H; x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy + (rnd() - 0.5) * 6); x.stroke(); }
}

// ── 大理石纹（抹除體主视觉底色）：左绿右洋红镜像 ─────────────────────────────
let _marbleURL = null;
function marbleURL() {
  if (_marbleURL) return _marbleURL;
  const HW = 360, H = 404, W = HW * 2;
  const half = document.createElement('canvas'); half.width = HW; half.height = H;
  const hx = half.getContext('2d'); const im = hx.createImageData(HW, H); const d = im.data;
  const mix = (a, b, t) => a + (b - a) * t;
  for (let j = 0; j < H; j++) for (let i = 0; i < HW; i++) {
    const u = i / HW, v = j / H;
    let px = u * 2.9 + 0.4, py = v * 2.5 + 0.2;
    for (let k = 0; k < 4; k++) {
      px += 0.62 * Math.sin(py * 2.35 + k * 1.31 + 0.7);
      py += 0.62 * Math.cos(px * 2.05 - k * 0.77 + 1.9);
    }
    const w = Math.sin(px * 1.75 + Math.cos(py * 2.2) * 1.35);
    const w2 = Math.sin(py * 2.7 - px * 1.25 + 0.6);
    const band = Math.abs(Math.sin(w * 2.6 + w2 * 1.5 + v * 2.2));
    const t = clamp(0.5 + 0.5 * Math.sin(w * 1.4 - w2 * 2.1 + 1.0), 0, 1);
    // 绿色系
    const c0 = [10, 34, 26], c1 = [24, 122, 82], c2 = [58, 206, 136];
    let r, g, b;
    if (band < 0.30) { r = c0[0]; g = c0[1]; b = c0[2]; }
    else {
      const q = smooth(seg(band, 0.30, 0.95));
      r = mix(mix(c0[0], c1[0], t), c2[0], q * t);
      g = mix(mix(c0[1], c1[1], t), c2[1], q * (0.5 + 0.5 * t));
      b = mix(mix(c0[2], c1[2], t), c2[2], q * t);
      if (band > 0.93 && t > 0.55) { r = 214; g = 244; b = 222; }
      const hl = Math.pow(clamp((band - 0.52) / 0.4), 3) * 0.55;
      r = mix(r, 190, hl); g = mix(g, 248, hl); b = mix(b, 214, hl);
    }
    const o = (j * HW + i) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
  }
  hx.putImageData(im, 0, 0);
  const full = document.createElement('canvas'); full.width = W; full.height = H;
  const fx = full.getContext('2d');
  fx.drawImage(half, 0, 0);
  // 右半：镜像 + 洋红重着色
  const h2 = document.createElement('canvas'); h2.width = HW; h2.height = H;
  const h2x = h2.getContext('2d'); h2x.drawImage(half, 0, 0);
  const im2 = h2x.getImageData(0, 0, HW, H); const d2 = im2.data;
  for (let k = 0; k < HW * H; k++) {
    const r0 = d2[k * 4], g0 = d2[k * 4 + 1], b0 = d2[k * 4 + 2];
    const l = (r0 * 0.3 + g0 * 0.59 + b0 * 0.11) / 255;
    let nr, ng, nb;
    if (l < 0.13) { nr = 20; ng = 8; nb = 18; }
    else { const t2 = clamp((l - 0.13) / 0.75, 0, 1); nr = mix(72, 206, t2); ng = mix(14, 44, t2); nb = mix(64, 164, t2); if (l > 0.86) { nr = 236; ng = 196; nb = 226; } }
    d2[k * 4] = nr; d2[k * 4 + 1] = ng; d2[k * 4 + 2] = nb;
  }
  h2x.putImageData(im2, 0, 0);
  fx.save(); fx.translate(W, 0); fx.scale(-1, 1); fx.drawImage(h2, 0, 0); fx.restore();
  // 轻微颗粒
  const r = mulberry32(606); for (let k = 0; k < 9000; k++) { fx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; fx.fillRect(r() * W, r() * H, 1.5, 1.5); }
  _marbleURL = full.toDataURL('image/jpeg', 0.94);
  return _marbleURL;
}

// ── 白雾房间 + 白桌（FRAGMENTS）────────────────────────────────────────────
function drawFogRoom(x, W, H) {
  const rnd = mulberry32(313);
  x.fillStyle = '#e4e2dc'; x.fillRect(0, 0, W, H);
  // 墙面与地面大关系
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#b9b7ad'); g.addColorStop(0.45, '#dddbd3'); g.addColorStop(0.72, '#f1f0eb'); g.addColorStop(1, '#f7f6f2');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // 顶部中央的暗色雾团（向下垂落）
  g = x.createRadialGradient(W * 0.5, H * 0.06, 10, W * 0.5, H * 0.10, H * 0.62);
  g.addColorStop(0, 'rgba(58,52,32,.82)'); g.addColorStop(0.28, 'rgba(84,78,56,.55)'); g.addColorStop(0.62, 'rgba(120,116,100,.2)'); g.addColorStop(1, 'rgba(140,138,126,0)');
  x.save(); x.translate(W * 0.5, 0); x.scale(0.52, 1); x.translate(-W * 0.5, 0); x.fillStyle = g; x.fillRect(W * 0.1, 0, W * 0.8, H * 0.86); x.restore();
  // 左右两侧暗角
  g = x.createLinearGradient(0, 0, W * 0.22, 0); g.addColorStop(0, 'rgba(92,88,78,.6)'); g.addColorStop(1, 'rgba(92,88,78,0)'); x.fillStyle = g; x.fillRect(0, 0, W * 0.22, H);
  g = x.createLinearGradient(W, 0, W * 0.78, 0); g.addColorStop(0, 'rgba(92,88,78,.6)'); g.addColorStop(1, 'rgba(92,88,78,0)'); x.fillStyle = g; x.fillRect(W * 0.78, 0, W * 0.22, H);
  // 地面阴影
  g = x.createRadialGradient(W * 0.5, H * 0.70, 4, W * 0.5, H * 0.72, W * 0.30); g.addColorStop(0, 'rgba(70,66,52,.5)'); g.addColorStop(0.5, 'rgba(90,86,74,.22)'); g.addColorStop(1, 'rgba(120,116,104,0)');
  x.save(); x.translate(W * 0.5, H * 0.71); x.scale(1, 0.22); x.translate(-W * 0.5, -H * 0.71); x.fillStyle = g; x.beginPath(); x.arc(W * 0.5, H * 0.71, W * 0.30, 0, TAU); x.fill(); x.restore();
  // 白桌
  const cx = W * 0.5, topY = H * 0.49, tw = W * 0.215, legH = H * 0.17;
  x.fillStyle = 'rgba(255,255,255,.9)';
  // 桌腿
  x.fillRect(cx - tw * 0.44, topY + 8, 5.5, legH); x.fillRect(cx + tw * 0.44 - 5.5, topY + 8, 5.5, legH);
  // 桌面（微俯视梯形）
  x.beginPath(); x.moveTo(cx - tw * 0.5, topY); x.lineTo(cx + tw * 0.5, topY); x.lineTo(cx + tw * 0.46, topY + 13); x.lineTo(cx - tw * 0.46, topY + 13); x.closePath(); x.fillStyle = '#fbfaf7'; x.fill();
  x.fillStyle = '#e9e8e3'; x.fillRect(cx - tw * 0.46, topY + 10, tw * 0.92, 5);
  // 桌上小玻璃杯
  x.fillStyle = 'rgba(255,255,255,.95)'; x.fillRect(cx - 5, topY - 20, 10, 20); x.fillStyle = 'rgba(190,188,180,.7)'; x.fillRect(cx - 5, topY - 13, 10, 4);
  // 整体颗粒 / 雾
  for (let k = 0; k < 16000; k++) { const px = rnd() * W, py = rnd() * H; x.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(40,38,30,.045)'; x.fillRect(px, py, 1.6, 1.6); }
  // 底边亮雾
  g = x.createLinearGradient(0, H * 0.78, 0, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.8)'); x.fillStyle = g; x.fillRect(0, H * 0.78, W, H * 0.22);
}

// ════════════════════════════════════════════════════════════════════════════
export function shotArchive(app) {
  const s = makeDOM(app, 'archive', 70.80, 77.00);
  const scenes = [];
  let rootEl;

  // ────────────────────────────────────────────────────────────────────────
  // A 70.80–71.62 暗青档案终端
  // ────────────────────────────────────────────────────────────────────────
  const buildA = (root) => {
    const bg = CV(root, 1400, 800, { position: 'absolute', left: '-80px', top: '-50px', width: '2080px', height: '1180px' }, (x, W, H) => {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e1917'); g.addColorStop(0.5, '#12201c'); g.addColorStop(1, '#0a1311');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const gl = x.createRadialGradient(W * 0.22, H * 0.42, 20, W * 0.22, H * 0.42, W * 0.55); gl.addColorStop(0, 'rgba(52,84,74,.36)'); gl.addColorStop(1, 'rgba(30,52,46,0)');
      x.fillStyle = gl; x.fillRect(0, 0, W, H);
      drawShelves(x, W, H, { ink: [206, 212, 190], walls: [{ x: W * 0.475, sy: 1.0 }, { x: W * 1.03, sy: 1.0 }], vx: W * 0.665, vy: H * 0.545, yTop: H * 0.045, yBot: H * 0.93, rnd: mulberry32(71), cols: 8, rows: 9, lineW: 1 });
    });
    const sweep = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '180px', background: 'linear-gradient(180deg, rgba(220,235,220,0) 0%, rgba(220,235,220,.05) 50%, rgba(220,235,220,0) 100%)' });
    const vig = vigEl(root, 0.45, 0.6);
    const grain = grainEl(root, 'overlay', 0.6);
    // 角标
    bracket(root, 88, 76, 26, 'rgba(220,214,190,.45)', 'tl');
    bracket(root, 88, 900, 26, 'rgba(220,214,190,.45)', 'bl');
    // 顶部
    const seal = IMG(root, 'icon_tricolor_seal.png', 52, { position: 'absolute', left: '112px', top: '126px', opacity: '0.92' });
    const tag = T(TXT.arcATag, 180, 132, { cls: 'ui slot', size: 20, weight: 500, ls: '0.16em', color: '#dad5c2' }); tag.dataset.slot = 'arcATag'; root.appendChild(tag);
    const tag2 = T(TXT.arcATag2, 180, 164, { cls: 'mono slot', size: 14, ls: '0.14em', color: 'rgba(218,213,194,.58)' }); tag2.dataset.slot = 'arcATag2'; root.appendChild(tag2);
    const page = T(TXT.arcAPage, 1520, 92, { cls: 'mono slot', size: 16, ls: '0.12em', color: 'rgba(218,213,194,.62)', align: 'right', width: 288 }); page.dataset.slot = 'arcAPage'; root.appendChild(page);
    // 大标题
    const l1 = T(TXT.arcAL1, 112, 262, { cls: 'serif-en slot', size: 128, weight: 600, color: '#ece7d4', ls: '-0.5px' }); l1.dataset.slot = 'arcAL1'; root.appendChild(l1);
    const l2 = T(TXT.arcAL2, 112, 392, { cls: 'serif-en slot', size: 128, weight: 600, color: '#ece7d4', ls: '-0.5px' }); l2.dataset.slot = 'arcAL2'; root.appendChild(l2);
    const rEl = rule(root, 112, 566, 64, 3, 'rgba(236,231,212,.75)');
    const meta = T(TXT.arcAMeta, 112, 586, { cls: 'ui slot', size: 19, weight: 500, ls: '0.2em', color: '#d8d3c0' }); meta.dataset.slot = 'arcAMeta'; root.appendChild(meta);
    const meta2 = T(TXT.arcAMeta2, 112, 620, { cls: 'mono slot', size: 14, ls: '0.14em', color: 'rgba(216,211,192,.55)' }); meta2.dataset.slot = 'arcAMeta2'; root.appendChild(meta2);
    // 底部
    rule(root, 112, 842, 470, 1, 'rgba(220,214,190,.22)');
    const botL = T(TXT.arcABotL, 112, 856, { cls: 'serif-en slot', size: 26, weight: 400, italic: true, color: '#d9d4c2' }); botL.dataset.slot = 'arcABotL'; root.appendChild(botL);
    rule(root, 1296, 840, 512, 1, 'rgba(220,214,190,.22)');
    const botR = T(TXT.arcABotR, 1480, 852, { cls: 'mono slot', size: 22, ls: '0.1em', color: '#dcd7c4', align: 'right', width: 328 }); botR.dataset.slot = 'arcABotR'; root.appendChild(botR);
    const botR2 = T(TXT.arcABotR2, 1408, 884, { cls: 'mono slot', size: 13, ls: '0.16em', color: 'rgba(216,211,192,.55)', align: 'right', width: 400 }); botR2.dataset.slot = 'arcABotR2'; root.appendChild(botR2);

    return (lt) => {
      const p = clamp(lt / 0.82);
      const inK = easeOutCubic(seg(lt, 0, 0.10));
      root.style.opacity = inK.toFixed(3);
      const sc = 1.018 - 0.018 * easeOutCubic(seg(lt, 0, 0.5));
      root.style.transform = `scale(${sc.toFixed(4)})`;
      const r1 = easeOutCubic(seg(lt, 0.03, 0.26)), r2 = easeOutCubic(seg(lt, 0.09, 0.34));
      setClip(l1, r1); l1.style.transform = `translateX(${(-36 * (1 - r1)).toFixed(1)}px)`;
      setClip(l2, r2); l2.style.transform = `translateX(${(-36 * (1 - r2)).toFixed(1)}px)`;
      rEl.style.transformOrigin = '0 50%'; rEl.style.transform = `scaleX(${easeOutCubic(seg(lt, 0.24, 0.42)).toFixed(3)})`;
      meta.style.opacity = seg(lt, 0.24, 0.40).toFixed(3);
      meta2.style.opacity = seg(lt, 0.30, 0.46).toFixed(3);
      botL.style.opacity = seg(lt, 0.34, 0.50).toFixed(3);
      botR.style.opacity = botR2.style.opacity = seg(lt, 0.38, 0.54).toFixed(3);
      tag.style.opacity = tag2.style.opacity = page.style.opacity = seg(lt, 0.02, 0.20).toFixed(3);
      seal.style.opacity = (0.92 * seg(lt, 0.04, 0.22)).toFixed(3);
      bg.style.transform = `translateX(${lerp(14, -12, p).toFixed(1)}px) scale(1.02)`;
      sweep.style.transform = `translateY(${lerp(-200, 1120, easeInCubic(clamp(lt / 0.7))).toFixed(1)}px)`;
      grain.style.backgroundPosition = `${(Math.floor(lt * 90) * 41) % 190}px ${(Math.floor(lt * 90) * 73) % 190}px`;
      const rgb = lt < 0.07 ? 1 - lt / 0.07 : 0;
      l1.style.textShadow = l2.style.textShadow = rgb > 0.01 ? `${(3 * rgb).toFixed(1)}px 0 rgba(255,40,40,.5), ${(-3 * rgb).toFixed(1)}px 0 rgba(40,220,255,.5)` : 'none';
      return { f: 0.18 * (1 - seg(lt, 0, 0.05)) };
    };
  };

  // ────────────────────────────────────────────────────────────────────────
  // B 71.62–72.58 奶油公告页
  // ────────────────────────────────────────────────────────────────────────
  const buildB = (root) => {
    const bg = CV(root, 1400, 800, { position: 'absolute', left: '-80px', top: '-50px', width: '2080px', height: '1180px' }, (x, W, H) => {
      x.fillStyle = '#e3dfd0'; x.fillRect(0, 0, W, H);
      // 纸张受光不匀
      let g = x.createRadialGradient(W * 0.2, H * 0.3, 20, W * 0.2, H * 0.3, W * 0.9); g.addColorStop(0, 'rgba(255,253,244,.55)'); g.addColorStop(1, 'rgba(255,253,244,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(120,112,92,.10)'); g.addColorStop(0.15, 'rgba(120,112,92,0)'); g.addColorStop(0.88, 'rgba(120,112,92,0)'); g.addColorStop(1, 'rgba(120,112,92,.14)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      // 右侧铅笔线稿档案架
      drawShelves(x, W, H, { ink: [44, 72, 72], walls: [{ x: W * 0.60, sy: 0.985 }, { x: W * 1.04, sy: 0.985 }], vx: W * 0.835, vy: H * 0.50, yTop: H * 0.03, yBot: H * 0.965, rnd: mulberry32(88), cols: 7, rows: 10, lineW: 1 });
      // 远端淡出（融入纸面）
      g = x.createLinearGradient(W * 0.56, 0, W * 0.70, 0); g.addColorStop(0, 'rgba(227,223,208,1)'); g.addColorStop(1, 'rgba(227,223,208,0)'); x.fillStyle = g; x.fillRect(W * 0.55, 0, W * 0.16, H);
      g = x.createLinearGradient(0, H * 0.86, 0, H); g.addColorStop(0, 'rgba(227,223,208,0)'); g.addColorStop(1, 'rgba(227,223,208,.96)'); x.fillStyle = g; x.fillRect(0, H * 0.86, W, H * 0.14);
      // 铅笔细纹
      const r = mulberry32(1212);
      for (let k = 0; k < 60; k++) { x.strokeStyle = `rgba(40,70,70,${0.03 + r() * 0.05})`; x.lineWidth = 0.8; const px = W * (0.58 + r() * 0.46), py = H * r(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 5, py + 20 + r() * 90); x.stroke(); }
    });
    const grain = grainEl(root, 'multiply', 0.5);
    const vig = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 55%, rgba(60,52,34,.26) 112%)', pointerEvents: 'none' });
    const sweep = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '220px', background: 'linear-gradient(180deg, rgba(60,60,40,0) 0%, rgba(60,60,40,.06) 50%, rgba(60,60,40,0) 100%)' });
    bracket(root, 72, 78, 26, 'rgba(32,44,42,.55)', 'tl');
    bracket(root, 72, 890, 26, 'rgba(32,44,42,.55)', 'bl');
    // 顶部
    const tag = T(TXT.arcATag, 112, 86, { cls: 'ui slot', size: 18, weight: 600, ls: '0.16em', color: '#2b3a37' }); tag.dataset.slot = 'arcATag'; root.appendChild(tag);
    const copy = T(TXT.arcBCopy, 1408, 88, { cls: 'mono slot', size: 14, ls: '0.14em', color: 'rgba(38,54,52,.78)', align: 'right', width: 400 }); copy.dataset.slot = 'arcBCopy'; root.appendChild(copy);
    // 大标题
    const l1 = T(TXT.arcBL1, 112, 236, { cls: 'serif-en slot', size: 132, weight: 700, color: '#1c2a29', ls: '-1px' }); l1.dataset.slot = 'arcBL1'; root.appendChild(l1);
    const l2 = T(TXT.arcBL2, 112, 378, { cls: 'serif-en slot', size: 132, weight: 700, color: '#1c2a29', ls: '-1px' }); l2.dataset.slot = 'arcBL2'; root.appendChild(l2);
    const meta = T(TXT.arcBMeta, 116, 584, { cls: 'ui slot', size: 19, weight: 600, ls: '0.16em', color: '#263835' }); meta.dataset.slot = 'arcBMeta'; root.appendChild(meta);
    // 底部
    const botL = T(TXT.arcBFootL, 112, 896, { cls: 'mono slot', size: 13, ls: '0.18em', color: 'rgba(38,56,53,.72)' }); botL.dataset.slot = 'arcBFootL'; root.appendChild(botL);
    const botR = T(TXT.arcBFootR, 1408, 896, { cls: 'mono slot', size: 13, ls: '0.18em', color: 'rgba(38,56,53,.72)', align: 'right', width: 400 }); botR.dataset.slot = 'arcBFootR'; root.appendChild(botR);
    const page = T(TXT.arcBPage, 1608, 858, { cls: 'mono slot', size: 24, ls: '0.08em', color: '#22332f', align: 'right', width: 200 }); page.dataset.slot = 'arcBPage'; root.appendChild(page);

    return (lt) => {
      const p = clamp(lt / 0.96);
      const inK = easeOutCubic(seg(lt, 0, 0.12));
      root.style.opacity = '1';
      const sc = 1.05 - 0.05 * easeOutCubic(seg(lt, 0, 0.34)) + 0.012 * p;
      const ty = (1 - inK) * 22;
      root.style.transform = `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`;
      const r1 = easeOutCubic(seg(lt, 0.02, 0.22)), r2 = easeOutCubic(seg(lt, 0.07, 0.28));
      setClip(l1, r1); l1.style.transform = `translateX(${(-30 * (1 - r1)).toFixed(1)}px)`;
      setClip(l2, r2); l2.style.transform = `translateX(${(-30 * (1 - r2)).toFixed(1)}px)`;
      meta.style.opacity = seg(lt, 0.18, 0.34).toFixed(3);
      botL.style.opacity = botR.style.opacity = seg(lt, 0.26, 0.42).toFixed(3);
      page.style.opacity = copy.style.opacity = tag.style.opacity = seg(lt, 0.06, 0.22).toFixed(3);
      bg.style.transform = `translateX(${lerp(26, -10, p).toFixed(1)}px) scale(1.015)`;
      sweep.style.transform = `translateY(${lerp(-240, 1120, easeInCubic(clamp(lt / 0.8))).toFixed(1)}px)`;
      grain.style.backgroundPosition = `${(Math.floor(lt * 80) * 53) % 190}px ${(Math.floor(lt * 80) * 31) % 190}px`;
      const rgb = lt < 0.06 ? 1 - lt / 0.06 : 0;
      l1.style.textShadow = l2.style.textShadow = rgb > 0.01 ? `${(2.5 * rgb).toFixed(1)}px 0 rgba(200,30,60,.35), ${(-2.5 * rgb).toFixed(1)}px 0 rgba(0,150,190,.35)` : 'none';
      return { f: 0.22 * (1 - seg(lt, 0, 0.04)), c: '#f3efe2' };
    };
  };

  // ────────────────────────────────────────────────────────────────────────
  // C 72.58–73.52 黑白报纸
  // ────────────────────────────────────────────────────────────────────────
  const buildC = (root) => {
    const paper = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'linear-gradient(180deg, #dad6c8 0%, #d6d2c4 55%, #cfcbbd 100%)' });
    const mottle = CV(root, 640, 360, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', opacity: '0.9', mixBlendMode: 'multiply' }, (x, W, H) => {
      const r = mulberry32(404);
      for (let k = 0; k < 90; k++) { const px = r() * W, py = r() * H, rr = 20 + r() * 90; const g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, `rgba(120,112,94,${0.05 + r() * 0.07})`); g.addColorStop(1, 'rgba(120,112,94,0)'); x.fillStyle = g; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
    });
    const grain = grainEl(root, 'multiply', 0.75);
    const vig = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 52%, rgba(24,22,14,.42) 112%)', pointerEvents: 'none' });

    // 报头
    const dateL = T(TXT.arcCDateL, 96, 84, { cls: 'ui slot', size: 14, weight: 600, ls: '0.14em', color: '#2b2b26' }); dateL.dataset.slot = 'arcCDateL'; root.appendChild(dateL);
    const dateR = T(TXT.arcCDateR, 1624, 84, { cls: 'ui slot', size: 14, weight: 600, ls: '0.14em', color: '#2b2b26', align: 'right', width: 200 }); dateR.dataset.slot = 'arcCDateR'; root.appendChild(dateR);
    rule(root, 96, 114, 1728, 2, '#27271f');
    const mast = T(TXT.arcCMast, 360, 122, { cls: 'serif-en slot', size: 96, weight: 700, color: '#1a1a15', align: 'center', width: 1200, ls: '0.005em' }); mast.dataset.slot = 'arcCMast'; root.appendChild(mast);
    rule(root, 96, 240, 1728, 1, '#27271f');
    const sub = T(TXT.arcCSub, 360, 250, { cls: 'ui slot', size: 14, weight: 700, ls: '0.32em', color: '#26261f', align: 'center', width: 1200 }); sub.dataset.slot = 'arcCSub'; root.appendChild(sub);
    rule(root, 96, 280, 1728, 2.5, '#27271f');

    // 圆形徽标（右上）
    const badge = D(root, { position: 'absolute', left: '1622px', top: '138px', width: '196px', height: '196px', transformOrigin: '50% 50%' });
    const b = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    b.setAttribute('viewBox', '0 0 200 200'); b.style.cssText = 'position:absolute;left:0;top:0;width:200px;height:200px;overflow:visible';
    const btext = TXT.arcCBadgeTop;
    b.innerHTML = `<defs><path id="arcBadgePath" d="M 100 100 m -78 0 a 78 78 0 1 1 156 0 a 78 78 0 1 1 -156 0"/></defs>
      <circle cx="100" cy="100" r="96" fill="#d6d2c3" stroke="#20201a" stroke-width="2.5"/>
      <circle cx="100" cy="100" r="92" fill="none" stroke="#20201a" stroke-width="1"/>
      <circle cx="100" cy="100" r="58" fill="none" stroke="#20201a" stroke-width="1.5"/>
      <text font-family="Palatino Linotype, Georgia, serif" font-size="15.5" font-weight="700" letter-spacing="2.2" fill="#1c1c16"><textPath href="#arcBadgePath" startOffset="0">${btext}${btext}</textPath></text>
      <text x="100" y="96" text-anchor="middle" font-family="Palatino Linotype, Georgia, serif" font-size="21" font-weight="700" fill="#1c1c16">${TXT.arcCBadgeIn1}</text>
      <text x="100" y="118" text-anchor="middle" font-family="Palatino Linotype, Georgia, serif" font-size="17" font-weight="700" letter-spacing="1.5" fill="#1c1c16">${TXT.arcCBadgeIn2}</text>`;
    badge.appendChild(b); root.appendChild(badge);
    const bIn = badge.querySelectorAll('text'); bIn[1].dataset.slot = 'arcCBadgeIn1'; bIn[2].dataset.slot = 'arcCBadgeIn2'; bIn[0].dataset.slot = 'arcCBadgeTop';

    // 左：头条 + 配图
    const hA = T(TXT.arcCHeadA, 96, 312, { cls: 'serif-en slot', size: 66, weight: 700, color: '#171712', ls: '-1px' }); hA.dataset.slot = 'arcCHeadA'; root.appendChild(hA);
    const hB = T(TXT.arcCHeadB, 96, 380, { cls: 'serif-en slot', size: 66, weight: 700, color: '#171712', ls: '-1px' }); hB.dataset.slot = 'arcCHeadB'; root.appendChild(hB);
    const deck = T(TXT.arcCDeck, 98, 478, { cls: 'ui slot', size: 17, weight: 600, ls: '0.08em', color: '#33332c' }); deck.dataset.slot = 'arcCDeck'; root.appendChild(deck);
    rule(root, 96, 508, 678, 1.5, '#2a2a22');
    const photo = CV(root, 678, 318, { position: 'absolute', left: '96px', top: '513px', width: '678px', height: '318px', filter: 'contrast(1.05)' }, (x, W, H) => drawHalftone(x, W, H));
    rule(root, 96, 831, 678, 1, '#2a2a22');
    const cap = T(TXT.arcCCap, 98, 842, { cls: 'serif-en slot', size: 16, weight: 400, italic: true, color: '#2a2a22', ls: '0.02em' }); cap.dataset.slot = 'arcCCap'; root.appendChild(cap);

    // 右：小标题 + 三栏正文
    const sh = T(TXT.arcCSubHead, 812, 310, { cls: 'serif-en slot', size: 34, weight: 700, color: '#171712', ls: '0.02em' }); sh.dataset.slot = 'arcCSubHead'; root.appendChild(sh);
    rule(root, 812, 356, 1012, 1, '#2a2a22');
    const bodyEl = D(root, { position: 'absolute', left: '812px', top: '372px', width: '1012px', height: '452px', columnCount: '3', columnGap: '26px', columnRule: '1px solid rgba(40,40,32,.45)', columnFill: 'auto', fontFamily: '"Palatino Linotype","Book Antiqua",Georgia,"Noto Serif SC",serif', fontSize: '12.6px', lineHeight: '1.44', color: 'rgba(26,26,21,.9)', textAlign: 'justify', boxSizing: 'border-box', overflow: 'hidden' });
    for (const para of String(TXT.arcCBody).split(/\n\s*\n/)) {
      const pEl = document.createElement('p');
      pEl.style.cssText = 'margin:0 0 6px 0;text-indent:1.4em;text-align:justify';
      pEl.textContent = para;
      bodyEl.appendChild(pEl);
    }
    bodyEl.classList.add('slot'); bodyEl.dataset.slot = 'arcCBody'; root.appendChild(bodyEl);
    // 底部
    rule(root, 96, 876, 1728, 1, '#27271f'); rule(root, 96, 880, 1728, 2.5, '#27271f');
    const bot = T(TXT.arcCBot, 1500, 894, { cls: 'ui slot', size: 13, weight: 600, ls: '0.16em', color: '#2b2b26', align: 'right', width: 324 }); bot.dataset.slot = 'arcCBot'; root.appendChild(bot);
    // 撕痕 / 抖动用覆盖层
    const tear = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '34px', background: 'rgba(245,243,235,.5)', mixBlendMode: 'overlay', opacity: '0' });

    return (lt) => {
      const p = clamp(lt / 0.94);
      root.style.opacity = '1';
      const sc = 1.045 - 0.045 * easeOutCubic(seg(lt, 0, 0.30)) + 0.008 * p;
      root.style.transform = `scale(${sc.toFixed(4)}) rotate(${(lerp(-0.5, 0, easeOutCubic(seg(lt, 0, 0.2)))).toFixed(3)}deg)`;
      photo.style.transform = `scale(${(1.05 - 0.05 * easeOutCubic(seg(lt, 0, 0.4))).toFixed(4)})`;
      badge.style.transform = `rotate(${(lerp(14, 6, easeOutCubic(seg(lt, 0, 0.5)))).toFixed(2)}deg) scale(${(1.06 - 0.06 * easeOutCubic(seg(lt, 0, 0.25))).toFixed(3)})`;
      badge.style.opacity = seg(lt, 0.02, 0.18).toFixed(3);
      hA.style.transform = `translateY(${((1 - easeOutCubic(seg(lt, 0.0, 0.18))) * 14).toFixed(1)}px)`;
      hB.style.transform = `translateY(${((1 - easeOutCubic(seg(lt, 0.04, 0.22))) * 14).toFixed(1)}px)`;
      deck.style.opacity = seg(lt, 0.10, 0.24).toFixed(3);
      bodyEl.style.opacity = seg(lt, 0.06, 0.22).toFixed(3);
      cap.style.opacity = bot.style.opacity = seg(lt, 0.14, 0.3).toFixed(3);
      paper.style.filter = `brightness(${(1 + 0.035 * Math.sin(lt * 46) + 0.025 * Math.sin(lt * 31)).toFixed(3)})`;
      grain.style.backgroundPosition = `${(Math.floor(lt * 110) * 61) % 190}px ${(Math.floor(lt * 110) * 29) % 190}px`;
      const tk = 1 - seg(lt, 0.0, 0.10);
      tear.style.opacity = (0.7 * tk).toFixed(2); tear.style.transform = `translateY(${(560 + 260 * lt).toFixed(1)}px) skewY(${(-1.5 * tk).toFixed(2)}deg)`;
      return { f: 0.2 * (1 - seg(lt, 0, 0.04)), c: '#efeade' };
    };
  };

  // ────────────────────────────────────────────────────────────────────────
  // D 73.52–74.50 荧光绿终端
  // ────────────────────────────────────────────────────────────────────────
  const buildD = (root) => {
    const bg = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'radial-gradient(ellipse 64% 70% at 50% 47%, #b6faa8 0%, #97f087 26%, #7fe36e 48%, #62cf56 68%, #3f9e3e 88%, #2a7a30 100%)' });
    // 四角暗斑（不均匀暗角）
    const dark = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'radial-gradient(ellipse 34% 44% at 6% 4%, rgba(4,26,8,.85) 0%, rgba(4,26,8,.35) 48%, rgba(4,26,8,0) 78%), radial-gradient(ellipse 36% 46% at 97% 98%, rgba(4,26,8,.85) 0%, rgba(4,26,8,.35) 48%, rgba(4,26,8,0) 78%), radial-gradient(ellipse 40% 30% at 50% 106%, rgba(4,26,8,.5) 0%, rgba(4,26,8,0) 80%)' });
    const scan = scanEl(root, 5, 0.10);
    const band = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '120px', background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.16) 50%, rgba(255,255,255,0) 100%)' });
    const grain = grainEl(root, 'overlay', 0.45);

    const tc = T(TXT.arcDTC, 1400, 84, { cls: 'mono slot', size: 16, weight: 700, ls: '0.12em', color: 'rgba(12,52,18,.82)', align: 'right', width: 410 }); tc.dataset.slot = 'arcDTC'; root.appendChild(tc);
    const t1 = T(TXT.arcD1, 950, 732, { cls: 'cond slot', size: 50, weight: 700, italic: true, ls: '0.02em', color: '#0f3d16', align: 'right', width: 860 }); t1.dataset.slot = 'arcD1'; root.appendChild(t1);
    const t2 = T(TXT.arcD2, 950, 794, { cls: 'cond slot', size: 50, weight: 700, italic: true, ls: '0.02em', color: '#0f3d16', align: 'right', width: 860 }); t2.dataset.slot = 'arcD2'; root.appendChild(t2);
    const cur = D(root, { position: 'absolute', left: '1792px', top: '796px', width: '20px', height: '46px', background: '#0f3d16' });
    const src = T(TXT.arcDSrc, 96, 884, { cls: 'mono slot', size: 13, weight: 700, ls: '0.14em', color: 'rgba(12,52,18,.68)' }); src.dataset.slot = 'arcDSrc'; root.appendChild(src);
    // 彩蛋（?eggs=0 可关）：遗闻之钟计划 · ASCII 沙漏，放在右下文字上方，逐行敲出；右侧接日期 27.01.01
    const eggOn = !/[?&]eggs=0(&|$)/.test(location.search);
    const HG = [
      '@@@@@@@@@@@@@@@@@@@@',
      '.#@=............-@#,',
      ' +@0            8@x',
      ' .S@+           =@S.',
      '  .S@@@@@@@@@@@@S,',
      '   .0@@@@@@@@@@0,',
      '     -S@@@@@@S=',
      '==== -0@@@@@@S- ========> 27.01.01',
      '   .8@0: 80 ,0@0.',
      '  .0@x   80   +@S,',
      '  0@+   :S#-   +@S.',
      ' +@0  ;0@@@@@S- 0@x',
      '.#@=-0@@@@@@@@S--@#.',
      '@@@@@@@@@@@@@@@@@@@@',
    ];
    let hgEl = null, hgN = -1;
    if (eggOn) {
      hgEl = document.createElement('pre');
      Object.assign(hgEl.style, { position: 'absolute', left: '1460px', top: '462px', width: '360px', height: '250px', margin: '0', padding: '0', fontFamily: "Consolas, 'Cascadia Mono', 'Courier New', monospace", fontSize: '16px', lineHeight: '17.4px', fontWeight: '700', letterSpacing: '0px', color: '#0f3d16', textAlign: 'left', whiteSpace: 'pre', pointerEvents: 'none', overflow: 'hidden' });
      root.appendChild(hgEl);
    }
    // 鼠标箭头
    const cursor = document.createElement('div');
    cursor.style.cssText = 'position:absolute;left:0;top:0;width:34px;height:44px;transform-origin:0 0';
    cursor.innerHTML = `<svg viewBox="0 0 34 44" style="position:absolute;left:0;top:0;width:34px;height:44px"><path d="M2 2 L2 34 L10 26 L16 40 L22 37 L16 24 L27 24 Z" fill="#123f17" stroke="#dff7d8" stroke-width="2"/></svg>`;
    root.appendChild(cursor);

    return (lt) => {
      const p = clamp(lt / 0.98);
      root.style.opacity = '1';
      const sc = 1.035 - 0.035 * easeOutCubic(seg(lt, 0, 0.3));
      root.style.transform = `scale(${sc.toFixed(4)}) translate(${(lt < 0.06 ? (Math.sin(lt * 900) * 5 * (1 - lt / 0.06)) : 0).toFixed(1)}px, 0)`;
      const r1 = seg(lt, 0.05, 0.36), r2 = seg(lt, 0.30, 0.66);
      setClip(t1, easeOutCubic(r1)); setClip(t2, easeOutCubic(r2));
      const done = r2 >= 1;
      cur.style.opacity = (done ? (Math.sin(lt * 34) > 0 ? 0.95 : 0.15) : 0).toFixed(2);
      band.style.transform = `translateY(${lerp(-160, 1120, clamp((lt - 0.05) / 0.85)).toFixed(1)}px)`;
      scan.style.opacity = (0.75 + 0.25 * Math.sin(lt * 88)).toFixed(3);
      if (hgEl) {
        const hn = Math.min(HG.length, Math.floor(seg(lt, 0.10, 0.60) * (HG.length + 0.02)));
        if (hn !== hgN) { hgEl.textContent = HG.slice(0, hn).join('\n'); hgN = hn; }
      }
      bg.style.filter = `brightness(${(1 + 0.05 * Math.sin(lt * 60)).toFixed(3)})`;
      grain.style.backgroundPosition = `${(Math.floor(lt * 100) * 47) % 190}px ${(Math.floor(lt * 100) * 83) % 190}px`;
      const mv = easeOutCubic(seg(lt, 0.0, 0.8));
      cursor.style.transform = `translate(${lerp(1100, 1210, mv).toFixed(1)}px, ${lerp(520, 640, mv).toFixed(1)}px) scale(1.05)`;
      cursor.style.opacity = seg(lt, 0.05, 0.15).toFixed(2);
      return { f: 0.5 * (1 - seg(lt, 0, 0.07)), c: '#e9ffe2' };
    };
  };

  // ────────────────────────────────────────────────────────────────────────
  // E 74.50–75.46 VHS 桌面
  // ────────────────────────────────────────────────────────────────────────
  const buildE = (root) => {
    const wall = CV(root, 960, 540, { position: 'absolute', left: '-40px', top: '-22px', width: '2000px', height: '1125px', filter: 'blur(1.2px) saturate(1.06)' }, (x, W, H) => {
      const g = x.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, '#3b2fbe'); g.addColorStop(0.14, '#4d39c4'); g.addColorStop(0.30, '#7c4ac4'); g.addColorStop(0.44, '#b2579f'); g.addColorStop(0.56, '#d87682'); g.addColorStop(0.70, '#eaa07c'); g.addColorStop(0.86, '#e7b88e'); g.addColorStop(1, '#d8a898');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      // 竖向弧形亮带
      const bands = [[0.10, 0.10, 'rgba(40,30,150,.55)'], [0.24, 0.07, 'rgba(150,90,220,.35)'], [0.40, 0.05, 'rgba(240,160,170,.3)'], [0.56, 0.07, 'rgba(255,196,150,.36)'], [0.74, 0.06, 'rgba(250,220,190,.3)'], [0.9, 0.08, 'rgba(120,80,170,.3)']];
      for (const [cx, w, col] of bands) {
        x.strokeStyle = col; x.lineWidth = w * W; x.lineCap = 'round';
        x.beginPath(); x.moveTo(W * cx, -H * 0.1); x.quadraticCurveTo(W * (cx + 0.12), H * 0.5, W * (cx + 0.02), H * 1.1); x.stroke();
      }
      // 底部暗角
      const v = x.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(30,10,30,.28)'); v.addColorStop(0.25, 'rgba(30,10,30,0)'); v.addColorStop(0.78, 'rgba(30,10,30,0)'); v.addColorStop(1, 'rgba(30,10,30,.42)');
      x.fillStyle = v; x.fillRect(0, 0, W, H);
    });
    const scan = scanEl(root, 4, 0.13);
    const vig = vigEl(root, 0.5, 0.72, '12,6,24');
    const grain = grainEl(root, 'overlay', 0.5);
    const track = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '54px', background: `repeating-linear-gradient(180deg, rgba(255,255,255,.2) 0 2px, rgba(0,0,0,.12) 2px 5px)`, opacity: '0.8', mixBlendMode: 'overlay' });

    const vol = T(TXT.arcEVol, 1404, 34, { cls: 'ui slot', size: 18, weight: 700, ls: '0.06em', color: 'rgba(246,242,228,.92)', shadow: '0 2px 6px rgba(20,10,40,.7)', align: 'right', width: 420 }); vol.dataset.slot = 'arcEVol'; root.appendChild(vol);
    const status = T(TXT.arcEStatus, 1290, 1034, { cls: 'mono slot', size: 15, ls: '0.08em', color: 'rgba(246,242,232,.9)', align: 'right', width: 540, shadow: '0 2px 6px rgba(20,10,40,.75)' }); status.dataset.slot = 'arcEStatus'; root.appendChild(status);

    const defs = [
      { icon: 'dept_archive.png', key: 'arcEFileA', x: 480, y: 250, s: 104, r: -2.5 },
      { icon: 'dept_filing.png', key: 'arcEFileB', x: 880, y: 196, s: 98, r: 1.6 },
      { icon: 'rhine_radar_sweep.png', key: 'arcEFileC', x: 1256, y: 250, s: 102, r: -1.2 },
      { icon: 'rhine_prism_gate.png', key: 'arcEFileD', x: 1568, y: 206, s: 96, r: 2.2 },
      { icon: 'icon_tricolor_seal.png', key: 'arcEFileE', x: 1120, y: 560, s: 110, r: 0, sel: true },
      { icon: 'icon_mod_review.png', key: 'arcEFileF', x: 668, y: 592, s: 98, r: -1.8 },
      { icon: 'dept_god.png', key: null, x: 380, y: 640, s: 92, r: 1.4, noLabel: true },
    ];
    const items = [];
    for (const it of defs) {
      const wrap = D(root, { position: 'absolute', left: it.x + 'px', top: it.y + 'px', width: it.s + 'px', transformOrigin: '50% 50%' });
      const tile = D(wrap, { position: 'absolute', left: '0', top: '0', width: it.s + 'px', height: it.s + 'px', borderRadius: '11px', background: 'linear-gradient(160deg, #4764e2 0%, #2c3fa8 52%, #1d2a78 100%)', boxShadow: '0 4px 0 rgba(16,20,70,.55), 0 8px 14px rgba(30,20,60,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' });
      const ic = IMG(tile, it.icon, Math.round(it.s * 0.7), { objectFit: 'contain', filter: 'drop-shadow(0 2px 2px rgba(8,12,50,.6))' });
      if (it.noLabel) { items.push({ wrap, tile, ic, it, label: null, sel: null }); continue; }
      const label = T(TXT[it.key], 0, 0, { cls: 'ui slot', size: 17, weight: 600, ls: '0.02em', color: it.sel ? '#fff8ee' : '#18203c', shadow: it.sel ? 'none' : '0 0 6px rgba(255,255,255,.9), 0 0 2px rgba(255,255,255,.9)' });
      Object.assign(label.style, { left: '50%', top: (it.s + 10) + 'px', whiteSpace: 'nowrap', transform: 'translateX(-50%)' });
      label.dataset.slot = it.key; wrap.appendChild(label);
      let selBox = null;
      if (it.sel) {
        selBox = D(wrap, { position: 'absolute', left: '-12px', top: '-10px', width: (it.s + 24) + 'px', height: (it.s + 48) + 'px', border: '1.5px dotted rgba(255,250,235,.85)', borderRadius: '3px', background: 'rgba(60,60,140,.2)' });
        Object.assign(label.style, { background: '#a5202c', padding: '3px 9px', borderRadius: '2px' });
      }
      items.push({ wrap, tile, ic, it, label, selBox });
    }
    // 光标
    const cursor = document.createElement('div');
    cursor.style.cssText = 'position:absolute;left:0;top:0;width:38px;height:52px;transform-origin:0 0;filter:drop-shadow(0 3px 4px rgba(10,10,40,.5))';
    cursor.innerHTML = `<svg viewBox="0 0 38 52" style="width:38px;height:52px"><path d="M3 3 L3 40 L12 31 L19 48 L26 45 L19 29 L32 29 Z" fill="#f6f4ea" stroke="#14182c" stroke-width="2.4"/></svg>`;
    root.appendChild(cursor);

    return (lt, t) => {
      const p = clamp(lt / 0.96);
      root.style.opacity = '1';
      const wob = lt < 0.5 ? 1 - lt / 0.5 : 0;
      root.style.transform = `translate(${(Math.sin(lt * 70) * 3.5 * wob).toFixed(1)}px, ${(Math.cos(lt * 53) * 2.5 * wob).toFixed(1)}px) scale(${(1.03 - 0.03 * easeOutCubic(seg(lt, 0, 0.3))).toFixed(4)})`;
      wall.style.transform = `translateX(${lerp(26, -22, p).toFixed(1)}px)`;
      items.forEach((o, i) => {
        const k = easeOutCubic(seg(lt, 0.01 + i * 0.035, 0.17 + i * 0.035));
        let sx = 1, sy = 1;
        if (o.it.sel) { const pu = 1 + 0.055 * Math.sin(clamp((lt - 0.08) / 0.3) * Math.PI); sx = sy = pu; }
        o.wrap.style.opacity = k.toFixed(3);
        o.wrap.style.transform = `translate(${(o.it.x * 0).toFixed(1)}px, ${((1 - k) * -26 + Math.sin(lt * 2.1 + i) * 3.5).toFixed(1)}px) rotate(${o.it.r}deg)`;
        o.wrap.style.left = o.it.x + 'px'; o.wrap.style.top = o.it.y + 'px';
        o.tile.style.transformOrigin = '50% 50%'; o.tile.style.transform = `scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
        if (o.label) {
          o.label.style.display = k > 0.02 ? 'block' : 'none';
          o.label.style.opacity = k.toFixed(3);
          if (o.it.sel && o.selBox) o.selBox.style.opacity = k.toFixed(3);
        }
      });
      const mv = easeOutCubic(seg(lt, 0.0, 0.85));
      cursor.style.transform = `translate(${lerp(1010, 1176, mv).toFixed(1)}px, ${lerp(548, 612, mv).toFixed(1)}px) rotate(-8deg) scale(${(1.25 - 0.2 * mv).toFixed(3)})`;
      cursor.style.opacity = seg(lt, 0.04, 0.14).toFixed(2);
      track.style.transform = `translateY(${lerp(1120, -80, clamp((lt - 0.06) / 0.8)).toFixed(1)}px)`;
      scan.style.opacity = (0.8 + 0.2 * Math.sin(lt * 74)).toFixed(3);
      grain.style.backgroundPosition = `${(Math.floor(lt * 100) * 59) % 190}px ${(Math.floor(lt * 100) * 37) % 190}px`;
      return { f: 0.22 * (1 - seg(lt, 0, 0.05)), c: '#f4effa' };
    };
  };

  // ────────────────────────────────────────────────────────────────────────
  // F 75.46–76.34 大理石主视觉（抹除體 // THE CONDUIT）
  // ────────────────────────────────────────────────────────────────────────
  const buildF = (root) => {
    const bg = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', backgroundImage: `url(${marbleURL()})`, backgroundSize: 'cover', backgroundPosition: '50% 50%', filter: 'saturate(1.05) contrast(1.04) blur(0.4px)' });
    // 中心压暗，让白色徽标与标题板跳出来
    const shade = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'radial-gradient(ellipse 46% 52% at 50% 43%, rgba(2,6,5,.78) 0%, rgba(2,6,5,.35) 55%, rgba(2,6,5,0) 100%)' });
    const topBar = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '40px', background: 'rgba(2,5,4,.72)' });
    const grain = grainEl(root, 'overlay', 0.5);
    const scan = scanEl(root, 4, 0.06);

    // 时间码 / 二进制
    const tc = T(TXT.arcFTC, 236, 11, { cls: 'mono slot', size: 15, weight: 700, ls: '0.06em', color: 'rgba(240,238,226,.92)' }); tc.dataset.slot = 'arcFTC'; root.appendChild(tc);
    const bin = T(TXT.arcFBin, 1404, 12, { cls: 'mono slot', size: 14, ls: '0.1em', color: 'rgba(240,238,226,.86)', align: 'right', width: 420 }); bin.dataset.slot = 'arcFBin'; root.appendChild(bin);

    // 横向白线（穿过徽标的细线群）
    const linesG = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px' });
    const lines = [];
    const defsL = [[452, 6, 1920, 0.9, -960], [468, 2, 1500, 0.75, -750], [486, 5, 1920, 0.92, -960], [502, 2, 1160, 0.7, -580], [516, 4, 1920, 0.85, -960], [532, 1.5, 760, 0.6, -380]];
    for (const [y, h, w, o, x] of defsL) {
      const l = D(linesG, { position: 'absolute', left: (960 + x) + 'px', top: y + 'px', width: w + 'px', height: h + 'px', background: `rgba(244,242,232,${o})`, transformOrigin: '50% 50%', transform: 'scaleX(0)' });
      lines.push(l);
    }
    // 菱形 + 圆环 + 旋涡徽标
    const emblemWrap = D(root, { position: 'absolute', left: '640px', top: '150px', width: '640px', height: '640px', transformOrigin: '50% 50%' });
    const es = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    es.setAttribute('viewBox', '0 0 640 640'); es.style.cssText = 'position:absolute;left:0;top:0;width:640px;height:640px;overflow:visible';
    es.innerHTML = `<circle cx="320" cy="320" r="272" fill="none" stroke="#f4f1e6" stroke-width="2.6"/>
      <polygon points="320,28 612,320 320,612 28,320" fill="rgba(5,10,8,.90)" stroke="#f4f1e6" stroke-width="4.5" stroke-linejoin="miter"/>
      <circle cx="320" cy="320" r="206" fill="none" stroke="rgba(244,241,230,.28)" stroke-width="1.5" stroke-dasharray="3 9"/>`;
    emblemWrap.appendChild(es);
    // 抹除體徽标：直接使用从原页面截取的白版图标贴图（assets/arg/icons/erase.png）
    const swirl = D(emblemWrap, { position: 'absolute', left: '162px', top: '162px', width: '316px', height: '316px' });
    const swirlImg = IMG(swirl, 'icons/erase.png', 316, { objectFit: 'contain', pointerEvents: 'none' });
    swirlImg.style.filter = 'drop-shadow(0 0 10px rgba(244,241,230,.28))';
    root.appendChild(emblemWrap);

    // 标题板
    const plate = D(root, { position: 'absolute', left: '430px', top: '690px', width: '1060px', height: '104px', background: 'rgba(4,7,6,.9)', border: '2.5px solid rgba(244,241,230,.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '26px', boxSizing: 'border-box', boxShadow: '0 10px 30px rgba(0,0,0,.45)' });
    const pCn = document.createElement('span');
    Object.assign(pCn.style, { fontFamily: '"Noto Serif SC","Source Han Serif CN","STSong","SimSun",serif', fontWeight: '700', fontSize: '56px', color: '#f6f3e8', letterSpacing: '4px', lineHeight: '1' });
    pCn.textContent = TXT.arcFTitleCn; pCn.className = 'slot'; pCn.dataset.slot = 'arcFTitleCn'; plate.appendChild(pCn);
    const pEn = document.createElement('span');
    Object.assign(pEn.style, { fontFamily: '"Palatino Linotype","Book Antiqua",Georgia,serif', fontWeight: '700', fontSize: '54px', color: '#f6f3e8', letterSpacing: '2px', lineHeight: '1', whiteSpace: 'pre' });
    pEn.textContent = TXT.arcFTitleEn; pEn.className = 'slot'; pEn.dataset.slot = 'arcFTitleEn'; plate.appendChild(pEn);
    root.appendChild(plate);
    // 标语
    const tagline = T(TXT.arcFTag, 360, 812, { cls: 'cond slot', size: 27, weight: 700, ls: '0.14em', color: '#dff26a', align: 'center', width: 1200, shadow: '0 2px 10px rgba(0,0,0,.85)' }); tagline.dataset.slot = 'arcFTag'; root.appendChild(tagline);

    // 底部字幕条（上移至黑边上方，避免被 950px 以下的黑边遮住）
    const strip = D(root, { position: 'absolute', left: '0', top: '856px', width: '1920px', height: '88px', background: 'rgba(3,6,5,.84)' });
    const accent = D(strip, { position: 'absolute', left: '64px', top: '12px', width: '6px', height: '64px', background: '#c62d8f' });
    const subEn = T(TXT.arcFSubEn, 260, 10, { cls: 'ui slot', size: 27, weight: 700, ls: '0.015em', color: '#f2efe2', align: 'center', width: 1400 }); subEn.dataset.slot = 'arcFSubEn'; strip.appendChild(subEn);
    const subCn = T(TXT.arcFSubCn, 260, 47, { cls: 'cserif slot', size: 22, weight: 500, ls: '0.06em', color: 'rgba(242,239,226,.92)', align: 'center', width: 1400 }); subCn.dataset.slot = 'arcFSubCn'; strip.appendChild(subCn);

    return (lt) => {
      const p = clamp(lt / 0.88);
      root.style.opacity = '1';
      const sc = 1.06 - 0.06 * easeOutCubic(seg(lt, 0, 0.35)) + 0.012 * p;
      root.style.transform = `scale(${sc.toFixed(4)})`;
      bg.style.transform = `scale(${(1.16 - 0.16 * easeOutCubic(seg(lt, 0, 0.5)) + 0.03 * p).toFixed(4)}) translateX(${lerp(16, -12, p).toFixed(1)}px)`;
      const eIn = easeOutCubic(seg(lt, 0.0, 0.28));
      emblemWrap.style.opacity = eIn.toFixed(3);
      emblemWrap.style.transform = `rotate(${lerp(-16, 3, eIn).toFixed(2)}deg) scale(${(0.84 + 0.16 * eIn + 0.03 * p).toFixed(4)})`;
      swirl.style.transform = `rotate(${lerp(-40, 26, p).toFixed(1)}deg)`;
      lines.forEach((l, i) => { const k = easeOutCubic(seg(lt, 0.02 + i * 0.025, 0.2 + i * 0.025)); l.style.transform = `scaleX(${k.toFixed(3)})`; });
      const pl = easeOutCubic(seg(lt, 0.08, 0.24));
      plate.style.opacity = pl.toFixed(3); plate.style.transform = `translateY(${((1 - pl) * 26).toFixed(1)}px)`;
      tagline.style.opacity = seg(lt, 0.20, 0.36).toFixed(3);
      strip.style.transform = `translateY(${((1 - easeOutCubic(seg(lt, 0.10, 0.3))) * 40).toFixed(1)}px)`; strip.style.opacity = easeOutCubic(seg(lt, 0.08, 0.26)).toFixed(3);
      accent.style.transform = `scaleY(${(0.6 + 0.4 * Math.sin(lt * 14)).toFixed(3)})`;
      grain.style.backgroundPosition = `${(Math.floor(lt * 90) * 43) % 190}px ${(Math.floor(lt * 90) * 67) % 190}px`;
      const gl = lt < 0.05 ? 1 - lt / 0.05 : 0;
      const jit = (Math.sin(lt * 240) * 10 * gl);
      plate.style.marginLeft = `${jit.toFixed(1)}px`;
      tagline.style.textShadow = gl > 0.01 ? `${(6 * gl).toFixed(1)}px 0 rgba(255,30,120,.6), ${(-6 * gl).toFixed(1)}px 0 rgba(0,255,200,.6), 0 2px 10px rgba(0,0,0,.85)` : '0 2px 10px rgba(0,0,0,.85)';
      return { f: 0.35 * (1 - seg(lt, 0, 0.05)), c: '#f2f0e6' };
    };
  };

  // ────────────────────────────────────────────────────────────────────────
  // G 76.34–77.00 白雾房间（FRAGMENTS）
  // ────────────────────────────────────────────────────────────────────────
  const buildG = (root) => {
    const bg = CV(root, 960, 540, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px' }, (x, W, H) => drawFogRoom(x, W, H));
    const vig = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 46%, rgba(40,34,16,.4) 108%)' });
    const grain = grainEl(root, 'overlay', 0.85);
    const glow = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: 'radial-gradient(ellipse 40% 22% at 50% 58%, rgba(255,255,255,.34) 0%, rgba(255,255,255,0) 100%)' });
    const no = T(TXT.arcGNo, 96, 40, { cls: 'mono slot', size: 15, ls: '0.12em', color: 'rgba(40,36,30,.6)' }); no.dataset.slot = 'arcGNo'; root.appendChild(no);
    const title = T(TXT.arcGTitle, 360, 742, { cls: 'serif-en slot', size: 104, weight: 700, ls: '0.05em', color: '#8a1a1a', align: 'center', width: 1200, shadow: '0 2px 10px rgba(255,250,240,.65)' }); title.dataset.slot = 'arcGTitle'; root.appendChild(title);
    const cn = T(TXT.arcGCn, 360, 884, { cls: 'cserif slot', size: 30, weight: 600, ls: '0.16em', color: '#8a1a1a', align: 'center', width: 1200, shadow: '0 1px 8px rgba(255,250,240,.6)' }); cn.dataset.slot = 'arcGCn'; root.appendChild(cn);
    const white = D(root, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: '#fbfaf6', opacity: '0' });

    return (lt, t) => {
      const p = clamp(lt / 0.66);
      root.style.opacity = '1';
      const sc = 1.20 - 0.20 * easeOutCubic(seg(lt, 0, 0.42)) + 0.025 * p;
      root.style.transform = `scale(${sc.toFixed(4)})`;
      bg.style.transform = `scale(${(1.06 - 0.06 * easeOutCubic(seg(lt, 0, 0.42))).toFixed(4)})`;
      title.style.opacity = seg(lt, 0.02, 0.16).toFixed(3);
      title.style.transform = `scale(${(1.14 - 0.14 * easeOutCubic(seg(lt, 0.02, 0.28)) + 0.02 * p).toFixed(4)})`;
      cn.style.opacity = seg(lt, 0.14, 0.3).toFixed(3);
      glow.style.opacity = (0.55 + 0.25 * Math.sin(lt * 30)).toFixed(3);
      grain.style.backgroundPosition = `${(Math.floor(lt * 90) * 71) % 190}px ${(Math.floor(lt * 90) * 53) % 190}px`;
      vig.style.opacity = (1 - 0.5 * seg(lt, 0.35, 0.66)).toFixed(3);
      const wo = smooth(seg(lt, 0.46, 0.64));
      white.style.opacity = wo.toFixed(3);
      return { f: Math.pow(seg(lt, 0.52, 0.66), 1.5) * 0.92, c: '#fdfcf8' };
    };
  };

  s.build = () => {
    rootEl = s.domRoot;
    const defs = [
      { id: 'A', start: 70.80, end: 71.62, build: buildA },
      { id: 'B', start: 71.62, end: 72.58, build: buildB },
      { id: 'C', start: 72.58, end: 73.52, build: buildC },
      { id: 'D', start: 73.52, end: 74.50, build: buildD },
      { id: 'E', start: 74.50, end: 75.46, build: buildE },
      { id: 'F', start: 75.46, end: 76.34, build: buildF },
      { id: 'G', start: 76.34, end: 77.00, build: buildG },
    ];
    for (const d of defs) {
      const r = D(rootEl, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', overflow: 'hidden', display: 'none', background: '#000', transformOrigin: '50% 50%' });
      const update = d.build(r);
      scenes.push({ ...d, root: r, update, on: false });
    }
  };

  s.update = (t, app) => {
    let flash = 0, fcol = '#ffffff';
    for (const sc of scenes) {
      const on = t >= sc.start && t < sc.end;
      if (on !== sc.on) { sc.on = on; sc.root.style.display = on ? 'block' : 'none'; }
      if (on) { const r = sc.update(t - sc.start, t, app); if (r && r.f) { flash = r.f; fcol = r.c || '#ffffff'; } }
    }
    if (flash > 0.004) app.setFlash(flash, fcol); else app.setFlash(0);
  };
  return s;
}

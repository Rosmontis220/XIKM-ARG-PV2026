// 13.80s 起：故障分栏拼贴 → 斜向滑轨 → 轨道球 HUD（v2：按原片逐像素重新定位）
import * as THREE from 'three';
import { TXT } from '../content.js';
import { clamp, lerp, seg, env, smooth, easeOutCubic, easeInCubic, easeOutQuint, hash, mulberry32, pulse, stepNoise } from '../core/util.js';
import { T } from '../core/dom.js';
import { makeGL, makeDOM, gradQuad } from './_h.js';
import { screenQuad, namedGlow, streakSprite, dustField, raySprite } from '../core/fx.js';

const TAU = Math.PI * 2;

// ── 纹理画布小工具（VHS 照片质感 / 故障条）───────────────────────────────
function canvasEl(w, h, cssLeft, cssTop, cssW, cssH) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  Object.assign(c.style, { position: 'absolute', left: cssLeft + 'px', top: cssTop + 'px', width: cssW + 'px', height: cssH + 'px', display: 'block' });
  return c;
}
// 用噪声条纹模拟“模糊建筑照片”的 VHS 静帧（cream/青蓝 双色调）
function drawPhoto(x, w, h, seed, palette = 0) {
  const rnd = mulberry32(seed * 131 + 7);
  const base = palette === 0 ? [16, 26, 28] : [18, 24, 30];
  x.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; x.fillRect(0, 0, w, h);
  // 垂直结构（楼体/玻璃幕墙）
  const cols = 6 + Math.floor(rnd() * 6);
  for (let i = 0; i < cols; i++) {
    const cx = rnd() * w, cw = 2 + rnd() * w * 0.18;
    const g = x.createLinearGradient(0, 0, 0, h);
    const bright = rnd();
    const c1 = bright > 0.55 ? `rgba(214,226,206,${0.25 + rnd() * 0.5})` : `rgba(86,132,140,${0.2 + rnd() * 0.42})`;
    g.addColorStop(0, c1); g.addColorStop(0.5 + rnd() * 0.3, 'rgba(30,48,54,0.25)'); g.addColorStop(1, c1);
    x.fillStyle = g;
    for (let yy = rnd() * h * 0.2; yy < h; yy += 4 + rnd() * 20) x.fillRect(cx, yy, cw, 3 + rnd() * h * 0.2);
  }
  // 水平窗带
  for (let i = 0; i < 26; i++) {
    x.fillStyle = rnd() > 0.5 ? `rgba(228,236,214,${rnd() * 0.5})` : `rgba(70,118,128,${rnd() * 0.5})`;
    x.fillRect(rnd() * w * 0.6, rnd() * h, w * (0.1 + rnd() * 0.5), 1 + rnd() * 3);
  }
  // 斜向亮筋
  for (let i = 0; i < 5; i++) {
    x.strokeStyle = `rgba(232,238,214,${0.2 + rnd() * 0.4})`; x.lineWidth = 1 + rnd() * 3;
    const x0 = rnd() * w; x.beginPath(); x.moveTo(x0, 0); x.lineTo(x0 + (rnd() - 0.5) * w, h); x.stroke();
  }
  // 扫描线 & 撕裂纹
  for (let yy = 0; yy < h; yy += 3) { x.fillStyle = `rgba(0,0,0,${0.10 + rnd() * 0.16})`; x.fillRect(0, yy, w, 1); }
  for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(235,240,220,${0.25 + rnd() * 0.3})`; x.fillRect(rnd() * w * 0.4, rnd() * h, w * (0.3 + rnd() * 0.6), 1.5); }
}
function drawBand(x, w, h, seed) {
  const rnd = mulberry32(seed * 77 + 3);
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#c9d3c4'); g.addColorStop(0.5, '#8fb1b8'); g.addColorStop(1, '#d7e0d2');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(20,36,40,${0.12 + rnd() * 0.35})`; x.fillRect(rnd() * w, rnd() * h, 2 + rnd() * w * 0.3, 1 + rnd() * 2.5); }
}
function drawHalftone(x, w, h, seed, fadeDown = false) {
  const rnd = mulberry32(seed * 31 + 11);
  x.clearRect(0, 0, w, h);
  for (let yy = 4; yy < h; yy += 9) for (let xx = 4; xx < w; xx += 9) {
    const u = xx / w, v = yy / h;
    const k = fadeDown ? Math.pow(v, 1.5) : Math.pow(1 - v, 1.4) * (0.55 + 0.45 * Math.sin(u * Math.PI));
    const r = 4.6 * k * (0.82 + rnd() * 0.3);
    if (r < 0.5) continue;
    x.fillStyle = `rgba(233,231,205,${(0.55 + rnd() * 0.45).toFixed(3)})`;
    x.beginPath(); x.arc(xx + ((Math.floor(yy / 9) % 2) ? 4.5 : 0), yy, r, 0, TAU); x.fill();
  }
}

// ════════════════════════════════════════════════════════════════════════════
// 04 tablets [13.80, 14.76) — VHS 静帧竖条拼贴 + 网点地面 + 微型标签（纯 DOM）
// ════════════════════════════════════════════════════════════════════════════
export function shotTablets(app) {
  const s = makeDOM(app, 'tablets', 13.80, 14.76);
  let bgSvg, strips = [], labels = [], emblem, foot, footCv, columns = [], glowArc;
  s.build = () => {
    const r = s.domRoot;
    // 背景：暗色圆环弧 + 电路折线
    bgSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    bgSvg.setAttribute('viewBox', '0 0 1920 1080'); bgSvg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    bgSvg.innerHTML = `
      <g fill="none" stroke="rgba(150,185,188,.22)" stroke-width="1.6">
        <circle cx="1010" cy="640" r="430"/><circle cx="1010" cy="640" r="520" stroke="rgba(150,185,188,.10)"/>
        <path d="M 430 190 H 520 V 150 M 560 140 H 700 V 190 M 470 560 H 360 V 640 H 300 M 600 360 H 700 L 760 300 H 830"/>
        <path d="M 140 350 H 260 M 150 470 H 250 M 1180 520 H 1300 V 600 H 1420 M 1280 640 H 1380 V 720 H 1400"/>
        <path d="M 900 700 H 1010 L 1080 770 H 1180 M 900 760 H 960 L 1000 800"/>
        <path d="M 760 860 H 1250 M 800 900 H 1320" stroke="rgba(150,185,188,.14)"/>
      </g>
      <g fill="rgba(228,236,232,.55)" font-family="Consolas,monospace" font-size="12" letter-spacing="1.4">
        <text x="104" y="462">▚▚</text><text x="1806" y="118">▚▚</text>
      </g>`;
    r.appendChild(bgSvg);

    // 中部柔光弧（全息光带）
    glowArc = document.createElement('div');
    Object.assign(glowArc.style, { position: 'absolute', left: '1040px', top: '80px', width: '230px', height: '760px', borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 50%, rgba(190,214,212,.42) 0%, rgba(120,160,164,.26) 30%, rgba(40,70,76,.10) 55%, rgba(0,0,0,0) 72%)', filter: 'blur(10px)', transform: 'rotate(14deg)' });
    r.appendChild(glowArc);

    // 底部网点地面（整幅宽）
    footCv = canvasEl(480, 84, 0, 746, 1920, 336);
    {
      const x = footCv.getContext('2d');
      const tmp = document.createElement('canvas'); tmp.width = 480; tmp.height = 84; const tx = tmp.getContext('2d');
      drawHalftone(tx, 480, 84, 5, true);
      x.drawImage(tmp, 0, 0, 480, 84, 0, 0, 480, 336);
    }
    r.appendChild(footCv);
    // 底部重复小字
    foot = document.createElement('div');
    Object.assign(foot.style, { position: 'absolute', left: '0px', top: '838px', width: '2000px', height: '20px', fontFamily: 'var(--f-mono)', fontSize: '13px', letterSpacing: '2px', color: 'rgba(236,240,224,.42)', whiteSpace: 'nowrap', overflow: 'hidden' });
    // 彩蛋（?eggs=0 可关）：底部滚动条藏一串 hex —— UTF-8 字节 e696b0e5b9b4e5bfabe4b990 解出「新年快乐」
    const eggOn = !/[?&]eggs=0(&|$)/.test(location.search);
    foot.textContent = Array.from({ length: 12 }, (_, i) => (eggOn && i === 2)
      ? `${TXT.tabLabelB}      ${TXT.tabLabelC}      ${TXT.tabNo}      e696b0e5b9b4e5bfabe4b990      ${TXT.tabFooter}`
      : `${TXT.tabLabelB}      ${TXT.tabLabelC}      ${TXT.tabNo}      ${TXT.tabFooter}`).join('        ');
    r.appendChild(foot);

    // 竖条定义：每列是一条“无限长条”——左一/左三顶端固定向下伸出、左二底端固定向上伸出、右侧一条静止
    const COLS = [
      // 左一：顶端固定，随时间向下伸长（内容随伸长从顶部流出）
      { x: 270, y: 124, w: 118, anchor: 'top', ext0: 540, extSp: 330, segs: [['photo', 104], ['dark', 330], ['band', 78], ['dark', 66], ['halftone', 84]], seed: 3, tag: true },
      // 左二：底端固定，随时间向上伸长（长条顶端带着前沿内容上移）
      { x: 432, w: 86, anchor: 'bottom', ext0: 430, extSp: 300, segs: [['photo', 160], ['dark', 30], ['photo', 220], ['dark', 46], ['photo', 120], ['halftone', 70]], seed: 5, tagLabel: true },
      // 左三：顶端固定，向下伸长
      { x: 732, y: 120, w: 122, anchor: 'top', ext0: 230, extSp: 450, segs: [['photo', 100], ['dark', 250], ['band', 74], ['dark', 60], ['photo', 130]], seed: 7 },
      // 右侧：静止长条
      { x: 1548, y: 124, w: 106, anchor: 'static', segs: [['photo', 180], ['dark', 256], ['band', 70], ['dark', 46], ['photo', 150], ['band', 56], ['photo', 120]], seed: 9, tag: true },
    ];
    for (const c of COLS) {
      const col = { ...c, segEls: [] };
      const totalH = c.segs.reduce((a, [, h]) => a + h, 0);
      // 列窗口（裁剪，长度随时间增长）+ 循环轨道（首尾相接的多份胶片，任意长度/偏移都能无缝衔接）
      const wrapEl = document.createElement('div');
      const initExt = c.anchor === 'static' ? totalH : c.ext0;
      const initTop = c.anchor === 'bottom' ? 1080 - initExt : c.y;
      Object.assign(wrapEl.style, { position: 'absolute', left: c.x + 'px', top: initTop + 'px', width: c.w + 'px', height: initExt + 'px', overflow: 'hidden' });
      const trackEl = document.createElement('div');
      Object.assign(trackEl.style, { position: 'absolute', left: '0px', top: '0px', width: c.w + 'px', willChange: 'transform' });
      wrapEl.appendChild(trackEl); r.appendChild(wrapEl);
      const kMin = c.anchor === 'top' ? -1 : 0;
      const kMax = c.anchor === 'static' ? 0 : Math.ceil(1120 / totalH);
      for (let k = kMin; k <= kMax; k++) {
        let y = 0;
        for (const [kind, h] of c.segs) {
          const cv = canvasEl(c.w, h, 0, k * totalH + y, c.w, h);
          trackEl.appendChild(cv);
          col.segEls.push({ cv, kind, h, y, seed: c.seed + y });
          y += h;
        }
      }
      col.totalH = totalH; col.wrapEl = wrapEl; col.trackEl = trackEl;
      // 首帧绘制
      columns.push(col);
    }
    // 底部网点地面重新压到竖条之上（与原片一致：下伸的竖条没入网点地面）
    r.appendChild(footCv); r.appendChild(foot);
    const paintCols = (tick) => {
      for (const col of columns) for (const sgm of col.segEls) {
        const x = sgm.cv.getContext('2d'); const w = sgm.cv.width, h = sgm.cv.height;
        if (sgm.kind === 'photo') drawPhoto(x, w, h, sgm.seed + tick * 3, (sgm.seed % 2));
        else if (sgm.kind === 'dark') { x.fillStyle = '#0b1215'; x.fillRect(0, 0, w, h); x.fillStyle = `rgba(90,130,136,${0.10 + 0.08 * Math.sin(tick * 2 + sgm.seed)})`; x.fillRect(0, (tick * 37 + sgm.seed * 13) % h, w, 2); }
        else if (sgm.kind === 'band') drawBand(x, w, h, sgm.seed + tick);
        else drawHalftone(x, w, h, sgm.seed, false);
      }
    };
    s.paintCols = paintCols; paintCols(0);

    // 四瓣花徽记（占位）
    emblem = document.createElement('div');
    Object.assign(emblem.style, { position: 'absolute', left: '438px', top: '302px', width: '82px', height: '82px', background: '#efe8cc', borderRadius: '4px', boxShadow: '0 0 0 2px #efe8cc' });
    emblem.className = 'slot'; emblem.dataset.slot = 'tabEmblem';
    emblem.innerHTML = `<svg viewBox="0 0 82 82" width="82" height="82"><g fill="#10191b">
      <path d="M41 8 L50 28 L41 41 L32 28 Z"/><path d="M41 74 L50 54 L41 41 L32 54 Z"/>
      <path d="M8 41 L28 32 L41 41 L28 50 Z"/><path d="M74 41 L54 32 L41 41 L54 50 Z"/>
      <circle cx="41" cy="41" r="4" fill="#efe8cc"/></g></svg>`;
    r.appendChild(emblem);

    // 小标签（cream 小方块上的深色编号）
    const miniTag = (txt, x, y, w = 30, h = 15) => {
      const e = document.createElement('div');
      e.textContent = txt;
      Object.assign(e.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', background: '#efe8cc', color: '#15201f', fontFamily: 'var(--f-din)', fontWeight: '700', fontSize: '12px', lineHeight: h + 'px', textAlign: 'center', letterSpacing: '1px' });
      r.appendChild(e); return e;
    };
    labels.push(miniTag('00', 358, 136), miniTag('00', 1632, 130));
    // 文本标签
    const mk = (txt, x, y, o = {}) => { const e = T(txt, x, y, { cls: 'mono slot', size: o.size || 13, weight: o.weight || 500, color: o.color || 'rgba(232,240,230,.88)', ls: o.ls || '0.08em' }); e.dataset.slot = o.slot || 'tabLbl'; r.appendChild(e); labels.push(e); return e; };
    mk(TXT.tabLabelA, 208, 160, { slot: 'tabLabelA' }); mk(TXT.tabLabelA, 204, 278, { slot: 'tabLabelA' });
    mk(TXT.tabLabelB, 200, 544, { slot: 'tabLabelB' }); mk(TXT.tabLabelB, 203, 664, { slot: 'tabLabelB' });
    mk(TXT.tabLabelC, 388, 680, { slot: 'tabLabelC' }); mk(TXT.tabLabelC, 675, 430, { slot: 'tabLabelC' });
    mk(TXT.tabLabelA, 1522, 132, { slot: 'tabLabelA' });
    mk(TXT.tabNo, 436, 470, { slot: 'tabNo', size: 22, weight: 700, cls: 'din slot' });
    mk(TXT.tabNo, 1570, 638, { slot: 'tabNo', size: 22, weight: 700, cls: 'din slot' });
    mk(TXT.tabFooter, 468, 640, { slot: 'tabFooter', size: 11, color: 'rgba(20,32,32,.82)' });
    mk(TXT.tabFooter, 1600, 800, { slot: 'tabFooter', size: 11, color: 'rgba(20,32,32,.82)' });
    mk(TXT.tabLabelB, 1688, 332, { slot: 'tabLabelB', size: 20, weight: 600, color: 'rgba(234,242,230,.92)' });
    mk(TXT.tabLabelC, 1505, 530, { slot: 'tabLabelC' });
  };
  s.update = (t) => {
    const tick = Math.floor(t * 12.5);
    if (s._tick !== tick) { s._tick = tick; s.paintCols(tick); }
    const rnd = mulberry32(tick * 41 + 9);
    // 竖条故障抖动（轻微水平偏移）+ 无限长条伸缩：左一/左三自顶向下伸长，左二自底向上伸长，右侧静止
    const lt = t - 13.80;
    columns.forEach((col, ci) => {
      const j = (tick % 3 === 0) ? (rnd() - 0.5) * 10 : 0;
      const jy = (rnd() - 0.5) * 2;
      col.wrapEl.style.transform = `translateX(${j.toFixed(1)}px)`;
      if (col.anchor === 'static') { col.trackEl.style.transform = `translateY(${jy.toFixed(2)}px)`; return; }
      const ext = Math.max(40, col.ext0 + lt * col.extSp);
      if (col.anchor === 'top') {
        col.wrapEl.style.top = col.y + 'px';
        col.wrapEl.style.height = ext.toFixed(1) + 'px';
        const off = ((ext % col.totalH) + col.totalH) % col.totalH;     // 内容随伸长自顶部向下流出
        col.trackEl.style.transform = `translateY(${(off + jy).toFixed(2)}px)`;
      } else {
        col.wrapEl.style.top = (1080 - ext).toFixed(1) + 'px';
        col.wrapEl.style.height = ext.toFixed(1) + 'px';
        col.trackEl.style.transform = `translateY(${jy.toFixed(2)}px)`;  // 内容随前沿一起上移
      }
    });
    emblem.style.transform = `scale(${(1 + 0.03 * Math.sin(t * 22)).toFixed(3)})`;
    emblem.style.filter = `brightness(${(0.92 + 0.12 * rnd()).toFixed(2)})`;
    foot.style.transform = `translateX(${(-((t - 13.8) * 60) % 420).toFixed(1)}px)`;
    glowArc.style.opacity = (0.75 + 0.25 * Math.sin(t * 5.2)).toFixed(2);
    // 整屏抖动
    const jx = (rnd() - 0.5) * 5 * (tick % 2), jy = (rnd() - 0.5) * 2;
    s.domRoot.style.transform = `translate(${jx.toFixed(1)}px, ${jy.toFixed(1)}px)`;
    s.domRoot.style.opacity = (seg(t, 13.8, 13.84) * (1 - seg(t, 14.70, 14.76))).toFixed(3);
    // 白闪余辉
    app.setFlash(0.85 * Math.pow(1 - seg(t, 13.80, 13.98), 2));
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 05 conveyor [14.76, 15.80) — 暗场斜向故障滑轨 + 玻璃竖屏
// ════════════════════════════════════════════════════════════════════════════
export function shotConveyor(app) {
  const s = makeDOM(app, 'conveyor', 14.76, 15.80);
  let wrap, hudCv, hudX, glowCv, glowX, vig, track;
  const CX = 845, CY = 492;
  const rnd = mulberry32(5858);

  // 回波点云团：每团由数十个小点聚成（参考片核心特征）
  const blobs = [];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, rr = 45 + Math.pow(rnd(), 0.8) * 425;
    const n = 34 + Math.floor(rnd() * 44);
    const spread = 10 + rnd() * 34;
    const pts = [];
    for (let j = 0; j < n; j++) {
      const ga = rnd() * TAU, gr = Math.pow(rnd(), 0.6) * spread;
      pts.push({ dx: Math.cos(ga) * gr * (1 + rnd() * 0.9), dy: Math.sin(ga) * gr * 0.82, s: 0.8 + rnd() * 1.9, ph: rnd() * TAU });
    }
    blobs.push({ a, rr, pts, core: 2.5 + rnd() * 4.5, ph: rnd() * TAU });
  }
  // 中心粒子簇
  const pips = [];
  for (let i = 0; i < 20; i++) {
    const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 40;
    pips.push({ a, rr, s: 1 + rnd() * 2.4, ph: rnd() * TAU });
  }
  // 断续虚线弧环（不同半径、随机起止与疏密）
  const arcs = [];
  for (let i = 0; i < 18; i++) {
    arcs.push({ r: 105 + i * 21 + rnd() * 14, a0: rnd() * TAU, len: 0.5 + rnd() * 2.8, dash: 3 + rnd() * 13, gap: 3 + rnd() * 11, w: 0.9 + rnd() * 0.9, op: 0.4 + rnd() * 0.36 });
  }
  // 盘外边缘数字串 / 小方块 / 角标
  const edge = [];
  const erng = mulberry32(4411);
  for (let i = 0; i < 34; i++) {
    const left = erng() < 0.5;
    edge.push({
      x: left ? 40 + erng() * 230 : 1470 + erng() * 380,
      y: 90 + erng() * 850,
      str: String(Math.floor(erng() * 900) + 100) + (erng() < 0.4 ? '.' + Math.floor(erng() * 9) : ''),
      op: 0.16 + erng() * 0.3, vert: erng() < 0.3, size: 10 + Math.floor(erng() * 3),
    });
  }
  // 盘内细碎数据群（数字串 / 短横线 / 微方块，散布在各环带之间）
  const inner = [];
  const irnd = mulberry32(7723);
  for (let i = 0; i < 46; i++) {
    const a = irnd() * TAU, rr = 95 + irnd() * 340;
    const kind = irnd();
    inner.push({
      a, rr,
      str: kind < 0.55 ? String(Math.floor(irnd() * 900) + 100) : '',
      line: kind >= 0.55 && kind < 0.82, box: kind >= 0.82,
      ln: 10 + irnd() * 26, bw: 6 + irnd() * 12, bh: 4 + irnd() * 8,
      op: 0.2 + irnd() * 0.28, rot: (irnd() - 0.5) * 1.2,
    });
  }
  // 边缘数据群扩容（18 → 34）+ 短横线元素
  const boxes = [
    { x: 118, y: 470, w: 108, h: 84, tag: 'NIT', op: 0.55 },
    { x: 1560, y: 420, w: 96, h: 76, tag: '(M)', op: 0.5 },
    { x: 1650, y: 130, w: 58, h: 58, tag: '', op: 0.4 },
    { x: 240, y: 800, w: 46, h: 46, tag: '', op: 0.35 },
  ];

  const drawHud = (tick) => {
    const x = hudX; const W = 1920, H = 1080;
    x.setTransform(1.5, 0, 0, 1.5, 0, 0);
    x.clearRect(0, 0, W, H);
    const CY2 = (a) => `rgba(96,224,224,${a})`;
    const CY3 = (a) => `rgba(150,240,238,${a})`;
    const CW = (a) => `rgba(224,250,250,${a})`;
    const tw = (i) => 0.5 + 0.5 * Math.sin(tick * 0.85 + i * 2.13);
    x.lineCap = 'round';

    // ── 背景暗机械面板（比底色略亮的深块）──
    x.fillStyle = 'rgba(10,22,26,0.42)';
    x.fillRect(1330, 60, 420, 300); x.fillRect(1450, 700, 380, 260); x.fillRect(60, 620, 260, 200);
    x.fillStyle = 'rgba(14,30,35,0.4)';
    x.fillRect(1380, 100, 320, 100); x.fillRect(1500, 740, 280, 80);
    x.strokeStyle = CY2(0.1); x.lineWidth = 1;
    x.strokeRect(1330.5, 60.5, 420, 300); x.strokeRect(1450.5, 700.5, 380, 260);

    // ── 发光层（lighter）──
    x.save(); x.globalCompositeOperation = 'lighter';
    x.translate(CX, CY); x.scale(1, 0.965); x.rotate(-0.05 + Math.sin(tick * 0.011) * 0.02);

    // 外圈暗虚线大环
    x.strokeStyle = CY2(0.26); x.lineWidth = 1.1; x.setLineDash([3, 7]);
    x.beginPath(); x.arc(0, 0, 528, 0, TAU); x.stroke();
    x.beginPath(); x.arc(0, 0, 560, rnd() * TAU, rnd() * TAU + 2.2); x.stroke(); x.setLineDash([]);

    // 放射线：水平虚线贯穿 + 垂直 + 两条斜线
    x.setLineDash([9, 8]);
    x.strokeStyle = CY2(0.42); x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(-640, 0); x.lineTo(640, 0); x.stroke();
    x.beginPath(); x.moveTo(0, -560); x.lineTo(0, 560); x.stroke();
    x.strokeStyle = CY2(0.3);
    x.beginPath(); x.moveTo(-450, -450); x.lineTo(450, 450); x.stroke();
    x.setLineDash([]);
    // 中心向右下的实线箭头虚线
    x.strokeStyle = CY3(0.4); x.setLineDash([6, 6]);
    x.beginPath(); x.moveTo(40, 30); x.lineTo(230, 170); x.stroke(); x.setLineDash([]);
    x.strokeStyle = CY3(0.5); x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(230, 170); x.lineTo(216, 158); x.moveTo(230, 170); x.lineTo(214, 176); x.stroke();

    // 实线基准环
    x.strokeStyle = CY2(0.5); x.lineWidth = 1.4;
    x.beginPath(); x.arc(0, 0, 372, 0, TAU); x.stroke();
    x.strokeStyle = CY2(0.32); x.beginPath(); x.arc(0, 0, 160, 0, TAU); x.stroke();

    // 断续虚线弧环
    arcs.forEach((c, i) => {
      x.strokeStyle = CY2(c.op * (0.75 + 0.25 * tw(i))); x.lineWidth = c.w;
      x.setLineDash([c.dash, c.gap]);
      x.beginPath(); x.arc(0, 0, c.r, c.a0, c.a0 + c.len); x.stroke();
      x.setLineDash([]);
    });

    // 密集角度刻度环（每 2°）+ 数字（每 20°，径向朝向）
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * TAU, long = i % 5 === 0;
      const r0 = 438, r1 = 438 + (long ? 15 : 7);
      x.strokeStyle = CY2(long ? 0.72 : 0.45); x.lineWidth = long ? 1.8 : 1.1;
      x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); x.stroke();
      if (i % 10 === 0) {
        x.save(); x.rotate(a); x.translate(0, 472); x.rotate(Math.PI / 2);
        x.fillStyle = CY2(0.62); x.font = '13px Consolas,monospace'; x.textAlign = 'center';
        x.fillText(String(i * 2).padStart(3, '0'), 0, 4); x.restore();
      }
    }

    // 扫描线（快转）+ 宽扇形尾迹
    const sa = tick * 0.11;
    const wedge = x.createRadialGradient(0, 0, 30, 0, 0, 440);
    wedge.addColorStop(0, CY2(0.16)); wedge.addColorStop(0.75, CY2(0.06)); wedge.addColorStop(1, CY2(0));
    x.fillStyle = wedge;
    x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 440, sa - 0.95, sa); x.closePath(); x.fill();
    for (let k = 0; k < 3; k++) {
      const aa = sa - k * 0.05;
      const sg = x.createLinearGradient(0, 0, Math.cos(aa) * 440, Math.sin(aa) * 440);
      sg.addColorStop(0, CY2(k === 0 ? 0.7 : 0.22)); sg.addColorStop(1, CY2(0));
      x.strokeStyle = sg; x.lineWidth = k === 0 ? 2.6 : 2;
      x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(aa) * 440, Math.sin(aa) * 440); x.stroke();
    }

    // 盘内细碎数据群
    for (const c of inner) {
      const px = Math.cos(c.a) * c.rr, py = Math.sin(c.a) * c.rr;
      x.save(); x.translate(px, py); x.rotate(c.rot);
      const k = 0.7 + 0.3 * Math.sin(tick * 0.6 + c.rr);
      if (c.str) {
        x.fillStyle = CY2(c.op * k); x.font = '10px Consolas,monospace';
        x.fillText(c.str, 0, 0);
      } else if (c.line) {
        x.strokeStyle = CY2(c.op * k); x.lineWidth = 1.4;
        x.beginPath(); x.moveTo(-c.ln / 2, 0); x.lineTo(c.ln / 2, 0); x.stroke();
      } else {
        x.strokeStyle = CY2(c.op * k); x.lineWidth = 1;
        x.strokeRect(-c.bw / 2, -c.bh / 2, c.bw, c.bh);
      }
      x.restore();
    }

    // 回波点云团（双层点模拟辉光）
    blobs.forEach((b, bi) => {
      const px = Math.cos(b.a) * b.rr, py = Math.sin(b.a) * b.rr;
      const bk = 0.75 + 0.25 * Math.sin(tick * 0.7 + b.ph);
      x.save(); x.translate(px, py);
      for (const p of b.pts) {
        const k = (0.4 + 0.6 * Math.sin(tick * 1.1 + p.ph)) * bk;
        x.fillStyle = CY2(0.19 * k);
        x.beginPath(); x.arc(p.dx, p.dy, p.s * 3.2, 0, TAU); x.fill();
        x.fillStyle = CY3(0.55 * k);
        x.beginPath(); x.arc(p.dx, p.dy, p.s, 0, TAU); x.fill();
        if (p.s > 2.1) { x.fillStyle = CW(0.42 * k); x.beginPath(); x.arc(p.dx, p.dy, p.s * 0.45, 0, TAU); x.fill(); }
      }
      // 团块核心亮点
      x.shadowColor = CY3(0.9); x.shadowBlur = 22;
      x.fillStyle = CW(0.8 * bk);
      x.beginPath(); x.arc(0, 0, b.core * bk, 0, TAU); x.fill();
      x.shadowBlur = 0;
      x.restore();
    });

    // 中心内圈细刻度 + 8 段小弧 + 微数据
    x.strokeStyle = CY2(0.4); x.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU;
      x.beginPath(); x.moveTo(Math.cos(a) * 96, Math.sin(a) * 96); x.lineTo(Math.cos(a) * 106, Math.sin(a) * 106); x.stroke();
    }
    for (let k = 0; k < 8; k++) {
      const a0 = k * TAU / 8 + 0.06;
      x.strokeStyle = CY2(0.3);
      x.beginPath(); x.arc(0, 0, 120, a0, a0 + TAU / 8 - 0.12); x.stroke();
    }
    x.fillStyle = CY2(0.4); x.font = '10px Consolas,monospace'; x.textAlign = 'center';
    x.save(); x.rotate(0.5); x.translate(0, -140); x.rotate(Math.PI / 2);
    x.fillText('0.87', 0, 0); x.restore();
    x.save(); x.rotate(2.6); x.translate(0, -146); x.rotate(Math.PI / 2);
    x.fillText('S-4', 0, 0); x.restore();
    x.textAlign = 'left';

    // 中心 C 弧（开口朝右下）+ 白核 + 黄点
    x.save(); x.shadowColor = CY3(0.95); x.shadowBlur = 18;
    x.strokeStyle = CY3(1); x.lineWidth = 5;
    x.beginPath(); x.arc(0, 0, 54, Math.PI * 0.30, Math.PI * 1.72); x.stroke(); x.restore();
    pips.forEach((p, i) => {
      const k = 0.4 + 0.6 * Math.sin(tick * 1.2 + p.ph);
      x.fillStyle = CW(0.65 * k);
      x.beginPath(); x.arc(Math.cos(p.a) * p.rr, Math.sin(p.a) * p.rr, p.s, 0, TAU); x.fill();
    });
    x.shadowColor = CW(0.9); x.shadowBlur = 16;
    x.fillStyle = CW(1); x.beginPath(); x.arc(0, 0, 4.5, 0, TAU); x.fill();
    x.shadowBlur = 0;
    x.fillStyle = 'rgba(255,206,96,0.95)'; x.shadowColor = 'rgba(255,206,96,0.9)'; x.shadowBlur = 10;
    x.beginPath(); x.arc(26, -8, 4, 0, TAU); x.fill(); x.shadowBlur = 0;
    x.restore(); // lighter + 平移结束

    // ── 盘外数据群（普通混合）──
    for (const e of edge) {
      x.fillStyle = CY2(e.op * (0.7 + 0.3 * Math.sin(tick * 0.6 + e.x)));
      x.font = e.size + 'px Consolas,monospace';
      if (e.vert) {
        x.save(); x.translate(e.x, e.y); x.rotate(Math.PI / 2);
        x.fillText(e.str, 0, 0); x.restore();
      } else x.fillText(e.str, e.x, e.y);
    }
    for (const b of boxes) {
      const k = 0.7 + 0.3 * Math.sin(tick * 0.5 + b.x);
      x.strokeStyle = CY2(b.op * k); x.lineWidth = 1.3;
      x.strokeRect(b.x, b.y, b.w, b.h);
      // 四角小角标
      x.strokeStyle = CY2(b.op * k + 0.1); x.lineWidth = 2.4;
      const c2 = 10;
      x.beginPath();
      x.moveTo(b.x - 4, b.y + c2); x.lineTo(b.x - 4, b.y - 4); x.lineTo(b.x + c2, b.y - 4);
      x.moveTo(b.x + b.w - c2, b.y - 4); x.lineTo(b.x + b.w + 4, b.y - 4); x.lineTo(b.x + b.w + 4, b.y + c2);
      x.moveTo(b.x + b.w + 4, b.y + b.h - c2); x.lineTo(b.x + b.w + 4, b.y + b.h + 4); x.lineTo(b.x + b.w - c2, b.y + b.h + 4);
      x.moveTo(b.x + c2, b.y + b.h + 4); x.lineTo(b.x - 4, b.y + b.h + 4); x.lineTo(b.x - 4, b.y + b.h - c2);
      x.stroke();
      if (b.tag) {
        x.fillStyle = CY2(b.op + 0.15); x.font = '16px Consolas,monospace'; x.textAlign = 'center';
        x.fillText(b.tag, b.x + b.w / 2, b.y + b.h / 2 + 5); x.textAlign = 'left';
      }
    }
    // 左右竖向短刻度列
    x.strokeStyle = CY2(0.3); x.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      x.beginPath(); x.moveTo(96, 180 + i * 34); x.lineTo(130, 180 + i * 34); x.stroke();
      x.beginPath(); x.moveTo(1790 - i * 26, 200 + i * 40); x.lineTo(1790 - i * 26, 232 + i * 40); x.stroke();
    }
    x.fillStyle = CW(0.7); x.beginPath(); x.arc(64, 356, 4.5, 0, TAU); x.fill();
    x.beginPath(); x.arc(1856, 500, 4.5, 0, TAU); x.fill();
  };

  s.build = () => {
    const r = s.domRoot;
    wrap = document.createElement('div');
    wrap.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;background:radial-gradient(ellipse at 44% 46%, #071316 0%, #030709 55%, #010203 100%)';
    r.appendChild(wrap);
    hudCv = canvasEl(2880, 1620, 0, 0, 1920, 1080);
    hudX = hudCv.getContext('2d');
    wrap.appendChild(hudCv);
    // 伪 bloom：同一画面降采样 + 模糊 + screen 叠加
    glowCv = canvasEl(1440, 810, 0, 0, 1920, 1080);
    glowX = glowCv.getContext('2d');
    Object.assign(glowCv.style, { mixBlendMode: 'screen', opacity: '0.95' });
    wrap.appendChild(glowCv);
    vig = document.createElement('div');
    vig.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;background:radial-gradient(ellipse at 44% 46%, rgba(0,0,0,0) 38%, rgba(0,0,0,.5) 78%, rgba(0,0,0,.8) 100%)';
    wrap.appendChild(vig);
    track = document.createElement('div');
    track.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;background:repeating-linear-gradient(180deg, rgba(255,255,255,.11) 0 1px, rgba(0,0,0,0) 1px 4px);opacity:.5;mixBlendMode:overlay';
    wrap.appendChild(track);
  };
  s.update = (t) => {
    const lt = t - 14.76; const tick = Math.floor(t * 12.5);
    drawHud(tick);
    glowX.clearRect(0, 0, 1440, 810);
    glowX.filter = 'blur(9px) brightness(1.02) saturate(1.55)';
    glowX.drawImage(hudCv, 0, 0, 1440, 810);
    glowX.filter = 'none';
    const zoom = 1.04 + 0.035 * (lt / 1.04);
    hudCv.style.transform = `translate(${(Math.sin(lt * 5.3) * 5).toFixed(1)}px, ${(Math.cos(lt * 4.1) * 5).toFixed(1)}px) scale(${zoom.toFixed(4)})`;
    s.domRoot.style.opacity = (seg(t, 14.76, 14.84) * (1 - seg(t, 15.62, 15.80))).toFixed(3);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 06 orrery [15.80, 17.60) — 线框轨道球 HUD（按 16.2s 原片逐元素定位）
// ════════════════════════════════════════════════════════════════════════════
export function shotOrrery(app) {
  const s = makeGL(app, 'orrery', 15.80, 17.60, 40);
  // 屏幕像素 → 世界：z=-15, d=15, fov40 → 每像素 2*tan20*15/1080
  const PX = 2 * Math.tan(20 * Math.PI / 180) * 15 / 1080;
  const CXpx = 960, CYpx = 537;
  let bgQuad, bigArcs, sphereGlow, discs, orbitG, outerG, coreG, burstG, burstParts = [], labels, dust;
  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.004, 0.007, 0.008], [0.008, 0.014, 0.016], [0.004, 0.007, 0.008], { vig: 0.25 });
    sc.add(bgQuad);

    // 背景巨大暗弧（几乎不可见的环形结构）
    bigArcs = new THREE.Group(); sc.add(bigArcs);
    const mkArc = (rPx, a0, a1, op = 0.09, z = -14.5, color = 0x6d9a9e, parent = bigArcs) => {
      const pts = []; const r = rPx * PX * (15 / 14.5);
      for (let i = 0; i <= 90; i++) { const a = a0 + (a1 - a0) * i / 90; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
      l.position.set(0, 0.06, z); parent.add(l); return l;
    };
    // 大背景弧（原片：半径约 700-900px 的微弱圆弧）
    mkArc(760, -0.2, 1.5, 0.085, -14.0); mkArc(900, 0.6, 2.2, 0.07, -14.0); mkArc(700, 2.9, 4.4, 0.06, -14.2, 0x5e8b90);
    // 背景斜向柔和光带（用大号 glow sprite）
    const band = namedGlow('teal', 0x395f66, 0.16, 16); band.position.set(-2.6, -2.0, -16); band.scale.set(22, 15, 1); sc.add(band);

    // 外圈青色环（半径 300px，厚 ~5px）
    outerG = new THREE.Group(); outerG.position.set(0, 0.06, -15); sc.add(outerG); s.outerG = outerG;
    const R1 = 300 * PX, R2 = 270 * PX;
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x4a7f85, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(R1 - 0.035, R1 + 0.012, 160, 1), ringMat); outerG.add(ring);
    const ringIn = new THREE.Mesh(new THREE.RingGeometry(R1 - 0.075, R1 - 0.045, 160, 1), new THREE.MeshBasicMaterial({ color: 0x284b50, side: THREE.DoubleSide })); outerG.add(ringIn);
    // 环上刻度（每隔 3° 一短划，含几处高亮长划）
    const tp = [];
    for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; const long = i % 10 === 0; const r0 = R1 - 0.05, r1 = R1 - (long ? 0.16 : 0.09); tp.push(Math.cos(a) * r0, Math.sin(a) * r0, 0.01, Math.cos(a) * r1, Math.sin(a) * r1, 0.01); }
    const ticks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)), new THREE.LineBasicMaterial({ color: 0x9cc4c6, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })); outerG.add(ticks);
    // 内圈米白细环（270px），带几处断口
    const ip = [];
    for (let k = 0; k < 4; k++) {
      const a0 = k * Math.PI / 2 + 0.035, a1 = (k + 1) * Math.PI / 2 - 0.035;
      for (let i = 0; i < 46; i++) { const a = a0 + (a1 - a0) * i / 46, b = a0 + (a1 - a0) * (i + 1) / 46; ip.push(Math.cos(a) * R2, Math.sin(a) * R2, 0.015, Math.cos(b) * R2, Math.sin(b) * R2, 0.015); }
    }
    outerG.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)), new THREE.LineBasicMaterial({ color: 0xe9e2c8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })));
    // 四向主轴短线（N/E/S/W）
    const axp = [];
    for (const a of [Math.PI / 2, 0, -Math.PI / 2, Math.PI]) { const c = Math.cos(a), s_ = Math.sin(a); axp.push(c * (R2 - 0.2), s_ * (R2 - 0.2), 0.02, c * R2, s_ * R2, 0.02); }
    outerG.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(axp, 3)), new THREE.LineBasicMaterial({ color: 0xe9e2c8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })));

    // 球内发光（受限于内圈的径向蓝青渐变）
    const glowMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform float uT, uK; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        void main(){
          vec2 p = vUv - 0.5; float r = length(p) * 2.0;
          float disc = 1.0 - smoothstep(0.975, 1.0, r);
          vec3 dark = vec3(0.012, 0.035, 0.045), mid = vec3(0.09, 0.24, 0.28), hot = vec3(0.55, 0.86, 0.92);
          float g = exp(-r * r * 3.2) * 0.75 + exp(-r * r * 14.0) * 0.55;
          vec3 c = mix(dark, mid, smoothstep(1.0, 0.15, r));
          c += hot * g * 0.55;
          // 云雾噪声
          float n = 0.0; vec2 q = vUv * 7.0 + uT * 0.15;
          n += 0.5 * h(floor(q)); q *= 2.0; n += 0.25 * h(floor(q) + 3.0); q *= 2.0; n += 0.125 * h(floor(q) + 7.0);
          c += vec3(0.14, 0.30, 0.34) * (n - 0.4) * exp(-r * r * 3.5) * 0.9;
          gl_FragColor = vec4(c * disc * uK, 1.0);
        }`,
      transparent: true, depthWrite: false,
    });
    sphereGlow = new THREE.Mesh(new THREE.PlaneGeometry(R2 * 2.02, R2 * 2.02), glowMat);
    sphereGlow.position.set(0, 0.06, -15.05); sc.add(sphereGlow);

    // 轨道曲线（米白实线）+ 虚线内轨
    orbitG = new THREE.Group(); orbitG.position.set(0, 0.06, -15.0); sc.add(orbitG); s.orbitG = orbitG;
    const mkEll = (rx, ry, rot, a0, a1, color, op) => {
      const pts = []; for (let i = 0; i <= 140; i++) { const a = a0 + (a1 - a0) * i / 140; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; pts.push(new THREE.Vector3(x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot), 0)); }
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending })); orbitG.add(l); return l;
    };
    const W = (px) => px * PX;
    // 两条主轨道（椭圆，互相交叉）
    mkEll(W(215), W(128), -0.62, 0, TAU, 0xefe8cc, 0.92);
    mkEll(W(200), W(92), 0.42, 0, TAU, 0xefe8cc, 0.85);
    mkEll(W(238), W(52), 2.55, 0, TAU, 0xefe8cc, 0.6);
    // 虚线内轨
    const dashed = (rx, ry, rot, a0, a1, op = 0.55) => {
      const pts = []; for (let i = 0; i <= 160; i++) { const a = a0 + (a1 - a0) * i / 160; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; pts.push(new THREE.Vector3(x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot), 0.01)); }
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xdfe6cc, dashSize: 0.06, gapSize: 0.05, transparent: true, opacity: op, blending: THREE.AdditiveBlending }));
      l.computeLineDistances(); orbitG.add(l); return l;
    };
    dashed(W(150), W(96), -0.35, 0.2, 3.4, 0.6); dashed(W(120), W(60), 0.9, 0.4, 3.0, 0.5); dashed(W(92), W(70), -1.2, 0.2, 2.8, 0.55);
    // 轨道上的小方块/菱形标记
    const mkMark = (px, py, size = 9, diamond = false) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W(size) * 2, W(size) * 2), new THREE.MeshBasicMaterial({ color: 0xf1ead0 }));
      m.position.set(W(px), W(py), 0.03); m.rotation.z = diamond ? Math.PI / 4 : 0; orbitG.add(m); return m;
    };
    s.marks = [
      mkMark(-148, 80, 8), mkMark(-116, -2, 7, true), mkMark(-96, -30, 8), mkMark(-86, -38, 7), mkMark(-30, -60, 7), mkMark(-22, -100, 8, true), mkMark(118, -38, 8), mkMark(126, -24, 7), mkMark(0, 12, 6, true), mkMark(22, -16, 7),
    ];
    // 中央核心光
    coreG = new THREE.Group(); coreG.position.set(0, 0.06, -14.9); sc.add(coreG); s.coreG = coreG;
    coreG.add(namedGlow('teal', 0x8fd8e0, 0.5, 3.2));
    coreG.add(namedGlow('blue', 0xcfeef6, 0.55, 1.1));
    const cw = namedGlow('white', 0xffffff, 0.9, 0.38); coreG.add(cw); s.coreW = cw;

    // 闪爆
    burstG = new THREE.Group(); burstG.position.set(0, 0.06, -14.5); sc.add(burstG);
    const b1 = namedGlow('white', 0xffffff, 0, 9), b2 = raySprite(3, 0xe8f6f6, 0, 17), b3 = raySprite(9, 0xcfeef2, 0, 26), b4 = streakSprite(0xd6f4f6, 0, 30, 1.9);
    [b1, b2, b3, b4].forEach((b) => { b.material.depthTest = false; burstG.add(b); });
    b4.scale.set(30, 1.5, 1);
    burstParts = [b1, b2, b3, b4];

    dust = dustField(140, [40, 24, 30], 5, 0x9fc4c8, 0.10, 0.35); dust.position.z = -6; sc.add(dust);

    // ── DOM 标签 ──
    const r = s.domRoot;
    labels = document.createElement('div'); labels.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px'; r.appendChild(labels);
    const lab = (txt, px, py, o = {}) => { const e = T(txt, px, py, { cls: 'mono slot', size: o.size || 15, weight: 600, color: o.color || '#ece5cb', ls: '0.06em', opacity: 0.92 }); e.dataset.slot = o.slot || 'orrLbl'; labels.appendChild(e); return e; };
    // 四向标记（全分辨率坐标）
    lab('N0', 946, 252, { size: 14 }); lab('E0', 1072, 268, { size: 14 }); lab('W0', 874, 808, { size: 14 }); lab('S0', 962, 808, { size: 14 });
    lab('N1', 1070, 472, { size: 13 }); lab(TXT.dgRow1, 1078, 486, { size: 12, color: 'rgba(236,229,203,.85)' });
    lab('E0', 852, 592, { size: 13 }); lab(TXT.dgRow1, 860, 606, { size: 12, color: 'rgba(236,229,203,.85)' });
    lab(TXT.dgRow4, 906, 528, { size: 12, color: 'rgba(236,229,203,.85)' });
    // 沿环的斜排小字
    const rotL = (txt, px, py, deg, o = {}) => { const e = lab(txt, px, py, { ...o, slot: 'orrRing' }); e.style.transform = `rotate(${deg}deg)`; e.style.transformOrigin = '0 0'; return e; };
    rotL(TXT.dgRow2, 1106, 366, 52, { size: 12 }); rotL(TXT.dgRow2, 696, 690, 52, { size: 12 });
    s.labelsEl = labels;
  };
  s.update = (t, app) => {
    const lt = t - 15.80;
    bgQuad.userData.u.uTime.value = t;
    s.outerG.rotation.z = -0.06 + lt * 0.05;
    s.orbitG.rotation.z = lt * 0.09;
    sphereGlow.material.uniforms.uT.value = t;
    s.marks.forEach((m, i) => { m.material.opacity = 0.72 + 0.28 * Math.sin(t * 5 + i * 1.3); m.rotation.z = (i % 2 ? Math.PI / 4 : 0) + 0.08 * Math.sin(t * 2 + i); });
    // 闪爆包络（原片 16.9→17.55，亮度 16.8 起抬升，17.0–17.4 高峰）
    const fl = env(t, 16.86, 17.0, 17.3, 17.56);
    const grow = 1 + 0.5 * smooth(seg(t, 16.86, 17.4));
    burstParts.forEach((b, i) => {
      b.material.opacity = fl * [0.95, 0.8, 0.55, 0.9][i];
      const base = [[9, 9], [17, 17], [26, 26], [30, 1.6]][i];
      b.scale.set(base[0] * grow, base[1] * (i === 3 ? grow : grow), 1);
      b.material.rotation = t * (i % 2 ? -0.22 : 0.16) + i;
    });
    s.coreW.scale.setScalar(0.38 * (1 + 0.9 * fl));
    s.sphereGlowK = 1 + 0.8 * fl; sphereGlow.material.uniforms.uK.value = 1 + 0.75 * fl;
    s.outerG.scale.setScalar(1 + 0.035 * smooth(seg(t, 16.86, 17.45)));
    s.orbitG.scale.setScalar(1 + 0.035 * smooth(seg(t, 16.86, 17.45)));
    const lk = env(t, 15.84, 16.02, 17.32, 17.55);
    labels.style.opacity = lk.toFixed(3);
    labels.style.transform = `translateY(${(lt * -2.2).toFixed(1)}px)`;
    const so = smooth(seg(t, 15.80, 15.98));
    app.post.set({ grain: 0.05, vignette: 0.3, exposure: 1.0 + 0.55 * fl, fade: 0.03 + 0.97 * so, flashAmt: Math.pow(clamp((fl - 0.5) / 0.5), 2) * 0.38, flash: [0.9, 0.98, 1] });
    app.post.setBloom(0.62, 0.8, 0.5);
  };
  return s;
}

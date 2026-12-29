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
    foot.textContent = Array.from({ length: 12 }, () => `${TXT.tabLabelB}      ${TXT.tabLabelC}      ${TXT.tabNo}      ${TXT.tabFooter}`).join('        ');
    r.appendChild(foot);

    // 竖条定义：每列由若干段组成（photo / dark / band / halftone）
    const COLS = [
      { x: 270, y: 124, w: 118, segs: [['photo', 104], ['dark', 330], ['band', 78], ['dark', 66], ['halftone', 84]], seed: 3, tag: true },
      { x: 432, y: 480, w: 86, segs: [['photo', 210], ['dark', 46], ['photo', 114]], seed: 5, tagLabel: true },
      { x: 732, y: 120, w: 122, segs: [['photo', 100], ['dark', 250], ['band', 74]], seed: 7 },
      { x: 1548, y: 124, w: 106, segs: [['photo', 180], ['dark', 256], ['band', 70], ['dark', 46], ['photo', 150]], seed: 9, tag: true },
    ];
    for (const c of COLS) {
      const col = { ...c, segEls: [] };
      let y = c.y;
      for (const [kind, h] of c.segs) {
        const cv = canvasEl(c.w, h, c.x, y, c.w, h);
        col.segEls.push({ cv, kind, h, y, seed: c.seed + y });
        r.appendChild(cv);
        y += h;
      }
      col.totalH = y - c.y;
      // 首帧绘制
      columns.push(col);
    }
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
    // 竖条故障抖动（轻微水平偏移）
    columns.forEach((col, ci) => {
      const j = (tick % 3 === 0) ? (rnd() - 0.5) * 10 : 0;
      const jy = (rnd() - 0.5) * 2;
      for (const sgm of col.segEls) sgm.cv.style.transform = `translate(${j.toFixed(1)}px, ${jy.toFixed(1)}px)`;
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
  let svg, plates = [], panes = [], hero, heroCv, wrap;
  const glitchDots = (cv, tick, seed) => {
    const x = cv.getContext('2d'); const w = cv.width, h = cv.height; const rnd = mulberry32(seed * 733 + tick * 17 + 3);
    x.fillStyle = '#050c0e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const g = rnd(); x.fillStyle = g > 0.68 ? `rgba(224,244,242,${0.5 + rnd() * 0.5})` : g > 0.36 ? `rgba(100,152,158,${0.3 + rnd() * 0.45})` : `rgba(20,40,46,${0.4 + rnd() * 0.4})`;
      x.fillRect(rnd() * w * 0.7, rnd() * h, w * (0.15 + rnd() * 0.7), 1 + rnd() * Math.max(2, h * 0.16));
    }
  };
  s.build = () => {
    const r = s.domRoot;
    wrap = document.createElement('div');
    wrap.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;background:radial-gradient(ellipse at 52% 46%, #101d20 0%, #070d0f 58%, #030506 100%)';
    r.appendChild(wrap);

    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1920 1080');
    svg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    svg.innerHTML = `
      <g fill="none" stroke="rgba(200,230,230,.36)" stroke-width="1.3">
        <path d="M 150 600 L 960 132 L 1770 600 L 960 1010 Z" opacity=".45"/>
        <path d="M 420 600 L 960 300 L 1500 600 L 960 900 Z" opacity=".3"/>
        <path d="M 0 604 H 470 M 1450 572 H 1920" opacity=".45"/>
        <path d="M 860 66 L 1150 66 L 1240 118 L 950 118 Z" opacity=".28"/>
        <path d="M 960 0 V 1080" opacity=".14"/>
        <path d="M 640 120 V 300 M 1290 130 V 300 M 1010 150 V 260" opacity=".25"/>
      </g>
      <g fill="rgba(210,235,232,.55)" font-family="Consolas,monospace" font-size="13" letter-spacing="2">
        <text x="176" y="252">CEL 00</text><text x="1512" y="256">DEP 0.00</text><text x="1512" y="276">GRID 32</text>
      </g>`;
    wrap.appendChild(svg);

    // 斜向滑轨上的故障板
    const N = 14;
    for (let i = 0; i < N; i++) {
      const w = 88 + (i % 4) * 40, h = 26 + (i % 3) * 14;
      const cv = canvasEl(Math.round(w / 1.15), Math.round(h / 1.15), 0, 0, w, h);
      const holder = document.createElement('div');
      holder.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;overflow:hidden;border:1px solid rgba(200,235,235,.32)`;
      holder.appendChild(cv); wrap.appendChild(holder);
      plates.push({ holder, cv, w, h, i, seed: 100 + i });
    }
    // 玻璃竖屏
    const PD = [
      { x: 600, y: 160, w: 92, h: 268, tilt: 5 }, { x: 752, y: 246, w: 120, h: 330, tilt: 4 }, { x: 1204, y: 296, w: 86, h: 250, tilt: 3 },
      { x: 1356, y: 206, w: 110, h: 300, tilt: -2 }, { x: 1002, y: 146, w: 74, h: 200, tilt: 2, tag: true },
    ];
    for (const p of PD) {
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;transform:rotate(${p.tilt}deg);background:linear-gradient(160deg, rgba(150,200,205,.22), rgba(15,30,34,.34) 45%, rgba(120,180,186,.14));border:1px solid rgba(200,235,235,.4);box-shadow:0 0 26px rgba(120,190,195,.10)`;
      d.innerHTML = `<div style="position:absolute;left:10%;top:7%;width:80%;height:86%;border:1px solid rgba(200,235,235,.22)"></div><div style="position:absolute;left:12%;bottom:9%;width:62%;height:20px;background:repeating-linear-gradient(90deg, rgba(220,242,240,.55) 0 2px, transparent 2px 7px);opacity:.65"></div>`;
      if (p.tag) { const tg = document.createElement('div'); tg.textContent = TXT.tabFooter.slice(0, 9); tg.style.cssText = 'position:absolute;left:12%;bottom:24%;font:10px Consolas,monospace;letter-spacing:1px;color:rgba(225,240,238,.8);white-space:nowrap'; d.appendChild(tg); }
      wrap.appendChild(d); panes.push({ d, ...p });
    }
    // 中央主故障板
    hero = document.createElement('div');
    Object.assign(hero.style, { position: 'absolute', left: '742px', top: '468px', width: '300px', height: '236px', border: '1px solid rgba(205,238,238,.55)', transformOrigin: '50% 50%', boxShadow: '0 0 34px rgba(130,200,205,.18)' });
    heroCv = canvasEl(150, 118, 0, 0, 300, 236);
    hero.appendChild(heroCv);
    for (const [css, pos] of [['left:-140px;top:50%;width:120px;height:1px', 1], ['right:-150px;top:20%;width:130px;height:1px', 2]]) {
      const l = document.createElement('div'); l.style.cssText = `position:absolute;${css};background:rgba(210,236,236,.6)`; if (pos === 2) l.style.boxShadow = '0 60px 0 rgba(210,236,236,.34)'; hero.appendChild(l);
    }
    wrap.appendChild(hero);
  };
  s.update = (t) => {
    const lt = t - 14.76; const tick = Math.floor(t * 12.5); const rnd = mulberry32(tick * 53 + 5);
    for (const p of plates) {
      const u = ((p.i / 14 + lt * 0.33) % 1);
      const x = lerp(360, 1560, u) + (p.i % 3 - 1) * 26, y = lerp(846, 372, u) + ((p.i * 37) % 60) - 20;
      p.holder.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) skewX(-14deg) rotate(-12deg)`;
      p.holder.style.opacity = (0.3 + 0.7 * Math.sin(u * Math.PI)).toFixed(2);
      if ((tick + p.i) % 2 === 0) glitchDots(p.cv, tick + p.seed, p.seed);
    }
    for (const [i, p] of panes.entries()) p.d.style.transform = `translate(${(Math.sin(t * 1.3 + i) * 5 + lt * 12).toFixed(1)}px, ${(Math.sin(t * 0.9 + i * 1.7) * 6 - lt * 16).toFixed(1)}px) rotate(${p.tilt}deg)`;
    hero.style.transform = `translate(${(Math.sin(t * 2.2) * 3).toFixed(1)}px, ${(Math.sin(t * 1.4) * 5 - lt * 10).toFixed(1)}px)`;
    if (tick % 2 === 0) glitchDots(heroCv, tick + 77, 77);
    s.domRoot.style.opacity = (seg(t, 14.76, 14.82) * (1 - seg(t, 15.66, 15.80))).toFixed(3);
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

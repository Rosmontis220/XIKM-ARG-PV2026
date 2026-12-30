// 17.60s 起：数据图解 + 独石碑阵 → 隧道星爆 → 标题弧环 + 转场 → 反光大厅
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TXT } from '../content.js';
import { clamp, lerp, seg, env, smooth, easeOutCubic, easeInCubic, easeOutQuint, easeInOutCubic, easeOutExpo, stepNoise, mulberry32 } from '../core/util.js';
import { T, splitChars } from '../core/dom.js';
import { makeGL, gradQuad } from './_h.js';
import { screenQuad, namedGlow, streakSprite, dustField, lineSegs, raySprite } from '../core/fx.js';
import { instance, addEdges, forEachMat } from '../core/models.js';
import { cv, tex, glowTex, streakTex, gridTex } from '../core/tex.js';

const TAU = Math.PI * 2;

// 一组材质统一淡入淡出（透明对象乘 baseOpacity）
function makeOpacityCtl(items) {
  return (k) => {
    for (const it of items) {
      it.mat.transparent = true;
      it.mat.opacity = Math.max(0, Math.min(1, it.base * k));
      if (it.lines) it.lines.forEach((l) => { l.material.transparent = true; l.material.opacity = Math.max(0, Math.min(1, l.base * k)); });
    }
  };
}
function collectMats(root, extraLines = []) {
  const items = []; const seen = new Set();
  root.traverse((o) => {
    if ((o.isMesh || o.isLine) && o.material && !seen.has(o.material)) {
      seen.add(o.material);
      let base = o.material.opacity ?? 1;
      if (o.isLine) base = o.material.opacity ?? 1;
      items.push({ mat: o.material, base });
    }
  });
  for (const l of extraLines) if (l && l.material && !seen.has(l.material)) items.push({ mat: l.material, base: l.material.opacity });
  return items;
}

// 迷你故障画布（供图解面板使用）
function miniGlitch(w, h, seed, tick, palette = ['#e8f4f2', '#5f9aa0', '#1b3438', '#0a1517']) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d');
  const rnd = mulberry32(seed * 97 + tick * 13 + 5);
  x.fillStyle = palette[3]; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) {
    x.fillStyle = palette[Math.floor(rnd() * 4)];
    x.globalAlpha = 0.35 + rnd() * 0.65;
    x.fillRect(rnd() * w * 0.6, rnd() * h, w * (0.15 + rnd() * 0.6), 1 + rnd() * Math.max(1, h * 0.14));
  }
  x.globalAlpha = 1;
  return cv;
}

// ════════════════════════════════════════════════════════════════════════════
// 07 mono [17.60, 23.04) — 数据图解叠层 + 独石碑阵 / 浮空舰群 / 透视网格地面
// ════════════════════════════════════════════════════════════════════════════
export function shotMono(app) {
  const s = makeGL(app, 'mono', 17.60, 23.04, 40);
  let bgQuad, world, cluster, pillars, slabs, floor, debri, raysG, setWorldOp;
  let diag, axisHud, panels = [], axisCv = [];

  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.02, 0.034, 0.038], [0.035, 0.055, 0.06], [0.05, 0.085, 0.09], { midPos: 0.5, vig: 0.55, glow: [0, 0, 0], glowC: [0.5, 0.0], glowR: 0.42 });
    sc.add(bgQuad);

    world = new THREE.Group(); sc.add(world); s.world = world;
    const rnd = mulberry32(77);

    // 地面网格
    const gt = gridTex(64, 512, 'rgba(210,235,228,0.85)', 2.2, 4);
    gt.repeat.set(14, 16);
    floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 190), new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -28);
    world.add(floor);

    // 独石碑两列
    const pillarMat = new THREE.MeshBasicMaterial({ color: 0x0e191c });
    pillars = new THREE.Group(); world.add(pillars);
    const P = [];
    for (let i = 0; i < 11; i++) {
      const z = 2 - i * 4.3;
      P.push({ x: -9.2 + (i % 3) * 0.7, z, h: 0.85 + (i % 4) * 0.12, tilt: (i % 3 - 1) * 0.03, bright: i === 2 || i === 6 });
      P.push({ x: 7.4 - (i % 2) * 0.9 - (i % 4 === 1 ? 0.8 : 0), z: z - 1.7, h: 0.8 + ((i + 1) % 4) * 0.12, tilt: ((i + 1) % 3 - 1) * 0.035, bright: i === 3 || i === 8 });
    }
    P.push({ x: -4.6, z: 7.5, h: 1.05, tilt: 0.02 }, { x: 5.2, z: 8.5, h: 0.95, tilt: -0.03 });
    s.pillarList = [];
    for (const p of P) {
      const g = instance(app, 'monolith', pillarMat.clone());
      g.position.set(p.x, 0, p.z);
      g.scale.set(p.h * 0.95, p.h * 0.95, p.h * 1.02);
      g.rotation.y = (rnd() - 0.5) * 0.25 + 0.35;
      g.rotation.z = p.tilt;
      const ed = addEdges(g, 0xa9d2d4, 0.28, 30);
      pillars.add(g);
      s.pillarList.push({ g, ed, p });
    }
    // 亮面碑（米白发光板）
    slabs = new THREE.Group(); world.add(slabs);
    for (const [x, z, w, h, ry] of [[-5.8, -6, 1.3, 4.6, 0.25], [-7.4, -17, 1.2, 4.2, 0.2], [3.6, -11, 1.1, 3.8, -0.2], [5.6, -24, 1.3, 4.6, -0.25], [-11.5, -27, 1.5, 5.0, 0.3], [9.5, -9, 1.0, 3.2, -0.2]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), new THREE.MeshBasicMaterial({ color: 0xe9f0e6 }));
      m.position.set(x, h / 2, z); m.rotation.y = ry; slabs.add(m);
      const gl = namedGlow('teal', 0xcfeff0, 0.35, w * 3.2); gl.position.set(x, h / 2, z + 0.3); slabs.add(gl);
    }

    // 中央浮空舰群（浮空岛感）
    cluster = new THREE.Group(); cluster.position.set(0, 8.6, -17); world.add(cluster); s.cluster = cluster;
    const cream = () => new THREE.MeshBasicMaterial({ color: 0xdde5da });
    const cDefs = [
      ['ship_carrier', 0.4, 0.4, 0.2, 0.55, 15, 8.0], ['ship_hero', -1.6, 1.4, 0.6, 1.6, -35, 1.05],
      ['ship_hero', 2.4, -0.8, -0.3, 2.5, 200, 0.95], ['ship_carrier', -3.6, -1.2, 0.2, 2.9, 160, 0.72],
      ['ship_hero', 3.8, 1.7, 0.5, 3.3, 40, 0.72], ['ship_carrier', 0.2, -2.2, 0.6, 4.0, 120, 0.62],
      ['engine_pod', -3.0, 2.2, -0.6, 0.6, 30, 0.8], ['ship_hero', 1.0, 2.6, -0.4, 0.4, 100, 0.55],
    ];
    for (const [n, x, y, z, ry, rz, sca] of cDefs) {
      const g = instance(app, n, cream());
      g.position.set(x, y, z); g.rotation.set((rnd() - 0.5) * 0.4, ry, rz); g.scale.setScalar(sca);
      const ed = addEdges(g, 0x162326, 0.55, 26, false);
      cluster.add(g);
    }
    // 舰群周围碎片
    const dmDark = new THREE.MeshBasicMaterial({ color: 0x162528 }), dmCream = new THREE.MeshBasicMaterial({ color: 0xd8e0d5 });
    const dg = new THREE.BoxGeometry(1, 1, 1);
    debri = new THREE.Group(); world.add(debri); s.debris = [];
    for (let i = 0; i < 64; i++) {
      const big = rnd() > 0.86;
      const m = new THREE.Mesh(dg, rnd() > 0.68 ? dmCream : dmDark);
      const sz = big ? 0.7 + rnd() * 1.3 : 0.12 + rnd() * 0.4;
      m.scale.set(sz * (0.6 + rnd()), sz * (0.25 + rnd() * 0.4), sz * (0.5 + rnd()));
      m.position.set((rnd() - 0.5) * 26, 1.2 + rnd() * 13, 6 - rnd() * 48);
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      debri.add(m);
      s.debris.push({ m, y0: m.position.y, ph: rnd() * 6.28, sp: 0.2 + rnd() * 0.5, bx: m.rotation.x, bz: m.rotation.z });
    }
    // 汇聚射线
    const rp = []; const r2 = mulberry32(5150);
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * TAU + r2() * 0.2; const rr = 9 + r2() * 14; const zz = 16 - r2() * 10;
      const sx = Math.cos(a) * rr, sy = 4.9 + Math.sin(a) * rr * 0.62;
      rp.push(sx, sy, zz, sx * 0.1, 4.9 + (sy - 4.9) * 0.08, -75);
    }
    raysG = lineSegs(rp, 0xd6e8e0, 0.26); raysG.frustumCulled = false; world.add(raysG);

    // 统一透明度控制
    const items = collectMats(world);
    setWorldOp = makeOpacityCtl(items);

    // ── DOM：数据图解（阶段 A）───────────────────────────────────────
    const r = s.domRoot;
    diag = document.createElement('div'); diag.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px'; r.appendChild(diag);
    // 轴线 SVG
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1920 1080'); svg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    let ticksSvg = '';
    for (let x = 40; x < 1900; x += 44) ticksSvg += `<path d="M ${x} 276 v 8"/>`;
    svg.innerHTML = `<g stroke="rgba(206,232,232,.62)" stroke-width="1.4" fill="none">
        <path id="dgAxis" d="M 0 280 H 1920" stroke-dasharray="1920" stroke-dashoffset="1920"/>
        ${ticksSvg}
        <path d="M 1067 270 L 1077 280 L 1067 290 L 1057 280 Z" fill="rgba(230,245,242,.9)" stroke="none"/>
        <path d="M 30 452 H 470 M 1250 452 H 1890" stroke="rgba(206,232,232,.28)"/>
      </g>`;
    diag.appendChild(svg);

    const lab = (txt, x, y, size = 14, color = 'rgba(226,242,240,.88)', weight = 500, slot = '') => {
      const e = T(txt, x, y, { cls: 'mono' + (slot ? ' slot' : ''), size, color, weight, ls: '0.06em' });
      if (slot) e.dataset.slot = slot;
      diag.appendChild(e); return e;
    };
    lab(TXT.dgTop, 56, 58, 20, 'rgba(232,244,242,.92)', 600, 'dgTop');
    lab('0.00  /  0.00', 56, 86, 13, 'rgba(210,232,232,.5)');
    // 顶部三横条图标
    const ico = document.createElement('div');
    ico.style.cssText = 'position:absolute;left:26px;top:58px;width:20px;height:18px;border-top:3px solid #d7ecec;border-bottom:3px solid #d7ecec;position:absolute';
    const icoM = document.createElement('div'); icoM.style.cssText = 'position:absolute;left:0;top:6px;width:20px;height:3px;background:#d7ecec'; ico.appendChild(icoM); diag.appendChild(ico);

    // 左右两列面板
    const mkPanel = (x, y, w, h, txt, sub, accent) => {
      const p = document.createElement('div');
      p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:1px solid rgba(190,222,224,.42);background:rgba(10,18,20,.78);overflow:hidden`;
      const t = document.createElement('div');
      t.textContent = txt; t.style.cssText = 'position:absolute;left:8px;top:50%;transform:translateY(-50%);font:600 13px/1.1 Consolas,monospace;letter-spacing:.08em;color:rgba(228,242,240,.9)';
      p.appendChild(t);
      if (sub) { const sb = document.createElement('div'); sb.textContent = sub; sb.style.cssText = 'position:absolute;right:7px;top:8px;font:10px Consolas,monospace;color:rgba(160,205,208,.75)'; p.appendChild(sb); }
      if (accent) { const ac = document.createElement('div'); ac.style.cssText = `position:absolute;left:0;top:0;bottom:0;width:3px;background:${accent}`; p.appendChild(ac); }
      diag.appendChild(p); return p;
    };
    mkPanel(26, 168, 158, 54, TXT.dgRow1, '01', '#6fb2b4');
    mkPanel(26, 230, 158, 54, TXT.dgRow2, '02');
    mkPanel(26, 292, 158, 66, TXT.dgRow3, '03', '#d9cf9e');
    mkPanel(1602, 168, 180, 52, TXT.dgColHead, 'A1', '#6fb2b4');
    mkPanel(1602, 228, 180, 52, TXT.dgRow1 + ' 00');
    mkPanel(1602, 288, 180, 52, TXT.dgRow4, 'B2', '#d9cf9e');
    mkPanel(1602, 350, 180, 64, TXT.dgRow2 + ' 0', '00.0');

    // 轴线上下的故障面板
    const gp = [
      [238, 196, 34, 82, 'up'], [278, 232, 26, 46, 'up'], [420, 172, 28, 108, 'up'], [452, 206, 24, 72, 'up'],
      [498, 298, 46, 120, 'down'], [552, 330, 34, 86, 'down'], [596, 240, 26, 42, 'up'],
      [1236, 176, 28, 104, 'up'], [1272, 204, 34, 76, 'up'], [1322, 186, 24, 92, 'up'], [1356, 296, 44, 112, 'down'], [1408, 322, 30, 92, 'down'],
      [150, 292, 22, 64, 'down'], [900, 300, 30, 70, 'down'],
    ];
    for (const [x, y, w, h, seed] of gp) {
      const cv = miniGlitch(w, h, seed, 0); Object.assign(cv.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', border: '1px solid rgba(190,225,225,.28)' });
      diag.appendChild(cv); panels.push({ cv, x, y, seed, h });
    }
    // 彩色小方块
    for (const [x, y, w, h, col] of [[386, 200, 12, 30, '#6fb2b4'], [516, 180, 10, 16, '#d9cf9e'], [900, 160, 16, 16, '#6fb2b4'], [1468, 200, 12, 44, '#d9cf9e'], [1490, 236, 10, 22, '#6fb2b4'], [1180, 300, 26, 12, '#6fb2b4'], [318, 300, 12, 26, '#d9cf9e']]) {
      const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${col};opacity:.8`; diag.appendChild(d);
    }
    // 轴下文字
    lab(TXT.dgRow2, 320, 462, 13, 'rgba(214,234,234,.72)', 500, 'dgRow2');
    lab(TXT.dgRow1, 930, 398, 15, 'rgba(232,244,242,.9)', 600, 'dgRow1');
    lab(TXT.dgRow2, 930, 420, 13, 'rgba(214,234,234,.78)');
    lab(TXT.dgNo, 930, 440, 13, 'rgba(214,234,234,.78)');
    lab(TXT.dgTick, 930, 460, 13, 'rgba(214,234,234,.78)');
    lab(TXT.dgRow4, 1108, 400, 15, 'rgba(232,244,242,.9)', 600, 'dgRow4');
    lab(TXT.dgTime, 1108, 422, 12, 'rgba(200,226,228,.6)');
    lab('1.60', 1760, 320, 13, 'rgba(220,238,238,.8)');
    s.diagPanels = panels;

    // ── DOM：阶段 B 的轴线 HUD ──────────────────────────────────────
    axisHud = document.createElement('div'); axisHud.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;opacity:0'; r.appendChild(axisHud);
    const aSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    aSvg.setAttribute('viewBox', '0 0 1920 1080'); aSvg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    let at = ''; for (let x = 12; x < 1910; x += 32) at += `<path d="M ${x} 314 v ${x % 128 === 12 ? 10 : 5}" opacity=".7"/>`;
    aSvg.innerHTML = `<g stroke="rgba(204,232,232,.5)" stroke-width="1.2" fill="none"><path d="M 0 314 H 1920"/>${at}</g>`;
    axisHud.appendChild(aSvg);
    const al = (txt, x, y, size = 14, color = 'rgba(222,240,238,.86)', slot = '') => { const e = T(txt, x, y, { cls: 'mono' + (slot ? ' slot' : ''), size, color, weight: 500, ls: '0.07em' }); if (slot) e.dataset.slot = slot; axisHud.appendChild(e); };
    al(TXT.dgTick, 28, 330, 15, 'rgba(228,242,240,.9)', 'dgTick');
    al(TXT.dgTime, 1740, 330, 15, 'rgba(228,242,240,.9)', 'dgTime');
    ['−1.60', '−1.20', '−0.80', '−0.40', '0.00', '0.40', '0.80', '1.20', '1.60'].forEach((tx, i) => al(tx, 236 + i * 172, 334, 12, 'rgba(210,232,232,.62)'));
    al(TXT.dgRow1, 28, 366, 12, 'rgba(200,226,228,.5)');
  };

  s.update = (t, app) => {
    const lt = t - 17.60;
    bgQuad.userData.u.uTime.value = t;

    // ── 时间轴 ──
    const worldK = smooth(seg(t, 18.25, 19.55));       // 3D 渐显
    const diagK = 1 - seg(t, 19.05, 19.55);            // 图解淡出
    setWorldOp(worldK);
    floor.material.opacity = 0.55 * smooth(seg(t, 19.9, 21.9)) * worldK;
    raysG.material.opacity = 0.3 * smooth(seg(t, 19.3, 21.2)) * worldK;

    // 3D 动画
    s.world.position.z = 0;
    s.cluster.rotation.y = lt * 0.12; s.cluster.position.y = 8.6 + Math.sin(lt * 0.7) * 0.25;
    s.cluster.rotation.z = Math.sin(lt * 0.45) * 0.05;
    for (const d of s.debris) { d.m.position.y = d.y0 + Math.sin(lt * d.sp + d.ph) * 0.35 + lt * 0.06; d.m.rotation.x = d.bx + lt * d.sp * 0.4; d.m.rotation.z = d.bz + lt * 0.2; }
    for (const pl of s.pillarList) { if (pl.p.bright) { /* 亮碑闪烁 */ } }

    // 相机：缓慢推进
    const cam = s.camera;
    cam.position.set(0, 3.4, 25.2 - lt * 0.42);
    cam.lookAt(0, 4.6, -20);
    cam.rotation.z = 0; 

    // 底部雾光渐强
    const gk = smooth(seg(t, 19.7, 22.9));
    const u = bgQuad.userData.u;
    u.uGlow.value.set(0.30 * gk, 0.40 * gk, 0.42 * gk);
    u.uMidPos.value = 0.50;

    // ── DOM 图解 ──
    diag.style.opacity = diagK.toFixed(3);
    if (diagK > 0.001) {
      const tick = Math.floor(t * 12.5);
      panels.forEach((p, i) => {
        if (p._tick !== tick) { p._tick = tick; const n = miniGlitch(p.cv.width, p.cv.height, p.seed, tick); p.cv.getContext('2d').drawImage(n, 0, 0); }
      });
      const jx = (stepNoise(t, 0.08, 11) - 0.5) * 4 * diagK, jy = (stepNoise(t, 0.08, 23) - 0.5) * 1.5 * diagK;
      diag.style.transform = `translate(${jx.toFixed(1)}px, ${jy.toFixed(1)}px)`;
      diag.style.filter = `brightness(${(0.94 + 0.1 * stepNoise(t, 0.08, 5)).toFixed(2)})`;
      const ax = diag.querySelector('#dgAxis'); if (ax) ax.style.strokeDashoffset = (1920 * (1 - easeOutCubic(seg(t, 17.6, 17.9)))).toFixed(1);
    }
    // ── DOM 轴线 HUD ──
    const ak = env(t, 19.5, 19.75, 22.1, 22.6);
    axisHud.style.opacity = ak.toFixed(3);
    axisHud.style.transform = `translateY(${(lerp(10, 0, easeOutCubic(seg(t, 19.5, 19.9))) - (t > 20 ? (t - 20) * -1.2 : 0)).toFixed(1)}px)`;

    // 调色：亮度随时间抬升，末尾接近过曝
    const boost = smooth(seg(t, 20.2, 23.04));
    app.post.set({ grain: 0.05, vignette: 0.46 - 0.1 * gk, exposure: 0.92 + 0.22 * boost, contrast: 1.02, tint: [0.98, 1.0, 1.0], fade: 1 });
    app.post.setBloom(0.42 + 0.5 * boost, 0.8, 0.5 - 0.14 * boost);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 08 burst [23.04, 25.80) — 火箭头视角：沿发射井向上冲顶至井口光核
//    视觉沿用原片：黑底 / 中心白热光核 + 横向拉丝 / 螺旋白板链 / 放射细光线 /
//    故障横带 / 线框 HUD；竖井肋环与壁板迎面下掠，营造「镜头装在火箭头上」的上升感
// ════════════════════════════════════════════════════════════════════════════
const BURST_SPAN = 57.6, BURST_DZ = 1.6, BURST_NP = 36, BURST_ARMS = 6, BURST_R = 3.3, BURST_NR = 30;
const BURST_CZ = -66;

// 横向故障带纹理（随机短块组成的数字噪声行）
function burstGlitchTex() {
  const { c, x } = cv(1024, 256);
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256);
  const rnd = mulberry32(4711);
  for (let row = 0; row < 64; row++) {
    const y = row * 4, dens = 0.3 + rnd() * 0.55;
    let p = 0;
    while (p < 1024) {
      const w = 2 + Math.floor(rnd() * 10), gap = 1 + Math.floor(rnd() * 5);
      const v = Math.floor(110 + rnd() * 145 * (0.6 + dens * 0.4));
      if (rnd() < 0.88) { x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(p, y, w, 2 + Math.floor(rnd() * 2)); }
      p += w + gap;
    }
  }
  return tex(c, { srgb: false, wrap: true, aniso: 1 });
}

// 单根放射光线（沿 +X 从光核向外渐隐，横向软边）
function burstRayTex() {
  const { c, x } = cv(256, 32);
  for (let i = 0; i < 256; i++) {
    const u = i / 255;
    const a = Math.min(1, u * 26) * Math.pow(1 - u, 1.9);
    const col = (al) => `rgba(255,255,255,${al.toFixed(3)})`;
    const g = x.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, col(0)); g.addColorStop(0.4, col(a * 0.5)); g.addColorStop(0.5, col(a)); g.addColorStop(0.6, col(a * 0.5)); g.addColorStop(1, col(0));
    x.fillStyle = g; x.fillRect(i, 0, 1, 32);
  }
  return tex(c, { srgb: false });
}

const BURST_GLITCH_FRAG = /* glsl */`
  uniform sampler2D tG; uniform float uTime, uAmt, uSeed; varying vec2 vUv;
  float band(float y, float c, float w){ return smoothstep(w, 0.0, abs(y - c)); }
  void main(){
    float t = uTime * 1.7 + uSeed * 0.37;
    float m = 0.0;
    m += band(vUv.y, 0.74 + 0.05 * sin(t * 1.9), 0.036) * 0.95;
    m += band(vUv.y, 0.63 + 0.04 * sin(t * 1.3 + 1.0), 0.022) * 0.58;
    m += band(vUv.y, 0.29 + 0.05 * sin(t * 1.1 + 2.2), 0.028) * 0.72;
    m += band(vUv.y, 0.17 + 0.03 * sin(t * 2.3 + 0.4), 0.016) * 0.52;
    float sw = fract(t * 0.43) * 1.3 - 0.15;
    m += band(vUv.y, sw, 0.006) * 0.9;
    float row = floor(vUv.y * 260.0);
    float shift = fract(sin(row * 12.9898 + t * 5.0) * 43758.5453) * 0.25;
    float lum = texture2D(tG, vec2(vUv.x * 1.4 + shift + t * 0.05, vUv.y * 2.2 + t * 0.04)).r;
    gl_FragColor = vec4(vec3(0.66, 0.76, 0.80) * lum * m * uAmt, 1.0);
  }`;

// 线框 HUD：同心环 / 八角框 / 虚线基准线 / 环绕刻度
function burstHudSvg() {
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU, r1 = 134, r2 = i % 5 === 0 ? 152 : 142;
    ticks += `<path d="M ${(960 + Math.cos(a) * r1).toFixed(1)} ${(520 + Math.sin(a) * r1).toFixed(1)} L ${(960 + Math.cos(a) * r2).toFixed(1)} ${(520 + Math.sin(a) * r2).toFixed(1)}"/>`;
  }
  return `<svg viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:visible">
    <g fill="none" stroke="rgba(198,226,230,.40)" stroke-width="1.6">
      <circle cx="960" cy="520" r="655" stroke-dasharray="150 36 10 30"/>
      <circle cx="960" cy="520" r="835" stroke-dasharray="70 80 250 320 8 60"/>
      <circle cx="960" cy="520" r="505" stroke-dasharray="4 18 74 26 4 42"/>
      <path d="M 600 188 H 1320 L 1468 336 V 704 L 1320 852 H 600 L 452 704 V 336 Z" opacity=".32"/>
      <path d="M 330 322 H 650 M 1270 322 H 1590 M 330 742 H 690 M 1230 742 H 1590" stroke-dasharray="3 10" opacity=".65"/>
      <path d="M 960 70 V 250 M 960 790 V 1010" stroke-dasharray="3 11" opacity=".45"/>
      <path d="M 520 520 H 700 M 1220 520 H 1400" stroke-dasharray="2 12" opacity=".5"/>
    </g>
    <g fill="none" stroke="rgba(214,238,240,.72)" stroke-width="1.6">
      ${ticks}
      <path d="M 330 180 h 24 M 342 168 v 24 M 1576 804 h 24 M 1588 792 v 24 M 1436 150 h 20 M 1446 140 v 20 M 420 880 h 20 M 430 870 v 20"/>
      <path d="M 706 292 l 11 11 m 0 -11 l -11 11 M 1204 292 l 11 11 m 0 -11 l -11 11 M 706 748 l 11 11 m 0 -11 l -11 11 M 1204 748 l 11 11 m 0 -11 l -11 11" opacity=".65"/>
    </g>
  </svg>`;
}

export function shotBurst(app) {
  const s = makeGL(app, 'burst', 23.04, 25.80, 44, 0.1, 800);
  const CZ = BURST_CZ;
  const dummy = new THREE.Object3D(), tc = new THREE.Color();
  let bgQuad, ringMesh, panelMesh, rayMesh, coreGlow, coreHalo, coreWide, streakA, streakB, raysA, raysB, raysC, cyanBeam, ringCore;
  const bigRings = [], panelData = [], rayData = [];
  const RAYN = 92;
  let glitchQ, hud;

  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.004, 0.006, 0.007], [0.008, 0.010, 0.011], [0.003, 0.004, 0.005], { vig: 0.42 });
    sc.add(bgQuad);

    // ── 竖井肋环（InstancedMesh：细白环，沿轴迎面下掠）────────────────────
    ringMesh = new THREE.InstancedMesh(
      new THREE.TorusGeometry(3.55, 0.03, 6, 72),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }),
      BURST_NR);
    ringMesh.frustumCulled = false; sc.add(ringMesh);

    // ── 螺旋壁板（InstancedMesh：6 臂 × 36 块，绕轴一整圈的铆接板链）────────
    panelMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }),
      BURST_ARMS * BURST_NP);
    panelMesh.frustumCulled = false; sc.add(panelMesh);
    const rnd = mulberry32(8304);
    for (let arm = 0; arm < BURST_ARMS; arm++) for (let k = 0; k < BURST_NP; k++) {
      panelData.push({
        ang: arm / BURST_ARMS * TAU + k * (TAU / BURST_NP),
        phase: k * BURST_DZ,
        w: 0.26 + rnd() * 0.22, len: 0.6 + rnd() * 0.55,
        b: 0.42 + rnd() * 0.85, cyan: rnd() < 0.14, skip: rnd() < 0.3,
      });
    }
    for (let i = 0; i < panelMesh.count; i++) panelMesh.setColorAt(i, tc.setRGB(0, 0, 0));
    for (let i = 0; i < ringMesh.count; i++) ringMesh.setColorAt(i, tc.setRGB(0, 0, 0));

    // ── 放射细长光线（InstancedMesh：从光核向四周拉出，缓慢自转）──────────────
    {
      const rg = new THREE.PlaneGeometry(1, 1); rg.translate(0.5, 0, 0);
      rayMesh = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({ map: burstRayTex(), color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }), RAYN);
      rayMesh.frustumCulled = false; rayMesh.renderOrder = 900; sc.add(rayMesh);
      const rr = mulberry32(6113);
      for (let i = 0; i < RAYN; i++) {
        rayData.push({
          ang: rr() * TAU, len: 18 + Math.pow(rr(), 1.15) * 58, th: 0.036 + rr() * 0.075,
          b: 0.24 + rr() * 0.55, cyan: rr() < 0.3, spd: (rr() - 0.5) * 0.14, ph: rr() * 6.28,
        });
        rayMesh.setColorAt(i, tc.setRGB(0, 0, 0));
      }
    }

    // ── 顶端光核（z = CZ）：白热核 + 青晕 + 横向拉丝 + 细环 ─────────────────
    coreWide = namedGlow('teal', 0x6fc4dc, 0.22, 32, false); coreWide.position.set(0, 0, CZ - 2); sc.add(coreWide);
    coreHalo = namedGlow('teal', 0xa9e8f6, 0.34, 9.5, false); coreHalo.position.set(0, 0, CZ - 1); sc.add(coreHalo);
    coreGlow = namedGlow('white', 0xffffff, 1, 7, false); coreGlow.position.set(0, 0, CZ); sc.add(coreGlow);
    streakB = streakSprite(0xbfeaf8, 0.42, 86, 6.5, false); streakB.position.set(0, 0, CZ + 1); sc.add(streakB);
    streakA = streakSprite(0xe6f8ff, 0.92, 82, 2.0, false); streakA.position.set(0, 0, CZ + 1.2); sc.add(streakA);
    ringCore = new THREE.Mesh(new THREE.TorusGeometry(3.72, 0.05, 6, 72), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    ringCore.position.set(0, 0, CZ + 2.5); sc.add(ringCore);
    raysA = raySprite(5, 0xffffff, 0.9, 46, false); raysA.position.set(0, 0, CZ + 3); sc.add(raysA);
    raysB = raySprite(12, 0xd2f4f6, 0.62, 82, false); raysB.position.set(0, 0, CZ + 2.5); sc.add(raysB);
    raysC = raySprite(21, 0xffffff, 0.45, 118, false); raysC.position.set(0, 0, CZ + 2); sc.add(raysC);
    cyanBeam = raySprite(31, 0x86e4f2, 0.4, 86, false); cyanBeam.position.set(0, 0, CZ + 1.8); sc.add(cyanBeam);

    // ── 终幕爆闪的外扩模糊环 ─────────────────────────────────────────────
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.028, 6, 72), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(0, 0, CZ + 4 + i * 0.5); sc.add(m); bigRings.push(m);
    }

    // ── 故障横带（全屏加色四边形）──────────────────────────────────────────
    glitchQ = screenQuad(BURST_GLITCH_FRAG, { tG: { value: burstGlitchTex() }, uAmt: { value: 0 }, uSeed: { value: 0 } }, { blending: THREE.AdditiveBlending, order: 950 });
    glitchQ.frustumCulled = false; sc.add(glitchQ);

    // ── 线框 HUD（DOM）────────────────────────────────────────────────────
    hud = document.createElement('div');
    hud.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;pointer-events:none;opacity:0;transform-origin:960px 520px';
    hud.innerHTML = burstHudSvg();
    s.domRoot.appendChild(hud);
  };

  s.update = (t, app) => {
    const lt = t - 23.04;
    bgQuad.userData.u.uTime.value = t;

    // ── 时序 ─────────────────────────────────────────────────────────────
    const ex = seg(t, 25.10, 25.66);                     // 终幕爆闪
    const exS = smooth(ex);
    const heat = smooth(seg(t, 23.04, 25.05));           // 光核渐热
    // 行程：前段缓漂，24.0 起加速，25.0 后再提速
    const travel = 3 * lt + 7.5 * Math.pow(Math.max(0, lt - 0.85), 2.1) + 15 * Math.pow(Math.max(0, lt - 1.9), 2.3);
    const spin = lt * 0.14;

    // ── 相机（装在火箭头部）：轻微抖动/滚转，冲顶时视野张开 ──────────────────
    const cam = s.camera;
    const shk = 0.003 + 0.006 * heat + 0.045 * exS;
    cam.position.set(Math.sin(t * 53.1) * shk, Math.sin(t * 47.7 + 1.0) * shk, 0);
    cam.rotation.z = Math.sin(lt * 0.9) * 0.02 + Math.sin(t * 39.0) * 0.004 + Math.sin(t * 71.0) * 0.008 * exS;
    cam.fov = 44 + 2.5 * Math.sin(lt * 0.75) + 8.0 * exS;
    cam.updateProjectionMatrix();

    // ── 肋环 ─────────────────────────────────────────────────────────────
    for (let i = 0; i < BURST_NR; i++) {
      const sPos = ((((i * (BURST_SPAN / BURST_NR) + travel) % BURST_SPAN) + BURST_SPAN) % BURST_SPAN);
      const z = sPos - BURST_SPAN, d = -z;
      const fade = smooth(seg(d, 1.5, 8.0)) * (0.14 + 0.86 * (1 - smooth(seg(d, 22, BURST_SPAN))));
      dummy.position.set(0, 0, z); dummy.rotation.set(0, 0, spin * 0.3); dummy.scale.set(1, 1, 1);
      dummy.updateMatrix(); ringMesh.setMatrixAt(i, dummy.matrix);
      const b = (0.10 + 0.19 * heat) * fade * (0.86 + 0.14 * Math.sin(t * 9 + i));
      tc.setRGB(b, b * 1.04, b * 1.08); ringMesh.setColorAt(i, tc);
    }
    ringMesh.instanceMatrix.needsUpdate = true; ringMesh.instanceColor.needsUpdate = true;

    // ── 螺旋壁板 ─────────────────────────────────────────────────────────
    for (let i = 0; i < panelData.length; i++) {
      const p = panelData[i];
      if (p.skip) { dummy.position.set(0, 0, 9999); dummy.scale.set(0, 0, 0); dummy.updateMatrix(); panelMesh.setMatrixAt(i, dummy.matrix); continue; }
      const sPos = ((((p.phase + travel) % BURST_SPAN) + BURST_SPAN) % BURST_SPAN);
      const z = sPos - BURST_SPAN, d = -z;
      const fade = smooth(seg(d, 2.6, 9.5)) * (0.22 + 0.78 * (1 - smooth(seg(d, 26, 55))));
      const a = p.ang + spin;
      dummy.position.set(Math.cos(a) * BURST_R, Math.sin(a) * BURST_R, z);
      dummy.rotation.set(0, 0, a + Math.PI / 2); dummy.scale.set(p.w, 0.05, p.len);
      dummy.updateMatrix(); panelMesh.setMatrixAt(i, dummy.matrix);
      const b = p.b * fade * (0.62 + 0.38 * heat) * 1.02;
      if (p.cyan) tc.setRGB(b * 0.6, b * 0.95, b * 1.06); else tc.setRGB(b, b * 0.99, b * 0.97);
      panelMesh.setColorAt(i, tc);
    }
    panelMesh.instanceMatrix.needsUpdate = true; panelMesh.instanceColor.needsUpdate = true;

    // ── 放射细长光线 ─────────────────────────────────────────────────────
    for (let i = 0; i < RAYN; i++) {
      const r = rayData[i];
      const tw = 0.72 + 0.28 * Math.sin(t * (6 + (i % 7)) + r.ph);
      dummy.position.set(0, 0, CZ + 3.2);
      dummy.rotation.set(0, 0, r.ang + lt * r.spd + Math.sin(lt * 0.5 + i) * 0.03);
      dummy.scale.set(r.len * (1 + 0.5 * exS), r.th * (1 + 0.8 * exS), 1);
      dummy.updateMatrix(); rayMesh.setMatrixAt(i, dummy.matrix);
      const b = r.b * tw * (0.5 + 0.5 * heat) * (0.85 + 0.6 * exS) * 1.25;
      if (r.cyan) tc.setRGB(b * 0.55, b * 0.92, b * 1.08); else tc.setRGB(b, b * 0.99, b * 0.97);
      rayMesh.setColorAt(i, tc);
    }
    rayMesh.instanceMatrix.needsUpdate = true; rayMesh.instanceColor.needsUpdate = true;

    // ── 光核 ─────────────────────────────────────────────────────────────
    const grow = 1 + 0.28 * heat + 0.35 * Math.pow(seg(t, 24.6, 25.2), 2);
    coreGlow.scale.setScalar((5.2 + 2.2 * heat) * grow * (1 + 3.4 * exS));
    coreHalo.scale.setScalar((17 + 6 * heat) * (1 + 2.2 * exS));
    coreWide.scale.setScalar((40 + 14 * heat) * (1 + 1.6 * exS));
    coreHalo.material.opacity = 0.38 + 0.3 * exS;
    coreWide.material.opacity = 0.2 + 0.3 * exS;
    streakA.scale.set((78 + 26 * exS) * (0.96 + 0.04 * Math.sin(t * 31)), 1.25 + 0.35 * heat + 1.4 * exS, 1);
    streakB.scale.set(88 + 30 * exS, 3.4 + 1.0 * heat + 5 * exS, 1);
    streakA.material.opacity = 0.85 + 0.15 * exS;
    streakB.material.opacity = 0.28 + 0.22 * exS;
    ringCore.scale.setScalar(1 + 0.12 * heat + 0.45 * exS);
    ringCore.material.opacity = 0.85 * (0.85 + 0.15 * Math.sin(t * 23));
    raysA.material.rotation = lt * 0.16; raysB.material.rotation = -lt * 0.11; raysC.material.rotation = lt * 0.07; cyanBeam.material.rotation = -lt * 0.2 + 0.6;
    raysA.scale.setScalar((46 + 10 * heat) * (1 + 1.1 * exS)); raysA.material.opacity = 0.42;
    raysB.scale.setScalar((82 + 14 * heat) * (1 + 0.9 * exS)); raysB.material.opacity = 0.3;
    raysC.scale.setScalar(118 * (1 + 0.8 * exS)); raysC.material.opacity = 0.18;
    cyanBeam.scale.setScalar(86 * (1 + 0.6 * exS)); cyanBeam.material.opacity = 0.28;
    bigRings.forEach((m, i) => {
      const ph = seg(t, 25.14 + i * 0.045, 25.66 + i * 0.02);
      m.scale.setScalar(1.3 + (8.5 + i * 2.6) * Math.pow(ph, 1.35));
      m.material.opacity = Math.pow(ph, 1.2) * (1 - 0.55 * seg(t, 25.5 + i * 0.02, 25.78)) * (0.95 - i * 0.12);
    });

    // ── 故障横带 ─────────────────────────────────────────────────────────
    const gl = env(t, 23.62, 23.9, 24.85, 25.12) * (0.55 + 0.45 * stepNoise(t, 0.06, 7)) + env(t, 23.04, 23.06, 23.2, 23.34) * 0.6;
    glitchQ.visible = gl > 0.01;
    glitchQ.material.uniforms.uAmt.value = 1.8 * gl;
    glitchQ.material.uniforms.uTime.value = t;
    glitchQ.material.uniforms.uSeed.value = Math.floor(t * 12.5);

    // ── 线框 HUD ─────────────────────────────────────────────────────────
    const hudK = env(t, 23.04, 23.24, 23.95, 24.3);
    hud.style.opacity = (hudK * 0.95).toFixed(3);
    if (hudK > 0.001) {
      const scH = 1.0 + 0.10 * (1 - easeOutCubic(seg(t, 23.04, 23.6))) + 0.05 * easeOutCubic(seg(t, 23.9, 24.3));
      const jx = (stepNoise(t, 0.05, 31) - 0.5) * 7 * hudK, jy = (stepNoise(t, 0.05, 57) - 0.5) * 4 * hudK;
      hud.style.transform = `translate(${jx.toFixed(1)}px, ${jy.toFixed(1)}px) scale(${scH.toFixed(4)})`;
      hud.style.filter = `brightness(${(0.85 + 0.3 * stepNoise(t, 0.07, 9)).toFixed(2)})`;
    }

    // ── 调色 ─────────────────────────────────────────────────────────────
    const flashIn = Math.pow(1 - smooth(seg(t, 23.04, 23.18)), 1.6);
    const flashAmt = Math.min(1, 0.42 * flashIn + 0.97 * Math.pow(smooth(seg(t, 25.44, 25.78)), 1.3));
    app.post.set({
      grain: 0.085, vignette: 0.44 - 0.1 * exS, exposure: 0.94 + 0.14 * heat + 0.2 * exS, sat: 0.9 - 0.25 * exS,
      contrast: 1.08 - 0.06 * exS, tint: [0.96, 1.0, 1.03], ca: 0.0014 + 0.003 * exS + 0.0012 * heat,
      flashAmt, flash: [0.99, 1.0, 1.0], fade: 1,
    });
    app.post.setBloom(0.5 + 0.22 * heat + 0.75 * exS, 0.7, 0.76 - 0.2 * exS);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 09 title [25.80, 31.40) — 弧环标题场景 + 30.40s 起的青色横带转场
// ════════════════════════════════════════════════════════════════════════════
export function shotTitle(app) {
  const s = makeGL(app, 'title', 25.80, 31.40, 40);
  let bgQuad, root3d, ringG, dome, cluster, slabs, orbit, dots = [], shardLine, titleEls = [], tr, trBand, trCircle, trLock, trPeek, trStrips = [], trDots;
  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.008, 0.012, 0.015], [0.02, 0.03, 0.035], [0.012, 0.02, 0.024], { vig: 0.45, glow: [0.018, 0.028, 0.03], glowC: [0.5, 0.5], glowR: 0.5 });
    sc.add(bgQuad);
    root3d = new THREE.Group(); sc.add(root3d); s.root3d = root3d;

    // 断环站（旋转成大椭圆，环绕中央）
    ringG = instance(app, 'ring_station', new THREE.MeshBasicMaterial({ color: 0x1b2c2f }));
    addEdges(ringG, 0xece8d4, 0.72, 24, false);
    ringG.rotation.set(1.04, 0.0, -0.16); ringG.position.set(0, 1.4, -9); ringG.scale.setScalar(1.0);
    root3d.add(ringG); s.ringG = ringG;
    // 中央暗球（遮挡）
    dome = new THREE.Mesh(new THREE.SphereGeometry(2.9, 40, 28), new THREE.MeshBasicMaterial({ color: 0x05090b }));
    dome.position.set(0, 1.2, -9); root3d.add(dome);

    // 中央舰群
    cluster = new THREE.Group(); cluster.position.set(0.2, 1.3, -8.4); root3d.add(cluster); s.cluster = cluster;
    const cream = () => new THREE.MeshBasicMaterial({ color: 0xd6dfd6 });
    const rnd = mulberry32(12);
    for (const [n, x, y, z, ry, rz, sca] of [['ship_hero', -0.3, 0.2, 0.6, 0.3, 0.5, 0.42], ['ship_carrier', 0.9, -0.3, 0.2, 2.2, -0.3, 0.32], ['ship_hero', -1.1, -0.5, 0.3, 1.2, 2.4, 0.34], ['ship_carrier', 0.2, 0.9, 0.0, 0.8, 0.2, 0.28], ['engine_pod', 1.3, 0.6, 0.4, 0.4, -0.8, 0.3], ['ship_hero', 0.4, -1.1, 0.7, 2.8, 1.2, 0.3]]) {
      const g = instance(app, n, cream()); g.position.set(x, y, z); g.rotation.set((rnd() - 0.5) * 0.4, ry, rz); g.scale.setScalar(sca);
      addEdges(g, 0x131d20, 0.5, 26, false); cluster.add(g);
    }
    // 环绕轨道细线
    const op = []; for (let i = 0; i <= 200; i++) { const a = i / 200 * TAU; op.push(new THREE.Vector3(Math.cos(a) * 3.9, Math.sin(a) * 3.9 * 0.42, 0)); }
    orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(op), new THREE.LineBasicMaterial({ color: 0xe6dfc4, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending }));
    orbit.position.copy(cluster.position); orbit.rotation.set(0.3, 0, -0.2); root3d.add(orbit);
    for (let i = 0; i < 4; i++) { const d = namedGlow('cream', 0xfff4d8, 0.9, 0.5); d.userData.a = i * 1.6; root3d.add(d); dots.push(d); }

    // 前景米白巨板与漂浮碎片
    slabs = new THREE.Group(); root3d.add(slabs);
    const cm = new THREE.MeshBasicMaterial({ color: 0xece6d0 });
    const mkSlab = (w, h, d, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cm); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); slabs.add(m); return m; };
    mkSlab(7.5, 0.35, 2.2, -5.2, -4.4, 8, 0.5, 0.3, 0.45);       // 左下大斜板
    mkSlab(5.2, 0.3, 1.8, 5.8, -4.9, 9, -0.4, -0.35, -0.35);     // 右下
    mkSlab(2.6, 0.22, 1.0, 2.6, -3.4, 3, 0.3, 0.6, -0.5);
    mkSlab(3.4, 0.25, 1.2, 8.0, -1.2, -2, 0.2, -0.5, -0.7);
    s.slabs = [slabs.children[0], slabs.children[1]];
    // 散落小碎片
    s.debris = [];
    for (let i = 0; i < 46; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), rnd() > 0.5 ? cm : new THREE.MeshBasicMaterial({ color: 0x18262a }));
      const sc_ = 0.1 + rnd() * (rnd() > 0.88 ? 1.1 : 0.34);
      m.scale.set(sc_ * (0.5 + rnd()), sc_ * (0.3 + rnd() * 0.5), sc_ * (0.6 + rnd() * 1.5));
      m.position.set((rnd() - 0.5) * 20, (rnd() - 0.5) * 9 + 0.6, 6 - rnd() * 22);
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); root3d.add(m);
      s.debris.push({ m, y0: m.position.y, ph: rnd() * 6.28, sp: 0.3 + rnd() });
    }
    // 底部一条斜向扫过的米白光线
    {
      const p = [new THREE.Vector3(-17, -5.4, 10), new THREE.Vector3(-2, -4.9, 2), new THREE.Vector3(10, -4.4, -3)];
      const g = new THREE.BufferGeometry().setFromPoints(p);
      shardLine = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xe9e2c8, transparent: true, opacity: 0.75 }));
      root3d.add(shardLine);
    }
    // 星点
    root3d.add(dustField(160, [50, 28, 36], 11, 0xe6f0ec, 0.09, 0.5));

    // ── DOM：标题文字与 HUD ─────────────────────────────────────────
    const r = s.domRoot;
    const tL = document.createElement('div');
    tL.innerHTML = `<span class="slot" data-slot="titleL">${TXT.titleL}</span>`;
    Object.assign(tL.style, { position: 'absolute', left: '70px', top: '544px', fontFamily: 'var(--f-din)', fontWeight: '800', fontSize: '92px', letterSpacing: '0px', color: '#ece9da', lineHeight: '1', whiteSpace: 'nowrap', textShadow: '0 2px 10px rgba(0,0,0,.55)' });
    const tR = document.createElement('div');
    tR.innerHTML = `<span class="slot" data-slot="titleR">${TXT.titleR}</span>`;
    Object.assign(tR.style, { position: 'absolute', left: '0px', top: '544px', width: '1852px', textAlign: 'right', fontFamily: 'var(--f-din)', fontWeight: '800', fontSize: '92px', letterSpacing: '0px', color: '#ece9da', lineHeight: '1', whiteSpace: 'pre', textShadow: '0 2px 10px rgba(0,0,0,.55)' });
    const tMini = T(TXT.titleMini, 444, 356, { cls: 'mono slot', size: 17, color: 'rgba(232,240,238,.9)', ls: '0.05em' }); tMini.dataset.slot = 'titleMini';
    const tMini2 = T(TXT.titleMini2, 0, 356, { cls: 'mono slot', size: 17, color: 'rgba(232,240,238,.9)', ls: '0.05em' }); tMini2.dataset.slot = 'titleMini2';
    Object.assign(tMini2.style, { left: '0', width: '1720px', textAlign: 'right' });
    const tMini3 = T(TXT.titleMini3, 444, 382, { cls: 'mono slot', size: 13, color: 'rgba(226,240,238,.6)', ls: '0.12em' }); tMini3.dataset.slot = 'titleMini3';
    const tMini4 = T(TXT.titleMini2, 1720, 382, { cls: 'mono slot', size: 13, color: 'rgba(226,240,238,.6)', ls: '0.12em' }); tMini4.dataset.slot = 'titleMini4';
    titleEls = [tL, tR, tMini, tMini2, tMini3, tMini4];
    r.append(tL, tR, tMini, tMini2, tMini3, tMini4);

    // HUD 小装饰（SVG）
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1920 1080'); svg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    // 右侧几何线稿徽记（占位图形，不含原标识）
    let emb = '';
    for (const a of [0, 90, 180, 270]) emb += `<g transform="rotate(${a} 1500 640)"><path d="M 1500 470 L 1590 620 L 1500 640 L 1410 620 Z" opacity=".55"/><path d="M 1500 500 L 1556 606 L 1500 622 L 1444 606 Z" opacity=".4"/><path d="M 1500 420 V 470" opacity=".5"/></g>`;
    svg.innerHTML = `
      <g fill="none" stroke="rgba(232,238,232,.7)" stroke-width="1.6">
        <path d="M 444 282 V 304 M 433 293 H 455"/><path d="M 1472 290 V 312 M 1461 301 H 1483"/>
        <path d="M 444 770 V 792 M 433 781 H 455"/><path d="M 1210 360 V 382 M 1199 371 H 1221"/>
      </g>
      <g fill="none" stroke="rgba(236,234,216,.5)" stroke-width="1.4">${emb}</g>
      <rect x="1836" y="772" width="84" height="9" fill="rgba(240,240,234,.92)"/>
      <g fill="none" stroke="rgba(208,232,230,.35)" stroke-width="1.2">
        <path d="M 64 150 v -26 h 26 M 1856 150 v -26 h -26 M 64 900 v 26 h 26 M 1856 900 v 26 h -26"/>
        <path d="M 244 560 h -30 M 1676 560 h 30" opacity=".7"/>
        <circle cx="960" cy="533" r="3.2" fill="rgba(230,244,242,.7)"/>
      </g>`;
    r.appendChild(svg); s.svgHud = svg;

    // ── DOM：转场层（30.40s 起）────────────────────────────────────
    tr = document.createElement('div'); tr.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;opacity:0;overflow:hidden'; r.appendChild(tr);
    const ts = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ts.setAttribute('viewBox', '0 0 1920 1080'); ts.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    ts.innerHTML = `<circle id="trC" cx="960" cy="560" r="560" fill="none" stroke="rgba(112,160,166,.9)" stroke-width="2.4" stroke-dasharray="3520" stroke-dashoffset="3520"/>`;
    tr.appendChild(ts); trCircle = ts.querySelector('#trC');
    trBand = document.createElement('div');
    Object.assign(trBand.style, { position: 'absolute', left: '0px', top: '640px', width: '1920px', height: '168px', background: 'linear-gradient(180deg, #7fb0b4 0%, #6a9ea3 55%, #5d9297 100%)', transformOrigin: '50% 50%', opacity: 0 });
    tr.appendChild(trBand);
    // 底部露出的下一场景亮条
    trPeek = document.createElement('div');
    Object.assign(trPeek.style, { position: 'absolute', left: '0px', top: '896px', width: '1920px', height: '70px', background: 'linear-gradient(90deg, #2b4144 0%, #8fb2b2 12%, #e8efeb 30%, #f6f7f2 52%, #b9cfcc 74%, #4d6c70 100%)', opacity: 0, filter: 'blur(0.4px)' });
    tr.appendChild(trPeek);
    // 左右故障条（含微缩画面）
    for (const [x, w, seed] of [[0, 300, 501], [1620, 300, 502]]) {
      const cv = miniGlitch(w / 2, 34, seed, 0, ['#e9f3ef', '#6da5aa', '#d9cf9e', '#16343a']);
      Object.assign(cv.style, { position: 'absolute', left: x + 'px', top: '698px', width: w + 'px', height: '68px', opacity: 0, borderTop: '1px solid rgba(220,240,240,.4)', borderBottom: '1px solid rgba(220,240,240,.4)' });
      tr.appendChild(cv); trStrips.push({ cv, seed, x, w });
    }
    // 组合标占位
    trLock = document.createElement('div');
    Object.assign(trLock.style, { position: 'absolute', left: '544px', top: '650px', opacity: 0, color: '#f6faf7' });
    trLock.innerHTML = `
      <div class="slot" data-slot="trLock1" style="font-family:var(--f-din);font-weight:800;font-size:34px;line-height:34px;letter-spacing:1px">${TXT.trLock1}</div>
      <div class="slot" data-slot="trLock2" style="font-family:var(--f-din);font-weight:800;font-size:34px;line-height:36px;letter-spacing:1px">${TXT.trLock2}</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:4px">
        <span class="slot" data-slot="trLock3" style="display:inline-block;background:#f3f8f5;color:#2c5459;font-family:var(--f-ui);font-weight:700;font-size:21px;line-height:28px;padding:0 78px 0 8px;letter-spacing:.04em">${TXT.trLock3}</span>
        <span style="font-family:var(--f-din);font-weight:700;font-size:15px;letter-spacing:1px;color:rgba(240,248,246,.9)">${TXT.trLock3.toUpperCase()}</span>
      </div>`;
    tr.appendChild(trLock);
    // 两侧方块括号 + 点阵装饰
    for (const x of [512, 1018]) { const b = document.createElement('div'); Object.assign(b.style, { position: 'absolute', left: x + 'px', top: '650px', width: '24px', height: '24px', background: '#4e8085', opacity: 0 }); b.className = 'trDeco'; tr.appendChild(b); }
    trDots = [];
    for (const x of [440, 1108]) {
      const d = document.createElement('div'); d.className = 'trDeco';
      d.style.cssText = `position:absolute;left:${x}px;top:760px;display:flex;gap:7px;opacity:0`;
      for (let i = 0; i < 4; i++) { const q = document.createElement('span'); q.style.cssText = `width:8px;height:8px;border-radius:50%;background:#5d9297;display:block`; if (i === 0) q.style.background = 'transparent'; d.appendChild(q); }
      tr.appendChild(d); trDots.push(d);
    }
    s.trDeco = Array.from(tr.querySelectorAll('.trDeco'));
  };

  s.update = (t, app) => {
    const lt = t - 25.80;
    bgQuad.userData.u.uTime.value = t;
    const trK = seg(t, 30.36, 30.52);     // 3D 退场
    const cam = s.camera;
    // 相机推进：整段缓慢推近
    const push = 1 + 0.028 * lt + 0.55 * Math.pow(seg(t, 29.6, 30.5), 1.6);
    s.root3d.scale.setScalar(push);
    s.root3d.rotation.z = -0.015 + lt * 0.008;
    s.root3d.position.y = -0.002 * lt * 10;
    cam.position.set(0, 0, 22); cam.lookAt(0, 0.2, -9);
    s.cluster.rotation.y = lt * 0.25;
    s.ringG.rotation.z = -0.16 + lt * 0.03;
    dots.forEach((d, i) => { const a = d.userData.a + lt * 0.5; d.position.set(0.2 + Math.cos(a) * 3.9, 1.3 + Math.sin(a) * 3.9 * 0.42 * 0.93, -8.2); });
    s.debris.forEach((d) => { d.m.position.y = d.y0 + Math.sin(lt * d.sp + d.ph) * 0.25; d.m.rotation.x += 0.002 * d.sp; });
    s.slabs[0].position.y = -4.4 + Math.sin(lt * 0.6) * 0.1;

    // 标题入场：轻微缩放落定 + 常驻
    const tin = easeOutCubic(seg(t, 25.8, 26.15));
    const tOut = 1 - seg(t, 30.2, 30.42);
    for (const e of titleEls) { e.style.opacity = tOut.toFixed(3); }
    titleEls[0].style.transform = `translateX(${((1 - tin) * -40).toFixed(1)}px)`;
    titleEls[1].style.transform = `translateX(${((1 - tin) * 40).toFixed(1)}px)`;
    s.svgHud.style.opacity = (tOut * 0.9).toFixed(3);

    // 转场层
    tr.style.opacity = trK > 0 ? '1' : '0';
    if (trK > 0) {
      const grow = easeOutCubic(seg(t, 30.52, 30.8));
      const off = env(t, 30.78, 31.02, 31.16, 31.34);
      // 青色横带：从细线到全高，底边露出下一场景
      const bh = lerp(10, 168, easeOutCubic(seg(t, 30.50, 30.78)));
      trBand.style.height = bh.toFixed(1) + 'px';
      trBand.style.top = (724 - bh / 2).toFixed(1) + 'px';
      trBand.style.opacity = (seg(t, 30.48, 30.58) * (1 - off)).toFixed(3);
      trCircle.style.strokeDashoffset = (3520 * (1 - grow)).toFixed(1);
      trCircle.style.opacity = (seg(t, 30.56, 30.62) * (1 - off)).toFixed(3);
      trLock.style.opacity = (seg(t, 30.7, 30.84) * (1 - seg(t, 31.26, 31.38))).toFixed(3);
      trLock.style.transform = `translateY(${(seg(t, 30.7, 31.3) * -6).toFixed(1)}px)`;
      s.trDeco.forEach((el, i) => { el.style.opacity = (seg(t, 30.68, 30.82) * (1 - seg(t, 31.26, 31.38))).toFixed(3); });
      const pk = seg(t, 30.66, 30.86) * (1 - seg(t, 31.06, 31.24));
      trPeek.style.opacity = pk.toFixed(3);
      trPeek.style.backgroundPositionX = `${(t * 900) % 400}px`;
      const tick = Math.floor(t * 25);
      for (const st of trStrips) {
        const n = miniGlitch(st.cv.width, st.cv.height, st.seed, tick, ['#e9f3ef', '#6da5aa', '#d9cf9e', '#16343a']);
        st.cv.getContext('2d').drawImage(n, 0, 0);
        st.cv.style.opacity = (seg(t, 30.52, 30.66) * (1 - off)).toFixed(3);
        st.cv.style.transform = `translateX(${((t * 40) % 12 - 6).toFixed(1)}px)`;
      }
    }

    // 调色
    const fadeToBlack = 1 - smooth(seg(t, 30.38, 30.56));
    const wFlash = Math.pow(smooth(seg(t, 31.02, 31.24)), 1.5) * (1 - 0.0);
    app.setFlash(Math.max(0, (Math.pow(seg(t, 31.02, 31.24), 1.6)) * 0.96) * (t < 31.40 ? 1 : 0));
    app.post.set({ grain: 0.06, vignette: 0.42, exposure: 0.98 + 0.05 * smooth(seg(t, 27.5, 30)), fade: t < 30.5 ? 1 : fadeToBlack, flashAmt: 0.45 * (1 - seg(t, 25.8, 26.05)), flash: [0.95, 1, 0.98], lift: [0.012 * smooth(seg(t, 27.5, 30)), 0.014 * smooth(seg(t, 27.5, 30)), 0.015 * smooth(seg(t, 27.5, 30))] });
    app.post.setBloom(0.2 + 0.08 * smooth(seg(t, 27.5, 30)), 0.62, 0.78);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 10 hall [31.40, 35.28) — 高亮铬金属反光大厅
// ════════════════════════════════════════════════════════════════════════════
export function shotHall(app) {
  const s = makeGL(app, 'hall', 31.40, 35.28, 42);
  let bgQuad, kit, floor, lights, uiEls = [], svgHud, flareA, flareB, glints = [];
  s.build = () => {
    const sc = s.scene;
    sc.fog = new THREE.Fog(0x6f8284, 30, 130);
    bgQuad = gradQuad([0.30, 0.36, 0.36], [0.50, 0.56, 0.55], [0.17, 0.22, 0.23], { midPos: 0.5, vig: 0.3, glow: [0.16, 0.14, 0.09], glowC: [0.16, 0.86], glowR: 0.4 });
    sc.add(bgQuad);
    // 环境反射
    const pmrem = new THREE.PMREMGenerator(app.renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    sc.environment = envRT.texture;
    sc.environmentIntensity = 0.72;
    lights = new THREE.Group(); sc.add(lights);
    const hemi = new THREE.HemisphereLight(0xdfe8e6, 0x3f5254, 0.5); sc.add(hemi);
    const d1 = new THREE.DirectionalLight(0xfff2dc, 1.25); d1.position.set(-14, 26, 18); sc.add(d1);
    const d2 = new THREE.DirectionalLight(0xbfe4ea, 0.75); d2.position.set(16, 9, -14); sc.add(d2);

    // 镜面地板
    floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x556566, metalness: 0.95, roughness: 0.18, envMapIntensity: 1.1 }));
    floor.rotation.x = -Math.PI / 2; sc.add(floor);

    // 材质库
    const chrome = new THREE.MeshStandardMaterial({ color: 0xc2cccb, metalness: 1.0, roughness: 0.16, envMapIntensity: 1.15 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x6d7d7f, metalness: 0.95, roughness: 0.32, envMapIntensity: 1.0 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x26373a, metalness: 0.85, roughness: 0.25, envMapIntensity: 1.2 });
    const pearl = new THREE.MeshStandardMaterial({ color: 0xc9cfca, metalness: 0.6, roughness: 0.25, envMapIntensity: 1.0 });
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff7e2 });

    kit = new THREE.Group(); sc.add(kit); s.kit = kit;
    const addModel = (n, mat, x, y, z, rx, ry, rz, scl) => { const g = instance(app, n, mat); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(scl); kit.add(g); return g; };
    // 大环结构（左前 / 远处）
    addModel('ring_station', chrome, -7.5, 3.3, -9, 0.32, 0.2, 0.4, 0.62);
    addModel('ring_station', pearl, 9.5, 9.0, -58, 0.9, 0.5, -0.3, 1.0);
    // 引擎舱 & 舰体当机械件
    addModel('engine_pod', chrome, 5.6, 2.0, 1.5, 0.2, 0.8, 0.1, 1.7);
    addModel('engine_pod', steel, -10.5, 2.4, -24, 0.1, 2.2, 0.3, 2.6);
    addModel('engine_pod', pearl, 2.5, 1.3, -20, 0.3, -0.6, 0.0, 1.3);
    addModel('ship_carrier', chrome, -8.2, 2.6, -5, 0.15, 0.55, 0.1, 1.05);
    addModel('ship_carrier', steel, 10.5, 6.6, -34, 0.3, -0.7, 0.35, 1.25);
    addModel('ship_hero', pearl, -3.4, 1.2, -32, 0, 0.3, 0.05, 0.8);
    addModel('ship_hero', chrome, 12.5, 2.0, -16, 0.1, -0.5, -0.2, 0.9);
    addModel('tower', chrome, -15.5, -3.0, -18, 0, 0.4, 0.02, 0.55);
    addModel('tower', pearl, 16.0, -3.0, -40, 0, 1.2, -0.02, 0.62);

    // 程序化构件：头顶横梁管、侧壁机柜、立柱、桁架
    const box = (w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); kit.add(m); return m; };
    const cylM = (r, len, x, y, z, mat, rx = 0, ry = 0, rz = 0, seg = 28) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); kit.add(m); return m; };
    // 头顶管廊（沿 Z 的圆管 + 横梁）
    for (const [x, y, r, mat] of [[-4.2, 11.2, 0.55, chrome], [-2.2, 11.9, 0.4, steel], [2.8, 11.6, 0.5, chrome], [4.8, 12.2, 0.36, pearl], [0.4, 12.8, 0.3, steel]]) cylM(r, 90, x, y, -18, mat, Math.PI / 2, 0, 0);
    for (const z of [6, -4, -14, -26, -40]) { box(18, 0.45, 0.7, 0, 11.6, z, steel); box(12, 0.3, 0.4, 1.5, 12.2, z - 1, chrome); }
    // 两侧立柱与机柜
    for (let i = 0; i < 9; i++) {
      const z = 8 - i * 7.5;
      box(1.1, 11, 1.1, -8.6 - (i % 2) * 1.2, 5.5, z, i % 3 ? steel : chrome);
      box(1.3, 9.5, 1.3, 9.2 + (i % 3) * 0.8, 4.75, z - 2, i % 2 ? dark : steel);
      box(3.0, 2.2, 4.2, -8.4, 1.1, z - 2.5, i % 2 ? pearl : dark, 0, 0.1 * (i % 3 - 1), 0);
      box(2.6, 1.6, 3.4, 8.6, 0.85, z - 0.5, i % 2 ? chrome : steel, 0, -0.15 * (i % 3 - 1), 0);
      if (i % 2 === 0) { box(0.2, 0.5, 2.2, -6.6, 2.2, z - 2.8, lamp); box(0.2, 0.3, 1.6, 7.0, 1.8, z - 0.5, lamp); }
    }
    // 右侧大弧形环路
    const road = new THREE.Mesh(new THREE.TorusGeometry(27, 0.85, 12, 90), new THREE.MeshStandardMaterial({ color: 0xc8d4d3, metalness: 0.9, roughness: 0.18, envMapIntensity: 1.5 }));
    road.rotation.x = Math.PI / 2; road.position.set(13, 1.6, -30); kit.add(road);
    const road2 = new THREE.Mesh(new THREE.TorusGeometry(21, 0.35, 8, 80), dark); road2.rotation.x = Math.PI / 2; road2.position.set(10, 8.5, -34); kit.add(road2);
    // 地面散落高光小块
    for (let i = 0; i < 14; i++) { const g = { m: namedGlow('warm', 0xfff0d2, 0.55, 1.6) }; glints.push(g); }
    // 前景发光体
    flareA = namedGlow('warm', 0xfff3da, 0.36, 30); flareA.position.set(-17, 13, -34); sc.add(flareA);
    flareB = namedGlow('teal', 0xcdeff0, 0.22, 26); flareB.position.set(15, 8, -46); sc.add(flareB);

    // ── DOM ─────────────────────────────────────────────────────────
    const r = s.domRoot;
    svgHud = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgHud.setAttribute('viewBox', '0 0 1920 1080'); svgHud.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    svgHud.innerHTML = `
      <g fill="none" stroke="rgba(240,248,246,.62)" stroke-width="1.6">
        <circle cx="330" cy="770" r="360"/>
        <circle cx="1310" cy="262" r="58"/>
        <circle cx="1492" cy="500" r="24"/>
        <path d="M 1268 70 V 300" stroke-dasharray="3 9"/>
        <path d="M 120 130 h 46 M 120 130 v 46 M 1800 700 h -46 M 1800 700 v -46" opacity=".7"/>
        <path d="M 1600 720 h 250 M 1600 720 l -30 -26 M 1600 720 l 30 26" opacity=".5"/>
      </g>
      <g fill="rgba(244,250,248,.75)" font-family="Consolas,monospace" font-size="12" letter-spacing="1.5">
        <text x="118" y="694">— 00</text><text x="1770" y="656">— 00</text>
      </g>`;
    r.appendChild(svgHud);
    // 左侧标识组
    const sq = document.createElement('div');
    Object.assign(sq.style, { position: 'absolute', left: '133px', top: '452px', width: '72px', height: '72px', background: 'linear-gradient(135deg,#6fa6aa,#4c8085)' });
    sq.innerHTML = `<div style="position:absolute;left:11px;top:11px;width:14px;height:14px;background:#e9f4f2"></div>`;
    sq.className = 'slot'; sq.dataset.slot = 'hallBracket';
    const l1 = T(TXT.hallL1, 236, 452, { cls: 'din slot', size: 68, weight: 800, color: '#f4f8f5', ls: '1px', lh: '0.96' }); l1.dataset.slot = 'hallL1';
    const l2 = T(TXT.hallL2, 246, 518, { cls: 'din slot', size: 68, weight: 800, color: '#f4f8f5', ls: '1px', lh: '0.96' }); l2.dataset.slot = 'hallL2';
    const bar = document.createElement('div');
    Object.assign(bar.style, { position: 'absolute', left: '604px', top: '590px', width: '62px', height: '16px', background: '#5f979c' });
    const m1 = T(TXT.hallMicro1, 1642, 928, { cls: 'mono slot', size: 15, color: 'rgba(240,248,246,.85)', ls: '0.08em' }); m1.dataset.slot = 'hallMicro1';
    const m2 = T(TXT.hallMicro2, 1642, 950, { cls: 'mono slot', size: 15, color: 'rgba(240,248,246,.72)', ls: '0.08em' }); m2.dataset.slot = 'hallMicro2';
    const m3 = T(TXT.hallMicro3, 1642, 972, { cls: 'mono slot', size: 15, color: 'rgba(240,248,246,.62)', ls: '0.08em' }); m3.dataset.slot = 'hallMicro3';
    r.append(sq, l1, l2, bar, m1, m2, m3);
    uiEls = [sq, l1, l2, bar, m1, m2, m3];
  };

  s.update = (t, app) => {
    const lt = t - 31.40;
    const u = 0.5 - 0.5 * Math.cos(Math.PI * clamp(lt / 3.88));   // 缓入缓出的推镜
    const cam = s.camera;
    cam.position.set(lerp(-2.2, 1.4, u), lerp(5.6, 3.4, u), lerp(38, 21, u));
    const look = new THREE.Vector3(lerp(-0.8, 0.6, u), lerp(4.4, 3.2, u), -14);
    cam.lookAt(look);
    cam.rotation.z = lerp(-0.035, 0.03, u) + Math.sin(t * 0.6) * 0.004;
    bgQuad.userData.u.uTime.value = t;
    // 呼吸感：结构轻微起伏
    s.kit.position.y = Math.sin(t * 0.8) * 0.12;
    s.kit.position.x = lerp(-4.2, 0.6, u);
    s.kit.rotation.y = lerp(0.12, -0.04, u);
    flareA.scale.setScalar(30 + 4 * Math.sin(t * 2.1));
    flareB.scale.setScalar(26 + 3 * Math.sin(t * 1.7 + 1));
    // UI 入场：白闪后从左滑入
    const uiK = easeOutCubic(seg(t, 31.52, 31.95));
    s.domRoot.style.opacity = uiK.toFixed(3);
    s.domRoot.style.transform = `translateX(${((1 - uiK) * -26).toFixed(1)}px)`;
    // 调色：白闪渐退
    const fl = 0.94 * (1 - smooth(seg(t, 31.40, 31.68)));
    const out = smooth(seg(t, 34.78, 35.28));
    app.post.set({
      grain: 0.05, vignette: 0.34, exposure: 0.86 - 0.05 * u, contrast: 1.04, sat: 0.62, tint: [0.955, 1.0, 0.995],
      flashAmt: fl, flash: [0.96, 0.99, 0.985], fade: 1 - out * 0.35, lift: [0.012, 0.016, 0.017],
    });
    app.post.setBloom(0.22, 0.66, 0.92);
  };
  return s;
}

// 17.60s 发射井开盖 · 倒计时（T-10 → T-00）— 23.04 接火箭冲顶
// 3D：发射井（双开滑盖 + 井筒灯带 + 井内火箭头部 + 环形井台 + 警示塔柱 + 蒸汽），HUD 沿用数据图解框架 + 大号倒计时钟
import * as THREE from 'three';
import { TXT } from '../content.js';
import { clamp, lerp, seg, env, smooth, easeOutCubic, easeInCubic, mulberry32 } from '../core/util.js';
import { T } from '../core/dom.js';
import { makeGL, gradQuad } from './_h.js';
import { namedGlow } from '../core/fx.js';

const TAU = Math.PI * 2;
const T0 = 17.60;
const TICK = 0.5;           // 每拍 0.5s：T-10 ... T-00

// 竖条故障画面（VHS 静帧感，同 d_mono）
function drawStripGlitch(x, w, h, seed, tick, bright = false) {
  const rnd = mulberry32(seed * 733 + tick * 17 + 3);
  x.fillStyle = '#051013'; x.fillRect(0, 0, w, h);
  const n = Math.max(8, Math.floor(w * h / 380));
  for (let i = 0; i < n; i++) {
    const g = rnd();
    if (bright && g > 0.5) x.fillStyle = `rgba(226,243,240,${0.45 + rnd() * 0.5})`;
    else if (g > 0.7) x.fillStyle = `rgba(208,238,236,${0.4 + rnd() * 0.5})`;
    else if (g > 0.34) x.fillStyle = `rgba(96,150,158,${0.25 + rnd() * 0.5})`;
    else x.fillStyle = `rgba(22,44,50,${0.35 + rnd() * 0.45})`;
    const y = rnd() * h, bh = 1 + rnd() * (rnd() > 0.85 ? 26 : 6);
    x.fillRect(rnd() * w * 0.65, y, w * (0.2 + rnd() * 0.8), bh);
  }
  for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(220,240,236,${0.2 + rnd() * 0.35})`; x.fillRect(rnd() * w, rnd() * h * 0.5, 1 + rnd() * 2, h * (0.2 + rnd() * 0.5)); }
  for (let y = 0; y < h; y += 3) { if (rnd() > 0.55) { x.fillStyle = `rgba(205,236,234,${rnd() * 0.3})`; x.fillRect(rnd() * w * 0.4, y, w, 1); } }
  x.strokeStyle = 'rgba(236,246,242,.7)'; x.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) if (rnd() > 0.4) x.strokeRect(2 + rnd() * w * 0.25, rnd() * h * 0.8, w * (0.3 + rnd() * 0.5), 6 + rnd() * h * 0.2);
}

// 蒸汽 / 烟雾贴图
function mkSmokeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 3, 64, 64, 62);
  g.addColorStop(0, 'rgba(238,246,248,0.86)');
  g.addColorStop(0.34, 'rgba(212,230,234,0.42)');
  g.addColorStop(1, 'rgba(184,210,216,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const r = mulberry32(771);
  for (let i = 0; i < 12; i++) {
    const rr = 9 + r() * 22, cx = 22 + r() * 84, cy = 22 + r() * 84;
    const gg = x.createRadialGradient(cx, cy, 1, cx, cy, rr);
    gg.addColorStop(0, 'rgba(242,250,252,0.16)'); gg.addColorStop(1, 'rgba(242,250,252,0)');
    x.fillStyle = gg; x.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ringLine(r, y, n, mat) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = i / n * TAU; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
}

export function shotSilo(app) {
  const s = makeGL(app, 'mono', 17.60, 23.04, 40);
  let bgQuad, world, lidL, lidR, rocket, wellLight, wellLight2, bottomGlow, rimGlow, rimMat, tubeLamps = [], beacons = [], smokes = [];
  let uiRoot, warnTop, warnBot, panelEls = [];
  let tubeRingMat, platMat;

  s.build = () => {
    const sc = s.scene;
    sc.fog = new THREE.FogExp2(0x04080a, 0.011);
    bgQuad = gradQuad([0.016, 0.027, 0.03], [0.03, 0.048, 0.052], [0.045, 0.075, 0.08], { midPos: 0.5, vig: 0.5, glow: [0, 0, 0], glowC: [0.5, 0.0], glowR: 0.44 });
    sc.add(bgQuad);

    // ── 灯光 ──────────────────────────────────────────────────────────────────
    sc.add(new THREE.HemisphereLight(0x9ac4ce, 0x0b1114, 1.1));
    const key = new THREE.DirectionalLight(0xcde8ee, 2.4); key.position.set(-12, 18, 14); sc.add(key);
    const rim = new THREE.DirectionalLight(0x62b4c2, 1.05); rim.position.set(14, 7, -12); sc.add(rim);
    wellLight = new THREE.PointLight(0xffb066, 0.0, 34, 1.8); wellLight.position.set(0, -2.2, 4.0); sc.add(wellLight);
    wellLight2 = new THREE.PointLight(0xfff0d2, 0.0, 34, 1.8); wellLight2.position.set(0, -4.6, 3.2); sc.add(wellLight2);

    world = new THREE.Group(); sc.add(world); s.world = world;

    // ── 材质 ──────────────────────────────────────────────────────────────────
    platMat = new THREE.MeshStandardMaterial({ color: 0x74858b, metalness: 0.16, roughness: 0.62 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x81949a, metalness: 0.16, roughness: 0.6 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334146, metalness: 0.12, roughness: 0.74, side: THREE.BackSide });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c363a, metalness: 0.22, roughness: 0.55 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x9daaaa, metalness: 0.1, roughness: 0.58 });
    const coreMat2 = new THREE.MeshStandardMaterial({ color: 0x76848a, metalness: 0.14, roughness: 0.56 });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x8fd2d8, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending });

    const addBox = (w, h, d, x, y, z, mat, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; world.add(m); return m; };
    const addCyl = (rt, rb, h, seg, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); world.add(m); return m; };
    const addEdgesSimple = (m, thr = 28) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, thr), edgeMat); m.add(l); return l; };

    // ── 井台：环形平台（中间留井口）+ 外壁 ─────────────────────────────────────
    const R0 = 5.32, R1 = 10.7, RIM = 0.14;
    const ringTop = new THREE.Mesh(new THREE.RingGeometry(R0, R1, 96, 1), deckMat);
    ringTop.rotation.x = -Math.PI / 2; ringTop.position.y = 0.0; world.add(ringTop);
    // 外圈台沿（略厚）
    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(R1, 0.16, 8, 96), platMat);
    outerLip.rotation.x = Math.PI / 2; outerLip.position.y = -0.05; world.add(outerLip);
    const sideWall = new THREE.Mesh(new THREE.CylinderGeometry(R1 + 0.02, R1 + 0.12, 0.7, 96, 1, true), platMat);
    sideWall.position.y = -0.36; world.add(sideWall);
    // 井口嘴唇
    const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.14, 10, 96), darkMat);
    rimTorus.rotation.x = Math.PI / 2; rimTorus.position.y = 0.04; world.add(rimTorus);
    // 台面同心环细线 + 放射刻度
    const decoMat = new THREE.LineBasicMaterial({ color: 0x8fd2d8, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const rr of [5.75, 6.05, 8.6, 10.2]) world.add(ringLine(rr, 0.015, 96, decoMat));
    {
      const pts = [];
      for (let k = 0; k < 24; k++) {
        const a = k / 24 * TAU; const r0 = k % 2 === 0 ? 5.72 : 5.9, r1 = 6.2;
        pts.push(new THREE.Vector3(Math.cos(a) * r0, 0.016, Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * r1, 0.016, Math.sin(a) * r1));
      }
      world.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), decoMat));
    }
    // 井盖滑轨（±X 方向各两条）
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) addBox(5.0, 0.1, 0.28, sx * 8.05, 0.05, sz * 2.5, darkMat);

    // ── 井筒（内壁 + 环线 + 竖肋 + 灯带 + 井底） ─────────────────────────────────
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, 11.2, 72, 1, true), wallMat);
    tube.position.y = -5.6; world.add(tube);
    const tubeLineMat = new THREE.LineBasicMaterial({ color: 0x86cad2, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const yy of [-1.3, -2.7, -4.2, -5.8, -7.4, -9.0]) world.add(ringLine(R0 - 0.06, yy, 72, tubeLineMat));
    {
      const pts = [];
      for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; pts.push(new THREE.Vector3(Math.cos(a) * (R0 - 0.05), -0.2, Math.sin(a) * (R0 - 0.05)), new THREE.Vector3(Math.cos(a) * (R0 - 0.05), -10.8, Math.sin(a) * (R0 - 0.05))); }
      world.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), tubeLineMat));
    }
    // 井壁灯带：4 道发光环 + 12 条竖向灯条（颜色全程由 update 调制）
    tubeRingMat = new THREE.MeshBasicMaterial({ color: 0x2a5a64, transparent: true, opacity: 0.9 });
    for (const yy of [-1.6, -3.3, -5.1, -7.0]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(R0 - 0.09, 0.045, 6, 72), tubeRingMat);
      t.rotation.x = Math.PI / 2; t.position.y = yy; world.add(t); tubeLamps.push(t);
    }
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x3d8a96, transparent: true, opacity: 0.75 });
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * TAU + 0.1;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 8.6, 0.05), stripMat);
      m.position.set(Math.cos(a) * (R0 - 0.09), -4.9, Math.sin(a) * (R0 - 0.09));
      m.rotation.y = -a + Math.PI / 2; world.add(m); tubeLamps.push(m);
    }
    // 井底
    const floorDisk = new THREE.Mesh(new THREE.CircleGeometry(R0 - 0.02, 64), new THREE.MeshBasicMaterial({ color: 0x0a1013 }));
    floorDisk.rotation.x = -Math.PI / 2; floorDisk.position.y = -11.1; world.add(floorDisk);

    // ── 火箭（仅顶部需可见：芯级 + 整流罩 + 逃逸塔 + 4 助推器） ─────────────────
    rocket = new THREE.Group(); world.add(rocket); s.rocket = rocket;
    const rk = (mesh, y) => { mesh.position.y = y; rocket.add(mesh); return mesh; };
    rk(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 9.0, 40), coreMat), 4.5);
    for (const yy of [1.6, 4.6, 7.2, 8.6]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.085, 8, 48), darkMat);
      t.rotation.x = Math.PI / 2; t.position.y = yy; rocket.add(t);
    }
    rk(new THREE.Mesh(new THREE.ConeGeometry(2.0, 3.0, 40), coreMat), 10.5);     // 整流罩 9.0→12.0
    rk(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.3, 14), coreMat2), 12.6);
    rk(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.9, 14), coreMat2), 13.7);   // 逃逸塔尖 14.15
    // 助推器 ×4（45° 方位）
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + Math.PI / 4; const px = Math.cos(a) * 2.55, pz = Math.sin(a) * 2.55;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 8.6, 24), coreMat2); b.position.set(px, 4.3, pz); rocket.add(b);
      const bc = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.2, 24), coreMat2); bc.position.set(px, 9.7, pz); rocket.add(bc);
      const bt = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.06, 6, 28), darkMat); bt.rotation.x = Math.PI / 2; bt.position.set(px, 6.4, pz); rocket.add(bt);
      const bt2 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.06, 6, 28), darkMat); bt2.rotation.x = Math.PI / 2; bt2.position.set(px, 2.3, pz); rocket.add(bt2);
    }
    rocket.position.y = -14.4;   // 初始完全在井口以下

    // 井底暖光（点火感）
    bottomGlow = namedGlow("warm", 0xffb266, 0, 10, false); bottomGlow.position.set(0, -2.0, 0); world.add(bottomGlow);

    // ── 双开滑盖（两扇半圆盖，沿 ±X 滑开） ──────────────────────────────────────
    const mkLid = (isRight) => {
      const grp = new THREE.Group();
      const th0 = isRight ? 0 : Math.PI;
      const geo = new THREE.CylinderGeometry(R0 - 0.06, R0 - 0.06, 0.34, 48, 1, false, th0, Math.PI);
      const m = new THREE.Mesh(geo, platMat); m.position.y = 0.17; grp.add(m);
      // 盖面加强筋（放射 + 横向）+ 锁扣块
      const ribMat = new THREE.MeshStandardMaterial({ color: 0x5c6d74, metalness: 0.18, roughness: 0.56 });
      const sx = isRight ? 1 : -1;
      // 每扇盖上的加强筋只落在自己的半圆内（局部 x 同号），随盖一起滑走，不会残留进井口
      const ribAngs = isRight ? [0.55, 1.0, -0.55, -1.0]
        : [Math.PI - 0.55, Math.PI - 1.0, Math.PI + 0.55, Math.PI + 1.0];
      for (const ang of ribAngs) {
        const len = 3.2 + Math.abs(Math.cos(ang)) * 1.0;
        const rb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.24), ribMat);
        rb.position.set(Math.cos(ang) * 2.45, 0.37, Math.sin(ang) * 2.45);
        rb.rotation.y = -ang;
        grp.add(rb);
      }
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 1.6), darkMat);
      lock.position.set((isRight ? 1 : -1) * 0.52, 0.40, 0); grp.add(lock);
      const lock2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 2.4), ribMat);
      lock2.position.set((isRight ? 1 : -1) * 0.14, 0.40, 0); grp.add(lock2);
      // 边缘描边
      grp.traverse((o) => { if (o.isMesh) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), edgeMat); o.add(l); } });
      world.add(grp);
      return grp;
    };
    lidR = mkLid(true); lidL = mkLid(false);
    lidR.position.y = 0.02; lidL.position.y = 0.02;

    // ── 警示塔柱 ×4（45° 方位，避开滑盖方向）──────────────────────────────────
    const beaconGeo = new THREE.SphereGeometry(0.17, 12, 10);
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + Math.PI / 4; const px = Math.cos(a) * 9.0, pz = Math.sin(a) * 9.0;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.0, 10), darkMat); pole.position.set(px, 2.0, pz); world.add(pole);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.6), platMat); base.position.set(px, 0.2, pz); world.add(base);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.24, 10), darkMat); cap.position.set(px, 4.12, pz); world.add(cap);
      const bm = new THREE.MeshBasicMaterial({ color: 0x552211 });
      const bulb = new THREE.Mesh(beaconGeo, bm); bulb.position.set(px, 4.32, pz); world.add(bulb);
      const gl = namedGlow('warm', 0xff7a40, 0, 2.6, false); gl.position.set(px, 4.32, pz); world.add(gl);
      beacons.push({ bm, gl, ph: k * 0.7 });
    }

    // ── 井口边缘氛围光（开盖后暖光溢出） ────────────────────────────────────────
    rimGlow = namedGlow('warm', 0xffc27a, 0, 16, false); rimGlow.position.set(0, 0.4, 0); world.add(rimGlow);
    rimMat = new THREE.MeshBasicMaterial({ color: 0x0a1416, transparent: true, opacity: 0.85 });
    for (const rr of [R0 + 0.32, R0 + 0.46]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.022, 5, 96), rimMat);
      t.rotation.x = Math.PI / 2; t.position.y = 0.03; world.add(t);
    }

    // ── 蒸汽 sprite（沿接缝与井口边缘） ──────────────────────────────────────────
    const smTex = mkSmokeTex();
    const rs = mulberry32(4242);
    for (let i = 0; i < 26; i++) {
      const seamP = rs() < 0.6;
      const x = seamP ? (rs() - 0.5) * 2.6 : Math.cos(rs() * TAU) * (3.6 + rs() * 1.5);
      const z = seamP ? (rs() - 0.5) * 9.0 : Math.sin(rs() * TAU) * (3.6 + rs() * 1.5);
      const mat = new THREE.SpriteMaterial({ map: smTex, color: 0xdfeaec, transparent: true, opacity: 0, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.position.set(x, 0.3, z);
      world.add(sp);
      smokes.push({ sp, mat, x, z, ph: rs(), spd: 0.34 + rs() * 0.3, sz: 0.75 + rs() * 0.85, rise: 1.1 + rs() * 1.5, drift: (rs() - 0.5) * 1.4 });
    }

    // ══════════ DOM：数据图解 HUD（沿用 d_mono 框架）+ 倒计时钟 ══════════
    const r = s.domRoot;
    uiRoot = document.createElement('div'); uiRoot.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px'; r.appendChild(uiRoot);

    const bgSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    bgSvg.setAttribute('viewBox', '0 0 1920 1080'); bgSvg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    let vlines = '', ticks = '';
    for (let x = 220; x <= 1700; x += 86) vlines += `<path d="M ${x} 352 V 500" opacity="${(0.08 + 0.1 * ((x / 86) % 3 === 0 ? 1 : 0.4)).toFixed(2)}"/>`;
    for (let x = 160; x <= 1720; x += 20.35) { const big = Math.round((x - 160) / 20.35) % 2 === 0; ticks += `<path d="M ${x.toFixed(1)} 494 v ${big ? 7 : 4}"/>`; }
    bgSvg.innerHTML = `<g fill="none" stroke="rgba(206,232,232,.42)" stroke-width="1.3">${vlines}${ticks}
        <path d="M 0 357 H 1920 M 0 363 H 1920" stroke="rgba(232,244,242,.5)" stroke-width="1.5"/>
        <path d="M 0 434 H 560 M 640 434 H 1300 M 1380 434 H 1920" stroke="rgba(224,240,238,.42)" stroke-width="1.3"/>
        <path d="M 0 494 H 1920" stroke="rgba(190,220,222,.28)" stroke-width="1.1"/>
      </g>
      <g fill="none" stroke="rgba(190,222,224,.18)" stroke-width="1.2">
        <path d="M 120 1080 L 930 700 M 1800 1080 L 990 700 M 60 960 L 930 620 M 1860 960 L 990 620"/>
        <circle cx="960" cy="900" r="330" opacity=".55"/><circle cx="960" cy="900" r="440" opacity=".35"/>
      </g>`;
    uiRoot.appendChild(bgSvg); s.bgSvg = bgSvg;

    // 闪烁十字星标 ✢
    for (const [x, y] of [[246, 262], [1650, 246], [246, 824], [1650, 822]]) {
      const st = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      st.setAttribute('viewBox', '-12 -12 24 24'); Object.assign(st.style, { position: 'absolute', left: (x - 12) + 'px', top: (y - 12) + 'px', width: '24px', height: '24px' });
      st.innerHTML = `<path d="M0 -11 V11 M-11 0 H11 M-7 -7 L7 7 M7 -7 L-7 7" stroke="rgba(232,242,236,.85)" stroke-width="1.6"/><circle r="3.2" fill="rgba(232,242,236,.9)"/>`;
      uiRoot.appendChild(st);
    }
    // 标签
    const lab = (txt, x, y, o = {}) => {
      const e = T(txt, x, y, { cls: (o.cls || 'mono'), size: o.size || 15, weight: o.weight || 600, color: o.color || 'rgba(228,240,238,.9)', ls: o.ls || '0.05em' });
      if (o.right !== undefined) { e.style.left = '0'; e.style.width = o.right + 'px'; e.style.textAlign = 'right'; e.style.whiteSpace = 'pre'; }
      uiRoot.appendChild(e); return e;
    };
    lab(TXT.dgTop, 116, 250, { size: 19, weight: 700 });
    lab(TXT.dgRow1, 0, 250, { size: 19, weight: 700, right: 1762 });
    lab(TXT.dgRow2, 0, 283, { size: 14, color: 'rgba(214,234,232,.86)', right: 1736 });
    lab(TXT.dgRow3, 139, 812, { size: 18, weight: 700 });
    lab(TXT.dgRow4, 0, 812, { size: 19, weight: 700, right: 1750 });
    const mkNums = (y) => { for (let i = -8; i <= 8; i++) { const v = i * 0.2; const tx = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1); const x = 322 + (v + 1.6) / 3.2 * 1298; lab(tx, x - 14, y, { size: 11, color: 'rgba(198,224,224,.5)', weight: 500 }); } };
    mkNums(250); mkNums(834);
    for (const [t_, x, y] of [['MAX 0.3', 178, 308], ['+0.2', 178, 338], ['−0.2', 178, 700], ['−0.3', 178, 730], ['MIN 0.0', 178, 762]]) lab(t_, x, y, { size: 11, color: 'rgba(196,222,222,.55)', weight: 500 });
    for (const [t_, x, y] of [[TXT.dgTick, 178, 510], [TXT.dgTime, 178, 544]]) lab(t_, x, y, { size: 12, color: 'rgba(206,230,230,.72)', weight: 500 });
    lab(TXT.dgTick + ' 1', 0, 510, { size: 12, color: 'rgba(206,230,230,.72)', weight: 500, right: 1832 });
    lab(TXT.dgTime + ' 2', 0, 544, { size: 12, color: 'rgba(206,230,230,.72)', weight: 500, right: 1832 });

    // 故障竖条面板（重排到两侧与下方，避让中央井口）
    const PN = [
      [76, 302, 66, 172, 11], [236, 338, 58, 224, 12, true], [394, 240, 48, 152, 13],
      [1536, 324, 70, 198, 18, true], [1680, 346, 64, 140, 19], [1812, 292, 78, 288, 20, true],
      [136, 640, 40, 86, 21], [150, 836, 46, 120, 22], [430, 700, 40, 96, 25], [1480, 716, 42, 84, 26],
      [1778, 640, 52, 150, 23], [1702, 852, 44, 110, 24],
    ];
    for (const [x, y, w, h, seed, bright] of PN) {
      const cv = document.createElement('canvas'); cv.width = Math.round(w / 1.2); cv.height = Math.round(h / 1.2);
      Object.assign(cv.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', border: '1px solid rgba(200,232,232,.22)' });
      uiRoot.appendChild(cv); panelEls.push({ cv, x, y, w, h, seed, bright: !!bright, amp: 14 + h * 0.14, sp: 1.5 + ((seed * 37) % 100) / 100 * 1.1, ph: seed * 1.73, sway: 4 + (seed % 5) });
    }

    // ── 边缘警示脉冲 ──────────────────────────────────────────────────────────
    warnTop = document.createElement('div');
    Object.assign(warnTop.style, { position: 'absolute', left: '0px', top: '0px', width: '1920px', height: '150px', opacity: '0', background: 'linear-gradient(to bottom, rgba(255,120,64,0.55), rgba(255,120,64,0))', pointerEvents: 'none' });
    warnBot = document.createElement('div');
    Object.assign(warnBot.style, { position: 'absolute', left: '0px', top: '930px', width: '1920px', height: '150px', opacity: '0', background: 'linear-gradient(to top, rgba(255,120,64,0.55), rgba(255,120,64,0))', pointerEvents: 'none' });
    uiRoot.append(warnTop, warnBot);
    s.uiRoot = uiRoot;
  };

  s.update = (t, app) => {
    const lt = t - T0;
    bgQuad.userData.u.uTime.value = t;

    // 倒计时相位
    const beat = Math.min(lt / TICK, 10.0);
    const tickIdx = Math.floor(beat);
    const tickF = beat - tickIdx;                     // 当前拍内 0..1
    const num = Math.max(0, 10 - tickIdx);
    const pulse = tickIdx >= 10 ? Math.exp(-(lt - 10 * TICK) * 9) : Math.exp(-tickF * 7.5);   // 每拍开头脉冲 1→0
    const hot = num <= 3 ? (0.35 + 0.65 * (3 - Math.min(num, 3)) / 3) : 0;   // 接近 0 越来越热（0..1）

    // 阶段
    const openP = smooth(seg(t, 18.5, 21.5));          // 井盖滑开 0→1
    const seam = smooth(seg(t, 18.46, 19.3));          // 缝隙初开（蒸汽开始）
    const ignite = smooth(seg(t, 22.0, 23.04));        // 点火预热
    const push = smooth(seg(t, 17.8, 23.0));

    // 相机：缓慢推进（无抖动）
    const cam = s.camera;
    cam.position.set(0, lerp(12.8, 11.5, push), lerp(20.6, 17.8, push));
    cam.lookAt(0, lerp(-4.3, -4.6, push), 0);
    cam.fov = 40 + 0.0;
    cam.updateProjectionMatrix();

    // 井盖滑开
    const slide = openP * 5.62;
    lidR.position.x = slide; lidL.position.x = -slide;
    const lidY = 0.02 - 0.16 * openP;
    lidR.position.y = lidY; lidL.position.y = lidY;

    // 火箭：22.05 起开始升出井口
    rocket.position.y = -14.4;   // 火箭静止在井内（不出头，23.04 后由 shotBurst 冲顶）

    // 井内灯光
    const warm = 0.55 + 0.45 * hot;
    wellLight.color.setRGB(1.0, lerp(0.69, 0.5, hot), lerp(0.4, 0.3, hot));
    wellLight.intensity = (0.4 + 4.6 * openP + 3.4 * ignite) * (0.72 + 0.42 * pulse);
    wellLight2.intensity = (0.3 + 2.4 * openP + 1.8 * ignite) * (0.75 + 0.5 * pulse);
    bottomGlow.material.opacity = 0.06 * openP + 0.42 * ignite;
    bottomGlow.position.y = -2.2 + 2.5 * ignite;
    bottomGlow.scale.setScalar(9 + 5 * openP + 8 * ignite);
    rimGlow.material.opacity = (0.14 * openP + 0.34 * ignite) * (0.8 + 0.35 * pulse);
    rimGlow.scale.setScalar(12 + 5 * openP + 6 * ignite);
    // 井壁灯带颜色（暗青 → 暖亮）
    tubeRingMat.color.setRGB(lerp(0.10, 1.0, openP * 0.55 + ignite * 0.45), lerp(0.26, 0.74, openP * 0.55 + ignite * 0.45), lerp(0.30, 0.42, openP * 0.55 + ignite * 0.45));
    // 井唇灯环
    const rl = 0.25 + 0.75 * pulse;
    rimMat.color.setRGB(0.1 + 0.75 * rl * (0.5 + 0.5 * openP), 0.06 + 0.46 * rl * (0.5 + 0.5 * openP), 0.03 + 0.22 * rl);
    // 警示灯（闪 + 越接近 0 越红）
    const bc = pulse * (0.55 + 0.45 * openP);
    for (const b of beacons) {
      b.bm.color.setRGB(1.0 * (0.25 + 0.75 * bc), lerp(0.42, 0.14, hot) * (0.25 + 0.75 * bc), lerp(0.16, 0.08, hot) * bc);
      b.gl.material.opacity = 0.12 + 0.72 * bc;
      b.gl.material.color.setRGB(1.0, lerp(0.52, 0.24, hot), lerp(0.26, 0.12, hot));
      b.gl.scale.setScalar(1.8 + 1.6 * bc);
    }

    // 蒸汽
    for (const p of smokes) {
      const life = ((lt * p.spd + p.ph) % 1 + 1) % 1;
      const a = seam * Math.pow(1 - life, 1.4) * (0.2 + 0.34 * openP + 0.3 * ignite);
      const grow = 0.7 + life * 1.9;
      p.sp.position.set(p.x + p.drift * life, 0.3 + life * (p.rise + 1.6 * ignite), p.z);
      p.sp.scale.setScalar(p.sz * grow);
      p.mat.opacity = a;
    }

    // ── HUD ──
    const uiK = env(t, 17.6, 17.82, 22.9, 23.04);
    uiRoot.style.opacity = uiK.toFixed(3);

    // 边缘警示脉冲
    const wOp = Math.min(1, (0.3 + 0.7 * pulse) * (0.38 + 0.5 * hot + 0.25 * ignite));
    warnTop.style.opacity = wOp.toFixed(3); warnBot.style.opacity = wOp.toFixed(3);
    warnTop.style.filter = `hue-rotate(${(1 - hot) * 0}deg)`;

    // 故障竖条（上下往复 + 少量故障抖动，越到后面越稳）
    const tick = Math.floor(t * 12.5); const rnd = mulberry32(tick * 29 + 3);
    const jitterK = 1 - 0.6 * seg(t, 19.0, 20.2);
    for (const p of panelEls) {
      if (p._tick !== tick) { p._tick = tick; p.cv.getContext('2d').clearRect(0, 0, p.cv.width, p.cv.height); drawStripGlitch(p.cv.getContext('2d'), p.cv.width, p.cv.height, p.seed, tick, p.bright); }
      const jx = (rnd() - 0.5) * 10 * jitterK, jy = (rnd() - 0.5) * 3 * jitterK;
      const wave = lt * p.sp + p.ph;
      const oy = Math.sin(wave) * p.amp + Math.sin(wave * 2.17 + 1.3) * p.amp * 0.24;
      const ox = Math.sin(lt * p.sp * 0.53 + p.ph * 0.7) * p.sway;
      p.cv.style.transform = `translate(${(jx + ox).toFixed(1)}px, ${(oy + jy).toFixed(1)}px)`;
      p.cv.style.opacity = (0.82 + 0.18 * rnd()).toFixed(2);
    }

    // 调色：开盖后暖光渐强，结尾冲刺闪白接 23.04 冲顶
    const gk = ignite;
    const u = bgQuad.userData.u;
    u.uGlow.value.set(0.16 * openP + 0.22 * ignite, 0.09 * openP + 0.12 * ignite, 0.04 * openP + 0.05 * ignite);
    u.uGlowC.value.set(0.5, 0.14);
    u.uGlowR.value = 0.5;
    app.post.set({
      grain: 0.055, vignette: 0.44 - 0.08 * gk, exposure: 0.98 + 0.04 * openP + 0.05 * ignite + 0.025 * pulse * hot,
      contrast: 1.03, tint: [0.98, 1.0, 1.0],
      ca: 0.0009 + 0.0022 * hot * pulse + 0.004 * seg(t, 22.8, 23.04),
      fade: smooth(seg(t, 17.60, 17.86)),
      flashAmt: Math.min(1, 0.72 * smooth(seg(t, 22.93, 23.04)) + 0.03 * pulse * hot),
      flash: [1.0, 0.93, 0.84],
    });
    app.post.setBloom(0.32 + 0.2 * openP + 0.03 * ignite + 0.06 * pulse * hot, 0.72, 0.58 - 0.05 * ignite);
  };
  return s;
}

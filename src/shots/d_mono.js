// 17.60s 数据图解叠层 + 独石碑阵（v2：按 17.8s 原片整幅重排）
import * as THREE from 'three';
import { TXT } from '../content.js';
import { clamp, lerp, seg, env, smooth, easeOutCubic, easeInCubic, easeOutQuint, stepNoise, mulberry32 } from '../core/util.js';
import { T } from '../core/dom.js';
import { makeGL, gradQuad } from './_h.js';
import { namedGlow, dustField, lineSegs } from '../core/fx.js';
import { instance, addEdges } from '../core/models.js';
import { gridTex } from '../core/tex.js';

const TAU = Math.PI * 2;

function makeOpacityCtl(items) {
  return (k) => { for (const it of items) { it.mat.transparent = true; it.mat.opacity = Math.max(0, Math.min(1, it.base * k)); } };
}
function collectMats(root) {
  const items = []; const seen = new Set();
  root.traverse((o) => { if ((o.isMesh || o.isLine) && o.material && !seen.has(o.material)) { seen.add(o.material); items.push({ mat: o.material, base: o.material.opacity ?? 1 }); } });
  return items;
}

// 竖条故障画面（近似原片 VHS 静帧）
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
  // 竖向细亮丝
  for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(220,240,236,${0.2 + rnd() * 0.35})`; x.fillRect(rnd() * w, rnd() * h * 0.5, 1 + rnd() * 2, h * (0.2 + rnd() * 0.5)); }
  for (let y = 0; y < h; y += 3) { if (rnd() > 0.55) { x.fillStyle = `rgba(205,236,234,${rnd() * 0.3})`; x.fillRect(rnd() * w * 0.4, y, w, 1); } }
  x.strokeStyle = 'rgba(236,246,242,.7)'; x.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) if (rnd() > 0.4) x.strokeRect(2 + rnd() * w * 0.25, rnd() * h * 0.8, w * (0.3 + rnd() * 0.5), 6 + rnd() * h * 0.2);
}

export function shotMono(app) {
  const s = makeGL(app, 'mono', 17.60, 23.04, 40);
  let bgQuad, world, cluster, pillars, slabs, floor, debri, raysG, setWorldOp;
  let uiRoot, uiCore, uiHud, panelEls = [], svgRays, tickEls = [];

  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.016, 0.027, 0.03], [0.03, 0.048, 0.052], [0.045, 0.075, 0.08], { midPos: 0.5, vig: 0.5, glow: [0, 0, 0], glowC: [0.5, 0.0], glowR: 0.44 });
    sc.add(bgQuad);

    world = new THREE.Group(); sc.add(world); s.world = world;
    const rnd = mulberry32(77);
    // 地面网格（1 点透视，向中心汇聚）
    const gt = gridTex(64, 512, 'rgba(214,236,230,0.9)', 2.2, 4);
    gt.repeat.set(16, 18);
    floor = new THREE.Mesh(new THREE.PlaneGeometry(170, 210), new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -26);
    world.add(floor);

    // 远处暗碑（细长、少而高）
    const pillarMat = new THREE.MeshBasicMaterial({ color: 0x0d181b });
    pillars = new THREE.Group(); world.add(pillars);
    const P = [
      [-10.6, 2, 1.0], [-8.8, -7, 1.12], [-11.8, -16, 0.95], [-8.2, -27, 1.1], [-12.5, -36, 1.0],
      [9.2, 0, 1.05], [8.0, -10, 0.95], [11.4, -19, 1.1], [8.8, -30, 1.0], [12.6, -40, 1.05],
      [-5.2, 8.5, 1.2], [6.2, 7.0, 1.05],
    ];
    for (const [x, z, h] of P) {
      const g = instance(app, 'monolith', pillarMat.clone());
      g.position.set(x, 0, z); g.scale.set(h * 0.95, h * 1.02, h * 1.0); g.rotation.y = 0.32 + (x > 0 ? -0.5 : 0.1);
      addEdges(g, 0xa9d2d4, 0.3, 30); pillars.add(g);
    }
    // 米白亮板（“被照亮的碑”）
    slabs = new THREE.Group(); world.add(slabs);
    for (const [x, z, w, h, ry] of [[-4.2, -9, 1.35, 5.0, 0.28], [-6.6, -21, 1.3, 4.6, 0.22], [2.6, -14, 1.15, 4.2, -0.22], [5.4, -26, 1.35, 4.8, -0.25], [10.2, -6, 1.0, 3.6, -0.3], [-12.0, -30, 1.5, 5.2, 0.3]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), new THREE.MeshBasicMaterial({ color: 0x9db0ab, transparent: true }));
      m.position.set(x, h / 2, z); m.rotation.y = ry; slabs.add(m);
      const gl = namedGlow('teal', 0xcfeff0, 0.07, w * 1.8); gl.position.set(x, h / 2, z + 0.2); slabs.add(gl);
    }

    // 中央浮空舰群（偏左上，浮空岛感）
    cluster = new THREE.Group(); cluster.position.set(-1.0, 9.3, -18); world.add(cluster); s.cluster = cluster;
    const cDefs = [
      ['ship_carrier', 0.6, 0.5, 0.2, 0.55, 15, 0.85], ['ship_hero', -1.5, 1.6, 0.6, 1.6, -35, 1.0],
      ['ship_hero', 2.6, -0.7, -0.3, 2.5, 200, 0.9], ['ship_carrier', -3.6, -1.0, 0.2, 2.9, 160, 0.7],
      ['ship_hero', 3.9, 1.8, 0.5, 3.3, 40, 0.7], ['ship_carrier', 0.3, -2.3, 0.6, 4.0, 120, 0.6],
      ['engine_pod', -3.0, 2.4, -0.6, 0.6, 30, 0.8], ['ship_hero', 0.8, 2.9, -0.4, 0.4, 100, 0.55],
    ];
    for (const [n, x, y, z, ry, rz, sca] of cDefs) {
      const g = instance(app, n, new THREE.MeshBasicMaterial({ color: 0xb4c0b7 }));
      g.position.set(x, y, z); g.rotation.set((rnd() - 0.5) * 0.4, ry, rz); g.scale.setScalar(sca);
      addEdges(g, 0x162326, 0.55, 26, false); cluster.add(g);
    }
    // 碎片
    const dmDark = new THREE.MeshBasicMaterial({ color: 0x162528 }), dmCream = new THREE.MeshBasicMaterial({ color: 0x93a09a });
    const dg = new THREE.BoxGeometry(1, 1, 1);
    debri = new THREE.Group(); world.add(debri); s.debris = [];
    for (let i = 0; i < 70; i++) {
      const big = rnd() > 0.88;
      const m = new THREE.Mesh(dg, rnd() > 0.7 ? dmCream : dmDark);
      const sz = big ? 0.7 + rnd() * 1.3 : 0.1 + rnd() * 0.36;
      m.scale.set(sz * (0.6 + rnd()), sz * (0.25 + rnd() * 0.4), sz * (0.5 + rnd()));
      m.position.set((rnd() - 0.5) * 30, 1.6 + rnd() * 14, 8 - rnd() * 52);
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      debri.add(m); s.debris.push({ m, y0: m.position.y, ph: rnd() * 6.28, sp: 0.2 + rnd() * 0.5, bx: m.rotation.x, bz: m.rotation.z });
    }
    // 汇聚射线
    const rp = []; const r2 = mulberry32(5150);
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * TAU + r2() * 0.2; const rr = 8 + r2() * 15; const zz = 18 - r2() * 12;
      const sx = Math.cos(a) * rr, sy = 5.0 + Math.sin(a) * rr * 0.64;
      rp.push(sx, sy, zz, sx * 0.08, 5.0 + (sy - 5.0) * 0.06, -80);
    }
    raysG = lineSegs(rp, 0xd6e8e0, 0.24); raysG.frustumCulled = false; world.add(raysG);
    setWorldOp = makeOpacityCtl(collectMats(world));

    // ══════════ DOM：UI 层 ══════════
    const r = s.domRoot;
    uiRoot = document.createElement('div'); uiRoot.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px'; r.appendChild(uiRoot);
    // 背景刻度线与 V 形射线（SVG）
    const bgSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    bgSvg.setAttribute('viewBox', '0 0 1920 1080'); bgSvg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    let vlines = '', ticks = '';
    for (let x = 220; x <= 1700; x += 86) vlines += `<path d="M ${x} 352 V 500" opacity="${(0.10 + 0.12 * ((x / 86) % 3 === 0 ? 1 : 0.4)).toFixed(2)}"/>`;
    for (let x = 160; x <= 1720; x += 20.35) { const big = Math.round((x - 160) / 20.35) % 2 === 0; ticks += `<path d="M ${x.toFixed(1)} 494 v ${big ? 7 : 4}"/>`; }
    bgSvg.innerHTML = `<g fill="none" stroke="rgba(206,232,232,.55)" stroke-width="1.3">${vlines}${ticks}
        <path d="M 0 357 H 1920 M 0 363 H 1920" stroke="rgba(232,244,242,.86)" stroke-width="1.6"/>
        <path d="M 0 434 H 560 M 640 434 H 1300 M 1380 434 H 1920" stroke="rgba(224,240,238,.62)" stroke-width="1.4"/>
        <path d="M 0 494 H 1920" stroke="rgba(190,220,222,.35)" stroke-width="1.1"/>
      </g>
      <g fill="none" stroke="rgba(190,222,224,.24)" stroke-width="1.2">
        <path d="M 120 1080 L 930 700 M 1800 1080 L 990 700 M 60 960 L 930 620 M 1860 960 L 990 620"/>
        <circle cx="960" cy="900" r="330" opacity=".6"/><circle cx="960" cy="900" r="440" opacity=".4"/>
      </g>`;
    uiRoot.appendChild(bgSvg); s.bgSvg = bgSvg;
    // 闪烁十字星标 ✢
    for (const [x, y] of [[246, 262], [1650, 246], [246, 824], [1650, 822]]) {
      const st = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      st.setAttribute('viewBox', '-12 -12 24 24'); Object.assign(st.style, { position: 'absolute', left: (x - 12) + 'px', top: (y - 12) + 'px', width: '24px', height: '24px' });
      st.innerHTML = `<path d="M0 -11 V11 M-11 0 H11 M-7 -7 L7 7 M7 -7 L-7 7" stroke="rgba(232,242,236,.9)" stroke-width="1.6"/><circle r="3.2" fill="rgba(232,242,236,.95)"/>`;
      uiRoot.appendChild(st);
    }
    // 标签
    const lab = (txt, x, y, o = {}) => { const e = T(txt, x, y, { cls: (o.cls || 'mono') + (o.slot ? ' slot' : ''), size: o.size || 15, weight: o.weight || 600, color: o.color || 'rgba(228,240,238,.9)', ls: o.ls || '0.05em' }); if (o.slot) e.dataset.slot = o.slot; if (o.right !== undefined) { e.style.left = '0'; e.style.width = o.right + 'px'; e.style.textAlign = 'right'; e.style.whiteSpace = 'pre'; } if (o.extra) e.dataset.extra = o.extra; uiRoot.appendChild(e); return e; };
    // 四角大标签
    lab(TXT.dgTop, 116, 250, { size: 19, slot: 'dgTop', weight: 700 });
    lab(TXT.dgRow1, 0, 250, { size: 19, slot: 'dgRow1', weight: 700, right: 1762 });
    lab(TXT.dgRow2, 0, 283, { size: 14, color: 'rgba(214,234,232,.86)', right: 1736 });
    lab(TXT.dgRow3, 139, 812, { size: 18, slot: 'dgRow3', weight: 700 });
    lab(TXT.dgRow4, 0, 812, { size: 19, slot: 'dgRow4', weight: 700, right: 1750 });
    // 刻度数字（上下两行）
    const mkNums = (y, extra) => { for (let i = -8; i <= 8; i++) { const v = i * 0.2; const tx = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1); const x = 322 + (v + 1.6) / 3.2 * 1298; const e = lab(tx, x - 14, y, { size: 11, color: 'rgba(198,224,224,.62)', weight: 500 }); e.dataset.extra = extra; tickEls.push(e); } };
    mkNums(250, 'ui'); mkNums(834, 'ui');
    // 左侧/中部/右侧小标签
    const smalls = [
      ['MAX 0.3', 178, 308], ['+0.2', 178, 338], ['−0.2', 178, 700], ['−0.3', 178, 730], ['MIN 0.0', 178, 762],
    ];
    for (const [t_, x, y] of smalls) { const e = lab(t_, x, y, { size: 11, color: 'rgba(196,222,222,.62)', weight: 500 }); e.dataset.extra = 'ui'; }
    const mids = [
      [TXT.dgTick, 178, 510, 'left'], [TXT.dgTime, 178, 544, 'left'], [TXT.dgTick + ' 1', 0, 510, 'right'], [TXT.dgTime + ' 2', 0, 544, 'right'], [TXT.dgColHead, 0, 678, 'right'], [TXT.dgRow4, 0, 678, 'right'],
    ];
    mids.forEach(([t_, x, y, al], i) => { const e = al === 'right' ? lab(t_, 0, y, { size: 12, color: 'rgba(206,230,230,.78)', weight: 500, right: i === 4 ? 1744 : 1832 }) : lab(t_, x, y, { size: 12, color: 'rgba(206,230,230,.78)', weight: 500 }); e.dataset.extra = 'ui'; if (i === 5) e.style.display = 'none'; });

    // 故障竖条面板
    const PN = [
      [76, 302, 66, 172, 11], [236, 338, 58, 224, 12, true], [394, 240, 48, 152, 13], [734, 334, 60, 86, 14], [568, 560, 58, 100, 15],
      [1042, 494, 48, 210, 16], [884, 692, 64, 92, 17], [1536, 324, 70, 198, 18, true], [1680, 346, 64, 140, 19], [1812, 292, 78, 288, 20, true],
      [136, 640, 40, 86, 21], [860, 366, 34, 62, 22],
    ];
    for (const [x, y, w, h, seed, bright] of PN) {
      const cv = document.createElement('canvas'); cv.width = Math.round(w / 1.2); cv.height = Math.round(h / 1.2);
      Object.assign(cv.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', border: '1px solid rgba(200,232,232,.22)' });
      uiRoot.appendChild(cv); panelEls.push({ cv, x, y, w, h, seed, bright: !!bright, amp: 16 + h * 0.15, sp: 1.5 + ((seed * 37) % 100) / 100 * 1.1, ph: seed * 1.73, sway: 4 + (seed % 5) });
    }
    s.uiRoot = uiRoot;
  };

  s.update = (t, app) => {
    const lt = t - 17.60;
    bgQuad.userData.u.uTime.value = t;

    // ── 3D ──
    const worldK = smooth(seg(t, 18.35, 19.9));
    setWorldOp(worldK);
    const gk = smooth(seg(t, 20.7, 22.95));
    const boost = smooth(seg(t, 20.4, 23.04));
    floor.material.opacity = (0.3 * smooth(seg(t, 19.9, 21.6)) + 0.05 * gk) * worldK;
    raysG.material.opacity = (0.1 + 0.1 * smooth(seg(t, 20.2, 22.4))) * worldK;
    s.world.position.z = 0;
    s.cluster.rotation.y = lt * 0.11; s.cluster.position.y = 9.3 + Math.sin(lt * 0.7) * 0.22; s.cluster.rotation.z = Math.sin(lt * 0.45) * 0.05;
    for (const d of s.debris) { d.m.position.y = d.y0 + Math.sin(lt * d.sp + d.ph) * 0.32 + lt * 0.05; d.m.rotation.x = d.bx + lt * d.sp * 0.4; d.m.rotation.z = d.bz + lt * 0.2; }
    const cam = s.camera;
    cam.position.set(0, 3.3, 26.0 - lt * 0.5);
    cam.lookAt(0, 4.8, -20);
    const u = bgQuad.userData.u;
    u.uGlow.value.set(0.34 * gk, 0.31 * gk, 0.23 * gk);
    u.uGlowC.value.set(0.5, 0.16);
    u.uGlowR.value = 0.5;
    u.uBot.value.set(0.045 + 0.92 * gk, 0.075 + 0.9 * gk, 0.08 + 0.78 * gk);
    u.uMid.value.set(0.03 + 0.22 * gk, 0.048 + 0.27 * gk, 0.052 + 0.26 * gk);

    // ── UI ──
    const uiK = env(t, 17.6, 17.74, 22.32, 22.74);
    uiRoot.style.opacity = uiK.toFixed(3);
    uiRoot.style.transform = `translateY(${(lerp(6, 0, easeOutCubic(seg(t, 17.6, 17.85))) - lt * 0.9).toFixed(2)}px)`;
    // 阶段 A 专属元素淡出
    const aK = 1 - seg(t, 19.15, 19.65);
    if (s._aK !== aK) {
      s._aK = aK;
      s.uiRoot.querySelectorAll('[data-extra="ui"]').forEach((e) => { e.style.opacity = (0.9 * aK).toFixed(3); });
      s.bgSvg.style.opacity = (0.25 + 0.75 * aK).toFixed(3);
    }
    // 故障竖条：全程存在，随时间上下往复移动（叠轻微横向摆动），前段强抖动
    const tick = Math.floor(t * 12.5); const rnd = mulberry32(tick * 29 + 3);
    const jitterK = 1 - 0.75 * seg(t, 19.2, 20.0);
    for (const p of panelEls) {
      if (p._tick !== tick) { p._tick = tick; p.cv.getContext('2d').clearRect(0, 0, p.cv.width, p.cv.height); drawStripGlitch(p.cv.getContext('2d'), p.cv.width, p.cv.height, p.seed, tick, p.bright); }
      const jx = (rnd() - 0.5) * 12 * jitterK, jy = (rnd() - 0.5) * 3 * jitterK;
      const wave = lt * p.sp + p.ph;
      const oy = Math.sin(wave) * p.amp + Math.sin(wave * 2.17 + 1.3) * p.amp * 0.24;
      const ox = Math.sin(lt * p.sp * 0.53 + p.ph * 0.7) * p.sway;
      p.cv.style.transform = `translate(${(jx + ox).toFixed(1)}px, ${(oy + jy).toFixed(1)}px)`;
      p.cv.style.opacity = (0.82 + 0.18 * rnd()).toFixed(2);
    }
    // 调色
    app.post.set({ grain: 0.055, vignette: 0.46 - 0.16 * gk, exposure: 0.92 + 0.06 * boost, contrast: 1.02, tint: [0.98, 1.0, 1.0], fade: 1 });
    app.post.setBloom(0.26 + 0.12 * boost, 0.7, 0.6);
  };
  return s;
}

// 35.28s 起：环形平台 → 环形地砖 → 浮板与米白巨片 → 暗蓝碎片 → 斜向巨构 → 倒置蓝图
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TXT } from '../content.js';
import { clamp, lerp, seg, env, smooth, easeOutCubic, easeInCubic, easeOutQuint, easeInOutCubic, easeOutExpo, stepNoise, mulberry32, kf } from '../core/util.js';
import { T } from '../core/dom.js';
import { makeGL, makeDOM, gradQuad } from './_h.js';
import { screenQuad, namedGlow, streakSprite, dustField, raySprite } from '../core/fx.js';
import { instance, instanceMapped, addEdges } from '../core/models.js';
import { ringPanelTex, ringPanelAlphaTex, glitchTex, glowTex, streakTex } from '../core/tex.js';

const TAU = Math.PI * 2;

// ════════════════════════════════════════════════════════════════════════════
// 11 ringplat [35.28, 37.56) — 低机位仰视：悬浮环形平台 + 高塔 + 广场 + 青色横带文字
// ════════════════════════════════════════════════════════════════════════════
export function shotRingplat(app) {
  const s = makeGL(app, 'ringplat', 35.28, 37.56, 56);
  let bgQuad, kit, haze1, haze2, bandEl, txtNo, txtRed, txtR1, txtR2, edgeGlitch;
  s.build = () => {
    const sc = s.scene;
    sc.fog = new THREE.Fog(0x8a9c9e, 26, 120);
    bgQuad = gradQuad([0.36, 0.42, 0.43], [0.60, 0.65, 0.64], [0.26, 0.32, 0.34], { midPos: 0.5, vig: 0.3, glow: [0.42, 0.38, 0.26], glowC: [0.80, 0.58], glowR: 0.46 });
    sc.add(bgQuad);
    const pmrem = new THREE.PMREMGenerator(app.renderer);
    sc.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.environmentIntensity = 0.95;
    sc.add(new THREE.HemisphereLight(0xe4f0f0, 0x2c4044, 1.1));
    const d1 = new THREE.DirectionalLight(0xfff2dc, 1.55); d1.position.set(16, 20, 6); sc.add(d1);
    const d2 = new THREE.DirectionalLight(0xa9d8de, 0.7); d2.position.set(-18, 6, 12); sc.add(d2);

    kit = new THREE.Group(); sc.add(kit); s.kit = kit;
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd4e0e0, metalness: 0.82, roughness: 0.3, envMapIntensity: 1.25, fog: true });
    const steel = new THREE.MeshStandardMaterial({ color: 0x93a6a9, metalness: 0.78, roughness: 0.42, envMapIntensity: 1.0 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x33474c, metalness: 0.6, roughness: 0.45 });
    const glassM = new THREE.MeshStandardMaterial({ color: 0x8fb6ba, metalness: 0.9, roughness: 0.15, envMapIntensity: 1.4 });
    const pearl = new THREE.MeshStandardMaterial({ color: 0xb4bfbb, metalness: 0.66, roughness: 0.26, envMapIntensity: 0.9 });
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff5df });

    // Blender 生成的「审议厅」建筑剖面（review_chamber.glb）：中庭阶梯坐席 + 圆形主席台 + 悬挂环形灯环 + 后墙圆徽 + 两翼办公与楼梯
    const mMap = { MChrome: chrome, MSteel: steel, MDark: dark, MPearl: pearl, MGlass: glassM, MLamp: lamp };
    const bldg = instanceMapped(app, 'review_chamber', mMap, steel);
    const C_D = 8.0;
    const holder = new THREE.Group(); kit.add(holder);
    bldg.position.set(0, 0, C_D * 0.5);            // 局部偏移：旋转轴落在建筑体量中心
    holder.add(bldg);
    holder.scale.set(1.56, 1.26, 1.30);            // 略微加宽：屋盖桁架与两翼剖面都能入画
    holder.position.set(0.15, 0, -9.0);
    s.holder = holder;
    addEdges(bldg, 0xe6f6f4, 0.10, 42, true);

    // 光雾
    haze1 = namedGlow('teal', 0xd6f2f2, 0.22, 16); haze1.position.set(10, 9, -16); sc.add(haze1);
    haze2 = namedGlow('warm', 0xfff3da, 0.22, 16); haze2.position.set(13, 11, -26); sc.add(haze2);
    sc.add(dustField(90, [26, 20, 20], 9, 0xd8eeee, 0.14, 0.5));

    // ── DOM ──
    const r = s.domRoot;
    // 左缘故障条
    const cv = document.createElement('canvas'); cv.width = 56; cv.height = 440;
    Object.assign(cv.style, { position: 'absolute', left: '0px', top: '58px', width: '112px', height: '880px', opacity: '0.85' });
    r.appendChild(cv); edgeGlitch = cv;
    // 青色横带
    bandEl = document.createElement('div');
    Object.assign(bandEl.style, { position: 'absolute', left: '0px', top: '542px', width: '1920px', height: '62px', background: 'linear-gradient(180deg, rgba(84,146,154,.86) 0%, rgba(62,128,138,.88) 100%)', transformOrigin: '0 50%', boxShadow: '0 0 0 1px rgba(210,235,235,.35)' });
    r.appendChild(bandEl);
    txtNo = T(TXT.platNo, 360, 468, { cls: 'din slot', size: 118, weight: 800, italic: true, color: '#f2eed8', ls: '0px' }); txtNo.dataset.slot = 'platNo';
    txtRed = document.createElement('div'); Object.assign(txtRed.style, { position: 'absolute', left: '618px', top: '508px', width: '12px', height: '86px', background: '#c9493a' });
    txtR1 = T(TXT.platL1, 0, 496, { cls: 'din slot', size: 74, weight: 800, color: '#f2eed8', ls: '0px' }); txtR1.dataset.slot = 'platL1';
    txtR2 = T(TXT.platL2, 0, 562, { cls: 'din slot', size: 74, weight: 800, color: '#f2eed8', ls: '0px' }); txtR2.dataset.slot = 'platL2';
    for (const e of [txtR1, txtR2]) { e.style.left = '0'; e.style.width = '1508px'; e.style.textAlign = 'right'; e.style.whiteSpace = 'pre'; }
    r.append(txtNo, txtRed, txtR1, txtR2);
  };
  s.update = (t, app) => {
    const lt = t - 35.28; const u = clamp(lt / 2.28);
    bgQuad.userData.u.uTime.value = t;
    const cam = s.camera;
    const e = smooth(u) * 0.5 + u * 0.5;
    cam.position.set(lerp(-2.2, 1.3, e), lerp(2.0, 2.6, e), lerp(18.8, 17.2, e));
    cam.lookAt(lerp(-0.5, 0.2, e), lerp(8.3, 8.5, e), -9.0);
    cam.rotation.z = lerp(-0.03, 0.02, e);
    // 建筑缓慢摆转 + 轻微呼吸（低机位仰视，环形灯环与屋盖桁架在推镜中逐步抬起）
    s.holder.rotation.y = Math.sin(lt * 0.42) * 0.06 - 0.05 + e * 0.10;
    s.holder.position.y = Math.sin(lt * 1.05) * 0.06;
    haze1.scale.setScalar(16 + 3 * Math.sin(t * 1.7));
    haze2.scale.setScalar(16 + 3 * Math.sin(t * 1.3));
    // 左缘故障条
    const tick = Math.floor(t * 12.5);
    if (s._tick !== tick) {
      s._tick = tick;
      const x = edgeGlitch.getContext('2d'); const w = edgeGlitch.width, h = edgeGlitch.height; const rnd = mulberry32(tick * 37 + 11);
      x.fillStyle = '#050b0d'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { const g = rnd(); x.fillStyle = g > 0.7 ? `rgba(200,228,230,${rnd() * 0.7})` : g > 0.4 ? `rgba(80,124,132,${0.3 + rnd() * 0.4})` : `rgba(20,36,42,${0.5})`; x.fillRect(rnd() * w * 0.5, rnd() * h, w * (0.2 + rnd() * 0.8), 2 + rnd() * 16); }
    }
    // 横带入场
    const bk = easeOutCubic(seg(t, 35.26, 35.46));
    bandEl.style.transform = `scaleX(${bk.toFixed(4)})`;
    const tk = easeOutCubic(seg(t, 35.32, 35.62));
    txtNo.style.opacity = tk.toFixed(3); txtRed.style.opacity = tk.toFixed(3);
    txtR1.style.opacity = tk.toFixed(3); txtR2.style.opacity = tk.toFixed(3);
    txtR1.style.transform = `translateX(${((1 - tk) * 24).toFixed(1)}px)`; txtR2.style.transform = `translateX(${((1 - tk) * 24).toFixed(1)}px)`;
    app.post.set({ grain: 0.05, vignette: 0.32, exposure: 0.92 + 0.05 * u, sat: 0.72, contrast: 1.03, tint: [0.96, 1.0, 0.995], flashAmt: 0.35 * (1 - seg(t, 35.28, 35.44)), flash: [0.9, 0.98, 0.98], fade: 1 });
    app.post.setBloom(0.22 + 0.06 * u, 0.7, 0.9);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 12 tiles [37.56, 40.00) — 俯拍：九枚邮票阵 + 邮路终端 30 槽位环（9 亮 21 暗）
// ════════════════════════════════════════════════════════════════════════════
export function shotTiles(app) {
  const s = makeGL(app, 'tiles', 37.56, 40.00, 38);
  let bgQuad, sunQuad, floorG, tiles = [], sealGlows = [];
  let ringBox, ringNum, ringTicks = [], lastLit = -1;
  const SEAL0 = 37.82, SEAL_GAP = 0.155, FLY = 0.38;   // 逐枚镶嵌：37.82s 起每 0.155s 一枚落入槽位（飞行 0.38s），39.06s 全部就位
  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.03, 0.07, 0.085], [0.05, 0.10, 0.12], [0.03, 0.06, 0.075], { vig: 0.0 });
    sc.add(bgQuad);
    sunQuad = screenQuad(/* glsl */`
      uniform float uT; varying vec2 vUv;
      void main(){
        vec2 p = vUv; float d = length((p - vec2(0.86, 0.88)) * vec2(1.2, 1.0));
        float g = exp(-d * d * 7.0);
        vec3 c = mix(vec3(0.10, 0.30, 0.34), vec3(0.80, 0.95, 0.98), g);
        gl_FragColor = vec4(c * (0.16 + 0.62 * g), 1.0);
      }`, {}, { blending: THREE.AdditiveBlending, order: 2 });
    sc.add(sunQuad);

    floorG = new THREE.Group(); sc.add(floorG); s.floorG = floorG;
    const baseMat = new THREE.MeshBasicMaterial({ color: 0x081417 });
    // 九枚邮票（3×3 均匀分布），星幻 StarRev（第 2 枚）已预打薄码
    const W = 14.2, D = 9.42, GAP = 1.0;    // 邮票比例 475:315 ≈ 1.508
    // 落位光柱贴图（底部亮、向上渐隐）
    const beamCv = document.createElement('canvas'); beamCv.width = 8; beamCv.height = 128;
    { const bx = beamCv.getContext('2d'); const g = bx.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(190,250,246,0.95)'); g.addColorStop(0.25, 'rgba(150,236,236,0.55)'); g.addColorStop(1, 'rgba(120,220,224,0)'); bx.fillStyle = g; bx.fillRect(0, 0, 8, 128); }
    const beamTex = new THREE.CanvasTexture(beamCv);
    const FR = mulberry32(3801);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      // 排列按《腾讯文档·邮路终端解谜》1→9 顺序：第 1 枚在远端（画面上方），逐行左→右、由上到下
      const x = (c - 1) * (W + GAP), z = (r - 1) * (D + GAP) - 7.4;
      // 槽位：下沉的暗槽 + 四周细光框
      const base = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, D), baseMat); base.position.set(x, -0.2, z); floorG.add(base);
      const fw = W / 2 + 0.16, fd = D / 2 + 0.16, fy = 0.05;
      const fp = new Float32Array([-fw, fy, -fd, fw, fy, -fd, fw, fy, -fd, fw, fy, fd, fw, fy, fd, -fw, fy, fd, -fw, fy, fd, -fw, fy, -fd]);
      const frame = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fp, 3)), new THREE.LineBasicMaterial({ color: 0x9ff2f4, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
      frame.position.set(x, 0, z); floorG.add(frame);
      // 邮票本体：挂在组上，逐枚从上方旋转落入槽位
      const grp = new THREE.Group(); grp.position.set(x, 0.012, z); floorG.add(grp);
      const img = app.images['arg/stamps/stamp_' + (i + 1) + '.jpg'];
      const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
      const st = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tex }));
      st.rotation.x = -Math.PI / 2; grp.add(st);
      // 落位光柱（两片交叉，斜俯视角下都可见）
      const bm0 = new THREE.MeshBasicMaterial({ map: beamTex, color: 0xaef4f2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beamA = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.82, 9.0), bm0); beamA.position.set(x, 4.5, z); floorG.add(beamA);
      const beamB = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.82, 9.0), bm0.clone()); beamB.rotation.y = Math.PI / 2; beamB.position.set(x, 4.5, z); floorG.add(beamB);
      tiles.push({ grp, st, frame, beamA, beamB, x, z, ox: (FR() - 0.5) * 3.6, oz: (FR() - 0.5) * 2.6, tx: (FR() - 0.5) * 1.15, tz: (FR() - 0.5) * 1.15, ty: (FR() > 0.5 ? 1 : -1) * (1.3 + FR() * 1.8), ph: FR() * 6.28 });
      // 盖戳点亮用的青白光斑（点亮瞬间闪一下，随后留一点余辉）
      const sg = namedGlow('teal', 0xbef8f2, 0, 1, true);
      sg.position.set(x, 0.6, z); floorG.add(sg); sealGlows.push(sg);
    }
    // 砖缝发光线
    const gp = [];
    const zT = -(D + GAP) - 7.4, zB = (D + GAP) - 7.4;                 // 网格 z 范围（r=0 顶 / r=2 底）
    for (const gx of [-((W + GAP) + W / 2), -(W / 2 + GAP / 2), W / 2 + GAP / 2, (W + GAP) + W / 2])
      gp.push(gx, 0.01, zT - D / 2 - GAP / 2, gx, 0.01, zB + D / 2 + GAP / 2);
    for (const gz of [zB + D / 2 + GAP / 2, -7.4 - (D + GAP) / 2, -7.4 + (D + GAP) / 2, zT - D / 2 - GAP / 2])
      gp.push(-30, 0.01, gz, 30, 0.01, gz);
    const gl = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)), new THREE.LineBasicMaterial({ color: 0x9fe0e4, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending }));
    floorG.add(gl);

    // ── DOM：左下角「邮路终端 30 槽位环」（9 亮 / 21 暗）+ 公开计数器 ────────
    const r = s.domRoot;
    ringBox = document.createElement('div');
    Object.assign(ringBox.style, { position: 'absolute', left: '74px', top: '690px', width: '420px', height: '256px', opacity: '0' });
    let tk = '';
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 - Math.PI / 2;
      tk += `<line x1="${(102 + Math.cos(a) * 70).toFixed(1)}" y1="${(102 + Math.sin(a) * 70).toFixed(1)}" x2="${(102 + Math.cos(a) * 88).toFixed(1)}" y2="${(102 + Math.sin(a) * 88).toFixed(1)}" stroke="rgba(150,215,214,.24)" stroke-width="5"/>`;
    }
    ringBox.innerHTML = `
      <svg width="204" height="204" viewBox="0 0 204 204" style="position:absolute;left:0;top:0;overflow:visible">
        <defs><filter id="tileGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
        <circle cx="102" cy="102" r="98" fill="none" stroke="rgba(170,230,228,.16)" stroke-width="1.2"/>
        <g id="tileTicks">${tk}</g>
      </svg>
      <div id="tileNum" style="position:absolute;left:0;top:68px;width:204px;text-align:center;font-family:var(--f-din);font-weight:800;font-size:60px;line-height:1;letter-spacing:1px;color:#e2faf6;transform-origin:102px 98px">00</div>
      <div class="slot" data-slot="tilesTotal" style="position:absolute;left:0;top:130px;width:204px;text-align:center;font-family:var(--f-mono);font-size:15px;letter-spacing:2px;color:rgba(196,238,235,.8)">${TXT.tilesTotal}</div>
      <div class="slot" data-slot="tilesTag" style="position:absolute;left:0;top:210px;width:460px;font-family:var(--f-mono);font-size:12px;letter-spacing:1.5px;color:rgba(216,244,242,.92);white-space:nowrap">${TXT.tilesTag}</div>
      <div class="slot" data-slot="tilesSub" style="position:absolute;left:0;top:230px;width:460px;font-family:var(--f-mono);font-size:11px;letter-spacing:1.1px;color:rgba(162,222,222,.76);white-space:nowrap">${TXT.tilesSub}</div>`;
    r.appendChild(ringBox);
    ringNum = ringBox.querySelector('#tileNum');
    ringTicks = [...ringBox.querySelectorAll('#tileTicks line')];
  };
  s.update = (t, app) => {
    const lt = t - 37.56; const u = lt / 2.44;
    bgQuad.userData.u.uTime.value = t;
    const cam = s.camera;
    // 斜向俯拍 + 缓慢横移（3×3 邮票阵，取景需覆盖全网格）
    cam.position.set(lerp(-5.0, 1.0, u), 40.5, 30.0);
    cam.lookAt(lerp(-4.0, 2.0, u), 0, -2.2);
    cam.rotation.z = -0.18;
    cam.fov = 40; cam.updateProjectionMatrix();
    // 39.3s 的双重曝光闪跳
    const ghost = env(t, 39.28, 39.34, 39.42, 39.56);
    s.floorG.rotation.y = 0.0;
    // 逐枚镶嵌：每枚邮票从上方旋转落入槽位，落点光框与光斑闪亮，随后留一点余辉
    for (let i = 0; i < 9; i++) {
      const tl = tiles[i]; const hit = SEAL0 + i * SEAL_GAP; const age = t - hit;
      const p = clamp((t - (hit - FLY)) / FLY, 0, 1);
      const e = Math.pow(p, 1.75);                            // 越落越快
      const post = Math.max(0, age);
      const settle = age >= 0 ? 0.05 * Math.exp(-post * 16) * Math.sin(post * 46) : 0;
      tl.grp.visible = p > 0;
      tl.grp.position.set(tl.x + tl.ox * (1 - e), 0.012 + (1 - e) * 9.5 + settle, tl.z + tl.oz * (1 - e));
      tl.grp.rotation.set(tl.tx * (1 - e), tl.ty * (1 - e), tl.tz * (1 - e));
      tl.grp.scale.setScalar(lerp(0.58, 1, e) * (1 - settle * 0.7));
      // 槽位光框：待镶嵌时缓慢呼吸，下落时增强，落位瞬间最亮
      const fo = p <= 0 ? 0.2 + 0.1 * Math.sin(t * 5 + tl.ph) : p < 1 ? 0.32 + 0.5 * Math.sin(p * Math.PI) : 0.34 + 0.62 * Math.exp(-post * 8);
      tl.frame.material.opacity = fo;
      // 落位光柱
      const bo = p > 0 && p < 1 ? Math.sin(p * Math.PI) * 0.5 : age >= 0 ? 0.18 * Math.exp(-age * 7) : 0;
      tl.beamA.material.opacity = bo; tl.beamB.material.opacity = bo;
      const gl = sealGlows[i];
      gl.material.opacity = age >= 0 ? (0.07 + 0.86 * Math.exp(-age * 10)) : 0;
      gl.scale.setScalar(15 + 9 * (age >= 0 ? Math.exp(-age * 10) : 0));
    }
    // 槽位环：前 n 格点亮（30 格对应 30 槽位），计数器 00→09
    const nLit = clamp(Math.floor((t - SEAL0) / SEAL_GAP) + 1, 0, 9);
    if (nLit !== lastLit) {
      lastLit = nLit;
      for (let i = 0; i < ringTicks.length; i++) {
        const on = i < nLit;
        ringTicks[i].setAttribute('stroke', on ? '#c2faf4' : 'rgba(150,215,214,.24)');
        ringTicks[i].setAttribute('stroke-width', on ? '6.5' : '5');
        ringTicks[i].setAttribute('filter', on ? 'url(#tileGlow)' : '');
      }
      ringNum.textContent = String(nLit).padStart(2, '0');
    }
    const blk = seg(t, 37.62, 37.96);
    ringBox.style.opacity = (blk * (1 - seg(t, 39.86, 39.98))).toFixed(3);
    ringBox.style.transform = `translateY(${((1 - easeOutCubic(blk)) * 14).toFixed(1)}px)`;
    const pop = nLit > 0 ? Math.exp(-(t - (SEAL0 + (nLit - 1) * SEAL_GAP)) * 9) : 0;
    ringNum.style.transform = `scale(${(1 + 0.14 * pop).toFixed(3)})`;
    ringNum.style.color = `rgb(${Math.round(lerp(214, 255, pop))},${Math.round(lerp(246, 255, pop))},${Math.round(lerp(242, 252, pop))})`;
    app.post.set({
      grain: 0.085, vignette: 0.42, exposure: 0.96 + 0.12 * ghost, contrast: 1.04, sat: 0.98, tint: [0.94, 1.0, 1.02],
      ca: 0.0016 + 0.004 * ghost, scan: 0.012, flashAmt: 0.55 * (1 - seg(t, 37.56, 37.74)) + 0.14 * ghost, flash: [0.9, 0.98, 1.0], fade: 1,
    });
    app.post.setBloom(0.3, 0.7, 0.72);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 13 slabs [40.00, 43.36) — 明亮空间里漂浮的环形纹样板 + 米白巨片
// ════════════════════════════════════════════════════════════════════════════
export function shotSlabs(app) {
  const s = makeGL(app, 'slabs', 40.00, 43.36, 46);
  let bgQuad, panels = [], shards = [], glows = [];
  const HEL = { R: 6.8, H: 26, rise: 1.75, n: 8, step: 0.72, zC: -6 };
  s.build = () => {
    const sc = s.scene;
    // 星空背景（仙后座星图）：缓慢推近 + 上移，替代原先的马赛克方块底
    const starImg = app.images && app.images['arg/starfield.jpg'];
    const starTex = new THREE.Texture(starImg || undefined);
    starTex.colorSpace = THREE.SRGBColorSpace;
    starTex.minFilter = THREE.LinearFilter; starTex.generateMipmaps = false;
    starTex.needsUpdate = true;
    bgQuad = screenQuad(/* glsl */`
      uniform sampler2D uTex; uniform float uT, uDark, uZoom, uPan; varying vec2 vUv;
      void main(){
        vec2 c = vUv - 0.5;
        c.x *= 16.0 / 9.0;
        // 缓慢漂移（模拟镜头仰拍时星空下沉）与推近
        c += vec2(-0.006 * uPan, 0.035 * uPan);
        c /= uZoom;
        c.x /= 16.0 / 9.0;
        vec2 uv = c + 0.5;
        vec3 col = texture2D(uTex, uv).rgb;
        // 压暗顶部与边角，整体略带青蓝
        float vig = 1.0 - 0.42 * smoothstep(0.45, 1.05, length((vUv - 0.5) * vec2(1.22, 1.0)));
        col *= vig;
        col = mix(col, col * vec3(0.84, 0.99, 1.06), 0.55);
        col *= 1.0 - 0.35 * uDark * smoothstep(0.0, 1.0, vUv.y * 0.6 + 0.25);
        // 淡淡的星尘闪烁
        col *= 0.97 + 0.03 * sin(vUv.y * 40.0 + uT * 1.7);
        gl_FragColor = vec4(col, 1.0);
      }`, { uTex: { value: starTex }, uT: { value: 0 }, uDark: { value: 0 }, uZoom: { value: 1.16 }, uPan: { value: 0 } }, { order: -5 });
    // screenQuad 默认 transparent=true 会进透明队列、在不透明浮板之后绘制并整屏盖住场景 → 背景设为不透明
    bgQuad.material.transparent = false; bgQuad.material.needsUpdate = true;
    sc.add(bgQuad);

    // 双螺旋上升板阵（原片 40–43.4s：板沿两条链带绕轴上升）：
    // 全部为头像板，3 张 ARG 头像沿两条链带循环分布（银鱼/档案员/favicon）
    const mkTex = (name) => {
      const img = app.images && app.images[name];
      const t = new THREE.Texture(img || undefined);
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
      return t;
    };
    const texCache = [mkTex('arg/avatar_silverfish.jpg'), mkTex('arg/avatar_archivist.jpg'), mkTex('arg/favicon.png')];
    const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
    for (let strand = 0; strand < 2; strand++) {
      for (let i = 0; i < HEL.n; i++) {
        const av = (strand * HEL.n + i) % 3;
        const g = new THREE.Group();
        const sz = 3.0 + rnd(strand * 9 + i) * 0.8;
        const face = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, 0.16), new THREE.MeshBasicMaterial({ color: 0x14262a }));
        const top = new THREE.Mesh(new THREE.PlaneGeometry(sz - 0.34, sz - 0.34), new THREE.MeshBasicMaterial({ map: texCache[av] }));
        top.position.z = 0.086;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(sz + 0.14, sz + 0.14, 0.1), new THREE.MeshBasicMaterial({ color: 0xf1ead2 }));
        rim.position.z = -0.02;
        const top2 = top.clone(); top2.rotation.y = Math.PI; top2.position.z = -0.086;
        g.add(rim, face, top, top2);
        g.rotation.set(rnd(strand + i) * 0.16 - 0.08, 0, rnd(i * 3 + strand) * 0.24 - 0.12);
        sc.add(g);
        panels.push({ g, mats: [], th0: strand * Math.PI + i * HEL.step, y0: ((i + strand * 0.5) / HEL.n - 0.5) * HEL.H, ph: i * 1.7 + strand * 3.1, fade: false });
      }
    }
    // 米白巨片（抽象碎片）
    const cm = new THREE.MeshBasicMaterial({ color: 0xf2ead2 });
    const mkShard = (w, h, d, p, r) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cm); m.position.set(...p); m.rotation.set(...r); sc.add(m); shards.push({ m, p, r }); };
    mkShard(7.5, 2.2, 0.3, [3.6, 8.4, -10], [0.5, -0.3, -0.5]);
    mkShard(5.2, 1.8, 0.28, [-4.2, 7.0, -12], [0.4, 0.4, 0.55]);
    mkShard(4.4, 1.5, 0.26, [8.2, 2.0, -7], [0.2, -0.5, 0.7]);
    mkShard(3.0, 1.2, 0.24, [0.4, 1.6, 1.5], [0.5, 0.2, -0.3]);
    mkShard(5.6, 1.9, 0.28, [-8.0, 4.0, -9], [0.3, 0.5, -0.25]);
    // 光斑
    for (const [x, y, z, sz, op] of [[6, 8, -8, 16, 0.5], [-6, -4, -8, 18, 0.3], [2, 2, -12, 26, 0.28]]) { const gl = namedGlow('teal', 0xd6f2f2, op, sz); gl.position.set(x, y, z); sc.add(gl); glows.push(gl); }
  };
  s.update = (t, app) => {
    const lt = t - 40.00; const u = clamp(lt / 3.36);
    bgQuad.material.uniforms.uT.value = t;
    bgQuad.material.uniforms.uDark.value = smooth(seg(t, 40.9, 42.4));
    bgQuad.material.uniforms.uZoom.value = lerp(1.17, 1.05, u);
    bgQuad.material.uniforms.uPan.value = lt;
    const cam = s.camera;
    // 相机：先平视偏上，再逐渐仰拍并拉远
    const tilt = smooth(seg(t, 40.25, 41.6));      // 0 平视 → 1 仰视
    const back = smooth(seg(t, 40.9, 43.0));
    cam.position.set(lerp(0.6, 0.2, u), lerp(2.4, -1.2, tilt) - 0.6 * back, lerp(11.0, 13.8, back));
    cam.lookAt(lerp(0.5, 0.4, u), lerp(2.2, 6.6, tilt), -12);
    cam.rotation.z = lerp(-0.10, 0.26, tilt) + 0.04 * Math.sin(lt * 0.9);
    for (const p of panels) {
      // 沿螺旋链带上升：绕轴 + 升高，首尾 3 单位内淡出防跳变
      const y = (((p.y0 + lt * HEL.rise) % HEL.H) + HEL.H) % HEL.H - HEL.H / 2 + 6;
      const th = p.th0 + lt * 0.10;
      p.g.position.set(Math.cos(th) * HEL.R, y, Math.sin(th) * HEL.R + HEL.zC);
      p.g.rotation.y = -th + Math.PI / 2 + Math.sin(lt * 0.5 + p.ph) * 0.15;
      p.g.rotation.z = Math.sin(lt * 0.6 + p.ph) * 0.10;
      if (p.fade) {
        const edge = clamp(Math.min(y - (-HEL.H / 2 + 6), (HEL.H / 2 + 6) - y) / 3);
        for (const [m, o] of p.mats) m.opacity = o * edge;
      }
    }
    for (const sh of shards) { sh.m.position.y = sh.p[1] + Math.sin(lt * 0.6 + sh.p[0]) * 0.2; sh.m.rotation.z = sh.r[2] + Math.sin(lt * 0.5 + sh.p[0]) * 0.06; }
    glows.forEach((g, i) => { g.material.opacity = [0.5, 0.3, 0.28][i] * (0.8 + 0.2 * Math.sin(t * 2 + i)); });
    app.post.set({ grain: 0.055, vignette: 0.30, exposure: 1.02, contrast: 1.04, sat: 1.02, tint: [0.98, 1.0, 1.0], fade: 1, flashAmt: 0.6 * (1 - seg(t, 40.0, 40.14)), flash: [0.97, 1, 0.99] });
    app.post.setBloom(0.28, 0.72, 0.8);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 14 shards [43.36, 44.36) — 暗蓝底 · 发光蓝图碎片 · 虚线刻度条 · 米白巨片
// ════════════════════════════════════════════════════════════════════════════
export function shotShards(app) {
  const s = makeDOM(app, 'shards', 43.36, 44.36);
  let svg, ticker, lock, shardA, shardB, shardC, line1, line2, glowPolys = [], dust, motes = [];
  let mcA, mcB, mcC, mcNum, mcMarkWrap, mcMark, mcPulse, mcWest, hotbar, hotItem;
  s.build = () => {
    const r = s.domRoot;
    r.style.background = 'radial-gradient(ellipse at 45% 55%, #0b1a28 0%, #071220 55%, #040b14 100%)';
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1920 1080'); svg.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    // 线稿图书馆：参考 ARG MC 模组录像（BV1quar6FEBw）的 MC 图书馆——
    // 一点透视长廊：石砖方格地面、两侧书架墙夹暖光窗洞、深色立柱分隔、尽头亮门洞
    const VPX = 960, VPY = 460;
    const BL = [60, 1080], BR = [1860, 1080], TL = [330, 140], TR = [1590, 140];   // 近端地面左右 / 近端顶棚左右
    const P = (A, u) => [A[0] + (VPX - A[0]) * u, A[1] + (VPY - A[1]) * u];
    const seg2 = (a, b) => `<path d="M ${a[0].toFixed(1)} ${a[1].toFixed(1)} L ${b[0].toFixed(1)} ${b[1].toFixed(1)}"/>`;
    let lib = '', libGlow = '';   // libGlow：暖光窗洞（填充）
    const BANDS = [[0.045, 0.17], [0.27, 0.395], [0.475, 0.585], [0.655, 0.75], [0.805, 0.875]];
    const WALLS = [[BL, TL], [BR, TR]];
    for (const [B, T] of WALLS) {
      // 墙面上下沿线 + 立柱分缝
      lib += seg2(B, [VPX, VPY]) + seg2(T, [VPX, VPY]);
      for (const [a, b] of BANDS) {
        for (const u of [a, b]) lib += seg2(P(B, u), P(T, u));
        // 暖光窗洞：整段填充 + 中横棂
        const q = [P(B, a), P(B, b), P(T, b), P(T, a)];
        libGlow += `<polygon points="${q.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="rgba(255,196,96,.30)" stroke="none"/>`;
        const m0 = [P(B, a)[0] + (P(T, a)[0] - P(B, a)[0]) * 0.5, P(B, a)[1] + (P(T, a)[1] - P(B, a)[1]) * 0.5];
        const m1 = [P(B, b)[0] + (P(T, b)[0] - P(B, b)[0]) * 0.5, P(B, b)[1] + (P(T, b)[1] - P(B, b)[1]) * 0.5];
        lib += seg2(m0, m1);
        // 书架层板（窗洞之间的暗段）
      }
      for (let i = 0; i < BANDS.length - 1; i++) {
        const a = BANDS[i][1], b = BANDS[i + 1][0];
        for (const h of [0.3, 0.62]) {
          const s0 = [P(B, a)[0] + (P(T, a)[0] - P(B, a)[0]) * h, P(B, a)[1] + (P(T, a)[1] - P(B, a)[1]) * h];
          const s1 = [P(B, b)[0] + (P(T, b)[0] - P(B, b)[0]) * h, P(B, b)[1] + (P(T, b)[1] - P(B, b)[1]) * h];
          lib += seg2(s0, s1);
        }
      }
    }
    // 地面：石砖方格——纵向收拢线 + 横向缝线
    for (let i = 0; i <= 11; i++) lib += seg2([140 + i * 160, 1080], [VPX, VPY]);
    for (const u of [0.07, 0.14, 0.23, 0.34, 0.47, 0.62, 0.79]) lib += seg2(P(BL, u), P(BR, u));
    // 顶棚：收拢梁 + 横梁
    for (const x of [430, 690, 960, 1230, 1490]) lib += seg2([x, 140], [VPX, VPY]);
    for (const u of [0.2, 0.42, 0.66]) lib += seg2(P(TL, u), P(TR, u));
    // 尽头端墙 + 亮门洞
    const ue = 0.94;
    lib += seg2(P(BL, ue), P(BR, ue)) + seg2(P(TL, ue), P(TR, ue)) + seg2(P(BL, ue), P(TL, ue)) + seg2(P(BR, ue), P(TR, ue));
    const dW = 34, dTop = 300;
    libGlow += `<rect x="${(VPX - dW).toFixed(1)}" y="${dTop}" width="${dW * 2}" height="${(P(BL, ue)[1] - dTop).toFixed(1)}" fill="rgba(255,206,110,.5)" stroke="none"/>`;
    lib += `<path d="M ${VPX} ${dTop} V ${(P(BL, ue)[1]).toFixed(1)}"/>`;
    // 吊灯（顶棚中线下垂）
    for (const [u, r] of [[0.22, 7], [0.45, 5], [0.68, 3.5]]) {
      const c = P([960, 140], u); const cy = c[1] + 14 + r * 2;
      lib += `<path d="M ${c[0].toFixed(1)} ${c[1].toFixed(1)} V ${(cy - r).toFixed(1)}"/><circle cx="${c[0].toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}"/>`;
    }
    svg.innerHTML = `
      <defs>
        <filter id="glowS" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <pattern id="gridS" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M 64 0 H 0 V 64" fill="none" stroke="rgba(120,170,200,.10)" stroke-width="1"/></pattern>
      </defs>
      <rect width="1920" height="1080" fill="url(#gridS)"/>
      <g filter="url(#glowS)">${libGlow}</g>
      <g fill="none" stroke="rgba(226,244,246,.92)" stroke-width="2.2" filter="url(#glowS)" stroke-linejoin="round" stroke-linecap="round">
        ${lib}
        <!-- 细长斜线 -->
        <path d="M 60 760 L 520 600 M 1380 560 L 1900 380 M 1420 640 L 1900 500" stroke-width="1.2" opacity=".45"/>
        <path d="M 640 880 L 1000 760 M 1060 820 L 1300 740" stroke-width="1" opacity=".3"/>
      </g>`;
    r.appendChild(svg);
    // 收集暖光窗洞多边形，供 update 里做逐窗呼吸
    glowPolys = [...svg.querySelectorAll('polygon')];
    // 漂浮尘粒（暖色小点，走廊光带里缓速上浮）
    dust = document.createElement('div');
    Object.assign(dust.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', pointerEvents: 'none' });
    for (let i = 0; i < 16; i++) {
      const m = document.createElement('div');
      const sz = 2 + (i % 3);
      Object.assign(m.style, { position: 'absolute', left: `${140 + ((i * 137) % 1680)}px`, top: `${260 + ((i * 211) % 740)}px`, width: `${sz}px`, height: `${sz}px`, borderRadius: '50%', background: 'rgba(255,214,150,.9)', opacity: '0.5' });
      dust.appendChild(m); motes.push(m);
    }
    r.appendChild(dust);
    // 米白巨片（左下大碎片 + 右缘条）
    const mkShard = (pts, extra = '') => { const el = document.createElement('div'); el.style.cssText = `position:absolute;left:0;top:0;width:1920px;height:1080px;pointer-events:none;${extra}`; el.innerHTML = `<svg viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;width:1920px;height:1080px"><polygon points="${pts}" fill="#eee7d0"/></svg>`; r.appendChild(el); return el; };
    shardA = mkShard('0,1080 0,820 150,760 240,850 300,900 420,1080');
    shardB = mkShard('150,760 240,850 160,880 70,790');
    shardC = mkShard('1870,470 1920,440 1920,1080 1850,1080');
    shardB.style.opacity = '0.55';
    // 虚线刻度条（全宽，y=636）
    ticker = document.createElement('div');
    Object.assign(ticker.style, { position: 'absolute', left: '0', top: '628px', width: '3840px', height: '20px', display: 'flex', alignItems: 'center', gap: '26px', whiteSpace: 'nowrap', fontFamily: 'var(--f-mono)', fontSize: '13px', letterSpacing: '2px', color: 'rgba(230,242,236,.78)' });
    let th = '<span style="display:inline-block;width:84px;height:2px;background:rgba(230,242,236,.75)"></span>';
    for (let i = 0; i < 26; i++) th += `<span class="slot" data-slot="ticker">${TXT.tickerWord}</span><span style="display:inline-block;width:56px;height:2px;background:rgba(230,242,236,.6)"></span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;border:1.5px solid rgba(230,242,236,.75)"></span><span style="display:inline-block;width:56px;height:2px;background:rgba(230,242,236,.6)"></span>`;
    ticker.innerHTML = th; r.appendChild(ticker);
    // 小组合标占位（中右）
    lock = document.createElement('div');
    Object.assign(lock.style, { position: 'absolute', left: '0', top: '456px', width: '1760px', textAlign: 'right', color: '#f2f7f4', fontFamily: 'var(--f-din)', fontWeight: '800', lineHeight: '1', whiteSpace: 'pre' });
    lock.innerHTML = `<span class="slot" data-slot="shardLock1" style="font-size:30px;letter-spacing:2px">${TXT.shardLock1}</span><br><span class="slot" data-slot="shardLock2" style="font-size:30px;letter-spacing:2px">${TXT.shardLock2}</span><br><span class="slot" data-slot="shardLock3" style="font-size:19px;letter-spacing:2.5px;color:rgba(236,244,240,.86)">${TXT.shardLock3}</span>`;
    r.appendChild(lock);

    // ── MC 探针 HUD（《BLIND CONTINUITY／盲续态》游戏内提示语）────────────
    // 顶部三行：PROBE ADDED → HERE IS MARKED. MOVE WEST. → WEST OFFSET n / 64
    const hud = document.createElement('div');
    Object.assign(hud.style, { position: 'absolute', left: '0', top: '82px', width: '1920px', textAlign: 'center', pointerEvents: 'none' });
    hud.innerHTML = `
      <div style="position:absolute;left:420px;top:-26px;width:1080px;height:268px;background:radial-gradient(ellipse at 50% 40%, rgba(3,11,20,.80) 0%, rgba(3,11,20,.52) 46%, rgba(3,11,20,0) 72%)"></div>
      <div id="mcA" style="position:relative;opacity:0">
        <div class="slot" data-slot="mcProbeA" style="font-family:var(--f-mono);font-size:17px;letter-spacing:3px;color:rgba(170,244,238,.94);text-shadow:0 0 14px rgba(120,230,224,.4)">${TXT.mcProbeA}</div>
        <div class="slot" data-slot="mcProbeACn" style="margin-top:7px;font-family:var(--f-ui);font-size:13px;letter-spacing:2.5px;color:rgba(186,236,234,.84)">${TXT.mcProbeACn}</div>
      </div>
      <div id="mcB" style="position:relative;opacity:0;margin-top:-2px">
        <div class="slot" data-slot="mcProbeB" style="font-family:var(--f-din);font-weight:800;font-size:36px;line-height:1.06;letter-spacing:3px;color:#f3fcfa;text-shadow:0 0 20px rgba(150,240,236,.45)">${TXT.mcProbeB}</div>
        <div class="slot" data-slot="mcProbeBCn" style="margin-top:5px;font-family:var(--f-ui);font-size:14px;letter-spacing:2.5px;color:rgba(204,242,238,.9)">${TXT.mcProbeBCn}</div>
      </div>
      <div id="mcC" style="position:relative;opacity:0;margin-top:9px;display:flex;justify-content:center;align-items:baseline;gap:11px">
        <span class="slot" data-slot="mcProbeC" style="font-family:var(--f-mono);font-size:14px;letter-spacing:2.5px;color:rgba(180,240,238,.9)">${TXT.mcProbeC}</span>
        <span id="mcNum" style="display:inline-block;font-family:var(--f-din);font-weight:800;font-size:34px;line-height:1;letter-spacing:1px;color:#c4faf4;transform-origin:50% 70%">00</span>
        <span class="slot" data-slot="mcProbeTotal" style="font-family:var(--f-mono);font-size:16px;color:rgba(180,240,238,.84)">${TXT.mcProbeTotal}</span>
        <span class="slot" data-slot="mcProbeCCn" style="margin-left:7px;font-family:var(--f-ui);font-size:12px;letter-spacing:2px;color:rgba(176,232,230,.74)">${TXT.mcProbeCCn}</span>
      </div>`;
    r.appendChild(hud);
    mcA = hud.querySelector('#mcA'); mcB = hud.querySelector('#mcB'); mcC = hud.querySelector('#mcC'); mcNum = hud.querySelector('#mcNum');

    // 探针标记（菱形 + 脉冲环）+ 向西虚线箭头：与 svg 同样围绕灭点缩放
    mcMarkWrap = document.createElement('div');
    Object.assign(mcMarkWrap.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', transformOrigin: '960px 460px', pointerEvents: 'none' });
    mcMarkWrap.innerHTML = `
      <svg viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:visible">
        <g id="mcMark" transform="translate(960 348)">
          <circle id="mcPulse" r="19" fill="none" stroke="rgba(176,248,242,.9)" stroke-width="2" opacity="0"/>
          <rect x="-8" y="-8" width="16" height="16" transform="rotate(45)" fill="rgba(8,24,34,.55)" stroke="#b4f9f2" stroke-width="2.6"/>
          <path d="M 0 -22 V -12 M 0 12 V 22 M -22 0 H -12 M 12 0 H 22" stroke="rgba(180,249,242,.85)" stroke-width="2"/>
        </g>
        <g id="mcWest" opacity="0">
          <path d="M 928 348 H 676" stroke="rgba(176,248,242,.85)" stroke-width="2.2" stroke-dasharray="12 9"/>
          <path d="M 694 334 L 672 348 L 694 362" fill="none" stroke="rgba(176,248,242,.92)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
          <path d="M 676 340 V 356" stroke="rgba(176,248,242,.55)" stroke-width="1.6"/>
        </g>
      </svg>`;
    r.appendChild(mcMarkWrap);
    mcMark = mcMarkWrap.querySelector('#mcMark'); mcPulse = mcMarkWrap.querySelector('#mcPulse'); mcWest = mcMarkWrap.querySelector('#mcWest');

    // 快捷栏（9 格，第 1 格选中：探针）
    hotbar = document.createElement('div');
    Object.assign(hotbar.style, { position: 'absolute', left: '720px', top: '892px', width: '480px', height: '48px', display: 'flex', gap: '6px', opacity: '0' });
    for (let i = 0; i < 9; i++) {
      const c = document.createElement('div');
      const on = i === 0;
      Object.assign(c.style, { width: '48px', height: '48px', flex: '0 0 48px', background: on ? 'rgba(14,38,48,.82)' : 'rgba(6,18,26,.72)', border: on ? '1.5px solid rgba(180,249,242,.95)' : '1.5px solid rgba(140,215,215,.36)', boxShadow: on ? '0 0 16px rgba(140,238,232,.45), inset 0 0 12px rgba(140,238,232,.18)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' });
      if (on) c.innerHTML = `<svg width="30" height="30" viewBox="0 0 30 30"><rect x="9" y="9" width="12" height="12" transform="rotate(45 15 15)" fill="none" stroke="#b8faf3" stroke-width="2.2"/><path d="M 15 4 V 9 M 15 21 V 26 M 4 15 H 9 M 21 15 H 26" stroke="#b8faf3" stroke-width="1.8"/></svg>`;
      hotbar.appendChild(c);
    }
    r.appendChild(hotbar);
    hotItem = document.createElement('div');
    hotItem.className = 'slot';
    hotItem.dataset.slot = 'mcProbeItem';
    hotItem.textContent = TXT.mcProbeItem;
    Object.assign(hotItem.style, { position: 'absolute', left: '1214px', top: '908px', fontFamily: 'var(--f-mono)', fontSize: '13px', letterSpacing: '2px', color: 'rgba(206,244,240,.92)', textShadow: '0 1px 8px rgba(0,0,0,.9)', opacity: '0' });
    r.appendChild(hotItem);
  };
  s.update = (t) => {
    const lt = t - 43.36;
    ticker.style.transform = `translateX(${(-((lt * 260) % 1900 + 40)).toFixed(1)}px)`;
    const dk = easeOutCubic(seg(t, 43.36, 43.7));
    svg.style.opacity = (0.35 + 0.65 * dk).toFixed(3);
    // 镜头沿走廊缓慢推进（以灭点为锚放大），加轻微下沉晃动
    const z = 1 + 0.10 * seg(t, 43.36, 44.36);
    svg.style.transformOrigin = '960px 460px';
    svg.style.transform = `scale(${z.toFixed(4)}) translateY(${(Math.sin(t * 2.1) * 4).toFixed(1)}px)`;
    // 暖光窗洞逐窗呼吸 + 尽头门洞微闪
    for (let i = 0; i < glowPolys.length; i++) glowPolys[i].style.opacity = (0.72 + 0.28 * Math.sin(t * 5.2 - i * 0.85)).toFixed(3);
    // 尘粒上浮 + 明暗闪烁
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.style.transform = `translateY(${(-lt * (46 + (i % 3) * 18)).toFixed(1)}px)`;
      m.style.opacity = (0.25 + 0.55 * Math.abs(Math.sin(t * 6.5 + i * 1.7))).toFixed(3);
    }
    lock.style.opacity = seg(t, 43.42, 43.6).toFixed(3);
    lock.style.transform = `translateY(${((1 - seg(t, 43.42, 43.62)) * 8).toFixed(1)}px)`;
    shardA.style.transform = `translate(${(lt * -14).toFixed(1)}px, ${(lt * 10).toFixed(1)}px)`;
    shardB.style.transform = `translate(${(lt * -22).toFixed(1)}px, ${(lt * 16).toFixed(1)}px)`;
    shardC.style.transform = `translate(${(lt * -10).toFixed(1)}px, 0px)`;
    // ── MC 探针 HUD 时间线：43.36 探针入栏 → 43.62 标记在此 · 向西走 → 偏移读数 00→64
    const aK = smooth(seg(t, 43.38, 43.50)) * (1 - smooth(seg(t, 43.54, 43.64)));
    const bK = smooth(seg(t, 43.60, 43.72));
    const cK = smooth(seg(t, 43.68, 43.82));
    mcA.style.opacity = aK.toFixed(3);
    mcB.style.opacity = bK.toFixed(3);
    mcB.style.transform = `scale(${(0.95 + 0.05 * easeOutCubic(bK)).toFixed(4)})`;
    mcC.style.opacity = cK.toFixed(3);
    const off = Math.round(64 * smooth(seg(t, 43.72, 44.30)));
    mcNum.textContent = String(off).padStart(2, '0');
    mcNum.style.color = off >= 64 ? '#ffffff' : '#c4faf4';
    // 标记 + 西方虚线箭头（与 svg 同缩放/晃动，保持贴在门洞上）
    mcMarkWrap.style.opacity = smooth(seg(t, 43.60, 43.70)).toFixed(3);
    mcMarkWrap.style.transform = `scale(${z.toFixed(4)}) translateY(${(Math.sin(t * 2.1) * 4).toFixed(1)}px)`;
    const pAge = t - 43.62;
    if (pAge >= 0) {
      const ph = (pAge % 0.5) / 0.5;
      mcPulse.setAttribute('r', (19 + 26 * ph).toFixed(1));
      mcPulse.setAttribute('opacity', ((1 - ph) * 0.8).toFixed(3));
      mcMark.style.opacity = '1';
    } else { mcPulse.setAttribute('opacity', '0'); mcMark.style.opacity = '0'; }
    const wK = smooth(seg(t, 43.74, 43.90));
    mcWest.setAttribute('opacity', wK.toFixed(3));
    mcWest.querySelector('path').style.strokeDashoffset = (-lt * 80).toFixed(1);
    // 快捷栏
    const hK = smooth(seg(t, 43.44, 43.62));
    hotbar.style.opacity = hK.toFixed(3);
    hotbar.style.transform = `translateY(${((1 - hK) * 8).toFixed(1)}px)`;
    hotItem.style.opacity = (hK * 0.9).toFixed(3);
    s.domRoot.style.opacity = (seg(t, 43.36, 43.40)).toFixed(3);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 15 mega [44.36, 48.95) — 纸面蓝图：离散粒子汇聚成 3D 火箭 → 自旋展示 → 沿轴发射
// ----------------------------------------------------------------------------
// 原片此段为负片蓝图风的斜向巨构 + 左侧标题 + 沿轴滑移。此处以 GL 粒子火箭重做
// （保留纸底渐变、透视网格、左下暖辉、标题槽位与青色遮罩转场）：
//   · 约 8500 粒子：弹体圆柱 / 尖拱鼻锥 / 喷管裙 / 4 片后掠尾翼 / 開發部四色环带（红黄绿黑）
//     / 四色尾焰（按方位角分四股，取自 hk-division 标牌色条）
//   · 44.40→46.25 粒子自三维散点带旋涡错峰汇聚（逐粒延迟 + 切向涡旋）
//   · 46.1 起绕箭体轴自旋展示立体形（尾翼、环带转出）
//   · 47.62→48.9 沿箭体轴（右上对角线）加速发射离场；48.42 起青色遮罩切入蓝图段
// ════════════════════════════════════════════════════════════════════════════
export function shotMega(app) {
  const s = makeGL(app, 'mega', 44.36, 48.95, 40, 0.1, 400);
  let bgQuad, gridEl, glowEl, titleWrap, t1, t2, tColon, footA, footB, footC, tealOut, deco;
  let points, geo, mat;
  let M = 0, tRad, tAng, tY, scR, scA, scY, dly, tw, wf, ph, seedR, posArr;
  const RZ = -0.86, PX = 2.25, PY = 0.15, GS = 1.14;   // 箭体倾角 / 屏幕位置 / 整体缩放

  s.build = () => {
    const r = s.domRoot;
    const sc = s.scene;

    // ── 纸底（GL）：按原片采样的左青右亮对角渐变 + 左下暖光（encode=1 线性值）──
    {
      const bgMat = new THREE.ShaderMaterial({
        uniforms: {},
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: /* glsl */`
          varying vec2 vUv;
          void main(){
            float u = vUv.x, v = vUv.y;
            vec3 lB = vec3(0.110, 0.250, 0.295), lT = vec3(0.215, 0.385, 0.395);
            vec3 rB = vec3(0.800, 0.875, 0.670), rT = vec3(0.660, 0.800, 0.720);
            float k = smoothstep(0.05, 0.84, u + (0.5 - v) * 0.16);
            vec3 c = mix(mix(lB, lT, v), mix(rB, rT, v), k);
            vec2 g = (vUv - vec2(0.16, 0.14)) * vec2(1.777, 1.0);
            c += vec3(0.22, 0.15, 0.06) * exp(-dot(g, g) / 0.10);
            c *= 1.0 - 0.16 * smoothstep(0.45, 1.1, length((vUv - 0.5) * vec2(1.1, 1.0)));
            gl_FragColor = vec4(c, 1.0);
          }`,
        depthTest: false, depthWrite: false,
      });
      bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
      bgQuad.frustumCulled = false; bgQuad.renderOrder = -100;
    }
    sc.add(bgQuad);
    gridEl = document.createElement('canvas'); gridEl.width = 960; gridEl.height = 540;
    Object.assign(gridEl.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', opacity: '0.55' });
    {
      const x = gridEl.getContext('2d'); x.strokeStyle = 'rgba(214,238,236,.24)'; x.lineWidth = 1.6;
      for (let i = 0; i < 26; i++) { x.beginPath(); x.moveTo(i * 46 + 40, 0); x.lineTo(i * 26 - 120, 540); x.stroke(); }
      for (let i = 0; i < 16; i++) { const y = Math.pow(i / 15, 1.7) * 540; x.beginPath(); x.moveTo(0, y); x.lineTo(960, y * 0.9 + 10); x.stroke(); }
    }
    r.appendChild(gridEl);
    glowEl = document.createElement('div');
    glowEl.style.cssText = 'position:absolute;left:-120px;bottom:-160px;width:900px;height:560px;opacity:0.5;background:radial-gradient(ellipse at 40% 70%, rgba(255,172,84,.5) 0%, rgba(255,196,120,.24) 35%, rgba(255,220,180,0) 70%)';
    r.appendChild(glowEl);

    // ── 粒子靶位（火箭局部坐标：+Y 为箭体轴，鼻锥朝 +Y）──────────────────────
    const rng = mulberry32(0x5eed15);
    const PAL = [0x1f393b, 0x264749, 0x163234, 0x2c5355];
    const cols = new Map();
    const colOf = (hex) => { let c = cols.get(hex); if (!c) { c = new THREE.Color(hex); cols.set(hex, c); } return c; };
    const P = [];
    const add = (x, y, z, hex) => P.push({ x, y, z, hex });
    // 弹体圆柱（壳层微抖动 + 少量浅色内层）
    for (let i = 0; i < 3400; i++) {
      const a = rng() * TAU, y = -4.8 + rng() * 9.0, rr = (rng() < 0.12 ? 0.86 : 1.0) * (1.24 + (rng() - 0.5) * 0.09);
      add(Math.cos(a) * rr, y, Math.sin(a) * rr, rng() < 0.10 ? 0x86a8a4 : PAL[(rng() * 4) | 0]);
    }
    // 尖拱鼻锥
    for (let i = 0; i < 1500; i++) {
      const a = rng() * TAU, tt = Math.pow(rng(), 0.82), y = 4.2 + tt * 4.55;
      const rr = 1.24 * Math.pow(1 - tt, 0.74) + (rng() - 0.5) * 0.04;
      add(Math.cos(a) * rr, y, Math.sin(a) * rr, rng() < 0.14 ? 0x86a8a4 : 0x1f393b);
    }
    // 喷管裙（y -6.6 → -4.8 外扩，下缘红圈）
    for (let i = 0; i < 640; i++) {
      const a = rng() * TAU, tt = rng(), y = -6.6 + tt * 1.8;
      const rr = 1.24 + 0.56 * Math.pow(1 - tt, 1.4);
      add(Math.cos(a) * rr, y, Math.sin(a) * rr, tt < 0.14 ? 0xb7402e : 0x16302f);
    }
    // 4 片后掠尾翼（对角 X 布局，绕轴自旋时最立体）
    for (let f = 0; f < 4; f++) {
      const ang = Math.PI / 4 + f * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang);
      for (let i = 0; i < 400; i++) {
        const tt = rng(), y = -6.1 + tt * 3.2, reach = lerp(3.3, 1.36, tt);
        const rr = lerp(1.2, reach, Math.pow(rng(), 0.72)), lat = (rng() - 0.5) * 0.12;
        add(ca * rr - sa * lat, y, sa * rr + ca * lat, rng() < 0.15 ? 0xb7402e : (rng() < 0.5 ? 0x1f393b : 0x2a4c4e));
      }
    }
    // 開發部四色环带（红/黄/绿/黑，取自 hk-division 香港部标牌色条）—— 弹体上段一道连续四色带
    const STRIPE = [0xe0392c, 0xf0c22e, 0x1e9a4c, 0x14181b];
    for (let b = 0; b < 4; b++) for (let i = 0; i < 560; i++) {
      const a = rng() * TAU, rr = 1.295 + (rng() - 0.5) * 0.045;
      add(Math.cos(a) * rr, 3.44 - b * 0.31 + (rng() - 0.5) * 0.16, Math.sin(a) * rr, STRIPE[b]);
    }
    // 喷管下缘红环
    for (let i = 0; i < 240; i++) {
      const a = rng() * TAU, rr = 1.285 + (rng() - 0.5) * 0.035;
      add(Math.cos(a) * rr, -4.3 + (rng() - 0.5) * 0.13, Math.sin(a) * rr, 0xe0392c);
    }
    // 尾焰余迹（喷管后方锥形收束）：按方位角分成四股色带（開發部四色）
    for (let i = 0; i < 900; i++) {
      const a = rng() * TAU, d = Math.pow(rng(), 1.4), y = -6.9 - d * 4.8, rr = d * 1.10 * Math.sqrt(rng());
      const sec = Math.floor((((a / TAU) % 1 + 1) % 1) * 4) % 4;
      add(Math.cos(a) * rr, y, Math.sin(a) * rr, STRIPE[sec]);
    }

    M = P.length;
    tRad = new Float32Array(M); tAng = new Float32Array(M); tY = new Float32Array(M);
    scR = new Float32Array(M); scA = new Float32Array(M); scY = new Float32Array(M);
    dly = new Float32Array(M); tw = new Float32Array(M); wf = new Float32Array(M); ph = new Float32Array(M); seedR = new Float32Array(M);
    posArr = new Float32Array(M * 3);
    const colArr = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) {
      const p = P[i], c = colOf(p.hex);
      tRad[i] = Math.hypot(p.x, p.z); tAng[i] = Math.atan2(p.z, p.x); tY[i] = p.y;
      colArr[i * 3] = c.r; colArr[i * 3 + 1] = c.g; colArr[i * 3 + 2] = c.b;
      scR[i] = tRad[i] + 9 + rng() * 24; scA[i] = rng() * TAU; scY[i] = (rng() - 0.5) * 34;
      dly[i] = rng(); tw[i] = (rng() < 0.5 ? -1 : 1) * (1.1 + rng() * 2.7);
      wf[i] = 1.4 + rng() * 2.6; ph[i] = rng() * TAU; seedR[i] = rng();
      posArr[i * 3] = Math.cos(scA[i]) * scR[i]; posArr[i * 3 + 1] = scY[i]; posArr[i * 3 + 2] = Math.sin(scA[i]) * scR[i];
    }

    // 圆点贴图
    const dc = document.createElement('canvas'); dc.width = dc.height = 64;
    const dg = dc.getContext('2d'); const grd = dg.createRadialGradient(32, 32, 0, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.55, 'rgba(255,255,255,.96)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    dg.fillStyle = grd; dg.fillRect(0, 0, 64, 64);
    const dotTex = new THREE.CanvasTexture(dc);

    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    mat = new THREE.PointsMaterial({ size: 0.2, map: dotTex, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, sizeAttenuation: true, alphaTest: 0.02 });
    points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.position.set(PX, PY, 0); points.rotation.z = RZ; points.scale.setScalar(GS);
    sc.add(points);

    // ── DOM：标记 / 标题 / 遮罩 ─────────────────────────────────────────────
    deco = document.createElement('div');
    deco.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;font-family:var(--f-mono);font-size:14px;color:rgba(238,234,216,.62);letter-spacing:2px';
    deco.innerHTML = `<div style="position:absolute;left:133px;top:770px;display:flex;gap:22px"><span>✕</span><span>✕</span><span>✕</span><span>✕</span><span>✕</span></div>
      <div style="position:absolute;left:470px;top:620px;font-size:12px;opacity:.7">// 00 — 00</div>
      <div style="position:absolute;left:1700px;top:968px;font-size:12px;opacity:.75">${Array.from({ length: 22 }, (_, i) => i % 2 ? '▮' : '▯').join('')}</div>`;
    r.appendChild(deco);
    titleWrap = document.createElement('div'); titleWrap.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px'; r.appendChild(titleWrap);
    t1 = T(TXT.megaL1, 133, 432, { cls: 'din slot', size: 68, weight: 800, color: '#f3ecdc', ls: '1px', lh: '0.95' }); t1.dataset.slot = 'megaL1';
    t2 = T(TXT.megaL2, 133, 498, { cls: 'din slot', size: 68, weight: 800, color: '#fbf6e8', ls: '1px', lh: '0.95' }); t2.dataset.slot = 'megaL2';
    tColon = T(TXT.megaColon, 330, 500, { cls: 'din', size: 68, weight: 800, color: '#fbf6e8' });
    footA = T(TXT.megaFootA, 140, 606, { cls: 'mono slot', size: 17, weight: 500, color: 'rgba(240,236,220,.82)', ls: '0.06em' }); footA.dataset.slot = 'megaFootA';
    footB = T(TXT.megaFootB, 140, 630, { cls: 'mono slot', size: 17, weight: 500, color: 'rgba(240,236,220,.82)', ls: '0.06em' }); footB.dataset.slot = 'megaFootB';
    footC = T(TXT.megaFootC, 140, 664, { cls: 'din slot', size: 26, weight: 800, color: '#f1ead6' }); footC.dataset.slot = 'megaFootC';
    titleWrap.append(t1, t2, tColon, footA, footB, footC);
    s.titleWrap = titleWrap; s.t1 = t1; s.t2 = t2; s.tColon = tColon; s.footA = footA; s.footB = footB; s.footC = footC;
    tealOut = document.createElement('div');
    tealOut.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;background:#3a5a5e;opacity:0';
    r.appendChild(tealOut); s.tealOut = tealOut;
  };

  s.update = (t, app) => {
    const lt = t - 44.36;
    // 汇聚进度（逐粒错峰）+ 自旋 + 发射离场
    const conv = easeInOutCubic(seg(t, 44.40, 46.25));
    const spin = 0.62 * Math.max(0, t - 46.05) * smooth(seg(t, 45.8, 46.6));
    const disp = Math.pow(seg(t, 47.62, 48.95), 2.1);
    const settle = smooth(seg(t, 45.9, 46.7)) * (1 - disp);
    for (let i = 0; i < M; i++) {
      const kRaw = clamp(conv * 1.6 - dly[i] * 0.6, 0, 1);
      const k = kRaw * kRaw * (3 - 2 * kRaw);
      const ang = tAng[i] + tw[i] * (1 - k) + spin;
      let rad = lerp(scR[i], tRad[i], k);
      let y = lerp(scY[i], tY[i], k);
      const turb = (1 - k) * 0.55;
      rad += Math.sin(t * wf[i] + ph[i]) * turb + Math.sin(t * 3.1 + ph[i]) * 0.022 * settle;
      y += Math.cos(t * wf[i] * 0.83 + ph[i] * 1.7) * turb + Math.sin(t * 2.7 + ph[i] * 0.6) * 0.035 * settle;
      if (disp > 0) {
        y += disp * (15 + seedR[i] * 46);
        rad *= 1 + disp * 0.32 * seedR[i];
      }
      posArr[i * 3] = Math.cos(ang) * rad;
      posArr[i * 3 + 1] = y;
      posArr[i * 3 + 2] = Math.sin(ang) * rad;
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = (0.35 + 0.65 * seg(t, 44.36, 44.62)) * (1 - 0.15 * seg(t, 48.42, 48.9));

    // 相机轻漂 + 箭体微摆
    const cam = s.camera;
    cam.position.set(Math.sin(lt * 0.42) * 0.55, 0.2 + Math.cos(lt * 0.36) * 0.3, 27);
    cam.lookAt(0, 0.05, 0);
    points.rotation.z = RZ + Math.sin(lt * 0.6) * 0.015;

    // 标题（改为原片式：全程米白，压在左侧青底上；仅做入场滑落 / 冒号闪烁 / 末尾淡出）
    const tk = easeOutCubic(seg(t, 44.36, 44.72));
    const tout = 1 - seg(t, 47.72, 48.02);
    s.titleWrap.style.opacity = tout.toFixed(3);
    s.t1.style.textShadow = s.t2.style.textShadow = '0 2px 14px rgba(8,24,26,.32)';
    for (const e of [s.t1, s.t2, s.tColon, s.footA, s.footB, s.footC]) e.style.opacity = tk.toFixed(3);
    s.titleWrap.style.transform = `translateX(${((1 - tk) * -34).toFixed(1)}px)`;
    s.tColon.style.opacity = (tk * (0.4 + 0.6 * Math.abs(Math.sin(t * 4.2)))).toFixed(3);
    s.domRoot.style.opacity = (seg(t, 44.36, 44.42)).toFixed(3);
    // 末尾青色遮罩转场
    const ok = smooth(seg(t, 48.42, 48.95));
    s.tealOut.style.opacity = (ok * 0.96).toFixed(3);

    // 后处理（encode:1 → 线性转 sRGB，纸底与粒子按设计色输出）
    app.post.set({
      grain: 0.055, vignette: 0.30, exposure: 1.0, contrast: 1.03, sat: 0.95, tint: [0.99, 1.0, 1.0],
      ca: 0.0008, scan: 0.003, flashAmt: 0,
      fade: 1, encode: 1,
    });
    app.post.setBloom(0.08 + 0.14 * disp, 0.7, 0.9);
  };
  return s;
}


// ════════════════════════════════════════════════════════════════════════════
// 16 blue [48.95, 53.30) — 青色蓝图：邮路终端线稿（轨道椭圆 + 30 槽位节点环 + 中心刻度轮盘）+ 中央标题
//   实验分支：把原来的 3D 巨构线框换成「邮路终端」网页的线稿语言（journey 段：30 个空位 / 倾角轨道 / 引线标注）
// ════════════════════════════════════════════════════════════════════════════
export function shotBlue(app) {
  const s = makeGL(app, 'blue', 48.95, 53.30, 42);
  let bgQuad, wrap, svg, nodeG, tickG, laser, litNodes = [], dashes = [], indicator, miniA, miniB, l1, l2, no, ft;
  const CX = 960, CY = 560, RING_R = 330;
  const LIT = { 0: 1, 2: 1, 5: 1 };          // 3 / 30 已点亮（对应邮路终端「3 枚已经抵达」）
  s.build = () => {
    const sc = s.scene;
    // 背景：青灰渐变 + 细网格 + 暗角（沿用）
    bgQuad = screenQuad(/* glsl */`
      uniform float uT, uDark; varying vec2 vUv;
      void main(){
        vec2 p = vUv; vec3 c = mix(vec3(0.19, 0.32, 0.35), vec3(0.29, 0.43, 0.45), smoothstep(0.0, 1.0, 1.0 - abs(p.y - 0.55) * 1.4));
        c += vec3(0.06, 0.09, 0.09) * smoothstep(0.55, 0.0, p.y);
        vec2 g = abs(fract(p * vec2(38.0, 21.0)) - 0.5);
        float gl = smoothstep(0.47, 0.5, max(g.x, g.y));
        c += vec3(0.05, 0.075, 0.075) * gl * 0.55;
        vec2 g2 = abs(fract(p * vec2(7.0, 4.0)) - 0.5);
        c += vec3(0.04, 0.06, 0.06) * smoothstep(0.485, 0.5, max(g2.x, g2.y)) * 0.8;
        c *= 1.0 - 0.22 * smoothstep(0.55, 1.0, p.y);
        c *= 1.0 + uDark * 0.25;
        gl_FragColor = vec4(c, 1.0);
      }`, { uT: { value: 0 }, uDark: { value: 0 } }, { order: -10 });
    sc.add(bgQuad);

    // 粉红细激光（3D 中横扫，保留）
    laser = namedGlow('pink', 0xff6a6a, 0.0, 6); laser.scale.set(30, 0.22, 1); laser.position.set(0, -2.6, -6); sc.add(laser);

    // ── DOM ──
    const r = s.domRoot;
    wrap = document.createElement('div'); wrap.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px'; r.appendChild(wrap); s.wrap = wrap;

    // 邮路终端网页线稿：大倾角轨道椭圆 + 30 槽位节点环 + 中心刻度 + 引线标注
    const NS = 'http://www.w3.org/2000/svg';
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1920 1080');
    Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', overflow: 'visible' });

    // 1) 大轨道椭圆
    const orbitG = document.createElementNS(NS, 'g');
    orbitG.setAttribute('fill', 'none'); orbitG.setAttribute('stroke', '#dff5ee'); orbitG.setAttribute('stroke-linecap', 'round');
    orbitG.innerHTML = `
      <ellipse cx="${CX}" cy="${CY}" rx="1500" ry="740" transform="rotate(9 ${CX} ${CY})" stroke-width="1.2" opacity=".15" stroke-dasharray="1 14"/>
      <ellipse cx="${CX}" cy="${CY}" rx="1210" ry="520" transform="rotate(-13 ${CX} ${CY})" stroke-width="1.6" opacity=".30" stroke-dasharray="2 12"/>
      <ellipse cx="${CX}" cy="${CY}" rx="1040" ry="430" transform="rotate(-13 ${CX} ${CY})" stroke-width="1.3" opacity=".32"/>
      <ellipse cx="${CX}" cy="${CY}" rx="860" ry="330" transform="rotate(24 ${CX} ${CY})" stroke-width="1.4" opacity=".30"/>
      <ellipse cx="${CX}" cy="${CY}" rx="900" ry="900" stroke-width="1.1" opacity=".13" stroke-dasharray="40 16 4 16"/>
    `;
    dashes = [...orbitG.querySelectorAll('ellipse')].map((el, i) => [el, [4, 9, 16, -7, 3][i] || 0]);
    svg.appendChild(orbitG);

    // 2) 30 槽位节点环（30 个节点，3 个已点亮）
    nodeG = document.createElementNS(NS, 'g');
    let spokes = '', nodes = '';
    for (let i = 0; i < 30; i++) {
      const a = (-90 + i * 12) * Math.PI / 180;
      const x = CX + Math.cos(a) * RING_R, y = CY + Math.sin(a) * RING_R;
      spokes += `<line x1="${(CX + Math.cos(a) * 150).toFixed(1)}" y1="${(CY + Math.sin(a) * 150).toFixed(1)}" x2="${(CX + Math.cos(a) * (RING_R - 14)).toFixed(1)}" y2="${(CY + Math.sin(a) * (RING_R - 14)).toFixed(1)}" stroke="#dff5ee" stroke-width="1" opacity=".13"/>`;
      if (LIT[i]) {
        nodes += `<g class="lit" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
          <circle r="18" fill="none" stroke="#ffe2a0" stroke-width="1.7" opacity=".9"/>
          <circle r="10" fill="none" stroke="#ffe2a0" stroke-width="1.2" opacity=".55"/>
          <circle r="5.5" fill="#fff3d2"/>
        </g>`;
      } else {
        nodes += `<g class="slot" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
          <circle r="11" fill="none" stroke="#dff5ee" stroke-width="1.2" opacity=".42"/>
          <circle r="4.2" fill="#dff5ee" opacity=".55"/>
        </g>`;
      }
    }
    nodeG.innerHTML = `<circle cx="${CX}" cy="${CY}" r="${RING_R}" fill="none" stroke="#dff5ee" stroke-width="1.3" opacity=".28" stroke-dasharray="2 10"/>${spokes}${nodes}`;
    svg.appendChild(nodeG);
    litNodes = [...nodeG.querySelectorAll('.lit')];

    // 3) 中心轮盘刻度 + 十字准线
    tickG = document.createElementNS(NS, 'g');
    let ticks = '';
    for (let i = 0; i < 72; i++) {
      const a = i * 5 * Math.PI / 180;
      const r0 = 178, r1 = i % 6 === 0 ? 196 : 187;
      ticks += `<line x1="${(CX + Math.cos(a) * r0).toFixed(1)}" y1="${(CY + Math.sin(a) * r0).toFixed(1)}" x2="${(CX + Math.cos(a) * r1).toFixed(1)}" y2="${(CY + Math.sin(a) * r1).toFixed(1)}" stroke="#dff5ee" stroke-width="${i % 6 === 0 ? 1.8 : 1}" opacity="${i % 6 === 0 ? 0.68 : 0.34}"/>`;
    }
    tickG.innerHTML = `${ticks}
      <circle cx="${CX}" cy="${CY}" r="150" fill="none" stroke="#dff5ee" stroke-width="1.6" opacity=".55"/>
      <circle cx="${CX}" cy="${CY}" r="166" fill="none" stroke="#dff5ee" stroke-width="1" opacity=".32" stroke-dasharray="1 7"/>
      <circle cx="${CX}" cy="${CY}" r="248" fill="none" stroke="#dff5ee" stroke-width="1.1" opacity=".22"/>
      <line x1="${CX - 980}" y1="${CY}" x2="${CX - 268}" y2="${CY}" stroke="#dff5ee" stroke-width="1.1" opacity=".2"/>
      <line x1="${CX + 268}" y1="${CY}" x2="${CX + 980}" y2="${CY}" stroke="#dff5ee" stroke-width="1.1" opacity=".2"/>
      <line x1="${CX}" y1="${CY - 520}" x2="${CX}" y2="${CY - 268}" stroke="#dff5ee" stroke-width="1.1" opacity=".2"/>
      <line x1="${CX}" y1="${CY + 268}" x2="${CX}" y2="${CY + 520}" stroke="#dff5ee" stroke-width="1.1" opacity=".2"/>
    `;
    svg.appendChild(tickG);

    // 4) 引线标注（沿用网页的终端信息口径）
    const A = (px, py, lx, ly, txt, anc = 'start') => `<g>
      <line x1="${px}" y1="${py}" x2="${lx}" y2="${ly}" stroke="#dff5ee" stroke-width="1" opacity=".42" stroke-dasharray="2 5"/>
      <circle cx="${px}" cy="${py}" r="3" fill="#dff5ee" opacity=".85"/>
      <text x="${lx + (anc === 'end' ? -10 : 10)}" y="${ly + 5}" fill="#dff5ee" font-size="15" letter-spacing="2.2" opacity=".82" text-anchor="${anc}">${txt}</text>
    </g>`;
    const WAVE = (() => { const rr = mulberry32(707); let pts = ''; for (let i = 0; i < 44; i++) { const h = 3 + Math.abs(Math.sin(i * 1.37 + 0.6)) * 16 * (0.5 + rr() * 0.7); pts += `${(1520 + i * 3.4).toFixed(1)},${(962 - h).toFixed(1)} ${(1520 + i * 3.4 + 1.4).toFixed(1)},${(962 + h * 0.55).toFixed(1)} `; } return `<polyline points="${pts.trim()}" fill="none" stroke="#dff5ee" stroke-width="1.4" opacity=".62"/>`; })();
    const anno = document.createElementNS(NS, 'g');
    anno.setAttribute('font-family', 'Consolas, "Cascadia Mono", monospace');
    anno.innerHTML = `
      ${A(CX - 423, CY - 234, 384, 236, 'SLOT RING · 30 POSITIONS', 'end')}
      ${A(CX + 423, CY - 234, 1536, 236, 'ARCHIVE LOAD 03 / 30')}
      ${A(CX - 699, CY + 96, 252, 640, 'TRANSIT QUEUE 00', 'start')}
      ${A(CX + 699, CY + 96, 1548, 640, 'ROUTE HEALTH · ALL LINES ONLINE')}
      ${A(707, 772, 300, 900, 'POSTAL ROUTE TERMINAL // ROUTE ZERO', 'start')}
      ${A(1213, 772, 1560, 858, 'SIGNAL MONITOR · LISTENING')}
      <g transform="translate(0 -42)">${WAVE}</g>
      <g opacity=".62">
        <rect x="1520" y="232" width="12" height="12" fill="#ff6a5a" opacity=".9"/>
        <text x="1440" y="243" fill="#ffb9b0" font-size="14" letter-spacing="2" text-anchor="end">ROUTE ZERO / HUNT ACTIVE</text>
      </g>
    `;
    svg.appendChild(anno);
    wrap.appendChild(svg);

    // 顶部极小标签 & 中央标题（沿用原片版式）
    miniA = T(TXT.blueMini, 900, 452, { cls: 'mono slot', size: 14, color: 'rgba(228,242,238,.8)', ls: '0.12em' }); miniA.dataset.slot = 'blueMini';
    miniB = T(TXT.blueMini, 1016, 590, { cls: 'mono slot', size: 14, color: 'rgba(228,242,238,.8)', ls: '0.12em' }); miniB.dataset.slot = 'blueMini';
    l1 = T(TXT.blueL1, 0, 486, { cls: 'din slot', size: 50, weight: 800, color: '#f3edd6', align: 'center' }); l1.dataset.slot = 'blueL1';
    l2 = T(TXT.blueL2, 0, 532, { cls: 'din slot', size: 50, weight: 800, color: '#f3edd6', align: 'center' }); l2.dataset.slot = 'blueL2';
    Object.assign(l1.style, { left: '0', width: '1920px' }); Object.assign(l2.style, { left: '0', width: '1920px' });
    no = T(TXT.blueNo, 0, 904, { cls: 'din slot', size: 34, weight: 800, color: '#f1ecd8', align: 'center' }); no.dataset.slot = 'blueNo';
    Object.assign(no.style, { left: '0', width: '1800px' });
    indicator = document.createElement('div');
    Object.assign(indicator.style, { position: 'absolute', left: '1150px', top: '846px', fontFamily: 'var(--f-mono)', fontSize: '21px', color: 'rgba(240,246,236,.9)', letterSpacing: '7px', whiteSpace: 'nowrap' });
    indicator.textContent = '((  ▪  (  ▪  )  ▪  ))';
    ft = T(`${TXT.blueMini}  ·  ${TXT.blueL1}`, 70, 1008, { cls: 'mono', size: 14, color: 'rgba(228,242,238,.72)', ls: '0.14em' });
    wrap.append(miniA, miniB, l1, l2, no, indicator, ft);
    s.l1 = l1; s.l2 = l2; s.miniA = miniA; s.miniB = miniB;
  };
  s.update = (t, app) => {
    const lt = t - 48.95; const u = clamp(lt / 4.35);
    bgQuad.material.uniforms.uT.value = t;
    bgQuad.material.uniforms.uDark.value = smooth(seg(t, 52.4, 53.3));

    // 线稿整体：缓慢推近 + 平移（替代原镜头绕行）
    svg.style.transformOrigin = `${CX}px ${CY}px`;
    svg.style.transform = `translate(${lerp(20, -16, smooth(u)).toFixed(1)}px, ${lerp(8, -6, smooth(u)).toFixed(1)}px) scale(${lerp(0.94, 1.05, smooth(u)).toFixed(4)})`;
    // 节点环与刻度轮盘反向缓旋
    nodeG.setAttribute('transform', `rotate(${(lt * 2.4).toFixed(2)} ${CX} ${CY})`);
    tickG.setAttribute('transform', `rotate(${(-lt * 3.2).toFixed(2)} ${CX} ${CY})`);
    // 虚线轨道漂移
    for (const [el, sp] of dashes) el.style.strokeDashoffset = (-lt * sp).toFixed(1);
    // 已点亮的 3 个节点呼吸
    litNodes.forEach((el, k) => { el.style.opacity = (0.68 + 0.32 * Math.sin(t * 3.4 + k * 1.9)).toFixed(3); });

    // 粉红激光：53.0 之后出现
    laser.material.opacity = smooth(seg(t, 52.85, 53.05)) * 0.8;
    laser.position.y = -2.6 + Math.sin(lt * 3) * 0.25;

    // DOM 标题
    const inK = env(t, 49.0, 49.16, 52.95, 53.12);
    wrap.style.opacity = inK.toFixed(3);
    const tk = easeOutCubic(seg(t, 49.02, 49.4));
    l1.style.transform = `translateY(${((1 - tk) * 16).toFixed(1)}px)`;
    l2.style.transform = `translateY(${((1 - tk) * 16).toFixed(1)}px)`;
    indicator.style.opacity = (0.55 + 0.45 * Math.abs(Math.sin(t * 3.6))).toFixed(3);
    miniA.style.left = '860px'; miniB.style.left = '1012px';
    // 53.0→53.3 泛白淡出
    const fo = smooth(seg(t, 52.95, 53.30));
    app.post.set({ grain: 0.055, vignette: 0.3, exposure: 0.98 + 0.46 * fo, contrast: 1.06, sat: 1.0, tint: [0.96, 1.0, 1.0], flashAmt: Math.pow(fo, 1.6) * 0.82, flash: [0.92, 0.97, 0.96], fade: 1 });
    app.post.setBloom(0.18 + 0.28 * fo, 0.7, 0.78);
  };
  return s;
}

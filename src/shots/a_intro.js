// 片头 → 7.2s 青灰浮片场景 → 10.2s 舰队蓝图 → 12.56s 环门
import * as THREE from 'three';
import { TXT } from '../content.js';
import { clamp, lerp, seg, env, smooth, easeOutCubic, easeInCubic, easeOutQuint, hash, mulberry32, pulse } from '../core/util.js';
import { T, place, splitChars } from '../core/dom.js';
import { makeGL, makeDOM, gradQuad } from './_h.js';
import { screenQuad, namedGlow, glowSprite, streakSprite, dustField } from '../core/fx.js';
import { instance, addEdges, forEachMat } from '../core/models.js';
import { streakTex, glowTex } from '../core/tex.js';

// ════════════════════════════════════════════════════════════════════════════
// 00 intro  [0.00, 7.2)  — 纯黑底上的两个片头标识占位
// ════════════════════════════════════════════════════════════════════════════
export function shotIntro(app) {
  const s = makeDOM(app, 'intro', 0.0, 7.2);
  let brand, badge;
  s.build = () => {
    const r = s.domRoot;
    // 白色字标占位（原片为粉色，按用户要求改回白色）
    brand = document.createElement('div');
    brand.className = 'slot';
    brand.dataset.slot = 'introBrand';
    brand.textContent = TXT.introBrand;
    Object.assign(brand.style, {
      position: 'absolute', left: '0', top: '462px', width: '1920px', textAlign: 'center',
      fontFamily: '"Arial Rounded MT Bold","Microsoft YaHei",Arial,sans-serif', fontWeight: '900',
      fontSize: '108px', letterSpacing: '10px', color: '#f2f7f6', lineHeight: '150px',
      textShadow: '0 0 26px rgba(210,232,230,.32)', opacity: 0,
    });
    r.appendChild(brand);
    // 片头徽标：英文免责声明（FBI WARNING 式黑底白字全大写告示，对应原片适龄提示位）
    badge = document.createElement('div');
    Object.assign(badge.style, {
      position: 'absolute', left: '960px', top: '520px', width: '1240px', height: '420px',
      marginLeft: '-620px', marginTop: '-210px',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      opacity: 0, color: '#f3f5f3',
      fontFamily: '"Arial", "Helvetica Neue", var(--f-ui)',
    });
    const title = document.createElement('div');
    title.textContent = 'DISCLAIMER';
    Object.assign(title.style, {
      fontSize: '44px', fontWeight: '700', lineHeight: '1', letterSpacing: '0.26em',
      paddingLeft: '0.26em', marginBottom: '22px', textShadow: '0 0 18px rgba(240,248,246,.18)',
    });
    const rule = document.createElement('div');
    Object.assign(rule.style, { width: '520px', height: '2px', background: 'rgba(243,245,243,.72)', marginBottom: '24px' });
    const body = document.createElement('div');
    body.textContent = 'THE FOLLOWING TRANSMISSION IS A WORK OF FICTION. ALL NAMES, DEPARTMENTS, CHANNELS, SEALS AND EVENTS DEPICTED HEREIN ARE INVENTED FOR THE ARCHIVE CIVILIZATION ARG AND REFER TO NO REAL PERSON, BODY OR INSTITUTION. UNAUTHORIZED REPRODUCTION, ALTERATION OR RE-ARCHIVING OF THIS RECORD WILL BE ENTERED AS INVALID AND MAY RESULT IN EXCLUSION FROM ALL PARTICIPATING CHANNELS.';
    Object.assign(body.style, {
      width: '1120px', fontSize: '25px', fontWeight: '700', lineHeight: '1.52', letterSpacing: '0.045em',
      textAlign: 'center', textShadow: '0 0 14px rgba(240,248,246,.14)',
    });
    const ref = document.createElement('div');
    ref.textContent = 'REFERENCE VIDEO: ARKNIGHTS — BATTLEPLAN ARCLIGHT';
    Object.assign(ref.style, {
      marginTop: '26px', fontSize: '16px', fontWeight: '600', letterSpacing: '0.22em',
      color: 'rgba(243,245,243,.68)', paddingLeft: '0.22em',
    });
    badge.append(title, rule, body, ref);
    badge.classList.add('slot'); badge.dataset.slot = 'introBadge';
    r.appendChild(badge);
  };
  s.update = (t) => {
    const o1 = env(t, 0.12, 0.5, 2.32, 2.9);
    brand.style.opacity = o1.toFixed(3);
    brand.style.transform = `scale(${(0.94 + 0.06 * easeOutCubic(seg(t, 0.12, 0.6)) - 0.04 * seg(t, 2.32, 2.9)).toFixed(4)})`;
    brand.style.filter = `blur(${(1.2 * (1 - seg(t, 0.12, 0.55)) + 1.6 * seg(t, 2.35, 2.9)).toFixed(2)}px)`;
    const o2 = env(t, 2.98, 3.24, 4.56, 4.96);
    badge.style.opacity = o2.toFixed(3);
    badge.style.transform = `scale(${(0.965 + 0.035 * easeOutCubic(seg(t, 2.98, 3.3))).toFixed(4)})`;
    badge.style.filter = `blur(${(0.8 * (1 - seg(t, 2.98, 3.3))).toFixed(2)}px)`;
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 01 chips  [7.2, 10.2)  — 青灰渐变底 · 黑色浮片沿丝线飞向镜头 · 中央笔刷标识占位
// ════════════════════════════════════════════════════════════════════════════
export function shotChips(app) {
  const s = makeGL(app, 'chips', 7.2, 10.2, 40);
  const K = Math.tan(20 * Math.PI / 180);        // fov40 半高正切
  const ASPECT = 16 / 9;
  let chips = [], bgQuad, logoEl, subEl, svgDoodle;
  const N = 72;

  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.215, 0.275, 0.285], [0.30, 0.385, 0.395], [0.20, 0.265, 0.275], { midPos: 0.56, vig: 0.42, glow: [0.09, 0.115, 0.115], glowC: [0.42, 0.56], glowR: 0.55 });
    sc.add(bgQuad);

    // 黑色物块：自建 3D 盒体（单体 / 双联 / 三联），沿各自轴翻滚旋转
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x080c0e });
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x9db9ba, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
    const rnd = mulberry32(2024);
    const vanish = new THREE.Vector3(0, 0, -420);

    for (let i = 0; i < N; i++) {
      const ang = i * 2.39996 + rnd() * 0.5;
      const rr = 0.34 + Math.pow(rnd(), 0.72) * 0.86;         // 屏幕半径系数
      const sx = Math.cos(ang) * rr * 1.32, sy = Math.sin(ang) * rr * 0.80;
      const d0 = 10 + rnd() * 150;
      const sizeFrac = (0.030 + rnd() * 0.036) * (0.75 + rr * 0.45);
      // 物块本体：1~3 个方块拼成（原片有单块 / 双联 / 三联黑块）
      const g = new THREE.Group();
      const nBlk = rnd() < 0.42 ? 1 : rnd() < 0.78 ? 2 : 3;
      const bw = 0.66 + rnd() * 0.28, bh = 0.46 + rnd() * 0.24, bd = 0.28 + rnd() * 0.18;
      for (let k = 0; k < nBlk; k++) {
        const bm = new THREE.Mesh(unitBox, darkMat);
        bm.scale.set(bw, bh, bd);
        bm.position.set(k === 0 ? 0 : (Math.floor((k + 1) / 2)) * (rnd() < 0.5 ? 0.52 : -0.52), k === 2 ? (rnd() - 0.5) * 0.5 : (rnd() - 0.5) * 0.26, 0);
        g.add(bm);
      }
      g.userData = { ...g.userData };
      const holder = new THREE.Group();
      holder.add(g);
      // 丝线：浮片 → 灭点，再加一小段向镜头方向的外延
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(lg, lineMat);
      line.frustumCulled = false;
      sc.add(holder, line);
      chips.push({ g, holder, line, d0, sx, sy, sizeFrac, ang, rr,
        ov: 0.26 + rnd() * 0.1,   // 绕中心顺时针公转角速度
        ax: rnd() * 6.28, ay: rnd() * 6.28, az: rnd() * 6.28,
        wx: (rnd() - 0.5) * 3.4, wy: (rnd() - 0.5) * 3.4, wz: (rnd() - 0.5) * 2.6,
        lineScale: 0.55 + rnd() * 0.4 });
    }

    // 中央标识占位（DOM）+ 手绘线稿
    const r = s.domRoot;
    svgDoodle = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgDoodle.setAttribute('viewBox', '0 0 1920 1080');
    svgDoodle.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:visible';
    svgDoodle.innerHTML = `
      <g fill="none" stroke="#eef4ee" stroke-linecap="round" stroke-linejoin="round">
        <path id="dl1" d="M 640 520 C 600 430, 650 330, 760 300 C 880 268, 1010 300, 1060 380" stroke-width="3" opacity=".55" stroke-dasharray="900" stroke-dashoffset="900"/>
        <path id="dl2" d="M 690 760 C 420 760, 300 900, 330 1080" stroke-width="2.5" opacity=".3" stroke-dasharray="900" stroke-dashoffset="900"/>
        <path id="dl3" d="M 1370 250 l 46 -22 M 1393 204 l 0 92 M 1366 322 l 40 -18" stroke-width="3" opacity=".5"/>
        <circle id="dl4" cx="1320" cy="470" r="16" stroke-width="2.5" opacity=".5" stroke-dasharray="140" stroke-dashoffset="140"/>
        <path id="dl5" d="M 470 620 l 30 14 M 480 600 l 10 44" stroke-width="2.5" opacity=".45"/>
      </g>
      <g id="ellipseG" fill="none" stroke="#f1f6f1" opacity=".92">
        <ellipse cx="960" cy="1120" rx="700" ry="330" stroke-width="3.5" stroke-dasharray="2600" stroke-dashoffset="2600"/>
        <ellipse cx="960" cy="1150" rx="600" ry="250" stroke-width="1.6" opacity=".55" stroke-dasharray="2200" stroke-dashoffset="2200"/>
      </g>`;
    r.appendChild(svgDoodle);

    logoEl = T(TXT.chipsBrand, 0, 418, { cls: 'din slot', size: 228, weight: 800, align: 'center', italic: true, color: '#f4f7f2', shadow: '0 0 26px rgba(240,250,245,.35)' });
    Object.assign(logoEl.style, { width: '1920px', letterSpacing: '-6px', clipPath: 'inset(-20% 100% -20% 0)', opacity: 0 });
    logoEl.dataset.slot = 'chipsBrand';
    subEl = T(TXT.chipsBrandSub, 0, 690, { cls: 'din slot', size: 30, weight: 600, align: 'center', color: '#e8f0ec', ls: '0.55em' });
    Object.assign(subEl.style, { width: '1920px', opacity: 0, paddingLeft: '0.55em' });
    subEl.dataset.slot = 'chipsBrandSub';
    r.append(logoEl, subEl);
  };

  s.update = (t, app) => {
    const sc = s.scene, cam = s.camera;
    cam.position.set(0, 0, 0); cam.lookAt(0, 0, -10);
    const lt = t - 7.2;
    const speed = 12.5;
    const range = 150, dmin = 7;
    bgQuad.userData.u.uTime.value = t;

    for (const c of chips) {
      let d = ((c.d0 - speed * lt) % range + range) % range + dmin;
      const oa = c.ang - lt * c.ov;   // 顺时针公转（屏幕视角）
      const wx = Math.cos(oa) * c.rr * 1.32 * K * ASPECT * d, wy = Math.sin(oa) * c.rr * 0.80 * K * d;
      const sca = c.sizeFrac * 2 * K * d / 1.55;
      c.holder.position.set(wx, wy, -d);
      c.holder.scale.setScalar(sca);
      c.g.rotation.set(c.ax + lt * c.wx, c.ay + lt * c.wy, c.az + lt * c.wz);
      const pa = c.line.geometry.attributes.position;
      pa.setXYZ(0, wx, wy, -d);
      pa.setXYZ(1, 0, 0, -d - 380);
      pa.needsUpdate = true;
      const fadeIn = clamp((range + dmin - d) / 14) * clamp((d - dmin) / 6);
      // 逐条线不同透明度：用整体材质透明度+缩放近似
      c.line.scale.setScalar(1);
    }
    // 丝线统一透明度渐入
    const lm = chips[0]?.line.material;
    if (lm) lm.opacity = 0.40 * seg(t, 7.35, 8.5);

    // 标识笔刷擦出
    const rev = easeOutCubic(seg(t, 7.92, 8.58));
    logoEl.style.opacity = (env(t, 7.86, 8.05, 10.15, 10.25) * 1).toFixed(3);
    logoEl.style.clipPath = `inset(-20% ${((1 - rev) * 100).toFixed(2)}% -20% 0)`;
    logoEl.style.transform = `translate(${(1 - rev) * -30}px, 0) rotate(-2.5deg) skewX(-6deg)`;
    const comm = env(t, 8.32, 8.72, 10.15, 10.25);
    subEl.style.opacity = comm.toFixed(3);
    subEl.style.transform = `translateY(${(1 - easeOutCubic(seg(t, 8.32, 8.8))) * 16}px)`;

    // 线稿动画
    const d1 = svgDoodle.querySelector('#dl1'), d2 = svgDoodle.querySelector('#dl2'), d4 = svgDoodle.querySelector('#dl4');
    const dr = easeOutCubic(seg(t, 7.55, 8.7));
    d1.style.strokeDashoffset = (900 * (1 - dr)).toFixed(1);
    d2.style.strokeDashoffset = (900 * (1 - easeOutCubic(seg(t, 7.8, 9.3)))).toFixed(1);
    d4.style.strokeDashoffset = (140 * (1 - easeOutCubic(seg(t, 8.2, 8.9)))).toFixed(1);
    const eg = svgDoodle.querySelector('#ellipseG');
    const eo = easeOutCubic(seg(t, 7.8, 9.4));
    eg.querySelectorAll('ellipse').forEach((el, i) => { el.style.strokeDashoffset = ((i ? 2200 : 2600) * (1 - eo)).toFixed(1); });
    svgDoodle.style.opacity = env(t, 7.45, 7.7, 10.2, 10.3).toFixed(3);
    svgDoodle.style.transform = `translateY(${(lt * -4).toFixed(2)}px)`;

    // 调色：7.2→8.55 黑场淡入
    const fin = smooth(seg(t, 7.2, 8.55));
    app.post.set({ fade: 0.02 + 0.98 * fin, grain: 0.05, vignette: 0.34, exposure: 1.0 + 0.06 * seg(t, 8, 10) });
    app.post.setBloom(0.5, 0.75, 0.58);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 02 fleet  [10.2, 12.56)  — 蓝灰底 · 透视 X 光舰队 + 放射线 + 中央标识占位
// ════════════════════════════════════════════════════════════════════════════
export function shotFleet(app) {
  const s = makeGL(app, 'fleet', 10.2, 12.56, 40);
  let bgQuad, hudQuad, ships = [], logoEl, subEl, ringEl;
  const SPOKE_FRAG = /* glsl */`
    uniform float uTime, uAmt; varying vec2 vUv;
    float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
    void main(){
      vec2 p = (vUv - vec2(0.5, 0.5)) * vec2(16.0/9.0, 1.0);
      float r = length(p); float a = atan(p.y, p.x);
      float col = 0.0;
      // 28 条放射线，长度与亮度各不相同
      float n = 28.0;
      float k = floor((a + 3.14159265) / 6.2831853 * n);
      float fa = (a + 3.14159265) / 6.2831853 * n - k;
      float d = abs(fa - 0.5);
      float len = 0.36 + 0.5 * h1(k + 3.0);
      float ang = 1.0 - smoothstep(0.0, 0.07, d);
      float rad = smoothstep(0.05, 0.10, r) * (1.0 - smoothstep(len * 0.82, len, r));
      col += ang * rad * (0.25 + 0.5 * h1(k + 11.0));
      // 中心细环与刻度
      float ring1 = exp(-pow((r - 0.268) / 0.0018, 2.0)) * 0.8;
      float ring2 = exp(-pow((r - 0.292) / 0.0012, 2.0)) * 0.45;
      float ticks = step(0.86, fract((a + 3.14159265) / 6.2831853 * 96.0)) * (1.0 - smoothstep(0.276, 0.300, abs(r - 0.280))) * 0.8;
      col += ring1 + ring2 + ticks;
      // 稀疏星点
      vec2 g = floor(vUv * vec2(64.0, 36.0));
      col += step(0.985, h1(g.x + g.y * 57.0)) * 0.7;
      // 轻微呼吸
      col *= 0.86 + 0.14 * sin(uTime * 2.1 + r * 24.0);
      gl_FragColor = vec4(vec3(0.82, 0.95, 0.97) * col * uAmt, 1.0);
    }`;

  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.10, 0.135, 0.15], [0.215, 0.285, 0.30], [0.125, 0.165, 0.18], { midPos: 0.5, vig: 0.5, glow: [0.055, 0.07, 0.075], glowC: [0.5, 0.5], glowR: 0.6 });
    sc.add(bgQuad);
    hudQuad = screenQuad(SPOKE_FRAG, { uAmt: { value: 1 } }, { blending: THREE.AdditiveBlending, order: 2 });
    sc.add(hudQuad);

    const ghost = new THREE.MeshBasicMaterial({ color: 0xbfe2e8, transparent: true, opacity: 0.17, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const modelHalfH = 34 * Math.tan(20 * Math.PI / 180), modelHalfW = modelHalfH * 16 / 9;
    const defs = [
      { n: 'ship_carrier', x: -0.60, y: 0.26, d: 30, size: 7.2, rot: -0.38, op: 0.20, ph: 0.0 },
      { n: 'ship_hero',    x:  0.66, y: 0.03, d: 27, size: 6.4, rot: 3.05, op: 0.24, ph: 1.1 },
      { n: 'ship_hero',    x: -0.30, y: -0.52, d: 36, size: 5.2, rot: 0.82, op: 0.16, ph: 2.0 },
      { n: 'ship_carrier', x:  0.44, y: 0.56, d: 42, size: 5.6, rot: -2.25, op: 0.14, ph: 2.8 },
      { n: 'ship_hero',    x:  0.33, y: -0.64, d: 44, size: 5.0, rot: 1.85, op: 0.13, ph: 3.4 },
      { n: 'ship_carrier', x: -0.82, y: -0.18, d: 40, size: 5.4, rot: -0.72, op: 0.12, ph: 4.1 },
      { n: 'ship_hero',    x:  0.86, y: -0.38, d: 34, size: 4.6, rot: 1.25, op: 0.14, ph: 5.0 },
      { n: 'ship_carrier', x:  0.05, y: 0.72, d: 46, size: 4.2, rot: 0.25, op: 0.10, ph: 5.6 },
    ];
    const grp = new THREE.Group(); sc.add(grp); s.grp = grp;
    for (const d of defs) {
      const m = ghost.clone(); m.opacity = d.op;
      const g = instance(app, d.n, m);
      addEdges(g, 0xdaf3f5, 0.55, 26).userData.edges.forEach((e) => { e.material.opacity = 0.5; });
      const holder = new THREE.Group();
      holder.add(g);
      holder.position.set(d.x * modelHalfW, d.y * modelHalfH, -d.d);
      holder.rotation.z = d.rot;
      const RAWW = { ship_carrier: 19.3, ship_hero: 11.15 };   // 模型原始宽度（Box3 实测）
      const sca = d.size / RAWW[d.n];   // 让船的实际跨度 ≈ d.size 个世界单位
      holder.scale.setScalar(sca);
      grp.add(holder);
      ships.push({ holder, g, d, sca, edges: g.userData.edges });
    }
    // 极淡的飘尘（spread 大且 z 覆盖到相机处会出现巨大方块光斑 → 缩小并推远）
    const dust = dustField(160, [70, 40, 30], 7, 0xcfe9ec, 0.12, 0.5);
    dust.position.z = -32;
    sc.add(dust);

    // 中央标识占位
    const r = s.domRoot;
    logoEl = T(TXT.fleetBrand, 0, 448, { cls: 'din slot', size: 96, weight: 800, align: 'center', color: '#f2f7f4', ls: '14px', shadow: '0 0 18px rgba(230,250,250,.55)' });
    logoEl.style.width = '1920px'; logoEl.style.paddingLeft = '14px'; logoEl.dataset.slot = 'fleetBrand';
    subEl = T(TXT.fleetSub, 0, 574, { cls: 'din slot', size: 25, weight: 600, align: 'center', color: '#e4efec', ls: '0.3em', opacity: 0.92 });
    subEl.style.width = '1920px'; subEl.dataset.slot = 'fleetSub';
    r.append(logoEl, subEl);
  };

  s.update = (t, app) => {
    const lt = t - 10.2;
    bgQuad.userData.u.uTime.value = t;
    hudQuad.material.uniforms.uTime.value = t;
    hudQuad.material.uniforms.uAmt.value = 0.55;
    const push = 1 + 0.045 * lt + 0.12 * seg(t, 12.36, 12.56);     // 末段加速推近
    s.grp.scale.setScalar(push);
    s.grp.rotation.z = 0.012 * lt;
    for (const sh of ships) {
      sh.holder.position.y += Math.sin(t * 0.9 + sh.d.ph) * 0.0;   // 保持稳定构图（原片为缓慢推进）
      sh.holder.rotation.x = Math.sin(t * 0.6 + sh.d.ph) * 0.04;
    }
    logoEl.style.opacity = '1';
    const subO = env(t, 10.3, 10.7, 12.6, 12.7);
    subEl.style.opacity = (0.92 * subO).toFixed(3);
    logoEl.style.textShadow = `0 0 ${14 + 3 * Math.sin(t * 5)}px rgba(230,250,250,.6)`;
    app.post.set({ grain: 0.045, vignette: 0.42, exposure: 1.0, fade: 1 });
    app.post.setBloom(0.35, 0.55, 0.75);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 03 portal  [12.56, 13.80)  — 日食式光环门 + 外圈 HUD + 内部舰群
// ════════════════════════════════════════════════════════════════════════════
export function shotPortal(app) {
  const s = makeGL(app, 'portal', 12.56, 13.80, 40);
  let bgQuad, discQuad, waveQuad, eclipse, interior, hud, coreGlow, ringWrap, ringRot;
  const ECLIPSE_FRAG = /* glsl */`
    uniform float uTime, uR, uAmt, uBoost; varying vec2 vUv;
    float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
    void main(){
      vec2 p = (vUv - vec2(0.5, 0.5)) * vec2(16.0/9.0, 1.0);
      float r = length(p); float a = atan(p.y, p.x);
      float R0 = uR;
      float col = 0.0;
      // 亮环（内缘锐利、外缘柔化）
      float ring = smoothstep(R0 - 0.010, R0 - 0.002, r) * (1.0 - smoothstep(R0 + 0.006, R0 + 0.020, r));
      col += ring * 1.4;
      // 外光晕
      col += exp(-pow((r - R0) / 0.055, 2.0)) * 0.55;
      col += exp(-max(r - R0, 0.0) * 7.0) * 0.35 * step(R0, r);
      // 内缘光
      col += exp(-max(R0 - r, 0.0) * 26.0) * 0.9 * step(r, R0);
      // 冠状射线（随角度噪声）
      float rays = 0.0;
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float n = h1(floor((a + 0.5 * sin(uTime * 0.7 + fi)) * (38.0 + fi * 34.0)) + fi * 7.0);
        rays += pow(n, 3.0) * (0.45 + 0.55 * fi * 0.4);
      }
      float rayMask = smoothstep(R0, R0 + 0.03, r) * exp(-max(r - R0, 0.0) * (5.5 + 0.5 * sin(uTime * 3.0)));
      col += rays * rayMask * 0.75;
      // 外圈细环
      float ro = 0.408; float ri = 0.408 + 0.0;
      col += (1.0 - smoothstep(0.0, 0.0016, abs(r - ro))) * 0.42;
      col += (1.0 - smoothstep(0.0, 0.0012, abs(r - ro - 0.020))) * 0.28;
      col += (1.0 - smoothstep(0.0, 0.0016, abs(r - ro - 0.088))) * 0.22 * step(0.15, fract((a + uTime * 0.22) * 2.4));
      // 刻度
      float tf = fract((a + 3.14159265) / 6.2831853 * 120.0);
      float tick = step(0.80, tf) * step(ro + 0.004, r) * (1.0 - step(ro + 0.016, r));
      col += tick * 0.42 * (0.5 + 0.5 * step(0.5, fract((a + 3.14159265) / 6.2831853 * 24.0)));
      // 宽弧（旋转）
      float arc = step(0.90, fract((a + uTime * 0.35) * 0.093)) * step(0.475, r) * (1.0 - step(0.481, r));
      col += arc * 0.35;
      col *= uAmt;
      vec3 tint = mix(vec3(0.86, 0.98, 0.97), vec3(1.0, 1.0, 1.0), clamp(uBoost, 0.0, 1.0));
      gl_FragColor = vec4(tint * col, 1.0);
    }`;

  s.build = () => {
    const sc = s.scene;
    // 原片结构：四角亮灰白晕、中央为暗盘（内藏发光线稿机械）、边缘亮环
    bgQuad = gradQuad([0.70, 0.76, 0.76], [0.58, 0.66, 0.66], [0.50, 0.585, 0.585], { midPos: 0.5, vig: 0.18, glow: [0.10, 0.13, 0.13], glowC: [0.5, 0.5], glowR: 0.5 });
    sc.add(bgQuad);

    // 暗盘（普通混合、alpha 随半径收口），盖在亮背景上；后续再加亮环
    discQuad = screenQuad(/* glsl */`
      uniform float uR; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - vec2(0.5, 0.5)) * vec2(16.0/9.0, 1.0);
        float r = length(p);
        float inside = 1.0 - smoothstep(uR - 0.006, uR + 0.004, r);
        float d = 1.0 - smoothstep(0.0, uR, r);
        vec3 col = mix(vec3(0.016, 0.028, 0.032), vec3(0.045, 0.070, 0.075), d);
        gl_FragColor = vec4(col, inside);
      }`, { uR: { value: 0.44 } }, { order: 4 });
    sc.add(discQuad);

    // ── 未寄之门（邮路终端第 3 枚邮票 · ROUTE ZERO）：青色波场铺进暗盘 ──────
    // 取 stamp_3 的水波纹理（不转色彩空间，直接按显示值叠加），圆内收口、靠盘缘更亮，
    // 缓慢平移——对应票面文案「封口从内部裂开」；渲染序排在暗盘(4)之后、内部舰群(6)之前
    const stTex = new THREE.Texture(app.images['arg/stamps/stamp_3.jpg']);
    stTex.colorSpace = THREE.NoColorSpace; stTex.anisotropy = 4; stTex.needsUpdate = true;
    waveQuad = screenQuad(/* glsl */`
      uniform sampler2D uTex; uniform float uR, uAmt, uTime; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - vec2(0.5)) * vec2(16.0/9.0, 1.0);
        float r = length(p);
        float inside = 1.0 - smoothstep(uR - 0.085, uR - 0.020, r);
        float sc = 1.0 + 0.05 * sin(uTime * 0.6);
        vec2 q = vec2(0.5) + p * 0.50 * sc + vec2(0.028 * sin(uTime * 0.55), 0.018 * cos(uTime * 0.47));
        vec3 c = texture2D(uTex, clamp(q, 0.004, 0.996)).rgb;
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        c = clamp(mix(vec3(lum), c, 1.15) * 0.60, 0.0, 1.0);
        float edge = smoothstep(uR * 0.28, uR - 0.03, r);        // 靠盘缘更亮
        float a = inside * (0.08 + 0.34 * edge) * uAmt;
        gl_FragColor = vec4(c * a, 1.0);
      }`, { uTex: { value: stTex }, uR: { value: 0.44 }, uAmt: { value: 1 } }, { blending: THREE.AdditiveBlending, order: 5 });
    sc.add(waveQuad);

    // 内部：尘点 + 小舰群 + 中心亮核（渲染顺序排到暗盘之后，否则被暗盘遮住）
    interior = new THREE.Group(); sc.add(interior); s.interior = interior;
    const dust = dustField(240, [9, 7, 6], 21, 0xdff6f4, 0.06, 0.9);
    dust.position.set(0, 0.3, -22); interior.add(dust);
    // 中心星门核：细环 + 放射刻度 + 分段弧 + 亮核（替代原先叠成一团的小舰群）
    const coreGrp = new THREE.Group(); coreGrp.position.set(0, 0, -21); interior.add(coreGrp);
    const ringMatA = new THREE.LineBasicMaterial({ color: 0xd6f6f4, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false });
    const ringMatB = new THREE.LineBasicMaterial({ color: 0xa9dfe2, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
    const addLoop = (r, mat, n = 96, a0 = 0, a1 = Math.PI * 2) => {
      const pts = [];
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat); coreGrp.add(l); return l;
    };
    addLoop(2.15, ringMatA, 120); addLoop(1.38, ringMatB, 96);
    addLoop(2.95, ringMatB, 36, 0.2, 1.25); addLoop(2.95, ringMatB, 36, 1.85, 2.7);
    addLoop(2.95, ringMatB, 36, 3.4, 4.05); addLoop(2.95, ringMatB, 36, 4.7, 5.75);
    {
      const pts = [];
      for (let k = 0; k < 48; k++) {
        const a = k / 48 * Math.PI * 2, r0 = 2.15, r1 = k % 4 === 0 ? 2.62 : 2.4;
        pts.push(new THREE.Vector3(Math.cos(a) * r0, Math.sin(a) * r0, 0), new THREE.Vector3(Math.cos(a) * r1, Math.sin(a) * r1, 0));
      }
      coreGrp.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), ringMatB));
    }
    coreGlow = namedGlow('teal', 0xeaffff, 0.42, 1.9); coreGlow.position.set(0, 0.0, -21); interior.add(coreGlow);
    const coreGlow2 = namedGlow('white', 0xffffff, 0.62, 0.62); coreGlow2.position.set(0, 0.0, -20.5); interior.add(coreGlow2); s.core2 = coreGlow2;

    eclipse = screenQuad(ECLIPSE_FRAG, { uR: { value: 0.44 }, uAmt: { value: 1 }, uBoost: { value: 0 } }, { blending: THREE.AdditiveBlending, order: 5 });
    sc.add(eclipse);

    // 倾斜的椭圆轨道环（世界空间里的一圈细线 + 亮节点），增加层次
    const orb = new THREE.Group(); orb.position.set(0, 0, -18); sc.add(orb); s.orb = orb;
    const pts = [];
    for (let i = 0; i <= 200; i++) { const a = i / 200 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * 5.6, Math.sin(a) * 1.25, 0)); }
    const ol = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xdff6f6, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending }));
    orb.add(ol); orb.rotation.set(0.32, 0, -0.28);
    for (let i = 0; i < 3; i++) {
      const n = namedGlow('white', 0xffffff, 0.95, 0.7); const a = i * 2.1;
      n.position.set(Math.cos(a) * 5.6, Math.sin(a) * 1.25, 0); orb.add(n);
    }
    // 暗盘 renderOrder=4，内部内容须排在它之后才能可见
    interior.traverse((o) => { o.renderOrder = 6; });
    orb.traverse((o) => { o.renderOrder = 6; });

    // ── DOM：ROUTE ZERO 环形刻字（沿盘内细圆缓慢旋转）+ 下缘邮票标签 ─────────
    const r = s.domRoot;
    r.innerHTML = `
      <div id="rzWrap" style="position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:960px 540px;opacity:0">
        <svg viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;width:1920px;height:1080px">
          <defs><path id="rzPath" d="M 960 540 m -398 0 a 398 398 0 1 1 796 0 a 398 398 0 1 1 -796 0"/></defs>
          <g id="rzRot" style="transform-origin:960px 540px">
            <text font-family="Consolas,'Cascadia Mono',monospace" font-size="15" letter-spacing="6.5" fill="rgba(226,252,248,.92)" stroke="rgba(2,18,22,.62)" stroke-width="3.2" paint-order="stroke"><textPath href="#rzPath" startOffset="0">${TXT.portalRing.repeat(5)}</textPath></text>
          </g>
        </svg>
        <div class="slot" data-slot="portalStamp" style="position:absolute;left:0;top:866px;width:1920px;text-align:center;font-family:var(--f-mono);font-size:14px;letter-spacing:5px;color:rgba(214,244,240,.82);text-shadow:0 1px 8px rgba(2,16,18,.85)">${TXT.portalStamp}</div>
      </div>`;
    ringWrap = r.querySelector('#rzWrap'); ringRot = r.querySelector('#rzRot');
  };

  s.update = (t, app) => {
    const lt = t - 12.56;
    bgQuad.userData.u.uTime.value = t;
    const u = eclipse.material.uniforms;
    u.uTime.value = t;
    const zoom = 1 + 0.05 * lt + 0.25 * easeInCubic(seg(t, 13.58, 13.8));
    u.uR.value = 0.44 * zoom;
    s.interior.scale.setScalar(zoom);
    s.interior.rotation.z = lt * 0.18;
    s.orb.rotation.z = -0.28 + lt * 0.35;
    s.orb.scale.setScalar(zoom);
    const fl = smooth(seg(t, 13.60, 13.80));
    u.uBoost.value = fl;
    u.uAmt.value = 1 + fl * 1.6;
    discQuad.material.uniforms.uR.value = u.uR.value;
    // 未寄之门波场（随暗盘一起缩放 / 亮起，末尾让位给泛白）
    const wu = waveQuad.material.uniforms;
    wu.uTime.value = t; wu.uR.value = u.uR.value;
    wu.uAmt.value = (0.50 + 0.50 * seg(t, 12.56, 13.05)) * (1 - 0.85 * fl);
    // 环形刻字：12.72s 起淡入，随盘缩放并缓慢旋转，13.60s 起淡出
    const ringK = smooth(seg(t, 12.72, 13.12)) * (1 - smooth(seg(t, 13.58, 13.74)));
    ringWrap.style.opacity = ringK.toFixed(3);
    ringWrap.style.transform = `scale(${zoom.toFixed(4)})`;
    ringRot.style.transform = `rotate(${(lt * 9).toFixed(2)}deg)`;
    app.post.set({ grain: 0.04, vignette: 0.14, exposure: 1.0 + 0.2 * fl, flashAmt: Math.pow(fl, 2.2) * 0.92, flash: [0.93, 1, 0.99], fade: 1 });
    app.post.setBloom(0.3, 0.45, 0.8);
  };
  return s;
}

// 53.30s 之后：环塔 → 线稿机械 → 暗场图解字幕 → 图标涡流 → 终卡（电梯段见 g_elevator.js）
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TXT } from '../content.js';
import { clamp, lerp, seg, env, smooth, easeInCubic, easeOutCubic, easeOutQuint, easeInOutCubic, mulberry32 } from '../core/util.js';
import { T } from '../core/dom.js';
import { makeGL, makeDOM, gradQuad } from './_h.js';
import { namedGlow, streakSprite, dustField, lineSegs } from '../core/fx.js';
import { instance, addEdges } from '../core/models.js';
import { glyphTex, gridTex, streakTex } from '../core/tex.js';

const TAU = Math.PI * 2;
const SVGNS = 'http://www.w3.org/2000/svg';

function mkSvg(vb, css) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', vb); s.style.cssText = css || '';
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 17 tower [53.30, 58.20) — 仰视螺旋玻璃环塔 + 暗色楼群 + 横向拖影
// ════════════════════════════════════════════════════════════════════════════
export function shotTower(app) {
  const s = makeGL(app, 'tower', 53.30, 58.20, 58);
  let bgQuad, rig, towerG, glowA, glowB, streaks = [], streakCv, streakCv2, streakTick = -1;
  s.build = () => {
    const sc = s.scene;
    sc.fog = new THREE.Fog(0x0a161a, 30, 130);
    bgQuad = gradQuad([0.015, 0.028, 0.034], [0.035, 0.06, 0.068], [0.018, 0.032, 0.038], { midPos: 0.5, vig: 0.3, glow: [0.10, 0.13, 0.13], glowC: [0.54, 0.78], glowR: 0.4 });
    sc.add(bgQuad);
    const pmrem = new THREE.PMREMGenerator(app.renderer);
    sc.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.environmentIntensity = 0.85;
    sc.add(new THREE.HemisphereLight(0xb4d6dc, 0x081014, 0.62));
    const d1 = new THREE.DirectionalLight(0xe2f4f8, 2.1); d1.position.set(3, 34, 12); sc.add(d1);
    const d2 = new THREE.DirectionalLight(0x7fb4c6, 1.0); d2.position.set(-16, 8, 8); sc.add(d2);

    rig = new THREE.Group(); sc.add(rig); s.rig = rig;
    towerG = new THREE.Group(); rig.add(towerG); s.towerG = towerG;

    const glass = new THREE.MeshStandardMaterial({ color: 0x4a666e, metalness: 1.0, roughness: 0.08, envMapIntensity: 2.0, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xd0e0e2, metalness: 0.96, roughness: 0.18, envMapIntensity: 1.8 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x0e1a1f, metalness: 0.85, roughness: 0.38, envMapIntensity: 0.9 });
    const lit = new THREE.MeshBasicMaterial({ color: 0xe4efec });

    // 中央光核（内筒）
    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 76, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xb8ced2, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
    core.position.y = 26; towerG.add(core);
    const coreDark = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 76, 20), darkM);
    coreDark.position.y = 26; coreDark.scale.set(0.8, 1, 0.8); towerG.add(coreDark);

    const rnd = mulberry32(909);
    const R = 4.4;
    // 叠层环廊
    for (let i = 0; i < 16; i++) {
      const y = i * 2.55 - 1.2; // 层高
      const band = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.45, 44, 1, true), glass);
      band.position.y = y; towerG.add(band);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(R + 0.08, 0.17, 8, 44), metal);
      lip.rotation.x = Math.PI / 2; lip.position.y = y + 0.72; towerG.add(lip);
      const lip2 = new THREE.Mesh(new THREE.TorusGeometry(R - 0.05, 0.1, 6, 40), darkM);
      lip2.rotation.x = Math.PI / 2; lip2.position.y = y - 0.55; towerG.add(lip2);
      // 竖梃
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * TAU + i * 0.11;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 0.12), darkM);
        m.position.set(Math.cos(a) * (R + 0.04), y, Math.sin(a) * (R + 0.04)); m.rotation.y = -a; towerG.add(m);
      }
      // 亮窗带（局部）
      if (i % 2 === 0 || i > 10) {
        const a0 = rnd() * TAU, len = 0.35 + rnd() * 0.5;
        const arc = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.12, R - 0.12, 0.34, 12, 1, true, a0, len), new THREE.MeshBasicMaterial({ color: 0xe9f1ee, transparent: true, opacity: 0.78, side: THREE.DoubleSide }));
        arc.position.y = y + 0.05; towerG.add(arc);
        if (rnd() > 0.4) {
          const arc2 = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.14, R - 0.14, 0.22, 10, 1, true, a0 + 2.4, 0.22 + rnd() * 0.3), new THREE.MeshBasicMaterial({ color: 0xdfeae6, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
          arc2.position.y = y - 0.75; towerG.add(arc2);
        }
      }
      // 楼层内的支撑斜杆
      for (let k = 0; k < 5; k++) {
        const a = rnd() * TAU, len = 1.2 + rnd() * 2.6;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, len), metal);
        strut.position.set(Math.cos(a) * 2.2, y - 0.4, Math.sin(a) * 2.2); strut.rotation.y = -a + 0.9; towerG.add(strut);
      }
    }
    // 顶部尖塔结构
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 12, 8), metal);
      col.position.set(Math.cos(a) * 2.2, 44, Math.sin(a) * 2.2); towerG.add(col);
    }
    const cap = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.22, 8, 32), metal); cap.rotation.x = Math.PI / 2; cap.position.y = 50; towerG.add(cap);

    // 周边暗色高楼（带窗格）
    const winTex = gridTex(32, 256, 'rgba(176,214,222,0.6)', 2, 2);
    // 注：gridTex 为共享纹理，克隆用于不同重复
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU + 0.62;
      const rad = 9.6 + (k % 3) * 2.6;
      const w = 3.6 + (k % 3) * 1.4, h = 46 + (k % 4) * 9, d = 4.2 + ((k + 1) % 3) * 1.2;
      const tx = winTex.clone(); tx.needsUpdate = true; tx.repeat.set(Math.round(w * 1.4), Math.round(h * 0.42));
      const mat = new THREE.MeshStandardMaterial({ color: 0x0a1317, metalness: 0.75, roughness: 0.42, envMapIntensity: 0.5, map: tx, emissive: 0x7fa9b4, emissiveMap: tx, emissiveIntensity: 0.5 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(Math.cos(a) * rad, h / 2 - 4, Math.sin(a) * rad); b.rotation.y = -a + Math.PI / 2; rig.add(b);
    }
    // 竖向亮条（窗灯 / 反光）
    for (let k = 0; k < 20; k++) {
      const a = rnd() * TAU, rad = 5.4 + rnd() * 3.4;
      const st = streakSprite(0xd4eef2, 0.32 + rnd() * 0.3, 1, 1, true);
      st.scale.set(0.35 + rnd() * 0.4, 4 + rnd() * 10, 1);
      st.material.rotation = Math.PI / 2;
      st.position.set(Math.cos(a) * rad, 2 + rnd() * 34, Math.sin(a) * rad);
      rig.add(st); streaks.push({ st, base: st.material.opacity, ph: rnd() * 6 });
    }
    // 光晕
    glowA = namedGlow('teal', 0xbfe2e8, 0.35, 24); glowA.position.set(2, 34, -6); sc.add(glowA);
    glowB = namedGlow('white', 0xffffff, 0.45, 16); glowB.position.set(-0.5, 40, -3); sc.add(glowB);
    sc.add(dustField(70, [26, 30, 18], 7, 0xd6eef0, 0.1, 0.5));

    // ── DOM：横向拖影与故障切片 ──
    const r = s.domRoot;
    streakCv = document.createElement('canvas'); streakCv.width = 480; streakCv.height = 270;
    Object.assign(streakCv.style, { position: 'absolute', left: 0, top: 0, width: '1920px', height: '1080px', opacity: '0.5', mixBlendMode: 'screen' });
    r.appendChild(streakCv);
    streakCv2 = document.createElement('canvas'); streakCv2.width = 480; streakCv2.height = 270;
    Object.assign(streakCv2.style, { position: 'absolute', left: 0, top: 0, width: '1920px', height: '1080px', opacity: '0.0' });
    r.appendChild(streakCv2);
  };
  s.update = (t, app) => {
    const lt = t - 53.30, u = clamp(lt / 4.9);
    bgQuad.userData.u.uTime.value = t;
    const e = smooth(u) * 0.4 + u * 0.6;
    const cam = s.camera;
    cam.position.set(lerp(-1.4, 1.3, e) + Math.sin(lt * 0.7) * 0.22, lerp(-1.6, 2.6, e), lerp(10.2, 8.0, e));
    cam.lookAt(lerp(0.3, -0.3, e), lerp(13.0, 18.0, e), -1.0);
    cam.rotation.z = lerp(0.16, -0.10, e) + Math.sin(lt * 1.1) * 0.02;
    s.rig.rotation.y = lt * 0.14;
    s.towerG.rotation.y = lt * 0.22;
    s.towerG.position.x = Math.sin(lt * 0.8) * 0.25;
    for (const k of streaks) k.st.material.opacity = k.base * (0.55 + 0.45 * Math.sin(t * 5 + k.ph));
    // 拖影层：12.5fps 重绘
    const tick = Math.floor(t * 12.5);
    if (tick !== streakTick) {
      streakTick = tick;
      const x = streakCv.getContext('2d'); const W = 480, H = 270; const rnd = mulberry32(tick * 53 + 17);
      x.clearRect(0, 0, W, H);
      for (let i = 0; i < 22; i++) {
        const y = rnd() * H, len = 40 + rnd() * 360, x0 = rnd() * W - len * 0.4, a = 0.04 + rnd() * 0.16, th = 0.6 + rnd() * 1.6;
        const g = x.createLinearGradient(x0, 0, x0 + len, 0);
        g.addColorStop(0, 'rgba(200,230,235,0)'); g.addColorStop(0.5, `rgba(214,240,244,${a})`); g.addColorStop(1, 'rgba(200,230,235,0)');
        x.fillStyle = g; x.fillRect(x0, y, len, th);
      }
    }
    // 切镜瞬间白闪 / 故障
    const gl1 = env(t, 53.30, 53.36, 53.46, 53.62);
    const gl2 = env(t, 57.28, 57.38, 57.48, 57.70);
    const gl = Math.max(gl1, gl2);
    streakCv.style.transform = gl > 0.02 ? `translateX(${((Math.floor(t * 25) % 3 - 1) * 14 * gl).toFixed(0)}px)` : 'none';
    streakCv2.style.opacity = (gl * 0.5).toFixed(2);
    if (gl > 0.02) { streakCv2.style.background = `repeating-linear-gradient(0deg, rgba(220,240,240,${(0.25 * gl).toFixed(2)}) 0px, rgba(220,240,240,${(0.25 * gl).toFixed(2)}) 2px, transparent 2px, transparent 7px)`; }
    app.post.set({
      grain: 0.09, vignette: 0.42, exposure: 1.0 + 0.06 * e, contrast: 1.06, sat: 0.58, tint: [0.92, 1.0, 1.03],
      ca: 0.0022 + 0.004 * gl, scan: 0.016, flashAmt: Math.max(0.55 * (1 - seg(t, 53.30, 53.52)), 0.3 * gl), flash: [0.86, 0.95, 0.96], fade: 1,
    });
    app.post.setBloom(0.5, 0.78, 0.62);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 18 wire [58.20, 63.20) — 黑底线稿机械（线框 + 网格地 + 十字星点）
// ════════════════════════════════════════════════════════════════════════════
export function shotWire(app) {
  const s = makeGL(app, 'wire', 58.20, 63.20, 44);
  let bgQuad, root, gridG, plusSvg, plusEls = [];
  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.004, 0.007, 0.009], [0.008, 0.013, 0.015], [0.004, 0.007, 0.008], { vig: 0.3 });
    sc.add(bgQuad);
    root = new THREE.Group(); sc.add(root); s.root = root;
    const fill = () => new THREE.MeshBasicMaterial({ color: 0x04090a, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const mk = (name, pos, rot, scl, edgeOp = 0.72, th = 18) => {
      const g = instance(app, name, fill());
      addEdges(g, 0xd2efe8, edgeOp, th, true);
      g.position.set(...pos); g.rotation.set(...rot); g.scale.setScalar(scl);
      root.add(g); return g;
    };
    // 主体：大型舰体 + 引擎组 + 环形结构，拼成线稿总成
    mk('ship_carrier', [-2.2, 0.9, 0], [0.25, 0.45, 1.15], 0.95, 0.85, 11);
    mk('ship_carrier', [-4.6, -1.0, -2.2], [0.4, 0.9, 2.4], 0.7, 0.7, 13);
    mk('engine_pod', [3.1, 2.2, -2.0], [0.5, 0.2, 1.1], 0.95, 0.88, 11);
    mk('engine_pod', [2.7, -1.8, -1.8], [0.3, 0.5, 2.6], 0.85, 0.88, 11);
    mk('engine_pod', [-0.6, 3.0, -2.6], [0.9, 0.6, 0.4], 0.6, 0.7, 13);
    mk('ship_hero', [1.5, -0.1, -1.0], [0.1, 0.4, 2.1], 0.62, 0.75, 12);
    mk('ship_hero', [-3.4, 2.6, -1.6], [0.3, 0.2, 1.0], 0.5, 0.7, 13);
    mk('chip', [-4.0, -2.0, -1.2], [0.2, 0.5, 0.6], 0.85, 0.72, 14);
    mk('chip', [-5.6, 0.4, -2.6], [0.6, 0.9, 0.2], 0.7, 0.62, 14);
    mk('ring_station', [3.4, 0.5, -3.8], [0.95, 0.35, 0.25], 0.46, 0.72, 14);
    mk('ring_station', [-0.8, -2.6, -3.4], [0.4, 0.2, 0.9], 0.3, 0.6, 16);
    mk('tower', [-5.0, -1.4, -4.6], [0.1, 0.5, 0.55], 0.24, 0.6, 16);
    mk('monolith', [-1.0, -3.4, 1.2], [0.2, 0.3, 0.9], 1.1, 0.6, 18);
    // 细长连接杆
    const rnd = mulberry32(4242);
    for (let i = 0; i < 14; i++) {
      const a = rnd() * TAU, r0 = 1.4 + rnd() * 3, len = 3 + rnd() * 6;
      const st = streakSprite(0xbfe4e0, 0.5, 0.06, len, true);
      st.position.set(Math.cos(a) * r0, Math.sin(a) * r0 * 0.6, -2 - rnd() * 3);
      st.material.rotation = rnd() * TAU; st.scale.set(0.08, len, 1);
      root.add(st);
    }
    // 网格地平线（右下倾斜）
    const gp = [];
    for (let i = -14; i <= 14; i++) gp.push(i * 4, -6.2, -60, i * 4, -6.2, 14);
    for (let k = -12; k <= 4; k++) gp.push(-56, -6.2, k * 5.5, 56, -6.2, k * 5.5);
    gridG = lineSegs(gp, 0x6c989f, 0.46, true); gridG.rotation.set(0.0, 0.18, -0.2); gridG.position.y = 0.6; sc.add(gridG); s.gridG = gridG;

    // DOM：小十字星
    const r = s.domRoot;
    plusSvg = mkSvg('0 0 1920 1080', 'position:absolute;left:0;top:0;width:1920px;height:1080px');
    const r2 = mulberry32(808);
    for (let i = 0; i < 54; i++) {
      const x = 60 + r2() * 1800, y = 90 + r2() * 880, sz = 4 + r2() * 6;
      const o = 0.35 + r2() * 0.55;
      plusSvg.innerHTML += `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) rotate(${(r2() * 40 - 20).toFixed(0)})" opacity="${o.toFixed(2)}"><path d="M ${-sz} 0 H ${sz} M 0 ${-sz} V ${sz}" stroke="rgba(226,244,240,.9)" stroke-width="1.8"/><path d="M ${-sz * 0.5} ${-sz * 0.5} L ${sz * 0.5} ${sz * 0.5} M ${sz * 0.5} ${-sz * 0.5} L ${-sz * 0.5} ${sz * 0.5}" stroke="rgba(226,244,240,.55)" stroke-width="1.2"/></g>`;
      plusEls.push(o);
    }
    r.appendChild(plusSvg);
  };
  s.update = (t, app) => {
    const lt = t - 58.20, u = clamp(lt / 5.0);
    bgQuad.userData.u.uTime.value = t;
    const e = smooth(u);
    const cam = s.camera;
    cam.position.set(lerp(-2.6, 1.8, e) + Math.sin(lt * 0.9) * 0.4, lerp(0.2, -0.4, e) + Math.sin(lt * 0.6) * 0.3, lerp(6.6, 9.4, e));
    cam.lookAt(lerp(-0.2, 0.6, e), lerp(0.2, -0.2, e), 0);
    cam.rotation.z = lerp(-0.06, 0.05, e);
    s.root.rotation.y = lerp(0.55, -0.35, e) + lt * 0.045;
    s.root.rotation.z = lerp(0.12, -0.08, e);
    s.root.position.set(lerp(1.4, -1.6, e), lerp(-0.2, 0.4, e), 0);
    s.root.scale.setScalar(lerp(1.02, 1.26, e));
    s.gridG.position.z = 0;
    // 十字星闪烁
    plusSvg.style.opacity = (0.6 + 0.4 * Math.sin(t * 4.2)).toFixed(2);
    plusSvg.style.transform = `translate(${(Math.sin(lt * 0.8) * 10).toFixed(1)}px, ${(Math.cos(lt * 0.6) * 8).toFixed(1)}px)`;
    app.post.set({
      grain: 0.07, vignette: 0.32, exposure: 0.98, contrast: 1.06, sat: 0.92, tint: [0.93, 1.0, 1.0],
      ca: 0.001 + 0.002 * env(t, 59.9, 60.05, 60.1, 60.3), scan: 0.012,
      fade: smooth(seg(t, 58.20, 58.52)) * (1 - smooth(seg(t, 63.02, 63.20))), flashAmt: 0.2 * env(t, 60.0, 60.06, 60.1, 60.25), flash: [0.8, 0.92, 0.94],
    });
    app.post.setBloom(0.46, 0.72, 0.56);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 19 uiv [63.20, 68.36) — 黑场极简图解：大字逐词出现 + 放射舰群 + 故障胶片条 + 奶油光束
// ════════════════════════════════════════════════════════════════════════════
function drawPatch(w, h, seed) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); const rnd = mulberry32(seed);
  x.clearRect(0, 0, w, h);
  // 斜向斑驳长条（近似原片小型舰体纹理贴片）
  const n = 46;
  for (let i = 0; i < n; i++) {
    const g = rnd();
    x.fillStyle = g > 0.72 ? `rgba(232,240,228,${0.5 + rnd() * 0.45})` : g > 0.42 ? `rgba(160,176,160,${0.4 + rnd() * 0.45})` : g > 0.2 ? `rgba(84,104,98,${0.4 + rnd() * 0.4})` : `rgba(24,36,36,${0.4 + rnd() * 0.4})`;
    const px = rnd() * w, py = h * 0.5 + (rnd() - 0.5) * h * 0.8;
    x.save(); x.translate(px, py); x.rotate((rnd() - 0.5) * 0.5);
    x.fillRect(0, 0, 4 + rnd() * w * 0.28, 1 + rnd() * h * 0.22); x.restore();
  }
  // 中部亮带
  const gr = x.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, 'rgba(220,232,214,0)'); gr.addColorStop(0.25, 'rgba(220,232,214,.4)'); gr.addColorStop(0.75, 'rgba(220,232,214,.45)'); gr.addColorStop(1, 'rgba(220,232,214,0)');
  x.fillStyle = gr; x.fillRect(0, h * 0.3, w, h * 0.4);
  x.globalCompositeOperation = 'destination-in';
  const edge = x.createLinearGradient(0, 0, w, 0); edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(0.12, 'rgba(0,0,0,1)'); edge.addColorStop(0.88, 'rgba(0,0,0,1)'); edge.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = edge; x.fillRect(0, 0, w, h);
  return cv;
}

// 俯视飞船（蓝图线稿质感）：船头朝 +x，自绘到小画布后作为 DOM 贴片参与放射阵列
function drawShip(x, w, h, seed, variant = 0) {
  const rnd = mulberry32(seed * 97 + 13);
  x.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2, hw = w * 0.455, hh = h * 0.37;
  // 船体轮廓
  const hull = new Path2D();
  hull.moveTo(cx + hw, cy);
  hull.lineTo(cx + hw * 0.66, cy + hh * 0.70);
  hull.lineTo(cx + hw * 0.28, cy + hh);
  hull.lineTo(cx - hw * 0.70, cy + hh);
  hull.lineTo(cx - hw * 0.93, cy + hh * 0.62);
  hull.lineTo(cx - hw * 0.93, cy - hh * 0.62);
  hull.lineTo(cx - hw * 0.70, cy - hh);
  hull.lineTo(cx + hw * 0.28, cy - hh);
  hull.lineTo(cx + hw * 0.66, cy - hh * 0.70);
  hull.closePath();
  x.save(); x.clip(hull);
  // 底色 + 甲板亮块
  x.fillStyle = 'rgba(22,38,40,0.94)'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 54; i++) {
    const bw = w * (0.03 + rnd() * 0.11), bh = h * (0.06 + rnd() * 0.34);
    const bx = cx - hw + rnd() * w * 0.9, by = cy - hh + rnd() * h * 0.72;
    const lum = rnd();
    x.fillStyle = lum > 0.6 ? `rgba(232,236,214,${(0.5 + rnd() * 0.45).toFixed(2)})` : lum > 0.3 ? `rgba(146,172,166,${(0.35 + rnd() * 0.4).toFixed(2)})` : `rgba(58,90,94,${(0.4 + rnd() * 0.35).toFixed(2)})`;
    x.fillRect(bx, by, bw, bh);
  }
  // 甲板分段梁
  x.strokeStyle = 'rgba(236,240,220,0.5)'; x.lineWidth = Math.max(1, h * 0.016);
  for (let i = 0; i < 13; i++) { const px = cx - hw + (i + 0.5) / 13 * w * 0.9; x.beginPath(); x.moveTo(px, cy - hh); x.lineTo(px + (rnd() - 0.5) * 5, cy + hh); x.stroke(); }
  // 甲板中线
  x.strokeStyle = 'rgba(244,246,228,0.5)'; x.lineWidth = Math.max(1, h * 0.02);
  x.beginPath(); x.moveTo(cx - hw * 0.9, cy); x.lineTo(cx + hw * 0.86, cy); x.stroke();
  x.restore();
  // 上层建筑（舰桥 / 塔台 / 小窗）
  const nb = 3 + Math.floor(rnd() * 3) + (variant ? 1 : 0);
  for (let i = 0; i < nb; i++) {
    const t = 0.1 + rnd() * 0.62, bx = cx - hw + t * w * 0.8, bw = w * (0.07 + rnd() * 0.12), bh = h * (0.2 + rnd() * 0.36);
    x.fillStyle = `rgba(238,240,220,${(0.72 + rnd() * 0.26).toFixed(2)})`;
    x.fillRect(bx, cy - bh / 2, bw, bh);
    x.strokeStyle = 'rgba(18,32,34,0.85)'; x.lineWidth = 1.1; x.strokeRect(bx, cy - bh / 2, bw, bh);
    x.fillStyle = 'rgba(22,38,40,0.72)';
    const nw = Math.max(2, Math.round(bw / (w * 0.028)));
    for (let k = 0; k < nw; k++) x.fillRect(bx + 2 + k * (bw - 4) / nw, cy - bh / 2 + 2, Math.max(1, (bw - 4) / nw - 1.6), Math.max(1, bh * 0.16));
  }
  // 船尾喷口
  x.fillStyle = 'rgba(232,236,214,0.82)';
  for (let i = -1; i <= 1; i++) x.fillRect(cx - hw * 0.985, cy + i * hh * 0.42 - hh * 0.1, w * 0.036, hh * 0.2);
  // 船头探针
  x.strokeStyle = 'rgba(246,246,230,0.86)'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(cx + hw * 0.8, cy); x.lineTo(cx + hw * 1.12, cy); x.stroke();
  x.beginPath(); x.moveTo(cx + hw * 0.92, cy); x.lineTo(cx + hw * 1.04, cy - hh * 0.34); x.stroke();
  // 外轮廓
  x.strokeStyle = 'rgba(246,246,228,0.94)'; x.lineWidth = Math.max(1.4, h * 0.028); x.stroke(hull);
  // 细碎噪点（模型颗粒感）
  for (let i = 0; i < 70; i++) {
    const px = cx + (rnd() - 0.5) * hw * 1.9, py = cy + (rnd() - 0.5) * hh * 2;
    if (!x.isPointInPath(hull, px, py)) continue;
    x.fillStyle = rnd() > 0.5 ? `rgba(246,246,230,${(rnd() * 0.5).toFixed(2)})` : `rgba(8,18,20,${(rnd() * 0.5).toFixed(2)})`;
    x.fillRect(px, py, 1 + rnd() * 2.2, 1 + rnd() * 1.6);
  }
}

export function shotUiv(app) {
  const s = makeGL(app, 'uiv', 63.20, 68.36, 40);
  const K40 = 2 * Math.tan(20 * Math.PI / 180) * 40 / 1080;      // z=0 平面 1px 对应的世界长度
  const RAWW = { ship_carrier: 19.3, ship_hero: 11.15 };
  let bgQuad, shipGrp, ships = [], fxSvg, wordEls = {}, wordBlocks = {}, stripCv, beamEl, scanEl, scanEl2, stripTick = -1, glowEl;
  s.build = () => {
    const r = s.domRoot, sc = s.scene;
    // WebGL 底：近黑渐变（DOM 层透明叠加其上）
    bgQuad = gradQuad([0.006, 0.010, 0.012], [0.012, 0.020, 0.022], [0.006, 0.010, 0.012], { vig: 0.45 });
    sc.add(bgQuad);

    // 放射飞船阵列：复用 11s「X 光舰队」的 ship_carrier / ship_hero 模型（俯视放射 + 风车式摆向）
    s.camera.position.set(0, 0, 40); s.camera.lookAt(0, 0, 0);
    shipGrp = new THREE.Group(); shipGrp.position.set(0, -12 * K40, 0); sc.add(shipGrp);
    const ghost = new THREE.MeshBasicMaterial({ color: 0x9fc9d2, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    // [角度deg(屏幕坐标, 下为正), 半径px, 船长px, 模型, 相对径向偏转deg, z, 翻转]
    const shipDefs = [
      [82, 168, 172, 'ship_hero', 12, 0.6, 0],
      [100, 150, 150, 'ship_carrier', -12, 0.4, 0],
      [158, 208, 226, 'ship_carrier', 24, 0.0, 0],
      [188, 212, 236, 'ship_carrier', -16, 0.0, 0],
      [-168, 160, 150, 'ship_hero', 18, 0.7, 0],
      [-10, 226, 232, 'ship_carrier', -14, 0.2, 0],
      [16, 184, 164, 'ship_hero', 12, 0.8, 0],
      [-36, 220, 208, 'ship_hero', -22, 0.4, 0],
      [50, 200, 164, 'ship_carrier', 16, 0.6, 0],
      [128, 112, 92, 'ship_hero', 6, 0.9, 0],
      [-64, 110, 90, 'ship_hero', -8, 0.9, 0],
      [64, 86, 68, 'ship_hero', -4, 1.0, 0],
      [-86, 68, 60, 'ship_hero', 6, 1.0, 0],
    ];
    for (const [deg, dist, len, model, tilt, z, flip] of shipDefs) {
      const a = deg * Math.PI / 180;
      const m = ghost.clone(); m.opacity = 0.10 + 0.05 * (len / 236);
      const g = instance(app, model, m);
      addEdges(g, 0xd2ecee, 0.34, 26);
      (g.userData.edges || []).forEach((e) => { e.material.opacity = 0.30; });
      const holder = new THREE.Group();
      holder.add(g);
      const kz = K40 * (40 - z) / 40;
      holder.position.set(Math.cos(a) * dist * kz, -Math.sin(a) * dist * kz, z);
      holder.rotation.z = -(a + tilt * Math.PI / 180) + (flip ? Math.PI : 0);
      holder.scale.setScalar(len * kz / RAWW[model] * 0.58);
      shipGrp.add(holder);
      ships.push({ holder, g, baseRot: holder.rotation.z, ph: deg * 0.05, mat: m, baseOp: m.opacity });
    }

    // 放射图解层
    fxSvg = mkSvg('0 0 1920 1080', 'position:absolute;left:0;top:0;width:1920px;height:1080px');
    let g = '';
    // 大圆
    g += `<circle cx="960" cy="560" r="760" fill="none" stroke="rgba(96,158,164,.5)" stroke-width="1.6"/>`;
    // 上下水平细线
    g += `<path d="M 0 388 H 1920 M 0 780 H 1920" stroke="rgba(150,172,172,.34)" stroke-width="1.3"/>`;
    // 中心环
    g += `<g fill="none" stroke="rgba(150,186,188,.4)" stroke-width="1.2">`;
    for (const rr of [46, 86, 132, 186]) g += `<circle cx="960" cy="552" r="${rr}" ${rr === 132 ? 'stroke-dasharray="4 7"' : ''}/>`;
    g += `</g>`;
    // 放射辐条
    const rr = mulberry32(63);
    g += `<g stroke="rgba(150,180,182,.42)" stroke-width="1.1">`;
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * TAU + rr() * 0.08; const r0 = 40 + rr() * 30, r1 = 230 + rr() * 240;
      g += `<path d="M ${(960 + Math.cos(a) * r0).toFixed(1)} ${(552 + Math.sin(a) * r0).toFixed(1)} L ${(960 + Math.cos(a) * r1).toFixed(1)} ${(552 + Math.sin(a) * r1).toFixed(1)}"/>`;
    }
    g += `</g>`;
    fxSvg.innerHTML = g;
    r.appendChild(fxSvg);

    // 中心光团
    glowEl = document.createElement('div');
    Object.assign(glowEl.style, { position: 'absolute', left: '824px', top: '416px', width: '272px', height: '272px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(250,250,236,.96) 0%, rgba(244,246,224,.86) 6%, rgba(204,220,204,.44) 16%, rgba(128,160,160,.17) 36%, rgba(60,90,92,0) 66%)' });
    r.appendChild(glowEl);

    // 中央空间站（小环 + 亮核 + 停靠臂）
    {
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 320;
      const x = cv.getContext('2d'); x.scale(2, 2); x.translate(80, 80);
      x.strokeStyle = 'rgba(238,242,222,0.9)'; x.lineWidth = 1.6;
      x.beginPath(); x.arc(0, 0, 30, 0, Math.PI * 2); x.stroke();
      x.setLineDash([3, 4]); x.beginPath(); x.arc(0, 0, 41, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; x.beginPath(); x.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); x.lineTo(Math.cos(a) * 33, Math.sin(a) * 33); x.stroke(); x.fillStyle = 'rgba(244,246,228,0.92)'; x.fillRect(Math.cos(a) * 34 - 3, Math.sin(a) * 34 - 2.4, 6, 4.8); }
      x.fillStyle = 'rgba(250,250,236,0.96)'; x.beginPath(); x.arc(0, 0, 8.5, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(250,250,236,0.9)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(-24, 0); x.lineTo(24, 0); x.stroke();
      Object.assign(cv.style, { position: 'absolute', left: (960 - 80) + 'px', top: (552 - 80) + 'px', width: '160px', height: '160px', opacity: '0', zIndex: '2' });
      r.appendChild(cv); s.stationCv = cv;
    }

    // 故障胶片条
    stripCv = document.createElement('canvas'); stripCv.width = 960; stripCv.height = 16;
    Object.assign(stripCv.style, { position: 'absolute', left: '0', top: '738px', width: '1920px', height: '32px', opacity: '0' });
    r.appendChild(stripCv);

    // 奶油光束
    beamEl = document.createElement('div');
    Object.assign(beamEl.style, { position: 'absolute', left: '0', top: '524px', width: '1920px', height: '40px', opacity: '0', background: 'linear-gradient(90deg, rgba(244,238,216,0) 0%, #f3edd7 5%, #fbf6e2 30%, #f3edd7 48%, #1a1c1a 48.3%, #1a1c1a 48.9%, #f8f3de 49.4%, #f3edd7 70%, #fbf6e2 92%, rgba(244,238,216,0) 100%)', boxShadow: '0 0 26px rgba(244,238,214,.45)' });
    r.appendChild(beamEl);

    // 扫描竖线
    scanEl = document.createElement('div'); Object.assign(scanEl.style, { position: 'absolute', left: '1044px', top: '150px', width: '2px', height: '800px', background: '#f4f2e4', opacity: '0' });
    scanEl2 = document.createElement('div'); Object.assign(scanEl2.style, { position: 'absolute', left: '1044px', top: '760px', width: '2px', height: '190px', background: '#f4f2e4', opacity: '0' });
    r.append(scanEl, scanEl2);

    // 文字
    const mk = (key, txt, x, y, opt = {}) => {
      const e = T(txt, x, y, { cls: (opt.cls || 'din') + ' slot', size: opt.size || 44, weight: opt.weight || 700, color: opt.color || '#f3f1e6', ls: opt.ls || '0.5px', ...(opt.raw || {}) });
      e.dataset.slot = opt.slot || key;
      if (opt.center) { e.style.left = '0'; e.style.width = '1920px'; e.style.textAlign = 'center'; }
      e.style.opacity = '0'; e.style.whiteSpace = 'pre';
      r.appendChild(e); wordEls[key] = e; return e;
    };
    mk('uivL1', TXT.uivL1, 306, 322, { slot: 'uivL1' });
    mk('uivL2', TXT.uivL2, 306, 384, { slot: 'uivL2' });
    mk('uivT1', TXT.uivT1, 0, 216, { slot: 'uivT1', center: true, weight: 700 });
    mk('uivT2', TXT.uivT2, 0, 296, { slot: 'uivT2', center: true, weight: 700 });
    mk('uivT3', TXT.uivT3, 1212, 386, { slot: 'uivT3', weight: 700 });
    mk('uivT4', TXT.uivT4, 1448, 452, { slot: 'uivT4', weight: 700 });
    mk('uivCenter', TXT.uivCenter, 534, 684, { slot: 'uivCenter', weight: 700 });
    const tag = T(`${TXT.uivTag}   ·   ${TXT.uivTag2}`, 46, 92, { cls: 'mono', size: 14, color: 'rgba(196,218,216,.6)', ls: '0.2em', opacity: 0 });
    r.appendChild(tag); wordEls.tag = tag;
    // 每个词先以实心白块出现，再横向收拢“翻开”成文字
    for (const k of ['uivL1', 'uivL2', 'uivCenter', 'uivT1', 'uivT2', 'uivT3', 'uivT4']) {
      const blk = document.createElement('div');
      Object.assign(blk.style, { position: 'absolute', background: '#f2efdb', opacity: '0', zIndex: '4', pointerEvents: 'none', willChange: 'transform, opacity' });
      r.appendChild(blk); wordBlocks[k] = blk;
    }
  };
  const we = (t, t0, t1) => smooth(seg(t, t0, t0 + 0.22)) * (1 - smooth(seg(t, t1 - 0.25, t1)));
  s.update = (t, app) => {
    const lt = t - 63.20;
    // 图解层入场
    s.domRoot.style.opacity = '1';
    fxSvg.style.opacity = (0.0 + 0.9 * smooth(seg(t, 63.2, 63.7))).toFixed(3);
    fxSvg.style.transform = `scale(${(1 + 0.03 * Math.sin(lt * 0.5)).toFixed(4)})`;
    fxSvg.style.transformOrigin = '960px 552px';
    glowEl.style.opacity = (0.6 + 0.18 * Math.sin(t * 5.1) + 0.25 * smooth(seg(t, 67.0, 68.3))).toFixed(3);
    glowEl.style.transform = `scale(${(1 + 0.08 * Math.sin(t * 3.3)).toFixed(3)})`;
    // 飞船阵列（WebGL 模型）：整体缓慢绕心旋转漂移，每艘轻微摆动，末段向中心收拢
    bgQuad.userData.u.uTime.value = t;
    const shrink = 1 - 0.10 * smooth(seg(t, 67.2, 68.36));
    shipGrp.rotation.z = lt * 0.028;
    shipGrp.scale.setScalar(shrink);
    const shipOn = smooth(seg(t, 63.02, 63.55));
    for (const sh of ships) {
      sh.holder.rotation.z = sh.baseRot + Math.sin(t * 0.8 + sh.ph) * 0.05;
      sh.mat.opacity = sh.baseOp * shipOn;
    }
    if (s.stationCv) s.stationCv.style.opacity = (smooth(seg(t, 63.0, 63.4)) * (0.92 + 0.08 * Math.sin(t * 6.2))).toFixed(3);
    // 故障胶片条
    const sk = seg(t, 64.5, 64.9) * (1 - smooth(seg(t, 68.2, 68.36)));
    if (sk > 0) {
      const tick = Math.floor(t * 12.5);
      if (tick !== stripTick) {
        stripTick = tick;
        const x = stripCv.getContext('2d'); const W = 960, H = 16; const rnd = mulberry32(tick * 41 + 9);
        x.clearRect(0, 0, W, H);
        const bands = [[4, 150], [172, 86], [278, 190], [504, 228], [748, 208]];
        for (const [x0, bw] of bands) {
          x.save(); x.beginPath(); x.rect(x0, 0, bw, H); x.clip();
          x.fillStyle = '#0d2024'; x.fillRect(x0, 0, bw, H);
          for (let i = 0; i < 26; i++) {
            const g = rnd(); x.fillStyle = g > 0.72 ? `rgba(240,240,220,${0.6 + rnd() * 0.4})` : g > 0.45 ? `rgba(120,160,164,${0.4 + rnd() * 0.4})` : g > 0.25 ? `rgba(226,214,160,${0.3 + rnd() * 0.4})` : `rgba(30,52,58,${0.5})`;
            x.fillRect(x0 + rnd() * bw, rnd() * H, 2 + rnd() * bw * 0.3, 1 + rnd() * 9);
          }
          x.restore();
        }
      }
      stripCv.style.opacity = sk.toFixed(3);
    } else stripCv.style.opacity = '0';
    // 光束
    const bk = smooth(seg(t, 67.95, 68.25));
    beamEl.style.opacity = bk.toFixed(3);
    beamEl.style.transform = `scaleX(${lerp(0.3, 1, easeOutCubic(seg(t, 67.95, 68.3))).toFixed(4)})`;
    // 扫描线
    const scK = smooth(seg(t, 65.15, 65.45)) * (1 - smooth(seg(t, 68.1, 68.36)));
    const sx = 1044 + Math.sin(lt * 1.5) * 46 * smooth(seg(t, 65.6, 67.5));
    scanEl.style.opacity = (scK * 0.92).toFixed(3); scanEl.style.left = sx.toFixed(1) + 'px';
    scanEl2.style.opacity = (scK * 0.8).toFixed(3); scanEl2.style.left = sx.toFixed(1) + 'px';
    // 文字时间线：先出实心白块，白块横向收拢“翻开”成文字（XIKM 早于 BEFORE）
    // 白块几何：按文字实际排版盒测量（字体加载前后多测几帧）
    const measureBlocks = () => {
      const r0 = s.domRoot.getBoundingClientRect(); const sc = (r0.width / 1920) || 1;
      for (const k in wordBlocks) {
        const e = wordEls[k], blk = wordBlocks[k];
        const rng = document.createRange(); rng.selectNodeContents(e);
        const b = rng.getBoundingClientRect();
        const x = (b.left - r0.left) / sc, y = (b.top - r0.top) / sc, tw = b.width / sc, th = b.height / sc;
        Object.assign(blk.style, { left: (x - 2).toFixed(1) + 'px', top: (y + th * 0.16).toFixed(1) + 'px', width: (tw + 4).toFixed(1) + 'px', height: (th * 0.72).toFixed(1) + 'px', transformOrigin: '0 50%' });
      }
    };
    if (!s._blk) { s._blk = true; measureBlocks(); }
    if (lt < 0.7) measureBlocks();
    const T0W = { uivL1: 63.55, uivL2: 63.85, uivCenter: 64.90, uivT1: 65.55, uivT2: 66.20, uivT3: 66.80, uivT4: 67.40 };
    for (const k in T0W) {
      const a = T0W[k]; const e = wordEls[k]; const blk = wordBlocks[k];
      const ta = a + 0.27;                                   // 白块停留约 0.2s 后翻成文字
      const o = we(t, ta, 68.3); e.style.opacity = o.toFixed(3);
      e.style.transform = `translateY(${((1 - smooth(seg(t, ta, ta + 0.3))) * (k === 'uivL1' || k === 'uivL2' ? 0 : 10)).toFixed(1)}px)`;
      const appear = smooth(seg(t, a, a + 0.08));
      const wv = seg(t, a + 0.19, a + 0.33);
      blk.style.opacity = (appear * (1 - smooth(seg(t, a + 0.30, a + 0.36)))).toFixed(3);
      blk.style.transform = `scaleX(${lerp(1, 0.03, easeInCubic(wv)).toFixed(4)})`;
    }
    wordEls.tag.style.opacity = (0.7 * smooth(seg(t, 63.4, 63.9))).toFixed(2);
    // 调色：结尾渐亮进入闪光
    const pre = smooth(seg(t, 68.15, 68.36));
    if (pre > 0.002) app.setFlash(0.42 * pre, '#fbfaf0');
    app.post.set({ grain: 0.05, vignette: 0.36, exposure: 0.98 + 0.1 * pre, contrast: 1.05, sat: 0.95, tint: [0.97, 1.0, 0.985], ca: 0.0008 + 0.0015 * pre, scan: 0.006, flashAmt: 0, flash: [1, 1, 0.96], fade: 1 });
    app.post.setBloom(0.3, 0.7, 0.7);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 20 glyphFlux [68.36, 70.80) — 图标涡流：放射光翼 + 环形徽章阵列向镜头冲出
// ════════════════════════════════════════════════════════════════════════════
export function shotGlyphFlux(app) {
  const s = makeDOM(app, 'glyphflux', 68.36, 70.80);
  let field, fxSvg, glowEl, tiles = [];
  s.build = () => {
    const r = s.domRoot;
    r.style.background = '#020405';
    r.style.overflow = 'hidden';
    // 放射光翼
    fxSvg = mkSvg('0 0 1920 1080', 'position:absolute;left:0;top:0;width:1920px;height:1080px');
    let g = `<defs><filter id="gfGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
    g += `<g fill="none" stroke-linecap="round" filter="url(#gfGlow)">`;
    const rnd = mulberry32(6868);
    // 左右光翼（大量细长白线斜向散开）
    for (const side of [-1, 1]) {
      for (let i = 0; i < 54; i++) {
        const t0 = rnd(); const y0 = 240 + t0 * 470 + (rnd() - 0.5) * 50;
        const x0 = 960 + side * (130 + rnd() * 120);
        const x1 = 960 + side * (300 + rnd() * 520), y1 = 110 + rnd() * 780;
        const o = 0.1 + rnd() * 0.42;
        g += `<path d="M ${x0.toFixed(0)} ${y0.toFixed(0)} L ${x1.toFixed(0)} ${y1.toFixed(0)}" stroke="rgba(224,240,236,${o.toFixed(2)})" stroke-width="${(0.6 + rnd() * 1.5).toFixed(1)}"/>`;
      }
    }
    // 中心爆发线
    for (let i = 0; i < 64; i++) {
      const a = rnd() * TAU, r0 = 26 + rnd() * 60, r1 = r0 + 60 + rnd() * 260;
      const o = 0.1 + rnd() * 0.36;
      g += `<path d="M ${(960 + Math.cos(a) * r0).toFixed(0)} ${(552 + Math.sin(a) * r0).toFixed(0)} L ${(960 + Math.cos(a) * r1).toFixed(0)} ${(552 + Math.sin(a) * r1).toFixed(0)}" stroke="rgba(230,242,234,${o.toFixed(2)})" stroke-width="${(0.6 + rnd() * 1.3).toFixed(1)}"/>`;
    }
    // 同心大环
    g += `<g stroke="rgba(234,242,234,.82)">`;
    for (const rr of [58, 124, 196, 268, 400, 560, 740]) g += `<circle cx="960" cy="552" r="${rr}" stroke-width="${rr > 300 ? 2.8 : 1.8}" ${rr === 400 ? 'stroke-dasharray="6 10"' : ''}/>`;
    g += `</g></g>`;
    // 顶部结构弧（大碗状）
    g += `<g fill="none" stroke="rgba(226,238,230,.45)" stroke-width="2"><path d="M 640 60 C 700 210, 1220 210, 1280 60"/><path d="M 720 60 C 760 150, 1160 150, 1200 60"/><path d="M 800 60 V 180 M 1120 60 V 180"/><path d="M 860 160 h 200"/></g>`;
    fxSvg.innerHTML = g;
    r.appendChild(fxSvg);

    // 中心辉光
    glowEl = document.createElement('div');
    Object.assign(glowEl.style, { position: 'absolute', left: '830px', top: '422px', width: '260px', height: '260px', background: 'radial-gradient(circle, rgba(250,250,238,1) 0%, rgba(226,236,222,.75) 14%, rgba(160,190,186,.32) 34%, rgba(90,120,122,.1) 55%, rgba(0,0,0,0) 72%)' });
    r.appendChild(glowEl);

    // 图标阵列
    field = document.createElement('div');
    Object.assign(field.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', transformOrigin: '960px 552px' });
    r.appendChild(field);
    const defs = [
      [388, 466, 12], [400, 622, 12], [514, 466, 2], [578, 668, 12], [676, 334, 12], [711, 424, 4], [711, 676, 12], [768, 697, 12],
      [800, 459, 8], [853, 530, 0], [853, 658, 4], [898, 274, 4], [907, 424, 6], [907, 829, 12], [960, 530, 9], [1004, 338, 8],
      [1028, 423, 10], [1028, 829, 12], [1067, 530, 4], [1102, 823, 12], [1120, 290, 1], [1141, 533, 0], [1173, 600, 2], [1273, 565, 6],
      [1306, 590, 4], [1319, 487, 4], [1405, 471, 4], [1431, 622, 12], [1504, 732, 12], [1511, 466, 8], [1522, 622, 10], [1209, 595, 4],
    ];
    // 瓷砖填充图案：ARG 截图里那排门户图标（抹除體 / 開發所 / 收容室 / 開發部 管理層 / 檔案文明 / G.O.D）
    const ICONS = ['erase_ink', 'kaifa_ink', 'shourong_ink', 'hex_ink', 'hash_ink', 'god_ink'];
    const ICON_BASE = new URL('./assets/arg/icons/', document.baseURI).href;
    defs.forEach(([x, y, kind], i) => {
      const sz = 66;
      const d = document.createElement('div');
      const x2 = 960 + (x - 960) * 0.86, y2 = 552 + (y - 552) * 0.86;
      Object.assign(d.style, { position: 'absolute', left: (x2 - sz / 2) + 'px', top: (y2 - sz / 2) + 'px', width: sz + 'px', height: sz + 'px', background: '#edf0db', boxShadow: '0 0 12px rgba(236,242,220,.3)', transformOrigin: '50% 50%' });
      const ic = ICONS[i % ICONS.length];
      const im = new Image();
      im.src = ICON_BASE + ic + '.png'; im.draggable = false;
      Object.assign(im.style, { position: 'absolute', left: '4px', top: '4px', width: (sz - 8) + 'px', height: (sz - 8) + 'px', objectFit: 'contain', pointerEvents: 'none' });
      d.appendChild(im); field.appendChild(d);
      tiles.push({ d, x, y, ic, ph: i * 1.7, dd: 0.86 + ((i * 7) % 5) * 0.04 });
    });
  };
  s.update = (t, app) => {
    const lt = t - 68.36;
    const zin = Math.pow(seg(t, 68.36, 70.72), 1.9);        // 冲刺缩放
    const grow = 0.86 + 0.16 * easeOutCubic(seg(t, 68.36, 69.1)) + 0.62 * zin;
    field.style.transform = `scale(${grow.toFixed(4)}) rotate(${(zin * 7 + Math.sin(lt * 1.4) * 1.2).toFixed(2)}deg)`;
    for (const q of tiles) {
      q.d.style.transform = `rotate(${(Math.sin(t * 1.8 + q.ph) * 3).toFixed(2)}deg) scale(${(q.dd + 0.05 * Math.sin(t * 3 + q.ph)).toFixed(3)})`;
    }
    fxSvg.style.transform = `scale(${(0.9 + 0.32 * zin + 0.08 * easeOutCubic(seg(t, 68.36, 69.0))).toFixed(4)}) rotate(${(zin * -3).toFixed(2)}deg)`;
    fxSvg.style.transformOrigin = '960px 552px';
    fxSvg.style.opacity = (0.5 + 0.5 * easeOutCubic(seg(t, 68.36, 68.9))).toFixed(3);
    glowEl.style.opacity = (0.85 + 0.15 * Math.sin(t * 6.5)).toFixed(3);
    glowEl.style.transform = `scale(${(0.9 + 0.8 * zin).toFixed(3)})`;
    const flashIn = Math.pow(1 - seg(t, 68.36, 68.50), 2.0);
    if (flashIn > 0.003) app.setFlash(0.9 * flashIn, '#f8faf4');
    s.domRoot.style.opacity = (1 - smooth(seg(t, 70.48, 70.78))).toFixed(3);
    app.post.set({
      grain: 0.07, vignette: 0.4, exposure: 1.0 + 0.12 * zin, contrast: 1.06, sat: 0.82, tint: [0.96, 1.0, 0.97],
      ca: 0.0012 + 0.003 * zin, scan: 0.01, flashAmt: 0, flash: [0.97, 1, 0.96],
      fade: 1,
    });
    app.post.setBloom(0.42 + 0.25 * zin, 0.74, 0.6);
  };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 21 blank [70.80, 77.00) — 留白：纯黑，不绘制任何内容
// ════════════════════════════════════════════════════════════════════════════
export function shotBlank(app) {
  const s = makeDOM(app, 'blank', 70.80, 77.00);
  s.build = () => { s.domRoot.style.background = '#000'; };
  s.update = () => { app.setFlash(0); };
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// 23 final [82.40, 90.88) — 终卡：按原片 CC#4 标题卡重排
//   暖米天光 + 中央竖条巨构（テール/青红条带）+ 雾带 + 大拱桥 + 水面倒影 + 两翼楼群 +
//   侧栏编号/细线 + 中央開發部（DEV-03）logo + 底部组合标 + 底部三色条
//   全程缓速拉远（对应原片 1.03→0.95）+ 85.35s 起渐黑
// ════════════════════════════════════════════════════════════════════════════
function paintFinalBg(cv) {
  const M = 100, MT = 48, MB = 72;                 // 画布外扩（镜头拉远时露边）
  const W = 1920 + M * 2, H = 1080 + MT + MB;
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  x.translate(M, MT);
  const rnd = mulberry32(87);
  const smoothPath = (pts, close = false) => {
    const n = pts.length;
    if (n < 2) return;
    x.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
      x.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (close) x.closePath();
  };
  const radial = (cx, cy, r, c0, c1, c2) => {
    const gg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    gg.addColorStop(0, c0); gg.addColorStop(0.5, c1); gg.addColorStop(1, c2);
    x.fillStyle = gg; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  };

  // ── 1. 天光基底（暖米 → 橄榄雾 → 深棕黑水面）────────────────────────────
  let g = x.createLinearGradient(0, -MT, 0, 1080 + MB);
  g.addColorStop(0.000, '#eedfd0');
  g.addColorStop(0.120, '#e7d4be');
  g.addColorStop(0.280, '#ddc5aa');
  g.addColorStop(0.430, '#c9b498');
  g.addColorStop(0.540, '#a8a084');
  g.addColorStop(0.620, '#83836b');
  g.addColorStop(0.680, '#686c58');
  g.addColorStop(0.740, '#565b4b');
  g.addColorStop(0.800, '#34362a');
  g.addColorStop(0.870, '#1c1712');
  g.addColorStop(0.930, '#14100c');
  g.addColorStop(1.000, '#0f0b09');
  x.fillStyle = g; x.fillRect(-M, -MT, W, H);

  // 左右暖光晕
  radial(300, 330, 470, 'rgba(255,240,216,.66)', 'rgba(255,228,198,.30)', 'rgba(255,228,198,0)');
  radial(1590, 330, 470, 'rgba(255,238,214,.58)', 'rgba(253,224,198,.26)', 'rgba(253,224,198,0)');

  // 斜向光柱（画在塔体之前：暗体把光束遮住，光只落在两翼亮背景上）
  const beam = (x1, y1, x2, y2, w, alpha) => {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    x.save(); x.filter = 'blur(24px)'; x.globalCompositeOperation = 'screen';
    x.translate(x1, y1); x.rotate(ang);
    const bg2 = x.createLinearGradient(0, 0, len, 0);
    bg2.addColorStop(0, 'rgba(255,242,220,' + alpha + ')'); bg2.addColorStop(0.62, 'rgba(255,238,212,' + (alpha * 0.72) + ')'); bg2.addColorStop(1, 'rgba(255,238,212,0)');
    x.fillStyle = bg2; x.fillRect(0, -w / 2, len, w);
    x.restore();
  };
  beam(560, -60, 40, 640, 130, 0.38);
  beam(1210, -60, 1830, 660, 140, 0.36);
  beam(200, 80, 520, 480, 60, 0.30);
  beam(1700, 100, 1360, 500, 60, 0.24);
  beam(700, -60, 430, 420, 70, 0.30);
  beam(1120, -60, 1400, 420, 70, 0.26);

  // ── 2. 中央巨构（离屏画布，底部渐隐进雾）────────────────────────────────
  const tc = document.createElement('canvas'); tc.width = W; tc.height = H;
  const tx = tc.getContext('2d'); tx.translate(M, MT);
  // 左侧暗体（顶部近黑 #0b0602，向下微暖）
  let lvg = tx.createLinearGradient(0, -MT, 0, 560);
  lvg.addColorStop(0.00, "#0b0602"); lvg.addColorStop(0.22, "#0d0804"); lvg.addColorStop(0.42, "#18110a"); lvg.addColorStop(0.70, "#20170f"); lvg.addColorStop(1.00, "#20170f");
  tx.fillStyle = lvg; tx.fillRect(438, -MT, 246, 660);
  tx.fillStyle = 'rgba(66,52,34,.30)'; tx.fillRect(438, 150, 40, 300);
  tx.fillStyle = 'rgba(8,5,2,.45)'; tx.fillRect(600, 60, 84, 600);
  // 左缘软边过渡（原片 x≈330–470 由亮背景渐入暗体，略带模糊）
  {
    const lg = tx.createLinearGradient(312, 0, 468, 0);
    lg.addColorStop(0.00, 'rgba(40,32,20,0)');
    lg.addColorStop(0.18, 'rgba(44,36,23,.22)');
    lg.addColorStop(0.42, 'rgba(36,29,18,.58)');
    lg.addColorStop(0.64, 'rgba(26,20,12,.86)');
    lg.addColorStop(0.84, 'rgba(22,15,9,.97)');
    lg.addColorStop(1.00, '#150e09');
    tx.save(); tx.filter = 'blur(7px)';
    tx.fillStyle = lg; tx.fillRect(300, -MT, 186, 700);
    tx.restore();
  }
  // 灰柱 684..750
  let tg = tx.createLinearGradient(0, -MT, 0, 480);
  tg.addColorStop(0.00, '#96857d'); tg.addColorStop(0.12, '#8e7c74'); tg.addColorStop(0.235, '#5a4a47'); tg.addColorStop(0.36, '#35271f'); tg.addColorStop(0.62, '#261c15'); tg.addColorStop(0.95, 'rgba(22,15,10,0)');
  tx.fillStyle = tg; tx.fillRect(684, -MT, 66, 480 + MT);
  tx.fillStyle = 'rgba(236,226,214,.22)'; tx.fillRect(686, -MT, 4, 300);
  // 暗缝 750..793
  tx.fillStyle = '#0e0802'; tx.fillRect(750, -MT, 43, 700);
  tx.fillStyle = 'rgba(120,104,92,.30)'; tx.fillRect(786, -MT, 7, 260);
  // 纹理板 793..1043
  tg = tx.createLinearGradient(0, -MT, 0, 540);
  tg.addColorStop(0.00, '#b8a084'); tg.addColorStop(0.10, '#a38a6e'); tg.addColorStop(0.235, '#5e504f'); tg.addColorStop(0.42, '#3a2e29'); tg.addColorStop(0.62, '#2a211c'); tg.addColorStop(0.86, 'rgba(22,16,12,0)');
  tx.fillStyle = tg; tx.fillRect(793, -MT, 250, 540 + MT);
  // 细波纹
  tx.strokeStyle = 'rgba(226,206,180,.16)'; tx.lineWidth = 1.3;
  for (let yy = 2; yy < 350; yy += 6) {
    tx.beginPath();
    for (let xx = 793; xx <= 1043; xx += 12) {
      const oy = Math.sin(xx * 0.045 + yy * 0.55) * 1.7 + Math.sin(yy * 0.23) * 1.1;
      if (xx === 793) tx.moveTo(xx, yy + oy); else tx.lineTo(xx, yy + oy);
    }
    tx.stroke();
  }
  // 板上小细节（刻度/短划/“4”）
  tx.fillStyle = 'rgba(20,14,8,.72)';
  tx.font = '700 15px Bahnschrift, sans-serif'; tx.fillText('4', 806, 16);
  tx.fillRect(834, 2, 3, 16); tx.fillRect(841, 2, 3, 10);
  tx.fillStyle = 'rgba(22,15,9,.6)';
  tx.fillRect(762, 58, 4, 22); tx.fillRect(770, 96, 4, 34); tx.fillRect(778, 74, 4, 18);
  tx.fillRect(1046, 40, 5, 90); tx.fillRect(880, 70, 3, 26); tx.fillRect(886, 100, 3, 18);
  // 暗柱 1043..1073
  tx.fillStyle = '#0c0703'; tx.fillRect(1043, -MT, 30, 760);
  tx.fillStyle = 'rgba(190,176,160,.55)'; tx.fillRect(1050, -MT, 6, 150);
  // 次板 1073..1127
  tg = tx.createLinearGradient(0, -MT, 0, 540);
  tg.addColorStop(0.00, '#b49c80'); tg.addColorStop(0.10, '#a0856a'); tg.addColorStop(0.235, '#584b4c'); tg.addColorStop(0.42, '#382c27'); tg.addColorStop(0.62, '#281f1a'); tg.addColorStop(0.88, 'rgba(22,16,12,0)');
  tx.fillStyle = tg; tx.fillRect(1073, -MT, 54, 540 + MT);
  // 白点标记（原片 1082,160 附近）
  tx.fillStyle = 'rgba(240,236,224,.85)'; tx.fillRect(1082, 154, 8, 12);
  // 红→青竖条 1127..1188（原片：顶部红褐 → 暗 → 青绿 → 蓝青）
  tg = tx.createLinearGradient(0, -MT, 0, 600);
  tg.addColorStop(0.00, '#8a5740'); tg.addColorStop(0.09, '#7e3f37'); tg.addColorStop(0.17, '#3d1622'); tg.addColorStop(0.27, '#140b12'); tg.addColorStop(0.38, '#103138'); tg.addColorStop(0.52, '#1f6069'); tg.addColorStop(0.66, '#3a8a92'); tg.addColorStop(0.82, '#3e8a8c'); tg.addColorStop(1.00, 'rgba(34,74,76,0)');
  tx.fillStyle = tg; tx.fillRect(1127, -MT, 61, 600 + MT);
  tx.fillStyle = 'rgba(130,214,218,.22)'; tx.fillRect(1131, 150, 6, 250);
  tx.fillStyle = 'rgba(16,12,14,.35)'; tx.fillRect(1180, -MT, 8, 560);
  // 暗柱 1188..1232
  tx.fillStyle = '#17110b'; tx.fillRect(1188, -MT, 44, 720);
  tx.fillStyle = 'rgba(150,134,122,.42)'; tx.fillRect(1190, -MT, 8, 300);
  tx.fillStyle = 'rgba(120,104,90,.28)'; tx.fillRect(1212, -MT, 5, 470);
  // 灰柱 1232..1258
  tg = tx.createLinearGradient(0, -MT, 0, 470);
  tg.addColorStop(0.00, '#94827a'); tg.addColorStop(0.115, '#8a7870'); tg.addColorStop(0.27, '#4f3f37'); tg.addColorStop(0.48, '#2c2019'); tg.addColorStop(0.86, 'rgba(22,15,10,0)');
  tx.fillStyle = tg; tx.fillRect(1232, -MT, 26, 470 + MT);
  // 右缘暗体（实心至 1445，右侧渐亮过渡到 ~1585）
  let rgd = tx.createLinearGradient(0, -MT, 0, 560);
  rgd.addColorStop(0.00, '#0b0602'); rgd.addColorStop(0.24, '#0e0904'); rgd.addColorStop(0.34, '#161009'); rgd.addColorStop(0.52, '#1c150f'); rgd.addColorStop(1.00, '#1c150f');
  tx.fillStyle = rgd; tx.fillRect(1258, -MT, 188, 720);
  tx.fillStyle = 'rgba(120,104,92,.30)'; tx.fillRect(1262, -MT, 5, 200);
  {
    const rg1 = tx.createLinearGradient(1432, 0, 1590, 0);
    rg1.addColorStop(0.00, 'rgba(19,12,7,1)');
    rg1.addColorStop(0.22, 'rgba(20,14,8,.95)');
    rg1.addColorStop(0.45, 'rgba(26,20,13,.80)');
    rg1.addColorStop(0.68, 'rgba(42,35,24,.52)');
    rg1.addColorStop(0.88, 'rgba(72,62,45,.22)');
    rg1.addColorStop(1.00, 'rgba(96,84,62,0)');
    tx.save(); tx.filter = 'blur(8px)';
    tx.fillStyle = rg1; tx.fillRect(1408, -MT, 200, 360);
    tx.restore();
    // 下层右边界向左斜收（原片 y300 附近暗体收窄到 ~1350）
    const rg2 = tx.createLinearGradient(1320, 0, 1500, 0);
    rg2.addColorStop(0.00, 'rgba(20,14,8,.96)');
    rg2.addColorStop(0.35, 'rgba(24,18,11,.78)');
    rg2.addColorStop(0.66, 'rgba(36,29,19,.46)');
    rg2.addColorStop(0.90, 'rgba(60,50,34,.16)');
    rg2.addColorStop(1.00, 'rgba(80,68,48,0)');
    tx.save(); tx.filter = 'blur(16px)';
    tx.fillStyle = rg2; tx.fillRect(1290, 190, 230, 340);
    tx.restore();
  }
  // 巨构底部渐隐
  tx.setTransform(1, 0, 0, 1, 0, 0);
  tx.globalCompositeOperation = 'destination-out';
  const mg = tx.createLinearGradient(0, 250 + MT, 0, 640 + MT);
  mg.addColorStop(0, 'rgba(0,0,0,0)'); mg.addColorStop(0.55, 'rgba(0,0,0,.72)'); mg.addColorStop(1, 'rgba(0,0,0,1)');
  tx.fillStyle = mg; tx.fillRect(240 + M, 250 + MT, 1420, H - 250 - MT);
  tx.globalCompositeOperation = 'source-over';
  x.drawImage(tc, -M, -MT);

  // ── 2.5 中央背光（塔体之后仅留克制的核心光，避免洗白暗体）────────────────
  radial(984, 420, 520, 'rgba(255,240,214,.20)', 'rgba(255,236,208,.09)', 'rgba(255,236,208,0)');
  radial(984, 300, 360, 'rgba(255,232,206,.16)', 'rgba(255,232,206,.07)', 'rgba(255,232,206,0)');

  // ── 3. 雾带（塔脚融入地平）──────────────────────────────────────────────
  const mist = (cx, cy, rx, ry, a) => {
    x.save(); x.translate(cx, cy); x.scale(rx, ry);
    const rg = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    rg.addColorStop(0, 'rgba(228,220,192,' + a + ')'); rg.addColorStop(0.6, 'rgba(222,214,186,' + a * 0.45 + ')'); rg.addColorStop(1, 'rgba(222,214,186,0)');
    x.fillStyle = rg; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore();
  };
  mist(980, 600, 640, 120, 0.42);
  mist(560, 650, 400, 105, 0.26);
  mist(1400, 650, 400, 105, 0.26);
  let hz = x.createLinearGradient(0, 560, 0, 760);
  hz.addColorStop(0, 'rgba(200,194,166,0)'); hz.addColorStop(0.35, 'rgba(196,190,160,.12)'); hz.addColorStop(1, 'rgba(170,166,140,0)');
  x.fillStyle = hz; x.fillRect(-M, 560, W, 200);

  // ── 4. 水面基底（y>830 压暗）────────────────────────────────────────────
  g = x.createLinearGradient(0, 800, 0, 1080 + MB);
  g.addColorStop(0.0, 'rgba(20,20,14,0)'); g.addColorStop(0.18, 'rgba(24,22,16,.50)'); g.addColorStop(0.42, 'rgba(18,14,10,.84)'); g.addColorStop(1, 'rgba(15,11,8,.96)');
  x.fillStyle = g; x.fillRect(-M, 800, W, 280 + MB);

  // ── 5. 倒影（楼群在水中的模糊色块）──────────────────────────────────────
  x.save(); x.filter = 'blur(9px)';
  let rf = x.createLinearGradient(0, 866, 0, 1010);
  rf.addColorStop(0, 'rgba(30,66,70,.52)'); rf.addColorStop(1, 'rgba(20,40,44,0)');
  x.fillStyle = rf; x.fillRect(596, 876, 140, 150);
  rf = x.createLinearGradient(0, 866, 0, 1010);
  rf.addColorStop(0, 'rgba(66,54,98,.48)'); rf.addColorStop(1, 'rgba(40,34,64,0)');
  x.fillStyle = rf; x.fillRect(1582, 876, 100, 150);
  rf = x.createLinearGradient(0, 880, 0, 990);
  rf.addColorStop(0, 'rgba(26,50,56,.42)'); rf.addColorStop(1, 'rgba(20,36,40,0)');
  x.fillStyle = rf; x.fillRect(181, 872, 24, 132);
  x.restore();

  // ── 6. 水面波纹 ────────────────────────────────────────────────────────
  for (let i = 0; i < 52; i++) {
    const yy = 858 + i * 3.4 + Math.pow(i / 52, 1.5) * 14;
    const a = (0.16 - i * 0.0022) * (0.6 + rnd() * 0.6);
    x.strokeStyle = i < 22 ? 'rgba(168,176,152,' + a.toFixed(3) + ')' : 'rgba(92,86,66,' + a.toFixed(3) + ')';
    x.lineWidth = 1.4 + rnd() * 1.2;
    x.beginPath();
    const ph = rnd() * 6.28, fq = 0.006 + rnd() * 0.004, amp = 1.4 + rnd() * 2.2;
    for (let xx = -M; xx <= 1920 + M; xx += 24) {
      const oy = Math.sin(xx * fq + ph) * amp;
      if (xx === -M) x.moveTo(xx, yy + oy); else x.lineTo(xx, yy + oy);
    }
    x.stroke();
  }

  // 水面雾光带（地平线反光，两侧略亮）
  let sh = x.createLinearGradient(0, 832, 0, 968);
  sh.addColorStop(0.00, 'rgba(170,168,138,0)'); sh.addColorStop(0.26, 'rgba(172,170,140,.11)'); sh.addColorStop(0.58, 'rgba(146,146,120,.06)'); sh.addColorStop(1.00, 'rgba(120,120,100,0)');
  x.fillStyle = sh; x.fillRect(-M, 832, W, 140);
  let se = x.createLinearGradient(0, 0, 380, 0);
  se.addColorStop(0, 'rgba(200,190,160,.18)'); se.addColorStop(1, 'rgba(200,190,160,0)');
  x.fillStyle = se; x.fillRect(-M, 812, 480 + M, 150);
  se = x.createLinearGradient(1920, 0, 1540, 0);
  se.addColorStop(0, 'rgba(198,188,158,.14)'); se.addColorStop(1, 'rgba(198,188,158,0)');
  x.fillStyle = se; x.fillRect(1540, 806, 380 + M, 150);

  // 组合标下方的水面高光与涟漪（填补底缘空旷）
  x.save(); x.translate(984, 892); x.scale(1, 0.30);
  const cg = x.createRadialGradient(0, 0, 0, 0, 0, 460);
  cg.addColorStop(0, 'rgba(238,230,204,.15)'); cg.addColorStop(0.42, 'rgba(212,204,176,.08)'); cg.addColorStop(1, 'rgba(180,170,144,0)');
  x.fillStyle = cg; x.beginPath(); x.arc(0, 0, 460, 0, TAU); x.fill();
  x.restore();
  // 涟漪环（同心、断续、带波动的椭圆弧）
  for (let k = 0; k < 10; k++) {
    const rx = 132 + k * 74 + rnd() * 26, cy = 890 + k * 8.5, ry = 12 + k * 5.2;
    x.strokeStyle = 'rgba(226,220,196,' + (0.15 - k * 0.012).toFixed(3) + ')';
    x.lineWidth = 1.1 + rnd() * 0.7;
    const seg = rnd() * 3.14, fq = 0.035 + rnd() * 0.03, ph = rnd() * 6.28;
    x.beginPath();
    let first = true;
    for (let th = 0.06 * Math.PI; th <= 0.94 * Math.PI; th += 0.05) {
      if (Math.sin(th * 6 + seg) < -0.35) { first = true; continue; }
      const wob = 1 + 0.03 * Math.sin(th * 13 * fq * 20 + ph);
      const px = 984 + Math.cos(th) * rx * wob, py = cy + Math.sin(th) * ry * wob;
      if (first) { x.moveTo(px, py); first = false; } else x.lineTo(px, py);
    }
    x.stroke();
  }
  // 竖向碎光（锁标与楼群在水中的断续倒影）
  x.save(); x.filter = 'blur(2.4px)';
  const glint = (cx, cy0, cy1, w, col) => {
    let yy = cy0;
    while (yy < cy1) {
      const h = 3 + rnd() * 7, oy2 = (yy - cy0) / (cy1 - cy0);
      const ww = w * (1 - oy2 * 0.45) * (0.55 + rnd() * 0.7);
      x.fillStyle = col.replace('A', (0.17 * (1 - oy2) * (0.5 + rnd() * 0.6)).toFixed(3));
      x.fillRect(cx - ww / 2 + (rnd() - 0.5) * 18, yy, ww, h);
      yy += h + 4 + rnd() * 12;
    }
  };
  glint(984, 898, 1010, 330, 'rgba(236,228,200,A)');
  glint(672, 900, 970, 96, 'rgba(150,196,192,A)');
  glint(1636, 898, 960, 84, 'rgba(160,190,190,A)');
  x.restore();
  // 底部横向长波（更宽、更淡，拉开层次）
  for (let i = 0; i < 14; i++) {
    const yy = 930 + i * 10.5 + rnd() * 4;
    x.strokeStyle = 'rgba(150,144,116,' + (0.065 - i * 0.0035).toFixed(3) + ')';
    x.lineWidth = 2 + rnd() * 2.4;
    x.beginPath();
    const ph = rnd() * 6.28, fq = 0.003 + rnd() * 0.003, amp = 1.6 + rnd() * 2.4;
    for (let xx = -M; xx <= 1920 + M; xx += 32) {
      const oy = Math.sin(xx * fq + ph) * amp;
      if (xx === -M) x.moveTo(xx, yy + oy); else x.lineTo(xx, yy + oy);
    }
    x.stroke();
  }

  // ── 7. 大拱桥（贯穿全幅的大弧带）────────────────────────────────────────
  const archPts = [[-M, 916], [0, 888], [300, 806], [600, 742], [860, 674], [990, 634], [1080, 612], [1160, 630], [1230, 692], [1310, 790], [1420, 824], [1620, 864], [1820, 902], [1920, 926], [1920 + M, 940]];
  x.save();
  x.lineJoin = 'round'; x.lineCap = 'round';
  x.beginPath(); smoothPath(archPts);
  x.strokeStyle = '#0f2830'; x.lineWidth = 13; x.stroke();
  x.beginPath(); smoothPath(archPts.map((p) => [p[0], p[1] + 2]));
  x.strokeStyle = 'rgba(84,124,124,.28)'; x.lineWidth = 2; x.stroke();
  // 桥下暗影
  x.beginPath(); smoothPath(archPts.map((p) => [p[0], p[1] + 11]));
  x.strokeStyle = 'rgba(8,14,12,.42)'; x.lineWidth = 10; x.stroke();
  // 次级细弧（左下 / 右下）
  x.beginPath(); smoothPath([[70, 962], [210, 920], [330, 876], [455, 826]]);
  x.strokeStyle = 'rgba(18,34,34,.42)'; x.lineWidth = 4; x.stroke();
  x.beginPath(); smoothPath([[1500, 846], [1640, 880], [1790, 906]]);
  x.strokeStyle = 'rgba(18,34,34,.28)'; x.lineWidth = 3; x.stroke();
  x.restore();

  // ── 8. 楼群剪影（压在拱桥前）────────────────────────────────────────────
  const dot = (cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
  // 左后楼群（锁标背后）
  let bg = x.createLinearGradient(0, 564, 0, 900);
  bg.addColorStop(0, '#1e4a50'); bg.addColorStop(0.45, '#16383c'); bg.addColorStop(1, '#0c2022');
  x.fillStyle = bg;
  x.fillRect(598, 596, 52, 300);
  x.fillRect(654, 564, 82, 332);
  x.fillStyle = 'rgba(7,19,21,.55)'; x.fillRect(648, 596, 8, 300);
  x.fillStyle = 'rgba(210,232,226,.14)'; x.fillRect(654, 564, 82, 4); x.fillRect(598, 596, 52, 4);
  x.fillStyle = '#e9e4d1';
  for (const dx of [607, 637, 667, 700]) dot(dx, 654, 5.2);
  // 左独立立柱
  let pg = x.createLinearGradient(0, 760, 0, 1000);
  pg.addColorStop(0, '#1c4248'); pg.addColorStop(0.5, '#122c31'); pg.addColorStop(1, 'rgba(16,24,26,0)');
  x.fillStyle = pg; x.fillRect(185, 760, 18, 260);
  x.fillStyle = '#e9e4d1'; dot(194, 778, 5.4);
  // 右楼群
  bg = x.createLinearGradient(0, 748, 0, 900);
  bg.addColorStop(0, '#1d454b'); bg.addColorStop(0.55, '#133035'); bg.addColorStop(1, '#0a1b1d');
  x.fillStyle = bg;
  x.fillRect(1584, 764, 28, 136);
  x.fillRect(1618, 750, 60, 150);
  x.fillStyle = 'rgba(210,232,226,.14)'; x.fillRect(1618, 750, 60, 4); x.fillRect(1584, 764, 28, 4);
  x.fillStyle = '#e9e4d1';
  dot(1598, 784, 5.4);
  for (const dx of [1630, 1650, 1670]) dot(dx, 780, 5.2);

  // ── 9. 版式细线（竖带 / 竖线 / 两翼格栅）────────────────────────────────
  const vbar = (xx, w, y0, y1, col) => {
    const vg = x.createLinearGradient(0, y0, 0, y1);
    vg.addColorStop(0, col); vg.addColorStop(0.72, col); vg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = vg; x.fillRect(xx, y0, w, y1 - y0);
  };
  // 左
  vbar(135, 14, -MT, 720, 'rgba(252,246,232,.30)');
  x.fillStyle = 'rgba(70,58,40,.22)'; x.fillRect(134, -MT, 1.5, 720 + MT); x.fillRect(149, -MT, 1.5, 720 + MT);
  vbar(169, 2.4, -MT, 720, 'rgba(70,58,40,.34)');
  vbar(205, 2, -MT, 752, 'rgba(70,58,40,.26)');
  vbar(447, 2, 380, 760, 'rgba(70,58,40,.22)');
  // 右
  vbar(1750, 15, -MT, 730, 'rgba(252,246,232,.32)');
  x.fillStyle = 'rgba(70,58,40,.22)'; x.fillRect(1749, -MT, 1.5, 730 + MT); x.fillRect(1765, -MT, 1.5, 730 + MT);
  vbar(1775, 2.4, -MT, 620, 'rgba(70,58,40,.30)');
  vbar(1620, 2.2, 440, 740, 'rgba(70,58,40,.22)');
  vbar(1606, 2.6, 400, 660, 'rgba(70,58,40,.24)');
  // 左翼格栅（x 0..134, y 0..330）
  x.strokeStyle = 'rgba(150,128,100,.17)'; x.lineWidth = 1.3;
  for (let yy = 58; yy <= 330; yy += 68) { x.beginPath(); x.moveTo(-M, yy); x.lineTo(135, yy); x.stroke(); }
  for (let k = -8; k < 12; k++) {
    x.beginPath(); x.moveTo(k * 68, -MT); x.lineTo(k * 68 + 300, 330); x.stroke();
    x.beginPath(); x.moveTo(k * 68 + 300, -MT); x.lineTo(k * 68, 330); x.stroke();
  }
  x.save(); x.beginPath(); x.rect(-M, -MT, 135 + M, 330 + MT); x.clip(); x.restore();
  // 右翼格栅（x 1778..1920, y 0..560）
  x.strokeStyle = 'rgba(150,128,100,.15)';
  for (let yy = 66; yy <= 560; yy += 71) { x.beginPath(); x.moveTo(1778, yy); x.lineTo(1920 + M, yy); x.stroke(); }
  x.save(); x.beginPath(); x.rect(1778, -MT, 150 + M, 560 + MT); x.clip();
  for (let k = -10; k < 16; k++) {
    x.beginPath(); x.moveTo(1778 + k * 66, -MT); x.lineTo(1778 + k * 66 + 420, 560); x.stroke();
    x.beginPath(); x.moveTo(1778 + k * 66 + 420, -MT); x.lineTo(1778 + k * 66, 560); x.stroke();
  }
  x.restore();

  // ── 10. 底部压暗（仅下半）+ 颗粒 ───────────────────────────────────────
  const vg = x.createLinearGradient(0, 680, 0, 1080);
  vg.addColorStop(0, 'rgba(14,10,7,0)'); vg.addColorStop(0.55, 'rgba(14,10,7,.10)'); vg.addColorStop(1, 'rgba(10,7,5,.34)');
  x.fillStyle = vg; x.fillRect(-M, 680, W, 400 + MB);
  // 颗粒
  const img = x.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 16;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  x.putImageData(img, 0, 0);
}

export function shotFinal(app) {
  const s = makeDOM(app, 'final', 82.40, 90.88);
  let stageEl, markEl, lockEl, bgCv, flashEl, flareA, flareB, stripEl, titleEls = [];
  s.build = () => {
    const r = s.domRoot;
    r.style.background = '#000';

    // 舞台（缩放锚点 = 原片徽标中心 984,420）
    stageEl = document.createElement('div');
    stageEl.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:984px 420px;backface-visibility:hidden';
    r.appendChild(stageEl);

    // ── 背景画布（外扩 100/48/72 防拉远露边）──────────────────────────────
    bgCv = document.createElement('canvas');
    paintFinalBg(bgCv);
    Object.assign(bgCv.style, { position: 'absolute', left: '-100px', top: '-48px', width: (1920 + 200) + 'px', height: (1080 + 48 + 72) + 'px' });
    stageEl.appendChild(bgCv);

    // ── 版式文字（DOM，可编辑槽位）────────────────────────────────────────
    const tx = (key, txt, x, y, o = {}) => {
      const e = T(txt, x, y, {
        cls: (o.cn ? 'ui ' : 'din ') + 'slot', size: o.size, weight: o.weight, color: o.color,
        ls: o.ls || '0px', lh: o.lh || '1', italic: !!o.italic, shadow: o.shadow,
      });
      e.dataset.slot = key;
      if (o.skew) e.style.transform = `skewX(${o.skew}deg)`;
      if (o.op !== undefined) e.style.opacity = o.op;
      stageEl.appendChild(e);
      return e;
    };
    const bar = (x, y, w, h, col, extra = '') => {
      const e = document.createElement('div');
      e.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${col};${extra}`;
      stageEl.appendChild(e); return e;
    };
    const SIDE = 'rgba(58,54,40,';
    // 左翼
    tx('finL03', TXT.finL03, 199, 232, { size: 26, weight: 300, color: SIDE + '.50)' });
    bar(243, 236, 3, 28, SIDE + '.42)'); bar(250, 236, 3, 28, SIDE + '.42)'); bar(257, 236, 3, 28, SIDE + '.42)');
    tx('finLT1', TXT.finLT1, 190, 278, { size: 38, weight: 800, color: SIDE + '.70)', ls: '2.5px' });
    tx('finLT2', TXT.finLT2, 190, 324, { size: 38, weight: 800, color: SIDE + '.70)', ls: '2.5px' });
    for (const bx of [88, 101, 111]) bar(bx, 400, 6, 64, SIDE + '.42)');
    for (const bx of [58, 71, 84]) bar(bx, 508, 6, 37, SIDE + '.42)');
    tx('finLNo', TXT.finLNo, 36, 612, { size: 56, weight: 800, color: SIDE + '.66)' });
    tx('finPT1', TXT.finPT1, 206, 588, { size: 20, weight: 500, color: SIDE + '.72)' });
    tx('finPT2', TXT.finPT2, 206, 608, { size: 48, weight: 800, color: SIDE + '.78)', ls: '0.5px' });
    tx('finPT3', TXT.finPT3, 190, 732, { size: 16, weight: 600, color: SIDE + '.64)' });
    // 右翼
    tx('finRT1', TXT.finRT1, 1518, 340, { size: 18, weight: 600, color: SIDE + '.58)' });
    tx('finR01', TXT.finR01, 1548, 354, { size: 50, weight: 300, color: SIDE + '.62)' });
    for (const bx of [1662, 1675, 1688]) bar(bx, 355, 7, 37, SIDE + '.42)');
    for (const bx of [1582, 1590, 1598]) bar(bx, 402, 3.5, 68, SIDE + '.40)');
    bar(1607, 402, 2.5, 250, SIDE + '.34)');
    tx('finRNo', TXT.finRNo, 1782, 488, { size: 54, weight: 800, color: SIDE + '.54)' });
    // 右侧粉红大 A（图形点缀）
    const pinkA = document.createElement('div');
    pinkA.textContent = 'A';
    pinkA.style.cssText = 'position:absolute;left:1792px;top:530px;font-family:var(--f-din);font-weight:800;font-size:212px;line-height:1;color:rgba(170,96,106,.42);font-style:italic;transform:skewX(-6deg) rotate(-2deg);transform-origin:0 0';
    stageEl.appendChild(pinkA);
    tx('finRCol', TXT.finRCol, 1390, 656, { size: 18, weight: 600, color: SIDE + '.62)' });

    // ── 中央徽标：開發部（DEV-03）logo ────────────────────────────────────
    markEl = document.createElement('div');
    Object.assign(markEl.style, { position: 'absolute', left: '674px', top: '110px', width: '620px', height: '620px' });
    const mkLogo = document.createElement('img');
    mkLogo.src = new URL('./assets/arg/dev03_official_logo_dark.png', document.baseURI).href;
    Object.assign(mkLogo.style, { position: 'absolute', left: '0', top: '0', width: '620px', height: '620px', filter: 'drop-shadow(0 14px 30px rgba(30,24,12,.42))', pointerEvents: 'none' });
    mkLogo.draggable = false;
    markEl.appendChild(mkLogo); stageEl.appendChild(markEl);

    // ── 底部组合标 ────────────────────────────────────────────────────────
    lockEl = document.createElement('div');
    Object.assign(lockEl.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', pointerEvents: 'none' });
    stageEl.appendChild(lockEl);
    const lx = (key, txt, x, y, o = {}) => {
      const e = T(txt, x, y, {
        cls: (o.cn ? 'ui ' : 'din ') + 'slot', size: o.size, weight: o.weight, color: o.color || '#f5f2e6',
        ls: o.ls || '0px', lh: '1', italic: !!o.italic, shadow: o.shadow || '0 2px 10px rgba(18,14,8,.42)',
      });
      e.dataset.slot = key;
      if (o.skew) { e.style.transformOrigin = '0 60%'; e.style.transform = `skewX(${o.skew}deg)`; }
      lockEl.appendChild(e); return e;
    };
    const lb = (x, y, w, h, css) => { const e = document.createElement('div'); e.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}`; lockEl.appendChild(e); return e; };

    // 左侧奶油方块 + 開發部 light logo（原片为 124×116 白方块）
    lb(612, 786, 124, 116, 'background:#f5f2e2;box-shadow:0 4px 14px rgba(10,8,4,.35)');
    const sq = document.createElement('img');
    sq.src = new URL('./assets/arg/dev03_official_logo_light.png', document.baseURI).href;
    Object.assign(sq.style, { position: 'absolute', left: '628px', top: '801px', width: '92px', height: '92px', pointerEvents: 'none' });
    sq.draggable = false; lockEl.appendChild(sq);

    // 第 1 行：主标
    lx('finLock1', TXT.finLock1, 748, 783, { size: 58, weight: 800, ls: '6px' });
    // 第 2 行：年份 + 英文
    lx('finLock2a', TXT.finLock2a, 748, 824, { size: 56, weight: 800, ls: '1px' });
    lx('finLock2b', TXT.finLock2b, 884, 834, { size: 38, weight: 800, ls: '2px' });
    // 右侧大字（上：年度；下：总结）
    lx('finLockCnA', TXT.finLockCnA, 1150, 774, { cn: true, size: 72, weight: 700, ls: '8px', skew: -9, shadow: '0 3px 14px rgba(14,10,6,.5)', color: '#f7f4e8' });
    lx('finLockCnB', TXT.finLockCnB, 1186, 844, { cn: true, size: 54, weight: 300, ls: '6px', skew: -9, shadow: '0 2px 12px rgba(14,10,6,.5)', color: 'rgba(247,244,232,.94)' });
    // 奶油条 + 条内深字
    lb(743, 869, 333, 32, 'background:#f3f0e0;clip-path:polygon(0 0,100% 0,calc(100% - 34px) 100%,0 100%);box-shadow:0 3px 10px rgba(10,8,4,.3)');
    lx('finLockBar', TXT.finLockBar, 762, 868, { size: 32, weight: 800, color: '#191710', ls: '5px', shadow: 'none' });
    // 条右上方小字 + 紧凑三箭头（收在条尾下方，不压右侧“总结”）
    lx('finLockSmall', TXT.finLockSmall, 1084, 862, { size: 17, weight: 700, ls: '2px', color: '#f2efe2' });
    const arrowSvg = mkSvg('0 0 92 24', 'position:absolute;left:1086px;top:884px;width:92px;height:24px');
    arrowSvg.innerHTML = `<g fill="#f2efe2"><path d="M0 1 L14 1 L7 14 Z"/><path d="M20 1 L34 1 L27 14 Z"/><path d="M40 1 L54 1 L47 14 Z"/></g><path d="M62 3 L74 11 L62 19 Z" fill="#f2efe2"/>`;
    lockEl.appendChild(arrowSvg);
    // 标题组统一淡入锚点
    titleEls = [markEl, lockEl];

    // ── 底部三色条（锁定画面底边，不随舞台缩放）────────────────────────────
    stripEl = document.createElement('div');
    stripEl.style.cssText = 'position:absolute;left:0;bottom:0;width:1920px;height:7px;display:flex';
    stripEl.innerHTML = '<i style="flex:1;background:#8e2328"></i><i style="flex:1;background:#e5b246"></i><i style="flex:1;background:#8cc7ae"></i>';
    r.appendChild(stripEl);

    // ── 白闪 + 镜头光斑（切入瞬间）────────────────────────────────────────
    flareB = document.createElement('div');
    Object.assign(flareB.style, { position: 'absolute', left: '820px', top: '180px', width: '860px', height: '480px', background: 'radial-gradient(ellipse at 50% 50%, rgba(255,244,222,.95) 0%, rgba(255,236,208,.55) 30%, rgba(255,232,200,0) 70%)', opacity: '0', pointerEvents: 'none' });
    r.appendChild(flareB);
    flareA = document.createElement('div');
    Object.assign(flareA.style, { position: 'absolute', left: '300px', top: '332px', width: '1320px', height: '54px', background: 'linear-gradient(90deg, rgba(255,246,226,0) 0%, rgba(255,248,230,.85) 48%, rgba(255,240,214,.9) 52%, rgba(255,246,226,0) 100%)', transform: 'rotate(-19deg)', filter: 'blur(2px)', opacity: '0', pointerEvents: 'none' });
    r.appendChild(flareA);
    flashEl = document.createElement('div');
    Object.assign(flashEl.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', background: '#fdf8ec', opacity: '0', pointerEvents: 'none' });
    r.appendChild(flashEl);
  };

  s.update = (t) => {
    // 原片镜头缓速拉远：s(t)=1+0.0199*(84-t)，中心缓移 (984-1.43(t-84), 420+1.7(t-84))
    const sc = 1 + 0.0199 * (84 - t);
    const dx = -1.43 * (t - 84), dy = 1.7 * (t - 84);
    stageEl.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${sc.toFixed(4)})`;

    // 入场：82.40 承接电梯段白闪 → 1.0s 内退去
    const fl = Math.pow(1 - smooth(seg(t, 82.40, 83.15)), 2.1);
    flashEl.style.opacity = (0.92 * fl).toFixed(3);
    const fp = 1 - smooth(seg(t, 82.42, 83.55));
    flareA.style.opacity = (0.85 * fp * fp).toFixed(3);
    flareA.style.transform = `rotate(-19deg) translateX(${((1 - fp) * 160).toFixed(1)}px)`;
    flareB.style.opacity = (0.75 * fp).toFixed(3);

    // 进场轻微上浮（标题组 + 背景同节奏，幅度极小）
    const inK = easeOutCubic(seg(t, 82.40, 83.4));
    markEl.style.transform = `translateY(${((1 - inK) * 10).toFixed(1)}px)`;
    lockEl.style.transform = `translateY(${((1 - easeOutCubic(seg(t, 82.52, 83.5))) * 12).toFixed(1)}px)`;

    // 渐黑（原片 85.3→88.15，近线性）
    const fade = 1 - Math.pow(smooth(seg(t, 85.35, 88.15)), 0.94);
    s.domRoot.style.opacity = fade.toFixed(3);
    stripEl.style.opacity = fade.toFixed(3);
    app.setFlash(0);
  };
  return s;
}

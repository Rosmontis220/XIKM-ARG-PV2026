// ════════════════════════════════════════════════════════════════════════════
// 22 elevator [77.00, 82.40) — 电梯上行环绕特写 → 抵达顶层 → 白闪切入终卡
// ----------------------------------------------------------------------------
// 几何与打光直接照搬 ARG 游戏源码（REVIEW_Android/entry.gd 的 _build_lift /
// _lift_pose / _build_grave_entry / _person / _detailed_person / 渲染环境）：
//   · 轿厢 11×9：底板(0.35) + 9 条地板细棱(0.65) + 前墙 2.5 高 + 两侧墙 3 高(x=±5)
//     + 侧立柱(±5, y1.5~6.5) + 背面双开滑门(6 高，门内侧竖向发光条 0.78/emission 0.4)
//   · 井道每 24 单位一节：左大墙块(-10,y,-5)、右墙块(10,y,-11)、背板(0,y,-12)、
//     节间横梁(0,y+11,-12)、左后白色灯条(-7,y+3,-10.6, emission 2.0)；缆索 x=±5
//   · 顶层：电梯码头 + 后侧走廊（两侧暗塔、薄墙、发光立柱、门楣、地面 5 条细线）
//   · 人物：_person + _detailed_person 全部方块（灰白方头、耳机/帽、胸带、发光脚垫）
//   · 光照：环境光 0.65×0.40 + 平行光 1.20（俯角 62°/偏航 -35°，带阴影）
//     + 轿厢内点光(0,5,0) 3.0/28；背景 0.012/0.013/0.015；雾 0.09² density 0.003
// 与原片不同的两点（按本轮需求）：相机从固定机位改为绕轿厢的环绕推近（正交投影，
// 保留原片的等距体素观感），结尾继续推近、跟随角色进门；到顶后门滑开、白闪转场
// 进入 82.40s 终卡。
// ════════════════════════════════════════════════════════════════════════════
import * as THREE from 'three';
import { TXT } from '../content.js';
import { clamp, lerp, seg, smooth, easeInOutCubic } from '../core/util.js';
import { makeGL } from './_h.js';
import { namedGlow, streakSprite } from '../core/fx.js';

const Y_TOP = 144;            // 顶层码头标高（24 的整数倍，与井道节距对齐）
const JOINT = 24;             // 井道节距（源码 n*24.0）
const ASC0 = 77.10, ASC1 = 80.98;   // 上行起止
// DEV-03 七频道（每升一层换一个）：CH01 底层 → CH07 顶层
const CH_NAMES = [TXT.liftCh1, TXT.liftCh2, TXT.liftCh3, TXT.liftCh4, TXT.liftCh5, TXT.liftCh6, TXT.liftCh7];

// 与源码一致的“线性色”材质缓存（Godot Color 为线性；three 里 setRGB 默认也是线性工作空间）
let _mats = null;
function buildMats() {
  const cache = new Map();
  return (r, g, b, glow = 0) => {
    const key = `${r}|${g}|${b}|${glow}`;
    let m = cache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(r, g, b), roughness: 0.66, metalness: 0 });
      if (glow > 0) { m.emissive = new THREE.Color().setRGB(r, g, b); m.emissiveIntensity = glow; }
      cache.set(key, m);
    }
    return m;
  };
}

export function shotElevator(app) {
  const s = makeGL(app, 'elevator', 77.00, 82.40, 40, 0.1, 600);
  let lift, chr, doorL, doorR, shaft, landing, sun, lamp, endGlow, spillGlow, washGlow, beamA, beamB, railGlow, frontWall;
  let hudWrap, hudCh, hudName, hudDots = [];
  let lastT = 77.0, joint = 0, shake = 0;

  s.build = () => {
    _mats = buildMats();
    const M = _mats;
    const sc = s.scene;
    sc.background = new THREE.Color().setRGB(0.012, 0.013, 0.015);
    sc.fog = new THREE.FogExp2(new THREE.Color().setRGB(0.09, 0.09, 0.09), 0.003);
    const rend = app.renderer;
    rend.shadowMap.enabled = true;
    rend.shadowMap.type = THREE.PCFSoftShadowMap;

    // 与 entry.gd _box 同义
    const box = (parent, sx, sy, sz, x, y, z, col, glow = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), M(col[0], col[1], col[2], glow));
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
      parent.add(m); return m;
    };

    // ── 光照（entry.gd 环境 + 平行光 + 轿厢点光）──────────────────────────
    sc.add(new THREE.AmbientLight(0xffffff, 0.06 * Math.PI));
    sun = new THREE.DirectionalLight(0xffffff, 1.26 * Math.PI);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 190;
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.045;
    sc.add(sun); sc.add(sun.target);

    // ── 井道（原点即 LIFT_DOCK）────────────────────────────────────────────
    shaft = new THREE.Group(); sc.add(shaft);
    const cWallL = [0.10, 0.11, 0.11], cWallR = [0.15, 0.15, 0.15], cBack = [0.09, 0.10, 0.10];
    const cBeam = [0.30, 0.32, 0.31], cBar = [0.88, 0.88, 0.88], cCable = [0.31, 0.32, 0.31];
    for (let n = 0; n <= 6; n++) {
      const y = n * JOINT;
      if (n <= 5) {
        box(shaft, 3, 21, 18, -10, y, -5, cWallL);
        box(shaft, 3, 21, 6, 10, y, -11, cWallR);
        box(shaft, 22, 20, 1, 0, y, -12, cBack);
        box(shaft, 0.3, 2.0, 0.2, -7, y + 3, -10.6, cBar, 2.0);
      }
      box(shaft, 23, 0.7, 2, 0, y + 11, -12, cBeam);
    }
    for (const sx of [-5, 5]) box(shaft, 0.15, Y_TOP + 42, 0.15, sx, (Y_TOP + 42) / 2, 0, cCable);

    // ── 轿厢（_build_lift）─────────────────────────────────────────────────
    lift = new THREE.Group(); sc.add(lift);
    box(lift, 11, 0.8, 9, 0, -0.4, 0, [0.35, 0.35, 0.35]);                              // 底板
    for (let n = 0; n < 9; n++) box(lift, 0.04, 0.02, 8.6, -4.8 + n * 1.2, 0.03, 0, [0.65, 0.65, 0.65]); // 地板细棱 ×9
    frontWall = box(lift, 10.0, 2.5, 0.12, 0, 1.25, 4.35, [0.30, 0.30, 0.30]);         // 前墙（结尾推镜穿门时淡出）
    frontWall.material = frontWall.material.clone();
    frontWall.material.transparent = true;
    for (const x of [-5, 5]) {
      box(lift, 0.18, 3.0, 8.0, x, 1.5, 0, x < 0 ? [0.34, 0.35, 0.35] : [0.34, 0.35, 0.35]); // 侧墙
      box(lift, 0.12, 5.0, 0.12, x, 4, 0, [0.5, 0.51, 0.48]);                           // 侧立柱
    }
    // 背面双开滑门（door_left / door_right）：门板 4.42×6.0×0.32 + 内侧发光细条
    const mkDoor = (side) => {
      const d = new THREE.Group(); d.position.set(side * 2.25, 0, -4.25); lift.add(d);
      box(d, 4.42, 6.0, 0.32, 0, 3, 0, [0.11, 0.11, 0.11]);
      box(d, 0.07, 5.6, 0.05, -side * 1.97, 3, 0.2, [0.78, 0.78, 0.78], 0.4);
      // 门板正面（朝舱内）细微竖缝，增强“电梯门”的辨识度（不改轮廓，仅一道浅凹线色块）
      return d;
    };
    doorL = mkDoor(-1); doorR = mkDoor(1);

    // ── 人物（_person + _detailed_person + 发光脚垫）───────────────────────
    chr = new THREE.Group(); lift.add(chr);
    const cb = (sx, sy, sz, x, y, z, c, g = 0) => box(chr, sx, sy, sz, x, y, z, c, g);
    cb(0.85, 1.3, 0.62, 0, 1.05, 0, [0.065, 0.066, 0.068]);                 // 躯干
    cb(0.5, 0.5, 0.5, 0, 1.95, 0, [0.71, 0.70, 0.66]);                     // 方头（浅灰）
    cb(0.26, 0.56, 0.28, -0.22, 0.28, 0, [0.045, 0.047, 0.052]);           // 腿
    cb(0.26, 0.56, 0.28, 0.22, 0.28, 0, [0.045, 0.047, 0.052]);
    cb(0.2, 0.25, 1.2, 0.52, 1.25, 0.25, [0.34, 0.34, 0.33]);              // 手持物
    for (const sd of [-1, 1]) {
      cb(0.18, 0.74, 0.65, sd * 0.35, 0.78, -0.04, [0.095, 0.10, 0.10]);   // 手臂
      cb(0.22, 0.69, 0.26, sd * 0.52, 1.2, 0, [0.075, 0.078, 0.075]);      // 肩甲
      cb(0.28, 0.15, 0.49, sd * 0.2, 0.08, 0.13, [0.028, 0.031, 0.03]);    // 靴
    }
    cb(0.44, 0.06, 0.045, 0, 1.5, 0.34, [0.49, 0.48, 0.39]);               // 胸带（横）
    cb(0.055, 0.60, 0.045, 0, 1.16, 0.34, [0.22, 0.23, 0.21]);             // 胸带（竖）
    cb(0.36, 0.085, 0.04, 0, 1.95, 0.28, [0.028, 0.031, 0.028]);           // 护目镜
    cb(0.54, 0.05, 0.56, 0, 2.18, 0, [0.14, 0.16, 0.15]);                  // 顶帽/耳机梁
    cb(0.95, 0.06, 0.95, 0, 0.07, 0, [0.62, 0.62, 0.58], 0.12);            // 脚垫

    // 轿厢内点光（源码：OmniLight 位于电梯 (0,5,0)，energy 3.0，range 28）
    lamp = new THREE.PointLight(new THREE.Color().setRGB(0.85, 0.87, 0.86), 6.6 * Math.PI, 32, 2);
    lamp.position.set(0, 5, 0); lift.add(lamp);

    // ── 顶层：码头 + 后侧走廊（_build_grave_entry，镜像到 -z 作为出口）──────
    landing = new THREE.Group(); landing.position.y = Y_TOP; sc.add(landing);
    box(landing, 10.5, 0.46, 18.0, 0, -0.23, -13.5, [0.27, 0.27, 0.27]);                 // 走廊地面
    for (const sd of [-1, 1]) {
      box(landing, 3.3, 9.0, 4.0, sd * 7, 4.5, -13.5, [0.18, 0.18, 0.18]);               // 暗塔
      box(landing, 0.20, 4.8, 9.0, sd * 5.25, 2.4, -8.5, [0.46, 0.46, 0.46]);            // 薄墙
      box(landing, 0.18, 4.6, 0.18, sd * 5.2, 5.0, -13.5, [0.83, 0.83, 0.83], 0.5);      // 发光立柱
    }
    box(landing, 17.5, 1.15, 4, 0, 9.1, -13.5, [0.31, 0.31, 0.31]);                      // 门楣
    for (let n = 0; n < 5; n++) box(landing, 10.3, 0.06, 0.07, 0, 0.02, -18.5 + n * 2.4, [0.53, 0.53, 0.53]); // 地面细线 ×5
    // 走廊尽头暖白光墙（“结尾页”的方向）
    {
      const wallMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.9, 0.86, 0.76) });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 7.2), wallMat); w.position.set(0, 3.6, -22.35); landing.add(w);
    }
    // 顶层平台：走廊外围的浅色棋盘格地面（单向朝上：从井道下方仰视时不可见）
    {
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
      x.fillStyle = '#bcbfbb'; x.fillRect(0, 0, 512, 512);
      x.fillStyle = '#6b7070'; x.fillRect(0, 0, 256, 256); x.fillRect(256, 256, 256, 256);
      x.strokeStyle = 'rgba(0,0,0,.10)'; x.lineWidth = 2;
      for (let i = 0; i <= 16; i++) { const p = i * 32; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 512); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(512, p); x.stroke(); }
      x.strokeStyle = 'rgba(0,0,0,.20)'; x.lineWidth = 4; x.strokeRect(0, 0, 256, 256); x.strokeRect(256, 256, 256, 256); x.strokeRect(256, 0, 256, 256); x.strokeRect(0, 256, 256, 256);
      const TILE = 3.4; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(54 / (TILE * 2), 27.4 / (TILE * 2)); tex.anisotropy = 8;
      // 仅保留 z<-4.6 一侧（后侧走廊外围的浅色地面）
      const g = new THREE.PlaneGeometry(54, 27.4);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
      m.rotation.x = -Math.PI / 2; m.position.set(0, -0.03, -18.3); m.receiveShadow = true; landing.add(m);
    }

    // 顶层泄光：走廊尽头暖光（门开后可见）+ 顶部倾倒的光柱
    endGlow = namedGlow('warm', 0xfff0d6, 0.0, 1, true); endGlow.position.set(0, Y_TOP + 3.6, -19.0); sc.add(endGlow);
    spillGlow = namedGlow('warm', 0xffeccd, 0.0, 1, true); spillGlow.position.set(0, Y_TOP + 3.4, -8.5); sc.add(spillGlow);
    washGlow = namedGlow('white', 0xfff7ea, 0.0, 1, false); washGlow.position.set(0, Y_TOP + 4.5, -1.0); sc.add(washGlow);
    beamA = streakSprite(0xfff1dc, 0.0, 6, 34, true); beamA.position.set(0, Y_TOP + 8, -16); sc.add(beamA);
    beamB = streakSprite(0xffedd2, 0.0, 3.5, 26, true); beamB.position.set(-3.4, Y_TOP + 7.5, -13); sc.add(beamB);
    railGlow = namedGlow('white', 0xfff8ee, 0.0, 1, false); railGlow.position.set(0, Y_TOP + 9.5, -13.5); sc.add(railGlow);

    // ── 相机：正交（保留原片等距体素观感）──────────────────────────────────
    s.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);

    // ── DOM：右上角 DEV-03 楼层牌（电梯每过一层节缝换一个频道，CH01→CH07）──
    const r = s.domRoot;
    const dotHtml = Array.from({ length: 7 }, () => '<span style="display:inline-block;width:22px;height:4px;background:rgba(120,130,130,.34)"></span>').join('');
    r.innerHTML = `
      <div id="liftHud" style="position:absolute;left:1460px;top:64px;width:396px;padding:8px 0 11px 52px;text-align:right;opacity:0;color:#f1f4ef;background:linear-gradient(to left, rgba(6,9,11,.74) 0%, rgba(6,9,11,.48) 58%, rgba(6,9,11,0) 100%)">
        <div class="slot" data-slot="liftDept" style="font-family:var(--f-mono);font-size:14px;letter-spacing:3px;color:rgba(232,238,228,.86)">${TXT.liftDept}</div>
        <div style="margin-top:5px;display:flex;justify-content:flex-end;align-items:baseline;gap:12px">
          <span id="liftCh" style="display:inline-block;font-family:var(--f-din);font-weight:800;font-size:68px;line-height:0.92;letter-spacing:2px;color:#f6f2e4;text-shadow:0 2px 16px rgba(0,0,0,.55);transform-origin:100% 80%">CH01</span>
        </div>
        <div style="height:2px;background:rgba(240,238,226,.44);margin:10px 0 8px auto;width:232px"></div>
        <div id="liftName" class="slot" data-slot="liftCh1" style="font-family:var(--f-ui);font-size:21px;letter-spacing:2px;color:#f2efe4;text-shadow:0 2px 10px rgba(0,0,0,.6)">${TXT.liftCh1}</div>
        <div id="liftDots" style="margin-top:13px;display:flex;justify-content:flex-end;gap:6px">${dotHtml}</div>
      </div>`;
    hudWrap = r.querySelector('#liftHud'); hudCh = r.querySelector('#liftCh'); hudName = r.querySelector('#liftName');
    hudDots = [...r.querySelectorAll('#liftDots span')];
  };

  // 上行曲线：线性为主 + 两端平滑（对应源码 900*progress²(3-2progress) 截取的一段）
  const heightAt = (t) => {
    const p = seg(t, ASC0, ASC1);
    const e = 0.35 * p + 0.65 * (p * p * (3 - 2 * p));
    let h = Y_TOP * e;
    if (t > ASC1) { const d = t - ASC1; h = Y_TOP - 0.10 * Math.exp(-7 * d) * Math.cos(16 * d); }
    return h;
  };
  // 跨过 6 道节缝（24/48/…/144）的时刻 → 频道编号与换台闪烁全部按 t 求值（确定性）
  const JOINT_T = (() => {
    const a = [];
    for (let k = 1; k <= 6; k++) { let t = ASC0; while (t < ASC1 && heightAt(t) < k * JOINT) t += 0.002; a.push(t); }
    return a;
  })();
  const chAt = (t) => {
    if (t >= ASC1) return 7;
    let n = 1; for (const ct of JOINT_T) if (t >= ct) n++;
    return Math.min(7, n);
  };

  s.update = (t, app) => {
    const cam = s.camera;
    let dt = t - lastT; lastT = t;
    if (!(dt > 0) || dt > 0.12) dt = 1 / 60;

    // 上行 + 节间顿挫（源码：每过一节 joint，shake = 0.18 + |accel|*0.022，按 0.75/s 衰减）
    const p = seg(t, ASC0, ASC1);
    const accel = (1 - 2 * p) * 6.0;
    const settle = clamp((ASC1 - t) / 1.2, 0, 1);
    const jNow = Math.floor(heightAt(t) / JOINT + 0.0001);
    if (jNow !== joint) { joint = jNow; shake = 0.18 + Math.abs(accel) * 0.022; }
    shake = Math.max(0, shake - dt * 0.75);
    const hum = (Math.sin(t * 21.0) * 0.022 + Math.sin(t * 38.0) * 0.012) * settle;
    const jolt = Math.sin(t * 35.0) * shake * settle;
    const h = heightAt(t);
    lift.position.y = h + hum + jolt;

    // 人物：到站后转身、走向滑开的门（对应源码 arrival 的转身 + 步态起伏）
    const turnK = smooth(seg(t, 81.12, 81.62));
    const walkK = smooth(seg(t, 81.42, 82.4));
    chr.rotation.y = lerp(0.55, Math.PI, turnK) + Math.sin(t * 0.8) * 0.05 * (1 - turnK);
    chr.rotation.z = Math.sin(t * 2.2) * 0.012;
    chr.position.z = -walkK * 3.15;
    chr.position.y = Math.abs(Math.sin(t * 7.4)) * 0.055 * walkK + Math.sin(t * 2.4) * 0.008 * (1 - turnK);

    // 到站开门（源码：door.position.x = side*(2.25 + opening*3.65)，opening 1.6s 平滑）
    const openK = smooth(seg(t, 81.22, 82.02));
    doorL.position.x = -(2.25 + 3.65 * openK);
    doorR.position.x = 2.25 + 3.65 * openK;

    // 相机：绕轿厢环绕（方位 56°→15°）+ 先推近、结尾继续推近跟随角色进门
    const u = clamp((t - 77.0) / 5.4);
    const az0 = lerp(0.98, 0.26, easeInOutCubic(seg(t, 77.0, 81.0)));
    const closeK = smooth(seg(t, 77.15, 79.7));
    // 结尾强推镜：门滑开的同时视野一路收到门洞大小，视点穿过门框进入走廊
    const inK = Math.pow(smooth(seg(t, 81.15, 82.18)), 1.05);
    const az = lerp(az0, 0.05, inK);
    const viewH = lerp(lerp(26.6, 17.2, closeK), 5.9, inK);
    const elBase = 0.42 + 0.13 * Math.sin(Math.PI * clamp((t - 77.0) / 4.3));
    const el = lerp(elBase, 0.09, inK);
    // 视点：先在轿厢中部跟随角色，最后落到门洞中心并越过门板平面（z=-4.25）进入走廊
    const tx = 0.0, ty = lift.position.y + lerp(2.35, 3.08, inK), tz = lerp(-0.35, -5.45, inK);
    const dx = Math.sin(az) * Math.cos(el), dy = Math.sin(el), dz = Math.cos(az) * Math.cos(el);
    cam.position.set(tx + dx * 80 + jolt * 0.23, ty + dy * 80 + jolt * 0.1, tz + dz * 80);
    cam.up.set(0, 1, 0);
    cam.lookAt(tx, ty, tz);
    cam.rotateZ(lerp(-0.03, 0.02, u) + Math.sin(t * 1.15) * 0.01);
    const H = viewH / 2, W = H * 16 / 9;
    if (cam.top !== H) { cam.left = -W; cam.right = W; cam.top = H; cam.bottom = -H; cam.updateProjectionMatrix(); }

    // 推镜穿门：前墙在镜头越过它之前淡出，避免挡住门洞与角色
    const fwOp = 1 - smooth(seg(t, 81.42, 81.98));
    frontWall.material.opacity = fwOp;
    frontWall.visible = fwOp > 0.015;

    // 平行光跟随轿厢（阴影投在轿厢与周围井道上）
    sun.position.set(-18.8, lift.position.y + 2 + 61.8, 26.9);
    sun.target.position.set(0, lift.position.y + 2, 0);

    // 到达阶段光效：门缝先透光 → 门开走廊暖光涌入 → 整屏泛白
    const arriveK = smooth(seg(t, 80.35, 81.1));
    const doorGlowK = smooth(seg(t, 81.12, 82.05));
    const out = Math.pow(smooth(seg(t, 81.80, 82.38)), 1.5);
    endGlow.scale.setScalar(8 + 5 * doorGlowK);
    endGlow.material.opacity = 0.08 + 0.42 * doorGlowK;
    spillGlow.scale.setScalar(6 + 6 * doorGlowK + 8 * out);
    spillGlow.material.opacity = 0.12 * doorGlowK + 0.3 * out;
    washGlow.scale.setScalar(24 + 26 * out);
    washGlow.material.opacity = 0.05 * doorGlowK + 0.42 * out;
    railGlow.scale.setScalar(16 + 10 * arriveK);
    railGlow.material.opacity = 0.06 * arriveK + 0.1 * out;
    beamA.material.opacity = 0.03 * arriveK + 0.1 * doorGlowK + 0.2 * out;
    beamB.material.opacity = 0.02 * arriveK + 0.08 * doorGlowK + 0.14 * out;
    beamA.scale.set(6 + 3 * doorGlowK, 30 + 8 * arriveK, 1);
    beamB.scale.set(3.5 + 1.5 * doorGlowK, 24 + 6 * arriveK, 1);

    // 前后白闪：77.0 承接上一镜头的泛白；81.6 起泛白切入终卡（encode=1：线性渲染 → sRGB 输出）
    const fl0 = Math.pow(1 - seg(t, 77.0, 77.52), 1.8);

    // ── 楼层牌：频道号 + 频道名 + 七格梯 + 换台闪烁 ─────────────────────────
    const ch = chAt(t);
    if (hudCh._ch !== ch) {
      hudCh._ch = ch;
      hudCh.textContent = 'CH' + String(ch).padStart(2, '0');
      hudName.textContent = CH_NAMES[ch - 1];
      hudName.dataset.slot = 'liftCh' + ch;
      for (let i = 0; i < 7; i++) {
        const on = i < ch;
        hudDots[i].style.background = i === ch - 1 ? '#f8f4e4' : (on ? 'rgba(232,228,210,.56)' : 'rgba(120,130,130,.34)');
        hudDots[i].style.boxShadow = i === ch - 1 ? '0 0 10px rgba(250,246,230,.65)' : 'none';
      }
    }
    // 换台瞬间（跨过某道节缝 / 第一层亮起）闪一下：放大 + 提亮
    let chFlash = Math.exp(-Math.max(t - 77.28, 0) * 7) * (t >= 77.28 ? 1 : 0);
    if (ch > 1 && t >= JOINT_T[ch - 2]) chFlash = Math.max(chFlash, Math.exp(-(t - JOINT_T[ch - 2]) * 8));
    hudCh.style.transform = `scale(${(1 + 0.13 * chFlash).toFixed(4)})`;
    hudCh.style.color = `rgb(${Math.round(lerp(246, 255, chFlash))},${Math.round(lerp(242, 252, chFlash))},${Math.round(lerp(228, 244, chFlash))})`;
    hudCh.style.textShadow = `0 2px 16px rgba(0,0,0,.55), 0 0 ${(26 * chFlash).toFixed(1)}px rgba(255,244,214,${(0.75 * chFlash).toFixed(3)})`;
    hudName.style.opacity = (0.86 + 0.14 * chFlash).toFixed(3);
    const hudIn = smooth(seg(t, 77.26, 77.62));
    const hudOut = 1 - smooth(seg(t, 81.70, 82.04));
    hudWrap.style.opacity = (hudIn * hudOut).toFixed(3);
    hudWrap.style.transform = `translateY(${((1 - hudIn) * -10).toFixed(1)}px)`;

    app.post.set({
      grain: 0.045, vignette: 0.42 - 0.12 * doorGlowK, exposure: 1.04 + 0.06 * arriveK + 0.18 * doorGlowK + 0.3 * out,
      contrast: 1.04, sat: 0.9, tint: [0.99, 1.0, 1.008], encode: 1,
      ca: 0.0012 + 0.0012 * out, scan: 0.004,
      flashAmt: Math.min(1, fl0 * 0.96 + out * 0.97), flash: [0.99, 0.985, 0.975], fade: 1,
    });
    app.post.setBloom(0.2 + 0.06 * arriveK + 0.12 * doorGlowK + 0.45 * out, 0.78, 0.86 - 0.08 * out);
  };
  return s;
}

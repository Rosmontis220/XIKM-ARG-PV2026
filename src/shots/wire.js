// 18 wire [58.20, 63.20) — 推进器飞船线稿飞掠（主舰体 + 4 台巨型喷管 + 助推舱 + 桁架 + 格栅甲板）
import * as THREE from 'three';
import { clamp, lerp, seg, env, smooth, mulberry32 } from '../core/util.js';
import { makeGL, gradQuad } from './_h.js';

const TAU = Math.PI * 2;
const SVGNS = 'http://www.w3.org/2000/svg';
const BASE = [0.84, 1.0, 0.98];

function mkSvg(vb, css) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', vb); s.style.cssText = css || '';
  return s;
}

// ── 线框收集器：顶点色表示亮度（叠加混合，亮 = 更实） ─────────────────────────
class Wire {
  constructor() { this.p = []; this.c = []; }
  _v(x, y, z, b) { this.p.push(x, y, z); this.c.push(BASE[0] * b, BASE[1] * b, BASE[2] * b); }
  seg(a, b, bright = 1) { this._v(a[0], a[1], a[2], bright); this._v(b[0], b[1], b[2], bright); }
  poly(pts, bright = 1, close = true) {
    for (let i = 0; i < pts.length - 1; i++) this.seg(pts[i], pts[i + 1], bright);
    if (close) this.seg(pts[pts.length - 1], pts[0], bright);
  }
  // axis: 圆心所在平面的法向轴；arc/a0 允许画弧段
  circle(cx, cy, cz, r, axis = 'x', n = 48, bright = 0.6, arc = 1, a0 = 0) {
    const pts = []; const m = Math.max(8, Math.round(n * arc));
    for (let i = 0; i <= m; i++) {
      const a = a0 + (i / m) * TAU * arc;
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      if (axis === 'x') pts.push([cx, cy + u, cz + v]);
      else if (axis === 'y') pts.push([cx + u, cy, cz + v]);
      else pts.push([cx + u, cy + v, cz]);
    }
    this.poly(pts, bright, false);
  }
  box(cx, cy, cz, sx, sy, sz, bright = 0.6) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const P = (i, j, k) => [cx + (i ? hx : -hx), cy + (j ? hy : -hy), cz + (k ? hz : -hz)];
    const E = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
    for (const e of E) this.seg(P(e[0], e[1], e[2]), P(e[3], e[4], e[5]), bright);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    return new THREE.LineSegments(g, m);
  }
}

// 折线轮廓半径插值（按 x 升序）
function prof(arr, x) {
  if (x <= arr[0][0]) return arr[0][1];
  for (let i = 0; i < arr.length - 1; i++) {
    const a = arr[i], b = arr[i + 1];
    if (x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  }
  return arr[arr.length - 1][1];
}

// 方截面桁架（4 弦杆 + 环撑 + 斜撑）
function truss(W, a, b, size, bright = 0.5) {
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = B.clone().sub(A); const len = dir.length(); dir.normalize();
  const up0 = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(dir, up0).normalize();
  const v = new THREE.Vector3().crossVectors(dir, u).normalize();
  const h = size / 2;
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => new THREE.Vector3().addScaledVector(u, i * h).addScaledVector(v, j * h));
  const steps = Math.max(2, Math.round(len / (size * 1.35)));
  const P = (t, k) => {
    const c = corners[k];
    return [A.x + dir.x * len * t + c.x, A.y + dir.y * len * t + c.y, A.z + dir.z * len * t + c.z];
  };
  for (let k = 0; k < 4; k++) W.seg(P(0, k), P(1, k), bright);
  for (let s = 0; s < steps; s++) {
    const t0 = s / steps, t1 = (s + 1) / steps;
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      W.seg(P(t0, k), P(t0, k2), bright * 0.8);
      if ((s + k) % 2 === 0) W.seg(P(t0, k), P(t1, k2), bright * 0.62);
      else W.seg(P(t0, k2), P(t1, k), bright * 0.62);
    }
  }
}

// ── 飞船本体 ─────────────────────────────────────────────────────────────────
function buildShip(W) {
  const rnd = mulberry32(9001);
  const fills = new THREE.Group();
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x030809, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const addFill = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, fillMat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); fills.add(m); return m;
  };

  // ── A. 主舰体（轴线 = x；舰艏 +x，舰尾 -x） ─────────────────────────────────
  addFill(new THREE.CylinderGeometry(0.92, 0.92, 5.4, 40, 1, true), 0.5, 0, 0, 0, 0, -Math.PI / 2);
  // 尾部密肋
  for (let i = 0; i < 10; i++) W.circle(-2.2 + i * 0.2, 0, 0, 0.92, 'x', 64, (i & 1) ? 0.34 : 0.52);
  // 中前段稀肋
  for (const [x, br] of [[0.35, 0.36], [1.15, 0.3], [1.9, 0.26], [2.55, 0.26], [3.1, 0.3]]) W.circle(x, 0, 0, 0.92, 'x', 64, br);
  // 纵向蒙皮线（断续）
  for (let k = 0; k < 22; k++) {
    const a = (k + 0.5) / 22 * TAU, cy = Math.cos(a) * 0.92, cz = Math.sin(a) * 0.92;
    let x = -2.2;
    while (x < 3.1) {
      const x2 = Math.min(3.1, x + 0.45 + rnd() * 0.85);
      W.seg([x, cy, cz], [x2, cy, cz], 0.15 + rnd() * 0.26);
      x = x2 + 0.05 + rnd() * 0.12;
    }
  }
  // 两道环形对接箍
  for (const [x, br] of [[-0.45, 0.92], [0.95, 0.78]]) {
    W.circle(x, 0, 0, 0.955, 'x', 64, br);
    W.circle(x, 0, 0, 1.02, 'x', 64, br);
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU, c = Math.cos(a), s = Math.sin(a);
      W.seg([x, c * 0.955, s * 0.955], [x, c * 1.02, s * 1.02], br * 0.75);
    }
  }

  // 舰体表面检修舱盖 / 小面板（贴圆柱面的小矩形）
  for (let i = 0; i < 46; i++) {
    const x = -2.05 + rnd() * 5.0, a = rnd() * TAU, w = 0.12 + rnd() * 0.22, d = 0.1 + rnd() * 0.16;
    const r = 0.925, br = 0.3 + rnd() * 0.28;
    const P = (px, da) => [px, Math.cos(a + da) * r, Math.sin(a + da) * r];
    W.poly([P(x - w, -d), P(x + w, -d), P(x + w, d), P(x - w, d)], br);
  }

  // ── B. 舰艏锥（加密：多道环肋 + 经线 + 面板 + 传感器舱 + 姿态喷口 + 探针） ──
  const NX0 = 3.2, NX1 = 5.1, NR = 0.92;
  const nR = (x) => Math.max(0, NR * (NX1 - x) / (NX1 - NX0));
  const nP = (x, ang, dr = 0.008) => { const r = nR(x) + dr; return [x, Math.cos(ang) * r, Math.sin(ang) * r]; };
  addFill(new THREE.ConeGeometry(NR, NX1 - NX0, 48, 1, true), (NX0 + NX1) / 2, 0, 0, 0, 0, -Math.PI / 2);
  // 主环肋 18 道（每 3 道加亮）+ 环间交错细分短弧
  for (let i = 0; i < 18; i++) {
    const x = 3.24 + i * 0.104;
    W.circle(x, 0, 0, nR(x), 'x', 56, (i % 3 === 0) ? 0.42 : 0.2);
    if (i % 3 !== 0 && i < 17) {
      const xm = x + 0.052;
      for (let k = 0; k < 3; k++) W.circle(xm, 0, 0, nR(xm), 'x', 20, 0.16, 0.28, k * TAU / 3 + (i & 1) * 0.5);
    }
  }
  // 纵向经线 20 条 + 每格交错的半经段
  for (let k = 0; k < 20; k++) {
    const ang = k / 20 * TAU + 0.08;
    W.seg(nP(3.17, ang), nP(5.06, ang, 0.004), 0.17);
    const a2 = ang + TAU / 40;
    for (let j = 0; j < 6; j++) {
      const xa = 3.24 + j * 0.30 + (k & 1) * 0.15, xb = Math.min(5.0, xa + 0.2);
      if (xa < 4.95) W.seg(nP(xa, a2, 0.006), nP(xb, a2, 0.006), 0.2);
    }
  }
  // 前段对接环箍（双线 + 肋板）与中段细箍
  for (const [x, w, br] of [[3.34, 0.065, 0.86], [4.28, 0.05, 0.7]]) {
    W.circle(x, 0, 0, nR(x) + 0.02, 'x', 64, br);
    W.circle(x + w, 0, 0, nR(x + w) + 0.02, 'x', 64, br);
    for (let k = 0; k < 24; k++) {
      const ang = k / 24 * TAU, r1 = nR(x) + 0.02, r2 = nR(x + w) + 0.02;
      W.seg([x, Math.cos(ang) * r1, Math.sin(ang) * r1], [x + w, Math.cos(ang) * r2, Math.sin(ang) * r2], br * 0.6);
    }
  }
  // 锥面面板（随机小块，贴母线展开）
  for (let i = 0; i < 64; i++) {
    const x = 3.42 + rnd() * 1.43;
    const ang = rnd() * TAU, wa = 0.09 + rnd() * 0.16, wx = 0.05 + rnd() * 0.13;
    const br = 0.24 + rnd() * 0.22;
    const x2 = Math.min(4.92, x + wx);
    W.poly([nP(x, ang - wa, 0.006), nP(x2, ang - wa, 0.006), nP(x2, ang + wa, 0.006), nP(x, ang + wa, 0.006)], br);
  }
  // 传感器舱（径向小凸块，两排）
  for (const [x, n, size] of [[3.62, 8, 0.11], [4.08, 6, 0.085]]) {
    for (let k = 0; k < n; k++) {
      const ang = k / n * TAU + (x > 4 ? 0.4 : 0.2), r = nR(x) + 0.02;
      const cy = Math.cos(ang) * r, cz = Math.sin(ang) * r, d = 0.06 + size;
      const cy2 = Math.cos(ang) * (r + d), cz2 = Math.sin(ang) * (r + d);
      W.seg([x - size, cy, cz], [x - size, cy2, cz2], 0.4);
      W.seg([x + size, cy, cz], [x + size, cy2, cz2], 0.4);
      W.seg([x - size, cy2, cz2], [x + size, cy2, cz2], 0.56);
    }
  }
  // 姿态喷口（4 向 × 2 处小喇叭）
  for (const x of [3.82, 4.5]) for (let k = 0; k < 4; k++) {
    const ang = k / 4 * TAU + Math.PI / 4, r = nR(x) + 0.01, da = 0.07, x2 = x + 0.05, r2 = nR(x2) + 0.11;
    const p0 = [x - 0.05, Math.cos(ang - da) * r, Math.sin(ang - da) * r];
    const p1 = [x - 0.05, Math.cos(ang + da) * r, Math.sin(ang + da) * r];
    const p2 = [x2, Math.cos(ang + da * 0.6) * r2, Math.sin(ang + da * 0.6) * r2];
    const p3 = [x2, Math.cos(ang - da * 0.6) * r2, Math.sin(ang - da * 0.6) * r2];
    W.poly([p0, p3, p2, p1], 0.55);
    W.seg(p0, p1, 0.4);
  }
  // 鼻尖探针组（主轴 + 小环 + 四向支杆 + 小天线）
  W.seg([5.05, 0, 0], [5.95, 0, 0], 0.8);
  for (const [x, r, br] of [[5.22, 0.045, 0.6], [5.42, 0.038, 0.52], [5.62, 0.03, 0.5], [5.82, 0.02, 0.46]]) W.circle(x, 0, 0, r, 'x', 14, br);
  for (let k = 0; k < 4; k++) {
    const ang = k / 4 * TAU + 0.35, c = Math.cos(ang), s2 = Math.sin(ang);
    W.seg([5.42, 0, 0], [5.72, c * 0.34, s2 * 0.34], 0.5);
    W.seg([5.72, c * 0.34, s2 * 0.34], [5.86, c * 0.2, s2 * 0.2], 0.42);
    W.seg([5.42, c * 0.15, s2 * 0.15], [5.72, c * 0.34, s2 * 0.34], 0.34);
  }
  W.seg([5.72, 0, 0], [5.72, 0.12, 0.05], 0.42);
  W.seg([5.72, 0, 0], [5.72, -0.1, -0.06], 0.4);

  // ── C. 4 台主推进器（巨型喷管，2×2 布置） ──────────────────────────────────
  const NFL = [[-4.12, 0.43], [-3.5, 0.34], [-2.55, 0.34]];
  for (const py of [-0.40, 0.40]) for (const pz of [-0.40, 0.40]) {
    addFill(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 28, 1, true), -3.025, py, pz, 0, 0, -Math.PI / 2);
    addFill(new THREE.CylinderGeometry(0.43, 0.34, 0.58, 28, 1, true), -3.79, py, pz, 0, 0, -Math.PI / 2);
    addFill(new THREE.CircleGeometry(0.43, 24), -3.52, py, pz, 0, Math.PI / 2, 0);
    // 喷管环肋
    for (let i = 0; i <= 12; i++) {
      const x = -2.58 - i * 0.1235;
      W.circle(x, py, pz, prof(NFL, x), 'x', 44, (i % 3 === 0) ? 0.8 : 0.52);
    }
    // 唇口
    W.circle(-4.1, py, pz, 0.43, 'x', 48, 1.08);
    W.circle(-4.13, py, pz, 0.455, 'x', 48, 0.82);
    // 纵缝
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU + 0.1, c = Math.cos(a), s = Math.sin(a);
      W.seg([-2.55, py + c * 0.34, pz + s * 0.34], [-3.5, py + c * 0.34, pz + s * 0.34], 0.26);
      W.seg([-3.5, py + c * 0.34, pz + s * 0.34], [-4.1, py + c * 0.43, pz + s * 0.43], 0.3);
    }
    // 内腔同心环 + 涡轮辐条
    W.circle(-4.05, py, pz, 0.35, 'x', 40, 0.62);
    W.circle(-3.92, py, pz, 0.28, 'x', 36, 0.5);
    W.circle(-3.8, py, pz, 0.21, 'x', 32, 0.46);
    W.circle(-3.68, py, pz, 0.1, 'x', 24, 0.52);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU;
      W.seg([-3.9, py + Math.cos(a) * 0.21, pz + Math.sin(a) * 0.21], [-3.9, py + Math.cos(a) * 0.35, pz + Math.sin(a) * 0.35], 0.42);
    }
  }

  // ── D. 两侧助推舱（带环肋圆筒 + 球冠） ──────────────────────────────────────
  for (const sz of [-1, 1]) {
    const pz = sz * 1.24;
    addFill(new THREE.CylinderGeometry(0.30, 0.30, 1.55, 24, 1, true), -2.68, 0, pz, 0, 0, -Math.PI / 2);
    for (let i = 0; i <= 10; i++) {
      const x = -1.92 - i * 0.155;
      W.circle(x, 0, pz, 0.30, 'x', 32, (i % 3 === 0) ? 0.72 : 0.46);
    }
    for (const [dx, r, br] of [[0.02, 0.292, 0.62], [0.07, 0.272, 0.55], [0.14, 0.23, 0.5], [0.21, 0.16, 0.44], [0.26, 0.08, 0.4]]) W.circle(-3.45 - dx, 0, pz, r, 'x', 28, br);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU + 0.2, c = Math.cos(a), s = Math.sin(a);
      W.seg([-1.9, c * 0.30, pz + s * 0.30], [-3.45, c * 0.30, pz + s * 0.30], 0.24);
      // 球冠经线
      W.seg([-3.45, c * 0.30, pz + s * 0.30], [-3.68, c * 0.12, pz + s * 0.12], 0.34);
    }
    // 挂架
    for (const px of [-2.15, -3.15]) {
      W.box(px, 0, sz * 0.95, 0.16, 0.34, 0.42, 0.52);
      addFill(new THREE.BoxGeometry(0.16, 0.34, 0.42), px, 0, sz * 0.95);
    }
  }

  // ── E. 腹部分段推进器组（5 枚一列圆角块 × 2 列） ───────────────────────────
  for (const sz of [-1, 1]) for (let k = 0; k < 5; k++) {
    const bx = -1.45 + k * 0.74, by = -0.96, bz = sz * 0.4;
    W.box(bx, by, bz, 0.62, 0.30, 0.46, 0.54);
    W.seg([bx - 0.2, by - 0.151, bz - 0.231], [bx - 0.2, by - 0.151, bz + 0.231], 0.6);
    W.seg([bx + 0.2, by - 0.151, bz - 0.231], [bx + 0.2, by - 0.151, bz + 0.231], 0.6);
    addFill(new THREE.BoxGeometry(0.62, 0.30, 0.46), bx, by, bz);
  }

  // ── F. 尾部发动机护环（顶部开口的大环 + 辐条） ─────────────────────────────
  W.circle(-1.55, 0, 0, 2.3, 'x', 96, 0.55, 0.88, 0.38);
  W.circle(-1.55, 0, 0, 2.42, 'x', 96, 0.66, 0.88, 0.38);
  W.circle(-1.9, 0, 0, 2.36, 'x', 96, 0.3, 0.88, 0.38);
  for (let k = 0; k < 11; k++) {
    const a = 0.5 + k / 11 * 5.3, c = Math.cos(a), s = Math.sin(a);
    W.seg([-1.55, c * 1.12, s * 1.12], [-1.55, c * 2.3, s * 2.3], 0.42);
    W.box(-1.55, c * 2.36, s * 2.36, 0.16, 0.1, 0.1, 0.55);
  }

  // ── G. 桁架臂与桅杆 ────────────────────────────────────────────────────────
  truss(W, [-1.15, 0.0, 0.92], [-4.7, 0.9, 3.4], 0.27, 0.62);       // 右后长臂
  truss(W, [-1.15, 0.0, -0.92], [-4.3, 0.75, -3.1], 0.27, 0.56);   // 左后长臂
  truss(W, [0.25, 0.72, 0.82], [3.6, 2.8, 2.9], 0.23, 0.58);       // 右前斜臂
  truss(W, [0.3, -0.92, 0.22], [0.3, -4.35, 0.22], 0.31, 0.6);     // 腹部垂桅
  truss(W, [-2.15, 0.55, 0.3], [-2.15, 1.55, 0.3], 0.16, 0.5);     // 背部小桅
  W.seg([-2.15, 1.55, 0.3], [-2.9, 2.5, 0.6], 0.42);
  W.seg([-2.15, 1.55, 0.3], [-1.5, 2.35, -0.2], 0.38);

  // ── H. 格栅甲板（下方平台） ────────────────────────────────────────────────
  const DY = -3.7;
  for (let ix = -17; ix <= 12; ix++) for (let iz = -10; iz <= 10; iz++) {
    const cx = ix * 1.45, cz = iz * 1.08;
    const hx = 0.66, hz = 0.47;
    const br = 0.2 + rnd() * 0.14;
    W.poly([[cx - hx, DY, cz - hz], [cx + hx, DY, cz - hz], [cx + hx, DY, cz + hz], [cx - hx, DY, cz + hz]], br);
  }
  for (const zz of [-3.0, -2.86, 2.86, 3.0]) W.seg([-24, DY + 0.02, zz], [17, DY + 0.02, zz], 0.5);
  for (let ix = -5; ix <= 5; ix++) W.seg([ix * 5.8, DY + 0.02, -10.2], [ix * 5.8, DY + 0.02, 10.2], 0.34);

  // ── I. 漂浮碎件 ───────────────────────────────────────────────────────────
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, r = 3.2 + rnd() * 5.5, yy = (rnd() - 0.45) * 5.5, xx = -5 + rnd() * 11;
    W.box(xx, yy, Math.cos(a) * r * 0.8, 0.25 + rnd() * 0.5, 0.05 + rnd() * 0.1, 0.2 + rnd() * 0.5, 0.26 + rnd() * 0.14);
  }

  return fills;
}

// ── 镜头关键帧（lt 秒 → 相机位置 / 注视点 / 滚转 / FOV） ──────────────────────
const KEYS = [
  { t: 0.00, p: [-10.6, 0.20, 3.6], l: [-2.4, 0.00, 0.00], r: 0.06, f: 46 },
  { t: 0.85, p: [-8.4, 0.15, 3.3], l: [-2.6, 0.05, 0.00], r: 0.08, f: 48 },
  { t: 1.60, p: [-6.2, 0.00, 2.3], l: [-2.4, 0.00, -0.05], r: 0.12, f: 52 },
  { t: 2.35, p: [-3.0, -0.9, 1.7], l: [-0.1, -0.15, 0.00], r: 0.04, f: 54 },
  { t: 3.10, p: [0.4, -1.9, 1.2], l: [2.4, -0.5, -0.05], r: -0.12, f: 56 },
  { t: 3.85, p: [2.7, -1.5, 1.9], l: [3.3, -0.3, 0.00], r: -0.20, f: 56 },
  { t: 4.55, p: [5.1, -1.15, 2.3], l: [3.6, -0.2, 0.00], r: -0.28, f: 58 },
  { t: 5.00, p: [6.9, -0.95, 2.0], l: [4.7, -0.25, 0.00], r: -0.34, f: 60 },
];

// 非均匀时间 Catmull-Rom（Hermite 形式，逐分量求值）
function hermite(keys, t, get) {
  const n = keys.length;
  if (t <= keys[0].t) return get(keys[0]);
  if (t >= keys[n - 1].t) return get(keys[n - 1]);
  let i = 0; while (i < n - 2 && t > keys[i + 1].t) i++;
  const k0 = keys[i], k1 = keys[i + 1], kp = keys[Math.max(0, i - 1)], kn = keys[Math.min(n - 1, i + 2)];
  const h = k1.t - k0.t, s = (t - k0.t) / h;
  const v0 = get(k0), v1 = get(k1);
  const m0 = (get(k1) - get(kp)) / (k1.t - kp.t);
  const m1 = (get(kn) - get(k0)) / (kn.t - k0.t);
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * h * m1;
}

export function shotWire(app) {
  const s = makeGL(app, 'wire', 58.20, 63.20, 48);
  let bgQuad, root, plusSvg, whipSvg, whipG;
  s.build = () => {
    const sc = s.scene;
    bgQuad = gradQuad([0.004, 0.007, 0.009], [0.008, 0.013, 0.015], [0.004, 0.007, 0.008], { vig: 0.3 });
    sc.add(bgQuad);
    root = new THREE.Group(); sc.add(root); s.root = root;

    const W = new Wire();
    const fills = buildShip(W);
    root.add(W.build());
    root.add(fills);

    // DOM：十字星点
    const r = s.domRoot;
    plusSvg = mkSvg('0 0 1920 1080', 'position:absolute;left:0;top:0;width:1920px;height:1080px');
    const r2 = mulberry32(808);
    for (let i = 0; i < 42; i++) {
      const x = 50 + r2() * 1750, y = 80 + r2() * 900, sz = 4 + r2() * 7;
      const o = 0.3 + r2() * 0.5;
      plusSvg.innerHTML += `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) rotate(${(r2() * 40 - 20).toFixed(0)})" opacity="${o.toFixed(2)}"><path d="M ${-sz} 0 H ${sz} M 0 ${-sz} V ${sz}" stroke="rgba(226,244,240,.9)" stroke-width="1.8"/><path d="M ${-sz * 0.5} ${-sz * 0.5} L ${sz * 0.5} ${sz * 0.5} M ${-sz * 0.5} ${sz * 0.5} L ${sz * 0.5} ${-sz * 0.5}" stroke="rgba(200,232,230,.55)" stroke-width="1.2"/></g>`;
    }
    r.appendChild(plusSvg);

    // DOM：收尾斜向速度线
    whipSvg = mkSvg('0 0 1920 1080', 'position:absolute;left:0;top:0;width:1920px;height:1080px;opacity:0');
    const rw = mulberry32(3311);
    let lines = '';
    for (let i = 0; i < 16; i++) {
      const y = (i - 8) * 58 + (rw() - 0.5) * 24, x0 = -1500 + rw() * 1500, len = 700 + rw() * 1600;
      const wdt = 1 + rw() * 2.2, o = 0.25 + rw() * 0.55;
      lines += `<line x1="${x0.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x0 + len).toFixed(0)}" y2="${y.toFixed(0)}" stroke="rgba(214,240,238,${o.toFixed(2)})" stroke-width="${wdt.toFixed(1)}"/>`;
    }
    whipSvg.innerHTML = `<g transform="translate(960 540) rotate(-40)"><g class="whipg">${lines}</g></g>`;
    whipG = whipSvg.querySelector('.whipg');
    r.appendChild(whipSvg);
  };

  s.update = (t, app) => {
    const lt = clamp(t - 58.20, 0, 5.0);
    bgQuad.userData.u.uTime.value = t;
    const cam = s.camera;
    const gx = (k) => k.p[0], gy = (k) => k.p[1], gz = (k) => k.p[2];
    const lx = (k) => k.l[0], ly = (k) => k.l[1], lz = (k) => k.l[2];
    cam.position.set(hermite(KEYS, lt, gx), hermite(KEYS, lt, gy), hermite(KEYS, lt, gz));
    cam.lookAt(hermite(KEYS, lt, lx), hermite(KEYS, lt, ly), hermite(KEYS, lt, lz));
    cam.rotation.z = hermite(KEYS, lt, (k) => k.r);
    cam.fov = hermite(KEYS, lt, (k) => k.f);
    cam.updateProjectionMatrix();

    // 飞船保持静止（平扫，无浮动/无抖动）
    s.root.position.y = 0;
    s.root.rotation.x = 0;

    // 十字星闪烁（仅亮度呼吸，不位移）
    plusSvg.style.opacity = (0.6 + 0.4 * Math.sin(t * 3.4)).toFixed(2);

    // 收尾斜向速度线（62.3–63.05）
    const wp = env(t, 62.3, 62.55, 62.85, 63.08);
    if (wp > 0.005) {
      whipSvg.style.opacity = (wp * 0.85).toFixed(2);
      const dx = -520 * smooth(seg(t, 62.3, 63.05)) - 40;
      whipG.setAttribute('transform', `translate(${dx.toFixed(1)} 0)`);
    } else whipSvg.style.opacity = '0';

    app.post.set({
      grain: 0.07, vignette: 0.3, exposure: 1.04, contrast: 1.08, sat: 0.9, tint: [0.92, 1.0, 1.0],
      ca: 0.0008 + 0.0026 * env(t, 62.0, 62.4, 62.75, 63.0), scan: 0.01,
      fade: smooth(seg(t, 58.20, 58.36)) * (1 - smooth(seg(t, 62.95, 63.20))),
      flashAmt: 0.62 * (1 - smooth(seg(t, 58.20, 58.46))) + 0.1 * env(t, 59.9, 60.02, 60.1, 60.3),
      flash: [0.82, 0.95, 0.94],
    });
    app.post.setBloom(0.7, 0.74, 0.38);
  };
  return s;
}

// GLB 模型实例化辅助：统一替换为线框 / 全息 / 实体材质
import * as THREE from 'three';

/** 克隆一份模型，并给所有网格换上指定材质（返回 group 与网格数组） */
export function instance(app, name, material) {
  const src = app.models[name];
  if (!src) { const g = new THREE.Group(); g.name = name + '_missing'; return g; }
  const g = src.clone(true);
  const meshes = [];
  g.traverse((o) => { if (o.isMesh) { meshes.push(o); if (material) o.material = material; } });
  g.userData.meshes = meshes;
  return g;
}

/** 为实例追加边缘线（EdgesGeometry LineSegments），返回 group */
export function addEdges(g, color = 0xffffff, opacity = 0.8, threshold = 28, additive = true) {
  const lines = [];
  const targets = g.userData.meshes || [];
  for (const m of targets) {
    const eg = new THREE.EdgesGeometry(m.geometry, threshold);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const ls = new THREE.LineSegments(eg, mat);
    m.add(ls); lines.push(ls);
  }
  g.userData.edges = lines;
  return g;
}

/** 收集实例内全部网格材质并设置透明度等 */
export function forEachMat(g, fn) {
  const seen = new Set();
  (g.userData.meshes || []).forEach((m, i) => { if (!seen.has(m.material)) { seen.add(m.material); fn(m.material, m, i); } });
}

/** 给一个模型组递归设置渲染顺序 */
export function setOrder(g, order) { g.traverse((o) => { o.renderOrder = order; }); }

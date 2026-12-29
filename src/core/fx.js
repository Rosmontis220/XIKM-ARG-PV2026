// WebGL 通用特效件：光斑精灵、全屏着色器四边形、星空、线材质
import * as THREE from 'three';
import { glowTex, streakTex, raysTex, noiseTex } from './tex.js';
import { mulberry32 } from './util.js';

const QUAD_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** 全屏叠加层：fragment 里可用 vUv / uTime 以及传入的 uniforms；始终覆盖在场景最上层 */
export function screenQuad(frag, uniforms = {}, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, ...uniforms },
    vertexShader: QUAD_VERT,
    fragmentShader: frag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: opts.blending ?? THREE.NormalBlending,
    premultipliedAlpha: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = opts.order ?? 1000;
  return mesh;
}

/** 加色光斑 Sprite */
export function glowSprite(tex, color = 0xffffff, opacity = 1, size = 1, depthTest = true) {
  const mat = new THREE.SpriteMaterial({
    map: tex, color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest,
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  return s;
}
export function namedGlow(name, color = 0xffffff, opacity = 1, size = 1, depthTest = true) {
  return glowSprite(glowTex(name), color, opacity, size, depthTest);
}
export function streakSprite(color = 0xbff0ee, opacity = 1, w = 8, h = 0.6, depthTest = true) {
  const t = streakTex([190, 240, 238]);
  const mat = new THREE.SpriteMaterial({ map: t, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest });
  const s = new THREE.Sprite(mat);
  s.scale.set(w, h, 1);
  return s;
}
let _rayCache = {};
export function raySprite(seed = 1, color = 0xffffff, opacity = 1, size = 8, depthTest = false) {
  const key = seed + '_' + color;
  if (!_rayCache[key]) _rayCache[key] = raysTex(seed, 80, 1024, [255, 255, 255]);
  const mat = new THREE.SpriteMaterial({ map: _rayCache[key], color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest });
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  return s;
}
export { noiseTex };

/** 透视星空 / 漂浮尘点 */
export function dustField(count, spread, seed = 1, color = 0xcfe8e8, size = 2.2, opacity = 0.7) {
  const rnd = mulberry32(seed * 31 + 7);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rnd() - 0.5) * spread[0];
    pos[i * 3 + 1] = (rnd() - 0.5) * spread[1];
    pos[i * 3 + 2] = (rnd() - 0.5) * spread[2];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ map: glowTex('white'), color, size, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  return new THREE.Points(g, m);
}

/** 细线几何助手：从点集生成 LineSegments */
export function lineSegs(points, color = 0xffffff, opacity = 0.6, additive = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  return new THREE.LineSegments(g, m);
}

/** 常用归一化：让 mesh 材质重置透明排序 */
export function basicMat(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}
export function additiveMat(color = 0xffffff, opacity = 1, map = null) {
  return new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
}

/** 圆形/环形光晕平面（面向相机的扁平圆盘或任意摆放） */
export function softDisc(tex, color = 0xffffff, opacity = 1, size = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), additiveMat(color, opacity, tex));
  return m;
}

/** 地球/行星大气感的径向边缘着色器材质（用于圆形光门、光晕面） */
export function radialShaderMat(frag, uniforms = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, ...uniforms },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: frag, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.AdditiveBlending,
  });
}

// 镜头工厂：统一 scene / camera / DOM 根节点的创建
import * as THREE from 'three';

export function makeGL(app, id, start, end, fov = 40, near = 0.1, far = 4000) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, near, far);
  const s = {
    id, start, end, gl: true, scene, camera,
    domRoot: app.root(id),
    build: () => {}, update: () => {},
  };
  return s;
}

export function makeDOM(app, id, start, end) {
  return {
    id, start, end, gl: false,
    domRoot: app.root(id),
    build: () => {}, update: () => {},
  };
}

/** 标准渐变背景全屏层（竖向三段渐变 + 暗角），color 为 [r,g,b] 0..1 */
export function gradQuad(top, mid, bot, opts = {}) {
  const u = {
    uTop: { value: new THREE.Vector3(...top) },
    uMid: { value: new THREE.Vector3(...mid) },
    uBot: { value: new THREE.Vector3(...bot) },
    uMidPos: { value: opts.midPos ?? 0.5 },
    uVig: { value: opts.vig ?? 0.5 },
    uGlow: { value: new THREE.Vector3(...(opts.glow || [0, 0, 0])) },
    uGlowC: { value: new THREE.Vector2(...(opts.glowC || [0.5, 0.5])) },
    uGlowR: { value: opts.glowR ?? 0.5 },
    uTime: { value: 0 },
  };
  const frag = /* glsl */`
    uniform vec3 uTop, uMid, uBot, uGlow; uniform float uMidPos, uVig, uGlowR, uTime; uniform vec2 uGlowC; varying vec2 vUv;
    void main(){
      float y = vUv.y;
      vec3 c = y > uMidPos ? mix(uMid, uTop, (y - uMidPos) / (1.0 - uMidPos)) : mix(uBot, uMid, y / uMidPos);
      vec2 g = (vUv - uGlowC) * vec2(16.0/9.0, 1.0);
      c += uGlow * exp(-dot(g, g) / (uGlowR * uGlowR));
      float v = 1.0 - uVig * smoothstep(0.35, 1.05, length((vUv - 0.5) * vec2(1.1, 1.0)));
      c *= v;
      c += (fract(sin(dot(vUv * 913.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.02;
      gl_FragColor = vec4(c, 1.0);
    }`;
  // 复用 fx.screenQuad 的顶点着色器
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: frag, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false; m.renderOrder = -100;
  m.userData.u = u;
  return m;
}

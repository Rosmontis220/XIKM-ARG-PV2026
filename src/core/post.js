// 后处理链：RenderPass → UnrealBloomPass → 统一调色/颗粒/色散/闪白 GradePass
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uExposure: { value: 1 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0.35 },
    uGrain: { value: 0.035 },
    uCA: { value: 0 },
    uScan: { value: 0 },
    uFlashAmt: { value: 0 },
    uFlash: { value: new THREE.Vector3(1, 1, 1) },
    uFade: { value: 1 },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uLetter: { value: 0 },
    uEncode: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uExposure, uSat, uContrast, uVignette, uGrain, uCA, uScan, uFlashAmt, uFade, uLetter, uEncode;
    uniform vec3 uTint, uFlash, uLift;
    varying vec2 vUv;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    void main(){
      vec2 uv = vUv; vec2 c = uv - 0.5;
      vec2 d = c * dot(c, c) * uCA;
      vec3 col = vec3(texture2D(tDiffuse, uv + d).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d).b);
      col *= uExposure * uTint;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      col += uLift;
      float v = 1.0 - uVignette * smoothstep(0.38, 1.0, length(c * vec2(1.12, 1.0)));
      col *= v;
      col += (h21(uv * vec2(1920.0, 1080.0) + fract(uTime * 1.31) * 97.3) - 0.5) * uGrain;
      col *= 1.0 + uScan * sin(uv.y * 1080.0 * 3.14159265);
      if (uEncode > 0.5) { vec3 cc = max(col, vec3(0.0)); col = mix(cc * 12.92, 1.055 * pow(cc, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), cc)); }
      col = mix(col, uFlash, clamp(uFlashAmt, 0.0, 1.0));
      col *= uFade;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export function createPost(renderer, W = 1920, H = 1080) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.0, 0.6, 0.75);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  const g = grade.uniforms;
  const defaults = () => ({
    exposure: 1, tint: [1, 1, 1], sat: 1, contrast: 1, vignette: 0.35, grain: 0.035, ca: 0, scan: 0,
    flashAmt: 0, flash: [1, 1, 1], fade: 1, lift: [0, 0, 0],
  });
  let cur = defaults();
  const api = {
    composer, renderPass, bloom, grade,
    /** 每帧开始前重置为默认调色，shot 再覆盖 */
    resetGrade() {
      cur = defaults();
      g.uExposure.value = 1; g.uTint.value.set(1, 1, 1); g.uSat.value = 1; g.uContrast.value = 1;
      g.uVignette.value = 0.35; g.uGrain.value = 0.035; g.uCA.value = 0; g.uScan.value = 0;
      g.uFlashAmt.value = 0; g.uFlash.value.set(1, 1, 1); g.uFade.value = 1; g.uLift.value.set(0, 0, 0); g.uEncode.value = 0;
      bloom.strength = 0; bloom.radius = 0.6; bloom.threshold = 0.8;
    },
    setBloom(strength, radius = 0.6, threshold = 0.8) {
      bloom.strength = strength; bloom.radius = radius; bloom.threshold = threshold;
    },
    /** 直接覆盖 GradePass 的任意 uniform（按短名） */
    set(o = {}) {
      if (o.time !== undefined) g.uTime.value = o.time;
      if (o.exposure !== undefined) g.uExposure.value = o.exposure;
      if (o.tint) g.uTint.value.set(o.tint[0], o.tint[1], o.tint[2]);
      if (o.sat !== undefined) g.uSat.value = o.sat;
      if (o.contrast !== undefined) g.uContrast.value = o.contrast;
      if (o.vignette !== undefined) g.uVignette.value = o.vignette;
      if (o.grain !== undefined) g.uGrain.value = o.grain;
      if (o.ca !== undefined) g.uCA.value = o.ca;
      if (o.scan !== undefined) g.uScan.value = o.scan;
      if (o.flashAmt !== undefined) g.uFlashAmt.value = o.flashAmt;
      if (o.flash) g.uFlash.value.set(o.flash[0], o.flash[1], o.flash[2]);
      if (o.fade !== undefined) g.uFade.value = o.fade;
      if (o.lift) g.uLift.value.set(o.lift[0], o.lift[1], o.lift[2]);
      if (o.encode !== undefined) g.uEncode.value = o.encode;
    },
    setSize(w, h) { composer.setSize(w, h); bloom.setSize(w, h); },
  };
  return api;
}

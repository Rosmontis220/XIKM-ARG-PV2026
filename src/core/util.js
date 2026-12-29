// 通用数学 / 缓动 / 随机工具（纯函数，无副作用）
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a));
// 段内进度：t 在 [a,b] 内映射到 0..1（带钳制）
export const seg = (t, a, b) => clamp((t - a) / (b - a));
// 梯形包络：a→b 淡入，c→d 淡出
export const env = (t, a, b, c, d) => Math.min(seg(t, a, b), 1 - seg(t, c, d));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const easeInQuad = (x) => x * x;
export const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
export const easeInCubic = (x) => x * x * x;
export const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
export const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutQuint = (x) => 1 - Math.pow(1 - x, 5);
export const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const easeInExpo = (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10));
export const easeInOutExpo = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;
export const easeOutBack = (x, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

// 单个脉冲：t=a 时起，b 时达峰，c 时归零
export const pulse = (t, a, b, c) => (t <= a || t >= c) ? 0 : (t < b ? smooth(invLerp(a, b, t)) : 1 - smooth(invLerp(b, c, t)));

// 确定性伪随机
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
export function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7 + 74.7) * 43758.5453123;
  return s - Math.floor(s);
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 关键帧线性插值（折线）keys: [[t,v],...]
export function kf(t, keys, ease = (x) => x) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      return lerp(v0, v1, ease((t - t0) / (t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}
// 步进随机：每 step 秒变化一次（确定性）
export function stepNoise(t, step, seed = 0) {
  const k = Math.floor(t / step);
  return hash(k * 17.13 + seed * 91.7);
}
// 数字格式化
export const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');
export const fmtTime = (t) => `${pad2(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

import * as THREE from 'three';
import { createPost } from './core/post.js';
import { DURATION, TXT, BLANK_RANGE } from './content.js';
import { createShots } from './shots/index.js';
import { fmtTime } from './core/util.js';

const Q = new URLSearchParams(location.search);
const STILL = Q.has('t');
const stage = document.getElementById('stage');
const canvas = document.getElementById('gl');
const ui = document.getElementById('ui');
const overlay = document.getElementById('overlay');
const barTop = document.getElementById('bar-top');
const barBottom = document.getElementById('bar-bottom');
const watermark = document.getElementById('watermark');
const flashEl = document.getElementById('flash');
const hud = document.getElementById('hud');
const seek = document.getElementById('seek');
const timeEl = document.getElementById('time');
const btnPlay = document.getElementById('btn-play');
const btnSound = document.getElementById('btn-sound');

if (Q.has('slots')) document.body.classList.add('slots');

// ── 舞台等比缩放（1920x1080 设计坐标 → 视口）──────────────────────────────
function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit); fit();

// ── 渲染器/后处理 ───────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setPixelRatio(1);
renderer.setSize(1920, 1080, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = true;

const post = createPost(renderer, 1920, 1080);

const emptyScene = new THREE.Scene();
const emptyCam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);

const app = {
  THREE, renderer, post, ui, overlay, Q, STILL,
  emptyScene, emptyCam,
  time: 0,
  flashEl,
  models: {},        // 已加载的 GLB 场景模板（见 assets.js）
  setFlash(amt, color = '#ffffff') {
    flashEl.style.opacity = Math.max(0, Math.min(1, amt)).toFixed(3);
    flashEl.style.background = color;
  },
  /** 每个 DOM shot 的独立根节点 */
  root(id) {
    let r = document.getElementById('shot-' + id);
    if (!r) {
      r = document.createElement('div');
      r.id = 'shot-' + id;
      r.className = 'shot';
      ui.appendChild(r);
    }
    return r;
  },
};

// 水印占位（左上角）
watermark.innerHTML = `<span class="slot" data-slot="watermarkA" style="position:relative">${TXT.watermarkA}</span><span class="wm-b slot" data-slot="watermarkB" style="position:relative">${TXT.watermarkB}</span>`;

// ── 镜头表 ──────────────────────────────────────────────────────────────────
const shots = await createShots(app);
shots.sort((a, b) => a.start - b.start);
for (const s of shots) s.build?.(app);

window.__pv = { ready: false, duration: DURATION, shots: shots.map(s => ({ id: s.id, start: s.start, end: s.end })) };

// ── 逐帧渲染 ────────────────────────────────────────────────────────────────
const overlayState = { lastShot: null };
function render(t) {
  app.time = t;
  // overlay：黑边 / 水印 / 闪白
  // 黑边：仅电梯上行（77.0–82.4）与尾页（82.4–90.88）全屏，其余段落保留
  const hasBars = t >= 7.2 && t < 77.0;
  barTop.style.display = barBottom.style.display = hasBars ? 'block' : 'none';
  const wmOn = t >= 7.15 && t < 88.1;
  watermark.style.display = wmOn ? 'block' : 'none';
  app.setFlash(0);

  const active = shots.filter(s => t >= s.start && t < s.end);
  const glShot = [...active].reverse().find(s => s.gl);

  // DOM 显隐
  for (const s of shots) {
    if (!s.domRoot) continue;
    const on = t >= s.start && t < s.end;
    if (on !== s._on) { s.domRoot.classList.toggle('on', on); s._on = on; }
  }

  post.resetGrade();
  if (glShot) {
    glShot.update(t, app);
    post.renderPass.scene = glShot.scene;
    post.renderPass.camera = glShot.camera;
  } else {
    for (const s of active) if (!s.gl) s.update?.(t, app);
    post.renderPass.scene = emptyScene;
    post.renderPass.camera = emptyCam;
    post.set({ fade: 0 });
  }
  post.set({ time: t });
  post.composer.render();
  // 2D 画布类镜头（若有）在此之后绘制（它们自行管理）
  for (const s of active) if (s.afterRender) s.afterRender(t, app);
}

// ── 时钟 / 音频 ─────────────────────────────────────────────────────────────
const audio = new Audio(new URL('./assets/audio/pv.mp3', document.baseURI).href);
audio.preload = 'auto';
audio.muted = true;
let soundOn = false, audioOk = true;
let playing = !STILL;
let basePerf = performance.now(), baseT = STILL ? parseFloat(Q.get('t') || '0') : 0;
let curT = baseT;

function audioUsable() { return audioOk && !audio.paused && !audio.seeking && audio.readyState >= 2 && isFinite(audio.currentTime); }
function now() {
  if (!playing) return curT;
  if (audioUsable() && baseT >= 0) {
    // 音频时钟为主时钟；短时间偏差过大时（被暂停/加载）回退
    const at = audio.currentTime;
    if (Math.abs(at - (baseT + (performance.now() - basePerf) / 1000)) < 0.6) return at;
    return baseT + (performance.now() - basePerf) / 1000;
  }
  return baseT + (performance.now() - basePerf) / 1000;
}
function setTime(t) {
  curT = Math.max(0, Math.min(DURATION, t));
  baseT = curT; basePerf = performance.now();
  try { audio.currentTime = curT; } catch (e) { /* ignore */ }
  render(curT);
  updateHud();
}
function play() {
  if (curT >= DURATION - 0.02) curT = 0;
  playing = true; baseT = curT; basePerf = performance.now();
  btnPlay.textContent = '❚❚';
  if (!STILL) {
    try { audio.currentTime = curT; } catch (e) {}
    const p = audio.play();
    if (p && p.catch) p.catch(() => { audioOk = false; });
  }
}
function pause() {
  curT = now(); playing = false;
  btnPlay.textContent = '▶';
  try { audio.pause(); } catch (e) {}
  render(curT);
}
function updateHud() {
  seek.value = curT.toFixed(2);
  timeEl.textContent = `${fmtTime(curT)} / ${fmtTime(DURATION)}`;
}

let lastDraw = -1;
function loop() {
  if (playing) {
    let t = now();
    if (t >= DURATION) { t = DURATION; curT = DURATION; playing = false; btnPlay.textContent = '▶'; try { audio.pause(); } catch (e) {} }
    else curT = t;
    if (!STILL) { render(Math.max(0, t)); if (hud.classList.contains('on')) updateHud(); }
  }
  requestAnimationFrame(loop);
}

// ── 交互（H 键显隐底部控件条；点击画面开声、空格播放/暂停、←/→、M 静音）────
function setSound(on) {
  soundOn = on; audio.muted = !on;
  btnSound.textContent = on ? '🔊 声音开' : '🔇 静音';
  if (on) { audioOk = true; if (playing) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); } }
}
function setHud(on) {
  hud.classList.toggle('on', on);
  if (on) updateHud();
  if (STILL) document.body.style.cursor = on ? '' : 'none';
}
btnPlay.addEventListener('click', (e) => { e.stopPropagation(); playing ? pause() : play(); });
btnSound.addEventListener('click', (e) => { e.stopPropagation(); setSound(!soundOn); });
seek.addEventListener('input', () => { setTime(parseFloat(seek.value)); });
stage.addEventListener('click', () => { if (!soundOn) { setSound(true); } });
addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
  else if (e.code === 'ArrowRight') { setTime(now() + (e.shiftKey ? 1 : 0.04)); }
  else if (e.code === 'ArrowLeft') { setTime(now() - (e.shiftKey ? 1 : 0.04)); }
  else if (e.key === 'm' || e.key === 'M') setSound(!soundOn);
  else if (e.key === 'h' || e.key === 'H') setHud(!hud.classList.contains('on'));
});
if (STILL) document.body.style.cursor = 'none';

// ── 资源就绪 → 启动 ─────────────────────────────────────────────────────────
try { await app.assetsReady; } catch (e) { console.warn('asset load issue', e); }

window.__pv.renderAt = (t) => { curT = t; render(t); };
window.__pv.pause = pause; window.__pv.play = play; window.__pv.setTime = setTime;
window.__pv.app = app; window.__pv.shotsAll = shots;
window.__pv.audio = audio;

if (STILL) {
  render(curT);
  // 再渲染一次确保后处理/字体稳定
  render(curT);
  window.__pv.ready = true;
} else {
  play();
  requestAnimationFrame(loop);
}

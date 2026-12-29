// 1080p60 逐帧导出：无头 Edge/Chrome 逐帧 renderAt(t) + CDP 截图 → 管道送入 ffmpeg（H.264 + AAC）
// 用法：先 `npm run dev` 起本地页面，再
//   node tools/export_video.mjs [--fps 60] [--from 0] [--to 90.88]
//        [--out output/XIKM_ARG_2026_1080p60.mp4] [--audio public/assets/audio/pv.mp3|-]
//        [--crf 16] [--preset medium] [--from-frame N --to-frame M]
// 环境变量：PV_BASE（默认 http://127.0.0.1:5173/）、EDGE_PATH（浏览器可执行文件）、FFMPEG_PATH（默认 ffmpeg）
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import fs from 'node:fs';

const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const FPS = Number(arg('fps', 60));
const DURATION = 90.88;
const FROM = Number(arg('from', 0));
const TO = Number(arg('to', DURATION));
const OUT = path.resolve(arg('out', 'output/XIKM_ARG_2026_1080p60.mp4'));
const AUDIO_ARG = arg('audio', 'public/assets/audio/pv.mp3');
const AUDIO = AUDIO_ARG === '-' ? null : path.resolve(AUDIO_ARG);
const CRF = String(arg('crf', 16));
const PRESET = arg('preset', 'medium');
const TOTAL = Math.round((TO - FROM) * FPS);
const F0 = Number(arg('from-frame', 0));
const F1 = Number(arg('to-frame', TOTAL));

const EDGE = process.env.EDGE_PATH
  || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p))
  || 'msedge';
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const base = process.env.PV_BASE || 'http://127.0.0.1:5173/';
console.log('browser:', EDGE, '| ffmpeg:', FFMPEG, '| base:', base);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ── ffmpeg 管道 ────────────────────────────────────────────────────────────────
const vf = 'scale=in_color_matrix=bt709:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv';
const ffArgs = [
  '-y', '-hide_banner', '-loglevel', 'error', '-stats_period', '15',
  '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS), '-i', '-',
];
if (AUDIO) ffArgs.push('-ss', String(FROM), '-i', AUDIO);
ffArgs.push('-map', '0:v:0');
if (AUDIO) ffArgs.push('-map', '1:a:0');
ffArgs.push(
  '-vf', vf,
  '-c:v', 'libx264', '-preset', PRESET, '-crf', CRF, '-profile:v', 'high', '-level', '4.2',
  '-x264-params', 'keyint=120:min-keyint=60:scenecut=0:bframes=3:ref=4:colorprim=bt709:transfer=bt709:colormatrix=bt709',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
);
if (AUDIO) ffArgs.push('-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2');
ffArgs.push('-t', ((F1 - F0) / FPS).toFixed(4));
ffArgs.push('-movflags', '+faststart', OUT);
const ff = spawn(FFMPEG, ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
let ffExit = null;
ff.on('exit', (c) => { ffExit = c; });
ff.stdin.on('error', (e) => { log('ffmpeg stdin error', e.message); });

// ── 浏览器 ────────────────────────────────────────────────────────────────────
const browser = await chromium.launch({
  executablePath: EDGE, headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--hide-scrollbars',
    '--mute-audio', '--force-device-scale-factor=1', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('[console] ' + m.text()); });
log('launching page...');
await page.goto(`${base}?t=${FROM}&still=1`, { waitUntil: 'commit', timeout: 90000 });
await page.waitForFunction(() => window.__pv && window.__pv.ready === true, null, { timeout: 240000, polling: 500 });
log('page ready, frames', F0, '→', F1 - 1, 'of', TOTAL, 'fps', FPS);
const cdp = await page.context().newCDPSession(page);

async function grab(i) {
  const t = FROM + i / FPS;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await page.evaluate((tt) => {
        window.__pv.renderAt(tt);
        return new Promise((r) => requestAnimationFrame(() => r()));
      }, t);
      const r = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, captureBeyondViewport: false });
      return Buffer.from(r.data, 'base64');
    } catch (e) {
      log('frame', i, 'attempt', attempt + 1, 'failed:', e.message.split('\n')[0]);
      if (attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
}

const t0 = Date.now();
let done = 0;
for (let i = F0; i < F1; i++) {
  if (ffExit !== null) { log('ffmpeg exited early with', ffExit); break; }
  const buf = await grab(i);
  if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
  done++;
  if (done % 60 === 0 || i === F1 - 1) {
    const el = (Date.now() - t0) / 1000, rate = done / el, eta = (F1 - i - 1) / rate;
    log(`frame ${i + 1}/${F1} (${((i - F0 + 1) / TOTAL * 100).toFixed(1)}%) ${rate.toFixed(1)} fps, eta ${(eta / 60).toFixed(1)} min`);
  }
}
ff.stdin.end();
await once(ff, 'exit');
log('ffmpeg exit', ffExit, 'frames fed', done, 'elapsed', ((Date.now() - t0) / 60000).toFixed(1) + ' min');
if (errs.length) log('page errors:', errs.slice(0, 8).join(' | '));
await browser.close().catch(() => {});
process.exit(ffExit === 0 ? 0 : 1);

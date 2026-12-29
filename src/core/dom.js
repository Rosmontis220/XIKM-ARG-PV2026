// 轻量 DOM 构建 / 变换辅助（所有坐标均为 1920x1080 设计坐标）
export function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const k in props) {
    const v = props[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'attrs') for (const a in v) e.setAttribute(a, v[a]);
    else e.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null) continue;
    e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return e;
}

/** 在 1920x1080 画布坐标里放置一个绝对定位元素 */
export function abs(e, x = 0, y = 0, extra = {}) {
  e.style.position = 'absolute';
  e.style.left = '0';
  e.style.top = '0';
  Object.assign(e.style, extra);
  e.dataset.x = x; e.dataset.y = y;
  return e;
}

/** 设置 transform（x,y 为左上角锚点，scale/rotate 围绕 origin） */
export function place(e, x, y, o = 1, r = 0, sx = 1, sy = sx, origin = '0 0') {
  e.style.transformOrigin = origin;
  e.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  if (o !== undefined) e.style.opacity = o;
}

/** 创建绝对定位文本块（左上角定位），返回元素；opts: cls, font, size, weight, ls, color, lh, align, italic, slot */
export function T(text, x, y, opts = {}) {
  const e = document.createElement('div');
  e.className = 't ' + (opts.cls || '');
  e.textContent = text;
  const s = e.style;
  s.left = x + 'px';
  s.top = y + 'px';
  if (opts.size) s.fontSize = opts.size + 'px';
  if (opts.weight) s.fontWeight = opts.weight;
  if (opts.ls) s.letterSpacing = opts.ls;
  if (opts.lh) s.lineHeight = opts.lh;
  if (opts.color) s.color = opts.color;
  if (opts.italic) s.fontStyle = 'italic';
  if (opts.align) { s.textAlign = opts.align; s.whiteSpace = 'pre'; }
  if (opts.width) { s.width = opts.width + 'px'; s.whiteSpace = 'normal'; }
  if (opts.opacity !== undefined) s.opacity = opts.opacity;
  if (opts.slot) { e.classList.add('slot'); e.dataset.slot = opts.slot; }
  if (opts.z !== undefined) s.zIndex = opts.z;
  if (opts.shadow) s.textShadow = opts.shadow;
  if (opts.maxW) { s.maxWidth = opts.maxW + 'px'; s.whiteSpace = 'normal'; }
  return e;
}

/** 逐字母拆分的文本（span per char），便于做 stagger 动效 */
export function splitChars(text, cls = '') {
  const wrap = document.createElement('span');
  wrap.style.display = 'inline-block';
  wrap.style.whiteSpace = 'pre';
  for (let i = 0; i < text.length; i++) {
    const sp = document.createElement('span');
    sp.textContent = text[i];
    sp.style.display = 'inline-block';
    if (cls) sp.className = cls;
    wrap.appendChild(sp);
  }
  return wrap;
}
export const chars = (wrap) => Array.from(wrap.children);

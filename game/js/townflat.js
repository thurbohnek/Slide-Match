// townflat.js – turns the painted town scene into a few pictures. Everything that stands still is drawn once into one bitmap per
// depth level; only moving parts, signs and texts stay elements. Order is kept: a part goes to the first level that lies
// above everything it covers. The .walkers groups are never crossed. If anything fails, the scene stays as it was painted.
//   bakeStr(svg string, scale, night) – a figure drawing becomes one picture;  nightArt(svg string) – the same drawing by moonlight
//   flatten(sceneEl, {W, H, scale, alive, key}) -> Promise<bool>;  flatFor(key) -> the finished scene as text, or null
import { compile, paint } from './tilecanvas.js';
import { render } from './flatdraw.js';
import { sprBlob, sprFull, openSprites } from './sprites.js';
import { pictures, cutReady } from './tilepaint.js';
const NS = 'http://www.w3.org/2000/svg', MOVE = /(^|\s)(t3-(gar|flag|pen|jet|drop|puff|spin|unspin|float|bob|swing|taxi|boat|fish|hm|hh|fw|ring|glint)|cloud|note)(\s|$)/;
const PAD = { spin: 0, taxi: 26, boat: 32, fish: 22, swing: 34, puff: 40, cloud: 60, float: 14, drop: 40, fw: 60, note: 40 };
const imgs = new Map(); let urls = [];
let fT = 0; const idleForget = () => { clearTimeout(fT); fT = setTimeout(() => imgs.clear(), 4000); };      // the unpacked sheets are not kept
const load = src => { let p = imgs.get(src); if (!p) { const i = new Image(); i.src = src; p = i.decode().then(() => i); p.catch(() => imgs.delete(src)); if (!src.startsWith('blob:')) imgs.set(src, p); } return p; };
const cls = el => el.getAttribute('class') || '';
const num = (el, a) => parseFloat(el.getAttribute(a)) || 0;
const mat = el => { const l = el.transform?.baseVal; if (!l || !l.numberOfItems) return null; const m = l.consolidate().matrix; return new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]); };
function box(m, x, y, w, h) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { const X = m.a * px + m.c * py + m.e, Y = m.b * px + m.d * py + m.f; a = Math.min(a, X); b = Math.min(b, Y); c = Math.max(c, X); d = Math.max(d, Y); } return [a, b, c, d]; }
const join = (a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b);
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
function paintOf(v) {
  const id = /url\(["']?#([^"')]+)/.exec(v)?.[1]; if (!id) return v === 'none' ? null : v;
  const g = document.getElementById(id); if (!g) return null;
  const f = (n, d) => { const a = g.getAttribute(n); return a == null ? d : /%$/.test(a) ? parseFloat(a) / 100 : +a; }, s = [];
  for (const e of g.children) { const c = getComputedStyle(e), k = c.stopColor.match(/[\d.]+/g), a = e.getAttribute('offset') || '0'; if (!/^rgb/.test(c.stopColor)) return null; s.push([Math.min(1, parseFloat(a) / (/%/.test(a) ? 100 : 1) || 0), `rgba(${k[0]},${k[1]},${k[2]},${(k[3] ?? 1) * parseFloat(c.stopOpacity)})`]); }
  return g.localName === 'radialGradient' ? { a: f('cx', .5), b: f('cy', .5), r: f('r', .5), s } : { a: f('x1', 0), b: f('y1', 0), c: f('x2', 1), d: f('y2', 0), s };
}
const six = m => [m.a, m.b, m.c, m.d, m.e, m.f];
// one drawable -> {b: box in the scene, …plain data for flatdraw.js} or null when it cannot be drawn there
function leaf(el, m, op) {
  const t = el.localName;
  if (t === 'svg' || t === 'image') {
    const im = t === 'svg' ? el.firstElementChild : el; if (!im || im.localName !== 'image' || (t === 'svg' && el.childElementCount !== 1)) return null;
    const x = num(el, 'x'), y = num(el, 'y'), w = num(el, 'width'), h = num(el, 'height'), src = im.getAttribute('href'); if (!src || !(w > 0)) return null;
    const v = t === 'svg' ? (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number) : null; if (v && (v.length !== 4 || num(im, 'x') || num(im, 'y'))) return null;
    return { b: box(m, x, y, w, h), k: 'i', src: new URL(sprFull(src), document.baseURI).href, op, m: six(m), v, iw: num(im, 'width'), x, y, w, h };
  }
  if (!/^(path|ellipse|circle|rect)$/.test(t)) return null;
  const st = getComputedStyle(el), g = el.getBBox(), sw = st.stroke !== 'none' ? parseFloat(st.strokeWidth) || 0 : 0; if (st.filter !== 'none' || st.maskImage && st.maskImage !== 'none') return null;
  const o = op * (parseFloat(st.opacity) || 0), n1 = v => { const q = parseFloat(v); return isNaN(q) ? 1 : q; }; if (/url/.test(st.stroke)) return null;
  const q = { b: box(m, g.x - sw, g.y - sw, g.width + sw * 2, g.height + sw * 2), k: 's', op: o, m: six(m), g: [g.x, g.y, g.width, g.height], fill: paintOf(st.fill), fo: n1(st.fillOpacity), sw, so: n1(st.strokeOpacity), stroke: st.stroke, cap: st.strokeLinecap, jn: st.strokeLinejoin };
  if (t === 'path') q.d = el.getAttribute('d'); else if (t === 'rect') q.r = [num(el, 'x'), num(el, 'y'), num(el, 'width'), num(el, 'height')]; else q.e = [num(el, 'cx'), num(el, 'cy'), num(el, t === 'circle' ? 'r' : 'rx'), num(el, t === 'circle' ? 'r' : 'ry')];
  return q;
}
function extent(el, m) {      // how far a kept element can reach, whatever it does
  let b = null; const go = (e, k) => { const t = mat(e), n = t ? k.multiply(t) : k; if (e.localName === 'g') { for (const c of e.children) go(c, n); return; }
    if (e.localName === 'svg' || e.localName === 'image') b = join(b, box(n, num(e, 'x'), num(e, 'y'), num(e, 'width'), num(e, 'height'))); else if (e.getBBox) { const g = e.getBBox(); b = join(b, box(n, g.x, g.y, g.width, g.height)); } };
  go(el, m); if (!b) return [0, 0, 0, 0];
  const c = cls(el); let p = 8; for (const k in PAD) if (c.includes(k)) p = Math.max(p, PAD[k]);
  if (/t3-(spin|swing)/.test(c)) { const r = Math.max(m.e - b[0], b[2] - m.e, m.f - b[1], b[3] - m.f); return [m.e - r, m.f - r, m.e + r, m.f + r]; }
  return [b[0] - p, b[1] - p, b[2] + p, b[3] + p];
}
// the worker that draws and encodes; without one the page does it itself
let quiet = 0, W1 = null, dead = false, nr = 0; const waits = new Map();
function worker() {
  if (dead || W1) return W1; if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function' || typeof createImageBitmap !== 'function') { dead = true; return null; }
  try { W1 = new Worker(new URL('./flatdraw.js', import.meta.url), { type: 'module' });
    W1.onmessage = e => { clearTimeout(quiet); quiet = setTimeout(() => { if (!waits.size && W1) { W1.terminate(); W1 = null; } }, 10000); const w = waits.get(e.data.id); if (!w) return; waits.delete(e.data.id); e.data.blob ? w[0](e.data.blob) : w[1](new Error(e.data.err)); };
    W1.onerror = () => { dead = true; W1 = null; for (const w of waits.values()) w[1](new Error('worker')); waits.clear(); }; } catch (e) { dead = true; W1 = null; }
  return W1;
}
// a smaller copy of a whole sheet, made in the worker; null without one
export const halfSheet = (src, w, h, K) => (worker() ? new Promise((a, b) => { const id = ++nr; waits.set(id, [a, b]); W1.postMessage({ id, job: { w: Math.round(w / K), h: Math.round(h / K), sx: 1 / K, sy: 1 / K, x: 0, y: 0, items: [{ k: 'i', src, x: 0, y: 0, w, h, m: [1, 0, 0, 1, 0, 0], op: 1 }] } }); setTimeout(() => { waits.delete(id); b(new Error('no answer')); }, 8000); }) : Promise.resolve(null));
export async function toBlob(job) {
  const w = worker(); if (w) { try { return await new Promise((a, b) => { const id = ++nr; waits.set(id, [a, b]); const blobs = []; for (const i of job.items) if (i.src?.startsWith('blob:') && !blobs.some(q => q[0] === i.src)) { const d = sprBlob(i.src); if (d) blobs.push([i.src, d]); } w.postMessage({ id, job, blobs }); setTimeout(() => { waits.delete(id); b(new Error('no answer')); }, 30000); }); } catch (e) { /* drawn on the page below */ } }
  try { return await render(job, load); } finally { idleForget(); }
}
// -> {done: Promise<image element>}
function picture(items, scale, W, H) {
  let b = null; for (const i of items) b = join(b, i.b);
  if (W) b = [Math.max(-8, b[0]), Math.max(-8, b[1]), Math.min(W + 8, b[2]), Math.min(H + 8, b[3])];
  const x = Math.floor(b[0]) - 1, y = Math.floor(b[1]) - 1, w = Math.ceil(b[2]) + 1 - x, h = Math.ceil(b[3]) + 1 - y; if (!(w > 2 && h > 2)) return null;
  const k = Math.min(scale, 4096 / w, 4096 / h), cw = Math.ceil(w * k), ch = Math.ceil(h * k);
  const done = toBlob({ w: cw, h: ch, sx: cw / w, sy: ch / h, x, y, items, fast: hurry }).then(async blob => {
    const url = URL.createObjectURL(blob), e = document.createElementNS(NS, 'image');
    for (const [n, v] of Object.entries({ href: url, x, y, width: w, height: h, preserveAspectRatio: 'none' })) e.setAttribute(n, v);
    e.url = url; await load(url); return e; });
  done.catch(() => {}); return { done };
}
function dropFlat() { const old = urls; urls = []; setTimeout(() => { for (const u of old) URL.revokeObjectURL(u); }, 3000); }
// the last finished scene is remembered (as text; its pictures stay alive until the next one is made), so the same town opens at once
let last = null;
export const flatFor = key => (last && last.key === key ? last.html : null);
// fast: somebody is waiting (png is made quicker); otherwise webp, a third of the bytes to keep
let hurry = false;
export async function flatten(root, { W, H, scale, alive, key, fast }) {
  hurry = !!fast;
  const made = [];
  try {
    const secs = [[]]; let cur = secs[0];
    const go = (el, m, op) => {
      if (el.localName === 'defs' || el.localName === 'style') return;
      const c = cls(el); if (/\bwalkers\b/.test(c)) { cur.end = el; secs.push(cur = []); return; }
      const t = mat(el), n = t ? m.multiply(t) : m;
      if (MOVE.test(c) || el.localName === 'svg' && !leaf(el, n, 1)) { cur.push({ keep: el, m, b: extent(el, m), mv: MOVE.test(c) }); return; }
      if (/ghost-sign|t3-sky/.test(c) || el.localName === 'text') { cur.push({ keep: el, m, b: /t3-sky/.test(c) ? [0, 0, 0, 0] : extent(el, m), first: /t3-sky/.test(c) }); return; }
      if (el.localName === 'g') { let o = op; const a = el.getAttribute('opacity'); if (a != null) o *= +a; else if (/ghost-sil/.test(c)) o *= +getComputedStyle(el).opacity; for (const k of el.children) go(k, n, o); return; }
      const l = leaf(el, n, op); cur.push(l || { keep: el, m, b: extent(el, m) });
    };
    for (const k of root.children) go(k, new DOMMatrix(), 1);
    // depth levels
    for (const s of secs) { const seen = [];
      for (const i of s) { let L = 0; for (const o of seen) if (o.lv >= L && hit(o.b, i.b)) L = i.keep ? o.lv : o.keep ? o.lv + 1 : o.lv; i.lv = L; seen.push(i); } }
    const plan = [];
    for (const s of secs) { const n = Math.max(-1, ...s.map(i => i.lv)); for (let L = 0; L <= n; L++) { const st = s.filter(i => i.lv === L && !i.keep), kp = s.filter(i => i.lv === L && i.keep);
      // far apart pieces get pictures of their own
      const q = st.map((i, k) => [i, k]).sort((a, b) => a[0].b[0] - b[0].b[0]), gr = []; let g = null, end = -1e9;
      for (const [i, k] of q) { if (!g || i.b[0] > end + 90) gr.push(g = []); g.push([k, i]); end = Math.max(end, i.b[2]); if (g.length === 1) end = i.b[2]; }
      const pics = []; for (const a of gr) { const e = picture(a.sort((x, y) => x[0] - y[0]).map(x => x[1]), scale, W, H); if (e) pics.push(e); }
      plan.push({ first: kp.filter(i => i.first), pics, kp: kp.filter(i => !i.first) }); }
      plan.push({ end: s.end }); }
    // moving parts made of several still pictures become one picture
    const inner = [];
    for (const p of plan) for (const i of p.kp || []) if (i.mv && !/t3-(spin|ring)/.test(cls(i.keep)) && ![...i.keep.querySelectorAll('[class]')].some(e => MOVE.test(cls(e)))) {
      const L = []; let ok = true; const g2 = (el, m, op) => { const t = mat(el), n = t ? m.multiply(t) : m, a = el.getAttribute('opacity'); if (el.localName === 'g') { for (const k of el.children) g2(k, n, op * (a == null ? 1 : +a)); return; } const l = leaf(el, n, op); if (l) L.push(l); else ok = false; };
      for (const k of i.keep.children) g2(k, new DOMMatrix(), 1);
      if (ok && L.length > 1) { const e = picture(L, scale); if (e) inner.push([i.keep, e]); } }
    for (const p of plan) if (p.pics) { p.pics = await Promise.all(p.pics.map(e => e.done)); made.push(...p.pics); }
    for (const q of inner) made.push(q[1] = await q[1].done);
    if (!alive()) throw 0;
    // put the pictures under the old scene first; when they are there, swap
    const hold = document.createElementNS(NS, 'g'); hold.append(...made); root.insertBefore(hold, root.firstChild);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); if (!alive()) { hold.remove(); throw 0; }
    const out = document.createDocumentFragment();
    for (const d of [...root.children]) if (d.localName === 'defs' || d.localName === 'style') out.append(d);
    const wrap = i => { const g = document.createElementNS(NS, 'g'), m = i.m; g.setAttribute('transform', `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => Math.round(v * 1e4) / 1e4)})`); if (i.mv) { g.setAttribute('class', 'cull'); g.dataset.x0 = i.b[0]; g.dataset.x1 = i.b[2]; } g.append(i.keep); return g; };
    for (const [el, e] of inner) el.replaceChildren(e);
    for (const p of plan) { if (p.first) { for (const i of p.first) out.append(i.keep); out.append(...p.pics, ...p.kp.map(wrap)); } if (p.end) out.append(p.end); }
    root.replaceChildren(out); dropFlat(); urls = made.map(e => e.url);
    if (key) { const c = root.cloneNode(true); for (const w of c.querySelectorAll('.walkers')) w.replaceChildren(); for (const o of c.querySelectorAll('.off')) o.classList.remove('off'); last = { key, html: c.innerHTML }; } else last = null;
    return true;
  } catch (e) { for (const x of made) URL.revokeObjectURL(x.url); if (e) { console.warn('town: not flattened', e); for (const i of root.querySelectorAll('svg.spr>image')) { const u = i.getAttribute('href'), f = sprFull(u); if (f !== u) i.setAttribute('href', f); } } return false; }
}

// A figure drawing (string) -> <image> element without ever putting its ~60 parts into the page; null: not possible, use the string
export async function bakeStr(str, scale, night, shut) {
  try {
    if (/<text|class="(w-|cf-)/.test(str)) return null;
    const l0 = compile(str); if (!l0 || !l0.box) return null; await openSprites(pictures(l0).filter(o => !cutReady(o)).map(o => o.q)); const l = compile(str); if (!l || !l.box) return null;      // (a pack may have arrived meanwhile)
    const [x0, y0, x1, y1] = l.box, x = Math.floor(x0) - 1, y = Math.floor(y0) - 1, w = Math.ceil(x1) + 1 - x, h = Math.ceil(y1) + 1 - y; if (!(w > 2 && h > 2 && w < 400 && h < 400)) return null;
    const cw = Math.ceil(w * scale), ch = Math.ceil(h * scale), O = typeof OffscreenCanvas === 'function', cv = O ? new OffscreenCanvas(cw, ch) : Object.assign(document.createElement('canvas'), { width: cw, height: ch }), c = cv.getContext('2d');
    paint(c, l, scale, x, y, !!shut);
    if (night) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(22,20,66,.3)'; c.fillRect(0, 0, cw, ch); }
    const b = O ? await cv.convertToBlob({ type: 'image/webp', quality: .94 }) : await new Promise(r => cv.toBlob(r, 'image/webp', .94)); if (!b) return null;
    const e = document.createElementNS(NS, 'image'), url = URL.createObjectURL(b);
    for (const [n, v] of Object.entries({ href: url, x, y, width: cw / scale, height: ch / scale, preserveAspectRatio: 'none' })) e.setAttribute(n, v);
    e.url = url; await load(url); return e;
  } catch (e) { return null; }
}
// Moonlight without a filter: darkened copies of the figure sheets (made once each) and darkened colours in the string
const dark = new Map(); let nightV = 0; const DIM = [.70, .72, .84];
export const nightVersion = () => nightV;
function dimSheet(src) {
  dark.set(src, null);
  load(src).then(async i => { const O = typeof OffscreenCanvas === 'function', w = i.naturalWidth, h = i.naturalHeight, cv = O ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }), c = cv.getContext('2d');
    c.drawImage(i, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${DIM.map(v => v * 255 | 0)})`; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; c.drawImage(i, 0, 0);
    const b = O ? await cv.convertToBlob({ type: 'image/webp', quality: .94 }) : await new Promise(r => cv.toBlob(r, 'image/webp', .94)); if (b) { const u = URL.createObjectURL(b); await load(u); dark.set(src, u); nightV++; } idleForget(); }).catch(() => {});
}
const hx = v => Math.round(v).toString(16).padStart(2, '0');
export function nightArt(str) {
  return str.replace(/href="([^"]+\.webp[^"]*)"/g, (a, u) => { if (!dark.has(u)) dimSheet(u); const d = dark.get(u); return d ? `href="${d}"` : a; })
    .replace(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/g, (a, r, g, b) => `rgb(${r * DIM[0] | 0},${g * DIM[1] | 0},${b * DIM[2] | 0})`)
    .replace(/"#([0-9a-f]{6}|[0-9a-f]{3})"/gi, (a, h) => { if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; return `"#${hx(parseInt(h.slice(0, 2), 16) * DIM[0])}${hx(parseInt(h.slice(2, 4), 16) * DIM[1])}${hx(parseInt(h.slice(4), 16) * DIM[2])}"`; });
}

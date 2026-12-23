// stage.js – the board itself as rendered material (packs stageo and rim-<name>; made by art/stage/*.py).
// Everything that stands still is painted once on two canvases: the floor (plates, door lanes, chalk, snow, garden blocks)
// and the rim around it. No filters, no work while a line is dragged. Without the packs board.js draws its old SVG version.
import { hasSpr, sprRaw, loadPack } from './sprites.js';
import { Q } from './quality.js';

export const isDark = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches); };
export const stageOn = () => hasSpr('stage.l0');
export const objOn = () => hasSpr('stageo.pond0') && hasSpr('stageo.snow10');
// every rim has a pack of its own (rim-<name>), so only the one a level needs is fetched and unpacked. RIMPACK: the first part of its sprites' names
const RIMPACK = {};
for (const [p, l] of Object.entries({ stagef: 'bunting diamonds scallops stitches knit crate bricks lights', stageg: 'chalk cobbles frost waves leaves ridge daisies' })) for (const n of l.split(' ')) RIMPACK[n] = p;
export const RIMS = Object.keys(RIMPACK).map(n => 'rim-' + n);
export const rimPack = name => RIMPACK[name] && 'rim-' + name;
export function rimOn(name) { const p = RIMPACK[name]; if (!p) return false; if (hasSpr(`${p}.${name}.t`)) return true; loadPack('rim-' + name); return false; }
export function loadStage() { return loadPack('stageo'); }
// fetched by the home screen (ui.js, loadLevelPacks), so the first board does not change its look while you watch
export function onTheme(fn) {
  const mq = matchMedia('(prefers-color-scheme:dark)'), mo = new MutationObserver(fn);
  mq.addEventListener?.('change', fn); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => { mq.removeEventListener?.('change', fn); mo.disconnect(); };
}
// pieces cut out of the big sheets, the last ones used (a repaint after each round must not unpack a whole sheet again)
const pieces = new Map(); let piecePx = 0;
function cutOf(q) {
  let c = pieces.get(q.k); if (c) { pieces.delete(q.k); pieces.set(q.k, c); return c; }
  const r = q.r; c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d', { willReadFrequently: true }).drawImage(q.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  pieces.set(q.k, c); piecePx += r[2] * r[3];
  for (const [k, o] of pieces) { if (piecePx < 1e6 || pieces.size < 8) break; pieces.delete(k); piecePx -= o.width * o.height; }
  return c;
}
// a sprite in its own units: origin (ox,oy) in canvas pixels, kx/ky pixels per unit
function put(g, name, ox, oy, kx, ky = kx) {
  const q = sprRaw(name) || sprRaw(name.replace(/\d$/, '0')); if (!q) return; const r = q.r;   // a missing variant: the first one
  g.drawImage(cutOf(q), 0, 0, r[2], r[3], ox + r[4] * kx, oy + r[5] * ky, r[6] * kx, r[7] * ky);
}
// the part x0..x1, y0..y1 (sprite units) of a sprite -> the rectangle dx,dy,dw,dh (pixels)
function part(g, name, x0, y0, x1, y1, dx, dy, dw, dh) {
  const q = sprRaw(name); if (!q) return; const r = q.r, kx = dw / (x1 - x0), ky = dh / (y1 - y0), ux = r[2] / r[6], uy = r[3] / r[7];
  const a = Math.max(x0, r[4]), b = Math.min(x1, r[4] + r[6]), c = Math.max(y0, r[5]), d = Math.min(y1, r[5] + r[7]);
  if (b <= a || d <= c) return;
  g.drawImage(cutOf(q), (a - r[4]) * ux, (c - r[5]) * uy, (b - a) * ux, (d - c) * uy, dx + (a - x0) * kx, dy + (c - y0) * ky, (b - a) * kx, (d - c) * ky);
}
const urls = {};
// one sprite as a CSS image (data: URL, made once), for backgrounds that repeat
export function cropUrl(name) {
  if (urls[name]) return urls[name];
  const q = sprRaw(name); if (!q) return '';
  try { const c = document.createElement('canvas'), r = q.r; c.width = r[2]; c.height = r[3]; c.getContext('2d', { willReadFrequently: true }).drawImage(q.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); return urls[name] = `url(${c.toDataURL()})`; } catch (e) { return ''; }
}
const NIGHT = 'rgba(26,12,52,.34)', NIGHT_CELL = 'rgba(30,14,58,.26)';
const RIM = { a: 14, b: 386, in: 30, c: 60 };                 // the rendered ring: outer edge a..b, opening from in, corner pieces c
const size = (cv, w, h) => { w = Math.round(w); h = Math.round(h); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const g = cv.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; return g; };
export const dpr = () => Math.min(Q.scale, Math.min(3, Math.max(1, window.devicePixelRatio || 1)));
// show a freshly painted canvas in `host`: its picture is handed over to still canvases (bitmaprenderer), so the old one is freed at once
// and the compositor has nothing to do while they rest. parts: the pieces that are shown, [x, y, w, h] in CSS px of a square `side` wide
// (default: all of it. The rim was four strips for a while: they left thin lines and open inner corners, because the board seldom stands on whole
// screen pixels). The painted canvas is emptied.
const BR = (() => { try { return typeof OffscreenCanvas !== 'undefined' && !!document.createElement('canvas').getContext('bitmaprenderer') && !!new OffscreenCanvas(2, 2).getContext('2d'); } catch (e) { return false; } })();
export function show(host, cv, side = 1, parts = [[0, 0, 1, 1]]) {
  if (!BR) return showImg(host, cv);
  let L = host.__pics; if (!L || L.length !== parts.length || L[0].parentNode !== host) { host.textContent = ''; L = host.__pics = parts.map(() => host.appendChild(document.createElement('canvas'))); }
  const W = cv.width, k = W / side, pc = v => (v / W * 100).toFixed(4) + '%';
  parts.forEach(([x, y, w, h], i) => {
    const X = Math.round(x * k), Y = Math.round(y * k), w1 = Math.min(W, Math.round((x + w) * k)) - X, h1 = Math.min(W, Math.round((y + h) * k)) - Y;
    const o = new OffscreenCanvas(w1, h1); o.getContext('2d', { willReadFrequently: true }).drawImage(cv, X, Y, w1, h1, 0, 0, w1, h1);
    (L[i].__br ||= L[i].getContext('bitmaprenderer')).transferFromImageBitmap(o.transferToImageBitmap()); L[i].style.cssText = `inset:auto;left:${pc(X)};top:${pc(Y)};width:${pc(w1)};height:${pc(h1)}`;
  });
  cv.width = cv.height = 1;
}
// the floor: a still canvas like the rim. A tile that gets chalk or loses snow is a small patch (box) painted over a copy of what is shown
export function showFloor(host, cv, box) {
  if (box) {
    const c = host.__pics?.[0]; if (!BR || !c || c.parentNode !== host) return false;
    const o = new OffscreenCanvas(c.width, c.height), g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); g.clearRect(box[0], box[1], cv.width, cv.height); g.drawImage(cv, box[0], box[1]); cv.width = cv.height = 1;
    c.__br.transferFromImageBitmap(o.transferToImageBitmap()); return true;
  }
  show(host, cv); return true;
}
// older browsers: the canvas now, and a plain image a moment later
const calm = new WeakMap();
function showImg(host, cv, wait = 350) {
  const st = calm.get(host) || { n: 0, t: 0, url: '', img: null }; calm.set(host, st);
  const n = ++st.n; clearTimeout(st.t);
  if (cv.parentNode !== host) host.appendChild(cv);
  st.t = setTimeout(() => { try { cv.toBlob(b => {
    if (!b || n !== st.n || !cv.isConnected) return;
    const url = URL.createObjectURL(b), img = new Image(); img.alt = ''; img.decoding = 'sync'; img.draggable = false; img.src = url;
    img.decode().then(() => {
      if (n !== st.n || !cv.isConnected) { URL.revokeObjectURL(url); return; }
      host.insertBefore(img, cv); if (st.img) st.img.remove(); if (st.url) URL.revokeObjectURL(st.url); st.img = img; st.url = url;
      requestAnimationFrame(() => requestAnimationFrame(() => { if (n === st.n) { cv.remove(); cv.width = cv.height = 1; } }));      // its memory goes back; size() sets it up again
    }).catch(() => URL.revokeObjectURL(url));
  }, 'image/webp', .95); } catch (e) { /* the canvas stays */ } }, wait);
}
export function clear(host) { const st = calm.get(host); if (st) { st.n++; clearTimeout(st.t); if (st.url) URL.revokeObjectURL(st.url); calm.delete(host); } }
// the rim's width in CSS px round a well of the given width, with `room` px of free space on each side
export const rimWidth = (well, room) => Math.max(8, Math.min(room, well * .035));
function ring(g, name, x, y, W, k, p = 1) {
  // nine pieces: corners keep their shape, the sides stretch a little; x,y,W = the outer edge in px, k px per unit
  // (p = device pixels per unit of g: the cuts land on whole pixels, so no seams show)
  const c = RIM.c, m = RIM.a * k, C = c * k, n = `${RIMPACK[name]}.${name}.`, e = 400 - c, q = v => Math.round(v * p) / p;
  const X = [q(x - m), q(x - m + C), q(x + W + m - C), q(x + W + m)], Y = [q(y - m), q(y - m + C), q(y + W + m - C), q(y + W + m)], U = [0, c, e, 400];
  const f = (t, i, j) => part(g, n + t, U[i], U[j], U[i + 1], U[j + 1], X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j]);
  for (let i = 0; i < 3; i++) { f('t', i, 0); f('b', i, 2); }
  f('l', 0, 1); f('r', 2, 1);
}
const doorsOf = (o, f) => { const { N, doors } = o; for (const r of doors?.rows || []) { f('l', 0, r); f('r', N - 1, r); } for (const c of doors?.cols || []) { f('t', c, 0); f('b', c, N - 1); } };
// rim: cv covers the well plus `rim + out` px on each side. o: {well, rim, out, name, dark, winter, N, doors}
export function drawRim(cv, o) {
  const p = dpr(), M = o.rim + o.out, L = o.well + 2 * M, g = size(cv, L * p, L * p); g.scale(p, p);
  const k = o.rim / (RIM.in - RIM.a), W = o.well + 2 * o.rim;
  ring(g, o.name, o.out, o.out, W, k, p);
  // the soft shadow outside the rim fades to nothing at the edge of the canvas
  g.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, x1, y1, a, b, w, h] of [[0, 0, o.out, 0, 0, 0, o.out, L], [L, 0, L - o.out, 0, L - o.out, 0, o.out, L], [0, 0, 0, o.out, 0, 0, L, o.out], [0, L, 0, L - o.out, 0, L - o.out, L, o.out]]) {
    const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.75, 'rgba(0,0,0,.15)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(a, b, w, h);
  }
  g.globalCompositeOperation = 'source-over';
  const cs = o.well / o.N; doorsOf(o, (s, c, r) => put(g, 'stageo.door' + s, M + c * cs, M + r * cs, cs / 100));
  if (o.winter && o.name !== 'frost') put(g, 'stageo.cap', o.out - RIM.a * k * .5, o.out - RIM.a * k, (W + RIM.a * k) / 400, k);
  if (o.dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = NIGHT; g.fillRect(0, 0, L, L); }
}
// floor. o: {well, rim, name, dark, winter, N, doors, isVoid(r,c), paint: Map k->1, snow: Map k->layers}
const hash = (r, c) => ((r * 73 + c * 37 + 11) * 2654435761) >>> 0;
export const paintName = (r, c) => { const h = hash(r, c) >>> 7, i = h % 6, j = (h >>> 5) % 2; return `stageo.p${i}${(i + j * 2 + (j >> 1)) % 4}`; };
export const snowName = (r, c, n) => `stageo.snow${n}${(hash(r, c) >>> 9) % 3}`;
export function holeName(r, c, winter) { const h = hash(r, c), pond = (r + c + (h >>> 9)) % 3 !== 0; return `stageo.${winter ? 'w' : ''}${pond ? 'pond' : 'bed'}${(h >>> 3) % 2}`; }
// o.box: [x, y, w, h] in device pixels: only that part is painted (cv is then that small)
export function drawFloor(cv, o) {
  const p = dpr(), { N } = o, b = o.box, g = size(cv, b ? b[2] : o.well * p, b ? b[3] : o.well * p), cs = o.well * p / N, k = cs / 100, T = o.dark ? 'd' : 'l';
  if (b) g.translate(-b[0], -b[1]);
  const row = new Set(o.doors?.rows || []), col = new Set(o.doors?.cols || []);
  const at = i => Math.round(i * cs);
  const cell = (n, r, c) => { const x = at(c), y = at(r), w = at(c + 1) - x, h = at(r + 1) - y; part(g, n, 1.25, 1.25, 98.75, 98.75, x, y, w, h); };      // the outermost two pixels of a plate are greyish (picture compression)
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cell('stage.' + T + (row.has(r) ? 'h' : col.has(c) ? 'v' : (r + c) % 2), r, c);
  for (const key of o.paint.keys()) put(g, paintName(Math.floor(key / N), key % N), key % N * cs, Math.floor(key / N) * cs, k);
  if (o.dark && o.paint.size) { g.fillStyle = 'rgba(40,16,72,.16)'; for (const key of o.paint.keys()) g.fillRect(key % N * cs, Math.floor(key / N) * cs, cs, cs); }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (o.isVoid(r, c)) put(g, holeName(r, c, o.winter), c * cs, r * cs, k);
  if (o.dark) { g.fillStyle = NIGHT_CELL; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (o.isVoid(r, c)) g.fillRect(c * cs, r * cs, cs, cs); }
  for (const [key, v] of [...o.snow].sort((a, b) => a[0] - b[0])) if (v > 0) put(g, snowName(Math.floor(key / N), key % N, v), key % N * cs, Math.floor(key / N) * cs, k);
  if (o.dark && o.snow.size) { g.fillStyle = 'rgba(44,34,92,.2)'; for (const [key, v] of o.snow) if (v > 0) g.fillRect(key % N * cs, Math.floor(key / N) * cs, cs, cs); }
  // three soft lights that lie over the floor (they used to drift, a pixel a second, as three big layers of their own)
  g.save(); g.globalAlpha = .11; const B = o.well * p;
  for (const [c, x, y] of [['#f4a72c', .025, -.1], ['#a46cf0', .225, .475], ['#3fa7f5', .3, 0]]) { const X = (x * .75 + .375) * B, Y = (y * .75 + .375) * B, r = .3975 * B, q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, c); q.addColorStop(.96, c + '00'); g.fillStyle = q; g.fillRect(X - r, Y - r, 2 * r, 2 * r); }
  g.restore();
  g.font = `800 ${(cs * .19).toFixed(1)}px ${o.font || 'system-ui,sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [key, v] of o.snow) if (v > 0) { put(g, 'stageo.badge' + v, (key % N + .84 - .28) * cs, (Math.floor(key / N) + .84 - .28) * cs, k * .56); if (v > 1) { g.fillStyle = '#fff'; g.fillText(v, (key % N + .84) * cs, (Math.floor(key / N) + .85) * cs); } }
  // the rim's shadow, and the doors where they reach over the floor
  if (o.name) { const e = o.rim / (RIM.in - RIM.a) * p; ring(g, o.name, -o.rim * p, -o.rim * p, (o.well + 2 * o.rim) * p, e); }
  doorsOf(o, (s, c, r) => put(g, 'stageo.door' + s, c * cs, r * cs, k));
}

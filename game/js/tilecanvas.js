// tilecanvas.js – shows figure drawings (SVG strings from figures.js) as pictures, for the board (pass 9, speed).
// figures.js stays the one source of every drawing; tilepaint.js turns a string into a display list and paints it. Finished drawings are kept
// as small bitmaps, because most come back (walk cycle, blinks). The first picture of a figure is painted at once; later ones are painted in a
// worker (tileworker.js) and arrive a moment later, usually before the next frame. Without a worker everything is painted at once.
// compile(str) -> list, or null when the string holds something unknown;  paint(ctx, list, k, ox, oy, shut) draws it: k = device px per
// SVG unit, (ox, oy) = SVG point at the canvas corner, shut = eyes closed.  makeLayer/show: one layer of a board figure.
import { sprRaw, sprByUrl, sprExpand, packVersion, openPacks, openSprites, isOpen } from './sprites.js';
import { PACKS } from './sprites.data.js';
import { setup, pictures, cutReady, makeStore, padBitmap, scratch, area, releasePaint, paintMemory, onRestored as onPad, paint } from './tilepaint.js';
export { paint };
setup({ byName: sprRaw, byUrl: sprByUrl, source: q => (isOpen(q) ? q.img : q.sh.keep || q.img) });
// The layers show ready pictures (bitmaprenderer) when the browser can: an ordinary 2D canvas costs the compositor work in every
// frame even when it stands still (measured: 98 canvases = 1.2 ms per frame, against 0.05 this way). Older browsers get 2D canvases.
const BR = (() => { try { return typeof OffscreenCanvas !== 'undefined' && !!document.createElement('canvas').getContext('bitmaprenderer') && !!new OffscreenCanvas(2, 2).getContext('2d') && typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'; } catch (e) { return false; } })();
const store = makeStore({ bitMax: 8e6, toBitmap: BR ? padBitmap : (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; } }); let ver = -1;
function fresh() { if (ver !== packVersion()) { ver = packVersion(); store.clear(); } }
export function compile(str) { fresh(); return store.compile(str); }
export const stats = store.stats;
let onLost = null; export const onRestored = fn => { onLost = fn; }; onPad(() => onLost && onLost());

// ── the worker ── one bundle under way at a time; what is asked for meanwhile waits, and only the newest drawing of each layer is sent
let wk = null, wkOk = false, flying = null, wmem = null, sending = false, lastId = 0; const waiting = new Map(), wstat = { sent: 0, late: 0, refused: 0 };
// a worker that says nothing for 8 s (stopped by the system, stuck) is given up: the page paints everything itself from then on
let dog = 0, halt = null, fails = 0; const watch = () => { if (!flying || !halt) return; if (document.hidden) { dog = setTimeout(watch, 4000); return; } console.warn('painter: no answer'); halt(); };
function startWorker() {
  clearTimeout(restT);
  if (wk || fails > 1 || !BR || typeof Worker === 'undefined') return;
  const stop = halt = () => { clearTimeout(dog); fails++; const w = wk; wk = null; wkOk = false; try { w.terminate(); } catch (e) {} const left = [...(flying ? flying.values() : []), ...waiting.values()]; flying = null; waiting.clear(); wk = 0; for (const L of left) if (L.str != null) paintNow(L); };
  try {
    wk = new Worker(new URL('./tileworker.js', import.meta.url), { type: 'module' });
    wk.onerror = stop; wk.onmessageerror = stop;
    wk.onmessage = m => {
      const d = m.data; if (d.ready) { wkOk = true; return; } if (d.lost) { onLost && onLost(); return; } if (d.alive) { clearTimeout(dog); dog = setTimeout(watch, 8000); return; }
      clearTimeout(dog); const F = flying; flying = null; wmem = d.mem;
      for (const [id, no, bmp, B, x, y, w, h] of d.b) {
        const L = F && F.get(id);
        if (!L || L.done > L.sent) { if (bmp) bmp.close(); wstat.late++; continue; }          // something newer is already shown
        if (no) { wstat.refused++; waiting.delete(id); paintNow(L); continue; }
        dropSvg(L); if (!bmp) { blank(L); continue; }
        L.base = B; place(L, x, y, w, h); L.full = true; L.ctx.transferFromImageBitmap(bmp);
      }
      if (waiting.size) send();
    };
  } catch (e) { wk = 0; fails++; }
}
function send() {
  sending = false; if (flying || !waiting.size || !wk) return;
  const b = []; flying = new Map();
  for (const [id, L] of waiting) { L.sent = L.seq; flying.set(id, L); b.push([id, L.str, L.base, L.k, L.dpr, L.shut, L.tidy, !L.full]); } waiting.clear(); wstat.sent += b.length;
  wk.postMessage({ b }); clearTimeout(dog); dog = setTimeout(watch, 8000);
}
// a board is about to open: unpack what its figures need, here and in the worker, so that nothing has to be unpacked in the middle of a frame
export function warm(packs) { try { startWorker(); if (wk) wk.postMessage({ warm: packs.filter(p => /^(rig|h[a-z]+|wear)$/.test(p)).map(p => PACKS[p]?.file).filter(Boolean) }); openPacks(packs, 5000); } catch (e) { console.warn(e); } }
// between boards: everything that can be made again
export function release() { store.clear(); releasePaint(); waiting.clear(); if (wkOk) wk.postMessage({ free: 1 }); }
// no board any more: give everything back; if none opens for a while, the worker goes too (the next board starts a new one)
let restT = 0;
export function rest() { release(); clearTimeout(restT); restT = setTimeout(() => { if (!wkOk || flying || waiting.size) return; const w = wk; wk = null; wkOk = false; clearTimeout(dog); w.terminate(); }, 8000); }
export const memory = () => ({ ...store.memory(), ...paintMemory(), worker: wkOk ? { ...wmem, ...wstat } : null });

// ── one layer of a figure: <canvas> placed on whole device pixels in the tile, just big enough for what it has shown ──
// base = [x0, y0, x1, y1] in SVG units (the tile is 0..100); it grows when a drawing needs more room
export function makeLayer(cv, base) { startWorker(); return { id: ++lastId, cv, base, k: 0, dpr: 1, x: 0, y: 0, w: 0, h: 0, ctx: null, svg: null, str: null, shut: false, full: false, tidy: false, seq: 0, sent: 0, done: 0 }; }
function place(L, x, y, w, h) {
  if (L.ctx && L.pk === L.k && L.x === x && L.y === y && L.w === w && L.h === h) return;
  L.pk = L.k; L.x = x; L.y = y; L.w = w; L.h = h; if (!BR) { L.cv.width = w; L.cv.height = h; }
  const s = L.cv.style, p = v => (v / L.k).toFixed(4) + '%'; s.left = p(x); s.top = p(y); s.width = p(w); s.height = p(h);
  if (!L.ctx) L.ctx = L.cv.getContext(BR ? 'bitmaprenderer' : '2d');
}
const dropSvg = L => { if (L.svg) { L.svg.remove(); L.svg = null; L.cv.style.display = ''; } };
function blank(L) { if (L.full) { L.full = false; if (BR) L.ctx.transferFromImageBitmap(null); else L.ctx.clearRect(0, 0, L.w, L.h); } }
function paintNow(L, once) {
  const { str, k, shut } = L; L.done = L.seq;
  const l = str ? compile(str) : null;
  if (str && !l) {                                             // unknown content: the SVG itself, as before
    if (!L.svg) { L.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); L.svg.setAttribute('viewBox', '0 0 100 100'); L.svg.setAttribute('class', 'sb-lsvg'); L.cv.after(L.svg); }
    L.svg.innerHTML = sprExpand(str); L.cv.style.display = 'none'; return 2;
  }
  // a new piece out of a sheet that is packed: unpacking it here would stop the page. It is painted out of the small copy at once (a little soft),
  // and again as soon as the sheet is open. A layer is never left empty.
  const need = l ? pictures(l).filter(o => !cutReady(o) && !isOpen(o.q)).map(o => o.q) : [];
  if (need.length) { const n = L.seq, v = L.ver; once = true; openSprites(need).then(() => { if (L.seq === n && L.ver === v && L.cv.isConnected && need.every(isOpen)) paintNow(L); }); }
  dropSvg(L); if (!l || !l.box) { blank(L); return 1; }
  const A = area(L.base, l.box, k, L.dpr, L.tidy); L.base = A.B; place(L, A.x, A.y, A.w, A.h);
  let g = L.ctx; if (BR) g = scratch(L.w, L.h); else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, L.w, L.h); }
  const cost = store.put(g, l, k, L.x, L.y, shut, once); L.full = true;
  if (BR) L.ctx.transferFromImageBitmap(g.canvas.transferToImageBitmap());
  return cost;
}
// size: tile width in CSS px. once: a drawing that will not come back (notes, bubbles). soon: a figure on its way in (small area first).
// An EMPTY layer is always painted here and now, never left to the worker: figures walked in, and came round the edge in a drag,
// invisible until its answer came (measured: 1-26 frames). Returns the cost: 0 nothing, 1 cheap, 2 drawn anew
export function show(L, str, size, dpr, shut, once, soon) {
  const k = size * dpr / 100, v = packVersion(); shut = !!shut;
  if (str === L.str && k === L.k && shut === L.shut && v === L.ver) return 0;
  const resized = L.k && k !== L.k; L.str = str; L.k = k; L.dpr = dpr; L.shut = shut; L.ver = v; L.tidy = !soon && !once; L.seq++;
  if (wkOk && str && !once && !resized && L.full) {
    waiting.set(L.id, L); if (!sending && !flying) { sending = true; queueMicrotask(send); }
    return 2;
  }
  waiting.delete(L.id); return paintNow(L, once);
}

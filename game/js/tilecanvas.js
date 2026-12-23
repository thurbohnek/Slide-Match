// tilecanvas.js – shows figure drawings (SVG strings from figures.js) as pictures, for the board (pass 9; pass 10: one canvas for the whole board).
// figures.js stays the one source of every drawing; tilepaint.js turns a string into a display list and paints it. A finished drawing is kept as
// a small bitmap ("picture"), because most come back (walk cycle, blinks). The first picture of a figure is painted at once; later ones in a
// worker (tileworker.js), and until they arrive the figure keeps the picture it has. ink.js puts the pictures on the board's one canvas.
// All pictures are ordinary memory (willReadFrequently), never small GPU canvases: on a phone every one of those costs the GPU process a texture and a wait.
// compile(str) -> list, or null when the string holds something unknown;  paint(ctx, list, k, ox, oy, shut) draws it: k = device px per
// SVG unit, (ox, oy) = SVG point at the canvas corner, shut = eyes closed.  makeLayer/show/drop: one layer of a board figure.
import { sprRaw, sprByUrl, sprExpand, packVersion, openPacks, openSprites, isOpen } from './sprites.js';
import { PACKS } from './sprites.data.js';
import { setup, pictures, cutReady, makeStore, padBitmap, releasePaint, paintMemory, paint, extent } from './tilepaint.js';
export { paint };
setup({ byName: sprRaw, byUrl: sprByUrl, source: q => (isOpen(q) ? q.img : q.keep || q.img), font: () => (document.body ? getComputedStyle(document.body).fontFamily : 'sans-serif') });
const OFF = (() => { try { return typeof OffscreenCanvas !== 'undefined' && !!new OffscreenCanvas(2, 2).getContext('2d') && typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'; } catch (e) { return false; } })();
const toBitmap = OFF ? padBitmap : (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true })); return c; };
const store = makeStore({ bitMax: 0, toBitmap }); let ver = -1;
function fresh() { if (ver !== packVersion()) { ver = packVersion(); store.clear(); forget(); } }
export function compile(str) { fresh(); return store.compile(str); }
export const stats = { ...store.stats, sent: 0, late: 0, refused: 0, hits: 0, now: 0 };

// ── the pictures kept: {c: bitmap|null, x, y: corner in device px from the tile's corner, k, use: layers that show it} ──
const PIC_MAX = 2.2e6;                                    // pixels (9 MB), those on the board included
const subs = new Map(), age = new Set(); let picPx = 0;
const subOf = (k, shut) => { const s = k.toFixed(3) + (shut ? 's' : ''); let m = subs.get(s); if (!m) subs.set(s, m = new Map()); return m; };
const free = e => { if (e.gone) return; e.gone = true; age.delete(e); picPx -= e.w * e.h; if (e.m && e.m.get(e.s) === e) e.m.delete(e.s); if (e.c) { if (e.c.close) e.c.close(); else e.c.width = e.c.height = 0; } e.c = null; };
function keep(m, s, c, x, y, k) {
  const e = { m, s, c, x, y, k, w: c ? c.width : 0, h: c ? c.height : 0, use: 0, gone: false }, o = m && m.get(s);
  if (o) { o.m = null; if (!o.use) free(o); }
  if (m) m.set(s, e); age.add(e); picPx += e.w * e.h;
  if (picPx > PIC_MAX) for (const q of age) { if (picPx <= PIC_MAX) break; if (!q.use && q !== e) free(q); }
  return e;
}
function forget() { for (const e of [...age]) { if (e.m) { e.m.delete(e.s); e.m = null; } if (!e.use) free(e); } subs.clear(); }
function set(L, e) { const o = L.e; if (o === e) return; L.e = e; if (e) e.use++; if (o && !--o.use && !o.m) free(o); if (L.on) L.on(L); }
export const onRestored = () => {};

// ── the worker ── one bundle under way at a time; what is asked for meanwhile waits, and only the newest drawing of each layer is sent
let wk = null, wkOk = false, flying = null, wmem = null, sending = false, lastId = 0; const waiting = new Set();
// a worker that says nothing for 8 s (stopped by the system, stuck) is given up: the page paints everything itself from then on
let dog = 0, halt = null, fails = 0; const watch = () => { if (!flying || !halt) return; if (document.hidden) { dog = setTimeout(watch, 4000); return; } console.warn('painter: no answer'); halt(); };
function startWorker() {
  clearTimeout(restT);
  if (wk || viaBlob === '-' || fails > 1 || !OFF || typeof Worker === 'undefined') return;
  const stop = halt = () => { clearTimeout(dog); fails++; const w = wk; wkOk = false; try { w.terminate(); } catch (e) {} const left = new Set(waiting); for (const j of flying || []) for (const [L] of j.L) left.add(L); flying = null; waiting.clear(); wk = 0; for (const L of left) if (L.live && L.str) paintNow(L); };
  try {
    wk = viaBlob ? new Worker(viaBlob) : new Worker(new URL('./tileworker.js', import.meta.url), { type: 'module' });
    wk.postMessage({ img: new URL('../img/', import.meta.url).href });
    wk.onerror = () => { if (wkOk || viaBlob) stop(); else byBlob(); }; wk.onmessageerror = stop;
    wk.onmessage = m => {
      const d = m.data; if (d.ready) { wkOk = true; return; } if (d.lost) return; if (d.alive) { clearTimeout(dog); dog = setTimeout(watch, 8000); return; }
      clearTimeout(dog); const F = flying || []; flying = null; wmem = d.mem;
      d.b.forEach(([no, bmp, x, y], i) => {
        const j = F[i]; if (!j) { if (bmp) bmp.close(); return; }
        if (no) { stats.refused++; for (const [L, n] of j.L) if (L.live && L.seq === n) { waiting.delete(L); paintNow(L); } return; }
        const e = keep(j.v === ver ? j.m : null, j.s, bmp, x, y, j.k); let used = false;
        for (const [L, n] of j.L) if (L.live && L.done < n) { L.done = n; set(L, e); used = true; } else stats.late++;      // something newer is already shown
        if (!used && !e.m) free(e);
      });
      if (waiting.size) send();
    };
  } catch (e) { byBlob(); }
}
// a page without an origin of its own (sandboxed frame) may not start a worker by address: the same file is fetched and started from memory.
// Works for the built version, where the worker is one file without imports; otherwise the page paints everything itself.
let viaBlob = '';
function byBlob() {
  if (wk) try { wk.terminate(); } catch (e) {} wk = 0; if (viaBlob) { fails = 2; return; } viaBlob = '-';
  fetch(new URL('./tileworker.js', import.meta.url)).then(r => (r.ok ? r.text() : Promise.reject())).then(s => { if (/^\s*import[\s{]/m.test(s)) throw 0; viaBlob = URL.createObjectURL(new Blob([s], { type: 'text/javascript' })); wk = null; startWorker(); }).catch(() => { fails = 2; });
}
function send() {
  sending = false; if (flying || !waiting.size || !wk) return;
  const by = new Map(), b = []; flying = [];
  for (const L of waiting) {                                // figures that ask for the same drawing get the same picture
    const m = subOf(L.k, L.shut); let s = by.get(m); if (!s) by.set(m, s = new Map());
    let j = s.get(L.str); if (!j) { s.set(L.str, j = { m, s: L.str, k: L.k, v: ver, L: [] }); flying.push(j); b.push([L.str, L.k, L.shut]); }
    j.L.push([L, L.seq]);
  }
  waiting.clear(); stats.sent += b.length;
  wk.postMessage({ b }); clearTimeout(dog); dog = setTimeout(watch, 8000);
}
// a board is about to open: unpack what its figures need, here and in the worker, so that nothing has to be unpacked in the middle of a frame
export function warm(packs) { try { startWorker(); if (wk) wk.postMessage({ warm: packs.filter(p => /^(rig|h[a-z]+|wear)$/.test(p)).map(p => PACKS[p]?.file).filter(Boolean) }); openPacks(packs, 5000); } catch (e) { console.warn(e); } }
// between boards: everything that can be made again
export function release() { store.clear(); releasePaint(); forget(); waiting.clear(); if (wkOk) wk.postMessage({ free: 1 }); }
// no board any more: give everything back; if none opens for a while, the worker goes too (the next board starts a new one)
let restT = 0;
export function rest() { release(); clearTimeout(restT); restT = setTimeout(() => { if (!wkOk || flying || waiting.size) return; const w = wk; wk = null; wkOk = false; clearTimeout(dog); w.terminate(); }, 8000); }
export const memory = () => ({ pictures: picPx * 4, nPictures: age.size, lists: store.memory().lists, ...paintMemory(), worker: wkOk ? wmem : null });

// ── one layer of a figure ── on(L): called when it gets another picture
export function makeLayer(on) { startWorker(); return { id: ++lastId, on, live: true, e: null, str: null, k: 0, shut: false, ver: -1, seq: 0, done: 0 }; }
export function drop(L) { if (!L) return; L.live = false; L.on = null; waiting.delete(L); set(L, null); }
function paintNow(L, once) {
  const { str, k, shut } = L, n = L.seq, l = compile(str); L.done = n; stats.now++;
  if (!l) { svgPicture(L, str, k); return 2; }              // unknown content: through the browser's own SVG, a moment later
  // a new piece out of a sheet that is packed: unpacking it here would stop the page. It is painted out of the small copy at once (a little soft),
  // and again as soon as the sheet is open. A figure is never left empty.
  const need = pictures(l).filter(o => !cutReady(o) && !isOpen(o.q)).map(o => o.q);
  if (need.length) { const v = L.ver; once = true; openSprites(need).then(() => { if (L.live && L.seq === n && L.ver === v && need.every(isOpen)) paintNow(L); }); }
  const m = once ? null : subOf(k, shut); let e;
  if (!l.box) e = keep(m, str, null, 0, 0, k);
  else { const b = extent(l.box, k); e = keep(m, str, toBitmap(b.w, b.h, g => paint(g, l, k, b.x / k, b.y / k, shut)), b.x, b.y, k); }
  set(L, e); return 2;
}
function svgPicture(L, str, k) {
  const n = L.seq, i = new Image(), px = Math.ceil(200 * k);
  i.onload = () => { if (!L.live || L.seq !== n) return; const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0, px, px); set(L, keep(null, str, c, Math.round(-50 * k), Math.round(-50 * k), k)); };
  i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="-50 -50 200 200">${sprExpand(str)}</svg>`);
}
// k: device px per SVG unit. once: a drawing that will not come back (notes, bubbles). Returns the cost: 0 nothing, 1 cheap, 2 drawn anew
export function show(L, str, k, shut, once) {
  fresh(); shut = !!shut && !!str && str.includes('class="ey"');
  if (str === L.str && k === L.k && shut === L.shut && ver === L.ver) return 0;
  L.str = str; L.k = k; L.shut = shut; L.ver = ver; L.seq++;
  if (!str) { waiting.delete(L); L.done = L.seq; set(L, null); return 1; }
  const e = subOf(k, shut).get(str);
  if (e) { waiting.delete(L); L.done = L.seq; age.delete(e); age.add(e); stats.hits++; set(L, e); return 1; }
  if (wkOk && L.e && !once) { waiting.add(L); if (!sending && !flying) { sending = true; queueMicrotask(send); } return 2; }
  waiting.delete(L); return paintNow(L, once);
}

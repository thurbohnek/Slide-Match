// sprites.js – 3D parts and scenery rendered in Blender (art/), packed in atlases (img/*.webp).
// loadPacks(names) -> Promise<bool>   hasSpr(name)   sprBox(name) -> [x0,y0,x1,y1] in the sprite's own units
// spr(name, {x,y,s,sx,rot,ox,oy,op,flip}) -> SVG string, for use inside any SVG. Without options it lands exactly on
//   its render box (for figure parts: the 100x100 figure box). rot turns about (ox,oy); x,y move it; s scales about (ox,oy).
// sprSvg(name, cls) -> a complete <svg> element string, for HTML (icons, scenery).
// Nothing here throws: an unknown or unloaded sprite gives '', so callers can fall back to the drawn version.
import { PACKS } from './sprites.data.js';
import { tint, eachSprite, TINTS } from './tint.js';
const S = new Map(), ready = new Map(), subs = new Set(); let ver = 0;
// packVersion(): goes up each time a pack is ready (put it in cache keys). onPacks(fn): fn(packName) after each load -> unsubscribe
export const packVersion = () => ver;
export function onPacks(fn) { subs.add(fn); return () => subs.delete(fn); }
export const sprRaw = name => S.get(name) || null;      // {a: url, W, H, r:[px,py,pw,ph,x,y,w,h], img}
// ── memory ── a sheet is 3 to 35 MB when unpacked, and the browser keeps what it has unpacked. So a sheet is never unpacked just because it
// has arrived. To cut pieces out of it, it is opened as an ImageBitmap (unpacked beside the page's own thread) and given back a few
// seconds after the last use. sprite.img is the open bitmap, otherwise the <img>: always something that can be drawn at once.
const sheets = new Map();                                // url -> {a, im, bmp, job, t}
const BMP = typeof createImageBitmap === 'function' && typeof fetch === 'function';
// ci: the colour of a hood sprite (tint.js): its sheet is blue, a piece cut out of it must go through tint(). keep: a small picture that can be drawn at once (already in its colour)
class Spr { constructor(sh, W, H, r, k, w, ci) { this.a = sh.a; this.ci = ci; this.sh = sh; this.W = W; this.H = H; this.r = r; this.k = k; this.w = w; this.big = w === 2; } get img() { return this.sh.bmp || this.sh.im; } get keep() { return this.ci != null ? this.sh.keeps?.[this.ci] : this.sh.keep; } get small() { return this.ci != null ? this.sh.smalls?.[this.ci] : this.sh.small; } }
// a sprite's own pixels on a new canvas, in its colour
const SOFT = { willReadFrequently: true };      // for every canvas that is read back: a picture that lives on the graphics chip must first be fetched from there, and the page stands still (up to 0.3 s each, LAG)
function pixels(q, r = q.r) { const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; const g = c.getContext('2d', SOFT); g.drawImage(q.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); if (q.ci != null) tint(g, r[2], r[3], q.ci); return c; }
function openSheet(sh, ms = 3000) {
  sh.till = Math.max(sh.till || 0, Date.now() + ms);
  const shut = () => { const left = sh.till - Date.now(); if (left > 20) { sh.t = setTimeout(shut, left); return; } sh.t = 0; const b = sh.bmp; sh.bmp = null; if (b) b.close(); };
  if (sh.bmp || !BMP || sh.no) return Promise.resolve();
  return sh.job || (sh.job = Promise.race([(sh.blob ? Promise.resolve(sh.blob) : fetch(sh.a).then(r => { if (!r.ok) throw 0; return r.blob(); })).then(b => createImageBitmap(sh.blob = b)), new Promise((_, r) => setTimeout(r, 12000))])      // no answer: the <img> is used
    .then(b => { sh.bmp = b; if (!sh.t) sh.t = setTimeout(shut, Math.max(50, sh.till - Date.now())); }).catch(() => { sh.no = 1; }).then(() => { sh.job = null; }));
}
// openPacks(names, ms): unpack these (loaded) packs now, because they are about to be drawn on a canvas; kept open for ms
export const openPacks = (names, ms = 3000) => Promise.all(names.map(n => { const p = PACKS[n], sh = p && sheets.get(urlOf(p)); return sh ? openSheet(sh, ms) : null; }));
export const openSprites = (list, ms = 3000) => Promise.all([...new Set(list.map(q => q && q.sh).filter(Boolean))].map(sh => openSheet(sh, ms)));
export const sprFull = u => { const q = byUrl.get(u); return q && q.ci == null ? q.a : u; };      // the address of the real sheet behind such a copy
const urlImg = b => new Promise((ok, no) => { const u = URL.createObjectURL(b), im = new Image(); im.onload = () => { blobs.set(u, b); ok([u, im]); }; im.onerror = no; im.src = u; });
// hood sheets: one copy at a third of the size per colour. Without them the pack counts as missing (the drawn figures stay)
async function tinted(sh, p) {
  await openSheet(sh, 1500); const w = Math.round(p.w / 3), h = Math.round(p.h / 3), a = document.createElement('canvas'), jobs = []; a.width = w; a.height = h; const g = a.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  sh.smalls = []; sh.keeps = [];
  for (let c = 0; c < TINTS; c++) { g.clearRect(0, 0, w, h); g.drawImage(sh.bmp || sh.im, 0, 0, w, h); tint(g, w, h, c); const b = document.createElement('canvas'); b.width = w; b.height = h; b.getContext('2d', SOFT).drawImage(a, 0, 0);
    jobs.push(new Promise((ok, no) => b.toBlob(x => { b.width = b.height = 0; x ? ok(x) : no(new Error('no picture')); }, 'image/webp', .9)).then(urlImg).then(([u, im]) => { sh.smalls[c] = u; sh.keeps[c] = im; byUrl.set(u, new Spr(sh, p.w, p.h, null, '', 1, c)); }));
    if (c % 2) await new Promise(r => setTimeout(r, 0)); }
  await Promise.all(jobs);
}
async function smallCopy(sh, p) {
  const K = p.w > 2500 ? 4 : 3;      // (the town is shown out of finished pictures and cuts: its copy only fills a gap)
  try {
    let b = null;
    if (K === 4) try { const F = await import('./townflat.js'); b = await F.halfSheet(sh.a, p.w, p.h, K); } catch (e) { /* made here instead */ }      // the town's big sheets: in the worker, which needs them open right afterwards anyway
    if (!b) { await openSheet(sh, 1200); if (!sh.bmp) return; const c = document.createElement('canvas'), g = c.getContext('2d', SOFT); c.width = Math.round(p.w / K); c.height = Math.round(p.h / K); g.imageSmoothingQuality = 'high'; g.drawImage(sh.bmp, 0, 0, c.width, c.height);
      b = await new Promise(r => c.toBlob(r, 'image/webp', .9)); c.width = c.height = 0; if (!b) return; }
    const u = URL.createObjectURL(b), im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; }); sh.small = u; sh.keep = im; blobs.set(u, b); byUrl.set(u, new Spr(sh, p.w, p.h, null, '', 1));
  } catch (e) { /* the big one is used */ }
}
export const isOpen = q => !q.sh || !!q.sh.bmp || !BMP || !!q.sh.no;
const urlOf = p => new URL('../img/' + p.file, import.meta.url).href;
// only the files, one after the other, into the browser's cache
export const fetchPacks = async names => { for (const n of names) if (PACKS[n] && !have.has(n)) try { await (await fetch(urlOf(PACKS[n]), { priority: 'low' })).blob(); } catch (e) { return; } };
// in a frame without an origin of its own a canvas may only use pictures that were asked for "anonymously"
const NOORIGIN = typeof self !== 'undefined' && self.origin === 'null';
// needPack(name) while drawing: true when it is loaded. If not, it starts loading and counts a miss (packMisses), so the
// caller knows this drawing must be made again when the pack arrives. A failed pack is tried again after 15 s.
const have = new Set(), failed = new Map(); let misses = 0;
export const packMisses = () => misses;
export function needPack(name) {
  if (have.has(name)) return true;
  if (!PACKS[name] || typeof Image === 'undefined') return false;
  if (failed.has(name)) { if (Date.now() - failed.get(name) < 15000) return false; failed.delete(name); }
  misses++; loadPack(name); return false;
}
// Figure parts: the atlas works at once (cropped by a nested <svg>). A part that has been drawn becomes, in the background,
// its own small blob image: half the elements and ~15 % less paint cost than crops (measured, art/rig/bench.cjs).
// Only parts in use are cut, a few at a time: cutting whole packs kept a slow phone busy for the first half minute.
const FIG_PACKS = /^(rig|rare|outfit|wear.*|pets|folk|h(bear|bunny|cat|frog|dino|unicorn))$/, byBlob = new Map(), cutQ = []; let cutRun = false;
function want(q) { if (q.w === 1 || q.w === 2 && !CUT) return; q.w = 1; cutQ.push(q); if (!cutRun) { cutRun = true; setTimeout(cutStep, 30); } }
// sprCut(true): what is drawn from now on also gets its own small pictures when it lies in a big sheet that is not cut otherwise (cards)
let CUT = false; export function sprCut(on) { const was = CUT; CUT = !!on; return was; }
let idleFns = []; export const cutsDone = () => (cutRun ? new Promise(r => idleFns.push(r)) : Promise.resolve());
// Crops that stand in the page are exchanged for their cuts, so the browser need not unpack the whole sheet for them again and again.
function swapCrops() {
  const L = [...document.querySelectorAll('svg.spr[data-k]')]; let i = 0;
  (function some() { const t = performance.now(); for (; i < L.length && performance.now() - t < 4; i++) { const e = L[i], q = S.get(e.dataset.k); if (!q?.b || !e.isConnected || e.firstElementChild?.localName !== 'image') continue;
    const m = document.createElementNS('http://www.w3.org/2000/svg', 'image'); m.setAttribute('class', 'spr'); for (const n of ['x', 'y', 'width', 'height']) m.setAttribute(n, e.getAttribute(n)); m.setAttribute('href', q.b); m.setAttribute('preserveAspectRatio', 'none'); e.replaceWith(m); }
    if (i < L.length) setTimeout(some, 16); })();
}
async function cutStep() {
  if (!cutQ.length) { cutRun = false; const f = idleFns; idleFns = []; for (const r of f) r(); swapCrops(); return; }
  // one sheet at a time: a few pieces side by side, then the page gets its turn
  const sh = cutQ[0].sh, now = []; for (let i = 0; i < cutQ.length && now.length < 8;) if (cutQ[i].sh === sh) now.push(cutQ.splice(i, 1)[0]); else i++;
  try { await openSheet(sh, 1200); await Promise.all(now.map(cutOne)); } catch (e) { /* no cuts: the crops out of the sheet stay */ }
  setTimeout(cutStep, 8);
}
const cutOne = q => new Promise(res => {
  const c = pixels(q);
  c.toBlob(b => { c.width = c.height = 0; if (!b) return res(); const u = URL.createObjectURL(b), im = new Image(); blobs.set(u, b);
    im.onload = () => { q.i = im; q.b = u; byBlob.set(u, q.k); res(); }; im.onerror = () => res(); im.src = u; }, 'image/webp', .94);      // a third of the bytes of png and half the time (a browser that cannot, makes png)
});
// the data behind a cut's blob: address (a worker may not be allowed to fetch it)
const blobs = new Map();
export const sprBlob = u => blobs.get(u) || null;
// sprPair(a, b): two sprites that always lie on each other (hood + face) become one image, made in the background after the
// first use: fewer elements and less overdraw on the board. Returns the name to draw, or '' as long as it is not ready.
const pairs = new Map(), pairQ = []; let pairRun = false;
export function sprPair(a, b) {
  if (REF) return '';
  const k = a + '|' + b, st = pairs.get(k); if (st) return st === 2 ? k : '';
  const A = S.get(a), B = S.get(b); if (!A || !B) return '';
  if (!A.b || !B.b) { want(A); want(B); return ''; }
  pairs.set(k, 1); pairQ.push([k, A, B]); if (!pairRun) { pairRun = true; setTimeout(pairStep, 60); }
  return '';
}
function pairStep() {
  const job = pairQ.shift(); if (!job) { pairRun = false; return; }
  const [k, A, B] = job, ra = A.r, rb = B.r, x = Math.min(ra[4], rb[4]), y = Math.min(ra[5], rb[5]), w = Math.max(ra[4] + ra[6], rb[4] + rb[6]) - x, h = Math.max(ra[5] + ra[7], rb[5] + rb[7]) - y;
  const u = Math.min(2.6, ra[2] / ra[6]), c = document.createElement('canvas'); c.width = Math.round(w * u); c.height = Math.round(h * u);
  const g = c.getContext('2d', SOFT), kx = c.width / w, ky = c.height / h, next = () => setTimeout(pairStep, 25); g.imageSmoothingQuality = 'high';
  try { for (const q of [A, B]) g.drawImage(q.i, (q.r[4] - x) * kx, (q.r[5] - y) * ky, q.r[6] * kx, q.r[7] * ky);
  c.toBlob(b => { if (!b) return next(); const url = URL.createObjectURL(b), im = new Image(); blobs.set(url, b);
    im.onload = () => { S.set(k, { a: url, W: c.width, H: c.height, r: [0, 0, c.width, c.height, x, y, w, h], img: im, i: im, b: url }); byBlob.set(url, k); pairs.set(k, 2); next(); };
    im.onerror = next; im.src = url; }, 'image/webp', .94); } catch (e) { next(); }
}
let busy = 0; const queue = [];
export function loadPack(name) {
  if (ready.has(name)) return ready.get(name);
  const p = PACKS[name];
  const job = !p ? Promise.resolve(false) : new Promise(res => {
    const img = new Image(); img.decoding = 'async'; if (NOORIGIN) img.crossOrigin = 'anonymous';
    img.onload = async () => { const sh = { a: img.src, im: img, bmp: null, job: null, t: 0, no: 0 }; sheets.set(sh.a, sh);
      if (name === 'stageo') await loadPack('stageb');      // padlock, badges, ropes: shown in the page itself, so in a small sheet of their own
      if (p.t) { try { await tinted(sh, p); } catch (e) { console.warn(e); return img.onerror(); } }
      else
      if (/^(stageo|rim)/.test(name)) await Promise.race([openSheet(sh, 1500), new Promise(r => setTimeout(r, 1500))]);      // drawn on the board's canvases straight away
      // figure sheets: a crop that has no cut yet is shown out of a copy at a third of the size (a little soft for a moment), so the
      // page itself never has to unpack the big one
      else if (/^town/.test(name) || FIG_PACKS.test(name) && p.w * p.h > 1e6) await Promise.race([smallCopy(sh, p), new Promise(r => setTimeout(r, 1500))]);
      eachSprite(p, (k, r, c) => S.set(k, new Spr(sh, p.w, p.h, r, k, FIG_PACKS.test(name) ? 0 : /^town/.test(name) ? 2 : 1, c)));
      byUrl.set(sh.a, new Spr(sh, p.w, p.h, null, '', 1)); have.add(name); ver++; for (const f of subs) { try { f(name); } catch (e) { console.error(e); } } res(true); };
    img.onerror = () => { ready.delete(name); failed.set(name, Date.now()); res(false); };
    // accessories, pets and the town let the figures, the icons and the board go first (5 s at most)
    const low = /^(wear|rare|outfit|pets|folk|town|icons2)/.test(name), go = () => { if (low) img.fetchPriority = 'low'; img.src = urlOf(p); };
    if (!low) { busy++; res = (r => v => { r(v); if (!--busy) for (const f of queue.splice(0)) f(); })(res); go(); }
    else if (!busy) go(); else { let on = 1; const f = () => { if (on) { on = 0; go(); } }; queue.push(f); setTimeout(f, 5000); }
  });
  ready.set(name, job); return job;
}
export const loadPacks = names => Promise.all(names.map(loadPack)).then(r => r.every(Boolean));
export const hasSpr = name => S.has(name);
export function sprBox(name) { const q = S.get(name); if (!q) return null; const r = q.r; return [r[4], r[5], r[4] + r[6], r[5] + r[7]]; }
const n = v => Math.round(v * 100) / 100;
// References instead of crops: while sprRefs(true) is on, a sprite is written <image class="spr" data-s="name" …> without a file.
// tilecanvas.js paints these (the board); sprExpand(markup) turns them into ordinary crops for use in an <svg>.
let REF = false;
export function sprRefs(on) { const was = REF; REF = !!on; return was; }
export const sprExpand = s => s.replace(/<image class="spr" data-s="([^"]*)"((?: transform="[^"]*")?) x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)"\/>/g, (m, k, t, x, y, w, h) => { const q = S.get(k); if (!q) return ''; const e = crop(q, `x="${x}" y="${y}" width="${w}" height="${h}"`); return t ? `<g${t}>${e}</g>` : e; });
// the sprite behind an href in finished markup (atlas or blob)
const byUrl = new Map();
export const sprByUrl = u => S.get(byBlob.get(u)) || byUrl.get(u) || null;
const crop = (q, box) => { const r = q.r;
  if (REF && q.k) return `<image class="spr" data-s="${q.k}" ${box}/>`;
  if (q.b && (CUT || !q.big)) return `<image class="spr" ${box} href="${q.b}" preserveAspectRatio="none"/>`;
  want(q);
  return `<svg class="spr"${q.w === 1 && q.k && (CUT || !q.big) ? ` data-k="${q.k}"` : ''} style="overflow:hidden" ${box} viewBox="${r[0]} ${r[1]} ${r[2]} ${r[3]}" preserveAspectRatio="none" overflow="hidden"><image href="${q.k && q.small || q.a}" width="${q.W}" height="${q.H}"/></svg>`; };
export function spr(name, o) {
  const q = S.get(name); if (!q) return ''; const r = q.r;
  const el = crop(q, `x="${r[4]}" y="${r[5]}" width="${r[6]}" height="${r[7]}"`);
  if (!o) return el;
  const ox = o.ox || 0, oy = o.oy || 0, sx = (o.sx ?? o.s ?? 1) * (o.flip ? -1 : 1), sy = o.s ?? 1;
  let t = (o.x || o.y) ? `translate(${n(o.x || 0)} ${n(o.y || 0)})` : '';
  if (o.rot) t += `rotate(${n(o.rot)} ${n(ox)} ${n(oy)})`;
  if (sx !== 1 || sy !== 1) t += `translate(${n(ox)} ${n(oy)})scale(${n(sx)} ${n(sy)})translate(${n(-ox)} ${n(-oy)})`;
  return `<g${t ? ` transform="${t}"` : ''}${o.op != null && o.op < 1 ? ` opacity="${n(o.op)}"` : ''}>${el}</g>`;
}
// cheapest form, for figure parts: the sprite in its render box moved by (dx,dy); mir: drawn mirrored about x = 50 (the
// caller mirrors the whole figure back, so the light keeps coming from the upper left)
// sx, sy: scale about (ox, oy) of the render box, before moving
export function sprAt(name, dx = 0, dy = 0, mir, sx = 1, sy = sx, ox = 50, oy = 50) {
  const q = S.get(name); if (!q) return ''; const r = q.r;
  const x = ox + (r[4] - ox) * sx, y = oy + (r[5] - oy) * sy;
  const el = crop(q, `x="${n(mir ? x - dx : x + dx)}" y="${n(y + dy)}" width="${n(r[6] * sx)}" height="${n(r[7] * sy)}"`);
  if (mir && REF && q.k) return el.replace(' x="', ' transform="matrix(-1 0 0 1 100 0)" x="');
  if (mir && q.b) return el.replace('<image ', '<image transform="matrix(-1 0 0 1 100 0)" ');
  return mir ? `<g transform="matrix(-1 0 0 1 100 0)">${el}</g>` : el;
}
// For markup that becomes an image itself (SVG as <img>, canvas): such an SVG may not load files, so every sprite in it
// is swapped for a small data: image. Await it, then use the returned markup.
const inl = new Map(); let inlT = 0;
function dataUrl(q, x, y, w, h) {
  if (!q?.img) return ''; const k = q.a + '|' + q.ci + '|' + x + '|' + y; let d = inl.get(k); if (d) return d;
  d = pixels(q, [x, y, w, h]).toDataURL('image/png'); inl.set(k, d); return d;
}
export async function sprInline(markup) {
  if (!markup.includes('class="spr"')) return markup;
  await openSprites([...new Set(markup.match(/href="[^"]*"/g) || [])].map(h => sprByUrl(h.slice(6, -1))), 4000);
  clearTimeout(inlT); inlT = setTimeout(() => inl.clear(), 8000);
  markup = markup.replace(/(<image [^>]*?href=")(blob:[^"]*)"/g, (m, a, u) => { const k = byBlob.get(u), q = k && S.get(k); return q ? a + dataUrl(q, q.r[0], q.r[1], q.r[2], q.r[3]) + '"' : m; });
  return markup.replace(/<svg class="spr"[^>]*? x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)" viewBox="([^"]*)"[^>]*><image href="([^"]*)"[^>]*><\/svg>/g,
    (m, x, y, w, h, vb, u) => { const [a, b, c, d] = vb.split(' ').map(Number), s = dataUrl(byUrl.get(u), a, b, c, d); return s ? `<image href="${s}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>` : ''; });
}
export function sprSvg(name, cls = '') {
  const q = S.get(name); if (!q) return ''; const r = q.r;
  return `<svg class="${cls}" viewBox="${r[4]} ${r[5]} ${r[6]} ${r[7]}" aria-hidden="true">${crop(q, `x="${r[4]}" y="${r[5]}" width="${r[6]}" height="${r[7]}"`)}</svg>`;
}

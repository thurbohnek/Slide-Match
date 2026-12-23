// sprites.js – 3D parts and scenery rendered in Blender (art/), packed in atlases (img/*.webp).
// loadPacks(names) -> Promise<bool>   hasSpr(name)   sprBox(name) -> [x0,y0,x1,y1] in the sprite's own units
// spr(name, {x,y,s,sx,rot,ox,oy,op,flip}) -> SVG string, for use inside any SVG. Without options it lands exactly on
//   its render box (for figure parts: the 100x100 figure box). rot turns about (ox,oy); x,y move it; s scales about (ox,oy).
// sprSvg(name, cls) -> a complete <svg> element string, for HTML (icons, scenery).
// Nothing here throws: an unknown or unloaded sprite gives '', so callers can fall back to the drawn version.
import { PACKS } from './sprites.data.js';
const S = new Map(), ready = new Map(), subs = new Set(); let ver = 0;
// packVersion(): goes up each time a pack is ready (put it in cache keys). onPacks(fn): fn(packName) after each load -> unsubscribe
export const packVersion = () => ver;
export function onPacks(fn) { subs.add(fn); return () => subs.delete(fn); }
export const sprRaw = name => S.get(name) || null;      // {a: url, W, H, r:[px,py,pw,ph,x,y,w,h], img}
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
const FIG_PACKS = /^(rig|rare|outfit|wear.*|h(bear|bunny|cat|frog|dino|unicorn))$/, byBlob = new Map(), cutQ = []; let cutRun = false;
function want(q) { if (q.w) return; q.w = 1; cutQ.push(q); if (!cutRun) { cutRun = true; setTimeout(cutStep, 120); } }
function cutStep() {
  const q = cutQ.shift(); if (!q) { cutRun = false; return; }
  const next = () => setTimeout(cutStep, 16), r = q.r, c = document.createElement('canvas'); if (!c.toBlob) return;
  c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(q.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  c.toBlob(b => { if (!b) return next(); const u = URL.createObjectURL(b), im = new Image();
    im.onload = () => { q.i = im; q.b = u; byBlob.set(u, q.k); next(); }; im.onerror = next; im.src = u; });
}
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
  const g = c.getContext('2d'), kx = c.width / w, ky = c.height / h, next = () => setTimeout(pairStep, 25); g.imageSmoothingQuality = 'high';
  for (const q of [A, B]) g.drawImage(q.i, (q.r[4] - x) * kx, (q.r[5] - y) * ky, q.r[6] * kx, q.r[7] * ky);
  c.toBlob(b => { if (!b) return next(); const url = URL.createObjectURL(b), im = new Image();
    im.onload = () => { S.set(k, { a: url, W: c.width, H: c.height, r: [0, 0, c.width, c.height, x, y, w, h], img: im, i: im, b: url }); byBlob.set(url, k); pairs.set(k, 2); next(); };
    im.onerror = next; im.src = url; });
}
export function loadPack(name) {
  if (ready.has(name)) return ready.get(name);
  const p = PACKS[name];
  const job = !p ? Promise.resolve(false) : new Promise(res => {
    const img = new Image(); img.decoding = 'async';
    img.onload = async () => { try { await img.decode(); } catch (e) { /* still usable */ }
      for (const k in p.s) S.set(k, { a: img.src, W: p.w, H: p.h, r: p.s[k], img, k, w: FIG_PACKS.test(name) ? 0 : 1 });
      byUrl.set(img.src, { a: img.src, img }); have.add(name); ver++; for (const f of subs) { try { f(name); } catch (e) { console.error(e); } } res(true); };
    img.onerror = () => { ready.delete(name); failed.set(name, Date.now()); res(false); };
    img.src = new URL('../img/' + p.file, import.meta.url).href;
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
  if (q.b) return `<image class="spr" ${box} href="${q.b}" preserveAspectRatio="none"/>`;
  want(q);
  return `<svg class="spr" style="overflow:hidden" ${box} viewBox="${r[0]} ${r[1]} ${r[2]} ${r[3]}" preserveAspectRatio="none" overflow="hidden"><image href="${q.a}" width="${q.W}" height="${q.H}"/></svg>`; };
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
const inl = new Map();
function dataUrl(u, x, y, w, h) {
  const k = u + '|' + x + '|' + y; let d = inl.get(k); if (d) return d;
  let img = null; for (const q of S.values()) if (q.a === u) { img = q.img; break; }
  if (!img) return '';
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h);
  d = c.toDataURL('image/png'); inl.set(k, d); return d;
}
export async function sprInline(markup) {
  if (!markup.includes('class="spr"')) return markup;
  markup = markup.replace(/(<image [^>]*?href=")(blob:[^"]*)"/g, (m, a, u) => { const k = byBlob.get(u), q = k && S.get(k); return q ? a + dataUrl(q.a, q.r[0], q.r[1], q.r[2], q.r[3]) + '"' : m; });
  return markup.replace(/<svg class="spr"[^>]*? x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)" viewBox="([^"]*)"[^>]*><image href="([^"]*)"[^>]*><\/svg>/g,
    (m, x, y, w, h, vb, u) => { const [a, b, c, d] = vb.split(' ').map(Number), s = dataUrl(u, a, b, c, d); return s ? `<image href="${s}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>` : ''; });
}
export function sprSvg(name, cls = '') {
  const q = S.get(name); if (!q) return ''; const r = q.r;
  return `<svg class="${cls}" viewBox="${r[4]} ${r[5]} ${r[6]} ${r[7]}" aria-hidden="true">${crop(q, `x="${r[4]}" y="${r[5]}" width="${r[6]}" height="${r[7]}"`)}</svg>`;
}

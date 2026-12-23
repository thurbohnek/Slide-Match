// town3d.js – the toy town: every building, tier, decoration, tree and piece of ground as rendered sprites (art/town/).
// Pure drawing: strings of SVG in the town's own coordinates (x = middle, y = base line). ui.js decides what is built.
// Packs: town (day), townn (dark mode: moonlight and lit windows), towng (lamp light laid over the day pictures in the evening).
//   townMode(evening) picks the look; townPacks() names its packs; loadTown() -> Promise<bool>; townReady()
//   art(kind, x, y, p) -> '' when the pictures are not there (the caller then draws the old flat version)
//   scene(o), party(W, front), bunting(x0, x1, y, sag), sign(x, y, w, sel), mini(kind, p, cls)
import { PACKS } from './sprites.data.js';
import { toBlob } from './townflat.js';
import { hasSpr, spr, sprBox, sprRaw, sprCut, loadPacks } from './sprites.js';
const HEX = ['#ef476f', '#ffc43d', '#1fc98e', '#48b7f8', '#9a5cf0', '#ff8a4c'], TAU = Math.PI * 2, PER = 640;
let mode = 'day', BB = null, plain = false;
export const isDark = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches); };
export function townMode(eve) { mode = isDark() ? 'night' : eve ? 'eve' : 'day'; return mode; }
export function asDay(fn) { const m = mode; mode = 'day'; plain = true; try { return fn(); } finally { mode = m; plain = false; } }   // the town photo is always taken by day; plain: only sprites that sprInline() can embed
export const townPacks = () => (mode === 'night' ? ['townn'] : mode === 'eve' ? ['town', 'towng'] : ['town']);
export const loadTown = async () => { const px = townPacks()[0] + '.', ok = await loadPacks(townPacks()); if (ok) await Promise.race([cutMoving(px), new Promise(r => setTimeout(r, 200))]); return ok; };
export const townCut = async () => { const px = townPacks()[0] + '.', late = !cutFor.has(px); await cutMoving(px); return late; };   // -> true when the parts came after loadTown() and the town should be painted once more
// Moving parts get a picture of their own (cut from the atlas once): a turning sprite that is still cropped out of the atlas
// needs an extra drawing pass per frame, and there are about forty of them.
const own = new Map(), cutFor = new Set(), MOVES = /^(flag\d|cab\d|cabc\d|ferris\.w1?|hand\.[hm]|jet|sidejet|drop|puff|note|bal\d|duck\d|boat\d|fish\d|burst\d|lant\d|trap|bakery\.cloud|cloud\d|cf\d)$/;
let cutting = null; const busyCut = new Map();
function cutMoving(px) {
  if (busyCut.has(px)) return busyCut.get(px);      // asked for again while it is being done: the same work
  const names = Object.keys(PACKS[px.slice(0, -1)]?.s || {}).filter(n => MOVES.test(n.slice(px.length)) && !own.has(n) && sprRaw(n));
  if (!names.length) { cutFor.add(px); return cutting; }
  cutting = (async () => {
    for (let i = 0; i < names.length; i += 24) await Promise.all(names.slice(i, i + 24).map(n => new Promise(res => {
      const q = sprRaw(n), r = q.r;
      toBlob({ w: r[2], h: r[3], sx: 1, sy: 1, x: 0, y: 0, items: [{ k: 'i', src: new URL(q.a, document.baseURI).href, v: [r[0], r[1], r[2], r[3]], iw: q.W, x: 0, y: 0, w: r[2], h: r[3], m: [1, 0, 0, 1, 0, 0], op: 1 }] })
        .then(b => { own.set(n, `<image href="${URL.createObjectURL(b)}" x="${r[4]}" y="${r[5]}" width="${r[6]}" height="${r[7]}" preserveAspectRatio="none"/>`); }).catch(() => {}).then(res); })));
    cutFor.add(px);
  })().finally(() => busyCut.delete(px)); busyCut.set(px, cutting); return cutting;
}
export const hasSouv = () => hasSpr('icons2.s_kite'), loadSouv = () => loadPacks(['icons2']);
const pre = () => (mode === 'night' ? 'townn.' : 'town.');
export const townReady = () => hasSpr(pre() + 'ground') && hasSpr(pre() + 'houses');
const has = n => hasSpr(pre() + n);
const r1 = v => Math.round(v * 10) / 10;
const up = (u, d = 0) => r1(-(u * .966 - d * .2588));                 // height and depth in the model -> y on the picture
const grow = (n, x, y, k = 1) => { if (!BB) return; const b = sprBox(pre() + n); if (b) BB = [Math.min(BB[0], x + b[0] * k), Math.min(BB[1], y + b[1] * k), Math.max(BB[2], x + b[2] * k), Math.max(BB[3], y + b[3] * k)]; };
// one sprite; in the evening its lamp light is laid on top
function s(n, x = 0, y = 0, o) {
  const f = pre() + n; if (!hasSpr(f)) return '';
  if (o !== false) grow(n, x, y, o?.s ?? 1); const q = { ...o, x, y }, g = mode === 'eve' && !o?.dark && hasSpr('towng.' + n) ? spr('towng.' + n, q) : '';
  if (own.has(f) && !plain) { const t = `translate(${x} ${y})${o?.rot ? `rotate(${o.rot})` : ''}${o?.s != null && o.s !== 1 ? `scale(${o.s})` : ''}`; return `<g${x || y || o?.rot || o?.s ? ` transform="${t}"` : ''}${o?.op < 1 ? ` opacity="${o.op}"` : ''}>${own.get(f)}</g>${g}`; }
  return spr(f, q) + g;
}
// a building with its tiers: the first picture, then what each tier adds
function stack(n, tier, x, y) {
  let out = s(n, x, y, { dark: true }), g = n;
  for (let t = 1; t <= tier; t++) if (has(`${n}.${t}`)) { out += s(`${n}.${t}`, x, y, { dark: true }); g = `${n}.${t}`; }
  if (mode === 'eve') { while (g !== n && !hasSpr('towng.' + g)) { const t = +g.split('.')[1] - 1; g = t > 0 ? `${n}.${t}` : n; } out += spr('towng.' + g, { x, y }); }
  return out;
}
// a moving part: turns, swings or bobs about its own (0,0)
const mv = (n, x, y, cls, i = 0, o) => { const a = s(n, 0, 0, o); if (!a) return ''; grow(n, x, y, o?.s ?? 1); return `<g transform="translate(${r1(x)} ${r1(y)})"><g class="${cls}" style="--i:${i}">${a}</g></g>`; };
const smoke = (x, y) => [0, 1, 2].map(i => mv('puff', x, y, 't3-puff', i)).join('');
const notes = (x, y) => [0, 1, 2].map(i => mv('note', x - 20 + i * 18, y, 'note', i, { s: .8 })).join('');
// a string of flags sways as one piece
function flags(pts, rope = '') { const [ox, oy] = pts[0], a = pts.map(([x, y], i) => { grow(`flag${i % 6}`, x, y); return s(`flag${i % 6}`, r1(x - ox), r1(y - oy)); }).join(''); return a ? `<g transform="translate(${r1(ox)} ${r1(oy)})"><g class="t3-gar" style="--i:${Math.abs(Math.round(ox / 70)) % 5}">${rope ? `<g transform="translate(${r1(-ox)} ${r1(-oy)})">${rope}</g>` : ''}${a}</g></g>` : ''; }
const pennant = (x, y, c) => (has('flag' + c) ? `<g transform="translate(${r1(x)} ${r1(y)})"><g class="t3-pen">${s('flag' + c, 0, 0, { rot: -90, s: 1.3 })}</g></g>` : '');
const ropePts = (x0, x1, u, sag, d, n) => Array.from({ length: n }, (_, i) => { const k = (i + .5) / n; return [x0 + (x1 - x0) * k, up(u - sag * Math.sin(Math.PI * k), d) + 1]; });
const horses = (q, x, y, k = 1) => { const b = sprBox(pre() + 'cf' + q); if (!b) return '';   // 20 pictures of the turning ring, 10 x 2
  return `<svg x="${r1(x - 66 * k)}" y="${r1(y - 80 * k)}" width="${r1(132 * k)}" height="${r1(98 * k)}" viewBox="0 0 132 98" overflow="hidden" style="overflow:hidden"><g class="t3-ring">${s('cf' + q, 0, 0, false)}</g></svg>`; };
export function art(kind, x, y, p = {}) {
  const t = p.tier | 0, at = (n, dx = 0, dy = 0, o) => s(n, r1(x + dx), r1(y + dy), o), M = (n, dx, dy, c, i, o) => mv(n, x + dx, y + dy, c, i, o);
  switch (kind) {
    case 'houses': return !has('houses') ? '' : stack(p.paint && has('housesp') ? 'housesp' : 'houses', t, x, y) + (t >= 2 ? smoke(x - 82, y - 134) + smoke(x + 11, y - 152) + smoke(x + 75, y - 129) : '');
    case 'bakery': { const a = stack('bakery', t, x, y); return !a ? '' : smoke(x + 25, y - 126) + a + (p.gag ? at('gag.bakery') : '') + (t >= 3 ? M('bakery.cloud', 34, -152, 't3-float', 1) : ''); }
    case 'square': { const a = stack('square', t, x, y); return !a ? '' : a + flags(ropePts(x - 70, x + 70, 93, 19, -14, 8).map(q => [q[0], q[1] + y])); }
    case 'garden': case 'flowerbeds': return stack('garden', t, x, y);
    case 'circus': { const a = stack('circus', t, x, y); if (!a) return '';
      const beam = t >= 1 && mode !== 'day' ? `<path class="t3-beam" d="M${x - 80},${y - 18}L${x - 74},${y - 24}L${x + 2},${y - 186}L${x - 34},${y - 192}zM${x + 80},${y - 18}L${x + 74},${y - 24}L${x - 2},${y - 186}L${x + 34},${y - 192}z"/>` : '';
      return pennant(x + 1, y + up(160, -38), 1) + a + beam + (t >= 2 ? M('trap', 0, up(128, 30), 't3-swing', 0) : ''); }
    case 'fountain': { const a = stack('fountain', t, x, y); return !a ? '' : a + M('jet', 0, up(54), 't3-jet', 0)
      + (t >= 2 ? M('sidejet', -47, -7, 't3-jet', 1) + `<g transform="translate(${r1(x + 47)} ${r1(y - 7)}) scale(-1 1)"><g class="t3-jet" style="--i:2">${s('sidejet')}</g></g>` : '')
      + [0, 1, 2, 3].map(i => `<g transform="translate(${r1(x)} ${r1(y - 78)})"><g class="t3-drop" style="--i:${i};--dx:${(i - 1.5) * 12}px">${s('drop')}</g></g>`).join(''); }
    case 'carousel': { const q = t >= 1 && has('cf1') ? 1 : 0, a = t >= 3 && has('carousel3') ? s('carousel3', x, y) : stack('carousel', t, x, y);
      return !a ? '' : a + horses(q, x, y) + (t >= 3 && has('carousel3') ? horses(q, x, y - 58, .8) + at('carousel.top') : '') + (t >= 2 ? notes(x - 58, y - 48) : ''); }
    case 'bandstand': { const a = stack('bandstand', t, x, y); return !a ? '' : a + (p.gag ? at('gag.bandstand') : '') + notes(x, y - 122); }
    case 'ferris': { const a = s('ferris', x, y) + (t >= 3 ? at('ferris.3') : ''); if (!a) return '';
      const hy = r1(y - 94.7), c = t >= 2 && has('cabc0') ? 'cabc' : 'cab'; let cabs = '';
      for (let i = 0; i < 8; i++) { const w = i / 8 * TAU; cabs += `<g transform="translate(${r1(Math.cos(w) * 70)} ${r1(Math.sin(w) * 70)})"><g class="t3-unspin">${s(c + i % 6)}</g></g>`; }
      if (BB) BB = [Math.min(BB[0], x - 82), Math.min(BB[1], hy - 80), Math.max(BB[2], x + 82), BB[3]];
      return a + `<g transform="translate(${x} ${hy})"><g class="t3-spin">${s(t >= 1 && has('ferris.w1') ? 'ferris.w1' : 'ferris.w')}${cabs}</g></g>` + at(t >= 3 && has('ferris.f3') ? 'ferris.f3' : 'ferris.f'); }
    case 'bridge': { const a = stack('bridge', t, x, y); return !a ? '' : a + (p.gag ? at('gag.bridge') : '')
      + (t >= 3 ? [0, 1, 0].map((f, i) => M('fish' + f, -30 + i * 34, 9 - (i % 2) * 5, 't3-fish', i)).join('') : '') + (t >= 2 ? [0, 1].map(i => M('boat' + i, -26 + i * 50, 10 + i * 3, 't3-boat', i)).join('') : ''); }
    case 'balloon': { const a = s('balloons', x, y); return !a ? '' : (t >= 3 ? M('bal4', -52, -116, 't3-float', 2, { s: .62 }) : '') + (t >= 1 ? M('bal1', -40, -58, 't3-float', 1, { s: .52 }) + M('bal2', 41, -66, 't3-float', 3, { s: .52 }) : '') + a
      + M('bal0', 0, -40, 't3-float', 0, { s: 1.12 }) + (t >= 2 ? M('bal3', 62, -128, 't3-taxi', 0, { s: .56 }) : ''); }
    case 'stage': { const a = stack('stage', t, x, y); return !a ? '' : a + (t >= 3 ? at('bus', -58, 19) : ''); }
    case 'rink': { const a = stack('rink', t, x, y); return !a ? '' : a + flags(ropePts(x - 82, x + 82, 60, -14, -46, 8).map(q => [q[0], q[1] + y])) + (t >= 3 ? `<g transform="translate(${x} ${r1(y - 58)})">${s('disco')}<path class="t3-glint" d="M0-7Q1-1 7 0Q1 1 0 7Q-1 1-7 0Q-1-1 0-7z"/></g>` : ''); }
    case 'statue': return s(has('statue.' + p.hood) ? 'statue.' + p.hood : 'statue.bear', x, y);
    case 'pond': { const a = s('pond', x, y); return !a ? '' : a + M('duck2', 30, -17, 't3-bob', 2) + M('duck0', -8, -10, 't3-bob', 0) + M('duck1', 36, -5, 't3-bob', 1); }
    case 'clock': { const a = s('clock', x, y); return !a ? '' : a + M('hand.h', 0, up(110, 5), 't3-hh', 0) + M('hand.m', 0, up(110, 5), 't3-hm', 0); }
    case 'fireworks': { const a = s('fwtower', x, y); return !a ? '' : (p.mini ? '' : [[-40, -212], [32, -198], [-4, -226]].map((q, i) => M('burst' + (i * 2 + 1) % 6, q[0], q[1], 't3-fw', i)).join('')) + a; }
    case 'treehouse': return s('treehouse', x, y);
    case 'lamps': return s('lamp', x, y);
    case 'benches': return s('bench', x, y);
    case 'paint': return s('paintpot', x, y);
    case 'bunting': return has('flag0') ? bunting(x - 66, x + 66, y - 52, 14) : '';
    case 'stall': { let a = s('stall', x, y); if (!a) return ''; const L = (p.souv || []).slice(0, 12);
      L.forEach((id, i) => { const ix = r1(x - 55 + (i % 6) * 22), iy = r1(y - (i < 6 ? 92 : 65));   // the souvenirs are ICONS' objects (100x100 box)
        a += hasSpr('icons2.s_' + id) ? spr('icons2.s_' + id, { x: ix - 50, y: iy - 97, ox: 50, oy: 97, s: .2 }) : `<g transform="translate(${r1(ix - 10)} ${r1(iy - 20)}) scale(.84)">${p.souvArt?.[id] || ''}</g>`; });
      return a + `<text x="${x}" y="${y - 126.6}" text-anchor="middle" class="stall-t">SOUVENIRS</text><text x="${x}" y="${y - 12}" text-anchor="middle" class="stall-n">${L.length} from the Tour</text>`; }
    case 'generic': return s('cottage', x, y);
  }
  return '';
}
export function bunting(x0, x1, y, sag = 18) {
  if (!has('flag0')) return '';
  const n = Math.max(5, Math.round((x1 - x0) / 21)), f = [];
  for (let i = 0; i < n; i++) { const k = (i + .5) / n; f.push([x0 + k * (x1 - x0), y + Math.sin(Math.PI * k) * sag]); }
  if (BB) BB = [Math.min(BB[0], x0), Math.min(BB[1], y), Math.max(BB[2], x1), Math.max(BB[3], y + sag + 16)];
  return flags(f, `<path class="t3-rope" d="M${r1(x0)},${y} Q${r1((x0 + x1) / 2)},${r1(y + sag * 2)} ${r1(x1)},${y}"/>`);
}
export function party(W, front) {
  if (!has('lant0')) return '';
  let o = '<g class="party-deco" aria-hidden="true">';
  for (let x = 0; x < W; x += 230) o += cull(x, x + 230, bunting(x, Math.min(W, x + 230), 14 + (x / 230 % 2) * 10, 16));
  for (let x = -60, i = 1; x < W; x += 120, i++) { const y = k => front - 130 + (k % 2) * 8, y0 = y(i), y1 = y(i + 1); o += cull(x, x + 120, `<path d="M${x} ${y0}Q${x + 60} ${(y0 + y1) / 2 + 12} ${x + 120} ${y1}" fill="none" stroke="#5a4468" stroke-width="1.6"/>`); }
  for (let x = 60, i = 0; x < W - 30; x += 120, i++) o += cull(x - 16, x + 16, mv('lant' + (i * 2 + 1) % 6, x, front - 112 + (i % 2) * 8, 't3-bob', i % 5));
  for (let x = 120, k = 0; x < W - 60; x += 260, k++) o += cull(x - 30, x + 30, mv('burst' + (k * 2 + 3) % 6, x, 40 + (k % 3) * 18, 't3-fw', k % 3, { s: 1.2 }));
  return o + '</g>';
}
export const sign = (x, y, w, sel) => { const b = [100, 140, 186].reduce((a, c) => (Math.abs(c - w) < Math.abs(a - w) ? c : a)); return s(`sign${b}${sel && has('sign' + b + 's') ? 's' : ''}`, x, y, { sx: w / b, s: 1 }); };
const cull = (a, b, g, cls = '') => (g ? `<g class="cull ${cls}" data-x0="${r1(a)}" data-x1="${r1(b)}">${g}</g>` : '');
export const hashN = (a, b) => { let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };
// sky, hills and ground for a town W wide; the pieces go under the buildings
export function sky(W, TH, G) {
  const n = Math.ceil(W / PER), night = mode === 'night';
  let o = `<rect class="t3-sky" width="${W}" height="${TH}" fill="url(#tsky)"/>`;
  if (night) for (let i = 0; i < W / 46; i++) o += s('star', r1(hashN(i, 3) % W), 10 + hashN(i, 5) % 110, { s: .35 + (hashN(i, 9) % 6) * .1, op: .55 + (hashN(i, 8) % 5) * .1 });
  o += `<circle class="t3-halo" cx="${W - 92}" cy="66" r="${night ? 74 : 84}" fill="url(#thalo)"/>` + s(night ? 'moon' : 'sun', W - 92, 66, { s: night ? 1 : .92 });
  for (let i = 0, m = Math.max(2, Math.round(W / 260)); i < m; i++) { const cx = 70 + i * (W - 120) / Math.max(1, m - 1) + (hashN(i, 9) % 60) - 30; o += cull(cx - 90, cx + 90, mv('cloud' + hashN(i, 2) % 3, cx, 34 + hashN(i, 4) % 50, `cloud c${1 + i % 2}`, i, { s: .8 + (hashN(i, 6) % 4) * .1, op: night ? .8 : 1 })); }
  for (let i = 0; i < n; i++) o += cull(i * PER - 6, i * PER + 646, s('hills', i * PER, G), 'still');
  return o;
}
export function ground(W, G) { let o = ''; for (let i = 0; i < Math.ceil(W / PER); i++) o += cull(i * PER - 6, i * PER + 646, s('ground', i * PER, G), 'still'); return o; }
// trees and bushes where nothing stands: taken = [[x0, x1], …]
export function trees(W, y, taken, seed) {
  let o = '';
  for (let x = 24, i = 0; x < W - 10; i++) {
    const h = hashN(i, seed), big = h % 5 < 3, n = big ? 'tree' + (h >> 4) % 5 : 'bush' + (h >> 4) % 2, w = big ? 26 : 16;
    if (!taken.some(q => x + w > q[0] && x - w < q[1])) o += cull(x - 40, x + 40, s(n, r1(x), r1(y - (h >> 8) % 7), { s: .86 + (h >> 11) % 5 * .06 }), 'still');
    x += 42 + (h >> 6) % 40;
  }
  return o;
}
export function meadow(W, y, taken) {
  let o = '';
  for (let x = 18, i = 0; x < W - 10; i++) { const h = hashN(i, 77), n = ['bush0', 'fl' + h % 6, 'rock', 'bush1', 'fl' + (h >> 3) % 6, 'fl' + (h >> 5) % 6][(h >> 9) % 6];
    if (!taken.some(q => x + 18 > q[0] && x - 18 < q[1])) o += s(n, r1(x), r1(y + (h >> 7) % 40), { s: .9 }); x += 40 + (h >> 4) % 46; }
  return o;
}
// the light a lamp or a lit building throws on the ground, and the halo round a lamp's head (evening and night only)
export const lampPool = (x, y, rx = 74, ry = 19) => (mode === 'day' ? '' : `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="url(#tpool)"/>`);
export const lampHalo = (x, y, r = 46) => (mode === 'day' ? '' : `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="url(#tlamp)"/>`);
const GLOWS = { houses: 1, bakery: .8, circus: .7, carousel: 1.05, stage: 1, bridge: .8, balloon: .7, clock: .8, treehouse: .5, stall: .8, ferris: .7, square: 1, bandstand: .9 }, NEEDS = { square: 1, bandstand: 3, ferris: 1 };
export const glowFloor = (kind, x, y, w, tier = 0) => (GLOWS[kind] && tier >= (NEEDS[kind] || 0) ? lampPool(x, y + 8, w * .6 * GLOWS[kind], 20) : '');
// a building that can be built next: its drawing
export const plan = (kind, x, y) => s('g.' + (kind === 'balloon' ? 'balloons' : kind), x, y, { dark: true });
export const item = s;
export const defs = () => `<radialGradient id="thalo"><stop offset="0" stop-color="${mode === 'night' ? '#cfd8ff' : mode === 'eve' ? '#ffd08a' : '#fff6d0'}" stop-opacity="${mode === 'night' ? .5 : .8}"/><stop offset="1" stop-color="${mode === 'night' ? '#cfd8ff' : '#fff6d0'}" stop-opacity="0"/></radialGradient><linearGradient id="tbeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".42"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient><radialGradient id="tlamp"><stop offset="0" stop-color="#ffdf9a" stop-opacity="${mode === 'night' ? .62 : .42}"/><stop offset=".35" stop-color="#ffc25a" stop-opacity="${mode === 'night' ? .26 : .16}"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient><radialGradient id="tpool"><stop offset="0" stop-color="#ffcf78" stop-opacity="${mode === 'night' ? .85 : .5}"/><stop offset=".45" stop-color="#ffb648" stop-opacity="${mode === 'night' ? .4 : .22}"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient>`;
// small picture for a card: framed by what is really in it
export function mini(kind, p, cls) {
  BB = [1e9, 1e9, -1e9, -1e9]; let a = '', b; const was = sprCut(true); try { a = art(kind, 0, 0, { ...p, mini: true }); b = BB; } finally { BB = null; sprCut(was); }
  if (!a || b[2] < b[0]) return '';
  const px = (b[2] - b[0]) * .04, py = (b[3] - b[1]) * .04;
  return `<svg class="${cls} tmini m3d" viewBox="${r1(b[0] - px)} ${r1(b[1] - py)} ${r1(b[2] - b[0] + px * 2)} ${r1(b[3] - b[1] + py * 2)}" aria-hidden="true">${a}</svg>`;
}

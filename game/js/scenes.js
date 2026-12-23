// scenes.js – the rendered scenery around the game (art/scenes): the home landscape, the backdrop behind each chapter and
// Tour region, the 3D lettering, the stage, the pads and stones of the level map.
// One fixed layer behind all screens (sceneLayer) holds the current picture, so it survives screen changes and fades over.
// Every function gives '' / null when its picture is not there yet: ui.js then keeps the drawn version.
import { hasSpr, loadPack, onPacks, sprRaw, spr, sprSvg } from './sprites.js';
const url = f => new URL('../img/' + f, import.meta.url).href;
const CH = { 1: 'meadow', 2: 'garden', 3: 'circus', 4: 'night', 5: 'rocks', 6: 'crates', 7: 'oldtown', 8: 'circus', 9: 'road', 10: 'shapes', 11: 'snow' };
const RG = { seaside: 'seaside', orchard: 'orchard', mountains: 'mountains', oldtown: 'oldtown', frost: 'snow', meadows: 'meadow' };
// [sky top, sky at the horizon, ground] – the same two sky colours are painted behind the hills by art/scenes/post.py
const COL = {
  meadow: ['#a9dcf7', '#e6f6ee', '#8fd67c'], garden: ['#b4e0f7', '#fdeef0', '#94d884'], circus: ['#b7dcfa', '#fff0d8', '#9ad67e'], night: ['#8f9be6', '#cfc4f4', '#7a8edb'],
  rocks: ['#bfe0f5', '#ffe9d2', '#ecc79a'], crates: ['#b5dff5', '#f6f3dc', '#a9d687'], oldtown: ['#b9dcf6', '#ffe9d6', '#b6d892'], road: ['#aedcf6', '#f3f5dc', '#9fdb85'],
  shapes: ['#c6d8fb', '#eee9fb', '#9ad6e4'], snow: ['#b6d6f5', '#eaf4fd', '#e6f1fd'], seaside: ['#a4dcf9', '#def5fa', '#f8dfb0'], orchard: ['#b0e0f5', '#f7f6d8', '#9ad87a'], mountains: ['#b3d4f7', '#eaeefc', '#92d488'],
};
export const chScene = (id, winter) => (winter ? 'snow' : CH[id] || 'meadow');
export const regionScene = id => RG[id] || 'seaside';
export const levelScene = (level, regionId, winter) => (!level ? 'meadow' : level.tour ? regionScene(regionId) : winter ? 'snow' : CH[level.chapter] || 'meadow');
const vars = t => { const c = COL[t] || COL.meadow; return `--s1:${c[0]};--s2:${c[1]};--g:${c[2]}`; };
export const groundOf = t => (COL[t] || COL.meadow)[2];
const bad = new Set();
// a picture of the place, cropped by its box (cards, banners): fades in over its own sky and ground colours
export const scenePic = (t, cls = '') => (bad.has(t) ? '' : `<sc-pic class="sc-pic ${cls}" style="${vars(t)}" data-t="${t}" aria-hidden="true"></sc-pic>`);
// ── memory ── a place is 1500 x 750: 4.3 MB unpacked, and the browser keeps what an <img> has unpacked. So only the part that shows is
// put on a canvas (cards: at half size, and only while they are near the screen). Anything missing for that: the <img>, as before.
const CROP = typeof createImageBitmap === 'function' && typeof fetch === 'function';
// f: share of the width that shows (middle); k: size. -> true when the picture is in el
async function putPic(el, t, f = 1, k = 1, alive = () => true) {
  let cv = null;
  if (CROP) try {
    cv = await Promise.race([(async () => {
      const r = await fetch(url(`b-${t}.webp`)); if (r.status === 404) return 404; if (!r.ok) throw 0;
      const w = Math.min(1500, Math.ceil(1500 * f / 2) * 2), b = await createImageBitmap(await r.blob(), (1500 - w) / 2, 0, w, 750, k < 1 ? { resizeWidth: Math.round(w * k), resizeHeight: Math.round(750 * k), resizeQuality: 'medium' } : {});
      const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('bitmaprenderer'); if (g && g.transferFromImageBitmap) g.transferFromImageBitmap(b); else { c.getContext('2d').drawImage(b, 0, 0); b.close(); }
      return c; })(), new Promise((_, no) => setTimeout(no, 9000))]);
  } catch (e) { cv = null; }
  if (cv === 404) return false; if (!alive()) return true;
  if (cv) { if (f < 1) cv.style.cssText = `width:calc(var(--ih)*${2 * cv.width / 1500 / k});margin-left:calc(var(--ih)*${-cv.width / 1500 / k})`; el.prepend(cv); requestAnimationFrame(() => cv.classList.add('on')); return true; }
  const i = new Image(); i.alt = ''; i.decoding = 'async'; const p = new Promise(r => { i.onload = () => { i.classList.add('on'); r(true); }; i.onerror = () => { i.remove(); r(false); }; }); i.src = url(`b-${t}.webp`); el.prepend(i); return p;
}
// The whole backdrop of a level as ONE opaque picture: sky, place and veil painted together (LAG: three see-through layers of screen size
// cost the phone's GPU three blends in every frame, and 33 MB). -> true when it is in, 404 without a picture, false: the layers are used
const OFF = typeof OffscreenCanvas === 'function';
async function paintPlace(el, t, alive) {
  if (!OFF || !CROP) return false;
  const w = innerWidth, h = innerHeight, dark = isDark(), quiet = el.classList.contains('quiet'), n = el.n = (el.n | 0) + 1, ok = () => alive() && el.n === n;
  try {
    const cv = await Promise.race([(async () => {
      const r = await fetch(url(`b-${t}.webp`)); if (r.status === 404) return 404; if (!r.ok) throw 0;
      const ih = Math.max(h * (w > h ? 1 : .56), w / 2), sw = Math.min(1500, Math.ceil(1500 * w / (2 * ih) / 2) * 2), im = await createImageBitmap(await r.blob(), (1500 - sw) / 2, 0, sw, 750);
      if (!ok()) { im.close(); return null; }
      const k = Math.min(devicePixelRatio || 1, 1.5), W = Math.ceil(w * k), H = Math.ceil(h * k), IH = ih * H / h, y0 = H - IH, dw = sw / 1500 * 2 * IH * (W / w) / (H / h);
      const o = new OffscreenCanvas(W, H), g = o.getContext('2d', { alpha: false, willReadFrequently: true }), grad = (a, b, l) => { const q = g.createLinearGradient(0, a, 0, b); for (const [p, c] of l) q.addColorStop(p, c); g.fillStyle = q; }, C = COL[t] || COL.meadow, sky = () => grad(0, H, [[0, C[0]], [.62, C[1]], [.86, C[2]], [1, C[2]]]);
      sky(); g.fillRect(0, 0, W, H);
      // the place fades in from its upper edge: painted on a layer of its own height
      const f = Math.ceil(IH * .22), L = new OffscreenCanvas(W, f), q = L.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = q.imageSmoothingQuality = 'high';
      q.drawImage(im, (W - dw) / 2, 0, dw, IH); q.globalCompositeOperation = 'destination-in'; const m = q.createLinearGradient(0, 0, 0, IH * .22); m.addColorStop(0, '#0000'); m.addColorStop(1, '#000'); q.fillStyle = m; q.fillRect(0, 0, W, f);
      const yf = Math.round(y0); g.save(); g.beginPath(); g.rect(0, yf + f, W, H); g.clip(); g.drawImage(im, (W - dw) / 2, yf, dw, IH + 1); g.restore(); g.drawImage(L, 0, yf); im.close(); L.width = L.height = 0;
      if (quiet) g.fillStyle = dark ? '#1a1420b8' : '#fff8ee73'; else grad(0, H, dark ? [[0, '#1a1420d9'], [.24, '#1a1420c4'], [.46, '#1a14208f'], [.8, '#1a142099'], [1, '#1a1420c9']] : [[0, '#fff8eeb8'], [.24, '#fff8ee80'], [.46, '#fff8ee14'], [.8, '#fff8ee1f'], [1, '#fff8ee8c']]);
      g.fillRect(0, 0, W, H);
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'one'; const x = c.getContext('bitmaprenderer', { alpha: false }); if (!x) throw 0; x.transferFromImageBitmap(o.transferToImageBitmap()); return c; })(), new Promise((_, no) => setTimeout(no, 9000))]);
    if (cv === 404) return 404; if (!cv || !ok()) return true;
    const old = [...el.querySelectorAll('canvas')]; el.append(cv); void cv.offsetWidth; cv.classList.add('on');
    setTimeout(() => { for (const c of old) { c.remove(); c.width = c.height = 1; } if (el.n === n) el.classList.add('flat'); }, still() ? 60 : 660); return true;
  } catch (e) { return false; }
}
const wipe = el => { for (const c of el.querySelectorAll('canvas')) { c.remove(); c.width = c.height = 1; } };
if (typeof customElements !== 'undefined' && !customElements.get('sc-pic')) {
  const near = typeof IntersectionObserver === 'function' ? new IntersectionObserver(l => { for (const e of l) e.target.show(e.isIntersecting); }, { rootMargin: '250px 0px' }) : null;
  customElements.define('sc-pic', class extends HTMLElement {
    connectedCallback() { near ? near.observe(this) : this.show(true); }
    disconnectedCallback() { near?.unobserve(this); this.show(false); }
    show(on) { if (on === !!this.on) return; this.on = on; const n = this.n = (this.n | 0) + 1; if (on && !this.querySelector('img')) putPic(this, this.dataset.t, 1, .5, () => this.on && this.n === n); else if (!on) wipe(this); }
  });
}

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme:dark)') : { matches: false };
export const isDark = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && mq.matches); };
const still = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } };

// phones held upright see the middle 48 % only: a cut-out of that
export const homePic = dark => `home-${dark ? 'dark' : 'light'}${innerWidth <= 480 ? '-p' : ''}.webp`;
export function sceneLayer(root) {
  const el = document.createElement('div'); el.className = 'sc-layer'; el.setAttribute('aria-hidden', 'true'); root.prepend(el);
  let key = null, node = null, ro = null, wide = 0;
  // turned or resized: more of the place shows, so it is cut again
  addEventListener('resize', () => { const t = key?.startsWith('p-') && key.slice(2); if (t && node.one) { clearTimeout(node.rt); node.rt = setTimeout(() => node?.one?.(), 160); } else if (t && innerWidth > wide * 1.08) { const q = node.classList.contains('quiet'); key = ''; api.place(t, q); } else if (key?.startsWith('home')) api.again?.(); });
  const swap = (k, make) => {
    if (k === key) return node; key = k; const old = node; node = make ? make() : null;
    if (node) { el.appendChild(node); void node.offsetWidth; node.classList.add('in'); }
    if (old) { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => { old.remove(); wipe(old); }, still() ? 60 : 520); }
    return node;
  };
  const div = (cls, html, sty = '') => { const d = document.createElement('div'); d.className = cls; d.style.cssText = sty; d.innerHTML = html; return d; };
  const pic = (d, src, onbad) => { const i = d.querySelector('img'); i.onload = () => i.classList.add('on'); i.onerror = onbad; if (i.src !== src) i.src = src; if (i.complete && i.naturalWidth) i.classList.add('on'); };
  function clouds() {
    if (!hasSpr('logo.c1')) return '';
    return [['c1', 1], ['c2', 2], ['c1', 3], ['c2', 4], ['c1', 5]].map(([n, i]) => `<span class="sh-cloud k${i}">${sprSvg('logo.' + n)}</span>`).join('');
  }
  const fillHome = d => { d.querySelector('.sh-clouds').innerHTML = clouds(); d.querySelector('.sh-moon').innerHTML = sprSvg('logo.moon'); for (const c of d.querySelectorAll('.sh-corner')) c.innerHTML = sprSvg('scenes.corner'); };
  onPacks(p => { if ((p === 'logo' || p === 'scenes') && key?.startsWith('home') && node) fillHome(node); });
  const api = {
    // the home screen: sky, sun or moon, drifting clouds and the landscape; hero = the element whose lower edge is the stage
    home(hero, onFail) {
      const dark = isDark(), k = 'home' + (dark ? 'D' : 'L');
      const d = swap(k, () => { const e = div('sc-home' + (dark ? ' dark' : ''), `<div class="sh-sun"></div><div class="sh-stars">${Array.from({ length: 34 }, (_, i) => `<i style="left:${(i * 61.8) % 100}%;top:${(i * 37.7) % 96}%;--d:${-(i * 7 % 40) / 10}s;--z:${1.6 + (i * 5 % 3) * .7}px"></i>`).join('')}</div><div class="sh-moon"></div><div class="sh-clouds"></div><div class="sh-lawn"></div><div class="sh-corner"></div><div class="sh-corner r"></div><img class="sh-land" alt="" decoding="async" fetchpriority="high">`);
        fillHome(e); return e; });
      pic(d, url(homePic(dark)), () => { api.none(); onFail?.(); });
      const place = () => { if (!hero.isConnected || key !== k) return; const r = hero.getBoundingClientRect(); let y = r.bottom + (getComputedStyle(hero).position === 'sticky' ? 0 : scrollY); if (hero.closest('.is-entering')) y = hero.offsetTop + hero.offsetHeight; d.style.setProperty('--hy', Math.round(y) + 'px'); };
      place(); ro?.disconnect(); if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(place); ro.observe(hero); ro.observe(root); }
      api.again = () => { if (hero.isConnected && key?.startsWith('home')) api.home(hero, onFail); };
    },
    // the place of a level (behind intro, game and result); quiet: more veil, for screens with a lot of text
    place(t, quiet) {
      if (bad.has(t)) return api.none();
      const d = swap('p-' + t, () => { const e = div('sc-place t-' + t, '', vars(t)), ih = Math.max(innerHeight * (innerWidth > innerHeight ? 1 : .56), innerWidth / 2);
        const here = () => e.isConnected && !e.classList.contains('out'); if (quiet) e.classList.add('quiet'); wide = innerWidth;
        e.one = () => paintPlace(e, t, here); e.one().then(r => r === 404 ? false : r || (e.one = null, putPic(e, t, Math.min(1, innerWidth / (2 * ih) * 1.12), 1, here))).then(ok => { if (!ok) { bad.add(t); if (key === 'p-' + t) api.none(); } }); return e; });
      if (d && d.classList.contains('quiet') !== !!quiet) { d.classList.toggle('quiet', !!quiet); d.one?.(); } root.classList.add('sc-on');
    },
    none() { swap(null, null); root.classList.remove('sc-on'); },
    get on() { return key; },
  };
  const re = () => { api.again?.(); if (key?.startsWith('p-')) node?.one?.(); };
  try { mq.addEventListener('change', re); new MutationObserver(re).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}
  return api;
}
// fetch a backdrop before it is needed (idle)
export function warmScene(t) { if (!t || bad.has(t)) return; const go = () => { if (CROP) fetch(url(`b-${t}.webp`)).then(r => r.blob()).catch(() => {}); else { const i = new Image(); i.decoding = 'async'; i.src = url(`b-${t}.webp`); } }; if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1200); }

// ── 3D lettering ──
export const logo3d = () => (!hasSpr('logo.0') ? '' : `<svg class="logo-svg logo3" viewBox="0 0 360 184" aria-hidden="true" focusable="false">${[6, 7, 8, 9, 10, 0, 1, 2, 3, 4, 5].map(i => `<g class="l3" style="--i:${i}">${spr('logo.' + i)}</g>`).join('')}</svg>`);
export const perfect3d = () => (!hasSpr('scenes.p0') ? '' : `<svg class="logo-letters l3w" viewBox="0 0 320 84" aria-hidden="true" focusable="false">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<g class="l3" style="--i:${i}">${spr('scenes.p' + i)}</g>`).join('')}</svg>`);
export const stage3d = () => spr('logo.stage');
export const plaza3d = winter => { const p = spr(winter && hasSpr('scenes.plazaw') ? 'scenes.plazaw' : 'scenes.plaza'); return p && spr('logo.c1', { x: 40, y: -30, s: .5 }) + spr('logo.c2', { x: 250, y: -22, s: .42 }) + p; };
export const flag3d = (kind, x, y, s) => (hasSpr('scenes.f.' + kind) ? spr('scenes.f.' + kind, { x: x - 30, y: y - 90, s, ox: 30, oy: 90 }) : '');
export const sign3d = () => sprSvg('scenes.sign', 'sc-sign');

// ── level map: pads and stepping stones as CSS backgrounds (one small rule per sprite, so a pack that arrives late just appears) ──
function sheet(p) {
  if (p !== 'scenes' || document.getElementById('sc-sprites')) return;
  let css = '';
  for (const n of ['n.open', 'n.done', 'n.cur', 'n.lock', 'n.hopen', 'n.hdone', 'n.hcur', 'n.hlock', 'n.gold', 'n.ice', 's.on', 's.off']) {
    const q = sprRaw('scenes.' + n); if (!q) return; const [x, y, w, h] = q.r;
    css += `.map3d .land .levels .sp-${n.replace('.', '-')}{background:url("${q.a}") ${(x / (q.W - w) * 100).toFixed(3)}% ${(y / (q.H - h) * 100).toFixed(3)}%/${(q.W / w * 100).toFixed(2)}% ${(q.H / h * 100).toFixed(2)}% no-repeat!important}\n`;
  }
  const s = document.createElement('style'); s.id = 'sc-sprites'; s.textContent = css; document.head.appendChild(s); document.documentElement.classList.add('map3d');
}
onPacks(sheet);
export const loadScenes = () => loadPack('scenes');
export const loadLogo = () => loadPack('logo');
// where the pads of a chapter stand: a road that runs right, turns and comes back. x in %, y in px (centre of the pad)
const ROW = 116, TOP = 44;
export function roadFor(n) {
  const rows = n <= 4 ? [n] : n === 5 ? [3, 2] : n <= 6 ? [3, 3] : (() => { const r = []; for (let k = n; k > 0; k -= 4) r.push(Math.min(4, k)); return r; })();
  const P = []; rows.forEach((c, r) => { for (let i = 0; i < c; i++) { const X = c === 2 ? [68, 32] : c === 1 ? [50] : c === 4 ? [13, 38, 63, 87.5] : [17, 50, 83]; let x = X[Math.min(i, X.length - 1)]; if (r % 2 && c > 2) x = 100 - x; P.push({ x, y: TOP + r * ROW + (i % 2 ? 14 : 0) + (r % 2 && c === 2 ? 6 : 0), r }); } });
  const S = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], turn = a.r !== b.r, side = a.x > 50 ? 1 : -1, K = turn ? 5 : 4;
    for (let k = 1; k < K; k++) { const t = turn ? .12 + .76 * k / K : .16 + .68 * k / K, e = Math.sin(Math.PI * t); S.push({ x: a.x + (b.x - a.x) * (turn ? t * t : t) + (turn ? side * 13 * e : 0), y: a.y + (b.y - a.y) * t + (turn ? 0 : 7 * e), to: i + 1 }); }
  }
  return { P, S, w: Math.max(...rows) === 4 ? 25 : 33, h: TOP + (rows.length - 1) * ROW + 78 };
}

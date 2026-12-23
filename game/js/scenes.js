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
export const scenePic = (t, cls = '', lazy = true) => (bad.has(t) ? '' : `<span class="sc-pic ${cls}" style="${vars(t)}" aria-hidden="true"><img src="${url(`b-${t}.webp`)}" alt="" ${lazy ? 'loading="lazy"' : ''} decoding="async"></span>`);
if (typeof document !== 'undefined') for (const ev of ['load', 'error']) document.addEventListener(ev, e => { const i = e.target; if (i?.parentElement?.classList?.contains('sc-pic')) { if (ev === 'load') i.classList.add('on'); else i.remove(); } }, true);

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme:dark)') : { matches: false };
export const isDark = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && mq.matches); };
const still = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } };

export function sceneLayer(root) {
  const el = document.createElement('div'); el.className = 'sc-layer'; el.setAttribute('aria-hidden', 'true'); root.prepend(el);
  let key = null, node = null, ro = null;
  const swap = (k, make) => {
    if (k === key) return node; key = k; const old = node; node = make ? make() : null;
    if (node) { el.appendChild(node); void node.offsetWidth; node.classList.add('in'); }
    if (old) { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), still() ? 60 : 520); }
    return node;
  };
  const div = (cls, html, sty = '') => { const d = document.createElement('div'); d.className = cls; d.style.cssText = sty; d.innerHTML = html; return d; };
  // the same picture object is kept (not its unpacked form): otherwise every visit makes the browser unpack a copy of its own
  const held = new Map(), hold = u => { if (!held.has(u)) { const i = new Image(); i.src = u; held.set(u, i); } };
  const pic = (d, src, onbad) => { hold(src); const i = d.querySelector('img'); i.onload = () => i.classList.add('on'); i.onerror = onbad; i.src = src; if (i.complete && i.naturalWidth) i.classList.add('on'); };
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
      pic(d, url(dark ? 'home-dark.webp' : 'home-light.webp'), () => { api.none(); onFail?.(); });
      const place = () => { if (!hero.isConnected || key !== k) return; const r = hero.getBoundingClientRect(); let y = r.bottom + (getComputedStyle(hero).position === 'sticky' ? 0 : scrollY); if (hero.closest('.is-entering')) y = hero.offsetTop + hero.offsetHeight; d.style.setProperty('--hy', Math.round(y) + 'px'); };
      place(); ro?.disconnect(); if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(place); ro.observe(hero); ro.observe(root); }
      api.again = () => { if (hero.isConnected && key?.startsWith('home')) api.home(hero, onFail); };
    },
    // the place of a level (behind intro, game and result); quiet: more veil, for screens with a lot of text
    place(t, quiet) {
      if (bad.has(t)) return api.none();
      const d = swap('p-' + t, () => { const e = div('sc-place t-' + t, '<img alt="" decoding="async">', vars(t)); pic(e, url(`b-${t}.webp`), () => { bad.add(t); if (key === 'p-' + t) api.none(); }); return e; });
      d?.classList.toggle('quiet', !!quiet); root.classList.add('sc-on');
    },
    none() { swap(null, null); root.classList.remove('sc-on'); },
    get on() { return key; },
  };
  const re = () => api.again?.();
  try { mq.addEventListener('change', re); new MutationObserver(re).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}
  return api;
}
// fetch a backdrop before it is needed (idle)
export function warmScene(t) { if (!t || bad.has(t)) return; const go = () => { const i = new Image(); i.decoding = 'async'; i.src = url(`b-${t}.webp`); }; if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1200); }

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

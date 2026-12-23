// fx.js – effekter over brettet: partikler (canvas), skjermristing, sakte film, snakkebobler, flytende tekst.
//
// export function createFx(boardEl) -> { burst(x,y,color,opts?), stars, sparkle, puff, ring, beam, gather, fly, rise, shake(power,ms),
//   slowmo(factor,ms), bubble(x,y,text,ms), floatText(x,y,html), title(text, sub?, ms?), flash(x,y,color,radius),
//   timeScale(), el, clear(), destroy(), comboList(text, sub?, badge?, {quiet?, ms?}) }
// title: stor tekst midt på brettet (navnet på en superkombo, «Festparade!»). Går i sanntid (ikke sakte film).
// flash: et kort, rundt lysglimt (smellet i en superkombo).
//
// Koordinater er CSS-piksler relativt til øvre venstre hjørne av boardEl.
// Alt drives av én requestAnimationFrame-løkke som bare går når noe er aktivt (ingen søppel når inaktiv).
// Partikler gjenbrukes fra en pool. Sakte film påvirker partikler, flytende tekst og bobler likt.
// slowmo(factor, ms): myk overgang til factor, holdes i ms (sanntid), glir så tilbake til 1. slowmo(1) avslutter mykt.
// shake bruker CSS-egenskapen `translate`, så den ikke krasjer med transform som andre setter på elementet.

import { sprRaw, loadPack } from './sprites.js';
import { Q } from './quality.js';
const STYLE_ID = 'fx-style-v1';
const CSS = `
.fx-layer{position:absolute;inset:0;pointer-events:none;z-index:30;overflow:visible;contain:layout style}
.fx-canvas{position:absolute;pointer-events:none;display:block}
.fx-float{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;text-align:center;font-weight:800;
  font-size:clamp(17px,5.4cqw,28px);line-height:1;color:#fff;text-shadow:0 2px 0 #0009,0 0 10px #0006;will-change:transform,opacity}
.fx-score{font-weight:900;letter-spacing:-.01em;-webkit-text-stroke:.2em color-mix(in srgb,var(--c) 45%,#23121f);paint-order:stroke fill;text-shadow:0 .1em 0 #0005}
.fx-score small{-webkit-text-stroke:0;letter-spacing:0;font-size:max(12px,.5em)!important}
.fx-float small{display:table;margin:.2em auto 0;font-size:.6em;color:#ffd36e;padding:.16em .55em .2em;border-radius:99px;background:#2a1d2ee6;box-shadow:0 0 0 1.5px #f4a72c99;text-shadow:none}
.fx-bubble{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity}
.fx-title{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;text-align:center;font-weight:800;
  font-size:clamp(28px,11cqw,60px);line-height:.95;color:#fff3c4;letter-spacing:.01em;will-change:transform,opacity;
  text-shadow:0 .06em 0 #8a3f00,0 .1em 0 #4a1f00,0 0 .5em #f4a72caa,0 0 1.2em #f4a72c66}
.fx-title small{display:block;font-size:.4em;color:#fff;margin-top:.3em;text-shadow:0 2px 0 #000a,0 0 8px #0008}
.fx-bubble>div{position:relative;background:#fffaf3;color:#2a1d2e;font-weight:700;font-size:clamp(13px,3.9cqw,17px);line-height:1.15;
  padding:.38em .7em .42em;border-radius:1em;white-space:nowrap;box-shadow:0 3px 0 #0000002e,0 6px 14px -6px #0008}
.fx-bubble>div::after{content:"";position:absolute;left:var(--tail,50%);bottom:-.42em;width:.9em;height:.9em;background:#fffaf3;
  transform:translateX(-50%) rotate(45deg);border-radius:0 0 .22em 0;box-shadow:3px 3px 0 -1px #0000001a}
.fx-tag{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;text-align:center;will-change:transform,opacity}
.fx-tag b{display:block;background:linear-gradient(#fffaf0,#ffeec8);color:#3a2542;font-weight:800;font-size:clamp(14px,4.4cqw,20px);line-height:1.1;
  padding:.3em .75em .34em;border-radius:.8em;border:2px solid #f4a72c;box-shadow:0 3px 0 #8a3f0055,0 8px 18px -6px #000a}
.fx-tag i{display:inline-block;font-style:normal;font-weight:800;font-size:clamp(10px,3cqw,13px);letter-spacing:.04em;text-transform:uppercase;
  color:#fff;background:#e0306f;padding:.18em .6em .2em;border-radius:1em;margin-bottom:-.35em;position:relative;z-index:1;box-shadow:0 2px 0 #0004}
.fx-bubble.fx-under>div::after{bottom:auto;top:-.42em;transform:translateX(-50%) rotate(225deg)}
/* pass 7: rundens superkomboer stables i en liste oppe til venstre (2., 3. kombo får ikke egen stor tittel) */
.fx-clist{position:absolute;left:6px;top:6px;display:flex;flex-direction:column;align-items:flex-start;gap:4px;pointer-events:none;z-index:2;contain:layout style}
.fx-ci{display:flex;align-items:baseline;gap:.35em;background:#2a1d2ee8;color:#fff3c4;font-weight:800;font-size:clamp(12px,3.6cqw,17px);line-height:1;
  padding:.32em .7em .36em;border-radius:99px;box-shadow:0 0 0 2px #f4a72c,0 3px 0 #0006;white-space:nowrap;transform-origin:0 50%;will-change:transform,opacity}
.fx-ci small{font-size:.74em;color:#ffd36e}
.fx-ci i{font-style:normal;font-size:.6em;text-transform:uppercase;letter-spacing:.05em;background:#e0306f;color:#fff;padding:.2em .5em;border-radius:99px;align-self:center}
`;

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const easeOut = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const HONEY = '#f4a72c';

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}

export function createFx(boardEl) {
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const st = document.createElement('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st);
  }
  const host = boardEl;
  loadPack('fx');                                      // partiklene (~120 kB); til de er lastet tegnes enkle former
  try { if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; } catch (e) {}

  const layer = document.createElement('div'); layer.className = 'fx-layer';
  const canvas = document.createElement('canvas'); canvas.className = 'fx-canvas';
  layer.appendChild(canvas); host.appendChild(layer);
  const ctx = canvas.getContext('2d');
  // uten partikler er lerretet borte: et synlig canvas koster kompositoren litt i hvert bilde, også når det er tomt
  let shown = false; canvas.style.display = 'none';
  // and a moment later its memory goes back as well (4 MB and its spare buffers)
  let cw = 0, ch = 0, offT = 0;
  const showCv = on => {
    if (on === shown) return; shown = on; canvas.style.display = on ? '' : 'none'; clearTimeout(offT);
    if (!on) offT = setTimeout(() => { if (!shown) canvas.width = canvas.height = 1; }, 1500);
    else if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  };

  // ---------- størrelse ----------
  let W = 300, H = 300, dpr = 1, M = 0;               // M: margin rundt host så partikler kan fly litt utenfor
  function measure() {
    const w = host.clientWidth || 300, h = host.clientHeight || 300;
    const m = Math.round(Math.max(w, h) * 0.22);
    const d = Math.min(Q.fxDpr, window.devicePixelRatio || 1);
    if (w === W && h === H && d === dpr && m === M) return;
    W = w; H = h; dpr = d; M = m;
    canvas.style.left = -M + 'px'; canvas.style.top = -M + 'px';
    canvas.style.width = (W + 2 * M) + 'px'; canvas.style.height = (H + 2 * M) + 'px';
    cw = Math.round((W + 2 * M) * dpr); ch = Math.round((H + 2 * M) * dpr); if (shown) { canvas.width = cw; canvas.height = ch; } else canvas.width = canvas.height = 1;
    dirty = true;
  }
  let ro = null;
  try { ro = new ResizeObserver(() => measure()); ro.observe(host); } catch (e) {}
  // pass 7: effektene måler ikke lenger brettet ved hvert kall (tvungen layout midt i en kaskade) – ResizeObserver
  // holder W/H oppdatert; bare uten den (eller før første måling) leses størrelsen
  let measured = false;
  function sized() { if (!ro || !measured) { measured = true; measure(); } }

  // ---------- tilstand ----------
  const pool = [], parts = [];
  const texts = [];                                    // flytende tekst og bobler (DOM)
  let raf = 0, last = 0, dirty = false, destroyed = false;
  let scale = 1, slowTarget = 1, slowUntil = 0;        // sakte film
  let shakeP = 0, shakeMs = 0, shakeT0 = 0, shakeSeed = 0;

  const unit = () => Math.max(120, Math.min(W, H)) / 400;   // fysikk skaleres med brettets størrelse

  let paused = false, pausedAt = 0;
  function kick() { if (!raf && !destroyed && !paused) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  // pause (menyen): partikler, tekst, risting og sakte film står stille og fortsetter derfra
  function pause(on) {
    on = !!on; if (on === paused || destroyed) return;
    paused = on;
    for (const t of texts) if (t.anim) { try { on ? t.anim.pause() : t.anim.play(); } catch (e) {} }
    if (on) { pausedAt = performance.now(); if (raf) cancelAnimationFrame(raf); raf = 0; }
    else { const d = performance.now() - pausedAt; if (shakeP) shakeT0 += d; if (slowUntil) slowUntil += d; kick(); }
  }

  // ---------- partikler (pass 9: Blender-tegnede figurer fra ett lite atlas, pack «fx») ----------
  // Familier: star (3 bilder, vipper), puff (6 bilder, åpner seg og løser seg opp), ring (4, tynnes ut), twk, glow, sun, beam,
  // ball, chip, ice, flake, note, heart, drop, pebble, parcel. TINT-familiene er hvite og farges én gang per farge i et lite
  // lerret (multiply) som huskes – tegningen er bare drawImage. Er atlaset ikke lastet, tegnes enkle former i stedet.
  const TINT = { star: 3, puff: 6, ring: 4, twk: 1, glow: 1, sun: 1, beam: 1, ball: 1 };
  const PLAIN = { chip: 4, ice: 3, flake: 1, note: 2, heart: 1, drop: 1, pebble: 1, parcel: 1 };
  const WOB = [0, 1, 0, 2];                            // stjernene vipper fra side til side (aldri på høykant: da ligner de papir)
  const BOX = { ring: 104, puff: 40, glow: 80, sun: 160, beam: 120, parcel: 60 };     // enheten «størrelse 1» i sprite-enheter
  const frameName = (f, i) => 'fx.' + f + (f === 'note' ? i + 1 : (TINT[f] || PLAIN[f]) > 1 ? i : '');
  const sheets = new Map(), SHEET_MAX = 64;
  // lyst gulv (lyst tema: krem): hvitt og blekgult forsvinner der. Lys og glimt får mettet farge, og myke ting en svak skygge.
  let day = false;
  const LIGHTS = { glow: 1, sun: 1, beam: 1, twk: 1, ring: 1, star: 1 }, SHADOW = { puff: 1, star: 1, twk: 1, ring: 1, ball: 1, flake: 1 };
  function theme() {
    let d = false;
    try { const t = document.documentElement.dataset.theme; d = t === 'light' || (t !== 'dark' && !window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) {}
    if (d !== day) { day = d; sheets.clear(); }
  }
  const deepC = new Map();
  function deep(c) {
    let q = deepC.get(c); if (q) return q;
    const n = parseInt(c.slice(1), 16), R = n >> 16 & 255, G = n >> 8 & 255, B = n & 255, m = v => clamp(Math.round(255 - (255 - v) * 1.7), 0, 255);
    q = R > 235 && G > 200 ? '#ffab1f' : Math.min(R, G, B) > 128 ? '#' + ((1 << 24) | (m(R) << 16) | (m(G) << 8) | m(B)).toString(16).slice(1) : c;
    deepC.set(c, q); return q;
  }
  function sheet(f, color) {
    if (day && LIGHTS[f]) color = deep(color);
    const key = f + color, had = sheets.get(key);
    if (had) return had;
    const n = TINT[f] || PLAIN[f], rs = [];
    for (let i = 0; i < n; i++) { const q = sprRaw(frameName(f, i)); if (!q) return null; rs.push(q); }
    const k = f === 'sun' ? .6 : 1;
    let w = 0, h = 0; for (const q of rs) { w += Math.ceil(q.r[2] * k) + 8; h = Math.max(h, Math.ceil(q.r[3] * k) + 8); }
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, base = mk(), b = base.getContext('2d'), fr = [];
    let x = 0, cv = base;
    for (const q of rs) { const r = q.r, a = Math.ceil(r[2] * k), e = Math.ceil(r[3] * k); b.drawImage(q.img, r[0], r[1], r[2], r[3], x + 4, 4, a, e); const ux = r[6] / a, uy = r[7] / e; fr.push([x, 0, a + 8, e + 8, r[4] - 4 * ux, r[5] - 4 * uy, r[6] + 8 * ux, r[7] + 8 * uy]); x += a + 8; }
    if (color !== '#ffffff') {                            // fargen ganges inn, så klippes det mot originalens form
      cv = mk(); const c = cv.getContext('2d');
      c.drawImage(base, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = color; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; c.drawImage(base, 0, 0);
    }
    if (day && SHADOW[f]) { const o = mk(), c = o.getContext('2d'); c.shadowColor = f === 'puff' || f === 'ball' || f === 'flake' ? '#8a5a4699' : '#7a3c1e80'; c.shadowBlur = 3; c.shadowOffsetY = 1; c.drawImage(cv, 0, 0); cv = o; }
    const s = { cv, fr };
    if (sheets.size >= SHEET_MAX) sheets.delete(sheets.keys().next().value);
    sheets.set(key, s);
    return s;
  }
  // tett på taket (eller en treg telefon): pynten tynnes ut, aldri det som viser hva som skjedde (ringer, lys)
  const MAX = 240;
  let slowAvg = 16, pace = 1;
  const dens = n => { const k = (reducedMotion() ? .4 : 1) * Q.dens * (slowAvg > 26 ? .5 : 1) * (parts.length > MAX * .7 ? .5 : 1); return Math.max(1, Math.round(n * k)); };
  // f: familie · s: bredde i CSS-px · frame: 'life' = bildeboka følger levetiden, 'spin' = tumler, ellers fast bilde
  function add(f, x, y, s, life, o) {
    if (parts.length >= MAX && !(o && o.must)) return null;
    const p = pool.pop() || {};
    p.f = f; p.x = x; p.y = y; p.s = s; p.life = life; p.age = 0; p.vx = p.vy = p.g = p.drag = p.rot = p.vr = p.sway = p.sf = p.sp = p.tw = p.fi = p.spin = 0;
    p.color = '#ffffff'; p.fr = p.fin = p.floor = p.arc = p.b0 = p.swirl = p.bell = p.ease = p.foot = p.path = 0; p.s0 = p.s1 = p.op = p.sx = p.sy = 1; p.fout = .4; p.book = false;
    if (o) Object.assign(p, o);
    parts.push(p);
    return p;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lite = c => { const n = parseInt(String(c).slice(1, 7), 16) || 0xffffff, m = v => Math.round(v + (255 - v) * .5); return '#' + ((1 << 24) | (m(n >> 16 & 255) << 16) | (m(n >> 8 & 255) << 8) | m(n & 255)).toString(16).slice(1); };

  // myke støvpuffer. o: n, size (px), power, angle (0 = opp, grader), spread (grader), up (px/s ekstra opp)
  function puff(x, y, color = '#ffffff', o = {}) {
    if (destroyed) return; sized();
    const u = unit(), n = dens(o.n ?? 5), sz = o.size ?? 22 * u, pw = o.power ?? 1, spr = (o.spread ?? 360) * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (o.angle || 0) * Math.PI / 180 + ((i + rnd(.2, .8)) / n - .5) * spr, v = rnd(60, 150) * u * pw;
      add('puff', x, y, sz * rnd(.7, 1.15), rnd(.38, .62), { vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0) * u, drag: 4.5, g: -30 * u, rot: rnd(0, TAU), vr: rnd(-1.5, 1.5), color, book: true, s0: .55, s1: 1.25, fout: .35, op: .95 });
    }
    kick();
  }
  // runde, tumlende vinylstjerner som spretter ut, bremser og daler (feiring – aldri papir). o: power, angle, spread, size, g, life
  function stars(x, y, colors, n = 10, o = {}) {
    if (destroyed) return; sized();
    const u = unit(), cols = colors && colors.length ? colors : [HONEY], sp = (o.spread ?? 360) * Math.PI / 180; n = dens(n);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (o.angle || 0) * Math.PI / 180 + ((i + rnd(.1, .9)) / n - .5) * sp, v = rnd(170, 420) * u * (o.power ?? 1);
      add('star', x, y, (o.size ?? 27 * u) * rnd(.65, 1.15), (o.life ?? .85) * rnd(.8, 1.2), { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2.6, g: (o.g ?? 420) * u, rot: rnd(-.5, .5), vr: rnd(-3, 3), spin: rnd(5, 11), fi: rnd(0, 6), color: cols[i % cols.length], s0: .3, fin: .06, age: -rnd(0, o.stagger ?? .05) });
    }
    kick();
  }
  // små glimt som blinker; blandet med noen få stjerner når det er mange (samme navn som før)
  function sparkle(x, y, colors, n = 40, o = {}) {
    if (destroyed) return; sized();
    const u = unit(), cols = colors && colors.length ? colors : [HONEY], pw = o.power ?? 1, ns = o.stars ?? (n >= 14 ? Math.round(n * .22) : 0);
    if (ns) stars(x, y, cols, ns, { power: pw * .9 });
    const m = dens((n - ns) * .7);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + rnd(0, .6), v = rnd(120, 460) * u * pw;
      add('twk', x, y, rnd(11, 24) * u, rnd(.55, 1.05), { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.8, g: 50 * u, rot: rnd(-.3, .3), vr: rnd(-1, 1), tw: rnd(9, 17), sp: rnd(0, TAU), color: i % 3 === 0 ? '#fff6c2' : cols[i % cols.length], age: -rnd(0, .08) });
    }
    kick();
  }
  // ett glimt akkurat her (spor etter noe som beveger seg)
  function glint(x, y, color = '#fff6c2', o = {}) {
    if (destroyed) return; sized(); const u = unit();
    add('twk', x, y, (o.size ?? 20 * u), o.life ?? .4, { color, rot: rnd(-.4, .4), vr: rnd(-1.5, 1.5), vx: (o.vx || 0) * u, vy: (o.vy || 0) * u, drag: 2, s0: .2, s1: 1, fin: .05, fout: .28, age: -(o.delay || 0) }); kick();
  }
  function ring(x, y, color = '#ffffff', o = {}) {
    if (destroyed) return; sized(); const u = unit();
    add('ring', x, y, 2 * (o.radius ?? 40 * u), o.life ?? .42, { color, book: true, b0: o.fat ? 0 : o.thin ? 2 : 1, s0: o.from ?? .22, s1: 1, ease: 1, op: o.op ?? .9, fout: .24, must: 1, sy: o.sy ?? 1, age: -(o.delay || 0) }); kick();
  }
  function rays(x, y, color = '#fff6c2', o = {}) {
    if (destroyed || reducedMotion()) return; sized(); const u = unit();
    add('sun', x, y, 2 * (o.radius ?? 190) * u, o.life ?? .9, { color, rot: rnd(0, TAU), vr: o.spin ?? .5, s0: .25, s1: 1, ease: 1, op: o.op ?? .7, bell: 1, must: 1 }); kick();
  }
  function flash(x, y, color = '#fff6c2', radius = 120, o = {}) {
    if (destroyed) return; sized();
    add('glow', x, y, 2.4 * radius * unit(), reducedMotion() ? .25 : .4, { color, s0: .4, s1: 1, ease: 1, op: o.op ?? .95, fout: .36, must: 1 }); kick();
  }
  // lyssøyle: foten står i (x, y), h px høy, w px bred; rot (grader) legger den ned (rad)
  function beam(x, y, w, h, color = '#fff6c2', o = {}) {
    if (destroyed || reducedMotion()) return; sized();
    add('beam', x, y, h, o.life ?? .55, { color, rot: (o.rot || 0) * Math.PI / 180, sx: w / h, foot: o.foot ?? 1, s0: o.from ?? .3, s1: 1, ease: 1, bell: 1, op: o.op ?? .85, must: 1, age: -(o.delay || 0) }); kick();
  }
  // samle seg: glimt trekkes inn mot punktet (oppladning)
  function gather(x, y, colors, n = 12, o = {}) {
    if (destroyed || reducedMotion()) return; sized(); const u = unit(), R = (o.radius ?? 90) * u, ms = (o.ms ?? 400) / 1000; n = dens(n);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-.2, .2), r = R * rnd(.7, 1.1), d = ms * rnd(0, .45);
      add('twk', x, y, rnd(20, 32) * u, ms - d, { path: 1, x0: x + Math.cos(a) * r, y0: y + Math.sin(a) * r, x1: x, y1: y, swirl: .7, color: colors[i % colors.length], s0: .5, s1: .9, fin: .08, fout: .06, age: -d }); }
    kick();
  }
  // en ting flyr i bue fra A til B på ms (note, pakke, hjerte …)
  function fly(f, x0, y0, x1, y1, ms, o = {}) {
    if (destroyed) return; sized(); const u = unit();
    add(f, x0, y0, o.size ?? 24 * u, ms / 1000, { path: 1, x0, y0, x1, y1, arc: (o.arc ?? 40) * u, fr: o.fr || 0, rot: o.rot || 0, vr: o.vr || 0, color: o.color || '#ffffff', s0: o.from ?? .5, s1: 1, fin: .06, fout: o.fout ?? .05, must: 1, age: -(o.delay || 0) / 1000 }); kick();
  }
  // små ting som stiger rolig og vugger (hjerter, noter)
  function rise(f, x, y, n = 3, o = {}) {
    if (destroyed) return; sized(); const u = unit(), cols = o.colors; n = dens(n);
    for (let i = 0; i < n; i++) add(f, x + rnd(-1, 1) * (o.dx ?? 14) * u, y + rnd(-6, 6) * u, (o.size ?? 20 * u) * rnd(.75, 1.1), rnd(.75, 1.1) * (o.life ?? 1), { vx: rnd(-40, 40) * u * (o.power ?? 1), vy: -rnd(90, 170) * u * (o.power ?? 1), drag: 1.2, sway: rnd(-60, 60) * u, sf: rnd(4, 7), sp: rnd(0, TAU), fr: i % 2, rot: rnd(-.25, .25), vr: rnd(-.6, .6), s0: .2, fin: .08, color: cols ? cols[i % cols.length] : '#ffffff', age: -i * (o.step ?? .05) });
    kick();
  }
  function motes(x0, x1, y, colors, n = 30, o = {}) {
    if (destroyed) return; sized(); const u = unit(), cols = colors && colors.length ? colors : [HONEY]; n = dens(n * .7);
    for (let i = 0; i < n; i++) { const st = i % 4 === 0;
      add(st ? 'star' : 'glow', rnd(x0, x1), y - Math.random() * (o.depth ?? 0), (st ? rnd(14, 22) : rnd(18, 34)) * u, rnd(1.2, 2), { vy: -rnd(130, 290) * u * (o.power ?? 1), drag: .5, sway: rnd(-50, 50) * u, sf: rnd(1.5, 3.5), sp: rnd(0, TAU), spin: st ? rnd(3, 6) : 0, color: cols[i % cols.length], fin: .2, op: .95, age: -rnd(0, .6) }); }
    kick();
  }
  // småstein som spretter på gulvet (floor = y i px)
  function pebbles(x, y, n = 4, o = {}) {
    if (destroyed || reducedMotion()) return; sized(); const u = unit(); n = dens(n);
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; add('pebble', x + s * rnd(4, 16) * u, y, rnd(9, 14) * u, rnd(.6, .85), { vx: s * rnd(60, 190) * u, vy: -rnd(170, 330) * u, g: 1150 * u, drag: .4, floor: y, vr: s * rnd(4, 9), rot: rnd(0, 3) }); }
    kick();
  }
  function splinter(f, x, y, n, u, power, grow = 1) {
    n = dens(n);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-.25, .25), v = rnd(140, 380) * u * power;
      add(f, x, y, rnd(16, 34) * u * grow, rnd(.6, .95), { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220 * u * power, g: 1300 * u, drag: 1.2, rot: rnd(0, TAU), vr: rnd(-11, 11), fr: i % PLAIN[f], fout: .25 }); }
  }
  function burst(x, y, color = '#ffffff', o = {}) {
    if (destroyed) return; sized();
    const u = unit(), pw = o.power ?? 1;
    if (o.shape === 'chip' || o.shape === 'ice') { splinter(o.shape, x, y, o.n ?? 12, u, pw); puff(x, y, o.shape === 'ice' ? '#e6f5ff' : '#e9d3b4', { n: 4, power: pw, size: 26 * u }); kick(); return; }
    const R = (o.radius ?? 30) * u * pw, n = o.n ?? 10;
    if (o.ring !== false) ring(x, y, color, { radius: R * 1.15, life: .36 + R / 900 });
    puff(x, y, lite(color), { n: Math.ceil(n * .4), size: clamp(R * .7, 12 * u, 40 * u), power: pw });
    const m = dens(n * .6);
    for (let i = 0; i < m; i++) { const a = i / m * TAU + rnd(-.3, .3), v = rnd(130, 300) * u * pw;
      add('twk', x, y, rnd(11, 18) * u, rnd(.35, .6), { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 4, rot: rnd(-.3, .3), color: i % 3 === 0 ? '#fff6c2' : color, s0: .5 }); }
    kick();
  }
  // snøpuff: myke snøballer som støver opp og fnugg som daler og vugger ned
  function snow(x, y, n = 14, o = {}) {
    if (destroyed) return; sized(); const u = unit(), pw = o.power ?? 1;
    puff(x, y, '#ffffff', { n: n * .35, size: 26 * u, power: pw * .9, spread: 200 });
    for (let i = dens(n * .4); i > 0; i--) add('ball', x + rnd(-9, 9) * u, y, rnd(7, 13) * u, rnd(.45, .7), { vx: rnd(-130, 130) * u * pw, vy: -rnd(120, 260) * u * pw, g: 800 * u, drag: 1, fout: .2 });
    for (let i = dens(n * .7); i > 0; i--) add('flake', x + rnd(-10, 10) * u, y, rnd(11, 19) * u, rnd(.9, 1.5), { vx: rnd(-110, 110) * u * pw, vy: -rnd(90, 230) * u * pw, g: 160 * u, drag: 3, sway: rnd(-60, 60) * u, sf: rnd(3, 6), sp: rnd(0, TAU), rot: rnd(0, TAU), vr: rnd(-2, 2), age: -rnd(0, .08) });
    kick();
  }

  // ---------- skjermristing ----------
  function shake(power = 6, ms = 320) {
    if (destroyed || reducedMotion()) return;
    if (power * 0.6 < shakeP * Math.max(0, 1 - (performance.now() - shakeT0) / shakeMs)) return;   // sterkere pågår
    shakeP = +power || 6; shakeMs = Math.max(60, +ms || 320); shakeT0 = performance.now(); shakeSeed = Math.random() * 100;
    kick();
  }

  // ---------- sakte film ----------
  function slowmo(factor = 0.6, ms = 900) {
    if (destroyed) return;
    if (reducedMotion()) { slowTarget = 1; scale = 1; return; }
    factor = clamp(+factor || 1, 0.1, 1);
    slowTarget = factor;
    slowUntil = factor >= 1 ? 0 : performance.now() + Math.max(0, +ms || 0);
    kick();
  }
  const timeScale = () => scale;

  // ---------- tekst ----------
  // Flytende tekst holdes inne på brettet og legger seg ikke oppå en annen: den flyttes litt opp/ned eller venter
  // et øyeblikk (forskjøvet i tid). Bobler holdes inne på brettet; når en boble ville gått over kanten øverst, står den
  // under punktet (opts.below) med halen opp. Bobler som ville dekket en annen boble, venter til den er borte.
  const FL_RISE = () => Math.min(64, H * 0.13 + 14);
  function floatRect(t, age) {
    const k = Math.max(0, age) / t.life, y = t.y - easeOut(k) * t.rise;
    return [t.x - t.w / 2, y - t.h / 2, t.x + t.w / 2, y + t.h / 2];
  }
  let lastTalk = 0, dropped = 0;
  // ms til snakkeboblene på brettet er borte (0 = ingen står / venter)
  function talking() { let m = 0; for (const o of texts) if (o.kind === 'bubble') m = Math.max(m, (o.life - o.age) / Math.max(.1, scale)); return Math.round(m * 1000); }
  const hit = (a, b, m = 3) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
  function addText(el, x, y, kind, ms, opts = {}) {
    layer.appendChild(el);
    const t = { el, x, y, kind, age: 0, life: ms / 1000, w: 0 };
    if (kind === 'float') {
      const w = el.offsetWidth || 60, h = el.offsetHeight || 24, rise = FL_RISE();
      t.w = w; t.h = h; t.rise = rise;
      const fit = (yy) => clamp(yy, 4 + h / 2 + rise, H - 4 - h / 2);
      t.x = w + 8 >= W ? W / 2 : clamp(x, w / 2 + 4, W - w / 2 - 4);
      const others = texts.filter(o => o.kind === 'float');
      const wallTs = texts.filter(o => o.kind === 'bubble' && o.rect && o.age < o.life - .2), walls = wallTs.map(o => o.rect);   // bobler står stille
      const y0 = fit(y), step = h + 4;
      let best = null;
      search: for (const delay of [0, 0.16, 0.32, 0.5, 0.7]) {
        for (const dy of [0, step, -step, 2 * step, -2 * step]) {
          const cand = { ...t, y: fit(y0 + dy) };
          let ok = true;
          for (const wr of walls) for (const tau of [0, 0.3, 0.6, 0.9]) if (hit(floatRect(cand, tau), wr)) ok = false;
          if (ok) for (const o of others) {
            for (const tau of [0, 0.12, 0.3, 0.55, 0.85]) {
              if (o.age + delay + tau >= o.life) break;
              if (hit(floatRect(cand, tau), floatRect(o, o.age + delay + tau))) { ok = false; break; }
            }
            if (!ok) break;
          }
          if (ok) { best = { y: cand.y, delay }; break search; }
        }
      }
      t.y = best ? best.y : y0;
      if (best && best.delay) t.age = -best.delay;
      // ingen ledig plass: poengene er viktigere enn pratet – bobler i veien blekner raskt bort
      if (!best) for (const o of wallTs) {
        if (![0, 0.3, 0.6, 0.9].some(tau => hit(floatRect(t, tau), o.rect))) continue;
        if (o.age < 0) { o.life = 0; o.age = 0; }                        // ikke vist ennå: dropp den
        else {
          if (o.life - o.age > 0.15) { o.fade = 0.15; o.life = o.age + 0.15; }
          t.age = Math.min(t.age, -(o.life - o.age));                      // poengene kommer når boblen er borte
        }
        o.rect = null;
      }
    }
    if (kind === 'bubble') {
      // hold boblen innenfor brettet vannrett; halen peker fortsatt på x
      const bw = el.firstChild.offsetWidth || 80, bh = el.firstChild.offsetHeight || 30;
      const left = bw + 8 >= W ? (W - bw) / 2 : clamp(x - bw / 2, 4, W - bw - 4);
      t.left = left; t.tail = clamp(x - left, 12, bw - 12);
      el.firstChild.style.setProperty('--tail', t.tail + 'px');
      t.bh = bh;
      t.under = false;
      if (y - bh - 9 - 8 < 2) {
        if (opts.below != null) { t.under = true; t.y = opts.below; el.classList.add('fx-under'); }
        else t.y = bh + 9 + 8 + 2;
      }
      if (t.under && t.y + 9 + bh > H - 2) t.y = H - 2 - 9 - bh;
      // ikke oppå en annen boble: vent til den er på vei ut
      const top = t.under ? t.y + 9 : t.y - bh - 9, me = [left, top, left + bw, top + bh];
      let delay = 0;
      for (const o of texts) if (o.kind === 'bubble' && o.rect && hit(me, o.rect, 4)) delay = Math.max(delay, o.life - o.age - 0.1);
      // flytende tekst som er på vei opp gjennom boblen: vent til den har passert
      // (sjekk hele den synlige delen av ferden, ikke bare starten)
      for (const o of texts) if (o.kind === 'float') {
        const a0 = Math.max(0, o.age);
        for (let tau = 0; a0 + tau < o.life * .9; tau += 0.08) if (hit(me, floatRect(o, a0 + tau), 2)) delay = Math.max(delay, tau + 0.12 - Math.min(0, o.age));
      }
      // én snakkeboble om gangen på hele brettet (tilbakemeldingskøen): står en annen, venter denne til den er
      // på vei ut – og må den vente for lenge (opts.maxWait, standard 1 s), droppes den (pratet er minst viktig)
      if (opts.queue !== false) for (const o of texts) if (o.kind === 'bubble' && o !== t && o.age < o.life && o.queue !== false) delay = Math.max(delay, o.life - o.age - 0.12);
      if (delay > (opts.maxWait ?? 1) && !opts.must) { el.remove(); return null; }
      t.rect = me; t.queue = opts.queue;
      if (delay > 0) { t.age = -delay; t.life += 0; }
    }
    texts.push(t);
    placeText(t);
    kick();
    return t;
  }
  // opts.score: et nytt poengtall får de eldre poengtallene til å blekne raskt (kaskader hopet dem opp)
  function floatText(x, y, html, opts = {}) {
    if (destroyed) return;
    sized();
    if (opts.score) for (let i = texts.length - 1; i >= 0; i--) {
      const o = texts[i]; if (!o.score || o.out0 != null) continue;
      if (o.age < 0) { o.age = 0; o.life = 0; } else if (o.age > .3) o.out0 = o.age;
    }
    const el = document.createElement('div'); el.className = 'fx-float'; el.innerHTML = html;
    if (opts.col) { el.classList.add('fx-score'); el.style.setProperty('--c', opts.col); if (opts.big) el.style.fontSize = `calc(clamp(20px,6.4cqw,33px) * ${(+opts.big).toFixed(2)})`; }
    el.style.opacity = '0';
    const t = addText(el, x, y, 'float', reducedMotion() ? 700 : 1250);
    if (t && opts.score) t.score = true;
  }
  function bubble(x, y, text, ms = 1400, opts = {}) {
    if (destroyed) return;
    sized();
    const el = document.createElement('div'); el.className = 'fx-bubble';
    el.innerHTML = `<div>${escapeHtml(text)}</div>`;
    el.style.opacity = '0';
    const t = addText(el, x, y, 'bubble', Math.max(500, +ms || 1400), opts || {});
    if (!t) { dropped++; return { close() {}, dropped: true }; }
    lastTalk = performance.now() + Math.max(0, -t.age) * 1000;
    // handle: close() lar boblen blekne mykt ut (~150 ms) i stedet for å vente til tiden er ute
    return { close() { if (texts.includes(t) && t.life - t.age > 0.15) { t.fade = 0.15; t.life = t.age + 0.15; kick(); } } };
  }
  // Store titler legger seg aldri oppå hverandre (pass 7): står en tittel allerede, tones den raskt ut (≈ 0,25 s) og den
  // nye venter til den er borte – en tittel som venter (ikke vist ennå) kortes ned til et kort glimt.
  const TITLE_OUT = 0.25;
  function title(text, sub = '', ms = 1500, o = {}) {      // o.y: høyde på brettet (0–1), så navnet ikke dekker de to i midten
    if (destroyed) return;
    sized();
    const el = document.createElement('div'); el.className = 'fx-title';
    el.innerHTML = escapeHtml(text) + (sub ? `<small>${escapeHtml(sub)}</small>` : '');
    el.style.opacity = '0';
    layer.appendChild(el);
    const w = el.offsetWidth || 200;
    const fit = Math.min(1, (W * 0.94) / w);               // lange navn krymper så de får plass
    const t = { el, x: W / 2, y: H * (o.y ?? 0.42), kind: 'title', age: 0, life: Math.max(600, +ms || 1500) / 1000, fit, real: true };
    let wait = 0;
    for (const o of texts) {
      if (o.kind !== 'title' || o.age >= o.life) continue;
      if (o.age < 0) o.life = Math.min(o.life, 0.9);                                   // ventet: bare et kort glimt
      else if (o.life - o.age > TITLE_OUT) { o.life = o.age + TITLE_OUT; o.quick = true; }
      wait = Math.max(wait, o.life - o.age);
    }
    if (wait > 0) t.age = -(wait + 0.04);
    texts.push(t); placeText(t); kick();
  }
  // tittelen som står tones raskt ut (neste kombo i samme runde: navnet går til hjørnelista i stedet)
  function hurryTitles() { for (const o of texts) if (o.kind === 'title' && o.age >= 0 && o.life - o.age > TITLE_OUT) { o.life = o.age + TITLE_OUT; o.quick = true; } }
  // hjørnelista: «Star Cross! +420» (badge: «2nd combo!»). Sanntid; høyst fire om gangen, eldste går først.
  let clist = null;
  function comboList(text, sub = '', badge = '', opts = {}) {
    if (destroyed) return;
    if (!clist || !clist.isConnected) { clist = document.createElement('div'); clist.className = 'fx-clist'; layer.appendChild(clist); }
    const el = document.createElement('div'); el.className = 'fx-ci';
    el.innerHTML = `${escapeHtml(text)}${sub ? `<small>${escapeHtml(sub)}</small>` : ''}${badge ? `<i>${escapeHtml(badge)}</i>` : ''}`;
    el.style.opacity = '0';
    clist.appendChild(el);
    const mine = texts.filter(o => o.kind === 'corner' && o.age < o.life);
    if (mine.length >= 4) { const o = mine[0]; o.life = Math.max(0, o.age) + 0.15; }
    const t = { el, kind: 'corner', age: 0, life: (opts.ms || 3200) / 1000 + mine.length * 0.35, real: true, quiet: !!opts.quiet };
    texts.push(t); placeText(t); kick();
  }
  // navneskilt over en figur («Grandpa Gus!»), med et lite bånd over («New friend!»). Sanntid, spretter inn, stiger ut.
  function nameTag(x, y, name, sub = '', ms = 1900) {
    if (destroyed) return;
    sized();
    const el = document.createElement('div'); el.className = 'fx-tag';
    el.innerHTML = (sub ? `<i>${escapeHtml(sub)}</i>` : '') + `<b>${escapeHtml(name)}</b>`;
    el.style.opacity = '0';
    layer.appendChild(el);
    const w = el.offsetWidth || 120, h = el.offsetHeight || 40;
    const t = { el, x: clamp(x, w / 2 + 4, W - w / 2 - 4), y: clamp(y - h / 2 - 6, h / 2 + 4, H - h / 2 - 4), kind: 'tag', age: 0, life: Math.max(700, +ms || 1900) / 1000, real: true };
    texts.push(t); placeText(t); kick();
  }
  function placeText(t) {
    if (t.age < 0) { if (t.el.style.opacity !== '0') t.el.style.opacity = '0'; return; }
    const k = t.age / t.life;
    if (t.kind === 'title') {
      const rm = reducedMotion();
      const inK = clamp(t.age / 0.34, 0, 1), outK = clamp((t.life - t.age) / (t.quick ? TITLE_OUT : 0.36), 0, 1);
      const s = rm ? 1 : (t.age < 0.34 ? 0.3 + 0.7 * backOut(inK) : 1 + 0.04 * Math.sin(t.age * 7) * smooth(outK)) * (1 + 0.12 * (1 - smooth(outK)));
      const rot = rm ? 0 : Math.sin(t.age * 9) * 2.2 * (1 - inK * 0.6) * smooth(outK);
      const rise = rm ? 0 : (1 - smooth(outK)) * 18;
      t.el.style.transform = `translate(${t.x.toFixed(1)}px,${(t.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${(s * t.fit).toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
      t.el.style.opacity = (Math.min(1, inK * 3) * smooth(outK)).toFixed(3);
      return;
    }
    if (t.kind === 'corner') {
      const rm = reducedMotion(), inK = clamp(t.age / (t.quiet ? 0.2 : 0.3), 0, 1), outK = clamp((t.life - t.age) / 0.3, 0, 1);
      const s = rm || t.quiet ? 1 : t.age < 0.3 ? 0.4 + 0.6 * backOut(inK) : 1;
      t.el.style.transform = `translateX(${((1 - smooth(outK)) * -12).toFixed(1)}px) scale(${s.toFixed(3)})`;
      t.el.style.opacity = (Math.min(1, inK * 2) * smooth(outK)).toFixed(3);
      return;
    }
    if (t.kind === 'tag') {
      const rm = reducedMotion(), inK = clamp(t.age / 0.3, 0, 1), outK = clamp((t.life - t.age) / 0.35, 0, 1);
      const s = rm ? 1 : t.age < 0.3 ? 0.35 + 0.65 * backOut(inK) : 1;
      const rise = rm ? 0 : (1 - smooth(outK)) * 14;
      t.el.style.transform = `translate(${t.x.toFixed(1)}px,${(t.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)})`;
      t.el.style.opacity = (Math.min(1, inK * 3) * smooth(outK)).toFixed(3);
      return;
    }
    if (t.kind === 'float') {
      // sprett inn, stig rolig, blekne mot slutten
      const pop = t.age < 0.22 ? 0.55 + 0.45 * backOut(t.age / 0.22) : 1;
      const rise = easeOut(k) * (t.rise ?? FL_RISE());
      const op = (t.age < 0.08 ? t.age / 0.08 : 1 - smooth((k - 0.55) / 0.45)) * (t.out0 != null ? 1 - smooth((t.age - t.out0) / 0.18) : 1);
      t.el.style.transform = `translate(${(t.x).toFixed(1)}px,${(t.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${pop.toFixed(3)})`;
      t.el.style.opacity = op.toFixed(3);
    } else if (t.el.animate && !reducedMotion()) {
      // boble: inn og ut med Web Animations (ingen stilskriving per bilde – viktig i rolig tomgang)
      const by = t.under ? t.y + 9 : t.y - t.bh - 9, base = `translate(${t.left.toFixed(1)}px,${by.toFixed(1)}px)`;
      if (!t.shown) {
        t.shown = true;
        t.el.style.transformOrigin = t.under ? `${t.tail}px -8px` : `${t.tail}px ${t.bh + 8}px`;
        t.el.style.transform = base; t.el.style.opacity = '';
        t.anim = t.el.animate([{ transform: base + ' scale(.4)', opacity: 0 }, { transform: base + ' scale(1.07)', opacity: 1, offset: .62 }, { transform: base + ' scale(1)', opacity: 1 }],
          { duration: 260, easing: 'ease-out' });
        if (paused) t.anim.pause();
      }
      const fd = t.fade || 0.22;
      if (!t.out && t.life - t.age <= fd + 0.001) {
        t.out = true;
        try { t.anim && t.anim.cancel(); } catch (e) {}
        const ty = t.under ? 8 : -8;
        t.anim = t.el.animate([{ transform: base + ' scale(1)', opacity: 1 }, { transform: `translate(${t.left.toFixed(1)}px,${(by + ty).toFixed(1)}px) scale(.9)`, opacity: 0 }],
          { duration: Math.max(1, (t.life - t.age) * 1000 / Math.max(.1, scale)), easing: 'ease-in', fill: 'forwards' });
        if (paused) t.anim.pause();
      }
    } else {
      const inK = clamp(t.age / 0.26, 0, 1), outK = clamp((t.life - t.age) / (t.fade || 0.22), 0, 1);
      const s = t.age < 0.26 ? 0.4 + 0.6 * backOut(inK) : 0.9 + 0.1 * smooth(outK);
      const lift = (1 - smooth(outK)) * 8;
      const by = t.under ? t.y + 9 + lift : t.y - t.bh - 9 - lift;
      t.el.style.transformOrigin = t.under ? `${t.tail}px -8px` : `${t.tail}px ${t.bh + 8}px`;
      t.el.style.transform = `translate(${t.left.toFixed(1)}px,${by.toFixed(1)}px) scale(${s.toFixed(3)})`;
      t.el.style.opacity = (Math.min(1, inK * 2.5) * smooth(outK)).toFixed(3);
    }
  }
  function backOut(k) { const c = 1.9; k = clamp(k, 0, 1) - 1; return 1 + (c + 1) * k * k * k + c * k * k; }

  // ---------- løkka ----------
  function frame(now) {
    raf = 0;
    if (destroyed || paused) return;
    const rdt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;     // ekte tid (maks 100 ms per bilde)
    // sakte film: glatt mot målet, tilbake til 1 når tiden er ute
    if (slowTarget < 1 && slowUntil && now > slowUntil) slowTarget = 1;
    scale += (slowTarget - scale) * (1 - Math.exp(-rdt / 0.11));
    if (Math.abs(scale - slowTarget) < 0.002) scale = slowTarget;
    const dt = rdt * scale;

    if (!ro) measure();          // med ResizeObserver holdes størrelsen oppdatert uten tvungen layout hvert bilde
    slowAvg += (Math.min(60, rdt * 1000) - slowAvg) * .1;
    // partikler: visk ut bare feltet som ble tegnet i forrige bilde
    if (parts.length) showCv(true);
    if (parts.length || dirty) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      if (bx1 > bx0) ctx.clearRect(Math.floor(bx0) - 2, Math.floor(by0) - 2, Math.ceil(bx1 - bx0) + 5, Math.ceil(by1 - by0) + 5);
      bx0 = by0 = 1e9; bx1 = by1 = -1e9;
      dirty = false;
      const pdt = dt * pace;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (!step(p, p.path ? dt : pdt)) { parts[i] = parts[parts.length - 1]; parts.pop(); pool.push(p); }
      }
      if (parts.length) dirty = true;
    }
    // tekst
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.age += t.real ? rdt : dt;
      if (t.age >= t.life) { t.el.remove(); texts.splice(i, 1); continue; }
      placeText(t);
    }
    // risting (sanntid, så den ikke blir seig i sakte film)
    if (shakeP) {
      const k = Math.max(0, (now - shakeT0) / shakeMs);   // bildets tidsstempel kan være eldre enn starten (treg telefon): aldri over full styrke
      if (k >= 1) { shakeP = 0; host.style.translate = ''; }
      else {
        const a = shakeP * Math.pow(1 - k, 2), s = (now - shakeT0) / 1000, z = shakeSeed;
        const x = a * (Math.sin(s * 71 + z) * 0.6 + Math.sin(s * 113 + z * 2.1) * 0.4);
        const y = a * (Math.sin(s * 83 + z * 1.7) * 0.6 + Math.sin(s * 127 + z * .6) * 0.4) * 0.8;
        host.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      }
    }
    if (!parts.length && !dirty) showCv(false);
    if (parts.length || texts.length || shakeP || dirty || scale !== 1 || slowTarget !== 1) raf = requestAnimationFrame(frame);
  }

  // flytt ett steg og tegn. Returnerer false når partikkelen er ferdig.
  function step(p, dt) {
    p.age += dt;
    if (p.age >= p.life) return false;
    if (p.age < 0) return true;
    const k = p.age / p.life;
    if (p.path) {
      const e = p.swirl ? k * k : k, q = 1 - e;
      p.x = p.x1 + (p.x0 - p.x1) * q; p.y = p.y1 + (p.y0 - p.y1) * q - (p.arc || 0) * 4 * e * q;
      if (p.swirl) { const a = p.swirl * e * 1.6, dx = p.x - p.x1, dy = p.y - p.y1; p.x = p.x1 + dx * Math.cos(a) - dy * Math.sin(a); p.y = p.y1 + dx * Math.sin(a) + dy * Math.cos(a); }
    } else {
      if (p.drag) { const dg = Math.exp(-p.drag * dt); p.vx *= dg; p.vy *= dg; }
      p.vy += p.g * dt;
      p.x += p.vx * dt + (p.sway ? Math.sin(p.age * p.sf + p.sp) * p.sway * dt : 0); p.y += p.vy * dt;
      if (p.floor && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -.45; p.vx *= .7; p.vr *= .6; }
    }
    p.rot += p.vr * dt;
    drawPart(p, k);
    return true;
  }
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;         // det som ble tegnet sist (bare det viskes ut)
  function drawPart(p, k) {
    const f = p.f, n = TINT[f] || PLAIN[f], left = p.life - p.age;
    let al = p.op;
    if (p.bell) al *= Math.sin(Math.PI * Math.min(1, Math.pow(k, .6)));
    else { if (p.fin && p.age < p.fin) al *= p.age / p.fin; const fo = Math.min(p.fout, p.life * .7); if (left < fo) al *= left / fo; }
    if (al < .01) return;
    let s = p.s0 + (p.s1 - p.s0) * (p.s1 !== p.s0 ? (p.ease || p.book ? easeOut(k) : Math.min(1, p.age / .16)) : 1);
    if (p.tw) s *= .55 + .45 * Math.abs(Math.sin(p.age * p.tw + p.sp));
    const fi = p.book ? Math.min(n - 1, (p.b0 + k * (n - p.b0)) | 0) : p.spin ? WOB[((p.fi + p.age * p.spin) & 3)] : p.fr % n;
    const w = p.s * s, X = (p.x + M) * dpr, Y = (p.y + M) * dpr, c = Math.cos(p.rot), si = Math.sin(p.rot);
    const R = w * dpr * .75; if (X - R < bx0) bx0 = X - R; if (X + R > bx1) bx1 = X + R; if (Y - R < by0) by0 = Y - R; if (Y + R > by1) by1 = Y + R;
    if (f === 'beam') { bx0 = Math.min(bx0, X - w * dpr * 1.05); bx1 = Math.max(bx1, X + w * dpr * 1.05); by0 = Math.min(by0, Y - w * dpr * 1.05); by1 = Math.max(by1, Y + w * dpr * 1.05); }
    ctx.globalAlpha = al > 1 ? 1 : al;
    const z = w * dpr / (BOX[f] || 40);
    if (f === 'beam') { const zx = p.s * p.sx * dpr / 40; ctx.setTransform(c * zx, si * zx, -si * z, c * z, X, Y); }
    else ctx.setTransform(c * z, si * z, -si * z * p.sy, c * z * p.sy, X, Y);
    let img, r;
    if (TINT[f] || (day && SHADOW[f])) { const sh = sheet(f, p.color); if (sh) { img = sh.cv; r = sh.fr[fi]; } }
    else { const q = sprRaw(frameName(f, fi)); if (q) { img = q.img; r = q.r; } }
    const oy = f === 'beam' && p.foot ? -60 : 0;
    if (img) { ctx.drawImage(img, r[0], r[1], r[2], r[3], r[4], r[5] + oy, r[6], r[7]); return; }
    // atlaset er ikke lastet ennå: enkle, myke former
    const col = day && LIGHTS[f] ? deep(p.color) : p.color;
    ctx.fillStyle = f === 'chip' ? '#c98b4b' : f === 'ice' ? '#bfe6ff' : f === 'note' ? '#ffd76a' : f === 'heart' ? '#ff6f98' : f === 'pebble' ? '#cfc4b4' : f === 'parcel' ? '#d29a5c' : col;
    ctx.beginPath();
    if (f === 'beam') { ctx.globalAlpha = al * .3; ctx.fillRect(-8, -52 + oy, 16, 104); return; }
    if (f === 'ring') { ctx.strokeStyle = col; ctx.lineWidth = 7 * (1 - k) + 1; ctx.arc(0, 0, 50, 0, TAU); ctx.stroke(); return; }
    if (f === 'glow' || f === 'sun') { ctx.globalAlpha = al * .25; ctx.arc(0, 0, f === 'sun' ? 50 : 26, 0, TAU); ctx.fill(); return; }
    if (f === 'star' || f === 'twk') { const m = f === 'star' ? 5 : 4, q = f === 'star' ? .5 : .24; for (let i = 0; i < m * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / m, rr = 18 * (i % 2 ? q : 1); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill(); return; }
    if (f === 'chip' || f === 'parcel') { ctx.fillRect(-16, f === 'chip' ? -4 : -16, 32, f === 'chip' ? 8 : 32); return; }
    ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
  }

  function clear() {
    for (const p of parts) pool.push(p); parts.length = 0;
    for (const t of texts) t.el.remove(); texts.length = 0;
    shakeP = 0; host.style.translate = ''; slowTarget = 1; scale = 1; dirty = true; kick();
  }
  // tone ut alt som er i lufta (hopp over avspillingen), så rydd
  function fadeClear(ms = 130) {
    if (destroyed) return;
    layer.style.transition = `opacity ${ms}ms ease-in`; layer.style.opacity = '0';
    setTimeout(() => { if (destroyed) return; clear(); layer.style.transition = 'none'; layer.style.opacity = ''; void layer.offsetWidth; layer.style.transition = ''; }, ms + 10);
  }
  function destroy() {
    destroyed = true; if (raf) cancelAnimationFrame(raf); raf = 0;
    try { ro && ro.disconnect(); } catch (e) {}
    host.style.translate = ''; layer.remove(); parts.length = 0; pool.length = 0; texts.length = 0;
  }

  measure(); theme();
  return { sparkle, stars, puff, glint, ring, beam, gather, fly, rise, pebbles, rays, motes, burst, snow, shake, setPace(v) { pace = clamp(+v || 1, 1, 1.6); }, theme, get count() { return parts.length; }, slowmo, bubble, floatText, title, comboList, hurryTitles, flash, nameTag, timeScale, clear, fadeClear, pause, destroy, el: host,
    talking, get lastTalk() { return lastTalk; }, get dropped() { return dropped; },
    get paused() { return paused; } };
}

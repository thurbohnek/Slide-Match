// ink.js – the board's figures on ONE canvas (pass 10). Before, every figure was two to five small canvases, each a layer of its own that the phone's
// GPU had to be handed again at every change of pose (up to 600 a second) and put together 60 times a second, also when nobody touched the board.
// board.js sets the numbers of a figure (place, tilt, squash, opacity, order) with put(); its pictures come from tilecanvas.js. draw() paints what has
// changed, and only that part of the board. Breathing, z z z, clouds, glints, balloons, glows, dust and snowflakes are painted here too, about 10
// times a second: they move under a pixel between two pictures, and between them neither the page nor the GPU has anything to do.
import * as TC from './tilecanvas.js';
import { DECO } from './figures.js';
const TAU = Math.PI * 2, RAD = Math.PI / 180, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
// ease-in-out as CSS has it: cubic-bezier(.42,0,.58,1), from a table
const EIO = (() => { const T = new Float32Array(65); let t = 0; for (let i = 0; i <= 64; i++) { const x = i / 64; for (let n = 0; n < 40; n++) { const m = 1 - t, X = 3 * m * m * t * .42 + 3 * m * t * t * .58 + t * t * t - x; if (Math.abs(X) < 1e-5) break; t = clamp(t - X / Math.max(.2, 3 * m * m * .42 + 6 * m * t * .16 + 3 * t * t * .42), 0, 1); } T[i] = 3 * (1 - t) * t * t + t * t * t; } T[64] = 1; return T; })();
const eio = x => { x = clamp(x, 0, 1) * 64; const i = Math.min(63, x | 0); return EIO[i] + (EIO[i + 1] - EIO[i]) * (x - i); };
const cyc = (t, d) => { const p = t / d % 1; return p < 0 ? p + 1 : p; }, swing = (t, d) => { const p = cyc(t, d * 2) * 2; return eio(p > 1 ? 2 - p : p); };      // alternate, ease-in-out
const RARE_GLIT = [[18, 6], [76, 18], [80, 52]], BDAY_GLIT = [[20, 12], [82, 30], [16, 48]], GLIT = [[-27, -14], [26, -22], [29, 14], [-30, 20], [0, -38]];
// dust [x %, seconds, delay, sideways, opacity] and snowflakes [.., size]
const DUST = [[8, 17, -6, 300, .35], [23, 23, -14, -250, .28], [41, 19, -3, 220, .32], [58, 26, -19, -300, .25], [72, 21, -9, 260, .3], [88, 24, -16, -220, .28], [33, 29, -24, 240, .22]];
const FLAKES = [[4, 13, -2, 140, .55, 1], [13, 17, -9, -180, .4, .7], [21, 14, -5, 160, .6, 1.2], [30, 19, -13, -120, .35, .8], [38, 15, -1, 200, .5, 1], [47, 18, -11, -160, .45, .7],
  [55, 13, -6, 120, .6, 1.3], [63, 16, -15, -200, .4, .9], [71, 14, -3, 170, .55, 1.1], [79, 18, -8, -140, .35, .7], [87, 15, -12, 150, .5, 1], [95, 17, -4, -170, .45, .8]];
const SPC = { bearer: '#f4a72c', acrobat: '#ff6fae', conductor: '#a77bff', guard: '#ffd23f', postman: '#e2412f', circus: '#3fc4e8' };
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
const EDGE = 8;                                           // ears and hats in the top row reach this far over the frame (CSS px)

export function createInk(cv, onDirty, bdayBalloon) {
  const main = cv.getContext('2d'), figs = []; let g = main, OX = 0, OY = 0;      // g: the canvas being painted, whose corner is at (OX, OY)
  let N = 1, K = 1, well = 0, tw = 1, M = 0, W = 0, H = 0, seq = 0, unsorted = false, all = true, some = false, gliding = false, urgent = true;      // urgent: something has moved; a new picture alone may wait for the next tick
  let t = 0, last = 0, held = false, still = false, amb = true, winter = false, gone = false, fontFam = 'sans-serif';
  const made = new Map(), glyphs = new Map(), wake = () => { some = true; onDirty(); };
  const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const touch = f => { f.dirty = true; if (!some) wake(); };
  cv.addEventListener('contextrestored', () => { all = true; for (const c of made.values()) c.width = c.height = 0; made.clear(); wake(); });

  // ── size ── css: width of the board, n: tiles, k: device px per CSS px
  function size(css, n, k, dx = 0, dy = 0) {
    if (css === well && n === N && k === K && cv.width === W) { return false; }
    N = n; K = k; well = css; tw = css * k / n; M = Math.round(EDGE * k); const w = Math.ceil(css * k) + 2 * M;
    if (w !== W || cv.width !== w) { W = H = w; cv.width = w; cv.height = w; }
    const s = cv.style; s.left = (-M / k + dx).toFixed(4) + 'px'; s.top = (-M / k + dy).toFixed(4) + 'px'; s.width = s.height = (w / k).toFixed(4) + 'px';
    for (const c of made.values()) c.width = c.height = 0; made.clear(); for (const q of glyphs.values()) if (q.str) TC.show(q.L, q.str, q.u * tw, false, false);
    if (band) line(null); all = true; wake(); return true;
  }
  // ── a figure ── lo legs, hi body (breathes), ov crate, pr notes and bubbles
  function add(id, base) {
    const h = (id * 2654435761) >>> 0, on = () => touch(f), f = { id, seq: ++seq, lo: TC.makeLayer(on), hi: TC.makeLayer(on), ov: null, pr: null, on,
      v: [0, 0, 0, 1, 1, 0, 1], from: null, t0: 0, d: 0, op: 1, dim: 1, z: 10, set: false, br: '', bd: base ? base.bd : 3200 + h % 1000 * 1.2, bo: base ? base.bo : (h >>> 10) % 4000, deco: null, dk: '', bal: 0, dirty: true, r: null };
    figs.push(f); unsorted = true; touch(f); return f;
  }
  function remove(f) { const i = figs.indexOf(f); if (i < 0) return; figs.splice(i, 1); for (const k of ['lo', 'hi', 'ov', 'pr']) TC.drop(f[k]); if (f.r) hurt.push(f.r); wake(); }
  let mainAt = 0; const hurt = [];                                        // places a figure has left
  // x, y in tiles; lean and rot in degrees; ease: 0 at once, 1 short glide (85 ms), 2 slow shift of weight (1.1 s)
  function put(f, x, y, lean, qx, qy, rot, sc, op, z, ease) {
    const v = f.v; let ch = 0;
    if (v[0] !== x || v[1] !== y || v[2] !== lean || v[3] !== qx || v[4] !== qy || v[5] !== rot || v[6] !== sc) {
      ch = 1; if (ease && f.set) { f.from = now(f, performance.now()).slice(); f.t0 = performance.now(); f.d = ease === 2 ? 1100 : 85; } else f.from = null;
      f.v = [x, y, lean, qx, qy, rot, sc];
    } else if (!ease && f.from) { f.from = null; ch = 1; }
    f.set = true;
    if (op !== f.op) { f.op = op; ch = 1; } if (z !== f.z) { f.z = z; unsorted = true; ch = 1; }
    if (ch) { if (ease !== 2) urgent = true; touch(f); } return ch;
  }
  const cur = [0, 0, 0, 1, 1, 0, 1];
  function now(f, ms) {
    if (!f.from) return f.v; let q = (ms - f.t0) / f.d; if (q >= 1) { f.from = null; return f.v; }
    if (f.d > 100) q = eio(q); for (let i = 0; i < 7; i++) cur[i] = f.from[i] + (f.v[i] - f.from[i]) * q; return cur;
  }
  // ── small pictures ── a piece of SVG with its own viewBox, w × h in tiles
  function glyph(key, svg, w, h) {
    let q = glyphs.get(key); const src = typeof svg === 'function' ? svg() : svg;
    if (!q || q.src !== src) {
      if (q) TC.drop(q.L); const m = /viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>\s*$/.exec(src); if (!m) return null; const b = m[1].split(/[\s,]+/).map(Number);
      q = { src, L: TC.makeLayer(() => { all = true; wake(); }), str: m[2], u: Math.min(w / b[2], h / b[3]), cx: b[0] + b[2] / 2, cy: b[1] + b[3] / 2 }; glyphs.set(key, q); TC.show(q.L, q.str, q.u * tw, false, false);
    }
    return q;
  }
  // drawn about its middle at (x, y) device px in the figure's own frame A; a = angle in radians
  function stamp(A, q, x, y, s, op, a) {
    const e = q && q.L.e; if (!e || !e.c || op < .01) return; const k = q.u * tw, z = s * k / e.k, c = a ? Math.cos(a) * z : z, n = a ? Math.sin(a) * z : 0;
    g.setTransform(A[0] * c + A[2] * n, A[1] * c + A[3] * n, -A[0] * n + A[2] * c, -A[1] * n + A[3] * c, A[0] * x + A[2] * y + A[4], A[1] * x + A[3] * y + A[5]);
    g.globalAlpha = alpha * op; g.drawImage(e.c, e.x - q.cx * e.k, e.y - q.cy * e.k);
  }
  const once = (key, w, h, fn) => { let c = made.get(key); if (!c) { c = mkc(w, h); fn(c.getContext('2d'), c.width, c.height); made.set(key, c); } return c; };
  // the glow under a special (was CSS gradients, masks and shadows); a square of 1.5 tiles
  function glow(kind) {
    return once('g' + kind, 1.5 * tw, 1.5 * tw, (c, S) => {
      const u = S / 1.5, col = SPC[kind] || SPC.bearer, gd = kind === 'guard', B = gd ? u : 1.12 * u, o = (S - B) / 2, px = K;
      const oval = (x0, y0, x1, y1, fn) => { c.save(); c.translate(o + B * (x0 + x1) / 2, o + B * (y0 + y1) / 2); c.scale(B * (x1 - x0) / 2, B * (y1 - y0) / 2); fn(); c.restore(); };
      const ring = (x0, y0, x1, y1, w, a, blur, ga) => { c.save(); c.beginPath(); c.ellipse(o + B * (x0 + x1) / 2, o + B * (y0 + y1) / 2, B * (x1 - x0) / 2 + w * px / 2, B * (y1 - y0) / 2 + w * px / 2, 0, 0, TAU); c.lineWidth = w * px; c.strokeStyle = rgba(col, a); c.shadowColor = rgba(col, ga); c.shadowBlur = blur * px; c.stroke(); c.restore(); };
      if (gd) { c.globalAlpha = .95; ring(.08, .8, .92, 1, 2.5, 1, 8, .66); return; }
      c.globalAlpha = .75; oval(.12, .58, .88, .98, () => { const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(.55, rgba(col, .45)); q.addColorStop(1, rgba(col, 0)); c.fillStyle = q; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); });
      c.globalAlpha = .38;
      const bar = (x0, y0, x1, y1, v) => { const X = o + B * x0, Y = o + B * y0, w = B * (x1 - x0), h = B * (y1 - y0), q = v ? c.createLinearGradient(0, Y, 0, Y + h) : c.createLinearGradient(X, 0, X + w, 0); q.addColorStop(0, rgba(col, 0)); q.addColorStop(.3, col); q.addColorStop(.7, col); q.addColorStop(1, rgba(col, 0)); c.fillStyle = q; c.fillRect(X, Y, w, h); };
      if (kind === 'bearer') bar(.4, -.08, .6, 1.08, true); else if (kind === 'acrobat') bar(-.08, .52, 1.08, .7, false);
      else if (kind === 'postman') ring(.1, .1, .9, .9, 3, .6, 10, 1); else if (kind === 'circus') ring(.1, .1, .9, .9, 3, .7, 12, 1);
      else if (kind === 'conductor') oval(.04, .04, .96, .96, () => { const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(.45, rgba(col, 0)); q.addColorStop(.6, rgba(col, .7)); q.addColorStop(1, rgba(col, 0)); c.fillStyle = q; for (let i = 0; i < 12; i++) { const a = (i * 30 - 90) * RAD; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 1, a, a + 10 * RAD); c.fill(); } });
    });
  }
  // name tag of a friend who comes back
  function tag(name) {
    const fs = clamp(tw / K * .2, 9, 13) * K, px = 1.5 * K;
    return once('t' + name, 1, 1, c => { const cv2 = c.canvas; c.font = `800 ${fs}px ${fontFam}`; const w = c.measureText(name).width + fs + 2 * px, h = fs * 1.36 + 2 * px; cv2.width = Math.ceil(w + 2); cv2.height = Math.ceil(h + 2 * K + 2);
      const pill = (y, col, q) => { c.fillStyle = col; c.beginPath(); const r = h / 2 - q; c.arc(1 + h / 2, y + h / 2, r, Math.PI / 2, Math.PI * 1.5); c.arc(1 + w - h / 2, y + h / 2, r, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill(); };
      pill(1 + 2 * K, '#00000055', 0); pill(1, '#f4a72c', 0); pill(1, '#fffaf0', px); c.fillStyle = '#3a2542'; c.font = `800 ${fs}px ${fontFam}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, 1 + w / 2, 1 + h / 2); });
  }
  const dot = k => once('d' + k, (k ? .017 : .012) * well * K * 1.3 + 2, (k ? .017 : .012) * well * K * 1.3 + 2, (c, S) => { const r = S / 2, q = c.createRadialGradient(r, r, 0, r, r, r); for (const [o, a] of k ? [[0, '#fff'], [.48, '#fff'], [.73, '#8fbde8'], [1, '#8fbde800']] : [[0, '#ffd27a'], [.64, '#ffb84d66'], [1, '#ffb84d00']]) q.addColorStop(o, a); c.fillStyle = q; c.fillRect(0, 0, S, S); });

  // ── deco ── what stands behind (glow, ring) and in front (z z z, cloud, glints, balloon, tag). d = {zzz, cloud, glitter, ring, balloon, bday, rare, sp, friend}
  function setDeco(f, d) {
    const any = d && (d.zzz || d.cloud || d.glitter || d.ring || d.balloon || d.bday || d.rare || d.sp || d.friend) ? d : null;
    if (any === f.deco) return; const a = f.deco; f.deco = any;
    // the same things at the same place: the next ordinary picture takes them along
    if (!a || !any || a.sp !== any.sp || a.rare !== any.rare || !a.balloon !== !any.balloon || a.friend !== any.friend || a.balloon && (Math.abs(a.balloon[0] - any.balloon[0]) > .3 || Math.abs(a.balloon[1] - any.balloon[1]) > .3)) touch(f);
  }
  function twink(A, ph, dur, x, y, w, col) {
    const k = Math.sin(cyc(t + ph * 1000, dur) * TAU), o = smooth((k - .15) / .3); if (o <= 0) return; k > 0 && stamp(A, glyph('w' + w + col, () => DECO.twinkle(col), w, w), x * tw, y * tw, Math.max(.3, (2.4 + k * 3.6) / 6) * (.4 + .6 * o), o * (.25 + .75 * k), 0);
  }
  const phase = f => ((f.id * 7919) % 1000) / 1000;
  function behind(f, A) {
    const d = f.deco, ph = phase(f);
    if (d.sp) { const c = glow(d.sp); g.setTransform(A[0], A[1], A[2], A[3], A[4], A[5]); g.globalAlpha = alpha * (.65 + .35 * swing(t + ph * 2600, 2600)); g.drawImage(c, tw / 2 - c.width / 2, tw / 2 - c.height / 2); }
    if (d.ring) stamp(A, glyph('ring', () => DECO.ring, .46, .46), d.ring[0] / 100 * tw, d.ring[1] / 100 * tw, 1, 1, -cyc(t, 14400) * TAU);
  }
  function front(f, A) {
    const d = f.deco, ph = phase(f), u = tw / 100;
    if (d.zzz) for (let i = 0; i < 3; i++) { const k = cyc(t + (i / 3 + ph) * 2381, 2381), e = smooth(k), s = (3 + e * 3.8) / 6.8, op = Math.min(1, k / .18) * (1 - smooth((k - .6) / .4)); stamp(A, glyph('z', () => DECO.z, .15, .15), (d.zzz[0] + (e * 13 + Math.sin(k * TAU * .8) * 1.8) * 1.5) * u, (d.zzz[1] - e * 36) * u, s, op, 0); }
    if (d.cloud) { const x = 76 + (swing(t + ph * 3490, 3490) * 2 - 1) * 2.8, y = 9.5 + (swing(t + ph * 1700, 2420) * 2 - 1) * 1.4; stamp(A, glyph('c', () => DECO.cloud, .38, .23), x * u, y * u, 1, 1, 0);
      const k = cyc(t + ph * 1857, 1857) * 100; if (k < 44) { const dy = k < 34 ? -20 + 45 * k / 34 : 25 + 15 * (k - 34) / 10, op = k < 8 ? k / 8 : k < 34 ? 1 : 1 - (k - 34) / 10; stamp(A, glyph('r', () => DECO.rain, .38, .1415), x * u, (y + 11.5 + 7.07 + dy * .1415) * u, 1, op, 0); } }
    if (d.glitter) { const gy = d.glitter[1] - 50; GLIT.forEach(([x, y], i) => twink(A, (i * 2.3 + f.id % 7) / 3.1, 2027, (50 + x) / 100, (50 + y + gy) / 100, .12, i % 2 ? '#fff3b0' : '#ffffff')); }
    if (d.rare) RARE_GLIT.forEach(([x, y], i) => twink(A, i * 1.13 + ph * 3.4, 3400, x / 100, y / 100, .1, i % 2 ? '#ffe27a' : '#fff6c2'));
    const bd = !d.balloon && d.bday, b = d.balloon || bd;
    if (b) {
      const want = f.v[1] < .55 ? (f.v[0] > N - 1.5 ? -24 : 38) : 0; f.bal += clamp(want - f.bal, -5, 5); if (!f.bt) { f.bal = want; f.bt = 1; }      // top row: tipped to the side
      const q = bd ? glyph('B', bdayBalloon, .3, .62) : glyph('b' + b[2], () => DECO.balloon(b[2]), .3, .62), T = bd ? 0 : ph * 2900, a = ((bd ? -12 : f.bal) - 6 + 11 * swing(t + T, 2900)) * RAD, s = bd ? 1.4 : 1, l = (.468 * 62 + 2.17 * swing(t, 1700)) * s;
      stamp(A, q, (b[0] + Math.sin(a) * l) * u, (b[1] - Math.cos(a) * l) * u, s, 1, a);
    }
    if (bd) BDAY_GLIT.forEach(([x, y], i) => twink(A, i * .9 + ph * 2.4, 3400, x / 100, y / 100, .1, i % 2 ? '#ffd36e' : '#ff8fc8'));
    if (d.friend) { const c = tag(d.friend), low = f.v[1] < .55; g.setTransform(A[0], A[1], A[2], A[3], A[4], A[5]); g.globalAlpha = alpha; g.drawImage(c, Math.round(tw / 2 - c.width / 2), Math.round(low ? tw * 1.09 - c.height : -.13 * tw)); }
  }
  // ── painting ──
  let alpha = 1; const A = [1, 0, 0, 1, 0, 0]; let flat = true;
  function matrix(v) {
    const x = M + v[0] * tw - OX, y = M + v[1] * tw - OY; flat = !v[2] && v[3] === 1 && v[4] === 1 && !v[5] && v[6] === 1;
    if (flat) { A[0] = A[3] = 1; A[1] = A[2] = 0; A[4] = Math.round(x); A[5] = Math.round(y); return; }
    // about the middle of the tile: down to the feet (46 %), tilt, squash, back up, turn, size
    const p = .46 * tw, c1 = Math.cos(v[2] * RAD), s1 = Math.sin(v[2] * RAD), a = c1 * v[3], b = s1 * v[3], c = -s1 * v[4], d = c1 * v[4], e = -c * p, f = p - d * p;
    const c2 = Math.cos(v[5] * RAD) * v[6], s2 = Math.sin(v[5] * RAD) * v[6], h = tw / 2;
    A[0] = a * c2 + c * s2; A[1] = b * c2 + d * s2; A[2] = -a * s2 + c * c2; A[3] = -b * s2 + d * c2;
    A[4] = x + h + e - A[0] * h - A[2] * h; A[5] = y + h + f - A[1] * h - A[3] * h;
  }
  // the box a figure covers on the canvas (a little too big)
  function box(f, v) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const k0 = tw / 100;
    for (const L of [f.lo, f.hi, f.ov, f.pr]) { const e = L && L.e; if (!e || !e.c) continue; const k = k0 / e.k; x0 = Math.min(x0, e.x * k); y0 = Math.min(y0, e.y * k); x1 = Math.max(x1, (e.x + e.w) * k); y1 = Math.max(y1, (e.y + e.h) * k); }
    if (f.deco) { x0 = Math.min(x0, -.55 * tw); y0 = Math.min(y0, -.9 * tw); x1 = Math.max(x1, 1.6 * tw); y1 = Math.max(y1, 1.3 * tw); }
    if (x0 > x1) return null; const p = 2 + .05 * (y1 - y0); x0 -= p; x1 += p; y0 -= p; y1 += 2; matrix(v);
    if (flat) return [Math.floor(x0 + A[4]), Math.floor(y0 + A[5]), Math.ceil(x1 + A[4]), Math.ceil(y1 + A[5])];
    let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9; for (const x of [x0, x1]) for (const y of [y0, y1]) { const X = A[0] * x + A[2] * y + A[4], Y = A[1] * x + A[3] * y + A[5]; X0 = Math.min(X0, X); Y0 = Math.min(Y0, Y); X1 = Math.max(X1, X); Y1 = Math.max(Y1, Y); }
    return [Math.floor(X0), Math.floor(Y0), Math.ceil(X1), Math.ceil(Y1)];
  }
  let tmp = null;
  function figure(f, v) {
    const op = f.op * f.dim; if (op < .004 || !f.set) return; matrix(v); let sx = 1, sy = 1;
    if (f.br && !still) { const e = swing(t + f.bo, f.bd), deep = f.br === 'd'; sx = 1 + (deep ? .022 : .012) * e; sy = 1 + (deep ? .05 : .027) * e; }
    if (f.deco) { alpha = op; behind(f, A); }
    // see-through: put together first, otherwise the legs show through the body
    if (op < .995 && f.r) {
      const w = f.r[2] - f.r[0], h = f.r[3] - f.r[1]; if (!tmp) tmp = mkc(w, h); if (tmp.width < w || tmp.height < h) { tmp.width = Math.max(tmp.width, w); tmp.height = Math.max(tmp.height, h); }
      const G = tmp.getContext('2d'); G.setTransform(1, 0, 0, 1, 0, 0); G.clearRect(0, 0, w, h); const X = f.r[0] - OX, Y = f.r[1] - OY; A[4] -= X; A[5] -= Y; alpha = 1; layers(G, f, sx, sy); A[4] += X; A[5] += Y;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = op; g.drawImage(tmp, 0, 0, w, h, X, Y, w, h);
    } else { alpha = 1; layers(g, f, sx, sy); }
    if (f.deco) { alpha = op; matrix(v); front(f, A); }
    if (f.pr) { alpha = op; const e = f.pr.e; if (e && e.c) { const k = tw / 100 / e.k; g.setTransform(A[0] * k, A[1] * k, A[2] * k, A[3] * k, A[4], A[5]); g.globalAlpha = op; g.drawImage(e.c, e.x, e.y); } }
  }
  function layers(G, f, sx, sy) {
    const put1 = (L, a, b) => { const e = L && L.e; if (!e || !e.c) return; const k = tw / 100 / e.k;
      if (a === 1 && k === 1) G.setTransform(A[0], A[1], A[2], A[3], A[4], A[5]);
      else { const ox = .5 * tw * (1 - a), oy = .72 * tw * (1 - b); G.setTransform(A[0] * a * k, A[1] * a * k, A[2] * b * k, A[3] * b * k, A[0] * ox + A[2] * oy + A[4], A[1] * ox + A[3] * oy + A[5]); }
      G.globalAlpha = 1; G.drawImage(e.c, e.x, e.y); };
    put1(f.lo, 1, 1); put1(f.hi, sx, sy); put1(f.ov, 1, 1);
  }
  function dust() {
    g.setTransform(1, 0, 0, 1, -OX, -OY); const B = well * K, c = dot(winter), S = c.width / 2, L = winter ? FLAKES : DUST;
    for (const [x, d, dl, sx, o, z] of L) { const p = cyc(t - dl * 1000, d * 1000); let X, Y, op = o;
      if (winter) { const q = p * 4, i = Math.min(3, q | 0), e = eio(q - i), P = [0, sx, 0, -sx, 0]; X = (P[i] + (P[i + 1] - P[i]) * e) / 100 * .017; Y = (i + e) * .2635 - .02 + .0085; }
      else { X = (p < .5 ? p * 2 : 2 - p * 2) * sx / 100 * .012; Y = 1.014 - p * .996; op = o * Math.min(1, p / .15, (1 - p) / .15); }
      const s = S * (z || 1); g.globalAlpha = op; g.drawImage(c, M + (x / 100 + X) * B + (winter ? .0085 : .006) * B - s, M + Y * B - s, 2 * s, 2 * s); }
  }
  // ── the line under the finger ── while a line is dragged, its part of the board is on a second, narrow canvas, and a hole in the first:
  // so the big one rests, and the GPU gets a quarter of the pixels in every frame
  let band = null, bc = null, bctx = null, nextLine = null;
  const line = (axis, i) => { if (!axis && !band && !nextLine) return; nextLine = [axis, i]; wake(); };      // takes effect in draw(), with both canvases painted in one go
  function setLine(axis, i) {
    const o = band; band = null;
    if (axis) { const a = M + (i - (axis === 'row' ? .42 : .3)) * tw, b = M + (i + (axis === 'row' ? 1.2 : 1.3)) * tw, x = Math.max(0, Math.floor(a)), y = Math.min(W, Math.ceil(b)); band = axis === 'row' ? [0, x, W, y] : [x, 0, y, H]; }
    if (!o && !band) return; all = true;
    if (band) {
      if (!bc) { bc = document.createElement('canvas'); bc.className = 'sb-ink'; bctx = bc.getContext('2d'); cv.after(bc); }
      const w = band[2] - band[0], h = band[3] - band[1]; if (bc.width !== w || bc.height !== h) { bc.width = w; bc.height = h; }
      const s = bc.style, p = v => (v / K).toFixed(4) + 'px'; s.left = `calc(${cv.style.left} + ${p(band[0])})`; s.top = `calc(${cv.style.top} + ${p(band[1])})`; s.width = p(w); s.height = p(h); s.display = '';
    } else { bc.style.display = 'none'; bc.width = bc.height = 1; }
  }
  const inside = (r, b) => r[0] >= b[0] && r[1] >= b[1] && r[2] <= b[2] && r[3] <= b[3], meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const lively = () => !still && !held && (amb || figs.length > 0);
  // paint. tick: the quiet life (breath, dust …) moves on as well, so the whole board is painted
  function draw(ms, tick) {
    if (gone || !W) return; const dt = Math.min(250, ms - last); last = ms; if (!held && !still) t += Math.max(0, dt);
    if (nextLine) { const [a, i] = nextLine; nextLine = null; setLine(a, i); }
    if (unsorted) { figs.sort((a, b) => a.z - b.z || a.seq - b.seq); unsorted = false; }
    some = false; gliding = false; urgent = false; let R = null, area = 0; const full = all || (tick && lively());
    for (const f of figs) {
      const glide = !!f.from; if (full || f.dirty || glide) { const v = now(f, ms); if (f.from && f.d < 100) gliding = true;
        const b = box(f, v); if (!full) { R ??= []; if (f.r) R.push(f.r); if (b) R.push(b); } f.r = b; f.dirty = false; }
    }
    if (!full) { for (const r of hurt) (R ??= []).push(r); if (!R) { hurt.length = 0; return; } } hurt.length = 0; if (full) mainAt = ms;
    let clip = null, inBand = !!band && full;
    if (!full) {
      clip = []; for (const r of R) { const q = [Math.max(0, r[0]), Math.max(0, r[1]), Math.min(W, r[2]), Math.min(H, r[3])]; if (q[2] > q[0] && q[3] > q[1]) { if (band && meets(q, band)) { inBand = true; if (inside(q, band)) continue; } clip.push(q); } }
      // boxes that overlap are joined: every pixel is painted once
      for (let i = 0; i < clip.length; i++) for (let j = i + 1; j < clip.length; j++) { const a = clip[i], b = clip[j]; if (meets(a, b)) { clip[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; clip.splice(j, 1); i = -1; break; } }
      for (const r of clip) area += (r[2] - r[0]) * (r[3] - r[1]); if (area > .6 * W * H) clip = null;
      // while a line is dragged the rest of the board is painted 10 times a second at most: every change of a canvas, however small, makes the GPU copy all of it
      if (band && (!clip || clip.length)) { if (ms - mainAt < 95) { hurt.push(...(clip || [[0, 0, W, H]])); clip = []; some = true; } else mainAt = ms; }
    }
    if (inBand) { g = bctx; OX = band[0]; OY = band[1]; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bc.width, bc.height); sheet([band], ms); g = main; OX = OY = 0; api.area += bc.width * bc.height; }
    if (!clip || clip.length) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      if (clip) { g.save(); g.beginPath(); for (const r of clip) g.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); g.clip(); }
      g.clearRect(0, 0, W, H); sheet(clip, ms); if (clip) g.restore();
      if (band) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(band[0], band[1], band[2] - band[0], band[3] - band[1]); }
      api.area += clip ? area : W * H;
    }
    g.globalAlpha = 1; all = false; api.painted++;
  }
  function sheet(R, ms) {
    if (amb && !still) dust();
    for (const f of figs) { const b = f.r; if (!b || b[2] <= 0 || b[3] <= 0 || b[0] >= W || b[1] >= H) continue; if (R && !R.some(r => meets(r, b))) continue; figure(f, now(f, ms)); }
  }
  const api = { size, line, add, remove, put, draw, setDeco, figs, touch, painted: 0, area: 0,
    layer(f, k) { return f[k] || (f[k] = TC.makeLayer(f.on)); },
    dim(f, v) { if (f.dim !== v) { f.dim = v; touch(f); } }, breath(f, b) { if (f.br !== b) { f.br = b; touch(f); } },
    hold(on) { held = !!on; }, still(on) { if (still !== !!on) { still = !!on; all = true; wake(); } }, ambient(on, w) { if (amb !== !!on || winter !== !!w) { amb = !!on; winter = !!w; all = true; wake(); } }, font(f) { fontFam = f || fontFam; },
    all() { all = true; wake(); }, get k() { return tw / 100; }, get scale() { return K; }, get dirty() { return some || all; }, get gliding() { return gliding; }, get urgent() { return urgent || all || nextLine; }, get alive() { return lively(); }, get winter() { return winter; }, get band() { return bc && band ? { cv: bc, x: band[0], y: band[1] } : null; },
    destroy() { gone = true; for (const f of [...figs]) for (const k of ['lo', 'hi', 'ov', 'pr']) TC.drop(f[k]); figs.length = 0; for (const q of glyphs.values()) TC.drop(q.L); for (const c of made.values()) c.width = c.height = 0; if (tmp) tmp.width = tmp.height = 0; if (bc) bc.width = bc.height = 0; },
    // for tests: is every figure painted?
    probe() { return figs.filter(f => f.set).map(f => ({ id: f.id, x: f.v[0], y: f.v[1], op: f.op * f.dim, z: f.z, pics: [f.lo, f.hi, f.ov].filter(L => L && L.e && L.e.c).length })); } };
  return api;
}

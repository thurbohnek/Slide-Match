// photo.js – the town photo (pass 8, C2). ABSOLUTELY EVERYONE rescued is in the picture, always: n figures in, n figures drawn.
// Nothing is ever capped or sampled. More people only means smaller figures in the far rows; zooming in shows each one sharp.
//
// photoLayout({n, colors, W, H, frontN, formation, seed}) -> positions for all n figures (pure, no DOM; tested in Node)
//   colors = how many of each hood colour (sum = n - frontN); formation = 'mixed' | 'rainbow' | 'heart' | 'star'
// createPhoto(canvas, o) -> viewer: shoot(), zoomTo(), find(), resize(), destroy(). The canvas is never larger than the frame:
//   zooming redraws the visible part, so memory does not grow with n. All heavy work is split into slices of a few ms.

import { sprRaw } from './sprites.js';

export function photoRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DX = .5, DY = .275, AR = 1.14;                 // step sideways / to the next row, and height, in figure sizes
export const RAINBOW = [0, 5, 1, 2, 3, 4];           // red, orange, yellow, green, blue, purple
export const VARIANTS = 6;
export const MIX_MAX = 300;                          // up to here everyone stands mixed; above, the colours form a picture

// how tall the picture wants to be (share of its width): a small group gets a wide photo, a big crowd a tall one
export const photoAspect = n => clamp(.8 + .11 * Math.log(Math.max(1, n / 40)), .8, 1.34);

// signed distance to a heart (tip down at 0,0, about 1.1 high, y up) – I. Quilez
function heart(x, y) {
  x = Math.abs(x);
  if (y + x > 1) return Math.hypot(x - .25, y - .75) - Math.SQRT2 / 4;
  const m = .5 * Math.max(x + y, 0);
  return Math.min(Math.hypot(x, y - 1), Math.hypot(x - m, y - m)) * Math.sign(x - y);
}
const S36 = Math.PI / 5, SK = .47, SX = SK * Math.cos(S36), SY = SK * Math.sin(S36);
function star(x, y) {                                 // 1 on the outline of a five-pointed star with radius 1, 0 in the middle
  let a = Math.abs(Math.atan2(x, y)) % (2 * S36); if (a > S36) a = 2 * S36 - a;
  const r = Math.hypot(x, y), c = Math.cos(a), s = Math.sin(a);
  return r * (SY * c + (1 - SX) * s) / SY;
}

export function photoLayout({ n, colors, W, H, frontN = 0, formation = 'mixed', seed = 1 }) {
  const rnd = photoRng(seed), crowd = Math.max(0, n - frontN);
  // the front row (named residents and Album friends): big, always fully visible
  const fs = frontN ? Math.min(62, W / 6, H * .19) : 0;
  const per = frontN ? Math.max(1, Math.floor((W - fs * .5) / (fs * .56)) + 1) : 1, fRows = Math.ceil(frontN / per);
  const floor = H - 7, fTop = floor - fs * AR - (fRows - 1) * fs * .42;
  const front = [];
  for (let i = 0; i < frontN; i++) {
    // rows of equal length, each one standing in the gaps of the row behind
    const full = Math.ceil(frontN / fRows), r = Math.floor(i / full), inRow = Math.min(full, frontN - r * full), j = i - r * full, two = fRows > 1 && (full * fRows - frontN) % 2 === 0 ? .25 : 0;
    const step = Math.min(fs * .9, (W - fs * .56) / Math.max(1, full - 1 + two * 2));
    front.push({ x: W / 2 + (j - (inRow - 1) / 2 + (r % 2 ? two : -two)) * step, y: fTop + r * fs * .42, s: fs });
  }
  // the crowd: rows from the back (small) to the front (large): s(q) = s0 · R^(q^1.3), q = 0 at the back, 1 in front
  const R = 1.22 * Math.exp(.26 * Math.max(0, Math.log(Math.max(1, crowd) / 40)));
  const sMax = Math.min(60, W / 6.3, H * .185), yHill = Math.max(52, H * .17), bow = Math.min(22, H * .05);
  const lastTop = s => (frontN ? fTop - s * .3 : floor - s * AR);
  const rowsOf = (s0, Y) => {
    const L = []; let y = 0;
    for (;;) {
      const q = Y > 0 ? Math.min(1, y / Y) : 1, s = s0 * Math.pow(R, Math.pow(q, 1.3)), step = s * DX;
      L.push({ y, q, s, n: Math.max(1, Math.floor((W - s * .56 - step * .5) / step) + 1) });
      if (y >= Y) return L;
      const d = s * DY; y = y + d * 1.5 > Y ? Y : y + d;
    }
  };
  const cap = L => { let c = 0; for (const r of L) c += r.n; return c; };
  let rows = [], s0 = sMax / R, sF = sMax, Y = 0, y0 = frontN ? fTop - fs * .4 : H * .6;
  if (crowd) {
    Y = Math.max(0, lastTop(sF) - yHill);
    if (cap(rowsOf(s0, Y)) >= crowd) {                // room to spare: full size, only as many rows as needed
      let lo = 0, hi = Y; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (cap(rowsOf(s0, m)) >= crowd) hi = m; else lo = m; } Y = hi;
      if (cap(rowsOf(s0, 0)) >= crowd) Y = 0;
    } else {                                          // more people: smaller figures (never fewer)
      let lo = .02, hi = s0; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (cap(rowsOf(m, Math.max(1, lastTop(m * R) - yHill))) >= crowd) lo = m; else hi = m; } s0 = lo;
      sF = s0 * R; Y = Math.max(1, lastTop(sF) - yHill);
    }
    y0 = lastTop(sF) - Y; rows = rowsOf(s0, Y);
    // exactly `crowd` places: thin every row alike, then give back or take one at a time
    const c = cap(rows); let sum = 0;
    if (c > crowd) { for (const r of rows) { r.n = Math.max(0, Math.floor(r.n * crowd / c)); sum += r.n; } for (let i = 0; sum < crowd; i = (i + 7) % rows.length, sum++) rows[i].n++; }
    else for (let i = 0, k = c; k < crowd; i = (i + 7) % rows.length, k++) rows[i].n++;
  }
  const X = new Float32Array(crowd), YY = new Float32Array(crowd), Z = new Float32Array(crowd), Q = new Float32Array(crowd), C = new Uint8Array(crowd), V = new Uint8Array(crowd);
  let k = 0;
  rows.forEach((r, ri) => {
    r.start = k;
    const half = r.s * .28, natural = r.s * DX, room = W - 2 * half, step = r.n > 1 ? Math.min(natural * 1.5, (room - natural * .5) / (r.n - 1 || 1)) : 0;
    const x0 = W / 2 - (r.n - 1) / 2 * step + (ri % 2 ? .25 : -.25) * Math.min(step || natural, natural * 1.5);
    for (let i = 0; i < r.n; i++, k++) {
      const x = clamp(x0 + i * step + (rnd() - .5) * r.s * .16, half, W - half), u = (x / W - .5) * 2;
      X[k] = x; YY[k] = y0 + r.y + bow * u * u * (1 - r.q) + (rnd() - .5) * r.s * .07; Z[k] = r.s; Q[k] = r.q; V[k] = Math.floor(rnd() * VARIANTS);
    }
  });
  // colours: every formation only decides who stands where; the number of each colour is exactly the number rescued
  const left = Array.from({ length: 6 }, (_, c) => Math.max(0, colors[c] | 0));
  const total = left.reduce((a, b) => a + b, 0);
  if (total !== crowd) throw new Error(`photo: ${total} colours for ${crowd} figures`);
  let open = crowd;
  const draw = () => { let x = rnd() * open; for (let c = 0; c < 6; c++) { x -= left[c]; if (x < 0 && left[c] > 0) { left[c]--; open--; return c; } } for (let c = 5; c >= 0; c--) if (left[c] > 0) { left[c]--; open--; return c; } return 0; };
  const shape = crowd > MIX_MAX ? formation : 'mixed';
  if (shape === 'mixed') { for (let i = 0; i < crowd; i++) C[i] = draw(); }
  else {
    const key = new Float32Array(crowd), mixFrom = shape === 'rainbow' ? .6 : .86, order = shape === 'star' ? [1, 5, 0, 4, 3, 2] : RAINBOW;
    const cx = W / 2, cy = y0 + Y * (shape === 'heart' ? .9 : .5);
    let hs = 1;
    if (shape === 'heart') {                          // as large as the red hoods can fill
      const want = left[0] / crowd, st = Math.max(1, Math.floor(crowd / 3000)); let lo = 10, hi = Math.min(W * .95, Y * 1.1);
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; let a = 0, b = 0; for (let j = 0; j < crowd; j += st) { b++; if (heart((X[j] - cx) / m, (cy - YY[j] - Z[j] * .4) / m) < 0) a++; } if (a / b < want) lo = m; else hi = m; } hs = lo;
    }
    let kMin = Infinity, kMax = -Infinity;
    const band = [];
    for (let i = 0; i < crowd; i++) {
      if (rnd() < clamp((Q[i] - mixFrom) / .16, 0, 1)) { C[i] = draw(); key[i] = NaN; continue; }
      const px = X[i], py = YY[i] + Z[i] * .4; let v;
      if (shape === 'rainbow') { const dx = (px - cx) / (W * .5), dy = (y0 + Y * 1.25 - py) / (Y * 1.25); v = -Math.hypot(dx * .62, dy) + (rnd() - .5) * .035; }
      else if (shape === 'heart') v = heart((px - cx) / hs, (cy - py) / hs) + (rnd() - .5) * .012;
      else v = star(px - cx, cy - py) * (1 + (rnd() - .5) * .02);
      key[i] = v; if (v < kMin) kMin = v; if (v > kMax) kMax = v; band.push(i);
    }
    // counting sort over 64k steps: 200,000 people take a few ms
    const B = 65535, f = B / Math.max(1e-9, kMax - kMin), cnt = new Uint32Array(B + 2);
    for (const i of band) cnt[((key[i] - kMin) * f | 0) + 1]++;
    for (let i = 1; i < cnt.length; i++) cnt[i] += cnt[i - 1];
    const sorted = new Uint32Array(band.length); for (const i of band) sorted[cnt[(key[i] - kMin) * f | 0]++] = i;
    let ci = 0; for (const i of sorted) { while (ci < 5 && left[order[ci]] <= 0) ci++; C[i] = order[ci]; left[order[ci]]--; }
  }
  return { n, W, H, crowd, rows, X, Y: YY, S: Z, Q, C, V, front, s0, sF, y0, yLen: Y, bow, formation: shape };
}

const wait = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const LEVELS = [100, 64, 44, 30, 21, 15, 10, 7, 5];
// a figure is an <img> or {paint(ctx, corner x, corner y, width)}
const drawIm = (c, im, x, y, w, h) => { if (im.paint) im.paint(c, x, y, w); else c.drawImage(im, x, y, w, h); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

// images: one <img> (SVG) per sprite, viewBox 0 -14 100 114. Sprite i = colour * VARIANTS + variant; the named ones follow.
async function makeAtlas(images, alive) {
  const out = [], per = 12, rows = Math.ceil(images.length / per);
  for (let l = 0; l < LEVELS.length; l++) {
    const w = LEVELS[l], h = Math.ceil(w * AR), pad = 1, c = mk(per * (w + pad), rows * (h + pad)), g = c.getContext('2d'), up = out[l - 1];
    g.imageSmoothingQuality = 'high';
    for (let i = 0; i < images.length; i++) {
      const x = (i % per) * (w + pad), y = Math.floor(i / per) * (h + pad);
      if (up) g.drawImage(up.c, (i % per) * (up.w + pad), Math.floor(i / per) * (up.h + pad), up.w, up.h, x, y, w, h);
      else { if (images[i]) drawIm(g, images[i], x, y, w, h); await wait(); if (!alive()) return null; }
    }
    out.push({ c, w, h, pad, per });
  }
  return out;
}

// sky, sun, hills and the player's town behind everyone
const hillAt = (x, W, H, L) => { const u = (x / W - .5) * 2; return (L ? L.y0 : H * .4) + (L ? L.s0 * .62 : 0) + (L ? L.bow : 10) * u * u; };
function paintDrawn(c, W, H, L, bgImg) {
  const hillY = x => hillAt(x, W, H, L);
  const sky = c.createLinearGradient(0, 0, 0, hillY(W / 2) + 20); sky.addColorStop(0, '#7cc8f7'); sky.addColorStop(.7, '#d3efff'); sky.addColorStop(1, '#fff3d9');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff4bf'; c.beginPath(); c.arc(W * .86, Math.min(26, H * .08), Math.min(13, H * .04), 0, 7); c.fill();
  c.fillStyle = '#ffffffd0';
  for (const [x, y, k] of [[.16, .055, 1], [.55, .035, .7], [.7, .09, .55]]) { c.beginPath(); for (const [dx, dy, r] of [[-11, 2, 6], [0, -2, 9], [11, 2, 7]]) { c.moveTo(W * x + dx * k + r * k, H * y + dy * k); c.arc(W * x + dx * k, H * y + dy * k, r * k, 0, 7); } c.fill(); }
  const hy = hillY(W / 2);
  c.fillStyle = '#b9e2a0'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 6) c.lineTo(x, hy - 7 + Math.sin(x / W * 7 + 1) * 5); c.lineTo(W, H); c.fill();
  if (bgImg) { const k = Math.max(Math.min(1, (hy + 4) / bgImg.h, W / bgImg.w), (hy + 4) / bgImg.h * .72) * bgImg.k, w = bgImg.w * k, h = bgImg.h * k; c.drawImage(bgImg.img, (W - w) / 2, hy + 7 - h, w, h); }
  const gr = c.createLinearGradient(0, hy, 0, H); gr.addColorStop(0, '#a5da85'); gr.addColorStop(1, '#7cc35f');
  c.fillStyle = gr; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 3; x += 4) c.lineTo(x, hillY(x)); c.lineTo(W, H); c.fill();
}
// pass 9: the rendered set (pack 'photo', art/folk/set.py): sky, far hills, bunting, the square itself. Without it: the drawn one.
const piece = (c, n, x, y, w, h) => { const q = sprRaw('photo.' + n); if (q) c.drawImage(q.img, q.r[0], q.r[1], q.r[2], q.r[3], x, y, w, h); };
const aspect = n => { const q = sprRaw('photo.' + n); return q ? q.r[3] / q.r[2] : 1; };
let square = null;                                    // the paving, cut out of its sheet once
const paving = () => { if (square) return square; const q = sprRaw('photo.plaza'); if (!q) return null; const m = mk(q.r[2], q.r[3]); m.getContext('2d').drawImage(q.img, q.r[0], q.r[1], q.r[2], q.r[3], 0, 0, m.width, m.height); return (square = m); };
const skyLine = (W, H, L) => hillAt(W / 2, W, H, L);
function paintScene(c, W, H, L, bgImg) {
  const pv = paving(); if (!pv || !sprRaw('photo.hills')) return paintDrawn(c, W, H, L, bgImg);
  const hy = skyLine(W, H, L), hillY = x => hillAt(x, W, H, L);
  c.imageSmoothingQuality = 'high';
  const sky = c.createLinearGradient(0, 0, 0, hy); sky.addColorStop(0, '#4fb3f2'); sky.addColorStop(.55, '#a5dcfb'); sky.addColorStop(1, '#fff0d2');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // warm light from the upper left, where the sun is
  const su = clamp(hy * .42, 20, 74), sx = W * .11, sy = Math.max(su * .5, hy * .2), gl = c.createRadialGradient(sx, sy, 0, sx, sy, W * .6);
  gl.addColorStop(0, 'rgba(255,241,190,.85)'); gl.addColorStop(1, 'rgba(255,241,190,0)'); c.fillStyle = gl; c.fillRect(0, 0, W, hy + 20);
  piece(c, 'sun', sx - su / 2, sy - su / 2, su, su * aspect('sun'));
  for (const [n, x, y, k] of [['cloud1', .3, .05, .25], ['cloud2', .6, .17, .16], ['cloud1', .84, .03, .2]]) { const w = Math.min(W * k, hy * k * 5); piece(c, n, W * x, hy * y, w, w * aspect(n)); }
  const hw = Math.max(W * 1.06, hy * 2.2), hh = Math.min(hw * aspect('hills'), hy * .8); piece(c, 'hills', (W - hw) / 2, hy + 10 - hh, hw, hh);
  if (bgImg) { const k = Math.max(Math.min(1, (hy + 4) / bgImg.h, W / bgImg.w), (hy + 4) / bgImg.h * .72) * bgImg.k, w = bgImg.w * k, h = bgImg.h * k; c.drawImage(bgImg.img, (W - w) / 2, hy + 7 - h, w, h); }
  { const w = W * 1.02, h = Math.min(w * aspect('bunting'), hy * .95); piece(c, 'bunting', (W - w) / 2, hy + 12 - h, w, h); }
  // the square: the paving follows the curved far edge, strip by strip
  c.save(); c.beginPath(); c.moveTo(0, H + 1); for (let x = 0; x <= W + 3; x += 4) c.lineTo(x, hillY(x)); c.lineTo(W, H + 1); c.closePath(); c.clip();
  const N = 48, gw = Math.max(W, (H - hy) * 1.15), g0 = (W - gw) / 2;
  for (let i = 0; i < N; i++) { const x = W * i / N, w = W / N + .6, y = hillY(x + w / 2) - 2; c.drawImage(pv, (x - g0) / gw * pv.width, 0, w / gw * pv.width, pv.height, x, y, w, H - y + 1); }
  const li = c.createLinearGradient(0, hy, 0, H); li.addColorStop(0, 'rgba(255,246,222,.5)'); li.addColorStop(.35, 'rgba(255,246,222,0)'); li.addColorStop(1, 'rgba(90,50,80,.16)'); c.fillStyle = li; c.fillRect(0, hy - 2, W, H - hy + 4); c.restore();
  c.strokeStyle = '#fff3da'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= W + 3; x += 4) c[x ? 'lineTo' : 'moveTo'](x, hillY(x)); c.stroke();
}
const paintHaze = (c, W, H, L) => { const hillY = x => hillAt(x, W, H, L); if (!L || L.crowd < MIX_MAX) return; const y1 = L.y0 + L.yLen * .42, h = c.createLinearGradient(0, L.y0, 0, y1); h.addColorStop(0, 'rgba(226,242,255,.24)'); h.addColorStop(1, 'rgba(226,242,255,0)'); c.fillStyle = h; c.beginPath(); c.moveTo(0, y1); for (let x = 0; x <= W + 3; x += 4) c.lineTo(x, hillY(x) - L.s0 * .5); c.lineTo(W, y1); c.fill(); };

// one small framed photo for the photo wall: the same picture, everyone in it, drawn straight onto the small canvas in slices
export async function drawThumb(cv, p, alive = () => true) {
  const W = 320, H = Math.round(W * cv.height / cv.width), k = cv.width / W, c = cv.getContext('2d'), a = p.atlas; if (!a) return 0;
  const L = photoLayout({ n: p.count, colors: p.colors, W, H, frontN: p.frontIds.length, formation: 'rainbow', seed: p.seed });
  c.setTransform(k, 0, 0, k, 0, 0); paintScene(c, W, H, L, p.bg); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingQuality = 'medium';
  let n = 0, t0 = performance.now();
  const put = (id, x, y, s) => { const d = s * k; let l = LEVELS.length - 1; while (l > 0 && LEVELS[l] < d) l--; const q = a[l]; c.drawImage(q.c, (id % q.per) * (q.w + q.pad), Math.floor(id / q.per) * (q.h + q.pad), q.w, q.h, x * k - d / 2, y * k, d, d * AR); n++; };
  for (let i = 0; i < L.crowd; i++) { put(L.C[i] * VARIANTS + L.V[i], L.X[i], L.Y[i], L.S[i]); if ((i & 63) === 63 && performance.now() - t0 > 7) { await wait(); if (!alive()) return 0; t0 = performance.now(); } }
  L.front.forEach((f, i) => put(p.frontIds[i], f.x, f.y, f.s));
  return n;
}

// o: {count, colors, front:[{img key…}], named, images(list) …} is given per shoot(); see ui.js townPhoto
export function createPhoto(cv, o = {}) {
  const g = cv.getContext('2d');
  let run = 0, P = null, L = null, W = 1, H = 1, dpr = 1, base = null, sharp = null, atlas = null, images = null, bgImg = null;
  let view = { z: 1, x: 0, y: 0 }, sharpFor = '', job = 0, camRaf = 0, mark = null, dead = false, ready = false;
  const zMax = () => clamp(74 / Math.max(.3, L?.s0 || 20), 4, 60);
  const size = () => {
    // memory: never more than ~3 million pixels per canvas, whatever the screen
    dpr = Math.min(3, window.devicePixelRatio || 1, Math.sqrt(3e6 / (W * H)));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    for (const c of [base, sharp]) if (c) c.width = c.height = 0; base = mk(cv.width, cv.height); sharp = null; sharpFor = '';      // sharp: made when somebody zooms in
  };
  const paintBg = c => paintScene(c, W, H, L, bgImg), haze = c => paintHaze(c, W, H, L);
  // one figure: x = middle, y = top, in photo units; t = {k (scale in device px), ox, oy}. Always draws something (counted).
  const sprite = (c, id, x, y, s, t, crisp) => {
    const d = s * t.k, X = (x - t.ox) * t.k - d / 2, Y = (y - t.oy) * t.k;
    if (crisp && d > LEVELS[0] * 1.15 && images[id]) { drawIm(c, images[id], X, Y, d, d * AR); return 1; }
    let l = LEVELS.length - 1; while (l > 0 && LEVELS[l] < d * .95) l--;
    const a = atlas[l]; c.drawImage(a.c, (id % a.per) * (a.w + a.pad), Math.floor(id / a.per) * (a.h + a.pad), a.w, a.h, X, Y, d, d * AR);
    return 1;
  };
  const idOf = i => (P.at.has(i) ? P.at.get(i) : L.C[i] * VARIANTS + L.V[i]);
  // draw figures [from, to) that touch the view; stops after `ms`. Returns the next index.
  const drawSome = (c, t, from, to, ms, crisp, count) => {
    const t0 = performance.now(), vis = t.all ? null : [t.ox, t.oy, t.ox + W / (t.k / dpr), t.oy + H / (t.k / dpr)];
    let i = from;
    for (; i < to; i++) {
      if ((i & 63) === 63 && performance.now() - t0 > ms) return i;
      const s = L.S[i], x = L.X[i], y = L.Y[i];
      if (vis && (x + s < vis[0] || x - s > vis[2] || y + s * 1.3 < vis[1] || y > vis[3])) continue;
      const k = sprite(c, idOf(i), x, y, s, t, crisp); if (count) count.n += k;
    }
    return i;
  };
  const drawFront = (c, t, crisp, count, dy = 0) => { L.front.forEach((f, i) => { const k = sprite(c, P.frontIds[i], f.x, f.y + dy, f.s, t, crisp); if (count) count.n += k; }); };
  const T = () => ({ k: dpr * view.z, ox: view.x, oy: view.y, all: view.z <= 1 });
  const keyOf = () => `${view.z.toFixed(4)}|${view.x.toFixed(2)}|${view.y.toFixed(2)}`;
  const blit = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'medium';
    if (view.z <= 1.0001) g.drawImage(base, 0, 0);
    else if (sharpFor === keyOf()) g.drawImage(sharp, 0, 0);
    else { const k = view.z; g.drawImage(base, view.x * dpr, view.y * dpr, cv.width / k, cv.height / k, 0, 0, cv.width, cv.height); }
    o.onView?.({ z: view.z, zMax: zMax(), mark: mark && { x: (mark.x - view.x) * view.z, y: (mark.y - view.y) * view.z, s: mark.s * view.z, w: mark.who } });
  };
  // Drawing on a canvas is only noted down and done when the canvas is used. Using one pixel of it after every slice keeps the slices
  // small; otherwise all of it is done in the frame that shows the finished picture (a hitch of 0.1 to 0.2 s).
  let dot = null; const settleDown = k => { dot = dot || mk(1, 1).getContext('2d'); dot.drawImage(k, 0, 0, 1, 1, 0, 0, 1, 1); };
  // the sharp version of a zoomed view, in slices; any new movement cancels it
  const sharpen = async () => {
    const my = ++job, key = keyOf(); if (view.z <= 1.0001 || sharpFor === key || !ready) return;
    if (!sharp) sharp = mk(cv.width, cv.height); const c = sharp.getContext('2d'), t = T(); sharpFor = '';
    c.setTransform(t.k, 0, 0, t.k, -t.ox * t.k, -t.oy * t.k); paintBg(c); c.setTransform(1, 0, 0, 1, 0, 0);
    let i = 0; settleDown(sharp); while (i < L.crowd) { i = drawSome(c, t, i, L.crowd, 3, true); settleDown(sharp); await wait(); if (my !== job || dead) return; }
    c.setTransform(t.k, 0, 0, t.k, -t.ox * t.k, -t.oy * t.k); haze(c); c.setTransform(1, 0, 0, 1, 0, 0);
    drawFront(c, t, true); labels(c, t);
    if (my !== job || dead) return; sharpFor = key; blit();
  };
  // name tags under the front row once there is room for them
  const labels = (c, t) => {
    L.front.forEach((f, i) => { const nm = P.frontNames[i]; if (!nm || f.s * t.k / dpr < 92) return;
      const x = (f.x - t.ox) * t.k, y = (f.y + f.s * 1.02 - t.oy) * t.k, px = Math.min(16, f.s * t.k / dpr * .15) * dpr;
      c.font = `800 ${px}px "Baloo 2",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = c.measureText(nm).width + px, h = px * 1.45; c.fillStyle = '#fffaf3f2'; c.beginPath(); if (c.roundRect) c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); else c.rect(x - w / 2, y - h / 2, w, h); c.fill();
      c.fillStyle = '#3a2340'; c.fillText(nm, x, y + px * .06); });
  };
  let settle = 0;
  const setView = (z, x, y, now) => {
    z = clamp(z, 1, zMax()); view = { z, x: clamp(x, 0, W - W / z), y: clamp(y, 0, H - H / z) };
    job++; if (ready) { blit(); clearTimeout(settle); settle = setTimeout(sharpen, now ? 0 : 110); }
  };
  const fly = (z, cx, cy, ms = 650, then) => {        // camera: middle of the view at cx, cy
    cancelAnimationFrame(camRaf); const a = { ...view }, t0 = performance.now(); z = clamp(z, 1, zMax());
    const ax = a.x + W / a.z / 2, ay = a.y + H / a.z / 2; if (o.reduced?.()) ms = 0;
    const step = now => {
      if (dead || !ready) return; const q = ms ? clamp((now - t0) / ms, 0, 1) : 1, e = q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2, zz = a.z * Math.pow(z / a.z, e);
      // move sideways in step with the zoom, so the target stays in sight
      const m = Math.abs(z - a.z) < .01 ? e : (1 / a.z - 1 / zz) / (1 / a.z - 1 / z);
      setView(zz, ax + (cx - ax) * m - W / zz / 2, ay + (cy - ay) * m - H / zz / 2, q >= 1); if (q < 1) camRaf = requestAnimationFrame(step); else then?.();
    };
    camRaf = requestAnimationFrame(step);
  };

  // p: {count, colors, frontIds, frontNames, named:[{color, id, who}], images, bg:{img,w,h,k}, formation, seed, W, H, animate, onAll}
  async function shoot(p) {
    const my = ++run, alive = () => my === run && !dead; job++; cancelAnimationFrame(camRaf); clearTimeout(settle); ready = false; mark = null; view = { z: 1, x: 0, y: 0 };
    P = { ...p, at: new Map(), spots: [] }; W = p.W; H = p.H; bgImg = p.bg || null;
    if (p.images !== images || !atlas) { images = p.images; atlas = null; const a = await makeAtlas(images, alive); if (!alive()) return null; atlas = a; }
    L = photoLayout({ n: p.count, colors: p.colors, W, H, frontN: p.frontIds.length, formation: p.formation, seed: p.seed });
    size();
    // the other named residents stand somewhere in the crowd, in place of one with the same hood colour (nobody added or lost)
    { const rnd = photoRng(p.seed ^ 0x5bd1); for (const r of p.named || []) for (let tr = 0; tr < 400 && L.crowd; tr++) { const i = Math.floor(rnd() * L.crowd); if (L.C[i] === r.color && !P.at.has(i)) { P.at.set(i, r.id); P.spots.push({ x: L.X[i], y: L.Y[i], s: L.S[i], who: r.who }); break; } } }
    L.front.forEach((f, i) => { if (P.frontNames[i]) P.spots.push({ ...f, who: P.frontWho?.[i] || { name: P.frontNames[i] } }); });
    const b = base.getContext('2d'), t = { k: dpr, ox: 0, oy: 0, all: true }, count = { n: 0 };
    b.setTransform(dpr, 0, 0, dpr, 0, 0); paintBg(b); b.setTransform(1, 0, 0, 1, 0, 0);
    let done = 0; const total = L.crowd;
    if (p.animate) {
      // they gather from the back: the picture grows as fast as it can be drawn, and the newest arrivals hop into place
      const dur = Math.min(2800, 700 + L.rows.length * 45), t0 = performance.now(), hop = L.crowd < 400 ? 26 : 90;
      await new Promise(res => {
        const tick = now => {
          if (!alive()) return res(); const q = clamp((now - t0) / dur, 0, 1), rowF = q * L.rows.length, r = L.rows[Math.min(L.rows.length - 1, Math.floor(rowF))];
          const want = q >= 1 ? total : r ? Math.min(total, r.start + Math.floor(r.n * (rowF % 1))) : 0;
          if (want > done) done = drawSome(b, t, done, want, 9, false, count);
          g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0);
          if (done >= want) for (let i = done; i < Math.min(total, done + hop); i++) { const u = 1 - (i - done) / hop, s = L.S[i]; g.globalAlpha = Math.min(1, u * 1.6); sprite(g, idOf(i), L.X[i], L.Y[i] - Math.sin(u * Math.PI) * s * .4, s, t); }
          g.globalAlpha = 1; if (done >= total) return res(); requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      if (!alive()) return null;
      if (L.front.length) await new Promise(res => { const f0 = performance.now(), step = now => { if (!alive()) return res(); const u = clamp((now - f0) / 380, 0, 1); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.globalAlpha = Math.min(1, u * 2); drawFront(g, t, false, null, -Math.sin(u * Math.PI) * 14 + (1 - u) * 10); g.globalAlpha = 1; if (u >= 1) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    } else while (done < total) { done = drawSome(b, t, done, total, 10, false, count); if (done < total) { await wait(); if (!alive()) return null; } }
    if (!alive()) return null;
    b.setTransform(dpr, 0, 0, dpr, 0, 0); haze(b); b.setTransform(1, 0, 0, 1, 0, 0);
    drawFront(b, t, true, count); ready = true; blit();
    return { drawn: count.n, formation: L.formation, back: L.s0, front: L.sF, rows: L.rows.length };
  }

  // ── touch, mouse, wheel, keys ──
  const pts = new Map(); let last = null, moved = 0, downAt = 0, pinched = false;
  const at = e => { const r = cv.getBoundingClientRect(), k = W / Math.max(1, r.width); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const mid = () => { const a = [...pts.values()]; return a.length > 1 ? { x: (a[0][0] + a[1][0]) / 2, y: (a[0][1] + a[1][1]) / 2, d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) } : { x: a[0][0], y: a[0][1], d: 0 }; };
  const onDown = e => { if (!ready || e.button > 0) return; cancelAnimationFrame(camRaf); pts.set(e.pointerId, at(e)); try { cv.setPointerCapture(e.pointerId); } catch (er) {} last = mid(); if (pts.size === 1) { moved = 0; downAt = performance.now(); pinched = false; } else pinched = true; };
  const onMove = e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, at(e)); const m = mid(), z = m.d && last.d ? view.z * m.d / last.d : view.z;
    moved += Math.hypot(m.x - last.x, m.y - last.y);
    if (view.z <= 1.0001 && !m.d) { o.onDrag?.(m.y - last.y); last = m; return; }
    const px = view.x + last.x / view.z, py = view.y + last.y / view.z; setView(z, px - m.x / clamp(z, 1, zMax()), py - m.y / clamp(z, 1, zMax())); last = m;
  };
  const onUp = e => {
    if (!pts.has(e.pointerId)) return; const [x, y] = pts.get(e.pointerId); pts.delete(e.pointerId); if (pts.size) { last = mid(); return; }
    if (pinched || moved > 9 || performance.now() - downAt > 450 || e.type !== 'pointerup') return;
    const px = view.x + x / view.z, py = view.y + y / view.z;       // a tap: closer; from closest: all the way out
    if (view.z >= zMax() * .8) zoomOut(); else { mark = null; fly(view.z * 2.6, px, py, 420); }
  };
  const onWheel = e => { if (!ready) return; const out = e.deltaY > 0; if (out && view.z <= 1.0001) return; e.preventDefault(); const [x, y] = at(e), z = clamp(view.z * Math.exp(-e.deltaY * .0022), 1, zMax()), px = view.x + x / view.z, py = view.y + y / view.z; setView(z, px - x / z, py - y / z); };
  const onKey = e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d && view.z > 1.0001) { e.preventDefault(); setView(view.z, view.x + d[0] * W / view.z * .2, view.y + d[1] * H / view.z * .2); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(1.8); } else if (e.key === '-') { e.preventDefault(); zoomBy(1 / 1.8); }
  };
  const evs = [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['wheel', onWheel, { passive: false }], ['keydown', onKey]];
  for (const [n, f, op] of evs) cv.addEventListener(n, f, op);
  const zoomOut = () => { mark = null; fly(1, W / 2, H / 2, 480, () => { if (view.z <= 1.0001 && sharp) { sharp.width = sharp.height = 0; sharp = null; sharpFor = ''; } }); };
  const zoomBy = f => { if (!ready) return; if (f < 1 && view.z * f < 1.1) return zoomOut(); const c = mark && f > 1 ? [mark.x, mark.y + mark.s * .5] : [view.x + W / view.z / 2, view.y + H / view.z / 2]; fly(view.z * f, c[0], c[1], 300); };
  let lastFound = null;
  return {
    shoot, zoomBy, zoomOut,
    // «Find me»: fly to a random named resident (never the same one twice in a row)
    find() {
      if (!ready || !P.spots.length) return null; const pool = P.spots.filter(s => s !== lastFound), s = (pool.length ? pool : P.spots)[Math.floor(Math.random() * (pool.length || 1))];
      lastFound = s; mark = s; fly(Math.max(1.6, Math.min(W * .27, H * .3) / s.s), s.x, s.y + s.s * .45, view.z > 1.5 ? 900 : 800); return s.who;
    },
    get canFind() { return !!P?.spots.length; }, get ready() { return ready; }, get view() { return { ...view }; }, get layout() { return L; },
    stop() { run++; job++; cancelAnimationFrame(camRaf); clearTimeout(settle); },
    destroy() { dead = true; run++; job++; cancelAnimationFrame(camRaf); clearTimeout(settle); for (const [n, f] of evs) cv.removeEventListener(n, f); for (const c of [base, sharp, square, ...(atlas || []).map(a => a.c)]) if (c) c.width = c.height = 0; square = null; base = sharp = atlas = images = null; cv.width = cv.height = 1; },
    get atlas() { return atlas; },
  };
}

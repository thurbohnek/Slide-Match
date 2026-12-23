// tilepaint.js – turns an SVG string from figures.js into a display list and paints it with canvas 2D. No DOM in here: used by the page
// (tilecanvas.js) and by the painter's own thread (tileworker.js). Knows only what the figures use (paths, circles, ellipses, rects,
// sprites, groups with transform and opacity, class "ey" = open eyes); parse() gives null for anything else.
// setup({byName, byUrl, source}): sprite by name, by href, and the picture to cut it from.
import { tint } from './tint.js';
let R = null; export const setup = r => { R = r; };
const mk = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const ID = [1, 0, 0, 1, 0, 0];
function parseTf(s) {
  let m = ID, rest = s;
  const re = /(translate|scale|rotate|matrix)\s*\(([^)]*)\)/g; let q;
  while ((q = re.exec(s))) {
    rest = rest.replace(q[0], '');
    const v = q[2].trim().split(/[\s,]+/).map(Number); if (v.some(x => x !== x)) return null;
    if (q[1] === 'translate') m = mul(m, [1, 0, 0, 1, v[0], v[1] || 0]);
    else if (q[1] === 'scale') m = mul(m, [v[0], 0, 0, v.length > 1 ? v[1] : v[0], 0, 0]);
    else if (q[1] === 'matrix') { if (v.length !== 6) return null; m = mul(m, v); }
    else { const c = Math.cos(v[0] * RAD), n = Math.sin(v[0] * RAD), x = v[1] || 0, y = v[2] || 0; m = mul(m, [c, n, -n, c, x - c * x + n * y, y - n * x - c * y]); }
  }
  return /[^\s,]/.test(rest) ? null : m;
}
// exact enough box of a path (curves sampled): needed for the canvas size and for the point the eyes close about
const NARG = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
function pathBox(d) {
  const b = [1e9, 1e9, -1e9, -1e9], P = (x, y) => { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; };
  let x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, last = '';
  for (const seg of d.match(/[a-zA-Z][^a-zA-Z]*/g) || []) {
    let c = seg[0]; const U0 = c.toUpperCase(), rel = c !== U0, n = NARG[U0]; if (n == null) return null;
    const v = []; let s = seg.slice(1), q;
    if (U0 === 'A') { const re = /\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/iy, fl = /\s*,?\s*([01])/y; let i = 0, at = 0;
      while (at < s.length && /\S/.test(s.slice(at))) { const r = i % 7 === 3 || i % 7 === 4 ? fl : re; r.lastIndex = at; q = r.exec(s); if (!q) return null; v.push(+q[1]); at = r.lastIndex; i++; } }
    else for (q of s.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []) v.push(+q);
    if (n === 0) { x = sx; y = sy; last = 'Z'; continue; }
    for (let i = 0; i + n <= v.length; i += n) {
      let U = U0; if (U === 'M' && i) U = 'L';
      const a = v.slice(i, i + n), dx = rel ? x : 0, dy = rel ? y : 0;
      if (U === 'H') { x = a[0] + dx; P(x, y); } else if (U === 'V') { y = a[0] + dy; P(x, y); }
      else if (U === 'M' || U === 'L') { x = a[0] + dx; y = a[1] + dy; if (U === 'M') { sx = x; sy = y; } P(x, y); }
      else if (U === 'A') {
        let [rx, ry, ph, la, sw, ex, ey] = a; ex += dx; ey += dy; rx = Math.abs(rx); ry = Math.abs(ry);
        if (!rx || !ry || (ex === x && ey === y)) { x = ex; y = ey; P(x, y); last = U; continue; }
        const co = Math.cos(ph * RAD), si = Math.sin(ph * RAD), mx = (x - ex) / 2, my = (y - ey) / 2, x1 = co * mx + si * my, y1 = -si * mx + co * my;
        const L = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry); if (L > 1) { rx *= Math.sqrt(L); ry *= Math.sqrt(L); }
        const den = rx * rx * y1 * y1 + ry * ry * x1 * x1, f = (la === sw ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
        const cx1 = f * rx * y1 / ry, cy1 = -f * ry * x1 / rx, cx = co * cx1 - si * cy1 + (x + ex) / 2, cy = si * cx1 + co * cy1 + (y + ey) / 2;
        const t0 = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx); let dt = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - t0;
        if (sw && dt < 0) dt += TAU; if (!sw && dt > 0) dt -= TAU;
        for (let k = 0; k <= 24; k++) { const t = t0 + dt * k / 24, u = rx * Math.cos(t), w = ry * Math.sin(t); P(cx + co * u - si * w, cy + si * u + co * w); }
        x = ex; y = ey;
      } else {
        let c1x, c1y, c2x, c2y, ex, ey;
        if (U === 'C') [c1x, c1y, c2x, c2y, ex, ey] = a.map((z, j) => z + (j % 2 ? dy : dx));
        else if (U === 'S') { [c2x, c2y, ex, ey] = a.map((z, j) => z + (j % 2 ? dy : dx)); const o = last === 'C' || last === 'S'; c1x = o ? 2 * x - px : x; c1y = o ? 2 * y - py : y; }
        else { let qx, qy; if (U === 'Q') [qx, qy, ex, ey] = a.map((z, j) => z + (j % 2 ? dy : dx)); else { ex = a[0] + dx; ey = a[1] + dy; const o = last === 'Q' || last === 'T'; qx = o ? 2 * x - px : x; qy = o ? 2 * y - py : y; }
          c1x = x + (qx - x) * 2 / 3; c1y = y + (qy - y) * 2 / 3; c2x = ex + (qx - ex) * 2 / 3; c2y = ey + (qy - ey) * 2 / 3; px = qx; py = qy; }
        for (let k = 1; k <= 12; k++) { const t = k / 12, m = 1 - t, A = m * m * m, B = 3 * m * m * t, C = 3 * m * t * t, D = t * t * t; P(A * x + B * c1x + C * c2x + D * ex, A * y + B * c1y + C * c2y + D * ey); }
        if (U === 'C' || U === 'S') { px = c2x; py = c2y; } x = ex; y = ey;
      }
      last = U;
    }
  }
  return b[0] > b[2] ? null : b;
}
// paths are shared between drawings (the same arm, mouth or shadow comes back all the time)
const paths = new Map();
function getPath(key, make) {
  let p = paths.get(key); if (p) return p;
  p = make(); if (paths.size > 3000) paths.clear(); paths.set(key, p); return p;
}
const boxTf = (b, m) => { const X = [], Y = []; for (const x of [b[0], b[2]]) for (const y of [b[1], b[3]]) { X.push(m[0] * x + m[2] * y + m[4]); Y.push(m[1] * x + m[3] * y + m[5]); } return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
const uni = (a, b) => a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b;
const TAG = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g, ATT = /([\w:-]+)="([^"]*)"/g;
const STY = { fill: '#000', stroke: 'none', 'stroke-width': 1, 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'stroke-dasharray': 'none', 'stroke-dashoffset': 0, 'fill-opacity': 1, 'stroke-opacity': 1 };
const NUM = new Set(['stroke-width', 'stroke-dashoffset', 'fill-opacity', 'stroke-opacity']);
const GEO = { text: ['x', 'y', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'paint-order'], path: ['d'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], image: ['x', 'y', 'width', 'height', 'href', 'preserveAspectRatio', 'class'], svg: ['x', 'y', 'width', 'height', 'viewBox', 'class', 'style', 'overflow', 'preserveAspectRatio'], g: ['class'] };
// one element's attributes, read once per text (the same sprite, eye or shadow is in most drawings); null = something unknown
const elems = new Map();
function attrs(tag, geo, text) {
  const key = tag + text; let E = elems.get(key); if (E !== undefined) return E;
  E = readAttrs(geo, text); if (elems.size > 6000) elems.clear(); elems.set(key, E); return E;
}
function readAttrs(geo, text) {
  const a = {}; let st = null, t = null, op = 1, x; ATT.lastIndex = 0;
  while ((x = ATT.exec(text))) {
    const n = x[1], v = x[2];
    if (n === 'transform') { t = parseTf(v); if (!t) return null; }
    else if (n === 'opacity') { op = +v; if (op !== op) return null; }
    else if (n in STY) { if (!st) st = {}; st[n] = NUM.has(n) ? +v : v; if (st[n] !== st[n] || /url|var|current|%/.test(v)) return null; }
    else if (geo.includes(n)) a[n] = v; else if (n === 'data-s') a.s = v; else if (!/^data-|^aria-/.test(n)) return null;
  }
  for (const k in a) if (/^(c?x|c?y|rx|ry|r|width|height)$/.test(k)) { a[k] = +a[k]; if (a[k] !== a[k]) return null; }
  return { a, st, t, op: Math.max(0, Math.min(1, op)) };
}
export function parse(str) {
  const root = { ops: [], box: null }, stack = [{ m: ID, st: STY, out: root, tag: '' }]; let at = 0, q, crop = null;
  const add = (out, op, box) => { out.ops.push(op); out.box = uni(out.box, box); };
  TAG.lastIndex = 0;
  while ((q = TAG.exec(str))) {
    if (/\S/.test(str.slice(at, q.index))) return null; at = TAG.lastIndex;
    const tag = q[2], cur = stack[stack.length - 1];
    if (q[1]) { if (cur.tag !== tag || stack.length < 2) return null; stack.pop(); if (tag === 'svg') crop = null; if (cur.end) { if (cur.end() === false) return null; } continue; }
    const geo = GEO[tag]; if (!geo) return null;
    const E = attrs(tag, geo, q[3]); if (!E) return null;
    const a = E.a, op = E.op, st = E.st ? { ...cur.st, ...E.st } : cur.st, m = E.t ? mul(cur.m, E.t) : cur.m;
    if (tag === 'g') {
      if (a.class && a.class !== 'ey') return null;
      let out = cur.out, end = null;
      if (op < 1 || a.class) {
        const sub = { ops: [], box: null }, ey = !!a.class, M = m; out = sub;
        end = () => { if (!sub.box) return;
          // eyes: closed = squeezed to 14 % about 50 % / 55 % of the group's own box (the same as the CSS rule had)
          if (ey) { const inv = invert(M); if (!inv) return false; let b = null; for (const o of flat(sub.ops)) b = uni(b, boxTf(o.gb, mul(inv, o.m)));
            const cy = b[1] + (b[3] - b[1]) * .55, S = mul(mul(M, [1, 0, 0, .14, 0, cy * .86]), inv);
            for (const o of flat(sub.ops)) o.mc = mul(S, o.m); root.ey = true; }
          if (op < 1) add(cur.out, sub.ops.length === 1 && !sub.ops[0].sub && !(sub.ops[0].f && sub.ops[0].s) ? { ...sub.ops[0], a: sub.ops[0].a * op } : { sub: sub.ops, a: op }, sub.box);
          else { for (const o of sub.ops) cur.out.ops.push(o); cur.out.box = uni(cur.out.box, sub.box); } };
      }
      if (q[4]) continue;
      stack.push({ m, st, out, tag, end }); continue;
    }
    if (tag === 'svg') {
      const vb = (a.viewBox || '').split(/[\s,]+/).map(Number); if (a.class !== 'spr' || q[4] || vb.length !== 4 || op < 1) return null;
      crop = { x: a.x || 0, y: a.y || 0, w: a.width, h: a.height, vb }; stack.push({ m, st, out: cur.out, tag }); continue;
    }
    let o, box;
    if (tag === 'text') {                                    // a short word in a bubble; its width is guessed
      const e = str.indexOf('</text>', at); if (e < 0 || q[4]) return null; const txt = str.slice(at, e), fs = +(a['font-size'] || 16); if (/[<&]/.test(txt) || !(fs > 0)) return null; TAG.lastIndex = at = e + 7;
      const w = txt.length * fs * .8 + 4, x = +a.x || 0, y = +a.y || 0, x0 = a['text-anchor'] === 'middle' ? x - w / 2 : x;
      o = { txt, x, y, al: a['text-anchor'] === 'middle' ? 'center' : 'left', font: `${a['font-style'] || 'normal'} ${a['font-weight'] || 400} ${fs}px `, m, a: op, gb: [x0, y - fs, x0 + w, y + fs * .4], f: st.fill !== 'none' ? st.fill : '', s: st.stroke !== 'none' ? st.stroke : '', w: st['stroke-width'], join: st['stroke-linejoin'] };
      add(cur.out, o, boxTf(o.gb, m)); continue;
    }
    if (tag === 'image') {
      let s, r; if (a.s) { s = R.byName(a.s); r = s && s.r; } else if (crop) { s = R.byUrl(a.href); r = crop.vb; } else { s = R.byUrl(a.href); r = s && s.r; }
      if (!s) return null; const g = crop || { x: a.x || 0, y: a.y || 0, w: a.width, h: a.height };
      if (!(g.w > 0 && g.h > 0)) return null;
      o = { q: s, r, x: g.x, y: g.y, w: g.w, h: g.h, m, a: op, gb: [g.x, g.y, g.x + g.w, g.y + g.h] }; box = boxTf(o.gb, m);
    } else {
      let P;
      if (tag === 'path') P = getPath(a.d || '', () => ({ p: new Path2D(a.d || ''), b: pathBox(a.d || '') }));
      else if (tag === 'rect') { const w = a.width || 0, h = a.height || 0; if (!(w > 0 && h > 0)) P = { b: null }; else { const X = a.x || 0, Y = a.y || 0, rx = Math.min(a.rx ?? a.ry ?? 0, w / 2), ry = Math.min(a.ry ?? a.rx ?? 0, h / 2);
        P = getPath(`r${X},${Y},${w},${h},${rx},${ry}`, () => { const p = new Path2D(); if (!rx || !ry) p.rect(X, Y, w, h); else { p.moveTo(X + rx, Y); p.lineTo(X + w - rx, Y); p.ellipse(X + w - rx, Y + ry, rx, ry, 0, -TAU / 4, 0); p.lineTo(X + w, Y + h - ry); p.ellipse(X + w - rx, Y + h - ry, rx, ry, 0, 0, TAU / 4); p.lineTo(X + rx, Y + h); p.ellipse(X + rx, Y + h - ry, rx, ry, 0, TAU / 4, TAU / 2); p.lineTo(X, Y + ry); p.ellipse(X + rx, Y + ry, rx, ry, 0, TAU / 2, TAU * .75); p.closePath(); } return { p, b: [X, Y, X + w, Y + h] }; }); } }
      else { const X = a.cx || 0, Y = a.cy || 0, rx = tag === 'circle' ? a.r || 0 : a.rx ?? a.ry ?? 0, ry = tag === 'circle' ? a.r || 0 : a.ry ?? a.rx ?? 0;
        P = rx > 0 && ry > 0 ? getPath(`e${X},${Y},${rx},${ry}`, () => { const p = new Path2D(); p.ellipse(X, Y, rx, ry, 0, 0, TAU); p.closePath(); return { p, b: [X - rx, Y - ry, X + rx, Y + ry] }; }) : { b: null }; }
      if (P.b) {
        const f = st.fill !== 'none' && st.fill !== 'transparent' && st['fill-opacity'] > 0, s = st.stroke !== 'none' && st.stroke !== 'transparent' && st['stroke-width'] > 0 && st['stroke-opacity'] > 0;
        o = { p: P.p, gb: P.b, m, a: op, f: f ? st.fill : '', fo: st['fill-opacity'], s: s ? st.stroke : '', so: st['stroke-opacity'], w: st['stroke-width'], cap: st['stroke-linecap'], join: st['stroke-linejoin'],
          dash: s && st['stroke-dasharray'] !== 'none' ? st['stroke-dasharray'].trim().split(/[\s,]+/).map(Number) : null, off: st['stroke-dashoffset'] };
        const e = s ? st['stroke-width'] / 2 * (st['stroke-linejoin'] === 'miter' && tag === 'path' ? 2 : 1) : 0, b = P.b; box = boxTf([b[0] - e, b[1] - e, b[2] + e, b[3] + e], m);
        // see-through element with both fill and stroke: blended as one, like SVG does
        if (op < 1 && f && s) { o.a = 1; o = { sub: [o], a: op }; }
        if (!f && !s) o = null;
      }
    }
    if (o) add(cur.out, o, box);
    if (!q[4]) stack.push({ m, st, out: cur.out, tag });
  }
  return stack.length === 1 && !/\S/.test(str.slice(at)) ? root : null;
}
// the pictures a list is made of, and whether one has been cut out already (then its sheet is not needed)
const cutKey = (q, r) => q.a + (q.ci ?? '') + '|' + r[0] + '|' + r[1] + '|' + r[2] + '|' + r[3];
export const pictures = l => flat(l.ops).filter(o => o.q);
export const cutReady = o => cuts.has(cutKey(o.q, o.r));
const flat = ops => ops.flatMap(o => o.sub ? flat(o.sub) : [o]);
function invert(m) { const d = m[0] * m[3] - m[1] * m[2]; if (!d) return null; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; }

// ── sprites: the crop is cut out of the atlas once; a cut keeps the drawing sharp-edged and cheap (own mip levels, no big atlas) ──
// halved copies are made for small sizes, the way the browser's own scaling does it (the mip level just above, then bilinear): same picture, half the work
const cuts = new Map(); let cutPx = 0; const CUT_MAX = typeof document === 'undefined' ? 1e6 : 5e5;      // pixels kept (4 MB in the worker, 2 MB on the page)
function newCut(w, h, img, x, y, sw, sh, ci) {
  const c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, x, y, sw, sh, 0, 0, w, h); if (ci != null) tint(g, w, h, ci); cutPx += w * h;
  while (cutPx > CUT_MAX && cuts.size > 40) { const [k0, o] = cuts.entries().next().value; cuts.delete(k0); for (const q of o) cutPx -= q.width * q.height; }      // the ones first made
  return c;
}
function cut(q, r, s) {
  const key = cutKey(q, r); let c = cuts.get(key);
  if (!c) { const im = R.source(q); if (q.sh && im === q.keep) { const f = im.naturalWidth / q.W, t = mk(Math.max(1, Math.round(r[2] * f)), Math.max(1, Math.round(r[3] * f))); t.getContext('2d', { willReadFrequently: true }).drawImage(im, r[0] * f, r[1] * f, r[2] * f, r[3] * f, 0, 0, t.width, t.height); return t; } }      // the small copy: for now, not kept
  if (!c) cuts.set(key, c = [newCut(Math.ceil(r[2]), Math.ceil(r[3]), R.source(q), r[0], r[1], r[2], r[3], q.ci)]);
  let n = s < 1 ? Math.min(5, Math.floor(-Math.log2(s))) : 0;
  for (let i = c.length; i <= n; i++) { const p = c[i - 1]; if (p.width < 4 || p.height < 4) { n = i - 1; break; } c[i] = newCut(p.width >> 1, p.height >> 1, p, 0, 0, p.width, p.height); }
  return c[n];
}
const temps = [];
function draw(ctx, ops, k, ox, oy, shut, depth) {
  for (const o of ops) {
    if (o.sub) {
      const W = ctx.canvas.width, H = ctx.canvas.height, c = temps[depth] || (temps[depth] = mk(W, H)); if (c.width < W) c.width = W; if (c.height < H) c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'low';
      draw(g, o.sub, k, ox, oy, shut, depth + 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = o.a; ctx.drawImage(c, 0, 0, W, H, 0, 0, W, H); continue;
    }
    const m = shut && o.mc || o.m; ctx.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, (m[4] - ox) * k, (m[5] - oy) * k);
    if (o.q) { ctx.globalAlpha = o.a; ctx.drawImage(cut(o.q, o.r, Math.max(Math.hypot(m[0], m[1]) * o.w / o.r[2], Math.hypot(m[2], m[3]) * o.h / o.r[3]) * k), o.x, o.y, o.w, o.h); continue; }
    if (o.txt) { ctx.globalAlpha = o.a; ctx.font = o.font + (R.font ? R.font() : 'sans-serif'); ctx.textAlign = o.al; ctx.textBaseline = 'alphabetic'; if (o.s) { ctx.strokeStyle = o.s; ctx.lineWidth = o.w; ctx.lineJoin = o.join; ctx.strokeText(o.txt, o.x, o.y); } if (o.f) { ctx.fillStyle = o.f; ctx.fillText(o.txt, o.x, o.y); } continue; }
    if (o.f) { ctx.globalAlpha = o.a * o.fo; ctx.fillStyle = o.f; ctx.fill(o.p); }
    if (o.s) { ctx.globalAlpha = o.a * o.so; ctx.strokeStyle = o.s; ctx.lineWidth = o.w; ctx.lineCap = o.cap; ctx.lineJoin = o.join; if (o.dash) { ctx.setLineDash(o.dash); ctx.lineDashOffset = o.off; } ctx.stroke(o.p); if (o.dash) ctx.setLineDash([]); }
  }
}
export function paint(ctx, list, k, ox, oy, shut) { ctx.imageSmoothingQuality = 'low'; draw(ctx, list.ops, k, ox, oy, shut, 0); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; }


export function releasePaint() { paths.clear(); elems.clear(); for (const L of cuts.values()) for (const c of L) c.width = c.height = 0; for (const c of temps) if (c) c.width = c.height = 0; cuts.clear(); cutPx = 0; temps.length = 0; pads.clear(); }
export const paintMemory = () => ({ cuts: cutPx * 4, nCuts: cuts.size, paths: paths.size });

// ── finished drawings: display lists and small bitmaps, for one user (page or worker). The oldest go when the budget is full ──
export function makeStore({ bitMax, listMax = 900, toBitmap }) {
  const lists = new Map(), bits = new Set(), st = { compile: 0, hit: 0, raster: 0, px: 0, blit: 0, bad: 0, badStr: '' }; let bitPx = 0;
  const freeBit = b => { bits.delete(b); bitPx -= b.w * b.h; if (b.c.close) b.c.close(); else b.c.width = b.c.height = 0; };
  const freeBits = l => { if (l.bm) { for (const b of l.bm.values()) freeBit(b); l.bm = null; } };
  function compile(str) {
    let e = lists.get(str);
    if (e !== undefined) { st.hit++; lists.delete(str); lists.set(str, e); return e; }
    st.compile++; try { e = parse(str); } catch (x) { e = null; }
    if (!e) { st.bad++; st.badStr = str.slice(0, 400); }
    lists.set(str, e); if (lists.size > listMax) { const [k0, e0] = lists.entries().next().value; lists.delete(k0); if (e0) freeBits(e0); }
    return e;
  }
  const forget = str => { const e = lists.get(str); if (e) freeBits(e); lists.delete(str); };
  function clear() { for (const b of [...bits]) { b.l.bm = null; freeBit(b); } bitPx = 0; lists.clear(); }
  // paints l on the empty context g, whose corner is at device px (X, Y). once: this drawing will not come back – not kept
  function put(g, l, k, X, Y, shut, once) {
    const key = k.toFixed(4) + (shut && l.ey ? 's' : ''); let bm = l.bm && l.bm.get(key), fresh = false;
    if (bm) { bits.delete(bm); bits.add(bm); st.blit++; g.drawImage(bm.c, bm.x - X, bm.y - Y); return 1; }
    st.raster++;
    if (once) { paint(g, l, k, X / k, Y / k, shut); return 2; }
    const b = l.box, x = Math.floor(b[0] * k) - 1, y = Math.floor(b[1] * k) - 1, w = fit(Math.ceil(b[2] * k) + 1 - x, 16), h = fit(Math.ceil(b[3] * k) + 1 - y, 16);
    const c = toBitmap(w, h, q => paint(q, l, k, x / k, y / k, shut)); st.px += w * h;
    bm = { c, x, y, l, w, h }; (l.bm || (l.bm = new Map())).set(key, bm); bits.add(bm); bitPx += w * h;
    while (bitPx * 4 > bitMax && bits.size > 1) { const o = bits.values().next().value; for (const [kk, v] of o.l.bm) if (v === o) o.l.bm.delete(kk); freeBit(o); }
    g.drawImage(c, x - X, y - Y); return 2;
  }
  return { compile, forget, clear, put, stats: st, memory: () => ({ bitmaps: bitPx * 4, nBits: bits.size, lists: lists.size }) };
}
export const fit = (v, n) => Math.ceil(v / n) * n;        // few different sizes: the scratch canvases are used again
// the box of a finished drawing in device px, at k px per unit
export const extent = (b, k) => { const x = Math.floor(b[0] * k) - 1, y = Math.floor(b[1] * k) - 1; return { x, y, w: Math.max(1, fit(Math.ceil(b[2] * k) + 1 - x, 8)), h: Math.max(1, fit(Math.ceil(b[3] * k) + 1 - y, 8)) }; };
// scratch canvases; always empty, because every use ends with transferToImageBitmap()
const pads = new Map(); let onLost = null; export const onRestored = fn => { onLost = fn; };
export function scratch(w, h) {
  const k = w * 8192 + h; let g = pads.get(k); if (g) return g;
  if (pads.size > 24) pads.delete(pads.keys().next().value);
  const c = new OffscreenCanvas(w, h); if (c.addEventListener) c.addEventListener('contextrestored', () => onLost && onLost()); g = c.getContext('2d', { willReadFrequently: true }); pads.set(k, g); return g;
}
export const padBitmap = (w, h, draw) => { const g = scratch(w, h); draw(g); return g.canvas.transferToImageBitmap(); };
// the area a layer needs: B = [x0, y0, x1, y1] in SVG units, never smaller than before; edges on whole CSS px when the density is a whole
// number (that is also a device px), otherwise on whole device px, so the picture is never resampled
// tidy: on a quiet board a layer that has become much bigger than its drawing shrinks again (see-through pixels cost the compositor too)
export function area(B, b, k, dpr, tidy) {
  if (tidy && (B[2] - B[0]) * (B[3] - B[1]) > 1.3 * (b[2] - b[0] + 4) * (b[3] - b[1] + 4)) B = [1e3, 1e3, -1e3, -1e3];
  if (b[0] < B[0] || b[1] < B[1] || b[2] > B[2] || b[3] > B[3]) B = [Math.min(B[0], Math.floor(b[0] / 4) * 4), Math.min(B[1], Math.floor(b[1] / 4) * 4), Math.max(B[2], Math.ceil(b[2] / 4) * 4), Math.max(B[3], Math.ceil(b[3] / 4) * 4)];
  const u = dpr % 1 ? 1 : dpr, lo = v => Math.floor(v * k / u) * u, hi = v => Math.ceil(v * k / u) * u, x = lo(B[0]), y = lo(B[1]);
  return { B, x, y, w: fit(hi(B[2]) - x, 8 * u), h: fit(hi(B[3]) - y, 8 * u) };
}

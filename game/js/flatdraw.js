// flatdraw.js – draws plain lists of pictures and shapes into bitmaps. Runs in a worker (townflat.js starts it) so that the page
// keeps moving; the same function runs on the page when there is no worker.
//   job = {w, h (px), sx, sy, x, y (scene point at the corner), items: [{k:'i', src, v, iw, x, y, w, h, m, op} | {k:'s', …}]} -> Blob
const imgs = new Map();
const given = new Map();      // blob: address -> its data, sent along with the job (fetching blob: may be forbidden)
const files = new Map();      // the files as they came (not unpacked): never asked for twice
export function image(src) { let p = imgs.get(src); if (!p) { p = (given.has(src) ? Promise.resolve(given.get(src)) : files.has(src) ? Promise.resolve(files.get(src)) : fetch(src).then(r => { if (!r.ok) throw new Error('picture ' + r.status); return r.blob(); }).then(b => { if (!src.startsWith('blob:')) files.set(src, b); return b; })).then(b => createImageBitmap(b)); p.catch(() => imgs.delete(src)); imgs.set(src, p); } return p; }
export function forget() { for (const p of imgs.values()) p.then(b => b.close?.(), () => {}); imgs.clear(); given.clear(); }
function gradient(c, g) { const q = g.r != null ? c.createRadialGradient(g.a, g.b, 0, g.a, g.b, g.r) : c.createLinearGradient(g.a, g.b, g.c, g.d); for (const [o, v] of g.s) q.addColorStop(o, v); return q; }
export async function render(j, load = image) {
  const O = typeof OffscreenCanvas === 'function', cv = O ? new OffscreenCanvas(j.w, j.h) : Object.assign(document.createElement('canvas'), { width: j.w, height: j.h }), c = cv.getContext('2d', { willReadFrequently: true }); if (!c) throw new Error('no canvas');
  c.imageSmoothingQuality = 'high';
  for (const i of j.items) {
    const im = i.k === 'i' ? await load(i.src) : null, m = i.m;
    c.setTransform(j.sx, 0, 0, j.sy, -j.x * j.sx, -j.y * j.sy); c.transform(m[0], m[1], m[2], m[3], m[4], m[5]); c.globalAlpha = i.op;
    if (im) { const k = i.v ? (im.naturalWidth || im.width) / i.iw : 1, v = i.v; v ? c.drawImage(im, v[0] * k, v[1] * k, v[2] * k, v[3] * k, i.x, i.y, i.w, i.h) : c.drawImage(im, i.x, i.y, i.w, i.h); continue; }
    const P = new Path2D(i.d || undefined), g = i.g; if (i.e) P.ellipse(i.e[0], i.e[1], i.e[2], i.e[3], 0, 0, Math.PI * 2); if (i.r) P.rect(...i.r);
    if (i.fill) { c.globalAlpha = i.op * i.fo; if (i.fill.s) { c.save(); c.clip(P); c.transform(g[2], 0, 0, g[3], g[0], g[1]); c.fillStyle = gradient(c, i.fill); c.fillRect(0, 0, 1, 1); c.restore(); } else { c.fillStyle = i.fill; c.fill(P); } }
    if (i.sw) { c.globalAlpha = i.op * i.so; c.strokeStyle = i.stroke; c.lineWidth = i.sw; c.lineCap = i.cap; c.lineJoin = i.jn; c.stroke(P); }
  }
  const ty = j.fast ? 'image/png' : 'image/webp', b = O ? await cv.convertToBlob({ type: ty, quality: .94 }) : await new Promise(r => cv.toBlob(r, ty, .94)); if (!b) throw new Error('no picture'); cv.width = cv.height = 0; return b;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let open = 0, t = 0;
  self.onmessage = async e => { const { id, job, blobs } = e.data; if (blobs) for (const [u, b] of blobs) given.set(u, b); open++; clearTimeout(t); try { self.postMessage({ id, blob: await render(job) }); } catch (x) { self.postMessage({ id, err: String(x) }); }
    if (!--open) t = setTimeout(forget, 800); };      // give the decoded sheets back when the work is done
}

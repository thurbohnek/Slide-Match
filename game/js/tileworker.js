// tileworker.js – the painter's own thread: figure drawings are painted here, so a chain never makes the page wait for them.
// in:  {b: [[id, str, base, k, dpr, shut, tidy], …]}  or {free: 1}      out: {b: [[id, 0, bitmap|null, B, x, y, w, h] or [id, 1]], mem}
// 1 = cannot paint this here (picture not loaded, or something unknown): the page paints it itself.
import { PACKS } from './sprites.data.js';
import { setup, makeStore, padBitmap, scratch, area, releasePaint, paintMemory, onRestored } from './tilepaint.js';
const where = new Map(), atlas = new Map(); let missing = false;
for (const p in PACKS) for (const k in PACKS[p].s) where.set(k, { a: PACKS[p].file, r: PACKS[p].s[k] });
function need(file) {
  let e = atlas.get(file); if (e) return e.b;
  atlas.set(file, e = { b: null });
  fetch(new URL('../img/' + file, import.meta.url)).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b)).then(b => { if (atlas.get(file) === e) e.b = b; else b.close(); }).catch(() => { setTimeout(() => { if (atlas.get(file) === e) atlas.delete(file); }, 15000); });
  return null;
}
const have = q => { if (!q) return null; if (need(q.a)) return q; missing = true; return null; };
const byHref = u => { const f = /\/img\/([^/?]+)$/.exec(u); return f && !u.startsWith('blob:') ? { a: f[1] } : null; };
setup({ byName: k => have(where.get(k)), byUrl: u => have(byHref(u)), source: q => atlas.get(q.a).b });
const store = makeStore({ bitMax: 24e6, toBitmap: padBitmap });
const free = () => { store.clear(); releasePaint(); for (const e of atlas.values()) if (e.b) e.b.close(); atlas.clear(); };
onRestored(() => { free(); postMessage({ lost: 1 }); });
onmessage = m => {
  if (m.data.free) return free();
  const out = [], move = [];
  for (const [id, str, base, k, dpr, shut, tidy] of m.data.b) {
    missing = false; let l = null; try { l = store.compile(str); } catch (e) {}
    if (!l) { if (missing) store.forget(str); out.push([id, 1]); continue; }
    if (!l.box) { out.push([id, 0, null]); continue; }
    try {
      const A = area(base, l.box, k, dpr, tidy), g = scratch(A.w, A.h); store.put(g, l, k, A.x, A.y, shut);
      const b = g.canvas.transferToImageBitmap(); move.push(b); out.push([id, 0, b, A.B, A.x, A.y, A.w, A.h]);
    } catch (e) { out.push([id, 1]); }
  }
  postMessage({ b: out, mem: { ...store.stats, ...store.memory(), ...paintMemory(), atlases: [...atlas.values()].reduce((n, e) => n + (e.b ? e.b.width * e.b.height * 4 : 0), 0) } }, move);
};
postMessage({ ready: 1 });

// tileworker.js – the painter's own thread: figure drawings are painted here, so a chain never makes the page wait for them.
// in:  {b: [[id, str, base, k, dpr, shut, tidy], …]}  or {free: 1}      out: {b: [[id, 0, bitmap|null, B, x, y, w, h] or [id, 1]], mem}
// 1 = cannot paint this here (picture not loaded, or something unknown): the page paints it itself.
import { PACKS } from './sprites.data.js';
import { setup, pictures, cutReady, makeStore, padBitmap, scratch, area, releasePaint, paintMemory, onRestored } from './tilepaint.js';
// Memory: an unpacked sheet goes back when nothing new was cut out of it for a while (hood, rig: 20 s, hats and outfits: 6 s). What was cut out of them stays, so they are seldom needed again; then the bundle waits for them (a moment only).
const where = new Map(), atlas = new Map();
for (const p in PACKS) for (const k in PACKS[p].s) where.set(k, { a: PACKS[p].file, r: PACKS[p].s[k] });
function need(file) {
  let e = atlas.get(file); if (e) return e.b;
  atlas.set(file, e = { b: null, t: 0 }); e.job =
  fetch(new URL('../img/' + file, import.meta.url)).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b)).then(b => { if (atlas.get(file) === e) { e.b = b; e.t = Date.now(); if (!tidy) tidy = setTimeout(tidyUp, 3000); } else b.close(); }).catch(() => { e.job = null; setTimeout(() => { if (atlas.get(file) === e) atlas.delete(file); }, 15000); });
  return null;
}
const KEEP = /^(rig|h[a-z]+)\.webp$/, OWN = 20000, OTHER = 6000; let tidy = 0, gen = 0;
const source = q => { const e = atlas.get(q.a); if (!e || !e.b) throw new Error('sheet'); e.t = Date.now(); if (!tidy) tidy = setTimeout(tidyUp, 3000); return e.b; };
function tidyUp() { tidy = 0; let more = false; for (const [f, e] of atlas) if (e.b) { if (Date.now() - e.t > (KEEP.test(f) ? OWN : OTHER)) { e.b.close(); atlas.delete(f); } else more = true; } if (more) tidy = setTimeout(tidyUp, 3000); }
const byHref = u => { const f = /\/img\/([^/?]+)$/.exec(u); return f && !u.startsWith('blob:') ? { a: f[1] } : null; };
setup({ byName: k => where.get(k) || null, byUrl: byHref, source });
const store = makeStore({ bitMax: 16e6, toBitmap: padBitmap });
const free = () => { gen++; store.clear(); releasePaint(); for (const e of atlas.values()) if (e.b) e.b.close(); atlas.clear(); };
onRestored(() => { free(); postMessage({ lost: 1 }); });
const compile = str => { try { return store.compile(str); } catch (e) { return null; } };
const lacks = l => (l ? pictures(l).filter(o => !cutReady(o) && !need(o.q.a)).map(o => o.q.a) : []);
// an answer always comes, whatever goes wrong: otherwise the page would wait for these figures
onmessage = m => { work(m).catch(e => { console.warn('painter', e); if (m.data.b) postMessage({ b: m.data.b.map(q => [q[0], 1]), mem: {} }); }); };
async function work(m) {
  if (m.data.free) return free();
  if (m.data.warm) { for (const f of m.data.warm) need(f); return; }
  const out = [], move = [], g0 = gen, wait = new Set(m.data.b.flatMap(q => lacks(compile(q[1]))));      // q[7]: nothing is shown there yet, so no waiting – the page paints it
  if (wait.size && !m.data.b.some(q => q[7])) await Promise.race([Promise.all([...wait].map(f => atlas.get(f)?.job)), new Promise(r => setTimeout(r, 250))]);
  let told = Date.now();
  for (const [id, str, base, k, dpr, shut, tidy] of m.data.b) {
    if (Date.now() - told > 600) { told = Date.now(); postMessage({ alive: 1 }); }      // a slow phone and a whole new board: this takes seconds, but goes on
    const l = g0 === gen ? compile(str) : null;
    if (!l || lacks(l).length) { out.push([id, 1]); continue; }
    if (!l.box) { out.push([id, 0, null]); continue; }
    try {
      const A = area(base, l.box, k, dpr, tidy), g = scratch(A.w, A.h); store.put(g, l, k, A.x, A.y, shut);
      const b = g.canvas.transferToImageBitmap(); move.push(b); out.push([id, 0, b, A.B, A.x, A.y, A.w, A.h]);
    } catch (e) { releasePaint(); out.push([id, 1]); }
  }
  postMessage({ b: out, mem: { ...store.stats, ...store.memory(), ...paintMemory(), atlases: [...atlas.values()].reduce((n, e) => n + (e.b ? e.b.width * e.b.height * 4 : 0), 0) } }, move);
}
postMessage({ ready: 1 });

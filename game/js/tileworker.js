// tileworker.js – the painter's own thread: figure drawings are painted here, so a chain never makes the page wait for them.
// in:  {b: [[str, k, shut], …]}  or {free: 1}, {img: address of the pictures}      out: {b: [[0, bitmap|null, x, y] or [1]], mem}
// 1 = cannot paint this here (picture not loaded, or something unknown): the page paints it itself.
import { PACKS } from './sprites.data.js';
import { eachSprite } from './tint.js';
import { setup, pictures, cutReady, makeStore, padBitmap, extent, paint, releasePaint, paintMemory } from './tilepaint.js';
// Memory: an unpacked sheet goes back when nothing new was cut out of it for a while (4 s). What was cut out of them stays, so they are seldom needed again; then the bundle waits for them (a moment only).
let IMG = '';
const where = new Map(), atlas = new Map(), files = new Map();      // files: as they came, not unpacked, never asked for twice
for (const p in PACKS) eachSprite(PACKS[p], (k, r, ci) => where.set(k, { a: PACKS[p].file, r, ci }));
function need(file) {
  let e = atlas.get(file); if (e) return e.b;
  atlas.set(file, e = { b: null, t: 0 }); e.job =
  (files.has(file) ? Promise.resolve(files.get(file)) : fetch(IMG + file).then(r => { if (!r.ok) throw 0; return r.blob(); })).then(b => { files.set(file, b); return createImageBitmap(b); }).then(b => { if (atlas.get(file) === e) { e.b = b; e.t = Date.now(); if (!tidy) tidy = setTimeout(tidyUp, 1500); } else b.close(); }).catch(() => { e.job = null; setTimeout(() => { if (atlas.get(file) === e) atlas.delete(file); }, 15000); });
  return null;
}
const KEEP = /^(rig|h[a-z]+)\.webp$/, OWN = 4000, OTHER = 4000; let tidy = 0, gen = 0;
const source = q => { const e = atlas.get(q.a); if (!e || !e.b) throw new Error('sheet'); e.t = Date.now(); if (!tidy) tidy = setTimeout(tidyUp, 1500); return e.b; };
function tidyUp() { tidy = 0; let more = false; for (const [f, e] of atlas) if (e.b) { if (Date.now() - e.t > (KEEP.test(f) ? OWN : OTHER)) { e.b.close(); atlas.delete(f); } else more = true; } if (more) tidy = setTimeout(tidyUp, 1500); }
const byHref = u => { const f = /\/img\/([^/?]+)$/.exec(u); return f && !u.startsWith('blob:') ? { a: f[1] } : null; };
setup({ byName: k => where.get(k) || null, byUrl: byHref, source });
const store = makeStore({ bitMax: 0, toBitmap: padBitmap });
const free = () => { gen++; store.clear(); releasePaint(); for (const e of atlas.values()) if (e.b) e.b.close(); atlas.clear(); };
const compile = str => { try { return store.compile(str); } catch (e) { return null; } };
const lacks = l => (l ? pictures(l).filter(o => !cutReady(o) && !need(o.q.a)).map(o => o.q.a) : []);
// an answer always comes, whatever goes wrong: otherwise the page would wait for these figures
onmessage = m => { work(m).catch(e => { console.warn('painter', e); if (m.data.b) postMessage({ b: m.data.b.map(() => [1]), mem: {} }); }); };
async function work(m) {
  if (m.data.img) { IMG = m.data.img; return; }
  if (m.data.free) return free();
  if (m.data.warm) { for (const f of m.data.warm) need(f); return; }
  const out = [], move = [], g0 = gen, wait = new Set(m.data.b.flatMap(q => lacks(compile(q[0]))));
  if (wait.size) await Promise.race([Promise.all([...wait].map(f => atlas.get(f)?.job)), new Promise(r => setTimeout(r, 250))]);
  let told = Date.now();
  for (const [str, k, shut] of m.data.b) {
    if (Date.now() - told > 600) { told = Date.now(); postMessage({ alive: 1 }); }      // a slow phone and a whole new board: this takes seconds, but goes on
    const l = g0 === gen ? compile(str) : null;
    if (!l || lacks(l).length) { out.push([1]); continue; }
    if (!l.box) { out.push([0, null, 0, 0]); continue; }
    try { const e = extent(l.box, k), b = padBitmap(e.w, e.h, g => paint(g, l, k, e.x / k, e.y / k, shut)); move.push(b); out.push([0, b, e.x, e.y]); } catch (e) { releasePaint(); out.push([1]); }
  }
  postMessage({ b: out, mem: { ...store.stats, ...paintMemory(), atlases: [...atlas.values()].reduce((n, e) => n + (e.b ? e.b.width * e.b.height * 4 : 0), 0) } }, move);
}
postMessage({ ready: 1 });

import sys,re,shutil
D=sys.argv[1];S='/tmp/claude-0/s/784372650524/scratchpad/'
def ed(f,reps):
    p=D+'/js/'+f;s=open(p).read()
    for a,b,*n in reps:
        c=s.count(a);want=n[0] if n else 1
        if want=='*':
            assert c>0,(f,a[:80])
        else: assert c==want,(f,c,a[:90])
        s=s.replace(a,b)
    open(p,'w').write(s)
shutil.copy(S+'tilecanvas.js',D+'/js/tilecanvas.js');shutil.copy(S+'ink.js',D+'/js/ink.js')
RF="getContext('2d', { willReadFrequently: true })"
ed('tilepaint.js',[
 ("getContext('2d')",RF,'*'),
 ("getContext('2d', ci != null ? { willReadFrequently: true } : undefined)",RF),
 ("const GEO = { path: ['d'],","const GEO = { text: ['x', 'y', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'paint-order'], path: ['d'],"),
 ("    let o, box;\n    if (tag === 'image') {","""    let o, box;
    if (tag === 'text') {                                    // a short word in a bubble; its width is guessed
      const e = str.indexOf('</text>', at); if (e < 0 || q[4]) return null; const txt = str.slice(at, e), fs = +(a['font-size'] || 16); if (/[<&]/.test(txt) || !(fs > 0)) return null; TAG.lastIndex = at = e + 7;
      const w = txt.length * fs * .8 + 4, x = +a.x || 0, y = +a.y || 0, x0 = a['text-anchor'] === 'middle' ? x - w / 2 : x;
      o = { txt, x, y, al: a['text-anchor'] === 'middle' ? 'center' : 'left', font: `${a['font-style'] || 'normal'} ${a['font-weight'] || 400} ${fs}px `, m, a: op, gb: [x0, y - fs, x0 + w, y + fs * .4], f: st.fill !== 'none' ? st.fill : '', s: st.stroke !== 'none' ? st.stroke : '', w: st['stroke-width'], join: st['stroke-linejoin'] };
      add(cur.out, o, boxTf(o.gb, m)); continue;
    }
    if (tag === 'image') {"""),
 ("    if (o.f) { ctx.globalAlpha = o.a * o.fo;","""    if (o.txt) { ctx.globalAlpha = o.a; ctx.font = o.font + (R.font ? R.font() : 'sans-serif'); ctx.textAlign = o.al; ctx.textBaseline = 'alphabetic'; if (o.s) { ctx.strokeStyle = o.s; ctx.lineWidth = o.w; ctx.lineJoin = o.join; ctx.strokeText(o.txt, o.x, o.y); } if (o.f) { ctx.fillStyle = o.f; ctx.fillText(o.txt, o.x, o.y); } continue; }
    if (o.f) { ctx.globalAlpha = o.a * o.fo;"""),
 ("// scratch canvases; always empty","""// the box of a finished drawing in device px, at k px per unit
export const extent = (b, k) => { const x = Math.floor(b[0] * k) - 1, y = Math.floor(b[1] * k) - 1; return { x, y, w: Math.max(1, fit(Math.ceil(b[2] * k) + 1 - x, 8)), h: Math.max(1, fit(Math.ceil(b[3] * k) + 1 - y, 8)) }; };
// scratch canvases; always empty"""),
])
p=D+'/js/tileworker.js';s=open(p).read()
i=s.index("  let told = Date.now();");j=s.index("postMessage({ ready: 1 });")
s=s[:i]+"""  let told = Date.now();
  for (const [str, k, shut] of m.data.b) {
    if (Date.now() - told > 600) { told = Date.now(); postMessage({ alive: 1 }); }      // a slow phone and a whole new board: this takes seconds, but goes on
    const l = g0 === gen ? compile(str) : null;
    if (!l || lacks(l).length) { out.push([1]); continue; }
    if (!l.box) { out.push([0, null, 0, 0]); continue; }
    try { const e = extent(l.box, k), b = padBitmap(e.w, e.h, g => paint(g, l, k, e.x / k, e.y / k, shut)); move.push(b); out.push([0, b, e.x, e.y]); } catch (e) { releasePaint(); out.push([1]); }
  }
  postMessage({ b: out, mem: { ...store.stats, ...paintMemory(), atlases: [...atlas.values()].reduce((n, e) => n + (e.b ? e.b.width * e.b.height * 4 : 0), 0) } }, move);
}
"""+s[j:]
def r(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
r("lacks(compile(q[1]))));      // q[7]: nothing is shown there yet, so no waiting – the page paints it","lacks(compile(q[0]))));")
r("if (wait.size && !m.data.b.some(q => q[7]))","if (wait.size)")
r("postMessage({ b: m.data.b.map(q => [q[0], 1]), mem: {} })","postMessage({ b: m.data.b.map(() => [1]), mem: {} })")
r("scratch, area, releasePaint, paintMemory, onRestored }","extent, paint, releasePaint, paintMemory }")
r("onRestored(() => { free(); postMessage({ lost: 1 }); });\n","")
s=re.sub(r"bitMax: \d+e6","bitMax: 0",s)
r("// in:  {b: [[id, str, base, k, dpr, shut, tidy], …]}  or {free: 1}      out: {b: [[id, 0, bitmap|null, B, x, y, w, h] or [id, 1]], mem}","// in:  {b: [[str, k, shut], …]}  or {free: 1}, {img: address of the pictures}      out: {b: [[0, bitmap|null, x, y] or [1]], mem}")
r("  if (m.data.free) return free();","  if (m.data.img) { IMG = m.data.img; return; }\n  if (m.data.free) return free();")
r("fetch(new URL('../img/' + file, import.meta.url))","fetch(IMG + file)")
r("const where = new Map(), atlas","let IMG = '';\nconst where = new Map(), atlas")
open(p,'w').write(s)
# ── board.js
RG="{ if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }"
ed('board.js',[
 ("import * as TC from './tilecanvas.js';                     // figurene males på canvas (samme tegninger som figures.js gir)","import * as TC from './tilecanvas.js';                     // figurtegningene som ferdige bilder (samme tegninger som figures.js gir)\nimport { createInk } from './ink.js';                      // alle figurene på ett canvas"),
 # css
 (".sb-board.sb-still .sb-hw{animation:none!important}\n",""),
 (".sb-amb.sb-p>*,.sb-tile.sb-dr .sb-df *{animation-play-state:paused!important}\n",""),
 (".sb-amb b{position:absolute;width:75%;height:75%;border-radius:50%;opacity:.11;will-change:transform}",".sb-amb b{position:absolute;width:75%;height:75%;border-radius:50%;opacity:.11}"),
 ("tilesL.className = 'sb-tiles';","tilesL.className = 'sb-tiles';\n  const inkCv = document.createElement('canvas'); inkCv.className = 'sb-ink'; inkCv.setAttribute('aria-hidden', 'true'); tilesL.appendChild(inkCv);\n  const ink = createInk(inkCv, () => inkSoon(), BDAY_BALLOON);"),
 # breath
 ("TC.onRestored(relay);","TC.onRestored(relay);"),
])
s=open(D+'/js/board.js').read()
def cut(a,b,new,incl=False):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); i=s.index(a); j=s.index(b,i)+(len(b) if incl else 0); s=s[:i]+new+s[j:]
def rr(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
# css blocks that are gone
cut("/* stemning: myke lys og noen få støvkorn som driver sakte bak figurene */",".sb-amb{position","/* stemning: tre myke lys bak figurene, i ro (støvkorn og snøfnugg males av ink.js) */\n")
cut(".sb-amb i{position:absolute;bottom",".sb-rope{","")
cut(".sb-3d .sb-amb s{",".sb-padlock svg,.sb-fhit svg.sb-ic","")
cut(".sb-tile{position:absolute;left:0;top:0;pointer-events:none;will-change:transform}",".sb-board{contain:layout paint}",".sb-ink{position:absolute;display:block}\n.sb-tile{position:absolute;left:0;top:0;pointer-events:none}\n")
cut(".sb-tile.sb-ease{transition",".sb-tile canvas{","")
cut(".sb-tile .sb-lsvg{",".sb-pipl{position","""/* pass 7: Pip «↔ next» (hvor han hopper ved rundeslutt), regnbuerad (lucky board), forvarsel: nesten-kjede og levering */
@keyframes sb-tw{0%,50%,100%{transform:translate(-50%,-50%) scale(.3);opacity:0}25%{transform:translate(-50%,-50%) scale(1);opacity:1}}
""")
cut(".sb-spg.sb-k-circus{","@keyframes sb-spin{","@keyframes sb-spin0{to{transform:rotate(-360deg)}}\n")
rr("@keyframes sb-spin0{to{transform:rotate(-360deg)}}\n","")
cut(".sb-cghost .sb-tile{will-change:auto}\n",".sb-chalo","")
cut(".sb-bal{position:absolute;","/* «de siste få»","")
s=s.replace(".sb-amb s{display:none!important}","").replace(".sb-bal,.sb-bal>i,","").replace("  .sb-br>.sb-hw{animation:none}.sb-amb{display:none}\n","  .sb-amb{display:none}\n")
cut("  .sb-z,.sb-tw,.sb-rain,","}\n`;","")
cut("// ── CSS-nøkkelbilder for pynt","const AMB_B =","const BK_GROUPS = 12;                                     // blunkegrupper\n// stemningslag: tre myke lys\n")
cut("const AMB_I = [","\nconst CSS = `","")
cut("  // stemning: myke lys og støvkorn","  const wantL = ","")
# sprites
cut("  // Hver figur: div.sb-tile med lagene","  function makeSprite(tile) {","""  // Hver figur er en post i ink.js: bilder (bein, kropp, kasse, noter) + plass, vipp, skvis og gjennomsiktighet. Ingen DOM.
  // «el» er bare et håndtak med remove(), så resten av koden kan rydde som før.
  function holder(id, base) { const f = ink.add(id, base); return { f, el: { remove() { ink.remove(f); } }, bl: false, lo: null, hi: null, ov: null }; }
""")
cut("    const el = document.createElement('div'); el.className = 'sb-tile';\n    el.style.width = el.style.height = (100 / N) + '%';\n    el.innerHTML = SPRITE_HTML;\n    tilesL.appendChild(el);\n    // pust","    const bk = (h >>> 7)","    const h = (tile.id * 2654435761) >>> 0;\n") if False else None
i=s.index("  function makeSprite(tile) {");j=s.index("    const bk = (h >>> 7)",i)
s=s[:i]+"  function makeSprite(tile) {\n    const h = (tile.id * 2654435761) >>> 0;\n"+s[j:]
rr("...holder(el), x: 0, y: 0, rot: 0, sc: 1,","...holder(tile.id), x: 0, y: 0, rot: 0, sc: 1,")
rr("parts: null, tf: '', ops: '', zs: '', facing: 'F'","parts: null, facing: 'F'")
cut("  // pynt (z z z, sky, glitter, sirkusring) som HTML-elementer","  // ny størrelse, ny skjermtetthet","""  // pass 10: et poseskifte bytter bildet i ink.js; tegninger som kommer igjen (gange, blunk) ligger ferdige (tilecanvas.js).
  const layerDpr = () => dprC || (dprC = Math.min(Q.scale, Math.min(3, Math.max(1, window.devicePixelRatio || 1))));
  let dprC = 0;
  function setLayer(L, str, shut) { const c = TC.show(L, str, ink.k, shut); if (c) spend(c); }
  // brettets canvas følger bredden og skjermtettheten; hjørnet legges på en hel skjermpiksel
  function sizeInk() {
    if (!N) return; const w = boardW(), k = layerDpr(), b = tilesL.getBoundingClientRect(), off = v => { const q = (v - 8) * k; return zoom.s === 1 && Q.scale >= (window.devicePixelRatio || 1) ? (Math.round(q) - q) / k : 0; };
    ink.font(getComputedStyle(boardEl).fontFamily); ink.size(w, N, k, off(b.left), off(b.top));
  }
""")
cut("  function repaintLayers(lost) {","  function setParts(h, p, seedId) {","""  function repaintLayers() {
    dprC = 0; if (!N) return; sizeInk();
    for (const sp of sprites.values()) for (const h of [sp, sp.ghost]) if (h) { const f = h.f; if (h.lo != null) TC.show(f.lo, h.lo, ink.k); if (h.hi != null) TC.show(f.hi, h.hi, ink.k, h.bl); if (f.ov && h.ov != null) TC.show(f.ov, h.ov, ink.k); if (f.pr && h.prs != null) TC.show(f.pr, h.prs, ink.k, false, true); }
    ink.all();
  }
""")
cut("    if (p.lo !== h.lo)","  // pust av/på","""    if (p.lo !== h.lo) { h.lo = p.lo; setLayer(h.f.lo, p.lo); }
    if (p.hi !== h.hi) { h.hi = p.hi; setLayer(h.f.hi, p.hi, h.bl); }
    if (p.ov !== h.ov) { h.ov = p.ov; if (p.ov || h.f.ov) setLayer(ink.layer(h.f, 'ov'), p.ov); }
    ink.setDeco(h.f, p.deco);
  }
""")
rr("    if (want === sp.br) return;\n    sp.br = want;\n    sp.el.classList.toggle('sb-br', !!want); sp.el.classList.toggle('sb-deep', want === 'd');","    if (want !== sp.br) { sp.br = want; ink.breath(sp.f, want); }")
cut("    if (!sp.prEl) {","  // Vending: forfra","    if (!str && !sp.f.pr) return;\n    TC.show(ink.layer(sp.f, 'pr'), str, ink.k, false, true); spend(1);\n  }\n")
cut("    let tf = `translate(${((sp.x + sp.ox)","    setBreath(sp);\n    if (sp.ghost) paintGhost(sp);","""    // vekt-skift/skvis rundt føttene (46 % under midten). 0,1° / 0,002 er under en tidels piksel: færre bilder i tomgang
    const lean = sp.lean ? Math.round(sp.lean * 10) / 10 : 0, qx = sp.qx === 1 ? 1 : Math.round(sp.qx * 500) / 500, qy = sp.qy === 1 ? 1 : Math.round(sp.qy * 500) / 500;
    const X = Math.round((sp.x + sp.ox) * 1e4) / 1e4, Y = Math.round((sp.y + sp.oy) * 1e4) / 1e4, rot = sp.rot ? Math.round(sp.rot * 100) / 100 : 0, sc = sp.sc;
    // rolig tomgang: figuren glir kort mellom bildene, og et vekt-skift glir hele veien til målet (langt). Ny plass: rett dit
    const ease = calmNow && !sp.anim && !sp.place ? (sp.soft ? 2 : 1) : 0; sp.place = false;
    if (ink.put(sp.f, X, Y, lean, qx, qy, rot, sc, Math.max(0, sp.op), Math.round(sp.z || (10 + sp.y * 2)), ease)) spend(1);
""")
rr("  const inkCv = document","  const inkCv = document") 
cut("    // alt etter grunnflyttingen (vekt-skift/skvis med sine","  function anim(sp, dur, fn, o = {}) {","""    // samme vipp, skvis og størrelse som figuren – bare en annen plass (ingen glid: den hopper fra kant til kant)
    const v = sp.f.v; ink.put(g.f, g.x, g.y, v[2], v[3], v[4], v[5], v[6], 1, sp.f.z, 0); ink.breath(g.f, sp.br);
  }
  function addGhost(sp) {
    if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    sp.ghost = { ...holder(sp.id, sp.f), x: -10, y: -10, shown: null };
  }
""")
rr("        if (sp.ease) { sp.ease = 0; sp.el.classList.remove('sb-ease', 'sb-soft'); }   // ny plass: ingen CSS-glid dit\n","")
cut("  function shutEyes(sp, on) {","  function blinkTick(now) {","  function shutEyes(sp, on) { sp.bl = on; if (sp.hi != null) TC.show(sp.f.hi, sp.hi, ink.k, on); }\n")
# breath hold in a drag
cut("  let frozen = null;\n","  const clearDr = ","")
rr("  const clearDr = () => { for (const e of boardEl.querySelectorAll('.sb-dr')) e.classList.remove('sb-dr'); thawBreath(); };","  const clearDr = () => { ink.hold(false); ink.line(null); };")
rr("    freezeBreath();   // først, mens stilen ennå er ren\n","    ink.hold(true); ink.line(axis, idx);   // pust og støv står stille mens linja dras; linja får sitt eget smale canvas\n")
rr("    for (const sp of d.sprites) { sp.el.classList.add('sb-dr'); if (sp.ghost) sp.ghost.el.classList.add('sb-dr'); }\n","")
# loop
rr("  let idleTimer = 0;\n","""  let idleTimer = 0;
  // figurene males på slutten av brettets bilde. Går løkka ikke, males de når noe har endret seg, og ellers ~12 ganger i sekundet (pust, støv)
  let inkT = 0, inkRaf = 0, inkAt = 0, inFrame = false;
  function inkSoon() { if (inFrame || raf || inkRaf || destroyed) return; clearTimeout(inkT); inkT = 0; inkRaf = requestAnimationFrame(now => { inkRaf = 0; if (!raf) inkPaint(now); }); }
  function inkPaint(now) {
    if (destroyed) return;
    const tick = !paused && now - inkAt >= inkMs() - 9; if (tick) inkAt = now;
    if (tick || ink.dirty || ink.gliding) ink.draw(now, tick);
    if (raf || inkRaf || paused) return;
    if (ink.gliding || ink.alive) { clearTimeout(inkT); inkT = setTimeout(() => { inkT = 0; if (!document.hidden) inkSoon(); }, ink.gliding ? 20 : Math.max(8, inkMs() - (performance.now() - now) - 9)); }
  }
  const inkMs = () => (ink.winter ? Math.min(Q.tick, 66) : Q.tick) * (resting ? 1.2 : 1);
""")
rr("  function frame(now) {\n    raf = 0;\n    if (destroyed || paused) return;","  function frame(now) { inFrame = true; try { frame1(now); } finally { inFrame = false; } if (!destroyed) inkPaint(now); }\n  function frame1(now) {\n    raf = 0;\n    if (destroyed || paused) return;\n    if (busy || drag) QL.note(now - lastReal, drag ? 'drag' : 'play');")
rr("  const tileW = () => boardW() / N,","  const tileW = () => boardW() / N,",0)
rr("  let bwCache = 0, fxOff = null;","  let bwCache = 0, fxOff = null;")
rr("  const relay = () => { TC.release(); repaintLayers(true); };\n  tilesL.addEventListener('contextrestored', relay, true); TC.onRestored(relay);\n  const onVis = () => { if (!document.hidden) repaintLayers(true); };","  const onVis = () => { if (!document.hidden) { ink.all(); kick(); } };")
# coach
rr("coach.dimmed) { sp.dim = 1; }","coach.dimmed) { setDim(sp, 1); }")
rr("if (rec) css(sp.el, 'opacity', dim.toFixed(3)); else sp.dim = dim; }","if (rec) (c.dimRec ??= [])[rec.n] = dim; else setDim(sp, dim); }")
rr("    if (c.dimmed) for (const sp of c.dimmed) sp.dim = 1;\n","")
rr("  function buildGhost() {","  const setDim = (sp, v) => ink.dim(sp.f, v);\n  function buildGhost() {")
rr("    if (c.anims && !reduced) {\n","    if (c.anims && !reduced) {\n      // figurene i linja blekes med i samme takt (de ligger på brettets canvas, ikke i opptaket)\n      if (c.dimmed && c.dimRec) { const v = c.dimRec[Math.min(c.dimRec.length - 1, Math.round(c.t % c.t7 / (1000 / 30)))] ?? 1; for (const sp of c.dimmed) setDim(sp, v); }\n")
rr("    rec = new Map(); rec.n = 0;\n","    rec = new Map(); rec.n = 0; c.dimRec = null;\n")
cut("        const el = sp.el.cloneNode(true);","        const x = row ? i + k : c.idx","""        // et lite canvas for seg (brukes bare her): samme bilder som figuren har nå
        const el = document.createElement('div'); el.className = 'sb-tile'; el.style.width = el.style.height = (100 / N) + '%'; el.appendChild(ghostPic(sp));
""")
rr("        el.classList.remove('sb-br', 'sb-deep', 'sb-dr', 'sb-bl');\n","")
rr("  const setDim = (sp, v)","""  function ghostPic(sp) {
    const cv = document.createElement('canvas'), k = ink.scale, L = [sp.f.lo, sp.f.hi, sp.f.ov].map(l => l && l.e).filter(e => e && e.c); let x0 = 0, y0 = 0, x1 = 1, y1 = 1;
    for (const e of L) { x0 = Math.min(x0, e.x); y0 = Math.min(y0, e.y); x1 = Math.max(x1, e.x + e.w); y1 = Math.max(y1, e.y + e.h); }
    cv.width = x1 - x0; cv.height = y1 - y0; const g = cv.getContext('2d', { willReadFrequently: true }); for (const e of L) g.drawImage(e.c, e.x - x0, e.y - y0);
    cv.style.cssText = `left:${x0 / k}px;top:${y0 / k}px;width:${cv.width / k}px;height:${cv.height / k}px`; return cv;
  }
  const setDim = (sp, v)""")
rr("amb.classList.toggle('sb-winter', on);","ink.ambient(!reduced && Q.amb, on);")
rr("sprites.clear(); TC.rest();","sprites.clear(); if (inkRaf) cancelAnimationFrame(inkRaf); clearTimeout(inkT); setTimeout(() => ink.destroy(), 450); TC.rest(); offQ();")
rr("        if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(idleTimer); idleTimer = 0;\n        boardEl","        if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(idleTimer); idleTimer = 0; clearTimeout(inkT);\n        boardEl")
cut("    debugPerf() {","    destroy() {","""    debugPerf() { return { canvasBytes: inkCv.width * inkCv.height * 4, painter: { ...TC.stats, ...TC.memory() }, painted: ink.painted, areaMP: ink.area / 1e6, quality: Q.level, resting, domOps, active: [...sprites.values()].filter(sp => !sp.rest || sp.lbusy).map(sp => [sp.id, sp.lbusy ? 1 : 0, life.active(sp.id), sp.gD ? 1 : 0, sp.anim ? 1 : 0, sp.key]) }; },          // testhjelp
    debugFigs() { return { cv: inkCv, k: ink.scale, tile: ink.k * 100, figs: ink.probe(), band: ink.band, ink }; },
""")
rr("import { createInk } from './ink.js';","import { Q, QL } from './quality.js';                    // kvalitetstrinn for trege telefoner\nimport { createInk } from './ink.js';")
rr("  const onResize = () => { repaintLayers();","""  // et nytt kvalitetstrinn tas i bruk når ingen drar og ingen runde går
  const offQ = QL.on(() => { const go = () => { if (destroyed) return; if (drag || busy) { setTimeout(go, 200); return; } dprC = 0; repaintLayers(); syncFrame(); paintFloor(); ink.ambient(!reduced && Q.amb, winter); }; go(); });
  const onResize = () => { repaintLayers();""")
rr("bwCache = boardEl.clientWidth || 0;","bwCache = boardEl.clientWidth || 0;")
rr("      ropeEls.forEach(e => e && e.remove()); ropeEls.length = 0;\n","      ropeEls.forEach(e => e && e.remove()); ropeEls.length = 0; dprC = 0; sizeInk();\n")
rr("  let reduced = reducedMotion();","  let reduced = reducedMotion(); ink.still(reduced); ink.ambient(!reduced && Q.amb, false);")
rr("    reduced = reducedMotion(); fx?.theme?.();","    reduced = reducedMotion(); ink.still(reduced); fx?.theme?.();")
rr("  const ink = createInk(","  QL.open(); const ink = createInk(")
open(D+'/js/board.js','w').write(s)
ed('stage.js',[
 ("// show a freshly painted canvas in `host` now, and swap it for a plain image a moment later: a canvas is handed to the\n// compositor again on every frame even when nothing changes in it, an image is not\n","""// show a freshly painted canvas in `host`: its picture is handed over to still canvases (bitmaprenderer), so the old one is freed at once
// and the compositor has nothing to do while they rest. parts: the pieces that are shown, [x, y, w, h] in CSS px of a square `side` wide
// (the rim is four strips: its middle is empty and never seen). The painted canvas is emptied.
const BR = (() => { try { return typeof OffscreenCanvas !== 'undefined' && !!document.createElement('canvas').getContext('bitmaprenderer') && !!new OffscreenCanvas(2, 2).getContext('2d'); } catch (e) { return false; } })();
export function show(host, cv, side = 1, parts = [[0, 0, 1, 1]]) {
  if (!BR) return showImg(host, cv);
  let L = host.__pics; if (!L || L.length !== parts.length || L[0].parentNode !== host) { host.textContent = ''; L = host.__pics = parts.map(() => host.appendChild(document.createElement('canvas'))); }
  const W = cv.width, k = W / side, pc = v => (v / W * 100).toFixed(4) + '%';
  parts.forEach(([x, y, w, h], i) => {
    const X = Math.round(x * k), Y = Math.round(y * k), w1 = Math.min(W, Math.round((x + w) * k)) - X, h1 = Math.min(W, Math.round((y + h) * k)) - Y;      // the strips meet on whole pixels and never overlap
    const o = new OffscreenCanvas(w1, h1); o.getContext('2d', { willReadFrequently: true }).drawImage(cv, X, Y, w1, h1, 0, 0, w1, h1);
    (L[i].__br ||= L[i].getContext('bitmaprenderer')).transferFromImageBitmap(o.transferToImageBitmap()); L[i].style.cssText = `inset:auto;left:${pc(X)};top:${pc(Y)};width:${pc(w1)};height:${pc(h1)}`;
  });
  cv.width = cv.height = 1;
}
// older browsers: the canvas now, and a plain image a moment later
"""),
 ("export function show(host, cv, wait = 350) {","function showImg(host, cv, wait = 350) {"),
 ("piecePx < 2e6 ||","piecePx < 1e6 ||"),
 ("Math.min(3, Math.max(1, window.devicePixelRatio || 1));","Math.min(Q.scale, Math.min(3, Math.max(1, window.devicePixelRatio || 1)));"),
 ("import { hasSpr, sprRaw, loadPack } from './sprites.js';","import { hasSpr, sprRaw, loadPack } from './sprites.js';\nimport { Q } from './quality.js';"),
])
b=open(D+'/js/board.js').read()
x="    STG.show(frmEl, rimCv);\n"; assert b.count(x)==1
b=b.replace(x,"    { const p = STG.dpr(), q = frmEl.getBoundingClientRect(), a = v => (Math.round(v * p) / p - v).toFixed(3); frmEl.style.translate = `${a(q.left)}px ${a(q.top)}px`; }\n    { const m = rim + out, L = b + 2 * m, e = m + 1; STG.show(frmEl, rimCv, L, [[0, 0, L, e], [0, L - e, L, e], [0, e, e, L - 2 * e], [L - e, e, e, L - 2 * e]]); }\n")
x="'wear', 'fx', 'stageo'"; assert b.count(x)==1
b=b.replace(x,"...(hasSpr('wear.lift.0') || (level?.id | 0) > 3 || level?.tour ? ['wear'] : []), 'fx', 'stageo'")
open(D+'/js/board.js','w').write(b)
b=open(D+'/js/board.js').read()
for x,y in [("holeL, luckL, amb, snowL","holeL, luckL, snowL"),(".sb-bg,.sb-amb{border-radius",".sb-bg{border-radius"),(".sb-voids .sb-bg,.sb-voids .sb-amb{",".sb-voids .sb-bg{"),(".sb-board.sb-3d.sb-voids .sb-bg,.sb-board.sb-3d.sb-voids .sb-amb{",".sb-board.sb-3d.sb-voids .sb-bg{"),("  .sb-amb{display:none}\n","")]:
    assert b.count(x)==1,x; b=b.replace(x,y)
i=b.index("/* stemning: tre myke");j=b.index(".sb-rope{",i);b=b[:i]+b[j:]
i=b.index("// stemningslag: tre myke lys");j=b.index("const CSS = `",i);b=b[:i]+b[j:]
open(D+'/js/board.js','w').write(b)
ed('stage.js',[("  g.font = `800 ${(cs * .19)","""  // three soft lights that lie over the floor (they used to drift, a pixel a second, as three big layers of their own)
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .11; const B = o.well * p;
  for (const [c, x, y] of [['#f4a72c', .025, -.1], ['#a46cf0', .225, .475], ['#3fa7f5', .3, 0]]) { const X = (x * .75 + .375) * B, Y = (y * .75 + .375) * B, r = .3975 * B, q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, c); q.addColorStop(.96, c + '00'); g.fillStyle = q; g.fillRect(X - r, Y - r, 2 * r, 2 * r); }
  g.restore();
  g.font = `800 ${(cs * .19)""")])
ed('fx.js',[("const d = Math.min(2, window.devicePixelRatio || 1);","const d = Math.min(Q.fxDpr, window.devicePixelRatio || 1);"),
 ("const k = (reducedMotion() ? .4 : 1) *","const k = (reducedMotion() ? .4 : 1) * Q.dens *"),
 ("import { sprRaw, loadPack } from './sprites.js';","import { sprRaw, loadPack } from './sprites.js';\nimport { Q } from './quality.js';")])
b=open(D+'/js/stage.js').read(); assert b.count("getContext('2d')")>=2
b=b.replace("c.getContext('2d')","c.getContext('2d', { willReadFrequently: true })"); open(D+'/js/stage.js','w').write(b)
b=open(D+'/js/board.js').read(); x="cv.height = q.r[3]; cv.getContext('2d')"; assert b.count(x)==1
b=b.replace(x,"cv.height = q.r[3]; cv.getContext('2d', { willReadFrequently: true })"); open(D+'/js/board.js','w').write(b)
import subprocess
shutil.copy(S+'quality.js',D+'/js/quality.js')
for l in subprocess.run("grep -nE \"sb-hw|sb-br|TC\\.|tileW\\(|\\.loEl|\\.hiEl|\\.ovEl|\\.prEl|SPRITE_HTML|GLIT|DECO\\b|BDAY_BALLOON|sp\\.el\\.(style|class)|sb-dr\\b|frozen|bezier\\(|breathEase|ghostBreath|setDeco|sb-z|repaintLayers|resting = |bwCache\" "+D+"/js/board.js | cut -c1-210",shell=True,capture_output=True,text=True).stdout.split('\n'): print(l)

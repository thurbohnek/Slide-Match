import re,sys
J='/home/user/skyv/game/js/'
def ed(f,reps):
    s=open(J+f).read()
    for a,b in reps:
        assert s.count(a)==1,(f,s.count(a),a[:90])
        s=s.replace(a,b)
    open(J+f,'w').write(s)
ed('sprites.js',[
("const crop = (q, box) => { const r = q.r;\n","""// References instead of crops: while sprRefs(true) is on, a sprite is written <image class="spr" data-s="name" …> without a file.
// tilecanvas.js paints these (the board); sprExpand(markup) turns them into ordinary crops for use in an <svg>.
let REF = false;
export function sprRefs(on) { const was = REF; REF = !!on; return was; }
export const sprExpand = s => s.replace(/<image class="spr" data-s="([^"]*)"((?: transform="[^"]*")?) x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)"\\/>/g, (m, k, t, x, y, w, h) => { const q = S.get(k); if (!q) return ''; const e = crop(q, `x="${x}" y="${y}" width="${w}" height="${h}"`); return t ? `<g${t}>${e}</g>` : e; });
// the sprite behind an href in finished markup (atlas or blob)
const byUrl = new Map();
export const sprByUrl = u => S.get(byBlob.get(u)) || byUrl.get(u) || null;
const crop = (q, box) => { const r = q.r;
  if (REF && q.k) return `<image class="spr" data-s="${q.k}" ${box}/>`;
"""),
("  if (mir && q.b) return el.replace('<image ', '<image transform=\"matrix(-1 0 0 1 100 0)\" ');","  if (mir && REF && q.k) return el.replace(' x=\"', ' transform=\"matrix(-1 0 0 1 100 0)\" x=\"');\n  if (mir && q.b) return el.replace('<image ', '<image transform=\"matrix(-1 0 0 1 100 0)\" ');"),
("  const k = a + '|' + b, st = pairs.get(k);","  if (REF) return '';\n  const k = a + '|' + b, st = pairs.get(k);"),
("      have.add(name); ver++;","      byUrl.set(img.src, { a: img.src, img }); have.add(name); ver++;"),
])
ed('figures.js',[
("function tilePartsRaw(tile,pose,opts){const l0=LOD;LOD=1;try{return tilePartsRaw0(tile,pose,opts)}finally{LOD=l0}}",
 "// brettet maler på canvas (tilecanvas.js): bilder skrives som navn (sprRefs), ikke som utsnitt\nfunction tilePartsRaw(tile,pose,opts){const l0=LOD,r0=sprRefs(true);LOD=1;try{return tilePartsRaw0(tile,pose,opts)}finally{LOD=l0;sprRefs(r0)}}"),
("import {sprPair, ","import {sprRefs, sprPair, "),
])
s=open(J+'board.js').read()
i=s.index("  // Et SVG-lag holder de siste tegningene som skjulte <g>-er"); j=s.index("  function setParts(h, p, seedId) {")
s=s[:i]+"""  // pass 9 (ytelse): lagene er <canvas>, malt fra de samme SVG-strengene (tilecanvas.js). Et poseskifte gir ingen DOM-
  // endring, ingen stil og ingen layout; tegninger som kommer igjen (gange, blunk) hentes som ferdige bilder.
  // Innhold canvas-maleren ikke kjenner vises som <svg> i samme lag, som før.
  const tileW = () => boardW() / N, layerDpr = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  function setLayer(L, str, shut) { const c = TC.show(L, str, tileW(), layerDpr(), shut); if (c) spend(c); }
  // lag som sjelden brukes (kasse o.l.) lages først når de trengs
  function lateLayer(h, key, cls, before) {
    if (h[key]) return h[key];
    const cv = document.createElement('canvas'); cv.className = cls; cv.setAttribute('aria-hidden', 'true'); h.el.insertBefore(cv, before);
    return (h[key] = TC.makeLayer(cv, [16, 40, 84, 100]));
  }
  // ny størrelse, ny skjermtetthet eller tapt canvas: samme tegninger i ny oppløsning
  function repaintLayers(lost) {
    if (!N) return;
    for (const sp of sprites.values()) for (const h of [sp, sp.ghost]) if (h) for (const [k, s, shut] of [['loEl', h.lo], ['hiEl', h.hi, h.bl], ['ovEl', h.ov], ['prEl', h.prs]]) if (h[k] && s != null) { if (lost) h[k].str = null; TC.show(h[k], s, tileW(), layerDpr(), shut); }
  }
"""+s[j:]
for a,b in [
("""    // pass 8: malene (TPL) gjør en gammel tegning billig å hente fram, så figuren holder bare noen få selv
    const keep = h.walkKeep ? KEEP_WALK : h.eg > .01 ? KEEP_EAGER : KEEP_IDLE;
    if (p.lo !== h.lo) { h.lo = p.lo; setLayer(h.loEl, p.lo, keep); } else if (h.loEl.__c && h.loEl.__c.size > keep) trimLayer(h.loEl, keep);
    if (p.hi !== h.hi) { h.hi = p.hi; setLayer(h.hiEl, p.hi, keep); } else if (h.hiEl.__c && h.hiEl.__c.size > keep) trimLayer(h.hiEl, keep);
    if (p.ov !== h.ov) { h.ov = p.ov; h.ovEl.innerHTML = p.ov; }
""","""    if (p.lo !== h.lo) { h.lo = p.lo; setLayer(h.loEl, p.lo); }
    if (p.hi !== h.hi) { h.hi = p.hi; setLayer(h.hiEl, p.hi, h.bl); }
    if (p.ov !== h.ov) { h.ov = p.ov; if (p.ov || h.ovEl) setLayer(lateLayer(h, 'ovEl', 'sb-ov', h.df), p.ov); }
"""),
("""      sp.prEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      sp.prEl.setAttribute('class', 'sb-pr'); sp.prEl.setAttribute('viewBox', '0 0 100 100'); sp.prEl.setAttribute('aria-hidden', 'true');
      sp.el.appendChild(sp.prEl);
    }
    sp.prEl.innerHTML = str; spend(1);""","""      lateLayer(sp, 'prEl', 'sb-pr', null);
    }
    TC.show(sp.prEl, str, tileW(), layerDpr()); spend(1);"""),
("""'<div class="sb-db"></div><svg class="sb-lo" viewBox="0 0 100 100" aria-hidden="true"></svg><div class="sb-hw"><svg class="sb-hi" viewBox="0 0 100 100" aria-hidden="true"></svg></div><svg class="sb-ov" viewBox="0 0 100 100" aria-hidden="true"></svg><div class="sb-df"></div>'""",
 """'<div class="sb-db"></div><canvas class="sb-lo" aria-hidden="true"></canvas><div class="sb-hw"><canvas class="sb-hi" aria-hidden="true"></canvas></div><div class="sb-df"></div>'"""),
("return { el, db: c[0], loEl: c[1], hiEl: c[2].firstChild, ovEl: c[3], df: c[4], lo: null,","return { el, db: c[0], loEl: TC.makeLayer(c[1], [16, 64, 84, 104]), hiEl: TC.makeLayer(c[2].firstChild, [8, 0, 92, 88]), ovEl: null, df: c[3], bl: false, lo: null,"),
("svg.sb-lo (skygge+bein) · svg.sb-hi (","canvas.sb-lo (skygge+bein) · canvas.sb-hi ("),
("//  CSS) · svg.sb-ov (kasse","//  CSS) · canvas.sb-ov (kasse") if "//  CSS) · svg.sb-ov (kasse" in s else ("· svg.sb-ov (kasse","· canvas.sb-ov (kasse"),
("for (const e of bkEls) e.classList.remove('sb-bl'); bkEls.length = 0; }","for (const e of bkEls) shutEyes(e, false); bkEls.length = 0; }"),
("{ sp.el.classList.add('sb-bl'); bkEls.push(sp.el); }","{ shutEyes(sp, true); bkEls.push(sp); }"),
("  function blinkTick(now) {","  function shutEyes(sp, on) { sp.bl = on; if (sp.hiEl.svg) sp.el.classList.toggle('sb-bl', on); else if (!on) sp.el.classList.remove('sb-bl'); if (sp.hi != null) TC.show(sp.hiEl, sp.hi, tileW(), layerDpr(), on); }\n  function blinkTick(now) {"),
(""".sb-tile>svg{position:absolute;inset:0;display:block;width:100%;height:100%;overflow:visible}""",""".sb-tile canvas{position:absolute;display:block}
.sb-tile .sb-lsvg{position:absolute;inset:0;display:block;width:100%;height:100%;overflow:visible}"""),
(".sb-lo>g,.sb-hi>g{display:none}\n",""),
(".sb-hw>svg{position:absolute;inset:0;display:block;width:100%;height:100%;overflow:visible}\n",""),
(".sb-hi .ey{transform-box",".sb-hw .ey{transform-box"),
(".sb-tile>svg.sb-pr{z-index:1}",".sb-tile>.sb-pr{z-index:1}"),
("        for (const g of el.querySelectorAll('svg.sb-lo > g, svg.sb-hi > g')) if (g.style.display !== 'inline') g.remove();\n",
 "        { const a = sp.el.querySelectorAll('canvas'); el.querySelectorAll('canvas').forEach((cv, j) => { if (a[j].width && a[j].height) cv.getContext('2d').drawImage(a[j], 0, 0); }); }   // en klonet canvas er tom\n"),
("if (syncLook()) kick(); syncFrame(); paintFloor(); if (coach","if (syncLook()) kick(); repaintLayers(); syncFrame(); paintFloor(); if (coach"),
("  const onResize = () => { if (coach","  tilesL.addEventListener('contextrestored', () => { TC.release(); repaintLayers(true); }, true);\n  const onResize = () => { repaintLayers(); if (coach"),
("      cascEl.remove(); wrap.remove(); sprites.clear();","      cascEl.remove(); wrap.remove(); sprites.clear(); TC.release();"),
("import * as STG from './stage.js';","import * as TC from './tilecanvas.js';                     // figurene males på canvas (samme tegninger som figures.js gir)\nimport * as STG from './stage.js';"),
]:
    assert s.count(a)==1,(s.count(a),a[:100]); s=s.replace(a,b)
s=re.sub(r"debugPerf\(\) \{ let n = 0; for .*?return \{ tplHit, tplMiss, tpl: TPL\.size, layers: n,","debugPerf() { let n = 0, px = 0; for (const cv of tilesL.querySelectorAll('canvas')) { n++; px += cv.width * cv.height; } return { canvases: n, canvasBytes: px * 4, painter: { ...TC.stats, ...TC.memory() },",s,count=1)
open(J+'board.js','w').write(s)
s=open(J+'tilecanvas.js').read()
for a,b in [
("import { sprRaw, sprByUrl, packVersion }","import { sprRaw, sprByUrl, sprExpand, packVersion }"),
("else if (geo.includes(n)) a[n] = v; else","else if (geo.includes(n)) a[n] = v; else if (n === 'data-s') a.s = v; else"),
("      let s, r; if (crop) {","      let s, r; if (a.s) { s = sprRaw(a.s); r = s && s.r; } else if (crop) {"),
("L.svg.innerHTML = str;","L.svg.innerHTML = sprExpand(str);"),
("export function clearBitmaps() { dropBits(); }","// between boards: everything that can be made again\nexport function release() { dropBits(); lists.clear(); paths.clear(); cuts.clear(); cutPx = 0; temps.length = 0; }"),
("s.left = L.x / dpr + 'px'; s.top = L.y / dpr + 'px'; s.width = L.w / dpr + 'px'; s.height = L.h / dpr + 'px';","const p = v => (v / k).toFixed(4) + '%'; s.left = p(L.x); s.top = p(L.y); s.width = p(L.w); s.height = p(L.h);"),
]:
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
open(J+'tilecanvas.js','w').write(s)

p='/home/user/skyv/game/js/figures.js'; s=open(p).read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,('COUNT',s.count(a),a[:90]); s=s.replace(a,b)
rep("CH1={hs:1.3,hy:2,bx:1.12,aw:14,lw:13,hd:1.3,ft:1.16,ek:1.28,mk:63,sx:1.5};","CH1={hs:1.38,hy:4,bx:1.2,aw:15,lw:14,hd:1.4,ft:1.25,ek:1.35,mk:65,sx:2.5},CH2={...CH1,hs:1.28,hy:5};")
rep("let CH=CH0;","let CH=CH0;const chFor=look=>!look.small||!figReady(look.hood)?CH0:look.hood==='bunny'||look.hood==='unicorn'?CH2:CH1;   // høye ører/horn: litt mindre hode, så de ikke dekker ruta over")
rep("look.small&&figReady(look.hood)?CH1:CH0","chFor(look)",3)
rep("CH===CH1?62:56","CH===CH0?56:62")
rep("const SMALL=CH1.hs;","const SMALL=1.14;   // (tegnet reserve)")
rep("translate(${x} ${f1(+y+2.4+CH1.hy)}) scale(${SMALL})","translate(${x} ${f1(+y+2.4+CH.hy)}) scale(${CH===CH0?SMALL:CH.hs})")
rep("function extraOv(tile,look,hx,hy,raw){const s=","function extraOv(tile,look,hx,hy,raw){const c0=CH;CH=chFor(look);try{return extraOv1(tile,look,hx,hy,raw)}finally{CH=c0}}\nfunction extraOv1(tile,look,hx,hy,raw){const s=")
# LOD trimming
rep("""<circle cx="${f1(x-.8)}" cy="${f1(ey+1.5)}" r=".5" fill="#fff" opacity=".75"/>`;""","""${LOD?'':`<circle cx="${f1(x-.8)}" cy="${f1(ey+1.5)}" r=".5" fill="#fff" opacity=".75"/>`}`;""")
rep("""1)"><circle cx=".3" cy=".6" r="${f1(r+.35)}" fill="${dk}" opacity=".45"/>""","""1)">${LOD?'':`<circle cx=".3" cy=".6" r="${f1(r+.35)}" fill="${dk}" opacity=".45"/>`}""")
rep("""<g transform="translate(0 0)${big?' scale(1.62)':''}">${glyph(ci,0,0,dk)}</g></g>`}""","""${big?`<g transform="scale(1.62)">${glyph(ci,0,0,dk)}</g>`:glyph(ci,0,0,dk)}</g>`}""")
open(p,'w').write(s)
p='/home/user/skyv/game/js/board.js'; s=open(p).read()
rep("const SMALL_PX = 56;","const SMALL_PX = 140;      // pass 9: den runde leketøysfiguren (stort hode, votter) på alle vanlige brett")
open(p,'w').write(s)
p='/home/user/skyv/game/js/sprites.js'; s=open(p).read()
rep("const crop = (q, box) => { const r = q.r;","const crop = (q, box) => { const r = q.r;\n  if (q.b) return `<image class=\"spr\" ${box} href=\"${q.b}\" preserveAspectRatio=\"none\"/>`;")
rep("      have.add(name); ver++;","      have.add(name); if (FIG_PACKS.test(name)) cut(name, p, img); ver++;")
rep("export function loadPack(name) {","""// Figure parts: the atlas works at once (cropped by a nested <svg>), and in the background every part becomes its own small
// blob image: half the elements and ~15 % less paint cost than crops (measured, art/rig/bench.cjs). Front and side first.
const FIG_PACKS = /^(rig|rare|outfit|wear.*|h(bear|bunny|cat|frog|dino|unicorn))$/, byBlob = new Map();
async function cut(name, p, img) {
  if (typeof document === 'undefined' || !HTMLCanvasElement.prototype.toBlob) return;
  const rank = k => { const m = /\\.(\\d+)$/.exec(k), a = m ? +m[1] : 0; return a === 0 || a < 7 ? 0 : a === 900 || a === 2700 ? 1 : 2; };
  const names = Object.keys(p.s).sort((a, b) => rank(a) - rank(b));
  for (let i = 0; i < names.length; i += 8) {
    await Promise.all(names.slice(i, i + 8).map(k => new Promise(res => {
      const r = p.s[k], c = document.createElement('canvas'); c.width = r[2]; c.height = r[3];
      c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
      c.toBlob(b => { if (!b) return res(); const u = URL.createObjectURL(b), im = new Image();
        im.onload = () => { const q = S.get(k); q.i = im; q.b = u; byBlob.set(u, k); res(); }; im.onerror = () => res(); im.src = u; });
    })));
    await new Promise(r => setTimeout(r, 20));
  }
}
export function loadPack(name) {""")
i=s.index("export function sprAt("); j=s.index("}\n",s.index("return mir ?",i))+2
blk=s[i:j]
blk=blk.replace("  return mir ? `<g","  if (mir && q.b) return el.replace('<image ', '<image transform=\"matrix(-1 0 0 1 100 0)\" ');\n  return mir ? `<g")
s=s[:i]+blk+s[j:]
rep("  return markup.replace(/<svg class","""  markup = markup.replace(/(<image [^>]*?href=")(blob:[^"]*)"/g, (m, a, u) => { const k = byBlob.get(u), q = k && S.get(k); return q ? a + dataUrl(q.a, q.r[0], q.r[1], q.r[2], q.r[3]) + '"' : m; });
  return markup.replace(/<svg class""")
open(p,'w').write(s)

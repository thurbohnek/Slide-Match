p='/home/user/skyv/game/js/board.js'; s=open(p).read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("if (/^(rig|rare|","if (/^(fx|rig|rare|")
r("        el.style.left = ((c + ROPE_X - .02) / N * 100).toFixed(3) + '%'; el.style.width = (0.04 / N * 100).toFixed(3) + '%';\n","        const tile = ropeTile(), rw = tile ? .075 : .04;\n        el.style.left = ((c + ROPE_X - rw / 2) / N * 100).toFixed(3) + '%'; el.style.width = (rw / N * 100).toFixed(3) + '%'; if (tile) el.style.setProperty('--sb-rope', tile);\n")
r("const lightHex = c =>","""// tauet: én snodd omdreining fra atlaset, klippet ut én gang og gjentatt nedover
let ropeUri = '';
function ropeTile() {
  if (ropeUri) return ropeUri;
  const q = sprRaw('fx.rope'); if (!q) return '';
  try { const cv = document.createElement('canvas'); cv.width = q.r[2]; cv.height = q.r[3]; cv.getContext('2d').drawImage(q.img, q.r[0], q.r[1], q.r[2], q.r[3], 0, 0, q.r[2], q.r[3]); ropeUri = `url(${cv.toDataURL()})`; } catch (e) { ropeUri = ''; }
  return ropeUri;
}
const lightHex = c =>""")
r("import { hasSpr, spr, sprSvg, sprRaw, onPacks }","import { hasSpr, spr, sprRaw, onPacks }") if s.count("sprSvg")==1 else None
open(p,'w').write(s)

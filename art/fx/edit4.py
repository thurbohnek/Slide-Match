p='/home/user/skyv/game/js/figures.js'; s=open(p).read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("export const DECO={\n  z:`","// pass 9: tegnes med de 3D-tegnede figurene i pakken «fx» når den er lastet, ellers som før.\nconst DRAWN={\n  z:`")
r("  ring:`<svg viewBox=\"-23 -23 46 46\"","  ring:`<svg viewBox=\"-23 -23 46 46\"")
i=s.index("const DRAWN={"); j=s.index("\n};\n",i)
bl=s.index("  // ballong i snor: (0,0)",i)
assert bl<j
s=s[:bl]+"""};
const fxS=(vb,...parts)=>`<svg viewBox="${vb}" aria-hidden="true">${parts.join('')}</svg>`;
export const DECO={
  get z(){return hasSpr('fx.z')?fxS('-5 -5 10 10',spr('fx.z',{s:.44})):DRAWN.z},
  get cloud(){return hasSpr('fx.cloud')?fxS('-11 -9 22 13',spr('fx.cloud',{s:.42,y:-1.6})):DRAWN.cloud},
  get rain(){return hasSpr('fx.drop')?fxS('-11 4 22 8',spr('fx.drop',{s:.2,x:-4,y:7.6}),spr('fx.drop',{s:.17,x:1.4,y:8.4}),spr('fx.drop',{s:.2,x:6.4,y:7.2})):DRAWN.rain},
  twinkle:c=>hasSpr('fx.twk')&&/^#fff/i.test(c)?fxS('-6 -6 12 12',spr('fx.twk',{s:.42})):DRAWN.twinkle(c),
  get ring(){return hasSpr('fx.halo')?fxS('-23 -23 46 46',spr('fx.halo')):DRAWN.ring},
"""+s[bl:]
r("    const x=f1(q.x),y=f1(q.y),O=op<.995?","""    // 3D-tegnede småting (noter, puffer, hjerter, stein, ball); farget prikk og tekst tegnes fortsatt
    const S3={n:'fx.note1',f:'fx.puff1',h:'fx.heart',p:'fx.pebble',b:!q.c||q.c==='#ff6b6b'?'fx.pball':'',c:'fx.twk'}[q.k];
    if(S3&&hasSpr(S3)){const k=q.s||1,z=q.k==='n'?.36*k:q.k==='f'?(q.r||3)*.075:q.k==='h'?.4*k:q.k==='p'?.26:q.k==='b'?(q.r||3.2)/13:.42*k;s+=spr(S3,{x:q.x,y:q.y-(q.k==='n'?3.6:q.k==='c'?4.5:0),s:z,rot:q.k==='n'||q.k==='b'?q.r&&q.k==='n'?q.r:0:0,op});continue}
    const x=f1(q.x),y=f1(q.y),O=op<.995?""")
open(p,'w').write(s)
p='/home/user/skyv/game/js/board.js'; s=open(p).read()
r("      h.dk = key;\n","      h.dk = key;\n",1)
r("(fr ? 'F' + fr : '');\n    if (key !== h.dk) {","(fr ? 'F' + fr : '') + (deco && hasSpr('fx.z') ? '+' : '');\n    if (key !== h.dk) {")
# planks
r("""      return `<g transform="translate(${dx.toFixed(1)},${dy.toFixed(1)}) rotate(${rot.toFixed(1)} 50 ${y + h / 2})">""","""      if (hasSpr('fx.chip0')) return spr('fx.chip' + i, { x: 50 + dx, y: y + h / 2 + dy, s: 2.5 - i * .1, rot });
      return `<g transform="translate(${dx.toFixed(1)},${dy.toFixed(1)}) rotate(${rot.toFixed(1)} 50 ${y + h / 2})">""")
r("  // paint-regn\n","") if "  // paint-regn\n" in s else None
# activate float
r("`+${ev.points}<small>${NAMES[ev.kind] || ''}</small>`, { score: true })","`+${ev.points}<small>${NAMES[ev.kind] || ''}</small>`, { score: true, col: sp ? COLS[sp.tile.color] : HONEY })")
r("FX.puff(c + .5, r + .92, '#fff7ea', 3, { size: .38, power: .8, spread: 200 })","FX.puff(c + .5, r + .92, '#fff7ea', 2, { size: .34, power: .8, spread: 200 })")
# rope: rendered strand, cut from the atlas once
r(".sb-rope{position:absolute;top:0;border-radius:99px;background:repeating-linear-gradient(160deg,#d7a565 0 3px,#9a6a37 3px 6px);",".sb-rope{position:absolute;top:0;border-radius:99px;background:var(--sb-rope,repeating-linear-gradient(160deg,#d7a565 0 3px,#9a6a37 3px 6px)) 50% 100%/100% auto;")
open(p,'w').write(s)

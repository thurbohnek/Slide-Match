p='/home/user/skyv/game/js/figures.js'; s=open(p).read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,('COUNT',s.count(a),a[:90]); s=s.replace(a,b)
rep("const at3=(name,dx=0,dy=0)=>sprAt(name,dx,dy,FL<0);","""const at3=(name,dx=0,dy=0,sx,sy,ox,oy)=>sprAt(name,dx,dy,FL<0,sx,sy,ox,oy);
// små ruter (look.small): rundere leketøysfigur – stort hode, store øyne og votter, tykkere armer og bein. Rekkevidde og fotlinje er de samme.
// hs hode, hy hodet ned, bx kropp i bredden, aw/lw arm- og beintykkelse, hd hender, ft sko, ek øyne, mk magemerkets y
const CH0={hs:1,hy:0,bx:1,aw:11.6,lw:11,hd:1,ft:1,ek:1,mk:56,sx:0},CH1={hs:1.3,hy:2,bx:1.12,aw:14,lw:13,hd:1.3,ft:1.16,ek:1.28,mk:63,sx:1.5};
let CH=CH0;""")
rep("const SMALL=1.14;","const SMALL=CH1.hs;")
rep("translate(${x} ${f1(+y+2.4)}) scale","translate(${x} ${f1(+y+2.4+CH1.hy)}) scale")
# eyes
rep("function face3(hc,fy,yaw,o){","function face3(hc,fy,yaw,o){\n  const EK=CH.ek;")
rep("const k=Math.cos(r+(X<0?-E:E));if(k<.24)continue;const x=hc+X*ca+18.2*sa+lx*k,kk=.25+.75*k;e+=put(x,kk,off,g);if(bw)b+=put(x,kk,off,bw)}","const k=Math.cos(r+(X<0?-E:E));if(k<.24)continue;const x=hc+X*ca*(EK>1?1.08:1)+18.2*sa+lx*k,kk=.25+.75*k;e+=put(x,kk,off,g,1);if(bw)b+=put(x,kk,off,bw)}")
rep("const put=(x,k,off,g)=>`<g transform=\"translate(${f1(x)} 0)${k<.995?` scale(${Math.round(k*100)/100} 1)`:''}${off?` translate(${off} 0)`:''}\">${g}</g>`;","const put=(x,k,off,g,eye)=>{const K=eye?EK:1;return `<g transform=\"translate(${f1(x)} ${K>1?f1((fy-.4)*(1-K)):0})${k*K<.995||K>1?` scale(${Math.round(k*K*100)/100} ${K})`:''}${off?` translate(${off} 0)`:''}\">${g}</g>`};")
# front
rep("function drawFront(ci,o={},seed=0,look={},kind){\n","function drawFront(ci,o={},seed=0,look={},kind){const c0=CH;CH=look.small&&figReady(look.hood)?CH1:CH0;try{return drawFront0(ci,o,seed,look,kind)}finally{CH=c0}}\nfunction drawFront0(ci,o={},seed=0,look={},kind){\n")
rep("const SL=[40,47+by],SR=[60,47+by],HL=[45,72+by]","const SL=[40-CH.sx,47+CH.sx+by],SR=[60+CH.sx,47+CH.sx+by],HL=[45,72+by]")
rep("R3?at3('rig.shoe'+(D.gold?'g':'')+'.0',q[0]+s*1.5-50,q[1]-95)","R3?at3('rig.shoe'+(D.gold?'g':'')+'.0',q[0]+s*1.5-50,q[1]-95,CH.ft,CH.ft,50,98)")
rep("return at3(`rig.fist.${s<0?'L':'R'}.${sk}`,x-50,y-50);","return at3(`rig.fist.${s<0?'L':'R'}.${sk}`,x-50,y-50,CH.hd);")
rep("return at3('rig.v.'+sk,x-50,y-50);","return at3('rig.v.'+sk,x-50,y-50,CH.hd);")
rep("return at3('rig.hand.'+sk,H[0]-50,H[1]-50);","return at3('rig.hand.'+sk,H[0]-50,H[1]-50,CH.hd);")
rep("tube3(sleeve(d),11.6+aw,","tube3(sleeve(d),CH.aw+aw,",2)
rep(",11.6+aw,ramp",",CH.aw+aw,ramp",2)
rep("${P([F[0],F[1]-5])}`,11,","${P([F[0],F[1]-5])}`,CH.lw,")
rep("at3(`h${HD}.b.${SI(ci)}.0`,0,by)+(D.r==='baby'?'':bellyMark(ci,50,(sm?60:56)+by,dk,1,D.cb,sm))","at3(`h${HD}.b.${SI(ci)}.0`,0,by,CH.bx,1)+(D.r==='baby'?'':bellyMark(ci,50,CH.mk+by,dk,1,D.cb,sm))")
rep("bellyMark(ci,50,56+by,dk,1,true)","bellyMark(ci,50,(CH===CH1?62:56)+by,dk,1,true)")
# side
rep("FL=o.__flip?-1:1;try{return drawSide0(ci,o,seed,look,kind)}finally{FL=f0}}","const c0=CH;CH=look.small&&figReady(look.hood)?CH1:CH0;FL=o.__flip?-1:1;try{return drawSide0(ci,o,seed,look,kind)}finally{FL=f0;CH=c0}}")
rep("aTag(90),q[0]-50,q[1]-95)","aTag(90),q[0]-50,q[1]-95,CH.ft,CH.ft,50,98)")
rep("at3('rig.hand.'+sk,FH[0]-50,FH[1]-50)","at3('rig.hand.'+sk,FH[0]-50,FH[1]-50,CH.hd)")
rep("at3('rig.hand.'+sk,NH[0]-50,NH[1]-50)","at3('rig.hand.'+sk,NH[0]-50,NH[1]-50,CH.hd)")
rep("at3(`h${HD}.b.${SI(ci)}.${aTag(90)}`,0,by)","at3(`h${HD}.b.${SI(ci)}.${aTag(90)}`,0,by,CH.bx,1)")
rep("bellyMark(ci,61,(sm?58:56)+by,dk,.3,false,sm)","bellyMark(ci,61+CH.sx*.8,CH.mk+by,dk,.3,false,sm)")
# turn
rep("function drawTurn(ci,o={},seed=0,look={},kind,ang){\n","function drawTurn(ci,o={},seed=0,look={},kind,ang){const c0=CH;CH=look.small&&figReady(look.hood)?CH1:CH0;try{return drawTurn0(ci,o,seed,look,kind,ang)}finally{CH=c0}}\nfunction drawTurn0(ci,o={},seed=0,look={},kind,ang){\n")
rep("at3('rig.hand.'+sk,Hp[0]-50,Hp[1]-50)","at3('rig.hand.'+sk,Hp[0]-50,Hp[1]-50,CH.hd)")
rep("proj(X+s*1.5*Math.abs(ca),Z)-50,F[1]-95)","proj(X+s*1.5*Math.abs(ca),Z)-50,F[1]-95,CH.ft,CH.ft,50,98)")
rep("at3(`h${HD}.b.${SI(ci)}.${aTag(an)}`,0,by)","at3(`h${HD}.b.${SI(ci)}.${aTag(an)}`,0,by,CH.bx,1)")
rep("e.x)),cy=(sm?60:56)+by;","e.x*CH.bx+50*(1-CH.bx))),cy=(R3?CH.mk:sm?60:56)+by;")
open(p,'w').write(s)
p='/home/user/skyv/game/js/sprites.js'; s=open(p).read()
i=s.index("export function sprAt("); j=s.index("}\n",s.index("return mir ?",i))+2
s=s[:i]+"""// sx, sy: scale about (ox, oy) of the render box, before moving
export function sprAt(name, dx = 0, dy = 0, mir, sx = 1, sy = sx, ox = 50, oy = 50) {
  const q = S.get(name); if (!q) return ''; const r = q.r;
  const x = ox + (r[4] - ox) * sx, y = oy + (r[5] - oy) * sy;
  const el = crop(q, `x="${n(mir ? x - dx : x + dx)}" y="${n(y + dy)}" width="${n(r[6] * sx)}" height="${n(r[7] * sy)}"`);
  return mir ? `<g transform="matrix(-1 0 0 1 100 0)">${el}</g>` : el;
}
"""+s[j:]
open(p,'w').write(s)

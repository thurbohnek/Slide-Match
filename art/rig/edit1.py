import re
p='/home/user/skyv/game/js/figures.js'; s=open(p).read()
def rep(a,b,n=1):
    global s
    assert s.count(a)>=1,('MISSING',a[:90]); assert s.count(a)==n,('COUNT',s.count(a),a[:90]); s=s.replace(a,b)
# helpers after pal()
rep("// Lem fra ledd J til mål E med lengde L:","""// ───────────────────────── pass 9: rendrede figurdeler ─────────────────────────
// Delene er rendret i Blender (art/rig): «rig» = ansikter, hender, sko; «h<hette>» = hode og kropp i 6 farger + vakt, 16 vinkler.
// Er pakkene ikke lastet, tegnes den gamle, flate figuren. FL = −1 mens en speilvendt sidefigur tegnes: spritene
// speiles da tilbake (vinkel 270), så lyset alltid kommer ovenfra til venstre.
let FL=1;
export const figReady=hood=>hasSpr('rig.hand.0')&&hasSpr('h'+(hood||'bear')+'.b.0.0')&&hasSpr('h'+(hood||'bear')+'.h.0.0');
export const loadFig=hood=>loadPacks(['rig','h'+(HOODS.some(h=>h.id===hood)?hood:'bear')]);
const at3=(name,dx=0,dy=0)=>sprAt(name,dx,dy,FL<0);
export const figSpr=(name,o={})=>FL>0?spr(name,o):`<g transform="matrix(-1 0 0 1 100 0)">${spr(name,{...o,x:-(o.x||0),rot:-(o.rot||0),ox:o.ox==null?undefined:100-o.ox})}</g>`;
export const headYaw=a=>a-27*Math.sin(a*Math.PI/180);
const aTag=a=>String(Math.round((((FL<0?-a:a)%360+360)%360)*10));
const SI=ci=>ci===GUARD_CI?6:COLS[ci]?ci:0;
// myk rund lem: noen få strøk, hvert smalere, lysere og litt nærmere lyset (gjelder i alle retninger)
const rampCache=new Map();
function ramp(hex,leg,f=0){const k=hex+(leg?'l':'a')+Math.round(f*10);let r=rampCache.get(k);
  if(!r){const b=(leg?.66:1)*(1-.2*f),R=leg?[.62,.8,.94,1.05]:[.66,.8,.9,.985,1.05];r=R.map(m=>shade(hex,m*b));rampCache.set(k,r)}
  return r}
const T_ARM=[[1,0],[.86,.25],[.66,.75],[.44,1.35],[.2,2]],T_LEG=[[1,0],[.8,.35],[.54,.85],[.26,1.35]];
function tube3(d,w,cols,leg){let s='<g fill="none" stroke-linecap="round" stroke-linejoin="round">';const T=leg?T_LEG:T_ARM,k=w/11.6;
  for(let i=0;i<T.length;i++){const [q,o]=T[i],m=o*k;s+=`<path d="${d}" stroke="${cols[i]}" stroke-width="${f1(w*q)}"${o?` transform="translate(${f1(-m*.62*FL)} ${f1(-m*.8)})"`:''}/>`}
  return s+'</g>'}
// ansiktet i en vilkårlig vinkel: hodet dreier litt mindre enn kroppen (headYaw), så blikket synes også fra siden.
// hc = hodets midte på skjermen, y = hodets dreining (grader, fortegn: + = mot høyre)
function face3(hc,fy,yaw,o){
  const r=yaw*D2R,ca=Math.cos(r),sa=Math.sin(r);let s='';
  if(Math.abs(yaw)>108)return '';
  const fb=faceBits(0,fy,{...o,lx:0}),lx=(o.lx||0),E=.3578;   // øynenes normal: ±20,5°
  const put=(x,k,off,g)=>`<g transform="translate(${f1(x)} 0)${k<.995?` scale(${Math.round(k*100)/100} 1)`:''}${off?` translate(${off} 0)`:''}">${g}</g>`;
  let e='',b='';
  for(const [X,g,bw,off] of [[-4.3,fb.eL,fb.bL,4.2],[4.3,fb.eR,fb.bR,-4.2]]){
    const k=Math.cos(r+(X<0?-E:E));if(k<.24)continue;const x=hc+X*ca+18.2*sa+lx*k,kk=.25+.75*k;e+=put(x,kk,off,g);if(bw)b+=put(x,kk,off,bw)}
  s+=(fb.open&&e?`<g class="ey">${e}</g>`:e)+b;
  const km=Math.cos(r*.9);if(km>.05)s+=put(hc+18*Math.sin(r*.9),Math.max(.3,km),0,fb.mouth);
  return s;
}
// det som ligger oppå hetta og må kunne røre seg eller skjules: froskens pupiller/lokk, enhjørningens horn
function hoodTop3(id,ang,yaw,hc,hy,p,o,noHorn){
  if(id==='unicorn')return noHorn?'':at3('hunicorn.horn.'+aTag(ang),hc-(50-Math.sin(ang*D2R)),hy-HY0);
  if(id!=='frog')return '';
  let s='';const r=yaw*D2R,closed=o.blink||o.face==='blink'||o.face==='sleep';
  for(const X of [-1,1]){const n=r+X*.18,k=Math.cos(n);if(k<.2)continue;
    const x=hc+X*8.75*Math.cos(r)+3.6*Math.sin(r)+4*Math.sin(n),y=hy-15.7;
    s+=closed?`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(4.7*k)}" ry="4.7" fill="${p.col}"/><path d="M${f1(x-3.6*k)},${f1(y+1)}q${f1(3.6*k)},1.7 ${f1(7.2*k)},0" stroke="${p.dk}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
      :`<ellipse cx="${f1(x+(o.lx||0)*.8*k)}" cy="${f1(y+(o.ly||0)*.8)}" rx="${f1(2.4*(.3+.7*k))}" ry="2.5" fill="${INK3}"/><circle cx="${f1(x-.8*FL*k+(o.lx||0)*.8*k)}" cy="${f1(y-.9+(o.ly||0)*.8)}" r=".8" fill="#fff"/>`}
  return s;
}
const HY0=29,INK3='#1f1517';
// hode uten pynt: skall + ansikt (hud+hår) + trekk
function head3(ci,seed,hood,ang,hc,hy,p,o,D){
  const t=aTag(ang),dx=hc-(50-Math.sin(ang*D2R)),dy=hy-HY0,yaw=headYaw(ang>180?ang-360:ang);
  let s=at3('h'+hood+'.h.'+SI(ci)+'.'+t,dx,dy)+at3('rig.f.'+seed%5+'.'+t,dx,dy);
  if(D&&D.r&&RHAIR[D.r])s+=at3('rig.hair.'+D.r+'.'+t,dx,dy);
  return s+face3(hc,hy+2.5,yaw,o);
}

// Lem fra ledd J til mål E med lengde L:""")
s=s.replace("\nconst BL=0,BR=100;","\nimport { spr, sprAt, hasSpr, loadPacks, packVersion } from './sprites.js';\nconst BL=0,BR=100;",1)
# ── front ──
rep("const p=dressPal(pal(ci,seed),D),{col,dk,lt,skin,hair}=p;\n  const by=o.by||0,hx=o.hx??50;\n  const SL","const p=dressPal(pal(ci,seed),D),{col,dk,lt,skin,hair}=p;\n  const HD=look.hood||'bear',R3=figReady(HD),sk=seed%5;\n  const by=o.by||0,hx=o.hx??50;\n  const SL")
rep("const shoe=(q,s)=>`","const shoe=(q,s)=>R3?at3('rig.shoe'+(D.gold?'g':'')+'.0',q[0]+s*1.5-50,q[1]-95)+(D.r==='skates'?skate(q,s,false):''):`")
rep("const s=side,x=H[0],y=H[1];   // knyttneve med tommelen opp\n","const s=side,x=H[0],y=H[1];   // knyttneve med tommelen opp\n      if(R3)return at3(`rig.fist.${s<0?'L':'R'}.${sk}`,x-50,y-50);\n")
rep("""M${f1(x+1.3)},${f1(y-2)}L${f1(x+4.6)},${f1(y-14.6)}`;   // to fingre opp (kaninører)
""","""M${f1(x+1.3)},${f1(y-2)}L${f1(x+4.6)},${f1(y-14.6)}`;   // to fingre opp (kaninører)
      if(R3)return at3('rig.v.'+sk,x-50,y-50);
""")
rep("""    return `<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>`};""","""    if(R3)return at3('rig.hand.'+sk,H[0]-50,H[1]-50);
    return `<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>`};""")
rep("const d=limb(S,H,31,side,0,o.straight,1.6*(o.elb??1));\n","const d=limb(S,H,31,side,0,o.straight,1.6*(o.elb??1));\n    if(R3)return tube3(d,11.6+aw,ramp(ci===GUARD_CI?GUARD_COL:COLS[ci]||COLS[0]))+hand(H,side);\n")
rep("const hood=hoodFront(look.hood||'bear',hx,hy,p,o);","const hood=R3?{back:'',front:hoodTop3(HD,0,0,hx,hy,p,o)}:hoodFront(HD,hx,hy,p,o);")
rep("const body=`<path d=\"M38,","const body=R3?at3(`h${HD}.b.${SI(ci)}.0`,0,by)+(D.r==='baby'?'':bellyMark(ci,50,(sm?60:56)+by,dk,1,D.cb,sm)):`<path d=\"M38,")
rep("""  <circle cx="${f1(hx)}" cy="${f1(hy)}" r="17" fill="${col}"/>
  <path d="M${f1(hx-15)}""","""  ${R3?head3(ci,seed,HD,0,hx,hy,p,o,D):`<circle cx="${f1(hx)}" cy="${f1(hy)}" r="17" fill="${col}"/>
  <path d="M${f1(hx-15)}""")
rep("fill=\"#ff7a8a\" opacity=\".45\"/>\n  ${faceFront(hx,fy,o)}${look.pip","fill=\"#ff7a8a\" opacity=\".45\"/>\n  ${faceFront(hx,fy,o)}`}${look.pip")
rep("""<path d="${limb(HL,LF,28,-1,1)}"/><path d="${limb(HR,RF,28,1,1)}"/></g>""","""${R3?'':`<path d="${limb(HL,LF,28,-1,1)}"/><path d="${limb(HR,RF,28,1,1)}"/>`}</g>${R3?leg3(ci,HL,LF)+leg3(ci,HR,RF):''}""")
rep("${D.scarf||sm?'':`<path d=\"M${f1(hx-5)}","${D.scarf||sm||R3?'':`<path d=\"M${f1(hx-5)}")
rep("// hode uten pynt:","const colOf=ci=>ci===GUARD_CI?GUARD_COL:COLS[ci]||COLS[0];\nconst leg3=(ci,H,F,f=0)=>tube3(`M${P(H)}L${P([F[0],F[1]-1.5])}`,11,ramp(colOf(ci),1,f),1);\n// hode uten pynt:")
s=s.replace("ramp(ci===GUARD_CI?GUARD_COL:COLS[ci]||COLS[0])","ramp(colOf(ci))")
# ── side ──
rep("function drawSide(ci,o={},seed=0,look={},kind){\n","function drawSide(ci,o={},seed=0,look={},kind){const f0=FL;FL=o.__flip?-1:1;try{return drawSide0(ci,o,seed,look,kind)}finally{FL=f0}}\nfunction drawSide0(ci,o={},seed=0,look={},kind){\n  const HD=look.hood||'bear',R3=figReady(HD),sk=seed%5;\n")
rep("const shoe=(q,c)=>`","const shoe=(q,c)=>R3?at3('rig.shoe'+(D.gold?'g':'')+'.'+aTag(90),q[0]-50,q[1]-95)+(D.r==='skates'?skate(q,1,true,8):''):`")
rep("const hood=hood3D(look.hood||'bear',0,1,49,hy,p,{...o,noHorn:kind==='conductor'||D.hat},!!o.__flip);","const hood=R3?{back:'',front:hoodTop3(HD,90,63,49,hy,p,o,kind==='conductor'||D.hat)}:hood3D(HD,0,1,49,hy,p,{...o,noHorn:kind==='conductor'||D.hat},!!o.__flip);")
rep("${line(HIP,FF,dk2,11)}${shoe(FF,'#d6d0c5')}","${R3?leg3(ci,HIP,[FF[0],FF[1]],.8):line(HIP,FF,dk2,11)}${shoe(FF,'#d6d0c5')}")
rep("""${line(SHF,FH,dk2,12.5+aw)}${line(SHF,FH,mid,8.5+aw)}<circle cx="${f1(FH[0])}" cy="${f1(FH[1])}" r="4.6" fill="${skin}"/>""","""${R3?tube3(`M${P(SHF)}L${P(FH)}`,11.6+aw,ramp(colOf(ci),0,.9))+at3('rig.hand.'+sk,FH[0]-50,FH[1]-50):`${line(SHF,FH,dk2,12.5+aw)}${line(SHF,FH,mid,8.5+aw)}<circle cx="${f1(FH[0])}" cy="${f1(FH[1])}" r="4.6" fill="${skin}"/>`}""")
rep("${line(HIP,NF,dk,11)}${shoe(NF,'#f4f0e8')}","${R3?leg3(ci,HIP,NF):line(HIP,NF,dk,11)}${shoe(NF,'#f4f0e8')}")
i=s.index("  <path d=\"M42,${f1(42+by)}Q52,"); j=s.index("  ${D.r==='baby'||D.cb?'':bellyMark(ci,61",i)
s=s[:i]+"  ${R3?at3(`h${HD}.b.${SI(ci)}.${aTag(90)}`,0,by):`"+s[i:j].strip()+"`}\n"+s[j:]
rep("""${line(SH,NH,dk,12.5+aw)}${line(SH,NH,col,9+aw)}<circle cx="${f1(NH[0])}" cy="${f1(NH[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>""","""${R3?tube3(`M${P(SH)}L${P(NH)}`,11.6+aw,ramp(colOf(ci)))+at3('rig.hand.'+sk,NH[0]-50,NH[1]-50):`${line(SH,NH,dk,12.5+aw)}${line(SH,NH,col,9+aw)}<circle cx="${f1(NH[0])}" cy="${f1(NH[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>`}""")
rep("""  <circle cx="49" cy="${f1(hy)}" r="17" fill="${col}"/>""","""  ${R3?head3(ci,seed,HD,90,49,hy,p,o,D):`<circle cx="49" cy="${f1(hy)}" r="17" fill="${col}"/>""")
rep("${eye}${brow}${mouth}${look.pip","${eye}${brow}${mouth}`}${look.pip")
rep("${D.scarf||sm?'':`<path d=\"M57,","${D.scarf||sm||R3?'':`<path d=\"M57,")
# ── turn ──
rep("const p=dressPal(pal(ci,seed),D),{col,dk,lt,skin,hair}=p,sm=!!look.small;\n  let an","const p=dressPal(pal(ci,seed),D),{col,dk,lt,skin,hair}=p,sm=!!look.small;\n  const HD=look.hood||'bear',R3=figReady(HD),sk=seed%5;\n  let an")
rep("if(zipV>.2&&!sm){","if(zipV>.2&&!sm&&!R3){")
rep("if(!sm&&(pl.v>0||pr.v>0)){","if(!sm&&!R3&&(pl.v>0||pr.v>0)){")
rep("const hl=ca>0&&!sm?","const hl=ca>0&&!sm&&!R3?")
rep("if((look.hood||'bear')==='dino'){const sp","if(!R3&&HD==='dino'){const sp")
rep("    const svg=`<path d=\"${d}\" fill=\"none\" stroke=\"${f>.01?shade(col,.68-.16*f):dk}\"","    const svg=R3?tube3(d,11.6+aw,ramp(colOf(ci),0,f))+at3('rig.hand.'+sk,Hp[0]-50,Hp[1]-50)+(kind==='acrobat'?ring(Hp):''):`<path d=\"${d}\" fill=\"none\" stroke=\"${f>.01?shade(col,.68-.16*f):dk}\"")
rep("""    return {dep,svg:`<path d="M${P(hip)}L${P(ft)}" ""","""    if(R3)return {dep,svg:leg3(ci,hip,ft,f)+at3('rig.shoe'+(D.gold?'g':'')+'.'+aTag(an),proj(X+s*1.5*Math.abs(ca),Z)-50,F[1]-95)+(D.r==='skates'?skate([sx,F[1]],0,false,rx):'')};
    return {dep,svg:`<path d="M${P(hip)}L${P(ft)}" """)
rep("const hood=hood3D(look.hood||'bear',ca,sa,hcx,hy,p,{...o,noHorn:kind==='conductor'||D.hat},false);","const hood=R3?{back:'',front:hoodTop3(HD,an,headYaw(a2),hcx,hy,p,o,kind==='conductor'||D.hat)}:hood3D(HD,ca,sa,hcx,hy,p,{...o,noHorn:kind==='conductor'||D.hat},false);")
rep("if(fv&&fR-fL>.6){","if(!R3&&fv&&fR-fL>.6){")
rep("    if(c>.05){const s=Math.sin(az*D2R),rx=","    if(c>.05&&!R3){const s=Math.sin(az*D2R),rx=")
rep("""  <circle cx="${f1(hcx)}" cy="${f1(hy)}" r="17" fill="${col}"/>
  ${crescent(""","""  ${R3?head3(ci,seed,HD,an,hcx,hy,p,o,D):`<circle cx="${f1(hcx)}" cy="${f1(hy)}" r="17" fill="${col}"/>
  ${crescent(""")
rep("  ${face}${seam}${helmet}","  ${face}${seam}`}${helmet}")
rep("if(!D.scarf&&!sm)for(const [psi,s]","if(!D.scarf&&!sm&&!R3)for(const [psi,s]")
rep("const tl=tail3D(look.hood||'bear',ca,sa,by,p);","const tl=R3?null:tail3D(HD,ca,sa,by,p);")
rep("""<path d="${bodyD}" fill="${col}"/>${band(1,wR)}${band(-1,wL)}""","""${R3?at3(`h${HD}.b.${SI(ci)}.${aTag(an)}`,0,by):`<path d="${bodyD}" fill="${col}"/>${band(1,wR)}${band(-1,wL)}`}""")
# eyes / mouth look
rep("""const openEye=x=>`<ellipse cx="${f1(x)}" cy="${f1(ey)}" rx="1.9" ry="2.5" fill="${INK}"/><circle cx="${f1(x+.6)}" cy="${f1(ey-1)}" r=".7" fill="#fff"/>`;""","""const openEye=x=>`<ellipse cx="${f1(x)}" cy="${f1(ey+.2)}" rx="2.4" ry="3" fill="${INK3}"/><circle cx="${f1(x+.8)}" cy="${f1(ey-1)}" r=".95" fill="#fff"/><circle cx="${f1(x-.8)}" cy="${f1(ey+1.5)}" r=".5" fill="#fff" opacity=".75"/>`;""")
# caches
rep("function tileParts(tile,pose,opts){\n","let cacheVer=0;\nfunction tileParts(tile,pose,opts){\n  if(cacheVer!==packVersion()){cacheVer=packVersion();partsCache.clear();turnCache.clear()}   // nye bilder er lastet: gamle tegninger glemmes\n")
open(p,'w').write(s)
p='/home/user/skyv/game/js/sprites.js'; t=open(p).read()
t=t.replace('<svg class="spr" ${box}','<svg class="spr" style="overflow:hidden" ${box}')
t=t.replace("export function sprSvg(","""// cheapest form, for figure parts: the sprite in its render box moved by (dx,dy); mir: drawn mirrored about x = 50 (the
// caller mirrors the whole figure back, so the light keeps coming from the upper left)
export function sprAt(name, dx = 0, dy = 0, mir) {
  const q = S.get(name); if (!q) return ''; const r = q.r;
  const el = crop(q, `x="${n(r[4] + (mir ? -dx : dx))}" y="${n(r[5] + dy)}" width="${r[6]}" height="${r[7]}"`);
  return mir ? `<g transform="matrix(-1 0 0 1 100 0)">${el}</g>` : el;
}
export function sprSvg(""",1)
open(p,'w').write(t)

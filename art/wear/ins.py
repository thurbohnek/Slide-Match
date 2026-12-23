import re
p='/home/user/skyv/game/js/figures.js'; s=open(p,encoding='utf8').read(); n0=len(s)
def r(a,b,c=1):
    global s
    assert s.count(a)==c,(s.count(a),a[:90]); s=s.replace(a,b)
# helper, just before the specials
r("// ───────────────────────── spesialpynt ─────────────────────────\n","""// ───────────────────────── pass 9: rendret pynt (art/wear) ─────────────────────────
// pakker: wear (spesialfigurer, vakt, merker, kasse, sky), wearx (reisende, paraply, vinter, snømann, Pip), rare, outfit.
// W3(navn, vinkel, dx, dy): spriten for vinkelen (16 eller 8 trinn; aTag tar hensyn til speiling), '' = tegn den gamle.
// Er bare den ene vinkelen tom (skjult bak kroppen), gis ' ' – da skal ingenting tegnes. Pakken hentes når noe først trenger den.
const wAsked=new Set();
const wAsk=n=>{const k=n.slice(0,n.indexOf('.'));if(!wAsked.has(k)){wAsked.add(k);loadPacks([k])}return false};
const wHas=n=>hasSpr(n)||wAsk(n);
function W3(n,a,dx=0,dy=0){
  if(!wHas(n+'.0'))return '';
  let k=n+'.'+aTag(Math.round(a/22.5)*22.5);
  if(!hasSpr(k)){const t=((FL<0?-a:a)%360+360)%360;if(hasSpr(n+'.225'))return ' ';k=n+'.'+(Math.round((t-.01)/45)%8)*450;if(!hasSpr(k))return ' '}
  return at3(k,f1(dx),f1(dy))}
// ting med eget nullpunkt (0,0 = hånda/midten): plassert, vridd og ev. strukket
const w0=(n,x,y,rot=0,sx=1,sy=1)=>wHas(n)?`<g transform="translate(${f1(x)} ${f1(y)})${rot?` rotate(${f1(rot)})`:''}${sx!==1||sy!==1?` scale(${Math.round(sx*1000)/1000} ${Math.round(sy*1000)/1000})`:''}">${sprAt(n)}</g>`:'';
// pakkene en rute kan trenge: hentes før brettet tegnes
export function wearPacks(tiles,look){const s=new Set();
  for(const t of tiles||[]){if(!t)continue;
    if((t.kind&&t.kind!=='normal')||t.guard||t.crate||t.stubborn)s.add('wear');
    if(t.umbrella||t.home||t.snowman||t.pip)s.add('wearx');if(t.rare)s.add('rare')}
  if(look){if(look.winter||look.pip||look.bun||look.pyj)s.add('wearx');if(look.rare)s.add('rare');if(outfitIds(look.outfit).length)s.add('outfit')}
  return [...s]}

// ───────────────────────── spesialpynt ─────────────────────────
""")
r("const helmetFront=(hx,hy,p)=>`","const helmetFront=(hx,hy,p,a2=0)=>W3('wear.lift',a2,hx-50,hy-29)||`")
r("const helmetSide=(hy,p)=>`","const helmetSide=(hy,p)=>W3('wear.lift',90,-1,hy-29)||`")
r("const topHat=(cx,cy,tilt,p)=>`","const topHat=(cx,cy,tilt,p,a2,hx,hy)=>(a2!=null&&W3('wear.hat',a2,hx-50,hy-29))||`")
r("const baton=(H,dir)=>{","const baton=(H,dir)=>{const w=w0('wear.baton',H[0],H[1],Math.atan2(dir[0],-dir[1])/D2R);if(w)return w;")
r("const ring=(H)=>`","const ring=(H)=>w0('wear.ring',H[0],H[1])||`")
r("const spBadge=(kind,x,y)=>{const c=SP_COL[kind];if(!c)return '';","const spBadge=(kind,x,y)=>{const c=SP_COL[kind];if(!c)return '';const w=w0('wear.sp.'+kind,x,y);if(w)return w;")
r("const capFront=(hx,hy)=>`","const capFront=(hx,hy,a2=0)=>W3('wear.gcap',a2,hx-50,hy-29)||`")
r("const capSide=hy=>`","const capSide=hy=>W3('wear.gcap',90,-1,hy-29)||`")
r("const whistleG=(x,y,r)=>`","const whistleG=(x,y,r)=>w0('wear.whis',x,y,r)||`")
r("  const x=57.4,y=51.6+by;\n","  const lan=W3('wear.lan',0,0,by);if(lan)return lan;\n  const x=57.4,y=51.6+by;\n")
r("const guardFront=by=>`","const guardFront=(by,a2=0)=>W3('wear.vest',a2,0,by)||`")
r("const guardSide=by=>`","const guardSide=by=>W3('wear.vest',90,0,by)||`")
r("const packBack=by=>`","const packBack=by=>wHas('wearx.pack.0')?'':`")
r("const packStraps=by=>`","const packStraps=(by,a2=0)=>W3('wearx.pack',a2,0,by)||`")
r("const packSide=by=>`","const packSide=by=>wHas('wearx.pack.0')?'':`")
r("function canopy(p,spin=0){\n","function canopy(p,spin=0){\n  const w3=COLS.indexOf(p.col),fr=((Math.round(spin*6)%6)+6)%6;\n  if(w3>=0){const c=w0(`wearx.can.${w3}.${fr}`,0,0);if(c)return c}\n")
r("const umbShaft=(x0,y0,H)=>`","const umbShaft=(x0,y0,H)=>wHas('wearx.shaft')?w0('wearx.shaft',x0,y0,-Math.atan2(H[0]-x0,H[1]-y0)/D2R,1,Math.hypot(H[0]-x0,H[1]-y0)/40)+w0('wearx.hook',H[0],H[1]):`")
r("const balloonG=(col,lt)=>`","const balloonG=(col,lt)=>w0('wearx.bal',0,0)||`")
r("function collar(cx,cy,w){","function collar(cx,cy,w,a2,by){if(a2!=null){const c=W3('wear.collar',a2,0,by);if(c)return c}")
r("const postCapFront=(hx,hy)=>`","const postCapFront=(hx,hy,a2=0)=>W3('wear.pcap',a2,hx-50,hy-29)||`")
r("const postCapSide=hy=>`","const postCapSide=hy=>W3('wear.pcap',90,-1,hy-29)||`")
r("const satchelFront=by=>`","const satchelFront=(by,a2=0)=>W3('wear.bag',a2,0,by)||`")
r("const satchelSide=by=>`","const satchelSide=by=>W3('wear.bag',90,0,by)||`")
r("function pipCap(hx,hy,k=1){   // k: bredde (vending)\n","function pipCap(hx,hy,k=1,a2=0){   // k: bredde (vending)\n  const w3=W3('wearx.pip',a2,hx-50,hy-29);if(w3)return w3;\n")
# extras
r("s+=`<g transform=\"translate(${f1(hx-13+i*7.4)} ${f1(hy+2-i*3)}) rotate(${-14+i*22})\">","s+=w0('wearx.tape',hx-13+i*7.4,hy-1-i*3,-14+i*22)||`<g transform=\"translate(${f1(hx-13+i*7.4)} ${f1(hy+2-i*3)}) rotate(${-14+i*22})\">")
r("if(look.pyj&&tile.sleep)s+=`","if(look.pyj&&tile.sleep)s+=(wHas('wearx.night')?at3('wearx.night',f1(hx-50),f1(hy-29)):'')||`")
r("if(look.bun)s+=`","if(look.bun)s+=w0('wearx.bun',hx,hy-17.6)||`")
# rareHead
r("""  switch(D.r){
    case 'grandpa':{
      for(const ps""","""  // pass 9: rendret hodepynt – det som finnes som sprite, tas ut av D og tegnes ikke flatt
  {const G={...D};let got=0;
    const put=(k,n)=>{const s=W3(n,a2,hc-50,hy-29);if(s){front+=s;got=1;if(k==='r')G.r=null;else G[k]=false}};
    if(D.r&&D.r!=='twins'&&D.r!=='baby'&&D.r!=='skates')put('r',`rare.${D.r}.h`);
    if(D.glasses)put('glasses','outfit.sung.h');
    for(const k of ['party','crown','kcrown','sailor','sunhat','muffs'])if(D[k])put(k,`outfit.${k}.h`);
    if(D.bow)put('bow','rare.twins.h');
    if(got)D=G}
  switch(D.r){
    case 'grandpa':{
      for(const ps""")
# dressBody
r("""  const vis=(u,y)=>{const q=S(u,y);if(q.v>0)return q.x;const [l,r]=edge(y);return Math.abs(q.x-l)<Math.abs(q.x-r)?l:r};
  if(D.r==='baby'""","""  const vis=(u,y)=>{const q=S(u,y);if(q.v>0)return q.x;const [l,r]=edge(y);return Math.abs(q.x-l)<Math.abs(q.x-r)?l:r};
  {const G={...D};let got=0;const put=(k,n,nk)=>{const s=W3(n,a2,0,by);if(!s)return;if(nk)neck+=s;else pre+=s;got=1;if(k==='r')G.r=null;else G[k]=false};
    if(D.r==='baby'||D.r==='doctor'||D.r==='helmet'||D.r==='monocle'){put('r',`rare.${D.r}.b`,D.r==='monocle');
      if(D.r==='baby'&&!G.r&&D.cb){const c=S(0,58+by);if(c.v>.1)pre+=bellyMark(ci,c.x+5*sa,64+by,p.dk,Math.max(.35,c.v),true)}}
    if(D.rope&&!D.cape)put('rope','outfit.rope.b');if(D.badge)put('badge','outfit.badge.b');
    if(D.scarf)put('scarf',`outfit.scarf.${[0,0,1,1,2,0][ci]||0}`,1);if(D.bowtie)put('bowtie',`outfit.tie.${ci===0||ci===5?1:0}`,1);
    if(got)D=G}
  if(D.r==='baby'""")
# cape
r("""function capeSvg(a2,by,D){
  const ar=a2*Math.PI/180,ca=Math.cos(ar),sa=Math.sin(ar),aca=Math.abs(ca);
""","""function capeSvg(a2,by,D){
  const ar=a2*Math.PI/180,ca=Math.cos(ar),sa=Math.sin(ar),aca=Math.abs(ca);
  if(D&&D.rope&&!D.cape&&wHas('outfit.rope.b.0'))return '';   // kveilen er med i kroppsspriten
  if(D&&D.cape&&wHas('outfit.cape.lo.0')){
    const t=((FL<0?-a2:a2)%360+360)%360,n='outfit.'+(D.rainbow?'rain':'cape'),bk=ca<-.15;
    const k=bk?n+'.b.'+Math.max(1350,Math.min(2250,Math.round(t/45)*450)):n+'.lo.'+(Math.round(t/45)%8===3?900:Math.round(t/45)%8===5?2700:Math.round(t/45)%8*450);
    if(hasSpr(k))return at3(k,0,by)}
""")
# held things
r("const heldItem_","",0) if False else None
r("  if(D.apples)return {pre:'',post:`","  if(D.apples&&wHas('outfit.apples'))return {pre:'',post:w0('outfit.apples',x,y)+hand};\n  if(D.lantern&&!D.apples&&wHas('outfit.lantern'))return {pre:'',post:w0('outfit.lantern',x,y)+hand};\n  if(D.apples)return {pre:'',post:`")
r("    if(!free)return {pre:`","    if(!free&&wHas('rare.cane'))return {pre:w0('rare.cane',72,62,0,1,34.4/24.6),post:''};\n    if(free&&wHas('rare.cane'))return {pre:'',post:w0('rare.cane',H[0],H[1],0,1,(96.4-H[1])/24.6)+handDot(H,skin)};\n    if(!free)return {pre:`")
r("    return {pre:'',post:`<path d=\"M${f1(H[0]-dx*.1)}","    const w=w0('rare.spoon',H[0],H[1],m?-75:16);if(w)return {pre:'',post:w+handDot(H,skin)};\n    return {pre:'',post:`<path d=\"M${f1(H[0]-dx*.1)}")
r("  if(r==='professor')return {pre:'',post:`","  if(r==='professor'&&wHas('rare.diploma'))return {pre:'',post:w0('rare.diploma',H[0],H[1],-28)+handDot(H,skin)};\n  if(r==='professor')return {pre:'',post:`")
r("  const x=H[0],y=H[1],hand=`<circle cx=\"${f1(x)}\" cy=\"${f1(y)}\" r=\"4.8\" fill=\"${skin}\"/>`;","  const x=H[0],y=H[1],hand=handDot(H,skin);")
r("const handFree=","// hånda over det den holder (RIGs håndsprite når den finnes)\nfunction handDot(H,skin){const i=SKIN.indexOf(skin);return i>=0&&hasSpr('rig.hand.'+i)?w0('rig.hand.'+i,H[0],H[1]):`<circle cx=\"${f1(H[0])}\" cy=\"${f1(H[1])}\" r=\"4.8\" fill=\"${skin}\"/>`}\nconst handFree=")
# winter
r("function beanieSvg(x,hy,p,ca=1,back=0){\n","function beanieSvg(x,hy,p,ca=1,back=0){\n  if(wHas('wearx.beanie'))return at3('wearx.beanie',f1(x-50),f1(hy-29))+w0('wearx.pom.'+Math.max(0,COLS.indexOf(p.col)),x,hy-25);\n")
r("function muffSvg(x,hy,p,ca=1,side=0){\n","function muffSvg(x,hy,p,ca=1,side=0,a2){\n  {const w3=W3('wearx.muff',a2??(side?90:0),x-50+(side&&a2==null?1:0),hy-29);if(w3)return w3}\n")
# snowman
r("  const by=pose.by||0,sq=half?.86:1;                   // halvsmeltet: lavere og bredere\n","""  const by=pose.by||0,sq=half?.86:1;                   // halvsmeltet: lavere og bredere
  {const k=`wearx.snow.${half?1:0}.${hash(seed|0,5)%2}`;
    if(wHas(k)){const ln=pose.lean||0,g=s=>ln?`<g transform="rotate(${f1(ln*.5)} 50 96)">${s}</g>`:s;
      return {lo:g(`<ellipse cx="50" cy="97.5" rx="${half?23:19}" ry="${half?4.6:3.4}" fill="${half?'#7fb6e6':'#0005'}"${half?' opacity=".55"':''}/>`),
        hi:g(sprAt(k,0,f1(by))+`<g class="ey">${w0('wearx.snoweye',half?52.6:50,(half?38.6:33.2)+by,half?8:0)}</g>`),ov:'',deco:{}}}}
""")
# crate, cloud
r("function crate(){\n","function crate(){\n  if(wHas('wear.crate'))return `<ellipse cx=\"50\" cy=\"97.6\" rx=\"41\" ry=\"3.6\" fill=\"#0005\"/>`+sprAt('wear.crate');\n")
r("  return `<g transform=\"translate(${f1(x)},${f1(y)})\"><path d=\"M-9,3.4","  if(wHas('wear.cloud'))return w0('wear.cloud',x,y)+(((t*1.4+seed)%2.6)<1?w0('wear.rain',x,y):'');\n  return `<g transform=\"translate(${f1(x)},${f1(y)})\"><path d=\"M-9,3.4")
open(p,'w',encoding='utf8').write(s); print(len(s)-n0)

// figures.js – tegning av figurene som SVG-strenger i en 100×100-rute (fot ved y≈96).
// Ren modul: ingen DOM, ingen tilstand. Se SPEC.md for API.
//
//   fig(color, pose, seed, look?)      forfra
//   figSide(color, pose, seed, look?)  fra siden mot høyre (speil med mirror())
//   mirror(svg)
//   poses(colorGrid, t, A, extra?)     poser for hele brettet (hender, blikk, tomgang)
//   tileSvg(tile, pose, t, opts?)      figur + spesialpynt + hindring
//   HOODS                              hettene i garderoben
//   look = {hood, rare?, outfit?, colorblind?}: rare = utseende ('grandpa' …, RARE_LOOKS) eller id fra levels.RARES
//     (setRares(list) registrerer dem; tileSvg bruker tile.rare). outfit: {slot: id} – skjerf, solbriller, festhatt,
//     stjernemerke, kappe, gullsko gjenkjennes på id-en. colorblind: stort svart symbol på hvit plate på magen.
//   rareKey(idOrLook) -> utseende-nøkkel | null
//   pet(kind, pose, seed, opts?) kjæledyr (hund/katt/and), petLook, nameFor(seed), setNamer(fn), petNameFor – se nederst

// pass 8: blå lysere/mer cyan, lilla litt dypere – de skilles nå også på lyshet (deuteranopi: ΔE 9 -> 26)
export const COLS=['#ef476f','#ffc43d','#1fc98e','#48b7f8','#9a5cf0','#ff8a4c'];
export const GLYPH=['●','▲','■','◆','★','✚'];
export const HOODS=[
  {id:'bear',name:'Bear',unlockStars:0},
  {id:'bunny',name:'Bunny',unlockStars:6},
  {id:'cat',name:'Cat',unlockStars:15},
  {id:'frog',name:'Frog',unlockStars:30},
  {id:'dino',name:'Dino',unlockStars:45},
  {id:'unicorn',name:'Unicorn',unlockStars:70},
];

import {sprRefs, sprPair, spr, sprAt, hasSpr, loadPacks, packVersion, needPack, packMisses, onPacks } from './sprites.js';
const BL=0,BR=100;   // kvadratiske ruter
const SKIN=['#f6d3b3','#e3b08a','#c68863','#94603f','#5f3c28'];
const HAIR=['#2b1d16','#6b3e1f','#d9a441','#1b1b1b','#a3471f'];
const INK='#2a1d1d',MOUTH='#7a2434',LINE='#6b2130',GOLD='#f4c430',HONEY='#f4a72c';
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const rgb=hex=>{const n=parseInt(hex.slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255]};
const shade=(hex,f)=>{const [r,g,b]=rgb(hex);return `rgb(${[r,g,b].map(v=>Math.min(255,Math.round(v*f))).join(',')})`};
const mix=(hex,hex2,a)=>{const x=rgb(hex),y=rgb(hex2);return `rgb(${x.map((v,i)=>Math.round(v+(y[i]-v)*a)).join(',')})`};
const hash=(a,b)=>{let h=(a*374761393+b*668265263)>>>0;h=(h^(h>>>13))*1274126177>>>0;return h};
const f1=v=>Math.round(v*10)/10;                         // korte tall i SVG-strengene
const P=(p)=>`${f1(p[0])},${f1(p[1])}`;
const lerp=(a,b,k)=>a+(b-a)*k;
const lerpP=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k)];
const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
const TAU=Math.PI*2;

// vakta (tile.guard) har uniform i stedet for lagfarge: egen palett-indeks
export const GUARD_CI=-1;const GUARD_COL='#5b6b9e';
const palCache=new Map();
function pal(ci,seed){
  const key=ci*31+(seed%5)*7+((seed*3+1)%5);
  let p=palCache.get(key);
  if(!p){const col=ci===GUARD_CI?GUARD_COL:COLS[ci]||COLS[0];
    p={col,dk:shade(col,.68),dk2:shade(col,.52),mid:shade(col,.82),lt:shade(col,1.18),pale:mix(col,'#ffffff',.55),
      skin:SKIN[seed%5],hair:HAIR[(seed*3+1)%5]};
    palCache.set(key,p)}
  return p;
}

// ───────────────────────── pass 9: rendrede figurdeler ─────────────────────────
// Delene er rendret i Blender (art/rig): «rig» = ansikter, hender, sko; «h<hette>» = hode og kropp i 6 farger + vakt, 16 vinkler.
// Er pakkene ikke lastet, tegnes den gamle, flate figuren. FL = −1 mens en speilvendt sidefigur tegnes: spritene
// speiles da tilbake (vinkel 270), så lyset alltid kommer ovenfra til venstre.
let FL=1;
const HIDS=new Set(HOODS.map(h=>h.id));
export const figReady=hood=>{const h=HIDS.has(hood)?hood:'bear';const a=needPack('rig'),b=needPack('h'+h);return a&&b};
// Tegning som mangler en pakke: needPack() henter den, og tegningen pakkes inn i <g data-f3>. Når pakken er lastet,
// tegnes akkurat de figurene på nytt der de står i siden (menyer, by, kort). Brettet (parts) tegner seg selv på nytt.
const late=new Map();let lateId=0;
export function live(draw){const m=packMisses(),s=draw();if(packMisses()===m)return s;
  const id=++lateId;late.set(id,draw);if(late.size>1500)late.delete(late.keys().next().value);return `<g data-f3="${id}">${s}</g>`}
// Litt om gangen (LOAD): høyst ~5 ms per bilde, de som synes først. Kommer enda en pakke imens, begynner runden på nytt.
let lateRun=0;
if(typeof document!=='undefined')onPacks(()=>{if(!late.size)return;const run=++lateRun;
  requestAnimationFrame(()=>{if(run!==lateRun)return;const H=innerHeight,W=innerWidth,L=[...document.querySelectorAll('[data-f3]')].map(el=>{const r=el.getBoundingClientRect();return [r.bottom>0&&r.top<H&&r.right>0&&r.left<W&&r.width>0?0:1,el]}).sort((a,b)=>a[0]-b[0]);
    let i=0;const some=()=>{if(run!==lateRun)return;const t0=performance.now();
      while(i<L.length&&performance.now()-t0<5){const el=L[i++][1],id=+el.dataset.f3,d=late.get(id);if(!d||!el.isConnected)continue;
        try{const m=packMisses(),s=d();el.innerHTML=s;if(packMisses()===m)el.removeAttribute('data-f3')}catch(e){console.error(e)}}
      if(i<L.length)setTimeout(()=>requestAnimationFrame(some),0)};some()})});
export const loadFig=hood=>loadPacks(['rig','h'+(HOODS.some(h=>h.id===hood)?hood:'bear')]).then(ok=>{return ok});   // spesialfigurenes pynt hentes i ro etterpå, så den første ikke bytter utseende
const at3=(name,dx=0,dy=0,sx,sy,ox,oy)=>sprAt(name,dx,dy,FL<0,sx,sy,ox,oy);
// små ruter (look.small): rundere leketøysfigur – stort hode, store øyne og votter, tykkere armer og bein. Rekkevidde og fotlinje er de samme.
// hs hode, hy hodet ned, bx kropp i bredden, aw/lw arm- og beintykkelse, hd hender, ft sko, ek øyne, mk magemerkets y
const CH0={hs:1,hy:0,bx:1,aw:11.6,lw:11,hd:1,ft:1,ek:1,mk:56,sx:0},CH1={hs:1.38,hy:4,bx:1.2,aw:14,lw:14,hd:1.4,ft:1.25,ek:1.35,mk:65,sx:2.5},CH2={...CH1,hs:1.28,hy:5};
const CH3={...CH1,hs:1.16,hy:7};   // høye hatter: litt mindre og lavere hode, så hatten ikke dekker ruta over / kuttes i øverste rad
const tallHat=(look,kind)=>{if(kind==='conductor')return true;const D=dress(look,kind);return D.r==='chef'||D.r==='monocle'||!!D.party||!!D.crown};
let CH=CH0;const chFor=(look,kind,o)=>!look.small||!figReady(look.hood)?CH0:(o&&o.__acc&&o.__acc.umb)||tallHat(look,kind)?CH3:look.hood==='bunny'||look.hood==='unicorn'?CH2:CH1;   // høye ører/horn: litt mindre hode, så de ikke dekker ruta over
export const figSpr=(name,o={})=>FL>0?spr(name,o):`<g transform="matrix(-1 0 0 1 100 0)">${spr(name,{...o,x:-(o.x||0),rot:-(o.rot||0),ox:o.ox==null?undefined:100-o.ox})}</g>`;
export const headYaw=a=>a-27*Math.sin(a*Math.PI/180);
const aTag=a=>String(Math.round((((FL<0?-a:a)%360+360)%360)*10));
const SI=ci=>ci===GUARD_CI?6:COLS[ci]?ci:0;
// ermet slutter litt før hånda (hånda stikker ut av mansjetten): flytt endepunktet k enheter tilbake langs lemmen
function sleeve(d,k=3){const n=d.match(/-?[\d.]+/g).map(Number),m=n.length,ex=n[m-2],ey=n[m-1],cx=n[m-4],cy=n[m-3],L=Math.hypot(cx-ex,cy-ey)||1,q=Math.min(k,L*.6)/L;
  return `${d.slice(0,d.lastIndexOf(m>4?' ':'L')+1)}${f1(ex+(cx-ex)*q)},${f1(ey+(cy-ey)*q)}`}
// myk rund lem: noen få strøk, hvert smalere, lysere og litt nærmere lyset (gjelder i alle retninger)
const rampCache=new Map();
function ramp(hex,leg,f=0){const k=hex+(leg?'l':'a')+Math.round(f*10);let r=rampCache.get(k);
  if(!r){const b=(leg?.66:1)*(1-.2*f),R=leg?[.76,.88,.97,1.04]:[.68,.84,.92,.98,1.1];r=R.map(m=>shade(hex,m*b));rampCache.set(k,r)}
  return r}
const T_ARM=[[1,0],[.9,.3],[.74,.75],[.53,1.3],[.27,1.9]],T_LEG=[[1,0],[.8,.35],[.54,.85],[.26,1.35]];
// LOD: brettet (parts) tegner på ~55 px – der holder det med færre strøk (målt: halve malekostnaden for armene)
let LOD=0;const T_ARM2=[[1,0,0],[.76,.75,2],[.34,2.1,4]],T_LEG2=[[1,0,0],[.62,.8,2]];
function tube3(d,w,cols,leg){
  if(LOD){const k=w/11.6;let s='';for(const [q,o,c] of leg?T_LEG2:T_ARM2)s+=`<path d="${d}" fill="none" stroke-linecap="round" stroke="${cols[c]}" stroke-width="${f1(w*q)}"${o?` transform="translate(${f1(-o*k*.62*FL)} ${f1(-o*k*.8)})"`:''}/>`;return s}
  let s='<g fill="none" stroke-linecap="round" stroke-linejoin="round">';const T=leg?T_LEG:T_ARM,k=w/11.6;
  for(let i=0;i<T.length;i++){const [q,o]=T[i],m=o*k;s+=`<path d="${d}" stroke="${cols[i]}" stroke-width="${f1(w*q)}"${o?` transform="translate(${f1(-m*.62*FL)} ${f1(-m*.8)})"`:''}/>`}
  return s+'</g>'}
// ansiktet i en vilkårlig vinkel: hodet dreier litt mindre enn kroppen (headYaw), så blikket synes også fra siden.
// hc = hodets midte på skjermen, y = hodets dreining (grader, fortegn: + = mot høyre)
function face3(hc,fy,yaw,o){
  const EK=CH.ek;
  const r=yaw*D2R,ca=Math.cos(r),sa=Math.sin(r);let s='';
  if(Math.abs(yaw)>108)return '';
  const fb=faceBits(0,fy,{...o,lx:0}),lx=(o.lx||0),E=.3578;   // øynenes normal: ±20,5°
  const put=(x,k,off,g,eye)=>{const K=eye?EK:1;return `<g transform="translate(${f1(x)} ${K>1?f1((fy-.4)*(1-K)):0})${k*K<.995||K>1?` scale(${Math.round(k*K*100)/100} ${K})`:''}${off?` translate(${off} 0)`:''}">${g}</g>`};
  let e='',b='';
  for(const [X,g,bw,off] of [[-4.3,fb.eL,fb.bL,4.2],[4.3,fb.eR,fb.bR,-4.2]]){
    const k=Math.cos(r+(X<0?-E:E));if(k<.24)continue;const x=hc+X*ca*(EK>1?1.08:1)+18.2*sa+lx*k,kk=.25+.75*k;e+=put(x,kk,off,g,1);if(bw)b+=put(x,kk,off,bw)}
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
const TONE=['#ec4e74','#f5bd42','#2fc690','#49b3fc','#975ef7','#f78652','#5f6ea4'],colOf=ci=>TONE[SI(ci)];   // målt på den rendrede kroppen
const leg3=(ci,H,F,f=0)=>tube3(`M${P(H)}L${P([F[0],F[1]-5])}`,CH.lw,ramp(colOf(ci),1,f),1);
// myk skygge på kroppen under hodet
const neck3=(hc,hy,dk)=>{const h=CH===CH0?1:CH.hs,y=hy+18.9+CH.hy-1.9*h;return `<ellipse cx="${f1(hc)}" cy="${f1(y-1.6)}" rx="${f1(10.6*h)}" ry="${f1(3.9*h)}" fill="${dk}" opacity=".42"/>`};
// hode uten pynt: skall + ansikt (hud+hår) + trekk
function head3(ci,seed,hood,ang,hc,hy,p,o,D){
  const t=aTag(ang),dx=hc-(50-Math.sin(ang*D2R)),dy=hy-HY0,yaw=headYaw(ang>180?ang-360:ang);
  const nh='h'+hood+'.h.'+SI(ci)+'.'+t,nf='rig.f.'+seed%5+'.'+t,np=LOD?sprPair(nh,nf):'';
  if(LOD&&t==='0'){const h0='h'+hood+'.h.'+SI(ci)+'.',f0='rig.f.'+seed%5+'.';sprPair(h0+'900',f0+'900');sprPair(h0+'2700',f0+'2700')}   // sidebildene lages klare til første skyv
  let s=np?at3(np,dx,dy):at3(nh,dx,dy)+at3(nf,dx,dy);
  if(D&&D.r&&RHAIR[D.r])s+=at3('rig.hair.'+D.r+'.'+t,dx,dy);
  return s+face3(hc,hy+2.5,yaw,o);
}

// Lem fra ledd J til mål E med lengde L: armer bøyes i albuen når målet er nært. Bein er alltid strake.
function limb(J,E,L,side,isLeg,straight,bend=1.6){
  const d=dist(J,E)||0.01,mx=(J[0]+E[0])/2,my=(J[1]+E[1])/2;
  if(d>=L-0.5||isLeg||straight)return `M${P(J)}L${P(E)}`;
  const h=Math.sqrt((L/2)**2-(d/2)**2),ux=(E[0]-J[0])/d,uy=(E[1]-J[1])/d;
  let px=-uy,py=ux;
  const score=(x,y)=>x*side+y*.6;
  if(score(-px,-py)>score(px,py)){px=-px;py=-py}
  return `M${P(J)}Q${f1(mx+px*h*bend)},${f1(my+py*h*bend)} ${P(E)}`;
}

// armen som holder i ankelen over: en myk bue utenom hodet (buen vokser fram når armen strekkes, så overgangen er jevn)
function gripArm(S,H,side){const k=clamp01((dist(S,H)-24)/34),q=(t,x,y)=>P([S[0]+(H[0]-S[0])*t+side*x*k,S[1]+(H[1]-S[1])*t+y*k]);return `M${P([S[0]-side*3*k,S[1]])}C${q(.33,19,13)} ${q(.67,23,-6)} ${P(H)}`}
// fingrene lukket rundt ankelen (over håndballen)
const grasp=(H,s)=>{const k=CH.hd,q=(x,y)=>P([H[0]+s*x*k,H[1]+y*k]);return `<path d="M${q(-4,-1.2)}L${q(-.8,-.6)}M${q(-3.6,1.6)}L${q(-.6,1.9)}" fill="none" stroke="#2a1208" stroke-opacity=".38" stroke-width="${f1(.9*k)}" stroke-linecap="round"/>`};
export const mirror=svg=>`<g transform="translate(100,0) scale(-1,1)">${svg}</g>`;

// ───────────────────────── hetter ─────────────────────────
// Forfra: {back} tegnes bak hodet, {front} oppå hetta. hx,hy = hodets sentrum (r=17).
function hoodFront(id,hx,hy,p,o){
  const {col,dk,pale}=p;
  const lx=o.lx||0,ly=o.ly||0,closed=o.blink||o.face==='blink'||o.face==='sleep';
  switch(id){
    case 'bunny':{
      // venstre øre rett opp, høyre øre med en sjarmerende knekk
      const L=`<g transform="rotate(-13 ${f1(hx-8)} ${f1(hy-13)})"><ellipse cx="${f1(hx-8)}" cy="${f1(hy-22.5)}" rx="5" ry="9.6" fill="${col}"/><ellipse cx="${f1(hx-8)}" cy="${f1(hy-21.8)}" rx="2.4" ry="6.4" fill="#ffb3c4" opacity=".85"/></g>`;
      const R=`<g transform="rotate(14 ${f1(hx+8)} ${f1(hy-13)}) translate(0 2)"><path d="M${f1(hx+3.2)},${f1(hy-13)}C${f1(hx+2.6)},${f1(hy-22)} ${f1(hx+4.5)},${f1(hy-27)} ${f1(hx+8.4)},${f1(hy-28)}C${f1(hx+12.4)},${f1(hy-28.6)} ${f1(hx+17.5)},${f1(hy-25.5)} ${f1(hx+18.8)},${f1(hy-21)}C${f1(hx+15.5)},${f1(hy-22.6)} ${f1(hx+13.2)},${f1(hy-21.8)} ${f1(hx+13)},${f1(hy-13)}Z" fill="${col}"/><path d="M${f1(hx+6.4)},${f1(hy-15)}C${f1(hx+6)},${f1(hy-21)} ${f1(hx+7)},${f1(hy-24.6)} ${f1(hx+9.4)},${f1(hy-25)}C${f1(hx+10.6)},${f1(hy-22)} ${f1(hx+10.2)},${f1(hy-18)} ${f1(hx+10.2)},${f1(hy-15)}Z" fill="#ffb3c4" opacity=".85"/></g>`;
      return {back:L+R,front:''};
    }
    case 'cat':{
      const ear=s=>`<path d="M${f1(hx+s*16.4)},${f1(hy-5.5)}L${f1(hx+s*15.2)},${f1(hy-23)}L${f1(hx+s*4)},${f1(hy-15.8)}Z" fill="${col}" stroke="${col}" stroke-width="3" stroke-linejoin="round"/><path d="M${f1(hx+s*14)},${f1(hy-9.5)}L${f1(hx+s*13.6)},${f1(hy-19.2)}L${f1(hx+s*7.6)},${f1(hy-15)}Z" fill="#ffb3c4" opacity=".8" stroke="#ffb3c4" stroke-opacity=".8" stroke-width="1.4" stroke-linejoin="round"/>`;
      return {back:ear(-1)+ear(1),front:''};
    }
    case 'frog':{
      const eye=s=>{const cx=hx+s*8.6,cy=hy-15.6;
        return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="6.6" fill="${col}"/><circle cx="${f1(cx)}" cy="${f1(cy-.4)}" r="4.5" fill="#fff"/>`+
          (closed?`<path d="M${f1(cx-4.6)},${f1(cy-.6)}A4.6,4.6 0 0 1 ${f1(cx+4.6)},${f1(cy-.6)}Z" fill="${col}"/><path d="M${f1(cx-4.2)},${f1(cy-.4)}h8.4" stroke="${dk}" stroke-width="1.3" stroke-linecap="round"/>`
            :`<circle cx="${f1(cx+lx*.7)}" cy="${f1(cy-.2+ly*.7)}" r="2.3" fill="${INK}"/><circle cx="${f1(cx+.8+lx*.7)}" cy="${f1(cy-1.1+ly*.7)}" r=".7" fill="#fff"/>`);
      };
      return {back:'',front:eye(-1)+eye(1)};
    }
    case 'dino':{
      const sp=mix(col,'#ffffff',.5);let s='';
      for(const [a,z] of [[-152,3.8],[-124,5.6],[-90,7],[-56,5.6],[-28,3.8]]){
        const r=a*Math.PI/180,w=0.2,R=16.2;
        const b1=[hx+R*Math.cos(r-w),hy+R*Math.sin(r-w)],b2=[hx+R*Math.cos(r+w),hy+R*Math.sin(r+w)],tp=[hx+(R+z+1)*Math.cos(r),hy+(R+z+1)*Math.sin(r)];
        s+=`<path d="M${P(b1)}L${P(tp)}L${P(b2)}Z" fill="${sp}" stroke="${sp}" stroke-width="2.2" stroke-linejoin="round"/>`;
      }
      return {back:s,front:''};
    }
    case 'unicorn':{
      const ear=s=>`<path d="M${f1(hx+s*15.5)},${f1(hy-7)}L${f1(hx+s*14.6)},${f1(hy-19)}L${f1(hx+s*7)},${f1(hy-14.5)}Z" fill="${col}" stroke="${col}" stroke-width="2.6" stroke-linejoin="round"/><path d="M${f1(hx+s*13.6)},${f1(hy-10)}L${f1(hx+s*13.2)},${f1(hy-16.4)}L${f1(hx+s*9.6)},${f1(hy-14)}Z" fill="${pale}"/>`;
      const mane=`<circle cx="${f1(hx-15.2)}" cy="${f1(hy-8.5)}" r="4.8" fill="#ff9ec7"/><circle cx="${f1(hx-17.2)}" cy="${f1(hy-.5)}" r="4.5" fill="#c9a3ff"/><circle cx="${f1(hx-16.4)}" cy="${f1(hy+7.4)}" r="4.1" fill="#8fe3c8"/>`;
      const horn=`<path d="M${f1(hx-4.4)},${f1(hy-14.6)}L${f1(hx)},${f1(hy-31)}L${f1(hx+4.4)},${f1(hy-14.6)}Q${f1(hx)},${f1(hy-12.6)} ${f1(hx-4.4)},${f1(hy-14.6)}Z" fill="#ffe38a" stroke="#e0a92a" stroke-width="1.1" stroke-linejoin="round"/><path d="M${f1(hx-3.4)},${f1(hy-18)}l6,-2M${f1(hx-2.4)},${f1(hy-22.4)}l4.4,-1.6M${f1(hx-1.4)},${f1(hy-26.6)}l2.6,-1" stroke="#e0a92a" stroke-width="1.1" stroke-linecap="round"/>`;
      return {back:mane+ear(-1)+ear(1),front:horn};
    }
    default:{ // bjørn
      return {back:`<circle cx="${f1(hx-11)}" cy="${f1(hy-13)}" r="5.2" fill="${col}"/><circle cx="${f1(hx+11)}" cy="${f1(hy-13)}" r="5.2" fill="${col}"/><circle cx="${f1(hx-11)}" cy="${f1(hy-13)}" r="2.5" fill="${dk}"/><circle cx="${f1(hx+11)}" cy="${f1(hy-13)}" r="2.5" fill="${dk}"/>`,front:''};
    }
  }
}

// ───────────────────────── pass 9: rendret pynt (art/wear) ─────────────────────────
// pakker: wear (spesialfigurer, vakt, merker, kasse, sky), wearx (reisende, paraply, vinter, snømann, Pip), rare, outfit.
// W3(navn, vinkel, dx, dy): spriten for vinkelen (16 eller 8 trinn; aTag tar hensyn til speiling), '' = tegn den gamle.
// Er bare den ene vinkelen tom (skjult bak kroppen), gis ' ' – da skal ingenting tegnes. Pakken hentes når noe først trenger den.
const wAsk=n=>needPack(n.slice(0,n.indexOf('.')))&&hasSpr(n);
const wHas=n=>hasSpr(n)||wAsk(n);
// kroppsting: WB (bredden følger de lubne brettfigurene, CH.bx); halsting henger litt lavere der
const W_NECK=/collar|scarf|tie|lan$|monocle/;
const W_LOW={'wear.sash':-1,'outfit.badge.b':4,'rare.baby.b':4.5,'rare.helmet.b':3.5};   // under det store hodet på brettet
const WB=(n,a,by)=>n==='wear.collar'&&CH!==CH0?W3(n,a,0,by+5.6,CH.bx*1.08,1.4):CH!==CH0&&n.startsWith('outfit.scarf')?W3(n,a,0,by+.6,CH.bx,.6):W3(n,a,n==='outfit.badge.b'&&CH!==CH0?-7*Math.cos(a*Math.PI/180):0,by+(CH===CH0?0:W_NECK.test(n)?3.4:W_LOW[n]||0),CH.bx,1);   // på brettet: tykkere krage, kortere skjerf (magemerket skal synes)
function W3(n,a,dx=0,dy=0,sx,sy){
  if(!wHas(n+'.0'))return '';
  let k=n+'.'+aTag(Math.round(a/22.5)*22.5);
  if(!hasSpr(k)){const t=((FL<0?-a:a)%360+360)%360;if(hasSpr(n+'.225'))return ' ';k=n+'.'+(Math.round((t-.01)/45)%8)*450;if(!hasSpr(k))return ' '}
  return at3(k,f1(dx),f1(dy),sx,sy)}
const WH=()=>CH===CH0?1:1.25;   // ting i hånda på brettfigurene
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
const star=(cx,cy,r,fill)=>{let d='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;d+=(i?'L':'M')+f1(cx+rr*Math.cos(a))+','+f1(cy+rr*Math.sin(a))}return `<path d="${d}Z" fill="${fill}"/>`};
const twinkle=(cx,cy,r,fill,op)=>`<path d="M${f1(cx)},${f1(cy-r)}Q${f1(cx+r*.18)},${f1(cy-r*.18)} ${f1(cx+r)},${f1(cy)}Q${f1(cx+r*.18)},${f1(cy+r*.18)} ${f1(cx)},${f1(cy+r)}Q${f1(cx-r*.18)},${f1(cy+r*.18)} ${f1(cx-r)},${f1(cy)}Q${f1(cx-r*.18)},${f1(cy-r*.18)} ${f1(cx)},${f1(cy-r)}Z" fill="${fill}" opacity="${f1(op)}"/>`;

// Bærerens hjelm (forfra): lys hjelm med fargestripe og skjerm
const helmetFront=(hx,hy,p,a2=0)=>W3('wear.lift',a2,hx-50,hy-30.3)||`<path d="M${f1(hx-18.6)},${f1(hy-3)}A18.6,18.6 0 0 1 ${f1(hx+18.6)},${f1(hy-3)}Z" fill="#fff4dc"/><path d="M${f1(hx-3.2)},${f1(hy-21.4)}h6.4v18.4h-6.4Z" fill="${p.dk}"/><path d="M${f1(hx-14)},${f1(hy-13)}a15,15 0 0 1 8,-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/><rect x="${f1(hx-20)}" y="${f1(hy-4.6)}" width="40" height="4.2" rx="2.1" fill="#e9d2a6"/>`;
const helmetSide=(hy,p)=>W3('wear.lift',90,-1,hy-30.3)||`<path d="M30.6,${f1(hy-2)}A18.6,18.6 0 0 1 67.6,${f1(hy-3.6)}Z" fill="#fff4dc"/><path d="M35,${f1(hy-14.5)}Q49,${f1(hy-25)} 62.5,${f1(hy-13)}" stroke="${p.dk}" stroke-width="5.6" fill="none"/><path d="M30,${f1(hy-3.6)}L71,${f1(hy-4.6)}" stroke="#e9d2a6" stroke-width="4.2" stroke-linecap="round"/>`;
// Dirigentens flosshatt (forfra og fra siden), litt på snei
// flosshatten på brettet: litt lavere (skaleres om bremmen)
const hatS=(s,hx,hy)=>!s||s===' '||CH===CH0?s:`<g transform="translate(${f1(hx)} ${f1(hy-13)}) scale(1 .78) translate(${f1(-hx)} ${f1(13-hy)})">${s}</g>`;
const topHat=(cx,cy,tilt,p,a2,hx,hy)=>(a2!=null&&hatS(W3('wear.hat',a2,hx-50,hy-29),hx,hy))||`<g transform="rotate(${tilt} ${f1(cx)} ${f1(cy)})"><ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="13" ry="3.4" fill="#231a2b"/><path d="M${f1(cx-8.4)},${f1(cy)}L${f1(cx-9.2)},${f1(cy-16)}Q${f1(cx)},${f1(cy-18.2)} ${f1(cx+9.2)},${f1(cy-16)}L${f1(cx+8.4)},${f1(cy)}Q${f1(cx)},${f1(cy+1.8)} ${f1(cx-8.4)},${f1(cy)}Z" fill="#2e2338"/><path d="M${f1(cx-8.6)},${f1(cy-5.6)}Q${f1(cx)},${f1(cy-3.8)} ${f1(cx+8.6)},${f1(cy-5.6)}L${f1(cx+8.4)},${f1(cy-1.4)}Q${f1(cx)},${f1(cy+.4)} ${f1(cx-8.4)},${f1(cy-1.4)}Z" fill="${p.col}"/><path d="M${f1(cx-5.6)},${f1(cy-14.6)}L${f1(cx-5.4)},${f1(cy-7.4)}" stroke="#ffffff" stroke-opacity=".28" stroke-width="2.2" stroke-linecap="round"/></g>`;
const baton=(H,dir)=>{const w=w0('wear.baton',H[0],H[1],Math.atan2(dir[0],-dir[1])/D2R,WH(),WH());if(w)return w;const E=[H[0]+dir[0],H[1]+dir[1]];return `<path d="M${P(H)}L${P(E)}" stroke="#3b2a1a" stroke-width="3.6" stroke-linecap="round"/><path d="M${P(lerpP(H,E,.4))}L${P(E)}" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round"/><circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="2.2" fill="#3b2a1a"/>`};
const ring=(H)=>w0('wear.ring',H[0],H[1],0,WH(),WH())||`<circle cx="${f1(H[0])}" cy="${f1(H[1]+6.4)}" r="6.4" fill="none" stroke="#b07a10" stroke-width="3.4"/><circle cx="${f1(H[0])}" cy="${f1(H[1]+6.4)}" r="6.4" fill="none" stroke="${GOLD}" stroke-width="2"/>`;
const liftBadge=(x,y)=>`<g transform="translate(${f1(x)},${f1(y)})"><circle r="7.6" fill="${HONEY}" stroke="#2a1700" stroke-opacity=".35" stroke-width="1.2"/><path d="M0,4.6V-4M-3.8,-.4L0,-4.4L3.8,-.4" stroke="#2a1700" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
// spesialmerke (pass 5): alle fire spesialene har et tydelig merke i hjørnet – farge og symbol sier hva de rydder
// Lifter ↕ (kolonnen), Acrobat ↔ (raden), Conductor ★ (hele fargen), Circus ✸ (rundt seg)
const SP_COL={bearer:HONEY,acrobat:'#ff6fae',conductor:'#a77bff',circus:'#3fc4e8',postman:'#e2412f'};
const spBadge=(kind,x,y)=>{const c=SP_COL[kind];if(!c)return '';const w=w0('wear.sp.'+kind,x,y);if(w)return w;const st='stroke="#2a1700" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const sym=kind==='bearer'?`<path d="M0,-5.6V5.6M-3.4,-2.6L0,-6L3.4,-2.6M-3.4,2.6L0,6L3.4,2.6" ${st}/>`
    :kind==='acrobat'?`<path d="M-5.6,0H5.6M-2.6,-3.4L-6,0L-2.6,3.4M2.6,-3.4L6,0L2.6,3.4" ${st}/>`
    :kind==='conductor'?star(0,.4,5.4,'#2a1700')
    :kind==='postman'?`<rect x="-5.4" y="-3.8" width="10.8" height="7.6" rx="1.2" fill="#fffaf0" stroke="#2a1700" stroke-width="1.6"/><path d="M-4.8,-3.2L0,.8L4.8,-3.2" stroke="#2a1700" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`
    :`<circle r="2" fill="#2a1700"/><path d="M0,-6.2V-3.8M0,6.2V3.8M-6.2,0H-3.8M6.2,0H3.8M-4.4,-4.4L-2.7,-2.7M4.4,4.4L2.7,2.7M-4.4,4.4L-2.7,2.7M4.4,-4.4L2.7,-2.7" stroke="#2a1700" stroke-width="2" stroke-linecap="round"/>`;
  return `<g transform="translate(${f1(x)},${f1(y)})"><circle r="9.6" fill="#2a1d2e" opacity=".35" cy="1.2"/><circle r="9.2" fill="${c}" stroke="#fffaf0" stroke-width="1.6"/>${sym}</g>`};
// ── tilbehør for vakt (tile.guard), reisende (tile.home) og paraply (tile.umbrella) ──
const CAP='#2c3557',CAPD='#1b2240',PACK='#c98b4b',PACKD='#8a5a2b',SHAFT='#4a3426';
const accOf=t=>t&&(t.guard||t.home||t.umbrella)?{guard:!!t.guard,trav:!!t.home,umb:!!t.umbrella}:null;
// vaktas skyggelue forfra (hodets sentrum hx,hy): skjermen ligger lavt over brynene
const capFront=(hx,hy,a2=0)=>W3('wear.gcap',a2,hx-50,hy-30.2)||`<path d="M${f1(hx-17.6)},${f1(hy-5)}Q${f1(hx-18.4)},${f1(hy-22)} ${f1(hx)},${f1(hy-22.6)}Q${f1(hx+18.4)},${f1(hy-22)} ${f1(hx+17.6)},${f1(hy-5)}Z" fill="${CAP}"/><path d="M${f1(hx-12)},${f1(hy-17.4)}q5,-3.6 11,-3.8" stroke="#fff" stroke-opacity=".28" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="${f1(hx-18.6)}" y="${f1(hy-10)}" width="37.2" height="5.8" rx="2.6" fill="${GOLD}" stroke="#8a6a12" stroke-width=".8"/><path d="M${f1(hx-14.6)},${f1(hy-5.2)}Q${f1(hx)},${f1(hy+1.4)} ${f1(hx+14.6)},${f1(hy-5.2)}Q${f1(hx)},${f1(hy-2.4)} ${f1(hx-14.6)},${f1(hy-5.2)}Z" fill="#11162b"/><circle cx="${f1(hx)}" cy="${f1(hy-16)}" r="5" fill="#fffaf0"/>${star(hx,hy-16,4.2,GOLD)}`;
const capSide=hy=>W3('wear.gcap',90,-1,hy-30.2)||`<path d="M31.4,${f1(hy-4.4)}Q30.8,${f1(hy-21.6)} 49,${f1(hy-22.4)}Q66.2,${f1(hy-21.6)} 66.6,${f1(hy-5.4)}Z" fill="${CAP}"/><rect x="30.6" y="${f1(hy-10)}" width="36.8" height="5.8" rx="2.6" fill="${GOLD}" stroke="#8a6a12" stroke-width=".8"/><path d="M61.4,${f1(hy-5.8)}Q71.6,${f1(hy-6.6)} 76,${f1(hy-2.6)}Q69,${f1(hy-1.4)} 61,${f1(hy-3)}Z" fill="#11162b"/>${star(58.6,hy-14.4,3.2,GOLD)}`;
// fløyta: i snor på brystet – eller i munnen (vakta blåser)
const whistleG=(x,y,r)=>w0('wear.whis',x,y,r)||`<g transform="rotate(${f1(r)} ${f1(x)} ${f1(y)})"><rect x="${f1(x-4.8)}" y="${f1(y-2.4)}" width="9.6" height="4.8" rx="2.2" fill="#d9dde6" stroke="#454a5a" stroke-width="1"/><circle cx="${f1(x+2.4)}" cy="${f1(y+.4)}" r="3" fill="#eef1f6" stroke="#454a5a" stroke-width="1"/><rect x="${f1(x-4.4)}" y="${f1(y-1)}" width="2.4" height="1.8" rx=".5" fill="#454a5a"/></g>`;
function whistleFront(hx,hy,fy,by,inMouth){
  if(inMouth){const x=hx+5.6,y=fy+5.6;
    return `<path d="M${f1(hx-7)},${f1(hy+14)}Q${f1(hx+1)},${f1(hy+17)} ${f1(x+3.6)},${f1(y+2)}" stroke="#e94f4f" stroke-width="1.5" fill="none"/>`+whistleG(x,y,-14)}
  const lan=WB('wear.lan',0,by);if(lan)return lan;
  const x=57.4,y=51.6+by;
  return `<path d="M${f1(hx-6.6)},${f1(hy+14.4)}Q${f1(x-6)},${f1(y+1)} ${f1(x-1.4)},${f1(y-3.4)}M${f1(hx+6.6)},${f1(hy+14.4)}L${f1(x+.6)},${f1(y-3.6)}" stroke="#e94f4f" stroke-width="1.5" fill="none"/>`+whistleG(x,y,74);
}
// vaktas uniform: refleksstripe nederst på jakka og gylne skulderklaffer – lett å kjenne igjen også på 7×7
const HIVIS='#e4f23c';
const guardFront=(by,a2=0)=>WB('wear.vest',a2,by)||`<path d="M35.6,${f1(64+by)}Q50,${f1(68.6+by)} 64.4,${f1(64+by)}L65,${f1(68.4+by)}Q50,${f1(73.4+by)} 35,${f1(68.4+by)}Z" fill="${HIVIS}"/><path d="M35.3,${f1(66.3+by)}Q50,${f1(71+by)} 64.7,${f1(66.3+by)}" stroke="#ffffff" stroke-width="1.2" fill="none" opacity=".9"/>`+
  `<rect x="35.4" y="${f1(42.2+by)}" width="8.6" height="4.4" rx="2.2" fill="${GOLD}" stroke="#8a6a12" stroke-width=".8" transform="rotate(-14 39.7 ${f1(44.4+by)})"/><rect x="56" y="${f1(42.2+by)}" width="8.6" height="4.4" rx="2.2" fill="${GOLD}" stroke="#8a6a12" stroke-width=".8" transform="rotate(14 60.3 ${f1(44.4+by)})"/>`;
const guardSide=by=>WB('wear.vest',90,by)||`<path d="M38.6,${f1(64+by)}Q50,${f1(67.6+by)} 62.6,${f1(64+by)}L62,${f1(68.4+by)}Q50,${f1(72.6+by)} 39.6,${f1(68.4+by)}Z" fill="${HIVIS}"/><path d="M39,${f1(66.3+by)}Q50,${f1(70+by)} 62.3,${f1(66.3+by)}" stroke="#ffffff" stroke-width="1.2" fill="none" opacity=".9"/>`+
  `<rect x="46" y="${f1(42+by)}" width="9" height="4.4" rx="2.2" fill="${GOLD}" stroke="#8a6a12" stroke-width=".8"/>`;
// ryggsekken: bak kroppen (stikker ut på sidene) + stropper foran
const packBack=by=>wHas('wearx.pack.0')?'':`<rect x="30.6" y="${f1(44+by)}" width="38.8" height="25" rx="8" fill="${PACKD}"/><rect x="32" y="${f1(45.4+by)}" width="36" height="22.2" rx="7" fill="${PACK}"/><path d="M41,${f1(42.6+by)}q9,-4.6 18,0" stroke="${PACKD}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
const packStraps=(by,a2=0)=>WB('wearx.pack',a2,by)||`<path d="M42.4,${f1(43.4+by)}Q40.6,${f1(52+by)} 41.2,${f1(62+by)}M57.6,${f1(43.4+by)}Q59.4,${f1(52+by)} 58.8,${f1(62+by)}" stroke="${PACKD}" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="39.6" y="${f1(51.4+by)}" width="3.6" height="3" rx=".8" fill="#e9d2a6"/><rect x="57" y="${f1(51.4+by)}" width="3.6" height="3" rx=".8" fill="#e9d2a6"/>`;
const packSide=by=>wHas('wearx.pack.0')?'':`<rect x="26.6" y="${f1(44.4+by)}" width="18" height="25.4" rx="6.4" fill="${PACKD}"/><rect x="28" y="${f1(45.8+by)}" width="15" height="22.6" rx="5.4" fill="${PACK}"/><path d="M29.6,${f1(56+by)}h11" stroke="${PACKD}" stroke-width="1.6" stroke-linecap="round"/><rect x="31.8" y="${f1(58.4+by)}" width="7.4" height="6" rx="2" fill="${PACKD}" opacity=".55"/>`;
// paraplyen: duken (toppen i 0,0, åpner seg nedover ±31) med panelbord; spin 0..1 dreier panelene rundt (snurr)
const UY=()=>CH===CH0?-2.6:-3.4;
function canopy(p,spin=0){
  const w3=COLS.indexOf(p.col),fr=((Math.round(spin*6)%6)+6)%6;
  if(w3>=0){const c=w0(`wearx.can.${w3}.${fr}`,0,0);if(c)return c}
  const ph=((spin*90)%90+90)%90,off=ph%45,flip=Math.floor(ph/45);
  const xs=[-31];for(let a=-90+off+(off<.01?45:0);a<89.9;a+=45)xs.push(31*Math.sin(a*D2R));xs.push(31);
  let s='';
  for(let i=0;i<xs.length-1;i++){const x0=xs[i],x1=xs[i+1],w=x1-x0;if(w<.3)continue;
    const fill=(i+flip)%2?'#fffaf0':p.col;
    s+=`<path d="M${f1(x0)},15Q${f1(x0*.5)},1.2 0,0Q${f1(x1*.5)},1.2 ${f1(x1)},15Q${f1((x0+x1)/2)},${f1(15-Math.min(4.2,w*.27))} ${f1(x0)},15Z" fill="${fill}" stroke="${p.dk}" stroke-width=".9" stroke-linejoin="round"/>`}
  return s+`<path d="M-31,15Q-15.5,1.2 0,0Q15.5,1.2 31,15" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="1.5" stroke-linecap="round"/><path d="M-21,7.4q8,-5.4 17,-6" stroke="#fff" stroke-opacity=".45" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="0" cy="-1.4" r="1.9" fill="${SHAFT}"/>`;
}
// skaftet fra duken ned til hånda (tegnes bak hodet), med krok under hånda
const umbShaft=(x0,y0,H)=>wHas('wearx.shaft')?w0('wearx.shaft',x0,y0,-Math.atan2(H[0]-x0,H[1]-y0)/D2R,1,Math.hypot(H[0]-x0,H[1]-y0)/40)+w0('wearx.hook',H[0],H[1]):`<path d="M${f1(x0)},${f1(y0)}L${P(H)}" stroke="${SHAFT}" stroke-width="2.4" stroke-linecap="round"/><path d="M${P(H)}l.6,4q.4,3.6 -3,3.8q-2.6,0 -2.8,-2.6" stroke="${SHAFT}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
export function umbrellaArt(ci,seed=0,by=0,spin=0,small){const p=pal(ci,seed);return `<g transform="translate(52,${f1((small&&figReady('bear')?-3.4:UY())+by*.8)}) rotate(-4)">${canopy(p,spin)}</g>`}
// ballongen i snor (forankret i hånda, 0,0 = hånda): brukes direkte i tileSvg og som CSS-pynt på brettet (DECO.balloon)
const balloonG=(col,lt)=>w0('wearx.bal',0,0)||`<g transform="translate(0,8) scale(1.22)"><path d="M0,0Q-3.4,-12 1.2,-22Q4.6,-30 .4,-36.6" stroke="#f4efe6" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M-1.8,-35.4l2.2,-2.6l2.2,2.6z" fill="${col}"/><ellipse cx=".4" cy="-47.6" rx="10.4" ry="11.8" fill="${col}" stroke="#fff" stroke-width="1.8"/><ellipse cx="-3.2" cy="-51.6" rx="3" ry="4.4" fill="${lt}" opacity=".85" transform="rotate(-24 -3.2 -51.6)"/><circle cx="-4.4" cy="-54.4" r="1.2" fill="#fff" opacity=".9"/></g>`;
const BALLOON=['#ff5d73','#ffd23f','#36d399','#4cb5ff','#b78cff','#ff9a5c'];
const balloonCol=()=>'#ff3b5c';   // alle reisende har samme røde ballong – lett å se hvem som skal hjem
// Sirkuskrage: bølget krage i hvitt og honning rundt halsen
function collar(cx,cy,w,a2,by){if(a2!=null){const c=WB('wear.collar',a2,by);if(c)return c}let s='';const n=7;
  for(let i=0;i<n;i++){const k=i/(n-1),x=cx-w/2+k*w,y=cy+Math.sin(k*Math.PI)*4.6-1;s+=`<circle cx="${f1(x)}" cy="${f1(y)}" r="4.5" fill="${i%2?HONEY:'#fffaf0'}" stroke="#2a1d2e" stroke-opacity=".25" stroke-width=".9"/>`}
  return s}
function glitter(cx,cy,t,seed){let s='';
  const pts=[[-27,-14],[26,-22],[29,14],[-30,20],[0,-38]];
  pts.forEach(([dx,dy],i)=>{const k=Math.sin(t*3.1+i*2.3+seed%7);if(k>.15)s+=twinkle(cx+dx,cy+dy,2.4+k*3.6,i%2?'#fff3b0':'#ffffff',.25+k*.75)});
  return s}

// Fargesymbolet på brystet som former (uavhengig av skrifttype)
function glyph(ci,x,y,fill){
  switch(ci){
    case 0:return `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.3" fill="${fill}"/>`;
    case 1:return `<path d="M${f1(x)},${f1(y-2.7)}L${f1(x+2.7)},${f1(y+2)}L${f1(x-2.7)},${f1(y+2)}Z" fill="${fill}" stroke="${fill}" stroke-width=".6" stroke-linejoin="round"/>`;
    case 2:return `<rect x="${f1(x-2.1)}" y="${f1(y-2.1)}" width="4.2" height="4.2" rx=".5" fill="${fill}"/>`;
    case 3:return `<path d="M${f1(x)},${f1(y-2.9)}L${f1(x+2.6)},${f1(y)}L${f1(x)},${f1(y+2.9)}L${f1(x-2.6)},${f1(y)}Z" fill="${fill}"/>`;
    case 4:return star(x,y+.2,3,fill);
    case GUARD_CI:return star(x,y+.2,3.2,GOLD);
    default:return `<path d="M${f1(x)},${f1(y-2.6)}v5.2M${f1(x-2.6)},${f1(y)}h5.2" stroke="${fill}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
}

// ───────────────────────── sjeldne figurer, antrekk og fargesymboler ─────────────────────────
// look.rare: utseende-nøkkel ('grandpa' …) eller id fra levels.RARES (setRares) – tileSvg tar den fra tile.rare.
// look.outfit: {slot: id} | [ids] | id  (skjerf, solbriller, festhatt, stjernemerke, kappe, gullsko – gjenkjennes på id-en).
// look.colorblind: stort, kontraststerkt symbol per farge på magen.
export const RARE_LOOKS=['grandpa','baby','twins','chef','monocle','skates','doctor','dj','captain','flowerhat','professor','helmet'];
const RARE_ALIAS={grandpa:'grandpa',gus:'grandpa',cane:'grandpa',baby:'baby',bo:'baby',twins:'twins',twin:'twins',tik:'twins',tak:'twins',
  chef:'chef',pip:'chef',monocle:'monocle',hops:'monocle',sir:'monocle',skates:'skates',skate:'skates',lulu:'skates',doctor:'doctor',doc:'doctor',bea:'doctor',
  dj:'dj',max:'dj',captain:'captain',wim:'captain',flowerhat:'flowerhat',rose:'flowerhat',nana:'flowerhat',professor:'professor',prof:'professor',owl:'professor',
  helmet:'helmet',spark:'helmet',electrician:'helmet'};
const rareReg=new Map();
function rareGuess(x){
  const s=String(x).toLowerCase();if(RARE_LOOKS.includes(s))return s;
  for(const tk of s.split(/[^a-z]+/))if(RARE_ALIAS[tk])return RARE_ALIAS[tk];
  for(const k in RARE_ALIAS)if(k.length>=4&&s.includes(k))return RARE_ALIAS[k];
  return null}
// registrer levels.RARES ({id, look}) så tile.rare = id finner riktig utseende
export function setRares(list){for(const r of list||[])if(r&&r.id!=null)rareReg.set(String(r.id),RARE_LOOKS.includes(r.look)?r.look:rareGuess(r.look||r.id))}
export function rareKey(x){if(x==null||x===false||x==='')return null;const s=String(x);if(RARE_LOOKS.includes(s))return s;if(rareReg.has(s))return rareReg.get(s);return rareGuess(s)}
// ── pass 7: Postbudet (kind 'postman'): rød skyggelue med konvoluttmerke og en veske på hofta ──
const POST='#e2412f',POSTD='#a52a1d',POSTV='#24305e',BAG='#c98b4b',BAGD='#8a5a2b';
const envelope=(x,y,w=8.4)=>{const h=w*.66;return `<rect x="${f1(x-w/2)}" y="${f1(y-h/2)}" width="${f1(w)}" height="${f1(h)}" rx="1" fill="#fffaf0" stroke="${POSTV}" stroke-width=".8"/><path d="M${f1(x-w/2+.4)},${f1(y-h/2+.4)}L${f1(x)},${f1(y+h*.08)}L${f1(x+w/2-.4)},${f1(y-h/2+.4)}" stroke="${POST}" stroke-width="1" fill="none" stroke-linejoin="round"/>`};
const postCapFront=(hx,hy,a2=0)=>W3('wear.pcap',a2,hx-50,hy-30.2)||`<path d="M${f1(hx-17.6)},${f1(hy-5)}Q${f1(hx-18.6)},${f1(hy-23)} ${f1(hx)},${f1(hy-23.4)}Q${f1(hx+18.6)},${f1(hy-23)} ${f1(hx+17.6)},${f1(hy-5)}Z" fill="${POST}"/><path d="M${f1(hx+6)},${f1(hy-21.6)}Q${f1(hx+16.6)},${f1(hy-19)} ${f1(hx+17.4)},${f1(hy-6)}" stroke="${POSTD}" stroke-width="3.4" fill="none" opacity=".55"/><path d="M${f1(hx-12)},${f1(hy-18)}q5,-3.6 11,-3.8" stroke="#fff" stroke-opacity=".32" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="${f1(hx-18.6)}" y="${f1(hy-10)}" width="37.2" height="5.6" rx="2.6" fill="${POSTV}"/><path d="M${f1(hx-17)},${f1(hy-7.2)}h34" stroke="#fff3d6" stroke-width="1.1" stroke-dasharray="2.2 1.6" opacity=".8"/><path d="M${f1(hx-15)},${f1(hy-5.2)}Q${f1(hx)},${f1(hy+1.8)} ${f1(hx+15)},${f1(hy-5.2)}Q${f1(hx)},${f1(hy-2.2)} ${f1(hx-15)},${f1(hy-5.2)}Z" fill="#141a33"/>${envelope(hx,hy-15.6,9)}`;
const postCapSide=hy=>W3('wear.pcap',90,-1,hy-30.2)||`<path d="M31.4,${f1(hy-4.4)}Q30.8,${f1(hy-22.4)} 49,${f1(hy-23.2)}Q66.2,${f1(hy-22.4)} 66.6,${f1(hy-5.4)}Z" fill="${POST}"/><rect x="30.6" y="${f1(hy-10)}" width="36.8" height="5.6" rx="2.6" fill="${POSTV}"/><path d="M61.4,${f1(hy-5.8)}Q72.6,${f1(hy-6.8)} 77,${f1(hy-2.4)}Q69,${f1(hy-1)} 61,${f1(hy-3)}Z" fill="#141a33"/>${envelope(55,hy-15.4,8)}`;
const satchelFront=(by,a2=0)=>WB('wear.bag',a2,by)||`<path d="M40.6,${f1(44+by)}L66.4,${f1(62+by)}" stroke="${BAGD}" stroke-width="3.6" stroke-linecap="round"/><path d="M40.6,${f1(44+by)}L66.4,${f1(62+by)}" stroke="${BAG}" stroke-width="2" stroke-linecap="round"/><rect x="60.4" y="${f1(60.4+by)}" width="14" height="11.4" rx="2.6" fill="${BAG}" stroke="${BAGD}" stroke-width="1.2"/>${envelope(65.4,60.6+by,7)}<path d="M60.4,${f1(62.6+by)}h14v2.6q-7,3.4 -14,0z" fill="${BAGD}"/><rect x="66" y="${f1(64.2+by)}" width="2.8" height="2.6" rx=".6" fill="${GOLD}"/>`;
const satchelSide=by=>WB('wear.bag',90,by)||`<path d="M55.6,${f1(43.6+by)}L45,${f1(61+by)}" stroke="${BAGD}" stroke-width="3.4" stroke-linecap="round"/><rect x="36.6" y="${f1(60+by)}" width="13.6" height="11.6" rx="2.6" fill="${BAG}" stroke="${BAGD}" stroke-width="1.2"/>${envelope(42,60.4+by,6.6)}<path d="M36.6,${f1(62.2+by)}h13.6v2.6q-6.8,3.4 -13.6,0z" fill="${BAGD}"/><rect x="42.2" y="${f1(63.8+by)}" width="2.6" height="2.6" rx=".6" fill="${GOLD}"/>`;
// ── pass 7: Pip skøyerknekten (tile.pip / look.pip): stripete strikkelue med dusk og et frekt flir ──
const PIP_A='#ff8a2b',PIP_B='#2b2340';
function pipCap(hx,hy,k=1,a2=0){   // k: bredde (vending)
  const w3=W3('wearx.pip',a2,hx-50,hy-29);if(w3)return w3;
  const cy=hy-4,R=18.2,y0=hy-23,y1=hy-5,n=5;let s='';
  for(let i=0;i<n;i++){const ya=y0+(y1-y0)*i/n,yb=y0+(y1-y0)*(i+1)/n,wa=Math.sqrt(Math.max(0,R*R-(cy-ya)**2))*k,wb=Math.sqrt(Math.max(0,R*R-(cy-yb)**2))*k;
    s+=`<path d="M${f1(hx-wa)},${f1(ya)}L${f1(hx+wa)},${f1(ya)}L${f1(hx+wb)},${f1(yb+.3)}L${f1(hx-wb)},${f1(yb+.3)}Z" fill="${i%2?PIP_B:PIP_A}"/>`}
  const w=R*k;
  return s+`<rect x="${f1(hx-w-.6)}" y="${f1(hy-7.4)}" width="${f1(2*w+1.2)}" height="5.8" rx="2.8" fill="${PIP_B}"/><path d="M${f1(hx-w+1.6)},${f1(hy-4.5)}h${f1(2*w-3.2)}" stroke="${PIP_A}" stroke-width="1.2" stroke-dasharray="1.6 1.8"/>`+
    `<path d="M${f1(hx+4)},${f1(y0+1.2)}q7,-2.6 11.4,2.4" stroke="${PIP_B}" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="${f1(hx+15.8)}" cy="${f1(y0+4.6)}" r="4.2" fill="${PIP_A}"/><circle cx="${f1(hx+14.6)}" cy="${f1(y0+3.4)}" r="1.4" fill="#fff" opacity=".6"/>`;
}
// frekt: det ene øyenbrynet høyt, tunga ut i munnviken
const pipFace=(hx,fy,side)=>side?`<path d="M57,${f1(fy-6.6)}q3,-2.4 6.6,-1" stroke="${INK}" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M62.6,${f1(fy+5.4)}q1.6,2.8 3.4,.6z" fill="#ff7a96"/>`
  :`<path d="M${f1(hx+2.4)},${f1(fy-7.2)}q2.8,-2.4 5.8,-.8" stroke="${INK}" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M${f1(hx-7.4)},${f1(fy-5.4)}l4.6,.6" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/><path d="M${f1(hx+1.4)},${f1(fy+5.4)}q1.4,3.4 3.6,1z" fill="#ff7a96" stroke="${MOUTH}" stroke-width=".5"/>`;
// pass 7: småting oppå figuren som overlegg (ov): Pip-merker (tile.pipHits), nattlue på sovende («Sleepover!»: look.pyj),
// rundstykke på hodet til bakerens løfter (look.bun). hx/hy = hodets midtpunkt.
function extraOv(tile,look,hx,hy,raw){const c0=CH;CH=chFor(look);try{return extraOv1(tile,look,hx,hy,raw)}finally{CH=c0}}
function extraOv1(tile,look,hx,hy,raw){const s=extraOv0(tile,look,hx,hy,raw);return s&&look.small?`<g${headTr({},hx,hy,true)}>${s}</g>`:s}
function extraOv0(tile,look,hx,hy,raw){
  if(raw)return '';
  let s='';
  if(tile.pip&&tile.pipHits>0)for(let i=0;i<Math.min(2,tile.pipHits);i++)s+=w0('wearx.tape',hx-13+i*7.4,hy-1-i*3,-14+i*22)||`<g transform="translate(${f1(hx-13+i*7.4)} ${f1(hy+2-i*3)}) rotate(${-14+i*22})"><rect x="-3.6" y="-3.2" width="7.2" height="6.4" rx="1.4" fill="#fff6c2" stroke="#2a1d2e" stroke-width=".9"/>${star(0,0,2.4,GOLD)}</g>`;
  if(look.pyj&&tile.sleep)s+=(wHas('wearx.night')?at3('wearx.night',f1(hx-50),f1(hy-29)):'')||`<path d="M${f1(hx-16.4)},${f1(hy-9)}Q${f1(hx-12)},${f1(hy-24)} ${f1(hx+4)},${f1(hy-21)}Q${f1(hx+18)},${f1(hy-18)} ${f1(hx+25)},${f1(hy-4)}Q${f1(hx+12)},${f1(hy-14)} ${f1(hx+16.4)},${f1(hy-9)}Z" fill="#5b7fd6"/><path d="M${f1(hx-8)},${f1(hy-21)}l3,11M${f1(hx+3)},${f1(hy-21.4)}l1.4,11.4M${f1(hx+13)},${f1(hy-17)}l-1,7" stroke="#fff" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round"/><rect x="${f1(hx-17.4)}" y="${f1(hy-10.6)}" width="34.8" height="5" rx="2.5" fill="#eef3ff"/><circle cx="${f1(hx+25)}" cy="${f1(hy-3.4)}" r="3.4" fill="#fff6c2"/>`;
  if(look.bun)s+=w0('wearx.bun',hx,hy-17.6)||`<g transform="translate(${f1(hx)} ${f1(hy-20.6)})"><ellipse rx="10.4" ry="6.4" fill="#d9893a"/><ellipse cy="-1" rx="9.4" ry="5.2" fill="#f0b05a"/><path d="M-5,-3.6l2.4,4M0,-4.6l1,4.6M5,-3.6l-1.4,4" stroke="#b5651d" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="-4" cy="-3" rx="3" ry="1.3" fill="#fff" opacity=".45"/></g>`;
  return s;
}
const OUTFIT_KEYS=[['bdcrown','crown'],['crown','kcrown'],['rainbow','rainbow'],['bowtie','bowtie'],['sailor','sailor'],['sunhat','sunhat'],['earmuff','muffs'],
  ['apple','apples'],['basket','apples'],['lantern','lantern'],['rope','rope'],['scarf','scarf'],['sneak','gold'],['shoe','gold'],['boot','gold'],['badge','badge'],['sungl','glasses'],['glass','glasses'],['shade','glasses'],
  ['party','party'],['hat','party'],['cape','cape'],['cloak','cape'],['star','badge'],['gold','gold']];
const outfitIds=of=>!of?[]:typeof of==='string'?[of]:Array.isArray(of)?of.filter(Boolean):typeof of==='object'?Object.values(of).filter(v=>typeof v==='string'&&v):[];
const HAT_RARES={chef:1,monocle:1,captain:1,flowerhat:1,professor:1,helmet:1,dj:1};
const RHAIR={grandpa:'#ebe7e0',flowerhat:'#d9d3cc',captain:'#f2efe9'};
const dressCache=new Map();
function dress(look,kind,guard){
  const rk=look.__bow?null:rareKey(look.rare),ids=outfitIds(look.outfit),cb=!!look.colorblind;
  const key=`${rk||''}|${ids.join(',')}|${cb?1:0}|${kind||''}|${guard?1:0}|${look.__bow?1:0}|${look.pip?1:0}`;
  let D=dressCache.get(key);if(D)return D;
  D={r:rk,cb,bow:rk==='twins'||!!look.__bow};
  for(const id of ids){const s=String(id).toLowerCase();for(const [k,v] of OUTFIT_KEYS)if(s.includes(k)){D[v]=true;break}}
  if(D.rainbow)D.cape=true;
  D.back=!!(D.cape||D.rope);
  if((rk&&HAT_RARES[rk])||kind==='bearer'||kind==='conductor'||kind==='postman'||look.pip||guard||look.__bow)D.party=D.crown=D.kcrown=D.sailor=D.sunhat=D.muffs=false;
  if(D.crown)D.party=D.kcrown=D.sailor=D.sunhat=D.muffs=false;
  if(rk==='dj')D.muffs=false;
  if(D.r==='monocle'||D.r==='doctor')D.bowtie=false;
  if(D.r&&D.r!=='twins')D.apples=D.lantern=false;   // sjeldne med egne ting i hånda                 // bursdagsbarnet: krone med lys i stedet for festhatten (skiller seg ut også når alle har festhatt)
  if(rk==='grandpa'||rk==='monocle'||rk==='baby')D.glasses=false;
  if(rk==='baby'||rk==='doctor')D.badge=false;
  if(rk==='doctor')D.scarf=false;
  if(rk==='skates')D.gold=false;
  D.hat=!!((rk&&HAT_RARES[rk]&&rk!=='dj')||D.party||D.crown||D.kcrown||D.sailor||D.sunhat||D.muffs);
  D.head=!!(rk||D.glasses||D.party||D.crown||D.bow||D.kcrown||D.sailor||D.sunhat||D.muffs);
  D.body=!!(rk||D.scarf||D.badge||D.bowtie||D.rope||D.apples||D.lantern);
  D.key=key;dressCache.set(key,D);if(dressCache.size>300)dressCache.delete(dressCache.keys().next().value);
  return D;
}
const dressPal=(p,D)=>D.r&&RHAIR[D.r]?{...p,hair:RHAIR[D.r]}:p;
const lookKey=l=>l?`${l.hood||''}|${l.rare||''}|${outfitIds(l.outfit).join(',')}|${l.colorblind?1:0}|${l.winter||0}${l.small?'S':''}|${l.pip?1:0}${l.pyj?'y':''}${l.bun?'b':''}`:'';
const SCARF=['#2d6cdf','#2d6cdf','#e94f4f','#e94f4f','#ffb703','#2d6cdf'];
const SHOE_GOLD={fill:'#f6c935',dk:'#b8860b'};

// magemerket: vanlig (lite symbol) eller fargeblind-modus (stort svart symbol på hvit plate). kx: sammentrykning (vending)
// big (pass 8): små ruter (look.small) – samme symbol, halvannen gang så stort
function bellyMark(ci,cx,cy,dk,kx,cb,big){
  // pass 9: et lite påsydd merke i tøyet (myk skygge under, lys kant over), samme mål og symbol som før
  if(!cb){const r=big?7:4.7;return `<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(kx*100)/100} 1)">${LOD?'':`<circle cx=".3" cy=".6" r="${f1(r+.35)}" fill="${dk}" opacity=".45"/>`}<circle r="${r}" fill="#fffaf2"/>${big?`<g transform="scale(1.62)">${glyph(ci,0,0,dk)}</g>`:glyph(ci,0,0,dk)}</g>`}
  return `<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(kx*115)/100} 1.15)"><circle r="9" fill="#fff" stroke="${INK}" stroke-width="1.5"/><g transform="scale(2.3)">${glyph(ci===GUARD_CI?4:ci,0,0,INK)}</g></g>`;
}

// et punkt på hodets overflate: psi = grader rundt fra ansiktets midte, R = radius; a2 = figurens vinkel
function headAt(v,psi,R){let az=psi+v.a2;az=((az+180)%360+360)%360-180;const r=az*Math.PI/180;return {x:v.hc+R*Math.sin(r),c:Math.cos(r)}}
const kc=c=>.55+.45*Math.max(0,c);
function bowSvg(x,y,s,rot){
  return `<g transform="translate(${f1(x)},${f1(y)}) rotate(${f1(rot)}) scale(${f1(s*100)/100})"><path d="M0,0L-8,-5Q-9.6,0 -8,5Z" fill="#ff4f8b" stroke="#b8235a" stroke-width="1" stroke-linejoin="round"/><path d="M0,0L8,-5Q9.6,0 8,5Z" fill="#ff4f8b" stroke="#b8235a" stroke-width="1" stroke-linejoin="round"/><circle cx="-5.4" cy="-1.2" r="1.1" fill="#fff"/><circle cx="5.6" cy="1.4" r="1.1" fill="#fff"/><circle cx="-5" cy="2.4" r=".8" fill="#fff"/><circle cx="5.2" cy="-2" r=".8" fill="#fff"/><circle r="2.6" fill="#e0306f" stroke="#b8235a" stroke-width=".8"/></g>`}
function flowerSvg(x,y,r,col,mid){let s='';for(let i=0;i<5;i++){const a=i/5*TAU-Math.PI/2;s+=`<circle cx="${f1(x+Math.cos(a)*r)}" cy="${f1(y+Math.sin(a)*r)}" r="${f1(r*.78)}" fill="${col}"/>`}
  return s+`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r*.62)}" fill="${mid}"/>`}

// Hodepynt for sjeldne figurer + antrekk (briller, festhatt, sløyfe). v = {hc, hy, fy, a2}. -> {back, front}
function rareHead(D,v,p,o){
  let back='',front='';
  const {hc,hy,fy,a2}=v,ar=a2*Math.PI/180,ca=Math.cos(ar),sa=Math.sin(ar),aca=Math.abs(ca);
  const lenses=(rx,ry,fill,stroke,sw,dark)=>{
    const Q=[-17,17].map(ps=>({ps,q:headAt(v,ps,14.5)}));let s='';const vis=Q.filter(e=>e.q.c>-.12);
    for(const {ps,q} of vis){const k=kc(q.c);
      // stang bak til øret (synlig fra siden)
      const t=headAt(v,ps<0?-82:82,16.6);if(t.c>.05&&Math.abs(sa)>.25)s+=`<path d="M${f1(q.x+(t.x>q.x?rx*k:-rx*k))},${f1(fy-1.6)}L${f1(t.x)},${f1(fy-2.6)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`;
      s+=`<ellipse cx="${f1(q.x)}" cy="${f1(fy-1)}" rx="${f1(rx*k)}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      if(dark)s+=`<path d="M${f1(q.x-rx*k*.5)},${f1(fy-2.4)}l${f1(rx*k*.5)},-.9" stroke="#fff" stroke-opacity=".7" stroke-width="1" stroke-linecap="round"/>`}
    if(vis.length===2){const a=vis[0],b=vis[1],x1=a.q.x+rx*kc(a.q.c),x2=b.q.x-rx*kc(b.q.c);if(x2>x1-.5)s+=`<path d="M${f1(x1)},${f1(fy-1.6)}Q${f1((x1+x2)/2)},${f1(fy-3)} ${f1(x2)},${f1(fy-1.6)}" stroke="${stroke}" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`}
    return s};
  const atFront=(R,y,fn,minC=.1)=>{const q=headAt(v,0,R);return q.c>minC?`<g transform="translate(${f1(q.x)},${f1(y)}) scale(${f1(kc(q.c)*100)/100},1)">${fn}</g>`:''};
  // pass 9: rendret hodepynt – det som finnes som sprite, tas ut av D og tegnes ikke flatt
  {const G={...D};let got=0;
    const put=(k,n)=>{let s=W3(n,a2,hc-50,hy-29);if(/monocle|chef|party|\.crown/.test(n)&&!/monocle/.test(n))s=hatS(s,hc,hy);if(s){front+=s;got=1;if(k==='r')G.r=null;else G[k]=false}};
    if(D.r&&D.r!=='twins'&&D.r!=='baby'&&D.r!=='skates')put('r',`rare.${D.r}.h`);
    if(D.glasses)put('glasses','outfit.sung.h');
    for(const k of ['party','crown','kcrown','sailor','sunhat','muffs'])if(D[k])put(k,`outfit.${k}.h`);
    if(D.bow)put('bow','rare.twins.h');
    if(got)D=G}
  switch(D.r){
    case 'grandpa':{
      for(const ps of [-17,17]){const q=headAt(v,ps,14.4);if(q.c<-.1)continue;const k=kc(q.c),w=2.9*k;
        front+=`<path d="M${f1(q.x-w)},${f1(fy-5)}q${f1(w)},-2.2 ${f1(2*w)},-.2" stroke="#f6f3ec" stroke-width="2.4" fill="none" stroke-linecap="round"/>`}
      front+=atFront(14.6,fy+2.6,`<path d="M0,0q-2.8,-1.8 -6,.2q-.6,2.4 2.4,2.2q2.4,-.2 3.6,-1.4q1.2,1.2 3.6,1.4q3,.2 2.4,-2.2q-3.2,-2 -6,-.2Z" fill="#f6f3ec" stroke="#bdb5a8" stroke-width=".7"/>`,-.05);
      front+=lenses(3.9,3.7,'#ffffff40','#4a3426',1.5);
      break}
    case 'monocle':{
      const q=headAt(v,-17,14.5);
      if(q.c>-.1){const k=kc(q.c);front+=`<path d="M${f1(q.x-2.6*k)},${f1(fy+2.2)}Q${f1(q.x-6)},${f1(fy+10)} ${f1(q.x-3)},${f1(hy+20)}" stroke="${GOLD}" stroke-width=".9" fill="none"/><ellipse cx="${f1(q.x)}" cy="${f1(fy-1)}" rx="${f1(4.4*k)}" ry="4.4" fill="#ffffff55" stroke="#9a6d0c" stroke-width="2.6"/><ellipse cx="${f1(q.x)}" cy="${f1(fy-1)}" rx="${f1(4.4*k)}" ry="4.4" fill="none" stroke="${GOLD}" stroke-width="1.5"/><path d="M${f1(q.x-2*k)},${f1(fy-3)}l${f1(1.6*k)},-1" stroke="#fff" stroke-width="1" stroke-linecap="round"/>`}
      // grå flosshatt
      const cx=hc+1.2*ca,cy=hy-13.6,t=-7*ca;
      front+=`<g transform="rotate(${f1(t)} ${f1(cx)} ${f1(cy)})"><ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="13.4" ry="3.5" fill="#4b4e5c"/><path d="M${f1(cx-8.6)},${f1(cy)}L${f1(cx-9.4)},${f1(cy-15)}Q${f1(cx)},${f1(cy-17.2)} ${f1(cx+9.4)},${f1(cy-15)}L${f1(cx+8.6)},${f1(cy)}Q${f1(cx)},${f1(cy+1.8)} ${f1(cx-8.6)},${f1(cy)}Z" fill="#8b90a3"/><path d="M${f1(cx-8.8)},${f1(cy-5.4)}Q${f1(cx)},${f1(cy-3.6)} ${f1(cx+8.8)},${f1(cy-5.4)}L${f1(cx+8.6)},${f1(cy-1.4)}Q${f1(cx)},${f1(cy+.4)} ${f1(cx-8.6)},${f1(cy-1.4)}Z" fill="#26222e"/><path d="M${f1(cx-5.8)},${f1(cy-13.6)}L${f1(cx-5.5)},${f1(cy-7.2)}" stroke="#fff" stroke-opacity=".35" stroke-width="2.2" stroke-linecap="round"/></g>`;
      break}
    case 'chef':{
      const cx=hc,y=hy-11;
      const puffs=[[-8.6,-11,7.4],[0,-15.4,8.8],[8.6,-11,7.4],[-4.4,-7,6],[4.4,-7,6]];
      front+=`<g transform="rotate(${f1(-4*ca)} ${f1(cx)} ${f1(y)})">`+puffs.map(([dx,dy,r])=>`<circle cx="${f1(cx+dx)}" cy="${f1(y+dy)}" r="${f1(r+1.1)}" fill="#cfc6b6"/>`).join('')+
        puffs.map(([dx,dy,r])=>`<circle cx="${f1(cx+dx)}" cy="${f1(y+dy)}" r="${f1(r)}" fill="#fffdf8"/>`).join('')+
        `<path d="M${f1(cx-6)},${f1(y-18)}q2,-2.4 5,-2.6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M${f1(cx-13)},${f1(y-6)}h26v6.4q-13,2.4 -26,0Z" fill="#f4efe6" stroke="#cfc6b6" stroke-width="1"/><path d="M${f1(cx-7)},${f1(y-5)}v5.6M${f1(cx)},${f1(y-5)}v6M${f1(cx+7)},${f1(y-5)}v5.6" stroke="#ddd5c6" stroke-width="1"/></g>`;
      break}
    case 'captain':{
      front+=atFront(14.6,fy+1,`<path d="M-10.4,1.6Q-10,11.6 0,12.2Q10,11.6 10.4,1.6Q7.8,8.8 0,8.9Q-7.8,8.8 -10.4,1.6Z" fill="#f4f1ea" stroke="#c8c1b5" stroke-width=".7"/>`,-.05);
      const cx=hc,y=hy-11;
      front+=`<ellipse cx="${f1(cx)}" cy="${f1(y-6.6)}" rx="19" ry="6.4" fill="#c9cdd6"/><ellipse cx="${f1(cx)}" cy="${f1(y-7.4)}" rx="18.2" ry="5.8" fill="#fdfdfb"/><path d="M${f1(cx-15.6)},${f1(y-6)}L${f1(cx-15)},${f1(y+.6)}Q${f1(cx)},${f1(y+3)} ${f1(cx+15)},${f1(y+.6)}L${f1(cx+15.6)},${f1(y-6)}Q${f1(cx)},${f1(y-3.4)} ${f1(cx-15.6)},${f1(y-6)}Z" fill="#1f2a44"/>`;
      const q=headAt(v,0,11);
      if(q.c>-.25){const w=14*(.35+.65*aca);front+=`<path d="M${f1(q.x-w)},${f1(y+.4)}Q${f1(q.x)},${f1(y+6.4)} ${f1(q.x+w)},${f1(y+.4)}Q${f1(q.x)},${f1(y+3.2)} ${f1(q.x-w)},${f1(y+.4)}Z" fill="#111827"/>`}
      front+=atFront(15.4,y-3.6,`<path d="M-4.6,1.2Q0,-1.6 4.6,1.2" stroke="${GOLD}" stroke-width="1.2" fill="none"/><path d="M0,-3.2v5.6M-2.4,.6q2.4,3 4.8,0M-1.6,-1.6h3.2" stroke="${GOLD}" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cy="-3.6" r="1.1" fill="none" stroke="${GOLD}" stroke-width="1"/>`,.15);
      break}
    case 'flowerhat':{
      const cx=hc,y=hy-9;
      const fl=[[-38,'#e8456b','#ffd23f',3.4],[-62,'#ffffff','#ffb703',2.8],[-14,'#ff8fc8','#fff3b0',2.6]];
      let flB='',flF='';
      for(const [ps,c1,c2,r] of fl){const q=headAt(v,ps,14.6);const s=flowerSvg(q.x,y-5.6,r*kc(q.c)*.95+r*.1,c1,c2);if(q.c>-.15)flF+=s;else flB+=s}
      front+=`<ellipse cx="${f1(cx)}" cy="${f1(y)}" rx="24.4" ry="5.6" fill="#c99a3a"/><ellipse cx="${f1(cx)}" cy="${f1(y-.6)}" rx="23.6" ry="5" fill="#f0cf78"/>${flB}<path d="M${f1(cx-13)},${f1(y-1)}Q${f1(cx-13.4)},${f1(y-16)} ${f1(cx)},${f1(y-16.4)}Q${f1(cx+13.4)},${f1(y-16)} ${f1(cx+13)},${f1(y-1)}Q${f1(cx)},${f1(y+1.6)} ${f1(cx-13)},${f1(y-1)}Z" fill="#ecc463" stroke="#c99a3a" stroke-width="1"/><path d="M${f1(cx-13.2)},${f1(y-5.4)}Q${f1(cx)},${f1(y-2.6)} ${f1(cx+13.2)},${f1(y-5.4)}L${f1(cx+13)},${f1(y-1.6)}Q${f1(cx)},${f1(y+1)} ${f1(cx-13)},${f1(y-1.6)}Z" fill="#ff7aa8"/><path d="M${f1(cx-8)},${f1(y-12.4)}q4,-2.6 8,-2.6" stroke="#fff6d8" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>${flF}`;
      break}
    case 'professor':{
      const y0=hy-19.5,cor=[[0,17],[17,0],[0,-17],[-17,0]].map(([X,Z])=>[hc+X*ca+Z*sa,y0+(Z*ca-X*sa)*.24]);
      front+=`<path d="M${f1(hc-14)},${f1(hy-9.6)}Q${f1(hc-14.6)},${f1(hy-20)} ${f1(hc)},${f1(hy-20.4)}Q${f1(hc+14.6)},${f1(hy-20)} ${f1(hc+14)},${f1(hy-9.6)}Q${f1(hc)},${f1(hy-6.6)} ${f1(hc-14)},${f1(hy-9.6)}Z" fill="#262838"/>`;
      front+=`<path d="M${cor.map(q=>P([q[0],q[1]+1.6])).join('L')}Z" fill="#14151f"/><path d="M${cor.map(P).join('L')}Z" fill="#30344c" stroke="#4d5375" stroke-width=".9" stroke-linejoin="round"/>`;
      const T=[hc+17*ca,y0-17*sa*.24];
      front+=`<path d="M${f1(hc)},${f1(y0)}L${P(T)}l.2,9" stroke="${GOLD}" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M${f1(T[0]-1.5)},${f1(T[1]+8)}h3l.6,5h-4.2Z" fill="${GOLD}"/><circle cx="${f1(hc)}" cy="${f1(y0)}" r="1.6" fill="${GOLD}"/>`;
      break}
    case 'helmet':{
      const y=hy-8.6;
      front+=`<ellipse cx="${f1(hc)}" cy="${f1(y)}" rx="21" ry="3.6" fill="#d99b00"/><path d="M${f1(hc-17.2)},${f1(y)}Q${f1(hc-17.6)},${f1(y-19.6)} ${f1(hc)},${f1(y-20)}Q${f1(hc+17.6)},${f1(y-19.6)} ${f1(hc+17.2)},${f1(y)}Q${f1(hc)},${f1(y+2.2)} ${f1(hc-17.2)},${f1(y)}Z" fill="#ffcf1f"/>`;
      // kammen over issen (bue i Y–Z-planet)
      const pts=[];for(let i=0;i<=12;i++){const Z=-16+i*32/12;if(Z*ca<-1)continue;pts.push([hc+Z*sa,y-Math.sqrt(Math.max(0,17.6*17.6-Z*Z))*1.1])}
      if(pts.length>1)front+=`<path d="M${pts.map(P).join('L')}" stroke="#f2b400" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M${pts.map(P).join('L')}" stroke="#ffe36b" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
      front+=`<path d="M${f1(hc-13)},${f1(y-11)}q3,-5 8,-6.4" stroke="#fff6c2" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/><path d="M${f1(hc-20.4)},${f1(y+.4)}Q${f1(hc)},${f1(y+4.6)} ${f1(hc+20.4)},${f1(y+.4)}" stroke="#b37e00" stroke-width="1.4" fill="none"/>`;
      front+=atFront(16.4,y-8.4,`<path d="M1.2,-5.2L-3,.8H.2L-1.2,5.2L3.2,-.8H0Z" fill="#2a1d2e"/>`,.15);
      break}
    case 'doctor':{
      front+=`<path d="M${f1(hc-16.4)},${f1(hy-9.4)}Q${f1(hc)},${f1(hy-6)} ${f1(hc+16.4)},${f1(hy-9.4)}" stroke="#4b5866" stroke-width="2.2" fill="none"/>`;
      const q=headAt(v,-10,15.6);
      if(q.c>0){const k=kc(q.c);front+=`<g transform="translate(${f1(q.x)},${f1(hy-11.6)}) scale(${f1(k*100)/100},1)"><circle r="5.6" fill="#7d8b99"/><circle r="4.6" fill="#e9eef4"/><circle r="1.6" fill="#4b5866"/><path d="M-3,-1.6a3.4,3.4 0 0 1 2.4,-2.2" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>`}
      break}
    case 'dj':{
      const rx=Math.max(.6,18.4*aca);
      const cups=[-1,1].map(s=>({s,x:hc+s*18.2*ca,d:-s*18.2*sa})).sort((a,b)=>a.d-b.d);
      const cup=c=>{const side=Math.abs(sa),w=6.4*aca+9*side,x=c.x+(c.x>hc?1:-1)*1.4*aca;
        return `<rect x="${f1(x-w/2)}" y="${f1(hy-8.4)}" width="${f1(w)}" height="16.8" rx="${f1(Math.min(4.6,w/2))}" fill="#22202c" stroke="#0c0b12" stroke-width=".8"/><ellipse cx="${f1(x)}" cy="${f1(hy)}" rx="${f1(Math.max(1,w*.3))}" ry="5" fill="#3ef0d0"/><ellipse cx="${f1(x)}" cy="${f1(hy)}" rx="${f1(Math.max(.5,w*.15))}" ry="2.6" fill="#1a7f74"/>`};
      const band=`<path d="M${f1(hc-rx)},${f1(hy-4)}A${f1(rx)},21.4 0 0 1 ${f1(hc+rx)},${f1(hy-4)}" stroke="#0c0b12" stroke-width="6.2" fill="none" stroke-linecap="round"/><path d="M${f1(hc-rx)},${f1(hy-4)}A${f1(rx)},21.4 0 0 1 ${f1(hc+rx)},${f1(hy-4)}" stroke="#3a3650" stroke-width="4.2" fill="none" stroke-linecap="round"/><path d="M${f1(hc-rx*.7)},${f1(hy-17)}A${f1(rx*.95)},20 0 0 1 ${f1(hc+rx*.3)},${f1(hy-24)}" stroke="#3ef0d0" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
      for(const c of cups){if(c.d<-3)back+=cup(c);}
      front+=band;for(const c of cups)if(c.d>=-3)front+=cup(c);
      break}
  }
  if(D.glasses)front+=lenses(4.3,3.4,'#1d1a24','#1d1a24',1.4,true);
  if(D.party){const cx=hc-1.5*sa,y=hy-14;
    front+=`<g transform="rotate(${f1(12*ca)} ${f1(cx)} ${f1(y)})"><path d="M${f1(cx-8.4)},${f1(y)}L${f1(cx+.6)},${f1(y-20)}L${f1(cx+8.4)},${f1(y)}Q${f1(cx)},${f1(y+2.4)} ${f1(cx-8.4)},${f1(y)}Z" fill="#a46cf0" stroke="#5b2fa0" stroke-width="1" stroke-linejoin="round"/><path d="M${f1(cx-6.4)},${f1(y-4.6)}L${f1(cx+7)},${f1(y-1.4)}M${f1(cx-3.6)},${f1(y-11)}L${f1(cx+4.2)},${f1(y-8.4)}" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round"/><circle cx="${f1(cx+.6)}" cy="${f1(y-21)}" r="3" fill="#ff5d8f" stroke="#b8235a" stroke-width=".8"/></g>`}
  if(D.crown){const cx=hc-1*sa,y=hy-13.4,X=d=>f1(cx+d);
    // gullkrone med tre takker, edelsteiner og et lite bursdagslys med flamme på midttakken
    front+=`<g transform="rotate(${f1(-5*ca)} ${f1(cx)} ${f1(y)})"><path d="M${X(-9.6)},${f1(y)}L${X(-10.8)},${f1(y-9.6)}L${X(-5.2)},${f1(y-4.6)}L${X(0)},${f1(y-11.4)}L${X(5.2)},${f1(y-4.6)}L${X(10.8)},${f1(y-9.6)}L${X(9.6)},${f1(y)}Q${X(0)},${f1(y+2.6)} ${X(-9.6)},${f1(y)}Z" fill="#ffd23f" stroke="#a8730a" stroke-width="1.2" stroke-linejoin="round"/><path d="M${X(-9.4)},${f1(y-2.6)}Q${X(0)},${f1(y-.4)} ${X(9.4)},${f1(y-2.6)}" stroke="#fff3b0" stroke-width="1.3" fill="none"/><circle cx="${X(0)}" cy="${f1(y-3.2)}" r="1.9" fill="#ff5d8f" stroke="#b8235a" stroke-width=".6"/><circle cx="${X(-6.2)}" cy="${f1(y-2.4)}" r="1.3" fill="#3fc4e8"/><circle cx="${X(6.2)}" cy="${f1(y-2.4)}" r="1.3" fill="#3fc4e8"/><circle cx="${X(-10.8)}" cy="${f1(y-10)}" r="1.2" fill="#fff3b0"/><circle cx="${X(10.8)}" cy="${f1(y-10)}" r="1.2" fill="#fff3b0"/><rect x="${X(-1.4)}" y="${f1(y-18.4)}" width="2.8" height="7.6" rx=".8" fill="#fffaf3" stroke="#ff5d8f" stroke-width=".9"/><path d="M${X(-1.3)},${f1(y-16)}l2.6,-1.4M${X(-1.3)},${f1(y-13.4)}l2.6,-1.4" stroke="#ff5d8f" stroke-width=".9"/><path d="M${X(0)},${f1(y-25)}q2.6,3.2 1.6,5.2q-1.6,1.8 -3.2,0q-1,-2 1.6,-5.2Z" fill="#ffb703" stroke="#d9480f" stroke-width=".6"/><ellipse cx="${X(0)}" cy="${f1(y-20.6)}" rx=".8" ry="1.3" fill="#fff6c2"/></g>`}
  if(D.kcrown){const cx=hc-1*sa,y=hy-14.4,X=d=>f1(cx+d);
    // liten krone: lavere, på snei, lilla steiner – uten bursdagslyset
    front+=`<g transform="rotate(${f1(10*ca)} ${f1(cx)} ${f1(y)})"><path d="M${X(-7.4)},${f1(y)}L${X(-8.2)},${f1(y-7.4)}L${X(-3.8)},${f1(y-3.6)}L${X(0)},${f1(y-8.6)}L${X(3.8)},${f1(y-3.6)}L${X(8.2)},${f1(y-7.4)}L${X(7.4)},${f1(y)}Q${X(0)},${f1(y+2)} ${X(-7.4)},${f1(y)}Z" fill="#ffd23f" stroke="#a8730a" stroke-width="1.1" stroke-linejoin="round"/><circle cx="${X(0)}" cy="${f1(y-2.6)}" r="1.6" fill="#8e5cf0" stroke="#4b2a8f" stroke-width=".5"/><circle cx="${X(-8.2)}" cy="${f1(y-7.8)}" r="1.1" fill="#fff3b0"/><circle cx="${X(0)}" cy="${f1(y-9)}" r="1.1" fill="#fff3b0"/><circle cx="${X(8.2)}" cy="${f1(y-7.8)}" r="1.1" fill="#fff3b0"/></g>`}
  if(D.sailor){const cx=hc-1*sa,y=hy-13.6,X=d=>f1(cx+d);
    front+=`<g transform="rotate(${f1(-8*ca)} ${f1(cx)} ${f1(y)})"><path d="M${X(-12.4)},${f1(y)}Q${X(-12)},${f1(y-9.6)} ${X(0)},${f1(y-10)}Q${X(12)},${f1(y-9.6)} ${X(12.4)},${f1(y)}Z" fill="#fffaf3" stroke="#9aa6b8" stroke-width="1"/><path d="M${X(-12.8)},${f1(y-.6)}Q${X(0)},${f1(y+3)} ${X(12.8)},${f1(y-.6)}" stroke="#1d3c78" stroke-width="3.6" fill="none" stroke-linecap="round"/><circle cx="${X(0)}" cy="${f1(y-10.8)}" r="2.6" fill="#e63946"/>${ca>.2?`<path d="M${X(-1.6)},${f1(y-6.6)}v3.6m-1.8,-1.4q1.8,2.2 3.6,0" stroke="#1d3c78" stroke-width=".9" fill="none" stroke-linecap="round"/>`:''}</g>`}
  if(D.sunhat){const cx=hc-1*sa,y=hy-12.4,X=d=>f1(cx+d);
    front+=`<ellipse cx="${X(0)}" cy="${f1(y)}" rx="24" ry="5.2" fill="#f3d58a" stroke="#b88a2e" stroke-width="1"/><path d="M${X(-11.6)},${f1(y)}Q${X(-11)},${f1(y-11)} ${X(0)},${f1(y-11.4)}Q${X(11)},${f1(y-11)} ${X(11.6)},${f1(y)}Z" fill="#f7dd9a" stroke="#b88a2e" stroke-width="1"/><path d="M${X(-11.6)},${f1(y-2.4)}Q${X(0)},${f1(y)} ${X(11.6)},${f1(y-2.4)}" stroke="#ff7aa8" stroke-width="2.8" fill="none"/><circle cx="${f1(cx+8*ca)}" cy="${f1(y-3)}" r="2.4" fill="#fff" stroke="#ffb703" stroke-width="1.2"/>`}
  if(D.muffs){
    const cups=[-1,1].map(s=>({s,x:hc+s*18.4*ca,d:-s*18.4*sa})),rx=Math.max(.6,18.6*aca);
    const cup=c=>`<circle cx="${f1(c.x)}" cy="${f1(hy)}" r="6.4" fill="#ff8fb8" stroke="#c94f7c" stroke-width=".9"/><circle cx="${f1(c.x-1.6)}" cy="${f1(hy-1.8)}" r="2" fill="#ffd0e2"/>`;
    for(const c of cups)if(c.d<-3)back+=cup(c);
    front+=`<path d="M${f1(hc-rx)},${f1(hy-3)}A${f1(rx)},20.6 0 0 1 ${f1(hc+rx)},${f1(hy-3)}" stroke="#c94f7c" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    for(const c of cups)if(c.d>=-3)front+=cup(c)}
  if(D.bow){const q=headAt(v,38,13.6),s=`${bowSvg(q.x,hy-15.4,.82,18*ca)}`;if(q.c>-.35)front+=s;else back+=s}
  return {back,front};
}

// ting i hånda: stokk, sleiv, vitnemål. H = hånda, free = hånda er ledig nede ved siden
function heldItem(r,H,skin,free,D){
  if(r==='grandpa'){
    if(!free&&wHas('rare.cane'))return {pre:w0('rare.cane',72,62,0,1,34.4/24.6),post:''};
    if(free&&wHas('rare.cane'))return {pre:'',post:w0('rare.cane',H[0],H[1],0,WH(),(96.4-H[1])/24.6)+handDot(H,skin)};
    if(!free)return {pre:`<path d="M66,62Q70.6,57 74,61.4L71.4,96.4" stroke="#5a3418" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M66,62Q70.6,57 74,61.4L71.4,96.4" stroke="#a5703c" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,post:''};
    const x=H[0]+.8,y=H[1]-1.4;
    const d=`M${f1(x-4.6)},${f1(y+3)}Q${f1(x-4.4)},${f1(y-4.4)} ${f1(x)},${f1(y-4)}Q${f1(x+1.6)},${f1(y-3.6)} ${f1(x+1.6)},${f1(y+1)}L${f1(x+2.8)},96.4`;
    return {pre:'',post:`<path d="${d}" stroke="#5a3418" stroke-width="4.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#a5703c" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="4.8" fill="${skin}"/>`};
  }
  if(r==='chef'&&H&&H[0]>=24&&H[0]<=80&&H[1]>=34){
    // sleiva: rett opp fra hånda – eller (hånda ved munnen) inn mot munnen
    const m=H[1]<56,dx=m?-11:4.4,dy=m?-3:-14,ex=H[0]+dx,ey=H[1]+dy,rot=m?-70:16;
    const w=w0('rare.spoon',H[0],H[1],m?-75:16,WH(),WH());if(w)return {pre:'',post:w+handDot(H,skin)};
    return {pre:'',post:`<path d="M${f1(H[0]-dx*.1)},${f1(H[1]-dy*.1)}L${f1(H[0]+dx*.75)},${f1(H[1]+dy*.75)}" stroke="#7a4a22" stroke-width="3.2" stroke-linecap="round"/><path d="M${f1(H[0]-dx*.1)},${f1(H[1]-dy*.1)}L${f1(H[0]+dx*.75)},${f1(H[1]+dy*.75)}" stroke="#c98b4b" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="${f1(ex)}" cy="${f1(ey)}" rx="3" ry="4.2" fill="#c98b4b" stroke="#7a4a22" stroke-width="1.1" transform="rotate(${rot} ${f1(ex)} ${f1(ey)})"/><circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="4.8" fill="${skin}"/>`}}
  if(!free)return null;
  if(D&&(D.apples||D.lantern)&&(!r||r==='twins'))return outfitHeld(D,H,skin);
  if(r==='professor'&&wHas('rare.diploma'))return {pre:'',post:w0('rare.diploma',H[0],H[1],-28,WH(),WH())+handDot(H,skin)};
  if(r==='professor')return {pre:'',post:`<g transform="translate(${f1(H[0])},${f1(H[1])}) rotate(-28)"><rect x="-2.8" y="-12" width="5.6" height="17" rx="2.4" fill="#fffaf0" stroke="#c2b59b" stroke-width="1"/><rect x="-3.1" y="-5" width="6.2" height="2.6" fill="#d7263d"/></g><circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="4.8" fill="${skin}"/>`};
  return null;
}
// hånda over det den holder (RIGs håndsprite når den finnes)
function handDot(H,skin){const i=SKIN.indexOf(skin);return i>=0&&hasSpr('rig.hand.'+i)?at3('rig.hand.'+i,H[0]-50,H[1]-50,CH.hd,CH.hd):`<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="4.8" fill="${skin}"/>`}
const handFree=H=>H&&H[1]>=60&&H[0]>=24&&H[0]<=80;

// Kroppen: pynt som sitter på brystet / rundt halsen i alle vinkler. S(u, y) -> {x, v} punkt på brystet (som i vendingen),
// edge(y) -> [venstre, høyre] kant. Returnerer {pre: bak armene foran, neck: over halsen, post}.
function dressBody(D,ci,p,by,a2,S,edge,hc,hy){
  const ar=a2*Math.PI/180,ca=Math.cos(ar),sa=Math.sin(ar);
  let pre='',neck='';
  const vis=(u,y)=>{const q=S(u,y);if(q.v>0)return q.x;const [l,r]=edge(y);return Math.abs(q.x-l)<Math.abs(q.x-r)?l:r};
  {const G={...D};let got=0;const put=(k,n,nk)=>{const s=WB(n,a2,by);if(!s)return;if(nk)neck+=s;else pre+=s;got=1;if(k==='r')G.r=null;else G[k]=false};
    if(D.r==='baby'||D.r==='doctor'||D.r==='helmet'||D.r==='monocle'){put('r',`rare.${D.r}.b`,D.r==='monocle');
      if(D.r==='baby'&&!G.r&&D.cb){const c=S(0,58+by);if(c.v>.1)pre+=bellyMark(ci,c.x+5*sa,64+by,p.dk,Math.max(.35,c.v),true)}}
    if(D.rope&&!D.cape)put('rope','outfit.rope.b');if(D.badge)put('badge','outfit.badge.b',CH!==CH0);
    if(D.scarf)put('scarf',`outfit.scarf.${[0,0,1,1,2,0][ci]||0}`,1);if(D.bowtie)put('bowtie',`outfit.tie.${ci===0||ci===5?1:0}`,1);
    if(got)D=G}
  if(D.r==='baby'&&ca>-.25){
    const L=vis(-10,56+by),R=vis(10,56+by),Lb=vis(-9,69+by),Rb=vis(9,69+by),c=S(0,58+by),k=Math.max(.35,c.v),fwd=3.6*sa;
    pre+=`<path d="M${f1(vis(-8,43.5+by))},${f1(43.5+by)}L${f1(L+1)},${f1(54+by)}M${f1(vis(8,43.5+by))},${f1(43.5+by)}L${f1(R-1)},${f1(54+by)}" stroke="#8a6a4a" stroke-width="3" stroke-linecap="round"/>`;
    pre+=`<path d="M${f1(L+fwd*.4)},${f1(53+by)}Q${f1(c.x+fwd)},${f1(50.6+by)} ${f1(R+fwd*.4)},${f1(53+by)}L${f1(Rb+fwd*.3)},${f1(66+by)}Q${f1(c.x+fwd)},${f1(73+by)} ${f1(Lb+fwd*.3)},${f1(66+by)}Z" fill="#f3e2bf" stroke="#b08a5a" stroke-width="1.2" stroke-linejoin="round"/>`;
    const bx=c.x+fwd*1.4,byy=50.4+by;
    pre+=`<g transform="translate(${f1(bx)},${f1(byy)}) scale(${f1(k*100)/100},1)"><circle r="8" fill="#9fd8ff" stroke="#4f93c9" stroke-width=".9"/><circle cx="-5.6" cy="-6.2" r="2.8" fill="#9fd8ff" stroke="#4f93c9" stroke-width=".9"/><circle cx="5.6" cy="-6.2" r="2.8" fill="#9fd8ff" stroke="#4f93c9" stroke-width=".9"/><circle r="7.1" fill="#9fd8ff"/><ellipse cy="1.4" rx="5.8" ry="5.6" fill="${p.skin}"/><path d="M-4.2,-2.6q4.2,-3 8.4,0q-4.2,-1.4 -8.4,0z" fill="${p.hair}"/><path d="M-3.4,.6q1.2,1 2.4,0M1,.6q1.2,1 2.4,0" stroke="${INK}" stroke-width="1.1" fill="none" stroke-linecap="round"/><circle cx="0" cy="3.8" r=".9" fill="${MOUTH}"/><circle cx="-3.6" cy="2.8" r="1.2" fill="#ff7a8a" opacity=".5"/><circle cx="3.6" cy="2.8" r="1.2" fill="#ff7a8a" opacity=".5"/></g>`;
    pre+=`<path d="M${f1(L+fwd*.4+1)},${f1(55+by)}Q${f1(c.x+fwd)},${f1(57.4+by)} ${f1(R+fwd*.4-1)},${f1(55+by)}" stroke="#b08a5a" stroke-width="1.4" fill="none"/><circle cx="${f1(bx-4.4*k)}" cy="${f1(55.4+by)}" r="2" fill="${p.skin}"/><circle cx="${f1(bx+4.4*k)}" cy="${f1(55.4+by)}" r="2" fill="${p.skin}"/>`;
    if(D.cb)pre+=bellyMark(ci,c.x+fwd*.8,63.4+by,p.dk,k,true);
  }
  if(D.r==='doctor'&&ca>-.3){
    const pts=[[-7,44.5],[-8.4,52],[-4,59.6],[2,60.4]].map(([u,y])=>[vis(u,y+by),y+by]),pts2=[[7,44.5],[8.2,51],[5.6,56]].map(([u,y])=>[vis(u,y+by),y+by]);
    const d=`M${P(pts[0])}C${P(pts[1])} ${P(pts[2])} ${P(pts[3])}`,d2=`M${P(pts2[0])}Q${P(pts2[1])} ${P(pts2[2])}`;
    pre+=`<path d="${d}" stroke="#3a4250" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="${d2}" stroke="#3a4250" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#8d99a8" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
    const q=S(4,61+by);if(q.v>0)pre+=`<g transform="translate(${f1(q.x)},${f1(61.4+by)}) scale(${f1(Math.max(.35,q.v)*100)/100},1)"><circle r="3.8" fill="#4b5866"/><circle r="2.6" fill="#dfe6ee"/><circle cx="-.8" cy="-.8" r=".8" fill="#fff"/></g>`;
  }
  if(D.r==='helmet'){
    const [l,r]=edge(68+by);pre+=`<path d="M${f1(l+.4)},${f1(66.4+by)}Q${f1((l+r)/2)},${f1(68.6+by)} ${f1(r-.4)},${f1(66.4+by)}L${f1(r-.6)},${f1(70.4+by)}Q${f1((l+r)/2)},${f1(72.8+by)} ${f1(l+.6)},${f1(70.4+by)}Z" fill="#6b4423"/>`;
    const q=S(7,70+by);if(q.v>.05)pre+=`<g transform="translate(${f1(q.x)},${f1(70+by)}) scale(${f1(Math.max(.4,q.v)*100)/100},1)"><rect x="-2" y="-.6" width="4" height="7.4" rx="1" fill="#ffcf1f" stroke="#2a1d2e" stroke-width=".8"/><rect x="-.6" y="6.2" width="1.2" height="4" fill="#9aa4b1"/></g>`;
    const b=S(0,68.8+by);if(b.v>.1)pre+=`<rect x="${f1(b.x-2.2*b.v)}" y="${f1(67+by)}" width="${f1(4.4*b.v)}" height="3.8" rx=".8" fill="#e9d2a6" stroke="#6b4423" stroke-width=".6"/>`;
  }
  if(D.r==='monocle'&&ca>-.2){const q=S(0,45.4+by);if(q.v>0){const k=Math.max(.35,q.v);neck+=`<g transform="translate(${f1(q.x)},${f1(hy+15.6)}) scale(${f1(k*100)/100},1)"><path d="M0,0L-5.6,-3.2V3.2ZM0,0L5.6,-3.2V3.2Z" fill="#b3263d" stroke="#6e1424" stroke-width=".8" stroke-linejoin="round"/><circle r="1.7" fill="#8e1b30"/></g>`}}
  if(D.badge){const q=S(-7,50.4+by);if(q.v>.08){const k=Math.max(.35,q.v);pre+=`<g transform="translate(${f1(q.x)},${f1(50.4+by)}) scale(${f1(k*100)/100},1)">${star(0,0,6.8,'#7a4a00')}${star(0,-.1,5.5,'#ffd23f')}<circle cx="-1.2" cy="-1.5" r="1" fill="#fff"/></g>`}}
  if(D.scarf){
    const c1=SCARF[ci]||SCARF[0],c2='#fffaf0',y=hy+15.4,w=12.6;
    neck+=`<path d="M${f1(hc-w)},${f1(y-1.6)}Q${f1(hc)},${f1(y+4.4)} ${f1(hc+w)},${f1(y-1.6)}L${f1(hc+w+.4)},${f1(y+3)}Q${f1(hc)},${f1(y+9.4)} ${f1(hc-w-.4)},${f1(y+3)}Z" fill="${c1}" stroke="${shade(c1,.6)}" stroke-width=".9"/><path d="M${f1(hc-5)},${f1(y+2.8)}l-.6,4.6M${f1(hc+3)},${f1(y+3)}l.4,4.6" stroke="${c2}" stroke-width="2"/>`;
    const tq=S(-6,52+by);
    const tail=tq.v>0?{x:tq.x,dx:0}:{x:hc-8*sa,dx:-4*sa};
    const tl=`<path d="M${f1(tail.x-3)},${f1(y+3.4)}L${f1(tail.x+3)},${f1(y+3.4)}L${f1(tail.x+2.4+tail.dx)},${f1(y+15)}L${f1(tail.x-3.6+tail.dx)},${f1(y+15)}Z" fill="${c1}" stroke="${shade(c1,.6)}" stroke-width=".9" stroke-linejoin="round"/><path d="M${f1(tail.x-3.2+tail.dx*.4)},${f1(y+8)}h${f1(6)}" stroke="${c2}" stroke-width="2"/><path d="M${f1(tail.x-2.8+tail.dx)},${f1(y+15)}v2M${f1(tail.x-.6+tail.dx)},${f1(y+15)}v2M${f1(tail.x+1.6+tail.dx)},${f1(y+15)}v2" stroke="${c1}" stroke-width="1.1" stroke-linecap="round"/>`;
    if(tq.v>0)neck+=tl;else pre=tl+pre;
  }
  if(D.bowtie&&ca>-.2){const q=S(0,45.4+by);if(q.v>0){const k=Math.max(.35,q.v),bc=ci===0||ci===5?"#1d3c78":"#d7263d",bd=ci===0||ci===5?"#0d1f45":"#7a1020";neck+=`<g transform="translate(${f1(q.x)},${f1(hy+16.2)}) scale(${f1(k*115)/100},1.15)"><path d="M0,0L-7.4,-4.6Q-8.6,0 -7.4,4.6ZM0,0L7.4,-4.6Q8.6,0 7.4,4.6Z" fill="${bc}" stroke="${bd}" stroke-width=".9" stroke-linejoin="round"/><circle cx="-4.6" cy="-1.2" r=".9" fill="#fff"/><circle cx="-3.6" cy="1.8" r=".8" fill="#fff"/><circle cx="4.6" cy="-1.2" r=".9" fill="#fff"/><circle cx="3.6" cy="1.8" r=".8" fill="#fff"/><rect x="-1.9" y="-2.3" width="3.8" height="4.6" rx="1.2" fill="${bd}"/></g>`}}
  if(D.rope&&!D.cape){
    // tauet går på skrå over brystet
    const pts=[];for(let i=0;i<=8;i++){const u=-11+i*22/8,y=44+i*2.6+by,q=S(u,y);if(q.v>.02)pts.push([q.x,y])}
    if(pts.length>1){const d='M'+pts.map(([x,y])=>f1(x)+','+f1(y)).join('L');pre+=`<path d="${d}" stroke="#6b4a1e" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#d9a75a" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="2.6 1.4"/>`}
  }
  return {pre,neck};
}
// ting fra antrekket i en ledig hånd: eplekurv, lykt
function outfitHeld(D,H,skin){
  const x=H[0],y=H[1],hand=handDot(H,skin);
  if(D.apples&&wHas('outfit.apples'))return {pre:'',post:w0('outfit.apples',x,y,0,WH(),WH())+hand};
  if(D.lantern&&!D.apples&&wHas('outfit.lantern'))return {pre:'',post:w0('outfit.lantern',x,y,0,WH(),WH())+hand};
  if(D.apples)return {pre:'',post:`<path d="M${f1(x-7)},${f1(y+6)}Q${f1(x)},${f1(y-6)} ${f1(x+7)},${f1(y+6)}" stroke="#7a4a22" stroke-width="2.2" fill="none"/><circle cx="${f1(x-3.6)}" cy="${f1(y+6.4)}" r="3.4" fill="#e63946" stroke="#8c1c26" stroke-width=".7"/><circle cx="${f1(x+3.4)}" cy="${f1(y+6)}" r="3.2" fill="#e63946" stroke="#8c1c26" stroke-width=".7"/><circle cx="${f1(x)}" cy="${f1(y+5.2)}" r="3.2" fill="#8ac926" stroke="#4d7a12" stroke-width=".7"/><path d="M${f1(x-9)},${f1(y+7)}h18l-2.4,8.6h-13.2Z" fill="#c98b4b" stroke="#7a4a22" stroke-width="1" stroke-linejoin="round"/><path d="M${f1(x-8)},${f1(y+10.4)}h16M${f1(x-7.2)},${f1(y+13.2)}h14.4" stroke="#7a4a22" stroke-width=".8"/>${hand}`};
  if(D.lantern)return {pre:'',post:`<path d="M${f1(x)},${f1(y)}v4.6" stroke="#3b3346" stroke-width="1.2"/><circle cx="${f1(x)}" cy="${f1(y+11)}" r="8.6" fill="#ffd23f" opacity=".28"/><path d="M${f1(x-4)},${f1(y+5.6)}h8l-1,2.2h-6Z" fill="#3b3346"/><rect x="${f1(x-3.6)}" y="${f1(y+7.6)}" width="7.2" height="8" rx="1.6" fill="#ffe36b" stroke="#3b3346" stroke-width="1.1"/><path d="M${f1(x)},${f1(y+9)}q1.6,2.2 0,4.4q-1.6,-2.2 0,-4.4Z" fill="#ff8c1a"/><path d="M${f1(x-4)},${f1(y+15.6)}h8" stroke="#3b3346" stroke-width="1.6" stroke-linecap="round"/>${hand}`};
  return null;
}
// kappe: bak beina (lo) sett forfra/fra siden, over kroppen sett bakfra
const RAINBOW=['#e63946','#f4a261','#ffd23f','#52b788','#3a86ff','#8e5cf0'];
function capeSvg(a2,by,D){
  const ar=a2*Math.PI/180,ca=Math.cos(ar),sa=Math.sin(ar),aca=Math.abs(ca);
  if(D&&D.rope&&!D.cape&&wHas('outfit.rope.b.0'))return '';   // kveilen er med i kroppsspriten
  if(D&&D.cape&&wHas('outfit.cape.lo.0')){
    const t=((FL<0?-a2:a2)%360+360)%360,n='outfit.'+(D.rainbow?'rain':'cape'),bk=ca<-.15;
    const k=bk?n+'.b.'+Math.max(1350,Math.min(2250,Math.round(t/45)*450)):n+'.lo.'+(Math.round(t/45)%8===3?900:Math.round(t/45)%8===5?2700:Math.round(t/45)%8*450);
    if(hasSpr(k))return at3(k,0,by,(CH===CH0?1.28:1.36),1)}
  if(D&&D.rope&&!D.cape){
    // klatretau: kveil på ryggen, titter fram ved siden av kroppen
    const cx=50+13*ca-11*sa,cy=60+by,rx=Math.max(3.4,9.6*aca+3*Math.abs(sa)),ry=10.4;
    let r=`<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${ry}" fill="none" stroke="#6b4a1e" stroke-width="5.6"/>`;
    for(const k of [1,.72,.46])r+=`<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx*k)}" ry="${f1(ry*k)}" fill="none" stroke="#d9a75a" stroke-width="2.6" stroke-dasharray="3 1.4"/>`;
    return r+`<path d="M${f1(cx-rx*.3)},${f1(cy-ry-1)}q${f1(rx*.3)},-3 ${f1(rx*.6)},0" stroke="#b5813b" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  const tx=50-5*sa,bx=50-16*sa,tw=11*aca+4.5,bw=21*aca+8;
  if(D&&D.rainbow){
    // regnbuekappe: seks striper fra yttersiden og inn
    const sh=k=>{const t=tw*k,b=bw*k;return `M${f1(tx-t)},${f1(43+by)}Q${f1(tx)},${f1(41+by)} ${f1(tx+t)},${f1(43+by)}Q${f1(bx+b*.8)},${f1(62+by)} ${f1(bx+b)},${f1(86)}Q${f1(bx)},${f1(90.4)} ${f1(bx-b)},${f1(86)}Q${f1(bx-b*.8)},${f1(62+by)} ${f1(tx-t)},${f1(43+by)}Z`};
    let r=`<path d="${sh(1)}" fill="${RAINBOW[0]}" stroke="#7a1f2a" stroke-width="1.2" stroke-linejoin="round"/>`;
    for(let i=1;i<6;i++)r+=`<path d="${sh(1-i*.16)}" fill="${RAINBOW[i]}"/>`;
    return r;
  }
  const d=`M${f1(tx-tw)},${f1(43+by)}Q${f1(tx)},${f1(41+by)} ${f1(tx+tw)},${f1(43+by)}Q${f1(bx+bw*.8)},${f1(62+by)} ${f1(bx+bw)},${f1(86)}Q${f1(bx)},${f1(90.4)} ${f1(bx-bw)},${f1(86)}Q${f1(bx-bw*.8)},${f1(62+by)} ${f1(tx-tw)},${f1(43+by)}Z`;
  return `<path d="${d}" fill="#c8102e" stroke="#7a0a1c" stroke-width="1.2" stroke-linejoin="round"/><path d="M${f1(bx-bw*.4)},${f1(60+by)}Q${f1(bx-bw*.5)},${f1(74)} ${f1(bx-bw*.56)},${f1(87.6)}M${f1(bx+bw*.4)},${f1(60+by)}Q${f1(bx+bw*.5)},${f1(74)} ${f1(bx+bw*.56)},${f1(87.6)}" stroke="#9c0c24" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
}
// rulleskøyter / gullsko på en fot (forfra: s = ±1; fra siden: side=true)
function skate(F,s,side,rx=6.8,a2){
  {const w=W3('rare.skate',a2??(side?90:0),F[0]+(side?0:a2==null?s*1.5:0)-50,F[1]-95);if(w)return w}
  const x=F[0]+(side?3:s*1.5),y=F[1];
  const wheels=side?[-4.6,0,4.6]:[-3.4,3.4];
  return `<path d="M${f1(x-rx*.62)},${f1(y-1.6)}L${f1(x-rx*.56)},${f1(y-8.6)}Q${f1(x)},${f1(y-10)} ${f1(x+rx*.56)},${f1(y-8.6)}L${f1(x+rx*.62)},${f1(y-1.6)}Z" fill="#ffffff" stroke="#2a1d2e" stroke-opacity=".35" stroke-width=".8"/><path d="M${f1(x-rx*.58)},${f1(y-7)}h${f1(rx*1.16)}" stroke="#ff5d9e" stroke-width="2.4"/>`+
    `<path d="M${f1(x-rx)},${f1(y+2.4)}h${f1(rx*2)}" stroke="#5d6470" stroke-width="2" stroke-linecap="round"/>`+
    wheels.map(dx=>`<circle cx="${f1(x+dx*(rx/6.8))}" cy="${f1(y+4.6)}" r="2.3" fill="#3fe0ff" stroke="#2a1d2e" stroke-width="1"/>`).join('');
}
function kneePads(HL,LF,HR,RF){return [lerpP(HL,LF,.5),lerpP(HR,RF,.5)].map(q=>w0('rare.knee',q[0],q[1])||`<ellipse cx="${f1(q[0])}" cy="${f1(q[1])}" rx="5.6" ry="3.6" fill="#ff5d9e" stroke="#b8235a" stroke-width=".9"/>`).join('')}

// Tvillingen: en mindre utgave av figuren som står bak til høyre (forfra / fra siden / vending)
function twinSvg(ci,seed,look,view,a2,by){
  const tl={hood:look.hood,__bow:1,colorblind:look.colorblind},sc=.6;
  const o={face:'happy',shadow:false,LH:[34,70],RH:[66,70]};
  let s,cx;
  if(view==='side'){s=drawSide(ci,{face:'happy',shadow:false},seed+3,tl,null);cx=35}
  else if(view==='turn'){const ar=a2*Math.PI/180;cx=50+22*Math.cos(ar)-6*Math.sin(ar);s=drawTurn(ci,o,seed+3,tl,null,a2)}
  else{s=drawFront(ci,o,seed+3,tl,null);cx=72.6}
  return `<g transform="translate(${f1(cx-50*sc)},${f1(96-96*sc+by*.3)}) scale(${sc})">${s}</g>`;
}

// ───────────────────────── ansikt ─────────────────────────
// åpne øyne får klassen «ey»: brettet blunker dem med CSS (ingen ny tegning per blunk)
function faceFront(hx,fy,o){const b=faceBits(hx,fy,o);return (b.open?`<g class="ey">${b.eL}${b.eR}</g>`:b.eL+b.eR)+b.bL+b.bR+b.mouth}
// Ansiktet i deler (venstre/høyre øye og bryn, munn) – vendingen plasserer dem hver for seg rundt hodet.
function faceBits(hx,fy,o){
  const lx=o.lx||0,ly=o.ly||0,face=o.face||'smile';
  const ex=[hx-4.2+lx,hx+4.2+lx],ey=fy-1+ly;
  const openEye=x=>`<ellipse cx="${f1(x)}" cy="${f1(ey+.2)}" rx="2.4" ry="3" fill="${INK3}"/><circle cx="${f1(x+.8)}" cy="${f1(ey-1)}" r=".95" fill="#fff"/>${LOD?'':`<circle cx="${f1(x-.8)}" cy="${f1(ey+1.5)}" r=".5" fill="#fff" opacity=".75"/>`}`;
  const shut=x=>`<path d="M${f1(x-1.9)},${f1(fy-1)}q1.9,.7 3.8,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  const sleepy=x=>`<path d="M${f1(x-2.1)},${f1(fy-.6)}q2.1,1.9 4.2,0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  const glad=x=>`<path d="M${f1(x-2)},${f1(fy)}q2,-2.8 4,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  // halvlukket lokk (flat/mistenksom): strek over øyet
  const lid=x=>`<path d="M${f1(x-2.4)},${f1(ey-.8)}h4.8" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`;
  const slit=x=>`<ellipse cx="${f1(x)}" cy="${f1(ey+.5)}" rx="1.8" ry="1.15" fill="${INK}"/><path d="M${f1(x-2.5)},${f1(ey-.5)}h5" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`;
  let eL,eR,bL='',bR='';
  if(face==='sleep'){eL=sleepy(hx-4.2);eR=sleepy(hx+4.2)}
  else if(o.blink||face==='blink'||face==='yawn'||face==='ahh'){eL=shut(hx-4.2+lx);eR=shut(hx+4.2+lx)}
  else if(face==='content'||face==='wee'||face==='laugh'||face==='sing'){eL=glad(hx-4.2+lx*.5);eR=glad(hx+4.2+lx*.5)}
  else if(face==='squint'){eL=slit(ex[0]);eR=slit(ex[1])}
  else if(face==='dizzy'){const sp=(x,k)=>`<path d="M${f1(x)},${f1(ey)}m-.7,0a.7,.7 0 0 ${k} 1.4,0a1.5,1.5 0 0 ${k} -2.8,0a2.2,2.2 0 0 ${k} 4.2,0a2.9,2.9 0 0 ${k} -5.4,0" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;eL=sp(ex[0],1);eR=sp(ex[1],0)}
  else if(face==='flat'){eL=openEye(ex[0])+lid(ex[0]);eR=openEye(ex[1])+lid(ex[1])}
  else if(face==='strain'||face==='squeeze'||face==='giggle'){const a=`stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    eL=`<path d="M${f1(hx-6)},${f1(fy-3)}l3.2,1.8l-3.2,1.8" ${a}/>`;eR=`<path d="M${f1(hx+6)},${f1(fy-3)}l-3.2,1.8l3.2,1.8" ${a}/>`}
  else if(o.wink){eL=openEye(ex[0]);eR=glad(hx+4.2+lx*.5)}
  else{eL=openEye(ex[0]);eR=openEye(ex[1]);var open=1}
  const brows=(dl,dr,a)=>{bL=`<path d="${dl}" ${a}/>`;bR=`<path d="${dr}" ${a}/>`};
  if(face==='grumpy')brows(`M${f1(hx-7)},${f1(fy-6)}l5,1.6`,`M${f1(hx+7)},${f1(fy-6)}l-5,1.6`,`stroke="${INK}" stroke-width="1.5" stroke-linecap="round"`);
  if(face==='stubborn')brows(`M${f1(hx-7.2)},${f1(fy-6.4)}l5.4,2.2`,`M${f1(hx+7.2)},${f1(fy-6.4)}l-5.4,2.2`,`stroke="${INK}" stroke-width="1.8" stroke-linecap="round"`);
  if(face==='squint')brows(`M${f1(hx-7.2)},${f1(fy-5.4)}l5,1.4`,`M${f1(hx+7.4)},${f1(fy-6.8)}l-5,.2`,`stroke="${INK}" stroke-width="1.5" stroke-linecap="round"`);
  if(face==='ahh'||face==='awk')brows(`M${f1(hx-7)},${f1(fy-5.6)}q2.4,-1.8 5,-1.2`,`M${f1(hx+7)},${f1(fy-5.6)}q-2.4,-1.8 -5,-1.2`,`stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"`);
  if(face==='oh')brows(`M${f1(hx-7)},${f1(fy-6.4)}q2.4,-1.6 5,-.8`,`M${f1(hx+7)},${f1(fy-6.4)}q-2.4,-1.6 -5,-.8`,`stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"`);
  if(face==='dreamy')brows(`M${f1(hx-6.4)},${f1(fy-5.6)}q2,-1.4 4,-.6`,`M${f1(hx+6.4)},${f1(fy-5.6)}q-2,-1.4 -4,-.6`,`stroke="${INK}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".7"`);
  const mouth=face==='laugh'||face==='giggle'?`<path d="M${f1(hx-5)},${f1(fy+2.8)}q5,7.4 10,0z" fill="${MOUTH}"/><path d="M${f1(hx-2.4)},${f1(fy+6.3)}q2.4,1.5 4.8,0" stroke="#ff8fa0" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
    :face==='whistle'?`<ellipse cx="${f1(hx+1.8)}" cy="${f1(fy+5)}" rx="1.6" ry="1.9" fill="${MOUTH}"/><path d="M${f1(hx-.2)},${f1(fy+3.2)}q2,-1 4,0" stroke="${LINE}" stroke-width="1" fill="none" stroke-linecap="round" opacity=".6"/>`
    :face==='ahh'?`<ellipse cx="${f1(hx)}" cy="${f1(fy+5)}" rx="${f1(2.2+.8*(o.mouth??1))}" ry="${f1(1.2+2.6*(o.mouth??1))}" fill="${MOUTH}"/>`
    :face==='oh'?`<ellipse cx="${f1(hx)}" cy="${f1(fy+5)}" rx="1.7" ry="2.1" fill="${MOUTH}"/>`
    :face==='sing'?`<ellipse cx="${f1(hx+.4)}" cy="${f1(fy+4.8)}" rx="2.3" ry="${f1(1.3+1.5*(o.mouth??1))}" fill="${MOUTH}"/>`
    :face==='flat'?`<path d="M${f1(hx-3.2)},${f1(fy+4.8)}h6.4" stroke="${LINE}" stroke-width="1.7" stroke-linecap="round"/>`
    :face==='squint'?`<path d="M${f1(hx-3.2)},${f1(fy+5.3)}l6.4,-1.1" stroke="${LINE}" stroke-width="1.7" stroke-linecap="round"/>`
    :face==='dizzy'?`<path d="M${f1(hx-3.8)},${f1(fy+4.6)}q1.3,1.2 2.5,0t2.5,0t2.5,0" stroke="${LINE}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
    :face==='awk'?`<path d="M${f1(hx-3.8)},${f1(fy+4.8)}q1.3,-1.2 2.5,0t2.5,0t2.5,0" stroke="${LINE}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
    :face==='open'?`<path d="M${f1(hx-3.6)},${f1(fy+3.6)}q3.6,5.5 7.2,0z" fill="${MOUTH}"/>`
    :face==='yawn'?`<ellipse cx="${f1(hx)}" cy="${f1(fy+5.2)}" rx="3.1" ry="${f1(3.6*(o.mouth??1))}" fill="${MOUTH}"/>`
    :face==='wee'?`<path d="M${f1(hx-4.4)},${f1(fy+3)}q4.4,6.6 8.8,0z" fill="${MOUTH}"/><path d="M${f1(hx-2)},${f1(fy+6)}q2,1.1 4,0" stroke="#ff8fa0" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
    :face==='squeeze'?`<path d="M${f1(hx-3.4)},${f1(fy+4.6)}q1.7,-1.4 3.4,0t3.4,0" stroke="${LINE}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    :face==='happy'?`<path d="M${f1(hx-4.5)},${f1(fy+3.2)}q4.5,5 9,0z" fill="${MOUTH}"/><path d="M${f1(hx-2.2)},${f1(fy+5.6)}q2.2,1.2 4.4,0" stroke="#ff8fa0" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
    :face==='strain'?`<path d="M${f1(hx-3.5)},${f1(fy+4.5)}h7" stroke="${LINE}" stroke-width="1.7" stroke-linecap="round"/>`
    :face==='grumpy'?`<path d="M${f1(hx-3.5)},${f1(fy+6)}q3.5,-3 7,0" stroke="${LINE}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`
    :face==='stubborn'?`<path d="M${f1(hx-3.6)},${f1(fy+5.4)}q3.6,-1.3 7.2,0" stroke="${LINE}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    :face==='sleep'?`<ellipse cx="${f1(hx+.4)}" cy="${f1(fy+5)}" rx="1.4" ry="1.7" fill="${MOUTH}"/>`
    :o.wink?`<path d="M${f1(hx-3.4)},${f1(fy+3.6)}q4,3.6 7.4,-.8" stroke="${LINE}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`
    :`<path d="M${f1(hx-3.5)},${f1(fy+3.8)}q3.5,3.2 7,0" stroke="${LINE}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
  return {eL,eR,bL,bR,mouth,open:!!open};
}

// pass 8: forenklet figur på små ruter (look.small, settes av brettet): hodet ~14 % større rundt halsen, større symbol,
// ingen snorer, lomme, søm eller smålys – mer ansikt, mindre støy (og færre SVG-deler å tegne)
const SMALL=1.14;   // (tegnet reserve)
const headTr=(o,x,hy,small)=>{const y=f1(hy+16.5);x=f1(x);
  const t=(o.tilt?`rotate(${f1(o.tilt)} ${x} ${f1(hy+16)})`:'')+(small?` translate(${x} ${f1(+y+2.4+CH.hy)}) scale(${CH===CH0?SMALL:CH.hs}) translate(${f1(-x)} ${f1(-y)})`:'');
  return t?` transform="${t.trim()}"`:''};
// ───────────────────────── forfra ─────────────────────────
// o: LH RH LF RF (mål), by (hukning), hx (hodets x), face, lx/ly (blikk), blink, wink, rot [grader,cx,cy],
//    lean, shadow, straight (strake armer), tilt (hodet på skakke), thumb ('L'|'R'), armW (ekstra armtykkelse)
function drawFront(ci,o={},seed=0,look={},kind){const c0=CH;CH=chFor(look,kind,o);try{return drawFront0(ci,o,seed,look,kind)}finally{CH=c0}}
function drawFront0(ci,o={},seed=0,look={},kind){
  const D=dress(look,kind,o.__acc&&o.__acc.guard);
  const p=dressPal(pal(ci,seed),D),{col,dk,lt,skin,hair}=p;
  const HD=look.hood||'bear',R3=figReady(HD),sk=seed%5;
  const by=o.by||0,hx=o.hx??50;
  const SL=[40-CH.sx,47+CH.sx+by],SR=[60+CH.sx,47+CH.sx+by],HL=[45,72+by],HR=[55,72+by],sm=!!look.small;
  const LH=o.LH||[37,74+by],RH=o.RH||[63,74+by],LF=o.LF||[43,95],RF=o.RF||[57,95];
  const hy=29+by,fy=31.5+by;
  const shoe=(q,s)=>R3?at3('rig.shoe'+(D.gold?'g':'')+'.0',q[0]+s*1.5-50,q[1]-95,CH.ft,CH.ft,50,98)+(D.r==='skates'?skate(q,s,false):''):`<ellipse cx="${f1(q[0]+s*1.5)}" cy="${f1(q[1])}" rx="6.8" ry="4.2" fill="${D.gold?SHOE_GOLD.fill:'#f4f0e8'}"${D.gold?` stroke="${SHOE_GOLD.dk}" stroke-width=".9"`:''}/><path d="M${f1(q[0]+s*1.5-6.6)},${f1(q[1]+1.6)}h13.2" stroke="${D.gold?'#fffaf0':'#2a1d2e'}" stroke-width="2" stroke-linecap="round"/>${sm?'':`<ellipse cx="${f1(q[0]+s*1.5-s*2.2)}" cy="${f1(q[1]-1.6)}" rx="2.2" ry="1" fill="#fff" opacity=".9"/>`}`+(D.r==='skates'?skate(q,s,false):'');
  // beinet som holdes: et langt, tydelig buksebein på skrå ut fra hofta, og den samme skoen snudd utover (tåa bort fra kroppen)
  const held=s=>o.kick===(s<0?'L':'R'),out=(q,s)=>held(s)?clamp01((q[1]-95)/14):Math.abs(q[0]-50)>25&&q[1]>95?clamp01(Math.abs(q[0]-50-s*7)/20):0;
  const legK=(J,F,s)=>{const k=out(F,s);return k<.05?leg3(ci,J,F):tube3(`M${P([J[0]+s*3*k,J[1]])}L${P([F[0]-s*(held(s)?1:2)*k,F[1]-6])}`,CH.lw-(CH===CH0?0:1),ramp(colOf(ci),1,.2),1)};
  const kick=(q,s)=>{const k=out(q,s);return k<.05?shoe(q,s):`<g transform="rotate(${f1(-s*14*k)} ${P(q)})">${shoe(q,s)}</g>`};
  const aw=o.armW||(kind==='bearer'?2.6:0);
  const hand=(H,side)=>{
    if(o.thumb===(side<0?'L':'R')){const s=side,x=H[0],y=H[1];   // knyttneve med tommelen opp
      if(R3)return at3(`rig.fist.${s<0?'L':'R'}.${sk}`,x-50,y-50,CH.hd);
      return `<rect x="${f1(x-5.2)}" y="${f1(y-4)}" width="10.4" height="8.6" rx="3.8" fill="${skin}"/><path d="M${f1(x+s*3.4)},${f1(y-1.6)}h${f1(-s*3)}M${f1(x+s*3.4)},${f1(y+1.4)}h${f1(-s*3)}" stroke="${INK}" stroke-opacity=".3" stroke-width=".8" stroke-linecap="round"/><path d="M${f1(x-s*2.6)},${f1(y-2.6)}L${f1(x-s*3.4)},${f1(y-8.6)}" stroke="${skin}" stroke-width="4" stroke-linecap="round"/>`}
    if(o.vsign===(side<0?'L':'R')){const x=H[0],y=H[1],d=`M${f1(x-1.3)},${f1(y-2)}L${f1(x-4.4)},${f1(y-15)}M${f1(x+1.3)},${f1(y-2)}L${f1(x+4.6)},${f1(y-14.6)}`;   // to fingre opp (kaninører)
      if(R3)return at3('rig.v.'+sk,x-50,y-50,CH.hd);
      return `<path d="${d}" stroke="${INK}" stroke-opacity=".45" stroke-width="5.2" stroke-linecap="round"/><path d="${d}" stroke="${skin}" stroke-width="3.6" stroke-linecap="round"/><circle cx="${f1(x)}" cy="${f1(y)}" r="4.8" fill="${skin}"/>`}
    if(R3)return at3('rig.hand.'+sk,H[0]-50,H[1]-50,CH.hd);
    return `<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>`};
  const gripS=o.grip==='R'?1:o.grip==='L'?-1:0;
  const arm=(S,H,side,show)=>{if(!show)return '';const d=side===gripS?gripArm(S,H,side):limb(S,H,31,side,0,o.straight,1.6*(o.elb??1));
    if(R3)return tube3(sleeve(d),CH.aw+aw-(side===gripS?2:0),ramp(colOf(ci)))+hand(H,side)+(side===gripS||Math.abs(H[0]-50)>66?grasp(H,side):'');
    return `<path d="${d}" fill="none" stroke="${dk}" stroke-width="${f1(12.5+aw)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(9+aw)}" stroke-linecap="round" stroke-linejoin="round"/>`+
      (kind==='bearer'?`<path d="${d}" fill="none" stroke="${lt}" stroke-width="2" stroke-linecap="round" opacity=".55" stroke-dasharray="0 9 7 99"/>`:'')+hand(H,side)+(side===gripS||Math.abs(H[0]-50)>66?grasp(H,side):'')};
  // fr: armen tegnes foran hodet (hånd mot ansiktet); back: armen bak kroppen (hender på ryggen)
  const fr=o.fr||'',bk=o.back||'';
  const up=(H,side)=>side!==gripS&&(fr==='B'||fr===(side<0?'L':'R')||(CH===CH0?H[1]<36:H[1]<49&&dist(H,[hx,hy+4])<17*CH.hs+1));   // stort hode: hender ved kinnene foran hetta; løftede armer går bak, så ører og hode synes
  const behind=side=>bk==='B'||bk===(side<0?'L':'R');
  // lommen (magelomma) tegnes over hendene når de er i lomma; klokke på håndleddet
  const pouch=o.pouch?`<rect x="39.6" y="${f1(59.6+by)}" width="20.8" height="10.4" rx="5" fill="${col}"/><rect x="39.6" y="${f1(59.6+by)}" width="20.8" height="10.4" rx="5" fill="${dk}" opacity=".45"/><path d="M41.4,${f1(61+by)}q8.6,-2 17.2,0" stroke="${dk}" stroke-width="1.2" fill="none" opacity=".7"/>`:'';
  const watch=o.watch?(()=>{const H=o.watch==='L'?LH:RH,S=o.watch==='L'?SL:SR,d=dist(H,S)||1,k=Math.min(.9,5.6/d),w=[H[0]+(S[0]-H[0])*k,H[1]+(S[1]-H[1])*k];
    return `<circle cx="${f1(w[0])}" cy="${f1(w[1])}" r="3.6" fill="#3a2a2a"/><circle cx="${f1(w[0])}" cy="${f1(w[1])}" r="2.4" fill="#fffaf0"/><path d="M${f1(w[0])},${f1(w[1])}v-1.6M${f1(w[0])},${f1(w[1])}h1.2" stroke="#3a2a2a" stroke-width=".7" stroke-linecap="round"/>`})():'';
  const gum=o.gum>.3?`<circle cx="${f1(hx+.6)}" cy="${f1(fy+5.2)}" r="${f1(o.gum)}" fill="#ff8fc8" stroke="#e0559c" stroke-width=".9" opacity=".93"/><ellipse cx="${f1(hx+.6-o.gum*.38)}" cy="${f1(fy+5.2-o.gum*.4)}" rx="${f1(o.gum*.22)}" ry="${f1(o.gum*.14)}" fill="#fff" opacity=".75" transform="rotate(-35 ${f1(hx+.6-o.gum*.38)} ${f1(fy+5.2-o.gum*.4)})"/>`:'';
  const tr=[o.lean?`rotate(${f1(o.lean)} 50 96)`:'',o.rot?`rotate(${f1(o.rot[0])} ${f1(o.rot[1])} ${f1(o.rot[2])})`:''].join(' ').trim();
  const hood=R3?{back:'',front:hoodTop3(HD,0,0,hx,hy,p,o)}:hoodFront(HD,hx,hy,p,o);
  const acc=o.__acc||null;
  // kropp
  const body=R3?at3(`h${HD}.b.${SI(ci)}.0`,0,by,CH.bx,1)+(D.r==='baby'||look.plain?'':bellyMark(ci,50,CH.mk+by,dk,1,D.cb,sm)):`<path d="M38,${f1(42+by)}Q50,${f1(37+by)} 62,${f1(42+by)}L65.5,${f1(69+by)}Q50,${f1(80+by)} 34.5,${f1(69+by)}Z" fill="${col}"/>
  <path d="M55,${f1(40+by)}Q62,${f1(42+by)} 63,${f1(46+by)}L65.5,${f1(69+by)}Q60,${f1(74+by)} 55,${f1(75.5+by)}Z" fill="${dk}" opacity=".35"/>
  ${sm?'':`<path d="M39.6,${f1(45+by)}Q38.4,${f1(56+by)} 37.6,${f1(66+by)}" stroke="${lt}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".45"/>
  <rect x="41" y="${f1(61+by)}" width="18" height="8" rx="4" fill="${dk}" opacity=".45"/>
  <path d="M50,${f1(45+by)}v15" stroke="${dk}" stroke-width="1.4"/>`}${D.r==='baby'||look.plain?'':bellyMark(ci,50,(sm?60:56)+by,dk,1,D.cb,sm)}`;
  let bodyDeco='';
  if(kind==='acrobat'){
    bodyDeco=WB('wear.sash',0,by)||`<path d="M38.6,${f1(45.5+by)}L43.4,${f1(41.4+by)}L65,${f1(62.6+by)}L65.6,${f1(68.6+by)}Z" fill="#fffaf0" opacity=".95"/>${star(46.4,48.4+by,3.1,HONEY)}${star(53.6,55.4+by,3.1,HONEY)}${star(60.6,62.2+by,2.8,HONEY)}`;
  if(kind==='acrobat'&&R3&&wHas('wear.sash.0')&&!D.cb&&D.r!=='baby'&&!look.plain)bodyDeco+=bellyMark(ci,50,CH.mk+by,dk,1,D.cb,sm);   // merket synes over skjerfet
  }
  let neckDeco=kind==='circus'?collar(hx,47.6+by,32,0,by):'';
  let heldPre='',heldPost='',twin='';
  if(D.body){
    const ex=y=>{const k=clamp01((y-42-by)/27);return [38-3.5*k,62+3.5*k]};
    const db=dressBody(D,ci,p,by,0,(u,y)=>({x:50+u,v:1}),ex,hx,hy);
    bodyDeco+=db.pre;neckDeco+=db.neck;
    if(D.r==='twins')twin=twinSvg(ci,seed,look,'front',0,by);
    const hi_=heldItem(D.r,RH,skin,handFree(RH)&&!(o.fr==='B'||o.fr==='R')&&!(bk==='B'||bk==='R')&&!o.thumb,D);
    if(hi_){heldPre=hi_.pre;heldPost=hi_.post}
  }
  if(acc&&acc.trav)bodyDeco+=packStraps(by);
  if(kind==='postman'){bodyDeco+=satchelFront(by);if(R3&&wHas('wear.bag.0')&&!D.cb&&D.r!=='baby'&&!look.plain)bodyDeco+=bellyMark(ci,50,CH.mk+by,dk,1,D.cb,sm)}   // merket over reima
  if(acc&&acc.guard)bodyDeco+=guardFront(by);
  if(acc&&acc.guard&&!(o.whistle>.5))bodyDeco+=whistleFront(hx,hy,fy,by,false);
  // hode (følger hx/by, kan vippes)
  const hd=o.hoodDown>.01?Math.min(1,o.hoodDown):0;
  let hoodCover='';
  if(hd){const e=fy-12.5+hd*13.5;   // hettekanten glir ned over øynene
    hoodCover=`<path d="M${f1(hx-13)},${f1(fy-13)}L${f1(hx-13)},${f1(e-1)}Q${f1(hx)},${f1(e+4.6)} ${f1(hx+13)},${f1(e-1)}L${f1(hx+13)},${f1(fy-13)}Z" fill="${col}"/><path d="M${f1(hx-12.2)},${f1(e-.5)}Q${f1(hx)},${f1(e+4.8)} ${f1(hx+12.2)},${f1(e-.5)}" stroke="${dk}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`}
  const rh=D.head?rareHead(D,{hc:hx,hy,fy,a2:0},p,o):{back:'',front:''};
  const head=`${R3?neck3(hx,hy,dk):''}<g${headTr(o,hx,hy,sm)}>
  ${hd?`<g transform="translate(0 ${f1(hd*3.2)})">${hood.back}</g>`:hood.back}${rh.back}
  ${R3?head3(ci,seed,HD,0,hx,hy,p,o,D):`<circle cx="${f1(hx)}" cy="${f1(hy)}" r="17" fill="${col}"/>
  <path d="M${f1(hx-15)},${f1(hy-6)}a17,17 0 0 1 22,-10" stroke="${lt}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
  <ellipse cx="${f1(hx)}" cy="${f1(fy)}" rx="12.6" ry="12" fill="${dk}"/>
  <ellipse cx="${f1(hx)}" cy="${f1(fy+.6)}" rx="11" ry="10.6" fill="${skin}"/>
  <path d="M${f1(hx-10.5)},${f1(fy-4)}q4,-7 10.5,-6q6.5,-1 10.5,6q-5,-3.5 -10.5,-3q-5.5,-.5 -10.5,3z" fill="${hair}"/>
  <circle cx="${f1(hx-7)}" cy="${f1(fy+3.2)}" r="2.3" fill="#ff7a8a" opacity=".45"/><circle cx="${f1(hx+7)}" cy="${f1(fy+3.2)}" r="2.3" fill="#ff7a8a" opacity=".45"/>
  ${faceFront(hx,fy,o)}`}${look.pip&&!o.face&&!hd?pipFace(hx,fy):''}${gum}${hoodCover}
  ${kind==='bearer'?helmetFront(hx,hy,p):''}
  ${acc&&acc.guard?capFront(hx,hy)+(o.whistle>.5?whistleFront(hx,hy,fy,by,true):''):kind==='postman'?postCapFront(hx,hy):look.pip?pipCap(hx,hy):(kind==='conductor'||D.hat)&&look.hood==='unicorn'?'':hood.front}
  ${kind==='conductor'?topHat(hx+1.5,hy-13.2,-9,p,0,hx,hy):''}${rh.front}${(()=>{const w=winterWear(look,kind,D,acc&&acc.guard,seed,look.hood);return w==='beanie'?beanieSvg(hx,hy,p):w==='muff'?muffSvg(hx,hy,p):''})()}
  </g>`;
  let topDeco='';
  if(kind==='conductor')topDeco+=gripS>0?baton(LH,LH[1]<36?[-8,-15]:[-13,-13]):baton(RH,RH[1]<36?[8,-15]:[13,-13]);   // taktstokk og ringer aldri i hånda som griper
  if(kind==='acrobat')topDeco+=(gripS<0?'':ring(LH))+(gripS>0?'':ring(RH));
  if(kind)topDeco+=spBadge(kind,84,16);
  let umbB='';
  if(acc&&acc.umb){umbB=umbShaft(53.4,13.2+UY()+by*.8,RH)+handDot(RH,skin);topDeco+=umbrellaArt(ci,seed,by,o.umbSpin||0)}
  const lo=`${shadowSvg(o,17,3.2)}${D.back?capeSvg(0,by,D):''}
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="${dk}" stroke-width="11">
    ${R3?'':`<path d="${limb(HL,LF,28,-1,1)}"/><path d="${limb(HR,RF,28,1,1)}"/>`}</g>${R3?legK(HL,LF,-1)+legK(HR,RF,1):''}
  ${D.r==='skates'?kneePads(HL,LF,HR,RF):''}${kick(LF,-1)}${kick(RF,1)}`;
  const hi=`${twin}${heldPre}${acc&&acc.trav?packBack(by):''}${arm(SL,LH,-1,behind(-1))}${arm(SR,RH,1,behind(1))}${body}${bodyDeco}
  ${arm(SL,LH,-1,!up(LH,-1)&&!behind(-1))}${arm(SR,RH,1,!up(RH,1)&&!behind(1))}${pouch}${o.watch&&!up(o.watch==='L'?LH:RH,o.watch==='L'?-1:1)?watch:''}
  ${umbB}${head}${neckDeco}
  ${arm(SL,LH,-1,up(LH,-1)&&!behind(-1))}${arm(SR,RH,1,up(RH,1)&&!behind(1))}${o.watch&&up(o.watch==='L'?LH:RH,o.watch==='L'?-1:1)?watch:''}
  ${D.scarf||sm||R3?'':`<path d="M${f1(hx-5)},${f1(hy+13)}l-1,7M${f1(hx+5)},${f1(hy+13)}l1,7" stroke="#fffc" stroke-width="1.3" stroke-linecap="round"/>
  <circle cx="${f1(hx-6)}" cy="${f1(hy+20.5)}" r="1.4" fill="#fff"/><circle cx="${f1(hx+6)}" cy="${f1(hy+20.5)}" r="1.4" fill="#fff"/>`}
  ${heldPost}${topDeco}${D.cb&&D.r!=='baby'?bellyMark(ci,50,(CH===CH0?56:62)+by,dk,1,true):''}`;   // fargeblind: symbolet øverst, så armene aldri dekker det
  return assemble(tr,lo,hi,o.__parts);
}

// ── vinter (level.winter): strikkelue med lagfarget dusk, eller øreklokker. Ikke på vakt, bærer, dirigent eller hatte-sjeldne.
function winterWear(look,kind,D,guard,seed,hood){
  if(!look.winter||guard||kind==='bearer'||kind==='conductor'||D.hat||D.r==='baby')return null;
  if(hood==='frog'||hood==='unicorn'||look.winter===2)return 'muff';   // 2: brett med snø på rutene – hetteformen skal synes
  return kind!=='postman'&&!look.pip&&hash(seed|0,77)%5<3?'beanie':'muff';   // postlua og Pips lue skal synes: øreklaffer i stedet
}
const WOOL='#f4eee4',WOOLD='#ddd2c0';
// x: hodets midte på skjermen, hy: hodets sentrum, ca: cos(vinkel) (1 forfra, 0 fra siden, -1 bakfra)
function beanieSvg(x,hy,p,ca=1,back=0){
  if(wHas('wearx.beanie'))return at3('wearx.beanie',f1(x-50),f1(hy-29))+w0('wearx.pom.'+Math.max(0,COLS.indexOf(p.col)),x,hy-25);
  const pom=x+(back?-3.5:0);
  let s=`<path d="M${f1(x-17.6)},${f1(hy-6.5)}C${f1(x-18.6)},${f1(hy-25)} ${f1(x+18.6)},${f1(hy-25)} ${f1(x+17.6)},${f1(hy-6.5)}Z" fill="${WOOL}"/>`;
  s+=`<path d="M${f1(x-16.6)},${f1(hy-14.4)}Q${f1(x)},${f1(hy-20.4)} ${f1(x+16.6)},${f1(hy-14.4)}" stroke="${p.col}" stroke-width="3.4" fill="none"/>`;
  s+=`<rect x="${f1(x-18.6)}" y="${f1(hy-10.4)}" width="37.2" height="6.4" rx="3.2" fill="${WOOLD}"/>`;
  let rib='';for(let i=-3;i<=3;i++)rib+=`M${f1(x+i*4.8*Math.max(.35,Math.abs(ca)))},${f1(hy-9.4)}v4.4`;
  s+=`<path d="${rib}" stroke="#0000001c" stroke-width="1.1" stroke-linecap="round"/>`;
  s+=`<circle cx="${f1(pom)}" cy="${f1(hy-22.4)}" r="5" fill="${p.col}"/><circle cx="${f1(pom-1.6)}" cy="${f1(hy-24)}" r="1.7" fill="#fff" opacity=".55"/>`;
  return s;
}
function muffSvg(x,hy,p,ca=1,side=0,a2){
  {const w3=W3('wearx.muff',a2??(side?90:0),x-50+(side&&a2==null?1:0),hy-29);if(w3)return w3}
  const muff=(mx)=>`<circle cx="${f1(mx)}" cy="${f1(hy+1.5)}" r="5.8" fill="${WOOL}" stroke="${WOOLD}" stroke-width="1.2"/><circle cx="${f1(mx)}" cy="${f1(hy+1.5)}" r="2.7" fill="${p.col}" opacity=".85"/><circle cx="${f1(mx-1.8)}" cy="${f1(hy-.6)}" r="1.4" fill="#fff" opacity=".8"/>`;
  if(side)return `<path d="M${f1(x-4)},${f1(hy-3)}Q${f1(x-3)},${f1(hy-20.5)} ${f1(x+2)},${f1(hy-18.2)}" stroke="${p.dk}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`+muff(x-3.5);
  const w=17.2*Math.max(.15,Math.abs(ca));
  return `<path d="M${f1(x-w)},${f1(hy-2)}C${f1(x-w)},${f1(hy-24)} ${f1(x+w)},${f1(hy-24)} ${f1(x+w)},${f1(hy-2)}" stroke="${p.dk}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`+muff(x-w)+muff(x+w);
}

// ── snømann (tile.snowman = treff igjen: 2 hel, 1 halvsmeltet). Kan ikke matches – ser tydelig annerledes ut.
const SNOW='#fbfdff',SNOWE='#b9cce3',SNOWSH='#dce8f5',COAL='#2b2a33',CARROT='#ff8a2a';
export function snowmanSvg(tile,pose={},t=0){
  const left=tile.snowman|0,half=left<=1,seed=tile.id||0;
  const sc=hash(seed|0,5)%2?'#e94f4f':'#2d6cdf',scd=shade(sc,.7);
  const by=pose.by||0,sq=half?.86:1;                   // halvsmeltet: lavere og bredere
  {const k=`wearx.snow.${half?1:0}.${hash(seed|0,5)%2}`;
    if(wHas(k)){const ln=pose.lean||0,g=s=>ln?`<g transform="rotate(${f1(ln*.5)} 50 96)">${s}</g>`:s;
      return {lo:g(`<ellipse cx="50" cy="97.5" rx="${half?26:22}" ry="${half?4.6:3.4}" fill="${half?'#7fb6e6':'#0005'}"${half?' opacity=".55"':''}/>`),
        hi:g('<g transform="translate(50 98) scale(1.13) translate(-50 -98)">'+sprAt(k,0,f1(by))+`<g class="ey">${w0('wearx.snoweye',half?52.6:50,(half?38.6:33.2)+by,half?8:0)}</g></g>`),ov:'',deco:{}}}}
  const B=[50,80+by*.3],Mid=[50,80-24*sq+by*.6],H=[half?52.6:50,80-44*sq+by];
  const rb=18.5*(half?1.08:1),rm=13*(half?1.06:1),rh=10.6;
  const ball=(c,rx,ry)=>`<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${SNOW}" stroke="${SNOWE}" stroke-width="1.5"/><path d="M${f1(c[0]+rx*.2)},${f1(c[1]+ry*.92)}A${f1(rx)},${f1(ry)} 0 0 0 ${f1(c[0]+rx*.95)},${f1(c[1]-ry*.2)}A${f1(rx*1.1)},${f1(ry*1.15)} 0 0 1 ${f1(c[0]+rx*.2)},${f1(c[1]+ry*.92)}Z" fill="${SNOWSH}"/><ellipse cx="${f1(c[0]-rx*.4)}" cy="${f1(c[1]-ry*.45)}" rx="${f1(rx*.24)}" ry="${f1(ry*.14)}" fill="#fff" transform="rotate(-30 ${f1(c[0]-rx*.4)} ${f1(c[1]-ry*.45)})"/>`;
  let lo=`<ellipse cx="50" cy="97.5" rx="${half?23:19}" ry="${half?4.6:3.4}" fill="${half?'#7fb6e6':'#0005'}"${half?' opacity=".55"':''}/>`;
  if(half)lo+=`<ellipse cx="38" cy="97.8" rx="5" ry="1.6" fill="#a9d4f5" opacity=".7"/><ellipse cx="64" cy="98" rx="3.6" ry="1.2" fill="#a9d4f5" opacity=".7"/>`;
  // pinne-armer
  const arm=(s,up)=>{const x0=50+s*rm*.85,y0=Mid[1]-2,x1=x0+s*15,y1=y0-(up?11:-8);
    return `<path d="M${f1(x0)},${f1(y0)}L${f1(x1)},${f1(y1)}M${f1(x0+s*10)},${f1(y0+(y1-y0)*.66)}l${f1(s*3.4)},${up?-5.4:-4}" stroke="#6b4423" stroke-width="2.2" stroke-linecap="round" fill="none"/>`};
  let hi=ball(B,rb,rb*(half?.82:.92))+arm(-1,!half)+arm(1,true)+ball(Mid,rm,rm*(half?.84:.94));
  // knapper
  for(let i=0;i<3;i++)hi+=`<circle cx="${f1(50+(half&&i===2?1:0))}" cy="${f1(Mid[1]-5+i*5)}" r="1.6" fill="${COAL}"/>`;
  // skjerf
  const ny=Mid[1]-rm*.8;
  hi+=`<path d="M${f1(50-rm*.85)},${f1(ny-1.5)}Q50,${f1(ny+3.6)} ${f1(50+rm*.85)},${f1(ny-1.5)}L${f1(50+rm*.85)},${f1(ny+2.4)}Q50,${f1(ny+7.6)} ${f1(50-rm*.85)},${f1(ny+2.4)}Z" fill="${sc}"/>`+
    `<path d="M${f1(55)},${f1(ny+3)}l${half?4.2:2.6},${half?11.6:12.6}l5,-1.4l-2.4,-11.6Z" fill="${sc}"/><path d="M${f1(57.4)},${f1(ny+12.4)}l4.4,-1.2" stroke="${scd}" stroke-width="1.2"/>`;
  // hode
  const hx=H[0],hy=H[1],tilt=half?9:0;
  let head=ball(H,rh,rh);
  const ex=3.6,ey=hy-1.6;
  const eyes=half?`<path d="M${f1(hx-ex-1.8)},${f1(ey-.4)}q1.8,1.6 3.6,0M${f1(hx+ex-1.8)},${f1(ey-.4)}q1.8,1.6 3.6,0" stroke="${COAL}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    :`<g class="ey"><circle cx="${f1(hx-ex)}" cy="${f1(ey)}" r="1.9" fill="${COAL}"/><circle cx="${f1(hx+ex)}" cy="${f1(ey)}" r="1.9" fill="${COAL}"/><circle cx="${f1(hx-ex+.6)}" cy="${f1(ey-.6)}" r=".55" fill="#fff"/><circle cx="${f1(hx+ex+.6)}" cy="${f1(ey-.6)}" r=".55" fill="#fff"/></g>`;
  const brows=half?`<path d="M${f1(hx-ex-2)},${f1(ey-4.6)}l3.6,1.2M${f1(hx+ex+2)},${f1(ey-4.6)}l-3.6,1.2" stroke="${COAL}" stroke-width="1.1" stroke-linecap="round"/>`:'';
  const nose=`<path d="M${f1(hx-.4)},${f1(hy+.4)}L${f1(hx+(half?7.6:10.6))},${f1(hy+(half?4.6:2.2))}L${f1(hx-.2)},${f1(hy+3)}Z" fill="${CARROT}" stroke="#d2621a" stroke-width=".8" stroke-linejoin="round"/>`;
  let mouth='';
  for(let i=0;i<5;i++){const a=(half?-1:1)*(i-2)*.32,mx=hx+(i-2)*2.3,my=hy+5.6+(half?-Math.abs(i-2)*-.1+(2-Math.abs(i-2))*-.7:(2-Math.abs(i-2))*.7);mouth+=`<circle cx="${f1(mx)}" cy="${f1(my)}" r=".95" fill="${COAL}"/>`}
  const cheeks=`<circle cx="${f1(hx-6)}" cy="${f1(hy+3)}" r="1.8" fill="#ff9aa8" opacity=".5"/><circle cx="${f1(hx+6.4)}" cy="${f1(hy+3)}" r="1.8" fill="#ff9aa8" opacity=".5"/>`;
  // bøttehatt (halvsmeltet: på snei og sklidd ned)
  const hat=`<g transform="rotate(${half?-16:-6} ${f1(hx)} ${f1(hy-rh)})"><path d="M${f1(hx-6.4)},${f1(hy-rh+1.5)}L${f1(hx-5.2)},${f1(hy-rh-8.6)}H${f1(hx+5.2)}L${f1(hx+6.4)},${f1(hy-rh+1.5)}Z" fill="#3a3346"/><rect x="${f1(hx-6.4)}" y="${f1(hy-rh-2)}" width="12.8" height="2.6" fill="${sc}"/><rect x="${f1(hx-10)}" y="${f1(hy-rh+.6)}" width="20" height="2.6" rx="1.3" fill="#2b2533"/></g>`;
  head=`<g${tilt?` transform="rotate(${tilt} ${f1(hx)} ${f1(hy+rh)})"`:''}>${head}${cheeks}${eyes}${brows}${mouth}${nose}${hat}</g>`;
  hi+=head;
  if(half){// drypp
    hi+=`<path d="M${f1(50-rb*.72)},${f1(B[1]+4)}q-1.4,4 0,5.4q1.4,-1.4 0,-5.4Z" fill="#a9d4f5"/><path d="M${f1(50+rm*.6)},${f1(Mid[1]+6)}q-1.2,3.4 0,4.6q1.2,-1.2 0,-4.6Z" fill="#a9d4f5"/>`;
  }
  const lean=pose.lean||0,tr=lean?`rotate(${f1(lean*.5)} 50 96)`:'';
  return {lo:tr?`<g transform="${tr}">${lo}</g>`:lo,hi:tr?`<g transform="${tr}">${hi}</g>`:hi,ov:'',deco:{}};
}
// skygge på bakken: shadowK (0..1) krymper den mykt (hopp), shadow:false skjuler den
function shadowSvg(o,rx,ry){
  if(o.shadow===false)return '';
  const k=o.shadowK??1;if(k<=.02)return '';
  const e=(m,op)=>`<ellipse cx="50" cy="97.4" rx="${f1(rx*k*m)}" ry="${f1(ry*(.4+.6*k)*m)}" fill="#1a1024" opacity="${f1(op*(.35+.65*k)*100)/100}"/>`;
  return LOD?e(1.04,.18)+e(.84,.2):e(1.12,.13)+e(.98,.14)+e(.8,.16);
}
// Samle lagene. Delt (parts): {lo: skygge+bein, hi: kropp+hode} – brettet puster med hi-laget alene.
function assemble(tr,lo,hi,parts){
  const g=s=>`<g${tr?` transform="${tr}"`:''}>${s}</g>`;
  return parts?{lo:g(lo),hi:g(hi)}:g(lo+hi);
}
export function fig(color,pose={},seed=0,look={}){return live(()=>drawFront(color,pose||{},seed,look||{},look&&look.kind))}

// ───────────────────────── fra siden ─────────────────────────
// o: sw (gangfase -1..1), NH/FH (nær/fjern hånd), by, face, blink, lean, ly, shadow
// brystflaten i vinkel a2 (som i vendingen): S(u,y) -> {x, v}, edge(y) -> [venstre, høyre]
function bodySurf(a2,by){
  const ar=a2*D2R,ca=Math.cos(ar),sa=Math.sin(ar);
  const S=(u,y)=>{const r=ringAt(y-by),ps=Math.asin(Math.max(-1,Math.min(1,u/r[1])));const Z=r[3]+r[2]*Math.cos(ps);return {x:50+u*ca+Z*sa,v:Math.cos(ps+ar)}};
  const edge=y=>{const r=ringAt(y-by);const h=Math.sqrt((r[1]*ca)**2+(r[2]*sa)**2),c=50+r[3]*sa;return [c-h,c+h]};
  return {S,edge};
}
function drawSide(ci,o={},seed=0,look={},kind){const f0=FL;const c0=CH;CH=chFor(look,kind,o);FL=o.__flip?-1:1;try{return drawSide0(ci,o,seed,look,kind)}finally{FL=f0;CH=c0}}
function drawSide0(ci,o={},seed=0,look={},kind){
  const HD=look.hood||'bear',R3=figReady(HD),sk=seed%5;
  const D=dress(look,kind,o.__acc&&o.__acc.guard);
  const p=dressPal(pal(ci,seed),D),{col,dk,dk2,mid,lt,skin,hair}=p,sm=!!look.small;
  const by=o.by||0,sw=o.sw||0,face=o.face||'smile';
  const HIP=[50,72+by],SH=[52,46+by],SHF=[49,47+by];
  const NF=o.NF||[50+sw*11,95-Math.max(0,sw)*5],FF=o.FF||[50-sw*11,95-Math.max(0,-sw)*5];
  const NH=o.NH||[52-sw*13,72+by],FH=o.FH||[50+sw*13,71+by];
  const shoe=(q,c)=>R3?at3('rig.shoe'+(D.gold?'g':'')+'.'+aTag(90),q[0]-50,q[1]-95,CH.ft,CH.ft,50,98)+(D.r==='skates'?skate(q,1,true,8):''):`<ellipse cx="${f1(q[0]+3)}" cy="${f1(q[1])}" rx="8" ry="4" fill="${D.gold?(c==='#d6d0c5'?'#d9ad22':SHOE_GOLD.fill):c}"/><path d="M${f1(q[0]-5)},${f1(q[1]+2)}h16" stroke="${D.gold?'#fffaf0':'#2a1d2e'}" stroke-width="2" stroke-linecap="round"/>`+(D.r==='skates'?skate(q,1,true,8):'');
  const line=(a,b,c,w)=>`<path d="M${P(a)}L${P(b)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  const aw=kind==='bearer'?2.4:0;
  const hy=29+by,fy=31.5+by,ly=o.ly||0;
  const closed=o.blink||face==='blink'||face==='sleep'||face==='yawn';
  const eye=face==='sleep'?`<path d="M60.6,${f1(fy-1)}q1.9,1.8 3.8,0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
    :closed?`<path d="M60.8,${f1(fy-1.5)}q1.7,.6 3.4,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    :face==='content'||face==='wee'?`<path d="M60.6,${f1(fy-1)}q2,-2.6 4,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    :`<ellipse cx="62.6" cy="${f1(fy-1.5+ly)}" rx="1.8" ry="2.4" fill="${INK}"/><circle cx="63.2" cy="${f1(fy-2.4+ly)}" r=".6" fill="#fff"/>`;
  const brow=face==='stubborn'||face==='grumpy'?`<path d="M59.4,${f1(fy-7)}l5.4,2" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`:'';
  const mouth=face==='wee'||face==='yawn'?`<path d="M60.2,${f1(fy+3.4)}q3.4,5.6 6.8,-.6z" fill="${MOUTH}"/>`
    :face==='happy'||face==='open'?`<path d="M60.5,${f1(fy+4)}q3,4 6,-.5z" fill="${MOUTH}"/>`
    :face==='sleep'?`<ellipse cx="63.4" cy="${f1(fy+5)}" rx="1.2" ry="1.5" fill="${MOUTH}"/>`
    :face==='stubborn'||face==='grumpy'||face==='strain'?`<path d="M61,${f1(fy+5)}q2.6,-1 5.2,0" stroke="${LINE}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    :`<path d="M61,${f1(fy+4.5)}q2.6,2.4 5.2,-.4" stroke="${LINE}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  // hetta fra samme 3D-modell som vendingen (o.__flip: figuren vender mot venstre og speiles etterpå)
  const hood=R3?{back:'',front:hoodTop3(HD,90,63,49,hy,p,o,kind==='conductor'||D.hat)}:hood3D(HD,0,1,49,hy,p,{...o,noHorn:kind==='conductor'||D.hat},!!o.__flip);
  const acc=o.__acc||null;
  const tr=[o.lean?`rotate(${f1(o.lean)} 50 96)`:'',o.rot?`rotate(${f1(o.rot[0])} ${f1(o.rot[1])} ${f1(o.rot[2])})`:''].join(' ').trim();
  let backSpikes='';
  if(hood.body)for(const y of [47,55.5,64])backSpikes+=`<path d="M41.2,${f1(y-3.4+by)}L35.4,${f1(y+by)}L40.4,${f1(y+3.4+by)}Z" fill="${hood.body}" stroke="${hood.body}" stroke-width="2" stroke-linejoin="round"/>`;
  let bodyDeco='';
  if(kind==='postman')bodyDeco=satchelSide(by);
  if(kind==='acrobat')bodyDeco=WB('wear.sash',90,by)||`<path d="M44,${f1(41+by)}L50,${f1(39.4+by)}L61.4,${f1(66+by)}L57,${f1(72+by)}Z" fill="#fffaf0" opacity=".95"/>${star(50,48+by,2.8,HONEY)}${star(55.4,59+by,2.8,HONEY)}`;
  let neckDeco=kind==='circus'?collar(53,47.4+by,20,90,by):'';
  let sd={pre:''},held=null,twin='';
  if(D.body){const bs=bodySurf(90,by);sd=dressBody(D,ci,p,by,90,bs.S,bs.edge,49,hy);neckDeco+=sd.neck;
    if(D.r==='twins')twin=twinSvg(ci,seed,look,'side',90,by);
    held=heldItem(D.r,NH,skin,handFree(NH),D)}
  const rh=D.head?rareHead(D,{hc:49,hy,fy,a2:90},p,o):{back:'',front:''};
  let topDeco=held?held.post:'';
  if(kind==='conductor')topDeco+=baton(NH,[13,-12]);
  if(kind==='acrobat')topDeco+=ring(NH);
  if(acc&&acc.umb)topDeco+=`<g transform="translate(50,${f1(UY()+by*.8)}) rotate(3)">${canopy(p,o.umbSpin||0)}</g>`;
  const lo=`${shadowSvg(o,16,3)}${D.back?capeSvg(90,by,D):''}
  ${R3?leg3(ci,HIP,[FF[0],FF[1]],.8):line(HIP,FF,dk2,11)}${shoe(FF,'#d6d0c5')}
  ${R3?tube3(sleeve(`M${P(SHF)}L${P(FH)}`),CH.aw+aw,ramp(colOf(ci),0,.9))+at3('rig.hand.'+sk,FH[0]-50,FH[1]-50,CH.hd):`${line(SHF,FH,dk2,12.5+aw)}${line(SHF,FH,mid,8.5+aw)}<circle cx="${f1(FH[0])}" cy="${f1(FH[1])}" r="4.6" fill="${skin}"/>`}
  ${kind==='acrobat'?ring(FH):''}
  ${R3?leg3(ci,HIP,NF):line(HIP,NF,dk,11)}${shoe(NF,'#f4f0e8')}`;
  const hi=`${twin}${held?held.pre:''}${acc&&acc.trav?packSide(by):''}${backSpikes}
  ${R3?at3(`h${HD}.b.${SI(ci)}.${aTag(90)}`,0,by,CH.bx,1):`<path d="M42,${f1(42+by)}Q52,${f1(36+by)} 60,${f1(43+by)}Q64.5,${f1(58+by)} 60.5,${f1(73+by)}Q50,${f1(79+by)} 41,${f1(73+by)}Q37,${f1(58+by)} 42,${f1(42+by)}Z" fill="${col}"/>
  <path d="M42,${f1(42+by)}Q38,${f1(58+by)} 41,${f1(73+by)}Q45,${f1(76+by)} 47,${f1(76+by)}Q43,${f1(58+by)} 46,${f1(41+by)}Z" fill="${dk}" opacity=".45"/>
  ${(tail3D(look.hood||'bear',0,1,by,p)||{svg:''}).svg}
  ${sm?'':`<rect x="53.6" y="${f1(61+by)}" width="8.8" height="8" rx="4" fill="${dk}" opacity=".45"/>`}`}
  ${D.r==='baby'||D.cb?'':bellyMark(ci,61+CH.sx*.8,CH.mk+by,dk,.3,false,sm)}
  ${bodyDeco}${sd.pre}${acc&&acc.guard?guardSide(by):''}
  ${acc&&acc.trav?wHas('wearx.pack.0')?packStraps(by,90):`<path d="M46.4,${f1(43.4+by)}Q48.6,${f1(52+by)} 47.6,${f1(62+by)}" stroke="${PACKD}" stroke-width="3" fill="none" stroke-linecap="round"/>`:''}
  ${R3?tube3(sleeve(`M${P(SH)}L${P(NH)}`),CH.aw+aw,ramp(colOf(ci)))+at3('rig.hand.'+sk,NH[0]-50,NH[1]-50,CH.hd):`${line(SH,NH,dk,12.5+aw)}${line(SH,NH,col,9+aw)}<circle cx="${f1(NH[0])}" cy="${f1(NH[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>`}
  ${acc&&acc.umb?umbShaft(51.2,13.2+UY()+by*.8,NH)+handDot(NH,skin):''}
  ${R3?neck3(50,hy,dk):''}<g${headTr(o,50,hy,sm)}>
  ${hood.back}${rh.back}
  ${R3?head3(ci,seed,HD,90,49,hy,p,o,D):`<circle cx="49" cy="${f1(hy)}" r="17" fill="${col}"/>
  ${crescent(49,hy,17,3.8,-1,dk,.3)}
  <path d="M34,${f1(hy-5)}a17,17 0 0 1 18,-11.5" stroke="${lt}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
  <ellipse cx="58.5" cy="${f1(fy)}" rx="9.6" ry="11.6" fill="${dk}"/>
  <ellipse cx="59.6" cy="${f1(fy+.5)}" rx="8" ry="10.2" fill="${skin}"/>
  <path d="M52,${f1(fy-5)}q7,-7.5 15,-.5q-7,-2.5 -15,2.5z" fill="${hair}"/>
  <circle cx="58.5" cy="${f1(fy+3.4)}" r="2.2" fill="#ff7a8a" opacity=".45"/>
  ${eye}${brow}${mouth}`}${look.pip&&!o.face?pipFace(49,fy,1):''}
  ${kind==='bearer'?helmetSide(hy,p):''}
  ${acc&&acc.guard?capSide(hy):kind==='postman'?postCapSide(hy):look.pip?pipCap(49,hy,.97,90):(kind==='conductor'||D.hat)&&look.hood==='unicorn'?'':hood.front}
  ${kind==='conductor'?topHat(48,hy-14,-12,p,90,49,hy):''}${rh.front}${(()=>{const w=winterWear(look,kind,D,o.__acc&&o.__acc.guard,seed,look.hood);return w==='beanie'?beanieSvg(49,hy,p,0,1):w==='muff'?muffSvg(48,hy,p,0,1):''})()}
  </g>${neckDeco}${acc&&acc.guard?(WB('wear.lan',90,by)||whistleG(55,51+by,80)):''}
  ${D.scarf||sm||R3?'':`<path d="M57,${f1(44+by)}l.8,7" stroke="#fffc" stroke-width="1.3" stroke-linecap="round"/><circle cx="57.9" cy="${f1(51.5+by)}" r="1.4" fill="#fff"/>`}
  ${topDeco}${D.cb&&D.r!=='baby'?bellyMark(ci,52,58+by,dk,.8,true):''}`;   // fargeblind: symbolet øverst (armer, kappe og merke dekker det aldri)
  return assemble(tr,lo,hi,o.__parts);
}
export function figSide(color,pose={},seed=0,look={}){return live(()=>drawSide(color,pose||{},seed,look||{},look&&look.kind))}

// ───────────────────────── hetta i 3D ─────────────────────────
// Ører, horn, froskeøyne og manke er punkter rundt hodet (X til siden, Y ned, Z fram sett forfra) som projiseres for
// vinkelen (ca = cos, sa = sin). k: litt skrå projeksjon («jukse-3/4») så begge ørene vises fra siden: det fjerne øret
// skyves fram, det nære bakover (froskeøynene motsatt). Fjerne deler blir litt mindre og mørkere.
// flip: speilvendt anatomi (sidevisningen mot venstre tegnes mot høyre og speiles etterpå).
function hood3D(id,ca,sa,hcx,hy,p,o,flip){
  const {col,dk,pale}=p,fx=flip?-1:1,closed=o.blink||o.face==='blink'||o.face==='sleep';
  const pt=(X,Y,Z,k=.6)=>{X*=fx;const d=Z*ca-X*sa;return {x:hcx+X*ca+Z*sa-k*d*sa,y:hy+Y,d}};
  const far=d=>clamp01((-d-2)/9);
  const tint=(c,d)=>{const f=far(d);return f>.02?shade(c,1-.42*f):c};
  const sz=d=>1+Math.min(0,d)*.014;
  // hvor mye en flate med normal (nX,nZ) vender mot oss, og normalens retning på skjermen
  const face=(nX,nZ)=>{nX*=fx;return {v:nZ*ca-nX*sa,x:nX*ca+nZ*sa}};
  const tri=(V,fill,sw)=>`<path d="M${V.map(q=>P([q.x,q.y])).join('L')}Z" fill="${fill}"${sw?` stroke="${fill}" stroke-width="${sw}" stroke-linejoin="round"`:''}/>`;
  let back='',front='',body;
  switch(id){
    case 'bunny':{
      const ears=[-1,1].map(s=>{
        const pts=s<0?[[-8,-13,-5],[-9.2,-21.5,-8.2],[-11,-30,-11]]:[[8,-13,-5],[9.2,-26,-8],[17.4,-19.5,-9]];
        return {s,P:pts.map(([X,Y,Z])=>pt(X,Y,Z))}}).sort((a,b)=>a.P[1].d-b.P[1].d);
      for(const {s,P:Q} of ears){
        const f=face(s*.3,.95),w=(.75+.25*Math.abs(f.v))*sz(Q[1].d);
        const d=`M${P([Q[0].x,Q[0].y-4.4])}L${P([Q[1].x,Q[1].y])}L${P([Q[2].x,Q[2].y])}`;
        back+=`<path d="${d}" stroke="${tint(col,Q[1].d)}" stroke-width="${f1(9.8*w)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
        if(f.v>.05){const ox=f.x*.8,end=s<0?lerpP([Q[1].x,Q[1].y],[Q[2].x,Q[2].y],.55):[Q[1].x,Q[1].y+.6];
          back+=`<path d="M${P([Q[0].x+ox,Q[0].y-6.2])}L${P([Q[1].x+ox,Q[1].y+(s<0?0:1.6)])}${s<0?`L${P([end[0]+ox,end[1]])}`:''}" stroke="#ffb3c4" stroke-width="${f1(4.4*w*Math.min(1,.4+f.v))}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${f1(.85*Math.min(1,f.v*3))}"/>`}
      }
      break}
    case 'cat': case 'unicorn':{
      const uni=id==='unicorn';
      if(uni)for(const [X,Y,Z,r,c] of [[-15.2,-8.5,-4.5,4.8,'#ff9ec7'],[-17.2,-.5,-6.1,4.5,'#c9a3ff'],[-16.4,7.4,-5.6,4.1,'#8fe3c8']]){
        const q=pt(X,Y,Z);back+=`<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r*sz(q.d))}" fill="${tint(c,q.d)}"/>`}
      const OUT=uni?[[15.5,-7,-2.5],[14.6,-19,-2],[7,-14.5,0]]:[[16.4,-5.5,-3.1],[15.2,-23,-3.75],[4,-15.8,-2]];
      const IN=uni?[[13.6,-10,-1.8],[13.2,-16.4,-1.4],[9.6,-14,-.4]]:[[14,-9.5,-2.4],[13.6,-19.2,-2.9],[7.6,-15,-1.4]];
      const ears=[-1,1].map(s=>({s,O:OUT.map(([X,Y,Z])=>pt(s*X,Y,Z)),I:IN.map(([X,Y,Z])=>pt(s*X,Y,Z))})).sort((a,b)=>a.O[1].d-b.O[1].d);
      for(const {s,O,I} of ears){
        back+=tri(O,tint(col,O[1].d),uni?2.6:3);
        const f=face(s*.5,.87);
        if(f.v>.05){const c=uni?pale:'#ffb3c4',op=Math.min(1,f.v*2.5)*(uni?1:.8);
          back+=`<g opacity="${f1(op*100)/100}">${tri(I.map(q=>({x:q.x+f.x*.5,y:q.y})),c,uni?0:1.4)}</g>`}
      }
      if(uni&&!(o.noHorn)){
        const b=pt(0,-14.5,7.2,0),t=pt(0,-31,14.8,0),ux=t.x-b.x,uy=t.y-b.y,L=Math.hypot(ux,uy)||1,nx=-uy/L*4.4,ny=ux/L*4.4;
        const at=(k,w)=>[b.x+ux*k,b.y+uy*k,nx*w,ny*w];
        let st='';for(const [k,w] of [[.2,.68],[.47,.42],[.72,.2]]){const [x,y,dx,dy]=at(k,w);st+=`M${f1(x-dx)},${f1(y-dy)}L${f1(x+dx)},${f1(y+dy-1.6*w)}`}
        const horn=`<path d="M${f1(b.x-nx)},${f1(b.y-ny)}L${f1(t.x)},${f1(t.y)}L${f1(b.x+nx)},${f1(b.y+ny)}Q${f1(b.x-ux/L*2)},${f1(b.y-uy/L*2)} ${f1(b.x-nx)},${f1(b.y-ny)}Z" fill="#ffe38a" stroke="#e0a92a" stroke-width="1.1" stroke-linejoin="round"/><path d="${st}" stroke="#e0a92a" stroke-width="1.1" stroke-linecap="round"/>`;
        if(b.d>-2)front+=horn;else back+=horn;
      }
      break}
    case 'frog':{
      const eyes=[-1,1].map(s=>({s,q:pt(s*8.6,-15.6,.5,-.6)})).sort((a,b)=>a.q.d-b.q.d);
      for(const {s,q} of eyes){
        const r=6.6*sz(q.d),f=face(s*.35,.94);
        let e=`<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r)}" fill="${tint(col,q.d)}"/>`;
        if(f.v>.08){const rx=4.5*(.6+.4*f.v)*sz(q.d),ry=4.5*sz(q.d),cx=q.x+f.x*1.4,cy=q.y-.4;
          e+=`<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#fff"/>`;
          if(closed)e+=`<path d="M${f1(cx-rx)},${f1(cy-.2)}A${f1(rx)},${f1(ry)} 0 0 1 ${f1(cx+rx)},${f1(cy-.2)}Z" fill="${col}"/><path d="M${f1(cx-rx+.4)},${f1(cy)}h${f1(2*rx-.8)}" stroke="${dk}" stroke-width="1.3" stroke-linecap="round"/>`;
          else{const px=cx+f.x*1.3+(o.lx||0)*.7*f.v,py=cy+.2+(o.ly||0)*.7;
            e+=`<circle cx="${f1(px)}" cy="${f1(py)}" r="2.3" fill="${INK}"/><circle cx="${f1(px+.8)}" cy="${f1(py-.9)}" r=".7" fill="#fff"/>`}}
        if(q.d>-4)front+=e;else back+=e;
      }
      break}
    case 'dino':{
      // kammen: vifte rundt hetta forfra/bakfra, langs issen og nakken fra siden
      const sp=mix(col,'#ffffff',.5),w=Math.abs(sa),m=sa<0;
      const FR=[[-152,3.8],[-124,5.6],[-90,7],[-56,5.6],[-28,3.8]],SD=[[-216,4],[-188,5.4],[-158,6.6],[-128,7],[-98,5.6]];
      for(let i=0;i<5;i++){
        let a=lerp(FR[i][0],SD[i][0],w);const z=lerp(FR[i][1],SD[i][1],w);if(m)a=180-a;
        const r=a*Math.PI/180,ww=.2,R=16.2;
        const b1=[hcx+R*Math.cos(r-ww),hy+R*Math.sin(r-ww)],b2=[hcx+R*Math.cos(r+ww),hy+R*Math.sin(r+ww)],tp=[hcx+(R+z+1)*Math.cos(r),hy+(R+z+1)*Math.sin(r)];
        back+=`<path d="M${P(b1)}L${P(tp)}L${P(b2)}Z" fill="${sp}" stroke="${sp}" stroke-width="2.2" stroke-linejoin="round"/>`;
      }
      body=sp;break}
    default:{ // bjørn
      const ears=[-1,1].map(s=>({s,q:pt(s*11,-13,-1.5)})).sort((a,b)=>a.q.d-b.q.d);
      for(const {s,q} of ears){
        back+=`<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(5.2*sz(q.d))}" fill="${tint(col,q.d)}"/>`;
        const f=face(s*.45,.89);
        if(f.v>.04)back+=`<ellipse cx="${f1(q.x+f.x*1.1)}" cy="${f1(q.y)}" rx="${f1(2.5*Math.min(1,.45+f.v))}" ry="2.5" fill="${dk}"${f.v<.33?` opacity="${f1(f.v*3)}"`:''}/>`;
      }
    }
  }
  return {back,front,body};
}

// ───────────────────────── hele runden (vending) ─────────────────────────
// Figuren er en kropp med dybde, tegnet flatt. Vinkel a (grader): 0 forfra, 90 mot høyre, 180 bakfra, 270 mot venstre.
// Lokalt: X til siden (som forfra), Y ned, Z fram. Skjerm-x = 50 + X·cos a + Z·sin a, dybde = Z·cos a − X·sin a.
// Kroppen er ellipser i høyder (bredde W, dybde D) – silhuetten, skyggesida og brystmerket regnes fra dem; ansiktet glir
// rundt hodet og forsvinner rundt kanten; lemmer bak kroppen tegnes bak og mørkere. Posen er en vanlig frontpose
// (LH RH LF RF by face lx ly straight tilt …) + valgfritt LHz/RHz/LFz/RFz (dybde) og swing (grader: hendene henger etter
// i en piruett). Vinkelen kvantiseres (turnQ, 16 trinn) – tegningene kan da gjenbrukes.
const D2R=Math.PI/180,TURN_STEP=22.5;
const clamp01=v=>v<0?0:v>1?1:v;
export const turnQ=a=>{a=((+a||0)%360+360)%360;const q=Math.round(a/TURN_STEP)*TURN_STEP;return q>=360?0:q};
const RINGS=[[42,12,9.2,1],[50,13.1,11.2,.9],[58,14.1,11.6,.8],[66,15.1,11.1,.8],[70,15.6,10,.8]];
function ringAt(y){
  if(y<=RINGS[0][0])return RINGS[0];
  for(let i=1;i<RINGS.length;i++){const a=RINGS[i-1],b=RINGS[i];if(y<=b[0]){const k=(y-a[0])/(b[0]-a[0]);return a.map((v,j)=>lerp(v,b[j],k))}}
  return RINGS[RINGS.length-1];
}
// glatt kurve gjennom punktene (Catmull-Rom → kubisk Bézier), fortsetter fra pts[0]
function crPath(pts){let s='';
  for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;
    s+=`C${f1(p1[0]+(p2[0]-p0[0])/6)},${f1(p1[1]+(p2[1]-p0[1])/6)} ${f1(p2[0]-(p3[0]-p1[0])/6)},${f1(p2[1]-(p3[1]-p1[1])/6)} ${P(p2)}`}
  return s}
// halvmåne langs kanten av en sirkel (skyggesida på hetta): s = +1 høyre, -1 venstre, d = tykkelse
function crescent(cx,cy,r,d,s,fill,op){
  if(d<.15)return '';const xi=cx-s*d/2,h=Math.sqrt(r*r-d*d/4);
  return `<path d="M${f1(xi)},${f1(cy-h)}A${r},${r} 0 1 ${s>0?1:0} ${f1(xi)},${f1(cy+h)}A${r},${r} 0 0 ${s>0?0:1} ${f1(xi)},${f1(cy-h)}Z" fill="${fill}" opacity="${f1(op*100)/100}"/>`}

// Hale bak på drakta (bjørn: dusk, kanin: pompong, katt: krøllet hale, enhjørning: regnbuedusk). dep<-1: bak kroppen.
function tail3D(id,ca,sa,by,p){
  const pr=(X,Y,Z)=>[50+X*ca+Z*sa,Y+by],dep=-11*ca;let s='';
  switch(id){
    case 'bear':{const [x,y]=pr(0,66,-12);s=`<circle cx="${f1(x)}" cy="${f1(y)}" r="3.9" fill="${p.col}"/><path d="M${f1(x-3.2)},${f1(y+1.6)}a3.9,3.9 0 0 0 6.4,0" stroke="${p.dk}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".7"/>`;break}
    case 'bunny':{const [x,y]=pr(0,65,-12.6);s=`<circle cx="${f1(x)}" cy="${f1(y)}" r="4.9" fill="#fffaf0" stroke="#2a1d2e" stroke-opacity=".22" stroke-width="1"/><circle cx="${f1(x-1.4)}" cy="${f1(y-1.5)}" r="1.5" fill="#fff"/>`;break}
    case 'cat':{const q=[pr(0,68,-10),pr(0,63.5,-16),pr(.6,56,-18.4),pr(3,50.6,-16.4)],d=`M${P(q[0])}C${P(q[1])} ${P(q[2])} ${P(q[3])}`;
      s=`<path d="${d}" stroke="${p.dk}" stroke-width="6.4" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${p.col}" stroke-width="4" fill="none" stroke-linecap="round"/>`;break}
    case 'unicorn':{for(const [X,Y,c] of [[-2.4,64.6,'#ff9ec7'],[2.4,64.6,'#8fe3c8'],[0,62.4,'#c9a3ff']]){const [x,y]=pr(X,Y,-12.6);s+=`<circle cx="${f1(x)}" cy="${f1(y)}" r="3" fill="${c}"/>`}break}
    default:return null;
  }
  return {svg:s,behind:dep<-1};
}
function drawTurn(ci,o={},seed=0,look={},kind,ang){const c0=CH;CH=chFor(look,kind,o);try{return drawTurn0(ci,o,seed,look,kind,ang)}finally{CH=c0}}
function drawTurn0(ci,o={},seed=0,look={},kind,ang){
  const D=dress(look,kind,o.__acc&&o.__acc.guard);
  const p=dressPal(pal(ci,seed),D),{col,dk,lt,skin,hair}=p,sm=!!look.small;
  const HD=look.hood||'bear',R3=figReady(HD),sk=seed%5;
  let an=((ang%360)+360)%360;const a2=an>180?an-360:an,t=Math.abs(a2),dsg=a2<0?-1:1;
  const ar=an*D2R,ca=Math.cos(ar),sa=Math.sin(ar),as=Math.abs(sa);
  const by=o.by||0,hx=o.hx??50;
  const proj=(X,Z)=>50+X*ca+Z*sa,depth=(X,Z)=>Z*ca-X*sa;
  const farK=d=>clamp01((-d-2)/8);
  const hcx=50-sa+(hx-50)*ca,hy=29+by,fy=31.5+by;
  const aw=o.armW||(kind==='bearer'?2.6:0);
  // ── kropp ──
  const rings=RINGS.map(([y,W,D,Zc])=>({y:y+by,h:Math.sqrt((W*ca)**2+(D*sa)**2),c:50+Zc*sa}));
  const R=rings.map(r=>[r.c+r.h,r.y]),L=rings.map(r=>[r.c-r.h,r.y]),top=rings[0],bot=rings[rings.length-1];
  const bodyD=`M${P(L[0])}Q${f1(top.c)},${f1(37+by)} ${P(R[0])}${crPath(R)}Q${f1(bot.c)},${f1(80.5+by)} ${P(L[L.length-1])}${crPath(L.slice().reverse())}Z`;
  // skyggesida: høyre forfra (som før), ryggen fra siden, venstre bakfra
  const wL=an<=90?smooth(an/90):an<=180?1:an<=270?1-smooth((an-180)/90):0,wR=1-wL;
  const band=(s,w)=>{if(w<.03)return '';const E=s>0?R:L,I=E.map((q,i)=>[q[0]-s*rings[i].h*.56,q[1]]);
    return `<path d="M${P(E[0])}${crPath(E)}L${P(I[I.length-1])}${crPath(I.slice().reverse())}Z" fill="${dk}" opacity="${f1((.35+.1*as)*w*100)/100}"/>`};
  const edgeAt=y=>{const r=ringAt(y-by);const h=Math.sqrt((r[1]*ca)**2+(r[2]*sa)**2),c=50+r[3]*sa;return [c-h,c+h]};
  // punkt på brystet (frontens x-avstand u fra midten i høyde y) -> skjerm-x og om det synes
  const surf=(u,y)=>{const r=ringAt(y-by),ps=Math.asin(Math.max(-1,Math.min(1,u/r[1])));const Z=r[3]+r[2]*Math.cos(ps);
    return {x:proj(u,Z),v:Math.cos(ps+ar)}};
  const clampVis=(q,y)=>{if(q.v>0)return q.x;const [l,r]=edgeAt(y);return Math.abs(q.x-l)<Math.abs(q.x-r)?l:r};
  let chest='';
  const zipV=ca;
  if(zipV>.2&&!sm&&!R3){const a=surf(0,45+by),b=surf(0,60+by);chest+=`<path d="M${f1(a.x)},${f1(45+by)}L${f1(b.x)},${f1(60+by)}" stroke="${dk}" stroke-width="1.4"${zipV<.6?` opacity="${f1((zipV-.2)/.4)}"`:''}/>`}
  {const pl=surf(-9,65+by),pr=surf(9,65+by);
    if(!sm&&!R3&&(pl.v>0||pr.v>0)){const x1=clampVis(pl,65+by),x2=clampVis(pr,65+by),w=x2-x1;
      if(w>1.2)chest+=`<rect x="${f1(x1)}" y="${f1(61+by)}" width="${f1(w)}" height="8" rx="${f1(Math.min(4,w/2))}" fill="${dk}" opacity=".45"/>`}}
  {const e=surf(0,56+by);
    if(e.v>-.02){const k=Math.max(.3,e.v),rx=(sm?7:4.5)*k,[l,r]=edgeAt(56+by),cx=Math.max(l+rx*.95,Math.min(r-rx*.95,e.x*CH.bx+50*(1-CH.bx))),cy=(R3?CH.mk:sm?60:56)+by;
      if(D.r!=='baby')chest+=bellyMark(ci,cx,cy,dk,k,D.cb,sm)}
    // fargeblind: symbolet også på ryggen (bakfra og skrått bakfra), så fargen alltid kan leses
    else if(D.cb&&D.r!=='baby'){const r=ringAt(56),Zb=r[3]-r[2]+.6,k=Math.max(.3,-e.v),bx=proj(0,Zb),[l,rr]=edgeAt(56+by),rx=9*k,cx=Math.max(l+rx,Math.min(rr-rx,bx));
      chest+=bellyMark(ci,cx,56+by,dk,k,true)}}
  const sash3=kind==='acrobat'?WB('wear.sash',a2,by):'';chest+=sash3;
  if(kind==='postman'&&wHas('wear.bag.0'))chest+=WB('wear.bag',a2,by);
  if(o.__acc&&o.__acc.guard&&wHas('wear.vest.0'))chest+=WB('wear.vest',a2,by)+WB('wear.lan',a2,by);
  if(o.__acc&&o.__acc.trav&&wHas('wearx.pack.0'))chest+=WB('wearx.pack',a2,by);
  if(kind==='acrobat'&&!sash3){
    const pts=[[38.6,45.5],[43.4,41.4],[65,62.6],[65.6,68.6]].map(([x,y])=>{const q=surf(x-50,y+by);return {x:clampVis(q,y+by),y:y+by,v:q.v}});
    if(pts.some(q=>q.v>0))chest+=`<path d="M${pts.map(q=>P([q.x,q.y])).join('L')}Z" fill="#fffaf0" opacity=".95"/>`;
    for(const [x,y,r] of [[46.4,48.4,3.1],[53.6,55.4,3.1],[60.6,62.2,2.8]]){const q=surf(x-50,y+by);if(q.v>.1)chest+=`<g transform="translate(${f1(q.x)} 0) scale(${f1(q.v)} 1)">${star(0,y+by,r,HONEY)}</g>`}
  }
  const hl=ca>0&&!sm&&!R3?`<path d="M${P([L[0][0]+1.8,45+by])}Q${f1(lerp(L[1][0],L[2][0],.5)+1.6)},${f1(56+by)} ${P([L[3][0]+3,66+by])}" stroke="${lt}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="${f1(.45*ca*ca*100)/100}"/>`:'';
  // dino: pigger nedover ryggen
  let spikesB='',spikesF='';
  if(!R3&&HD==='dino'){const sp=mix(col,'#ffffff',.5);
    for(const y0 of [47,55.5,64]){const r=ringAt(y0),Zb=r[3]-r[2]+.6,bx=proj(0,Zb),y=y0+by,d=Zb*ca,ac=Math.abs(ca);
      const s=`<path d="M${f1(bx-3.4*ac)},${f1(y-3.4*as)}L${f1(bx-6*sa)},${f1(y-2.5*Math.max(0,-ca))}L${f1(bx+3.4*ac)},${f1(y+3.4*as)}Z" fill="${sp}" stroke="${sp}" stroke-width="2" stroke-linejoin="round"/>`;
      if(d<0)spikesB+=s;else spikesF+=s}}
  // ── armer og bein ──
  const sw=(o.swing||0)*D2R;
  const p3=(H,zk)=>{let X=H[0]-50,Z=o[zk]||0;if(sw){const r=Math.hypot(X,Z),q=Math.atan2(X,Z)-sw;X=r*Math.sin(q);Z=r*Math.cos(q)}return [X,H[1],Z]};
  const LH=o.LH||[37,74+by],RH=o.RH||[63,74+by],LF=o.LF||[43,95],RF=o.RF||[57,95];
  const arms=[-1,1].map(s=>{
    const S=[s*10,47+by,1],H=p3(s<0?LH:RH,s<0?'LHz':'RHz'),Sp=[proj(S[0],S[2]),S[1]],Hp=[proj(H[0],H[2]),H[1]];
    const d3=Math.hypot(H[0]-S[0],H[1]-S[1],H[2]-S[2]),L2=31*(d3>.01?dist(Sp,Hp)/d3:1);
    const bs=Math.sign(s*.7*ca-.7*sa)||s,d=limb(Sp,Hp,L2,bs,0,o.straight,1.6);
    const dep=depth((S[0]+H[0])/2,(S[2]+H[2])/2),f=farK(dep);
    const svg=R3?tube3(sleeve(d),CH.aw+aw,ramp(colOf(ci),0,f))+at3('rig.hand.'+sk,Hp[0]-50,Hp[1]-50,CH.hd)+(kind==='acrobat'?ring(Hp):''):`<path d="${d}" fill="none" stroke="${f>.01?shade(col,.68-.16*f):dk}" stroke-width="${f1(12.5+aw)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${f>.01?shade(col,1-.18*f):col}" stroke-width="${f1(9+aw)}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${f1(Hp[0])}" cy="${f1(Hp[1])}" r="${f1(4.8+aw*.3)}" fill="${f>.01?shade(skin,1-.1*f):skin}"/>`+(kind==='acrobat'?ring(Hp):'');
    return {s,dep,svg,Hp,behind:dep<-5.5,up:Hp[1]<36}});
  const legs=[-1,1].map(s=>{
    const F=s<0?LF:RF,X=F[0]-50,Z=o[s<0?'LFz':'RFz']||0,hip=[proj(s*5,0),72+by],ft=[proj(X,Z),F[1]];
    const dep=depth((s*5+X)/2,Z/2),f=farK(dep);
    const sx=proj(X+s*1.5,Z+3),rx=Math.sqrt((6.8*ca)**2+(8*sa)**2),ry=4.2-.2*as;
    const sc0=D.gold?SHOE_GOLD.fill:'#f4f0e8';
    let shoe=`<ellipse cx="${f1(sx)}" cy="${f1(F[1])}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${f>.01?mix(sc0,D.gold?'#b8860b':'#d6d0c5',Math.min(1,f*1.4)):sc0}"/><path d="M${f1(sx-rx+.3)},${f1(F[1]+1.6+.4*as)}h${f1(2*rx-.6)}" stroke="${D.gold?'#fffaf0':'#2a1d2e'}" stroke-width="2" stroke-linecap="round"/>`;
    if(D.r==='skates')shoe+=skate([sx,F[1]],0,false,rx,a2);
    if(ca>.05)shoe+=`<ellipse cx="${f1(proj(X-s*.7,Z+4))}" cy="${f1(F[1]-1.6)}" rx="${f1(2.2*Math.max(.4,ca))}" ry="1" fill="#fff" opacity="${f1(.9*Math.min(1,ca*1.6))}"/>`;
    if(ca<-.05){const hx2=proj(X+s*1.5,Z+3-6.6);shoe+=`<rect x="${f1(hx2-2.4*(.5+.5*-ca))}" y="${f1(F[1]-4.6)}" width="${f1(4.8*(.5+.5*-ca))}" height="4.4" rx="1.6" fill="${dk}" opacity="${f1(Math.min(1,-ca*1.6))}"/>`}
    if(R3)return {dep,svg:leg3(ci,hip,ft,f)+at3('rig.shoe'+(D.gold?'g':'')+'.'+aTag(an),proj(X+s*1.5*Math.abs(ca),Z)-50,F[1]-95,CH.ft,CH.ft,50,98)+(D.r==='skates'?skate([sx,F[1]],0,false,rx,a2):'')};
    return {dep,svg:`<path d="M${P(hip)}L${P(ft)}" stroke="${f>.01?shade(col,.68-.16*f):dk}" stroke-width="11" stroke-linecap="round" fill="none"/>${shoe}`}});
  const loItems=[...legs,...arms.filter(a=>a.behind)].sort((a,b)=>a.dep-b.dep);
  // ── hode ──
  const hood=R3?{back:'',front:hoodTop3(HD,an,headYaw(a2),hcx,hy,p,o,kind==='conductor'||D.hat)}:hood3D(HD,ca,sa,hcx,hy,p,{...o,noHorn:kind==='conductor'||D.hat},false);
  const rh=D.head?rareHead(D,{hc:hcx,hy,fy,a2},p,o):{back:'',front:''};
  let dbody={pre:'',neck:''},held=null,twin='';
  if(D.body){dbody=dressBody(D,ci,p,by,a2,surf,edgeAt,hcx,hy);
    if(D.r==='twins')twin=twinSvg(ci,seed,look,'turn',an,by);
    const ha=arms.find(a=>!a.behind&&a.s===1)||arms.find(a=>!a.behind);
    if(ha)held=heldItem(D.r,ha.Hp,skin,handFree(ha.Hp),D)}
  const capeBack=D.back&&ca<-.15;
  let face='';
  const st=Math.sin(Math.min(t,90)*D2R);
  let fL=0,fR=0,fv=1;
  if(t<=90){fL=-12.6+12.5*st;fR=12.6+6.5*st}
  else if(t<132){const b=(t-90)/42;fL=lerp(-.1,17.4,Math.pow(b,.8));fR=lerp(19.1,17.4,b)}
  else fv=0;
  if(!R3&&fv&&fR-fL>.6){
    let sL=fL+1.6+1.1*st,sR=fR-1.6+1.1*st;
    if(dsg<0){[fL,fR]=[-fR,-fL];[sL,sR]=[-sR,-sL]}
    const rcx=hcx+(fL+fR)/2,rrx=(fR-fL)/2,scx=hcx+(sL+sR)/2,srx=(sR-sL)/2;
    face+=`<ellipse cx="${f1(rcx)}" cy="${f1(fy)}" rx="${f1(rrx)}" ry="${f1(12-.4*st)}" fill="${dk}"/>`;
    if(srx>.4){
      face+=`<ellipse cx="${f1(scx)}" cy="${f1(fy+.6-.1*st)}" rx="${f1(srx)}" ry="${f1(10.6-.4*st)}" fill="${skin}"/>`;
      face+=`<path transform="translate(${f1(scx)} 0) scale(${f1(srx/11*100)/100} 1)" d="M-10.5,${f1(fy-4)}q4,-7 10.5,-6q6.5,-1 10.5,6q-5,-3.5 -10.5,-3q-5.5,-.5 -10.5,3z" fill="${hair}"/>`;
      // trekk som sitter på kula: øyne (±17°), kinn (±30°), munn (0°) – glir rundt og forsvinner bak kanten
      const at=(psi,Rr)=>{let az=psi+a2;if(az>180)az-=360;if(az<-180)az+=360;const c=Math.cos(az*D2R);return {x:hcx+Rr*Math.sin(az*D2R),c}};
      const fb=faceBits(0,fy,{...o,lx:0});
      for(const [psi,rr] of [[-30,0],[30,1]]){const q=at(psi,14);if(q.c>0)face+=`<ellipse cx="${f1(q.x)}" cy="${f1(fy+3.2)}" rx="${f1(2.3*(.4+.6*q.c))}" ry="2.3" fill="#ff7a8a" opacity=".45"/>`;void rr}
      const lx=(o.lx||0)*.7;
      for(const [psi,e,b,off] of [[-17,fb.eL,fb.bL,4.2],[17,fb.eR,fb.bR,-4.2]]){
        const q=at(psi,14.5);if(q.c<-.17)continue;
        const k=.55+.45*Math.max(0,q.c);
        face+=`<g transform="translate(${f1(q.x+lx*k)} 0) scale(${f1(k*100)/100} 1) translate(${off} 0)">${e}${b}</g>`}
      const m=at(0,14.6);
      if(m.c>-.1)face+=`<g transform="translate(${f1(m.x)} 0) scale(${f1((.5+.5*Math.max(0,m.c))*100)/100} 1)">${fb.mouth}</g>`;
    }
  }
  // bakfra: sømmen midt bak på hetta og skygge under hodet
  let seam='',neckSh='';
  {let az=a2+(a2>0?-180:180);const c=Math.cos(az*D2R);
    if(c>.05&&!R3){const s=Math.sin(az*D2R),rx=Math.abs(17*s),ex=hcx+17*s*.866,ey=hy+8.5;
      seam=rx<.4?`<path d="M${f1(hcx)},${f1(hy-17)}L${f1(ex)},${f1(ey)}"`:`<path d="M${f1(hcx)},${f1(hy-17)}A${f1(rx)},17 0 0 ${s>0?1:0} ${f1(ex)},${f1(ey)}"`;
      seam+=` stroke="${dk}" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="${f1(.5*c*100)/100}"/>`;
      neckSh=`<ellipse cx="${f1(hcx)}" cy="${f1(hy+15.5)}" rx="13.5" ry="4.6" fill="${dk}" opacity="${f1(.4*c*100)/100}"/>`}}
  let helmet='',hat='';
  if(kind==='bearer')helmet=W3('wear.lift',a2,hcx-50,hy-30.3);
  if(kind==='bearer'&&!helmet){
    const cx=hcx+1.2*sa,R0=18.6,pts=[];
    for(let i=0;i<=12;i++){const ph=i/12*Math.PI,Z=18*Math.cos(ph);if(Z*ca<-1.5)continue;pts.push([cx+Z*sa,hy-3-18*Math.sin(ph)])}
    helmet=`<path d="M${f1(cx-R0)},${f1(hy-3)}A${R0},${R0} 0 0 1 ${f1(cx+R0)},${f1(hy-3)}Z" fill="#fff4dc"/>`+
      (pts.length>1?`<path d="M${pts.map(P).join('L')}" stroke="${p.dk}" stroke-width="${f1(lerp(6.4,5.6,as))}" fill="none"/>`:'')+
      `<path d="M${f1(cx-14)},${f1(hy-13)}a15,15 0 0 1 8,-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/><rect x="${f1(cx-20+1.5*sa)}" y="${f1(hy-4.6)}" width="40" height="4.2" rx="2.1" fill="#e9d2a6"/>`;
  }
  if(kind==='conductor')hat+=topHat(hcx+1.5*ca-1*sa,hy-13.2-.8*as,-9*ca-12*sa,p,a2,hcx,hy);
  const head=`${R3?neck3(hcx,hy,dk):''}<g${headTr(o,hcx,hy,sm)}>
  ${hood.back}${rh.back}${neckSh}
  ${R3?head3(ci,seed,HD,an,hcx,hy,p,o,D):`<circle cx="${f1(hcx)}" cy="${f1(hy)}" r="17" fill="${col}"/>
  ${crescent(hcx,hy,17,3.8*as,sa>0?-1:1,dk,.3)}
  <path d="M${f1(hcx-15)},${f1(hy-6)}a17,17 0 0 1 22,-10" stroke="${lt}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
  ${face}${seam}`}${helmet}${kind==='postman'?postCapFront(hcx,hy,a2):o.__acc&&o.__acc.guard?capFront(hcx,hy,a2):look.pip?pipCap(hcx,hy,1,a2):(kind==='conductor'||D.hat)&&look.hood==='unicorn'?'':hood.front}${hat}${rh.front}${(()=>{const w=winterWear(look,kind,D,o.__acc&&o.__acc.guard,seed,look.hood);return w==='beanie'?beanieSvg(hcx,hy,p,ca,ca<0):w==='muff'?(Math.abs(ca)<.3?muffSvg(hcx,hy,p,0,1,a2):muffSvg(hcx,hy,p,ca,0,a2)):''})()}
  </g>`;
  // snorer (forfra) – to snorer som glir rundt halsen
  let strings='';
  if(!D.scarf&&!sm&&!R3)for(const [psi,s] of [[-35.5,-1],[35.5,1]]){let az=psi+a2;if(az>180)az-=360;if(az<-180)az+=360;const c=Math.cos(az*D2R);if(c<.05)continue;
    const x0=hcx+8.6*Math.sin(az*D2R),y0=hy+13+2*st,dx=s*Math.max(.3,c);
    strings+=`<path d="M${f1(x0)},${f1(y0)}l${f1(dx)},7" stroke="#fffc" stroke-width="1.3" stroke-linecap="round"${c<.4?` opacity="${f1(c/.4)}"`:''}/><circle cx="${f1(x0+dx*1.1)}" cy="${f1(y0+7.5)}" r="1.4" fill="#fff"${c<.4?` opacity="${f1(c/.4)}"`:''}/>`}
  // sirkuskrage rundt halsen
  let collarB='',collarF='';
  if(kind==='circus')collarF=WB('wear.collar',a2,by);
  if(kind==='circus'&&!collarF){const bs=[];
    for(let i=0;i<12;i++){const ps=(-90+i*30)*D2R,X=16*Math.sin(ps),Z=.8+11*Math.cos(ps),c=Math.cos(ps);
      bs.push({x:proj(X,Z),y:46.6+by+(c>0?c*4.6:0),d:depth(X,Z),i})}
    bs.sort((a,b)=>a.d-b.d);
    for(const b of bs){const s=`<circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="4.5" fill="${b.i%2?HONEY:'#fffaf0'}" stroke="#2a1d2e" stroke-opacity=".25" stroke-width=".9"/>`;if(b.d<-1)collarB+=s;else collarF+=s}}
  // tilbehør i hendene
  let topDeco='';
  if(kind==='conductor'){const a=as>.5&&sa>0?arms[0]:arms[1],H=a.Hp;topDeco+=baton(H,[13*ca+13*sa,H[1]<36?-15:-13])}
  if(kind)topDeco+=spBadge(kind,84,16);
  const tr=[o.lean?`rotate(${f1(o.lean)} 50 96)`:'',o.rot?`rotate(${f1(o.rot[0])} ${f1(o.rot[1])} ${f1(o.rot[2])})`:''].join(' ').trim();
  const lo=`${shadowSvg(o,17-as,3.2-.2*as)}${D.back&&!capeBack?capeSvg(a2,by,D):''}${loItems.map(x=>x.svg).join('')}`;
  const front=arms.filter(a=>!a.behind);
  const tl=R3?null:tail3D(HD,ca,sa,by,p);
  const heldBack=held&&ca<-.2;   // bakfra: det hun holder foran seg, skjules bak kroppen
  const hi=`${twin}${held?held.pre:''}${heldBack?held.post:''}${tl&&tl.behind?tl.svg:''}${spikesB}${R3?at3(`h${HD}.b.${SI(ci)}.${aTag(an)}`,0,by,CH.bx,1):`<path d="${bodyD}" fill="${col}"/>${band(1,wR)}${band(-1,wL)}`}${hl}${chest}${spikesF}${tl&&!tl.behind?tl.svg:''}${dbody.pre}${capeBack?capeSvg(a2,by,D):''}
  ${front.filter(a=>!a.up).map(a=>a.svg).join('')}${collarB}
  ${head}${collarF}${strings}${dbody.neck}
  ${front.filter(a=>a.up).map(a=>a.svg).join('')}
  ${held&&!heldBack?held.post:''}${topDeco}`;
  return assemble(tr,lo,hi,o.__parts);
}
// Figuren i vinkel a (grader, 0 forfra, 90 mot høyre, 180 bakfra, 270 mot venstre). Kvantisert til 16 trinn.
export function figTurn(color,pose={},seed=0,look={},ang=0){
  pose=pose||{};look=look||{};const q=turnQ(ang);
  return live(()=>q===0?drawFront(color,pose,seed,look,look.kind):drawTurn(color,pose,seed,look,look.kind,q));
}

// ───────────────────────── hindringer ─────────────────────────
// Stigende «z z z»: hver z fødes ved hodet, vokser, driver mot høyre og blekner.
function zzz(t,seed,x0,y0){let s='';
  for(let i=0;i<3;i++){
    const k=((t*.42+i/3+(seed%11)/11)%1+1)%1,e=smooth(k);
    const x=x0+e*13+Math.sin(k*TAU*.8+i)*1.8,y=y0-e*24,sz=3+e*3.8;
    const op=Math.min(1,k/.18)*(1-smooth((k-.6)/.4));
    if(op<.02)continue;
    const d=`M${f1(x-sz/2)},${f1(y-sz/2)}h${f1(sz)}l${f1(-sz)},${f1(sz)}h${f1(sz)}`;
    s+=`<g opacity="${f1(op)}"><path d="${d}" stroke="#fff" stroke-opacity=".95" stroke-width="${f1(sz*.42+2)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#4f63d8" stroke-width="${f1(sz*.46)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  return s}
// colour-blind mode: the crate hides the belly, so the symbol sits on the crate
const crateMark=ci=>bellyMark(ci,50,76,INK,1.02,true);
// Trekasse foran figuren
function crate(){
  if(wHas('wear.crate'))return `<ellipse cx="50" cy="97.6" rx="41" ry="3.6" fill="#0005"/>`+sprAt('wear.crate');
  const w='#c98b4b',dk='#8a5a2b',lt='#e2a865';
  return `<ellipse cx="50" cy="97.6" rx="40" ry="3.4" fill="#0006"/>
  <rect x="11" y="51" width="78" height="46" rx="3.4" fill="${dk}"/>
  <rect x="14" y="54" width="72" height="12.4" rx="1.6" fill="${w}"/><rect x="14" y="68.6" width="72" height="12.4" rx="1.6" fill="${w}"/><rect x="14" y="83.2" width="72" height="10.8" rx="1.6" fill="${w}"/>
  <path d="M20,90L80,57.6" stroke="${dk}" stroke-width="7.2" stroke-linecap="round"/><path d="M20,90L80,57.6" stroke="${lt}" stroke-width="4.4" stroke-linecap="round"/>
  <path d="M15.4,55.4h69M15.4,70h69M15.4,84.6h69" stroke="${lt}" stroke-width="1.3" opacity=".75"/>
  <path d="M30,60.2h9M56,74.6h12M26,88.4h8" stroke="${dk}" stroke-width="1.1" stroke-linecap="round" opacity=".5"/>
  <circle cx="17.6" cy="57.6" r="1.3" fill="#5a3818"/><circle cx="82.4" cy="57.6" r="1.3" fill="#5a3818"/><circle cx="17.6" cy="90.6" r="1.3" fill="#5a3818"/><circle cx="82.4" cy="90.6" r="1.3" fill="#5a3818"/>
  <rect x="11" y="51" width="78" height="46" rx="3.4" fill="none" stroke="#5a3818" stroke-width="1.4" opacity=".6"/>`;
}
const cloud=(t,seed)=>{const x=79+Math.sin(t*.9+seed)*1.6,y=12+Math.sin(t*1.3+seed*.7)*.8;
  if(wHas('wear.cloud'))return w0('wear.cloud',x,y)+(((t*1.4+seed)%2.6)<1?w0('wear.rain',x,y):'');
  return `<g transform="translate(${f1(x)},${f1(y)})"><path d="M-9,3.4a4.4,4.4 0 0 1 1.4,-8.4a6,6 0 0 1 11,-1.6a4.6,4.6 0 0 1 5.8,6a3.6,3.6 0 0 1 -1.2,4Z" fill="#8f8a9c" stroke="#2a1d2e" stroke-opacity=".35" stroke-width="1.1"/><path d="M-5.4,-1q1.6,-1.4 3.2,0t3.2,0t3.2,0" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".85"/>${((t*1.4+seed)%2.6)<1?`<path d="M-3,6.6l-1.2,3M2.4,6.6l-1.2,3" stroke="#9fc6ff" stroke-width="1.4" stroke-linecap="round"/>`:''}</g>`};

function sleepPose(t,seed,pose){
  const still=pose.still;                     // brettet: pusten gjøres med CSS, nikk med pose.nod
  const br=still?0:Math.sin(t*1.7+seed)*.7;   // langsom pust
  const st=pose.startle||0;                   // skvetter til (gag «Bø!»): retter seg opp, øynene opp et øyeblikk
  return {by:10+br-5*st,LF:[37,95],RF:[63,95],LH:[41,83-6*st],RH:[59,83-6*st],face:st>.45?'open':'sleep',tilt:((still?9+Math.sin(seed)*1.5:9+Math.sin(t*.6+seed)*1.5)+(pose.nod||0))*(1-st),hx:49,
    lean:pose.lean,shadow:pose.shadow,shadowK:pose.shadowK};
}
function cratePose(t,seed,pose){
  const k=((t*.11+(seed%13)/13)%1),look=pose.still?0:k<.25?Math.sin(k/.25*TAU)*1.8:0;
  return {by:3+(pose.cby||0),LH:[31,52],RH:[69,52],LF:[43,89],RF:[57,89],lx:pose.lx??look,ly:pose.ly??0,face:pose.face&&pose.face!=='happy'?pose.face:'smile',blink:pose.blink,hx:pose.hx??50,shadow:false};
}
function stubbornPose(t,seed,pose){
  return {...pose,LH:[61,57+(pose.by||0)],RH:[39,59+(pose.by||0)],face:'stubborn',straight:false,thumb:null,wink:0,
    LF:pose.LF&&pose.LF[1]<93?pose.LF:[40,95],RF:pose.RF&&pose.RF[1]<93?pose.RF:[60,95]};
}

// vendings-tegninger gjenbrukes (brettet og menyene ber om de samme vinklene om og om igjen)
const turnCache=new Map();
const tkq=v=>v==null?'':Math.round(v*10);
function turnKey(o){const pp=k=>o[k]?tkq(o[k][0])+','+tkq(o[k][1]):'';
  return `${pp('LH')}|${pp('RH')}|${pp('LF')}|${pp('RF')}|${tkq(o.by)}|${tkq(o.hx)}|${tkq(o.lx)}|${tkq(o.ly)}|${o.face||''}|${o.blink?1:0}${o.wink?1:0}${o.straight?1:0}|${tkq(o.tilt)}|${tkq(o.lean)}|${o.rot?tkq(o.rot[0]):''}|${o.shadow===false?'n':tkq(o.shadowK)}|${tkq(o.mouth)}|${tkq(o.swing)}|${tkq(o.LHz)},${tkq(o.RHz)},${tkq(o.LFz)},${tkq(o.RFz)}|${tkq(o.armW)}`}

// ───────────────────────── høynivå ─────────────────────────
// tile: {id,color,kind,sleep?,stubborn?,crate?}. opts: {look, side, dir, raw, parts}
//  side: tegn fra siden (gange), dir<0 speiler. raw: ikke overstyr posen for hindringer.
//  parts: (brettet) -> {lo, hi, ov, deco} i stedet for én streng. lo = skygge+bein, hi = kropp+hode (puster),
//    ov = pynt som ikke skal puste (kasse, løfte-merke). Tidsavhengig pynt (z z z, sky, glitter, sirkusring) tegnes
//    ikke; deco beskriver den i stedet ({zzz:[x,y], cloud:1, glitter:[x,y], ring:[x,y]}) så brettet kan animere den
//    med CSS uten å bygge SVG-en på nytt. Posen tolkes «stille» (ingen t-avhengighet).
export function tileSvg(tile,pose={},t=0,opts={}){
  pose=pose||{};
  if(tile&&tile.snowman){const r=snowmanSvg(tile,pose,t);return opts.parts?r:r.lo+r.hi}
  if(opts.parts)return tileParts(tile,pose,opts);
  return live(()=>tileWhole(tile,pose,t,opts));
}
function tileWhole(tile,pose,t,opts){
  const seed=tile.id||0,acc=accOf(tile),ci=tile.guard?GUARD_CI:tile.color,kind=tile.kind&&tile.kind!=='normal'?tile.kind:null;
  let look=withRare(opts.look||{hood:'bear'},tile);const raw=opts.raw||pose.raw;
  if(tile.pip&&!look.pip)look={...look,pip:true};
  const side=opts.side??pose.side,dir=opts.dir??pose.dir??1;
  const bal=(H,flip)=>{const x=flip?100-H[0]:H[0];return `<g transform="translate(${f1(x)},${f1(H[1])}) rotate(${f1(Math.sin(t*1.7+seed)*5)})">${balloonG(balloonCol(tile.color),'#fff')}</g>`};
  let fx='';
  if(side){
    let o=dir<0?{...pose,__flip:1}:pose;
    if(!raw&&tile.sleep)o={...o,face:'sleep'};
    if(!raw&&tile.stubborn)o={...o,face:'stubborn'};
    if(!raw&&tile.crate)o={...o,shadow:false};
    if(acc)o=accSide(o,acc,raw);
    let s=drawSide(ci,o,seed,look,kind);
    s=dir<0?mirror(s):s;
    if(kind)s+=spBadge(kind,84,16);
    if(tile.crate&&!raw)s+=crate();
    if(tile.sleep&&!raw)s+=zzz(t,seed,dir<0?30:70,22+(o.by||0));
    if(tile.stubborn&&!raw)s+=cloud(t,seed);
    if(kind==='circus')s+=glitter(50,50+(o.by||0),t,seed);
    if(acc&&acc.trav)s+=bal(o.NH||[52,72+(o.by||0)],dir<0);
    return s;
  }
  const q=pose.ang?turnQ(pose.ang):0;
  if(q&&!(!raw&&(tile.sleep||tile.crate||tile.stubborn||tile.guard))){
    let s=drawTurn(ci,pose,seed,look,kind,q);
    if(kind==='circus')s+=glitter(50,50+(pose.by||0),t,seed);
    if(acc)s+=accTurnOv(acc,ci,seed,pose,q);
    if(acc&&acc.trav)s+=bal(turnHand(pose,q),false);
    return s;
  }
  let o=pose;
  if(!raw){
    if(tile.sleep)o=sleepPose(t,seed,pose);
    else if(tile.crate)o=cratePose(t,seed,pose);
    else if(tile.stubborn)o=stubbornPose(t,seed,pose);
    else if(tile.guard)o=guardPose(pose);
  }
  if(acc)o=accFront(o,acc,raw);
  if(kind==='circus')fx+=`<circle cx="${f1(o.hx??50)}" cy="${f1(29+(o.by||0))}" r="20.6" fill="none" stroke="#ffe27a" stroke-width="1.8" stroke-dasharray="1.6 4.2" stroke-dashoffset="${f1(-t*9)}" stroke-linecap="round" opacity=".9"/>`;
  let s=drawFront(ci,o,seed,look,kind);
  if(kind==='circus')s=`<g>${fx}${s}${glitter(50,50+(o.by||0),t,seed)}</g>`;
  if(!raw&&tile.crate){
    // bare hodet over kanten, hendene griper kassekanten
    const {col,skin}=pal(ci,seed);
    const hand=(x)=>`<path d="M${x-4.6},52.4a4.8,4.8 0 0 1 9.2,0" fill="${skin}"/><path d="M${x-2},49.4v2.8M${x+.6},49v3.2M${x+3},49.6v2.6" stroke="#0003" stroke-width=".8" stroke-linecap="round"/>`;
    s+=crate()+(look.colorblind?crateMark(ci):'')+(wHas('wear.grip.0')?w0('wear.grip.'+Math.max(0,SKIN.indexOf(skin)),31,52)+w0('wear.grip.'+Math.max(0,SKIN.indexOf(skin)),69,52):`<path d="M26,51.4q4,-5 10,-3.6l-.4,4Z" fill="${col}"/><path d="M74,51.4q-4,-5 -10,-3.6l.4,4Z" fill="${col}"/>`+hand(31)+hand(69));
  }
  if(!raw&&tile.sleep)s+=zzz(t,seed,70,22+(o.by||0)*.5);
  if(!raw&&tile.stubborn)s+=cloud(t,seed);
  if(acc&&acc.trav)s+=bal(o.RH||[63,74+(o.by||0)],false);
  return s;
}
// vakta: armene i kors (som sta), står støtt
function guardPose(pose){
  const by=pose.by||0;
  return {...pose,LH:[61,57+by],RH:[39,59+by],straight:false,thumb:null,wink:0,vsign:null,back:null,pouch:null,fr:null,elb:.75,
    LF:pose.LF&&pose.LF[1]<93?pose.LF:[42,95],RF:pose.RF&&pose.RF[1]<93?pose.RF:[58,95]};
}
// tilbehøret låser hånda som holder: paraplyen (høyre hånd ved skulderen) og ballongsnora (høyre hånd ut til siden)
function accFront(o,acc,raw){
  o={...o,__acc:acc};
  if(!raw){const by=o.by||0;if(acc.umb)o.RH=[67,44+by];else if(acc.trav)o.RH=[69.5,53+by]}
  return o;
}
function accSide(o,acc,raw){
  o={...o,__acc:acc};
  if(!raw){const by=o.by||0;if(acc.umb)o.NH=[57,44+by];else if(acc.trav)o.NH=[70,53+by]}
  return o;
}
// vendings-tegningene (kort overgang): paraplyen over hodet, ballongen i hånda ved siden
const turnHand=(pose,q)=>{const a=q*D2R;return [50+16*Math.cos(a),66+(pose.by||0)]};
function accTurnOv(acc,ci,seed,pose,q){
  const by=pose.by||0;
  if(acc.umb){const a=q*D2R,H=[50+16*Math.cos(a),46+by];return umbShaft(52.4,13.2+UY()+by*.8,H)+umbrellaArt(ci,seed,by,pose.umbSpin||0)}
  return '';
}
function withRare(look,tile){return tile&&tile.rare&&look.rare!==tile.rare?{...look,rare:tile.rare}:look}
// pass 7 (ytelse): ferdige deler for forfra/fra siden huskes (LRU) – gangsyklusen (20 faser), tomgangsposer og
// dra-poser kommer igjen og igjen, og strengbyggingen kostet ~15 % av JS-tiden under dra. Nøkkelen er hele posen
// (JSON) + alt ved figuren som tegnes (hele tile-objektet, utseendet, side/retning/raw). Treff = samme objekt.
const partsCache=new Map();let partsHit=0,partsMiss=0;
export const partsStats=()=>({hit:partsHit,miss:partsMiss,size:partsCache.size});
let cacheVer=0;
function tileParts(tile,pose,opts){
  if(cacheVer!==packVersion()){cacheVer=packVersion();partsCache.clear();turnCache.clear()}   // nye bilder er lastet: gamle tegninger glemmes
  if(pose.ang&&turnQ(pose.ang))return tilePartsRaw(tile,pose,opts);       // vendingene har sin egen cache
  let key;
  try{key=JSON.stringify(tile)+'|'+lookKey(withRare(opts.look||{hood:'bear'},tile))+'|'+(opts.side??pose.side?1:0)+(opts.dir??pose.dir??1)+(opts.raw?1:0)+(opts.noSparkle?1:0)+'|'+JSON.stringify(pose)}catch(e){key=null}
  if(key!=null){const r=partsCache.get(key);if(r){partsHit++;partsCache.delete(key);partsCache.set(key,r);return r}}
  partsMiss++;
  const r=tilePartsRaw(tile,pose,opts);
  if(key!=null){partsCache.set(key,r);if(partsCache.size>600)partsCache.delete(partsCache.keys().next().value)}
  return r;
}
// brettet maler på canvas (tilecanvas.js): bilder skrives som navn (sprRefs), ikke som utsnitt
function tilePartsRaw(tile,pose,opts){const l0=LOD,r0=sprRefs(true);LOD=1;try{return tilePartsRaw0(tile,pose,opts)}finally{LOD=l0;sprRefs(r0)}}
function tilePartsRaw0(tile,pose,opts){
  const seed=tile.id||0,acc=accOf(tile),ci=tile.guard?GUARD_CI:tile.color,kind=tile.kind&&tile.kind!=='normal'?tile.kind:null;
  let look=withRare(opts.look||{hood:'bear'},tile);const raw=opts.raw||pose.raw;
  if(tile.pip&&!look.pip)look={...look,pip:true};
  const side=opts.side??pose.side,dir=opts.dir??pose.dir??1;
  const deco={};let ov='';
  if(tile.rare&&!opts.noSparkle)deco.rare=1;
  if(kind&&SP_COL[kind])deco.sp=kind;
  else if(tile.guard)deco.sp='guard';                    // vakta: gul ring på bakken, så den synes på mørkt brett                     // brettet: myk glød i spesialens farge under figuren
  if(side){
    let o={...pose,__parts:true};
    if(dir<0)o.__flip=1;
    if(!raw&&tile.sleep)o.face='sleep';
    if(!raw&&tile.stubborn)o.face='stubborn';
    if(!raw&&tile.crate)o.shadow=false;
    if(acc)o=accSide(o,acc,raw);
    let s=drawSide(ci,o,seed,look,kind);
    if(dir<0)s={lo:mirror(s.lo),hi:mirror(s.hi)};
    if(kind)ov+=spBadge(kind,84,16);
    if(tile.crate&&!raw)ov+=crate();
    {const x=extraOv(tile,look,dir<0?51:49,29+(o.by||0),raw);if(x)ov+=x;}
    if(tile.sleep&&!raw)deco.zzz=[dir<0?30:70,22+(o.by||0)];
    if(tile.stubborn&&!raw)deco.cloud=1;
    if(kind==='circus')deco.glitter=[50,50+(o.by||0)];
    if(acc&&acc.trav){const H=o.NH||[52-(o.sw||0)*13,72+(o.by||0)];deco.balloon=[dir<0?100-H[0]:H[0],H[1],tile.color]}
    return {lo:s.lo,hi:s.hi,ov,deco};
  }
  const q=pose.ang?turnQ(pose.ang):0;
  if(q&&!(!raw&&(tile.sleep||tile.crate||tile.stubborn||tile.guard))){
    const key=`${ci}|${seed}|${kind||''}|${lookKey(look)}|${q}|${acc?(acc.umb?'u':'')+(acc.trav?'h':''):''}|${turnKey(pose)}`;
    let r=turnCache.get(key);
    if(r){turnCache.delete(key);turnCache.set(key,r);return r}
    const s=drawTurn(ci,{...pose,__parts:true},seed,look,kind,q),ar=q*D2R;
    if(kind==='circus'){deco.ring=[50-Math.sin(ar)+((pose.hx??50)-50)*Math.cos(ar),29+(pose.by||0)];deco.glitter=[50,50+(pose.by||0)]}
    if(acc){ov+=accTurnOv(acc,ci,seed,pose,q);if(acc.trav){const H=turnHand(pose,q);deco.balloon=[H[0],H[1],tile.color]}}
    r={lo:s.lo,hi:s.hi,ov,deco};
    turnCache.set(key,r);if(turnCache.size>700)turnCache.delete(turnCache.keys().next().value);
    return r;
  }
  let o={...pose,still:true};
  if(!raw){
    if(tile.sleep)o=sleepPose(0,seed,o);
    else if(tile.crate)o=cratePose(0,seed,o);
    else if(tile.stubborn)o=stubbornPose(0,seed,o);
    else if(tile.guard)o=guardPose(o);
  }
  if(acc)o=accFront(o,acc,raw);
  o.__parts=true;
  const s=drawFront(ci,o,seed,look,kind);
  if(kind==='circus'){deco.ring=[o.hx??50,29+(o.by||0)];deco.glitter=[50,50+(o.by||0)]}
  if(!raw&&tile.crate){
    const {col,skin}=pal(ci,seed);
    const hand=(x)=>`<path d="M${x-4.6},52.4a4.8,4.8 0 0 1 9.2,0" fill="${skin}"/><path d="M${x-2},49.4v2.8M${x+.6},49v3.2M${x+3},49.6v2.6" stroke="#0003" stroke-width=".8" stroke-linecap="round"/>`;
    ov+=crate()+(look.colorblind?crateMark(ci):'')+(wHas('wear.grip.0')?w0('wear.grip.'+Math.max(0,SKIN.indexOf(skin)),31,52)+w0('wear.grip.'+Math.max(0,SKIN.indexOf(skin)),69,52):`<path d="M26,51.4q4,-5 10,-3.6l-.4,4Z" fill="${col}"/><path d="M74,51.4q-4,-5 -10,-3.6l.4,4Z" fill="${col}"/>`+hand(31)+hand(69));
  }
  if(!raw&&tile.sleep)deco.zzz=[70,22+(o.by||0)*.5];
  if(!raw&&tile.stubborn)deco.cloud=1;
  ov+=extraOv(tile,look,o.hx??50,29+(o.by||0),raw);
  if(acc&&acc.trav){const H=o.RH||[63,74+(o.by||0)];deco.balloon=[H[0],H[1],tile.color]}
  return {lo:s.lo,hi:s.hi,ov,deco};
}
// Pynt-SVG-er til brettets CSS-animerte lag (tegnes én gang): én «z», skya med regn, et glimt, sirkusringen.
// pass 9: tegnes med de 3D-tegnede figurene i pakken «fx» når den er lastet, ellers som før.
const DRAWN={
  z:`<svg viewBox="-5 -5 10 10" aria-hidden="true"><path d="M-3.4,-3.4h6.8l-6.8,6.8h6.8" stroke="#2a1d2e" stroke-opacity=".55" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M-3.4,-3.4h6.8l-6.8,6.8h6.8" stroke="#eef4ff" stroke-width="2.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cloud:`<svg viewBox="-11 -9 22 13" aria-hidden="true"><path d="M-9,3.4a4.4,4.4 0 0 1 1.4,-8.4a6,6 0 0 1 11,-1.6a4.6,4.6 0 0 1 5.8,6a3.6,3.6 0 0 1 -1.2,4Z" fill="#6f6a88" stroke="#fffaf0" stroke-opacity=".95" stroke-width="1.5" stroke-linejoin="round"/><path d="M-5.4,-1q1.6,-1.4 3.2,0t3.2,0t3.2,0" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".85"/></svg>`,
  rain:`<svg viewBox="-11 4 22 8" aria-hidden="true"><path d="M-3,6.6l-1.2,3M2.4,6.6l-1.2,3M7.4,6.2l-1,2.6" stroke="#bfe0ff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  twinkle:c=>`<svg viewBox="-6 -6 12 12" aria-hidden="true">${twinkle(0,0,6,c,1)}</svg>`,
  ring:`<svg viewBox="-23 -23 46 46" aria-hidden="true"><circle r="20.6" fill="none" stroke="#ffe27a" stroke-width="1.8" stroke-dasharray="1.6 4.2" stroke-linecap="round" opacity=".9"/></svg>`,
};
const fxS=(vb,...parts)=>`<svg viewBox="${vb}" aria-hidden="true">${parts.join('')}</svg>`;
export const DECO={
  get z(){return hasSpr('look.z')?fxS('-5 -5 10 10',spr('look.z',{s:.36})):hasSpr('fx.z')?fxS('-5 -5 10 10',spr('fx.z',{s:.44})):DRAWN.z},
  get cloud(){return hasSpr('fx.cloud')?fxS('-11 -9 22 13',spr('fx.cloud',{s:.42,y:-1.6})):DRAWN.cloud},
  get rain(){return hasSpr('fx.drop')?fxS('-11 4 22 8',spr('fx.drop',{s:.2,x:-4,y:7.6}),spr('fx.drop',{s:.17,x:1.4,y:8.4}),spr('fx.drop',{s:.2,x:6.4,y:7.2})):DRAWN.rain},
  twinkle:c=>hasSpr('fx.twk')&&/^#fff/i.test(c)?fxS('-6 -6 12 12',spr('fx.twk',{s:.42})):DRAWN.twinkle(c),
  get ring(){return hasSpr('fx.halo')?fxS('-23 -23 46 46',spr('fx.halo')):DRAWN.ring},
  // ballong i snor: (0,0) = hånda nederst i midten av elementet (viewBox 30 × 62)
  balloon:ci=>`<svg viewBox="-15 -60 30 62" aria-hidden="true">${balloonG(balloonCol(ci),'#ffffff')}</svg>`,
};

// ───────────────────────── rekvisitter (små ting som svever rundt figuren) ─────────────────────────
// list: [{k, x, y, ...}] i rutens koordinater (100×100). Tegnes i et eget lag over figuren (brettet).
//  n = note ♪ {s, op, r}  ·  d = prikk {r, op, c}  ·  t = tekst {txt, s, op, r}  ·  b = ball {r, c}
//  f = damp/puff {r, op}  ·  c = knekk-glimt {s, op}  ·  s = snørrboble {r, op}  ·  h = hjerte {s, op}  ·  p = småstein {}
const OUTL='#2a1d2e';
export function propSvg(list){
  let s='';
  for(const q of list){
    const op=q.op==null?1:Math.max(0,Math.min(1,q.op));if(op<.03)continue;
    // 3D-tegnede småting (noter, puffer, hjerter, stein, ball); farget prikk og tekst tegnes fortsatt
    const S3={n:'fx.note1',f:'fx.puff1',h:'fx.heart',p:'fx.pebble',b:!q.c||q.c==='#ff6b6b'?'fx.pball':'',c:'fx.twk'}[q.k];
    if(S3&&hasSpr(S3)){const k=q.s||1,z=q.k==='n'?.36*k:q.k==='f'?(q.r||3)*.075:q.k==='h'?.4*k:q.k==='p'?.26:q.k==='b'?(q.r||3.2)/13:.42*k;s+=spr(S3,{x:q.x,y:q.y-(q.k==='n'?3.6:q.k==='c'?4.5:0),s:z,rot:q.k==='n'||q.k==='b'?q.r&&q.k==='n'?q.r:0:0,op});continue}
    const x=f1(q.x),y=f1(q.y),O=op<.995?` opacity="${f1(op*100)/100}"`:'';
    switch(q.k){
      case 'n':{const k=q.s||1;s+=`<g transform="translate(${x},${y}) rotate(${f1(q.r||0)}) scale(${f1(k*100)/100})"${O}><path d="M1.6,-9.5V1.2M1.6,-9.5q3.4,1 4.2,4.4" stroke="${OUTL}" stroke-width="3.2" fill="none" stroke-linecap="round"/><ellipse cx="-.6" cy="1.6" rx="2.9" ry="2.2" fill="${OUTL}" transform="rotate(-22 -.6 1.6)"/><path d="M1.6,-9.5V1.2M1.6,-9.5q3.4,1 4.2,4.4" stroke="${q.c||'#fff6c8'}" stroke-width="1.5" fill="none" stroke-linecap="round"/><ellipse cx="-.6" cy="1.6" rx="2.1" ry="1.5" fill="${q.c||'#fff6c8'}" transform="rotate(-22 -.6 1.6)"/></g>`;break}
      case 'd':s+=`<circle cx="${x}" cy="${y}" r="${f1(q.r||1.6)}" fill="${q.c||'#fff'}"${q.st?` stroke="${OUTL}" stroke-opacity=".5" stroke-width=".9"`:''}${O}/>`;break;
      case 't':{const k=q.s||1;s+=`<text x="${x}" y="${y}" font-size="${f1(11*k)}" font-weight="800" font-style="italic" text-anchor="middle" fill="${q.c||'#fffaf0'}" stroke="${OUTL}" stroke-width="${f1(3*k)}" stroke-linejoin="round" paint-order="stroke"${q.r?` transform="rotate(${f1(q.r)} ${x} ${y})"`:''}${O}>${q.txt}</text>`;break}
      case 'b':s+=`<circle cx="${x}" cy="${y}" r="${f1(q.r||3.2)}" fill="${q.c||'#ff6b6b'}" stroke="${OUTL}" stroke-opacity=".55" stroke-width="1"/><circle cx="${f1(q.x-1)}" cy="${f1(q.y-1.1)}" r="${f1((q.r||3.2)*.32)}" fill="#fff" opacity=".7"/>`;break;
      case 'f':s+=`<circle cx="${x}" cy="${y}" r="${f1(q.r||3)}" fill="#f2eef6" stroke="${OUTL}" stroke-opacity=".3" stroke-width=".9"${O}/>`;break;
      case 'c':{const k=q.s||1;s+=`<g transform="translate(${x},${y}) scale(${f1(k*100)/100})" stroke="#fff6c2" stroke-width="1.6" stroke-linecap="round"${O}><path d="M0,-3.2V-6.4M2.8,-1.8L5.4,-3.6M-2.8,-1.8L-5.4,-3.6"/></g>`;break}
      case 's':s+=`<circle cx="${x}" cy="${y}" r="${f1(q.r||2)}" fill="#e4f3ff" fill-opacity=".75" stroke="#6fb4f0" stroke-width="1.1"${O}/><circle cx="${f1(q.x-(q.r||2)*.35)}" cy="${f1(q.y-(q.r||2)*.38)}" r="${f1((q.r||2)*.25)}" fill="#fff"${O}/>`;break;
      case 'h':{const k=q.s||1;s+=`<path transform="translate(${x},${y}) scale(${f1(k*100)/100})" d="M0,3.4C-5.4,-.6 -4.4,-5.4 -1.6,-5C-.6,-4.8 0,-3.9 0,-3.2C0,-3.9 .6,-4.8 1.6,-5C4.4,-5.4 5.4,-.6 0,3.4Z" fill="#ff8fb3" stroke="${OUTL}" stroke-opacity=".45" stroke-width=".9"${O}/>`;break}
      case 'p':s+=`<ellipse cx="${x}" cy="${y}" rx="3.3" ry="2.6" fill="#d8cfc2" stroke="${OUTL}" stroke-opacity=".7" stroke-width="1"${O}/><ellipse cx="${f1(q.x-1)}" cy="${f1(q.y-.9)}" rx="1.1" ry=".7" fill="#fff" opacity=".7"/>`;break;
    }
  }
  return s;
}

// ───────────────────────── poser for hele brettet ─────────────────────────
// colorGrid: farger (null = tom). A: analyze() fra motoren. extra: grid med tiles (sleep/stubborn/crate/kind/id).
const win=(t,seed,period,dur)=>{const ph=(seed%1009)/1009*period,k=((t+ph)%period+period)%period;return k<dur?k/dur:-1};
const env=(k,a=.18)=>k<0?0:smooth(Math.min(k/a,(1-k)/a,1));

// Fargepersonlighet i tomgang: sjelden og diskret. Endrer o for en fri figur.
function personality(ci,o,t,seed){
  const per=8.5+(seed%7)*.9;
  const by=o.by||0;
  const dLH=[37,74+by],dRH=[63,74+by];
  switch(ci){
    case 0:{ // rød: hender i siden og vipper utålmodig på foten
      const k=win(t,seed,per,2.2),e=env(k,.16);if(e<=0)return;
      o.LH=lerpP(dLH,[38.5,63+by],e);o.RH=lerpP(dRH,[61.5,63+by],e);
      const tap=Math.max(0,Math.sin(k*TAU*5));o.RF=[57+e*1.5,95-tap*3.4*e];
      if(e>.5)o.face='grumpy';o.lx=-1.2*e;
      break}
    case 1:{ // gul: to små glade hopp
      const k=win(t,seed,per,1.3),e=env(k,.08);if(e<=0)return;
      const h=Math.abs(Math.sin(k*TAU))*5.5*e;
      o.by=by-h;o.LF=[43,95-h];o.RF=[57,95-h];o.LH=[34,66-h*1.4];o.RH=[66,66-h*1.4];o.face='happy';
      break}
    case 2:{ // grønn: rolig pust hele tiden, av og til lukkede fornøyde øyne
      o.by=by+Math.sin(t*1.25+seed)*.55;
      const k=win(t,seed,per,2.6);if(k>.15&&k<.85)o.face='content';
      break}
    case 3:{ // blå: ser seg rundt
      const k=win(t,seed,per,2.4),e=env(k,.2);if(e<=0)return;
      const s=Math.sin(k*TAU);o.lx=2.2*s*e;o.hx=(o.hx??50)+1.6*s*e;o.ly=-.4*e;
      break}
    case 4:{ // lilla: ser drømmende opp og blunker sakte
      const k=win(t,seed,per,2.8),e=env(k,.22);if(e<=0)return;
      o.ly=-2.2*e;o.lx=.9*e;o.face='dreamy';o.hx=(o.hx??50)+e;
      if(k>.48&&k<.62)o.blink=1;
      break}
    case 5:{ // oransje: blunker kjekt og gir tommel opp
      const k=win(t,seed,per,1.8),e=env(k,.2);if(e<=0)return;
      o.RH=lerpP(dRH,[71,49+by],e);if(e>.55){o.thumb='R';if(k>.3&&k<.72)o.wink=1}
      break}
  }
}

// opts.static (brettet): ingen tidsavhengighet – ingen blunk/tomgang/vugging her; brettets livs-system legger det
//   på selv. o.sway=1 markerer en figur som balanserer på ett bein (brettet vugger den), o.free=1 en figur med ledige hender.
const GRIP=[74.5,89],KICK=[74,111];   // ankelen og skotuppen til beinet som holdes (høyre side, i ruta til den som sparker)
export function poses(g,t,A,extra,opts){
  const still=!!(opts&&opts.static);
  const R=g.length,C=g[0].length,at=(r,c)=>r>=0&&c>=0&&r<R&&c<C?g[r][c]:null;
  const tl=(r,c)=>extra&&extra[r]?extra[r][c]:null;
  const obst=(r,c)=>{const x=tl(r,c);return !!(x&&(x.sleep||x.crate||x.stubborn||x.guard))};
  const matched=A&&A.matched||new Set(),joints=A&&A.joints||[];
  // bare figurer som er med i et treff (og ikke er hindret) holder i hverandre
  const M=(r,c)=>r>=0&&c>=0&&r<R&&c<C&&matched.has(r*C+c)&&!obst(r,c);
  const hf=new Set();for(const j of joints)if(j.h&&!obst(j.r,j.c)&&!obst(j.r,j.c-1)){hf.add(`${j.r},${j.c-1},R`);hf.add(`${j.r},${j.c},L`)}
  // Loddrett grep (pass 10): den nederste strekker armen opp ved siden av hodet og holder om ankelen til den over, som sparker beinet ut til
  // samme side. S = siden ('R'/'L') en figur griper opp på, regnet nedenfra og opp: foten den gir nedover må ikke være den naboen i raden holder i.
  // Paraply og ballong opptar høyre hånd: da gripes det med venstre, og naboen i raden får en fot i stedet.
  const vj=new Set();for(const j of joints)if(!j.h&&M(j.r,j.c)&&M(j.r-1,j.c))vj.add(j.r*C+j.c);   // loddrett kjedeledd: samme grep, også mellom to farger
  const lock=(r,c)=>{const x=tl(r,c);return !!(x&&(x.umbrella||x.home))},S=g.map(()=>[]);
  const AL=g.map(()=>[]);
  for(let r=R-1;r>=0;r--)for(let c=0;c<C;c++){
    const v=g[r][c];if(v==null){AL[r][c]=null;continue}
    const m=M(r,c),n={L:m&&M(r,c-1)&&at(r,c-1)===v,R:m&&M(r,c+1)&&at(r,c+1)===v,U:m&&M(r-1,c)&&(at(r-1,c)===v||vj.has(r*C+c)),D:m&&M(r+1,c)&&(at(r+1,c)===v||vj.has((r+1)*C+c))},a={},lk=lock(r,c);
    if(n.U)S[r][c]=lk?'L':n.L&&n.R?(n.D?(S[r+1][c]==='R'?'L':'R'):'R'):n.R||(!n.L&&lock(r-1,c)&&at(r-1,c+1)===v&&M(r-1,c+1))?'L':'R';
    const s=S[r][c];if(s)a.U=s+'H';
    if(n.L)a.L=s==='L'?'LF':'LH';if(n.R)a.R=s==='R'||lk?'RF':'RH';
    if(n.D)a.D=S[r+1][c]+'F';
    AL[r][c]={n,a};
  }
  return AL.map((row,r)=>row.map((x,c)=>{
    if(!x)return null;const {n,a}=x,o={},v=g[r][c],h=hash(r,c),tile=tl(r,c),seed=tile&&tile.id!=null?hash(tile.id,7):h;
    const dL=at(r,c-1)!=null&&at(r,c-1)!==v,dR=at(r,c+1)!=null&&at(r,c+1)!==v;
    if(a.L){const low=a.L[1]==='F'||AL[r][c-1].a.R[1]==='F';o[a.L]=a.L[1]==='F'?[15,100]:low?[-28,86]:[BL+3,52];if(low&&a.L[1]==='H')o.over=1}
    if(a.R){const low=a.R[1]==='F'||AL[r][c+1].a.L[1]==='F';o[a.R]=a.R[1]==='F'?[85,100]:low?[128,86]:[BR-3,52];if(low&&a.R[1]==='H')o.over=1}   // over: holderen tegnes over naboens fot
    if(a.U){const q=a.U==='RH';o.grip=q?'R':'L';o[a.U]=q?[GRIP[0],GRIP[1]-100]:[100-GRIP[0],GRIP[1]-100];o.hx=tile&&tile.umbrella?q?46:54:q?40:60}
    if(a.D&&!o[a.D]){const q=a.D==='RF';o.kick=q?'R':'L';o[a.D]=q?[KICK[0],KICK[1]]:[100-KICK[0],KICK[1]];const f=q?'LF':'RF';if(!o[f])o[f]=[q?44:56,95];o.by=-4}
    // high five i skjøten mellom to treff
    if(hf.has(`${r},${c},L`)&&!o.LH){o.LH=[BL+4,14];o.hf=1}
    if(hf.has(`${r},${c},R`)&&!o.RH){o.RH=[BR-4,14];o.hf=1}
    // fremmede naboer
    const alone=!n.L&&!n.R&&!n.U&&!n.D;
    // pass 9: hendene ved hoftene i stedet for kors på brystet – begge hender og magemerket synes (kors finnes fortsatt som gag i life.js)
    if(dL&&dR&&alone&&!o.hf){const q=seed%3;o.LH=q===0?[33,63]:q===1?[36,71]:[34,67];o.RH=q===0?[67,63]:q===1?[64,71]:[66,67];if(!still&&((t*.2+h%13/13)%1)<.3)o.face='grumpy'}
    else{if(dL&&!o.LH)o.LH=[36,66];if(dR&&!o.RH)o.RH=[64,66]}
    o.lx=n.R||o.hf&&o.RH?1.6:n.L?-1.6:dL&&!dR?1.4:dR&&!dL?-1.4:0;
    if(o.hx==null)o.hx=50+(dL&&!dR?2:dR&&!dL?-2:0);
    if(o.kick){const h=o.kick+'H',q=o[h];if(!q||q[0]>30&&q[0]<70&&q[1]>60)o[h]=[o.kick==='R'?67:33,61]}   // ledig hånd opp i siden, så beinet synes
    // føtter
    const free=['LF','RF'].filter(f=>!o[f]);
    if(free.length===1){const sf=free[0];o[sf]=[50,96];if(still)o.sway=1;else o.rot=[Math.sin(t*2.3+h%7)*3.2,50,96]}
    // ansikt
    if(M(r,c)||o.hf)o.face='happy';
    else if(!still&&n.U&&((t*.35+h%10/10)%1)<.18&&!o.face)o.face='strain';
    if(n.U)o.carry=1;
    if(!still&&((t+(h%97)/23)%4.3)<.13)o.blink=1;
    // tomgang: fri figur uten hender i bruk
    const idle=!matched.has(r*C+c)&&!o.hf&&!dL&&!dR&&!obst(r,c);
    if(still){if(!matched.has(r*C+c)&&!o.hf&&!n.U&&!n.D)o.free=1;return o}
    if(idle){
      if(tile&&tile.kind==='conductor'){o.RH=[70+Math.sin(t*3.2+seed)*2.4,54-Math.abs(Math.sin(t*3.2+seed))*5];o.lx=.8}
      else personality(v,o,t,seed);
    }
    return o;
  }));
}

// ───────────────────────── kjæledyr (hund, katt, and) ─────────────────────────
// pet(kind, pose, seed, opts?) -> SVG-streng i 100×100-ruta (føtter ved y≈96), fra siden mot høyre eller forfra.
//   kind: 'dog' | 'cat' | 'duck'.  pose: 'sit' | 'stand' | 'walk' | 'sniff' | 'sleep' | 'jump' – eller et objekt
//   {name, t (sekunder: gangsyklus/logring), view: 'side'|'front', dir: 1|-1 (side: -1 = mot venstre), look: [lx, ly]
//   (-1..1, blikket forfra), face: 'happy'|'sleep'|'alert', wag (0..1), h (løft i ruteenheter, legges til hoppet)}.
//   Forfra finnes sit/stand/sleep/jump (walk/sniff tegnes alltid fra siden). Farge/rase/halsbånd følger seed.
// petLook(kind, seed) -> {body, dark, light, collar} (byen kan bruke fargene til navneskilt o.l.)
// nameFor(seed) -> kort, vennlig navn (deterministisk; seed = tall eller streng). petNameFor(seed, kind) for dyr.
export const PET_KINDS=['dog','cat','duck'];
export const PET_POSES=['sit','stand','walk','sniff','sleep','jump'];
const PET_PAL={
  dog:[{b:'#d9a25b',d:'#a8692c',l:'#f6e2c0'},{b:'#8a5a3b',d:'#5e3a22',l:'#e8c9a4'},{b:'#f3ece2',d:'#7a5236',l:'#ffffff',sp:'#7a5236'},
    {b:'#3b3233',d:'#1e1819',l:'#c98b4b'},{b:'#c9c2b8',d:'#8b8178',l:'#f4f0ea'},{b:'#e8b77a',d:'#c47a3a',l:'#fff3dd'}],
  cat:[{b:'#f0a04b',d:'#c46a1e',l:'#ffe3c2',st:1},{b:'#9aa0ad',d:'#666c7a',l:'#e6e8ee',st:1},{b:'#3a3236',d:'#1e1a1c',l:'#6b5f66'},
    {b:'#f6f1ea',d:'#c9bcae',l:'#ffffff'},{b:'#f6f1ea',d:'#3a3236',l:'#ffffff',sp:'#f0a04b'},{b:'#e2cfb0',d:'#a88f6a',l:'#fff6e6',st:1}],
  duck:[{b:'#ffd84a',d:'#e0a91a',l:'#fff3a8',k:'#ff9a2e'},{b:'#f8f6f0',d:'#cfc8bc',l:'#ffffff',k:'#ff9a2e'},{b:'#c08a55',d:'#7a5532',l:'#e9caa2',k:'#f2b23a',hd:'#2f8a5a'}],
};
const COLLARS=['#e94f4f','#2d6cdf','#1fc98e','#a46cf0','#ffb703'];
const OL_DARK='stroke="#2a1d2e" stroke-opacity=".62" stroke-width="2.2" stroke-linejoin="round"',OL_LIGHT='stroke="#d9cfe0" stroke-opacity=".75" stroke-width="2" stroke-linejoin="round"';
let OLP=OL_DARK,OLC='#2a1d2e',OLO='.62';     // mørke dyr (svart katt/hund) får lys kant, så de synes på det mørke brettet
export function petLook(kind,seed=0){const L=PET_PAL[kind]||PET_PAL.dog,h=strHash('look'+kind+seed);const c=L[(h>>>3)%L.length];return {body:c.b,dark:c.d,light:c.l,collar:COLLARS[(h>>>11)%COLLARS.length],...c}}
const pc=(x,y,r,f,ol=1)=>`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${f}"${ol?' '+OLP:''}/>`;
const pe=(x,y,rx,ry,f,ol=1,rot=0)=>`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${f}"${ol?' '+OLP:''}${rot?` transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})"`:''}/>`;
// tykk avrundet linje med mørk kant (bein, hale)
const pl=(d,w,col)=>`<path d="${d}" fill="none" stroke="${OLC}" stroke-opacity="${OLO}" stroke-width="${f1(w+4.4)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
const pEye=(x,y,r,closed,dir=1)=>closed?`<path d="M${f1(x-r*1.1)},${f1(y)}q${f1(r*1.1)},${f1(r*.9)} ${f1(r*2.2)},0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
  :`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${INK}"/><circle cx="${f1(x+dir*r*.35)}" cy="${f1(y-r*.4)}" r="${f1(r*.38)}" fill="#fff"/>`;
function petPose(pose){
  if(typeof pose==='string')return {name:pose};
  return pose||{name:'sit'};
}
// rendered animals (pack 'pets', made by art/folk/pets.py): the same poses, moved part by part. '' until the pack is loaded.
function pet3D(kind,name,view,o,seed){
  const L=PET_PAL[kind];if(!L)return '';
  const h0=strHash('look'+kind+seed),k=`pets.${kind}${(h0>>>3)%L.length}.`,col=`pets.collar${(h0>>>11)%COLLARS.length}.`;
  if(!needPack('pets')||!hasSpr(k+'side.body'))return '';
  const side=view==='side',v=side?'side.':'front.',t=o.t||0,duck=kind==='duck',jump=name==='jump',sleep=name==='sleep',sit=name==='sit';
  const h=(o.h||0)+(jump?14:0),by=-h,z=sleep||o.face==='sleep'?'z':'',lx=Math.max(-1,Math.min(1,(o.look&&o.look[0])||0)),ly=Math.max(-1,Math.min(1,(o.look&&o.look[1])||0));
  const wag=(o.wag??(sleep?0:.6))*Math.sin(t*14),q=(n,x=0,y=0,rot=0,ox=50,oy=50,e)=>spr(k+n,{x,y,rot,ox,oy,...e});
  const sk=Math.max(.35,1-h/34)*(sleep?1.3:1),shadow=`<ellipse cx="50" cy="96" rx="${f1(25*sk)}" ry="${f1(3.6*sk)}" fill="#2a1d2e" opacity="${f1(12*Math.max(.4,1-h/30))/100}"/><ellipse cx="50" cy="96" rx="${f1(18*sk)}" ry="${f1(2.4*sk)}" fill="#2a1d2e" opacity="${f1(16*Math.max(.4,1-h/30))/100}"/>`;
  if(sleep){const b=1+Math.sin(t*1.6)*.014;return shadow+`<g transform="translate(0 ${f1(96*(1-b)*10)/10}) scale(1 ${Math.round(b*1000)/1000})">${q(v+'sleep')}</g>`}
  const ph=name==='walk'?t*2.2:name==='sniff'?t*.7:0,sniff=name==='sniff',gait=name==='walk'||sniff;
  const bob=gait?-Math.abs(Math.sin(TAU*ph))*.9:0;
  if(!side){
    const hx=lx*2.4,hy=by+ly;
    if(duck){const fl=jump?14+Math.sin(t*22)*24:wag*2;
      return shadow+q('front.feet',0,by*.7)+q('front.body',0,by)+q('front.wing',0,by,fl,34,68)+q('front.wing',0,by,-fl,66,68,{flip:true,ox:50,x:0})+q('front.head'+z,hx,hy+1,lx*4,50,58)}
    return shadow+q('front.tail',0,by,wag*18,62,88)+q(jump?'front.jump':'front.body',0,by)+(kind==='dog'&&o.collar!==false?spr(col+'front',{y:by}):'')+q('front.head'+z,hx,hy,lx*4,50,58);
  }
  const step=(x,phase,front)=>{let r=0,lift=0;
    if(gait){const a=TAU*(ph+phase),w=name==='walk'?1:.35;r=-Math.sin(a)*14*w;lift=Math.max(0,Math.cos(a))*3.4*w}
    if(jump)r=front?-40:38;
    return [x-50,by-lift,r]};
  if(duck){
    const dy=by+(sit?11:0)+bob,lean=sniff?26:0,fl=jump?20+Math.sin(t*22)*28:gait?Math.sin(t*8)*5:wag*2,leg=(x,p)=>{const a=step(x,p,false);return q('side.leg',a[0],a[1],a[2],50,79)};
    const top=q('side.body',0,dy)+q('side.wing',0,dy,fl,54,66)+q('side.head'+z,16.4,dy+1+(gait&&!sniff?Math.sin(TAU*ph*2)*.6:0),sniff?-8:0,66,50);
    return shadow+(sit?'':leg(46,.5)+leg(54,0))+(lean?`<g transform="rotate(${lean} 50 80)">${top}</g>`:top);
  }
  const neck=(hx,hy)=>kind==='dog'&&o.collar!==false&&!sniff?spr(col+'side',{x:hx-66,y:hy-43}):'';
  if(sit)return shadow+q('side.tail',4,27,-24-wag*16,29,60)+q('side.sit')+neck(66,43)+q('side.head'+z,16,-2);
  const leg=(n,x,p,front)=>{const a=step(x,p,front);return q('side.'+n,a[0],a[1],a[2],50,68)};
  const hx=sniff?79:74,hy=(sniff?70+Math.sin(t*9)*.9:43)+bob;
  const g=q('side.tail',0,by+bob,-wag*20,29,60)+leg('legf',36.5,.5,false)+leg('legf',62.5,0,true)+q('side.body',0,by+bob)+leg('leg',38.5,0,false)+leg('leg',64.5,.5,true)+(neck(hx,hy+by))+q('side.head'+z,hx-50,hy-45+by,sniff?24:0,50,45);
  return shadow+(jump?`<g transform="rotate(-14 50 ${f1(64+by)})">${g}</g>`:g);
}
export const pet=(kind='dog',pose='sit',seed=0,opts={})=>live(()=>petSvg(kind,pose,seed,opts));
function petSvg(kind,pose,seed,opts){
  const o={...petPose(pose),...opts};
  let name=PET_POSES.includes(o.name)?o.name:'sit';
  const view=(name==='walk'||name==='sniff')?'side':(o.view||(name==='sit'||name==='stand'?'front':'side'));
  {const r=pet3D(kind,name,view,o,seed);if(r)return view==='side'&&(o.dir||1)<0?mirror(r):r}
  const C=petLook(kind,seed),dark=rgb(C.b).reduce((a,b)=>a+b,0)<300;
  if(dark){OLP=OL_LIGHT;OLC='#d9cfe0';OLO='.75'}
  let s;try{s=view==='front'?petFront(kind,name,o,C):petSide(kind,name,o,C)}finally{OLP=OL_DARK;OLC='#2a1d2e';OLO='.62'}
  return view==='side'&&(o.dir||1)<0?mirror(s):s;
}
function petShadow(h,rx=22){const k=Math.max(.3,1-h/30);return `<ellipse cx="50" cy="96.4" rx="${f1(rx*k)}" ry="${f1(3*k)}" fill="#000" opacity="${f1(.2*k*100)/100}"/>`}
function petSide(kind,name,o,C){
  const t=o.t||0,closed=name==='sleep'||o.face==='sleep';
  const ph=name==='walk'?t*2.2:name==='sniff'?t*.7:0;
  const wagA=(o.wag??(name==='sleep'?0:.6))*Math.sin(t*14)*22;
  const jump=name==='jump',h=(o.h||0)+(jump?14:0);
  const down=name==='sniff'?1:0;
  if(kind==='duck')return duckSide(name,o,C,t,ph,h,closed);
  const cat=kind==='cat';
  let s=petShadow(h,name==='sleep'?27:22);
  if(name==='sleep'){
    const br=Math.sin(t*1.6)*.8;
    // sammenkrøllet: kropp, halen rundt potene, hodet på potene
    s+=pe(48,85-br*.3,28,11.5+br*.4,C.b);
    if(C.st)s+=`<path d="M36,76q3,6 0,12M46,74q3,7 0,13M56,75q3,6 0,12" stroke="${C.d}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>`;
    if(C.sp)s+=pe(42,80,7,4,C.sp,0);
    s+=pl(`M22,88Q26,96 48,95Q66,94 72,92`,cat?5:6,C.b);
    s+=pe(78,92,7,3.4,C.l);
    const hy=82;
    if(cat)s+=`<path d="M66,${hy-8}L68,${hy-19}L75,${hy-10}Z" fill="${C.b}" ${OLP}/><path d="M75,${hy-10}L81,${hy-19}L83,${hy-7}Z" fill="${C.b}" ${OLP}/>`;
    s+=pc(75,hy,11.5,C.b);
    if(!cat)s+=pe(68,hy+1,4.4,8.6,C.d,1,25);
    s+=cat?`<path d="M84,${hy+2.4}l2.6,-1.2l-.2,2.8Z" fill="#ff8fa3"/>`:pe(84.5,hy+3,6.5,5,C.l)+pe(89.6,hy+1.6,2.4,1.9,INK,0);
    s+=pEye(77.6,hy-1,2.2,true);
    return s;
  }
  // bein: hofte/skulder -> fot; gange: fram/tilbake + løft
  const legW=cat?5.6:7,by=-h,bodyY=64+by-(name==='sit'?0:0);
  const leg=(x0,y0,phase,far,front)=>{
    let fx=x0+(front?2:-1),fy=95+by,lift=0;
    if(name==='walk'||name==='sniff'){const a=TAU*(ph+phase);fx+=Math.sin(a)*(name==='walk'?6.5:2.2);lift=Math.max(0,Math.cos(a))*(name==='walk'?3.4:1)}
    if(jump){fx=front?x0+9:x0-9;fy=y0+16;}
    const col=far?C.d:C.b;
    return pl(`M${f1(x0)},${f1(y0)}L${f1(fx)},${f1(fy-lift)}`,legW,col)+pe(fx+(front?1.4:0),fy-lift+.6,legW*.62,legW*.38,far?C.d:C.l,0);
  };
  if(name==='sit'){
    // sittende fra siden: lår, bryst opp, forbein strake
    s+=pl(cat?`M30,90Q16,92 18,80Q20,72 26,74`:`M30,86Q20,82 18,${f1(74-wagA*.2)}`,cat?5:6,C.b);
    s+=pl(`M61,74L61,95`,legW,C.d)+pe(62,95.4,legW*.62,legW*.38,C.d,0);
    s+=pe(44,82,17,13,C.b);
    if(C.st)s+=`<path d="M38,72q4,7 0,14M48,71q4,7 0,14" stroke="${C.d}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>`;
    s+=pe(46,93.6,10,3.6,C.l);
    s+=pe(59,68,11,16,C.b,1,-18)+pe(62,72,6,9,C.l,0,-18);
    s+=pl(`M66,74L66,95`,legW,C.b)+pe(67.4,95.4,legW*.62,legW*.38,C.l,0);
    return s+petHeadSide(cat,C,66,40,o,closed,0);
  }
  // stå/gå/snuse/hoppe
  const tilt=jump?-14:0;
  let g='';
  const tailBase=[29,bodyY-4];
  const tail=cat?`M${tailBase[0]},${tailBase[1]}Q16,${f1(bodyY-6)} 16,${f1(bodyY-20)}Q16,${f1(bodyY-30)} 24,${f1(bodyY-32)}`:`M${tailBase[0]},${tailBase[1]}Q20,${f1(bodyY-8)} 17,${f1(bodyY-20)}`;
  g+=`<g transform="rotate(${f1(-wagA*(down?1.4:1))} ${tailBase[0]} ${f1(tailBase[1])})">${pl(tail,cat?5:6,C.b)}</g>`;
  g+=leg(36,bodyY+4,.5,1,0)+leg(64,bodyY+4,0,1,1);
  g+=pe(50,bodyY,cat?21:23,cat?10.5:12.5,C.b);
  if(C.st)g+=`<path d="M40,${f1(bodyY-10)}q3,7 0,13M50,${f1(bodyY-11)}q3,7 0,14M59,${f1(bodyY-10)}q3,6 0,12" stroke="${C.d}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>`;
  if(C.sp)g+=pe(44,bodyY-3,7,5,C.sp,0);
  g+=pe(52,bodyY+5,14,5,C.l,0);
  g+=leg(40,bodyY+4,0,0,0)+leg(60,bodyY+4,.5,0,1);
  const hx=73+down*6,hy=bodyY-18+down*22;
  if(down)g+=pl(`M64,${f1(bodyY-4)}L${f1(hx-4)},${f1(hy)}`,11,C.b);
  else g+=pe(66,bodyY-9,8,11,C.b,1,30);
  g+=petHeadSide(cat,C,hx,hy,o,closed,down);
  if(down)g+=`<path d="M${f1(hx+16)},${f1(hy+6)}q3,-3 6,-1M${f1(hx+17)},${f1(hy+10)}q3,-2 6,0" stroke="#fffaf0" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".8"/>`;
  s+=tilt?`<g transform="rotate(${tilt} 50 ${f1(bodyY)})">${g}</g>`:g;
  return s;
}
function petHeadSide(cat,C,hx,hy,o,closed,down){
  let s='';
  const happy=o.face==='happy'||(!o.face&&!closed);
  if(cat){
    s+=`<path d="M${f1(hx-9)},${f1(hy-6)}L${f1(hx-7)},${f1(hy-18)}L${f1(hx-1)},${f1(hy-10)}Z" fill="${C.b}" ${OLP}/><path d="M${f1(hx)},${f1(hy-10)}L${f1(hx+6)},${f1(hy-19)}L${f1(hx+9)},${f1(hy-6)}Z" fill="${C.b}" ${OLP}/><path d="M${f1(hx+1.6)},${f1(hy-10)}L${f1(hx+5.4)},${f1(hy-15.4)}L${f1(hx+7)},${f1(hy-8)}Z" fill="#ff9fb2"/>`;
    s+=pc(hx,hy,11.5,C.b);
    s+=pe(hx+8.5,hy+3.5,5,4,C.l,0);
    s+=`<path d="M${f1(hx+11.6)},${f1(hy+1.6)}l2.4,-.6l-.6,2.4Z" fill="#ff8fa3" stroke="#c4546c" stroke-width=".6"/>`;
    s+=`<path d="M${f1(hx+9)},${f1(hy+5)}l9,-1.4M${f1(hx+9)},${f1(hy+6.4)}l8.6,1.4" stroke="#fffaf0" stroke-width=".9" stroke-linecap="round" opacity=".9"/>`;
    s+=pEye(hx+5,hy-1.6,2.1,closed);
    if(happy&&!closed)s+=`<path d="M${f1(hx+9.4)},${f1(hy+5.6)}q1.4,1.6 3,0" stroke="${INK}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    return s;
  }
  s+=pc(hx,hy,12.5,C.b);
  s+=pe(hx+10,hy+4,8.6,6.4,C.l);
  s+=pe(hx+17.4,hy+1.4,2.8,2.2,INK,0);
  if(happy&&!closed&&!down)s+=`<path d="M${f1(hx+9)},${f1(hy+8.4)}q3,2.4 6.6,0" stroke="${INK}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`+pe(hx+12.4,hy+10.6,2,2.6,'#ff7d9a',0);
  s+=pEye(hx+4.6,hy-3,2.3,closed);
  s+=pe(hx-5,hy+1.6,4.6,9,C.d,1,22);
  if(o.collar!==false&&!down)s+=`<path d="M${f1(hx-8)},${f1(hy+9)}l5,6" stroke="${C.collar}" stroke-width="4" stroke-linecap="round"/><circle cx="${f1(hx-3.6)}" cy="${f1(hy+16.6)}" r="2" fill="${GOLD}" stroke="#8a6a12" stroke-width=".6"/>`;
  return s;
}
function duckSide(name,o,C,t,ph,h,closed){
  let s=petShadow(h,20);
  const by=-h,sit=name==='sit'||name==='sleep',bodyY=(sit?82:70)+by;
  const flap=name==='jump'?Math.sin(t*22)*30:name==='walk'?Math.sin(t*8)*4:0;
  if(!sit){
    for(const [x,p] of [[44,.5],[54,0]]){
      let fx=x,lift=0;
      if(name==='walk'||name==='sniff'){const a=TAU*(ph+p);fx+=Math.sin(a)*5;lift=Math.max(0,Math.cos(a))*3}
      const fy=name==='jump'?bodyY+20:95-lift;
      s+=`<path d="M${x},${f1(bodyY+10)}L${f1(fx)},${f1(fy)}" stroke="${C.k}" stroke-width="2.6" stroke-linecap="round"/><path d="M${f1(fx-2)},${f1(fy)}l9,-.4l-3,1.8Z" fill="${C.k}" stroke="#b5641a" stroke-width=".8" stroke-linejoin="round"/>`;
    }
  }
  // kropp: dråpe med halespiss bak
  s+=`<path d="M${f1(24)},${f1(bodyY-10)}Q34,${f1(bodyY-6)} 46,${f1(bodyY-12)}Q70,${f1(bodyY-16)} 70,${f1(bodyY+2)}Q70,${f1(bodyY+15)} 48,${f1(bodyY+15)}Q28,${f1(bodyY+15)} 27,${f1(bodyY)}Q26,${f1(bodyY-6)} 24,${f1(bodyY-10)}Z" fill="${C.b}" ${OLP}/>`;
  s+=`<g transform="rotate(${f1(-flap)} 40 ${f1(bodyY-4)})">${pe(46,bodyY,14,7.5,C.d,1,-8)}</g>`;
  if(name==='sleep'){
    s+=pc(56,bodyY-12,9.5,C.hd||C.b);
    s+=`<path d="M48,${f1(bodyY-10)}q-4,1 -8,4l6,1Z" fill="${C.k}" ${OLP}/>`;
    s+=pEye(58,bodyY-13,1.9,true);
    return s;
  }
  const down=name==='sniff'?1:0,hx=68+down*10,hy=(sit?bodyY-22:bodyY-24)+down*20;
  s+=pl(`M62,${f1(bodyY-6)}L${f1(hx-2)},${f1(hy+4)}`,8,C.hd||C.b);
  s+=pc(hx,hy,10,C.hd||C.b);
  s+=`<path d="M${f1(hx+6)},${f1(hy+1)}Q${f1(hx+16)},${f1(hy-1)} ${f1(hx+18)},${f1(hy+3)}Q${f1(hx+14)},${f1(hy+7)} ${f1(hx+6)},${f1(hy+5)}Z" fill="${C.k}" stroke="#b5641a" stroke-width="1"/>`;
  s+=pEye(hx+3,hy-2.6,2.1,closed);
  if(C.hd)s+=`<path d="M${f1(hx-7)},${f1(hy+9)}q7,3 13,0" stroke="#fff" stroke-width="2" fill="none"/>`;
  else s+=`<path d="M${f1(hx-2)},${f1(hy-10)}q2,-5 5,-3" stroke="${C.d}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  return s;
}
function petFront(kind,name,o,C){
  const t=o.t||0,closed=name==='sleep'||o.face==='sleep';
  const lx=Math.max(-1,Math.min(1,(o.look&&o.look[0])||0)),ly=Math.max(-1,Math.min(1,(o.look&&o.look[1])||0));
  const jump=name==='jump',h=(o.h||0)+(jump?14:0),by=-h;
  const wag=(o.wag??(name==='sleep'?0:.6))*Math.sin(t*14)*20;
  let s=petShadow(h,name==='sleep'?26:20);
  if(kind==='duck'){
    const bY=(name==='sleep'?82:74)+by;
    if(name!=='sleep')s+=pe(43,95+by*.2,6.4,2.6,C.k)+pe(57,95+by*.2,6.4,2.6,C.k);
    const fl=jump?Math.sin(t*22)*25:0;
    s+=`<g transform="rotate(${f1(20+fl)} 34 ${f1(bY-6)})">${pe(32,bY,6,11,C.d)}</g><g transform="rotate(${f1(-20-fl)} 66 ${f1(bY-6)})">${pe(68,bY,6,11,C.d)}</g>`;
    s+=pe(50,bY,19,name==='sleep'?14:17,C.b);
    s+=pe(50,bY+4,11,9,C.l,0);
    const hy=(name==='sleep'?66:46)+by,hx=50+lx*3;
    s+=pc(hx,hy,13,C.hd||C.b);
    s+=`<path d="M${f1(hx-2)},${f1(hy-13)}q2,-6 6,-4" stroke="${C.d}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    s+=pEye(hx-5+lx*1.6,hy-2+ly,2.3,closed)+pEye(hx+5+lx*1.6,hy-2+ly,2.3,closed);
    s+=pe(hx+lx*1.2,hy+6.4,8,3.8,C.k)+`<path d="M${f1(hx-6+lx)},${f1(hy+6.6)}h${f1(12)}" stroke="#b5641a" stroke-width="1" stroke-linecap="round"/>`;
    if(name==='sleep')s+=`<path d="M${f1(hx+9)},${f1(hy-10)}" />`;
    return s;
  }
  const cat=kind==='cat';
  const hx=50+lx*2.4,hy=(name==='sleep'?72:45)+by;
  if(name==='sleep'){
    s+=pl(`M74,90Q84,84 80,76`,cat?5:6,C.b);
    s+=pe(50,86,27,10.5,C.b);
    if(C.st)s+=`<path d="M34,79q3,5 0,10M66,79q-3,5 0,10" stroke="${C.d}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".7"/>`;
    s+=pe(40,93,7,3.4,C.l)+pe(60,93,7,3.4,C.l);
  }else{
    // hale som stikker fram på siden, bakbein, bryst
    s+=`<g transform="rotate(${f1(wag)} 62 88)">${pl(cat?`M62,88Q80,88 78,72Q77,64 82,60`:`M62,88Q74,84 76,72`,cat?5:6,C.b)}</g>`;
    s+=pe(37,87+by*.3,11,8.5,C.b)+pe(63,87+by*.3,11,8.5,C.b);
    s+=pe(50,73+by,15,18,C.b);
    if(C.sp)s+=pe(58,68+by,5,6,C.sp,0);
    s+=pe(50,76+by,8,11,C.l,0);
    if(C.st)s+=`<path d="M38,66q-3,5 0,9M62,66q3,5 0,9" stroke="${C.d}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".7"/>`;
    if(jump){s+=pl(`M44,${f1(70+by)}L38,${f1(60+by)}`,cat?5.6:7,C.b)+pl(`M56,${f1(70+by)}L62,${f1(60+by)}`,cat?5.6:7,C.b)}
    else{const lw=cat?5.6:7;s+=pl(`M44,${f1(76+by)}L44,94`,lw,C.b)+pl(`M56,${f1(76+by)}L56,94`,lw,C.b)+pe(44,94.6,4.6,2.6,C.l)+pe(56,94.6,4.6,2.6,C.l)}
    if(!cat&&o.collar!==false)s+=`<path d="M38.6,${f1(58+by)}Q50,${f1(65+by)} 61.4,${f1(58+by)}" stroke="${C.collar}" stroke-width="3.6" fill="none" stroke-linecap="round"/><circle cx="50" cy="${f1(63.6+by)}" r="2.3" fill="${GOLD}" stroke="#8a6a12" stroke-width=".6"/>`;
  }
  // hode
  if(cat){
    s+=`<path d="M${f1(hx-14)},${f1(hy-4)}L${f1(hx-12)},${f1(hy-21)}L${f1(hx-3)},${f1(hy-12)}Z" fill="${C.b}" ${OLP}/><path d="M${f1(hx+14)},${f1(hy-4)}L${f1(hx+12)},${f1(hy-21)}L${f1(hx+3)},${f1(hy-12)}Z" fill="${C.b}" ${OLP}/>`+
      `<path d="M${f1(hx-11.4)},${f1(hy-8)}L${f1(hx-10.6)},${f1(hy-16.4)}L${f1(hx-5.6)},${f1(hy-11.6)}Z" fill="#ff9fb2"/><path d="M${f1(hx+11.4)},${f1(hy-8)}L${f1(hx+10.6)},${f1(hy-16.4)}L${f1(hx+5.6)},${f1(hy-11.6)}Z" fill="#ff9fb2"/>`;
    s+=pe(hx,hy,15.5,14,C.b);
    if(C.sp)s+=pe(hx-7,hy-6,5,4,C.sp,0);
    if(C.st)s+=`<path d="M${f1(hx-4)},${f1(hy-13)}v5M${f1(hx)},${f1(hy-14)}v6M${f1(hx+4)},${f1(hy-13)}v5" stroke="${C.d}" stroke-width="2" stroke-linecap="round" opacity=".75"/>`;
    s+=pe(hx+lx*1.4,hy+5,7,5,C.l,0);
    s+=`<path d="M${f1(hx-1.8+lx*1.4)},${f1(hy+2.4)}h3.6l-1.8,2.2Z" fill="#ff8fa3" stroke="#c4546c" stroke-width=".6" stroke-linejoin="round"/>`;
    if(!closed)s+=`<path d="M${f1(hx-3.4+lx*1.4)},${f1(hy+6)}q1.7,1.8 3.4,0q1.7,1.8 3.4,0" stroke="${INK}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    s+=`<path d="M${f1(hx-6)},${f1(hy+4)}l-10,-1.6M${f1(hx-6)},${f1(hy+6)}l-9.6,1.6M${f1(hx+6)},${f1(hy+4)}l10,-1.6M${f1(hx+6)},${f1(hy+6)}l9.6,1.6" stroke="#fffaf0" stroke-width=".9" stroke-linecap="round" opacity=".9"/>`;
    s+=pEye(hx-6+lx*2,hy-2.4+ly*1.4,2.5,closed)+pEye(hx+6+lx*2,hy-2.4+ly*1.4,2.5,closed);
    return s;
  }
  s+=pe(hx-14,hy+2,5.4,11,C.d,1,18)+pe(hx+14,hy+2,5.4,11,C.d,1,-18);
  s+=pc(hx,hy,15.5,C.b);
  if(C.sp)s+=pe(hx+6,hy-6,5.5,5,C.sp,0);
  s+=pe(hx+lx*1.6,hy+7,8.6,6.6,C.l);
  s+=pe(hx+lx*2,hy+3.4,3.8,2.7,INK,0);
  if(!closed)s+=`<path d="M${f1(hx-4+lx*2)},${f1(hy+8.6)}q2,2.4 4,0q2,2.4 4,0" stroke="${INK}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`+(o.face==='happy'?pe(hx+lx*2,hy+11.6,2.2,2.8,'#ff7d9a',0):'');
  s+=pEye(hx-6+lx*2,hy-3.4+ly*1.4,2.6,closed)+pEye(hx+6+lx*2,hy-3.4+ly*1.4,2.6,closed);
  return s;
}

// ───────────────────────── navn ─────────────────────────
// Korte, vennlige og varierte navn (byens innbyggere, bursdagsbarn). Deterministisk: samme seed gir samme navn.
const NAMES=['Pip','Lulu','Bo','Nina','Otto','Milo','Tess','Juno','Remy','Ivy','Kit','Bea','Hugo','Lena','Fynn','Mira','Theo','Zola','Arlo','Elsa',
  'Rudi','Pia','Noor','Taro','Wren','Ollie','Suki','Max','Ada','Leo','Nell','Ravi','Yuki','Dot','Gus','Hana','Iggy','Joss','Kira','Lou',
  'Mabel','Nico','Opal','Pablo','Quinn','Rosa','Sami','Tilly','Uma','Vik','Willa','Xavi','Yara','Ziggy','Alma','Benny','Cleo','Dex','Edie','Flo',
  'Gigi','Hal','Ines','Jazz','Kai','Lotta','Momo','Nils','Olive','Pepe','Rue','Sid','Toto','Ulla','Vera','Wally','Ziva','Abe','Bibi','Coco',
  'Dino','Effie','Fritz','Greta','Hope','Indy','Jules','Kofi','Lark','Mika','Nana','Oskar','Polly','Rex','Sunny','Tove','Vito','Winnie','Zeke','Amos',
  'Bree','Cosmo','Daisy','Enzo','Fern','Gil','Hattie','Ike','June','Kemi','Lumi','Moss','Nova','Oona','Penny','Rafa','Sol','Tag','Una','Viggo'];
const PETNAMES={dog:['Biscuit','Waffles','Pickles','Scout','Rolo','Muffin','Barkley','Noodle','Peanut','Pretzel','Sausage','Bingo'],
  cat:['Mittens','Whiskers','Pudding','Socks','Tofu','Marmalade','Pebble','Mochi','Velvet','Purrcy','Sardine','Nimbus'],
  duck:['Quackers','Puddles','Dumpling','Waddles','Bubbles','Ducky','Splash','Nugget','Paddle','Sunny']};
const strHash=x=>{if(typeof x==='number')return hash(x|0,(x*1000)%1000|0);let h=2166136261;for(const ch of String(x)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0}return hash(h,0x9e37)};
// setNamer(fn): store.nameFor (én kilde for navn i hele spillet); fn(seed) -> {name} | string. Uten den: egen liste.
let namer=null;
export function setNamer(fn){namer=typeof fn==='function'?fn:null}
export function nameFor(seed){if(namer){try{const r=namer(seed);const n=typeof r==='string'?r:r&&r.name;if(n)return n}catch(e){}}return NAMES[strHash(seed)%NAMES.length]}
export function petNameFor(seed,kind='dog'){const L=PETNAMES[kind]||PETNAMES.dog;return L[strHash('pet'+seed)%L.length]}

// figures.js – tegning av figurene som SVG-strenger i en 100×100-rute (fot ved y≈96).
// Ren modul: ingen DOM, ingen tilstand. Se SPEC.md for API.
//
//   fig(color, pose, seed, look?)      forfra
//   figSide(color, pose, seed, look?)  fra siden mot høyre (speil med mirror())
//   mirror(svg)
//   poses(colorGrid, t, A, extra?)     poser for hele brettet (hender, blikk, tomgang)
//   tileSvg(tile, pose, t, opts?)      figur + spesialpynt + hindring
//   HOODS                              hettene i garderoben

export const COLS=['#ef476f','#ffc43d','#1fc98e','#3fa7f5','#a46cf0','#ff8a4c'];
export const GLYPH=['●','▲','■','◆','★','✚'];
export const HOODS=[
  {id:'bear',name:'Bjørn',unlockStars:0},
  {id:'bunny',name:'Kanin',unlockStars:6},
  {id:'cat',name:'Katt',unlockStars:15},
  {id:'frog',name:'Frosk',unlockStars:30},
  {id:'dino',name:'Dino',unlockStars:45},
  {id:'unicorn',name:'Enhjørning',unlockStars:70},
];

const BL=0,BR=100;   // kvadratiske ruter
const SKIN=['#f6d3b3','#e3b08a','#c68863','#94603f','#5f3c28'];
const HAIR=['#2b1d16','#6b3e1f','#d9a441','#1b1b1b','#a3471f'];
const INK='#2a1d1d',MOUTH='#7a2434',LINE='#3a2222',GOLD='#f4c430',HONEY='#f4a72c';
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

const palCache=new Map();
function pal(ci,seed){
  const key=ci*31+(seed%5)*7+((seed*3+1)%5);
  let p=palCache.get(key);
  if(!p){const col=COLS[ci]||COLS[0];
    p={col,dk:shade(col,.68),dk2:shade(col,.52),mid:shade(col,.82),lt:shade(col,1.18),pale:mix(col,'#ffffff',.55),
      skin:SKIN[seed%5],hair:HAIR[(seed*3+1)%5]};
    palCache.set(key,p)}
  return p;
}

// Lem fra ledd J til mål E med lengde L: armer bøyes i albuen når målet er nært. Bein er alltid strake.
function limb(J,E,L,side,isLeg,straight){
  const d=dist(J,E)||0.01,mx=(J[0]+E[0])/2,my=(J[1]+E[1])/2;
  if(d>=L-0.5||isLeg||straight)return `M${P(J)}L${P(E)}`;
  const h=Math.sqrt((L/2)**2-(d/2)**2),ux=(E[0]-J[0])/d,uy=(E[1]-J[1])/d;
  let px=-uy,py=ux;
  const score=(x,y)=>x*side+y*.6;
  if(score(-px,-py)>score(px,py)){px=-px;py=-py}
  return `M${P(J)}Q${f1(mx+px*h*1.6)},${f1(my+py*h*1.6)} ${P(E)}`;
}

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

// Fra siden (mot høyre). Hodets sentrum (49,hy).
function hoodSide(id,hy,p,o){
  const {col,dk,dk2,pale}=p,closed=o.blink||o.face==='sleep';
  switch(id){
    case 'bunny':
      return {back:`<g transform="rotate(-10 47 ${f1(hy-14)})"><ellipse cx="47" cy="${f1(hy-22.5)}" rx="4.4" ry="9" fill="${dk}"/></g>`+
        `<g transform="rotate(-30 41 ${f1(hy-12)})"><ellipse cx="41" cy="${f1(hy-21.8)}" rx="5" ry="9.8" fill="${col}"/><ellipse cx="41.6" cy="${f1(hy-21)}" rx="2.3" ry="6.4" fill="#ffb3c4" opacity=".85"/></g>`,front:''};
    case 'cat':
      return {back:`<path d="M47,${f1(hy-16)}L54.5,${f1(hy-25)}L58,${f1(hy-12)}Z" fill="${dk}" stroke="${dk}" stroke-width="3" stroke-linejoin="round"/>`+
        `<path d="M33.8,${f1(hy-7.5)}L36,${f1(hy-25)}L47,${f1(hy-15.6)}Z" fill="${col}" stroke="${col}" stroke-width="3" stroke-linejoin="round"/><path d="M37,${f1(hy-11)}L38,${f1(hy-20.6)}L43.6,${f1(hy-15)}Z" fill="#ffb3c4" opacity=".8"/>`,front:''};
    case 'frog':{
      const cx=54.5,cy=hy-15.4;
      return {back:`<circle cx="44.5" cy="${f1(hy-15)}" r="5.8" fill="${dk}"/>`,
        front:`<circle cx="${cx}" cy="${f1(cy)}" r="6.4" fill="${col}"/><circle cx="${cx+.6}" cy="${f1(cy-.4)}" r="4.3" fill="#fff"/>`+
          (closed?`<path d="M${cx-3.8},${f1(cy-.6)}A4.4,4.4 0 0 1 ${cx+5},${f1(cy-.6)}Z" fill="${col}"/><path d="M${cx-3.4},${f1(cy-.4)}h7.8" stroke="${dk}" stroke-width="1.3" stroke-linecap="round"/>`
            :`<circle cx="${cx+2}" cy="${f1(cy-.3+(o.ly||0)*.6)}" r="2.2" fill="${INK}"/><circle cx="${cx+2.7}" cy="${f1(cy-1.1+(o.ly||0)*.6)}" r=".7" fill="#fff"/>`)};
    }
    case 'dino':{
      const sp=mix(col,'#ffffff',.5);let s='';
      for(const [a,z] of [[-98,5.6],[-128,7],[-158,6.6],[172,5.4],[144,4]]){
        const r=a*Math.PI/180,w=.21,R=16.2;
        const b1=[49+R*Math.cos(r-w),hy+R*Math.sin(r-w)],b2=[49+R*Math.cos(r+w),hy+R*Math.sin(r+w)],tp=[49+(R+z+1)*Math.cos(r),hy+(R+z+1)*Math.sin(r)];
        s+=`<path d="M${P(b1)}L${P(tp)}L${P(b2)}Z" fill="${sp}" stroke="${sp}" stroke-width="2.2" stroke-linejoin="round"/>`;
      }
      return {back:s,front:'',body:sp};
    }
    case 'unicorn':
      return {back:`<circle cx="35.4" cy="${f1(hy-10)}" r="4.8" fill="#ff9ec7"/><circle cx="32.6" cy="${f1(hy-1.5)}" r="4.6" fill="#c9a3ff"/><circle cx="33.6" cy="${f1(hy+7)}" r="4.2" fill="#8fe3c8"/>`+
        `<path d="M37,${f1(hy-10)}L38.6,${f1(hy-21.5)}L46.5,${f1(hy-15.4)}Z" fill="${col}" stroke="${col}" stroke-width="2.6" stroke-linejoin="round"/><path d="M39.4,${f1(hy-12.5)}L40.2,${f1(hy-18.4)}L44,${f1(hy-15.2)}Z" fill="${pale}"/>`,
        front:`<path d="M52.6,${f1(hy-16.4)}L63.8,${f1(hy-30.5)}L59.8,${f1(hy-12.6)}Q56,${f1(hy-13.6)} 52.6,${f1(hy-16.4)}Z" fill="#ffe38a" stroke="#e0a92a" stroke-width="1.1" stroke-linejoin="round"/><path d="M55,${f1(hy-18.4)}l4.8,2M57.4,${f1(hy-22.4)}l3.6,1.4M59.8,${f1(hy-26.2)}l2.2,.9" stroke="#e0a92a" stroke-width="1.1" stroke-linecap="round"/>`};
    default:
      return {back:`<circle cx="54" cy="${f1(hy-16)}" r="4.4" fill="${dk2}"/><circle cx="41" cy="${f1(hy-14)}" r="5.2" fill="${col}"/><circle cx="41" cy="${f1(hy-14)}" r="2.5" fill="${dk}"/>`,front:''};
  }
}

// ───────────────────────── spesialpynt ─────────────────────────
const star=(cx,cy,r,fill)=>{let d='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;d+=(i?'L':'M')+f1(cx+rr*Math.cos(a))+','+f1(cy+rr*Math.sin(a))}return `<path d="${d}Z" fill="${fill}"/>`};
const twinkle=(cx,cy,r,fill,op)=>`<path d="M${f1(cx)},${f1(cy-r)}Q${f1(cx+r*.18)},${f1(cy-r*.18)} ${f1(cx+r)},${f1(cy)}Q${f1(cx+r*.18)},${f1(cy+r*.18)} ${f1(cx)},${f1(cy+r)}Q${f1(cx-r*.18)},${f1(cy+r*.18)} ${f1(cx-r)},${f1(cy)}Q${f1(cx-r*.18)},${f1(cy-r*.18)} ${f1(cx)},${f1(cy-r)}Z" fill="${fill}" opacity="${f1(op)}"/>`;

// Bærerens hjelm (forfra): lys hjelm med fargestripe og skjerm
const helmetFront=(hx,hy,p)=>`<path d="M${f1(hx-18.6)},${f1(hy-3)}A18.6,18.6 0 0 1 ${f1(hx+18.6)},${f1(hy-3)}Z" fill="#fff4dc"/><path d="M${f1(hx-3.2)},${f1(hy-21.4)}h6.4v18.4h-6.4Z" fill="${p.dk}"/><path d="M${f1(hx-14)},${f1(hy-13)}a15,15 0 0 1 8,-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/><rect x="${f1(hx-20)}" y="${f1(hy-4.6)}" width="40" height="4.2" rx="2.1" fill="#e9d2a6"/>`;
const helmetSide=(hy,p)=>`<path d="M30.6,${f1(hy-2)}A18.6,18.6 0 0 1 67.6,${f1(hy-3.6)}Z" fill="#fff4dc"/><path d="M35,${f1(hy-14.5)}Q49,${f1(hy-25)} 62.5,${f1(hy-13)}" stroke="${p.dk}" stroke-width="5.6" fill="none"/><path d="M30,${f1(hy-3.6)}L71,${f1(hy-4.6)}" stroke="#e9d2a6" stroke-width="4.2" stroke-linecap="round"/>`;
// Dirigentens flosshatt (forfra og fra siden), litt på snei
const topHat=(cx,cy,tilt,p)=>`<g transform="rotate(${tilt} ${f1(cx)} ${f1(cy)})"><ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="13" ry="3.4" fill="#231a2b"/><path d="M${f1(cx-8.4)},${f1(cy)}L${f1(cx-9.2)},${f1(cy-16)}Q${f1(cx)},${f1(cy-18.2)} ${f1(cx+9.2)},${f1(cy-16)}L${f1(cx+8.4)},${f1(cy)}Q${f1(cx)},${f1(cy+1.8)} ${f1(cx-8.4)},${f1(cy)}Z" fill="#2e2338"/><path d="M${f1(cx-8.6)},${f1(cy-5.6)}Q${f1(cx)},${f1(cy-3.8)} ${f1(cx+8.6)},${f1(cy-5.6)}L${f1(cx+8.4)},${f1(cy-1.4)}Q${f1(cx)},${f1(cy+.4)} ${f1(cx-8.4)},${f1(cy-1.4)}Z" fill="${p.col}"/><path d="M${f1(cx-5.6)},${f1(cy-14.6)}L${f1(cx-5.4)},${f1(cy-7.4)}" stroke="#ffffff" stroke-opacity=".28" stroke-width="2.2" stroke-linecap="round"/></g>`;
const baton=(H,dir)=>{const E=[H[0]+dir[0],H[1]+dir[1]];return `<path d="M${P(H)}L${P(E)}" stroke="#3b2a1a" stroke-width="3.6" stroke-linecap="round"/><path d="M${P(lerpP(H,E,.4))}L${P(E)}" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round"/><circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="2.2" fill="#3b2a1a"/>`};
const ring=(H)=>`<circle cx="${f1(H[0])}" cy="${f1(H[1]+6.4)}" r="6.4" fill="none" stroke="#b07a10" stroke-width="3.4"/><circle cx="${f1(H[0])}" cy="${f1(H[1]+6.4)}" r="6.4" fill="none" stroke="${GOLD}" stroke-width="2"/>`;
const liftBadge=(x,y)=>`<g transform="translate(${f1(x)},${f1(y)})"><circle r="7.6" fill="${HONEY}" stroke="#2a1700" stroke-opacity=".35" stroke-width="1.2"/><path d="M0,4.6V-4M-3.8,-.4L0,-4.4L3.8,-.4" stroke="#2a1700" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
// Sirkuskrage: bølget krage i hvitt og honning rundt halsen
function collar(cx,cy,w){let s='';const n=7;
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
    default:return `<path d="M${f1(x)},${f1(y-2.6)}v5.2M${f1(x-2.6)},${f1(y)}h5.2" stroke="${fill}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
}

// ───────────────────────── ansikt ─────────────────────────
function faceFront(hx,fy,o){
  const lx=o.lx||0,ly=o.ly||0,face=o.face||'smile';
  const ex=[hx-4.2+lx,hx+4.2+lx],ey=fy-1+ly;
  const openEye=x=>`<ellipse cx="${f1(x)}" cy="${f1(ey)}" rx="1.9" ry="2.5" fill="${INK}"/><circle cx="${f1(x+.6)}" cy="${f1(ey-1)}" r=".7" fill="#fff"/>`;
  const shut=x=>`<path d="M${f1(x-1.9)},${f1(fy-1)}q1.9,.7 3.8,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  const sleepy=x=>`<path d="M${f1(x-2.1)},${f1(fy-.6)}q2.1,1.9 4.2,0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  const glad=x=>`<path d="M${f1(x-2)},${f1(fy)}q2,-2.8 4,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  let eyes,brow='';
  if(face==='sleep')eyes=sleepy(hx-4.2)+sleepy(hx+4.2);
  else if(o.blink||face==='blink')eyes=shut(hx-4.2+lx)+shut(hx+4.2+lx);
  else if(face==='content')eyes=glad(hx-4.2)+glad(hx+4.2);
  else if(face==='strain')eyes=`<path d="M${f1(hx-6)},${f1(fy-3)}l3.2,1.8l-3.2,1.8M${f1(hx+6)},${f1(fy-3)}l-3.2,1.8l3.2,1.8" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if(o.wink)eyes=openEye(ex[0])+glad(hx+4.2+lx*.5);
  else eyes=openEye(ex[0])+openEye(ex[1]);
  if(face==='grumpy')brow=`<path d="M${f1(hx-7)},${f1(fy-6)}l5,1.6M${f1(hx+7)},${f1(fy-6)}l-5,1.6" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`;
  if(face==='stubborn')brow=`<path d="M${f1(hx-7.2)},${f1(fy-6.4)}l5.4,2.2M${f1(hx+7.2)},${f1(fy-6.4)}l-5.4,2.2" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
  if(face==='dreamy')brow=`<path d="M${f1(hx-6.4)},${f1(fy-5.6)}q2,-1.4 4,-.6M${f1(hx+6.4)},${f1(fy-5.6)}q-2,-1.4 -4,-.6" stroke="${INK}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".7"/>`;
  const mouth=face==='open'?`<path d="M${f1(hx-3.6)},${f1(fy+3.6)}q3.6,5.5 7.2,0z" fill="${MOUTH}"/>`
    :face==='happy'?`<path d="M${f1(hx-4.5)},${f1(fy+3.2)}q4.5,5 9,0z" fill="${MOUTH}"/><path d="M${f1(hx-2.2)},${f1(fy+5.6)}q2.2,1.2 4.4,0" stroke="#ff8fa0" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
    :face==='strain'?`<path d="M${f1(hx-3.5)},${f1(fy+4.5)}h7" stroke="${LINE}" stroke-width="1.7" stroke-linecap="round"/>`
    :face==='grumpy'?`<path d="M${f1(hx-3.5)},${f1(fy+6)}q3.5,-3 7,0" stroke="${LINE}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`
    :face==='stubborn'?`<path d="M${f1(hx-3.6)},${f1(fy+5.4)}q3.6,-1.3 7.2,0" stroke="${LINE}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    :face==='sleep'?`<ellipse cx="${f1(hx+.4)}" cy="${f1(fy+5)}" rx="1.4" ry="1.7" fill="${MOUTH}"/>`
    :o.wink?`<path d="M${f1(hx-3.4)},${f1(fy+3.6)}q4,3.6 7.4,-.8" stroke="${LINE}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`
    :`<path d="M${f1(hx-3.5)},${f1(fy+3.8)}q3.5,3.2 7,0" stroke="${LINE}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
  return eyes+brow+mouth;
}

// ───────────────────────── forfra ─────────────────────────
// o: LH RH LF RF (mål), by (hukning), hx (hodets x), face, lx/ly (blikk), blink, wink, rot [grader,cx,cy],
//    lean, shadow, straight (strake armer), tilt (hodet på skakke), thumb ('L'|'R'), armW (ekstra armtykkelse)
function drawFront(ci,o={},seed=0,look={},kind){
  const p=pal(ci,seed),{col,dk,lt,skin,hair}=p;
  const by=o.by||0,hx=o.hx??50;
  const SL=[40,47+by],SR=[60,47+by],HL=[45,72+by],HR=[55,72+by];
  const LH=o.LH||[37,74+by],RH=o.RH||[63,74+by],LF=o.LF||[43,95],RF=o.RF||[57,95];
  const hy=29+by,fy=31.5+by;
  const shoe=(q,s)=>`<ellipse cx="${f1(q[0]+s*1.5)}" cy="${f1(q[1])}" rx="6.8" ry="4.2" fill="#f4f0e8"/><path d="M${f1(q[0]+s*1.5-6.6)},${f1(q[1]+1.6)}h13.2" stroke="#2a1d2e" stroke-width="2" stroke-linecap="round"/><ellipse cx="${f1(q[0]+s*1.5-s*2.2)}" cy="${f1(q[1]-1.6)}" rx="2.2" ry="1" fill="#fff" opacity=".9"/>`;
  const aw=o.armW||(kind==='bearer'?2.6:0);
  const hand=(H,side)=>{
    if(o.thumb===(side<0?'L':'R')){const s=side,x=H[0],y=H[1];   // knyttneve med tommelen opp
      return `<rect x="${f1(x-5.2)}" y="${f1(y-4)}" width="10.4" height="8.6" rx="3.8" fill="${skin}"/><path d="M${f1(x+s*3.4)},${f1(y-1.6)}h${f1(-s*3)}M${f1(x+s*3.4)},${f1(y+1.4)}h${f1(-s*3)}" stroke="${INK}" stroke-opacity=".3" stroke-width=".8" stroke-linecap="round"/><path d="M${f1(x-s*2.6)},${f1(y-2.6)}L${f1(x-s*3.4)},${f1(y-8.6)}" stroke="${skin}" stroke-width="4" stroke-linecap="round"/>`}
    return `<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>`};
  const arm=(S,H,side,show)=>{if(!show)return '';const d=limb(S,H,31,side,0,o.straight);
    return `<path d="${d}" fill="none" stroke="${dk}" stroke-width="${f1(12.5+aw)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(9+aw)}" stroke-linecap="round" stroke-linejoin="round"/>`+
      (kind==='bearer'?`<path d="${d}" fill="none" stroke="${lt}" stroke-width="2" stroke-linecap="round" opacity=".55" stroke-dasharray="0 9 7 99"/>`:'')+hand(H,side)};
  const up=(H)=>H[1]<36;
  const tr=[o.lean?`rotate(${f1(o.lean)} 50 96)`:'',o.rot?`rotate(${f1(o.rot[0])} ${f1(o.rot[1])} ${f1(o.rot[2])})`:''].join(' ').trim();
  const hood=hoodFront(look.hood||'bear',hx,hy,p,o);
  // kropp
  const body=`<path d="M38,${f1(42+by)}Q50,${f1(37+by)} 62,${f1(42+by)}L65.5,${f1(69+by)}Q50,${f1(80+by)} 34.5,${f1(69+by)}Z" fill="${col}"/>
  <path d="M55,${f1(40+by)}Q62,${f1(42+by)} 63,${f1(46+by)}L65.5,${f1(69+by)}Q60,${f1(74+by)} 55,${f1(75.5+by)}Z" fill="${dk}" opacity=".35"/>
  <path d="M39.6,${f1(45+by)}Q38.4,${f1(56+by)} 37.6,${f1(66+by)}" stroke="${lt}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".45"/>
  <rect x="41" y="${f1(61+by)}" width="18" height="8" rx="4" fill="${dk}" opacity=".45"/>
  <path d="M50,${f1(45+by)}v15" stroke="${dk}" stroke-width="1.4"/><circle cx="50" cy="${f1(56+by)}" r="4.5" fill="#ffffffe0"/>${glyph(ci,50,56+by,dk)}`;
  let bodyDeco='';
  if(kind==='acrobat'){
    bodyDeco=`<path d="M38.6,${f1(45.5+by)}L43.4,${f1(41.4+by)}L65,${f1(62.6+by)}L65.6,${f1(68.6+by)}Z" fill="#fffaf0" opacity=".95"/>${star(46.4,48.4+by,3.1,HONEY)}${star(53.6,55.4+by,3.1,HONEY)}${star(60.6,62.2+by,2.8,HONEY)}`;
  }
  const neckDeco=kind==='circus'?collar(hx,47.6+by,32):'';
  // hode (følger hx/by, kan vippes)
  const head=`<g${o.tilt?` transform="rotate(${f1(o.tilt)} ${f1(hx)} ${f1(hy+16)})"`:''}>
  ${hood.back}
  <circle cx="${f1(hx)}" cy="${f1(hy)}" r="17" fill="${col}"/>
  <path d="M${f1(hx-15)},${f1(hy-6)}a17,17 0 0 1 22,-10" stroke="${lt}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
  <ellipse cx="${f1(hx)}" cy="${f1(fy)}" rx="12.6" ry="12" fill="${dk}"/>
  <ellipse cx="${f1(hx)}" cy="${f1(fy+.6)}" rx="11" ry="10.6" fill="${skin}"/>
  <path d="M${f1(hx-10.5)},${f1(fy-4)}q4,-7 10.5,-6q6.5,-1 10.5,6q-5,-3.5 -10.5,-3q-5.5,-.5 -10.5,3z" fill="${hair}"/>
  <circle cx="${f1(hx-7)}" cy="${f1(fy+3.2)}" r="2.3" fill="#ff7a8a" opacity=".45"/><circle cx="${f1(hx+7)}" cy="${f1(fy+3.2)}" r="2.3" fill="#ff7a8a" opacity=".45"/>
  ${faceFront(hx,fy,o)}
  ${kind==='bearer'?helmetFront(hx,hy,p):''}
  ${kind==='conductor'&&look.hood==='unicorn'?'':hood.front}
  ${kind==='conductor'?topHat(hx+1.5,hy-13.2,-9,p):''}
  </g>`;
  let topDeco='';
  if(kind==='conductor')topDeco+=baton(RH,RH[1]<36?[8,-15]:[13,-13]);
  if(kind==='acrobat')topDeco+=ring(LH)+ring(RH);
  if(kind==='bearer')topDeco+=liftBadge(85,17);
  return `<g${tr?` transform="${tr}"`:''}>
  ${o.shadow===false?'':`<ellipse cx="50" cy="97.5" rx="17" ry="3.2" fill="#0005"/>`}
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="${dk}" stroke-width="11">
    <path d="${limb(HL,LF,28,-1,1)}"/><path d="${limb(HR,RF,28,1,1)}"/></g>
  ${shoe(LF,-1)}${shoe(RF,1)}
  ${body}${bodyDeco}
  ${arm(SL,LH,-1,!up(LH))}${arm(SR,RH,1,!up(RH))}
  ${head}${neckDeco}
  ${arm(SL,LH,-1,up(LH))}${arm(SR,RH,1,up(RH))}
  <path d="M${f1(hx-5)},${f1(hy+13)}l-1,7M${f1(hx+5)},${f1(hy+13)}l1,7" stroke="#fffc" stroke-width="1.3" stroke-linecap="round"/>
  <circle cx="${f1(hx-6)}" cy="${f1(hy+20.5)}" r="1.4" fill="#fff"/><circle cx="${f1(hx+6)}" cy="${f1(hy+20.5)}" r="1.4" fill="#fff"/>
  ${topDeco}
  </g>`;
}
export function fig(color,pose={},seed=0,look={}){return drawFront(color,pose||{},seed,look||{},look&&look.kind)}

// ───────────────────────── fra siden ─────────────────────────
// o: sw (gangfase -1..1), NH/FH (nær/fjern hånd), by, face, blink, lean, ly, shadow
function drawSide(ci,o={},seed=0,look={},kind){
  const p=pal(ci,seed),{col,dk,dk2,mid,lt,skin,hair}=p;
  const by=o.by||0,sw=o.sw||0,face=o.face||'smile';
  const HIP=[50,72+by],SH=[52,46+by],SHF=[49,47+by];
  const NF=o.NF||[50+sw*11,95-Math.max(0,sw)*5],FF=o.FF||[50-sw*11,95-Math.max(0,-sw)*5];
  const NH=o.NH||[52-sw*13,72+by],FH=o.FH||[50+sw*13,71+by];
  const shoe=(q,c)=>`<ellipse cx="${f1(q[0]+3)}" cy="${f1(q[1])}" rx="8" ry="4" fill="${c}"/><path d="M${f1(q[0]-5)},${f1(q[1]+2)}h16" stroke="#2a1d2e" stroke-width="2" stroke-linecap="round"/>`;
  const line=(a,b,c,w)=>`<path d="M${P(a)}L${P(b)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  const aw=kind==='bearer'?2.4:0;
  const hy=29+by,fy=31.5+by,ly=o.ly||0;
  const closed=o.blink||face==='blink'||face==='sleep';
  const eye=face==='sleep'?`<path d="M60.6,${f1(fy-1)}q1.9,1.8 3.8,0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
    :closed?`<path d="M60.8,${f1(fy-1.5)}q1.7,.6 3.4,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    :face==='content'?`<path d="M60.6,${f1(fy-1)}q2,-2.6 4,0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    :`<ellipse cx="62.6" cy="${f1(fy-1.5+ly)}" rx="1.8" ry="2.4" fill="${INK}"/><circle cx="63.2" cy="${f1(fy-2.4+ly)}" r=".6" fill="#fff"/>`;
  const brow=face==='stubborn'||face==='grumpy'?`<path d="M59.4,${f1(fy-7)}l5.4,2" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`:'';
  const mouth=face==='happy'||face==='open'?`<path d="M60.5,${f1(fy+4)}q3,4 6,-.5z" fill="${MOUTH}"/>`
    :face==='sleep'?`<ellipse cx="63.4" cy="${f1(fy+5)}" rx="1.2" ry="1.5" fill="${MOUTH}"/>`
    :face==='stubborn'||face==='grumpy'||face==='strain'?`<path d="M61,${f1(fy+5)}q2.6,-1 5.2,0" stroke="${LINE}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    :`<path d="M61,${f1(fy+4.5)}q2.6,2.4 5.2,-.4" stroke="${LINE}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  const hood=hoodSide(look.hood||'bear',hy,p,o);
  const tr=[o.lean?`rotate(${f1(o.lean)} 50 96)`:'',o.rot?`rotate(${f1(o.rot[0])} ${f1(o.rot[1])} ${f1(o.rot[2])})`:''].join(' ').trim();
  let backSpikes='';
  if(hood.body)for(const y of [47,55.5,64])backSpikes+=`<path d="M41.2,${f1(y-3.4+by)}L35.4,${f1(y+by)}L40.4,${f1(y+3.4+by)}Z" fill="${hood.body}" stroke="${hood.body}" stroke-width="2" stroke-linejoin="round"/>`;
  let bodyDeco='';
  if(kind==='acrobat')bodyDeco=`<path d="M44,${f1(41+by)}L50,${f1(39.4+by)}L61.4,${f1(66+by)}L57,${f1(72+by)}Z" fill="#fffaf0" opacity=".95"/>${star(50,48+by,2.8,HONEY)}${star(55.4,59+by,2.8,HONEY)}`;
  const neckDeco=kind==='circus'?collar(53,47.4+by,20):'';
  let topDeco='';
  if(kind==='conductor')topDeco+=baton(NH,[13,-12]);
  if(kind==='acrobat')topDeco+=ring(NH);
  return `<g${tr?` transform="${tr}"`:''}>
  ${o.shadow===false?'':`<ellipse cx="50" cy="97.5" rx="16" ry="3" fill="#0005"/>`}
  ${line(HIP,FF,dk2,11)}${shoe(FF,'#d6d0c5')}
  ${line(SHF,FH,dk2,12.5+aw)}${line(SHF,FH,mid,8.5+aw)}<circle cx="${f1(FH[0])}" cy="${f1(FH[1])}" r="4.6" fill="${skin}"/>
  ${kind==='acrobat'?ring(FH):''}
  ${line(HIP,NF,dk,11)}${shoe(NF,'#f4f0e8')}
  ${backSpikes}
  <path d="M42,${f1(42+by)}Q52,${f1(36+by)} 60,${f1(43+by)}Q64.5,${f1(58+by)} 60.5,${f1(73+by)}Q50,${f1(79+by)} 41,${f1(73+by)}Q37,${f1(58+by)} 42,${f1(42+by)}Z" fill="${col}"/>
  <path d="M42,${f1(42+by)}Q38,${f1(58+by)} 41,${f1(73+by)}Q45,${f1(76+by)} 47,${f1(76+by)}Q43,${f1(58+by)} 46,${f1(41+by)}Z" fill="${dk}" opacity=".45"/>
  <rect x="51" y="${f1(61+by)}" width="11" height="7" rx="3.5" fill="${dk}" opacity=".45"/>
  ${bodyDeco}
  ${line(SH,NH,dk,12.5+aw)}${line(SH,NH,col,9+aw)}<circle cx="${f1(NH[0])}" cy="${f1(NH[1])}" r="${f1(4.8+aw*.3)}" fill="${skin}"/>
  <g${o.tilt?` transform="rotate(${f1(o.tilt)} 50 ${f1(hy+16)})"`:''}>
  ${hood.back}
  <circle cx="49" cy="${f1(hy)}" r="17" fill="${col}"/>
  <path d="M34,${f1(hy-5)}a17,17 0 0 1 18,-11.5" stroke="${lt}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
  <ellipse cx="58.5" cy="${f1(fy)}" rx="9.6" ry="11.6" fill="${dk}"/>
  <ellipse cx="59.6" cy="${f1(fy+.5)}" rx="8" ry="10.2" fill="${skin}"/>
  <path d="M52,${f1(fy-5)}q7,-7.5 15,-.5q-7,-2.5 -15,2.5z" fill="${hair}"/>
  <circle cx="58.5" cy="${f1(fy+3.4)}" r="2.2" fill="#ff7a8a" opacity=".45"/>
  ${eye}${brow}${mouth}
  ${kind==='bearer'?helmetSide(hy,p):''}
  ${kind==='conductor'&&look.hood==='unicorn'?'':hood.front}
  ${kind==='conductor'?topHat(48,hy-14,-12,p):''}
  </g>${neckDeco}
  <path d="M57,${f1(44+by)}l.8,7" stroke="#fffc" stroke-width="1.3" stroke-linecap="round"/><circle cx="57.9" cy="${f1(51.5+by)}" r="1.4" fill="#fff"/>
  ${topDeco}
  </g>`;
}
export function figSide(color,pose={},seed=0,look={}){return drawSide(color,pose||{},seed,look||{},look&&look.kind)}

// ───────────────────────── hindringer ─────────────────────────
// Stigende «z z z»: hver z fødes ved hodet, vokser, driver mot høyre og blekner.
function zzz(t,seed,x0,y0){let s='';
  for(let i=0;i<3;i++){
    const k=((t*.42+i/3+(seed%11)/11)%1+1)%1,e=smooth(k);
    const x=x0+e*13+Math.sin(k*TAU*.8+i)*1.8,y=y0-e*24,sz=3+e*3.8;
    const op=Math.min(1,k/.18)*(1-smooth((k-.6)/.4));
    if(op<.02)continue;
    const d=`M${f1(x-sz/2)},${f1(y-sz/2)}h${f1(sz)}l${f1(-sz)},${f1(sz)}h${f1(sz)}`;
    s+=`<g opacity="${f1(op)}"><path d="${d}" stroke="#2a1d2e" stroke-opacity=".55" stroke-width="${f1(sz*.42+1.6)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#eef4ff" stroke-width="${f1(sz*.42)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  return s}
// Trekasse foran figuren
function crate(){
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
  return `<g transform="translate(${f1(x)},${f1(y)})"><path d="M-9,3.4a4.4,4.4 0 0 1 1.4,-8.4a6,6 0 0 1 11,-1.6a4.6,4.6 0 0 1 5.8,6a3.6,3.6 0 0 1 -1.2,4Z" fill="#8f8a9c" stroke="#2a1d2e" stroke-opacity=".35" stroke-width="1.1"/><path d="M-5.4,-1q1.6,-1.4 3.2,0t3.2,0t3.2,0" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".85"/>${((t*1.4+seed)%2.6)<1?`<path d="M-3,6.6l-1.2,3M2.4,6.6l-1.2,3" stroke="#9fc6ff" stroke-width="1.4" stroke-linecap="round"/>`:''}</g>`};

function sleepPose(t,seed,pose){
  const br=Math.sin(t*1.7+seed)*.7;          // langsom pust
  return {by:10+br,LF:[37,95],RF:[63,95],LH:[41,83],RH:[59,83],face:'sleep',tilt:9+Math.sin(t*.6+seed)*1.5,hx:49,
    lean:pose.lean,shadow:pose.shadow};
}
function cratePose(t,seed,pose){
  const k=((t*.11+(seed%13)/13)%1),look=k<.25?Math.sin(k/.25*TAU)*1.8:0;
  return {by:3,LH:[31,52],RH:[69,52],LF:[43,89],RF:[57,89],lx:pose.lx??look,ly:pose.ly??0,face:pose.face&&pose.face!=='happy'?pose.face:'smile',blink:pose.blink,hx:pose.hx??50,shadow:false};
}
function stubbornPose(t,seed,pose){
  return {...pose,LH:[61,57+(pose.by||0)],RH:[39,59+(pose.by||0)],face:'stubborn',straight:false,thumb:null,wink:0,
    LF:pose.LF&&pose.LF[1]<93?pose.LF:[40,95],RF:pose.RF&&pose.RF[1]<93?pose.RF:[60,95]};
}

// ───────────────────────── høynivå ─────────────────────────
// tile: {id,color,kind,sleep?,stubborn?,crate?}. opts: {look, side, dir, raw}
//  side: tegn fra siden (gange), dir<0 speiler. raw: ikke overstyr posen for hindringer.
export function tileSvg(tile,pose={},t=0,opts={}){
  pose=pose||{};
  const seed=tile.id||0,ci=tile.color,kind=tile.kind&&tile.kind!=='normal'?tile.kind:null;
  const look=opts.look||{hood:'bear'},raw=opts.raw||pose.raw;
  const side=opts.side??pose.side,dir=opts.dir??pose.dir??1;
  let fx='';
  if(side){
    let o=pose;
    if(!raw&&tile.sleep)o={...pose,face:'sleep'};
    if(!raw&&tile.stubborn)o={...pose,face:'stubborn'};
    if(!raw&&tile.crate)o={...o,shadow:false};
    let s=drawSide(ci,o,seed,look,kind);
    s=dir<0?mirror(s):s;
    if(kind==='bearer')s+=liftBadge(85,17);
    if(tile.crate&&!raw)s+=crate();
    if(tile.sleep&&!raw)s+=zzz(t,seed,dir<0?30:70,22+(o.by||0));
    if(tile.stubborn&&!raw)s+=cloud(t,seed);
    if(kind==='circus')s+=glitter(50,50+(o.by||0),t,seed);
    return s;
  }
  let o=pose;
  if(!raw){
    if(tile.sleep)o=sleepPose(t,seed,pose);
    else if(tile.crate)o=cratePose(t,seed,pose);
    else if(tile.stubborn)o=stubbornPose(t,seed,pose);
  }
  if(kind==='circus')fx+=`<circle cx="${f1(o.hx??50)}" cy="${f1(29+(o.by||0))}" r="20.6" fill="none" stroke="#ffe27a" stroke-width="1.8" stroke-dasharray="1.6 4.2" stroke-dashoffset="${f1(-t*9)}" stroke-linecap="round" opacity=".9"/>`;
  let s=drawFront(ci,o,seed,look,kind);
  if(kind==='circus')s=`<g>${fx}${s}${glitter(50,50+(o.by||0),t,seed)}</g>`;
  if(!raw&&tile.crate){
    // bare hodet over kanten, hendene griper kassekanten
    const {col,skin}=pal(ci,seed);
    const hand=(x)=>`<path d="M${x-4.6},52.4a4.8,4.8 0 0 1 9.2,0" fill="${skin}"/><path d="M${x-2},49.4v2.8M${x+.6},49v3.2M${x+3},49.6v2.6" stroke="#0003" stroke-width=".8" stroke-linecap="round"/>`;
    s+=crate()+`<path d="M26,51.4q4,-5 10,-3.6l-.4,4Z" fill="${col}"/><path d="M74,51.4q-4,-5 -10,-3.6l.4,4Z" fill="${col}"/>`+hand(31)+hand(69);
  }
  if(!raw&&tile.sleep)s+=zzz(t,seed,70,22+(o.by||0)*.5);
  if(!raw&&tile.stubborn)s+=cloud(t,seed);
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

export function poses(g,t,A,extra){
  const R=g.length,C=g[0].length,at=(r,c)=>r>=0&&c>=0&&r<R&&c<C?g[r][c]:null;
  const tl=(r,c)=>extra&&extra[r]?extra[r][c]:null;
  const obst=(r,c)=>{const x=tl(r,c);return !!(x&&(x.sleep||x.crate||x.stubborn))};
  const matched=A&&A.matched||new Set(),joints=A&&A.joints||[];
  // bare figurer som er med i et treff (og ikke er hindret) holder i hverandre
  const M=(r,c)=>r>=0&&c>=0&&r<R&&c<C&&matched.has(r*C+c)&&!obst(r,c);
  const hf=new Set();for(const j of joints)if(j.h&&!obst(j.r,j.c)&&!obst(j.r,j.c-1)){hf.add(`${j.r},${j.c-1},R`);hf.add(`${j.r},${j.c},L`)}
  const AL=g.map((row,r)=>row.map((v,c)=>{
    if(v==null)return null;
    const m=M(r,c),n={L:m&&M(r,c-1)&&at(r,c-1)===v,R:m&&M(r,c+1)&&at(r,c+1)===v,U:m&&M(r-1,c)&&at(r-1,c)===v,D:m&&M(r+1,c)&&at(r+1,c)===v},a={};
    if(n.U){
      if(n.L&&n.R){if(hash(r,c)%2){a.U='RH';a.L='LH';a.R='RF'}else{a.U='LH';a.R='RH';a.L='LF'}}
      else if(n.R){a.U='LH';a.R='RH'}else{a.U='RH';if(n.L)a.L='LH'}
    }else{if(n.L)a.L='LH';if(n.R)a.R='RH'}
    return {n,a};
  }));
  return AL.map((row,r)=>row.map((x,c)=>{
    if(!x)return null;const {n,a}=x,o={},v=g[r][c],h=hash(r,c),tile=tl(r,c),seed=tile&&tile.id!=null?hash(tile.id,7):h;
    const dL=at(r,c-1)!=null&&at(r,c-1)!==v,dR=at(r,c+1)!=null&&at(r,c+1)!==v;
    if(a.U){o[a.U]=[50,4];o.hx=a.U==='RH'?43:57}
    if(a.L){const low=a.L[1]==='F'||AL[r][c-1].a.R[1]==='F';o[a.L]=low?[BL+3,76]:[BL+3,52]}
    if(a.R){const low=a.R[1]==='F'||AL[r][c+1].a.L[1]==='F';o[a.R]=low?[BR-3,76]:[BR-3,52]}
    // high five i skjøten mellom to treff
    if(hf.has(`${r},${c},L`)&&!o.LH){o.LH=[BL+4,14];o.hf=1}
    if(hf.has(`${r},${c},R`)&&!o.RH){o.RH=[BR-4,14];o.hf=1}
    // fremmede naboer
    const alone=!n.L&&!n.R&&!n.U&&!n.D;
    if(dL&&dR&&alone&&!o.hf){o.LH=[61,57];o.RH=[39,59];if(((t*.2+h%13/13)%1)<.3)o.face='grumpy'}
    else{if(dL&&!o.LH)o.LH=[36,66];if(dR&&!o.RH)o.RH=[64,66]}
    o.lx=n.R||o.hf&&o.RH?1.6:n.L?-1.6:dL&&!dR?1.4:dR&&!dL?-1.4:0;
    if(o.hx==null)o.hx=50+(dL&&!dR?2:dR&&!dL?-2:0);
    // føtter
    const free=['LF','RF'].filter(f=>!o[f]);
    if(n.D){o[free[0]]=[50,99];if(free[1])o[free[1]]=free[1]==='RF'?[64,87]:[36,87]}
    else if(free.length===1){const sf=free[0];o[sf]=[50,96];o.rot=[Math.sin(t*2.3+h%7)*3.2,50,96]}
    if(n.D&&free.length===1)o.shadow=false;
    // ansikt
    if(M(r,c)||o.hf)o.face='happy';
    else if(n.U&&((t*.35+h%10/10)%1)<.18&&!o.face)o.face='strain';
    if(((t+(h%97)/23)%4.3)<.13)o.blink=1;
    // tomgang: fri figur uten hender i bruk
    const idle=!matched.has(r*C+c)&&!o.hf&&!dL&&!dR&&!obst(r,c);
    if(idle){
      if(tile&&tile.kind==='conductor'){o.RH=[70+Math.sin(t*3.2+seed)*2.4,54-Math.abs(Math.sin(t*3.2+seed))*5];o.lx=.8}
      else personality(v,o,t,seed);
    }
    return o;
  }));
}

// fit log(tuned km / general km) on stop features, ridge. cross-validated error shows whether it helps
import fs from 'fs';const L=await import('/home/user/skyv/art/review/js1/levels.js');
const X=[];for(const road of[1,2])for(const l of fs.readFileSync(`tune${road}.jsonl`,'utf8').trim().split('\n')){const x=JSON.parse(l);const o=L.tourTwistOptions(x.n),lv=L.tourLevel(x.n,road===2?{twist:o[1],untuned:0}:{});
 const main=x.main.split('+')[0].replace(/[\d.]+$/,'');const fest=x.n%5===0;const km0=L.TOUR_MODEL_KM[fest?(main==='snow'?'snowFestival':main==='square'?'festivalSquare':'festival'):main];
 const t0=x.target;const logit=p=>Math.log(p/(1-p));/* shift to what km would hit target */
 X.push({n:x.n,main,fest,N:lv.N,C:lv.C,sl:lv.moves+'x'+lv.maxLen,tw:lv.twist?.id,y:Math.log(x.tune[0]/km0)})}
const feat=x=>x.fest?['F']:[x.main,'N'+x.N+(x.main==='snow'?'s':''),'sl'+x.sl+(['guard','paint','snow'].includes(x.main)?'g':''),...(x.tw?['tw'+x.tw]:[])];
function fit(D,lam=1.5){const w={};let b=0;for(let it=0;it<300;it++){let e=0;for(const x of D)e+=x.y-feat(x).reduce((a,f)=>a+(w[f]||0),0);b=e/D.length*0;const fs_=new Set(D.flatMap(feat));for(const f of fs_){let s=0,k=0;for(const x of D){const F=feat(x);if(!F.includes(f))continue;s+=x.y-F.reduce((a,g)=>a+(g===f?0:w[g]||0),0);k++}w[f]=s/(k+lam)}}return w}
const pred=(w,x)=>feat(x).reduce((a,f)=>a+(w[f]||0),0);
let e0=0,e1=0;for(let k=0;k<8;k++){const tr=X.filter((_,i)=>i%8!==k),te=X.filter((_,i)=>i%8===k),w=fit(tr);for(const x of te){e0+=x.y**2;e1+=(x.y-pred(w,x))**2}}
console.log(X.length,'rms before',Math.sqrt(e0/X.length).toFixed(3),'after (cross-validated)',Math.sqrt(e1/X.length).toFixed(3));
const w=fit(X);console.log(Object.fromEntries(Object.entries(w).sort().map(([k,v])=>[k,+Math.exp(v).toFixed(2)])));
const keep=Object.fromEntries(Object.entries(w).sort().filter(([k,v])=>Math.abs(v)>.025).map(([k,v])=>[k,+Math.exp(v).toFixed(2)]));fs.writeFileSync('fix.json',JSON.stringify(keep));

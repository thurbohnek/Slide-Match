// node tune.mjs road from to  -> one JSON line per stop: tune entry [km,0,[r2,r3],undefined,v]. Rounds are never changed.
import fs from 'fs';
const J='/home/user/skyv/art/review/js1/';const L=await import(J+'levels.js'),V=await import(J+'levels.verify.mjs');
const [road,a,b]=process.argv.slice(2).map(Number),OUT=`tune${road}.jsonl`;
const have=new Set(fs.existsSync(OUT)?fs.readFileSync(OUT,'utf8').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x).n):[]);
for(let n=a;n<=b;n++){if(have.has(n))continue;const o=L.tourTwistOptions(n);if(road===2&&o.length<2)continue;const T0=Date.now();
 const fest=n%5===0,ri=(n-1)%10,target=fest?.6:.9-.15*ri/8,tw=road===2?{twist:o[1]}:{};
 const base=L.tourLevel(n,tw),main=base.goals[0].type;const km0=L.TOUR_MODEL_KM[fest?(main==='snow'?'snowFestival':main==='square'?'festivalSquare':'festival'):main]??1;
 const mk=(km,v,sr)=>L.tourLevel(n,{...tw,tune:[km,0,sr,undefined,v]});let best=null;
 for(const v of [undefined,1,2]){const memo=new Map(),K=32;const ev=km=>{const l=mk(km,v),k=JSON.stringify([l.goals,l.layout]);if(!memo.has(k)){let w=0;for(let q=0;q<K;q++)w+=V.play(l,l.seed,'human',1000+q,q).won;memo.set(k,w/K)}return memo.get(k)};
  let lo=null,hi=null,km=km0;for(let i=0;i<6;i++){const r=ev(km),c={km,v,r,e:Math.abs(r-target)};if(!best||c.e<best.e-1e-9)best=c;if(c.e<=.05)break;if(r>target)lo=km;else hi=km;km=lo&&hi?Math.sqrt(lo*hi):r>target?km*1.25:km/1.25;if(km<.15||km>4)break}
  if(best.e<=.09)break}
 let g,l,r3,P,gr;for(let t=0;t<5;t++){l=mk(best.km,best.v);g=[];for(let q=0;q<20;q++)g.push(V.play(l,l.seed,'good',q+1,q));const gw=g.filter(x=>x.won);gr=gw.length/20;P=r=>gw.filter(x=>x.winRound<=r).length/Math.max(1,gw.length);
  if(t===4||(gr>=(fest?.75:.9)&&P(l.rounds-2)>=.1))break;best={...best,km0:best.km0??best.km,km:best.km*.92}}
 r3=1;for(let r=1;r<=l.rounds-2;r++)if(Math.abs(P(r)-.3)<Math.abs(P(r3)-.3))r3=r;
 fs.appendFileSync(OUT,JSON.stringify({n,main:l.goals.map(x=>x.type+x.n).join('+'),sh:`${l.N}/${l.C}/${l.moves}x${l.maxLen}/${l.rounds}`,tw:l.twist?.id,target:+target.toFixed(2),h:best.r,eased:+(best.km/(best.km0??best.km)).toFixed(2),g:gr,p3:+P(r3).toFixed(2),tune:[+best.km.toFixed(3),0,[Math.min(l.rounds-1,r3+1),r3],...(best.v?[null,best.v]:[])],s:Math.round((Date.now()-T0)/1000)})+'\n');}

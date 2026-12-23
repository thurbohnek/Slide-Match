// novice: looks at only a share of the possible slides each time. node novice.mjs share K ids...
const J='/home/user/skyv/game/js/';
const E=await import(J+'engine.js'),L=await import(J+'levels.js'),V=await import(J+'levels.verify.mjs');
const rng=a=>()=>{a|=0;a=(a+0x6d2b79f5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
const [,,share,K,...ids]=process.argv;const lv=ids.length?L.LEVELS.filter(l=>ids.includes(''+l.id)):L.LEVELS;
function nov(s,r,sh){const goals=E.goalProgress(s).map(g=>({...g,left:Math.max(0,g.n-g.have)}));let cur=s;while(cur.movesLeft>0){const v0=V.visibleValue(cur,goals);let c=[];for(const[ax,i,k]of V.shiftsFor(cur)){if(r()>sh)continue;const q=E.cloneState(cur);if(!E.applyShift(q,ax,i,k))continue;const v=V.visibleValue(q,goals);c.push({c:q,v,vn:v*(1+.25*(r()*2-1))+40*(r()-.5)});}
 if(!c.length)break;c.sort((a,b)=>b.vn-a.vn);const p=c[0];if(p.v<=v0&&r()<.5)break;cur=p.c;}return cur;}
for(const l of lv){let w=0,fr=0,best={};for(let k=0;k<+K;k++){const r=rng(k*131+l.id);let s=E.newGame(l,{attempt:k});while(!s.over){s=E.cloneState(nov(s,r,+share));E.resolveRound(s);}w+=s.won;if(!s.won){fr+=E.goalFraction(s)}}
console.log(l.id,l.hard?'^':' ',l.name,Math.round(w/K*100)+'%','lossfrac',(fr/Math.max(1,K-w)).toFixed(2));}

// no bots: does the scaling stay sane far out? every stop 121-1000, both roads
const J='/home/user/skyv/game/js/';const L=await import(J+'levels.js'),E=await import(J+'engine.js');
const band={},bad=[];
for(let n=61;n<=1000;n++)for(const w of L.tourTwistOptions(n)){const l=L.tourLevel(n,{twist:w});const [a,b]=l.starRounds;if(!(b>=1&&b<a&&a<l.rounds))bad.push(n+' stars');let s;try{s=E.newGame(l)}catch(e){bad.push(n+' '+e.message);continue}
 const have=f=>s.grid.flat().filter(t=>t?.[f]).length;
 for(const g of E.goalProgress(s)){if(!(g.n>0&&Number.isInteger(g.n)))bad.push(n+g.type+g.n);for(const[t,f]of[['wake','sleep'],['crate','crate'],['guard','guard'],['snowman','snowman']])if(g.type===t&&have(f)<g.n)bad.push(`${n} ${t} ${have(f)}<${g.n}`);
 const k=g.type+(l.festival?'F':''),q=n<=120?'a':n<=300?'b':'c',o=(band[k]??={});const v=g.n/l.rounds;const e=(o[q]??=[1e9,-1e9,0,0]);e[0]=Math.min(e[0],v);e[1]=Math.max(e[1],v);e[2]+=v;e[3]++}}
console.log('bad',bad.length,bad.slice(0,10));for(const k in band)console.log(k,Object.entries(band[k]).map(([q,e])=>`${q}: ${e[0].toFixed(1)}-${e[1].toFixed(1)} mean ${(e[2]/e[3]).toFixed(1)}`).join('  '))

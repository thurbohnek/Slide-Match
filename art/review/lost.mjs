// how often do bots lose needed goal pieces out of doors / reach zero movable lines
const J=process.argv[2]||'/home/user/skyv/game.v11-backup/js/';
const E=await import(J+'engine.js'),L=await import(J+'levels.js'),V=await import(J+'levels.verify.mjs');
const rng=a=>()=>{a|=0;a=(a+0x6d2b79f5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
const key={wake:'sleep',crate:'crate',guard:'guard',snowman:'snowman',pip:'pip',umbrella:'umbrella'};
const dead=s=>E.goalProgress(s).some(g=>key[g.type]&&!g.done&&s.grid.flat().filter(t=>t&&t[key[g.type]]).length<g.n-g.have);
const lvls=[...L.LEVELS.filter(l=>[23,26,28,30,39,42].includes(l.id)),...[53,57,59,112].map(n=>L.tourLevel(n))];
for(const l of lvls){let won=0,d=0,stuck=0,K=60;for(let k=0;k<K;k++){const r=rng(k*77+5);let s=E.newGame(l,{attempt:k}),dd=false,st=false;while(!s.over){if(!V.shiftsFor(s).length)st=true;s=E.cloneState(V.humanRound(s,r));if(dead(s))dd=true;E.resolveRound(s);}won+=s.won;d+=dd;stuck+=st;}console.log(l.id,'won',won/K,'deadGames',d/K,'noLines',stuck/K);}

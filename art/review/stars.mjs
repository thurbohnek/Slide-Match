// node stars.mjs K id:goalIdx:n ...  good + human bot, win round distribution
const J=(process.env.J||'/home/user/skyv/game/js')+'/';const L=await import(J+'levels.js'),V=await import(J+'levels.verify.mjs');
const [,,K,...sp]=process.argv;
for(const q of sp){const[id,gi,n]=q.split(':').map(Number);const l=structuredClone(L.LEVELS.find(l=>l.id===id));if(n)l.goals[gi].n=n;
for(const b of['good','human']){const d={};let w=0,s3=0,s2=0;for(let k=0;k<+K;k++){const x=V.play(l,l.seed,b,5000+k,k);if(x.won){w++;d[x.winRound]=(d[x.winRound]|0)+1;s3+=x.stars===3;s2+=x.stars>=2}}console.log(q,b,'win',(w/K).toFixed(2),'3of all',(s3/K).toFixed(2),'3of wins',(s3/Math.max(1,w)).toFixed(2),'2+',(s2/Math.max(1,w)).toFixed(2),JSON.stringify(d))}}

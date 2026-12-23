// baseline: node tb.mjs road from to Kh Kg
const J=(process.env.J||'/home/user/skyv/art/review/js0')+'/';
const L=await import(J+'levels.js'),V=await import(J+'levels.verify.mjs');
const [,,road,a,b,Kh,Kg]=process.argv.map((x,i)=>i>1?+x:x);
for(let n=a;n<=b;n++){const o=L.tourTwistOptions(n);if(road===2&&o.length<2)continue;const l=L.tourLevel(n,road===2?{twist:o[1]}:{});const t0=Date.now();
const h=[],g=[];for(let k=0;k<Kh;k++)h.push(V.play(l,l.seed,'human',1000+k,k));for(let k=0;k<Kg;k++)g.push(V.play(l,l.seed,'good',k+1,k));
const gw=g.filter(x=>x.won);console.log(JSON.stringify({n,road,f:l.festival,main:l.goals.map(x=>x.type+x.n).join('+'),sh:`${l.N}/${l.C}/${l.moves}x${l.maxLen}/${l.rounds}`,tw:l.twist?.id,sr:l.starRounds.join(),h:+(h.filter(x=>x.won).length/Kh).toFixed(2),g:+(gw.length/Kg).toFixed(2),s3:+(gw.filter(x=>x.stars===3).length/Math.max(1,gw.length)).toFixed(2),ms:Date.now()-t0}));}

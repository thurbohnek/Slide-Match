// stops whose 3-star round was hard to place: measure win rounds (40 good games) and take the first round reached in >= 15 %
import fs from 'fs';const J='/home/user/skyv/game/js/';const L=await import(J+'levels.js'),V=await import(J+'levels.verify.mjs');const out=[];
for(const road of[1,2])for(const l of fs.readFileSync(`tune${road}.jsonl`,'utf8').trim().split('\n')){const x=JSON.parse(l);if(x.p3>=.1)continue;const o=L.tourTwistOptions(x.n),lv=L.tourLevel(x.n,road===2?{twist:o[1]}:{});
 const w=[];for(let k=0;k<40;k++){const g=V.play(lv,lv.seed,'good',7000+k,k+60);if(g.won)w.push(g.winRound)}const P=r=>w.filter(q=>q<=r).length/40;let r3=1;while(r3<lv.rounds-2&&P(r3)<.15)r3++;
 out.push({road,n:x.n,old:lv.starRounds,oldP:P(lv.starRounds[1]),sr:[r3+1,r3],P:P(r3)});console.log(JSON.stringify(out.at(-1)))}
fs.writeFileSync('stars3.json',JSON.stringify(out));

const L=require('./lib.cjs'),fs=require('fs');(async()=>{const ls=JSON.parse(fs.readFileSync('save-tour32.json'));const d=JSON.parse(ls['skyv-v2']);const long=process.argv[2];
d.roster=(d.roster||[]).map((r,i)=>i%2?{...r,levelName:long}:r);ls['skyv-v2']=JSON.stringify(d);ls['skyv-v2-gazette']=JSON.stringify(['tour-10','tour-20','tour-30','10','20','30']);
const t=await L.open({url:'http://localhost:8796/',ls,w:320,h:640,settle:2000});const p=t.p;
await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(2500);await p.keyboard.press('Escape');await p.waitForTimeout(500);if(await L.cur(p)!=='town'){await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(2000)}
await p.evaluate(()=>document.querySelector('.newest-list')?.scrollIntoView({block:'center'}));await p.waitForTimeout(700);await t.shot('names-town');
console.log(await p.evaluate(()=>document.querySelector('.newest-list')?.innerText));
await L.start(p,19);await p.waitForTimeout(1500);await L.fastRound(p);await p.waitForTimeout(500);for(let i=0;i<20;i++){await L.skip(p);await p.waitForTimeout(150)}await p.evaluate(()=>__skyv.saveRun());await t.shot('names-game');
await p.reload();await p.waitForTimeout(3000);await t.shot('names-home');console.log(t.errs.filter(e=>!/preload|404/.test(e)));await t.b.close()})()

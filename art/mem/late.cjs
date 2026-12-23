// level 9: what happens to the memory while nothing happens, and without workers. node late.cjs url [now]
const M=require('../load/ml.cjs'),L=M.E;const mem=require('fs').readFileSync(__dirname+'/mem.cjs','utf8');(async()=>{const [,,url,now]=process.argv;const t=await L.open({ls:M.save('all48'),url,dpr:3,touch:true}),p=t.p;
if(now){await t.c.addInitScript(()=>{globalThis.Worker=class{constructor(){throw new DOMException('no','SecurityError')}}});await p.reload()}
await p.waitForTimeout(3000);await p.evaluate(()=>window.__skyv.ready&&__skyv.ready.then(()=>1));const c=await t.c.newCDPSession(p);
const rep=n=>{const q=M.procs();console.log(n,JSON.stringify(q).slice(0,200))};await p.waitForTimeout(6000);rep('home');await L.start(p,9);for(const s of [3,5,8,12]){await p.waitForTimeout(s*1000);rep('+'+s)}await t.b.close()})()

// node shot.cjs url out screens [dark] [w h] : pictures at dpr 3
const M=require('../load/ml.cjs'),L=M.E;const [,,url,out,scr,dk,w,h]=process.argv;
(async()=>{const t=await L.open({ls:M.save('all48'),url,dpr:3,touch:true,dark:dk==='dark',w:+w||390,h:+h||740}),p=t.p;const D='/tmp/claude-0/s/784372650524/scratchpad/';await p.waitForTimeout(3500);await p.evaluate(()=>window.__skyv.ready&&__skyv.ready.then(()=>1));
for(const s of scr.split(',')){if(+s){await L.start(p,+s);await p.waitForTimeout(4500)}else if(s!=='home'){await p.evaluate(s=>__skyv.ui[s](),s);await p.waitForTimeout(s==='town'?7000:3000)}await p.screenshot({path:D+out+'-'+s+'.png'})}
console.log(t.errs.slice(0,8));await t.b.close()})()

// intro and result. node ir.cjs url out [dark]
const M=require('../load/ml.cjs'),L=M.E;const [,,url,out,dk]=process.argv;const D='/tmp/claude-0/s/784372650524/scratchpad/';
(async()=>{const t=await L.open({ls:M.save('all48'),url,dpr:3,touch:true,dark:dk==='dark'}),p=t.p;await p.evaluate(()=>window.__skyv.ready&&__skyv.ready.then(()=>1));await p.waitForTimeout(1500);
await p.evaluate(async()=>{const l=(await import('/js/levels.js')).LEVELS.find(l=>l.id===9);__skyv.ui.intro(l)});await p.waitForTimeout(2500);await p.screenshot({path:D+out+'-i.png'});await L.start(p,9);await p.waitForTimeout(1500);await L.playOut(p);await p.waitForTimeout(6000);await p.screenshot({path:D+out+'-r.png'});console.log(t.errs.slice(0,4));await t.b.close()})()

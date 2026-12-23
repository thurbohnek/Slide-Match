const L=require('./lib.cjs');(async()=>{const t=await L.open({data:L.save(1200)});
await t.p.evaluate(()=>__skyv.ui.town());await t.p.waitForTimeout(3000);
const c=await t.p.context().newCDPSession(t.p);await c.send('Profiler.enable');await c.send('Profiler.start');
await t.p.evaluate(()=>document.querySelector('[data-act=photo]').click());const t0=Date.now();await t.p.waitForFunction(()=>document.querySelector('.photo-sheet.ready'),null,{timeout:90000});console.log('ms',Date.now()-t0);
const {profile:P}=await c.send('Profiler.stop');const dt=P.timeDeltas,self={};const by=new Map(P.nodes.map(n=>[n.id,n]));P.samples.forEach((s,i)=>{const f=by.get(s).callFrame,k=f.functionName+':'+f.url.split('/').pop()+':'+f.lineNumber;self[k]=(self[k]||0)+dt[i]});
console.log(Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>k+' '+Math.round(v/1000)).join('\n'));await t.b.close()})()

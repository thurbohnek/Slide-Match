// node drag.cjs old new : drag cost at 4x CPU slowdown, same run
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
(async()=>{for(const v of process.argv.slice(2)){const t=await L.open({ls:JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-tour32.json')),url:v==='old'?L.OLD:L.NEW,dpr:2}),p=t.p;if(v==='nostage'){await t.c.route('**/img/stage*.webp',r=>r.abort());await p.reload();await p.waitForTimeout(1500)}const cdp=await t.c.newCDPSession(p);
await L.start(p,+process.env.LV||48);await p.waitForTimeout(9000);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('Performance.enable');
await p.evaluate(()=>{window.__f=[];let q=performance.now();const f=t=>{__f.push(t-q);q=t;requestAnimationFrame(f)};requestAnimationFrame(f)});
const g=await p.evaluate(()=>{const b=document.querySelector('.sb-board').getBoundingClientRect();return{x:b.left,y:b.top,w:b.width,N:__skyv.session.state.N}}),cs=g.w/g.N;
const m=async()=>{const r=await cdp.send('Performance.getMetrics');return Object.fromEntries(r.metrics.map(x=>[x.name,x.value]))};
const res=[];for(let k=0;k<4;k++){const row=k%2===0,i=row?0:0;let x=g.x+cs*(row?1.5:0.5),y=g.y+cs*(row?0.5:1.5);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+(row?9:0),y+(row?0:9));await p.waitForTimeout(500);await p.evaluate(()=>{__f.length=0});const a=await m();
for(let j=0;j<70;j++){const d=cs*1.6*Math.sin(j/70*6.28*1.5);await p.mouse.move(x+(row?d:0),y+(row?0:d));await p.waitForTimeout(12)}
const b=await m(),f=await p.evaluate(()=>__f.slice());const s=f.reduce((q,w)=>q+w,0);f.sort((q,w)=>q-w);res.push([(f.length/s*1e3).toFixed(1),f[f.length*.95|0].toFixed(0),((b.TaskDuration-a.TaskDuration)/s*1e5).toFixed(0)+'%',((b.ScriptDuration-a.ScriptDuration)/f.length*1e3).toFixed(1)]);await p.mouse.move(x,y);await p.mouse.up();await p.waitForTimeout(500)}
console.log(v,'fps/p95/busy/script-ms',JSON.stringify(res),t.errs.slice(0,2));await t.b.close()}})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})

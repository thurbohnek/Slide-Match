const L=require('./lib.cjs'),fs=require('fs');
(async()=>{const a=process.argv;const t=await L.open({old:a[2]=='old',save:a[3]||'full',town:true,dpr:3,settle:5000});const p=t.p;
if(a[4])await p.addStyleTag({content:a[4]});
if(a[5])await p.evaluate(a[5]);
await t.b.startTracing(p,{categories:['devtools.timeline','cc','viz','disabled-by-default-devtools.timeline']});await p.evaluate(()=>dispatchEvent(new Event('keydown')));const f0=await p.evaluate(()=>{window.__n=0;const f=()=>{__n++;requestAnimationFrame(f)};f()});await p.waitForTimeout(4000);const n=await p.evaluate(()=>__n);const b=JSON.parse((await t.b.stopTracing()).toString());
const S={};for(const e of b.traceEvents)if(e.ph=='X'&&e.dur){const k=e.name;(S[k]||=[0,0]);S[k][0]+=(e.tdur??e.dur)/1e3;S[k][1]++}
console.log(a[2],'frames',n,Object.entries(S).sort((x,y)=>y[1][0]-x[1][0]).slice(0,22).map(([k,v])=>k+' '+(v[0]|0)+'/'+v[1]).join(' | '));await t.b.close()})();

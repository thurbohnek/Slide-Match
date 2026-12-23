// scroll + idle at 4x, with packs blocked to separate the causes
const L=require('./lib.cjs');(async()=>{const V={old:{old:true},new:{},noTown:{block:/town\w?\.webp/},noFigs:{block:/(fig|folk|wear|walk|people)[\w-]*\.webp/},noIcons:{block:/icons2?\.webp|souv/}};
for(let r=0;r<(+process.argv[3]||2);r++)for(const k of process.argv[2].split(',')){const v=V[k]||{};const t=await L.open({save:'full',dpr:3,old:v.old,settle:6000,ls:{'skyv-v2-towntip':'1'},pre:v.block?p=>p.route(v.block,q=>q.abort()):null});const p=t.p,c=await t.c.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:4});
await p.evaluate(()=>{window.__f=[];let q=performance.now();const f=t=>{__f.push(t-q);q=t;requestAnimationFrame(f)};requestAnimationFrame(f)});
await c.send('Profiler.enable');await c.send('Profiler.start');
const run=async f=>{await p.evaluate(()=>{__f.length=0});await f();return p.evaluate(()=>(__f.length/__f.reduce((a,b)=>a+b,0)*1e3).toFixed(1))};
const s=await run(()=>p.evaluate(()=>new Promise(r=>{const e=document.querySelector('.town-pan');e.scrollLeft=0;const T=performance.now();const f=t=>{const k=(t-T)/4000;e.scrollLeft=(e.scrollWidth-e.clientWidth)*Math.min(1,k);k<1?requestAnimationFrame(f):r()};requestAnimationFrame(f)})));
const {profile}=await c.send('Profiler.stop');const self={};const dt=profile.timeDeltas,id=Object.fromEntries(profile.nodes.map(n=>[n.id,n]));profile.samples.forEach((x,i)=>{const n=id[x].callFrame,k=(n.functionName||'anon')+':'+n.url.split('/').pop()+':'+n.lineNumber;self[k]=(self[k]||0)+dt[i]/1e3});
const i=await run(()=>p.waitForTimeout(3000));
console.log(k.padEnd(8),'scroll',s,'idle',i,'|',Object.entries(self).sort((a,b)=>b[1]-a[1]).filter(([k])=>!/^\((program|idle|root)/.test(k)).slice(0,6).map(([k,v])=>k+' '+(v|0)).join(', '),'nodes',await p.evaluate(()=>document.querySelectorAll('.town *').length+'/img '+document.querySelectorAll('.town image').length));await t.b.close()}})()

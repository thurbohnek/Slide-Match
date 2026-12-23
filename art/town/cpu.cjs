// CPU ms (thread time) for the same work, per thread group. node cpu.cjs old,new 3
const L=require('./lib.cjs');(async()=>{const V={old:{old:true},new:{},noTown:{block:/town\w?\.webp/},noFigs:{block:/(rig|folk|wearx?|h[a-z]+)\.webp/},noSouv:{block:/icons2\.webp/}},R={};
for(let r=0;r<(+process.argv[3]||3);r++)for(const k of process.argv[2].split(',')){const v=V[k]||{};const t=await L.open({save:'full',dpr:3,old:v.old,town:false,ls:{'skyv-v2-towntip':'1'},pre:v.block?p=>p.route(v.block,q=>q.abort()):null});const p=t.p;await p.waitForTimeout(process.argv[4]?+process.argv[4]:500);
const rec=async(n,f)=>{await t.b.startTracing(p,{categories:['toplevel','disabled-by-default-toplevel.flow','devtools.timeline','__metadata']});await f();const e=JSON.parse((await t.b.stopTracing()).toString()).traceEvents;const nm={};for(const x of e)if(x.ph=='M'&&x.name=='thread_name')nm[x.pid+':'+x.tid]=x.args.name;const by={};const T={};for(const x of e)if(x.ph=='X'&&x.tdur){(T[x.pid+':'+x.tid]||=[]).push(x)}
for(const id in T){const a=T[id].sort((x,y)=>x.ts-y.ts||y.dur-x.dur);let end=-1,s=0;for(const x of a)if(x.ts>=end){s+=x.tdur/1e3;end=x.ts+x.dur}const g=/CrRendererMain/.test(nm[id])?'main':/Compositor$|VizComp|Gpu/i.test(nm[id])?'comp':/ThreadPool|TileWorker/i.test(nm[id])?'raster':'other';by[g]=(by[g]||0)+s}
for(const g of['main','comp','raster'])((R[k]||={})[n+'.'+g]||=[]).push(by[g]|0)};
await rec('open',async()=>{await p.evaluate(()=>{__skyv.ui.town({noGazette:true})});await p.waitForTimeout(5000)});
await rec('scroll',()=>p.evaluate(async()=>{const e=document.querySelector('.town-pan'),m=e.scrollWidth-e.clientWidth;for(let i=0;i<=80;i++){e.scrollLeft=m*i/80;await new Promise(r=>requestAnimationFrame(r))}}));
await rec('idle',()=>p.evaluate(async()=>{for(let i=0;i<120;i++)await new Promise(r=>requestAnimationFrame(r))}));
await t.b.close()}
for(const n of Object.keys(R[Object.keys(R)[0]]))console.log(n.padEnd(15),Object.entries(R).map(([k,v])=>k+' '+[...v[n]].sort((a,b)=>a-b)[v[n].length>>1]+' ['+v[n]+']').join('   '))})()

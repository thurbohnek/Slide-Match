// node b.cjs ver,ver runs level  (env GL=1 real GL path on a software GPU; TH=4 page slowdown; DPR W H DARK; PARTS=open,touch,idle,rows,cols,casc)
// per part: main ms per frame, CPU per second of renderer and GPU process, frame gaps p50/p95/p99/max, pictures handed to layers per s, long tasks, GC ms/s
require('../fx/lib.cjs');const L=require('/home/user/skyv/art/play/lib.cjs'),fs=require('fs'),cp=require('child_process'),{chromium}=require('playwright');
const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-all48.json')),U={v11:8798,v12:8812,new:8796,x1:8813,x2:8814},E=process.env;
const VS=(process.argv[2]||'v11,v12').split(','),RUNS=+process.argv[3]||1,LV=process.argv[4]||'9',TH=+E.TH||1,DPR=+E.DPR||3,W=+E.W||390,H=+E.H||740,PARTS=(E.PARTS||'open,touch,idle,rows,cols,casc').split(',');
const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1],pc=(a,q)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*q))]:0;
const cpu=root=>{const kids=new Map();for(const l of cp.execSync('ps -eo pid,ppid,args').toString().split('\n').slice(1)){const [a,b,...c]=l.trim().split(/\s+/);if(!kids.has(b))kids.set(b,[]);kids.get(b).push([a,c.join(' ')])}const r={rend:0,gpu:0};const go=id=>{for(const [k,a] of kids.get(id)||[]){try{const s=fs.readFileSync('/proc/'+k+'/stat','utf8').split(') ')[1].split(' '),v=(+s[11]+ +s[12])*10;if(/type=renderer/.test(a))r.rend+=v;else if(/type=gpu/.test(a))r.gpu+=v}catch(e){}go(k)}};go(String(root));return r};
const hook=()=>{window.__up=0;window.__fr=[];window.__lt=[];try{const P=ImageBitmapRenderingContext.prototype,t=P.transferFromImageBitmap;P.transferFromImageBitmap=function(b){window.__up++;return t.call(this,b)}}catch(e){}try{new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push(e.duration)}).observe({entryTypes:['longtask']})}catch(e){}let l=0;const f=n=>{if(l)__fr.push(n-l);l=n;requestAnimationFrame(f)};requestAnimationFrame(f)};
const R={};
(async()=>{for(let k=0;k<RUNS;k++)for(const v of k%2?[...VS].reverse():VS){
 const b=await chromium.launch(E.GL?{channel:'chromium',args:['--use-gl=angle','--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist','--enable-gpu-rasterization']}:{});
 const t=await L.open({b,url:`http://localhost:${U[v]}/`,ls,w:W,h:H,dpr:DPR,dark:!!E.DARK,init:hook,settle:4000}),p=t.p,c=await t.c.newCDPSession(p);await c.send('Performance.enable',{timeDomain:'threadTicks'});
 const gc=[];if(TH>1)await c.send('Emulation.setCPUThrottlingRate',{rate:TH});
 const M=async()=>{const m=Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));return{main:m.TaskDuration*1e3,...cpu(process.pid)}};
 const seg=async(name,f)=>{if(!PARTS.includes(name)){if(name==='open')await f();return}await p.evaluate(()=>{__fr.length=0;__lt.length=0;__up=0});const a=await M(),w0=Date.now();await f();const w=(Date.now()-w0)/1e3,z=await M(),x=await p.evaluate(()=>({fr:__fr.slice(),lt:__lt.slice(),up:__up}));const s=x.fr.sort((a,b)=>a-b),n=s.length;((R[name]??={})[v]??=[]).push({main:(z.main-a.main)/n,rend:(z.rend-a.rend)/w,gpu:(z.gpu-a.gpu)/w,fps:n/w,p50:pc(s,.5),p95:pc(s,.95),p99:pc(s,.99),max:s[n-1],up:x.up/w,lt:x.lt.reduce((a,b)=>a+b,0),raw:E.RAW?s.slice(-8):0})};
 await p.evaluate(()=>window.__skyv.ready&&__skyv.ready.then(()=>1));
 // two other levels first: the software GPU compiles every shader at its first use, which a phone does once in its life
 if(!E.COLD)for(const l of [8,10]){await L.start(p,l);await p.waitForTimeout(3000)}
 await seg('open',async()=>{await L.start(p,isNaN(LV)?LV:+LV);await p.waitForTimeout(2500)});
 const G=async()=>p.evaluate(()=>{const b=__skyv.session.board.el.querySelector('.sb-board').getBoundingClientRect();return{x:b.left,y:b.top,cs:b.width/__skyv.session.state.N,N:__skyv.session.state.N}});
 const g=await G();
 const mid=async(ax,idx,st)=>{const at=await p.evaluate(([ax,i,st])=>{const g=__skyv.session.state.grid,N=g.length;const a=[...Array(N)].map((_,k)=>k).filter(k=>ax==='row'?g[i]?.[k]:g[k]?.[i]);return a[st>0?0:a.length-1]??0},[ax,idx,st]);const P=u=>ax==='row'?[g.x+g.cs*(at+.5+u),g.y+g.cs*(idx+.5)]:[g.x+g.cs*(idx+.5),g.y+g.cs*(at+.5+u)];await p.mouse.move(...P(0));await p.mouse.down();for(let r=0;r<2;r++)for(let i=1;i<=36;i++){const s=r?72-36-i:i;await p.mouse.move(...P(st*1.4*s/36));await p.waitForTimeout(12)}await p.mouse.up();await p.waitForTimeout(400)};
 await seg('touch',()=>mid('row',1,1));
 await p.waitForTimeout(1500);await seg('idle',()=>p.waitForTimeout(4000));
 await seg('rows',async()=>{await mid('row',2,2);await mid('row',3,-2);await mid('row',4,2)});
 await seg('cols',async()=>{await mid('col',1,2);await mid('col',2,-2);await mid('col',4,2)});
 if(PARTS.includes('casc')){await L.setup(p,{tiles:[[3,1,2],[3,2,2],[3,3,2,'circus'],[3,4,2],[1,1,0,'bearer'],[5,5,1,'acrobat'],[2,5,3,'conductor']]});await p.waitForTimeout(500);
 await p.evaluate(()=>{let x=12345;Math.random=()=>{x=(x*16807)%2147483647;return x/2147483647}});
 await seg('casc',async()=>{const t0=Date.now();await p.evaluate(()=>{const s=__skyv.session;window.__e=__skyv.engine.resolveRound(s.state).events;window.__dn=0;s.board.playEvents(__e,{fx:s.fx,audio:__skyv.audio,quips:false}).then(()=>__dn=1)});await p.waitForFunction(()=>__dn,null,{timeout:60000});(R.dur??={})[v]=[...((R.dur[v])||[]),{ms:Date.now()-t0}]})}
 if(t.errs.filter(e=>!/404/.test(e)).length)console.log(v,t.errs.slice(0,3));await b.close()}
const F=(r,k,d=0)=>med(r.map(x=>x[k])).toFixed(d).padStart(6);
console.log('level',LV,'dpr',DPR,W+'x'+H,E.DARK?'dark':'light',E.GL?'GL':'soft','slow x'+TH);console.log('part  ver     main/f  rend/s  gpu/s   fps    p50   p95   p99   max   up/s  long');
for(const s in R)for(const v of VS){const r=R[s][v];if(!r)continue;if(s==='dur'){console.log('cascade lasts',v,r.map(x=>x.ms).join(' '));continue}console.log(s.padEnd(5),v.padEnd(5),F(r,'main',1),F(r,'rend'),F(r,'gpu'),F(r,'fps',1),F(r,'p50',1),F(r,'p95',1),F(r,'p99',1),F(r,'max'),F(r,'up'),F(r,'lt'),E.RAW?JSON.stringify(r[0].raw.map(x=>Math.round(x))):'')}})().catch(e=>{console.error(e);process.exit(1)})

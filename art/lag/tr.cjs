// what the GPU process does while a level opens / in rest. node tr.cjs ver level ms [css]
const L=require('/home/user/skyv/art/play/lib.cjs'),fs=require('fs'),{chromium}=require('playwright');const U={v11:8798,v12:8812,new:8796,x2:8814},V=process.argv[2];
(async()=>{const b=await chromium.launch({channel:'chromium',args:['--use-gl=angle','--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist','--enable-gpu-rasterization']});
const t=await L.open({b,url:`http://localhost:${U[V]}/`,ls:L.save('all48'),w:390,h:740,dpr:3,settle:4000}),p=t.p;if(process.argv[5])await p.addStyleTag({content:process.argv[5]});
if(process.env.WARM){for(const l of [8,10]){await L.start(p,l);await p.waitForTimeout(3500)}}
if(process.env.REST){await L.start(p,+process.argv[3]||9);await p.waitForTimeout(+process.env.REST)}
await b.startTracing(p,{path:'/tmp/claude-0/s/784372650524/scratchpad/tr.json',categories:['cc','viz','gpu','gpu.service','skia.gpu','skia.shaders','skia','benchmark','toplevel','devtools.timeline','blink']});
const f=p.evaluate(ms=>new Promise(r=>{const t=performance.now(),a=[];let l=t;const f=n=>{const q=performance.now();a.push([Math.round(q-t),Math.round(q-l)]);l=q;q-t<ms?requestAnimationFrame(f):r(a.filter(x=>x[1]>60))};f()}),+process.argv[4]||2500);
if(!process.env.REST)await L.start(p,+process.argv[3]||9);console.log('late frames [at, ms]',JSON.stringify(await f));await b.stopTracing();
const ev=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/tr.json')).traceEvents;const pn={},tn={};for(const e of ev){if(e.name==='process_name')pn[e.pid]=e.args.name;if(e.name==='thread_name')tn[e.pid+':'+e.tid]=e.args.name}
const byT=new Map();for(const e of ev)if(e.ph==='X'&&e.dur){const k=(pn[e.pid]||'?')+'/'+(tn[e.pid+':'+e.tid]||'?');if(!byT.has(k))byT.set(k,[]);byT.get(k).push(e)}
for(const [k,L2] of byT){if(!/GPU|Renderer/.test(k))continue;L2.sort((a,b)=>a.ts-b.ts||b.dur-a.dur);const st=[],S={};let tot=0;for(const e of L2){while(st.length&&st[st.length-1].ts+st[st.length-1].dur<=e.ts)st.pop();if(st.length)st[st.length-1].self-=e.dur;else tot+=e.dur;e.self=e.dur;st.push(e)}for(const e of L2){const n=e.name+(e.args?.name?':'+e.args.name:'')+(e.args?.chrome_graphics_pipeline?.step?':'+e.args.chrome_graphics_pipeline.step:'');const q=S[n]||(S[n]=[0,0,0]);q[0]+=e.self;q[1]++;q[2]=Math.max(q[2],e.self)}
if(tot<8e4)continue;console.log('\n'+k,(tot/1e3|0)+'ms');for(const [n,q] of Object.entries(S).sort((a,b)=>b[1][0]-a[1][0]).slice(0,9))console.log('  ',(q[0]/1e3|0)+'ms',q[1]+'x','max',(q[2]/1e3).toFixed(0),n.slice(0,90))}
await b.close()})()

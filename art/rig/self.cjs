// node self.cjs port mode : self time per event on the main thread and other renderer threads, per main frame
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
const WALL=process.env.THR;
(async()=>{const [,,port,mode='idle']=process.argv;const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-tour32.json'));const d=JSON.parse(ls['skyv-v2']);d.hood=process.env.HOOD||'bear';ls['skyv-v2']=JSON.stringify(d);
const t=await L.open({ls,url:'http://localhost:'+port+'/',dpr:2}),p=t.p;
if(process.env.BLOCK){await t.c.route(u=>new RegExp(process.env.BLOCK).test(u.href),r=>r.abort());await p.reload();await p.waitForFunction(()=>window.__skyv)}
await L.start(p,12);await p.waitForTimeout(+process.env.WAIT||14000);if(process.env.CSS)await p.addStyleTag({content:process.env.CSS});await p.waitForTimeout(500);
if(process.env.THR){const c=await t.c.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:4});await p.waitForTimeout(4000)}
await t.b.startTracing(p,{categories:['devtools.timeline','cc','toplevel','blink','disabled-by-default-devtools.timeline']});
if(mode==='idle')await p.waitForTimeout(4000);else for(const s of [1,-1,1])await L.drag(p,{axis:'row',idx:3,steps:s});
const ev=JSON.parse((await t.b.stopTracing()).toString()).traceEvents,nm={};for(const e of ev)if(e.name==='thread_name')nm[e.pid+'/'+e.tid]=e.args.name;
const by={};for(const e of ev)if(e.ph==='X'&&e.dur)(by[e.pid+'/'+e.tid]=by[e.pid+'/'+e.tid]||[]).push(e);
const pid=Object.entries(by).filter(([k])=>nm[k]==='CrRendererMain').sort((a,b)=>b[1].length-a[1].length)[0][0].split('/')[0];
let F=0;for(const [k,l] of Object.entries(by)){if(k.split('/')[0]!==pid)continue;l.sort((a,b)=>a.ts-b.ts||b.dur-a.dur);const st=[],S={};let tot=0;for(const e of l){e.c=0;while(st.length&&st[st.length-1].ts+st[st.length-1].dur<=e.ts)st.pop();const d=(WALL?e.dur:(e.tdur??e.dur))/1000;if(st.length)st[st.length-1].c+=d;else tot+=d;st.push(e)}
for(const e of l){const o=S[e.name]=S[e.name]||[0,0];o[0]++;o[1]+=(WALL?e.dur:(e.tdur??e.dur))/1000-e.c}if(nm[k]==='CrRendererMain')F=(S['ProxyMain::BeginMainFrame']||[0])[0];
if(process.env.J&&nm[k]==='CrRendererMain')fs.appendFileSync(process.env.J,JSON.stringify({port,F,S})+'\n');if(tot>25)console.log(port,mode,nm[k],'total',tot.toFixed(0),'frames',F,'::',Object.entries(S).sort((a,b)=>b[1][1]-a[1][1]).slice(0,nm[k]==='CrRendererMain'?24:6).map(([k,v])=>k+' '+v[0]+'x '+v[1].toFixed(0)).join(' | '))}
await t.b.close()})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})

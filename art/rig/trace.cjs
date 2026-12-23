// node trace.cjs port idle|row : where does the renderer time go
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
(async()=>{const [,,port,mode='idle']=process.argv;const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-tour32.json'));const d=JSON.parse(ls['skyv-v2']);d.hood=process.env.HOOD||'bear';ls['skyv-v2']=JSON.stringify(d);
const t=await L.open({ls,url:'http://localhost:'+port+'/',dpr:2}),p=t.p;if(process.env.NOBAKE){await t.c.route('**/board.js*',async r=>{const q=await r.fetch();const b=(await q.text()).replace('function bakeSoon(str, kind) {','function bakeSoon(str, kind) { return;');await r.fulfill({response:q,body:b})});await p.reload();await p.waitForFunction(()=>window.__skyv)}await L.start(p,12);await p.waitForTimeout(9000);
if(process.env.CSS)await p.addStyleTag({content:process.env.CSS});await p.waitForTimeout(500);
const b=t.b;await b.startTracing(p,{categories:['devtools.timeline','disabled-by-default-devtools.timeline','cc']});
if(mode==='idle')await p.waitForTimeout(4000);else for(const s of [1,-1,1])await L.drag(p,{axis:'row',idx:3,steps:s});
const ev=JSON.parse((await b.stopTracing()).toString()).traceEvents,T={};
for(const e of ev)if(e.ph==='X'&&e.dur){const o=T[e.name]=T[e.name]||{n:0,ms:0};o.n++;o.ms+=(e.tdur||e.dur)/1000}
const U={};for(const e of ev)if(e.name==='FunctionCall'&&e.args.data){const k=(e.args.data.url||'').split('/').pop()+':'+e.args.data.functionName+':'+e.args.data.lineNumber;const o=U[k]=U[k]||[0,0];o[0]++;o[1]+=(e.tdur||0)/1000}console.log('   fn',Object.entries(U).sort((a,b)=>b[1][1]-a[1][1]).slice(0,9).map(([k,v])=>k+' '+v[0]+'x '+v[1].toFixed(0)).join(' | '));
console.log(process.env.NOBAKE?'nobake':'',port,mode,Object.entries(T).sort((a,b)=>b[1].ms-a[1].ms).filter(([k])=>/^(RunTask|Rast|Paint|Draw|Decode|Image|ProxyMain::Beg|FunctionCall|UpdateLayoutTree|Layerize|Commit|PrePaint|ParseHTML|Layout$|FireAnim)/.test(k)).slice(0,18).map(([k,v])=>k+' '+v.n+'x '+v.ms.toFixed(0)).join(' | '));await t.b.close()})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})

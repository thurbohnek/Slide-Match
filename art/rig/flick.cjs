// screencast while dragging: is a figure ever painted without its hood? node flick.cjs hood
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
(async()=>{const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-tour32.json'));const d=JSON.parse(ls['skyv-v2']);d.hood=process.argv[2]||'bear';ls['skyv-v2']=JSON.stringify(d);
const t=await L.open({ls,dpr:1}),p=t.p;await L.start(p,12);await p.waitForTimeout(8000);const c=await t.c.newCDPSession(p);fs.rmSync('t/fl',{recursive:true,force:true});fs.mkdirSync('t/fl');let n=0;
c.on('Page.screencastFrame',e=>{fs.writeFileSync('t/fl/'+String(n++).padStart(4,'0')+'.png',Buffer.from(e.data,'base64'));c.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})});
await c.send('Page.startScreencast',{format:'png',everyNthFrame:1});
for(const s of [1,-2,2])await L.drag(p,{axis:'row',idx:3,steps:s});for(const s of [1,-1])await L.drag(p,{axis:'col',idx:2,steps:s});
await L.fastRound(p).catch(()=>{});await p.waitForTimeout(3000);await c.send('Page.stopScreencast');console.log('frames',n);await t.b.close()})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})

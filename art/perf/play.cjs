const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
(async()=>{const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-tour32.json'));
for(const [i,url] of [L.OLD,L.NEW].entries()){if(!i&&!process.env.OLD)continue;const t=await L.open({ls,url,dpr:2}),p=t.p;await L.start(p,+process.argv[2]||12);await p.waitForTimeout(3000);await p.screenshot({path:__dirname+`/shot${i}a.png`});await L.drag(p,{axis:'row',idx:3,steps:1});await p.waitForTimeout(500);await p.screenshot({path:__dirname+`/shot${i}b.png`});
if(i)console.log(await p.evaluate(()=>{const d=__skyv.session.board.debugPerf();return JSON.stringify({c:d.canvases,b:d.canvasBytes,p:d.painter})}));console.log(t.errs);await t.b.close()}})()

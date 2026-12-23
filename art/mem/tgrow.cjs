// the town left open: memory over time. node tgrow.cjs url
const M=require('../load/ml.cjs'),L=M.E;(async()=>{const ls=M.save('all48');ls['skyv-v2-towntip']='1';const t=await L.open({ls,url:process.argv[2],dpr:3,touch:true}),p=t.p;await t.c.addInitScript(()=>{window.__nu=0;const f=URL.createObjectURL;URL.createObjectURL=b=>{__nu++;return f.call(URL,b)}});await p.reload();await p.waitForTimeout(12000);
let o='';const rep=n=>{const q=M.procs();o+=` ${n}: ${q.pss+q.gpu}`};rep('home');await p.evaluate(()=>__skyv.ui.town({noGazette:true}));for(const s of [4,10,15,30]){await p.waitForTimeout(s*1000);rep('+'+s);o+=' ('+await p.evaluate(()=>__nu)+' urls)'}
await p.evaluate(()=>__skyv.ui.home());await p.waitForTimeout(6000);rep('home');console.log(process.argv[2],o);await t.b.close()})()

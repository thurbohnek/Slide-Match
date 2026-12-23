const M=require('./ml.cjs'),L=M.E;const U={v11:'http://localhost:8823/',before:'http://localhost:8821/',new:'http://localhost:8822/'};
(async()=>{for(const v of (process.argv[2]||'v11,before').split(',')){const t=await L.open({ls:M.save('all48'),url:U[v],dpr:3,init:()=>{const R=Response;}}),p=t.p;
const rep=async n=>{await p.waitForTimeout(3000);const q=M.procs();const d=(await M.dump(t.b))[q.pid]||{};const q2=M.procs();const top=Object.entries(d).filter(([k])=>k.split('/').length<=(process.argv[3]||1)).sort((a,b)=>b[1]-a[1]).slice(0,process.argv[4]||11).map(([k,x])=>k+' '+x.toFixed(0)).join(', ');console.log(v,n,'rss',q.rss,'pss',q.pss,'gpu',q.gpu,'| after gc rss',q2.rss,'pss',q2.pss,'|',top)};
await p.waitForTimeout(9000);await rep('home');
for(const lv of [9,30]){await L.start(p,lv);await p.waitForTimeout(2500);for(const s of [1,2,-2])await L.drag(p,{axis:'row',idx:3,steps:s});await L.fastRound(p);await L.idle(p);await rep('level'+lv)}
await p.evaluate(()=>__skyv.ui.home());await rep('home2');
if(await p.evaluate(()=>!!__skyv.ui.town)){await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(6000);await rep('town')}
await p.evaluate(()=>__skyv.ui.home());await rep('home3');
console.log(Object.keys(await p.evaluate(()=>Object.fromEntries(Object.keys(__skyv.ui).map(k=>[k,1])))).join(' '),t.errs.slice(0,3));await t.b.close()}})().catch(e=>{console.error(e);process.exit(1)})

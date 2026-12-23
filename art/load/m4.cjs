// raw and "after the browser was told that memory is short" for a normal round trip. node m4.cjs v11,before,new [dpr]
const M=require('./ml.cjs'),L=M.E;const U={v11:'http://localhost:8823/',before:'http://localhost:8821/',new:'http://localhost:8822/'};const R={};
(async()=>{for(const v of (process.argv[2]||'v11,before,new').split(',')){const t=await L.open({ls:M.save(process.argv[4]||'all48'),url:U[v],dpr:+process.argv[3]||3}),p=t.p,cd=await t.c.newCDPSession(p);
const rep=async(n,w=3000)=>{await p.waitForTimeout(w);const a=M.procs();if(process.env.PRESS){await cd.send('Memory.simulatePressureNotification',{level:'critical'});await p.waitForTimeout(1500)}const b=M.procs();(R[n]??={})[v]=`${a.pss}${process.env.PRESS?'/'+b.pss:''}`};
await rep('home',12000);
for(const lv of [9,30]){await p.evaluate(async i=>{const l=(await import('/js/levels.js')).LEVELS.find(l=>l.id===i);__skyv.ui.intro(l)},lv);await rep('intro'+lv,2000);await L.start(p,lv);await p.waitForTimeout(2000);for(const s of [1,2,-2])await L.drag(p,{axis:'row',idx:3,steps:s});await L.fastRound(p);await L.idle(p);await rep('level'+lv,7000)}
for(const s of ['home','map','town','wardrobe','album','home']){await p.evaluate(s=>__skyv.ui[s](),s);await rep(s+(s=='home'?'2':''),s==='town'?9000:5000)}
await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(2500);await p.evaluate(()=>{const b=[...document.querySelectorAll('.screen:not(.is-leaving) button')].find(b=>/photo/i.test(b.dataset.act||''+b.textContent));b&&b.click()});await rep('photo',14000);await p.evaluate(()=>__skyv.ui.home());await rep('home3',6000);
if(t.errs.length)console.log(v,t.errs.slice(0,3));await t.b.close()}
for(const n in R)console.log(n.padEnd(10),JSON.stringify(R[n]))})().catch(e=>{console.error(e);process.exit(1)})

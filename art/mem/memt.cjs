// raw memory per screen: node mem.cjs url [dark] [brk] [save]   -> renderer PSS + GPU process PSS, now and the highest since the last screen (sampled every 200 ms).
// brk: the breakdown by the browser's own memory dump
const M=require('../load/ml.cjs'),L=M.E,cp=require('child_process'),fs=require('fs');const [,,url,...f]=process.argv,dark=f.includes('dark'),brk=f.includes('brk'),fast=f.includes('fast');
let pids=null;const find=()=>{const o=cp.execSync('ps -eo pid,ppid,rss,args').toString().split('\n').map(l=>l.trim().split(/\s+/));const kids=id=>o.filter(x=>x[1]===id).flatMap(x=>[x,...kids(x[0])]);const K=kids(String(process.pid));const pick=re=>K.filter(x=>re.test(x.slice(3).join(' '))).sort((a,b)=>b[2]-a[2])[0]?.[0];pids=[pick(/type=renderer/),pick(/type=gpu/)]};
const pss=p=>{try{return Math.round(+/\nPss:\s+(\d+)/.exec(fs.readFileSync(`/proc/${p}/smaps_rollup`,'utf8'))[1]/1024)}catch(e){return 0}};
(async()=>{const t=await L.open({ls:M.save((f.find(x=>/^save/.test(x))||'saveall48').slice(4)),url,dpr:3,dark,touch:true}),p=t.p;await p.evaluate(()=>window.__skyv.ready&&__skyv.ready.then(()=>1));find();let pk=0,on=true;(async()=>{while(on){const a=pss(pids[0]),b=pss(pids[1]);pk=Math.max(pk,a+b);await new Promise(r=>setTimeout(r,200))}})();const R=[];
const rep=async(n,w)=>{await p.waitForTimeout(w);const a=pss(pids[0]),b=pss(pids[1]);R.push([n,a,b,a+b,pk]);console.log(n.padEnd(9),'rend',a,'gpu',b,'sum',a+b,'peak',pk);pk=0;
if(brk){const by=await M.dump(t.b),d=by[pids[0]]||{},g=by[pids[1]]||{};const S=(o,re)=>Object.entries(o).filter(([k])=>re.test(k)).reduce((s,[,v])=>s+v,0).toFixed(0);
 const top=(o,n)=>{const T={};for(const [k,v] of Object.entries(o)){const q=k.split('/').slice(0,2).join('/');if(k===q||k.split('/').length===3&&!o[q])T[q]=(T[q]||0)+v}return Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>k+' '+v.toFixed(0)).join(', ')};
 console.log('   R:',top(d,14));console.log('   G:',top(g,6));if(f.includes('raw'))fs.writeFileSync('/tmp/claude-0/s/784372650524/scratchpad/dump-'+n+'.json',JSON.stringify(by[pids[0]],null,1))}};
const go=s=>p.evaluate(s=>__skyv.ui[s](),s);
await rep('home',12000);await go('town');await rep('level9',30000);await go('home');await rep('level30',6000);on=false;await t.b.close();return;
for(const lv of [9,30]){await p.evaluate(async i=>{const l=(await import('/js/levels.js')).LEVELS.find(l=>l.id===i);__skyv.ui.intro(l)},lv);await p.waitForTimeout(1500);await L.start(p,lv);await p.waitForTimeout(2000);for(const s of [1,2,-2])await L.drag(p,{axis:'row',idx:3,steps:s});await L.fastRound(p);await L.idle(p);await rep('level'+lv,5000)}
if(!fast)for(const s of ['home','map','town','wardrobe','album','home']){await go(s);await rep(s+(s==='home'?'2':''),s==='town'?9000:4000)}
if(fast)await go('home'),await p.waitForTimeout(2500);
await go('town');await p.waitForTimeout(3500);await p.evaluate(()=>{const b=[...document.querySelectorAll('.screen:not(.is-leaving) button')].find(b=>/photo/i.test(b.dataset.act||''+b.textContent));b&&b.click()});await rep('photo',14000);await p.evaluate(()=>document.querySelector('[data-act=photo-close]')?.click());await go('home');await rep('home3',5000);
on=false;if(t.errs.length)console.log(t.errs.slice(0,3));await t.b.close()})().catch(e=>{console.error(e);process.exit(1)})

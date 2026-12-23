// the home screen only. node homem.cjs url [dm]  (dm: deviceMemory 2, no preparing of the town)
const M=require('../load/ml.cjs'),L=M.E;(async()=>{const [,,url,dm]=process.argv;const t=await L.open({ls:M.save('all48'),url,dpr:3,touch:true}),p=t.p;
if(dm){await t.c.addInitScript(v=>Object.defineProperty(navigator,'deviceMemory',{get:()=>v}),+(process.env.DM||2));await p.reload()}
let o='';for(const s of [2,4,8,12]){await p.waitForTimeout(s*1000);const q=M.procs();o+=` +${s}: ${q.pss}+${q.gpu}`}console.log(url,dm||'',o,await p.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name.split('/').pop()).filter(n=>/webp|worker|draw/.test(n)).join(' ')));await t.b.close()})()

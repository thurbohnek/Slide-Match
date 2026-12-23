const M=require('./ml.cjs'),L=M.E;(async()=>{const t=await L.open({ls:M.save('all48'),url:process.argv[2],dpr:3,init:()=>{const W=Worker;window.__w=[];window.Worker=function(...a){const w=new W(...a);__w.push([String(a[0]),w]);return w}}}),p=t.p,cd=await t.c.newCDPSession(p);
const rep=async n=>{await p.waitForTimeout(1200);await cd.send('Memory.simulatePressureNotification',{level:'critical'});await p.waitForTimeout(1200);const q=M.procs(),d=(await M.dump(t.b))[q.pid]||{};console.log(n.padEnd(20),'pss',M.procs().pss,Object.entries(d).filter(([k])=>!k.includes('/')).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>k+' '+v.toFixed(0)).join(' '))};
await p.waitForTimeout(4000);await rep('home');await L.start(p,30);for(const x of [1,2,-2])await L.drag(p,{axis:'row',idx:3,steps:x});await rep('drags');
console.log(await p.evaluate(()=>__w.map(w=>w[0].split('/').pop())));
await p.evaluate(()=>{for(const [n,w] of __w)if(/flatdraw/.test(n))w.terminate()});await rep('flat worker gone');
await p.evaluate(()=>{for(const [n,w] of __w)if(/tile/.test(n))w.terminate()});await rep('tile worker gone');
await p.evaluate(()=>{for(const c of document.querySelectorAll('canvas'))if(c.width===300)c.remove()});await rep('layers gone');
await p.evaluate(()=>{for(const c of document.querySelectorAll('canvas'))if(c.width>500)c.width=c.height=1});await rep('fx gone');
await p.evaluate(()=>{for(const c of document.querySelectorAll('.sc-layer,.sb-floor,img'))c.remove()});await rep('images gone');
await p.evaluate(()=>{for(const c of document.querySelectorAll('.screen'))c.remove()});await rep('screen gone');await t.b.close()})()

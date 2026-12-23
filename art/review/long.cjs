// memory + keyboard: replay level 14 many times, watch heap and node count
const L=require('./lib.cjs'),fs=require('fs');(async()=>{const t=await L.open({url:'http://localhost:8796/',ls:JSON.parse(fs.readFileSync('save-mid.json')),w:390,h:740});const p=t.p;const c=await p.context().newCDPSession(p);await c.send('HeapProfiler.enable');await c.send('Performance.enable');
for(let i=0;i<7;i++){for(const lv of[14]){await L.start(p,lv);await p.waitForTimeout(500);for(let r=0;r<2;r++){await L.fastRound(p).catch(()=>{});for(let k=0;k<6;k++){await L.skip(p).catch(()=>{});await p.waitForTimeout(120)}}}
for(const s of['map','town','wardrobe','home']){await p.evaluate(s=>__skyv.ui[s](),s);await p.waitForTimeout(500)}
await c.send('HeapProfiler.collectGarbage');const m=Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));console.log(i,'heapMB',(m.JSHeapUsedSize/1e6).toFixed(1),'nodes',m.Nodes,'listeners',m.JSEventListeners,'docs',m.Documents)}
// keyboard
await L.start(p,14);await p.waitForTimeout(1500);const foc=()=>p.evaluate(()=>{const a=document.activeElement;return a.className?.baseVal??(a.className+'|'+(a.getAttribute('aria-label')||a.innerText||'').slice(0,120))});console.log('focus',await foc());
await p.keyboard.press('ArrowDown');await p.keyboard.press('Shift+ArrowRight');await p.waitForTimeout(900);console.log('kbd slide',JSON.stringify(await L.info(p)),await foc());await p.keyboard.press('z');await p.waitForTimeout(700);console.log('undo',JSON.stringify(await L.info(p)));
console.log('live',await p.evaluate(()=>[...document.querySelectorAll('[aria-live]')].map(e=>e.innerText).filter(Boolean)));
console.log(t.errs.filter(e=>!/preload|404/.test(e)));await t.b.close()})()

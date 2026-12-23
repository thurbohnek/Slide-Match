const L=require('./lib.cjs');(async()=>{const t=await L.open({vp:{width:900,height:620},touch:false,data:L.save(1200),dsf:1.5});
await t.p.evaluate(async()=>{const N=['Mayor Puff','Granny Knit','Baker Bun','Tilly the Builder','Ringmaster Rollo','Lamplighter Lou'],U=window.__skyv.ui;const d=document.createElement('div');d.id='zz';d.style.cssText='position:fixed;inset:0;z-index:99999;background:#cfe8d8;overflow:auto';document.body.append(d);
const g=(p,w,vb,h)=>N.map(n=>`<svg width="${w}" height="${h||w}" viewBox="${vb}" style="margin:2px;border-radius:12px;background:#fff6">${U.folkFig?U.folkFig(n,p):''}</svg>`).join('');
d.innerHTML='<div>'+g({},140,'0 -20 100 120',168)+'</div><div>'+g({face:'open',RH:[76,16],thumb:null},140,'0 -20 100 120',168)+'</div><div>'+g({tilt:8,by:2},56,'22 -9 56 56')+g({},36,'22 -9 56 56')+'</div>'});
await t.p.waitForTimeout(2500);await t.shot(process.argv[2]||'folk');console.log(t.logs);await t.b.close()})()

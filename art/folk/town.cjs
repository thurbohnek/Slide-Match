const L=require('./lib.cjs');(async()=>{const d=L.save(11746);const kinds=['dog','cat','duck'];d.roster.forEach((r,i)=>r.pet={kind:kinds[i%3],name:['Biscuit','Mochi','Puddles'][i%3]});
const t=await L.open({data:d,vp:{width:390,height:740}});await t.p.evaluate(()=>__skyv.ui.town());await t.p.waitForTimeout(5000);await t.shot('town1');
await t.p.evaluate(()=>{const s=[...document.querySelectorAll('*')].find(e=>e.scrollWidth>e.clientWidth+200&&getComputedStyle(e).overflowX!=='visible');if(s)s.scrollLeft=500});await t.p.waitForTimeout(2500);await t.shot('town2');
console.log(await t.p.evaluate(()=>document.querySelectorAll('[data-act]').length),t.logs);await t.b.close()})()

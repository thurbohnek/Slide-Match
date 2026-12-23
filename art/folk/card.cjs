const L=require('./lib.cjs');(async()=>{const d=L.save(1200);d.roster.forEach((r,i)=>r.pet={kind:['dog','cat','duck'][i%3],name:'Biscuit'});
const t=await L.open({data:d,reduced:true});await t.p.evaluate(()=>__skyv.ui.town());await t.p.waitForTimeout(2500);
await t.p.getByText('Ziggy the').first().click();await t.p.waitForTimeout(1500);await t.shot('card');await t.p.keyboard.press('Escape');await t.p.waitForTimeout(500);
const g=await t.p.evaluate(()=>{const u=__skyv.ui;return Object.keys(u).filter(k=>/gaz|story|comment/i.test(k))});console.log(g);
await t.p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(b=>/gazette/i.test(b.textContent+b.getAttribute('aria-label')));b&&b.click()});await t.p.waitForTimeout(1800);await t.shot('gaz');console.log(t.logs);await t.b.close()})()

// town photo with 11,746 people. node photo.cjs url out [dark]
const M=require('../load/ml.cjs'),L=M.E;const [,,url,out,dk]=process.argv;const D='/tmp/claude-0/s/784372650524/scratchpad/';
(async()=>{const t=await L.open({ls:M.save('all48'),url,dpr:3,touch:true,dark:dk==='dark'}),p=t.p;await p.evaluate(()=>window.__skyv.ready&&__skyv.ready.then(()=>1));await p.waitForTimeout(1500);
const t0=Date.now();await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(5000);await p.evaluate(()=>{const b=[...document.querySelectorAll('.screen:not(.is-leaving) button')].find(b=>/photo/i.test(b.dataset.act||''+b.textContent));b&&b.click()});await p.waitForTimeout(400);await p.screenshot({path:D+out+'-0.png'});await p.waitForTimeout(14000);await p.screenshot({path:D+out+'-1.png'});
console.log(await p.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>c.className+' '+c.width+'x'+c.height).join('; ')));
const c=await p.evaluate(()=>{const q=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0].getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]});
await p.mouse.move(...c);for(let i=0;i<8;i++){await p.mouse.wheel(0,-240);await p.waitForTimeout(80)}await p.waitForTimeout(3000);await p.screenshot({path:D+out+'-2.png'});
console.log(await p.evaluate(()=>document.body.innerText.match(/11[,.]?746[^\n]*/g)));console.log(t.errs.slice(0,5));await t.b.close()})()

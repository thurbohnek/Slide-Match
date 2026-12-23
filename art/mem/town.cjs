// town: opens it, scrolls, builds, selects; pictures. node town.cjs url out [dark]
const M=require('../load/ml.cjs'),L=M.E;const [,,url,out,dk]=process.argv;const D='/tmp/claude-0/s/784372650524/scratchpad/';
(async()=>{const t=await L.open({ls:M.save('all48'),url,dpr:3,touch:true,dark:dk==='dark'}),p=t.p;await p.evaluate(()=>window.__skyv.ready&&__skyv.ready.then(()=>1));await p.waitForTimeout(1500);
const t0=Date.now();await p.evaluate(()=>__skyv.ui.town());for(let i=0;i<4;i++){await p.waitForTimeout(250);await p.screenshot({path:D+out+'-t'+i+'.png'})}await p.waitForFunction(()=>!document.querySelector('.t3-veil')&&document.querySelector('.town-scene .t3-sky'),null,{timeout:15000}).catch(()=>console.log('veil stays'));console.log('scene after',Date.now()-t0);
await p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/Fold the paper/.test(b.textContent))?.click());await p.waitForTimeout(2500);await p.screenshot({path:D+out+'-a.png'});await p.evaluate(()=>{document.querySelector('.town-pan').scrollLeft=300});await p.waitForTimeout(900);await p.screenshot({path:D+out+'-b.png'});
await p.evaluate(()=>window.scrollTo(0,420));await p.waitForTimeout(900);await p.screenshot({path:D+out+'-c.png'});
console.log(await p.evaluate(()=>[...document.querySelectorAll('.town image')].map(i=>i.getAttribute('href')).filter(h=>/webp/.test(h)).length+' refs to whole sheets, '+document.querySelectorAll('.town svg.spr').length+' crops'));
if(t.errs.length)console.log(t.errs.slice(0,5));await t.b.close()})()

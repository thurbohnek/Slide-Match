// asserts drawn === rescued; usage: node photo.cjs name:n:w:h[:dark][:again] ...
const L=require('./lib.cjs'),assert=require('assert');
(async()=>{for(const a of process.argv.slice(2)){const [name,n,w,h,...f]=a.split(':');const N=+n;
 const S=await import('/home/user/skyv/game/js/levels.js');
 const R=(S.RARES||[]).slice(0,5).map(r=>r.id);
 const t=await L.open({vp:{width:+w,height:+h},dark:f.includes('dark'),touch:+w<900,data:L.save(N,{built:N<100?['houses']:undefined,roster:Math.min(14,N),album:N>1000?Object.fromEntries(R.map(r=>[r,3])):{}}),wait:700});
 await t.p.evaluate(()=>{window.__lt=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push(Math.round(e.duration))}).observe({entryTypes:['longtask']});__skyv.ui.town();});
 await t.p.waitForTimeout(900);await t.p.evaluate(()=>{__lt.length=0;document.querySelector('[data-act=photo]').click()});
 const done=()=>t.p.waitForFunction(()=>document.querySelector('.photo-sheet.ready'),null,{timeout:90000});
 const t0=Date.now();await done();const ms=Date.now()-t0;
 for(let i=0;i<f.filter(x=>x==='again').length;i++){await t.p.click('[data-act=photo-again]');await t.p.waitForTimeout(200);await done();}
 const r=await t.p.evaluate(()=>{const c=document.querySelector('.photo-cv');return{drawn:+c.dataset.drawn,resc:+c.dataset.rescued,saved:__skyv.ui.data.totalRescued,size:[c.width,c.height],lt:__lt.slice()}});
 assert.strictEqual(r.drawn,N);assert.strictEqual(r.saved,N);assert.strictEqual(r.resc,N);
 await t.p.waitForTimeout(800);await t.shot('ph-'+name);
 if(f.includes('find')){await t.p.click('[data-act=photo-find]');await t.p.waitForTimeout(1800);await t.shot('ph-'+name+'-find');}
 if(f.includes('wall')){await t.p.waitForTimeout(6000);const m=await t.p.evaluate(()=>{const c=document.querySelector('.photo-card');c.scrollTop=9999;return [...document.querySelectorAll('.m8-wall [data-mark]')].map(b=>[+b.dataset.mark,+b.querySelector('canvas').dataset.drawn])});for(const [x,y] of m)assert.strictEqual(x,y);console.log(m.length,'thumbs ok');await t.shot('ph-'+name+'-wall');}
 console.log(name,N,'drawn===rescued ok',ms+'ms',JSON.stringify(r.size),'long:',r.lt.join(','),t.logs);await t.b.close();}})().catch(e=>{console.error(e);process.exit(1)});

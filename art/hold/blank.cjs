// real drags on game/, watcher counts blank figures
const L=require('../play/lib.cjs');(async()=>{const t=await L.open({touch:true,url:'http://localhost:8796/',ls:L.save('mid')}),p=t.p;await p.waitForTimeout(1000);await p.evaluate(async()=>{const Q=await import('/js/levels.js');__skyv.startLevel(Q.LEVELS.find(l=>l.id===9))});await p.waitForTimeout(3500);await L.vis(p);
for(let k=0;k<2;k++){for(let i=0;i<2;i++){const h=await p.evaluate(()=>{const h=__skyv.engine.hint(__skyv.session.state);return h&&(h.shift||h)});if(!h||!h.axis)break;await L.drag(p,h)}await p.evaluate(()=>document.querySelector('.screen-game:not(.is-leaving) [data-act=run]')?.click());await p.waitForTimeout(7000)}
await L.visOut(p,'lv9');console.log('errs',t.errs);await t.b.close()})()

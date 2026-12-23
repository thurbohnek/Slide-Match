// returning player at given size; lists cut-off text and small targets
const L=require('./lib.cjs'),fs=require('fs');const [,,save,w,h,scheme]=process.argv;
(async()=>{const ls=JSON.parse(fs.readFileSync(`save-${save}.json`));
// longest names in town
const t=await L.open({url:'http://localhost:8796/',ls,w:+w,h:+h,scheme,settle:2500});const p=t.p;const tag=`r${save}${w}${scheme||''}`;
const scan=async k=>{const r=await p.evaluate(()=>{const o=[];const root=document.querySelector('.sheet.on')||document.querySelector('.screen:not(.is-leaving)');for(const e of root.querySelectorAll('*')){if(e.closest('svg')||!e.offsetParent)continue;const txt=[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim());if(!txt)continue;const cs=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+1&&cs.overflowX!=='visible'&&cs.display!=='inline')o.push('CUT '+e.className+': '+e.innerText.slice(0,60)+` ${e.clientWidth}/${e.scrollWidth}`);const b=e.getBoundingClientRect();if(b.right>innerWidth+1&&b.width<innerWidth&&!e.closest('[class*=scroll],[class*=rail]'))o.push('OUT '+e.className+' '+e.innerText.slice(0,40));if(parseFloat(cs.fontSize)<11)o.push('SMALL '+cs.fontSize+' '+e.className+' '+e.innerText.slice(0,30))}
 for(const b of root.querySelectorAll('button,a,[role=button]')){if(!b.offsetParent)continue;const n=(b.getAttribute('aria-label')||b.innerText||b.title||'').trim();const q=b.getBoundingClientRect();if(!n)o.push('NONAME '+b.outerHTML.slice(0,90));if(q.width&&(q.width<32||q.height<32))o.push('TINY '+n.slice(0,30)+` ${q.width|0}x${q.height|0}`)}
 if(document.documentElement.scrollWidth>innerWidth)o.push('PAGE wider '+document.documentElement.scrollWidth);return [...new Set(o)].slice(0,14)});console.log('##',k,JSON.stringify(r,null,0));await t.shot(tag+'-'+k)};
await scan('home');for(const s of['map','tour','town','wardrobe','album']){await p.evaluate(s=>__skyv.ui[s]?.(),s);await p.waitForTimeout(2200);await scan(s)}
await L.start(p,save==='tour32'?'t33':save==='early'?6:21);await p.waitForTimeout(2200);await scan('game');
await L.playOut(p).catch(e=>console.log(e.message));await p.waitForTimeout(3000);await scan('result');
console.log(t.errs.filter(e=>!/preload|404/.test(e)));await t.b.close()})()

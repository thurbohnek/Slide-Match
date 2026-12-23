const {chromium}=require('/opt/node22/lib/node_modules/playwright');const fs=require('fs');
const base=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-all48.json'));
const PJ=['houses','bakery','square','garden','circus','fountain','carousel','bandstand','ferris','bridge','balloons','stage','rink'];
const DEC=['lamps','benches','flowerbeds','bunting','paint','statue','pond','clock','fireworks','treehouse'];
const SV=['kite','lantern','pumpkin','pancakes','balloon','firefly','gramophone','circusflag','snowglobe','icelantern','maypole','flowercart'];
exports.saves={
 full(t=3){const s=JSON.parse(base['skyv-v2']);s.town={built:PJ,spent:1000,upgrades:Object.fromEntries(PJ.map(p=>[p,t])),decor:DEC};s.totalRescued=32000;s.souvenirs=Object.fromEntries(SV.map(i=>[i,1]));return s},
 mid(){const s=JSON.parse(base['skyv-v2']);s.town={built:['houses','bakery','square','fountain'],spent:300,upgrades:{houses:1},decor:['lamps']};s.totalRescued=4000;return s},
 early(){const s=JSON.parse(base['skyv-v2']);s.town={built:['houses'],spent:50};s.totalRescued=260;for(const k in s.levels)if(+k>6)delete s.levels[k];return s},
 raw(){return JSON.parse(base['skyv-v2'])},
 none(){const s=JSON.parse(base['skyv-v2']);s.town={built:[],spent:0};s.totalRescued=30;for(const k in s.levels)if(+k>2)delete s.levels[k];return s}};
exports.open=async(o={})=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:o.w||390,height:o.h||740},colorScheme:o.dark?'dark':'light',deviceScaleFactor:o.dpr||2,reducedMotion:o.rm?'reduce':'no-preference'});
 const sv=typeof o.save==='object'?o.save:exports.saves[o.save||'full'](o.tier);
 await c.addInitScript(ls=>{try{if(!sessionStorage.__e){sessionStorage.__e=1;for(const k in ls)localStorage.setItem(k,ls[k])}}catch(e){}},{...base,'skyv-v2':JSON.stringify(sv),'skyv-v2-gazette':JSON.stringify(Array.from({length:20},(_,i)=>String(i)).concat(['t10','t20','t30'])),...(o.ls||{})});
 if(o.hour!==0)await c.addInitScript(h=>{Date.prototype.getHours=function(){return h}},o.hour||12);
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message+e.stack.slice(0,300)));p.on('console',m=>{if(m.type()=='error')errs.push(m.text())});
 if(o.pre)await o.pre(p,c);
 await p.goto((o.old?'http://localhost:8798/':(process.env.U||'http://localhost:8822/'))+(o.q||''));await p.waitForFunction(()=>window.__skyv,null,{timeout:40000});await p.waitForTimeout(300);
 if(o.town!==false){await p.evaluate(()=>{__skyv.ui.town({noGazette:true})});await p.waitForTimeout(o.settle||2500);if(!o.old&&!o.rawscene)await p.waitForFunction(()=>document.querySelector(".town-scene > image"),null,{timeout:12000}).catch(()=>console.log("NOT FLAT"))}
 return{b,c,p,errs}};
// whole panorama: widen viewport is wrong (layout), so scroll & stitch
exports.pano=async(p,name)=>{const n=await p.evaluate(()=>{const e=document.querySelector('.town-pan');return{w:e.scrollWidth,c:e.clientWidth}});let i=0;const files=[];for(let x=0;x<n.w;x+=n.c){await p.evaluate(x=>{document.querySelector('.town-pan').scrollLeft=x},x);await p.waitForTimeout(250);const f=`shots/_${name}${i++}.png`;await(await p.$('.town-pan')).screenshot({path:f});files.push(f)}return files};

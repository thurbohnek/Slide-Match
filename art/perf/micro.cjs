const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),c=await b.newContext({deviceScaleFactor:2}),p=await c.newPage();await p.goto('http://localhost:8796/SPEC.md');await p.addScriptTag({path:__dirname+'/samp.js'});
console.log(await p.evaluate(async()=>{const T=(await mkSample()).slice(0,120),TC=await import('/js/tilecanvas.js');const O=[];const strs=T.flatMap(s=>[s.p.lo,s.p.hi]);
const t=(n,f,k=6)=>{const a=[];for(let i=0;i<k;i++){const t0=performance.now();f();a.push(performance.now()-t0)}a.sort((x,y)=>x-y);O.push(n+' '+(a[k>>1]*1000/strs.length).toFixed(0)+' us/layer')};
t('compile',()=>{TC.release();for(const s of strs)TC.compile(s)});const L=strs.map(s=>TC.compile(s)).filter(l=>l&&l.box);
for(const wrf of [false,true]){const cvs=L.map(()=>{const c=document.createElement('canvas');c.width=100;c.height=110;return c.getContext('2d',{willReadFrequently:wrf})});
const flush=()=>{for(const g of [cvs[0],cvs[50],cvs[100]])g.getImageData(0,0,1,1)};
t('paint record wrf='+wrf,()=>L.forEach((l,i)=>TC.paint(cvs[i],l,1.1,0,0)));
t('paint+flush wrf='+wrf,()=>L.forEach((l,i)=>{TC.paint(cvs[i],l,1.1,0,0);cvs[i].getImageData(0,0,1,1)}));
const noimg=L.map(l=>({...l,ops:l.ops.filter(o=>!o.q)})),only=L.map(l=>({...l,ops:l.ops.filter(o=>o.q)}));
t(' no images',()=>noimg.forEach((l,i)=>{TC.paint(cvs[i],l,1.1,0,0);cvs[i].getImageData(0,0,1,1)}));t(' only images',()=>only.forEach((l,i)=>{TC.paint(cvs[i],l,1.1,0,0);cvs[i].getImageData(0,0,1,1)}));}
return O.join('\n')+' imgs/layer '+(L.reduce((a,l)=>a+l.ops.filter(o=>o.q).length,0)/L.length)}));await b.close()})()

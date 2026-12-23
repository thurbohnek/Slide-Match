// node sheet.cjs <set> <out.png> [size] [drawn]   contact sheet of figures through the real figures.js
const {chromium}=require('playwright');
const [,,set='sp',out='shots/s.png',size='140',drawn='']=process.argv;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:900},deviceScaleFactor:+(process.env.DPR||1)});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()=='error')console.log('C',m.text())});
await p.route('**/blank.html',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
await p.goto('http://localhost:8796/blank.html');
await p.evaluate(async({set,size,drawn,small})=>{
 const F=await import('/js/figures.js');const S=await import('/js/sprites.js');const D=await import('/js/sprites.data.js');
 if(!drawn)await S.loadPacks(Object.keys(D.PACKS));
 document.body.style.cssText='margin:6px;background:'+(set.endsWith('D')?'#241d33':'#cfe3f2')+';display:flex;flex-wrap:wrap;gap:4px';set=set.replace(/D$/,'');
 const L=[];const A=[0,45,90,135,180,225,270,315];
 const add=(t,pose,look,opts)=>L.push([t,pose||{},{hood:'bear',...(look||{}),...(small?{small:true}:{})},opts||{}]);
 const views=(t,look)=>{add(t,{},look);add(t,{side:true,sw:.6},look,{side:true});for(const a of [22.5,45,90,135,180,247.5,315])add(t,{ang:a},look)};
 if(set=='sp')['bearer','acrobat','conductor','circus','postman'].forEach((k,i)=>views({id:i+3,color:i,kind:k},{hood:'bear'}));
 if(set=='obs'){const T=[{guard:1},{umbrella:1},{home:1},{crate:1},{stubborn:1},{sleep:1},{snowman:2},{snowman:1}];T.forEach((x,i)=>add({id:i+3,color:i%6,...x}));add({id:4,color:3,guard:1},{whistle:1});T.slice(0,4).forEach((x,i)=>add({id:i+3,color:i%6,...x},{side:true},null,{side:true}));
   add({id:1,color:0,guard:1},{whistle:1});for(let i=0;i<4;i++)add({id:i,color:i+1,umbrella:1},{umbSpin:i/4});
   for(const x of [{guard:1},{umbrella:1},{home:1}])for(const a of [45,90,180])add({id:5,color:2,...x},{ang:a});
   for(let i=0;i<6;i++)add({id:i,color:i},{},{winter:1});add({id:3,color:1},{side:true},{winter:1},{side:true});add({id:3,color:1},{ang:135},{winter:1});add({id:1,color:1},{ang:45},{winter:1});
   views({id:3,color:3,pip:1,pipHits:2});add({id:3,color:3,sleep:1},{},{pyj:1});add({id:3,color:3},{},{bun:1});}
 if(set=='rare')F.RARE_LOOKS.forEach((r,i)=>{for(const f of [0,'s',45,135,180,270])f==='s'?add({id:i,color:i%6},{side:true},{rare:r},{side:true}):add({id:i,color:i%6},{ang:f},{rare:r})});
 if(set=='fit')['scarf','sunglasses','partyhat','starbadge','cape','goldshoes','bdcrown','crown','rainbow','bowtie','sailor','sunhat','earmuffs','apples','lantern','rope'].forEach((r,i)=>{for(const f of [0,'s',45,180])f==='s'?add({id:i,color:i%6},{side:true},{outfit:{a:r}},{side:true}):add({id:i,color:i%6},{ang:f},{outfit:{a:r}})});
 document.body.innerHTML=L.map(([t,po,lo,op])=>{const r=F.tileSvg(t,po,1.2,{look:lo,...op});return `<svg width="${size}" height="${size*1.2}" viewBox="-6 -28 112 130" overflow="visible">${r}</svg>`}).join('');
},{set,size:+size,drawn,small:!!process.env.SMALL});
await p.waitForTimeout(400);await p.screenshot({path:out,fullPage:true});await b.close()})();

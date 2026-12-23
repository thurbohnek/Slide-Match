const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1100,height:900}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log(m.text()));
await p.goto('http://localhost:8796/SPEC.md');await p.setContent('<base href="http://localhost:8796/"><body style="margin:0;background:'+(process.argv[3]||'#9fcf8a')+'"><div id=a></div>');
await p.evaluate(async()=>{const F=await import('/js/figures.js'),S=await import('/js/sprites.js');await S.loadPacks(['pets']);
const find=(k,i)=>{const L={dog:6,cat:6,duck:3}[k];const seen=new Set();for(let s=0;s<900;s++){const c=F.petLook(k,s);if(!seen.has(c.b+(c.sp||''))){seen.add(c.b+(c.sp||''))}}return seen};
const seedFor=(k,b,sp)=>{for(let s=0;s<999;s++){const c=F.petLook(k,s);if(c.b===b&&(c.sp||'')===sp)return s}};
let h='';for(const k of F.PET_KINDS){const seen=[...find(k)];for(const id of (window.ALL||seen).slice(0,+(new URLSearchParams(location.search).get('n')||9))){const b=id.slice(0,7),sp=id.slice(7),s=seedFor(k,b,sp);if(!S.hasSpr('pets.'+k+'0.side.body'))continue;
const P=[{name:'sit'},{name:'stand',wag:0},{name:'stand',view:'side'},{name:'walk',t:.06},{name:'walk',t:.17},{name:'walk',t:.3,dir:-1},{name:'sniff',t:.4},{name:'sit',view:'side'},{name:'jump',view:'front',t:.1},{name:'jump',t:.1},{name:'sleep'},{name:'sleep',view:'front'}];
const row=P.map(q=>'<svg width=88 height=88 viewBox="0 0 100 100" style="overflow:visible">'+F.pet(k,q,s)+'</svg>').join('');if(!row.includes('class="spr"'))continue;h+='<div>'+row+'</div>'}}
document.getElementById('a').innerHTML=h});await p.waitForTimeout(400);await p.screenshot({path:process.argv[2],fullPage:true});await b.close()})()

const L=require('./lib.cjs'),fs=require('fs');const url=process.argv[2]||L.NEW;
const P='<img src=x onerror=window.__x=1>"\'><svg onload=window.__x=2>';
(async()=>{
 // a legit mid-game run first
 const ls=JSON.parse(fs.readFileSync('save-all48.json'));const t=await L.open({url,ls,w:390,h:740});const p=t.p;
 await L.start(p,'t33');await p.waitForTimeout(1500);await L.fastRound(p);await p.waitForTimeout(600);for(let k=0;k<30;k++){await L.skip(p);await p.waitForTimeout(150)}await p.evaluate(()=>__skyv.saveRun());
 const cur=await L.ls(p);await t.b.close();
 const taint=(v,k)=>typeof v==='string'?(['kind','id','type','sig','dir','last','date','levelId','hood','twist'].includes(k)?v:P):Array.isArray(v)?v.map(x=>taint(x,k)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([a,b])=>[a,taint(b,a)])):v;
 const d=JSON.parse(cur['skyv-v2']);const R=(o)=>({...o,name:P,nick:P,line:P,where:P,levelName:P,date:P,levelId:P});
 d.roster=(d.roster||[]).map(R);d.birthdays=[1,2,3].map(()=>({name:P,levelId:P,levelName:P,date:P}));d.birthdaysTotal=9;d.pip={caught:1,last:{levelId:P,levelName:P,date:P}};d.records={rescued:{n:50,levelId:P,levelName:P},cascade:{n:9,levelId:6,levelName:P},points:{n:5000,levelName:P}};d.streak={count:3,last:P};d.playerBirthday=P;d.seenIntro={[P]:true};d.levels[P]={stars:3};d.tour.choice={33:P};
 const run=JSON.parse(cur['skyv-v2-run']||'null');let n=0;
 if(run){run.goals=run.goals.map(g=>({...g,type:P,kind:P}));run.snap.lucky={id:'bakery',name:P,by:P,text:P};run.snap.startSpecials=[{kind:P,r:0,c:0,tileId:1}];run.snap.startSpecial={kind:P,r:0,c:0,tileId:1};run.ext={...run.ext,near:{text:P,delta:5,kind:P,gains:[{type:P,n:1}],goal:P,shift:{axis:'row',idx:P,steps:1}},bday:{id:run.snap.grid.flat().filter(Boolean)[5].id,name:P,color:0,key:P},friend:{id:run.snap.grid.flat().filter(Boolean)[9].id,name:P,times:3,rosterId:1},lucky:{total:P,count:P},pipCaught:{n:1,count:1,line:P,first:true},friends:[P]};run.buddy={kind:P,booster:P}}
 const seen={bdays:P,tapHint:P,['sp-bearer']:P};
 const o={...cur,'skyv-v2':JSON.stringify(d)};if(run)o['skyv-v2-run']=JSON.stringify(run);for(const k in cur)if(!['skyv-v2','skyv-v2-run'].includes(k))console.log('key',k,cur[k].slice(0,100));
 for(const variant of [seen,'str',5,[1],null]){const u=await L.open({url,ls:{...o,'skyv-v2-seen':JSON.stringify(variant),'skyv-fxseen':JSON.stringify(variant),'skyv-theme':P,'skyv-v2-gazette':P},w:390,h:740,settle:1500});const q=u.p;
  const chk=async w=>{const r=await q.evaluate(()=>[window.__x,document.querySelectorAll('img[src=x],svg[onload]').length]);if(r[0]||r[1])console.log('INJECTED',w,r);n++};
  if(await L.cur(q)!=='home')console.log('cur',await L.cur(q));await chk('home');
  for(const s of variant===seen?['map','town','tour','wardrobe','album','settings','photo','gazette']:['town']){await q.evaluate(s=>__skyv.ui[s]?.(),s).catch(e=>console.log(s,e.message.slice(0,200)));await q.waitForTimeout(1300);await chk(s);if(s==='town'&&variant===seen){for(const b of await q.$$('.nf-btn')){await b.click({force:true,timeout:1000}).catch(()=>{});await q.waitForTimeout(300);await chk('folk')}
     await q.evaluate(()=>{for(const b of document.querySelectorAll('.screen:not(.is-leaving) button'))if(/gazette|photo|birthday/i.test(b.innerText+b.getAttribute('aria-label')))b.click()});await q.waitForTimeout(1500);await chk('town-sheets');}
   await q.keyboard.press('Escape');await q.waitForTimeout(300)}
  const res=await q.evaluate(()=>{try{return __skyv.resumeRun()}catch(e){return 'EX '+e.message}});await q.waitForTimeout(3500);await chk('resumed');console.log('resume',res,JSON.stringify(variant).slice(0,20));
  if(res===true){await L.playOut(q).catch(e=>console.log('po',e.message.slice(0,100)));await q.waitForTimeout(2500);await chk('result')}
  await L.start(q,14);await q.waitForTimeout(900);await L.fastRound(q);await q.waitForTimeout(3000);await chk('L14');
  console.log('errs',u.errs.slice(0,6));await u.b.close();}
 console.log('checks',n)})()

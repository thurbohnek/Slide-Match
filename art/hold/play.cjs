// real play on the hotfix: old saves and a new player, light and dark, real drags; page errors, failed requests, blank figures
const {chromium}=require('playwright'),L=require('/home/user/skyv/art/play/lib.cjs');const url=process.argv[2]||'http://localhost:8820/',O='/tmp/claude-0/s/784372650524/scratchpad/hold/';
(async()=>{const b=await chromium.launch();let bad=0;
for(const [n,save,dark,vp,ids] of [['mid','mid',0,[390,740],[5,20]],['tour32','tour32',1,[360,640],[30,45]],['new',null,1,[390,740],[1,2]]]){
 const c=await b.newContext({viewport:{width:vp[0],height:vp[1]},deviceScaleFactor:2,colorScheme:dark?'dark':'light',hasTouch:false});if(save)await c.addInitScript(s=>{for(const k in s)if(localStorage.getItem(k)==null)localStorage.setItem(k,s[k])},L.save(save));
 const p=await c.newPage();p.on('pageerror',e=>{bad++;console.log('PAGEERROR',n,e.message)});p.on('console',m=>{if(m.type()==='error'){bad++;console.log('CONSOLE',n,m.text())}});p.on('response',r=>{if(r.status()>=400){bad++;console.log(r.status(),r.url())}});
 await p.goto(url);await p.waitForFunction(()=>window.__skyv?.ui);await p.waitForTimeout(2500);await p.screenshot({path:O+'p-'+n+'-home.png'});
 for(const id of ids){await p.evaluate(async id=>{const L=await import('/js/levels.js');__skyv.startLevel(L.LEVELS.find(l=>l.id===id))},id);await p.waitForTimeout(3500);for(let i=0;i<4;i++)if(!await L.go(p,/^(play|start|got it|ok|let.s go|skip|continue)/i))break;else await p.waitForTimeout(900);
  await L.vis(p);let done=0,held=0;const r0=await p.evaluate(()=>JSON.stringify(__skyv.session.state.grid.map(r=>r.map(t=>t&&t.id))));
  for(let k=0;k<5;k++){const sh=await p.evaluate(()=>{const s=__skyv.session;if(!s||s.dead||s.running)return null;const h=__skyv.engine.hint(s.state);return h&&(h.shift||h)});if(!sh||!sh.axis)break;
   await L.drag(p,sh,{wait:700});const x=await p.evaluate(()=>[...document.querySelectorAll('.sheet.on')].length);await p.screenshot({path:O+`p-${n}-${id}-${k}.png`});done++;
   // Done button when a level needs it
   await L.go(p,/^done|^go!?$|rescue/i);await p.waitForFunction(()=>!__skyv.session||(!__skyv.session.running&&!__skyv.session.board.busy),{timeout:25000}).catch(()=>console.log('still busy',n,id));await p.waitForTimeout(600)}
  const r1=await p.evaluate(()=>__skyv.session?JSON.stringify(__skyv.session.state.grid.map(r=>r.map(t=>t&&t.id))):'ended');console.log(n,'level',id,'drags',done,'board changed',r0!==r1);await L.visOut(p,n+id).catch(e=>console.log('vis',e.message.slice(0,80)))}
 await c.close()}
console.log('problems',bad);await b.close()})()

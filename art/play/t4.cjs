const L=require('./lib.cjs');const {ok}=L,fs=require('fs');const part=process.argv[2];
const ST=p=>p.evaluate(()=>{const e=[...document.querySelectorAll('.sheet.on')].map(x=>x.className.replace(/sheet|on|\s+/g,' ').trim()||x.querySelector('h3')?.textContent);return{cur:__skyv.ui.current,sheets:e,alive:!!__skyv.session,hist:history.length,url:location.pathname}});
const B=async(p,n=1,gap=0)=>{for(let i=0;i<n;i++){await p.evaluate(()=>history.back());if(gap)await p.waitForTimeout(gap)}await p.waitForTimeout(650);return p.evaluate(()=>window.__skyv?1:0).catch(()=>0)};
(async()=>{const ls=JSON.parse(fs.readFileSync('save-'+(process.argv[3]||'tour32')+'.json'));const noStore=part==='nostore';
const t=await L.open({ls:noStore?null:ls,touch:true,...(noStore?{init:()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})}}:{})});const p=t.p;
const vis=async(sel,re)=>{for(const b of await p.$$('.screen:not(.is-leaving) '+sel))if(await b.isVisible()&&(!re||re.test((await b.innerText())+(await b.getAttribute('aria-label')||''))))return b;return null};
const tap=async(sel,re)=>{const b=await vis(sel,re);if(!b){console.log('  no button',sel,re+'');return false}await b.click();await p.waitForTimeout(650);return true};
if(part==='menus'){
 for(const s of ['map','town','wardrobe','album']){await p.evaluate(s=>__skyv.ui[s](),s);await p.waitForTimeout(500);await B(p);const x=await ST(p);ok(s+' back -> home',x.cur==='home'||x.cur!==s,x);await p.evaluate(()=>__skyv.ui.home());await p.waitForTimeout(400)}
 await tap('button',/Journey/);console.log(await ST(p));await B(p);ok('tour back',(await ST(p)).cur==='home',await ST(p));
 await tap('.gear-btn');console.log('settings',await ST(p));let tx=await L.text(p,'.sheet.on');console.log(tx);await B(p);let s=await ST(p);ok('settings back',s.cur==='home'&&!s.sheets.length,s);
 await tap('.gear-btn');await tap('button',/reset/i);console.log('reset step',await ST(p),(await L.text(p,'.sheet.on')||'').slice(-200));await t.shot('b-reset');await B(p);s=await ST(p);ok('still home, saved',s.cur==='home'&&!!(await L.ls(p))['skyv-v2'],s);
 // town subs
 await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(2600);console.log('gazette auto',(await ST(p)).sheets);await B(p);console.log('->',await ST(p));if((await ST(p)).cur!=='town'){await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(700)}
 for(const re of [/photo/i,/Gazette/i,/Rehearsal/i,/Album/]){if(await tap('button',re)){const o=await ST(p);await t.shot('b-town-'+String(re).replace(/\W/g,''));if(/photo/i.test(re+'')){await p.waitForTimeout(1500)}await B(p);let a=await ST(p);console.log(String(re),o.cur,o.sheets,'-> back:',a.cur,a.sheets,'session',a.alive);if(a.cur==='game'){await B(p);a=await ST(p);console.log('   back2',a.cur,a.sheets)}if(a.cur!=='town'){await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(2600);if((await ST(p)).sheets.length)await B(p)}else if(a.sheets.length)await B(p)}}
 // photo zoomed + double back
 await tap('button',/photo/i);await p.waitForTimeout(1500);const z=await vis('.sheet.on button',/zoom in|\+/i);if(z){await z.click();await p.waitForTimeout(400)}await p.evaluate(()=>{history.back();setTimeout(()=>history.back(),80)});await p.waitForTimeout(900);console.log('photo double back',await ST(p));
 // album -> combobook
 await p.evaluate(()=>__skyv.ui.album());await p.waitForTimeout(600);await tap('button',/Combo Book/);console.log('combo',await ST(p));await B(p);console.log(await ST(p));
 // home double back shouldn't leave
 await p.evaluate(()=>__skyv.ui.home());await p.waitForTimeout(400);await p.evaluate(()=>__skyv.ui.town());await p.waitForTimeout(600);await p.evaluate(()=>{history.back();setTimeout(()=>history.back(),120)});await p.waitForTimeout(900);console.log('town double back',await ST(p));
}
if(part==='game'||noStore){
 await p.evaluate(async()=>{const L=await import('/js/levels.js');__skyv.ui.intro(L.LEVELS[31])});await p.waitForTimeout(600);const x0=await ST(p);await B(p);console.log('intro back',x0.cur,'->',(await ST(p)).cur);
 await L.start(p,32);await p.waitForTimeout(700);
 await B(p);let s=await ST(p);ok('game back opens menu',s.cur==='game'&&s.sheets.length===1,s);
 await tap('[data-m=rules]');s=await ST(p);console.log(s.sheets);await B(p);s=await ST(p);ok('rules back -> menu',s.sheets.length===1,s);await tap('[data-m=resume]');
 await L.fastRound(p);await L.idle(p);await p.waitForTimeout(300);const g=await L.info(p);
 await p.evaluate(()=>{history.back();setTimeout(()=>history.back(),70)});await p.waitForTimeout(900);s=await ST(p);const ask=await p.evaluate(()=>{const a=document.querySelector('.screen:not(.is-leaving) .g8-ask');return a&&!a.hidden?a.innerText:null});console.log('double back in round',g.r,':',s.cur,s.sheets,'ask',ask);await t.shot('b-dbl-'+part);
 if(noStore){ok('asks when it cannot resume',s.cur==='game'&&!!ask,s);await B(p);s=await ST(p);ok('back = keep playing/menu',s.cur==='game',s);await B(p);console.log('4th back',await ST(p),await p.evaluate(()=>!document.querySelector('.screen:not(.is-leaving) .g8-ask').hidden));
  await tap('[data-q=yes]');console.log('leave',await ST(p));}
 else{ok('left, resumable',s.cur==='map'&&!!(await L.ls(p))['skyv-v2-run'],s);await p.evaluate(()=>__skyv.ui.home());await p.waitForTimeout(500);await tap('button',/^Continue/);const h=await L.info(p);ok('resumed',h&&h.r===g.r&&h.score===g.score,[g,h]);
  // hammer cancel by back
  await tap('.booster[data-b=hammer]');await B(p);s=await ST(p);ok('back cancels hammer only',s.cur==='game'&&!s.sheets.length&&!(await p.evaluate(()=>__skyv.session.board.picking)),s);
  // quick triple back
  await p.evaluate(()=>{history.back();setTimeout(()=>history.back(),40);setTimeout(()=>history.back(),90)});await p.waitForTimeout(900);console.log('triple back',await ST(p));
  // during playback
  await p.evaluate(()=>__skyv.resumeRun());await p.waitForTimeout(600);await L.fastRound(p);await p.waitForTimeout(250);await p.evaluate(()=>{history.back();setTimeout(()=>history.back(),70)});await p.waitForTimeout(900);console.log('double back in playback',await ST(p),!!(await L.ls(p))['skyv-v2-run']);
  // inspect
  await p.evaluate(()=>__skyv.resumeRun());await p.waitForTimeout(800);const c=await p.evaluate(()=>{const r=__skyv.session.board.el.querySelector('.sb-board').getBoundingClientRect(),N=__skyv.session.state.N;return[r.left+r.width/N*1.5,r.top+r.height/N*1.5]});await p.mouse.move(...c);await p.mouse.down();await p.waitForTimeout(800);await p.mouse.up();await p.waitForTimeout(300);await t.shot('b-inspect');console.log('inspect open',await p.evaluate(()=>[...document.querySelectorAll('[class*=insp]')].map(e=>e.innerText)));await B(p);s=await ST(p);console.log('back',s,await p.evaluate(()=>document.querySelectorAll('.g8-insp:not([hidden])').length));
  // result
  await p.evaluate(()=>__skyv.ui.map());await p.waitForTimeout(400);await L.start(p,2);await p.waitForTimeout(400);await L.playOut(p);await p.waitForTimeout(500);await p.evaluate(()=>{history.back();setTimeout(()=>history.back(),70)});await p.waitForTimeout(900);console.log('result double back',await ST(p));
 }}
if(part==='offer'){
 await p.evaluate(()=>{__skyv.ui.data.boosters.round=2;__skyv.ui.persist()});
 await L.start(p,32);await p.waitForTimeout(400);
 await p.evaluate(()=>{const x=__skyv.session.state;x.round=x.rounds;x.stats.removedByColor=x.stats.removedByColor.map(()=>300);x.goals.forEach(g=>{g.n=420});for(const k in x.stats)if(typeof x.stats[k]==='number')x.stats[k]=300});
 await p.evaluate(()=>document.querySelector('[data-act=run]').click());for(let i=0;i<100&&!(await p.$('.cont-sheet.on'));i++){await L.skip(p);await p.waitForTimeout(100)}console.log(await L.text(p,'.cont-sheet'));await t.shot('b-offer');
 await p.click('[data-c=yes]');await p.waitForTimeout(600);console.log(await L.info(p),await p.evaluate(()=>__skyv.ui.data.boosters));await L.fastRound(p);for(let i=0;i<120&&await L.cur(p)!=='result';i++){await L.skip(p);await p.waitForTimeout(100)}await p.waitForTimeout(1500);console.log(await L.text(p));await t.shot('b-offer-res');
}
console.log('ERR',t.errs);await t.b.close()})().catch(e=>{console.error(e.message.slice(0,400));process.exit(1)});

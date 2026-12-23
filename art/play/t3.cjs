const L=require('./lib.cjs');const {ok}=L,fs=require('fs');
const G=p=>p.evaluate(()=>{const s=__skyv.session;if(!s)return null;const x=s.state;return{r:x.round,m:x.movesLeft,ids:x.grid.flat().map(t=>t?t.id+':'+t.color+t.kind[0]:'_').join(),rng:x.rng.s,score:x.score,enc:!!s.level.encore,tw:s.level.twist?.id,resumed:s.resumed,spent:{...s.spent},bs:{...__skyv.ui.data.boosters},R:x.rounds}});
const base=n=>({ 'skyv-v2': JSON.stringify({levels:Object.fromEntries([...Array(n)].map((_,i)=>[i+1,{stars:3,best:9000}])),chests:9,chestsOld:9,boosters:{hammer:3,plus:3,shuffle:3,round:1},totalRescued:900,people:[150,150,150,150,150,150],seenIntro:Object.fromEntries([...Array(60)].map((_,i)=>[i+1,true]))})});
const rel=async p=>{await p.reload();await p.waitForFunction(()=>window.__skyv);await p.waitForTimeout(400)};
const cont=async p=>{const b=await p.$('.screen:not(.is-leaving) [data-act=continue], .screen-home .m8-cont');const hs=await p.$$('.screen-home:not(.is-leaving) button');for(const h of hs)if(/^Continue/.test((await h.innerText()).trim())){await h.click();await p.waitForTimeout(700);return true}return false};
const part=process.argv[2];
(async()=>{const t=await L.open({ls:base(48)});const p=t.p;
if(part==='a'){ // win then leave through menu while playback runs, twice Back; and reload
 await L.start(p,2);await p.waitForTimeout(500);
 for(let i=0;i<8;i++){const w=await p.evaluate(()=>{const s=__skyv.session,E=__skyv.engine;for(let k=0;k<4&&s.state.movesLeft>0;k++){const h=E.hint(s.state);if(!h)break;E.applyShift(s.state,h.axis,h.idx,h.steps)}s.board.setState(s.state);__skyv.ui.updateHud(s.state);document.querySelector('[data-act=run]').click();return s.state.over&&s.state.won});if(w)break;await L.idle(p)}
 await p.waitForTimeout(300);const st=await L.info(p);console.log(st);
 const d0=await p.evaluate(()=>[__skyv.ui.data.totalRescued,__skyv.ui.data.winStreak]);
 await L.back(p);await p.waitForTimeout(60);await L.back(p);await p.waitForTimeout(700);
 console.log('after double back:',await L.cur(p),'ask:',await p.evaluate(()=>{const a=document.querySelector('.screen:not(.is-leaving) .g8-ask');return a&&!a.hidden?a.innerText:null}));await t.shot('t3-win-back');
 await rel(p);const d1=await p.evaluate(()=>[__skyv.ui.data.totalRescued,__skyv.ui.data.winStreak]);ok('win kept once after reload',d0+''===d1+'',[d0,d1]);ok('no saved run',!(await L.ls(p))['skyv-v2-run']);
}
if(part==='b'){ // tour with other road, encore; reload mid-level and mid-playback
 await p.evaluate(async()=>{const S=await import('/js/store.js');for(let n=1;n<=6;n++)S.recordTour(__skyv.ui.data,n,5000,2);const c=S.tourChoice(__skyv.ui.data,7);S.setTourChoice(__skyv.ui.data,7,c[1]);__skyv.ui.persist();window.__c=c});console.log('roads',await p.evaluate(()=>__c));
 await L.start(p,'t7');await p.waitForTimeout(500);await L.fastRound(p);await p.waitForTimeout(150);const g=await G(p);await rel(p);console.log('HOME',await L.text(p));await t.shot('t3-home-tour');ok('continue btn',await cont(p));const h=await G(p);ok('tour resumed same board, road',h&&h.ids===g.ids&&h.rng===g.rng&&h.tw===g.tw&&h.resumed,[g,h]);
 await p.waitForTimeout(400);ok('plays on',await L.playOut(p));await p.waitForTimeout(1200);console.log(await L.text(p));ok('run cleared',!(await L.ls(p))['skyv-v2-run']);
 // encore
 await p.evaluate(()=>__skyv.ui.map());await p.waitForTimeout(400);
 await p.evaluate(async()=>{const Lv=await import('/js/levels.js');__skyv.startLevel(__skyv.engine.encoreLevel(Lv.LEVELS[9]))});await p.waitForTimeout(500);await L.fastRound(p);await p.waitForTimeout(150);const e=await G(p);await rel(p);console.log('HOME',(await L.text(p)).slice(0,250));ok('cont',await cont(p));const f=await G(p);ok('encore resumed',f&&f.enc&&f.ids===e.ids&&f.m===e.m,[e,f]);const was=await p.evaluate(()=>JSON.stringify(__skyv.ui.data.levels[10]));await L.playOut(p);await p.waitForTimeout(1500);console.log(await L.text(p),was,await p.evaluate(()=>JSON.stringify([__skyv.ui.data.levels[10],__skyv.ui.data.winStreak])));await t.shot('t3-encore-res');
 // rehearsal
 await p.evaluate(()=>__skyv.ui.home());await p.waitForTimeout(400);const b=await p.evaluate(()=>JSON.stringify(__skyv.ui.data));await p.evaluate(()=>__skyv.startRehearsal());await p.waitForTimeout(700);await L.fastRound(p);await L.idle(p);await L.fastRound(p);await p.waitForTimeout(200);await rel(p);console.log('HOME after rehearsal',(await L.text(p)).slice(0,200));const a=await p.evaluate(()=>JSON.stringify(__skyv.ui.data));const A=JSON.parse(b),B=JSON.parse(a);console.log('rehearsal diff',Object.keys(B).filter(k=>JSON.stringify(A[k])!==JSON.stringify(B[k])));
}
if(part==='c'){ // losses: 3 in a row -> help; streak step down 9->5->3->0
 await p.evaluate(()=>{__skyv.ui.data.winStreak=9;__skyv.ui.data.boosters={hammer:0,plus:0,shuffle:0,round:0};__skyv.ui.persist()});
 const lose=async()=>{for(let i=0;i<12;i++){await p.evaluate(()=>{const s=__skyv.session;if(s&&!s.running&&!s.state.over)document.querySelector('.screen-game:not(.is-leaving) [data-act=run]').click()});await p.waitForTimeout(80);for(let k=0;k<300;k++){const c=await p.evaluate(()=>{if(__skyv.ui.current==='result')return 1;const s=__skyv.session;if(s?.running)s.board.skip();return s&&!s.running&&!s.state.over?2:0});if(c===1)return;if(c===2)break;await p.waitForTimeout(50)}}};
 await L.start(p,30);for(let n=1;n<=3;n++){await p.waitForTimeout(500);await lose();await p.waitForTimeout(1200);console.log('loss',n,'streak',await p.evaluate(()=>__skyv.ui.data.winStreak),(await L.text(p)).slice(0,330));if(n===1)await t.shot('t3-loss');const bs=await p.$$('.screen-result:not(.is-leaving) button');for(const b of bs)if(/Try again/.test(await b.innerText())){await b.click();break}await p.waitForTimeout(600);const it=await L.cur(p);if(it==='intro'){console.log('intro!');}}
 await p.waitForTimeout(900);console.log('4th start:',await p.evaluate(()=>JSON.stringify(__skyv.session.state.startSpecials)),await L.text(p,'.hint'));await t.shot('t3-help');
}
if(part==='d'){ // +1 round with offer; buddy; undo hammer/shuffle; double use
 await L.start(p,32,{buddy:{kind:'bearer',booster:'hammer'}});await p.waitForTimeout(1200);let g=await G(p);ok('buddy paid',g.bs.hammer===2,g.bs);console.log(await L.text(p,'.hint'));
 // restart unplayed keeps buddy
 await p.click('[data-act=menu]');await p.waitForTimeout(400);await p.click('[data-m=restart]');await p.waitForTimeout(900);g=await G(p);ok('restart keeps buddy free',g.bs.hammer===2&&await p.evaluate(()=>__skyv.session.state.grid.flat().some(t=>t?.kind==='bearer')),g.bs);
 await p.click('[data-act=menu]');await p.waitForTimeout(400);await p.click('[data-m=home]');await p.waitForTimeout(700);ok('unused buddy refunded',await p.evaluate(()=>__skyv.ui.data.boosters.hammer===3));
 await L.start(p,32);await p.waitForTimeout(700);const h=await L.hintShift(p);await L.drag(p,h);await p.click('.booster[data-b=shuffle]');await p.waitForTimeout(100);await L.idle(p);g=await G(p);ok('shuffle used',g.bs.shuffle===2,g.bs);await p.click('[data-act=undo]');await p.waitForTimeout(800);g=await G(p);ok('shuffle undone',g.bs.shuffle===3,g.bs);await p.click('[data-act=undo]');await p.waitForTimeout(700);g=await G(p);ok('slide undone after booster',(await L.info(p)).u===0,await L.info(p));
 await p.click('.booster[data-b=plus]');await p.waitForTimeout(200);const h2=await L.hintShift(p);await L.drag(p,h2);await p.click('[data-act=undo]');await p.waitForTimeout(700);g=await G(p);ok('+1 slide stays after undo',g.bs.plus===2&&g.m===(await p.evaluate(()=>__skyv.session.level.moves))+1,g);
}
console.log('ERR',t.errs);await t.b.close()})().catch(e=>{console.error(e);process.exit(1)});

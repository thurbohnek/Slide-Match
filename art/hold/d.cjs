const D='/tmp/claude-0/s/784372650524/scratchpad/hold/',fs=require('fs');const L=require('/home/user/skyv/art/play/lib.cjs');
const rows=['0..222','0.....','0..00.','0..00.','.....5','4444.5'];
const h=['bunny','cat','frog','dino','unicorn'];
(async()=>{
for(const [dark,name,vp,dpr] of [[1,'small',{width:360,height:640},3],[0,'large',{width:1280,height:1000},1]])
 await require('./shot.cjs')({dark,vp,dpr,sets:[{name:D+'d-'+name+'.png',rows}],after:async(p,clip)=>{
  if(name==='large')return;
  for(const x of h){await p.evaluate(async x=>{const s=await import('/js/sprites.js');await s.loadPacks(['h'+x]);const g=__skyv.session.state.grid;__skyv.session.board.setLook({hood:x})},x);await p.waitForTimeout(1200);await p.screenshot({path:D+'h-'+x+'.png',clip})}
  await p.evaluate(()=>__skyv.session.board.setLook({hood:'bear',colorblind:true}));await p.waitForTimeout(900);await p.screenshot({path:D+'h-cb.png',clip});
  await p.evaluate(()=>__skyv.session.board.setLook({hood:'bear'}));await p.waitForTimeout(600);
  // drag: column 5 so that fives come together with others, then row 2 so the red column breaks and mends
  await L.vis(p);const b=await p.evaluate(()=>{const b=__skyv.session.board.el.querySelector('.sb-board').getBoundingClientRect();return{x:b.left,y:b.top,cs:b.width/6}});
  await p.mouse.move(b.x+1.5*b.cs,b.y+1.5*b.cs);await p.mouse.down();let i=0;
  for(const q of [.15,.3,.6,.9,1,.8,.5,.2,.05,0]){await p.mouse.move(b.x+(1.5+q)*b.cs,b.y+1.5*b.cs,{steps:4});await p.waitForTimeout(260);await p.screenshot({path:D+'dr'+i+++'.png',clip})}
  await p.mouse.up();await p.waitForTimeout(500);await L.visOut(p,'drag');
 }})})();

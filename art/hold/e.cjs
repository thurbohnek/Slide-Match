const D='/tmp/claude-0/s/784372650524/scratchpad/hold/';const L=require('/home/user/skyv/art/play/lib.cjs');
const rows=['0..222','0.....','0..00.','0..00.','.....5','4444.5'];
require('./shot.cjs')({url:process.argv[2],dark:1,vp:{width:360,height:640},sets:[{name:D+'e0.png',rows}],after:async(p,clip)=>{await L.vis(p);
 const b=await p.evaluate(()=>{const b=__skyv.session.board.el.querySelector('.sb-board').getBoundingClientRect();return{x:b.left,y:b.top,cs:b.width/6}});let i=0;
 for(const [ax,c,r] of [['row',2,2],['col',0,2]]){await p.mouse.move(b.x+(c+.5)*b.cs,b.y+(r+.5)*b.cs);await p.mouse.down();
 for(const q of [.3,.6,.95,1,.6,.2,.03,0]){const Q=ax==='row'?[q,0]:[0,q];await p.mouse.move(b.x+(c+.5+Q[0])*b.cs,b.y+(r+.5+Q[1])*b.cs,{steps:5});await p.waitForTimeout(450);await p.screenshot({path:D+'er'+i+++'.png',clip})}
 await p.mouse.up();await p.waitForTimeout(400)}await L.visOut(p,'drag')}})

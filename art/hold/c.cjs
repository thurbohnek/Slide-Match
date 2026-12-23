const D='/tmp/claude-0/s/784372650524/scratchpad/hold/';
const url=process.argv[2]||undefined,tag=process.argv[3]||'c';
require('./shot.cjs')({url,dark:0,sets:[{name:D+tag+'0.png',rows:['0.111.','0.33..','0..322','5..322','5.33..','5.....'],wait:1500}],after:async(p,clip)=>{
 await p.evaluate(()=>{const N=performance.now.bind(performance),t0=N(),ST=window.setTimeout,K=14;performance.now=()=>t0+(N()-t0)/K;window.setTimeout=(f,ms,...a)=>ST(f,(ms||0)*K,...a);const RA=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>RA(()=>f(performance.now()));
  const s=__skyv.session,E=__skyv.engine;const r=E.resolveRound(s.state);window.__t0=performance.now();s.board.playEvents(r.events||r)});
 for(let i=0;i<+(process.argv[4]||16);i++){if(i==0)await p.waitForTimeout(+(process.argv[5]||0));const t=await p.evaluate(()=>performance.now()-__t0);await p.screenshot({path:D+tag+'f'+i+'.png',clip});console.log(i,Math.round(t));await p.waitForTimeout(250)}
}})

// drags a row back and forth and takes quick screenshots: node walk.cjs outprefix [hood]
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
(async()=>{const [,,out,hood='bear',lv='12',ax='row']=process.argv;const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-tour32.json'));const d=JSON.parse(ls['skyv-v2']);d.hood=hood;ls['skyv-v2']=JSON.stringify(d);
const t=await L.open({ls,dpr:2}),p=t.p;await L.start(p,+lv);await p.waitForTimeout(4000);
const g=await p.evaluate(()=>{const b=__skyv.session.board.el.querySelector('.sb-board').getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,N:__skyv.session.state.N}});const cs=g.w/g.N;
const x0=g.x+cs*.5,y=g.y+cs*3.5;const M=(v)=>ax==='row'?p.mouse.move(x0+v,y):p.mouse.move(y-g.y+g.x,g.y+cs*.5+v);await M(0);await p.mouse.down();
const cnt=()=>p.evaluate(()=>{let b=0,v=0;for(const s of document.querySelectorAll('.sb-hi')){const g=s.__on;if(g){g.__b?b++:v++}}return [b,v]});
for(let r=0;r<4;r++){for(let i=1;i<=24;i++){await M(r%2?cs*(4-i/6):cs*i/6);await p.waitForTimeout(16);if(i===12)await p.screenshot({path:out+r+'.png',clip:{x:g.x,y:g.y+(ax==='row'?cs*2:0),width:g.w,height:ax==='row'?cs*3:g.w}});}console.log('baked/vector shown',await cnt());}
await p.mouse.up();await p.waitForTimeout(1500);console.log(await cnt(),t.errs.filter(e=>!/404/.test(e)));await t.b.close()})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})

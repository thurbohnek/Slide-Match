// node shot.cjs name url dark(0/1) hood  layoutfile -> boards painted with given colours
const {chromium}=require('playwright'),fs=require('fs');
module.exports=async(o)=>{const b=await chromium.launch();try{
const save=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-mid.json'));
const c=await b.newContext({viewport:o.vp||{width:390,height:740},deviceScaleFactor:o.dpr||3,colorScheme:o.dark?'dark':'light',reducedMotion:o.rm?'reduce':'no-preference'});await c.addInitScript(s=>{for(const k in s)localStorage.setItem(k,s[k])},save);
const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(/error|warn/.test(m.type()))console.log(m.text().slice(0,200))});
await p.goto(o.url||'http://localhost:8796/');await p.waitForFunction(()=>window.__skyv?.ui);await p.evaluate(()=>window.__skyv.ready&&window.__skyv.ready.then(()=>1));await p.waitForTimeout(1500);
await p.evaluate(async id=>{const L=await import('/js/levels.js');__skyv.startLevel(L.LEVELS.find(l=>l.id===id))},o.level||5);await p.waitForTimeout(3500);
if(o.run)await o.run(p);
for(const S of o.sets){await p.evaluate(({rows,props})=>{const s=__skyv.session,g=s.state.grid,N=g.length;let id=7000;
 const proto=g.flat().find(t=>t&&(!t.kind||t.kind==='normal'))||g.flat().find(Boolean);
 for(let r=0;r<N;r++)for(let c=0;c<N;c++){const ch=(rows[r]||'')[c];const col=ch>='0'&&ch<='5'?+ch:(r%2?[3,1,4]:[1,4,3])[(c+(r>>1))%3];g[r][c]={id:id+r*N+c,color:col,kind:'normal',...((props||{})[r+','+c]||{})}}
 s.board.setState(s.state)},S);await p.waitForTimeout(S.wait||1300);
 const box=await p.evaluate(()=>{const b=__skyv.session.board.el.querySelector('.sb-board').getBoundingClientRect();return{x:b.left-6,y:b.top-14,width:b.width+12,height:b.height+22,N:__skyv.session.state.N}});if(!S.name)continue;
 const {N,...clip}=box;await p.screenshot({path:S.name,clip});console.log(S.name,N,box.width);if(o.after)await o.after(p,clip,S)}
}finally{await b.close()}};

// round durations on a virtual clock (exact, whatever the load): same boards and seeds in old and new
const L=require('./lib.cjs'),fs=require('fs'),clock=require('./clock.cjs');const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-all48.json'));
const run=async(mode,o)=>{const res={};
 for(const [v,url] of [['old',L.OLD],['new',L.NEW]]){const t=await L.open({url,ls,w:390,h:740,reduced:o.reduced,init:clock});t.p.on('console',m=>console.error(v,m.text()));res[v]=[];
  for(const lv of (process.env.LV||'9,22').split(',').map(Number)){await L.start(t.p,lv,{seed:77});await t.p.waitForTimeout(700);
   const d=await t.p.evaluate(async fast=>{document.body.style.visibility='hidden';const s=__skyv.session,E=__skyv.engine,out=[];__clk.freeze();const mc=new MessageChannel();let R;mc.port1.onmessage=()=>R();const tick=()=>new Promise(r=>{R=r;mc.port2.postMessage(0)});
    s.board.setState(E.newGame(s.level,{seed:4242}));const st=E.newGame(s.level,{seed:4242});
    for(let i=0;i<2;i++){for(let k=0;k<3&&st.movesLeft>0;k++){let b=null,bs=0;for(const axis of ['row','col'])for(let idx=0;idx<st.N;idx++)for(let n=1;n<st.N;n++){const c=E.cloneState(st);let ok=false;try{ok=E.applyShift(c,axis,idx,n)}catch(e){}if(!ok)continue;const m=E.analyze(c.grid).matched.size;if(m>bs){bs=m;b=[axis,idx,n]}}if(!b)break;E.applyShift(st,...b);}
     s.board.setState(st);for(let q=0;q<60;q++){__clk.step(16.67);await tick()}s.board.setFast(!!fast);const ev=E.resolveRound(st).events;const t0=performance.now();let done=0,n=0;s.board.playEvents(ev,{fx:s.fx,audio:__skyv.audio,quips:false}).then(()=>done=1);while(!done&&n<3000){__clk.step(16.67);await tick();n++}
     console.log('round',i,n,performance.now()-t0|0);out.push([Math.round(performance.now()-t0),ev.map(e=>e.type+(e.kind||e.key||e.level||'')).join()])}
    return out},o.fast);res[v].push(...d);await t.p.reload();await t.p.waitForFunction(()=>window.__skyv);}
  if(t.errs.length)console.log(v,t.errs.slice(0,3));await t.b.close()}
 const a=res.old,b=res.new;let so=0,sn=0,n=0;a.forEach((x,i)=>{const same=x[1]===b[i][1];if(same){so+=x[0];sn+=b[i][0];n++}console.log(mode,i,x[0],b[i][0],same?'':'(different rounds)')});console.log(mode,'same rounds',n,'old',so,'new',sn,(sn/so).toFixed(3));};
(async()=>{await run('normal',{});await run('fast',{fast:true});await run('reduced',{reduced:true})})()

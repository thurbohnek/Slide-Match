// play a prepared grid: L.lab(p, spec) puts a board state together and runs a round; returns events and times
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs');module.exports=L;
// kinds: list of [r,c,color,kind]; fill: function-free pseudo random colours without matches
L.setup=(p,o)=>p.evaluate(async o=>{const E=__skyv.engine,s=__skyv.session,st=s.state,N=st.N;let rng=o.seed||7;const R=()=>{rng=Math.imul(rng^rng>>>15,2246822519)+0x9e3779b9|0;return((rng^rng>>>13)>>>0)/4294967296};
 let g=st.grid;for(let r=0;r<N;r++)for(let c=0;c<N;c++){const t=g[r][c];if(!t)continue;for(const k of ['sleep','crate','stubborn','guard','snowman','home','umbrella','pip','rare'])delete t[k];t.kind='normal';}
 for(let tr=0;tr<200;tr++){for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(g[r][c])g[r][c].color=(r+2*c+(R()<.3?1:0)+(tr>50?0:0))%5;for(const [r,c,col,kind] of o.tiles||[]){g[r][c].color=col;g[r][c].kind=kind||'normal';}if(tr>150)break;if(E.analyze(g).matched.size===new Set((o.match||[]).map(String)).size)break;}
 try{st.rng&&E.createRng&&0}catch(e){}
 s.board.setState(st,{force:true});return {N,m:E.analyze(g).matched.size}},o);
L.round=(p,o={})=>p.evaluate(async o=>{const E=__skyv.engine,s=__skyv.session,st=s.state;if(o.fast!=null)s.board.setFast(o.fast);const res=E.resolveRound(st);const ev=res.events;const t0=performance.now();window.__t0=t0;window.__done=0;window.__ev=[];
 s.board.el.addEventListener('board:event',e=>__ev.push([Math.round(performance.now()-t0),e.detail.type,e.detail.kind||e.detail.key||e.detail.level||'']),{});
 window.__pr=s.board.playEvents(ev,{fx:s.fx,audio:__skyv.audio,quips:false}).then(()=>{window.__done=performance.now()-t0});return ev.map(e=>e.type+(e.kind||e.key||'')).join(' ')},o);
L.fin=p=>p.waitForFunction(()=>window.__done,null,{timeout:40000}).then(h=>h.jsonValue());

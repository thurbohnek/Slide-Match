// specials and all combos on a prepared board: strips by virtual clock + vis + sounds; node p4.cjs a,b,c [new|old]
const L=require('../fx/lib.cjs');L.dir=__dirname+'/s/';const cp=require('child_process');
const [,,names,ver='new',ms0]=process.argv;const K=['bearer','acrobat','conductor','circus','postman'];
(async()=>{const t=await L.open({url:ver==='old'?L.OLD:L.NEW,dpr:1,ls:JSON.parse(require('fs').readFileSync(__dirname+'/save-all48.json')),init:require('../fx/clock.cjs')}),p=t.p;
for(const n of names.split(',')){const [a,b]=n.split('+');await L.start(p,9);await p.waitForTimeout(2300);
 console.log(n,JSON.stringify(await L.setup(p,{tiles:[[3,1,2],[3,2,2,b?a:null],[3,3,2,b||a],[3,4,2]]})));await p.waitForTimeout(400);await p.evaluate(()=>__clk.freeze());
 await p.evaluate(()=>{window.__v0=__clk.v;window.__snd=[];const A=__skyv.audio;if(!A.__w){A.__w=1;for(const k of Object.keys(A))if(typeof A[k]==='function'){const f=A[k];try{A[k]=(...x)=>{__snd.push([Math.round(__clk.v-__v0),k]);return f.apply(A,x)}}catch(e){}}}});
 const ev=await L.round(p);const ms=(ms0?ms0.split('-').map(Number):[500,900,1200,1500,1800,2100,2400,2700,3000,3400,3800,4300]);let at=0;const f=[];const box=await p.evaluate(()=>{const b=__skyv.session.board.el.getBoundingClientRect();return{x:Math.max(0,b.left-8),y:b.top-30,width:Math.min(390,b.width+16),height:b.height+46}});
 for(const m of ms){for(;at<m;at+=16.67)await p.evaluate(()=>{__clk.step(16.67)});const o=`${L.dir}t-${m}.png`;await p.screenshot({path:o,clip:box});f.push(o)}
 let end=at;while(!await p.evaluate(()=>window.__done)&&end<20000){await p.evaluate(()=>{__clk.step(16.67)});end+=16.67}
 console.log(' events',ev.slice(0,160),'| end',await p.evaluate(()=>Math.round(__done)),'| snd',(await p.evaluate(()=>__snd.filter(x=>!/^(hum|babble|yawn)$/.test(x[1])).map(x=>x[0]+x[1]).join(' '))).slice(0,700));
 cp.execFileSync('../venv/bin/python',['sheet.py',`s/c-${n}-${ver}.png`,'6','300',...f]);await p.evaluate(()=>{__skyv.ui.home()}).catch(()=>{});await p.reload();await p.waitForFunction(()=>window.__skyv);await p.waitForTimeout(500)}
console.log('ERR',t.errs.slice(0,5));await t.b.close()})().catch(e=>{console.error(e);process.exit(1)})

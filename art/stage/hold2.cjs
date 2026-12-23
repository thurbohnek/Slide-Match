// node hold.cjs <out> <w> <h> <light|dark> <level> [refuse row idx] : hold a hinted slide and take a picture mid-drag and at the target
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');const [,,out,w,h,th,lv,mode]=process.argv;
(async()=>{const t=await L.open({url:process.env.OLD?L.OLD:L.NEW,w:+w,h:+h,dark:th==='dark',ls:JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-tour32.json')),dpr:2}),p=t.p;t.p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
const S=n=>p.screenshot({path:`/home/user/skyv/art/stage/shots/${out}-${n}.png`});
await L.start(p,/^t/.test(lv)?lv:+lv);await p.waitForTimeout(2600);await S(0);
const g=await p.evaluate(()=>{const b=document.querySelector('.sb-board').getBoundingClientRect();return{x:b.left,y:b.top,w:b.width,N:__skyv.session.state.N}}),cs=g.w/g.N;
let sh=await L.hintShift(p);if(mode){const [a,i]=mode.split(':');sh={axis:a,idx:+i,steps:1}}console.log(JSON.stringify(sh));
const row=sh.axis==='row',q=sh.steps>0?.5:g.N-.5;let x=g.x+cs*(row?q:sh.idx+.5),y=g.y+cs*(row?sh.idx+.5:q);
await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=6;i++)await p.mouse.move(x+(row?cs*sh.steps*i/6*1.4:0),y+(row?0:cs*sh.steps*i/6*1.4));await p.waitForTimeout(250);await S(1);
for(let i=1;i<=6;i++)await p.mouse.move(x+(row?cs*sh.steps*(.55+.47*i/6):0),y+(row?0:cs*sh.steps*(.55+.47*i/6)));await p.waitForTimeout(120);await S(2);await p.mouse.up();await p.waitForTimeout(500);
if(process.env.RUN){await p.click('.screen-game:not(.is-leaving) [data-act=run]');for(let k=3;k<8;k++){await p.waitForTimeout(600);await S(k)}}
console.log(t.errs.slice(0,4));await t.b.close()})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})

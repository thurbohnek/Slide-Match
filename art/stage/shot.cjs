// node shot.cjs <out> <old|new> <w> <h> <light|dark> <levels comma> : screenshots of levels, tiled
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
const [,,out,ver,w,h,th,lv,save]=process.argv;
(async()=>{const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-'+(save||'tour32')+'.json'));
const t=await L.open({url:ver==='old'?L.OLD:L.NEW,w:+w,h:+h,dark:th==='dark',ls,dpr:2,reduced:true,...(process.env.FAKE?{init:()=>{}}:{})});
if(process.env.FAKE){await t.c.route('**/js/stage.js',async r=>{const b=await r.fetch();r.fulfill({response:b,body:(await b.text()).replace(/export const objOn.*/,'export const objOn=()=>true;')})});await t.p.reload();await t.p.waitForTimeout(1500);}
for(const id of lv.split(',')){await L.start(t.p,/^t/.test(id)?id:+id);await t.p.waitForTimeout(1300);
await t.p.evaluate(()=>{document.querySelectorAll('.intro-card,.modal,.sheet.on').forEach(()=>{});});
await t.p.screenshot({path:`/home/user/skyv/art/stage/shots/${out}-${id}.png`});}
console.log(out,t.errs,t.ext);await t.b.close()})().catch(e=>{console.error(e.message.slice(0,400));process.exit(1)});

// node game.cjs out level w h scheme [port] [save] [wait]
const HO=s=>{if(process.env.HOOD){const d=JSON.parse(s['skyv-v2']);d.hood=process.env.HOOD;if(process.env.CB)(d.settings=d.settings||{}).colorblind=true;if(process.env.NOFIT)d.outfit={};s['skyv-v2']=JSON.stringify(d)}return s};
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
(async()=>{const [,,out,lv,w,h,cs,port='8796',save='tour32',wait='3500',dpr='2']=process.argv;const t=await L.open({ls:HO(JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-'+save+'.json'))),url:'http://localhost:'+port+'/',w:+w,h:+h,dark:cs==='dark',dpr:+dpr});
if(lv==='home'){await t.p.waitForTimeout(+wait)}else{await L.start(t.p,/^\d+$/.test(lv)?+lv:lv);await t.p.waitForTimeout(+wait)}
if(process.env.CSS){await t.p.addStyleTag({content:process.env.CSS});await t.p.waitForTimeout(700)}await t.p.screenshot({path:out});console.log(t.errs.slice(0,6),t.ext);await t.b.close()})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})

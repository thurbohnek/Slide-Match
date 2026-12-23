// node shot.cjs tag [filter]
const L=require('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/lib.cjs'),fs=require('fs');
const tag=process.argv[2]||'x',flt=process.argv[3]||'',url=process.argv[4];
const sv=n=>JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-'+n+'.json','utf8'));
const V=[['m',390,740,0],['d',360,640,1],['l',740,390,0],['k',1280,900,0],['kd',1280,900,1]];
const S={home:[null],homemid:['mid'],map:['mid',p=>p.evaluate(()=>__skyv.ui.map())],mapall:['all48',p=>p.evaluate(()=>__skyv.ui.map())],
 tour:['tour32',p=>p.evaluate(()=>{document.querySelector('[data-act=journey]').click()})],
 intro:['mid',p=>p.evaluate(async()=>{const l=await import('/js/levels.js');__skyv.ui.intro(l.LEVELS[8])})],
 game:['mid',p=>L.start(p,9)],game2:['all48',p=>L.start(p,44)],game3:['all48',p=>L.start(p,34)],gamet:['tour32',p=>L.start(p,'t32')],
 win:['mid',p=>p.evaluate(async()=>{const l=await import('/js/levels.js');const lv=l.LEVELS[8];__skyv.ui.result({level:lv,won:true,score:4200,stars:3,round:2,byColor:[3,4,2,5,1,0],rescued:15})}),3500],
 lose:['mid',p=>p.evaluate(async()=>{const l=await import('/js/levels.js');const lv=l.LEVELS[8];__skyv.ui.result({level:lv,won:false,score:420,stars:0,round:6,byColor:[3,4,2,5,1,0],rescued:15})}),3500]};
(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();
for(const n in S)for(const v of V){const id=n+'-'+v[0];if(flt&&!new RegExp(flt).test(id))continue;
 const o=await L.open({b,w:v[1],h:v[2],dark:v[3],ls:S[n][0]?sv(S[n][0]):undefined,url,dpr:v[1]<700?2:1,settle:2600});
 try{if(S[n][1])await S[n][1](o.p);await o.p.waitForTimeout(S[n][2]||1500);await o.p.screenshot({path:__dirname+'/s/'+tag+'-'+id+'.png'});}catch(e){console.log(id,e.message.slice(0,200))}
 if(o.errs.length)console.log(id,o.errs.slice(0,4));if(o.ext.length)console.log('EXT',o.ext);await o.c.close();}
await b.close();})();

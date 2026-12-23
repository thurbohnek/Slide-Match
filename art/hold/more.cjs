const shot=require('./shot.cjs'),O='/tmp/claude-0/s/784372650524/scratchpad/fin/';
const rows=['101411','104141','104333','101114','222241','242241'];
const props={'1,0':{kind:'bearer'},'2,0':{umbrella:true},'3,2':{kind:'conductor'},'1,2':{kind:'postman'},'2,2':{kind:'acrobat'},'3,0':{kind:'postman'},'5,2':{kind:'conductor'}};
const part=process.argv[2];const H=part==='a'?['bunny','cat','frog']:['dino','unicorn'];
(async()=>{
 await shot({dark:part==='a',dpr:2,level:5,sets:[{rows}],run:async p=>{for(const h of H){await p.evaluate(h=>__skyv.session.board.setLook({hood:h}),h);await p.waitForTimeout(1500);}},after:null,sets:[]}).catch(()=>{});
 for(const h of H)await shot({dark:part==='a',dpr:2,level:5,run:p=>p.evaluate(h=>__skyv.session.board.setLook({hood:h}),h),sets:[{rows,props:h===H[0]?props:{},name:O+'h-'+h+'.png',wait:2500}]});
 if(part==='b')await shot({dark:1,dpr:2,level:5,sets:[{rows,name:O+'c-0.png'}],after:async(p,clip)=>{await p.evaluate(()=>document.querySelector('.screen-game:not(.is-leaving) [data-act=run]').click());for(let i=1;i<8;i++){await p.screenshot({path:O+'c-'+i+'.png',clip})}}});
})()

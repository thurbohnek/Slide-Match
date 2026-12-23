const shot=require('./shot.cjs'),O='/tmp/claude-0/s/784372650524/scratchpad/fin/';
const X=['420424','420242','000001','420111','420421','242424'],B=['111424','111242','111403','242030','424003','240404'];
(async()=>{await Promise.all([shot({dark:1,dpr:2,level:5,sets:[{rows:X,name:O+'y-0.png'}],after:async(p,clip)=>{await p.evaluate(()=>document.querySelector('.screen-game:not(.is-leaving) [data-act=run]').click());for(let i=1;i<7;i++)await p.screenshot({path:O+'y-'+i+'.png',clip})}}),
shot({dark:0,dpr:2,level:5,sets:[{rows:B,name:O+'y-b.png',props:{'1,1':{umbrella:true}}}]}),shot({dark:0,dpr:2,level:5,sets:[{rows:X,name:O+'y-u.png',props:{'2,2':{umbrella:true}}}]})])})()

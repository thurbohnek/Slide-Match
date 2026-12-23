const shot=require('./shot.cjs'),O=process.env.OUT||'/tmp/claude-0/s/784372650524/scratchpad/fin/';
const rows=['101411','104141','104333','101114','222241','242241'];
(async()=>{for(const [n,url,dark] of [['v11','http://localhost:8798/',1],['now','http://localhost:8796/',1],['nowl','http://localhost:8796/',0]])await shot({url,dark,dpr:3,level:+process.env.LV||5,sets:[{rows,name:O+'k-'+n+'.png'}]}).catch(e=>console.log(n,e.message))})()

// cross (+), big plus, T up/down, T sideways. rows: digits = colours
const shot=require('./shot.cjs'),O=process.env.OUT||'/tmp/claude-0/s/784372650524/scratchpad/fin/';
const A=['410143','000341','404143','133313','413414','143341'],B=['420424','420242','000001','420111','420421','242424'];
(async()=>{await Promise.all((process.argv[2]||'v11,now').split(',').map(n=>shot({url:n==='v11'?'http://localhost:8798/':'http://localhost:8796/',dark:1,dpr:3,level:5,sets:[{rows:A,name:O+'x-'+n+'-a.png'},{rows:B,name:O+'x-'+n+'-b.png',wait:4000}]}).catch(e=>console.log(n,e.message))))})()

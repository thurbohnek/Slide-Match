// all hoods, light+dark, umbrella/specials, 3x and 1x
const D='/tmp/claude-0/s/784372650524/scratchpad/hold/',url=process.argv[2]||'http://localhost:8820/';const S=require('./shot.cjs');
const rows=['012345','012345','0123.5','.12244','333244','000244'],k=kind=>({kind});
const props={'0,1':k('bearer'),'1,1':k('postman'),'2,1':k('conductor'),'3,1':k('acrobat'),'0,3':{umbrella:true},'1,3':{umbrella:true},'0,5':{rare:'chef'},'1,5':{rare:'grandpa'},'2,5':{rare:'skates'},'4,3':{umbrella:true},'5,1':{umbrella:true}};
(async()=>{for(const dpr of [3,1])await S({url,dark:0,dpr,sets:[{name:D+'i-bear'+dpr+'.png',rows,props}],after:async(p,clip)=>{for(const x of ['bunny','cat','frog','dino','unicorn']){await p.evaluate(async x=>{const s=await import('/js/sprites.js');await s.loadPacks(['h'+x]);__skyv.session.board.setLook({hood:x})},x);await p.waitForTimeout(1000);await p.screenshot({path:D+'i-'+x+dpr+'.png',clip})}}})})()

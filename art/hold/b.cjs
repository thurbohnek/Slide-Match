const D='/tmp/claude-0/s/784372650524/scratchpad/hold/';const k=(kind)=>({kind});
const big={name:D+'b1.png',rows:['444...','.444.0','4444.0','.4...0','.4.555','222555']};
const sp={name:D+'b2.png',rows:['012345'].concat(Array(5).fill('012345')),props:{'0,0':k('bearer'),'1,0':k('postman'),'2,0':k('conductor'),'3,0':k('acrobat'),'4,0':k('circus'),'5,0':k('bearer'),
 '1,1':{umbrella:true},'2,1':{umbrella:true},'3,1':{home:true},'4,1':{guard:true},'1,2':{sleep:true},'3,2':{crate:true},'5,2':{stubborn:true}, '0,3':{rare:'chef'},'1,3':{rare:'monocle'},'2,3':{rare:'skates'},'3,3':{rare:'twins'},'4,3':{rare:'crown'},'5,3':{rare:'baby'}}};
const ch={name:D+'b3.png',rows:['0.111.','0.....','0..22.','3..222','3..22.','3.....']};
const un={name:D+'b4.png',rows:['111...','1.1.00','1.1.00','......','.555..','.555..'],props:{'0,0':{umbrella:true},'2,2':{umbrella:true},'1,4':{umbrella:true},'2,5':{umbrella:true},'4,2':{umbrella:true},'5,2':{umbrella:true}}};
require('./shot.cjs')({dark:0,sets:[big,sp,ch,un]})

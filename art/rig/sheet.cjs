// node sheet.cjs out.png [hood] [scale] : front/turn/side poses in 3D, straight from figures.js
const { chromium } = require('playwright');
(async()=>{const [,,out,hood='bear',sc='170',port='8796']=process.argv;const b=await chromium.launch();const p=await b.newPage({viewport:{width:1240,height:900},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('http://localhost:'+port+'/css/font.css');
await p.setContent('<base href="http://localhost:'+port+'/"><body style="margin:0;background:#3a2f4c"></body>');
await p.evaluate(async([hood,sc,port])=>{const F=await import('http://localhost:'+port+'/js/figures.js');if(F.loadFig){await F.loadFig(hood);const S=await import('http://localhost:'+port+'/js/sprites.js');await S.loadPacks(['wear','wearx','rare','outfit'])}
const lk={hood};let h='';const add=(s)=>{h+=`<svg width="${sc}" height="${sc*1.14}" viewBox="0 -14 100 114" style="overflow:visible">${s}</svg>`};
const by=0;
for(let c=0;c<6;c++)add(F.fig(c,{face:['smile','happy','oh','laugh','grumpy','sleep'][c]},c,lk));
add(F.fig(-1,{},2,lk));
add(F.fig(0,{LH:[3,52],RH:[97,52],face:'happy'},3,lk));add(F.fig(1,{RH:[50,4],hx:43,LH:[36,66]},4,lk));add(F.fig(2,{LH:[61,57],RH:[39,59],face:'grumpy'},1,lk));add(F.fig(3,{LH:[4,14],RH:[96,14],face:'happy'},2,lk));add(F.fig(4,{RH:[71,49],thumb:'R',wink:1},0,lk));add(F.fig(5,{LH:[38,20],vsign:'L',LF:[40,90]},3,lk));add(F.fig(0,{LH:[45,34],RH:[55,34],fr:'B'},4,{...lk,small:true}));
for(let a=0;a<360;a+=22.5)add(F.figTurn((a/22.5)%6,{face:'happy'},a/22.5,lk,a));
for(let c=0;c<4;c++)add(F.figSide(c,{sw:[-1,-.4,.4,1][c],face:'smile'},c,lk));
for(let c=0;c<3;c++)add(F.mirror(F.figSide(c+3,{sw:[-1,.3,1][c],face:'happy',__flip:true},c,lk)));
document.body.innerHTML=h},[hood,+sc,port]);await p.waitForTimeout(400);await p.screenshot({path:out,fullPage:true});await b.close()})()

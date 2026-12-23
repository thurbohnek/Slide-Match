// node board.cjs out.png w h light|dark set [level] [outfit] : real board with accessories put on the tiles
const { chromium } = require('playwright');const fs=require('fs');
const [,,out,w=390,h=740,cs='light',set='mix',lv=12,outfit='']=process.argv;
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:+(process.env.DPR||1),colorScheme:cs});const p=await c.newPage();
let s=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-all48.json'));if(s.localStorage)s=s.localStorage;if(s['skyv-v2']===undefined)s={'skyv-v2':s};
await c.addInitScript(s=>{for(const k in s)localStorage.setItem(k,typeof s[k]==='string'?s[k]:JSON.stringify(s[k]))},s);
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('http://localhost:'+(process.env.PORT||8796)+'/');await p.waitForFunction(()=>window.__skyv?.ui);
await p.evaluate(async lv=>{const L=await import('./js/levels.js');window.__skyv.startLevel(L.LEVELS.find(l=>l.id===+lv))},lv);
await p.waitForTimeout(3500);
console.log(await p.evaluate(async({set,outfit})=>{const S=window.__skyv.session,g=S.state.grid||S.state.board;let i=0;
 const T={mix:[{kind:'bearer'},{kind:'acrobat'},{kind:'conductor'},{kind:'circus'},{kind:'postman'},{guard:1},{umbrella:1},{home:1},{crate:1},{stubborn:1},{pip:1,pipHits:1},{snowman:2},{snowman:1},{},{},{sleep:1}],
  rare:['grandpa','baby','twins','chef','monocle','skates','doctor','dj','captain','flowerhat','professor','helmet'].flatMap(r=>[{rare:r},{}]),none:[{}]}[set];
 for(const row of g)for(const t of row){if(!t)continue;for(const k of ['kind','guard','umbrella','home','crate','stubborn','pip','sleep','snowman','rare'])delete t[k];t.kind='normal';t.id=(t.id||0)+5000;Object.assign(t,T[i++%T.length])}
 S.board.setState(S.state);if(outfit)S.board.setLook({hood:'bear',outfit:Object.fromEntries(outfit.split(',').map((x,i)=>['s'+i,x]))});else S.board.setLook({hood:'bear'});return Object.keys(S.board).slice(0,60).join()},{set,outfit}));
await p.waitForTimeout(+(process.env.WAIT||4000));console.log(await p.evaluate(async()=>{const S=await import('/js/sprites.js');return ['wear.lift.0','wearx.shaft','rare.cane','outfit.apples'].map(S.hasSpr).join()+' '+document.querySelectorAll('image').length}));await p.evaluate(()=>window.__skyv.session.board.setWinter(true));await p.waitForTimeout(3500);await p.screenshot({path:out.replace('.png','w.png')});await p.evaluate(()=>{const b=document.querySelector('.screen-game .btn.go,.btn.go');b&&b.click()});for(let i=0;i<6;i++){await p.waitForTimeout(700);await p.screenshot({path:out.replace('.png','_'+i+'.png')})};await b.close()})();

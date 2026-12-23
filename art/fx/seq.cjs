// node seq.cjs <name> <new|old> [dark] : frame strips of a case via a virtual clock
const L=require('./lib.cjs'),fs=require('fs');const [,,name,ver,dark]=process.argv;
const C={match:{tiles:[[3,1,0],[3,2,0],[3,3,0],[3,4,0]],ms:[60,150,230,270,330,420,560,640,720,800,900,1000]}};
const line=(k)=>[[3,1,2],[3,2,2],[3,3,2,k],[3,4,2]];
for(const k of ['bearer','acrobat','conductor','circus','postman'])C[k]={tiles:line(k),ms:[600,800,950,1100,1250,1400,1550,1700,1900,2100,2300,2600]};
for(const a of ['bearer','acrobat','conductor','circus','postman'])for(const b of ['bearer','acrobat','conductor','circus','postman'])C[a+'+'+b]={tiles:[[3,1,2],[3,2,2,a],[3,3,2,b],[3,4,2]],ms:[900,1300,1600,1850,2000,2150,2300,2450,2600,2800,3100,3500]};
Object.assign(C,{win:{run:"__skyv.session.board.winMoment()",ms:[60,140,240,340,440,560,680,800,920,1040,1140,1240]},drop:{run:"__skyv.session.board.dropIn()",ms:[120,220,300,380,440,500,560,620,680,740,800,900]},
slide:{run:"__skyv.session.board.keyShift('row',3,1)",ms:[30,60,90,120,150,180,220,260,300,360,420,500]},col:{run:"__skyv.session.board.keyShift('col',3,1)",ms:[30,60,90,120,150,180,220,260,300,360,420,500]},
hammer:{run:"__skyv.session.board.playEvents([{type:'hammer',r:3,c:3}],{fx:__skyv.session.fx,audio:__skyv.audio})",ms:[60,160,260,340,380,420,460,520,600,700,800,900]},
casc:{run:"(()=>{const s=__skyv.session;const b=s.board;return b})()",tiles:[[3,1,2],[3,2,2],[3,3,2]],ms:[1]}});
(async()=>{const o=C[name],t=await L.open({url:ver==='old'?L.OLD:L.NEW,dark:!!dark,w:390,h:740,dpr:1,ls:JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-all48.json')),init:require('./clock.cjs')});
 await L.start(t.p,9);await t.p.waitForTimeout(2200);console.log(await L.setup(t.p,o));await t.p.waitForTimeout(500);
 await t.p.evaluate(()=>__clk.freeze());const evs=o.run?(await t.p.evaluate(r=>{void eval(r)},o.run),''):await L.round(t.p);console.log(evs.slice(0,300));let at=0;const box=await t.p.evaluate(()=>{const b=__skyv.session.board.el.getBoundingClientRect();return{x:b.left-8,y:b.top-8,width:b.width+16,height:b.height+16}});
 const step=async ms=>{for(let i=0;i<ms;i+=16.67){await t.p.evaluate(()=>{__clk.step(16.67)});await t.p.evaluate(()=>0);}};
 const f=[];for(const m of o.ms){await step(m-at);at=m;await t.p.evaluate(()=>{for(const a of document.getAnimations())try{}catch(e){}});const n=`${__dirname}/s/q-${m}.png`;await t.p.screenshot({path:n,clip:box});f.push(n);}
 require('child_process').execFileSync('/home/user/skyv/art/venv/bin/python',['-c',`
import sys
from PIL import Image,ImageDraw
I=[Image.open(f).convert('RGB') for f in sys.argv[2:]];w,h=I[0].size;S=Image.new('RGB',(w*4,(h)*3));d=ImageDraw.Draw(S)
for k,i in enumerate(I):S.paste(i,(k%4*w,k//4*h));d.text((k%4*w+6,k//4*h+2),sys.argv[2+k].split('q-')[-1],fill='red')
S.save(sys.argv[1])`,`${__dirname}/s/seq-${name}-${ver}.png`,...f]);
 console.log(t.errs.slice(0,5));await t.b.close()})().catch(e=>{console.error(e);process.exit(1)});

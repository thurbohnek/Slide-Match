// GL path: cost of one full repaint of the board, in the real page. GPU-process ms per frame at a forced repaint in every frame
const L=require('/home/user/skyv/art/play/lib.cjs'),fs=require('fs'),cp=require('child_process'),{chromium}=require('playwright');const ls=JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-all48.json'));
const cpu=()=>{let r=0;const kids=new Map();for(const l of cp.execSync('ps -eo pid,ppid,args').toString().split('\n').slice(1)){const [a,b,...c]=l.trim().split(/\s+/);if(!kids.has(b))kids.set(b,[]);kids.get(b).push([a,c.join(' ')])}const go=id=>{for(const [k,a] of kids.get(id)||[]){try{const s=fs.readFileSync('/proc/'+k+'/stat','utf8').split(') ')[1].split(' ');if(/type=gpu/.test(a))r+=(+s[11]+ +s[12])*10}catch(e){}go(k)}};go(String(process.pid));return r};
(async()=>{const b=await chromium.launch({channel:'chromium',args:['--use-gl=angle','--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist','--enable-gpu-rasterization']});
const t=await L.open({b,url:`http://localhost:8814/`,ls,w:390,h:740,dpr:3,settle:4000}),p=t.p;await p.evaluate(()=>__skyv.ready?.then(()=>1));await L.start(p,+process.argv[2]||9);await p.waitForTimeout(6000);
await p.evaluate(()=>{const s=__skyv.session,I=s.board.debugFigs().ink;s.board.pause(true);window.I=I;window.D=I.draw});
const m=async(n,fn)=>{await p.evaluate(fn);await p.waitForTimeout(300);const a=cpu(),w=Date.now();const f=await p.evaluate(()=>new Promise(r=>{let n=0;const t=performance.now();const f=now=>{n++;window.step&&step(now);performance.now()-t<2500?requestAnimationFrame(f):r(n)};f()}));const d=cpu()-a;console.log(n.padEnd(34),'fps',(f/(Date.now()-w)*1e3).toFixed(1),'gpu/s',(d/(Date.now()-w)*1e3).toFixed(0),'gpu/frame',(d/f).toFixed(1))};
await m('still',()=>{window.step=null});
await m('repaint all',()=>{window.step=n=>{I.all();I.draw(n,false)}});
await m('tiny dom change only',()=>{const e=document.createElement('div');e.style.cssText='position:fixed;left:0;top:0;width:3px;height:3px;will-change:transform;background:red;z-index:9999';document.body.append(e);let k=0;window.step=()=>{e.style.transform=`translateX(${k++%9}px)`}});
await m('repaint, no breath/dust',()=>{I.ambient(false);window.step=n=>{I.all();I.draw(n,false)};for(const f of I.figs)f.br=''});
await m('repaint, no figures',()=>{window.F=I.figs.splice(0);});
await m('clear only small canvas',()=>{window.step=n=>{}});
await b.close()})()

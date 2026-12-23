// lab: each effect at 6 moments on a dark and a light board. node play.html.cjs
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1500,height:1750},deviceScaleFactor:1});p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text()));
await p.goto('http://localhost:8796/css/font.css');await p.setContent('<base href="http://localhost:8796/"><body style="margin:0;display:grid;grid-template-columns:repeat(5,300px);background:#222"></body>');
const T=[60,140,240,380,560];
const list=await p.evaluate(async T=>{const {createFx}=await import('/js/fx.js'),S=await import('/js/sprites.js');await S.loadPack('fx');
const E={burst:f=>f.burst(150,120,'#48b7f8',{n:12,radius:42}),stars:f=>f.stars(150,130,['#ef476f','#ffc43d','#1fc98e'],14),circus:f=>{f.flash(150,120,'#ffd36e',90);f.ring(150,120,'#fff6c2',{radius:110});f.ring(150,120,'#3fc4e8',{radius:80,delay:.07});f.stars(150,120,['#ffd36e','#3fc4e8','#ff6fae'],12,{power:1.3});f.puff(150,120,'#ffffff',{n:7,power:1.8,size:34})},
beam:f=>{f.beam(150,220,50,220,'#ffd36e');f.pebbles(150,215,5);f.puff(150,215,'#e9dcc6',{n:6,power:1.2})},chips:f=>{f.burst(80,120,'#fff',{shape:'chip'});f.burst(220,120,'#fff',{shape:'ice'})},snow:f=>f.snow(150,150,20),notes:f=>{f.rise('note',90,170,4);f.rise('heart',210,170,4)},gather:f=>f.gather(150,120,['#ffd36e','#a77bff'],16,{ms:500,radius:110}),rays:f=>{f.rays(150,120);f.motes(20,280,230,['#ef476f','#ffc43d'],24)},fly:f=>f.fly('parcel',40,180,250,150,600,{size:46,arc:70})};
let i=0;const L=[];for(const n in E){for(const t of T){const d=document.createElement('div');d.style.cssText='position:relative;width:300px;height:170px;overflow:hidden;background:'+(i++%2?'#efe3f2':'#3a2542');document.body.append(d);L.push([d,E[n],t])}}
// drive with fake clock: one frame at a time
const raf=[];window.requestAnimationFrame=f=>raf.push(f);let now=1000;performance.now=()=>now;const fx=L.map(([d])=>createFx(d));await new Promise(r=>setTimeout(r,200));
L.forEach(([d,e],k)=>{e(fx[k])});for(let t=16;t<=560;t+=16){now=1000+t;const q=raf.splice(0);q.forEach((f,k)=>f(now));L.forEach(([d,,tt],k)=>{if(t+16>tt&&!d.dataset.x){d.dataset.x=1;fx[k].pause(true)}})}
return Object.keys(E)},T);
await p.screenshot({path:__dirname+'/s/lab.png'});await b.close()})()

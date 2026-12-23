// drags with wrap-around: node p2.cjs ids [dark]
const L=require('./lib.cjs');(async()=>{const ids=process.argv[2].split(',').map(x=>+x||x),m=process.argv[3]||'';const t=await L.open({touch:true,dpr:2,dark:/dark/.test(m),reduced:/rm/.test(m),ls:L.save('tour32')}),p=t.p;
for(const id of ids){await L.start(p,id);await p.waitForTimeout(3000);await L.vis(p);await L.visOut(p,'load').catch(()=>0);const I=await p.evaluate(()=>{const s=__skyv.session.state;return{N:s.N,max:s.maxLen,dr:[...s.doors.rows],dc:[...s.doors.cols],m:s.movesLeft,ok:['row','col'].map(a=>[...Array(s.N)].map((_,i)=>__skyv.engine.canShift(s,a,i)?1:0).join(''))}});console.log('LEVEL',id,JSON.stringify(I));
 let k=0;for(const ax of ['row','col'])for(let i=0;i<I.N;i++){if(!+I.ok[ax==='row'?0:1][i])continue;const st=(i%2?-1:1)*I.max;await L.slow(p,ax,i,st,{back:true,n:16,dt:12,shot:i<2&&k<4?[6,11]:null,name:`d-${id}-${ax}${i}`});k++;}
 await L.visOut(p,'drags '+id);
 // real slides with release, then undo
 for(const ax of ['row','col']){const i=I.ok[ax==='row'?0:1].lastIndexOf('1');if(i<0)continue;await L.slow(p,ax,i,1,{n:10});await L.slow(p,ax,i,-1,{n:4,dt:0,wait:500});await p.evaluate(()=>{for(let k=0;k<3;k++)document.querySelector('.screen-game:not(.is-leaving) [data-act=undo]')?.click()});await p.waitForTimeout(700)}
 await L.visOut(p,'release/undo '+id);console.log(JSON.stringify(await L.info(p)));
}console.log('ERR',t.errs,t.ext);await t.b.close()})().catch(e=>{console.error(e);process.exit(1)})

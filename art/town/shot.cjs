const L=require('./lib.cjs'),{execSync}=require('child_process');
// node shot.cjs name [old] [dark] [save=mid] [w=] [h=] [tier=] [pano]
(async()=>{const a=process.argv.slice(3),g=k=>{const x=a.find(s=>s.startsWith(k+'='));return x&&x.split('=')[1]},n=process.argv[2];
const t=await L.open({old:a.includes('old'),dark:a.includes('dark'),rm:a.includes('rm'),save:g('save'),w:+g('w')||0,h:+g('h')||0,tier:g('tier')==null?undefined:+g('tier'),dpr:+g('dpr')||2,hour:+g('hour')||0||12,q:g('q')?'?'+g('q'):''});
if(a.includes('pano')){const f=await L.pano(t.p,n);execSync(`python3 -c "
from PIL import Image;import sys
I=[Image.open(f).convert('RGB') for f in sys.argv[2:]];R=[I[i:i+4] for i in range(0,len(I),4)];h=I[0].height
o=Image.new('RGB',(I[0].width*4,h*len(R)))
for r,L in enumerate(R):
  for c,i in enumerate(L): o.paste(i,(c*I[0].width,r*h))
o.save(sys.argv[1])" shots/${n}.png ${f.join(' ')}; rm shots/_${n}*`)}else await t.p.screenshot({path:`shots/${n}.png`});
if(t.errs.length)console.log(t.errs);await t.b.close()})().catch(e=>{console.error(e.message);process.exit(1)})

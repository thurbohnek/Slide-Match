# view.py out.png names... : contact sheet of day | night composite (raw or out)
import sys; from PIL import Image
import post_lib as P, numpy as np
bgD=(150,205,120);bgN=(44,48,84); T=[]
for n in sys.argv[2:]:
    for f,bg in((lambda:P.load('d',n,1.5),bgD),(lambda:P.night(n,1.5),bgN)):
        a=f()
        if a is None: continue
        im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8),'RGBA'); b=Image.new('RGBA',im.size,bg+(255,)); b.alpha_composite(im); T.append(b.convert('RGB'))
W=1500;x=y=h=0;pos=[]
for i in T:
    if x+i.width>W: x=0;y+=h;h=0
    pos.append((x,y)); x+=i.width; h=max(h,i.height)
o=Image.new('RGB',(W,y+h))
for i,p in zip(T,pos): o.paste(i,p)
o.save(sys.argv[1])

# mont.py OUT cols scale file...  – labelled contact sheet; scale 0.5 = real size at dpr 2
import sys,os
from PIL import Image,ImageDraw
o,c,s,*f=sys.argv[1:];c=int(c);s=float(s);I=[]
for x in f:
    i=Image.open(x).convert('RGB');I.append((os.path.basename(x)[:-4],i.resize((round(i.width*s),round(i.height*s)),Image.LANCZOS)))
rows=[I[i:i+c] for i in range(0,len(I),c)];W=max(sum(i.width+8 for _,i in r) for r in rows);H=sum(max(i.height for _,i in r)+16 for r in rows)
m=Image.new('RGB',(W,H),'#888');d=ImageDraw.Draw(m);y=0
for r in rows:
    x=0
    for n,i in r: d.text((x+2,y+2),n,fill='#fff');m.paste(i,(x,y+14));x+=i.width+8
    y+=max(i.height for _,i in r)+16
m.save(o)

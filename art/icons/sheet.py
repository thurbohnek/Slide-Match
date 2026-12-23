"""sheet.py out.png cols width files... : contact sheet with labels"""
import sys; from PIL import Image,ImageDraw
o,c,w,*f=sys.argv[1:]; c=int(c); w=int(w); L=[]
for x in f:
    i=Image.open(x).convert('RGB'); L.append((x.split('/')[-1][:-4],i.resize((w,round(i.height*w/i.width)),Image.LANCZOS)))
rows=[L[i:i+c] for i in range(0,len(L),c)]; H=sum(max(i.height for _,i in r)+18 for r in rows); S=Image.new('RGB',(c*(w+6),H),'#888'); d=ImageDraw.Draw(S); y=0
for r in rows:
    for k,(n,i) in enumerate(r): d.text((k*(w+6)+3,y+3),n,fill='#fff'); S.paste(i,(k*(w+6),y+16))
    y+=max(i.height for _,i in r)+18
S.save(o)

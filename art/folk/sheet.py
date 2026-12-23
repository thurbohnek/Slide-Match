import sys,glob,json
from PIL import Image
fs=sorted(sum([glob.glob(a) for a in sys.argv[2:]],[])); ims=[Image.open(f).convert('RGBA') for f in fs]
W=1300;x=y=h=0;A=Image.new('RGBA',(W,2600),(120,150,120,255))
for i in ims:
    if x+i.width>W: x=0;y+=h+6;h=0
    A.alpha_composite(i,(x,y)); x+=i.width+6; h=max(h,i.height)
A.crop((0,0,W,y+h)).convert('RGB').save(sys.argv[1])

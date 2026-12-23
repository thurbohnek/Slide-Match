import sys;from PIL import Image
o=sys.argv[1];W=int(sys.argv[2]);ims=[Image.open(f).convert('RGBA') for f in sys.argv[3:]];x=y=h=0;P=[]
for i in ims:
    if x+i.width>W: x=0;y+=h+6;h=0
    P.append((x,y));x+=i.width+6;h=max(h,i.height)
A=Image.new('RGBA',(W,y+h),'#9cc9e6')
for i,p in zip(ims,P):A.alpha_composite(i,p)
A.convert('RGB').save(o)

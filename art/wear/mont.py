"""mont.py pack out.png name... : montage of renders on light/dark"""
import sys,glob,os
from PIL import Image
o='/home/user/skyv/art/out/'+sys.argv[1]+'/'; F=[]
for n in sys.argv[3:]: F+=sorted(glob.glob(o+sys.argv[1]+'.'+n+'.png'),key=lambda f:(f.rsplit('.',2)[0],int(f.rsplit('.',2)[1]) if f.rsplit('.',2)[1].isdigit() else 0))
I=[Image.open(f) for f in F]; w=max(i.width for i in I); h=max(i.height for i in I); c=min(len(I),max(1,1500//w)); r=-(-len(I)//c)
A=Image.new('RGB',(c*w,r*h),'#cfe3f2')
for k,i in enumerate(I): A.paste(i,(k%c*w,k//c*h),i)
A.save(sys.argv[2]); print(A.size,len(I))

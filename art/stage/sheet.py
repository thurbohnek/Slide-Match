import sys
from PIL import Image
D='/home/user/skyv/art/stage/shots/'; out,h,cols=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
I=[Image.open(D+n+'.png').convert('RGB') for n in sys.argv[4:]]; I=[i.resize((round(i.width*h/i.height),h),Image.LANCZOS) for i in I]
w=max(i.width for i in I)+6; r=(len(I)+cols-1)//cols; s=Image.new('RGB',(w*cols,(h+6)*r),'#f0f')
for k,i in enumerate(I): s.paste(i,(k%cols*w,k//cols*(h+6)))
s.save(D+out+'.png')

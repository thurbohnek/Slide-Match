import sys
from PIL import Image,ImageDraw
I=[Image.open(f) for f in sys.argv[2:]];w=1500
R=[]
for f,i in zip(sys.argv[2:],I):
  h=i.height//2;a=i.crop((300,0,1800,h));b=i.crop((0,h,1200,i.height));S=Image.new('RGB',(2700,h));S.paste(a,(0,0));S.paste(b,(1500,0));ImageDraw.Draw(S).text((60,2),f,fill='blue');R.append(S.resize((2000,int(h*2000/2700))))
O=Image.new('RGB',(2000,sum(r.height for r in R)));y=0
for r in R:O.paste(r,(0,y));y+=r.height
O.save(sys.argv[1])

import sys
from PIL import Image,ImageDraw
o,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);I=[Image.open(f).convert('RGB') for f in sys.argv[4:]]
I=[i.resize((w,int(i.height*w/i.width))) for i in I];h=max(i.height for i in I);S=Image.new('RGB',(w*cols,h*((len(I)-1)//cols+1)))
for k,i in enumerate(I):
  S.paste(i,(k%cols*w,k//cols*h));ImageDraw.Draw(S).text((k%cols*w+4,k//cols*h+2),sys.argv[4+k].split('/')[-1],fill='red')
S.save(o)

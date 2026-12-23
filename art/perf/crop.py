import sys
from PIL import Image,ImageChops
b=sys.argv[1];x,y,w,h=map(int,sys.argv[2].split(','));z=int(sys.argv[3])
A,B=[Image.open(f'px/{b}_{m}.png').convert('RGB').crop((x,y,x+w,y+h)) for m in('svg','cv')]
D=ImageChops.difference(A,B)
o=Image.new('RGB',(w*z*3+20,h*z))
for i,im in enumerate((A,B,D)):o.paste(im.resize((w*z,h*z),0),(i*(w*z+10),0))
o.save('crop.png')

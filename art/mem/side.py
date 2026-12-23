# side.py out a.png b.png ... : next to each other at half size;  side.py out crop=x,y,w,h a b : crops at full size
import sys;from PIL import Image
D='/tmp/claude-0/s/784372650524/scratchpad/';o,*f=sys.argv[1:];c=None
if f[0].startswith('crop='): c=list(map(int,f.pop(0)[5:].split(',')))
A=[Image.open(D+x+'.png').convert('RGB') for x in f];A=[i.crop((c[0],c[1],c[0]+c[2],c[1]+c[3])) if c else i.resize((i.width//2,i.height//2)) for i in A]
W=Image.new('RGB',(sum(i.width+6 for i in A),max(i.height for i in A)));x=0
for i in A: W.paste(i,(x,0));x+=i.width+6
W.save(D+o+'.png')

import sys
from PIL import Image
out,cols,*fs=sys.argv[1:]
cols=int(cols);ims=[Image.open(f).convert('RGB') for f in fs];w=max(i.width for i in ims);h=max(i.height for i in ims)
rows=(len(ims)+cols-1)//cols;S=Image.new('RGB',(cols*(w+6),rows*(h+6)),'white')
for k,i in enumerate(ims):S.paste(i,((k%cols)*(w+6),(k//cols)*(h+6)))
S.save(out)

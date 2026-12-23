import sys;from PIL import Image
o=sys.argv[1];H=int(sys.argv[2]);ims=[Image.open(f).convert('RGB') for f in sys.argv[3:]]
ims=[i.resize((round(i.width*H/i.height),H)) for i in ims];W=sum(i.width+8 for i in ims);A=Image.new('RGB',(W,H),'#f0f');x=0
for i in ims:A.paste(i,(x,0));x+=i.width+8
A.save(o)

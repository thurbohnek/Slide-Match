import sys,glob; from PIL import Image,ImageDraw
f=sys.argv[2:] or sorted(glob.glob('/home/user/skyv/art/out/icons-raw/*.png')); C=9; S=Image.new('RGB',(C*200,-(-len(f)//C)*240),'#fff5e8'); d=ImageDraw.Draw(S)
for i,x in enumerate(f):
    im=Image.open(x).convert('RGBA'); X,Y=i%C*200,i//C*240; 
    if i%2: d.rectangle([X,Y,X+200,Y+240],fill='#2a2032')
    a=im.resize((176,176),Image.LANCZOS); S.paste(a,(X+4,Y+4),a); a=im.resize((28,28),Image.LANCZOS); S.paste(a,(X+6,Y+196),a); d.text((X+44,Y+206),x.split('/')[-1][:-4],fill='#888')
S.save(sys.argv[1])

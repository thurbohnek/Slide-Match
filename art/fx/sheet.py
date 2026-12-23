import sys,glob
from PIL import Image,ImageDraw
D='/home/user/skyv/art/out/fx/fx.'; n=sorted(glob.glob(D+'*.png')) if len(sys.argv)<2 else [D+a+'.png' for a in sys.argv[1:]]
c=10; S=Image.new('RGB',(c*124,(len(n)+c-1)//c*138),'#4a5a86'); d=ImageDraw.Draw(S)
for i,f in enumerate(n):
    I=Image.open(f).convert('RGBA'); I.thumbnail((118,118),Image.LANCZOS); x,y=i%c*124,i//c*138; S.paste(I,(x+3,y+3),I); d.text((x+4,y+122),f[len(D):-4],fill='white')
S.save('/home/user/skyv/art/fx/s/sheet.png')

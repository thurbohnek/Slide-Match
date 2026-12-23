from PIL import Image
import glob,sys
F=sorted(glob.glob('/home/user/skyv/art/stage/raw/*.png')); F=[f for f in F if len(sys.argv)<2 or any(a in f for a in sys.argv[1:])]
S=Image.new('RGB',(6*230,(len(F)+5)//6*230),'#efe0c8')
for i,f in enumerate(F):
    im=Image.open(f).convert('RGBA'); im.thumbnail((224,224)); S.paste(im,(i%6*230,i//6*230),im)
S.save('/home/user/skyv/art/stage/shots/o.png')

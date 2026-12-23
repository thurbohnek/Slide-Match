"""art/out/icons-raw/*.png -> packs icons (boot) and icons2 (souvenirs). Every sprite keeps its full square cell (a nearly
invisible pixel in two corners stops pack.py from trimming), because js/icons.js uses the cells as CSS backgrounds."""
import sys,os,json,subprocess; from PIL import Image,ImageEnhance as IE
sys.argv=['x']; src=open('/home/user/skyv/art/icons/icons.py').read(); B1=src.split("B1='")[1].split("'")[0].split(); B2=src.split("B2='")[1].split("'")[0].split()
A='/home/user/skyv/art/'; BIG={'star':232}; MID={k:144 for k in 'board town hoodie medal star0 star0d'.split()}
for pack,names,q in(('icons',B1,82),('icons2',B2,82)):
    d=A+f'out/{pack}/'; os.makedirs(d,exist_ok=True); [os.remove(d+f) for f in os.listdir(d)]; box={}
    for n in names:
        f=A+f'out/icons-raw/{n}.png'
        if not os.path.exists(f): print('missing',n); continue
        s=BIG.get(n,MID.get(n,116)); im=Image.open(f).convert('RGBa').resize((s,s),Image.LANCZOS).convert('RGBA')
        al=im.getchannel('A'); rgb=IE.Color(IE.Brightness(im.convert('RGB')).enhance(1.1 if n in('star','crown','medal','plus') else 1.07)).enhance(1.14); im=rgb.convert('RGBA'); im.putalpha(al)
        for x,y in((0,0),(s-1,s-1)): 
            if im.getpixel((x,y))[3]<4: im.putpixel((x,y),(128,110,120,4))
        im.save(d+f'{pack}.{n}.png'); box[f'{pack}.{n}']=[-6,-6,106,106]
    json.dump(box,open(d+'boxes.json','w'))
    if box: subprocess.run([A+'venv/bin/python',A+'pack.py',pack,'--q',str(q)])

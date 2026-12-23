# rings/*.png (400x400 units) -> four strips each in art/out/stagef; then pack.sh
import glob,os,json
import numpy as np
from PIL import Image,ImageEnhance
OUT='/home/user/skyv/art/out/'; B={'stagef':{},'stageg':{}}
PK={n:p for p,l in dict(stagef='bunting diamonds scallops stitches knit crate bricks lights',stageg='chalk cobbles frost waves leaves ridge daisies').items() for n in l.split()}
for p in B: os.makedirs(OUT+p,exist_ok=True)
for f in sorted(glob.glob('/home/user/skyv/art/stage/rings/*.png')):
    n=os.path.basename(f)[:-4]; P=PK[n]; O=OUT+P+'/'; im=Image.open(f).convert('RGBA'); p=im.width/400
    if p>2.4: im=im.convert('RGBa').resize((960,960),Image.LANCZOS).convert('RGBA'); p=2.4
    if n=='bunting':   # rendered a little too grey: warmer
        al=im.getchannel('A'); q=np.asarray(ImageEnhance.Color(im.convert('RGB')).enhance(1.75)).astype(float)*(1.04,1.0,.93); im=Image.fromarray(np.clip(q,0,255).astype('uint8'),'RGB'); im.putalpha(al)
    a=np.asarray(im).astype(float); w=im.width; y,x=np.mgrid[0:w,0:w]/p; d=np.minimum(np.minimum(x,400-x),np.minimum(y,400-y))
    f=np.clip((57-d)/21,0,1); f=f*f*(3-2*f); A=np.clip((a[...,3]/255-.02)/.98,0,1); a[...,3]=A*f*255; im=Image.fromarray(a.round().astype('uint8'),'RGBA')
    for k,b in dict(t=(0,0,400,60),b=(0,340,400,400),l=(0,60,60,340),r=(340,60,400,340)).items():
        q=[round(v*p) for v in b]; im.crop(q).save(f'{O}{P}.{n}.{k}.png'); B[P][f'{P}.{n}.{k}']=[v/p for v in q]
for p in B: json.dump(B[p],open(OUT+p+'/boxes.json','w'))

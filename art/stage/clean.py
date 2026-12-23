# art/out/<src>_raw -> art/out/<src>: takes away the thin grey veil the shadow catcher leaves over the whole box
import sys,glob,os,shutil
import numpy as np
from PIL import Image
def clean(im,ppu,f):
    a=np.asarray(im.convert('RGBA')).astype(float); A=a[...,3]/255; h,w=A.shape; off=.03
    A=np.clip((A-off)/(1-off),0,1); y,x=np.mgrid[0:h,0:w]; d=np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y))/(f*ppu); d=np.clip(d,0,1); d=d*d*(3-2*d)
    a[...,3]=A*d*255; return Image.fromarray(a.round().astype('uint8'),'RGBA')
if __name__=='__main__':
    import json
    S='/home/user/skyv/art/stage/raw/'; D='/home/user/skyv/art/out/stageo/'; os.makedirs(D,exist_ok=True); B=json.load(open(S+'boxes.json')); json.dump(B,open(D+'boxes.json','w'))
    for n,b in B.items():
        im=Image.open(S+n+'.png'); k=n.split('.')[1]
        if any(k.startswith(p) for p in('pond','bed','wpond','wbed','snow','badge','door')): im=clean(im,im.width/(b[2]-b[0]),2.5 if k.startswith('badge') else 5)
        if k.startswith('rope') or k in('lock',):
            a=np.asarray(im.convert('RGBA')).astype(float); a[...,3]=np.clip((a[...,3]/255-.6)/.4,0,1)*255; im=Image.fromarray(a.round().astype('uint8'),'RGBA')
        im.save(D+n+'.png')
    # the floor cells go in the same file
    C='/home/user/skyv/art/out/stage/'; c=json.load(open(C+'boxes.json')); B.update(c); json.dump(B,open(D+'boxes.json','w'))
    for n in c: shutil.copy(C+n+'.png',D)

"""letter meshes from a distance field -> art/scenes/mesh/<name>.npz (no Blender needed)"""
import numpy as np,os,json
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter
from skimage.measure import marching_cubes
D='/home/user/skyv/art/scenes/mesh/'; os.makedirs(D,exist_ok=True); SS=8
def sdf(ch,size,pad=14):
    f=ImageFont.truetype('/home/user/skyv/art/scenes/baloo.ttf',round(size*SS)); w=f.getlength(ch); W=int(w+2*pad*SS); H=int((size*1.5)*SS); base=int(size*1.12*SS)
    im=Image.new('L',(W,H)); ImageDraw.Draw(im).text((pad*SS,base),ch,font=f,fill=255,anchor='ls'); a=np.asarray(im)>127
    d=(edt(~a)-edt(a))/SS; return gaussian_filter(d,2.0),w/SS,pad,base/SS
def solid(d,h,r,name,q=3,grow=0):
    """rounded plate: half depth h, corner radius r (svg units); q samples per unit"""
    k=SS//q if SS%q==0 else 3; s=d[::k,::k]-grow; st=k/SS; ys=np.arange(-h-1.5,h+1.5+st,st)
    a=s[None]+r; b=(np.abs(ys)-h+r)[:,None,None]; v=np.sqrt(np.maximum(a,0)**2+np.maximum(b,0)**2)+np.minimum(np.maximum(a,b),0)-r
    v=gaussian_filter(v,1.7); p,f,_,_=marching_cubes(v,0,spacing=(st,st,st)); return p.astype('f4'),f.astype('i4')
def make(ch,size,name,g=1.5):
    d,adv,pad,base=sdf(ch,size)
    A=solid(d,5.5,5.2,name,grow=g); B=solid(d,4.2,2.0,name,grow=5.9)
    np.savez(D+name,ap=A[0],af=A[1],bp=B[0],bf=B[1],adv=adv,pad=pad,base=base); print(name,len(A[0]),len(B[0]))
for i,c in enumerate('Slide'): make(c,82,'s%d'%i)
make('&',42,'amp',.35)
for i,c in enumerate('Match'): make(c,90,'m%d'%i)
for i,c in enumerate('Perfect!'): make(c,66,'p%d'%i)

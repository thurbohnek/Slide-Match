# soft light sprites (white, tinted at run time): glow, sun rays, beam, streak
import numpy as np,json
from PIL import Image
D='/home/user/skyv/art/out/fx/'; B=json.load(open(D+'boxes.json'))
def sv(n,a,box):
    a=np.clip(a,0,1); im=np.zeros(a.shape+(4,),np.uint8); im[...,:3]=255; im[...,3]=(a*255).round(); Image.fromarray(im).save(D+'fx.'+n+'.png'); B['fx.'+n]=box
g=lambda n:np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,n))
x,y=g(160); r=np.hypot(x,y); sv('glow',np.clip(1-r,0,1)**1.9*(1+.6*np.exp(-(r*4)**2)),[-40,-40,40,40])
x,y=g(320); r=np.hypot(x,y); t=np.arctan2(y,x); q=np.zeros_like(r)
for i in range(12):
    a=(t-i*np.pi/6+np.pi)%(2*np.pi)-np.pi; w=.125 if i%2 else .095; L=.98 if i%2==0 else .8
    q=np.maximum(q,np.exp(-(a/w)**4)*np.clip(1-r/L,0,1)**1.1*np.clip(r*9,0,1))
sv('sun',q*.95+np.exp(-(r*6)**2)*.8,[-80,-80,80,80])
h,w=240,96; X,Y=np.meshgrid(np.linspace(-1,1,w),np.linspace(0,1,h)); sv('beam',(np.exp(-(X/.42)**2*1.4)*.75+np.exp(-(X/.13)**2)*.4)*np.clip(1-np.abs(X),0,1)**.6*np.sin(np.pi*np.clip(Y,0,1))**.55*(.35+.65*Y),[-24,-60,24,60])
json.dump(B,open(D+'boxes.json','w'))
# after rendering: 3 wobble frames for the star (edge-on frames read as paper flakes), and lighter shadows on what is tinted
import os,shutil
B=json.load(open(D+'boxes.json')); src=D+'raw/'; os.makedirs(src,exist_ok=True)
for a,b in(('star5','star2'),):
    if os.path.exists(D+'fx.star5.png') and os.path.exists(D+'fx.star4.png'):
        for i in range(6): shutil.move(D+f'fx.star{i}.png',src+f'fx.star{i}.png')
        for i,j in((0,0),(1,1),(2,5)): shutil.copy(src+f'fx.star{j}.png',D+f'fx.star{i}.png')
        for i in(3,4,5): B.pop(f'fx.star{i}',None)
for n in list(B):
    if n.split('.')[1].rstrip('0123456789') in('puff','ball','star','ring'):
        r=src+'L_'+n+'.png'
        if not os.path.exists(r): shutil.copy(D+n+'.png',r)
        a=np.asarray(Image.open(r).convert('RGBA')).astype(float); a[...,:3]=255-(255-a[...,:3])*.62; Image.fromarray(a.round().astype(np.uint8)).save(D+n+'.png')
json.dump(B,open(D+'boxes.json','w'))

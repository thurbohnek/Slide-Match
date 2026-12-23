# what keeps its colour (ears inside, mane): the hood shines a little on it. One affine map per colour for those pixels.
import numpy as np; from PIL import Image
O='/home/user/skyv/art/out/';HO='bear bunny cat frog dino unicorn'.split()
def ld(p): return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
def keep(a):
    R,G,B=a[...,0],a[...,1],a[...,2]; return np.clip((np.maximum(R-G,G-B)-4)/8,0,1)*np.clip((R*.299+G*.587+B*.114-60)/30,0,1)
D={}
for h in HO:
    X=[];Y=[]
    for w in 'hb':
        for a in ('0','450','900','1575','2700','3150'):
            r=ld(f'{O}h{h}/h{h}.{w}.3.{a}.png');m=(r[...,3]>250)&(keep(r)>.95);X.append(r[m][:,:3]);Y.append(np.stack([ld(f'{O}h{h}/h{h}.{w}.{c}.{a}.png')[m][:,:3] for c in range(7)],1))
    D[h]=(np.concatenate(X),np.concatenate(Y));print(h,len(D[h][0]))
hs=[h for h in HO if len(D[h][0])>200]
x=np.concatenate([D[h][0][:: max(1,len(D[h][0])//20000)] for h in hs]);y=np.concatenate([D[h][1][:: max(1,len(D[h][0])//20000)] for h in hs])
f=lambda q:np.c_[q,np.ones(len(q)),np.maximum(0,q[:,2]-q[:,0]),np.maximum(0,230-q[:,0]),np.maximum(0,185-q[:,1])]
out=[]
for c in range(7):
    M=np.linalg.lstsq(f(x),y[:,c],rcond=None)[0];out.append([round(float(v),3)  for i,v in enumerate(M.ravel())])
    print(c,out[-1],' '.join(f'{h}: {np.abs(D[h][0]-D[h][1][:,c]).mean():.1f}->{np.abs(f(D[h][0])@M-D[h][1][:,c]).mean():.1f}' for h in hs))

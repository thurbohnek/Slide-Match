import sys,os,json,numpy as np; from PIL import Image
OUT='/home/user/skyv/art/out/'; REF=3
def load(p): return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
def tag(a): return str(int(round(a*10)))
for h in sys.argv[1:]:
    for part,w in (('head','h'),('body','b')):
        d=f'{OUT}h{h}/'; bj=d+f'boxes_{part}.json'; B=json.load(open(bj)); n=lambda ci,a:f'h{h}.{w}.{ci}.{tag(a)}'
        T=[(hh,ww,aa) for hh,aa in ((h,0),('bear',0),('bear',157.5)) for ww in 'hb']; N=lambda ci,t:f'{OUT}h{t[0]}/h{t[0]}.{t[1]}.{ci}.{tag(t[2])}.png'; T=[t for t in T if all(os.path.exists(N(c,t)) for c in range(7))]
        TA=(0,157.5) if h=='bear' else (0,); refs=[load(N(REF,t)) for t in T]; m=[r[...,3]>200 for r in refs]; X=np.concatenate([r[k][:,:3] for r,k in zip(refs,m)])
        q=(X//4).astype(int); key=q[:,0]*4096+q[:,1]*64+q[:,2]; u,inv=np.unique(key,return_inverse=True); cnt=np.bincount(inv)
        cx=np.stack([np.bincount(inv,X[:,c])/cnt for c in range(3)],1)
        maps={}
        for ci in range(7):
            if ci==REF: continue
            Y=np.concatenate([load(N(ci,t))[k][:,:3] for t,k in zip(T,m)]); maps[ci]=np.stack([np.bincount(inv,Y[:,c])/cnt for c in range(3)],1)
        for i in range(16):
            a=i*22.5
            if a in TA: continue
            im=load(d+n(REF,a)+'.png'); H,W,_=im.shape; P=im[...,:3].reshape(-1,3); on=im[...,3].reshape(-1)>0; P1=P[on]
            idx=[];wt=[]
            for s in range(0,len(P1),2000):
                D=((P1[s:s+2000,None]-cx[None])**2).sum(-1)/(1+.4*np.log1p(cnt))[None]; k=min(8,D.shape[1]-1); ix=np.argpartition(D,k,1)[:,:k]; dd=np.take_along_axis(D,ix,1); ww=1/(dd+6); idx.append(ix); wt.append(ww/ww.sum(1,keepdims=True))
            idx=np.concatenate(idx); wt=np.concatenate(wt)
            for ci,C in maps.items():
                # ratio form keeps the shade detail between the learned points
                base=(cx[idx]*wt[...,None]).sum(1); tgt=(C[idx]*wt[...,None]).sum(1); lum=(P1@[.3,.59,.11]+6)/(base@[.3,.59,.11]+6)
                o=np.zeros((H*W,4),np.float32); o[on,:3]=np.clip(tgt*lum[:,None],0,255); o[:,3]=im[...,3].reshape(-1)
                Image.fromarray(o.reshape(H,W,4).round().astype('uint8')).save(d+n(ci,a)+'.png'); B[n(ci,a)]=B[n(REF,a)]
        json.dump(B,open(bj,'w'))
    print(h,'ok')

# learns the colour tables: blue hood pixel (luma, blue-red) -> the six other colours. One table for all hoods.
import numpy as np,glob,sys; from PIL import Image
O='/home/user/skyv/art/out/';HO='bear bunny cat frog dino unicorn'.split();NL,NC=24,12
def ld(p): return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
def feat(p): return p[:,0]*.299+p[:,1]*.587+p[:,2]*.114, p[:,2]-p[:,0]
# pixels that are not hood blue (the unicorn's mane) keep their colour
def keep(a):
    R,G,B=a[...,0],a[...,1],a[...,2]; return np.clip((np.maximum(R-G,G-B)-4)/8,0,1)*np.clip((R*.299+G*.587+B*.114-60)/30,0,1)
X=[];Y=[]
for h in HO:
    for w in 'hb':
        for a in ('0','450','900','1575','2700','3150'):
            r=ld(f'{O}h{h}/h{h}.{w}.3.{a}.png');m=r[...,3]>200;m&=keep(r)<.02;X.append(r[m][:,:3]);Y.append(np.stack([ld(f'{O}h{h}/h{h}.{w}.{c}.{a}.png')[m][:,:3] for c in range(7)],1))
sel=lambda A:np.concatenate([a[::7] for a in A]);x=sel(X);y=sel(Y);print(len(x));l,c=feat(x);print('chroma',c.min(),c.max())
C0,C1=-20.,235.
u=np.clip(l/255*(NL-1),0,NL-1.001);v=np.clip((c-C0)/(C1-C0)*(NC-1),0,NC-1.001);i=u.astype(int);j=v.astype(int);fu=u-i;fv=v-j
def fit(it=60):
    T=np.zeros((NL*NC,7,3));W=np.zeros(NL*NC);idx=[((i+a)*NC+j+b,(fu if a else 1-fu)*(fv if b else 1-fv)) for a in(0,1) for b in(0,1)]
    for k,w in idx: np.add.at(W,k,w)
    T[:]=0
    for ci in range(7):
        for ch in range(3): 
            for k,w in idx: T[:,ci,ch]+=np.bincount(k,w*y[:,ci,ch],NL*NC)
    ok=W>3;T[ok]/=W[ok][:,None,None]
    # empty places: spread from the neighbours
    G=T.reshape(NL,NC,21).copy();K=ok.reshape(NL,NC).copy()
    while not K.all():
        S=np.zeros_like(G);N=np.zeros((NL,NC))
        for da,db in((1,0),(-1,0),(0,1),(0,-1)):
            Kr=np.zeros_like(K);Gr=np.zeros_like(G);sa=slice(max(da,0),NL+min(da,0));ta=slice(max(-da,0),NL+min(-da,0));sb=slice(max(db,0),NC+min(db,0));tb=slice(max(-db,0),NC+min(-db,0))
            Kr[ta,tb]=K[sa,sb];Gr[ta,tb]=G[sa,sb];S+=Gr*Kr[...,None];N+=Kr
        n=(~K)&(N>0);G[n]=S[n]/N[n][:,None];K|=n
    T=G.reshape(NL*NC,7,3)
    ev=lambda:sum(T[k]*w[:,None,None] for k,w in idx)
    for _ in range(it):
        e=y-ev();D=np.zeros_like(T)
        for k,w in idx:
            for ci in range(7):
                for ch in range(3): D[:,ci,ch]+=np.bincount(k,w*e[:,ci,ch],NL*NC)
        T[ok]+=1.2*D[ok]/W[ok][:,None,None]
    return np.clip(T,0,255),ev
T,ev=fit();e=np.abs(np.clip(ev(),0,255)-y)
print('mean err per colour',e.mean((0,2)).round(2),'p99',np.percentile(e.max(2),99,axis=0).round(0))
import base64
b=np.concatenate([T[:,c] for c in range(7) if c!=3]).round().astype('uint8').tobytes();open('/home/user/skyv/art/mem/table.txt','w').write(base64.b64encode(b).decode());print('table',len(b))
def app(p,ci):
    a=ld(p);q=a[...,:3].reshape(-1,3);l,c=feat(q);u=np.clip(l/255*(NL-1),0,NL-1.001);v=np.clip((c-C0)/(C1-C0)*(NC-1),0,NC-1.001);i=u.astype(int);j=v.astype(int);fu=(u-i)[:,None];fv=(v-j)[:,None]
    t=T[:,ci];o=(t[i*NC+j]*(1-fu)*(1-fv)+t[(i+1)*NC+j]*fu*(1-fv)+t[i*NC+j+1]*(1-fu)*fv+t[(i+1)*NC+j+1]*fu*fv)
    kk=keep(q)[:,None];o=o*(1-kk)+q*kk
    return Image.fromarray(np.dstack([o.reshape(a.shape[0],a.shape[1],3),a[...,3]]).clip(0,255).round().astype('uint8'))
S=Image.new('RGB',(7*230,8*230),(255,248,238))
for r,(h,w,a) in enumerate((('bear','h','0'),('bear','b','0'),('unicorn','h','0'),('dino','h','450'))):
    for ci in range(7):
        for k,im in enumerate((Image.open(f'{O}h{h}/h{h}.{w}.{ci}.{a}.png').convert('RGBA'),app(f'{O}h{h}/h{h}.{w}.3.{a}.png',ci))):
            b=im.getchannel('A').getbbox();im=im.crop(b);im.thumbnail((225,225));S.paste(im,(ci*230,(2*r+k)*230),im)
S.save('/tmp/claude-0/s/784372650524/scratchpad/fit.png')

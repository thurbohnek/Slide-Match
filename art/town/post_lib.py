"""raw/ (day, night, glow) -> art/out/{town,townn,towng}: night = moonlight + lamp light + a little bloom; every tier after the
first becomes a patch on top of the one before."""
import math,os,json,glob,shutil,sys
import numpy as np
from PIL import Image,ImageFilter
D='/home/user/skyv/art/town/raw/'; O='/home/user/skyv/art/out/'
NIGHT=(.235,.25,.44)
def lin(a): return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def srgb(a): a=np.clip(a,0,1); return np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055)
def load(p,n,k):
    f=D+p+'/'+n+'.png'
    if not os.path.exists(f): return None
    im=Image.open(f).convert('RGBA'); s=(round(im.width/k),round(im.height/k)); im=im.convert('RGBa').resize(s,Image.LANCZOS)
    a=np.asarray(im).astype(np.float32)/255; al=a[...,3:]; c=np.where(al>.004,a[...,:3]/np.maximum(al,.004),0); 
    if p!='g':      # floor shadow (black, see-through): a little softer, and faded out before the edge of the picture
        H,W=al.shape[:2]; yy,xx=np.mgrid[0:H,0:W]; e=np.minimum(np.minimum(xx,W-1-xx),np.minimum(yy,H-1-yy)).astype(np.float32); r=np.clip(e/(24*im.width/W*2 if 0 else 44),0,1); r=(r*r*(3-2*r))[...,None]
        sh=np.clip(1-c.max(2,keepdims=True)*al*5,0,1)*(al<.97); al=al*(1-sh*(1-r*.8)); c=np.where(sh>.5,np.maximum(c,np.array([.16,.09,.22])*(1 if p=='d' else .5)),c)
    return np.dstack([np.clip(c,0,1),np.where(al<.02,0,al)])
def gauss(a,r):
    f=lambda n:np.exp(-.5*((np.arange(n)[:,None]-np.arange(n)[None])/r)**2)/(r*math.sqrt(2*math.pi))
    H,W=a.shape[:2]; return np.einsum('ij,kjc->kic',f(W),np.einsum('ij,jkc->ikc',f(H),a,optimize=True),optimize=True).astype(np.float32)
def glow(n,k):
    g=load('g',n,k)
    if g is None: return None
    e=lin(g[...,:3])*g[...,3:]; b=np.zeros_like(e)
    for r,w in((3,.22),(9,.22),(22,.16)): b+=gauss(e,r)*w
    return e,b
def night(n,k):
    a=load('d',n,k)      # moonlight comes from the same side as the sun: the day picture, dimmed and blue
    if a is None: return None
    c=lin(a[...,:3])*np.array(NIGHT)*a[...,3:]; al=a[...,3:]; g=glow(n,k)
    if g: 
        add=g[0]+g[1]; c=c+add; al=np.maximum(al,np.clip(srgb(add).max(2,keepdims=True)*(1-al)+al,0,1))
    c=np.where(al>.004,c/np.maximum(al,.004),0); return np.dstack([srgb(c),al]).astype(np.float32)
def eve(n,k):
    g=glow(n,k)
    if not g: return None
    e=srgb(g[0]*.9+g[1]*.55); al=e.max(2,keepdims=True); al=np.clip((al-.05)/.95,0,1)
    if al.max()<.1: return None
    return np.dstack([np.where(al>.01,np.clip(e/np.maximum(e.max(2,keepdims=True),.01),0,1),0),al*.92]).astype(np.float32)
def patch(b,a):
    """what to lay over a to get b"""
    pb=b[...,:3]*b[...,3:]; pa=a[...,:3]*a[...,3:]; df=np.maximum(np.abs(pb-pa).max(2),np.abs(b[...,3]-a[...,3]))
    m=Image.fromarray(((df>.045)*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2)); m=np.clip(np.asarray(m).astype(np.float32)/255*1.6,0,1)[...,None]
    ab=b[...,3:]; aa=a[...,3:]; o=np.where(aa>.97,1,1-(1-ab)/np.maximum(1-aa,.03)); o=np.where(ab>.985,1,np.clip(o,0,1)); c=np.clip(np.where(o>.004,(pb-(1-o)*pa)/np.maximum(o,.004),0),0,1)
    o=o*m; return np.dstack([c,np.where(o<.03,0,o)])
def save(pk,n,im,b,B):
    os.makedirs(O+pk,exist_ok=True); Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8),'RGBA').save(O+pk+'/'+pk+'.'+n+'.png'); B[pk][pk+'.'+n]=b
def main():
    B={'town':{},'townn':{},'towng':{}}; boxes={os.path.basename(f)[:-5]:json.load(open(f)) for f in glob.glob(D+'box/*.json')}
    for p in B: shutil.rmtree(O+p,ignore_errors=True)
    fam={}
    for n in boxes: fam.setdefault(n.split('~')[0],[]).append(n)
    for f,L in fam.items():
        if f.startswith('cf'): continue
        L.sort(); prev={}
        for n in L:
            b=boxes[n]; t=n.split('~')[1] if '~' in n else '0'; w=Image.open(D+'d/'+n+'.png').width/(b[2]-b[0]) if os.path.exists(D+'d/'+n+'.png') else 3; tgt=1.5 if f.startswith('cloud') else 2.4 if f.startswith('sv.') else 2
            k=w/tgt; nm=f if t=='0' else f+'.'+t
            for pk,fn in(('town',lambda:load('d',n,k)),('townn',lambda:night(n,k))):
                im=fn()
                if im is None: continue
                save(pk,nm,patch(im,prev[pk]) if pk in prev else im,b,B); prev[pk]=im
            g=eve(n,k)
            if g is not None and not f.startswith(('moon','star','sun','boat','fish')): save('towng',f+('' if t=='0' else '.'+t),g,b,B)
    for q in(0,1):      # carousel frames: 10 x 2 sheet
        F=sorted(n for n in boxes if n.startswith(f'cf{q}.'))
        if len(F)<20: continue
        b=boxes[F[0]]; w,h=b[2]-b[0],b[3]-b[1]
        for pk,fn in(('town',lambda n:load('d',n,1)),('townn',lambda n:night(n,1))):
            I=[fn(n) for n in F]; H,W=I[0].shape[:2]; sh=np.zeros((H*2,W*10,4),np.float32)
            for i,im in enumerate(I): sh[(i//10)*H:(i//10+1)*H,(i%10)*W:(i%10+1)*W]=im
            save(pk,f'cf{q}',sh,[0,0,w*10,h*2],B)
    for p in B: json.dump(B[p],open(O+p+'/boxes.json','w'))
    print({p:len(B[p]) for p in B})

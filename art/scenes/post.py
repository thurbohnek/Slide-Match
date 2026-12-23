import re,sys,os;from PIL import Image,ImageFilter;import numpy as np
R='/home/user/skyv/';O=R+'art/out/scenes/';C={}
for m in re.finditer(r"(\w+): \['(#\w+)', '(#\w+)', '(#\w+)'\]",open(R+'game/js/scenes.js').read()): C[m[1]]=m.groups()[1:]
h=lambda c:np.array([int(c[i:i+2],16) for i in (1,3,5)],float)
def back(t,W=1500,H=750):
    im=Image.open(O+f'raw-b-{t}.png').convert('RGBA').convert('RGBa').resize((W,H),Image.LANCZOS); a=np.asarray(im).astype(float); y=np.clip(np.linspace(0,1,H)/.55,0,1)[:,None,None]
    sky=h(C[t][0])*(1-y)+h(C[t][1])*y; out=a[...,:3]+sky*(1-a[...,3:]/255); im=Image.fromarray(out.clip(0,255).astype('uint8')); 
    g=out[int(H*.93):].mean((0,1)).astype(int); im.save(R+f'game/img/b-{t}.webp',quality=78,method=6); print(t,os.path.getsize(R+f'game/img/b-{t}.webp')//1024,'KB ground #%02x%02x%02x'%tuple(g))
def home(w,W=2800):
    im=Image.open(O+f'raw-home-{w}.png'); W=min(W,im.width); im=im.convert('RGBa').resize((W,round(W*.375)),Image.LANCZOS).convert('RGBA'); p=R+f'game/img/home-{w}.webp'; im.save(p,quality=80,method=6,alpha_quality=70)
    # phones held upright see the middle 48 % (scenes.js homePic)
    q=im.resize((2000,750),Image.LANCZOS); q.crop((520,0,1480,750)).save(p.replace('.webp','-p.webp'),quality=80,method=6,alpha_quality=70)
    a=np.asarray(im)[int(im.height*.76):int(im.height*.8),:,:3].mean((0,1)).astype(int); print(w,os.path.getsize(p)//1024,'KB lawn #%02x%02x%02x'%tuple(a))
for a in sys.argv[1:]: home(a[5:]) if a.startswith('home-') else back(a)

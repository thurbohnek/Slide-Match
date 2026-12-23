# colour-blindness simulation (Machado 2009, severity 1) + colour distances between the six hoods. cvd.py OUT a.png b.png ...
import sys,numpy as np
from PIL import Image,ImageDraw
M={'normal':np.eye(3),'deuter':[[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.011820,.042940,.968881]],'protan':[[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]],'tritan':[[1.255528,-.076749,-.178779],[-.078411,.930809,.147602],[.004733,.691367,.303900]]}
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);enc=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
def lab(rgb):
    x=lin(rgb)@np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]]).T/np.array([.9505,1,1.089]);f=np.where(x>.008856,np.cbrt(x),7.787*x+16/116)
    return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
N=['red','yellow','green','blue','purple','orange']
ims=[Image.open(f).convert('RGB') for f in sys.argv[2:]];out=Image.new('RGB',(4*610,len(ims)*270))
for j,im in enumerate(ims):
    a=np.asarray(im)/255.;W=im.width
    for i,(k,m) in enumerate(M.items()):
        s=np.clip(enc(np.clip(lin(a)@np.array(m).T,0,1)),0,1);s8=Image.fromarray((s*255).astype('uint8'))
        out.paste(s8.crop((40,40,640,300)),(i*610,j*270))
        c=(W-64)/7;cols=[];
        for t in range(6):   # first row, body at chest side
            x=int(32+c*(t+.5));y=int(im.height*0+ (im.height-64)/7*.62+32);p=s[y-4:y+4,x-22:x-12].reshape(-1,3).mean(0);cols.append(p)
        L=lab(np.array(cols));d=sorted((round(float(np.linalg.norm(L[p]-L[q])),1),N[p]+'/'+N[q]) for p in range(6) for q in range(p))
        bg=s[int(32+c*.12):int(32+c*.2),int(32+c*.12):int(32+c*.2)].reshape(-1,3).mean(0);print(sys.argv[2+j].split('/')[-1],k,d[:4],'floor',sorted((round(float(np.linalg.norm(L[p]-lab(bg))),0),N[p]) for p in range(6))[:2])
out.save(sys.argv[1])

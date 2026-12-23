"""blend.sh shots.py head|body HOOD   or   shots.py misc    -> art/out/h<hood>/ , art/out/rig/  (boxes: boxes.<part>.json, merged by join.py)"""
import sys,os,json,time; sys.path[:0]=['/home/user/skyv/art/lib','/home/user/skyv/art/rig']
from studio import *; import model as M; import numpy as np
from PIL import Image
OUT='/home/user/skyv/art/out/'; TEST='-t' in sys.argv
ANG=[i*22.5 for i in range(16)]
def tag(a): return str(int(round(a*10)))
def grade(p,sat=1.10,gain=1.045):
    im=np.asarray(Image.open(p).convert('RGBA')).astype(float); c=im[...,:3]; l=(c*[.3,.59,.11]).sum(-1,keepdims=True)
    im[...,:3]=np.clip((l+(c-l)*sat)*gain,0,255); Image.fromarray(im.round().astype('uint8')).save(p)
class Out:
    def __init__(s,pack,part): s.d=OUT+pack+'/'; s.pack=pack; s.part=part; s.b={}; os.makedirs(s.d,exist_ok=True)
    def shot(s,name,box,ppu,sat=1.10):
        M.cam(*box,ppu); n=s.pack+'.'+name; render(s.d+n+'.png'); grade(s.d+n+'.png',sat); s.b[n]=list(box)
        json.dump(s.b,open(s.d+f'boxes_{s.part}.json','w'))
def start(sm=36):
    s=reset(sm); s.render.use_persistent_data=True; lights(1,(0,0,5)); return s
ANG=ANG
if __name__=='__main__':
    what=sys.argv[1]
    if what in('head','body'):
        h=sys.argv[2]; s=start(); r=M.Rig(h); o=Out('h'+h,what)
        for a in ANG:
            r.pose(a); p=4 if a==0 else 2.6
            if what=='head':
                r.show('head')
                for ci in range(7): r.color(ci); o.shot(f'h.{ci}.{tag(a)}',(22,-6,78,50),p)
                if h=='unicorn': r.show('horn'); r.holdout('head'); r.color(1); o.shot(f'horn.{tag(a)}',(30,-6,70,34),p)
            else:
                r.show('body','string')
                for ci in range(7): r.color(ci); o.shot(f'b.{ci}.{tag(a)}',(26,34,74,82),p)
    if what=='misc':
        o=Out('rig','misc'); s=start(48); r=M.Rig('bear',bump=0); setcol=M.setcol
        setcol(r.F,'#c9b6ae'); setcol(r.D,'#8a7a78')
        for a in ANG:
            if min(a,360-a)>136: continue
            r.pose(a); p=5 if a==0 else 2.8
            for k in range(5): r.skin(k,(k*3+1)%5); r.show('face','hair','cheek'); r.holdout('head'); o.shot(f'f.{k}.{tag(a)}',(28,14,72,46),p)
            for n,c in (('grandpa','#ebe7e0'),('flowerhat','#d9d3cc'),('captain','#f2efe9')): r.skin(1,0,c); r.show('hair'); r.holdout('head','face','cheek'); o.shot(f'hair.{n}.{tag(a)}',(28,14,72,46),p)
        for L in list(r.g.values()):
            for q in L: q.hide_render=True
        # hands: origin (50,50)
        S=r.S; e=[]
        def clear():
            for q in e: bpy.data.objects.remove(q)
            e.clear()
        for k in range(5):
            setcol(S,SKIN[k])
            e.append(ball(W(50,50),(.5,.48,.5),S)); o.shot(f'hand.{k}',(42,42,58,58),6)
            for n,q in(('L',-1),('R',1)):
                clear(); e.append(ball(W(50,50),(.54,.5,.47),S)); e.append(M.limbtube([W(50-q*2.2,48,1),W(50-q*3,44.6,1),W(50-q*3.6,41.2,.6)],[.24,.22,.21],S))
                for y in(48.4,51.2): e.append(M.limbtube([W(50+q*.6,y,4.4),W(50+q*4.2,y,3.4)],[.13,.12],S))
                o.shot(f'fist.{n}.{k}',(42,36,58,58),6)
            clear(); e.append(ball(W(50,50),(.5,.48,.5),S))
            for q in(-1,1): e.append(M.limbtube([W(50+q*1.4,47,1),W(50+q*2.9,41,1),W(50+q*4.5,35.2,1)],[.2,.2,.19],S))
            o.shot(f'v.{k}',(40,30,60,58),6); clear()
        for g,(cu,cs) in (('shoe',('#f8f4ec','#3a2c44')),('shoeg',('#f6c430','#fff6e0'))):
            m=mat(g,cu,.4,0,.04,coat=.45,metal=.35 if g=='shoeg' else 0); m2=mat(g+'s',cs,.6,0,0)
            em=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(em)
            L=[ball((0,-.25,.60),(.70,.92,.44),m),ball((0,.32,.80),(.50,.50,.42),m),ball((0,-.22,.30),(.73,.98,.17),m2)]
            for q in L: q.parent=em
            for a in ANG: em.rotation_euler=(0,0,math.radians(a)); bpy.context.view_layer.update(); o.shot(f'{g}.{tag(a)}',(38,86,62,100),5 if a==0 else 3.4,1.02)
            for q in L: bpy.data.objects.remove(q)

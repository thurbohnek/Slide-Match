"""pack "rare": the 12 rare looks. <look>.h = on the head, <look>.b = on the body, the rest = held things"""
import sys; sys.path.insert(0,'/home/user/skyv/art/wear')
from w import *
from sp import dome
ITEMS.clear()
HB=(18,-14,82,50); BB=(24,34,76,84)
def lens(x,y,rx,ry,r,m,glass=None,tiltz=0):
    c=onface(x,y,1.1); a=x*.055; torus(c,10,10*r/ (rx/10*10) if 0 else r*10/ (rx/10),m,(math.pi/2,0,a),(rx/10,ry/10,1)) if 0 else torus(c,rx,r,m,(math.pi/2,0,a),(1,ry/rx,1))
    if glass: ball(c,(rx/10*.96,.05,ry/10*.96),glass,(0,0,a))
def glassmat():
    m=bpy.data.materials.new('gl'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.9,.97,1,1); b.inputs['Alpha'].default_value=.22; b.inputs['Roughness'].default_value=.08; b.inputs['Coat Weight'].default_value=1; return m
@item('grandpa.h',HB,A8,'h',sh=.4)
def grandpa():
    w=M('#f8f5ee','felt',sheen=.8); f=M('#5a4030','gloss'); g=glassmat()
    for s in(-1,1):
        limb([onface(s*2,25.2,.7),onface(s*4.6,23.9,1),onface(s*7.6,25.4,.7)],[.13,.19,.12],w)
        lens(s*4.7,30.6,3.9,3.7,.55,f,g); tube([onface(s*8.4,30,1),P(s*13.4,29.4,13.6),P(s*17,29.6,6)],.06,f)
        limb([onface(s*.3,34.4,1.0),onface(s*2.8,34.7,1.3),onface(s*5.4,36,.9),onface(s*6.8,35,.5)],[.18,.24,.16,.06],w)
    tube([onface(-1,30.1,1.2),onface(0,29.5,1.5),onface(1,30.1,1.2)],.06,f)
def limb(p,r,m): return tube(p,r,m)
def topper(col,band,h=17,r=10.2,tl=-6):
    f=M(col,'felt',rough=.5,sheen=.6); g=M(band,'felt')
    def b():
        lathe([(15.6-h-3.8,r-2,r-2,0),(15.6-h-4.4,r,r,0),(15.6-h-3,r+1.2,r+1.2,0),(5,r,r,0),(13,r-.2,r-.2,0),(15.4,r+.2,r+.2,0)],f)
        lathe([(13.8,10,10,0),(13.4,14.5,14.2,0),(14,16.6,16.2,0),(15.4,16.4,16,0),(16,14,14,0),(16,9,9,0)],f)
        lathe([(8.6,r+.2,r+.2,0),(8.8,r+.8,r+.8,0),(13,r+.7,r+.7,0),(13.4,r,r,0)],g,sub=1)
    tilt(b,P(0,16),tl,-9)
@item('monocle.h',HB,A8,'h')
def monocle():
    topper('#9ba1b8','#7a2140'); g=M(GOLD,'metal'); lens(-4.7,30.6,4.4,4.4,.75,g,glassmat())
    tube([onface(-7,34,1.4),onface(-9.4,38,1.4),P(-9,44,13),P(-5,47,12)],.055,g)
@item('monocle.b',BB,A8,'n')
def mono_b(): bow('#b3263d','#8e1b30')
def bow(c1,c2,k=1,dots=None,y=46.6):
    m=M(c1,'felt'); d=M(c2,'felt')
    for s in(-1,1):
        o=loft([(0,0,2.1,1.2,0)]*0+[(0,0,1.6,1.3,0),(0,3,3.4,2,0),(0,7.4,5,2,0),(0,9,4.2,1.2,0)],m,24); o.matrix_basis=Matrix.Translation(P(0,y,12.6))@Matrix.Rotation(-s*math.pi/2,4,'Y')@Matrix.Scale(k*.93,4)@Matrix.Translation(-W(0,0)); 
        if dots:
            for x,yy in((4,-1.6),(6.6,1.4),(3.6,1.8)): ball(P(s*x*k,y+yy*k,14.6),.085*k,dots)
    ball(P(0,y,13.2),(.24*k,.22*k,.27*k),d)
@item('chef.h',HB,A8,'h')
def chef():
    w=M('#fffdf6','felt',bump=.1,sss=.25); b=M('#f1ebdf','felt',bump=.1)
    def f():
        lathe([(9,14.4,14,0),(9.6,15.6,15.2,0),(20.4,16.6,16.2,0),(21.4,16,15.6,0)],b)
        for i in range(8): a=i*math.pi/4+.3; ball(P(10.6*math.sin(a),4.2,10.6*math.cos(a)),(.72,.72,.70),w)
        ball(P(0,-.6),(1.15,1.15,.78),w)
        for i in range(16): a=i*math.pi/8; tube([P(15.7*math.sin(a),10.6,15.3*math.cos(a)),P(16.5*math.sin(a),20,16.1*math.cos(a))],.085,w)
    tilt(f,P(0,20),-4,-6)
@item('captain.h',HB,A8,'h')
def captain():
    w=M('#fdfdfb','felt',bump=.1); n=M('#26345a','felt'); v=M('#141a2c','gloss'); g=M(GOLD,'metal')
    def f():
        lathe([(5.4,3,3,0),(5.6,15,14.6,0),(7.6,20.6,20,0),(10.4,21,20.4,0),(13.6,18.4,18,0),(16,17.6,17.2,0)],w)
        lathe([(14.4,17.4,17,0),(14.8,18.6,18.2,0),(21.6,18.9,18.5,0),(22.2,18,17.6,0)],n,sub=1); tube([P(18.9*math.sin(a),20.4,18.6*math.cos(a)) for a in [-1.3+2.6*i/16 for i in range(17)]],.09,g)
        V=[];F=[]
        for j in range(9):
            for i in range(25): u=-1+i/12; ph=u*1.1; t=j/8; r=18.2+t*8*max(0,(1-abs(u)**2.6))**.6; V.append(P(r*math.sin(ph),21.6+t*3.2*max(0,1-abs(u)**2.2)**.6,r*math.cos(ph)))
        for j in range(8):
            for i in range(24): a=j*25+i; F.append((a,a+1,a+26,a+25))
        mesh(V,F,v,1,solid=.11)
        z=20.4; tube([P(0,10,z),P(0,16.4,z-1)],.075,g); torus(P(0,9.2,z),1.1,.45,g); tube([P(-1.7,11.4,z),P(1.7,11.4,z)],.06,g); tube([P(-3.2,13.8,z-1),P(-1.8,16.2,z-1),P(0,16.8,z-.8),P(1.8,16.2,z-1),P(3.2,13.8,z-1)],.075,g)
    tilt(f,P(0,22),0,-6)
    b=M('#f8f5ee','felt',sheen=.8)
    for i in range(11):
        a=math.radians(-8+196*i/10); x=9.6*math.cos(a); y=34+8.4*math.sin(a); k=.8+.35*math.sin(a) if math.sin(a)>0 else .7; ball(onface(x,min(42.2,y),1.2)+Vector((0,-.02,-.05*math.sin(a))),(.27*k,.24*k,.30*k),b)
    for s in(-1,1): tube([onface(s*.3,34.2,1),onface(s*2.8,34.5,1.3),onface(s*5.6,36,.8)],[.16,.2,.1],b)
def flower(c,r,col,mid,rot=(0,0,0)):
    p=M(col,'felt'); old=set(objs())
    for i in range(5): a=i*2*math.pi/5; ball(c+Vector((r*math.cos(a)/10,0,r*math.sin(a)/10)),(r*.082,r*.05,r*.082),p)
    ball(c+Vector((0,-r*.05,0)),(r*.062,r*.05,r*.062),M(mid,'vinyl')); move([o for o in objs() if o not in old],about(c,rot[0],rot[1],rot[2]))
def strawhat(m,b,y=19.6,br=25,cr=13,h=12.5):
    lathe([(y-h,2,2,0),(y-h+.6,cr*.62,cr*.62,0),(y-h+3,cr*.94,cr*.94,0),(y-3,cr+.8,cr+.6,0),(y,cr+1.4,cr+1.2,0)],m); lathe([(y-1.3,cr,cr,0),(y-1.2,br*.7,br*.68,0),(y-.4,br,br*.94,0),(y+.8,br,br*.94,0),(y+.6,br*.7,br*.68,0),(y+.4,cr,cr,0)],m)
    for r in(.68,.82,.95): torus(P(0,y-1.0+r*r*.5,0),br*r,.32,m,(0,0,0),(1,.95,1))
    lathe([(y-5.6,cr+.3,cr+.1,0),(y-5.3,cr+1.4,cr+1.2,0),(y-1.6,cr+2,cr+1.8,0),(y-1.2,cr+1,cr+.8,0)],b,sub=1)
@item('flowerhat.h',(18,-14,82,50),A8,'h')
def flowerhat():
    def f():
        strawhat(M('#f0cf78','knit',scale=22),M('#ff7aa8','felt'))
        for ps,c1,c2,r in((-38,'#e8456b','#ffd23f',4.2),(-66,'#ffffff','#ffb703',3.4),(-10,'#ff8fc8','#fff3b0',3.2)): a=math.radians(ps); flower(P(15.6*math.sin(a),15.4,15.6*math.cos(a)),r,c1,c2,(0,0,a))
    tilt(f,P(0,20),0,-10)
@item('professor.h',HB,A8,'h')
def professor():
    k=M('#363c5c','felt'); g=M(GOLD,'metal')
    def f():
        lathe([(9,13,13,0),(10,15.4,15,0),(19,17.6,17.2,0),(21,17.4,17,0),(21.6,16.6,16.2,0)],k); box(P(0,7.6,0),(27,2.6,27),k,(0,0,math.pi/4),.11); ball(P(0,6,0),(.2,.2,.1),g)
        tube([P(0,5.8,0),P(9,5.8,5),P(17,6,7),P(18.6,8,7.4),P(18.6,15,7.4)],.07,g); limb([P(18.6,14.4,7.4),P(18.6,17,7.4),P(18.6,20.6,7.4)],[.10,.2,.24],g)
    tilt(f,P(0,21),0,-12)
@item('helmet.h',HB,A8,'h')
def helmet():
    y=M('#ffc91c','vinyl'); d=M('#eaa800','vinyl')
    def f():
        dome(y,22.4,4,18.8,18.4)
        lathe([(20.6,18.6,18.2,0),(21,21.2,21.4,1),(22.6,21.8,22.4,1.6),(23.8,20.6,21,1.2),(24,18,17.6,0)],d); tube([P(0,21.6-16.6*math.sin(q)**.86,17.6*math.cos(q)) for q in [math.pi*i/16 for i in range(17)]],.3,y)
        flat([(1.6,-6),(-3.6,.9),(-.4,.9),(-1.6,6),(3.8,-1.2),(.6,-1.2),(3,-6)],P(0,13.4,19.6),M('#2a1d2e','vinyl'),.14,(-.32,0,0),.04)
    tilt(f,P(0,23),0,-8)
@item('helmet.b',BB,A8,'b')
def helmet_b():
    l=M('#7a4f28','leather'); g=M('#e9d2a6','metal'); strap(lambda t:(2*math.pi*t,69),4.2,.07,l); box(onbody(0,69,1.4),(5.6,4.8,1.6),g,r=.05); c=onbody(.62,71,2.2); box(c,(6,7,3),l,(0,0,.62),.08)
    tube([c+Vector((-.1,-.05,.3)),c+Vector((-.1,-.05,.75))],.14,M('#e2412f','gloss')); tube([c+Vector((.14,.0,.3)),c+Vector((.14,.0,.62))],.10,M('#aeb7c4','metal'))
@item('doctor.h',HB,A8,'h')
def doctor():
    b=M('#56657a','leather'); tube([onhead(2*math.pi*i/32,18.6-1.2*math.cos(2*math.pi*i/32),.4) for i in range(32)],.2,b,True); c=onhead(-.1,16.4,2)
    old=set(objs()); torus(c,5.4,.9,M('#9aa8b8','metal')); ball(c,(.52,.16,.52),M('#eef4fb','gloss')); ball(c+Vector((0,-.14,0)),(.15,.09,.15),M('#4b5866','gloss')); move([o for o in objs() if o not in old],about(c,-.6,0,-.1))
@item('doctor.b',BB,A8,'n')
def doctor_b():
    t=M('#3f4a60','gloss'); s=M('#dfe6ee','metal')
    tube([onbody(-2.4,42,.8),onbody(-1.2,41.4,1.4),onbody(-.66,44,1.6),onbody(-.62,50,1.4),onbody(-.4,56,1.4),onbody(0,59,1.5),onbody(.36,60,1.4)],.17,t); tube([onbody(2.4,42,.8),onbody(1.2,41.4,1.4),onbody(.66,44,1.6),onbody(.6,50,1.4),onbody(.5,55,1.4)],.17,t)
    c=onbody(.42,60.6,1.4); torus(c,3.2,.9,s,(math.pi/2,0,.42)); ball(c,(.3,.14,.3),M('#7f93ab','vinyl'),(0,0,.42)); ball(onbody(.5,55.2,1.6),.17,s)
@item('dj.h',HB,A8,'h')
def dj():
    k=M('#34304a','vinyl'); t=M('#3ef0d0','gloss'); d=M('#1a7f74','vinyl'); tube([P(19*math.cos(q),28-22.4*math.sin(q),0) for q in [math.pi*i/20 for i in range(21)]],.32,k); tube([P(19*math.cos(q),28-25*math.sin(q),0) for q in [math.radians(x) for x in range(35,146,10)]],.1,t)
    for s in(-1,1):
        o=P(s*18.6,30.6,0); ball(o,(.42,.78,.82),k); torus(o+Vector((s*.28,0,0)),4.8,.95,t,(0,math.pi/2,0)); ball(o+Vector((s*.36,0,0)),(.14,.34,.34),d)
@item('twins.h',HB,A8,'h')
def twins():
    a=.62; c=onhead(a,14.6,1.6); old=set(objs()); m=M('#ff4f8b','felt'); d=M('#e0306f','felt'); w=M('#ffffff','vinyl')
    for s in(-1,1):
        o=loft([(0,0,1.6,1.4,0),(0,3,3.6,2.2,0),(0,7.4,5,2.2,0),(0,9,4.2,1.3,0)],m,24); o.matrix_basis=Matrix.Translation(c)@Matrix.Rotation(-s*math.pi/2,4,'Y')@Matrix.Translation(-W(0,0))
        for x,yy in((4.6,-1.6),(6.6,1.6)): ball(c+Vector((s*x/10,-.21,-yy/10)),.085,w)
    ball(c,(.27,.27,.29),d); move([o for o in objs() if o not in old],about(c,-.3,.32,a*.6))
@item('baby.b',(20,34,80,84),A8,'n')
def baby():
    c=M('#f3e2bf','felt'); st=M('#a07a52','leather'); b=M('#9fd8ff','felt'); sk=M('#e3b08a','vinyl',coat=0,sss=.25); ink=M('#1d1416','gloss')
    for s in(-1,1): tube([onbody(s*2.6,43.6,.4),onbody(s*1.5,41.8,.9),onbody(s*.62,44,1),onbody(s*.66,50,1.2),onbody(s*.8,57,1)],.2,st)
    strap(lambda t:(2*math.pi*t,66),3.2,.06,st)
    loft([(50,54.6,8.6,5,12),(50,56,10.6,6.6,12),(50,62,11,7.4,12.4),(50,68,9,6.4,12),(50,71,5.6,4,11)],c)
    H=lambda x,y,z:P(x,51.4+y,14.4+z)
    ball(H(0,0,0),(.86,.82,.82),b)
    for s in(-1,1): ball(H(s*5.8,-6.4,0),(.3,.2,.3),b); ball(H(s*2.4,.8,8.6),(.11,.07,.14),ink); ball(H(s*4.4,2.8,7.4),(.14,.06,.1),M('#ff7a8a','felt')); tube([H(s*7.4,6.2,2),H(s*5.4,4.6,6.4)],[.24,.2],b); ball(H(s*4.8,4.8,7),.2,sk)
    ball(H(0,1,2.6),(.6,.6,.58),sk); tube([H(-1.4,3.4,8.3),H(0,4.1,8.5),H(1.4,3.4,8.3)],.055,M('#7a2434','vinyl')); ball(H(0,-3.4,6.6),(.26,.16,.12),M('#6b3e1f','felt'))
@item('cane',(-10,-10,10,30))
def cane():
    m=M('#a5703c','wood'); tube([W(-7,4),W(-7.2,-3.6),W(0,-5.6),W(1.4,0),W(1.6,12),W(2,24)],[.2,.21,.2,.19,.18,.16],m); ball(W(2,24.6),(.22,.22,.18),M('#4a3426','vinyl'))
@item('spoon',(-7,-24,7,8))
def spoon():
    m=M('#c98b4b','wood'); tube([W(0,5),W(0,-13)],[.15,.12],m); ball(W(0,-16.6),(.42,.2,.56),m); ball(W(0,-16.8,1.7),(.27,.1,.38),M('#8a5a2b','wood'))
@item('diploma',(-7,-16,7,9))
def diploma():
    m=M('#fff6df','vinyl'); r=M('#d7263d','felt'); loft([(0,-13,2.9,2.9,0),(0,-12.6,3.4,3.4,0),(0,5.6,3.4,3.4,0),(0,6,2.9,2.9,0)],m,32); torus(W(0,-13),1.6,.5,M('#d9c79a','vinyl'),(0,0,0)); loft([(0,-6,3.4,3.4,0),(0,-5.8,3.9,3.9,0),(0,-3.4,3.9,3.9,0),(0,-3.2,3.4,3.4,0)],r,32,1); ball(W(0,-4.6,3.8),.2,r)
@item('skate',(36,78,64,106),A8,'')
def skate():
    w=M('#ffffff','vinyl'); p=M('#ff5d9e','vinyl'); g=M('#6b7488','metal'); c=M('#3fe0ff','gloss')
    ball((0,-.25,.66),(.74,.98,.48),w); loft([(50,83.4,4.6,4.8,-3.4),(50,84.4,5.6,5.6,-3.2),(50,90,5.4,5.6,-2.6),(50,94,5,6,-2)],w,28); torus(P(0,84.4,-3.2),5.2,.9,p,(0,0,0)); tube([(-.3,-.98,.98),(.3,-.98,.98)],.07,p); tube([(-.32,-.7,1.14),(.32,-.7,1.14)],.07,p)
    box(Vector((0,-.2,.20)),(8.6,2.6,17),g,r=.08)
    for y in(-.92,-.2,.52):
        for x in(-.42,.42): torus(Vector((x,y,.02)),1.7,.95,c,(0,math.pi/2,0)); ball(Vector((x,y,.02)),(.15,.12,.12),M('#ffffff','vinyl'))
@item('knee',(-8,-6,8,6))
def knee(): ball(W(0,0),(.62,.35,.42),M('#ff5d9e','vinyl')); ball(W(0,0,3),(.36,.16,.22),M('#ffc2da','vinyl'))
if __name__=='__main__': main('rare')

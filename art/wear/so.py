"""pack "outfit": the wardrobe (scarf, sunglasses, hats, badge, capes, bow tie, basket, lantern, rope)"""
import sys; sys.path.insert(0,'/home/user/skyv/art/wear')
from w import *
import sr
from sr import bow,strawhat,lens,flower,limb,HB,BB
from sx import muffs
ITEMS.clear()
for k,c in enumerate(('#2d6cdf','#e94f4f','#ffb703')):
    @item(f'scarf.{k}',BB,A8,'n')
    def scarf(c=c):
        m=M(c,'knit'); w=M('#fffaf0','knit'); n=28
        pts=[P(13.6*math.sin(a),46+1.8*math.cos(a),11.6*math.cos(a)+.4) for a in [2*math.pi*i/n for i in range(n)]]; tube(pts,.33,m,True)
        for i in range(1,n,4): a=2*math.pi*i/n; q=P(13.6*math.sin(a),46+1.8*math.cos(a),11.6*math.cos(a)+.4); o=torus(q,3.15,.55,w,(0,math.pi/2,0)); o.rotation_euler=(0,math.pi/2,math.pi/2+a+math.pi/2)
        L=[onbody(-.42,47,2.4),onbody(-.46,51,2.2),onbody(-.44,56,1.6),onbody(-.42,62,1.5)]; o=tube(L,[.30,.33,.35,.36],m)
        ball(onbody(-.42,46.8,2.6),(.42,.36,.36),m); torus(onbody(-.43,57.6,1.6),3.3,.6,w,(0,0,0)); torus(onbody(-.42,60,1.5),3.4,.5,w,(0,0,0))
        for i in range(5): p=onbody(-.42+(i-2)*.095,62.4,1.8); tube([p,p+Vector((0,0,-.36))],.075,m)
@item('sung.h',HB,A8,'h',sh=.35)
def sung():
    k=M('#1d1a24','gloss',rough=.12); f=M('#33304a','gloss')
    for s in(-1,1):
        c=onface(s*4.9,30.6,1.2); ball(c,(.46,.12,.37),k,(0,0,s*.27)); torus(c,4.5,.55,f,(math.pi/2,0,s*.27),(1,.82,1)); tube([onface(s*8.8,29.6,1),P(s*13.4,29,13.6),P(s*17,29.2,6)],.075,f)
    tube([onface(-1.2,30,1.4),onface(0,29.5,1.6),onface(1.2,30,1.4)],.08,f)
@item('party.h',HB,A8,'h')
def party():
    def f():
        m=M('#a46cf0','vinyl'); y=M('#ffd23f','vinyl'); R=lambda t:9.6*(1-t)+.7*t; lathe([(-8.6,.6,.6,0),(-8,1,1,0),(3,5.4,5.4,0),(14.6,9.9,9.9,0),(15.6,10,10,0),(16,9,9,0)],m)
        for t0 in(0,.5): tube([P((R(t)+.2)*math.sin(a),15.6-23.4*t,(R(t)+.2)*math.cos(a)) for t,a in [(.04+.9*i/40,2*math.pi*(t0+i/40*2)) for i in range(41)]],.1,y)
        torus(P(0,15.4,0),9.8,1,M('#ff8fb8','felt'),(0,0,0))
        for i in range(24): z=1-2*(i+.5)/24; a=i*2.4; r=math.sqrt(1-z*z); ball(P(0,-9.4,0)+Vector((r*math.cos(a),r*math.sin(a),z))*.2,.16,M('#ff5d8f','felt'))
    tilt(f,P(0,16),10,-4)
def crownm(r,h,n,gem,y=16):
    g=M('#ffcf33','metal'); N=n*8; v=[]
    for i in range(N):
        a=2*math.pi*i/N; k=abs(((i/8)%1)-.5)*2; top=h*(.42+.58*k**1.5); fl=1+.10*k
        v+= [P(r*math.sin(a),y,r*math.cos(a)),P(r*fl*math.sin(a),y-top,r*fl*math.cos(a))]
    mesh(v,[(2*i,2*i+1,(2*i+3)%(2*N),(2*i+2)%(2*N)) for i in range(N)],g,2,solid=.16)
    torus(P(0,y-.6,0),r+.3,.9,g,(0,0,0))
    for i in range(n):
        a=2*math.pi*i/n; ball(P(r*1.12*math.sin(a),y-h-.6,r*1.12*math.cos(a)),.17,M('#fff3b0','gloss')); ball(P((r+1)*math.sin(a),y-h*.36,(r+1)*math.cos(a)),(.19,.19,.21),M(gem,'gloss')); b=a+math.pi/n; ball(P((r+.9)*math.sin(b),y-2.4,(r+.9)*math.cos(b)),.12,M('#3fc4e8','gloss'))
@item('crown.h',HB,A8,'h')
def crown():
    def f():
        crownm(11,10.5,6,'#ff5d8f'); w=M('#fffaf3','vinyl'); p=M('#ff5d8f','vinyl'); tube([P(0,15,0),P(0,-3.4,0)],.2,w); tube([P(2.05*math.sin(t*9),14-17*t,2.05*math.cos(t*9)) for t in [i/40 for i in range(41)]],.055,p)
        e=mat('fl','#ffb020',.4,0,0); b=e.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(1,.45,.05,1); b.inputs['Emission Strength'].default_value=.8; loft([(50,-11.6,.2,.2,0),(50,-9,1.1,1.1,0),(50,-6,1.9,1.9,0),(50,-4.4,1.1,1.1,0)],e,20)
    tilt(f,P(0,16),-4,-8)
@item('kcrown.h',HB,A8,'h')
def kcrown(): tilt(lambda:crownm(9,8,5,'#8e5cf0',15.4),P(0,15),9,-8)
@item('sailor.h',HB,A8,'h')
def sailor():
    w=M('#fffaf3','felt',bump=.1); n=M('#24468a','felt')
    def f():
        lathe([(5,3,3,0),(5.4,10,10,0),(8,14.6,14.2,0),(13,15.6,15.2,0),(15,15,14.6,0)],w); lathe([(12.6,15,14.6,0),(13,17.2,16.8,0),(18.6,17.8,17.4,0),(19.4,16.6,16.2,0)],w); lathe([(15.4,17.3,16.9,0),(15.6,17.9,17.5,0),(17.4,18.1,17.7,0),(17.6,17.4,17,0)],n,sub=1); ball(P(0,3.6,0),.34,M('#e63946','felt'))
    tilt(f,P(0,18),-7,-6)
@item('sunhat.h',(18,-14,82,50),A8,'h')
def sunhat():
    def f(): strawhat(M('#f7dd9a','knit',scale=22),M('#4fb7a8','felt')); flower(P(8.6,15.4,14),3.6,'#ffffff','#ffb703',(0,0,.55))
    tilt(f,P(0,20),0,-10)
@item('muffs.h',HB,A8,'h')
def muffsp(): muffs('#ff8fb8','#c94f7c','#ffd0e2')
@item('badge.b',BB,A8,'b')
def badge():
    c=onbody(-.55,50.6,1.2); ball(c,(.66,.14,.66),M('#7a4a9e','felt'),(0,0,-.55)); flat(starpts(6.6),c+Vector((-.09,-.15,0)),M('#ffd23f','metal'),.2,(0,0,-.55),.06)
@item('tie.0',BB,A8,'n')
def tie0(): bow('#d7263d','#9c1428',1.12,M('#fffaf0','vinyl'))
@item('tie.1',BB,A8,'n')
def tie1(): bow('#24468a','#142a5a',1.12,M('#fffaf0','vinyl'))
def cape(colf):
    """cloth hanging from the shoulders behind the body, wrapping a little forwards"""
    nu,nv=48,20; V=[];F={}
    for j in range(nv+1):
        t=j/nv; y=42+44*t; w=12+12.6*t**.8; dd=10.4+6.6*t
        for i in range(nu+1):
            u=-1+2*i/nu; a=math.pi+u*(1.42-.12*t); fold=1+.075*t*math.cos(u*15); V.append(P(-w*fold*math.sin(a)*1.0,y+(.9*math.cos(u*15)*t if j==nv else 0)-1.8*(1-t)*abs(u)*0,dd*fold*math.cos(a)))
    for j in range(nv):
        for i in range(nu): a=j*(nu+1)+i; F.setdefault(colf(i/nu),[]).append((a,a+1,a+nu+2,a+nu+1))
    for c,f in F.items(): mesh(V,f,M(c,'felt'),1,solid=.09)
CB=(16,34,84,92)
RB=['#e63946','#f4853a','#ffd23f','#52b788','#3a86ff','#8e5cf0']
for nm,fn in(('cape',lambda u:'#d3183a'),('rain',lambda u:RB[min(5,int(abs(2*u-1)**.9*6))][:7])):
    # .lo = behind everything (front/side); .b = seen from behind, cut by body and head
    @item(nm+'.lo',CB,[0,45,90,270,315],'')
    def capelo(fn=fn): cape((lambda u,f=fn:f(u)) )
    @item(nm+'.b',CB,[135,180,225],'n')
    def capeb(fn=fn): cape(fn); torus(P(0,43,0),12,1.1,M('#f4c430','vinyl'),(0,0,0),(1,.86,1))
@item('rope.b',BB,A8,'b')
def rope():
    r=M('#dba95c','knit'); d=M('#a8752f','knit'); p=diag(56,.8); C=[onbody(*p(i/60),out=1) for i in range(60)]; tube(C,.17,r,True)
    for i in range(0,60,2): ball(C[i],(.2,.2,.07),d,(0,(.7 if i<15 or i>45 else -.7),0))
    for k in range(4): torus(P(0,59,-14-k*.9),9.6-k*.6-(k%2),1.35,r if k%2 else d,(math.pi/2,0,0),(1,1.1,1))
    tube([P(-2,47,-17.4),P(0,49.6,-18.6),P(0,53,-17)],.3,d)
@item('apples',(-14,-6,14,22))
def apples():
    k=M('#c98b4b','knit'); d=M('#96602c','wood'); tube([W(7.4*math.cos(q),8-10*math.sin(q)) for q in [math.pi*i/14 for i in range(15)]],.12,d)
    for x,y,c in((-4.6,5.8,'#e63946'),(4.4,5.6,'#e63946'),(0,4.6,'#8ac926')): ball(W(x,y),(.39,.39,.37),M(c,'gloss')); tube([W(x,y-3),W(x+.8,y-5)],.05,d)
    loft([(0,7,9.4,6,0),(0,7.6,9.8,6.4,0),(0,12,9,6,0),(0,17.4,7.2,5,0),(0,18.4,5,4,0)],k,36)
    for y,w in((7.6,10),(11,9.5),(14.4,8.7)): torus(W(0,y),w,.75,d,(0,0,0),(1,.66,1))
@item('lantern',(-14,-3,14,25))
def lantern():
    k=M('#4a4260','vinyl'); tube([W(0,0),W(-3,3),W(-3.4,7)],.06,k); tube([W(0,0),W(3,3),W(3.4,7)],.06,k); loft([(0,4.6,1.4,1.4,0),(0,5,2.6,2.6,0),(0,8,5.6,5.6,0),(0,8.6,5,5,0)],k,28)
    g=mat('gl','#ffd23f',.3,0,.2,coat=1); b=g.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(1,.72,.18,1); b.inputs['Emission Strength'].default_value=.75; loft([(0,8,3.8,3.8,0),(0,9.4,4.6,4.6,0),(0,17,4.6,4.6,0),(0,18.4,3.8,3.8,0)],g,28)
    for a in(-2,-.7,.7,2): tube([W(4.9*math.sin(a),8.4,4.9*math.cos(a)),W(4.9*math.sin(a),18.6,4.9*math.cos(a))],.06,k)
    loft([(0,18,5,5,0),(0,18.4,5.8,5.8,0),(0,20.4,5.8,5.8,0),(0,21,5,5,0)],k,28)
if __name__=='__main__': main('outfit')

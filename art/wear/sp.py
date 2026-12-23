"""pack "wear": specials, guard, badges, crate, storm cloud. art/blend.sh art/wear/sp.py [item ...]"""
import sys; sys.path.insert(0,'/home/user/skyv/art/wear')
from w import *
HB=(20,-14,80,42); BB=(26,36,74,84)
def dome(m,y0,top,w,d,off=0,k=2.3):
    """rounded crown from the bottom y0 to top"""
    rows=[]
    for i in range(9):
        a=i/8*math.pi/2; s=math.cos(a)**(2/k); h=math.sin(a)**(2/k); rows.append((y0-(y0-top)*h,max(.4,w*s),max(.4,d*s),off))
    return lathe(rows[::-1],m)
@item('lift',HB,A9,'h')
def lift():
  def b():
    c=M(CREAM,'vinyl'); h=M(HONEY,'vinyl'); br=M('#f2dcae','vinyl')
    dome(c,23,5.4,19,18.6)
    lathe([(21.6,19,18.6,0),(21.9,21.4,21.2,.6),(23.3,22,21.8,.8),(24.4,21,20.8,.6),(24.8,18,18,0)],br)
    for x,r,m in ((0,.40,h),(-7,.17,h),(7,.17,h)):
        k=math.sqrt(1-(x/19)**2); tube([P(x,22.4-16.4*k*math.sin(q)**.86,17.9*k*math.cos(q)) for q in [math.pi*i/16 for i in range(17)]],r,m)
  tilt(b,P(0,23),0,-9)
@item('hat',HB,A9,'h')
def hat():
    f=M('#40324f','felt',rough=.5,sheen=.6); g=M(GOLD,'vinyl')
    def b():
        lathe([(-6.2,8,8,0),(-7,10,10,0),(-5.6,11.2,11.2,0),(4,10.2,10.2,0),(13,10,10,0),(15.4,10.4,10.4,0)],f)
        lathe([(13.8,10,10,0),(13.4,14.5,14.2,0),(14,16.6,16.2,0),(15.4,16.4,16,0),(16,14,14,0),(16,9,9,0)],f)
        lathe([(8.6,10.4,10.4,0),(8.8,11,11,0),(13,10.9,10.9,0),(13.4,10.2,10.2,0)],g,sub=1)
    tilt(b,P(0,16),-8,-9)
def peaked(col,band,visor,wide,top,emblem,puff=0):
    c=M(col); b=M(band); v=M(visor,'gloss')
    if puff: dome(c,22,top,wide,wide-.4,0,2.2)
    else: lathe([(top,2,2,0),(top+.5,12,11.6,0),(top+1.8,wide-1,wide-1.4,0),(top+4,wide,wide-.6,0),(top+6.6,wide-1.6,wide-2,0),(17,18.4,18,0),(22,18,17.6,0)],c)
    lathe([(17.6,18.2,17.8,0),(17.8,18.9,18.5,0),(22.4,18.9,18.5,0),(22.8,18.2,17.8,0)],b,sub=1)
    # visor: a curved tongue out of the band
    V=[];F=[];nu,nv=24,8
    for j in range(nv+1):
        t=j/nv
        for i in range(nu+1):
            u=-1+2*i/nu; ph=u*1.12; r=18.2+t*8.6*max(0,(1-abs(u)**2.6))**.6; V.append(P(r*math.sin(ph),22.2+t*3.4*max(0,1-abs(u)**2.2)**.6,r*math.cos(ph)))
    for j in range(nv):
        for i in range(nu): a=j*(nu+1)+i; F.append((a,a+1,a+nu+2,a+nu+1))
    mesh(V,F,v,1,solid=.11)
    emblem()
@item('gcap',HB,A9,'h')
def gcap(): tilt(gcap0,P(0,23),0,-7)
def gcap0():
    def e():
        ball(P(0,13.4,18.6),(.52,.16,.52),M('#fffaf0','vinyl'),(.1,0,0)); flat(starpts(4.4),P(0,13.4,20.4),M(GOLD,'metal'),.16,(.1,0,0))
    peaked('#3a4676',GOLD,'#161a2e',21.6,6.6,e)
@item('pcap',HB,A9,'h')
def pcap(): tilt(pcap0,P(0,23),0,-7)
def pcap0():
    def e():
        q=.42; box(P(0,12,16.2),(11.4,7.8,2),M('#fffaf0','vinyl'),(-q,0,0),.08); r=M('#a52a1d','vinyl')
        tube([P(-5,9.2,16),P(0,12.6,17.7)],.07,r); tube([P(5,9.2,16),P(0,12.6,17.7)],.07,r)
    peaked('#e2412f','#2b3768','#1a2140',19.4,4,e,1)
@item('sash',BB,A16,'b')
def sash():
    strap(diag(56.5,.88),7,.05,M('#fffaf0','felt',bump=.1)); g=M(HONEY,'vinyl')
    for x in (-7.6,0,7.4):
        y=56.5+.88*x; w,d,o=ringat(y); ph=math.asin(x/w); flat(starpts(3.3),onbody(ph,y,1.1),g,.12,(0,0,ph),.04)
@item('ring',(-10,-4,10,18))
def ring(): torus(W(0,6.6),6.4,1.25,M(GOLD,'metal'))
@item('baton',(-5,-22,5,5))
def baton():
    tube([W(0,2.4),W(0,-9)],[.17,.13],M('#40324f','gloss')); tube([W(0,-8.6),W(0,-19.5)],[.13,.10],M('#fffaf0','vinyl')); ball(W(0,2.4),.24,M(GOLD,'metal')); ball(W(0,-19.6),.15,M('#fffaf0','vinyl'))
@item('collar',(26,34,74,62),A9,'n')
def collar():
    a=M('#fffaf0','felt',bump=.1); b=M(HONEY,'felt',bump=.1); n=14
    for i in range(n):
        ph=(i+.5)/n*2*math.pi; x=15.4*math.sin(ph); z=12.2*math.cos(ph); ball(P(x,46.4+2.2*math.cos(ph),z+.6),(.43,.50,.42),a if i%2 else b,(0,0,ph))
    lathe([(43,11,9,0),(44,13.6,11,0),(46,13.6,11,0),(47,11,9,0)],a)
@item('bag',BB,A16,'b')
def bag():
    l=M('#c98b4b','leather'); d=M('#8a5a2b','leather'); g=M(GOLD,'metal'); strap(diag(56,.95),3.6,.05,d)
    q=.42; c=onbody(q,65,2.6); R=(0,0,q); X=Vector((math.cos(q),math.sin(q),0)); N=Vector((math.sin(q),-math.cos(q),0)); at=lambda x,y,z:c+X*x/10+N*z/10+Vector((0,0,-y/10))
    box(at(1,-6,-.4),(9,7,.9),M('#fffaf0','vinyl'),R,.04); tube([at(-3,-9,.3),at(1,-6.4,.3),at(5,-9,.3)],.05,M('#e2412f','vinyl'))
    box(at(0,0,0),(15.5,11.5,5),l,R,.2); box(at(0,-2.9,.5),(16.2,6,5.4),d,R,.2); box(at(0,.2,3.4),(3,3.2,1),g,R,.06)
@item('vest',BB,A9,'b')
def vest():
    y=M('#e4f23c','vinyl',rough=.5); w=M('#ffffff','vinyl')
    strap(lambda t:(2*math.pi*t,66.4),5.2,.05,y); strap(lambda t:(2*math.pi*t,66.4),1.5,.10,w); g=M(GOLD,'vinyl')
    for s in(-1,1): ball(P(s*9.6,43.8,1),(.42,.46,.16),g,(0,s*.5,0))
@item('lan',BB,A9,'b')
def lan():
    r=M('#e94f4f','vinyl')
    for s in(-1,1): tube([onbody(s*.62,42.4,.6),onbody(s*.55,46,.8),onbody(s*.2+.1,50,.9),onbody(.18,52,1)],.075,r)
    c=onbody(.18,54.6,1.9); wh(c,.2+math.pi/2)
def wh(c,a=0):
    m=M('#dfe5f0','metal'); d=M('#454a5a','vinyl'); old=set(objs())
    ball(c+Vector((.16,0,-.05)),(.36,.24,.36),m); box(c+Vector((-.28,0,.12)),(6.4,3.4,3.4),m,r=.08); box(c+Vector((.02,-.13,.26)),(2,1.6,2.4),d,r=.03)
    move([o for o in objs() if o not in old],about(c,0,a))
@item('whis',(-8,-6,8,6))
def whis(): wh(W(0,0))
# ── badges ──
def badge(col,sym):
    lathe_=lambda rows,m:loft([(0,0,w,w,o) for w,o in rows],m,48,2)
    def disc(r,th,m,front):
        ball(W(0,0,front-th),(r/10,th/10,r/10),m)
    torus(W(0,0),9.3,1.35,M('#fffaf0','vinyl')); disc(9.3,2.6,M(col,'vinyl'),2.4); sym(M('#2a1700','vinyl',rough=.5))
BX=(-13,-13,13,13)
def tb(m,*ps,r=.145): tube([W(x,y,3.2) for x,y in ps],r,m)
@item('sp.bearer',BX)
def b1():
    def s(m):
        tb(m,(0,-5.4),(0,5.4)); flat([(-4.4,-2.4),(0,-7.2),(4.4,-2.4)],W(0,0,3.2),m,.24,bevel=.08); flat([(-4.4,2.4),(0,7.2),(4.4,2.4)],W(0,0,3.2),m,.24,bevel=.08)
    badge(HONEY,s)
@item('sp.acrobat',BX)
def b2():
    def s(m):
        tb(m,(-5.4,0),(5.4,0)); flat([(-2.4,-4.4),(-7.2,0),(-2.4,4.4)],W(0,0,3.2),m,.24,bevel=.08); flat([(2.4,-4.4),(7.2,0),(2.4,4.4)],W(0,0,3.2),m,.24,bevel=.08)
    badge('#ff6fae',s)
@item('sp.conductor',BX)
def b3(): badge('#a77bff',lambda m:flat(starpts(6.8,.48),W(0,.4,3),m,.26,bevel=.07))
@item('sp.circus',BX)
def b4():
    def s(m):
        ball(W(0,0,3),(.24,.14,.24),m)
        for i in range(8): a=i*math.pi/4; tb(m,(3.7*math.cos(a),3.7*math.sin(a)),(6.4*math.cos(a),6.4*math.sin(a)),r=.115)
    badge('#3fc4e8',s)
@item('sp.postman',BX)
def b5():
    def s(m):
        box(W(0,0,2.6),(13,9.4,2.6),M('#fffaf0','vinyl'),r=.1); tb(m,(-5.8,-4),(0,1.2),r=.1); tb(m,(5.8,-4),(0,1.2),r=.1); ball(W(0,1.2,3.2),.1,m)
    badge('#e2412f',s)
# ── in front of a figure ──
@item('crate',(6,46,94,100))
def crate():
    dk=M('#96602c','wood'); w=[M(c,'wood') for c in('#d2954f','#c98a45','#d89c57')]; lt=M('#e7b071','wood'); n=M('#6d7488','metal')
    box(W(50,74,-3),(76,44,8),M('#6d431d','wood'),r=.15)
    for i,y in enumerate((58.4,74,89.6)): box(W(50,y,1),(75,14.6,6),w[i],r=.22)
    x=math.atan2(34,64); box(W(50,74,4.4),(70,7.4,3),lt,(0,-x,0),.16)
    for s in(-1,1):
        box(W(50+s*34.6,74,5.6),(8.6,46.4,4),dk,r=.2)
        for y in(57,74,91): ball(W(50+s*34.6,y,7.6),(.14,.08,.14),n)
@item('cloud',(-13,-12,13,8))
def cloud():
    c=M('#6f6a8c','felt',bump=.1,sheen=.6,sss=.2)
    for x,y,r in((-6.2,-.4,4.3),(-1.8,-3.8,5.2),(3.6,-2.2,4.7),(7,.8,3.4),(0,.6,4),(3.4,1.2,3.4),(-3,1.2,3.6)): ball(W(x,y,0),(r/10,r/12,r/10),c)
    flat([(.8,-4.4),(-3,1.4),(-.4,1.4),(-1.6,6),(3.2,-.6),(.6,-.6),(2.6,-4.4)],W(.6,.8,5),M('#ffd23f','gloss'),.14,bevel=.05)
@item('rain',(-11,3,11,13))
def rain():
    b=M('#8fd0ff','gloss')
    for x,y in((-3.4,6.4),(2,7.6),(7,6)): tube([W(x+.8,y-1.8),W(x,y+1)],[.03,.11],b); ball(W(x-.1,y+1.2),.12,b)
for i,sk in enumerate(SKIN):
    @item(f'grip.{i}',(-9,-8,9,7))
    def grip(sk=sk):
        s=M(sk,'vinyl',coat=.05,sheen=.05,sss=.25)
        ball(W(0,-1.8,-1),(.56,.4,.42),s)
        for k,x in enumerate((-3.7,-1.25,1.25,3.6)): tube([W(x,-3.4,1),W(x*1.02,-1,3.4),W(x*1.02,1.6,3)],[.15,.155,.14],s); ball(W(x*1.02,1.6,3),.143,s)
if __name__=='__main__': main('wear')

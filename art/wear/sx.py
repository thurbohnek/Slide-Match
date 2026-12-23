"""pack "wearx": travellers, umbrella, winter, snowman, Pip, nightcap, bun"""
import sys; sys.path.insert(0,'/home/user/skyv/art/wear')
from w import *
from sp import dome
ITEMS.clear()
HB=(18,-12,82,44); BB=(18,34,82,84)
@item('pack',BB,A16,'b')
def pack():
    l=M('#c98b4b','leather'); d=M('#8a5a2b','leather'); g=M('#f1dcb0','vinyl')
    box(P(0,56.5,-15.5),(30,25,11),l,r=.42); box(P(0,49.5,-16.2),(31,12,12),d,r=.38); box(P(0,62.5,-21.4),(18,9.5,4),d,r=.18); box(P(0,55.6,-22.2),(3.4,4.6,1.6),g,r=.06)
    tube([P(-5,44.4,-14),P(-4,40.4,-14.6),P(4,40.4,-14.6),P(5,44.4,-14)],.13,d)
    for s in(-1,1):
        tube([onbody(s*2.5,43.6,.4),onbody(s*1.5,41.8,.9),onbody(s*.66,43.6,1),onbody(s*.62,50,1),onbody(s*.8,57,1),onbody(s*1.3,63,.8),onbody(s*2.2,65,.6)],.18,d); box(onbody(s*.63,51.4,1.6),(4.4,3.2,2),g,(0,0,s*.63),.05)
for ci,col in enumerate(COLS+[GUARD]):
    if ci==6: continue
    for fr in range(6):
        @item(f'can.{ci}.{fr}',(-34,-6,34,22))
        def can(col=col,fr=fr):
            A=M(col,'vinyl',rough=.45,sheen=.2); B=M('#fffaf0','vinyl',rough=.45,sheen=.2); D=M('#4a3426','vinyl'); n=8; seg=10; rows=14; R0=math.radians(fr*15+22.5)
            for p in range(n):
                v=[];f=[]
                for j in range(rows+1):
                    t=j/rows; an=t*math.radians(82)
                    for i in range(seg+1):
                        u=i/seg; b=math.sin(math.pi*u); ph=R0+(p+u)*2*math.pi/n
                        r=31*math.sin(an)/math.sin(math.radians(82))*(1-.05*b*t); y=16.4*(1-math.cos(an))/(1-math.cos(math.radians(82)))-2.6*b*t**3-1.2*b*math.sin(math.pi*t)
                        v.append(Vector((r*math.sin(ph)/10,-r*math.cos(ph)/10,10-y/10))-Vector((5,0,0))+Vector((0,0,0)))
                for j in range(rows):
                    for i in range(seg): a=j*(seg+1)+i; f.append((a,a+1,a+seg+2,a+seg+1))
                mesh(v,f,A if p%2==0 else B,1,solid=.09)
                ph=R0+p*2*math.pi/n; ball(Vector((-5+3.12*math.sin(ph),-3.12*math.cos(ph),10-1.66)),.12,D)
            tube([W(0,1),W(0,-3.4)],[.16,.11],D)
@item('shaft',(-3,-2,3,42))
def shaft(): tube([W(0,0),W(0,40)],.125,M('#5a4030','vinyl'))
@item('hook',(-9,-2,4,14))
def hook(): tube([W(0,-1),W(0,5),W(-.6,8.6),W(-3.4,9.6),W(-5.4,7.6),W(-5.4,6)],.17,M('#e2412f','gloss'))
@item('bal',(-15,-60,15,4))
def bal():
    r=M('#ff3b5c','gloss',sss=.3); tube([W(0,0),W(-2.6,-10),W(2,-22),W(.6,-30)],.055,M('#f4efe6','vinyl'))
    loft([(.5,-56.6,.6,.6,0),(.5,-56,4,4,0),(.5,-52.6,8.8,8.8,0),(.5,-46.4,11.6,11.6,0),(.5,-40,10,10,0),(.5,-34.6,5.4,5.4,0),(.5,-31.8,1.7,1.7,0)],r,40)
    loft([(.5,-32,1.1,1.1,0),(.5,-30.6,1.2,1.2,0),(.5,-29,2.5,2.5,0),(.5,-28.6,2,2,0)],r,24)
# ── winter ──
@item('beanie',HB,(0,),'h')
def beanie():
    k=M('#f4eee4','knit'); b=M('#e4d8c2','knit'); dome(k,22.6,5.6,18.6,18.2,0,2.25)
    for i in range(26): a=i/26*2*math.pi; tube([P(18.7*math.sin(a),17,18.3*math.cos(a)),P(19.7*math.sin(a),19.6,19.2*math.cos(a)),P(18.7*math.sin(a),22.8,18.3*math.cos(a))],.24,b)
    lathe([(17,18.6,18.2,0),(18,19.4,19,0),(22,19.4,19,0),(23,18.4,18,0)],b)
    for i in range(18):
        a=i/18*2*math.pi; tube([P(18.9*math.sin(a)*math.cos(q)**.89,17-11.2*math.sin(q)**.89,18.5*math.cos(a)*math.cos(q)**.89) for q in [math.radians(x) for x in (0,15,30,45,60,75)]],[.13,.13,.12,.10,.08,.05],k)
for ci,col in enumerate(COLS):
    @item(f'pom.{ci}',(-8,-8,8,8))
    def pom(col=col):
        import random; random.seed(3); m=M(col,'felt',sheen=.8); ball(W(0,0),.47,m)
        for i in range(70):
            z=1-2*(i+.5)/70; a=i*2.39996; r=math.sqrt(1-z*z); v=Vector((r*math.cos(a),r*math.sin(a),z)); ball(W(0,0)+v*.45,random.uniform(.10,.14),m)
def muffs(cup,band,hole):
    import random; random.seed(1); c=M(cup,'felt',sheen=.8); b=M(band,'vinyl'); h=M(hole,'vinyl')
    tube([P(18.6*math.cos(q),28-21.8*math.sin(q),0) for q in [math.pi*i/20 for i in range(21)]],.19,b)
    for s in(-1,1):
        o=P(s*18.2,30.6,0); ball(o,(.34,.62,.62),c); torus(o+Vector((s*.1,0,0)),4.6,2,c,(0,math.pi/2,0)); ball(o+Vector((s*.27,0,0)),(.12,.30,.30),h)
@item('muff',HB,A16,'h')
def muff(): muffs('#f4eee4','#8fa3c8','#c9d6ee')
@item('pip',HB,A16,'h')
def pip():
    a=M('#ff8a2b','knit'); b=M('#3a2f5c','knit'); rows=[]
    n=5; ys=[22,17.6,13.4,9.6,6.8,5.2]
    hw=lambda y:18.8*math.sqrt(max(0,1-((22-y)/17.4)**2.2))
    for i in range(n):
        y0,y1=ys[i],ys[i+1]; lathe([(y1,hw(y1)*.96,hw(y1)*.96,0),(y1+.4,hw(y1)+.3,hw(y1)+.1,0),((y0+y1)/2,hw((y0+y1)/2)+.9,hw((y0+y1)/2)+.7,0),(y0-.4,hw(y0)+.3,hw(y0)+.1,0),(y0,hw(y0)*.96,hw(y0)*.96,0)],a if i%2 else b)
    lathe([(17.8,18.6,18.2,0),(18.4,20,19.6,0),(22.4,20,19.6,0),(23.2,18.6,18.2,0)],b)
    for i in range(16): t=i/16*2*math.pi; ball(P(20*math.sin(t),20.4,19.6*math.cos(t)),.12,a)
    tube([P(0,6.4,0),P(6,1.6,2),P(14,3,4),P(18.6,9,5)],[.5,.42,.30,.2],b); ball(P(19.4,11.4,5.2),.46,a)
@item('night',(18,-6,92,44),(0,),'h')
def night():
    c=M('#5b7fd6','felt'); w=M('#eef3ff','felt'); rows=[(22,18.6),(17,18.2),(12.6,15.6),(9,11.4)]
    loft([(77,20.6,1.2,1.2,3),(74,13.6,3.6,3.6,3),(67.6,7.6,6.6,7,2),(58.6,6.2,10.4,11,1),(53,11.6,16,16,0),(50.6,17,18.5,18,0),(50,22.4,18.4,18,0)],c,40)
    lathe([(18.2,18.4,18,0),(18.8,20,19.6,0),(22.8,20,19.6,0),(23.4,18.4,18,0)],w); ball(P(27.4,23,3),.42,M('#fff6c2','felt'))
    for x,y,z in((-9,13.6,13.4),(-1.4,10.8,13.6),(7.4,12.4,13.4),(17.6,9.6,8.6)): flat(starpts(2.3),P(x,y,z),M('#fff6c2','vinyl'),.12)
@item('bun',(-14,-10,14,10))
def bun():
    c=M('#e79a42','vinyl',rough=.35); loft([(0,-6.6,1,1,0),(0,-6.2,5,5,0),(0,-3.6,9.4,9,0),(0,1,11,10.4,0),(0,4.6,9.4,9,0),(0,5.8,6,6,0)],c)
    for x in(-5,0,5): tube([W(x-1.6,-4.2,7.2-abs(x)*.25),W(x,-1.8,9-abs(x)*.25),W(x+1.6,1.4,9.8-abs(x)*.3)],.09,M('#fbe3b4','vinyl'))
@item('tape',(-6,-6,6,6))
def tape(): box(W(0,0),(8,7,1.2),M('#fff6c2','vinyl'),r=.06); flat(starpts(2.7),W(0,0,1),M(GOLD,'vinyl'),.1)
# ── snowman ──
for half in(0,1):
    for k,sc in enumerate(('#2d6cdf','#e94f4f')):
        @item(f'snow.{half}.{k}',(12,2,88,102))
        def snow(half=half,sc=sc):
            s=M('#ffffff','felt',bump=.35,sss=.5,sheen=.2,scale=14); co=M('#2b2a33','vinyl'); wd=M('#7a5230','wood'); S=M(sc,'knit'); H=M('#40374f','felt'); q=.88 if half else 1
            mid=80-24.5*q; hy=80-45*q; hx=2.4 if half else 0; rb=19.6 if half else 18.6; rm=13.6
            ball(P(0,81.4,0),(rb/10,1.76,(16.2 if half else 17.4)/10),s); ball(P(0,mid,0),(rm/10,1.25,1.2),s); 
            if half: loft([(50,92,16,14,0),(50,95.6,23.4,15,0),(50,97.6,25,15,0),(50,98.6,20,12,0)],s); [ball(P(x,y,z),(.16,.12,.3),M('#a9d4f5','gloss')) for x,y,z in((-15,88,11),(13.4,86,12),(-9.4,mid+7,10))]
            for a,up in((-1,not half),(1,True)):
                x0=a*rm*.86; y0=mid-2; x1=x0+a*14; y1=y0-(11 if up else -7); tube([P(x0,y0,2),P((x0+x1)/2,(y0+y1)/2+1,2),P(x1,y1,3)],[.17,.14,.09],wd); tube([P(x0+a*9,y0+(y1-y0)*.6,2.4),P(x0+a*13.4,y0+(y1-y0)*.6-(4 if up else 2.6),3)],[.1,.06],wd)
            for i in range(3): y=mid-4+i*5; ball(P(.6*half*(i==2),y,12.3-abs(i-1)*.7),(.19,.12,.19),co)
            def hd():
                ball(P(hx,hy,0),(1.18,1.12,1.12),s); nz=limb([P(hx,hy+1,10.4),P(hx+3.4,hy+1.6,15),P(hx+(6.4 if half else 7),hy+(4 if half else 2.4),18)],[.24,.16,.04],M('#ff8a2a','vinyl'))
                for i in range(5): m=(i-2); ball(P(hx+m*1.75,hy+5.6+((m*m*.45-.6) if half else (1.6-m*m*.75)),9.8-abs(m)*.4),(.1,.1,.1),co)
                for a in(-1,1):
                    ball(P(hx+a*6.6,hy+3.4,8.8),(.19,.08,.13),M('#ff9aa8','felt'))
                    if half: tube([P(hx+a*2.2,hy-5.6,10.4),P(hx+a*5.6,hy-4.4,9.9)],.07,co)
                def ha():
                    y=hy-9.4; lathe([(y-10.6,5,5,0),(y-10,6.8,6.8,0),(y,7,7,0),(y+1,6,6,0)],H,(hx,0)); lathe([(y-.6,7,7,0),(y-.2,11,11,0),(y+1.4,11.2,11.2,0),(y+2,8,8,0)],H,(hx,0)); lathe([(y-3.6,6.8,6.8,0),(y-3.4,7.5,7.5,0),(y-.6,7.6,7.6,0),(y-.4,6.8,6.8,0)],S,(hx,0),sub=1)
                tilt(ha,P(hx,hy-9),-16 if half else -7,-7)
            tilt(hd,P(hx,hy+10),8 if half else 0)
            y=(mid+hy)/2+(.6 if half else 1)
            torus(P(hx*.6,y,0),8.8,2.5,S,(0,0,0),(1,1,.95)); limb([P(5,y+1,9),P(7,y+7,12),P(8.4 if half else 7.4,y+13.4,12.6)],[.26,.25,.23],S,.5)
def limb(p,r,m,flat=1):
    o=tube(p,r,m); return o
@item('snoweye',(-6,-4,6,4))
def snoweye():
    for a in(-1,1): ball(W(a*3.9,0),(.22,.14,.25),M('#1d1416','gloss')); ball(W(a*3.9+.7,-.9,2),.07,M('#ffffff','vinyl'))
if __name__=='__main__': main('wearx')

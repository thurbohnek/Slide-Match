"""The figure in 3D (RIG). Use it from any script run by art/blend.sh:
  import sys; sys.path[:0]=['/home/user/skyv/art/lib','/home/user/skyv/art/rig']
  from studio import *; import model as M
  s=reset(48); lights(1,(0,0,6)); r=M.Rig('bear'); r.pose(45); r.color(2); r.skin(1,0)
  r.show('head','face')            # what the camera sees; everything else is invisible to the camera but still shades
  r.holdout('head','face')         # these cut holes in your sprite (for hats, glasses ...)
  h=M.headG(r); o=ball(HQ(x,y,z),...); r.addHead(o)   # your own object, follows the head (addBody: follows the body)
Coordinates: BQ(X,y,Z) body: X sideways from x=50, y = SVG y, Z towards the front (SVG units), axis x=50.
             HQ(X,Y,Z) head: relative to the head centre (50,29), Y down, Z front.
Angle a: 0 front, 90 facing right, 180 back, 270 left. Head yaw = headYaw(a) = a-27 sin a. Head axis at depth -1."""
import sys,math; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
import studio
HY=29
def headYaw(a): return a-27*math.sin(math.radians(a))
def BQ(X,y,Z=0): return Vector((X/10,-Z/10,(100-y)/10))
def HQ(X,Y,Z=0): return Vector((X/10,-Z/10,(100-HY-Y)/10))
RINGS=[(42,11.6,9.0,1),(46,12.6,10.3,1),(50,13.2,11.2,.9),(58,14.2,11.6,.8),(66,15.2,11.3,.8),(70,15.7,10.6,.8)]
ALLCOL=COLS+[GUARD]
def hx(c): return tuple(int(c[i:i+2],16) for i in (1,3,5))
def mul(c,f): return '#%02x%02x%02x'%tuple(max(0,min(255,round(v*f))) for v in hx(c))
def mixc(a,b,k): return '#%02x%02x%02x'%tuple(round(x+(y-x)*k) for x,y in zip(hx(a),hx(b)))
def setcol(m,h):
    b=m.node_tree.nodes['Principled BSDF']; c=lin(h); b.inputs['Base Color'].default_value=c
    b.inputs['Sheen Tint'].default_value=tuple(min(1,.5+.5*x) for x in c[:3])+(1,)
def limbtube(pts,rad,m,n=26,flat=1):
    """smooth tube with round ends through pts (Catmull-Rom), rad per point; as a mesh of rings"""
    P=[Vector(p) for p in pts]; K=len(P)-1; S=[];R=[]
    def cr(a,b,c,d,t): return .5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)
    for i in range(n+1):
        u=i/n*K; k=min(K-1,int(u)); t=u-k; g=lambda L,j:L[max(0,min(K,j))]
        S.append(cr(g(P,k-1),g(P,k),g(P,k+1),g(P,k+2),t)); R.append(cr(g(rad,k-1),g(rad,k),g(rad,k+1),g(rad,k+2),t))
    c0,c1=S[0],S[-1]; t0=(S[1]-S[0]).normalized(); t1=(S[-1]-S[-2]).normalized(); r0,r1=R[0],R[-1]
    cap=[math.radians(x) for x in (86,68,50,32,15)]
    S=[c0-t0*r0*math.sin(a) for a in cap]+S+[c1+t1*r1*math.sin(a) for a in cap[::-1]]
    R=[r0*math.cos(a) for a in cap]+R+[r1*math.cos(a) for a in cap[::-1]]
    v=[];f=[];seg=24;up=Vector((0,-1,0))
    for i,(p,r) in enumerate(zip(S,R)):
        t=(S[min(len(S)-1,i+1)]-S[max(0,i-1)]).normalized(); a=t.cross(up); a=a.normalized() if a.length>1e-4 else Vector((1,0,0)); b=t.cross(a).normalized()
        for j in range(seg): w=2*math.pi*j/seg; v.append(p+a*r*math.cos(w)+b*r*flat*math.sin(w))
    for i in range(len(S)-1):
        for j in range(seg): q=i*seg+j; k=i*seg+(j+1)%seg; f.append((q,k,k+seg,q+seg))
    f.append(tuple(range(seg))[::-1]); f.append(tuple(range((len(S)-1)*seg,len(S)*seg)))
    me=bpy.data.meshes.new('l'); me.from_pydata([tuple(x) for x in v],[],f); me.update(); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); return studio._fin(o,m)
def blob(pts,depth,m,z,rnd=.35):
    """soft triangle/plate: convex 2D outline (HQ X,Y) blown up like a cushion"""
    return None
class Rig:
    def __init__(s,hood='bear',bump=.12):
        s.hood=hood; s.g={}; s.a=0; s.ci=0
        s.F=mat('F',COLS[0],.72,.45,.12,bump,22); s.D=mat('D','#888888',.8,.3,.1); s.P=mat('P','#ffb3c4',.7,.3,.1); s.Lt=mat('Lt','#dddddd',.65,.35,.12)
        s.S=mat('S',SKIN[0],.5,.05,.22); s.H=mat('H',HAIR[0],.42,.12,0); s.Wt=mat('W','#f6f2ea',.42,0,.05,coat=.35); s.Ck=mat('Ck','#ff7a8a',.6,0,.2)
        s.body=bpy.data.objects.new('body',None); s.head=bpy.data.objects.new('head',None)
        for e in (s.body,s.head): bpy.context.collection.objects.link(e)
        s.torso(); s.shell(); s.faces(); s.spin=[]
        getattr(s,'h_'+hood)()
    def _add(s,name,o,par): o.parent=par; s.g.setdefault(name,[]).append(o); return o
    def addHead(s,o,name='x'): return s._add(name,o,s.head)
    def addBody(s,o,name='x'): return s._add(name,o,s.body)
    def torso(s):
        A=lambda o:s._add('body',o,s.body)
        r=[(50,38.4,5,4.4,.6),(50,39.6,8.6,6.9,.8)]+[(50,y,w,d,z) for y,w,d,z in RINGS]+[(50,73.6,14.8,10.2,.6),(50,76.2,11,8,.4),(50,77.6,5,4,.2)]
        A(loft(r,s.F))
        # hem and pocket seam
        A(tube([BQ(15.62*math.sin(t),71.4+1.3*math.cos(t),.8+10.75*math.cos(t)) for t in [2*math.pi*i/28 for i in range(28)]],.085,s.D,True))
        A(ball(BQ(0,65,11.1),(.95,.22,.42),s.F))
        for q in (-1,1):
            s._add('string',limbtube([BQ(q*4.6,43.4,10.0),BQ(q*5.1,47,11.6),BQ(q*5.0,50.6,12.1)],[.075,.075,.075],s.Wt),s.body); s._add('string',ball(BQ(q*5.0,51.4,12.3),.14,s.Wt),s.body)
    def shell(s):
        A=lambda o:s._add('head',o,s.head)
        A(ball(HQ(0,0),(1.74,1.70,1.70),s.F))
        A(tube([HQ(11.7*math.cos(t),2.4+11.2*math.sin(t),12.3) for t in [2*math.pi*i/20 for i in range(20)]],.25,s.F,True))
        # seam over the crown and down the back
        A(tube([HQ(0,-17.02*math.cos(t),-17.02*math.sin(t)) for t in [math.radians(x) for x in range(14,118,8)]],.028,s.D))
    def faces(s):
        A=lambda o:s._add('face',o,s.head); B=lambda o:s._add('hair',o,s.head)
        A(ball(HQ(0,2.6,8.2),(1.17,1.0,1.10),s.S))
        for q in (-1,1): s._add('cheek',ball(HQ(q*7.3,5.7,15.7),(.25,.1,.185),s.Ck,(0,0,q*.5)),s.head)
        for x,y,r in [(-6.7,-4.5,.38),(-2.2,-5.9,.47),(2.9,-5.9,.47),(7.0,-4.4,.36)]: B(ball(HQ(x,y,14.6),(r*1.25,.38,r),s.H,(0,.3*x/7,0)))
    # ── hoods ──
    def h_bear(s):
        for q in (-1,1):
            s.addHead(ball(HQ(q*11.4,-13,0),(.60,.38,.60),s.F,(0,0,q*.35)),'head'); s.addHead(ball(HQ(q*11.7,-12.8,2.9),(.33,.14,.33),s.D,(0,0,q*.35)),'head')
        s.addBody(ball(BQ(0,66,-12),.42,s.F),'body')
    def h_bunny(s):
        for pts,ra in (([(-7.4,-12,-3),(-8.6,-20,-3.6),(-10.2,-28,-4)],[.42,.52,.40]),([(7.4,-12,-3),(9.4,-22,-3.6),(13.6,-27.4,-3.4),(18.6,-24.4,-2.4)],[.42,.52,.48,.36])):
            s.addHead(limbtube([HQ(*p) for p in pts],ra,s.F,flat=.7),'head')
            k=len(pts); s.addHead(limbtube([HQ(p[0],p[1]+(1.2 if i==0 else .3),p[2]+7.2*ra[i]-1.0) for i,p in enumerate(pts)],[x*.52 for x in ra],s.P,flat=.45),'head')
        s.addBody(ball(BQ(0,65,-12.6),.5,s.Wt),'body')
    def cone(s,b,t,rb,rt,m,flat=.6,name='head',grp=None):
        n=6; return s._add(name,limbtube([Vector(b).lerp(Vector(t),i/n) for i in range(n+1)],[rb+(rt-rb)*(i/n)**1.1 for i in range(n+1)],m,flat=flat),grp or s.head)
    def h_cat(s):
        for q in (-1,1):
            s.cone(HQ(q*10.2,-11,-1),HQ(q*14.6,-22,-1.4),.70,.15,s.F); s.cone(HQ(q*10.6,-11.6,2.4),HQ(q*14.0,-19.4,.6),.42,.09,s.P,.35)
        s.addBody(limbtube([BQ(0,68,-10),BQ(0,64,-15),BQ(.6,57,-18),BQ(3,51,-16.4)],[.3,.29,.28,.26],s.F),'body')
    def h_frog(s):
        for q in (-1,1):
            s.addHead(ball(HQ(q*8.6,-15.4,.5),.67,s.F),'head'); s.addHead(ball(HQ(q*8.75,-15.6,3.6),(.46,.40,.46),s.Wt,(0,0,q*.18)),'head')
    def h_dino(s):
        s.sp=[s._add('head',limbtube([Vector((0,0,-.25)),Vector((0,0,.1)),Vector((0,0,.45)),Vector((0,0,.8))],[.44,.40,.29,.15],s.Lt,flat=.75),None) for _ in range(5)]
        for y,r in ((47,1),(55.5,1.1),(64,1)):
            z=-(11.4 if y>50 else 9.6)+.8; s._add('body',s_cone(s,BQ(0,y,z),BQ(0,y-1.5,z-5.4*r),.40,.16),s.body)
    def h_unicorn(s):
        for q in (-1,1):
            s.cone(HQ(q*10.6,-11.6,-1),HQ(q*14,-19.6,-1.2),.48,.12,s.F); s.cone(HQ(q*11,-12,1.4),HQ(q*13.4,-17.6,.2),.28,.07,s.Lt,.35)
        G=mat('G','#ffcf4a',.35,.1,.1,coat=.4); b=HQ(0,-13.4,6.6); t=HQ(0,-30.5,13.6)
        s._add('horn',limbtube([b.lerp(t,i/8) for i in range(9)],[.42-.35*i/8 for i in range(9)],G),s.head)
        ax=(t-b); u=ax.cross(Vector((1,0,0))).normalized(); w=Vector((1,0,0)); G2=mat('G2','#e0a02a',.45,.1,.1)
        s._add('horn',tube([b.lerp(t,.08+.8*i/40)+(w*math.cos(i*.47)+u*math.sin(i*.47))*(.42-.35*(.08+.8*i/40))*1.0 for i in range(41)],.045,G2),s.head)
        for X,Y,Z,r,c in ((-15.2,-8.5,-3,.50,'#ff9ec7'),(-17.4,-.5,-4,.47,'#c9a3ff'),(-16.4,7.4,-4,.42,'#8fe3c8'),(-10,-14.6,-5,.46,'#8fe3c8')): s.addHead(ball(HQ(X,Y,Z),r,mat('m',c,.6,.4,.12)),'head')
        for X,Y,c in ((-2.4,65.4,'#ff9ec7'),(2.4,65.4,'#8fe3c8'),(0,62.4,'#c9a3ff')): s.addBody(ball(BQ(X,Y,-12.6),.34,mat('m',c,.6,.4,.12)),'body')
    # ── state ──
    def color(s,ci):
        c=ALLCOL[ci]; s.ci=ci; setcol(s.F,c); setcol(s.D,mul(c,.68)); setcol(s.Lt,mixc(c,'#ffffff',.55))
    def skin(s,k,h,haircol=None): setcol(s.S,SKIN[k]); setcol(s.H,haircol or HAIR[h])
    def pose(s,a):
        s.a=a; r=math.radians(a); y=headYaw(a); s.body.rotation_euler=(0,0,r); s.head.rotation_euler=(0,0,math.radians(y)); s.head.location=(-.1*math.sin(r),.1*math.cos(r),0)
        if s.hood=='dino':
            # the crest is a fan seen from the front and back, a ridge down the neck from the side
            w=abs(math.sin(r)); m=math.sin(r)<0
            FR=((-154,.78),(-122,.95),(-90,1.12),(-58,.95),(-26,.78)); SD=((-214,.8),(-187,1),(-158,1.12),(-129,1.15),(-100,.95)); c=Vector((-.1*math.sin(r),.1*math.cos(r)+.25,7.1))
            for o,f,d in zip(s.sp,FR,SD):
                an=f[0]+(d[0]-f[0])*w; k=f[1]+(d[1]-f[1])*w
                if m: an=180-an
                t=math.radians(an); dr=Vector((math.cos(t),0,-math.sin(t))); o.location=c+dr*1.66; o.rotation_euler=(0,math.atan2(dr.x,dr.z),0); o.scale=(k,k,k)
        bpy.context.view_layer.update()
    def show(s,*names):
        for n,L in s.g.items():
            for o in L: o.is_holdout=False; o.visible_camera=n in names
    def holdout(s,*names):
        for n in names:
            for o in s.g.get(n,[]): o.is_holdout=True; o.visible_camera=True
    def hide(s,*names,on=True):
        for n in names:
            for o in s.g.get(n,[]): o.hide_render=on
def s_cone(s,b,t,rb,rt):
    n=5; return limbtube([Vector(b).lerp(Vector(t),i/n) for i in range(n+1)],[rb+(rt-rb)*i/n for i in range(n+1)],s.Lt,flat=.8)
def cam(x0,y0,x1,y1,ppu):
    for o in [o for o in bpy.data.objects if o.type=='CAMERA']: bpy.data.objects.remove(o)
    return camera(x0,y0,x1,y1,ppu)

"""Toy landscapes for Slide & Match. World: X right, Y away from the camera, Z up. A house is ~3 units high."""
import sys,math,random; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
import studio
M={}; SPH={}
_C=[(x,y,z) for x in(-.5,.5) for y in(-.5,.5) for z in(-.5,.5)]; _F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
def _add(me,c,rot=(0,0,0),s=(1,1,1)):
    o=bpy.data.objects.new('o',me); o.location=c; o.rotation_euler=rot; o.scale=s; bpy.context.collection.objects.link(o); return o
def ball(c,r,mt,rot=(0,0,0)):
    """shared sphere mesh per material: thousands of balls stay cheap"""
    if mt.name not in SPH:
        S_,R_=40,20; v=[(0,0,1)]+[(math.sin(math.pi*j/R_)*math.cos(2*math.pi*i/S_),math.sin(math.pi*j/R_)*math.sin(2*math.pi*i/S_),math.cos(math.pi*j/R_)) for j in range(1,R_) for i in range(S_)]+[(0,0,-1)]; n=len(v)-1
        f=[(0,1+i,1+(i+1)%S_) for i in range(S_)]+[(1+j*S_+i,1+(j+1)*S_+i,1+(j+1)*S_+(i+1)%S_,1+j*S_+(i+1)%S_) for j in range(R_-2) for i in range(S_)]+[(n,n-S_+(i+1)%S_,n-S_+i) for i in range(S_)]
        me=bpy.data.meshes.new('b'); me.from_pydata(v,[],f); me.update(); me.materials.append(mt)
        for q in me.polygons: q.use_smooth=True
        SPH[mt.name]=me
    return _add(SPH[mt.name],c,rot,(r,r,r) if not hasattr(r,'__len__') else r)
def m(c,rough=.75,sheen=.3,bump=0,scale=28,coat=0,emit=0,ecol=None,sss=.04):
    k=(c,rough,sheen,bump,scale,coat,emit,ecol)
    if k not in M:
        q=mat('w%d'%len(M),c,rough,sheen,sss,bump,scale,coat)
        if emit: b=q.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin(ecol or c); b.inputs['Emission Strength'].default_value=emit
        M[k]=q
    return M[k]
def start(w,h,samples=48,sun=(1,.93,.82),sunk=2.5,amb=(.74,.85,1),ambk=.7,cam=(0,-26,7.2),look=(0,8,2.6),lens=32,night=False):
    M.clear(); SPH.clear(); s=reset(samples); s.render.resolution_x=w; s.render.resolution_y=h
    b=s.world.node_tree.nodes.get('Background'); b.inputs[0].default_value=(*amb,1); b.inputs[1].default_value=ambk
    l=bpy.data.lights.new('sun','SUN'); l.energy=sunk; l.angle=.30; l.color=sun; o=bpy.data.objects.new('sun',l); bpy.context.collection.objects.link(o)
    o.rotation_euler=Vector((.62,.55,-.80)).to_track_quat('-Z','Y').to_euler()
    l=bpy.data.lights.new('fill','SUN'); l.energy=sunk*.16; l.angle=1; l.color=(.75,.83,1); o=bpy.data.objects.new('fill',l); bpy.context.collection.objects.link(o)
    o.rotation_euler=Vector((-.9,.5,-.4)).to_track_quat('-Z','Y').to_euler()
    c=bpy.data.cameras.new('c'); c.lens=lens; c.clip_end=600; o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o)
    o.location=cam; o.rotation_euler=(Vector(look)-Vector(cam)).to_track_quat('-Z','Y').to_euler(); s.camera=o
    return s
def sm(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t)
def height(k,seed=0,flat=5):
    """rolling hills: nearly flat in front, higher further away"""
    def h(x,y):
        f=sm(flat-6,flat+26,y)
        return k*f*(1.9*math.sin(x*.115+seed)+1.3*math.sin(x*.21+seed*2.1+y*.09)+1.2*math.sin(y*.17+seed)+2.2)+.18*math.sin(x*.5+seed)*math.cos(y*.4)
    return h
def ground(h,c,x=70,y0=-27,y1=80,n=150,bump=.35,c2=None):
    v=[];f=[];ny=110
    for j in range(ny):
        yy=y0+(y1-y0)*(j/(ny-1))**1.5
        for i in range(n): xx=-x+2*x*i/(n-1); v.append((xx,yy,h(xx,yy)))
    for j in range(ny-1):
        for i in range(n-1): a=j*n+i; f.append((a,a+1,a+1+n,a+n))
    me=bpy.data.meshes.new('g'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(o)
    q=m(c,.95,.5,bump,5); studio._fin(o,q)
    if c2:
        n_=q.node_tree.nodes; L=q.node_tree.links; t=n_.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=.16; t.inputs['Detail'].default_value=1
        r=n_.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.42; r.color_ramp.elements[1].position=.60; r.color_ramp.elements[0].color=lin(c); r.color_ramp.elements[1].color=lin(c2)
        tc=n_.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'],t.inputs['Vector']); L.new(t.outputs[0],r.inputs[0]); L.new(r.outputs[0],n_['Principled BSDF'].inputs['Base Color'])
    return o
def box(c,s,mt,bev=.12,rot=0,taper=1):
    me=bpy.data.meshes.new('c'); me.from_pydata(_C,[],_F); me.update(); o=_add(me,c)
    if taper!=1:
        for v in o.data.vertices:
            if v.co.z>0: v.co.x*=taper; v.co.y*=taper
    for v in o.data.vertices: v.co=Vector((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
    o.rotation_euler=(0,0,rot); studio._fin(o,mt); b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(s)*.49); b.segments=5; b.limit_method='NONE'; return o
def cone(c,r1,r2,h,mt,seg=40,bev=.12,rot=0,sm_=True):
    v=[(r*math.cos(2*math.pi*i/seg+math.pi/seg),r*math.sin(2*math.pi*i/seg+math.pi/seg),z) for r,z in((r1,-h/2),(r2,h/2)) for i in range(seg)]
    me=bpy.data.meshes.new('k'); me.from_pydata(v,[],[(i,(i+1)%seg,seg+(i+1)%seg,seg+i) for i in range(seg)]+[tuple(range(seg))[::-1],tuple(range(seg,2*seg))]); me.update(); o=_add(me,(c[0],c[1],c[2]+h/2),(0,0,rot))
    studio._fin(o,mt); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; b.limit_method='ANGLE'; b.angle_limit=.6
    o.data.set_sharp_from_angle(angle=.7) if seg>8 else None
    return o
def roof(x,y,z,w,d,h,mt,rot=0):
    """gable roof as a puffy prism, ridge along Y (gable faces the camera)"""
    a=w/2;b=d/2; v=[(-a,-b,0),(a,-b,0),(0,-b,h),(-a,b,0),(a,b,0),(0,b,h)]; f=[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)]
    me=bpy.data.meshes.new('r'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('r',me); bpy.context.collection.objects.link(o); studio._fin(o,mt)
    q=o.modifiers.new('b','BEVEL'); q.width=.2; q.segments=5; q.limit_method='NONE'; o.location=(x,y,z); o.rotation_euler=(0,0,rot); return o
NIGHT=[False]
def win(x,y,z,w,h,rot=0,cx=0,cy=0):
    p=Vector((x,y,z)); fr=box(p,(w+.16,.14,h+.16),m('#fff6e6',.6),.06,rot)
    g=m('#ffd98a',.4,0,emit=2.4,ecol='#ffbf52') if NIGHT[0] else m('#8fd3f2',.15,0,coat=1)
    d=Vector((math.sin(rot)*.07,-math.cos(rot)*.07,0)); box(p+d,(w,.1,h),g,.05,rot)
def house(x,y,h,w=2.4,hh=2.2,rc='#e8556e',wc='#ffe9c9',rot=0,door='#8a5a3b',chim=True,d=2.2,tall=1):
    z=h(x,y)-.3; R=lambda a,b:(x+a*math.cos(rot)-b*math.sin(rot),y+a*math.sin(rot)+b*math.cos(rot))
    H=hh*tall+.3; box((x,y,z+H/2),(w,d,H),m(wc,.8),.22,rot); roof(x,y,z+H-.08,w+.7,d+.6,w*.72,m(rc,.7,bump=.15),rot)
    f=-d/2-.02; p=R(0,f); box((p[0],p[1],z+.3+.5),(.62,.14,1.0),m(door,.6),.1,rot); p2=R(.18,f-.1); ball((p2[0],p2[1],z+.8),.05,m('#ffd257',.3,0))
    for k in range(int(tall+.01)):
        for s in(-1,1):
            q=R(s*w*.29,f); win(q[0],q[1],z+.3+1.45+k*1.5-(0 if tall>1 else .25),.42,.5,rot)
    q=R(0,f+.02); ball((q[0],q[1]-.12,z+H+w*.26),(.24,.09,.24),m('#ffd98a',.4,0,emit=2.4,ecol='#ffbf52') if NIGHT[0] else m('#8fd3f2',.2,0,coat=1))
    if chim: q=R(w*.28,.2); box((q[0],q[1],z+H+w*.55),(.36,.36,.9),m('#c98a6a',.8),.08,rot)
def tower(x,y,h,r=.9,H=5,rc='#7c5bd0',wc='#f6e3f2',flag='#ef476f'):
    z=h(x,y)-.3; cone((x,y,z),r,r*.94,H,m(wc,.8)); cone((x,y,z+H-.1),r*1.32,.06,r*2.6,m(rc,.65)); cone((x,y,z+H-.22),r*1.1,r*1.1,.3,m('#fff6e6',.7))
    for k in range(2): win(x,y-r*1.0,z+H*(.45+.3*k),.32,.5)
    if flag: Z=z+H+r*2.45; tube([(x,y,Z-.2),(x,y,Z+1)],.04,m('#fff6e6')); box((x+.4,y,Z+.75),(.7,.06,.42),m(flag),.03)
def tree(x,y,h,s=1,c='#4fb765',tr='#9a6a45',dots=None):
    z=h(x,y)-.15; tube([(x,y,z),(x+.04*s,y,z+1.1*s)],.17*s,m(tr)); g=m(c,.9,.6,.5,9); rnd=random.Random(int(x*31+y*17))
    P=[(0,0,1.9,.95),(-.62,-.1,1.45,.66),(.64,-.05,1.5,.68),(.05,-.5,1.35,.62),(-.15,.1,2.45,.62)]
    for a,b,k,r in P: ball((x+a*s,y+b*s,z+k*s),r*s,g)
    if dots:
        for i in range(9): a=rnd.uniform(-1.1,1.1); k=rnd.uniform(1.15,2.6); ball((x+a*.85*s,y-.95*s*math.sqrt(max(.1,1-(a/1.35)**2-((k-1.8)/1.4)**2)),z+k*s),.14*s,m(dots,.35,.1,coat=.5))
def pine(x,y,h,s=1,c='#2f9a78',snow=False):
    z=h(x,y)-.15; tube([(x,y,z),(x,y,z+.7*s)],.15*s,m('#9a6a45')); g=m(c,.9,.5,.4,8)
    for i,(r,k) in enumerate([(1.05,.5),(.82,1.2),(.56,1.85)]):
        cone((x,y,z+k*s),r*s,.10*s,1.15*s,g,bev=.13*s)
        if snow: cone((x,y,z+(k+.42)*s),r*s*.66,.08*s,.80*s,m('#ffffff',.8,.6),bev=.1*s)
def bush(x,y,h,s=1,c='#5fc274',dots=None):
    z=h(x,y); g=m(c,.9,.6,.5,9)
    for a,b,k,r in [(0,0,.35,.62),(-.6,.05,.22,.45),(.6,0,.25,.48),(.2,-.35,.18,.4)]: ball((x+a*s,y+b*s,z+k*s),r*s,g)
    if dots:
        for a,k in [(-.5,.5),(0,.85),(.45,.55),(.2,.4),(-.15,.45)]: ball((x+a*s,y-.55*s,z+k*s),.12*s,m(dots,.5))
def flower(x,y,h,c,s=1):
    z=h(x,y); tube([(x,y,z-.1),(x,y,z+.5*s)],.035*s,m('#3f9a52'))
    for i in range(6): a=i*math.pi/3; ball((x+.15*s*math.cos(a),y-.02,z+.55*s+.15*s*math.sin(a)),(.12*s,.06*s,.12*s),m(c,.6))
    ball((x,y-.06*s,z+.55*s),.09*s,m('#ffd257' if c!='#ffc43d' else '#a8602a',.6))
def flowers(h,n,x0,x1,y0,y1,cols,seed=1,s=1,skip=None):
    r=random.Random(seed)
    for i in range(n):
        x=r.uniform(x0,x1);y=r.uniform(y0,y1)
        if skip and skip(x,y): continue
        flower(x,y,h,r.choice(cols),s*r.uniform(.8,1.25))
def tent(x,y,h,r=3,H=2.2,c1='#ef476f',c2='#fff3e0',n=16):
    z=h(x,y)-.2
    def ring(r1,r2,z0,z1):
        for i in range(n):
            a0=2*math.pi*i/n;a1=2*math.pi*(i+1)/n; v=[];K=6
            for k in range(K+1):
                t=k/K; rr=r1+(r2-r1)*t; zz=z0+(z1-z0)*(t**1.35)
                for j in range(5): a=a0+(a1-a0)*j/4; q=rr*(1+.035*math.sin(math.pi*j/4)); v.append((x+q*math.cos(a),y+q*math.sin(a),zz))
            f=[(k*5+j,k*5+j+1,(k+1)*5+j+1,(k+1)*5+j) for k in range(K) for j in range(4)]
            me=bpy.data.meshes.new('t'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('t',me); bpy.context.collection.objects.link(o); studio._fin(o,m(c1 if i%2 else c2,.7,.4))
    ring(r,r,z,z+H); ring(r*1.12,.1,z+H-.1,z+H+r*.95)
    for i in range(n): a=2*math.pi*(i+.5)/n; ball((x+r*1.1*math.cos(a),y+r*1.1*math.sin(a),z+H-.12),(r*.2,r*.2,.2),m(c2 if i%2 else c1,.7))
    Z=z+H+r*.9; tube([(x,y,Z-.2),(x,y,Z+1.2)],.05,m('#fff6e6')); box((x+.48,y,Z+.9),(.85,.07,.5),m('#ffc43d'),.03); ball((x,y,Z+1.25),.12,m('#ffc43d',.3,0))
def wheel(x,y,h,R=3.2,cols=COLS):
    z=h(x,y)+R+.9; w=m('#fff3e0',.5)
    for s in(-1,1): tube([(x+s*R*.6,y+.3,z-R-1.2),(x,y+.3,z)],.14,m('#9a5cf0'))
    for dy in(-.25,.25): tube([(x+R*math.cos(a),y+dy,z+R*math.sin(a)) for a in [2*math.pi*i/24 for i in range(24)]],.1,w,True)
    for i in range(8):
        a=math.pi*i/4+.2; p=(x+R*math.cos(a),y,z+R*math.sin(a)); tube([(x,y,z),p],.055,w)
        ball((p[0],y-.1,p[2]-.45),(.44,.4,.36),m(cols[i%6],.45,.2,coat=.4)); cone((p[0],y-.1,p[2]-.28),.5,.05,.36,m('#fff6e6',.6),bev=.05)
    ball((x,y-.1,z),.35,m('#ffc43d',.4))
def fence(x0,x1,y,h,c='#fff6e6',st=.8):
    n=int((x1-x0)/st)
    for i in range(n+1):
        x=x0+i*st; z=h(x,y); box((x,y,z+.38),(.2,.12,.95),m(c,.7),.08)
    for k in(.28,.6): tube([(x0+(x1-x0)*i/12,y+.06,h(x0+(x1-x0)*i/12,y)+k) for i in range(13)],.055,m(c,.7))
def lamp(x,y,h,s=1):
    z=h(x,y)-.1; tube([(x,y,z),(x,y,z+2.6*s)],.08*s,m('#4a3560',.5)); cone((x,y,z),.24*s,.14*s,.3*s,m('#4a3560',.5))
    ball((x,y,z+2.85*s),.32*s,m('#ffe3a0',.4,0,emit=5 if NIGHT[0] else .5,ecol='#ffc860')); cone((x,y,z+3.05*s),.36*s,.05,.3*s,m('#4a3560',.5),bev=.05)
def cloud(x,y,z,s=1,c='#ffffff'):
    g=m(c,1,.4,emit=.12)
    for a,b,k,r in [(0,0,.2,1),(-1.15,.1,-.08,.72),(1.15,.1,-.05,.78),(.45,-.2,.55,.72),(-.55,-.1,.45,.62),(2.0,.1,-.25,.46),(-1.9,.1,-.28,.44)]: ball((x+a*s,y+b*s,z+k*s),(r*s,r*s*.8,r*s*.82),g)
def path(h,pts,r,c='#f6ddb0',flat=.06,mt=None):
    """a soft strip lying on the ground: pts (x,y)"""
    v=[];f=[];n=len(pts);K=9
    P=[]
    for i in range((n-1)*8+1):
        t=i/8;k=min(n-2,int(t));u=t-k; p0=pts[max(0,k-1)];p1=pts[k];p2=pts[k+1];p3=pts[min(n-1,k+2)]
        P.append([.5*(2*p1[j]+(p2[j]-p0[j])*u+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*u*u+(3*p1[j]-p0[j]-3*p2[j]+p3[j])*u**3) for j in(0,1)])
    for i,p in enumerate(P):
        a=P[max(0,i-1)];b=P[min(len(P)-1,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy) or 1; nx,ny=-dy/L,dx/L
        for j in range(K):
            t=(j/(K-1)-.5)*2; q=(p[0]+nx*r*t,p[1]+ny*r*t); v.append((q[0],q[1],h(*q)+flat*(1-t**4)*1.6-.02))
    for i in range(len(P)-1):
        for j in range(K-1): a=i*K+j; f.append((a,a+1,a+1+K,a+K))
    me=bpy.data.meshes.new('p'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('p',me); bpy.context.collection.objects.link(o); return studio._fin(o,mt or m(c,.95,.4,.3,6))

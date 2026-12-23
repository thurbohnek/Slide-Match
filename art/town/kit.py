"""Town kit: toy building blocks. Coordinates in SVG units: x right, u up, d towards the camera; (0,0,0) = the building's
anchor (middle of its base line). Camera looks 15 degrees down (orthographic), so a ground circle becomes a flat ellipse."""
import sys,math,os,random
sys.path.insert(0,'/home/user/skyv/art/lib')
import studio as st
from studio import bpy,Vector,lin,COLS
PITCH=math.radians(15); RAW='/home/user/skyv/art/town/raw/'
R0,Y0,G0,B0,P0,O0=COLS
EMIT=[]; CACHE={}; CATCH=[]
def V(x,u,d=0): return Vector((x/10,-d/10,u/10))
def hx(h): return h if len(h)==7 else '#'+''.join(c*2 for c in h[1:])
def M(hexc,rough=.62,bump=.12,sheen=.25,sss=.08,coat=.0,metal=0,scale=18):
    hexc=hx(hexc); k=(hexc,rough,bump,sheen,coat,metal,scale)
    if k not in CACHE: CACHE[k]=st.mat('m',hexc,rough,sheen,sss,bump,scale,coat,metal)
    return CACHE[k]
def gloss(h): return M(h,.28,0,0,.05,.5)
def wood(h='#b5773f'): return M(h,.6,.35,.1,.03,0,0,9)
def stone(h='#aab3c4'): return M(h,.8,.5,.05,.02,0,0,7)
def gold(): return M('#ffc93c',.25,0,0,0,.4,.55)
def metal(h='#c8d2e2'): return M(h,.25,0,0,0,.3,.6)
def E(day='#fff2c0',glow='#ffb84a',s=4.0,rough=.3):
    """A surface that lights up at night."""
    day=hx(day); glow=hx(glow); k=('E',day,glow,s)
    if k not in CACHE:
        m=st.mat('e',day,rough,0,0,0,1,.3); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin(glow); b.inputs['Emission Strength'].default_value=0
        EMIT.append((b,s)); CACHE[k]=m
    return CACHE[k]
def WIN(): return E('#bfe2f4','#ff9c30',2.1)
def BULB(c='#fff0b0',g='#ffc860',s=9): return E(c,g,s)
def _obj(me,m,name='o'):
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    for q in (m if isinstance(m,(list,tuple)) else [m]): me.materials.append(q)
    for p in me.polygons: p.use_smooth=True
    return o
def box(x,u,d,w,h,dep,m,r=2,rot=(0,0,0),taper=1):
    """x middle, u bottom, d middle depth."""
    a,b,c=w/20,dep/20,h/20; T=taper
    v=[(-a,-b,-c),(a,-b,-c),(a,b,-c),(-a,b,-c),(-a*T,-b*T,c),(a*T,-b*T,c),(a*T,b*T,c),(-a*T,b*T,c)]
    f=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    me=bpy.data.meshes.new('b'); me.from_pydata(v,[],f); me.update(); o=_obj(me,m); o.location=V(x,u+h/2,d); o.rotation_euler=[math.radians(q) for q in rot]
    q=o.modifiers.new('b','BEVEL'); q.width=min(r,w*.49,h*.49,dep*.49)/10; q.segments=4; q.harden_normals=True; q.limit_method='NONE'; return o
def prism(x,u,d,w,h,dep,m,r=2):
    """gable: triangle facing the camera"""
    a,b=w/20,dep/20; v=[(-a,-b,0),(a,-b,0),(0,-b,h/10),(-a,b,0),(a,b,0),(0,b,h/10)]; f=[(0,1,2),(5,4,3),(1,0,3,4),(2,1,4,5),(0,2,5,3)]
    me=bpy.data.meshes.new('p'); me.from_pydata(v,[],f); me.update(); o=_obj(me,m); o.location=V(x,u,d)
    q=o.modifiers.new('b','BEVEL'); q.width=r/10; q.segments=4; q.harden_normals=True; return o
def lathe(x,u,d,prof,m,seg=48,n=0,sx=1,sd=1,rot=(0,0,0),off=0,open_=False):
    """prof [(r,up)] bottom to top; m = material, or list with n stripes"""
    v=[];f=[];mi=[]
    for r,z in prof:
        for i in range(seg):
            a=2*math.pi*(i+off)/seg; v.append((r*sx*math.cos(a)/10,r*sd*math.sin(a)/10,z/10))
    for k in range(len(prof)-1):
        for i in range(seg): a=k*seg+i;b=k*seg+(i+1)%seg; f.append((a,b,b+seg,a+seg)); mi.append((i*n//seg)%len(m) if n else 0)
    if not open_: f.append(tuple(range(seg))[::-1]); f.append(tuple(range((len(prof)-1)*seg,len(prof)*seg))); mi+=[0,0]
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.update(); o=_obj(me,m); o.location=V(x,u,d); o.rotation_euler=[math.radians(q) for q in rot]
    for p,q in zip(me.polygons,mi): p.material_index=q
    return o
def rnd(r,h,b=1.5,r2=None,k=4):
    r2=r if r2 is None else r2; b=min(b,h*.49,r*.95,r2*.95); P=[]
    for i in range(k+1): a=math.pi/2*i/k; P.append((r-b+b*math.sin(a),b-b*math.cos(a)))
    for i in range(k+1): a=math.pi/2*i/k; P.append((r2-b+b*math.cos(a),h-b+b*math.sin(a)))
    return [(max(.01,P[0][0]-.0),0)]+P
def cyl(x,u,d,r,h,m,b=1.5,r2=None,seg=40,rot=(0,0,0),n=0,sx=1,sd=1): return lathe(x,u,d,rnd(r,h,b,r2),m,seg,n,sx,sd,rot)
def dome(x,u,d,r,h,m,seg=48,n=0,curve=1.0,sx=1,sd=1,tip=.3):
    P=[(r*.96,-1),(r,0)]+[(max(tip,r*math.cos(math.pi/2*(i/10)**curve)),h*math.sin(math.pi/2*(i/10))) for i in range(1,11)]
    return lathe(x,u,d,P,m,seg,n,sx,sd)
def tent(x,u,d,r,h,m,seg=48,n=0,sag=.12,tip=.6):
    P=[(r*.97,-1.2),(r,0)]
    for i in range(1,11): k=i/10; P.append((max(tip,r*(1-k)-r*sag*math.sin(math.pi*k)),h*k))
    return lathe(x,u,d,P,m,seg,n)
def ball(x,u,d,r,m,rot=(0,0,0)):
    r=(r,r,r) if not hasattr(r,'__len__') else r      # (x, u, d) radii
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,location=V(x,u,d)); o=bpy.context.object
    o.scale=(r[0]/10,r[2]/10,r[1]/10); o.rotation_euler=[math.radians(q) for q in rot]; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    return o
def tube(pts,r,m,cyc=False,res=8,poly=False):
    P=[V(*p) for p in pts]; R=[q/10 for q in r] if hasattr(r,'__len__') else r/10
    if poly:
        c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=5; c.use_fill_caps=True; s=c.splines.new('POLY'); s.points.add(len(P)-1)
        for i,p in enumerate(P): s.points[i].co=(*p,1); s.points[i].radius=R[i] if hasattr(R,'__len__') else R
        s.use_cyclic_u=cyc; o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
    return st.tube(P,R,m,cyc,res)
def pole(x,u0,u1,m,r=2,d=0,x1=None,d1=None): return tube([(x,u0,d),(x if x1 is None else x1,u1,d if d1 is None else d1)],r,m,poly=True)
def ring(x,u,d,R,r,m,flat=True,sx=1):
    return tube([(x+R*sx*math.cos(a),u if flat else u+R*math.sin(a),d+R*math.sin(a) if flat else d) for a in [2*math.pi*i/48 for i in range(48)]],r,m,cyc=True,poly=True)
def scallops(x,u,d,R,n,w,h,mats,th=1.6,front=False):
    for i in range(n):
        a=2*math.pi*(i+.5)/n
        if front and math.sin(a)>.35: continue
        o=ball(x+R*math.cos(a),u,d-R*math.sin(a),(w,h,th),mats[i%len(mats)]); o.rotation_euler=(0,0,a+math.pi/2)
def arc(x0,x1,u,sag,n,d=0,d1=None):
    d1=d if d1 is None else d1
    return [(x0+(x1-x0)*i/n,u-sag*math.sin(math.pi*i/n),d+(d1-d)*i/n) for i in range(n+1)]
def lights_on(x0,x1,u,sag,n,d=0,col=None,r=1.9,d1=None):
    tube(arc(x0,x1,u,sag,16,d,d1),.45,M('#5b4668'),poly=True)
    for i,(x,z,q) in enumerate(arc(x0,x1,u,sag,n,d,d1)[1:-1]):
        c=(col or ['#fff0b0'])[i%len(col or [1])]; ball(x,z-2,q,(r,r*1.25,r),BULB(c,'#ffc860' if not col else c,9 if not col else 5))
# ---- building parts
def window(x,u,d,w,h,frame='#fff8ec',round_=False,bars=True):
    F=M(frame,.5,.05); box(x,u-1.6,d,w+4.4,h+4.4,3.2,F,1.8 if not round_ else w*.45); box(x,u+.6,d+1.2,w,h,2.4,WIN(),1.2 if not round_ else w*.4)
    if bars: box(x,u+.6,d+2.2,1.3,h,1.6,F,.5); box(x,u+h*.5,d+2.2,w,1.3,1.6,F,.5)
    box(x,u-3.2,d+1.4,w+7,2.6,5,F,1.1)
def door(x,u,d,w,h,c='#8a4f7d',step=True):
    box(x,u,d,w+5,h+3,3,M('#fff8ec',.5,.05),3.5); box(x,u,d+1.4,w,h,3,wood(c),3); ball(x+w*.3,u+h*.45,d+3.4,1.2,gold())
    ball(x,u+h*.72,d+2.8,(w*.24,w*.24,.8),WIN())
    if step: box(x,0,d+4,w+9,2.6,8,stone('#c9c4cf'),1.2)
def shingles(x,u,d,w,h,dep,c,rows=4,tw=8.5,under='#7a4630'):
    """roof with its slope towards the camera: eave at depth d, ridge dep behind; h high"""
    a=math.degrees(math.atan2(h,dep)); L=math.hypot(h,dep); cs=[M(shade(c,k),.7,.25) for k in (1,.93,1.06)]
    n=max(3,round(w/tw)); tw=w/n
    v=[(-w/20,-0,0),(w/20,0,0),(w/20,dep/10,h/10),(-w/20,dep/10,h/10),(-w/20,dep/5,0),(w/20,dep/5,0)]
    me=bpy.data.meshes.new('r'); me.from_pydata(v,[],[(0,1,2,3),(3,2,5,4),(1,5,2),(0,3,4),(0,4,5,1)]); me.update(); o=_obj(me,M(under)); o.location=V(x,u,d)
    for r in range(rows):
        k=(r+.35)/rows; off=(r%2)*.5
        for i in range(n+(r%2)):
            xx=-w/2+tw*(i+.5-off); ww=tw*.98
            if r%2 and i in(0,n): ww=tw*.5; xx=-w/2+tw*.25 if i==0 else w/2-tw*.25
            box(x+xx,u+h*k-L/rows*.62+1.2,d-dep*k+1,ww,L/rows*1.25,2.6,cs[(i*7+r*3)%3],1.25,rot=(-(90-a),0,0))
    tube([(x-w/2-1,u+h+.6,d-dep),(x+w/2+1,u+h+.6,d-dep)],2.6,M(shade(c,.86),.7,.2),poly=True)
def gable(x,u,d,w,h,dep,wall,c):
    """gable front with thick soft roof slabs"""
    prism(x,u-1,d-dep/2,w,h,dep,M(wall),1); L=math.hypot(w/2+5,h+2); a=math.degrees(math.atan2(h,w/2)); R=M(c,.7,.25); R2=M(shade(c,.86),.7,.25)
    for s in(-1,1): 
        cx=x+s*(w/4+1.6); cu=u+h/2+1.4
        box(cx,cu-2.7,d-dep/2+1,L+2,5.4,dep+9,R,2.4,rot=(0,s*a,0)); box(cx+s*.3,cu-1.9-2.6,d+5.2,L-1,2.6,2.4,R2,1.1,rot=(0,s*a,0))
    ball(x,u+h+2.4,d+5,3,R2)
def chimney(x,u,d,h,c='#b5604a',pot=True):
    box(x,u,d,11,h,10,M(c,.8,.4,scale=8),1.4); box(x,u+h-2,d,14,4,13,M(shade(c,.85),.8,.3),1.5)
    if pot: cyl(x,u+h+1,d,3.4,5,M('#e08a5a',.7,.2),1)
def shade(h,k):
    h=hx(h)
    return '#%02x%02x%02x'%tuple(max(0,min(255,round(int(h[i:i+2],16)*k))) for i in(1,3,5))
def tree(x,d,s=1,kind='round',c='#4fae5a',u=0):
    tr=wood('#9a6540')
    if kind=='pine':
        cyl(x,u,d,3.2*s,14*s,tr,1)
        for i,(r,z,h) in enumerate([(19,9,20),(15.5,21,18),(11.5,33,18)]): lathe(x,u+z*s,d,[(r*s*.8,-1.5*s),(r*s,0),(r*s*.97,2*s),(r*s*.55,h*s*.62),(1.6*s,h*s*1.18),(.2,h*s*1.24)],M(shade(c,.92+.08*i),.85,.5,.5,scale=14),seg=28)
        return
    tube([(x,u,d),(x-.5*s,u+14*s,d),(x+.5*s,u+30*s,d)],[4*s,3*s,2.4*s],tr); g=[M(shade(c,k),.9,.55,.6,scale=12) for k in(1,.93,1.07)]
    B=[(0,42,0,17),(-12,35,3,12.5),(12,36,2,13),(-5,53,-2,12.5),(8,51,1,11.5),(1,34,8,11)] if kind=='round' else [(0,36,0,14),(0,50,0,13),(0,63,0,9.5),(-6,42,4,10),(6,45,4,10)]
    for i,(a,z,q,r) in enumerate(B): ball(x+a*s,u+z*s,d+q*s,r*s,g[i%3])
    return
def bush(x,d,s=1,c='#4fae5a',u=0,fl=None):
    g=[M(shade(c,k),.9,.55,.6,scale=12) for k in(1,.93,1.07)]
    for i,(a,z,q,r) in enumerate([(0,6,0,9),(-9,4.6,1,7),(9,4.6,1,7.4),(3,5,5,7)]): ball(x+a*s,u+z*s,d+q*s,(r*s,r*s*.92,r*s),g[i%3])
    if fl:
        for a,z in((-9,8),(-2,12),(6,9.5),(1,5),(11,6)): ball(x+a*s,u+z*s,d+8.6*s-abs(a)*.25*s,1.8*s,M(fl))
def flower(x,d,h=10,c=R0,u=0,s=1):
    pole(x,u,u+h,M('#3f9a52'),.8*s,d); P=M(c,.6,.05,.4)
    for i in range(5): a=math.pi*2*i/5+.3; ball(x+2.9*s*math.cos(a),u+h+2.9*s*math.sin(a),d+.6,(2.3*s,2.3*s,1.3*s),P)
    ball(x,u+h,d+1.7,1.9*s,M('#fff0b8')); ball(x+2.4*s,u+h*.4,d+.4,(2.4*s,1*s,1.2*s),M('#3f9a52'),(0,-25,0))
def flag(x,u,d,c,s=1,dirn=1):
    P=[(0,0),(13,3.4),(0,7)]; v=[(p[0]*s*dirn/10,y,p[1]*s/10) for y in(-.07,.07) for p in P]
    me=bpy.data.meshes.new('f'); me.from_pydata(v,[],[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)]); me.update(); o=_obj(me,M(c)); o.location=V(x,u,d); q=o.modifiers.new('b','BEVEL'); q.width=.05; q.segments=2; return o
def pad(rx,rd,c='#86c765',h=2.4,d=0):
    lathe(0,0,d,rnd(rx,h,1.1),M(c,.95,.7,.6,scale=10),56,sd=rd/rx)
# ---- scene, light, camera, render
def start(samples=32):
    EMIT.clear(); CACHE.clear(); CATCH.clear(); s=st.reset(samples); s.cycles.max_bounces=5; s.cycles.adaptive_threshold=.03; s.render.threads_mode='FIXED'; s.render.threads=2; random.seed(7)
    return s
def sun(rx,rz,e,c,ang):
    l=bpy.data.lights.new('s','SUN'); l.energy=e; l.color=c; l.angle=math.radians(ang); o=bpy.data.objects.new('s',l); o.rotation_euler=(math.radians(rx),0,math.radians(rz)); bpy.context.collection.objects.link(o); return o
def catcher(sx=60,sy=60):
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0,0)); o=bpy.context.object; o.scale=(sx,sy,1); o.is_shadow_catcher=True; CATCH.append(o); return o
def cam(b,ppu):
    s=bpy.context.scene
    if s.camera: c=s.camera.data; o=s.camera
    else: c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); s.camera=o
    c.type='ORTHO'; c.clip_end=900; x0,y0,x1,y1=b; up=Vector((0,math.sin(PITCH),math.cos(PITCH))); fw=Vector((0,math.cos(PITCH),-math.sin(PITCH)))
    o.location=Vector(((x0+x1)/20,0,0))+up*(-(y0+y1)/20)-fw*200; o.rotation_euler=(math.pi/2-PITCH,0,0)
    s.render.resolution_x=round((x1-x0)*ppu); s.render.resolution_y=round((y1-y0)*ppu); c.ortho_scale=max(x1-x0,y1-y0)/10
def shoot(name,b,ppu=2.4,passes='dg'):
    """day / night (moonlight only) / glow (lamps and windows only) -> raw/<pass>/<name>.png"""
    import json
    s=bpy.context.scene; cam(b,ppu); w=s.world.node_tree.nodes['Background']; LT=[o for o in bpy.data.objects if o.type=='LIGHT']
    for o in LT: bpy.data.objects.remove(o)
    def go(p):
        os.makedirs(RAW+p,exist_ok=True); st.render(RAW+p+'/'+name+'.png')
    if 'd' in passes:
        for q,k in EMIT: q.inputs['Emission Strength'].default_value=0
        L=[sun(38,-38,3.15,(1,.94,.85),14),sun(66,62,.75,(.78,.85,1),30),sun(-52,25,1.3,(1,.95,.95),20)]; w.inputs[0].default_value=(.80,.87,1,1); w.inputs[1].default_value=.62; go('d')
        for o in L: bpy.data.objects.remove(o)
    if 'n' in passes:
        for q,k in EMIT: q.inputs['Emission Strength'].default_value=0
        L=[sun(44,-40,.85,(.62,.74,1),16),sun(66,62,.20,(.75,.55,1),30),sun(-52,25,.7,(.62,.7,1),20)]; w.inputs[0].default_value=(.46,.48,1,1); w.inputs[1].default_value=.30; go('n')
        for o in L: bpy.data.objects.remove(o)
    if 'g' in passes and EMIT:
        for q,k in EMIT: q.inputs['Emission Strength'].default_value=k
        w.inputs[1].default_value=0
        for o in CATCH: o.hide_render=True
        ns=s.cycles.samples; s.cycles.samples=max(8,ns//2); go('g'); s.cycles.samples=ns
        for o in CATCH: o.hide_render=False
    os.makedirs(RAW+'box',exist_ok=True); json.dump(b,open(RAW+'box/'+name+'.json','w'))

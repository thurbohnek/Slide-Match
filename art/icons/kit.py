"""Icon kit: 100x100 box per icon, built from soft toy shapes. Uses art/lib/studio.py for light and materials."""
import sys, math; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
R=COLS[0];Y=COLS[1];G=COLS[2];B=COLS[3];P=COLS[4];O=COLS[5]; CR='#fff4e2'; INK='#3a2542'; WOOD='#c98b4b'; WOODD='#96602f'; WOODL='#e6b173'; GOLD='#ffb629'; NAVY='#3d4c8a'; ICE='#bfe6ff'
_mat=mat
def mat(name,h,*a,**k): return _mat(name,h if len(h)==7 else '#'+''.join(c*2 for c in h[1:]),*a,**k)
def V(h,rough=.38,coat=.45,sss=.08,metal=0,bump=0): return mat('v'+h,h,rough,.15,sss,bump,coat=coat,metal=metal)
def felt(h): return mat('f'+h,h,.8,.5,.1,.25)
def glow(h,s=1.2):
    m=V(h); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin(h); b.inputs['Emission Strength'].default_value=s; return m
def glass(h,a=.35):
    m=mat('g'+h,h,.08,0,0,coat=1); m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=a; return m
def fin(o,m):
    o.data.materials.clear(); o.data.materials.append(m)
    if o.type=='MESH':
        for p in o.data.polygons: p.use_smooth=True
    return o
def box(x,y,w,h,d=10,r=3,m=None,z=0,rot=0,ry=0,rx=0):
    """rounded block, centre x,y in SVG units, z towards the camera, rot degrees clockwise"""
    bpy.ops.mesh.primitive_cube_add(size=1,location=W(x,y,z)); o=bpy.context.object; o.scale=(w/10,d/10,h/10); bpy.ops.object.transform_apply(location=False,rotation=False)
    o.rotation_euler=(math.radians(rx),math.radians(rot),math.radians(ry)); b=o.modifiers.new('b','BEVEL'); b.width=min(r,w/2.02,h/2.02,d/2.02)/10; b.segments=6; b.limit_method='NONE'
    fin(o,m); q=o.modifiers.new('w','WEIGHTED_NORMAL'); return o
def rpoly(pts,r,n=6):
    out=[];L=len(pts)
    for i,p in enumerate(pts):
        a=Vector(pts[i-1]);b=Vector(p);c=Vector(pts[(i+1)%L]); u=(a-b);v=(c-b); k=r[i] if hasattr(r,'__len__') else r; k=min(k,u.length*.48,v.length*.48); s=b+u.normalized()*k;e=b+v.normalized()*k
        for j in range(n+1): t=j/n; out.append(tuple(s*(1-t)**2+b*2*t*(1-t)+e*t*t))
    return out
def ext(pts,m,d=8,bev=3,r=3,z=0,holes=()):
    """soft extruded outline: a flat slab, voxel-remeshed and smoothed until the edges are round (safe at sharp tips)"""
    q=rpoly(pts,r) if r else list(pts); n=len(q); v=[];f=[]
    for y in(-1,1):
        for sx,sy in q: v.append(((sx-50)/10,y*d/20,(100-sy)/10))
    f=[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new('e'); me.from_pydata(v,[],f); me.validate(); o=bpy.data.objects.new('e',me); bpy.context.collection.objects.link(o); o.location=(0,-z/10,0); me.materials.append(m)
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    t=o.modifiers.new('t','TRIANGULATE'); vs=max(.055,min(.09,d/90)); k=o.modifiers.new('r','REMESH'); k.mode='VOXEL'; k.voxel_size=vs; k.use_smooth_shade=True
    w=o.modifiers.new('s','SMOOTH'); w.factor=.5; w.iterations=int(min(90,max(4,(bev/10/vs)**2*1.3))); return o
def star(cx,cy,R1,R2,n=5,a0=-90): return [(cx+(R1 if i%2==0 else R2)*math.cos(math.radians(a0+i*180/n)),cy+(R1 if i%2==0 else R2)*math.sin(math.radians(a0+i*180/n))) for i in range(2*n)]
def cyl(x,y,r,d,m,z=0,bev=2,ax='y',rot=0,r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r/10,depth=d/10,location=W(x,y,z))
    else: bpy.ops.mesh.primitive_cone_add(vertices=64,radius1=r/10,radius2=r2/10,depth=d/10,location=W(x,y,z))
    o=bpy.context.object; o.rotation_euler=(math.pi/2,0,0) if ax=='y' else (0,math.radians(rot),0) if ax=='z' else (0,math.pi/2,0)
    b=o.modifiers.new('b','BEVEL'); b.width=bev/10; b.segments=5; b.limit_method='ANGLE'; fin(o,m); o.modifiers.new('w','WEIGHTED_NORMAL'); return o
def tor(x,y,r,t,m,z=0,rx=90,ry=0,rz=0,sx=1):
    bpy.ops.mesh.primitive_torus_add(major_radius=r/10,minor_radius=t/10,major_segments=64,minor_segments=20,location=W(x,y,z),rotation=(math.radians(rx),math.radians(ry),math.radians(rz))); o=bpy.context.object; o.scale=(sx,1,1); return fin(o,m)
def ell(x,y,rx,ry,rd,m,z=0,rot=0): return ball(W(x,y,z),(rx/10,rd/10,ry/10),m,(0,math.radians(rot),0))
def line(p,r,m,z=0,cyc=False): 
    q=[W(a[0],a[1],a[2] if len(a)>2 else z) for a in p]; return tube(q,[k/10 for k in r] if hasattr(r,'__len__') else r/10,m,cyc)
def bar(x0,y0,x1,y1,r,m,z=0): o=line([(x0,y0),(x1,y1)],r,m,z); ell(x0,y0,r,r,r,m,z); ell(x1,y1,r,r,r,m,z); return o
def bars(p,r,m,z=0):
    for a,b in zip(p,p[1:]): bar(*a,*b,r,m,z)
def arrow(p,r,m,z=0,h=2.3):
    """soft tube arrow along p with a cone-ish head"""
    line(p[:-1]+[p[-1]],r,m,z); a=Vector(p[-2]);b=Vector(p[-1]);u=(b-a).normalized();n=Vector((-u.y,u.x)); ell(*p[0],r,r,r,m,z)
    t=b+u*r*2.2; ext([tuple(t),tuple(b+n*r*h-u*r*.6),tuple(b-n*r*h-u*r*.6)],m,r*2.1,r*.8,r*.9,z=z)
FONT=None
def text(s,x,y,size,m,z=0,d=5,bev=1):
    global FONT
    try: FONT.name
    except Exception: FONT=bpy.data.fonts.load('/home/user/skyv/art/icons/baloo800.ttf')
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.font=FONT; c.size=size/10; c.align_x='CENTER'; c.align_y='CENTER'; c.extrude=d/20; c.bevel_depth=bev/10; c.bevel_resolution=4
    o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); o.location=W(x,y,z); o.rotation_euler=(math.pi/2,0,0); c.materials.append(m); return o
def tilt(rx=0,ry=0,rz=0,s=1,dx=0,dy=0):
    """turn everything built so far about the middle of the box: rx>0 shows the top, ry>0 shows the right side, rz clockwise"""
    e=bpy.data.objects.new('p',None); bpy.context.collection.objects.link(e); e.location=(0,0,5); bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects):
        if o is not e and o.type not in('LIGHT','CAMERA') and o.parent is None: o.parent=e; o.matrix_parent_inverse=e.matrix_world.inverted()
    e.rotation_euler=(math.radians(rx),math.radians(rz),math.radians(-ry)); e.scale=(s,s,s); e.location=(dx/10,0,5-dy/10)

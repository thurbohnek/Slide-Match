from lib import *
which=sys.argv[1:]
G=lambda c,**k: mat('m'+c,c,k.pop('r',.4),k.pop('sh',.15),k.pop('ss',.08),coat=k.pop('coat',.5),**k)
def v(x,y,d=0): return tuple(Q(x,y,d))
if 'note' in which:
    for nm,two in(('note1',0),('note2',1)):
        scene(20,40); m=G('#ffd76a')
        if not two:
            ball(Q(-5,11),(.62,.42,.48),m,(0,-.35,0)); tube([v(-.2,10),v(-.2,0),v(-.2,-12)],.17,m); tube([v(-.2,-12),v(3,-8),v(7.5,-5.5),v(8,0)],[.22,.3,.26,.12],m)
        else:
            for x,y in((-9,12),(7,9)): ball(Q(x,y),(.58,.42,.45),m,(0,-.35,0)); tube([v(x+4.6,y-1),v(x+4.6,y-10),v(x+4.6,y-22)],.17,m)
            tube([v(-4.6,-10),v(3,-11.6),v(11.8,-13)],.32,m); tube([v(-4.6,-4.5),v(3,-6),v(11.8,-7.6)],.2,m)
        cam(-20,-20,20,20,3); out(nm,[-20,-20,20,20])
if 'heart' in which:
    scene(20,40); m=G('#ff6f98'); 
    for s in(-1,1): tube([v(s*5.4,-5.2),v(s*4.4,.5),v(0,9.5)],[.8,.74,.16],m); ball(Q(s*5.2,-4.6),(.82,.62,.8),m)
    ball(Q(0,0),(.72,.6,.72),m); cam(-20,-20,20,20,3); out('heart',[-20,-20,20,20])
if 'z' in which:
    scene(20,40); m=G('#dfe9ff'); tube([v(-7,-8),v(0,-8),v(7.5,-8)],.3,m); tube([v(7.2,-8),v(0,0),v(-7.2,8.4)],.3,m); tube([v(-7.4,8.4),v(0,8.4),v(7.6,8.4)],.3,m)
    for x,y in((7.4,-8),(-7.4,8.4)): ball(Q(x,y),.3,m)
    cam(-20,-20,20,20,3); out('z',[-20,-20,20,20])
if 'cloud' in which:
    scene(20,40); m=mat('c','#8f8bb0',.9,.5,.2)
    for x,y,r in((-15,3,.8),(-8,-2,1.1),(1,-6,1.35),(10,-2,1.1),(16,3,.75),(0,3,1.1),(-7,4,.8),(8,4,.85)): ball(Q(x,y,(8-abs(x))*.4),(r,r*.8,r*.95),m)
    cam(-28,-22,28,18,3); out('cloud',[-28,-22,28,18])
    scene(20,40); m=G('#7cc4ff',r=.12,coat=1); tube([v(0,-9),v(0,-1),v(0,5)],[.06,.4,.6],m); ball(Q(0,5),(.62,.6,.62),m); cam(-20,-20,20,20,3); out('drop',[-20,-20,20,20])
if 'peb' in which:
    scene(20,40); m=mat('p','#cfc4b4',.85,.1,.02,.35,6); ball(Q(0,0),(1.3,1,1.0),m,(0,.25,0)); cam(-20,-20,20,20,2.4); out('pebble',[-20,-20,20,20])
    scene(20,40); m=G('#ff6b6b'); ball(Q(0,0),1.3,m); w=G('#fffaf0'); 
    bpy.ops.mesh.primitive_torus_add(major_radius=1.27,minor_radius=.14,location=(0,0,5),rotation=(.9,.5,0),major_segments=64); bpy.context.object.data.materials.append(w); [setattr(p,'use_smooth',True) for p in bpy.context.object.data.polygons]
    cam(-20,-20,20,20,2.4); out('pball',[-20,-20,20,20])
if 'parcel' in which:
    scene(40,40); m=mat('k','#d29a5c',.8,.15,.03,.15,14); r=G('#e2412f')
    def box(x,y,d,w,h,t,mm,b=.12):
        bpy.ops.mesh.primitive_cube_add(size=2,location=Q(x,y,d)); o=bpy.context.object; o.scale=(w,t,h); bpy.ops.object.transform_apply(scale=True); q=o.modifiers.new('b','BEVEL'); q.width=b; q.segments=4; o.data.materials.append(mm); [setattr(p,'use_smooth',True) for p in o.data.polygons]; o.rotation_euler=(0,0,0); return o
    A=[box(0,4,0,2.3,1.85,2.3,m,.2),box(0,4,0,.36,1.92,2.37,r,.06),box(0,4,0,2.37,1.92,.36,r,.06)]
    for s in(-1,1): A.append(tube([(0,0,6.45),(s*.7,0,7.3),(s*1.5,0,7.15),(s*1.3,0,6.55),(0,0,6.45)],.2,r))
    A.append(ball((0,0,6.5),.32,r))
    e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); e.location=(0,0,5)
    bpy.context.view_layer.update()
    for o in A: o.parent=e; o.matrix_parent_inverse=e.matrix_world.inverted()
    e.rotation_euler=(.32,0,.5); cam(-36,-36,36,36,2.4); out('parcel',[-36,-36,36,36])
if 'bike' in which:   # 100x100 figure box, side view, front to the right (as the drawn one)
    P=lambda x,y,d=0: tuple(W(x,y,d))
    scene(50,48); r=G('#e2412f'); k=G('#3a2c44'); m=mat('b','#c98b4b',.85,.2,.03,.4,16); w=G('#f6f2ea')
    for a,b,q in(((25,87),(44,72),.2),((44,72),(68,72),.24),((68,72),(77,87),.22),((44,72),(52,88),.22),((52,88),(25,87),.18),((52,88),(68,74),.22),((68,73),(71,60),.2)): tube([P(*a),P((a[0]+b[0])/2,(a[1]+b[1])/2),P(*b)],q,r)
    tube([P(71,60),P(74,58.5,2),P(78,58.5,6)],.17,k); ball(P(78,58.5,6),.24,k); ball(P(44.5,69,0),(.62,.5,.22),k); ball(P(52,88,3),(.34,.2,.34),w); ball(P(77,69,3),(.26,.3,.26),G('#fff0b0'))
    loft([(21,62,8.6,7,0),(21,64,8.8,7,0),(21,75,7.6,6,0),(21,77,6.5,5,0)],m); tube([P(12.4,63,0),P(21,63,8),P(29.6,63,0)],.16,m)
    camera(5,45,97,100,2.6); out('bike',[5,45,97,100])
    scene(20,48); k=G('#33283c'); s=G('#dfe3ee'); 
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0,minor_radius=.2,location=(0,0,5),rotation=(math.pi/2,0,0),major_segments=64,minor_segments=16); o=bpy.context.object; o.data.materials.append(k); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    for i in range(3):
        a=i*math.pi/3; tube([(-math.cos(a),0,5-math.sin(a)),(0,-.02,5),(math.cos(a),0,5+math.sin(a))],.05,s)
    ball((0,-.1,5),.22,s); cam(-13,-13,13,13,4); out('wheel',[-13,-13,13,13])
if 'hammer' in which:
    scene(50,48); wd=mat('w','#c58a4e',.6,.1,.03,.3,8,coat=.3); hd=G('#e8506f'); y=G('#ffd25e'); 
    A=[tube([v(0,-22),v(0,10),v(0,44)],[.36,.38,.46],wd),ball(Q(0,45),(.5,.5,.4),wd)]
    o=tube([v(-19,-27),v(0,-27),v(19,-27)],1.25,hd); A.append(o)
    for s in(-1,1): A.append(tube([v(s*19.5,-27),v(s*22,-27),v(s*24.5,-27)],[1.42,1.45,1.38],y))
    cam(-50,-50,50,50,2.4); 
    for o in A:
        o.rotation_euler=(0,-.61,0); z=o.location.z if o.type=='MESH' else 0
    # rotate everything -35deg round the picture centre
    from mathutils import Matrix
    R=Matrix.Translation((0,0,5))@Matrix.Rotation(-.61,4,'Y')@Matrix.Translation((0,0,-5))
    for o in A: o.rotation_euler=(0,0,0); o.matrix_world=R@(Matrix.Translation(o.location)@Matrix.Diagonal((*o.scale,1)))
    out('hammer',[-50,-50,50,50])
if 'rope' in which:
    # one full twist = 12 units, tiles vertically
    scene(20,48); m=[G('#e0b274',r=.8,coat=0),G('#c8935a',r=.8,coat=0)]
    for s in range(2):
        pts=[(math.cos(math.pi*2*t/12+s*math.pi)*.17,math.sin(math.pi*2*t/12+s*math.pi)*.17,5+(t-24)*.1) for t in range(49)]; tube(pts,.21,m[s])
    cam(-6,-6,6,6,6); out('rope',[-6,-6,6,6])
if 'halo' in which:
    scene(50,40); y=G('#ffd25e'); 
    for i in range(16):
        a=i/16*2*math.pi; ball((2.06*math.cos(a),0,5+2.06*math.sin(a)),.15 if i%2 else .22,y)
    cam(-24,-24,24,24,3); out('halo',[-24,-24,24,24])

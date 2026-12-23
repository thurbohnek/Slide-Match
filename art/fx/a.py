from lib import *
import bmesh
which=sys.argv[1:]
def star(m,r=1.5,ri=.78,n=5,dep=.5,puff=1):
    # plump star: ring outline + raised centre, smoothed
    v=[(0,-dep,0),(0,dep,0)]; 
    for i in range(2*n):
        a=math.pi/2+math.pi*i/n; q=r if i%2==0 else ri; v.append((q*math.cos(a),0,q*math.sin(a)))
    f=[]
    for i in range(2*n):
        a=2+i;b=2+(i+1)%(2*n); f+= [(0,a,b),(1,b,a)]
    me=bpy.data.meshes.new('s'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); o.location=(0,0,5)
    b=o.modifiers.new('b','BEVEL'); b.width=.16; b.segments=4; b.limit_method='ANGLE'; b.angle_limit=.3
    q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=2; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    return o
W_=lambda: mat('w','#ffffff',.38,.1,.05,coat=.6)
if 'star' in which:
    for i in range(6):
        scene(20,32); o=star(W_(),1.9,.86,5,.6); o.rotation_euler=(.18*math.sin(i*1.05),0,math.pi*i/6 if i<4 else math.pi*i/6); cam(-20,-20,20,20,3); out(f'star{i}',[-20,-20,20,20])
if 'twk' in which:
    scene(20,32); m=mat('g','#ffffff',.3,0,0,coat=.6); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(1,1,1,1); b.inputs['Emission Strength'].default_value=.35
    star(m,1.8,.42,4,.42); cam(-20,-20,20,20,3); out('twk',[-20,-20,20,20])
if 'puff' in which:
    # cotton puff flipbook: tight -> open -> breaking up
    random.seed(4); P=[]
    for i in range(15):
        a=i*2.399; r=.95*math.sqrt((i+.5)/15); P.append((math.cos(a)*r,random.uniform(-.4,.4),math.sin(a)*r,random.uniform(.42,.66)))
    for i in range(6):
        k=i/5; scene(24,32); m=mat('w','#ffffff',.95,.5,.3)
        for (x,y,z,r) in P:
            s=.72+1.0*k**.7; q=r*(1.0-.78*k**1.6)
            ball((x*s,y,5+z*s+.12*k),(q,q,q),m)
        cam(-24,-24,24,24,3); out(f'puff{i}',[-24,-24,24,24])
if 'ring' in which:
    # shockwave: a soft vinyl ring that thins, then beads
    for i in range(4):
        scene(60,32); m=mat('w','#ffffff',.5,.2,.1,coat=.4); R=5.1; n=26
        if i<3:
            bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=[.62,.4,.22][i],major_segments=96,minor_segments=20,location=(0,0,5),rotation=(math.pi/2,0,0)); o=bpy.context.object
            o.data.materials.append(m); [setattr(p,'use_smooth',True) for p in o.data.polygons]
        else:
            for j in range(n):
                a=j/n*2*math.pi; ball((R*math.cos(a),0,5+R*math.sin(a)),.15+.07*(j%2),m)
        cam(-60,-60,60,60,2); out(f'ring{i}',[-60,-60,60,60])
if 'chip' in which:
    for i in range(4):
        scene(20,32); m=mat('w',['#c98b4b','#e2a865','#a86f38','#d99a55'][i],.75,.1,.02,.5,9)
        random.seed(i+3); L=[1.5,1.1,1.3,.8][i]; h=[.3,.34,.24,.4][i]
        o=extr([(-L,-h),(-L*.5,-h*1.1),(L*.4,-h*.9),(L*1.05,-h*.2),(L*.7,h*.3),(L*.95,h),(-L*.3,h*1.05),(-L*.8,h*.7),(-L*1.1,h*.1)],.2,m,.07); o.rotation_euler=(.5,.0,.3*i); 
        cam(-20,-20,20,20,3); out(f'chip{i}',[-20,-20,20,20])
if 'ice' in which:
    for i in range(3):
        scene(20,40); m=mat('i','#d8f0ff',.08,0,0,coat=1); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.42,.74,.95,1)
        s=[(-.5,-1.4),(.4,-1.0),(.75,.2),(.15,1.6),(-.65,.5)] if i==0 else [(-.8,-.7),(.5,-.95),(.9,.35),(-.1,1.05)] if i==1 else [(-.35,-1.1),(.4,-.7),(.25,1.2),(-.5,.2)]
        
        c=(sum(x for x,z in s)/len(s)+.12,sum(z for x,z in s)/len(s)+.1); n=len(s)
        me=bpy.data.meshes.new('e'); me.from_pydata([(x,0,z) for x,z in s]+[(c[0]+(x-c[0])*.45,-.55,c[1]+(z-c[1])*.5) for x,z in s],[],[tuple(range(n,2*n))]+[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]); me.update()
        o=bpy.data.objects.new('e',me); bpy.context.collection.objects.link(o); o.location=(0,0,5); o.data.materials.append(m); q=o.modifiers.new('b','BEVEL'); q.width=.05; q.segments=3
        for p in o.data.polygons: p.use_smooth=False
        cam(-20,-20,20,20,3); out(f'ice{i}',[-20,-20,20,20])
if 'snow' in which:
    scene(20,32); m=mat('w','#ffffff',.7,.3,.2)
    for j in range(3):
        a=j*math.pi/3; c,s=math.cos(a)*1.5,math.sin(a)*1.5; tube([(-c,0,5-s),(0,0,5),(c,0,5+s)],.17,m)
        for q in(-1,1):
            for t in(-1,1):
                b=a+t*.8; x,z=math.cos(a)*.85*q,math.sin(a)*.85*q; tube([(x,0,5+z),(x+math.cos(b)*.28*q,0,5+z+math.sin(b)*.28*q),(x+math.cos(b)*.55*q,0,5+z+math.sin(b)*.55*q)],.13,m)
    cam(-20,-20,20,20,3); out('flake',[-20,-20,20,20])
    scene(20,32); m=mat('w','#ffffff',.9,.5,.3,.3,12); ball((0,0,5),1.3,m); cam(-20,-20,20,20,2.4); out('ball',[-20,-20,20,20])

"""art/blend.sh art/folk/set.py [names] : the town photo's set (pack 'photo'): clouds, sun, far hills with trees, plaza, bunting with lamp posts"""
import sys,math,os,json,random; sys.path[:0]=['/home/user/skyv/art/lib','/home/user/skyv/art/folk']
from studio import *; from pets import mul
OUT='/home/user/skyv/art/out/photo/'; os.makedirs(OUT,exist_ok=True); p=OUT+'boxes.json'
def save(n,b): 
    d=json.load(open(p)) if os.path.exists(p) else {}; d['photo.'+n]=b; json.dump(d,open(p,'w'))
def B(x,y,d,r,m,rot=(0,0,0)): return ball(W(x,y,d),tuple(v/10 for v in r) if hasattr(r,'__len__') else r/10,m,rot)
def cloud(n,L):
    reset(32); lights(1.1,(0,0,8)); bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.95
    m=mat('c','#ffffff',.9,.5,.35)
    for x,y,r in L: B(x,y,0,(r*1.12,r*.8,r),m)
    B(50,31,0,(32,8,5.4),m); b=(8,0,92,40); camera(*b,4); render(OUT+f'photo.{n}.png'); save(n,b)
def sun():
    reset(24); lights(.6,(0,0,5)); m=mat('s','#ffd64a',.45,.2,.2,coat=.4); e=m.node_tree.nodes['Principled BSDF']; e.inputs['Emission Color'].default_value=(1,.72,.16,1); e.inputs['Emission Strength'].default_value=.45
    B(50,50,0,17,m)
    for i in range(12): a=i*math.pi/6; tube([W(50+math.cos(a)*22,50+math.sin(a)*22),W(50+math.cos(a)*(29 if i%2 else 26.4),50+math.sin(a)*(29 if i%2 else 26.4))],.2,m); [ball(W(50+math.cos(a)*k,50+math.sin(a)*k),.2,m) for k in(22,29 if i%2 else 26.4)]
    b=(16,16,84,84); camera(*b,3); render(OUT+'photo.sun.png'); save('sun',b)
def hills():
    random.seed(4); reset(32); lights(1.5,(0,0,8)); bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.8
    c=[mat('h%d'%i,k,.9,.5,.05,.1,6) for i,k in enumerate(('#a9d98c','#92cf77','#7fc268'))]
    for x,y,rx,ry,k in((-90,92,80,52,0),(30,96,90,64,0),(160,92,86,56,0),(-30,104,80,50,1),(100,106,90,50,1),(210,104,70,46,1)): B(x,y,-60+k*24,(rx,20,ry),c[k])
    tr=mat('t','#8a5a3b',.8,.2,.05); lf=[mat('l%d'%i,k,.85,.5,.12,.25,14) for i,k in enumerate(('#4fae5c','#69bd5f','#3f9c62'))]
    for x,y,s,k in((-88,58,1,0),(-72,63,.75,1),(-24,60,.8,2),(4,50,1.05,0),(20,47,.8,1),(72,48,.9,2),(92,56,1.1,0),(134,55,.8,1),(152,47,1.05,2),(178,52,.85,0),(200,62,1,1)):
        d=-22; tube([W(x,y+6*s,d),W(x,y-4*s,d)],.13*s,tr); B(x,y-9*s,d,(6.4*s,5*s,7.4*s),lf[k]); B(x-3.6*s,y-5.4*s,d+3,(4.4*s,4*s,4.4*s),lf[k]); B(x+3.8*s,y-5.8*s,d+2,(4.2*s,4*s,4.6*s),lf[k])
    b=(-110,24,210,84); camera(*b,4); render(OUT+'photo.hills.png'); save('hills',b)
def plaza():
    """seen from the front and above; image = plaza from the far edge (top) to the camera (bottom)"""
    s=reset(24); lights(1,(0,0,0)); random.seed(7)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o,do_unlink=True)
    l=bpy.data.lights.new('s','SUN'); l.energy=2.6; l.angle=.2; l.color=(1,.95,.87); o=bpy.data.objects.new('s',l); o.rotation_euler=(math.radians(38),math.radians(-34),0); bpy.context.collection.objects.link(o)
    s.world.node_tree.nodes['Background'].inputs[1].default_value=.7
    cs=[mat('p%d'%i,k,.85,.25,.05,.15,9) for i,k in enumerate(('#f0d9b4','#e9cfa6','#f5e2c2','#e6c79c'))]; ro=[mat('r%d'%i,k,.8,.3,.08,.15,9) for i,k in enumerate(('#ee9a7f','#f2ab8c'))]; bl=mat('bl','#7fc4d8',.8,.3,.08); gw=mat('jo','#cfae82',.95,.1,0)
    bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,-.09)); bpy.context.object.data.materials.append(gw)
    base=[]
    for m in cs+ro+[bl]:
        bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,-50)); q=bpy.context.object; q.scale=(1,1,.16); bpy.ops.object.transform_apply(location=False,scale=True); v=q.modifiers.new('b','BEVEL'); v.width=.05; v.segments=3; bpy.ops.object.convert(target='MESH'); q=bpy.context.object; q.data.materials.append(m); base.append(q.data)
    def put(k,x,y,sx,sy,rz): o=bpy.data.objects.new('q',base[k]); o.location=(x,y,random.uniform(-.015,.015)); o.scale=(sx,sy,1); o.rotation_euler=(0,0,rz); bpy.context.collection.objects.link(o)
    r=.0; put(6,0,0,.6,.6,.78)
    for k in range(1,60):                                   # rings of paving round the middle of the square
        R=k*.52; n=max(6,round(2*math.pi*R/.68)); of=random.random()
        for i in range(n):
            a=2*math.pi*(i+of)/n
            if not -13<R*math.sin(a)<29 or abs(R*math.cos(a))>21: continue
            w=2*math.pi*R/n*.93; c=random.choice((4,5)) if k in(4,5,13,14,24,25,38) else 6 if k in(9,19,31) and i%2==0 else random.randrange(4); put(c,R*math.cos(a),R*math.sin(a),w,.475,a+math.pi/2)
    c=bpy.data.cameras.new('c'); c.lens=42; o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=(0,-24,13.5); o.rotation_euler=(Vector((0,-1.6,0))-o.location).to_track_quat('-Z','Y').to_euler(); s.camera=o
    s.render.resolution_x=960; s.render.resolution_y=720; s.render.film_transparent=False; render(OUT+'photo.plaza.png'); save('plaza',(0,0,400,300))
def bunting():
    reset(24); lights(1.3,(8,0,7)); po=mat('po','#3f5f7f',.4,.1,0,coat=.4); gl=mat('gl','#fff0b8',.3,0,0,coat=.6); e=gl.node_tree.nodes['Principled BSDF']; e.inputs['Emission Color'].default_value=(1,.8,.35,1); e.inputs['Emission Strength'].default_value=.6; go=mat('go','#f4c12c',.3,.1,0,coat=.6)
    X0,X1=-90,190
    for x in(X0,X1):
        tube([W(x,140),W(x,42)],.26,po); B(x,138,0,(6,6,4),po); B(x,126,0,(3.8,3.8,1.6),go); B(x,40,0,(4,4,1.6),go); B(x,33,0,(5.4,5.4,6.4),gl); B(x,26,0,(5.6,5.6,2.2),po); B(x,22.6,0,1.6,go)
    cl=[mat('f%d'%i,k,.75,.45,.15) for i,k in enumerate(COLS)]; st=mat('st','#fffaf0',.7,.2,.1); f=lambda t:(X0+(X1-X0)*t,46+30*(1-(2*t-1)**2)); f2=f
    tube([W(*f(i/40),1) for i in range(41)],.07,st)
    for i in range(15):
        x,y=f((i+.5)/15); x2,y2=f((i+.52)/15); a=math.atan2(y2-y,x2-x); c,sn=math.cos(a),math.sin(a); P=[(-6.6,0),(6.6,0),(0,14.4)]; P=[W(x+u*c-v*sn,y+u*sn+v*c,2) for u,v in P]
        me=bpy.data.meshes.new('f'); me.from_pydata([*map(tuple,P)],[],[(0,1,2)]); o=bpy.data.objects.new('f',me); bpy.context.collection.objects.link(o); o.data.materials.append(cl[i%6]); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.14; q.offset=0; q=o.modifiers.new('b','BEVEL'); q.width=.065; q.segments=4; q.limit_method='NONE'
    b=(-100,18,200,144); camera(*b,4); render(OUT+'photo.bunting.png'); save('bunting',b)
J=dict(cloud1=lambda:cloud('cloud1',((28,26,9),(42,18,13),(60,15,14.4),(75,25,10))),cloud2=lambda:cloud('cloud2',((32,25,9),(50,18,14),(68,24,10))),sun=sun,hills=hills,plaza=plaza,bunting=bunting)
if __name__=='__main__':
    for k in(sys.argv[1:] or J): J[k]()

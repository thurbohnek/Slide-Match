import sys,json,os,math,random
sys.path[:0]=['/home/user/skyv/art/lib']
from studio import *
D='/home/user/skyv/art/out/fx/'; os.makedirs(D,exist_ok=True)
def scene(half,samples=40,k=1.0):
    """a fresh studio: camera shows (-half..half) SVG units round 0,0 (world origin at W(50,50))"""
    reset(samples); lights(k,(0,0,5))
def cam(x0,y0,x1,y1,ppu): return camera(50+x0,50+y0,50+x1,50+y1,ppu)
def Q(x,y,d=0): return W(50+x,50+y,d)
def out(name,box):
    render(D+name+'.png')
    import fcntl
    with open(D+'.lock','w') as L:
        fcntl.flock(L,fcntl.LOCK_EX); p=D+'boxes.json'; B=json.load(open(p)) if os.path.exists(p) else {}
        B['fx.'+name]=box; json.dump(B,open(p,'w'))
    os.replace(D+name+'.png',D+'fx.'+name+'.png')
def clear():
    for o in list(bpy.data.objects):
        if o.type not in('LIGHT','CAMERA'): bpy.data.objects.remove(o,do_unlink=True)
def extr(pts,depth,m,bev=.12,sub=2,loc=(0,0,5)):
    """plump extruded outline (world x,z), rounded edges"""
    n=len(pts); v=[(x,-depth,z) for x,z in pts]+[(x,depth,z) for x,z in pts]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new('e'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('e',me); bpy.context.collection.objects.link(o)
    o.location=loc; b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=5; b.limit_method='ANGLE'; b.angle_limit=.5
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    return o

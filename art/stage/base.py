import sys,math,random,os,json; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
OUT='/home/user/skyv/art/out/stage/'; os.makedirs(OUT,exist_ok=True)
def boxes(pack,d):
    import fcntl
    p=f'/home/user/skyv/art/out/{pack}/boxes.json'; B=json.load(open(p)) if os.path.exists(p) else {}
    B.update(d); json.dump(B,open(p,'w'))
def slab(x0,y0,x1,y1,rad,depth,m,y=0,bev=.35,seg=5):
    """rounded slab in SVG units; depth & bev in world units; front face at -y-depth"""
    c=bpy.data.curves.new('s','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=max(.001,depth/2-bev); c.bevel_depth=bev; c.bevel_resolution=seg; c.offset=-bev
    pts=[]; r=rad
    for cx,cy,a0 in ((x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)):
        for i in range(9): a=math.radians(a0+i*90/8); pts.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
    for i,(px,py) in enumerate(pts): s.points[i].co=((px-50)/10,(100-py)/10,0,1)
    o=bpy.data.objects.new('s',c); bpy.context.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); o.location=(0,-y-depth/2,0); c.materials.append(m)
    return o

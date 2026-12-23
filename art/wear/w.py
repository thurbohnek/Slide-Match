"""WEAR kit: accessories modelled round the figure's vertical axis, rendered at many angles, cut by the head/body (holdout),
with the soft contact shadow they throw on the figure baked in. Coordinates: P(x,y,d) x right of the axis, y SVG, d towards us."""
import sys,os,json,time,math; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
from mathutils import Matrix
from PIL import Image
import numpy as np
HONEY='#f4a72c'; GOLD='#f4c430'; CREAM='#fff4dc'
P=lambda x,y,d=0:W(50+x,y,d)
BODY=[(38.4,5,4.4,.6),(39.6,8.6,6.9,.8),(42,11.6,9.0,1),(46,12.6,10.3,1),(50,13.2,11.2,.9),(58,14.2,11.6,.8),(66,15.2,11.3,.8),(70,15.7,10.6,.8),(73.6,14.8,10.2,.6),(76.2,11,8,.4),(77.6,5,4,.2)]   # y,hw,hd,off
_m={}
def M(hexc,kind='felt',**k):
    key=(hexc,kind,str(k))
    if key in _m: return _m[key]
    pre={'felt':dict(rough=.72,sheen=.45,sss=.12,bump=.25),'knit':dict(rough=.85,sheen=.5,sss=.1,bump=.8,scale=9),'vinyl':dict(rough=.42,sheen=.05,sss=.1,coat=.35),
      'gloss':dict(rough=.22,sheen=0,sss=.05,coat=1),'metal':dict(rough=.28,sheen=0,sss=0,metal=.55,coat=.6),'wood':dict(rough=.6,sheen=.1,sss=.05,bump=.35,scale=6),
      'leather':dict(rough=.5,sheen=.15,sss=.05,bump=.2,coat=.15)}[kind]
    pre={**pre,**k}; _m[key]=mat('m%d'%len(_m),hexc,**pre); return _m[key]
def objs(): return [o for o in bpy.context.scene.objects if o.type in('MESH','CURVE')]
def lathe(rows,m,c=(0,0),seg=40,sub=2):
    """rows (y,hw,hd,off) round the axis at x=c[0], depth c[1]"""
    return loft([(50+c[0],y,w,d,o+c[1]) for y,w,d,o in rows],m,seg,sub)
def mesh(v,f,m,sub=0,solid=0,bevel=0):
    me=bpy.data.meshes.new('x'); me.from_pydata([tuple(q) for q in v],[],f); me.update(); o=bpy.data.objects.new('x',me); bpy.context.collection.objects.link(o)
    if solid: q=o.modifiers.new('t','SOLIDIFY'); q.thickness=solid; q.offset=0
    if bevel: q=o.modifiers.new('b','BEVEL'); q.width=bevel; q.segments=4; q.limit_method='ANGLE'
    return _fin_(o,m,sub)
def _fin_(o,m,sub=0):
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    return o
def box(c,size,m,rot=(0,0,0),r=.12):
    """c=P(...), size in SVG units (w,h,depth)"""
    bpy.ops.mesh.primitive_cube_add(size=1,location=c); o=bpy.context.object; o.scale=(size[0]/10,size[2]/10,size[1]/10); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=rot; q=o.modifiers.new('b','BEVEL'); q.width=min(r,min(size)/20*.98); q.segments=5; return _fin_(o,m)
def torus(c,R,r,m,rot=(math.pi/2,0,0),scale=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(location=c,major_radius=R/10,minor_radius=r/10,major_segments=64,minor_segments=20,rotation=rot); o=bpy.context.object; o.scale=scale; return _fin_(o,m)
def flat(pts,c,m,th=.12,rot=(0,0,0),bevel=.05,sub=0):
    """extruded flat shape facing us: pts [(x,y)] SVG units about c"""
    n=len(pts); v=[(x/10,-th/2,-y/10) for x,y in pts]+[(x/10,th/2,-y/10) for x,y in pts]
    f=[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    o=mesh(v,f,m,bevel=bevel); o.location=c; o.rotation_euler=rot
    bpy.context.view_layer.objects.active=o
    for q in objs(): q.select_set(q is o)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    for p in o.data.polygons: p.use_smooth=abs(p.normal.y)<.5
    return o
def starpts(r,k=.5,n=5,a0=-math.pi/2): return [((r if i%2==0 else r*k)*math.cos(a0+i*math.pi/n),(r if i%2==0 else r*k)*math.sin(a0+i*math.pi/n)) for i in range(2*n)]
def ringat(y,R=BODY):
    if y<=R[0][0]: return R[0][1:]
    for a,b in zip(R,R[1:]):
        if y<=b[0]: k=(y-a[0])/(b[0]-a[0]); return tuple(p+(q-p)*k for p,q in zip(a[1:],b[1:]))
    return R[-1][1:]
def onbody(ph,y,out=0):
    """point on the body: ph radians round from the front (positive = our right)"""
    w,d,o=ringat(y); return P((w+out)*math.sin(ph),y,o+(d+out)*math.cos(ph))
def onhead(ph,y,out=0,hy=29):
    s=math.sqrt(max(0,1-((y-hy)/17)**2)); return P((17.4*s+out)*math.sin(ph),y,(17*s+out)*math.cos(ph))
def strap(path,width,th,m,n=96,cyc=True,tap=None):
    """ribbon on the body. path(t)->(ph,y); width in SVG units"""
    c=[onbody(*path(i/n),out=.35) for i in range(n if cyc else n+1)]; N=len(c); v=[]; f=[]
    for i in range(N):
        a=c[(i-1)%N] if cyc or i else c[0]; b=c[(i+1)%N] if cyc or i<N-1 else c[-1]; t=(b-a).normalized()
        ph,y=path(i/n); nr=Vector((math.sin(ph),-math.cos(ph),0)); s=t.cross(nr).normalized(); nr=s.cross(t).normalized(); w=width/20*(tap(i/n) if tap else 1)
        for q,h in ((-1,0),(-.86,th),(0,th*1.25),(.86,th),(1,0),(0,-th*.6)): v.append(c[i]+s*w*q+nr*h)
    for i in range(N if cyc else N-1):
        j=(i+1)%N
        for k in range(6): f.append((i*6+k,i*6+(k+1)%6,j*6+(k+1)%6,j*6+k))
    if not cyc: f+= [tuple(range(6))[::-1],tuple(range((N-1)*6,N*6))]
    return mesh(v,f,m,1)
def diag(y0,k):
    """closed slanted loop round the body: y=y0+k*x"""
    def path(t):
        ph=2*math.pi*t; y=y0
        for _ in range(12): y=max(41.5,min(74,y0+k*ringat(y)[0]*math.sin(ph)))
        return ph,y
    return path
def move(os,T):
    for o in os: o.matrix_basis=T@o.matrix_basis
def about(p,rx=0,ry=0,rz=0): return Matrix.Translation(p)@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')@Matrix.Rotation(rz,4,'Z')@Matrix.Translation(-p)
def tilt(fn,p,deg=0,back=0):
    """run fn, then tilt what it made about point p: deg clockwise on screen, back = lean backwards"""
    old=set(objs()); fn(); new=[o for o in objs() if o not in old]; move(new,about(p,math.radians(-back),math.radians(deg)))
def head(m): return [ball(P(0,29),(1.74,1.70,1.70),m),ball(P(0,31.6,8.2),(1.17,1.0,1.10),m)]
def onface(x,y,out=0):
    k=math.sqrt(max(0,1-(x/11.7)**2-((y-31.6)/11)**2)); return P(x,y,8.2+(10+out)*k+out*(1-k))
def body(m): return [lathe(BODY,m)]
headYaw=lambda a:a-27*math.sin(math.radians(a))
A8=[i*45 for i in range(8)]
A9=A16=[i*22.5 for i in range(16)]
ITEMS={}
def item(name,box,angs=(0,),cut='',sh=.55,pad=None):
    def d(fn): ITEMS[name]=(fn,box,angs,cut,sh); return fn
    return d
def run(pack,ppu=4,samples=24,only=None):
    """renders items -> art/out/<pack>/, boxes.json is merged"""
    out=f'/home/user/skyv/art/out/{pack}/'; os.makedirs(out,exist_ok=True); bj=out+'boxes.json'
    B=json.load(open(bj)) if os.path.exists(bj) else {}
    B={k:v for k,v in B.items() if os.path.exists(out+k+'.png')}
    for name,(fn,bx,angs,cut,sh) in ITEMS.items():
        if only and not any(name==o or (o.endswith('*') and name.startswith(o[:-1])) for o in only): continue
        t0=time.time(); _m.clear(); s=reset(samples); s.cycles.max_bounces=4; s.render.use_persistent_data=True; lights(1,(0,0,(100-(bx[1]+bx[3])/2)/10)); s.cycles.use_denoising=True
        fn(); it=objs(); hm=mat('hold','#888888')
        # cut: 'h' item sits on the head (turns with the head yaw about the head axis); 'b' on the body; 'n' on the body, also cut by the head
        hd=head(hm) if cut in('h','n') else []; bd=body(hm) if cut in('b','n') else []; hold=hd+bd
        cb=[o.matrix_basis.copy() for o in it]; hb=[o.matrix_basis.copy() for o in hd]; bb=[o.matrix_basis.copy() for o in bd]
        camera(*bx,ppu)
        for a in angs:
            R=Matrix.Rotation(math.radians(a),4,'Z'); H=Matrix.Rotation(math.radians(headYaw(a)),4,'Z')
            for o,b in zip(it,cb): o.matrix_basis=(H if cut=='h' else R)@b
            for o,b in zip(bd,bb): o.matrix_basis=R@b
            for o,b in zip(hd,hb): o.matrix_basis=(H if cut=='h' else R@Matrix.Translation((0,.1,0))@Matrix.Rotation(math.radians(headYaw(a)-a),4,'Z'))@b
            nm=f'{pack}.{name}'+('' if len(angs)==1 else '.%d'%round(a*10)); fp=out+nm+'.png'
            for o in it: o.visible_camera=True
            for o in hold: o.is_holdout=True; o.is_shadow_catcher=False
            s.cycles.samples=samples; s.render.resolution_percentage=100; render(fp); im=Image.open(fp).convert('RGBA')
            if hold and sh:
                for o in it: o.visible_camera=False
                for o in hold: o.is_holdout=False; o.is_shadow_catcher=True
                s.cycles.samples=12; s.render.resolution_percentage=50; render(out+'_sh%d.png'%os.getpid()); sa=np.asarray(Image.open(out+'_sh%d.png'%os.getpid()).convert('RGBA').resize(im.size,Image.BICUBIC)).astype(float)[...,3]/255*sh; sa[sa<.02]=0
                A=np.asarray(im).astype(float)/255; al=A[...,3]; oa=al+sa*(1-al); rgb=A[...,:3]*al[...,None]/np.maximum(oa,1e-6)[...,None]
                rgb+=np.array([.12,.05,.14])*((1-al)*sa/np.maximum(oa,1e-6))[...,None]
                im=Image.fromarray((np.dstack([rgb,oa]).clip(0,1)*255+.5).astype('uint8'),'RGBA'); im.save(fp)
            B[nm]=list(bx)
        old=json.load(open(bj)) if os.path.exists(bj) else {}; old.update(B); json.dump(old,open(bj,'w'))
        print(name,len(angs),'%.1fs'%(time.time()-t0),flush=True)
    if os.path.exists(out+'_sh%d.png'%os.getpid()): os.remove(out+'_sh%d.png'%os.getpid())
def main(pack,ppu=4):
    a=sys.argv[1:]; run(pack,ppu,only=a or None)

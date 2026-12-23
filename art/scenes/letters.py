import sys,json,os; from world import *
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
F=TTFont('/home/user/skyv/art/scenes/baloo.ttf'); GS=F.getGlyphSet(); CM=F.getBestCmap(); EM=F['head'].unitsPerEm
def glyph(ch):
    p=DecomposingRecordingPen(GS); GS[CM[ord(ch)]].draw(p); out=[];c=[]
    for op,a in p.value:
        if op=='moveTo': c=[a[0]]
        elif op=='lineTo': c.append(a[0])
        elif op=='qCurveTo':
            pts=list(a); st=c[-1]
            for i in range(len(pts)-1):
                q=pts[i]; e=pts[i+1] if i==len(pts)-2 else ((q[0]+pts[i+1][0])/2,(q[1]+pts[i+1][1])/2)
                for k in range(1,8): t=k/7; c.append(((1-t)**2*st[0]+2*t*(1-t)*q[0]+t*t*e[0],(1-t)**2*st[1]+2*t*(1-t)*q[1]+t*t*e[1]))
                st=e
        elif op=='curveTo':
            st=c[-1];p1,p2,e=a
            for k in range(1,11): t=k/10; c.append(tuple((1-t)**3*st[j]+3*t*(1-t)**2*p1[j]+3*t*t*(1-t)*p2[j]+t**3*e[j] for j in(0,1)))
        elif op=='closePath':
            if c[0]==c[-1]: c=c[:-1]
            out.append(c)
    return out
adv=lambda ch:F['hmtx'][CM[ord(ch)]][0]/EM
def curve(cs,size,ext,bev,off,mt):
    cu=bpy.data.curves.new('l','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=7; cu.offset=off
    for c in cs:
        s=cu.splines.new('POLY'); s.points.add(len(c)-1); s.use_cyclic_u=True
        for i,p in enumerate(c): s.points[i].co=(p[0]/EM*size/10,p[1]/EM*size/10,0,1)
    o=bpy.data.objects.new('l',cu); bpy.context.collection.objects.link(o); cu.materials.append(mt); return o
def place(o,sx,sy,rot,depth):
    """upright letter with a shear that shows its lower side"""
    from mathutils import Matrix
    S=Matrix(((1,0,0,0),(0,1,0,0),(0,.42,1,0),(0,0,0,1)))   # z += .42*y : further back = lower (y is away => negative)
    S[2][1]=-.42
    o.matrix_world=Matrix.Translation(W(sx,sy,0))@S@Matrix.Translation((0,-depth,0))@Matrix.Rotation(-math.radians(rot),4,'Y')@Matrix.Rotation(math.pi/2,4,'X')
import numpy as np
MD='/home/user/skyv/art/scenes/mesh/'
def mesh(p,f,h,pad,base,mt):
    v=np.stack([p[:,2]-pad,p[:,0]-h-1.5,base-p[:,1]],1)/10; a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]
    if (a*np.cross(b,c)).sum()<0: f=f[:,::-1]
    me=bpy.data.meshes.new('l'); me.from_pydata(v.tolist(),[],f.tolist()); me.update(); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); return studio._fin(o,mt)
def letter(n,x,y,rot,col):
    from mathutils import Matrix
    d=np.load(MD+n+'.npz'); a=mesh(d['ap'],d['af'],5.5,float(d['pad']),float(d['base']),m(col,.34,.2,coat=.5,sss=.1)); b=mesh(d['bp'],d['bf'],4.2,float(d['pad']),float(d['base']),m('#53306a',.5,.2,coat=.25))
    S=Matrix(((1,0,0,0),(0,1,0,0),(0,-.55,1,0),(0,0,0,1))); T=Matrix.Translation(W(x,y,0))@S; R=Matrix.Rotation(math.radians(rot),4,'Y')
    a.matrix_world=T@Matrix.Translation((0,-.42,0))@R; b.matrix_world=T@Matrix.Translation((0,.38,0))@R; return [a,b]
ADV=lambda n:float(np.load(MD+n+'.npz')['adv'])
def word(names,cx,cy,cols,rot,sp=1.2,jit=None):
    w=[ADV(n)+sp for n in names]; x=-(sum(w)-sp)/2; out=[]; r=math.radians(rot)
    for i,n in enumerate(names): dy=(jit or [0]*9)[i]; out.append(letter(n,cx+x*math.cos(r),cy+x*math.sin(r)+dy,rot+dy*1.2,cols[i%len(cols)])); x+=w[i]
    return out
def shoot(items,names,box,ppu,d):
    s=bpy.context.scene; lights(1.5,((box[0]+box[2])/20-5,0,10-(box[1]+box[3])/20)); camera(*box,ppu); B={}
    for it in items:
        for o in it: o.hide_render=True
    for it,n in zip(items,names):
        if len(sys.argv)>3 and n not in sys.argv[3:]: continue
        for o in it: o.hide_render=False
        render(d+n+'.png'); B[n]=list(box)
        for o in it: o.hide_render=True
    return B
if __name__=='__main__':
    what=sys.argv[1]; ppu=float(sys.argv[2]); d=f'/home/user/skyv/art/out/logo/' if what=='logo' else '/home/user/skyv/art/out/scenes/'; os.makedirs(d,exist_ok=True); M.clear(); SPH.clear(); reset(30)
    if what=='logo':
        I=word(['s%d'%i for i in range(5)],146,76,['#ffc02e'],-5,jit=[0,1.4,-1.4,1.4,0])
        am=letter('amp',279-ADV('amp')/2,65,6,'#fff6ea'); am[1].hide_render=True; am=[am[0],ball(W(282,53,0),(2.75,.75,2.75),m('#53306a',.5,.2,coat=.25)),ball(W(282,52,4),(2.35,.7,2.35),m('#f04a74',.3,.15,coat=.6))]; am[0].location.y-=1.0
        J=word(['m%d'%i for i in range(5)],180,151,['#f04a74','#ffa91f','#1fc98e','#48b7f8','#9a5cf0'],-2,jit=[0,1.4,-1.4,1.4,0])
        B=shoot(I+[am]+J,['logo.'+str(i) for i in range(11)],(0,-6,360,186),ppu,d); f=d+'boxes.json'
    else:
        P=word(['p%d'%i for i in range(8)],160,60,['#f04a74','#ffa91f','#1fc98e','#48b7f8','#9a5cf0','#ff8a4c'],-2,jit=[0,1.6,0,-1.4,.6,0,1.4,-1.4])
        B=shoot(P,['scenes.p%d'%i for i in range(8)],(0,-4,320,88),ppu,d); f=d+'boxes.json'
    o=json.load(open(f)) if os.path.exists(f) else {}; o.update(B); json.dump(o,open(f,'w'))

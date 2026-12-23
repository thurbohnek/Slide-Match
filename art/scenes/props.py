import sys,json,os; import world; from world import *
O='/home/user/skyv/art/out/'
def tilt(objs,deg,c):
    from mathutils import Matrix
    T=Matrix.Translation(c)@Matrix.Rotation(math.radians(deg),4,'X')@Matrix.Translation(-c)
    for o in objs: bpy.context.view_layer.update(); o.matrix_world=T@o.matrix_world
def objs(): return [o for o in bpy.context.collection.objects if o.type in('MESH','CURVE')]
def fresh(sp=30): M.clear(); world.SPH.clear(); reset(sp)
def out(pack,name,box,ppu,c=None,k=1.22):
    lights(k,c or ((box[0]+box[2])/20-5,0,10-(box[1]+box[3])/20)); camera(*box,ppu); d=O+pack+'/'; os.makedirs(d,exist_ok=True); n=pack+'.'+name; render(d+n+'.png')
    f=d+'boxes.json'; b=json.load(open(f)) if os.path.exists(f) else {}; b[n]=list(box); json.dump(b,open(f,'w')); print('OK',n,flush=True)
def rbox(sx,sy,w,h,d,mt,bev,y=0):  # svg centre, svg size
    p=W(sx,sy,0); return box((p.x,y,p.z),(w/10,d/10,h/10),mt,bev/10)
def sunlit(e=2.8,amb=.8):
    b=bpy.context.scene.world.node_tree.nodes.get('Background'); b.inputs[1].default_value=amb
    l=bpy.data.lights.new('sun','SUN'); l.energy=e; l.angle=.35; l.color=(1,.94,.85); o=bpy.data.objects.new('sun',l); bpy.context.collection.objects.link(o); o.rotation_euler=Vector((.55,.62,-.85)).to_track_quat('-Z','Y').to_euler()
def slab(w,d,h,z,mt,bev,x=20,r=None):
    """a stadium-shaped plate lying flat: top at z"""
    r=r or d/2; P=[]
    for cx,cy,a0 in((w/2-r,d/2-r,0),(-w/2+r,d/2-r,1),(-w/2+r,-d/2+r,2),(w/2-r,-d/2+r,3)):
        for k in range(17): a=(a0+k/16)*math.pi/2; P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    cu=bpy.data.curves.new('s','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=max(.001,h/2-bev); cu.bevel_depth=bev; cu.bevel_resolution=6; cu.offset=-bev
    q=cu.splines.new('POLY'); q.points.add(len(P)-1); q.use_cyclic_u=True
    for i,p in enumerate(P): q.points[i].co=(*p,0,1)
    o=bpy.data.objects.new('s',cu); bpy.context.collection.objects.link(o); o.location=(x,0,z-h/2); cu.materials.append(mt); return P
def stage(ppu):
    fresh(); Z=W(0,99).z; P=slab(53,6.4,.9,Z,m('#fff0d2',.6,.3),.4); slab(50.6,4.6,.3,Z+.1,m('#f6b04e',.65,.3),.14); slab(51.6,5.2,1.7,Z-.7,m('#d93a63',.7,.4),.2)
    for i in range(27):
        x=(i-13)*1.86+20; yy=-2.55 if abs(x-20)<23 else -2.55+(abs(x-20)-23)**2*.55; ball((x,yy,Z-1.15),(.86,.34,.74),m('#ef476f' if i%2 else '#fff0d2',.6,.4))
    for i in range(26):
        x=(i-12.5)*1.9+20; ball((x,-3.2 if abs(x-20)<22.5 else -3.2+(abs(x-20)-22.5)**2*.35,Z-.45),.2,m('#ffc94a',.3,0,coat=.6,emit=.35,ecol='#ffb020'))
    tilt(objs(),24,W(250,99)); sunlit(1.75,.62)
    camera(-22,74,522,136,ppu); d=O+'logo/'; render(d+'logo.stage.png'); f=d+'boxes.json'; b=json.load(open(f)) if os.path.exists(f) else {}; b['logo.stage']=[-22,74,522,136]; json.dump(b,open(f,'w')); print('OK stage')
S=lambda c,r=.6,**k: m(c,r,.3,**k)
def clouds(ppu):
    for n,L in (('c1',[(0,0,2.1),(-2.3,-.35,1.5),(2.4,-.3,1.65),(1,.9,1.5),(-1.1,.8,1.3),(4.1,-.75,1.0),(-3.9,-.7,.95)]),('c2',[(0,0,1.7),(-1.9,-.4,1.15),(1.9,-.35,1.3),(.5,.8,1.1),(3.3,-.65,.8)])):
        fresh(); c=W(50,50)
        for a,b,r in L: ball((c.x+a,0,c.z+b),(r,r*.75,r*.86),m('#ffffff',1,.5,sss=.2,emit=.10))
        out('logo',n,(-8,16,112,74),ppu,k=1.35)
    fresh(); ball(W(50,50),2.2,m('#fff0c4',.8,.2,emit=.35)); [ball(W(x,y,z),(r,r*.3,r),m('#f0d79a',.9,emit=.2)) for x,y,z,r in((42,43,18,.42),(58,52,20,.55),(46,61,18,.34),(60,39,17,.26))]; out('logo','moon',(24,24,76,76),ppu*1.2)
def disc(top,rim,ring=None,h=11,scal=False,ppu=2.2,name='',icon=None):
    fresh(); c=W(50,50); a=cone((c.x,0,c.z-h/10),4.0,4.0,h/10,m(rim,.45,.2,coat=.35),64,.3); objs_=[]
    if scal:
        for i in range(14): q=2*math.pi*i/14; ball((c.x+3.95*math.cos(q),3.95*math.sin(q),c.z-h/20),(.72,.72,h/22),m(rim,.45,.2,coat=.35))
    cone((c.x,0,c.z-.16),3.42,3.36,.34,m(top,.6,.3,coat=.15),64,.13)
    if ring: tube([(c.x+3.42*math.cos(i*math.pi/12),3.42*math.sin(i*math.pi/12),c.z+.04) for i in range(24)],.17,m(ring,.35,.1,coat=.5),True)
    tilt(objs(),52,c); out('scenes',name,(3,8,97,98),ppu)
def nodes(ppu):
    disc('#fffaf0','#e9d3b4',None,name='n.open',ppu=ppu); disc('#ffe5a6','#f2a127','#ffc750',name='n.done',ppu=ppu); disc('#ffc243','#ee8d1a','#fff0c0',14,name='n.cur',ppu=ppu); disc('#e3d9d6','#c3b4b6',None,8,name='n.lock',ppu=ppu)
    disc('#fff1e0','#e8703a','#ffb27a',scal=True,name='n.hopen',ppu=ppu); disc('#ffe5a6','#e8703a','#ffc750',scal=True,name='n.hdone',ppu=ppu); disc('#ffc243','#e05a35','#fff0c0',14,True,name='n.hcur',ppu=ppu); disc('#e3d9d6','#c3b4b6',None,8,True,name='n.hlock',ppu=ppu)
    disc('#ffe27a','#ffb400','#fff6d0',14,True,name='n.gold',ppu=ppu); disc('#ffffff','#9fd0f2',None,name='n.ice',ppu=ppu)
    for n,c,k in (('s.on','#ffc95a','#f0a02c'),('s.off','#f3eadd','#cbbba8')):
        fresh(); p=W(50,50); ball(p,(3.6,2.9,.9),m(c,.6,.3,coat=.2)); tilt(objs(),50,p); out('scenes',n,(8,18,92,82),.9)
def flags(ppu):
    for n,c in (('f.won','#1fc98e'),('f.cur','#ef476f'),('f.open','#fff0d6'),('f.fest','#ffc43d')):
        fresh(); a,b=W(30,88),W(30,16); tube([a,b],.28,m('#fff0d6' if n!='f.open' else '#c98b4b',.5)); ball(b,.48,m('#ffd257',.3,coat=.5)); ball(a,(1.1,.8,.35),m('#6fc46a',.9,.5))
        v=[];f=[];K=12
        for i in range(K+1):
            t=i/K; x=b.x+.2+t*4.4; y=-.35*math.sin(t*4.4); hh=1.35*(1-t*.62) if n!='f.fest' else 1.35
            for j in range(5): v.append((x,y,b.z-1.8+hh*(j/2-1)))
        for i in range(K):
            for j in range(4): q=i*5+j; f.append((q,q+5,q+6,q+1))
        me=bpy.data.meshes.new('f'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('f',me); bpy.context.collection.objects.link(o); world.studio._fin(o,m(c,.7,.4)); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.3; q.offset=0; q=o.modifiers.new('b','BEVEL'); q.width=.13; q.segments=3; q=o.modifiers.new('u','SUBSURF'); q.levels=q.render_levels=1
        out('scenes',n,(12,4,88,96),ppu*.8)
def sign(ppu):
    fresh(); tube([W(50,96),W(50,12)],.42,m('#a8703f',.7)); ball(W(50,10),.62,m('#ffd257',.3,coat=.5))
    for y,c,s in((28,'#ef476f',-1),(52,'#48b7f8',1)):
        p=W(50+s*8,y,6); v=[(-3.1,-1.02),(2.2,-1.02),(3.7,0),(2.2,1.02),(-3.1,1.02)]; v=[(p.x+s*a,p.z+b) for a,b in v]; V=[(a,-.95,b) for a,b in v]+[(a,-.45,b) for a,b in v]; F=[(0,1,2,3,4),(9,8,7,6,5)]+[(i,i+5,(i+1)%5+5,(i+1)%5) for i in range(5)]
        me=bpy.data.meshes.new('f'); me.from_pydata(V,[],F); me.update(); me.validate(); o=bpy.data.objects.new('f',me); bpy.context.collection.objects.link(o); world.studio._fin(o,m(c,.5,.3,coat=.3)); q=o.modifiers.new('b','BEVEL'); q.width=.2; q.segments=5; q.limit_method='NONE'
        tube([W(50-s*12,y,11),W(50+s*22,y,11)],.13,m('#fff6ea',.5))
    for x,r in((40,.8),(50,1.1),(61,.85)): ball(W(x,96),(r*1.2,r,r*.8),m('#5fc274',.9,.5,.4,9))
    out('scenes','sign',(6,0,94,104),ppu)
def plaza(ppu):
    for win_ in(0,1):
        fresh(); h=lambda x,y:1.25+.03*math.sin(x*.7)+(.31*y if y<0 else .0)+ (2.6*sm(1,16,y)*(1+.35*math.sin(x*.24+1.2)) if y>1 else 0)
        ground(h,'#7ecb6e' if not win_ else '#eef6ff',62,-16,30,120,.3,c2='#97d97e' if not win_ else '#dcecff')
        for x,rc,wc,t in((3.1,'#ef6a7f','#ffe9c9',1),(7.2,'#5aa9ee','#fff3e0',1),(32.7,'#ffb23d','#ffe3d0',1),(37.0,'#9a6ae8','#ffeccf',1)):
            sx=x-5; house(sx,.6,h,2.7,1.9,rc,wc); 
            if win_: z=h(sx,.6)-.3; roof(sx,.5,z+2.42,3.4,2.9,2.05,m('#ffffff',.9,.6))
        for x,y,s,c in((-4.7,2,1.1,'#4fb765'),(4.6,3,1.1,'#58bd68'),(25.6,3,1.1,'#4fb765'),(30,3.4,.9,'#58bd68'),(35.2,2.6,1.0,'#43ab62'),(0.4,3,1.0,'#58bd68'),(10,7,1.2,'#58bd68'),(20,7,1.2,'#4fb765')):
            (pine(x,y,h,s*1.15,snow=True) if win_ else tree(x,y,h,s,c))
        pc='#f6ddb0' if not win_ else '#d3e2f3'
        path(h,[(-3,-.8),(1.5,-3.6),(8,-6.2),(15,-7.2),(22,-6.2),(29,-3.4),(32.4,-.8)],1.1,pc,.03); path(h,[(1.6,-.6),(4,-3.4),(8.4,-5.8)],.7,pc,.03); path(h,[(27.8,-.6),(25,-3.4),(21.6,-5.8)],.7,pc,.03)
        if not win_: flowers(h,34,-4,34,-11,-2,['#ff7a9a','#ffc43d','#fff6ea'],5,.8,lambda x,y: abs(y+6)<1.9 or 4<x<26)
        sunlit(1.9,.62)
        camera(0,10,400,130,ppu); n='scenes.plaza'+('w' if win_ else ''); d=O+'scenes/'; render(d+n+'.png'); f=d+'boxes.json'; bx=json.load(open(f)) if os.path.exists(f) else {}; bx[n]=[0,10,400,130]; json.dump(bx,open(f,'w')); print('OK',n,flush=True)
def corner(ppu):
    fresh(); h=lambda x,y:-.2+.02*x; sunlit(2.3,.68)
    tree(-2.0,3,lambda x,y:.6,3.0,'#4fb765'); 
    for x,y,z,s_,c,d in((-4.4,0,1.5,2.2,'#43ab62','#ff8fae'),(1.6,1,.9,2.3,'#58bd68','#ffc43d'),(6.4,.5,0,1.7,'#4fb765','#fff6ea'),(-1.0,-3,-.5,1.7,'#66c873',None),(10,.4,-.6,1.2,'#58bd68','#ff8fae')): bush(x,y,lambda a,b,z=z:z,s_,c,d)
    r=random.Random(8)
    for i in range(24): x=r.uniform(-5,13); flower(x,-5-r.random()*2,lambda a,b,x=x:-.9+r.random()*.9-max(0,x)*.05,['#ff7a9a','#ffc43d','#fff6ea','#9a7af0'][i%4],r.uniform(1.7,2.6))
    c=(0,0); s=bpy.context.scene; camera(0,-10,190,120,ppu); n='scenes.corner'; d=O+'scenes/'; render(d+n+'.png'); f=d+'boxes.json'; b=json.load(open(f)); b[n]=[0,-10,190,120]; json.dump(b,open(f,'w')); print('OK corner')
if __name__=='__main__':
    k=float(sys.argv[1])
    for a in sys.argv[2:]: {'stage':lambda:stage(2.4*k),'clouds':lambda:clouds(3*k),'nodes':lambda:nodes(2.1*k),'flags':lambda:flags(1.6*k),'sign':lambda:sign(2.4*k),'corner':lambda:corner(4.4*k),'plaza':lambda:plaza(2.6*k)}[a]()

"""art/blend.sh art/folk/pets.py <kind> <coat>[,coat..] [ppu] [samples] : pet parts -> art/out/pets/*.png (+ boxes merged by petbox)"""
import sys,math,json,os,fcntl; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
from mathutils import Matrix
PAL={'dog':[dict(b='#d9a25b',d='#a8692c',l='#f6e2c0'),dict(b='#8a5a3b',d='#5e3a22',l='#e8c9a4'),dict(b='#f3ece2',d='#7a5236',l='#ffffff',sp='#7a5236'),
 dict(b='#3b3233',d='#1e1819',l='#c98b4b'),dict(b='#c9c2b8',d='#8b8178',l='#f4f0ea'),dict(b='#e8b77a',d='#c47a3a',l='#fff3dd')],
'cat':[dict(b='#f0a04b',d='#c46a1e',l='#ffe3c2',st=1),dict(b='#9aa0ad',d='#666c7a',l='#e6e8ee',st=1),dict(b='#3a3236',d='#1e1a1c',l='#6b5f66'),
 dict(b='#f6f1ea',d='#c9bcae',l='#ffffff'),dict(b='#f6f1ea',d='#3a3236',l='#ffffff',sp='#f0a04b'),dict(b='#e2cfb0',d='#a88f6a',l='#fff6e6',st=1)],
'duck':[dict(b='#ffd84a',d='#e0a91a',l='#fff3a8',k='#ff9a2e'),dict(b='#f8f6f0',d='#cfc8bc',l='#ffffff',k='#ff9a2e'),dict(b='#c08a55',d='#7a5532',l='#e9caa2',k='#f2b23a',hd='#2f8a5a')]}
COLLARS=['#e94f4f','#2d6cdf','#1fc98e','#a46cf0','#ffb703']
OUT='/home/user/skyv/art/out/pets/'
def mul(c,k): return '#%02x%02x%02x'%tuple(min(255,int(int(c[i:i+2],16)*k)) for i in (1,3,5))
def B(x,y,d,r,m,rot=(0,0,0)): return ball(W(x,y,d),tuple(v/10 for v in r) if hasattr(r,'__len__') else r/10,m,rot)   # r=(x, depth, height)
def T(p,r,m):
    R=[v/10 for v in r] if hasattr(r,'__len__') else [r/10]*len(p)
    for q,v in((p[0],R[0]),(p[-1],R[-1])):
        if v>.05: ball(W(*q),v,m)
    return tube([W(*q) for q in p],R,m)
def fuse(m,n0,vox=.075,it=10):
    '''melt everything made since n0 that has material m into one soft body'''
    bpy.context.view_layer.update(); ob=[o for o in bpy.data.objects if o not in n0 and o.type in('MESH','CURVE') and o.data.materials and o.data.materials[0]==m]
    if not ob: return
    bpy.ops.object.select_all(action='DESELECT')
    for o in ob: o.select_set(True)
    bpy.context.view_layer.objects.active=ob[0]; bpy.ops.object.convert(target='MESH'); 
    if len(ob)>1: bpy.ops.object.join()
    o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; r.use_smooth_shade=True
    q=o.modifiers.new('q','SMOOTH'); q.factor=.5; q.iterations=it
    return o
def turn(objs,cx,cy,yaw=0,roll=0,pitch=0,cd=0):
    bpy.context.view_layer.update(); c=W(cx,cy,cd)
    M=Matrix.Translation(c)@Matrix.Rotation(math.radians(roll),4,'Y')@Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Rotation(math.radians(pitch),4,'X')@Matrix.Translation(-c)
    for o in objs: o.matrix_world=M@o.matrix_world
R3=math.radians
class Pet:
    def __init__(s,kind,i):
        C=s.C=PAL[kind][i]; s.k=kind; s.cat=kind=='cat'
        dark=C['b'] in('#3b3233','#3a3236'); base=mul(C['b'],1.45) if dark else C['b']
        s.b=mat('b',base,.75,.55,.1,.22,34); s.far=mat('far',mul(base,.80),.8,.4,.1,.2,34); s.d=mat('d',C['d'] if not dark else mul(C['d'],1.6),.8,.5,.08,.22,34)
        s.l=mat('l',C['l'],.75,.4,.12,.15,34); s.sp=mat('sp',C['sp'],.8,.5,.08,.2,34) if C.get('sp') else None
        s.ink=mat('ink','#1d1416',.1,0,0,coat=1); s.w=mat('w','#ffffff',.3,0,0); s.w.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,1,1,1); s.w.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.6
        s.pk=mat('pk','#ff9fb2',.6,.2,.2); s.nose=mat('no','#ff8fa3',.35,0,.2,coat=.4); s.tg=mat('tg','#ff6f8e',.4,0,.3); s.bl=mat('bl','#ff8c9c',.8,.2,.2)
        s.mo=mat('mo','#4a2530',.5,0,0); s.k_=mat('k',C.get('k','#ff9a2e'),.4,.05,.15,coat=.35); s.hd=mat('hd',C['hd'],.4,.5,.05,.08,coat=.5) if C.get('hd') else s.b
    def eyes(s,dx,y,d,r,closed):
        for q in(-1,1):
            if closed: T([(50+q*dx-r*1.15,y-.2,d+.5),(50+q*dx,y+r*.9,d+1.2),(50+q*dx+r*1.15,y-.2,d+.5)],.55,s.ink)
            else: B(50+q*dx,y,d,(r,r*.62,r*1.18),s.ink); B(50+q*dx+(.7 if q<0 else .3),y-1.25,d+r*.44,(.8,.3,.88),s.w); q<0 and B(50+q*dx-.9,y+1.2,d+r*.46,(.42,.2,.42),s.w)
    def head(s,closed,yaw=0,roll=0,pitch=0,at=(50,45)):
        """built facing the camera at (50,45), then turned and moved"""
        n0=set(bpy.data.objects); y=45
        if s.k=='dog':
            B(50,y,0,(15.6,14.6,14.8),s.b)
            B(50,y+6.2,10.6,(8.8,7.4,6.6),s.l); B(50,y+10,9,(5.6,5.6,3.6),s.l)
            B(50,y+2.6,17.2,(3.5,2.3,2.5),s.ink); B(49,y+1.5,19.1,(.9,.4,.55),s.w)
            T([(45.4,y+7.0,17.0),(47.2,y+9.3,17.2),(50,y+7.6,18),(52.8,y+9.3,17.2),(54.6,y+7.0,17.0)],.42,s.mo)
            if not closed: B(50,y+10.6,15.6,(2.3,1.6,2.9),s.tg,(R3(12),0,0))
            for q in(-1,1):
                B(50+q*14.2,y+2.6,2,(4.6,6.2,10.4),s.d,(0,R3(-q*14),0)); B(50+q*11.8,y-8,0,(4.6,5.4,4),s.d)
            s.eyes(6.4,y-2.6,13,2.5,closed)
            if s.C['l']=='#c98b4b':
                for q in(-1,1): B(50+q*5.6,y-7.6,11.8,(2.1,1.4,1.4),s.l)
            if s.sp: B(56.4,y-3.4,6.2,(7,8.2,7.4),s.sp)
            for x,h,r in((-2.4,-16,1.7),(.6,-17,2.1),(3.2,-15.8,1.6)): B(50+x,y+h+1.4,3,(r,2.4,r*1.25),s.b)
        elif s.cat:
            B(50,y,0,(16,14,13.8),s.b)
            for q in(-1,1):
                T([(50+q*8.4,y-7,0),(50+q*10.6,y-14,0),(50+q*12.2,y-20.6,-.5)],[6.4,4.4,1.3],s.b)
                T([(50+q*8.9,y-9.6,4.6),(50+q*10.6,y-13.6,3.6),(50+q*11.8,y-17.6,1.8)],[3.4,2.6,.8],s.pk)
                B(50+q*2.7,y+5.4,12.2,(3.7,3.2,3),s.l)
                for j,(a,b) in enumerate(((3.6,2.2),(5.6,6.2))): T([(50+q*5,y+4.6+j*1.5,13.6),(50+q*11,y+a+.6,13.4),(50+q*18,y+b,11)],[.3,.24,.12],s.w)
                B(50+q*10.4,y+4.6,9.4,(2.5,1,1.7),s.bl,(0,0,R3(q*38)))
            B(50,y+8.6,10.8,(3.4,3,2.2),s.l); B(50,y+3,15,(1.9,1.2,1.35),s.nose)
            T([(47,y+6.9,15.2),(48.4,y+8.1,15),(50,y+6.4,15.4),(51.6,y+8.1,15),(53,y+6.9,15.2)],.34,s.mo)
            s.eyes(6.5,y-1.8,12.2,2.75,closed)
            f=lambda x,yy:14.3*math.sqrt(max(0,1-(x/16.2)**2-(yy/14)**2))
            if s.C.get('st'):
                for x,a,b in((-4.4,-12,-7),(0,-13,-6.4),(4.4,-12,-7)): T([(50+x*k,y+a+(b-a)*t,f(x*k,a+(b-a)*t)-.1) for t,k in((0,.8),(.35,.95),(.7,1),(1,1))],[.5,1,.95,.35],s.d)
                for q in(-1,1):
                    for yy in(1,5): T([(50+q*x,y+yy+(x-13)*.15,f(x,yy)+.1) for x in(12,13.4,14.8)],[.35,.8,.5],s.d)
            if s.sp: B(43.4,y-6.2,4.8,(7,7.9,6.6),s.sp); B(57.6,y-9.4,2.4,(5,7,4.4),s.d)
        else:
            B(50,y,0,(13,12.4,12.6),s.hd)
            B(50,y+4.2,11.6,(6.8,7.6,2.5),s.k_,(R3(6),0,0)); B(50,y+6.2,10.4,(5.4,6,1.7),s.k_)
            for q in(-1,1): B(50+q*8.4,y+3.4,8.4,(2.3,1,1.6),s.bl,(0,0,R3(q*42))); B(50+q*1.7,y+2.6,16.6,(.4,.4,.3),s.mo)
            s.eyes(5.6,y-2.2,10.4,2.5,closed)
            for a,b,c in((-3,-16.5,1.3),(.2,-19,1.6),(3.2,-17,1.2)): T([(50+a*.2,y-11,0),(50+a*.7,y+b+3,0),(50+a*1.6+1,y+b,1)],[c*1.3,c,.5],s.hd)
            if s.C.get('hd'): 
                pass
        ob=[o for o in bpy.data.objects if o not in n0]; turn(ob,50,45,yaw,roll,pitch)
        dx=W(at[0],at[1])-W(50,45); bpy.context.view_layer.update()
        for o in ob: o.location=o.location+dx
    def stripes(s,cx,cy,rx,ry,rd,xs,a0=-75,a1=5):
        for x in xs:
            k=math.sqrt(1-(x/rx)**2); T([(cx+x+.6*i,cy-(ry*k+.05)*math.sin(R3(-a)),(rd*k+.05)*math.cos(R3(a))) for i,a in enumerate([a0+(a1-a0)*j/4 for j in range(5)])],[.5,1.1,1.25,1.05,.4],s.d)
    def paw(s,x,y,d,m,w): B(x,y,d,(w,w*1.15,w*.72),m)
    # ── parts ──
    def side_body(s):
        c=s.cat; B(50,64,0,(21.5 if c else 23,9.6 if c else 11.4,10.6 if c else 12.6),s.b)
        B(64,60,1,(10,9,11.4),s.b); B(35,63.6,.5,(9.6,9.6,11),s.b); B(53,69.4,4,(14,7,5),s.l); B(70,62,3.4,(5.6,6.4,8),s.l)
        if s.C.get('st'): s.stripes(50,64,21.5,10.7,9.8,(-10,-2,6))
        if s.sp: B(43,59.6,4.4,(8,7,6.4),s.sp); B(32,66,5.6,(4.6,4.6,4),s.d if c else s.sp)
    def leg(s,m,l):
        w=3.1 if s.cat else 3.8; T([(50,68,0),(50,80,0),(50.4,93,0)],[w*1.35,w*1.02,w],m); s.paw(51.8,93.6,.6,l,w*1.3)
    def tail(s):   # pivot (29,60)
        if s.cat: T([(33,63,0),(20,64,0),(13,55,0),(15,42,0),(21,34,0)],[2.6,2.9,2.8,2.7,2.3],s.b); (s.C.get('st') or s.sp) and T([(14.6,43,0),(17,37.6,0),(21,33.6,0)],[2.95,2.9,2.5],s.d)
        else: T([(34,62,0),(24,58,0),(17,50,0),(17.6,41,0)],[3.4,3.6,3.2,1.7],s.b); T([(17,47,0),(16.8,43,0),(18,39.6,0)],[3.1,2.7,1.3],s.l)
    def sit_side(s):
        w=3.1 if s.cat else 3.8
        T([(60,72,-4),(61,84,-4),(61.6,93,-4)],[w*1.3,w,w],s.far); s.paw(63,93.8,-3,s.far,w*1.3)
        T([(44,80,0),(52,70,0),(60,58,0)],[14,12.6,9.4],s.b); B(43,83,3,(15.4,11,12),s.b); s.paw(50,93.6,9,s.l,w*1.5)
        B(63.6,67,3.4,(6,7.6,10),s.l,(0,R3(-14),0))
        T([(64,70,3),(65,83,4),(65.4,93,4)],[w*1.35,w*1.02,w],s.b); s.paw(67,93.8,5,s.l,w*1.3)
        if s.C.get('st'): s.stripes(43,83,15.4,12,14.2,(-5,2),-60,10)
        if s.sp: B(39,79,8.6,(7.4,6,6),s.sp)
    def sleep_side(s):
        B(47,85,0,(27,14,11.4),s.b); B(32,85.6,2,(13,13,10.6),s.b); B(58,90,8,(15,7,5),s.l)
        t=2.8 if s.cat else 3.4; T([(22,84,0),(20,92,8),(34,94.4,13),(52,94,13.6),(62,92.6,13)],[t,t*1.05,t,t*.95,t*.6],s.b)
        if s.cat and (s.C.get('st') or s.sp): T([(54,94,13.7),(59,93.4,13.5),(63,92.6,13)],[t*1.08,t,t*.7],s.d)
        s.paw(80,93,10,s.l,4.6); s.paw(71,93.8,13,s.l,4.6)
        if s.C.get('st'): s.stripes(45,85,26,11.6,14.4,(-14,-5,4),-80,-10)
        if s.sp: B(40,79.6,6.6,(9,8,5.6),s.sp)
        s.head(True,24,14,8,at=(73,79))
    def front_tail(s):   # pivot (62,88)
        if s.cat: T([(58,89,-8),(74,91,-8),(82,82,-8),(79,71,-8),(84,62,-8)],[2.7,2.9,2.8,2.7,2.2],s.b); (s.C.get('st') or s.sp) and T([(80.2,72,-8),(81,66.6,-8),(84.2,61.6,-8)],[2.95,2.9,2.4],s.d)
        else: T([(58,88,-8),(70,87,-8),(77,79,-8),(78,70,-8)],[3.4,3.6,3.2,1.6],s.b); T([(77.4,75,-8),(78,71.6,-8),(78.2,68.6,-8)],[2.9,2.6,1.2],s.l)
    def front_body(s,jump=False):
        w=3.3 if s.cat else 4
        T([(50,56,0),(50,68,0),(50,80,0)],[9.6,12.6,14.6],s.b); B(50,72,7.6,(8.2,6.6,11.4),s.l)
        for q in(-1,1):
            if jump: B(50+q*10.6,86,2,(7.4,8,7),s.b); s.paw(50+q*12.6,92,6,s.l,w*1.45); T([(50+q*7.4,69,7),(50+q*13,65,11),(50+q*17,60,12)],[w*1.25,w*1.05,w],s.b); s.paw(50+q*18,58,12.6,s.l,w*1.2)
            else: B(50+q*12.6,85.6,1,(9.6,10,9),s.b); s.paw(50+q*15,93.4,8.6,s.l,w*1.4); T([(50+q*5.8,74,9.4),(50+q*6,84,11.4),(50+q*6,92.6,12)],[w*1.2,w,w*.98],s.b); s.paw(50+q*6.2,93.6,13.4,s.l,w*1.24)
        if s.sp: B(59.4,70,4.4,(5.4,7,7),s.sp)
        if s.C.get('st'):
            for q in(-1,1):
                for y,a in((67,10.9),(74,12.5)): T([(50+q*a,y-1,6.6),(50+q*(a+1.4),y,3),(50+q*(a+1.6),y+.4,-1)],[.4,1.1,.6],s.d)
    def sleep_front(s):
        B(50,86,0,(26,14,10.4),s.b); B(34,86.6,2,(11,12,9.4),s.b); B(66,86.6,2,(11,12,9.4),s.b)
        t=2.8 if s.cat else 3.4; T([(72,88,0),(80,90,8),(74,95,12),(62,95,13)],[t,t,t,t*.7],s.d if s.sp and s.cat else s.b)
        s.head(True,0,6,6,at=(49,77)); s.paw(38,93.4,14.6,s.l,4.6); s.paw(60,93.6,14.6,s.l,4.6)
    # duck
    def dk_body(s):   # side, centre y 70
        T([(26,60,0),(34,66,0),(46,71,0),(58,69,0),(64,63,0)],[1.6,8,13.2,12.6,8.4],s.b); T([(30,63,0),(25.6,58.6,0),(28,54.6,0)],[3.2,2,.8],s.d if s.C.get('hd') else s.b)
        B(56,76,3,(11,9.6,7.6),s.l)
        T([(61,65,0),(64,58,0),(65.4,52,0)],[8.4,6.8,6.4],s.hd)
        if s.C.get('hd'): tube([W(63.2+7.4*math.cos(a)*1,60.4+1.2*math.sin(a)+2.6*math.cos(a)*.35,7.4*math.sin(a)*1.0) for a in[2*math.pi*i/12 for i in range(12)]],.13,s.w,True)
    def dk_wing(s):   # pivot (54,66)
        T([(56,68,13),(48,71,14.4),(39,70.6,13.4),(32,65.4,11)],[4.4,6.4,4.8,1.2],s.d if s.C.get('hd') else s.far); T([(50,75.4,14.6),(41,74.6,13.6),(35.6,71,12)],[2.6,2.5,.9],s.d)
    def dk_leg(s): T([(50,78,0),(50,86,0),(50,93.6,0)],[1.7,1.35,1.3],s.k_); B(53,94.4,1,(5,4.2,1.35),s.k_); [B(56.8,94.7,1+q*2.6,(2,1.4,1.1),s.k_) for q in(-1,0,1)]
    def dk_front(s):
        T([(50,56,0),(50,66,0),(50,77,0)],[7.6,12.6,17],s.b); B(50,77,0,(19,16,14.4),s.b); B(50,77,8,(11.6,10.4,10.4),s.l)
        if s.C.get('hd'): T([(41.6,59,5.4),(46,62,9),(50,62.8,10),(54,62,9),(58.4,59,5.4)],1.1,s.w)
    def dk_fwing(s):   # left, pivot (34,68)
        T([(35,66,3),(30,74,5),(28.6,82,5),(31,87,4)],[3.6,5.2,4,1.2],s.d if s.C.get('hd') else s.far)
    def dk_feet(s):
        for q in(-1,1): T([(50+q*6.6,88,0),(50+q*7,94,2)],1.5,s.k_); B(50+q*7.6,94.6,6,(4.8,4.6,1.5),s.k_); [B(50+q*7.6+x,95,9.4,(1.5,1.6,1.2),s.k_) for x in(-3,0,3)]
    def dk_sleep(s,front):
        if front: B(50,84,0,(21,16,11.6),s.b); B(50,88,8,(12,9,7),s.l); [T([(50+q*17,78,3),(50+q*21,85,4),(50+q*17.6,91,4)],[3.6,5,1.4],s.far) for q in(-1,1)]; s.head(True,0,8,14,at=(50,70))
        else:
            T([(24,76,0),(33,81,0),(46,84.4,0),(60,83,0),(67,79,0)],[1.6,7.6,11.6,11.4,7.4],s.b); B(56,88.6,3,(11,9,6),s.l)
            T([(56,82,12),(48,84,13.4),(39,83.4,12.4),(32,78.4,10)],[4,6,4.6,1.2],s.d if s.C.get('hd') else s.far); s.head(True,30,8,16,at=(63,71))
def main(kind,coats,ppu=3,spp=40):
    os.makedirs(OUT,exist_ok=True); boxes={}
    for ci in coats:
        sc=reset(spp); lights(1.13); P=Pet(kind,ci); keep=set(bpy.data.objects); cam=None
        J=[('front.head',(26,14,74,66),lambda:P.head(0)),('front.headz',(26,14,74,66),lambda:P.head(1)),('side.head',(24,14,76,66),lambda:P.head(0,34)),('side.headz',(24,14,76,66),lambda:P.head(1,34))]
        if kind=='duck': J+=[('side.body',(18,44,78,90),P.dk_body),('side.wing',(26,54,66,84),P.dk_wing),('side.leg',(42,74,64,100),P.dk_leg),('front.body',(26,46,74,96),P.dk_front),('front.wing',(18,58,42,92),P.dk_fwing),('front.feet',(32,84,68,100),P.dk_feet),
            ('side.sleep',(16,44,90,100),lambda:P.dk_sleep(0)),('front.sleep',(22,44,78,100),lambda:P.dk_sleep(1))]
        else: J+=[('side.body',(20,46,82,82),P.side_body),('side.leg',(40,60,62,100),lambda:P.leg(P.b,P.l)),('side.legf',(40,60,62,100),lambda:P.leg(P.far,P.far)),('side.tail',(6,28,42,72),P.tail),('side.sit',(22,44,80,100),P.sit_side),
            ('side.sleep',(10,46,98,100),P.sleep_side),('front.tail',(50,54,94,100),P.front_tail),('front.body',(22,42,78,100),P.front_body),('front.jump',(22,42,78,100),lambda:P.front_body(True)),('front.sleep',(14,44,86,100),P.sleep_front)]
        for nm,b,f in J:
            if len(sys.argv)>5 and sys.argv[5] not in nm: continue
            f(); [fuse(m,keep) for m in ([P.b,P.far] if P.hd is P.b else [P.b,P.far,P.hd])]; cam=camera(*b,ppu); n=f'pets.{kind}{ci}.{nm}'; render(OUT+n+'.png'); boxes[n]=b
            for o in list(bpy.data.objects):
                if o not in keep: bpy.data.objects.remove(o,do_unlink=True)
    if kind=='dog' and 0 in coats:
        sc=reset(spp); lights(1); keep=set(bpy.data.objects); g=mat('g','#f4c430',.25,0,0,metal=.6,coat=.5)
        for i,c in enumerate(COLLARS):
            m=mat('c',c,.5,.2,.1,coat=.2)
            for nm,b,pts,t in(('front',(32,50,68,72),[(39.4,57.4,4),(43.6,61.4,10),(50,63,12.6),(56.4,61.4,10),(60.6,57.4,4)],(50,65.4,14)),('side',(50,46,84,74),[(57.6,50,4),(59.4,56,10),(64,60.6,12),(69.4,62.4,10),(74,61.6,4)],(67.4,64.2,12.4))):
                T(pts,1.75,m); B(*t,(2.2,1.2,2.2),g); camera(*b,ppu); n=f'pets.collar{i}.{nm}'; render(OUT+n+'.png'); boxes[n]=b
                for o in list(bpy.data.objects):
                    if o not in keep: bpy.data.objects.remove(o,do_unlink=True)
    with open(OUT+'.l','w') as L:
        fcntl.flock(L,fcntl.LOCK_EX); p=OUT+'boxes.json'; d=json.load(open(p)) if os.path.exists(p) else {}
        d.update(boxes); json.dump(d,open(p,'w'))
if __name__=='__main__':
    a=sys.argv; main(a[1],[int(x) for x in a[2].split(',')],float(a[3]) if len(a)>3 else 3,int(a[4]) if len(a)>4 else 40)

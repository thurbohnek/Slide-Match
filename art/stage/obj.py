# obstacles and board props: python obj.py <group...>
from base import *
from cells import cellights
import base
P='/home/user/skyv/art/stage/raw/'
R=random.Random(7)
M=lambda h,**k: mat('m'+h+str(R.random()),h,**{**dict(rough=.6,sheen=.25,sss=.08),**k})
def catch(y=0):
    bpy.ops.mesh.primitive_plane_add(size=60,location=(0,-y,5),rotation=(math.pi/2,0,0)); bpy.context.object.is_shadow_catcher=True
def go(name,box=(0,0,100,100),ppu=1.9,smp=26,shadow=True):
    if shadow: catch()
    camera(*box,ppu); bpy.context.scene.cycles.samples=smp; render(P+'stageo.'+name+'.png'); boxes('../stage/raw',{'stageo.'+name:list(box)})
def new(k=1.0): reset(26); cellights(k)
def blob(x,y,w,h,d,m,z=0,rot=0): return ball(W(x,y,z),(w/10,d/10,h/10),m,(0,math.radians(rot),0))
def slabf(*a,**k): return slab(*a,**k)
# --- empty cells: toy garden blocks, clearly higher than the plates
def block(col): slab(1,1,99,99,20,1.5,M(col,rough=.95,sheen=.8,bump=.6,scale=26),0,.5)
def pond(v,winter=False):
    new(); block('#e8f1fb' if winter else '#9ac48a'); St=[M(h,rough=.85,bump=.3,scale=12) for h in (('#f4f8fd','#e3ecf7') if winter else ('#cfc6c9','#b8aeb6','#ded5cf'))]
    blob(50,51,33,27,3,M('#bfe3f7' if winter else '#3d9fe0',rough=.06 if not winter else .25,coat=1,sheen=0),14.5)
    if not winter: blob(48,54,22,16,2.4,M('#62bdf2',rough=.08,coat=1,sheen=0),15.6)
    for i in range(13):
        a=i/13*2*math.pi+v; blob(50+35*math.cos(a),51+29*math.sin(a),R.uniform(6.4,8.4),R.uniform(5.4,6.8),5.5,St[i%len(St)],15,R.uniform(-20,20))
    if winter:
        W1=M('#ffffff',sss=.3)
        for p in ((34,44,46,56),(46,56,60,50),(46,56,50,66)): tube([W(p[0],p[1],18),W(p[2],p[3],18)],.09,W1)
        for x,y,w in ((24,30,15),(70,76,17),(40,79,12)): blob(x,y,w,8,7,W1,17)
    else:
        G=M('#3fa85a',rough=.45); s=-1 if v else 1
        for x,y,r in ((50+s*13,47,9.5),(50-s*9,62,7)): blob(x,y,r,r*.8,1.6,G,17.6); 
        Pk=M('#ff9cc4',sss=.3)
        for k in range(6): a=k*math.pi/3; blob(50+s*13+4*math.cos(a),45.5+3.4*math.sin(a),2.9,2.6,2.4,Pk,20)
        blob(50+s*13,45,2.4,2.2,2.2,M('#ffe08a'),22.5)
    go(('wpond' if winter else 'pond')+str(v),(-5,-5,112,112))
def bed(v,winter=False):
    new(); block('#e8f1fb' if winter else '#9ac48a')
    blob(50,52,36,31,6,M('#8a5a3c',rough=.95,bump=.9,scale=16),13)
    Lf=[M(h,rough=.55) for h in('#4fae55','#6cc563')]; C=['#ff6f91','#ffc93f','#a983f2','#ff9257','#fff6ea'];
    pts=[(33,40),(52,33),(69,43),(29,60),(48,55),(66,63),(48,74)] if v==0 else [(36,34),(60,35),(26,51),(50,50),(74,53),(37,67),(62,70)]
    for i,(x,y) in enumerate(pts):
        for s in(-1,1): blob(x+s*6,y+5,5.6,2.7,2.2,Lf[i%2],19,s*30)
        if winter:
            blob(x,y+1,8.5,6.5,6,Lf[0],19); blob(x,y-2.5,8,4.6,6,M('#ffffff',sss=.3),21)
            if i%2: [blob(x+d,y+4+e,1.9,1.9,1.9,M('#e8456b',coat=.6),27) for d,e in((-3,0),(3,1),(0,2.6))]
        else:
            m=M(C[(i+v*2)%5],sss=.2)
            for k in range(6): a=k*math.pi/3+.3; blob(x+5*math.cos(a),y+5*math.sin(a),3.5,3.5,2.2,m,22)
            blob(x,y,3,3,2.4,M('#ffe28a' if i%5!=1 else '#c9793f'),24.4)
    go(('wbed' if winter else 'bed')+str(v),(-5,-5,112,112))
# --- snow on a cell
def wavy(w,h,x,y,m,d,y0,bev,seed,amp=1.0):
    import frames; q=random.Random(seed); ph=[q.uniform(0,6.28) for _ in range(3)]; pts=[]
    for i in range(80):
        a=i/80*2*math.pi; k=1+amp*(.024*math.sin(4*a+ph[0])+.018*math.sin(7*a+ph[1])+.010*math.sin(11*a+ph[2])); c,s_=math.cos(a),math.sin(a)
        pts.append((w*k*math.copysign(abs(c)**.55,c),h*k*math.copysign(abs(s_)**.55,s_)))
    o=frames.flat(pts,x,y,0,m,d,y0,bev); o.data.bevel_resolution=10; return o
def snow(n,v):
    # one layer: a soft white sheet. two: a second, thick pillow of snow on top of it with a clear blue shadow between them
    new(1.5); S=M('#fbfdff',rough=.9,sheen=.4,sss=.45,bump=.25,scale=6); B=M('#b9d6f4',rough=.9,sss=.4)
    if n==1: wavy(38.5,37.5,50,52,S,.8,0,.38,v+1,1.4); [blob(x,y,w,w*.42,2.6,S,8) for x,y,w in ((30+v*8,80,12),(70-v*6,82,10))]
    else: wavy(48,47,50,51,B,.9,0,.42,v+4); wavy(43,37,50,45,S,2.6,.6,1.1,v+9,1.5); blob(30+v*4,83,20,8,9,S,12); blob(68-v*3,85,23,8.5,10,S,12)
    go('snow%d%d'%(n,v),(-6,-6,106,106))
def badge(n):
    new(); slab(26,26,74,74,23.9,.9,M('#2c5aa8' if n==1 else '#1d3a78',coat=.5,rough=.3),0,.3)
    for i in range(24): pass
    tube([W(50+22*math.cos(a),50+22*math.sin(a),9) for a in [i/16*2*math.pi for i in range(16)]],.26,M('#ffffff',coat=.4),True)
    Wt=M('#ffffff',rough=.4)
    if n==1:
        for k in range(3):
            a=k*math.pi/3+math.pi/2; c,s=math.cos(a),math.sin(a); tube([W(50-15*c,50-15*s,11),W(50+15*c,50+15*s,11)],.24,Wt)
            for q in(-1,1):
                for d in(-1,1): e=a+(0 if q>0 else math.pi)+d*.62; tube([W(50+q*7.5*c,50+q*7.5*s,11),W(50+q*7.5*c+6.5*math.cos(e),50+q*7.5*s+6.5*math.sin(e),11)],.17,Wt)
    go('badge%d'%n,(22,22,78,80),2.0)
# --- door openings at the ends of a door lane, sitting on the rim
def door(side):
    new(); a={'l':0,'t':90,'r':180,'b':270}[side]; q=math.radians(a)
    T=lambda x,y,d=0:W(50+(x-50)*math.cos(q)-(y-50)*math.sin(q),50+(x-50)*math.sin(q)+(y-50)*math.cos(q),d)
    G=M('#ffc24a',coat=.6,rough=.25,metal=.25); K=M('#4a2233',rough=.8)
    import mathutils
    def bx(x0,y0,x1,y1,r,d,m,y,b):
        o=slab(x0,y0,x1,y1,r,d,m,y,b); o.rotation_euler=(math.pi/2,q,0) if 0 else (math.pi/2,0,0)
        e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); e.location=(0,0,5); bpy.context.view_layer.update()
        mw=o.matrix_world.copy(); o.parent=e; o.matrix_parent_inverse=e.matrix_world.inverted(); o.matrix_world=mw; e.rotation_euler=(0,q,0)
    bx(-22,8,14,92,9,1.5,K,0,.3)
    tube([T(-18,9,17),T(4,9,17),T(12,9,17),T(14,16,17),T(14,50,17),T(14,84,17),T(12,91,17),T(4,91,17),T(-18,91,17)],.42,G)
    for s in(9,91): 
        p=T(-18,s,17); ball(p,.62,G)
    Y=M('#fff0b8',coat=.4); 
    b=Y.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin('#ffdf8a'); b.inputs['Emission Strength'].default_value=.5
    tube([T(4,34,17),T(-9,50,17),T(-9,50,17),T(-9,50,17),T(4,66,17)],.42,Y)
    go('door'+side,{'l':(-30,-6,24,112),'r':(76,-6,132,112),'t':(-6,-30,112,24),'b':(-6,76,112,132)}[side])
def lock():
    new(); G=M('#ffc24a',metal=.5,rough=.25,coat=.6); C=M('#ef5f6e',coat=.6,rough=.3)
    tube([W(34,50,9),W(34,34,9),W(36,24,9),W(50,17,9),W(64,24,9),W(66,34,9),W(66,50,9)],.5,M('#dfe3ee',metal=.6,rough=.25,coat=.5))
    slab(22,42,78,88,13,2.0,C,0,.6); blob(50,60,6.4,6.4,2,M('#5a1a2a'),20.5); tube([W(50,62,21),W(50,74,21)],.36,M('#5a1a2a')); 
    go('lock',(12,8,90,96),2)
def velvet(ax):
    new(); C=M('#e0405c',rough=.95,sheen=.9,bump=.4,scale=30); D=M('#ffb3bd',rough=.95,sheen=.9)
    f=(lambda x,y,d:W(x,y,d)) if ax=='h' else (lambda x,y,d:W(y,x,d))
    for k in(0,1): tube([f(-60+i*4,50+4*math.sin(2*math.pi*i*4/25+k*math.pi),6+3.4*math.cos(2*math.pi*i*4/25+k*math.pi)) for i in range(56)],.5,(C,D)[k])
    go('rope'+ax,(0,38,100,62) if ax=='h' else (38,0,62,100))
def climb():
    new(); A=M('#dca869',rough=.95,bump=.6,scale=40);B=M('#b98145',rough=.95,bump=.6,scale=40)
    for k in(0,1): tube([W(50+3*math.sin(2*math.pi*i/8+k*math.pi),-60+i*2.5,5+3*math.cos(2*math.pi*i/8+k*math.pi)) for i in range(90)],.36,(A,B)[k])
    go('climb',(42,0,58,100),1.9,26,False)
def hammer():
    new(); e=[tube([W(50,34,6),W(50,96,6)],.56,M('#d79a5c',bump=.3,scale=8))]; H=M('#ef5f6e',coat=.6,rough=.3); Y=M('#ffc94a',coat=.6,rough=.3)
    e.append(tube([W(24,27,8),W(76,27,8)],1.45,H))
    for x in(20,80): e.append(ball(W(x,27,8),(.62,1.62,1.62),Y))
    e.append(tube([W(50,27,8),W(50,27.1,8)],.1,H)); 
    p=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(p); p.location=(0,0,5); bpy.context.view_layer.update()
    for o in e: mw=o.matrix_world.copy(); o.parent=p; o.matrix_parent_inverse=p.matrix_world.inverted(); o.matrix_world=mw
    p.rotation_euler=(0,math.radians(-35),0); go('hammer',(0,0,100,100),2.2,48,False)
# --- chalked plates
PC=['#8fdcc0','#ffabc9','#9fd2fb','#c9adf7','#7fd2d6','#f9aaa6']
def paint(i,m):
    new(); slab(3,3,97,97,17,.7,M(PC[i],rough=.95,sheen=.6,bump=.55,scale=34),0,.3); C=M('#fffaf0',rough=1,sheen=.6,bump=.9,scale=60); D=M(PC[(i+2)%6],rough=1,bump=.9,scale=60)
    t=lambda p,m=C,r=.17,c=False: tube([W(x,y,6.9) for x,y in p],r,m,c)
    q=[(10,20),(10,10),(20,10),(50,10),(80,10),(90,10),(90,20),(90,50),(90,80),(90,90),(80,90),(50,90),(20,90),(10,90),(10,80),(10,50)]; t(q,C,.16,True)
    def motif(x,y,s):
        if m==0:
            v=[(x+(7 if k%2==0 else 3.2)*s*math.sin(k*math.pi/5),y-(7 if k%2==0 else 3.2)*s*math.cos(k*math.pi/5)) for k in range(11)]
            for a,b in zip(v,v[1:]): t([a,b],C,.15)
        elif m==1: t([(x+s*.42*16*math.sin(k)**3*1.05,y-s*.42*(13*math.cos(k)-5*math.cos(2*k)-2*math.cos(3*k)-math.cos(4*k))) for k in [j/20*2*math.pi for j in range(20)]],C,.15,True)
        elif m==2:
            for k in range(5): a=k*2*math.pi/5; ball(W(x+4.6*s*math.cos(a),y+4.6*s*math.sin(a),6.8),(.30*s,.12,.30*s),C)
            ball(W(x,y,7.4),(.22,.12,.22),D)
        else:
            for k in(0,1): t([(x-8*s+j*2*s,y+(k*5-2.5)*s+2*s*(1 if j%2 else -1)) for j in range(9)],C,.14)
    motif(24,25,1.05); motif(77,25,.8); motif(23,77,.8); motif(76,76,1.05)
    go('p%d%d'%(i,m),shadow=False,ppu=1.6)
KC={'bearer':'#ffb23a','acrobat':'#ff6fae','conductor':'#a77bff','circus':'#3fc4e8','postman':'#ef5140'}
def icon(k):
    new(); slab(6,6,94,94,43.9,1.2,M('#fff8ea',coat=.4),0,.45); slab(13,13,87,87,36.9,1.0,M(KC[k],coat=.5,rough=.35),.6,.4); I=M('#4a2433' if k!='postman' else '#fff8ea',rough=.45); r=.52
    t=lambda *p: tube([W(x,y,17.5) for x,y in p],r,I)
    if k=='bearer': t((50,26),(50,74));[t((50-s,50+d*(24-s)),(50,50+d*25)) and t((50+s,50+d*(24-s)),(50,50+d*25)) for s,d in((13,-1),(13,1))]
    if k=='acrobat': t((26,50),(74,50));[t((50+d*(24-13),50-13),(50+d*25,50)) and t((50+d*(24-13),50+13),(50+d*25,50)) for d in(-1,1)]
    if k=='conductor':
        import frames; v=[((27 if j%2==0 else 13)*math.sin(j*math.pi/5),-(27 if j%2==0 else 13)*math.cos(j*math.pi/5)) for j in range(10)]; frames.flat(v,50,51,0,I,.5,1.6,.2)
    if k=='postman':
        slab(26,34,74,68,5,.7,I,1.5,.2); r=.24; I=M('#c93a2c'); tube([W(28,37,22.6),W(50,54,22.6),W(72,37,22.6)],.2,I); 
    if k=='circus':
        blob(50,50,8,8,4,I,18)
        for j in range(8): a=j*math.pi/4; tube([W(50+15*math.cos(a),50+15*math.sin(a),17.5),W(50+25*math.cos(a),50+25*math.sin(a),17.5)],.36,I)
    go('i-'+k,ppu=1.3,smp=32,shadow=False)
def star():
    new(); import frames; v=[((44 if j%2==0 else 22)*math.sin(j*math.pi/5),-(44 if j%2==0 else 22)*math.cos(j*math.pi/5)) for j in range(10)]; frames.flat(v,50,53,0,M('#7a4a12'),.8,0,.35); w=[(x*.8,y*.8) for x,y in v]; frames.flat(w,50,53,0,M('#ffd04a',coat=.6,rough=.3),.9,.5,.4); go('star',ppu=1.0,smp=32,shadow=False)
def arrow():
    new(); G=M('#ffcf4a',coat=.6,rough=.3); tube([W(50,10,8),W(50,60,8)],1.1,G); tube([W(22,48,8),W(50,76,8),W(78,48,8)],1.1,G); tube([W(22,48,8),W(50,76,8)],1.1,G); tube([W(78,48,8),W(50,76,8)],1.1,G); go('arrow',(5,-5,95,95),1.0,32,False)
def snowcap():
    # a drift for the top edge of the rim: 400 wide, same scale as the rims
    import frames; global R; R=random.Random(5); reset(26); frames.biglights(); S=M('#f7fbff',rough=.85,sheen=.5,sss=.35,bump=.25,scale=8)
    x=22
    while x<380:
        w=R.uniform(11,19); blob(x,18+R.uniform(-1,1),w,R.uniform(6,8.5),8,S,11); 
        if R.random()<.55: blob(x+R.uniform(-4,4),25,R.uniform(4,6),R.uniform(5,8),5,S,13)
        x+=w*1.15
    camera(0,0,400,44,2.4); render(P+'stageo.cap.png'); boxes('../stage/raw',{'stageo.cap':[0,0,400,44]})
G={'voids':lambda:[f(v,w) for w in(False,True) for f in(pond,bed) for v in(0,1)],'snow':lambda:[snow(n,v) for n in(1,2) for v in(0,1,2)]+[badge(1),badge(2)],
 'doors':lambda:[door(s) for s in 'ltrb'],'props':lambda:[lock(),velvet('h'),velvet('v'),star(),arrow(),snowcap()],
 'paint':lambda:[paint(i,(i+k*2+k//2)%4) for k in(0,1) for i in range(6)],'icons':lambda:[icon(k) for k in KC]}
if __name__=='__main__':
    for g in sys.argv[1:]: 
        if g in G: G[g]()
        else: n,*a=g.split(':'); globals()[n](*[int(x) if x.isdigit() else x for x in a])

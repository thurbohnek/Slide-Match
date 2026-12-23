from kit import *
import t1
from t1 import S,add,lantern,run
S.clear()
WATER=lambda: E('#5cc4f5','#2f7fd8',.25,.08)
def fountain(t):
    st_=stone('#c3cbdc'); lathe(0,0,0,[(58,0),(61,1.5),(61,9),(59,11),(54,11),(52.5,9),(52.5,4)],st_,64,open_=True); cyl(0,0,0,54,6.5,WATER(),.6,seg=64)
    for k in range(18): a=2*math.pi*(k+.5)/18; box(60.6*math.cos(a),1.6,60.6*math.sin(a),17,6.6,3,M(['#d5dbe8','#b9c2d6','#cdd4e4'][k%3],.8,.4,scale=7),1.2,rot=(0,0,math.degrees(a)*-1+90 if 0 else -math.degrees(a)+90))
    lathe(0,4,0,[(13,0),(13,3),(7,7),(5.4,16),(6.4,26),(9,29),(24,33),(26,36.5),(24.6,38),(20,37)],st_,56); cyl(0,38.6,0,21.6,1.6,WATER(),.6)
    lathe(0,40,0,[(5,0),(4,5),(5.4,10),(11,13),(12,15),(10,15.6)],st_,40); 
    if t>=1:
        for a,d,r in((-34,30,8.4),(-12,42,7),(38,24,8),(20,40,5.6)): cyl(a,6.8,d,r,1.3,M('#48b065',.6,.15),.5); 
        for a,d,c in((-34,29,'#ff9ec6'),(20,40,'#fff')): [ball(a+2.6*math.cos(q),9.6,d+2.6*math.sin(q),(1.7,2.6,1.7),M(c)) for q in range(6)]; ball(a,10,d,1.6,M('#ffd35c'))
        g=M('#7ed957',.5,.05); X=38; ball(X,11.6,25,(5.6,4.4,5),g); [(ball(X+s*2.6,16,26.5,2.2,g),ball(X+s*2.6,16.3,28.3,1.3,gloss('#2b1d2b'))) for s in(-1,1)]
    if t>=3:
        rr=random.Random(4)
        for k in range(17): a=rr.uniform(-.3,3.4); q=rr.uniform(30,49); cyl(q*math.cos(a),6.9,q*math.sin(a),2.8,.9,gold(),.3)
        for k in range(6): a=.35+k*.5; cyl(56.6*math.cos(a),11,56.6*math.sin(a),3,1.1+(k%2)*1.6,gold(),.4)
def jet(t):
    m=st.mat('j','#dff5ff',.05,0,.0,0,1,1); m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.8
    lathe(0,0,0,[(3.2,0),(2.4,8),(2.2,20),(3.4,27),(6,30),(4,33),(1,34)],m,24)
    for k in range(5): a=2*math.pi*k/5+.3; tube([(0,28,0),(7*math.cos(a),33,7*math.sin(a)),(13*math.cos(a),25,13*math.sin(a)),(16*math.cos(a),11,16*math.sin(a))],[1.8,2,1.7,1],m)
def sidejet(t):
    m=st.mat('j','#dff5ff',.05,0,.0,0,1,1); m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.8
    tube([(0,0,0),(5,20,0),(18,26,0),(27,10,0)],[2.4,2,1.8,1.1],m); ball(27,8,0,2.4,m); ball(22,2,2,1.6,m)
def drop(t): ball(0,0,0,(3,3.6,3),st.mat('j','#cdeeff',.05,0,.0,0,1,1))
def horse(x,u,d,a,body,sad,s=1):
    """a = travel direction (0: to the right)"""
    r=Vector((math.cos(a),math.sin(a))); 
    def q(f,h,side=0): return (x+(f*math.cos(a)-side*math.sin(a))*s,u+h*s,d-(f*math.sin(a)+side*math.cos(a))*s)
    B=M(body,.4,.03,.1,.05,.3); Mn=M(sad,.6,.1); o=ball(*q(0,0),(9.4*s,6*s,5*s),B,(0,0,math.degrees(a))); 
    tube([q(6,2),q(9.6,8),q(12,13)],[4.4*s,3.4*s,2.9*s],B); tube([q(11,14),q(16.4,10.4)],[3.3*s,2.3*s],B); tube([q(4.6,6),q(7,11),q(9.6,17)],[1.6*s,2.4*s,1.8*s],Mn); tube([q(-8,3),q(-13,2),q(-14,-5)],[1.6*s,2.2*s,1*s],Mn)
    for f,k in((6,1),(-6,-1)):
        for sd in(-1,1): tube([q(f,-3,sd*2.6),q(f+k*(3 if sd>0 else 5),-8,sd*2.6),q(f+k*(1 if sd>0 else 7),-13,sd*2.6)],[2*s,1.6*s,1.7*s],B)
    ball(*q(-.4,4.4),(5*s,2.6*s,5.3*s),Mn,(0,0,math.degrees(a)))
    for sd in(-1,1): ball(*q(13.4,13.4,sd*2.6),.85*s,gloss('#2b1d2b'))
def carousel(t,part='base',fr=0,nfr=20):
    top=74 if t<3 else 74
    if part=='base':
        pad(76,20,'#d8b98a',1.4); cyl(0,0,0,67,9,wood('#b5773f'),2.6,seg=64); cyl(0,8,0,64,2.4,M('#ffe2b0',.6,.15),1,seg=64); [ball(66.8*math.cos(a),5,66.8*math.sin(a),2.2,BULB()) for a in [math.pi*k/11 for k in range(12)]]
    hold=part!='base'; ms=[M(B0,.65,.1),M('#fff6ea',.65,.1)]; R=[]
    if t<3:
        R+=[tent(0,74,0,72,36,ms,96,n=16,sag=.08,tip=2),lathe(0,68,0,[(70,-1),(71,0),(71,7),(70,8)],[M('#fff1d2',.6,.08)],64)]
        n0=len(bpy.data.objects); scallops(0,68,0,71,16,14,6,[M('#2f98de'),M('#ffcf4a')],2); R+=[]
        ball(0,113,0,5.4,gold()); [ball(71.6*math.cos(a),72,71.6*math.sin(a),2,BULB()) for a in [math.pi*(k+.5)/12 for k in range(12)]]
    if t>=3: carousel3(t)
    if t>=2 and part=='base':
        X=-58; box(X,1,46,24,27,14,M('#b14fd0',.5,.08),3); box(X,26,46,28,4,17,gold(),1.6); ball(X,30,46,(10,7,5),M('#b14fd0',.5,.08)); [cyl(X-8+k*4,8,53.6,1.5,10+[0,3,5,3,0][k],gold(),.6) for k in range(5)]; box(X,3,53.6,19,3,2,M('#fff3d6'),1)
    return
def carousel3(t):      # double decker: the upper floor and its little roof
    ms=[M(B0,.65,.1),M('#fff6ea',.65,.1)]; cyl(0,64,0,58,6,M('#ffe2b0',.6,.15),2,seg=64); lathe(0,58,0,[(66,0),(67,1),(67,8),(66,9)],[M(B0,.6,.08),M('#fff6ea',.6,.08)],96,n=24); [ball(67.4*math.cos(a),63,67.4*math.sin(a),2,BULB()) for a in [math.pi*(k+.5)/12 for k in range(12)]]
def roof3(t):
    ms=[M(B0,.65,.1),M('#fff6ea',.65,.1)]; tent(0,116,0,54,28,ms,96,n=16,sag=.08,tip=2); scallops(0,113,0,53,16,10.6,5,[M('#2f98de'),M('#ffcf4a')],2); ball(0,147,0,5,gold()); [ball(53.6*math.cos(a),116,53.6*math.sin(a),1.8,BULB()) for a in [math.pi*(k+.5)/12 for k in range(12)]]
def ringframe(t,fr,nfr,R=48,hold=74,s=1):
    a0=math.pi/2*fr/nfr   # 8 horses, two alternating looks: a quarter turn repeats
    cyl(0,10,0,7,80,gold(),1,seg=32); [ball(7.4*math.cos(a),q,7.4*math.sin(a),2,M(R0)) for q in(24,40,56) for a in [a0*1+math.pi/2*k for k in range(4)]]
    L=[('#fff6ea',R0),('#fff6ea',B0)] if t<1 else [('#ffd23f','#9a5cf0'),('#ff9cc4','#2fcb93')]
    for k in range(8):
        a=a0+2*math.pi*k/8; x=R*math.cos(a); d=-R*math.sin(a); u=33+5*math.sin(a*4*(1)+ (math.pi if k%2 else 0)); pole(x,10,82,gold(),1.2,d); horse(x,u,d,a+math.pi/2+math.pi*0,*L[k%2],1.02)
    h=M('#ffffff'); hm=bpy.data.materials.new('hold'); hm.use_nodes=True; nt=hm.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); q=nt.nodes.new('ShaderNodeHoldout'); nt.links.new(q.outputs[0],o.inputs[0])
    lathe(0,hold-12,0,[(71,0),(72,1),(72,14),(20,60)],hm,64,open_=True); 
def ferris(t,part='back'):
    A=M('#9a72c9',.45,.08,.1,.05,.3); u=98
    if part=='back':
        box(0,0,-4,128,7,44,wood('#b5773f'),3); box(0,6,-4,122,2.4,40,M('#f0c182',.6,.2),1.2); tube([(-44,7,-15),(0,u,-9)],4,A,poly=True); tube([(44,7,-15),(0,u,-9)],4,A,poly=True)
        box(-46,8,10,17,17,11,M(R0,.6,.1),2.4); box(-46,24,10,21,4,15,M('#fff6ea'),1.8); box(-46,14,15.8,9,8,2,WIN(),1.4)
        if t>=3:
            box(38,8.4,10,38,1.2,15,M('#ff6d86',.9,.3),.5); [box(26+k*8,9,10,3.4,1.1,15.2,M('#fff6ea',.9,.3),.4) for k in range(4)]; box(32,9.6,9,13,7,8,wood('#c98b4b'),1.6); tube([(26,15,9),(32,23,9),(38,15,9)],1,wood('#a8683a')); ball(45,12.4,12,(4.6,3,4),M('#e6a050')); ball(52,11.8,12,2.6,gloss(R0)); cyl(43,10,5,1.8,6,gloss(G0),.5)
    if part=='front':
        tube([(-46,7,15),(0,u,9)],4.4,A,poly=True); tube([(46,7,15),(0,u,9)],4.4,A,poly=True); tube([(-25,49,12.6),(25,49,12.6)],2.6,A,poly=True); cyl(0,u,8,9,6,gold(),2,rot=(90,0,0)); ball(0,u,15,4.4,M(R0))
        if t>=3: lights_on(-24,24,56,8,8,14)
    if part=='wheel':
        W=M('#fff6ea',.4,.03,.1,.05,.3); R=70
        for d in(-5,5): ring(0,0,d,R,2.2,W,flat=False); ring(0,0,d,R-20,1.3,M('#ffcf4a',.4,.03),flat=False)
        for i in range(8):
            a=2*math.pi*i/8; [tube([(6*math.cos(a),6*math.sin(a),d),(R*math.cos(a),R*math.sin(a),d)],1.5,W,poly=True) for d in(-5,5)]; tube([(R*math.cos(a),R*math.sin(a),-6),(R*math.cos(a),R*math.sin(a),6)],2,M('#ffcf4a'),poly=True)
        if t>=1:
            for i in range(32): a=2*math.pi*(i+.5)/32; ball(R*math.cos(a),R*math.sin(a),7.4,2.3,BULB())
            for i in range(8): a=2*math.pi*i/8; [ball(q*math.cos(a),q*math.sin(a),7,1.9,BULB(['#ff9ab4','#aee3ff'][k%2],['#ff5f8a','#5fc0ff'][k%2],6)) for k,q in enumerate((18,30,42,58))]
def cabin(c,cosy):
    m=M(c,.5,.08); pole(0,0,-5,gold(),1.2)
    if cosy:
        dome(0,-9,0,11.4,7,[m,M('#fff6ea')],n=8); lathe(0,-24,0,[(6,0),(9,1.5),(10.4,5),(10.6,9),(9,9.4),(8,8)],m,40); [pole(q,-16,-8,gold(),.8,3) for q in(-9,9)]; ball(0,-14.6,2,(8.6,3.4,7),M('#fff1dc',.9,.5)); cyl(4,-14,8,2,3.6,M('#fff'),.6); ball(-3.4,-12.6,7,(4,2.4,3),M(shade(c,.7),.9,.4))
    else: lathe(0,-22,0,[(5.4,0),(9,1.4),(10.6,6),(10.8,10),(9.4,10.4),(8,9)],m,40); dome(0,-7,0,11,5,M(shade(c,.82),.5,.08)); [pole(q,-14,-6,gold(),.9,2) for q in(-9,9)]; ball(0,-12.6,0,(8,1.6,8),M('#5b4668'))
def bridge(t):
    W=WATER(); lathe(0,0,2,rnd(128,1.6,.8),W,72,sd=.40)
    rr=random.Random(8)
    for k in range(46):
        a=2*math.pi*k/46; r=1+rr.uniform(-.02,.03); ball(130*r*math.cos(a),1.5,2-51.5*r*math.sin(a),(rr.uniform(6,10),rr.uniform(3.6,6),6),stone(['#d3d0dc','#bab8c8','#e4dfe6'][k%3]))
    for x,d in((-116,10),(112,26),(118,-22),(-104,-34)): [pole(x+q*3.4,1,16+q%2*7,M('#4fae5a'),1.1,d,x+q*4.4) for q in range(-1,3)]
    # the arch: planks along a curve between two stone feet
    f=lambda x: 36*(1-(x/84)**2)+4
    n=21
    for k in range(n):
        x=-80+160*k/(n-1); a=math.degrees(math.atan(-72*x/84**2)); box(x,f(x),0,8,4,40,wood(['#c98b4b','#d79a58','#bd7f42'][k%3]),1.3,rot=(0,-a,0))
    for d in(-19,20):
        P=[(x,f(x)-3,d) for x in range(-84,85,12)]; tube(P,4.4,wood('#a8683a'),poly=True); Q=[(x,f(x)+18,d) for x in range(-80,81,10)]; tube(Q,2.2,M('#fff6ea',.5,.05),poly=True)
        for x in range(-78,79,13): pole(x,f(x),f(x)+18,M('#fff6ea',.5,.05),1.5,d)
    for s in(-1,1):
        for d in(-18,20): cyl(s*82,0,d,8,16,stone('#cfc6d6'),2.4); 
        pole(s*82,14,64,wood('#8a4f7d'),2.4,20); ball(s*82,65,20,3.4,gold())
    P=arc(-82,82,62,-20,30,20); tube(P,.7,M('#5b4668'),poly=True)
    for i,k in enumerate((4,10,15,20,26) if t<1 else (4,10,15,20,26,1,7,23,29)): x,u,d=P[k]; lantern(x,u-10,d,COLS[(i*3+1)%6],1.05)
    if t>=1:
        for s in(-1,1): lantern(s*82,75,20,COLS[1 if s<0 else 4],1.2)
        for x,i in((-45,2),(45,5),(-22,0),(22,3)): lantern(x,f(x)-10,22,COLS[i],.8)
def boat(c):
    m=M('#fff8ee',.8,.05); 
    def sh(P,mm):
        me=bpy.data.meshes.new('b'); v=[tuple(V(*p)) for p in P[0]]; me.from_pydata(v,[],P[1]); me.update(); o=t1.bpy.data.objects.new('b',me); bpy.context.collection.objects.link(o); me.materials.append(mm); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.06; q=o.modifiers.new('b','BEVEL'); q.width=.03; q.segments=2
    sh(([(-13,8,0),(13,8,0),(7,0,3),(-7,0,3),(7,0,-3),(-7,0,-3),(0,8,5),(0,8,-5)],[(0,3,2,1),(0,1,4,5),(3,5,4,2)]),m); sh(([(-8,5,0),(8,5,0),(0,17,0),(0,4,3)],[(0,1,2),(0,3,2),(3,1,2)]),M(c,.8,.05)); ball(0,7,3.4,1.6,BULB('#ffe9a0','#ffc040',5))
def fish(c):
    g=E(c,c,3.4); ball(0,0,0,(7,3.6,3),g); ball(-8.4,1.6,0,(3.6,2,1.2),g,(0,35,0)); ball(-8.4,-1.4,0,(3.4,1.8,1.2),g,(0,-35,0)); ball(4.4,.8,2.4,.9,gloss('#2b1d2b'))
def balloon(c1,c2,moon=False,taxi=False,n=16):
    m=[M(c1,.55,.1),M(c2,.55,.1)]
    lathe(0,34,0,[(6,0),(9,3),(19,14),(27,27),(31,40),(30.4,50),(26.4,60),(18,68),(8,72.4),(.3,73.2)],m,64,n=n)
    cyl(0,31,0,7,4,M(shade(c1,.8)),1.2); [tube([(q*6,33,2),(q*8,15,3)],.6,M('#7a5236'),poly=True) for q in(-1,1)]; [tube([(q*3,33,5),(q*4,15,6)],.6,M('#7a5236'),poly=True) for q in(-1,1)]
    lathe(0,0,0,[(7,0),(9,1.4),(10.4,14),(11.4,15),(11.4,17.4),(9,17.4)],wood('#c98b4b'),32); ring(0,6,0,10,1.1,wood('#8a5530')); ring(0,11,0,10.6,1.1,wood('#8a5530')); [ball(s*8,8,8,(3,4,3),M('#e8c79a',.9,.4)) for s in(-1,1)]
    ball(0,21,0,(3,4.6,3),E('#ffd98a','#ff9a2a',8))
    if taxi: 
        for k in range(20):
            a=2*math.pi*k/20
            for j in(0,1): b=box(31.6*math.cos(a),66+j*6-j*0+4,-31.6*math.sin(a)*-1,9.6,6,2,M('#2b2433' if (k+j)%2 else '#fff6ea'),.4,rot=(0,0,90-math.degrees(a)))
        box(0,2,11.4,16,7,2,M('#2b2433'),1); [ball(-4.6+k*4.6,5.5,12.8,1.4,BULB()) for k in range(3)]
def moonb(t):
    g=E('#ffe9a6','#ffd56a',1.6); n=22; P=[];R=[]
    for i in range(n+1): a=math.radians(60+240*i/n); P.append((8+24*math.cos(a)*1.0,60+30*math.sin(a),0)); R.append(max(.8,13.5*math.sin(math.pi*i/n)**.75))
    tube(P,R,g,poly=True); ball(-9,66,12,1.8,gloss('#3a2a4a')); ball(-2,58,10,(3,1.8,2),M('#ff9ab4')); tube([(-8,53,11),(-4,51,11.6),(0,52.6,10)],.9,M('#a86a2a'))
    [tube([(q*6-4,30 if q else 30,0),(q*8,14,2)],.6,M('#7a5236'),poly=True) for q in(-1,1)]; lathe(0,0,0,[(7,0),(9,1.4),(10.4,14),(11.4,15),(11.4,17.4),(9,17.4)],M('#5a6fd0',.7,.2),32); ball(0,7,10,(3.4,3.4,1.4),M('#ffd24a'))
def port(t):
    box(0,0,-6,88,14,46,wood('#b5773f'),3)
    for k in range(9): box(-40+k*10,13,-6,9.4,3.6,48,wood(['#d79a58','#c98b4b','#e2a865'][k%3]),1.2)
    for k in range(3): box(0,0+k*4.4,22-k*5-0,26,5,8,wood('#c98b4b'),1.4)
    for s in(-1,1): pole(s*38,14,54,M('#fff6ea'),2.2,8); tent(s*38,53,8,9,9,M(R0),32); ball(s*38,63,8,2,gold()); cyl(s*38,16,8,4,3,gold(),1); lantern(s*38,42,12,Y0,.7)
    tube([(-38,30,8),(-26,24,10),(-14,29,8)],1.1,M('#e8c79a',.9,.4)); tube([(38,30,8),(26,24,10),(14,29,8)],1.1,M('#e8c79a',.9,.4)); box(-26,16,-8,14,11,11,wood('#a8683a'),1.6); box(24,16,-10,12,9,10,M('#5a8fd8'),1.6); tube([(-6,17,0),(-7,30,0),(-3,46,0)],.8,M('#8a6a4a')); tube([(6,17,0),(7,30,0),(3,46,0)],.8,M('#8a6a4a'))
def stage(t):
    box(0,0,-20,140,20,56,wood('#b5773f'),3); [box(-60+k*17.2,1,8.6,16.4,18,2,wood(['#c98b4b','#bd7f42'][k%2]),1.2) for k in range(8)]; box(0,19,-19,148,5,60,M('#f0c182',.55,.2),2); [box(0,k*5,20-k*5,30,5.6,8,wood('#d79a58'),1.4) for k in range(4)]
    box(0,24,-42,128,72,6,M('#5b3a86',.8,.15),2); 
    for a,b,r in((-28,74,3),(-12,60,2.2),(10,78,2.6),(26,64,3),(0,88,2)): ball(a,b,-38,r,E('#ffe08a','#ffd25a',2.4))
    for s in(-1,1): cyl(s*66,24,4,6,72,M('#fff6ea',.55,.08),2); cyl(s*66,24,4,8.4,6,gold(),1.6); cyl(s*66,90,4,8.4,6,gold(),1.6)
    c=M(R0,.8,.2,.6); nf=5
    for s in(-1,1):
        for k in range(nf): 
            x=s*(58-k*5.6); tube([(x,96,-4),(x+s*(1.4*k),62,-3),(x+s*(4.4*k*.6),46,0),(x+s*k*2.2,25,-3)],[4.4,4.4,3.6,4.8],c)
        ring(s*52,46,0,9,1.7,gold(),flat=True,sx=1.1)
    # arch
    P=[(-76,96,4),(-52,112,4),(0,124,4),(52,112,4),(76,96,4)]; n=18
    for k in range(n+1): 
        x=-72+144*k/n; u=96+24*math.cos(x/72*math.pi/2); box(x,94,5,8.4,u-92,13,M('#ffc23d' if k%2 else '#ffd569',.55,.08),2)
    tube([(x,96+24*math.cos(x/72*math.pi/2)+1,6) for x in range(-76,77,8)],4,M('#e8932e',.5,.08),poly=True); [ball(-64+k*16,92+13*math.cos((-64+k*16)/72*math.pi/2)+3,12.6,3,BULB()) for k in range(9)]
    ball(0,124,8,(9,9,4),M(R0)); star(0,124,13,6.4,gold())
    star(0,60,-36,13,E('#ffd24a','#ffc23d',1.6)); cyl(0,24,-6,5,2,M('#5b4668'),.8); pole(0,25,46,M('#5b4668'),1,-6); ball(0,48,-6,3.2,metal())
    if t>=1:
        v=M('#d42a55',.85,.25,.8)
        for k in range(9): x=-56+k*14; tube([(x-7,92,9),(x-4,84,12),(x,81,13),(x+4,84,12),(x+7,92,9)],[2,4.4,5,4.4,2],v)
        for s in(-1,1):
            for k in range(3): tube([(s*(60-k*6),92,8),(s*(59-k*5),60,9),(s*(64-k*1.5),46,10),(s*(61-k*5),25,9)],[4.6,4.6,3.4,5],v)
            ring(s*62,46,10,8,1.8,gold()); ball(s*62,38,16,(3,5,3),gold())
    if t>=2:
        for s in(-1,1):
            X=s*56; box(X,24,14,16,5,10,M('#5b4668'),1.4); [(cyl(X-5+k*5,28,14,2.2,14+k%2*4,gloss([Y0,B0,G0][k]),.5),tent(X-5+k*5,42+k%2*4,14,3.2,5,M(R0),20)) for k in range(3)]
            pole(s*76,100,120,M('#5b4668'),1.4,2); ball(s*76,122,2,3.4,E('#ff9ab4','#ff5f8a',5))
    if t>=3: pass
def star(x,u,d,r,m):
    v=[];n=10
    for y in(-.25,.25):
        for i in range(n): a=2*math.pi*i/n+math.pi/2; q=(r if i%2==0 else r*.5)/10; v.append((q*math.cos(a),y,q*math.sin(a)))
    f=[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]; me=bpy.data.meshes.new('s'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); me.materials.append(m); o.location=V(x,u,d); q=o.modifiers.new('b','BEVEL'); q.width=.12; q.segments=3; q.harden_normals=True
    for p in me.polygons:p.use_smooth=True
def bus(t):
    X=0; box(X,7,0,60,20,24,M(B0,.4,.05,0,0,.4),5); box(X-2,24,0,52,17,22,M('#fff6ea',.45,.05,0,0,.3),5); box(X-2,40,0,46,3,18,wood('#a8683a'),1); [box(X-16+k*13,42,0,10,7,12,M([R0,Y0,G0][k]),1.6) for k in range(3)]
    [box(X-20+k*13,27,11,10.4,10,2,WIN(),1.8) for k in range(3)]; box(X+20,27,11,9,10,2,WIN(),1.8); [(cyl(X+s*18,7,11,7,4.4,M('#3b3145'),1.6,rot=(90,0,0)),cyl(X+s*18,7,15,3.6,1.4,metal(),.6,rot=(90,0,0))) for s in(-1,1)]
    [ball(X-24+k*7.4,17,12.4,2.6,M(COLS[k%6])) for k in range(7)]; ball(X+30,13,7,2.6,BULB()); box(X+31,6,0,3,4,20,metal(),1.2)
def rink(t):
    lathe(0,0,-24,rnd(102,6,3),M('#f6fbff',.8,.35,.5,.2,scale=6),72); lathe(0,5.2,-24,rnd(88,1.6,.6),M('#bfe8fb',.06,.02,0,.1,.8,scale=3),72)
    for q in((-40,-10,40),(10,20,46),(-10,40,60)): tube([(q[0],7,-24+q[1]),(q[0]+q[2]/2,7,-24+q[1]-7),(q[0]+q[2],7,-24+q[1]-3)],.5,M('#ffffff'))
    w=wood('#b5773f'); P=[]
    for i in range(11): a=math.pi*i/10; x=95*math.cos(a); d=-24-95*math.sin(a)*.98; P.append((x,20,d)); cyl(x,2,d,3,23,w,1.4); ball(x,26,d,(4,2.6,4),M('#ffffff',.8,.3,.5))
    tube([(p[0],20,p[2]) for p in P],1.7,w,poly=True); tube([(p[0],12,p[2]) for p in P],1.5,w,poly=True)
    for s in(-1,1): pole(s*84,4,62,M('#fff6ea'),2,-46); ball(s*84,64,-46,3.4,gold()); [ring(s*84,q,-46,1.4,1.2,M(R0)) for q in(14,26,38,50)]
    tube(arc(-84,84,60,-14,20,-46),.6,M('#5b4668'),poly=True)
    # snowman
    X=74; D=-34; wh=M('#ffffff',.85,.3,.5,.2); ball(X,14,D,11,wh); ball(X,29,D,8.2,wh); ball(X,41,D,6.4,wh); [ball(X+s*2.4,42.6,D+5.8,.95,gloss('#2b1d2b')) for s in(-1,1)]; lathe(X,40.6,D+6,[(1.4,0),(.2,7)],M('#ff8a2c'),12,rot=(90,0,8)); ring(X,35.4,D,6.4,2.2,M(R0,.9,.4)); tube([(X+4,35,D+6),(X+6,27,D+8)],[2.2,2.6],M(R0,.9,.4)); cyl(X,46,D,7.4,1.8,M('#4a3a6a'),.6); cyl(X,47,D,5,8,M('#4a3a6a'),1); [ball(X,q,D+z,1.1,gloss('#2b1d2b')) for q,z in((31,8),(26,8.6))]
    if t>=1:
        box(-66,8,10,30,4,9,w,1.6); [box(-66+s*11,2,10,4,7,8,w,1) for s in(-1,1)]; [(ball(-72+k*10,15,10,(4,4,3),M([R0,B0][k],.6,.1)),box(-72+k*10,11.6,10,8,1,1.4,metal(),.3)) for k in range(2)]
    if t>=2:
        X=-92; D=2; box(X,0,D,38,30,28,wood('#c98b4b'),2.4); shingles(X,30,D+18,46,18,18,R0,3,8); box(X,12,D+14.4,24,14,2,WIN(),1.6); box(X,8.6,D+18,30,3,8,M('#fff6ea'),1.2); [(cyl(X-7+k*9,11,D+18,2.6,5,M([R0,'#fff'][k]),.6),ball(X-7+k*9,16.4,D+18,2.2,M('#fff'))) for k in range(2)]; [ball(X-18+k*7,33,D+19,(4.4,2.6,3),M('#ffffff',.8,.3,.5)) for k in range(6)]
    if t>=3: pass
def disco(t):
    m=M('#dfe6f5',.12,0,0,0,0,.9); ball(0,0,0,10,m); 
    for i in range(1,8):
        for j in range(14): a=math.pi*i/8; b=2*math.pi*(j+i*.5)/14; box(9.8*math.sin(a)*math.cos(b),9.8*math.cos(a)-1.4,9.8*math.sin(a)*math.sin(b),3.2,2.8,.9,E(['#cfe0ff','#ffd3ea','#fff2c0','#cffff0'][(i*3+j)%4],['#5f9aff','#ff6fb0','#ffd24a','#4fe0b0'][(i*3+j)%4],1.6),.3,rot=(math.degrees(a)-90,0,90-math.degrees(b))) if math.sin(b)>-.2 else None
    cyl(0,9,0,2.6,3,gold(),.8); pole(0,11,24,M('#5b4668'),.6)
for t in range(4):
    if t!=2: add(f'fountain~{t}',fountain,(-72,-66,76,24),t)
    add(f'stage~{t}',stage,(-90,-142,92,24),t) if t<3 else None
    if t<3: add(f'rink~{t}',rink,(-122,-86,116,22),t)
for t in(0,2): add(f'carousel~{t}',carousel,(-86,-126,90,26),t)
add('carousel3',carousel,(-86,-126,90,26),3); add('carousel.top',roof3,(-62,-152,64,-92),0,ground=False)
N=20
for t in(0,1):
    for i in range(N): add(f'cf{t}.{i:02d}',ringframe,(-66,-80,66,18),t,i,N,ground=False,ppu=2)
add('ferris',ferris,(-76,-108,86,26),0); add('ferris~3',ferris,(-76,-108,86,26),3)
add('ferris.f',lambda t:ferris(0,'front'),(-60,-116,60,10),0,ground=False); add('ferris.f3',lambda t:ferris(3,'front'),(-60,-116,60,10),0,ground=False)
add('ferris.w',lambda t:ferris(0,'wheel'),(-78,-78,78,78),0,ground=False); add('ferris.w1',lambda t:ferris(1,'wheel'),(-78,-78,78,78),0,ground=False)
for i in range(6): add(f'cab{i}',cabin,(-14,-4,14,28),COLS[i],0,ground=False); add(f'cabc{i}',cabin,(-14,-4,14,28),COLS[i],1,ground=False)
for t in(0,1): add(f'bridge~{t}',bridge,(-142,-98,142,26),t)
for i in(0,1): add(f'boat{i}',boat,(-15,-20,15,4),COLS[i*3],ground=False); add(f'fish{i}',fish,(-13,-8,10,8),['#ffd24a','#5ff0d0'][i],ground=False)
add('balloons',port,(-58,-74,62,24),0)
add('bal0',balloon,(-34,-110,34,6),G0,'#fff6ea',ground=False); add('bal1',balloon,(-34,-110,34,6),R0,Y0,ground=False); add('bal2',balloon,(-34,-110,34,6),P0,'#ffd0e4',ground=False); add('bal3',balloon,(-36,-110,36,6),Y0,'#ffd96a',False,True,ground=False); add('bal4',moonb,(-28,-96,30,6),0,ground=False)
add('bus',bus,(-38,-52,42,10),0)
add('disco',disco,(-13,-26,13,13),0,ground=False)
add('jet',jet,(-20,-40,20,4),0,ground=False); add('sidejet',sidejet,(-5,-32,32,5),0,ground=False); add('drop',drop,(-4,-5,4,5),0,ground=False)
if __name__=='__main__': run(S,sys.argv[1:])

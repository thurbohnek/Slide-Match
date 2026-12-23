import sys,os; from world import *
# back.py scale theme... : backdrops 1600x800. The strip y=45..62% is what a phone sees below the board, the sides what a desktop sees.
k=float(sys.argv[1]); d='/home/user/skyv/art/out/scenes/'
FL=['#ff7a9a','#ffc43d','#fff6ea','#9a7af0']
def hills(c,c2,seed=1,amp=.5): h=height(amp,seed,8); ground(h,c,c2=c2); return h
def spread(fn,xs,y,h,**kw):
    for i,x in enumerate(xs): fn(x,y+(i%3)*1.6,h,**kw)
def meadow():
    h=hills('#7fce70','#9adf80',1); [tree(x,y,h,s,c) for x,y,s,c in [(-22,14,1.7,'#4fb765'),(-13,10,1.3,'#58bd68'),(-5.5,13,1.1,'#43ab62'),(4.6,12,1.2,'#58bd68'),(12.5,10,1.5,'#4fb765'),(21,13,1.8,'#43ab62'),(29,17,1.8,'#58bd68'),(-31,18,1.9,'#58bd68')]]
    house(-9,17,h,rc='#ef6a7f'); house(9,18,h,rc='#5aa9ee'); fence(-20,-9,6,h); fence(9,20,6,h); path(h,[(-3,-22),(0,-6),(2,4),(-1,12),(1,24)],1.3); flowers(h,150,-26,26,-12,8,FL,2,1.1,lambda x,y:abs(x)<3)
def garden():
    h=hills('#86d07a','#a4e08c',2.2)
    for x in(-19,-10.5,-3.4,3.8,11,19.5): 
        bush(x,9,h,1.6,'#4fb765','#ff7a9a' if int(x)%2 else '#ffc43d')
    for x,y in [(-15,12),(-6.6,13),(7.4,13),(15,12)]:   # arches of roses
        z=h(x,y); tube([(x-1.3,y,z),(x-1.3,y,z+2.4),(x-.8,y,z+3.5),(x+.8,y,z+3.5),(x+1.3,y,z+2.4),(x+1.3,y,z)],.17,m('#fff6e6'))
        for i in range(11): a=math.pi*i/10; ball((x+1.3*math.cos(a),y-.15,z+2.35+1.15*math.sin(a)),.26,m(['#ff7a9a','#ffb3c4','#fff6ea'][i%3],.7)); 
    for r in range(4): 
        for i in range(34): flower(-26+i*1.6+(r%2)*.7,-3+r*2.4,h,FL[r],1.5)
    [tree(x,20,h,1.9,c) for x,c in [(-26,'#58bd68'),(-17,'#4fb765'),(0,'#58bd68'),(18,'#4fb765'),(27,'#43ab62')]]
def circus():
    h=hills('#8fcf74','#abdf86',.6); tent(-11.5,12,h,3.6,2.4); tent(12,13,h,4,2.6,'#48b7f8'); tent(.4,20,h,3.4,2.2,'#9a5cf0'); wheel(24,20,h,4.4); wheel(-26,21,h,4.2)
    for x0 in(-22,-8,6): # bunting
        P=[(x0+i*1.45,7.4,h(x0+i*1.45,7.4)+3.3-1.0*math.sin(math.pi*i/10)) for i in range(11)]; tube(P,.05,m('#fff6e6'))
        for i,p in enumerate(P[:-1]): cone((p[0]+.7,p[1],p[2]-.85),.02,.36,.72,m(COLS[i%6]),4,.04,math.pi/4)
        for q in(P[0],P[-1]): tube([(q[0],q[1],q[2]-3.6),(q[0],q[1],q[2]+.3)],.12,m('#9a5cf0')); ball((q[0],q[1],q[2]+.4),.2,m('#ffc43d',.4))
    path(h,[(0,-22),(.4,-5),(0,6),(.4,17)],1.8); flowers(h,60,-24,24,-10,4,FL,4,1.1,lambda x,y:abs(x)<3)
def night():
    NIGHT[0]=True; h=hills('#6f86d6','#8294e2',3); [house(x,y,h,rc=c,wc='#e9e2ff',rot=r) for x,y,c,r in [(-17,12,'#9a6ae8',.1),(-9.5,10,'#5a7be0',.08),(-3,14,'#c56ad0',0),(4.4,12,'#5a7be0',0),(11,10.4,'#9a6ae8',-.08),(19,13,'#c56ad0',-.1)]]
    [tree(x,y,h,s,'#5a78cf') for x,y,s in [(-23,12,1.7),(-13.4,15,1.5),(.8,17,1.3),(8,16,1.4),(15,15,1.5),(25,14,1.8)]]; [lamp(x,7,h) for x in(-13,-6,1.6,8,15)]
    path(h,[(-24,3),(-8,4.2),(8,3.4),(25,4.4)],.9,'#a9b2ee'); flowers(h,60,-24,24,-10,2,['#fff6ea','#c3b1ff'],6,1); NIGHT[0]=False
def rocks():
    h=hills('#e7b98a','#f2cfa0',1.7); r=random.Random(3)
    for x,y,s in [(-23,14,2.6),(-15,11,1.9),(-8,14,2.3),(-2,18,2.6),(5,13,1.8),(12,12,2.3),(20,14,2.8),(28,18,3)]:
        z=h(x,y); w=['#c98af0','#e88fae','#8fa4f0','#f0a070'][int(x+30)%4]
        for i,(a,q) in enumerate([(0,1),(.12,.82),(-.1,.62),(.05,.4)]): box((x+a*s,y,z+s*(.35+i*.72)),(s*1.5*q,s*1.3*q,s*.75),m(w if i%2 else '#fff0dc',.9,.4,.3,6),.3*s*q,.2*i)
    for x,y in [(-19,7),(-11,6),(-4.6,8),(2,7.4),(8.6,6.4),(16,7)]:  # soft cacti
        z=h(x,y); g=m('#4fb78a',.8,.4); tube([(x,y,z-.2),(x,y,z+1.9)],.38,g); tube([(x,y,z+.8),(x+.8,y,z+.85),(x+.85,y,z+1.5)],.23,g); tube([(x,y,z+1.0),(x-.75,y,z+1.05),(x-.8,y,z+1.7)],.22,g); ball((x,y-.1,z+2.25),.2,m('#ff7a9a'))
    flowers(h,50,-24,24,-10,4,['#ff7a9a','#fff6ea'],7,1)
def crates():
    h=hills('#9fce7e','#b9de92',2.8); r=random.Random(5); w=m('#d9a066',.85,.2,.2,8); e=m('#b87a45',.8,.2)
    def crate(x,y,z,s,rot):
        box((x,y,z+s/2),(s*.94,s*.94,s*.94),w,.06,rot)
        for a in(-1,1):
            for q in ((s,.16*s,0,a*.42*s),(.16*s,s,a*.42*s,0)): c,n=math.cos(rot),math.sin(rot); dx,dz=q[2],q[3]; box((x+dx*c+.47*s*n,y+dx*n-.47*s*c,z+s/2+dz),(q[0],.14*s,q[1]),e,.05,rot)
    for x,y,n in [(-22,12,3),(-15,9,2),(-8.4,11,3),(-1.6,13,2),(4.6,10,2),(11,11,3),(17.6,9.6,2),(24,13,3)]:
        z=h(x,y)-.1; R=r.uniform(-.25,.25); crate(x-1,y,z,1.9,R); crate(x+1.05,y+.2,z,1.7,-R)
        if n>2: crate(x,y,z+1.75,1.7,R*1.4)
    for x in(-18.6,-4.8,8,21): tree(x,16,h,1.7,'#58bd68')
    house(-12,18,h,3.4,2.8,'#ef6a7f'); house(14.6,18,h,3.4,2.8,'#5aa9ee'); path(h,[(0,-22),(1,-4),(-1,8),(.6,24)],1.5); flowers(h,60,-24,24,-10,4,FL,8,1,lambda x,y:abs(x)<3)
def oldtown():
    h=hills('#a9cf86','#c3de9c',1.1,.28); C=['#ef6a7f','#5aa9ee','#ffb23d','#9a6ae8','#3fbf90']; W_=['#ffe9c9','#fff3e0','#ffdfe0','#e9f3ff','#ffeccf']
    for i,x in enumerate(range(-27,30,4)): 
        if x==1: continue
        house(x+.4*(i%2),11+(i%3),h,2.8,2.3,C[i%5],W_[(i*2)%5],0,'#7a4a6a' if i%2 else '#8a5a3b',True,2.4,1+(i%2))
    x,y=1.2,14; z=h(x,y)-.2; box((x,y,z+3),(2.4,2.4,6.2),m('#ffe3c0',.8),.2); roof(x,y,z+6,3,3,2.2,m('#7c5bd0')); ball((x,y-1.25,z+4.7),(.8,.12,.8),m('#fff6e6',.4)); tube([(x,y-1.4,z+4.7),(x,y-1.4,z+5.2)],.06,m('#4a3560')); tube([(x,y-1.4,z+4.7),(x+.36,y-1.4,z+4.8)],.06,m('#4a3560')); box((x,y-1.2,z+.9),(1.1,.2,1.8),m('#8a5a3b'),.3)
    for x in(-20,-11.6,-3.6,5.6,13,21): lamp(x,7,h,1.05)
    path(h,[(-40,5.6),(-10,5.4),(10,5.6),(40,5.4)],1.7,'#e7d3bd'); path(h,[(0,-24),(.6,-8),(1.2,5)],1.7,'#e7d3bd'); [bush(x,8.4,h,.9,'#5fc274','#ff7a9a') for x in(-24,-15.8,-7.8,9.2,17,25)]; flowers(h,60,-24,24,-10,2,FL,9,1,lambda x,y:abs(x-.6)<3)
def road():
    h=hills('#93d47c','#b0e38e',4.1,.75); path(h,[(-30,-2),(-14,1.4),(-4,.6),(5,4),(1,9),(-7,12),(-2,18),(8,22),(4,34)],1.35)
    for x,y in [(-10.6,4.4),(10.6,6.4),(-17,8)]:
        z=h(x,y); tube([(x,y,z-.2),(x,y,z+2.7)],.15,m('#9a6a45')); 
        for q,c,s in((2.2,'#ffc43d',1),(1.45,'#48b7f8',-1)): box((x+.35*s,y-.16,z+q),(1.7,.16,.52),m(c,.6),.1,.04*s)
    [tree(x,y,h,s,c) for x,y,s,c in [(-24,12,1.8,'#4fb765'),(-13.4,14,1.4,'#f2a65a'),(5,14,1.4,'#f2a65a'),(15,12,1.7,'#58bd68'),(22,14,1.7,'#f2a65a'),(29,17,1.9,'#4fb765')]]; house(13,17,h,rc='#ef6a7f'); house(-20,18,h,rc='#9a6ae8')
    x,y=-5.2,6.8; z=h(x,y); cone((x,y,z+1.6),1.5,.1,.8,m('#ef476f')); tube([(x,y,z),(x,y,z+2)],.08,m('#8a5a3b')); flowers(h,90,-26,26,-12,7,FL,10,1.05)
def shapes():
    h=hills('#8fcfe0','#a9deea',2.4,.4); i=0
    for x,y,s in [(-24,13,3),(-17,10,2),(-10.4,12,2.6),(-4.6,10,1.7),(1,15,2.6),(6.6,10.6,1.9),(12.6,12,2.6),(19,10,2.1),(26,14,3)]:
        z=h(x,y); c=m(COLS[i%6],.45,.2,coat=.5); c2=m(COLS[(i+2)%6],.45,.2,coat=.5); t=i%4; i+=1
        if t==0: box((x,y,z+s*.5),(s*1.3,s,s),c,.3); roof(x,y,z+s*.95,s*1.3,s,s*.7,c2)
        elif t==1: ball((x,y,z+s*.62),s*.66,c)
        elif t==2: cone((x,y,z),s*.55,s*.55,s*1.1,c,bev=.25); cone((x,y,z+s*1.05),s*.6,.1,s*.8,c2,bev=.2)
        else: box((x,y,z+s*.4),(s*1.7,s*.9,s*.8),c,.25); box((x-.1,y,z+s*1.15),(s*.9,s*.8,s*.7),c2,.25)
    for x in(-20.6,-7,3.6,15.6): bush(x,7,h,1.2,'#5fc2a0','#ffc43d')
    flowers(h,60,-24,24,-10,3,FL,11,1.1)
def snow():
    h=hills('#eef6ff','#dcecff',1.9,.6); [pine(x,y,h,s,snow=True) for x,y,s in [(-25,12,2.1),(-18,9,1.7),(-12.6,13,1.9),(-6.4,10,1.5),(-1,15,1.8),(4.4,10,1.5),(9.6,13,1.8),(15.4,9.4,1.8),(22,12,2.1),(30,16,2.3),(-32,17,2.3)]]
    NIGHT[0]=True
    for x,y,c in [(-15.6,15,'#ef6a7f'),(1.8,18,'#5aa9ee'),(12.4,16.4,'#9a6ae8')]: house(x,y,h,2.6,2.2,c); z=h(x,y)-.3; roof(x,y-.1,z+2.72,3.3,3.0,1.98,m('#ffffff',.9,.6))
    NIGHT[0]=False
    x,y=-9.4,6; 
    for x,y in((-9.4,6),(7.6,6.4)):
        z=h(x,y); w=m('#ffffff',.9,.6); ball((x,y,z+.7),.95,w); ball((x,y,z+1.95),.68,w); ball((x,y,z+2.9),.5,w); cone((x,y-.45,z+2.8),.09,.01,.1,m('#ff8a4c')); b=m('#2b1d2a',.3)
        for s in(-1,1): ball((x+s*.17,y-.47,z+3.0),.06,b)
        o=ball((x,y-.62,z+2.87),(.07,.26,.07),m('#ff8a4c')); cone((x,y,z+3.28),.42,.4,.55,m('#48b7f8')); cone((x,y,z+3.25),.66,.66,.1,m('#48b7f8')); tube([(x+.52*math.cos(a),y+.52*math.sin(a),z+2.5) for a in [i*math.pi/6 for i in range(12)]],.13,m('#ef476f'),True)
def seaside():
    h0=height(.12,1,30); h=lambda x,y: h0(x,y)*.4-(1.5*sm(6,11,y)); ground(h,'#f6dba6',c2='#fbe7bd'); 
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,60,-.62)); o=bpy.context.object; o.scale=(200,110,1); studio._fin(o,m('#3fb4ea',.18,0,.5,.7,coat=.6))
    P=[(-60+i*2,8.0+.5*math.sin(i*1.3)) for i in range(61)]; tube([(x,y,-.6) for x,y in P],.22,m('#ffffff',.9))
    x,y,z=12.5,16,-.7; ball((x,y,z),(3.4,2.4,1.0),m('#a9b0c8',.9)); 
    for i in range(5): cone((x,y,z+.7+i*1.25),1.15-.12*i,1.03-.12*i,1.26,m('#ef476f' if i%2==0 else '#fff6ea',.6),bev=.03)
    cone((x,y,z+6.9),.8,.8,.2,m('#5a3f6b')); cone((x,y,z+7.1),.48,.48,.8,m('#ffe08a',.3,0,emit=1.2)); cone((x,y,z+7.85),.72,.05,.8,m('#ef476f'))
    for x,y,c in((-13,17,'#ffc43d'),(-3,24,'#ef476f'),(22,24,'#9a5cf0'),(4,18,'#1fc98e')):
        ball((x,y,-.4),(1.5,.6,.6),m('#c98b5a',.6)); tube([(x,y,-.2),(x,y,3.4)],.07,m('#8a5a3b')); v=[(x+.12,y,.5),(x+1.7,y,.6),(x+.12,y,3.3),(x-.14,y,.7),(x-1.1,y,.75),(x-.14,y,2.8)]; me=bpy.data.meshes.new('s'); me.from_pydata(v,[],[(0,1,2),(3,5,4)]); o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); studio._fin(o,m(c,.8)); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.1
    for x,y,c in((-18,4.4,0),(-7.6,3,1),(8,3.4,2),(18.6,4.4,3)):   # parasols + towels
        z=h(x,y); tube([(x,y,z-.2),(x+.3,y,z+2.6)],.08,m('#fff6e6'))
        tent_=[]; n=10
        for i in range(n):
            a0=2*math.pi*i/n;v=[];K=5
            for k in range(K+1):
                r=1.75*math.sin(math.pi/2*k/K)+.01; zz=z+1.95+.95*math.cos(math.pi/2*k/K)
                for j in range(4): a=a0+2*math.pi/n*j/3; v.append((x+.3+r*math.cos(a),y+r*math.sin(a),zz))
            me=bpy.data.meshes.new('p'); me.from_pydata(v,[],[(k*4+j,k*4+j+1,k*4+5+j,k*4+4+j) for k in range(K) for j in range(3)]); me.update(); o=bpy.data.objects.new('p',me); bpy.context.collection.objects.link(o); studio._fin(o,m(COLS[c] if i%2 else '#fff6ea',.8)); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.08
        box((x+2.2,y-.6,z+.08),(2.4,1.2,.1),m(COLS[(c+2)%6],.9),.05,.1)
    for x,y in((-12.6,1.6),(1.4,3.4),(13.4,1.2)): ball((x,y,h(x,y)+.4),.5,m('#fff6ea',.4,coat=.6)); ball((x-.12,y-.12,h(x,y)+.45),(.45,.45,.2),m('#ef476f',.4,coat=.6))
    r=random.Random(4)
    for i in range(40): x,y=r.uniform(-24,24),r.uniform(-12,4); ball((x,y,h(x,y)+.03),(.2,.16,.1),m(r.choice(['#ffb3c4','#fff6ea','#c9b0f0','#ffc98a']),.4))
def orchard():
    h=hills('#8fd070','#a9de80',3.6,.6)
    for j,y in enumerate((8,13,18.5)):
        for i in range(-5,6): tree(i*5.6+(j%2)*2.8,y,h,1.35,['#4fb765','#5cbf66'][(i+j)%2],dots=['#ef476f','#ffb23d','#ef476f'][j])
    for x in(-16,-5.5,6,16.6):
        z=h(x,4.4); cone((x,4.4,z),.62,.82,.8,m('#c98b4b',.8,.2,.3,20)); [ball((x+a,4.4+b,z+.9+c),.26,m('#ef476f',.3,.1,coat=.6)) for a,b,c in((-.35,0,0),(.3,-.1,0),(0,.25,.05),(0,-.3,.02),(.02,0,.24))]
    for x in(-11,11.6,0.4): z=h(x,5); q=m('#ff9440',.5,.2,coat=.3); [ball((x+.33*math.cos(a),5+.33*math.sin(a),z+.45),(.42,.42,.5),q) for a in [i*math.pi/3 for i in range(6)]]; tube([(x,5,z+.8),(x+.1,5,z+1.15)],.08,m('#4f9a52'))
    house(-22,17,h,3.2,2.6,'#ef6a7f'); x,y=20.6,17; z=h(x,y); cone((x,y,z),1.5,1.05,4.4,m('#fff0dc')); cone((x,y,z+4.3),1.3,.1,1.4,m('#9a6ae8'))
    for i in range(4): a=math.pi/4+i*math.pi/2; c,s_=math.cos(a),math.sin(a); o=box((x+1.5*c,y-1.3,z+4+1.5*s_),(2.5,.1,.62),m('#fff6ea'),.05); o.rotation_euler=(0,-a,0)
    flowers(h,60,-24,24,-10,3,FL,12,1)
def mountains():
    h=hills('#86cc80','#a0dc92',2,.5)
    for x,y,s,c in [(-26,40,12.5,'#8f9fd6'),(-9,46,16.5,'#a3aee0'),(9,42,13,'#8f9fd6'),(27,45,16,'#a3aee0'),(45,40,15,'#8f9fd6'),(-45,42,17,'#a3aee0')]:
        cone((x,y,-1),s*.72,s*.10,s,m(c,.95,.4,.3,1.5),10,.9,x); cone((x,y,-1+s*.64),s*.345,s*.125,s*.385,m('#ffffff',.9,.6),10,.8,x)
    [pine(x,y,h,s) for x,y,s in [(-24,13,1.9),(-19,9,1.5),(-13.6,13,1.8),(-8,9.6,1.4),(-3,14,1.6),(3.4,10,1.4),(8.6,13,1.7),(14.6,9,1.6),(20,13,1.9),(26,11,1.8)]]; house(-11,17,h,2.8,2.2,'#ef6a7f','#d9a06a'); house(17.4,17,h,2.8,2.2,'#5aa9ee','#d9a06a')
    for x,y in((-16,5),(-5.4,5),(6.4,5.4),(11,4)): ball((x,y,h(x,y)+.2),(.9,.7,.55),m('#b9bfd6',.95,.3,.3,6))
    flowers(h,80,-24,24,-10,5,FL,13,1)
if __name__=='__main__':
    for t in sys.argv[2:]:
        nt=t=='night'; sn=t=='snow'
        start(int(1600*k),int(800*k),26,**(dict(sun=(.72,.76,1),sunk=1.9,amb=(.50,.50,.82),ambk=.75) if nt else dict(sunk=1.5,amb=(.76,.86,1),ambk=.6) if sn else {}),cam=(0,-27,8.4),look=(0,8,2.2),lens=31)
        globals()[t](); 
        for x,y,z,s in [(-27,50,14.5,2.7),(-7,60,17.5,2.4),(15,52,13.5,2.4),(35,58,17,2.8)]: cloud(x,y,z,s,'#ffffff' if not nt else '#8f97dc')
        o=d+f'raw-b-{t}.png'; render(o); print('OK',t,flush=True)

from kit import *
import time,kit
def houses(t,paint=0):
    C=[('#f7b23b','#c65f3a'),('#4fb9f5','#7d4a9c'),('#2fcb93','#d8663f')] if not paint else [('#ff93b6','#8a4fc4'),('#ffd75e','#2f80c8'),('#8fdcff','#e0703a')]
    H=[(-67,78,56),(-5,100,56),(61,74,56)]
    for i,((x,h,w),(wall,roof)) in enumerate(zip(H,C)):
        dep=46; box(x,0,-dep/2,w-4,h,dep,M(wall,.75,.2),2.6); box(x,0,-dep/2+.6,w-2,6,dep+1,stone('#c9bfc9'),2)
        if i==1: gable(x,h,0,w,30,dep,wall,roof); window(x,h+3,.4,11,11,round_=True); 
        else: shingles(x,h-1,6,w+6,34,30,roof)
        for s in(-1,1): window(x+s*12.5,h-27,.5,12,14)
        door(x+(0 if i!=1 else -9),0,.5,15,28,['#8a4f9a','#e0533f','#7a4fc0'][i])
        if i==1: window(x+13,14,.5,11,13)
        chimney(x+[-15,16,14][i],h+[14,6,14][i],-26,[30,34,28][i])
        cyl(x+[18,24,-19][i],0,6,4,7,M('#d9764a'),1,5); bush(x+[18,24,-19][i],6,.45,u=7)
        if t>=1:
            for s in(-1,1):
                X=x+s*12.5; box(X,h-35.5,5.5,19,6,7,wood('#9a5f35'),1.6)
                for k in range(4): ball(X-6.6+k*4.4,h-28,6+(k%2),(3,2.6,3),M([R0,'#ff9ec0','#ffd24d',R0][(k+i)%4],.6,.1))
                for k in range(3): ball(X-5+k*5,h-30,7.4,2.6,M('#4fae5a',.9,.4))
        if t>=3:
            if i==1:
                for s in(-1,1): box(x+s*16,h+8,8,15,5,8,wood('#9a5f35'),1.4,rot=(0,0,0)); [ (ball(x+s*16+q,h+16,8,(4.6,5,4.6),M('#4fae5a',.9,.5)),ball(x+s*16+q+1,h+15+q*.3,12.4,2,gloss('#ef3f3f'))) for q in(-4,3.6)]
            else:
                box(x,h+12,-2,40,6,9,wood('#9a5f35'),1.6)
                for q in range(5): ball(x-15+q*7.5,h+21+(q%2)*2,-2,(5,6,5),M('#4fae5a' if q%2 else '#5dbb5f',.9,.5)); ball(x-14+q*7.5,h+20+(q%2)*4,3.2,2.2,gloss('#ef3f3f'))
def bakery(t):
    box(0,0,-24,92,70,48,M('#ffd9bd',.75,.2),3); box(0,0,-23.4,94,7,49,stone('#d6b9a6'),2); shingles(0,68,6,102,36,32,'#c9503f',4,8.6)
    chimney(25,84,-24,30)
    # round bun sign
    cyl(-2,88,6,12,4,M('#fff6e6'),1.5,rot=(90,0,0)); ring(-2,88,9.6,11.6,1.3,wood('#b06c34'),flat=False); ball(-2,87,11.5,(8,5.6,3.6),M('#e09a48',.45,.1)); [ball(-5+k*3.2,90.6-abs(k-1)*.8,14,(.9,.55,.6),M('#fff3d6')) for k in range(3)]
    # window + awning + door
    box(-17,12,1,46,28,4,M('#fff8ec'),2.4); box(-17,14,2.4,41,24,3,WIN(),1.6); box(-17,8,6,50,4,11,wood('#b06c34'),1.6)
    for k in range(4): ball(-33+k*10.6,16.5,8,(5.4,4.4,4.6),M(['#d98a3c','#e6a050','#c97a2c','#e6a050'][k],.5,.15)); 
    for k in range(3): ball(-28+k*10.6,22,6,(4.6,3.8,4),M(['#f0bb6a','#d98a3c','#ffc3d4'][k],.5,.1))
    door(26,0,.5,20,34,'#a05a34')
    n=10
    for k in range(n):
        m=M(R0 if k%2==0 else '#fff6ea',.65,.1); X=-45+k*10; box(X,44,9,10.1,3,21,m,.6,rot=(28,0,0)); ball(X,39.4,18.4,(5.02,4.6,1.5),m)
    if t>=1:   # bigger oven: brick beehive oven at the left
        X=-60; dome(X,0,4,17,26,M('#cf7354',.85,.6,scale=7)); [ring(X,3+q*7,4,[17.4,16.6,13.6][q],.7,M('#f0c9ac')) for q in range(3)]
        ball(X,9,18.4,(8.6,8.4,4),M('#5a3040')); ball(X,7,20.2,(6.4,5.2,2.8),E('#ff9b3d','#ff7a1f',6)); cyl(X+4,22,0,3.4,12,M('#a5553f'),1)
        for k in range(3): ball(X-9+k*9,3.4,24,(5,3.4,3.6),M('#e6a050',.5,.15))
    if t>=2:   # cream puff cannon on the roof
        X=-34; box(X,84,8,19,8,14,wood('#8a4f7d'),2); [cyl(X+s*8,84,14,5.6,3,gold(),1,rot=(90,0,0)) for s in(-1,1)]
        lathe(X-1,91,8,[(.5,-7),(6,-6),(7.4,-1),(6.4,8),(6.6,22),(8,24),(8,27),(5,27),(4.6,20)],M('#7a6ac8',.35,0,0,0,.5),rot=(0,-52,0)); ball(X-22.4,107.6,8,(5.4,5,5),M('#fff3dc')); ball(X-22.4,111,9,(3.6,3,3.4),M('#ffffff'))
def oven_cloud(t):
    m=M('#f0c08e',.95,.35,.6)
    for a,z,r in((-22,0,11),(-9,6,14),(8,7,15),(23,0,11),(4,-4,13),(-10,-4,11)): ball(a,z,0,(r,r*.86,r*.8),m)
    tube([(-6+math.cos(a*.9)*a*1.15,3+math.sin(a*.9)*a*.95,13.6) for a in [i*.6 for i in range(16)]],1.4,M('#b5672f'))
def square(t):
    pad(76,24,'#e3c9a0',1.6,-6)
    if t>=2:
        for i in range(9):
            for j in range(4):
                x=-48+i*12; box(x,1.4,-14+j*12,11.6,2.2,11.6,E(['#ff8fb4','#fff3d8','#8fd4ff'][(i+j)%3],['#ff4f8a','#ffd98a','#3fa8ff'][(i+j)%3],1.5),.8)
    for s in(-1,1): tube([(s*70,0,-14),(s*70,96,-14)],2.6,wood('#a8683a'),poly=True); ball(s*70,98,-14,4,gold()); cyl(s*70,0,-14,6,5,stone(),2)
    tube(arc(-70,70,93,19,20,-14),.6,M('#5b4668'),poly=True)
    if t>=3:
        pole(0,0,104,M('#fff6ea'),2.4,-20); ball(0,106,-20,5,gold()); ring(0,97,-20,9,1.6,M('#4fae5a',.9,.4))
        for k in range(8): a=2*math.pi*k/8+.2; q=[(9*math.cos(a),97,-20+9*math.sin(a)),(22*math.cos(a),66,-20+18*math.sin(a)),(33*math.cos(a),30,-20+22*math.sin(a)),(46*math.cos(a),4,-20+26*math.sin(a))]; tube(q,1.25,M(COLS[k%6]))
    X=0 if t<3 else 0
    D=0 if t<2 else -4
    # party table: cloth, cake, buns, juice
    box(X,19,D,92,4,24,M('#fff6ea',.7,.1),1.8); box(X,4,D-1,86,17,20,M('#7fd0f7',.75,.15),2.4)
    for k in range(9): ball(-40+k*10,20,D+11.4,(5.1,5,1.4),M('#fff6ea',.7,.1))
    cyl(X,23,D,12,8,M('#ffb3c9',.5,.08),2); cyl(X,31,D,8.4,7,M('#fff3dc',.5,.05),2); cyl(X,38,D,5,5,M('#ffb3c9',.5,.05),1.6); [ball(X+8.6*math.cos(k),31.6,D+8.6*math.sin(k)*1.0,1.6,gloss(R0)) for k in range(0,7)]
    ball(X,44.6,D,2.6,gloss(R0)); [ball(-34+a,26+b,D+2,(4.4,3.4,4),M(c,.5,.1)) for a,b,c in((0,0,'#e6a050'),(8,0,'#d98a3c'),(4,5,'#f0bb6a'))]
    for a,c in((24,Y0),(32,G0),(40,R0)): cyl(a,23,D+2,3,8,gloss(c),.8,3.6); pole(a,30,37,M('#fff'),.6,D+2,a+2)
    if t>=1: 
        lights_on(-70,0,88,14,9,-12); lights_on(0,70,88,14,9,-12) if t<3 else lights_on(0,70,88,14,9,-12)
def garden(t):
    pad(72,20,'#8a5f3d',4,0); 
    for i in range(18): a=2*math.pi*i/18; ball(70*math.cos(a),3,19*math.sin(a),(6.6,4.2,4.6),stone(['#d8d2dc','#c3bccb','#e6dfe4'][i%3]))
    rnd_=random.Random(3)
    if t>=3:   # hedge maze along the back
        g=M('#3f9a52',.95,.6,.6,scale=12); 
        for x,d,w,dp in((-38,-15,56,5),(14,-15,36,5),(52,-13,18,5),(-62,-6,5,16),(-30,-7,5,12),(4,-7,5,12),(30,-8,5,10),(-14,-4,30,5)): box(x,3,d,w,17,dp,g,2.2)
    if t>=2:   # greenhouse
        X=44; gl=M('#d6f6ff',.08,0,0,.0,1); m=M('#fff8ec',.5,.05); box(X,3,-8,42,20,20,E('#c8f1ee','#ffd27a',1.0),1.6)
        for k in range(5): pole(X-20+k*10,3,24,m,1,2.6)
        for s in(-1,1): box(X,24 if s>0 else 24,-8+s*5.4,44,2,13.6,E('#dff8ff','#ffd27a',.8),.8,rot=(s*38,0,0))
        tube([(X-22,33,-8),(X+22,33,-8)],1.4,m,poly=True); tube([(X-22,23.6,3.4),(X+22,23.6,3.4)],1.2,m,poly=True); [pole(X-22+k*11,24,33,m,.8,3.4,None,-8) for k in range(5)]; box(X-6,3,3,11,17,2,M('#7fcf9a'),1.4)
        for k in range(3): ball(X+6+k*5.4,8+k%2*2,3,(3,4,1.6),M('#4fae5a')); ball(X+6+k*5.4,9+k%2*3,4.6,1.2,gloss('#ef3f3f'))
    if t>=1:
        for i,(x,h) in enumerate(((-58,40),(-46,48),(-35,42))):
            pole(x,3,h,M('#3f9a52'),1.5,-4); [ball(x+7.4*math.cos(a),h+7.4*math.sin(a),-3,(3.8,2.4,1.5),M('#ffc62e'),(0,-math.degrees(a),0)) for a in [2*math.pi*k/11 for k in range(11)]]; ball(x,h,-1.6,(5.6,5.6,2.8),M('#7a4a2a',.9,.6)); ball(x+5,h*.45,-3,(5.4,2,2.4),M('#3f9a52'),(0,-28,0)); ball(x-5,h*.33,-3,(5.4,2,2.4),M('#3f9a52'),(0,28,0))
    for i in range(17):
        x=-58+i*7.3; d=[6,-2,11,2][i%4]*(1 if abs(x)<48 else .6)
        if t>=2 and x>22 and d<4: d=9
        flower(x,d,10+(i*5%4)*1.6,COLS[(i*5)%6],3,1.15)
    for x in(-66,66): bush(x,2,.75,u=1)
def circus(t):
    S=[M(R0,.7,.12),M('#fff6ea',.7,.12)]; pad(94,40,'#d9bf95',2,-34)
    lathe(0,0,-38,[(80,0),(81,3),(80,64),(76,66)],S,96,n=24)
    tent(0,64,-38,90,78,S,96,n=24,sag=.10,tip=2.4); scallops(0,63,-38,89,24,11.8,8,[M(shade(R0,.92),.7,.1),M('#ffe3b3',.7,.1)],2.4)
    ring(0,66,-38,89.6,2,gold())
    # entrance
    cyl(0,0,43,19,38,M('#4a2748',.9,.1),1,sd=.2); ball(0,37,43,(19,14,4),M('#4a2748',.9,.1)); E1=E('#7a3b52','#ff9a4a',1.1); ball(0,17,45.6,(12,20,2.6),E1)
    for s in(-1,1): tube([(s*4,50,47),(s*16,34,48),(s*20,14,48),(s*25,0,48)],[4,6.4,6,8],M('#ffcb45',.65,.12)); ball(s*20,15,50,(7.4,2.6,3.6),M(R0))
    tube([(-20,42,47),(-10,52,48.6),(0,55,49),(10,52,48.6),(20,42,47)],2.6,gold()); ball(0,57,50,6,E('#ffe08a','#ffc23d',4))
    pole(0,140,166,wood('#8a4f7d'),1.8,-38); ball(0,167,-38,3.4,gold())
    if t>=1:
        for s in(-1,1):
            X=s*82; cyl(X,0,20,7,5,M('#5b4668'),2); pole(X,4,18,M('#5b4668'),2,20); lathe(X,20,20,[(4,-8),(8,-4),(9.4,6),(8.4,8),(7,7)],M('#7a6ac8',.4,0),rot=(0,-s*36,0)); ball(X-s*4.4,26,20.4,(6.6,3,6.6),E('#fff0b0','#ffd46a',10),(0,-s*36,0))
    if t>=2:   # trapeze frame
        X=0
        for s in(-1,1): tube([(s*34,44,56),(s*34,128,30)],1.8,gold(),poly=True)
        tube([(-36,128,30),(36,128,30)],1.8,gold(),poly=True)
        [ball(s*36,129,30,3.2,M(B0)) for s in(-1,1)]
    if t>=3:
        X=62; [cyl(X+s*9,1,56,8,4,wood('#8a4f7d'),1.4,rot=(90,0,0)) for s in(-1,1)]; [ball(X+s*9,1.4,60,2.4,gold()) for s in(-1,1)]
        lathe(X,13,54,[(.5,-12),(8,-10),(9.6,-3),(8.6,14),(8.8,30),(11,32),(11,36),(7,36),(6.6,26)],[M(B0,.4,0,0,0,.4)],rot=(0,38,0)); [ball(X+4+q*6,17+q*8,63,(2.6,2.6,1),M(Y0)) for q in(0,1,2)]
        ball(X+22.6,41,55,(6.4,6.4,6.4),M(O0)); ball(X+22.6,41.6,60,(4.6,4,2),M('#f3cfae'))
def bandstand(t):
    pad(66,20,'#d8b98a',1.6); cyl(0,0,0,57,13,wood('#c98b4b'),3,sd=.62); cyl(0,12,0,55,2.6,M('#f0c182',.6,.2),1.2,sd=.62); box(0,0,39,30,5,10,wood('#b5773f'),1.6); box(0,5,35,26,4,9,wood('#c98b4b'),1.6)
    W=M('#fff8ec',.5,.05); 
    for a in(18,62,118,162): pole(50*math.cos(math.radians(a)),14,78,W,2.6,-31*math.sin(math.radians(a)))
    for s in(-1,1): pole(s*49,14,78,W,2.8,8); ball(s*49,16,8,4,W); 
    ring(0,31,0,1,.1,W)
    for a0,a1 in((205,245),(-65,-25)): pass
    tube([(50*math.cos(math.radians(a)),32,-31*math.sin(math.radians(a))) for a in range(-8,189,14)],1.6,W); [pole(50*math.cos(math.radians(a)),14,32,W,1,-31*math.sin(math.radians(a))) for a in range(8,180,12)]
    ms=[M('#2fcb93',.7,.15),M('#fff6ea',.7,.12)]; o=dome(0,76,0,65,36,ms,96,n=16,curve=1.05); o.scale=(1,.66,1); scallops_e(0,75,65,43,16,12.4,8,[M('#1fa877',.7,.1),M('#ffe3b3',.7,.1)])
    ball(0,114,0,5,gold()); 
    if t>=1:
        for X in(-36,-24): lathe(X,30,4,[(1,-9),(1.3,-2),(1.8,5),(6.4,12),(7,13),(4,11)],gold(),rot=(0,-62,0)); pole(X+3,14,30,M('#5b4668'),1,2)
    if t>=2:
        cyl(33,24,8,10,9,[M(R0,.4,0,0,0,.4)],1.4,rot=(90,0,0)); cyl(33,24,8.8,8.6,.9,M('#fff6ea'),.3,rot=(90,0,0)); cyl(21,16,6,5.4,9,gloss(B0),1.2); cyl(21,25,6,5.2,1.2,M('#fff6ea'),.5); cyl(45,34,-2,7,1.1,gold(),.4,rot=(12,0,0)); pole(45,14,34,M('#5b4668'),.8,-2)
    if t>=3:
        for i,a in enumerate((200,232,308,340)): 
            x=58*math.cos(math.radians(a)); d=-38*math.sin(math.radians(a)); pole(x,58,70,M('#5b4668'),.5,d+2); lantern(x,50,d+2,COLS[(i*2+1)%6],1)
        lights_on(-56,56,70,12,14,34)
def scallops_e(x,u,rx,rd,n,w,h,mats,th=1.8):
    for i in range(n):
        a=2*math.pi*(i+.5)/n; o=ball(x+rx*math.cos(a),u,-rd*math.sin(a),(w*math.hypot(math.sin(a),math.cos(a)*rd/rx),h,th),mats[i%len(mats)]); o.rotation_euler=(0,0,math.atan2(rd*math.cos(a),-rx*math.sin(a)))
def lantern(x,u,d,c,s=1):
    ball(x,u,d,(5.4*s,6.6*s,5.4*s),E(c,c,3.4)); cyl(x,u+5*s,d,3*s,2.4*s,M('#5b4668'),.8*s); cyl(x,u-7.4*s,d,2.6*s,2.2*s,M('#5b4668'),.8*s); tube([(x,u+7*s,d),(x,u+10*s,d)],.6*s,M('#5b4668'),poly=True)
S={}
def add(n,f,b,*a,ground=True,ppu=2.4): S[n]=(f,b,a,ground,ppu)
for t in range(4):
    add(f'houses~{t}',houses,(-110,-160,112,22),t); add(f'housesp~{t}',houses,(-110,-160,112,22),t,1)
    add(f'square~{t}',square,(-90,-116,96,22),t); add(f'garden~{t}',garden,(-80,-62,84,16),t); add(f'circus~{t}',circus,(-108,-176,116,24),t); add(f'bandstand~{t}',bandstand,(-76,-124,82,22),t)
for t in range(3): add(f'bakery~{t}',bakery,(-86,-132,72,20),t)
add('bakery.cloud',oven_cloud,(-40,-28,40,24),0,ground=False)
def run(S,args):
    ps='dg'; q=[]
    for a in args:
        if a.startswith('-p'): ps=a[2:]
        elif a.startswith('-s'): run.s=int(a[2:])
        else: q+= [k for k in S if k==a or (a.endswith('*') and k.startswith(a[:-1]))]
    for n in q:
        t0=time.time(); f,b,a,g,ppu=S[n]; kit.PITCH=0 if n.startswith(('ferris.w','hand')) else math.radians(15); start(getattr(run,'s',18)); f(*a)
        bpy.context.scene.view_settings.exposure=-.32 if n in('ground','hills') else 0
        if g: catcher()
        shoot(n,b,ppu,ps); print('DONE',n,round(time.time()-t0,1),flush=True)
if __name__=='__main__': run(S,sys.argv[1:])

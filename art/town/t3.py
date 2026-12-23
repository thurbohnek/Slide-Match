from kit import *
import t1,t2
from t1 import S,add,lantern,run
from t2 import star,WATER,balloon
S.clear()
MET='#5b4668'
def lamp(t):
    m=M(MET,.4,.05,.1,.05,.4); cyl(0,0,0,7,4,m,1.6); cyl(0,3,0,4.4,5,m,1.6); pole(0,6,72,m,2.1); ball(0,40,0,(3.2,1.8,3.2),m); lathe(0,72,0,[(3,0),(6,3),(7.4,4)],m,32); lathe(0,76,0,[(5.4,0),(7.8,8),(8,14),(6,16)],E('#fff3c0','#ffc452',7),32); lathe(0,91,0,[(9.6,-1),(9.8,0),(6,5),(2,7.4),(1.8,9),(.4,10.4)],m,32)
    tube([(-1,62,0),(-8,64,0),(-11,60,0),(-8,57,0)],1,m); tube([(1,62,0),(8,64,0),(11,60,0),(8,57,0)],1,m)
def bench(t):
    m=M(MET,.4,.05,.1,.05,.4); w=[wood('#d2914e'),wood('#c0803f')]
    for k in range(3): box(0,12,-2+k*4.6,68,3,4.2,w[k%2],1.2); box(0,18+k*6,-7-k*1.2,68,4.8,3,w[(k+1)%2],1.3)
    for s in(-1,1): tube([(s*27,0,9),(s*27,11,9),(s*27,12,-4),(s*27,35,-10)],1.8,m,poly=True); tube([(s*27,11,-5),(s*27,0,-9)],1.8,m,poly=True); tube([(s*31,20,-8),(s*31,21,6),(s*31,12,9)],1.7,m)
def paint(t):
    lathe(0,0,0,[(19,0),(20.6,1.4),(20.6,31),(22,32),(22,34),(20,34),(19,30)],metal(),56); cyl(0,29,0,19.4,2,gloss(R0),.6); tube([(14,33,16),(15,22,16.6),(14.4,14,16.6)],[4,3.4,3.8],gloss(R0)); tube([(4,33,20),(4,27,20.6),(4,24,20.6)],[3.4,3,3.2],gloss(R0)); box(-4,8,20,20,14,1.4,M('#fff6ea'),.6); [ball(-10+k*6,15,21,(2.4,2.4,.6),M([Y0,G0,B0][k])) for k in range(3)]
    tube([(-21,31,0),(-15,52,0),(0,58,0),(15,52,0),(21,31,0)],1.1,metal()); o=box(33,2,12,6,26,4,wood('#c98b4b'),2,rot=(0,28,0)); box(27,26,12,11,6,5,metal(),1,rot=(0,-28,0)); 
    box(24,30,12,11,10,4.4,M(B0,.9,.4),1.8,rot=(0,-28,0))
def statue(hood):
    st_=stone('#a7a1b8'); a=stone('#918ba4'); box(0,0,-2,74,7,40,a,2); box(0,6,-2,58,24,32,st_,2.4); box(0,29,-2,68,7,38,a,2.4); box(0,12,14.6,40,13,2.4,gold(),1.6)
    n0=set(bpy.data.objects); F='x'
    B=lambda x,y,d,r:ball(x-50,96-y,d,r,st_)
    q=lambda x,y,d=0:(x-50,96-y,d)
    for s in(-1,1): tube([q(50+s*5,68),q(50+s*6,80),q(50+s*7,91)],[5.6,5.4,5.2],st_); B(50+s*8.2,93,2,(7.4,4.4,9.4))
    lathe(0,96-76,0,[(8,0),(13.6,2),(15,7),(14.2,16),(12.6,26),(10.5,34),(5,37)],st_,40,sd=.75)
    tube([q(40,46),q(33.5,54,1),q(33,64,4),q(36,71,7)],[5.5,5.8,5.6,5.2],st_); B(36,73,8,(5,5,5)); tube([q(60,47),q(69,42,1),q(74,31,3),q(75,21,4)],[5.5,5.8,5.4,5],st_); B(75.4,16,5,(5.4,5.4,5.4))
    B(50,29,0,(17.5,17,16.8)); B(50,31.5,8.2,(11.6,11,10)); ring(0,64.6,12.4,11.6,2.4,st_,flat=False); [B(50+x,y,14.4,(r*12,r*10,4)) for x,y,r in((-6.5,24.6,.38),(-2,23.2,.46),(3,23.2,.46),(7,24.8,.36))]
    dk=M('#5d586c',.6); [ball(s*4.4,65.4,17.6,(2.1,2.7,1.2),dk) for s in(-1,1)]; tube([(x,60.8-1.9*(1-(x/3.4)**2),18) for x in(-3.4,-1.7,0,1.7,3.4)],.85,dk)
    if hood=='bear': [B(50+s*11.6,16,0,(6,6,3.6)) for s in(-1,1)]
    elif hood=='bunny': [tube([q(50+s*7,16),q(50+s*9,6),q(50+s*11,-4)],[5,6,3.4],st_) for s in(-1,1)]
    elif hood=='cat': [lathe(s*10,96-19,0,[(6.4,0),(5,5),(1.4,13),(.4,13.6)],st_,20,rot=(0,s*18,0)) for s in(-1,1)]
    elif hood=='frog': [(B(50+s*9,13.4,3,(6.4,6.4,6)),ball(s*9,83.4,8.4,(2.4,3,1.2),dk)) for s in(-1,1)]
    elif hood=='dino': [lathe(0,96-15+0-abs(k)*3.4,-k*5-2,[(4.6,0),(3,5),(.6,10)],st_,16,sd=.6,rot=(0,0,90)) for k in(-1,0,1)]; [lathe(s*8,96-15,0,[(4,0),(2.6,4),(.6,8)],st_,16,rot=(0,s*24,0)) for s in(-1,1)]
    elif hood=='unicorn': lathe(0,96-15,5,[(3.6,0),(2.8,6),(.4,19)],gold(),20); [lathe(s*11,96-18,0,[(4.4,0),(3.4,5),(.6,10)],st_,16,rot=(0,s*22,0)) for s in(-1,1)]
    e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects)-n0-{e}: o.parent=e
    e.scale=(.68,)*3; e.location=V(0,35.5,-2)
def duck(c,wing,head,x,s,d,k=1.0):
    b=M(c,.6,.1,.3); ball(x,8*k,d,(9.4*k,6*k,6.4*k),b); ball(x-s*8*k,11*k,d,(4*k,2.6*k,3*k),b,(0,s*35,0)); ball(x+s*6.6*k,16*k,d,5.2*k,M(head,.6,.1,.3)); ball(x-s*1*k,9.6*k,d+5*k,(6*k,3.6*k,2*k),M(wing,.6,.1,.3)); ball(x+s*12*k,15*k,d+.6,(3.2*k,1.3*k,2.2*k),M('#ff9a2e',.4)); ball(x+s*8.4*k,17.6*k,d+4.2*k,.95*k,gloss('#2b1d2b'))
def pond(t):
    lathe(0,0,-48,rnd(76,1.4,.6),WATER(),72,sd=.62); rr=random.Random(5)
    for k in range(34): a=2*math.pi*k/34; ball(78*math.cos(a),1.6,-48-49*math.sin(a),(rr.uniform(6,9.4),rr.uniform(3.4,6.4),6),stone(['#d3d0dc','#bab8c8','#e4dfe6'][k%3]))
    for x,d,n in((62,-60,4),(-66,-66,4),(70,-30,3)):
        for q in range(n): h=22+(q*7)%13; pole(x+q*4,1,h+4,M('#4fae5a'),1.1,d,x+q*4+q-1.5); ball(x+q*4+q-1.5,h+6,d,(2.2,5,2.2),wood('#8a5530')) if q%2==0 else None
    for a,d,r in((-34,-28,8),(-18,-22,6),(36,-72,7)): cyl(a,1.6,d,r,1.2,M('#48b065',.6,.15),.5)
    ball(-34,4.6,-28,(3.4,2.8,3.4),M('#ff9ec6'))
def ducks(i): duck(*[('#ffd84a','#ffc928','#ffd84a',0,1,0),('#b98a62','#a27450','#2f9e74',0,-1,0),('#ffe680','#ffdc5c','#ffe680',0,1,0,.62)][i])
def clock(t):
    W='#f0cfa2'; box(0,0,-24,60,9,54,stone('#c9bfc9'),2.4); box(0,8,-24,48,130,44,M(W,.75,.2),3); [box(s*23,8+k*13,-1.6,7,7.4,3.4,M('#dcb283',.75,.2),1.2) for s in(-1,1) for k in range(10)]
    box(0,82,-24,56,5,52,M('#fff6ea',.6,.08),1.8); box(0,136,-24,60,6,56,M('#fff6ea',.6,.08),2)
    lathe(0,141,-24,[(40,0),(40,2),(24,18),(9,38),(2,47),(.4,48)],[M('#4f7fd0',.7,.2),M('#5c8fe0',.7,.2)],4*12,n=24,off=6,sx=1,sd=1); ball(0,190,-24,4,gold())
    cyl(0,110,-2,20.5,5,gold(),1.6,rot=(90,0,0)); cyl(0,110,2,17.6,2,E('#fffaf0','#ffd68a',1.5),.8,rot=(90,0,0))
    for k in range(12): a=2*math.pi*k/12; ball(14.4*math.cos(a),110+14.4*math.sin(a),4.4,1.5 if k%3==0 else .9,M(MET))
    box(0,46,-1.6,20,28,4,M('#fff6ea'),8); box(0,48,0,15,23,3,WIN(),6); box(0,48,1.4,1.2,23,2,M('#fff6ea'),.4); door(0,0,-1,20,32,'#8a5530')
    for s in(-1,1): bush(s*32,2,.8,fl='#ff9ec6')
def hand(l,w): 
    m=M(MET); tube([(0,-3,0),(0,l,0)],[w,w*.7],m,poly=True); ball(0,l,0,w*1.3,m); ball(0,0,1,2.4,gold())
def fwtower(t):
    p=M('#9a72c9',.45,.08,.1,.05,.3)
    for s in(-1,1):
        for d in(-1,1): tube([(s*25,0,-14+d*14),(s*8,130,-14+d*5)],2.7,p,poly=True)
        tube([(s*-22,10,1),(s*13,86,-6)],1.7,p,poly=True); tube([(s*-13,88,-6),(s*8,126,-9)],1.5,p,poly=True)
    for u,w in((44,19),(86,14)): box(0,u,-14,w*2+4,4,30-(u/6),M('#f0c182',.6,.2),1.4)
    box(0,0,-14,64,5,46,stone('#c9c4cf'),2); cyl(0,128,-14,19,7,wood('#c98b4b'),2); [pole(16*math.cos(a),134,142,p,1,-14+16*math.sin(a)) for a in [2*math.pi*k/9 for k in range(9)]]; ring(0,142,-14,16,1.2,p)
    lathe(0,137,-14,[(5,0),(9,3),(10,10),(10,24),(8,34),(3,44),(.4,47)],[M(R0,.4,.03,.1,.05,.4)],40); ring(0,148,-14,10.2,1.8,M('#fff6ea')); ring(0,162,-14,10,1.8,M('#fff6ea')); ball(0,156,-4.6,(4,4,1.6),E('#ffe08a','#ffc23d',4)); [box(s*11,136,-13,6,13,3,M(Y0),1.4,rot=(0,s*16,0)) for s in(-1,1)]
    [(cyl(-16+k*9,5,4,3,12+k%2*4,gloss([Y0,B0,G0,R0][k]),.6),tent(-16+k*9,17+k%2*4,4,4.4,6,M(R0),20)) for k in range(4)]
def burst(c):
    c2=c; [ [ball(r*math.cos(a),r*math.sin(a),0,(q*1.0,)*3,E(c,c,5)) for r,q in((8,1),(13,1.5),(18.6,2.3))] for a in [2*math.pi*k/12 for k in range(12)]]; ball(0,0,0,3,E('#fff6d0','#fff0b0',6))
def treehouse(t):
    tr=wood('#94603c'); tube([(0,0,-22),(-3,40,-22),(2,84,-22),(0,118,-24)],[13,9.6,9,8],tr); [tube([(s*4,3,-20),(s*14,3,-14),(s*22,-1,-8)],[7,5,2],tr) for s in(-1,1)]; tube([(0,76,-22),(-22,98,-24),(-38,116,-26)],[6,5,4],tr); tube([(0,76,-22),(24,100,-26),(38,118,-28)],[6,5,4],tr)
    g=[M(shade('#4fae5a',k),.9,.55,.6,scale=10) for k in(1,.92,1.08)]
    for i,(x,u,d,r) in enumerate(((-46,122,-40,28),(-20,146,-44,30),(16,154,-44,31),(48,130,-40,29),(0,126,-54,30),(-58,106,-34,17),(60,110,-34,18),(34,152,-34,18),(-38,148,-34,17))): ball(x,u,d,(r,r*.9,r),g[i%3])
    box(0,87,-12,94,6,44,wood('#c98b4b'),2); [box(-42+k*12,92,-12,11,2.4,45,wood(['#d79a58','#c98b4b'][k%2]),1) for k in range(8)]
    box(-8,94,-18,50,34,30,M('#f9b440',.75,.2),2.4); gable(-8,127,-3,50,24,30,'#f9b440',R0); window(-19,102,-2.4,13,14); door(6,94,-2.6,13,24,'#8a4f9a',False); window(-8,131,-2.2,8,8,round_=True,bars=False)
    for s in(-45,-33,28,37,45): pole(s,94,108,tr,1.5,8)
    tube([(-45,108,8),(-33,108,8)],1.5,tr,poly=True); tube([(28,108,8),(45,108,8)],1.5,tr,poly=True)
    for s in(-1,1): tube([(39+s*6.4,2,20),(35+s*6.4,92,10)],1.7,wood('#d79a58'),poly=True)
    for k in range(7): u=10+k*12; x=39-4*(u/92); tube([(x-7,u,20-10*u/92),(x+7,u,20-10*u/92)],1.5,wood('#e2a865'),poly=True)
    lantern(-40,80,10,Y0,.9); tube([(-30,87,8),(-30,60,8)],.7,M('#e8c79a')); ring(-30,46,8,12,3.6,M('#4a4257',.7),flat=False)
def stall(t):
    box(0,0,-14,146,6,44,stone('#c9bfc9'),2); [box(-63+k*18,5,8,17.4,31,3,wood(['#c98b4b','#bd7f42','#d79a58'][k%3]),1.4) for k in range(8)]; box(0,35,2,152,5,24,M('#f0c182',.55,.2),2); box(0,8,-34,140,120,4,wood('#a06a3a'),1.4)
    for s in(-1,1): pole(s*68,5,126,M('#fff6ea'),3,10); pole(s*68,5,126,M('#fff6ea'),3,-32)
    for u in(62,90): box(0,u,-16,138,4,24,wood('#d79a58'),1.4)
    n=14
    for k in range(n): X=-73.7+k*11.34; m=M(B0 if k%2 else '#fff6ea',.65,.1); box(X,117,2,11.4,4,42,m,1,rot=(24,0,0)); ball(X,110.6,22.6,(5.7,5.6,1.7),m)
    box(0,129,14,108,24,5,wood('#b5773f'),4); box(0,131.4,16.4,101,19,3,M('#fff6ea',.7,.08),3); [ball(s*54,141,17,4,gold()) for s in(-1,1)]; box(0,9,10.6,118,21,2,M('#fff1d8',.7,.08),3)
def cottage(t):
    box(0,0,-24,78,58,46,M('#7cc7f4',.75,.2),3); box(0,0,-23.4,80,6,47,stone('#c9bfc9'),2); shingles(0,56,6,92,34,30,'#d8663f',4,8.6); chimney(22,72,-26,28); window(-23,20,.5,16,18); window(23,20,.5,16,18); door(0,0,.5,17,32,'#8a4f9a'); [bush(s*34,6,.7,fl='#ff9ec6') for s in(-1,1)]
# gags
def jumper(t):
    m=M('#9a5cf0',.95,.0,.8); g=bpy.context
    o=dome(0,75.5,0,67.5,37,[M('#9a5cf0',.95,.5,.8,scale=20),M('#ffd35c',.95,.5,.8,scale=20)],96,curve=1.05); o.scale=(1,.68,1)
    for p in o.data.polygons:
        z=p.center.z*10; p.material_index=1 if (8<z<13 or 21<z<25) else 0
    for i in range(52): a=2*math.pi*i/52; ball(68*math.cos(a),74,-46*math.sin(a),(3.6,5.4,3.4),M('#7b46c4',.95,.4,.8))
    ring(0,112,0,12,4.6,M('#c49bff',.95,.5,.8)); box(27,78,42,24,14,4,M('#7b46c4',.95,.5,.8),3,rot=(-22,0,0)); ball(26,92,40,(8.6,6.4,6),M('#e09a48',.5,.15)); [ball(22+k*4,96.4,44,(1.3,.8,.8),M('#fff3d6')) for k in range(3)]
def slide(t):
    c=M('#3aa6ff',.25,0,0,.05,.6); P=[(24,92,6),(42,90,14),(66,82,16),(72,64,14),(62,50,12),(50,56,20),(56,68,28),(72,62,30),(78,44,28),(76,22,24),(84,8,24),(98,5,24)]
    tube(P,6.6,c,res=14); [ball(*q,3.0,c) for q in()]; [tube([(x,0,d),(x,u,d)],1.9,M(Y0),poly=True) for x,u,d in((60,46,12),(76,24,26),(70,78,14))]; ring(98,5.6,24,.1,.1,c)
    lathe(97,5.5,24,[(7.4,0),(8.4,1),(8.4,3),(7,3.4)],M('#1f7fd0',.3,0,0,.05,.5),32,rot=(0,80,0)); ball(101,5.6,24.2,(1.4,5.4,5.4),M('#1d3f77')); pole(20,96,116,M(MET),1.4,6); flag(20,107,6,Y0,1.2)
def starlamp(t):
    pole(0,58,126,wood('#8a4f7d'),2.4,20); lathe(0,96,24,[(9,0),(12.4,2),(13,14),(12,25),(9,27)],E('#fff2c0','#ffc452',3),40); star(0,109,38,10,E('#ffb23d','#ff8a1f',2)); lathe(0,122,24,[(14,0),(9,5),(3,8),(1,10)],M(MET),40); cyl(0,93.6,24,10,3,M(MET),1); ring(0,134,24,3,1,gold(),flat=False)
# nature
def nat(kind,s,c): 
    if kind in('round','tall','pine'): tree(0,-6,s,kind,c)
    elif kind=='bush': bush(0,0,s,c)
    elif kind=='fbush': bush(0,0,s,c,fl='#ff9ec6')
    elif kind=='bloom': tree(0,-6,s,'round','#ff9fc4'); 
def rock(t): ball(-5,4,0,(9,6.6,7),stone('#c3bccb')); ball(7,3,3,(6,4.6,5),stone('#d8d2dc')); [tube([(-13+k*2.4,0,5),(-14+k*3,7+k%2*3,5)],[1.4,.4],M('#5fbf57')) for k in range(4)]
def cloudy(i):
    m=M('#ffffff',1,.25,.6,.3,scale=9); L=[[(0,0,17),(-21,-4,12),(20,-3,13),(-9,8,13),(10,7,12),(36,-7,7.6),(-36,-8,7)],[(0,0,14),(17,-2,11),(-16,-3,10),(5,8,10),(28,-6,6)],[(0,0,12),(14,-3,9),(-13,-2,10),(-24,-6,6)]][i]
    for x,u,r in L: ball(x,u,0,(r,r*.86,r*.7),m)
def suny(t): ball(0,0,0,(26,26,16),E('#ffd24a','#ffd24a',.1)); [ball(35*math.cos(a),35*math.sin(a),-2,(6.4,3.6,3.4),M('#ffb62e',.7,.1),(0,-math.degrees(a),0)) for a in [2*math.pi*k/12 for k in range(12)]]; [ball(s*8,4,15.6,(2.2,3,1.2),M('#6b3a1f')) for s in(-1,1)]; [ball(s*14,-3.6,12.4,(3.6,2.4,1.6),M('#ff9a5c')) for s in(-1,1)]; tube([(-5,-4,15.6),(0,-7.4,16),(5,-4,15.6)],1.1,M('#6b3a1f'))
def moony(t):
    m=E('#fff1c4','#ffeebb',.42); ball(0,0,0,(25,25,16),m); [ball(x,y,z,(r,r,1.6),M('#ecd9a0')) for x,y,z,r in((-12,8,12,4.4),(11,12,11,3.4),(14,-8,11.4,4),(-6,-15,11.6,3),(2,16,12,2.4))]; [ (tube([(s*7-3,2.4,16),(s*7,.4,16.4),(s*7+3,2.4,16)],.9,M('#8a6a4a'))) for s in(-1,1)]; tube([(-3.4,-5,16.2),(0,-7,16.6),(3.4,-5,16.2)],.9,M('#8a6a4a'))
def cstar(t): star(0,0,0,6,E('#fff3c0','#ffe9a0',1.4))
def board(w,sel):
    pole(0,-10,8,wood('#8a5a34'),3.2,-3); box(0,2,0,w,44,5,wood('#b5773f' if not sel else '#ffab2e'),8); box(0,5.4,2.4,w-8,37.2,3,M('#fff6ea' if not sel else '#fff0cf',.7,.06),5.6); [ball(s*(w/2-7.4),39,4.6,1.4,gold()) for s in(-1,1)]
def plot(t):
    lathe(0,0,0,rnd(64,2.2,1),M('#b98d5e',.95,.7,.3,scale=8),64,sd=.42); w=wood('#d79a58'); P=[(-62,0),(-40,22),(0,28),(40,22),(62,0)]
    for x,d in P: pole(x,0,14,w,2.2,d); ball(x,14.6,d,(2.8,1.6,2.8),M(R0))
    tube([(x,10,d) for x,d in P],.8,M('#fff6ea'),poly=True); [ball(-46+k*5,3,8,(5,3,4),stone()) for k in range(3)]; [box(42,2+k*3,2+k,30,3,6,wood('#e2a865'),1,rot=(0,0,k*7)) for k in range(3)]; tent(18,2,18,5,12,M(O0),24); ring(18,7,18,3.4,1,M('#fff'))
def plank(c): lantern(0,0,0,c,1.3); tube([(0,13,0),(0,22,0)],.5,M(MET),poly=True)
def puff(t): ball(0,0,0,(8,7.4,7),M('#ffffff',1,.2,.6,.3)); ball(4.6,-2.4,2,5.4,M('#ffffff',1,.2,.6,.3)); ball(-5,-1.6,1,5,M('#ffffff',1,.2,.6,.3))
def note(t): m=M('#9a5cf0',.4,.03); [ball(q,0,0,(3.8,3,2.6),m,(0,-18,0)) for q in(0,12)]; pole(3,0,17,m,1.1); pole(15,0,20,m,1.1); tube([(3,17,0),(15,20,0)],2,m,poly=True)
def trap(t):   # trapeze with a circus friend made of felt
    for s in(-1,1): tube([(s*9,0,0),(s*9,-40,0)],.7,M('#fff6ea'),poly=True)
    tube([(-13,-40,0),(13,-40,0)],1.6,gold(),poly=True); m=M(P0,.8,.3,.5); ball(0,-30,1,(7,8,6),m); ball(0,-18,1.6,7.4,m); ball(0,-18.6,5.6,(5,4.8,4),M('#f3cfae')); [ball(s*2,-18,9.4,(.9,1.2,.6),gloss('#2b1d2b')) for s in(-1,1)]; [ball(s*5,-12,0,(2.8,2.8,2),m) for s in(-1,1)]; [tube([(s*4,-38,2),(s*4.6,-44,6),(s*4.8,-50,5)],[2.8,2.6,2.4],M(shade(P0,.7))) for s in(-1,1)]; [tube([(s*6,-26,1),(s*9,-20,2),(s*9,-13,1)],[2.4,2.3,2],m) for s in(-1,1)]
# souvenirs, 24x24 box as in the drawn set: x 0..24, y 0..24 -> centre 12, bottom 24
def souv(k):
    q=lambda x,y,d=0:(x-12,24-y,d)
    B=lambda x,y,d,r,m,*a:ball(x-12,24-y,d,r,m,*a)
    D=M(MET)
    if k=='kite': 
        v=[tuple(V(*q(*p))) for p in((12,1.6,0),(19.4,10,0),(12,20,0),(4.6,10,0),(12,10,2.4))]; 
        for f,c in(((0,1,4),R0),((1,2,4),Y0),((2,3,4),R0),((3,0,4),Y0)):
            me=bpy.data.meshes.new('k'); me.from_pydata([v[i] for i in f],[],[(0,1,2)]); me.update(); o=bpy.data.objects.new('k',me); bpy.context.collection.objects.link(o); me.materials.append(M(c)); z=o.modifiers.new('s','SOLIDIFY'); z.thickness=.12
        tube([q(12,20),q(9.6,22),q(12.6,24)],.6,D)
    elif k=='lantern': B(12,12.6,0,(7.2,7.4,7),E(R0,'#ff6a50',3)); [ring(0,q_,0,r,.5,gold()) for q_,r in((7.6,5.6),(11.4,7.3),(15,5.6))]; cyl(0,17.6,0,3.4,2,gold(),.6); cyl(0,3,0,3,2,gold(),.6); pole(0,19,22.6,D,.6)
    elif k=='pumpkin': [B(12+5.2*math.cos(a),14.6,5*math.sin(a),(4.4,6.4,4.4),M('#ff8a2c',.5,.1)) for a in [2*math.pi*i/8 for i in range(8)]]; tube([q(12,8.6),q(12.4,5.6),q(15,4)],[1.6,1.3,1],M('#4f9a4a'))
    elif k=='pancakes': [cyl(0,2+i*3,0,8.6-i*.5,2.8,M(['#e6a050','#f4bb62','#e6a050','#ffd07a'][i],.6,.15),1.2) for i in range(4)]; box(0,14,0,4.4,2,4.4,M('#fff3b0',.4),.7); tube([q(17,11,5),q(19,15,6),q(19,18,6)],1,gloss('#b5672f'))
    elif k=='balloon': lathe(0,7.4,0,[(1.6,0),(5,4),(7,8.6),(6.4,12.4),(3.6,15.4),(.2,16.2)],[M(G0),M('#fff6ea')],32,n=8); box(0,1,0,4.6,4,4,wood(),1); [pole(s*2,5,9,D,.4,1) for s in(-1,1)]
    elif k=='firefly': cyl(0,2.6,0,6.6,15.4,E('#d9f3ff','#ffe27a',.9),2.4); cyl(0,17.6,0,5.6,3,wood('#c98b4b'),.8); [B(x,y,6,1.6,E('#ffd63d','#ffd63d',9)) for x,y in((9.6,10),(14.4,13.6),(10.6,17))]
    elif k=='gramophone': box(0,1.6,0,14,6,10,wood('#a8683a'),1.2); tube([q(9,16),q(9,12),q(12,11)],1,gold()); lathe(0,13,2,[(1,0),(2,5),(4.4,8.6),(7.4,10.4),(7.6,11),(5,9.6)],gold(),32,rot=(24,38,0))
    elif k=='circusflag': pole(-6,1,22,wood('#8a4f7d'),.9); B(6,2,0,1.6,gold()); [box(-3.4+i*3.7,11,0,3.8,9,1.6,M([R0,'#fff6ea'][i%2]),.5) for i in range(4)]
    elif k=='snowglobe': cyl(0,1.4,0,6.6,4.6,wood('#a8683a'),1.2); B(12,11,0,(7.8,7.8,7.4),M('#cfeaff',.08,0,0,.05,1)); tent(0,8,6.4,3.4,5,M('#2f9a5e'),20); tent(0,11,6.4,2.5,4.4,M('#38ad6a'),20); [B(x,y,7,.7,M('#fff')) for x,y in((8,9),(16,7),(16.4,13),(12,5))]
    elif k=='icelantern': box(0,2,0,12.6,14,10,E('#c3e9ff','#8fd0ff',1.1),2); B(12,14.4,5.4,(1.8,3.2,1.2),E('#ffc23d','#ffb02a',9)); cyl(0,16,0,4,2,metal('#8fc4e8'),.6); ring(0,19.4,0,2.4,.6,metal('#8fc4e8'),flat=False)
    elif k=='maypole': cyl(0,1,0,5,2,wood(),.8); pole(0,2,20.6,M('#fff6ea'),1); B(12,3,0,2,gold()); [tube([q(12,4.6,0),q(12+x*.5,10,3),q(12+x,20,4)],.8,M(c)) for x,c in((-8,R0),(-3.4,Y0),(3.4,G0),(8,B0))]
    elif k=='flowercart': box(-1,5,0,15,5.4,8,wood('#c98b4b'),1); [cyl(-1+s*4.4,3.6,4.4,3,1.6,M(MET),.5,rot=(90,0,0)) for s in(-1,1)]; tube([q(18,16,3),q(22,12.6,3)],.8,wood()); [B(5.6+i*3.6,12.4-(i%2)*2,1,(2.3,2.3,2),M([R0,Y0,P0,'#ff9ec6'][i])) for i in range(4)]
for n,f,b,a in [('lamp',lamp,(-24,-104,26,10),0),('bench',bench,(-40,-42,46,14),0),('paintpot',paint,(-28,-62,48,14),0),('pond',pond,(-92,-52,96,14),0),('clock',clock,(-46,-196,56,18),0),('fwtower',fwtower,(-40,-190,50,18),0),('treehouse',treehouse,(-82,-186,92,18),0),('stall',stall,(-86,-156,92,18),0),('cottage',cottage,(-60,-116,64,16),0),('plot',plot,(-72,-24,76,16),0)]: add(n,f,b,a)
for h in('bear','bunny','cat','frog','dino','unicorn'): add('statue.'+h,statue,(-42,-118,46,16),h)
for i in range(3): add(f'duck{i}',ducks,(-18,-24,18,6),i,ground=False); add(f'cloud{i}',cloudy,(-50,-28,50,20),i,ground=False)
add('hand.m',hand,(-5,-16,5,6),13.4,1.1,ground=False); add('hand.h',hand,(-5,-16,5,6),9,1.5,ground=False)
for i in range(6): add(f'burst{i}',burst,(-24,-24,24,24),COLS[i],ground=False); add(f'lant{i}',plank,(-10,-24,10,13),COLS[i],ground=False); add(f'flag{i}',lambda c:flagtri(c),(-9,-3,9,16),COLS[i],ground=False); add(f'fl{i}',lambda c:flower(0,0,11,c,0,1.1),(-8,-20,10,4),COLS[i])
def flagtri(c):
    v=[(-.72,y,0) for y in(-.07,.07)]+[(.72,y,0) for y in(-.07,.07)]+[(0,y,-1.4) for y in(-.07,.07)]; me=bpy.data.meshes.new('f'); me.from_pydata(v,[],[(0,2,4),(5,3,1),(0,1,3,2),(2,3,5,4),(4,5,1,0)]); me.update(); o=bpy.data.objects.new('f',me); bpy.context.collection.objects.link(o); me.materials.append(M(c,.9,.35,.6)); q=o.modifiers.new('b','BEVEL'); q.width=.06; q.segments=3; q.harden_normals=True
    for p in me.polygons:p.use_smooth=True
    tube([(-7.4,0,0),(7.4,0,0)],1,M('#fff6ea',.8),poly=True)
add('gag.bandstand',jumper,(-76,-124,82,-50),0,ground=False); add('gag.bakery',slide,(4,-122,114,18),0); add('gag.bridge',starlamp,(-18,-142,18,-50),0,ground=False)
for n,k,s,c,b in(('tree0','round',1.15,'#4fae5a',(-34,-84,40,12)),('tree1','round',.95,'#7cc455',(-30,-70,34,12)),('tree2','pine',1.25,'#2f9a6a',(-30,-82,34,12)),('tree3','tall',1.1,'#5dbb5f',(-26,-90,32,12)),('tree4','bloom',1.05,0,(-32,-78,36,12)),('bush0','bush',1,'#4fae5a',(-20,-24,24,8)),('bush1','fbush',1,'#5dbb5f',(-20,-24,24,8))): add(n,nat,b,k,s,c)
add('rock',rock,(-18,-16,20,8),0); add('sun',suny,(-46,-46,46,46),0,ground=False); add('moon',moony,(-30,-30,30,30),0,ground=False); add('star',cstar,(-8,-8,8,8),0,ground=False)
for w in(100,140,186):
    for s in(0,1): add(f'sign{w}'+('s' if s else ''),board,(-w/2-5,-50,w/2+7,14),w,s,ground=False)
add('puff',puff,(-12,-10,12,10),0,ground=False); add('note',note,(-6,-24,20,5),0,ground=False); add('trap',trap,(-16,-4,16,56),0,ground=False)
if __name__=='__main__': run(S,sys.argv[1:])

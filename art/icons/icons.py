import sys,os,json; sys.path.insert(0,'/home/user/skyv/art/icons')
from kit import *
def sun(r=.3):
    m=glow('#ffbd2e',.16); return m
I={}
def ic(f): I[f.__name__.rstrip('_')]=f; return f
SM=lambda h:V(h)
@ic
def star_(): ext(star(50,54,52,29),V('#f28a12',.35,.5),20,7,12); ext(star(50,54.5,40,22.5),V('#ffc02e',.28,.6),16,6,10,z=6); ell(37,43,5.5,2.8,1.6,V('#fff1b8',.3),14.4,-38); tilt(4,-6)
def star0x(h,d): ext(star(50,54,49,27),V(h,.7,.1),14,6,13); ext(star(50,54,33,18),V(d,.8,0),5,1.5,9,z=6); tilt(4,-6)
@ic
def star0(): star0x('#e8dac7','#d9c8b1')
@ic
def star0d(): star0x('#51415c','#40324a')
def medalx(a,b,c,d):
    for s,h in((-1,a),(1,b)): ext([(50+s*4,42),(50+s*20,2),(50+s*40,2),(50+s*20,48)],felt(h) if c==GOLD else V(h,.8,0),6,2,3,z=-3*s)
    cyl(50,66,32,14,V(c,.3,.5),0,4); cyl(50,66,24.5,4,V(d,.4,.3),7.2,1.5); ext(star(50,67,17,9.4),V('#fff3c4' if c==GOLD else c,.35),6,2.4,4,z=10); tilt(5,-7)
@ic
def medal(): medalx(R,B,GOLD,'#f79a1c')
@ic
def medal0(): medalx('#d9cbbd','#cfc0b1','#e6d9c9','#d6c6b4')
@ic
def medal0d(): medalx('#51415c','#4a3a55','#57465f','#43354d')
@ic
def hammer():
    cyl(50,62,7,66,V(WOODL,.5,.2),0,3,'z'); cyl(50,88,8.4,13,V(R),0,3.5,'z'); box(50,26,58,28,27,8,V('#8fb4e6',.3,.6)); 
    for s in(-1,1): cyl(50+s*31,26,16.5,11,V('#5f86c9',.3,.6),0,4,'x')
    tilt(14,-20,38,.95,0,2)
@ic
def plus():
    cyl(50,50,46,18,V(GOLD,.32,.5),0,6); cyl(50,50,37,3,V('#ffcf54',.4,.3),9.2,1.4); bar(17,51,41,51,4.6,V('#7a3f00',.4,.3),12); bar(29,39,29,63,4.6,V('#7a3f00',.4,.3),12); bars([(55,40),(66,32),(66,69)],5.2,V('#7a3f00',.4,.3),12); tilt(5,-9)
@ic
def round_():
    cyl(50,50,46,18,V(G,.32,.5),0,6); cyl(50,50,37,3,V('#4fe0b0',.4,.3),9.2,1.4)
    w=V('#fff',.35,.3); pts=[(50+25*math.cos(math.radians(a)),50+25*math.sin(math.radians(a))) for a in range(-15,281,16)]; line(pts,5,w,12); ell(*pts[0],5,5,5,w,12); x,y=pts[-1]; ext([(x+18,y+3),(x-1,y-13),(x-3,y+13)],w,9,3.4,4,z=12); bar(41,50,59,50,4.2,w,12); bar(50,41,50,59,4.2,w,12); tilt(5,-9)
@ic
def shuffle():
    a=V(B);b=V(R); arrow([(8,74),(24,74),(38,68),(52,40),(64,28),(76,28)],8.6,a,8,2.1); arrow([(8,28),(24,28),(38,34),(52,62),(64,74),(76,74)],8.6,b,-6,2.1); tilt(6,-6)
@ic
def bulb():
    ell(50,40,35,36,33,glow('#ffd84a',.35)); loft([(50,58,27,25,0),(50,68,19,18,0),(50,74,17,16,0)],glow('#ffd84a',.35)); 
    for y in(77,84,91): tor(50,y,14,4.6,V('#8b93b8',.3,.6),0,0)
    cyl(50,84,14,18,V('#8b93b8',.3,.6),0,2,'z'); ell(50,96,8,4,8,V(INK)); ell(36,26,6,11,3,V('#fffbe0',.2),26,32); tilt(4,-6)
@ic
def chest():
    w=V(WOOD,.5,.2,bump=.1);g=V(GOLD,.3,.5); box(50,68,80,42,54,7,w); cyl(50,46,27,80,V('#dd9c55',.5,.2),0,5,'x'); 
    for x in(20,80): box(x,68,9,44,56,3,g); tor(x,46,26.3,3.4,g,0,0,90)
    box(50,49,83,7,57,3,g); box(50,54,18,20,8,5,g,29); ell(50,53,3.4,3.8,3,V(INK),34); tilt(16,-20,0,.92,0,-1)
@ic
def crown():
    g=V('#ffb01c',.28,.6); ext([(12,86),(4,28),(29,50),(50,10),(71,50),(96,28),(88,86)],g,22,4.5,7); 
    for x,y,h in((5,27,R),(50,12,B),(95,27,R)): ell(x,y,8,8,8,V(h),0)
    for x,h in((28,G),(50,R),(72,G)): ell(x,68,6.4,6.4,4.5,V(h),10.5)
    tilt(6,-6,0,.96,0,2)
@ic
def flame():
    loft([(56,4,1.5,1.5,0),(56,14,8,7,0),(50,30,18,15,0),(48,46,28,22,0),(49,64,34,26,0),(50,80,29,23,0),(50,92,15,13,0),(50,96,6,5,0)],V('#ff6a3d',.4,.4)); ell(24,44,9,18,9,V('#ff6a3d',.4,.4),0,-14)
    loft([(52,40,1.5,2,22),(50,52,9,6,21),(49,68,18,9,20),(50,82,16,8,18),(50,91,7,4,15)],glow('#ffc43d',.35)); tilt(0,-8)
@ic
def lock():
    line([(28,52),(28,30),(33,16),(50,9),(67,16),(72,30),(72,52)],7.4,V('#cfd6ea',.3,.6)); box(50,68,72,54,28,13,V('#a88bc4',.4,.4)); ell(50,63,7.5,7.5,4,V(INK),14); box(50,73,7.5,17,5,3,V(INK),13.5); tilt(5,-9)
@ic
def bag():
    b=V(B);d=V('#2f86d6'); line([(34,24),(35,10),(50,5),(65,10),(66,24)],5,V(WOODD)); box(50,57,76,78,40,24,b); box(50,72,54,34,14,9,d,20); box(50,59,58,10,16,5,V('#6cc7fb'),22); box(50,63,11,14,6,3,V(GOLD,.3,.5),31)
    for s in(-1,1): box(50+s*41,72,13,34,24,6,d)
    tilt(6,-10,0,.96)
@ic
def flag():
    bar(20,94,20,8,5,V(WOODL)); ell(20,7,8,8,8,V(GOLD,.3,.5)); ext([(25,14),(92,17),(74,36),(92,56),(25,58)],V(R),11,4,6,z=0); ell(50,36,10,10,4,V(CR),5); tilt(4,-10)
@ic
def board():   # Levels: a tray with six coloured pieces
    box(50,50,92,92,16,16,V('#fff',.5,.2)); box(50,50,80,80,4,12,V('#2f7fd0',.6),7)
    for i,h in enumerate((R,Y,G,O,P,R,G,Y,CR)):
        x,y=26+i%3*24,26+i//3*24; box(x,y,19.5,19.5,14,7.5,V(h),12)
    tilt(10,-12,0,.95)
@ic
def town():
    box(50,92,96,9,40,4,V('#63cf7f',.6,.1)); box(34,62,46,54,30,4,V(CR)); ext([(4,40),(34,8),(64,40)],V(R),40,3,5); box(34,74,15,30,8,5,V(WOOD),13); ell(38,76,2,2,2,V(GOLD),18); cyl(34,28,6,6,V('#8fd3ff'),20,2)
    box(74,70,36,40,26,4,V('#ffe0a0')); ext([(50,54),(74,30),(98,54)],V(B),34,3,5); box(74,68,13,14,6,3,V('#8fd3ff'),12); tilt(9,-14,0,.94,0,-2)
@ic
def hoodie():  # the wardrobe: an empty purple bear hoodie on a hanger
    f=felt(P); d=felt('#6b3ac0'); line([(50,18,-6),(50,8,-6),(56,2,-6),(61,8,-6)],2.6,V('#cfd6ea',.3,.6))
    for s in(-1,1): ell(50+s*17,15,9,9,6,f,-2); ell(50+s*17,15.5,5,5,3,felt('#ffb3c4'),3)
    ell(50,33,26,24,17,f); ell(50,35,17,16.5,8,mat('dk','#3c1f73',.9,.2),11.5); tor(50,35,18,3.6,f,13,90)
    loft([(50,50,12,9,0),(50,54,25,14,0),(50,64,29,17,0),(50,82,30,18,0),(50,94,28,17,0),(50,97,20,10,0)],f); box(50,81,32,16,8,7,d,14)
    for s in(-1,1): line([(50+s*22,58),(50+s*36,68,2),(50+s*41,84,4)],[8,8.6,8],f); ell(50+s*41,87,8.6,5,8.6,d,4); line([(50+s*6,52,14),(50+s*7,60,17),(50+s*6.5,67,18)],1.5,V('#fff')); ell(50+s*6.5,68,2.3,2.8,2.3,V('#fff'),18)
    tilt(6,-10,0,.95)
@ic
def album():
    box(52,52,74,90,20,8,V(CR),-2); box(50,50,78,92,8,9,V(O),10); box(17,50,12,92,24,5,V('#d9642c'),0); box(56,40,42,42,4,7,V(CR),14); ell(56,36,9.5,9.5,5,V(P),17); ell(56,56,15,9,5,V(P),17); box(56,40,42,42,.5,7,V(CR),13); box(56,77,34,8,4,3.5,V('#ffd0a8'),14); tilt(5,-12,0,.95)
@ic
def gazette():
    cyl(50,84,13,86,V('#e9dcc6',.8,0),2,2,'x'); box(50,46,80,76,9,4,V('#fff8ea',.8,0)); box(50,20,64,11,3,3,V(INK,.6),5); box(33,54,30,34,4,4,V(R),5); ell(33,50,7,7,4,V(CR),7); ell(33,63,10,6,4,V(CR),7)
    for y in(41,50,59,68): box(68,y,24,4.6,3,2,V('#9a8c9c',.7,0),5)
    cyl(92,84,6,3,V('#c9b9a0'),2,1,'x'); tilt(8,-12,-5,.95)
@ic
def party():
    a=mat('hat',Y,.45,.1,.05); cyl(50,55,33,78,a,0,2,'z',r2=2.5); 
    for y,r,h in((80,29,R),(58,20.2,B),(36,11.2,R)): tor(50,y,r,4,V(h),0,0)
    ell(50,13,12,12,12,felt(R)); tilt(12,0,16,.95,0,2)
@ic
def camera_(): 
    box(50,56,90,60,30,14,V(B)); box(50,27,36,18,24,7,V(B)); box(50,70,91,10,31,5,V(CR)); cyl(50,56,24,20,V(CR),16,4); cyl(50,56,18,8,V(INK,.2,.8),25,3); ell(50,56,12,12,4,V('#4a7fd0',.1,1),28); ell(45,50,4,3,2,V('#fff'),32); box(80,35,12,8,8,3,V(GOLD),14); cyl(22,25,7,8,V(R),0,2,'z'); tilt(6,-12,0,.95)
@ic
def stage():
    box(50,90,94,14,36,5,V(WOOD)); box(50,48,84,76,4,3,V('#4a2f6b'),-12)
    for s in(-1,1):
        for i in range(4): cyl(50+s*(40-i*7.2),54+(-i*1.5),4.8,66-i*3,V(R,.6,.1),4+i%2*3,2,'z')
    box(50,14,94,16,24,6,V('#c92f58',.6,.1),6)
    for i in range(5): ell(14+i*18,24,9.4,7,9,V('#c92f58',.6,.1),9)
    ext(star(50,58,20,11),V(GOLD,.3,.5),9,4,6,z=2); tilt(5,-9,0,.96)
@ic
def book():
    box(54,53,72,84,17,5,V(CR),0); box(50,50,78,90,7,8,V(GOLD),10); box(16,50,12,90,23,5,V('#d98312')); ext(star(55,46,23,12.6),V(CR),6,2.4,6,z=15); box(55,79,36,7,4,3,V('#fff3c4'),14); tilt(5,-13,0,.95)
@ic
def clover():
    line([(50,52),(56,72),(70,95)],4.6,V('#1d8a55'),-4)
    for k in range(4):
        t=math.radians(k*90+45); c,n=math.cos(t),math.sin(t); H=[]
        for j in range(40): u=j/40*2*math.pi; hx=16*math.sin(u)**3; hy=13*math.cos(u)-5*math.cos(2*u)-2*math.cos(3*u)-math.cos(4*u); d,e=(hy+17)*1.22+3,hx*1.3; H.append((50+c*d-n*e,48+n*d+c*e))
        ext(H,V('#2bb673' if k%2 else '#34c680'),15,6,0)
    ell(50,48,5,5,4,V('#8ff0b8'),8); tilt(4,-6,8,.93)
@ic
def flake():
    m=V('#8fd6ff',.25,.7)
    for k in range(6):
        a=math.radians(k*60-90); u=Vector((math.cos(a),math.sin(a))); p=lambda t,s=0:(50+u.x*t-u.y*s,50+u.y*t+u.x*s); bar(50,50,*p(41),6,m); bar(*p(22),*p(34,13),4.8,m); bar(*p(22),*p(34,-13),4.8,m)
    ell(50,50,12,12,9,V('#fff',.2,.7),2); tilt(4,-6)
@ic
def letter():
    box(50,54,90,62,12,7,V(CR)); ext([(8,28),(92,28),(50,64)],V('#ffe2b4'),7,2.5,7,z=7); ell(50,56,11,11,5,V(R),11); ext(star(50,56,6.4,3.4),V('#fff'),4,1.2,1.5,z=15); tilt(6,-10,-6)
@ic
def twist():   # a stop's special rule: a spinning top
    loft([(50,34,6,6,0),(50,38,30,30,0),(50,46,42,42,0),(50,56,40,40,0),(50,70,22,22,0),(50,84,6,6,0),(50,95,1.5,1.5,0)],V(P)); tor(50,47,42,4.5,V(Y),0,0); tor(50,60,35,3.6,V(G),0,0); cyl(50,24,6,28,V(WOODL),0,2,'z'); ell(50,9,9,9,9,V(R)); tilt(16,0,13,.96)
@ic
def score(): star_()
@ic
def chain():
    tor(32,50,21,8.4,V(B),0,90,0,0); tor(68,50,21,8.4,V(GOLD),0,90,0,0)
    for o in bpy.context.scene.objects:
        if o.type=='MESH' and o.location.x>0: o.rotation_euler=(math.radians(62),0,math.radians(0)); o.scale=(1,1,1)
    tilt(0,0,-14,1.06)
@ic
def square():
    for x,y,h in((28,28,G),(72,28,G),(28,72,G),(72,72,G)): box(x,y,40,40,22,13,V(h)); ell(x-9,y-10,4.5,3,2,V('#b8ffe2'),10.4,-35)
    tilt(6,-9)
@ic
def special():
    ext(star(50,52,48,28,8),V(P),16,6,8); ext(star(50,53,28,15.5),V('#fff3c4'),10,4,7,z=9); tilt(4,-7)
@ic
def combo():
    ext(star(50,50,49,32,10),V(O),12,5,6); ext(star(50,50,34,21,10),V('#ffd84a'),10,4,5,z=7); ell(38,50,13,13,10,V(R),14); ell(62,50,13,13,10,V(B),14); tilt(4,-6)
@ic
def wake():
    m=V('#7a8cff'); bars([(10,16),(46,16),(10,56),(46,56)],7,m,4); bars([(60,8),(84,8),(60,34),(84,34)],5,m); ell(72,74,22,22,20,V(Y)); 
    for s in(-1,1): line([(72+s*8-4,73,21),(72+s*8,76,21),(72+s*8+4,73,21)],1.7,V(INK))
    line([(67,83,18),(72,86,19),(77,83,18)],1.7,V(INK)); tilt(3,-5)
@ic
def crate():
    w=V('#b87a3c',.55,.15); f=V('#d99f5c',.5,.2)
    box(50,50,78,78,60,4,w)
    for y in(26,50,74): box(50,y,70,20,4,3,V('#d69b57',.55,.1),30)
    bar(24,76,76,24,6,f,33)
    for x in(14,86): box(x,50,15,86,66,4,f)
    for y in(14,86): box(50,y,86,15,67,4,f)
    for x in(14,86):
        for y in(14,86): ell(x,y,3,3,2,V('#6b4226'),34)
    tilt(12,-24,0,.88)
@ic
def paint():   # chalk: a tile with a chalk squiggle and a stick of chalk
    box(48,54,82,82,16,15,V('#ffc9d8',.7,0)); line([(20,48,10),(32,34,10),(42,54,10),(54,36,10),(64,54,10),(74,42,10)],5,V('#fff',.9,0)); line([(22,74,10),(36,66,10),(50,78,10)],4.6,V('#fff',.9,0)); cyl(74,26,9.5,50,V(R,.8,0),24,3,'z',rot=-135); tilt(6,-9,0,.95)
@ic
def home():    # a traveller: backpack and a balloon on a string, as on the board
    ell(66,27,24,26,24,V(R,.25,.6)); ell(58,17,5,8,3,V('#ffc0cc',.3),20,30); cyl(66,54,5,5,V(R),0,1,'z',r2=2); line([(66,56),(68,64),(62,70),(56,80)],1.7,V('#fff'),4)
    b=V(WOOD,.5,.2); box(34,70,50,50,32,15,b); box(34,80,36,24,10,7,V(WOODL,.5,.2),16); box(34,58,51,14,33,6,V(WOODD,.5,.2),1); box(34,66,8,11,5,2.5,V(GOLD,.3,.5),18); line([(24,46),(26,38),(34,36),(42,38),(44,46)],3.2,V(WOODD)); tilt(6,-10,0,.98)
@ic
def guard():
    n=V('#5b6b9e',.55,.15); loft([(50,14,4,4,0),(50,17,30,28,0),(50,28,42,38,0),(50,42,39,35,0),(50,56,33,31,0)],n); loft([(50,51,34,32,0),(50,54,35.5,33.5,0),(50,64,35.5,33.5,0),(50,67,34,32,0)],V('#2a3566',.4,.4)); ell(50,70,37,7,30,V('#1f2850',.2,.9),16); ext(star(50,38,15,8),V(GOLD,.3,.5),7,3,4,z=38); ell(50,59,3,3,3,V(GOLD),34); tilt(10,-14,0,.98,0,4)
@ic
def snow():
    box(50,58,86,76,22,14,V('#7cc4f2')); loft([(50,14,30,8,0),(50,18,41,15,0),(50,32,45,17,0),(50,40,43,15,0)],V('#fff',.7,.1,.25)); 
    for x,r in((14,9),(32,12),(52,9),(70,13),(87,8)): ell(x,42,r,r*.95,13,V('#fff',.7,.1,.25),4)
    for k in range(3): a=math.radians(k*60+30); bar(50-15*math.cos(a),72-15*math.sin(a),50+15*math.cos(a),72+15*math.sin(a),3.4,V('#fff'),12)
    tilt(5,-9)
@ic
def snowman():
    w=V('#fff',.7,.1,.25); ell(50,74,30,25,27,w); ell(50,40,22,21,21,w); tor(50,57,16,5.6,felt(R),0,0); box(63,69,11,22,8,4,felt(R),18,rot=-8); cyl(50,23,24,4.5,V(INK),0,2,'z'); cyl(50,11,15.5,20,V(INK),0,3,'z'); tor(50,19,15.6,2.4,V(R),0,0)
    for s in(-1,1): ell(50+s*8,37,3,3.4,2,V(INK,.15,.8),20)
    cyl(50,44,4,20,V(O),27,1,'y',r2=.6); ell(50,72,2.8,2.8,2,V(INK),26); ell(50,83,2.8,2.8,2,V(INK),24.5); tilt(6,-14)
@ic
def pip():     # Pip the Mischief Kid: striped hood, one eye winking
    ell(50,52,44,44,38,V(CR,.7,0)); 
    for y in(18,38,72,88): r=44*math.sqrt(max(.01,1-((y-52)/44)**2)); tor(50,y,r-2.4,5.6,V(R,.6,.1),0,0,sx=1)
    ell(50,57,31,28,14,V(SKIN[0],.5,.1,.25),29); ell(39,54,4,5.6,2,V(INK,.15,.8),43); line([(56,55,43),(61,52,43),(66,54,41)],1.9,V(INK)); line([(38,66,43),(47,72,44),(56,70,44),(63,62,42)],2.1,V('#7a2434'))
    for x in(30,70): ell(x,64,5,3.6,2,V('#ff8fa0',.6,0),39)
    for s in(-1,1): ell(50+s*30,14,12,12,8,V(R,.6,.1),-4)
    tilt(4,-5,0,.98,0,2)
@ic
def umbrella():
    for i in range(6):
        a0,a1=[math.radians(180/6*k) for k in(i,i+1)]; m=V(B if i%2 else CR,.45,.3)
        v=[];f=[];N=10;M=10
        for j in range(N+1):
            t=math.radians(90*j/N)
            for k in range(M+1):
                a=a0+(a1-a0)*k/M; r=42*math.sin(t)*(1+.03*math.sin(math.pi*k/M)); v.append(W(50-r*math.cos(a)*1.08,56-44*math.cos(t)+4*(j/N)**4*math.sin(math.pi*k/M)*-1,r*math.sin(a)))
        for j in range(N):
            for k in range(M): q=j*(M+1)+k; f.append((q,q+1,q+M+2,q+M+1))
        me=bpy.data.meshes.new('u'); me.from_pydata(v,[],f); o=bpy.data.objects.new('u',me); bpy.context.collection.objects.link(o); fin(o,m); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.25; s.offset=0
    line([(50,40),(50,60),(50,80),(47,93),(37,94),(33,84)],3.8,V(WOODD),0); ell(50,10,4.5,6,4.5,V(GOLD)); tilt(10,-8,10)
@ic
def door():
    box(50,50,68,94,14,7,V(WOODD)); box(50,53,54,84,8,5,V(WOOD),7); box(50,33,36,30,5,5,V(WOODL),11); box(50,70,36,28,5,5,V(WOODL),11); ell(70,54,4.6,4.6,5,V(GOLD,.3,.5),14); tilt(5,-16,0,.97)
@ic
def void():
    box(50,50,88,88,14,16,V('#6a5478',.6,.1)); box(50,50,64,64,4,13,V('#20132a',.9,0),6); 
    for i in range(4): pass
    tilt(6,-9)
@ic
def noundo():
    arrow([(78,84),(88,66),(80,46),(60,38),(36,38)],8,V(B),0,2.3); bar(18,88,84,14,7,V(R),16); tilt(4,-6)
@ic
def combosheet(): pass
# ---- souvenirs (pack icons2)
def stick(x,y0,y1,r=3): bar(x,y0,x,y1,r,V(WOODD))
@ic
def s_kite():
    for q,h in(([(50,4),(50,42),(18,42)],R),([(50,4),(82,42),(50,42)],B),([(18,42),(50,42),(50,86)],Y),([(82,42),(50,86),(50,42)],G)): ext(q,V(h),7,2,2)
    bar(50,5,50,85,2.6,V(CR),4); bar(19,42,81,42,2.6,V(CR),4); line([(50,85),(60,90),(52,95),(64,98)],1.8,V(INK)); tilt(4,-10,14,1.13)
@ic
def s_lantern():
    ell(50,50,37,36,34,glow(R,.3)); 
    for y,r in((24,25),(37,33.5),(50,36.4),(63,33.5),(76,25)): tor(50,y,r,1.5,V('#ffc43d'),0,0)
    cyl(50,14,14,8,V(GOLD),0,2,'z'); cyl(50,86,14,8,V(GOLD),0,2,'z'); line([(42,10),(50,0),(58,10)],2,V(INK)); 
    for x in(44,50,56): bar(x,89,x,97,1.6,V(R))
    tilt(8,-8)
@ic
def s_pumpkin():
    for a in range(0,360,45): r=math.radians(a); ell(50+22*math.sin(r),60,21,31,21,V(O),22*math.cos(r))
    line([(50,34),(50,20),(60,9)],[6,4.6,4],V('#3f8a4a')); ell(66,24,12,5,6,V('#4fb060'),6,-24); tilt(10,-10)
@ic
def s_pancakes():
    cyl(46,82,42,6,V('#55566a',.3,.5),0,2.5,'z'); bar(84,82,99,76,4,V('#55566a'))
    for i,h in enumerate(('#d98f3c','#efb353','#d98f3c','#efb353')): cyl(46+(-1)**i*1.5,74-i*9,33,9,V(h,.6,.1),0,4,'z')
    cyl(46,42,20,4,V('#a4511a',.15,.9),0,2,'z'); ell(62,52,4,9,3,V('#a4511a',.15,.9),27); box(46,36,15,8,15,3,V('#fff0a0')); tilt(22,-10,0,1.02,0,4)
@ic
def s_balloon():
    for i in range(12):
        a0,a1=[2*math.pi*k/12 for k in(i,i+1)]; v=[];f=[]
        prof=[(0,2),(12,3),(24,9),(32,20),(35,34),(32,48),(23,60),(12,70),(9,72)]
        prof=[(r,y) for r,y in prof]
        for r,y in prof:
            for k in range(5): a=a0+(a1-a0)*k/4; v.append(W(50+r*math.sin(a),y,r*math.cos(a)*(1+.0)))
        for j in range(len(prof)-1):
            for k in range(4): q=j*5+k; f.append((q,q+1,q+6,q+5))
        me=bpy.data.meshes.new('u'); me.from_pydata(v,[],f); o=bpy.data.objects.new('u',me); bpy.context.collection.objects.link(o); fin(o,V(G if i%2 else CR)); s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1
    for s in(-1,1): bar(50+s*8,71,50+s*8,84,1.4,V(WOODD))
    box(50,89,22,17,20,5,V(WOOD)); box(50,82,25,5,22,2,V(WOODL)); tilt(4,-8)
@ic
def s_firefly():
    cyl(50,56,30,74,glass('#cfefff',.22),0,9,'z'); cyl(50,14,25,13,V(WOOD),0,4,'z'); cyl(50,90,29,5,V('#8fc77a',.8,0),0,2,'z')
    for x,y,z in((38,44,8),(60,56,12),(46,72,14),(62,36,4)): ell(x,y,5.4,5.4,5.4,glow('#ffd84a',1.4),z)
    tor(50,20,29,2.2,V('#9fc6de'),0,0); tilt(8,-8)
@ic
def s_gramophone():
    box(44,86,64,20,46,6,V(WOOD)); cyl(44,75,25,4,V(INK,.25,.7),0,1.5,'z'); cyl(44,72.6,8,2,V(R),0,.6,'z'); line([(22,72),(20,52),(32,44),(44,42)],[3,3,4,6],V(GOLD,.3,.6),-6)
    o=cyl(62,32,33,44,V(GOLD,.3,.6),4,1,'z',r2=5); o.rotation_euler=(math.radians(38),math.radians(-118),0); bpy.context.view_layer.update(); o=cyl(66,30,27,40,V('#c97a12',.4,.3),10,1,'z',r2=3); o.rotation_euler=(math.radians(38),math.radians(-118),0); tilt(10,-6,0,.94,-2,3)
@ic
def s_circusflag():
    bar(18,96,18,8,4.4,V(WOODL)); ell(18,7,7.5,7.5,7.5,V(GOLD)); 
    for i in range(5): t0,t1=i/5,(i+1)/5; f=lambda t:(22+t*72, 12+t*20, 62-t*20); a=f(t0);b=f(t1); ext([(a[0],a[1]),(b[0]+.6,b[1]),(b[0]+.6,b[2]),(a[0],a[2])],V(CR if i%2 else R),9,2,0)
    tilt(4,-12)
@ic
def s_snowglobe():
    ell(50,42,38,38,38,glass('#d8f2ff',.2)); ell(50,66,32,12,30,V('#fff',.8,0)); 
    for y,r in((24,9),(36,14),(50,19)): cyl(50,y+4,r,17,V('#22a873',.6,.1),0,1.5,'z',r2=2)
    for x,y in((30,34),(68,30),(36,20),(70,48),(28,52)): ell(x,y,2.6,2.6,2.6,V('#fff'),14)
    loft([(50,72,28,28,0),(50,76,31,31,0),(50,92,36,36,0),(50,96,34,34,0)],V(WOOD)); ell(34,26,4,9,2,V('#fff'),30,35); tilt(6,-8)
@ic
def s_icelantern():
    box(50,56,60,72,56,10,glass('#a8dcff',.45)); ell(50,58,10,17,10,glow('#ffc43d',1.6),4); cyl(50,78,8,16,V(CR),4,2,'z'); box(50,93,66,9,60,4,V('#7cc4f2')); box(50,18,66,10,60,4,V('#7cc4f2')); line([(34,14),(38,3),(62,3),(66,14)],3,V('#5a7fae')); 
    for x,z in((21,28),(79,28)): box(x,56,8,68,8,3,V('#d6f1ff'),z)
    tilt(8,-18,0,.94)
@ic
def s_maypole():
    cyl(50,92,30,8,V('#63cf7f'),0,3,'z'); bar(50,90,50,12,3.6,V(CR)); tor(50,17,15,5,V(G),0,0); ell(50,8,7,7,7,V(GOLD))
    for i,h in enumerate((R,B,Y,P,O,R)): a=math.radians(i*60+20); x,z=math.sin(a),math.cos(a); line([(50+15*x,18,15*z),(50+20*x,40,20*z),(50+34*x,70,30*z),(50+38*x,84,34*z)],2.8,V(h))
    tilt(12,0)
@ic
def s_flowercart():
    box(44,62,70,24,36,5,V(WOOD)); bar(80,56,97,42,3,V(WOODD),16)
    for x in(24,62): tor(x,82,11,3.6,V(INK),20,90); cyl(x,82,4,5,V(GOLD),20,1.5); 
    for x,y,h,z in((18,44,R,8),(34,36,Y,6),(50,42,P,10),(66,38,O,6),(26,30,'#fff',-6),(56,26,R,-6),(42,24,B,-8),(72,50,Y,12)):
        for k in range(5): a=k*72*math.pi/180; ell(x+6*math.cos(a),y+6*math.sin(a),5,5,3,V(h),z+8)
        ell(x,y,4,4,4,V('#ffe08a'),z+10); ell(x,y+5,10,8,8,V('#4fb060'),z-2)
    tilt(6,-10,0,.96)
@ic
def helper():  pass
B1='star star0 star0d medal medal0 medal0d hammer plus round shuffle bulb chest crown flame lock bag flag board town hoodie album gazette party camera stage book clover flake letter twist chain square special combo wake crate paint home guard snow snowman pip umbrella door void noundo'.split()
B2='s_kite s_lantern s_pumpkin s_pancakes s_balloon s_firefly s_gramophone s_circusflag s_snowglobe s_icelantern s_maypole s_flowercart'.split()
if __name__=='__main__':
    want=sys.argv[1].split(',') if len(sys.argv)>1 else B1+B2
    if want[0] in("b1","b2"): want=B1 if want[0]=="b1" else B2
    if want[0].startswith('@'): a,b=want[0][1:].split('/'); want=(B1+B2)[int(a)::int(b)]
    out='/home/user/skyv/art/out/icons-raw/'; os.makedirs(out,exist_ok=True); px=float(os.environ.get('PX','2.56'))
    for n in want:
        try:
            reset(40); lights(1.1,(0,0,5)); I[n](); camera(-6,-6,106,106,px); render(out+n+'.png')
        except Exception as e: import traceback; traceback.print_exc(); print('BAD',n)

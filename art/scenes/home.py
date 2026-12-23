import sys; from world import *
# home.py light|dark [scale] : the wide home landscape (transparent sky)
which=sys.argv[1]; k=float(sys.argv[2]) if len(sys.argv)>2 else 1; dark=which=='dark'; NIGHT[0]=dark
if dark: s=start(int(2400*k),int(900*k),28,sun=(.62,.68,1),sunk=1.5,amb=(.30,.28,.62),ambk=.62)
else: s=start(int(2400*k),int(900*k),28)
h=height(.55,1.3,7)
ground(h,'#6fc46a' if not dark else '#5aa88a',c2='#8ad374' if not dark else '#64b48c')
# town left and right of the middle (the middle ~ +-7 units is what a phone sees at that depth)
T=[(-7.6,12,'#ef6a7f','#ffe9c9',0.1,1),(-10.4,14,'#5aa9ee','#fff3e0',.12,2),(-13.2,12.5,'#ffb23d','#ffdfe0',.18,1),(-16.6,15,'#9a6ae8','#ffeccf',.15,2),(-20,13,'#3fbf90','#fff3e0',.2,1),(-5.6,17,'#ffb23d','#e9f3ff',0,1),
   (7.4,12.4,'#5aa9ee','#ffeccf',-.1,1),(10.3,14.4,'#ef6a7f','#fff3e0',-.12,2),(13.4,12.6,'#3fbf90','#ffe3d0',-.16,1),(-25,16,'#ef6a7f','#fff3e0',.2,1)]
for x,y,rc,wc,r,t in T: house(x,y,h,rc=rc,wc=wc,rot=r,tall=t)
tower(-8.8,19,h,1.0,6.2); tower(8.8,18.5,h,.95,5.6,'#ef6a7f','#fff0dc','#48b7f8'); tower(5.4,20,h,.7,4,'#48b7f8','#fff0dc','#ffc43d')
tent(17.4,14,h,3,2); wheel(24.2,21,h,3.6); 
for x,y,sz,c in [(-3.7,17.5,.9,'#4fb765'),(3.2,18,1,'#58bd68'),(-12,9,1.1,'#4fb765'),(12.6,8.6,1.2,'#43ab62'),(-18.4,9,1.4,'#58bd68'),(22,9.4,1.4,'#4fb765'),(-23,8,1.3,'#43ab62'),(28,11,1.5,'#58bd68'),(-30,12,1.6,'#4fb765'),(16.4,9.4,.9,'#6cc873')]: tree(x,y,h,sz,c)
for x,y,sz in [(-28,20,1.6),(-33,22,1.8),(32,20,1.7),(36,24,2),(0,26,1.3),(1.8,27,1.1),(-2.2,27,1.2)]: pine(x,y,h,sz)
path(h,[(0,-22),(-.6,-10),(1.2,0),(-1.8,6),(.8,11),(-.2,16),(1.0,24)],1.25)
for x,y in [(-9.3,8.2),(9.4,7.8),(-15.4,8),(18.6,7.4)]: lamp(x,y,h)
for x,y,sz,d in [(-7,5.2,.9,'#ff8fae'),(7.4,4.6,1,'#ffc43d'),(-13,3,1.2,'#ff8fae'),(14.6,3.6,1.2,'#fff3e0'),(-20,4,1.3,'#ffc43d'),(21,3,1.4,'#ff8fae'),(-27,6,1.5,None),(28,5,1.4,None)]: bush(x,y,h,sz,'#54b96e',d)
flowers(h,150,-26,26,-12,6,['#ff7a9a','#ffc43d','#fff6ea','#9a7af0'],3,1.0,lambda x,y:abs(x)<2.6)
render(f'/home/user/skyv/art/out/scenes/raw-home-{which}.png')

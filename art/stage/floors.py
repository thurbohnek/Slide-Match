from base import *
V={'plum':('#3a2744','#4a3357'),'cocoa':('#5d4038','#74524a'),'dusk':('#4c4a78','#605e90'),'cream':('#d9c3a6','#f3e3cb'),'sage':('#8fa596','#b4c6b6'),'slate':('#33425e','#43557a'),'lilac':('#b7a9c9','#d6cbe2'),'sand':('#a98a6c','#c9ab8b')}
for n,(a,b) in V.items():
    s=reset(32); lights(1,(10,0,5)); A=mat('a',a,.85,.3,.05,.15); B=mat('b',b,.8,.4,.1,.25)
    slab(-20,-20,320,220,5,1,A,-1.0)
    for r in (0,1):
        for c in range(3): slab(3+c*100,3+r*100,97+c*100,97+r*100,17,.9,B,-.6,.3)
    camera(0,0,300,200,1.7); render(f'/home/user/skyv/art/stage/shots/fl-{n}.png')

import sys,math; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
# whole-figure look test: 6 colours, bear+bunny
def fig(ci,hood,seed,ox=0):
    col=COLS[ci]; dk='#%02x%02x%02x'%tuple(int(int(col[i:i+2],16)*.72) for i in (1,3,5))
    F=mat('f',col,.72,.45,.12,.25); Dk=mat('d',dk,.8,.3,.1,.2); S=mat('s',SKIN[seed%5],.5,.05,.25); H=mat('h',HAIR[(seed*3+1)%5],.45,.1,0)
    Wt=mat('w','#f6f2ea',.45,0,.05,coat=.3); So=mat('so','#3a2c44',.6,0,0); Pk=mat('p','#ffb3c4',.7,.3,.1); Bl=mat('bk','#1d1416',.12,0,0,coat=1); Ck=mat('ck','#ff7a8a',.6,0,.2); Mo=mat('mo','#7a2434',.5,0,0)
    q=lambda x,y,d=0:W(x+ox,y,d)
    # legs + shoes
    for s in(-1,1):
        tube([q(50+s*5,70),q(50+s*5.8,82),q(50+s*7,92)],[.56,.54,.52],Dk)
        ball(q(50+s*8.2,93.2,2),(.72,.95,.46),Wt); ball(q(50+s*8.2,95.6,2),(.76,1.0,.2),So)
    # body
    loft([(50+ox,39,5,4.5,0),(50+ox,42,10.5,8,0),(50+ox,50,12.6,9.6,.5),(50+ox,60,14.2,10.6,1),(50+ox,69,15,11,1),(50+ox,74,13.4,10,.5),(50+ox,76,8,6,0)],F)
    tube([q(50+a*13.9,71.4+1.8*math.cos(a*1.5),11.2*math.sqrt(max(0,1-a*a))) for a in [x/8-1 for x in range(17)]],.13,Dk)
    # pocket
    o=ball(q(50,64.5,10.4),(.92,.22,.42),F)
    # arms + hands
    for s in(-1,1):
        tube([q(50+s*10,46),q(50+s*16.5,54,1),q(50+s*17,64,4),q(50+s*14.5,71,7)],[.55,.58,.56,.52],F)
        ball(q(50+s*14.2,73.6,8),.5,S); 
    # head
    hy=29
    ball(q(50,hy),(1.75,1.68,1.70),F)
    fc=q(50,31.5,8.2); ball(fc,(1.16,1.0,1.10),S)
    tube([q(50+11.6*math.cos(a),31.4+11.0*math.sin(a),12.4+2.2*abs(math.sin(a))**2*0) for a in [2*math.pi*i/16 for i in range(16)]],.26,F,True)
    for k,(x,y,r) in enumerate([(-6.5,24.6,.38),(-2,23.2,.46),(3,23.2,.46),(7,24.8,.36)]): ball(q(50+x,y,14.6),(r*1.25,.36,r),H,(0,.3*x/7,0))
    for s in(-1,1):
        ball(q(50+s*4.4,30.6,17.7),(.21,.12,.27),Bl); ball(q(50+s*4.4+.7,29.7,18.9),.065,Wt); ball(q(50+s*7.2,34.6,16.2),(.24,.1,.17),Ck)
    tube([q(50+x,35.2+1.7*(1-(x/3.4)**2),17.9) for x in(-3.4,-1.7,0,1.7,3.4)],.085,Mo)
    if hood=='bear':
        for s in(-1,1): ball(q(50+s*11.6,16,0),(.60,.36,.60),F); ball(q(50+s*11.8,16.2,3.0),(.32,.14,.32),Pk if 0 else Dk)
    else:
        for s,p in((-1,[(-7,16),(-9,8),(-10.5,0)]),(1,[(7,16),(9.5,6),(16,3.5)])):
            tube([q(50+x,y,0) for x,y in p],[.5,.62,.34],F); tube([q(50+x,y+1.5,4.6) for x,y in p],[.2,.27,.12],Pk)
    # drawstrings
    for s in(-1,1): tube([q(50+s*4.6,43,9.5),q(50+s*5.2,47,10.6),q(50+s*5,51,11.4)],.07,Wt); ball(q(50+s*5,51.4,11.6),.13,Wt)
if __name__=='__main__':
    s=reset(96); lights(1,(9,0,5)); 
    for i in range(6): fig(i,'bear' if i%2 else 'bunny',i*1+0,ox=i*40-0)
    camera(28,-6,272,104,4.5); s.cycles.samples=64; render('/home/user/skyv/art/look/look1.png')

# python frames.py [names...] : board rims, each rendered as a whole 400x400 ring, then cut in 4 strips
from base import *
from PIL import Image
S0,O0,O1,IN=0,14,386,30   # canvas 0..400, outer edge 14..386, opening 30..370 (rim 16)
MID=22; PPU=2.4
R=random.Random(4)
def biglights():
    c=(15,0,-10); k=5.5
    for d,sz,p,col in (((-7,-10,9),7,1050,(1,.95,.88)),((10,-6,1),8,260,(.80,.86,1)),((5,9,8),5,600,(1,.93,.98))):
        area((c[0]+d[0]*k,d[1]*k,c[2]+d[2]*k),c,sz*k,p*k*k*1.02,col)
def ring(m,h=1.25,w0=O0,w1=O1,t=16,rad=24,y=0,bev=.55,seg=6):
    """rounded square ring: outer w0..w1, thickness t"""
    c=bpy.data.curves.new('r','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=h/2-bev; c.bevel_depth=bev; c.bevel_resolution=seg; c.offset=-bev
    for a,b,r in ((w0,w1,rad),(w0+t,w1-t,max(4,rad-t+3))):
        pts=[]
        for cx,cy,a0 in ((b-r,a+r,-90),(b-r,b-r,0),(a+r,b-r,90),(a+r,a+r,180)):
            for i in range(13): q=math.radians(a0+i*90/12); pts.append((cx+r*math.cos(q),cy+r*math.sin(q)))
        s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
        for i,(px,py) in enumerate(pts): s.points[i].co=((px-50)/10,(100-py)/10,0,1)
    o=bpy.data.objects.new('r',c); bpy.context.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); o.location=(0,-y-h/2,0); c.materials.append(m); return o
def along(n,m0=26,off=0):
    """n places per side on the centre line: (sx,sy,side angle in degrees, index). angle 0 = top side, outwards = up"""
    L=400-2*m0; out=[]
    for s in range(4):
        for i in range(n):
            u=m0+(i+.5)*L/n; v=MID+off
            x,y={0:(u,v),1:(400-v,u),2:(400-u,400-v),3:(v,400-u)}[s]; out.append((x,y,s*90,s*n+i))
    return out
def loc(x,y,a,dx,dy):
    q=math.radians(a); return x+dx*math.cos(q)-dy*math.sin(q), y+dx*math.sin(q)+dy*math.cos(q)
def flat(shape,x,y,a,m,h=.3,y0=1.1,bev=.1):
    """polygon (local svg coords, dy>0 = towards the board) as a soft raised badge"""
    c=bpy.data.curves.new('p','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=h/2-min(bev,h/2); c.bevel_depth=min(bev,h/2); c.bevel_resolution=4
    s=c.splines.new('POLY'); s.points.add(len(shape)-1); s.use_cyclic_u=True
    for i,(dx,dy) in enumerate(shape): px,py=loc(x,y,a,dx,dy); s.points[i].co=((px-50)/10,(100-py)/10,0,1)
    o=bpy.data.objects.new('p',c); bpy.context.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); o.location=(0,-y0-h/2,0); c.materials.append(m); return o
def dot(x,y,r,m,y0=1.15,sq=.6): return ball(W(x,y,y0*10),(r/10,r/10*sq,r/10),m)
def rope(m,r,off=0,amp=0,n=0,ph=0,y0=.9,yamp=0,m0=O0):
    a=MID+off; rad=14; pts=[]
    L=[]
    for cx,cy,a0 in ((400-a-rad,a+rad,-90),(400-a-rad,400-a-rad,0),(a+rad,400-a-rad,90),(a+rad,a+rad,180)):
        for i in range(9): q=math.radians(a0+i*90/8); L.append((cx+rad*math.cos(q),cy+rad*math.sin(q),math.cos(q),math.sin(q)))
    if not n: pts=[W(x,y,y0*10) for x,y,_,_ in L]
    else:
        L.append(L[0]); T=[0]
        for p,q in zip(L,L[1:]): T.append(T[-1]+math.dist(p[:2],q[:2]))
        N=n*8; j=0
        for i in range(N):
            t=T[-1]*i/N
            while T[j+1]<t: j+=1
            f=(t-T[j])/max(1e-6,T[j+1]-T[j]); p,q=L[j],L[j+1]; w=2*math.pi*i/8+ph
            nx,ny=p[2]+(q[2]-p[2])*f,p[3]+(q[3]-p[3])*f; e=amp*math.sin(w)
            pts.append(W(p[0]+(q[0]-p[0])*f+nx*e,p[1]+(q[1]-p[1])*f+ny*e,10*(y0+yamp*math.cos(w))))
    o=tube(pts,r/10,m,True,2); o.data.bevel_resolution=3; return o
import colorsys
def calm(h):
    # the rim is quieter than the figures: less saturated, a little towards warm cream
    r,g,b=(int(h[i:i+2],16)/255 for i in(1,3,5)); H,L,S=colorsys.rgb_to_hls(r,g,b); S*=.72; r,g,b=colorsys.hls_to_rgb(H,L,S)
    return '#%02x%02x%02x'%tuple(round(255*(x*.93+y*.07)) for x,y in zip((r,g,b),(.96,.90,.82)))
M=lambda h,**k: mat('m'+h+str(R.random()),calm(h),**{**dict(rough=.55,sheen=.25,sss=.08),**k})
CORN=[(24,24),(376,24),(376,376),(24,376)]
def corners(m,r=7.5,m2=None):
    for x,y in CORN:
        dot(x,y,r,m,1.05,.55)
        if m2: dot(x,y,r*.5,m2,1.4,.6)
WOOD=lambda h:M(h,bump=.35,scale=9,rough=.6)
def bunting():
    ring(WOOD('#c98a52')); W0=M('#fff6e6'); rope(W0,1.1,-4.6,y0=1.25)
    C=[M(h) for h in('#fff1dc','#e58f8f')]
    for x,y,a,i in along(17): flat([(-7.5,-4.5),(7.5,-4.5),(1.2,6),(-1.2,6)],x,y,a,C[i%2],.35,1.2,.12)
    corners(W0,6.5)
def diamonds():
    ring(M('#7a55b8',coat=.3)); G=M('#ffc74f',coat=.4); P=M('#ffe9c2')
    for x,y,a,i in along(20): flat([(0,-5.6),(5,0),(0,5.6),(-5,0)] if i%2 else [(0,-3),(2.8,0),(0,3),(-2.8,0)],x,y,a,G if i%2 else P,.4,1.15,.14)
    corners(G,7)
def scallops():
    ring(M('#fff1dc')); A=M('#e88f8c');B=M('#fffaf0')
    for x,y,a,i in along(18):
        sh=[(-9.6,-7.5),(9.6,-7.5)]+[(9.6*math.cos(t*math.pi/10),-1+9*math.sin(t*math.pi/10)) for t in range(11)]
        flat(sh,x,y,a,A if i%2 else B,.4,1.05,.14)
    for x,y in CORN: dot(x,y,11.5,A,1.1,.5); dot(x,y,5,B,1.6,.5)
def stitches():
    ring(M('#4f6fb8',rough=.9,sheen=.7,bump=.5,scale=40),bev=.6); Wt=M('#fdf3df')
    for x,y,a,i in along(21): 
        p,q=loc(x,y,a,-5,0),loc(x,y,a,5,0); m=((p[0]+q[0])/2,(p[1]+q[1])/2)
        tube([W(*p,10.6),W(*p,12.6),W(*m,13.6),W(*q,12.6),W(*q,10.6)],.17,Wt)
    corners(M('#ffd36e'),6)
def knit():
    ring(M('#b8473f'),h=.9,t=16); A=M('#f08a5d',rough=.95,sheen=.8,bump=.5,scale=30);B=M('#e9705f',rough=.95,sheen=.8,bump=.5,scale=30);C=M('#ffd9a8',rough=.95,sheen=.8,bump=.5,scale=30)
    for k,m in enumerate((A,C,B)): rope(m,3.9,0,4.4,34,k*2*math.pi/3,y0=1.0,yamp=.32)
def crate():
    A=[WOOD(h) for h in('#c08a50','#cf9a5e','#b67f47')]; N=M('#6d5a52',metal=.6,rough=.35)
    ring(WOOD('#8f6236'),h=.8)
    for x,y,a,i in along(6,24): flat([(-28.6,-7.6),(28.6,-7.6),(28.6,7.6),(-28.6,7.6)],x,y,a,A[i%3],.55,.75,.16); [dot(*loc(x,y,a,s*23,0),1.7,N,1.32,.6) for s in(-1,1)]
    for x,y in CORN: flat([(-10,-10),(10,-10),(10,10),(-10,10)],x,y,0,A[1],.7,.8,.2); dot(x,y,2.4,N,1.52,.6)
def bricks():
    ring(M('#ead6c0',rough=.95,bump=.4),h=1.0); A=[M(h,rough=.85,bump=.6,scale=20) for h in('#c9624c','#d97a5c','#b9543f','#e08a68')]
    for k,(o,s) in enumerate(((-3.9,0),(3.9,1))):
        for x,y,a,i in along(17,22,o):
            X,Y=loc(x,y,a,s*10,0)
            if s and i%17==16: continue
            flat([(-9.3,-3.1),(9.3,-3.1),(9.3,3.1),(-9.3,3.1)],X,Y,a,A[(i*7+k*3)%4],.45,.9,.15)
    for x,y in CORN: flat([(-10.6,-10.6),(10.6,-10.6),(10.6,10.6),(-10.6,10.6)],x,y,0,A[1],.7,.9,.2); dot(x,y,4.6,M('#ead6c0'),1.5,.4)
def lights_():
    ring(M('#a83259',coat=.35)); rope(M('#ffd36e',coat=.3),1.0,-6.4,y0=1.05); rope(M('#ffd36e',coat=.3),1.0,6.4,y0=1.05)
    def em(h):
        m=M(h,coat=.6,rough=.2); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin(h); b.inputs['Emission Strength'].default_value=.55; return m
    C=[em(h) for h in('#fff0b8','#ffd45e')]
    for x,y,a,i in along(19): dot(x,y,3.8,C[i%2],1.25,.9)
    corners(C[1],5.4)
def chalk():
    ring(M('#4d8f7c',rough=.9),h=.95); C=[M(h,rough=.95,sheen=.5,bump=.4,scale=30) for h in('#ffd0dd','#fff8ee','#cfe6f7','#fff8ee','#e2d6f5','#fff8ee')]
    for x,y,a,i in along(9,26):
        p,q=loc(x,y,a,-16,0),loc(x,y,a,16,0); tube([W(*p,11),W(*q,11)],[.46,.42],C[(i*5+i//9)%6])
    corners(C[5],6)
def cobbles():
    ring(M('#8b7f86',rough=.95,bump=.4),h=.9); C=[M(h,rough=.8,bump=.45,scale=14) for h in('#b9b1b8','#cbc3c6','#a59da8','#d8cfca','#b4a79f')]
    for k,o in enumerate((-4.2,4.2)):
        for x,y,a,i in along(26,20,o):
            X,Y=loc(x,y,a,(k-.5)*6+R.uniform(-.8,.8),0); q=ball(W(X,Y,8.6),(R.uniform(.62,.72),.45,.44),C[R.randrange(5)],(0,math.radians(a),0))
def frost():
    ring(M('#8ec5ec',coat=.6,rough=.25,sss=.3),bev=.6); Sn=M('#f7fbff',rough=.8,sheen=.4,sss=.3,bump=.3,scale=10); I=M('#d5efff',coat=.8,rough=.12,sss=.3)
    for x,y,a,i in along(15,20):
        if a==0: ball(W(x+R.uniform(-3,3),y-3.5,9.5),(1.55+R.uniform(-.2,.3),.62,.62+R.uniform(-.1,.14)),Sn)
        elif a==180: ball(W(x+R.uniform(-3,3),y-4.5,9),(1.5+R.uniform(-.3,.3),.5,.42+R.uniform(-.1,.1)),Sn)
        elif i%15%4==1: ball(W(x,y,9.4),(.66,.5,R.uniform(1.0,1.5)),Sn); ball(W(x,y+14,9.4),(.5,.42,R.uniform(.5,.8)),Sn)
        elif i%15%4==3: flat([(0,-3.6),(5,0),(0,3.6),(-5,0)],x,y,a,I,.4,1.15,.15)
    for x,y in CORN: ball(W(x,y-2,9.5),(1.3,.7,1.0),Sn)
def waves():
    ring(M('#f0d9a8',rough=.95,bump=.6,scale=45)); rope(M('#3f9fdc',coat=.5,rough=.25),2.6,1.8,3.0,30,0,y0=1.15); rope(M('#eafaff',coat=.3),1.5,-1.8,3.0,30,0,y0=1.22)
    corners(M('#ff9f8a'),6.5,M('#fff1dc'))
def leaves():
    ring(M('#4b8f4f',rough=.9),h=.95); C=[M(h,rough=.6) for h in('#5fbf62','#49a955','#86cf62','#3f9a5c')]; Rd=M('#ef5f6e',coat=.5)
    for x,y,a,i in along(24,20):
        for s in(-1,1): q=ball(W(*loc(x,y,a,s*1.5,s*3.4),10.5),(.82,.22,.42),C[R.randrange(4)],(0,math.radians(a+s*28),0))
        if i%6==3: dot(x,y,2.6,Rd,1.4,.9)
def ridge():
    ring(M('#6f86b8',rough=.85)); A=[M(h,rough=.85) for h in('#8fa4cf','#7d92c2')];Sn=M('#f8fbff',rough=.8)
    for x,y,a,i in along(15):
        h=6.8 if i%2 else 4.6; w=11
        flat([(-w,7),(-1.2,7-h*2+.6),(1.2,7-h*2+.6),(w,7)],x,y,a,A[i%2],.35,1.12+(i%2)*.12,.12)
        if i%2: flat([(-3.4,-1.4),(-1.2,-6),(1.2,-6),(3.4,-1.4),(1.4,-2.6),(0,-1),(-1.4,-2.6)],x,y,a,Sn,.3,1.42,.1)
    corners(Sn,6.5)
def daisies():
    ring(M('#79bd6a',rough=.95,sheen=.6,bump=.6,scale=35)); P=M('#fffaf2');Y=M('#ffc83f');K=M('#ff9ec7')
    def fl(x,y,s,p):
        for i in range(6): q=i*math.pi/3; dot(x+3.5*s*math.cos(q),y+3.5*s*math.sin(q),2.3*s,p,1.3,.45)
        dot(x,y,2.3*s,Y,1.5,.6)
    for x,y,a,i in along(13):
        if i%2: fl(x,y,1.05,K if i%4==1 else P)
        else: dot(x,y,1.9,P,1.25,.7)
    for x,y in CORN: fl(x,y,1.35,P)
ALL=dict(bunting=bunting,diamonds=diamonds,scallops=scallops,stitches=stitches,knit=knit,crate=crate,bricks=bricks,lights=lights_,chalk=chalk,cobbles=cobbles,frost=frost,waves=waves,leaves=leaves,ridge=ridge,daisies=daisies)
if __name__=='__main__':
    os.makedirs('/home/user/skyv/art/stage/rings',exist_ok=True)
    for n in sys.argv[1:] or ALL:
        s=reset(20); biglights(); ALL[n]()
        bpy.ops.mesh.primitive_plane_add(size=80,location=(15,0,-10),rotation=(math.pi/2,0,0)); bpy.context.object.is_shadow_catcher=True
        camera(0,0,400,400,PPU); render(f'/home/user/skyv/art/stage/rings/{n}.png')

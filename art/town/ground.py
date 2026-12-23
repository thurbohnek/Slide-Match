"""Seamless ground strips, period 640 units. hills: y 96..250 of the scene, ground: y 230..480 (scene y = 236 is depth 0)."""
from kit import *
import t1
from t1 import S,add,run
S.clear(); PER=640; rr=random.Random(11); SN=math.sin(PITCH)
def dep(y): return (y-236)/SN      # scene y -> depth towards the camera
def felt(c1,c2,scale=3.2,bump=.5,name='g'):
    """periodic in x: noise on a cylinder"""
    m=st.mat(name,c1,.95,.5,.05); nt=m.node_tree; n=nt.nodes; L=nt.links; b=n['Principled BSDF']
    g=n.new('ShaderNodeNewGeometry'); s=n.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); R=PER/10/(2*math.pi)
    def mt(op,a,bv=None):
        q=n.new('ShaderNodeMath'); q.operation=op; L.new(a,q.inputs[0]); 
        if bv is not None: q.inputs[1].default_value=bv
        return q.outputs[0]
    th=mt('DIVIDE',s.outputs[0],R); cx=mt('MULTIPLY',mt('COSINE',th),R); cy=mt('MULTIPLY',mt('SINE',th),R); c=n.new('ShaderNodeCombineXYZ'); L.new(cx,c.inputs[0]); L.new(cy,c.inputs[1]); L.new(s.outputs[1],c.inputs[2])
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=4; L.new(c.outputs[0],t.inputs['Vector']); u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.12; L.new(t.outputs[0],u.inputs['Height']); L.new(u.outputs['Normal'],b.inputs['Normal'])
    t2=n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=.16; L.new(c.outputs[0],t2.inputs['Vector']); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=lin(c1); r.color_ramp.elements[1].color=lin(c2); r.color_ramp.elements[0].position=.36; r.color_ramp.elements[1].position=.64; L.new(t2.outputs[0],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color'])
    return m
def rep(o):
    """copies one period to each side"""
    for k in(-1,1):
        q=o.copy(); q.location.x+=k*PER/10; bpy.context.collection.objects.link(q)
def repall(f):
    n0=set(bpy.data.objects); f(); 
    for o in set(bpy.data.objects)-n0: rep(o)
def sheet(ya,yb,u,m,amp=0,ph=0,thick=0,sub=10):
    """horizontal strip from scene line ya (back) to yb (front) with soft wavy edges"""
    N=192*3; v=[];f=[]; w=lambda x,p:amp*(math.sin(2*math.pi*x/PER*1+p)+.5*math.sin(2*math.pi*x/PER*3+p*2))
    rows=[(0,-thick),(0,-.25*thick),(.004,0)]+[(k/sub,0) for k in range(1,sub)]+[(.996,0),(1,-.25*thick),(1,-thick)]
    for i in range(N+1):
        x=-PER+3*PER*i/N; a=dep(ya+w(x,ph)); b=dep(yb+w(x,ph+2.1))
        for t,z in rows: v.append(tuple(V(x,u+z,a+(b-a)*t)))
    n=len(rows)
    for i in range(N):
        for j in range(n-1): f.append((i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j))
    me=bpy.data.meshes.new('s'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    return w
def hills():
    # far hills: three soft layers, hazier further away
    lay=[(-900,'#7fc4a6','#93cfae',[(40,130,76),(210,170,98),(400,140,80),(560,140,92)]),(-560,'#74bb63','#86c76c',[(120,150,66),(310,130,54),(500,170,70)]),(-260,'#5faa4b','#71b857',[(0,170,44),(230,150,36),(430,160,46)])]
    for d,c1,c2,H in lay:
        m=felt(c1,c2,2.4,.35)
        def f():
            for x,w,h in H:
                o=ball(x,-10+d*SN*0,d,(w,h+10,70),m); o.location=V(x,(-10+d*SN)/math.cos(PITCH),d)
        repall(f)
    # trees on the hills
    def tr():
        for x,y,k,s,c in((60,176,'round',.5,'#4fae78'),(92,170,'pine',.55,'#3a9f80'),(262,172,'pine',.62,'#3a9f80'),(284,180,'round',.46,'#57b67c'),(456,168,'round',.52,'#57b67c'),(486,174,'pine',.5,'#3a9f80'),(596,184,'pine',.6,'#3a9f80'),(18,214,'round',.62,'#4fae5a'),(176,212,'tall',.6,'#5dbb5f'),(206,216,'pine',.66,'#2f9a6a'),(356,210,'round',.7,'#4fae5a'),(388,217,'bush',.8,'#5dbb5f'),(548,212,'tall',.62,'#4fae5a'),(576,218,'bush',.7,'#4fae5a'),(130,220,'bush',.6,'#5dbb5f')):
            d=-420 if y<200 else -90; u=(236-y+d*SN)/math.cos(PITCH)
            (bush(x,d,s,c,u=u-2) if kind_is_bush(k) else tree(x,d,s,k,c,u=u-2))
    kind_is_bush=lambda k:k=='bush'
    repall(tr)
    sheet(222,262,0,felt('#58a344','#69b050',3,.5))
def ground():
    g=felt('#549f42','#68af4e',3.4,.6); sheet(224,520,0,g,1.6,1.1,sub=24)
    w1=sheet(248,335,2.2,felt('#d9b27a','#cda066',5,.35),3.2,.7,3); 
    sheet(424,540,3.2,felt('#c9a273','#bd9566',5,.3),2.2,2.6,4)
    def stones():
        x=0
        while x<PER-6:
            w=rr.uniform(9,15); y=248+w1(x,.7)-1; ball(x+w/2,1.6,dep(y),(w*.5,3.4,7),stone(['#d9d2d8','#c6bdc8','#e7e0e2'][int(x)%3])); x+=w+rr.uniform(0,2)
        x=4
        while x<PER-6:
            w=rr.uniform(9,15); y=335+w1(x,2.8)+1; ball(x+w/2,1.6,dep(y),(w*.5,3.4,7),stone(['#d9d2d8','#c6bdc8','#e7e0e2'][int(x)%3])); x+=w+rr.uniform(0,2)
    repall(stones)
    def paving():
        cs=[M(c,.8,.4,scale=6) for c in('#dcb98c','#cfa878','#e4c79e','#c9a27c','#d8b49a')]
        for r in range(7):
            y=432+r*9.2; x=(r%2)*16.0
            while x<PER+(r%2)*16-14:
                w=32; q=rr.uniform(-1.4,1.4); cyl(x+q,2.2,dep(y)+rr.uniform(-2,2),rr.uniform(14.4,15.8),2.6,cs[rr.randrange(5)],1.3,sd=rr.uniform(1.02,1.12)); x+=w
    repall(paving)
    def bits():
        for k in range(26):
            x=rr.uniform(4,636); y=rr.choice([rr.uniform(345,414),rr.uniform(345,414),rr.uniform(240,245)]); d=dep(y)
            for q in range(4): pole(x+q*2.2,0,6+rr.uniform(0,4),M(rr.choice(['#5db651','#6cc45c','#4fa84c'])),.9,d,x+q*2.2+rr.uniform(-3,3))
        for k in range(16):
            x=rr.uniform(8,632); y=rr.uniform(348,412); flower(x,dep(y),5+rr.uniform(0,3),rr.choice(['#fff6ea','#ffd24a','#ff9ec6','#c9a6ff']),0,.62)
        for k in range(12): x=rr.uniform(8,632); y=rr.uniform(262,322); ball(x,2.2,dep(y),(rr.uniform(2,4.4),1.3,rr.uniform(3,6)),stone('#c8a87c'))
    repall(bits)
add('hills',hills,(-6,-140,646,16),ground=False,ppu=2); add('ground',ground,(-6,-4,646,246),ground=False,ppu=2)
if __name__=='__main__': run(S,sys.argv[1:])

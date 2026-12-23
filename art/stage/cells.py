# floor cells (seamless 100x100, rendered with neighbours), lanes, painted plates
from base import *
def cell(name,base,face,depth=.9,extra=None,bump=.22,rad=17,x=0,ppu=1.9,smp=28):
    s=reset(smp); cellights(1.1); A=mat('a',base,.85,.3,.05,.15); B=mat('b',face,.8,.4,.1,bump,40)
    slab(-300,-300,400,400,5,1,A,-1.0)
    for r in (-1,0,1):
        for c in (-1,0,1): slab(3+c*100,3+r*100,97+c*100,97+r*100,rad,depth,B,-.62,.3)
    if extra: extra(B)
    camera(0,0,100,100,ppu); render(OUT+name+'.png'); boxes('stage',{name:[0,0,100,100]})
def cellights(k=1.0):
    # far lights so that a cell looks the same everywhere (seamless)
    for d,sz,p,col in (((-7,-10,9),7,1050,(1,.95,.88)),((10,-6,1),8,260,(.80,.86,1))):
        q=6; area((d[0]*q,d[1]*q,5+d[2]*q),(0,0,5),sz*q,p*q*q*k,col)
def lane(name,base,face,cord,axis):
    s=reset(28); cellights(); A=mat('a',base,.85,.3,.05,.15); B=mat('b',face,.95,.8,.1,.5,45); G=mat('g',cord,.45,.3,.05,coat=.4); H=mat('h',face2(face),.95,.8,.1,.4,45)
    slab(-300,-300,400,400,5,1,A,-1.0); slab(-400,3,500,97,6,.8,B,-.62,.25)
    for y in (8.5,91.5):
        for k in (0,1): tube([W(-60+i*5,y+1.5*math.sin(2*math.pi*(i*5)/20+k*math.pi),3.4+1.4*math.cos(2*math.pi*(i*5)/20+k*math.pi)) for i in range(45)],.2,G)
    for s_ in (-1,1):   # chevrons pointing both ways, woven into the runner
        for j in (0,): tube([W(50+s_*30,36,2.0),W(50+s_*40,50,2.0),W(50+s_*40,50,2.0),W(50+s_*40,50,2.0),W(50+s_*30,64,2.0)],[.28]*5,H)
    if axis=='col':
        for o in bpy.data.objects:
            if o.type in('CURVE','MESH'): pass
        e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); e.location=(0,0,5)
        bpy.context.view_layer.update()
        for o in list(bpy.data.objects):
            if o.type in('CURVE','MESH') and o.name[0]!='a': 
                mw=o.matrix_world.copy(); o.parent=e; o.matrix_parent_inverse=e.matrix_world.inverted(); o.matrix_world=mw
        e.rotation_euler=(0,math.pi/2,0)
    camera(0,0,100,100,1.9); render(OUT+name+'.png'); boxes('stage',{name:[0,0,100,100]})
def face2(h): return '#%02x%02x%02x'%tuple(min(255,int(int(h[i:i+2],16)*.86+36)) for i in(1,3,5))
if __name__=='__main__':
    L=('#cbae84','#fae8cc','#f4dcb9'); D=('#2b1d3a','#47315a','#402b52')
    for t,(b,f,g) in (('l',L),('d',D)):
        cell('stage.'+t+'0',b,f); cell('stage.'+t+'1',b,g)
        lc=('#cbae84','#cbbfe8','#f0b04a') if t=='l' else ('#2b1d3a','#465a86','#e0a64a')
        lane('stage.'+t+'h',*lc,'row'); lane('stage.'+t+'v',*lc,'col')

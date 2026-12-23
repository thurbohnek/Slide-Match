"""art/blend.sh art/folk/folk.py <who[,who]|all> [ppu] [samples] : costume parts of the townsfolk, made on RIG's figure (which is a shadow catcher)"""
import sys,math,os,json; sys.path[:0]=['/home/user/skyv/art/lib','/home/user/skyv/art/rig']
from studio import *; import model as M; from model import HQ,BQ,limbtube
from pets import mul
OUT='/home/user/skyv/art/out/folk/'; R3=math.radians
HD={'mayor':'bear','granny':'cat','baker':'bunny','tilly':'dino','rollo':'bear','lou':'frog'}
def ring(f,n,r,m): return tube([f(2*math.pi*i/n) for i in range(n)],r,m,True)
def lathe(cx,cy,cz,prof,m,rot=(0,0,0),sub=1):
    """round thing standing up at HQ/BQ point c; prof: (radius, height up) in SVG units"""
    seg=48; v=[];f=[]
    for r,h in prof: v+=[(r/10*math.cos(2*math.pi*i/seg),r/10*math.sin(2*math.pi*i/seg),h/10) for i in range(seg)]
    for k in range(len(prof)-1): f+=[(k*seg+i,k*seg+(i+1)%seg,(k+1)*seg+(i+1)%seg,(k+1)*seg+i) for i in range(seg)]
    f.append(tuple(range(seg))[::-1]); f.append(tuple(range((len(prof)-1)*seg,len(prof)*seg)))
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o)
    o.location=(cx,cy,cz); o.rotation_euler=rot; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub; return o
def star5(c,r,d,m,up=(0,0,1)):
    v=[];n=10
    for z,k in((0,1),(-d,.8)):
        for i in range(n): a=math.pi*i/5; q=(r if i%2==0 else r*.5)*k; v.append((q*math.sin(a),z,q*math.cos(a)))
    v.append((0,-d*1.5,0)); f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[(n+i,n+(i+1)%n,2*n) for i in range(n)]
    me=bpy.data.meshes.new('s'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); o.location=c; o.data.materials.append(m)
    b=o.modifiers.new('b','BEVEL'); b.width=.02; b.segments=2; return o
def tophat(c1,c2,band,gold,star=False,h=19,lean=-6):
    a=mat('hat',c1,.55,.7,.05,.08,40); b=mat('band',band,.5,.3,.05); o=[]; rot=(R3(-9),R3(lean),0); c=HQ(0,-12.6,1.5)
    o.append(lathe(*c,[(15.2,.2),(16.4,.7),(16.4,1.6),(15,1.9),(10.8,2.0),(10.1,2.8),(9.9,9),(10.5,h-1.6),(10.2,h-.2),(9,h),(4,h-.3)],a,rot))
    o.append(lathe(*c,[(10.2,2.4),(10.75,2.6),(10.55,7.2),(10,7.4)],b,rot))
    from mathutils import Euler
    q=c+Euler(rot).to_matrix()@Vector((0,-1.06,.5)); o.append(star5(q,.28,.1,gold) if star else ball(q,(.24,.1,.24),gold)); return o
def build(k,r):
    """-> {part: [objects]}"""
    gold=mat('gold','#f6c12c',.25,.05,.05,coat=.6,metal=.45); wt=mat('wt','#fffaf0',.7,.4,.15,.12,30); P={}
    H=[];B=[]
    s=lambda X,dy=0,ex=0:BQ(X,dy,(11.6+ex)*math.sqrt(max(0,1-(X/16)**2)))
    if k=='mayor':
        H+=tophat('#332a45','','#f4c430',gold)
        for x,y,rr in[(-6.8,-4.8,.40),(-2.2,-6.2,.49),(2.9,-6.2,.49),(7.1,-4.7,.38)]: H.append(ball(HQ(x,y,15),(rr*1.25,.4,rr),wt))
        for q in(-1,1):                                       # snowy moustache and brows
            H.append(limbtube([HQ(0,5.4,18.6),HQ(q*3.6,5.6,18.6),HQ(q*7,7.4,16.6)],[.13,.24,.07],wt)); H.append(limbtube([HQ(q*2.6,-3.2,18.4),HQ(q*4.8,-4.2,18.2),HQ(q*7.2,-3.3,17)],[.09,.15,.08],wt))
        n=15                                                  # chain of office
        for i in range(n): t=-1+2*i/(n-1); B.append(ball(BQ(t*9.6,44+12*(1-t*t),10.4+1.6*(1-t*t)+.4),.13 if i%2 else .1,gold))
        B.append(ball(BQ(0,59.4,12.9),(.46,.13,.46),gold)); B.append(star5(BQ(0,59.4,14.1),.3,.08,mat('st','#fff3bd',.3,0,0,coat=.6)))
        P['cream']=None
    if k=='granny':
        g=mat('grey','#e9e4ee',.6,.5,.15,.15,26); nd=mat('nd','#d79a55',.5,.1,.1); fr=mat('fr','#ffcf3f',.22,0,.02,coat=.8,metal=.25)
        for q,c in((-1,'#ef476f'),(1,'#48b7f8')): H.append(limbtube([HQ(q*8.6,-27.6,4),HQ(-q*7,-15.6,4)],[.085,.085],nd)); H.append(ball(HQ(q*8.8,-27.8,4),.2,mat('kn',c,.4,.1,.1,coat=.5)))
        H.append(ball(HQ(0,-21,1.5),(.64,.62,.56),g)); 
        g2=mat('g2','#cfc8dc',.7,.4,.1); H.append(tube([HQ(.4+k*.19*math.cos(k*.42),-21.4+k*.17*math.sin(k*.42),1.5+6.15*math.sqrt(max(0,1-(k*.19/6.6)**2))) for k in range(31)],.05,g2)); H.append(ring(lambda t:HQ(5*math.cos(t),-16.4+.8*math.sin(t),1.5+5*math.sin(t)),20,.13,mat('bnd','#ef476f',.5,.4,.1)))
        for x,y,rr in[(-8.4,-2.6,.3),(-6.4,-5.4,.44),(-2.2,-6.9,.52),(2.6,-6.9,.52),(6.8,-5.3,.44),(8.6,-2.4,.3)]: H.append(ball(HQ(x,y,15.0),(rr*1.15,.4,rr),g))
        for q in(-1,1): H.append(ring(lambda t:HQ(q*4.5+3.7*math.cos(t),1.6+3.5*math.sin(t),19.3-.25*abs(q*4.5+3.7*math.cos(t))),24,.078,fr))
        H.append(tube([HQ(-.9,1.2,19.2),HQ(0,.6,19.5),HQ(.9,1.2,19.2)],.055,fr))
        y=mat('yarn','#ff7fa6',.8,.6,.1,.1); y2=mat('yarn2','#e35f88',.8,.6,.1); c=BQ(7.4,63.4,12.4); B.append(ball(c,.46,y))
        for a in range(6):
            u=Vector((math.cos(a*1.1),-.7,math.sin(a*1.1))).normalized(); v=u.cross(Vector((0,-1,.3))).normalized(); w=u.cross(v)
            B.append(ring(lambda t:c+(v*math.cos(t)+w*math.sin(t))*.455,16,.035,y2))
        B.append(tube([c+Vector((-.3,-.3,-.25)),BQ(2,68.4,13.2),BQ(-2.4,65.4,13.4),BQ(-6.4,68.6,12)],.045,y))
    if k=='baker':
        ht=mat('toque','#fffdf8',.75,.5,.25,.1,18)
        for x,y,z,rr in((-7.4,-26,0,.74),(0,-29.4,-1,.90),(7.4,-26,0,.74),(-3.8,-24.4,5,.68),(4,-24.6,5,.68),(0,-24,-5,.8)): H.append(ball(HQ(x,y,z),rr,ht))
        H.append(lathe(*HQ(0,-11.4,1.6),[(11.9,0),(12.5,.4),(12.2,4),(11.7,8.6),(11,9)],ht,(R3(-8),0,0)))
        fl=mat('flour','#ffffff',.95,.6,0); H.append(ball(HQ(-6.6,4.0,16.1),(.17,.05,.13),fl,(0,0,-.45)))
        ap=mat('apron','#fffaf2',.8,.5,.15,.12,30); ed=mat('edge','#ef8fa8',.7,.3,.1)
        v=[];f=[];nx,ny=12,12
        for j in range(ny+1):
            y=49+j*22/ny; w=7.6+2.6*min(1,j/4); 
            for i in range(nx+1): x=-w+2*w*i/nx; v.append(BQ(x,y+(1.5*(1-(x/w)**2) if j==ny else 0),.9+(11.9+.35*max(0,y-58)*.1)*math.sqrt(max(0,1-(x/16.4)**2))+.5))
        for j in range(ny):
            for i in range(nx): a=j*(nx+1)+i; f.append((a,a+nx+1,a+nx+2,a+1))
        me=bpy.data.meshes.new('ap'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('ap',me); bpy.context.collection.objects.link(o)
        for p in o.data.polygons: p.use_smooth=True
        o.data.materials.append(ap); q=o.modifiers.new('t','SOLIDIFY'); q.thickness=.09; q.offset=0; q=o.modifiers.new('b','SUBSURF'); q.levels=q.render_levels=2; B.append(o)
        for q in(-1,1): B.append(tube([BQ(q*7,49.4,12.3),BQ(q*7.6,46,11.8),BQ(q*7,42.6,10)],.09,ap))
        B.append(ball(BQ(0,63.4,13),(.56,.13,.36),ap)); B.append(tube([BQ(-5.4,61.2,13.5),BQ(0,60.6,14.1),BQ(5.4,61.2,13.5)],.06,ed))
        wd=mat('wood','#d8964f',.5,.1,.1); wd2=mat('wood2','#b3702f',.5,.1,.1); a,b=BQ(1.4,63.6,14.2),BQ(6.2,53.4,14.4); B+= [limbtube([a,b],[.2,.2],wd),limbtube([b,b+(b-a).normalized()*.3],[.1,.12],wd2)]
        for x,y in((-3.6,53.4),): B.append(tube([BQ(x+1.2*math.sin(t)*1.2,y-1.2*math.cos(t),13.6) for t in[i*math.pi*2/10 for i in range(8)]],.05,ed))
    if k=='tilly':
        y=mat('helm','#ffc91f',.28,.05,.05,coat=.7); y2=mat('helm2','#f2ab00',.3,.05,.05,coat=.7); c=HQ(0,-8.8,1.6); rot=(R3(-10),0,0)
        H.append(lathe(*c,[(18.4,0),(20.2,.6),(20.2,1.3),(18.2,1.9),(17.7,3),(16.6,8.4),(13,13.4),(7,16.2),(1,17)],y,rot,2))
        from mathutils import Euler
        E=Euler(rot).to_matrix()
        for q,w in((0,.24),(-.5,.13),(.5,.13)): H.append(tube([c+E@Vector((q,-1.80*math.sin(t)*math.sqrt(1-q*q*.33),.10+1.54*math.cos(t)*(1-.2*q*q))) for t in[math.radians(a) for a in range(-80,81,10)]],w,y2))
        H.append(lathe(*(c+E@Vector((0,-1.72,.62))),[(3.2,0),(3.4,.4),(3.2,2),(2.4,2.4)],mat('lm','#5b6270',.4,0,0,coat=.4),(R3(80),0,0))); lampm=mat('lamp','#fff6c8',.2,0,0,coat=1); lampm.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,.9,.55,1); lampm.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.5
        H.append(ball(c+E@Vector((0,-1.95,.66)),(.25,.1,.25),lampm))
        fk=mat('frk','#b9693f',.8,0,.1)
        for q in(-1,1):
            for x,yy in((6.0,3.6),(7.6,3.3),(6.9,4.7)): H.append(ball(HQ(q*x,yy,16.6-.18*(x-6)**2),(.055,.03,.055),fk))
        le=mat('lea','#8a5230',.55,.15,.1,.1); le2=mat('lea2','#a96a40',.55,.15,.1,.1); st=mat('steel','#c3cad6',.28,0,0,metal=.6,coat=.4)
        for dy in(-.8,.8): B.append(tube([BQ(16.2*math.sin(t),67+dy+1.6*math.cos(t),.8+11.8*math.cos(t)) for t in[R3(a) for a in range(-88,89,8)]],.16,le))
        B.append(ball(BQ(0,68.6,14.2),(.36,.13,.3),gold)); B.append(ball(BQ(9.6,70.4,10.6),(.42,.24,.46),le2)); B.append(ball(BQ(-9.4,70.2,10.6),(.4,.24,.42),le2))
        a=BQ(8.6,69,12.4); b=BQ(7.6,59,13.4); B.append(limbtube([a,b],[.11,.1],mat('ha','#ef476f',.4,.1,.1,coat=.4))); B.append(limbtube([b+Vector((-.34,0,0)),b+Vector((.34,0,0))],[.17,.17],st))
        a=BQ(-9.6,68,12.4); b=BQ(-10.4,60.4,12.8); B.append(limbtube([a,b],[.09,.09],st)); B.append(tube([b+Vector((.24*math.sin(t),0,.2+.24*math.cos(t)*-1)) for t in[R3(x) for x in range(-130,131,20)]],.075,st))
    if k=='rollo':
        H+=tophat('#e0314f','','#f4c430',gold,True,21,-9)
        ms=mat('ms','#3a1f1a',.4,.3,.05,coat=.2)
        for q in(-1,1): H.append(limbtube([HQ(0,5.3,19),HQ(q*3.2,5.9,19),HQ(q*7.2,6.2,17.4),HQ(q*9.8,3.6,16.4),HQ(q*8.6,1.9,16.6)],[.12,.23,.14,.09,.05],ms))
        H.append(limbtube([HQ(0,9.6,18.2),HQ(0,11.6,17.6)],[.11,.05],ms))
        bk=mat('lap','#2b2340',.6,.3,.05)
        for q in(-1,1): B.append(limbtube([BQ(q*5.2,44.6,11),BQ(q*4.4,50,12.4),BQ(q*1.4,57,13)],[.16,.3,.08],bk,flat=.4))
        for y in(53,58.6,64.2):
            w=6.4
            B.append(tube([BQ(-w,y,12.2),BQ(-w*.5,y+.7,13.7),BQ(0,y+.9,14.2),BQ(w*.5,y+.7,13.7),BQ(w,y,12.2)],.075,gold)); [B.append(ball(BQ(q*w,y,12.5),(.18,.12,.18),gold)) for q in(-1,1)]
        for q in(-1,1):
            c=BQ(q*12.2,44.6,2); B.append(ball(c,(.42,.5,.17),gold,(0,q*.45,0))); [B.append(ball(BQ(q*(12.6+1.1*i*.9)-q*1.2,46.6+i*.7,7.6-abs(i)*.6),(.075,.075,.2),gold)) for i in range(-1,4)]
    if k=='lou':
        tw=mat('tw','#5d6a86',.85,.7,.05,.35,40); tw2=mat('tw2','#414b63',.8,.6,.05,.3,40); 
        H.append(ball(HQ(-1,-14.4,0),(1.74,1.72,.72),tw,(R3(-10),R3(-7),0))); H.append(ball(HQ(.6,-10.6,12.4),(1.22,.86,.17),tw2,(R3(-16),R3(-4),0))); H.append(ball(HQ(-1.8,-21.6,1),.17,tw2))
        c=HQ(-1,-14.4,0)
        for a in range(8):
            t=a*math.pi/4+.39; H.append(tube([c+Vector((1.77*math.sin(p)*math.cos(t),1.75*math.sin(p)*math.sin(t),.75*math.cos(p)+.02)) for p in[R3(x) for x in range(6,87,10)]],.028,tw2))
        ms=mat('sb','#b5532a',.5,.3,.05)
        for x,y,rr in[(-6.8,-4.6,.40),(-2.2,-6.0,.49),(2.9,-6.0,.49),(7.1,-4.5,.38)]: H.append(ball(HQ(x,y,15),(rr*1.25,.4,rr),ms))
        for q in(-1,1): H.append(limbtube([HQ(0,5.5,18.9),HQ(q*2.6,5.7,18.9),HQ(q*4.8,6.6,18)],[.1,.17,.07],ms))
        H.append(ball(HQ(7.4,8.2,15.6),(.15,.05,.09),mat('soot','#4a4350',.95,.2,0),(0,.4,.4)))
        sc=mat('scf','#ffb23e',.85,.7,.1,.3,36); sc2=mat('scf2','#e0762a',.85,.7,.1,.3,36)
        B.append(tube([BQ(13*math.sin(t),44.4+2.4*math.cos(t),.8+10.6*math.cos(t)) for t in[R3(a) for a in range(-100,101,20)]],.3,sc))
        e=[BQ(-4,46.6,12),BQ(-5,52,13.4),BQ(-5.6,58,13.4)]; B.append(limbtube(e,[.26,.3,.3],sc,flat=.5)); B.append(limbtube([BQ(-5.3,54.6,13.8),BQ(-5.4,56,13.9)],[.31,.31],sc2,flat=.55)); [B.append(ball(BQ(-7.6+i*1.4,61.6,13.2),(.05,.05,.16),sc2)) for i in range(4)]
    P['head']=H; P['body']=B; return P
def clean(p):   # the shadow catcher leaves a faint haze everywhere: take it away
    from PIL import Image
    im=Image.open(p).convert('RGBA'); im.putalpha(im.getchannel('A').point(lambda v:max(0,round((v-26)*255/229)))); im.save(p)
def main(who,ppu=4,spp=48):
    os.makedirs(OUT,exist_ok=True); p=OUT+'boxes.json'; box=json.load(open(p)) if os.path.exists(p) else {}
    for k in who:
        def go(part):
            reset(spp); lights(1,(0,0,6)); r=M.Rig(HD[k]); r.pose(0)
            keep=set(bpy.data.objects)
            for n,L in r.g.items():
                for o in L: o.is_shadow_catcher=True; o.visible_camera=True
            Q=build(k,r); bpy.context.view_layer.update()
            for n in('head','body'):
                for o in Q[n]: o.hide_render=n!=part
            if part=='cream':
                cr=mat('cream','#fffdf3',.5,.2,.3,coat=.2); ch=mat('ch','#ef476f',.25,0,.2,coat=.8)
                for x,y,z,rr in((-5,-30.4,1,.44),(0,-31,3,.52),(5,-30.4,1,.46),(-2.4,-33.6,1,.42),(2.6,-33.8,1,.42),(0,-36,1,.3)): ball(HQ(x-1.9,y,z),rr,cr)
                limbtube([HQ(4.4,-30,8),HQ(5.4,-27,10.4),HQ(5.6,-24.6,10.4)],[.3,.2,.17],cr); ball(HQ(-1.6,-39.6,1),.24,ch)
                for L in r.g.values():
                    for o in L: o.hide_render=True
                b=(34,-18,66,10)
            else: b=(20,-20,80,46) if part=='head' else (30,36,70,82)
            M.cam(*b,ppu); n=f'folk.{k}.{part}'; render(OUT+n+'.png'); clean(OUT+n+'.png'); box[n]=b
        for part in(('head','body','cream') if k=='mayor' else('head','body')): go(part)
        if '--ref' in sys.argv:      # whole bust to judge it
            reset(spp); lights(1,(0,0,6)); r=M.Rig(HD[k]); r.pose(0); r.color(dict(mayor=4,granny=2,baker=1,tilly=5,rollo=0,lou=3)[k]); Q=build(k,r)
            eye=mat('ey','#1d1416',.12,0,0,coat=1)
            for q in(-1,1): ball(HQ(q*4.4,1.6,17.7),(.21,.12,.27),eye)
            M.cam(20,-20,80,84,5); render(f'/home/user/skyv/art/folk/ref_{k}.png')
        d=json.load(open(p)) if os.path.exists(p) else {}; d.update(box); json.dump(d,open(p,'w'))
if __name__=='__main__':
    a=[x for x in sys.argv[1:] if x[:2]!='--']; main(list(HD) if a[0]=='all' else a[0].split(','),float(a[1]) if len(a)>1 else 4,int(a[2]) if len(a)>2 else 28)

import sys; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
import json,os
O='/home/user/skyv/art/out/look/'; os.makedirs(O,exist_ok=True)
s=reset(int(os.environ.get('N',32))); lights(.86,(-1.8,0,5.8)); 
g=mat('g','#fff6ea',rough=.55,sheen=.3,sss=.18); o=mat('o','#ffab2e',rough=.5,sheen=.3,coat=.3); p=mat('p','#8a4bd6',rough=.6)
P=lambda x,y,d=0:W(x,y,d)
parts=[]
def finger(pts,r):
    parts.append(tube([P(*q) for q in pts],r,g)); parts.append(ball(P(*pts[0]),r[0],g)); parts.append(ball(P(*pts[-1]),r[-1],g))
finger([(23,14.4,4),(23,26,4),(23.6,38,3),(26,52,0)],[.66,.7,.74,.78])
finger([(36.5,37.5,7),(37,45,8),(37,54,2)],[.62,.66,.6]); finger([(47,39.5,6),(47.4,47,7),(46,55,1)],[.59,.62,.6]); finger([(56,44,4),(56,50,5),(52,57,0)],[.53,.57,.6])
finger([(9.6,45.5,5),(13.5,53,6),(24,62,2)],[.54,.63,.8])
parts.append(ball(P(36.5,56.5,0),(1.85,.95,1.35),g))
bpy.ops.object.select_all(action='DESELECT')
for q in parts: q.select_set(True)
bpy.context.view_layer.objects.active=parts[-1]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
h=bpy.context.object; r=h.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.045; m=h.modifiers.new('s','SMOOTH'); m.iterations=int(os.environ.get('SM',16)); m.factor=.5
r.use_smooth_shade=True
loft([(35,66,11,8,0),(35,67.5,16.5,10.5,0),(35,72,17.5,11,0),(35,77,17,11,0),(35,78.5,12,8,0)],o)
for x in (27,35,43): ball(P(x,72.3,10.2 if x==35 else 9.2),.16,mat('d','#fff3d8'))
camera(-6,-6,70,90,6); render(O+'look.hand.png')
json.dump({'look.hand':[-6,-6,70,90]},open(O+'boxes.json','w'))

from PIL import Image,ImageFilter
i=Image.open(O+'look.hand.png').convert('RGBA'); a=i.getchannel('A')
def halo(col,blur,off,k,grow=0):
    m=a.filter(ImageFilter.MaxFilter(grow)) if grow else a
    m=m.filter(ImageFilter.GaussianBlur(blur)); z=Image.new('L',i.size); z.paste(m,off); l=Image.new('RGBA',i.size,col+(0,)); l.putalpha(z.point(lambda v:int(v*k))); return l
x=Image.alpha_composite(halo((74,36,84),5,(0,3),.62,9),Image.new('RGBA',i.size)); x=Image.alpha_composite(halo((60,28,70),12,(6,14),.34),x); x=Image.alpha_composite(x,i); x.save(O+'look.hand.png')

import sys; sys.path[:0]=['/home/user/skyv/art/lib','/home/user/skyv/art/rig']
from studio import *; import model as M; import numpy as np
from shots import grade,start
from PIL import Image
s=start(48); r=M.Rig('bear'); r.show()
for L in r.g.values():
    for o in L: o.hide_render=True
for ci in (0,1,3):
    r.color(ci)
    for i in range(6):
        a=i*math.pi/6; x=20+30*(i%3); y=30+40*(i//3); d=(math.cos(a)*11,math.sin(a)*11)
        r.addBody(M.limbtube([W(x-d[0],y-d[1]),W(x,y),W(x+d[0],y+d[1])],[.57,.57,.57],r.F))
    bpy.context.view_layer.update(); M.cam(0,0,100,100,6); p='/home/user/skyv/art/rig/t/arm%d.png'%ci; render(p); grade(p)
    im=np.asarray(Image.open(p)).astype(int)
    # horizontal tube at y=30 (vertical profile) and vertical tube at x=20,y=70
    print(COLS[ci],M.hx(COLS[ci])); print('horiz', [tuple(im[int((30+k)*6),20*6][:3]) for k in (-5.3,-4,-2.5,-1,0,1,2.5,4,5.3)])
    print('vert', [tuple(im[70*6,int((20+k)*6)][:3]) for k in (-5.3,-4,-2.5,-1,0,1,2.5,4,5.3)])

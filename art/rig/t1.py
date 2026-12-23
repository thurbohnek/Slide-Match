import sys,time; sys.path[:0]=['/home/user/skyv/art/lib','/home/user/skyv/art/rig']
from studio import *; import model as M
from PIL import Image
out='/home/user/skyv/art/rig/t/'; S=Image.new('RGBA',(5*170,6*250),(60,46,80,255))
for j,h in enumerate(['bear','bunny','cat','frog','dino','unicorn']):
    s=reset(24); s.render.use_persistent_data=True; lights(1,(0,0,5)); r=M.Rig(h); r.color(j); r.skin(j%5,(j*3+1)%5); M.cam(16,-10,84,90,2.5)
    for i,a in enumerate([0,45,90,180,270]):
        t=time.time(); r.pose(a); r.show('head','horn','face','hair','cheek','body','string'); render(out+'x.png'); im=Image.open(out+'x.png'); S.alpha_composite(im,(i*170,j*250)); print(h,a,round(time.time()-t,1),flush=True)
S.save(out+'t1.png')

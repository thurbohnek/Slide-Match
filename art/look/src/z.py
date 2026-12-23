import sys; sys.path.insert(0,'/home/user/skyv/art/lib')
from studio import *
import json
from PIL import Image,ImageFilter
O='/home/user/skyv/art/out/look/'; reset(32); lights(.8,(0,0,5)); m=mat('z','#4a62ee',rough=.4,sheen=.2,coat=.4)
q=[W(41,41,0),W(59,41,0),W(41,59,0),W(59,59,0)]
for a,b in ((0,1),(1,2),(2,3)): tube([q[a],q[a].lerp(q[b],.33),q[a].lerp(q[b],.66),q[b]],.34,m)
for p in q: ball(p,.34,m)
camera(30,30,70,70,6); render(O+'look.z.png')
i=Image.open(O+'look.z.png').convert('RGBA'); a=i.getchannel('A').filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(1.6))
h=Image.new('RGBA',i.size,(255,255,255,0)); h.putalpha(a); s=Image.new('RGBA',i.size,(50,30,80,0)); s.putalpha(a.filter(ImageFilter.GaussianBlur(5)).point(lambda v:int(v*.35)))
Image.alpha_composite(Image.alpha_composite(s,h),i).save(O+'look.z.png')
B=json.load(open(O+'boxes.json')); B['look.z']=[-20,-20,20,20]; json.dump(B,open(O+'boxes.json','w'))

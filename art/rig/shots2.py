"""blend.sh shots2.py HOOD[:head|:body] ...  – renders every angle in blue and only two angles in all 7 colours; recolor.py learns
the colour change (per material and shade) from those pairs and makes the rest. 4x fewer renders."""
import sys; sys.path[:0]=['/home/user/skyv/art/rig']
from shots import *
REF=3; TRAIN=(0,157.5)
for arg in sys.argv[1:]:
    h,_,only=arg.partition(':'); s=start(24); r=M.Rig(h)
    for what in ([only] if only else ['head','body']):
        r.hide('body','string',on=what=='head')
        o=Out('h'+h,what)
        for a in ANG:
            r.pose(a); k=.86 if what=='body' else 1; r.head.scale=(k,)*3; r.head.location.z=7.1*(1-k); p=4 if a==0 else 2.6
            r.show(*(['head'] if what=='head' else ['body','string']))
            for ci in (range(7) if a in (TRAIN if h=='bear' else (0,)) else [REF]):
                r.color(ci); o.shot(f'{what[0]}.{ci}.{tag(a)}',(22,-6,78,50) if what=='head' else (26,34,74,82),p)
            if h=='unicorn' and what=='head': r.show('horn'); r.holdout('head'); r.color(1); o.shot(f'horn.{tag(a)}',(30,-6,70,34),p)
    print('DONE',arg,flush=True)

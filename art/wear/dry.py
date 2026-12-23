"""builds every item without rendering: finds mistakes early"""
import sys,traceback; sys.path.insert(0,'/home/user/skyv/art/wear')
import w
for m in('sp','sx','sr','so'):
    w.ITEMS.clear(); __import__(m)
    # importing so/sr/sx pulls in the others first and clears; ITEMS now holds this pack only
    for n,(fn,*_) in list(w.ITEMS.items()):
        try: w._m.clear(); w.reset(1); fn()
        except Exception: print('BAD',m,n); traceback.print_exc(limit=-2)
print('DRY OK')

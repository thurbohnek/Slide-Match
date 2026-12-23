"""Takes sprites from todo.txt (top first) for at most ~3.5 minutes. A sprite that fails is written to logs/fail.txt."""
import sys,time,fcntl,traceback,os
T0=time.time(); os.chdir('/home/user/skyv/art/town'); sys.path.insert(0,'.')
D={}
import t1; D.update(t1.S)
import t2; D.update(t2.S)
import importlib; import t3; D.update(t3.S)
import ground; D.update(ground.S)
def claim():
    with open('todo.lock','w') as L:
        fcntl.flock(L,fcntl.LOCK_EX); q=open('todo.txt').read().split()
        if not q: return None
        open('todo.txt','w').write('\n'.join(q[1:])); return q[0]
while time.time()-T0<195:
    n=claim()
    if not n: break
    try: t1.run(D,(['-pd'] if n in('ground','hills') else [])+[n])
    except Exception: open('logs/fail.txt','a').write(n+'\n'+traceback.format_exc()+'\n')

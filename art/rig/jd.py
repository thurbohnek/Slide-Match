import json,sys,collections
A=collections.defaultdict(lambda:collections.defaultdict(list));F=collections.defaultdict(list)
for l in open(sys.argv[1]):
    d=json.loads(l);F[d['port']].append(d['F'])
    for k,(n,v) in d['S'].items():A[d['port']][k].append((n,v))
a,b=sys.argv[2:4];r=[]
for k in set(A[a])|set(A[b]):
    f=lambda p:[sum(x[i] for x in A[p][k])/len(F[p]) for i in(0,1)]
    x,y=f(a),f(b);r.append((y[1]-x[1],k,x,y))
print({p:F[p] for p in F})
for d,k,x,y in sorted(r,key=lambda t:-abs(t[0]))[:18]:print('%+.0f %s  %d/%.0f -> %d/%.0f'%(d,k,*x,*y))

# puts tune1.jsonl / tune2.jsonl into levels.js (only stops above 60 that are not there yet). python3 apply.py
import json,re,os
p='/home/user/skyv/game/js/levels.js'
for road,name in((1,'TOUR_TUNE'),(2,'TOUR_TUNE_ALT')):
    f=f'tune{road}.jsonl'
    if not os.path.exists(f):continue
    s=open(p,encoding='utf8').read();m=re.search(r'export const '+name+r' = \{.*?\};',s);assert m
    t=m.group(0);add='';used=[]
    for l in open(f):
        x=json.loads(l);n=x['n'];tu=x['tune'];rounds=int(x['sh'].split('/')[-1])
        if n<=60 or re.search(r'[ {]%d: \['%n,t):continue
        if x['p3']<.1:
            if tu[2][1]+1>rounds-2:print('skip',n);continue
            tu[2]=[min(rounds-1,tu[2][1]+2),tu[2][1]+1]
        out='['+', '.join('undefined' if v is None else json.dumps(v) for v in tu)+']'
        add+=f', {n}: {out}';used.append(n)
    s=s.replace(t,t[:-2].rstrip()+add+' };');open(p,'w',encoding='utf8').write(s);print(name,used)

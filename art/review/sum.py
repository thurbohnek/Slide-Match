import json
for f in('tune1.jsonl','tune2.jsonl'):
    X=[json.loads(l) for l in open(f)]
    print(f,len(X),'max off target',round(max(abs(x['h']-x['target']) for x in X),3),'range',min(x['h'] for x in X),max(x['h'] for x in X))
    for x in X:
        if abs(x['h']-x['target'])>.12 or x['g']<.8 or not .1<=x['p3']<=.6 or x.get('eased',1)<1:print(x['n'],x['main'],x['sh'],x.get('tw'),'t',x['target'],'h',round(x['h'],2),'e',x.get('eased'),'g',x['g'],'p3',x['p3'],x['tune'])
for f in('s121.jsonl','s121b.jsonl'):
    X=[json.loads(l) for l in open(f)]
    for fest in(False,True):
        Y=[x for x in X if x['f']==fest]
        if Y:print(f,'fest',fest,len(Y),'mean h',round(sum(x['h'] for x in Y)/len(Y),2),'g',round(sum(x['g'] for x in Y)/len(Y),2),'s3',round(sum(x['s3'] for x in Y)/len(Y),2))
    for x in X:
        if x['h']<.5 or x['g']<.75 or x['h']>.96: print(' ',x['n'],x['main'],x.get('tw'),x['sh'],x['h'],x['g'],x['s3'])

import sys,json,glob
for p in sys.argv[1:]:
    d='/home/user/skyv/art/out/'+p+'/'; B={}
    for f in sorted(glob.glob(d+'boxes_*.json')): B.update(json.load(open(f)))
    json.dump(B,open(d+'boxes.json','w')); print(p,len(B))

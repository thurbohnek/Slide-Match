import re
def rd(f):
  d={};n=None
  for l in open(f):
    m=re.match(r'^([\w+]+) \{',l)
    if m:n=m[1]
    m=re.search(r'events (.*?) \| end (\d+) \| snd (.*)',l)
    if m:d[n]=(int(m[2]),[(int(a),b) for a,b in re.findall(r'(\d+)([a-z]\w*)',m[3])])
  return d
import sys
o=rd('p4old.txt');w=rd('p4new.txt')
for k in w:
  if k not in o:print(k,'no old');continue
  A=[x for x in o[k][1]];B=[x for x in w[k][1] if x[1]!='chime']
  same=[b for _,b in A]==[b for _,b in B];d=[y[0]-x[0] for x,y in zip(A,B)]
  print(k,'end',o[k][0],w[k][0],'same order',same,'diff ms',(min(d),max(d)) if same else (A[:14],B[:14]))

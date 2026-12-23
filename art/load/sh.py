import sys;from PIL import Image
names=sys.argv[2:];S=['home','map','wardrobe','town','photo','level','mid','play']
W=Image.new('RGB',(8*230,len(names)*435))
for j,n in enumerate(names):
    for i,s in enumerate(S):
        try:W.paste(Image.open(f'r/{n}-{s}.jpg').resize((225,427)),(i*230,j*435))
        except Exception:pass
W.save(sys.argv[1])

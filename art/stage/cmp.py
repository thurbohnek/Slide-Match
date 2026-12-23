from PIL import Image,ImageDraw
import math
D='shots/'; L=Image.open('../look/APPROVED.png').convert('RGBA'); k=1.7/4.5
F=[L.crop((i*180,0,i*180+182,495)).resize((round(182*k),round(495*k)),Image.LANCZOS) for i in range(6)]
V=['plum','cocoa','dusk','slate','sand','sage','lilac','cream']
S=Image.new('RGB',(4*516,2*350),'#f3ebe2')
def ok(rgb):
    r,g,b=[(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in (v/255 for v in rgb)]
    l=(.4122*r+.5363*g+.0515*b)**(1/3);m=(.2119*r+.6807*g+.1074*b)**(1/3);s=(.0883*r+.2817*g+.63*b)**(1/3)
    return (.2105*l+.7936*m-.0041*s,1.978*l-2.4286*m+.4506*s,.0259*l+.7828*m-.8087*s)
hx=lambda h:tuple(int(h[i:i+2],16) for i in(1,3,5)); d=lambda a,b:math.dist(ok(a),ok(b)); lum=lambda c:.2126*((c[0]/255)**2.2)+.7152*((c[1]/255)**2.2)+.0722*((c[2]/255)**2.2)
C={'red':'#ef476f','yel':'#ffc43d','grn':'#1fc98e','blu':'#48b7f8','pur':'#9a5cf0','org':'#ff8a4c','dkpurple':'#6f42ad','dkgrn':'#169166','darkskin':'#5f3c28','light':'#f6d3b3','shoe':'#f6f2ea'}
for n,v in enumerate(V):
    im=Image.open(f'{D}fl-{v}.png').convert('RGBA'); c=im.getpixel((85,20))[:3]
    print(v,'#%02x%02x%02x'%c,' '.join(f'{a}:{d(c,hx(h)):.2f}/{(max(lum(c),lum(hx(h)))+.05)/(min(lum(c),lum(hx(h)))+.05):.1f}' for a,h in C.items()))
    for i,f in enumerate(F): im.alpha_composite(f,(i%3*170+51,i//3*170-3 if i//3 else 0))
    S.paste(im.convert('RGB'),(n%4*516,n//4*350))
S.save(D+'cmp.png')
g=S.convert('L').convert('RGB').resize((1032,350)); g.save(D+'cmpg.png')

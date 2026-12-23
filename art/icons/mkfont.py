import sys,re,base64,io; sys.path.insert(0,'/home/user/skyv/art/icons/pylib')
from fontTools.ttLib import TTFont; from fontTools.varLib import instancer
t=open('/home/user/skyv/game/css/font.css').read(); i=t.index('font-weight:500 800'); b=re.search(r'base64,([A-Za-z0-9+/=]+)',t[i:]).group(1)
f=TTFont(io.BytesIO(base64.b64decode(b))); f=instancer.instantiateVariableFont(f,{'wght':800}); f.flavor=None; f.save('/home/user/skyv/art/icons/baloo800.ttf'); print('ok',len(f.getGlyphOrder()))

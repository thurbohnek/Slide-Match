import re,base64,io
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont as iv
s=open('/home/user/skyv/game/css/font.css').read()
for i,b in enumerate(re.findall(r'base64,([A-Za-z0-9+/=]+)',s)):
    f=TTFont(io.BytesIO(base64.b64decode(b))); f.flavor=None; print(i,'fvar' in f,len(f.getBestCmap()),65 in f.getBestCmap())
    if 'fvar' in f and 65 in f.getBestCmap(): f=iv(f,{'wght':800})
    if 65 in f.getBestCmap(): f.save('/home/user/skyv/art/scenes/baloo.ttf')

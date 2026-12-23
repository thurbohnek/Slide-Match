# font.py in.woff2 chars.txt out.woff2 : subset; prints the metrics of a stand-in (system font) of the same size, so that nothing jumps
import sys, json
from fontTools import subset
from fontTools.ttLib import TTFont
src, chars, out = sys.argv[1:4]
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'mark', 'ccmp', 'locl']; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; o.notdef_outline = True
f = subset.load_font(src, o); s = subset.Subsetter(o); s.populate(text=open(chars, encoding='utf8').read()); s.subset(f); subset.save_font(f, out, o)
t = TTFont(out); u = t['head'].unitsPerEm; h = t['hhea']; cm = t.getBestCmap(); hm = t['hmtx']
# average width of ordinary text, against Roboto/Arial (known advance widths per 1000)
W = dict(zip('abcdefghijklmnopqrstuvwxyz ', [556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,278]))
F = dict(zip('etaoinshrdlucmfwypvbgk ', [12.7,9.1,8.2,7.5,7,6.7,6.3,6.1,6,4.3,4,2.8,2.8,2.4,2.2,2.4,2,1.9,1,1.5,2,.8,18]))
a = sum(hm[cm[ord(c)]][0] / u * w for c, w in F.items()); b = sum(W[c] / 1000 * w for c, w in F.items()); k = a / b * 1.04  # drawn 700-800 most of the time: a little wider
pc = lambda x: f'{x * 100:.1f}%'
def face(weight, names, k): return f'@font-face{{font-family:"Baloo F";font-weight:{weight};src:{",".join(f'local("{n}")' for n in names)};size-adjust:{pc(k)};ascent-override:{pc(h.ascent / u / k)};descent-override:{pc(-h.descent / u / k)};line-gap-override:{pc(h.lineGap / u / k)}}}'
R = ['Roboto', 'Helvetica Neue', 'Arial', 'Liberation Sans']
print(json.dumps({'fallback': face('400 599', R, k / 1.04) + face('600 900', ['Roboto Bold', 'HelveticaNeue-Bold', 'Arial Bold', 'Liberation Sans Bold'] + R, k / 1.06)}))

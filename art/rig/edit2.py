p='/home/user/skyv/game/js/figures.js'; s=open(p).read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,('COUNT',s.count(a),a[:90]); s=s.replace(a,b)
rep("import { spr, sprAt, hasSpr, loadPacks, packVersion } from './sprites.js';","import { spr, sprAt, hasSpr, loadPacks, packVersion, needPack, packMisses, onPacks } from './sprites.js';")
rep("export const figReady=hood=>hasSpr('rig.hand.0')&&hasSpr('h'+(hood||'bear')+'.b.0.0')&&hasSpr('h'+(hood||'bear')+'.h.0.0');","""const HIDS=new Set(HOODS.map(h=>h.id));
export const figReady=hood=>{const h=HIDS.has(hood)?hood:'bear';const a=needPack('rig'),b=needPack('h'+h);return a&&b};
// Tegning som mangler en pakke: needPack() henter den, og tegningen pakkes inn i <g data-f3>. Når pakken er lastet,
// tegnes akkurat de figurene på nytt der de står i siden (menyer, by, kort). Brettet (parts) tegner seg selv på nytt.
const late=new Map();let lateId=0;
function live(draw){const m=packMisses(),s=draw();if(packMisses()===m)return s;
  const id=++lateId;late.set(id,draw);if(late.size>1500)late.delete(late.keys().next().value);return `<g data-f3="${id}">${s}</g>`}
if(typeof document!=='undefined')onPacks(()=>{if(!late.size)return;
  for(const el of document.querySelectorAll('[data-f3]')){const id=+el.dataset.f3,d=late.get(id);if(!d)continue;
    try{const m=packMisses(),s=d();el.innerHTML=s;if(packMisses()===m)el.removeAttribute('data-f3')}catch(e){console.error(e)}}
});""")
rep("export function fig(color,pose={},seed=0,look={}){return drawFront(color,pose||{},seed,look||{},look&&look.kind)}","export function fig(color,pose={},seed=0,look={}){return live(()=>drawFront(color,pose||{},seed,look||{},look&&look.kind))}")
rep("export function figSide(color,pose={},seed=0,look={}){return drawSide(color,pose||{},seed,look||{},look&&look.kind)}","export function figSide(color,pose={},seed=0,look={}){return live(()=>drawSide(color,pose||{},seed,look||{},look&&look.kind))}")
rep("return q===0?drawFront(color,pose,seed,look,look.kind):drawTurn(color,pose,seed,look,look.kind,q);","return live(()=>q===0?drawFront(color,pose,seed,look,look.kind):drawTurn(color,pose,seed,look,look.kind,q));")
rep("  if(opts.parts)return tileParts(tile,pose,opts);\n","  if(opts.parts)return tileParts(tile,pose,opts);\n  return live(()=>tileWhole(tile,pose,t,opts));\n}\nfunction tileWhole(tile,pose,t,opts){\n")
open(p,'w').write(s)
p='/home/user/skyv/game/js/sprites.js'; s=open(p).read()
rep("export function loadPack(name) {","""// needPack(name) while drawing: true when it is loaded. If not, it starts loading and counts a miss (packMisses), so the
// caller knows this drawing must be made again when the pack arrives. A failed pack is tried again after 15 s.
const have = new Set(), failed = new Map(); let misses = 0;
export const packMisses = () => misses;
export function needPack(name) {
  if (have.has(name)) return true;
  if (!PACKS[name] || typeof Image === 'undefined') return false;
  if (failed.has(name)) { if (Date.now() - failed.get(name) < 15000) return false; failed.delete(name); }
  misses++; loadPack(name); return false;
}
export function loadPack(name) {""")
rep("      ver++; for","      have.add(name); ver++; for")
rep("img.onerror = () => { ready.delete(name);","img.onerror = () => { ready.delete(name); failed.set(name, Date.now());")
open(p,'w').write(s)
p='/home/user/skyv/game/js/main.js'; s=open(p).read()
rep("\nui.home();\nmusicSettings();","""
// pass 9: figurpakkene (rendrede deler) for hetta som er på – vent litt på dem, men aldri lenge: mangler de, vises de
// tegnede figurene og byttes ut når pakkene er lastet (figures.js: data-f3; brettet: onPacks)
try { await Promise.race([figures.loadFig?.(lookNow().hood), new Promise(r => setTimeout(r, 1200))]); } catch (e) { console.warn(e); }
ui.home();
musicSettings();""")
open(p,'w').write(s)
p='/home/user/skyv/game/js/board.js'; s=open(p).read()
i=s.index("    setLook(l) { baseLook = l"); print(s[i-200:i+200])

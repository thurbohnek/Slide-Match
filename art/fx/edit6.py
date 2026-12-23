p='/home/user/skyv/game/js/fx.js'; s=open(p).read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("  const sheets = new Map(), SHEET_MAX = 64;\n","""  const sheets = new Map(), SHEET_MAX = 64;
  // lyst gulv (lyst tema: krem): hvitt og blekgult forsvinner der. Lys og glimt får mettet farge, og myke ting en svak skygge.
  let day = false;
  const LIGHTS = { glow: 1, sun: 1, beam: 1, twk: 1, ring: 1, star: 1 }, SHADOW = { puff: 1, star: 1, twk: 1, ring: 1, ball: 1, flake: 1 };
  function theme() {
    let d = false;
    try { const t = document.documentElement.dataset.theme; d = t === 'light' || (t !== 'dark' && !window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) {}
    if (d !== day) { day = d; sheets.clear(); }
  }
  const deepC = new Map();
  function deep(c) {
    let q = deepC.get(c); if (q) return q;
    const n = parseInt(c.slice(1), 16), R = n >> 16 & 255, G = n >> 8 & 255, B = n & 255, m = v => clamp(Math.round(255 - (255 - v) * 1.7), 0, 255);
    q = R > 235 && G > 200 ? '#ffab1f' : Math.min(R, G, B) > 90 ? '#' + ((1 << 24) | (m(R) << 16) | (m(G) << 8) | m(B)).toString(16).slice(1) : c;
    deepC.set(c, q); return q;
  }
""")
r("  function sheet(f, color) {\n    const key = f + color, had","  function sheet(f, color) {\n    if (day && LIGHTS[f]) color = deep(color);\n    const key = f + color, had")
r("    const n = TINT[f], rs = [];","    const n = TINT[f] || PLAIN[f], rs = [];")
r("Math.ceil(q.r[2] * k) + 2; h = Math.max(h, Math.ceil(q.r[3] * k)); }","Math.ceil(q.r[2] * k) + 8; h = Math.max(h, Math.ceil(q.r[3] * k) + 8); }")
r("""x, 0, a, e); fr.push([x, 0, a, e, r[4], r[5], r[6], r[7]]); x += a + 2; }""","""x + 4, 4, a, e); const ux = r[6] / a, uy = r[7] / e; fr.push([x, 0, a + 8, e + 8, r[4] - 4 * ux, r[5] - 4 * uy, r[6] + 8 * ux, r[7] + 8 * uy]); x += a + 8; }""")
r("    const s = { cv, fr };","""    if (day && SHADOW[f]) { const o = mk(), c = o.getContext('2d'); c.shadowColor = f === 'puff' || f === 'ball' || f === 'flake' ? '#8a5a4699' : '#7a3c1e80'; c.shadowBlur = 3; c.shadowOffsetY = 1; c.drawImage(cv, 0, 0); cv = o; }
    const s = { cv, fr };""")
r("    if (TINT[f]) { const sh","    if (TINT[f] || (day && SHADOW[f])) { const sh")
r("ctx.fillStyle = f === 'chip' ? '#c98b4b' :","const col = day && LIGHTS[f] ? deep(p.color) : p.color;\n    ctx.fillStyle = f === 'chip' ? '#c98b4b' :")
s=s.replace("f === 'parcel' ? '#d29a5c' : p.color;","f === 'parcel' ? '#d29a5c' : col;").replace("ctx.strokeStyle = p.color; ctx.lineWidth = 7","ctx.strokeStyle = col; ctx.lineWidth = 7")
r("get count() { return parts.length; },","theme, get count() { return parts.length; },")
r("  measure();\n  return {","  measure(); theme();\n  return {")
open(p,'w').write(s)
p='/home/user/skyv/game/js/board.js'; s=open(p).read()
r("    reduced = reducedMotion();\n    try { pets.round(); }","    reduced = reducedMotion(); fx?.theme?.();\n    try { pets.round(); }")
r("      busy = false; boardEl.classList.remove('sb-busy');\n","      fx?.setPace?.(1);\n      busy = false; boardEl.classList.remove('sb-busy');\n")
r("            tempo = ev.level >= 4 ? Math.min(TEMPO_MAX, 1 + TEMPO_STEP * (ev.level - 3)) : 1;","            tempo = ev.level >= 4 ? Math.min(TEMPO_MAX, 1 + TEMPO_STEP * (ev.level - 3)) : 1;\n            fx?.setPace?.(Math.sqrt(Math.max(tempo, 1) * fastTempo * userTempo));   // partiklene følger tempoet et stykke på vei")
open(p,'w').write(s)

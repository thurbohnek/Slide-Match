p='/home/user/skyv/game/js/board.js'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:90]); s=s.replace(a,b)
r("    confetti: (x, y, cols, n, o) => { if (fx && fx.confetti) { const [a, b] = fxPt(x, y); fx.confetti(a, b, cols, n, o); } },\n","""    // pass 9: alt under er i ruteenheter (størrelser, radier, høyder), så effektene passer på 5×5 og 9×9
    on: (name, x, y, ...rest) => { if (fx && fx[name]) { const [a, b] = fxPt(x, y); fx[name](a, b, ...rest); } },
    ring: (x, y, col, R, o) => FX.on('ring', x, y, col, { ...o, radius: R * cellPx() }),
    puff: (x, y, col, n, o = {}) => FX.on('puff', x, y, col, { ...o, n, size: (o.size ?? .5) * cellPx() }),
    stars: (x, y, cols, n, o = {}) => FX.on('stars', x, y, cols, n, { ...o, size: (o.size ?? .5) * cellPx() }),
    glint: (x, y, col, o = {}) => FX.on('glint', x, y, col, { ...o, size: (o.size ?? .4) * cellPx() }),
    beam: (x, y, w, h, col, o) => FX.on('beam', x, y, w * cellPx(), h * cellPx(), col, o),
    gather: (x, y, cols, n, R, ms) => FX.on('gather', x, y, cols, n, { ms: fxMs(ms), radius: R * cellPx() / fxUnit() }),
    fly: (f, x0, y0, x1, y1, ms, o = {}) => { if (fx && fx.fly) { const [a, b] = fxPt(x0, y0), [c, d] = fxPt(x1, y1); fx.fly(f, a, b, c, d, fxMs(ms), { ...o, size: (o.size ?? .55) * cellPx(), arc: (o.arc ?? .8) * cellPx() / fxUnit() }); } },
    rise: (f, x, y, n, o = {}) => FX.on('rise', f, x, y, n, o),
    pebbles: (x, y, n) => FX.on('pebbles', x, y, n),
""")
s=s.replace("rise: (f, x, y, n, o = {}) => FX.on('rise', f, x, y, n, o),","rise: (f, x, y, n, o = {}) => { if (fx && fx.rise) { const [a, b] = fxPt(x, y); fx.rise(f, a, b, n, { ...o, size: (o.size ?? .42) * cellPx() }); } },")
r("  const FX = {\n","""  const cellPx = () => boardW() / N, fxUnit = () => Math.max(120, boardW()) / 400;
  // effektene som skal treffe noe på brettet, følger brettets tempo (Fast playback, kaskader); fx tar sakte film selv
  const fxMs = ms => { const s = fx && fx.timeScale ? +fx.timeScale() || 1 : 1; return DUR(ms) * (reduced ? 1 : s) / Math.max(.1, speed()); };
  const FX = {
""")
# cheer: anticipation -> hit
r("      s.y = r - h;\n      o.by = (h > 0.01 ? -2.5 : 0) + crouch;","""      s.y = r - h;
      // skvis i satsen, strekk i avsettet, en myk skvis når de lander (rundt føttene)
      if (!reduced) { const q = local < 95 ? -smooth(local / 95) : local < 170 ? lerp(-1, 1, smooth((local - 95) / 75)) : local < 270 ? 1 - smooth((local - 170) / 100) : local < 300 ? -.45 : local < 360 ? .5 : local < 440 ? 0 : -.35 * (1 - (local - 440) / 25); s.qx = 1 - .06 * q; s.qy = 1 + .085 * q; }
      o.by = (h > 0.01 ? -2.5 : 0) + crouch;""")
# hopOut
r("""        const u = smooth(k / .17);
        o.by = u * 5; o.LH = lerpP(L0, [31, 76], u); o.RH = lerpP(R0, [69, 76], u);""","""        const u = smooth(k / .17);
        s.qx = 1 + .11 * u; s.qy = 1 - .15 * u;
        o.by = u * 4; o.LH = lerpP(L0, [31, 76], u); o.RH = lerpP(R0, [69, 76], u);""")
r("""        s.rot = dirx * 11 * q; s.sc = 1 - .14 * q; s.op = 1 - smooth((q - .08) / .42);
        const u = smooth(q / .25);
        o.by = lerp(5, -3, u);""","""        s.rot = dirx * 11 * q; s.sc = 1 - .2 * q; s.op = 1 - smooth((q - .14) / .42);
        { const st = q < .12 ? lerp(-1, 1, smooth(q / .12)) : 1 - smooth((q - .12) / .4); s.qx = 1 - .09 * st; s.qy = 1 + .14 * st; }
        const u = smooth(q / .25);
        o.by = lerp(4, -3, u);""")
r("""        o.LF = [46, 96]; o.RF = [54, 96]; o.shadow = false;
      }
      return [svgOf(s.tile, o, 0, 1, o2.raw)];
    }, { delay, kill: true, cues: [{ at: D * .17, fn: () => { FX.burst(c + .5, r + .96, col, { n: 6, radius: 16, power: .7 }); } }] });""","""        o.LF = [46, 96]; o.RF = [54, 96]; o.shadow = false;
      }
      return [svgOf(s.tile, o, 0, 1, o2.raw)];
    }, { delay, kill: true, cues: [
      { at: D * .17, fn: () => FX.puff(c + .5, r + .92, '#fff7ea', 3, { size: .38, power: .8, spread: 200 }) },
      // figuren er borte: en stjerne i dens egen farge (og av og til et hjerte) blir igjen og stiger videre – «takk for hjelpen!»
      { at: D * .5, fn: () => { if (o2.hammer) return; const x = c + .5 + dirx * .12; FX.stars(x, r - .02, [col], 1, { angle: dirx * 20, spread: 30, power: .75, size: .5, g: 200, life: .6 }); if (sp.id % 4 === 0) FX.rise('heart', x, r - .05, 1, { size: .36, life: .7 }); else FX.glint(x + (sp.id % 2 ? .22 : -.22), r + .1, '#fff6c2', { size: .34 }); } }] });""")
# match hit
r("""    for (const g of ctx.groups) for (const [r, c] of g.cells) { const sp = spriteAt(r, c); if (sp) cheer(sp, r, c, reach.get(r * N + c)); }
""","""    for (const g of ctx.groups) for (const [r, c] of g.cells) { const sp = spriteAt(r, c); if (sp) cheer(sp, r, c, reach.get(r * N + c)); }
    // smellet: akkurat når de hopper (95 ms etter satsen) lyser gruppen opp, et glimt løper fra figur til figur, og en ring
    // går ut fra midten. Ringen og stjernene vokser med kaskaden, så lange kaskader bygger seg opp – feltet er alltid synlig.
    const lv = Math.min(6, ctx.casc || 1);
    later(DUR(95), () => {
      hints.classList.remove('sb-hit'); if (!reduced) { void hints.offsetWidth; hints.classList.add('sb-hit'); }
      A_().chime?.(lv, total);
      ctx.groups.forEach((g, gi) => {
        const col = COLS[g.color] || HONEY, [x, y] = g.ctr, R = Math.max(...g.cells.map(([r, c]) => Math.hypot(c + .5 - x, r + .5 - y))) + .55;
        if (gi < 3) FX.ring(x, y, col, R * (1.15 + lv * .1), { op: .7, life: .4 });
        [...g.cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]).forEach(([r, c], i) => FX.glint(c + .5 + (i % 2 ? .27 : -.27), r + .1, i % 2 ? '#fff6c2' : lightHex(col), { size: .4, delay: i * .035 }));
        if (lv >= 2 || g.cells.length >= 5) FX.stars(x, y, [col, '#ffd36e'], Math.min(14, g.cells.length + lv * 2 - 2), { power: .75 + lv * .09, size: .42 });
      });
    });
    if (lv >= 2) setHeat(lv);
""")
r("    if (ctx.slow) { const all = ev.groups.flatMap(g => g.cells); const [x, y] = centroid(all); setZoom(1.035, x, y); }","    if (ctx.casc >= 2) { const all = ev.groups.flatMap(g => g.cells); const [x, y] = centroid(all); setZoom(1 + Math.min(.04, .012 * (ctx.casc - 1) + (ctx.slow ? .015 : 0)), x, y); }")
r("later(DUR(120), () => FX.float(big.ctr[0], big.ctr[1] - .1, `+${sum}` + (tags ? `<small>${tags}</small>` : ''), { score: true }));","later(DUR(120), () => FX.float(big.ctr[0], big.ctr[1] - .1, `+${sum}` + (tags ? `<small>${tags}</small>` : ''), { score: true, col: COLS[big.color], big: 1 + Math.min(.5, (lv - 1) * .07 + Math.max(0, total - 4) * .02) }));")
r("const lightTone = c =>","const lightHex = c => { const n = parseInt(c.slice(1), 16), m = v => Math.round(v + (255 - v) * .5); return '#' + ((1 << 24) | (m(n >> 16) << 16) | (m(n >> 8 & 255) << 8) | m(n & 255)).toString(16).slice(1); };\nconst lightTone = c =>")
# heat
r("  function clearGlow() {","""  // kaskadevarme: et gyllent lys fra kanten av brettet som blir sterkere for hvert ledd (bare gjennomsiktighet endres)
  let heatEl = null;
  function setHeat(lv) {
    if (reduced) return;
    if (!heatEl) { if (!lv) return; heatEl = document.createElement('div'); heatEl.className = 'sb-heat'; glowL.appendChild(heatEl); void heatEl.offsetWidth; }
    heatEl.style.opacity = lv ? Math.min(1, .22 + (lv - 2) * .2).toFixed(2) : '0';
  }
  function clearGlow() {""")
r(".sb-marks.sb-hide{opacity:0}\n",""".sb-marks.sb-hide{opacity:0}
.sb-heat{position:absolute;inset:0;opacity:0;transition:opacity .35s ease-out;background:radial-gradient(circle at 50% 50%,#ffb84d00 48%,#ffb84d66 82%,#ffd36ecc 105%)}
.sb-hints.sb-hit .sb-halo{animation:sb-hit .42s ease-out both}
@keyframes sb-hit{0%{opacity:.34}18%{opacity:.95}100%{opacity:.3}}
""")
r("    mood = null; matchA = null; poseDirty = true;\n    const w = N / 2;","    mood = null; matchA = null; poseDirty = true; setHeat(0);\n    const w = N / 2;")
r("      saveSeen();\n      clearGlow();","      saveSeen();\n      clearGlow(); setHeat(0); settle = null; hints.classList.remove('sb-hit');")
# landing
r("    const sq = reduced ? 0 : kind === 'hop' ? 1 : .8;","    const sq = reduced ? 0 : (kind === 'hop' ? 1.25 : 1) * (pw || 1);")
r("function land(sp, kind, r, c, newcomer) {","function land(sp, kind, r, c, newcomer, pw) {")
r("s.qx = 1 + .07 * w * sq; s.qy = 1 - .1 * w * sq;","s.qx = 1 + .08 * w * sq; s.qy = 1 - .11 * w * sq;")
r("    const L0 = kind === 'rope' ? ROPE_POSE.LH","    if (kind === 'rope' || pw) FX.puff(c + .5, r + .93, '#fff7ea', pw ? 2 : 1, { size: .3, power: .6, spread: 180 });\n    const L0 = kind === 'rope' ? ROPE_POSE.LH")
r("land(s2, 'hop', r, c, false); } });","land(s2, 'hop', r, c, false, r === N - 1 || (r + c) % 3 === 0 ? 1.35 : 1.3); } });")
r("          s2.x = c; s2.y = r - h * (1 - e);\n","          s2.x = c; s2.y = r - h * (1 - e); s2.qx = 1 - .07 * k; s2.qy = 1 + .11 * k;     // strekkes i fallet, skvises når den lander\n")
# slide: inertia + settle
r("      sp.rot = 0; sp.sc = 1 + (sp.hopS || 0); sp.z = 200;\n","      sp.rot = 0; sp.sc = 1 + (sp.hopS || 0); sp.z = 200;\n      if (!reduced) { sp.qx = d.axis === 'row' ? 1 : 1 - .5 * d.sq; sp.qy = d.axis === 'row' ? 1 - .35 * d.sq : 1 + d.sq; sp.lean = d.axis === 'row' ? -d.lag * 7 : 0; }\n")
r("    const mw = smooth(d.mw);                      // myk start og stopp på klatrebevegelsen\n","""    const mw = smooth(d.mw);                      // myk start og stopp på klatrebevegelsen
    // tyngde i skyvet: raden henger litt etter fingeren (lener seg bakover), kolonnen strekkes; jevnes ut, så det aldri rykker
    { const v = ddt > 0 ? (d.off - (d.offP ?? d.off)) / ddt * 1000 : 0; d.offP = d.off; const kk = 1 - Math.exp(-ddt / 60);
      d.lag = (d.lag || 0) + (clamp(v / 9, -1, 1) - (d.lag || 0)) * kk; d.sq = Math.abs(d.lag) * .09; }
""")
r("    const steps = d.snap.to;\n    for (const sp of d.sprites) if (sp.ghost)","    const steps = d.snap.to;\n    if (steps && !reduced) settle = { axis: d.axis, idx: d.idx, dir: Math.sign(d.snap.to - d.snap.from) || Math.sign(steps), t0: T, pw: clamp(.7 + Math.abs(steps) * .15, .8, 1.3) };\n    for (const sp of d.sprites) if (sp.ghost)")
r("  function reactFlinch(sp, o, ex) {\n","""  // skyvet lander: linja skvises og strekkes som en bølge i fartsretningen; naboene får så vidt et dytt
  let settle = null;
  function reactSettle(sp, ex) {
    const q = settle, row = q.axis === 'row', a = row ? sp.y : sp.x, b = row ? sp.x : sp.y, off = Math.abs(a - q.idx);
    if (off > 1.01 || sp.tile.snowman) return;
    const local = T - q.t0 - (q.dir > 0 ? N - 1 - b : b) * 14; if (local <= 0 || local > 330) return;
    const u = local / 330, w = Math.sin(u * TAU * 1.25) * Math.pow(1 - u, 1.6) * q.pw * (off > .5 ? .22 : 1);
    if (row) { ex.lean += q.dir * 6 * w; ex.qy *= 1 - .1 * Math.abs(w); ex.qx *= 1 + .07 * Math.abs(w); }
    else { ex.qy *= 1 - .15 * w; ex.qx *= 1 + .1 * w; }
  }
  function reactFlinch(sp, o, ex) {
""")
r("    if (flinches.length) reactFlinch(sp, o, ex);\n","    if (flinches.length) reactFlinch(sp, o, ex);\n    if (settle) reactSettle(sp, ex);\n")
r("    const calm = !busy && !dragOn && !picking && !cheerAll && !flinches.length && !watch && !reduced;","    const calm = !busy && !dragOn && !picking && !cheerAll && !flinches.length && !settle && !watch && !reduced;")
r("    if (cheerAll && T - cheerAll.t0 > 1800) cheerAll = null;\n","    if (cheerAll && T - cheerAll.t0 > 1800) cheerAll = null;\n    if (settle && T - settle.t0 > 520) settle = null;\n")
r("!cheerAll && !flinches.length && !watch && !glow","!cheerAll && !flinches.length && !settle && !watch && !glow")
open(p,'w').write(s)

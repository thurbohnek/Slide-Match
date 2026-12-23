p='/home/user/skyv/game/js/fx.js'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:90]); s=s.replace(a,b)
r("    el.style.opacity = '0';\n    const t = addText(el, x, y, 'float'","    if (opts.col) { el.classList.add('fx-score'); el.style.setProperty('--c', opts.col); if (opts.big) el.style.fontSize = `calc(clamp(20px,6.4cqw,33px) * ${(+opts.big).toFixed(2)})`; }\n    el.style.opacity = '0';\n    const t = addText(el, x, y, 'float'")
r(".fx-float small{",""".fx-score{font-weight:900;letter-spacing:-.01em;-webkit-text-stroke:.2em color-mix(in srgb,var(--c) 45%,#23121f);paint-order:stroke fill;text-shadow:0 .1em 0 #0005}
.fx-score small{-webkit-text-stroke:0;letter-spacing:0;font-size:max(12px,.5em)!important}
.fx-float small{""")
open(p,'w').write(s)
p='/home/user/skyv/game/js/board.js'; s=open(p).read()
# ---- Lifter
r("{ at: SQ, fn: () => { FX.burst(c + .5, r + .97, '#e9dcc6', { n: 6, radius: 22, power: .8 }); A_().whoosh(.6); FX.shake(3, 220); flinch(c + .5, r + .9, 2.2, .7); } }]",
"""{ at: SQ, fn: () => { sigLift(c, r, col0, 1); A_().whoosh(.6); FX.shake(3, 220); flinch(c + .5, r + .9, 2.2, .7); } },
        { at: SQ + LIFT * .62, fn: () => FX.stars(c + .5, .1, [col0, '#ffd36e', '#fff6c2'], 7, { angle: 0, spread: 150, power: .7 }) }]""")
r("    const SQ = 240, LIFT = 700, dist = rMax + 1.4;","    const SQ = 240, LIFT = 700, dist = rMax + 1.4, col0 = COLS[sp.tile.color];")
r("  // ── spesialene ──\n","""  // ── spesialene: hver har sitt eget kjennetegn, som også går igjen i superkomboene ──
  // Løfter: gulvet gir etter (støv og småstein), og en lyssøyle følger kolonnen opp
  function sigLift(c, r, col, k = 1) {
    FX.beam(c + .5, N, 1.5, N + .6, lightHex(col), { life: .75, op: .8 });
    FX.puff(c + .5, r + .95, '#f3e6d0', 6 * k, { size: .5, power: 1.1, spread: 170 });
    if (k >= 1) FX.pebbles(c + .5, r + .96, 5);
  }
  // Akrobat: et lysbånd og en hale av glimt tvers over raden, i fartsretningen
  function sigRow(r, dir, col, ms = 420) {
    FX.beam(dir > 0 ? 0 : N, r + .5, 1.3, N, lightHex(col), { rot: dir * 90, life: .5, op: .75 });
    const f = fxMs(ms) / 1000;
    for (let i = 0; i < N; i++) { const x = dir > 0 ? i : N - 1 - i; FX.glint(x + .5, r + .5 + (i % 2 ? .2 : -.2), i % 2 ? '#fff6c2' : col, { size: .5, delay: i / N * f, vx: dir * 40 }); }
  }
  // Sirkus: smell med dobbel ring, støvsky og store stjerner
  function sigBoom(x, y, col, R, k = 1) {
    FX.ring(x, y, '#fff6c2', R, { life: .5, op: .85 }); FX.ring(x, y, col, R * .72, { life: .5, delay: .07, op: .8 });
    FX.puff(x, y, '#fff3dc', 8 * k, { size: .75, power: 1.9 });
    FX.stars(x, y, ['#ffd36e', col, '#ff6fae', '#3fc4e8'], 14 * k, { power: 1.35, size: .55 });
  }
  // Dirigent: noter i en vifte
  function sigNotes(x, y, n) { FX.rise('note', x, y, n, { size: .5, power: 1.3, dx: 30, life: 1.1 }); }
  // Postbud: pakken spretter opp – støv, røde glimt og hjerter
  function sigParcel(x, y, k = 1) {
    FX.ring(x, y, '#e2412f', 1.5, { life: .42, op: .75 }); FX.puff(x, y + .2, '#f3dcbb', 6 * k, { size: .6, power: 1.3 });
    FX.stars(x, y, ['#ff6f5e', '#ffd36e', '#fffaf0'], 7 * k, { power: .95, size: .45 }); FX.rise('heart', x, y - .1, 3 * k, { size: .42, dx: 26 });
  }

""")
# conductor: notes to each figure, on the beat
r("    await wait(CON);\n    FX.shake(5, 420); A_().stomp();","""    cells.forEach((x, i) => later(DUR(150 + i * Math.min(24, 170 / Math.max(1, cells.length))), () => FX.fly('note', c + .72, r + .1, x.c + .5, x.r + .12, 250, { fr: i % 2, size: .5, arc: .5, rot: i % 2 ? .2 : -.2 })));
    FX.gather(c + .72, r + .12, ['#ffd36e', '#cdb2ff'], 8, .9, 260);
    await wait(CON);
    FX.ring(c + .5, r + .5, '#a77bff', 1.6, { life: .45, op: .75 }); sigNotes(c + .5, r + .1, 4);
    for (const x of cells) FX.puff(x.c + .5, x.r + .93, '#fff7ea', 1, { size: .32, power: .5 });
    FX.shake(5, 420); A_().stomp();""")
r("later(DUR(210), () => A_().stomp()); later(DUR(420), () => A_().stomp());\n    await wait(Math.max(300, maxT - CON - 260));","later(DUR(210), () => { A_().stomp(); sigNotes(c + .5, r + .1, 2); }); later(DUR(420), () => { A_().stomp(); sigNotes(c + .5, r + .1, 2); });\n    await wait(Math.max(300, maxT - CON - 260));")
# acrobat
r("A_().pop(); FX.burst(x.c + .5, x.r + .5, COLS[x.sp.tile.color], { n: 6, radius: 20 }); } });","A_().pop(); const cx = COLS[x.sp.tile.color]; FX.puff(x.c + .5, x.r + .6, lightHex(cx), 2, { size: .5, angle: dir * 60, spread: 90 }); FX.stars(x.c + .5, x.r + .4, [cx], 1, { angle: dir * 40, spread: 40, power: .8, size: .42 }); } });")
r("cues: [{ at: A_MS, fn: () => A_().whoosh(.7) }, ...cues] });","cues: [{ at: 0, fn: () => FX.puff(c + .5, r + .93, '#fff7ea', 4, { size: .42, spread: 180 }) }, { at: A_MS, fn: () => { A_().whoosh(.7); FX.puff(near + .5, r + .9, '#fff7ea', 3, { size: .4, angle: -dir * 60, spread: 80 }); sigRow(r, dir, '#ff6fae', B_MS); } }, ...cues] });")
r("      s.x = near + dir * d; s.y = r - .1 * Math.abs(Math.sin(Math.PI * d / ROT));","      s.x = near + dir * d; s.y = r - .16 * Math.abs(Math.sin(Math.PI * d / ROT));")
# circus
r("    const { r, c } = ev, CH = 440;\n    A_().whoosh(.45);","    const { r, c } = ev, CH = 440;\n    A_().whoosh(.45); FX.gather(c + .5, r + .5, ['#ffd36e', '#3fc4e8', '#ff6fae'], 16, 2.1, CH);")
r("""    const cols = [...new Set([sp.tile.color, ...cells.map(x => x.sp.tile.color)])].map(i => COLS[i]);
    FX.rays(c + .5, r + .45, HONEY, { n: 14, radius: 220 });
    FX.sparkle(c + .5, r + .45, cols, 60, { power: 1.4 });
    FX.burst(c + .5, r + .5, HONEY, { n: 14, radius: 70, power: 1.6 });
""","""    FX.on('flash', c + .5, r + .5, '#fff0b8', 105);
    sigBoom(c + .5, r + .5, '#3fc4e8', 2.9);
""")
r("        s.sc = 1 + .2 * inQ(u); s.rot = Math.sin(local / 1000 * TAU * (5 + u * 9)) * 6 * u;","        s.sc = 1 + .2 * inQ(u); s.rot = Math.sin(local / 1000 * TAU * (5 + u * 9)) * 6 * u;\n        s.qx = 1 + .1 * inQ(u); s.qy = 1 - .14 * inQ(u);                 // krøkes sammen – og så strekkes den ut i smellet")
r("      s.sc = 1.2 - .2 * backOut(u, 2.4); s.rot = 0;","      s.sc = 1.2 - .2 * backOut(u, 2.4); s.rot = 0; { const q = 1 - smooth(u / .7); s.qx = 1 - .1 * q; s.qy = 1 + .16 * q; }")
r("        s.x = x.c + Math.sin(local / 23 + x.c) * .008 * k; s.y = x.r;","        const pl = .07 * k * k / (Math.hypot(dx, dy) || 1);               // suges et lite hakk inn mot midten\n        s.x = x.c - dx * pl + Math.sin(local / 23 + x.c) * .008 * k; s.y = x.r - dy * pl;")
# postman
r("""      FX.burst(tc + .5, tr + .5, '#e2412f', { n: 12, radius: 46, power: 1.2 });
      FX.sparkle(tc + .5, tr + .45, ['#fffaf0', '#e2412f', HONEY], 26, { power: 1.1 });
""","      sigParcel(tc + .5, tr + .55);\n")
r("    A_().whoosh(.5);\n    const ride =","""    A_().whoosh(.5);
    // støv bak hjulene, og pakken: over hodet mens han bremser, så slippes den – smellet kommer når den treffer gulvet
    for (let i = 1; i < 4; i++) later(DUR(RIDE * i / 4), () => FX.puff(sp.x + .5 - dir * .35, sp.y + .92, '#f3e6d0', 1, { size: .36, power: .5 }));
    later(DUR(Math.max(0, RIDE - 120)), () => FX.fly('parcel', tc + .5, tr - .35, tc + .5, tr + .55, 180, { size: .62, arc: .55, from: .7, fout: .01 }));
    later(DUR(RIDE + DROP + 40), () => FX.puff(tc + .5 - dir * .3, tr + .92, '#f3e6d0', 3, { size: .4, angle: -dir * 70, spread: 70 }));
    const ride =""")
# bike sprite
r("  const BIKE = (dir, ph) => {\n","""  const BIKE = (dir, ph) => {
    if (hasSpr('fx.bike')) {
      const a = ph * 180 / Math.PI, w = (x, y) => spr('fx.wheel', { x, y, rot: a });
      const g = w(25, 87) + w(77, 87) + spr('fx.bike');
      return dir < 0 ? `<g transform="translate(100 0) scale(-1 1)">${g}</g>` : g;
    }
""")
r("import { COLS, tileSvg,","import { hasSpr, spr, sprSvg, sprRaw, onPacks } from './sprites.js';\nimport { COLS, tileSvg,") if "from './sprites.js'" not in s else print('sprites import exists')
# ---- combos
r("""    let total = BANG + 650;
    if (ev.parts""","""    let total = BANG + 650;
    const dance = key === 'conductor+conductor', kinds = String(key || '').split('+');
    if (ev.parts""")
r("        o.face = w > .5 ? 'open' : o.face; o.rot = null;\n","        o.face = w > .5 ? 'open' : o.face; o.rot = null;\n        if (dance) { const b = local / 1000 * TAU * 1.9, m = w * (local < BANG ? 1 : 1.5); s.rot = Math.sin(b + (rr + cc) % 2 * Math.PI) * 7 * m; o.by = (o.by || 0) - Math.abs(Math.sin(b)) * 3 * m; o.face = 'happy'; }   // hele byen danser i takt\n")
r("""            if (local >= markAt && !marked) { marked = true; s.tile = { ...s.tile, kind: p.kind }; A_().pop(); FX.burst(p.c + .5, p.r + .5, COLS[s.tile.color], { n: 5, radius: 18, power: .7 }); }""","""            if (local >= markAt && !marked) { marked = true; s.tile = { ...s.tile, kind: p.kind }; A_().pop(); FX.ring(p.c + .5, p.r + .5, lightHex(COLS[s.tile.color]), .7, { life: .32 }); FX.glint(p.c + .75, p.r + .15, '#fff6c2', { size: .5 }); }""")
r("""            FX.burst(p.c + .5, p.r + .5, COLS[s.tile.color], { n: 8, radius: 34, power: 1 });
            hopOut(s, p.r""","""            const pc0 = COLS[s.tile.color];
            if (p.kind === 'bearer') sigLift(p.c, p.r, pc0, .6); else if (p.kind === 'acrobat') sigRow(p.r, i % 2 ? -1 : 1, pc0, 300);
            else if (p.kind === 'circus') { FX.ring(p.c + .5, p.r + .5, pc0, 2.2, { life: .42, op: .7 }); FX.stars(p.c + .5, p.r + .5, [pc0, '#ffd36e'], 5, { power: 1.1 }); }
            else FX.burst(p.c + .5, p.r + .5, pc0, { n: 8, radius: 34, power: 1 });
            hopOut(s, p.r""")
r("      ev.parts.forEach((p, i) => {\n        const sp = spriteAt(p.r, p.c);\n        const markAt = BANG + MARK + i * MSTEP, fireAt = fireAt0 + i * STEP;\n","""      ev.parts.forEach((p, i) => {
        const sp = spriteAt(p.r, p.c);
        const markAt = BANG + MARK + i * MSTEP, fireAt = fireAt0 + i * STEP;
        // dirigenten sender en note til hver av dem – når den er framme, blir figuren en spesial
        later(DUR(Math.max(0, markAt - 200)), () => FX.fly('note', cx, cy - .4, p.c + .5, p.r + .3, 200, { fr: i % 2, size: .52, arc: .5 }));
""")
r("        let from = [cx, cy];\n        if (dests.length) { let bd = 1e9; for (const [tr, tc] of dests) { const q = Math.hypot(tr - rr, tc - cc); if (q < bd) { bd = q; from = [tc + .5, tr + .5]; } } }","""        let from = [cx, cy], hitAt = Math.min(380, d * 34);
        if (dests.length) { let bd = 1e9, di = 0; dests.forEach(([tr, tc], i) => { const q = Math.hypot(tr - rr, tc - cc); if (q < bd) { bd = q; di = i; from = [tc + .5, tr + .5]; } }); hitAt = Math.min(400, 60 + di * 110 + bd * 30); }""")
r("look(csp, rr, cc, BANG + Math.min(380, d * 34), s =>","look(csp, rr, cc, BANG + hitAt, s =>")
r("total = Math.max(total, BANG + Math.min(380, d * 34) + 560);","total = Math.max(total, BANG + hitAt + 560);")
r("    await wait(MEET + GLOW);\n","""    FX.gather(cx, cy, [col, col2, '#fff6c2'], 0, 1, 1);
    later(DUR(MEET), () => { FX.gather(cx, cy, [col, col2, '#fff6c2'], sting ? 10 : 22, 2.4, GLOW + SLOWPH); if (kinds.includes('conductor')) sigNotes(cx, cy - .3, 4); });
    // pakkene kastes ut før smellet og lander på hvert sitt sted
    dests.forEach(([tr, tc], i) => later(DUR(BANG - 160 + i * 110), () => FX.fly('parcel', cx, cy, tc + .5, tr + .5, 220, { size: .75, arc: 1.1, vr: 5 })));
    await wait(MEET + GLOW);
""")
r("    FX.gather(cx, cy, [col, col2, '#fff6c2'], 0, 1, 1);\n","")
a=s.index("    FX.rays(cx, cy, col, { n: 16, radius: 260, spin: .7, life: 1.1 });"); b=s.index("    FX.shake(Math.min(14, 7 + big * .2), 620);")
s=s[:a]+"""    // felles for alle: lysglimt, stråler og én ring. Så hver spesials eget kjennetegn, der den virkelig rydder
    FX.rays(cx, cy, lightHex(col), { radius: 230, spin: .7, life: 1 });
    FX.ring(cx, cy, '#fff6c2', 1.9, { life: .5, op: .8 });
    FX.stars(cx, cy, [col, col2, '#ffd36e'], Math.min(16, 7 + big * .3), { power: 1.2, size: .55 });
    const near3 = i => i >= 0 && i < N;
    if (!ev.parts || !ev.parts.length) {
      const wide = kinds[0] === kinds[1] || kinds.includes('circus') ? 1 : 0;
      if (kinds.includes('bearer') && !dests.length) for (let i = -wide; i <= wide; i++) if (near3(c + i)) later(DUR(Math.abs(i) * 60), () => sigLift(c + i, N - 1, i ? col2 : col, i ? .6 : 1));
      if (kinds.includes('acrobat') && !dests.length) { const w2 = kinds.includes('circus') ? 2 : wide; for (let i = -w2; i <= w2; i++) if (near3(r + i)) later(DUR(Math.abs(i) * 60), () => sigRow(r + i, i % 2 ? -1 : 1, i ? col2 : col)); }
      if (key === 'bearer+circus') for (let i = -1; i <= 1; i++) if (near3(r + i)) later(DUR(80 + Math.abs(i) * 50), () => sigRow(r + i, i % 2 ? -1 : 1, '#ffd36e', 300));
      if (key === 'circus+circus') { sigBoom(cx, cy, col, 3.2); later(DUR(150), () => { FX.ring(cx, cy, '#ff6fae', 4.6, { life: .6, op: .75 }); FX.puff(cx, cy, '#fff3dc', 8, { size: .9, power: 2.6 }); }); }
      if (dance) for (let i = 0; i < 5; i++) later(DUR(i * 90), () => { sigNotes((i * 2.3 + 1) % N, N * (.35 + (i % 3) * .2), 3); FX.ring(cx, cy, COLS[i % COLS.length], 1.6 + i * .9, { life: .55, op: .6 }); });
    } else sigNotes(cx, cy - .3, 5);
"""+s[b:]
r("""      FX.burst(tc + .5, tr + .5, '#e2412f', { n: 10, radius: 40, power: 1.1 });
      FX.sparkle(tc + .5, tr + .45, ['#fffaf0', '#e2412f', HONEY], 16, { power: 1 }); flinch""","""      if (key === 'bearer+postman') sigLift(tc, N - 1, col); else if (key === 'acrobat+postman') sigRow(tr, i % 2 ? -1 : 1, col);
      if (key === 'circus+postman') sigBoom(tc + .5, tr + .5, '#e2412f', 2.9, .8); else sigParcel(tc + .5, tr + .5, dests.length > 1 ? .7 : 1);
      flinch""")
# finale / created / rare
r("A_().star(i % 3); FX.burst(p.c + .5, p.r + .5, COLS[t.color], { n: 9, radius: 30, power: 1 }); }","A_().star(i % 3); FX.ring(p.c + .5, p.r + .5, lightHex(COLS[t.color]), .85, { life: .36 }); FX.stars(p.c + .5, p.r + .3, [COLS[t.color], '#ffd36e'], 3, { angle: 0, spread: 120, power: .8, size: .42 }); }")
r("    A_().star(2);\n    FX.burst(c + .5, r + .5, col, { n: 12, radius: 42, power: 1.2 });","    A_().star(2);\n    FX.on('flash', c + .5, r + .5, lightHex(col), 46); FX.ring(c + .5, r + .5, col, 1.05, { life: .42 }); FX.stars(c + .5, r + .4, ['#ffd36e', col], 6, { power: .85, size: .42 });")
# hammer
r("    el.innerHTML = `<svg viewBox=\"0 0 100 100\" width=\"100%\"","    el.innerHTML = hasSpr('fx.hammer') ? `<svg viewBox=\"-50 -50 100 100\" width=\"100%\" height=\"100%\" overflow=\"visible\" aria-hidden=\"true\">${spr('fx.hammer')}</svg>` : `<svg viewBox=\"0 0 100 100\" width=\"100%\"")
r("FX.burst(ev.c + .5, ev.r + .7, '#e9dcc6', { n: 12, radius: 34, power: 1.1 });","FX.ring(ev.c + .5, ev.r + .85, '#fff6c2', 1.1, { sy: .4, life: .4 }); FX.puff(ev.c + .5, ev.r + .85, '#f3e6d0', 7, { size: .5, power: 1.2, spread: 190 }); FX.pebbles(ev.c + .5, ev.r + .95, 3);")
r("    FX.sparkle(ev.c + .5, ev.r + .55, ['#fff6c2', '#ffd36e', '#ffffff'], 10, { power: .9 });","    FX.stars(ev.c + .5, ev.r + .4, ['#ffd36e'], 5, { power: .7, size: .4 });")
# crate
r("FX.burst(c + .5, r + .75, '#c98b4b', { shape: 'chip', n: 16, power: 1.1 });","FX.burst(c + .5, r + .7, '#c98b4b', { shape: 'chip', n: 13, power: 1.1 });")
# perfect + win
r("      FX.sparkle(w, N * .4, ['#fff6c2', HONEY], 26, { power: .9 });\n      FX.float(w, N * .36, `Perfect","      FX.ring(w, w, '#ffd36e', N * .55, { life: .7, op: .6 }); FX.stars(w, N * .45, ['#ffd36e', '#fff6c2'], 12, { power: 1.1, size: .55 });\n      FX.float(w, N * .36, `Perfect")
r("""      FX.sparkle(N / 2, N / 2, ['#fff6c2', '#ffd36e', HONEY, '#ffffff'], 26, { power: 1.1 });
""","""      FX.ring(N / 2, N / 2, '#ffd36e', N * .6, { life: .75, op: .7 });
      FX.stars(N / 2, N * .52, ['#ffd36e', '#ffe9a0', '#ff8fb3', '#7fd4ff'], 16, { power: 1.35, size: .62, life: 1.1 });
      // to fontener av stjerner fra hjørnene, så noter og hjerter som stiger mellom de jublende figurene
      for (let i = 0; i < 3; i++) later(DUR(120 + i * 190), () => { for (const s of [-1, 1]) FX.stars(s < 0 ? .2 : N - .2, N - .3, [COLS[(i * 2 + (s > 0)) % 5], '#ffd36e'], 6, { angle: -s * 24, spread: 30, power: 2.3, size: .58, g: 640, life: 1.15, stagger: .16 }); });
      later(DUR(300), () => { FX.rise('heart', N * .3, N * .7, 3, { dx: 60 }); FX.rise('note', N * .7, N * .7, 3, { dx: 60 }); });
""")
open(p,'w').write(s)

// fx.js – effekter over brettet: partikler (canvas), skjermristing, sakte film, snakkebobler, flytende tekst.
//
// export function createFx(boardEl) -> { confetti(x,y,colors,n), burst(x,y,color,opts?), shake(power,ms),
//   slowmo(factor,ms), bubble(x,y,text,ms), floatText(x,y,html), title(text, sub?, ms?), flash(x,y,color,radius),
//   timeScale(), el, clear(), destroy(), comboList(text, sub?, badge?, {quiet?, ms?}) }
// title: stor tekst midt på brettet (navnet på en superkombo, «Festparade!»). Går i sanntid (ikke sakte film).
// flash: et kort, rundt lysglimt (smellet i en superkombo).
//
// Koordinater er CSS-piksler relativt til øvre venstre hjørne av boardEl.
// Alt drives av én requestAnimationFrame-løkke som bare går når noe er aktivt (ingen søppel når inaktiv).
// Partikler gjenbrukes fra en pool. Sakte film påvirker partikler, flytende tekst og bobler likt.
// slowmo(factor, ms): myk overgang til factor, holdes i ms (sanntid), glir så tilbake til 1. slowmo(1) avslutter mykt.
// shake bruker CSS-egenskapen `translate`, så den ikke krasjer med transform som andre setter på elementet.

const STYLE_ID = 'fx-style-v1';
const CSS = `
.fx-layer{position:absolute;inset:0;pointer-events:none;z-index:30;overflow:visible;contain:layout style}
.fx-canvas{position:absolute;pointer-events:none;display:block}
.fx-float{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;text-align:center;font-weight:800;
  font-size:clamp(17px,5.4cqw,28px);line-height:1;color:#fff;text-shadow:0 2px 0 #0009,0 0 10px #0006;will-change:transform,opacity}
.fx-float small{display:table;margin:.2em auto 0;font-size:.6em;color:#ffd36e;padding:.16em .55em .2em;border-radius:99px;background:#2a1d2ee6;box-shadow:0 0 0 1.5px #f4a72c99;text-shadow:none}
.fx-bubble{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity}
.fx-title{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;text-align:center;font-weight:800;
  font-size:clamp(28px,11cqw,60px);line-height:.95;color:#fff3c4;letter-spacing:.01em;will-change:transform,opacity;
  text-shadow:0 .06em 0 #8a3f00,0 .1em 0 #4a1f00,0 0 .5em #f4a72caa,0 0 1.2em #f4a72c66}
.fx-title small{display:block;font-size:.4em;color:#fff;margin-top:.3em;text-shadow:0 2px 0 #000a,0 0 8px #0008}
.fx-bubble>div{position:relative;background:#fffaf3;color:#2a1d2e;font-weight:700;font-size:clamp(13px,3.9cqw,17px);line-height:1.15;
  padding:.38em .7em .42em;border-radius:1em;white-space:nowrap;box-shadow:0 3px 0 #0000002e,0 6px 14px -6px #0008}
.fx-bubble>div::after{content:"";position:absolute;left:var(--tail,50%);bottom:-.42em;width:.9em;height:.9em;background:#fffaf3;
  transform:translateX(-50%) rotate(45deg);border-radius:0 0 .22em 0;box-shadow:3px 3px 0 -1px #0000001a}
.fx-tag{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;text-align:center;will-change:transform,opacity}
.fx-tag b{display:block;background:linear-gradient(#fffaf0,#ffeec8);color:#3a2542;font-weight:800;font-size:clamp(14px,4.4cqw,20px);line-height:1.1;
  padding:.3em .75em .34em;border-radius:.8em;border:2px solid #f4a72c;box-shadow:0 3px 0 #8a3f0055,0 8px 18px -6px #000a}
.fx-tag i{display:inline-block;font-style:normal;font-weight:800;font-size:clamp(10px,3cqw,13px);letter-spacing:.04em;text-transform:uppercase;
  color:#fff;background:#e0306f;padding:.18em .6em .2em;border-radius:1em;margin-bottom:-.35em;position:relative;z-index:1;box-shadow:0 2px 0 #0004}
.fx-bubble.fx-under>div::after{bottom:auto;top:-.42em;transform:translateX(-50%) rotate(225deg)}
/* pass 7: rundens superkomboer stables i en liste oppe til venstre (2., 3. kombo får ikke egen stor tittel) */
.fx-clist{position:absolute;left:6px;top:6px;display:flex;flex-direction:column;align-items:flex-start;gap:4px;pointer-events:none;z-index:2;contain:layout style}
.fx-ci{display:flex;align-items:baseline;gap:.35em;background:#2a1d2ee8;color:#fff3c4;font-weight:800;font-size:clamp(12px,3.6cqw,17px);line-height:1;
  padding:.32em .7em .36em;border-radius:99px;box-shadow:0 0 0 2px #f4a72c,0 3px 0 #0006;white-space:nowrap;transform-origin:0 50%;will-change:transform,opacity}
.fx-ci small{font-size:.74em;color:#ffd36e}
.fx-ci i{font-style:normal;font-size:.6em;text-transform:uppercase;letter-spacing:.05em;background:#e0306f;color:#fff;padding:.2em .5em;border-radius:99px;align-self:center}
`;

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const easeOut = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const HONEY = '#f4a72c';

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}

export function createFx(boardEl) {
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const st = document.createElement('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st);
  }
  const host = boardEl;
  try { if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; } catch (e) {}

  const layer = document.createElement('div'); layer.className = 'fx-layer';
  const canvas = document.createElement('canvas'); canvas.className = 'fx-canvas';
  layer.appendChild(canvas); host.appendChild(layer);
  const ctx = canvas.getContext('2d');

  // ---------- størrelse ----------
  let W = 300, H = 300, dpr = 1, M = 0;               // M: margin rundt host så partikler kan fly litt utenfor
  function measure() {
    const w = host.clientWidth || 300, h = host.clientHeight || 300;
    const m = Math.round(Math.max(w, h) * 0.22);
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (w === W && h === H && d === dpr && m === M) return;
    W = w; H = h; dpr = d; M = m;
    canvas.style.left = -M + 'px'; canvas.style.top = -M + 'px';
    canvas.style.width = (W + 2 * M) + 'px'; canvas.style.height = (H + 2 * M) + 'px';
    canvas.width = Math.round((W + 2 * M) * dpr); canvas.height = Math.round((H + 2 * M) * dpr);
    dirty = true;
  }
  let ro = null;
  try { ro = new ResizeObserver(() => measure()); ro.observe(host); } catch (e) {}
  // pass 7: effektene måler ikke lenger brettet ved hvert kall (tvungen layout midt i en kaskade) – ResizeObserver
  // holder W/H oppdatert; bare uten den (eller før første måling) leses størrelsen
  let measured = false;
  function sized() { if (!ro || !measured) { measured = true; measure(); } }

  // ---------- tilstand ----------
  const pool = [], parts = [];
  const texts = [];                                    // flytende tekst og bobler (DOM)
  let raf = 0, last = 0, dirty = false, destroyed = false;
  let scale = 1, slowTarget = 1, slowUntil = 0;        // sakte film
  let shakeP = 0, shakeMs = 0, shakeT0 = 0, shakeSeed = 0;

  const unit = () => Math.max(120, Math.min(W, H)) / 400;   // fysikk skaleres med brettets størrelse

  function part() { const p = pool.pop() || {}; parts.push(p); return p; }
  let paused = false, pausedAt = 0;
  function kick() { if (!raf && !destroyed && !paused) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  // pause (menyen): partikler, tekst, risting og sakte film står stille og fortsetter derfra
  function pause(on) {
    on = !!on; if (on === paused || destroyed) return;
    paused = on;
    for (const t of texts) if (t.anim) { try { on ? t.anim.pause() : t.anim.play(); } catch (e) {} }
    if (on) { pausedAt = performance.now(); if (raf) cancelAnimationFrame(raf); raf = 0; }
    else { const d = performance.now() - pausedAt; if (shakeP) shakeT0 += d; if (slowUntil) slowUntil += d; kick(); }
  }

  // ---------- partikler ----------
  // kind: 0 konfetti (flagrende papir), 1 prikk, 2 glimt (firetakket stjerne), 3 ring (sjokkbølge), 4 flis (tre)
  // opts (valgfri): {angle: retning i grader (0 = opp, + = mot høyre), spread: vifte i grader, power: fartsfaktor}
  function confetti(x, y, colors, n = 60, opts = {}) {
    if (destroyed) return;
    sized();
    const u = unit(), cols = (colors && colors.length ? colors : ['#ef476f', '#ffc43d', '#1fc98e', '#48b7f8', '#9a5cf0']);
    n = Math.round(clamp(+n || 60, 1, 260) * (reducedMotion() ? 0.35 : 1));
    for (let i = 0; i < n; i++) {
      const p = part();
      const a = -Math.PI / 2 + (opts.angle || 0) * Math.PI / 180 + (Math.random() - 0.5) * (opts.spread != null ? opts.spread * Math.PI / 180 : 1.9);   // kanon oppover, vifte ±55°
      const sp = (420 + Math.random() * 560) * u * (opts.power || 1);
      p.kind = 0; p.x = x; p.y = y;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
      p.g = 980 * u; p.drag = 2.1 + Math.random() * 0.9;
      p.w = (5 + Math.random() * 4) * Math.max(.8, u); p.h = p.w * (1.4 + Math.random() * 0.8);
      p.rot = Math.random() * TAU; p.vr = (Math.random() - 0.5) * 14;
      p.flip = Math.random() * TAU; p.vf = 7 + Math.random() * 9;
      p.sway = (Math.random() - 0.5) * 60 * u; p.sf = 2 + Math.random() * 3; p.sp = Math.random() * TAU;
      p.color = i % 7 === 6 ? '#fffaf3' : i % 5 === 4 ? HONEY : cols[i % cols.length];
      p.age = -Math.random() * 0.06; p.life = 1.7 + Math.random() * 0.9;
    }
    kick();
  }

  // Stjernedrys: firetakkede glimt i lagfargene som spruter ut i en ring, bremser mykt og blinker før de slukner.
  function sparkle(x, y, colors, n = 40, opts = {}) {
    if (destroyed) return;
    sized();
    const u = unit(), cols = colors && colors.length ? colors : [HONEY];
    n = Math.round(clamp(+n || 40, 1, 200) * (reducedMotion() ? 0.3 : 1));
    const power = opts.power ?? 1;
    for (let i = 0; i < n; i++) {
      const p = part(), a = (i / n) * TAU + Math.random() * 0.6;
      const sp = (140 + Math.random() * 380) * u * power;
      p.kind = 2; p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
      p.g = 60 * u; p.drag = 3.4 + Math.random() * 1.2; p.rot = Math.random() * TAU; p.vr = (Math.random() - 0.5) * 3;
      p.size = (3.5 + Math.random() * 5.5) * u; p.tw = 9 + Math.random() * 9; p.tp = Math.random() * TAU;
      p.color = i % 4 === 0 ? '#fff6c2' : cols[i % cols.length];
      p.age = -Math.random() * 0.08; p.life = 0.8 + Math.random() * 0.6;
    }
    kick();
  }
  // Lysstråler: en sol av myke stråler som folder seg ut fra punktet, dreier litt og blekner.
  function rays(x, y, color = '#fff6c2', opts = {}) {
    if (destroyed || reducedMotion()) return;
    sized();
    const u = unit(), p = part();
    p.kind = 6; p.x = x; p.y = y; p.vx = p.vy = 0; p.g = 0; p.drag = 0;
    p.rot = Math.random() * TAU; p.vr = opts.spin ?? 0.5; p.n = opts.n ?? 12;
    p.r1 = (opts.radius ?? 190) * u; p.color = color; p.age = 0; p.life = opts.life ?? 0.9;
    kick();
  }
  // Lyskuler: små, myke lys som stiger opp over et område (x0..x1 på linja y) og svaier – rolig feiring.
  function motes(x0, x1, y, colors, n = 30, opts = {}) {
    if (destroyed) return;
    sized();
    const u = unit(), cols = colors && colors.length ? colors : [HONEY];
    n = Math.round(clamp(+n || 30, 1, 120) * (reducedMotion() ? 0.3 : 1));
    for (let i = 0; i < n; i++) {
      const p = part();
      p.kind = 7; p.x = x0 + (x1 - x0) * Math.random(); p.y = y - Math.random() * (opts.depth ?? 0) ;
      p.vx = 0; p.vy = -(120 + Math.random() * 160) * u * (opts.power ?? 1); p.g = 0; p.drag = 0.5;
      p.sway = (Math.random() - 0.5) * 50 * u; p.sf = 1.5 + Math.random() * 2; p.sp = Math.random() * TAU;
      p.size = (5 + Math.random() * 7) * u; p.color = cols[i % cols.length];
      p.rot = 0; p.vr = 0; p.age = -Math.random() * 0.7; p.life = 1.3 + Math.random() * 0.8;
    }
    kick();
  }

  function burst(x, y, color = '#fff', opts = {}) {
    if (destroyed) return;
    sized();
    const u = unit(), chip = opts.shape === 'chip';
    const n = Math.round((opts.n ?? (chip ? 14 : 10)) * (reducedMotion() ? 0.5 : 1));
    const power = opts.power ?? 1;
    // sjokkbølge-ring
    if (!chip && opts.ring !== false) {
      const p = part();
      p.kind = 3; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.g = 0; p.drag = 0; p.rot = 0; p.vr = 0;
      p.r0 = 4 * u; p.r1 = (opts.radius ?? 30) * u * power; p.color = color; p.age = 0; p.life = 0.34;
    }
    for (let i = 0; i < n; i++) {
      const p = part();
      const a = (i / n) * TAU + (Math.random() - 0.5) * 0.5 + (chip ? 0 : -Math.PI / 2);
      const sp = (chip ? 160 + Math.random() * 260 : 110 + Math.random() * 170) * u * power;
      p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - (chip ? 230 : 60) * u * power;
      p.rot = Math.random() * TAU; p.vr = (Math.random() - 0.5) * (chip ? 18 : 8);
      p.age = 0;
      if (chip) {
        p.kind = 4; p.g = 1300 * u; p.drag = 1.2; p.w = (4 + Math.random() * 6) * u; p.h = p.w * (0.35 + Math.random() * 0.25);
        p.color = i % 3 === 0 ? '#8a5a2b' : i % 3 === 1 ? '#e2a865' : (color || '#c98b4b'); p.life = 0.75 + Math.random() * 0.35;
      } else {
        p.kind = i % 3 === 0 ? 2 : 1; p.g = 420 * u; p.drag = 4.2;
        p.size = (i % 3 === 0 ? 3.8 : 1.7 + Math.random() * 1.2) * u;
        p.color = i % 3 === 0 ? '#fff6c2' : color; p.life = 0.45 + Math.random() * 0.3;
      }
    }
    kick();
  }

  // snøpuff: myke snøballer som støver opp og sekskantede fnugg som daler og vugger ned
  function snow(x, y, n = 14, opts = {}) {
    if (destroyed) return;
    sized();
    const u = unit(), k = reducedMotion() ? 0.4 : 1, power = opts.power ?? 1;
    const puffs = Math.round(n * 0.6 * k), flakes = Math.round(n * k);
    for (let i = 0; i < puffs; i++) {
      const p = part(), a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, sp = (60 + Math.random() * 120) * u * power;
      p.kind = 1; p.x = x + (Math.random() - 0.5) * 18 * u; p.y = y + (Math.random() - 0.3) * 10 * u;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.g = 260 * u; p.drag = 5;
      p.size = (2.6 + Math.random() * 3.4) * u; p.color = i % 3 ? '#ffffff' : '#dbe9f7'; p.rot = 0; p.vr = 0;
      p.age = 0; p.life = 0.4 + Math.random() * 0.3;
    }
    for (let i = 0; i < flakes; i++) {
      const p = part(), a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = (90 + Math.random() * 150) * u * power;
      p.kind = 8; p.x = x + (Math.random() - 0.5) * 20 * u; p.y = y;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 40 * u; p.g = 160 * u; p.drag = 3.2;
      p.sway = (Math.random() - 0.5) * 60 * u; p.sf = 3 + Math.random() * 3; p.sp = Math.random() * TAU;
      p.size = (2.6 + Math.random() * 2.8) * u; p.color = '#ffffff'; p.rot = Math.random() * TAU; p.vr = (Math.random() - 0.5) * 4;
      p.age = -Math.random() * 0.08; p.life = 0.9 + Math.random() * 0.6;
    }
    kick();
  }

  // ---------- skjermristing ----------
  function shake(power = 6, ms = 320) {
    if (destroyed || reducedMotion()) return;
    if (power * 0.6 < shakeP * Math.max(0, 1 - (performance.now() - shakeT0) / shakeMs)) return;   // sterkere pågår
    shakeP = +power || 6; shakeMs = Math.max(60, +ms || 320); shakeT0 = performance.now(); shakeSeed = Math.random() * 100;
    kick();
  }

  // ---------- sakte film ----------
  function slowmo(factor = 0.6, ms = 900) {
    if (destroyed) return;
    if (reducedMotion()) { slowTarget = 1; scale = 1; return; }
    factor = clamp(+factor || 1, 0.1, 1);
    slowTarget = factor;
    slowUntil = factor >= 1 ? 0 : performance.now() + Math.max(0, +ms || 0);
    kick();
  }
  const timeScale = () => scale;

  // ---------- tekst ----------
  // Flytende tekst holdes inne på brettet og legger seg ikke oppå en annen: den flyttes litt opp/ned eller venter
  // et øyeblikk (forskjøvet i tid). Bobler holdes inne på brettet; når en boble ville gått over kanten øverst, står den
  // under punktet (opts.below) med halen opp. Bobler som ville dekket en annen boble, venter til den er borte.
  const FL_RISE = () => Math.min(64, H * 0.13 + 14);
  function floatRect(t, age) {
    const k = Math.max(0, age) / t.life, y = t.y - easeOut(k) * t.rise;
    return [t.x - t.w / 2, y - t.h / 2, t.x + t.w / 2, y + t.h / 2];
  }
  let lastTalk = 0, dropped = 0;
  // ms til snakkeboblene på brettet er borte (0 = ingen står / venter)
  function talking() { let m = 0; for (const o of texts) if (o.kind === 'bubble') m = Math.max(m, (o.life - o.age) / Math.max(.1, scale)); return Math.round(m * 1000); }
  const hit = (a, b, m = 3) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
  function addText(el, x, y, kind, ms, opts = {}) {
    layer.appendChild(el);
    const t = { el, x, y, kind, age: 0, life: ms / 1000, w: 0 };
    if (kind === 'float') {
      const w = el.offsetWidth || 60, h = el.offsetHeight || 24, rise = FL_RISE();
      t.w = w; t.h = h; t.rise = rise;
      const fit = (yy) => clamp(yy, 4 + h / 2 + rise, H - 4 - h / 2);
      t.x = w + 8 >= W ? W / 2 : clamp(x, w / 2 + 4, W - w / 2 - 4);
      const others = texts.filter(o => o.kind === 'float');
      const wallTs = texts.filter(o => o.kind === 'bubble' && o.rect && o.age < o.life - .2), walls = wallTs.map(o => o.rect);   // bobler står stille
      const y0 = fit(y), step = h + 4;
      let best = null;
      search: for (const delay of [0, 0.16, 0.32, 0.5, 0.7]) {
        for (const dy of [0, step, -step, 2 * step, -2 * step]) {
          const cand = { ...t, y: fit(y0 + dy) };
          let ok = true;
          for (const wr of walls) for (const tau of [0, 0.3, 0.6, 0.9]) if (hit(floatRect(cand, tau), wr)) ok = false;
          if (ok) for (const o of others) {
            for (const tau of [0, 0.12, 0.3, 0.55, 0.85]) {
              if (o.age + delay + tau >= o.life) break;
              if (hit(floatRect(cand, tau), floatRect(o, o.age + delay + tau))) { ok = false; break; }
            }
            if (!ok) break;
          }
          if (ok) { best = { y: cand.y, delay }; break search; }
        }
      }
      t.y = best ? best.y : y0;
      if (best && best.delay) t.age = -best.delay;
      // ingen ledig plass: poengene er viktigere enn pratet – bobler i veien blekner raskt bort
      if (!best) for (const o of wallTs) {
        if (![0, 0.3, 0.6, 0.9].some(tau => hit(floatRect(t, tau), o.rect))) continue;
        if (o.age < 0) { o.life = 0; o.age = 0; }                        // ikke vist ennå: dropp den
        else {
          if (o.life - o.age > 0.15) { o.fade = 0.15; o.life = o.age + 0.15; }
          t.age = Math.min(t.age, -(o.life - o.age));                      // poengene kommer når boblen er borte
        }
        o.rect = null;
      }
    }
    if (kind === 'bubble') {
      // hold boblen innenfor brettet vannrett; halen peker fortsatt på x
      const bw = el.firstChild.offsetWidth || 80, bh = el.firstChild.offsetHeight || 30;
      const left = bw + 8 >= W ? (W - bw) / 2 : clamp(x - bw / 2, 4, W - bw - 4);
      t.left = left; t.tail = clamp(x - left, 12, bw - 12);
      el.firstChild.style.setProperty('--tail', t.tail + 'px');
      t.bh = bh;
      t.under = false;
      if (y - bh - 9 - 8 < 2) {
        if (opts.below != null) { t.under = true; t.y = opts.below; el.classList.add('fx-under'); }
        else t.y = bh + 9 + 8 + 2;
      }
      if (t.under && t.y + 9 + bh > H - 2) t.y = H - 2 - 9 - bh;
      // ikke oppå en annen boble: vent til den er på vei ut
      const top = t.under ? t.y + 9 : t.y - bh - 9, me = [left, top, left + bw, top + bh];
      let delay = 0;
      for (const o of texts) if (o.kind === 'bubble' && o.rect && hit(me, o.rect, 4)) delay = Math.max(delay, o.life - o.age - 0.1);
      // flytende tekst som er på vei opp gjennom boblen: vent til den har passert
      // (sjekk hele den synlige delen av ferden, ikke bare starten)
      for (const o of texts) if (o.kind === 'float') {
        const a0 = Math.max(0, o.age);
        for (let tau = 0; a0 + tau < o.life * .9; tau += 0.08) if (hit(me, floatRect(o, a0 + tau), 2)) delay = Math.max(delay, tau + 0.12 - Math.min(0, o.age));
      }
      // én snakkeboble om gangen på hele brettet (tilbakemeldingskøen): står en annen, venter denne til den er
      // på vei ut – og må den vente for lenge (opts.maxWait, standard 1 s), droppes den (pratet er minst viktig)
      if (opts.queue !== false) for (const o of texts) if (o.kind === 'bubble' && o !== t && o.age < o.life && o.queue !== false) delay = Math.max(delay, o.life - o.age - 0.12);
      if (delay > (opts.maxWait ?? 1) && !opts.must) { el.remove(); return null; }
      t.rect = me; t.queue = opts.queue;
      if (delay > 0) { t.age = -delay; t.life += 0; }
    }
    texts.push(t);
    placeText(t);
    kick();
    return t;
  }
  // opts.score: et nytt poengtall får de eldre poengtallene til å blekne raskt (kaskader hopet dem opp)
  function floatText(x, y, html, opts = {}) {
    if (destroyed) return;
    sized();
    if (opts.score) for (let i = texts.length - 1; i >= 0; i--) {
      const o = texts[i]; if (!o.score || o.out0 != null) continue;
      if (o.age < 0) { o.age = 0; o.life = 0; } else if (o.age > .3) o.out0 = o.age;
    }
    const el = document.createElement('div'); el.className = 'fx-float'; el.innerHTML = html;
    el.style.opacity = '0';
    const t = addText(el, x, y, 'float', reducedMotion() ? 700 : 1250);
    if (t && opts.score) t.score = true;
  }
  function bubble(x, y, text, ms = 1400, opts = {}) {
    if (destroyed) return;
    sized();
    const el = document.createElement('div'); el.className = 'fx-bubble';
    el.innerHTML = `<div>${escapeHtml(text)}</div>`;
    el.style.opacity = '0';
    const t = addText(el, x, y, 'bubble', Math.max(500, +ms || 1400), opts || {});
    if (!t) { dropped++; return { close() {}, dropped: true }; }
    lastTalk = performance.now() + Math.max(0, -t.age) * 1000;
    // handle: close() lar boblen blekne mykt ut (~150 ms) i stedet for å vente til tiden er ute
    return { close() { if (texts.includes(t) && t.life - t.age > 0.15) { t.fade = 0.15; t.life = t.age + 0.15; kick(); } } };
  }
  // Store titler legger seg aldri oppå hverandre (pass 7): står en tittel allerede, tones den raskt ut (≈ 0,25 s) og den
  // nye venter til den er borte – en tittel som venter (ikke vist ennå) kortes ned til et kort glimt.
  const TITLE_OUT = 0.25;
  function title(text, sub = '', ms = 1500) {
    if (destroyed) return;
    sized();
    const el = document.createElement('div'); el.className = 'fx-title';
    el.innerHTML = escapeHtml(text) + (sub ? `<small>${escapeHtml(sub)}</small>` : '');
    el.style.opacity = '0';
    layer.appendChild(el);
    const w = el.offsetWidth || 200;
    const fit = Math.min(1, (W * 0.94) / w);               // lange navn krymper så de får plass
    const t = { el, x: W / 2, y: H * 0.42, kind: 'title', age: 0, life: Math.max(600, +ms || 1500) / 1000, fit, real: true };
    let wait = 0;
    for (const o of texts) {
      if (o.kind !== 'title' || o.age >= o.life) continue;
      if (o.age < 0) o.life = Math.min(o.life, 0.9);                                   // ventet: bare et kort glimt
      else if (o.life - o.age > TITLE_OUT) { o.life = o.age + TITLE_OUT; o.quick = true; }
      wait = Math.max(wait, o.life - o.age);
    }
    if (wait > 0) t.age = -(wait + 0.04);
    texts.push(t); placeText(t); kick();
  }
  // tittelen som står tones raskt ut (neste kombo i samme runde: navnet går til hjørnelista i stedet)
  function hurryTitles() { for (const o of texts) if (o.kind === 'title' && o.age >= 0 && o.life - o.age > TITLE_OUT) { o.life = o.age + TITLE_OUT; o.quick = true; } }
  // hjørnelista: «Star Cross! +420» (badge: «2nd combo!»). Sanntid; høyst fire om gangen, eldste går først.
  let clist = null;
  function comboList(text, sub = '', badge = '', opts = {}) {
    if (destroyed) return;
    if (!clist || !clist.isConnected) { clist = document.createElement('div'); clist.className = 'fx-clist'; layer.appendChild(clist); }
    const el = document.createElement('div'); el.className = 'fx-ci';
    el.innerHTML = `${escapeHtml(text)}${sub ? `<small>${escapeHtml(sub)}</small>` : ''}${badge ? `<i>${escapeHtml(badge)}</i>` : ''}`;
    el.style.opacity = '0';
    clist.appendChild(el);
    const mine = texts.filter(o => o.kind === 'corner' && o.age < o.life);
    if (mine.length >= 4) { const o = mine[0]; o.life = Math.max(0, o.age) + 0.15; }
    const t = { el, kind: 'corner', age: 0, life: (opts.ms || 3200) / 1000 + mine.length * 0.35, real: true, quiet: !!opts.quiet };
    texts.push(t); placeText(t); kick();
  }
  // navneskilt over en figur («Grandpa Gus!»), med et lite bånd over («New friend!»). Sanntid, spretter inn, stiger ut.
  function nameTag(x, y, name, sub = '', ms = 1900) {
    if (destroyed) return;
    sized();
    const el = document.createElement('div'); el.className = 'fx-tag';
    el.innerHTML = (sub ? `<i>${escapeHtml(sub)}</i>` : '') + `<b>${escapeHtml(name)}</b>`;
    el.style.opacity = '0';
    layer.appendChild(el);
    const w = el.offsetWidth || 120, h = el.offsetHeight || 40;
    const t = { el, x: clamp(x, w / 2 + 4, W - w / 2 - 4), y: clamp(y - h / 2 - 6, h / 2 + 4, H - h / 2 - 4), kind: 'tag', age: 0, life: Math.max(700, +ms || 1900) / 1000, real: true };
    texts.push(t); placeText(t); kick();
  }
  function flash(x, y, color = '#fff6c2', radius = 120) {
    if (destroyed) return;
    sized();
    const p = part();
    p.kind = 5; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.g = 0; p.drag = 0; p.rot = 0; p.vr = 0;
    p.r1 = radius * unit(); p.color = color; p.age = 0; p.life = reducedMotion() ? 0.25 : 0.42;
    kick();
  }
  function placeText(t) {
    if (t.age < 0) { if (t.el.style.opacity !== '0') t.el.style.opacity = '0'; return; }
    const k = t.age / t.life;
    if (t.kind === 'title') {
      const rm = reducedMotion();
      const inK = clamp(t.age / 0.34, 0, 1), outK = clamp((t.life - t.age) / (t.quick ? TITLE_OUT : 0.36), 0, 1);
      const s = rm ? 1 : (t.age < 0.34 ? 0.3 + 0.7 * backOut(inK) : 1 + 0.04 * Math.sin(t.age * 7) * smooth(outK)) * (1 + 0.12 * (1 - smooth(outK)));
      const rot = rm ? 0 : Math.sin(t.age * 9) * 2.2 * (1 - inK * 0.6) * smooth(outK);
      const rise = rm ? 0 : (1 - smooth(outK)) * 18;
      t.el.style.transform = `translate(${t.x.toFixed(1)}px,${(t.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${(s * t.fit).toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
      t.el.style.opacity = (Math.min(1, inK * 3) * smooth(outK)).toFixed(3);
      return;
    }
    if (t.kind === 'corner') {
      const rm = reducedMotion(), inK = clamp(t.age / (t.quiet ? 0.2 : 0.3), 0, 1), outK = clamp((t.life - t.age) / 0.3, 0, 1);
      const s = rm || t.quiet ? 1 : t.age < 0.3 ? 0.4 + 0.6 * backOut(inK) : 1;
      t.el.style.transform = `translateX(${((1 - smooth(outK)) * -12).toFixed(1)}px) scale(${s.toFixed(3)})`;
      t.el.style.opacity = (Math.min(1, inK * 2) * smooth(outK)).toFixed(3);
      return;
    }
    if (t.kind === 'tag') {
      const rm = reducedMotion(), inK = clamp(t.age / 0.3, 0, 1), outK = clamp((t.life - t.age) / 0.35, 0, 1);
      const s = rm ? 1 : t.age < 0.3 ? 0.35 + 0.65 * backOut(inK) : 1;
      const rise = rm ? 0 : (1 - smooth(outK)) * 14;
      t.el.style.transform = `translate(${t.x.toFixed(1)}px,${(t.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)})`;
      t.el.style.opacity = (Math.min(1, inK * 3) * smooth(outK)).toFixed(3);
      return;
    }
    if (t.kind === 'float') {
      // sprett inn, stig rolig, blekne mot slutten
      const pop = t.age < 0.22 ? 0.55 + 0.45 * backOut(t.age / 0.22) : 1;
      const rise = easeOut(k) * (t.rise ?? FL_RISE());
      const op = (t.age < 0.08 ? t.age / 0.08 : 1 - smooth((k - 0.55) / 0.45)) * (t.out0 != null ? 1 - smooth((t.age - t.out0) / 0.18) : 1);
      t.el.style.transform = `translate(${(t.x).toFixed(1)}px,${(t.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${pop.toFixed(3)})`;
      t.el.style.opacity = op.toFixed(3);
    } else if (t.el.animate && !reducedMotion()) {
      // boble: inn og ut med Web Animations (ingen stilskriving per bilde – viktig i rolig tomgang)
      const by = t.under ? t.y + 9 : t.y - t.bh - 9, base = `translate(${t.left.toFixed(1)}px,${by.toFixed(1)}px)`;
      if (!t.shown) {
        t.shown = true;
        t.el.style.transformOrigin = t.under ? `${t.tail}px -8px` : `${t.tail}px ${t.bh + 8}px`;
        t.el.style.transform = base; t.el.style.opacity = '';
        t.anim = t.el.animate([{ transform: base + ' scale(.4)', opacity: 0 }, { transform: base + ' scale(1.07)', opacity: 1, offset: .62 }, { transform: base + ' scale(1)', opacity: 1 }],
          { duration: 260, easing: 'ease-out' });
        if (paused) t.anim.pause();
      }
      const fd = t.fade || 0.22;
      if (!t.out && t.life - t.age <= fd + 0.001) {
        t.out = true;
        try { t.anim && t.anim.cancel(); } catch (e) {}
        const ty = t.under ? 8 : -8;
        t.anim = t.el.animate([{ transform: base + ' scale(1)', opacity: 1 }, { transform: `translate(${t.left.toFixed(1)}px,${(by + ty).toFixed(1)}px) scale(.9)`, opacity: 0 }],
          { duration: Math.max(1, (t.life - t.age) * 1000 / Math.max(.1, scale)), easing: 'ease-in', fill: 'forwards' });
        if (paused) t.anim.pause();
      }
    } else {
      const inK = clamp(t.age / 0.26, 0, 1), outK = clamp((t.life - t.age) / (t.fade || 0.22), 0, 1);
      const s = t.age < 0.26 ? 0.4 + 0.6 * backOut(inK) : 0.9 + 0.1 * smooth(outK);
      const lift = (1 - smooth(outK)) * 8;
      const by = t.under ? t.y + 9 + lift : t.y - t.bh - 9 - lift;
      t.el.style.transformOrigin = t.under ? `${t.tail}px -8px` : `${t.tail}px ${t.bh + 8}px`;
      t.el.style.transform = `translate(${t.left.toFixed(1)}px,${by.toFixed(1)}px) scale(${s.toFixed(3)})`;
      t.el.style.opacity = (Math.min(1, inK * 2.5) * smooth(outK)).toFixed(3);
    }
  }
  function backOut(k) { const c = 1.9; k = clamp(k, 0, 1) - 1; return 1 + (c + 1) * k * k * k + c * k * k; }

  // ---------- løkka ----------
  function frame(now) {
    raf = 0;
    if (destroyed || paused) return;
    const rdt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;     // ekte tid (maks 100 ms per bilde)
    // sakte film: glatt mot målet, tilbake til 1 når tiden er ute
    if (slowTarget < 1 && slowUntil && now > slowUntil) slowTarget = 1;
    scale += (slowTarget - scale) * (1 - Math.exp(-rdt / 0.11));
    if (Math.abs(scale - slowTarget) < 0.002) scale = slowTarget;
    const dt = rdt * scale;

    if (!ro) measure();          // med ResizeObserver holdes størrelsen oppdatert uten tvungen layout hvert bilde
    // partikler
    if (parts.length || dirty) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dirty = false;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); pool.push(p); continue; }
        if (p.age < 0) continue;
        const dg = Math.exp(-p.drag * dt);
        p.vx *= dg; p.vy = p.vy * dg + p.g * dt;
        p.x += p.vx * dt + (p.kind === 0 || p.kind === 7 || p.kind === 8 ? Math.sin(p.age * p.sf + p.sp) * p.sway * dt : 0);
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        drawPart(p);
      }
      if (parts.length) dirty = true;
    }
    // tekst
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.age += t.real ? rdt : dt;
      if (t.age >= t.life) { t.el.remove(); texts.splice(i, 1); continue; }
      placeText(t);
    }
    // risting (sanntid, så den ikke blir seig i sakte film)
    if (shakeP) {
      const k = Math.max(0, (now - shakeT0) / shakeMs);   // bildets tidsstempel kan være eldre enn starten (treg telefon): aldri over full styrke
      if (k >= 1) { shakeP = 0; host.style.translate = ''; }
      else {
        const a = shakeP * Math.pow(1 - k, 2), s = (now - shakeT0) / 1000, z = shakeSeed;
        const x = a * (Math.sin(s * 71 + z) * 0.6 + Math.sin(s * 113 + z * 2.1) * 0.4);
        const y = a * (Math.sin(s * 83 + z * 1.7) * 0.6 + Math.sin(s * 127 + z * .6) * 0.4) * 0.8;
        host.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      }
    }
    if (parts.length || texts.length || shakeP || dirty || scale !== 1 || slowTarget !== 1) raf = requestAnimationFrame(frame);
  }

  function drawPart(p) {
    const fade = p.kind === 3 || p.kind === 5 || p.kind === 6 ? 1 - p.age / p.life : clamp((p.life - p.age) / Math.min(0.4, p.life * 0.45), 0, 1);
    ctx.globalAlpha = fade;
    const X = (p.x + M) * dpr, Y = (p.y + M) * dpr;
    switch (p.kind) {
      case 0: {           // konfetti: papir som flagrer (skalering langs én akse = vending)
        const c = Math.cos(p.rot), s = Math.sin(p.rot), f = Math.cos(p.flip + p.age * p.vf);
        ctx.setTransform(c * dpr, s * dpr, -s * f * dpr, c * f * dpr, X, Y);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        if (f < 0) { ctx.fillStyle = '#0000001f'; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        break;
      }
      case 1:
        ctx.setTransform(dpr, 0, 0, dpr, X, Y);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, p.size * (0.5 + 0.5 * fade), 0, TAU); ctx.fill();
        break;
      case 2: {
        const tw = p.tw ? 0.55 + 0.45 * Math.abs(Math.sin(p.age * p.tw + p.tp)) : 1;
        const r = p.size * (0.6 + 0.4 * fade) * tw, c = Math.cos(p.rot), s = Math.sin(p.rot);
        ctx.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, X, Y);
        ctx.fillStyle = p.color; ctx.beginPath();
        ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * .16, -r * .16, r, 0); ctx.quadraticCurveTo(r * .16, r * .16, 0, r);
        ctx.quadraticCurveTo(-r * .16, r * .16, -r, 0); ctx.quadraticCurveTo(-r * .16, -r * .16, 0, -r); ctx.fill();
        break;
      }
      case 3: {
        const k = easeOut(p.age / p.life), r = p.r0 + (p.r1 - p.r0) * k;
        ctx.setTransform(dpr, 0, 0, dpr, X, Y);
        ctx.globalAlpha = 0.55 * (1 - k);
        ctx.strokeStyle = p.color; ctx.lineWidth = 2.4 * (1 - k) + 0.6; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
        break;
      }
      case 5: {          // lysglimt: hvit kjerne og farget glorie som vokser og blekner
        const k = easeOut(p.age / p.life), r = Math.max(1, p.r1 * (0.35 + 0.65 * k));
        ctx.setTransform(dpr, 0, 0, dpr, X, Y);
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, p.color); gr.addColorStop(1, p.color + '00');
        ctx.globalAlpha = 0.9 * (1 - k) * (1 - k);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        break;
      }
      case 6: {          // lysstråler
        const k = p.age / p.life, e = easeOut(Math.min(1, k * 1.6)), R = p.r1 * (0.25 + 0.75 * e);
        ctx.setTransform(dpr, 0, 0, dpr, X, Y); ctx.rotate(p.rot);
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, p.color); gr.addColorStop(1, p.color + '00');
        ctx.globalAlpha = 0.6 * Math.sin(Math.PI * Math.min(1, k)) ; ctx.fillStyle = gr; ctx.beginPath();
        const w = Math.PI / p.n * 0.45;
        for (let i = 0; i < p.n; i++) { const a = i / p.n * TAU; ctx.moveTo(0, 0); ctx.arc(0, 0, R * (i % 2 ? 0.8 : 1), a - w, a + w); ctx.closePath(); }
        ctx.fill();
        break;
      }
      case 7: {          // lyskule
        const r = p.size * (0.8 + 0.2 * Math.sin(p.age * 6 + p.sp));
        ctx.setTransform(dpr, 0, 0, dpr, X, Y);
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, p.color); gr.addColorStop(1, p.color + '00');
        ctx.globalAlpha = fade * Math.min(1, p.age / 0.25) * 0.85; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, TAU); ctx.fill();
        break;
      }
      case 8: {          // snøfnugg: seks armer med små greiner
        const c = Math.cos(p.rot), s = Math.sin(p.rot), r = p.size;
        ctx.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, X, Y);
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.8, r * 0.28); ctx.lineCap = 'round'; ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
          ctx.moveTo(0, 0); ctx.lineTo(ca * r, sa * r);
          const bx = ca * r * .55, by = sa * r * .55, b = r * .32;
          ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + .8) * b, by + Math.sin(a + .8) * b);
          ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - .8) * b, by + Math.sin(a - .8) * b);
        }
        ctx.stroke();
        break;
      }
      case 4: {
        const c = Math.cos(p.rot), s = Math.sin(p.rot);
        ctx.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, X, Y);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        break;
      }
    }
    ctx.globalAlpha = 1;
  }

  function clear() {
    for (const p of parts) pool.push(p); parts.length = 0;
    for (const t of texts) t.el.remove(); texts.length = 0;
    shakeP = 0; host.style.translate = ''; slowTarget = 1; scale = 1; dirty = true; kick();
  }
  // tone ut alt som er i lufta (hopp over avspillingen), så rydd
  function fadeClear(ms = 130) {
    if (destroyed) return;
    layer.style.transition = `opacity ${ms}ms ease-in`; layer.style.opacity = '0';
    setTimeout(() => { if (destroyed) return; clear(); layer.style.transition = 'none'; layer.style.opacity = ''; void layer.offsetWidth; layer.style.transition = ''; }, ms + 10);
  }
  function destroy() {
    destroyed = true; if (raf) cancelAnimationFrame(raf); raf = 0;
    try { ro && ro.disconnect(); } catch (e) {}
    host.style.translate = ''; layer.remove(); parts.length = 0; pool.length = 0; texts.length = 0;
  }

  measure();
  return { confetti, sparkle, rays, motes, burst, snow, shake, slowmo, bubble, floatText, title, comboList, hurryTitles, flash, nameTag, timeScale, clear, fadeClear, pause, destroy, el: host,
    talking, get lastTalk() { return lastTalk; }, get dropped() { return dropped; },
    get paused() { return paused; } };
}

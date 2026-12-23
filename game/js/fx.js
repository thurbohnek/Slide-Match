// fx.js – effekter over brettet: partikler (canvas), skjermristing, sakte film, snakkebobler, flytende tekst.
//
// export function createFx(boardEl) -> { confetti(x,y,colors,n), burst(x,y,color,opts?), shake(power,ms),
//   slowmo(factor,ms), bubble(x,y,text,ms), floatText(x,y,html), timeScale(), el, clear(), destroy() }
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
.fx-float small{display:block;font-size:.6em;color:#f4a72c;margin-top:.18em;text-shadow:0 1.5px 0 #000a}
.fx-bubble{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity}
.fx-bubble>div{position:relative;background:#fffaf3;color:#2a1d2e;font-weight:700;font-size:clamp(13px,3.9cqw,17px);line-height:1.15;
  padding:.38em .7em .42em;border-radius:1em;white-space:nowrap;box-shadow:0 3px 0 #0000002e,0 6px 14px -6px #0008}
.fx-bubble>div::after{content:"";position:absolute;left:var(--tail,50%);bottom:-.42em;width:.9em;height:.9em;background:#fffaf3;
  transform:translateX(-50%) rotate(45deg);border-radius:0 0 .22em 0;box-shadow:3px 3px 0 -1px #0000001a}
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

  // ---------- tilstand ----------
  const pool = [], parts = [];
  const texts = [];                                    // flytende tekst og bobler (DOM)
  let raf = 0, last = 0, dirty = false, destroyed = false;
  let scale = 1, slowTarget = 1, slowUntil = 0;        // sakte film
  let shakeP = 0, shakeMs = 0, shakeT0 = 0, shakeSeed = 0;

  const unit = () => Math.max(120, Math.min(W, H)) / 400;   // fysikk skaleres med brettets størrelse

  function part() { const p = pool.pop() || {}; parts.push(p); return p; }
  function kick() { if (!raf && !destroyed) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  // ---------- partikler ----------
  // kind: 0 konfetti (flagrende papir), 1 prikk, 2 glimt (firetakket stjerne), 3 ring (sjokkbølge), 4 flis (tre)
  // opts (valgfri): {angle: retning i grader (0 = opp, + = mot høyre), spread: vifte i grader, power: fartsfaktor}
  function confetti(x, y, colors, n = 60, opts = {}) {
    if (destroyed) return;
    measure();
    const u = unit(), cols = (colors && colors.length ? colors : ['#ef476f', '#ffc43d', '#1fc98e', '#3fa7f5', '#a46cf0']);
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

  function burst(x, y, color = '#fff', opts = {}) {
    if (destroyed) return;
    measure();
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
  function addText(el, x, y, kind, ms) {
    layer.appendChild(el);
    const t = { el, x, y, kind, age: 0, life: ms / 1000, w: 0 };
    if (kind === 'bubble') {
      // hold boblen innenfor host horisontalt; halen peker fortsatt på x
      const bw = el.firstChild.offsetWidth || 80;
      const left = clamp(x - bw / 2, 4 - M * 0.4, W - bw - 4 + M * 0.4);
      t.left = left; t.tail = clamp(x - left, 12, bw - 12);
      el.firstChild.style.setProperty('--tail', t.tail + 'px');
      t.bh = el.firstChild.offsetHeight || 30;
    }
    texts.push(t);
    placeText(t);
    kick();
  }
  function floatText(x, y, html) {
    if (destroyed) return;
    measure();
    const el = document.createElement('div'); el.className = 'fx-float'; el.innerHTML = html;
    el.style.opacity = '0';
    addText(el, x, y, 'float', reducedMotion() ? 700 : 1250);
  }
  function bubble(x, y, text, ms = 1400) {
    if (destroyed) return;
    measure();
    const el = document.createElement('div'); el.className = 'fx-bubble';
    el.innerHTML = `<div>${escapeHtml(text)}</div>`;
    el.style.opacity = '0';
    addText(el, x, y, 'bubble', Math.max(500, +ms || 1400));
  }
  function placeText(t) {
    const k = t.age / t.life;
    if (t.kind === 'float') {
      // sprett inn, stig rolig, blekne mot slutten
      const pop = t.age < 0.22 ? 0.55 + 0.45 * backOut(t.age / 0.22) : 1;
      const rise = easeOut(k) * Math.min(64, H * 0.13 + 14);
      const op = t.age < 0.08 ? t.age / 0.08 : 1 - smooth((k - 0.55) / 0.45);
      t.el.style.transform = `translate(${(t.x).toFixed(1)}px,${(t.y - rise).toFixed(1)}px) translate(-50%,-50%) scale(${pop.toFixed(3)})`;
      t.el.style.opacity = op.toFixed(3);
    } else {
      const inK = clamp(t.age / 0.26, 0, 1), outK = clamp((t.life - t.age) / 0.22, 0, 1);
      const s = t.age < 0.26 ? 0.4 + 0.6 * backOut(inK) : 0.9 + 0.1 * smooth(outK);
      const lift = (1 - smooth(outK)) * 8;
      const by = t.y - t.bh - 9 - lift;
      t.el.style.transformOrigin = `${t.tail}px ${t.bh + 8}px`;
      t.el.style.transform = `translate(${t.left.toFixed(1)}px,${by.toFixed(1)}px) scale(${s.toFixed(3)})`;
      t.el.style.opacity = (Math.min(1, inK * 2.5) * smooth(outK)).toFixed(3);
    }
  }
  function backOut(k) { const c = 1.9; k = clamp(k, 0, 1) - 1; return 1 + (c + 1) * k * k * k + c * k * k; }

  // ---------- løkka ----------
  function frame(now) {
    raf = 0;
    if (destroyed) return;
    const rdt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    // sakte film: glatt mot målet, tilbake til 1 når tiden er ute
    if (slowTarget < 1 && slowUntil && now > slowUntil) slowTarget = 1;
    scale += (slowTarget - scale) * (1 - Math.exp(-rdt / 0.11));
    if (Math.abs(scale - slowTarget) < 0.002) scale = slowTarget;
    const dt = rdt * scale;

    measure();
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
        p.x += p.vx * dt + (p.kind === 0 ? Math.sin(p.age * p.sf + p.sp) * p.sway * dt : 0);
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        drawPart(p);
      }
      if (parts.length) dirty = true;
    }
    // tekst
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.age += dt;
      if (t.age >= t.life) { t.el.remove(); texts.splice(i, 1); continue; }
      placeText(t);
    }
    // risting (sanntid, så den ikke blir seig i sakte film)
    if (shakeP) {
      const k = (now - shakeT0) / shakeMs;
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
    const fade = p.kind === 3 ? 1 - p.age / p.life : clamp((p.life - p.age) / Math.min(0.4, p.life * 0.45), 0, 1);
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
        const r = p.size * (0.6 + 0.4 * fade), c = Math.cos(p.rot), s = Math.sin(p.rot);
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
  function destroy() {
    destroyed = true; if (raf) cancelAnimationFrame(raf); raf = 0;
    try { ro && ro.disconnect(); } catch (e) {}
    host.style.translate = ''; layer.remove(); parts.length = 0; pool.length = 0; texts.length = 0;
  }

  measure();
  return { confetti, burst, shake, slowmo, bubble, floatText, timeScale, clear, destroy, el: host };
}

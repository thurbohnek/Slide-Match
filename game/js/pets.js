// pets.js – kjæledyr som av og til kommer på besøk langs nederkanten av brettet (board.js eier den, ren DOM-del).
//
// export function createPets(wrapEl, deps) -> { frame(T), round(), react(power), reset(), destroy(), debug(cmd) }
//   deps: { N(), view(), cellOf(id), state() -> {busy, input, drag, reduced, strained}, petFor(id) -> {kind, name}|null,
//           spend(n) (brettets DOM-budsjett i tomgang: dyret låner av figurenes grunnliv, så summen holder seg ≈ under taket),
//           bubble(x, y, text, ms) (ruteenheter), audio() }
// Besøk: et dyr som hører til en figur på brettet går inn fra siden, setter seg under eieren og ser på den, snuser litt,
// følger eieren når den flyttes, sover ved en sovende i nederste rad, hopper etter ballongen til en reisende. Når en
// runde starter, stikker det av; en stor kaskade/kombo får det til å titte inn og hoppe av glede. Billig: én <svg> med
// lag som byttes med ett attributt, posisjon som én transform med kort CSS-overgang (≈ 6–12 DOM-endringer/s når det går,
// nesten ingen når det sitter).
import { pet as petSvg } from './figures.js';

const STYLE_ID = 'sb-pets-v1';
const SZ = 1.0;                  // dyrets rute (bredde i brettruter; selve dyret fyller ~60 %)
const FEET = 0.5;                // føttene: så mange ruter under brettets nederkant (hodet titter opp over kanten)
const KEEP = 14;
const CSS = `
.sb-petl{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:24}
.sb-pet{position:absolute;left:0;top:0;width:calc(${SZ * 100}% / var(--sb-n,7));aspect-ratio:1;transition:transform .2s linear;will-change:transform}
.sb-pet.sb-pjump{transition:transform .12s ease-out}
.sb-pet svg{display:block;width:100%;height:100%;overflow:visible}
.sb-pet svg>g{display:none}
${Array.from({ length: KEEP }, (_, i) => `.sb-pet svg[data-on="${i}"]>g[data-s="${i}"]`).join(',')}{display:inline}
.sb-pet .sb-pz{position:absolute;left:62%;top:-6%;font:800 11px/1 system-ui,sans-serif;color:#eef4ff;text-shadow:0 1px 0 #2a1d2e;opacity:0;animation:sb-pz 2.4s ease-in-out infinite}
@keyframes sb-pz{0%{opacity:0;transform:translate(0,0) scale(.7)}30%{opacity:.95}100%{opacity:0;transform:translate(6px,-14px) scale(1.1)}}
.sb-paused .sb-pz,.sb-petl.sb-paused .sb-pz{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.sb-petl{display:none}}
`;
const SOUND = { dog: ['Woof!', 'Arf!', 'Wuff!'], cat: ['Mew!', 'Mrrp!', 'Meow!'], duck: ['Quack!', 'Quack quack!'] };
const hashN = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = (h ^ (h >>> 13)) * 1274126177 >>> 0; return h; };

export function createPets(wrapEl, deps) {
  if (!document.getElementById(STYLE_ID)) { const st = document.createElement('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st); }
  const layer = document.createElement('div'); layer.className = 'sb-petl'; layer.setAttribute('aria-hidden', 'true');
  wrapEl.appendChild(layer);
  let el = null, svg = null, zEl = null;
  let rnd = (() => { let s = (Date.now() ^ 0x2545f491) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  // tilstand
  let P = null;                    // aktivt besøk: {kind, seed, owner, name, x, dir, mode, t0, until, tx, ...}
  let nextAt = 7000 + rnd() * 6000;   // første besøk etter ~7–13 s rolig brett
  let lastT = 0, idleMs = 0, lastDraw = 0, lastTf = '', lastPose = '';
  let destroyed = false;

  function ensureEl() {
    if (el) return;
    el = document.createElement('div'); el.className = 'sb-pet';
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    el.appendChild(svg); layer.appendChild(el);
    svg.__c = new Map(); svg.__n = 0;
  }
  function dropEl() { if (el) { el.remove(); el = svg = zEl = null; } lastTf = ''; lastPose = ''; }
  // lag-buffer: samme tegning tilbake = ett attributt
  function show(str) {
    if (str === lastPose) return;
    lastPose = str; deps.spend?.(1);
    const m = svg.__c; let g = m.get(str);
    if (g) m.delete(str);
    else if (m.size >= KEEP) { const [k0, g0] = m.entries().next().value; m.delete(k0); g = g0; g.innerHTML = str; }
    else { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('data-s', svg.__n++); g.innerHTML = str; svg.appendChild(g); }
    m.set(str, g);
    svg.setAttribute('data-on', g.getAttribute('data-s'));
  }
  function place(x, lift = 0, jumpy = false) {
    const N = deps.N();
    const tx = ((x - SZ / 2) / SZ * 100).toFixed(1), ty = ((N + FEET - lift - 0.96 * SZ) / SZ * 100).toFixed(1);
    const tf = `translate(${tx}%,${ty}%)`;
    if (tf === lastTf) return;
    lastTf = tf; deps.spend?.(1);
    if (jumpy !== !!el.__j) { el.__j = jumpy; el.classList.toggle('sb-pjump', jumpy); }
    el.style.transform = tf;
  }
  function setZ(on) {
    if (on && !zEl) { zEl = document.createElement('i'); zEl.className = 'sb-pz'; zEl.textContent = 'z'; el.appendChild(zEl); }
    else if (!on && zEl) { zEl.remove(); zEl = null; }
  }

  // eiere: figurer på brettet som har et dyr (deps.petFor), helst i nederste halvdel
  function pickOwner() {
    const v = deps.view(), N = deps.N(); if (!v) return null;
    const cand = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const t = v[r] && v[r][c]; if (!t || t.snowman || t.crate) continue;
      let p = null;
      try { p = deps.petFor ? deps.petFor(t.id) : null; } catch (e) { p = null; }
      if (!deps.petFor && hashN(t.id, 91) % 5 === 0) p = { kind: ['dog', 'cat', 'dog', 'duck', 'cat'][hashN(t.id, 3) % 5], name: null };
      if (p && p.kind) cand.push({ id: t.id, r, c, kind: p.kind, name: p.name || null, w: 1 + r / N * 2 });
    }
    if (!cand.length) return null;
    let sum = 0; for (const c of cand) sum += c.w;
    let k = rnd() * sum; for (const c of cand) { k -= c.w; if (k <= 0) return c; }
    return cand[cand.length - 1];
  }
  const ownerCell = () => (P && P.owner != null ? deps.cellOf(P.owner) : null);
  // ting å gjøre i nederste rad: sovende (lur ved siden av), reisende (ballongjakt)
  function spot(kind) {
    const v = deps.view(), N = deps.N(); if (!v) return null;
    for (let r = N - 1; r >= (kind === 'sleep' ? Math.max(0, N - 2) : 0); r--) for (let c = 0; c < N; c++) {
      const t = v[r] && v[r][c];
      if (t && (kind === 'sleep' ? t.sleep : t.home)) return { r, c };
    }
    return null;
  }

  function start(T, o = {}) {
    const N = deps.N();
    const ow = o.owner || pickOwner();
    if (!ow) { nextAt = T + 8000; return false; }
    ensureEl();
    const fromLeft = o.side != null ? o.side < 0 : (ow.c + .5 < N / 2 ? rnd() < .75 : rnd() < .25);
    P = { kind: ow.kind, name: ow.name, seed: ow.id, owner: ow.id, x: fromLeft ? -SZ : N + SZ, dir: fromLeft ? 1 : -1,
      mode: 'walk', tx: ow.c + .5, t0: T, until: T + (o.ms || 13000 + rnd() * 9000), next: 0, act: null, actT: 0, lift: 0, ph: 0, said: false };
    place(P.x);
    return true;
  }
  function leave(T, fast) { if (!P) return; P.mode = 'leave'; P.fast = !!fast; const N = deps.N(); P.dir = P.x < N / 2 ? -1 : 1; P.tx = P.dir < 0 ? -SZ * 1.2 : N + SZ * 1.2; P.act = null; setZ(false); }

  function frame(T) {
    if (destroyed) return;
    const dt = Math.min(100, Math.max(0, T - lastT)); lastT = T;
    const st = deps.state();
    if (st.reduced) { if (P) { P = null; dropEl(); } return; }
    const calm = !st.busy && st.input && !st.drag;
    if (!P) {
      if (calm && !st.strained) idleMs += dt; else idleMs = 0;
      if (calm && T >= nextAt && idleMs > 2500) start(T);
      if (!P) return;
    }
    const N = deps.N();
    // tegnefrekvens: gange/hopp ~8 bilder/s, ellers ~4
    const moving = P.mode === 'walk' || P.mode === 'leave' || P.mode === 'hop' || P.act === 'chase';
    if (T - lastDraw < (moving ? 165 : 250)) return;
    const fdt = Math.min(400, T - lastDraw); lastDraw = T;
    const oc = ownerCell();
    if (P.mode !== 'leave') {
      if (st.busy && P.mode !== 'hop') { leave(T, true); }
      else if (T > P.until && calm) leave(T, false);
      else if (oc == null && P.mode !== 'hop') {          // eieren er reddet: et glad hopp og så av gårde
        P.mode = 'hop'; P.hopEnd = T + 900; P.after = 'leave';
      }
    }
    let pose = 'sit', view = 'front', lift = 0, look = [0, -.6], face, h = 0, jumpy = false;
    const sp = (P.fast ? 3.2 : 1.7) * fdt / 1000;
    if (P.mode === 'walk' || P.mode === 'leave') {
      const d = P.tx - P.x;
      if (Math.abs(d) <= sp) {
        P.x = P.tx;
        if (P.mode === 'leave') { P = null; dropEl(); nextAt = T + 22000 + rnd() * 22000; return; }
        P.mode = 'stay'; if (!P.force) P.next = T + 1500 + rnd() * 1500;
        if (!P.said && rnd() < .5 && deps.bubble) { P.said = true; const L = SOUND[P.kind] || SOUND.dog; deps.bubble(P.x, N - .05, L[Math.floor(rnd() * L.length)], 1100); }
      } else { P.x += Math.sign(d) * sp; P.dir = Math.sign(d); }
      P.ph += fdt / 1000;
      pose = 'walk'; view = 'side';
    } else if (P.mode === 'hop') {
      const k = ((T - (P.hopT0 ?? (P.hopT0 = T))) % 600) / 600;
      lift = Math.sin(Math.PI * k) * .32; jumpy = true;
      pose = lift > .08 ? 'jump' : 'sit'; view = 'front'; face = 'happy'; look = [0, -1];
      if (T > P.hopEnd) { P.hopT0 = null; if (P.after === 'leave') leave(T, false); else { P.mode = 'stay'; P.next = T + 1200; } }
    } else {
      // sitter ved eieren / gjør noe
      if (oc && !P.act) {
        const want = Math.max(.35, Math.min(N - .35, oc[1] + .5 + (P.x < oc[1] + .5 ? -.28 : .28)));
        if (Math.abs(want - P.x) > .6 && calm) { P.mode = 'walk'; P.tx = want; }
      }
      if (P.mode === 'stay') {
        if (!P.act && T > P.next && calm) {
          const sl = spot('sleep'), tr = spot('home'), f = P.force; P.force = null;
          const x = f === 'nap' && sl ? 0 : f === 'chase' && tr ? .5 : f === 'sniff' ? .6 : f === 'look' ? .65 : rnd();
          P.act = null;
          if (sl && x < .35) { P.act = 'nap'; P.tx = Math.max(.35, Math.min(N - .35, sl.c + .5 + (sl.c + .5 < N / 2 ? .45 : -.45))); P.mode = 'walk'; P.actEnd = T + 7000 + rnd() * 4000; P.until = Math.max(P.until, P.actEnd + 2000); }
          else if (tr && x < .7) { P.act = 'chase'; P.chaseC = tr.c; P.tx = tr.c + .5; P.mode = 'walk'; P.actEnd = T + 3800; }
          else if (x < .55) { P.act = 'sniff'; P.actEnd = T + 1800 + rnd() * 1200; P.sx = P.x; }
          else if (x < .7) { P.act = 'look'; P.actEnd = T + 1500; }
          P.next = T + 2600 + rnd() * 2600;
        }
        if (P.act && T > P.actEnd) { P.act = null; setZ(false); }
        if (P.act === 'nap') { pose = 'sleep'; view = 'side'; setZ(true); }
        else if (P.act === 'chase') {
          const tr = spot('home');
          if (!tr) P.act = null;
          else {
            P.tx = tr.c + .5;
            const k = (T % 520) / 520; lift = Math.sin(Math.PI * k) * .36; jumpy = true;
            pose = lift > .1 ? 'jump' : 'sit'; view = 'front'; look = [0, -1]; face = 'happy';
            if (Math.abs(P.x - P.tx) > .1) { P.x += Math.sign(P.tx - P.x) * Math.min(Math.abs(P.tx - P.x), sp * 1.3); }
          }
        } else if (P.act === 'sniff') {
          const k = (T - P.actEnd) / 1000;
          P.x = Math.max(.35, Math.min(N - .35, P.x + P.dir * sp * .35));
          P.ph += fdt / 1000 * .5;
          pose = 'sniff'; view = 'side';
          if (Math.abs(P.x - P.sx) > .5) P.dir = -P.dir;
          void k;
        } else if (P.act === 'look') { pose = 'sit'; view = 'side'; P.dir = rnd() < .02 ? -P.dir : P.dir; }
        else {
          // ser på eieren (forfra, blikket mot ruta)
          if (oc) { const dx = oc[1] + .5 - P.x, dy = oc[0] + .5 - (N + FEET - SZ * .6), d = Math.hypot(dx, dy) || 1; look = [Math.round(dx / d * 4) / 4, Math.round(dy / d * 4) / 4]; }
          // svak logring av og til
          h = 0;
        }
      }
    }
    if (pose !== 'sleep') setZ(false);
    // kvantisert tid: gangsyklusen gjenbruker ~6 tegninger
    const tq = pose === 'walk' || pose === 'sniff' ? (Math.round((P.ph % (1 / 2.2)) * 2.2 * 4) % 4) / 4 / 2.2 : pose === 'sleep' ? 0 : (Math.floor(T / 240) % 2) * .11;
    const str = petSvg(P.kind, { name: pose, view, t: tq, look, face, dir: P.dir, h, wag: pose === 'sit' ? .7 : .6 }, P.seed);
    show(str);
    place(P.x, lift, jumpy);
    P.lift = lift;
  }

  return {
    frame,
    // runden starter: av gårde (fort)
    round() { if (P && P.mode !== 'leave') leave(lastT, true); nextAt = Math.max(nextAt, lastT + 9000); },
    // stor kaskade / kombo: tittet inn fra siden og hopper av glede (og sier noe)
    react(power = 1) {
      const st = deps.state(); if (st.reduced || destroyed) return;
      const N = deps.N();
      if (!P) { const ow = pickOwner(); if (!ow) return; if (!start(lastT, { owner: ow, ms: 3000 })) return; P.x = ow.c + .5 < N / 2 ? .4 : N - .4; P.tx = P.x; }
      P.mode = 'hop'; P.hopEnd = lastT + 700 + power * 500; P.after = 'leave'; P.act = null; setZ(false);
      if (deps.bubble && rnd() < .6) { const L = SOUND[P.kind] || SOUND.dog; deps.bubble(P.x, N - .05, L[Math.floor(rnd() * L.length)], 900); }
    },
    reset() { P = null; dropEl(); nextAt = lastT + 7000 + rnd() * 6000; },
    destroy() { destroyed = true; dropEl(); layer.remove(); },
    // testhjelp: debug('visit'|'nap'|'chase'|'react'|'state')
    debug(cmd, arg) {
      if (cmd === 'state') return P ? { kind: P.kind, mode: P.mode, act: P.act, x: +P.x.toFixed(2), owner: P.owner } : null;
      if (cmd === 'visit') { P = null; dropEl(); return start(lastT, arg || {}); }
      if (cmd === 'act' && P) { P.act = null; P.force = arg; P.next = 0; if (P.mode !== 'walk') P.mode = 'stay'; return true; }
      if (cmd === 'react') return this.react(arg || 1);
      return null;
    },
  };
}

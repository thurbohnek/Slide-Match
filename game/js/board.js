// board.js – brettet i DOM: kontinuerlig magnetisk dra, treffvisning og avspilling av motorens hendelser.
//
// export function createBoard(rootEl, {onShift, onChange, onEvent?, fx?, audio?, look?})
//   .setState(state, opts?)          tegn alt umiddelbart (opts.animate: la brikkene gli til nye plasser)
//   .setLook(look)                   {hood}
//   .setInputEnabled(bool)
//   .playEvents(events, {fx, audio}) async – spiller av resolveRound-hendelser; resolve når ferdig
//   .destroy()
//  Ekstra (valgfritt): .el (elementet effektene bør legges på: createFx(board.el)), .attach({fx,audio}),
//   .undo() (angre med animasjon + onChange), .cellCenter(r,c) -> {x,y} px i board.el, .busy
//
// Skyv: brettet kaller selv engine.applyShift(state,…) når en rad/kolonne slippes på en ny plass, og deretter
//   onShift({axis, idx, steps, state}) og onChange(state). (Hvis onShift selv også kaller applyShift, oppdages det og
//   rettes, så skyvet aldri telles to ganger. Returnerer onShift false, angres skyvet.)
// Hendelser: onEvent(ev) kalles idet hver hendelse spilles av (f.eks. for å oppdatere poeng i HUD), og rootEl får
//   en CustomEvent 'board:event' med detail = ev.
// All tid i avspillingen går på brettets egen klokke, som følger fx.timeScale() (sakte film) – så figurer,
//   partikler og tekst sakker ned sammen. Dra bruker alltid sanntid.

import { canShift, shiftPreview, applyShift, undo as engineUndo, analyze, peekIncoming } from './engine.js';
import { COLS, tileSvg, poses as figPoses } from './figures.js';

// ───────────────────────── konstanter og hjelpere ─────────────────────────
const STYLE_ID = 'sb-style-v1';
const HONEY = '#f4a72c';
const NAMES = { bearer: 'Bæreren', conductor: 'Dirigenten', acrobat: 'Akrobaten', circus: 'Sirkus' };
const QUIPS = [
  ['Endelig!', 'Sånn skal det gjøres!', 'Ja, takk!'],
  ['Jippi!', 'Hurra!', 'Igjen, igjen!'],
  ['Fint.', 'Helt greit, det.', 'Rolig og fint.'],
  ['Så det der?', 'Hva skjedde nå?', 'Se der!'],
  ['Drømmeaktig…', 'Så vakkert…', 'Åh…'],
  ['Lett match.', 'Kjekt, hva?', 'Null problem.'],
];
const STEP_MS = 150;          // ett påfyllsteg (som prototypen)
const WALK_HOLD = 200;        // ms uten bevegelse før figurene i raden stopper og snur seg forfra
const NEAR = 0.08;
const TEMPO_STEP = 0.16, TEMPO_MAX = 1.8;   // kaskade 5: ×1.16, 6: ×1.32 … maks ×1.8            // «nær grid»
const TAU = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = v => clamp(v, 0, 1);
const lerp = (a, b, k) => a + (b - a) * k;
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const outQ = k => 1 - (1 - k) * (1 - k);
const outC = k => 1 - Math.pow(1 - k, 3);
const inQ = k => k * k;
const inC = k => k * k * k;
const backOut = (k, s = 1.7) => { k = clamp01(k) - 1; return 1 + (s + 1) * k * k * k + s * k * k; };
// C1-glatte ease-varianter for påfyll: bare start-myk, bare slutt-myk, begge
const easeStart = k => 2 * k * k - k * k * k;           // f'(0)=0, f'(1)=1
const easeEnd = k => k + k * k - k * k * k;             // f'(0)=1, f'(1)=0
const mod = (a, n) => ((a % n) + n) % n;
function bezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = a => 3 * a;
  const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const s = slope(t, x1, x2); if (Math.abs(s) < 1e-6) break; t -= (calc(t, x1, x2) - x) / s; }
    return calc(clamp01(t), y1, y2);
  };
}
const snapEase = bezier(0.3, 1.5, 0.5, 1);              // prototypens lille fjæring
const copyTile = t => (t ? { ...t } : null);
const copyGrid = g => g.map(row => row.map(copyTile));
// sklir ned i tau: tauet henger langs høyre side av figuren (ikke foran ansiktet), hendene griper det
const ROPE_POSE = { RH: [70, 22], LH: [68, 38], LF: [46, 96], RF: [52, 94], face: 'happy', ly: 1.6, lx: .8, shadow: false, lean: 3 };
const ROPE_X = .73, ROPE_HAND = .39;     // tauets x i ruta og nederste hånds høyde (ruteenheter)
const DEF_LH = by => [37, 74 + by], DEF_RH = by => [63, 74 + by];

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}

const CSS = `
.sb-wrap{position:relative;width:100%;max-width:560px;margin:0 auto;container-type:inline-size;--sb-n:7}
.sb-board{position:relative;width:100%;aspect-ratio:1;overflow:hidden;border-radius:10px;background:var(--well,#2b1b31);
  touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;cursor:grab;-webkit-tap-highlight-color:transparent;
  font-family:inherit}
.sb-board.sb-busy{cursor:default}.sb-board.sb-dragging{cursor:grabbing}.sb-board.sb-off{cursor:default}
.sb-stage{position:absolute;inset:0;transform-origin:50% 50%}
.sb-bg,.sb-hints,.sb-ropes,.sb-tiles,.sb-marks{position:absolute;inset:0;pointer-events:none}
.sb-bg svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-hl{position:absolute;left:0;top:0;background:#ffffff1a;border-radius:6px;opacity:0;transition:opacity .15s,background-color .2s;pointer-events:none}
.sb-hl.sb-lock{background:#ff6b6b38}
.sb-hints{transition:opacity .14s}
.sb-hints.sb-hide{opacity:0}
.sb-halo{position:absolute;border-radius:calc(100cqw / var(--sb-n) * .35);filter:blur(calc(100cqw / var(--sb-n) * .1));opacity:.55;
  animation:sb-glow 1s ease-in-out infinite alternate}
@keyframes sb-glow{to{opacity:.78}}
.sb-marks{z-index:500;transition:opacity .14s}
.sb-marks.sb-hide{opacity:0}
.sb-link{position:absolute;transform:translate(-50%,-50%);background:${HONEY};color:#2a1700;font-weight:800;
  font-size:clamp(11px,calc(100cqw / var(--sb-n) * .27),16px);line-height:1;padding:.32em .55em;border-radius:99px;box-shadow:0 2px 0 #0006;white-space:nowrap}
.sb-spark{position:absolute;width:calc(100cqw / var(--sb-n) * .32);height:calc(100cqw / var(--sb-n) * .32);transform:translate(-50%,-50%)}
.sb-marks.sb-play .sb-link{animation:sb-pop .42s cubic-bezier(.3,1.6,.5,1) both}
.sb-marks.sb-play .sb-spark{animation:sb-spin .6s ease-out both}
@keyframes sb-pop{from{transform:translate(-50%,-50%) scale(.2)}to{transform:translate(-50%,-50%) scale(1.12)}}
@keyframes sb-spin{from{transform:translate(-50%,-50%) scale(.3) rotate(-60deg)}to{transform:translate(-50%,-50%) scale(1.15) rotate(0)}}
.sb-tile{position:absolute;left:0;top:0;pointer-events:none;will-change:transform;backface-visibility:hidden}
.sb-tile svg{display:block;width:100%;height:100%;overflow:visible}
.sb-rope{position:absolute;top:0;border-radius:99px;background:repeating-linear-gradient(160deg,#d7a565 0 3px,#9a6a37 3px 6px);
  box-shadow:1px 0 0 #00000040;display:none}
@media(prefers-reduced-motion:reduce){.sb-halo{animation:none;opacity:.65}.sb-marks.sb-play .sb-link,.sb-marks.sb-play .sb-spark{animation:none}}
`;

const NOOP_AUDIO = new Proxy({}, { get: () => () => {} });

// ───────────────────────── brettet ─────────────────────────
export function createBoard(rootEl, opts = {}) {
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st);
  }
  let { onShift, onChange, onEvent } = opts;
  let fx = opts.fx || null, audio = opts.audio || null;
  let look = opts.look || { hood: 'bear' };
  const A_ = () => audio || NOOP_AUDIO;

  // DOM
  const wrap = document.createElement('div'); wrap.className = 'sb-wrap';
  const boardEl = document.createElement('div'); boardEl.className = 'sb-board';
  boardEl.setAttribute('role', 'application'); boardEl.setAttribute('aria-label', 'Brett – dra rader og kolonner');
  const stage = document.createElement('div'); stage.className = 'sb-stage';
  const bg = document.createElement('div'); bg.className = 'sb-bg';
  const hl = document.createElement('div'); hl.className = 'sb-hl';
  const hints = document.createElement('div'); hints.className = 'sb-hints sb-hide';
  const ropes = document.createElement('div'); ropes.className = 'sb-ropes';
  const tilesL = document.createElement('div'); tilesL.className = 'sb-tiles';
  const marks = document.createElement('div'); marks.className = 'sb-marks sb-hide';
  stage.append(bg, hl, hints, ropes, tilesL, marks);
  boardEl.appendChild(stage); wrap.appendChild(boardEl); rootEl.appendChild(wrap);

  // tilstand
  let S = null, N = 0, view = [], prevView = null;
  const sprites = new Map();               // id -> sprite
  let cellOf = new Map();                  // id -> [r,c] i view
  let inputOn = true, busy = false, destroyed = false;
  let drag = null;
  let viewA = null, viewAKey = -1, viewVer = 0;
  let poseGrid = null, poseCell = new Map(), poseA = null, P = null, lastPose = -1e9, poseDirty = true;
  let matchA = null;                       // treffanalyse under avspilling (hender holdes)
  let mood = null;                         // tilskuere som klapper: {focus:[[x,y]], t0, t1}
  let reduced = reducedMotion();
  let raf = 0, lastReal = 0, T = 0;        // T: brettets klokke i ms (følger sakte film)
  let ownSlow = 1, slowOn = false;
  const waiters = [];
  const zoom = { s: 1, x: .5, y: .5, ts: 1, tx: .5, ty: .5 };
  const ropeEls = [];                      // per kolonne

  const DUR = ms => (reduced ? ms * 0.55 : ms);

  // ─────────── klokke og ventetid ───────────
  // tempo: lange kaskader (5+) spilles gradvis raskere, så en runde aldri drar ut (alt beholder sin rekkefølge og form)
  let tempo = 1;
  function speed() {
    if (reduced) return tempo;
    if (fx && typeof fx.timeScale === 'function') { const s = +fx.timeScale(); if (s > 0) return s * tempo; }
    return ownSlow * tempo;
  }
  function wait(ms) {
    ms = DUR(ms);
    if (ms <= 0) return Promise.resolve();
    return new Promise(res => waiters.push({ at: T + ms, res }));
  }
  function setSlow(on) {
    if (reduced) return;
    slowOn = on;
    ownSlow = on ? 0.6 : 1;
    if (fx && fx.slowmo) { if (on) fx.slowmo(0.6, 60000); else fx.slowmo(1, 0); }
  }
  function setZoom(s, x, y) {        // x,y i celle-enheter (senter)
    if (reduced) s = 1;
    zoom.ts = s; if (x != null) { zoom.tx = clamp(x / N, .2, .8); zoom.ty = clamp(y / N, .2, .8); }
  }

  // ─────────── sprites ───────────
  function makeSprite(tile) {
    const el = document.createElement('div'); el.className = 'sb-tile';
    el.style.width = el.style.height = (100 / N) + '%';
    el.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"></svg>';
    tilesL.appendChild(el);
    const sp = { id: tile.id, tile, el, svg: el.firstChild, x: 0, y: 0, rot: 0, sc: 1, op: 1, z: 0,
      html: '', tf: '', ops: '', zs: '', facing: 'F', turn: null, anim: null, dying: false, walk: 0, rope: -1, ghost: null };
    sprites.set(tile.id, sp);
    return sp;
  }
  function killSprite(sp) {
    if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    sp.el.remove(); sprites.delete(sp.id);
  }
  function svgOf(tile, pose, side, dir, raw) {
    return tileSvg(tile, pose, T / 1000, { look, side: !!side, dir: dir || 1, raw: !!raw });
  }
  // Skriv en sprite til DOM. facing: 'F' forfra, 'L'/'R' fra siden. Bytte mellom dem = kort snu-bevegelse.
  function paint(sp, html, facing = 'F') {
    if (facing !== sp.facing) {
      const flip = (facing === 'L' && sp.facing === 'R') || (facing === 'R' && sp.facing === 'L');
      if (!reduced && sp.html) sp.turn = { t0: T, dur: flip ? 150 : 120, from: sp.html, min: flip ? 0.08 : 0.62 };
      sp.facing = facing;
    }
    let sx = 1, out = html;
    if (sp.turn) {
      const k = (T - sp.turn.t0) / sp.turn.dur;
      if (k >= 1) sp.turn = null;
      else { const h = k < .5 ? k * 2 : (1 - k) * 2; sx = 1 - (1 - sp.turn.min) * smooth(h); if (k < .5) out = sp.turn.from; }
    }
    if (out !== sp.html) { sp.html = out; sp.svg.innerHTML = out; }
    let tf = `translate(${(sp.x * 100).toFixed(2)}%,${(sp.y * 100).toFixed(2)}%)`;
    if (sp.rot) tf += ` rotate(${sp.rot.toFixed(2)}deg)`;
    if (sp.sc !== 1 || sx !== 1) tf += ` scale(${(sx * sp.sc).toFixed(3)},${sp.sc.toFixed(3)})`;
    if (tf !== sp.tf) { sp.tf = tf; sp.el.style.transform = tf; }
    const op = sp.op >= 0.999 ? '' : Math.max(0, sp.op).toFixed(3);
    if (op !== sp.ops) { sp.ops = op; sp.el.style.opacity = op; }
    const z = String(Math.round(sp.z || (10 + sp.y * 2)));
    if (z !== sp.zs) { sp.zs = z; sp.el.style.zIndex = z; }
    if (sp.ghost) paintGhost(sp);
  }
  // wrap-kopi under dra (samme figur, annen plass)
  function paintGhost(sp) {
    const g = sp.ghost;
    if (g.html !== sp.html) { g.html = sp.html; g.svg.innerHTML = sp.html; }
    const tf = `translate(${(g.x * 100).toFixed(2)}%,${(g.y * 100).toFixed(2)}%)` + (sp.tf.includes('scale') ? sp.tf.slice(sp.tf.indexOf(' scale')) : '');
    if (tf !== g.tf) { g.tf = tf; g.el.style.transform = tf; }
    g.el.style.zIndex = sp.zs;
  }
  function addGhost(sp) {
    if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    const el = document.createElement('div'); el.className = 'sb-tile';
    el.style.width = el.style.height = (100 / N) + '%';
    el.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"></svg>';
    tilesL.appendChild(el);
    sp.ghost = { el, svg: el.firstChild, x: -10, y: -10, html: '', tf: '' };
  }
  function anim(sp, dur, fn, o = {}) {
    if (sp.anim && sp.anim.ownGhost && sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }   // avbrutt glid over kanten
    sp.anim = { ownGhost: !!o.ownGhost, t0: T + DUR(o.delay || 0), dur: DUR(dur), fn, kill: !!o.kill, cues: (o.cues || []).map(c => ({ at: DUR(c.at), fn: c.fn, done: false })), then: o.then };
  }

  // ─────────── oppsett / tilstand ───────────
  function reindex() {
    cellOf = new Map();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = view[r][c]; if (t) cellOf.set(t.id, [r, c]); }
    viewVer++; poseDirty = true;
  }
  function buildBg() {
    wrap.style.setProperty('--sb-n', N);
    const doors = S && S.doors ? S.doors : { rows: new Set(), cols: new Set() };
    const U = 100, Wd = N * U;
    let s = `<svg viewBox="0 0 ${Wd} ${Wd}" preserveAspectRatio="none" aria-hidden="true">`;
    s += `<rect width="${Wd}" height="${Wd}" fill="#ffffff0a"/>`;
    for (let i = 1; i < N; i++) s += `<path d="M${i * U},0V${Wd}M0,${i * U}H${Wd}" stroke="#ffffff" stroke-opacity=".05" stroke-width="2"/>`;
    // dør-linjer: lys stripe langs linja og en døråpning i hver ende
    const door = (x, y, rot) => `<g transform="translate(${x},${y}) rotate(${rot})"><path d="M0,-40H9Q15,-40 15,-34V34Q15,40 9,40H0Z" fill="#00000055"/><path d="M0,-40H9Q15,-40 15,-34V34Q15,40 9,40H0" fill="none" stroke="${HONEY}" stroke-opacity=".8" stroke-width="3.2" stroke-linejoin="round"/><path d="M5,-8l5,8l-5,8" fill="none" stroke="${HONEY}" stroke-opacity=".75" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    for (const r of doors.rows || []) {
      s += `<rect x="0" y="${r * U + 6}" width="${Wd}" height="${U - 12}" rx="14" fill="${HONEY}" fill-opacity=".055"/>`;
      s += door(0, r * U + 50, 0) + door(Wd, r * U + 50, 180);
    }
    for (const c of doors.cols || []) {
      s += `<rect x="${c * U + 6}" y="0" width="${U - 12}" height="${Wd}" rx="14" fill="${HONEY}" fill-opacity=".055"/>`;
      s += door(c * U + 50, 0, 90) + door(c * U + 50, Wd, -90);
    }
    s += '</svg>';
    bg.innerHTML = s;
  }
  function setState(state, o = {}) {
    if (!state) return;
    if (busy && !o.force) { pendingState = state; return; }
    const sameN = state.N === N;
    S = state;
    const nv = copyGrid(state.grid);
    if (!sameN) {
      N = state.N;
      for (const sp of [...sprites.values()]) killSprite(sp);
      ropeEls.forEach(e => e && e.remove()); ropeEls.length = 0;
    }
    cancelDrag(true);
    prevView = view && view.length === N ? view : null;
    if (o.animate && sameN && prevView) { animateTo(nv); }
    else {
      view = nv; reindex();
      const live = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const t = view[r][c]; if (!t) continue; live.add(t.id);
        let sp = sprites.get(t.id); if (!sp) sp = makeSprite(t);
        sp.tile = t; sp.anim = null; if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; } sp.dying = false; sp.x = c; sp.y = r; sp.rot = 0; sp.sc = 1; sp.op = 1; sp.z = 0; sp.turn = null; sp.facing = 'F'; sp.rope = -1;
      }
      for (const sp of [...sprites.values()]) if (!live.has(sp.id)) killSprite(sp);
    }
    buildBg();
    updateHints();
    redrawAll();
    kick();
  }
  let pendingState = null;
  // la brikkene gli til nye plasser (brukes ved angre)
  function animateTo(nv) {
    const old = new Map(cellOf);
    view = nv; reindex();
    const live = new Set();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const t = view[r][c]; if (!t) continue; live.add(t.id);
      let sp = sprites.get(t.id), fresh = false;
      if (!sp) { sp = makeSprite(t); fresh = true; }
      sp.tile = t; sp.dying = false;
      const o = old.get(t.id);
      if (fresh || !o) { sp.x = c; sp.y = r; sp.op = 0; anim(sp, 220, (k, s) => { s.op = smooth(k); s.x = c; s.y = r; return null; }); continue; }
      let dc = c - o[1], dr = r - o[0];
      if (!dr && !dc) { sp.x = c; sp.y = r; continue; }
      const wrapC = Math.abs(dc) > N / 2, wrapR = Math.abs(dr) > N / 2;
      if (wrapC) dc -= Math.sign(dc) * N; if (wrapR) dr -= Math.sign(dr) * N;
      const x0 = c - dc, y0 = r - dr, dir = Math.sign(dc) || 0;
      // over kanten (wrap): en kopi på motsatt side, så figuren glir ut på den ene siden og inn på den andre samtidig
      if ((wrapC || wrapR) && !sp.ghost) addGhost(sp);
      anim(sp, 260, (k, s) => {
        const e = smooth(k);
        s.x = x0 + dc * e; s.y = y0 + dr * e;
        if (wrapC) s.x = mod(s.x + .5, N) - .5; if (wrapR) s.y = mod(s.y + .5, N) - .5;
        if (s.ghost) {
          const g = s.ghost; g.x = s.x; g.y = s.y;
          if (wrapC) g.x = s.x > N - 1 ? s.x - N : s.x < 0 ? s.x + N : -10;
          if (wrapR) g.y = s.y > N - 1 ? s.y - N : s.y < 0 ? s.y + N : -10;
        }
        if (dir) return [svgOf(s.tile, walkPose(e * Math.abs(dc) * Math.PI * 2), 1, dir), dir < 0 ? 'L' : 'R'];
        return null;
      }, { ownGhost: true, then: s => { if (s.ghost) { s.ghost.el.remove(); s.ghost = null; } } });
    }
    for (const sp of [...sprites.values()]) if (!live.has(sp.id) && !sp.dying) {
      sp.dying = true; anim(sp, 200, (k, s) => { s.op = 1 - smooth(k); return null; }, { kill: true });
    }
  }
  function redrawAll() { for (const sp of sprites.values()) sp.html = sp.html ? sp.html + ' ' : ''; poseDirty = true; }

  // ─────────── treffvisning ───────────
  let hintKey = '';
  function analysisOf(grid) { try { return analyze(grid); } catch (e) { return { halos: [], matched: new Set(), joints: [], chains: [] }; } }
  function updateHints() {
    if (busy) return;
    if (drag && drag.axis) return;          // dra styrer selv
    if (viewAKey !== viewVer) { viewA = analysisOf(view); viewAKey = viewVer; }
    renderHints(viewA, true, false);
  }
  function jointLabel(A, j) {
    const ch = (A.chains || []).find(ch => j.h ? (ch.horiz && ch.r === j.r && j.c > ch.c && j.c < ch.c + ch.w)
      : (!ch.horiz && ch.c === j.c && j.r > ch.r && j.r < ch.r + ch.h));
    return ch ? ch.parts.length : 2;
  }
  function renderHints(A, show, play) {
    if (!A && !show) { hideHints(); return; }      // behold innholdet så lyset blekner mykt ut (ikke forsvinner brått)
    const key = A ? JSON.stringify([A.halos.map(u => [u.r, u.c, u.w, u.h, u.v]), A.joints]) + (play ? 'p' : '') : '';
    if (key !== hintKey) {
      hintKey = key;
      const n = N, pc = v => (v / n * 100).toFixed(4) + '%';
      hints.innerHTML = A ? A.halos.map(u => `<div class="sb-halo" style="left:${pc(u.c + .08)};top:${pc(u.r + .08)};width:${pc(u.w - .16)};height:${pc(u.h - .16)};background:${COLS[u.v]}"></div>`).join('') : '';
      marks.innerHTML = A ? A.joints.map((j, i) => {
        const x = j.h ? j.c : j.c + .5, y = j.h ? j.r + .14 : j.r;
        const d = play ? `animation-delay:${(i * 60)}ms;` : '';
        return (j.h ? `<svg class="sb-spark" style="left:${pc(x)};top:${pc(y)};${d}" viewBox="-15 -15 30 30"><path d="M0,-15l4,9l10,1l-8,6l3,10l-9,-6l-9,6l3,-10l-8,-6l10,-1z" fill="#fff6c2"/></svg>` : '') +
          `<div class="sb-link" style="left:${pc(x)};top:${pc(j.h ? y - .28 : y)};${d}">×${jointLabel(A, j)}</div>`;
      }).join('') : '';
      marks.classList.toggle('sb-play', !!play);
    }
    const on = !!(show && A && A.halos.length);
    hints.classList.toggle('sb-hide', !on);
    marks.classList.toggle('sb-hide', !(show && A && A.joints.length));
  }
  function hideHints() { hints.classList.add('sb-hide'); marks.classList.add('sb-hide'); }

  // ─────────── poser ───────────
  function walkPose(ph, extra) {
    const sw = Math.sin(ph);
    return { sw, by: -0.6 - (1 - Math.abs(sw)) * 1.3, face: 'happy', ...extra };
  }
  function climbPose(ph, up) {
    const s = Math.sin(ph), a = (s + 1) / 2;
    if (up) return { LH: [33, 6 + a * 8], RH: [67, 14 - a * 8], LF: [45, 95 - Math.max(0, s) * 4], RF: [55, 95 - Math.max(0, -s) * 4], face: 'open', ly: -1.8, shadow: false, straight: true };
    return { LH: [28, 30 + a * 5], RH: [72, 35 - a * 5], LF: [44, 95 - Math.max(0, s) * 3.5], RF: [56, 95 - Math.max(0, -s) * 3.5], face: 'open', ly: 1.8, shadow: false };
  }
  // bland to frontposer (w=0: a, w=1: b) – hender, føtter, hukning og blikk glir
  function blendPose(a, b, w) {
    if (w <= 0.001) return a; if (w >= 0.999) return b;
    const by = lerp(a.by || 0, b.by || 0, w);
    const o = { ...(w < .5 ? a : b) };
    o.LH = lerpP(a.LH || DEF_LH(a.by || 0), b.LH || DEF_LH(b.by || 0), w);
    o.RH = lerpP(a.RH || DEF_RH(a.by || 0), b.RH || DEF_RH(b.by || 0), w);
    const arc = Math.sin(Math.PI * w) * 9;        // hendene går i bue utenfor ansiktet
    o.LH = [o.LH[0] - arc, o.LH[1]]; o.RH = [o.RH[0] + arc, o.RH[1]];
    o.LF = lerpP(a.LF || [43, 95], b.LF || [43, 95], w); o.RF = lerpP(a.RF || [57, 95], b.RF || [57, 95], w);
    o.by = by; o.ly = lerp(a.ly || 0, b.ly || 0, w); o.lx = lerp(a.lx || 0, b.lx || 0, w); o.hx = lerp(a.hx ?? 50, b.hx ?? 50, w);
    o.straight = w > .6 ? !!b.straight : !!a.straight; o.rot = null;
    return o;
  }
  function computePoses() {
    let grid = view, cells = cellOf, A = null;
    if (drag && drag.axis && drag.pgrid) { grid = drag.pgrid; cells = drag.pcell; A = drag.near ? drag.A : null; }
    else if (busy) A = matchA;
    else { if (viewAKey !== viewVer) { viewA = analysisOf(view); viewAKey = viewVer; } A = viewA; }
    const cg = grid.map(row => row.map(t => (t ? t.color : null)));
    try { P = posesFor(cg, A, grid); } catch (e) { P = null; }
    poseGrid = grid; poseCell = cells; poseA = A;
  }
  function posesFor(cg, A, grid) { return figPoses(cg, T / 1000, A || { matched: new Set(), joints: [], halos: [] }, grid); }
  function idlePose(sp) {
    const rc = poseCell.get(sp.id);
    const o = rc && P && P[rc[0]] ? P[rc[0]][rc[1]] : null;
    return o ? { ...o } : {};
  }
  // tilskuere vender seg mot treffet og klapper
  function moodPose(sp, o) {
    if (!mood) return o;
    const t = sp.tile; if (t.sleep || t.crate) return o;
    const cx = sp.x + .5, cy = sp.y + .5;
    let best = null, bd = 1e9;
    for (const f of mood.focus) { const d = (f[0] - cx) ** 2 + (f[1] - cy) ** 2; if (d < bd) { bd = d; best = f; } }
    if (!best) return o;
    const d = Math.sqrt(bd), delay = Math.min(180, d * 45);
    let w = smooth((T - mood.t0 - delay) / 160);
    if (mood.t1) w *= 1 - smooth((T - mood.t1) / 200);
    if (w <= 0) return o;
    const dx = best[0] - cx, dy = best[1] - cy, nx = d ? dx / d : 0, ny = d ? dy / d : 0;
    if (t.stubborn) { o.lx = nx * 1.6 * w; return o; }      // sta: armene i kors, men ser bort
    const by = o.by || 0;
    const ph = (T - mood.t0 - delay) / 1000 * TAU * 3.2 + sp.id;
    const open = (1 + Math.cos(ph)) / 2;                    // 0 = hendene møtes
    const LH = [44.5 - open * 7, 57 + by - open * 2], RH = [55.5 + open * 7, 57 + by - open * 2];
    o.LH = lerpP(o.LH || DEF_LH(by), LH, w); o.RH = lerpP(o.RH || DEF_RH(by), RH, w);
    o.lx = lerp(o.lx || 0, nx * 2, w); o.ly = lerp(o.ly || 0, ny * 1.6, w);
    o.hx = lerp(o.hx ?? 50, 50 + nx * 2.4, w);
    o.lean = lerp(o.lean || 0, nx * 4, w);
    o.face = w > .5 ? 'happy' : o.face; o.rot = null;
    if (o.LF && o.LF[1] < 90) o.LF = null; if (o.RF && o.RF[1] < 90) o.RF = null;
    return o;
  }

  // ─────────── hovedløkka ───────────
  function kick() { if (!raf && !destroyed) { lastReal = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    if (destroyed) return;
    const dt = Math.min(50, Math.max(0, now - lastReal)); lastReal = now;
    T += dt * speed();
    // ventetider
    for (let i = waiters.length - 1; i >= 0; i--) if (T >= waiters[i].at) { const w = waiters[i]; waiters.splice(i, 1); w.res(); }
    // zoom
    const zk = 1 - Math.exp(-dt / 140);
    zoom.s += (zoom.ts - zoom.s) * zk; zoom.x += (zoom.tx - zoom.x) * zk; zoom.y += (zoom.ty - zoom.y) * zk;
    if (Math.abs(zoom.s - 1) < 0.0005 && zoom.ts === 1) { if (stage.style.transform) stage.style.transform = ''; zoom.s = 1; }
    else { stage.style.transformOrigin = `${(zoom.x * 100).toFixed(2)}% ${(zoom.y * 100).toFixed(2)}%`; stage.style.transform = `scale(${zoom.s.toFixed(4)})`; }
    if (!S) { raf = requestAnimationFrame(frame); return; }
    if (drag && drag.axis) stepDrag(now);
    if (poseDirty || T - lastPose > 45) { computePoses(); lastPose = T; poseDirty = false; }
    for (const sp of [...sprites.values()]) {
      if (sp.anim) { runAnim(sp); continue; }
      if (drag && drag.lineIds && drag.lineIds.has(sp.id)) continue;   // tegnes av stepDrag
      const rc = cellOf.get(sp.id); if (!rc) continue;
      sp.x = rc[1]; sp.y = rc[0]; sp.rot = 0; sp.sc = 1; sp.op = 1; sp.z = 0;
      let o = idlePose(sp);
      if (busy) o = moodPose(sp, o);
      paint(sp, svgOf(sp.tile, o), 'F');
    }
    updateRopes(dt);
    raf = requestAnimationFrame(frame);
  }
  function runAnim(sp) {
    const a = sp.anim, local = T - a.t0, k = a.dur > 0 ? clamp01(local / a.dur) : 1;
    for (const c of a.cues) if (!c.done && local >= c.at) { c.done = true; try { c.fn(sp); } catch (e) {} }
    let res = null;
    try { res = a.fn(k, sp, local); } catch (e) { res = null; }
    if (res) paint(sp, res[0], res[1] || 'F');
    else {
      let o = idlePose(sp);
      if (busy) o = moodPose(sp, o);
      paint(sp, svgOf(sp.tile, o), 'F');
    }
    if (local >= a.dur && sp.anim === a) {
      for (const c of a.cues) if (!c.done) { c.done = true; try { c.fn(sp); } catch (e) {} }
      sp.anim = null;
      if (a.kill) killSprite(sp);
      else { sp.rot = 0; sp.sc = 1; sp.op = 1; sp.z = 0; sp.rope = -1; if (a.then) a.then(sp); }
    }
  }

  // tau for figurer som sklir ned ovenfra
  function updateRopes(dt) {
    const want = new Array(N).fill(-9);
    for (const sp of sprites.values()) if (sp.rope >= 0 && sp.rope < N) want[sp.rope] = Math.max(want[sp.rope], sp.y + ROPE_HAND);
    for (let c = 0; c < N; c++) {
      let r = ropeEls[c];
      if (!r) {
        if (want[c] < -1) continue;
        const el = document.createElement('div'); el.className = 'sb-rope';
        el.style.left = ((c + ROPE_X - .02) / N * 100).toFixed(3) + '%'; el.style.width = (0.04 / N * 100).toFixed(3) + '%';
        ropes.appendChild(el); r = ropeEls[c] = { el, b: want[c] };
      }
      if (want[c] > -1) r.b = want[c];                       // tauet følger hendene nøyaktig
      else r.b -= dt / 1000 * speed() * 14;                   // trekkes opp igjen
      const vis = r.b > -1.05;
      r.el.style.display = vis ? 'block' : 'none';
      if (vis) { r.el.style.top = (-1.2 / N * 100).toFixed(3) + '%'; r.el.style.height = ((r.b + 1.2) / N * 100).toFixed(3) + '%'; }
    }
  }

  // ─────────── dra ───────────
  const magnet = x => { const b = Math.round(x), t = x - b; return b + Math.sign(t) * .5 * Math.pow(Math.abs(2 * t), 2); };
  function cellAt(e) {
    const b = boardEl.getBoundingClientRect(), cs = b.width / N;
    return { r: Math.floor((e.clientY - b.top) / cs), c: Math.floor((e.clientX - b.left) / cs), cs };
  }
  function onDown(e) {
    if (!S || !inputOn || busy || destroyed || (drag && drag.snap)) return;
    if (e.button != null && e.button > 0) return;
    const { r, c, cs } = cellAt(e);
    if (r < 0 || c < 0 || r >= N || c >= N) return;
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) {}
    drag = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, r, c, cs, axis: null, dead: false, steps: 0, raw: 0, off: 0, dir: 0, lastMove: 0, near: true, clasp: null };
    boardEl.classList.add('sb-dragging');
    e.preventDefault();
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid || drag.dead || drag.snap) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      const axis = Math.abs(dx) > Math.abs(dy) ? 'row' : 'col', idx = axis === 'row' ? drag.r : drag.c;
      if (!canShift(S, axis, idx)) { refuse(axis, idx); drag.dead = true; return; }
      drag.x0 += Math.sign(dx) * (axis === 'row' ? 6 : 0); drag.y0 += Math.sign(dy) * (axis === 'col' ? 6 : 0);
      startLine(axis, idx);
    }
    const L = Math.min(S.maxLen || 1, N), raw = (drag.axis === 'row' ? e.clientX - drag.x0 : e.clientY - drag.y0) / drag.cs;
    const cl = clamp(raw, -L, L), over = raw - cl;
    const prev = drag.off;
    drag.raw = cl;
    drag.off = magnet(cl) + Math.sign(over) * Math.min(.25, Math.abs(over) * .2);   // litt gummistrikk forbi maks
    if (Math.abs(drag.off - prev) > .004) { drag.dir = Math.sign(drag.off - prev); drag.lastMove = performance.now(); }
    const steps = Math.round(cl);
    drag.near = Math.abs(drag.off - Math.round(drag.off)) < NEAR;
    if (steps !== drag.steps) setPreview(steps);
    kick();
  }
  function startLine(axis, idx) {
    const d = drag; d.axis = axis; d.idx = idx;
    d.door = axis === 'row' ? S.doors?.rows?.has(idx) : S.doors?.cols?.has(idx);
    d.tiles = Array.from({ length: N }, (_, i) => (axis === 'row' ? view[idx][i] : view[i][idx]));
    d.sprites = d.tiles.map(t => sprites.get(t.id));
    d.lineIds = new Set(d.tiles.map(t => t.id));
    for (const sp of d.sprites) { sp.anim = null; if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; } if (!d.door) addGhost(sp); }
    d.walkPh = d.sprites.map(() => 0);
    if (d.door) {
      const L = Math.min(S.maxLen || 1, N);
      d.incoming = (peekIncoming(S, axis, idx, L) || []).map(t => { const sp = makeSprite({ ...t }); sp.op = 0; sp.x = -5; sp.y = -5; d.lineIds.add(sp.id); return sp; });
    } else d.incoming = [];
    hl.style.width = axis === 'row' ? '100%' : (100 / N) + '%'; hl.style.height = axis === 'row' ? (100 / N) + '%' : '100%';
    hl.style.transform = axis === 'row' ? `translateY(${idx * 100}%)` : `translateX(${idx * 100}%)`;
    hl.classList.remove('sb-lock'); hl.style.opacity = 1;
    setPreview(0);
  }
  function setPreview(steps) {
    const d = drag; d.steps = steps;
    let pv;
    try { pv = shiftPreview(S, d.axis, d.idx, steps); } catch (e) { pv = { grid: S.grid }; }
    // forhåndsvisningen bruker visningens egne brikkeobjekter (samme id)
    const byId = new Map(); for (const row of view) for (const t of row) if (t) byId.set(t.id, t);
    for (const sp of d.incoming) byId.set(sp.id, sp.tile);
    d.pgrid = pv.grid.map(row => row.map(t => (t ? byId.get(t.id) || t : null)));
    d.pcell = new Map(); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = d.pgrid[r][c]; if (t) d.pcell.set(t.id, [r, c]); }
    d.A = analysisOf(d.pgrid);
    renderHints(d.A, d.near, false);
    poseDirty = true;
  }
  // låst linje (kasse) eller ingen skyv igjen: raden rister kort
  function refuse(axis, idx) {
    const locked = !!(S.movesLeft > 0);
    A_()[locked ? 'thud' : 'ui']();
    try { navigator.vibrate && navigator.vibrate(locked ? [12, 40, 12] : 8); } catch (e) {}
    hl.style.width = axis === 'row' ? '100%' : (100 / N) + '%'; hl.style.height = axis === 'row' ? (100 / N) + '%' : '100%';
    hl.style.transform = axis === 'row' ? `translateY(${idx * 100}%)` : `translateX(${idx * 100}%)`;
    hl.classList.toggle('sb-lock', locked); hl.style.opacity = 1;
    setTimeout(() => { if (!drag || drag.dead) { hl.style.opacity = 0; } }, 260);
    const amp = locked ? .075 : .04;
    for (let i = 0; i < N; i++) {
      const t = axis === 'row' ? view[idx][i] : view[i][idx]; if (!t) continue;
      const sp = sprites.get(t.id); if (!sp || sp.anim) continue;
      const r0 = axis === 'row' ? idx : i, c0 = axis === 'row' ? i : idx;
      anim(sp, 340, (k, s) => {
        const w = Math.sin(k * TAU * 3) * amp * (1 - k) * (1 - k);
        s.x = c0 + (axis === 'row' ? w : 0); s.y = r0 + (axis === 'col' ? w : 0);
        if (locked && !s.tile.crate) { const o = idlePose(s); o.face = 'grumpy'; return [svgOf(s.tile, o)]; }
        return null;
      });
    }
  }
  // posisjoner og poser for linja under dra (hver frame)
  function stepDrag(now) {
    const d = drag;
    if (d.snap) {
      const k = clamp01((now - d.snap.t0) / d.snap.dur);
      d.off = lerp(d.snap.from, d.snap.to, snapEase(k));
      // lang tilbakeføring (gummistrikk): de går dit raden glir. Kort justering: de snur seg forfra med en gang
      // (én snu-bevegelse som skjuler justeringen – aldri baklengs gange eller skøyting sidelengs).
      const sd = d.snap.to - d.snap.from;
      if (Math.abs(sd) > .5) { if (k < .85) { d.lastMove = now; d.dir = Math.sign(sd); } }
      else d.snapFront = true;
      if (k >= 1) { commit(); return; }
    }
    const walking = !d.snapFront && now - d.lastMove < WALK_HOLD;
    const standFront = (!walking && d.near) || !!d.snapFront;
    // klatrevekt for kolonner: armene glir opp/ned i stedet for å hoppe mellom poser
    const ddt = Math.min(50, Math.max(0, now - (d.tPrev || now))); d.tPrev = now;
    d.mw = (d.mw || 0) + ((walking ? 1 : 0) - (d.mw || 0)) * (1 - Math.exp(-ddt / 55));
    // stoppet over et treff: snu forfra og ta tak (med et lite klapp i lyden)
    if (standFront && !d.snap && d.clasp !== d.steps) {
      d.clasp = d.steps;
      if (d.A && d.tiles.some(t => { const rc = d.pcell.get(t.id); return rc && d.A.matched.has(rc[0] * N + rc[1]); })) A_().clasp();
    }
    renderHints(d.A, d.snap ? Math.abs(d.snap.to - d.off) < NEAR : d.near, false);
    const place = (sp, p) => { if (d.axis === 'row') { sp.x = p; sp.y = d.idx; } else { sp.x = d.idx; sp.y = p; } };
    const fade = p => clamp01(1 - Math.max(0, -p, p - (N - 1)) / 0.95);
    const draw = (sp, i) => {
      sp.rot = 0; sp.sc = 1; sp.z = 200;
      if (walking) {
        const ph = d.off * Math.PI * 3 + i * 0.0;
        if (d.axis === 'row') { const dir = d.dir || 1; paint(sp, svgOf(sp.tile, walkPose(ph), 1, dir), dir < 0 ? 'L' : 'R'); }
        else paint(sp, svgOf(sp.tile, blendPose(d.pcell.has(sp.id) ? idlePose(sp) : {}, climbPose(ph, (d.dir || -1) < 0), d.mw)), 'F');
      } else if (d.axis === 'col') {
        const ph = d.off * Math.PI * 3;
        paint(sp, svgOf(sp.tile, blendPose(d.pcell.has(sp.id) ? idlePose(sp) : {}, climbPose(ph, (d.dir || -1) < 0), d.mw)), 'F');
      } else if (standFront) {
        const o = d.pcell.has(sp.id) ? idlePose(sp) : {};
        paint(sp, svgOf(sp.tile, o), 'F');
      } else {
        const dir = d.dir || 1; paint(sp, svgOf(sp.tile, { sw: 0, by: 0, face: 'smile' }, 1, dir), dir < 0 ? 'L' : 'R');
      }
    };
    d.sprites.forEach((sp, i) => {
      if (d.door) { const p = i + d.off; place(sp, p); sp.op = fade(p); }
      else {
        const p = mod(i + d.off, N); place(sp, p); sp.op = 1;
        if (sp.ghost) { if (d.axis === 'row') { sp.ghost.x = p - N; sp.ghost.y = d.idx; } else { sp.ghost.x = d.idx; sp.ghost.y = p - N; } }
      }
      draw(sp, i);
    });
    d.incoming.forEach((sp, k) => {
      const p = d.off > 0 ? d.off - 1 - k : d.off < 0 ? N + k + d.off : -5;
      place(sp, p); sp.op = d.off === 0 ? 0 : fade(p);
      draw(sp, k);
    });
  }
  function onUp(e) {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    const d = drag;
    boardEl.classList.remove('sb-dragging');
    if (d.snap) return;
    if (!d.axis || d.dead) { drag = null; if (!d.dead) hl.style.opacity = 0; return; }
    hl.style.opacity = 0;
    const steps = Math.round(d.raw || 0);
    d.snap = { from: d.off, to: steps, t0: performance.now(), dur: 220 };
    d.steps !== steps && setPreview(steps);
    kick();
  }
  function commit() {
    const d = drag; drag = null;
    const steps = d.snap.to;
    for (const sp of d.sprites) if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    const mw0 = d.axis === 'col' ? (d.mw || 0) : 0, ph0 = d.off * Math.PI * 3, up0 = (d.dir || -1) < 0;
    let ok = false;
    if (steps) {
      ok = applyShift(S, d.axis, d.idx, steps);
      if (ok) {
        const L = S.undoStack.length;
        A_().snap(); if (d.door) A_().door();
        try { navigator.vibrate && navigator.vibrate(8); } catch (e) {}
        let r;
        try { r = onShift && onShift({ axis: d.axis, idx: d.idx, steps, state: S }); } catch (e) { console.warn(e); }
        if (S.undoStack.length > L) engineUndo(S);           // onShift brukte også applyShift – tell bare én gang
        if (r === false) engineUndo(S);
      }
    }
    // nye plasser: gjenbruk sprites (samme id). Ut gjennom døra: fjern. Inn gjennom døra: blir vanlige.
    view = copyGrid(S.grid); reindex();
    const live = new Set(); for (const row of view) for (const t of row) if (t) live.add(t.id);
    for (const sp of [...d.sprites, ...d.incoming]) {
      if (!live.has(sp.id)) { killSprite(sp); continue; }
      const rc = cellOf.get(sp.id); sp.tile = view[rc[0]][rc[1]]; sp.x = rc[1]; sp.y = rc[0]; sp.op = 1; sp.z = 0;
      if (mw0 > .05) {                // armene senkes mykt etter at kolonnen har satt seg
        const [r1, c1] = rc;
        anim(sp, 170 * mw0, (k, s2) => { s2.x = c1; s2.y = r1; return [svgOf(s2.tile, blendPose(idlePose(s2), climbPose(ph0, up0), mw0 * (1 - smooth(k))))]; });
      }
    }
    for (const row of view) for (const t of row) if (t) { const sp = sprites.get(t.id); if (sp) sp.tile = t; }
    updateHints();
    poseDirty = true;
    if (ok) { try { onChange && onChange(S); } catch (e) { console.warn(e); } }
  }
  function cancelDrag(hard) {
    if (!drag) return;
    const d = drag; drag = null;
    boardEl.classList.remove('sb-dragging'); hl.style.opacity = 0;
    if (d.sprites) for (const sp of d.sprites) if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    if (d.incoming) for (const sp of d.incoming) killSprite(sp);
    poseDirty = true;
  }
  boardEl.addEventListener('pointerdown', onDown);
  boardEl.addEventListener('pointermove', onMove);
  boardEl.addEventListener('pointerup', onUp);
  boardEl.addEventListener('pointercancel', onUp);
  boardEl.addEventListener('lostpointercapture', onUp);
  boardEl.addEventListener('contextmenu', e => e.preventDefault());

  // ─────────── avspilling ───────────
  // punkt i fx-koordinater (px relativt til fx.el) for celle-koordinater (x=kolonne, y=rad; brøk tillatt)
  function fxPt(x, y) {
    const w = boardEl.clientWidth || 1, cs = w / N;
    let px = x * cs, py = y * cs;
    if (zoom.s !== 1) { const ox = zoom.x * w, oy = zoom.y * w; px = ox + (px - ox) * zoom.s; py = oy + (py - oy) * zoom.s; }
    const host = fx && fx.el;
    if (host && host !== boardEl) {
      const a = boardEl.getBoundingClientRect(), b = host.getBoundingClientRect();
      const tr = getComputedStyle(host).translate;                 // ristingen skal ikke forskyve punktet
      let tx = 0, ty = 0; if (tr && tr !== 'none') { const m = tr.split(' ').map(parseFloat); tx = m[0] || 0; ty = m[1] || 0; }
      px += a.left - b.left; py += a.top - b.top;
      if (host.contains(boardEl)) { /* host flyttes sammen med brettet – ingen korreksjon */ } else { px -= tx; py -= ty; }
    }
    return [px, py];
  }
  const FX = {
    burst: (x, y, col, o) => { if (fx && fx.burst) { const [a, b] = fxPt(x, y); fx.burst(a, b, col, o); } },
    confetti: (x, y, cols, n, o) => { if (fx && fx.confetti) { const [a, b] = fxPt(x, y); fx.confetti(a, b, cols, n, o); } },
    float: (x, y, html) => { if (fx && fx.floatText) { const [a, b] = fxPt(x, y); fx.floatText(a, b, html); } },
    bubble: (x, y, text, ms) => { if (fx && fx.bubble) { const [a, b] = fxPt(x, y); fx.bubble(a, b, text, ms); } },
    shake: (p, ms) => { if (!reduced && fx && fx.shake) fx.shake(p, ms); },
  };
  const spriteAt = (r, c) => { const t = view[r] && view[r][c]; return t ? sprites.get(t.id) : null; };
  const centroid = cells => { let x = 0, y = 0; for (const [r, c] of cells) { x += c + .5; y += r + .5; } return [x / cells.length, y / cells.length]; };

  // jubel: hendene opp (sammenholdte hender løftes sammen), to små hopp
  function cheer(sp, r, c) {
    const D = 560;
    anim(sp, D, (k, s, local) => {
      s.x = c; s.y = r;
      const o = idlePose(s), by0 = o.by || 0;
      const L0 = o.LH || DEF_LH(by0), R0 = o.RH || DEF_RH(by0);
      const tgt = (p, def) => (p && (p[0] <= 8 || p[0] >= 92) ? [p[0], 14] : def);
      const LT = tgt(o.LH, [30, 12]), RT = tgt(o.RH, [70, 12]);
      const up = smooth(local / 110);
      o.LH = lerpP(L0, LT, up); o.RH = lerpP(R0, RT, up); o.straight = up > .6;
      // to hopp: 110–330 og 330–540 ms
      let h = 0, crouch = 0;
      if (local < 110) crouch = smooth(local / 110) * 2.5;
      else if (local < 330) { const u = (local - 110) / 220; h = Math.sin(Math.PI * u) * .13; crouch = u > .85 ? (u - .85) / .15 * 2 : 0; }
      else if (local < 540) { const u = (local - 330) / 210; h = Math.sin(Math.PI * u) * .085; crouch = u < .12 ? (1 - u / .12) * 2 : u > .85 ? (u - .85) / .15 * 1.5 : 0; }
      else crouch = (1 - (local - 540) / 20) * 1.5;
      s.y = r - h;
      o.by = (h > 0.01 ? -2.5 : 0) + crouch;
      if (h > 0.01) { if (!(o.LF && o.LF[1] < 90)) o.LF = [45.5, 95]; if (!(o.RF && o.RF[1] < 90)) o.RF = [54.5, 95]; o.shadow = false; o.rot = null; }
      o.face = 'open'; o.blink = 0;
      s.lastLH = o.LH; s.lastRH = o.RH;          // hopp ut fortsetter fra akkurat disse hendene
      return [svgOf(s.tile, o)];
    });
  }
  // hopp opp og ut (ikke «pop»): sats, så opp og ut med armene i været, bleknende
  function hopOut(sp, r, c, delay, dirx, o2 = {}) {
    const D = o2.dur || 470, col = COLS[sp.tile.color];
    const L0 = sp.lastLH || [36, 14], R0 = sp.lastRH || [64, 14];
    sp.lastLH = sp.lastRH = null;
    sp.dying = true;
    anim(sp, D, (k, s) => {
      s.x = c; s.y = r; s.z = 300;
      const o = { face: 'happy', blink: 0 };
      if (k < .17) {
        const u = smooth(k / .17);
        o.by = u * 5; o.LH = lerpP(L0, [31, 76], u); o.RH = lerpP(R0, [69, 76], u);
      } else {
        // opp og ut: blekner tidlig, så den aldri ligger halvgjennomsiktig oppå figuren over
        const q = (k - .17) / .83, e = outQ(q);
        s.y = r - .9 * e; s.x = c + dirx * .2 * q;
        s.rot = dirx * 11 * q; s.sc = 1 - .14 * q; s.op = 1 - smooth((q - .08) / .42);
        const u = smooth(q / .25);
        o.by = lerp(5, -3, u); o.LH = lerpP([31, 76], [29, 10], u); o.RH = lerpP([69, 76], [71, 10], u); o.straight = true;
        o.LF = [46, 96]; o.RF = [54, 96]; o.shadow = false;
      }
      return [svgOf(s.tile, o, 0, 1, o2.raw)];
    }, { delay, kill: true, cues: [{ at: D * .17, fn: () => { FX.burst(c + .5, r + .96, col, { n: 6, radius: 16, power: .7 }); } }] });
  }
  // kastes ut i en bue (spesialeffekter)
  function fling(sp, r, c, delay, vx, vy, spin, o2 = {}) {
    const D = o2.dur || 640, g = o2.g ?? 9, f0 = o2.fade ? o2.fade[0] : .35, f1 = o2.fade ? o2.fade[1] : .65, shr = o2.shrink ?? .18;
    sp.dying = true;
    anim(sp, D, (k, s, local) => {
      const t = Math.max(0, local) / 1000;
      s.x = c + vx * t; s.y = r + vy * t + .5 * g * t * t; s.rot = spin * t; s.z = 320;
      s.sc = 1 - shr * outQ(k); s.op = 1 - smooth((k - f0) / f1);
      const f = Math.sin(local / 40), u = smooth(local / 90);      // armene glir opp (ingen hopp i posen)
      return [svgOf(s.tile, { LH: lerpP(DEF_LH(0), [26 + f * 3, 14], u), RH: lerpP(DEF_RH(0), [74 - f * 3, 12], u), LF: [42, 95], RF: [58, 95], face: 'open', shadow: false, straight: u > .6, blink: 0 })];
    }, { delay, kill: true });
  }

  async function playMatch(ev, ctx) {
    matchA = analysisOf(view); poseDirty = true;
    renderHints(matchA, true, true);
    A_().clasp();
    ctx.groups = ev.groups.map(g => ({ ...g, ctr: centroid(g.cells) }));
    ctx.cellGroup = new Map();
    for (const g of ctx.groups) for (const [r, c] of g.cells) ctx.cellGroup.set(r * N + c, g);
    if (ctx.slow) { const all = ev.groups.flatMap(g => g.cells); const [x, y] = centroid(all); setZoom(1.035, x, y); }
    await wait(ctx.casc === 1 ? 150 : 260);         // de ser treffet og tar tak
    const total = ev.groups.reduce((a, g) => a + g.cells.length, 0);
    A_().hei(ctx.casc);
    if (total >= 6 || ev.groups.length >= 3) A_().cheer(Math.min(12, total));
    try { if (total >= 8 && navigator.vibrate) navigator.vibrate(18); } catch (e) {}
    mood = { focus: ctx.groups.map(g => g.ctr), t0: T, t1: 0 };
    for (const g of ctx.groups) for (const [r, c] of g.cells) { const sp = spriteAt(r, c); if (sp) cheer(sp, r, c); }
    ctx.groups.forEach((g, i) => {
      const tags = [g.sq ? `${g.sq}×${g.sq}` : '', g.chain > 1 ? `kjede ×${g.chain}` : '', ctx.casc > 1 ? `kombo ×${ctx.casc}` : ''].filter(Boolean).join(' · ');
      setTimeout(() => FX.float(g.ctr[0], g.ctr[1] - .1, `+${g.points}` + (tags ? `<small>${tags}</small>` : '')), DUR(120 + i * 70) / speed());
      for (const sp of g.cells) ctx.colorCount[g.color] = (ctx.colorCount[g.color] || 0) + 1;
    });
    await wait(560);
  }
  async function playRemove(ev, ctx) {
    if (ev.reason === 'special') {          // animert av activate – bare rydd
      for (const [r, c] of ev.cells) { const t = view[r][c]; if (!t) continue; const sp = sprites.get(t.id); if (sp && !sp.dying) hopOut(sp, r, c, 0, 0); view[r][c] = null; }
      reindex();
      return;
    }
    renderHints(null, false, false);
    let any = false, maxDelay = 0;
    for (const [r, c] of ev.cells) {
      const t = view[r][c]; if (!t) continue;
      const sp = sprites.get(t.id);
      const g = ctx.cellGroup && ctx.cellGroup.get(r * N + c);
      const ctr = g ? g.ctr : [c + .5, r + .5];
      const dx = c + .5 - ctr[0], dy = r + .5 - ctr[1], d = Math.hypot(dx, dy);
      const delay = Math.min(170, d * 48);
      maxDelay = Math.max(maxDelay, delay);
      if (sp) { hopOut(sp, r, c, delay, d > .3 ? clamp(dx / d, -1, 1) : 0); any = true; }
      view[r][c] = null;
    }
    reindex();
    // figurer i treffet som blir stående (spesialer som straks utløses / blir laget): hendene slipper mykt
    if (ctx.groups) for (const g of ctx.groups) for (const [r, c] of g.cells) {
      const sp = spriteAt(r, c); if (!sp || sp.dying || !sp.lastLH) continue;
      const L0 = sp.lastLH, R0 = sp.lastRH; sp.lastLH = sp.lastRH = null;
      anim(sp, 260, (k, s) => {
        s.x = c; s.y = r;
        const o = idlePose(s), by0 = o.by || 0, e = smooth(k);
        o.LH = lerpP(L0, o.LH || DEF_LH(by0), e); o.RH = lerpP(R0, o.RH || DEF_RH(by0), e); o.straight = e < .3; o.face = 'happy';
        return [svgOf(s.tile, o)];
      });
    }
    if (any) A_().whoosh(.32);
    await wait(maxDelay + (ctx.nextType === 'activate' ? 140 : 260));
  }

  // ── spesialene ──
  async function playActivate(ev, ctx) {
    const sp = spriteAt(ev.r, ev.c);
    setSlow(true); ctx.slowSpecial = true;
    setZoom(1.05, ev.c + .5, ev.r + .5);
    renderHints(null, false, false);
    const cellsSp = ev.cells.map(([r, c]) => ({ r, c, sp: spriteAt(r, c) })).filter(x => x.sp);
    if (ev.points) setTimeout(() => FX.float(ev.c + .5, ev.r + .2, `+${ev.points}<small>${NAMES[ev.kind] || ''}</small>`), DUR(260) / speed());
    if (!sp) { await wait(200); return; }
    sp.dying = true;
    switch (ev.kind) {
      case 'bearer': return bearer(ev, sp, cellsSp);
      case 'conductor': return conductor(ev, sp, cellsSp);
      case 'acrobat': return acrobat(ev, sp, cellsSp);
      case 'circus': return circus(ev, sp, cellsSp);
      default: hopOut(sp, ev.r, ev.c, 0, 0); for (const x of cellsSp) hopOut(x.sp, x.r, x.c, 40, 0); await wait(400);
    }
  }
  // Bæreren: setter seg på huk, løfter – hele kolonnen bæres opp og ut
  async function bearer(ev, sp, cells) {
    const { r, c } = ev, all = [{ r, c, sp, me: true }, ...cells];
    const rMax = Math.max(...all.map(x => x.r));
    const SQ = 240, LIFT = 700, dist = rMax + 1.4;
    A_().stomp();
    const lift = local => { if (local < SQ) return 0; const u = clamp01((local - SQ) / LIFT); return .22 * outQ(clamp01(u / .2)) + inQ(u) * (dist - .22); };
    for (const x of all) {
      x.sp.dying = true;
      anim(x.sp, SQ + LIFT, (k, s, local) => {
        s.x = x.c; s.y = x.r - lift(local); s.z = 300 + (N - x.r);
        const u = smooth(local / SQ);
        if (x.me) {
          const push = smooth((local - SQ) / 110);
          const o = { face: 'strain', LH: lerpP(DEF_LH(0), [41, 9], u), RH: lerpP(DEF_RH(0), [59, 9], u), straight: u > .7,
            by: u * 7 * (1 - push), LF: [41, 95], RF: [59, 95], shadow: local < SQ + 60 };
          return [svgOf(s.tile, o)];
        }
        const sway = local > SQ ? Math.sin((local - SQ) / 90 + x.r) * 3 * smooth((local - SQ) / 200) : 0;
        s.rot = sway;
        const o = { face: 'open', LH: lerpP(DEF_LH(0), [31, 9], u), RH: lerpP(DEF_RH(0), [69, 9], u), straight: u > .7,
          LF: [46, 95], RF: [54, 95], ly: x.r < r ? 1.8 * u : -1.8 * u, shadow: local < SQ };
        return [svgOf(s.tile, o)];
      }, { kill: true, cues: x.me ? [{ at: SQ, fn: () => { FX.burst(c + .5, r + .97, '#e9dcc6', { n: 6, radius: 22, power: .8 }); A_().whoosh(.6); FX.shake(3, 220); } }] : [] });
    }
    await wait(SQ + LIFT * .72);
  }
  // Dirigenten: dirigerer, og hele fargen marsjerer ut til nærmeste sidekant i takt
  async function conductor(ev, sp, cells) {
    const { r, c } = ev, CON = 400, SPD = 7;
    A_().hei(4);
    anim(sp, CON + 520, (k, s, local) => {
      s.x = c; s.y = r; s.z = 310;
      const w = local / 1000 * TAU * 2.4;
      if (local < CON + 260) {
        const up = smooth(local / 140);
        const RH = [70 + Math.sin(w) * 5, 18 + Math.cos(w) * 7], LH = [30 - Math.sin(w) * 2, 34 + Math.cos(w) * 3];
        const o = { face: 'open', RH: lerpP(DEF_RH(0), RH, up), LH: lerpP(DEF_LH(0), LH, up), by: -Math.abs(Math.sin(w)) * 1.6, lx: .8, ly: -.8 };
        return [svgOf(s.tile, o)];
      }
      // bukk
      const b = smooth((local - CON - 260) / 200);
      const o = { face: 'happy', lean: 0, LH: [40, 80], RH: [60, 80], by: b * 4, tilt: b * 14, ly: 1.6 * b };
      return [svgOf(s.tile, o)];
    }, { then: s => { hopOut(s, r, c, 0, 0); } });
    sp.dying = true;
    let maxT = 0;
    for (const x of cells) {
      const dir = x.c < c ? -1 : x.c > c ? 1 : (x.c < (N - 1) / 2 ? -1 : 1);
      const dist = dir < 0 ? x.c + 1.2 : N - x.c + .2;
      const start = CON + Math.min(160, Math.hypot(x.c - c, x.r - r) * 28);
      const marchMs = 1000 * (dist / SPD) + 120;
      maxT = Math.max(maxT, start + marchMs);
      const dx = c - x.c, dy = r - x.r, dd = Math.hypot(dx, dy) || 1;
      anim(x.sp, start + marchMs, (k, s, local) => {
        s.z = 290;
        if (local < start) {           // lytter, vender seg mot dirigenten og nikker i takt
          s.x = x.c; s.y = x.r;
          const o = idlePose(s), w = smooth(local / 160), beat = Math.abs(Math.sin(local / 1000 * TAU * 2.4));
          o.lx = lerp(o.lx || 0, dx / dd * 2, w); o.ly = lerp(o.ly || 0, dy / dd * 1.6, w); o.hx = lerp(o.hx ?? 50, 50 + dx / dd * 2.4, w);
          o.by = (o.by || 0) - beat * 1.4 * w; o.face = 'happy';
          return [svgOf(s.tile, o)];
        }
        const t = (local - start) / 1000, ramp = Math.min(t, .12);
        const d = SPD * (t - ramp / 2);                     // myk start
        s.x = x.c + dir * Math.max(0, d); s.y = x.r;
        const ph = Math.max(0, d) * TAU * .95;
        return [svgOf(s.tile, walkPose(ph, { by: -0.6 - (1 - Math.abs(Math.sin(ph))) * 1.8 }), 1, dir), dir < 0 ? 'L' : 'R'];
      }, { kill: true });
      x.sp.dying = true;
    }
    await wait(CON);
    FX.shake(5, 420); A_().stomp();
    setTimeout(() => A_().stomp(), DUR(210) / speed()); setTimeout(() => A_().stomp(), DUR(420) / speed());
    await wait(Math.max(300, maxT - CON - 260));
  }
  // Akrobaten: salto bort til nærmeste ende, så hjul tvers over raden – alle den passerer, sendes ut
  async function acrobat(ev, sp, cells) {
    const { r, c } = ev;
    const near = c <= (N - 1) / 2 ? 0 : N - 1, dir = near === 0 ? 1 : -1;
    const legA = Math.abs(c - near), A_MS = legA ? 300 + legA * 40 : 200;
    const SPD = 8.5, span = N + .4, B_MS = span / SPD * 1000, ROT = 1.2;
    A_().whoosh(.5);
    const cues = [];
    const hit = new Map(cells.map(x => [x.c, x]));
    for (const x of cells) {
      const at = A_MS + Math.max(0, (Math.abs(x.c - near) - .45)) / SPD * 1000;
      cues.push({ at, fn: () => { fling(x.sp, x.r, x.c, 0, dir * 2.3, -4.2, dir * 520, { dur: 620 }); A_().pop(); FX.burst(x.c + .5, x.r + .5, COLS[x.sp.tile.color], { n: 6, radius: 20 }); } });
      x.sp.dying = true;
      // de som venter ser på akrobaten
      anim(x.sp, at + 10, (k, s) => { s.x = x.c; s.y = x.r; const o = idlePose(s); o.lx = c < x.c ? -1.8 : 1.8; o.face = 'open'; return [svgOf(s.tile, o)]; });
    }
    const X = { LH: [13, 20], RH: [87, 20], LF: [31, 96], RF: [69, 96], straight: true, face: 'happy', shadow: false, blink: 0 };
    anim(sp, A_MS + B_MS, (k, s, local) => {
      s.z = 340;
      if (local < A_MS) {
        const u = local / A_MS, e = smooth(u);
        s.x = lerp(c, near, e); s.y = r - .8 * Math.sin(Math.PI * u);
        s.rot = (legA ? -dir : dir) * 360 * e;
        const tuck = Math.sin(Math.PI * u);
        return [svgOf(s.tile, { ...X, LH: lerpP([30, 30], [13, 20], 1 - tuck), RH: lerpP([70, 30], [87, 20], 1 - tuck), LF: lerpP([44, 90], [31, 96], 1 - tuck), RF: lerpP([56, 90], [69, 96], 1 - tuck) })];
      }
      const d = SPD * (local - A_MS) / 1000;
      s.x = near + dir * d; s.y = r - .1 * Math.abs(Math.sin(Math.PI * d / ROT));
      s.rot = dir * 360 * d / ROT;
      return [svgOf(s.tile, X)];
    }, { kill: true, cues: [{ at: A_MS, fn: () => A_().whoosh(.7) }, ...cues] });
    await wait(A_MS + B_MS * .8);
  }
  // Sirkus: lades opp og smeller som en konfettikanon – alt i 5×5 blåses ut
  async function circus(ev, sp, cells) {
    const { r, c } = ev, CH = 440;
    A_().whoosh(.45);
    anim(sp, CH + 260, (k, s, local) => {
      s.x = c; s.y = r; s.z = 360;
      if (local < CH) {
        const u = local / CH;
        s.sc = 1 + .2 * inQ(u); s.rot = Math.sin(local / 1000 * TAU * (5 + u * 9)) * 6 * u;
        return [svgOf(s.tile, { face: 'strain', LH: [41, 70], RH: [59, 70], by: 3 * u, LF: [44, 95], RF: [56, 95] })];
      }
      const u = (local - CH) / 260;
      s.sc = 1.2 - .2 * backOut(u, 2.4); s.rot = 0;
      return [svgOf(s.tile, { face: 'open', LH: [26, 10], RH: [74, 10], straight: true, by: -2 })];
    }, { then: s => hopOut(s, r, c, 0, 0) });
    sp.dying = true;
    for (const x of cells) {
      const dx = x.c - c, dy = x.r - r;
      anim(x.sp, CH, (k, s, local) => {
        s.x = x.c + Math.sin(local / 23 + x.c) * .008 * k; s.y = x.r;
        const o = idlePose(s), d = Math.hypot(dx, dy) || 1;
        o.lx = -dx / d * 2; o.ly = -dy / d * 1.6; o.face = 'open'; o.hx = 50 - dx / d * 2;
        return [svgOf(s.tile, o)];
      });
      x.sp.dying = true;
    }
    await wait(CH);
    const cols = [...new Set([sp.tile.color, ...cells.map(x => x.sp.tile.color)])].map(i => COLS[i]);
    FX.confetti(c + .5, r + .45, cols, 110);
    FX.burst(c + .5, r + .5, HONEY, { n: 14, radius: 70, power: 1.6 });
    FX.shake(10, 520);
    A_().stomp(); A_().cheer(10);
    try { navigator.vibrate && navigator.vibrate([20, 30, 30]); } catch (e) {}
    for (const x of cells) {
      const dx = x.c - c, dy = x.r - r, d = Math.hypot(dx, dy) || 1;
      // korte, raske kast som krymper og blekner tidlig – ingen store figurer som seiler over hele brettet
      const v = Math.max(1.6, 3.6 - d * .45);
      fling(x.sp, x.r, x.c, d * 22, dx / d * v, dy / d * v - 2, (dx >= 0 ? 1 : -1) * (200 + (x.r * 7 + x.c * 13) % 5 * 40), { dur: 460, fade: [.08, .42], shrink: .5 });
    }
    await wait(560);
  }

  async function playSpecialCreated(ev) {
    const t = view[ev.r] && view[ev.r][ev.c];
    if (!t || t.id !== ev.tileId) return;
    t.kind = ev.kind;
    const sp = sprites.get(t.id); if (!sp) return;
    sp.tile = t;
    const { r, c } = ev, col = COLS[t.color];
    A_().star(2);
    FX.burst(c + .5, r + .5, col, { n: 12, radius: 42, power: 1.2 });
    FX.bubble(c + .5, r + .05, `${NAMES[ev.kind] || 'Spesial'}!`, 1300);
    anim(sp, 560, (k, s, local) => {
      s.x = c; s.y = r - Math.sin(Math.PI * clamp01(local / 380)) * .14; s.z = 280;
      s.sc = k < .32 ? 1 + .3 * outC(k / .32) : 1.3 - .3 * backOut((k - .32) / .68, 2.2);
      const u = smooth(local / 120), dn = smooth((local - 400) / 160);
      const o = { face: 'happy', LH: lerpP(DEF_LH(0), [28, 14], u * (1 - dn)), RH: lerpP(DEF_RH(0), [72, 14], u * (1 - dn)), straight: u > .6 && dn < .4, shadow: s.y > r - .02 };
      return [svgOf(s.tile, o)];
    });
    await wait(360);
  }
  async function playStubborn(ev) {
    for (const id of ev.tileIds) {
      const rc = cellOf.get(id); if (!rc) continue; const [r, c] = rc, t = view[r][c], sp = sprites.get(id); if (!sp) continue;
      FX.burst(c + .79, r + .12, '#b9b4c6', { n: 7, radius: 16 });
      anim(sp, 420, (k, s, local) => {
        s.x = c; s.y = r;
        if (local < 200) { const o = idlePose(s); return [svgOf({ ...s.tile, stubborn: true }, o)]; }   // fortsatt sta et øyeblikk
        const u = (local - 200) / 220, sh = Math.sin(u * TAU * 2) * (1 - u);
        const o = idlePose(s), by0 = o.by || 0, e = smooth(u / .7);   // armene løses mykt ut av korset
        o.LH = lerpP([61, 57 + by0], o.LH || DEF_LH(by0), e); o.RH = lerpP([39, 59 + by0], o.RH || DEF_RH(by0), e);
        o.hx = 50 + sh * 3.2; o.lx = sh * 1.6; o.face = 'grumpy';
        return [svgOf(s.tile, o)];
      });
      t.stubborn = false; sp.tile = t;
    }
    A_().thud();
    await wait(240);
  }
  async function playWake(ev) {
    const few = ev.tileIds.length <= 2;
    for (const id of ev.tileIds) {
      const rc = cellOf.get(id); if (!rc) continue; const [r, c] = rc, t = view[r][c], sp = sprites.get(id); if (!sp) continue;
      t.sleep = false; sp.tile = t;
      if (few) FX.bubble(c + .5, r + .08, 'Oi!', 900);
      anim(sp, 440, (k, s, local) => {
        s.x = c; s.y = r - Math.sin(Math.PI * clamp01((local - 60) / 300)) * .2;
        const u = smooth(local / 140), dn = smooth((local - 300) / 140);
        const o = { by: lerp(10, 0, u), tilt: lerp(9, 0, u), face: local < 300 ? 'open' : 'smile', LH: lerpP([41, 83], [26, 36], u * (1 - dn)), RH: lerpP([59, 83], [74, 36], u * (1 - dn)),
          LF: lerpP([37, 95], [44, 95], u), RF: lerpP([63, 95], [56, 95], u), shadow: s.y > r - .02 };
        if (dn > 0) { o.LH = lerpP(o.LH, DEF_LH(0), dn); o.RH = lerpP(o.RH, DEF_RH(0), dn); }
        return [svgOf(s.tile, o, 0, 1, true)];
      });
    }
    A_().pop();
    await wait(260);
  }
  async function playCrate(ev) {
    for (const id of ev.tileIds) {
      const rc = cellOf.get(id); if (!rc) continue; const [r, c] = rc, t = view[r][c], sp = sprites.get(id); if (!sp) continue;
      t.crate = false; sp.tile = t;
      FX.burst(c + .5, r + .75, '#c98b4b', { shape: 'chip', n: 16, power: 1.1 });
      anim(sp, 460, (k, s, local) => {
        s.x = c; s.y = r - Math.sin(Math.PI * clamp01(local / 320)) * .2;
        const u = smooth(local / 120), dn = smooth((local - 320) / 140);
        const o = { face: 'happy', by: lerp(3, 0, u), LH: lerpP([31, 52], [28, 14], u * (1 - dn)), RH: lerpP([69, 52], [72, 14], u * (1 - dn)), straight: u > .6 && dn < .3, shadow: s.y > r - .02 };
        if (dn > 0) { o.LH = lerpP(o.LH, DEF_LH(0), dn); o.RH = lerpP(o.RH, DEF_RH(0), dn); }
        return [svgOf(s.tile, o, 0, 1, true) + crateBreak(local)];
      });
    }
    A_().thud(); A_().stomp();
    await wait(300);
  }

  // kassen knuses: plankene sprekker fra hverandre, faller og blekner (i stedet for å forsvinne brått)
  function crateBreak(local) {
    const k = clamp01(local / 300); if (k >= 1) return '';
    const e = outQ(k), op = (1 - smooth((k - .25) / .75)).toFixed(3);
    const pl = (y, h, i) => {
      const dx = [-16, 14, -10][i] * e, dy = (-10 + i * 4) * e + 60 * k * k, rot = [-24, 20, -14][i] * e;
      return `<g transform="translate(${dx.toFixed(1)},${dy.toFixed(1)}) rotate(${rot.toFixed(1)} 50 ${y + h / 2})"><rect x="11" y="${y}" width="78" height="${h}" rx="2" fill="#8a5a2b"/><rect x="14" y="${y + 1.5}" width="72" height="${h - 3}" rx="1.6" fill="#c98b4b"/></g>`;
    };
    return `<g opacity="${op}">${pl(51, 15.6, 0)}${pl(67, 14.6, 1)}${pl(82, 15, 2)}</g>`;
  }

  // påfyll: én rute per steg. Gå inn fra siden, hopp opp nedenfra, skli ned i tau ovenfra.
  async function playFill(ev, prevIds, nextIds) {
    const byId = new Map(); for (const row of view) for (const t of row) if (t) byId.set(t.id, t);
    const items = [];
    for (const m of ev.moves) { const t = byId.get(m.tileId); if (t) items.push({ tile: t, from: m.from, to: m.to }); }
    for (const s of ev.spawns) items.push({ tile: { ...s.tile }, from: s.from, to: s.to, spawn: true });
    // ny view
    for (const it of items) if (!it.spawn && view[it.from[0]] && view[it.from[0]][it.from[1]] === it.tile) view[it.from[0]][it.from[1]] = null;
    for (const it of items) view[it.to[0]][it.to[1]] = it.tile;
    reindex();
    for (const it of items) {
      let sp = sprites.get(it.tile.id);
      if (!sp) { sp = makeSprite(it.tile); sp.x = it.from[1]; sp.y = it.from[0]; }
      sp.tile = it.tile; sp.dying = false;
      const wasMoving = prevIds.has(it.tile.id), willMove = nextIds.has(it.tile.id);
      const ease = wasMoving && willMove ? (k => k) : wasMoving ? easeEnd : willMove ? easeStart : smooth;
      const [r0, c0] = it.from, [r1, c1] = it.to, dx = c1 - c0, dy = r1 - r0;
      const walk0 = sp.walk || 0;
      anim(sp, STEP_MS, (k, s) => {
        const e = ease(k);
        s.x = c0 + dx * e; s.y = r0 + dy * e; s.z = 0; s.rot = 0; s.sc = 1; s.op = 1;
        if (dx) {
          s.walk = walk0 + e; s.rope = -1;
          const ph = s.walk * Math.PI * 2;
          return [svgOf(s.tile, walkPose(ph), 1, dx), dx < 0 ? 'L' : 'R'];
        }
        if (dy < 0) {                    // hopper opp
          s.rope = -1;
          const hop = Math.sin(Math.PI * k);
          s.y -= hop * .16;
          const crouch = !wasMoving && k < .2 ? (1 - k / .2) * 3 : !willMove && k > .8 ? (k - .8) / .2 * 3 : 0;
          return [svgOf(s.tile, { LH: [31, 10], RH: [69, 10], straight: true, LF: [46, 95], RF: [54, 95], by: crouch - hop * 2, face: 'open', ly: -1.6, shadow: false })];
        }
        // sklir ned i tau
        s.rope = c0;
        return [svgOf(s.tile, ROPE_POSE)];
      }, { then: s => { if (!willMove) land(s, dx ? 'walk' : dy < 0 ? 'hop' : 'rope', r1, c1); } });
    }
    await wait(STEP_MS);
  }
  // landing etter påfyll: hendene glir ned, liten fjæring i knærne (bein strake: bare kroppen synker)
  function land(sp, kind, r, c) {
    sp.walk = 0;
    if (kind === 'walk') return;          // snur seg forfra via paint()
    const L0 = kind === 'rope' ? ROPE_POSE.LH : [31, 10], R0 = kind === 'rope' ? ROPE_POSE.RH : [69, 10];
    anim(sp, 200, (k, s) => {
      s.x = c; s.y = r;
      const o = idlePose(s), by0 = o.by || 0, e = smooth(k);
      o.LH = lerpP(L0, o.LH || DEF_LH(by0), e); o.RH = lerpP(R0, o.RH || DEF_RH(by0), e);
      o.by = by0 + Math.sin(Math.PI * k) * 2.6; o.straight = e < .3;
      if (kind === 'rope') { o.ly = lerp(1.6, o.ly || 0, e); o.lx = lerp(.8, o.lx || 0, e); o.lean = lerp(ROPE_POSE.lean, o.lean || 0, e); o.LF = o.LF || lerpP(ROPE_POSE.LF, [43, 95], e); o.RF = o.RF || lerpP(ROPE_POSE.RF, [57, 95], e); }
      return [svgOf(s.tile, o)];
    });
  }

  async function playRoundEnd(ev, ctx) {
    setSlow(false); setZoom(1); tempo = 1;
    mood = null; matchA = null; poseDirty = true;
    const w = N / 2;
    if (ev.perfect) {
      A_().cheer(12);
      // to kanoner fra hjørnene, siktet innover og høyt, så konfettien regner over hele brettet
      FX.confetti(.3, N - .1, COLS.slice(0, S ? S.C : 5), 70, { angle: 22, spread: 50, power: 1.75 });
      FX.confetti(N - .3, N - .1, COLS.slice(0, S ? S.C : 5), 70, { angle: -22, spread: 50, power: 1.75 });
      FX.float(w, N * .36, `Perfekt runde!<small>+100</small>`);
      try { navigator.vibrate && navigator.vibrate([15, 40, 15]); } catch (e) {}
      await wait(380);
    }
    if (ev.unusedBonus) { FX.float(w, N * .5, `+${ev.unusedBonus}<small>ubrukte skyv</small>`); await wait(260); }
    if (ctx.quips !== false && ev.roundPoints > 0) quip(ctx);
    await wait(ev.perfect ? 500 : 200);
  }
  // en figur av fargen som ble mest reddet sier noe (snakkeboble)
  function quip(ctx) {
    let best = -1, bn = 0;
    for (const k in ctx.colorCount) if (ctx.colorCount[k] > bn) { bn = ctx.colorCount[k]; best = +k; }
    const cand = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = view[r][c]; if (t && !t.sleep && !t.crate && (best < 0 || t.color === best)) cand.push([r, c, t]); }
    if (!cand.length) return;
    cand.sort((a, b) => a[0] - b[0] || Math.abs(a[1] - (N - 1) / 2) - Math.abs(b[1] - (N - 1) / 2));
    const pick = cand[Math.min(cand.length - 1, (ctx.round || 0) % Math.min(3, cand.length))];
    const lines = QUIPS[pick[2].color] || QUIPS[0];
    const text = lines[((ctx.round || 0) + pick[2].id) % lines.length];
    FX.bubble(pick[1] + .5, pick[0] + .06, text, 1700);
  }

  // finn ut om visningen passer med hendelsene (main kan ha kalt setState etter resolveRound)
  function viewMatches(events, v) {
    for (const ev of events) {
      if (ev.type === 'match') {
        for (const g of ev.groups) for (let i = 0; i < g.cells.length; i++) {
          const [r, c] = g.cells[i], t = v[r] && v[r][c];
          if (!t || t.id !== g.tileIds[i]) return false;
        }
        return true;
      }
    }
    return true;
  }

  async function playEvents(events, o = {}) {
    if (o.fx) fx = o.fx; if (o.audio) audio = o.audio;
    if (!S || !Array.isArray(events)) return;
    if (busy) await idlePromise;
    let release; idlePromise = new Promise(r => (release = r));
    cancelDrag(true);
    busy = true; boardEl.classList.add('sb-busy');
    reduced = reducedMotion();
    if (!viewMatches(events, view) && prevView && viewMatches(events, prevView)) {
      view = copyGrid(prevView); reindex();
      const live = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = view[r][c]; if (!t) continue; live.add(t.id); let sp = sprites.get(t.id); if (!sp) sp = makeSprite(t); sp.tile = t; sp.anim = null; if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; } sp.x = c; sp.y = r; }
      for (const sp of [...sprites.values()]) if (!live.has(sp.id)) killSprite(sp);
    }
    const ctx = { casc: 0, slow: false, colorCount: {}, round: S.round, quips: o.quips };
    const fills = [];
    events.forEach((e, i) => { if (e.type === 'fillStep') fills.push(i); });
    const idsOf = e => new Set([...(e.moves || []).map(m => m.tileId), ...(e.spawns || []).map(s => s.tile.id)]);
    let fillStarted = false;
    kick();
    try {
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        ctx.nextType = events[i + 1] && events[i + 1].type;
        try { onEvent && onEvent(ev); } catch (e) { console.warn(e); }
        try { rootEl.dispatchEvent(new CustomEvent('board:event', { detail: ev })); } catch (e) {}
        switch (ev.type) {
          case 'cascade':
            if (ev.level > 1) await wait(170);          // la påfyllet sette seg
            ctx.casc = ev.level; fillStarted = false;
            // sakte film for kaskade 3–4 (dramatikk); deretter tar tempoet seg gradvis opp
            ctx.slow = ev.level >= 3 && ev.level <= 4;
            if (ctx.slow) setSlow(true);
            else if (ev.level >= 5 && slowOn) setSlow(false);
            tempo = ev.level >= 5 ? Math.min(TEMPO_MAX, 1 + TEMPO_STEP * (ev.level - 4)) : 1;
            break;
          case 'match': await playMatch(ev, ctx); break;
          case 'remove': await playRemove(ev, ctx); break;
          case 'activate': await playActivate(ev, ctx); break;
          case 'stubborn': await playStubborn(ev); break;
          case 'wake': await playWake(ev); break;
          case 'crate': await playCrate(ev); break;
          case 'specialCreated': await playSpecialCreated(ev); break;
          case 'fillStep': {
            if (!fillStarted) {
              fillStarted = true;
              if (mood) mood.t1 = T;
              matchA = null; poseDirty = true;
              if (ctx.slowSpecial && !ctx.slow) { setSlow(false); ctx.slowSpecial = false; }
              setZoom(1);
              await wait(60);
            }
            const prev = events[i - 1] && events[i - 1].type === 'fillStep' ? idsOf(events[i - 1]) : new Set();
            const next = events[i + 1] && events[i + 1].type === 'fillStep' ? idsOf(events[i + 1]) : new Set();
            await playFill(ev, prev, next);
            if (!(events[i + 1] && events[i + 1].type === 'fillStep')) { mood = null; }
            break;
          }
          case 'score': break;
          case 'roundEnd': await playRoundEnd(ev, ctx); break;
          default: break;
        }
      }
      await wait(120);
    } catch (e) {
      console.warn('board.playEvents', e);
    } finally {
      setSlow(false); setZoom(1); tempo = 1;
      mood = null; matchA = null;
      busy = false; boardEl.classList.remove('sb-busy');
      // synk med motorens tilstand (skal allerede være lik)
      const st = pendingState || S; pendingState = null;
      resync(st);
      release();
    }
  }
  let idlePromise = Promise.resolve();
  function resync(state) {
    S = state;
    const nv = copyGrid(state.grid);
    let same = true;
    for (let r = 0; r < N && same; r++) for (let c = 0; c < N; c++) {
      const a = view[r] && view[r][c], b = nv[r][c];
      if ((a && a.id) !== (b && b.id) || (a && b && (a.kind !== b.kind || !!a.sleep !== !!b.sleep || !!a.crate !== !!b.crate || !!a.stubborn !== !!b.stubborn || a.color !== b.color))) { same = false; break; }
    }
    if (!same) { setState(state, { force: true }); return; }
    view = nv; reindex();
    for (const row of view) for (const t of row) if (t) { const sp = sprites.get(t.id); if (sp) sp.tile = t; }
    for (const sp of [...sprites.values()]) if (!cellOf.has(sp.id) && !sp.anim) killSprite(sp);
    buildBg();
    updateHints();
  }

  // ─────────── offentlig API ───────────
  const api = {
    el: wrap,
    setState,
    setLook(l) { look = l || { hood: 'bear' }; redrawAll(); kick(); },
    setInputEnabled(b) { inputOn = !!b; boardEl.classList.toggle('sb-off', !inputOn); if (!inputOn && drag && !drag.snap) cancelDragSoft(); },
    playEvents,
    attach(o = {}) { if (o.fx) fx = o.fx; if (o.audio) audio = o.audio; },
    undo() {
      if (!S || busy) return false;
      if (!engineUndo(S)) return false;
      setState(S, { animate: true });
      try { onChange && onChange(S); } catch (e) { console.warn(e); }
      return true;
    },
    cellCenter(r, c) { const [x, y] = fxPt(c + .5, r + .5); return { x, y }; },
    // fullfør et skyv som er sluppet men fortsatt snapper på plass (kalles før runden kjøres / angre),
    // så et raskt trykk på «Ferdig» rett etter slipp ikke mister skyvet. Et dra som ikke er sluppet, avbrytes.
    finishDrag() {
      if (!drag) return;
      if (drag.snap) { drag.snap.t0 = -1e9; stepDrag(performance.now()); }
      else cancelDrag(true);
      kick();
    },
    get busy() { return busy; },
    get _T() { return T; },
    destroy() {
      destroyed = true; if (raf) cancelAnimationFrame(raf); raf = 0;
      boardEl.removeEventListener('pointerdown', onDown); boardEl.removeEventListener('pointermove', onMove);
      boardEl.removeEventListener('pointerup', onUp); boardEl.removeEventListener('pointercancel', onUp);
      boardEl.removeEventListener('lostpointercapture', onUp);
      for (const w of waiters) w.res(); waiters.length = 0;
      wrap.remove(); sprites.clear();
    },
  };
  // avbryt dra mykt: linja glir tilbake
  function cancelDragSoft() {
    const d = drag;
    if (!d.axis || d.dead) { drag = null; hl.style.opacity = 0; boardEl.classList.remove('sb-dragging'); return; }
    d.raw = 0; d.snap = { from: d.off, to: 0, t0: performance.now(), dur: 200 }; hl.style.opacity = 0;
  }

  kick();
  return api;
}

// main.js – oppstart og kobling: motor + brett + effekter + lyd + baner + lagring + skjermer.
// ui.js eier skjermene og lagring av fremgang (ui.result lagrer selv). Her lages spill-tilstanden, brettet og effektene,
// og runden kjøres: resolveRound -> board.playEvents -> replikker -> HUD -> (Festparade) -> (fortsett-tilbud) -> (resultat).
// Hjelpemidler (hammer, +1 skyv, stokk om) brukes her: motoren endrer tilstanden, brettet spiller av, ui trekker fra
// beholdningen (store).

import * as engine from './engine.js';
import * as figures from './figures.js';
import * as store from './store.js';
import * as levels from './levels.js';
import { createBoard } from './board.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';

const vibrate = p => { try { navigator.vibrate?.(p); } catch (e) {} };
const wait = ms => new Promise(r => setTimeout(r, ms));

const audio = createAudio();
const root = document.getElementById('app');
// sjeldne figurer: figures må vite hvilket utseende hver id har
try { if (Array.isArray(levels.RARES)) figures.setRares?.(levels.RARES); } catch (e) { console.warn(e); }

// innstillinger (ui.data.settings): fargeblind-symboler og rask avspilling
const settings = () => { try { return ui.data?.settings || {}; } catch (e) { return {}; } };
const fastOn = () => !!settings().fast;
const PACE = () => (fastOn() ? 1 / 1.6 : 1);                 // ventetider mellom avspilling og replikker/resultat
// utseendet til brettet: ui.look() ({hood, outfit, colorblind}); fargeblind fra innstillingene hvis ui ikke tar det med
function lookNow() {
  let l = {};
  try { l = ui.look() || {}; } catch (e) {}
  return l.colorblind == null ? { ...l, colorblind: !!settings().colorblind } : l;
}
// streak-bonus: spesial på brettet fra start (ikke på dagens bane / opplæring)
function startSpecialFor(level) {
  if (level.daily || (Array.isArray(level.tutorial) && level.tutorial.length)) return null;
  const n = (() => { try { return ui.data?.winStreak | 0; } catch (e) { return 0; } })();
  // store.startSpecialFor (kontrakten); reserve med samme regel: 3 → Lifter, 5 → Acrobat, 8+ → Conductor
  try { if (typeof store.startSpecialFor === 'function') return store.startSpecialFor(n) || null; } catch (e) { return null; }
  return n >= 8 ? 'conductor' : n >= 5 ? 'acrobat' : n >= 3 ? 'bearer' : null;
}
const rareById = id => { try { return (levels.RARES || []).find(r => r.id === id) || null; } catch (e) { return null; } };

// Én aktiv runde om gangen. `session` byttes ut når en ny bane startes eller spill-skjermen forlates,
// så sene tidtakere/avspillinger fra et gammelt spill aldri rører det nye.
let session = null;

function endSession() {
  const s = session; if (!s) return;
  session = null;
  s.dead = true;
  for (const t of s.timers) clearTimeout(t.id);
  s.timers.clear();
  offTap(s);
  try { audio.parade?.(false); } catch (e) {}
  try { hint(s, null); } catch (e) {}
  try { s.board?.destroy(); } catch (e) { console.warn(e); }
  try { s.fx?.destroy?.(); } catch (e) { console.warn(e); }
}

// Tidtakere for en økt står stille mens spillet er pauset (menyen er åpen, fanen er skjult) og fortsetter derfra.
function later(s, fn, ms) {
  const t = { id: 0, t0: 0, remain: Math.max(0, ms) };
  t.arm = () => { t.t0 = performance.now(); t.id = setTimeout(() => { s.timers.delete(t); if (!s.dead) fn(); }, t.remain); };
  t.cancel = () => { clearTimeout(t.id); s.timers.delete(t); };
  s.timers.add(t);
  if (!s.paused) t.arm();
  return t;
}
const swait = (s, ms) => new Promise(r => later(s, r, ms));   // ventetid som står stille i pausen

// ---- pause: menyen (ui kaller deps.onPause) og skjult fane. Brett, effekter, liv, lyd-marsj og tidtakere fryses.
function setPaused(s, reason, on) {
  if (!s || s.dead) return;
  if (on) s.pauseWhy.add(reason); else s.pauseWhy.delete(reason);
  const want = s.pauseWhy.size > 0;
  if (want === !!s.paused) return;
  s.paused = want;
  for (const t of s.timers) { if (want) { clearTimeout(t.id); t.remain = Math.max(0, t.remain - (performance.now() - t.t0)); } else t.arm(); }
  try { s.board?.pause?.(want); } catch (e) { console.warn(e); }
  try { s.fx?.pause?.(want); } catch (e) { console.warn(e); }
  try { audio.pause?.(want); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (session) setPaused(session, 'hidden', document.hidden); });


// ---- skjermleser: én setning etter hver runde (engine.summarizeRound + målframdrift), via ui.announce
const COLOR_PL = ['reds', 'yellows', 'greens', 'blues', 'purples', 'oranges'];
const GOAL_NOUN = { score: 'points', rescue: 'figures', chain: 'chains', square: 'squares', special: 'specials', wake: 'sleepers woken', crate: 'crates smashed',
  paint: 'squares decorated', home: 'travellers home', guard: 'guards sent off', umbrella: 'umbrellas popped', snow: 'snowy squares cleared', snowman: 'snowmen melted' };
const GOAL_ONE = { chain: 'chain', square: 'square', special: 'special', wake: 'sleeper woken', crate: 'crate smashed', paint: 'square decorated', home: 'traveller home',
  guard: 'guard sent off', umbrella: 'umbrella popped', snow: 'snowy square cleared', snowman: 'snowman melted' };
const goalNoun = (g, n) => (g.type === 'rescue' && g.color != null ? COLOR_PL[g.color] || 'figures' : (n === 1 && GOAL_ONE[g.type]) || GOAL_NOUN[g.type] || g.type);
function roundSpeech(sum, state) {
  const bits = [];
  bits.push(sum.matches ? `${sum.matches} ${sum.matches === 1 ? 'match' : 'matches'}` : 'No matches');
  if (sum.bestChain > 1) bits.push(`chain ×${sum.bestChain}`);
  if (sum.cascades > 1) bits.push(`cascade ×${sum.cascades}`);
  if (sum.specials) bits.push(`${sum.specials} special${sum.specials > 1 ? 's' : ''}`);
  if (sum.points) bits.push(`+${sum.points} points`);
  for (const g of sum.gains || []) if (g.n > 0 && g.type !== 'score') bits.push(`${g.n} ${g.type === 'rescue' ? (g.color != null ? (g.n === 1 ? COLOR_PL[g.color].replace(/s$/, '') : COLOR_PL[g.color]) : 'figures') + ' rescued' : goalNoun(g, g.n)}`);
  let text = bits.join(', ') + '.';
  try {
    const gp = engine.goalProgress(state).filter(g => !g.done && g.type !== 'score');
    for (const g of gp.slice(0, 3)) text += ` ${Math.min(g.have, g.n)} of ${g.n} ${goalNoun(g)}.`;
  } catch (e) {}
  if (!state.over) text += ` Round ${state.round} of ${state.level?.rounds ?? '?'}.`;
  return text;
}
function announce(text) { try { ui.announce?.(text); } catch (e) {} }

// ---- tastatur: Enter = Ferdig, Z/Backspace = Angre, H = hint (piltaster og Shift+pil tas av brettet)
document.addEventListener('keydown', e => {
  const s = session;
  if (!s || s.dead || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
  if (document.querySelector('.sheet.on')) return;                       // et ark (meny, fortsett …) er åpent
  if (!s.board.el.isConnected) return;
  const onBtn = t && t.closest && t.closest('button,a,[role=button]');
  const k = e.key;
  if (k === 'Enter' && !onBtn) { if (s.running || s.state.over || s.board.busy) return; e.preventDefault(); runRound(); }
  else if (k === 'z' || k === 'Z' || (k === 'Backspace' && !onBtn)) { if (s.running || s.board.busy) return; e.preventDefault(); undoMove(); announce(`Undone. ${s.state.movesLeft} ${s.state.movesLeft === 1 ? 'slide' : 'slides'} left.`); }
  else if (k === 'h' || k === 'H') { if (s.running || s.state.over || s.board.busy) return; e.preventDefault();
    if (onHint() === false) { announce('No hint available.'); return; }
    const sh = s.hinted && s.hinted.shift;
    if (sh) announce(`Hint: slide ${sh.axis === 'row' ? 'row' : 'column'} ${sh.idx + 1} ${sh.axis === 'row' ? (sh.steps > 0 ? 'right' : 'left') : (sh.steps > 0 ? 'down' : 'up')}${Math.abs(sh.steps) > 1 ? ' ' + Math.abs(sh.steps) + ' steps' : ''}. Use Shift and arrow keys.`);
  }
});

// ---- små beskjeder over brettet: ui.hint (fra ui.js) hvis den finnes, ellers brettets eget banner
function hint(s, text, ms = 3600, opts = {}) {
  if (s) s.hintKind = text ? (opts.kind || null) : null;
  if (typeof ui.hint === 'function') { try { ui.hint(text, text ? { ms, ...opts } : undefined); return; } catch (e) { console.warn(e); } }
  try { s?.board?.note?.(text, ms); } catch (e) {}
}
// «har sett»-flagg (første gang en spesial lages, trykk-for-fart-hint …), egen nøkkel så ui sin lagring ikke overskriver dem
const SEEN_KEY = 'skyv-v2-seen';
let seenMem = null;
function seen() {
  if (seenMem) return seenMem;
  try { seenMem = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch (e) { seenMem = {}; }
  return seenMem;
}
function markSeen(k, v = true) { const d = seen(); d[k] = v; try { localStorage.setItem(SEEN_KEY, JSON.stringify(d)); } catch (e) {} }

const SPECIAL_INFO = {
  bearer: 'New: the *Lifter* – clears its column when matched',
  acrobat: 'New: the *Acrobat* – clears its row when matched',
  conductor: 'New: the *Conductor* – clears every figure of its color when matched',
  circus: 'New: the *Circus* – clears everything around it when matched',
};
const plain = t => String(t || '').replace(/\*/g, '');
// ny spesial for første gang: én linje som forklarer den (én gang per type, også om avspillingen hoppes over)
function explainSpecial(s, kind) {
  if (!SPECIAL_INFO[kind] || seen()['sp-' + kind]) return;
  markSeen('sp-' + kind);
  infoHint(s, typeof ui.hint === 'function' ? plain(SPECIAL_INFO[kind]) : SPECIAL_INFO[kind], 4200);
}
// forklaringer i kø: to nye spesialer i samme runde vises etter hverandre, ikke oppå hverandre
function infoHint(s, text, ms = 4200) {
  (s.infoQ || (s.infoQ = [])).push([text, ms]);
  if (s.infoQ.length === 1) nextInfo(s);
}
function nextInfo(s) {
  const q = s.infoQ; if (!q || s.dead) return;
  if (!q.length) { if (s.coached) { s.coachKey = null; updateCoach(s); } return; }
  const [text, ms] = q[0];
  s.hintBusyUntil = performance.now() + ms;
  hint(s, text, ms, { kind: 'info' });
  later(s, () => { q.shift(); nextInfo(s); }, ms + 150);
}

// ---- trykk under avspillingen: første trykk ×2, neste hopper over (motoren har alt regnet ut alt)
function onTap(s, kind) {
  offTap(s);
  const el = s.gameEl || root;
  s.taps = 0;
  const h = e => {
    if (s.dead || s.paused || !s.board.busy) return;
    const tg = e.target;
    if (tg.closest && (tg.closest('.sheet') || tg.closest('[data-act=menu]') || tg.closest('.hud'))) return;
    s.taps++;
    if (s.taps === 1) {
      s.board.speedUp(2);
      audio.ui?.();
      if (performance.now() > (s.hintBusyUntil || 0)) hint(s, 'Speed ×2 – tap again to skip', 1800, { kind: 'speed' });
    } else if (s.taps === 2) {
      hint(s, null);
      s.board.skip();
    }
  };
  el.addEventListener('pointerdown', h);
  s.tapOff = () => el.removeEventListener('pointerdown', h);
  // de første gangene: si at man kan trykke (bare hvis avspillingen faktisk varer litt)
  const n = seen().tapHint | 0;
  if (n < 3) {
    s.tapHintT = later(s, () => {
      if (!s.board.busy || s.taps || performance.now() < (s.hintBusyUntil || 0)) return;
      markSeen('tapHint', n + 1);
      hint(s, kind === 'parade' ? 'Tap to speed up – tap twice to skip' : 'Tap to speed up', 2200, { kind: 'speed' });
    }, kind === 'parade' ? 500 : 1100);
  }
}
function offTap(s) {
  if (s.tapOff) { s.tapOff(); s.tapOff = null; } if (s.tapHintT) { s.tapHintT.cancel(); s.tapHintT = null; }
  if (s.hintKind === 'speed') hint(s, null);          // «Tap to speed up» skal ikke henge igjen etter avspillingen
}

// ---- opplæring (level.tutorial): hånda viser skyvet på brettet, teksten står i et banner. Bare i første runde,
// og bare til banen er klart én gang. Spilleren kan skyve annerledes – da står hintet for neste steg fortsatt.
const sameShift = (a, b, N) => a && b && a.axis === b.axis && a.idx === b.idx && (((a.steps - b.steps) % N) + N) % N === 0;
function updateCoach(s) {
  if (!s || s.dead || !s.board?.coach) return;
  const tut = s.tutorial, st = s.state;
  if (!tut || st.round !== 1 || st.over || s.running || (st.extraRounds | 0) > 0) {
    if (s.coached) { s.board.coach(null); s.coached = false; s.coachKey = null; if (s.coachHint) { s.coachHint = false; hint(s, null); } }
    return;
  }
  const stack = st.undoStack || [];
  let k = 0;
  while (k < tut.length && k < stack.length && sameShift(stack[k].shift, tut[k], st.N)) k++;
  const off = stack.length > k;
  const done = s.gameEl?.querySelector('[data-act=run]');
  let spec;
  if (k >= tut.length && !off) spec = { text: tut.doneText || 'Now tap *Done*!', target: done, key: 'done' };
  else if (st.movesLeft <= 0) spec = { text: 'Out of slides – *Undo* to try the shown slide, or tap *Done*', target: done, key: 'out' + k };
  else {
    const step = tut[k];
    const ok = (() => { try { return engine.canShift(st, step.axis, step.idx); } catch (e) { return false; } })();
    spec = ok ? { text: step.text, axis: step.axis, idx: step.idx, steps: step.steps, pos: step.pos, key: `s${k}:${stack.length}` } : { text: step.text, key: 'txt' + k };
  }
  if (s.coachKey === spec.key) return;
  s.coachKey = spec.key; s.coached = true;
  // teksten: ui.hint (banneret over brettet) når det finnes – brettets eget banner bare som reserve. Hånda tegner brettet.
  if (typeof ui.hint === 'function') {
    if (!(s.infoQ && s.infoQ.length)) { hint(s, plain(spec.text), 0, { kind: 'tutorial' }); s.coachHint = true; }
    s.board.coach({ ...spec, text: '' });
  } else s.board.coach(spec);
}

function startLevel(level) {
  endSession();
  const startSpecial = startSpecialFor(level);
  const state = engine.newGame(level, { continueAfterWin: !!level.continueAfterWin, ...(startSpecial ? { startSpecial } : {}) });
  const s = { level, state, startSpecial, friends: new Set(), board: null, fx: null, timers: new Set(), dead: false, running: false, near: null, pauseWhy: new Set(), paused: false };
  session = s;
  const g = ui.game(level, state);
  const { boardEl } = g;
  s.gameEl = g.el || boardEl.closest('.screen') || root;
  // opplæringen vises til banen er klart én gang
  const tut = Array.isArray(level.tutorial) && level.tutorial.length ? level.tutorial : null;
  const cleared = (() => { try { return (ui.data?.levels?.[level.id]?.stars | 0) > 0; } catch (e) { return false; } })();
  s.tutorial = tut && !cleared ? tut : null;
  s.board = createBoard(boardEl, {
    audio,
    look: lookNow(),
    fast: fastOn(),
    // sjelden figur reddet: navnet, og om den er ny i albumet (ui.isNewFriend hvis den finnes, ellers albumet i lagringen)
    rareInfo(id) {
      const r = rareById(id);
      let isNew = false;
      if (!s.friends.has(id)) {
        try { isNew = typeof ui.isNewFriend === 'function' ? !!ui.isNewFriend(id) : !(ui.data?.album && ui.data.album[id]); } catch (e) { isNew = false; }
        s.friends.add(id);
      }
      return { name: r?.name || null, title: r?.title || null, isNew };
    },
    onShift(sh) { if (session === s) { ui.updateHud(s.state); ui.roundSummary?.(null); hintFollow(s, sh); } },
    onChange() { if (session === s) { ui.updateHud(s.state); updateCoach(s); armAutoHint(s); } },
    // låst linje: første gang per bane forklares kassene / vaktene; tom for skyv: si hva man gjør nå
    onRefuse(r) {
      if (session !== s) return;
      const now = performance.now();
      if (r.locked) {
        const by = r.by === 'guard' ? 'guard' : 'crate';
        if (!(s.lockHinted || (s.lockHinted = {}))[by]) {
          s.lockHinted[by] = true;
          infoHint(s, by === 'guard' ? 'A guard locks its row – make a match next to the guard to send it away' : 'Crates lock their row and column – match next to a crate to smash it', 4200);
        }
      }
      else if (now - (s.noSlideHint || 0) > 4000) { s.noSlideHint = now; hint(s, 'No slides left – tap Done to run the round', 2600, { kind: 'info' }); }
    },
    // HUD-poengene følger avspillingen; runde og skyv står som før runden til den er ferdig spilt av
    onEvent(ev) {
      if (session !== s || !s.before) return;
      const live = s.live;
      if (ev.type === 'fillStep' && live) { for (const sp of ev.spawns || []) live.idColor.set(sp.tile.id, sp.tile.color); return; }
      // reddede figurer telles idet de hopper ut av brettet (også de som tas av spesialer), og flyr opp til målet sitt
      if (ev.type === 'remove' && live) {
        const b = s.board.el.querySelector('.sb-board'), N = s.state.N;
        const r = b && b.getBoundingClientRect(), cs = r ? r.width / N : 0, pts = [];
        (ev.tileIds || []).forEach((id, k) => {
          const color = live.idColor.get(id); if (color == null) return;
          live.byColor[color] = (live.byColor[color] | 0) + 1;
          const [rr, cc] = ev.cells[k] || [];
          if (r && rr != null) pts.push({ x: r.left + (cc + .5) * cs, y: r.top + (rr + .45) * cs, color });
        });
        hudLive(s);
        if (ui.rescueFly && pts.length) ui.rescueFly(pts, 60);
        return;
      }
      // målikoner flyr til HUD (alle måltyper); tallene teller opp når de lander
      if (live) { try { if (goalEvent(s, ev)) return; } catch (e) { console.warn(e); } }
      if (ev.type === 'specialCreated') { explainSpecial(s, ev.kind); return; }
      if (ev.type === 'bank') { s.lastBank = ev; return; }
      if (ev.type !== 'score') return;
      if (live) live.score = ev.total;
      hudLive(s, ev.total);
    },
  });
  s.fx = createFx(s.board.el);
  s.board.attach({ fx: s.fx, audio });
  s.board.setWinter?.(!!level.winter);
  s.board.setLook(lookNow());
  s.board.setState(state);
  ui.updateHud(state, { instant: true });
  updateCoach(s);
  // streak-bonus: kort beskjed og et glimt på spesialen som står klar
  if (state.startSpecial && !s.tutorial) {
    const nm = { bearer: 'Lifter', acrobat: 'Acrobat', conductor: 'Conductor' }[state.startSpecial.kind] || 'special';
    later(s, () => {
      infoHint(s, `Win streak bonus: you start with a ${nm}!`, 3200);
      try { const p = s.board.cellCenter(state.startSpecial.r, state.startSpecial.c); s.fx.sparkle?.(p.x, p.y, ['#fff6c2', '#f4a72c'], 18, { power: .7 }); audio.star?.(1); } catch (e) {}
    }, 500);
  }
  // hint: 3 per forsøk (level.hints kan overstyre); ui tegner knappen og kaller onHint
  s.hintsLeft = Math.max(0, (level.hints ?? 3) | 0);
  try { ui.hintButton?.(s.tutorial ? { hidden: true } : { left: s.hintsLeft, onHint: () => onHint() }); } catch (e) { console.warn(e); }
  // rundeoppsummeringen forsvinner når spilleren tar i brettet
  s.board.el.addEventListener('pointerdown', () => {
    if (s.sumShown) { s.sumShown = false; try { ui.roundSummary?.(null); } catch (e) {} }
    if (s.hintKind === 'hint') hint(s, null);              // hint-teksten forsvinner sammen med hånda
  });
  armAutoHint(s);
}

// ---- hint: hånda viser ett godt skyv (engine.hint). Returnerer false når ingen hint ble brukt.
function onHint(auto = false) {
  const s = session;
  if (!s || s.dead || s.running || s.state.over || s.board.busy || s.paused) return false;
  if (s.tutorial && s.state.round === 1) return false;
  if (!auto && s.hintsLeft <= 0) { ui.toast?.('No hints left on this level'); return false; }
  s.board.finishDrag?.();
  let h = null;
  try { h = typeof engine.hint === 'function' ? engine.hint(s.state) : null; } catch (e) { console.warn(e); h = null; }
  if (!h || !s.board.showHint || !s.board.showHint(h)) {
    if (!auto) ui.toast?.('No good slide right now – try a reshuffle', 2600);
    return false;
  }
  // grunnen (engine.hint gir reason) i banneret over brettet mens hånda viser; neste skyv (followUp) vises etterpå
  s.hinted = { shift: { axis: h.axis, idx: h.idx, steps: h.steps }, followUp: h.followUp && h.followUp.axis ? h.followUp : null };
  if (h.reason && performance.now() > (s.hintBusyUntil || 0)) hint(s, String(h.reason), 0, { kind: 'hint' });
  audio.ui?.();
  if (!auto) { s.hintsLeft--; try { ui.setHints?.(s.hintsLeft); } catch (e) {} }
  return true;
}
// spilleren gjorde det viste skyvet: vis oppfølgeren (gratis) – ellers er hintet ferdig
function hintFollow(s, sh) {
  const hd = s.hinted; s.hinted = null;
  if (s.hintKind === 'hint') hint(s, null);
  if (!hd || !sh || !hd.followUp || !sameShift(sh, hd.shift, s.state.N)) return;
  const fu = hd.followUp;
  later(s, () => {
    if (s.dead || session !== s || s.running || s.state.over || s.board.busy || s.board.dragging || s.state.movesLeft <= 0) return;
    if (s.board.showHint?.(fu)) { s.hinted = { shift: { axis: fu.axis, idx: fu.idx, steps: fu.steps }, followUp: fu.followUp && fu.followUp.axis ? fu.followUp : null }; hint(s, 'Now this one!', 0, { kind: 'hint' }); }
  }, 260);
}
// av seg selv: ~12 s uten ett eneste skyv i runden, kapittel 1–3, ikke på opplæringsbaner
const AUTO_HINT_MS = 12000;
function armAutoHint(s) {
  if (!s || s.dead) return;
  if (s.autoT) { s.autoT.cancel(); s.autoT = null; }
  const lv = s.level;
  if (lv.daily || lv.tutorial || !((lv.chapter | 0) >= 1 && (lv.chapter | 0) <= 3)) return;
  const idle = () => !s.dead && session === s && !s.running && !s.state.over && !s.board.busy && (s.state.undoStack || []).length === 0;
  if (!idle()) return;
  s.autoT = later(s, () => {
    s.autoT = null;
    if (!idle() || s.board.dragging || s.board.hinting || s.board.picking) return;
    onHint(true);
  }, AUTO_HINT_MS);
}

// Mål-fremdrift følger avspillingen: start fra tilstanden før det som spilles av, tell opp ved hver «remove».
// ---- målikoner som flyr fra brettet til målet sitt i HUD (alle måltyper unntatt redning – den tar ui.rescueFly – og poeng).
// Tallet i HUD teller opp idet ikonet lander (ui.goalPulse). Redusert bevegelse / ingen mål-ikon: telles straks.
const LIVE_KEYS = ['painted', 'home', 'guards', 'umbrellas', 'woken', 'crates', 'chains', 'squares', 'specials', 'snow', 'snowmen'];
const GOAL_KEY = { paint: 'painted', home: 'home', guard: 'guards', umbrella: 'umbrellas', wake: 'woken', crate: 'crates', chain: 'chains', square: 'squares', special: 'specials', snow: 'snow', snowman: 'snowmen' };
const reducedMo = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function goalFly(s, type, pts, apply) {
  // pts: [{r, c, n}] – n enheter per punkt; apply(n) teller dem i den levende HUD-en
  const goals = s.state.goals || s.level.goals || [];
  const gi = goals.findIndex(g => g.type === type);
  const total = pts.reduce((a, p) => a + (p.n ?? 1), 0);
  const now = () => { apply(total); hudLive(s); };
  if (gi < 0 || !total) { now(); return; }
  let target = null;
  try { target = ui.goalTarget?.(gi) || null; } catch (e) {}
  const b = s.board.el.querySelector('.sb-board');
  if (!target || !b || reducedMo() || document.hidden) { now(); try { ui.goalPulse?.(gi); } catch (e) {} return; }
  const br = b.getBoundingClientRect(), cs = br.width / s.state.N;
  const use = pts.slice(0, 4), rest = total - use.reduce((a, p) => a + (p.n ?? 1), 0);
  use.forEach((p, k) => {
    const n = (p.n ?? 1) + (k === use.length - 1 ? rest : 0);
    later(s, () => {
      if (s.dead) return;
      const tr = target.getBoundingClientRect();
      if (!tr.width) { apply(n); hudLive(s); return; }
      const x0 = br.left + (p.c + .5) * cs, y0 = br.top + (p.r + .45) * cs, tx = tr.left + tr.width / 2, ty = tr.top + tr.height / 2;
      const el = target.cloneNode(true);
      el.removeAttribute('id'); el.setAttribute('aria-hidden', 'true');
      const w = Math.max(22, tr.width), h = Math.max(22, tr.height);
      Object.assign(el.style, { position: 'fixed', left: (tx - w / 2) + 'px', top: (ty - h / 2) + 'px', width: w + 'px', height: h + 'px', margin: '0', zIndex: '60', pointerEvents: 'none',
        filter: 'drop-shadow(0 3px 2px #0005)', willChange: 'transform' });
      document.body.appendChild(el);
      const dx = x0 - tx, dy = y0 - ty, side = (k % 2 ? 1 : -1) * 24, arc = -Math.min(90, 40 + Math.abs(dy) * .15);
      const kf = [];
      for (let j = 0; j <= 12; j++) {
        const u = j / 12, e = u * u * (3 - 2 * u), q = 1 - e;
        const x = dx * q + side * Math.sin(Math.PI * u), y = dy * q + arc * Math.sin(Math.PI * u);
        const sc = j === 0 ? .4 : u < .2 ? .4 + 1.3 * (u / .2) : 1.7 - .7 * ((u - .2) / .8);
        kf.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sc.toFixed(3)})`, opacity: j === 0 ? 0 : 1, offset: u });
      }
      const an = el.animate(kf, { duration: 640 + Math.min(240, Math.hypot(dx, dy) * .3), easing: 'linear', fill: 'both' });
      const land = () => { el.remove(); apply(n); hudLive(s); try { ui.goalPulse?.(gi); } catch (e) {} if (k === 0) audio.pop?.(); };
      an.onfinish = land; an.oncancel = land;
    }, 90 + k * 90);
  });
}
// en hendelse fra brettet -> målikoner (kalles før brettet spiller den av, så posisjonene er de gamle)
function goalEvent(s, ev) {
  const L = s.live; if (!L) return false;
  const add = key => n => { L[key] = (L[key] | 0) + n; };
  const at = id => { try { return s.board.cellOfId?.(id) || null; } catch (e) { return null; } };
  const ids = list => (list || []).map(at).filter(Boolean).map(([r, c]) => ({ r, c }));
  switch (ev.type) {
    case 'paint': {
      const pts = [];
      for (const [r, c] of ev.cells || []) {
        if (L.paint && L.paint[r]) { if (L.paint[r][c]) continue; L.paint[r][c] = true; }
        pts.push({ r, c });
      }
      if (L.paint) hudLive(s);
      goalFly(s, 'paint', pts, add('painted'));
      return true;
    }
    case 'home': goalFly(s, 'home', (ev.cells || []).map(([r, c]) => ({ r, c })), add('home')); return true;
    case 'guard': goalFly(s, 'guard', (ev.cells || []).map(([r, c]) => ({ r, c })), add('guards')); return true;
    case 'umbrella': goalFly(s, 'umbrella', ids(ev.tileIds), add('umbrellas')); return true;
    case 'wake': goalFly(s, 'wake', ids(ev.tileIds), add('woken')); return true;
    case 'crate': goalFly(s, 'crate', ids(ev.tileIds), add('crates')); return true;
    case 'snow': goalFly(s, 'snow', (ev.cells || []).filter(x => !x[2]).map(([r, c]) => ({ r, c })), add('snow')); return true;
    case 'snowman': goalFly(s, 'snowman', (ev.cells || []).filter((x, i) => !(ev.left || [])[i]).map(([r, c]) => ({ r, c })), add('snowmen')); return true;
    case 'specialCreated': goalFly(s, 'special', [{ r: ev.r, c: ev.c }], add('specials')); return false;
    case 'match': {
      const ch = [], sq = [];
      for (const g of ev.groups || []) {
        const cells = g.cells || []; if (!cells.length) continue;
        let r = 0, c = 0; for (const [a, b] of cells) { r += a; c += b; } r /= cells.length; c /= cells.length;
        if (g.chain > 1) { const before = Math.round(L.chainAcc); L.chainAcc += 1 / g.chain; const n = Math.round(L.chainAcc) - before; if (n > 0) ch.push({ r, c, n }); }
        if (g.sq >= 2) sq.push({ r, c });
      }
      if (ch.length) goalFly(s, 'chain', ch, add('chains'));
      if (sq.length) goalFly(s, 'square', sq, add('squares'));
      return false;
    }
  }
  return false;
}
function trackStart(s, st) {
  const idColor = new Map();
  // vakter og reisende teller ikke som reddede figurer (de har egne mål)
  for (const row of st.grid) for (const t of row) if (t && !t.guard && !t.home) idColor.set(t.id, t.color);
  const S0 = st.stats || {};
  s.live = { byColor: st.stats.removedByColor.slice(), idColor, score: st.score,
    painted: S0.painted | 0, home: S0.home | 0, guards: S0.guards | 0, umbrellas: S0.umbrellas | 0,
    woken: S0.woken | 0, crates: S0.crates | 0, chains: S0.chains | 0, squares: S0.squares | 0, specials: S0.specials | 0, snow: S0.snow | 0, snowmen: S0.snowmen | 0, chainAcc: 0,
    paint: Array.isArray(st.paint) ? st.paint.map(row => row.slice()) : null };
}
function hudLive(s, score) {
  const L = s.live, B = s.before; if (!B) return;
  const F = s.state.stats, fin = F.removedByColor;
  const byColor = L ? L.byColor.map((v, i) => Math.min(v, fin[i] ?? v)) : fin;
  const stats = { ...F, removedByColor: byColor };
  // nye mål: aldri mer enn motorens sluttverdi
  if (L) for (const k of LIVE_KEYS) if (F[k] != null) stats[k] = Math.min(L[k] | 0, F[k]);
  const fake = { ...s.state, score: score ?? L?.score ?? s.state.score, round: B.round, movesLeft: B.movesLeft, undoStack: [], over: false, stats };
  if (L && L.paint && Array.isArray(s.state.paint)) fake.paint = L.paint;
  if (B.bank != null) fake.bank = B.bank;
  ui.updateHud(fake, { busy: true });
}

async function runRound() {
  const s = session;
  if (!s || s.running || s.state.over || s.board.busy) return;
  if (s.board.picking) { s.board.cancelPick(); }
  s.running = true;
  const { state, board, fx } = s;
  board.finishDrag?.();               // et skyv som akkurat er sluppet – eller fortsatt dras – skal telle med
  const before = engine.cloneState(state);
  board.coach?.(null); s.coached = false; s.coachKey = null;
  if (s.coachHint) { s.coachHint = false; hint(s, null); }
  board.hideHint?.(); s.hinted = null;
  if (s.hintKind === 'hint') hint(s, null);
  board.setFast?.(fastOn());
  if (s.autoT) { s.autoT.cancel(); s.autoT = null; }
  if (s.sumShown) { s.sumShown = false; try { ui.roundSummary?.(null); } catch (e) {} }
  s.lastBank = null;
  board.setInputEnabled(false);
  ui.setBusy(true);
  audio.whoosh?.();

  s.before = before;
  trackStart(s, before);
  const res = engine.resolveRound(state);
  onTap(s, 'round');
  await board.playEvents(res.events, { fx, audio, quips: false }).catch(e => console.warn(e));
  offTap(s);
  if (s.dead) return;
  s.before = null; s.live = null;
  // spesialer som ble laget mens avspillingen ble hoppet over, forklares nå
  for (const ev of res.events) if (ev.type === 'specialCreated') explainSpecial(s, ev.kind);

  // Festparade: vunnet før siste runde – skyvene som er igjen blir spesialer som går av (trykk: ×2, to trykk: hopp over).
  // Høyst ~4 s: tar den lenger tid (treg maskin), hoppes resten over.
  let finale = null;
  // banen er nettopp vunnet: et kort øyeblikk på brettet før Festparaden / resultatet (ikke dagens brett)
  if (state.won && !before.won && !s.level.daily) {
    try { await s.board.winMoment?.(); } catch (e) { console.warn(e); }
    if (s.dead) return;
  }
  if (state.won && engine.finaleCount(state) > 0) {
    await swait(s, 350 * PACE());
    if (s.dead) return;
    trackStart(s, engine.cloneState(state));
    finale = engine.finale(state);
    s.before = { round: state.round - 1, movesLeft: 0 };
    // skyvene som er igjen, blir spesialene: prikkene tømmes mens poengene følger avspillingen
    hudLive(s, state.score - (finale.points | 0));
    onTap(s, 'parade');
    const cap = later(s, () => board.skip(), 4300);
    await board.playEvents(finale.events, { fx, audio, quips: false }).catch(e => console.warn(e));
    cap.cancel(); offTap(s);
    if (s.dead) return;
    s.before = null; s.live = null;
    fx.clear?.();
  }

  // replikker fra figurene på brettet
  const lines = finale ? [] : ui.speak(state, res);
  const cell = board.el.getBoundingClientRect().width / state.N;
  for (const l of lines) {
    later(s, () => {
      const p = board.cellCenter(l.r, l.c);
      fx.bubble(p.x, p.y - cell * 0.44, l.text, 1700, { below: p.y });     // øverste rad: under hodet
    }, (80 + l.delay) * PACE());
  }

  ui.updateHud(state, { busy: false });
  if (res.roundPoints >= 600) vibrate([20, 40, 30]);

  // «så nær»: regnes ut når avspillingen er ferdig (tar litt CPU), største glipp i løpet av spillet huskes
  later(s, () => {
    try {
      const nm = engine.nearMiss(before);
      // størst hjelp til mål som manglet vinner; poeng avgjør bare ved likt
      const better = (a, b) => (a.goalScore || 0) > (b.goalScore || 0) + 1e-9 || (Math.abs((a.goalScore || 0) - (b.goalScore || 0)) <= 1e-9 && a.delta > b.delta);
      if (nm && (!s.near || better(nm, s.near))) s.near = { ...nm, round: before.round };
    } catch (e) { console.warn(e); }
  }, 30);

  // tapt: et ærlig tilbud om å fortsette, bare hvis man har tjent et «+1 skyv»
  if (state.over && !state.won && !s.level.daily && !s.continued && ui.boosterCount('plus') > 0) {
    await swait(s, (700 + lines.length * 420) * PACE());
    if (s.dead || session !== s) return;
    setPaused(s, 'sheet', true);
    const yes = await ui.offerContinue(state).finally(() => setPaused(s, 'sheet', false));
    if (s.dead || session !== s) return;
    if (yes && ui.spendBooster('plus') && engine.extraRound(state)) {
      s.continued = true;
      audio.star?.(2);
      ui.updateHud(state, { busy: false });
      ui.toast(`One more round with ${state.moves} ${state.moves === 1 ? 'slide' : 'slides'} – good luck!`);
      board.setInputEnabled(true);
      s.running = false;
      return;
    }
  }

  if (state.over) {
    later(s, () => {
      const won = !!state.won;
      const showNear = !won || starsOf(state) < 3 || s.level.daily;
      ui.result({ level: s.level, state, nearMiss: showNear ? s.near : null });
    }, (finale ? 700 : 300 + lines.length * 420 + 1500) * PACE());
  } else {
    board.setInputEnabled(true);
    s.running = false;
    updateCoach(s);
    // rundeoppsummering (ikke når spillet er over – da dekker resultatskjermen)
    if (!finale && typeof ui.roundSummary === 'function') {
      try {
        const sum = typeof engine.summarizeRound === 'function' ? engine.summarizeRound(res, before, state) : null;
        if (sum) { if (s.lastBank && s.lastBank.n > 0 && sum.banked == null) sum.banked = s.lastBank.n; ui.roundSummary(sum); s.sumShown = true; announce(roundSpeech(sum, state)); }
      } catch (e) { console.warn(e); }
    }
    armAutoHint(s);
  }
}
const starsOf = st => { try { return engine.starsFor(st); } catch (e) { return 0; } };

function undoMove() {
  const s = session; if (!s || s.running || s.board.busy) return;
  s.board.finishDrag?.();
  if (!s.board.undo()) { engine.undo(s.state) && s.board.setState(s.state); }
  audio.whoosh?.();
  ui.updateHud(s.state);
  updateCoach(s);
  armAutoHint(s);
}

// ---- hjelpemidler
async function playExtra(s, events) {
  s.running = true;
  s.board.setFast?.(fastOn());
  s.board.setInputEnabled(false);
  ui.setBusy(true, s.state);
  s.before = { round: s.state.round, movesLeft: s.state.movesLeft };
  await s.board.playEvents(events, { fx: s.fx, audio, quips: false }).catch(e => console.warn(e));
  if (s.dead) return;
  s.before = null; s.live = null;
  ui.updateHud(s.state, { busy: false });
  s.board.setInputEnabled(true);
  s.running = false;
  armAutoHint(s);
}
async function useBooster(kind) {
  const s = session;
  if (!s || s.state.over || s.level.daily) return;
  if (kind === 'hammer' && s.board.picking) { s.board.cancelPick(); return; }   // nytt trykk avbryter
  if (s.running || s.board.busy) return;
  if (ui.boosterCount(kind) <= 0) { ui.toast('None left. Earn more from chests (every 10th star).', 3200); return; }
  s.board.finishDrag?.();
  if (kind === 'plus') {
    if (!engine.canUseBooster(s.state, 'plus')) { ui.toast('Max three extra slides per round.'); return; }
    if (!ui.spendBooster('plus')) return;
    engine.addMove(s.state);
    audio.star?.(1); vibrate(12);
    ui.updateHud(s.state);
    ui.toast('+1 slide this round');
    return;
  }
  if (kind === 'hammer') {
    ui.setBoosterActive('hammer', true);
    // ui.setBoosterActive viser banneret «Tap a figure to remove it · Cancel» (ui.hint); uten det: toast
    if (typeof ui.hint !== 'function') ui.toast('Tap a figure to remove it', 2600);
    const cell = await s.board.pickTile();
    if (session !== s) return;
    ui.setBoosterActive('hammer', false);
    if (!cell || s.running || s.state.over) return;
    const pre = engine.cloneState(s.state);
    const res = engine.useHammer(s.state, cell.r, cell.c);
    if (res) trackStart(s, pre);
    if (!res) return;
    ui.spendBooster('hammer');
    await playExtra(s, res.events);
    return;
  }
  if (kind === 'shuffle') {
    const res = engine.shuffleBoard(s.state);
    if (!res) return;
    ui.spendBooster('shuffle');
    await playExtra(s, res.events);
  }
}

const ui = createUI(root, {
  figures, store, audio, levels, engine,
  startLevel,
  onRun: runRound,
  onUndo: undoMove,
  onBooster: useBooster,
  onLeaveGame: endSession,
  onHint: () => onHint(false),
  onPause(on) { if (session) setPaused(session, 'menu', !!on); },
  onLook(look) { session?.board?.setLook(look && look.colorblind == null ? { ...look, colorblind: !!settings().colorblind } : look); },
  // innstillinger endret (ui kaller den hvis den finnes): nytt utseende og avspillingsfart med en gang
  onSettings() { const b = session?.board; if (b) { b.setLook(lookNow()); b.setFast?.(fastOn()); } },
  onMute(m) { audio.setMuted?.(m); },
});

ui.home();

// for testing i konsollen
window.__skyv = { engine, ui, get session() { return session; }, audio, wait };

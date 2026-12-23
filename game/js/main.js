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
  const state = engine.newGame(level, { continueAfterWin: !!level.continueAfterWin });
  const s = { level, state, board: null, fx: null, timers: new Set(), dead: false, running: false, near: null, pauseWhy: new Set(), paused: false };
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
    look: ui.look(),
    onShift() { if (session === s) ui.updateHud(s.state); },
    onChange() { if (session === s) { ui.updateHud(s.state); updateCoach(s); } },
    // låst linje: første gang per bane forklares kassene; tom for skyv: si hva man gjør nå
    onRefuse(r) {
      if (session !== s) return;
      const now = performance.now();
      if (r.locked) { if (!s.lockHinted) { s.lockHinted = true; infoHint(s, 'Crates lock their row and column – match next to a crate to smash it', 4200); } }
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
      if (ev.type === 'specialCreated') { explainSpecial(s, ev.kind); return; }
      if (ev.type !== 'score') return;
      if (live) live.score = ev.total;
      hudLive(s, ev.total);
    },
  });
  s.fx = createFx(s.board.el);
  s.board.attach({ fx: s.fx, audio });
  s.board.setLook(ui.look());
  s.board.setState(state);
  ui.updateHud(state, { instant: true });
  updateCoach(s);
}

// Mål-fremdrift følger avspillingen: start fra tilstanden før det som spilles av, tell opp ved hver «remove».
function trackStart(s, st) {
  const idColor = new Map();
  for (const row of st.grid) for (const t of row) if (t) idColor.set(t.id, t.color);
  s.live = { byColor: st.stats.removedByColor.slice(), idColor, score: st.score };
}
function hudLive(s, score) {
  const L = s.live, B = s.before; if (!B) return;
  const fin = s.state.stats.removedByColor;
  const byColor = L ? L.byColor.map((v, i) => Math.min(v, fin[i] ?? v)) : fin;
  ui.updateHud({ ...s.state, score: score ?? L?.score ?? s.state.score, round: B.round, movesLeft: B.movesLeft, undoStack: [], over: false,
    stats: { ...s.state.stats, removedByColor: byColor } }, { busy: true });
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
  if (state.won && engine.finaleCount(state) > 0) {
    await swait(s, 350);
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
    }, 80 + l.delay);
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
    await swait(s, 700 + lines.length * 420);
    if (s.dead || session !== s) return;
    const yes = await ui.offerContinue(state);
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
    }, finale ? 700 : 300 + lines.length * 420 + 1500);
  } else {
    board.setInputEnabled(true);
    s.running = false;
    updateCoach(s);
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
}

// ---- hjelpemidler
async function playExtra(s, events) {
  s.running = true;
  s.board.setInputEnabled(false);
  ui.setBusy(true, s.state);
  s.before = { round: s.state.round, movesLeft: s.state.movesLeft };
  await s.board.playEvents(events, { fx: s.fx, audio, quips: false }).catch(e => console.warn(e));
  if (s.dead) return;
  s.before = null; s.live = null;
  ui.updateHud(s.state, { busy: false });
  s.board.setInputEnabled(true);
  s.running = false;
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
  onPause(on) { if (session) setPaused(session, 'menu', !!on); },
  onLook(look) { session?.board?.setLook(look); },
  onMute(m) { audio.setMuted?.(m); },
});

ui.home();

// for testing i konsollen
window.__skyv = { engine, ui, get session() { return session; }, audio, wait };

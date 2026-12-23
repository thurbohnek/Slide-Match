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
  for (const id of s.timers) clearTimeout(id);
  try { s.board?.destroy(); } catch (e) { console.warn(e); }
  try { s.fx?.destroy?.(); } catch (e) { console.warn(e); }
}

function later(s, fn, ms) {
  const id = setTimeout(() => { s.timers.delete(id); if (!s.dead) fn(); }, ms);
  s.timers.add(id);
}

function startLevel(level) {
  endSession();
  const state = engine.newGame(level, { continueAfterWin: !!level.continueAfterWin });
  const s = { level, state, board: null, fx: null, timers: new Set(), dead: false, running: false, near: null };
  session = s;
  const { boardEl } = ui.game(level, state);
  s.board = createBoard(boardEl, {
    audio,
    look: ui.look(),
    onShift() { if (session === s) ui.updateHud(s.state); },
    onChange() { if (session === s) ui.updateHud(s.state); },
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
  board.finishDrag?.();               // et skyv som akkurat er sluppet, skal telle med
  const before = engine.cloneState(state);
  board.setInputEnabled(false);
  ui.setBusy(true);
  audio.whoosh?.();

  s.before = before;
  trackStart(s, before);
  const res = engine.resolveRound(state);
  await board.playEvents(res.events, { fx, audio, quips: false }).catch(e => console.warn(e));
  if (s.dead) return;
  s.before = null; s.live = null;

  // Festparade: vunnet før siste runde – skyvene som er igjen blir spesialer som går av (trykk for å hoppe over)
  let finale = null;
  if (state.won && engine.finaleCount(state) > 0) {
    await wait(350);
    if (s.dead) return;
    trackStart(s, engine.cloneState(state));
    finale = engine.finale(state);
    s.before = { round: state.round - 1, movesLeft: 0 };
    // skyvene som er igjen, blir spesialene: prikkene tømmes mens poengene følger avspillingen
    hudLive(s, state.score - (finale.points | 0));
    ui.showSkip(true, () => { board.skip(); });
    await board.playEvents(finale.events, { fx, audio, quips: false }).catch(e => console.warn(e));
    if (s.dead) return;
    ui.showSkip(false);
    s.before = null; s.live = null;
    fx.clear?.();
  }

  // replikker fra figurene på brettet
  const lines = finale ? [] : ui.speak(state, res);
  const cell = board.el.getBoundingClientRect().width / state.N;
  for (const l of lines) {
    later(s, () => {
      const p = board.cellCenter(l.r, l.c);
      fx.bubble(p.x, p.y - cell * 0.44, l.text, 1700);
    }, 80 + l.delay);
  }

  ui.updateHud(state, { busy: false });
  if (res.roundPoints >= 600) vibrate([20, 40, 30]);

  // «så nær»: regnes ut når avspillingen er ferdig (tar litt CPU), største glipp i løpet av spillet huskes
  later(s, () => {
    try {
      const nm = engine.nearMiss(before);
      if (nm && (!s.near || nm.delta > s.near.delta)) s.near = nm;
    } catch (e) { console.warn(e); }
  }, 30);

  // tapt: et ærlig tilbud om å fortsette, bare hvis man har tjent et «+1 skyv»
  if (state.over && !state.won && !s.level.daily && !s.continued && ui.boosterCount('plus') > 0) {
    await wait(700 + lines.length * 420);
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
  }
}
const starsOf = st => { try { return engine.starsFor(st); } catch (e) { return 0; } };

function undoMove() {
  const s = session; if (!s || s.running || s.board.busy) return;
  s.board.finishDrag?.();
  if (!s.board.undo()) { engine.undo(s.state) && s.board.setState(s.state); }
  audio.whoosh?.();
  ui.updateHud(s.state);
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
    ui.toast('Tap the figure that gets a bonk', 2600);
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
  onLook(look) { session?.board?.setLook(look); },
  onMute(m) { audio.setMuted?.(m); },
});

ui.home();

// for testing i konsollen
window.__skyv = { engine, ui, get session() { return session; }, audio, wait };

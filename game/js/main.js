// main.js – oppstart og kobling: motor + brett + effekter + lyd + baner + lagring + skjermer.
// ui.js eier skjermene og lagring av fremgang (ui.result lagrer selv). Her lages spill-tilstanden, brettet og effektene,
// og runden kjøres: resolveRound -> board.playEvents -> replikker -> HUD -> (resultat).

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
      if (session !== s || !s.before || ev.type !== 'score') return;
      ui.updateHud({ ...s.state, score: ev.total, round: s.before.round, movesLeft: s.before.movesLeft, undoStack: [], over: false }, { busy: true });
    },
  });
  s.fx = createFx(s.board.el);
  s.board.attach({ fx: s.fx, audio });
  s.board.setLook(ui.look());
  s.board.setState(state);
  ui.updateHud(state, { instant: true });
}

async function runRound() {
  const s = session;
  if (!s || s.running || s.state.over || s.board.busy) return;
  s.running = true;
  const { state, board, fx } = s;
  board.finishDrag?.();               // et skyv som akkurat er sluppet, skal telle med
  const before = engine.cloneState(state);
  board.setInputEnabled(false);
  ui.setBusy(true);
  audio.whoosh?.();

  s.before = before;
  const res = engine.resolveRound(state);
  await board.playEvents(res.events, { fx, audio, quips: false }).catch(e => console.warn(e));
  if (s.dead) return;
  s.before = null;

  // replikker fra figurene på brettet
  const lines = ui.speak(state, res);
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

  if (state.over) {
    later(s, () => {
      const won = !!state.won;
      const showNear = !won || starsOf(state) < 3 || s.level.daily;
      ui.result({ level: s.level, state, nearMiss: showNear ? s.near : null });
    }, 300 + lines.length * 420 + 1500);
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

const ui = createUI(root, {
  figures, store, audio, levels, engine,
  startLevel,
  onRun: runRound,
  onUndo: undoMove,
  onLeaveGame: endSession,
  onLook(look) { session?.board?.setLook(look); },
  onMute(m) { audio.setMuted?.(m); },
});

ui.home();

// for testing i konsollen
window.__skyv = { engine, ui, get session() { return session; }, audio, wait };

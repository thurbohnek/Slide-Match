// quality.js – quality levels for slow phones (pass 10). Measures the real time between pictures while a line is dragged or a round plays.
// Late again and again: one level down, quietly (board.js takes it up when the board is at rest). Up again only between levels, after calm ones.
// Remembered per device under a key of its own; the save is never touched. Nothing here changes the timing of the game.
const LEVELS = [
  { scale: 2.5, tick: 100, amb: true, dens: 1, fxDpr: 2 },          // as drawn
  { scale: 2, tick: 116, amb: true, dens: .7, fxDpr: 1.5 },
  { scale: 1.5, tick: 133, amb: false, dens: .5, fxDpr: 1.25 },
];
const KEY = 'skyv-quality', subs = new Set();
export const Q = { level: 0, ...LEVELS[0] };
const set = n => { n = Math.max(0, Math.min(LEVELS.length - 1, n)); if (n === Q.level) return; Object.assign(Q, LEVELS[n], { level: n }); for (const f of [...subs]) try { f(Q); } catch (e) { console.warn(e); } };
// {q: level, ok: calm levels in a row, up: calm levels needed before the next try upwards (doubles when a try fails)}
let mem = { q: 0, ok: 0, up: 2 };
try { const m = JSON.parse(localStorage.getItem(KEY) || 'null'); if (m && typeof m === 'object') mem = { q: Math.max(0, Math.min(2, m.q | 0)), ok: Math.max(0, m.ok | 0), up: Math.max(2, Math.min(32, m.up | 0)) }; } catch (e) {}
set(mem.q);
const keep = () => { mem.q = Q.level; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };
// a window is about 1.5 s of moving pictures. Late = over 26 ms (under ~40 a second). The first half second of a drag or round does not count, nor a pause.
let n = 0, late = 0, sum = 0, bad = 0, lastAt = 0, tried = false, seen = 0, badAll = 0;
function note(ms) {
  const at = performance.now(); if (at - lastAt > 400) { n = late = sum = 0; n = -8; } lastAt = at;
  if (ms > 400 || ms <= 0 || document.hidden) return; if (n < 0) { n++; return; }
  n++; sum += ms; if (ms > 26) late++; if (sum < 1500) return;
  const slow = late / n > .3; n = late = sum = 0; seen++; if (slow) badAll++;
  bad = slow ? bad + 1 : Math.max(0, bad - 1);
  if (bad >= 2 && Q.level < LEVELS.length - 1) { bad = 0; mem.ok = 0; if (tried) mem.up = Math.min(32, mem.up * 2); set(Q.level + 1); keep(); }
}
// a level opens: the only moment to try a step up
function open() {
  const calm = seen >= 2 && badAll / seen < .1; tried = false; if (seen >= 2) mem.ok = calm ? mem.ok + 1 : 0; seen = badAll = bad = 0;
  if (Q.level && mem.ok >= mem.up) { mem.ok = 0; tried = true; set(Q.level - 1); } keep();
}
export const QL = { note, open, on(f) { subs.add(f); return () => subs.delete(f); }, set, get memory() { return { ...mem }; } };

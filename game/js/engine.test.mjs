// Tester for engine.js. Kjør: node game/js/engine.test.mjs
import * as E from './engine.js';
import assert from 'node:assert/strict';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { failed++; console.log('FEIL  ' + name + '\n      ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n      ')); }
}

// ---------- hjelpere
// Fyll-mønster uten treff (farger 3,4,5): ulik i rad, kolonne og 2×2
const filler = (r, c) => String(3 + ((r + 2 * c) % 3));
// Lag et brett: overlay = {"r,c": token}. Alle andre ruter får fyllmønsteret.
function board(N, overlay = {}, extra = {}) {
  const layout = [];
  for (let r = 0; r < N; r++) {
    const row = [];
    for (let c = 0; c < N; c++) row.push(overlay[`${r},${c}`] ?? filler(r, c));
    layout.push(row.join(' '));
  }
  return E.newGame({ id: 't', N, C: 6, moves: 3, maxLen: 2, rounds: 5, seed: 42, goals: [{ type: 'score', n: 1e9 }], stars: [100, 200, 300], layout, ...extra });
}
const ov = (list) => Object.fromEntries(list.map(([r, c, t]) => [`${r},${c}`, t]));
const colorsOf = s => s.grid.map(row => row.map(t => t.color));
const ids = s => s.grid.flat().map(t => t.id);
const firstStep = events => {
  const a = events.findIndex(e => e.type === 'cascade');
  let b = events.findIndex((e, i) => i > a && (e.type === 'cascade' || e.type === 'roundEnd' || (e.type === 'score' && events[i - 1].type === 'fillStep')));
  return events.slice(a, b);
};
const types = evs => evs.map(e => e.type);
const noMatches = s => E.analyze(s.grid).groups.length === 0;
const full = s => s.grid.every(row => row.every(t => t && Number.isInteger(t.id)));
const lvl = (o = {}) => ({ id: 'x', N: 7, C: 5, moves: 3, maxLen: 2, rounds: 5, seed: 123, goals: [{ type: 'score', n: 500 }], stars: [500, 1000, 2000], ...o });

console.log('RNG');
test('mulberry32 deterministisk og i [0,1)', () => {
  const a = E.createRng(7), b = E.createRng(7);
  for (let i = 0; i < 1000; i++) { const x = a.next(); assert.equal(x, b.next()); assert.ok(x >= 0 && x < 1); }
  const c = E.createRng(8); assert.notEqual(E.createRng(7).next(), c.next());
});
test('int(n) gir heltall 0..n-1 og alle verdier', () => {
  const r = E.createRng(1), seen = new Set();
  for (let i = 0; i < 2000; i++) { const v = r.int(6); assert.ok(Number.isInteger(v) && v >= 0 && v < 6); seen.add(v); }
  assert.equal(seen.size, 6);
});
test('tekst-frø fungerer deterministisk', () => {
  assert.equal(E.createRng('2026-12-09').next(), E.createRng('2026-12-09').next());
  assert.notEqual(E.createRng('2026-12-09').next(), E.createRng('2026-12-10').next());
});
test('kjent mulberry32-verdi (seed 1)', () => {
  // referanseimplementasjon
  let a = 1; const ref = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = E.createRng(1); for (let i = 0; i < 50; i++) assert.equal(r.next(), ref());
});

console.log('newGame');
test('tilfeldig brett uten treff fra start (mange frø, N 5–8, C 3–6)', () => {
  for (let seed = 1; seed < 200; seed++) {
    const N = 5 + (seed % 4), C = 3 + (seed % 4);
    const s = E.newGame(lvl({ N, C, seed }));
    assert.equal(s.grid.length, N); assert.ok(full(s));
    assert.ok(noMatches(s), `treff ved start, seed ${seed}`);
    assert.ok(s.grid.flat().every(t => t.color >= 0 && t.color < C && t.kind === 'normal'));
    assert.equal(new Set(ids(s)).size, N * N);
  }
});
test('state har feltene fra SPEC', () => {
  const s = E.newGame(lvl({ doors: { rows: [1], cols: [2, 3] } }));
  for (const k of ['level', 'N', 'C', 'grid', 'rng', 'rngIncoming', 'round', 'rounds', 'moves', 'movesLeft', 'maxLen', 'score', 'undoStack', 'stats', 'doors', 'over', 'won', 'log'])
    assert.ok(k in s, k);
  assert.equal(s.round, 1); assert.equal(s.movesLeft, 3); assert.equal(s.score, 0);
  assert.ok(s.doors.rows instanceof Set && s.doors.rows.has(1) && s.doors.cols.has(3));
  assert.deepEqual(s.stats, { removedByColor: [0, 0, 0, 0, 0], chains: 0, squares: 0, specials: 0, woken: 0, crates: 0, combos: 0 });
});
test('samme seed gir samme brett, annen seed annet brett; opts.seed overstyrer', () => {
  assert.deepEqual(colorsOf(E.newGame(lvl())), colorsOf(E.newGame(lvl())));
  assert.notDeepEqual(colorsOf(E.newGame(lvl())), colorsOf(E.newGame(lvl({ seed: 124 }))));
  assert.deepEqual(colorsOf(E.newGame(lvl(), { seed: 124 })), colorsOf(E.newGame(lvl({ seed: 124 }))));
});
test('layout: farger, modifikatorer og «.»', () => {
  const layout = ['0 1z 2s 3k .', '0B 1D 2A 3C .', '. . . . .', '. . . . .', '. . . . 4'];
  const s = E.newGame(lvl({ N: 5, C: 5, layout }));
  const g = s.grid;
  assert.equal(g[0][0].color, 0);
  assert.equal(g[0][1].sleep, true); assert.equal(g[0][1].color, 1);
  assert.equal(g[0][2].stubborn, true); assert.equal(g[0][3].crate, true);
  assert.deepEqual([g[1][0].kind, g[1][1].kind, g[1][2].kind, g[1][3].kind], ['bearer', 'conductor', 'acrobat', 'circus']);
  assert.equal(g[4][4].color, 4); assert.ok(full(s)); assert.ok(noMatches(s));
  assert.equal(new Set(ids(s)).size, 25);
});
test('layout: «.» lager ikke treff mot faste brikker til høyre/under', () => {
  for (let seed = 1; seed < 60; seed++) {
    const layout = ['. 0 0 . .', '0 . . . .', '0 . 1 1 .', '. . 1 . .', '. . . . .'];
    const s = E.newGame(lvl({ N: 5, C: 3, seed, layout }));
    assert.ok(noMatches(s), 'seed ' + seed);
  }
});
test('layout: ugyldig token kaster', () => {
  assert.throws(() => E.newGame(lvl({ N: 5, layout: ['0 1 2 3 x', '. . . . .', '. . . . .', '. . . . .', '. . . . .'] })));
  assert.throws(() => E.newGame(lvl({ N: 5, C: 3, layout: ['0 1 2 3 .', '. . . . .', '. . . . .', '. . . . .', '. . . . .'] })));
});

console.log('Skyv');
test('rad-skyv med wrap begge veier', () => {
  const s = E.newGame(lvl()); const row = s.grid[2].map(t => t.id);
  assert.equal(E.applyShift(s, 'row', 2, 1), true);
  assert.deepEqual(s.grid[2].map(t => t.id), [row[6], ...row.slice(0, 6)]);
  assert.equal(s.movesLeft, 2);
  assert.equal(E.applyShift(s, 'row', 2, -2), true);
  assert.deepEqual(s.grid[2].map(t => t.id), [...row.slice(1), row[0]]);
});
test('kolonne-skyv med wrap', () => {
  const s = E.newGame(lvl()); const col = s.grid.map(r => r[4].id);
  E.applyShift(s, 'col', 4, -1);
  assert.deepEqual(s.grid.map(r => r[4].id), [...col.slice(1), col[0]]);
  E.applyShift(s, 'col', 4, 2);
  assert.deepEqual(s.grid.map(r => r[4].id), [col[6], ...col.slice(0, 6)]);
});
test('maxLen, 0 steg, ugyldig indeks og tomt for skyv avvises', () => {
  const s = E.newGame(lvl());
  assert.equal(E.applyShift(s, 'row', 0, 3), false);
  assert.equal(E.applyShift(s, 'row', 0, 0), false);
  assert.equal(E.applyShift(s, 'row', 7, 1), false);
  assert.equal(E.applyShift(s, 'diag', 0, 1), false);
  assert.equal(s.movesLeft, 3);
  E.applyShift(s, 'row', 0, 1); E.applyShift(s, 'row', 0, 1); E.applyShift(s, 'row', 0, 1);
  assert.equal(s.movesLeft, 0); assert.equal(E.canShift(s, 'row', 1), false);
  assert.equal(E.applyShift(s, 'row', 1, 1), false);
});
test('kasse låser rad og kolonne', () => {
  const s = board(6, ov([[2, 3, '0k']]));
  assert.equal(E.canShift(s, 'row', 2), false); assert.equal(E.canShift(s, 'col', 3), false);
  assert.equal(E.canShift(s, 'row', 1), true); assert.equal(E.canShift(s, 'col', 2), true);
  assert.equal(E.applyShift(s, 'row', 2, 1), false); assert.equal(E.applyShift(s, 'col', 3, -1), false);
  assert.equal(s.movesLeft, 3);
});
test('angre gjenoppretter brett og skyv, også flere ganger', () => {
  const s = E.newGame(lvl()); const g0 = colorsOf(s), i0 = ids(s);
  E.applyShift(s, 'row', 1, 2); const g1 = ids(s);
  E.applyShift(s, 'col', 3, -1);
  assert.equal(E.undo(s), true); assert.deepEqual(ids(s), g1); assert.equal(s.movesLeft, 2);
  assert.equal(E.undo(s), true); assert.deepEqual(ids(s), i0); assert.deepEqual(colorsOf(s), g0); assert.equal(s.movesLeft, 3);
  assert.equal(E.undo(s), false);
});
test('shiftPreview endrer ikke state og stemmer med applyShift', () => {
  const s = E.newGame(lvl()); const before = JSON.stringify(s.grid);
  const p = E.shiftPreview(s, 'col', 2, 2);
  assert.equal(JSON.stringify(s.grid), before); assert.equal(s.movesLeft, 3);
  assert.deepEqual(p.incoming, []); assert.deepEqual(p.outgoing, []);
  E.applyShift(s, 'col', 2, 2);
  assert.deepEqual(p.grid.map(r => r.map(t => t.id)), ids(s).reduce((a, x, i) => (i % 7 ? a[a.length - 1].push(x) : a.push([x]), a), []));
});

console.log('Dører');
test('dør-rad: ingen wrap, ut går ut, inn kommer fra motsatt side', () => {
  const s = E.newGame(lvl({ doors: { rows: [3], cols: [] } }));
  const row = s.grid[3].map(t => t.id), peek = E.peekIncoming(s, 'row', 3, 2);
  assert.equal(peek.length, 2);
  const prev = E.shiftPreview(s, 'row', 3, 2);
  assert.deepEqual(prev.outgoing.map(t => t.id), row.slice(5));
  assert.deepEqual(prev.outgoingFrom, [[3, 5], [3, 6]]);
  E.applyShift(s, 'row', 3, 2);
  const now = s.grid[3].map(t => t.id);
  assert.deepEqual(now.slice(2), row.slice(0, 5));
  // første inn havner lengst inne (indeks 1), andre ved kanten (indeks 0)
  assert.equal(now[1], peek[0].id); assert.equal(now[0], peek[1].id);
  assert.equal(s.grid[3][1].color, peek[0].color); assert.equal(s.grid[3][0].color, peek[1].color);
  assert.deepEqual(prev.incomingTo, [[3, 1], [3, 0]]);
  assert.deepEqual(prev.grid.map(r => r.map(t => t.id)), s.grid.map(r => r.map(t => t.id)));
  assert.equal(new Set(ids(s)).size, 49);
});
test('dør-kolonne oppover: inn nedenfra', () => {
  const s = E.newGame(lvl({ doors: { rows: [], cols: [0] } }));
  const col = s.grid.map(r => r[0].id), peek = E.peekIncoming(s, 'col', 0, -1);
  E.applyShift(s, 'col', 0, -1);
  const now = s.grid.map(r => r[0].id);
  assert.deepEqual(now.slice(0, 6), col.slice(1)); assert.equal(now[6], peek[0].id);
});
test('peekIncoming: prefiks-konsistent, ikke-forbrukende, angre gir samme inn igjen', () => {
  const s = E.newGame(lvl({ doors: { rows: [0], cols: [] } }));
  const p1 = E.peekIncoming(s, 'row', 0, 1), p2 = E.peekIncoming(s, 'row', 0, 2), m2 = E.peekIncoming(s, 'row', 0, -2);
  assert.deepEqual(p1[0], p2[0]); assert.deepEqual(m2[0], p2[0]);
  assert.deepEqual(E.peekIncoming(s, 'row', 0, 2), p2);
  assert.deepEqual(E.peekIncoming(s, 'row', 1, 2), []);
  E.applyShift(s, 'row', 0, 2); const got = [s.grid[0][1], s.grid[0][0]].map(t => ({ ...t }));
  assert.deepEqual(got, p2);
  E.undo(s);
  assert.deepEqual(E.peekIncoming(s, 'row', 0, 2), p2);
  E.applyShift(s, 'row', 0, 2); assert.deepEqual([s.grid[0][1], s.grid[0][0]].map(t => ({ ...t })), p2);
  // neste skyv får nye brikker
  const p3 = E.peekIncoming(s, 'row', 0, 1); assert.notEqual(p3[0].id, p2[0].id);
});

console.log('analyze');
test('rekker, 2×2, matched, joints (prototype-form), fargegrid og tile-grid', () => {
  const g = [
    [0, 0, 0, 1, 1, 1],
    [2, 3, 3, 4, 5, 2],
    [3, 3, 3, 4, 2, 5],
    [5, 3, 3, 2, 4, 2],
    [4, 5, 2, 5, 2, 4],
    [2, 4, 5, 4, 5, 2]];
  const A = E.analyze(g);
  assert.ok(A.matched.has(0) && A.matched.has(5));
  assert.equal(A.joints.length, 1); assert.deepEqual(A.joints[0], { h: true, r: 0, c: 3 });
  assert.ok(A.halos.some(h => h.w === 2 && h.h === 2 && h.v === 3));
  assert.ok(A.halos.some(h => h.w === 3 && h.h === 1 && h.r === 2));
  const g3 = A.groups.find(x => x.color === 3);
  assert.equal(g3.cells.length, 7); assert.equal(g3.sq, 2);
  const g0 = A.groups.find(x => x.color === 0); assert.equal(g0.chain, 2);
  const tiles = g.map(r => r.map((v, i) => ({ id: i, color: v, kind: 'normal' })));
  assert.deepEqual([...E.analyze(tiles).matched].sort(), [...A.matched].sort());
});
test('sovende og kasser er ikke med i treff; sta er med', () => {
  const mk = t => board(6, ov([[2, 1, '0'], [2, 2, t], [2, 3, '0']])).grid;
  assert.equal(E.analyze(mk('0z')).groups.length, 0);
  assert.equal(E.analyze(mk('0k')).groups.length, 0);
  assert.equal(E.analyze(mk('0s')).groups.length, 1);
  const g = mk('0z'); g[2][2].sleep = false;
  assert.equal(E.analyze(g).groups.length, 1);
});

console.log('resolveRound – poeng og hendelser');
test('ingen treff: bare bonus for ubrukte skyv og roundEnd', () => {
  const s = board(6);
  const res = E.resolveRound(s);
  assert.deepEqual(types(res.events), ['score', 'roundEnd']);
  assert.equal(res.unusedBonus, 150); assert.equal(res.perfect, false); assert.equal(s.score, 150);
  assert.equal(s.round, 2); assert.equal(s.movesLeft, 3);
});
test('rekke på 3: 30 poeng, hendelsesrekkefølge, brett fullt og uten treff etterpå', () => {
  const s = board(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0']]));
  const res = E.resolveRound(s), st = firstStep(res.events);
  assert.deepEqual(types(st).slice(0, 4), ['cascade', 'match', 'remove', 'score']);
  assert.ok(types(st).slice(4).every(t => t === 'fillStep'));
  assert.equal(st[0].level, 1);
  const gr = st[1].groups[0];
  assert.equal(gr.points, 30); assert.equal(gr.color, 0); assert.equal(gr.sq, 0); assert.equal(gr.chain, 1);
  assert.deepEqual(gr.cells, [[2, 1], [2, 2], [2, 3]]); assert.equal(gr.special, undefined);
  assert.equal(gr.tileIds.length, 3); assert.equal(st[2].reason, 'match');
  assert.deepEqual(st[3], { type: 'score', points: 30, total: 30 });
  assert.ok(full(s)); assert.ok(noMatches(s));
  assert.ok(s.stats.removedByColor[0] >= 3);
  assert.equal(res.unusedBonus, 150);
  assert.equal(res.events.at(-1).type, 'roundEnd');
});
test('rekke på 4 → Bæreren (60 p); midtcelle, ved likhet øverst-venstre', () => {
  const s = board(6, ov([[1, 0, '0'], [1, 1, '0'], [1, 2, '0'], [1, 3, '0']]));
  const st = firstStep(E.resolveRound(s).events), gr = st[1].groups[0];
  assert.equal(gr.points, 60);
  assert.equal(gr.special.kind, 'bearer'); assert.deepEqual([gr.special.r, gr.special.c], [1, 1]);
  const sc = st.find(e => e.type === 'specialCreated');
  assert.equal(sc.tileId, gr.special.tileId);
  assert.equal(st.find(e => e.type === 'remove').cells.length, 3);
  assert.ok(!st.find(e => e.type === 'remove').tileIds.includes(gr.special.tileId));
  assert.equal(s.stats.specials >= 1, true);
  const t = s.grid.flat().find(x => x.id === gr.special.tileId); assert.equal(t.kind, 'bearer');
});
test('loddrett rekke på 5 → Dirigenten (90 p) i midten', () => {
  const s = board(7, ov([0, 1, 2, 3, 4].map(r => [r + 1, 3, '1'])));
  const gr = firstStep(E.resolveRound(s).events)[1].groups[0];
  assert.equal(gr.points, 90); assert.equal(gr.special.kind, 'conductor'); assert.deepEqual([gr.special.r, gr.special.c], [3, 3]);
});
test('kvadrat 2×2 → Akrobaten (100 p), øverst-venstre ved likhet', () => {
  const s = board(6, ov([[2, 2, '0'], [2, 3, '0'], [3, 2, '0'], [3, 3, '0']]));
  const gr = firstStep(E.resolveRound(s).events)[1].groups[0];
  assert.equal(gr.sq, 2); assert.equal(gr.points, 40 + 20 + 40);
  assert.equal(gr.special.kind, 'acrobat'); assert.deepEqual([gr.special.r, gr.special.c], [2, 2]);
  assert.ok(s.stats.squares >= 1);
});
test('kvadrat 3×3 → Sirkus (390 p) i midten', () => {
  const o = []; for (let r = 1; r < 4; r++) for (let c = 1; c < 4; c++) o.push([r, c, '2']);
  const s = board(7, ov(o));
  const gr = firstStep(E.resolveRound(s).events)[1].groups[0];
  assert.equal(gr.sq, 3); assert.equal(gr.points, 90 + 120 + 180);
  assert.equal(gr.special.kind, 'circus'); assert.deepEqual([gr.special.r, gr.special.c], [2, 2]);
});
test('prioritet: rekke på 4 + 2×2 i samme gruppe → Akrobaten; 5 + 2×2 → Dirigenten', () => {
  let s = board(7, ov([[1, 1, '0'], [1, 2, '0'], [1, 3, '0'], [1, 4, '0'], [2, 1, '0'], [2, 2, '0']]));
  let gr = firstStep(E.resolveRound(s).events)[1].groups[0];
  assert.equal(gr.cells.length, 6); assert.equal(gr.special.kind, 'acrobat');
  s = board(7, ov([[1, 1, '0'], [1, 2, '0'], [1, 3, '0'], [1, 4, '0'], [1, 5, '0'], [2, 1, '0'], [2, 2, '0']]));
  gr = firstStep(E.resolveRound(s).events)[1].groups[0];
  assert.equal(gr.special.kind, 'conductor');
});
test('L-form (3+3) er én gruppe på 5 uten spesial (90 p)', () => {
  const s = board(6, ov([[1, 1, '0'], [1, 2, '0'], [1, 3, '0'], [2, 1, '0'], [3, 1, '0']]));
  const gr = firstStep(E.resolveRound(s).events)[1].groups;
  assert.equal(gr.length, 1); assert.equal(gr[0].cells.length, 5); assert.equal(gr[0].points, 90); assert.equal(gr[0].special, undefined);
});
test('kjede: to rekker ende mot ende i samme rad → ×2 hver, stats.chains', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [3, 3, '1'], [3, 4, '1'], [3, 5, '1']]));
  const st = firstStep(E.resolveRound(s).events), gs = st[1].groups;
  assert.equal(gs.length, 2); assert.ok(gs.every(g => g.chain === 2 && g.points === 60));
  assert.equal(st.find(e => e.type === 'score').points, 120);
  assert.ok(s.stats.chains >= 1);
});
test('kjede ×3 i kolonne', () => {
  const o = []; for (let r = 0; r < 9; r++) o.push([r, 4, String(Math.floor(r / 3))]);
  const s = board(9, ov(o));
  const gs = firstStep(E.resolveRound(s).events)[1].groups;
  assert.equal(gs.length, 3); assert.ok(gs.every(g => g.chain === 3 && g.points === 90));
});

console.log('Spesialer');
test('Bæreren i treff fjerner kolonnen (aktivering før fjerning, 15 p/brikke)', () => {
  const s = board(6, ov([[3, 0, '0'], [3, 1, '0B'], [3, 2, '0']]));
  const bid = s.grid[3][1].id;
  const st = firstStep(E.resolveRound(s).events);
  assert.deepEqual(types(st).slice(0, 6), ['cascade', 'match', 'remove', 'activate', 'remove', 'score']);
  const rm = st[2], act = st[3], rs = st[4];
  assert.equal(rm.cells.length, 2); assert.ok(!rm.tileIds.includes(bid));
  assert.equal(act.kind, 'bearer'); assert.equal(act.tileId, bid); assert.deepEqual([act.r, act.c], [3, 1]);
  assert.deepEqual(act.cells, [[0, 1], [1, 1], [2, 1], [4, 1], [5, 1]]); assert.equal(act.points, 75);
  assert.equal(rs.reason, 'special'); assert.equal(rs.cells.length, 6); assert.equal(rs.tileIds[0], bid);
  assert.equal(st[5].points, 30 + 75);
});
test('Akrobaten fjerner raden, Sirkus 5×5, Dirigenten hele fargen', () => {
  let s = board(6, ov([[0, 2, '1'], [1, 2, '1A'], [2, 2, '1']]));
  let act = E.resolveRound(s).events.find(e => e.type === 'activate');
  assert.equal(act.kind, 'acrobat'); assert.deepEqual(act.cells, [[1, 0], [1, 1], [1, 3], [1, 4], [1, 5]]);
  s = board(8, ov([[3, 3, '1C'], [3, 4, '1'], [3, 5, '1']]));
  act = E.resolveRound(s).events.find(e => e.type === 'activate');
  assert.equal(act.kind, 'circus'); assert.equal(act.cells.length, 25 - 3);
  assert.ok(act.cells.every(([r, c]) => Math.abs(r - 3) <= 2 && Math.abs(c - 3) <= 2));
  s = board(7, ov([[0, 0, '2D'], [0, 1, '2'], [0, 2, '2'], [4, 4, '2'], [6, 6, '2'], [5, 1, '2']]));
  act = E.resolveRound(s).events.find(e => e.type === 'activate');
  assert.equal(act.kind, 'conductor'); assert.deepEqual(act.cells, [[4, 4], [5, 1], [6, 6]]); assert.equal(act.points, 45);
});
test('Sirkus ved kanten klippes til brettet', () => {
  const s = board(6, ov([[0, 0, '1C'], [0, 1, '1'], [0, 2, '1']]));
  const act = E.resolveRound(s).events.find(e => e.type === 'activate');
  assert.equal(act.cells.length, 9 - 3);
});
test('kjedereaksjon: Bæreren treffer Akrobaten som fjerner sin rad', () => {
  const s = board(7, ov([[5, 0, '0'], [5, 1, '0B'], [5, 2, '0'], [1, 1, '2A']]));
  const aid = s.grid[1][1].id;
  const st = firstStep(E.resolveRound(s).events);
  const acts = st.filter(e => e.type === 'activate');
  assert.equal(acts.length, 2);
  assert.deepEqual(acts[0].triggers, [aid]); assert.ok(!acts[0].tileIds.includes(aid));
  assert.equal(acts[0].cells.length, 5); assert.equal(acts[0].points, 75);
  assert.equal(acts[1].tileId, aid); assert.equal(acts[1].kind, 'acrobat'); assert.equal(acts[1].chained, true);
  assert.deepEqual(acts[1].cells, [[1, 0], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6]]);
  assert.equal(acts[1].points, 15 * 7);
  // rekkefølge: activate → remove → activate → remove
  const ty = types(st), i = ty.indexOf('activate');
  assert.deepEqual(ty.slice(i, i + 4), ['activate', 'remove', 'activate', 'remove']);
  const allRemoved = st.filter(e => e.type === 'remove').flatMap(e => e.tileIds);
  assert.equal(new Set(allRemoved).size, allRemoved.length, 'ingen brikke fjernes to ganger');
});
test('ny spesial i samme steg beskyttes mot spesialeffekter', () => {
  // rekke på 4 (lager bærer i (2,1)) + akrobat-treff i kolonne 5 som rydder rad 2
  const s = board(7, ov([[2, 0, '0'], [2, 1, '0'], [2, 2, '0'], [2, 3, '0'], [1, 5, '1'], [2, 5, '1A'], [3, 5, '1']]));
  const st = firstStep(E.resolveRound(s).events);
  const sc = st.find(e => e.type === 'specialCreated');
  assert.equal(sc.kind, 'bearer');
  const removed = st.filter(e => e.type === 'remove').flatMap(e => e.tileIds);
  assert.ok(!removed.includes(sc.tileId));
  assert.equal(s.grid.flat().find(t => t.id === sc.tileId).kind, 'bearer');
});
test('spesialer blir liggende mellom runder og utløses i senere treff', () => {
  const s = board(7, ov([[1, 0, '0'], [1, 1, '0'], [1, 2, '0'], [1, 3, '0']]));
  const r1 = E.resolveRound(s);
  const sc = r1.events.find(e => e.type === 'specialCreated');
  const t = s.grid.flat().find(x => x.id === sc.tileId);
  assert.equal(t.kind, 'bearer'); assert.equal(s.round, 2);
});

console.log('Hindringer');
test('sovende kan ikke være med i treff og våkner når nabo fjernes', () => {
  let s = board(6, ov([[2, 1, '0'], [2, 2, '0z'], [2, 3, '0']]));
  let res = E.resolveRound(s);
  assert.ok(!res.events.some(e => e.type === 'match'));
  s = board(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0'], [3, 2, '1z']]));
  const zid = s.grid[3][2].id;
  res = E.resolveRound(s);
  const st = firstStep(res.events), w = st.find(e => e.type === 'wake');
  assert.deepEqual(w.tileIds, [zid]);
  assert.ok(types(st).indexOf('wake') > types(st).indexOf('remove'));
  assert.equal(s.grid.flat().find(t => t.id === zid).sleep, false);
  assert.equal(s.stats.woken, 1);
});
test('diagonal nabo vekker ikke', () => {
  const s = board(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0'], [3, 4, '1z']]));
  const st = firstStep(E.resolveRound(s).events);
  assert.ok(!st.some(e => e.type === 'wake'));
});
test('sta: er med i treff, fjernes ikke første gang, mister sta-heten', () => {
  const s = board(6, ov([[2, 1, '0s'], [2, 2, '0'], [2, 3, '0']]));
  const sid = s.grid[2][1].id;
  const st = firstStep(E.resolveRound(s).events);
  assert.equal(st[1].groups[0].points, 30);
  const rm = st.find(e => e.type === 'remove');
  assert.equal(rm.cells.length, 2); assert.ok(!rm.tileIds.includes(sid));
  assert.deepEqual(st.find(e => e.type === 'stubborn').tileIds, [sid]);
  const t = s.grid.flat().find(x => x.id === sid); assert.ok(t); assert.equal(t.stubborn, false);
});
test('sta blir ikke valgt som spesialcelle', () => {
  const s = board(6, ov([[1, 0, '0'], [1, 1, '0s'], [1, 2, '0'], [1, 3, '0']]));
  const gr = firstStep(E.resolveRound(s).events)[1].groups[0];
  assert.deepEqual([gr.special.r, gr.special.c], [1, 2]);
});
test('kasse: ikke med i treff, knuses av nabo, låser opp linjene', () => {
  let s = board(6, ov([[2, 1, '0'], [2, 2, '0k'], [2, 3, '0']]));
  assert.ok(!E.resolveRound(s).events.some(e => e.type === 'match'));
  s = board(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0'], [1, 1, '4k']]));
  const kid = s.grid[1][1].id;
  assert.equal(E.canShift(s, 'row', 1), false);
  const st = firstStep(E.resolveRound(s).events);
  assert.deepEqual(st.find(e => e.type === 'crate').tileIds, [kid]);
  assert.equal(s.stats.crates, 1);
  assert.ok(s.grid.flat().every(t => !t.crate));
  for (let i = 0; i < 6; i++) { assert.equal(E.canShift(s, 'row', i), true); assert.equal(E.canShift(s, 'col', i), true); }
});
test('spesialeffekt på hindringer: sovende våkner, kasse knuses, sta mister sta – ingen fjernes', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0B'], [3, 2, '0'], [0, 1, '2z'], [1, 1, '2k'], [6, 1, '2s']]));
  const z = s.grid[0][1].id, k = s.grid[1][1].id, st0 = s.grid[6][1].id;
  const st = firstStep(E.resolveRound(s).events);
  const removed = st.filter(e => e.type === 'remove').flatMap(e => e.tileIds);
  for (const id of [z, k, st0]) assert.ok(!removed.includes(id));
  assert.ok(st.find(e => e.type === 'wake').tileIds.includes(z));
  assert.ok(st.find(e => e.type === 'crate').tileIds.includes(k));
  assert.ok(st.find(e => e.type === 'stubborn').tileIds.includes(st0));
  assert.equal(st.find(e => e.type === 'activate').cells.length, 3);   // (2,1),(4,1),(5,1)
});
test('hindrings-hendelser kommer i rekkefølgen stubborn, wake, crate, specialCreated, score', () => {
  const s = board(7, ov([[1, 0, '0s'], [1, 1, '0'], [1, 2, '0'], [1, 3, '0'], [1, 4, '0'], [0, 3, '1z'], [2, 3, '1k']]));
  const ty = types(firstStep(E.resolveRound(s).events));
  const order = ['stubborn', 'wake', 'crate', 'specialCreated', 'score'].map(t => ty.indexOf(t));
  assert.ok(order.every(i => i >= 0), ty.join());
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

console.log('Påfyll');
test('rad-treff i rad 1 fylles ovenfra i ett steg (alt over dyttes ned)', () => {
  const s = board(7, ov([[1, 2, '0'], [1, 3, '0'], [1, 4, '0']]));
  const above = [2, 3, 4].map(c => s.grid[0][c].id);
  const st = firstStep(E.resolveRound(s).events), fills = st.filter(e => e.type === 'fillStep');
  assert.equal(fills.length, 1);
  assert.deepEqual(fills[0].moves, [2, 3, 4].map((c, i) => ({ tileId: above[i], from: [0, c], to: [1, c] })));
  assert.deepEqual(fills[0].spawns.map(x => [x.from, x.to]), [2, 3, 4].map(c => [[-1, c], [0, c]]));
  assert.ok(fills[0].spawns.every(x => x.tile.kind === 'normal' && x.tile.color < 6));
});
test('loddrett treff øverst fylles steg for steg ovenfra (3 steg)', () => {
  const s = board(7, ov([[0, 3, '0'], [1, 3, '0'], [2, 3, '0']]));
  const fills = firstStep(E.resolveRound(s).events).filter(e => e.type === 'fillStep');
  assert.equal(fills.length, 3);
  assert.deepEqual(fills.map(f => f.moves.length), [0, 1, 2]);
  assert.ok(fills.every(f => f.spawns.length === 1 && f.spawns[0].from[0] === -1 && f.spawns[0].to[0] === 0));
  assert.deepEqual(fills[2].moves.map(m => [m.from, m.to]), [[[1, 3], [2, 3]], [[0, 3], [1, 3]]]);
});
test('nærmeste kant: venstre kant fyller direkte, nedenfra og høyre virker', () => {
  let s = board(7, ov([[2, 0, '0'], [3, 0, '0'], [4, 0, '0']]));
  let f = firstStep(E.resolveRound(s).events).filter(e => e.type === 'fillStep');
  assert.equal(f.length, 1); assert.equal(f[0].moves.length, 0);
  assert.deepEqual(f[0].spawns.map(x => x.from), [[2, -1], [3, -1], [4, -1]]);
  s = board(7, ov([[5, 2, '0'], [5, 3, '0'], [5, 4, '0']]));
  f = firstStep(E.resolveRound(s).events).filter(e => e.type === 'fillStep');
  assert.deepEqual(f[0].spawns.map(x => x.from), [[7, 2], [7, 3], [7, 4]]);
  s = board(7, ov([[2, 6, '0'], [3, 6, '0'], [4, 6, '0']]));
  f = firstStep(E.resolveRound(s).events).filter(e => e.type === 'fillStep');
  assert.deepEqual(f[0].spawns.map(x => x.from), [[2, 7], [3, 7], [4, 7]]);
});
test('lik avstand: midtcellen i 7×7 fylles ovenfra', () => {
  // 3er-rekke i rad 3, kolonne 2..4: (3,3) har lik avstand til alle kanter → ovenfra
  const s = board(7, ov([[3, 2, '0'], [3, 3, '0'], [3, 4, '0']]));
  const f = firstStep(E.resolveRound(s).events).filter(e => e.type === 'fillStep');
  assert.ok(f[0].spawns.some(x => x.to[0] === 0 && x.to[1] === 3 && x.from[0] === -1));
});
test('påfyll dytter ikke kasser hvis en annen kant går', () => {
  // treff i (2,1..3); kasse i (0,2) – ikke nabo, så den står. (2,2) har topp d=2 blokkert → annen kant
  const s = board(7, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0'], [0, 2, '5k']]));
  const kid = s.grid[0][2].id;
  const st = firstStep(E.resolveRound(s).events);
  assert.ok(!st.some(e => e.type === 'crate'));
  const moved = st.filter(e => e.type === 'fillStep').flatMap(f => f.moves).some(m => m.tileId === kid);
  assert.equal(moved, false);
  assert.equal(s.grid[0][2].id, kid);
});
test('fillStep-bevegelser er konsistente med brettet (simulert avspilling)', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = E.newGame(lvl({ seed, N: 6, C: 4 }));
    for (let round = 0; round < 3 && !s.over; round++) {
      // skyv tilfeldig
      const r = E.createRng(seed * 31 + round);
      for (let m = 0; m < 3; m++) E.applyShift(s, r.int(2) ? 'row' : 'col', r.int(6), r.int(2) ? 1 : -2);
      const sim = s.grid.map(row => row.map(t => t.id));
      const res = E.resolveRound(s);
      for (const e of res.events) {
        if (e.type === 'remove') for (const [i, [a, b]] of e.cells.entries()) { assert.equal(sim[a][b], e.tileIds[i]); sim[a][b] = null; }
        if (e.type === 'fillStep') {
          const next = sim.map(x => x.slice());
          for (const mv of e.moves) { assert.equal(sim[mv.from[0]][mv.from[1]], mv.tileId); }
          for (const mv of e.moves) if (!e.moves.some(o => o.to[0] === mv.from[0] && o.to[1] === mv.from[1]) && !e.spawns.some(o => o.to[0] === mv.from[0] && o.to[1] === mv.from[1])) next[mv.from[0]][mv.from[1]] = null;
          for (const mv of e.moves) { assert.equal(sim[mv.to[0]][mv.to[1]] === null || e.moves.some(o => o.from[0] === mv.to[0] && o.from[1] === mv.to[1]), true); next[mv.to[0]][mv.to[1]] = mv.tileId; }
          for (const sp of e.spawns) {
            const [a, b] = sp.to, [fa, fb] = sp.from;
            assert.ok(fa < 0 || fb < 0 || fa >= 6 || fb >= 6, 'spawn fra utenfor');
            assert.equal(Math.abs(fa - a) + Math.abs(fb - b), 1);
            next[a][b] = sp.tile.id;
          }
          for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) sim[a][b] = next[a][b];
        }
      }
      assert.deepEqual(sim, s.grid.map(row => row.map(t => t.id)), 'seed ' + seed);
    }
  }
});

console.log('Runde, bonuser, mål');
test('perfekt runde: alle skyv brukt og første steg ≥ brukte skyv → +100', () => {
  const t = board(6, ov([[2, 0, '0'], [2, 1, '0'], [1, 2, '0']]), { moves: 1 });
  assert.ok(E.applyShift(t, 'col', 2, 1));
  const res = E.resolveRound(t);
  assert.equal(res.perfect, true); assert.equal(res.unusedBonus, 0); assert.equal(res.roundBonus, 100);
  const re = res.events.at(-1); assert.deepEqual(re, { type: 'roundEnd', unusedBonus: 0, perfect: true, roundPoints: res.roundPoints });
  assert.equal(res.roundPoints, res.points + 100);
});
test('ikke perfekt hvis skyv ubrukt eller for få grupper', () => {
  const s = board(6, ov([[2, 0, '0'], [2, 1, '0'], [2, 2, '0']]), { moves: 2 });
  assert.equal(E.resolveRound(s).perfect, false);
  const t = board(6, ov([[2, 0, '0'], [2, 1, '0'], [1, 2, '0']]), { moves: 2 });
  E.applyShift(t, 'col', 2, 1); E.applyShift(t, 'col', 2, -1);   // 2 skyv brukt, men bare 1 gruppe
  assert.ok(!E.analyze(t.grid).groups.length);
  E.undo(t); E.undo(t); E.applyShift(t, 'col', 2, 1); E.applyShift(t, 'col', 5, 2);
  const r = E.resolveRound(t);
  assert.equal(r.events.find(e => e.type === 'match').groups.length, 1);
  assert.equal(r.perfect, false); assert.equal(r.unusedBonus, 0);
});
test('rundeslutt: runde++, skyv tilbake, angre tømt, logg', () => {
  const s = E.newGame(lvl()); E.applyShift(s, 'row', 0, 1);
  E.resolveRound(s);
  assert.equal(s.round, 2); assert.equal(s.movesLeft, 3); assert.deepEqual(s.undoStack, []);
  assert.equal(s.log.length, 1); assert.equal(s.log[0].round, 1);
  assert.equal(E.undo(s), false);
});
test('spillet er over etter siste runde; resolve/skyv gjør ingenting da', () => {
  const s = E.newGame(lvl({ rounds: 2, goals: [{ type: 'score', n: 1e9 }] }));
  E.resolveRound(s); assert.equal(E.isOver(s), false);
  E.resolveRound(s); assert.equal(E.isOver(s), true); assert.equal(s.won, false);
  assert.equal(E.canShift(s, 'row', 0), false);
  const sc = s.score; const r = E.resolveRound(s); assert.deepEqual(r.events, []); assert.equal(s.score, sc);
  assert.equal(E.starsFor(s), 0);
});
test('mål oppnådd → vunnet og over; stjerner etter poenggrenser', () => {
  const s = board(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0']]), { goals: [{ type: 'rescue', color: 0, n: 3 }], stars: [10, 100, 1e9] });
  assert.equal(E.isWon(s), false);
  E.resolveRound(s);
  assert.equal(E.isWon(s), true); assert.equal(s.won, true); assert.equal(s.over, true);
  assert.equal(E.starsFor(s), 2);
  const t = board(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0']]), { goals: [{ type: 'rescue', color: 0, n: 3 }] });
  const s2 = E.newGame(t.level, { continueAfterWin: true }); E.resolveRound(s2);
  assert.equal(s2.won, true); assert.equal(s2.over, false);
});
test('goalProgress for alle måltyper', () => {
  const s = board(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0']]), {
    goals: [{ type: 'score', n: 10 }, { type: 'rescue', color: 0, n: 3 }, { type: 'chain', n: 1 }, { type: 'square', n: 1 },
      { type: 'special', n: 1 }, { type: 'wake', n: 1 }, { type: 'crate', n: 1 }] });
  s.stats.chains = 1; s.stats.squares = 0; s.stats.specials = 2; s.stats.woken = 1; s.stats.crates = 0;
  E.resolveRound(s);
  const gp = E.goalProgress(s);
  assert.deepEqual(gp.map(g => g.type), ['score', 'rescue', 'chain', 'square', 'special', 'wake', 'crate']);
  assert.ok(gp[0].done && gp[0].have === s.score);
  assert.ok(gp[1].have >= 3 && gp[1].done && gp[1].color === 0);
  assert.equal(gp[2].done, true); assert.equal(gp[4].have >= 2, true); assert.equal(gp[5].done, true);
  assert.equal(gp[6].done, false);
});
test('starsFor: vunnet gir minst 1, 3 ved høyeste grense', () => {
  const s = E.newGame(lvl({ goals: [{ type: 'score', n: 0 }], stars: [500, 1000, 2000] }));
  assert.equal(E.starsFor(s), 1);
  s.score = 1000; assert.equal(E.starsFor(s), 2); s.score = 5000; assert.equal(E.starsFor(s), 3);
});

console.log('Determinisme og egenskaper');
function playScripted(level, script) {
  const s = E.newGame(level), out = [];
  for (const round of script) {
    for (const [a, i, st] of round) E.applyShift(s, a, i, st);
    out.push(E.resolveRound(s));
    if (s.over) break;
  }
  return { s, out };
}
function randomScript(seed, N, rounds, maxLen) {
  const r = E.createRng(seed), sc = [];
  for (let k = 0; k < rounds; k++) { const rs = []; for (let m = 0; m < 3; m++) rs.push([r.int(2) ? 'row' : 'col', r.int(N), (r.int(maxLen) + 1) * (r.int(2) ? 1 : -1)]); sc.push(rs); }
  return sc;
}
test('samme seed + samme skyv = identiske hendelser og poeng (også med dører og hindringer)', () => {
  const L = lvl({ N: 7, C: 5, rounds: 8, doors: { rows: [0], cols: [6] }, goals: [{ type: 'score', n: 1e9 }],
    layout: ['. . . . . . .', '. 1z . . . 2s .', '. . . . . . .', '. . . 3k . . .', '. . . . . . .', '. 0B . . . . .', '. . . . . . .'] });
  const sc = randomScript(99, 7, 8, 2);
  const a = playScripted(L, sc), b = playScripted(L, sc);
  assert.equal(JSON.stringify(a.out), JSON.stringify(b.out));
  assert.equal(a.s.score, b.s.score);
  const c = playScripted({ ...L, seed: 124 }, sc);
  assert.notEqual(JSON.stringify(a.out), JSON.stringify(c.out));
});
test('angre midt i runden påvirker ikke resultatet (RNG ikke forbrukt)', () => {
  const L = lvl({ doors: { rows: [2], cols: [] }, goals: [{ type: 'score', n: 1e9 }] });
  const s1 = E.newGame(L); E.applyShift(s1, 'row', 2, 1); E.applyShift(s1, 'col', 3, 2);
  const s2 = E.newGame(L); E.applyShift(s2, 'row', 2, -2); E.applyShift(s2, 'col', 1, 1); E.undo(s2); E.undo(s2);
  E.applyShift(s2, 'row', 2, 1); E.applyShift(s2, 'col', 3, 2);
  assert.equal(JSON.stringify(E.resolveRound(s1)), JSON.stringify(E.resolveRound(s2)));
});
test('cloneState er uavhengig og gir samme resultat', () => {
  const s = E.newGame(lvl({ goals: [{ type: 'score', n: 1e9 }] })); E.applyShift(s, 'row', 3, 1);
  const c = E.cloneState(s);
  const r1 = JSON.stringify(E.resolveRound(c)), r2 = JSON.stringify(E.resolveRound(E.cloneState(s)));
  assert.equal(r1, r2);
  assert.equal(s.round, 1); assert.equal(s.movesLeft, 2); assert.equal(s.score, 0);
  assert.equal(JSON.stringify(E.resolveRound(s)), r1);
});
test('egenskaper over mange tilfeldige spill: poengformel, fullt brett, ingen treff igjen, unike id-er', () => {
  let cascSeen = 0, actSeen = 0, chainSeen = 0, specSeen = 0, comboSeen = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const N = 5 + (seed % 4), C = 3 + (seed % 3);
    const L = lvl({ N, C, seed, rounds: 6, maxLen: 2, goals: [{ type: 'score', n: 1e9 }], doors: seed % 5 ? undefined : { rows: [1], cols: [2] } });
    const s = E.newGame(L), sc = randomScript(seed + 1000, N, 6, 2);
    for (const round of sc) {
      for (const [a, i, st] of round) E.applyShift(s, a, i, st);
      const before = s.score, res = E.resolveRound(s);
      let casc = 0, sum = 0;
      for (const e of res.events) {
        if (e.type === 'cascade') { casc = e.level; if (casc >= 2) cascSeen++; }
        if (e.type === 'match') for (const g of e.groups) {
          const n = g.cells.length, sqb = g.sq ? g.sq * g.sq * (g.sq - 1) * 10 : 0;
          assert.equal(g.points, (n * 10 + Math.max(0, n - 3) * 20 + sqb) * E.cascMult(casc) * g.chain);
          if (g.chain > 1) chainSeen++; if (g.special) specSeen++;
          sum += g.points;
        }
        if (e.type === 'activate') { actSeen++; assert.equal(e.points, 15 * E.cascMult(casc) * (e.cells.length + (e.chained ? 1 : 0))); sum += e.points; }
        if (e.type === 'combo') { comboSeen++; assert.equal(e.points, (20 * (e.cells.length + (e.parts?.length ?? 0)) + E.COMBOS[e.key].bonus) * E.cascMult(casc)); sum += e.points; }
      }
      assert.equal(sum, res.points);
      assert.equal(s.score - before, res.points + res.roundBonus);
      assert.ok(full(s)); assert.ok(noMatches(s), 'treff igjen etter runde');
      assert.equal(new Set(ids(s)).size, N * N);
      if (s.over) break;
    }
  }
  assert.ok(cascSeen > 0 && chainSeen > 0 && specSeen > 0 && actSeen > 0, `dekning: kaskade ${cascSeen}, kjede ${chainSeen}, spesial ${specSeen}, aktivering ${actSeen}`);
});

console.log('Superkombo');
const comboOf = s => E.resolveRound(s).events.find(e => e.type === 'combo');
test('to bærere inntil hverandre (nabo) → Trippelløft: tre kolonner, ingen enkeltaktivering', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0B'], [3, 2, '0'], [4, 1, '2B']]));
  const res = E.resolveRound(s), st = firstStep(res.events);
  const cb = st.find(e => e.type === 'combo');
  assert.ok(cb); assert.equal(cb.key, 'bearer+bearer'); assert.equal(cb.name, 'Triple Lift');
  assert.deepEqual([cb.r, cb.c, ...cb.from], [3, 1, 4, 1]);
  assert.ok(!st.some(e => e.type === 'activate'));
  assert.ok(cb.cells.every(([r, c]) => Math.abs(c - 1) <= 1));
  // tre kolonner minus treffcellene og de to spesialene
  assert.equal(cb.cells.length, 21 - 3 - 1);
  assert.equal(cb.points, (20 * cb.cells.length + 150) * 1);
  const rm = st.filter(e => e.type === 'remove').flatMap(e => e.tileIds);
  assert.equal(new Set(rm).size, rm.length);
  assert.equal(s.stats.combos, 1);
});
test('to spesialer i samme treffgruppe smelter sammen (akrobat + akrobat → tre rader)', () => {
  const s = board(7, ov([[3, 1, '1A'], [3, 2, '1'], [3, 3, '1A']]));
  const cb = comboOf(s);
  assert.equal(cb.key, 'acrobat+acrobat'); assert.equal(cb.name, 'Triple Flip');
  assert.ok(cb.cells.every(([r]) => Math.abs(r - 3) <= 1));
});
test('kombo-former: kors, kanonparade, storsmell, dirigent+dirigent', () => {
  let cb = comboOf(board(7, ov([[3, 0, '0'], [3, 1, '0B'], [3, 2, '0'], [2, 1, '2A']])));
  assert.equal(cb.key, 'acrobat+bearer');
  assert.ok(cb.cells.every(([r, c]) => r === 3 || c === 1 || (Math.abs(r - 3) <= 1 && Math.abs(c - 1) <= 1)));
  cb = comboOf(board(7, ov([[3, 0, '0'], [3, 1, '0C'], [3, 2, '0'], [2, 1, '2A']])));
  assert.equal(cb.key, 'acrobat+circus'); assert.equal(cb.name, 'Cannon Parade');
  assert.ok(cb.cells.every(([r, c]) => Math.abs(r - 3) <= 1 || Math.abs(c - 1) <= 1));
  cb = comboOf(board(9, ov([[4, 3, '0'], [4, 4, '0C'], [4, 5, '0'], [5, 4, '2C']])));
  assert.equal(cb.key, 'circus+circus'); assert.equal(cb.cells.length, 81 - 2 - 2);
  const s = board(6, ov([[2, 0, '0'], [2, 1, '0D'], [2, 2, '0'], [3, 1, '4D']]));
  cb = comboOf(s); assert.equal(cb.key, 'conductor+conductor'); assert.equal(cb.cells.length, 36 - 4);
  assert.equal(cb.points, 20 * 32 + 800);
});
test('dirigent + bærer: alle i dirigentens farge blir bærere og går av etter tur, nærmest først', () => {
  const s = board(7, ov([[0, 0, '2'], [0, 1, '2D'], [0, 2, '2'], [1, 1, '0B'], [4, 4, '2'], [6, 6, '2'], [5, 2, '2']]));
  const cb = comboOf(s);
  assert.equal(cb.key, 'bearer+conductor'); assert.equal(cb.name, 'Lifter Choir');
  assert.equal(cb.parts.length, 3);
  assert.deepEqual(cb.parts.map(p => [p.r, p.c]).sort(), [[4, 4], [5, 2], [6, 6]].sort());
  assert.ok(cb.parts.every(p => p.kind === 'bearer'));
  const d = cb.parts.map(p => Math.abs(p.r - 0) + Math.abs(p.c - 1));
  assert.deepEqual(d, [...d].sort((a, b) => a - b));
  // hver del rydder sin kolonne (bare celler som ikke allerede er tatt)
  for (const p of cb.parts) assert.ok(p.cells.every(([, c]) => c === p.c));
  const all = cb.parts.flatMap(p => p.tileIds);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual(cb.cells.length, all.length);
});
test('kombo: hindringer i området reagerer som ved spesialer, og brettet er fullt og uten treff etterpå', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0B'], [3, 2, '0'], [4, 1, '2B'], [0, 0, '3z'], [6, 2, '1k'], [1, 1, '4s']]));
  const st = firstStep(E.resolveRound(s).events);
  assert.ok(st.find(e => e.type === 'wake').tileIds.length >= 1);
  assert.ok(st.find(e => e.type === 'crate').tileIds.length >= 1);
  assert.ok(st.find(e => e.type === 'stubborn').tileIds.length >= 1);
  assert.ok(full(s)); assert.ok(noMatches(s));
});
test('en spesial som ikke står inntil en annen går av alene (ingen kombo)', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0B'], [3, 2, '0'], [6, 5, '2B']]));
  const ev = E.resolveRound(s).events;
  assert.ok(!ev.some(e => e.type === 'combo'));
});

console.log('Rolig påfyll');
test('nye brikker lager ikke treff av seg selv (treff i øverste rad fylles uten dytt)', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const N = 5 + (seed % 3), C = 3 + (seed % 2);
    const layout = [];
    for (let r = 0; r < N; r++) { const row = []; for (let c = 0; c < N; c++) row.push(r === 0 && c < 3 ? '0' : '.'); layout.push(row.join(' ')); }
    const s = E.newGame(lvl({ N, C, seed, layout }));
    if (E.analyze(s.grid).groups.length !== 1) continue;
    const res = E.resolveRound(s);
    const fills = res.events.filter(e => e.type === 'fillStep');
    assert.ok(fills.length >= 1 && fills[0].moves.length === 0);
    assert.equal(res.events.filter(e => e.type === 'cascade').length, 1, `frø ${seed}`);
  }
});

console.log('Festparade');
const wonState = () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0']]), { goals: [{ type: 'score', n: 10 }], rounds: 4 });
  E.resolveRound(s); return s;
};
test('finale: skyvene som er igjen blir spesialer som går av; poeng legges til; deterministisk', () => {
  const s = wonState();
  assert.ok(s.won && s.over); assert.equal(s.round, 2);
  assert.equal(E.finaleCount(s), 3 * 3);
  const c = E.cloneState(s);
  const sc0 = s.score, fin = E.finale(s);
  assert.equal(fin.count, 9);
  assert.equal(fin.events[0].type, 'finale'); assert.equal(fin.events.at(-1).type, 'finaleEnd');
  assert.ok(fin.events.filter(e => e.type === 'finaleStep').length >= 1);
  assert.equal(s.score, sc0 + fin.points); assert.ok(fin.points > 0);
  assert.equal(JSON.stringify(E.finale(c)), JSON.stringify(fin));
  assert.ok(full(s)); assert.equal(E.finaleCount(s), 0); assert.equal(E.finale(s).count, 0);
});
test('finale: ingen når banen ble vunnet i siste runde, ikke på dagens brett, ikke ved tap', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0']]), { goals: [{ type: 'score', n: 10 }], rounds: 1 });
  E.resolveRound(s); assert.ok(s.won); assert.equal(E.finaleCount(s), 0);
  const d = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0']]), { goals: [{ type: 'score', n: 10 }], rounds: 4 });
  d.continueAfterWin = true; E.resolveRound(d); assert.equal(E.finaleCount(d), 0);
  const l = board(7, {}, { rounds: 1 }); E.resolveRound(l); assert.ok(l.over && !l.won); assert.equal(E.finaleCount(l), 0);
});

console.log('Hjelpemidler');
test('hammer fjerner én figur (reddet), fyller på rolig og tømmer angre', () => {
  const s = board(6);
  E.applyShift(s, 'row', 0, 1);
  const t = s.grid[2][2], col = t.color;
  const r = E.useHammer(s, 2, 2);
  assert.equal(r.events[0].type, 'hammer');
  assert.ok(r.events.some(e => e.type === 'remove' && e.reason === 'hammer' && e.tileIds[0] === t.id));
  assert.ok(r.events.some(e => e.type === 'fillStep'));
  assert.equal(s.stats.removedByColor[col], 1); assert.equal(s.score, 0);
  assert.ok(full(s)); assert.ok(!s.grid.flat().some(x => x.id === t.id));
  assert.equal(s.undoStack.length, 0); assert.equal(s.movesLeft, 2);
});
test('hammer på kasse knuser den, på sovende vekker, på spesial utløser den', () => {
  let s = board(6, ov([[1, 1, '0k']]));
  E.useHammer(s, 1, 1); assert.equal(s.grid[1][1].crate, false); assert.equal(s.stats.crates, 1);
  s = board(6, ov([[1, 1, '0z']]));
  E.useHammer(s, 1, 1); assert.equal(s.grid[1][1].sleep, false); assert.equal(s.stats.woken, 1);
  s = board(6, ov([[1, 1, '0A']]));
  const r = E.useHammer(s, 1, 1);
  assert.ok(r.events.some(e => e.type === 'activate' && e.kind === 'acrobat')); assert.ok(s.score > 0); assert.ok(full(s));
});
test('+1 skyv gjelder bare denne runden og gir ikke bonus for ubrukte', () => {
  const s = board(6);
  assert.ok(E.addMove(s)); assert.equal(s.movesLeft, 4);
  const res = E.resolveRound(s);
  assert.equal(res.unusedBonus, 3 * 50); assert.equal(s.movesLeft, 3); assert.equal(s.extraMoves, 0);
});
test('stokk om: samme figurer, nye plasser, ingen treff, kasser står', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = E.newGame(lvl({ seed, N: 6, C: 4, layout: ['. . . . . .', '. 2k . . . .', '. . . . . .', '. . . . . .', '. . . . . .', '. . . . . .'] }));
    const before = s.grid.flat().map(t => t.id).sort((a, b) => a - b), kid = s.grid[1][1].id;
    const r = E.shuffleBoard(s);
    assert.ok(r.events[0].type === 'shuffle' && r.events[0].moves.length > 10);
    assert.deepEqual(s.grid.flat().map(t => t.id).sort((a, b) => a - b), before);
    assert.equal(s.grid[1][1].id, kid); assert.ok(noMatches(s), `frø ${seed}`);
  }
});
test('ekstra runde etter tap', () => {
  const s = board(6, {}, { rounds: 1 });
  assert.equal(E.extraRound(s), false);
  E.resolveRound(s); assert.ok(s.over && !s.won);
  assert.ok(E.extraRound(s)); assert.equal(s.over, false); assert.equal(s.rounds, 2); assert.equal(s.movesLeft, 3);
});

console.log('nearMiss');
test('nearMiss finner et skyv som gir mer, uten å endre state', () => {
  const s = board(6, ov([[2, 0, '0'], [2, 1, '0'], [1, 2, '0'], [2, 3, '0']]));
  const snap = JSON.stringify(s.grid);
  const nm = E.nearMiss(s);
  assert.equal(JSON.stringify(s.grid), snap); assert.equal(s.round, 1); assert.equal(s.score, 0);
  assert.ok(nm && nm.delta > 0); assert.match(nm.text, /^1 slide away from/);
  assert.ok(nm.text.includes(`+${nm.delta}`)); assert.ok(nm.delta >= 60, nm.text);
  assert.ok(E.applyShift(s, nm.shift.axis, nm.shift.idx, nm.shift.steps));
});
test('nearMiss med alle skyv brukt prøver å bytte siste skyv; omtaler kjede', () => {
  // to rekker som blir kjede hvis (3,2) kommer på plass
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [2, 2, '0'], [3, 3, '1'], [3, 4, '1'], [3, 5, '1']]), { moves: 1 });
  E.applyShift(s, 'row', 6, 1);
  const nm = E.nearMiss(s);
  assert.ok(nm); assert.match(nm.text, /^1 slide away from (a chain ×\d|a Lifter|a Conductor|an Acrobat|a Circus|a combo ×\d|a \d×\d square) \(\+[\d,]+\)$/);
  assert.equal(s.movesLeft, 0); assert.equal(s.undoStack.length, 1);
});
test('nearMiss gir null når ingenting er bedre', () => {
  const s = E.newGame(lvl({ N: 5, C: 6, moves: 0, seed: 5 }));
  assert.equal(E.nearMiss(s), null);
});

console.log('Balanse: rolig påfyll, kaskade-tak, noSpecials, stjerner etter runder');
test('cascMult: kaskade-gangingen har tak ×3', () => {
  assert.equal(E.CASCADE_MULT_MAX, 3);
  assert.deepEqual([1, 2, 3, 4, 7].map(E.cascMult), [1, 2, 3, 3, 3]);
});
test('rolig påfyll: nye brikker lager ikke treff der de HAVNER (C ≥ 4), kaskader blir sjeldne', () => {
  let groups = 0, withNew = 0, withNewC4 = 0, rounds = 0, cascSum = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const N = 5 + (seed % 4), C = 3 + (seed % 4);
    const s = E.newGame(lvl({ N, C, seed, rounds: 6, goals: [{ type: 'score', n: 1e9 }] }));
    const r = E.createRng(seed + 7);
    while (!s.over) {
      for (let m = 0; m < 3; m++) E.applyShift(s, r.int(2) ? 'row' : 'col', r.int(N), (r.int(2) + 1) * (r.int(2) ? 1 : -1));
      const res = E.resolveRound(s);
      let spawned = new Set(), casc = 0;
      for (const e of res.events) {
        if (e.type === 'cascade') casc = e.level;
        if (e.type === 'match') {
          for (const g of e.groups) { groups++; if (g.tileIds.some(id => spawned.has(id))) { withNew++; if (C >= 4) withNewC4++; } }
          spawned = new Set();
        }
        if (e.type === 'fillStep') for (const sp of e.spawns) spawned.add(sp.tile.id);
      }
      if (casc) { rounds++; cascSum += casc; }
      assert.ok(full(s) && noMatches(s));
    }
  }
  assert.equal(withNewC4, 0, 'nye brikker med i treff (C ≥ 4)');
  assert.ok(withNew / groups < 0.01, `${withNew}/${groups}`);
  assert.ok(cascSum / rounds < 1.6, `snitt kaskader ${cascSum / rounds}`);
});
test('noSpecials: rekke på 4 og kvadrat gir ingen spesialfigur, og ingen Festparade', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [3, 3, '0'], [5, 0, '1'], [5, 1, '1'], [6, 0, '1'], [6, 1, '1']]), { noSpecials: true, goals: [{ type: 'rescue', color: 0, n: 1 }], rounds: 4 });
  const res = E.resolveRound(s);
  assert.equal(res.events.filter(e => e.type === 'specialCreated').length, 0);
  const groups = res.events.filter(e => e.type === 'match').flatMap(e => e.groups);
  assert.ok(groups.length >= 2 && groups.every(g => !g.special));
  assert.equal(s.stats.specials, 0);
  assert.ok(s.grid.flat().every(t => t.kind === 'normal'));
  assert.equal(res.points, (40 + 20) + (40 + 20 + 40));     // 4 på rad + 2×2 (sqBonus 40), ingen spesial
  assert.ok(s.won); assert.equal(E.finaleCount(s), 0); assert.equal(E.finale(s).count, 0);
  const t = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [3, 3, '0']]));
  assert.equal(E.resolveRound(t).events.filter(e => e.type === 'specialCreated').length, 1);   // uten flagget: Bæreren
});
test('wonRound og stjerner etter runder (starRounds), Festparaden teller ikke', () => {
  const L = { goals: [{ type: 'rescue', color: 0, n: 3 }], rounds: 5, starRounds: [4, 2] };
  const a = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0']]), L);
  E.resolveRound(a); assert.equal(a.wonRound, 1); assert.equal(E.starsFor(a), 3);
  E.finale(a); assert.equal(E.starsFor(a), 3);
  const winIn = k => {
    const s = board(7, {}, L);
    for (let r = 1; r < k; r++) E.resolveRound(s);
    for (const c of [0, 1, 2]) s.grid[3][c].color = 0;
    E.resolveRound(s); return s;
  };
  for (const [k, st] of [[2, 3], [3, 2], [4, 2], [5, 1]]) { const s = winIn(k); assert.ok(s.won); assert.equal(s.wonRound, k); assert.equal(E.starsFor(s), st, `runde ${k}`); }
  const lost = board(7, {}, { ...L, rounds: 1 }); E.resolveRound(lost); assert.equal(E.starsFor(lost), 0);
  // ekstra runde etter tap: seier gir 1★
  const x = board(7, {}, { ...L, rounds: 2, starRounds: [2, 1] });
  E.resolveRound(x); E.resolveRound(x); assert.ok(x.over && !x.won);
  assert.ok(E.extraRound(x)); for (const c of [0, 1, 2]) x.grid[3][c].color = 0; E.resolveRound(x);
  assert.ok(x.won); assert.equal(E.starsFor(x), 1);
});
test('starRules: tre korte tekster; poenggrenser på dagens brett', () => {
  assert.deepEqual(E.starRules({ rounds: 6, starRounds: [5, 3] }), ['Complete the goals', 'Win by round 5', 'Win by round 3']);
  assert.deepEqual(E.starRules({ daily: true, stars: [2750, 3350, 3900], starRounds: [4, 3] }), ['Score 2,750', 'Score 3,350', 'Score 3,900']);
  assert.deepEqual(E.starRules({ stars: [100, 4800, 6500] }), ['Complete the goals', 'Score 4,800', 'Score 6,500']);
  // dagens brett (continueAfterWin) bruker poeng selv om nivået skulle ha starRounds
  const d = E.newGame(lvl({ goals: [{ type: 'score', n: 0 }], stars: [500, 1000, 2000], starRounds: [2, 1] }), { continueAfterWin: true });
  d.score = 1200; assert.equal(E.starsFor(d), 2);
});

test('nearMiss gir strukturert kind/round (og goal når glippen gjelder et åpent mål)', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = E.newGame(lvl({ seed, goals: [{ type: 'chain', n: 5 }] }));
    const nm = E.nearMiss(s); if (!nm) continue;
    assert.ok(['chain', 'special', 'combo', 'square', 'points'].includes(nm.kind));
    assert.equal(nm.round, 1); assert.ok(typeof nm.text === 'string' && nm.delta >= 40);
    if (nm.kind === 'chain') { assert.equal(nm.goal, 'chain'); assert.ok(nm.chain >= 2); }
    else assert.notEqual(nm.goal, 'chain');
  }
});
console.log(`\n${passed} ok, ${failed} feil`);
process.exit(failed ? 1 : 0);

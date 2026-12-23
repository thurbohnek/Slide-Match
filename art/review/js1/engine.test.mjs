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
  assert.deepEqual(s.stats, { removedByColor: [0, 0, 0, 0, 0], chains: 0, squares: 0, specials: 0, woken: 0, crates: 0, combos: 0, painted: 0, home: 0, guards: 0, umbrellas: 0,
    rares: [], undos: 0, boostersUsed: 0, perfectRounds: 0, maxChain: 0, bestRoundRescue: 0, maxSquaresRound: 0,
    made: { bearer: 0, acrobat: 0, conductor: 0, circus: 0 }, linked: 0 });
  assert.deepEqual(s.lastFew, []);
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
test('L-form (3+3) er én gruppe på 5 (90 p) – pass 6: blir en Circus i hjørnet', () => {
  const s = board(6, ov([[1, 1, '0'], [1, 2, '0'], [1, 3, '0'], [2, 1, '0'], [3, 1, '0']]));
  const gr = firstStep(E.resolveRound(s).events)[1].groups;
  assert.equal(gr.length, 1); assert.equal(gr[0].cells.length, 5); assert.equal(gr[0].points, 90);
  assert.deepEqual(gr[0].special && [gr[0].special.kind, gr[0].special.r, gr[0].special.c], ['circus', 1, 1]);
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
  assert.equal(cb.key, 'acrobat+circus'); assert.equal(cb.name, 'Flying Trapeze');
  assert.ok(cb.cells.every(([r, c]) => Math.abs(r - 3) <= 2) && cb.cells.some(([r]) => r === 5) && cb.cells.some(([r]) => r === 1));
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

// ================================================================ pass 2: void, paraply, vakt, reisende, paint, bank, hint
console.log('Pass 2: brettformer og nye brikker');
// brett med fyllmønster der overlay (r,c)->token overstyrer; tokens kan være '#', 'u', 'g', 'h' osv.
const shape = (N, overlay = {}, extra = {}) => board(N, overlay, extra);
const liveFull = s => s.grid.every((row, r) => row.every((t, c) => (E.isVoid(s, r, c) ? t === null : t && Number.isInteger(t.id))));
const findId = (s, id) => { for (let r = 0; r < s.N; r++) for (let c = 0; c < s.N; c++) if (s.grid[r][c]?.id === id) return [r, c]; return null; };

test('void: «#» gir null-celle, isVoid, ingen treff/brikker der, unike id-er', () => {
  const s = shape(5, ov([[0, 0, '#'], [2, 2, '#'], [4, 4, '#']]));
  assert.ok(E.isVoid(s, 0, 0) && E.isVoid(s, 2, 2) && !E.isVoid(s, 1, 1));
  assert.equal(s.grid[2][2], null); assert.equal(s.void[2][2], true); assert.equal(s.void[1][1], false);
  assert.ok(liveFull(s)); assert.equal(new Set(s.grid.flat().filter(Boolean).map(t => t.id)).size, 22);
  // tilfeldige brett med void-former er uten treff fra start
  for (let seed = 1; seed < 60; seed++) {
    const t = E.newGame(lvl({ seed, N: 7, C: 4, layout: ['# # . . . # #', '# . . . . . #', '. . . . . . .', '. . . # . . .', '. . . . . . .', '# . . . . . #', '# # . . . # #'] }));
    assert.ok(liveFull(t) && noMatches(t), `frø ${seed}`);
  }
  // uten void er state.void bare false
  assert.ok(board(5).void.flat().every(v => v === false));
});
test('void: skyv behandler linjens celler som en ring og hopper over void (begge veier, rad og kolonne)', () => {
  const s = shape(5, ov([[0, 2, '#'], [3, 1, '#']]));
  const row = [0, 1, 3, 4].map(c => s.grid[0][c].id);
  assert.ok(E.applyShift(s, 'row', 0, 1));
  assert.deepEqual([0, 1, 3, 4].map(c => s.grid[0][c].id), [row[3], row[0], row[1], row[2]]);
  assert.equal(s.grid[0][2], null);
  assert.ok(E.applyShift(s, 'row', 0, -2));
  assert.deepEqual([0, 1, 3, 4].map(c => s.grid[0][c].id), [row[1], row[2], row[3], row[0]]);
  const col = [0, 1, 2, 4].map(r => s.grid[r][1].id);
  assert.ok(E.applyShift(s, 'col', 1, -1));
  assert.deepEqual([0, 1, 2, 4].map(r => s.grid[r][1].id), [col[1], col[2], col[3], col[0]]);
  assert.equal(s.grid[3][1], null);
  // preview stemmer med applyShift
  const p = shape(5, ov([[1, 3, '#']])), pv = E.shiftPreview(p, 'row', 1, 2);
  E.applyShift(p, 'row', 1, 2);
  assert.deepEqual(pv.grid.map(r => r.map(t => t?.id ?? null)), p.grid.map(r => r.map(t => t?.id ?? null)));
});
test('void: en linje med under 2 celler kan ikke skyves; skyv rundt hele ringen avvises', () => {
  const s = shape(5, ov([[0, 0, '#'], [0, 1, '#'], [0, 2, '#'], [0, 3, '#']]), { maxLen: 4 });
  assert.equal(E.canShift(s, 'row', 0), false);
  const t = shape(5, ov([[0, 0, '#'], [0, 1, '#'], [0, 2, '#']]), { maxLen: 2 });
  assert.equal(E.applyShift(t, 'row', 0, 2), false);      // 2 celler: 2 steg = ingen endring
  assert.ok(E.applyShift(t, 'row', 0, 1));
});
test('void: treff og kvadrater går aldri over et void', () => {
  let s = shape(6, ov([[1, 0, '0'], [1, 1, '0'], [1, 2, '#'], [1, 3, '0'], [1, 4, '0']]));
  assert.ok(noMatches(s));
  s = shape(6, ov([[0, 2, '1'], [1, 2, '#'], [2, 2, '1'], [3, 2, '1']]));
  assert.ok(noMatches(s));
  s = shape(6, ov([[2, 2, '2'], [2, 3, '2'], [3, 2, '2'], [3, 3, '#']]));
  assert.ok(noMatches(s));
  // men på hver side av voidet kan det bli treff
  s = shape(6, ov([[1, 0, '0'], [1, 1, '0'], [1, 2, '0'], [1, 3, '#']]));
  const res = E.resolveRound(s);
  assert.deepEqual(res.events.find(e => e.type === 'match').groups[0].cells, [[1, 0], [1, 1], [1, 2]]);
  assert.ok(liveFull(s) && noMatches(s) && s.grid[1][3] === null);
});
test('void: påfyll kommer fra nærmeste kant og hopper over void; brettet blir fullt, void forblir tomt', () => {
  // (1,1) er void; treff i rad 2, kolonne 1–3. (2,1) fylles ovenfra: brikken i (0,1) hopper over voidet.
  const s = shape(6, ov([[1, 1, '#'], [2, 1, '0'], [2, 2, '0'], [2, 3, '0']]));
  const top = s.grid[0][1].id;
  const res = E.resolveRound(s);
  const fill = res.events.filter(e => e.type === 'fillStep');
  const mv = fill.flatMap(e => e.moves).find(m => m.tileId === top);
  assert.deepEqual([mv.from, mv.to], [[0, 1], [2, 1]]);
  const sp = fill.flatMap(e => e.spawns).find(x => x.to[0] === 0 && x.to[1] === 1);
  assert.deepEqual(sp.from, [-1, 1]);
  assert.ok(liveFull(s) && noMatches(s)); assert.equal(s.grid[1][1], null);
  // spawn kan komme fra en void-celle: kolonne 0 har void øverst, (1,0) fylles «fra» (0,0)
  const t = shape(6, ov([[0, 0, '#'], [1, 0, '1'], [1, 1, '1'], [1, 2, '1']]));
  const r2 = E.resolveRound(t), sp2 = r2.events.filter(e => e.type === 'fillStep').flatMap(e => e.spawns).find(x => x.to[0] === 1 && x.to[1] === 0);
  assert.ok(sp2, 'spawn til (1,0)');
  assert.ok(liveFull(t));
  // fillStep-bevegelser er konsistente (simulert avspilling over mange runder med void)
  for (let seed = 1; seed <= 25; seed++) {
    const g = E.newGame(lvl({ seed, N: 7, C: 4, moves: 3, layout: ['. . . # . . .', '. . . # . . .', '. . . . . . .', '# # . . . # #', '. . . . . . .', '. . . # . . .', '. . . # . . .'] }));
    for (let k = 0; k < 3 && !g.over; k++) {
      const sh = E.hint(g); if (sh) E.applyShift(g, sh.axis, sh.idx, sh.steps);
      const sim = g.grid.map(r => r.map(x => x?.id ?? null));
      const rr = E.resolveRound(g);
      for (const e of rr.events) {
        if (e.type === 'remove') for (const [a, b] of e.cells) sim[a][b] = null;
        if (e.type === 'home' || e.type === 'guard') for (const [a, b] of e.cells) sim[a][b] = null;
        if (e.type === 'fillStep') {
          const nx = sim.map(r => r.slice());
          for (const m of e.moves) { assert.equal(sim[m.from[0]][m.from[1]], m.tileId); nx[m.to[0]][m.to[1]] = m.tileId; if (!e.moves.some(o => o.to[0] === m.from[0] && o.to[1] === m.from[1]) && !e.spawns.some(o => o.to[0] === m.from[0] && o.to[1] === m.from[1])) nx[m.from[0]][m.from[1]] = null; }
          for (const x of e.spawns) nx[x.to[0]][x.to[1]] = x.tile.id;
          for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) sim[a][b] = nx[a][b];
        }
      }
      assert.deepEqual(sim, g.grid.map(r => r.map(x => x?.id ?? null)), `frø ${seed} runde ${k}`);
      assert.ok(liveFull(g) && noMatches(g));
    }
  }
});

test('paraply: første treff tar bare paraplyen, andre gang går figuren', () => {
  const s = shape(6, ov([[2, 1, '0u'], [2, 2, '0'], [2, 3, '0']]), { goals: [{ type: 'umbrella', n: 1 }, { type: 'score', n: 1e9 }] });
  const id = s.grid[2][1].id;
  assert.equal(s.grid[2][1].umbrella, true);
  const res = E.resolveRound(s);
  const ev = res.events.find(e => e.type === 'umbrella');
  assert.deepEqual(ev.tileIds, [id]);
  assert.ok(!res.events.find(e => e.type === 'remove').tileIds.includes(id));
  const at = findId(s, id); assert.ok(at); assert.equal(s.grid[at[0]][at[1]].umbrella, false);
  assert.equal(s.stats.umbrellas, 1); assert.equal(E.goalProgress(s)[0].done, true);
  // andre gang: vanlig figur, fjernes
  const t = shape(6, ov([[2, 1, '0u'], [2, 2, '0'], [2, 3, '0']]));
  t.grid[2][1].umbrella = false;
  const r2 = E.resolveRound(t);
  assert.ok(r2.events.find(e => e.type === 'remove').tileIds.includes(id));
  // spesialeffekt teller også som et treff for paraplyen
  const u = shape(6, ov([[2, 0, '0u'], [2, 3, '1'], [2, 4, '1A'], [2, 5, '1']]));
  const r3 = E.resolveRound(u);
  assert.ok(r3.events.some(e => e.type === 'umbrella'));
  // hammer på paraply: bare paraplyen
  const h = shape(6, ov([[1, 1, '2u']])); E.useHammer(h, 1, 1);
  assert.equal(h.grid[1][1].umbrella, false); assert.equal(h.stats.umbrellas, 1);
});
test('vakt: låser bare raden sin, er ikke med i treff, går når et treff er inntil (som kasse)', () => {
  const s = shape(6, ov([[2, 4, '0g'], [3, 1, '1'], [3, 2, '1'], [3, 3, '1']]), { goals: [{ type: 'guard', n: 1 }, { type: 'score', n: 1e9 }] });
  assert.equal(E.isLocked(s, 'row', 2), true); assert.equal(E.isLocked(s, 'col', 4), false);
  assert.equal(E.canShift(s, 'row', 2), false); assert.equal(E.canShift(s, 'col', 4), true);
  const gid = s.grid[2][4].id;
  // ikke inntil ennå: treffet i rad 3 kol 1–3 er ikke nabo til (2,4)
  E.applyShift(s, 'row', 3, 1);              // nå kol 2–4, (3,4) er nabo til vakten
  const res = E.resolveRound(s);
  const ev = res.events.find(e => e.type === 'guard');
  assert.ok(ev && ev.tileIds.includes(gid));
  assert.equal(findId(s, gid), null); assert.equal(s.stats.guards, 1);
  assert.ok(res.events.findIndex(e => e.type === 'guard') > res.events.findIndex(e => e.type === 'remove'));
  assert.ok(E.canShift(s, 'row', 2)); assert.ok(liveFull(s)); assert.ok(E.goalProgress(s)[0].done);
  // vakter er ikke med i treff selv med samme farge
  const t = shape(6, ov([[1, 1, '0'], [1, 2, '0g'], [1, 3, '0']]));
  assert.ok(noMatches(t));
  // spesialeffekt sender vakten bort; hammer også
  const u = shape(6, ov([[4, 0, '2g'], [4, 2, '1'], [4, 3, '1A'], [4, 4, '1']]));
  E.resolveRound(u); assert.equal(u.stats.guards, 1);
  const h = shape(6, ov([[1, 1, '2g']])); E.useHammer(h, 1, 1);
  assert.equal(h.stats.guards, 1); assert.ok(liveFull(h) && !h.grid[1][1].guard);
});
test('reisende: ikke med i treff, tåler effekter og hammer, går hjem fra nederste rad etter at brettet har roet seg', () => {
  const L = { goals: [{ type: 'home', n: 1 }], rounds: 5 };
  const s = shape(6, ov([[3, 2, '1h'], [2, 2, '1'], [4, 2, '1']]), L);
  assert.ok(noMatches(s));
  const id = s.grid[3][2].id;
  assert.equal(E.useHammer(s, 3, 2), null);
  // skyv kolonnen ned 2: den reisende står nederst
  E.applyShift(s, 'col', 2, 2);
  assert.deepEqual(findId(s, id), [5, 2]);
  const res = E.resolveRound(s);
  const ev = res.events.find(e => e.type === 'home');
  assert.deepEqual(ev, { type: 'home', tileIds: [id], cells: [[5, 2]] });
  assert.equal(findId(s, id), null); assert.equal(s.stats.home, 1); assert.ok(s.won);
  assert.ok(liveFull(s) && noMatches(s));
  assert.ok(res.events.findIndex(e => e.type === 'fillStep' && e.spawns.length) > res.events.findIndex(e => e.type === 'home'));
  // effekter (akrobat i raden) fjerner ikke den reisende
  const t = shape(6, ov([[1, 0, '2h'], [1, 2, '1'], [1, 3, '1A'], [1, 4, '1']]));
  const tid = t.grid[1][0].id;
  const r2 = E.resolveRound(t);
  assert.ok(r2.events.some(e => e.type === 'activate'));
  assert.ok(findId(t, tid)); assert.ok(!r2.events.some(e => e.type === 'remove' && e.tileIds.includes(tid)));
  // nederst i en kolonne med void under: «nederste rad» er nederste ikke-void celle
  const v = shape(6, ov([[4, 3, '0h'], [5, 3, '#']]));
  const r3 = E.resolveRound(v);
  assert.deepEqual(r3.events.find(e => e.type === 'home').cells, [[4, 3]]);
});
test('reisende: level.travellers lar nye komme inn ovenfra (høyst max på brettet, total i alt), deterministisk', () => {
  const L = lvl({ N: 6, C: 4, seed: 9, moves: 3, rounds: 30, travellers: { max: 1, total: 3 }, goals: [{ type: 'home', n: 3 }] });
  const run = () => {
    const s = E.newGame(L); let seen = 0, maxOn = 0;
    while (!s.over) {
      const h = E.hint(s); if (h) E.applyShift(s, h.axis, h.idx, h.steps);
      const res = E.resolveRound(s);
      seen += res.events.flatMap(e => e.type === 'fillStep' ? e.spawns : []).filter(x => x.tile.home).length;
      maxOn = Math.max(maxOn, s.grid.flat().filter(t => t?.home).length);
    }
    return { seen, maxOn, home: s.stats.home, won: s.won, score: s.score };
  };
  const a = run();
  assert.ok(a.seen >= 1 && a.seen <= 3); assert.ok(a.maxOn <= 1);
  assert.deepEqual(a, run());
});
test('paint: n:"all" = spillbare celler; malte celler telles én gang; paint-hendelse rett etter remove', () => {
  const lv = { goals: [{ type: 'paint', n: 'all' }] };
  const s = shape(6, ov([[0, 0, '#'], [0, 5, '#'], [2, 1, '0'], [2, 2, '0'], [2, 3, '0']]), lv);
  assert.equal(s.goals[0].n, 34);
  assert.equal(E.resolveGoals({ N: 6, layout: s.level.layout, goals: lv.goals })[0].n, 34);
  assert.ok(s.paint && s.paint.flat().every(x => x === false));
  const res = E.resolveRound(s);
  const i = res.events.findIndex(e => e.type === 'remove');
  assert.deepEqual(res.events[i + 1], { type: 'paint', cells: [[2, 1], [2, 2], [2, 3]] });
  assert.equal(s.stats.painted, 3); assert.equal(E.goalProgress(s)[0].have, 3);
  // samme celler igjen: ingen ny maling
  for (const c of [1, 2, 3]) s.grid[2][c].color = 1;
  const r2 = E.resolveRound(s);
  assert.ok(!r2.events.some(e => e.type === 'paint' && e.cells.some(([a, b]) => a === 2 && b >= 1 && b <= 3)));
  assert.ok(s.stats.painted >= 3);
  // uten paint-mål: ingen paint-hendelser, state.paint null
  const t = shape(6, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0']]));
  assert.equal(t.paint, null); assert.ok(!E.resolveRound(t).events.some(e => e.type === 'paint'));
  // cloneState kopierer paint og void uavhengig
  const c = E.cloneState(s); c.paint[5][5] = true; c.void[1][1] = true;
  assert.equal(s.paint[5][5], false); assert.equal(s.void[1][1], false);
});
test('skyv-bank: ubrukte skyv spares (opp til maks) i stedet for bonus, neste runde har flere; ikke i siste runde', () => {
  const s = board(6, {}, { bank: 2, rounds: 3 });
  assert.equal(s.bank, 0); assert.equal(s.movesLeft, 3);
  E.applyShift(s, 'row', 0, 1);
  const r1 = E.resolveRound(s);
  assert.equal(r1.unusedBonus, 0); assert.equal(r1.banked, 2);
  assert.deepEqual(r1.events.find(e => e.type === 'bank'), { type: 'bank', n: 2, total: 2 });
  assert.equal(s.bank, 2); assert.equal(s.movesLeft, 5);
  // runde 2: ingen skyv brukt – 5 ubrukte, 2 i banken, 3 gir bonus
  const r2 = E.resolveRound(s);
  assert.equal(r2.banked, 2); assert.equal(r2.unusedBonus, 150); assert.equal(s.movesLeft, 5);
  // angre gir skyvet tilbake, også banket
  E.applyShift(s, 'row', 0, 1); assert.equal(s.movesLeft, 4); E.undo(s); assert.equal(s.movesLeft, 5);
  // siste runde: alt gir bonus, ingen bank
  const r3 = E.resolveRound(s);
  assert.equal(r3.banked, 0); assert.equal(r3.unusedBonus, 250); assert.ok(!r3.events.some(e => e.type === 'bank'));
  // perfekt runde teller bankede skyv som brukte
  assert.equal(s.log[0].banked, 2); assert.equal(s.log[0].movesUsed, 1);
  // uten bank: som før
  const t = board(6); const r = E.resolveRound(t); assert.equal(r.banked, undefined); assert.equal(t.bank, 0); assert.equal(r.unusedBonus, 150);
});
test('hint: lovlig skyv som hjelper et åpent mål, endrer ikke state, raskt (< 50 ms på 7×7)', () => {
  const s = shape(6, ov([[2, 0, '0'], [2, 1, '0'], [3, 2, '0']]), { goals: [{ type: 'rescue', color: 0, n: 3 }], noEager: true });   // pass 7: uten «eager»-hopp
  const snap = JSON.stringify(s.grid);
  const h = E.hint(s);
  assert.ok(h); assert.equal(JSON.stringify(s.grid), snap);
  assert.ok(E.canShift(s, h.axis, h.idx) && Math.abs(h.steps) <= s.maxLen && h.steps !== 0);
  assert.ok(h.gains.some(g => g.type === 'rescue' && g.color === 0));
  E.applyShift(s, h.axis, h.idx, h.steps); E.resolveRound(s);
  assert.ok(s.won);
  // ingen skyv igjen / spillet over → null
  const t = board(6); t.movesLeft = 0; assert.equal(E.hint(t), null);
  // respekterer låser (vakt-rad) og void
  E.hint(E.newGame(lvl({ seed: 99, N: 7, C: 5, goals: [{ type: 'paint', n: 'all' }] })));   // varm opp (JIT) før tidtaking
  for (let seed = 1; seed <= 12; seed++) {
    const g = E.newGame(lvl({ seed, N: 7, C: 5, layout: ['# . . . . . #', '. . . . . . .', '. . . g . . .', '. . . . . . .', '. . . . . . .', '. . . . . . .', '# . . . . . #'], goals: [{ type: 'paint', n: 'all' }] }));
    const t0 = performance.now(), hh = E.hint(g), ms = performance.now() - t0;
    assert.ok(ms < 50, `hint tok ${ms.toFixed(1)} ms`);
    if (hh) { assert.ok(!(hh.axis === 'row' && hh.idx === 2)); assert.ok(E.applyShift(g, hh.axis, hh.idx, hh.steps)); }
  }
  // samme svar hver gang
  const a = E.newGame(lvl({ seed: 5 })); assert.deepEqual(E.hint(a), E.hint(a));
});
test('summarizeRound: treff, beste kjede, kvadrater, spesialer, poeng og målfremdrift', () => {
  const s = shape(6, ov([[1, 0, '0'], [1, 1, '0'], [1, 2, '0'], [1, 3, '1'], [1, 4, '1'], [1, 5, '1'], [3, 0, '2'], [3, 1, '2'], [4, 0, '2'], [4, 1, '2']]),
    { goals: [{ type: 'rescue', color: 0, n: 10 }, { type: 'chain', n: 1 }, { type: 'square', n: 5 }] });
  const before = E.cloneState(s), res = E.resolveRound(s), sum = E.summarizeRound(res, before, s);
  assert.ok(sum.matches >= 3); assert.equal(sum.bestChain, 2); assert.ok(sum.squares >= 1); assert.ok(sum.specials >= 1);
  assert.equal(sum.points, res.roundPoints); assert.ok(sum.cascades >= 1); assert.equal(sum.combos, 0);
  const g0 = sum.gains.find(g => g.type === 'rescue');
  assert.equal(g0.color, 0); assert.equal(g0.n, Math.min(10, s.stats.removedByColor[0]));
  assert.deepEqual(sum.gains.find(g => g.type === 'chain'), { type: 'chain', color: undefined, n: 1 });
  // mål som var nådd før runden er ikke med
  const b2 = E.cloneState(s), r2 = E.resolveRound(s), s2 = E.summarizeRound(r2, b2, s);
  assert.ok(!s2.gains.some(g => g.type === 'chain'));
  const empty = E.summarizeRound(E.resolveRound(board(6)), null, null);
  assert.equal(empty.matches, 0); assert.equal(empty.points, 150); assert.deepEqual(empty.gains, []);
});
test('stokk om, finale og hammer med void, vakter og reisende', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const s = E.newGame(lvl({ seed, N: 6, C: 4, layout: ['# . . . . #', '. . g . . .', '. h . . . .', '. . . . . .', '. . . . h .', '# . . . . #'] }));
    const g = s.grid[1][2].id, h1 = s.grid[2][1].id, h2 = s.grid[4][4].id;
    E.shuffleBoard(s);
    assert.equal(s.grid[1][2].id, g); assert.equal(s.grid[2][1].id, h1); assert.equal(s.grid[4][4].id, h2);
    assert.ok(liveFull(s) && noMatches(s));
    assert.equal(E.useHammer(s, 0, 0), null);
  }
  // finale velger ikke vakter, reisende eller paraplyer
  const L = lvl({ N: 6, C: 4, seed: 3, rounds: 5, layout: ['g g g . g g', 'h u u . u u', '. . . . . .', '. . . . . .', '. . . . . .', '. . . . . .'], goals: [{ type: 'score', n: 1 }] });
  const s = E.newGame(L);
  s.grid[3][0].color = s.grid[3][1].color = s.grid[3][2].color = 0;
  s.grid[3][3].color = 1;
  E.resolveRound(s); assert.ok(s.won);
  const f = E.finale(s).events.find(e => e.type === 'finale');
  // brikkene i finalen var vanlige da de ble valgt (vakter/reisende/paraplyer har id-ene fra rad 0–1)
  const fixedIds = new Set(E.newGame(L).grid.flat().filter(t => t.guard || t.home || t.umbrella).map(t => t.id));
  assert.ok(f.specials.every(p => !fixedIds.has(p.tileId)));
});

// ================================================================ pass 3
console.log('pass 3: sjeldne figurer, mestring, startSpecial, hint');
{
const L = await import('./levels.js');
const S = await import('./store.js');
const strip = (k, v) => (k === 'rare' ? undefined : v);
const V = await import('./levels.verify.mjs');
// spill banen med «Menneske»-boten (fast støy-frø) og returner alle hendelser + sluttilstand
function playFixed(level, opts = {}) {
  let a = 12345;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let s = E.newGame(level, opts);
  const evs = [];
  while (!s.over) { s = E.cloneState(V.humanRound(s, rnd)); evs.push(...E.resolveRound(s).events); }
  if (s.won && !s.finaleDone) evs.push(...E.finale(s).events);
  return { s, evs };
}
test('RARES: 12 med unike id/look, gyldige farger og hint', () => {
  assert.equal(L.RARES.length, 12);
  assert.equal(new Set(L.RARES.map(r => r.id)).size, 12);
  assert.equal(new Set(L.RARES.map(r => r.look)).size, 12);
  for (const r of L.RARES) { assert.ok(r.name && r.title && r.hint); assert.ok(r.color >= 0 && r.color <= 5); }
});
test('rarePoolFor: aldri på opplæringsbaner; kapittel/mål styrer; Tour har alle', () => {
  for (const l of L.LEVELS.filter(l => l.tutorial)) assert.deepEqual(E.rarePoolFor(l), []);
  assert.ok(E.rarePoolFor(L.LEVELS.find(l => l.id === 4)).includes('gus'));
  assert.ok(!E.rarePoolFor(L.LEVELS.find(l => l.id === 4)).includes('wim'));
  assert.ok(E.rarePoolFor(L.LEVELS.find(l => l.id === 14)).includes('bo'));     // vekke-mål
  assert.equal(E.rarePoolFor(L.tourLevel(3)).length, 12);
  // hver sjeldne figur kan dukke opp et sted i hovedløpet
  for (const r of L.RARES) assert.ok(L.LEVELS.some(l => E.rarePoolFor(l).includes(r.id)), r.id);
});
test('sjeldne figurer endrer ikke spillet: samme brett/hendelser med og uten (rareChance 0 vs 1)', () => {
  let anyRare = 0;
  for (const id of [8, 16, 24, 31, 38]) {
    const lv = L.LEVELS.find(l => l.id === id);
    const a = playFixed({ ...lv, rareChance: 0 }), b = playFixed({ ...lv, rareChance: 1, rareMax: 99 });
    assert.equal(JSON.stringify(a.evs, strip), JSON.stringify(b.evs.filter(e => e.type !== 'rare'), strip));
    assert.equal(a.s.score, b.s.score);
    assert.deepEqual(a.s.stats.removedByColor, b.s.stats.removedByColor);
    assert.ok(b.evs.some(e => e.type === 'fillStep' && e.spawns.some(x => x.tile.rare)), 'rareChance 1 gir sjeldne figurer');
    anyRare += b.evs.filter(e => e.type === 'rare').length;
    assert.equal(a.s.stats.rares.length, 0);
  }
  assert.ok(anyRare > 0);
});
test('sjelden: høyst én på brettet, rare-hendelse rett etter remove, stats.rares, farge passer', () => {
  const lv = { ...L.LEVELS.find(l => l.id === 27), rareChance: 1, rareMax: 99 };
  let s = E.newGame(lv);
  let seen = 0, a = 7;
  const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  while (!s.over) {
    s = E.cloneState(V.humanRound(s, rnd));
    const evs = E.resolveRound(s).events;
    evs.forEach((e, i) => {
      if (e.type !== 'rare') return;
      seen++;
      let j = i - 1; while (evs[j].type === 'rare') j--;
      assert.equal(evs[j].type, 'remove'); assert.ok(evs[j].tileIds.includes(e.tileId));
      assert.ok(L.RARES.some(r => r.id === e.rare));
    });
    assert.ok(s.grid.flat().filter(t => t?.rare).length <= 1);
    for (const t of s.grid.flat()) if (t?.rare) { const r = L.RARES.find(x => x.id === t.rare); const pool = E.rarePoolFor(lv).filter(id => L.RARES.find(x => x.id === id).color === t.color); if (pool.length) assert.equal(r.color, t.color); }
  }
  assert.ok(seen > 0); assert.equal(s.stats.rares.length, seen);
});
test('sjelden: standard sjanse gir noen, men ikke i hvert spill; aldri på opplæringsbane; deterministisk', () => {
  let games = 0, withRare = 0;
  for (const lv of L.LEVELS.filter(l => l.id >= 10 && l.id <= 30)) for (let k = 0; k < 3; k++) {
    const { s, evs } = playFixed(lv, { seed: `${lv.seed}~${k}` });
    games++; if (evs.some(e => e.type === 'fillStep' && e.spawns.some(x => x.tile.rare))) withRare++;
    assert.ok(s.rareSpawned <= E.RARE_MAX);
  }
  assert.ok(withRare > 0 && withRare < games, `${withRare}/${games}`);
  const tut = playFixed({ ...L.LEVELS[0], rareChance: 1 });
  assert.ok(!tut.evs.some(e => e.type === 'rare' || (e.type === 'fillStep' && e.spawns.some(x => x.tile.rare))));
  const lv = { ...L.LEVELS.find(l => l.id === 12), rareChance: 0.2 };
  assert.equal(JSON.stringify(playFixed(lv).evs), JSON.stringify(playFixed(lv).evs));
});
test('cloneState kopierer rareRng og nye stats', () => {
  const s = E.newGame(L.LEVELS[10]);
  const c = E.cloneState(s);
  c.rareRng.next(); c.stats.rares.push('x'); c.stats.made.bearer++;
  assert.notEqual(c.rareRng.s, s.rareRng.s); assert.deepEqual(s.stats.rares, []); assert.equal(s.stats.made.bearer, 0);
});
test('mestringsstatistikk: angre, hjelpemidler, perfekte runder, kjede, beste runde, kvadrater per runde, laget', () => {
  const s = board(6, ov([[1, 0, '0'], [1, 1, '0'], [1, 2, '0'], [1, 3, '1'], [1, 4, '1'], [1, 5, '1'], [3, 0, '2'], [3, 1, '2'], [4, 0, '2'], [4, 1, '2']]));
  E.applyShift(s, 'row', 5, 1); assert.ok(E.undo(s)); assert.equal(s.stats.undos, 1);
  E.applyShift(s, 'row', 5, 1); assert.ok(E.undo(s, { count: false })); assert.equal(s.stats.undos, 1);
  const res = E.resolveRound(s);
  assert.equal(s.stats.maxChain, 2);
  assert.equal(s.stats.bestRoundRescue, s.stats.removedByColor.reduce((a, b) => a + b, 0));
  assert.ok(s.stats.maxSquaresRound >= 1);
  assert.ok(s.stats.made.acrobat >= 1);
  assert.equal(s.stats.perfectRounds, res.perfect ? 1 : 0);
  assert.equal(s.stats.boostersUsed, 0);
  assert.ok(E.addMove(s)); assert.equal(s.stats.boostersUsed, 1);
  assert.ok(E.shuffleBoard(s)); assert.equal(s.stats.boostersUsed, 2);
  assert.ok(E.useHammer(s, 2, 2)); assert.equal(s.stats.boostersUsed, 3);
  assert.equal(E.noteBooster(s, 'plus'), 4); assert.equal(s.stats.boosterKinds.plus, 2);
  assert.equal(E.useHammer(s, 99, 0), null); assert.equal(s.stats.boostersUsed, 4);   // mislykket teller ikke
});
test('perfekt runde telles i stats.perfectRounds', () => {
  // rad 1: 0 0 x 0 …, og en 0 rett under x: ett skyv (kolonne 2 opp) gir ett treff = perfekt runde
  const s2 = board(6, ov([[1, 0, '0'], [1, 1, '0'], [1, 3, '0']]), { moves: 1 });
  s2.grid[2][2].color = 0; assert.ok(E.applyShift(s2, 'col', 2, -1));
  const r = E.resolveRound(s2); assert.ok(r.perfect); assert.equal(s2.stats.perfectRounds, 1);
});
test('masteryFor: 3 gyldige, ulike, deterministiske oppgaver for alle baner og Tour 1–40; ingen for dagens', () => {
  for (const l of [...L.LEVELS, ...Array.from({ length: 40 }, (_, i) => L.tourLevel(i + 1))]) {
    const m = L.masteryFor(l);
    if (l.noMastery) { assert.deepEqual(m, []); continue; }      // pass 5: ingen medaljer på bane 1–3
    assert.equal(m.length, 3, String(l.id));
    assert.equal(new Set(m.map(t => t.id)).size, 3);
    for (const t of m) { assert.ok(L.MASTERY_IDS.includes(t.id)); assert.ok(t.text && t.text.length <= 34); }
    assert.deepEqual(m, L.masteryFor(l));
    if (l.noSpecials) assert.ok(!m.some(t => ['superCombo', 'conductor', 'specials'].includes(t.id)));
  }
  assert.deepEqual(L.masteryFor(L.dailyLevel('2026-12-09')), []);
  const ids = new Set(L.LEVELS.flatMap(l => L.masteryFor(l).map(t => t.id)));
  assert.ok(ids.size >= 8, [...ids].join());
});
test('masteryDone: bare vunnet spill; oppgavene sjekkes mot stats', () => {
  const lv = L.LEVELS.find(l => l.id === 12);
  const s = E.newGame(lv);
  assert.deepEqual(E.masteryDone(s), []);
  s.won = true; s.wonRound = 2; s.round = 3;
  const T = [{ id: 'noUndo' }, { id: 'noBoosters' }, { id: 'superCombo' }, { id: 'perfectRound' }, { id: 'chain3', n: 3 },
    { id: 'bigRound', n: 20 }, { id: 'squares3', n: 3 }, { id: 'fastWin', n: 2 }, { id: 'conductor' }, { id: 'specials', n: 5 }];
  assert.deepEqual(E.masteryDone(s, T), ['noUndo', 'noBoosters', 'fastWin']);
  Object.assign(s.stats, { undos: 1, boostersUsed: 2, combos: 1, perfectRounds: 1, chains: 3, bestRoundRescue: 20, maxSquaresRound: 3, specials: 5 });
  s.stats.made.conductor = 1; s.wonRound = lv.rounds - 1;
  assert.deepEqual(E.masteryDone(s, T), ['superCombo', 'perfectRound', 'chain3', 'bigRound', 'squares3', 'conductor', 'specials']);
  s.extraRounds = 1; s.wonRound = 1; assert.ok(!E.masteryDone(s, T).includes('fastWin'));
  // standard: masteryFor(level)
  assert.deepEqual(E.masteryDone(s), E.masteryDone(s, L.masteryFor(lv)));
});
test('startSpecial: én spesial på en vanlig brikke, ellers samme brett; egen RNG; ikke på noSpecials/dagens', () => {
  for (const id of [14, 20, 33, 42]) {
    const lv = L.LEVELS.find(l => l.id === id);
    for (const kind of ['bearer', 'acrobat', 'conductor']) {
      const a = E.newGame(lv), b = E.newGame(lv, { startSpecial: kind });
      const diff = [];
      a.grid.forEach((row, r) => row.forEach((t, c) => { if (JSON.stringify(t) !== JSON.stringify(b.grid[r][c])) diff.push([r, c]); }));
      assert.equal(diff.length, 1);
      const [r, c] = diff[0];
      assert.equal(b.grid[r][c].kind, kind); assert.equal(a.grid[r][c].kind, 'normal'); assert.equal(b.grid[r][c].color, a.grid[r][c].color);
      assert.deepEqual(b.startSpecial, { kind, tileId: b.grid[r][c].id, r, c });
      assert.equal(a.rng.s, b.rng.s);
      assert.deepEqual(E.newGame(lv, { startSpecial: kind }).startSpecial, b.startSpecial);
    }
  }
  assert.equal(E.newGame(L.LEVELS[2], { startSpecial: 'bearer' }).startSpecial, undefined);
  // pass 6: ingen vinnerrekke-spesial på opplæringsbaner (noStreakBonus), men «Bring a buddy» ({kind,r,c}) går
  assert.equal(E.newGame(L.LEVELS.find(l => l.id === 12), { startSpecial: 'bearer' }).startSpecial, undefined);
  assert.equal(E.newGame(L.dailyLevel('2026-12-09'), { startSpecial: 'bearer' }).startSpecial, undefined);
  assert.equal(E.newGame(L.LEVELS[12], { startSpecial: 'circus' }).startSpecial, undefined);
});
test('hint ser to skyv frem: bane 6 etter rad 2 −1 når 2 kvadrater med to skyv', () => {
  const s = E.newGame(L.LEVELS.find(l => l.id === 6));
  assert.ok(E.applyShift(s, 'row', 2, -1));
  const h = E.hint(s);
  assert.ok(h && h.followUp, JSON.stringify(h));
  assert.equal(typeof h.reason, 'string'); assert.ok(/square/i.test(h.reason), h.reason);
  const c = E.cloneState(s);
  assert.ok(E.applyShift(c, h.axis, h.idx, h.steps)); assert.ok(E.applyShift(c, h.followUp.axis, h.followUp.idx, h.followUp.steps));
  E.resolveRound(c);
  assert.ok(c.stats.squares >= 2, `squares ${c.stats.squares}`);
  assert.deepEqual(E.hint(s), h);                                    // deterministisk
  // ett skyv igjen: ingen followUp
  const one = E.cloneState(s); E.applyShift(one, h.axis, h.idx, h.steps);
  const h1 = E.hint(one); assert.ok(!h1 || h1.followUp === null);
});
test('hint: reason-tekster for redning og poeng', () => {
  const s = board(6, ov([[2, 0, '0'], [2, 1, '0'], [3, 2, '0']]), { goals: [{ type: 'rescue', color: 0, n: 30 }] });
  const h = E.hint(s);
  assert.ok(h && /^Rescues \d+ reds$/.test(h.reason), h?.reason);
  assert.equal(h.followUp, null);
});
test('levels: kapittelhistorier (2–3 linjer, navngitte folk) og tourLevel', () => {
  for (const c of L.CHAPTERS) {
    assert.ok(c.story.length >= 2 && c.story.length <= 3, String(c.id));
    for (const line of c.story) { assert.ok(L.TOWNSFOLK.includes(line.who), line.who); assert.ok(line.text.length < 90); }
  }
  for (let n = 1; n <= 60; n++) {
    const l = L.tourLevel(n);
    assert.equal(l.id, `tour-${n}`); assert.equal(l.tour, n); assert.equal(l.chapter, 'tour'); assert.equal(!!l.festival, n % 5 === 0);
    assert.deepEqual(L.tourLevel(n), l);
    const s = E.newGame(l); assert.ok(noMatches(s));
    assert.ok(l.starRounds[1] < l.starRounds[0] && l.starRounds[0] <= l.rounds);
    if (l.festival) assert.ok(l.N === 8 && l.goals.length >= 2);
  }
  const types = new Set(Array.from({ length: 20 }, (_, i) => L.tourLevel(i + 1).goals[0].type));
  assert.ok(types.size >= 8, [...types].join());
});

console.log('pass 3: store');
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
const winAll = (d, upTo) => { for (const l of L.LEVELS) if (l.chapter <= upTo) d.levels[l.id] = { stars: 1, best: 100 }; };
test('store: defaults har pass 3-feltene; lagring rundtur beholder alt', () => {
  const d = S.defaults();
  for (const k of ['town', 'album', 'outfit', 'winStreak', 'tour', 'settings', 'storySeen']) assert.ok(k in d, k);
  assert.deepEqual(d.settings, { colorblind: false, fast: false, music: true });
  winAll(d, 10); d.totalRescued = 5000; d.people = [1000, 1000, 1000, 1000, 1000, 0];
  for (let i = 0; i < 30; i++) S.recordMastery(d, L.LEVELS[i].id, ['noUndo']);
  d.album = { gus: 2 }; d.winStreak = 4; d.settings.fast = true; S.markStorySeen(d, 1);
  assert.ok(S.build(d, 'houses')); assert.ok(S.equipOutfit(d, 'scarf'));
  S.recordTour(d, 5, 900, 2); S.recordMastery(d, 'tour-5', ['perfectRound']);
  S.save(d);
  const e = S.load();
  assert.deepEqual(e.town, d.town); assert.deepEqual(e.album, d.album); assert.equal(e.winStreak, 4);
  assert.deepEqual(e.tour, d.tour); assert.deepEqual(e.settings, { colorblind: false, fast: true, music: true }); assert.deepEqual(e.outfit, { neck: 'scarf' });
  assert.deepEqual(e.levels[1].mastery, ['noUndo']); assert.equal(e.storySeen[1], true);
  // pass 6: bare medaljer banen fortsatt tilbyr, teller (bane 1–3 har ingen; noUndo bare der den er stil-oppgaven)
  const offered = L.LEVELS.slice(0, 30).filter(l => L.masteryFor(l).some(t => t.id === 'noUndo')).length + (L.masteryFor(L.tourLevel(5)).some(t => t.id === 'perfectRound') ? 1 : 0);
  assert.equal(S.medalsTotal(e), offered); assert.ok(offered < 31);
});
test('store: migrering av gammel lagring (by fra terskler, ingen progresjon tapt)', () => {
  mem.set(S.KEY, JSON.stringify({ levels: { 1: { stars: 3, best: 900 } }, totalRescued: 1200, people: [300, 300, 300, 300, 0, 0], boosters: { hammer: 2, plus: 0, shuffle: 1 }, townMin: 0, hood: 'bear' }));
  let d = S.load();
  assert.deepEqual(d.town.built, ['houses', 'square', 'circus']);          // 100/400/1000 ≤ 1200
  assert.equal(d.town.spent, 50 + 150 + 250);
  assert.equal(S.townStage(d), 3); assert.equal(S.nextTownStep(d).id, 'fountain');
  assert.equal(S.townState(d).helpers, 1200 - 450);
  assert.deepEqual(d.levels[1], { stars: 3, best: 900 }); assert.equal(d.boosters.hammer, 2);
  assert.equal(d.winStreak, 0); assert.deepEqual(d.tour, { best: 0, stops: {} });
  // eldre lagring (uten boosters) med townMin fra gamle terskler; spent aldri over reddede
  mem.set(S.KEY, JSON.stringify({ totalRescued: 160, people: [160, 0, 0, 0, 0, 0] }));
  d = S.load();
  assert.equal(d.town.built.length, 3); assert.equal(d.town.spent, 160); assert.equal(S.townState(d).helpers, 0);
  // ødelagt town/outfit/settings faller tilbake trygt
  mem.set(S.KEY, JSON.stringify({ town: { built: ['houses', 'nope'], spent: 'x' }, outfit: { neck: 'scarf', eyes: 'zzz' }, settings: 5, tour: { stops: { 3: { stars: 9, best: 5 }, x: {} } } }));
  d = S.load();
  assert.deepEqual(d.town, { built: ['houses'], spent: 0 }); assert.deepEqual(d.outfit, {});
  assert.deepEqual(d.settings, { colorblind: false, fast: false, music: true }); assert.deepEqual(d.tour, { best: 3, stops: { 3: { stars: 3, best: 5 } } });
  mem.set(S.KEY, '{broken'); assert.deepEqual(S.load(), S.defaults());
});
test('store: byen – tilgjengelige prosjekter (2–3), kapitler låser opp, build bruker hjelpere', () => {
  assert.equal(S.PROJECTS.length, 13);
  for (const p of S.PROJECTS) assert.ok(p.id && p.name && p.cost > 0 && p.desc && p.chapter >= 0 && p.chapter <= 11);
  const d = S.defaults();
  let st = S.townState(d);
  assert.deepEqual(st.available.map(p => p.id), ['houses', 'bakery']); assert.equal(st.helpers, 0);
  assert.equal(S.build(d, 'houses'), false);
  d.totalRescued = 400;
  assert.equal(S.build(d, 'square'), false);                    // ikke låst opp ennå
  assert.ok(S.build(d, 'bakery')); st = S.townState(d);
  assert.deepEqual(st.built, ['bakery']); assert.equal(st.helpers, 400 - S.PROJECTS[1].cost); assert.equal(S.build(d, 'bakery'), false);
  winAll(d, 2); st = S.townState(d);
  assert.deepEqual(st.available.map(p => p.id), ['houses', 'square', 'garden']);
  assert.ok(st.available.length <= 3 && st.canBuild.includes('houses'));
  assert.ok(S.chapterDone(d, 2) && !S.chapterDone(d, 3));
  // historier: kapittel 1–2 venter til de er vist
  assert.deepEqual(S.pendingStories(d), [1, 2]); S.markStorySeen(d, 1); assert.deepEqual(S.pendingStories(d), [2]);
  // alle prosjekter i et fullført spill
  winAll(d, 10); d.totalRescued = 99999;
  for (let i = 0; i < 20; i++) { const a = S.townState(d).available[0]; if (a) S.build(d, a.id); }
  assert.ok(!S.townState(d).done); assert.deepEqual(S.townState(d).locked.map(p => p.id), ['rink']);   // kapittel 11 mangler
  winAll(d, 11); assert.ok(S.build(d, 'rink'));
  assert.ok(S.townState(d).done); assert.equal(S.townStage(d), 5); assert.equal(S.nextTownStep(d), null);
  // kostnadene følger omtrent hva man redder gjennom spillet
  // pass 6: prisene følger det en typisk spiller tjener (≈ 85 % av ≈ 7 600 ved slutten av kapittel 11)
  const total = S.PROJECTS.reduce((a, p) => a + p.cost, 0); assert.ok(total >= 5000 && total <= 7500, String(total));
});
test('store: album, medaljer/antrekk, vinnerrekke og startSpecialFor', () => {
  const d = S.defaults();
  assert.deepEqual(S.addRares(d, ['gus', 'bo', 'gus']), ['gus', 'bo']); assert.deepEqual(S.addRares(d, ['gus']), []);
  assert.equal(d.album.gus, 3); assert.equal(S.albumCount(d), 2);
  d.levels[5] = { stars: 2, best: 10 };
  const [t1, t2, t3] = L.masteryFor(L.LEVELS.find(l => l.id === 5)).map(t => t.id);
  assert.deepEqual(S.recordMastery(d, 5, [t1, t2]), [t1, t2]);
  assert.deepEqual(S.recordMastery(d, 5, [t2, t3]), [t3]);
  assert.deepEqual(d.levels[5], { stars: 2, best: 10, mastery: [t1, t2, t3] });
  assert.equal(S.medalsTotal(d), 3);
  assert.deepEqual(S.unlockedOutfits(d).map(o => o.id), ['scarf']);
  assert.equal(S.equipOutfit(d, 'cape'), false); assert.ok(S.equipOutfit(d, 'scarf')); assert.ok(S.equipOutfit(d, 'scarf', false));
  assert.equal(S.OUTFITS.filter(o => !o.region).length, 9); assert.equal(S.OUTFITS.filter(o => o.region).length, 6);
  assert.equal(new Set(S.OUTFITS.slice(0, 6).map(o => o.slot)).size, 6);
  assert.equal(S.recordWinStreak(d, true), 1); S.recordWinStreak(d, true); assert.equal(S.recordWinStreak(d, true), 3);
  assert.equal(S.recordWinStreak(d, false), 0); assert.equal(d.bestWinStreak, 3);
  assert.deepEqual([0, 2, 3, 4, 5, 7, 8, 20].map(S.startSpecialFor), [null, null, 'bearer', 'bearer', 'acrobat', 'acrobat', 'conductor', 'conductor']);
});
test('store: Tour – låses opp av bane 42, rekorder per stopp, kiste på festivalstopp første gang', () => {
  const d = S.defaults();
  assert.equal(S.tourUnlocked(d), false);
  d.levels[42] = { stars: 1, best: 1 }; assert.ok(S.tourUnlocked(d)); assert.equal(S.tourNext(d), 1);
  assert.ok(S.isTourStopUnlocked(d, 1) && !S.isTourStopUnlocked(d, 2));
  let r = S.recordTour(d, 1, 800, 2); assert.ok(r.first && r.newBest); assert.equal(r.chest, null);
  assert.equal(d.tour.best, 1); assert.equal(S.tourNext(d), 2);
  r = S.recordTour(d, 1, 500, 0); assert.ok(!r.newBest); assert.deepEqual(d.tour.stops[1], { stars: 2, best: 800 });
  const h0 = d.boosters.hammer + d.boosters.plus + d.boosters.shuffle;
  r = S.recordTour(d, 5, 900, 1); assert.ok(Array.isArray(r.chest) && r.chest.length >= 2);
  assert.equal(d.boosters.hammer + d.boosters.plus + d.boosters.shuffle, h0 + r.chest.length);
  assert.equal(S.recordTour(d, 5, 950, 3).chest, null);
  assert.equal(S.starsTotal(d), 1);                                  // Tour-stjerner teller ikke i bane-stjernene
  assert.deepEqual(S.recordMastery(d, 'tour-5', ['noUndo']), ['noUndo']); assert.deepEqual(d.tour.stops[5].mastery, ['noUndo']);
});
}

// ======================================================================= pass 4: snø og snømenn
console.log('pass 4: snow, snowmen, chapter 11');
{
const L = await import('./levels.js');
const S = await import('./store.js');
const snowLv = (layout, goals, extra = {}) => ({ id: 'sn', N: layout.length, C: 6, moves: 3, maxLen: 2, rounds: 5, seed: 7, goals, layout, noLastFew: true, ...extra });
// 6×6 fyll uten treff med overlay; tokens kan ha snø
const lay6 = (ovl = {}) => Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => ovl[`${r},${c}`] ?? filler(r, c)).join(' '));
test('snø: «*»/«**»-suffiks gir state.snow (lag per celle), null uten snø; token-varianter; feil på void', () => {
  const s = E.newGame(snowLv(lay6({ '0,0': '0*', '1,1': '.**', '2,2': '*', '3,3': '1s*', '4,4': 'm**' }), [{ type: 'snow', n: 'all' }]));
  assert.equal(s.snow[0][0], 1); assert.equal(s.snow[1][1], 2); assert.equal(s.snow[2][2], 1); assert.equal(s.snow[3][3], 1); assert.equal(s.snow[4][4], 2);
  assert.equal(s.snow.flat().filter(x => x).length, 5);
  assert.equal(s.grid[0][0].color, 0); assert.ok(s.grid[3][3].stubborn && s.grid[3][3].color === 1); assert.equal(s.grid[4][4].snowman, 2);
  assert.equal(s.goals[0].n, 5);                                     // n:'all' = snødekte celler
  assert.deepEqual(E.resolveGoals(snowLv(lay6({ '0,0': '0*', '5,5': '**', '2,3': 'm' }), [{ type: 'snow', n: 'all' }, { type: 'snowman', n: 'all' }])).map(g => g.n), [2, 1]);
  assert.deepEqual([s.stats.snow, s.stats.snowLayers, s.stats.snowmen, s.stats.snowmanHits], [0, 0, 0, 0]);
  assert.equal(E.newGame(lvl()).snow, null); assert.ok(!('snow' in E.newGame(lvl()).stats));
  assert.throws(() => E.newGame(snowLv(lay6({ '0,0': '#*' }), [{ type: 'score', n: 9 }])));
  assert.throws(() => E.newGame(snowLv(lay6({ '0,0': '0***' }), [{ type: 'score', n: 9 }])));
  const c = E.cloneState(s); c.snow[0][0] = 0; assert.equal(s.snow[0][0], 1);   // cloneState kopierer snøen
});
test('snø: treff tar ett lag (snow-hendelse rett etter remove), snøen flytter seg ikke med skyv; stats og mål', () => {
  const s = E.newGame(snowLv(lay6({ '0,0': '0*', '0,1': '0**', '0,4': '1*', '1,2': '0*' }), [{ type: 'snow', n: 'all' }]));
  assert.ok(E.applyShift(s, 'col', 2, -1));                         // rød fra (1,2) opp til (0,2): 0 0 0
  assert.equal(s.snow[1][2], 1); assert.equal(s.snow[0][2], 0);      // snøen ble liggende i cella
  const res = E.resolveRound(s), ev = res.events;
  const ri = ev.findIndex(e => e.type === 'remove'), si = ev.findIndex(e => e.type === 'snow');
  assert.ok(ri >= 0 && si > ri && ev.slice(ri + 1, si).every(e => e.type === 'rare' || e.type === 'paint'));
  assert.deepEqual(ev[si].cells.sort(), [[0, 0, 0], [0, 1, 1]]);
  assert.equal(s.snow[0][0], 0); assert.equal(s.snow[0][1], 1);
  assert.equal(s.stats.snow, 1); assert.equal(s.stats.snowLayers, 2);
  assert.deepEqual(E.goalProgress(s).map(g => [g.have, g.n]), [[1, 4]]);
  const sum = E.summarizeRound(res, null, null); assert.equal(sum.snow, 1);
});
test('snø: hammer og spesialeffekter rydder også; vakt som går, rydder cella si', () => {
  let s = E.newGame(snowLv(lay6({ '2,2': '1**' }), [{ type: 'snow', n: 'all' }]));
  const r1 = E.useHammer(s, 2, 2);
  assert.ok(r1.events.some(e => e.type === 'snow' && e.cells[0][0] === 2 && e.cells[0][2] === 1)); assert.equal(s.snow[2][2], 1);
  s = E.newGame(snowLv(lay6({ '2,2': '1B', '5,2': '4*', '0,2': '3**' }), [{ type: 'snow', n: 'all' }]));
  const rb = E.useHammer(s, 2, 2);                                  // bæreren tar hele kolonne 2
  const ai = rb.events.findIndex(e => e.type === 'activate'), sb = rb.events.findIndex(e => e.type === 'snow');
  assert.ok(ai >= 0 && sb > ai); assert.equal(s.snow[5][2], 0); assert.equal(s.snow[0][2], 1);
  s = E.newGame(snowLv(lay6({ '2,2': 'g*' }), [{ type: 'snow', n: 'all' }]));
  const r2 = E.useHammer(s, 2, 2);
  const gi = r2.events.findIndex(e => e.type === 'guard'), sn = r2.events.findIndex(e => e.type === 'snow');
  assert.ok(gi >= 0 && sn > gi); assert.equal(s.snow[2][2], 0); assert.equal(s.stats.snow, 1);
});
test('snømann: aldri med i treff, låser ingenting, 2 treff inntil (ett per steg) → smelter, fylles på', () => {
  const s = E.newGame(snowLv(lay6({ '1,1': 'm', '0,0': '0', '0,1': '0', '1,2': '0' }), [{ type: 'snowman', n: 1 }]));
  const m = s.grid[1][1];
  assert.equal(m.snowman, 2); assert.ok(E.canShift(s, 'row', 1) && E.canShift(s, 'col', 1));
  assert.ok(!E.analyze(s.grid).groups.some(g => g.cells.some(([r, c]) => r === 1 && c === 1)));
  assert.ok(E.applyShift(s, 'col', 2, -1));
  const res = E.resolveRound(s);
  const sm = res.events.filter(e => e.type === 'snowman');
  assert.ok(sm.length >= 1); assert.deepEqual(sm[0].tileIds, [m.id]); assert.deepEqual(sm[0].left, [1]); assert.deepEqual(sm[0].cells, [[1, 1]]);
  assert.equal(s.stats.snowmanHits >= 1, true);
  // andre treff: hammer
  const where = () => { for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if (s.grid[r][c]?.id === m.id) return [r, c]; return null; };
  if (s.stats.snowmen === 0) {
    const [r, c] = where(); const h = E.useHammer(s, r, c);
    const e = h.events.find(x => x.type === 'snowman'); assert.deepEqual(e.left, [0]);
    assert.equal(where(), null); assert.ok(full(s)); assert.ok(h.events.some(x => x.type === 'fillStep'));
  }
  assert.equal(s.stats.snowmen, 1); assert.equal(E.goalProgress(s)[0].have, 1); assert.equal(s.stats.removedByColor.reduce((a, b) => a + b, 0) > 0, true);
});
test('snømann: spesialområde treffer, dirigent hopper over, finale/stokk om/startSpecial velger den aldri', () => {
  let s = E.newGame(snowLv(lay6({ '2,2': '3m', '2,3': '3m' }), [{ type: 'snowman', n: 2 }]));
  const r = E.useHammer(s, 2, 0);                                   // vanlig figur: snømennene står (ikke nabo-effekt fra hammer)
  assert.ok(!r.events.some(e => e.type === 'snowman' && e.left.includes(0)));
  s = E.newGame(snowLv(lay6({ '2,2': '3m', '0,0': '3D' }), [{ type: 'snowman', n: 1 }]));
  const r2 = E.useHammer(s, 0, 0);                                  // dirigent i farge 3: snømann i farge 3 er ikke med
  const act = r2.events.find(e => e.type === 'activate');
  assert.ok(act && !act.cells.some(([a, b]) => a === 2 && b === 2));
  s = E.newGame(snowLv(lay6({ '2,2': '1m', '2,0': '1C' }), [{ type: 'snowman', n: 1 }]));
  const r3 = E.useHammer(s, 2, 0);                                  // sirkus (5×5) treffer snømannen én gang
  assert.deepEqual(r3.events.find(e => e.type === 'snowman')?.left, [1]);
  for (let seed = 1; seed < 15; seed++) {
    const lv = { ...snowLv(lay6({ '1,1': 'm', '2,4': 'm', '4,2': 'm' }), [{ type: 'score', n: 1e9 }]), seed, layout: lay6({ '1,1': 'm', '2,4': 'm', '4,2': 'm' }).map(row => row.replace(/[0-9]/g, '.')) };
    const g = E.newGame(lv, { startSpecial: 'bearer' });
    assert.ok(g.grid.flat().every(t => !(t.snowman && t.kind !== 'normal')));
    g.won = true; g.round = 2; const f = E.finale(g);
    assert.ok(f.events.filter(e => e.type === 'finale').every(e => e.specials.every(p => !(p.r === 1 && p.c === 1) || !g.grid[1][1]?.snowman)));
  }
});
test('snø/snømenn: hint og nearMiss ser halve jobber; reason-tekster; summarizeRound teller', () => {
  const s = E.newGame(snowLv(lay6({ '0,0': '0', '0,1': '0', '1,2': '0', '1,1': 'm' }), [{ type: 'snowman', n: 1 }]));
  const h = E.hint(s);
  assert.ok(h && h.gains[0]?.type === 'snowman', JSON.stringify(h));
  assert.match(h.reason, /snowman/i);
  const s2 = E.newGame(snowLv(lay6({ '0,0': '0**', '0,1': '0**', '1,2': '0' }), [{ type: 'snow', n: 'all' }]));
  const h2 = E.hint(s2);
  assert.ok(h2 && h2.gains[0]?.type === 'snow' && h2.gains[0].partial, JSON.stringify(h2));
  assert.match(h2.reason, /snow/i);
  const s3 = E.newGame(snowLv(lay6({ '0,0': '0*', '0,1': '0*', '1,2': '0' }), [{ type: 'snow', n: 'all' }]));
  const h3 = E.hint(s3); assert.match(h3.reason, /^(Clears 2 snowy squares|Sets up 2 cleared snowy squares with your next slide)$/);
  // nearMiss: Done uten skyv → glippen gjelder snømålet
  const nm = E.nearMiss(s3);
  assert.ok(nm && nm.goal === 'snow' && /snowy square/.test(nm.text) && nm.gains.every(g => !g.partial), JSON.stringify(nm));
  const b = E.cloneState(s3); E.applyShift(s3, h3.axis, h3.idx, h3.steps);
  if (h3.followUp) E.applyShift(s3, h3.followUp.axis, h3.followUp.idx, h3.followUp.steps);
  const res = E.resolveRound(s3);
  const sum = E.summarizeRound(res, b, s3);
  assert.equal(sum.snow, 2); assert.deepEqual(sum.gains, [{ type: 'snow', color: undefined, n: 2 }]);
});
test('snø/snømenn: deterministisk; cloneState/angre; brettet fullt og uten treff etter mange runder', () => {
  const lv = { id: 'w', N: 7, C: 5, moves: 3, maxLen: 2, rounds: 30, seed: 5, goals: [{ type: 'snow', n: 'all' }, { type: 'snowman', n: 'all' }],
    layout: ['. . . . . . .', '. m .* .* .* m .', '. .** .** .* .* .* .', '. .* . m . .* .', '. .* .* .* .** .* .', '. m .* .* .* m .', '. . . . . . .'] };
  const run = () => {
    const s = E.newGame(lv), rnd = E.createRng(3), out = [];
    for (let k = 0; k < 12 && !s.over; k++) {
      for (let m = 0; m < 3; m++) { const ax = rnd.int(2) ? 'row' : 'col'; E.applyShift(s, ax, rnd.int(7), rnd.int(2) ? 1 : -1); }
      const res = E.resolveRound(s); out.push(res.events);
      assert.ok(full(s) && noMatches(s));
      assert.ok(s.snow.flat().every(x => x >= 0 && x <= 2));
      assert.equal(s.stats.snow, s.snowInit.flat().filter((x, i) => x > 0 && s.snow.flat()[i] === 0).length);
      assert.equal(s.stats.snowmen, 5 - s.grid.flat().filter(t => t.snowman).length);
    }
    return { out, s };
  };
  const a = run(), b = run();
  assert.deepEqual(a.out, b.out);
  assert.ok(a.s.stats.snowLayers > 0 && a.s.stats.snowmanHits > 0);
  const s = E.newGame(lv); const w0 = JSON.stringify(s.snow); E.applyShift(s, 'row', 0, 1); E.undo(s); assert.equal(JSON.stringify(s.snow), w0);
});
test('kapittel 11: seks vinterbaner 43–48, siste hard, snø/snømann-mål, historie og prosjekt', () => {
  const ch = L.LEVELS.filter(l => l.chapter === 11);
  assert.deepEqual(ch.map(l => l.id), [43, 44, 45, 46, 47, 48]);
  assert.ok(ch.every(l => l.winter === true)); assert.ok(ch[5].hard && ch.slice(0, 5).every(l => !l.hard));
  assert.ok(L.LEVELS.filter(l => l.chapter <= 10).every(l => !l.winter));
  assert.ok(ch.some(l => l.goals.some(g => g.type === 'snow')) && ch.some(l => l.goals.some(g => g.type === 'snowman')));
  const c11 = L.CHAPTERS.find(c => c.id === 11);
  assert.equal(c11.name, 'Snow Day'); assert.ok(c11.story.length >= 2 && c11.story.every(x => L.TOWNSFOLK.includes(x.who)));
  assert.ok(c11.story.some(x => /Ice Rink/.test(x.text)));
  assert.equal(S.PROJECTS.find(p => p.chapter === 11)?.name, 'Ice Rink');
  for (const l of ch) { const s = E.newGame(l); assert.ok(noMatches(s)); assert.equal(E.masteryFor ? 0 : 0, 0); assert.equal(L.masteryFor(l).length, 3); }
  // sjeldne: Lulu kan dukke opp i kapittel 11 (ny pool-oppføring), ingen ny sjelden
  assert.equal(L.RARES.length, 12); assert.ok(E.rarePoolFor(ch[0]).includes('lulu'));
  assert.ok(!E.rarePoolFor(L.LEVELS.find(l => l.id === 40)).includes('lulu'));
});
test('Tour: snø-stopp først fra stopp 41 (winter, snow-mål), 1–40 uten snø; Touren låses fortsatt opp av bane 42', () => {
  for (let n = 1; n <= 40; n++) { const l = L.tourLevel(n); assert.ok(!l.winter && !(l.layout ?? []).some(r => /\*|m/.test(r)) && !l.goals.some(g => g.type === 'snow')); }
  const snowy = []; for (let n = 41; n <= 100; n++) if (L.isTourSnowStop(n)) snowy.push(n);
  assert.ok(snowy[0] === 41 && snowy.length >= 10, snowy.join());
  for (const n of snowy) {
    const l = L.tourLevel(n), s = E.newGame(l);
    assert.ok(l.winter && l.goals[0].type === 'snow' && s.snow && l.goals[0].n <= s.snow.flat().filter(x => x).length);
    assert.ok(noMatches(s)); assert.equal(JSON.stringify(L.tourLevel(n)), JSON.stringify(l));
    assert.ok(l.starRounds[1] < l.starRounds[0] && l.starRounds[0] <= l.rounds);
  }
  assert.ok(L.tourLevel(45).festival && L.tourLevel(45).goals.some(g => g.type === 'snowman'));
  // pass 5: «Snow Carnival» bare på snødekte stopp, og festivaler utenfor Frosty Hills har ingen snø
  for (let n = 5; n <= 240; n += 5) { const l = L.tourLevel(n); if (l.name === 'Snow Carnival') assert.ok(l.winter && L.isTourSnowStop(n), String(n)); if (L.tourRegion(n).id !== 'frost') assert.ok(!l.winter, String(n)); }
  const d = S.defaults(); d.levels[42] = { stars: 1, best: 1 }; assert.ok(S.tourUnlocked(d));
  const d2 = S.defaults(); d2.levels[48] = { stars: 1, best: 1 }; assert.ok(!S.tourUnlocked(d2));
  assert.ok(S.isLevelUnlocked(d, L.LEVELS, 43) && !S.isLevelUnlocked(d, L.LEVELS, 44)); assert.equal(S.nextLevelId(d, L.LEVELS), 1);
});
}

// ================================================================ pass 5
{
console.log('pass 5: ærlig hint, nytt påfyll per forsøk, dragPreview, så nær, angrelige hjelpemidler, mestring, store');
const L = await import('./levels.js');
const S = await import('./store.js');
test('newGame attempt: samme startbrett, nytt påfyll; attempt 0 = som før', () => {
  for (const id of [4, 24, 32, 45]) {
    const lv = L.LEVELS.find(l => l.id === id);
    const a = E.newGame(lv), a0 = E.newGame(lv, { attempt: 0 }), b = E.newGame(lv, { attempt: 1 }), c = E.newGame(lv, { attempt: 2 });
    assert.deepEqual(colorsOf(a), colorsOf(b)); assert.deepEqual(colorsOf(a), colorsOf(c)); assert.deepEqual(ids(a), ids(b));
    assert.equal(a.rng.s, a0.rng.s); assert.equal(a.attempt, 0); assert.equal(b.attempt, 1);
    assert.notEqual(a.rng.s, b.rng.s); assert.notEqual(b.rng.s, c.rng.s);
    assert.deepEqual(colorsOf(E.newGame(lv, { attempt: 1 })), colorsOf(b));         // deterministisk per forsøk
    // samme skyv → samme treff, men (som regel) annet påfyll
    const runs = [a, b, c].map(s => { for (let k = 0; k < 2; k++) { const sh = E.hint(s); if (sh) E.applyShift(s, sh.axis, sh.idx, sh.steps); E.resolveRound(s); } return JSON.stringify(colorsOf(s)); });   // to runder: målfarge-garantien kan gjøre ett lite påfyll likt
    assert.ok(new Set(runs).size >= 2, `bane ${id}: påfyllet er likt i alle forsøk`);
    assert.ok(full(a) && full(b) && noMatches(b));
  }
  // ugyldig attempt = 0
  const lv = L.LEVELS[5]; assert.equal(E.newGame(lv, { attempt: -3 }).rng.s, E.newGame(lv).rng.s); assert.equal(E.newGame(lv, { attempt: 'x' }).attempt, 0);
});
test('ærlig hint: ser ikke påfyllet – samme brett med annet påfyll gir samme hint', () => {
  for (const id of [6, 12, 20, 33, 44]) {
    const lv = L.LEVELS.find(l => l.id === id);
    const a = E.newGame(lv), b = E.newGame(lv, { attempt: 3 });
    const ha = E.hint(a), hb = E.hint(b);
    const pick = h => h && { axis: h.axis, idx: h.idx, steps: h.steps, reason: h.reason, followUp: h.followUp };
    assert.deepEqual(pick(ha), pick(hb), `bane ${id}`);
  }
});
test('ærlig hint: reason lover aldri mer enn det viste skyvet gir; «with your next slide» bare med followUp', () => {
  for (const id of [3, 5, 9, 10, 13, 21, 30, 40, 46]) {
    const lv = L.LEVELS.find(l => l.id === id);
    for (const attempt of [0, 1]) {
      const s = E.newGame(lv, { attempt });
      for (let m = 0; m < s.moves; m++) {
        const h = E.hint(s); if (!h) break;
        assert.ok(!/combo ×|cascade ×[2-9]/.test(h.reason), h.reason);
        assert.equal(/with your next slide$/.test(h.reason), !!h.followUp, h.reason);
        // uten followUp: gevinsten i reason er det skyvet alene gir på det synlige brettet (første treff-steg)
        if (!h.followUp) {
          const t = E.blindState(s); E.applyShift(t, h.axis, h.idx, h.steps);
          const before = E.blindState(s); const b = E.cloneState(before); E.resolveRound(b); E.resolveRound(t);
          const m1 = /(\d+) (reds|yellows|greens|blues|purples|oranges|figures)$/.exec(h.reason);
          if (m1) { const col = ['reds', 'yellows', 'greens', 'blues', 'purples', 'oranges'].indexOf(m1[2]); assert.ok(t.stats.removedByColor[col] - b.stats.removedByColor[col] >= +m1[1], h.reason); }
        }
        assert.ok(h.now && typeof h.now.points === 'number' && h.now.cascades <= 1);
        E.applyShift(s, h.axis, h.idx, h.steps);
      }
    }
  }
});
test('blindState: påfyllet er plassholdere (aldri treff), ingen RNG-trekk, state urørt', () => {
  const lv = L.LEVELS.find(l => l.id === 12), s = E.newGame(lv);
  const h = E.hint(s); E.applyShift(s, h.axis, h.idx, h.steps);
  const snap = JSON.stringify(colorsOf(s)), rs = s.rng.s;
  const b = E.blindState(s); const res = E.resolveRound(b);
  assert.equal(JSON.stringify(colorsOf(s)), snap); assert.equal(s.rng.s, rs); assert.equal(b.rng.s, rs);
  assert.equal(res.events.filter(e => e.type === 'cascade').length, 1);
  const spawned = res.events.filter(e => e.type === 'fillStep').flatMap(e => e.spawns);
  assert.ok(spawned.length > 0 && spawned.every(sp => sp.tile.color == null && sp.tile.blind));
  assert.ok(b.grid.flat().every(t => t));
  assert.ok(b.stats.removedByColor.every(n => Number.isFinite(n)));
});
test('hint følger ærlig: hint-boten vinner, men stjerner er ikke gratis (bane 9 og 13)', () => {
  for (const id of [9, 13]) {
    const lv = L.LEVELS.find(l => l.id === id);
    let s = E.newGame(lv);
    while (!s.over) { for (let q = 0; q < 8 && s.movesLeft > 0; q++) { const h = E.hint(s); if (!h || !E.applyShift(s, h.axis, h.idx, h.steps)) break; } E.resolveRound(s); }
    assert.ok(E.starsFor(s) <= 3);
  }
});
test('dragPreview: treff, spesialer som dannes, superkombo og hindringer som treffes; urørt state', () => {
  // rad på 4 (Lifter dannes) ved siden av en sovende og en kasse; en sta i treffet
  let s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0s'], [3, 3, '0'], [2, 0, '1z'], [4, 3, '2k']]));
  const snap = JSON.stringify(s.grid);
  let p = E.dragPreview(s);
  assert.equal(JSON.stringify(s.grid), snap);
  assert.equal(p.matches.length, 1); assert.equal(p.matches[0].length, 4);
  assert.deepEqual(p.specials.map(x => x.kind), ['bearer']);
  const types = p.hits.map(h => h.type).sort();
  assert.deepEqual(types, ['crate', 'stubborn', 'wake']);
  // to spesialer i samme treff → superkombo
  s = board(7, ov([[3, 0, '0B'], [3, 1, '0'], [3, 2, '0A']]));
  p = E.dragPreview(s);
  assert.equal(p.superCombos.length, 1); assert.equal(p.superCombos[0].key, 'acrobat+bearer'); assert.equal(p.superCombos[0].name, E.COMBOS['acrobat+bearer'].name);
  // spesial i treffet med en levende spesial inntil
  s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0D'], [2, 2, '1C']]));
  p = E.dragPreview(s);
  assert.equal(p.superCombos[0]?.key, 'circus+conductor');
  // ingen treff: tomt; noSpecials: ingen spesialer
  assert.deepEqual(E.dragPreview(board(6)), { matches: [], specials: [], superCombos: [], hits: [], deliveries: [], nearLinks: [] });
  s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [3, 3, '0'], [3, 4, '0']]), { noSpecials: true });
  assert.deepEqual(E.dragPreview(s).specials, []);
  // snø under treffet
  s = E.newGame({ id: 'w', N: 6, C: 6, moves: 3, maxLen: 2, rounds: 5, seed: 1, goals: [{ type: 'snow', n: 'all' }], layout: ['0* 0* 0 3 4 5', '3 4 5 3 4 5', '4 5 3 4 5 3', '3 4 5 3 4 5', '4 5 3 4 5 3', '5 3 4 5 3 4'] });
  assert.equal(E.dragPreview(s).hits.filter(h => h.type === 'snow').length, 2);
  // samsvar med motoren: spesialen dannes der dragPreview sier
  s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [3, 3, '0'], [3, 4, '0']]));
  const sp = E.dragPreview(s).specials[0], res = E.resolveRound(E.cloneState(s));
  const ev = res.events.find(e => e.type === 'specialCreated'); assert.deepEqual([ev.r, ev.c, ev.kind], [sp.r, sp.c, sp.kind]);
});
test('dragPreview: raskt (< 4 ms på 8×8, også med mange treff)', () => {
  const lv = L.LEVELS.find(l => l.id === 30), s = E.newGame(lv);
  const boards = [];
  for (const ax of ['row', 'col']) for (let i = 0; i < 8; i++) for (const k of [-2, -1, 1, 2]) { const c = E.cloneState(s); if (E.applyShift(c, ax, i, k)) boards.push(c); }
  boards.push(board(8, ov([[0, 0, '0'], [0, 1, '0'], [0, 2, '0'], [1, 0, '0'], [1, 1, '0'], [1, 2, '0'], [2, 0, '0'], [2, 1, '0'], [2, 2, '0'], [5, 2, '1B'], [5, 3, '1'], [5, 4, '1C']])));
  for (const b of boards) E.dragPreview(b);       // varm opp
  let worst = 0;
  for (const b of boards) { const t0 = performance.now(); for (let i = 0; i < 20; i++) E.dragPreview(b); worst = Math.max(worst, (performance.now() - t0) / 20); }
  assert.ok(worst < 4, `dragPreview tok ${worst.toFixed(2)} ms`);
});
test('goalFraction og soClose: «så nær» bare når det som mangler er lite', () => {
  const s = board(6, {}, { goals: [{ type: 'square', n: 20 }, { type: 'chain', n: 2 }] });
  s.stats.squares = 4; s.over = true;
  assert.ok(Math.abs(E.goalFraction(s) - 0.1) < 1e-9);
  assert.equal(E.soClose(s, { gains: [{ type: 'square', n: 3 }] }), false);             // 16 + 2 mangler, glippen gir 3
  s.stats.squares = 18; s.stats.chains = 2;
  assert.equal(E.soClose(s, { gains: [{ type: 'square', n: 2 }] }), true);               // 2 mangler, glippen gir 2
  s.stats.squares = 16;
  assert.equal(E.soClose(s, { gains: [{ type: 'square', n: 1 }] }), false);              // 4 mangler, 1 < 60 %
  assert.equal(E.soClose(s, null), false);
  s.stats.squares = 18; assert.equal(E.soClose(s, null), true);                           // hvert mål ≥ 90 % nådd
  s.stats.squares = 20; s.won = true; assert.equal(E.soClose(s, null), false);
  assert.equal(E.goalFraction(s), 1);
});
test('nearMiss er ærlig (blindt påfyll) og sier «cascade», ikke «combo»', () => {
  for (const id of [5, 12, 21]) {
    const lv = L.LEVELS.find(l => l.id === id);
    const a = E.newGame(lv), b = E.newGame(lv, { attempt: 2 });
    const na = E.nearMiss(a), nb = E.nearMiss(b);
    assert.deepEqual(na && { shift: na.shift, text: na.text }, nb && { shift: nb.shift, text: nb.text });
    if (na) assert.ok(!/combo/.test(na.text), na.text);
  }
});
test('hammer/stokk med {undoable:true}: angre gir alt tilbake (også skyvene før); uten: som før', () => {
  const lv = L.LEVELS.find(l => l.id === 20);
  const s = E.newGame(lv);
  const h = E.hint(s); E.applyShift(s, h.axis, h.idx, h.steps);
  const before = JSON.stringify({ g: colorsOf(s), score: s.score, stats: s.stats, ml: s.movesLeft, rng: s.rng.s });
  const r = E.useHammer(s, 0, 0, { undoable: true });
  assert.ok(r && s.stats.boostersUsed === 1 && s.undoStack.length === 2);
  assert.ok(E.undo(s)); assert.equal(s.lastUndo.kind, 'hammer');
  const after = JSON.parse(JSON.stringify({ g: colorsOf(s), score: s.score, stats: s.stats, ml: s.movesLeft, rng: s.rng.s }));
  const b = JSON.parse(before); b.stats.undos = 1;
  assert.deepEqual(after, b);
  assert.ok(E.undo(s)); assert.equal(s.lastUndo.kind, 'slide'); assert.equal(s.movesLeft, s.moves);
  // stokk
  const t = E.newGame(lv); E.applyShift(t, h.axis, h.idx, h.steps);
  const g0 = JSON.stringify(colorsOf(t));
  assert.ok(E.shuffleBoard(t, { undoable: true })); assert.ok(E.undo(t)); assert.equal(t.lastUndo.kind, 'shuffle');
  assert.equal(JSON.stringify(colorsOf(t)), g0); assert.equal(t.stats.boostersUsed | 0, 0);
  // cloneState tåler angre-stabelen med øyeblikksbilder
  const u = E.newGame(lv); E.applyShift(u, h.axis, h.idx, h.steps); E.useHammer(u, 1, 1, { undoable: true });
  const uc = E.cloneState(u); assert.ok(E.undo(uc)); assert.ok(E.undo(uc)); assert.equal(u.undoStack.length, 2);
  E.resolveRound(u); assert.equal(u.undoStack.length, 0);
  // standard (uten undoable): angre-stabelen tømmes som før
  const v = E.newGame(lv); E.applyShift(v, h.axis, h.idx, h.steps); E.useHammer(v, 1, 1); assert.equal(v.undoStack.length, 0);
});
test('mestring pass 5: dører, akser, «i én runde», Festparade, superkomboer – og angre teller riktig', () => {
  const lv = { id: 'd', N: 6, C: 6, moves: 3, maxLen: 2, rounds: 5, seed: 3, goals: [{ type: 'score', n: 1e9 }], doors: { rows: [2], cols: [] } };
  const s = E.newGame(lv);
  assert.ok(E.applyShift(s, 'row', 2, 2)); assert.equal(s.stats.doorOut, 2); assert.deepEqual(s.stats.axes, { row: 1 });
  assert.ok(E.applyShift(s, 'col', 1, 1)); assert.deepEqual(s.stats.axes, { row: 1, col: 1 });
  assert.ok(E.undo(s)); assert.deepEqual(s.stats.axes, { row: 1 }); assert.ok(E.undo(s)); assert.equal(s.stats.doorOut, 0);
  const w = { ...s, won: true, stats: { ...s.stats, doorOut: 12, axes: { row: 4 }, roundBest: { woken: 3, home: 2, crates: 1, snowmen: 2, guards: 0 }, combos: 2 }, finale: { count: 6 } };
  const T = [{ id: 'doorOut', n: 12 }, { id: 'onlyRows' }, { id: 'onlyCols' }, { id: 'wakeRound', n: 3 }, { id: 'homeRound', n: 2 }, { id: 'crateRound', n: 2 },
    { id: 'meltRound', n: 2 }, { id: 'guardRound', n: 2 }, { id: 'parade', n: 6 }, { id: 'combo2', n: 2 }];
  assert.deepEqual(E.masteryDone(w, T), ['doorOut', 'onlyRows', 'wakeRound', 'homeRound', 'meltRound', 'parade', 'combo2']);
  // roundBest måles per runde
  const z = board(6, ov([[2, 0, '0'], [2, 1, '0'], [2, 2, '0'], [1, 1, '1z'], [3, 2, '2z']]), { goals: [{ type: 'wake', n: 5 }] });
  E.resolveRound(z); assert.equal(z.stats.roundBest.woken, 2);
  // combosSeen
  const c = board(7, ov([[3, 0, '0B'], [3, 1, '0'], [3, 2, '0A']]));
  E.resolveRound(c); assert.deepEqual(c.stats.combosSeen, { 'acrobat+bearer': 1 });
});
test('masteryFor pass 5: ingen på bane 1–3, ingen noBoosters, perfectRound bare med 4+ skyv, oppgaver som passer banen', () => {
  for (const l of L.LEVELS) {
    const m = L.masteryFor(l);
    if (l.id <= 3) { assert.deepEqual(m, []); continue; }
    assert.equal(m.length, 3);
    assert.ok(!m.some(t => t.id === 'noBoosters'), String(l.id));
    if (m.some(t => t.id === 'perfectRound')) assert.ok(l.moves >= 4);
    for (const t of m) assert.equal(t.text, L.masteryText(t));
  }
  const fits = new Set(L.LEVELS.flatMap(l => L.masteryFor(l).map(t => t.id)));
  for (const id of ['wakeRound', 'crateRound', 'homeRound', 'meltRound', 'doorOut']) assert.ok(fits.has(id), id);
  assert.equal(L.masteryText({ id: 'noBoosters' }), 'Win with no boosters');          // gamle medaljer vises fortsatt
});
test('levels pass 5: Lifter på bane 4, første krone etter bane 8, kjeder etter spesialer, variert skyv-ressurs', () => {
  const by = id => L.LEVELS.find(l => l.id === id);
  assert.equal(L.LEVELS.length, 48); assert.deepEqual(L.LEVELS.map(l => l.id), Array.from({ length: 48 }, (_, i) => i + 1));
  assert.equal(by(4).teach, 'bearer'); assert.ok(!by(4).noSpecials); assert.ok(by(3).noSpecials);
  assert.ok(L.LEVELS.findIndex(l => l.hard) >= 8);
  assert.ok(L.LEVELS.find(l => l.teach === 'chain').id > by(4).id);
  assert.equal(by(3).tutorial.length, by(3).moves);                        // «Now tap Done» først når skyvene er brukt
  for (const id of [1, 2, 3, 10]) assert.ok(by(id).hintAfterTutorial);
  const late = L.LEVELS.filter(l => l.id >= 35), cfg = l => `${l.moves}x${l.maxLen}${l.bank ? 'b' : ''}`;
  assert.ok(late.filter(l => cfg(l) !== '3x2').length >= 5, late.map(cfg).join());
});
test('tourRegion: 6 regioner à 10 stopp, unike navn i regionen, suvenir på festivaler, vri på skyvene', () => {
  const seen = new Set();
  for (let n = 1; n <= 130; n++) {
    const R = L.tourRegion(n), l = L.tourLevel(n);
    assert.ok(R.id && R.name && typeof R.index === 'number' && R.first <= n && n <= R.last && R.last - R.first === 9);
    assert.equal(l.region, R.id);
    if (n % 5 === 0) assert.ok(l.souvenir && l.souvenir.id && L.TOUR_SOUVENIRS.some(s => s.id === l.souvenir.id));
    else assert.equal(l.souvenir, undefined);
    seen.add(R.id);
  }
  assert.equal(seen.size, 6);
  for (let k = 0; k < 13; k++) {
    const names = Array.from({ length: 10 }, (_, i) => L.tourLevel(k * 10 + i + 1).name);
    assert.equal(new Set(names).size, 10, names.join());
  }
  assert.equal(L.tourRegion(61).id, L.tourRegion(1).id); assert.equal(L.tourRegion(61).lap, 2);
  // vri: Orchard har sparegris, Mountains lange skyv, Old Town korte, Meadows dører
  assert.ok(Array.from({ length: 10 }, (_, i) => L.tourLevel(11 + i)).every(l => l.bank > 0));
  assert.ok(Array.from({ length: 10 }, (_, i) => L.tourLevel(21 + i)).some(l => l.maxLen >= 3 && l.moves <= 2));
  assert.ok(Array.from({ length: 10 }, (_, i) => L.tourLevel(31 + i)).some(l => l.maxLen === 1 && l.moves >= 4));
  assert.ok(Array.from({ length: 10 }, (_, i) => L.tourLevel(51 + i)).filter(l => l.doors).length >= 3);
  for (let n = 1; n <= 10; n++) assert.equal(L.tourLevel(n).regionTwist, undefined);
});
test('store pass 5: Combo Book, suvenirer, pynt og festival, antrekk beholdes, lagring renses', () => {
  const d = S.defaults();
  assert.deepEqual(S.recordCombos(d, { 'bearer+bearer': 2, 'nope': 3 }), ['bearer+bearer']);
  assert.deepEqual(S.recordCombos(d, { 'bearer+bearer': 1, 'circus+circus': 1 }), ['circus+circus']);
  assert.deepEqual(d.combosSeen, { 'bearer+bearer': 3, 'circus+circus': 1 }); assert.equal(S.combosSeenCount(d), 2);
  assert.equal(S.COMBO_BOOK.length, Object.keys(E.COMBOS).length);
  for (const k of S.COMBO_BOOK) assert.ok(E.COMBOS[k]);
  // suvenir: festival første gang
  d.levels[42] = { stars: 1, best: 1 };
  const r5 = S.recordTour(d, 5, 1000, 2);
  assert.deepEqual({ id: r5.souvenir.id, isNew: r5.souvenir.isNew }, { id: L.tourLevel(5).souvenir.id, isNew: true });
  assert.equal(S.recordTour(d, 5, 2000, 3).souvenir, null); assert.equal(S.souvenirCount(d), 1);
  assert.equal(S.recordTour(d, 6, 100, 1).souvenir, null);
  // migrering: vunne festivaler gir suvenir, gamle antrekk beholdes, tour.best fra stoppene, ukjente baner fjernes
  const old = { levels: { 4: { stars: 3, best: 1, mastery: ['noUndo', 'noBoosters', 'bigRound'] }, 999: { stars: 3, best: 1 } }, boosters: { hammer: 1, plus: 1, shuffle: 1 },
    tour: { best: 5000, stops: { 10: { stars: 2, best: 1 }, 11: { stars: 0, best: 0 } } } };
  for (let i = 5; i <= 21; i++) old.levels[i] = { stars: 1, best: 1, mastery: ['noUndo', 'noBoosters', 'bigRound'] };
  globalThis.localStorage = { _v: JSON.stringify(old), getItem() { return this._v; }, setItem(k, v) { this._v = v; } };
  const m = S.load();
  assert.equal(m.levels[999], undefined); assert.equal(S.starsTotal(m), 3 + 17);
  assert.equal(m.tour.best, 10);
  assert.ok(m.souvenirs[L.tourLevel(10).souvenir.id] === 1);
  assert.equal(S.medalsTotal(m), [4, ...Array.from({ length: 17 }, (_, i) => i + 5)].reduce((a, id) => a + S.masteryHave(m, id).length, 0));
  assert.ok(S.medalsTotal(m) < 54);
  assert.ok(m.outfitsOwned.includes('cape'));                            // 45 medaljer med de gamle tersklene
  assert.ok(!m.outfitsOwned.includes('sneakers'));
  assert.ok(S.unlockedOutfits(m).some(o => o.id === 'cape'));
  const mm = S.load(); mm.levels = {}; assert.ok(S.unlockedOutfits(mm).some(o => o.id === 'cape'));   // tas aldri bort
  // pynt og festival: bare når byen er ferdig
  const t = S.defaults(); t.totalRescued = 20000;
  assert.equal(S.decorState(t).open, false); assert.equal(S.buyDecoration(t, 'lamps'), false); assert.equal(S.throwFestival(t), null);
  t.town = { built: S.PROJECTS.map(p => p.id), spent: S.PROJECTS.reduce((a, p) => a + p.cost, 0) };
  const ds = S.decorState(t); assert.ok(ds.open && ds.available.length === S.DECORATIONS.length && ds.available.every(x => x.canBuy));
  const h0 = S.townState(t).helpers;
  assert.ok(S.buyDecoration(t, 'lamps')); assert.equal(S.buyDecoration(t, 'lamps'), false); assert.equal(S.buyDecoration(t, 'nope'), false);
  assert.equal(S.townState(t).helpers, h0 - 200);
  const f1 = S.throwFestival(t), f2 = S.throwFestival(t);
  assert.ok(f1 && f2 && f2.count === 2 && f1.booster !== f2.booster);
  assert.equal(S.townState(t).helpers, h0 - 200 - 2 * S.FESTIVAL_COST);
  globalThis.localStorage._v = JSON.stringify(t);
  const back = S.load(); assert.deepEqual(back.town.decor, ['lamps']); assert.equal(back.town.festivals, 2);
  // outfit-tersklene stiger og passer medaljene som finnes (bane 4–48 × 3)
  // pass 6: nivåer over 72 (de øverste trenger også Tour-medaljer); regionantrekkene har ingen medaljegrense
  const th = S.OUTFITS.filter(o => !o.region).map(o => o.medals); assert.ok(th.every((x, i) => !i || x > th[i - 1])); assert.ok(th[5] <= 45 * 3 * 0.6);
  assert.ok(th.at(-1) > 72 && th.at(-1) <= 45 * 3 + 40 * 3 * 0.5);
  delete globalThis.localStorage;
});
}
// ================================================================ pass 5 wave 2: navn, kjæledyr, bursdager, musikk
{
console.log('pass 5 wave 2: navneliste, kjæledyr, bursdager, musikk-innstilling');
const S = await import('./store.js');
test('store wave 2: nameFor/petFor deterministiske og varierte', () => {
  assert.deepEqual(S.nameFor(42), S.nameFor(42)); assert.deepEqual(S.petFor('x'), S.petFor('x'));
  const names = new Set(), kinds = {}; let pets = 0, nicks = 0;
  for (let i = 0; i < 2000; i++) {
    const n = S.nameFor(i); names.add(n.name); if (n.nick) { nicks++; assert.equal(n.full, `${n.name} ${n.nick}`); } else assert.equal(n.full, n.name);
    assert.ok(n.name.length <= 8);
    const p = S.petFor(i); if (p) { pets++; kinds[p.kind] = (kinds[p.kind] | 0) + 1; assert.ok(S.PET_NAMES[p.kind].includes(p.name)); }
  }
  assert.ok(names.size >= 60, 'mange ulike navn'); assert.ok(nicks > 350 && nicks < 650);
  assert.ok(pets > 330 && pets < 480, 'ca. 1 av 5 har kjæledyr: ' + pets);
  assert.ok(kinds.dog > 0 && kinds.cat > 0 && kinds.duck > 0);
});
test('store wave 2: recordRoster (farger fra byColor, sjeldne, bursdag, nye navn ved omspill, siste 60) og townFolk', () => {
  const d = S.defaults(); d.hood = 'frog';
  const a = S.recordRoster(d, { levelId: 12, levelName: 'Circus', byColor: [0, 4, 0, 0, 0, 0], rares: ['pip', 'nope'], seed: 7 });
  assert.equal(a.length, 1 + S.ROSTER_PER_LEVEL);
  assert.equal(a[0].rare, 'pip'); assert.equal(a[0].name, 'Chef Crumble');
  for (const e of a.slice(1)) { assert.equal(e.color, 1); assert.equal(e.hood, 'frog'); assert.equal(e.where, 'Rescued in Level 12, Circus!'); assert.ok(e.line.length > 10); assert.ok(e.pet === null || S.PET_KINDS.includes(e.pet.kind)); }
  const b = S.recordRoster(d, { levelId: 12, levelName: 'Circus', byColor: [0, 4, 0, 0, 0, 0], seed: 7 });
  assert.notDeepEqual(b.map(e => e.name + e.line), a.slice(1).map(e => e.name + e.line));   // omspill: nye folk
  assert.equal(S.recordRoster(d, { levelId: 13, byColor: [1, 0, 0, 0, 0, 0] }).length, 1);    // bare så mange som ble reddet
  assert.equal(S.recordRoster(d, { levelId: 13, byColor: [] }).length, 0);
  const bd = S.recordRoster(d, { levelId: 'tour-7', levelName: 'Mossy Mill', byColor: [2, 2, 0, 0, 0, 0], birthday: { name: 'Lulu' } });
  assert.equal(bd[0].name, 'Lulu'); assert.ok(bd[0].birthday); assert.equal(bd[0].where, 'Rescued in Tour stop 7, Mossy Mill!');
  for (let i = 0; i < 40; i++) S.recordRoster(d, { levelId: 20, byColor: [5, 5, 5, 5, 5, 5], seed: i });
  assert.equal(d.roster.length, S.ROSTER_MAX); assert.equal(d.roster.at(-1).id, d.rosterN);
  const tf = S.townFolk(d, 10);
  assert.equal(tf.length, 10); assert.equal(tf[0].id, d.rosterN); assert.ok(tf.every(e => e.full && e.where && e.line));
  // kort liste + innbyggere: fylles med gamle kjente; tom by: ingen
  const e = S.defaults(); assert.deepEqual(S.townFolk(e, 5), []);
  e.people = [10, 0, 0, 0, 0, 0]; const old = S.townFolk(e, 5);
  assert.equal(old.length, 5); assert.ok(old.every(x => x.old && x.color === 0)); assert.deepEqual(S.townFolk(e, 5), old);
});
test('store wave 2: birthdayFor ≈ 1 av 8, egen hash, ingen på bane 1–3; recordBirthday gir hjelpemiddel og huskes', () => {
  let c = 0, n = 0;
  for (let l = 4; l <= 48; l++) for (let a = 0; a < 40; a++) { n++; const b = S.birthdayFor(l, a); if (b) { c++; assert.ok(b.name && b.pick >= 0 && b.pick < 1); } }
  assert.ok(c / n > 0.09 && c / n < 0.16, 'andel ' + c / n);
  assert.deepEqual(S.birthdayFor(17, 3), S.birthdayFor(17, 3));
  for (let a = 0; a < 200; a++) for (const l of [1, 2, 3]) assert.equal(S.birthdayFor(l, a), null);
  let t = 0; for (let a = 0; a < 400; a++) if (S.birthdayFor('tour-9', a)) t++; assert.ok(t > 0);
  const d = S.defaults(); const h0 = { ...d.boosters };
  S.recordRoster(d, { levelId: 9, byColor: [1, 1, 1, 0, 0, 0], birthday: { name: 'Momo' } });
  d.roster[0].birthday = false;
  const r1 = S.recordBirthday(d, { name: 'Momo', levelId: 9, levelName: 'Wake-up' });
  const r2 = S.recordBirthday(d, { name: 'Pip', levelId: 10 });
  assert.ok(S.BOOSTER_KINDS.includes(r1.booster) && r1.booster !== r2.booster); assert.equal(r2.count, 2);
  assert.equal(d.boosters[r1.booster], h0[r1.booster] + 1);
  assert.equal(d.birthdays.length, 2); assert.deepEqual(d.birthdays[0].name, 'Momo'); assert.ok(d.roster[0].birthday);
  // lagring rundtur + rensing
  globalThis.localStorage = { _v: JSON.stringify(d), getItem() { return this._v; }, setItem(k, v) { this._v = v; } };
  const back = S.load();
  assert.deepEqual(back.roster, d.roster); assert.deepEqual(back.birthdays, d.birthdays); assert.equal(back.rosterN, d.rosterN); assert.equal(back.birthdaysTotal, 2);
  globalThis.localStorage._v = JSON.stringify({ roster: [{ name: 'X', pet: { kind: 'lion', name: 'Leo' }, hood: 'zzz', color: 99 }, 5, { nope: 1 }], birthdays: 'x', rosterN: -3 });
  const bad = S.load();
  assert.equal(bad.roster.length, 1); assert.equal(bad.roster[0].pet, null); assert.equal(bad.roster[0].hood, 'bear'); assert.equal(bad.roster[0].color, 5);
  assert.deepEqual(bad.birthdays, []); assert.equal(bad.rosterN, 0);
  delete globalThis.localStorage;
});
test('store wave 2: musikk-innstilling (standard på, migrering, av huskes)', () => {
  assert.equal(S.defaults().settings.music, true);
  globalThis.localStorage = { _v: JSON.stringify({ settings: { colorblind: true, fast: false } }), getItem() { return this._v; }, setItem(k, v) { this._v = v; } };
  const m = S.load(); assert.equal(m.settings.music, true); assert.equal(m.settings.colorblind, true);
  m.settings.music = false; S.save(m); assert.equal(S.load().settings.music, false);
  globalThis.localStorage._v = 'null'; assert.equal(S.load().settings.music, true);
  delete globalThis.localStorage;
});
}

// ======================================================================== pass 6 (engine)
{
const lay6 = (ovl = {}) => Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => ovl[`${r},${c}`] ?? filler(r, c)).join(' '));
const snowLv = (layout, goals, extra = {}) => ({ id: 'sn', N: layout.length, C: 6, moves: 3, maxLen: 2, rounds: 5, seed: 7, goals, layout, noLastFew: true, ...extra });
console.log('pass 6: Circus fra L/T, link-mål, «de siste få», superkombo teller, buddy, hint-tekster');
const L6 = await import('./levels.js');
test('Circus: T-form og +-form (3 + 3 som krysser) blir Circus i krysset; 3×3 virker fortsatt; dragPreview varsler', () => {
  // T: rad 2 c1..c3 + kolonne 2 r2..r4 (krysset (2,2))
  const t = board(7, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0'], [3, 2, '0'], [4, 2, '0']]));
  const pv = E.dragPreview(t);
  assert.deepEqual(pv.specials, [{ r: 2, c: 2, kind: 'circus' }]);
  const gr = firstStep(E.resolveRound(t).events)[1].groups;
  assert.equal(gr[0].special.kind, 'circus'); assert.deepEqual([gr[0].special.r, gr[0].special.c], [2, 2]); assert.deepEqual(gr[0].cross, [2, 2]);
  assert.equal(t.stats.made.circus, 1);
  // ren rekke på 5 er fortsatt Conductor, firkant 2×2 Acrobat, rekke på 4 Lifter
  const c5 = board(7, ov([[3, 1, '0'], [3, 2, '0'], [3, 3, '0'], [3, 4, '0'], [3, 5, '0']]));
  assert.equal(E.dragPreview(c5).specials[0].kind, 'conductor');
  const sq = board(7, ov([[3, 1, '0'], [3, 2, '0'], [4, 1, '0'], [4, 2, '0']]));
  assert.equal(E.dragPreview(sq).specials[0].kind, 'acrobat');
  // 3×3 i én farge: Circus som før
  const o = []; for (let r = 2; r < 5; r++) for (let c = 2; c < 5; c++) o.push([r, c, '1']);
  assert.equal(E.dragPreview(board(7, ov(o))).specials[0].kind, 'circus');
  // noSpecials: ingen Circus
  assert.equal(E.dragPreview(board(7, ov([[2, 1, '0'], [2, 2, '0'], [2, 3, '0'], [3, 2, '0'], [4, 2, '0']]), { noSpecials: true })).specials.length, 0);
});
test('Circus: krysset er en spesial/sta → tyngdepunktet (som før); L12 har en L ett skyv unna', () => {
  const t = board(7, ov([[2, 1, '0'], [2, 2, '0s'], [2, 3, '0'], [3, 2, '0'], [4, 2, '0']]));
  const sp = E.dragPreview(t).specials[0];
  assert.equal(sp.kind, 'circus'); assert.ok(!(sp.r === 2 && sp.c === 2));
  const l12 = L6.LEVELS.find(l => l.id === 12), s = E.newGame(l12);
  assert.ok(E.applyShift(s, 'row', 3, 2));
  assert.ok(E.dragPreview(s).specials.some(x => x.kind === 'circus'));
  assert.deepEqual(l12.goals[0], { type: 'special', kind: 'circus', n: 2 });
  const h = E.hint(E.newGame(l12)); assert.match(h.reason, /Circus/);
});
test('link-mål: figurer i kjeder teller (delvis uttelling); match-hendelsen har linked; hint/nearMiss/goalFraction forstår det', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [3, 3, '1'], [3, 4, '1'], [3, 5, '1']]), { goals: [{ type: 'link', n: 10 }] });
  const res = E.resolveRound(s);
  const gs = firstStep(res.events)[1].groups;
  assert.ok(gs.every(g => g.linked === 3));
  assert.ok(s.stats.linked >= 6);
  const gp = E.goalProgress(s)[0]; assert.equal(gp.type, 'link'); assert.equal(gp.have, s.stats.linked);
  assert.ok(E.goalFraction(s) > 0.5);
  // hint: ett skyv unna en kjede
  const h0 = board(7, ov([[3, 0, '0'], [3, 1, '0'], [2, 2, '0'], [3, 3, '1'], [3, 4, '1'], [3, 5, '1']]), { goals: [{ type: 'link', n: 12 }] });
  const h = E.hint(h0); assert.ok(h && h.gains.some(g => g.type === 'link'), JSON.stringify(h)); assert.match(h.reason, /figures? in a chain|chain of \d+ figures/);
  const nm = E.nearMiss(h0); assert.ok(nm && nm.goal === 'link', JSON.stringify(nm));
  // L10, L11, L26 bruker link; ingen chain3-medalje der
  for (const id of [10, 11, 26]) { const lv = L6.LEVELS.find(l => l.id === id); assert.ok(lv.goals.some(g => g.type === 'link')); assert.ok(!L6.masteryFor(lv).some(t => t.id === 'chain3')); }
  assert.ok(E.rarePoolFor(L6.LEVELS.find(l => l.id === 11)).includes('twins'));
});
test('superkombo teller +1 mot special-mål (uten kind); special med kind teller bare den typen; combo-mål', () => {
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0B'], [3, 2, '0'], [2, 1, '2A']]), { goals: [{ type: 'special', n: 50 }, { type: 'special', kind: 'circus', n: 2 }, { type: 'combo', n: 3 }] });
  E.resolveRound(s);
  const [a, b, c] = E.goalProgress(s);
  assert.ok(s.stats.combos >= 1);
  assert.equal(a.have, s.stats.specials + s.stats.combos); assert.equal(b.have, s.stats.made.circus); assert.equal(c.have, s.stats.combos);
});
test('«de siste få»: ≤3 (eller ≤10 %) igjen av paint → fjerning skvetter nabocellene rene (splash + paint-hendelse), lastFew', () => {
  // 7×7 paint all: mal alt unntatt 3 celler, så et treff ved siden av to av dem
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0']]), { goals: [{ type: 'paint', n: 'all' }] });
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) s.paint[r][c] = true;
  s.paint[2][1] = false; s.paint[4][2] = false; s.paint[6][6] = false; s.stats.painted = 46;
  assert.deepEqual(E.lastFewCells(s).map(x => x.join()).sort(), ['2,1,paint', '4,2,paint', '6,6,paint']);
  const pv = E.dragPreview(s); assert.ok(pv.hits.some(h => h.type === 'splash' && h.r === 2 && h.c === 1));
  const res = E.resolveRound(s);
  const sp = res.events.find(e => e.type === 'splash');
  assert.ok(sp && sp.goal === 'paint'); assert.deepEqual(sp.cells.map(x => x.join()).sort(), ['2,1', '4,2']);
  const pi = res.events.indexOf(sp); assert.equal(res.events[pi + 1].type, 'paint'); assert.ok(res.events[pi + 1].splash);
  assert.ok(s.paint[2][1] && s.paint[4][2]); assert.equal(s.stats.painted, 48);
  assert.deepEqual(s.lastFew, [[6, 6, 'paint']]);
  // ikke aktiv tidlig: et ferskt paint-brett skvetter ikke
  const f = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0']]), { goals: [{ type: 'paint', n: 'all' }] });
  assert.ok(!E.resolveRound(f).events.some(e => e.type === 'splash')); assert.deepEqual(f.lastFew, []);
});
test('«de siste få» for snø: naboceller med snø (også dyp) ryddes helt; noLastFew slår av', () => {
  const lay = lay6({ '0,0': '0', '0,1': '0', '1,2': '0', '1,0': '3*', '5,5': '4**', '1,1': '5**' });
  const s = E.newGame(snowLv(lay, [{ type: 'snow', n: 'all' }], { noLastFew: false }));
  assert.equal(E.lastFewCells(s).length, 3);
  E.applyShift(s, 'col', 2, -1);
  const res = E.resolveRound(s);
  assert.ok(res.events.some(e => e.type === 'splash' && e.goal === 'snow'));
  assert.equal(s.snow[1][0], 0); assert.equal(s.snow[1][1], 0); assert.equal(s.stats.snow, 2);
  const off = E.newGame(snowLv(lay, [{ type: 'snow', n: 'all' }]));
  E.applyShift(off, 'col', 2, -1); assert.ok(!E.resolveRound(off).events.some(e => e.type === 'splash'));
});
test('«de siste få» for reisende: lastFew peker på reisende når ≤2 hjemkomster mangler', () => {
  const s = board(7, ov([[2, 3, 'h']]), { goals: [{ type: 'home', n: 1 }] });
  assert.deepEqual(E.lastFewCells(s), [[2, 3, 'home']]);
});
test('Bring a buddy: startSpecial {kind,r,c} på valgt celle; ugyldig celle → egen RNG; liste med vinnerrekke + buddy', () => {
  const lv = L6.LEVELS.find(l => l.id === 20);
  const a = E.newGame(lv, { startSpecial: { kind: 'acrobat', r: 2, c: 3 } });
  assert.equal(a.grid[2][3].kind, 'acrobat'); assert.deepEqual(a.startSpecial, { kind: 'acrobat', tileId: a.grid[2][3].id, r: 2, c: 3, buddy: true });
  assert.ok(E.buddyCells(E.newGame(lv)).some(([r, c]) => r === 2 && c === 3));
  const bad = E.newGame(lv, { startSpecial: { kind: 'conductor', r: 99, c: 0 } });
  assert.equal(bad.startSpecials.length, 1); assert.equal(bad.grid[bad.startSpecial.r][bad.startSpecial.c].kind, 'conductor');
  const both = E.newGame(lv, { startSpecial: ['bearer', { kind: 'conductor', r: 0, c: 0 }] });
  assert.equal(both.startSpecials.length, 2); assert.equal(both.grid[0][0].kind, 'conductor');
  assert.equal(both.grid.flat().filter(t => t.kind !== 'normal').length, 2);
  // teach-bane: buddy går, vinnerrekke ikke
  const l4 = L6.LEVELS.find(l => l.id === 4);
  const t4 = E.newGame(l4, { startSpecial: ['bearer', { kind: 'acrobat', r: 0, c: 0 }] });
  assert.equal(t4.startSpecials.length, 1); assert.equal(t4.startSpecial.kind, 'acrobat');
  // samme brett/RNG ellers
  assert.equal(a.rng.s, E.newGame(lv).rng.s);
});
test('hint-tekster pass 6: begge mål, entall, chalk, «– even more with your next slide»; Flying Trapeze ≠ Cannon Parade', () => {
  const two = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [5, 0, '1'], [5, 1, '1'], [5, 2, '1']]), { goals: [{ type: 'rescue', color: 0, n: 30 }, { type: 'rescue', color: 1, n: 30 }] });
  // ingen skyv trengs: gevinsten står på brettet – hint finner noe bedre eller sier begge
  const h = E.hint(two); assert.ok(h);
  assert.ok(!/\b1 (reds|yellows|blues|greens|purples|oranges)\b/.test(h.reason), h.reason);
  const one = board(6, ov([[2, 0, '3'], [2, 1, '3'], [3, 2, '3']]), { goals: [{ type: 'rescue', color: 3, n: 1 }] });
  const h1 = E.hint(one); assert.ok(h1 && !/1 blues/.test(h1.reason), h1?.reason);
  assert.notEqual(E.COMBOS['bearer+circus'].name, E.COMBOS['acrobat+circus'].name);
  assert.ok(Object.values(E.COMBOS).every(c => typeof c.desc === 'string' && c.desc.length > 5));
  const lv2 = L6.LEVELS.find(l => l.id === 2), r2 = E.hint(E.newGame(lv2)).reason;
  assert.match(r2, /reds and \d+ yellows/);
  for (const l of L6.LEVELS) { const r = E.hint(E.newGame(l))?.reason || ''; assert.ok(!/tiles?\b/.test(r) && !/\b1 \w+s\b(?! in)/.test(r.replace(/1 (snowy )?squares?/, '')), `${l.id}: ${r}`); }
});
}

// ======================================================================== pass 6 (store)
{
console.log('pass 6: store');
const S = await import('./store.js');
const L = await import('./levels.js');
const mem6 = (v) => { globalThis.localStorage = { _v: v == null ? null : JSON.stringify(v), getItem() { return this._v; }, setItem(k, x) { this._v = x; } }; };
test('medaljer: bare id-er banen tilbyr teller (gamle beholdes i lagringen); Tour-medaljer; recordLevel beholder medaljene', () => {
  const d = S.defaults(), t4 = L.masteryFor(L.LEVELS.find(l => l.id === 4)).map(t => t.id);
  d.levels[4] = { stars: 3, best: 1, mastery: ['fastWin', 'squares3', t4[0]].filter((x, i, a) => a.indexOf(x) === i) };
  d.levels[1] = { stars: 3, best: 1, mastery: ['noUndo', 'noBoosters', 'bigRound'] };
  assert.deepEqual(S.masteryHave(d, 1), []);
  assert.deepEqual(S.masteryHave(d, 4), d.levels[4].mastery.filter(id => t4.includes(id)));
  assert.equal(S.medalsTotal(d), S.masteryHave(d, 4).length);
  const tt = L.masteryFor(L.tourLevel(3)).map(t => t.id); assert.equal(tt.length, 3);
  S.recordMastery(d, 'tour-3', [tt[0], 'zzz']); assert.deepEqual(S.masteryHave(d, 'tour-3'), [tt[0]]);
  // omspill: recordLevel tar ikke bort medaljer/rekordrunde
  S.recordLevel(d, 4, 500, 1); assert.ok(Array.isArray(d.levels[4].mastery) && d.levels[4].stars === 3);
  mem6(d); const back = S.load(); assert.deepEqual(back.levels[1].mastery, ['noUndo', 'noBoosters', 'bigRound']);   // rå id-er beholdes
  delete globalThis.localStorage;
});
test('bursdagsgave én gang for alltid per key (ny innlasting eller omstart gir ingen ny gave)', () => {
  let b = null, a = 0; for (; a < 200 && !b; a++) b = S.birthdayFor(5, a);
  assert.ok(b && typeof b.key === 'string');
  const d = S.defaults(), h0 = Object.values(d.boosters).reduce((x, y) => x + y, 0);
  const r1 = S.recordBirthday(d, { name: b.name, levelId: 5, key: b.key });
  assert.ok(r1.booster && !r1.repeat && S.birthdayGiven(d, b.key));
  mem6(d); const back = S.load(); assert.ok(S.birthdayGiven(back, b.key));
  const r2 = S.recordBirthday(back, { name: b.name, levelId: 5, key: b.key });
  assert.equal(r2.booster, null); assert.ok(r2.repeat); assert.equal(Object.values(back.boosters).reduce((x, y) => x + y, 0), h0 + 1);
  assert.equal(back.birthdays.length, 1);
  delete globalThis.localStorage;
});
test('regionantrekk: 2★ på alle 10 stoppene i regionen; nye nivåer over 72 medaljer; recordTour gir outfits', () => {
  const d = S.defaults(); d.levels[42] = { stars: 1, best: 1 };
  for (let n = 1; n <= 9; n++) S.recordTour(d, n, 100, 2);
  assert.equal(S.regionProgress(d, 'seaside').have, 9); assert.ok(!S.unlockedOutfits(d).some(o => o.id === 'sailorcap'));
  const r = S.recordTour(d, 10, 100, 3);
  assert.deepEqual(r.outfits, ['sailorcap']); assert.ok(S.regionProgress(d, 'seaside').done && S.equipOutfit(d, 'sailorcap'));
  assert.equal(S.regionProgress(d, 'orchard').have, 0);
  assert.ok(S.OUTFITS.filter(o => o.region).every(o => L.TOUR_REGIONS.some(R => R.id === o.region)));
  assert.equal(new Set(S.OUTFITS.filter(o => o.region).map(o => o.region)).size, L.TOUR_REGIONS.length);
});
test('byen pass 6: oppgraderinger (3 nivåer per bygg), festivalgave etter valg, kister per 15 stjerner (gamle beholdes)', () => {
  const d = S.defaults(); d.totalRescued = 2000;
  assert.deepEqual(S.upgradeState(d), []); assert.equal(S.buyUpgrade(d, 'houses'), null);
  assert.ok(S.build(d, 'houses'));
  let u = S.upgradeState(d); assert.equal(u.length, 1); assert.equal(u[0].tier, 0); assert.equal(u[0].next.cost, S.UPGRADE_COST[0]);
  const h0 = S.townState(d).helpers;
  assert.deepEqual(S.buyUpgrade(d, 'houses'), { id: 'houses', tier: 1, name: S.UPGRADES.houses[0].name });
  S.buyUpgrade(d, 'houses'); S.buyUpgrade(d, 'houses'); assert.equal(S.buyUpgrade(d, 'houses'), null);
  assert.equal(S.upgradeTier(d, 'houses'), 3); assert.equal(S.townState(d).helpers, h0 - S.UPGRADE_COST.reduce((a, b) => a + b, 0));
  assert.ok(Object.keys(S.UPGRADES).length === S.PROJECTS.length && Object.values(S.UPGRADES).every(t => t.length === 3 && t.every(x => x.name && x.desc)));
  mem6(d); assert.equal(S.load().town.upgrades.houses, 3);
  // festival: spilleren velger
  const t = S.defaults(); t.totalRescued = 99999; t.town = { built: S.PROJECTS.map(p => p.id), spent: 0 };
  assert.equal(S.throwFestival(t, 'shuffle').booster, 'shuffle'); assert.equal(S.throwFestival(t, 'shuffle').booster, 'shuffle');
  // kister: ny lagring per 15, gammel lagring beholder åpnede kister (10-regelen) og fortsetter per 15
  const n = S.defaults(); for (let i = 1; i <= 15; i++) n.levels[i] = { stars: 3, best: 1 };   // 45 stjerner
  assert.equal(S.chestsEarned(n), 3); assert.deepEqual(S.nextChestAt(n), { at: 60, left: 15 });
  mem6({ levels: Object.fromEntries(Array.from({ length: 15 }, (_, i) => [i + 1, { stars: 3, best: 1 }])), chests: 4, boosters: { hammer: 1, plus: 1, shuffle: 1 } });
  const o = S.load(); assert.equal(o.chestsOld, 4); assert.equal(S.chestsEarned(o), 4 + 0); assert.deepEqual(S.claimChests(o), []);
  o.levels[16] = { stars: 3, best: 1 }; o.levels[17] = { stars: 3, best: 1 };   // 51 = 40 + 11
  assert.equal(S.chestsEarned(o), 4); o.levels[18] = { stars: 3, best: 1 }; assert.equal(S.chestsEarned(o), 4);   // 54
  o.levels[19] = { stars: 1, best: 1 }; assert.equal(S.chestsEarned(o), 5); assert.equal(S.claimChests(o).length, 1);   // 55 = 40 + 15
  delete globalThis.localStorage;
});
test('Bring a buddy, vinnerrekke på teach-baner, Rollos rekord (parFor, recordBestRound, parInfo)', () => {
  const d = S.defaults();
  assert.ok(S.canBringBuddy(d, L.LEVELS.find(l => l.id === 20))); assert.ok(!S.canBringBuddy(d, L.LEVELS[0]));
  assert.ok(S.spendBuddy(d, 'plus')); assert.equal(d.boosters.plus, 0); assert.equal(S.spendBuddy(d, 'plus'), false);
  assert.equal(S.startSpecialFor(5, L.LEVELS.find(l => l.id === 4)), null); assert.equal(S.startSpecialFor(5, L.LEVELS.find(l => l.id === 5)), 'bearer');   // pass 8: bare Lifteren er lært på bane 5
  assert.equal(S.startSpecialFor(5, L.LEVELS.find(l => l.id === 7)), 'acrobat'); assert.equal(S.startSpecialFor(9, L.LEVELS.find(l => l.id === 14)), 'conductor');
  assert.deepEqual(L.LEVELS.filter(l => l.noStreakBonus).map(l => l.id), [4, 6, 8, 12, 13, 22]);
  const l13 = L.LEVELS.find(l => l.id === 13), par = L.parFor(l13);
  assert.equal(par, l13.starRounds[1]); assert.ok(L.isRolloLevel(l13) && !L.isRolloLevel(L.LEVELS.find(l => l.id === 14)) && L.isRolloLevel(L.tourLevel(4)));
  assert.match(L.rolloLine(l13), /Rollo did this in round \d/);
  let r = S.recordBestRound(d, 13, par + 2); assert.ok(r.isRecord && !r.beatPar); assert.equal(S.parInfo(d, 13).best, par + 2);
  r = S.recordBestRound(d, 13, par); assert.ok(r.isRecord && r.beatPar && r.firstBeat);
  r = S.recordBestRound(d, 13, par); assert.ok(!r.isRecord && r.beatPar && !r.firstBeat);
  S.recordBestRound(d, 'tour-7', 3); assert.equal(S.parInfo(d, 'tour-7').best, 3);
  mem6(d); const back = S.load(); assert.equal(back.levels[13].round, par); assert.ok(back.levels[13].beat); assert.equal(back.tour.stops[7].round, 3);
  delete globalThis.localStorage;
});
test('venner som kommer tilbake + færre gjentatte navn (ingen Bun/Tilly/Lou)', () => {
  const d = S.defaults();
  for (let l = 4; l < 14; l++) S.recordRoster(d, { levelId: l, byColor: [3, 3, 3, 0, 0, 0], seed: 's' });
  const names = d.roster.map(e => e.name);
  assert.equal(new Set(names).size, names.length, names.join());
  assert.ok(!names.some(n => ['Bun', 'Tilly', 'Lou', 'Lulu'].includes(n)));
  assert.ok(!S.FOLK_NAMES.some(n => ['Bun', 'Tilly', 'Lou', 'Lulu', 'Biscuit'].includes(n)));
  let f = null, k = 0; for (; k < 300 && !f; k++) f = S.returningFriend(d, 30, k);
  assert.ok(f && f.name && f.times === 1 && f.pick >= 0 && f.pick < 1, JSON.stringify(f));
  assert.deepEqual(S.returningFriend(d, 30, k - 1), f);
  let hits = 0; for (let a = 0; a < 600; a++) if (S.returningFriend(d, 31, a)) hits++;
  assert.ok(hits > 50 && hits < 160, String(hits));
  assert.equal(S.recordReturn(d, f.id), 2); assert.equal(S.returningFriend(d, 30, k - 1).times, 2);
  mem6(d); assert.equal(S.load().roster.find(e => e.id === f.id).returns, 1);
  assert.equal(S.returningFriend(S.defaults(), 30, k - 1), null);
  delete globalThis.localStorage;
});
test('Town Gazette: tre overskrifter fra spillerens egne rekorder, deterministisk', () => {
  const d = S.defaults();
  assert.deepEqual(S.recordFeats(d, { levelId: 12, levelName: 'Circus!', rescued: 31, cascade: 4, combos: 2 }), ['rescued', 'cascade', 'combos']);
  assert.deepEqual(S.recordFeats(d, { levelId: 13, rescued: 20, cascade: 5 }), ['cascade']);
  d.birthdays = [{ name: 'Momo', levelId: 5, levelName: '', date: '' }]; d.combosSeen = { 'acrobat+bearer': 3 };
  const g = S.gazette(d, 3);
  assert.equal(g.headlines.length, 3); assert.equal(new Set(g.headlines.map(h => h.head)).size, 3);
  assert.ok(g.headlines.every(h => h.head && h.sub && h.quote.who && h.quote.text));
  assert.deepEqual(S.gazette(d, 3), g); assert.match(S.gazette(d, 'tour-10').issue, /stop 10/);
  assert.equal(S.gazette(S.defaults(), 1).headlines.length, 3);
  mem6(d); assert.equal(S.load().records.cascade.n, 5);
  delete globalThis.localStorage;
});
}
const LG = await import('./levels.js');
test('målfarge-garanti: et uoppnådd rescue-mål har alltid noen av fargen på brettet', () => {
  for (const id of [17, 2, 9]) {
    const lv = LG.LEVELS.find(l => l.id === id); if (!lv || !lv.goals.some(g => g.type === 'rescue' && g.color != null)) continue;
    for (let att = 0; att < 6; att++) {
      const s = E.newGame(lv, { attempt: att });
      for (let r = 0; r < lv.rounds; r++) {
        // en «dårlig» spiller: skyver tilfeldig
        for (let m = 0; m < s.movesLeft + 2 && s.movesLeft > 0; m++) { const N = s.N, ax = (m + r) % 2 ? 'row' : 'col'; E.applyShift(s, ax, (m * 3 + r) % N, 1 + (m % 2)); }
        E.resolveRound(s);
        if (E.isWon(s) || E.isOver(s)) break;
        for (const gp of E.goalProgress(s)) if (gp.type === 'rescue' && gp.color != null && !gp.done) {
          const have = s.grid.flat().filter(t => t && t.color === gp.color).length;
          assert.ok(have >= Math.min(3, gp.n - gp.have), `bane ${id} forsøk ${att} runde ${r}: bare ${have} av målfargen`);
        }
      }
    }
  }
});

// ================================================================ pass 7
{
const L7 = await import('./levels.js');
const S7 = await import('./store.js');
const P5 = [[1, 1, '0'], [1, 2, '0'], [2, 1, '0'], [2, 2, '0'], [3, 1, '0']];
test('pass 7: P-form (2×2 + rekke på 3) → Postman når level.postman; ellers Akrobat', () => {
  let gr = firstStep(E.resolveRound(board(7, ov(P5), { postman: true })).events)[1].groups[0];
  assert.equal(gr.special.kind, 'postman');
  gr = firstStep(E.resolveRound(board(7, ov(P5))).events)[1].groups[0];
  assert.equal(gr.special.kind, 'acrobat');
  // prioritet: rekke på 5 + 2×2 → Conductor også med postman
  gr = firstStep(E.resolveRound(board(7, ov([[1, 1, '0'], [1, 2, '0'], [1, 3, '0'], [1, 4, '0'], [1, 5, '0'], [2, 1, '0'], [2, 2, '0']]), { postman: true })).events)[1].groups[0];
  assert.equal(gr.special.kind, 'conductor');
  assert.equal(E.SPECIAL_NAMES.postman, 'Postman');
  assert.ok(L7.LEVELS.filter(l => l.postman).every(l => l.id >= L7.POSTMAN_FROM));
  assert.ok(L7.LEVELS.filter(l => l.id >= L7.POSTMAN_FROM).every(l => l.postman));
});
test('pass 7: Postman leverer et 3×3-område til den mest verdifulle cellen (fast mål, «to» i hendelsen)', () => {
  const mk = () => board(8, ov([[0, 0, '1P'], [0, 1, '1'], [0, 2, '1'], [6, 6, '3k'], [6, 5, '4k'], [5, 6, '5k']]), { goals: [{ type: 'crate', n: 3 }] });
  const a = E.resolveRound(mk()).events.find(e => e.type === 'activate');
  assert.equal(a.kind, 'postman'); assert.ok(Array.isArray(a.to));
  assert.ok(Math.abs(a.to[0] - 6) <= 1 && Math.abs(a.to[1] - 6) <= 1, 'målet er ved kassene: ' + a.to);
  assert.ok(a.cells.every(([r, c]) => Math.abs(r - a.to[0]) <= E.POSTMAN_R && Math.abs(c - a.to[1]) <= E.POSTMAN_R));
  const b = E.resolveRound(mk()).events.find(e => e.type === 'activate');
  assert.deepEqual(b.to, a.to);
  // varselet i dragPreview viser samme mål
  const s = board(8, ov([[0, 0, '1P'], [0, 1, '1'], [0, 3, '1'], [6, 6, '3k'], [6, 5, '4k'], [5, 6, '5k']]), { goals: [{ type: 'crate', n: 3 }] });
  E.applyShift(s, 'col', 3, 0); // ingen endring
  const s2 = board(8, ov([[0, 0, '1P'], [0, 1, '1'], [1, 2, '1'], [6, 6, '3k'], [6, 5, '4k'], [5, 6, '5k']]), { goals: [{ type: 'crate', n: 3 }] });
  E.applyShift(s2, 'col', 2, -1);
  const d = E.dragPreview(s2).deliveries;
  assert.equal(d.length, 1); assert.deepEqual(d[0].to, a.to);
});
test('pass 7: Postman-kombinasjoner har navn, beskrivelse og «to»', () => {
  for (const k of ['bearer+postman', 'acrobat+postman', 'circus+postman', 'postman+postman', 'conductor+postman']) {
    assert.ok(E.COMBOS[k]?.name && E.COMBOS[k]?.desc, k);
    assert.ok(S7.COMBO_BOOK.includes(k)); assert.equal(S7.COMBO_NAMES[k], E.COMBOS[k].name);
  }
  const s = board(8, ov([[0, 0, '1P'], [0, 1, '1P'], [0, 2, '1'], [6, 6, '3k']]), { goals: [{ type: 'crate', n: 1 }] });
  const cb = E.resolveRound(s).events.find(e => e.type === 'combo');
  assert.equal(cb.key, 'postman+postman'); assert.equal(cb.to.length, 2);
  assert.ok(cb.to.some(([r, c]) => Math.abs(r - 6) <= 1 && Math.abs(c - 6) <= 1));
});
test('pass 7: Pip bytter plass ved rundeslutt (pipSwap), aldri til et treff; pipNext/pipTargets viser hvor', () => {
  const s = board(7, ov([[3, 3, '0p']]), { goals: [{ type: 'pip', n: 'all' }], seed: 5 });
  assert.equal(s.goals[0].n, 1); assert.equal(s.pipNext.length, 1);
  const pt = E.pipTargets(s)[0]; assert.deepEqual([pt.r, pt.c], [3, 3]); assert.ok(pt.to);
  const pipId = s.grid[3][3].id, otherId = s.grid[pt.to[0]][pt.to[1]].id;
  const ev = E.resolveRound(s).events, sw = ev.find(e => e.type === 'pipSwap');
  assert.ok(sw); assert.deepEqual(sw.from, [3, 3]); assert.deepEqual(sw.to, pt.to); assert.deepEqual(sw.tileIds, [pipId, otherId]);
  assert.ok(ev.findIndex(e => e.type === 'pipSwap') < ev.findIndex(e => e.type === 'roundEnd'));
  assert.equal(s.grid[pt.to[0]][pt.to[1]].id, pipId); assert.ok(noMatches(s));
  // samme frø + forsøk → samme retninger
  const t = board(7, ov([[3, 3, '0p']]), { goals: [{ type: 'pip', n: 'all' }], seed: 5 });
  assert.deepEqual(t.pipNext.map(p => p.dir), board(7, ov([[3, 3, '0p']]), { goals: [{ type: 'pip', n: 'all' }], seed: 5 }).pipNext.map(p => p.dir));
  // aldri inn i en kasse/vakt: omringet → blir stående
  const u = board(7, ov([[3, 3, '0p'], [2, 3, '3k'], [4, 3, '4k'], [3, 2, '5g'], [3, 4, '3g']]), { goals: [{ type: 'pip', n: 'all' }] });
  assert.equal(E.pipTargets(u)[0].to, null);
  E.resolveRound(u); assert.ok(u.grid[3][3].pip);
});
test('pass 7: Pip fanges etter to treff inntil (pip-hendelse, så pipCaught) og målet «pip» telles', () => {
  const s = board(7, ov([[2, 2, '0p'], [3, 1, '1'], [3, 2, '1'], [3, 3, '1']]), { goals: [{ type: 'pip', n: 'all' }] });
  let ev = E.resolveRound(s).events;
  const hit = ev.find(e => e.type === 'pip'); assert.ok(hit); assert.deepEqual(hit.hits, [1]);
  assert.ok(!ev.some(e => e.type === 'pipCaught'));
  const [r, c] = findId(s, hit.tileIds[0]);
  const st = E.cloneState(s); st.level = s.level;
  const res = E.useHammer(st, r, c); assert.ok(res, 'hammeren virker');
  const pc = res.events.find(e => e.type === 'pipCaught'); assert.ok(pc); assert.deepEqual(pc.tileIds, hit.tileIds);
  const caught = st.grid.flat().some(t => t?.pip) === false;
  assert.ok(caught, 'Pip er fanget');
  assert.equal(E.goalProgress(st).find(x => x.type === 'pip').done, true);
});
test('pass 7: ivrige siste – ≤3 igjen av en redningsfarge hopper inn i et treff ved siden av (hop-hendelse)', () => {
  const lv = lvl({ N: 6, C: 6, layout: Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => (r === 2 && c < 3 ? '1' : r === 3 && c === 0 ? '0' : filler(r, c))).join(' ')),
    goals: [{ type: 'rescue', color: 0, n: 1 }], noLastFew: true });
  const s = E.newGame(lv);
  assert.deepEqual(s.eager.map(t => [t.r, t.c]), [[3, 0]]);
  const ev = E.resolveRound(s).events, hop = ev.find(e => e.type === 'hop');
  assert.ok(hop); assert.deepEqual(hop.cells, [[3, 0]]); assert.deepEqual(hop.to, [[2, 0]]);
  assert.ok(ev.some(e => e.type === 'remove' && e.reason === 'hop'));
  assert.equal(E.isWon(s), true);
  const off = E.newGame({ ...lv, noEager: true }); E.resolveRound(off); assert.equal(E.isWon(off), false);
});
test('pass 7: hint-tekst om ivrige gjentas høyst to ganger', () => {
  const lv = lvl({ N: 6, C: 6, moves: 9, layout: Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => (r === 2 && (c === 0 || c === 1 || c === 3) ? '0' : filler(r, c))).join(' ')),
    goals: [{ type: 'rescue', color: 0, n: 30 }], noLastFew: true });
  const s = E.newGame(lv); s.stats.removedByColor[0] = 28;
  const rs = [1, 2, 3].map(() => E.hint(s)?.reason);
  assert.equal(rs[0], rs[1]); assert.notEqual(rs[2], rs[0]); assert.match(rs[2], /left – they’ll hop into any match next to them/);
});
test('pass 7: heldig brett – egen RNG, aldri forsøk 0 / opplæring / krone; tvunget id virker', () => {
  const lv = L7.LEVELS.find(l => l.id > 20 && !l.hard && !l.noLucky);
  assert.equal(E.luckyEligible(lv, 0), false); assert.equal(E.luckyEligible(lv, 3), true);
  assert.equal(E.luckyEligible({ ...lv, hard: true }, 3), false); assert.equal(E.luckyEligible({ ...lv, tutorial: true }, 3), false);
  for (const l of L7.LEVELS) if (l.teach && l.teach !== 'mix' && L7.LEVELS.find(x => x.teach === l.teach) === l) assert.equal(E.luckyEligible(l, 5), false, 'leksjon ' + l.id);
  let hits = 0; for (let a = 1; a <= 400; a++) if (E.newGame(lv, { attempt: a }).lucky) hits++;
  assert.ok(hits >= 3 && hits <= 25, 'ca. 1/40: ' + hits);
  // ellers likt brett: heldig eller ikke, samme fyll (bare raden/figuren endres)
  const plain = E.newGame(lv, { attempt: 2, lucky: false }), r = E.newGame(lv, { attempt: 2, lucky: 'rainbow' });
  assert.equal(r.lucky.id, 'rainbow'); assert.equal(r.lucky.by, 'Mayor Puff');
  assert.deepEqual(colorsOf(plain).filter((_, i) => i !== r.lucky.row), colorsOf(r).filter((_, i) => i !== r.lucky.row));
  const b = E.newGame(lv, { attempt: 2, lucky: 'bakery' });
  if (b.lucky) assert.equal(b.grid.flat().find(t => t?.id === b.lucky.tileId).kind, 'bearer');
  const zl = L7.LEVELS.find(l => l.goals.some(g => g.type === 'wake') && !l.tutorial && l.id > 10);
  const z = E.newGame(zl, { attempt: 2, lucky: 'sleepover' }); assert.equal(z.lucky?.id, 'sleepover');
  for (let i = 0; i < 6 && !E.isOver(z) && z.grid.flat().some(t => t?.sleep); i++) {
    const before = z.grid.flat().filter(t => t?.sleep).length; const h = E.hint(z); if (h) E.applyShift(z, h.axis, h.idx, h.steps); E.resolveRound(z);
    const after = z.grid.flat().filter(t => t?.sleep).length; if (after < before) { assert.equal(after, 0, 'pyjamasfest: alle våkner'); break; }
  }
});
test('pass 7: noUndo – canUndo false og undo nekter', () => {
  const s = E.newGame(lvl({ noUndo: true })); E.applyShift(s, 'row', 0, 1);
  assert.equal(E.canUndo(s), false); assert.equal(E.undo(s), false);
  const t = E.newGame(lvl()); E.applyShift(t, 'row', 0, 1); assert.equal(E.canUndo(t), true);
});
test('pass 7: nearLinks finner skyv som gjør en ny rekke til en kjede; dragPreview gir dem', () => {
  // rad 3: 0 0 0 _ 1 1 og (2,3)=1 → kolonne 3 ned 1 gir 0 0 0 1 1 1 = kjede
  const s = board(7, ov([[3, 0, '0'], [3, 1, '0'], [3, 2, '0'], [3, 4, '1'], [3, 5, '1'], [2, 3, '1']]));
  const nl = E.nearLinks(s); assert.ok(nl.length >= 1 && nl.length <= E.NEAR_LINKS_MAX);
  assert.ok(nl.some(x => x.axis === 'col' && x.idx === 3 && x.steps === 1));
  assert.ok(Array.isArray(E.dragPreview(s).nearLinks));
});
test('pass 7: reisende-hint gir en plan med flere skyv mot hjem', () => {
  const lv = L7.LEVELS.find(l => l.id === 35);
  const s = E.newGame(lv); const h = E.hint(s);
  assert.ok(h); if (h.plan) { assert.ok(h.plan.length >= 1 && h.slides === h.plan.length); assert.deepEqual([h.axis, h.idx, h.steps], [h.plan[0].axis, h.plan[0].idx, h.plan[0].steps]); }
});
test('pass 7: 8×8, 3 farger og paraply-mål støttes', () => {
  const s8 = E.newGame(lvl({ N: 8, C: 3 })); assert.equal(s8.grid.length, 8); assert.ok(s8.grid.flat().every(t => t.color < 3)); assert.ok(noMatches(s8));
  const u = board(6, ov([[0, 0, '3u'], [5, 5, '4u']]), { goals: [{ type: 'umbrella', n: 'all' }] });
  assert.equal(u.goals[0].n, 2);
});
test('pass 7: Tour-vri per stopp er deterministisk, med navn og tekst; regionvri flyttet til regionTwist', () => {
  for (let n = 1; n <= 40; n++) {
    const a = L7.tourLevel(n), b = L7.tourLevel(n);
    assert.deepEqual(a.twist, b.twist);
    if (n < L7.TOUR_TWIST_FROM) assert.ok(!a.twist);
    if (a.twist) { assert.ok(a.twist.id && a.twist.name && a.twist.text); if (a.twist.id !== 'noUndo') assert.equal(L7.tourTwistId(n), a.twist.id); }
    if (a.twist?.id === 'noUndo') assert.equal(a.noUndo, true);
    if (a.twist?.id === 'pip') assert.ok(a.goals.some(g => g.type === 'pip') && a.layout.join(' ').includes('p'));
    if (a.twist?.id === 'big') assert.ok(a.N >= 8);
    assert.equal(!!a.postman, a.twist?.id === 'postman' || (!!a.festival && n > 10));   // pass 7 (D): Postmannen på Postmann-stopp og festivaler
    E.newGame(a);
  }
});
test('pass 7: spillerens bursdag, Pip i byen, heldige brett og ærlige kister i store', () => {
  const d = S7.defaults();
  assert.equal(S7.setPlayerBirthday(d, { month: 2, day: 30 }), false);
  assert.equal(S7.setPlayerBirthday(d, { month: 2, day: 29 }), true);
  assert.equal(S7.isPlayerBirthday(d, '2027-02-28'), true); assert.equal(S7.isPlayerBirthday(d, '2028-02-28'), false); assert.equal(S7.isPlayerBirthday(d, '2028-02-29'), true);
  S7.setPlayerBirthday(d, null); assert.equal(S7.isPlayerBirthday(d, '2028-02-29'), false);
  const p1 = S7.recordPipCaught(d, { levelId: 18, levelName: 'Mule Gang' }); assert.equal(p1.first, true); assert.ok(p1.line);
  assert.equal(S7.recordPipCaught(d, {}).count, 2); assert.equal(S7.pipCaughtCount(d), 2);
  assert.equal(S7.recordLucky(d, 'rainbow').first, true); assert.equal(S7.recordLucky(d, 'nope').count, 0); assert.equal(S7.luckyTotal(d), 1);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(S7.ordinalWord), ['1ST', 'SECOND', 'THIRD', '4TH', '11TH', '12TH', '13TH', '21ST', '22ND', '23RD', '101ST', '111TH']);
  assert.equal(S7.chestStarsAt(d, 1), S7.CHEST_EVERY); assert.equal(S7.chestStarsAt(d, 3), 3 * S7.CHEST_EVERY);
  const rareNames = new Set(L7.RARES.map(r => r.name.split(' ').pop()));
  assert.ok(S7.FOLK_NAMES.every(n => !rareNames.has(n)), 'ingen vanlige navn er like sjeldne');
  // gamle lagringer uten de nye feltene laster, og de nye feltene overlever en runde
  const mem7 = (v) => { globalThis.localStorage = { _v: v == null ? null : JSON.stringify(v), getItem() { return this._v; }, setItem(k, x) { this._v = x; } }; };
  mem7({ v: 2, levels: { 1: { stars: 3, best: 500 } } }); let ld = S7.load();
  assert.equal(ld.levels[1].stars, 3); assert.equal(ld.playerBirthday, null); assert.equal(S7.pipCaughtCount(ld), 0);
  S7.setPlayerBirthday(ld, { month: 7, day: 4 }); S7.recordPipCaught(ld, {}); S7.recordLucky(ld, 'bakery'); S7.save(ld);
  ld = S7.load(); assert.deepEqual(ld.playerBirthday, { month: 7, day: 4 }); assert.equal(S7.pipCaughtCount(ld), 1); assert.equal(ld.lucky.bakery, 1);
  delete globalThis.localStorage;
});
test('pass 7: Gazette – album «nearly full» bare ved ≥10, nevner bare møtte sjeldne, utgaver gjentar seg ikke', () => {
  const d = S7.defaults(); d.album = { [L7.RARES[0].id]: 1, [L7.RARES[1].id]: 1 };
  d.records = { cascade: { n: 5, levelId: 3 }, woken: { n: 4, levelId: 9 }, points: { n: 2000, levelId: 40 } }; d.bestWinStreak = 4; d.combosSeen = { 'bearer+bearer': 2 };
  const all = [1, 2, 3, 4, 5].map(k => S7.gazette(d, k));
  for (const g of all) for (const h of g.headlines) {
    assert.ok(!/nearly full/.test(h.sub));
    if (/RARE FOLK/.test(h.head)) assert.ok([L7.RARES[0].name, L7.RARES[1].name].some(n => h.quote.text.includes(n)));
  }
  for (let k = 1; k < 5; k++) assert.notDeepEqual(all[k].headlines.map(h => h.head), all[k - 1].headlines.map(h => h.head));
});
}
// ================================================================ pass 8
{
console.log('pass 8: angre med +1, lagre/fortsette, spesialer én om gangen, Encore, Tour-vrier, trygge lagringer');
const L = await import('./levels.js'), S = await import('./store.js');
const lv = id => L.LEVELS.find(l => l.id === id);
const fakeLS = (init = {}) => { const m = new Map(Object.entries(init)); globalThis.localStorage = { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; return m; };
const shifts = s => { const o = []; for (const ax of ['row', 'col']) for (let i = 0; i < s.N; i++) if (E.canShift(s, ax, i)) o.push([ax, i]); return o; };
// hele den spillbare tilstanden som tekst (uten angre-stabelen)
const dump = s => { const c = E.cloneState(s); for (const k of ['level', 'undoStack', 'lastUndo', 'lastFew', 'eager']) delete c[k]; return JSON.stringify(c, (k, v) => (v instanceof Set ? [...v] : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort((a, b) => (a[0] < b[0] ? -1 : 1))) : v)); };
const playRound = (s, rnd) => { while (s.movesLeft > 0) { const o = shifts(s); if (!o.length) break; const [a, i] = o[rnd.int(o.length)]; if (!E.applyShift(s, a, i, (rnd.int(2) ? 1 : -1) * (1 + rnd.int(s.maxLen)))) break; } return E.resolveRound(s); };

test('undo: betalt +1 Slide blir stående i alle rekkefølger', () => {
  const base = () => E.newGame(lvl());
  let s = base(); E.applyShift(s, 'row', 0, 1); E.addMove(s); E.undo(s); assert.equal(s.movesLeft, 4); assert.equal(s.extraMoves, 1);
  s = base(); E.addMove(s); E.applyShift(s, 'row', 0, 1); E.undo(s); assert.equal(s.movesLeft, 4);
  for (const f of [x => E.shuffleBoard(x, { undoable: true }), x => E.useHammer(x, 2, 2, { undoable: true })]) {
    s = base(); f(s); E.addMove(s); E.undo(s);
    assert.equal(s.movesLeft, 4); assert.equal(s.extraMoves, 1); assert.equal(s.stats.boostersUsed, 1); assert.deepEqual(s.stats.boosterKinds, { plus: 1 });
  }
  s = base(); E.applyShift(s, 'row', 0, 1); E.addMove(s); E.applyShift(s, 'col', 1, 1); E.undo(s); E.undo(s); assert.equal(s.movesLeft, 4);
});
test('snapshotGame/restoreGame: fortsetter helt likt, også midt i en runde og etter JSON', () => {
  for (const level of [...L.LEVELS, L.tourLevel(3), L.tourLevel(16), L.tourLevel(45), L.tourLevel(24, { twist: L.tourTwistOptions(24)[1] }), E.encoreLevel(lv(20))]) for (const attempt of [0, 3]) {
    const rnd = E.createRng(`p8:${level.id}:${attempt}`);
    let a = E.newGame(level, { attempt, startSpecial: { kind: 'bearer', help: true }, ...(attempt ? { lucky: 'bakery' } : {}) });
    for (let q = 0; !a.over && q < 12; q++) {
      const o = shifts(a); if (o.length) E.applyShift(a, o[0][0], o[0][1], 1);
      const b = E.restoreGame(level, JSON.parse(JSON.stringify(E.snapshotGame(a))));
      assert.ok(b, `bane ${level.id}`); assert.equal(dump(b), dump(a), `bane ${level.id}`); assert.equal(b.undoStack.length, 0);
      const seed = rnd.int(1e9), ra = playRound(a, E.createRng(seed)), rb = playRound(b, E.createRng(seed));
      assert.equal(JSON.stringify(ra), JSON.stringify(rb)); assert.equal(dump(b), dump(a));
      a = b;
    }
  }
});
test('restoreGame: avviser endret bane og ødelagte bilder, godtar tapt spill (tilbudet om +1 Round)', () => {
  const level = lv(27), s = E.newGame(level), snap = () => JSON.parse(JSON.stringify(E.snapshotGame(s)));
  assert.ok(E.restoreGame(level, snap())); assert.equal(E.restoreGame({ ...level, rounds: level.rounds + 1 }, snap()), null); assert.equal(E.restoreGame(lv(20), snap()), null);
  const bad = [x => { x.grid[0][0].color = 9; }, x => { x.grid[0][0] = null; }, x => { x.grid[0][0].kind = 'constructor'; }, x => { x.grid[1] = []; }, x => { x.grid[0][0].id = x.grid[0][1].id; }, x => { x.rng.rng = 'x'; }, x => { x.movesLeft = 1e6; },
    x => { x.stats.removedByColor = [1]; }, x => { x.stats = null; }, x => { x.round = -1; }, x => { x.pipNext = [{ dir: 'x', tileId: 1 }]; }, x => { x.log = 'no'; }, x => { x.nextId = 1; }, x => { x.v = 99; }];
  for (const f of bad) { const x = snap(); f(x); assert.equal(E.restoreGame(level, x), null, f.toString()); }
  for (const x of [null, 1, 'a', [], {}]) assert.equal(E.restoreGame(level, x), null);
  s.over = true; const lost = E.restoreGame(level, snap()); assert.ok(lost.over && !lost.won); assert.ok(E.extraRound(lost)); assert.equal(lost.stats.boosterKinds.round, 1);
});
test('level.specials: bare de tillatte typene dannes (runde, forhåndsvisning, parade, gratis start)', () => {
  const five = { layout: null }, mk = (extra, o) => board(7, ov(o), extra);
  const run5 = [[3, 1, '0'], [3, 2, '0'], [3, 3, '0'], [3, 4, '0'], [3, 5, '0']], box = [[2, 2, '0'], [2, 3, '0'], [3, 2, '0'], [3, 3, '0']];
  const three = [...box, [2, 4, '0'], [3, 4, '0'], [4, 2, '0'], [4, 3, '0'], [4, 4, '0']];
  const made = s => { const p = E.dragPreview(s).specials.map(x => x.kind), k = E.resolveRound(s).events.filter(e => e.type === 'specialCreated').map(e => e.kind)[0] ?? null; assert.equal(p[0] ?? null, k); return k; };
  assert.equal(made(mk({ specials: ['bearer'] }, run5)), 'bearer'); assert.equal(made(mk({ specials: ['bearer'] }, box)), null);
  assert.equal(made(mk({ specials: ['bearer', 'acrobat'] }, three)), 'acrobat'); assert.equal(made(mk({}, three)), 'circus'); assert.equal(made(mk({}, run5)), 'conductor');
  assert.deepEqual([4, 5, 6, 7, 8, 11, 12, 22].map(i => lv(i).specials?.length ?? 0), [1, 1, 2, 2, 3, 3, 0, 0]);
  for (const id of [4, 5, 7, 9, 11]) for (let k = 0; k < 6; k++) {
    const s = E.newGame(lv(id), { attempt: k, startSpecial: 'conductor' }), ok = new Set(lv(id).specials), rnd = E.createRng(`${id}/${k}`);
    if (s.startSpecial) assert.ok(ok.has(s.startSpecial.kind));
    while (!s.over) for (const e of playRound(s, rnd).events) if (e.type === 'specialCreated') assert.ok(ok.has(e.kind));
    s.won = true; s.round = 1; for (const e of E.finale(s).events) if (e.type === 'finale') for (const x of e.specials) assert.ok(ok.has(x.kind));
  }
  assert.equal(E.newGame(lv(4), { startSpecial: { kind: 'bearer', help: true } }).startSpecial.help, true); assert.equal(E.newGame(lv(4), { startSpecial: 'bearer' }).startSpecial, undefined);
  assert.equal(E.newGame(lv(5), { startSpecial: { kind: 'conductor', r: 0, c: 0 } }).startSpecial.kind, 'conductor');   // betalt kompis
});
test('Festparaden: ingen kaskade-ganging og ingen superkomboer', () => {
  let casc = 0;
  for (let i = 0; i < 400; i++) {
    const s = E.newGame(lv([31, 43, 20, 34][i % 4]), { attempt: i + 1, lucky: false }); s.won = true; s.round = 1; const c0 = s.stats.combos;
    const f = E.finale(s); assert.ok(!f.events.some(e => e.type === 'combo')); assert.equal(s.stats.combos, c0);
    for (const e of f.events) if (e.type === 'cascade') { casc++; assert.ok(e.level === 1 && e.flat); }
  }
  assert.ok(casc > 0);
});
test('dragPreview: snøen under en ny spesial loves ikke bort; nearMiss kan nevne Postmannen; shiftText', () => {
  const s = E.newGame({ ...lvl({ N: 6, C: 5 }), layout: ['1 2 3 4 1 2', '0* 0* 0* 0* 3 4', '2 3 4 1 2 3', '3 4 1 2 3 4', '4 1 2 3 4 1', '1 2 3 4 1 2'] });
  const p = E.dragPreview(s), [m] = p.specials; assert.equal(m.kind, 'bearer'); assert.ok(!p.hits.some(h => h.type === 'snow' && h.r === m.r && h.c === m.c)); assert.equal(p.hits.filter(h => h.type === 'snow').length, 3);
  let post = 0; for (let i = 0; i < 400 && !post; i++) { const g = E.newGame(lvl({ C: 4, seed: i, postman: true })); const n = E.nearMiss(g); if (n?.special === 'postman') { post++; assert.match(n.text, /a Postman/); } }
  assert.ok(post > 0);
  assert.deepEqual([{ axis: 'col', idx: 2, steps: 1 }, { axis: 'row', idx: 1, steps: 3 }, { axis: 'row', idx: 0, steps: -1 }, { axis: 'col', idx: 4, steps: -2 }, null].map(E.shiftText),
    ['sliding column 3 down', 'sliding row 2 right 3 steps', 'sliding row 1 left', 'sliding column 5 up 2 steps', '']);
});
test('stjernemål: store, regler og motoren er enige på alle baner', () => {
  for (const level of [...L.LEVELS, ...Array.from({ length: 60 }, (_, i) => L.tourLevel(i + 1))]) {
    const t = S.starTargets(level); assert.ok(t.three >= 1 && t.three < t.two && t.two <= level.rounds, `bane ${level.id}`);
    for (let r = 1; r <= level.rounds; r++) assert.equal(E.starsFor({ level, goals: [], stats: {}, wonRound: r }), r <= t.three ? 3 : r <= t.two ? 2 : 1);
    assert.deepEqual(E.starRules(level).slice(1), [`Win by round ${t.two}`, `Win by round ${t.three}`]);
  }
  assert.equal(S.starTargets(L.dailyLevel('2026-12-21')), null);
});
test('pass 8 D: begge veier er finjustert på stopp 1–60, og Encore tilbys ikke der den ikke kan vinnes', () => {
  for (let n = 1; n <= 60; n++) {
    assert.ok(L.TOUR_TUNE[n], `tour ${n}`);
    const o = L.tourTwistOptions(n); if (!o.length) continue;
    assert.ok(L.TOUR_TUNE_ALT[n], `tour ${n} vei 2`); assert.notEqual(o[0], o[1]);
    if (L.TOUR_ALT_ROAD[n]) assert.equal(o[1], L.TOUR_ALT_ROAD[n]);
    for (const twist of o) { const l = L.tourLevel(n, { twist }), [r2, r3] = l.starRounds; assert.ok(r3 >= 1 && r3 < r2 && r2 <= l.rounds, `tour ${n} ${twist}`); }
  }
  for (const id of [7, 19, 21, 26, 28, 29, 30, 36, 37]) assert.ok(!S.encoreOk(lv(id)), `bane ${id}`);
});
test('Encore: ett skyv mindre, bare med 3 stjerner, gullramme huskes', () => {
  const d = S.defaults(), id = L.LEVELS.find(l => S.encoreOk(l)).id, e = E.encoreLevel(lv(id));
  assert.equal(e.moves, lv(id).moves - 1); assert.equal(e.encore, true); assert.deepEqual(L.masteryFor(e), []); assert.ok(!S.encoreOk(e));
  for (const l of L.LEVELS) if (S.encoreOk(l)) assert.ok(E.encoreLevel(l).moves >= 2 && l.id > 3);
  d.levels[id] = { stars: 2, best: 5 }; assert.deepEqual(S.encoreState(d, id), { unlocked: false, done: false });
  d.levels[id].stars = 3; assert.deepEqual(S.encoreState(d, id), { unlocked: true, done: false });
  assert.equal(S.recordEncore(d, id), true); assert.equal(S.recordEncore(d, id), false); assert.equal(S.recordEncore(d, 1), false);
  S.recordLevel(d, id, 9, 1); fakeLS(); S.save(d); assert.deepEqual(S.encoreState(S.load(), id), { unlocked: true, done: true }); delete globalThis.localStorage;
});
test('Tour: ingen reserve-No Undo, to veier per stopp, region 1 bruker bare det som er lært til bane 19', () => {
  for (let k = 0; k < 12; k++) { let nu = 0; for (let i = 1; i <= 10; i++) if (L.tourLevel(k * 10 + i).noUndo) nu++; assert.ok(nu <= 1, `region ${k}`); }
  const d = S.defaults();
  for (let n = 1; n <= 60; n++) {
    const o = L.tourTwistOptions(n), c = S.tourChoice(d, n);
    if (n === 1 || n % 5 === 0) { assert.equal(c, null); continue; }
    assert.equal(o.length, 2); assert.notEqual(o[0], o[1]); assert.notEqual(o[1], 'noUndo'); assert.deepEqual(c, o); assert.equal(S.tourTwistFor(d, n), o[0]);
    const a = L.tourLevel(n, { twist: o[0] }), b = L.tourLevel(n, { twist: o[1] });
    assert.deepEqual(a, L.tourLevel(n)); assert.equal(a.twist.id, o[0]); assert.equal(b.twist.id, o[1]); assert.notEqual(a.seed, b.seed); assert.deepEqual(b, L.tourLevel(n, { twist: o[1] }));
    assert.deepEqual(L.masteryFor(a).map(t => t.id), L.masteryFor(b).map(t => t.id)); E.newGame(b);
    assert.ok(S.setTourChoice(d, n, o[1])); assert.equal(S.tourLevelFor(d, n).twist.id, o[1]); assert.equal(S.setTourChoice(d, n, 'nope'), false);
  }
  fakeLS(); S.save(d); assert.deepEqual(S.load().tour.choice, d.tour.choice); S.setTourChoice(d, 2, L.tourTwistOptions(2)[0]); assert.equal(d.tour.choice[2], undefined); delete globalThis.localStorage;
  assert.deepEqual(L.tourLevel(3, { twist: 'nope' }), L.tourLevel(3));
  for (let n = 1; n <= 10; n++) for (const tw of [null, ...L.tourTwistOptions(n)]) {
    const l = L.tourLevel(n, { twist: tw }); assert.ok(!l.doors && !l.travellers && !l.winter && !l.postman && !l.bank, `stopp ${n}`);
    assert.ok(l.goals.every(g => ['rescue', 'chain', 'wake', 'score', 'special', 'square', 'pip'].includes(g.type))); assert.ok(!/[kghum#P*]/.test((l.layout ?? []).join(' ')), `stopp ${n}`);
  }
});
test('Tour åpner etter bane 19; stopp 11+ etter bane 42; de som er kommet lenger, beholder alt', () => {
  const d = S.defaults(); assert.equal(S.tourGate(d).level, 19); d.levels[19] = { stars: 1, best: 1 };
  assert.ok(S.tourUnlocked(d) && S.isTourStopUnlocked(d, 1)); assert.equal(S.tourGate(d), null);
  S.recordTour(d, 10, 5, 1); assert.equal(S.tourNext(d), 11); assert.ok(S.isTourStopUnlocked(d, 10) && !S.isTourStopUnlocked(d, 11)); assert.equal(S.tourGate(d).level, 42);
  d.levels[42] = { stars: 1, best: 1 }; assert.ok(S.isTourStopUnlocked(d, 11)); assert.equal(S.tourGate(d), null);
  const e = S.defaults(); e.tour = { best: 14, stops: { 14: { stars: 1, best: 1 } } }; assert.ok(S.isTourStopUnlocked(e, 15));
});
test('medaljer: «Win without Undo» på høyst 8 baner og 6 av 60 stopp; oppgavene passer banen', () => {
  assert.ok(L.LEVELS.filter(l => L.masteryFor(l).some(t => t.id === 'noUndo')).length <= 8);
  assert.ok(Array.from({ length: 60 }, (_, i) => L.tourLevel(i + 1)).filter(l => L.masteryFor(l).some(t => t.id === 'noUndo')).length <= 6);
  for (const l of [...L.LEVELS, ...Array.from({ length: 160 }, (_, i) => L.tourLevel(i + 1))]) {
    const ids = L.masteryFor(l).map(t => t.id); if (!l.noMastery) assert.equal(new Set(ids).size, 3, `${l.id}`);
    if (l.specials && !l.specials.includes('conductor')) assert.ok(!ids.includes('conductor'), `${l.id}`);
    if (l.noUndo) assert.ok(!ids.includes('noUndo'));
  }
});

// ---- lagringer fra v10
const V10 = () => {
  const levels = {}, stops = {};
  for (let i = 1; i <= 48; i++) levels[i] = { stars: 1 + i % 3, best: 1000 + i, round: 3, ...(i % 4 ? {} : { beat: true }), ...(i > 3 ? { mastery: L.V10_MEDALS[i].slice(0, 1 + i % 3) } : {}) };
  for (let n = 1; n <= 23; n++) stops[n] = { stars: 1 + n % 3, best: 500 + n, round: 4, mastery: L.V10_MEDALS[`tour-${n}`].slice(0, 1 + n % 3), ...(n % 5 ? {} : { chest: true }) };
  return { levels, daily: { '2026-12-01': { score: 3000, stars: 2, plays: 3 } }, streak: { count: 4, last: '2026-12-01' }, people: [900, 800, 700, 900, 600, 300], totalRescued: 4300, hood: 'dino', muted: true, seenIntro: { 1: true, 7: true },
    boosters: { hammer: 7, plus: 8, shuffle: 0 }, chests: 6, streakReward: '2026-12-01', townMin: 0, town: { built: ['houses', 'bakery', 'square', 'garden', 'circus'], spent: 1870, upgrades: { houses: 2 }, decor: ['pond'] },
    album: { gus: 2, owl: 1 }, outfit: { neck: 'scarf' }, winStreak: 6, bestWinStreak: 11, tour: { best: 23, stops }, settings: { colorblind: true, fast: true, music: false }, storySeen: { 1: true, 2: true },
    combosSeen: { 'bearer+bearer': 3 }, souvenirs: { kite: 1 }, outfitsOwned: ['scarf', 'sunglasses', 'badge', 'cape'], roster: [{ id: 5, name: 'Bibi', nick: null, color: 1, hood: 'cat', levelId: 12, levelName: 'Circus!', where: 'Rescued in Level 12, Circus!!', line: 'Loves dancing badly. Waves at pigeons.', pet: null, date: '2026-12-01', returns: 2 }],
    rosterN: 5, birthdays: [{ name: 'Otto', levelId: 9, levelName: 'The Plaza', date: '2026-12-02' }], birthdaysTotal: 3, chestsOld: 2, bdayKeys: ['bday:9:1:'], records: { cascade: { n: 5, levelId: 30, levelName: 'The Finale' } },
    playerBirthday: { month: 5, day: 6 }, pip: { caught: 4 }, lucky: { rainbow: 1 } };
};
test('v10-lagring: ingenting går tapt (stjerner, medaljer, Tour, hjelpemidler, by, bursdag …)', () => {
  const o = V10(), m = fakeLS({ [S.KEY]: JSON.stringify(o) }), d = S.load();
  for (const [k, v] of Object.entries(o.levels)) { const x = d.levels[k]; for (const f of ['stars', 'best', 'round', 'beat']) assert.equal(x[f], v[f]); assert.equal(S.masteryHave(d, +k).length, v.mastery?.length ?? 0, `bane ${k}`); assert.ok((v.mastery ?? []).every(id => x.mastery.includes(id))); }
  for (const [k, v] of Object.entries(o.tour.stops)) { const x = d.tour.stops[k]; for (const f of ['stars', 'best', 'round', 'chest']) assert.equal(x[f], v[f]); assert.equal(S.masteryHave(d, `tour-${k}`).length, v.mastery.length, `stopp ${k}`); }
  const medals = [...Object.values(o.levels), ...Object.values(o.tour.stops)].reduce((a, v) => a + (v.mastery?.length ?? 0), 0); assert.equal(S.medalsTotal(d), medals);
  for (const k of ['daily', 'streak', 'people', 'totalRescued', 'hood', 'muted', 'seenIntro', 'chests', 'chestsOld', 'streakReward', 'album', 'outfit', 'winStreak', 'bestWinStreak', 'settings', 'storySeen', 'combosSeen', 'birthdays', 'birthdaysTotal', 'bdayKeys', 'records', 'playerBirthday', 'lucky', 'rosterN']) assert.deepEqual(d[k], o[k], k);
  assert.deepEqual(d.town, o.town); assert.equal(d.tour.best, 23); assert.equal(d.pip.caught, 4); assert.ok(o.outfitsOwned.every(x => d.outfitsOwned.includes(x))); assert.equal(d.souvenirs.kite, 1);
  assert.deepEqual(d.boosters, { hammer: 7, plus: 8, shuffle: 0, round: 3 });       // +1 Round på toppen, +1 Slide urørt
  assert.equal(d.roster[0].line, 'I love dancing badly. I wave at pigeons. They never wave back.'); assert.equal(d.roster[0].returns, 2);
  assert.ok(S.isTourStopUnlocked(d, 24));
  // lagre og laste igjen (og igjen) gir akkurat det samme – ingen ny gave, ingen nye medaljer
  assert.ok(S.save(d)); const d2 = S.load(); assert.deepEqual(d2, d); S.save(d2); const d3 = S.load(); assert.deepEqual({ ...d3, rev: 0 }, { ...d, rev: 0 });
  // alle medaljer på alle baner/stopp overføres 1:1
  const all = { levels: Object.fromEntries(L.LEVELS.filter(l => l.id > 3).map(l => [l.id, { stars: 3, best: 1, mastery: L.V10_MEDALS[l.id] }])), boosters: { hammer: 0, plus: 0, shuffle: 0 }, tour: { stops: Object.fromEntries(Array.from({ length: 130 }, (_, i) => [i + 1, { stars: 3, best: 1, mastery: L.V10_MEDALS[`tour-${i + 1}`] ?? ['noUndo', 'bigRound', 'superCombo'] }])) } };
  m.set(S.KEY, JSON.stringify(all)); const a = S.load(); assert.equal(S.medalsTotal(a), (45 + 130) * 3); assert.equal(a.boosters.round, 1);
  delete globalThis.localStorage;
});
test('ødelagte lagringer: ingen heng, ingen arvede navn, uleselig tekst tas vare på', () => {
  let m = fakeLS({ [S.KEY]: JSON.stringify({ chests: 0, chestsOld: 2e9, boosters: { hammer: 1 }, totalRescued: 3e9, daily: { ['__proto__x']: { score: 1 }, '2026-01-02': { score: 5 } }, album: { zzz: 3, gus: 1 }, hood: 'constructor',
    town: { built: ['toString', 'houses'], decor: ['constructor', 'lamps'], spent: 0, upgrades: { constructor: 2 } }, tour: { stops: { 2000000000: { stars: 3, best: 1 }, 4: { stars: 1, best: 1 } } } }) });
  const t0 = Date.now(), d = S.load(); S.claimChests(d); S.regionProgress(d, 'seaside');
  assert.ok(Date.now() - t0 < 1000); assert.equal(d.chestsOld, 0); assert.equal(d.tour.best, 4); assert.deepEqual(d.town, { built: ['houses'], spent: 0, decor: ['lamps'] }); assert.equal(d.hood, 'bear');
  assert.deepEqual(Object.keys(d.daily), ['2026-01-02']); assert.deepEqual(d.album, { gus: 1 }); assert.ok(d.totalRescued >= 1e9); S.decorState(d); S.townState(d);
  m = fakeLS({ [S.KEY]: '{"levels":{"1":{"sta' }); assert.equal(S.starsTotal(S.load()), 0); assert.equal(m.get(S.CORRUPT_KEY), '{"levels":{"1":{"sta');
  delete globalThis.localStorage; assert.equal(S.save(S.defaults()), false);
});
test('to faner: nyere lagring flettes inn, nullstilling vinner, aldri summer', () => {
  const m = fakeLS({ [S.KEY]: JSON.stringify(V10()) }), a = S.load(), b = S.load();
  S.recordLevel(a, 1, 9999, 3); S.addRescued(a, [10, 0, 0, 0, 0, 0]); assert.ok(S.save(a));
  S.addRares(b, ['bea']); b.hood = 'cat'; S.recordTour(b, 24, 700, 2); const ref = b; assert.ok(S.save(b)); assert.equal(b, ref);
  const d = S.load(); assert.equal(d.levels[1].best, 9999); assert.equal(d.levels[1].stars, 3); assert.equal(d.album.bea, 1); assert.equal(d.hood, 'cat'); assert.equal(d.tour.best, 24); assert.equal(d.totalRescued, 4310); assert.deepEqual(b.levels, d.levels);
  assert.equal(d.boosters.hammer, 7);
  m.set('skyv-v2-gazette', '[1]'); m.set('skyv-theme', 'dark'); m.set('other', 'x'); S.saveRun(a, { levelId: 12, snap: { v: 1 }, round: 2, rounds: 5 });
  const f = S.freshReset(); assert.equal(S.starsTotal(f), 0); assert.deepEqual([...m.keys()].sort(), ['other', S.KEY].sort());
  assert.ok(S.save(b)); assert.equal(S.starsTotal(b), 0); assert.equal(b.playerBirthday, null); assert.equal(S.starsTotal(S.load()), 0);       // den gamle fanen vekker ingenting til live
  const x = S.defaults(), y = S.defaults(); x.epoch = 5; y.epoch = 6; x.levels[1] = { stars: 3, best: 1 }; assert.equal(S.starsTotal(S.mergeSaves(x, y)), 0); assert.equal(S.starsTotal(S.mergeSaves(y, x)), 0);
  delete globalThis.localStorage;
});
test('spill som pågår: egen nøkkel, renses, epoch, tak', () => {
  const m = fakeLS(), d = S.defaults(), s = E.newGame(lv(32)); E.resolveRound(s);
  const run = { v: 1, levelId: 32, attempt: 2, snap: E.snapshotGame(s), round: s.round, rounds: s.rounds, goals: E.goalProgress(s), savedAt: 123, buddy: null, boostersSpent: { hammer: 1, evil: 4 }, ext: { hintsLeft: 2 } };
  assert.ok(S.saveRun(d, run)); const r = S.loadRun(d); assert.ok(E.restoreGame(lv(32), r.snap)); assert.equal(r.levelId, 32); assert.equal(r.round, 2); assert.deepEqual(r.boostersSpent, { hammer: 1 }); assert.deepEqual(r.ext, { hintsLeft: 2 }); assert.equal(r.savedAt, 123); assert.equal(r.goals.length, 2);
  assert.equal(S.loadRun({ ...d, epoch: 9 }), null); assert.ok(!m.has(S.KEY));
  assert.ok(S.saveRun(d, { ...run, levelId: 't12' })); assert.equal(S.loadRun(d).levelId, 't12');
  for (const bad of [{ ...run, levelId: 999 }, { ...run, levelId: 'daily-2026-01-01' }, { ...run, snap: null }, { ...run, snap: { x: 'y'.repeat(300000) } }, null]) assert.equal(S.saveRun(d, bad), false);
  for (const t of ['{', '[]', 'null', '{"v":2}', '"x"']) { m.set(S.RUN_KEY, t); assert.equal(S.loadRun(d), null); }
  S.saveRun(d, run); S.clearRun(d); assert.equal(S.loadRun(d), null); delete globalThis.localStorage; assert.equal(S.saveRun(d, run), false); assert.equal(S.loadRun(d), null);
});
test('+1 Round: egen type, betaling, kister og bursdager gir den', () => {
  const d = S.defaults(); assert.equal(d.boosters.round, 1); assert.deepEqual(S.PLAY_BOOSTERS, ['hammer', 'plus', 'shuffle']); assert.equal(E.canUseBooster(E.newGame(lvl()), 'round'), false);
  assert.deepEqual(S.roundPayers(d), ['round']); assert.equal(S.payRound(d, 'hammer'), 'round'); assert.equal(d.boosters.hammer, 1);
  assert.deepEqual(S.roundPayers(d), ['hammer', 'plus', 'shuffle']); assert.equal(S.payRound(d), null); assert.equal(S.payRound(d, 'shuffle'), 'shuffle'); assert.equal(d.boosters.shuffle, 0); assert.equal(S.payRound(d, 'shuffle'), null);
  const items = Array.from({ length: 12 }, (_, i) => S.chestItems(i + 1)); assert.ok(items.every(x => x.length >= 2) && S.BOOSTER_KINDS.every(k => items.flat().filter(x => x === k).length >= 5));
  const b = new Set(); for (let i = 0; i < 4; i++) b.add(S.recordBirthday(d, { name: 'A', levelId: 5 }).booster); assert.equal(b.size, 4);
});
test('rekka går ett trinn ned; hjelp etter tre tap; reddede krymper aldri; pynt tidlig; ukens kombo', () => {
  const d = S.defaults(); for (const [a, b] of [[12, 5], [8, 5], [7, 3], [5, 3], [4, 0], [1, 0]]) { d.winStreak = a; assert.equal(S.stepDownStreak(d), b); assert.equal(d.winStreak, b); }
  for (let i = 0; i < 3; i++) { assert.equal(S.helpFor(d, 26), null); S.recordLevel(d, 26, 10, 0); } assert.equal(S.helpFor(d, 26), 'bearer'); S.recordLevel(d, 26, 10, 1); assert.equal(S.helpFor(d, 26), null);
  for (let i = 0; i < 3; i++) { S.recordLevel(d, 2, 1, 0); S.recordTour(d, 7, 1, 0); } assert.equal(S.helpFor(d, 2), null); assert.equal(S.helpFor(d, 't7'), 'bearer'); assert.equal(S.helpFor(d, 'tour-7'), 'bearer');
  fakeLS(); S.save(d); assert.equal(S.helpFor(S.load(), 't7'), 'bearer'); delete globalThis.localStorage;
  d.totalRescued = 500; d.people = [6, 0, 0, 0, 0, 0]; assert.equal(S.addRescued(d, [1]), 501);
  d.totalRescued = 5000; d.town = { built: ['houses', 'bakery'], spent: 0 }; assert.equal(S.buyDecoration(d, 'benches'), false); d.town.built.push('square');
  assert.ok(S.buyDecoration(d, 'benches') && S.buyDecoration(d, 'lamps') && !S.buyDecoration(d, 'pond')); assert.equal(S.decorState(d).open, false); assert.equal(S.decorState(d).available.filter(x => x.canBuy).length, 0); assert.equal(S.throwFestival(d), null);
  assert.equal(S.wantedCombo(d, 1).key, 'bearer+bearer'); d.combosSeen = { 'bearer+bearer': 1 }; assert.equal(S.wantedCombo(d, 1), null); assert.equal(S.wantedCombo(d, 2).key, 'acrobat+acrobat');
  d.combosSeen = Object.fromEntries(S.COMBO_BOOK.filter(k => !k.includes('circus') || k.includes('postman')).map(k => [k, 1])); assert.equal(S.wantedCombo(d, 3, lv(10)), null); assert.ok(S.wantedCombo(d, 3).key.includes('circus')); assert.ok(S.wantedCombo(d, 'tour'));
});
test('tekster: ingen «color» eller indrevits, første person i byen, avisa sier ikke banenummer', () => {
  const all = [...L.LEVELS.map(l => l.intro), ...S.DECORATIONS.map(x => x.desc), ...Object.values(S.UPGRADES).flat().map(x => x.desc)]; assert.ok(all.every(t => !/\bcolors?\b|of his colour|confetti/i.test(t)));
  assert.ok(L.LEVELS.every(l => l.intro.length <= 210)); assert.ok(L.RARES.every(r => r.says));
  const d = S.defaults(); d.records = { rescued: { n: 40, levelId: 30, levelName: 'The Finale' }, points: { n: 4000, levelId: 30, levelName: 'The Finale' }, cascade: { n: 6, levelId: 'tour-4', levelName: 'Mossy Mill' } };
  for (const k of [1, 4, 8, 'tour-10']) for (const h of S.gazette(d, k).headlines) assert.ok(!/Level \d|stop \d/i.test(h.head + h.sub + h.quote.text), h.sub);
  for (const f of S.recordRoster(d, { levelId: 12, byColor: [5, 5], rares: ['gus'] })) assert.ok(/\bI\b|\bme\b|It’s not a hood/.test(f.line), f.line);
});
test('pass 9: et mål blir aldri umulig fordi en brikke går ut en dør', () => {
  const F = { wake: 'sleep', crate: 'crate', guard: 'guard', snowman: 'snowman', pip: 'pip', umbrella: 'umbrella' };
  const count = (s, f) => s.grid.flat().filter(t => t?.[f]).length; let returned = 0, left = 0;
  for (const id of [24, 25, 26, 28, 30, 't112']) {
    const l = typeof id === 'number' ? lv(id) : L.tourLevel(112);
    for (let a = 0; a < 6; a++) {
      const s = E.newGame(l, { attempt: a }), rng = E.createRng(a * 97 + 1), rnd = () => rng.int(1000) / 1000;
      const start = Object.values(F).map(f => count(s, f));
      for (let k = 0; k < 60; k++) {
        s.movesLeft = 3; const axis = (rnd() < .5) ? 'row' : 'col', idx = Math.floor(rnd() * s.N), steps = [-2, -1, 1, 2][Math.floor(rnd() * 4)];
        if (!E.canShift(s, axis, idx)) continue;
        const pv = E.shiftPreview(s, axis, idx, steps), ids = g => g.flat().map(t => t && t.id).join(), before = ids(s.grid);
        if (!E.applyShift(s, axis, idx, steps)) continue;
        assert.equal(ids(pv.grid), ids(s.grid));
        const all = s.grid.flat().filter(Boolean).map(t => t.id); assert.equal(new Set(all).size, all.length);
        returned += pv.returned.length;
        for (const g of E.goalProgress(s)) if (F[g.type] && !g.done) assert.ok(count(s, F[g.type]) >= g.n - g.have, `${id} ${g.type}`);
        if (k % 7 === 0) { const after = ids(s.grid); assert.ok(l.noUndo || E.undo(s, { count: false })); if (!l.noUndo) { assert.equal(ids(s.grid), before); s.movesLeft = 3; E.applyShift(s, axis, idx, steps); assert.equal(ids(s.grid), after); } }
      }
      if (Object.values(F).some((f, i) => count(s, f) < start[i])) left++;
    }
  }
  assert.ok(returned > 0); assert.ok(left > 0);      // overflødige går fortsatt ut
});
test('pass 9: lagringer som ikke er objekter, og verdier uten tekstform, stopper ikke spillet', () => {
  for (const t of ['[]', '"hei"', '5']) { const m = fakeLS({ [S.KEY]: t }); assert.equal(S.starsTotal(S.load()), 0); assert.equal(m.get(S.CORRUPT_KEY), t); }
  fakeLS({ [S.KEY]: JSON.stringify({ totalRescued: { toString: 1 }, hood: { toString: 1 }, levels: { 1: { stars: { valueOf: 1 }, best: 5 }, 2: { stars: 2, best: 9 } } }) });
  const d = S.load(); assert.equal(d.hood, 'bear'); assert.equal(d.levels[2].stars, 2); S.townState(d); delete globalThis.localStorage;
});
test('pass 9: spill som ble forlatt før en bane ble justert, kan fortsatt spilles ferdig', () => {
  for (const [id, gi, n] of [[13, 1, 33], [25, 0, 16]]) {
    const now = lv(id), old = { ...now, goals: now.goals.map((g, i) => (i === gi ? { ...g, n } : { ...g })) }; assert.ok(now.goals[gi].n < n);
    const s = E.newGame(old); E.resolveRound(s); const snap = JSON.parse(JSON.stringify(E.snapshotGame(s)));
    assert.equal(E.restoreGame(now, snap), null);
    const [ed] = L.olderEditions(now), r = E.restoreGame(ed, snap); assert.ok(r); assert.equal(r.goals[gi].n, n); assert.equal(r.round, 2);
  }
  assert.deepEqual(L.olderEditions(lv(12)), []); assert.deepEqual(L.olderEditions(L.tourLevel(12)), []); assert.deepEqual(L.olderEditions(null), []);
  for (const n of Object.keys(L.TOUR_TUNE).map(Number)) { const x = L.tourLevel(n), [r2, r3] = x.starRounds; assert.ok(r3 >= 1 && r3 < r2 && r2 < x.rounds, `stopp ${n}`); assert.ok(E.newGame(x)); }
  assert.notEqual(E.levelSig(L.tourLevel(79)), E.levelSig(L.tourLevel(79, { untuned: true })));
  for (const n of [61, 77, 100]) for (const t of L.tourTwistOptions(n)) { const x = L.tourLevel(n, { twist: t }); assert.equal(E.levelSig(L.olderEditions(x)[0]), E.levelSig(L.tourLevel(n, { twist: t, untuned: true }))); }
});
}
console.log(`\n${passed} ok, ${failed} feil`);
process.exit(failed ? 1 : 0);

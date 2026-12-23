// Skyv og match – motor. REN logikk, ingen DOM. Deterministisk: samme seed + samme skyv = samme resultat.
// Algoritmene for treff, kvadrater, kjeder og påfyll (nærmeste kant, ett steg om gangen) er hentet fra prototypen.

export const SPECIAL_NAMES = { bearer: 'Bæreren', conductor: 'Dirigenten', acrobat: 'Akrobaten', circus: 'Sirkus' };
const SPECIAL_PTS = 15;          // per brikke fjernet av en spesialeffekt (× kaskade)
const UNUSED_PTS = 50;           // per ubrukte skyv
const PERFECT_PTS = 100;
const MAX_CASCADES = 60;

// ---------------------------------------------------------------- RNG (mulberry32)
function seedToInt(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
  const s = String(seed ?? '');
  let h = 2166136261 >>> 0;                       // FNV-1a for tekst-frø
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
export function createRng(seed) {
  const rng = {
    s: seedToInt(seed),
    next() {
      let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(n) { return Math.floor(this.next() * n); },
  };
  return rng;
}
function rngFromState(s) { const r = createRng(0); r.s = s >>> 0; return r; }

// ---------------------------------------------------------------- hjelpere
const copyTile = t => (t ? { ...t } : null);
const copyGrid = g => g.map(row => row.map(copyTile));
const inside = (N, r, c) => r >= 0 && c >= 0 && r < N && c < N;
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function newTile(state, color) { return { id: state.nextId++, color, kind: 'normal' }; }

// Fargegrid for treff: tomme, sovende og kasser er «hull» (kan ikke være med i treff)
function matchColors(g) {
  return g.map(row => row.map(t => {
    if (t == null) return null;
    if (typeof t === 'number') return t;
    if (t.sleep || t.crate) return null;
    return t.color;
  }));
}

// Rekker på 3+ (vannrett og loddrett), som prototypen
function findRuns(cg) {
  const R = cg.length, C = R ? cg[0].length : 0, out = [];
  for (let r = 0; r < R; r++) {
    let s = 0;
    for (let c = 1; c <= C; c++) {
      if (c < C && cg[r][c] != null && cg[r][c] === cg[r][s]) continue;
      if (cg[r][s] != null && c - s >= 3) out.push({ r, c: s, w: c - s, h: 1, v: cg[r][s] });
      s = c;
    }
  }
  for (let c = 0; c < C; c++) {
    let s = 0;
    for (let r = 1; r <= R; r++) {
      if (r < R && cg[r][c] != null && cg[r][c] === cg[s][c]) continue;
      if (cg[s][c] != null && r - s >= 3) out.push({ r: s, c, w: 1, h: r - s, v: cg[s][c] });
      s = r;
    }
  }
  return out;
}

// Kvadrater 2×2 og større; bare de største (ikke kvadrater som ligger inni et større)
function findSquares(cg) {
  const N = cg.length, all = [];
  for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
    const v = cg[r][c]; if (v == null) continue;
    let k = 1;
    for (;;) {
      const n = k + 1; if (r + n > N || c + n > N) break;
      let ok = true;
      for (let i = 0; i < n && ok; i++) for (let j = 0; j < n; j++) if (cg[r + i][c + j] !== v) { ok = false; break; }
      if (!ok) break; k = n;
    }
    if (k >= 2) all.push({ r, c, k, v });
  }
  return all.filter(a => !all.some(b => b !== a && b.k > a.k && a.r >= b.r && a.c >= b.c && a.r + a.k <= b.r + b.k && a.c + a.k <= b.c + b.k));
}

// Kjede: to eller flere rekker ende mot ende i samme rad/kolonne (ulike farger). Ganger = antall rekker.
function findChains(runs) {
  const out = [];
  for (const horiz of [true, false]) {
    const rs = runs.filter(u => horiz ? u.h === 1 && u.w > 1 : u.w === 1 && u.h > 1)
      .sort((a, b) => horiz ? (a.r - b.r || a.c - b.c) : (a.c - b.c || a.r - b.r));
    let cur = null;
    for (const u of rs) {
      const linked = cur && (horiz ? (u.r === cur.r && cur.c + cur.w === u.c) : (u.c === cur.c && cur.r + cur.h === u.r));
      if (linked) { cur.parts.push(u); if (horiz) cur.w += u.w; else cur.h += u.h; }
      else { if (cur && cur.parts.length > 1) out.push(cur); cur = { r: u.r, c: u.c, w: u.w, h: u.h, horiz, parts: [u] }; }
    }
    if (cur && cur.parts.length > 1) out.push(cur);
  }
  return out;
}

// Grupper: sammenhengende celler av samme farge som er med i et treff
function findGroups(cg) {
  const N = cg.length, m = new Uint8Array(N * N);
  const runs = findRuns(cg), sqs = findSquares(cg), chains = findChains(runs);
  for (const u of runs) for (let i = 0; i < u.h; i++) for (let j = 0; j < u.w; j++) m[(u.r + i) * N + u.c + j] = 1;
  for (const q of sqs) for (let i = 0; i < q.k; i++) for (let j = 0; j < q.k; j++) m[(q.r + i) * N + q.c + j] = 1;
  const seen = new Uint8Array(N * N), groups = [];
  for (let i = 0; i < N * N; i++) {
    if (!m[i] || seen[i]) continue;
    const col = cg[(i / N) | 0][i % N], cells = [], st = [i]; seen[i] = 1;
    while (st.length) {
      const j = st.pop(), r = (j / N) | 0, c = j % N; cells.push([r, c]);
      for (const [dr, dc] of DIRS4) {
        const rr = r + dr, cc = c + dc, k = rr * N + cc;
        if (!inside(N, rr, cc) || !m[k] || seen[k] || cg[rr][cc] !== col) continue;
        seen[k] = 1; st.push(k);
      }
    }
    cells.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const key = new Set(cells.map(([r, c]) => r * N + c));
    const sq = sqs.filter(q => key.has(q.r * N + q.c)).reduce((a, q) => Math.max(a, q.k), 0);
    const maxRun = runs.filter(u => key.has(u.r * N + u.c)).reduce((a, u) => Math.max(a, u.w * u.h), 0);
    const chain = chains.reduce((a, ch) => ch.parts.some(u => key.has(u.r * N + u.c)) ? Math.max(a, ch.parts.length) : a, 1);
    groups.push({ color: col, cells, sq, maxRun, chain });
  }
  return { groups, runs, squares: sqs, chains };
}

// Offentlig analyse (samme form som prototypen). Tar enten grid med tiles eller grid med fargetall.
export function analyze(grid) {
  const cg = matchColors(grid), C = cg.length ? cg[0].length : 0, R = cg.length;
  const { groups, runs, chains } = findGroups(cg);
  const halos = [], matched = new Set();
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) {
    const v = cg[r][c];
    if (v != null && cg[r][c + 1] === v && cg[r + 1][c] === v && cg[r + 1][c + 1] === v) halos.push({ r, c, w: 2, h: 2, v });
  }
  for (const u of runs) halos.push(u);
  for (const u of halos) for (let i = 0; i < u.h; i++) for (let j = 0; j < u.w; j++) matched.add((u.r + i) * C + u.c + j);
  const joints = [];
  for (const a of runs) for (const b of runs) {
    if (a.h === 1 && b.h === 1 && a.r === b.r && a.c + a.w === b.c) joints.push({ h: true, r: a.r, c: b.c });
    if (a.w === 1 && b.w === 1 && a.c === b.c && a.r + a.h === b.r) joints.push({ h: false, r: b.r, c: a.c });
  }
  return { halos, matched, joints, groups, chains };
}

// ---------------------------------------------------------------- nytt spill
const MODS = { z: 'sleep', s: 'stubborn', k: 'crate', B: 'bearer', D: 'conductor', A: 'acrobat', C: 'circus' };

function parseToken(tok, C) {
  if (tok === '.' || tok === '' || tok == null) return null;
  const m = /^([0-9])([zskBDAC]?)$/.exec(tok);
  if (!m) throw new Error(`Ugyldig layout-token «${tok}»`);
  const color = +m[1];
  if (color >= C) throw new Error(`Layout-farge ${color} finnes ikke (C=${C})`);
  const t = { color, kind: 'normal' };
  const mod = MODS[m[2]];
  if (mod === 'sleep' || mod === 'stubborn' || mod === 'crate') t[mod] = true;
  else if (mod) t.kind = mod;
  return t;
}

// Gir fargen v i (r,c) et treff med cellene som allerede er kjent?
function makesMatch(cg, N, r, c, v) {
  const at = (rr, cc) => (inside(N, rr, cc) ? cg[rr][cc] : null);
  let h = 1; for (let k = c - 1; at(r, k) === v; k--) h++; for (let k = c + 1; at(r, k) === v; k++) h++;
  if (h >= 3) return true;
  let w = 1; for (let k = r - 1; at(k, c) === v; k--) w++; for (let k = r + 1; at(k, c) === v; k++) w++;
  if (w >= 3) return true;
  for (const [dr, dc] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) {
    const r0 = r + dr, c0 = c + dc; let ok = true;
    for (let i = 0; i < 2 && ok; i++) for (let j = 0; j < 2; j++) {
      const rr = r0 + i, cc = c0 + j;
      if (rr === r && cc === c) continue;
      if (at(rr, cc) !== v) { ok = false; break; }
    }
    if (ok && inside(N, r0, c0) && inside(N, r0 + 1, c0 + 1)) return true;
  }
  return false;
}

export function newGame(level, opts = {}) {
  const N = level.N | 0, C = level.C | 0;
  const seed = opts.seed ?? level.seed ?? 1;
  const base = seedToInt(seed);
  const state = {
    level, N, C, grid: [],
    rng: createRng(base),
    rngIncoming: createRng((base ^ 0x9e3779b9) + 0x632be5ab),
    round: 1, rounds: level.rounds ?? 10, moves: level.moves ?? 3, movesLeft: level.moves ?? 3, maxLen: level.maxLen ?? 2,
    score: 0, undoStack: [],
    stats: { removedByColor: Array(C).fill(0), chains: 0, squares: 0, specials: 0, woken: 0, crates: 0 },
    doors: { rows: new Set(level.doors?.rows ?? []), cols: new Set(level.doors?.cols ?? []) },
    goals: (level.goals ?? []).map(g => ({ ...g })),
    stars: level.stars ?? [0, 0, 0],
    continueAfterWin: !!opts.continueAfterWin,
    over: false, won: false, log: [], nextId: 1,
  };
  // Layout: faste brikker først, så trekkes resten fra RNG uten å lage treff
  const lay = level.layout;
  if (lay && lay.length !== N) throw new Error(`layout må ha ${N} rader`);
  const g = state.grid;
  for (let r = 0; r < N; r++) {
    const toks = lay ? String(lay[r]).trim().split(/\s+/) : [];
    if (lay && toks.length !== N) throw new Error(`layout-rad ${r} må ha ${N} token`);
    g.push([]);
    for (let c = 0; c < N; c++) {
      const t = lay ? parseToken(toks[c], C) : null;
      g[r].push(t ? { id: 0, ...t } : null);
    }
  }
  const cg = matchColors(g);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (g[r][c]) continue;
    let col = -1;
    for (let tries = 0; tries < 24; tries++) { const v = state.rng.int(C); if (!makesMatch(cg, N, r, c, v)) { col = v; break; } }
    if (col < 0) { for (let v = 0; v < C; v++) if (!makesMatch(cg, N, r, c, v)) { col = v; break; } }
    if (col < 0) col = state.rng.int(C);
    g[r][c] = { id: 0, color: col, kind: 'normal' };
    cg[r][c] = col;
  }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) g[r][c].id = state.nextId++;
  return state;
}

export function cloneState(state) {
  return {
    ...state,
    grid: copyGrid(state.grid),
    rng: rngFromState(state.rng.s),
    rngIncoming: rngFromState(state.rngIncoming.s),
    undoStack: state.undoStack.map(u => ({ ...u, grid: copyGrid(u.grid) })),
    stats: { ...state.stats, removedByColor: state.stats.removedByColor.slice() },
    doors: { rows: new Set(state.doors.rows), cols: new Set(state.doors.cols) },
    goals: state.goals.map(g => ({ ...g })),
    log: state.log.map(l => ({ ...l })),
  };
}

// ---------------------------------------------------------------- skyv
const lineCells = (N, axis, idx) => Array.from({ length: N }, (_, i) => (axis === 'row' ? [idx, i] : [i, idx]));
export const isDoorLine = (state, axis, idx) => (axis === 'row' ? state.doors.rows : state.doors.cols).has(idx);

export function isLocked(state, axis, idx) {
  return lineCells(state.N, axis, idx).some(([r, c]) => state.grid[r][c]?.crate);
}

export function canShift(state, axis, idx) {
  if (state.over || state.movesLeft <= 0) return false;
  if ((axis !== 'row' && axis !== 'col') || !Number.isInteger(idx) || idx < 0 || idx >= state.N) return false;
  return !isLocked(state, axis, idx);
}

// Brikker som kommer inn gjennom døra, i rekkefølgen de går inn (incoming[0] går inn først og havner lengst inne).
// Trekker fra en kopi av rngIncoming, så applyShift gir nøyaktig de samme (også samme id).
export function peekIncoming(state, axis, idx, steps) {
  if (!isDoorLine(state, axis, idx) || !steps) return [];
  const rng = rngFromState(state.rngIncoming.s);
  const n = Math.min(Math.abs(steps), state.N), out = [];
  for (let k = 0; k < n; k++) out.push({ id: state.nextId + k, color: rng.int(state.C), kind: 'normal' });
  return out;
}

function computeShift(state, axis, idx, steps, incoming) {
  const N = state.N, g = state.grid.map(row => row.slice());
  const cells = lineCells(N, axis, idx), line = cells.map(([r, c]) => state.grid[r][c]);
  const res = { grid: g, incoming: [], outgoing: [], incomingTo: [], outgoingFrom: [] };
  if (!isDoorLine(state, axis, idx)) {
    for (let i = 0; i < N; i++) { const j = (((i + steps) % N) + N) % N; const [r, c] = cells[j]; g[r][c] = line[i]; }
    return res;
  }
  const s = Math.max(-N, Math.min(N, steps)), n = Math.abs(s), next = Array(N).fill(null);
  for (let i = 0; i < N; i++) {
    const j = i + s;
    if (j < 0 || j >= N) { res.outgoing.push(line[i]); res.outgoingFrom.push(cells[i]); }
    else next[j] = line[i];
  }
  for (let k = 0; k < n; k++) {
    const pos = s > 0 ? n - 1 - k : N - n + k;      // første inn havner lengst inne
    next[pos] = incoming[k];
    res.incoming.push(incoming[k]); res.incomingTo.push(cells[pos]);
  }
  for (let i = 0; i < N; i++) { const [r, c] = cells[i]; g[r][c] = next[i]; }
  return res;
}

export function shiftPreview(state, axis, idx, steps) {
  return computeShift(state, axis, idx, steps | 0, peekIncoming(state, axis, idx, steps | 0));
}

export function applyShift(state, axis, idx, steps) {
  steps = Math.trunc(steps);
  if (!canShift(state, axis, idx) || !steps || Math.abs(steps) > state.maxLen) return false;
  state.undoStack.push({ grid: copyGrid(state.grid), movesLeft: state.movesLeft, rngIncoming: state.rngIncoming.s, nextId: state.nextId, shift: { axis, idx, steps } });
  let incoming = [];
  if (isDoorLine(state, axis, idx)) {
    for (let k = 0; k < Math.abs(steps); k++) incoming.push(newTile(state, state.rngIncoming.int(state.C)));
  }
  state.grid = computeShift(state, axis, idx, steps, incoming).grid;
  state.movesLeft--;
  return true;
}

export function undo(state) {
  if (state.over) return false;
  const u = state.undoStack.pop();
  if (!u) return false;
  state.grid = u.grid; state.movesLeft = u.movesLeft; state.rngIncoming.s = u.rngIncoming; state.nextId = u.nextId;
  return true;
}

// ---------------------------------------------------------------- påfyll (prototypens «nærmeste kant»)
// Hvert tomrom fylles fra nærmeste ytterkant. Alt mellom kanten og tomrommet dyttes én rute inn per steg, og en ny
// brikke kommer inn fra kanten. Likt: ovenfra, nedenfra, venstre, høyre. Kasser dyttes helst ikke (andre kanter velges).
// Fra kaskade CALM_FROM og utover trekkes nye brikker helst slik at de ikke gir treff med en gang (deterministisk),
// så brett med få farger ikke kaskaderer i det uendelige.
const CALM_FROM = 4;
function fillBoard(state, events, calm = false) {
  const N = state.N, g = state.grid;
  const draw = (r, c) => {
    if (!calm) return state.rng.int(state.C);
    const cg = matchColors(g);
    let v = 0;
    for (let tries = 0; tries < 8; tries++) { v = state.rng.int(state.C); if (!makesMatch(cg, N, r, c, v)) break; }
    return v;
  };
  const SIDES = [
    (r, c) => [r, k => [r - k, c]], (r, c) => [N - 1 - r, k => [r + k, c]],
    (r, c) => [c, k => [r, c - k]], (r, c) => [N - 1 - c, k => [r, c + k]],
  ];
  const pass = avoidCrates => {
    const empties = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g[r][c]) empties.push([r, c]);
    const plan = [];
    for (const [r, c] of empties) {
      let best = null;
      for (const f of SIDES) {
        const [d, at] = f(r, c);
        if (best && d >= best.d) continue;
        if (avoidCrates) { let blocked = false; for (let k = 1; k <= d; k++) { const [rr, cc] = at(k); if (g[rr][cc]?.crate) { blocked = true; break; } } if (blocked) continue; }
        best = { d, at };
      }
      if (best) plan.push(best);
    }
    plan.sort((a, b) => a.d - b.d);
    const touched = new Set(), moves = [], spawns = [];
    for (const { d, at } of plan) {
      const cells = []; for (let k = 0; k <= d + 1; k++) cells.push(at(k));   // k=0 tomrom, k=d kant, k=d+1 utenfor
      let ok = true;
      for (let k = 0; k <= d; k++) { const [r, c] = cells[k]; if (touched.has(r * N + c) || (k > 0 && !g[r][c])) { ok = false; break; } }
      if (!ok) continue;
      for (let k = 0; k < d; k++) {
        const [r, c] = cells[k], [r2, c2] = cells[k + 1];
        g[r][c] = g[r2][c2];
        moves.push({ tileId: g[r][c].id, from: [r2, c2], to: [r, c] });
      }
      const [re, ce] = cells[d], t = newTile(state, draw(re, ce));
      g[re][ce] = t;
      spawns.push({ tile: { ...t }, from: cells[d + 1], to: [re, ce] });
      for (let k = 0; k <= d; k++) { const [r, c] = cells[k]; touched.add(r * N + c); }
    }
    return { moves, spawns };
  };
  for (let guard = 0; guard < N * N * 4; guard++) {
    if (!g.some(row => row.some(t => !t))) break;
    let st = pass(true);
    if (!st.spawns.length) st = pass(false);
    if (!st.spawns.length) break;
    events.push({ type: 'fillStep', moves: st.moves, spawns: st.spawns });
  }
}

// ---------------------------------------------------------------- spesialer
function specialKindFor(gr) {
  if (gr.sq >= 3) return 'circus';
  if (gr.maxRun >= 5) return 'conductor';
  if (gr.sq === 2) return 'acrobat';
  if (gr.maxRun === 4) return 'bearer';
  return null;
}

function specialArea(state, kind, r, c, color) {
  const N = state.N, out = [];
  for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) {
    let hit = false;
    if (kind === 'bearer') hit = cc === c;
    else if (kind === 'acrobat') hit = rr === r;
    else if (kind === 'circus') hit = Math.abs(rr - r) <= 2 && Math.abs(cc - c) <= 2;
    else if (kind === 'conductor') hit = state.grid[rr][cc]?.color === color;
    if (hit && !(rr === r && cc === c)) out.push([rr, cc]);
  }
  return out;
}

// ---------------------------------------------------------------- runden
export function resolveRound(state) {
  const events = [];
  if (state.over) return { events, points: 0, roundBonus: 0, perfect: false, unusedBonus: 0, roundPoints: 0 };
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c;
  const movesUsed = state.moves - state.movesLeft;
  let casc = 0, points = 0, firstGroups = 0, groupsN = 0, tilesN = 0;

  while (casc < MAX_CASCADES) {
    const { groups, chains } = findGroups(matchColors(g));
    if (!groups.length) break;
    casc++;
    if (casc === 1) firstGroups = groups.length;
    events.push({ type: 'cascade', level: casc });
    state.stats.chains += chains.length;

    let stepPts = 0;
    const claimed = new Set();          // celler som allerede er håndtert i dette steget
    const removeMatch = [];             // [r,c]
    const stubbornHit = [], wakeSet = new Set(), crateSet = new Set();
    const created = [], queue = [];
    const evGroups = groups.map((gr, gi) => {
      const n = gr.cells.length;
      const sqBonus = gr.sq ? gr.sq * gr.sq * (gr.sq - 1) * 10 : 0;
      const pts = (n * 10 + Math.max(0, n - 3) * 20 + sqBonus) * casc * gr.chain;
      stepPts += pts; groupsN++; tilesN += n;
      if (gr.sq >= 2) state.stats.squares++;
      // spesialfigur: cellen nærmest tyngdepunktet (likhet: øverst-venstre), blant vanlige, ikke-sta brikker
      const kind = specialKindFor(gr);
      let special;
      if (kind) {
        let cr = 0, cc = 0; for (const [r, c] of gr.cells) { cr += r; cc += c; } cr /= n; cc /= n;
        let best = null, bd = Infinity;
        for (const [r, c] of gr.cells) {
          const t = g[r][c]; if (t.kind !== 'normal' || t.stubborn) continue;
          const d = (r - cr) ** 2 + (c - cc) ** 2;
          if (d < bd - 1e-9) { bd = d; best = [r, c]; }
        }
        if (best) {
          const t = g[best[0]][best[1]];
          special = { kind, r: best[0], c: best[1], tileId: t.id };
          created.push(special); claimed.add(idx(best[0], best[1]));
        }
      }
      for (const [r, c] of gr.cells) {
        const k = idx(r, c); if (claimed.has(k)) continue;
        claimed.add(k);
        const t = g[r][c];
        if (t.stubborn) stubbornHit.push(t);
        else if (t.kind !== 'normal') queue.push({ r, c, tile: t, chained: false });
        else removeMatch.push([r, c]);
      }
      const out = { id: `c${casc}g${gi}`, color: gr.color, cells: gr.cells.map(x => x.slice()), tileIds: gr.cells.map(([r, c]) => g[r][c].id), sq: gr.sq, chain: gr.chain, points: pts };
      if (special) out.special = { ...special };
      return out;
    });
    events.push({ type: 'match', groups: evGroups });

    const removedAll = [];   // alle fjernede celler i steget
    if (removeMatch.length) {
      events.push({ type: 'remove', cells: removeMatch.map(x => x.slice()), tileIds: removeMatch.map(([r, c]) => g[r][c].id), reason: 'match' });
      removedAll.push(...removeMatch);
    }
    // spesialer som er med i treff utløses; de kan utløse hverandre (kjedereaksjon)
    while (queue.length) {
      const s = queue.shift(), { r, c, tile } = s;
      const cells = [], triggers = [];
      for (const [rr, cc] of specialArea(state, tile.kind, r, c, tile.color)) {
        const k = idx(rr, cc), t = g[rr][cc];
        if (!t || claimed.has(k)) continue;
        claimed.add(k);
        if (t.sleep) { wakeSet.add(t); continue; }
        if (t.crate) { crateSet.add(t); continue; }
        if (t.stubborn) { stubbornHit.push(t); continue; }
        if (t.kind !== 'normal') { queue.push({ r: rr, c: cc, tile: t, chained: true }); triggers.push(t.id); continue; }
        cells.push([rr, cc]);
      }
      const pts = SPECIAL_PTS * casc * (cells.length + (s.chained ? 1 : 0));
      stepPts += pts;
      events.push({ type: 'activate', tileId: tile.id, kind: tile.kind, r, c, cells: cells.map(x => x.slice()), tileIds: cells.map(([a, b]) => g[a][b].id), points: pts, triggers, chained: s.chained });
      const rem = [[r, c], ...cells];
      events.push({ type: 'remove', cells: rem.map(x => x.slice()), tileIds: rem.map(([a, b]) => g[a][b].id), reason: 'special' });
      removedAll.push(...rem);
    }
    // naboer til fjernede: sovende våkner, kasser knuses
    const removedKeys = new Set(removedAll.map(([r, c]) => idx(r, c)));
    for (const [r, c] of removedAll) for (const [dr, dc] of DIRS4) {
      const rr = r + dr, cc = c + dc; if (!inside(N, rr, cc) || removedKeys.has(idx(rr, cc))) continue;
      const t = g[rr][cc]; if (!t) continue;
      if (t.sleep) wakeSet.add(t);
      if (t.crate) crateSet.add(t);
    }
    if (stubbornHit.length) { for (const t of stubbornHit) t.stubborn = false; events.push({ type: 'stubborn', tileIds: stubbornHit.map(t => t.id) }); }
    if (wakeSet.size) { for (const t of wakeSet) t.sleep = false; state.stats.woken += wakeSet.size; events.push({ type: 'wake', tileIds: [...wakeSet].map(t => t.id) }); }
    if (crateSet.size) { for (const t of crateSet) t.crate = false; state.stats.crates += crateSet.size; events.push({ type: 'crate', tileIds: [...crateSet].map(t => t.id) }); }
    for (const sp of created) {
      g[sp.r][sp.c].kind = sp.kind; state.stats.specials++;
      events.push({ type: 'specialCreated', tileId: sp.tileId, kind: sp.kind, r: sp.r, c: sp.c });
    }
    for (const [r, c] of removedAll) { state.stats.removedByColor[g[r][c].color]++; g[r][c] = null; }
    points += stepPts; state.score += stepPts;
    events.push({ type: 'score', points: stepPts, total: state.score });
    fillBoard(state, events, casc >= CALM_FROM);
  }

  const unusedBonus = state.movesLeft * UNUSED_PTS;
  const perfect = state.moves > 0 && state.movesLeft === 0 && casc > 0 && firstGroups >= movesUsed;
  const roundBonus = unusedBonus + (perfect ? PERFECT_PTS : 0);
  state.score += roundBonus;
  if (roundBonus) events.push({ type: 'score', points: roundBonus, total: state.score });
  const roundPoints = points + roundBonus;
  events.push({ type: 'roundEnd', unusedBonus, perfect, roundPoints });

  state.log.push({ round: state.round, points, roundBonus, roundPoints, cascades: casc, groups: groupsN, tiles: tilesN, perfect, movesUsed });
  state.round++;
  state.movesLeft = state.moves;
  state.undoStack = [];
  if (isWon(state)) state.won = true;
  if ((state.won && !state.continueAfterWin) || state.round > state.rounds) state.over = true;
  return { events, points, roundBonus, perfect, unusedBonus, roundPoints };
}

// ---------------------------------------------------------------- mål og stjerner
export function goalProgress(state) {
  const st = state.stats;
  return (state.goals ?? state.level.goals ?? []).map(gl => {
    let have = 0;
    switch (gl.type) {
      case 'score': have = state.score; break;
      case 'rescue': have = gl.color == null ? st.removedByColor.reduce((a, b) => a + b, 0) : st.removedByColor[gl.color] ?? 0; break;
      case 'chain': have = st.chains; break;
      case 'square': have = st.squares; break;
      case 'special': have = st.specials; break;
      case 'wake': have = st.woken; break;
      case 'crate': have = st.crates; break;
    }
    return { ...gl, have, done: have >= gl.n };
  });
}
export function isWon(state) { return goalProgress(state).every(g => g.done); }
export function isOver(state) { return !!state.over; }
// 0 hvis ikke vunnet; vunnet gir minst 1, og 2/3 når poenggrensene s2/s3 er nådd
export function starsFor(state) {
  if (!isWon(state)) return 0;
  const s = state.stars ?? state.level.stars ?? [0, 0, 0];
  return Math.max(1, s.filter(x => state.score >= x).length);
}

// ---------------------------------------------------------------- «så nær»
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function roundFeatures(res) {
  const f = { points: res.points,   // treff- og spesialpoeng (bonus for ubrukte skyv teller ikke)
    chain: 1, casc: 0, sq: 0, specials: [] };
  for (const e of res.events) {
    if (e.type === 'cascade') f.casc = Math.max(f.casc, e.level);
    if (e.type === 'match') for (const gr of e.groups) { f.chain = Math.max(f.chain, gr.chain); f.sq = Math.max(f.sq, gr.sq); }
    if (e.type === 'specialCreated') f.specials.push(e.kind);
  }
  return f;
}

export function nearMiss(stateBeforeResolve) {
  const s0 = stateBeforeResolve;
  if (s0.over) return null;
  const base = roundFeatures(resolveRound(cloneState(s0)));
  let from = cloneState(s0);
  if (from.movesLeft <= 0) { if (!undo(from)) return null; }
  let best = null;
  for (const axis of ['row', 'col']) for (let i = 0; i < from.N; i++) {
    if (!canShift(from, axis, i)) continue;
    for (let st = -from.maxLen; st <= from.maxLen; st++) {
      if (!st) continue;
      if (!isDoorLine(from, axis, i) && Math.abs(st) * 2 > from.N && st < 0) continue;  // samme som et kortere skyv andre veien
      const t = cloneState(from);
      if (!applyShift(t, axis, i, st)) continue;
      const f = roundFeatures(resolveRound(t));
      if (!best || f.points > best.f.points) best = { f, shift: { axis, idx: i, steps: st } };
    }
  }
  if (!best) return null;
  const delta = best.f.points - base.points;
  if (delta < 40) return null;
  const order = ['circus', 'conductor', 'acrobat', 'bearer'];
  const newSpecial = order.find(k => best.f.specials.includes(k) && !base.specials.includes(k));
  let what;
  if (best.f.chain > base.chain && best.f.chain >= 2) what = `kjede ×${best.f.chain}`;
  else if (newSpecial) what = SPECIAL_NAMES[newSpecial];
  else if (best.f.casc > base.casc && best.f.casc >= 2) what = `kombo ×${best.f.casc}`;
  else if (best.f.sq > base.sq) what = `kvadrat ${best.f.sq}×${best.f.sq}`;
  const text = what ? `1 skyv unna ${what} (+${fmt(delta)})` : `1 skyv unna +${fmt(delta)} poeng`;
  return { text, delta, shift: best.shift };
}

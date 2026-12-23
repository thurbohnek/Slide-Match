// Skyv og match – motor. REN logikk, ingen DOM. Deterministisk: samme seed + samme skyv = samme resultat.
// Algoritmene for treff, kvadrater, kjeder og påfyll (nærmeste kant, ett steg om gangen) er hentet fra prototypen.
// Pass 3: sjeldne figurer (egen RNG-strøm `rareRng`), mestringsstatistikk, masteryDone, startSpecial (egen RNG-strøm).
// Hovedstrømmen (`rng`, `rngIncoming`) er urørt, så bane 1–42 spilles nøyaktig som før.
// Pass 4: snø (state.snow, lag per celle) og snømann (tile.snowman = treff igjen). Uten snø/snømenn er alt som før.
import { RARES, masteryFor, starTargets } from './levels.js';

export const SPECIAL_NAMES = { bearer: 'Lifter', conductor: 'Conductor', acrobat: 'Acrobat', circus: 'Circus', postman: 'Postman' };
const SPECIAL_PTS = 15;          // per brikke fjernet av en spesialeffekt (× kaskade)
const COMBO_PTS = 20;            // per brikke fjernet av en superkombo (× kaskade)
const UNUSED_PTS = 50;           // per ubrukte skyv
const PERFECT_PTS = 100;
const MAX_CASCADES = 60;
const FINALE_MAX = 10;           // Festparade: høyst så mange spesialer
const FINALE_PTS = 15;           // per brikke i Festparaden
const FINALE_BONUS = 60;         // per spesial i Festparaden

// Superkomboer: to spesialer som utløses sammen. Nøkkel = de to typene sortert alfabetisk.
// Pass 6: acrobat+circus heter «Flying Trapeze» og tar fem hele rader (før: samme navn og område som Cannon Parade).
// desc = én kort setning (Combo Book).
export const COMBOS = {
  'bearer+bearer': { name: 'Triple Lift', bonus: 150, desc: 'Clears three whole columns.' },
  'acrobat+acrobat': { name: 'Triple Flip', bonus: 150, desc: 'Clears three whole rows.' },
  'acrobat+bearer': { name: 'Star Cross', bonus: 200, desc: 'A big cross – a row, a column and everything around the middle.' },
  'bearer+circus': { name: 'Cannon Parade', bonus: 300, desc: 'Three rows and three columns at once. Mind the cannons!' },
  'acrobat+circus': { name: 'Flying Trapeze', bonus: 300, desc: 'Five whole rows swing away on the trapeze.' },
  'circus+circus': { name: 'Big Bang', bonus: 500, desc: 'A huge blast – nine by nine!' },
  'bearer+conductor': { name: 'Lifter Choir', bonus: 400, desc: 'Everyone in the Conductor’s colour turns into a Lifter – and they all go off.' },
  'acrobat+conductor': { name: 'Acrobat Orchestra', bonus: 400, desc: 'Everyone in the Conductor’s colour turns into an Acrobat – and they all go off.' },
  'circus+conductor': { name: 'Circus Orchestra', bonus: 450, desc: 'Everyone in the Conductor’s colour turns into a Circus – and they all go off.' },
  'conductor+conductor': { name: 'The Whole Town Dances', bonus: 800, desc: 'Every single figure on the board dances away.' },
  // pass 7: the Postman (P-shape of 5) – he rides to the most useful goal spot (postmanTarget) and drops his parcel there
  'bearer+postman': { name: 'Parcel Lift', bonus: 250, desc: 'The Postman delivers a Lifter to the goal spot – that whole column lifts away.' },
  'acrobat+postman': { name: 'Airmail', bonus: 250, desc: 'The Acrobat flings the parcel – the whole row at the goal spot flips away.' },
  'circus+postman': { name: 'Big Top Delivery', bonus: 350, desc: 'A whole circus tent is delivered – five by five around the goal spot.' },
  'postman+postman': { name: 'Double Delivery', bonus: 250, desc: 'Two Postmen, two parcels, the two most useful spots.' },
  'conductor+postman': { name: 'Post Office Rush', bonus: 400, desc: 'Three Postmen ride out at once – three deliveries to the most useful spots.' },
};
export const comboKey = (a, b) => [a, b].sort().join('+');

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

// ---------------------------------------------------------------- sjeldne figurer (album)
// Hvilke sjeldne figurer kan dukke opp på denne banen: aldri på opplæringsbaner; ellers de uten krav, de som hører
// til banens kapittel, og de som hører til en måltype banen har. Tour-stopp og dagens brett: alle uten kapittelkrav
// + de som passer målet (Tour: alle).
export const RARE_CHANCE = 0.008;      // per ny brikke i påfyllet (level.rareChance overstyrer)
export const RARE_MAX = 1;             // høyst så mange sjeldne per spill (level.rareMax overstyrer)
export function rarePoolFor(level) {
  if (!level || level.tutorial || level.noRares) return [];
  const goals = new Set((level.goals ?? []).map(g => (g.type === 'link' ? 'chain' : g.type)));
  return RARES.filter(r => {
    if (level.tour) return true;
    const chOk = Array.isArray(r.chapters) && r.chapters.includes(level.chapter);
    const goalOk = r.goal && goals.has(r.goal);
    if (!r.chapters?.length && !r.goal) return true;
    return chOk || goalOk;
  }).map(r => r.id);
}
const RARE_BY_ID = Object.fromEntries(RARES.map(r => [r.id, r]));
// Etter et påfyll: hver ny brikke (i rekkefølgen de kom inn) får en liten sjanse for å bli en sjelden figur. Trekker
// bare fra state.rareRng og endrer bare `tile.rare` – farge, plass og alt annet er som før.
function rollRares(state, spawned) {
  const pool = state.rarePool;
  if (!pool?.length || !state.rareRng || (state.rareSpawned | 0) >= state.rareMax) return;
  for (const row of state.grid) for (const t of row) if (t?.rare) return;         // høyst én på brettet
  for (const { t, sp } of spawned) {
    if (unmatchable(t) || t.umbrella || t.stubborn || t.kind !== 'normal') continue;
    if (state.rareRng.next() >= state.rareChance) continue;
    const same = pool.filter(id => RARE_BY_ID[id]?.color === t.color);
    const list = same.length ? same : pool;
    const id = list[state.rareRng.int(list.length)];
    t.rare = id; if (sp?.tile) sp.tile.rare = id;
    state.rareSpawned = (state.rareSpawned | 0) + 1;
    return;
  }
}

// Brikker som aldri er med i treff: sovende, kasser, vakter (guard), reisende (home) og snømenn
// pass 7: også Pip (tile.pip – the Mischief Kid) står utenfor treffene
const unmatchable = t => !!(t.sleep || t.crate || t.guard || t.home || t.snowman || t.pip);
// Fargegrid for treff: tomme, void, sovende, kasser, vakter og reisende er «hull» (kan ikke være med i treff)
function matchColors(g) {
  return g.map(row => row.map(t => {
    if (t == null) return null;
    if (typeof t === 'number') return t;
    if (unmatchable(t)) return null;
    return t.color ?? null;
  }));
}

// ---------------------------------------------------------------- void-celler (brettformer)
// state.void[r][c] === true: ingen celle der (grid er null). Linjer behandler sine ikke-void-celler som en ring.
export const isVoid = (state, r, c) => !!state.void?.[r]?.[c];
const hasVoid = state => !!state.hasVoid;
// cellene i en linje som ikke er void, i rekkefølge
function lineCellsLive(state, axis, idx) {
  const out = [];
  for (let i = 0; i < state.N; i++) {
    const rc = axis === 'row' ? [idx, i] : [i, idx];
    if (!isVoid(state, rc[0], rc[1])) out.push(rc);
  }
  return out;
}
export const lineLength = (state, axis, idx) => (hasVoid(state) ? lineCellsLive(state, axis, idx).length : state.N);
// nederste ikke-void rad i kolonne c (der reisende går hjem), -1 hvis hele kolonnen er void
function bottomRow(state, c) {
  for (let r = state.N - 1; r >= 0; r--) if (!isVoid(state, r, c)) return r;
  return -1;
}
// er det et tomt (ikke-void) felt på brettet?
function hasHole(state) {
  const g = state.grid;
  for (let r = 0; r < state.N; r++) for (let c = 0; c < state.N; c++) if (!g[r][c] && !isVoid(state, r, c)) return true;
  return false;
}
// fjern-hendelse + maling av cellene (paint-målet) rett etter
function pushRemove(state, events, cells, tileIds, reason) {
  events.push({ type: 'remove', cells: cells.map(x => x.slice()), tileIds, reason });
  // sjeldne figurer som reddes: {type:'rare'} rett etter remove (de havner i albumet)
  for (const [r, c] of cells) {
    const t = state.grid[r]?.[c];
    if (t?.rare) { (state.stats.rares ||= []).push(t.rare); events.push({ type: 'rare', tileId: t.id, rare: t.rare }); }
  }
  markCells(state, events, cells);
}
// maling + snø + «de siste få»-skvetten (pass 6) for celler som tømmes
function markCells(state, events, cells) {
  paintCells(state, events, cells);
  snowCells(state, events, cells);
  splash(state, events, cells);
}
// ---- pass 6: «de siste få» (last few). Når det mangler ≤ LAST_FEW celler (eller ≤ 10 %) av et paint-/snow-mål,
// rydder en fjerning også nabocellene (4-nabo) som mangler: {type:'splash', goal, cells, from} og så de vanlige
// {type:'paint'|'snow', splash:true}-hendelsene (HUD teller dem som før). state.lastFew viser cellene som glitrer.
export const LAST_FEW = 3, LAST_FEW_FRAC = 0.1;
function fewLeft(state, type) {
  if (state.level?.noLastFew) return 0;
  const g = state.goals?.find(x => x.type === type); if (!g || !(g.n > 0)) return 0;
  const have = type === 'paint' ? state.stats.painted | 0 : state.stats.snow | 0, left = g.n - have;
  return left > 0 && (left <= LAST_FEW || left <= g.n * LAST_FEW_FRAC) ? left : 0;
}
function splash(state, events, cells) {
  const P = state.paint && fewLeft(state, 'paint') ? state.paint : null, W = state.snow && fewLeft(state, 'snow') ? state.snow : null;
  if (!P && !W) return;
  const N = state.N, hp = [], hw = [], fp = [], fw = [], seen = new Set();
  for (const [r, c] of cells) for (const [dr, dc] of DIRS4) {
    const rr = r + dr, cc = c + dc, k = rr * N + cc;
    if (!inside(N, rr, cc) || isVoid(state, rr, cc) || seen.has(k)) continue;
    if (P && !P[rr][cc]) { seen.add(k); hp.push([rr, cc]); fp.push([r, c]); }
    else if (W && W[rr][cc] > 0) { seen.add(k); hw.push([rr, cc]); fw.push([r, c]); }
  }
  if (hp.length) {
    events.push({ type: 'splash', goal: 'paint', cells: hp, from: fp });
    for (const [r, c] of hp) P[r][c] = true;
    state.stats.painted += hp.length; state.stats.splashed = (state.stats.splashed | 0) + hp.length;
    events.push({ type: 'paint', cells: hp.map(x => x.slice()), splash: true });
  }
  if (hw.length) {
    events.push({ type: 'splash', goal: 'snow', cells: hw, from: fw });
    for (const [r, c] of hw) { state.stats.snowLayers = (state.stats.snowLayers | 0) + W[r][c]; W[r][c] = 0; }
    state.stats.snow = (state.stats.snow | 0) + hw.length; state.stats.splashed = (state.stats.splashed | 0) + hw.length;
    events.push({ type: 'snow', cells: hw.map(([r, c]) => [r, c, 0]), splash: true });
  }
}
// -> [[r, c, 'paint'|'snow'|'home']] – cellene som mangler når «de siste få» gjelder (paint/snow), og reisende når det
// mangler ≤ 2 hjemkomster (B1 peker på kolonnen deres). Tom liste ellers. Lagres også som state.lastFew.
export function lastFewCells(state) {
  const out = [];
  if (!state?.grid) return out;
  const N = state.N;
  if (state.paint && fewLeft(state, 'paint')) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!state.paint[r][c] && !isVoid(state, r, c)) out.push([r, c, 'paint']);
  if (state.snow && fewLeft(state, 'snow')) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (state.snow[r][c] > 0) out.push([r, c, 'snow']);
  const hg = state.level?.noLastFew ? null : state.goals?.find(x => x.type === 'home');
  if (hg && hg.n - (state.stats.home | 0) > 0 && hg.n - (state.stats.home | 0) <= 2)
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (state.grid[r][c]?.home) out.push([r, c, 'home']);
  return out;
}
const refreshFew = state => { state.lastFew = lastFewCells(state); state.eager = eagerTiles(state); };
// snø: en figur som fjernes fra en snødekt celle, tar ett lag der. {type:'snow', cells:[[r,c,lagIgjen]…]}
// stats.snow = celler som er helt ryddet (lag 0), stats.snowLayers = lag ryddet i alt.
function snowCells(state, events, cells) {
  const W = state.snow; if (!W) return;
  const out = [];
  for (const [r, c] of cells) {
    if (!(W[r]?.[c] > 0)) continue;
    const left = --W[r][c];
    out.push([r, c, left]);
    state.stats.snowLayers = (state.stats.snowLayers | 0) + 1;
    if (!left) state.stats.snow = (state.stats.snow | 0) + 1;
  }
  if (out.length) events.push({ type: 'snow', cells: out });
}
function paintCells(state, events, cells) {
  const P = state.paint; if (!P) return;
  const fresh = [];
  for (const [r, c] of cells) if (!P[r][c] && !isVoid(state, r, c)) { P[r][c] = true; fresh.push([r, c]); }
  if (fresh.length) { state.stats.painted += fresh.length; events.push({ type: 'paint', cells: fresh }); }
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
    // pass 6: L-, T- eller +-form – en vannrett og en loddrett rekke på 3+ i gruppen som deler en celle (Circus)
    let cross = null;
    if (cells.length >= 5) {
      const mine = runs.filter(u => key.has(u.r * N + u.c));
      for (const h of mine) {
        if (h.h !== 1) continue;
        for (const v of mine) if (v.w === 1 && v.c >= h.c && v.c < h.c + h.w && h.r >= v.r && h.r < v.r + v.h) { cross = [h.r, v.c]; break; }
        if (cross) break;
      }
    }
    const gr = { color: col, cells, sq, maxRun, chain };
    if (cross) gr.cross = cross;
    groups.push(gr);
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
const MODS = { z: 'sleep', s: 'stubborn', k: 'crate', u: 'umbrella', g: 'guard', h: 'home', m: 'snowman', p: 'pip', B: 'bearer', D: 'conductor', A: 'acrobat', C: 'circus', P: 'postman' };
const FLAG_MODS = new Set(['sleep', 'stubborn', 'crate', 'umbrella', 'guard', 'home', 'pip']);
export const SNOWMAN_HITS = 2;
export const PIP_HITS = 2;        // pass 7: Pip er fanget etter to treff inntil (eller i et spesialområde)
const VOID = { void: true };

// Token: fargesiffer + valgfri modifikator ("2", "1z", "3h"); bare modifikator ("u", "g", "h") = tilfeldig farge;
// "." = tilfeldig brikke; "#" = void (ingen celle).
function parseToken(tok, C) {
  if (tok === '.' || tok === '' || tok == null) return null;
  if (tok === '#') return VOID;
  const m = /^([0-9]?)([zskugBDAChmpP]?)$/.exec(tok);
  if (!m || !tok) throw new Error(`Invalid layout token "${tok}"`);
  const color = m[1] === '' ? null : +m[1];
  if (color != null && color >= C) throw new Error(`Layout color ${color} does not exist (C=${C})`);
  const t = { color, kind: 'normal' };
  const mod = MODS[m[2]];
  if (FLAG_MODS.has(mod)) { t[mod] = true; if (mod === 'pip') t.pipHits = 0; }
  else if (mod === 'snowman') t.snowman = SNOWMAN_HITS;
  else if (mod) { if (color == null) throw new Error(`Special "${tok}" needs a color`); t.kind = mod; }
  return t;
}

// Snø-suffiks på et token: "2*" = ett lag, ".**" / "**" = to lag. -> [token uten snø, lag]
function splitSnow(tok) {
  const m = /^(.*?)(\*{1,2})$/.exec(String(tok ?? ''));
  if (!m) return [tok, 0];
  if (m[1] === '#') throw new Error(`Snow on a void cell "${tok}"`);
  return [m[1] === '' ? '.' : m[1], m[2].length];
}
// Målene slik spillet bruker dem: paint med n:'all' blir antall spillbare celler; snow med n:'all' antall snødekte
// celler; snowman med n:'all' antall snømenn i layouten.
export function resolveGoals(level) {
  const N = level.N | 0;
  let cells = N * N, snowy = 0, men = 0, pips = 0, umbs = 0;
  if (level.layout) {
    cells = 0;
    for (const row of level.layout) for (const tok of String(row).trim().split(/\s+/)) {
      if (tok !== '#') cells++;
      if (/\*$/.test(tok)) snowy++;
      if (/^[0-9]?m\**$/.test(tok)) men++;
      if (/^[0-9]?p\**$/.test(tok)) pips++;
      if (/^[0-9]?u\**$/.test(tok)) umbs++;
    }
  }
  return (level.goals ?? []).map(g => {
    if (g.n !== 'all') return { ...g };
    if (g.type === 'paint') return { ...g, n: cells };
    if (g.type === 'snow') return { ...g, n: snowy };
    if (g.type === 'snowman') return { ...g, n: men };
    if (g.type === 'pip') return { ...g, n: pips };          // pass 7: «Catch Pip»
    if (g.type === 'umbrella') return { ...g, n: umbs };
    return { ...g };
  });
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
    stats: { removedByColor: Array(C).fill(0), chains: 0, squares: 0, specials: 0, woken: 0, crates: 0, combos: 0,
      painted: 0, home: 0, guards: 0, umbrellas: 0,
      // pass 3 (mestring/album): angre, hjelpemidler, perfekte runder, lengste kjede, beste runde, sjeldne reddet
      rares: [], undos: 0, boostersUsed: 0, perfectRounds: 0, maxChain: 0, bestRoundRescue: 0, maxSquaresRound: 0,
      made: { bearer: 0, acrobat: 0, conductor: 0, circus: 0 }, linked: 0 },
    doors: { rows: new Set(level.doors?.rows ?? []), cols: new Set(level.doors?.cols ?? []) },
    goals: resolveGoals(level),
    void: Array.from({ length: N }, () => Array(N).fill(false)), hasVoid: false,
    paint: null, bank: 0, bankMax: Math.max(0, level.bank | 0), bankStart: 0,
    stars: level.stars ?? [0, 0, 0],
    continueAfterWin: !!opts.continueAfterWin,
    over: false, won: false, log: [], nextId: 1, extraMoves: 0,
  };
  // Layout: faste brikker først, så trekkes resten fra RNG uten å lage treff
  const lay = level.layout;
  if (lay && lay.length !== N) throw new Error(`layout must have ${N} rows`);
  const g = state.grid;
  let snow = null;
  for (let r = 0; r < N; r++) {
    const toks = lay ? String(lay[r]).trim().split(/\s+/) : [];
    if (lay && toks.length !== N) throw new Error(`layout row ${r} must have ${N} tokens`);
    g.push([]);
    for (let c = 0; c < N; c++) {
      const [tok, layers] = lay ? splitSnow(toks[c]) : ['.', 0];
      if (layers) { snow ||= Array.from({ length: N }, () => Array(N).fill(0)); snow[r][c] = layers; }
      const t = lay ? parseToken(tok, C) : null;
      if (t === VOID) { state.void[r][c] = true; state.hasVoid = true; g[r].push(null); continue; }
      g[r].push(t ? { id: 0, ...t } : null);
    }
  }
  const cg = matchColors(g);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (state.void[r][c]) continue;
    const fixed = g[r][c];
    if (fixed && fixed.color != null) continue;
    let col = -1;
    for (let tries = 0; tries < 24; tries++) { const v = state.rng.int(C); if (!makesMatch(cg, N, r, c, v)) { col = v; break; } }
    if (col < 0) { for (let v = 0; v < C; v++) if (!makesMatch(cg, N, r, c, v)) { col = v; break; } }
    if (col < 0) col = state.rng.int(C);
    if (fixed) { fixed.color = col; if (!unmatchable(fixed)) cg[r][c] = col; }
    else { g[r][c] = { id: 0, color: col, kind: 'normal' }; cg[r][c] = col; }
  }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c]) g[r][c].id = state.nextId++;
  if (state.goals.some(gl => gl.type === 'paint')) state.paint = Array.from({ length: N }, () => Array(N).fill(false));
  // snø (pass 4): state.snow = N×N lag (0 = ingen), null uten snø; snowInit = lagene ved start (endres aldri)
  state.snow = snow; state.snowInit = snow ? snow.map(row => row.slice()) : null;
  if (snow || g.some(row => row.some(t => t?.snowman))) { state.stats.snow = 0; state.stats.snowLayers = 0; state.stats.snowmen = 0; state.stats.snowmanHits = 0; }
  // reisende som kan komme inn med påfyllet: level.travellers = {max: høyst så mange på brettet, total: i alt}
  if (level.travellers) {
    const onBoard = g.flat().filter(t => t?.home).length;
    state.travellers = { max: Math.max(1, level.travellers.max | 0), left: Math.max(0, (level.travellers.total | 0) - onBoard) };
  }
  state.movesLeft = state.moves;
  refreshFew(state);
  // sjeldne figurer: egen RNG-strøm (hovedstrømmen er urørt)
  state.rarePool = rarePoolFor(level);
  state.rareChance = level.rareChance ?? RARE_CHANCE;
  state.rareMax = level.rareMax ?? RARE_MAX;
  state.rareSpawned = 0;
  state.rareRng = createRng(seedToInt(`${base}:rare`));
  // Pass 5: nytt forsøk (Again/Restart) = samme startbrett, men nytt påfyll (rng), nye brikker gjennom dørene og nye
  // sjeldne. attempt 0 (standard) er nøyaktig som før, så frø/fingeravtrykk for første forsøk er urørt.
  const attempt = Math.max(0, Math.floor(+opts.attempt) || 0);
  state.attempt = attempt;
  if (attempt > 0) {
    state.rng = createRng(seedToInt(`${base}:refill:${attempt}`));
    state.rngIncoming = createRng(seedToInt(`${base}:door:${attempt}`));
    state.rareRng = createRng(seedToInt(`${base}:rare:${attempt}`));
  }
  // forhånds-spesial: én vanlig brikke blir en spesial. opts.startSpecial er
  //  * 'bearer'|'acrobat'|'conductor' (vinnerrekka): cellen velges med egen RNG-strøm; ikke på `noStreakBonus`-baner;
  //  * {kind, r, c} (pass 6 «Bring a buddy»): på cellen spilleren valgte (ugyldig celle: egen RNG-strøm `:buddy`);
  //  * {kind, help: true} (pass 8): gratis hjelp etter tre tap (store.helpFor), også på leksjonsbaner; egen strøm `:help`;
  //  * en liste med flere. state.startSpecial = den første, state.startSpecials = alle [{kind, tileId, r, c, buddy?}].
  const reqs = (Array.isArray(opts.startSpecial) ? opts.startSpecial : [opts.startSpecial]).filter(Boolean);
  if (reqs.length && !level.noSpecials && !level.daily && !level.tutorial) {
    const placed = [];
    for (const q of reqs) {
      const help = typeof q === 'object' && !!q.help, buddy = typeof q === 'object' && !help;
      let sk = typeof q === 'object' ? q.kind : q;
      if (!START_SPECIALS.includes(sk) || (!buddy && !help && level.noStreakBonus)) continue;
      // pass 8: gratis spesialer følger banens `specials`; en betalt kompis (buddy) blir alltid den spilleren valgte
      if (!buddy && !allowsSpecial(level, sk)) sk = ['acrobat', 'bearer'].find(k => allowsSpecial(level, k));
      if (!sk) continue;
      const cands = buddyCells(state);
      if (!cands.length) break;
      let at = buddy && cands.find(([r, c]) => r === q.r && c === q.c);
      if (!at) at = cands[createRng(seedToInt(buddy ? `${base}:buddy` : help ? `${base}:help` : `${base}:start`)).int(cands.length)];
      const [r, c] = at;
      g[r][c].kind = sk;
      placed.push({ kind: sk, tileId: g[r][c].id, r, c, ...(buddy ? { buddy: true } : {}), ...(help ? { help: true } : {}) });
    }
    if (placed.length) { state.startSpecial = { ...placed[0] }; state.startSpecials = placed; }
  }
  // pass 7: Pip the Mischief Kid – egen RNG-strøm (hovedstrømmene er urørt); retningen for neste bytte er kjent på forhånd
  if (g.some(row => row.some(t => t?.pip))) {
    state.stats.pips = 0; state.stats.pipHits = 0;
    state.pipRng = createRng(seedToInt(`${base}:pip:${attempt}`));
    state.pipNext = [];
    drawPipDirs(state);
  }
  // pass 7: «lucky board» – sjelden, gratis overraskelse ved start (egen RNG, aldri første forsøk, krone, opplæring)
  applyLucky(state, opts, base, attempt);
  refreshFew(state);
  return state;
}

// ---------------------------------------------------------------- pass 7: Pip the Mischief Kid
// Pip (tile.pip = true, tile.pipHits = 0..PIP_HITS) er med i ingen treff. Ved rundeslutt bytter han plass med en nabo i
// retningen state.pipNext viser (eller neste lovlige med klokka: opp, høyre, ned, venstre) – aldri med kasse, vakt,
// reisende, snømann, en annen Pip eller void, og aldri så det blir et treff. Fjerning inntil ham (eller et spesialområde /
// hammer over ham) = ett treff per steg; ved PIP_HITS er han fanget: {type:'pipCaught'} og han går til byen.
export const PIP_DIRS = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };
const PIP_ORDER = ['up', 'right', 'down', 'left'];
function pipsOn(state) {
  const out = [];
  for (let r = 0; r < state.N; r++) for (let c = 0; c < state.N; c++) if (state.grid[r][c]?.pip) out.push([r, c, state.grid[r][c]]);
  return out;
}
function drawPipDirs(state, redraw = false) {
  const prev = new Map((state.pipNext ?? []).map(p => [p.tileId, p]));
  state.pipNext = pipsOn(state).map(([, , t]) => {
    const old = prev.get(t.id);
    const dir = old && !redraw ? old.dir : PIP_ORDER[state.pipRng.int(4)];
    return { tileId: t.id, dir, dr: PIP_DIRS[dir][0], dc: PIP_DIRS[dir][1] };
  });
}
// Kan Pip på (r,c) bytte med naboen i retning dir? -> [r2, c2] | null
function pipSwapTo(state, r, c, dir) {
  const N = state.N, g = state.grid, [dr, dc] = PIP_DIRS[dir], rr = r + dr, cc = c + dc;
  if (!inside(N, rr, cc) || isVoid(state, rr, cc)) return null;
  const o = g[rr][cc];
  if (!o || o.crate || o.guard || o.home || o.snowman || o.pip || o.blind) return null;
  if (!unmatchable(o)) {
    const cg = matchColors(g); cg[rr][cc] = null; cg[r][c] = null;
    if (makesMatch(cg, N, r, c, o.color)) return null;
  }
  return [rr, cc];
}
// -> [{tileId, r, c, dir, to:[r2,c2]|null}] – hvor hver Pip hopper ved rundeslutt, på brettet slik det står nå (også midt i et dra)
export function pipTargets(state) {
  if (!state?.pipNext?.length) return [];
  const want = new Map(state.pipNext.map(p => [p.tileId, p.dir]));
  return pipsOn(state).map(([r, c, t]) => {
    const d0 = want.get(t.id) ?? 'up', i0 = PIP_ORDER.indexOf(d0);
    for (let k = 0; k < 4; k++) { const dir = PIP_ORDER[(i0 + k) % 4], to = pipSwapTo(state, r, c, dir); if (to) return { tileId: t.id, r, c, dir, to }; }
    return { tileId: t.id, r, c, dir: d0, to: null };
  });
}
function pipRoundEnd(state, events) {
  if (!state.pipRng || state.blind) return;
  for (const p of pipTargets(state)) {
    if (!p.to) continue;
    const g = state.grid, [r2, c2] = p.to, o = g[r2][c2];
    g[r2][c2] = g[p.r][p.c]; g[p.r][p.c] = o;
    events.push({ type: 'pipSwap', from: [p.r, p.c], to: [r2, c2], tileIds: [p.tileId, o.id], dir: p.dir });
  }
  drawPipDirs(state, true);
}

// ---------------------------------------------------------------- pass 7: lucky board
// ≈ 1 av LUCKY_ONE_IN forsøk (egen hash av frø+forsøk) starter med en liten gave. Aldri første forsøk (attempt 0),
// krone-/opplærings-/dagens brett eller `level.noLucky`. opts.lucky: false = av; en id ('rainbow'|'sleepover'|'bakery') =
// tving (tester/debug). state.lucky = {id, name, by, text, tileId?, row?}.
export const LUCKY_ONE_IN = 40;
export const LUCKY = {
  rainbow: { name: 'Rainbow row!', by: 'Mayor Puff', text: 'A whole row lined up in rainbow colours – holding hands already!' },
  sleepover: { name: 'Sleepover!', by: 'Granny Knit', text: 'Pyjama party: wake one sleeper and they ALL wake up.' },
  bakery: { name: 'Bakery delivery!', by: 'Baker Bun', text: 'Baker Bun dropped off a Lifter, still warm.' },
};
export function luckyEligible(level, attempt = 0) {
  return !!level && attempt > 0 && !level.hard && !level.tutorial && !level.daily && !level.noLucky && !level.festival;
}
function applyLucky(state, opts, base, attempt) {
  const level = state.level;
  if (opts.lucky === false || level.daily || level.tutorial) return;
  const forced = typeof opts.lucky === 'string' && LUCKY[opts.lucky] ? opts.lucky : null;
  const rng = createRng(seedToInt(`${base}:lucky:${attempt}`));
  if (!forced && (!luckyEligible(level, attempt) || rng.next() >= 1 / LUCKY_ONE_IN)) return;
  const N = state.N, g = state.grid;
  const plain = t => t && t.kind === 'normal' && !unmatchable(t) && !t.stubborn && !t.umbrella && !t.rare;
  const rows = [];
  if (N >= 6 && state.C >= 2) for (let r = 0; r < N; r++) if (g[r].every((t, c) => !isVoid(state, r, c) && plain(t))) rows.push(r);
  const sleepers = g.flat().some(t => t?.sleep);
  const cands = buddyCells(state);
  const ok = { rainbow: rows.length > 0, sleepover: sleepers, bakery: !level.noSpecials && cands.length > 0 };
  const list = Object.keys(LUCKY).filter(k => ok[k]);
  const id = forced ? (ok[forced] ? forced : null) : list.length ? list[rng.int(list.length)] : null;
  if (!id) return;
  const L = LUCKY[id];
  state.lucky = { id, name: L.name, by: L.by, text: L.text };
  if (id === 'rainbow') {
    // en rad med rekker på 3–4 i ulike farger ende mot ende (de holder hender = en kjede når runden kjøres)
    const r = rows[rng.int(rows.length)], lens = N === 6 ? [3, 3] : N === 7 ? [3, 4] : [4, 4];
    const cols = []; const pool = Array.from({ length: state.C }, (_, i) => i);
    for (let i = 0; i < lens.length; i++) cols.push(pool.splice(rng.int(pool.length), 1)[0]);
    let c = 0; lens.forEach((n, i) => { for (let k = 0; k < n; k++) g[r][c++].color = cols[i]; });
    state.lucky.row = r;
  } else if (id === 'bakery') {
    const [r, c] = cands[rng.int(cands.length)];
    g[r][c].kind = 'bearer'; state.lucky.tileId = g[r][c].id; state.lucky.r = r; state.lucky.c = c;
  }
}
export const START_SPECIALS = ['bearer', 'acrobat', 'conductor'];
// Celler der en forhånds-spesial kan stå (vanlige figurer uten hindring, ikke sta/paraply). -> [[r, c]]
export function buddyCells(state) {
  const out = [], g = state?.grid; if (!g) return out;
  for (let r = 0; r < state.N; r++) for (let c = 0; c < state.N; c++) { const t = g[r][c]; if (t && t.kind === 'normal' && !unmatchable(t) && !t.stubborn && !t.umbrella) out.push([r, c]); }
  return out;
}

export function cloneState(state) {
  return {
    ...state,
    grid: copyGrid(state.grid),
    rng: rngFromState(state.rng.s),
    rngIncoming: rngFromState(state.rngIncoming.s),
    rareRng: state.rareRng ? rngFromState(state.rareRng.s) : state.rareRng,
    undoStack: state.undoStack.map(u => (u.snap ? { ...u } : { ...u, grid: copyGrid(u.grid) })),   // snap: brukes bare én gang (erstattes, endres aldri)
    stats: { ...state.stats, removedByColor: state.stats.removedByColor.slice(), rares: (state.stats.rares ?? []).slice(),
      made: { ...(state.stats.made ?? {}) },
      ...(state.stats.axes ? { axes: { ...state.stats.axes } } : {}), ...(state.stats.roundBest ? { roundBest: { ...state.stats.roundBest } } : {}),
      ...(state.stats.boosterKinds ? { boosterKinds: { ...state.stats.boosterKinds } } : {}),
      ...(state.stats.combosSeen ? { combosSeen: { ...state.stats.combosSeen } } : {}) },
    doors: { rows: new Set(state.doors.rows), cols: new Set(state.doors.cols) },
    goals: state.goals.map(g => ({ ...g })),
    log: state.log.map(l => ({ ...l })),
    void: state.void ? state.void.map(row => row.slice()) : state.void,
    paint: state.paint ? state.paint.map(row => row.slice()) : null,
    snow: state.snow ? state.snow.map(row => row.slice()) : state.snow,
    travellers: state.travellers ? { ...state.travellers } : state.travellers,
    ...(state.lastFew ? { lastFew: state.lastFew.map(x => x.slice()) } : {}),
    ...(state.startSpecials ? { startSpecials: state.startSpecials.map(x => ({ ...x })) } : {}),
    ...(state.pipRng ? { pipRng: rngFromState(state.pipRng.s), pipNext: (state.pipNext ?? []).map(x => ({ ...x })) } : {}),
    ...(state.lucky ? { lucky: { ...state.lucky } } : {}),
    ...(state.eager ? { eager: state.eager.map(x => ({ ...x })) } : {}),
    ...(state.hintSaid ? { hintSaid: { ...state.hintSaid } } : {}),
  };
}

// ---------------------------------------------------------------- skyv
const lineCells = (N, axis, idx) => Array.from({ length: N }, (_, i) => (axis === 'row' ? [idx, i] : [i, idx]));
export const isDoorLine = (state, axis, idx) => (axis === 'row' ? state.doors.rows : state.doors.cols).has(idx);

// Kasse låser rad og kolonne; vakt (guard) låser bare raden sin.
export function isLocked(state, axis, idx) {
  return lineCells(state.N, axis, idx).some(([r, c]) => { const t = state.grid[r][c]; return t && (t.crate || (t.guard && axis === 'row')); });
}

export function canShift(state, axis, idx) {
  if (state.over || state.movesLeft <= 0) return false;
  if ((axis !== 'row' && axis !== 'col') || !Number.isInteger(idx) || idx < 0 || idx >= state.N) return false;
  if (hasVoid(state) && lineLength(state, axis, idx) < 2) return false;
  return !isLocked(state, axis, idx);
}

// Brikker som kommer inn gjennom døra, i rekkefølgen de går inn (incoming[0] går inn først og havner lengst inne).
// Trekker fra en kopi av rngIncoming, så applyShift gir nøyaktig de samme (også samme id).
export function peekIncoming(state, axis, idx, steps) {
  if (!isDoorLine(state, axis, idx) || !steps) return [];
  const rng = rngFromState(state.rngIncoming.s);
  const n = Math.min(Math.abs(steps), lineLength(state, axis, idx)), out = [];
  for (let k = 0; k < n; k++) out.push({ id: state.nextId + k, color: rng.int(state.C), kind: 'normal' });
  return out;
}

// Pass 9: et mål skal aldri kunne bli umulig fordi en brikke det trenger, skyves ut en dør («Wake 4» med fire sovende
// igjen, og én går ut). Slike brikker kommer inn igjen gjennom døra i den andre enden, i stedet for den nye figuren der.
// Har brettet flere enn målet trenger, går de overflødige ut som før. RNG og id-er brukes nøyaktig som før.
// exits = brikkene i rekkefølgen de går ut. -> [bool] (true = kommer tilbake)
const DOOR_FLAG = { wake: 'sleep', crate: 'crate', guard: 'guard', snowman: 'snowman', pip: 'pip', umbrella: 'umbrella' };
function doorReturns(state, exits) {
  const out = exits.map(() => false);
  if (!exits.some(t => t && (unmatchable(t) || t.umbrella))) return out;
  for (const gl of goalProgress(state)) {
    const f = DOOR_FLAG[gl.type]; if (!f || gl.done) continue;
    let spare = -(gl.n - gl.have);
    for (const row of state.grid) for (const t of row) if (t?.[f]) spare++;
    exits.forEach((t, k) => { if (t?.[f]) { if (spare > 0) spare--; else out[k] = true; } });
  }
  return out;
}

// Linjen er cellene som ikke er void, i rekkefølge (en ring uten dører); brikker hopper over void-celler.
function computeShift(state, axis, idx, steps, incoming) {
  const g = state.grid.map(row => row.slice());
  const cells = hasVoid(state) ? lineCellsLive(state, axis, idx) : lineCells(state.N, axis, idx);
  const N = cells.length, line = cells.map(([r, c]) => state.grid[r][c]);
  const res = { grid: g, incoming: [], outgoing: [], incomingTo: [], outgoingFrom: [], returned: [] };
  if (!isDoorLine(state, axis, idx)) {
    for (let i = 0; i < N; i++) { const j = (((i + steps) % N) + N) % N; const [r, c] = cells[j]; g[r][c] = line[i]; }
    return res;
  }
  const s = Math.max(-N, Math.min(N, steps)), n = Math.abs(s), next = Array(N).fill(null);
  const back = doorReturns(state, Array.from({ length: n }, (_, k) => line[s > 0 ? N - 1 - k : k]));
  for (let i = 0; i < N; i++) {
    const j = i + s;
    if (j < 0 || j >= N) { if (!back[s > 0 ? N - 1 - i : i]) { res.outgoing.push(line[i]); res.outgoingFrom.push(cells[i]); } }
    else next[j] = line[i];
  }
  for (let k = 0; k < n; k++) {
    const pos = s > 0 ? n - 1 - k : N - n + k;      // første inn havner lengst inne
    if (back[k]) { next[pos] = line[s > 0 ? N - 1 - k : k]; res.returned.push(next[pos]); continue; }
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
  if (hasVoid(state) && !isDoorLine(state, axis, idx) && steps % lineLength(state, axis, idx) === 0) return false;  // hele runden rundt
  const st = state.stats;
  state.undoStack.push({ grid: copyGrid(state.grid), movesLeft: state.movesLeft, extraMoves: state.extraMoves | 0, rngIncoming: state.rngIncoming.s, nextId: state.nextId, shift: { axis, idx, steps },
    doorOut: st.doorOut | 0, axes: { ...(st.axes ?? {}) } });
  let incoming = [];
  if (isDoorLine(state, axis, idx)) {
    for (let k = 0; k < Math.abs(steps); k++) incoming.push(newTile(state, state.rngIncoming.int(state.C)));
  }
  const res = computeShift(state, axis, idx, steps, incoming);
  state.grid = res.grid;
  state.movesLeft--;
  if (res.returned.length) state.undoStack[state.undoStack.length - 1].returned = res.returned.map(t => t.id);
  // mestring (pass 5): figurer ut gjennom dørene, og hvilke akser spilleren skyver
  st.doorOut = (st.doorOut | 0) + res.outgoing.filter(Boolean).length;
  st.axes = { ...(st.axes ?? {}), [axis]: ((st.axes ?? {})[axis] | 0) + 1 };
  return true;
}

// opts.count === false: intern angring (ikke spillerens) – teller ikke mot «Win without Undo».
// Pass 7: `level.noUndo` (Tour-vri «No Undo, +1 slide»): spilleren kan ikke angre (canUndo false); interne angringer
// (opts.count === false, f.eks. board.js som rydder et dobbelt skyv) går fortsatt.
export const canUndo = state => !!state && !state.over && !state.level?.noUndo && (state.undoStack?.length | 0) > 0;
export function undo(state, opts) {
  if (state.over) return false;
  if (state.level?.noUndo && opts?.count !== false) return false;
  const u = state.undoStack.pop();
  if (!u) return false;
  if (u.snap) {
    // hjelpemiddel med opts.undoable (pass 5): hele tilstanden før hammeren/stokkingen kommer tilbake (poeng, mål, RNG)
    const undos = state.stats.undos | 0;
    // pass 8: «+1 Slide» brukt etter hjelpemiddelet er betalt og blir stående (skyvene og tellingen)
    const added = Math.max(0, (state.extraMoves | 0) - (u.snap.extraMoves | 0));
    for (const k of Object.keys(u.snap)) state[k] = u.snap[k];
    if (added) { state.extraMoves = (state.extraMoves | 0) + added; state.movesLeft += added; for (let i = 0; i < added; i++) noteBooster(state, 'plus'); }
    if (opts?.count !== false) state.stats.undos = undos + 1;
    state.lastUndo = { kind: u.booster };
    return true;
  }
  state.lastUndo = { kind: 'slide' };
  if (u.doorOut != null) { state.stats.doorOut = u.doorOut; state.stats.axes = { ...u.axes }; }
  state.grid = u.grid; state.movesLeft = u.movesLeft + Math.max(0, (state.extraMoves | 0) - (u.extraMoves ?? (state.extraMoves | 0))); state.rngIncoming.s = u.rngIncoming; state.nextId = u.nextId;
  if (opts?.count !== false) state.stats.undos = (state.stats.undos | 0) + 1;
  return true;
}

// ---------------------------------------------------------------- påfyll (prototypens «nærmeste kant»)
// Hvert tomrom fylles fra nærmeste ytterkant. Alt mellom kanten og tomrommet dyttes én rute inn per steg, og en ny
// brikke kommer inn fra kanten. Likt: ovenfra, nedenfra, venstre, høyre. Kasser dyttes helst ikke (andre kanter velges).
// Rolig påfyll (tempo): fra kaskade CALM_FROM trekkes NYE brikker slik at de ikke gir treff av seg selv der de kommer
// inn (første farge fra RNG, ellers neste farge som ikke gir treff – deterministisk, ett RNG-trekk per brikke).
// Brikker som dyttes inn av påfyllet kan fortsatt lage treff, så kaskader skjer – men sjeldnere, og spillerens egne
// skyv betyr mest. CALM_FROM = 1: også påfyllet etter første treff-steg er rolig.
export const CALM_FROM = 1;
// Kaskade-ganging har tak: kaskade 1, 2, 3, 3, 3 … (spillerens egne treff veier tyngst, flaks blåser ikke opp poengene).
export const CASCADE_MULT_MAX = 3;
export const cascMult = casc => Math.min(casc, CASCADE_MULT_MAX);
function fillBoard(state, events, calm = false) {
  const N = state.N, g = state.grid;
  // Rolig påfyll: fargene til nye brikker velges når hele påfyllet er planlagt, ut fra der brikken HAVNER (ikke der den
  // kommer inn) – så nye brikker lager ikke treff selv om de dyttes videre inn av senere påfyllsteg. Ett RNG-trekk per
  // brikke i samme rekkefølge som de kommer inn, så alt er like deterministisk.
  const pending = [], spawned = [];
  // «Blind» (pass 5, ærlig hint): påfyllet er ukjent for spilleren, så nye brikker blir nøytrale plassholdere
  // (farge null, `blind: true`) som aldri er med i treff. Ingen RNG-trekk, ingen reisende, ingen sjeldne.
  const blind = !!state.blind;
  const draw = () => (blind ? null : calm ? -1 : state.rng.int(state.C));
  // Sti fra tomrommet mot kanten i retning (dr,dc): [tomrom, ikke-void celler …, kant, «utenfor»]. «Utenfor» er cellen
  // like bortenfor den ytterste ikke-void cellen (utenfor brettet, eller en void-celle når brettet har en form).
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];   // ovenfra, nedenfra, venstre, høyre (rekkefølge = likhet)
  const pathTo = (r, c, dr, dc) => {
    const cells = [[r, c]];
    let last = [r, c];
    for (let rr = r + dr, cc = c + dc; inside(N, rr, cc); rr += dr, cc += dc) if (!isVoid(state, rr, cc)) { cells.push([rr, cc]); last = [rr, cc]; }
    cells.push([last[0] + dr, last[1] + dc]);
    return cells;
  };
  const tv = state.travellers;
  const pass = avoidCrates => {
    const empties = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g[r][c] && !isVoid(state, r, c)) empties.push([r, c]);
    const plan = [];
    for (const [r, c] of empties) {
      let best = null;
      for (const [dr, dc] of DIRS) {
        const cells = pathTo(r, c, dr, dc), d = cells.length - 2;
        if (best && d >= best.d) continue;
        // første forsøk: ikke dytt kasser/vakter, og ikke dytt reisende oppover (bort fra veien hjem)
        if (avoidCrates) { let blocked = false; for (let k = 1; k <= d; k++) { const t = g[cells[k][0]][cells[k][1]]; if (t?.crate || t?.guard || (t?.home && dr === 1)) { blocked = true; break; } } if (blocked) continue; }
        best = { d, cells };
      }
      if (best) plan.push(best);
    }
    plan.sort((a, b) => a.d - b.d);
    const touched = new Set(), moves = [], spawns = [];
    for (const { d, cells } of plan) {
      let ok = true;
      for (let k = 0; k <= d; k++) { const [r, c] = cells[k]; if (touched.has(r * N + c) || (k > 0 && !g[r][c])) { ok = false; break; } }
      if (!ok) continue;
      for (let k = 0; k < d; k++) {
        const [r, c] = cells[k], [r2, c2] = cells[k + 1];
        g[r][c] = g[r2][c2];
        moves.push({ tileId: g[r][c].id, from: [r2, c2], to: [r, c] });
      }
      const [re, ce] = cells[d], t = newTile(state, draw());
      if (blind) t.blind = true;
      // en ny reisende kommer inn i øvre halvdel når nivået sier det (høyst max på brettet, total i alt)
      if (!blind && tv && tv.left > 0 && re < N / 2 && countHome(g) < tv.max) { t.home = true; tv.left--; }
      g[re][ce] = t;
      const sp = { tile: { ...t }, from: cells[d + 1], to: [re, ce] };
      spawns.push(sp);
      spawned.push({ t, sp });
      if (calm && !blind) pending.push({ t, sp });
      for (let k = 0; k <= d; k++) { const [r, c] = cells[k]; touched.add(r * N + c); }
    }
    return { moves, spawns };
  };
  for (let guard = 0; guard < N * N * 4; guard++) {
    if (!hasHole(state)) break;
    let st = pass(true);
    if (!st.spawns.length) st = pass(false);
    if (!st.spawns.length) break;
    events.push({ type: 'fillStep', moves: st.moves, spawns: st.spawns });
  }
  if (pending.length) calmColors(state, pending);
  if (spawned.length && !blind) ensureGoalColors(state, spawned);
  if (spawned.length && !blind) rollRares(state, spawned);
}
// Målfarge-garanti: et «Rescue N gule»-mål skal aldri stå fast fordi fargen er borte fra brettet. Har brettet færre
// enn et gulv av en målfarge som ennå ikke er nådd, blir nye brikker fra dette påfyllet (i rekkefølge, uten nye
// RNG-trekk) målfargen – men bare der det ikke gir et treff av seg selv.
export const GOAL_COLOR_FLOOR_DIV = 1.6;
function ensureGoalColors(state, spawned) {
  const goals = (state.goals ?? state.level?.goals ?? []).filter(gl => gl.type === 'rescue' && gl.color != null);
  if (!goals.length) return;
  const N = state.N, g = state.grid;
  const where = new Map(); let cells = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t) { where.set(t.id, [r, c]); cells++; } }
  const cg = matchColors(g);
  for (const gl of goals) {
    const need = gl.n - (state.stats.removedByColor[gl.color] ?? 0);
    if (need <= 0) continue;
    const floor = Math.min(need, Math.max(3, Math.round(cells / (state.C * GOAL_COLOR_FLOOR_DIV))));
    let have = 0;
    for (const row of g) for (const t of row) if (t && t.color === gl.color && !unmatchable(t)) have++;
    for (const { t, sp } of spawned) {
      if (have >= floor) break;
      if (t.kind !== 'normal' || t.home || t.color === gl.color || unmatchable(t)) continue;
      if (goals.some(o => o !== gl && o.color === t.color)) continue;      // ta ikke fra et annet mål
      const at = where.get(t.id); if (!at) continue;
      if (makesMatch(cg, N, at[0], at[1], gl.color)) continue;
      t.color = gl.color; sp.tile.color = gl.color; cg[at[0]][at[1]] = gl.color; have++;
    }
  }
}
function calmColors(state, pending) {
  const N = state.N, g = state.grid;
  const where = new Map();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c]) where.set(g[r][c].id, [r, c]);
  const cg = matchColors(g);
  for (const { t } of pending) { const at = where.get(t.id); if (at) cg[at[0]][at[1]] = null; }
  for (const { t, sp } of pending) {
    const v0 = state.rng.int(state.C), at = where.get(t.id);
    let col = v0;
    if (at) {
      for (let k = 0; k < state.C; k++) { const v = (v0 + k) % state.C; if (!makesMatch(cg, N, at[0], at[1], v)) { col = v; break; } }
      if (!unmatchable(t)) cg[at[0]][at[1]] = col;
    }
    t.color = col; sp.tile.color = col;
  }
}

const countHome = g => { let n = 0; for (const row of g) for (const t of row) if (t?.home) n++; return n; };

// Reisende (home) som står nederst i kolonnen sin etter at brettet har roet seg, går hjem (fjernes, teller for målet).
function sendHome(state, events) {
  const g = state.grid, cells = [], tileIds = [];
  for (let c = 0; c < state.N; c++) {
    const r = bottomRow(state, c); if (r < 0) continue;
    const t = g[r][c];
    if (t?.home) { cells.push([r, c]); tileIds.push(t.id); }
  }
  if (!cells.length) return false;
  for (const [r, c] of cells) g[r][c] = null;
  state.stats.home += cells.length;
  events.push({ type: 'home', tileIds, cells });
  return true;
}

// ---------------------------------------------------------------- spesialer
// Pass 7: Postmannen – en P-form av 5 (2×2 + én celle i forlengelsen av en side, dvs. et kvadrat med en rekke på 3+),
// bare på baner med `level.postman` (fra leksjonsbanen og ut, og Touren). Prioritet: circus > conductor > postman >
// acrobat > bearer. Uten `postman` er P-formen en Akrobat som før.
// Pass 8: `level.specials` (liste) = bare disse typene kan dannes på banen (de læres én om gangen, bane 4–11). En form som
// ellers gir en type som ikke er med, gir den beste tillatte: 5 på rad uten Conductor = Lifter, 3×3/L uten Circus = Acrobat/Lifter.
export const allowsSpecial = (level, kind) => !!level && !level.noSpecials && (!Array.isArray(level.specials) || level.specials.includes(kind));
export function specialKindFor(gr, level) {
  const list = level?.specials, ok = k => !Array.isArray(list) || list.includes(k);
  if ((gr.sq >= 3 || gr.cross) && ok('circus')) return 'circus';      // pass 6: også en L/T/+-form av 5+ (to rekker på 3 som krysser)
  if (gr.maxRun >= 5 && ok('conductor')) return 'conductor';
  if (gr.sq === 2 && gr.maxRun >= 3 && level?.postman && ok('postman')) return 'postman';
  if (gr.sq >= 2 && ok('acrobat')) return 'acrobat';
  if (gr.maxRun >= 4 && ok('bearer')) return 'bearer';
  return null;
}

// Hvor spesialen dannes: krysset i en L/T/+-form (Circus uten 3×3) når den brikken er vanlig; ellers cellen nærmest
// tyngdepunktet (likhet: øverst-venstre) blant vanlige brikker som ikke er sta / har paraply. Brukes av runden OG
// dragPreview, så varselet viser nøyaktig samme celle.
function specialCell(g, gr, kind) {
  const ok = ([r, c]) => { const t = g[r][c]; return t && t.kind === 'normal' && !t.stubborn && !t.umbrella; };
  if (kind === 'circus' && gr.cross && !(gr.sq >= 3) && ok(gr.cross)) return gr.cross.slice();
  const n = gr.cells.length;
  let cr = 0, cc = 0; for (const [r, c] of gr.cells) { cr += r; cc += c; } cr /= n; cc /= n;
  let best = null, bd = Infinity;
  for (const rc of gr.cells) {
    if (!ok(rc)) continue;
    const d = (rc[0] - cr) ** 2 + (rc[1] - cc) ** 2;
    if (d < bd - 1e-9) { bd = d; best = rc.slice(); }
  }
  return best;
}

// ---- pass 7: Postmannens levering. Hver celle får en verdi for målene som ikke er nådd (se SPEC «Pass 7»):
// chalk/snø som mangler (×3 når «de siste få» gjelder), sovende/kasse/vakt/Pip (3), snømann (2), paraply på paraplybaner
// (2), en figur i en redningsfarge (1, ×3 når ≤ 3 mangler; uten farge 0,5), cellene under en reisende i kolonnen hans (1),
// og 0,05 for alt annet som kan fjernes. Målet er midten av det 3×3-feltet med høyest sum (uten Postmannens egen celle,
// celler som alt er tatt i steget og `avoid`); likt: nærmest ham, så øverst, så venstre. -> [r, c]
export const POSTMAN_R = 1;        // 3×3 rundt leveringscellen
function cellValues(state, r0, c0, claimed, avoid) {
  const N = state.N, g = state.grid, V = Array.from({ length: N }, () => Array(N).fill(0));
  const open = new Map();
  for (const gl of goalProgress(state)) if (!gl.done) open.set(gl.type + (gl.color != null ? ':' + gl.color : ''), gl);
  const has = k => open.has(k);
  const fewP = state.paint && fewLeft(state, 'paint'), fewW = state.snow && fewLeft(state, 'snow');
  const rescue = [...open.values()].filter(gl => gl.type === 'rescue');
  const tops = Array(N).fill(Infinity);
  if (has('home')) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c]?.home && r < tops[c]) tops[c] = r;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (isVoid(state, r, c) || (r === r0 && c === c0) || claimed?.has(r * N + c) || avoid?.has(r * N + c)) continue;
    let v = 0;
    if (state.paint && has('paint') && !state.paint[r][c]) v += fewP ? 3 : 1;
    if (state.snow && has('snow') && state.snow[r][c] > 0) v += (fewW ? 3 : 1) * state.snow[r][c];
    const t = g[r][c];
    if (t) {
      if (t.sleep && has('wake')) v += 3;
      if (t.crate && has('crate')) v += 3;
      if (t.guard && has('guard')) v += 3;
      if (t.pip && has('pip')) v += 3;
      if (t.snowman && has('snowman')) v += 2;
      if (t.umbrella && has('umbrella')) v += 2;
      if (!unmatchable(t) && !t.blind) for (const gl of rescue) {
        if (gl.color == null) v += 0.5;
        else if (t.color === gl.color) v += gl.n - gl.have <= EAGER_MAX ? 3 : 1;
      }
      if (r > tops[c]) v += 1;
      if (!t.home) v += 0.05;
    }
    V[r][c] = v;
  }
  return V;
}
function postmanTarget(state, r0, c0, claimed, avoid) {
  const N = state.N, V = cellValues(state, r0, c0, claimed, avoid);
  let best = null, bv = -1, bd = Infinity;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (isVoid(state, r, c)) continue;
    let v = 0;
    for (let i = -POSTMAN_R; i <= POSTMAN_R; i++) for (let j = -POSTMAN_R; j <= POSTMAN_R; j++) if (inside(N, r + i, c + j)) v += V[r + i][c + j];
    const d = Math.abs(r - r0) + Math.abs(c - c0);
    if (v > bv + 1e-9 || (Math.abs(v - bv) <= 1e-9 && d < bd)) { best = [r, c]; bv = v; bd = d; }
  }
  return best ?? [r0, c0];
}
// 3×3 (POSTMAN_R) rundt (tr, tc), uten void og uten cellene i `skip` ([[r,c]])
function dropArea(state, tr, tc, skip = []) {
  const out = [], N = state.N;
  for (let i = -POSTMAN_R; i <= POSTMAN_R; i++) for (let j = -POSTMAN_R; j <= POSTMAN_R; j++) {
    const rr = tr + i, cc = tc + j;
    if (!inside(N, rr, cc) || isVoid(state, rr, cc) || skip.some(([a, b]) => a === rr && b === cc)) continue;
    out.push([rr, cc]);
  }
  return out;
}
// Postmann-komboens leveringsmål: 1 (Lifter/Acrobat/Circus), 2 (Double Delivery) eller 3 (Post Office Rush) ulike mål
function postmanTargets(state, k, r0, c0, claimed) {
  const out = [], avoid = new Set();
  for (let i = 0; i < k; i++) {
    const t = postmanTarget(state, r0, c0, claimed, avoid);
    out.push(t);
    for (const [a, b] of dropArea(state, t[0], t[1])) avoid.add(a * state.N + b);
  }
  return out;
}

// Område for en vanlig spesial. Postmannen (pass 7): 3×3 rundt leveringscellen; out.to = [r, c] (målet).
function specialArea(state, kind, r, c, color, claimed) {
  const N = state.N, out = [];
  if (kind === 'postman') {
    const to = postmanTarget(state, r, c, claimed);
    const a = dropArea(state, to[0], to[1], [[r, c]]);
    a.to = to;
    return a;
  }
  for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) {
    let hit = false;
    if (kind === 'bearer') hit = cc === c;
    else if (kind === 'acrobat') hit = rr === r;
    else if (kind === 'circus') hit = Math.abs(rr - r) <= 2 && Math.abs(cc - c) <= 2;
    else if (kind === 'conductor') { const t = state.grid[rr][cc]; hit = !!t && t.color === color && !t.guard && !t.home && !t.snowman && !t.pip; }
    if (hit && !(rr === r && cc === c)) out.push([rr, cc]);
  }
  return out;
}

// Område for en superkombo med sentrum (r,c). Dirigent-komboer har egne «deler» (se fireQueue).
// Pass 7: Postmann-komboer leverer til målet/målene (out.to = [[r, c]…]): Parcel Lift = kolonnen + 3×3 der, Airmail =
// raden + 3×3, Big Top Delivery = 5×5, Double Delivery = 3×3 på to mål, Post Office Rush = 3×3 på tre mål.
function comboArea(state, key, r, c, claimed, partner) {
  const N = state.N;
  if (key.includes('postman')) {
    const k = key === 'postman+postman' ? 2 : key === 'conductor+postman' ? 3 : 1;
    const tos = postmanTargets(state, k, r, c, claimed), seen = new Set(), out = [];
    const skip = (rr, cc) => (rr === r && cc === c) || (partner && rr === partner[0] && cc === partner[1]);
    const add = (rr, cc) => { const q = rr * N + cc; if (!inside(N, rr, cc) || isVoid(state, rr, cc) || skip(rr, cc) || seen.has(q)) return; seen.add(q); out.push([rr, cc]); };
    for (const [tr, tc] of tos) {
      for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) {
        const dr = Math.abs(rr - tr), dc = Math.abs(cc - tc);
        let hit = dr <= POSTMAN_R && dc <= POSTMAN_R;
        if (key === 'bearer+postman') hit ||= cc === tc;
        if (key === 'acrobat+postman') hit ||= rr === tr;
        if (key === 'circus+postman') hit = dr <= 2 && dc <= 2;
        if (hit) add(rr, cc);
      }
    }
    out.to = tos;
    return out;
  }
  const out = [];
  for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) {
    const dr = Math.abs(rr - r), dc = Math.abs(cc - c);
    let hit = false;
    switch (key) {
      case 'bearer+bearer': hit = dc <= 1; break;                         // tre kolonner
      case 'acrobat+acrobat': hit = dr <= 1; break;                       // tre rader
      case 'acrobat+bearer': hit = dr === 0 || dc === 0 || (dr <= 1 && dc <= 1); break;   // kors + 3×3 i midten
      case 'bearer+circus': hit = dr <= 1 || dc <= 1; break;                // tre rader og tre kolonner
      case 'acrobat+circus': hit = dr <= 2; break;                        // fem hele rader (pass 6)
      case 'circus+circus': hit = dr <= 4 && dc <= 4; break;              // 9×9
      case 'conductor+conductor': hit = true; break;                      // hele brettet
    }
    if (hit && !(dr === 0 && dc === 0)) out.push([rr, cc]);
  }
  return out;
}

const isLiveSpecial = t => t && t.kind !== 'normal' && !t.sleep && !t.crate;

// Spesialer i køen utløses én om gangen (de kan utløse hverandre). En spesial som utløses mens en annen spesial står
// inntil den (4-nabo) eller er med i samme treffgruppe, smelter sammen med den til en superkombo.
// ctx = {casc, claimed:Set, removedAll:[], wakeSet, crateSet, stubbornHit, events, combos:bool, ptsTile, ptsChained}
function fireQueue(state, queue, ctx) {
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c;
  const { claimed, events } = ctx;
  let pts = 0;
  // én celle i et spesialområde: hindringer reagerer, spesialer køes (kjedereaksjon), resten fjernes
  const take = (rr, cc, cells, triggers) => {
    const k = idx(rr, cc), t = g[rr][cc];
    if (!t || t.home || claimed.has(k)) return;      // void/tomt, eller reisende (tåler alt)
    claimed.add(k);
    if (t.sleep) { ctx.wakeSet.add(t); return; }
    if (t.crate) { ctx.crateSet.add(t); return; }
    if (t.guard) { ctx.guardSet.add(t); return; }
    if (t.snowman) { ctx.snowmanSet.add(t); return; }
    if (t.pip) { ctx.pipSet.add(t); return; }
    if (t.stubborn) { ctx.stubbornHit.push(t); return; }
    if (t.umbrella) { ctx.umbrellaHit.push(t); return; }
    if (t.kind !== 'normal') { queue.push({ r: rr, c: cc, tile: t, chained: true, group: -1 }); triggers.push(t.id); return; }
    cells.push([rr, cc]);
  };
  const findPartner = s => {
    if (!ctx.combos || s.noCombo) return null;
    const cands = [];
    for (let qi = 0; qi < queue.length; qi++) {                 // ventende i køen: samme gruppe eller nabo
      const q = queue[qi];
      if (q.noCombo || !isLiveSpecial(q.tile)) continue;
      const adj = Math.abs(q.r - s.r) + Math.abs(q.c - s.c) === 1;
      if (adj || (s.group >= 0 && q.group === s.group)) cands.push({ r: q.r, c: q.c, tile: q.tile, qi, d: adj ? 0 : 1 });
    }
    for (const [dr, dc] of DIRS4) {                              // nabo som ikke er rørt ennå
      const rr = s.r + dr, cc = s.c + dc;
      if (!inside(N, rr, cc) || claimed.has(idx(rr, cc))) continue;
      const t = g[rr][cc];
      if (isLiveSpecial(t) && !t.stubborn) cands.push({ r: rr, c: cc, tile: t, qi: -1, d: 0 });
    }
    if (!cands.length) return null;
    cands.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
    return cands[0];
  };
  while (queue.length) {
    const s = queue.shift(), { r, c, tile } = s;
    const p = findPartner(s);
    if (p) {
      if (p.qi >= 0) queue.splice(p.qi, 1); else claimed.add(idx(p.r, p.c));
      const key = comboKey(tile.kind, p.tile.kind), info = COMBOS[key];
      const cells = [], triggers = [], parts = [];
      const cond = tile.kind === 'conductor' ? tile : p.tile.kind === 'conductor' ? p.tile : null;
      const other = cond === tile ? p.tile : tile;
      let to = null;
      if (cond && other.kind !== 'conductor' && other.kind !== 'postman') {
        // alle i dirigentens farge blir den andre spesialen og går av etter tur (nærmest først)
        const mine = [];
        for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) {
          const t = g[rr][cc];
          if (!t || claimed.has(idx(rr, cc)) || t.color !== cond.color) continue;
          if (t.sleep || t.crate || t.stubborn || t.guard || t.home || t.umbrella || t.snowman || t.pip) continue;
          mine.push([rr, cc]);
        }
        mine.sort((a, b) => (Math.abs(a[0] - r) + Math.abs(a[1] - c)) - (Math.abs(b[0] - r) + Math.abs(b[1] - c)) || a[0] - b[0] || a[1] - b[1]);
        for (const [rr, cc] of mine) claimed.add(idx(rr, cc));
        for (const [rr, cc] of mine) {
          const t = g[rr][cc], pc = [];
          // spesialer i dirigentens farge går av som seg selv (ingen ny kombo), resten blir den andre typen
          const kind = t.kind !== 'normal' ? t.kind : other.kind;
          const area = specialArea(state, kind, rr, cc, t.color, claimed);
          for (const [ar, ac] of area) take(ar, ac, pc, triggers);
          parts.push({ tileId: t.id, r: rr, c: cc, kind, was: t.kind, cells: pc, tileIds: pc.map(([a, b2]) => g[a][b2].id), ...(area.to ? { to: area.to } : {}) });
          cells.push(...pc);
        }
      } else {
        const area = comboArea(state, key, r, c, claimed, [p.r, p.c]);
        for (const [ar, ac] of area) { if (ar === p.r && ac === p.c) continue; take(ar, ac, cells, triggers); }
        if (area.to) to = area.to;
      }
      const n = cells.length + parts.length;
      const cp = (COMBO_PTS * n + info.bonus) * ctx.casc;
      pts += cp;
      state.stats.combos = (state.stats.combos || 0) + 1;
      (state.stats.combosSeen ||= {})[key] = (state.stats.combosSeen[key] | 0) + 1;     // Combo Book (pass 5)
      const ev = { type: 'combo', key, name: info.name, kinds: [tile.kind, p.tile.kind], tileId: tile.id, partnerId: p.tile.id,
        r, c, from: [p.r, p.c], color: tile.color, partnerColor: p.tile.color, cells: cells.map(x => x.slice()),
        tileIds: cells.map(([a, b2]) => g[a][b2].id), points: cp, triggers, chained: !!s.chained };
      if (parts.length) ev.parts = parts;
      if (to) ev.to = to.map(x => x.slice());
      events.push(ev);
      const rem = [[r, c], [p.r, p.c], ...parts.map(x => [x.r, x.c]), ...cells];
      pushRemove(state, events, rem, rem.map(([a, b2]) => g[a][b2].id), 'special');
      ctx.removedAll.push(...rem);
      continue;
    }
    const cells = [], triggers = [];
    const area = specialArea(state, tile.kind, r, c, tile.color, claimed);
    for (const [rr, cc] of area) take(rr, cc, cells, triggers);
    const sp = ctx.ptsTile * ctx.casc * (cells.length + (s.chained ? 1 : 0)) + (s.bonus || 0);
    pts += sp;
    const ev = { type: 'activate', tileId: tile.id, kind: tile.kind, r, c, cells: cells.map(x => x.slice()), tileIds: cells.map(([a, b2]) => g[a][b2].id), points: sp, triggers, chained: s.chained };
    if (area.to) ev.to = area.to.slice();          // pass 7: Postmannens leveringscelle
    events.push(ev);
    const rem = [[r, c], ...cells];
    pushRemove(state, events, rem, rem.map(([a, b2]) => g[a][b2].id), 'special');
    ctx.removedAll.push(...rem);
  }
  return pts;
}

// naboer til fjernede: sovende våkner, kasser knuses; så hendelsene for hindringene, og cellene tømmes
function settle(state, ctx, created = []) {
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c;
  const { events, removedAll, wakeSet, crateSet, stubbornHit, umbrellaHit, guardSet, snowmanSet, pipSet } = ctx;
  if (!ctx.noNeighbours) eagerHops(state, ctx);          // pass 7: «de ivrige siste» hopper inn i treffet ved siden av
  const removedKeys = new Set(removedAll.map(([r, c]) => idx(r, c)));
  if (!ctx.noNeighbours) for (const [r, c] of removedAll) for (const [dr, dc] of DIRS4) {
    const rr = r + dr, cc = c + dc; if (!inside(N, rr, cc) || removedKeys.has(idx(rr, cc))) continue;
    const t = g[rr][cc]; if (!t) continue;
    if (t.sleep) wakeSet.add(t);
    if (t.crate) crateSet.add(t);
    if (t.guard) guardSet.add(t);
    if (t.snowman) snowmanSet.add(t);
    if (t.pip) pipSet.add(t);
  }
  // pass 7: lucky board «Sleepover!» – første gang noen vekkes, våkner alle sovende på brettet
  if (wakeSet.size && state.lucky?.id === 'sleepover' && !state.lucky.used && !state.blind) {
    state.lucky.used = true;
    for (const row of g) for (const t of row) if (t?.sleep) wakeSet.add(t);
  }
  if (stubbornHit.length) { for (const t of stubbornHit) { t.stubborn = false; t.convinced = true; } events.push({ type: 'stubborn', tileIds: stubbornHit.map(t => t.id) }); }
  if (umbrellaHit.length) { for (const t of umbrellaHit) t.umbrella = false; state.stats.umbrellas += umbrellaHit.length; events.push({ type: 'umbrella', tileIds: umbrellaHit.map(t => t.id) }); }
  if (wakeSet.size) { for (const t of wakeSet) t.sleep = false; state.stats.woken += wakeSet.size; events.push({ type: 'wake', tileIds: [...wakeSet].map(t => t.id) }); }
  if (crateSet.size) { for (const t of crateSet) t.crate = false; state.stats.crates += crateSet.size; events.push({ type: 'crate', tileIds: [...crateSet].map(t => t.id) }); }
  if (guardSet.size) {
    // vakter går sin vei: fjernes fra brettet (ingen poeng, ikke «reddet»), cellen males og fylles på
    const cells = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] && guardSet.has(g[r][c])) cells.push([r, c]);
    state.stats.guards += cells.length;
    events.push({ type: 'guard', tileIds: cells.map(([r, c]) => g[r][c].id), cells: cells.map(x => x.slice()) });
    for (const [r, c] of cells) g[r][c] = null;
    markCells(state, events, cells);
  }
  if (snowmanSet.size) {
    // snømenn: ett treff per steg; ved 0 smelter de (fjernes, ikke «reddet»), cellen males/ryddes for snø og fylles på
    const hit = [], melted = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t && snowmanSet.has(t)) hit.push([r, c, t]); }
    for (const [r, c, t] of hit) { t.snowman = Math.max(0, (t.snowman | 0) - 1); if (!t.snowman) melted.push([r, c]); }
    state.stats.snowmanHits = (state.stats.snowmanHits | 0) + hit.length;
    state.stats.snowmen = (state.stats.snowmen | 0) + melted.length;
    events.push({ type: 'snowman', tileIds: hit.map(x => x[2].id), left: hit.map(x => x[2].snowman), cells: hit.map(([r, c]) => [r, c]) });
    for (const [r, c] of melted) g[r][c] = null;
    if (melted.length) markCells(state, events, melted);
  }
  if (pipSet.size) {
    // pass 7: Pip – ett treff per steg; ved PIP_HITS er han fanget og går til byen (fjernes, ikke «reddet»), cellen fylles
    const hit = [], caught = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t && pipSet.has(t)) hit.push([r, c, t]); }
    for (const [r, c, t] of hit) { t.pipHits = Math.min(PIP_HITS, (t.pipHits | 0) + 1); if (t.pipHits >= PIP_HITS) caught.push([r, c, t]); }
    state.stats.pipHits = (state.stats.pipHits | 0) + hit.length;
    events.push({ type: 'pip', tileIds: hit.map(x => x[2].id), hits: hit.map(x => x[2].pipHits), cells: hit.map(([r, c]) => [r, c]) });
    if (caught.length) {
      state.stats.pips = (state.stats.pips | 0) + caught.length;
      events.push({ type: 'pipCaught', tileIds: caught.map(x => x[2].id), cells: caught.map(([r, c]) => [r, c]), color: caught[0][2].color });
      for (const [r, c] of caught) g[r][c] = null;
      markCells(state, events, caught.map(([r, c]) => [r, c]));
      if (state.pipNext) state.pipNext = state.pipNext.filter(p => !caught.some(x => x[2].id === p.tileId));
    }
  }
  for (const sp of created) {
    g[sp.r][sp.c].kind = sp.kind; state.stats.specials++;
    if (state.stats.made) state.stats.made[sp.kind] = (state.stats.made[sp.kind] | 0) + 1;
    events.push({ type: 'specialCreated', tileId: sp.tileId, kind: sp.kind, r: sp.r, c: sp.c });
  }
  for (const [r, c] of removedAll) { const t = g[r][c]; if (!t) continue; if (t.color != null && !t.blind) state.stats.removedByColor[t.color]++; g[r][c] = null; }
}
const newCtx = (events, casc, o = {}) => ({ casc, events, claimed: new Set(), removedAll: [], wakeSet: new Set(), crateSet: new Set(), stubbornHit: [],
  umbrellaHit: [], guardSet: new Set(), snowmanSet: new Set(), pipSet: new Set(), combos: true, ptsTile: SPECIAL_PTS, ...o });

// ---------------------------------------------------------------- pass 7: «de ivrige siste» (eager last ones)
// Når det mangler 1..EAGER_MAX av en redningsfarge, er figurene i den fargen ivrige: en fjerning rett ved siden av en
// (4-nabo; match, spesial, kombo, Festparade – ikke hammeren) får den til å hoppe inn og telle som reddet, høyst så mange
// som fortsatt mangler. {type:'hop', tileIds, cells, to:[[r,c]…] (cellen den hopper inn i)} + vanlig
// {type:'remove', reason:'hop'}. Bare vanlige, matchbare figurer (ikke spesialer, sta, paraply). state.eager viser hvem.
export const EAGER_MAX = 3;
function eagerNeed(state) {
  const out = new Map();
  if (state.level?.noEager) return out;
  for (const gl of state.goals ?? []) {
    if (gl.type !== 'rescue' || gl.color == null) continue;
    const need = gl.n - (state.stats.removedByColor[gl.color] ?? 0);
    if (need >= 1 && need <= EAGER_MAX) out.set(gl.color, Math.max(out.get(gl.color) ?? 0, need));
  }
  return out;
}
const eagerOk = t => t && t.kind === 'normal' && !unmatchable(t) && !t.stubborn && !t.umbrella && !t.blind && t.color != null;
// -> [{tileId, r, c, color}] – figurene som er ivrige nå (B1 lar dem vinke)
export function eagerTiles(state) {
  const need = state?.grid ? eagerNeed(state) : new Map(), out = [];
  if (!need.size) return out;
  for (let r = 0; r < state.N; r++) for (let c = 0; c < state.N; c++) { const t = state.grid[r][c]; if (eagerOk(t) && need.has(t.color)) out.push({ tileId: t.id, r, c, color: t.color }); }
  return out;
}
function eagerHops(state, ctx) {
  const need = eagerNeed(state); if (!need.size) return;
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c, keys = new Set(ctx.removedAll.map(([r, c]) => idx(r, c)));
  for (const [r, c] of ctx.removedAll) { const t = g[r][c]; if (t && need.has(t.color) && !t.blind) need.set(t.color, need.get(t.color) - 1); }
  const cells = [], to = [];
  for (const [r, c] of ctx.removedAll) for (const [dr, dc] of DIRS4) {
    const rr = r + dr, cc = c + dc, k = idx(rr, cc);
    if (!inside(N, rr, cc) || keys.has(k) || ctx.claimed.has(k)) continue;
    const t = g[rr][cc];
    if (!eagerOk(t) || !(need.get(t.color) > 0)) continue;
    need.set(t.color, need.get(t.color) - 1); keys.add(k); ctx.claimed.add(k);
    cells.push([rr, cc]); to.push([r, c]);
  }
  if (!cells.length) return;
  const ids = cells.map(([r, c]) => g[r][c].id);
  ctx.events.push({ type: 'hop', tileIds: ids, cells: cells.map(x => x.slice()), to });
  pushRemove(state, ctx.events, cells, ids.slice(), 'hop');
  ctx.removedAll.push(...cells);
  state.stats.hops = (state.stats.hops | 0) + cells.length;
}

// ---------------------------------------------------------------- runden
// Treff → fjern → spesialer → påfyll, gjentatt til brettet ikke har flere treff. Brukes av runden, Festparaden og hammeren,
// slik at ingenting blir stående med treff på brettet når noe er ferdig.
export const BLIND_DEPTH = 1;     // pass 5: antall treff-steg en blind simulering ser
// flat (Festparaden): ingen kaskade-ganging og ingen superkomboer; hendelsene sier level 1, flat: true.
function runCascades(state, events, casc = 0, flat = false) {
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c;
  let points = 0, firstGroups = 0, groupsN = 0, tilesN = 0, combosN = 0;
  for (let homeGuard = 0; casc < MAX_CASCADES;) {
    let { groups, chains } = findGroups(matchColors(g));
    // blind (ærlig hint): bare første treff-steg teller – det spilleren ser. Senere treff (brikker som dyttes på plass
    // av påfyllet) er ikke med; reisende som står nederst går likevel hjem.
    if (state.blind && casc >= BLIND_DEPTH) { groups = []; chains = []; }
    if (!groups.length) {
      // brettet har roet seg: reisende nederst går hjem, hullene fylles, og det kan bli nye treff
      if (homeGuard++ < 4 * state.N && sendHome(state, events)) { fillBoard(state, events, true); continue; }
      break;
    }
    casc++;
    if (casc === 1) firstGroups = groups.length;
    events.push(flat ? { type: 'cascade', level: 1, flat: true } : { type: 'cascade', level: casc });
    const mult = flat ? 1 : cascMult(casc);
    state.stats.chains += chains.length;
    for (const gr of groups) if (gr.chain > (state.stats.maxChain | 0)) state.stats.maxChain = gr.chain;

    let stepPts = 0;
    const ctx = newCtx(events, mult, flat ? { combos: false } : {});
    const { claimed } = ctx;
    const removeMatch = [];             // [r,c]
    const created = [], queue = [];
    const evGroups = groups.map((gr, gi) => {
      const n = gr.cells.length;
      const sqBonus = gr.sq ? gr.sq * gr.sq * (gr.sq - 1) * 10 : 0;
      const pts = (n * 10 + Math.max(0, n - 3) * 20 + sqBonus) * mult * gr.chain;
      stepPts += pts; groupsN++; tilesN += n;
      if (gr.sq >= 2) state.stats.squares++;
      if (gr.chain >= 2) state.stats.linked = (state.stats.linked | 0) + n;      // pass 6: figurer som holder hender (mål «link»)
      // spesialfigur: cellen nærmest tyngdepunktet (likhet: øverst-venstre), blant vanlige, ikke-sta brikker
      const kind = state.level?.noSpecials ? null : specialKindFor(gr, state.level);
      let special;
      if (kind) {
        const best = specialCell(g, gr, kind);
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
        if (t.stubborn) ctx.stubbornHit.push(t);
        else if (t.umbrella) ctx.umbrellaHit.push(t);
        else if (t.kind !== 'normal') queue.push({ r, c, tile: t, chained: false, group: gi });
        else removeMatch.push([r, c]);
      }
      const out = { id: `c${casc}g${gi}`, color: gr.color, cells: gr.cells.map(x => x.slice()), tileIds: gr.cells.map(([r, c]) => g[r][c].id), sq: gr.sq, chain: gr.chain, points: pts };
      if (gr.chain >= 2) out.linked = n;
      if (gr.cross) out.cross = gr.cross.slice();
      if (special) out.special = { ...special };
      return out;
    });
    events.push({ type: 'match', groups: evGroups });

    if (removeMatch.length) {
      pushRemove(state, events, removeMatch, removeMatch.map(([r, c]) => g[r][c].id), 'match');
      ctx.removedAll.push(...removeMatch);
    }
    // spesialer som er med i treff utløses; de kan utløse hverandre (kjedereaksjon) og smelte sammen (superkombo)
    const c0 = state.stats.combos | 0;
    stepPts += fireQueue(state, queue, ctx);
    combosN += (state.stats.combos | 0) - c0;
    settle(state, ctx, created);
    points += stepPts; state.score += stepPts;
    events.push({ type: 'score', points: stepPts, total: state.score });
    fillBoard(state, events, casc >= CALM_FROM);
  }
  return { casc, points, firstGroups, groupsN, tilesN, combosN };
}

export function resolveRound(state) {
  const events = [];
  if (state.over) return { events, points: 0, roundBonus: 0, perfect: false, unusedBonus: 0, roundPoints: 0 };
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c;
  const extra = state.extraMoves | 0;
  const movesUsed = state.moves + (state.bankStart | 0) + extra - state.movesLeft;
  const sumRemoved = () => state.stats.removedByColor.reduce((a, b) => a + b, 0);
  const rescued0 = sumRemoved(), squares0 = state.stats.squares;
  const st0 = { woken: state.stats.woken | 0, home: state.stats.home | 0, crates: state.stats.crates | 0, snowmen: state.stats.snowmen | 0, guards: state.stats.guards | 0 };
  const { casc, points, firstGroups, groupsN, tilesN, combosN } = runCascades(state, events);

  // Ubrukte skyv: +50 hver – eller, med skyv-banken (level.bank = maks), spares de (opp til maks) til neste runde.
  // Ingen sparing i siste runde eller når banen er vunnet; det som ikke får plass i banken gir bonus som før.
  const unused = Math.max(0, state.movesLeft - extra);
  const wonNow = isWon(state) && !state.continueAfterWin;
  const banked = state.bankMax && !wonNow && state.round < state.rounds ? Math.min(state.bankMax, unused) : 0;
  const unusedBonus = (unused - banked) * UNUSED_PTS;
  const perfect = state.moves > 0 && state.movesLeft === 0 && casc > 0 && firstGroups >= movesUsed;
  const roundBonus = unusedBonus + (perfect ? PERFECT_PTS : 0);
  const st = state.stats;
  if (perfect) st.perfectRounds = (st.perfectRounds | 0) + 1;
  st.bestRoundRescue = Math.max(st.bestRoundRescue | 0, sumRemoved() - rescued0);
  st.maxSquaresRound = Math.max(st.maxSquaresRound | 0, st.squares - squares0);
  // pass 5: mest i én runde (mestring «… i én runde»)
  const rb = (st.roundBest ||= {});
  for (const k of Object.keys(st0)) rb[k] = Math.max(rb[k] | 0, (st[k] | 0) - st0[k]);
  state.score += roundBonus;
  if (roundBonus) events.push({ type: 'score', points: roundBonus, total: state.score });
  const roundPoints = points + roundBonus;
  if (state.bankMax) {
    state.bank = banked;
    if (banked) events.push({ type: 'bank', n: banked, total: state.bank });
  }
  // pass 7: Pip bytter plass med en nabo (ikke når banen er vunnet eller dette var siste runde)
  if (!wonNow && !isWon(state) && state.round < state.rounds) pipRoundEnd(state, events);
  events.push({ type: 'roundEnd', unusedBonus, perfect, roundPoints });

  const logEntry = { round: state.round, points, roundBonus, roundPoints, cascades: casc, groups: groupsN, tiles: tilesN, perfect, movesUsed, combos: combosN };
  if (state.bankMax) logEntry.banked = banked;
  state.log.push(logEntry);
  if (state.wonRound == null && isWon(state)) state.wonRound = state.round;
  state.round++;
  state.bankStart = state.bank | 0;
  state.movesLeft = state.moves + state.bankStart;
  state.extraMoves = 0;
  state.undoStack = [];
  refreshFew(state);
  if (isWon(state)) state.won = true;
  if ((state.won && !state.continueAfterWin) || state.round > state.rounds) state.over = true;
  const out = { events, points, roundBonus, perfect, unusedBonus, roundPoints };
  if (state.bankMax) out.banked = banked;
  return out;
}

// ---------------------------------------------------------------- Festparade (finale)
// Når banen er vunnet før siste runde, blir skyvene som er igjen (hele runder som ikke ble spilt) til spesialfigurer
// på tilfeldige plasser (deterministisk fra spillets RNG). De går av én etter én, og poengene teller mot stjernene.
export function finaleCount(state) {
  if (!state.won || state.finaleDone || state.continueAfterWin || state.level?.noSpecials) return 0;
  const left = Math.max(0, state.rounds - state.round + 1) * state.moves;
  return Math.min(FINALE_MAX, left);
}
export function finale(state) {
  const events = [];
  const K = finaleCount(state);
  state.finaleDone = true;
  if (!K) return { events, points: 0, count: 0 };
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c;
  const rng = createRng((state.rng.s ^ 0x5eedfe57) >>> 0);
  const free = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t && t.kind === 'normal' && !t.sleep && !t.crate && !t.stubborn && !t.guard && !t.home && !t.umbrella && !t.snowman && !t.pip) free.push([r, c]); }
  for (let i = free.length - 1; i > 0; i--) { const j = rng.int(i + 1); [free[i], free[j]] = [free[j], free[i]]; }
  const picks = free.slice(0, K).map(([r, c]) => {
    const x = rng.next();
    let kind = x < .36 ? 'bearer' : x < .72 ? 'acrobat' : x < .92 ? 'circus' : 'conductor';
    if (!allowsSpecial(state.level, kind)) { const ks = ['bearer', 'acrobat', 'conductor', 'circus'].filter(k => allowsSpecial(state.level, k)); kind = ks[Math.floor(x * ks.length)] ?? 'bearer'; }
    g[r][c].kind = kind;
    return { tileId: g[r][c].id, kind, r, c };
  });
  events.push({ type: 'finale', count: picks.length, specials: picks.map(p => ({ ...p })) });
  let points = 0;
  picks.forEach((p, i) => {
    // finn figuren igjen (påfyllet kan ha flyttet den); er den allerede gått av i en kjedereaksjon, hoppes den over
    let at = null;
    for (let r = 0; r < N && !at; r++) for (let c = 0; c < N; c++) if (g[r][c]?.id === p.tileId) { at = [r, c]; break; }
    if (!at) return;
    events.push({ type: 'finaleStep', index: i, total: picks.length, tileId: p.tileId, kind: p.kind, r: at[0], c: at[1] });
    const ctx = newCtx(events, 1, { combos: false, ptsTile: FINALE_PTS });
    ctx.claimed.add(idx(at[0], at[1]));
    const pts = fireQueue(state, [{ r: at[0], c: at[1], tile: g[at[0]][at[1]], chained: false, group: -1, bonus: FINALE_BONUS }], ctx);
    settle(state, ctx);
    points += pts; state.score += pts;
    events.push({ type: 'score', points: pts, total: state.score });
    fillBoard(state, events, true);
    const cz = runCascades(state, events, 1, true);   // figurer som dyttes inn kan lage treff – ta dem før neste
    points += cz.points;
  });
  refreshFew(state);
  events.push({ type: 'finaleEnd', points });
  state.finale = { count: picks.length, points };
  return { events, points, count: picks.length };
}

// ---------------------------------------------------------------- hjelpemidler (tjenes, kjøpes ikke)
// Alle er utenfor rundens treff: de gir ingen kaskader med en gang (treff som oppstår, tas når runden kjøres).
// Hammer og Stokk om tømmer angre-stabelen (skyvene så langt i runden blir stående) – med opts.undoable (pass 5) kan
// de i stedet angres som et skyv: undo() gir hele tilstanden før hjelpemiddelet tilbake og setter state.lastUndo.kind.
export function canUseBooster(state, kind) {
  if (state.over) return false;
  if (kind === 'plus') return (state.extraMoves | 0) < 3;
  return kind === 'hammer' || kind === 'shuffle';
}
export function addMove(state) {
  if (!canUseBooster(state, 'plus')) return false;
  state.movesLeft++; state.extraMoves = (state.extraMoves | 0) + 1;
  noteBooster(state, 'plus');
  return true;
}
// Hammer: vanlig figur fjernes (reddet, ingen poeng); spesial går av; sovende vekkes, kasse knuses, sta mister sta-heten,
// paraplyen spretter, vakten går, snømannen får ett treff. Void og reisende kan ikke velges (null).
export function useHammer(state, r, c, opts) {
  if (!canUseBooster(state, 'hammer') || !inside(state.N, r, c)) return null;
  const g = state.grid, t = g[r][c]; if (!t || t.home) return null;     // void/tomt eller reisende: ikke et mål
  const snap = opts?.undoable ? boosterSnap(state) : null;
  const events = [{ type: 'hammer', r, c, tileId: t.id }];
  const ctx = newCtx(events, 1, { combos: true, noNeighbours: true });
  let pts = 0;
  if (t.crate) ctx.crateSet.add(t);
  else if (t.guard) ctx.guardSet.add(t);
  else if (t.snowman) ctx.snowmanSet.add(t);
  else if (t.pip) ctx.pipSet.add(t);
  else if (t.sleep) ctx.wakeSet.add(t);
  else if (t.stubborn) ctx.stubbornHit.push(t);
  else if (t.umbrella) ctx.umbrellaHit.push(t);
  else if (t.kind !== 'normal') { ctx.claimed.add(r * state.N + c); pts = fireQueue(state, [{ r, c, tile: t, chained: false, group: -1 }], ctx); }
  else { pushRemove(state, events, [[r, c]], [t.id], 'hammer'); ctx.removedAll.push([r, c]); }
  settle(state, ctx);
  if (pts) { state.score += pts; events.push({ type: 'score', points: pts, total: state.score }); }
  fillBoard(state, events, true);
  const cz = runCascades(state, events);       // treff som oppstår av påfyllet tas med en gang
  pts += cz.points;
  refreshFew(state);
  state.undoStack = snap ? [...cloneState(snap).undoStack, { snap, booster: 'hammer' }] : [];
  noteBooster(state, 'hammer');
  return { events, points: pts };
}
// Øyeblikksbilde for et angrelig hjelpemiddel (opts.undoable): alt som hammeren/stokkingen kan endre.
function boosterSnap(state) {
  const c = cloneState(state);
  delete c.level; delete c.lastUndo;
  return c;
}
// Stokk om: figurene (ikke kasser) bytter plass tilfeldig, uten at det blir treff.
export function shuffleBoard(state, opts) {
  if (!canUseBooster(state, 'shuffle')) return null;
  const snap = opts?.undoable ? boosterSnap(state) : null;
  const N = state.N, g = state.grid, pos = [];
  // kasser, vakter og reisende står; void-celler er aldri med
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t && !t.crate && !t.guard && !t.home) pos.push([r, c]); }
  const tiles = pos.map(([r, c]) => g[r][c]);
  // tilfeldig rekkefølge, så bytt bort treff ett og ett (deterministisk fra spillets RNG)
  const order = tiles.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = state.rng.int(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const best = g.map(row => row.slice());
  pos.forEach(([r, c], i) => { best[r][c] = order[i]; });
  let bad = analyze(best).matched.size;
  for (let tries = 0; tries < 400 && bad > 0; tries++) {
    const m = [...analyze(best).matched], k = m[state.rng.int(m.length)];
    const a = [(k / N) | 0, k % N], b = pos[state.rng.int(pos.length)];
    if (best[a[0]][a[1]].crate || (a[0] === b[0] && a[1] === b[1])) continue;
    [best[a[0]][a[1]], best[b[0]][b[1]]] = [best[b[0]][b[1]], best[a[0]][a[1]]];
    const nb = analyze(best).matched.size;
    if (nb <= bad) bad = nb; else [best[a[0]][a[1]], best[b[0]][b[1]]] = [best[b[0]][b[1]], best[a[0]][a[1]]];
  }
  const from = new Map(); pos.forEach(([r, c]) => from.set(g[r][c].id, [r, c]));
  const moves = [];
  for (const [r, c] of pos) { const t = best[r][c]; const f = from.get(t.id); if (f[0] !== r || f[1] !== c) moves.push({ tileId: t.id, from: f, to: [r, c] }); }
  state.grid = best;
  state.undoStack = snap ? [...cloneState(snap).undoStack, { snap, booster: 'shuffle' }] : [];
  noteBooster(state, 'shuffle');
  return { events: [{ type: 'shuffle', moves }] };
}
// Ærlig «fortsett»: etter et tap kan et hjelpemiddel byttes i én ekstra runde (UI bestemmer hvor mange ganger).
// kind (pass 8) = hjelpemiddelet som ble betalt (store.payRound), vanligvis 'round'.
export function extraRound(state, kind = 'round') {
  if (!state.over || state.won) return false;
  state.rounds++; state.over = false; state.bankStart = state.bank | 0; state.movesLeft = state.moves + state.bankStart; state.extraMoves = 0; state.undoStack = [];
  state.extraRounds = (state.extraRounds | 0) + 1;
  noteBooster(state, kind);
  return true;
}
// Hjelpemiddel brukt (addMove, useHammer, shuffleBoard og extraRound kaller den selv). -> antall brukt i spillet
export function noteBooster(state, kind) {
  if (!state?.stats) return 0;
  state.stats.boostersUsed = (state.stats.boostersUsed | 0) + 1;
  if (kind) (state.stats.boosterKinds ||= {})[kind] = (state.stats.boosterKinds[kind] | 0) + 1;
  return state.stats.boostersUsed;
}

// ---------------------------------------------------------------- mestring (tre valgfrie oppgaver per bane)
// Er oppgaven `task` ({id, n?}) klart i spillet? Bare et vunnet spill teller.
export function masteryCheck(state, task) {
  if (!state?.won || !task) return false;
  const st = state.stats ?? {}, lv = state.level ?? {};
  switch (task.id) {
    case 'noUndo': return !(st.undos | 0);
    case 'noBoosters': return !(st.boostersUsed | 0);
    case 'superCombo': return (st.combos | 0) >= (task.n ?? 1);
    case 'perfectRound': return (st.perfectRounds | 0) >= (task.n ?? 1);
    case 'chain3': return (st.chains | 0) >= (task.n ?? 3);
    case 'bigRound': return (st.bestRoundRescue | 0) >= (task.n ?? 20);
    case 'squares3': return (st.maxSquaresRound | 0) >= (task.n ?? 3);
    case 'fastWin': {
      if (state.extraRounds) return false;
      const wr = state.wonRound ?? (state.round - 1);
      return wr <= (lv.rounds ?? state.rounds) - (task.n ?? 2);
    }
    case 'conductor': return (st.made?.conductor | 0) >= (task.n ?? 1);
    // pass 5: oppgaver som passer banen
    case 'wakeRound': return (st.roundBest?.woken | 0) >= (task.n ?? 2);
    case 'homeRound': return (st.roundBest?.home | 0) >= (task.n ?? 2);
    case 'crateRound': return (st.roundBest?.crates | 0) >= (task.n ?? 2);
    case 'meltRound': return (st.roundBest?.snowmen | 0) >= (task.n ?? 2);
    case 'guardRound': return (st.roundBest?.guards | 0) >= (task.n ?? 2);
    case 'doorOut': return (st.doorOut | 0) >= (task.n ?? 10);
    case 'onlyRows': return (st.axes?.row | 0) > 0 && !(st.axes?.col | 0);
    case 'onlyCols': return (st.axes?.col | 0) > 0 && !(st.axes?.row | 0);
    case 'parade': return (state.finale?.count | 0) >= (task.n ?? 6);
    case 'combo2': return (st.combos | 0) >= (task.n ?? 2);
    case 'specials': return (st.specials | 0) >= (task.n ?? 5);
  }
  return false;
}
// -> ids (i rekkefølgen fra masteryFor) for oppgavene som er klart; [] når spillet ikke er vunnet
export function masteryDone(state, tasks) {
  if (!state?.won) return [];
  const list = tasks ?? masteryFor(state.level);
  return (list ?? []).filter(t => masteryCheck(state, t)).map(t => t.id);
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
      case 'link': have = st.linked | 0; break;              // pass 6: figurer i kjeder (delvis uttelling)
      case 'square': have = st.squares; break;
      // pass 6: en superkombo teller +1 (delene som går med, var alt talt da de ble laget); med `kind` bare den typen
      case 'special': have = gl.kind ? (st.made?.[gl.kind] | 0) : (st.specials | 0) + (st.combos | 0); break;
      case 'combo': have = st.combos | 0; break;
      case 'wake': have = st.woken; break;
      case 'crate': have = st.crates; break;
      case 'paint': have = st.painted | 0; break;
      case 'home': have = st.home | 0; break;
      case 'guard': have = st.guards | 0; break;
      case 'umbrella': have = st.umbrellas | 0; break;
      case 'snow': have = st.snow | 0; break;
      case 'snowman': have = st.snowmen | 0; break;
      case 'pip': have = st.pips | 0; break;
    }
    return { ...gl, have, done: have >= gl.n };
  });
}
export function isWon(state) { return goalProgress(state).every(g => g.done); }
export function isOver(state) { return !!state.over; }
// Stjerner måler ferdighet, ikke flaks:
//  * Vanlige baner (`level.starRounds = [r2, r3]`): 1★ = alle mål nådd; 2★ = vunnet senest i runde r2; 3★ = senest i
//    runde r3. Festparaden og poengsummen teller ikke. Seier i en ekstra runde (fortsett etter tap) gir 1★.
//  * Dagens brett og baner uten starRounds: poenggrenser `stars:[s1,s2,s3]` som før (1★ krever at banen er vunnet).
export function starsFor(state) {
  if (!isWon(state)) return 0;
  const lv = state.level ?? {};
  const tg = !state.continueAfterWin ? starTargets(lv) : null;      // pass 8: én sannhet (levels.starTargets)
  if (tg) {
    const wr = state.wonRound ?? (state.round - 1);
    if (state.extraRounds && wr > (lv.rounds ?? state.rounds)) return 1;
    return 1 + (wr <= tg.two ? 1 : 0) + (wr <= tg.three ? 1 : 0);
  }
  const s = state.stars ?? lv.stars ?? [0, 0, 0];
  return Math.max(1, s.filter(x => state.score >= x).length);
}
// Tre korte tekster (engelsk, som resten av spillet) som forklarer hva hver stjerne krever.
export function starRules(level) {
  const lv = level ?? {};
  const tg = starTargets(lv);
  if (tg) {
    return ['Complete the goals', `Win by round ${tg.two}`, `Win by round ${tg.three}`];
  }
  const s = lv.stars ?? [0, 0, 0];
  return s.map((x, i) => (i === 0 && x <= 100 ? 'Complete the goals' : `Score ${fmt(x)}`));
}

// ---------------------------------------------------------------- «så nær»
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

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

// Måle-hjelp: hvor mye en tilstand `st` flytter målene som ikke var nådd (open) forbi basen (baseState).
// score = sum over mål av andelen av det som manglet (0..1 per mål); gains = [{type, color, n}].
const goalKey = g => g.type + ':' + (g.color ?? '') + (g.kind ? ':' + g.kind : '');
// Finere fremdrift for snø/snømenn (pass 4), så hint og «så nær» ser halve jobber: et snømann-treff er et halvt mål,
// ett av to snølag en halv celle. Alle andre mål: `have` som før.
function fineHave(st, g, have) {
  if (g.type === 'snowman') return Math.max(have, (st.stats.snowmanHits | 0) / SNOWMAN_HITS);
  if (g.type === 'pip') return Math.max(have, (st.stats.pipHits | 0) / PIP_HITS);
  if (g.type === 'snow' && st.snow && st.snowInit) {
    let f = 0;
    for (let r = 0; r < st.N; r++) for (let c = 0; c < st.N; c++) { const i = st.snowInit[r][c]; if (i > 0) f += (i - st.snow[r][c]) / i; }
    return Math.max(have, f);
  }
  if (g.type === 'rescue') {   // overtalte sta figurer i mål-fargen er halvveis reddet (de blir med neste gang)
    let f = 0;
    for (const row of st.grid) for (const t of row) if (t && t.convinced && !t.stubborn && (g.color == null || t.color === g.color)) f += 0.5;
    return have + f;
  }
  return have;
}
const FINE_TYPES = new Set(['snow', 'snowman', 'pip']);
// Pass 7: redningsmål teller også halvveis fremgang når brettet har sta figurer i mål-fargen (første treff overtaler dem).
const hasStubborn = (st, g) => g.type === 'rescue' && st.grid.some(row => row.some(t => t && t.stubborn && (g.color == null || t.color === g.color)));
function goalGainer(open, baseState) {
  const fineSet = new Set(open.filter(g => FINE_TYPES.has(g.type) || hasStubborn(baseState, g)).map(g => g.type));
  const FINE_TYPES_L = { has: t => fineSet.has(t) };
  const fine = fineSet.size > 0;
  const haves = st => new Map(goalProgress(st).map(g => [goalKey(g), fine && FINE_TYPES_L.has(g.type) ? [g.have, fineHave(st, g, g.have)] : g.have]));
  const baseHave = haves(baseState);
  return st => {
    let score = 0; const gains = [];
    const prog = haves(st);
    for (const g of open) {
      const k = goalKey(g);
      if (fine && FINE_TYPES_L.has(g.type)) {
        const [b, bf] = baseHave.get(k) ?? [0, 0], [p, pf] = prog.get(k) ?? [0, 0], need = Math.max(1, g.n - bf);
        const d = Math.min(pf, g.n) - Math.min(bf, g.n), dn = Math.min(p, g.n) - Math.min(b, g.n);
        if (d > 1e-9) {
          score += Math.min(d, need) / need;
          gains.push(dn > 0 ? { type: g.type, color: g.color, n: dn } : { type: g.type, color: g.color, n: 0, partial: true });
        }
        continue;
      }
      const b = baseHave.get(k) ?? 0, need = Math.max(1, g.n - b);
      const d = Math.min((prog.get(k) ?? 0), g.n) - Math.min(b, g.n);
      if (d > 0) { score += Math.min(d, need) / need; gains.push({ type: g.type, color: g.color, n: d, ...(g.kind ? { kind: g.kind } : {}) }); }
    }
    return { score, gains };
  };
}
// Alle enkelt-skyv fra `from` (lovlige, uten dubletter: et skyv som er det samme som et kortere andre veien hoppes over),
// hver kjørt gjennom resten av runden. -> [{f, gg, shift}]
// Pass 7: linkPot = true (link/kjede-mål åpent og minst to skyv igjen): hvert skyv får også `lp` = antall «ett steg fra
// en kjede» (nearLinks) på brettet rett etter skyvet, så hinten kan rangere kjede-oppsett foran spesialer/poeng.
function singleShifts(from, goalGain, linkPot = false) {
  const out = [];
  const lite = { ...from, undoStack: [] };          // raskere kloner (angre-stabelen trengs ikke)
  for (const axis of ['row', 'col']) for (let i = 0; i < from.N; i++) {
    if (!canShift(from, axis, i)) continue;
    const L = lineLength(from, axis, i), door = isDoorLine(from, axis, i);
    for (let st = -from.maxLen; st <= from.maxLen; st++) {
      if (!st) continue;
      if (!door && Math.abs(st) * 2 > L && st < 0) continue;  // samme som et kortere skyv andre veien
      if (!door && st % L === 0) continue;
      const t = cloneState(lite);
      if (!applyShift(t, axis, i, st)) continue;
      t.undoStack = [];
      const lp = linkPot ? nearLinks(t, 9).length : 0;
      const f = roundFeatures(resolveRound(t));
      out.push({ f, gg: goalGain(t), shift: { axis, idx: i, steps: st }, lp });
    }
  }
  return out;
}
// først: mest hjelp til mål som manglet; så: flest poeng (stabil rekkefølge ved likhet)
const better = (a, b) => !b || a.gg.score > b.gg.score + 1e-9 || (Math.abs(a.gg.score - b.gg.score) <= 1e-9 && a.f.points > b.f.points);
function bestSingleShift(from, goalGain) {
  let best = null;
  for (const c of singleShifts(from, goalGain)) if (better(c, best)) best = c;
  return best;
}

export function nearMiss(stateBeforeResolve) {
  const s0 = stateBeforeResolve;
  if (s0.over) return null;
  // ærlig (pass 5): både runden som ble spilt og alternativet vurderes med ukjent påfyll (blindState)
  const b0 = blindState(s0);
  const baseState = cloneState(b0);
  const base = roundFeatures(resolveRound(baseState));
  // mål som ikke er nådd før runden – en glipp teller bare hvis den hadde flyttet ett av disse
  const open = goalProgress(s0).filter(g => !g.done);
  const goalGain = goalGainer(open, baseState);
  let from = cloneState({ ...b0, undoStack: s0.undoStack });
  let instead = false;                       // pass 8: glippen er i stedet for det siste skyvet (alle var brukt)
  if (from.movesLeft <= 0) { if (!undo(from, { count: false })) return null; instead = true; }
  const best = bestSingleShift(from, goalGain);
  if (!best) return null;
  const delta = best.f.points - base.points;
  if (!best.gg.score && delta < 40) return null;
  const order = ['circus', 'conductor', 'postman', 'acrobat', 'bearer'];
  const newSpecial = order.find(k => best.f.specials.includes(k) && !base.specials.includes(k));
  let what, kind = 'points';
  if (best.f.chain > base.chain && best.f.chain >= 2) { what = `a chain ×${best.f.chain}`; kind = 'chain'; }
  else if (newSpecial) { what = (/^[AEIOU]/.test(SPECIAL_NAMES[newSpecial]) ? 'an ' : 'a ') + SPECIAL_NAMES[newSpecial]; kind = 'special'; }
  else if (best.f.casc > base.casc && best.f.casc >= 2) { what = `a cascade ×${best.f.casc}`; kind = 'combo'; }
  else if (best.f.sq > base.sq) { what = `a ${best.f.sq}×${best.f.sq} square`; kind = 'square'; }
  const text = what ? `1 slide away from ${what} (+${fmt(delta)})` : `1 slide away from +${fmt(delta)} points`;
  // strukturert for UI: kind, runden det gjaldt, og om glippen gjelder et mål som ikke er nådd (goal = måltypen)
  const openTypes = open.map(g => g.type);
  const goalType = { chain: 'chain', special: 'special', square: 'square', points: 'score', combo: 'score' }[kind];
  const out = { text, delta, shift: best.shift, kind, round: s0.round, goalScore: best.gg.score, gains: best.gg.gains.filter(g => !g.partial) };
  if (instead) out.instead = true;
  if (kind === 'chain') out.chain = best.f.chain;
  if (kind === 'special') out.special = newSpecial;
  if (kind === 'square') out.size = best.f.sq;
  if (kind === 'combo') out.cascade = best.f.casc;
  if (best.gg.gains.length) out.goal = best.gg.gains[0].type;
  else if (openTypes.includes(goalType)) out.goal = goalType;
  else if (kind === 'chain' && openTypes.includes('link')) out.goal = 'link';
  if (kind === 'points' && best.gg.gains.some(g => FINE_TYPES.has(g.type))) {
    // snø/snømann: si hva glippen hadde gjort for målet
    const g = best.gg.gains[0];
    out.text = g.type === 'snowman' ? (g.n > 0 ? `1 slide away from melting ${g.n === 1 ? 'a snowman' : g.n + ' snowmen'}` : '1 slide away from thawing a snowman')
      : (g.n > 0 ? `1 slide away from clearing ${plural(g.n, 'snowy square', 'snowy squares')}` : '1 slide away from clearing deep snow');
  }
  return out;
}

// Pass 8: skyvet i ord, til tips: «sliding column 3 down», «sliding row 2 right 3 steps» (1-basert; høyre/ned = +).
export function shiftText(shift) {
  if (!shift || (shift.axis !== 'row' && shift.axis !== 'col') || !(shift.steps | 0)) return '';
  const row = shift.axis === 'row', n = Math.abs(shift.steps | 0);
  return `sliding ${row ? 'row' : 'column'} ${(shift.idx | 0) + 1} ${shift.steps > 0 ? (row ? 'right' : 'down') : row ? 'left' : 'up'}${n > 1 ? ` ${n} steps` : ''}`;
}

// ---------------------------------------------------------------- hint
// Beste skyv fra nåværende tilstand (oppå skyvene som alt er gjort i runden): mest hjelp til mål som mangler, så flest
// poeng. Ser hele runden (også påfyll/kaskader), som nearMiss. Med minst to skyv igjen ser hinten to skyv frem: de
// HINT_TOP beste første skyvene (etter enkelt-skyv-vurderingen) prøves med alle andre skyv, og første skyv rangeres etter
// det beste som kan nås med to (mål først, så poeng). Trengs det andre skyvet for gevinsten, er det `followUp`.
// null når ingen skyv er igjen eller ingenting blir bedre enn å trykke «Done» nå.
// -> {axis, idx, steps, gains:[{type,color,n}], points, delta, goalScore, reason, followUp:{axis,idx,steps}|null}
export const HINT_TOP = 6;
const COLOR_PL = ['reds', 'yellows', 'greens', 'blues', 'purples', 'oranges'];
const COLOR_ONE = ['red', 'yellow', 'green', 'blue', 'purple', 'orange'];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const aName = k => (/^[AEIOU]/.test(SPECIAL_NAMES[k]) ? 'an ' : 'a ') + SPECIAL_NAMES[k];
// Ett mål-utslag som [verb-frase («Rescues 5 reds»), substantiv-frase («a rescue of 5 reds»)]. Pass 6: entall («1 blue»),
// ett ord for maling (Chalk / chalked squares), og «link» (figurer i kjeder).
function gainPhrase(g, f) {
  switch (g.type) {
    case 'square': { const w = g.n > 1 ? `${g.n} squares` : f.sq >= 3 ? `a ${f.sq}×${f.sq} square` : 'a 2×2 square'; return [`Makes ${w}`, w]; }
    case 'rescue': { if (g.partial) { const w = g.color == null ? 'stubborn figures' : `stubborn ${COLOR_PL[g.color] ?? 'figures'}`; return [`Talks round ${w} – they’ll come along next time`, `a pep talk for ${w}`]; }
      const w = g.color == null ? plural(g.n, 'figure', 'figures') : `${g.n} ${(g.n === 1 ? COLOR_ONE : COLOR_PL)[g.color] ?? 'figures'}`; return [`Rescues ${w}`, `a rescue of ${w}`]; }
    case 'chain': { const w = g.n > 1 ? `${g.n} chains` : 'a chain'; return [`Makes ${w}`, w]; }
    case 'link': return [`Joins ${plural(g.n, 'figure', 'figures')} in a chain`, `a chain of ${plural(g.n, 'figure', 'figures')}`];
    case 'special': {
      if (g.kind) { const nm = SPECIAL_NAMES[g.kind] ?? 'special figure'; const w = g.n > 1 ? `${g.n} ${nm === 'Circus' ? 'Circuses' : nm + 's'}` : aName(g.kind); return [`Makes ${w}`, w]; }
      const k = f.specials[0]; const w = g.n > 1 ? `${g.n} special figures` : k ? aName(k) : 'a special figure'; return [`Makes ${w}`, w];
    }
    case 'combo': return [g.n > 1 ? `Makes ${g.n} super combos` : 'Makes a super combo', g.n > 1 ? `${g.n} super combos` : 'a super combo'];
    case 'wake': return [`Wakes ${plural(g.n, 'sleeper', 'sleepers')}`, g.n > 1 ? `${g.n} wake-up calls` : 'a wake-up call'];
    case 'crate': return [`Smashes ${plural(g.n, 'crate', 'crates')}`, g.n > 1 ? `${g.n} crate smashes` : 'a crate smash'];
    case 'guard': return [`Sends ${plural(g.n, 'guard', 'guards')} off duty`, g.n > 1 ? `${g.n} guard changes` : 'a guard change'];
    case 'umbrella': return [`Pops ${plural(g.n, 'umbrella', 'umbrellas')}`, g.n > 1 ? `${g.n} umbrella pops` : 'an umbrella pop'];
    case 'paint': return [`Chalks ${plural(g.n, 'square', 'squares')}`, `${plural(g.n, 'chalked square', 'chalked squares')}`];
    case 'home': return [g.n > 1 ? `Brings ${g.n} travellers home` : 'Brings a traveller home', g.n > 1 ? `${g.n} homecomings` : 'a homecoming'];
    case 'snow': if (g.partial) return ['Digs into the deep snow', 'a dig into the deep snow'];
      return [`Clears ${plural(g.n, 'snowy square', 'snowy squares')}`, `${plural(g.n, 'cleared snowy square', 'cleared snowy squares')}`];
    case 'snowman': if (g.partial) return ['Thaws a snowman halfway', 'a snowman thaw'];
      return [g.n > 1 ? `Melts ${g.n} snowmen` : 'Melts a snowman', g.n > 1 ? `${g.n} melted snowmen` : 'a melted snowman'];
    case 'pip': if (g.partial) return ['Tags Pip – once more and he’s caught', 'a tag on Pip'];
      return [g.n > 1 ? `Catches ${g.n} Pips` : 'Catches Pip', g.n > 1 ? `${g.n} Pip catches` : 'Pip’s capture'];
  }
  return null;
}
// Hva et skyv gjør (de to første målene det flytter), som [verb-frase, substantiv-frase]. Bare det skyvet (eller de to
// skyvene) faktisk gir på det synlige brettet – aldri mer. «Rescues 4 reds and 4 yellows», «Wakes 2 sleepers and
// rescues 3 reds».
function hintPhrase(gains, f, delta) {
  const ps = (gains ?? []).filter(g => g.type !== 'score').map(g => gainPhrase(g, f)).filter(Boolean).slice(0, 2);
  if (ps.length === 2) {
    const [[v1, n1], [v2, n2]] = ps, w1 = v1.split(' ')[0], w2 = v2.split(' ')[0];
    const verb = w1 === w2 ? `${v1} and ${v2.slice(w2.length + 1)}` : `${v1} and ${v2[0].toLowerCase()}${v2.slice(1)}`;
    const pre = 'a rescue of ', noun = n1.startsWith(pre) && n2.startsWith(pre) ? `${n1} and ${n2.slice(pre.length)}` : `${n1} and ${n2}`;
    return [verb, noun];
  }
  if (ps.length === 1) return ps[0];
  if (f.chain >= 2) return [`Makes a chain ×${f.chain}`, `a chain ×${f.chain}`];
  if (f.specials.length) return [`Makes ${aName(f.specials[0])}`, aName(f.specials[0])];
  if (f.casc >= 2) return [`Starts a cascade ×${f.casc}`, `a cascade ×${f.casc}`];
  return [`+${fmt(delta)} points`, `${fmt(delta)} more points`];
}
// setup = gevinsten trenger det neste skyvet (followUp). Pass 6: gir det viste skyvet alene alt noe for målene
// (now), sies det først: «Brings a traveller home – even more with your next slide»; ellers «Sets up … with your next slide».
function hintReason(gains, f, delta, setup, now) {
  const [verb, noun] = hintPhrase(gains, f, delta);
  if (!setup) return verb;
  const nowGoal = (now?.gains ?? []).filter(g => g.type !== 'score' && !g.partial);
  if (nowGoal.length) return `${hintPhrase(nowGoal, now.f, now.delta)[0]} – even more with your next slide`;
  return `Sets up ${noun} with your next slide`;
}
// Ærlig simulering (pass 5): en kopi der påfyllet er nøytrale plassholdere (se fillBoard), uten nye reisende/sjeldne.
// Det som skjer i en «blind» runde er nøyaktig det spilleren kan se: treffene på brettet, spesialene som går av,
// og treff fra brikker som allerede står på brettet og dyttes på plass av påfyllet.
export function blindState(state) {
  const t = cloneState({ ...state, undoStack: [] });
  t.blind = true; t.rarePool = [];
  if (t.travellers) t.travellers.left = 0;
  return t;
}
export function hint(state) {
  if (!state || state.over || state.movesLeft <= 0) return null;
  const bs = blindState(state);
  const baseState = cloneState(bs);
  const base = roundFeatures(resolveRound(baseState));
  const open = goalProgress(state).filter(g => !g.done);
  const gain = goalGainer(open, baseState);
  // pass 7: på kjede-baner rangeres skyv som gjør en kjede mulig med neste skyv (nearLinks) foran spesialer/poeng
  const linkPot = state.movesLeft >= 2 && open.some(g => g.type === 'link' || g.type === 'chain');
  const firsts = singleShifts(bs, gain, linkPot);
  if (!firsts.length) return null;
  let best = null;           // {first, plan:{f, gg}, follow}
  const rank = (a, b) => (a.gg.score > b.gg.score + 1e-9 ? -1 : b.gg.score > a.gg.score + 1e-9 ? 1
    : linkPot && a.lp !== b.lp ? b.lp - a.lp : a.f.points > b.f.points ? -1 : b.f.points > a.f.points ? 1 : 0);
  const ranked = firsts.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c, b.c) || a.i - b.i);
  for (const [k, { c }] of ranked.entries()) {
    let plan = c, follow = null;
    if (state.movesLeft >= 2 && k < HINT_TOP) {
      const pre = cloneState(bs);
      applyShift(pre, c.shift.axis, c.shift.idx, c.shift.steps);
      const second = bestSingleShift(pre, gain);
      if (second && better(second, c) && second.gg.score > c.gg.score + 1e-9) { plan = second; follow = second.shift; }
      else if (second && !(c.gg.score > 0) && second.gg.score <= 1e-9 && second.f.points > c.f.points + 40) { plan = second; follow = second.shift; }
    }
    if (!best || better(plan, best.plan)) best = { first: c, plan, follow };
  }
  const { first, plan, follow } = best;
  const delta = plan.f.points - base.points;
  // pass 7: ingen to-skyvsplan flytter et mål, men en reisende kan gå hjem over flere skyv → vis den veien i stedet for poeng
  if (!(plan.gg.score > 0) && open.some(g => g.type === 'home')) {
    const tp = travellerPlan(state, bs, gain, base);
    if (tp) return tp;
  }
  if (!(plan.gg.score > 0) && delta <= 0) return null;
  // what = det det viste skyvet gir alene (for UI som vil si mer); reason = én kort, ærlig setning
  let reason = hintReason(plan.gg.gains, plan.f, delta, !!follow, { gains: first.gg.gains, f: first.f, delta: first.f.points - base.points });
  reason = eagerReason(state, plan.gg.gains, reason);
  return { ...first.shift, gains: plan.gg.gains, points: plan.f.points, delta, goalScore: plan.gg.score,
    reason, followUp: follow,
    now: { gains: first.gg.gains, points: first.f.points, cascades: first.f.casc } };
}
// Pass 7: «Rescues 1 blue» sies høyst to ganger mens fargen er ivrig (≤ EAGER_MAX mangler); deretter forklarer hinten
// regelen: «2 blues left – they’ll hop into any match next to them». Telles i state.hintSaid (følger tilstanden).
function eagerReason(state, gains, reason) {
  const need = eagerNeed(state);
  const goalGains = (gains ?? []).filter(g => g.type !== 'score');
  if (!need.size || !goalGains.length || !goalGains.every(g => g.type === 'rescue' && need.has(g.color))) return reason;
  const said = (state.hintSaid ||= {});
  const n = said[reason] | 0;
  said[reason] = n + 1;
  if (n < 2) return reason;
  const col = goalGains[0].color, k = need.get(col);
  return k === 1 ? `1 ${COLOR_ONE[col] ?? 'figure'} left – it’ll hop into any match next to it`
    : `${k} ${COLOR_PL[col] ?? 'figures'} left – they’ll hop into any match next to them`;
}
// Pass 7: reisende-rute. For hver reisende: skyv kolonnen hans ned (eller opp og rundt kanten når linjen ikke har dører)
// til nederste celle; færrest skyv vinner (likt: ned før opp, så øverst-venstre reisende). Når ruten får plass i skyvene
// som er igjen, simuleres hele ruten (blind) og må bringe noen hjem; ellers vises første skyv på veien.
// -> hint-objekt med plan:[{axis,idx,steps}…], slides (antall skyv i ruten) og reason «3 slides: walk a traveller home» /
// «Walks a traveller 2 rows closer to home».
function travellerPlan(state, bs, gain, base) {
  const N = state.N, g = bs.grid, opts = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (!g[r][c]?.home || !canShift(bs, 'col', c)) continue;
    const cells = hasVoid(bs) ? lineCellsLive(bs, 'col', c) : lineCells(N, 'col', c);
    const pos = cells.findIndex(([a]) => a === r), L = cells.length;
    if (pos < 0 || pos === L - 1) continue;
    const door = isDoorLine(bs, 'col', c);
    for (const [dir, dist] of [[1, L - 1 - pos], [-1, pos + 1]]) {
      if (dir < 0 && door) continue;
      if (!hasVoid(bs) || dist % L) opts.push({ c, r, dir, dist, n: Math.ceil(dist / state.maxLen) });
    }
  }
  if (!opts.length) return null;
  opts.sort((a, b) => a.n - b.n || b.dir - a.dir || a.r - b.r || a.c - b.c);
  for (const o of opts) {
    const steps = [], plan = [];
    for (let left = o.dist; left > 0; left -= state.maxLen) steps.push(o.dir * Math.min(state.maxLen, left));
    const t = cloneState(bs);
    for (const st of steps.slice(0, state.movesLeft)) { if (!applyShift(t, 'col', o.c, st)) break; plan.push({ axis: 'col', idx: o.c, steps: st }); }
    if (!plan.length) continue;
    t.undoStack = [];
    const f = roundFeatures(resolveRound(t)), gg = gain(t);
    const whole = o.n <= state.movesLeft;
    if (whole && !gg.gains.some(x => x.type === 'home')) continue;   // ruten bringer ham ikke hjem likevel (blokkert/flyttet)
    const rows = Math.abs(plan.reduce((a, p) => a + p.steps, 0));
    const reason = whole ? (o.n === 1 ? 'Brings a traveller home' : `${o.n} slides: walk a traveller home`)
      : `Walks a traveller ${rows === 1 ? '1 row' : rows + ' rows'} closer to home`;
    return { ...plan[0], gains: whole ? gg.gains : [{ type: 'home', n: 0, partial: true }], points: f.points, delta: f.points - base.points,
      goalScore: whole ? gg.score : 0, reason, followUp: plan[1] ?? null, plan, slides: o.n, traveller: [o.r, o.c],
      now: { gains: [], points: 0, cascades: 0 } };
  }
  return null;
}

// ---------------------------------------------------------------- forhåndsvisning mens man drar (pass 5)
// Billig analyse av brettet SLIK DET STÅR (skyvet er allerede gjort): bare synlig informasjon, ingen påfyll/RNG.
// -> { matches:[cells], specials:[{r,c,kind}] (spesialer som DANNES av treffene), superCombos:[{cells:[[r,c],[r,c]],
//      key, name}] (to spesialer som smelter sammen når treffet går), hits:[{r,c,type}] (hindringer treffene når:
//      'wake'|'crate'|'guard'|'snowman'|'stubborn'|'umbrella'|'snow'|'splash'|'pip'|'hop') }
// Følger runCascades/fireQueue/settle for første treff-steg, så det som vises er nøyaktig det som skjer først.
// Pass 7: også `deliveries: [{r, c, to:[r,c], cells}]` (Postmenn som går av: hvor de leverer) og `nearLinks` (se under).
export function dragPreview(state) {
  const out = { matches: [], specials: [], superCombos: [], hits: [], deliveries: [], nearLinks: [] };
  if (!state?.grid) return out;
  const N = state.N, g = state.grid, idx = (r, c) => r * N + c;
  const { groups } = findGroups(matchColors(g));
  out.nearLinks = nearLinks(state);
  if (!groups.length) return out;
  const removed = new Set(), hitKeys = new Set(), fired = [];
  const hit = (r, c, type) => { const k = type + idx(r, c); if (!hitKeys.has(k)) { hitKeys.add(k); out.hits.push({ r, c, type }); } };
  const noSp = !!state.level?.noSpecials;
  groups.forEach((gr, gi) => {
    out.matches.push(gr.cells.map(x => x.slice()));
    const kind = noSp ? null : specialKindFor(gr, state.level);
    let made = null;
    if (kind) {
      made = specialCell(g, gr, kind);
      if (made) out.specials.push({ r: made[0], c: made[1], kind });
    }
    for (const [r, c] of gr.cells) {
      const t = g[r][c];
      if (t.stubborn) { hit(r, c, 'stubborn'); continue; }
      if (t.umbrella) { hit(r, c, 'umbrella'); continue; }
      if (made && made[0] === r && made[1] === c) continue;      // cellen som blir en ny spesial, beholder snøen
      if (state.snow?.[r]?.[c] > 0) hit(r, c, 'snow');
      removed.add(idx(r, c));
      if (t.kind !== 'normal') fired.push({ r, c, t, gi });
    }
  });
  // pass 6: «de siste få» – nabocellene som skvettes rene (paint/snow), type 'splash'
  const fewP = state.paint && fewLeft(state, 'paint'), fewW = state.snow && fewLeft(state, 'snow');
  const inMatch = new Set(groups.flatMap(gr => gr.cells.map(([r, c]) => idx(r, c))));
  if (fewP || fewW) for (const gr of groups) for (const [r, c] of gr.cells) for (const [dr, dc] of DIRS4) {
    const rr = r + dr, cc = c + dc;
    if (!inside(N, rr, cc) || isVoid(state, rr, cc) || inMatch.has(idx(rr, cc))) continue;
    if ((fewP && !state.paint[rr][cc]) || (fewW && state.snow[rr][cc] > 0)) hit(rr, cc, 'splash');
  }
  // naboer til fjernede celler (som settle): sovende, kasser, vakter, snømenn
  for (const k of removed) {
    const r = (k / N) | 0, c = k % N;
    for (const [dr, dc] of DIRS4) {
      const rr = r + dr, cc = c + dc;
      if (!inside(N, rr, cc) || removed.has(idx(rr, cc))) continue;
      const t = g[rr][cc]; if (!t) continue;
      if (t.sleep) hit(rr, cc, 'wake'); else if (t.crate) hit(rr, cc, 'crate'); else if (t.guard) hit(rr, cc, 'guard'); else if (t.snowman) hit(rr, cc, 'snowman');
      else if (t.pip) hit(rr, cc, 'pip');
    }
  }
  // pass 7: «de ivrige siste» som hopper inn (høyst så mange som mangler per farge)
  const need = eagerNeed(state);
  if (need.size) {
    for (const k of removed) { const t = g[(k / N) | 0][k % N]; if (t && need.has(t.color)) need.set(t.color, need.get(t.color) - 1); }
    for (const k of removed) {
      const r = (k / N) | 0, c = k % N;
      for (const [dr, dc] of DIRS4) {
        const rr = r + dr, cc = c + dc;
        if (!inside(N, rr, cc) || removed.has(idx(rr, cc)) || inMatch.has(idx(rr, cc)) || hitKeys.has('hop' + idx(rr, cc))) continue;
        const t = g[rr][cc];
        if (eagerOk(t) && need.get(t.color) > 0) { need.set(t.color, need.get(t.color) - 1); hit(rr, cc, 'hop'); }
      }
    }
  }
  // superkombo: en spesial som går av med en annen spesial i samme treffgruppe, eller med en levende spesial inntil seg
  const paired = new Set();
  for (const s of fired) {
    if (paired.has(idx(s.r, s.c))) continue;
    const cands = [];
    for (const q of fired) if (q !== s && !paired.has(idx(q.r, q.c)) && (q.gi === s.gi || Math.abs(q.r - s.r) + Math.abs(q.c - s.c) === 1))
      cands.push({ r: q.r, c: q.c, t: q.t, d: Math.abs(q.r - s.r) + Math.abs(q.c - s.c) === 1 ? 0 : 1 });
    for (const [dr, dc] of DIRS4) {
      const rr = s.r + dr, cc = s.c + dc;
      if (!inside(N, rr, cc) || removed.has(idx(rr, cc)) || paired.has(idx(rr, cc))) continue;
      const t = g[rr][cc];
      if (isLiveSpecial(t) && !t.stubborn) cands.push({ r: rr, c: cc, t, d: 0 });
    }
    if (!cands.length) continue;
    cands.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
    const p = cands[0], key = comboKey(s.t.kind, p.t.kind);
    paired.add(idx(s.r, s.c)); paired.add(idx(p.r, p.c));
    out.superCombos.push({ cells: [[s.r, s.c], [p.r, p.c]], key, name: COMBOS[key]?.name ?? 'Super combo' });
  }
  // pass 7: Postmenn som går av alene – hvor de leverer (samme regel som i runden; cellene i treffene regnes som tatt)
  for (const s of fired) {
    if (s.t.kind !== 'postman' || paired.has(idx(s.r, s.c))) continue;
    const a = specialArea(state, 'postman', s.r, s.c, s.t.color, inMatch);
    out.deliveries.push({ r: s.r, c: s.c, to: a.to.slice(), cells: a.map(x => x.slice()) });
  }
  return out;
}

// ---- pass 7: «ett steg fra en kjede» (nearLinks). Kjeder (rekker av ulik farge ende mot ende) som ett skyv på ±1 til
// (en hvilken som helst lovlig linje: ikke låst, ikke dør, ikke void-linje < 2) ville lage, og der minst én av rekkene
// finnes på brettet nå. -> [{axis, idx, steps, cells:[[r,c]…] (kjeden ETTER det skyvet), links (rekker i kjeden),
// runs:[[[r,c]…]…] (hver rekke for seg, etter skyvet)}], høyst 3, flest ledd først. Bare synlig informasjon.
export const NEAR_LINKS_MAX = 3;
function shiftColors(state, cg, axis, idx, steps) {
  const cells = hasVoid(state) ? lineCellsLive(state, axis, idx) : lineCells(state.N, axis, idx);
  const out = cg.map(row => row.slice()), L = cells.length, line = cells.map(([r, c]) => cg[r][c]);
  for (let i = 0; i < L; i++) { const j = (((i + steps) % L) + L) % L; const [r, c] = cells[j]; out[r][c] = line[i]; }
  return out;
}
export function nearLinks(state, max = NEAR_LINKS_MAX) {
  if (!state?.grid) return [];
  const N = state.N, cg = matchColors(state.grid), runs = findRuns(cg);
  if (!runs.length) return [];
  const key = u => `${u.r},${u.c},${u.w},${u.h},${u.v}`;
  const now = new Set(runs.map(key)), chainedNow = new Set(findChains(runs).flatMap(ch => ch.parts.map(key)));
  const found = new Map();
  for (const axis of ['row', 'col']) for (let i = 0; i < N; i++) {
    if (isDoorLine(state, axis, i) || isLocked(state, axis, i) || (hasVoid(state) && lineLength(state, axis, i) < 2)) continue;
    for (const steps of [-1, 1]) {
      const cg2 = shiftColors(state, cg, axis, i, steps);
      for (const ch of findChains(findRuns(cg2))) {
        if (!ch.parts.some(u => now.has(key(u))) || ch.parts.every(u => chainedNow.has(key(u)))) continue;
        const sig = ch.parts.map(key).join('|');
        const prev = found.get(sig);
        if (prev && prev.links >= ch.parts.length) continue;
        const runCells = ch.parts.map(u => { const a = []; for (let y = 0; y < u.h; y++) for (let x = 0; x < u.w; x++) a.push([u.r + y, u.c + x]); return a; });
        found.set(sig, { axis, idx: i, steps, cells: runCells.flat(), links: ch.parts.length, runs: runCells });
      }
    }
  }
  return [...found.values()].sort((a, b) => b.links - a.links || b.cells.length - a.cells.length).slice(0, max);
}

// «Så nær» – ærlig: et tapt spill er bare «så nær» når det som manglet er lite. goalFraction = hvor stor andel av
// målene som er nådd (snitt over målene, 0..1). soClose(state, near): tapt, og glippen (near.gains) dekker minst
// SO_CLOSE (60 %) av det som mangler – eller det mangler svært lite (hvert mål som ikke er nådd, er ≥ 90 % nådd).
export const SO_CLOSE = 0.6;
export function goalFraction(state) {
  const gp = goalProgress(state);
  if (!gp.length) return 1;
  return gp.reduce((a, g) => a + Math.min(1, g.n > 0 ? g.have / g.n : 1), 0) / gp.length;
}
export function soClose(state, near) {
  if (!state || state.won) return false;
  const miss = goalProgress(state).filter(g => !g.done);
  if (!miss.length) return false;
  if (miss.every(g => g.n > 0 && g.have / g.n >= 0.9)) return true;
  if (!near?.gains?.length) return false;
  let need = 0, reach = 0;
  for (const g of miss) {
    const m = g.n - g.have; need += m / g.n;
    const got = near.gains.filter(x => x.type === g.type && (x.color ?? null) === (g.color ?? null)).reduce((a, x) => a + (x.n | 0), 0);
    reach += Math.min(m, got) / g.n;
  }
  return need > 0 && reach / need >= SO_CLOSE;
}

// ---------------------------------------------------------------- rundeoppsummering
// res = resolveRound(...)-resultatet, before = cloneState før resolveRound, after = tilstanden etter.
// gains = fremdrift i runden for mål som ikke var nådd før runden (n = økning i `have`, ikke over målet).
export function summarizeRound(res, before, after) {
  const out = { matches: 0, bestChain: 1, squares: 0, specials: 0, combos: 0, cascades: 0, points: 0, gains: [], snow: 0, snowmen: 0 };
  if (!res) return out;
  for (const e of res.events ?? []) {
    if (e.type === 'snow') { out.snow += e.cells.filter(x => !x[2]).length; continue; }
    if (e.type === 'snowman') { out.snowmen += (e.left ?? []).filter(x => !x).length; continue; }
    if (e.type === 'cascade') out.cascades = Math.max(out.cascades, e.level);
    else if (e.type === 'match') for (const gr of e.groups) { out.matches++; out.bestChain = Math.max(out.bestChain, gr.chain | 0 || 1); if (gr.sq >= 2) out.squares++; }
    else if (e.type === 'specialCreated') out.specials++;
    else if (e.type === 'combo') out.combos++;
  }
  out.points = res.roundPoints ?? res.points ?? 0;
  if (before && after) {
    const prev = new Map(goalProgress(before).map(g => [goalKey(g), g]));
    for (const g of goalProgress(after)) {
      const b = prev.get(goalKey(g));
      if (!b || b.done) continue;
      const n = Math.min(g.have, g.n) - Math.min(b.have, g.n);
      if (n > 0) out.gains.push({ type: g.type, color: g.color, n, ...(g.kind ? { kind: g.kind } : {}) });
    }
  }
  return out;
}

// ================================================================ pass 8
// ---- Encore: samme bane med ett skyv mindre per runde (gullramme på kartet). Ingen medaljer/stjerner å hente der;
// resultatet lagres bare med store.recordEncore. store.encoreOk(level) sier hvor den tilbys.
export function encoreLevel(level) {
  return { ...level, moves: Math.max(1, (level.moves | 0) - 1), encore: true, noMastery: true, noLucky: true };
}

// ---- lagre et spill midt i og fortsette senere. snapshotGame(state) -> rent JSON-objekt; restoreGame(level, snap) ->
// tilstand med nøyaktig samme fortsettelse (samme påfyll, dører, Pip, sjeldne), eller null når banen er endret siden
// eller øyeblikksbildet er ugyldig. Angre-stabelen lagres ikke (starter tom). Alt fast (void, dører, mål, …) kommer fra
// banen; bare det som endrer seg i spillet leses – og kontrolleres – fra bildet.
export const SNAP_V = 1;
const LEVEL_SIG = ['id', 'N', 'C', 'moves', 'maxLen', 'rounds', 'seed', 'layout', 'doors', 'goals', 'bank', 'travellers', 'specials', 'noSpecials',
  'postman', 'noUndo', 'starRounds', 'noLastFew', 'noEager', 'encore', 'continueAfterWin'];
export function levelSig(level) {
  return seedToInt(JSON.stringify(LEVEL_SIG.map(k => level?.[k] ?? null))).toString(36);
}
const json = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const SNAP_NUMS = ['round', 'rounds', 'movesLeft', 'score', 'bank', 'bankStart', 'nextId', 'extraMoves', 'attempt', 'rareSpawned'];
const SNAP_OPT = ['wonRound', 'extraRounds'];
const SNAP_RNG = ['rng', 'rngIncoming', 'rareRng', 'pipRng'];
export function snapshotGame(state) {
  if (!state?.grid || state.blind) return null;
  const out = { v: SNAP_V, sig: levelSig(state.level), over: !!state.over, won: !!state.won, cont: !!state.continueAfterWin, rng: {} };
  for (const k of SNAP_NUMS) out[k] = state[k] ?? 0;
  for (const k of SNAP_OPT) if (state[k] != null) out[k] = state[k];
  for (const k of SNAP_RNG) if (state[k]) out.rng[k] = state[k].s >>> 0;
  out.grid = json(state.grid); out.stats = json(state.stats); out.log = json(state.log);
  for (const k of ['paint', 'snow', 'startSpecial', 'startSpecials', 'pipNext', 'lucky', 'hintSaid', 'finale']) if (state[k] != null) out[k] = json(state[k]);
  if (state.finaleDone) out.finaleDone = true;
  if (state.travellers) out.travLeft = state.travellers.left | 0;
  return out;
}
const plainObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const cnt = v => Number.isInteger(v) && v >= 0 && v <= 1e9;
const badKey = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
// tall, korte tekster og lister/objekter av det samme – ellers undefined (hele bildet forkastes)
function cleanJson(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string') return v.length <= 300 ? v : undefined;
  if (depth > 4 || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) { if (v.length > 400) return undefined; const a = v.map(x => cleanJson(x, depth + 1)); return a.includes(undefined) ? undefined : a; }
  const o = {}, ks = Object.keys(v); if (ks.length > 80) return undefined;
  for (const k of ks) { if (badKey(k)) return undefined; const x = cleanJson(v[k], depth + 1); if (x === undefined) return undefined; o[k] = x; }
  return o;
}
const TILE_BOOL = ['sleep', 'stubborn', 'crate', 'umbrella', 'guard', 'home', 'pip', 'convinced'];
function cleanTile(t, C) {
  if (!plainObj(t) || !cnt(t.id) || t.id < 1 || !Number.isInteger(t.color) || t.color < 0 || t.color >= C) return null;
  if (t.kind !== 'normal' && !Object.hasOwn(SPECIAL_NAMES, t.kind)) return null;
  const o = cleanJson(t); if (!o) return null;
  for (const k of TILE_BOOL) if (k in o && typeof o[k] !== 'boolean') return null;
  if ('snowman' in o && !(cnt(o.snowman) && o.snowman <= SNOWMAN_HITS)) return null;
  if ('pipHits' in o && !(cnt(o.pipHits) && o.pipHits <= PIP_HITS)) return null;
  if ('rare' in o && !Object.hasOwn(RARE_BY_ID, o.rare)) return null;
  if (o.blind) return null;
  return o;
}
export function restoreGame(level, snap) {
  try {
    if (!level || !plainObj(snap) || snap.v !== SNAP_V || snap.sig !== levelSig(level) || !plainObj(snap.rng)) return null;
    const s = newGame(level, { continueAfterWin: !!snap.cont, attempt: cnt(snap.attempt) ? snap.attempt : 0, lucky: false });
    const N = s.N;
    for (const k of SNAP_NUMS) { if (!(k === 'score' ? Number.isFinite(snap[k]) && snap[k] >= 0 : cnt(snap[k]))) return null; s[k] = snap[k]; }
    if (s.round < 1 || s.rounds < 1 || s.rounds > (level.rounds ?? 10) + 20 || s.round > s.rounds + 1 || s.movesLeft > s.moves + s.bankMax + 20 || s.nextId < 1) return null;
    for (const k of SNAP_OPT) { delete s[k]; if (snap[k] != null) { if (!cnt(snap[k])) return null; s[k] = snap[k]; } }
    for (const k of SNAP_RNG) if (s[k]) { if (!cnt2(snap.rng[k])) return null; s[k] = rngFromState(snap.rng[k]); }
    // brettet
    if (!Array.isArray(snap.grid) || snap.grid.length !== N) return null;
    const ids = new Set(); let maxId = 0;
    const grid = [];
    for (let r = 0; r < N; r++) {
      if (!Array.isArray(snap.grid[r]) || snap.grid[r].length !== N) return null;
      const row = [];
      for (let c = 0; c < N; c++) {
        const t = snap.grid[r][c];
        if (s.void[r][c]) { if (t) return null; row.push(null); continue; }
        const q = cleanTile(t, s.C); if (!q || ids.has(q.id)) return null;
        ids.add(q.id); maxId = Math.max(maxId, q.id); row.push(q);
      }
      grid.push(row);
    }
    if (s.nextId <= maxId) return null;
    s.grid = grid;
    // lag over brettet (kritt, snø)
    const layer = (k, ok) => {
      if (!s[k]) return true;
      const a = snap[k]; if (!Array.isArray(a) || a.length !== N || !a.every(row => Array.isArray(row) && row.length === N && row.every(ok))) return false;
      s[k] = a.map(row => row.slice()); return true;
    };
    if (!layer('paint', x => typeof x === 'boolean') || !layer('snow', x => cnt(x) && x <= 2)) return null;
    // tellere
    const st = cleanJson(snap.stats);
    if (!plainObj(st) || !Array.isArray(st.removedByColor) || st.removedByColor.length !== s.C || !st.removedByColor.every(cnt)) return null;
    for (const k of Object.keys(s.stats)) {
      const a = s.stats[k], b = st[k];
      if (b === undefined) continue;
      if (typeof a === 'number' ? !Number.isFinite(b) : Array.isArray(a) ? !Array.isArray(b) : plainObj(a) ? !plainObj(b) : false) return null;
    }
    for (const k of ['axes', 'roundBest', 'combosSeen', 'boosterKinds']) if (st[k] !== undefined && !plainObj(st[k])) return null;
    st.rares = (st.rares ?? []).filter(id => Object.hasOwn(RARE_BY_ID, id));
    s.stats = { ...s.stats, ...st };
    const log = cleanJson(snap.log); if (!Array.isArray(log) || !log.every(plainObj)) return null;
    s.log = log;
    if (s.travellers) { if (!cnt(snap.travLeft)) return null; s.travellers.left = snap.travLeft; }
    for (const k of ['startSpecial', 'startSpecials', 'pipNext', 'lucky', 'hintSaid', 'finale']) {
      delete s[k];
      if (snap[k] == null) continue;
      const v = cleanJson(snap[k]); if (v === undefined || typeof v !== 'object') return null;
      s[k] = v;
    }
    if (s.pipRng) {
      if (!Array.isArray(s.pipNext) || !s.pipNext.every(p => plainObj(p) && Object.hasOwn(PIP_DIRS, p.dir) && cnt(p.tileId))) return null;
      s.pipNext = s.pipNext.map(p => ({ tileId: p.tileId, dir: p.dir, dr: PIP_DIRS[p.dir][0], dc: PIP_DIRS[p.dir][1] }));
    }
    if (s.lucky && !Object.hasOwn(LUCKY, s.lucky.id)) return null;
    if (s.startSpecials && !Array.isArray(s.startSpecials)) return null;
    s.over = !!snap.over; s.won = !!snap.won;
    if (snap.finaleDone) s.finaleDone = true;
    s.undoStack = [];
    refreshFew(s);
    return s;
  } catch (e) { return null; }
}
const cnt2 = v => Number.isInteger(v) && v >= 0 && v <= 0xffffffff;      // RNG-tilstand (32 bit)

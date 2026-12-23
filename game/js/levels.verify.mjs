// Verifiserer banene i levels.js med motoren: boter søker etter skyv-sekvenser og sjekker at hver bane kan vinnes
// og at stjernegrensene er rimelige.
//
// Kjør:  node game/js/levels.verify.mjs              alle baner + dagens brett
//        node game/js/levels.verify.mjs 7 12         bare bane 7 og 12
//        node game/js/levels.verify.mjs --calib      vis fremdrift per runde (til kalibrering av mål)
//        node game/js/levels.verify.mjs --daily=40   dagens brett over 40 datoer
//
// To boter:
//  * «Spiller» (menneskelignende): ser bare det et menneske ser – treffene som står på brettet etter skyvene, ikke påfyllet.
//    Innen runden søker den skyv-sekvenser (grådig + stråle, W beste del-sekvenser per dybde) og velger sekvensen med best
//    synlig verdi: treffpoeng, kjeder, kvadrater, spesialer som utløses/lages, fremdrift mot målene, spart skyv (+50) og
//    perfekt runde (+100). Kjøres på banens frø og på K andre frø (annet påfyll), så vi ser hvor flaksavhengig banen er.
//  * «Framsyn» (øvre grense): stråle-søk som ser hele rundens resultat (også kaskader fra påfyllet) og holder de B beste
//    tilstandene mellom rundene. Vunne tilstander lagres mens søket fortsetter med de ikke-vunne, så den finner også
//    «vent med siste mål til et stort treff». Brukes til å bevise at 3 stjerner faktisk er mulig på banens frø.
//
// Poengene teller med Festparaden (engine.finale) når banen vinnes før siste runde – slik som i spillet.
//
// Krav per bane (ellers FEIL). Banene skal være vinnbare, men knappe:
//  - Spiller vinner på banens frø.
//  - Vanlig bane: Spiller vinner på 72–96 % av de andre frøene (kapittel 1: ≥ 80 %), og median seiersrunde er
//    nest siste eller siste runde (kapittel 1: tidligst to før siste).
//  - Toppbane (level.hard, omtrent hver 5. bane): vinner på 50–82 % av frøene, median seiersrunde ≥ nest siste.
//  - s1 < s2 < s3, s1 ≤ poengmålet.
//  - 3 stjerner mulig: Spiller når s3 på minst ett frø, og s3 ≤ framsyns beste på banens frø (når Framsyn vinner).
//  - 3 stjerner krevende: Spiller når s3 på høyst 50 % av frøene.
//  - 2 stjerner rimelig: Spiller når s2 på 30–85 % av frøene.

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import * as E from './engine.js';
import { LEVELS, dailyLevel, CHAPTERS, DAILY } from './levels.js';

const SELF = fileURLToPath(import.meta.url);
const K_SEEDS = 20;

// ------------------------------------------------------------------ felles
function shiftsFor(s) {
  const out = [];
  for (const axis of ['row', 'col']) for (let i = 0; i < s.N; i++) {
    if (!E.canShift(s, axis, i)) continue;
    const door = (axis === 'row' ? s.doors.rows : s.doors.cols).has(i);
    for (let st = -s.maxLen; st <= s.maxLen; st++) {
      if (!st) continue;
      if (!door && st < 0 && st + s.N <= s.maxLen) continue;   // samme som et skyv andre veien
      out.push([axis, i, st]);
    }
  }
  return out;
}
const tileKey = t => t.color + t.kind[0] + (t.sleep ? 'z' : '') + (t.stubborn ? 's' : '') + (t.crate ? 'k' : '');
const gridKey = s => s.grid.map(row => row.map(tileKey).join('')).join('|') + '#' + s.score;
const remainingOf = s => E.goalProgress(s).map(g => ({ ...g, left: Math.max(0, g.n - g.have) }));

// ------------------------------------------------------------------ «Spiller»: synlig verdi
const SPECIAL_REACH = (s, t) => t.kind === 'bearer' || t.kind === 'acrobat' ? s.N - 1 : t.kind === 'circus' ? 24
  : t.kind === 'conductor' ? s.grid.flat().filter(x => x.color === t.color).length - 1 : 0;

function visibleValue(st, goals) {
  const N = st.N, g = st.grid, a = E.analyze(g);
  let pts = 0, rescue = new Map(), squares = 0, created = 0, fired = 0;
  const removed = new Set();
  for (const gr of a.groups) {
    const n = gr.cells.length, sqB = gr.sq ? gr.sq * gr.sq * (gr.sq - 1) * 10 : 0;
    pts += (n * 10 + Math.max(0, n - 3) * 20 + sqB) * gr.chain;
    if (gr.sq >= 2) squares++;
    if (gr.sq >= 2 || gr.maxRun >= 4) created++;
    for (const [r, c] of gr.cells) {
      const t = g[r][c];
      if (t.stubborn) continue;
      removed.add(r * N + c);
      if (t.kind !== 'normal') { const k = SPECIAL_REACH(st, t); fired += k; pts += 15 * k; }
      rescue.set(t.color, (rescue.get(t.color) ?? 0) + 1);
    }
  }
  let wake = 0, crate = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const t = g[r][c]; if (!(t.sleep || t.crate)) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => removed.has((r + dr) * N + c + dc) && r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N);
    if (near) { if (t.sleep) wake++; if (t.crate) crate++; }
  }
  let gv = 0;
  for (const gl of goals) {
    if (!gl.left) continue;
    const take = x => Math.min(gl.left, x);
    switch (gl.type) {
      case 'rescue': gv += take(gl.color == null ? removed.size : rescue.get(gl.color) ?? 0) * 30 + (fired ? 10 : 0); break;
      case 'wake': gv += take(wake) * 220; break;
      case 'crate': gv += take(crate) * 220; break;
      case 'chain': gv += take(a.chains.length) * 300; break;
      case 'square': gv += take(squares) * 220; break;
      case 'special': gv += take(created) * 250; break;
    }
  }
  const used = st.moves - st.movesLeft;
  const perfect = used === st.moves && a.groups.length >= used && a.groups.length > 0 ? 100 : 0;
  return pts + gv + st.movesLeft * 50 + perfect;
}

export function playerRound(s, W, out) {
  const goals = remainingOf(s);
  let best = { st: s, v: visibleValue(s, goals) };
  let frontier = [s];
  const seen = new Set([gridKey(s)]);
  for (let d = 0; d < s.moves; d++) {
    const kids = [];
    for (const node of frontier) for (const [ax, i, k] of shiftsFor(node)) {
      const c = E.cloneState(node);
      if (!E.applyShift(c, ax, i, k)) continue;
      const key = gridKey(c); if (seen.has(key)) continue; seen.add(key);
      const v = visibleValue(c, goals);
      kids.push({ st: c, v });
      if (v > best.v) best = { st: c, v };
    }
    kids.sort((x, y) => y.v - x.v);
    frontier = kids.slice(0, W).map(x => x.st);
    if (!frontier.length) break;
  }
  const r = E.cloneState(best.st); const res = E.resolveRound(r);
  if (out) out.push(res);
  return r;
}

export function player(level, seed, { W = 8, cont = !!level.continueAfterWin, out } = {}) {
  let s = E.newGame(level, { seed, continueAfterWin: cont });
  const timeline = [];
  let winRound = null, winScore = null;
  let finalePts = 0;
  while (!s.over) {
    s = playerRound(s, W, out);
    timeline.push({ score: s.score, goals: E.goalProgress(s).map(g => g.have) });
    if (s.won && winRound == null) {
      winRound = s.round - 1;
      if (!cont) { const f = E.finale(s); finalePts = f.points; if (out) out.push({ events: f.events, finale: true }); }
      winScore = s.score;
    }
  }
  return { won: s.won, winRound, score: cont ? s.score : (winScore ?? s.score), stars: E.starsFor(s), timeline, finalePts };
}

// ------------------------------------------------------------------ «Framsyn»: stråle-søk med fullt resultat
function resolved(st) { const r = E.cloneState(st); E.resolveRound(r); return r; }
function foresightValue(s) {
  let v = s.score;
  for (const g of E.goalProgress(s)) if (g.type !== 'score') v += Math.min(1, g.have / g.n) * 2500 + (g.done ? 500 : 0);
  return v;
}
function foresightRound(s, W) {
  const outs = [], seen = new Set();
  const add = res => { const k = gridKey(res); if (seen.has(k)) return null; seen.add(k); const o = { res, v: foresightValue(res) }; outs.push(o); return o; };
  add(resolved(s));
  let frontier = [s];
  for (let d = 0; d < s.moves; d++) {
    const kids = [];
    for (const node of frontier) for (const [ax, i, k] of shiftsFor(node)) {
      const c = E.cloneState(node);
      if (!E.applyShift(c, ax, i, k)) continue;
      const o = add(resolved(c)); if (o) kids.push({ st: c, v: o.v });
    }
    kids.sort((x, y) => y.v - x.v);
    frontier = kids.slice(0, W).map(x => x.st);
    if (!frontier.length) break;
  }
  return outs;
}
function foresight(level, seed, B = 5, W = 4) {
  const cont = !!level.continueAfterWin;
  let states = [E.newGame(level, { seed, continueAfterWin: cont })];
  let best = 0, firstWin = null;
  for (let r = 1; r <= level.rounds && states.length; r++) {
    const pool = [], seen = new Set();
    for (const s of states) for (const o of foresightRound(s, W)) {
      if (o.res.won) { const f = E.cloneState(o.res); if (!cont) E.finale(f); best = Math.max(best, f.score); if (firstWin == null) firstWin = r; }
      if (o.res.over) continue;
      const k = gridKey(o.res); if (seen.has(k)) continue; seen.add(k); pool.push(o);
    }
    pool.sort((a, b) => b.v - a.v);
    states = pool.slice(0, B).map(o => o.res);
  }
  return { won: firstWin != null, best, firstWin };
}

// ------------------------------------------------------------------ per bane
const altSeeds = level => Array.from({ length: K_SEEDS }, (_, k) => `${level.seed}~${k + 1}`);

function verifyLevel(level) {
  const t0 = Date.now();
  const main = player(level, level.seed);
  const alts = altSeeds(level).map(sd => player(level, sd));
  const fs = foresight(level, level.seed);
  return { id: level.id, main, alts, fs, ms: Date.now() - t0 };
}

function calibLevel(level) {
  // spill alle runder uten å stoppe ved seier, og vis fremdrift per runde
  const runs = [level.seed, ...altSeeds(level)].map(sd => player(level, sd, { cont: true }));
  return { id: level.id, runs };
}

const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };

function judge(level, r) {
  const errs = [];
  const [s1, s2, s3] = level.stars;
  const all = [r.main, ...r.alts];
  const rate = r.alts.filter(x => x.won).length / r.alts.length;
  if (!r.main.won) errs.push('Spiller taper på banens frø');
  const R = level.rounds, hard = !!level.hard;
  const [lo, hi] = hard ? [0.5, 0.82] : [level.chapter === 1 ? 0.8 : 0.72, 0.96];
  if (rate < lo) errs.push(`Spiller vinner bare ${Math.round(rate * 100)} % av andre frø (krav ${Math.round(lo * 100)} %)`);
  if (rate > hi) errs.push(`for lett: vinner ${Math.round(rate * 100)} % av andre frø (maks ${Math.round(hi * 100)} %)`);
  const wr = [r.main, ...r.alts].filter(x => x.won).map(x => x.winRound);
  const med = pct(wr, 0.5), minMed = hard ? R - 1 : level.chapter === 1 ? R - 2 : R - 1;
  if (wr.length && med < minMed) errs.push(`ikke knapp: median seiersrunde ${med} av ${R} (ønsket ≥ ${minMed})`);
  if (!(s1 < s2 && s2 < s3)) errs.push('stjernene må stige');
  const sg = level.goals.find(g => g.type === 'score');
  if (sg && s1 > sg.n) errs.push('s1 over poengmålet');
  // Framsyn er en øvre grense; på kjede-baner finner den ikke alltid seieren (da beviser Spiller at banen kan vinnes)
  if (r.fs.won && s3 > r.fs.best) errs.push(`s3 ${s3} > Framsyns beste ${r.fs.best}`);
  const won = all.filter(x => x.won);
  const f3 = won.filter(x => x.score >= s3).length / all.length, f2 = won.filter(x => x.score >= s2).length / all.length;
  if (f3 === 0) errs.push('Spiller får aldri 3 stjerner');
  if (f3 > 0.5) errs.push(`3 stjerner for lett (${Math.round(f3 * 100)} %)`);
  if (f2 < 0.3 || f2 > 0.85) errs.push(`2 stjerner ${Math.round(f2 * 100)} % (ønsket 30–85 %)`);
  return { errs, rate, f2, f3, won, med };
}

function suggestStars(level, won) {
  const sc = won.map(x => x.score);
  const nice = x => x >= 2000 ? Math.round(x / 100) * 100 : Math.round(x / 50) * 50;
  const sg = level.goals.find(g => g.type === 'score');
  const s1 = sg ? sg.n : 100;
  const s2 = Math.max(s1 + 100, nice(pct(sc, 0.4)));
  return [s1, s2, Math.max(s2 + 100, nice(pct(sc, 0.78)))];
}

// ------------------------------------------------------------------ dagens brett
function dailyDates(n) {
  const out = [], d0 = Date.UTC(2026, 0, 1);
  for (let i = 0; i < n; i++) out.push(new Date(d0 + i * 86400000 * 9).toISOString().slice(0, 10));
  return out;
}
function verifyDaily(date) {
  const lv = dailyLevel(date);
  const p = player(lv, lv.seed);
  return { date, score: p.score, stars: p.stars, won: p.won };
}

// ------------------------------------------------------------------ arbeidertråd
const IS_CLI = isMainThread && process.argv[1] && fileURLToPath(new URL('file://' + (await import('node:path')).resolve(process.argv[1]))) === SELF;
if (!isMainThread && workerData === 'levels.verify') {
  parentPort.on('message', job => {
    let res;
    if (job.type === 'level') res = verifyLevel(LEVELS.find(l => l.id === job.id));
    else if (job.type === 'calib') res = calibLevel(LEVELS.find(l => l.id === job.id));
    else res = verifyDaily(job.date);
    parentPort.postMessage({ type: job.type, res });
  });
} else if (IS_CLI) {
  const args = process.argv.slice(2);
  const calib = args.includes('--calib');
  const dailyArg = args.find(a => a.startsWith('--daily'));
  const dailyN = +(dailyArg?.split('=')[1] ?? 30);
  const ids = args.filter(a => /^\d+$/.test(a)).map(Number);
  const levels = ids.length ? LEVELS.filter(l => ids.includes(l.id)) : (dailyArg && !ids.length && args.length === 1 ? [] : LEVELS);

  // ---- datasjekker
  const dataErr = [];
  if (LEVELS.length !== 30) dataErr.push(`forventet 30 baner, fant ${LEVELS.length}`);
  const idSet = new Set(); let lastCh = 1;
  for (const l of LEVELS) {
    if (idSet.has(l.id)) dataErr.push(`dobbel id ${l.id}`); idSet.add(l.id);
    if (l.chapter < lastCh) dataErr.push(`bane ${l.id}: kapitler ikke i rekkefølge`); lastCh = l.chapter;
    for (const k of ['id', 'chapter', 'name', 'intro', 'N', 'C', 'moves', 'maxLen', 'rounds', 'seed', 'goals', 'stars'])
      if (l[k] == null) dataErr.push(`bane ${l.id}: mangler ${k}`);
    if (l.N < 5 || l.N > 8 || l.C > 6) dataErr.push(`bane ${l.id}: N/C utenfor grensene`);
    try {
      const s = E.newGame(l);
      const pre = E.analyze(s.grid).groups.length;
      if (pre) dataErr.push(`bane ${l.id}: startbrettet har allerede ${pre} treff`);
      const free = ['row', 'col'].reduce((a, ax) => a + [...Array(l.N).keys()].filter(i => E.canShift(s, ax, i)).length, 0);
      if (free < 4) dataErr.push(`bane ${l.id}: bare ${free} linjer kan skyves`);
    } catch (e) { dataErr.push(`bane ${l.id}: ${e.message}`); }
  }
  for (const c of CHAPTERS) if (!LEVELS.some(l => l.chapter === c.id)) dataErr.push(`kapittel ${c.id} er tomt`);
  if (JSON.stringify(dailyLevel('2026-12-09')) !== JSON.stringify(dailyLevel('2026-12-09'))) dataErr.push('dailyLevel er ikke deterministisk');
  if (dailyLevel('2026-12-09').seed === dailyLevel('2026-12-10').seed) dataErr.push('dailyLevel: samme frø for ulike datoer');
  { const d = dailyLevel('2026-12-09'); if (d.N !== 7 || d.C !== 5 || d.moves !== 3 || d.maxLen !== 2 || d.rounds !== 5) dataErr.push('dailyLevel følger ikke SPEC (7×7, 5 farger, 3 skyv, maks 2, 5 runder)'); }

  const jobs = levels.map(l => ({ type: calib ? 'calib' : 'level', id: l.id }));
  if (!calib && (dailyArg || !ids.length)) for (const date of dailyDates(dailyN)) jobs.push({ type: 'daily', date });

  const res = { level: new Map(), calib: new Map(), daily: [] };
  const t0 = Date.now();
  if (jobs.length) await new Promise(done => {
    let next = 0, completed = 0; const workers = [];
    for (let w = 0; w < Math.min(os.cpus().length, jobs.length); w++) {
      const wk = new Worker(SELF, { workerData: 'levels.verify' }); workers.push(wk);
      const feed = () => { if (next < jobs.length) wk.postMessage(jobs[next++]); };
      wk.on('message', m => {
        if (m.type === 'daily') res.daily.push(m.res); else res[m.type].set(m.res.id, m.res);
        process.stderr.write('.');
        if (++completed === jobs.length) { workers.forEach(x => x.terminate()); done(); } else feed();
      });
      wk.on('error', e => { console.error(e); process.exit(2); });
      feed();
    }
  });
  process.stderr.write('\n');
  const pad = (x, n) => String(x).padEnd(n);
  let ok = 0, bad = 0;
  const suggestions = {};

  if (calib) {
    for (const l of levels) {
      const { runs } = res.calib.get(l.id);
      console.log(`\n#${l.id} ${l.name}  (${l.N}×${l.N}, ${l.C} farger, ${l.moves} skyv, ${l.rounds} runder)  mål: ${l.goals.map(g => `${g.type}${g.color != null ? '(' + g.color + ')' : ''} ${g.n}`).join(', ')}`);
      for (let gi = -1; gi < l.goals.length; gi++) {
        const name = gi < 0 ? 'poeng' : l.goals[gi].type;
        const row = [];
        for (let r = 0; r < l.rounds; r++) {
          const v = runs.map(x => gi < 0 ? x.timeline[r].score : x.timeline[r].goals[gi]);
          row.push(`${pct(v, 0.2)}/${pct(v, 0.5)}`);
        }
        const vals = r => runs.map(x => gi < 0 ? x.timeline[r].score : x.timeline[r].goals[gi]);
        const T = Math.ceil(l.rounds * 0.6) - 1, R1 = l.rounds - 2;
        const sug = Math.min(pct(vals(T), 0.5), pct(vals(R1), 0.2)) * 0.8;
        const nice = sug > 200 ? Math.round(sug / 100) * 100 : sug > 30 ? Math.round(sug / 5) * 5 : Math.max(1, Math.floor(sug));
        console.log('  ' + pad(name, 8) + row.map(x => pad(x, 12)).join('') + ` → forslag ${nice}`);
      }
    }
  } else {
    if (levels.length) {
      console.log(`\nBaneverifisering: Spiller på banens frø + ${K_SEEDS} andre frø, Framsyn på banens frø. ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
      console.log(pad('id', 3) + pad('navn', 17 + 2) + pad('kap', 4) + pad('N/C/s/r', 10) + pad('Spiller (banens frø)', 23) + pad('andre frø', 12) + pad('Framsyn', 16) + pad('stjerner', 17) + pad('★★/★★★', 9) + 'status');
      for (const l of levels) {
        const r = res.level.get(l.id), j = judge(l, r);
        const mtxt = r.main.won ? `vant r${r.main.winRound}/${l.rounds} ${r.main.score}p ${r.main.stars}★` : `TAPTE ${r.main.score}p`;
        const rounds = r.alts.filter(x => x.won).map(x => x.winRound);
        const atxt = `${Math.round(j.rate * 100)}% r~${j.med}`;
        const ftxt = r.fs.won ? `r${r.fs.firstWin} ${r.fs.best}p` : 'tapte';
        const st = j.errs.length ? `FEIL: ${j.errs.join('; ')} [forslag ${suggestStars(l, j.won).join('/')}]` : 'OK';
        j.errs.length ? bad++ : ok++;
        if (args.includes('--suggest')) suggestions[l.id] = { stars: suggestStars(l, j.won) };
        console.log(pad(l.id, 3) + pad(l.name + (l.hard ? ' ▲' : ''), 17 + 2) + pad(l.chapter, 4) + pad(`${l.N}/${l.C}/${l.moves}/${l.rounds}`, 10) + pad(mtxt, 23) + pad(atxt, 12) + pad(ftxt, 16) + pad(l.stars.join('/'), 17) + pad(`${Math.round(j.f2 * 100)}/${Math.round(j.f3 * 100)}%`, 9) + st);
      }
    }
    if (res.daily.length) {
      const d = res.daily.sort((a, b) => a.date.localeCompare(b.date)), sc = d.map(x => x.score);
      const n3 = d.filter(x => x.stars === 3).length, n2 = d.filter(x => x.stars >= 2).length, n1 = d.filter(x => x.stars >= 1).length;
      console.log(`\nDagens brett over ${d.length} datoer (Spiller, alle 5 runder): poeng p10 ${pct(sc, 0.1)}, p25 ${pct(sc, 0.25)}, median ${pct(sc, 0.5)}, p75 ${pct(sc, 0.75)}, p90 ${pct(sc, 0.9)}`);
      console.log(`  stjerner ${DAILY.stars.join('/')}: ≥1★ ${n1}/${d.length}, ≥2★ ${n2}/${d.length}, 3★ ${n3}/${d.length}`);
      const derr = [];
      if (n1 < d.length * 0.85) derr.push('for få når målet');
      if (n3 === 0 || n3 > d.length * 0.4) derr.push('3 stjerner bør være krevende men mulig');
      if (n2 < d.length * 0.35 || n2 > d.length * 0.85) derr.push('2 stjerner utenfor 35–85 %');
      console.log('  ' + (derr.length ? 'FEIL: ' + derr.join('; ') + ` [forslag ${[pct(sc, 0.12), pct(sc, 0.45), pct(sc, 0.8)].map(x => Math.round(x / 50) * 50).join('/')}]` : 'OK'));
      derr.length ? bad++ : ok++;
    }
    if (args.includes('--suggest')) console.log('FORSLAG ' + JSON.stringify(suggestions));
    console.log(`\n${ok} OK, ${bad} med feil${dataErr.length ? `, ${dataErr.length} datafeil` : ''}.`);
  }
  if (dataErr.length) console.log('DATAFEIL:\n  ' + dataErr.join('\n  '));
  process.exitCode = bad || dataErr.length ? 1 : 0;
}

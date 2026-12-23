// Verifiserer banene i levels.js med motoren: to boter spiller hver bane på mange frø, og vi sjekker vinnsjanse,
// vanskelighetskurve, stjernefordeling, rundelengde (kaskader og avspillingstid) og opplæringstrinnene.
//
// Kjør:  node game/js/levels.verify.mjs              alle baner + dagens brett
//        node game/js/levels.verify.mjs 7 12         bare bane 7 og 12
//        node game/js/levels.verify.mjs --daily=40   dagens brett over 40 datoer
//        node game/js/levels.verify.mjs --seeds=96   flere frø per bane (standard 96)
//
// Botene ser bare det et menneske ser: treffene som står på brettet etter skyvene (ikke påfyll/kaskader).
//  * «Menneske» (menneskelignende): tar ett skyv om gangen – det som ser best ut akkurat nå – med støy i vurderingen
//    og av og til et dårligere valg (feilgrep). Trykker «Done» når ingen skyv ser ut til å hjelpe. Vinnsjansen kalibreres
//    mot denne: vanlig bane ~70–90 %, toppbane ~40–60 %.
//  * «God spiller»: stråle-søk over alle rundens skyv (W beste del-sekvenser), velger sekvensen med best synlig verdi
//    (treffpoeng, kjeder, kvadrater, spesialer, fremdrift mot målene, sparte skyv). Brukes til stjernene: 3★ skal nås i
//    ~20–40 % av den gode spillerens seire.
// Verdien som botene vurderer etter, gir poeng for målene som gjenstår, så begge spiller «mot målet».
//
// Krav (ellers FEIL; litt romsligere enn målene over pga. støy med få frø):
//  - Menneske: vanlig bane 62–95 %, toppbane 30–68 %. Toppbanen er vanskeligere enn naboene, og banen etter en
//    toppbane (pustepause) er lettere enn toppbanen.
//  - God spiller vinner ≥ 85 % (vanlig) / ≥ 70 % (topp).
//  - Stjerner: starRounds = [r2, r3] med r3 < r2 ≤ rounds. 3★ i 12–48 % av God spillers seire, 2★+ i ≥ 35 %.
//  - Kaskader per runde (runder med treff, alle baner samlet): median ≤ 3, p90 ≤ 5. Avspilling (estimert fra
//    board.js-timingen): median ≤ 8 s.
//  - Opplæring (`tutorial`): hvert trinn er et lovlig skyv (linjen kan skyves, |steps| ≤ maxLen, ikke flere trinn enn
//    skyv), og når «Done» trykkes etter siste trinn blir det treff – i nøyaktig ett treff-steg (ingen kaskade som
//    forvirrer). Bane 1–3 har faste brett (ingen «.»).
//  - Bane 1 kan ikke vinnes i første runde (ikke «vunnet ved et uhell» med ett skyv).
//  - `noSpecials` på alle baner før den første Lifter-banen (teach 'bearer', bane 4) – spesialfigurer introduseres der.
//
// Pass 3:
//  - masteryFor(level) gir nøyaktig 3 gyldige, ulike oppgaver ({id, text}) for alle baner og Tour-stopp 1–40;
//    tabellen viser hvor ofte botene klarer hver oppgave (FEIL hvis en «bragd» aldri klares av noen bot-seier).
//  - Tour (`--tour` eller `--tour=40`, også med i full kjøring): tourLevel(1..N) er deterministisk og gyldig, og
//    botene spiller hvert stopp: vanlige stopp Menneske 62–95 % (mål 70–90 %), festivalstopp 40–78 % (mål 50–70 %),
//    God spiller ≥ 85 % / ≥ 70 %, stjerner som for banene.
//  - RARES: 12 med unike id-er, gyldige farger/looks, og hver kan dukke opp på minst én bane (rarePoolFor).
//
// Pass 6 (design-review 6, P1): DET EKTE BRETTET er hovedtallet. Alle tall over (Menneske, God spiller, stjerner) måles på
// banens eget frø – brettet spilleren faktisk får – med nytt påfyll per forsøk (attempt 0..K-1), og båndet sjekkes i
// begge retninger. Kap. 1 (med L4, Lifter-leksjonen) har ingen øvre grense og tåler 3★ opp til 60 %. Nytt krav: God
// spiller får 3★ i ≥ 10 % av ALLE forsøk. Kolonnen «alt» viser Menneske på andre frø (`seed~k`) – bare info.
// Synlig verdi kjenner `link` (figurer i kjeder), `special` med `kind`, L/T-Circus og superkombinasjoner (dragPreview).
//
// Pass 7 (design-review 7, P2/P5): botene kjenner de nye brikkene – Pip (mål 'pip': treff inntil ham, to treff fanger),
// Postmannen (P-formen er en Postmann på baner med level.postman; når han går av, regnes leveringsfeltet hans – 3×3 rundt
// målet fra dragPreview().deliveries – som fjernet) og «de ivrige siste» (≤ EAGER_MAX igjen av en redningsfarge: naboer i
// fargen hopper inn i treffet). teach 'pip' og 'postman'. Den første kronen (kap. 1–2, bane 9) har båndet 55–80 % (ikke
// en mur for nye spillere). Tour: stopp 1–60 (seks regioner) dømmes på det ekte brettet, og hver region har en rampe:
// snittet av de fire første vanlige stoppene må ligge minst 3 poeng over snittet av de fire siste (mål ≈ 90 → 75 %).
//
// Kjør bare Tour:  node game/js/levels.verify.mjs --tour=60     (antall frø: --seeds=)
// Pass 8: den andre veien (tourTwistOptions(n)[1]; stopp 1 og festivaler er like):  --tour=60 --road=2

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import * as E from './engine.js';
import { LEVELS, dailyLevel, CHAPTERS, DAILY, RARES, masteryFor, MASTERY_IDS, tourLevel, tourRegion, tourTwistOptions } from './levels.js';

const SELF = fileURLToPath(import.meta.url);
const ARGS = process.argv.slice(2);
const ROAD = +(ARGS.find(a => a.startsWith('--road='))?.split('=')[1] ?? 1);
const tourK = K => Math.max(24, Math.round(K * 2 / 3));   // Menneske-spill per Tour-stopp; God spiller halvparten
const roadLevel = (n, road = ROAD) => tourLevel(n, road === 2 ? { twist: tourTwistOptions(n)[1] } : {});
const K_SEEDS = +(ARGS.find(a => a.startsWith('--seeds='))?.split('=')[1] ?? 96);   // pass 8: 48 → 96 (med 12 gode spill per Tour-stopp var hver tredje feil bare støy)

// ------------------------------------------------------------------ felles
export function shiftsFor(s) {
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
const tileKey = t => (t ? t.color + t.kind[0] + (t.kind === 'postman' ? 'P' : '') + (t.pip ? 'p' : '') + (t.sleep ? 'z' : '') + (t.stubborn ? 's' : '') + (t.crate ? 'k' : '') + (t.umbrella ? 'u' : '') + (t.guard ? 'g' : '') + (t.home ? 'h' : '') + (t.snowman ? 'm' + t.snowman : '') : '#');
const gridKey = s => s.grid.map(row => row.map(tileKey).join('')).join('|');
const remainingOf = s => E.goalProgress(s).map(g => ({ ...g, left: Math.max(0, g.n - g.have) }));
const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ synlig verdi (det en spiller ser på brettet)
const REACH = (s, t) => t.kind === 'bearer' || t.kind === 'acrobat' ? s.N - 1 : t.kind === 'circus' ? 24 : t.kind === 'postman' ? 8
  : t.kind === 'conductor' ? s.grid.flat().filter(x => x && x.color === t.color && !x.guard && !x.home).length - 1 : 0;

export function visibleValue(st, goals) {
  const N = st.N, g = st.grid, a = E.analyze(g), noSp = !!st.level?.noSpecials;
  let pts = 0, squares = 0, created = 0, fired = 0, umbrellas = 0;
  const kinds = { bearer: 0, acrobat: 0, conductor: 0, circus: 0, postman: 0 };
  let posties = false;
  const rescue = new Map(), removed = new Set();
  for (const gr of a.groups) {
    const n = gr.cells.length, sqB = gr.sq ? gr.sq * gr.sq * (gr.sq - 1) * 10 : 0;
    pts += (n * 10 + Math.max(0, n - 3) * 20 + sqB) * gr.chain;
    if (gr.sq >= 2) squares++;
    // pass 6: samme regel som motoren (specialKindFor) – også L/T-formen (gr.cross) gir en Circus
    // pass 7: P-formen (2×2 + en rekke på 3) er en Postmann fra leksjonsbanen og ut (level.postman)
    // pass 8: motorens egen regel, med banens `specials` (de læres én om gangen)
    const kind = noSp ? null : E.specialKindFor(gr, st.level);
    if (kind) { created++; kinds[kind]++; }
    for (const [r, c] of gr.cells) {
      const t = g[r][c];
      if (t.stubborn) continue;
      if (t.umbrella) { umbrellas++; continue; }
      removed.add(r * N + c);
      if (t.kind !== 'normal') { const k = REACH(st, t); fired += k; pts += 15 * k; if (t.kind === 'postman') posties = true; }
      rescue.set(t.color, (rescue.get(t.color) ?? 0) + 1);
    }
  }
  // pass 7: Postmenn som går av leverer et 3×3-felt til det mest nyttige målstedet – spilleren ser pakken i varselet
  // (dragPreview.deliveries); feltet regnes som fjernet (redning, kritt, snø, naboer som vekkes/knuses)
  if (posties) for (const d of E.dragPreview(st).deliveries) for (const [r, c] of d.cells) {
    const k = r * N + c, t = g[r][c]; if (removed.has(k) || !t) continue;
    if (t.home || t.sleep || t.crate || t.guard || t.snowman || t.pip || t.stubborn || t.umbrella) continue;
    removed.add(k); if (t.color != null) rescue.set(t.color, (rescue.get(t.color) ?? 0) + 1);
  }
  let wake = 0, crate = 0, guard = 0, paint = 0, homeNow = 0, homeProg = 0, snow = 0, melt = 0, thaw = 0, pip = 0;
  const P = st.paint, W = st.snow;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const t = g[r][c]; if (!t) continue;
    if (P && removed.has(r * N + c) && !P[r][c]) paint++;
    if (W && W[r][c] > 0 && removed.has(r * N + c)) snow += W[r][c] === 1 ? 1 : 0.5;   // tykk snø: halv verdi
    if (t.home) {
      // reisende: nederst = hjem etter runden; ellers verdi etter hvor mange skyv (ned, eller opp og rundt) som trengs
      let p = 0, L = 0, below = 0;
      for (let rr = 0; rr < N; rr++) if (!E.isVoid(st, rr, c)) { if (rr < r) p++; L++; if (rr > r && removed.has(rr * N + c)) below++; }
      const steps = Math.max(0, Math.min(L - 1 - p - below, p + 1));
      if (p === L - 1) homeNow++;
      else if (!E.isLocked(st, 'col', c)) homeProg += Math.max(0, 3 - Math.ceil(steps / st.maxLen));
      continue;
    }
    if (!(t.sleep || t.crate || t.guard || t.snowman || t.pip)) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N && removed.has((r + dr) * N + c + dc));
    if (near) { if (t.sleep) wake++; if (t.crate) crate++; if (t.guard) guard++; if (t.pip) pip += (t.pipHits | 0) + 1 >= E.PIP_HITS ? 1 : 0.5; if (t.snowman) { if (t.snowman === 1) melt++; else thaw++; } }
  }
  let gv = 0, supers = null;
  // pass 6: superkombinasjoner (to spesialer som går av sammen) teller for special-/combo-mål – samme varsel som spilleren ser
  const superN = () => (supers ??= noSp ? 0 : E.dragPreview(st).superCombos.length);
  for (const gl of goals) {
    if (!gl.left) continue;
    const take = x => Math.min(gl.left, x);
    switch (gl.type) {
      case 'rescue': {
        let got = gl.color == null ? removed.size : rescue.get(gl.color) ?? 0;
        // pass 7: «de ivrige siste» – når ≤ EAGER_MAX mangler, hopper naboer i fargen inn i treffet (spilleren ser dem vinke)
        if (gl.color != null && gl.left <= E.EAGER_MAX && got < gl.left && removed.size && !st.level?.noEager) {
          for (let r = 0; r < N && got < gl.left; r++) for (let c = 0; c < N && got < gl.left; c++) {
            const t = g[r][c];
            if (!t || removed.has(r * N + c) || t.color !== gl.color || t.kind !== 'normal' || t.stubborn || t.umbrella || t.sleep || t.crate || t.guard || t.home || t.snowman || t.pip || t.blind) continue;
            if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N && removed.has((r + dr) * N + c + dc))) got++;
          }
        }
        gv += take(got) * 30 + (fired ? 10 : 0); break;
      }
      case 'pip': gv += Math.min(gl.left, pip) * 260; break;
      case 'wake': gv += take(wake) * 220; break;
      case 'crate': gv += take(crate) * 220; break;
      case 'chain': gv += take(a.chains.length) * 300; break;
      case 'square': gv += take(squares) * 220; break;
      case 'special': gv += take(gl.kind ? kinds[gl.kind] ?? 0 : created + superN()) * 250; break;
      case 'link': gv += take(a.groups.filter(g => g.chain >= 2).reduce((x, g) => x + g.cells.length, 0)) * 55; break;
      case 'combo': gv += take(superN()) * 300; break;
      case 'score': gv += Math.min(gl.left, pts) * 0.5; break;
      case 'guard': gv += take(guard) * 220; break;
      case 'umbrella': gv += take(umbrellas) * 150; break;
      case 'paint': gv += take(paint) * (45 + 400 / Math.max(1, gl.left)); break;   // de siste cellene teller mest
      case 'home': gv += take(homeNow) * 450 + homeProg * 100; break;
      case 'snow': gv += take(snow) * (110 + 300 / Math.max(1, gl.left)); break;                  // de siste teller mest
      case 'snowman': gv += take(melt) * 220 + Math.min(thaw, Math.max(0, gl.left - melt)) * 130; break;
    }
  }
  const used = st.moves + (st.bankStart | 0) + (st.extraMoves | 0) - st.movesLeft;
  const perfect = st.movesLeft === 0 && used > 0 && a.groups.length >= used && a.groups.length > 0 ? 100 : 0;
  return pts + gv + st.movesLeft * 50 + perfect;
}

// «Menneske»: ett skyv om gangen, grådig med støy og feilgrep
export function humanRound(s, rnd, { noise = 0.25, blunder = 0.1, axis = null } = {}) {
  const goals = remainingOf(s);
  let cur = s;
  while (cur.movesLeft > 0) {
    const v0 = visibleValue(cur, goals), cands = [];
    for (const [ax, i, k] of shiftsFor(cur)) {
      if (axis && ax !== axis) continue;              // pass 5: «bare rader/kolonner»-oppgaven
      const c = E.cloneState(cur);
      if (!E.applyShift(c, ax, i, k)) continue;
      const v = visibleValue(c, goals);
      cands.push({ c, v, vn: v * (1 + noise * (rnd() * 2 - 1)) + 40 * (rnd() - 0.5) });
    }
    if (!cands.length) break;
    cands.sort((a, b) => b.vn - a.vn);
    let pick = cands[0];
    if (rnd() < blunder) pick = cands[Math.floor(rnd() * Math.min(6, cands.length))];
    if (pick.v <= v0 && rnd() < 0.5) break;            // ingenting synlig å vinne: trykk «Done» (eller prøv noe)
    cur = pick.c;
  }
  return cur;
}

// «God spiller»: stråle-søk over rundens skyv
export function goodRound(s, W = 8) {
  const goals = remainingOf(s);
  let best = { st: s, v: visibleValue(s, goals) }, frontier = [s];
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
  return best.st;
}

// Avspillingstid (sekunder) estimert fra hendelsene, etter timingen i board.js (uten trykk-for-å-spole).
export function playTime(events) {
  let t = 0, casc = 0, inFill = false;
  for (const e of events) {
    let d = 0;
    switch (e.type) {
      case 'cascade': casc = e.level; d = casc > 1 ? 0.17 : 0; inFill = false; break;
      case 'match': d = (casc === 1 ? 0.15 : 0.26) + 0.47; break;
      case 'remove': d = 0.55; break;
      case 'activate': d = 1.1; break;
      case 'combo': d = 2.6; break;
      case 'specialCreated': d = 0.3; break;
      case 'wake': case 'crate': case 'stubborn': case 'umbrella': case 'guard': case 'snowman': d = 0.26; break;
      case 'snow': d = 0.12; break;
      case 'home': d = 0.7; break;
      case 'bank': d = 0.3; break;
      case 'fillStep': d = (inFill ? 0 : 0.06) + 0.15; inFill = true; break;
      case 'roundEnd': d = 0.5; break;
      case 'finale': d = 1; break;
      case 'finaleStep': d = 0.09; break;
    }
    const tempo = casc === 3 ? 1 / 0.75 : casc >= 4 ? 1 / Math.min(1.8, 1 + 0.16 * (casc - 3)) : 1;
    let dd = d * tempo;
    if (t > 3.5) dd /= Math.min(1.9, 1 + (t - 3.5) * 0.3);
    t += dd;
  }
  return t + 0.12;
}

export function play(level, seed, kind, rseed = 1, attempt = 0) {
  const rnd = mulberry(rseed * 7919 + 13);
  const cont = !!level.continueAfterWin;
  let s = E.newGame(level, { seed, continueAfterWin: cont, attempt });
  const rounds = [];
  let winRound = null, finalePts = 0;
  while (!s.over) {
    const pre = kind === 'good' ? goodRound(s) : humanRound(s, rnd);
    const r = E.cloneState(pre), res = E.resolveRound(r);
    rounds.push({ casc: res.events.filter(e => e.type === 'cascade').length, time: playTime(res.events), pts: res.points, used: pre.moves + (pre.extraMoves | 0) - pre.movesLeft });
    s = r;
    if (s.won && winRound == null) {
      winRound = s.round - 1;
      if (!cont) finalePts = E.finale(s).points;
    }
  }
  return { won: s.won, winRound, score: s.score, stars: E.starsFor(s), rounds, finalePts, mastery: E.masteryDone(s), rares: s.stats.rares.length };
}

// ------------------------------------------------------------------ opplæring
export function checkTutorial(level) {
  const errs = [];
  const tut = level.tutorial;
  if (!tut) return errs;
  if (!Array.isArray(tut) || !tut.length) return ['tutorial må være en ikke-tom liste'];
  if (tut.length > level.moves) errs.push(`tutorial har ${tut.length} trinn, men bare ${level.moves} skyv per runde`);
  const s = E.newGame(level);
  for (const [k, st] of tut.entries()) {
    if (typeof st.text !== 'string' || !st.text) errs.push(`trinn ${k + 1}: mangler text`);
    if (!E.canShift(s, st.axis, st.idx)) { errs.push(`trinn ${k + 1}: ${st.axis} ${st.idx} kan ikke skyves`); return errs; }
    if (!Number.isInteger(st.steps) || !st.steps || Math.abs(st.steps) > level.maxLen) { errs.push(`trinn ${k + 1}: steps ${st.steps} er ikke lovlig (maxLen ${level.maxLen})`); return errs; }
    if (!E.applyShift(s, st.axis, st.idx, st.steps)) { errs.push(`trinn ${k + 1}: applyShift feilet`); return errs; }
    if (!E.analyze(s.grid).groups.length) errs.push(`trinn ${k + 1}: skyvet gir ikke et synlig treff`);
  }
  const res = E.resolveRound(s);
  if (!res.events.some(e => e.type === 'match')) errs.push('siste trinn + Done gir ikke treff');
  const casc = res.events.filter(e => e.type === 'cascade').length;
  if (casc > 1) errs.push(`opplæringsrunden gir ${casc} treff-steg (skal være 1, så spilleren ser hva skyvet gjorde)`);
  if (level.goals.some(g => g.type === 'chain') && level.teach === 'chain' && !(s.stats.chains > 0)) errs.push('kjede-opplæringen gir ingen kjede');
  if (s.won) errs.push('opplæringen vinner banen allerede i runde 1');
  return errs;
}

// Kan bane 1 vinnes i første runde? (alle skyv-kombinasjoner i runde 1)
function winnableInRound1(level) {
  const s0 = E.newGame(level);
  let frontier = [s0];
  for (let d = 0; d < level.moves; d++) {
    const next = [];
    for (const s of frontier) for (const [ax, i, k] of shiftsFor(s)) {
      const c = E.cloneState(s); if (!E.applyShift(c, ax, i, k)) continue;
      const r = E.cloneState(c); E.resolveRound(r);
      if (r.won) return `${ax} ${i} ${k}`;
      next.push(c);
    }
    frontier = next.slice(0, 400);
  }
  return null;
}

// ------------------------------------------------------------------ per bane
const altSeed = (level, k) => (k === 0 ? level.seed : `${level.seed}~${k}`);
// pass 6: det EKTE brettet er hovedtallet. Spilleren får alltid banens eget frø; hvert nytt forsøk (attempt 0, 1, 2 …)
// gir nytt påfyll. Menneske spiller K forsøk, God spiller K/2 forsøk – alt på det ekte brettet. Alternative frø
// (`seed~k`) er bare et sekundært mål (kolonnen «alt»): viser om banen er robust, uten å styre kalibreringen.
function verifyLevel(level, K = K_SEEDS) {
  const t0 = Date.now();
  const human = [], good = [], alt = [];
  for (let k = 0; k < K; k++) human.push(play(level, level.seed, 'human', 1000 + k, k));
  for (let k = 0; k < Math.ceil(K / 2); k++) good.push(play(level, level.seed, 'good', k + 1, k));
  for (let k = 1; k <= Math.ceil(K / 4); k++) alt.push(play(level, altSeed(level, k), 'human', k + 1));
  return { id: level.id, human, good, alt, ms: Date.now() - t0 };
}

// Bånd for Menneske på det ekte brettet (begge retninger). Kap. 1 (med L4, Lifter-leksjonen) får være så snill den vil.
export function bandFor(level) {
  // pass 7: den første kronen (kap. 2, bane 9) skal ikke være en mur for nye spillere: ~70 %
  if (level.hard && level.chapter <= 2) return [0.55, 0.8];
  if (level.hard) return [0.3, 0.68];
  return [0.62, level.chapter === 1 ? 1 : 0.95];
}
function judge(level, r) {
  const errs = [];
  const hw = r.human.filter(x => x.won), gw = r.good.filter(x => x.won);
  const hr = hw.length / r.human.length, gr = gw.length / r.good.length;
  const hard = !!level.hard;
  const [lo, hi] = bandFor(level);
  if (hr < lo) errs.push(`Menneske vinner ${Math.round(hr * 100)} % på det ekte brettet (krav ≥ ${Math.round(lo * 100)} %)`);
  if (hr > hi) errs.push(`for lett: Menneske vinner ${Math.round(hr * 100)} % på det ekte brettet (maks ${Math.round(hi * 100)} %)`);
  if (gr < (hard ? 0.7 : 0.85)) errs.push(`God spiller vinner bare ${Math.round(gr * 100)} %`);
  const sr = level.starRounds;
  if (!Array.isArray(sr) || sr.length !== 2 || !(sr[1] < sr[0] && sr[0] <= level.rounds && sr[1] >= 1)) errs.push('starRounds må være [r2, r3] med 1 ≤ r3 < r2 ≤ rounds');
  // sekundært: alternative frø – bare info (vises i kolonnen «alt»)
  const ar = r.alt?.length ? r.alt.filter(x => x.won).length / r.alt.length : null;
  const g3 = gw.length ? gw.filter(x => x.stars === 3).length / gw.length : 0;
  const g2 = gw.length ? gw.filter(x => x.stars >= 2).length / gw.length : 0;
  const g3all = r.good.length ? r.good.filter(x => x.stars === 3).length / r.good.length : 0;   // av ALLE forsøk
  const g3max = level.chapter === 1 ? 0.6 : 0.48;   // kap. 1 (L4 er bevisst snill) kan gi litt flere 3★
  if (g3 < 0.12 || g3 > g3max) errs.push(`3★ i ${Math.round(g3 * 100)} % av God spillers seire (ønsket 20–40 %)`);
  if (g3all < 0.1) errs.push(`3★ i bare ${Math.round(g3all * 100)} % av God spillers forsøk (krav ≥ 10 %)`);
  if (g2 < 0.35) errs.push(`2★ i bare ${Math.round(g2 * 100)} % av God spillers seire`);
  return { errs, hr, gr, g2, g3, hw, gw, tr: ar };
}

// ------------------------------------------------------------------ dagens brett
function dailyDates(n) {
  const out = [], d0 = Date.UTC(2026, 0, 1);
  for (let i = 0; i < n; i++) out.push(new Date(d0 + i * 86400000 * 9).toISOString().slice(0, 10));
  return out;
}
function verifyDaily(date) {
  const lv = dailyLevel(date);
  const p = play(lv, lv.seed, 'good');
  return { date, score: p.score, stars: p.stars, won: p.won };
}

// ------------------------------------------------------------------ arbeidertråd / CLI
const IS_CLI = isMainThread && process.argv[1] && fileURLToPath(new URL('file://' + (await import('node:path')).resolve(process.argv[1]))) === SELF;
if (!isMainThread && workerData === 'levels.verify') {
  parentPort.on('message', job => {
    const res = job.type === 'level' ? verifyLevel(LEVELS.find(l => l.id === job.id), job.k)
      : job.type === 'tour' ? verifyLevel(roadLevel(job.n, job.road), job.k) : verifyDaily(job.date);
    parentPort.postMessage({ type: job.type, res });
  });
} else if (IS_CLI) {
  const dailyArg = ARGS.find(a => a.startsWith('--daily'));
  const dailyN = +(dailyArg?.split('=')[1] ?? 30);
  const ids = ARGS.filter(a => /^\d+$/.test(a)).map(Number);
  const tourArg = ARGS.find(a => a.startsWith('--tour'));
  const tourN = tourArg ? +(tourArg.split('=')[1] ?? 60) : (ids.length || dailyArg ? 0 : 60);   // pass 7: stopp 1–60 (seks regioner)
  const onlyTour = !!tourArg && !ids.length && !dailyArg;
  const levels = onlyTour ? [] : ids.length ? LEVELS.filter(l => ids.includes(l.id)) : (dailyArg && ARGS.length === 1 ? [] : LEVELS);

  // ---- datasjekker
  const dataErr = [];
  if (LEVELS.length !== 48) dataErr.push(`forventet 48 baner, fant ${LEVELS.length}`);
  const TEACH = ['shift', 'match', 'long', 'cascade', 'unused', 'square', 'chain', 'bearer', 'acrobat', 'conductor', 'circus', 'sleep',
    'stubborn', 'crate', 'door', 'mix', 'paint', 'home', 'umbrella', 'bank', 'void', 'guard', 'snow', 'snowman', 'combo', 'pip', 'postman'];
  const idSet = new Set(); let lastCh = 1;
  // pass 5: spesialfigurer kommer med den første «teach: 'bearer'»-banen (Lifteren, bane 4); alt før er noSpecials
  const specialFrom = LEVELS.find(l => l.teach === 'bearer')?.id ?? 4;
  for (const l of LEVELS) {
    if (idSet.has(l.id)) dataErr.push(`dobbel id ${l.id}`); idSet.add(l.id);
    if (l.chapter < lastCh) dataErr.push(`bane ${l.id}: kapitler ikke i rekkefølge`); lastCh = l.chapter;
    for (const k of ['id', 'chapter', 'name', 'intro', 'N', 'C', 'moves', 'maxLen', 'rounds', 'seed', 'goals', 'starRounds'])
      if (l[k] == null) dataErr.push(`bane ${l.id}: mangler ${k}`);
    if (l.N < 5 || l.N > 8 || l.C > 6) dataErr.push(`bane ${l.id}: N/C utenfor grensene`);
    if (l.id < specialFrom && !l.noSpecials) dataErr.push(`bane ${l.id}: spesialfigurer før bane ${specialFrom} (sett noSpecials)`);
    if (l.id >= specialFrom && l.noSpecials) dataErr.push(`bane ${l.id}: noSpecials etter at spesialfigurer er introdusert`);
    if (l.noSpecials && l.goals.some(g => g.type === 'special')) dataErr.push(`bane ${l.id}: special-mål med noSpecials`);
    if (l.layout && l.layout.some(row => /(^|\s)[0-9][BDAC]/.test(row)) && l.noSpecials) dataErr.push(`bane ${l.id}: spesial i layout med noSpecials`);
    if (l.id <= 3 && (!l.layout || l.layout.some(row => row.split(/\s+/).includes('.')))) dataErr.push(`bane ${l.id}: opplæringsbane må ha fast brett (ingen «.»)`);
    if (l.id <= 3 && !l.tutorial) dataErr.push(`bane ${l.id}: mangler tutorial`);
    if (l.teach && !TEACH.includes(l.teach)) dataErr.push(`bane ${l.id}: ukjent teach «${l.teach}»`);
    if (l.goals.some(g => g.type === 'home') && !(l.travellers || l.layout?.some(row => /h/.test(row)))) dataErr.push(`bane ${l.id}: home-mål uten reisende`);
    if (l.goals.some(g => g.type === 'home') && l.doors) dataErr.push(`bane ${l.id}: reisende og dører passer ikke sammen`);
    if (l.goals.some(g => g.type === 'guard') && !l.layout?.some(row => /g/.test(row))) dataErr.push(`bane ${l.id}: guard-mål uten vakter`);
    { const lay = (l.layout ?? []).join(' ').split(/\s+/);
      const snowy = lay.filter(t => /\*$/.test(t)).length, men = lay.filter(t => /^[0-9]?m\**$/.test(t)).length;
      const sg = l.goals.find(g => g.type === 'snow'), mg = l.goals.find(g => g.type === 'snowman');
      if (sg && !(sg.n === 'all' ? snowy > 0 : sg.n <= snowy)) dataErr.push(`bane ${l.id}: snow-mål ${sg.n} > snødekte celler ${snowy}`);
      if (mg && !(mg.n === 'all' ? men > 0 : mg.n <= men)) dataErr.push(`bane ${l.id}: snowman-mål ${mg.n} > snømenn ${men}`);
      if ((snowy || men) !== 0 && !l.winter) dataErr.push(`bane ${l.id}: snø/snømenn uten winter: true`);
      if (CHAPTERS.find(c => c.id === l.chapter)?.winter && !l.winter) dataErr.push(`bane ${l.id}: vinterkapittel uten winter: true`); }
    { const ht = l.goals.find(g => g.type === 'home'); const tot = (l.travellers?.total | 0) || (l.layout ?? []).join(' ').split(/\s+/).filter(t => /h/.test(t)).length;
      if (ht && ht.n > tot) dataErr.push(`bane ${l.id}: home-mål ${ht.n} > reisende ${tot}`); }
    try {
      const s = E.newGame(l);
      const pre = E.analyze(s.grid).groups.length;
      if (pre) dataErr.push(`bane ${l.id}: startbrettet har allerede ${pre} treff`);
      const free = ['row', 'col'].reduce((a, ax) => a + [...Array(l.N).keys()].filter(i => E.canShift(s, ax, i)).length, 0);
      if (free < 4) dataErr.push(`bane ${l.id}: bare ${free} linjer kan skyves`);
      for (const e of checkTutorial(l)) dataErr.push(`bane ${l.id} tutorial: ${e}`);
      const rs = E.starRules(l);
      if (!Array.isArray(rs) || rs.length !== 3 || rs.some(x => typeof x !== 'string' || x.length > 32)) dataErr.push(`bane ${l.id}: starRules må gi 3 korte tekster`);
    } catch (e) { dataErr.push(`bane ${l.id}: ${e.message}`); }
  }
  { const w = winnableInRound1(LEVELS[0]); if (w) dataErr.push(`bane 1 kan vinnes i første runde (${w})`); }
  if (!LEVELS.some(l => l.teach === 'chain' && l.tutorial && l.layout && !l.layout.some(r => r.split(/\s+/).includes('.')))) dataErr.push('ingen kjede-opplæringsbane med fast brett og tutorial');
  for (const c of CHAPTERS) if (!LEVELS.some(l => l.chapter === c.id)) dataErr.push(`kapittel ${c.id} er tomt`);
  if (JSON.stringify(dailyLevel('2026-12-09')) !== JSON.stringify(dailyLevel('2026-12-09'))) dataErr.push('dailyLevel er ikke deterministisk');
  if (dailyLevel('2026-12-09').seed === dailyLevel('2026-12-10').seed) dataErr.push('dailyLevel: samme frø for ulike datoer');
  { const d = dailyLevel('2026-12-09'); if (d.N !== 7 || d.C !== 5 || d.moves !== 3 || d.maxLen !== 2 || d.rounds !== 5) dataErr.push('dailyLevel følger ikke SPEC (7×7, 5 farger, 3 skyv, maks 2, 5 runder)'); }

  // ---- pass 3: mestring, sjeldne figurer, Tour-data
  const tours = Array.from({ length: tourN }, (_, i) => roadLevel(i + 1));
  for (const l of [...LEVELS, ...Array.from({ length: 40 }, (_, i) => tourLevel(i + 1))]) {
    const m = masteryFor(l), m2 = masteryFor(l);
    if (l.noMastery) { if (m.length) dataErr.push(`bane ${l.id}: noMastery, men masteryFor gir oppgaver`); continue; }
    if (l.chapter === 1 && l.id <= 3 && !l.noMastery) dataErr.push(`bane ${l.id}: opplæringsbane uten noMastery (ingen medaljer på bane 1–3)`);
    if (!Array.isArray(m) || m.length !== 3) { dataErr.push(`bane ${l.id}: masteryFor gir ${m?.length} oppgaver`); continue; }
    if (JSON.stringify(m) !== JSON.stringify(m2)) dataErr.push(`bane ${l.id}: masteryFor er ikke deterministisk`);
    if (new Set(m.map(t => t.id)).size !== 3) dataErr.push(`bane ${l.id}: masteryFor har like oppgaver`);
    for (const t of m) {
      if (!MASTERY_IDS.includes(t.id) || typeof t.text !== 'string' || !t.text || t.text.length > 34) dataErr.push(`bane ${l.id}: ugyldig oppgave ${JSON.stringify(t)}`);
      if (l.noSpecials && ['superCombo', 'conductor', 'specials', 'parade', 'combo2'].includes(t.id)) dataErr.push(`bane ${l.id}: ${t.id} uten spesialfigurer`);
      if (t.id === 'noBoosters') dataErr.push(`bane ${l.id}: noBoosters er en gratis oppgave (tatt ut i pass 5)`);
    }
  }
  if (RARES.length !== 12 || new Set(RARES.map(r => r.id)).size !== 12) dataErr.push('RARES: forventet 12 med unike id-er');
  const LOOKS = ['grandpa', 'baby', 'twins', 'chef', 'monocle', 'skates', 'doctor', 'dj', 'captain', 'flowerhat', 'professor', 'helmet'];
  for (const r of RARES) {
    if (!LOOKS.includes(r.look) || !(r.color >= 0 && r.color <= 5) || !r.name || !r.hint) dataErr.push(`RARES ${r.id}: ugyldig`);
    if (!LEVELS.some(l => E.rarePoolFor(l).includes(r.id))) dataErr.push(`RARES ${r.id}: dukker ikke opp på noen bane`);
  }
  if (new Set(RARES.map(r => r.look)).size !== 12) dataErr.push('RARES: looks er ikke unike');
  for (const l of tours) {
    const n = l.tour;
    try {
      if (JSON.stringify(roadLevel(n)) !== JSON.stringify(l)) dataErr.push(`tour ${n}: ikke deterministisk`);
      if (l.id !== `tour-${n}` || l.chapter !== 'tour' || !!l.festival !== (n % 5 === 0)) dataErr.push(`tour ${n}: id/chapter/festival`);
      for (const k of ['name', 'intro', 'N', 'C', 'moves', 'maxLen', 'rounds', 'seed', 'goals', 'starRounds']) if (l[k] == null) dataErr.push(`tour ${n}: mangler ${k}`);
      if (l.goals.some(g => g.type === 'home') && l.doors) dataErr.push(`tour ${n}: reisende og dører`);
      const s = E.newGame(l);
      if (E.analyze(s.grid).groups.length) dataErr.push(`tour ${n}: startbrettet har treff`);
      const free = ['row', 'col'].reduce((a, ax) => a + [...Array(l.N).keys()].filter(i => E.canShift(s, ax, i)).length, 0);
      if (free < 4) dataErr.push(`tour ${n}: bare ${free} linjer kan skyves`);
      for (const g of E.resolveGoals(l)) if (!(g.n > 0)) dataErr.push(`tour ${n}: mål ${JSON.stringify(g)}`);
    } catch (e) { dataErr.push(`tour ${n}: ${e.message}`); }
  }

  // Tour etter stopp 40 (snø-stopp): gyldige og deterministiske, snø bare fra stopp 41 og da med winter: true
  for (let n = 1; n <= 160; n++) {
    try {
      const l = tourLevel(n), lay = (l.layout ?? []).join(' ');
      const snowy = /\*/.test(lay) || /m/.test(lay) || l.goals.some(g => g.type === 'snow' || g.type === 'snowman');
      if (snowy && n <= 40) dataErr.push(`tour ${n}: snø før stopp 41`);
      if (snowy !== !!l.winter) dataErr.push(`tour ${n}: winter-flagg passer ikke med snø`);
      if (n <= 40) continue;
      if (JSON.stringify(tourLevel(n)) !== JSON.stringify(l)) dataErr.push(`tour ${n}: ikke deterministisk`);
      const s = E.newGame(l);
      if (E.analyze(s.grid).groups.length) dataErr.push(`tour ${n}: startbrettet har treff`);
      for (const g of E.resolveGoals(l)) if (!(g.n > 0)) dataErr.push(`tour ${n}: mål ${JSON.stringify(g)}`);
      if (masteryFor(l).length !== 3) dataErr.push(`tour ${n}: masteryFor`);
    } catch (e) { dataErr.push(`tour ${n}: ${e.message}`); }
  }
  const jobs = levels.map(l => ({ type: 'level', id: l.id, k: K_SEEDS }));
  for (const l of tours) jobs.push({ type: 'tour', n: l.tour, road: ROAD, k: tourK(K_SEEDS) });
  if (dailyArg || (!ids.length && !onlyTour)) for (const date of dailyDates(dailyN)) jobs.push({ type: 'daily', date });

  const res = { level: new Map(), daily: [] };
  const t0 = Date.now();
  if (jobs.length) await new Promise(done => {
    let next = 0, completed = 0; const workers = [];
    for (let w = 0; w < Math.min(os.cpus().length, jobs.length); w++) {
      const wk = new Worker(SELF, { workerData: 'levels.verify' }); workers.push(wk);
      const feed = () => { if (next < jobs.length) wk.postMessage(jobs[next++]); };
      wk.on('message', m => {
        if (m.type === 'daily') res.daily.push(m.res); else res.level.set(m.res.id, m.res);   // tour: id 'tour-n'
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
  const allC = [], allT = [];
  const rate = new Map();

  if (levels.length) {
    console.log(`\nBaneverifisering på det ekte brettet (nytt påfyll per forsøk): Menneske ${K_SEEDS} forsøk, God spiller ${Math.ceil(K_SEEDS / 2)} forsøk; «alt» = Menneske på ${Math.ceil(K_SEEDS / 4)} andre frø (bare info). ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
    console.log(pad('id', 3) + pad('navn', 21) + pad('kap', 4) + pad('N/C/s/L/r', 12) + pad('Menneske', 14) + pad('God', 12) + pad('★ God 1/2/3', 13) + pad('★rundr', 8) + pad('alt', 7) + pad('kask p50/90', 12) + pad('tid p50/90', 11) + 'status');
    for (const l of levels) {
      const r = res.level.get(l.id), j = judge(l, r);
      rate.set(l.id, j.hr);
      const rc = [...r.human, ...r.good].flatMap(x => x.rounds.map(y => y.casc).filter(c => c > 0));
      const rt = [...r.human, ...r.good].flatMap(x => x.rounds.map(y => y.time));
      allC.push(...rc); allT.push(...rt);
      const sd = j.gw.length ? [1, 2, 3].map(k => Math.round(100 * j.gw.filter(x => x.stars === k).length / j.gw.length)).join('/') : '-';
      const st = j.errs.length ? `FEIL: ${j.errs.join('; ')}` : 'OK';
      j.errs.length ? bad++ : ok++;
      console.log(pad(l.id, 3) + pad(l.name + (l.hard ? ' ▲' : ''), 21) + pad(l.chapter, 4) + pad(`${l.N}/${l.C}/${l.moves}/${l.maxLen}/${l.rounds}`, 12)
        + pad(`${Math.round(j.hr * 100)}% r~${pct(j.hw.map(x => x.winRound), 0.5)}`, 14) + pad(`${Math.round(j.gr * 100)}% r~${pct(j.gw.map(x => x.winRound), 0.5)}`, 12)
        + pad(sd, 13) + pad((l.starRounds || []).join('/'), 8) + pad(j.tr == null ? '-' : Math.round(j.tr * 100) + '%', 7) + pad(`${pct(rc, 0.5)}/${pct(rc, 0.9)}`, 12) + pad(`${pct(rt, 0.5).toFixed(1)}/${pct(rt, 0.9).toFixed(1)}`, 11) + st);
    }
    // kurve: toppbaner vanskeligere enn naboene, pustepause etter
    if (!ids.length) {
      const curve = [];
      for (const [i, l] of LEVELS.entries()) {
        if (!l.hard) continue;
        const prev = LEVELS[i - 1], next = LEVELS[i + 1], h = rate.get(l.id);
        if (prev && !prev.hard && rate.get(prev.id) <= h) curve.push(`toppbane ${l.id} (${Math.round(h * 100)} %) er ikke vanskeligere enn bane ${prev.id}`);
        if (next && rate.get(next.id) <= h) curve.push(`ingen pustepause etter toppbane ${l.id}: bane ${next.id} har ${Math.round(rate.get(next.id) * 100)} %`);
      }
      if (curve.length) { console.log('KURVE-FEIL:\n  ' + curve.join('\n  ')); bad += curve.length; }
      const cm = pct(allC, 0.5), c9 = pct(allC, 0.9), tm = pct(allT, 0.5), t9 = pct(allT, 0.9);
      const tempoErr = cm > 3 || c9 > 5 || tm > 8;
      console.log(`\nRundelengde (alle baner): kaskader i runder med treff median ${cm}, p90 ${c9}, maks ${Math.max(...allC)}; avspilling median ${tm.toFixed(1)} s, p90 ${t9.toFixed(1)} s, maks ${Math.max(...allT).toFixed(1)} s  ${tempoErr ? 'FEIL (mål: median ≤ 3, p90 ≤ 5, tid median ≤ 8 s)' : 'OK'}`);
      if (tempoErr) bad++;
    }
  }
  // ---- mestring: hvor ofte klarer bot-seirene hver oppgave (bragder som aldri klares = FEIL)
  if (levels.length || tours.length) {
    const lines = [], merr = [];
    for (const l of [...levels, ...tours]) {
      const r = res.level.get(l.id); if (!r) continue;
      const wins = [...r.human, ...r.good].filter(x => x.won);
      const tasks = masteryFor(l);
      const rates = tasks.map(t => [t.id, wins.length ? wins.filter(x => x.mastery.includes(t.id)).length / wins.length : 0]);
      lines.push(`${pad(l.id, 8)}` + rates.map(([id, p]) => pad(`${id} ${Math.round(p * 100)}%`, 19)).join(''));
      // pass 5: en bragd skal være en bragd: ikke gratis (> 95 % av bot-seirene), og ikke nesten umulig (< 4 %)
      for (const [id, p] of rates) {
        if (wins.length < 8 || l.tour || ['noUndo', 'noBoosters'].includes(id)) continue;   // Tour-medaljer vises ikke (ui)
        if (id === 'onlyRows' || id === 'onlyCols') {   // et bevisst valg botene aldri tar: sjekk at det går an
          const axis = id === 'onlyRows' ? 'row' : 'col'; let w = 0;
          for (let k = 0; k < 24; k++) {
            const rnd = mulberry(k * 7919 + 13); let s = E.newGame(l, { seed: altSeed(l, k) });
            while (!s.over) { const r = E.cloneState(humanRound(s, rnd, { axis })); E.resolveRound(r); s = r; }
            if (s.won && E.masteryDone(s).includes(id)) w++;
          }
          lines[lines.length - 1] += ` (${id}-bot ${Math.round(w / 24 * 100)}%)`;
          if (w / 24 < 0.15) merr.push(`${l.id}: «${id}» er for tung (Menneske som bare skyver ${axis === 'row' ? 'rader' : 'kolonner'} vinner ${Math.round(w / 24 * 100)} %)`);
          continue;
        }
        if (p < 0.04) merr.push(`${l.id}: «${id}» klares nesten aldri av botene (${Math.round(p * 100)} % av ${wins.length} seire)`);
        if (p > 0.95) merr.push(`${l.id}: «${id}» er gratis (${Math.round(p * 100)} % av ${wins.length} seire)`);
      }
    }
    console.log('\nMestring (andel av bot-seire som klarer oppgaven; botene bruker aldri angre/hjelpemidler):');
    for (let i = 0; i < lines.length; i += 2) console.log('  ' + pad(lines[i], 66) + (lines[i + 1] ?? ''));
    const rareGames = [...res.level.values()].flatMap(x => x.human), rr = rareGames.filter(x => x.rares > 0).length;
    console.log(`  Sjeldne figurer reddet i ${Math.round(100 * rr / Math.max(1, rareGames.length))} % av Menneske-spillene.`);
    if (merr.length) { console.log('MESTRING-FEIL:\n  ' + merr.join('\n  ')); bad += merr.length; }
  }
  // ---- Tour
  if (tours.length) {
    console.log(`\nTour-stopp 1–${tours.length} ${ROAD === 2 ? ', vei 2 ' : ''}(Menneske ${tourK(K_SEEDS)} frø):`);
    console.log(pad('n', 4) + pad('navn', 20) + pad('N/C/s/L/r', 12) + pad('mål', 34) + pad('Menneske', 14) + pad('God', 12) + pad('★ God 1/2/3', 13) + 'status');
    const ord = [], fest = [];
    for (const l of tours) {
      const r = res.level.get(l.id), j = judge({ ...l, chapter: 99 }, r);
      const errs = j.errs.filter(e => !/^Menneske|^for lett/.test(e));
      const [lo, hi] = l.festival ? [0.4, 0.78] : [0.62, l.tour === 1 ? 1 : 0.95];   // pass 8: første stopp er en myk start, som kap. 1
      if (j.hr < lo) errs.push(`Menneske vinner ${Math.round(j.hr * 100)} % (krav ≥ ${Math.round(lo * 100)} %)`);
      if (j.hr > hi) errs.push(`for lett: Menneske vinner ${Math.round(j.hr * 100)} % (maks ${Math.round(hi * 100)} %)`);
      (l.festival ? fest : ord).push(j.hr); rate.set(l.id, j.hr);
      const sd = j.gw.length ? [1, 2, 3].map(k => Math.round(100 * j.gw.filter(x => x.stars === k).length / j.gw.length)).join('/') : '-';
      const gs = l.goals.map(g => g.type + (g.color != null ? g.color : '') + ':' + g.n).join(' ');
      errs.length ? bad++ : ok++;
      console.log(pad(l.tour + (l.festival ? '★' : ''), 4) + pad(l.name, 20) + pad(`${l.N}/${l.C}/${l.moves}/${l.maxLen}/${l.rounds}`, 12) + pad(gs, 34)
        + pad(`${Math.round(j.hr * 100)}% r~${pct(j.hw.map(x => x.winRound), 0.5)}`, 14) + pad(`${Math.round(j.gr * 100)}%`, 12) + pad(sd, 13) + (errs.length ? 'FEIL: ' + errs.join('; ') : 'OK'));
    }
    const avg = a => a.length ? Math.round(100 * a.reduce((x, y) => x + y, 0) / a.length) : 0;
    console.log(`  Snitt Menneske: vanlige stopp ${avg(ord)} %, festivalstopp ${avg(fest)} %.`);
    // pass 7: rampe innen hver region (≈ 90 → 75 %): de fire første vanlige stoppene er lettere enn de fire siste
    const ramp = [];
    for (let k = 0; k * 10 < tours.length; k++) {
      const ords = tours.slice(k * 10, k * 10 + 10).filter(l => !l.festival).map(l => rate.get(l.id));
      if (ords.length < 8) continue;
      const a = avg(ords.slice(0, 4)), b = avg(ords.slice(4));
      ramp.push(`${tourRegion(k * 10 + 1).name} ${a} → ${b} %`);
      if (a < b + 3) { console.log(`  RAMPE-FEIL: ${tourRegion(k * 10 + 1).name}: første halvdel ${a} %, andre halvdel ${b} % (skal synke)`); bad++; }
    }
    if (ramp.length) console.log(`  Rampe per region (vanlige stopp, første 4 → siste 4): ${ramp.join(' · ')}`);
  }
  if (res.daily.length) {
    const d = res.daily.sort((a, b) => a.date.localeCompare(b.date)), sc = d.map(x => x.score);
    const n3 = d.filter(x => x.stars === 3).length, n2 = d.filter(x => x.stars >= 2).length, n1 = d.filter(x => x.stars >= 1).length;
    console.log(`\nDagens brett over ${d.length} datoer (God spiller, alle 5 runder): poeng p10 ${pct(sc, 0.1)}, p25 ${pct(sc, 0.25)}, median ${pct(sc, 0.5)}, p75 ${pct(sc, 0.75)}, p90 ${pct(sc, 0.9)}`);
    console.log(`  stjerner ${DAILY.stars.join('/')}: ≥1★ ${n1}/${d.length}, ≥2★ ${n2}/${d.length}, 3★ ${n3}/${d.length}`);
    const derr = [];
    if (n1 < d.length * 0.85) derr.push('for få når målet');
    if (n3 === 0 || n3 > d.length * 0.4) derr.push('3 stjerner bør være krevende men mulig');
    if (n2 < d.length * 0.35 || n2 > d.length * 0.85) derr.push('2 stjerner utenfor 35–85 %');
    console.log('  ' + (derr.length ? 'FEIL: ' + derr.join('; ') + ` [forslag ${[pct(sc, 0.12), pct(sc, 0.45), pct(sc, 0.8)].map(x => Math.round(x / 50) * 50).join('/')}]` : 'OK'));
    derr.length ? bad++ : ok++;
  }
  console.log(`\n${ok} OK, ${bad} med feil${dataErr.length ? `, ${dataErr.length} datafeil` : ''}.`);
  if (dataErr.length) console.log('DATAFEIL:\n  ' + dataErr.join('\n  '));
  process.exitCode = bad || dataErr.length ? 1 : 0;
}

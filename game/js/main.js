// main.js – oppstart og kobling: motor + brett + effekter + lyd + baner + lagring + skjermer.
// ui.js eier skjermene og lagring av fremgang (ui.result lagrer selv). Her lages spill-tilstanden, brettet og effektene,
// og runden kjøres: resolveRound -> board.playEvents -> replikker -> HUD -> (Festparade) -> (fortsett-tilbud) -> (resultat).
// Hjelpemidler (hammer, +1 skyv, stokk om) brukes her: motoren endrer tilstanden, brettet spiller av, ui trekker fra
// beholdningen (store).

import * as engine from './engine.js';
import * as figures from './figures.js';
import * as store from './store.js';
import * as levels from './levels.js';
import { createBoard, warmLevel } from './board.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import * as lines from './gags.js';
import { loadLogo } from './scenes.js';
import { loadIcons } from './icons.js';
import { cutsDone } from './sprites.js';

const vibrate = p => { try { navigator.vibrate?.(p); } catch (e) {} };
const wait = ms => new Promise(r => setTimeout(r, ms));

// opts.band: når musikkpaviljongen er bygd, får byens låt en tuba (leses hver takt)
const audio = createAudio({ band: () => { try { return !!ui.data?.town?.built?.includes('bandstand'); } catch (e) { return false; } } });
const root = document.getElementById('app');
// sjeldne figurer: figures må vite hvilket utseende hver id har
try { if (Array.isArray(levels.RARES)) figures.setRares?.(levels.RARES); } catch (e) { console.warn(e); }
// navn: én kilde (store.nameFor) – figures.nameFor bruker den også (byen, bursdager)
try { if (typeof store.nameFor === 'function') figures.setNamer?.(store.nameFor); } catch (e) { console.warn(e); }

// ---- bakgrunnsmusikk: én stemning per kapittelgruppe (audio.music); ui-skjermene setter 'home' / 'town'
const GAME_MOODS = new Set(['meadow', 'garden', 'circus', 'night', 'market', 'stroll', 'snow']);
function moodFor(level) {
  if (!level) return 'home';
  if (level.winter) return 'snow';
  if (level.rehearsal) return 'circus';
  if (level.tour) return tourMood(level);
  if (level.daily) return 'meadow';
  const ch = level.chapter | 0;
  // pass 7: kapittel 2 har sin egen stemning («garden») – L1–9 var én og samme løkke
  return ch <= 1 ? 'meadow' : ch === 2 ? 'garden' : ch === 3 || ch === 8 ? 'circus' : ch <= 5 ? 'night' : ch <= 7 ? 'market' : ch === 9 ? 'stroll' : ch === 10 ? 'garden' : 'snow';
}
// pass 8: Touren hadde én låt («stroll») på 40 stopp på rad – nå én per region, og sirkuset på festivalene
const TOUR_MOODS = { seaside: 'market', orchard: 'garden', mountains: 'meadow', oldtown: 'stroll', frost: 'snow', meadows: 'garden' };
function tourMood(level) {
  if (level.festival) return 'circus';
  let id = level.region;
  try { id = id || levels.tourRegion?.(level.tour)?.id; } catch (e) {}
  return TOUR_MOODS[id] || 'stroll';
}
// starten i løkka (A / B / A' / C) følger banen og forsøket; introen bruker samme tall, så låten går rett videre inn i spillet
const sectionFor = (level, attempt) => ((level.tour | 0) || (level.id | 0)) + (attempt | 0);
function musicSettings() { try { audio.music?.enable?.(settings().music !== false); } catch (e) {} }

// ---- bursdag: store.birthdayFor (≈1 av 8 starter, egen tilfeldighet – rører aldri brettets) velger navn og figur
function birthdayFor(level, attempt, state, tut) {
  let b = null;
  try {
    if (typeof store.birthdayFor === 'function') b = store.birthdayFor(level.tour ? 'tour-' + level.tour : level.id, attempt);
    else if (!level.daily && (level.id | 0) > 3 && Math.random() < 1 / 8) b = { name: null, pick: Math.random() };
  } catch (e) { b = null; }
  if (!b || level.daily || tut) return null;
  const cand = [];
  state.grid.forEach(row => row.forEach(t => { if (t && (!t.kind || t.kind === 'normal') && !t.sleep && !t.crate && !t.guard && !t.stubborn && !t.snowman && !t.home && !t.umbrella && !t.rare) cand.push(t); }));
  if (!cand.length) return null;
  const t = cand[Math.min(cand.length - 1, Math.floor((+b.pick || 0) * cand.length))];
  let name = b.name;
  if (!name) { try { name = figures.nameFor?.(`${level.id}:${t.id}`) || 'Dot'; } catch (e) { name = 'Dot'; } }
  return { id: t.id, name, ...(b.key ? { key: String(b.key) } : {}) };
}

// innstillinger (ui.data.settings): fargeblind-symboler og rask avspilling
const settings = () => { try { return ui.data?.settings || {}; } catch (e) { return {}; } };
const fastOn = () => !!settings().fast;
const PACE = () => (fastOn() ? 1 / 1.6 : 1);                 // ventetider mellom avspilling og replikker/resultat
// utseendet til brettet: ui.look() ({hood, outfit, colorblind}); fargeblind fra innstillingene hvis ui ikke tar det med
function lookNow() {
  let l = {};
  try { l = ui.look() || {}; } catch (e) {}
  return l.colorblind == null ? { ...l, colorblind: !!settings().colorblind } : l;
}
// streak-bonus: spesial på brettet fra start (ikke på dagens bane / opplæring)
// opplæringsbaner for spesialer: ingen streak-bonus som gir bort brikken banen skal lære bort (A: level.noStreak / lesson)
const LESSON_IDS = new Set([4, 6, 8, 12, 13]);
const isLesson = level => !!(level && !level.tour && !level.daily && (level.noStreak || level.noStreakBonus || level.lesson || (level.noStreakBonus == null && LESSON_IDS.has(level.id | 0))));
function startSpecialFor(level) {
  if (level.daily || (Array.isArray(level.tutorial) && level.tutorial.length) || isLesson(level)) return null;
  const n = (() => { try { return ui.data?.winStreak | 0; } catch (e) { return 0; } })();
  // store.startSpecialFor (kontrakten); reserve med samme regel: 3 → Lifter, 5 → Acrobat, 8+ → Conductor
  try { if (typeof store.startSpecialFor === 'function') return store.startSpecialFor(n, level) || null; } catch (e) { return null; }
  return n >= 8 ? 'conductor' : n >= 5 ? 'acrobat' : n >= 3 ? 'bearer' : null;
}
// stemmen til en figur: samme nøkkel som brettet bruker (bugs #8 – rare: rareKey, ellers fikk samme figur to stemmer)
const whoOf = t => {
  if (!t) return null;
  let rare = null;
  if (t.rare) { try { rare = figures.rareKey?.(t.rare) ?? t.rare; } catch (e) { rare = t.rare; } }
  return { id: t.id, color: t.color, kind: t.kind, rare };
};
const rareById = id => { try { return (levels.RARES || []).find(r => r.id === id) || null; } catch (e) { return null; } };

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
  // menyen/arket kan ha holdt musikken nede (pause) – slipp alltid når spillet forlates (bugs #1)
  try { audio.pause?.(false); } catch (e) {}
  try { hint(s, null); } catch (e) {}
  try { s.board?.destroy(); } catch (e) { console.warn(e); }
  try { s.fx?.destroy?.(); } catch (e) { console.warn(e); }
  for (const an of s.flyAnims) { try { an.cancel(); } catch (e) {} }
  try { s.flyEl?.remove(); } catch (e) {}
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
  for (const an of s.flyAnims) { try { want ? an.pause() : an.play(); } catch (e) {} }
  try { audio.pause?.(want); } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (session && document.hidden) keepSafe(session, false);
  if (session) setPaused(session, 'hidden', document.hidden);
});
addEventListener('pagehide', () => { if (session) keepSafe(session, true); });

// ---- pass 8: spillet som pågår lagres (store.saveRun, egen nøkkel) og kan fortsettes etter en omlasting.
// Lagres med en gang runden er REGNET UT (før avspillingen), etter hvert hjelpemiddel, og når fanen skjules/lukkes – alltid med
// tilfeldighetens tilstand, så en omlasting aldri gir en ny sjanse på en dårlig runde. Skyvene i den påbegynte runden ligger som
// en liste (ext.slides) og gjøres om igjen, så de fortsatt kan angres.
const runLevelId = level => (level.tour ? 't' + level.tour : level.id);
// all lagring går via ui.persist: fletter med en annen fane, og sier fra én gang hvis lagring ikke virker
const saveData = () => (ui.data ? (typeof ui.persist === 'function' ? ui.persist() : store.save?.(ui.data)) : false);
const storedRun = () => { try { return (ui.data && store.loadRun?.(ui.data)) || null; } catch (e) { return null; } };
const isRunOf = (run, level) => !!run && String(run.levelId) === String(runLevelId(level)) && !!run.ext?.encore === !!level.encore;
const spentAny = s => Object.values(s.spent).some(n => n > 0);
const runnable = s => !!s && !s.recorded && !s.level.daily && !s.level.rehearsal && !!ui.data && typeof store.saveRun === 'function' && typeof engine.snapshotGame === 'function';
// tilstanden før rundens (angrebare) skyv, og skyvene selv
function runBase(state) {
  const st = engine.cloneState(state), slides = [];
  if (st.over) return { st, slides };
  for (let g = 0; g < 40; g++) {
    const u = st.undoStack[st.undoStack.length - 1];
    if (!u || u.snap || !u.shift) break;
    const sh = { ...u.shift };
    if (!engine.undo(st, { count: false })) return { st: engine.cloneState(state), slides: [] };
    slides.unshift(sh);
  }
  return { st, slides };
}
const offBoard = (s, id) => { try { return !s.state.grid.some(row => row.some(t => t && t.id === id)); } catch (e) { return false; } };
function saveRunNow(s) {
  if (!runnable(s) || !(s.played || spentAny(s))) return false;
  try {
    const { st, slides } = runBase(s.state), snap = engine.snapshotGame(st);
    if (!snap) return false;
    const gp = engine.goalProgress(s.state).map(g => ({ type: g.type, color: g.color, kind: g.kind, have: Math.min(g.have, g.n), n: g.n }));
    const b = s.birthday, f = s.friend;
    const ext = { slides, hints: s.hintsLeft | 0, pips: s.pipsSaved | 0, pipCaught: s.pipCaught, friends: [...s.albumed], twist: s.level.twist?.id, encore: s.level.encore ? 1 : undefined,
      lucky: s.luckyRec || undefined, perfect: s.perfectShown ? 1 : undefined, dry: s.dry | 0, nudged: s.nudged ? 1 : undefined,
      bday: b ? { id: b.id, name: b.name, color: b.color, key: b.key, done: !!s.bdayDone, due: !s.bdayDone && !!s.bdayRound && offBoard(s, b.id) } : undefined,
      friend: f ? { id: f.id, name: f.name, times: f.times, rosterId: f.rosterId, done: !!f.done, due: !f.done && !!s.friendRound && offBoard(s, f.id) } : undefined };
    if (s.near) { try { if (JSON.stringify(s.near).length < 3000) ext.near = s.near; } catch (e) {} }
    const ok = !!store.saveRun(ui.data, { v: 1, levelId: runLevelId(s.level), attempt: s.attempt, snap, round: s.state.round, rounds: s.state.rounds ?? s.level.rounds, goals: gp, savedAt: Date.now(),
      ...(s.buddy ? { buddy: { kind: s.buddy.kind, booster: s.buddy.booster || null } } : {}), boostersSpent: { ...s.spent }, ext });
    if (ok) s.wrote = true;
    return ok;
  } catch (e) { console.warn(e); return false; }
}
const clearRunOf = level => { try { if (isRunOf(storedRun(), level)) store.clearRun?.(ui.data); } catch (e) { console.warn(e); } };
// det som er avgjort, men som ennå bare skal feires i avspillingen (bursdagsgave, venn reddet igjen): gi det stille
function settlePending(s) {
  if (!s || s.dead || s.level.rehearsal) return;
  const gone = id => offBoard(s, id);
  const b = s.birthday, f = s.friend;
  if (b && !s.bdayDone && !s.bdayHammered && s.bdayRound && gone(b.id)) {
    s.bdayDone = true;
    try { if (!birthdayDone(s.level, b)) { store.recordBirthday?.(ui.data, { name: b.name, levelId: s.level.id ?? levelIdOf(s.level), levelName: s.level.name || '', key: bdayKey(s.level, b) }); markBirthday(s.level, b); saveData(); } } catch (e) { console.warn(e); }
  }
  if (f && !f.done && s.friendRound && gone(f.id)) friendRescued(s, {});
}
// skjult fane / siden lukkes: lagre det som er. closing: siden forsvinner, så ventende gaver gis nå
function keepSafe(s, closing) {
  if (!s || s.dead) return;
  try { if (closing) settlePending(s); saveRunNow(s); } catch (e) { console.warn(e); }
}
// spillet forlates (ikke Restart): lagre, eller gi tilbake en buddy som aldri kom i bruk
function leaveSession(s) {
  if (!s || s.dead || s.recorded || s.level.rehearsal) { if (s) settlePending(s); return; }
  settlePending(s);
  const u = !s.played ? unusedBuddy(s, s.level) : null, onlyBuddy = u && u.booster && Object.entries(s.spent).every(([k, n]) => n === (k === u.booster ? 1 : 0));
  if (s.played || (spentAny(s) && !onlyBuddy)) { saveRunNow(s); return; }
  if (onlyBuddy) { refundBuddy(u); s.spent = {}; }
  // ingenting spilt: et eldre, halvferdig spill på en annen bane får plassen sin tilbake
  if (s.wrote) { try { if (s.prevRun) store.saveRun(ui.data, s.prevRun); else clearRunOf(s.level); } catch (e) { console.warn(e); } }
}
// banen et lagret spill hører til: slik den ble spilt (Tour-vri, Encore)
function levelsForRun(run, given) {
  const out = [], x = run.ext || {}, m = /^(?:t|tour-)(\d+)$/.exec(String(run.levelId));
  const add = f => { try { const l = f(); if (l) out.push(l); } catch (e) {} };
  if (given) add(() => given);
  if (m) { if (x.twist) add(() => levels.tourLevel(+m[1], { twist: x.twist })); add(() => levels.tourLevel(+m[1])); }
  else { add(() => levels.LEVELS.find(l => String(l.id) === String(run.levelId))); }
  for (const l of out.slice()) add(() => levels.olderEditions?.(l)[0]);            // pass 9: spill som ble forlatt før banen ble justert
  if (x.encore && typeof engine.encoreLevel === 'function') return out.map(l => (l.encore ? l : engine.encoreLevel(l)));
  return out;
}
// kan ikke fortsettes (banen er endret i en oppdatering): alt som ble brukt på spillet gis tilbake
function dropRun(run) {
  try { store.clearRun?.(ui.data); } catch (e) {}
  let n = 0;
  for (const [k, v] of Object.entries(run?.boostersSpent || {})) if (v > 0) { try { store.addBooster(ui.data, k, v); n += v; } catch (e) {} }
  if (n) { try { saveData(); } catch (e) {} }
  ui.toast?.(n ? 'This level has changed since you left, so it starts fresh. Your boosters are back in the bag.' : 'This level has changed since you left, so it starts fresh.', 4200);
}
function restoreRun(run, given) {
  for (const level of levelsForRun(run, given)) {
    let state = null;
    try { state = engine.restoreGame?.(level, run.snap) || null; } catch (e) { state = null; }
    if (!state || (state.over && state.won)) continue;
    for (const sh of Array.isArray(run.ext?.slides) ? run.ext.slides : []) { try { if (!sh || !engine.applyShift(state, sh.axis, sh.idx, sh.steps)) break; } catch (e) { break; } }
    return { level, state };
  }
  return null;
}
function savedRunInfo() {
  const run = storedRun(); if (!run) return null;
  const level = levelsForRun(run)[0];
  return level ? { level, levelId: run.levelId, round: run.round, rounds: run.rounds, goals: run.goals || [], savedAt: run.savedAt, run } : null;
}
function resumeRun() {
  const i = savedRunInfo(); if (!i) return false;
  startLevel(i.level, { run: i.run });
  return !!session && !!session.resumed;
}


// ---- skjermleser: én setning etter hver runde (engine.summarizeRound + målframdrift), via ui.announce
const COLOR_PL = ['reds', 'yellows', 'greens', 'blues', 'purples', 'oranges'];
const GOAL_NOUN = { score: 'points', rescue: 'figures', chain: 'chains', square: 'squares', special: 'specials', wake: 'sleepers woken', crate: 'crates smashed',
  paint: 'squares chalked', link: 'figures linked in chains', home: 'travellers home', guard: 'guards sent off', umbrella: 'umbrellas popped', snow: 'snowy squares cleared', snowman: 'snowmen melted', pip: 'Pips caught' };
const GOAL_ONE = { chain: 'chain', square: 'square', special: 'special', wake: 'sleeper woken', crate: 'crate smashed', paint: 'square chalked', link: 'figure linked in a chain', home: 'traveller home',
  guard: 'guard sent off', umbrella: 'umbrella popped', snow: 'snowy square cleared', snowman: 'snowman melted', pip: 'Pip caught' };
const goalNoun = (g, n) => (g.type === 'rescue' && g.color != null ? COLOR_PL[g.color] || 'figures' : (n === 1 && GOAL_ONE[g.type]) || GOAL_NOUN[g.type] || g.type);
function roundSpeech(sum, state) {
  const bits = [];
  bits.push(sum.matches ? `${sum.matches} ${sum.matches === 1 ? 'match' : 'matches'}` : 'No matches');
  if (sum.bestChain > 1) bits.push(`chain ×${sum.bestChain}`);
  if (sum.cascades > 1) bits.push(`cascade ×${sum.cascades}`);
  if (sum.specials) bits.push(`${sum.specials} special${sum.specials > 1 ? 's' : ''}`);
  if (sum.points) bits.push(`+${sum.points} points`);
  for (const g of sum.gains || []) if (g.n > 0 && g.type !== 'score') bits.push(`${g.n} ${g.type === 'rescue' ? (g.color != null ? (g.n === 1 ? COLOR_PL[g.color].replace(/s$/, '') : COLOR_PL[g.color]) : 'figures') + ' rescued' : goalNoun(g, g.n)}`);
  let text = bits.join(', ') + '.';
  try {
    const gp = engine.goalProgress(state).filter(g => !g.done && g.type !== 'score');
    for (const g of gp.slice(0, 3)) text += ` ${Math.min(g.have, g.n)} of ${g.n} ${goalNoun(g)}.`;
  } catch (e) {}
  if (!state.over) text += state.level?.rehearsal ? ` Round ${state.round}.` : ` Round ${state.round} of ${state.rounds ?? state.level?.rounds ?? '?'}.`;
  return text;
}
function announce(text) { try { ui.announce?.(text); } catch (e) {} }

// ---- tastatur: Enter = Ferdig, Z/Backspace = Angre, H = hint (piltaster og Shift+pil tas av brettet)
document.addEventListener('keydown', e => {
  const s = session;
  if (!s || s.dead || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
  if (document.querySelector('.sheet.on')) return;                       // et ark (meny, fortsett …) er åpent
  if (!s.board.el.isConnected) return;
  const onBtn = t && t.closest && t.closest('button,a,[role=button]');
  const k = e.key;
  if (k === 'Enter' && !onBtn) { if (s.running || s.state.over || s.board.busy) return; e.preventDefault(); runRound(); }
  else if (k === 'z' || k === 'Z' || (k === 'Backspace' && !onBtn)) { if (s.running || s.board.busy) return; e.preventDefault(); if (undoMove()) announce(`Undone. ${s.state.movesLeft} ${s.state.movesLeft === 1 ? 'slide' : 'slides'} left.`); else announce(s.level.noUndo ? 'No Undo at this stop.' : 'Nothing to undo.'); }
  else if (k === 'h' || k === 'H') { if (s.running || s.state.over || s.board.busy) return; e.preventDefault();
    if (onHint() === false) { announce('No hint available.'); return; }
    const sh = s.hinted && s.hinted.shift;
    if (sh) announce(`Hint: slide ${sh.axis === 'row' ? 'row' : 'column'} ${sh.idx + 1} ${sh.axis === 'row' ? (sh.steps > 0 ? 'right' : 'left') : (sh.steps > 0 ? 'down' : 'up')}${Math.abs(sh.steps) > 1 ? ' ' + Math.abs(sh.steps) + ' steps' : ''}. Use Shift and arrow keys.`);
  }
});

// Esc mens hammeren venter på et mål: avbryt hammeren (ikke åpne menyen) – uansett hvor fokus står
document.addEventListener('keydown', e => {
  const s = session;
  if (e.key !== 'Escape' || !s || s.dead || !s.board?.picking || document.querySelector('.sheet.on')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  s.board.cancelPick();
}, true);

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
  try { seenMem = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); } catch (e) { seenMem = null; }
  if (!seenMem || typeof seenMem !== 'object' || Array.isArray(seenMem)) seenMem = {};       // ødelagt nøkkel: en tekst eller et tall ga feil i hver runde
  return seenMem;
}
function markSeen(k, v = true) { const d = seen(); d[k] = v; try { localStorage.setItem(SEEN_KEY, JSON.stringify(d)); } catch (e) {} }
// ---- tilbakemeldingskø: høyst ÉN tekst (snakkeboble, merkelapp, kommentator) i tillegg til rundeoppsummeringen.
// Alle som vil si noe spør først (mayTalk); den som får plassen holder den i ms. Brettet får samme spørsmål (opts.mayTalk).
function mayTalk(s, kind = '', ms = 1700) {
  if (!s || s.dead) return false;
  const now = performance.now();
  if (now < (s.talkUntil || 0)) return false;
  s.talkUntil = now + ms; s.talkKind = kind;
  return true;
}

const SPECIAL_INFO = {
  bearer: 'New: the *Lifter* – clears its column when matched',
  acrobat: 'New: the *Acrobat* – clears its row when matched',
  conductor: 'New: the *Conductor* – clears every hood of his colour when matched',
  circus: 'New: the *Circus* – clears everything around it when matched',
  postman: 'New: the *Postman* – match him and he rides to the spot where you need help most, and clears around it',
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
  if (s.infoQ.length === 1 && !s.infoWait) nextInfo(s);
}
// et betalt hint som fortsatt vises (hånda står), med grunnen sin – den skal aldri forsvinne under en forklaring (bugs #2)
const hintStanding = s => !!(s && s.hinted && s.hinted.reason && !s.hinted.textGone && s.board?.hinting && !s.running);
function nextInfo(s) {
  const q = s.infoQ; if (!q || s.dead) return;
  // én tekst om gangen: står rundeoppsummeringen, venter forklaringen til den er borte
  const hold = (s.sumShown ? s.feedHoldUntil || 0 : 0) - performance.now();
  if (q.length && hold > 0) { if (!s.infoWait) s.infoWait = later(s, () => { s.infoWait = null; nextInfo(s); }, hold + 120); return; }
  if (!q.length) {
    if (s.coached) { s.coachKey = null; updateCoach(s); }
    // køen er tom: står et betalt hint fortsatt, kommer grunnen tilbake i banneret
    if (hintStanding(s) && s.hintKind !== 'hint') hint(s, s.hinted.reason, 0, { kind: 'hint' });
    return;
  }
  const [text, ms, kind] = q[0];
  // hint-grunnen i køen: bare hvis hintet fortsatt står (ellers hopp over den)
  if (kind === 'hintReason') {
    if (!hintStanding(s) || s.hinted.reason !== text) { q.shift(); nextInfo(s); return; }
    s.hintBusyUntil = performance.now() + ms;
    hint(s, text, 0, { kind: 'hint' });
    later(s, () => { q.shift(); nextInfo(s); }, ms + 150);
    return;
  }
  s.hintBusyUntil = performance.now() + ms;
  hint(s, text, ms, { kind: 'info' });
  later(s, () => { q.shift(); nextInfo(s); }, ms + 150);
}
// hint-grunnen mens en forklaring står: rett etter den som vises nå (foran resten av køen), aldri droppet
function queueHintReason(s, reason) {
  const q = s.infoQ || (s.infoQ = []);
  for (let k = q.length - 1; k >= 1; k--) if (q[k][2] === 'hintReason') q.splice(k, 1);
  if (!q.length) { hint(s, reason, 0, { kind: 'hint' }); return; }
  q.splice(1, 0, [reason, 3400, 'hintReason']);
}

// ---- replikker knyttet til hendelser (vekket, sta som gir seg, dør, rundt kanten, snømann …)
// Under avspillingen: høyst én per runde, og sjelden nok til å holde seg frisk (første gang per type: ofte, siden sjelden).
// Tekstene kommer fra ui.quip (C) når den finnes; ellers egne reserver.
const QUIP_FALLBACK = {
  wake: ['Five more minutes …', 'I’m up! I’m up!'], stubborn: ['FINE.', 'Okay, okay!'], guard: ['Shift’s over!', 'Lunch break!'],
  home: ['Bye, Mum!', 'Home sweet home!'], snowman: ['Tell my carrot I loved it …', 'I’m melting!'], crate: ['Free at last!', 'Ta-da!'],
  umbrella: ['My umbrella!'], wrap: ['Wheee!', 'Again! Again!'], door: ['Not again!', 'Out I go!'], undo: ['Make up your mind!', 'Back again?'],
  dizzy: ['I’m dizzy …', 'Make it stop!', 'Which way is up?'],
};
function quipText(s, kind) {
  const seed = ((s.state?.round | 0) * 97 + (s.quipN = (s.quipN | 0) + 1) * 31 + (s.level?.id | 0)) | 0;
  let t = '';
  if (kind !== 'dizzy') { try { t = ui.quip?.(kind, seed) || ''; } catch (e) { t = ''; } }
  if (!t) { const a = QUIP_FALLBACK[kind] || []; t = a.length ? a[seed % a.length] : ''; }
  return t;
}
// boble over figuren i (r, c) (id: følg figuren hvis den fortsatt står på brettet)
function quipAt(s, kind, r, c, id, delay = 380) {
  const text = quipText(s, kind); if (!text) return false;
  later(s, () => {
    if (s.dead || session !== s || s.state.over && !s.board.busy) return;
    const rc = id != null ? s.board.cellOfId?.(id) : null, rr = rc ? rc[0] : r, cc = rc ? rc[1] : c;
    if (rr == null || cc == null) return;
    const p = s.board.cellCenter(rr, cc), cell = s.board.el.getBoundingClientRect().width / s.state.N;
    s.fx?.bubble?.(p.x, p.y - cell * 0.44, text, 1500, { below: p.y });
    s.lastQuipAt = performance.now();
  }, delay * PACE());
  return true;
}
// ---- pass 7: Pip (bytter plass / blir truffet / fanget) og ivrige figurer som hopper inn – små bobler, sjelden nok
function bubbleOn(s, id, r, c, text, delay = 300, ms = 1500) {
  if (!text) return;
  later(s, () => {
    if (s.dead || session !== s) return;
    const rc = id != null ? s.board.cellOfId?.(id) : null, rr = rc ? rc[0] : r, cc = rc ? rc[1] : c;
    if (rr == null || cc == null) return;
    try {
      const p = s.board.cellCenter(rr, cc), cell = s.board.el.getBoundingClientRect().width / s.state.N;
      s.fx?.bubble?.(p.x, p.y - cell * 0.44, text, ms, { below: p.y });
      s.lastQuipAt = performance.now();
    } catch (e) {}
  }, delay * PACE());
}
function newThingEvent(s, ev) {
  const seed = (s.state.round | 0) * 31 + (s.quipN = (s.quipN | 0) + 1);
  const cell0 = ev.cells && ev.cells[0];
  if (ev.type === 'pipSwap') {
    // første bytte i forsøket, siden av og til: Pip erter
    const n = s.pipSwaps = (s.pipSwaps | 0) + 1;
    if (!reducedMo() && (n === 1 || Math.random() < .25) && mayTalk(s, 'quip', 1500)) {
      const to = ev.to || null, id = (ev.tileIds || [])[0];
      bubbleOn(s, id, to ? to[0] : null, to ? to[1] : null, lines.extraLine?.('pipSwap', seed), 420);
    }
    return true;
  }
  if (ev.type === 'pip') {
    if (!s.pipHitSaid && !reducedMo() && cell0 && mayTalk(s, 'quip', 1500)) {
      s.pipHitSaid = true;
      bubbleOn(s, (ev.tileIds || [])[0], cell0[0], cell0[1], lines.extraLine?.('pipHit', seed), 200);
    }
    return true;
  }
  if (ev.type === 'pipCaught') {
    const ids = ev.tileIds || [];
    const done = s.pipDone || (s.pipDone = new Set());
    const fresh = ids.filter(id => !done.has(id));
    if (!fresh.length) return true;
    fresh.forEach(id => done.add(id));
    if (cell0) bubbleOn(s, null, cell0[0], cell0[1], lines.extraLine?.('pipCaughtBubble', seed), 120, 1300);
    if (!s.hammering) s.pipLine = lines.extraLine?.('pipCaught', seed) || 'Pip is caught!';
    try { audio.friend?.(2); } catch (e) {}
    return true;
  }
  if (ev.type === 'hop') {
    // ivrige figurer hopper inn i treffet: «Wait for me!» (første gang i forsøket, siden sjelden)
    const n = s.hops = (s.hops | 0) + 1;
    if (!reducedMo() && (n === 1 || Math.random() < .2) && cell0 && mayTalk(s, 'quip', 1400)) bubbleOn(s, null, cell0[0], cell0[1], lines.extraLine?.('eagerHop', seed), 60, 1200);
    return false;          // brettet / målikonene får den også
  }
  return false;
}
// pass 8 (bugs #4): fangsten lagres når runden er regnet ut, ikke idet hammeren treffer – hammer + Angre ga en ny fangst hver gang.
// Motorens egen teller (stats.pips) er sannheten, og den følger med når hammeren angres.
function commitPips(s, stats) {
  const n = (stats?.pips | 0) - (s.pipsSaved | 0); if (n <= 0) return;
  let rec = null;
  for (let k = 0; k < n; k++) { try { if (typeof store.recordPipCaught === 'function' && ui.data) rec = store.recordPipCaught(ui.data, { levelId: levelIdOf(s.level), levelName: s.level.name || '' }); } catch (e) { console.warn(e); } }
  s.pipsSaved = stats.pips | 0;
  s.pipCaught = { n: (s.pipCaught?.n | 0) + n, count: rec?.count | 0, first: !!(s.pipCaught?.first || rec?.first), line: rec?.line || '' };
  try { saveData(); } catch (e) {}
}
// sjeldne figurer hammeren tok: i albumet først når hammeren ikke lenger kan angres
function commitHammerRares(s) {
  for (const id of s.hammerRares) if ((s.state.stats?.rares || []).includes(id)) { try { if (ui.isNewFriend?.(id)) s.albumed.add(id); } catch (e) {} }
  s.hammerRares.clear();
}
const QUIP_EVENTS = { wake: 1, stubborn: 1, guard: 1, home: 1, snowman: 1, crate: 1, umbrella: 1 };
function eventQuip(s, ev) {
  if (!QUIP_EVENTS[ev.type] || s.roundQuip || s.level.tutorial || reducedMo()) return;
  let k = 0, id = null, r = null, c = null;
  if (ev.type === 'snowman') { k = (ev.left || []).findIndex(x => (x | 0) <= 0); if (k < 0) return; }   // bare når den smelter
  const ids = ev.tileIds || [], cells = ev.cells || [];
  if (cells[k]) [r, c] = cells[k];
  else if (ids[k] != null) { const rc = s.board.cellOfId?.(ids[k]); if (rc) [r, c] = rc; }
  if (r == null) return;
  // de som blir stående på brettet (vekket, sta, kasse, paraply) følges; de som går (hjem, vakt, snømann) snakker der de sto
  if (ev.type === 'wake' || ev.type === 'stubborn' || ev.type === 'crate' || ev.type === 'umbrella') id = ids[k] ?? null;
  const seenK = (s.quipSeen || (s.quipSeen = {}));
  const first = !seenK[ev.type]; seenK[ev.type] = true;
  if (Math.random() > (first ? .75 : .3)) return;
  if (!mayTalk(s, 'quip', 1900)) return;
  if (quipAt(s, ev.type === 'snowman' ? 'snowman' : ev.type, r, c, id)) s.roundQuip = true;
}
// skyv: rundt kanten (sjelden), samme linje tre ganger på rad («svimmel»), dør-linje
function shiftQuip(s, sh) {
  if (!sh || s.level.tutorial || reducedMo()) return;
  const st = s.state, N = st.N, same = s.lastLine && s.lastLine.axis === sh.axis && s.lastLine.idx === sh.idx;
  s.lastLine = { axis: sh.axis, idx: sh.idx, n: same ? s.lastLine.n + 1 : 1 };
  const now = performance.now();
  if (now - (s.lastQuipAt || 0) < 4000) return;
  const door = sh.axis === 'row' ? st.doors?.rows?.has?.(sh.idx) : st.doors?.cols?.has?.(sh.idx);
  // figuren som nettopp kom rundt (eller inn gjennom døra): i den enden linja beveget seg fra
  const end = sh.steps > 0 ? 0 : N - 1;
  const t = sh.axis === 'row' ? st.grid[sh.idx]?.[end] : st.grid[end]?.[sh.idx];
  if (!t) return;
  const [r, c] = sh.axis === 'row' ? [sh.idx, end] : [end, sh.idx];
  const q = (s.shiftQuips = s.shiftQuips || { n: 0 });
  let kind = null;
  if (s.lastLine.n >= 3 && !q.dizzy) { kind = 'dizzy'; q.dizzy = true; }
  else if (q.n < 2 && door && Math.random() < (q.door ? .15 : .45)) { kind = 'door'; q.door = true; }
  else if (q.n < 2 && !door && Math.random() < .07) kind = 'wrap';
  if (!kind || !mayTalk(s, 'quip', 1800)) return;
  q.n++;
  quipAt(s, kind, r, c, t.id, 260);
}
// pass 9: en brikke målet trenger, gikk ut en dør og kom inn igjen (engine.doorReturns): si hvorfor, én gang per forsøk
const BACK_NAME = [['sleep', 'sleeper'], ['crate', 'crate'], ['guard', 'guard'], ['snowman', 'snowman'], ['pip', 'Pip'], ['umbrella', 'umbrella']];
function doorBack(s) {
  const u = s.state.undoStack[s.state.undoStack.length - 1], ids = u?.returned; if (!ids?.length || s.doorBackSaid) return;
  const t = s.state.grid.flat().find(x => x && ids.includes(x.id)), nm = t && BACK_NAME.find(([k]) => t[k])?.[1]; if (!nm) return;
  s.doorBackSaid = true;
  infoHint(s, nm === 'Pip' ? 'You still need Pip, so he came back in the other side.' : `You still need that ${nm}, so it came back in the other side.`, 3800);
}
function dizzyTalk(s, info) {
  if (s.level.tutorial || reducedMo()) return;
  const now = performance.now();
  if (now - (s.dizzyAt || 0) < 2500) return;
  s.dizzyAt = now;
  const st = s.state, N = st.N, idx = info.idx | 0, ids = Array.isArray(info.tileIds) ? info.tileIds : [];
  let r = null, c = null, id = ids.length ? ids[(Math.random() * ids.length) | 0] : null;
  if (id == null) { const k = (Math.random() * N) | 0; [r, c] = info.axis === 'col' ? [k, idx] : [idx, k]; }
  const n = s.dizzyN = (s.dizzyN | 0) + 1, seed = n * 17 + (st.round | 0);
  s.talkUntil = 0;                                   // dette er spillerens eget påfunn – det får alltid svar
  mayTalk(s, 'quip', 1600);
  bubbleOn(s, id, r, c, lines.extraLine?.(info.sneeze ? 'dizzySneeze' : 'dizzy', seed) || 'Whoa … again!', 120, 1600);
  try { audio.whoosh?.(0.6); } catch (e) {}
}
function undoQuip(s) {
  const now = performance.now();
  s.undoTimes = (s.undoTimes || []).filter(t => now - t < 9000); s.undoTimes.push(now);
  if (s.undoTimes.length < 3 || s.undoQuipped || s.level.tutorial || reducedMo()) return;
  s.undoQuipped = true;
  const N = s.state.N, cands = [];
  for (let r = 1; r < N; r++) for (let c = 0; c < N; c++) { const t = s.state.grid[r]?.[c]; if (t && !t.sleep && !t.crate && !t.snowman) cands.push([r, c, t]); }
  if (!cands.length || !mayTalk(s, 'quip', 1900)) return;
  const [r, c, t] = cands[(Math.random() * cands.length) | 0];
  quipAt(s, 'undo', r, c, t.id, 420);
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
  // de tre første banene: fra første øyeblikk, hver runde (newplayer #7)
  const n = seen().tapHint | 0, early = !s.level.tour && !s.level.daily && (s.level.id | 0) >= 1 && (s.level.id | 0) <= 3;
  if (early || n < 3) {
    s.tapHintT = later(s, () => {
      if (!s.board.busy || s.taps || performance.now() < (s.hintBusyUntil || 0)) return;
      if (!early) markSeen('tapHint', n + 1);
      hint(s, kind === 'parade' ? 'Tap to speed up – tap twice to skip' : 'Tap to speed up', early ? 2600 : 2200, { kind: 'speed' });
    }, early ? 80 : kind === 'parade' ? 500 : 1100);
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
  if (k >= tut.length) {
    // alle viste skyv er gjort: «trykk Ferdig» først når skyvene er brukt opp – ellers: finn et treff selv
    const n = st.movesLeft | 0;
    spec = n > 0 ? { text: tut.freeText || `${n === 1 ? 'One slide' : n + ' slides'} left – find another match yourself, then tap *Done*`, key: 'free' + n }
      : { text: tut.doneText || 'Now tap *Done*!', target: done, key: 'done' };
  }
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

// ---- bursdag: én gave noensinne per (bane, bursdag) – A #6 (store.birthdayGiven), med egen reserve i «seen»
const levelKeyOf = level => (level.tour ? 'tour' + level.tour : String(level.id));
const bdayKey = (level, b) => b?.key || `${levelKeyOf(level)}:${b?.name || ''}`;
function birthdayDone(level, b) {
  const key = bdayKey(level, b);
  let given = false;
  try { if (typeof store.birthdayGiven === 'function' && ui.data) given = !!store.birthdayGiven(ui.data, key); } catch (e) { given = false; }
  return given || !!(seen().bdays || {})[key];
}
// etter ui.birthday: sørg for at nøkkelen er lagret (store.recordBirthday med key) – også om ui ikke sendte den videre
function markBirthday(level, b) {
  const key = bdayKey(level, b);
  const old = seen().bdays, m = old && typeof old === 'object' ? { ...old } : {}; m[key] = 1;
  const ks = Object.keys(m); for (const k of ks.slice(0, Math.max(0, ks.length - 600))) delete m[k];       // som store.bdayKeys: vokser ikke for alltid
  markSeen('bdays', m);
  try {
    const d = ui.data;
    if (d && b?.key && typeof store.birthdayGiven === 'function' && !store.birthdayGiven(d, key)) {
      (Array.isArray(d.bdayKeys) ? d.bdayKeys : (d.bdayKeys = [])).push(key);
      store.save?.(d);
    }
  } catch (e) { console.warn(e); }
}
function birthdayRescued(s, b) {
  if (!s.birthday || s.bdayDone) return false;
  const name = b?.name || s.birthday.name;
  // hammeren er ingen redning: ingen gave, ingen fest – og Angre gir hammeren tilbake og bursdagsbarnet tilbake på brettet
  if (s.hammering || b?.by === 'hammer' || b?.hammer) {
    s.bdayHammered = true;
    infoHint(s, `Oops! The hammer sent ${name} home before the cake. Undo brings them back!`, 3600);
    return false;
  }
  if (birthdayDone(s.level, s.birthday)) { s.bdayDone = true; return false; }
  s.bdayDone = true;
  try { ui.birthday?.({ name, levelId: s.level.id ?? (s.level.tour ? 'tour-' + s.level.tour : null), levelName: s.level.name || '', color: s.birthday?.color, key: bdayKey(s.level, s.birthday) }); } catch (e) { console.warn(e); }
  markBirthday(s.level, s.birthday);
  return true;
}

// ---- venner som kommer tilbake (A #10): store.returningFriend -> board.setFriend (B1 tegner navneskiltet)
function returningFriendFor(s, level, attempt) {
  if (level.daily || s.tutorial || typeof store.returningFriend !== 'function' || !ui.data || !s.board.setFriend) return null;
  let f = null;
  try { f = store.returningFriend(ui.data, level.tour ? 'tour-' + level.tour : level.id, attempt); } catch (e) { f = null; }
  if (!f || !f.name) return null;
  let tileId = null;
  try { tileId = s.board.setFriend({ name: f.name, times: f.times | 0, rosterId: f.id, color: f.color }); } catch (e) { console.warn(e); }
  if (tileId == null) return null;
  const friend = { id: tileId, name: f.name, times: Math.max(1, f.times | 0), rosterId: f.id };
  later(s, () => { if (!s.bdayDone && !s.running && mayTalk(s, 'comment', 3000)) say(s, lines.friendLine('back', friend.name, friend.times, (level.id | 0) + (attempt | 0)), 'good'); }, 3200);
  return friend;
}
// brettet: vennen er reddet igjen (aldri av hammeren) -> lagre (store.recordReturn) og en tilbakevisende replikk
function friendRescued(s, info = {}) {
  const f = s.friend; if (!f || f.done) return;
  f.done = true;
  let n = info.times | 0 || (f.times | 0) + 1;
  try { if (typeof store.recordReturn === 'function' && ui.data) { const r = store.recordReturn(ui.data, info.rosterId ?? f.rosterId); if (r > 0) n = r; saveData(); } } catch (e) { console.warn(e); }
  f.times = n;
  s.friendLine = lines.friendLine('again', f.name, n, (s.state.round | 0) * 7 + n);
}

// ---- kommentatoren: kapittelets historie-rollebesetning snakker (lines.commentatorFor), linjer fra lines (gags.js)
const commentatorOf = level => { try { return lines.commentatorFor(level, levels.CHAPTERS); } catch (e) { return 'Mayor Puff'; } };
function say(s, text, mood = 'good', who) {
  if (!text || typeof ui.comment !== 'function' || !s || s.dead || session !== s) return false;
  try { return !!ui.comment(text, mood, { who: who || commentatorOf(s.level) }); } catch (e) { return false; }
}
// Ringmaster Rollos rekord (3★-runden): A #9 parFor(level) – kronebaner og Tour-stopp
function parFor(level) {
  try { if (typeof levels.isRolloLevel === 'function' && !levels.isRolloLevel(level)) return null; } catch (e) {}
  for (const m of [store, levels, engine]) {
    try { if (typeof m.parFor === 'function') { const v = m.parFor(level); const n = typeof v === 'object' && v ? v.round : v; if (Number.isFinite(+n) && +n > 0) return +n; } } catch (e) {}
  }
  return null;
}
// første gang lyspæra / hjelpemidlene vises: én forklaring i det vanlige feltet (newplayer #6)
function introduceTools(s) {
  if (!s || s.dead || session !== s || s.state.over) return;
  // ikke midt i en avspilling / mens noe annet står: prøv litt senere
  if (s.running || s.board.busy || s.board.dragging || performance.now() < Math.max(s.hintBusyUntil || 0, s.feedHoldUntil || 0)) { s.toolsT = later(s, () => introduceTools(s), 1500); return; }
  const el = s.gameEl;
  const bulb = s.hintBtnOn && el?.querySelector?.('.hint-btn:not([hidden])');
  if (bulb && !seen().introHint) {
    markSeen('introHint'); infoHint(s, 'Stuck? Tap the bulb for a good slide.', 4200);
    s.toolsT = later(s, () => introduceTools(s), 6000);         // én forklaring om gangen
    return;
  }
  const boost = !s.level.daily && el?.querySelector?.('.boosters .booster');
  if (boost && !seen().introBoost) { markSeen('introBoost'); infoHint(s, 'Stuck? The boosters below can help.', 5200); }
}

const attempts = {};                    // bane -> antall starter i denne økta (0 = første forsøk)
const SPECIAL_NAME = { bearer: 'Lifter', acrobat: 'Acrobat', conductor: 'Conductor', circus: 'Circus', postman: 'Postman' };
const aName = w => (/^[aeiou]/i.test(String(w)) ? 'an ' : 'a ') + w;          // «an Acrobat», «a Lifter»
// «Bring a buddy» (A #8, C1 intro): opts.buddy = {kind, r?, c?, booster?, paid?}. Er den ikke betalt (paid),
// trekkes ett hjelpemiddel her (booster: hvilket; ellers det man har flest av). Ugyldig/ikke råd: ingen buddy.
function buddyFor(level, b) {
  if (!b || level.daily || level.noSpecials || (Array.isArray(level.tutorial) && level.tutorial.length)) return null;
  const kind = b.kind;
  if (!SPECIAL_NAME[kind] || kind === 'circus' || kind === 'postman') return null;
  let bk = b.booster || null;
  if (!b.paid) {
    try {
      if (!bk) { const ks = ['hammer', 'plus', 'shuffle', 'round']; bk = ks.slice().sort((x, y) => (ui.boosterCount?.(y) | 0) - (ui.boosterCount?.(x) | 0))[0]; }
      if (!(ui.boosterCount?.(bk) > 0)) return null;
      if (typeof store.spendBuddy === 'function' && ui.data) { if (!store.spendBuddy(ui.data, bk)) return null; saveData(); }
      else if (!ui.spendBooster?.(bk)) return null;
    } catch (e) { return null; }
  }
  return { kind, booster: bk, ...(Number.isInteger(b.r) && Number.isInteger(b.c) ? { r: b.r, c: b.c } : { r: -1, c: -1 }) };
}
const levelKey = level => (level.daily ? 'daily:' + (level.date || level.id) : level.tour ? 'tour:' + level.tour : 'lv:' + level.id);
// pass 7 (bugs #3): Restart av samme bane mens buddyen ennå ikke er brukt (spesialen står fortsatt på brettet):
// buddyen blir med gratis. Velger spilleren en annen buddy i samme slengen, byttes den gratis; velger hen bort buddyen
// (opts.buddy === null/false), gis hjelpemiddelet tilbake. Etter et ferdig spill (Try again / Again) er det et nytt forsøk.
function unusedBuddy(prev, level) {
  if (!prev || !prev.buddy || prev.dead || levelKey(prev.level) !== levelKey(level) || prev.state.over) return null;
  const sp = (prev.state.startSpecials || []).find(x => x && x.buddy);
  if (!sp) return null;
  let on = false;
  try { for (const row of prev.state.grid) for (const t of row) if (t && t.id === sp.tileId && t.kind === sp.kind) on = true; } catch (e) { on = false; }
  return on ? { kind: prev.buddy.kind, booster: prev.buddy.booster || null } : null;
}
function refundBuddy(b) {
  if (!b || !b.booster) return;
  try { if (typeof store.addBooster === 'function' && ui.data) { store.addBooster(ui.data, b.booster, 1); saveData(); } } catch (e) { console.warn(e); }
}
// neste forsøk på banen: 0 første gang i økta – men ligger det et lagret spill der, er det forsøket alt brukt (nye påfyll)
function nextAttempt(level) {
  const k = levelKey(level);
  if (attempts[k] != null) return attempts[k] + 1;
  const run = storedRun();
  return isRunOf(run, level) ? (run.attempt | 0) + 1 : 0;
}
function startLevel(level, opts = {}) {
  opts = opts && typeof opts === 'object' ? opts : {};
  if (level && level.rehearsal && !opts.stage) return startRehearsal();
  // fortsett et lagret spill (store.loadRun): samme brett, samme tilfeldighet, samme antall hint
  let run = opts.run ? (typeof opts.run === 'object' && opts.run.snap ? opts.run : storedRun()) : null, back = null;
  if (run) { back = restoreRun(run, level); if (back) level = back.level; else { dropRun(run); run = null; } }
  const ext = (run && run.ext) || {};
  const carry = run ? null : unusedBuddy(session, level);
  // Restart midt i spillet: det halvferdige spillet er forlatt
  if (!run && session && !session.dead && !session.recorded && levelKey(session.level) === levelKey(level)) clearRunOf(level);
  endSession();
  let req = opts.buddy || (opts.startSpecial && typeof opts.startSpecial === 'object' ? opts.startSpecial : null);
  if (carry) {
    if (req && req.kind) req = { ...req, paid: true, booster: carry.booster };          // byttet buddy: gratis
    else if ('buddy' in opts && !opts.buddy) refundBuddy(carry);                        // valgt bort: tilbake
    else req = { kind: carry.kind, paid: true, booster: carry.booster };               // Restart: buddyen blir med
  }
  const buddy = buddyFor(level, req);
  if (carry && req && req.paid && !buddy) refundBuddy(carry);                           // kunne ikke plasseres: tilbake
  // etter tre tap på rad på banen: en gratis Lifter (store.helpFor) – ellers rekkas spesial
  let help = null;
  if (!run && !level.daily && !level.encore && !level.rehearsal && !(Array.isArray(level.tutorial) && level.tutorial.length)) { try { help = store.helpFor?.(ui.data, levelIdOf(level)) || null; } catch (e) { help = null; } }
  const streakSp = level.encore || level.rehearsal ? null : startSpecialFor(level);
  const startList = [buddy, streakSp, help ? { kind: help, help: true } : null].filter(Boolean);
  const startSpecial = startList.length > 1 ? startList : startList[0] || null;
  // nytt forsøk på samme bane (Again / Restart): samme startbrett, men nye påfyll (engine: opts.attempt)
  const key = levelKey(level);
  const attempt = attempts[key] = run ? run.attempt | 0 : nextAttempt(level);
  const state = back ? back.state : engine.newGame(level, { continueAfterWin: !!level.continueAfterWin, attempt, ...(startSpecial ? { startSpecial } : {}), ...(opts.lucky != null ? { lucky: opts.lucky } : {}) });
  const s = { level, state, startSpecial, buddy, attempt, friends: new Set(), board: null, fx: null, timers: new Set(), dead: false, running: false, near: null, pauseWhy: new Set(), paused: false, flyAnims: new Set(),
    // pass 8: lagring av spillet som pågår (saveRunNow) og det som er brukt av hjelpemidler i det
    resumed: !!run, recorded: false, played: !!run, wrote: !!run, spent: run ? { ...(run.boostersSpent || {}) } : buddy ? (carry && carry.booster ? { [carry.booster]: 1 } : buddy.booster ? { [buddy.booster]: 1 } : {}) : {},
    prevRun: null, albumed: new Set(Array.isArray(ext.friends) ? ext.friends : []), hammerRares: new Set(), pipsSaved: run ? (ext.pips ?? state.stats?.pips) | 0 : 0, pipCaught: ext.pipCaught || undefined, dry: ext.dry | 0, nudged: !!ext.nudged };
  if (run) {
    s.buddy = run.buddy && run.buddy.kind ? { ...run.buddy } : null;
    s.continued = (state.extraRounds | 0) > 0; s.near = ext.near || null; s.luckyRec = ext.lucky || null; s.perfectShown = !!ext.perfect;
    for (const id of s.albumed) s.friends.add(id);
  } else if (!level.rehearsal) { const r = storedRun(); if (r && !isRunOf(r, level)) s.prevRun = r; }
  session = s;
  warmLevel(level, lookNow().hood);
  const g = ui.game(level, state);
  const { boardEl } = g;
  s.gameEl = g.el || boardEl.closest('.screen') || root;
  if (run) {
    const bd = ext.bday && ext.bday.done ? { name: ext.bday.name, color: ext.bday.color, key: ext.bday.key } : null;
    if (typeof ui.resumed === 'function') { try { ui.resumed(state, { friends: [...s.albumed], birthday: bd }); } catch (e) { console.warn(e); } }
    else if (state.stats && Array.isArray(state.stats.rares)) for (const id of s.albumed) { const i = state.stats.rares.indexOf(id); if (i >= 0) state.stats.rares.splice(i, 1); }   // alt i albumet: ikke tell dem to ganger
  }
  // opplæringen vises til banen er klart én gang
  const tut = Array.isArray(level.tutorial) && level.tutorial.length ? level.tutorial : null;
  const cleared = (() => { try { return (ui.data?.levels?.[level.id]?.stars | 0) > 0; } catch (e) { return false; } })();
  s.tutorial = tut && !cleared ? tut : null;
  // pass 7: banen starter et sted i løkka (A / B / A' / C) etter bane + forsøk, så åpningsropet ikke er det man hører mest
  try { audio.music?.set?.(moodFor(level), { section: sectionFor(level, attempt) }); } catch (e) {}
  s.board = createBoard(boardEl, {
    audio,
    // kjæledyr: store.petFor(seed) -> {kind, name}|null (pets.js har en reserve)
    ...(typeof store.petFor === 'function' ? { petFor: id => store.petFor(id) } : {}),
    // bursdagsfiguren er reddet: ui gir bonusen og husker den (feature-detect). Bare ved et TREFF – ikke hammeren
    // (bugs #4: hammer + angre ga både hammeren tilbake og gaven) – og bare én gang noensinne per (bane, bursdag).
    onBirthday(b) {
      if (session !== s) return false;
      return birthdayRescued(s, b);
    },
    // tilbakemeldingskøen: brettet spør før merkelapper/snakkebobler («Lifter!», «Acrobat!» …) – høyst én tekst
    mayTalk: (kind, ms) => session === s && mayTalk(s, kind || 'board', ms || 1500),
    // hvor mange ganger en effekt er sett (lagret) – brettet kan korte ned effekter sett ≥ 10 ganger
    // B1: talkGate(kind) -> bool før en merkelapp, onTalk({kind, text, ms}) når den vises
    talkGate: kind => session === s && !(s.hintKind === 'info' && performance.now() < (s.hintBusyUntil || 0)) && mayTalk(s, kind || 'label', 1400),
    onTalk(t) { if (session === s) s.talkUntil = Math.max(s.talkUntil || 0, performance.now() + ((t && t.ms) || 1300)); },
    // venn reddet igjen (B1 kaller den bare ved treff)
    onFriend(info) { if (session === s) friendRescued(s, info || {}); },
    look: lookNow(),
    fast: fastOn(),
    // sjelden figur reddet: navnet, og om den er ny i albumet (ui.isNewFriend hvis den finnes, ellers albumet i lagringen)
    rareInfo(id) {
      const r = rareById(id);
      let isNew = false;
      if (s.level.rehearsal) return { name: r?.name || null, title: r?.title || null, isNew: false };
      if (s.hammering) { s.hammerRares.add(id); return { name: r?.name || null, title: r?.title || null, isNew: !s.friends.has(id) && !(ui.data?.album?.[id] > 0) }; }
      if (!s.friends.has(id)) {
        try { isNew = typeof ui.isNewFriend === 'function' ? !!ui.isNewFriend(id) : !(ui.data?.album && ui.data.album[id]); } catch (e) { isNew = false; }
        if (isNew) s.albumed.add(id);
        s.friends.add(id);
      }
      return { name: r?.name || null, title: r?.title || null, isNew };
    },
    // pass 7 (idé #22): B1 kaller onDizzy({axis, idx, loops, tileIds?, sneeze?}) når en linje er dratt rundt 3+ ganger i
    // ett drag – figurene er svimle (B1 tegner), her: en replikk over en av dem (+ et nys av og til)
    onDizzy(info) { if (session === s) { try { dizzyTalk(s, info || {}); } catch (e) { console.warn(e); } } },
    // langt trykk på en figur: ui viser hva den er (C1)
    onInspect(tile, r, c, pos) { if (session === s && !s.running) { try { ui.inspect?.(tile, r, c, pos); } catch (e) { console.warn(e); } } },
    onShift(sh) { if (session === s) {
      if (s.mayorCut) { if (performance.now() - s.mayorCut < 6000) { s.talkUntil = 0; mayTalk(s, 'comment', 2600); say(s, lines.extraLine('mayorCutAfter', s.level.id | 0), 'info', 'Mayor Puff'); } s.mayorCut = 0; }
      ui.updateHud(s.state); ui.roundSummary?.(null); hintFollow(s, sh); try { doorBack(s); } catch (e) { console.warn(e); } try { shiftQuip(s, sh); } catch (e) { console.warn(e); } } },
    onChange() { if (session === s) { ui.updateHud(s.state); updateCoach(s); armAutoHint(s); } },
    // låst linje: første gang per bane forklares kassene / vaktene; tom for skyv: si hva man gjør nå
    onRefuse(r) {
      if (session !== s) return;
      const now = performance.now();
      if (r.locked) {
        const by = r.by === 'guard' ? 'guard' : 'crate';
        if (!(s.lockHinted || (s.lockHinted = {}))[by]) {
          s.lockHinted[by] = true;
          infoHint(s, by === 'guard' ? 'A guard locks its row – make a match next to the guard to send it away' : 'Crates lock their row and column – match next to a crate to smash it', 4200);
        }
      }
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
      // målikoner flyr til HUD (alle måltyper); tallene teller opp når de lander
      if (live) { try { if (goalEvent(s, ev)) return; } catch (e) { console.warn(e); } }
      try { eventQuip(s, ev); } catch (e) { console.warn(e); }
      try { if (newThingEvent(s, ev)) return; } catch (e) { console.warn(e); }
      if (ev.type === 'specialCreated') { explainSpecial(s, ev.kind); return; }
      if (ev.type === 'bank') { s.lastBank = ev; return; }
      if (ev.type !== 'score') return;
      if (live) live.score = ev.total;
      hudLive(s, ev.total);
    },
  });
  s.fx = createFx(s.board.el);
  s.board.attach({ fx: s.fx, audio });
  s.board.setWinter?.(!!level.winter);
  s.board.setLook(lookNow());
  s.board.setState(state);
  // bursdag: festhatt og ballong på én figur, og en kort beskjed når brettet har landet
  const onGrid = id => state.grid.some(row => row.some(t => t && t.id === id));
  s.birthday = level.rehearsal ? null : !run ? birthdayFor(level, attempt, state, s.tutorial) : ext.bday ? { id: ext.bday.id, name: String(ext.bday.name || 'Dot'), color: ext.bday.color, ...(ext.bday.key ? { key: String(ext.bday.key) } : {}) } : null;
  if (run && s.birthday && ext.bday.done) s.bdayDone = true;
  if (run && s.birthday && !s.bdayDone && !ext.bday.due && !onGrid(s.birthday.id)) s.birthday = null;      // gikk ut gjennom en dør
  // gaven gis én gang noensinne per (bane, bursdag): allerede feiret (også før en omlasting) -> ingen fest denne gangen
  if (s.birthday && !s.bdayDone && birthdayDone(level, s.birthday)) s.birthday = null;
  if (run && s.birthday && !s.bdayDone && !onGrid(s.birthday.id)) {
    // reddet i runden siden ble lastet på nytt i: gaven kommer nå
    const bd = s.birthday; later(s, () => birthdayRescued(s, bd), 1500);
  } else if (s.birthday && !s.bdayDone) {
    // fargen huskes nå – brikken er borte når den reddes (byens liste viser riktig farge)
    try { for (const row of state.grid) for (const t of row) if (t && t.id === s.birthday.id) s.birthday.color = t.color; } catch (e) {}
    try { s.board.setBirthday?.(s.birthday); } catch (e) { console.warn(e); }
    // med Party Hat-antrekket har alle festhatt: pek på ballongen i stedet
    const of = lookNow().outfit, hats = of && (typeof of === 'string' ? of === 'partyhat' : Object.values(of).includes('partyhat'));
    if (!run) later(s, () => infoHint(s, `🎂 ${s.birthday.name}’s birthday – rescue them! (${hats ? 'the one with the big balloon' : 'the one in the party hat'})`, 3600), 1400);
  }
  // en navngitt venn kommer tilbake (A #10: store.returningFriend) – B1 viser navnelappen (board.setFriend)
  if (run) {
    const f = ext.friend;
    if (f && f.name) {
      s.friend = { id: f.id, name: String(f.name), times: f.times | 0, rosterId: f.rosterId, done: !!f.done };
      if (!f.done) { if (onGrid(f.id)) { try { s.board.setFriend?.({ tileId: f.id, name: s.friend.name, times: s.friend.times, rosterId: f.rosterId }); } catch (e) { console.warn(e); } } else if (f.due) friendRescued(s, {}); else s.friend = null; }
    } else s.friend = null;
  } else s.friend = level.rehearsal ? null : returningFriendFor(s, level, attempt);
  try { s.board.dropIn?.(); } catch (e) { console.warn(e); }          // figurene faller inn (brettet «vokser» ikke fram)
  ui.updateHud(state, { instant: true });
  updateCoach(s);
  // streak-bonus: kort beskjed og et glimt på spesialen som står klar
  if (state.startSpecial && !s.tutorial && !run) {
    const all = Array.isArray(state.startSpecials) && state.startSpecials.length ? state.startSpecials : [state.startSpecial];
    later(s, () => {
      for (const sp of all) {
        const nm = SPECIAL_NAME[sp.kind] || 'special';
        infoHint(s, sp.help ? lines.extraLine('helpLifter', (level.id | 0) + attempt) : sp.buddy ? (carry ? `Your buddy stayed for the restart: ${aName(nm)} ready to go!` : `Your buddy is here: ${aName(nm)} ready to go!`) : `Win streak bonus: you start with ${aName(nm)}!`, 3200);
        try { const p = s.board.cellCenter(sp.r, sp.c); s.fx.sparkle?.(p.x, p.y, ['#fff6c2', '#f4a72c'], 18, { power: .7 }); } catch (e) {}
      }
      audio.star?.(1);
    }, 500);
  }
  // Ringmaster Rollos rekord (A #9: parFor) – en liten erting på kronebaner og Tour-stopp
  s.par = level.encore || level.rehearsal ? null : parFor(level);
  // første gang lyspæra og hjelpemidlene dukker opp: én linje som forklarer dem (newplayer #6)
  if (!level.rehearsal) later(s, () => introduceTools(s), 2600);
  // pass 7: lykke-brett, Tour-vri, Pip, ivrige siste figurer, spillerens bursdag – kunngjøringer når brettet har landet
  if (!run && !level.rehearsal) { try { announceStart(s); } catch (e) { console.warn(e); } }
  try { extrasAtStart(s); } catch (e) { console.warn(e); }
  // hint: 3 per forsøk (level.hints kan overstyre); ui tegner knappen og kaller onHint
  s.hintsLeft = Math.max(0, (level.hints ?? 3) | 0);
  if (run && Number.isFinite(ext.hints)) s.hintsLeft = Math.min(s.hintsLeft, Math.max(0, ext.hints | 0));
  try { ui.hintButton?.(s.tutorial || level.rehearsal ? { hidden: true } : { left: s.hintsLeft, onHint: () => onHint() }); } catch (e) { console.warn(e); }
  s.hintBtnOn = !s.tutorial && !level.rehearsal;
  // rundeoppsummeringen forsvinner når spilleren tar i brettet
  s.board.el.addEventListener('pointerdown', () => {
    if (s.sumShown) { s.sumShown = false; try { ui.roundSummary?.(null); } catch (e) {} }
    if (s.hintKind === 'hint') hint(s, null);              // hint-teksten forsvinner sammen med hånda
    if (s.hinted) s.hinted.textGone = true;
  });
  armAutoHint(s);
  if (run) {
    if (state.over) { s.running = true; s.board.setInputEnabled(false); ui.setBusy(true); later(s, () => finishGame(s, 0, 0), 900); }        // siden ble lastet på nytt mens «One more round?» sto åpen
    else later(s, () => { if (!s.running) infoHint(s, `Welcome back! Round ${state.round} of ${state.rounds ?? level.rounds}.`, 2600); }, 700);
  }
}
// pass 8: borgermesteren som blir avbrutt, bestemors strikkepinner, og oppskriften Combo Book mangler
let mayorCutSaid = false;
function extrasAtStart(s) {
  const level = s.level, who = commentatorOf(level);
  if (!level.rehearsal && !level.daily && typeof store.wantedCombo === 'function' && typeof s.board.setWanted === 'function') {
    let w = null; try { w = store.wantedCombo(ui.data, level.tour ? 'tour' : level.chapter, level); } catch (e) { w = null; }
    try { s.board.setWanted(w ? { a: w.a, b: w.b } : null); } catch (e) { console.warn(e); }
  }
  if (level.rehearsal || s.tutorial || s.resumed) return;
  const seed = (level.id | 0) * 5 + (level.tour | 0) + (s.attempt | 0);
  const fresh = () => !s.running && s.state.round === 1 && !(s.state.undoStack || []).length;
  if (who === 'Mayor Puff' && !mayorCutSaid && !level.daily && (s.attempt > 0 || (ui.data?.levels?.[level.id]?.stars | 0) > 0 || level.tour) && Math.random() < .4) later(s, () => {
    if (!fresh() || s.board.dragging || !mayTalk(s, 'comment', 3000)) return;
    if (say(s, lines.extraLine('mayorCut', seed), 'info', 'Mayor Puff')) { mayorCutSaid = true; s.mayorCut = performance.now(); }
  }, 3400);
  if (who === 'Granny Knit') later(s, () => { if (fresh() && !s.board.dragging) audio.needle?.(); }, 20000);
}

// ---- pass 7: kunngjøringer ved start
const twistOf = level => {
  const tw = level && level.twist;
  if (!tw) return null;
  if (typeof tw === 'object') return tw.name || tw.text ? { id: tw.id || '', name: String(tw.name || ''), text: String(tw.text || '') } : null;
  return { id: String(tw), name: '', text: String(level.twistText || '') };
};
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function playerBirthdayToday() {
  try { return typeof store.isPlayerBirthday === 'function' && !!ui.data && !!store.isPlayerBirthday(ui.data, new Date()); } catch (e) { return false; }
}
function announceStart(s) {
  const st = s.state, level = s.level, seed = ((level.id | 0) || (level.tour | 0)) * 7 + (s.attempt | 0);
  // lykke-brett (A: state.lucky = {id, name, by, text}) – den som står bak sier det, et lite gave-pling, og det huskes
  const L = st.lucky;
  if (L && L.id && !s.tutorial) {
    try { if (typeof store.recordLucky === 'function' && ui.data) { s.luckyRec = store.recordLucky(ui.data, L.id); saveData(); } } catch (e) { console.warn(e); }
    later(s, () => {
      const line = lines.extraLine?.(lines.LUCKY_KIND?.[L.id], seed) || L.text || '';
      if (mayTalk(s, 'comment', 3400) && !say(s, `${L.name} ${line}`.trim(), 'big', L.by || 'Mayor Puff')) infoHint(s, `🍀 ${L.name} ${L.text || ''}`.trim(), 3800);
      try { audio.chest?.(); } catch (e) {}
      try {
        const pts = L.id === 'bakery' && Number.isInteger(L.r) ? [[L.r, L.c]] : Number.isInteger(L.row) ? Array.from({ length: st.N }, (_, c) => [L.row, c]) : [];
        for (const [r, c] of pts) { const p = s.board.cellCenter(r, c); s.fx.sparkle?.(p.x, p.y, ['#fff6c2', '#8fe388', '#f4a72c'], 8, { power: .6 }); }
      } catch (e) {}
    }, 1100);
  }
  // Tour: stoppets vri – én linje første gang stoppet spilles i økta
  const tw = level.tour ? twistOf(level) : null;
  if (tw && (tw.name || tw.text) && !s.attempt) {
    // aldri «Long slides: Long slides …» – står navnet alt først i teksten, sies det bare én gang
    const dup = tw.name && tw.text && tw.text.toLowerCase().startsWith(tw.name.toLowerCase());
    const msg = tw.text ? (tw.name && !dup ? `Twist of the stop – ${tw.name}! ${tw.text}` : `Twist of the stop! ${tw.text}`) : `Twist of the stop: ${tw.name}!`;
    later(s, () => infoHint(s, `🎲 ${msg}`, 4400), 900);
  }
  // Pip på brettet: forklaring første gang noensinne
  const hasPip = (() => { try { return st.grid.some(row => row.some(t => t && t.pip)); } catch (e) { return false; } })();
  if (hasPip && !seen().introPip && !s.tutorial) {
    markSeen('introPip');
    later(s, () => infoHint(s, lines.extraLine?.('pipIntro', seed) || 'Pip swaps places at the end of every round – match next to him twice to catch him!', 5200), 1500);
  }
  later(s, () => eagerCheck(s), 2000);
  // spillerens bursdag (idé #27): én hilsen per dag, med sang
  if (playerBirthdayToday() && !s.tutorial && (seen().pbdayGreet !== todayKey())) {
    const greet = (n = 0) => {
      if (s.dead || session !== s) return;
      if (s.running || !mayTalk(s, 'comment', 3400)) { if (n < 6) later(s, () => greet(n + 1), 1500); return; }
      markSeen('pbdayGreet', todayKey());
      say(s, lines.extraLine?.('playerBdayGreet', seed) || 'Happy birthday!', 'big');
      try { audio.birthday?.(); } catch (e) {}
    };
    later(s, () => greet(0), 1800);
  }
}
// ivrige siste figurer (A: state.eager): forklaring første gang noensinne de dukker opp
function eagerCheck(s) {
  if (!s || s.dead || session !== s || seen().introEager) return;
  const e = s.state.eager;
  if (!Array.isArray(e) || !e.length || s.tutorial) return;
  markSeen('introEager');
  infoHint(s, lines.extraLine?.('eagerIntro', 0) || 'The last ones are eager! They’ll hop into any match right next to them.', 4600);
}

// ---- hint: hånda viser ett godt skyv (engine.hint). Returnerer false når ingen hint ble brukt.
function onHint(auto = false) {
  const s = session;
  if (!s || s.dead || s.running || s.state.over || s.board.busy || s.paused) return false;
  if (s.tutorial && s.state.round === 1 && !(s.state.extraRounds | 0)) return false;
  const now = performance.now();
  // raske gjentak (dobbelttrykk): ignoreres og koster ingenting
  if (!auto && now - (s.hintAt || 0) < 700) { try { ui.setHints?.(s.hintsLeft); } catch (e) {} return true; }
  // hintet vises allerede: vis det igjen gratis (samme skyv)
  if (!auto && s.hinted && s.board.hinting) {
    s.hintAt = now;
    s.board.showHint?.(s.hinted.shift);
    s.hinted.textGone = false;
    if (s.hinted.reason) { if (performance.now() > (s.hintBusyUntil || 0)) hint(s, s.hinted.reason, 0, { kind: 'hint' }); else queueHintReason(s, s.hinted.reason); }
    try { ui.setHints?.(s.hintsLeft); } catch (e) {}
    return true;
  }
  s.board.finishDrag?.();
  // samme brett som sist et hint ble betalt for (f.eks. etter Angre): samme råd, gratis
  const bk = boardKey(s.state);
  const free = !auto && s.paidHint && s.paidHint.key === bk;
  if (!auto && !free && s.hintsLeft <= 0) { ui.toast?.('No hints left on this level'); return false; }
  let h = null;
  try { h = typeof engine.hint === 'function' ? engine.hint(s.state) : null; } catch (e) { console.warn(e); h = null; }
  if (!h || !s.board.showHint || !s.board.showHint(h)) {
    if (!auto) ui.toast?.('No good slide right now – try a reshuffle', 2600);
    return false;
  }
  // grunnen (engine.hint gir reason) i banneret over brettet mens hånda viser; neste skyv (followUp) vises etterpå
  s.hintAt = now;
  // pass 7 (A #1): en plan over flere skyv (h.plan, f.eks. «3 slides: walk Pip home») vises steg for steg som oppfølgere
  let fu = h.followUp && h.followUp.axis ? h.followUp : null, n = 0;
  if (Array.isArray(h.plan) && h.plan.length > 1 && h.plan.every(x => x && x.axis)) {
    n = h.plan.length;
    fu = null;
    for (let k = n - 1; k >= 1; k--) fu = { axis: h.plan[k].axis, idx: h.plan[k].idx, steps: h.plan[k].steps, followUp: fu, step: k + 1, of: n };
  }
  s.hinted = { shift: { axis: h.axis, idx: h.idx, steps: h.steps }, followUp: fu, reason: h.reason ? String(h.reason) : '', of: n };
  // står en forklaring (streak, bursdag, «Boosters below …»), kommer grunnen rett etter den – aldri droppet (bugs #2)
  if (h.reason) { if (performance.now() > (s.hintBusyUntil || 0)) hint(s, String(h.reason), 0, { kind: 'hint' }); else queueHintReason(s, String(h.reason)); }
  audio.ui?.();
  if (!auto && !free) { s.hintsLeft--; s.paidHint = { key: bk }; }
  if (!auto) { try { ui.setHints?.(s.hintsLeft); } catch (e) {} }
  return true;
}
// nøkkel for «samme brett»: figurene, runde og skyv igjen
function boardKey(st) {
  try { return `${st.round}|${st.movesLeft}|` + st.grid.map(row => row.map(t => (t ? t.id + (t.kind && t.kind !== 'normal' ? t.kind[0] : '') : '_')).join(',')).join(';'); } catch (e) { return ''; }
}
// spilleren gjorde det viste skyvet: vis oppfølgeren (gratis) – ellers er hintet ferdig
function hintFollow(s, sh) {
  const hd = s.hinted; s.hinted = null;
  if (s.hintKind === 'hint') hint(s, null);
  if (!hd || !sh || !hd.followUp || !sameShift(sh, hd.shift, s.state.N)) return;
  const fu = hd.followUp;
  later(s, () => {
    if (s.dead || session !== s || s.running || s.state.over || s.board.busy || s.board.dragging || s.state.movesLeft <= 0) return;
    if (s.board.showHint?.(fu)) {
      s.hinted = { shift: { axis: fu.axis, idx: fu.idx, steps: fu.steps }, followUp: fu.followUp && fu.followUp.axis ? fu.followUp : null };
      hint(s, fu.of > 1 ? `Now this one! (${fu.step} of ${fu.of})` : 'Now this one!', 0, { kind: 'hint' });
    }
  }, 260);
}
// av seg selv: ~12 s uten ett eneste skyv i runden, kapittel 1–3, ikke på opplæringsbaner
const AUTO_HINT_MS = 12000;
function armAutoHint(s) {
  if (!s || s.dead) return;
  if (s.autoT) { s.autoT.cancel(); s.autoT = null; }
  const lv = s.level;
  if (lv.daily || !((lv.chapter | 0) >= 1 && (lv.chapter | 0) <= 3)) return;
  if (lv.tutorial && s.tutorial && s.state.round === 1) return;         // opplæringsrunden: hånda viser allerede veien
  const idle = () => !s.dead && session === s && !s.running && !s.state.over && !s.board.busy && (s.state.undoStack || []).length === 0;
  if (!idle()) return;
  s.autoT = later(s, () => {
    s.autoT = null;
    if (!idle() || s.board.dragging || s.board.hinting || s.board.picking) return;
    onHint(true);
  }, AUTO_HINT_MS);
}

// Mål-fremdrift følger avspillingen: start fra tilstanden før det som spilles av, tell opp ved hver «remove».
// ---- målikoner som flyr fra brettet til målet sitt i HUD (alle måltyper unntatt redning – den tar ui.rescueFly – og poeng).
// Tallet i HUD teller opp idet ikonet lander (ui.goalPulse). Redusert bevegelse / ingen mål-ikon: telles straks.
const LIVE_KEYS = ['painted', 'home', 'guards', 'umbrellas', 'woken', 'crates', 'chains', 'squares', 'specials', 'snow', 'snowmen', 'linked', 'combos', 'pips'];
const reducedMo = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
// eget lag for målikonene: i spill-skjermen, under arkene (meny, fortsett: z 40) – aldri oppå pausemenyen
function flyLayer(s) {
  let l = s.flyEl;
  if (!l || !l.isConnected) {
    l = s.flyEl = document.createElement('div');
    l.className = 'goalfly-layer'; l.setAttribute('aria-hidden', 'true');
    Object.assign(l.style, { position: 'fixed', inset: '0', zIndex: '38', pointerEvents: 'none', overflow: 'hidden' });
    const host = s.gameEl && s.gameEl.isConnected ? s.gameEl : document.body;
    host.insertBefore(l, host.querySelector(':scope > .sheet'));
  }
  return l;
}
function goalFly(s, type, pts, apply) {
  // pts: [{r, c, n}] – n enheter per punkt; apply(n) teller dem i den levende HUD-en
  const goals = s.state.goals || s.level.goals || [];
  const gi = goals.findIndex(g => (typeof type === 'function' ? type(g) : g.type === type));
  const total = pts.reduce((a, p) => a + (p.n ?? 1), 0);
  const now = () => { apply(total); hudLive(s); };
  if (gi < 0 || !total) { now(); return; }
  let target = null;
  try { target = ui.goalTarget?.(gi) || null; } catch (e) {}
  const b = s.board.el.querySelector('.sb-board');
  if (!target || !b || reducedMo() || document.hidden) { now(); try { ui.goalPulse?.(gi); } catch (e) {} return; }
  const br = b.getBoundingClientRect(), cs = br.width / s.state.N;
  const use = pts.slice(0, 4), rest = total - use.reduce((a, p) => a + (p.n ?? 1), 0);
  use.forEach((p, k) => {
    const n = (p.n ?? 1) + (k === use.length - 1 ? rest : 0);
    later(s, () => {
      if (s.dead) return;
      const tr = target.getBoundingClientRect();
      if (!tr.width) { apply(n); hudLive(s); return; }
      const x0 = br.left + (p.c + .5) * cs, y0 = br.top + (p.r + .45) * cs, tx = tr.left + tr.width / 2, ty = tr.top + tr.height / 2;
      const el = target.cloneNode(true);
      el.removeAttribute('id'); el.setAttribute('aria-hidden', 'true');
      const w = Math.max(22, tr.width), h = Math.max(22, tr.height);
      Object.assign(el.style, { position: 'absolute', left: (tx - w / 2) + 'px', top: (ty - h / 2) + 'px', width: w + 'px', height: h + 'px', margin: '0', pointerEvents: 'none',
        filter: 'drop-shadow(0 3px 2px #0005)', willChange: 'transform' });
      flyLayer(s).appendChild(el);
      const dx = x0 - tx, dy = y0 - ty, side = (k % 2 ? 1 : -1) * 24, arc = -Math.min(90, 40 + Math.abs(dy) * .15);
      const kf = [];
      for (let j = 0; j <= 12; j++) {
        const u = j / 12, e = u * u * (3 - 2 * u), q = 1 - e;
        const x = dx * q + side * Math.sin(Math.PI * u), y = dy * q + arc * Math.sin(Math.PI * u);
        const sc = j === 0 ? .4 : u < .2 ? .4 + 1.3 * (u / .2) : 1.7 - .7 * ((u - .2) / .8);
        kf.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sc.toFixed(3)})`, opacity: j === 0 ? 0 : 1, offset: u });
      }
      const an = el.animate(kf, { duration: 640 + Math.min(240, Math.hypot(dx, dy) * .3), easing: 'linear', fill: 'both' });
      s.flyAnims.add(an);
      if (s.paused) an.pause();
      const land = () => { s.flyAnims.delete(an); el.remove(); if (s.dead) return; apply(n); hudSoon(s); try { ui.goalPulse?.(gi); } catch (e) {} if (k === 0) audio.pop?.(); };
      an.onfinish = land; an.oncancel = land;
    }, 90 + k * 90);
  });
}
// en hendelse fra brettet -> målikoner (kalles før brettet spiller den av, så posisjonene er de gamle)
function goalEvent(s, ev) {
  const L = s.live; if (!L) return false;
  const add = key => n => { L[key] = (L[key] | 0) + n; };
  const at = id => { try { return s.board.cellOfId?.(id) || null; } catch (e) { return null; } };
  const ids = list => (list || []).map(at).filter(Boolean).map(([r, c]) => ({ r, c }));
  switch (ev.type) {
    case 'paint': {
      const pts = [];
      for (const [r, c] of ev.cells || []) {
        if (L.paint && L.paint[r]) { if (L.paint[r][c]) continue; L.paint[r][c] = true; }
        pts.push({ r, c });
      }
      if (L.paint) hudLive(s);
      goalFly(s, 'paint', pts, add('painted'));
      return true;
    }
    case 'home': goalFly(s, 'home', (ev.cells || []).map(([r, c]) => ({ r, c })), add('home')); return true;
    case 'guard': goalFly(s, 'guard', (ev.cells || []).map(([r, c]) => ({ r, c })), add('guards')); return true;
    case 'umbrella': goalFly(s, 'umbrella', ids(ev.tileIds), add('umbrellas')); return true;
    case 'wake': goalFly(s, 'wake', ids(ev.tileIds), add('woken')); return true;
    case 'crate': goalFly(s, 'crate', ids(ev.tileIds), add('crates')); return true;
    case 'snow': goalFly(s, 'snow', (ev.cells || []).filter(x => !x[2]).map(([r, c]) => ({ r, c })), add('snow')); return true;
    case 'pipCaught': goalFly(s, 'pip', (ev.cells || []).map(([r, c]) => ({ r, c })), add('pips')); return false;     // pass 7: «Catch Pip»
    case 'snowman': goalFly(s, 'snowman', (ev.cells || []).filter((x, i) => !(ev.left || [])[i]).map(([r, c]) => ({ r, c })), add('snowmen')); return true;
    case 'specialCreated': {
      // «Make 2 Circuses» (special med kind): bare den typen teller; uten kind teller alle (og super combos, under)
      const made = L.made || (L.made = {});
      const addMade = n => { made[ev.kind] = (made[ev.kind] | 0) + n; L.specials = (L.specials | 0) + n; };
      const goals = s.state.goals || s.level.goals || [];
      const sg = goals.find(g => g.type === 'special');
      if (sg && sg.kind && sg.kind !== ev.kind) { addMade(1); hudLive(s); }
      else goalFly(s, g => g.type === 'special' && (!g.kind || g.kind === ev.kind), [{ r: ev.r, c: ev.c }], addMade);
      return false;
    }
    case 'combo': {
      // super combo: +1 på «special» uten kind (A #4)
      const goals = s.state.goals || s.level.goals || [];
      const pt = ids([ev.tileId, ev.partnerId].filter(x => x != null)).slice(0, 1);
      if (goals.some(g => g.type === 'special' && !g.kind) && pt.length) goalFly(s, g => g.type === 'special' && !g.kind, pt, add('combos'));
      else { L.combos = (L.combos | 0) + 1; hudLive(s); }
      return false;
    }
    case 'match': {
      const ch = [], sq = [], lk = [];
      for (const g of ev.groups || []) {
        const cells = g.cells || []; if (!cells.length) continue;
        let r = 0, c = 0; for (const [a, b] of cells) { r += a; c += b; } r /= cells.length; c /= cells.length;
        if (g.chain > 1) { const before = Math.round(L.chainAcc); L.chainAcc += 1 / g.chain; const n = Math.round(L.chainAcc) - before; if (n > 0) ch.push({ r, c, n }); }
        if (g.sq >= 2) sq.push({ r, c });
        if ((g.linked | 0) > 0) lk.push({ r, c, n: g.linked | 0 });
      }
      if (lk.length) goalFly(s, 'link', lk, add('linked'));
      if (ch.length) goalFly(s, 'chain', ch, add('chains'));
      if (sq.length) goalFly(s, 'square', sq, add('squares'));
      return false;
    }
  }
  return false;
}
function trackStart(s, st) {
  const idColor = new Map();
  // vakter og reisende teller ikke som reddede figurer (de har egne mål)
  for (const row of st.grid) for (const t of row) if (t && !t.guard && !t.home) idColor.set(t.id, t.color);
  const S0 = st.stats || {};
  s.live = { byColor: st.stats.removedByColor.slice(), idColor, score: st.score,
    painted: S0.painted | 0, home: S0.home | 0, guards: S0.guards | 0, umbrellas: S0.umbrellas | 0,
    woken: S0.woken | 0, crates: S0.crates | 0, chains: S0.chains | 0, squares: S0.squares | 0, specials: S0.specials | 0, snow: S0.snow | 0, snowmen: S0.snowmen | 0, chainAcc: 0,
    linked: S0.linked | 0, combos: S0.combos | 0, pips: S0.pips | 0, made: { ...(S0.made || {}) },
    paint: Array.isArray(st.paint) ? st.paint.map(row => row.slice()) : null };
}
// flere ikoner kan lande i samme bilde: én HUD-oppdatering per bilde (perf)
function hudSoon(s) { if (s.hudRaf) return; s.hudRaf = requestAnimationFrame(() => { s.hudRaf = 0; if (!s.dead) hudLive(s); }); }
function hudLive(s, score) {
  const L = s.live, B = s.before; if (!B) return;
  const F = s.state.stats, fin = F.removedByColor;
  const byColor = L ? L.byColor.map((v, i) => Math.min(v, fin[i] ?? v)) : fin;
  const stats = { ...F, removedByColor: byColor };
  // nye mål: aldri mer enn motorens sluttverdi
  if (L) for (const k of LIVE_KEYS) if (F[k] != null) stats[k] = Math.min(L[k] | 0, F[k]);
  if (L && L.made && F.made) { const m = {}; for (const k in F.made) m[k] = Math.min(L.made[k] | 0, F.made[k] | 0); stats.made = m; }
  const fake = { ...s.state, score: score ?? L?.score ?? s.state.score, round: B.round, movesLeft: B.movesLeft, undoStack: [], over: false, stats };
  if (L && L.paint && Array.isArray(s.state.paint)) fake.paint = L.paint;
  if (B.bank != null) fake.bank = B.bank;
  ui.updateHud(fake, { busy: true });
}

async function runRound() {
  const s = session;
  if (!s || s.running || s.state.over || s.board.busy) return;
  // en uventet feil skal aldri låse brettet
  try { await playRound(s); } catch (e) { console.error(e); recoverRound(s); }
}
function recoverRound(s) {
  if (!s || s.dead || session !== s) return;
  s.before = null; s.live = null; offTap(s);
  try { audio.parade?.(false); } catch (e) {}
  try { s.board.setState(s.state); } catch (e) { console.warn(e); }
  if (s.state.over) { finishGame(s, 0, 300); return; }
  saveRunNow(s);
  try { ui.updateHud(s.state, { busy: false }); s.board.setInputEnabled(true); } catch (e) { console.warn(e); }
  s.running = false;
}
// pass 8: utfallet er endelig -> lagre ALT med en gang, før noe spilles av (bugs #1: ~7 s der en seier kunne gå tapt).
// Paraden regnes på en kopi; mens ui.record leser, har state sluttverdiene, og så settes den tilbake til avspillingen
// (engine.finale er deterministisk, så paraden som vises, er nøyaktig den som ble lagret).
function recordNow(s) {
  if (s.recorded || s.level.rehearsal) return;
  const st = s.state, over = st.over; if (!over) return;
  s.recorded = true;
  let fin = null;
  try { if (st.won && engine.finaleCount(st) > 0) { fin = engine.cloneState(st); engine.finale(fin); } } catch (e) { console.warn(e); fin = null; }
  commitPips(s, (fin || st).stats);
  if (st.won && !s.level.daily && !s.level.encore) {
    try { if (typeof store.recordBestRound === 'function' && ui.data) s.bestRec = store.recordBestRound(ui.data, levelIdOf(s.level), (st.wonRound ?? st.round - 1) | 0, s.level); } catch (e) { console.warn(e); }
    try { recordFeats(s, st); } catch (e) { console.warn(e); }
  }
  const keep = fin ? { ...st } : null;
  try { if (fin) Object.assign(st, fin); ui.record?.(s.level, st); }
  catch (e) { console.error(e); }
  finally { if (keep) { for (const k of Object.keys(st)) if (!(k in keep)) delete st[k]; Object.assign(st, keep); } }
  try { saveData(); } catch (e) {}
  clearRunOf(s.level);
}
// ett mål til rundens slutt: kan spilleren få kjøpe én runde til?
const boosterKinds = () => Object.keys(store.BOOSTERS || { hammer: 1, plus: 1, shuffle: 1 });
function canOffer(s) {
  if (!s.state.over || s.state.won || s.level.daily || s.level.rehearsal || s.continued) return false;
  try { return boosterKinds().some(k => ui.boosterCount(k) > 0) && (ui.canContinue ? ui.canContinue(s.state) !== false : true); } catch (e) { return false; }
}
// betal for én runde til: +1 Round, eller hjelpemiddelet spilleren valgte
function payRound(s, pick) {
  let kind = typeof pick === 'string' ? pick : ui.boosterCount('round') > 0 ? 'round' : 'plus';
  if (typeof store.payRound === 'function') { kind = store.payRound(ui.data, kind); if (kind) { try { saveData(); } catch (e) {} } }
  else if (!ui.spendBooster(kind)) kind = null;
  if (kind) spend(s, kind);
  return kind;
}
function spend(s, kind, n = 1) { s.spent[kind] = Math.max(0, (s.spent[kind] | 0) + n); }
// spillet er over (vunnet, eller tapt): tilbud om én runde til, så resultatet
async function finishGame(s, offerWait, resultWait) {
  const { state, board } = s;
  if (canOffer(s)) {
    await swait(s, offerWait);
    if (s.dead || session !== s) return;
    setPaused(s, 'sheet', true);
    const pick = await ui.offerContinue(state).finally(() => setPaused(s, 'sheet', false));
    if (s.dead || session !== s) return;
    const kind = pick && canOffer(s) ? payRound(s, pick) : null;
    if (kind && engine.extraRound(state, kind)) {
      s.continued = true;
      saveRunNow(s);
      audio.star?.(2);
      ui.updateHud(state, { busy: false });
      ui.toast(`One more round with ${state.moves} ${state.moves === 1 ? 'slide' : 'slides'} – good luck!`);
      board.setInputEnabled(true);
      s.running = false;
      return;
    }
  }
  recordNow(s);
  if (!state.won && !s.level.daily) lossComment(s, state);
  later(s, () => {
    const won = !!state.won;
    const showNear = !won || starsOf(state) < 3 || s.level.daily;
    ui.result({ level: s.level, state, nearMiss: showNear ? s.near : null, ...(s.rollo ? { rollo: s.rollo } : {}),
      ...(s.pipCaught ? { pip: s.pipCaught } : {}), ...(state.lucky ? { lucky: { ...state.lucky, ...(s.luckyRec || {}) } } : {}), ...(s.friend ? { friend: { name: s.friend.name, count: s.friend.count | 0, rescued: !!s.friend.done } } : {}) });
  }, resultWait);
}
async function playRound(s) {
  if (s.board.picking) { s.board.cancelPick(); }
  s.running = true;
  const { state, board, fx } = s;
  board.finishDrag?.();               // et skyv som akkurat er sluppet – eller fortsatt dras – skal telle med
  const before = engine.cloneState(state);
  board.coach?.(null); s.coached = false; s.coachKey = null;
  if (s.coachHint) { s.coachHint = false; hint(s, null); }
  board.hideHint?.(); s.hinted = null;
  if (s.hintKind === 'hint') hint(s, null);
  board.setFast?.(fastOn());
  if (s.autoT) { s.autoT.cancel(); s.autoT = null; }
  if (s.sumShown) { s.sumShown = false; try { ui.roundSummary?.(null); } catch (e) {} }
  s.lastBank = null;
  s.roundQuip = false; s.lastLine = null;
  board.setInputEnabled(false);
  ui.setBusy(true);
  if (s.rehBar) paintRehearsal(s);
  audio.whoosh?.();

  s.before = before;
  trackStart(s, before);
  commitHammerRares(s);
  s.bdayRound = !!s.birthday && state.grid.some(row => row.some(t => t && t.id === s.birthday.id));
  s.friendRound = !!s.friend && state.grid.some(row => row.some(t => t && t.id === s.friend.id));
  const res = engine.resolveRound(state);
  s.played = true;
  if (s.level.rehearsal) { state.won = false; state.wonRound = null; state.over = false; rehearsalRound(s, before); }
  // rørte runden noen av målene? (to tørre runder på rad: ett gratis puff)
  s.moved = goalMoved(before, state); s.dry = s.moved ? 0 : (s.dry | 0) + 1;
  if (state.over && !canOffer(s)) recordNow(s);
  else { commitPips(s, state.stats); saveRunNow(s); }
  s.perfectNow = false; s.friendLine = null; s.talkUntil = 0;
  onTap(s, 'round');
  await board.playEvents(perfectFilter(s, res, state), { fx, audio, quips: false }).catch(e => console.warn(e));
  offTap(s);
  if (s.dead) return;
  s.before = null; s.live = null; s.bdayRound = s.friendRound = false;
  if (!state.over) saveRunNow(s);              // nye venner i albumet / gaver fra avspillingen er med
  // spesialer som ble laget mens avspillingen ble hoppet over, forklares nå
  for (const ev of res.events) if (ev.type === 'specialCreated') explainSpecial(s, ev.kind);

  // Festparade: vunnet før siste runde – skyvene som er igjen blir spesialer som går av (trykk: ×2, to trykk: hopp over).
  // Høyst ~4 s: tar den lenger tid (treg maskin), hoppes resten over.
  let finale = null;
  // banen er nettopp vunnet: et kort øyeblikk på brettet før Festparaden / resultatet (ikke dagens brett)
  if (state.won && !before.won && !s.level.daily) {
    try { winTalk(s, state, before); } catch (e) { console.warn(e); }
    try { await s.board.winMoment?.(); } catch (e) { console.warn(e); }
    if (s.dead) return;
  }
  if (state.won && engine.finaleCount(state) > 0) {
    await swait(s, 350 * PACE());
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

  // Én tilbakemeldingskø ved rundeslutt: brettets effekter først (skjer i avspillingen), så oppsummeringen.
  // Forklaringsbannere venter til oppsummeringen er borte, og høyst én snakkeboble mens banner/oppsummering står
  // (ingen hendelsesreplikk etterpå hvis en figur allerede sa noe under avspillingen).
  // Høyst ÉN tekst i tillegg til oppsummeringen (bugs #7): har kommentatoren noe å si (super combo, stor kaskade,
  // en venn reddet igjen …), tier figurene; ellers kan én figur si noe – med en replikk som passer øyeblikket.
  const willSum = !finale && !state.over && typeof ui.roundSummary === 'function';
  let sum = null;
  try { sum = typeof engine.summarizeRound === 'function' ? engine.summarizeRound(res, before, state) : null; } catch (e) { console.warn(e); sum = null; }
  const cm = !state.over ? roundComment(s, state, res, before, sum) : null;
  let bubbles = [];
  if (!finale && !cm && !s.roundQuip && !s.wonTalk && mayTalk(s, 'speech', 1800)) {
    try { bubbles = (ui.speak(state, res, { max: 1 }) || []).slice(0, 1).map(l => ({ ...l, text: speechFor(s, l, state, before) })); } catch (e) { console.warn(e); bubbles = []; }
  }
  const cell = board.el.getBoundingClientRect().width / state.N;
  for (const l of bubbles) {
    later(s, () => {
      const p = board.cellCenter(l.r, l.c);
      fx.bubble(p.x, p.y - cell * 0.44, l.text, 1700, { below: p.y });     // øverste rad: under hodet
      try { audio.babble?.(whoOf(state.grid?.[l.r]?.[l.c]), l.text); } catch (e) {}   // figuren «prater» med sin stemme
    }, (80 + (l.delay | 0)) * PACE());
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

  if (state.over) {
    await finishGame(s, (700 + bubbles.length * 420) * PACE(), (finale ? 700 : 300 + bubbles.length * 420 + 1500) * PACE());
  } else {
    board.setInputEnabled(true);
    s.running = false;
    if (s.rehBar) paintRehearsal(s);
    updateCoach(s);
    // opplæringsbaner: etter opplæringsrunden kommer lyspæra (og auto-hint) fram
    if (s.tutorial && !s.hintBtnOn) { s.hintBtnOn = true; try { ui.hintButton?.({ left: s.hintsLeft, onHint: () => onHint() }); } catch (e) { console.warn(e); } later(s, () => introduceTools(s), 3200); }
    // rundeoppsummering (ikke når spillet er over – da dekker resultatskjermen). Står et forklaringsbanner
    // («New: the Lifter …»), venter oppsummeringen til det er borte (høyst ~2,5 s), så de aldri står samtidig.
    if (willSum) {
      try {
        if (sum) {
          if (s.lastBank && s.lastBank.n > 0 && sum.banked == null) sum.banked = s.lastBank.n;
          const show = () => {
            if (s.dead || session !== s || s.running || s.state.over || s.board.dragging) return;
            // kommentatoren styres herfra (riktig person, større linjepool) – ui sin egen autoComment slås av
            ui.roundSummary(sum, { noComment: true }); s.sumShown = true; s.feedHoldUntil = performance.now() + 2600;
            if (cm) later(s, () => { if (!s.running && session === s) say(s, cm.text, cm.mood); }, 380);
          };
          const wait0 = Math.min(2500, Math.max(0, (s.hintBusyUntil || 0) - performance.now()));
          if (wait0 > 60 && s.hintKind === 'info') later(s, show, wait0 + 120); else show();
          announce(roundSpeech(sum, state));
        }
      } catch (e) { console.warn(e); }
    }
    else if (cm) later(s, () => { if (!s.running && session === s) say(s, cm.text, cm.mood); }, 380);
    later(s, () => eagerCheck(s), 3000);
    if (s.dry >= 2 && !s.nudged) later(s, () => nudge(s), 2900);
    armAutoHint(s);
  }
}
// pass 8 (gameplay 6): økte noen av målene som sto igjen?
function goalMoved(before, state) {
  try {
    const a = engine.goalProgress(before), z = engine.goalProgress(state);
    return !a.length || a.every(g => g.done) || z.some((g, i) => !a[i].done && g.have > a[i].have);
  } catch (e) { return true; }
}
// to runder uten framgang på målene: ett gratis tips om det målet som henger mest etter (én gang per forsøk)
function nudge(s) {
  if (!s || s.dead || session !== s || s.running || s.nudged || s.state.over || s.tutorial) return;
  if (s.board.dragging || hintStanding(s) || performance.now() < (s.hintBusyUntil || 0)) { later(s, () => nudge(s), 1500); return; }
  let g = null;
  try { g = engine.goalProgress(s.state).filter(x => !x.done && x.type !== 'score').sort((a, b) => a.have / a.n - b.have / b.n)[0] || null; } catch (e) { g = null; }
  const text = g && lines.nudgeLine?.(g.type);
  if (!text) return;
  s.nudged = true;
  infoHint(s, text, 5200);
}
// tapt: kommentatoren sier noe som passer (ikke jubel) – «nesten» bare når det faktisk var nært
function lossComment(s, state) {
  if (typeof ui.comment !== 'function') return;
  let frac = 0;
  try { const gp = engine.goalProgress(state); frac = gp.length ? gp.reduce((a, g) => a + Math.min(1, (g.have || 0) / Math.max(1, g.n || 1)), 0) / gp.length : 0; } catch (e) {}
  const near = frac >= .8;
  const text = lines.commentLine(near ? 'lossNear' : 'lossSad', commentatorOf(s.level), (state.score | 0) + (s.level.id | 0));
  later(s, () => say(s, text, near ? 'near' : 'sad'), 500 * PACE());
}

// «Perfect round!» skal bety noe (newplayer #4): bare med minst 3 skyv (eller 2 skyv og en lang kaskade), og høyst
// én gang per forsøk. Ellers vises ikke feiringen (poengene står som motoren regnet dem).
function perfectFilter(s, res, state) {
  const evs = res.events || [];
  const k = evs.findIndex(e => e && e.type === 'roundEnd' && e.perfect);
  if (k < 0) return evs;
  const log = Array.isArray(state.log) ? state.log[state.log.length - 1] : null;
  const used = log?.movesUsed | 0, casc = log?.cascades | 0;
  const ok = !s.perfectShown && s.moved !== false && (used >= 3 || (used >= 2 && casc >= 3));
  if (ok) { s.perfectShown = true; s.perfectNow = true; return evs; }
  const out = evs.slice(); out[k] = { ...evs[k], perfect: false };
  return out;
}

// kommentatoren etter en runde: {text, mood} eller null. Tar plassen i køen (mayTalk) når den har noe å si.
function roundComment(s, state, res, before, sum) {
  const who = commentatorOf(s.level), n = k => Math.max(0, +sum?.[k] || 0);
  const seed = (state.round | 0) * 13 + (state.score | 0) + (s.level.id | 0) * 7;
  let kind = null, mood = 'good', text = '';
  if (s.friendLine) { text = s.friendLine; mood = 'big'; s.friendLine = null; }
  else if (s.pipLine) { text = s.pipLine; mood = 'big'; s.pipLine = null; }
  else {
    let goalsDone = 0;
    try {
      const was = engine.goalProgress(before).filter(g => g.done).length, now = engine.goalProgress(state);
      goalsDone = now.filter(g => g.done).length - was;
      var lastOpen = now.some(g => !g.done);
    } catch (e) { goalsDone = 0; }
    const lastRound = (state.rounds ?? state.level?.rounds ?? 0) - state.round === 0;
    // ingen jubel for en runde som ikke rørte målene (men en superkombo er alltid verdt et ord)
    if (s.moved === false && !n('combos')) { kind = lastRound && lastOpen ? 'last' : (seed >>> 2) % 3 === 0 ? 'quiet' : null; mood = kind === 'last' ? 'near' : 'info'; }
    else if (n('combos')) { kind = 'combo'; mood = s.moved === false ? 'good' : 'big'; }
    else if (s.perfectNow) { kind = 'perfect'; mood = 'big'; }
    else if (n('cascades') >= 4) { kind = 'cascade'; mood = 'big'; }
    else if (n('bestChain') >= 3) { kind = 'chain'; mood = 'big'; }
    else if (goalsDone > 0) kind = 'goal';
    else if (n('specials') >= 2) kind = 'specials';
    else if (lastRound && lastOpen) { kind = 'last'; mood = 'near'; }
    else if (n('cascades') >= 3) kind = 'cascade';
    else if (!n('matches') && !n('points')) { kind = (seed >>> 2) % 2 ? 'quiet' : null; mood = 'info'; }
    // af og til (rolige runder i et kapittel): et lite glimt av bysbarnets løpende gag
    if (!kind && (state.round | 0) === 2 && !s.gagSaid && ((s.level.id | 0) + (s.attempt | 0)) % 3 === 0) {
      s.gagSaid = true;
      const g = lines.townGag(who, s.level.tour ? 11 : s.level.chapter);
      if (g) { text = g; mood = 'info'; }
    }
    if (kind) text = lines.commentLine(kind, who, seed);
  }
  if (!text || !mayTalk(s, 'comment', 3000)) return null;
  return { text, mood };
}

// figur-replikker etter kontekst (newplayer #5): ingen «FINALLY!» etter runde 1, ingen «Done at last!» etter en rask seier
function speechFor(s, l, state, before) {
  const text = String(l.text || '');
  if (l.event || l.remember || !Number.isInteger(l.color)) return text;
  const rounds = (state.rounds ?? s.level.rounds) | 0, r = before.round | 0, seed = r * 31 + (state.score | 0);
  if (state.won && state.over) {
    const close = r >= rounds || (state.extraRounds | 0) > 0;
    if (close) return lines.speechLine(l.color, 'winClose', seed);
    if (rounds - r >= 2 || lines.LATE_ONLY.test(text)) return lines.speechLine(l.color, 'winQuick', seed);
    return text;
  }
  if (!state.over && lines.LATE_ONLY.test(text) && r <= Math.max(2, Math.floor(rounds / 2))) return lines.speechLine(l.color, 'early', seed);
  return text;
}

const levelIdOf = level => (level.tour ? 'tour-' + level.tour : level.id);
// Town Gazette-rekorder fra spillet (A: store.recordFeats)
function recordFeats(s, state) {
  if (typeof store.recordFeats !== 'function' || !ui.data || s.level.daily) return;
  const log = Array.isArray(state.log) ? state.log : [], st = state.stats || {};
  store.recordFeats(ui.data, {
    levelId: levelIdOf(s.level), levelName: s.level.name || '',
    rescued: st.bestRoundRescue | 0,
    cascade: log.reduce((a, l) => Math.max(a, l.cascades | 0), 0),
    combos: st.combos | 0, woken: st.woken | 0, home: st.home | 0, snow: st.snow | 0,
    points: log.reduce((a, l) => Math.max(a, (l.roundPoints ?? l.points) | 0), 0),
  });
}
// banen er vunnet: Rollos rekord (slått / tangert) eller en seierslinje som passer (rask / på oppløpet)
function winTalk(s, state, before) {
  const r = (state.wonRound ?? before.round) | 0, rounds = (state.rounds ?? s.level.rounds) | 0;
  const rb = s.bestRec || null;                    // lagret av recordNow
  const par = rb && rb.par && s.par ? rb.par : s.par;
  s.wonTalk = true;
  if (par && r > 0 && r <= par) {
    const beaten = r < par;
    s.rollo = { par, round: r, beaten, matched: !beaten, first: !!rb?.firstBeat, record: !!rb?.isRecord, prev: rb?.prev | 0 };
    if (mayTalk(s, 'comment', 3200)) later(s, () => say(s, lines.rolloLine(beaten ? 'beaten' : 'matched', { par, round: r }, r + (s.level.id | 0)), 'big', 'Ringmaster Rollo'), 250);
    return;
  }
  // pass 7 (idé #27): på spillerens bursdag gir Rollo seg – rekorden er din i dag (bare for moro; lagres ikke som slått)
  if (par && r > 0 && playerBirthdayToday()) {
    s.rollo = { par, round: r, beaten: false, matched: false, conceded: true, record: !!rb?.isRecord, prev: rb?.prev | 0 };
    if (mayTalk(s, 'comment', 3200)) later(s, () => say(s, lines.extraLine?.('playerBdayRollo', r + (s.level.id | 0)) || 'Happy birthday! The record is yours today.', 'big', 'Ringmaster Rollo'), 250);
    return;
  }
  if (par) s.rollo = { par, round: r, beaten: false, matched: false, record: !!rb?.isRecord, prev: rb?.prev | 0 };
  const kind = r >= rounds || (state.extraRounds | 0) > 0 ? 'winClose' : rounds - r >= 2 ? 'winQuick' : 'winMid';
  if (mayTalk(s, 'comment', 3000)) later(s, () => say(s, lines.commentLine(kind, commentatorOf(s.level), r * 5 + (s.level.id | 0)), 'big'), 250);
}

// ═══ pass 8: øvingsscenen («Rehearsal stage») – ingen mål, ingen rundegrense, ingenting lagres utenom nye oppskrifter i Combo Book.
// Hver runde kan spilleren sette ut inntil to spesialer han har møtt.
const REH_KINDS = ['bearer', 'acrobat', 'conductor', 'circus', 'postman'], REH_LEVEL = { bearer: 4, acrobat: 6, conductor: 8, circus: 12 }, REH_MAX = 2;
function rehearsalKinds() {
  const d = ui.data || {}, won = n => (d.levels?.[n]?.stars | 0) > 0;
  const inBook = k => Object.keys(d.combosSeen || {}).some(x => (d.combosSeen[x] | 0) > 0 && x.split('+').includes(k));
  return REH_KINDS.filter(k => !!seen()['sp-' + k] || inBook(k) || (REH_LEVEL[k] && won(REH_LEVEL[k])));
}
function startRehearsal() {
  const kinds = rehearsalKinds(); if (!kinds.length) return false;
  startLevel({ id: 'rehearsal', rehearsal: true, name: 'Rehearsal Stage', chapter: 0, N: 7, C: 5, moves: 4, maxLen: 3, rounds: 9999, goals: [], stars: [0, 0, 0], seed: 'rehearsal-' + ((Math.random() * 1e9) | 0),
    continueAfterWin: true, hints: 0, rareChance: 0, noStreakBonus: true, noLucky: true, noMastery: true, noLastFew: true, noEager: true, postman: kinds.includes('postman') }, { stage: true });
  const s = session; if (!s || !s.level.rehearsal) return false;
  s.placeLeft = REH_MAX;
  const bar = document.createElement('div'); bar.className = 'rh-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Place a special figure');
  Object.assign(bar.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', flexWrap: 'wrap', margin: '0 0 8px' });
  bar.innerHTML = `<small class="rh-n" aria-live="polite" style="font-size:14px;font-weight:700;flex-basis:100%;text-align:center"></small>` + kinds.map((k, i) => {
    let svg = ''; try { svg = figures.tileSvg({ color: (i * 2 + 1) % 5, kind: k, id: 11 + i }, { face: 'happy' }, 0, { look: lookNow() }); } catch (e) { svg = ''; }
    return `<button type="button" class="btn small rh-k" data-k="${k}" aria-label="Place ${aName(SPECIAL_NAME[k])}" title="${SPECIAL_NAME[k]}" style="flex:1 1 0;min-width:0;max-width:92px;height:68px;padding:3px 0;letter-spacing:-.3px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:12px;line-height:1.1"><svg viewBox="0 -14 100 114" style="width:44px;height:46px" aria-hidden="true">${svg}</svg><span>${SPECIAL_NAME[k]}</span></button>`; }).join('');
  const dock = s.gameEl.querySelector('.dock'); if (dock) dock.insertBefore(bar, dock.querySelector('.controls')); s.rehBar = bar;
  const boost = s.gameEl.querySelector('.dock .boosters'); if (boost) boost.style.display = 'none';      // øving: hjelpemidlene i sekken skal ikke brukes her
  // HUD-en: ingen runder å telle ned og ingen mål å forklare
  for (const x of s.gameEl.querySelectorAll('[data-act=rules], [data-m=rules]')) x.style.display = 'none';
  const tag = s.gameEl.querySelector('.hud-title small'); if (tag) tag.textContent = 'Just for fun';
  bar.addEventListener('click', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) placeSpecial(s, k); });
  paintRehearsal(s);
  return true;
}
function paintRehearsal(s) {
  if (!s.rehBar) return;
  s.rehBar.querySelector('.rh-n').textContent = s.placeLeft > 0 ? (s.placeLeft === REH_MAX ? 'Place two specials, then slide them together' : 'Place one more special') : 'Now slide them together!';
  for (const x of s.rehBar.querySelectorAll('.rh-k')) { x.disabled = s.placeLeft <= 0 || s.running; x.setAttribute('aria-pressed', String(s.placing === x.dataset.k)); }
}
async function placeSpecial(s, kind) {
  if (s.dead || session !== s || s.running || s.board.busy || s.placeLeft <= 0) return;
  if (s.board.picking) { const same = s.placing === kind; s.board.cancelPick(); await Promise.resolve(); if (same) return; }
  s.board.finishDrag?.();
  s.placing = kind; paintRehearsal(s);
  hint(s, `Tap a figure to make it ${aName(SPECIAL_NAME[kind])}`, 0, { kind: 'place', cancel: () => s.board.cancelPick() });
  const cell = await s.board.pickTile();
  if (s.dead || session !== s) return;
  if (s.placing === kind) s.placing = null;
  if (s.hintKind === 'place') hint(s, null);
  if (cell && !s.running) {
    const st = s.state, t = st.grid[cell.r]?.[cell.c];
    if (t && t.kind === 'normal') {
      t.kind = kind; st.undoStack = [];                      // skyvene så langt blir stående (Angre ville tatt spesialen bort igjen)
      s.placeLeft--;
      s.board.setState(st); ui.updateHud(st); audio.star?.(1);
      try { const p = s.board.cellCenter(cell.r, cell.c); s.fx.sparkle?.(p.x, p.y, ['#fff6c2', '#f4a72c'], 14, { power: .6 }); } catch (e) {}
      announce(`${SPECIAL_NAME[kind]} placed.`);
    }
  }
  paintRehearsal(s);
}
// etter hver runde: nye oppskrifter inn i Combo Book (bare de som mangler – ingen tellere pumpes opp her)
function rehearsalRound(s, before) {
  const was = before.stats?.combosSeen || {}, now = s.state.stats?.combosSeen || {}, add = {};
  for (const k of Object.keys(now)) if ((now[k] | 0) > (was[k] | 0) && !((ui.data?.combosSeen?.[k] | 0) > 0)) add[k] = 1;
  s.placeLeft = REH_MAX;
  if (!Object.keys(add).length || typeof store.recordCombos !== 'function' || !ui.data) return;
  try {
    const got = store.recordCombos(ui.data, add) || []; saveData();
    const names = Object.keys(add).map(k => store.COMBO_NAMES?.[k] || k);
    if (got.length || names.length) later(s, () => { ui.toast?.(`New in the Combo Book: ${names.join(', ')}!`, 3400); audio.friend?.(2); }, 1200);
  } catch (e) { console.warn(e); }
}
const starsOf = st => { try { return engine.starsFor(st); } catch (e) { return 0; } };

// -> true når noe ble angret
function undoMove() {
  const s = session; if (!s || s.running || s.board.busy) return false;
  // pass 7: Tour-vri «No Undo, +1 slide» – si det vennlig i stedet for å gjøre ingenting
  if (s.level.noUndo || s.state.level?.noUndo) { try { ui.toast?.('No Undo at this stop – you got an extra slide instead!', 2400); } catch (e) {} return false; }
  s.board.finishDrag?.();
  if (!engine.canUndo(s.state)) return false;
  if (!s.board.undo()) { engine.undo(s.state) && s.board.setState(s.state); }
  // angret hammer/stokking: hjelpemiddelet kommer tilbake
  const lu = s.state.lastUndo;
  if (lu && (lu.kind === 'hammer' || lu.kind === 'shuffle') && !lu.refunded) {
    lu.refunded = true;
    try { if (typeof store.addBooster === 'function' && ui.data) { store.addBooster(ui.data, lu.kind, 1); saveData(); }
      spend(s, lu.kind, -1);
      if (!saveRunNow(s) && s.wrote) clearRunOf(s.level);          // hjelpemiddelet er tilbake: det lagrede brettet må også være det
      ui.setBusy?.(false, s.state); } catch (e) { console.warn(e); }
    if (lu.kind === 'hammer') { s.hammerRares.clear(); s.pipDone = null; }
    hint(s, lu.kind === 'hammer' ? 'Hammer undone – you got it back' : 'Shuffle undone – you got it back', 2000, { kind: 'info' });
  }
  // hint + angre (bugs #3): den viste hånda / «Now this one!» hører til et skyv som nå er angret – fjern begge.
  // Samme råd igjen (samme brett) koster ingenting (s.paidHint).
  if (s.hinted || s.hintKind === 'hint' || s.board.hinting) { s.hinted = null; try { s.board.hideHint?.(); } catch (e) {} if (s.hintKind === 'hint') hint(s, null); }
  // angret hammer på bursdagsbarnet: festhatten tilbake
  if (s.bdayHammered && !s.bdayDone && s.birthday && lu && lu.kind === 'hammer') { s.bdayHammered = false; try { s.board.setBirthday?.(s.birthday); } catch (e) {} }
  if (s.friend && !s.friend.done && lu && lu.kind === 'hammer') { try { s.board.setFriend?.({ ...s.friend, tileId: s.friend.id }); } catch (e) {} }
  audio.whoosh?.();
  ui.updateHud(s.state);
  updateCoach(s);
  armAutoHint(s);
  try { undoQuip(s); } catch (e) { console.warn(e); }
  return true;
}

// ---- hjelpemidler
async function playExtra(s, events) {
  s.running = true;
  s.board.setFast?.(fastOn());
  s.board.setInputEnabled(false);
  ui.setBusy(true, s.state);
  s.before = { round: s.state.round, movesLeft: s.state.movesLeft };
  await s.board.playEvents(events, { fx: s.fx, audio, quips: false }).catch(e => console.warn(e));
  if (s.dead) return;
  s.before = null; s.live = null;
  ui.updateHud(s.state, { busy: false });
  s.board.setInputEnabled(true);
  s.running = false;
  armAutoHint(s);
}
async function useBooster(kind) {
  const s = session;
  if (!s || s.state.over || s.level.daily || s.level.rehearsal) return;
  if (kind === 'hammer' && s.board.picking) { s.board.cancelPick(); return; }   // nytt trykk avbryter
  if (s.running || s.board.busy) return;
  if (ui.boosterCount(kind) <= 0) { ui.toast(`None left. Earn more from chests (every ${(+store.CHEST_EVERY | 0) || 15}th star).`, 3200); return; }
  if (kind === 'round') { ui.toast('+1 Round waits in your bag. You can use it if you run out of rounds.', 3000); return; }
  s.board.finishDrag?.();
  if (kind === 'plus') {
    if (!engine.canUseBooster(s.state, 'plus')) { ui.toast('Max three extra slides per round.'); return; }
    if (!ui.spendBooster('plus')) return;
    engine.addMove(s.state);
    spend(s, 'plus'); saveRunNow(s);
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
    const hitId = s.state.grid[cell.r]?.[cell.c]?.id;
    const res = engine.useHammer(s.state, cell.r, cell.c, { undoable: true });   // kan angres (gir hammeren tilbake)
    if (res) trackStart(s, pre);
    if (!res) return;
    if (s.birthday && !s.bdayDone && hitId === s.birthday.id) later(s, () => birthdayRescued(s, { name: s.birthday.name, hammer: true }), 700);
    ui.spendBooster('hammer');
    spend(s, 'hammer'); saveRunNow(s);
    s.hammering = true;                       // bursdag/venn: hammeren teller ikke som redning
    try { await playExtra(s, res.events); } finally { s.hammering = false; }
    return;
  }
  if (kind === 'shuffle') {
    const res = engine.shuffleBoard(s.state, { undoable: true });
    if (!res) return;
    ui.spendBooster('shuffle');
    spend(s, 'shuffle'); saveRunNow(s);
    await playExtra(s, res.events);
  }
}

// replikker til ui (C1/C2 kan bruke dem; alt valgfritt): kommentatorlinjer med riktig person, Rollos rekord, venner,
// bysbarnas løpende gags og utbetalingene ved L48
const LINES_API = {
  commentatorFor: level => commentatorOf(level),
  commentLine: (kind, level, seed = 0, vars) => lines.commentLine(kind, commentatorOf(level), seed, vars),
  lineFor: (kind, who, seed = 0, vars) => lines.commentLine(kind, who, seed, vars),
  rolloLine: (kind, vars, seed) => lines.rolloLine(kind, vars, seed),
  parFor: level => parFor(level),
  friendLine: (kind, name, count, seed) => lines.friendLine(kind, name, count, seed),
  speechLine: lines.speechLine,
  townGag: lines.townGag,
  // pass 7: korte linjer for de nye tingene (lucky*, pip*, postman*, twist, dizzy, eager*, playerBday*) – gags.EXTRA_LINES
  extraLine: (kind, seed = 0, vars) => lines.extraLine?.(kind, seed, vars) || '',
  gagPayoffs: lines.gagPayoffs,
  townGags: lines.TOWN_GAGS,
  lineCount: lines.lineCount,
};
const ui = createUI(root, {
  figures, store, audio, levels, engine,
  lines: LINES_API,
  buddy: true,                        // startLevel(level, {buddy:{kind, booster}}) støttes
  // pass 7: Restart beholder en ubrukt buddy gratis (bytte = gratis, {buddy:null} = hjelpemiddelet tilbake).
  // buddyRetry: Try again / Again / Restart kan sende {buddy} som på introen. currentBuddy() -> {kind, booster, unused}|null
  buddyRetry: true,
  currentBuddy() { const s = session; if (!s || !s.buddy) return null; const u = unusedBuddy(s, s.level); return { kind: s.buddy.kind, booster: s.buddy.booster || null, unused: !!u }; },
  // pass 7 (idé #27): er det spillerens bursdag i dag? (C2: byfest, C1: hilsen)
  playerBirthday: () => playerBirthdayToday(),
  startLevel,
  // pass 8: spillet som pågår, øvingsscenen, og musikken en bane får (introen starter den samme låta)
  savedRun: savedRunInfo,
  resumeRun,
  // forlate spillet uten spørsmål når brettet kan hentes fram igjen (eller når det ikke er noe å miste)
  canResume() { const s = session; if (!s || s.level.rehearsal || !s.played || s.recorded) return true; if (saveRunNow(s)) return true; const r = storedRun(); return !!r && isRunOf(r, s.level); },
  startRehearsal,
  rehearsalKinds,
  moodFor: level => ({ mood: moodFor(level), section: sectionFor(level, level && level.rehearsal ? 0 : nextAttempt(level)) }),
  onRun: runRound,
  onUndo: undoMove,
  onBooster: useBooster,
  onLeaveGame() {
    try { leaveSession(session); } catch (e) { console.warn(e); }
    endSession();
    // tilbake til menyene: hjemmemusikken (med mindre ui allerede har valgt f.eks. 'town')
    setTimeout(() => { try { if (!session && GAME_MOODS.has(audio.music?.mood?.())) audio.music.set('home'); } catch (e) {} }, 0);
  },
  // «Reset everything»: glem det som er husket i minnet her
  onReset() { seenMem = null; for (const k in attempts) delete attempts[k]; try { localStorage.removeItem('skyv-fxseen'); } catch (e) {} },
  onHint: () => onHint(false),
  onPause(on) { if (session) setPaused(session, 'menu', !!on); },
  onLook(look) { session?.board?.setLook(look && look.colorblind == null ? { ...look, colorblind: !!settings().colorblind } : look); },
  // innstillinger endret (ui kaller den hvis den finnes): nytt utseende og avspillingsfart med en gang
  onSettings() { const b = session?.board; if (b) { b.setLook(lookNow()); b.setFast?.(fastOn()); } musicSettings(); },
  onMute(m) { audio.setMuted?.(m); },
});

// pass 9: figurpakkene (rendrede deler) for hetta som er på – vent litt på dem, men aldri lenge: mangler de, vises de
// tegnede figurene og byttes ut når pakkene er lastet (figures.js: data-f3; brettet: onPacks)
try { await Promise.race([Promise.all([figures.loadFig?.(lookNow().hood).then(ok => { if (ok) for (let c = 0; c < 6; c++) { figures.fig(c, { face: 'happy' }, 5 + c, lookNow()); figures.figSide(c, { __flip: c > 2 }, 5 + c, lookNow()); } return cutsDone(); }), loadLogo()]), new Promise(r => setTimeout(r, performance.now() > 6500 ? 600 : 3500))   /* a very slow line: do not wait for them */]); } catch (e) { console.warn(e); }
// the icon sheet comes after the figures (icons have good drawn versions); from the cache it is there within the short wait
try { await Promise.race([loadIcons('icons'), new Promise(r => setTimeout(r, 250))]); } catch (e) { console.warn(e); }
ui.home();
musicSettings();
try { if (!audio.music?.mood?.()) audio.music?.set?.('home'); } catch (e) {}

// for testing i konsollen
window.__skyv = { engine, ui, get session() { return session; }, audio, wait, lines: LINES_API, startLevel, resumeRun, startRehearsal, saveRun: () => session && saveRunNow(session) };

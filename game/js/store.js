// store.js – lagring i localStorage (fremgang, by, garderobe, lyd av/på). Ingen DOM utover localStorage.
//
// export const KEY = 'skyv-v2'
// export function defaults()                         -> nytt, tomt data-objekt
// export function load()                             -> data (alltid gyldig; tåler at localStorage kaster/mangler)
// export function save(data)                         -> true/false
// export function starsTotal(data)                   -> sum av beste stjerner over alle baner
// export function unlockedHoods(data)                -> ['bear', …] hetter som er låst opp av stjernene
// export function townStage(data)                    -> 0..5: hvor mange av byens steder som er låst opp
// export const HOOD_STARS, TOWN_STEPS                -> terskler (hetter: stjerner; byen: reddede figurer)
// export function nextTownStep(data)                 -> neste sted som ikke er låst opp ({at,id,name}) eller null
// export function isLevelUnlocked(data, levels, id)  -> første bane alltid; ellers når forrige bane har stjerner
// export function nextLevelId(data, levels)          -> første bane som ikke er vunnet (eller siste)
// export function recordLevel(data, levelId, score, stars)  -> {prevStars, prevBest, newBest, gainedStars}
// export function recordDaily(data, date, score, stars)     -> {first, prevBest, newBest, streak}
// export function addRescued(data, removedByColor)          -> data.totalRescued etter påfyll
// export function todayStr(d?)                       -> 'YYYY-MM-DD' i lokal tid
// Hjelpemidler (tjenes, kjøpes aldri):
// export const BOOSTERS, BOOSTER_KINDS, CHEST_EVERY    -> {hammer,plus,shuffle}: {name, desc}; kiste per 10. stjerne
// export function chestsEarned(data)                 -> antall kister stjernene har gitt (opnet eller ikke)
// export function claimChests(data)                  -> [{k, items:[kind…]}] nye kister åpnes og legges i beholdningen
// export function chestItems(k)                      -> innholdet i kiste nr. k (deterministisk rotasjon)
// export function useBooster(data, kind)             -> true hvis det var ett å bruke (trekkes fra)
// export function addBooster(data, kind, n=1)
//   recordDaily(...) gir også belønning for rekke (2+ dager på rad): resultatet har {reward:[kind…]}
//
// data = { levels:{[id]:{stars,best}}, daily:{[date]:{score,stars,plays}}, streak:{count,last},
//          people:[antall reddede per farge 0..5], totalRescued, hood:'bear', muted:false, seenIntro:{[id]:true},
//          boosters:{hammer,plus,shuffle}, chests: antall kister åpnet, streakReward: dato for siste rekke-belønning,
//          townMin: steder i byen som beholdes fra eldre lagring (gamle terskler) }
// Migrering: eldre lagring uten `boosters` får startpakken (1 av hver) og chests=0, så kister for stjerner man
// allerede har, kan åpnes (claimChests) neste gang. Byens terskler ble hevet (100/400/1000/2000/3200); eldre lagring
// får townMin = antall steder de hadde med de gamle tersklene (25/75/150/300/500), så ingen mister noe.
// Funksjonene record*/addRescued muterer data men lagrer ikke; kall save(data) etterpå.
//
// Pass 3 (English summary, see SPEC.md "Pass 3"):
//  Town:     PROJECTS, townState(data) -> {helpers, spent, built, available, locked, next, canBuild}, build(data, id),
//            chapterDone(data, chapterId). data.town = {built:[ids], spent}. helpers = totalRescued - spent.
//            townStage/TOWN_STEPS/nextTownStep still work (derived from built). Old saves: the places unlocked by
//            the old thresholds become built projects (their cost is counted as spent, never more than rescued).
//  Album:    data.album = {[rareId]: count}; addRares(data, ids) -> ids new to the album; albumCount(data).
//  Mastery:  data.levels[id].mastery = [ids] (tour: data.tour.stops[n].mastery); recordMastery(data, levelId, ids)
//            -> newly earned ids; medalsTotal(data); OUTFITS, unlockedOutfits(data), equipOutfit(data, id, on).
//            data.outfit = {[slot]: id}.
//  Streak:   data.winStreak, data.bestWinStreak; recordWinStreak(data, won) -> streak; startSpecialFor(streak).
//  Tour:     data.tour = {best, stops:{[n]:{stars, best, mastery?}}}; recordTour(data, n, score, stars) ->
//            {prevStars, prevBest, newBest, gainedStars, first, chest:[kinds]|null}; tourUnlocked(data); tourNext(data).
//  Settings: data.settings = {colorblind:false, fast:false}.
//  Pass 4:   PROJECTS gets 'rink' (Ice Rink, chapter 11). tourUnlocked = level 42 (TOUR_UNLOCK_LEVEL) won, not the
//            last level.
//  Story:    data.storySeen = {[chapterId]: true}; markStorySeen(data, id); pendingStories(data) -> chapter ids.
//  Pass 5 (English, see SPEC.md "Pass 5"):
//  Combo Book: data.combosSeen = {comboKey: count}; recordCombos(data, combosSeen) -> keys new to the book; combosSeenCount.
//  Souvenirs:  data.souvenirs = {souvenirId: count}; recordTour gives the festival's souvenir the first time a festival
//              stop is won (res.souvenir = {id, item} | null); old saves get souvenirs for festivals already won.
//  Helpers after the town: DECORATIONS, decorState(data), buyDecoration(data, id); FESTIVAL_COST, throwFestival(data)
//              -> {booster} (repeatable, needs a complete town). data.town.decor = [ids], data.town.festivals = count.
//  Outfits:    thresholds re-paced to the pass-5 medal counts; data.outfitsOwned keeps every outfit ever unlocked (old
//              saves keep what the old thresholds gave them).
//  Sanitize:   level records only for real level ids; tour.best = highest stop actually won.
//  Wave 2:     names/pets/birthdays/music – nameFor, petFor, recordRoster, townFolk, birthdayFor, recordBirthday,
//              placeLabel; data.roster (last 60), data.rosterN, data.birthdays (last 40), data.birthdaysTotal,
//              data.settings.music (default true). See SPEC.md "Pass 5 wave 2".
//  Pass 6 (English, see SPEC.md "Pass 6"): medals count only offered tasks (masteryHave, medalsTotal), Tour medals,
//              birthday gift once ever (birthdayGiven), region outfits + outfit tiers (regionProgress), re-priced projects,
//              building upgrades (UPGRADES, upgradeState, buyUpgrade), Bring a buddy (BUDDY_KINDS, spendBuddy), chests every
//              15 stars (old chests kept), festival gift of choice, Rollo's record (recordBestRound), returning friends
//              (returningFriend, recordReturn), fewer repeated names, records for the Town Gazette (recordFeats, gazette).
//  Pass 8 (English, see SPEC.md "Pass 8"): the lists above are history – there are now FOUR boosters (round = +1 Round),
//              chests every 15 stars, the Tour opens after level 19, save() merges other tabs, runs have their own key.
import { LEVELS, CHAPTERS, RARES, tourLevel, TOUR_SOUVENIRS, TOUR_REGIONS, TOUR_REGION_SIZE, TOWNSFOLK, masteryFor, parFor, starTargets as levelStarTargets,
  tourTwistOptions, TOUR_REGION1_LAST, V10_MEDALS } from './levels.js';

export const KEY = 'skyv-v2';
export const HOOD_STARS = { bear: 0, bunny: 6, cat: 15, frog: 30, dino: 45, unicorn: 70 };
export const TOWN_STEPS = [
  { at: 100, id: 'houses', name: 'Houses' },
  { at: 400, id: 'square', name: 'Party Square' },
  { at: 1000, id: 'circus', name: 'Circus Tent' },
  { at: 2000, id: 'fountain', name: 'Fountain' },
  { at: 3200, id: 'carousel', name: 'Carousel' },
];
// Tersklene før versjon 2 av mekanikken; lagring fra den gang beholder steder som alt var låst opp (townMin).
const OLD_TOWN_AT = [25, 75, 150, 300, 500];

export const BOOSTERS = {
  hammer: { name: 'Hammer', desc: 'Remove one figure' },
  plus: { name: '+1 Slide', desc: 'One extra slide this round' },
  shuffle: { name: 'Shuffle', desc: 'Mix up the board (no matches)' },
  // pass 8: eget hjelpemiddel for «én runde til» etter et tap (før: betalt med +1 Slide). Kan ikke brukes midt i spillet.
  round: { name: '+1 Round', desc: 'One more round when you run out' },
};
const has = (o, k) => !!o && (typeof k === 'string' || typeof k === 'number') && Object.hasOwn(o, k);
export const BOOSTER_KINDS = Object.keys(BOOSTERS);
export const PLAY_BOOSTERS = BOOSTER_KINDS.filter(k => k !== 'round');   // knappene på brettet (+1 Round brukes bare etter et tap)
export const CHEST_EVERY = 15;          // pass 6: én kiste per 15 stjerner (før 10 – kister som alt er åpnet, beholdes)
const OLD_CHEST_EVERY = 10;
const BOOSTER_MAX = 99;

export function defaults() {
  return {
    levels: {}, daily: {}, streak: { count: 0, last: null }, people: [0, 0, 0, 0, 0, 0],
    totalRescued: 0, hood: 'bear', muted: false, seenIntro: {},
    boosters: { hammer: 1, plus: 1, shuffle: 1, round: 1 }, chests: 0, streakReward: null, townMin: 0,
    // pass 3
    town: { built: [], spent: 0 }, album: {}, outfit: {}, winStreak: 0, bestWinStreak: 0,
    tour: { best: 0, stops: {} }, settings: { colorblind: false, fast: false, music: true }, storySeen: {},
    // pass 5
    combosSeen: {}, souvenirs: {}, outfitsOwned: [],
    // pass 5 wave 2
    roster: [], rosterN: 0, birthdays: [], birthdaysTotal: 0,
    // pass 6
    chestsOld: 0, bdayKeys: [], records: {},
    // pass 7: spillerens bursdag (bare lokalt), Pip fanget, lucky boards sett
    playerBirthday: null, pip: { caught: 0 }, lucky: {},
    // pass 8: rev teller hver lagring, epoch øker ved «Reset everything» (høyere epoch vinner alltid), medalsV = medaljene er
    // flyttet til pass 8-oppgavene, losses = tap på rad per bane/stopp
    rev: 0, epoch: 0, medalsV: MEDALS_V, losses: {},
  };
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (v !== null && typeof v === 'object' ? d : Number.isFinite(+v) ? +v : d);     // pass 9: objekter ({toString: 1}) kastet før
// ikke-negativt heltall med tak (|0 ville gjort tall over 2^31 til 0 eller negative)
const BIG = 2e9;
const nat = (v, max = BIG) => Math.max(0, Math.min(max, Math.floor(num(v))));
const MEDALS_V = 8;
const TOUR_STOP_MAX = 5000;      // høyere stopp i en lagring er ødelagte data (løkkene over stoppene ville hengt siden)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function sanitize(raw) {
  const d = defaults();
  if (!isObj(raw)) return d;
  if (isObj(raw.levels)) for (const [k, v] of Object.entries(raw.levels)) {
    if (!LEVEL_IDS.has(String(k))) continue;                 // pass 5: bare ekte baner (ingen stjerner på bane 999)
    if (isObj(v)) {
      d.levels[k] = { stars: Math.max(0, Math.min(3, num(v.stars) | 0)), best: Math.max(0, num(v.best)) };
      if (v.encore === true) d.levels[k].encore = true;
      const m = cleanMastery(v.mastery); if (m.length) d.levels[k].mastery = m;
      cleanRound(v, d.levels[k]);
    }
  }
  if (isObj(raw.daily)) for (const [k, v] of Object.entries(raw.daily)) {
    if (isObj(v) && DATE_RE.test(k)) d.daily[k] = { score: Math.max(0, num(v.score)), stars: Math.max(0, Math.min(3, num(v.stars) | 0)), plays: Math.max(1, num(v.plays, 1) | 0), ...(Array.isArray(v.rounds) ? { rounds: v.rounds.slice(0, 20).map(x => num(x)) } : {}) };
  }
  if (isObj(raw.streak)) d.streak = { count: Math.max(0, num(raw.streak.count) | 0), last: typeof raw.streak.last === 'string' ? raw.streak.last : null };
  if (Array.isArray(raw.people)) d.people = d.people.map((_, i) => nat(raw.people[i], 3e8));
  d.totalRescued = Math.max(nat(raw.totalRescued), d.people.reduce((a, b) => a + b, 0));
  if (typeof raw.hood === 'string' && has(HOOD_STARS, raw.hood)) d.hood = raw.hood;
  d.muted = !!raw.muted;
  if (isObj(raw.seenIntro)) for (const k of Object.keys(raw.seenIntro)) d.seenIntro[k] = true;
  if (isObj(raw.boosters)) for (const k of BOOSTER_KINDS) d.boosters[k] = nat(raw.boosters[k], BOOSTER_MAX);
  // pass 8: +1 Round ble et eget hjelpemiddel. Lagring fra før: +1 Slide beholdes urørt, og man får +1 Round på toppen
  if (isObj(raw.boosters) && !has(raw.boosters, 'round')) d.boosters.round = Math.max(1, Math.ceil(d.boosters.plus / 3));
  d.chests = nat(raw.chests, 1e6);
  d.streakReward = typeof raw.streakReward === 'string' ? raw.streakReward : null;
  d.townMin = Math.max(0, Math.min(TOWN_STEPS.length, num(raw.townMin) | 0));
  // eldre lagring (uten hjelpemidler): steder som var låst opp med de gamle tersklene, forsvinner ikke
  if (!isObj(raw.boosters)) d.townMin = Math.max(d.townMin, OLD_TOWN_AT.filter(a => d.totalRescued >= a).length);
  // ---- pass 3
  if (isObj(raw.town) && Array.isArray(raw.town.built)) {
    const built = raw.town.built.filter(id => has(PROJECT_BY_ID, id));
    d.town = { built: [...new Set(built)], spent: nat(raw.town.spent) };
    if (Array.isArray(raw.town.decor)) d.town.decor = [...new Set(raw.town.decor.filter(id => has(DECOR_BY_ID, id)))];
    if (num(raw.town.festivals) > 0) d.town.festivals = Math.min(9999, num(raw.town.festivals) | 0);
    if (isObj(raw.town.upgrades)) for (const [k, v] of Object.entries(raw.town.upgrades)) {
      const t = Math.max(0, Math.min(3, num(v) | 0)); if (t && has(UPGRADES, k) && d.town.built.includes(k)) (d.town.upgrades ||= {})[k] = t;
    }
  } else {
    // migrering: stedene fra den gamle byen (terskler på reddede + townMin) blir bygde prosjekter
    const stage = Math.max(d.townMin, OLD_STEPS_AT.filter(a => d.totalRescued >= a).length);
    const built = TOWN_STEPS.slice(0, stage).map(s => s.id);
    d.town = { built, spent: Math.min(d.totalRescued, built.reduce((a, id) => a + (OLD_PROJECT_COST[id] ?? PROJECT_BY_ID[id].cost), 0)) };
  }
  if (isObj(raw.album)) for (const [k, v] of Object.entries(raw.album)) { const n = nat(v); if (n && RARES.some(x => x.id === k)) d.album[k] = n; }
  if (isObj(raw.outfit)) for (const o of OUTFITS) if (raw.outfit[o.slot] === o.id) d.outfit[o.slot] = o.id;
  d.winStreak = Math.max(0, num(raw.winStreak) | 0);
  d.bestWinStreak = Math.max(d.winStreak, num(raw.bestWinStreak) | 0);
  if (isObj(raw.tour)) {
    // pass 5: best = høyeste stopp som faktisk er vunnet (en håndredigert «best: 5000» uten stopp blir 0)
    d.tour.best = 0;
    if (isObj(raw.tour.stops)) for (const [k, v] of Object.entries(raw.tour.stops)) {
      if (!/^[1-9]\d*$/.test(k) || +k > TOUR_STOP_MAX || !isObj(v)) continue;
      const st = { stars: Math.max(0, Math.min(3, num(v.stars) | 0)), best: Math.max(0, num(v.best)) };
      const m = cleanMastery(v.mastery); if (m.length) st.mastery = m;
      if (v.chest) st.chest = true;
      cleanRound(v, st);
      d.tour.stops[k] = st;
      if (st.stars > 0) d.tour.best = Math.max(d.tour.best, +k);
    }
    if (isObj(raw.tour.choice)) for (const [k, v] of Object.entries(raw.tour.choice)) {
      if (/^[1-9]\d*$/.test(k) && +k <= TOUR_STOP_MAX && typeof v === 'string' && tourTwistOptions(+k).includes(v)) (d.tour.choice ||= {})[k] = v;
    }
  }
  if (isObj(raw.settings)) d.settings = { colorblind: !!raw.settings.colorblind, fast: !!raw.settings.fast, music: raw.settings.music !== false };
  if (isObj(raw.storySeen)) for (const k of Object.keys(raw.storySeen)) if (raw.storySeen[k]) d.storySeen[k] = true;
  // ---- pass 5
  if (isObj(raw.combosSeen)) for (const [k, v] of Object.entries(raw.combosSeen)) { const n = Math.max(0, num(v) | 0); if (n && COMBO_KEYS.has(k)) d.combosSeen[k] = n; }
  if (isObj(raw.souvenirs)) for (const [k, v] of Object.entries(raw.souvenirs)) { const n = Math.max(0, num(v) | 0); if (n && SOUVENIR_IDS.has(k)) d.souvenirs[k] = n; }
  // festivaler som er vunnet før suvenirene fantes, gir suveniren sin (ingenting tas fra eldre lagring)
  for (const [k, st] of Object.entries(d.tour.stops)) {
    if (+k % 5 || !(st.stars > 0)) continue;
    const sv = souvenirOf(+k);
    if (sv && !d.souvenirs[sv.id]) d.souvenirs[sv.id] = 1;
  }
  // antrekk: alt som var låst opp (med tersklene den gang) beholdes; eldre lagring uten outfitsOwned bruker de gamle tersklene
  if (Array.isArray(raw.outfitsOwned)) d.outfitsOwned = [...new Set(raw.outfitsOwned.filter(id => OUTFITS.some(o => o.id === id)))];
  else { const m = rawMedals(d); d.outfitsOwned = OUTFITS.filter(o => m >= (OLD_OUTFIT_MEDALS[o.id] ?? Infinity)).map(o => o.id); }   // alle lagrede id-er, som den gang
  carryMedals(d, raw.medalsV);
  claimOutfits(d);
  // utstyr som ikke (lenger) er låst opp, tas av
  const okOut = new Set(unlockedOutfits(d).map(o => o.id));
  for (const [slot, id] of Object.entries(d.outfit)) if (!okOut.has(id)) delete d.outfit[slot];
  // ---- pass 5 wave 2: navneliste og bursdager
  d.roster = cleanRoster(raw.roster);
  d.rosterN = Math.max(num(raw.rosterN) | 0, d.roster.reduce((a, e) => Math.max(a, e.id | 0), 0));
  d.birthdays = cleanBirthdays(raw.birthdays);
  d.birthdaysTotal = Math.max(num(raw.birthdaysTotal) | 0, d.birthdays.length);
  // ---- pass 6
  // kister: lagring fra før 15-regelen har åpnet `chests` kister etter 10-regelen; de beholdes, og nye kommer per 15
  d.chestsOld = 'chestsOld' in raw ? Math.min(d.chests, nat(raw.chestsOld)) : d.chests;
  if (Array.isArray(raw.bdayKeys)) d.bdayKeys = raw.bdayKeys.filter(k => typeof k === 'string' && k.length < 80).slice(-BDAY_KEYS_MAX);
  if (isObj(raw.records)) d.records = cleanRecords(raw.records);
  // ---- pass 7
  d.playerBirthday = cleanBirthday(raw.playerBirthday);
  if (isObj(raw.pip)) {
    d.pip = { caught: Math.max(0, Math.min(99999, num(raw.pip.caught) | 0)) };
    if (isObj(raw.pip.last)) d.pip.last = { levelId: typeof raw.pip.last.levelId === 'number' || typeof raw.pip.last.levelId === 'string' ? raw.pip.last.levelId : null,
      levelName: typeof raw.pip.last.levelName === 'string' ? raw.pip.last.levelName.slice(0, 60) : '', date: typeof raw.pip.last.date === 'string' ? raw.pip.last.date.slice(0, 10) : '' };
  }
  if (isObj(raw.lucky)) for (const [k, v] of Object.entries(raw.lucky)) { const n = Math.max(0, num(v) | 0); if (n && LUCKY_IDS.includes(k)) d.lucky[k] = Math.min(99999, n); }
  // ---- pass 8
  d.rev = nat(raw.rev, 1e15); d.epoch = nat(raw.epoch, 1e15);
  if (isObj(raw.losses)) for (const [k, v] of Object.entries(raw.losses).slice(0, 200)) { const n = nat(v, 99); if (n && (LEVEL_IDS.has(k) || /^tour-\d{1,4}$/.test(k))) d.losses[k] = n; }
  return d;
}
// Rollos rekord (pass 6): beste vinnerrunde og om 3★-runden (par) er slått
function cleanRound(v, out) {
  const r = num(v.round) | 0; if (r > 0) out.round = Math.min(99, r);
  if (v.beat) out.beat = true;
}
const cleanMastery = m => (Array.isArray(m) ? [...new Set(m.filter(x => typeof x === 'string' && x.length < 32))] : []);

// pass 8: teksten vi selv skrev/leste sist, så save() slipper å tolke lagringen når ingen annen fane har rørt den
let lastRaw = null, lastRev = 0, lastEpoch = 0;
export const CORRUPT_KEY = 'skyv-v2-corrupt';
const keepCorrupt = txt => { try { globalThis.localStorage.setItem(CORRUPT_KEY, txt); } catch (e) { /* full/blokkert */ } };
export function load() {
  let raw = null, txt = null;
  try { txt = globalThis.localStorage?.getItem(KEY) ?? null; } catch (e) { txt = null; }
  try { raw = JSON.parse(txt || 'null'); } catch (e) {
    // uleselig lagring: ta vare på teksten før neste lagring skriver over den
    raw = null; keepCorrupt(txt);
  }
  // pass 9: lesbar JSON som ikke er en lagring (liste, tekst, tall) tas også vare på, og en feil i vaskingen stopper aldri spillet
  if (raw !== null && !isObj(raw)) keepCorrupt(txt);
  let d; try { d = sanitize(raw); } catch (e) { keepCorrupt(txt); d = defaults(); }
  // en hette som ikke (lenger) er låst opp, faller tilbake til bjørn
  if (!unlockedHoods(d).includes(d.hood)) d.hood = 'bear';
  return d;
}

const replaceIn = (data, d) => { if (d === data) return; for (const k of Object.keys(data)) delete data[k]; Object.assign(data, d); };
// Lagrer data. -> true/false. Har en annen fane lagret noe nyere (høyere rev), flettes det inn i `data` på stedet først
// (mergeSaves), så ingen fremgang overskrives. Er alt nullstilt i en annen fane (høyere epoch), tar `data` over det tomme
// spillet i stedet for å vekke de gamle dataene til live.
export function save(data) {
  let ls = null, txt = null;
  try { ls = globalThis.localStorage; txt = ls?.getItem(KEY) ?? null; } catch (e) { return false; }
  if (!ls) return false;
  if (txt && (txt !== lastRaw || lastRev > nat(data.rev, 1e15) || lastEpoch > nat(data.epoch, 1e15))) {
    let raw = null; try { raw = JSON.parse(txt); } catch (e) { raw = null; }
    if (isObj(raw)) {
      const ep = nat(raw.epoch, 1e15), my = nat(data.epoch, 1e15);
      if (ep > my) { replaceIn(data, sanitize(raw)); lastRaw = txt; lastRev = data.rev; lastEpoch = data.epoch; return true; }
      if (ep === my && nat(raw.rev, 1e15) > nat(data.rev, 1e15)) replaceIn(data, mergeSaves(data, raw));
    }
  }
  data.rev = nat(data.rev, 1e15) + 1; data.epoch = nat(data.epoch, 1e15);
  try { const t = JSON.stringify(data); ls.setItem(KEY, t); lastRaw = t; lastRev = data.rev; lastEpoch = data.epoch; return true; } catch (e) { return false; }
}

// Fletter to lagringer til en ny (ingen av dem endres). Høyere epoch vinner helt. Ellers: beste stjerner/poeng/runde per
// bane, unionen av alt som er samlet, og største verdi av tellere (aldri summer). Rene valg (hette, antrekk, innstillinger,
// lyd, bursdag, vri-valg) kommer fra `mine`.
export function mergeSaves(mine, theirs) {
  const a = sanitize(mine), b = sanitize(theirs);
  if (a.epoch !== b.epoch) return a.epoch > b.epoch ? a : b;
  const o = a, mx = (x, y) => Math.max(num(x), num(y));
  const maxMap = (x = {}, y = {}) => { const m = { ...x }; for (const [k, v] of Object.entries(y)) m[k] = mx(m[k], v); return m; };
  const uni = (x = [], y = []) => [...new Set([...x, ...y])];
  const rec = (x, y) => {
    if (!x || !y) return x || y;
    const z = { ...y, ...x, stars: mx(x.stars, y.stars), best: mx(x.best, y.best) };
    const m = uni(x.mastery, y.mastery); if (m.length) z.mastery = m;
    const rs = [x.round, y.round].filter(v => v > 0); if (rs.length) z.round = Math.min(...rs);
    return z;                                   // beat, chest, encore: true fra en av dem følger med
  };
  const recs = (x, y) => { const m = { ...x }; for (const [k, v] of Object.entries(y)) m[k] = rec(m[k], v); return m; };
  o.levels = recs(a.levels, b.levels);
  o.tour = { ...a.tour, best: mx(a.tour.best, b.tour.best), stops: recs(a.tour.stops, b.tour.stops) };
  const ch = { ...b.tour.choice, ...a.tour.choice }; if (Object.keys(ch).length) o.tour.choice = ch;
  for (const [k, v] of Object.entries(b.daily)) {
    const x = o.daily[k]; if (!x) { o.daily[k] = v; continue; }
    const top = x.score >= v.score ? x : v;
    o.daily[k] = { ...top, stars: mx(x.stars, v.stars), plays: mx(x.plays, v.plays) };
  }
  const sa = a.streak, sb = b.streak;
  o.streak = (sa.last ?? '') === (sb.last ?? '') ? { count: mx(sa.count, sb.count), last: sa.last } : (sa.last ?? '') > (sb.last ?? '') ? sa : sb;
  o.streakReward = [a.streakReward, b.streakReward].filter(Boolean).sort().at(-1) ?? null;
  o.people = a.people.map((n, i) => mx(n, b.people[i]));
  o.totalRescued = Math.max(a.totalRescued, b.totalRescued, o.people.reduce((x, y) => x + y, 0));
  for (const k of ['chests', 'chestsOld', 'townMin', 'winStreak', 'bestWinStreak', 'rosterN', 'birthdaysTotal', 'rev']) o[k] = mx(a[k], b[k]);
  for (const k of ['boosters', 'album', 'combosSeen', 'souvenirs', 'lucky', 'losses']) o[k] = maxMap(a[k], b[k]);
  for (const k of ['seenIntro', 'storySeen']) o[k] = { ...b[k], ...a[k] };
  o.town = { ...b.town, ...a.town, built: uni(a.town.built, b.town.built), spent: mx(a.town.spent, b.town.spent) };
  if (a.town.decor || b.town.decor) o.town.decor = uni(a.town.decor, b.town.decor);
  if (a.town.festivals || b.town.festivals) o.town.festivals = mx(a.town.festivals, b.town.festivals);
  if (a.town.upgrades || b.town.upgrades) o.town.upgrades = maxMap(a.town.upgrades, b.town.upgrades);
  o.outfitsOwned = uni(a.outfitsOwned, b.outfitsOwned);
  const key = e => `${e.id}|${e.name}`, R = new Map([...b.roster, ...a.roster].map(e => [key(e), e]));
  for (const e of b.roster) { const x = R.get(key(e)); if ((e.returns | 0) > (x.returns | 0)) R.set(key(e), { ...x, returns: e.returns }); }
  o.roster = [...R.values()].sort((x, y) => x.id - y.id).slice(-ROSTER_MAX);
  o.birthdays = [...new Map([...b.birthdays, ...a.birthdays].map(e => [JSON.stringify(e), e])).values()].sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)).slice(-BIRTHDAYS_MAX);
  o.bdayKeys = uni(b.bdayKeys, a.bdayKeys).slice(-BDAY_KEYS_MAX);
  for (const [k, v] of Object.entries(b.records)) if (!(o.records[k]?.n >= v.n)) o.records[k] = v;
  o.pip = (b.pip.caught | 0) > (a.pip.caught | 0) ? b.pip : a.pip;
  o.playerBirthday = a.playerBirthday ?? b.playerBirthday;
  claimOutfits(o);
  return o;
}

// «Reset everything»: tomt spill med ny epoch (så en gammel fane ikke kan hente dataene tilbake), og alle andre
// `skyv-`-nøkler fjernes (lagret spill, avis, tips, sett-flagg, tema). Lagres med en gang. -> de nye dataene
export function freshReset() {
  const d = defaults();
  let old = 0;
  try { old = nat(JSON.parse(globalThis.localStorage.getItem(KEY))?.epoch, 1e15); } catch (e) { old = 0; }
  d.epoch = Math.max(Date.now(), old + 1);
  try {
    const ls = globalThis.localStorage, keys = [];
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (typeof k === 'string' && k.startsWith('skyv-') && k !== KEY) keys.push(k); }
    for (const k of keys) ls.removeItem(k);
  } catch (e) { /* blokkert lagring */ }
  save(d);
  return d;
}

// ---- et spill som pågår (pass 8): egen nøkkel, aldri i hovedlagringen.
// run = {v, levelId (tall eller 't<n>'), attempt, snap (engine.snapshotGame), round, rounds, goals:[{type,color,have,n}],
//        savedAt, buddy?, boostersSpent?: {kind: antall}, ext?: fri JSON (≤ 8 KB)}
export const RUN_KEY = 'skyv-v2-run';
export const RUN_V = 1, RUN_MAX = 200 * 1024, RUN_EXT_MAX = 8 * 1024;
const runLevelOk = id => (typeof id === 'number' ? LEVEL_IDS.has(String(id)) : typeof id === 'string' && /^t[1-9]\d{0,3}$/.test(id) && +id.slice(1) <= TOUR_STOP_MAX);
const safeJson = (v, max) => { try { const t = JSON.stringify(v); return t && t.length <= max ? JSON.parse(t, (k, x) => (k === '__proto__' ? undefined : x)) : undefined; } catch (e) { return undefined; } };
function cleanRun(run) {
  if (!isObj(run) || !runLevelOk(run.levelId) || !isObj(run.snap)) return null;
  const snap = safeJson(run.snap, RUN_MAX); if (!isObj(snap)) return null;
  const out = { v: RUN_V, levelId: run.levelId, attempt: nat(run.attempt, 1e6), snap, round: Math.max(1, nat(run.round, 999)), rounds: Math.max(1, nat(run.rounds, 999)),
    goals: (Array.isArray(run.goals) ? run.goals : []).filter(g => isObj(g) && typeof g.type === 'string').slice(0, 8)
      .map(g => ({ type: g.type.slice(0, 20), ...(Number.isInteger(g.color) ? { color: g.color } : {}), ...(typeof g.kind === 'string' ? { kind: g.kind.slice(0, 20) } : {}), have: nat(g.have), n: nat(g.n) })),
    savedAt: nat(run.savedAt, 1e15) || Date.now() };
  if (run.buddy != null) { const b = safeJson(run.buddy, 1000); if (b !== undefined) out.buddy = b; }
  if (isObj(run.boostersSpent)) { out.boostersSpent = {}; for (const k of BOOSTER_KINDS) { const n = nat(run.boostersSpent[k], BOOSTER_MAX); if (n) out.boostersSpent[k] = n; } }
  if (isObj(run.ext)) { const x = safeJson(run.ext, RUN_EXT_MAX); if (x) out.ext = x; }
  return out;
}
export function saveRun(data, run) {
  const r = cleanRun(run); if (!r) return false;
  r.epoch = nat(data?.epoch, 1e15);
  try { const t = JSON.stringify(r); if (t.length > RUN_MAX) return false; globalThis.localStorage.setItem(RUN_KEY, t); return true; } catch (e) { return false; }
}
// -> run eller null (ingen, ødelagt, for stor, eller fra før en nullstilling)
export function loadRun(data) {
  try {
    const t = globalThis.localStorage?.getItem(RUN_KEY); if (!t || t.length > RUN_MAX) return null;
    const raw = JSON.parse(t), r = raw?.v === RUN_V ? cleanRun(raw) : null;
    return r && nat(raw.epoch, 1e15) === nat(data?.epoch, 1e15) ? r : null;
  } catch (e) { return null; }
}
export function clearRun() { try { globalThis.localStorage?.removeItem(RUN_KEY); return true; } catch (e) { return false; } }

export function starsTotal(data) {
  let s = 0;
  for (const v of Object.values(data?.levels || {})) s += v.stars | 0;
  return s;
}

export function unlockedHoods(data) {
  const s = starsTotal(data);
  return Object.entries(HOOD_STARS).filter(([, n]) => s >= n).map(([id]) => id);
}

// Gamle kallere: antall av de fem gamle stedene (TOWN_STEPS) som er bygd. Data uten `town` (svært gamle objekter
// som ikke har gått gjennom load) bruker tersklene som før.
export function townStage(data) {
  const built = data?.town?.built;
  if (!Array.isArray(built)) {
    const n = data?.totalRescued | 0;
    return Math.max(data?.townMin | 0, TOWN_STEPS.filter(s => n >= s.at).length);
  }
  return TOWN_STEPS.filter(s => built.includes(s.id)).length;
}

// Neste av de gamle stedene som ikke er bygd: {at, id, name} der `at` = reddede som trengs (brukt + pris).
export function nextTownStep(data) {
  const built = data?.town?.built;
  if (!Array.isArray(built)) return TOWN_STEPS[townStage(data)] || null;
  const s = TOWN_STEPS.find(x => !built.includes(x.id));
  return s ? { ...s, at: (data.town.spent | 0) + PROJECT_BY_ID[s.id].cost } : null;
}

// ---- pass 3: byen med prosjekter (spilleren velger hva som bygges)
// chapter = kapitlet som må være fullført før prosjektet kan bygges (0 = fra start). Kostnad i hjelpere (reddede).
// Pass 6: prisene følger det en typisk spiller har tjent (botene, ≈ 85 % av reddede ved slutten av kapitlet som låser
// opp prosjektet; tidligere 4 650 i alt mot ≈ 8 400 tjent). Bygde prosjekter beholdes uansett pris.
export const PROJECTS = [
  { id: 'houses', name: 'Cosy Houses', cost: 50, chapter: 0, desc: 'Somewhere warm for everyone you rescue.', by: 'Tilly the Builder' },
  { id: 'bakery', name: 'Bakery', cost: 120, chapter: 0, desc: 'Baker Bun’s oven, and the smell of cinnamon.', by: 'Baker Bun' },
  { id: 'square', name: 'Party Square', cost: 150, chapter: 1, desc: 'Bunting by Granny Knit. Dancing by everyone.', by: 'Granny Knit' },
  { id: 'garden', name: 'Flower Garden', cost: 650, chapter: 2, desc: 'Flowers for every festival hat in town.', by: 'Granny Knit' },
  { id: 'circus', name: 'Circus Tent', cost: 900, chapter: 3, desc: 'Ringmaster Rollo’s big top. Mind the cannons.', by: 'Ringmaster Rollo' },
  { id: 'fountain', name: 'Fountain', cost: 300, chapter: 4, desc: 'Splashes away the last sleepy yawns.', by: 'Tilly the Builder' },
  { id: 'carousel', name: 'Carousel', cost: 450, chapter: 5, desc: 'Round and round – even the stubborn ones love it.', by: 'Ringmaster Rollo' },
  { id: 'bandstand', name: 'Bandstand', cost: 500, chapter: 6, desc: 'Built from smashed crates. Comes with trumpets.', by: 'Baker Bun' },
  { id: 'ferris', name: 'Ferris Wheel', cost: 450, chapter: 7, desc: 'The best view in town, as Mayor Puff says.', by: 'Mayor Puff' },
  { id: 'bridge', name: 'Lantern Bridge', cost: 700, chapter: 8, desc: 'Lamplighter Lou lights it every evening.', by: 'Lamplighter Lou' },
  { id: 'balloons', name: 'Balloon Port', cost: 850, chapter: 9, desc: 'Hot-air balloons for the travellers.', by: 'Tilly the Builder' },
  { id: 'stage', name: 'Festival Stage', cost: 750, chapter: 10, desc: 'Where the big festival happens. Bring a cushion.', by: 'Mayor Puff' },
  // pass 4: kapittel 11 «Snow Day»
  { id: 'rink', name: 'Ice Rink', cost: 600, chapter: 11, desc: 'A frozen meadow, woolly hats and hot cocoa at the edge.', by: 'Tilly the Builder' },
];
const PROJECT_BY_ID = Object.fromEntries(PROJECTS.map(p => [p.id, p]));
// prisene da de fem gamle stedene ble bygd (migrering av lagring uten `town` bruker dem)
const OLD_PROJECT_COST = { houses: 50, square: 150, circus: 250, fountain: 300, carousel: 350 };
// gamle terskler for TOWN_STEPS (brukes bare til migrering av lagring uten `town`)
const OLD_STEPS_AT = TOWN_STEPS.map(s => s.at);
const AVAILABLE_MAX = 3;

export function chapterDone(data, chapterId) {
  const ls = LEVELS.filter(l => l.chapter === chapterId);
  return ls.length > 0 && ls.every(l => (data?.levels?.[l.id]?.stars | 0) > 0);
}
const projectUnlocked = (data, p) => !p.chapter || chapterDone(data, p.chapter);

export function townState(data) {
  const town = data?.town && Array.isArray(data.town.built) ? data.town : { built: [], spent: 0 };
  const spent = town.spent | 0, helpers = Math.max(0, (data?.totalRescued | 0) - spent);
  const built = PROJECTS.filter(p => town.built.includes(p.id)).map(p => p.id);
  const open = PROJECTS.filter(p => !built.includes(p.id) && projectUnlocked(data, p));
  const available = open.slice(0, AVAILABLE_MAX).map(p => ({ ...p }));
  const locked = PROJECTS.filter(p => !built.includes(p.id) && !projectUnlocked(data, p)).map(p => ({ ...p, locked: true }));
  // next: det billigste man kan velge nå (ellers det neste som låses opp av et kapittel)
  const next = available.length ? available.reduce((a, p) => (p.cost < a.cost ? p : a)) : locked[0] || null;
  return { helpers, spent, built, available, locked, next, canBuild: available.filter(p => helpers >= p.cost).map(p => p.id), done: built.length === PROJECTS.length };
}

// Bygg et prosjekt som er tilgjengelig og som man har hjelpere nok til. -> true/false
export function build(data, id) {
  const st = townState(data);
  const p = st.available.find(x => x.id === id);
  if (!p || st.helpers < p.cost) return false;
  if (!data.town || !Array.isArray(data.town.built)) data.town = { built: st.built.slice(), spent: st.spent };
  data.town.built.push(id);
  data.town.spent = (data.town.spent | 0) + p.cost;
  return true;
}

// Historier: kapitler som er fullført, men der historien ikke er vist ennå
export function pendingStories(data) {
  return CHAPTERS.filter(c => c.story?.length && chapterDone(data, c.id) && !data?.storySeen?.[c.id]).map(c => c.id);
}
export function markStorySeen(data, chapterId) { (data.storySeen ||= {})[chapterId] = true; }

// ---- album (sjeldne figurer)
export function addRares(data, ids) {
  const fresh = [];
  if (!Array.isArray(ids)) return fresh;
  const A = data.album && typeof data.album === 'object' ? data.album : (data.album = {});
  for (const id of ids) {
    if (typeof id !== 'string') continue;
    if (!(A[id] | 0) && !fresh.includes(id)) fresh.push(id);
    A[id] = (A[id] | 0) + 1;
  }
  return fresh;
}
export function albumCount(data) { return Object.values(data?.album || {}).filter(n => (n | 0) > 0).length; }

// ---- mestring, medaljer og antrekk
// Antrekk (utover hettene) låses opp av medaljer; ett per `slot`, flere slots kan brukes samtidig (data.outfit).
// Pass 5: medaljer finnes fra bane 4 (3 per bane, 135 i alt på bane 4–48) og ingen er gratis lenger, så tersklene
// er spredt over hele reisen: det første antrekket kommer med de første medaljene, det siste mot slutten av kapittel 11.
export const OUTFITS = [
  { id: 'scarf', name: 'Cosy Scarf', slot: 'neck', medals: 2 },
  { id: 'sunglasses', name: 'Sunglasses', slot: 'eyes', medals: 8 },
  { id: 'badge', name: 'Star Badge', slot: 'chest', medals: 18 },
  { id: 'partyhat', name: 'Party Hat', slot: 'head', medals: 32 },
  { id: 'cape', name: 'Hero Cape', slot: 'back', medals: 50 },
  { id: 'sneakers', name: 'Gold Sneakers', slot: 'feet', medals: 72 },
  // pass 6: nivåer over den gamle toppen (72), og ett antrekk per Tour-region (2★ på alle 10 stoppene i regionen)
  { id: 'bowtie', name: 'Fancy Bow Tie', slot: 'neck', medals: 95 },
  { id: 'crown', name: 'Little Crown', slot: 'head', medals: 120 },
  { id: 'rainbowcape', name: 'Rainbow Cape', slot: 'back', medals: 150 },
  { id: 'sailorcap', name: 'Sailor Cap', slot: 'head', region: 'seaside', medals: Infinity },
  { id: 'applebasket', name: 'Apple Basket', slot: 'hand', region: 'orchard', medals: Infinity },
  { id: 'rope', name: 'Climbing Rope', slot: 'back', region: 'mountains', medals: Infinity },
  { id: 'lantern', name: 'Pocket Lantern', slot: 'hand', region: 'oldtown', medals: Infinity },
  { id: 'earmuffs', name: 'Earmuffs', slot: 'head', region: 'frost', medals: Infinity },
  { id: 'sunhat', name: 'Sun Hat', slot: 'head', region: 'meadows', medals: Infinity },
];
// -> {id, name, outfit, have (stopp med 2★+ i beste runde rundt), need: 10, done, stops:[n…] (første runde)}
export const REGION_OUTFIT_STARS = 2;
export function regionProgress(data, regionId) {
  const i = TOUR_REGIONS.findIndex(R => R.id === regionId);
  const o = OUTFITS.find(x => x.region === regionId) ?? null;
  if (i < 0) return { id: regionId, name: '', outfit: o?.id ?? null, have: 0, need: TOUR_REGION_SIZE, done: false, stops: [] };
  const stops = data?.tour?.stops || {}, laps = Math.max(1, Math.ceil(((data?.tour?.best | 0) + 1) / (TOUR_REGION_SIZE * TOUR_REGIONS.length)));
  let have = 0;
  for (let lap = 0; lap < laps; lap++) {
    const first = (lap * TOUR_REGIONS.length + i) * TOUR_REGION_SIZE + 1;
    let h = 0; for (let n = first; n < first + TOUR_REGION_SIZE; n++) if ((stops[n]?.stars | 0) >= REGION_OUTFIT_STARS) h++;
    have = Math.max(have, h);
  }
  const first = i * TOUR_REGION_SIZE + 1;
  return { id: regionId, name: TOUR_REGIONS[i].name, outfit: o?.id ?? null, have, need: TOUR_REGION_SIZE, done: have >= TOUR_REGION_SIZE,
    stops: Array.from({ length: TOUR_REGION_SIZE }, (_, k) => first + k) };
}
const OLD_OUTFIT_MEDALS = { scarf: 3, sunglasses: 9, badge: 18, partyhat: 30, cape: 45, sneakers: 64 };
const tourStopOf = levelId => { const m = /^tour-(\d+)$/.exec(String(levelId)); return m ? +m[1] : 0; };
export function recordMastery(data, levelId, ids) {
  if (!Array.isArray(ids) || !ids.length) return [];
  const n = tourStopOf(levelId);
  let rec;
  if (n) { const T = data.tour || (data.tour = { best: 0, stops: {} }); T.stops ||= {}; rec = T.stops[n] || (T.stops[n] = { stars: 0, best: 0 }); }
  else rec = data.levels[levelId] || (data.levels[levelId] = { stars: 0, best: 0 });
  const had = Array.isArray(rec.mastery) ? rec.mastery : [];
  const fresh = [...new Set(ids.filter(id => typeof id === 'string' && !had.includes(id)))];
  if (fresh.length) rec.mastery = [...had, ...fresh];
  // antrekk som låses opp nå, huskes for alltid (data.outfitsOwned)
  claimOutfits(data);
  return fresh;
}
// Legger nye antrekk (medaljer eller region) i data.outfitsOwned. -> id-ene som er nye
export function claimOutfits(data) {
  const own = Array.isArray(data.outfitsOwned) ? data.outfitsOwned : (data.outfitsOwned = []);
  const m = medalsTotal(data), fresh = [];
  for (const o of OUTFITS) {
    if (own.includes(o.id)) continue;
    if (o.region ? regionProgress(data, o.region).done : m >= o.medals) { own.push(o.id); fresh.push(o.id); }
  }
  return fresh;
}
// Pass 6: bare medaljer for oppgaver banen (eller Tour-stoppet) fortsatt tilbyr, teller (gamle id-er står i lagringen,
// og antrekk som alt er låst opp, beholdes i outfitsOwned).
const TASK_IDS = new Map();
function offeredIds(levelId) {
  const k = String(levelId);
  if (!TASK_IDS.has(k)) {
    let lv = null;
    try { const t = tourStopOf(k); lv = t ? tourLevel(t) : LEVELS.find(l => String(l.id) === k) ?? null; } catch (e) { lv = null; }
    TASK_IDS.set(k, new Set(lv ? masteryFor(lv).map(t => t.id) : []));
  }
  return TASK_IDS.get(k);
}
// -> medalje-id-ene spilleren har for banen/stoppet som banen fortsatt tilbyr (i lagret rekkefølge)
export function masteryHave(data, levelId) {
  const n = tourStopOf(levelId);
  const rec = n ? data?.tour?.stops?.[n] : data?.levels?.[levelId];
  const ok = offeredIds(n ? `tour-${n}` : levelId);
  return (Array.isArray(rec?.mastery) ? rec.mastery : []).filter(id => ok.has(id));
}
// Pass 8: noen oppgaver ble byttet ut (færre «Win without Undo»). En medalje tatt på en oppgave som er borte, gir i stedet
// medaljen på plassen den nye oppgaven overtok – så ingen mister en medalje. V10_MEDALS = oppgavene før pass 8; for stopp uten
// oppføring er det de lagrede id-ene selv. Kjøres én gang per lagring (data.medalsV).
function carryMedals(d, from) {
  if (from === MEDALS_V) return;
  const one = (key, rec) => {
    const M = Array.isArray(rec?.mastery) ? rec.mastery : []; if (!M.length) return;
    const O = V10_MEDALS[key] ?? M.slice(0, 3), W = [...offeredIds(key)]; if (!W.length) return;
    const gone = O.filter(id => !W.includes(id)), slots = W.filter(id => !O.includes(id));
    const add = gone.map((id, i) => (M.includes(id) ? slots[i] : null)).filter(id => id && !M.includes(id));
    if (add.length) rec.mastery = [...M, ...add];
  };
  for (const [k, v] of Object.entries(d.levels)) one(k, v);
  for (const [k, v] of Object.entries(d.tour.stops)) one(`tour-${k}`, v);
}
// alle lagrede medalje-id-er (også de banen ikke tilbyr lenger) – bare til migrering av antrekk fra gamle terskler
function rawMedals(data) {
  let n = 0;
  for (const v of [...Object.values(data?.levels || {}), ...Object.values(data?.tour?.stops || {})]) n += Array.isArray(v?.mastery) ? v.mastery.length : 0;
  return n;
}
export function medalsTotal(data) {
  let n = 0;
  for (const k of Object.keys(data?.levels || {})) n += masteryHave(data, k).length;
  for (const k of Object.keys(data?.tour?.stops || {})) n += masteryHave(data, `tour-${k}`).length;
  return n;
}
export function unlockedOutfits(data) {
  const m = medalsTotal(data), owned = Array.isArray(data?.outfitsOwned) ? data.outfitsOwned : [];
  return OUTFITS.filter(o => (o.region ? regionProgress(data, o.region).done : m >= o.medals) || owned.includes(o.id));
}
// Ta på (on=true) eller av et antrekk. -> true hvis endret
export function equipOutfit(data, id, on = true) {
  const o = OUTFITS.find(x => x.id === id);
  if (!o) return false;
  const of = data.outfit && typeof data.outfit === 'object' ? data.outfit : (data.outfit = {});
  if (!on) { if (of[o.slot] !== id) return false; delete of[o.slot]; return true; }
  if (!unlockedOutfits(data).some(x => x.id === id) || of[o.slot] === id) return false;
  of[o.slot] = id;
  return true;
}

// ---- vinnerrekke (baner og Tour; dagens brett teller ikke – kalleren hopper over det)
export const STREAK_SPECIALS = [[8, 'conductor'], [5, 'acrobat'], [3, 'bearer']];
export function recordWinStreak(data, won) {
  data.winStreak = won ? (data.winStreak | 0) + 1 : 0;
  data.bestWinStreak = Math.max(data.bestWinStreak | 0, data.winStreak);
  return data.winStreak;
}
// Pass 8: et tap senker rekka ett trinn (8+ → 5, 5–7 → 3, ellers 0) i stedet for å nulle den. -> den nye rekka
export function stepDownStreak(data) {
  const s = data.winStreak | 0;
  data.winStreak = s >= 8 ? 5 : s >= 5 ? 3 : 0;
  return data.winStreak;
}
// level (pass 6): ingen forhånds-spesial på leksjonsbaner (`noStreakBonus`) eller der den ikke gis (noSpecials, opplæring);
// pass 8: baner som bare har lært bort noen spesialer (`level.specials`), gir den beste av dem
export function startSpecialFor(streak, level) {
  if (level && typeof level === 'object' && (level.noStreakBonus || level.noSpecials || level.tutorial || level.daily)) return null;
  const s = streak | 0;
  for (const [n, kind] of STREAK_SPECIALS) if (s >= n && !(Array.isArray(level?.specials) && !level.specials.includes(kind))) return kind;
  return null;
}

// ---- The Tour
// Pass 8: Touren åpner etter kapittel 5 (bane 19). Den første regionen (stopp 1–10) bruker bare det spilleren har møtt til da;
// resten av reisen åpner etter bane 42 som før. Har man alt vunnet et stopp lenger ute, er alt åpent.
export const TOUR_UNLOCK_LEVEL = 19;
export const TOUR_FULL_LEVEL = 42;
export function tourUnlocked(data) {
  return (data?.levels?.[TOUR_UNLOCK_LEVEL]?.stars | 0) > 0 || (data?.levels?.[TOUR_FULL_LEVEL]?.stars | 0) > 0 || (data?.tour?.best | 0) > 0;
}
const tourFull = data => (data?.levels?.[TOUR_FULL_LEVEL]?.stars | 0) > 0 || (data?.tour?.best | 0) > TOUR_REGION1_LAST;
export function tourNext(data) { return (data?.tour?.best | 0) + 1; }
export function isTourStopUnlocked(data, n) { return tourUnlocked(data) && n >= 1 && n <= tourNext(data) && (n <= TOUR_REGION1_LAST || tourFull(data)); }
// Venter neste stopp på hovedbanene? -> {n, level, text} | null (UI viser teksten i stedet for spill-knappen)
export function tourGate(data) {
  const n = tourNext(data);
  if (!tourUnlocked(data)) return { n, level: TOUR_UNLOCK_LEVEL, text: `Clear level ${TOUR_UNLOCK_LEVEL} to set off on the Tour.` };
  return isTourStopUnlocked(data, n) ? null : { n, level: TOUR_FULL_LEVEL, text: `The road past the seaside opens when you clear level ${TOUR_FULL_LEVEL}.` };
}
// Velg vei (pass 8): to vrier å velge mellom på et vanlig stopp -> [idA, idB] (A = stoppets egen); null på stopp 1 og festivaler.
// Navn og tekst: levels.TOUR_TWISTS[id].
export function tourChoice(data, n) { const o = tourTwistOptions(n); return o.length === 2 ? o : null; }
export function tourTwistFor(data, n) { const o = tourTwistOptions(n), c = data?.tour?.choice?.[n]; return o.includes(c) ? c : o[0] ?? null; }
export function setTourChoice(data, n, id) {
  const o = tourTwistOptions(n); if (!o.includes(id)) return false;
  const T = data.tour && typeof data.tour === 'object' ? data.tour : (data.tour = { best: 0, stops: {} });
  if (id === o[0]) { if (T.choice) delete T.choice[n]; } else (T.choice ||= {})[n] = id;
  return true;
}
// Stoppet slik spilleren har valgt det. Bruk denne (ikke tourLevel(n) direkte) når et stopp skal vises eller spilles.
export function tourLevelFor(data, n) { return tourLevel(n, { twist: tourTwistFor(data, n) }); }

export function recordTour(data, n, score, stars) {
  n = n | 0;
  const T = data.tour && typeof data.tour === 'object' ? data.tour : (data.tour = { best: 0, stops: {} });
  T.stops ||= {};
  const cur = T.stops[n] || { stars: 0, best: 0 };
  const won = (stars | 0) > 0;
  const res = { prevStars: cur.stars | 0, prevBest: cur.best | 0, newBest: won && score > (cur.best | 0), gainedStars: Math.max(0, (stars | 0) - (cur.stars | 0)), first: won && !(cur.stars > 0), chest: null, souvenir: null };
  T.stops[n] = { ...cur, stars: Math.max(cur.stars | 0, stars | 0), best: won ? Math.max(cur.best | 0, score) : cur.best | 0 };
  if (won) T.best = Math.max(T.best | 0, n);
  noteLoss(data, `tour-${n}`, won);
  // pass 6: regionantrekk (2★ på alle stoppene i regionen) – res.outfits = nye antrekk-id-er
  res.outfits = (stars | 0) >= REGION_OUTFIT_STARS ? claimOutfits(data) : [];
  // festivalstopp (hvert 5.): en kiste første gang det vinnes
  if (won && n % 5 === 0 && !cur.chest) {
    T.stops[n].chest = true;
    res.chest = chestItems(n / 5);
    for (const k of res.chest) addBooster(data, k, 1);
  }
  // pass 5: festivalens suvenir første gang festivalen vinnes (samme festival i en senere runde: én til i samlingen)
  if (won && n % 5 === 0 && !(cur.stars > 0)) {
    const sv = souvenirOf(n);
    if (sv) { const S = data.souvenirs && typeof data.souvenirs === 'object' ? data.souvenirs : (data.souvenirs = {}); res.souvenir = { ...sv, isNew: !(S[sv.id] | 0) }; S[sv.id] = (S[sv.id] | 0) + 1; }
  }
  return res;
}

export function isLevelUnlocked(data, levels, id) {
  const i = levels.findIndex(l => l.id === id);
  if (i <= 0) return i === 0;
  return (data.levels[levels[i - 1].id]?.stars | 0) > 0;
}

export function nextLevelId(data, levels) {
  for (const l of levels) if (!((data.levels[l.id]?.stars | 0) > 0)) return l.id;
  return levels.length ? levels[levels.length - 1].id : null;
}

export function recordLevel(data, levelId, score, stars) {
  const cur = data.levels[levelId] || { stars: 0, best: 0 };
  // rekorden teller bare vunne forsøk (et tapt spill med mange poeng skal ikke stå som «Din beste»)
  const won = (stars | 0) > 0;
  const res = { prevStars: cur.stars, prevBest: cur.best, newBest: won && score > cur.best, gainedStars: Math.max(0, stars - cur.stars) };
  // pass 6: resten av oppføringen (medaljer, rekordrunde) beholdes – før forsvant medaljene ved omspill
  data.levels[levelId] = { ...cur, stars: Math.max(cur.stars, stars | 0), best: won ? Math.max(cur.best, score) : cur.best };
  noteLoss(data, levelId, won);
  return res;
}

// ---- tap på rad (pass 8): telles av recordLevel/recordTour. Etter HELP_AFTER tap på samme bane får man låne en Lifter gratis:
// engine.newGame(level, {startSpecial: {kind, help: true}}). Aldri på opplæringsbaner (1–3). En seier nullstiller.
export const HELP_AFTER = 3;
const lossKey = id => (/^t\d+$/.test(String(id)) ? `tour-${String(id).slice(1)}` : String(id));
function noteLoss(data, levelId, won) {
  const L = isObj(data.losses) ? data.losses : (data.losses = {}), k = lossKey(levelId);
  if (won) delete L[k]; else L[k] = Math.min(99, (L[k] | 0) + 1);
}
export function helpFor(data, levelId) {
  const k = lossKey(levelId), n = tourStopOf(k);
  if ((data?.losses?.[k] | 0) < HELP_AFTER) return null;
  if (!n) { const lv = LEVELS.find(l => String(l.id) === k); if (!lv || lv.noSpecials || lv.tutorial || (Array.isArray(lv.specials) && !lv.specials.includes('bearer'))) return null; }
  return 'bearer';
}

// ---- stjernemål og Encore (pass 8)
export const starTargets = level => levelStarTargets(level);
// Encore: banen med ett skyv mindre per runde (engine.encoreLevel). ENCORE_NO = baner den
// gode boten taper minst annenhver gang slik (24 forsøk), og 26, der den menneskelige bare vinner 4–8 %.
// Målt med 100 menneske- og 48 gode spill: 28 (19 %), 29 (15 %) og 37 (24 %, god 63 %) er også ute. Resten: ≥ 38 % / ≥ 75 %.
export const ENCORE_NO = new Set([7, 19, 21, 26, 28, 29, 30, 36, 37]);
export function encoreOk(level) {
  return !!level && !level.daily && !level.tour && !level.encore && !level.tutorial && LEVEL_IDS.has(String(level.id)) && (level.moves | 0) >= 3 && !ENCORE_NO.has(level.id);
}
const levelById = id => LEVELS.find(l => String(l.id) === String(id)) ?? null;
// -> {unlocked: 3 stjerner og encoreOk, done: vunnet (gullramme)}
export function encoreState(data, levelId) {
  const rec = data?.levels?.[levelId];
  return { unlocked: (rec?.stars | 0) >= 3 && encoreOk(levelById(levelId)), done: !!rec?.encore };
}
// Kall bare når Encore-banen er VUNNET (ikke recordLevel). -> true første gang
export function recordEncore(data, levelId) {
  if (!encoreOk(levelById(levelId))) return false;
  const rec = data.levels[levelId] || (data.levels[levelId] = { stars: 0, best: 0 });
  if (rec.encore) return false;
  rec.encore = true; return true;
}

export function todayStr(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dayBefore(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return todayStr(new Date(y, m - 1, d - 1));
}

export function recordDaily(data, date, score, stars, rounds) {
  const cur = data.daily[date];
  const first = !cur;
  const prevBest = cur ? cur.score : 0;
  const better = !cur || score > cur.score;
  data.daily[date] = {
    score: Math.max(prevBest, score), stars: Math.max(cur?.stars | 0, stars | 0), plays: (cur?.plays | 0) + 1,
    ...(better && Array.isArray(rounds) ? { rounds: rounds.slice() } : cur?.rounds ? { rounds: cur.rounds } : {}),
  };
  // rekke: dager på rad med dagens brett spilt
  if (data.streak.last !== date) {
    data.streak.count = data.streak.last === dayBefore(date) ? data.streak.count + 1 : 1;
    data.streak.last = date;
  }
  // belønning for rekke: fra dag 2 på rad, én gang per dag (hver 7. dag: ett av hvert)
  let reward = [];
  if (data.streak.count >= 2 && data.streakReward !== date) {
    data.streakReward = date;
    const n = data.streak.count;
    reward = n % 7 === 0 ? BOOSTER_KINDS.slice() : [BOOSTER_KINDS[n % BOOSTER_KINDS.length]];
    for (const k of reward) addBooster(data, k, 1);
  }
  // hold lagringen liten: bare de siste 60 dagene
  const keys = Object.keys(data.daily).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete data.daily[k];
  return { first, prevBest, newBest: !first && score > prevBest, streak: data.streak.count, reward };
}

// ---- hjelpemidler
export function addBooster(data, kind, n = 1) {
  if (!data.boosters) data.boosters = { hammer: 0, plus: 0, shuffle: 0, round: 0 };
  if (!has(BOOSTERS, kind)) return;
  data.boosters[kind] = Math.max(0, Math.min(BOOSTER_MAX, (data.boosters[kind] | 0) + n));
}
export function useBooster(data, kind) {
  if (!data.boosters || !((data.boosters[kind] | 0) > 0)) return false;
  data.boosters[kind]--;
  return true;
}
// Pass 8: «One more round» etter et tap koster ett +1 Round; har man ingen, kan et hvilket som helst annet hjelpemiddel betale.
// roundPayers(data) -> typene som kan betale nå (['round'] når man har en); payRound(data, kind?) -> typen som ble brukt | null.
export function roundPayers(data) {
  const B = data?.boosters ?? {};
  return (B.round | 0) > 0 ? ['round'] : BOOSTER_KINDS.filter(k => (B[k] | 0) > 0);
}
export function payRound(data, kind) {
  const ks = roundPayers(data), k = ks.includes('round') ? 'round' : ks.includes(kind) ? kind : null;
  return k && useBooster(data, k) ? k : null;
}
// pass 6: kister åpnet etter 10-regelen (chestsOld) beholdes; deretter én per 15 stjerner over det de dekket
export function chestsEarned(data) {
  const old = Math.max(0, data?.chestsOld | 0), s = starsTotal(data);
  return old + Math.floor(Math.max(0, s - old * OLD_CHEST_EVERY) / CHEST_EVERY);
}
// stjerner som trengs til neste kiste (for UI): {at, left}
export function nextChestAt(data) {
  const old = Math.max(0, data?.chestsOld | 0), base = old * OLD_CHEST_EVERY, s = starsTotal(data);
  const at = base + (Math.floor(Math.max(0, s - base) / CHEST_EVERY) + 1) * CHEST_EVERY;
  return { at, left: at - s };
}
// pass 7: én sannhet for kistenes stjernegrense (resultat, kart, hjem): kiste nr. k åpnes ved så mange stjerner.
// Kister åpnet etter 10-regelen (chestsOld) lå på 10, 20 …; deretter hver 15. stjerne over det. -> antall stjerner
export function chestStarsAt(data, k) {
  const old = Math.max(0, data?.chestsOld | 0); k = Math.max(1, k | 0);
  return k <= old ? k * OLD_CHEST_EVERY : old * OLD_CHEST_EVERY + (k - old) * CHEST_EVERY;
}
// pass 8: fire typer i rotasjonen (+1 Round er med); hver tredje kiste har fortsatt ett ekstra
export function chestItems(k) {
  const rot = [['hammer', 'shuffle'], ['plus', 'round'], ['shuffle', 'hammer'], ['round', 'plus']][(k - 1) % 4];
  return k % 3 === 0 ? [...rot, k % 2 ? 'plus' : 'round'] : rot;
}
export function claimChests(data) {
  const out = [];
  const earned = chestsEarned(data);
  while ((data.chests | 0) < earned) {
    data.chests = (data.chests | 0) + 1;
    const items = chestItems(data.chests);
    for (const k of items) addBooster(data, k, 1);
    out.push({ k: data.chests, items, at: chestStarsAt(data, data.chests) });
  }
  return out;
}

export function addRescued(data, removedByColor) {
  let added = 0;                                  // legges til det gamle totalen, som aldri krymper (pass 8)
  if (Array.isArray(removedByColor)) removedByColor.forEach((n, i) => {
    if (i < data.people.length) { const k = Math.max(0, n | 0); data.people[i] += k; added += k; }
  });
  data.totalRescued = Math.max((data.totalRescued || 0) + added, data.people.reduce((a, b) => a + b, 0));
  return data.totalRescued;
}

// ---------------------------------------------------------------- pass 5: Combo Book, suvenirer, pynt og festival
const LEVEL_IDS = new Set(LEVELS.map(l => String(l.id)));
// superkomboene (samme nøkler som engine.COMBOS; listet her så store ikke trenger motoren)
export const COMBO_BOOK = ['bearer+bearer', 'acrobat+acrobat', 'acrobat+bearer', 'bearer+circus', 'acrobat+circus', 'circus+circus',
  'bearer+conductor', 'acrobat+conductor', 'circus+conductor', 'conductor+conductor',
  // pass 7: Postmannens komboer (engine.COMBOS har navn og desc)
  'bearer+postman', 'acrobat+postman', 'circus+postman', 'postman+postman', 'conductor+postman'];
export const COMBO_NAMES = { 'bearer+bearer': 'Triple Lift', 'acrobat+acrobat': 'Triple Flip', 'acrobat+bearer': 'Star Cross', 'bearer+circus': 'Cannon Parade',
  'acrobat+circus': 'Flying Trapeze', 'circus+circus': 'Big Bang', 'bearer+conductor': 'Lifter Choir', 'acrobat+conductor': 'Acrobat Orchestra',
  'circus+conductor': 'Circus Orchestra', 'conductor+conductor': 'The Whole Town Dances', 'bearer+postman': 'Parcel Lift', 'acrobat+postman': 'Airmail',
  'circus+postman': 'Big Top Delivery', 'postman+postman': 'Double Delivery', 'conductor+postman': 'Post Office Rush' };
const COMBO_KEYS = new Set(COMBO_BOOK);
// combosSeen = state.stats.combosSeen ({key: antall} fra spillet). -> nøkler som er nye i boka
export function recordCombos(data, combosSeen) {
  const fresh = [];
  if (!combosSeen || typeof combosSeen !== 'object') return fresh;
  const B = data.combosSeen && typeof data.combosSeen === 'object' ? data.combosSeen : (data.combosSeen = {});
  for (const [k, v] of Object.entries(combosSeen)) {
    const n = Math.max(0, v | 0); if (!n || !COMBO_KEYS.has(k)) continue;
    if (!(B[k] | 0)) fresh.push(k);
    B[k] = (B[k] | 0) + n;
  }
  return fresh;
}
export function combosSeenCount(data) { return COMBO_BOOK.filter(k => (data?.combosSeen?.[k] | 0) > 0).length; }

// Pass 8: «combo of the chapter» – én oppskrift som mangler i boka og kan dannes i kapitlet (på banen, når den er gitt).
// Den første i bokas rekkefølge, så den står til den er funnet. chapterId = kapittel eller 'tour'. -> {key, a, b, name} | null
export function wantedCombo(data, chapterId, level = null) {
  const ls = level ? [level] : chapterId === 'tour' ? [{ postman: true }] : LEVELS.filter(l => l.chapter === +chapterId);
  const kinds = new Set();
  for (const l of ls) if (!l.noSpecials) for (const k of l.specials ?? ['bearer', 'acrobat', 'conductor', 'circus', ...(l.postman ? ['postman'] : [])]) kinds.add(k);
  for (const key of COMBO_BOOK) {
    const [a, b] = key.split('+');
    if ((data?.combosSeen?.[key] | 0) > 0 || !kinds.has(a) || !kinds.has(b)) continue;
    return { key, a, b, name: COMBO_NAMES[key] };
  }
  return null;
}

const SOUVENIR_IDS = new Set(TOUR_SOUVENIRS.map(s => s.id));
function souvenirOf(n) { try { const sv = tourLevel(n).souvenir; return sv ? { id: sv.id, item: sv.item } : null; } catch (e) { return null; } }
export function souvenirCount(data) { return Object.values(data?.souvenirs || {}).filter(n => (n | 0) > 0).length; }

// Pynt for byen når alle prosjektene er bygd (pass 8: `early` alt etter DECOR_EARLY_BUILT bygg): hver kan kjøpes én gang (hjelpere), og vises i byen (wave 2).
export const DECORATIONS = [
  { id: 'lamps', name: 'Street Lamps', cost: 200, early: true, desc: 'Lamplighter Lou finally has enough to light.' },
  { id: 'benches', name: 'Benches', cost: 150, early: true, desc: 'For sitting, gossiping and feeding the ducks.' },
  { id: 'flowerbeds', name: 'Flowerbeds', cost: 400, desc: 'Granny Knit approves of the tulips.' },
  { id: 'bunting', name: 'Bunting', cost: 400, desc: 'Every street, every colour, every day.' },
  { id: 'paint', name: 'Fresh Paint', cost: 500, desc: 'Every house in a brand-new colour.' },
  { id: 'statue', name: 'Hero Statue', cost: 600, desc: 'It looks a bit like you. Wearing a hood.' },
  { id: 'pond', name: 'Duck Pond', cost: 700, desc: 'Ducks not included. (Ducks arrive anyway.)' },
  { id: 'clock', name: 'Town Clock', cost: 800, desc: 'Always five minutes late, like Baker Bun.' },
  { id: 'fireworks', name: 'Firework Tower', cost: 1000, desc: 'Sparkles every evening. The ducks have filed a complaint.' },
  { id: 'treehouse', name: 'Treehouse', cost: 1200, desc: 'The best hiding place in town.' },
];
const DECOR_BY_ID = Object.fromEntries(DECORATIONS.map(d => [d.id, d]));
export const DECOR_EARLY_BUILT = 3;
// pass 8: `openEarly` = de tidlige kan kjøpes; hver i `available` har `open` (kan kjøpes nå hvis man har råd)
// -> {open: byen er ferdig (pynt og festival kan kjøpes), helpers, owned:[ids], available:[{…, canBuy}], festivals, festivalCost}
export function decorState(data) {
  const ts = townState(data), owned = Array.isArray(data?.town?.decor) ? data.town.decor.filter(id => has(DECOR_BY_ID, id)) : [];
  const openEarly = !!ts.done || ts.built.length >= DECOR_EARLY_BUILT, isOpen = d => !!ts.done || (!!d.early && openEarly);
  return { open: !!ts.done, openEarly, helpers: ts.helpers, owned, festivals: data?.town?.festivals | 0, festivalCost: FESTIVAL_COST,
    available: DECORATIONS.filter(d => !owned.includes(d.id)).map(d => ({ ...d, open: isOpen(d), canBuy: isOpen(d) && ts.helpers >= d.cost })) };
}
export function buyDecoration(data, id) {
  const st = decorState(data), d = st.available.find(x => x.id === id);
  if (!d || !d.open || st.owned.includes(id) || st.helpers < d.cost) return false;
  data.town.decor = [...st.owned, id];
  data.town.spent = (data.town.spent | 0) + d.cost;
  return true;
}
// «Throw a festival»: koster hjelpere, kan gjentas, og gir et hjelpemiddel (rotasjon). -> {booster, count} eller null
export const FESTIVAL_COST = 500;
// pass 6: kind = hjelpemiddelet spilleren velger (ellers rotasjon som før)
export function throwFestival(data, kind) {
  const st = decorState(data);
  if (!st.open || st.helpers < FESTIVAL_COST) return null;
  data.town.spent = (data.town.spent | 0) + FESTIVAL_COST;
  data.town.festivals = (data.town.festivals | 0) + 1;
  const booster = BOOSTER_KINDS.includes(kind) ? kind : BOOSTER_KINDS[(data.town.festivals - 1) % BOOSTER_KINDS.length];
  addBooster(data, booster, 1);
  return { booster, count: data.town.festivals };
}

// ---------------------------------------------------------------- pass 5 wave 2: navn, kjæledyr, bursdager
// Alt her er rene funksjoner av frø (egen FNV-hash + mulberry32), aldri brettets RNG, så ingen utfall endres.
function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  // ekstra blanding så nærliggende frø spres godt
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 16;
  return h >>> 0;
}
function rngFrom(seed) {
  let a = hash32(String(seed)) | 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: n => Math.floor(next() * n), pick: arr => arr[Math.floor(next() * arr.length)] };
}

// pass 6: uten navn som krasjer med byfolket/sjeldne/kjæledyr (Bun, Tilly, Lou, Lulu, Biscuit)
// pass 7: uten navn som også er et sjeldent navn (Grandpa Gus, Baby Bo) eller Pip the Mischief Kid
export const FOLK_NAMES = ['Momo', 'Ziggy', 'Nell', 'Otto', 'Bean', 'Juno', 'Kit', 'Milo', 'Poppy', 'Rex',
  'Suki', 'Toby', 'Wren', 'Ada', 'Bram', 'Coco', 'Dot', 'Eli', 'Fig', 'Gigi', 'Hugo', 'Ivy', 'Jax', 'Kiki', 'Mabel', 'Ned',
  'Olive', 'Pim', 'Quinn', 'Rosie', 'Sid', 'Tess', 'Uma', 'Vic', 'Wally', 'Yuki', 'Zoe', 'Alfie', 'Bibi', 'Cosmo', 'Daisy', 'Elmo',
  'Fern', 'Hattie', 'Iggy', 'Jojo', 'Kip', 'Lola', 'Moss', 'Nina', 'Ozzy', 'Penny', 'Rudy', 'Sunny', 'Tuck', 'Vera', 'Wilf',
  'Dash', 'Ellie', 'Fizz', 'Hank', 'Lark', 'Nico', 'Pom', 'Rafa', 'Tam', 'Zuzu', 'Clem', 'Dodo', 'Mops'];
export const FOLK_NICKS = ['the Brave', 'the Sleepy', 'the Bouncy', 'the Quick', 'the Tiny', 'the Loud', 'the Giggler', 'the Great',
  'the Dancer', 'the Snacker', 'the Curious', 'the Cosy', 'the Sneezy', 'the Bold', 'the Wobbly', 'the Whistler'];
export const PET_KINDS = ['dog', 'cat', 'duck'];
export const PET_NAMES = {
  dog: ['Biscuit', 'Rolo', 'Pickle', 'Waffles', 'Scout', 'Bingo', 'Noodle', 'Peanut', 'Barkley', 'Muffin'],
  cat: ['Mittens', 'Socks', 'Pudding', 'Whiskers', 'Toffee', 'Mochi', 'Smudge', 'Luna', 'Pepper', 'Tiger'],
  duck: ['Quackers', 'Puddle', 'Dilly', 'Waddles', 'Sir Quack', 'Splash'],
};
export const PET_CHANCE = 0.2;

// -> {name, nick: 'the Brave'|null, full: 'Pip the Brave'|'Pip'} (≈1 av 4 har kallenavn)
export function nameFor(seed) {
  const r = rngFrom('name:' + seed);
  const name = r.pick(FOLK_NAMES), nick = r.next() < 0.25 ? r.pick(FOLK_NICKS) : null;
  return { name, nick, full: nick ? `${name} ${nick}` : name };
}
// -> {kind:'dog'|'cat'|'duck', name} for ≈1 av 5 frø, ellers null
export function petFor(seed) {
  const r = rngFrom('pet:' + seed);
  if (r.next() >= PET_CHANCE) return null;
  const x = r.next(), kind = x < 0.45 ? 'dog' : x < 0.85 ? 'cat' : 'duck';
  return { kind, name: r.pick(PET_NAMES[kind]) };
}

const FAVOURITES = ['cinnamon buns', 'puddles', 'the Ferris wheel', 'loud trumpets', 'warm socks', 'Baker Bun’s jam tarts', 'sliding sideways',
  'counting clouds', 'the carousel (third horse from the left)', 'bubble baths', 'Granny Knit’s scarves', 'fireworks (from far away)',
  'hot cocoa', 'dancing badly', 'snow angels', 'naps in the sun', 'pancakes shaped like hoods', 'the circus cannon'];
// Pass 8: linjene er i første person (kortet viser dem i anførselstegn). Samme antall og rekkefølge som før, så frøene gir samme
// personlighet. OLD_QUIRKS = tekstene fra før; modernLine() skriver om linjene i eldre lagringer.
const OLD_QUIRKS = ['Hums when nervous.', 'Says “wheee!” on every slide.', 'Has never once tied a shoelace.', 'Waves at pigeons.',
  'Sleeps with one sock on.', 'Can’t whistle, tries anyway.', 'Collects shiny buttons.', 'Sneezes in threes.', 'Talks to the fountain.',
  'Walks backwards on Tuesdays.', 'Thinks the moon is a big biscuit.', 'Knows every bench in town by name.', 'Laughs at their own jokes. Loudly.',
  'Still a little dizzy.', 'Insists the hood is a hat.', 'Owns forty-two spoons.'];
const QUIRKS = ['I hum when I’m nervous.', 'I say “wheee!” on every slide.', 'I’ve never once tied a shoelace.', 'I wave at pigeons. They never wave back.',
  'I sleep with one sock on.', 'I can’t whistle. Listen!', 'I collect shiny buttons. Is that one loose?', 'I always sneeze in threes.', 'I talk to the fountain. It’s a good listener.',
  'I walk backwards on Tuesdays.', 'The moon is a big biscuit. Prove me wrong.', 'I know every bench in town by name.', 'I laugh at my own jokes. Someone has to.',
  'I’m still a little dizzy.', 'It’s not a hood. It’s a hat.', 'I own forty-two spoons. Ask me about spoons.'];
const PET_QUIRKS = { dog: p => `${p.name} the dog comes everywhere with me. I think I’m the pet.`, cat: p => `${p.name} the cat owns me, not the other way round.`,
  duck: p => `I walk ${p.name} the duck every morning. Quack.` };
const OLD_PET = [[/^Never goes anywhere without (.+) the dog\.$/, 'dog'], [/^(.+) the cat owns them, not the other way round\.$/, 'cat'], [/^Walks (.+) the duck every morning\. Quack\.$/, 'duck']];
function modernLine(line) {
  const party = 'Had a birthday party on the board! ';
  let t = line, pre = '';
  if (t.startsWith(party)) { pre = 'I had a birthday party on the board! '; t = t.slice(party.length); }
  const quirk = q => { const i = OLD_QUIRKS.indexOf(q); if (i >= 0) return QUIRKS[i]; for (const [re, k] of OLD_PET) { const m = re.exec(q); if (m) return PET_QUIRKS[k]({ name: m[1] }); } return null; };
  const m = /^Loves (.+?)\. (.+)$/.exec(t);
  if (m && FAVOURITES.includes(m[1])) { const q = quirk(m[2]); if (q) return `${pre}I love ${m[1]}. ${q}`; }
  const rr = RARES.find(x => t.startsWith(x.title + '. ')); if (rr && quirk(t.slice(rr.title.length + 2))) return rr.says;
  return line;
}

// "Level 12, Circus" / "Tour stop 7, Mossy Mill" / "the Daily puzzle"
export function placeLabel(levelId, levelName) {
  const t = tourStopOf(levelId);
  const nm = levelName ? `, ${levelName}` : '';
  if (t) return `Tour stop ${t}${nm}`;
  if (LEVEL_IDS.has(String(levelId))) return `Level ${levelId}${nm}`;
  return levelName || 'a faraway board';
}
function lineFor(seed, pet) {
  const r = rngFrom('line:' + seed);
  const fav = `I love ${r.pick(FAVOURITES)}.`;
  return `${fav} ${pet ? PET_QUIRKS[pet.kind](pet) : r.pick(QUIRKS)}`;
}

export const ROSTER_MAX = 60;
export const ROSTER_PER_LEVEL = 3;
function pickColor(r, byColor) {
  const tot = byColor.reduce((a, b) => a + Math.max(0, b | 0), 0);
  let x = r.int(tot);
  for (let i = 0; i < byColor.length; i++) { x -= Math.max(0, byColor[i] | 0); if (x < 0) return i; }
  return 0;
}
// Etter en ferdig bane: legger til opptil ROSTER_PER_LEVEL navngitte figurer (farge vektet etter byColor) + én per
// sjelden figur (rares: ids fra levels.RARES) + bursdagsbarnet (birthday: {name}). Beholder de siste ROSTER_MAX.
// -> de nye oppføringene. Frøet blandes med data.rosterN, så samme bane spilt igjen gir nye navn.
export function recordRoster(data, { levelId, levelName = '', byColor = [], rares = [], seed = '', hood, birthday = null } = {}) {
  const R = Array.isArray(data.roster) ? data.roster : (data.roster = []);
  const out = [], h = typeof hood === 'string' ? hood : data.hood || 'bear';
  const place = placeLabel(levelId, levelName), date = todayStr();
  const add = (e) => {
    data.rosterN = (data.rosterN | 0) + 1;
    const ent = { id: data.rosterN, name: e.name, nick: e.nick || null, color: e.color | 0, hood: h, levelId, levelName, where: `Rescued in ${place}!`,
      line: e.line, pet: e.pet || null, date };
    if (e.rare) ent.rare = e.rare;
    if (e.birthday) ent.birthday = true;
    R.push(ent); out.push(ent);
  };
  const bc = Array.isArray(byColor) ? byColor : [];
  const total = bc.reduce((a, b) => a + Math.max(0, b | 0), 0);
  const base = `${seed}|${levelId}|${data.rosterN | 0}`;
  if (birthday && typeof birthday.name === 'string') {
    const s = base + '|bday', pet = petFor(s), r = rngFrom('col:' + s);
    add({ name: birthday.name, color: Number.isInteger(birthday.color) ? birthday.color : total ? pickColor(r, bc) : 0, pet, birthday: true,
      line: `I had a birthday party on the board! ${lineFor(s, pet)}` });
  }
  for (const id of Array.isArray(rares) ? rares : []) {
    const rr = RARES.find(x => x.id === id); if (!rr) continue;
    add({ name: rr.name, color: rr.color, rare: rr.id, line: rr.says });
  }
  const k = Math.min(ROSTER_PER_LEVEL, total);
  // pass 6: navn som står i listen nylig (siste 40) eller nettopp er gitt, trekkes på nytt (deterministisk)
  const recent = new Set(R.slice(-40).map(e => e.name)), nicks = new Set(R.slice(-40).map(e => e.nick).filter(Boolean));
  for (let i = 0; i < k; i++) {
    const s = `${base}|${i}`, pet = petFor(s);
    let nm = nameFor(s);
    for (let j = 1; j < 12 && recent.has(nm.name); j++) nm = nameFor(`${s}|${j}`);
    recent.add(nm.name);
    // pass 7: samme kallenavn («the Quick») ikke to ganger blant de siste 40
    if (nm.nick && nicks.has(nm.nick)) nm = { name: nm.name, nick: null, full: nm.name };
    if (nm.nick) nicks.add(nm.nick);
    add({ name: nm.name, nick: nm.nick, color: pickColor(rngFrom('col:' + s), bc), pet, line: lineFor(s, pet) });
  }
  if (R.length > ROSTER_MAX) R.splice(0, R.length - ROSTER_MAX);
  return out;
}

// Gående i byen: de n siste i listen (nyeste først), med visningsfelter. Er listen kort og byen har innbyggere,
// fylles det på med «gamle kjente» (deterministisk) så byen aldri er tom.
// -> [{id, name, nick, full, color, hood, levelId, levelName, where, line, pet, rare?, birthday?, old?}]
export function townFolk(data, n = 8) {
  const R = Array.isArray(data?.roster) ? data.roster : [];
  const out = R.slice(-Math.max(0, n | 0)).reverse().map(e => ({ ...e, full: e.nick ? `${e.name} ${e.nick}` : e.name }));
  const people = Array.isArray(data?.people) ? data.people : [];
  const tot = people.reduce((a, b) => a + Math.max(0, b | 0), 0);
  for (let i = 0; out.length < n && i < Math.min(n, tot); i++) {
    const s = `old:${i}`, nm = nameFor(s), pet = petFor(s);
    out.push({ id: -1 - i, name: nm.name, nick: nm.nick, full: nm.full, color: pickColor(rngFrom('col:' + s), people), hood: data?.hood || 'bear',
      levelId: null, levelName: '', where: 'One of your first rescues!', line: lineFor(s, pet), pet, old: true });
  }
  return out;
}

// Bursdag: ≈1 av 8 baner (per forsøk), egen hash – aldri brettets RNG. Ingen på bane 1–3 (opplæring).
// -> {name, pick} | null; pick ∈ [0,1) kan brukes til å velge hvilken figur som har bursdag (deterministisk).
export const BIRTHDAY_ONE_IN = 8;
// pass 6: resultatet har også `key` – gaven gis bare én gang per key for alltid (birthdayGiven / recordBirthday)
export function birthdayFor(levelId, attempt = 0, seed = '') {
  if (LEVEL_IDS.has(String(levelId)) && +levelId <= 3) return null;
  const key = `bday:${levelId}:${attempt | 0}:${seed ?? ''}`;
  if (hash32(key) % BIRTHDAY_ONE_IN !== 0) return null;
  const r = rngFrom(key);
  return { name: nameFor(key).name, pick: r.next(), key };
}
const BDAY_KEYS_MAX = 600;
export function birthdayGiven(data, key) { return typeof key === 'string' && Array.isArray(data?.bdayKeys) && data.bdayKeys.includes(key); }
// Feir en bursdag: +1 hjelpemiddel (rotasjon), huskes i data.birthdays (siste 40), merker bursdagsbarnet i listen.
// -> {booster, name, count}
export const BIRTHDAYS_MAX = 40;
// Pass 6: med `key` (fra birthdayFor) gis gaven bare første gang: ellers -> {booster: null, name, count, repeat: true}
// og ingenting endres (en omstart eller ny innlasting kan ikke gi den igjen).
export function recordBirthday(data, { name, levelId, levelName = '', key = null } = {}) {
  if (key != null && birthdayGiven(data, String(key))) return { booster: null, name: typeof name === 'string' && name ? name.slice(0, 40) : 'Someone', count: data.birthdaysTotal | 0, repeat: true };
  if (key != null) { const K = Array.isArray(data.bdayKeys) ? data.bdayKeys : (data.bdayKeys = []); K.push(String(key).slice(0, 79)); if (K.length > BDAY_KEYS_MAX) K.splice(0, K.length - BDAY_KEYS_MAX); }
  const B = Array.isArray(data.birthdays) ? data.birthdays : (data.birthdays = []);
  data.birthdaysTotal = (data.birthdaysTotal | 0) + 1;
  const booster = BOOSTER_KINDS[(data.birthdaysTotal - 1) % BOOSTER_KINDS.length];
  addBooster(data, booster, 1);
  const nm = typeof name === 'string' && name ? name.slice(0, 40) : 'Someone';
  B.push({ name: nm, levelId: levelId ?? null, levelName: String(levelName || ''), date: todayStr() });
  if (B.length > BIRTHDAYS_MAX) B.splice(0, B.length - BIRTHDAYS_MAX);
  const R = Array.isArray(data.roster) ? data.roster : [];
  for (let i = R.length - 1; i >= 0; i--) if (R[i].name === nm && String(R[i].levelId) === String(levelId)) { R[i].birthday = true; break; }
  return { booster, name: nm, count: data.birthdaysTotal };
}

function cleanRoster(raw) {
  if (!Array.isArray(raw)) return [];
  const s = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : '');
  const out = [];
  for (const e of raw.slice(-ROSTER_MAX)) {
    if (!isObj(e) || !s(e.name)) continue;
    const pet = isObj(e.pet) && PET_KINDS.includes(e.pet.kind) && s(e.pet.name) ? { kind: e.pet.kind, name: s(e.pet.name) } : null;
    const lid = typeof e.levelId === 'number' || typeof e.levelId === 'string' ? e.levelId : null;
    const ent = { id: num(e.id) | 0, name: s(e.name), nick: s(e.nick) || null, color: Math.max(0, Math.min(5, num(e.color) | 0)),
      hood: has(HOOD_STARS, e.hood) ? e.hood : 'bear', levelId: lid, levelName: s(e.levelName, 60), where: s(e.where, 120), line: modernLine(s(e.line, 200)),
      pet, date: s(e.date, 10) };
    if (typeof e.rare === 'string' && RARES.some(r => r.id === e.rare)) ent.rare = e.rare;
    if (e.birthday) ent.birthday = true;
    if (num(e.returns) > 0) ent.returns = Math.min(999, num(e.returns) | 0);
    out.push(ent);
  }
  return out;
}
function cleanBirthdays(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-BIRTHDAYS_MAX).filter(b => isObj(b) && typeof b.name === 'string' && b.name)
    .map(b => ({ name: b.name.slice(0, 40), levelId: typeof b.levelId === 'number' || typeof b.levelId === 'string' ? b.levelId : null,
      levelName: typeof b.levelName === 'string' ? b.levelName.slice(0, 60) : '', date: typeof b.date === 'string' ? b.date.slice(0, 10) : '' }));
}

// ================================================================ pass 6
// ---- byggenes oppgraderinger: tre nivåer per ferdig bygg (vises i byen, C2). data.town.upgrades = {id: nivå 1..3}
export const UPGRADE_COST = [150, 300, 500];
const U = (a, b, c) => [a, b, c].map(([name, desc], i) => ({ tier: i + 1, name, desc, cost: UPGRADE_COST[i] }));
export const UPGRADES = {
  houses: U(['Window Boxes', 'Geraniums on every sill. The bees approve.'], ['Chimney Smoke', 'Every chimney puffs a different shape. Today: ducks.'], ['Rooftop Gardens', 'Tomatoes on the roof. Nobody knows how to water them.']),
  bakery: U(['Bigger Oven', 'Twice the buns, half the patience.'], ['Cream Puff Cannon', 'Delivers to the whole street. Duck!'], ['Cinnamon Cloud', 'The smell now reaches the next village.']),
  square: U(['Fairy Lights', 'Strings of lights for dancing late.'], ['Dance Floor', 'Polished till it squeaks. Granny tested it.'], ['Maypole', 'Ribbons for everyone. Knots for some.']),
  garden: U(['Sunflowers', 'Taller than Tilly. She is not pleased.'], ['Greenhouse', 'Tomatoes in winter, gossip all year.'], ['Hedge Maze', 'Mayor Puff has been in there since Tuesday.']),
  circus: U(['Spotlights', 'Rollo insists they follow him around.'], ['Trapeze Show', 'Your album friends swing by for a show.'], ['Human Cannon', 'Lands in the fountain. Every time.']),
  fountain: U(['Lily Pads', 'Frogs moved in within the hour.'], ['Dancing Jets', 'Squirts in time with the band. The tuba player is soaked.'], ['Wishing Coins', 'Everyone wished for more cream puffs.']),
  carousel: U(['Painted Horses', 'Third horse from the left got the gold paint.'], ['Music Box', 'Plays one tune. Forever.'], ['Double Decker', 'Twice the horses, twice the dizzy.']),
  bandstand: U(['Trumpet Section', 'The crate trumpets finally have players.'], ['Drum Kit', 'Baker Bun is not allowed near it.'], ['Night Concerts', 'Lanterns, lullabies and one very loud tuba.']),
  ferris: U(['Twinkle Lights', 'You can see it from the Tour.'], ['Cosy Gondolas', 'Blankets and cocoa in every car.'], ['Sky Picnic', 'Lunch at the top. Crumbs everywhere below.']),
  bridge: U(['More Lanterns', 'Lou counted 300. Then he lost count.'], ['Paper Boats', 'Wishes float down the river every evening.'], ['Glow Fish', 'Nobody ordered them. They just came.']),
  balloons: U(['Striped Balloons', 'Easier to spot in the clouds.'], ['Balloon Taxi', 'Short hops across town. Mind the chimneys.'], ['Moon Balloon', 'Rumour says it once got very close.']),
  stage: U(['Big Curtains', 'Red velvet, slightly singed.'], ['Fireworks Rig', 'Sparkles every finale. Rollo is not allowed near the button.'], ['Tour Bus', 'Painted with every stop you visited.']),
  rink: U(['Skaters', 'Someone is always skating backwards.'], ['Cocoa Hut', 'Marshmallows by the handful.'], ['Ice Disco', 'A mirror ball on ice. Very slippery dancing.']),
};
// -> [{id, name (bygget), tier (0..3), tiers:[{tier,name,desc,cost}], next:{…, canBuy}|null}] for bygde prosjekter
export function upgradeState(data) {
  const ts = townState(data), up = data?.town?.upgrades || {};
  return ts.built.filter(id => UPGRADES[id]).map(id => {
    const tier = Math.max(0, Math.min(3, up[id] | 0)), nx = UPGRADES[id][tier] ?? null;
    return { id, name: PROJECT_BY_ID[id].name, tier, tiers: UPGRADES[id].map(t => ({ ...t })), next: nx ? { ...nx, canBuy: ts.helpers >= nx.cost } : null };
  });
}
export function upgradeTier(data, id) { return Math.max(0, Math.min(3, data?.town?.upgrades?.[id] | 0)); }
// Kjøp neste nivå for et bygd prosjekt. -> {id, tier, name} eller null
export function buyUpgrade(data, id) {
  const st = upgradeState(data).find(x => x.id === id);
  if (!st || !st.next || !st.next.canBuy) return null;
  (data.town.upgrades ||= {})[id] = st.tier + 1;
  data.town.spent = (data.town.spent | 0) + st.next.cost;
  return { id, tier: st.tier + 1, name: st.next.name };
}

// ---- «Bring a buddy»: før en bane kan spilleren bruke ett hjelpemiddel (valgfri type) for å starte med en spesial på en
// celle de velger: engine.newGame(level, {startSpecial: {kind, r, c}}). Ikke på dagens brett / opplæringsbaner med `tutorial`.
export const BUDDY_KINDS = ['bearer', 'acrobat', 'conductor'];
export const BUDDY_NAMES = { bearer: 'Lifter', acrobat: 'Acrobat', conductor: 'Conductor' };
export function canBringBuddy(data, level) {
  if (!level || level.daily || level.tutorial || level.noSpecials) return false;
  return BOOSTER_KINDS.some(k => (data?.boosters?.[k] | 0) > 0);
}
// -> true hvis ett hjelpemiddel av typen ble brukt (ellers false, ingenting endres)
// pass 8: spesialene som gir mening å ta med på banen (level.specials) – UI bør bare vise disse
export const buddyKinds = level => BUDDY_KINDS.filter(k => !Array.isArray(level?.specials) || level.specials.includes(k));
export function spendBuddy(data, boosterKind) { return BOOSTER_KINDS.includes(boosterKind) && useBooster(data, boosterKind); }

// ---- Rollos rekord: beste vinnerrunde per bane/stopp. -> {prev, best, isRecord, par, beatPar, firstBeat}
export function recordBestRound(data, levelId, wonRound, level = null) {
  const n = tourStopOf(levelId), r = Math.max(0, wonRound | 0);
  let rec;
  if (n) { const T = data.tour || (data.tour = { best: 0, stops: {} }); T.stops ||= {}; rec = T.stops[n] || (T.stops[n] = { stars: 0, best: 0 }); }
  else rec = data.levels[levelId] || (data.levels[levelId] = { stars: 0, best: 0 });
  const prev = rec.round | 0;
  let lv = level;
  if (!lv) { try { lv = n ? tourLevel(n) : LEVELS.find(l => String(l.id) === String(levelId)); } catch (e) { lv = null; } }
  const par = parFor(lv);
  if (!r) return { prev, best: prev, isRecord: false, par, beatPar: false, firstBeat: false };
  const isRecord = !prev || r < prev;
  if (isRecord) rec.round = r;
  const beatPar = !!par && r <= par, firstBeat = beatPar && !rec.beat;
  if (beatPar) rec.beat = true;
  return { prev, best: rec.round, isRecord, par, beatPar, firstBeat };
}
// -> {par, best} for kart/intro (best = 0 når banen ikke er vunnet)
export function parInfo(data, levelId, level = null) {
  const n = tourStopOf(levelId), rec = n ? data?.tour?.stops?.[n] : data?.levels?.[levelId];
  let lv = level;
  if (!lv) { try { lv = n ? tourLevel(n) : LEVELS.find(l => String(l.id) === String(levelId)); } catch (e) { lv = null; } }
  return { par: parFor(lv), best: rec?.round | 0, beat: !!rec?.beat };
}

// ---- venner som kommer tilbake: av og til (egen hash, ≈1 av 6 forsøk) står en kjent fra listen på brettet igjen.
export const FRIEND_ONE_IN = 6;
const TOWNSFOLK_FIRST = new Set(TOWNSFOLK.flatMap(n => n.split(' ')));
// -> {id, name, nick, full, color, hood, pet, times (ganger reddet før), pick ∈ [0,1)} | null
export function returningFriend(data, levelId, attempt = 0) {
  if (LEVEL_IDS.has(String(levelId)) && +levelId <= 3) return null;
  const R = Array.isArray(data?.roster) ? data.roster : [];
  const pool = R.filter(e => !e.rare && e.name && !TOWNSFOLK_FIRST.has(e.name) && String(e.levelId) !== String(levelId));
  if (pool.length < 4) return null;
  const key = `friend:${levelId}:${attempt | 0}`;
  if (hash32(key) % FRIEND_ONE_IN !== 0 || birthdayFor(levelId, attempt)) return null;
  const r = rngFrom(key), e = pool[r.int(pool.length)];
  return { id: e.id, name: e.name, nick: e.nick || null, full: e.nick ? `${e.name} ${e.nick}` : e.name, color: e.color | 0, hood: e.hood, pet: e.pet || null,
    times: 1 + (e.returns | 0), pick: r.next() };
}
// Vennen ble reddet igjen. -> antall ganger reddet i alt (2, 3 …) eller 0 hvis ikke i listen lenger
export function recordReturn(data, rosterId) {
  const e = (Array.isArray(data?.roster) ? data.roster : []).find(x => x.id === rosterId);
  if (!e) return 0;
  e.returns = (e.returns | 0) + 1;
  return 1 + e.returns;
}

// ---- rekorder til Town Gazette (B2/C1 kaller recordFeats etter hvert spill)
const FEAT_KEYS = ['rescued', 'cascade', 'combos', 'woken', 'home', 'snow', 'points'];
function cleanRecords(raw) {
  const out = {};
  for (const k of FEAT_KEYS) {
    const v = raw[k]; if (!isObj(v) || !(num(v.n) > 0)) continue;
    out[k] = { n: num(v.n) | 0, levelId: typeof v.levelId === 'number' || typeof v.levelId === 'string' ? v.levelId : null, levelName: typeof v.levelName === 'string' ? v.levelName.slice(0, 60) : '' };
  }
  return out;
}
// feats = {levelId, levelName, rescued (beste runde), cascade (lengste), combos, woken, home, snow, points (beste runde)}
// -> nøklene der spilleren satte ny rekord
export function recordFeats(data, feats = {}) {
  const R = isObj(data.records) ? data.records : (data.records = {}), fresh = [];
  for (const k of FEAT_KEYS) {
    const n = num(feats[k]) | 0; if (!(n > 0) || n <= (R[k]?.n | 0)) continue;
    R[k] = { n, levelId: feats.levelId ?? null, levelName: String(feats.levelName || '').slice(0, 60) };
    fresh.push(k);
  }
  return fresh;
}
// -> {title, issue, headlines: [{head, sub, quote:{who, text}}] (3 stk)} – laget av spillerens egne rekorder, morsomt og kort.
// key = kapittel-id (tall) eller 'tour-10', 'tour-20' … Deterministisk per key og lagring.
// Pass 7: riktige ordenstall (21ST, 22ND, 23RD), «Album nearly full» bare ved ≥ 10 av 12, Lou nevner bare en sjelden figur
// spilleren har møtt, og utgavene gjentar seg ikke: først det som hører til dette kapitlet (rekorder satt der, bursdager
// der, kapitlets prosjekt), så globale saker i en rekkefølge som roterer med utgaven.
export const ordinalWord = n => (n === 2 ? 'SECOND' : n === 3 ? 'THIRD' : `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH'}`);
export function gazette(data, key = 1) {
  const tour = /^tour-(\d+)$/.exec(String(key));
  const chap = tour ? null : Math.max(1, num(key, 1) | 0);
  const ed = tour ? 20 + Math.floor(+tour[1] / 10) : chap;
  const r = rngFrom(`gazette:${key}:${data?.rosterN | 0}`);
  // avisa kjenner stedsnavn, ikke banenummer: «a bystander at The Finale», «at Mossy Mill»
  const where = v => String(v?.levelName || '').replace(/[!?.]+$/, '') || 'the town square';
  const inChap = id => chap != null && LEVELS.some(l => String(l.id) === String(id) && l.chapter === chap);
  const inTour = id => { const n = tourStopOf(id); return !!tour && n > +tour[1] - 10 && n <= +tour[1]; };
  const local = id => id != null && (inChap(id) || inTour(id));
  const R = isObj(data?.records) ? data.records : {}, cands = [];
  const fmtN = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const add = (c, loc) => cands.push({ ...c, loc: !!loc });
  if (R.rescued) add({ head: `LOCAL HERO RESCUES ${fmtN(R.rescued.n)} IN ONE ROUND`, sub: `Witnesses at ${where(R.rescued)} still dizzy.`, who: 'Mayor Puff', text: 'I have prepared a speech. It is eleven pages.' }, local(R.rescued.levelId));
  if (R.cascade?.n >= 3) add({ head: `CASCADE ×${R.cascade.n}! FIGURES FALL FOR HOURS`, sub: `“They just kept tumbling,” says a bystander at ${where(R.cascade)}.`, who: 'Granny Knit', text: 'I dropped three stitches watching it.' }, local(R.cascade.levelId));
  if (R.woken?.n >= 3) add({ head: `${R.woken.n} SLEEPERS WOKEN AT ONCE`, sub: 'Granny demands quiet. Nobody listens.', who: 'Granny Knit', text: 'Some of us were napping too, you know.' }, local(R.woken.levelId));
  if (R.home?.n >= 2) add({ head: `${R.home.n} TRAVELLERS HOME IN ONE GO`, sub: 'Muddy boots everywhere, reports the Mayor.', who: 'Lamplighter Lou', text: 'I kept the lights on. And the kettle.' }, local(R.home.levelId));
  if (R.snow?.n >= 4) add({ head: `${R.snow.n} SNOWY SQUARES SWEPT IN A FLASH`, sub: 'Shovel sales plummet.', who: 'Tilly the Builder', text: 'I had just built a snow shovel rack. Typical.' }, local(R.snow.levelId));
  if (R.points?.n >= 1000) add({ head: `${fmtN(R.points.n)} POINTS IN ONE ROUND`, sub: `The scoreboard at ${where(R.points)} needed a ladder.`, who: 'Ringmaster Rollo', text: 'Pfft. I once scored a million. In a dream.' }, local(R.points.levelId));
  const ret = (Array.isArray(data?.roster) ? data.roster : []).filter(e => (e.returns | 0) > 0).sort((a, b) => (b.returns | 0) - (a.returns | 0))[0];
  if (ret) { const t = 1 + (ret.returns | 0); add({ head: `${ret.name.toUpperCase()} RESCUED FOR THE ${ordinalWord(t)} TIME`, sub: `${ret.name} is “considering a map”.`, who: 'Baker Bun', text: `I keep a cream puff ready for ${ret.name} now.` }, local(ret.levelId)); }
  const bds = (Array.isArray(data?.birthdays) ? data.birthdays : []);
  const bd = bds.filter(b => local(b.levelId)).at(-1) ?? bds.at(-1);
  if (bd) add({ head: `BIRTHDAY PARTY ON THE BOARD!`, sub: `${bd.name}: “Best match of my life.”`, who: 'Baker Bun', text: 'The cake survived. The candles did not.' }, local(bd.levelId));
  const cb = Object.entries(data?.combosSeen || {}).sort((a, b) => b[1] - a[1])[0];
  if (cb) add({ head: `${(COMBO_NAMES[cb[0]] || 'Super combo').toUpperCase()} SEEN ${cb[1]}× – EXPERTS BAFFLED`, sub: 'Ringmaster Rollo claims he invented it.', who: 'Ringmaster Rollo', text: 'I invented it. Write that down.' });
  const alb = albumCount(data);
  const met = RARES.filter(x => (data?.album?.[x.id] | 0) > 0);
  if (alb >= 2) {
    const sub = alb >= 10 ? 'Album nearly full, says nobody in particular.' : alb >= 6 ? 'Lamplighter Lou has started a scrapbook.' : 'Lamplighter Lou is keeping a list. A short one.';
    const seen = met[r.int(Math.max(1, met.length))];
    add({ head: `${alb} RARE FOLK SPOTTED IN TOWN`, sub, who: 'Lamplighter Lou', text: seen ? `I saw ${seen.name} at the bakery. We both pretended to be buying bread.` : 'I keep seeing someone in a funny hat. It may be a mirror.' });
  }
  if ((data?.pip?.caught | 0) > 0) add({ head: data.pip.caught === 1 ? 'MISCHIEF KID PIP CAUGHT AT LAST' : `PIP CAUGHT ${data.pip.caught} TIMES – STILL GRINNING`, sub: 'He swapped the bakery sign with the barber’s. Again.', who: 'Baker Bun', text: 'Someone keeps swapping my buns for rolls.' }, local(data.pip.last?.levelId));
  if ((data?.bestWinStreak | 0) >= 3) add({ head: `${data.bestWinStreak} WINS IN A ROW`, sub: 'Town considers naming a bench after you.', who: 'Mayor Puff', text: 'A bench! With a plaque! Possibly a small one.' });
  const built = townState(data).built;
  const proj = chap != null ? PROJECTS.find(p => p.chapter === chap) : null;
  if (proj) add(built.includes(proj.id)
    ? { head: `${proj.name.toUpperCase()} OPENS`, sub: `${proj.by} cuts the ribbon with a very big pair of scissors.`, who: proj.by, text: 'Best thing I ever built. Until the next one.' }
    : { head: `PLANS FOR THE ${proj.name.toUpperCase()} UNVEILED`, sub: `${proj.by} has drawn it on a napkin. The napkin has been framed.`, who: proj.by, text: 'All I need now is helpers. Lots of helpers.' }, true);
  else if (built.length && tour) { const p = PROJECT_BY_ID[built[(ed * 7) % built.length]]; add({ head: `TOUR POSTCARD ARRIVES AT THE ${p.name.toUpperCase()}`, sub: '“Wish you were here,” it says. They are.', who: p.by, text: 'I pinned it up next to the others.' }); }
  const tail = { head: `${fmtN(data?.totalRescued | 0)} RESCUED SO FAR`, sub: 'The town is getting crowded – in a good way.', who: 'Tilly the Builder', text: 'More houses! I need more houses!' };
  // først lokale saker (tilfeldig rekkefølge), så globale i en rekkefølge som roterer med utgaven (ingen kopier av forrige)
  const loc = cands.filter(c => c.loc), glob = cands.filter(c => !c.loc), picks = [];
  while (loc.length && picks.length < 2) picks.push(loc.splice(r.int(loc.length), 1)[0]);
  for (let j = 0; j < glob.length && picks.length < 3; j++) picks.push(glob[(ed * 2 + j) % glob.length]);
  for (const c of loc) if (picks.length < 3) picks.push(c);
  if (picks.length < 3) picks.push(tail);
  while (picks.length < 3) picks.push({ head: 'QUIET WEEK IN TOWN', sub: 'Baker Bun reports no missing cream puffs. Suspicious.', who: 'Baker Bun', text: 'Nothing to see here. *chews*' });
  return { title: 'The Town Gazette', issue: tour ? `Tour special · stop ${tour[1]}` : `Chapter ${key} edition`,
    headlines: picks.slice(0, 3).map(x => ({ head: x.head, sub: x.sub, quote: { who: x.who, text: x.text } })) };
}

// ================================================================ pass 7
// ---- spillerens bursdag (idé #27): bare måned og dag, lagres bare lokalt. setPlayerBirthday(data, null) fjerner den.
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function cleanBirthday(v) {
  if (!isObj(v)) return null;
  const month = num(v.month) | 0, day = num(v.day) | 0;
  return month >= 1 && month <= 12 && day >= 1 && day <= DAYS_IN[month - 1] ? { month, day } : null;
}
// -> true når lagret (eller fjernet med null), false ved ugyldig dato
export function setPlayerBirthday(data, md) {
  if (md == null) { data.playerBirthday = null; return true; }
  const b = cleanBirthday(md); if (!b) return false;
  data.playerBirthday = b; return true;
}
// Er det spillerens bursdag på `date` (Date eller 'YYYY-MM-DD', lokal tid)? 29. februar feires 28. februar i vanlige år.
export function isPlayerBirthday(data, date = new Date()) {
  const b = cleanBirthday(data?.playerBirthday); if (!b) return false;
  let y, m, d;
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) [y, m, d] = date.split('-').map(Number);
  else { const dt = date instanceof Date ? date : new Date(); y = dt.getFullYear(); m = dt.getMonth() + 1; d = dt.getDate(); }
  if (b.month === m && b.day === d) return true;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return b.month === 2 && b.day === 29 && !leap && m === 2 && d === 28;
}

// ---- Pip the Mischief Kid fanget (engine-hendelse 'pipCaught'): han flytter til byen. -> {count, first, line}
export const PIP_LINES = ['Pip moved into the bakery attic. Baker Bun is counting the buns.', 'Pip swapped every left shoe in town with a right one.',
  'Pip says he was “just testing the board”. Nobody believes him.', 'Pip painted a moustache on the Mayor’s portrait. A good one, to be fair.',
  'Pip rang the fountain bell at 3 am. For science.', 'Pip promised to behave. He had his fingers crossed.', 'Pip is teaching the ducks to swap places.'];
export function recordPipCaught(data, { levelId = null, levelName = '' } = {}) {
  const P = isObj(data.pip) ? data.pip : (data.pip = { caught: 0 });
  P.caught = (P.caught | 0) + 1;
  P.last = { levelId: levelId ?? null, levelName: String(levelName || '').slice(0, 60), date: todayStr() };
  return { count: P.caught, first: P.caught === 1, line: PIP_LINES[(P.caught - 1) % PIP_LINES.length] };
}
export const pipCaughtCount = data => (isObj(data?.pip) ? data.pip.caught | 0 : 0);

// ---- lucky boards sett (engine state.lucky.id). -> {count (av denne), total, first}
export const LUCKY_IDS = ['rainbow', 'sleepover', 'bakery'];
export function recordLucky(data, id) {
  if (!LUCKY_IDS.includes(id)) return { count: 0, total: luckyTotal(data), first: false };
  const L = isObj(data.lucky) ? data.lucky : (data.lucky = {});
  L[id] = (L[id] | 0) + 1;
  return { count: L[id], total: luckyTotal(data), first: L[id] === 1 };
}
export const luckyTotal = data => Object.values(isObj(data?.lucky) ? data.lucky : {}).reduce((a, b) => a + (b | 0), 0);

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
import { LEVELS, CHAPTERS, RARES, tourLevel, TOUR_SOUVENIRS } from './levels.js';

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
};
export const BOOSTER_KINDS = Object.keys(BOOSTERS);
export const CHEST_EVERY = 10;
const BOOSTER_MAX = 99;

export function defaults() {
  return {
    levels: {}, daily: {}, streak: { count: 0, last: null }, people: [0, 0, 0, 0, 0, 0],
    totalRescued: 0, hood: 'bear', muted: false, seenIntro: {},
    boosters: { hammer: 1, plus: 1, shuffle: 1 }, chests: 0, streakReward: null, townMin: 0,
    // pass 3
    town: { built: [], spent: 0 }, album: {}, outfit: {}, winStreak: 0, bestWinStreak: 0,
    tour: { best: 0, stops: {} }, settings: { colorblind: false, fast: false, music: true }, storySeen: {},
    // pass 5
    combosSeen: {}, souvenirs: {}, outfitsOwned: [],
    // pass 5 wave 2
    roster: [], rosterN: 0, birthdays: [], birthdaysTotal: 0,
  };
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

function sanitize(raw) {
  const d = defaults();
  if (!isObj(raw)) return d;
  if (isObj(raw.levels)) for (const [k, v] of Object.entries(raw.levels)) {
    if (!LEVEL_IDS.has(String(k))) continue;                 // pass 5: bare ekte baner (ingen stjerner på bane 999)
    if (isObj(v)) {
      d.levels[k] = { stars: Math.max(0, Math.min(3, num(v.stars) | 0)), best: Math.max(0, num(v.best)) };
      const m = cleanMastery(v.mastery); if (m.length) d.levels[k].mastery = m;
    }
  }
  if (isObj(raw.daily)) for (const [k, v] of Object.entries(raw.daily)) {
    if (isObj(v)) d.daily[k] = { score: Math.max(0, num(v.score)), stars: Math.max(0, Math.min(3, num(v.stars) | 0)), plays: Math.max(1, num(v.plays, 1) | 0), ...(Array.isArray(v.rounds) ? { rounds: v.rounds.slice(0, 20).map(x => num(x)) } : {}) };
  }
  if (isObj(raw.streak)) d.streak = { count: Math.max(0, num(raw.streak.count) | 0), last: typeof raw.streak.last === 'string' ? raw.streak.last : null };
  if (Array.isArray(raw.people)) d.people = d.people.map((_, i) => Math.max(0, num(raw.people[i]) | 0));
  d.totalRescued = Math.max(0, num(raw.totalRescued) | 0, d.people.reduce((a, b) => a + b, 0));
  if (typeof raw.hood === 'string' && raw.hood in HOOD_STARS) d.hood = raw.hood;
  d.muted = !!raw.muted;
  if (isObj(raw.seenIntro)) for (const k of Object.keys(raw.seenIntro)) d.seenIntro[k] = true;
  if (isObj(raw.boosters)) for (const k of BOOSTER_KINDS) d.boosters[k] = Math.max(0, Math.min(BOOSTER_MAX, num(raw.boosters[k]) | 0));
  d.chests = Math.max(0, num(raw.chests) | 0);
  d.streakReward = typeof raw.streakReward === 'string' ? raw.streakReward : null;
  d.townMin = Math.max(0, Math.min(TOWN_STEPS.length, num(raw.townMin) | 0));
  // eldre lagring (uten hjelpemidler): steder som var låst opp med de gamle tersklene, forsvinner ikke
  if (!isObj(raw.boosters)) d.townMin = Math.max(d.townMin, OLD_TOWN_AT.filter(a => d.totalRescued >= a).length);
  // ---- pass 3
  if (isObj(raw.town) && Array.isArray(raw.town.built)) {
    const built = raw.town.built.filter(id => PROJECT_BY_ID[id]);
    d.town = { built: [...new Set(built)], spent: Math.max(0, num(raw.town.spent) | 0) };
    if (Array.isArray(raw.town.decor)) d.town.decor = [...new Set(raw.town.decor.filter(id => DECOR_BY_ID[id]))];
    if (num(raw.town.festivals) > 0) d.town.festivals = Math.min(9999, num(raw.town.festivals) | 0);
  } else {
    // migrering: stedene fra den gamle byen (terskler på reddede + townMin) blir bygde prosjekter
    const stage = Math.max(d.townMin, OLD_STEPS_AT.filter(a => d.totalRescued >= a).length);
    const built = TOWN_STEPS.slice(0, stage).map(s => s.id);
    d.town = { built, spent: Math.min(d.totalRescued, built.reduce((a, id) => a + PROJECT_BY_ID[id].cost, 0)) };
  }
  if (isObj(raw.album)) for (const [k, v] of Object.entries(raw.album)) { const n = Math.max(0, num(v) | 0); if (n) d.album[k] = n; }
  if (isObj(raw.outfit)) for (const o of OUTFITS) if (raw.outfit[o.slot] === o.id) d.outfit[o.slot] = o.id;
  d.winStreak = Math.max(0, num(raw.winStreak) | 0);
  d.bestWinStreak = Math.max(d.winStreak, num(raw.bestWinStreak) | 0);
  if (isObj(raw.tour)) {
    // pass 5: best = høyeste stopp som faktisk er vunnet (en håndredigert «best: 5000» uten stopp blir 0)
    d.tour.best = 0;
    if (isObj(raw.tour.stops)) for (const [k, v] of Object.entries(raw.tour.stops)) {
      if (!/^\d+$/.test(k) || !isObj(v)) continue;
      const st = { stars: Math.max(0, Math.min(3, num(v.stars) | 0)), best: Math.max(0, num(v.best)) };
      const m = cleanMastery(v.mastery); if (m.length) st.mastery = m;
      if (v.chest) st.chest = true;
      d.tour.stops[k] = st;
      if (st.stars > 0) d.tour.best = Math.max(d.tour.best, +k);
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
  else { const m = medalsTotal(d); d.outfitsOwned = OUTFITS.filter(o => m >= (OLD_OUTFIT_MEDALS[o.id] ?? Infinity)).map(o => o.id); }
  for (const o of OUTFITS) if (medalsTotal(d) >= o.medals && !d.outfitsOwned.includes(o.id)) d.outfitsOwned.push(o.id);
  // utstyr som ikke (lenger) er låst opp, tas av
  const okOut = new Set(unlockedOutfits(d).map(o => o.id));
  for (const [slot, id] of Object.entries(d.outfit)) if (!okOut.has(id)) delete d.outfit[slot];
  // ---- pass 5 wave 2: navneliste og bursdager
  d.roster = cleanRoster(raw.roster);
  d.rosterN = Math.max(num(raw.rosterN) | 0, d.roster.reduce((a, e) => Math.max(a, e.id | 0), 0));
  d.birthdays = cleanBirthdays(raw.birthdays);
  d.birthdaysTotal = Math.max(num(raw.birthdaysTotal) | 0, d.birthdays.length);
  return d;
}
const cleanMastery = m => (Array.isArray(m) ? [...new Set(m.filter(x => typeof x === 'string' && x.length < 32))] : []);

export function load() {
  let raw = null;
  try { raw = JSON.parse(globalThis.localStorage?.getItem(KEY) || 'null'); } catch (e) { raw = null; }
  const d = sanitize(raw);
  // en hette som ikke (lenger) er låst opp, faller tilbake til bjørn
  if (!unlockedHoods(d).includes(d.hood)) d.hood = 'bear';
  return d;
}

export function save(data) {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
}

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
export const PROJECTS = [
  { id: 'houses', name: 'Cosy Houses', cost: 50, chapter: 0, desc: 'Somewhere warm for everyone you rescue.', by: 'Tilly the Builder' },
  { id: 'bakery', name: 'Bakery', cost: 100, chapter: 0, desc: 'Baker Bun’s oven, and the smell of cinnamon.', by: 'Baker Bun' },
  { id: 'square', name: 'Party Square', cost: 150, chapter: 1, desc: 'Bunting by Granny Knit. Dancing by everyone.', by: 'Granny Knit' },
  { id: 'garden', name: 'Flower Garden', cost: 200, chapter: 2, desc: 'Flowers for every festival hat in town.', by: 'Granny Knit' },
  { id: 'circus', name: 'Circus Tent', cost: 250, chapter: 3, desc: 'Ringmaster Rollo’s big top. Mind the cannons.', by: 'Ringmaster Rollo' },
  { id: 'fountain', name: 'Fountain', cost: 300, chapter: 4, desc: 'Splashes away the last sleepy yawns.', by: 'Tilly the Builder' },
  { id: 'carousel', name: 'Carousel', cost: 350, chapter: 5, desc: 'Round and round – even the stubborn ones love it.', by: 'Ringmaster Rollo' },
  { id: 'bandstand', name: 'Bandstand', cost: 400, chapter: 6, desc: 'Built from smashed crates. Comes with trumpets.', by: 'Baker Bun' },
  { id: 'ferris', name: 'Ferris Wheel', cost: 450, chapter: 7, desc: 'The best view in town, as Mayor Puff says.', by: 'Mayor Puff' },
  { id: 'bridge', name: 'Lantern Bridge', cost: 500, chapter: 8, desc: 'Lamplighter Lou lights it every evening.', by: 'Lamplighter Lou' },
  { id: 'balloons', name: 'Balloon Port', cost: 550, chapter: 9, desc: 'Hot-air balloons for the travellers.', by: 'Tilly the Builder' },
  { id: 'stage', name: 'Festival Stage', cost: 650, chapter: 10, desc: 'Where the big festival happens – and the Tour begins.', by: 'Mayor Puff' },
  // pass 4: kapittel 11 «Snow Day»
  { id: 'rink', name: 'Ice Rink', cost: 700, chapter: 11, desc: 'A frozen meadow, woolly hats and hot cocoa at the edge.', by: 'Tilly the Builder' },
];
const PROJECT_BY_ID = Object.fromEntries(PROJECTS.map(p => [p.id, p]));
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
];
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
  const own = Array.isArray(data.outfitsOwned) ? data.outfitsOwned : (data.outfitsOwned = []);
  for (const o of OUTFITS) if (medalsTotal(data) >= o.medals && !own.includes(o.id)) own.push(o.id);
  return fresh;
}
export function medalsTotal(data) {
  let n = 0;
  for (const v of Object.values(data?.levels || {})) n += Array.isArray(v?.mastery) ? v.mastery.length : 0;
  for (const v of Object.values(data?.tour?.stops || {})) n += Array.isArray(v?.mastery) ? v.mastery.length : 0;
  return n;
}
export function unlockedOutfits(data) {
  const m = medalsTotal(data), owned = Array.isArray(data?.outfitsOwned) ? data.outfitsOwned : [];
  return OUTFITS.filter(o => m >= o.medals || owned.includes(o.id));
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
export function startSpecialFor(streak) {
  const s = streak | 0;
  for (const [n, kind] of STREAK_SPECIALS) if (s >= n) return kind;
  return null;
}

// ---- The Tour
// Touren låses opp av bane 42 (slutten av kapittel 10), også etter at kapittel 11 (bane 43–48) kom til.
export const TOUR_UNLOCK_LEVEL = 42;
export function tourUnlocked(data) {
  return (data?.levels?.[TOUR_UNLOCK_LEVEL]?.stars | 0) > 0 || (data?.tour?.best | 0) > 0;
}
export function tourNext(data) { return (data?.tour?.best | 0) + 1; }
export function isTourStopUnlocked(data, n) { return tourUnlocked(data) && n >= 1 && n <= tourNext(data); }
export function recordTour(data, n, score, stars) {
  n = n | 0;
  const T = data.tour && typeof data.tour === 'object' ? data.tour : (data.tour = { best: 0, stops: {} });
  T.stops ||= {};
  const cur = T.stops[n] || { stars: 0, best: 0 };
  const won = (stars | 0) > 0;
  const res = { prevStars: cur.stars | 0, prevBest: cur.best | 0, newBest: won && score > (cur.best | 0), gainedStars: Math.max(0, (stars | 0) - (cur.stars | 0)), first: won && !(cur.stars > 0), chest: null, souvenir: null };
  T.stops[n] = { ...cur, stars: Math.max(cur.stars | 0, stars | 0), best: won ? Math.max(cur.best | 0, score) : cur.best | 0 };
  if (won) T.best = Math.max(T.best | 0, n);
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
  data.levels[levelId] = { stars: Math.max(cur.stars, stars | 0), best: won ? Math.max(cur.best, score) : cur.best };
  return res;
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
    reward = n % 7 === 0 ? BOOSTER_KINDS.slice() : [BOOSTER_KINDS[n % 3]];
    for (const k of reward) addBooster(data, k, 1);
  }
  // hold lagringen liten: bare de siste 60 dagene
  const keys = Object.keys(data.daily).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete data.daily[k];
  return { first, prevBest, newBest: !first && score > prevBest, streak: data.streak.count, reward };
}

// ---- hjelpemidler
export function addBooster(data, kind, n = 1) {
  if (!data.boosters) data.boosters = { hammer: 0, plus: 0, shuffle: 0 };
  if (!(kind in BOOSTERS)) return;
  data.boosters[kind] = Math.max(0, Math.min(BOOSTER_MAX, (data.boosters[kind] | 0) + n));
}
export function useBooster(data, kind) {
  if (!data.boosters || !((data.boosters[kind] | 0) > 0)) return false;
  data.boosters[kind]--;
  return true;
}
export function chestsEarned(data) { return Math.floor(starsTotal(data) / CHEST_EVERY); }
export function chestItems(k) {
  const rot = [['hammer', 'shuffle'], ['plus', 'hammer'], ['shuffle', 'plus']][(k - 1) % 3];
  return k % 3 === 0 ? [...rot, 'plus'] : rot;
}
export function claimChests(data) {
  const out = [];
  const earned = chestsEarned(data);
  while ((data.chests | 0) < earned) {
    data.chests = (data.chests | 0) + 1;
    const items = chestItems(data.chests);
    for (const k of items) addBooster(data, k, 1);
    out.push({ k: data.chests, items });
  }
  return out;
}

export function addRescued(data, removedByColor) {
  if (Array.isArray(removedByColor)) removedByColor.forEach((n, i) => {
    if (i < data.people.length) data.people[i] += Math.max(0, n | 0);
  });
  data.totalRescued = data.people.reduce((a, b) => a + b, 0);
  return data.totalRescued;
}

// ---------------------------------------------------------------- pass 5: Combo Book, suvenirer, pynt og festival
const LEVEL_IDS = new Set(LEVELS.map(l => String(l.id)));
// superkomboene (samme nøkler som engine.COMBOS; listet her så store ikke trenger motoren)
export const COMBO_BOOK = ['bearer+bearer', 'acrobat+acrobat', 'acrobat+bearer', 'bearer+circus', 'acrobat+circus', 'circus+circus',
  'bearer+conductor', 'acrobat+conductor', 'circus+conductor', 'conductor+conductor'];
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

const SOUVENIR_IDS = new Set(TOUR_SOUVENIRS.map(s => s.id));
function souvenirOf(n) { try { const sv = tourLevel(n).souvenir; return sv ? { id: sv.id, item: sv.item } : null; } catch (e) { return null; } }
export function souvenirCount(data) { return Object.values(data?.souvenirs || {}).filter(n => (n | 0) > 0).length; }

// Pynt for byen når alle prosjektene er bygd: hver kan kjøpes én gang (hjelpere), og vises i byen (wave 2).
export const DECORATIONS = [
  { id: 'lamps', name: 'Street Lamps', cost: 300, desc: 'Lamplighter Lou finally has enough to light.' },
  { id: 'benches', name: 'Benches', cost: 300, desc: 'For sitting, gossiping and feeding the ducks.' },
  { id: 'flowerbeds', name: 'Flowerbeds', cost: 400, desc: 'Granny Knit approves of the tulips.' },
  { id: 'bunting', name: 'Bunting', cost: 400, desc: 'Every street, every colour, every day.' },
  { id: 'paint', name: 'Fresh Paint', cost: 500, desc: 'Every house in a brand-new colour.' },
  { id: 'statue', name: 'Hero Statue', cost: 600, desc: 'It looks a bit like you. Wearing a hood.' },
  { id: 'pond', name: 'Duck Pond', cost: 700, desc: 'Ducks not included. (Ducks arrive anyway.)' },
  { id: 'clock', name: 'Town Clock', cost: 800, desc: 'Always five minutes late, like Baker Bun.' },
  { id: 'fireworks', name: 'Firework Tower', cost: 1000, desc: 'Sparkles every evening. No confetti, promise.' },
  { id: 'treehouse', name: 'Treehouse', cost: 1200, desc: 'The best hiding place in town.' },
];
const DECOR_BY_ID = Object.fromEntries(DECORATIONS.map(d => [d.id, d]));
// -> {open: byen er ferdig (pynt og festival kan kjøpes), helpers, owned:[ids], available:[{…, canBuy}], festivals, festivalCost}
export function decorState(data) {
  const ts = townState(data), owned = Array.isArray(data?.town?.decor) ? data.town.decor.filter(id => DECOR_BY_ID[id]) : [];
  return { open: !!ts.done, helpers: ts.helpers, owned, festivals: data?.town?.festivals | 0, festivalCost: FESTIVAL_COST,
    available: DECORATIONS.filter(d => !owned.includes(d.id)).map(d => ({ ...d, canBuy: !!ts.done && ts.helpers >= d.cost })) };
}
export function buyDecoration(data, id) {
  const st = decorState(data), d = DECOR_BY_ID[id];
  if (!st.open || !d || st.owned.includes(id) || st.helpers < d.cost) return false;
  data.town.decor = [...st.owned, id];
  data.town.spent = (data.town.spent | 0) + d.cost;
  return true;
}
// «Throw a festival»: koster hjelpere, kan gjentas, og gir et hjelpemiddel (rotasjon). -> {booster, count} eller null
export const FESTIVAL_COST = 500;
export function throwFestival(data) {
  const st = decorState(data);
  if (!st.open || st.helpers < FESTIVAL_COST) return null;
  data.town.spent = (data.town.spent | 0) + FESTIVAL_COST;
  data.town.festivals = (data.town.festivals | 0) + 1;
  const booster = BOOSTER_KINDS[(data.town.festivals - 1) % BOOSTER_KINDS.length];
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

export const FOLK_NAMES = ['Pip', 'Lulu', 'Bo', 'Momo', 'Tilly', 'Ziggy', 'Nell', 'Otto', 'Bean', 'Juno', 'Kit', 'Milo', 'Poppy', 'Rex',
  'Suki', 'Toby', 'Wren', 'Ada', 'Bram', 'Coco', 'Dot', 'Eli', 'Fig', 'Gigi', 'Hugo', 'Ivy', 'Jax', 'Kiki', 'Lou', 'Mabel', 'Ned',
  'Olive', 'Pim', 'Quinn', 'Rosie', 'Sid', 'Tess', 'Uma', 'Vic', 'Wally', 'Yuki', 'Zoe', 'Alfie', 'Bibi', 'Cosmo', 'Daisy', 'Elmo',
  'Fern', 'Gus', 'Hattie', 'Iggy', 'Jojo', 'Kip', 'Lola', 'Moss', 'Nina', 'Ozzy', 'Penny', 'Rudy', 'Sunny', 'Tuck', 'Vera', 'Wilf',
  'Bun', 'Dash', 'Ellie', 'Fizz', 'Hank', 'Lark', 'Nico', 'Pom', 'Rafa', 'Tam', 'Zuzu', 'Biscuit', 'Clem', 'Dodo', 'Mops'];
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
const QUIRKS = ['Hums when nervous.', 'Says “wheee!” on every slide.', 'Has never once tied a shoelace.', 'Waves at pigeons.',
  'Sleeps with one sock on.', 'Can’t whistle, tries anyway.', 'Collects shiny buttons.', 'Sneezes in threes.', 'Talks to the fountain.',
  'Walks backwards on Tuesdays.', 'Thinks the moon is a big biscuit.', 'Knows every bench in town by name.', 'Laughs at their own jokes. Loudly.',
  'Still a little dizzy.', 'Insists the hood is a hat.', 'Owns forty-two spoons.'];
const PET_QUIRKS = { dog: p => `Never goes anywhere without ${p.name} the dog.`, cat: p => `${p.name} the cat owns them, not the other way round.`,
  duck: p => `Walks ${p.name} the duck every morning. Quack.` };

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
  const fav = `Loves ${r.pick(FAVOURITES)}.`;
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
      line: `Had a birthday party on the board! ${lineFor(s, pet)}` });
  }
  for (const id of Array.isArray(rares) ? rares : []) {
    const rr = RARES.find(x => x.id === id); if (!rr) continue;
    add({ name: rr.name, color: rr.color, rare: rr.id, line: `${rr.title}. ${rngFrom('rq:' + base + id).pick(QUIRKS)}` });
  }
  const k = Math.min(ROSTER_PER_LEVEL, total);
  for (let i = 0; i < k; i++) {
    const s = `${base}|${i}`, nm = nameFor(s), pet = petFor(s);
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
      levelId: null, levelName: '', where: 'One of the first folk you rescued!', line: lineFor(s, pet), pet, old: true });
  }
  return out;
}

// Bursdag: ≈1 av 8 baner (per forsøk), egen hash – aldri brettets RNG. Ingen på bane 1–3 (opplæring).
// -> {name, pick} | null; pick ∈ [0,1) kan brukes til å velge hvilken figur som har bursdag (deterministisk).
export const BIRTHDAY_ONE_IN = 8;
export function birthdayFor(levelId, attempt = 0, seed = '') {
  if (LEVEL_IDS.has(String(levelId)) && +levelId <= 3) return null;
  const key = `bday:${levelId}:${attempt | 0}:${seed ?? ''}`;
  if (hash32(key) % BIRTHDAY_ONE_IN !== 0) return null;
  const r = rngFrom(key);
  return { name: nameFor(key).name, pick: r.next() };
}
// Feir en bursdag: +1 hjelpemiddel (rotasjon), huskes i data.birthdays (siste 40), merker bursdagsbarnet i listen.
// -> {booster, name, count}
export const BIRTHDAYS_MAX = 40;
export function recordBirthday(data, { name, levelId, levelName = '' } = {}) {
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
      hood: e.hood in HOOD_STARS ? e.hood : 'bear', levelId: lid, levelName: s(e.levelName, 60), where: s(e.where, 120), line: s(e.line, 200),
      pet, date: s(e.date, 10) };
    if (typeof e.rare === 'string' && RARES.some(r => r.id === e.rare)) ent.rare = e.rare;
    if (e.birthday) ent.birthday = true;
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

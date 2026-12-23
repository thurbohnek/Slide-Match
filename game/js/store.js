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
import { LEVELS, CHAPTERS } from './levels.js';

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
    tour: { best: 0, stops: {} }, settings: { colorblind: false, fast: false }, storySeen: {},
  };
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

function sanitize(raw) {
  const d = defaults();
  if (!isObj(raw)) return d;
  if (isObj(raw.levels)) for (const [k, v] of Object.entries(raw.levels)) {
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
    d.tour.best = Math.max(0, num(raw.tour.best) | 0);
    if (isObj(raw.tour.stops)) for (const [k, v] of Object.entries(raw.tour.stops)) {
      if (!/^\d+$/.test(k) || !isObj(v)) continue;
      const st = { stars: Math.max(0, Math.min(3, num(v.stars) | 0)), best: Math.max(0, num(v.best)) };
      const m = cleanMastery(v.mastery); if (m.length) st.mastery = m;
      if (v.chest) st.chest = true;
      d.tour.stops[k] = st;
      if (st.stars > 0) d.tour.best = Math.max(d.tour.best, +k);
    }
  }
  if (isObj(raw.settings)) d.settings = { colorblind: !!raw.settings.colorblind, fast: !!raw.settings.fast };
  if (isObj(raw.storySeen)) for (const k of Object.keys(raw.storySeen)) if (raw.storySeen[k]) d.storySeen[k] = true;
  // utstyr som ikke (lenger) er låst opp, tas av
  const okOut = new Set(unlockedOutfits(d).map(o => o.id));
  for (const [slot, id] of Object.entries(d.outfit)) if (!okOut.has(id)) delete d.outfit[slot];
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
export const OUTFITS = [
  { id: 'scarf', name: 'Cosy Scarf', slot: 'neck', medals: 3 },
  { id: 'sunglasses', name: 'Sunglasses', slot: 'eyes', medals: 9 },
  { id: 'badge', name: 'Star Badge', slot: 'chest', medals: 18 },
  { id: 'partyhat', name: 'Party Hat', slot: 'head', medals: 30 },
  { id: 'cape', name: 'Hero Cape', slot: 'back', medals: 45 },
  { id: 'sneakers', name: 'Gold Sneakers', slot: 'feet', medals: 64 },
];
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
  return fresh;
}
export function medalsTotal(data) {
  let n = 0;
  for (const v of Object.values(data?.levels || {})) n += Array.isArray(v?.mastery) ? v.mastery.length : 0;
  for (const v of Object.values(data?.tour?.stops || {})) n += Array.isArray(v?.mastery) ? v.mastery.length : 0;
  return n;
}
export function unlockedOutfits(data) {
  const m = medalsTotal(data);
  return OUTFITS.filter(o => m >= o.medals);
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
  const res = { prevStars: cur.stars | 0, prevBest: cur.best | 0, newBest: won && score > (cur.best | 0), gainedStars: Math.max(0, (stars | 0) - (cur.stars | 0)), first: won && !(cur.stars > 0), chest: null };
  T.stops[n] = { ...cur, stars: Math.max(cur.stars | 0, stars | 0), best: won ? Math.max(cur.best | 0, score) : cur.best | 0 };
  if (won) T.best = Math.max(T.best | 0, n);
  // festivalstopp (hvert 5.): en kiste første gang det vinnes
  if (won && n % 5 === 0 && !cur.chest) {
    T.stops[n].chest = true;
    res.chest = chestItems(n / 5);
    for (const k of res.chest) addBooster(data, k, 1);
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

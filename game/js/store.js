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
  };
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

function sanitize(raw) {
  const d = defaults();
  if (!isObj(raw)) return d;
  if (isObj(raw.levels)) for (const [k, v] of Object.entries(raw.levels)) {
    if (isObj(v)) d.levels[k] = { stars: Math.max(0, Math.min(3, num(v.stars) | 0)), best: Math.max(0, num(v.best)) };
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
  return d;
}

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

export function townStage(data) {
  const n = data?.totalRescued | 0;
  return Math.max(data?.townMin | 0, TOWN_STEPS.filter(s => n >= s.at).length);
}

export function nextTownStep(data) {
  return TOWN_STEPS[townStage(data)] || null;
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

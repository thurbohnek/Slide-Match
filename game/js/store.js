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
//
// data = { levels:{[id]:{stars,best}}, daily:{[date]:{score,stars,plays}}, streak:{count,last},
//          people:[antall reddede per farge 0..5], totalRescued, hood:'bear', muted:false, seenIntro:{[id]:true} }
// Funksjonene record*/addRescued muterer data men lagrer ikke; kall save(data) etterpå.

export const KEY = 'skyv-v2';
export const HOOD_STARS = { bear: 0, bunny: 6, cat: 15, frog: 30, dino: 45, unicorn: 70 };
export const TOWN_STEPS = [
  { at: 25, id: 'houses', name: 'Husene' },
  { at: 75, id: 'square', name: 'Festplassen' },
  { at: 150, id: 'circus', name: 'Sirkusteltet' },
  { at: 300, id: 'fountain', name: 'Fontenen' },
  { at: 500, id: 'carousel', name: 'Karusellen' },
];

export function defaults() {
  return {
    levels: {}, daily: {}, streak: { count: 0, last: null }, people: [0, 0, 0, 0, 0, 0],
    totalRescued: 0, hood: 'bear', muted: false, seenIntro: {},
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
  return TOWN_STEPS.filter(s => n >= s.at).length;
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
  // hold lagringen liten: bare de siste 60 dagene
  const keys = Object.keys(data.daily).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete data.daily[k];
  return { first, prevBest, newBest: !first && score > prevBest, streak: data.streak.count };
}

export function addRescued(data, removedByColor) {
  if (Array.isArray(removedByColor)) removedByColor.forEach((n, i) => {
    if (i < data.people.length) data.people[i] += Math.max(0, n | 0);
  });
  data.totalRescued = data.people.reduce((a, b) => a + b, 0);
  return data.totalRescued;
}

// base.js – what start-up (main.js) and a running level (run.js) both use: settings, the saved run, moods. main.js calls share() once.
import * as store from './store.js';
import * as levels from './levels.js';

export let ui = null, audio = null, root = null;
export const share = o => { ({ ui, audio, root } = o); };

export const vibrate = p => { try { navigator.vibrate?.(p); } catch (e) {} };
export const wait = ms => new Promise(r => setTimeout(r, ms));

// ---- bakgrunnsmusikk: én stemning per kapittelgruppe (audio.music); ui-skjermene setter 'home' / 'town'
export const GAME_MOODS = new Set(['meadow', 'garden', 'circus', 'night', 'market', 'stroll', 'snow']);
export function moodFor(level) {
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
export const TOUR_MOODS = { seaside: 'market', orchard: 'garden', mountains: 'meadow', oldtown: 'stroll', frost: 'snow', meadows: 'garden' };
export function tourMood(level) {
  if (level.festival) return 'circus';
  let id = level.region;
  try { id = id || levels.tourRegion?.(level.tour)?.id; } catch (e) {}
  return TOUR_MOODS[id] || 'stroll';
}
// starten i løkka (A / B / A' / C) følger banen og forsøket; introen bruker samme tall, så låten går rett videre inn i spillet
export const sectionFor = (level, attempt) => ((level.tour | 0) || (level.id | 0)) + (attempt | 0);
export function musicSettings() { try { audio.music?.enable?.(settings().music !== false); } catch (e) {} }

// innstillinger (ui.data.settings): fargeblind-symboler og rask avspilling
export const settings = () => { try { return ui.data?.settings || {}; } catch (e) { return {}; } };
export const fastOn = () => !!settings().fast;
// utseendet til brettet: ui.look() ({hood, outfit, colorblind}); fargeblind fra innstillingene hvis ui ikke tar det med
export function lookNow() {
  let l = {};
  try { l = ui.look() || {}; } catch (e) {}
  return l.colorblind == null ? { ...l, colorblind: !!settings().colorblind } : l;
}

// ---- pass 8: spillet som pågår lagres (store.saveRun, egen nøkkel) og kan fortsettes etter en omlasting.
// Lagres med en gang runden er REGNET UT (før avspillingen), etter hvert hjelpemiddel, og når fanen skjules/lukkes – alltid med
// tilfeldighetens tilstand, så en omlasting aldri gir en ny sjanse på en dårlig runde. Skyvene i den påbegynte runden ligger som
// en liste (ext.slides) og gjøres om igjen, så de fortsatt kan angres.
export const runLevelId = level => (level.tour ? 't' + level.tour : level.id);
export const storedRun = () => { try { return (ui.data && store.loadRun?.(ui.data)) || null; } catch (e) { return null; } };
// banen et lagret spill hører til: slik den ble spilt (Tour-vri, Encore)
export function levelsForRun(run, given) {
  const out = [], x = run.ext || {}, m = /^(?:t|tour-)(\d+)$/.exec(String(run.levelId));
  const add = f => { try { const l = f(); if (l) out.push(l); } catch (e) {} };
  if (given) add(() => given);
  if (m) { if (x.twist) add(() => levels.tourLevel(+m[1], { twist: x.twist })); add(() => levels.tourLevel(+m[1])); }
  else { add(() => levels.LEVELS.find(l => String(l.id) === String(run.levelId))); }
  for (const l of out.slice()) add(() => levels.olderEditions?.(l)[0]);            // pass 9: spill som ble forlatt før banen ble justert
  const enc = ENGINE.encoreLevel;
  if (x.encore && typeof enc === 'function') return out.map(l => (l.encore ? l : enc(l)));
  return out;
}
export function savedRunInfo() {
  const run = storedRun(); if (!run) return null;
  const level = levelsForRun(run)[0];
  return level ? { level, levelId: run.levelId, round: run.round, rounds: run.rounds, goals: run.goals || [], savedAt: run.savedAt, run } : null;
}
export function playerBirthdayToday() {
  try { return typeof store.isPlayerBirthday === 'function' && !!ui.data && !!store.isPlayerBirthday(ui.data, new Date()); } catch (e) { return false; }
}
// A slow line, a saving player or a small phone: nothing big is fetched in advance. Judged by what has arrived so far (files out of the
// cache say nothing), and by what the browser says itself.
export function slowLine() {
  try {
    const c = navigator.connection; if (c && (c.saveData || /2g|3g/.test(c.effectiveType || ''))) return true;
    let a = Infinity, b = 0, n = 0; for (const e of performance.getEntriesByType('resource')) if (e.transferSize > 0 && e.responseEnd > 0) { a = Math.min(a, e.startTime); b = Math.max(b, e.responseEnd); n += e.transferSize; if (n > 4e5) break; }
    return n > 1e5 && n / (b - a) < 400;                    // bytes per ms = kB per s
  } catch (e) { return false; }
}
export const lean = () => navigator.deviceMemory <= 2 || slowLine();
// the engine comes with run.js (a saved Encore run waits for it, see main.js)
export const ENGINE = {};

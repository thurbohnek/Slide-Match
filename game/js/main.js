// main.js – start-up: sound, storage and the screens. Only what the home screen needs is imported here. The level itself (engine, board,
// effects, commentary, run.js) and the other screens come right after home, by dynamic import (parts.js).
// ui.js eier skjermene og lagring av fremgang (ui.result lagrer selv).

import * as figures from './figures.js';
import * as store from './store.js';
import * as levels from './levels.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { loadLogo } from './scenes.js';
import { loadIcons } from './icons.js';
import { cutsDone } from './sprites.js';
import { share, wait, musicSettings, lookNow, storedRun, savedRunInfo, playerBirthdayToday, slowLine } from './base.js';
import { ahead } from './parts.js';

let R = null;                         // run.js, once it is here
// opts.band: når musikkpaviljongen er bygd, får byens låt en tuba (leses hver takt)
const audio = createAudio({ band: () => { try { return !!ui.data?.town?.built?.includes('bandstand'); } catch (e) { return false; } } });
const root = document.getElementById('app');
// sjeldne figurer: figures må vite hvilket utseende hver id har
try { if (Array.isArray(levels.RARES)) figures.setRares?.(levels.RARES); } catch (e) { console.warn(e); }
// navn: én kilde (store.nameFor) – figures.nameFor bruker den også (byen, bursdager)
try { if (typeof store.nameFor === 'function') figures.setNamer?.(store.nameFor); } catch (e) { console.warn(e); }

// What ui.js calls. The hooks of a running level (run.js) are added in onLevelCode; until then ui.js only starts levels through its gate.
const deps = {
  figures, store, audio, levels,
  buddy: true,                        // startLevel(level, {buddy:{kind, booster}}) støttes
  // pass 7: Restart beholder en ubrukt buddy gratis (bytte = gratis, {buddy:null} = hjelpemiddelet tilbake).
  // buddyRetry: Try again / Again / Restart kan sende {buddy} som på introen. currentBuddy() -> {kind, booster, unused}|null
  buddyRetry: true,
  // pass 7 (idé #27): er det spillerens bursdag i dag? (C2: byfest, C1: hilsen)
  playerBirthday: () => playerBirthdayToday(),
  startLevel: (...a) => R.hooks.startLevel(...a),
  savedRun: savedRunInfo,             // pass 8: spillet som pågår
  // «Reset everything»: glem det som er husket i minnet her
  onReset() { R?.hooks.forget(); try { localStorage.removeItem('skyv-fxseen'); } catch (e) {} },
  // innstillinger endret (ui kaller den hvis den finnes): nytt utseende og avspillingsfart med en gang
  onSettings() { R?.hooks.applySettings(); musicSettings(); },
  onMute(m) { audio.setMuted?.(m); },
  onLevelCode(run) { R = run; Object.assign(deps, run.hooks.ui); },
};
const ui = createUI(root, deps);
share({ ui, audio, root });
// call into run.js, also before it has arrived (console and tests)
const late = name => (...a) => (R ? R.hooks[name](...a) : ui.need('level').then(() => R.hooks[name](...a)));

async function boot() {
  ahead('level');
  // pass 9: figurpakkene (rendrede deler) for hetta som er på – vent litt på dem, men aldri lenge: mangler de, vises de
  // tegnede figurene og byttes ut når pakkene er lastet (figures.js: data-f3; brettet: onPacks)
  try { await Promise.race([Promise.all([figures.loadFig?.(lookNow().hood).then(ok => { if (!ok) return; const cut = f => { try { f(); } catch (e) { console.warn(e); } };
    // sharp pieces for what is seen first: the five that walk in from the sides, and the two on the buttons. Until a piece is cut, it is shown out of a small copy of its sheet.
    cut(() => { for (let c = 0; c < 5; c++) figures.figSide(c, { __flip: c > 2 }, 5 + c, lookNow()); for (const c of [0, 1]) figures.fig(c, { face: 'happy' }, 5 + c, lookNow()); });
    setTimeout(cut, 200, () => { for (let c = 0; c < 6; c++) figures.fig(c, { face: 'happy' }, 5 + c, lookNow()); });
    return Promise.race([cutsDone(), wait(250)]); }), loadLogo()]), new Promise(r => setTimeout(r, performance.now() > 6500 ? 600 : 3500))   /* a very slow line: do not wait for them */]); } catch (e) { console.warn(e); }
  // the icon sheet comes after the figures (icons have good drawn versions); from the cache it is there within the short wait
  if (slowLine()) ui.need('level').catch(() => {}).then(() => loadIcons('icons'));      // a slow line: the level code goes first
  else try { await Promise.race([loadIcons('icons'), new Promise(r => setTimeout(r, 250))]); } catch (e) { console.warn(e); }
  // a saved Encore run needs the engine to be read
  if (storedRun()?.ext?.encore) { try { await Promise.race([ui.need('level'), wait(5000)]); } catch (e) { console.warn(e); } }
  ui.home();
  try { sessionStorage.removeItem('skyv-try'); } catch (e) {}           // the built page counts its attempts there
  musicSettings();
  try { if (!audio.music?.mood?.()) audio.music?.set?.('home'); } catch (e) {}
}

// for testing i konsollen. engine, lines: null til run.js er lastet; await __skyv.ready
window.__skyv = { get engine() { return R?.hooks.engine || null; }, ui, get session() { return R?.session || null; }, audio, wait, levels, get lines() { return R?.hooks.ui.lines || null; },
  get ready() { return ui.need('level'); }, startLevel: late('startLevel'), resumeRun: late('resumeRun'), startRehearsal: late('startRehearsal'), saveRun: () => R?.session && R.hooks.saveRunNow(R.session) };
boot();

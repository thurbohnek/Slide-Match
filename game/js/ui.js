// ui.js – alle skjermene: Hjem, Kart, Baneintro, Spill-HUD, Resultat, Dagens brett, Byen, Garderobe.
// Én skjerm om gangen, med myke overganger. All tekst på norsk bokmål.
//
// ─────────────────────────────────────────── EKSPORT ───────────────────────────────────────────
// export function createUI(rootEl, deps) -> ui
//   deps = {
//     figures, store, audio, levels,          // modulene (figures.js, store.js, audio.js, levels.js)
//     engine?,                                // valgfri: engine.js – brukes til forhåndsvisning av dagens brett
//     startLevel(level),                      // PÅKREVD: main lager state, kaller ui.game(level,state) og kobler brettet
//     onRun(), onUndo(),                      // knappene «Ferdig – kjør runden» og «Angre» i spill-skjermen
//     onLeaveGame?(),                         // kalles når spill-skjermen forlates (rydd brett/fx)
//     onLook?(look),                          // kalles når hetta byttes i garderoben: look = {hood}
//     onMute?(muted),                         // kalles når lyd slås av/på (ui kaller også audio.setMuted selv)
//     today?() -> 'YYYY-MM-DD',               // valgfri; standard er lokal dato
//   }
//
// ui = {
//   home(), map(), intro(level), daily(), town(), wardrobe(),   // vis skjerm
//   play(level)              -> viser baneintro første gang banen spilles, ellers deps.startLevel(level) direkte
//   game(level, state)       -> {boardEl, hudEl}  viser spill-skjermen; main lager brettet i boardEl
//   updateHud(state, {busy}) -> oppdater runde, poeng (teller opp), skyv-prikker, mål, knapper
//   setBusy(bool)            -> lås/åpne Ferdig/Angre mens runden spilles av
//   result(info)             -> resultatskjerm. info = {level, state, nearMiss?}
//                               (lagrer selv fremgang/dagens/reddede i store – main skal IKKE lagre dette selv;
//                               kall result() én gang per ferdig spill)
//   speak(state, res)        -> [{r,c,tileId,color,text,delay}] replikker etter en runde (main viser dem med fx.bubble)
//   boosterCount(kind)       -> beholdning av hjelpemiddel ('hammer'|'plus'|'shuffle')
//   spendBooster(kind)       -> true hvis ett ble brukt (lagres); oppdaterer knappene
//   setBoosterActive(kind,b) -> marker knappen (hammer: velg en figur)
//   offerContinue(state)     -> Promise<bool>: etter tap – «Bruk +1 skyv: én runde til?» (bare hvis man har ett)
//   showSkip(on, onSkip)     -> «Trykk hvor som helst for å hoppe over» (Festparaden)
//   deps.onBooster(kind)     -> kalles når en hjelpemiddel-knapp trykkes i spillet
//   toast(text, ms?)         -> kort melding nederst
//   roundSummary(sum|null)   -> liten stripe over knappene i ~2,5 s etter en runde (sum = engine.summarizeRound(...),
//                               valgfritt sum.banked). Tar ikke imot pekeren; all berøring fjerner den. null skjuler.
//   hintButton({left,onHint}|null) -> vis/skjul lyspære-knappen i HUD-en (vises av seg selv når deps.onHint finnes og
//                               banen ikke har opplæring). Trykk kaller onHint ?? deps.onHint; returnerer den false,
//                               trekkes ingen hint. setHints(left) -> sett telleren (da trekker ui ikke selv)
//   look()                   -> {hood, outfit:{slot:id}, colorblind} (til board.setLook / tileSvg)
//   album(opts?)             -> albumskjermen («Folk in town»); opts.from='town' gir tilbake-knapp til byen
//   isNewFriend(id)          -> true første gang noensinne en sjelden figur reddes (legges i albumet med en gang);
//                               samme figur igjen -> false. rareInfo(id) -> RARES-oppføringen
//   settings                 -> {colorblind, fast} (data.settings); bryterne kaller deps.onLook(look()) og deps.onSettings?(s)
//   Pass 3: result() lagrer også turné (recordTour), album (addRares), mestring (masteryDone+recordMastery) og
//   vinnerrekke (recordWinStreak) – alt feature-detektert mot store/levels/engine.
//   data                     -> lagrede data (store-format), current -> navn på aktiv skjerm
//   reload()                 -> les store på nytt
//   destroy()
// }
//
// export const SPEECH                         // replikker per farge: SPEECH[color][mood], mood = good|big|none|win
// export function pickLine(color, mood, seed) // én replikk
// export function roundSpeech(state, res, opts?)  // = ui.speak, men uten ui-instans
// export function shareText(level, score, stars, roundPoints[]) // «Skyv og match 9.12 ⭐⭐☆ 1 240 p» + emoji-rad
// export function goalText(goal)              // «Redd 30 røde» osv.
// export const fmt                            // 1240 -> «1 240» (hardt mellomrom)
//
// Typisk kobling i main.js:
//   const ui = createUI(document.getElementById('app'), {figures, store, audio, levels, engine,
//     startLevel(level){ state = engine.newGame(level,{continueAfterWin:!!level.continueAfterWin});
//       const {boardEl} = ui.game(level, state); board = createBoard(boardEl, {...}); board.setLook(ui.look());
//       board.setState(state); fx = createFx(boardEl); ui.updateHud(state); },
//     async onRun(){ const before = engine.cloneState(state); ui.setBusy(true);
//       const res = engine.resolveRound(state); await board.playEvents(res.events,{fx,audio});
//       for (const s of ui.speak(state,res)) setTimeout(()=>fx.bubble(x(s.c),y(s.r),s.text,1600), s.delay);
//       ui.updateHud(state,{busy:false});
//       if (state.over) setTimeout(()=>ui.result({level, state, nearMiss: state.won?null:engine.nearMiss(before)}), 900); },
//     onUndo(){ engine.undo(state); board.setState(state); ui.updateHud(state); },
//     onLeaveGame(){ board?.destroy(); fx?.destroy?.(); }, onLook(l){ board?.setLook(l); } });
//   ui.home();

import { loadIcons } from './icons.js';
import * as SC from './scenes.js';
import { cutsDone, needPack } from './sprites.js';
import { loadPart } from './parts.js';
import { lean } from './base.js';

// ─────────────────────────────────────────── hjelpere ───────────────────────────────────────────
export const NBSP = ' ';
export const fmt = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
export const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);           // 0..1 innen [a,b]
export const hash = (a, b = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return h; };
export const f1 = v => Math.round(v * 10) / 10;
export const TAU_ = Math.PI * 2;
export const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
export const COLOR_HEX = ['#ef476f', '#ffc43d', '#1fc98e', '#48b7f8', '#9a5cf0', '#ff8a4c'];
export const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Gange fra siden: fase fra tilbakelagt strekning (i figur-enheter), så føttene ikke sklir.
// Beina er strake streker hofte→fot; hofta løftes når beina er samlet, så beinlengden holder seg lik.
export const STRIDE = 11;
export function walkPose(dist, extra) {
  const sw = Math.sin(dist / STRIDE), dx = Math.abs(sw * 11);
  const by = -(Math.sqrt(25.5 * 25.5 - dx * dx) - 23);
  return { sw, by, lean: 2.5, face: 'happy', ...extra };
}

// ─────────────────────────────────────────── SVG-ikoner ───────────────────────────────────────────
const STAR_PATH = 'M12 1.8l3.1 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.4 3.6 1.5-7.1L1.7 9.2l7.2-.8z';
export const starSvg = (on, cls = '') => `<svg class="star ${on ? 'on' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path class="star-bg" d="${STAR_PATH}"/><path class="star-fg" d="${STAR_PATH}"/></svg>`;
export const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bulb: '<svg data-ic="bulb" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8a6.6 6.6 0 0 0-3.9 11.9c.8.6 1.2 1.4 1.2 2.3v.6h5.4V17c0-.9.4-1.7 1.2-2.3A6.6 6.6 0 0 0 12 2.8z" fill="#ffd34d" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9.4 19.4h5.2M10.2 21.6h3.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M10.4 13.6c0-2 .6-3 1.6-3s1.6 1 1.6 3" fill="none" stroke="#b86d00" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="9.6" cy="7.4" rx="1.3" ry="2" fill="#fff" opacity=".7" transform="rotate(30 9.6 7.4)"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  lock: '<svg data-ic="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  grid: '<svg data-ic="board" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.6" fill="currentColor"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><circle cx="18" cy="6" r="2.6" fill="currentColor"/><circle cx="6" cy="18" r="2.6" fill="currentColor"/><circle cx="18" cy="18" r="2.6" fill="currentColor"/><path d="M6 6l6 6 6-6M6 18l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M12 12.4l1.2 2.4 2.6.3-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.3z" fill="currentColor"/></svg>',
  town: '<svg data-ic="town" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 20.5h19M4 20.5V11l5-4 5 4v9.5M14 20.5v-7h6.5v7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/><path d="M7.5 20.5v-4h3v4" fill="currentColor"/></svg>',
  hood: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="6" cy="5.6" r="2.6" fill="currentColor"/><circle cx="18" cy="5.6" r="2.6" fill="currentColor"/><ellipse cx="12" cy="14" rx="5" ry="4.6" fill="currentColor" opacity=".45"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M5 15.5V6.5A2.5 2.5 0 0 1 7.5 4h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  // pass 8 (C1): hjelpemidlene fylt i to toner (som kisten og kronen), like tydelige på kort, mørk bunn og honning-knapp
  hammer: '<svg data-ic="hammer" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-35 12 12)" stroke-width="1.4" stroke-linejoin="round"><rect x="10.3" y="9" width="3.4" height="13.4" rx="1.6" fill="#d99a55" stroke="#8a5a2b"/><rect x="4.4" y="3" width="15.2" height="7.6" rx="2.2" fill="#8fb0cf" stroke="#46607c"/><path d="M6.6 5.2h7" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/></g></svg>',
  plus: '<svg data-ic="plus" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffc43d" stroke="#8a4b00" stroke-width="1.5"/><path d="M5.8 12.2h5.4M8.5 9.5v5.4" stroke="#5a3000" stroke-width="2.4" stroke-linecap="round"/><path d="M13.9 9.6l2.4-1.7v8.6" fill="none" stroke="#5a3000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  round: '<svg data-ic="round" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#3fd7a2" stroke="#0d6b4a" stroke-width="1.5"/><path d="M17.3 9.4A6 6 0 1 0 18 12" fill="none" stroke="#06432d" stroke-width="2.1" stroke-linecap="round"/><path d="M18.4 6.2v3.6h-3.6" fill="none" stroke="#06432d" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 9.8v4.4M9.8 12h4.4" stroke="#06432d" stroke-width="1.9" stroke-linecap="round"/></svg>',
  noUndo: '<svg data-ic="noundo" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4.6 9H14a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 21L20 3" stroke="#ef476f" stroke-width="2.8" stroke-linecap="round"/></svg>',
  shuffle: '<svg data-ic="shuffle" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 17h3.4c4.6 0 6.6-10 11.2-10h3M18 3.8L21.2 7 18 10.2" stroke="#1d5f9e" stroke-width="4.4"/><path d="M2.8 17h3.4c4.6 0 6.6-10 11.2-10h3M18 3.8L21.2 7 18 10.2" stroke="#5db8fa" stroke-width="2.2"/><path d="M2.8 7h3.4c4.6 0 6.6 10 11.2 10h3M18 13.8l3.2 3.2-3.2 3.2" stroke="#a3224a" stroke-width="4.4"/><path d="M2.8 7h3.4c4.6 0 6.6 10 11.2 10h3M18 13.8l3.2 3.2-3.2 3.2" stroke="#ff7d9d" stroke-width="2.2"/></g></svg>',
  chest: '<svg data-ic="chest" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5h18v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z" fill="#c98b4b" stroke="#8a5a2b" stroke-width="1.4"/><path d="M3 10.5V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v2.5z" fill="#e2a865" stroke="#8a5a2b" stroke-width="1.4"/><rect x="10" y="9" width="4" height="5" rx="1" fill="#f4a72c" stroke="#8a5a2b" stroke-width="1.2"/></svg>',
  crown: '<svg data-ic="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18.5l-1-10 5.5 4L12 4.5l4.5 8 5.5-4-1 10z" fill="#f4a72c" stroke="#8a4b00" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="1.7" fill="#fff3c4"/></svg>',
  flame: '<svg data-ic="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c1 3.6 5.6 5.8 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.6 1.4-4 2.4-5 .2 1.6 1 2.6 2 3 0-3.6-.2-6.2 1.2-9z" fill="#ff8a4c"/><path d="M12 12c.6 1.6 2.6 2.4 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.6 1.4-2.6 2.6-4.6z" fill="#ffc43d"/></svg>',
};
export const ALBUM_SVG = '<svg data-ic="album" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18.5" rx="2.6" fill="currentColor" opacity=".25"/><rect x="4" y="3" width="16" height="18.5" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="3.2" fill="currentColor"/><path d="M7.4 17.6c.8-2.4 2.6-3.6 4.6-3.6s3.8 1.2 4.6 3.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
export const FLAG_SVG = '<svg data-ic="flag" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 21.5V3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M6.5 3.6h12l-2.8 4.2 2.8 4.2h-12z" fill="#ef476f" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="11.6" cy="7.8" r="1.6" fill="#fff3c4"/></svg>';

export function createUI(rootEl, deps = {}) {
  const F = deps.figures, S = deps.store, A = deps.audio || {}, LV = deps.levels || {};
  const LEVELS = LV.LEVELS || [], CHAPTERS = LV.CHAPTERS || [];
  needPack('look');                                                             // pass9 LOOK: the pointing glove (10 KB)
  const icons2 = () => { if (cur && cur.name !== 'home') setTimeout(icons2, 3000); else loadIcons('icons2'); }; setTimeout(icons2, 9000);   // pass9: souvenirs can wait (drawn fallback); the main sheet: main.js, after the figures
  if (!F || !S) throw new Error('createUI: deps.figures and deps.store are required');
  const today = () => (deps.today ? deps.today() : S.todayStr ? S.todayStr() : new Date().toISOString().slice(0, 10));
  const snd = (name, ...a) => { try { A[name]?.(...a); } catch (e) {} };

  const data = S.load();
  try { A.setMuted?.(!!data.muted); } catch (e) {}
  // ── pass8 C2: save safety. Another tab may have saved newer progress (rev/epoch from store.js): take it in before
  // writing, never overwrite it. `data` keeps its identity (other modules hold it). A failed save is told once.
  const SKEY = S.KEY || 'skyv-v2';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const takeOver = d => { if (d && d !== data) { for (const k of Object.keys(data)) delete data[k]; Object.assign(data, d); } return data; };
  const mergeStored = () => {
    if (typeof S.mergeSaves !== 'function') return false;
    let o = null; try { o = JSON.parse(lsGet(SKEY) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') return false;
    if ((o.epoch ?? 0) === (data.epoch ?? 0) && !((+o.rev || 0) > (+data.rev || 0))) return false;
    try { takeOver(S.mergeSaves(data, S.load())); return true; } catch (e) { console.error(e); return false; }
  };
  let canSave = lsSet('skyv-probe', '1'), saveTold = false;
  try { localStorage.removeItem('skyv-probe'); } catch (e) {}
  const persist = () => {
    mergeStored();
    const ok = S.save(data) !== false; canSave = ok;
    if (!ok && !saveTold) { saveTold = true; queueMicrotask(() => { try { toast('Progress can’t be saved in this view.', 5000); } catch (e) {} }); }
    return ok;
  };
  // ── pass 3: innstillinger, antrekk, by-prosjekter, album, mestring, rekke, turné (alt feature-detect mot store/levels) ──
  const settings = () => (data.settings && typeof data.settings === 'object' ? data.settings : (data.settings = { colorblind: false, fast: false }));
  const look = () => ({ hood: data.hood || 'bear', outfit: { ...(data.outfit && typeof data.outfit === 'object' ? data.outfit : {}) }, colorblind: !!settings().colorblind });
  const fnS = name => typeof S[name] === 'function';
  const RARES = () => (Array.isArray(LV.RARES) ? LV.RARES : []);
  const rareById = id => RARES().find(r => r.id === id) || null;
  const albumCount = id => (data.album?.[id] | 0);
  const albumKnown = () => RARES().filter(r => albumCount(r.id) > 0);
  const winStreak = () => Math.max(0, data.winStreak | 0);
  const tourOK = () => typeof LV.tourLevel === 'function';
  const tourUnlocked = () => {
    if (!tourOK()) return false;
    if (fnS('tourUnlocked')) { try { return !!S.tourUnlocked(data); } catch (e) {} }
    const last = LEVELS[LEVELS.length - 1]; return !!last && (data.levels?.[last.id]?.stars | 0) > 0;
  };
  const tourBest = () => Math.max(0, data.tour?.best | 0);
  const tourNext = () => tourBest() + 1;
  // pass8 C2: the stop with the road the player chose (A: tourLevelFor / tourGate)
  const tourLevelAt = n => { try { return fnS('tourLevelFor') ? S.tourLevelFor(data, n) : LV.tourLevel(n); } catch (e) { console.error(e); return null; } };
  const tourGate = () => { try { return fnS('tourGate') ? S.tourGate(data) : null; } catch (e) { return null; } };
  // «Choose your road»: two twists for the next stop. Not at a festival, and not while that very stop is half played.
  function roadHtml(n) {
    if (!fnS('tourChoice') || !fnS('tourTwistFor') || tourGate()) return '';
    let two = null, on = null; try { two = S.tourChoice(data, n); on = S.tourTwistFor(data, n); } catch (e) {}
    if (!two || savedRun()?.level?.tour === n) return '';
    return `<div class="m8-road ${SC.sign3d() ? 'has-sign' : ''}" role="group" aria-label="Choose your road to stop ${n}"><p>${SC.sign3d()}<span>Choose your road</span></p>${two.map(id => { const t = LV.TOUR_TWISTS?.[id] || { name: id, text: '' }; return `<button type="button" data-road="${esc(id)}" aria-pressed="${id === on}"><b>${esc(t.name)}</b><small>${esc(t.text)}</small></button>`; }).join('')}</div>`;
  }
  function wireRoad(scope, n, then) {
    for (const b of $$(scope, '[data-road]')) b.addEventListener('click', () => {
      try { if (!S.setTourChoice(data, n, b.dataset.road)) return; } catch (e) { return; }
      persist(); snd('snap');
      for (const x of $$(scope, '[data-road]')) x.setAttribute('aria-pressed', String(x === b));
      then?.(tourLevelAt(n));
    });
  }
  // vinter (kapittel 11 «Snow Day» og snødekte turnéstopp): level.winter / chapter.winter, eller snø i utlegget
  const chWinter = ch => !!ch && (!!ch.winter || /snow|winter|frost|ice/i.test(ch.name || '') || LEVELS.some(l => l.chapter === ch.id && l.winter));
  const isWinter = level => !!level && !level.daily && (!!level.winter || (!level.tour && chWinter(CHAPTERS.find(c => c.id === level.chapter))));
  const WINTER_COL = '#5fb4e6';
  const chColor = ch => (chWinter(ch) ? WINTER_COL : COLOR_HEX[((ch?.id | 0) - 1 + 6) % 6]);
  const BOOST = S.BOOSTERS || { hammer: { name: 'Hammer' }, plus: { name: '+1 Slide' }, shuffle: { name: 'Shuffle' } };
  const BKINDS = Object.keys(BOOST);
  const bcount = k => (data.boosters?.[k] | 0);
  // «Hammer, 2 × Shuffle, 3 × +1 Slide» – like hjelpemidler telles sammen
  const itemsText = items => { const c = new Map(); for (const k of items) c.set(k, (c.get(k) || 0) + 1);
    return [...c].map(([k, n]) => ((n > 1 ? `${n} × ` : '') + (BOOST[k]?.name || k)).replace(/ /g, NBSP)).join(', '); };
  // kister for stjerner som er tjent (også fra eldre lagring) åpnes og legges i beholdningen
  function openChests() {
    let got = [];
    try { got = S.claimChests ? S.claimChests(data) : []; } catch (e) { got = []; }
    if (got.length) persist();
    return got;
  }

  // første berøring låser opp lyden
  const unlock = () => { snd('unlock'); };
  rootEl.addEventListener('pointerdown', unlock, { passive: true });
  rootEl.addEventListener('keydown', unlock);
  // pass 6: fokusringen bare for tastatur – berøring/mus skrur den av, Tab/piltaster skrur den på (.kbd-nav på roten)
  let kbdNav = false;
  const setKbd = on => { if (kbdNav === on) return; kbdNav = on; rootEl.classList.toggle('kbd-nav', on); };
  const onKeyMode = e => { if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Escape'].includes(e.key) && !e.ctrlKey && !e.metaKey) setKbd(true); };
  const onPtrMode = () => setKbd(false);
  document.addEventListener('keydown', onKeyMode, true);
  document.addEventListener('pointerdown', onPtrMode, true);

  rootEl.classList.add('app');
  // pass8 C2: Auto / Light / Dark. Its own small key (a device preference, not progress). Style.css reads :root[data-theme].
  const THEMES = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']];
  let theme = lsGet('skyv-theme'); if (theme !== 'light' && theme !== 'dark') theme = 'auto';
  const setTheme = t => {
    theme = t; if (t === 'auto') { delete document.documentElement.dataset.theme; try { localStorage.removeItem('skyv-theme'); } catch (e) {} }
    else { document.documentElement.dataset.theme = t; lsSet('skyv-theme', t); }
  };
  setTheme(theme);
  const paintCb = () => rootEl.classList.toggle('cb', !!settings().colorblind);
  paintCb();
  queueMicrotask(() => applyMusic());
  const stage = document.createElement('div'); stage.className = 'stage';
  const toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
  // skjermleser: en høflig aria-live-region (ui.announce) – egen, så toasts og hint ikke krangler om den
  const liveEl = document.createElement('div'); liveEl.className = 'sr'; liveEl.setAttribute('role', 'status'); liveEl.setAttribute('aria-live', 'polite'); liveEl.setAttribute('aria-atomic', 'true');
  rootEl.append(stage, toastEl, liveEl);
  // pass9 SCENES: one fixed picture behind all screens; each screen says which place it is in
  const scene = SC.sceneLayer(rootEl);
  const sceneOf = level => SC.levelScene(level, level?.tour ? regionAt(level.tour)?.id : null, isWinter(level));
  let liveTimer = 0;
  function announce(text) {
    const t = String(text ?? '').trim(); if (!t) return;
    clearTimeout(liveTimer); liveEl.textContent = '';
    liveTimer = setTimeout(() => { liveEl.textContent = t; }, 60);      // tømt først: samme tekst to ganger leses også opp
  }

  // ── animasjonsløkke: én rAF for alt, går bare når noe er aktivt ──
  const anims = new Set(); let raf = 0;
  function loop(now) {
    raf = 0;
    for (const fn of [...anims]) { let r; try { r = fn(now); } catch (e) { console.error(e); r = false; } if (r === false) anims.delete(fn); }
    if (anims.size) raf = requestAnimationFrame(loop);
  }
  function anim(fn, scope) {
    anims.add(fn); if (!raf) raf = requestAnimationFrame(loop);
    const stop = () => anims.delete(fn);
    if (scope) scope.cleanups.push(stop);
    return stop;
  }
  const later = (scope, fn, ms) => { const id = setTimeout(fn, ms); scope.cleanups.push(() => clearTimeout(id)); return id; };

  // ── skjermbytte med myk overgang ──
  let cur = null;
  const ORDER = { home: 0, daily: 1, town: 1, wardrobe: 1, map: 1, tour: 1, album: 2, intro: 2, game: 3, result: 4 };
  const SCREEN_MOOD = { home: 'home', map: 'home', wardrobe: 'home', album: 'home', tour: 'home', daily: 'home', intro: 'home', town: 'town' };
  function mount(name, html, opts = {}) {
    const prev = cur;
    if (prev && prev.name === 'game' && name !== 'game') { try { deps.onLeaveGame?.(); } catch (e) { console.error(e); } }
    const el = document.createElement('section');
    el.className = `screen screen-${name}`;
    el.innerHTML = html;
    const scope = { name, el, cleanups: [], data: {} };
    const back = opts.back ?? (prev ? (ORDER[name] ?? 1) < (ORDER[prev.name] ?? 1) : false);
    el.style.setProperty('--dir', back ? -1 : 1);
    if (prev) {
      for (const f of prev.cleanups.splice(0)) try { f(); } catch (e) {}
      const r = prev.el.getBoundingClientRect();
      prev.el.style.setProperty('--dir', back ? -1 : 1);
      prev.el.style.position = 'fixed'; prev.el.style.top = r.top + 'px'; prev.el.style.left = r.left + 'px'; prev.el.style.width = r.width + 'px';
      prev.el.classList.add('is-leaving'); prev.el.setAttribute('aria-hidden', 'true'); prev.el.inert = true;
      const old = prev.el; setTimeout(() => old.remove(), reduced() ? 160 : 420);
      el.classList.add('is-entering');
    }
    stage.appendChild(el);
    // bakgrunnsmusikk (audio.music fra B): rolig «home» på menyene, «town» i byen; spill/resultat styres av main
    // pass 8 (charm 5): introen har banens egen stemning (opts.mood = {mood, section}), så melodien går rett over i spillet
    { const om = opts.mood && typeof opts.mood === 'object' ? opts.mood : null, mood = om?.mood || SCREEN_MOOD[name]; if (mood) { try { om?.mood ? A.music?.set?.(mood, om.section != null ? { section: om.section } : undefined) : A.music?.set?.(mood); } catch (e) {} } }
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    if (prev) { void el.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-entering'))); }
    cur = scope;
    if (!prev) { const bt = rootEl.querySelector('.boot');   // the loading picture from index.html: its sky and grass stay underneath until the landscape has faded in
      if (bt && name === 'home') { bt.textContent = ''; bt.style.zIndex = -1; rootEl.prepend(bt); bt.setAttribute('aria-hidden', 'true'); bt.removeAttribute('role'); setTimeout(() => bt.remove(), 1200); } else bt?.remove(); }
    try { rootEl.classList.toggle('sc-home-on', name === 'home'); if (opts.scene) scene.place(opts.scene, opts.sceneQuiet); else if (name !== 'home') scene.none(); } catch (e) { console.error(e); }
    // fokus: hovedknappen der skjermen har en (intro, resultat), ellers overskriften
    const pf = opts.focus && el.querySelector(opts.focus);
    const h = el.querySelector('h1,h2');
    if (pf && prev) { try { pf.focus({ preventScroll: true, focusVisible: kbdNav }); } catch (e) {} }
    else if (h && prev) { h.tabIndex = -1; try { h.focus({ preventScroll: true, focusVisible: false }); } catch (e) {} }
    queueMicrotask(syncHist);
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled && !b.dataset.silent) snd('ui'); });
    return scope;
  }
  const $ = (scope, sel) => scope.el.querySelector(sel);
  const $$ = (scope, sel) => [...scope.el.querySelectorAll(sel)];
  function go(name, opts) {
    const m = { home, map, town, wardrobe, album, daily, tour: tourJourney }[name] || home;
    m(opts);
  }

  // ── ark (innstillinger, pause, fortsett?): fokus fanges i arket, Esc lukker, fokus tilbake dit det var ──
  // sheetCtl(scope, sheetEl, {initial, onOpen, onClose, back}) -> {open(), close(why), isOpen}
  //   back(): hva tilbake-knappen (popstate) gjør mens arket er åpent (standard: lukk)
  const openSheets = [];
  function sheetCtl(scope, sheet, o = {}) {
    let opener = null, timer = 0;
    const card = sheet.querySelector('.sheet-card') || sheet;
    const focusables = () => [...card.querySelectorAll('button,[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')]
      .filter(x => !x.disabled && !x.hidden && x.offsetParent !== null);
    const onKey = e => {
      if (openSheets[openSheets.length - 1] !== ctl) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ctl.close('esc'); return; }
      if (e.key === 'Tab') {
        const f = focusables(); if (!f.length) { e.preventDefault(); return; }
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
      }
    };
    const others = () => [...scope.el.children].filter(x => x !== sheet && !x.classList.contains('sheet'));
    const ctl = {
      get isOpen() { return !sheet.hidden && sheet.classList.contains('on'); },
      back: o.back || null,
      open() {
        if (ctl.isOpen) return;
        clearTimeout(timer);
        opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
        sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add('on');
        for (const x of others()) x.inert = true;
        openSheets.push(ctl);
        document.addEventListener('keydown', onKey, true);
        const first = (o.initial && card.querySelector(o.initial)) || focusables()[0];
        try { first?.focus({ preventScroll: true }); } catch (e) {}
        try { o.onOpen?.(); } catch (e) { console.error(e); }
        syncHist();
      },
      close(why) {
        const i = openSheets.indexOf(ctl);
        if (i < 0 && sheet.hidden) return;
        if (i >= 0) openSheets.splice(i, 1);
        document.removeEventListener('keydown', onKey, true);
        sheet.classList.remove('on');
        timer = setTimeout(() => { if (!sheet.classList.contains('on')) sheet.hidden = true; }, 260);
        if (!openSheets.length) for (const x of others()) x.inert = false;      // ark oppå ark: det under er fortsatt åpent
        const back = (opener && opener.isConnected && !opener.disabled ? opener : null) || o.restore?.();
        if (back && back.isConnected && !back.disabled) { try { back.focus({ preventScroll: true }); } catch (e) {} }
        try { o.onClose?.(why); } catch (e) { console.error(e); }
        syncHist();
      },
    };
    scope.cleanups.push(() => { const i = openSheets.indexOf(ctl); if (i >= 0) openSheets.splice(i, 1); document.removeEventListener('keydown', onKey, true); clearTimeout(timer); });
    return ctl;
  }

  // ── tilbake-knappen (Android / nettleser): én «vakt»-oppføring i historikken når vi ikke står på Hjem uten ark ──
  // Stakken blir aldri dypere enn én ekstra oppføring: pushState uten URL (virker også i sandkasse-iframe med opak
  // origin), popstate tar ett logisk steg tilbake og legger vakten inn igjen om vi fortsatt ikke er på Hjem.
  // Navigerer ui selv tilbake til Hjem, fjernes vakten med history.back() (den popstate-en ignoreres).
  const H = { ok: false, armed: false, ignore: 0, pendingPush: false };
  try { H.ok = typeof history !== 'undefined' && typeof history.pushState === 'function' && !deps.noHistory; } catch (e) { H.ok = false; }
  let backHold = 0;   // pass8 C2: right after Back landed on Home the guard stays for a moment, so a double press doesn't leave the game
  const wantGuard = () => !!cur && (cur.name !== 'home' || performance.now() < backHold || openSheets.length > 0 || backSteps.some(e => e.scope === cur));
  function pushGuard() {
    try { history.pushState({ skyv: 1 }, ''); H.armed = true; } catch (e) { H.ok = false; }
  }
  function syncHist() {
    if (!H.ok) return;
    const want = wantGuard();
    if (want && !H.armed) { if (H.ignore > 0) H.pendingPush = true; else pushGuard(); }
    else if (!want && H.armed) {
      H.armed = false; H.pendingPush = false; H.ignore++;
      try { history.back(); } catch (e) { H.ignore--; }
    } else if (!want) H.pendingPush = false;
  }
  // pass 6: ekstra tilbake-steg som ikke er ark (f.eks. byens folk-kort): pushBackStep(scope, fn) -> fjern().
  // Tilbake-knappen kaller det siste steget for skjermen som vises (og fjerner det) før den går ut av skjermen.
  const backSteps = [];
  function pushBackStep(scope, fn) {
    if (!scope || typeof fn !== 'function') return () => {};
    const e = { scope, fn };
    backSteps.push(e);
    const off = () => { const i = backSteps.indexOf(e); if (i >= 0) { backSteps.splice(i, 1); syncHist(); } };
    scope.cleanups?.push(off);
    queueMicrotask(syncHist);
    return off;
  }
  const topBackStep = () => { for (let i = backSteps.length - 1; i >= 0; i--) if (backSteps[i].scope === cur) return backSteps[i]; return null; };
  function backStep() {
    const top = openSheets[openSheets.length - 1];
    if (top) { if (top.back) top.back(); else top.close('back'); return; }
    if (!cur) return;
    const bs = topBackStep();
    if (bs) { backSteps.splice(backSteps.indexOf(bs), 1); try { bs.fn(); } catch (e) { console.error(e); } return; }
    if (cur.name === 'game') {
      // hammeren først (som Esc): tilbake avbryter valget, menyen kommer på neste trykk
      const d = cur.data;
      if (d.hintKind === 'hammer' && typeof d.hintCancel === 'function') { const fn = d.hintCancel; hint(null); try { fn(); } catch (e) { console.error(e); } return; }
      d.openMenu?.(); return;
    }
    if (cur.name === 'result') {
      const l = cur.data.level;
      const leave = () => { if (l?.daily) daily({ back: true }); else if (l?.tour) tourJourney({ back: true }); else map({ back: true }); };
      if (cur.data.beforeLeave?.(leave)) return;
      leave(); return;
    }
    if (cur.name === 'home') return;
    const b = cur.el.querySelector('[data-back]');
    go(b?.dataset.back || 'home', { back: true });
  }
  const onPop = () => {
    if (!H.ok) return;
    if (H.ignore > 0) { H.ignore--; if (H.pendingPush && wantGuard()) { H.pendingPush = false; pushGuard(); } return; }
    H.armed = false;
    const was = cur?.name;
    try { backStep(); } catch (e) { console.error(e); }
    if (cur?.name === 'home' && was !== 'home') { backHold = performance.now() + 700; setTimeout(syncHist, 760); }
    syncHist();
  };
  if (H.ok) addEventListener('popstate', onPop);

  // pass8 C2: progress made in another tab shows up here too (storage event; frozen tabs check when they come back).
  // Never in the middle of a level: there the next persist() merges.
  const syncTabs = () => {
    if (cur && (cur.name === 'game' || cur.name === 'result' || cur.name === 'intro')) return;
    if (!mergeStored()) return;
    try { paintCb(); applyMusic(); A.setMuted?.(!!data.muted); deps.onLook?.(look()); } catch (e) { console.error(e); }
    if (cur && !openSheets.length) go(cur.name, { back: true, quiet: true });
  };
  const onStorage = e => { if (e.key === SKEY && e.newValue) syncTabs(); };
  const onSeen = () => { if (!document.hidden) syncTabs(); };
  addEventListener('storage', onStorage); addEventListener('pageshow', onSeen); document.addEventListener('visibilitychange', onSeen);

  let toastTimer = 0;
  // pass 6: kiste-melding som et lite kort med de tre hjelpemidlene og antallet (i stedet for en lang setning)
  function chestToast(chests, ms = 3800, o = {}) {
    const list = Array.isArray(chests) ? chests : [];
    const items = list.flatMap(c => (Array.isArray(c?.items) ? c.items : []));
    if (!items.length) return;
    const cnt = new Map(); for (const k of items) cnt.set(k, (cnt.get(k) || 0) + 1);
    const head = list.length === 1 ? 'Chest opened!' : `${list.length} chests opened!`;
    const html = `<span class="tc-head">${ICON.chest}<b>${head}</b></span><span class="tc-items">${[...cnt].map(([k, n]) =>
      `<span class="tc-it">${ICON[k] || ''}<b>+${n}</b><small>${esc(BOOST[k]?.name || k)}</small></span>`).join('')}</span>`;
    toast(`${head} ${itemsText(items)}`, ms, { html, card: true, bottom: !!(o.flyTo || o.bottom) });
    // pass7 C2: kortet står nederst (ikke over tellerne), og etter 1,5 s flyr gavene inn i ryggsekk-brikken som teller opp
    const chip = o.flyTo; if (!chip) return;
    const nb = chip.querySelector('b'), to0 = Number(String(nb?.textContent || '0').replace(/\D/g, '')) | 0, from0 = Math.max(0, to0 - items.length);
    if (nb) nb.textContent = String(from0);
    const sc = cur;
    setTimeout(() => {
      if (cur !== sc || !chip.isConnected) { if (nb) nb.textContent = String(to0); return; }
      const its = [...toastEl.querySelectorAll('.tc-it svg')], tr = chip.getBoundingClientRect();
      let landed = 0;
      const land = () => { landed++; if (nb) nb.textContent = String(Math.min(to0, from0 + Math.round(items.length * landed / Math.max(1, its.length)))); chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); snd('pop'); };
      if (!its.length || reduced() || !document.body.animate) { if (nb) nb.textContent = String(to0); return; }
      its.forEach((s, i) => {
        const r = s.getBoundingClientRect(), f = document.createElement('span');
        f.className = 'chest-fly'; f.innerHTML = s.outerHTML; f.style.left = `${r.left}px`; f.style.top = `${r.top}px`; f.style.width = `${r.width}px`; f.style.height = `${r.height}px`;
        document.body.appendChild(f);
        const dx = tr.left + tr.width / 2 - (r.left + r.width / 2), dy = tr.top + tr.height / 2 - (r.top + r.height / 2);
        const an = f.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .4}px,${dy * .4 - 40}px) scale(1.2)`, opacity: 1, offset: .4 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .8 }], { duration: 800, delay: i * 140, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'backwards' });
        an.onfinish = () => { f.remove(); land(); }; an.oncancel = () => f.remove();
      });
      setTimeout(() => { if (nb) nb.textContent = String(to0); }, 800 + its.length * 140 + 400);
    }, 1500);
  }
  function toast(text, ms = 2200, o = {}) {
    o = o || {};
    // hammer-modus vises som et banner over brettet (ui.hint) – den gamle toasten fra main er overflødig
    if (gameScope?.data?.hintKind === 'hammer' && /bonk|tap the figure/i.test(String(text))) return;
    // i spillet uten ark: samme sted som hint-banneret (ett sted for beskjeder) – med mindre et hint/opplæring står der
    if (!o.html && gameScope && cur === gameScope && !openSheets.length && (gameScope.data.hintKind === 'toast' || (!gameScope.data.hintKind && !gameScope.data.hintText))) {
      hint(String(text), { ms: Math.min(ms, 2600), kind: 'toast' }); return;
    }
    // med et ark åpent: øverst, så den aldri dekker knappene i arket
    const top = openSheets.length > 0;
    // i spillet: over knapperaden, så den ikke dekker Ferdig/Angre
    const dock = !top && gameScope && gameScope.el.querySelector('.dock');
    let rsum = !top && gameScope?.data?.sumOn ? gameScope.el.querySelector('.round-sum') : null;
    if (rsum && !['dock', 'below', 'over'].includes(rsum.dataset.at)) rsum = null;
    // pass 6: andre skjermer – over den klebrige knapperaden (intro/resultat), ellers øverst (aldri oppå hovedknappen)
    const other = !top && cur && !(gameScope && cur === gameScope);
    const bar = other ? cur.el.querySelector('.actionbar') : null;
    const barTop = bar ? bar.getBoundingClientRect().top + 12 : 0;
    const atTop = other && !o.bottom && !(bar && barTop > 0 && barTop < innerHeight);
    toastEl.classList.toggle('top', top || atTop);
    toastEl.style.bottom = top || atTop ? '' : rsum ? Math.max(18, innerHeight - rsum.getBoundingClientRect().top + 8) + 'px'
      : dock ? Math.max(18, innerHeight - dock.getBoundingClientRect().top + 10) + 'px'
      : bar ? Math.max(18, innerHeight - barTop + 8) + 'px' : '';
    toastEl.classList.toggle('card', !!o.card);
    if (o.html) { toastEl.innerHTML = o.html; toastEl.setAttribute('aria-label', String(text)); } else { toastEl.textContent = text; toastEl.removeAttribute('aria-label'); }
    toastEl.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms);
  }

  function setMuted(b) {
    data.muted = !!b; persist();
    try { A.setMuted?.(data.muted); } catch (e) {}
    try { deps.onMute?.(data.muted); } catch (e) {}
    for (const btn of rootEl.querySelectorAll('[data-sound]')) paintSound(btn);
  }
  function paintSound(btn) {
    if (btn.dataset.sound === 'label') {
      // en bryter som de andre innstillingene (ikke en løs knapp)
      btn.classList.add('toggle'); btn.setAttribute('role', 'switch'); btn.type = 'button';
      btn.innerHTML = `<span class="tg-txt"><b>Sound</b><small>Music and sound effects</small></span><i class="tg" aria-hidden="true"></i>`;
      btn.setAttribute('aria-checked', String(!data.muted));
      btn.removeAttribute('aria-pressed'); btn.removeAttribute('aria-label');
      return;
    }
    btn.innerHTML = data.muted ? ICON.soundOff : ICON.soundOn;
    btn.setAttribute('aria-label', data.muted ? 'Turn sound on' : 'Turn sound off');
    btn.setAttribute('aria-pressed', String(!data.muted));
  }
  function wireSound(scope) {
    for (const b of $$(scope, '[data-sound]')) { paintSound(b); b.addEventListener('click', () => { setMuted(!data.muted); if (!data.muted) snd('ui'); }); }
  }

  // ── innstillinger (pass 3): fargeblind-symboler og rask avspilling, lagres i data.settings ──
  const SETTINGS = [
    { k: 'music', name: 'Music', sub: 'Gentle tunes in the background', def: true },
    { k: 'colorblind', name: 'Colour-blind symbols', sub: 'A clear symbol for every colour' },
    { k: 'fast', name: 'Fast playback', sub: 'Rounds play out quicker' },
  ];
  const settingsToggles = (cls = '') => SETTINGS.map(o => `<button class="btn toggle ${cls}" type="button" role="switch" aria-checked="false" data-set="${o.k}">
      <span class="tg-txt"><b>${o.name}</b><small>${o.sub}</small></span><i class="tg" aria-hidden="true"></i></button>`).join('');
  const setOn = k => { const v = settings()[k]; return v == null ? !!SETTINGS.find(o => o.k === k)?.def : !!v; };
  const paintSetting = b => b.setAttribute('aria-checked', String(setOn(b.dataset.set)));
  // musikk av/på (B: audio.music.enable); standard på, men starter først etter første trykk (audio sørger for det)
  const applyMusic = () => { try { A.music?.enable?.(setOn('music')); } catch (e) {} };
  // pass 7 (C1): spillerens bursdag (idé #27) – måned + dag, valgfritt, bare lagret på enheten (store.setPlayerBirthday)
  const playerBday = () => { let b = null; try { b = fnS('playerBirthday') ? S.playerBirthday(data) : data.playerBirthday; } catch (e) { b = data.playerBirthday; }
    return b && (b.month | 0) >= 1 && (b.month | 0) <= 12 && (b.day | 0) >= 1 && (b.day | 0) <= 31 ? { month: b.month | 0, day: b.day | 0 } : null; };
  const daysIn = m => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][(m | 0) - 1] || 31;
  function birthdaySetHtml() {
    const b = playerBday();
    return `<div class="bday-set" role="group" aria-label="Your birthday">
      <p class="bs-t">${PARTY_SVG}<span><b>Your birthday</b><small>Optional. On the day, the town throws you a party! Only saved on this device.</small></span></p>
      <div class="bs-row"><select class="bs-sel" data-bs="day" aria-label="Day"><option value="">Day</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${b?.day === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
        <select class="bs-sel" data-bs="month" aria-label="Month"><option value="">Month</option>${MONTH.map((m, i) => `<option value="${i + 1}" ${b?.month === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select>
        <button class="btn small bs-clear" type="button" data-bs="clear" ${b ? '' : 'hidden'}>Clear</button></div>
      <p class="bs-note" aria-live="polite">${b ? `Saved: ${b.day} ${MONTH[b.month - 1]}` : ''}</p></div>`;
  }
  function wireBirthdaySet(scope) {
    const box = scope.el.querySelector('.bday-set'); if (!box) return;
    const dSel = box.querySelector('[data-bs=day]'), mSel = box.querySelector('[data-bs=month]'), clr = box.querySelector('[data-bs=clear]'), note = box.querySelector('.bs-note');
    const save = v => {
      try { if (fnS('setPlayerBirthday')) S.setPlayerBirthday(data, v); else data.playerBirthday = v; } catch (e) { console.error(e); data.playerBirthday = v; }
      persist();
      const b = playerBday();
      clr.hidden = !b; note.textContent = b ? `Saved: ${b.day} ${MONTH[b.month - 1]} – see you at the party!` : v ? '' : 'Birthday removed.';
      try { deps.onSettings?.({ ...settings(), playerBirthday: b }); } catch (e) { console.error(e); }
    };
    const onChange = () => {
      const m = +mSel.value | 0;
      for (const o of dSel.options) if (o.value) o.disabled = !!m && +o.value > daysIn(m);
      if (m && (+dSel.value | 0) > daysIn(m)) dSel.value = '';
      const d = +dSel.value | 0;
      if (m && d) save({ month: m, day: d }); else note.textContent = m || d ? (m ? 'Now pick the day.' : 'Now pick the month.') : note.textContent;
    };
    dSel.addEventListener('change', onChange); mSel.addEventListener('change', onChange);
    clr.addEventListener('click', () => { dSel.value = ''; mSel.value = ''; save(null); });
    { const m = +mSel.value | 0; if (m) for (const o of dSel.options) if (o.value) o.disabled = +o.value > daysIn(m); }
  }
  function wireSettings(scope) {
    wireBirthdaySet(scope);
    for (const b of $$(scope, '[data-set]')) {
      paintSetting(b);
      b.addEventListener('click', () => {
        const st = settings(); st[b.dataset.set] = !setOn(b.dataset.set); persist();
        if (b.dataset.set === 'music') applyMusic();
        for (const x of rootEl.querySelectorAll('[data-set]')) paintSetting(x);
        paintCb();
        try { deps.onLook?.(look()); } catch (e) { console.error(e); }
        try { deps.onSettings?.({ ...st }); } catch (e) { console.error(e); }
      });
    }
  }
  const figFront = (color, pose, seed, lk) => F.fig(color, pose, seed, lk || look());
  const figWalk = (color, dist, dir, seed, lk, extra) => {
    const s = F.figSide(color, { ...walkPose(dist, extra), __flip: dir < 0 }, seed, lk || look());
    return dir < 0 ? F.mirror(s) : s;
  };
  // vending: kroppen roterer gjennom 3/4-tegningene fra vinkel a0 til a1 (grader: 0 forfra, 90 mot høyre, -90 mot venstre),
  // k = 0..1 (myk inn/ut). Ferdig vendt forfra = vanlig frontfigur.
  const turnAng = (a0, a1, k) => a0 + (a1 - a0) * smooth(clamp(k, 0, 1));
  const figTurnTo = (color, pose, seed, lk, a0, a1, k) => {
    const a = turnAng(a0, a1, k);
    return k >= 1 && a1 === 0 ? figFront(color, pose, seed, lk) : F.figTurn(color, pose, seed, lk || look(), a);
  };

  // ═══════════════════════════════════════════ HJEM ═══════════════════════════════════════════
  // Tittelskjerm: himmel med sol, skyer, åser og en liten by i silhuett (full bredde), logo, figurene på en
  // brett-skinne, et «reise»-kort med kapittel og neste bane, og tre kort med fremdrift (Baner, Byen, Garderobe).
  // Lyd og «Nullstill alt» ligger i et lite innstillingsark bak tannhjulet.
  function homeSky(u) {
    // 1600×520, ankret nederst (xMidYMax slice): midten (≈ x 520–1080) er det en smal mobil ser
    const rays = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * TAU_, b = a + TAU_ / 28, R = 900;
      return `M0 0L${f1(Math.cos(a) * R)} ${f1(Math.sin(a) * R)}L${f1(Math.cos(b) * R)} ${f1(Math.sin(b) * R)}z`;
    }).join('');
    const cloud = (x, y, s, cls) => `<g class="hs-cloud ${cls}" transform="translate(${x} ${y}) scale(${s})"><g class="hs-cloud-in">
      <ellipse cx="0" cy="18" rx="70" ry="20"/><circle cx="-30" cy="8" r="24"/><circle cx="6" cy="-2" r="34"/><circle cx="40" cy="10" r="22"/></g></g>`;
    const house = (x, y, w, h, roof, win = 1) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h + 40}" rx="3"/>
      <path d="M${x - 6} ${y - h + 2}L${x + w / 2} ${y - h - roof}L${x + w + 6} ${y - h + 2}z"/>
      ${win ? `<rect class="hs-win" x="${x + w / 2 - 6}" y="${y - h + 12}" width="12" height="14" rx="2"/>` : ''}`;
    const stars = Array.from({ length: 26 }, (_, i) => {
      const h = hash(i, 9), x = 200 + (h % 1200), y = 20 + ((h >>> 11) % 230), r = 1.4 + ((h >>> 5) % 3) * .7;
      return `<circle class="hs-star" cx="${x}" cy="${y}" r="${r}" style="--d:${-((h >>> 8) % 40) / 10}s"/>`;
    }).join('');
    return `<svg class="hs" viewBox="0 0 1600 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hs-sky${u}" x1="0" y1="0" x2="0" y2="1"><stop class="hs-s1" offset="0"/><stop class="hs-s2" offset=".55"/><stop class="hs-s3" offset="1"/></linearGradient>
        <radialGradient id="hs-glow${u}"><stop class="hs-g1" offset="0"/><stop class="hs-g2" offset=".45"/><stop class="hs-g3" offset="1"/></radialGradient>
      </defs>
      <rect width="1600" height="520" fill="url(#hs-sky${u})"/>
      <g class="hs-stars">${stars}</g>
      <g transform="translate(800 210)"><g class="hs-rays"><path d="${rays}"/></g></g>
      <circle cx="800" cy="210" r="420" fill="url(#hs-glow${u})"/>
      <circle class="hs-moon" cx="1010" cy="96" r="26"/>
      ${cloud(300, 120, 1, 'c1')}${cloud(1240, 86, .8, 'c2')}${cloud(560, 60, .55, 'c3')}${cloud(1080, 180, .62, 'c4')}${cloud(-40, 230, .9, 'c5')}
      <path class="hs-hill3" d="M0 390C160 330 300 350 430 372S700 330 820 352S1100 320 1250 350S1480 340 1600 330V520H0z"/>
      <g class="hs-town">
        ${house(452, 372, 30, 34, 20)}${house(488, 368, 24, 52, 18)}${house(518, 366, 34, 28, 22)}
        <rect x="560" y="300" width="16" height="80" rx="3"/><path d="M552 304L568 262L584 304z"/>
        ${house(986, 350, 28, 30, 18)}${house(1020, 346, 34, 44, 24)}${house(1060, 352, 26, 26, 16)}
        <path d="M1108 352Q1150 290 1192 352z"/><path d="M1150 300V280" stroke-width="3" class="hs-pole"/><path class="hs-flag" d="M1150 280l16 5-16 5z"/>
      </g>
      <path class="hs-hill2" d="M0 430C120 380 260 396 380 410S620 446 760 420S1000 380 1160 404S1460 440 1600 400V520H0z"/>
      <g class="hs-trees">
        <circle cx="330" cy="404" r="16"/><circle cx="352" cy="410" r="12"/><circle cx="1210" cy="404" r="15"/><circle cx="1232" cy="410" r="11"/>
        <circle cx="688" cy="424" r="10"/><circle cx="905" cy="418" r="12"/>
      </g>
      <path class="hs-hill1" d="M0 474C200 440 380 452 560 466S900 476 1080 458S1420 446 1600 464V520H0z"/>
      <path class="hs-ground" d="M0 494C200 476 400 490 620 496S1000 480 1220 490S1480 500 1600 488V520H0z"/>
    </svg>`;
  }
  function homeLogo(u) {
    const MATCH = 'Match', mcol = ['#ef476f', '#ffc43d', '#1fc98e', '#48b7f8', '#9a5cf0'];
    const word = (txt, x, y, size, fill, rot) => {
      const t = (extra, inner = txt) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${extra}>${inner}</text>`;
      return `<g transform="rotate(${rot} ${x} ${y})">
        ${t('class="lg-ex" transform="translate(0 7)"')}
        ${t('class="lg-ol"')}
        ${t(`class="lg-fill" ${typeof fill === 'string' ? `fill="${fill}"` : ''}`, typeof fill === 'string' ? txt : [...txt].map((ch, i) => `<tspan fill="${fill[i]}">${ch}</tspan>`).join(''))}
        ${t(`class="lg-shine" fill="url(#lg-shine${u})"`)}</g>`;
    };
    const spark = (x, y, s, d) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="lg-spark" style="--d:${d}s" d="M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10z"/></g>`;
    return `<svg class="logo-svg" viewBox="0 0 360 176" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lg-honey${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#ffc43d"/><stop offset="1" stop-color="#f08f1c"/></linearGradient>
        <linearGradient id="lg-shine${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".42" stop-color="#fff" stop-opacity=".18"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <radialGradient id="lg-amp${u}" cx=".38" cy=".32"><stop offset="0" stop-color="#ff9db7"/><stop offset=".6" stop-color="#ef476f"/><stop offset="1" stop-color="#c22c55"/></radialGradient>
      </defs>
      ${word('Slide', 150, 74, 76, `url(#lg-honey${u})`, -5)}
      <g class="lg-amp" transform="translate(276 54) rotate(10)">
        <circle r="27" class="lg-amp-ol" transform="translate(0 5)"/><circle r="27" class="lg-amp-ol"/><circle r="22.5" fill="url(#lg-amp${u})"/>
        <text y="12" font-size="36" text-anchor="middle" class="lg-amp-t">&amp;</text>
        <ellipse cx="-8" cy="-11" rx="9" ry="5" fill="#fff" opacity=".45" transform="rotate(-30 -8 -11)"/></g>
      ${word(MATCH, 182, 150, 84, mcol, -2)}
      ${spark(28, 40, 1, 0)}${spark(338, 120, .8, -1.3)}${spark(60, 150, .6, -2.1)}${spark(320, 14, .55, -.7)}
    </svg>`;
  }
  let homeN = 0;
  // pass8 C2: {level, round, rounds, run} for a level that was left half-way, or null
  function savedRun() {
    if (typeof deps.savedRun === 'function') { try { const r = deps.savedRun(); return r?.level ? { ...r, round: Math.max(1, r.round | 0), rounds: Math.max(0, r.rounds | 0) } : null; } catch (e) { console.error(e); return null; } }
    if (!fnS('loadRun') || typeof deps.startLevel !== 'function') return null;
    try {
      const run = S.loadRun(data); if (!run || run.levelId == null) return null;
      const t = /^(?:t|tour-)(\d+)$/.exec(String(run.levelId));
      const level = t ? tourLevelAt(+t[1]) : LEVELS.find(l => String(l.id) === String(run.levelId));
      return level ? { level, round: Math.max(1, run.round | 0), rounds: Math.max(0, run.rounds | 0), run } : null;
    } catch (e) { console.error(e); return null; }
  }
  const BAG_SVG = '<svg data-ic="bag" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 7V5.5a3.5 3.5 0 0 1 7 0V7" fill="none" stroke="#8a5a2b" stroke-width="2"/><rect x="4" y="7" width="16" height="14" rx="4" fill="#48b7f8" stroke="#22609a" stroke-width="1.5"/><rect x="7.5" y="12.5" width="9" height="6" rx="2" fill="#8fd0ff" stroke="#22609a" stroke-width="1.3"/><path d="M10 12.5v-1h4v1" stroke="#22609a" stroke-width="1.3" fill="none"/></svg>';
  const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.4" fill="none" stroke="currentColor" stroke-width="4.2" stroke-dasharray="3.05 2.76"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
  function home(opts = {}) {
    mergeStored();                       // another tab may have saved while a level or a result was open here
    const chests = openChests(), u = ++homeN;
    const st = S.starsTotal(data), nextId = S.nextLevelId(data, LEVELS);
    const nextL = LEVELS.find(l => l.id === nextId);
    const allDone = LEVELS.length && LEVELS.every(l => (data.levels[l.id]?.stars | 0) > 0);
    const started = Object.keys(data.levels).length > 0;
    // kapittelet til neste bane, og banene i det
    const ch = nextL ? CHAPTERS.find(c => c.id === nextL.chapter) || { id: nextL.chapter, name: `Chapter ${nextL.chapter}` } : null;
    const chLevels = ch ? LEVELS.filter(l => l.chapter === ch.id) : [];
    const chStars = chLevels.reduce((a, l) => a + (data.levels[l.id]?.stars | 0), 0);
    const chCol = ch ? chColor(ch) : COLOR_HEX[0];
    const chOpen = chLevels.findIndex(l => !(data.levels[l.id]?.stars | 0));   // første uvunne bane i kapittelet
    const chFill = chLevels.length > 1 ? f1((chOpen < 0 ? 1 : chOpen / (chLevels.length - 1)) * 100) / 100 : 0;
    const maxStars = LEVELS.length * 3;
    // byen og garderoben: neste ting som låses opp
    const total = data.totalRescued | 0, tStage = S.townStage(data), tNext = S.nextTownStep ? S.nextTownStep(data) : null;
    const tPrev = tStage ? S.TOWN_STEPS[tStage - 1].at : 0;
    let tProg = tNext ? clamp((total - tPrev) / (tNext.at - tPrev), 0, 1) : 1;
    let tSub = tNext ? `${fmt(tNext.at - total)} to ${esc(tNext.name)}` : 'All built!', tReady = false;
    const tInfo = townInfo();
    if (tInfo.modern) {
      const av = tInfo.available.slice().sort((a, b) => (a.cost | 0) - (b.cost | 0)), cheap = av[0];
      tReady = !!cheap && tInfo.helpers >= (cheap.cost | 0);
      if (tReady) { tSub = 'Ready to build!'; tProg = 1; }
      else if (cheap) { tSub = `${fmt((cheap.cost | 0) - tInfo.helpers)} helpers to ${esc(cheap.name)}`; tProg = clamp(tInfo.helpers / Math.max(1, cheap.cost | 0), 0, 1); }
      else if (tInfo.built.length >= tInfo.projects.length) { tSub = 'All built!'; tProg = 1; }
      else { tSub = 'New plans after this chapter'; tProg = 0; }
    }
    const streak = winStreak(), tourOn = tourUnlocked(), tourN = tourNext();
    // Turnéen tar over reisekortet først når alle banene er klart (ellers ville Snow Day-kapittelet bli borte)
    const tourL = tourOn && allDone ? tourLevelAt(tourN) : null;
    const tourSide = tourOn && !allDone ? tourLevelAt(tourN) : null;
    const nRares = RARES().length, nKnown = albumKnown().length;
    const HOODS = F.HOODS || [];
    const hNext = HOODS.find(h => h.unlockStars > st), hPrev = [...HOODS].reverse().find(h => h.unlockStars <= st);
    const hProg = hNext ? clamp((st - (hPrev?.unlockStars | 0)) / (hNext.unlockStars - (hPrev?.unlockStars | 0)), 0, 1) : 1;
    const bar = p => `<span class="mini-bar ${p >= 1 ? 'full' : ''}" aria-hidden="true"><i style="transform:scaleX(${f1(clamp(p, 0, 1) * 100) / 100})"></i></span>`;
    const lvlDot = l => {
      const s = data.levels[l.id]?.stars | 0, isCur = l.id === nextId && !s;
      return `<li class="jd ${s ? 'done' : ''} ${isCur ? 'cur' : ''} ${l.hard ? 'hard' : ''}" title="Level ${l.id}: ${esc(l.name)}">${s ? ICON.check : l.id}</li>`;
    };
    // pass8 C2: a level left half-way (store.loadRun) comes first: «Continue level 32 – round 4»
    const run = savedRun(), runL = run?.level || null;
    const hoodFig = F.fig(1, { face: 'happy', shadow: false }, 9, look());
    // pass6 C2: en ny spiller ser ikke meta som ikke betyr noe ennå – hjelpemidler fra bane 4 (der de dukker opp i spillet),
    // albumet når første sjeldne venn er møtt (eller etter kapittel 1)
    const bestId = Math.max(0, ...Object.keys(data.levels || {}).filter(id => (data.levels[id]?.stars | 0) > 0).map(Number).filter(n => n > 0));
    const showBoost = bestId >= 3 || BKINDS.some(k => bcount(k) > 1), showAlbum = nKnown > 0 || bestId >= 6;
    const scope = mount('home', `
      <div class="hero">
        <div class="hero-bg" aria-hidden="true">${homeSky(u)}</div>
        <header class="home-top">
          <div class="chips ${streak >= 2 ? 'has-streak' : ''} ${showBoost ? '' : 'no-boost'} ${started ? '' : 'fresh'}">
            <span class="chip" title="Stars">${starSvg(true, 'chip-ico')}<b>${st}</b><span class="sr">stars</span></span>
            <span class="chip" title="Rescued figures"><svg class="chip-ico chip-fig" viewBox="24 -4 52 54" aria-hidden="true">${F.fig(0, { face: 'happy', shadow: false }, 3, look())}</svg><b>${fmt(total)}</b><span class="sr">rescued</span></span>
            ${streak >= 2 ? `<span class="chip chip-streak" title="Win streak: ${streak} in a row">${ICON.flame}<b>${streak}</b><span class="sr">${streak === 1 ? 'win' : 'wins'} in a row</span></span>` : ''}
            <span class="chip chip-boost" title="Boosters">${BKINDS.map(k => `<span class="bp" aria-label="${esc(BOOST[k].name)}: ${bcount(k)}">${ICON[k]}<b>${bcount(k)}</b></span>`).join('')}</span>
            <span class="chip chip-boost-sum" title="Boosters: ${esc(BKINDS.map(k => `${BOOST[k].name} ${bcount(k)}`).join(', '))}">${BAG_SVG}<b>${BKINDS.reduce((a, k) => a + bcount(k), 0)}</b><span class="sr">boosters</span></span>
          </div>
          <button class="icon-btn gear-btn" data-act="settings" aria-label="Settings" aria-haspopup="dialog">${GEAR}</button>
        </header>
        <h1 class="logo"><span class="sr">Slide &amp; Match</span>${SC.logo3d() || homeLogo(u)}</h1>
        <p class="tagline">Slide, match – and rescue the figures!</p>
        <svg class="hero-figs" viewBox="0 -14 500 132" aria-hidden="true">
          <g class="hero-rail">${SC.stage3d() || `
            <rect x="-14" y="87" width="528" height="27" rx="13.5" class="rail-frame"/>
            ${[0, 1, 2, 3, 4].map(i => `<rect x="${i * 100 + 7}" y="91.5" width="86" height="14" rx="7" class="rail-well"/>`).join('')}`}
          </g>
          <g class="hero-actors"></g>
        </svg>
      </div>
      <section class="journey ${tourL ? 'is-tour' : ''} ${runL ? 'm8-hasrun' : ''}" aria-label="Your progress">
        ${canSave ? '' : `<p class="m8-nosave" role="status">Progress can’t be saved in this view.</p>`}
        ${runL ? `<button class="btn go big play-btn m8-run" data-act="resume-run">
          <span class="play-ico">${ICON.play}</span>
          <span class="play-txt"><b>Continue ${runL.tour ? `stop ${runL.tour}` : `${runL.encore ? 'Encore' : 'level'} ${runL.id}`}</b><small>Round ${run.round}${run.rounds ? ` of ${run.rounds}` : ''} · ${esc(runL.name || '')}</small></span>
        </button>` : ''}
        ${tourL ? `<div class="jr-head">
          <span class="jr-badge jr-tour">${FLAG_SVG}</span>
          <div class="jr-title"><small>The Tour</small><b>${tourBest() ? `Best: stop ${tourBest()}` : 'Endless stops'}</b></div>
          <button class="btn small jr-journey" data-act="journey" aria-label="The Tour journey and souvenirs">${souvSvg('kite')}<span>Journey</span></button>
        </div>
        ${regionAt(tourN) ? regionStrip(tourN, { cls: 'home-strip' }) : `<ol class="jr-dots tour-dots" style="--ch:#ef476f;--p:0" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => { const n = tourN + i; return `<li class="jd ${i ? '' : 'cur'} ${n % 5 === 0 ? 'fest' : ''}" title="Stop ${n}">${n % 5 === 0 ? ICON.chest : n}</li>`; }).join('')}</ol>`}
        ${roadHtml(tourN)}
        <button class="btn ${runL ? '' : 'go'} big play-btn" data-act="tour" ${runL?.tour === tourN ? 'hidden' : ''}>
          <span class="play-ico">${ICON.play}</span>
          <span class="play-txt"><b>${tourBest() ? 'Next stop' : 'Start the Tour'}</b><small>Stop ${tourN}${tourL.festival ? ' · Festival stop' : tourL.name ? ` · ${esc(tourL.name)}` : ''}</small></span>
        </button>` : ''}
        ${ch && !tourL ? `<div class="jr-head">
          <span class="jr-badge" style="--ch:${chCol}">${ch.id}</span>
          <div class="jr-title"><small>${allDone ? 'All levels cleared!' : `Chapter ${ch.id} of ${CHAPTERS.length || ch.id}`}</small><b>${esc(ch.name)}</b></div>
          <span class="jr-stars">${starSvg(true, 'tiny')}${chStars}/${chLevels.length * 3}</span>
        </div>
        <ol class="jr-dots" style="--ch:${chCol};--p:${chFill}" aria-hidden="true">${chLevels.map(lvlDot).join('')}</ol>` : ''}
        ${tourL ? '' : `<button class="btn ${runL ? '' : 'go'} big play-btn" data-act="continue" ${runL && nextL && !runL.tour && runL.id === nextL.id ? 'hidden' : ''}>
          <span class="play-ico">${ICON.play}</span>
          <span class="play-txt"><b>${allDone ? 'Play again' : runL ? 'Next level' : started ? 'Continue' : 'Start'}</b>${nextL ? `<small>Level ${nextL.id} · ${esc(nextL.name)}</small>` : ''}</span>
          ${nextL ? `<span class="play-num" aria-hidden="true">${nextL.id}<i>/${LEVELS.length}</i></span>` : ''}
        </button>`}
      </section>
      <nav class="menu-grid" aria-label="Menu">
        <button class="btn tile-btn" data-act="map"><span class="tile-ico ti-levels">${ICON.grid}</span><span class="tile-name">Levels</span>
          <span class="tile-sub">${starSvg(true, 'tiny')}${st}/${maxStars}</span>${bar(st / (maxStars || 1))}</button>
        <button class="btn tile-btn" data-act="town"><span class="tile-ico ti-town">${ICON.town}</span><span class="tile-name">Town</span>
          <span class="tile-sub">${tSub}</span>${bar(tProg)}${tReady ? '<i class="tile-badge" aria-label="Ready to build">!</i>' : ''}</button>
        <button class="btn tile-btn" data-act="wardrobe"><span class="tile-ico ti-hood"><svg data-ic="hoodie" viewBox="27 -6 46 46" aria-hidden="true">${hoodFig}</svg></span><span class="tile-name">Wardrobe</span>
          <span class="tile-sub">${hNext ? `${esc(hNext.name)} at <span class="nw">${starSvg(true, 'tiny')}${hNext.unlockStars}</span>` : 'All hoods!'}</span>${bar(hProg)}</button>
      </nav>
      ${myBirthday() ? `<div class="row-btns"><button class="btn row-btn bday-row" data-act="party"><span class="row-ico ri-party">${PARTY_SVG}</span><span class="row-txt"><b>Happy birthday!</b><small>The town is throwing you a party</small></span><span class="row-chev" aria-hidden="true">›</span></button></div>` : ''}
      ${(nRares && showAlbum) || tourSide ? `<div class="row-btns">
        ${tourSide ? `<button class="btn row-btn" data-act="journey"><span class="row-ico ri-tour">${FLAG_SVG}</span><span class="row-txt"><b>The Tour</b><small>${regionAt(tourN) ? `${esc(regionAt(tourN).name)} · ` : ''}${tourBest() ? `next: stop ${tourN}` : 'Endless stops'}</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${nRares && showAlbum ? `<button class="btn row-btn" data-act="album"><span class="row-ico ri-album">${ALBUM_SVG}</span><span class="row-txt"><b>Album</b><small>${nKnown ? `${nKnown} of ${nRares} friends met` : 'Meet the rare folk'}</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
              </div>` : ''}
      <div class="sheet home-sheet" hidden>
        <div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="home-set-h${u}">
          <h3 id="home-set-h${u}">Settings</h3>
          <button class="btn" data-sound="label"></button>
          ${settingsToggles()}
          <div class="m8-theme" role="group" aria-label="Colours"><span class="tg-txt"><b>Colours</b><small>Auto follows your device</small></span><span class="m8-seg">${THEMES.map(([k, n]) => `<button type="button" data-theme-pick="${k}" aria-pressed="${theme === k}">${n}</button>`).join('')}</span></div>
          ${birthdaySetHtml()}
          <button class="btn reset-btn" data-act="reset">Reset everything</button>
          <p class="set-note">Erases stars, levels, town and wardrobe on this device.</p>
          <p class="kbd-help"><b>Keyboard:</b> Tab to the board, arrows move, Shift+arrows slide, Enter = Done, Z = Undo, H = hint, Esc = menu</p>
          <button class="btn go" data-act="close">Done</button>
        </div>
      </div>`, opts);
    wireSound(scope); wireSettings(scope);
    const sheet = $(scope, '.home-sheet'), gear = $(scope, '[data-act=settings]');
    const ctl = sheetCtl(scope, sheet, { initial: '[data-act=close]', restore: () => gear });
    const openSheet = on => (on ? ctl.open() : ctl.close());
    gear.addEventListener('click', () => openSheet(true));
    $(scope, '[data-act=close]').addEventListener('click', () => openSheet(false));
    sheet.addEventListener('click', e => { if (e.target === sheet) openSheet(false); });
    { // to trykk: først spør, så nullstill (confirm() virker ikke i sandkassen)
      const rb = $(scope, '[data-act=reset]');
      let armed = 0, armedAt = 0;
      rb.addEventListener('click', () => {
        if (!armed) { armedAt = performance.now(); armed = setTimeout(() => { armed = 0; rb.textContent = 'Reset everything'; rb.classList.remove('armed'); }, 5000);
          rb.textContent = 'Sure? Tap again to erase everything'; rb.classList.add('armed'); return; }
        if (performance.now() - armedAt < 600) return;              // et dobbelttrykk er ikke en bekreftelse
        clearTimeout(armed); armed = 0;
        const muted = data.muted, sets = { ...settings() };
        // pass8 C2: every skyv- key goes (gazette, town tip, seen hints, saved run); the new epoch keeps an old tab from bringing it back
        let fresh = null; try { fresh = fnS('freshReset') ? S.freshReset() : null; } catch (e) { console.error(e); }
        try { for (const k of Object.keys(localStorage)) if (k.startsWith('skyv-') && k !== SKEY) localStorage.removeItem(k); } catch (e) {}
        gzMem = []; takeOver(fresh || S.defaults()); data.muted = muted; data.settings = sets; persist(); setTheme(theme);
        try { deps.onReset?.(); } catch (e) { console.error(e); }       // main tømmer sin minnekopi av «sett»-flaggene
        try { deps.onLook?.(look()); } catch (e) {}
        toast('Everything is reset – you start from level 1.', 2600);
        home();
      });
      scope.cleanups.push(() => clearTimeout(armed));
    }
    for (const b of $$(scope, '[data-act=map]')) b.addEventListener('click', () => map());
    $(scope, '[data-act=continue]')?.addEventListener('click', () => { if (nextL) play(nextL); else map(); });
    $(scope, '[data-act=resume-run]')?.addEventListener('click', () => {
      gate('level', () => {
        let ok = false; try { ok = deps.resumeRun(); } catch (e) { console.error(e); }
        if (ok === false) { toast('That round is gone – let’s start fresh!'); if (ui.current === 'home') home(); }
      });
    });
    if (tourL) wireRoad(scope, tourN, l => { const s = $(scope, '[data-act=tour] small'); if (s && l) s.textContent = `Stop ${tourN}${l.name ? ` · ${l.name}` : ''}`; });
    for (const b of $$(scope, '[data-theme-pick]')) b.addEventListener('click', () => { setTheme(b.dataset.themePick); for (const x of $$(scope, '[data-theme-pick]')) x.setAttribute('aria-pressed', String(x === b)); });
    $(scope, '[data-act=tour]')?.addEventListener('click', () => { const l = tourLevelAt(tourNext()); if (l) play(l); });
    for (const b of $$(scope, '[data-act=journey]')) b.addEventListener('click', () => tourJourney());
    $(scope, '[data-act=album]')?.addEventListener('click', () => album());
    $(scope, '[data-act=town]').addEventListener('click', () => town());
    $(scope, '[data-act=party]')?.addEventListener('click', () => town());
    $(scope, '[data-act=wardrobe]').addEventListener('click', () => wardrobe());
    { // pass6 C2: etter 10 s uten berøring hviler himmelen (skyer, stråler, glitter står stille) – figurene lever videre
      let rt = 0; const rest = () => scope.el.classList.add('home-rest');
      const wake = () => { scope.el.classList.remove('home-rest'); clearTimeout(rt); rt = setTimeout(rest, 4500); };   // pass7 C2: 10 s → 4,5 s (etter inngangen)
      wake();
      for (const ev of ['pointerdown', 'keydown', 'scroll']) window.addEventListener(ev, wake, { passive: true });
      scope.cleanups.push(() => { clearTimeout(rt); for (const ev of ['pointerdown', 'keydown', 'scroll']) window.removeEventListener(ev, wake); });
    }
    // pass9 SCENES: the landscape behind the screen; the 3D letters and the stage move in when their pack arrives
    try { scene.home($(scope, '.hero'), () => rootEl.classList.remove('sc-home-on')); } catch (e) { console.error(e); }
    if (!SC.logo3d()) SC.loadLogo().then(ok => { if (!ok || cur !== scope) return;
      const l = $(scope, '.logo-svg'), g = $(scope, '.hero-rail'); if (l) l.outerHTML = SC.logo3d(); if (g) g.innerHTML = SC.stage3d(); });
    // the next board first (floor, rim, sparks), so that it does not change its look while somebody plays; then the rest, one after the other (LOAD)
    later(scope, () => { needPart('level').then(L => cur === scope && L.loadLevelPacks(nextL)).catch(() => {}).then(() => { if (cur !== scope) return; if (nextL) SC.warmScene(sceneOf(nextL)); if (!lean()) return SC.loadScenes(); }).then(() => { if (cur === scope && !lean()) needPack('wear'); }); }, 60);
    // pass9 TOWN: the town's pictures are fetched while the home screen rests, so that the town opens at once (not when the player saves data)
    later(scope, () => { const go = () => { if (cur === scope && !lean()) needPart('town').then(T => T.warmTown(scope)).catch(() => {}); }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else go(); }, 5000);
    heroAnim(scope, $(scope, '.hero-actors'));
    // the turns and steps the figures will show here, cut out beforehand while nothing happens (LOAD)
    if (F.figReady(look().hood)) later(scope, async () => { try { for (let k = 1; k < 8; k++) for (let c = 0; c < 5; c++) { if (cur !== scope) return; figTurnTo(c, { face: 'happy' }, [3, 8, 14, 21, 27][c], null, c <= 2 ? 90 : -90, 0, k / 8); if (c === 4) { await cutsDone(); await new Promise(r => setTimeout(r, 60)); } } } catch (e) { console.warn(e); } }, 400);
    if (chests.length) { snd('chest'); later(scope, () => { const ch = [...scope.el.querySelectorAll('.chip-boost-sum,.chip-boost')].find(e => e.offsetWidth > 0); chestToast(chests, 3800, { bottom: true, flyTo: ch?.classList.contains('chip-boost-sum') ? ch : null }); }, 500); }
    return scope;
  }

  // Fem figurer går inn fra sidene, snur seg, tar hverandre i hendene og sier «hei» med hendene i været.
  // Etterpå lever de: små vink, hopp og blikk til naboen, og av og til går noen forbi bak dem (og snubler litt).
  function heroAnim(scope, svg) {
    const colors = [0, 1, 2, 3, 4], seeds = [3, 8, 14, 21, 27];
    const rm = reduced();
    const actors = colors.map((c, i) => {
      const fromLeft = i <= 2, side = fromLeft ? -1 : 1;
      const k = fromLeft ? 2 - i : i - 3;              // rekkefølge innen siden: de som skal lengst, går først
      const start = (fromLeft ? -130 : 630), end = i * 100;
      const dist = Math.abs(end - start), speed = 250; // enheter/s
      const delay = .15 + k * .32 + (fromLeft ? 0 : .12);
      return { i, color: c, seed: seeds[i], start, end, dir: -side, delay, dur: dist / speed + .35, dist };
    });
    const arrive = Math.max(...actors.map(a => a.delay + a.dur));
    const CYC = 9.5;
    // små handlinger i den rolige delen av syklusen: [start, figur, hva] – ulike for hver runde
    const acts = n => {
      const h = hash(n, 77), out = [];
      const kinds = ['wave', 'hop', 'look', 'wave', 'stretch'];
      out.push([3.4 + (h % 7) * .1, h % 5, kinds[(h >>> 3) % kinds.length]]);
      out.push([6.1 + ((h >>> 6) % 7) * .1, (h % 5 + 2 + ((h >>> 9) % 2)) % 5, kinds[(h >>> 11) % kinds.length]]);
      return out;
    };
    const T0 = performance.now();
    // pass6 C2 (perf): én <g> per figur som bygges én gang; bare transform flyttes hver frame, og kroppen tegnes på nytt
    // bare når den faktisk endrer seg – i ro ~7 ganger/s, i bevegelse ~25 ganger/s. Ute av syne (rullet bort) står alt stille.
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (cls) => { const o = document.createElementNS(NS, 'g'); if (cls) o.setAttribute('class', cls); const inn = document.createElementNS(NS, 'g'); o.appendChild(inn); svg.appendChild(o); return { o, inn, tr: '', body: '', at: -1e9 }; };
    svg.textContent = '';
    const backG = mk('hero-pass'), actG = actors.map(() => mk());
    backG.o.setAttribute('opacity', '.92');
    const put = (G, tr, body, now, minMs) => {
      if (tr !== G.tr) { G.tr = tr; G.o.setAttribute('transform', tr); }
      if (body != null && body !== G.body && now - G.at >= minMs) { G.body = body; G.at = now; G.inn.innerHTML = body; }
    };
    let onScreen = true;
    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(es => { for (const e of es) onScreen = e.isIntersecting; });
      io.observe(svg.ownerSVGElement || svg); scope.cleanups.push(() => io.disconnect());
    }
    const due = actors.map(() => 0); let passDue = 0;
    const resting = () => !!svg.closest?.('.home-rest');
    anim(now => {
      if (!svg.isConnected) return false;
      if (!onScreen || document.hidden) return;
      const t = rm ? arrive + 3 : (now - T0) / 1000;
      // syklus etter ankomst: holder hender (0.3–) – «hei» (0.9–1.7) – slipper (2.3) – tomgang til 9,5 s
      const ct = t - arrive, cyc = ct < 0 ? -1 : ct % CYC, n = ct < 0 ? -1 : Math.floor(ct / CYC);
      const hold = cyc < 0 ? 0 : smooth(seg(cyc, .25, .6)) * (1 - smooth(seg(cyc, 2.4, 2.8)));
      const up = cyc < 0 ? 0 : smooth(seg(cyc, .85, 1.15)) * (1 - smooth(seg(cyc, 1.75, 2.1)));
      const hop = cyc < 0 ? 0 : Math.sin(Math.PI * seg(cyc, .95, 1.35)) * 5;
      const now1 = rm || cyc < 0 ? [] : acts(n);
      for (const a of actors) {
        const lt = t - a.delay;
        let x = a.end, body, lift = 0;
        // fart: under inngang, «hei», og egne små handlinger; ellers bare pust (sjeldnere)
        const busy = lt < a.dur + .3 || (cyc >= 0 && cyc < 2.9) || now1.some(([at, who]) => who === a.i && cyc - at > -.1 && cyc - at < 1.7);
        const rst = resting(), minMs = busy ? (rst ? 55 : 40) : rst ? 1e9 : 150;   // i hvile: står helt stille mellom handlingene
        if (now < due[a.i] && lt >= a.dur) { continue; }
        due[a.i] = now + minMs;
        if (lt < a.dur) {
          const k = easeInOutWalk(seg(lt, 0, a.dur));
          x = lerp(a.start, a.end, k);
          body = figWalk(a.color, Math.abs(x - a.start), a.dir, a.seed);
        } else {
          const tk = seg(lt - a.dur, 0, .16);                   // vender seg forfra (gjennom 3/4)
          const o = idlePose(a.color, a.seed, now / 1000);
          if (cyc < 0) { o.lx = a.i < 2 ? 1.5 : a.i > 2 ? -1.5 : 0; o.hx = 50 + o.lx * .8; }   // ser mot midten
          if (hold > 0) {
            const lHeld = a.i > 0, rHeld = a.i < 4;
            const restL = [37, 74], restR = [63, 74];
            const heldL = lerpP([3, 52], [4, 14], up), heldR = lerpP([97, 52], [96, 14], up);
            const freeL = lerpP(restL, [30, 12], up), freeR = lerpP(restR, [70, 12], up);
            o.LH = lerpP(o.LH || restL, lHeld ? heldL : freeL, hold);
            o.RH = lerpP(o.RH || restR, rHeld ? heldR : freeR, hold);
            o.thumb = null; o.wink = 0;
            o.face = up > .3 ? 'open' : 'happy';
            o.lx = a.i < 2 ? 1.4 : a.i > 2 ? -1.4 : 0;
            o.by = (o.by || 0) - hop;
            if (hop > .5) { o.LF = [43, 95 - hop]; o.RF = [57, 95 - hop]; }
          }
          for (const [at, who, what] of now1) {
            if (who !== a.i) continue;
            const u = cyc - at; if (u < 0 || u > 1.6) continue;
            const e = smooth(seg(u, 0, .25)) * (1 - smooth(seg(u, 1.25, 1.6)));
            const restR = o.RH || [63, 74 + (o.by || 0)], restL = o.LH || [37, 74 + (o.by || 0)];
            if (what === 'wave') {                               // vinker til deg
              const w = Math.sin(u * TAU_ * 2.6) * 6 * e;
              o.RH = lerpP(restR, [76 + w, 16], e); o.thumb = null; o.face = 'happy'; o.ly = -.6 * e;
            } else if (what === 'hop') {                         // lite hopp på stedet
              const hp = Math.sin(Math.PI * seg(u, .3, .75)) * 7, sq = Math.sin(Math.PI * seg(u, .15, .32)) * 2 + Math.sin(Math.PI * seg(u, .75, .92)) * 2;
              lift = hp; o.by = (o.by || 0) + sq; o.LH = lerpP(restL, [28, 22], e); o.RH = lerpP(restR, [72, 22], e); o.face = hp > 1 ? 'open' : 'happy';
            } else if (what === 'look') {                        // ser på naboen
              const d = a.i < 2 ? 1 : a.i > 2 ? -1 : (n % 2 ? 1 : -1);
              o.lx = lerp(o.lx || 0, 1.8 * d, e); o.hx = 50 + 2.2 * d * e; o.tilt = 4 * d * e; o.face = 'happy';
            } else if (what === 'stretch') {                     // strekker seg
              o.LH = lerpP(restL, [34, 4], e); o.RH = lerpP(restR, [66, 4], e); o.straight = e > .6; o.face = e > .5 ? 'yawn' : o.face; o.mouth = 1; o.by = (o.by || 0) - 1.2 * e;
            }
          }
          if (lift > .3) { o.LF = [44, 95]; o.RF = [56, 95]; o.shadow = false; }
          body = figTurnTo(a.color, o, a.seed, null, a.dir * 90, 0, tk);
          if (lift > .3) body = `<ellipse cx="50" cy="97.5" rx="${f1(15 * (1 - lift / 30))}" ry="2.6" fill="#0003"/><g transform="translate(0,${f1(-lift)})">${body}</g>`;
        }
        put(actG[a.i], `translate(${f1(x)},0)`, body, now, lt < a.dur ? 33 : 0);
      }
      // forbipasserende bak: går over hele bildet i den rolige delen (annenhver gang snubler den litt og tar seg inn)
      let passOn = false;
      if (!rm && cyc >= 3) {
        const pc = 5 + (n % 1), dir = n % 2 ? -1 : 1, col = (n * 2 + 5) % 6, seed = 40 + n;
        const u = cyc - 3, sp = 120, total = 760, dur = total / sp;
        if (u < dur + .8) {
          const stumble = n % 3 === 1, sAt = 2.6;                 // når den snubler (sekunder ut i turen)
          let tWalk = u, lean = 0, nh = null;
          if (stumble && u > sAt) {
            const v = u - sAt, S = .75;                           // stopper opp ~0,75 s
            const e = Math.sin(Math.PI * seg(v, 0, S));
            lean = 16 * e; nh = e;
            tWalk = sAt + Math.max(0, v - S) + Math.min(v, S) * .25 * (1 - seg(v, 0, S));
          }
          const dist = Math.min(total, tWalk * sp), px = dir > 0 ? -120 + dist : 620 - dist;
          if (dist < total) {
            let sv = null;
            if (now >= passDue) {
              passDue = now + (resting() ? 85 : 60);
              const extra = { lean: 2.5 + lean, face: nh > .3 ? 'open' : 'happy' };
              if (nh) { extra.NH = [52 + 20 * nh, 60 - 14 * nh]; extra.FH = [50 + 16 * nh, 58 - 12 * nh]; }
              sv = figWalk(col, dist, dir, seed, null, extra);
            }
            if (sv != null || !resting()) put(backG, `translate(${f1(px + 20)},30) scale(.6)`, sv, now, 0);
            passOn = true;
          }
          void pc;
        }
      }
      if (!passOn && backG.body) { backG.body = ''; backG.inn.textContent = ''; }
    }, scope);
    // «hei» når de løfter hendene
    if (!rm) {
      const fire = () => { if (cur === scope) snd('hei', 1); };
      later(scope, fire, (arrive + .95) * 1000);
    }
  }
  // gange: rolig start, jevn fart, myk stopp (ikke kraftig ease – føttene skal følge farten)
  function easeInOutWalk(k) {
    const a = .18;                                  // andel akselerasjon/retardasjon
    const v = 1 / (1 - a);                           // toppfart
    if (k < a) return v * k * k / (2 * a);
    if (k > 1 - a) { const r = 1 - k; return 1 - v * r * r / (2 * a); }
    return v * (k - a / 2);
  }
  // tomgang for én figur alene (personlighet fra figures.poses)
  function idlePose(color, seed, t) {
    try {
      const P = F.poses([[color]], t, { matched: new Set(), halos: [], joints: [] }, [[{ id: seed, color, kind: 'normal' }]]);
      return P[0][0] || {};
    } catch (e) { return {}; }
  }

  // ═══════════════════════════════════════════ BANEINTRO ═══════════════════════════════════════════
  function play(level) {
    if (!level.daily && !data.seenIntro[level.id]) intro(level);
    else start(level);
  }
  function start(level, opts) {
    if (!opts?.buddy && !opts?.restart) activeBuddy = null;
    if (typeof deps.startLevel === 'function') gate('level', () => { if (opts) deps.startLevel(level, opts); else deps.startLevel(level); });
    else console.warn('ui: deps.startLevel is missing');
  }
  let activeBuddy = null;                        // {key, kind}: buddyen i spillet som pågår (betalt) – Restart tar den med gratis

  // ═══════════════════════════════════════════ SPILL-HUD ═══════════════════════════════════════════
  let gameScope = null, gameState = null;
  function boosterCount(k) { return bcount(k); }
  const PROJ = () => (Array.isArray(S.PROJECTS) && S.PROJECTS.length ? S.PROJECTS : null);
  function townInfo() {
    const P = PROJ();
    if (P && fnS('townState')) {
      try {
        const t = S.townState(data);
        if (t && Array.isArray(t.built)) {
          const byId = id => P.find(p => p.id === id);
          return { modern: true, projects: P, helpers: Math.max(0, t.helpers | 0), built: t.built.filter(id => byId(id)),
            available: (t.available || []).map(p => (typeof p === 'string' ? byId(p) : p && byId(p.id) ? { ...byId(p.id), ...p } : p)).filter(p => p && p.id && !t.built.includes(p.id)),
            next: t.next ?? null, locked: Array.isArray(t.locked) ? t.locked : [] };
        }
      } catch (e) { console.error(e); }
    }
    const steps = S.TOWN_STEPS || [], stg = S.townStage(data);
    const asP = s => ({ id: s.id, name: s.name, cost: s.at });
    return { modern: false, projects: steps.map(asP), helpers: data.totalRescued | 0,
      built: steps.slice(0, stg).map(s => s.id), available: steps[stg] ? [asP(steps[stg])] : [], next: steps[stg] ? asP(steps[stg]) : null };
  }
  const eveNow = () => { const h = new Date().getHours(); return h >= 18 || h < 7; };
  let gzMem = [];                                  // pass8 C2: without storage the paper still opens by itself only once
  // ═══ pass7 C2: spillerens bursdag (idé #27) – byen holder fest for DEG (bunting, lykter, fyrverkeri; aldri konfetti) ═══
  // Kilde: deps.isPlayerBirthday() (B2) eller store.isPlayerBirthday(data, dagens dato). Testes med ?bday i adressen.
  let bdayMemo = { k: '', v: false };
  function myBirthday() {
    const k = today(); if (bdayMemo.k === k && bdayMemo.t > performance.now() - 2000) return bdayMemo.v;
    let v = false;
    try {
      if (/[?&#]bday\b/.test(location.search + location.hash)) v = true;
      else if (typeof deps.playerBirthday === 'function') v = !!deps.playerBirthday();
      else if (typeof deps.isPlayerBirthday === 'function') v = !!deps.isPlayerBirthday();
      else if (fnS('isPlayerBirthday')) v = !!S.isPlayerBirthday(data, k);
    } catch (e) { v = false; }
    bdayMemo = { k, v, t: performance.now() };
    return v;
  }
  const PARTY_SVG = '<svg data-ic="party" class="party-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21L11 3l8 16z" fill="#ffc43d" stroke="#b8741a" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.6 12.5l6.2 2M7.2 16.8l9 2.6" stroke="#ef476f" stroke-width="2.2" stroke-linecap="round"/><circle cx="11" cy="3" r="2.2" fill="#ef476f"/></svg>';
  // suvenirene fra Touren, tegnet i en 24×24-rute
  const SOUV_ART = {
    kite: '<path d="M12 2l7 8-7 11-7-11z" fill="#ef476f" stroke="#a42c4e" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 2v19M5 10h14" stroke="#fff6ea" stroke-width="1"/><path d="M12 21q-3 1-2 3" stroke="#4a2f52" fill="none"/>',
    lantern: '<path d="M9 4h6M12 2v2" stroke="#4a2f52" stroke-width="1.4"/><ellipse cx="12" cy="12.5" rx="7" ry="8" fill="#ef476f" stroke="#a42c4e" stroke-width="1.2"/><path d="M8 7q4 5.5 0 11M16 7q-4 5.5 0 11" stroke="#ffc43d" stroke-width="1" fill="none"/><path d="M10 20.5h4v2h-4z" fill="#ffc43d"/>',
    pumpkin: '<ellipse cx="12" cy="14" rx="9" ry="7" fill="#ff8a4c" stroke="#c2561f" stroke-width="1.2"/><path d="M12 7.5v13M8 8.5q-2 5.5 0 11M16 8.5q2 5.5 0 11" stroke="#c2561f" stroke-width="1" fill="none"/><path d="M12 7.5q0-3 3-4" stroke="#3f8a4a" stroke-width="2" fill="none" stroke-linecap="round"/>',
    pancakes: '<ellipse cx="11" cy="15" rx="8.5" ry="4" fill="#4a4a55"/><path d="M19 15l4.5-2.5" stroke="#4a4a55" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="11" cy="13.6" rx="6.4" ry="2.6" fill="#f4c430"/><ellipse cx="11" cy="12.2" rx="5.8" ry="2.2" fill="#ffd96b"/><rect x="9.5" y="9.6" width="3" height="2" rx=".6" fill="#fff6ea"/>',
    balloon: '<path d="M5.5 10a6.5 7 0 1 1 13 0q0 4-4.3 7.4h-4.4Q5.5 14 5.5 10z" fill="#1fc98e" stroke="#128a5f" stroke-width="1.2"/><path d="M12 3v14.4M8.5 5q-1 6 1.3 12.4M15.5 5q1 6-1.3 12.4" stroke="#fff6ea" stroke-width="1" fill="none"/><rect x="9.6" y="19" width="4.8" height="3.6" rx="1" fill="#a86c3c"/>',
    firefly: '<rect x="6" y="6" width="12" height="15" rx="4" fill="#cfefff" stroke="#5d6a85" stroke-width="1.2" opacity=".9"/><rect x="7" y="3" width="10" height="3.4" rx="1.2" fill="#a86c3c"/><circle cx="10" cy="12" r="1.6" fill="#ffd35c"/><circle cx="14" cy="15" r="1.6" fill="#ffd35c"/><circle cx="11" cy="17.5" r="1.3" fill="#ffd35c"/>',
    gramophone: '<rect x="4" y="16" width="12" height="6" rx="1.4" fill="#a86c3c" stroke="#6b4226" stroke-width="1"/><path d="M10 16V12" stroke="#6b4226" stroke-width="1.6"/><path d="M10 12L20 3q2 6-3 11z" fill="#f4c430" stroke="#b8741a" stroke-width="1.2" stroke-linejoin="round"/>',
    circusflag: '<path d="M6 22V2.5" stroke="#4a2f52" stroke-width="1.8" stroke-linecap="round"/><path d="M6.8 3h12l-3 4 3 4h-12z" fill="url(#souvstripe)" stroke="#a42c4e" stroke-width="1.1" stroke-linejoin="round"/><circle cx="6" cy="2.4" r="1.6" fill="#f4a72c"/>',
    snowglobe: '<circle cx="12" cy="10.5" r="8" fill="#d8efff" stroke="#5d6a85" stroke-width="1.2"/><path d="M12 5l3 6h-6z M12 8.5l3.5 5.5h-7z" fill="#1f9a6e"/><circle cx="8" cy="8" r=".8" fill="#fff"/><circle cx="15.5" cy="6.6" r=".8" fill="#fff"/><path d="M6 17.5h12l-1.4 4.5H7.4z" fill="#a86c3c"/>',
    icelantern: '<rect x="5.5" y="6" width="13" height="15" rx="2" fill="#bfe6ff" stroke="#5fa8d8" stroke-width="1.2" opacity=".95"/><path d="M12 10.5q2 2.6 0 5q-2-2.4 0-5z" fill="#ffc43d"/><rect x="11.2" y="15" width="1.6" height="3" fill="#fff6ea"/><path d="M7 4.5h10" stroke="#5fa8d8" stroke-width="1.6" stroke-linecap="round"/>',
    maypole: '<path d="M12 22V3" stroke="#a86c3c" stroke-width="2"/><circle cx="12" cy="3" r="2" fill="#1fc98e"/><path d="M12 4Q8 10 4 18M12 4q4 6 8 14M12 4q-1 8-3 15" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M12 4Q8 10 4 18" stroke="#ef476f" fill="none" stroke-width="1.6"/><path d="M12 4q4 6 8 14" stroke="#48b7f8" fill="none" stroke-width="1.6"/><path d="M12 4q-1 8-3 15" stroke="#ffc43d" fill="none" stroke-width="1.6"/>',
    flowercart: '<path d="M3 12h15l-1.6 6H4.6z" fill="#a86c3c" stroke="#6b4226" stroke-width="1"/><circle cx="7" cy="20" r="2" fill="#4a2f52"/><circle cx="14" cy="20" r="2" fill="#4a2f52"/><path d="M18 13l4-3" stroke="#6b4226" stroke-width="1.4"/><circle cx="6" cy="10" r="2.2" fill="#ef476f"/><circle cx="10.5" cy="9" r="2.2" fill="#ffc43d"/><circle cx="15" cy="10" r="2.2" fill="#9a5cf0"/>',
  };
  const SOUV_DEFS = '<defs><pattern id="souvstripe" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="2" height="4" fill="#ef476f"/><rect x="2" width="2" height="4" fill="#fff6ea"/></pattern></defs>';
  const souvSvg = (id, cls = 'souv-ico') => `<svg data-ic="s_${id}" class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${SOUV_DEFS}${SOUV_ART[id] || '<circle cx="12" cy="12" r="8" fill="#f4a72c"/>'}</svg>`;

  // ═══════════════════════════════════════════ TOUREN SOM REISE ═══════════════════════════════════════════
  const REGION_COL = { seaside: '#48b7f8', orchard: '#ff8a4c', mountains: '#7a8bb0', oldtown: '#9a5cf0', frost: '#5fb4e6', meadows: '#1fc98e' };
  const regionAt = n => { try { return typeof LV.tourRegion === 'function' ? LV.tourRegion(n) : null; } catch (e) { return null; } };
  // stripe med regionens 10 stopp: vunnet / neste / foran; festivalene viser suveniren
  function regionStrip(n, o = {}) {
    const R = regionAt(n); if (!R) return '';
    const best = tourBest(), col = REGION_COL[R.id] || '#ef476f';
    let dots = '';
    for (let k = R.first; k <= R.last; k++) {
      const fest = k % 5 === 0, won = k <= best, cur = k === best + 1;
      const fi = fest ? R.festivals[(k - R.first) >= 5 ? 1 : 0] : null;
      const got = fi && (data.souvenirs?.[fi.souvenir] | 0) > 0;
      dots += `<li class="rg-dot ${won ? 'done' : ''} ${cur ? 'cur' : ''} ${fest ? 'fest' : ''} ${got ? 'got' : ''}" title="Stop ${k}${fi ? ` · ${esc(fi.name)} – win the souvenir` : (() => { const tw = !won && o.twists !== false ? stopTwistOf(k) : null; return tw ? ` · ${esc(tw.name)}` : ''; })()}">${fest ? souvSvg(fi.souvenir) : won ? ICON.check : `<span>${k}</span>`}</li>`;
    }
    return `<div class="region-strip ${o.cls || ''}" style="--rg:${col}">
      ${o.head === false ? '' : `<p class="rs-head"><b>${esc(R.name)}</b><small>Stops ${R.first}–${R.last}${R.twist ? ` · ${esc(twistShort(R.twist))}` : ''}</small></p>`}
      <ol class="rg-dots" aria-label="${esc(R.name)}: stops ${R.first} to ${R.last}, ${Math.max(0, Math.min(best, R.last) - R.first + 1)} won">${dots}</ol></div>`;
  }
  const twistShort = tw => ({ piggy: 'Piggy bank', long: 'Long slides', short: 'Short slides', snow: 'Snow everywhere', windy: 'Windy doors' }[tw] || tw);
  // pass7 C2: stoppets vri (levels: tourLevel(n).twist = {id, name, text}) – liste over regionens stopp fra neste stopp
  const stopTwistOf = k => { const l = tourLevelAt(k); const tw = l?.twist; return tw && typeof tw === 'object' && tw.name ? tw : null; };
  // ── the parts loaded after the home screen (parts.js): level = intro, HUD, result and run.js; town; more = map, daily, wardrobe, album, Tour ──
  const part = {}, jobs = {}; let gateN = 0;
  function needPart(name) {
    if (part[name]) return Promise.resolve(part[name]);
    return jobs[name] || (jobs[name] = Promise.all([loadPart(name), name === 'level' ? null : needPart('level')])
      .then(([m]) => { if (m.run) deps.onLevelCode?.(m.run); return (part[name] = m.screens.create(K, part.level)); })
      .catch(e => { jobs[name] = null; throw e; }));
  }
  // gate: open something that lives in such a part. At once when it is here; otherwise when it arrives, unless the player went elsewhere.
  function gate(name, fn) {
    const n = ++gateN, from = cur;
    if (part[name]) return fn(part[name]);
    const word = () => { if (n === gateN && cur === from) { toast('One moment …', 2600); say = setTimeout(word, 2500); } };
    let say = setTimeout(word, 350);
    return needPart(name).then(p => { clearTimeout(say); if (n === gateN && cur === from) fn(p); },
      e => { clearTimeout(say); console.warn(e); if (n === gateN && cur === from) toast('That did not load. Check your connection and tap again.', 4000); });
  }
  function town(...a) { return gate('town', p => p.town(...a)); }
  function openGazette(...a) { return gate('town', p => p.openGazette(...a)); }
  function wardrobe(...a) { return gate('more', p => p.wardrobe(...a)); }
  function album(...a) { return gate('more', p => p.album(...a)); }
  function tourJourney(...a) { return gate('more', p => p.tourJourney(...a)); }
  function map(...a) { return gate('more', p => p.map(...a)); }
  function daily(...a) { return gate('more', p => p.daily(...a)); }
  function intro(...a) { return gate('level', p => p.intro(...a)); }
  function hint(...a) { return part.level?.hint(...a); }
  function game(...a) { return part.level?.game(...a); }
  function updateHud(...a) { return part.level?.updateHud(...a); }
  function setBusy(...a) { return part.level?.setBusy(...a); }
  function record(...a) { return part.level?.record(...a); }
  function result(...a) { return part.level?.result(...a); }
  function canContinue(...a) { return part.level?.canContinue(...a); }
  function inspect(...a) { return part.level?.inspect(...a); }
  function speak(...a) { return part.level?.speak(...a); }
  function isNewFriend(...a) { return part.level?.isNewFriend(...a); }
  function birthday(...a) { return part.level?.birthday(...a); }
  function folkSvg(...a) { return part.level?.folkSvg(...a); }
  function folkLookByName(...a) { return part.level?.folkLookByName(...a); }
  function spendBooster(...a) { return part.level?.spendBooster(...a); }
  function setBoosterActive(...a) { return part.level?.setBoosterActive(...a); }
  function offerContinue(...a) { return part.level?.offerContinue(...a); }
  function showSkip(...a) { return part.level?.showSkip(...a); }
  function rescueFly(...a) { return part.level?.rescueFly(...a); }
  function takeBuddy(...a) { return part.level?.takeBuddy(...a); }
  function roundSummary(...a) { return part.level?.roundSummary(...a); }
  function hintButton(...a) { return part.level?.hintButton(...a); }
  function setHints(...a) { return part.level?.setHints(...a); }
  function goalTarget(...a) { return part.level?.goalTarget(...a); }
  function goalPulse(...a) { return part.level?.goalPulse(...a); }
  function comment(...a) { return part.level?.comment(...a); }
  function commentLine(...a) { return part.level?.commentLine(...a); }
  function quip(...a) { return part.level?.quip(...a); }
  function continueReachable(...a) { return part.level?.continueReachable(...a); }
  function commentatorFor(...a) { return part.level?.commentatorFor(...a); }
  function gazetteNew(...a) { return part.town?.gazetteNew(...a); }
  const K = {
    S, fnS, data, LV, BKINDS, $$, go, BOOST, bcount, F, look, start, CHAPTERS, regionAt, winStreak, settings, mount, tourOK, REGION_COL,
    twistShort, souvSvg, sceneOf, isWinter, wireSettings, $, persist, anim, easeInOutWalk, idlePose, turnAng, snd, later, chColor,
    settingsToggles, wireSound, daily, tourJourney, town, map, sheetCtl, openSheets, home, announce, rareById, pushBackStep, toast,
    A, PARTY_SVG, townInfo, today, openChests, LEVELS, tourLevelAt, itemsText, play, wardrobe, album, figWalk, figFront, RARES,
    myBirthday, albumKnown, albumCount, SOUV_ART, eveNow, tourUnlocked, lsGet, SKEY, tourBest, figTurnTo, SOUV_DEFS, mergeStored,
    chWinter, tourNext, tourGate, regionStrip, intro, stopTwistOf, roadHtml, wireRoad, rootEl, deps,
    get ui() { return ui; },
    get activeBuddy() { return activeBuddy; }, set activeBuddy(v) { activeBuddy = v; },
    get gameScope() { return gameScope; }, set gameScope(v) { gameScope = v; },
    get cur() { return cur; }, set cur(v) { cur = v; },
    get gameState() { return gameState; }, set gameState(v) { gameState = v; },
    get gzMem() { return gzMem; }, set gzMem(v) { gzMem = v; },
    get canSave() { return canSave; }, set canSave(v) { canSave = v; },
    get homeN() { return homeN; }, set homeN(v) { homeN = v; },
  };
  const ui = {
    home, map, intro, daily, town, wardrobe, album, play, game, updateHud, setBusy: b => setBusy(b), record: (level, state) => record(level, state), result, canContinue, inspect, openRules: () => gameScope?.data?.openRules?.(), toast, look,
    speak, isNewFriend, rareInfo: id => rareById(id), birthday, tour: tourJourney,
    // pass7 C2: en av byens seks (eller en sjelden / et navn) som SVG-innhold for viewBox «0 -14 100 114»; pose som F.fig
    folkFig: (name, pose) => folkSvg(name, pose || {}), folkLook: name => folkLookByName(name),
    // pass6 C2: avisen – gazette(key?) viser en utgave (standard: nyeste); gazetteNew() = utgaver som ikke er lest
    gazette: (key, o) => openGazette(key, o), gazetteNew: () => (gazetteNew() || []).map(i => i.key),
    get settings() { return { ...settings() }; },
    reload() { takeOver(S.load()); paintCb(); return data; },
    persist,   // pass8 C2: main uses this instead of store.save(ui.data): merges newer progress from other tabs first
    get data() { return data; },
    need: needPart,
    get current() { return cur?.name || null; },
    boosterCount, spendBooster, setBoosterActive, offerContinue, showSkip, rescueFly, hint, pushBackStep, takeBuddy: () => takeBuddy(),
    roundSummary, hintButton, setHints, announce, goalTarget, goalPulse,
    comment, commentLine, quip, canContinue: st => continueReachable(st), commentator: () => commentatorFor(gameScope?.data?.level),
    destroy() {
      if (cur) for (const f of cur.cleanups.splice(0)) try { f(); } catch (e) {}
      anims.clear(); if (raf) cancelAnimationFrame(raf); raf = 0;
      removeEventListener('storage', onStorage); removeEventListener('pageshow', onSeen); document.removeEventListener('visibilitychange', onSeen); removeEventListener('popstate', onPop);
      rootEl.removeEventListener('pointerdown', unlock); rootEl.removeEventListener('keydown', unlock);
      document.removeEventListener('keydown', onKeyMode, true); document.removeEventListener('pointerdown', onPtrMode, true);
      stage.remove(); toastEl.remove(); cur = null;
    },
  };
  return ui;
}

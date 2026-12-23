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

import { loadIcons } from './icons.js';   // pass9: rendered icons
import * as T3 from './town3d.js';
import { flatten, flatFor, bakeStr, nightArt, nightVersion } from './townflat.js';   // pass9 TOWN: the rendered town
import { createPhoto, drawThumb, photoAspect, VARIANTS } from './photo.js';   // pass8 C2: town photo
import * as SC from './scenes.js';   // pass9: rendered scenery (home, places, lettering, map)
import { warmLevel, loadLevelPacks } from './board.js';
import { compile, paint, rest as releaseTiles } from './tilecanvas.js';
import { pictures, cutReady } from './tilepaint.js';
import { openSprites, cutsDone, sprInline, spr, hasSpr, needPack, packMisses, packVersion } from './sprites.js';   // pass9: rendered parts inside SVG-as-image

// ─────────────────────────────────────────── hjelpere ───────────────────────────────────────────
const NBSP = ' ';
export const fmt = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const easeOut = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const easeIn = k => Math.pow(clamp(k, 0, 1), 2);
const easeInOut = k => { k = clamp(k, 0, 1); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);           // 0..1 innen [a,b]
const hash = (a, b = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return h; };
const f1 = v => Math.round(v * 10) / 10;
const TAU_ = Math.PI * 2;
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const vibrate = p => { try { navigator.vibrate?.(p); } catch (e) {} };
const hoverish = () => { try { return matchMedia('(hover:hover) and (pointer:fine)').matches; } catch (e) { return false; } };

const COLOR_NAME = ['red', 'yellow', 'green', 'blue', 'purple', 'orange'];
const COLOR_PL = ['reds', 'yellows', 'greens', 'blues', 'purples', 'oranges'];
const COLOR_HEX = ['#ef476f', '#ffc43d', '#1fc98e', '#48b7f8', '#9a5cf0', '#ff8a4c'];
const SPECIAL_NAME = { bearer: 'Lifter', conductor: 'Conductor', acrobat: 'Acrobat', circus: 'Circus', postman: 'Postman' };
const SPECIAL_PL = { bearer: 'Lifters', conductor: 'Conductors', acrobat: 'Acrobats', circus: 'Circuses', postman: 'Postmen' };
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Gange fra siden: fase fra tilbakelagt strekning (i figur-enheter), så føttene ikke sklir.
// Beina er strake streker hofte→fot; hofta løftes når beina er samlet, så beinlengden holder seg lik.
const STRIDE = 11;
function walkPose(dist, extra) {
  const sw = Math.sin(dist / STRIDE), dx = Math.abs(sw * 11);
  const by = -(Math.sqrt(25.5 * 25.5 - dx * dx) - 23);
  return { sw, by, lean: 2.5, face: 'happy', ...extra };
}

// ─────────────────────────────────────────── replikker ───────────────────────────────────────────
export const SPEECH = [
  { good: ['Finally!', 'That’s how it’s done!', 'Move it!', 'Yes, now!'], big: ['FINALLY!', 'More of that!', 'Full speed!'], none: ['Come on …', 'We’re waiting!', 'Hello?'], win: ['Done at last!', 'Quick work!'] },
  { good: ['Yippee!', 'Hooray!', 'So fun!', 'Hi hi!'], big: ['YIPPEE!', 'Best day ever!', 'Again!'], none: ['Next time!', 'Hmm, hop?'], win: ['Yippee, we won!', 'Party!'] },
  { good: ['Nice.', 'Nice and calm.', 'Good job.', 'All good.'], big: ['Very nice.', 'Lovely.', 'That was good.'], none: ['Take it easy.', 'Breathe in …'], win: ['Nice. Very nice.', 'Well done.'] },
  { good: ['See that?', 'What happened?', 'Whoa, there!', 'Did you see?'], big: ['Did you see THAT?', 'Wow, look!', 'Where did that come from?'], none: ['Where did everyone go?', 'See anything?'], win: ['So we won?', 'Was that it?'] },
  { good: ['Dreamy …', 'Like a dream …', 'Ooh …', 'Beautiful …'], big: ['Pure magic …', 'Am I awake?', 'Stars …'], none: ['Daydreaming …', 'Zzz … huh?'], win: ['What a dream …', 'Magical …'] },
  { good: ['Easy match.', 'Simple.', 'Got it.', 'Of course.'], big: ['Pro level.', 'Super easy!', 'Thumbs up!'], none: ['Next one’s mine.', 'Just wait.'], win: ['Easy win.', 'As expected.'] },
];
// tap / siste runde uten seier: bekymret eller håpefull – aldri jubel
const LOSE_LINES = [
  ['Grr. One more go!', 'Not today …', 'Grr.'], ['Oh no …', 'Aww, next time!', 'We’ll get them!'], ['That’s okay.', 'Deep breath.', 'We tried.'],
  ['Wait, it’s over?', 'Did we lose?', 'Huh?'], ['Was it a dream?', 'Sigh …', 'Not this time …'], ['I let them win.', 'Next time, easy.', 'Hmph.'],
];
SPEECH.forEach((s, i) => { s.lose = LOSE_LINES[i]; });
// hendelser i runden: hvem det gjelder sier noe som passer (sjeldent nok til å holde seg friskt)
export const EVENT_LINES = {
  wake: ['Five more minutes …', 'I’m up! I’m up!', 'Was I snoring?', 'Is it breakfast?', 'Who turned the lights on?'],
  stubborn: ['FINE.', 'Okay, okay!', 'I was going anyway.', 'You win this time.', 'Hmph. Fine.'],
  umbrella: ['My umbrella!', 'Hey, it’s not even raining!', 'Whoosh!'],
  crate: ['Free at last!', 'It was dusty in there!', 'Thanks for the lift!', 'Ta-da!'],
  guard: ['Shift’s over!', 'Lunch break!', 'Fine, I’m off.', 'Nobody saw that.'],
  snowman: ['Tell my carrot I loved it …', 'I’m melting!', 'Spring already?', 'Drip … drip …'],
  snowhit: ['Brr! Watch it!', 'Hey, that tickles!', 'My scarf!'],
  home: ['Bye, Mum!', 'Home sweet home!', 'Bon voyage!', 'Send a postcard!'],
  rare: ['Was that who I think it was?', 'A celebrity!', 'Autograph, please!'],
  combo: ['Did you see THAT?', 'Best friends forever!', 'Teamwork!', 'Kaboom!'],
  wrap: ['Wheee!', 'Round and round!', 'I’m dizzy …', 'Again! Again!'],
  door: ['Not again!', 'Who left the door open?', 'Out I go!', 'Back in a minute!'],
  undo: ['Make up your mind!', 'Back again?', 'Déjà vu …'],
};
const usedLines = new Set();
// en replikk som ikke er brukt i økta ennå (når alle er brukt, begynner vi på nytt)
function freshPick(arr, seed) {
  if (!arr?.length) return '';
  for (let k = 0; k < arr.length; k++) { const l = arr[(seed + k) % arr.length]; if (!usedLines.has(l)) { usedLines.add(l); return l; } }
  for (const l of arr) usedLines.delete(l);
  const l = arr[seed % arr.length]; usedLines.add(l); return l;
}
export function quip(kind, seed = 0) { return freshPick(EVENT_LINES[kind], hash(seed | 0, 77)); }
export function pickLine(color, mood = 'good', seed = 0) {
  const set = SPEECH[color] || SPEECH[0];
  const arr = set[mood] || set.good;
  return freshPick(arr, hash(seed, color * 7 + 3));
}

// Etter en runde: 1–2 figurer på brettet sier noe i sin farges stil.
export function roundSpeech(state, res, opts = {}) {
  const max = opts.max ?? 2;
  if (!state || !state.grid) return [];
  const ev = res?.events || [];
  const byColor = new Map();
  let casc = 0, chain = 1, specials = 0, groups = 0;
  for (const e of ev) {
    if (e.type === 'cascade') casc = Math.max(casc, e.level);
    if (e.type === 'match') for (const g of e.groups) {
      groups++; chain = Math.max(chain, g.chain || 1);
      byColor.set(g.color, (byColor.get(g.color) || 0) + g.cells.length);
    }
    if (e.type === 'specialCreated') specials++;
  }
  let mood = !groups ? 'none' : (res?.perfect || casc >= 3 || chain >= 2 || specials) ? 'big' : 'good';
  if (state.won && state.over) mood = 'win';
  else if (state.over && !state.won) mood = 'lose';                 // tapt / siste runde: ingen jubel
  const seed = hash(state.round | 0, (state.score | 0) + 11);
  // hendelseslinje: den det gjaldt (finnes den fortsatt på brettet) sier noe som passer
  let evLine = null;
  if (mood !== 'lose' && mood !== 'win') {
    const findId = id => { for (let r = 0; r < state.grid.length; r++) for (let c = 0; c < (state.grid[r]?.length | 0); c++) if (state.grid[r][c]?.id === id) return [r, c, state.grid[r][c]]; return null; };
    const pri = ['rare', 'combo', 'snowman', 'home', 'guard', 'stubborn', 'wake', 'crate', 'umbrella'];
    let best = null;
    for (const e of ev) {
      let k = e.type;
      if (k === 'snowman') k = (e.left || []).some(x => (x | 0) <= 0) ? 'snowman' : 'snowhit';
      if (!EVENT_LINES[k] || !pri.includes(e.type)) continue;
      if (!best || pri.indexOf(e.type) < pri.indexOf(best.e.type)) best = { e, k };
    }
    // ikke hver runde: omtrent annenhver gang det skjer noe
    if (best && hash(seed, 5) % 100 < (opts.eventChance ?? 60)) {
      const ids = best.e.tileIds || (best.e.tileId != null ? [best.e.tileId] : []);
      const at = ids.map(findId).find(Boolean);
      evLine = { at, text: freshPick(EVENT_LINES[best.k], hash(seed, 99)) };
    }
  }
  let colors = [...byColor.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  if (!colors.length) colors = Array.from({ length: state.C || 5 }, (_, i) => i).sort((a, b) => hash(seed, a) - hash(seed, b));
  const N = state.N || state.grid.length, out = [], used = new Set();
  if (evLine?.at && evLine.at[0] > 0 && !evLine.at[2].crate) {
    const [r, c, t] = evLine.at;
    used.add([r, c]);
    out.push({ r, c, tileId: t.id, color: t.color, text: evLine.text, delay: 0, event: true });
    evLine = null;
  }
  for (const color of colors) {
    if (out.length >= max) break;
    const cand = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const t = state.grid[r]?.[c];
      if (!t || t.color !== color || t.sleep || t.crate) continue;
      if ([...used].some(([ur, uc]) => Math.abs(ur - r) + Math.abs(uc - c) < 3)) continue;  // ikke oppå hverandre
      cand.push([r, c, t]);
    }
    if (!cand.length) continue;
    // helst ikke helt øverst (boblen skal få plass over hodet)
    cand.sort((a, b) => (a[0] === 0) - (b[0] === 0) || hash(seed, a[2].id) - hash(seed, b[2].id));
    const [r, c, t] = cand[0];
    used.add([r, c]);
    out.push({ r, c, tileId: t.id, color, text: evLine ? evLine.text : pickLine(color, mood, seed + out.length * 31), delay: out.length * 420, event: !!evLine || undefined });
    evLine = null;
  }
  return out;
}

// ─────────────────────────────────────────── mål ───────────────────────────────────────────
export function goalText(g, more = false) {
  if (g.type === 'paint' && typeof g.n !== 'number') return 'Chalk every square';
  if (g.type === 'snow' && typeof g.n !== 'number') return 'Clear every snowy square';
  const n = g.n, pl = (one, many) => (n === 1 ? one : many), N = more ? `${fmt(n)} more` : fmt(n);
  switch (g.type) {
    case 'score': return `Get ${N} ${pl('point', 'points')}`;
    case 'rescue': return g.color == null ? `Rescue ${N} ${pl('figure', 'figures')}` : `Rescue ${N} ${n === 1 ? COLOR_NAME[g.color] : COLOR_PL[g.color]}`;
    case 'chain': return `Make ${N} ${pl('chain', 'chains')}`;
    case 'square': return `Make ${N} ${pl('square', 'squares')}`;
    case 'special': return g.kind && SPECIAL_NAME[g.kind] ? `Make ${N} ${n === 1 ? SPECIAL_NAME[g.kind] : SPECIAL_PL[g.kind]}` : `Make ${N} ${pl('special figure', 'special figures')}`;
    case 'link': return `Join ${N} ${pl('figure', 'figures')} in chains`;
    case 'combo': return `Make ${N} super ${pl('combo', 'combos')}`;
    case 'wake': return `Wake ${N} ${pl('sleeper', 'sleepers')}`;
    case 'crate': return `Smash ${N} ${pl('crate', 'crates')}`;
    case 'paint': return `Chalk ${N} ${pl('square', 'squares')}`;
    case 'home': return `Bring ${N} ${pl('traveller', 'travellers')} home`;
    case 'guard': return `Send ${N} ${pl('guard', 'guards')} away`;
    case 'snow': return `Clear ${N} snowy ${pl('square', 'squares')}`;
    case 'snowman': return `Melt ${N} ${pl('snowman', 'snowmen')}`;
    case 'pip': return typeof n !== 'number' || (n === 1 && !more) ? 'Catch Pip the Mischief Kid' : `Catch ${N} ${pl('Pip', 'Pips')}`;   // pass 7 (C1)
    case 'umbrella': return `Pop ${N} ${pl('umbrella', 'umbrellas')}`;
    default: return `${g.type} ${n}`;
  }
}
const GOAL_IC = { score: 'star', link: 'chain', rescue: 'none' };
function goalIcon(g, F) {
  const s = (inner, vb = '0 0 24 24') => `<svg data-ic="${GOAL_IC[g.type] || g.type}" class="gi" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
  switch (g.type) {
    case 'score': return s(`<path d="M12 2.6l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.4l-5.6 3.2 1.3-6.2L3 9.1l6.3-.7z" fill="#f4a72c" stroke="#b86d00" stroke-width="1.2" stroke-linejoin="round"/>`);
    case 'rescue': {
      const c = g.color ?? 0;
      // fargeblind-symbolet (vises bare når .app har .cb) – hodet alene sier ikke hvilken farge målet gjelder
      const cb = g.color != null ? `<i class="gi-cb" aria-hidden="true">${(F?.GLYPH || ['●', '▲', '■', '◆', '★', '✚'])[c] || ''}</i>` : '';
      return `<span class="gi-box">${F ? `<svg class="gi gi-fig" viewBox="24 -4 52 54" aria-hidden="true">${F.fig(c, { face: 'happy', shadow: false }, 3, {})}</svg>`
        : s(`<circle cx="12" cy="12" r="9" fill="${COLOR_HEX[c]}"/>`)}${cb}</span>`;
    }
    case 'link':
    case 'chain': return s(`<rect x="2.5" y="8" width="11" height="8" rx="4" fill="none" stroke="#48b7f8" stroke-width="2.6"/><rect x="10.5" y="8" width="11" height="8" rx="4" fill="none" stroke="#f4a72c" stroke-width="2.6"/>`);
    case 'square': return s(`<rect x="3" y="3" width="8" height="8" rx="2" fill="#1fc98e"/><rect x="13" y="3" width="8" height="8" rx="2" fill="#1fc98e"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#1fc98e"/><rect x="13" y="13" width="8" height="8" rx="2" fill="#1fc98e"/>`);
    case 'special': return s(`<path d="M12 1.5l2.2 7.1 7.3.3-5.8 4.5 2.1 7.1L12 16.3l-5.8 4.2 2.1-7.1L2.5 8.9l7.3-.3z" fill="#9a5cf0"/><circle cx="12" cy="11.5" r="2.4" fill="#fff6c2"/>`);
    case 'wake': return s(`<path d="M4 6h7l-7 8h7M13.5 4h6l-6 7h6" fill="none" stroke="#7a8cff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18" cy="18" r="3.6" fill="#ffc43d"/>`);
    case 'crate': return s(`<rect x="3" y="4" width="18" height="16" rx="2" fill="#c98b4b" stroke="#8a5a2b" stroke-width="1.6"/><path d="M5 17.5L19 6.5" stroke="#8a5a2b" stroke-width="2.4" stroke-linecap="round"/><path d="M3.8 9.3h16.4M3.8 14.7h16.4" stroke="#e2a865" stroke-width="1.2"/>`);
    // bemalt rute: et lite flislagt teppe med kritt-konfetti
    case 'paint': return s(`<rect x="3" y="3" width="18" height="18" rx="4.5" fill="#ffd9e4" stroke="#ef476f" stroke-width="1.6"/><path d="M3.8 9.5C8 7 11 12 15 9.6S19.6 7.6 20.4 8.4M3.8 15.6c4-2.4 7 2.4 11-.1s4.6-1.9 5.4-1.1" fill="none" stroke="#ef476f" stroke-width="1.5" stroke-linecap="round" opacity=".7"/><circle cx="7.4" cy="6.4" r="1.3" fill="#48b7f8"/><circle cx="16.6" cy="12.4" r="1.3" fill="#1fc98e"/><circle cx="9.6" cy="18.4" r="1.3" fill="#ffc43d"/>`);
    // ballong på snor
    case 'home': return s(`<path d="M12.6 15.6c-.8 2 1.4 2.8.4 4.6s-1.6 1.6-1.2 2.8" fill="none" stroke="#8a7a90" stroke-width="1.2" stroke-linecap="round"/><ellipse cx="12" cy="8.6" rx="6.4" ry="7.2" fill="#ef476f" stroke="#b02a4e" stroke-width="1.2"/><path d="M10.8 15.4h2.6l-.6 1.4h-1.4z" fill="#b02a4e"/><ellipse cx="9.6" cy="6" rx="1.6" ry="2.4" fill="#fff" opacity=".55" transform="rotate(-20 9.6 6)"/>`);
    // vaktlue med skygge og merke
    case 'guard': return s(`<path d="M4 13.6c0-5 3.6-8.4 8-8.4s8 3.4 8 8.4z" fill="#5b6b9e" stroke="#2a3566" stroke-width="1.3" stroke-linejoin="round"/><path d="M2.6 13.4h18.8c.6 0 .9.6.6 1.1-.9 1.6-3 2.7-10 2.7S2.9 16.1 2 14.5c-.3-.5 0-1.1.6-1.1z" fill="#2a3566" stroke="#8fa0d6" stroke-width=".8"/><path d="M12 6.6l1.2 2.3 2.5.3-1.8 1.7.5 2.4L12 12.1l-2.4 1.2.5-2.4-1.8-1.7 2.5-.3z" fill="#ffc43d"/>`);
    // snødekt rute: en flis med snøfnugg
    case 'snow': return s(`<rect x="3" y="3" width="18" height="18" rx="4.5" fill="#e6f4ff" stroke="#5aa9d6" stroke-width="1.6"/><path d="M3.8 15.2c3-1.6 5.2.6 8.2-.4s5.4-1.8 8.2-.2V19a2 2 0 0 1-2 2H5.8a2 2 0 0 1-2-2z" fill="#fff" stroke="#bfe0f5" stroke-width=".8"/><path d="M12 5v9M8.1 7.2l7.8 4.6M15.9 7.2l-7.8 4.6" stroke="#3f8fc4" stroke-width="1.6" stroke-linecap="round"/><path d="M10.6 5.6L12 7l1.4-1.4M10.6 13.4L12 12l1.4 1.4" fill="none" stroke="#3f8fc4" stroke-width="1.1" stroke-linecap="round"/>`);
    // snømann med lue og skjerf
    case 'snowman': return s(`<circle cx="12" cy="16.4" r="5.8" fill="#fff" stroke="#8fb6d4" stroke-width="1.2"/><circle cx="12" cy="8.6" r="4.2" fill="#fff" stroke="#8fb6d4" stroke-width="1.2"/><path d="M8.6 12h6.8l-.4 1.6H9z" fill="#ef476f"/><path d="M14 12.4l1.6 3.2" stroke="#ef476f" stroke-width="1.6" stroke-linecap="round"/><path d="M8.4 5.2h7.2l-1-3.4H9.4z" fill="#3a2542"/><rect x="7.6" y="4.8" width="8.8" height="1.4" rx=".7" fill="#3a2542"/><circle cx="10.6" cy="8.2" r=".8" fill="#2a1d2e"/><circle cx="13.4" cy="8.2" r=".8" fill="#2a1d2e"/><path d="M12 9.2l2.8.8-2.8.6z" fill="#ff8a4c"/>`);
    // pass 7 (C1): Pip – stripete hette, frekt glis
    case 'pip': return s(`<defs><clipPath id="gipc"><path d="M3.4 13C3.4 6.6 7.2 2.6 12 2.6s8.6 4 8.6 10.4z"/></clipPath></defs><path d="M3.4 13C3.4 6.6 7.2 2.6 12 2.6s8.6 4 8.6 10.4z" fill="#ef476f"/><g clip-path="url(#gipc)" fill="#fff"><rect x="2" y="4.2" width="20" height="2"/><rect x="2" y="8" width="20" height="2"/></g><path d="M3.4 12.6c0 4.8 3.8 8.8 8.6 8.8s8.6-4 8.6-8.8z" fill="#f2c39b" stroke="#ef476f" stroke-width="1.4"/><circle cx="9.2" cy="14" r="1.1" fill="#2a1d2e"/><path d="M13.6 13.4l2.2.6" stroke="#2a1d2e" stroke-width="1.2" stroke-linecap="round"/><path d="M9.4 17.2q3 2 5.6-.6" fill="none" stroke="#2a1d2e" stroke-width="1.2" stroke-linecap="round"/>`);
    case 'umbrella': return s(`<path d="M3 12a9 8 0 0 1 18 0c-1.4-1-3-1-4.5 0-1.4-1-3-1-4.5 0-1.4-1-3-1-4.5 0-1.5-1-3.1-1-4.5 0z" fill="#48b7f8" stroke="#1f6fa8" stroke-width="1.1" stroke-linejoin="round"/><path d="M12 12v7a2 2 0 0 1-4 0" fill="none" stroke="#5a4a60" stroke-width="1.6" stroke-linecap="round"/>`);
    default: return s(`<circle cx="12" cy="12" r="8" fill="#f4a72c"/>`);
  }
}

// ─────────────────────────────────────────── del resultat ───────────────────────────────────────────
function roundEmoji(p) { return p <= 0 ? '⬜' : p < 250 ? '🟨' : p < 600 ? '🟩' : p < 1200 ? '🟦' : '🟪'; }
export function shareText(level, score, stars, roundPoints = []) {
  const d = String(level?.date || '').split('-').map(Number);
  const when = d.length === 3 && d[2] ? `${d[1]}/${d[2]}` : '';
  const st = '⭐'.repeat(clamp(stars | 0, 0, 3)) + '☆'.repeat(3 - clamp(stars | 0, 0, 3));
  const num = String(Math.round(score || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const row = roundPoints.map(roundEmoji).join('');
  return `Slide & Match${when ? ' ' + when : ''} ${st} ${num} pts${row ? '\n' + row : ''}`;
}
async function copyText(text) {
  // execCommand først (synkront i klikket – virker i sandkasse), så clipboard-API
  let ok = false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove();
  } catch (e) { ok = false; }
  if (!ok) try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
  return ok;
}

// ─────────────────────────────────────────── SVG-ikoner ───────────────────────────────────────────
const STAR_PATH = 'M12 1.8l3.1 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.4 3.6 1.5-7.1L1.7 9.2l7.2-.8z';
const starSvg = (on, cls = '') => `<svg class="star ${on ? 'on' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path class="star-bg" d="${STAR_PATH}"/><path class="star-fg" d="${STAR_PATH}"/></svg>`;
const ICON = {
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

// ─────────────────────────────────────────── createUI ───────────────────────────────────────────
// medalje (mestring): on = vunnet; cls 'new' animeres
const medalSvg = (on, cls = '') => `<svg class="medal ${on ? 'on' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path class="m-rib" d="M7 1.5h4l2.2 7.2-3.4 1.6zM17 1.5h-4l-2.2 7.2 3.4 1.6z"/><circle class="m-disc" cx="12" cy="15" r="7.2"/><path class="m-star" d="M12 10.6l1.35 2.75 3.03.44-2.19 2.13.52 3.02L12 17.5l-2.71 1.44.52-3.02-2.19-2.13 3.03-.44z"/></svg>`;
const ALBUM_SVG = '<svg data-ic="album" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18.5" rx="2.6" fill="currentColor" opacity=".25"/><rect x="4" y="3" width="16" height="18.5" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="3.2" fill="currentColor"/><path d="M7.4 17.6c.8-2.4 2.6-3.6 4.6-3.6s3.8 1.2 4.6 3.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const FLAG_SVG = '<svg data-ic="flag" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 21.5V3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M6.5 3.6h12l-2.8 4.2 2.8 4.2h-12z" fill="#ef476f" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="11.6" cy="7.8" r="1.6" fill="#fff3c4"/></svg>';
// snøfnugg (vinterkapittelet på kartet)
const FLAKE_PATH = 'M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.6 3.9L12 6.3l2.4-2.4M9.6 20.1L12 17.7l2.4 2.4M3.2 10.4l3.3.9-.9 3.3M20.8 13.6l-3.3-.9.9-3.3M4.2 15.5l3.2-.9.9 3.3M19.8 8.5l-3.2.9-.9-3.3';
const FLAKE_SVG = `<svg data-ic="flake" class="flake" viewBox="0 0 24 24" aria-hidden="true"><path d="${FLAKE_PATH}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SNOWFLAKES = Array.from({ length: 16 }, (_, i) => {
  const h = (Math.imul(i + 3, 2654435761) >>> 0), x = 8 + (h % 284), y = 6 + ((h >>> 9) % 108), s = .35 + ((h >>> 17) % 5) * .12;
  return `<g transform="translate(${x} ${y}) scale(${s.toFixed(2)}) translate(-12 -12)" style="--i:${i % 7}" class="sf"><path d="${FLAKE_PATH}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></g>`;
}).join('');
const aOrAn = w => (/^[aeiou]/i.test(String(w)) ? `an ${w}` : `a ${w}`);

export function createUI(rootEl, deps = {}) {
  const F = deps.figures, S = deps.store, A = deps.audio || {}, LV = deps.levels || {};
  const LEVELS = LV.LEVELS || [], CHAPTERS = LV.CHAPTERS || [];
  needPack('look');                                                             // pass9 LOOK: the pointing glove (10 KB)
  setTimeout(() => loadIcons('icons2'), 9000);   // pass9: souvenirs can wait (drawn fallback); the main sheet: main.js, after the figures
  if (!F || !S) throw new Error('createUI: deps.figures and deps.store are required');
  const today = () => (deps.today ? deps.today() : S.todayStr ? S.todayStr() : new Date().toISOString().slice(0, 10));
  const snd = (name, ...a) => { try { A[name]?.(...a); } catch (e) {} };

  let data = S.load();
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
  const OUTFITS = () => (Array.isArray(S.OUTFITS) ? S.OUTFITS : []);
  const medalsTotal = () => {
    if (fnS('medalsTotal')) { try { return S.medalsTotal(data) | 0; } catch (e) {} }
    let n = 0; for (const v of Object.values(data.levels || {})) n += Array.isArray(v?.mastery) ? v.mastery.length : 0; return n;
  };
  const unlockedOutfits = () => {
    if (fnS('unlockedOutfits')) { try { const u = S.unlockedOutfits(data); if (Array.isArray(u)) return u.map(x => (typeof x === 'string' ? x : x?.id)); } catch (e) {} }
    const m = medalsTotal(); return OUTFITS().filter(o => m >= (o.medals | 0)).map(o => o.id);
  };
  const masteryFor = level => {
    if (!level || level.daily || typeof LV.masteryFor !== 'function') return [];
    if (!level.tour && (level.id | 0) <= 3) return [];                                  // opplæringen: ingen medaljer ennå
    try { const m = LV.masteryFor(level); return Array.isArray(m) ? m.filter(x => x && x.id).slice(0, 3) : []; } catch (e) { return []; }
  };
  const masteryHave = id => {
    if (fnS('masteryHave')) { try { const m = S.masteryHave(data, id); if (Array.isArray(m)) return m; } catch (e) { /* fallback */ } }
    const t = /^tour-(\d+)$/.exec(String(id)), rec = t ? data.tour?.stops?.[t[1]] : data.levels?.[id];
    return Array.isArray(rec?.mastery) ? rec.mastery : [];
  };
  const winStreak = () => Math.max(0, data.winStreak | 0);
  const startSpecialFor = (n, level) => { try { return fnS('startSpecialFor') ? S.startSpecialFor(n, level) : null; } catch (e) { return null; } };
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
  const lvTitle = level => (level.encore ? `Encore · Level ${level.id}` : level.daily ? 'Daily Puzzle' : level.tour ? `Tour stop ${level.tour}` : `Level ${level.id}`);
  const BOOST = S.BOOSTERS || { hammer: { name: 'Hammer' }, plus: { name: '+1 Slide' }, shuffle: { name: 'Shuffle' } };
  const BKINDS = Object.keys(BOOST);
  const bcount = k => (data.boosters?.[k] | 0);
  const DOCK_KINDS = BKINDS.filter(k => k !== 'round');          // «+1 Round» brukes bare når rundene er slutt (offerContinue)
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
    if (!prev) rootEl.querySelector('.boot')?.remove();   // the loading picture from index.html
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
  const topbar = (title, backTo = 'home', extra = '') => `<header class="topbar">
      <button class="icon-btn" data-back="${backTo}" aria-label="Back">${ICON.back}</button>
      <h2 class="topbar-title">${title}</h2>${extra || '<span class="topbar-gap"></span>'}</header>`;
  function wireBack(scope, fallback) {
    for (const b of $$(scope, '[data-back]')) b.addEventListener('click', () => go(b.dataset.back || fallback, { back: true }));
  }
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

  // ── figur-hjelpere ──
  const VB = '0 -14 100 114';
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
  const GZ_SVG = '<svg data-ic="gazette" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" fill="#fff6ea" stroke="currentColor" stroke-width="1.8"/><path d="M6 8h12" stroke="currentColor" stroke-width="2.4"/><path d="M6 12h5M6 15h5M6 18h5" stroke="currentColor" stroke-width="1.4"/><rect x="13" y="11" width="5" height="7" rx="1" fill="#ef476f"/></svg>';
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
      if (typeof deps.resumeRun !== 'function') return start(runL, { run: run.run });
      let ok = false; try { ok = deps.resumeRun(); } catch (e) { console.error(e); }
      if (ok === false) { toast('That round is gone – let’s start fresh!'); if (ui.current === 'home') home(); }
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
    later(scope, () => { loadLevelPacks(nextL).then(() => { if (nextL) SC.warmScene(sceneOf(nextL)); return SC.loadScenes(); }).then(() => { needPack('wear'); }); }, 300);
    // pass9 TOWN: the town's pictures are fetched while the home screen rests, so that the town opens at once (not when the player saves data)
    if (!navigator.connection?.saveData && !(navigator.deviceMemory <= 2)) later(scope, () => { const go = () => { if (cur === scope) { T3.townMode(eveNow()); T3.loadTown().then(ok => { if (ok) prebakeTown(scope); }).catch(() => {}); } }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else go(); }, 5000);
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

  // ═══════════════════════════════════════════ KART ═══════════════════════════════════════════
  function map(opts = {}) {
    mergeStored();
    const st = S.starsTotal(data), nextId = S.nextLevelId(data, LEVELS);
    const chapters = CHAPTERS.length ? CHAPTERS : [...new Set(LEVELS.map(l => l.chapter))].map(id => ({ id, name: `Chapter ${id}`, intro: '' }));
    const body = chapters.map(ch => {
      const ls = LEVELS.filter(l => l.chapter === ch.id);
      if (!ls.length) return '';
      const got = ls.reduce((a, l) => a + (data.levels[l.id]?.stars | 0), 0);
      const open = S.isLevelUnlocked(data, LEVELS, ls[0].id);
      const wint = chWinter(ch), full = got >= ls.length * 3;
      // pass6 C2: lite kapittelbilde (en figur med kapittelets farge og en hette), og fullførte kapitler (alle ★★★) som smale rader
      const HD = F.HOODS || [], hd = HD.length ? HD[(ch.id - 1) % HD.length].id || HD[(ch.id - 1) % HD.length] : 'bear';
      const art = `<svg class="ch-art" viewBox="24 -4 52 54" aria-hidden="true">${F.fig((ch.id - 1) % 6, { face: 'happy', shadow: false }, 30 + ch.id, { hood: typeof hd === 'string' ? hd : 'bear', ...(wint ? { outfit: { neck: 'scarf' } } : {}) })}</svg>`;
      const head = `<span class="ch-num">${wint ? FLAKE_SVG : ch.id}<span class="sr">${ch.id}</span></span>${art}<div><h3>${esc(ch.name)}</h3>${full ? '' : `<p>${esc(ch.intro || '')}</p>`}</div>
          <span class="ch-stars" ${full ? `aria-label="All ${got} stars"` : ''}>${starSvg(true, 'tiny')}${full ? ICON.check : `${got}/${ls.length * 3}`}</span>`;
      // pass9 SCENES: the levels stand along a road that winds through the place
      const road = SC.roadFor(ls.length), won1 = l => (data.levels[l.id]?.stars | 0) > 0;
      const stones = road.S.map(q => `<i class="stone ${won1(ls[q.to - 1]) ? 'on sp-s-on' : 'sp-s-off'}" style="left:${f1(q.x)}%;top:${f1(q.y)}px" aria-hidden="true"></i>`).join('');
      const pic = SC.scenePic(SC.chScene(ch.id, wint));
      const lv = `<ol class="levels n${ls.length}" style="--lh:${road.h}px;--lw:${road.w}%">${ls.map((l, li) => {
          const rec = data.levels[l.id], s = rec?.stars | 0, un = S.isLevelUnlocked(data, LEVELS, l.id);
          // Rollos rekord: «3★ = runde 4 · din beste: runde 6» (store.parInfo) – bare der 3★ mangler
          let par = null; if (un && s < 3 && fnS('parInfo')) { try { par = S.parInfo(data, l.id, l); } catch (e) { par = null; } }
          const parTxt = par?.par ? `3★ by round ${par.par}${par.best ? ` · best ${par.best}` : ''}` : '';
          const cur1 = l.id === nextId && un && !s, H = l.hard ? 'h' : '', q = road.P[li];
          const pad = rec?.encore ? 'gold' : cur1 ? H + 'cur' : s ? H + 'done' : !un ? H + 'lock' : wint && !H ? 'ice' : H + 'open';
          return `<li style="--x:${f1(q.x - road.w / 2)}%;--y:${q.y - 30}px"><button class="lvl ${un ? '' : 'locked'} ${l.id === nextId && un && !s ? 'current' : ''} ${s ? 'done' : ''} ${l.hard ? 'hard' : ''} ${rec?.encore ? 'm8-gold' : ''}" data-id="${l.id}" ${un ? '' : 'disabled'}
            aria-label="Level ${l.id}: ${esc(l.name)}${l.hard ? ' (challenge level)' : ''}${un ? `, ${s} of 3 stars` : ', locked'}${rec?.encore ? ', Encore won' : ''}${parTxt ? `. ${parTxt}` : ''}">
            ${l.hard ? `<span class="lvl-crown" aria-hidden="true">${ICON.crown}</span>` : ''}<span class="lvl-num sp-n-${pad}">${un ? l.id : ICON.lock}</span>
            <span class="lvl-stars">${[0, 1, 2].map(i => starSvg(i < s, 'tiny')).join('')}</span>${parTxt && s ? `<span class="lvl-par" aria-hidden="true" title="Rollo got 3★ by round ${par.par}${par.best ? ` · your best: round ${par.best}` : ''}">3★ by <span class="nw">round ${par.par}</span></span>` : ''}</button></li>`;
        }).join('')}${stones ? `<li class="stones" role="presentation" aria-hidden="true">${stones}</li>` : ''}</ol>`;
      const cls = `chapter land ${open ? '' : 'locked'} ${wint ? 'winter' : ''} ${full ? 'full' : ''}`, sty = `style="--ch:${chColor(ch)};--g:${SC.groundOf(SC.chScene(ch.id, wint))}"`;
      const snow = wint ? `<svg class="ch-snow" viewBox="0 0 300 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SNOWFLAKES}</svg>` : '';
      if (full) return `<details class="${cls}" ${sty}><summary>${pic}${head}<span class="ch-chev" aria-hidden="true">›</span></summary>${lv}</details>`;
      return `<section class="${cls}" ${sty}>${pic}${snow}<header>${head}</header>${lv}</section>`;
    }).join('');
    let toChest = (S.CHEST_EVERY || 10) - (st % (S.CHEST_EVERY || 10));
    if (fnS('nextChestAt')) { try { const nc = S.nextChestAt(data); if (nc && nc.left > 0) toChest = nc.left; } catch (e) {} }
    SC.loadScenes();
    const scope = mount('map', `${topbar('Levels', 'home', `<span class="pill">${starSvg(true, 'pill-star')}<b>${st}</b></span>`)}
      <p class="map-legend"><span>${ICON.crown} Challenge level – extra tough</span><span>${ICON.chest} Next chest: ${toChest} more ★</span></p>
      <div class="chapters">${body}</div>
      ${tourUnlocked() ? (() => { const n = tourNext(), tl = tourLevelAt(n); return tl ? `<section class="card tour-entry">
        <span class="jr-badge jr-tour">${FLAG_SVG}</span>
        <div class="te-txt"><small>${LEVELS.every(l => (data.levels[l.id]?.stars | 0) > 0) ? 'All levels cleared' : 'Bonus stops'}</small><b>The Tour</b><span>Endless new stops, a festival every 5th stop.${tourBest() ? ` Best: stop ${tourBest()}.` : ''}</span></div>
        ${tourGate() ? `<p class="tj-lock m8-gate">${ICON.lock}<span>${esc(tourGate().text)}</span></p>` : `<button class="btn go" data-act="tour">${ICON.play}<span>Stop ${n}</span></button>`}
        ${regionAt(n) ? `<div class="te-strip">${regionStrip(n)}</div><button class="btn small te-journey" data-act="journey">${FLAG_SVG}<span>Journey &amp; souvenirs</span></button>` : ''}</section>` : ''; })() : ''}`, opts);
    wireBack(scope, 'home');
    $(scope, '[data-act=tour]')?.addEventListener('click', () => { const l = tourLevelAt(tourNext()); if (l) play(l); });
    $(scope, '[data-act=journey]')?.addEventListener('click', () => tourJourney({ from: 'map' }));
    for (const b of $$(scope, '.lvl')) b.addEventListener('click', () => {
      const l = LEVELS.find(x => String(x.id) === b.dataset.id); if (l) intro(l);
    });
    const curBtn = $(scope, '.lvl.current');
    // gjeldende bane midt på skjermen før første tegning (ikke åpne øverst og så rulle synlig)
    if (curBtn) { try { const r = curBtn.getBoundingClientRect(); window.scrollTo({ top: Math.max(0, scrollY + r.top + r.height / 2 - innerHeight / 2), behavior: 'instant' }); } catch (e) {} }
    if (curBtn) mapGuide(scope, curBtn);
    return scope;
  }
  // Kartet: en figur går fra forrige bane bort til neste bane, snur seg mot deg og vinker. Så står den der og lever.
  function mapGuide(scope, btn) {
    const ol = btn.closest('.levels'); if (!ol) return;
    const id = +btn.dataset.id, prevBtn = ol.querySelector(`.lvl[data-id="${id - 1}"]`);
    const el = document.createElement('div'); el.className = 'map-guide'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg viewBox="0 -14 100 114"></svg>';
    ol.appendChild(el);
    const svg = el.firstChild, rm = reduced();
    const color = (data.hood === 'bear' ? 1 : 3) + (id % 2), seed = 11 + id;
    // står foran nedre høyre del av knappen – ikke oppå stjernene (de tomme stjernene til gjeldende bane skjules)
    const spot = b => { const li = b.parentElement; return { x: (li === b.offsetParent ? li.offsetLeft : 0) + b.offsetLeft + b.offsetWidth / 2 + 30, y: (li === b.offsetParent ? li.offsetTop : 0) + b.offsetTop + 70 }; };
    let to = spot(btn), from = prevBtn && !rm ? spot(prevBtn) : to;
    const dist = Math.hypot(to.x - from.x, to.y - from.y), walkDur = dist > 4 ? Math.max(.9, dist / 70) : 0;
    const dir = to.x - from.x < -2 ? -1 : 1, D0 = .55;           // venter til skjermbyttet er ferdig
    const T0 = performance.now(), U = 100 / 32;                  // figuren er 32 px bred
    let lastKey = '';
    anim(now => {
      if (!el.isConnected) return false;
      to = spot(btn);
      const t = rm ? 99 : (now - T0) / 1000, lt = t - D0;
      let x = to.x, y = to.y, body, lift = 0;
      if (walkDur && lt < walkDur) {
        const k = easeInOutWalk(seg(lt, 0, walkDur));
        x = lerp(from.x, to.x, k); y = lerp(from.y, to.y, k);
        // går på tvers: litt hopp når den bytter rad
        body = figWalk(color, k * dist * U, dir, seed);
        if (Math.abs(to.y - from.y) > 4) lift = Math.sin(Math.PI * k) * 10;
      } else {
        const at = Math.max(0, lt - walkDur), tk = seg(at, 0, .16);
        const o = idlePose(color, seed, now / 1000);
        // vinker når den kommer fram, og så hvert 6. sekund; et lite hopp innimellom
        const cy = at % 6, wv = smooth(seg(cy, .15, .4)) * (1 - smooth(seg(cy, 1.6, 1.95)));
        if (wv > 0) { o.RH = lerpP(o.RH || [63, 74], [76 + Math.sin(cy * TAU_ * 2.6) * 6 * wv, 16], wv); o.thumb = null; o.face = 'happy'; }
        if (at > 6 && Math.floor(at / 6) % 2 === 1) {
          const hp = Math.sin(Math.PI * seg(cy, 3, 3.4)) * 6; lift = hp;
          if (hp > .3) { o.LF = [44, 95]; o.RF = [56, 95]; o.shadow = false; o.face = 'open'; }
        }
        o.lx = -1; o.hx = 49;                                      // ser litt mot knappen
        body = walkDur ? figTurnTo(color, o, seed, null, dir * 90, 0, tk) : figFront(color, o, seed);
      }
      const key = f1(x) + ',' + f1(y - lift / U) + '|' + body.length + body.slice(-60);
      el.style.transform = `translate(${(x - 16).toFixed(1)}px,${(y - 35 - lift / U).toFixed(1)}px)`;
      if (key !== lastKey) { lastKey = key; svg.innerHTML = body; }
    }, scope);
  }

  // ═══════════════════════════════════════════ BANEINTRO ═══════════════════════════════════════════
  function play(level) {
    if (!level.daily && !data.seenIntro[level.id]) intro(level);
    else start(level);
  }
  function start(level, opts) {
    if (!opts?.buddy && !opts?.restart) activeBuddy = null;
    if (typeof deps.startLevel === 'function') { if (opts) deps.startLevel(level, opts); else deps.startLevel(level); }
    else console.warn('ui: deps.startLevel is missing');
  }
  // pass 6: «Bring a buddy» (A #8 / B2): vises når main sier den kan ta imot (deps.buddy === true eller startLevel(level, opts)).
  // ui.takeBuddy() gir valget én gang ({kind, booster, levelKey}) for den som heller vil hente det.
  let pendingBuddy = null;
  function takeBuddy() { const b = pendingBuddy; pendingBuddy = null; return b; }
  // B2s startLevel(level, opts = {}) har length 1 (standardverdi), så se også etter deps.lines / buddy-teksten i koden.
  const buddySupported = () => deps.buddy === true || (typeof deps.startLevel === 'function' && (deps.startLevel.length >= 2 || !!deps.lines || /buddy/.test(String(deps.startLevel))));
  const buddyAllowed = level => { try { return fnS('canBringBuddy') ? !!S.canBringBuddy(data, level) : true; } catch (e) { return true; } };
  const buddyBooster = () => ownedKinds(false)[0] || null;      // den man har flest av («+1 Round» sist); spilleren kan bytte i raden
  // pass 7 (C1): samme buddy-valg på intro, etter tap («Try again») og etter seier («Again»). Restart i menyen beholder en betalt buddy.
  const buddyKinds = level => (Array.isArray(S.BUDDY_KINDS) && S.BUDDY_KINDS.length ? (fnS('buddyKinds') ? S.buddyKinds(level) : S.BUDDY_KINDS).filter(k => SPECIAL_NAME[k] && k !== 'circus' && k !== 'postman').slice(0, 3) : ['bearer', 'acrobat', 'conductor']);
  function buddyOKFor(level) {
    const onboarding = !level.daily && !level.tour && ((level.id | 0) <= 3 || !!level.tutorial && (level.chapter | 0) <= 1);
    return !!buddyBooster() && buddySupported() && buddyAllowed(level) && !onboarding && !level.daily && !level.tutorial && !level.noSpecials && !level.noBuddy && !level.noStreak && !level.noStreakBonus
      && !['bearer', 'acrobat', 'conductor', 'circus', 'combo', 'postman'].includes(level.teach);
  }
  // én kompakt rad: spørsmålet + hva det koster (ikon + navn + beholdning), og tre små valg
  const buddyCost = (pay, q = 'Bring a buddy?') => { const many = ownedKinds(false).length > 1;
    return `<b>${esc(q)}</b><small class="bd-cost"><span class="g8-costs">costs </span>1 <span class="bd-ico">${ICON[pay] || ''}</span>${esc(BOOST[pay]?.name || pay)}</small><small>${many ? `<span class="g8-swap">⇄ change</span>` : `you have ${bcount(pay)}`}</small>`; };
  const buddyBar = (level, pay, q) => `<div class="bd-bar" role="group" aria-label="Bring a buddy – start with a special on the board">
      ${ownedKinds(false).length > 1 ? `<button type="button" class="bd-q g8-bdpay" data-pay="${pay}">${buddyCost(pay, q)}</button>` : `<p class="bd-q">${buddyCost(pay, q)}</p>`}
      <div class="bd-opts">${buddyKinds(level).map((k, i) => `<button class="bd-opt" type="button" data-buddy="${k}" aria-pressed="false" aria-label="${esc(SPECIAL_NAME[k])}">
        <svg viewBox="0 -14 100 114" aria-hidden="true">${(() => { try { return F.tileSvg({ color: (i * 2 + 1) % 5, kind: k, id: 11 + i }, { face: 'happy' }, 0, { look: look() }); } catch (e) { return F.fig((i * 2 + 1) % 5, { face: 'happy' }, 11 + i, look()); } })()}</svg>
        <span>${esc(SPECIAL_NAME[k])}</span></button>`).join('')}</div></div>`;
  function wireBuddy(scope, onPick) {
    let buddy = null;
    for (const b of $$(scope, '.bd-opt')) b.addEventListener('click', () => {
      buddy = buddy === b.dataset.buddy ? null : b.dataset.buddy;
      for (const x of $$(scope, '.bd-opt')) x.setAttribute('aria-pressed', String(x.dataset.buddy === buddy));
      scope.el.querySelector('.bd-bar')?.classList.toggle('picked', !!buddy);
      try { onPick?.(buddy); } catch (e) { console.error(e); }
    });
    // pass 8: et trykk på prisen bytter hvilket hjelpemiddel som betaler
    const pb = scope.el.querySelector('.g8-bdpay'); let pay = pb?.dataset.pay || buddyBooster();
    pb?.addEventListener('click', () => { const own = ownedKinds(false); pay = own[(own.indexOf(pay) + 1) % own.length]; pb.dataset.pay = pay; pb.innerHTML = buddyCost(pay); });
    const pick = () => buddy; pick.pay = () => pay;
    return pick;
  }
  let activeBuddy = null;                        // {key, kind}: buddyen i spillet som pågår (betalt) – Restart tar den med gratis
  const levelKeyOf = level => (level.tour ? `tour-${level.tour}` : level.daily ? `daily-${level.date || ''}` : level.id);
  function startWithBuddy(level, kind, pay, extra = null) {
    pendingBuddy = kind && pay && bcount(pay) > 0 ? { kind, booster: pay, levelKey: levelKeyOf(level) } : null;
    activeBuddy = pendingBuddy ? { key: pendingBuddy.levelKey, kind } : null;
    const o = { ...(extra || {}), ...(pendingBuddy ? { buddy: { ...pendingBuddy } } : {}) };
    start(level, Object.keys(o).length ? o : undefined);
  }
  // pass 6: Rollos rekord (A #9) – kronebaner og turnéstopp: «Rollo did this in round 4. Bet you can't!» + din beste runde
  function parOf(level) {
    let p = null;
    try { p = typeof LV.parFor === 'function' ? LV.parFor(level) : typeof S.parFor === 'function' ? S.parFor(level) : null; } catch (e) { p = null; }
    if (p && typeof p === 'object') p = p.round ?? p.par ?? null;
    if (p == null && Array.isArray(level?.starRounds) && level.starRounds.length >= 2) p = level.starRounds[1];
    return Number.isFinite(+p) && +p > 0 ? +p : null;
  }
  function bestRoundOf(level, rec) {
    let b = rec?.round ?? rec?.bestRound ?? rec?.bestR ?? null;
    if (b == null && fnS('parInfo')) { try { b = S.parInfo(data, level.tour ? `tour-${level.tour}` : level.id, level)?.best || null; } catch (e) { b = null; } }
    if (b == null) { try { const key = level.tour ? `tour-${level.tour}` : level.id; b = fnS('bestRoundFor') ? S.bestRoundFor(data, key) : fnS('bestRound') ? S.bestRound(data, key) : null; } catch (e) { b = null; } }
    return Number.isFinite(+b) && +b > 0 ? +b : null;
  }
  function rolloLine(level, rec) {
    if (!level || level.daily) return '';
    try { if (typeof LV.isRolloLevel === 'function' && !LV.isRolloLevel(level)) return ''; } catch (e) { return ''; }
    if (!(level.hard || level.tour)) return '';
    const par = parOf(level); if (!par) return '';
    const best = bestRoundOf(level, rec), beat = best && best <= par;
    let say = beat ? 'You beat me?! Rematch!' : 'Bet you can’t beat it!';
    try {
      const fn = deps.lines?.rolloLine;
      if (typeof fn === 'function' && beat) { const t = fn(best < par ? 'beaten' : 'matched', { par, round: best }, hash(par, best)); if (t && typeof t === 'string') say = t; }
    } catch (e) { /* standardtekst */ }
    return `<p class="rollo-line">${whoFace('Ringmaster Rollo')}<span><b>Rollo’s record: round ${par}.</b> “${esc(say)}”${best ? `<small>Your best: round ${best}</small>` : ''}</span></p>`;
  }
  // pass 7 (C1): «Long slides: Long slides: …» – teksten skal ikke gjenta navnet som står i fet skrift foran
  const stripLead = (text, name) => { const t = String(text || ''), n = String(name || '').trim();
    return n && t.toLowerCase().startsWith(n.toLowerCase()) && /^\s*[:–—-]/.test(t.slice(n.length)) ? t.slice(n.length).replace(/^\s*[:–—-]\s*/, '').replace(/^./, ch => ch.toUpperCase()) : t; };
  // turnéstoppets vri (A: tourLevel(n).twist = {id, name, text}); en ren streng er regionens vri (vises allerede)
  const stopTwist = level => (level?.tour && level.twist && typeof level.twist === 'object' && level.twist.name ? level.twist : null);
  const twistStopHtml = tw => { const nm = String(tw.name || ''), tx = String(tw.text || '');
    if (tx && tx.toLowerCase().startsWith(nm.toLowerCase()) && !/^\s*[:–—-]/.test(tx.slice(nm.length))) return `<b>Twist of the stop:</b> ${esc(tx)}`;
    return `<b>Twist of the stop: ${esc(nm)}</b>${tx ? ` – ${esc(stripLead(tx, nm))}` : ''}`; };
  const TWIST_ICO = '<svg data-ic="twist" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h11a4 4 0 0 1 0 8H9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M12 12l-3 3 3 3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="5" cy="17" r="2" fill="currentColor"/></svg>';
  const levelHasPip = level => { try { if (typeof LV.hasPip === 'function') return !!LV.hasPip(level); } catch (e) {}
    return !!level?.pip || level?.teach === 'pip' || (level?.goals || []).some(g => g.type === 'pip') || stopTwist(level)?.id === 'pip'
      || (Array.isArray(level?.layout) && level.layout.some(row => String(row).trim().split(/\s+/).some(t => /^[0-9]?p\**$/.test(t)))); };
  const levelHasPostman = level => level?.teach === 'postman' || !!level?.postman || stopTwist(level)?.id === 'postman'
    || (Array.isArray(level?.layout) && level.layout.some(row => String(row).trim().split(/\s+/).some(t => /^[0-9]?P\**$/.test(t))));
  // nye ting på denne banen (Postbudet, Pip): én kort forklaring på introen, så lenge spilleren ikke har sett den på brettet
  function newThingsHtml(level) {
    const out = [];
    const seenK = k => !!data.seenIntro?.[`new:${k}`];
    const tw = stopTwist(level)?.id;
    if (levelHasPostman(level) && tw !== 'postman' && level.teach !== 'postman' && !seenK('postman'))
      out.push(`<p class="new-thing"><svg data-ic="letter" class="gi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" fill="#fff6e0" stroke="#c98b4b" stroke-width="1.6"/><path d="M3.8 7l8.2 6.4L20.2 7" fill="none" stroke="#c98b4b" stroke-width="1.6" stroke-linejoin="round"/><circle cx="18.5" cy="6.5" r="3" fill="#ef476f"/></svg><span><b>New: the Postman!</b> Make a <b>P-shape of 5</b> – a 2×2 square with one more in line. He bikes to the spot your goals need most and clears the 3×3 around it.</span></p>`);
    if (levelHasPip(level) && tw !== 'pip' && level.teach !== 'pip' && !seenK('pip'))
      out.push(`<p class="new-thing">${goalIcon({ type: 'pip' }, F)}<span><b>Meet Pip the Mischief Kid!</b> After every round he swaps places with a neighbour – the <b>↔</b> shows where. Make two matches right next to him to catch him.</span></p>`);
    return out.join('');
  }
  // pass 8: encore – samme bane med ett skyv mindre per runde (A: S.encoreState / S.encoreOk / E.encoreLevel) -> {done} | null
  function encoreOf(level) {
    if (!level || level.tour || level.daily || level.encore || !fnS('encoreState') || typeof deps.engine?.encoreLevel !== 'function') return null;
    try { if (fnS('encoreOk') && !S.encoreOk(level)) return null; const e = S.encoreState(data, level.id); return e?.unlocked ? { done: !!e.done } : null; } catch (e) { return null; }
  }
  function playEncore(level) { let e = null; try { e = deps.engine.encoreLevel(level); } catch (x) { console.error(x); } if (e) start(e); }
  const comboPairSvg = (a, b, i = 0) => {
    const t = (kind, color, seed) => { try { return F.tileSvg({ color, kind, id: seed }, { face: 'happy' }, 0, { look: look() }); } catch (e) { return F.fig(color, { face: 'happy' }, seed, look()); } };
    return `<svg class="rw-fig rw-pair" viewBox="-6 -16 212 118" aria-hidden="true">${t(a, (i * 2 + 1) % 6, 3)}<g transform="translate(100,0)">${t(b, (i * 2 + 3) % 6, 5)}</g></svg>`; };
  const markNewThingsSeen = level => { if (!data.seenIntro) return; if (levelHasPostman(level)) data.seenIntro['new:postman'] = true; if (levelHasPip(level)) data.seenIntro['new:pip'] = true; };
  function intro(level, opts = {}) {
    warmLevel(level, look().hood);
    const ch = level.tour ? null : CHAPTERS.find(c => c.id === level.chapter);
    const rec = level.tour ? data.tour?.stops?.[level.tour] : data.levels[level.id];
    const sc = demoScene(level);
    const tourR = level.tour ? regionAt(level.tour) : null;
    const mast = masteryFor(level), mHave = masteryHave(level.id);
    const sk = level.daily ? 0 : winStreak(), sp = sk ? startSpecialFor(sk, level) : null;
    let skNext = null;
    if (sk && !sp) for (let n = sk + 1; n <= sk + 4 && !skNext; n++) { const k = startSpecialFor(n, level); if (k) skNext = [n - sk, k]; }
    const facts = [`${level.rounds} rounds`, `${level.moves} ${level.moves === 1 ? 'slide' : 'slides'} per round`, `slide up to ${level.maxLen} ${level.maxLen === 1 ? 'step' : 'steps'}`];
    if (level.bank) facts.push(`unused slides are saved, up to ${level.bank}`);
    const rules = starRules(level);
    const firstIntro = !Object.keys(data.seenIntro || {}).length;
    const parade = !level.daily && !level.noSpecials && (level.chapter === 1 || firstIntro);
    // de første banene: bare det viktigste (ingen stjerneregler, medaljer eller rekke ennå)
    const onboarding = !level.daily && !level.tour && ((level.id | 0) <= 3 || !!level.tutorial && (level.chapter | 0) <= 1);
    const showStreak = !!level.tour || (level.chapter | 0) >= 3;
    const buddyPay = buddyBooster();
    const buddyOK = !!buddyPay && !onboarding && buddyOKFor(level);
    // pass 8: fargeblind-symboler tilbys én gang (bane 2), encore når banen har tre stjerner, og kapittelets skjulte superkombo
    const cbOffer = level.id === 2 && !level.tour && !level.daily && !settings().colorblind && !data.seenIntro?.['new:cb'];
    const enc = encoreOf(level);
    let wanted = null;
    if (!onboarding && !level.tour && !level.daily && !level.tutorial && !level.noSpecials && fnS('wantedCombo')) { try { wanted = S.wantedCombo(data, level.chapter); } catch (e) { wanted = null; } }
    let introMood = null; try { const m = deps.moodFor?.(level); introMood = typeof m === 'string' ? { mood: m } : m || null; } catch (e) {}
    const tg = onboarding ? null : starTargets(level);
    const scope = mount('intro', `${topbar(lvTitle(level), level.daily ? 'daily' : level.tour ? (tourOK() ? 'tour' : 'home') : 'map')}
      <article class="card intro-card ${level.festival ? 'festival' : ''}">
        ${ch ? `<p class="eyebrow">Chapter ${ch.id} · ${esc(ch.name)}</p>` : ''}
        ${tourR && level.tour === tourR.first ? `<div class="region-card" style="--rg:${REGION_COL[tourR.id] || '#ef476f'}">${regionArt(tourR.id)}
          <p class="rc-new">New region!</p><b class="rc-name">${esc(tourR.name)}</b><p class="rc-twist">${tourR.twist ? `<b>Twist: ${esc(tourR.twistName || twistShort(tourR.twist))}</b> – ${esc(stripLead(twistLine(tourR), tourR.twistName || twistShort(tourR.twist)))}` : esc(twistLine(tourR))}</p></div>` : ''}
        ${level.tour ? `<p class="eyebrow tour-eyebrow">${FLAG_SVG}The Tour · Stop ${level.tour}${tourR ? ` · ${esc(tourR.name)}` : ''}${level.festival ? ' · <b>Festival stop</b>' : ''}</p>` : ''}
        <h1 class="intro-name">${esc(level.name)}</h1>
        ${level.hard ? `<p class="hard-note">${ICON.crown}<span><b>Challenge level.</b> Extra tough – make every slide count.</span></p>` : ''}
        <div class="demo ${sc.shift || sc.tall ? 'demo-tall' : ''}" style="--demo-ar:${sc.cols}/${sc.rows + (sc.shift || sc.tall ? .9 : .35)}">
          <svg class="demo-svg" viewBox="0 -35 ${sc.cols * 100} ${sc.rows * 100 + 35}" aria-hidden="true"></svg>
          <p class="demo-label" aria-hidden="true">${esc(sc.label || '')}</p>
        </div>
        <p class="intro-text">${esc(level.intro || '')}</p>
        ${cbOffer ? '<button class="btn toggle g8-cb" type="button" role="switch" aria-checked="false" data-set="colorblind"><span class="tg-txt"><b>Hard to tell colours apart?</b><small>Show a symbol on every hood</small></span><i class="tg" aria-hidden="true"></i></button>' : ''}
        <div class="g8-goals"><h3 class="sub-h">Goals</h3>
        <ul class="goal-list">${(() => { try { const r = deps.engine?.resolveGoals?.(level); if (Array.isArray(r) && r.length === (level.goals || []).length) return r; } catch (e) {} return level.goals || []; })().map(g => `<li>${goalIcon(g, F)}<span>${esc(goalText(g))}</span></li>`).join('')}</ul></div>
        <p class="facts">${facts.map(esc).join(' · ')}</p>
        ${parade && !level.bank && !onboarding ? '<p class="facts">Win before the last round and your leftover slides become a Victory Parade with bonus points.</p>' : ''}
        ${level.festival ? `<p class="fest-note">${level.souvenir?.id ? souvSvg(level.souvenir.id) : ICON.chest}<span><b>Festival stop!</b> A bigger board – a chest when you win${level.souvenir?.item ? `, and a souvenir: <b>${esc(level.souvenir.item)}</b>` : ''}.</span></p>` : ''}
        ${tourR?.twist && level.tour !== tourR.first ? `<p class="twist-line">${FLAG_SVG}<span><b>${esc(tourR.twistName || twistShort(tourR.twist))}:</b> ${esc(stripLead(tourR.twistText || '', tourR.twistName || twistShort(tourR.twist)))}</span></p>` : ''}
        ${stopTwist(level) ? `<p class="twist-line stop-twist">${TWIST_ICO}<span>${twistStopHtml(stopTwist(level))}</span></p>` : ''}
        ${newThingsHtml(level)}
        ${wanted?.a && wanted?.b ? `<p class="g8-want">${comboPairSvg(wanted.a, wanted.b, 1)}<span><b>Combo to discover:</b> put ${wanted.a === wanted.b ? `two ${esc(SPECIAL_PL[wanted.a] || wanted.a)} side by side` : `${aOrAn(esc(SPECIAL_NAME[wanted.a] || wanted.a))} next to ${aOrAn(esc(SPECIAL_NAME[wanted.b] || wanted.b))}`}.</span></p>` : ''}
        ${showStreak && sp ? `<p class="streak-line">${ICON.flame}<span><b>Streak ${sk}</b> – you start with ${aOrAn(esc(SPECIAL_NAME[sp] || sp))}</span></p>`
          : showStreak && skNext ? `<p class="streak-line quiet">${ICON.flame}<span><b>Streak ${sk}</b> – ${skNext[0] === 1 ? 'one more win' : `${skNext[0]} more wins`} and you start with ${aOrAn(esc(SPECIAL_NAME[skNext[1]] || skNext[1]))}</span></p>` : ''}
        ${rec?.best ? `<p class="best-line">Your best: <b>${fmt(rec.best)}</b> points</p>` : ''}
        ${rolloLine(level, rec)}
        ${enc ? `<div class="g8-encore ${enc.done ? 'done' : ''}">${ICON.crown}<span><b>${enc.done ? 'Encore won – gold frame!' : 'Encore'}</b><small>Same level, one slide fewer per round${enc.done ? '' : '. Win it for a gold frame'}.</small></span><button class="btn small" type="button" data-act="encore">${enc.done ? 'Again' : 'Play'}</button></div>` : ''}
        ${onboarding ? '' : `<details class="intro-details">
          <summary><span class="id-stars">${[0, 1, 2].map(() => starSvg(true, 'tiny')).join('')}</span><b>${tg ? `by round ${tg.three}` : 'Stars'}</b>
            ${mast.length ? `<span class="id-med">${mast.map(m => medalSvg(mHave.includes(m.id), 'tiny')).join('')}<small>${mHave.length}/${mast.length}</small></span>` : ''}</summary>
          <div class="id-body">
          ${rules ? `<ul class="star-rules" aria-label="How to earn stars">${rules.map((r, i) => `<li>${[0, 1, 2].map(j => starSvg(j <= i, 'tiny')).join('')}<span>${esc(r)}</span></li>`).join('')}</ul>`
            : `<div class="thresholds">${(level.stars || []).map((s, i) => `<span>${[0, 1, 2].map(j => starSvg(j <= i, 'tiny')).join('')}<b>${i === 0 ? 'Win' : fmt(s)}</b></span>`).join('')}</div>`}
          ${mast.length ? `<h3 class="sub-h">Medals <small>bonus tasks · ${mHave.length}/${mast.length}</small></h3>
          <ul class="mastery">${mast.map(m => `<li class="${mHave.includes(m.id) ? 'got' : ''}">${medalSvg(mHave.includes(m.id))}<span>${esc(m.text)}</span></li>`).join('')}</ul>` : ''}
          </div></details>`}
      </article>
      <div class="actionbar ${buddyOK ? 'has-buddy' : ''}">${buddyOK ? buddyBar(level, buddyPay) : ''}<button class="btn go big" data-act="play">${ICON.play}<span><b>Play!</b></span></button></div>
    `, { ...opts, focus: '[data-act=play]', mood: introMood, scene: sceneOf(level), sceneQuiet: true });
    scope.el.querySelector('.intro-card')?.classList.toggle('winter', isWinter(level));
    if (cbOffer) wireSettings(scope);
    $(scope, '[data-act=encore]')?.addEventListener('click', () => { data.seenIntro[level.id] = true; markNewThingsSeen(level); persist(); playEncore(level); });
    wireBack(scope, 'map');
    // pass 6: «Bring a buddy» – velg én (trykk igjen for å angre); main legger den på brettet og trekker hjelpemiddelet
    // pass 7 (C1): valget står i den faste knappelinja over «Play!» (synlig på 360 px), se buddyBar/wireBuddy
    const playBtn = $(scope, '[data-act=play]');
    const pick = wireBuddy(scope, k => { playBtn.querySelector('b').textContent = k ? `Play with ${aOrAn(SPECIAL_NAME[k])}!` : 'Play!'; });
    playBtn.addEventListener('click', () => {
      data.seenIntro[level.id] = true; markNewThingsSeen(level); if (cbOffer) data.seenIntro['new:cb'] = true; persist();
      startWithBuddy(level, buddyOK ? pick() : null, buddyOK ? pick.pay() : null);
    });
    (sc.bank ? bankDemoAnim : sc.shift ? shiftDemoAnim : sc.deep ? deepSnowDemoAnim : demoAnim)(scope, $(scope, '.demo-svg'), $(scope, '.demo-label'), sc);
    return scope;
  }

  // Scener for baneintroen: hva som er nytt, vist med figurer.
  function demoScene(level) {
    // turné og andre baner uten egen leksjon: vis det første målet som har en regel (vakter, kasser, snø …)
    const GOAL_TEACH = { crate: 'crate', guard: 'guard', wake: 'sleep', paint: 'paint', home: 'home', snow: 'snow', snowman: 'snowman', square: 'square', special: 'bearer', chain: 'chain' };
    const teach = level.teach || (level.goals || []).map(g => GOAL_TEACH[g.type]).find(Boolean) || 'match';
    // pass 6: demoen bruker banens egne farger (level.C), helst målfargen
    const nC = clamp((level.C | 0) || 5, 2, 6), goalC = (level.goals || []).find(g => g.type === 'rescue' && g.color != null && g.color < nC)?.color;
    const lid = (level.id | 0) || (level.tour | 0);
    const a = goalC ?? (lid % nC), others = [...Array(nC).keys()].filter(x => x !== a), b = others[lid % others.length];
    const T = (color, extra = {}) => ({ color, kind: 'normal', ...extra });
    const row = (n, cells) => ({ rows: 1, cols: n, cells });
    let sc;
    switch (teach) {
      case 'shift': {
        // 3×4: midtre rad skyves ett steg til høyre (rundt kanten) – da står tre like i kolonne 2
        // fargen som matcher, er målfargen (bane 1: «Redd røde» – da viser demoen røde)
        const A = a, B = others[0], C = others[1] ?? others[0];
        const grid = [[B, C, A, B], [C, A, B, C], [B, B, A, C]];
        sc = { rows: 3, cols: 4, shift: true, grid, slideRow: 1, match: [[0, 2], [1, 2], [2, 2]], label: 'Three in a row!', label0: 'Drag a row' };
        break;
      }
      case 'long': sc = { ...row(4, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 0], [0, 1], [0, 2], [0, 3]], label: 'Four in a row!' }; break;
      case 'square': sc = { rows: 2, cols: 2, cells: [[0, 0, T(a)], [0, 1, T(a)], [1, 0, T(a)]], walk: [1, 1, T(a)], match: [[0, 0], [0, 1], [1, 0], [1, 1]], label: '2×2 square' }; break;
      case 'chain': case 'mix': sc = { ...row(6, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)], [0, 3, T(b)], [0, 4, T(b)]]), walk: [0, 5, T(b)],
        match: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5]], joints: [{ h: true, r: 0, c: 3 }], label: 'Chain ×2' }; break;
      case 'bearer': sc = { ...row(4, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 0], [0, 1], [0, 2], [0, 3]], keep: [0, 1, 'bearer'], label: 'The Lifter' }; break;
      case 'conductor': sc = { ...row(5, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)], [0, 3, T(a)]]), walk: [0, 4, T(a)], match: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], keep: [0, 2, 'conductor'], label: 'The Conductor' }; break;
      case 'acrobat': sc = { rows: 2, cols: 2, cells: [[0, 0, T(a)], [0, 1, T(a)], [1, 0, T(a)]], walk: [1, 1, T(a)], match: [[0, 0], [0, 1], [1, 0], [1, 1]], keep: [0, 0, 'acrobat'], label: 'The Acrobat' }; break;
      case 'circus': {
        const cells = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!(r === 2 && c === 2)) cells.push([r, c, T(a)]);
        sc = { rows: 3, cols: 3, cells, walk: [2, 2, T(a)], match: cells.map(x => [x[0], x[1]]).concat([[2, 2]]), keep: [1, 1, 'circus'], label: 'Circus!' }; break;
      }
      case 'sleep': sc = { ...row(4, [[0, 0, T(b, { sleep: true })], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 1], [0, 2], [0, 3]], wake: [0, 0], label: 'Wakey wakey!' }; break;
      case 'stubborn': sc = { ...row(3, [[0, 0, T(a, { stubborn: true })], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], stubborn: [0, 0], label: 'One more time!' }; break;
      case 'crate': sc = { ...row(4, [[0, 0, T(b, { crate: true })], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 1], [0, 2], [0, 3]], crate: [0, 0], label: 'Crate smashed!' }; break;
      case 'door': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], door: true, label: 'In through the door' }; break;
      // pass 5: «Best Friends» – to spesialer side om side i samme treff smelter sammen til en superkombo
      case 'combo': sc = { ...row(4, [[0, 0, T(a)], [0, 1, T(a, { kind: 'bearer' })], [0, 2, T(a, { kind: 'acrobat' })]]), walk: [0, 3, T(a)],
        match: [[0, 0], [0, 1], [0, 2], [0, 3]], combo: [[0, 1], [0, 2]], hold: 5.2, label: 'Super combo: Star Cross!' }; break;
      case 'cascade': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], label: 'Combo!' }; break;
      case 'unused': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], label: level.bank ? 'Unused slides are saved' : '+50 per unused slide' }; break;
      // ── pass 2 ──
      case 'paint': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], paint: true, hold: 5.3, rmT: 4.7, label: 'Chalked!' }; break;
      case 'umbrella': sc = { ...row(3, [[0, 0, T(a, { umbrella: true })], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], umbrella: [0, 0], hold: 5.3, rmT: 4.6, label: 'Pop! Next time it goes' }; break;
      case 'guard': sc = { ...row(4, [[0, 0, T(b, { guard: true })], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 1], [0, 2], [0, 3]], guard: [0, 0], hold: 5.4, rmT: 3.4, label: 'Guard sent away!' }; break;
      case 'home': sc = { rows: 2, cols: 3, cells: [[0, 1, T(b, { home: true })], [1, 0, T(a)], [1, 1, T(a)]], walk: [1, 2, T(a)], match: [[1, 0], [1, 1], [1, 2]], home: [0, 1], hold: 6.2, rmT: 4.6, tall: true, labelAt: 4.3, label: 'Home safe!' }; break;
      case 'void': {
        // 3×4 med et hull i midtraden: raden skyves ett steg, figuren hopper over hullet – og tre like står i kolonne 2
        const A = a, B = others[0], C = others[1] ?? others[0];
        const grid = [[B, C, A, B], [A, null, B, C], [B, B, A, C]];
        sc = { rows: 3, cols: 4, shift: true, grid, slideRow: 1, voids: [[1, 1]], handX: 250, match: [[0, 2], [1, 2], [2, 2]], label: 'Hopped over the gap!', label0: 'Gaps are skipped' };
        break;
      }
      // ── pass 4: vinter ──
      case 'snow': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], snow: true, hold: 5.3, rmT: 4.6, label: 'Snow cleared!' };
        // pass 6: dyp snø (❄❄ i utlegget): to treff – ❄❄ → ❄ → borte
        if ((level.layout || []).some(r => String(r).includes('**'))) Object.assign(sc, { deep: true, b, hold: 7.3, label: 'Snow cleared!' });
        break;
      case 'snowman': sc = { ...row(4, [[0, 0, T(b, { snowman: 2 })], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 1], [0, 2], [0, 3]], snowman: [0, 0], hold: 5.4, rmT: 4.2, label: 'Two hits and it melts' }; break;
      case 'bank': sc = { rows: 1, cols: 4, bank: true, max: level.bank | 0 || 2, moves: Math.min(4, Math.max(3, level.moves | 0 || 3)), label: 'Saved for the next round!' }; break;
      default: sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], label: 'Three in a row!' };
    }
    return sc;
  }

  // Tidslinje (s): 0–.35 inn · .35–2.0 går inn fra siden · 2.0–2.18 snur seg · 2.2–2.9 tar hender + lys ·
  // 2.9–3.45 jubel · 3.5–4.05 hopper ut / effekt · –5.2 viser resultat · 5.2–5.6 ut. Løkke 5.7 s.
  function demoAnim(scope, svg, label, sc) {
    const HOLD = sc.hold || ((sc.keep || sc.wake || sc.stubborn || sc.crate) ? 5.2 : 4.55), LOOP = HOLD + .5, rm = reduced();
    const cols = sc.cols, rows = sc.rows;
    const at = (p, r, c) => p && p[0] === r && p[1] === c;
    const key = (r, c) => r * cols + c;
    const matchSet = new Set(sc.match.map(([r, c]) => key(r, c)));
    let seedBase = 41;
    const mkTiles = () => {
      const tiles = {};
      for (const [r, c, t] of sc.cells) tiles[key(r, c)] = { ...t, id: seedBase + key(r, c) * 7 };
      return tiles;
    };
    const [wr, wc, wt] = sc.walk;
    const walker = { ...wt, id: seedBase + 99 };
    const fromX = cols * 100 + 40;                     // starter utenfor høyre kant
    const toX = wc * 100;
    const T0 = performance.now();
    let last = 0, lastLabel = false;
    const filterId = 'dglow' + Math.floor(Math.random() * 1e6);
    anim(now => {
      if (now - last < 28) return; last = now;
      const tt = (now - T0) / 1000, t = rm ? (sc.rmT ?? 3.0) : tt % LOOP, tAbs = tt;
      const tiles = mkTiles();
      const fade = smooth(seg(t, 0, .35)) * (1 - smooth(seg(t, HOLD, HOLD + .4)));
      // walker
      const wk = seg(t, .35, 2.0), arrived = t >= 2.0;
      const wx = lerp(fromX, toX, easeInOutWalk(wk));
      // fargegrid for poser
      const g = Array.from({ length: rows }, () => Array(cols).fill(null));
      const ex = Array.from({ length: rows }, () => Array(cols).fill(null));
      for (const k in tiles) { const r = (k / cols) | 0, c = k % cols; g[r][c] = tiles[k].color; ex[r][c] = tiles[k]; }
      if (arrived) { g[wr][wc] = walker.color; ex[wr][wc] = walker; }
      const holding = t >= 2.2 && t < 3.5;
      const A = { matched: holding ? matchSet : new Set(), halos: [], joints: holding ? (sc.joints || []) : [] };
      let P;
      try { P = F.poses(g, tAbs, A, ex); } catch (e) { P = g.map(r => r.map(() => ({}))); }
      const cheer = t >= 2.9 && t < 3.5;
      const hopK = seg(t, 2.95, 3.4), hop = Math.sin(Math.PI * hopK) * 7;
      const outK = seg(t, 3.5, 3.95);
      const after = t >= 3.5;
      let back = '', front = '';
      // pynt: rutene der figurene gikk, blir pyntet (kritt-teppe) – og blir liggende
      if (sc.paint && t > 3.55) sc.match.forEach(([r, c], i) => { back += paintCell(c * 100, r * 100, seg(t, 3.6 + i * .14, 4.15 + i * .14), i); });
      // snø: rutene er snødekte fra start; når figurene hopper ut, smelter snøen bort (rutene blir bare)
      if (sc.snow) sc.match.forEach(([r, c], i) => { back += snowCell(c * 100, r * 100, 1 - seg(t, 3.6 + i * .14, 4.2 + i * .14), i, tAbs); });
      // lys bak treffet
      if (t >= 2.15 && t < 3.9) {
        const op = smooth(seg(t, 2.15, 2.5)) * (1 - smooth(seg(t, 3.45, 3.85)));
        for (const [r, c] of sc.match) {
          const tl = r === wr && c === wc ? walker : tiles[key(r, c)];
          back += `<rect x="${c * 100 + 8}" y="${r * 100 + 8}" width="84" height="84" rx="30" fill="${COLOR_HEX[tl.color]}" opacity="${f1(op * .55 * 10) / 10}" filter="url(#${filterId})"/>`;
        }
        if (sc.joints) for (const j of sc.joints) {
          const op2 = smooth(seg(t, 2.3, 2.6)) * (1 - smooth(seg(t, 3.4, 3.6)));
          front += `<g opacity="${f1(op2)}" transform="translate(${j.c * 100},${j.r * 100 - 8})"><rect x="-22" y="-14" width="44" height="26" rx="13" fill="#f4a72c"/><text x="0" y="6" text-anchor="middle" font-size="19" font-weight="800" fill="#2a1700" font-family="Baloo 2,system-ui,sans-serif">×2</text></g>`;
        }
      }
      // figurene
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const isW = r === wr && c === wc;
        if (isW && !arrived) continue;
        let tile = isW ? walker : tiles[key(r, c)];
        if (!tile) continue;
        if (tile.snowman) {                                   // snømannen: treffes når naboene hopper ut, mister ett lag
          const hk = seg(t, 3.5, 3.95), hit = t >= 3.5;
          front += `<g transform="translate(${c * 100},${r * 100})">${snowmanArt(hit ? 1 : 2, tAbs, hit && hk < 1 ? hk : 0)}</g>`;
          continue;
        }
        const k = key(r, c), inMatch = matchSet.has(k);
        let o = { ...(P[r][c] || {}) };
        let dy = 0, dx = 0, sc2 = 1, op = 1, extra = '', walkSide = 0, walkD = 0;
        if (!arrived && !tile.sleep && !tile.crate) { o.lx = 1.7; o.hx = 51.4; }      // ser mot den som kommer
        if (tile.guard) { o.thumb = null; if (!figHas('guard')) { o.LH = [40, 58]; o.RH = [60, 58]; } }
        if ((tile.umbrella && !figHas('umbrella')) || (tile.home && !figHas('home'))) { o.RH = [66, 50]; o.thumb = null; }
        if (cheer && inMatch && !tile.stubborn) {
          for (const kk of ['LH', 'RH']) { const p = o[kk]; if (o.grip === kk[0] || (p && (p[0] <= 8 || p[0] >= 92) && p[1] > 70)) continue;   // grepet om ankelen holder
            if (p && (p[0] <= 8 || p[0] >= 92)) o[kk] = [p[0], 14]; else if (!p || p[1] > 40) o[kk] = kk === 'LH' ? [30, 12] : [70, 12]; }
          o.face = 'open'; o.by = (o.by || 0) - 3 - hop; if (o.kick !== 'L') o.LF = [43, 95 - hop]; if (o.kick !== 'R') o.RF = [57, 95 - hop]; o.thumb = null; o.wink = 0;
        }
        if (after) {
          const keep = sc.keep && sc.keep[0] === r && sc.keep[1] === c;
          if (at(sc.umbrella, r, c)) {
            // paraplyen spretter av og flyr – figuren blir stående
            const k2 = seg(t, 3.5, 3.85);
            tile = { ...tile, umbrella: false };
            o = { face: k2 < .6 ? 'open' : 'happy', by: -Math.sin(Math.PI * k2) * 5, lx: 1.4, LH: [37, 74], RH: [63, 74] };
            extra = umbrellaSvg(0, 1, seg(t, 3.5, 4.4), tile);
          } else if (at(sc.guard, r, c)) {
            // vakta snur seg og går ut til venstre
            const k2 = seg(t, 3.75, 5.0);
            if (k2 >= 1) continue;
            if (k2 > 0) { walkSide = -1; walkD = k2 * 150; dx = -k2 * (c * 100 + 140); }
            else { o.face = 'open'; o.lx = 1.6; }
          } else if (at(sc.home, r, c)) {
            // detter ned i bunnraden, vinker – og går ut til høyre, hjem
            const fall = easeIn(seg(t, 3.95, 4.25)), wave = seg(t, 4.35, 5.0), go = seg(t, 5.05, 6.1);
            dy = fall * 100;
            if (go >= 1) continue;
            if (go > 0) { walkSide = 1; walkD = go * 240; dx = go * ((cols - c) * 100 + 40); }
            else if (wave > 0) {
              const w = Math.sin(wave * TAU_ * 2.5);
              o = { face: 'happy', LH: [37, 74], RH: [74 + w * 6, 14], by: 0, lx: .6 };
              if (!figHas('home')) o.LH = [34, 50];
            } else if (fall > 0) { o.face = 'open'; o.LH = [30, 26]; o.RH = [70, 26]; o.shadow = false; }
          } else if (sc.stubborn && sc.stubborn[0] === r && sc.stubborn[1] === c) {
            tile = { ...tile, stubborn: false };
            const k2 = seg(t, 3.55, 3.85); o = { face: k2 > .5 ? 'happy' : 'smile', by: -Math.sin(Math.PI * k2) * 4, lx: 1.4 };
          } else if (sc.wake && sc.wake[0] === r && sc.wake[1] === c) {
            const k2 = seg(t, 3.6, 4.0);
            tile = { ...tile, sleep: false };
            o = { face: k2 < .5 ? 'open' : 'happy', LH: lerpP([30, 30], [37, 74], smooth(seg(t, 4.0, 4.4))), RH: lerpP([70, 30], [63, 74], smooth(seg(t, 4.0, 4.4))), by: -Math.sin(Math.PI * k2) * 5, lx: 1.4 };
          } else if (sc.crate && sc.crate[0] === r && sc.crate[1] === c) {
            const k2 = seg(t, 3.5, 3.75);
            tile = { ...tile, crate: false };
            o = { face: 'happy', by: -Math.sin(Math.PI * seg(t, 3.7, 4.05)) * 6, lx: 1.4 };
            if (k2 < 1) extra = crateBits(k2);
          } else if (keep) {
            tile = { ...tile, kind: sc.keep[2] };
            const k2 = seg(t, 3.55, 3.9);
            o = { ...idlePose(tile.color, tile.id, tAbs), face: 'happy', by: -Math.sin(Math.PI * k2) * 6 };
            if (k2 > 0 && k2 < 1) extra = sparkle(k2);
            sc2 = 1 + .12 * Math.sin(Math.PI * k2);
          } else if (inMatch) {
            // hopper opp og ut (ikke «pop»)
            const e = easeOut(outK);
            dy = -e * 34; op = 1 - easeIn(seg(outK, .25, 1)); sc2 = 1 - .25 * e;
            o.face = 'open'; o.LH = [30, 12]; o.RH = [70, 12]; o.shadow = false;
            if (op <= .01) continue;
          }
        }
        let body;
        if (walkSide) body = F.tileSvg(tile, walkPose(walkD, tile.guard ? {} : { face: 'happy' }), tAbs, { side: true, dir: walkSide, look: look() });
        else if (isW && t < 2.18) body = F.tileSvg(tile, { ...o, ang: turnAng(-90, 0, seg(t, 2.0, 2.18)) }, tAbs, { look: look() });
        else body = F.tileSvg(tile, o, tAbs, { look: look() });
        // reserve-tegning hvis figures.js ikke kan tegne de nye figurene ennå
        if (tile.umbrella && !figHas('umbrella')) body += umbrellaSvg(o.by || 0, 0, 0);
        if (tile.home && !figHas('home')) body = balloonSvg(walkSide ? (walkSide > 0 ? 58 : 42) : 66, walkSide ? 56 : 50 + (o.by || 0), tAbs, walkSide) + body;
        if (tile.guard && !figHas('guard')) body += capSvg(walkSide ? 0 : o.by || 0, walkSide);
        const tx = c * 100 + dx, ty = r * 100 + dy;
        front += `<g transform="translate(${tx},${f1(ty)})${sc2 !== 1 ? ` translate(50 96) scale(${f1(sc2 * 100) / 100}) translate(-50 -96)` : ''}" opacity="${f1(op * 100) / 100}">${body}${extra}</g>`;
      }
      // superkombo: et lyskors fra der de to spesialene møtes
      if (sc.combo && t >= 3.3 && t < 4.6) {
        const k2 = seg(t, 3.3, 4.6), [[r1, c1], [r2, c2]] = sc.combo, mx = (c1 + c2) / 2 * 100 + 50, my = (r1 + r2) / 2 * 100 + 50, op = Math.sin(Math.PI * k2);
        front += `<g opacity="${f1(op * 100) / 100}"><rect x="-10" y="${my - 13}" width="${cols * 100 + 20}" height="26" rx="13" fill="#fff3c4" opacity=".9"/><rect x="${mx - 13}" y="-30" width="26" height="${rows * 100 + 30}" rx="13" fill="#fff3c4" opacity=".9"/>
          <circle cx="${mx}" cy="${my}" r="${f1(18 + 46 * k2)}" fill="none" stroke="#f4a72c" stroke-width="${f1(7 - 4 * k2)}"/></g>`;
      }
      // den som går inn
      if (!arrived && t > .3) {
        const d = Math.abs(wx - fromX);
        const s = F.tileSvg(walker, walkPose(d), tAbs, { side: true, dir: -1, look: look() });
        front += `<g transform="translate(${f1(wx)},${wr * 100})">${s}</g>`;
      }
      // dør
      let door = '';
      if (sc.door) {
        const open = smooth(seg(t, .2, .55)) * (1 - smooth(seg(t, 1.5, 1.9)));
        door = `<g transform="translate(${cols * 100 - 6},${wr * 100})"><rect x="-4" y="6" width="14" height="92" rx="4" fill="#6b4226"/><rect x="0" y="10" width="${f1(6 + 30 * (1 - open))}" height="86" rx="3" fill="#a86c3c" transform="translate(${f1(-30 * (1 - open))},0)"/><circle cx="${f1(-30 * (1 - open) + 4)}" cy="56" r="2.4" fill="#f4c430"/></g>`;
      }
      svg.innerHTML = `<defs><filter id="${filterId}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>
        <g opacity="${f1(fade * 100) / 100}">${back}${front}${door}</g>`;
      const showLabel = t > (sc.labelAt ?? 3.3) && t < HOLD + .05;
      if (showLabel !== lastLabel) { lastLabel = showLabel; label.classList.toggle('on', showLabel); }
    }, scope);
  }
  // Skyv-demo (bane 1): en hånd drar den midtre raden ett steg til høyre (figuren som går ut til høyre, kommer inn
  // til venstre), slipper – og tre like i kolonnen tar hverandre i hendene, jubler og hopper ut.
  // Tidslinje (s): 0–.35 inn · .5–.85 hånden kommer · .85–1.0 trykker · 1.0–1.9 drar · 1.9–2.3 slipper/går · 2.3–3.5 treff ·
  // 3.0–3.5 jubel · 3.5–3.95 hopper ut · –4.7 viser · 4.7–5.1 ut.
  function shiftDemoAnim(scope, svg, label, sc) {
    const HOLD = 4.7, LOOP = HOLD + .5, rm = reduced();
    const { rows, cols, grid, slideRow: SR } = sc, W = cols * 100;
    const key = (r, c) => r * cols + c;
    const matchSet = new Set(sc.match.map(([r, c]) => key(r, c)));
    // hull (void): raden er en ring av de virkelige rutene – figurene hopper over hullet
    const voidSet = new Set((sc.voids || []).map(([r, c]) => key(r, c)));
    const ring = [...Array(cols).keys()].filter(c => !voidSet.has(key(SR, c))), M = ring.length;
    const fromCol = {}, toCol = {};          // fromCol[c] = hvor figuren som ender i c kom fra; toCol[c] = hvor figuren i c går
    ring.forEach((c, j) => { toCol[c] = ring[(j + 1) % M]; fromCol[ring[(j + 1) % M]] = c; });
    const moveRow = row => row.map((v, c) => fromCol[c] == null ? v : row[fromCol[c]]);
    const shifted = grid.map((row, r) => r === SR ? moveRow(row) : row.slice());
    const ids = grid.map((row, r) => row.map((_, c) => 61 + key(r, c) * 7));
    const idsAfter = ids.map((row, r) => r === SR ? moveRow(row) : row.slice());
    const HX = sc.handX ?? 150;
    const filterId = 'dglow' + Math.floor(Math.random() * 1e6);
    const T0 = performance.now();
    let last = 0, lastLabel = '';
    const hand = (x, y, press) => `<g transform="translate(${f1(x)},${f1(y)}) scale(${f1((1 - press * .1) * 100) / 100})">
      ${hasSpr('look.hand') ? spr('look.hand', { x: -22, y: -49 }) : `<path d="M-6,-2 V-34 a7,7 0 0 1 14,0 V-12 l14,3 a8,8 0 0 1 6,9 l-3,22 a12,12 0 0 1 -12,10 h-14 a12,12 0 0 1 -10,-6 l-12,-20 a6,6 0 0 1 9,-8 z"
        fill="#fff" stroke="#2a1d2e" stroke-width="4" stroke-linejoin="round"/>`}
      ${press > .2 ? `<circle cx="1" cy="-38" r="${f1(10 + 8 * press)}" fill="none" stroke="#fff" stroke-width="3" opacity="${f1(.6 * press)}"/>` : ''}</g>`;
    anim(now => {
      if (now - last < 28) return; last = now;
      const tt = (now - T0) / 1000, t = rm ? 3.3 : tt % LOOP;
      const fade = rm ? 1 : smooth(seg(t, 0, .35)) * (1 - smooth(seg(t, HOLD, HOLD + .4)));
      const dragK = easeInOut(seg(t, 1.0, 1.9)), done = t >= 1.9;
      const g = done ? shifted : grid, gid = done ? idsAfter : ids;
      const holding = t >= 2.3 && t < 3.5;
      const A = { matched: holding ? matchSet : new Set(), halos: [], joints: [] };
      let P;
      try { P = F.poses(g, tt, A, g.map((row, r) => row.map((color, c) => color == null ? null : ({ color, kind: 'normal', id: gid[r][c] })))); } catch (e) { P = g.map(r => r.map(() => ({}))); }
      const cheer = t >= 3.0 && t < 3.5, hop = Math.sin(Math.PI * seg(t, 3.05, 3.45)) * 7;
      const outK = seg(t, 3.5, 3.95), after = t >= 3.5;
      let back = '', front = '';
      // rutene (bare når det finnes hull – da må man se hvor hullet er)
      if (voidSet.size) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (voidSet.has(key(r, c))) back += `<rect x="${c * 100 + 14}" y="${r * 100 + 14}" width="72" height="72" rx="18" fill="none" stroke="#ffffff" stroke-opacity=".16" stroke-width="3" stroke-dasharray="7 9"/>`;
        else back += `<rect x="${c * 100 + 4}" y="${r * 100 + 4}" width="92" height="92" rx="16" fill="#ffffff" opacity=".06"/>`;
      }
      // raden som dras: lyst spor
      if (t > .8 && t < 2.2) {
        const op = smooth(seg(t, .8, 1.0)) * (1 - smooth(seg(t, 1.9, 2.2)));
        if (voidSet.size) { for (const c of ring) back += `<rect x="${c * 100 + 2}" y="${SR * 100 + 4}" width="96" height="92" rx="18" fill="#fff" opacity="${f1(op * .14 * 100) / 100}"/>`; }
        else back += `<rect x="2" y="${SR * 100 + 4}" width="${W - 4}" height="92" rx="20" fill="#fff" opacity="${f1(op * .14 * 100) / 100}"/>`;
      }
      if (t >= 2.25 && t < 3.9) {
        const op = smooth(seg(t, 2.25, 2.6)) * (1 - smooth(seg(t, 3.45, 3.85)));
        for (const [r, c] of sc.match) back += `<rect x="${c * 100 + 8}" y="${r * 100 + 8}" width="84" height="84" rx="30" fill="${COLOR_HEX[g[r][c]]}" opacity="${f1(op * .55 * 10) / 10}" filter="url(#${filterId})"/>`;
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const color = g[r][c]; if (color == null) continue;
        const tile = { color, kind: 'normal', id: gid[r][c] };
        const inMatch = matchSet.has(key(r, c)) && done;
        let o = { ...(P[r][c] || {}) }, dy = 0, op = 1, sc2 = 1;
        let xs = [c * 100];
        if (r === SR && !done) {
          let x1 = (toCol[c] ?? c + 1) * 100; if (x1 <= c * 100) x1 += W;
          const x = lerp(c * 100, x1, dragK);
          if (x1 - c * 100 > 100) dy = -Math.sin(Math.PI * dragK) * 30;       // hopper over hullet
          xs = x + 100 > W ? [x, x - W] : [x];
          if (t > .85) { o.face = 'open'; o.lx = 1.6; }
          if (dy < -4) { o.LH = [30, 14]; o.RH = [70, 14]; o.shadow = false; }
        }
        if (cheer && inMatch) { if (o.grip !== 'L') o.LH = [30, 12]; if (o.grip !== 'R') o.RH = [70, 12]; o.face = 'open'; o.by = (o.by || 0) - 3 - hop; if (o.kick !== 'L') o.LF = [43, 95 - hop]; if (o.kick !== 'R') o.RF = [57, 95 - hop]; o.thumb = null; }
        if (after && inMatch) {
          const e = easeOut(outK);
          dy = -e * 34; op = 1 - easeIn(seg(outK, .25, 1)); sc2 = 1 - .25 * e;
          o.face = 'open'; o.LH = [30, 12]; o.RH = [70, 12]; o.shadow = false;
          if (op <= .01) continue;
        }
        const body = F.tileSvg(tile, o, tt, { look: look() });
        for (const x of xs) front += `<g transform="translate(${f1(x)},${f1(r * 100 + dy)})${sc2 !== 1 ? ` translate(50 96) scale(${f1(sc2 * 100) / 100}) translate(-50 -96)` : ''}" opacity="${f1(op * 100) / 100}">${body}</g>`;
      }
      // hånden: kommer inn nedenfra, trykker på raden, drar, slipper og går
      let hnd = '';
      if (t > .45 && t < 2.4) {
        const inK = easeOut(seg(t, .45, .85)), outK2 = smooth(seg(t, 1.95, 2.35));
        const press = smooth(seg(t, .85, 1.0)) * (1 - smooth(seg(t, 1.9, 2.0)));
        const hx = HX + dragK * 100 + outK2 * 30, hy = SR * 100 + 92 + (1 - inK) * 160 + outK2 * 120;
        hnd = `<g opacity="${f1(Math.min(inK, 1 - outK2) * 100) / 100}">${hand(hx, hy, press)}</g>`;
      }
      svg.innerHTML = `<defs><filter id="${filterId}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>
        <g opacity="${f1(fade * 100) / 100}">${back}${front}${hnd}</g>`;
      const lab = t > .7 && t < 2.2 ? sc.label0 : t > 3.2 && t < HOLD + .05 ? sc.label : '';
      if (lab !== lastLabel) {
        lastLabel = lab;
        if (lab) label.textContent = lab;
        label.classList.toggle('on', !!lab);
      }
    }, scope);
  }
  // pass 6: dyp snø (Deep Drifts). Tre like står på ❄❄-ruter; første treff: snøen synker til ❄ («1 more!»), nye figurer
  // faller ned, andre treff: snøen er borte. Tidslinje (s): .35–2.0 går inn · 2.2–3.5 treff 1 · 3.5–3.95 ut · 3.6–4.0 ❄❄→❄ ·
  // 4.2–4.6 nye faller inn · 4.7–5.7 treff 2 · 5.7–6.15 ut · 5.8–6.4 snøen smelter · –7.3 viser.
  function deepSnowDemoAnim(scope, svg, label, sc) {
    const HOLD = sc.hold || 7.3, LOOP = HOLD + .5, rm = reduced(), cols = sc.cols;
    const A = sc.walk[2].color, B = sc.b ?? A, T0 = performance.now(), filterId = 'dglow' + Math.floor(Math.random() * 1e6);
    let last = 0, lastLab = '';
    const flake = (x, y, n, op) => { let o = ''; for (let j = 0; j < n; j++) o += `<g transform="translate(${x - j * 17},${y}) scale(.62)" opacity="${f1(op * 100) / 100}"><path d="${FLAKE_PATH}" fill="none" stroke="#21405e" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="${FLAKE_PATH}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`; return o; };
    anim(now => {
      if (now - last < 28) return; last = now;
      const tt = (now - T0) / 1000, t = rm ? 4.4 : tt % LOOP;
      const fade = rm ? 1 : smooth(seg(t, 0, .35)) * (1 - smooth(seg(t, HOLD, HOLD + .4)));
      const arrived = t >= 2.0, wx = lerp(cols * 100 + 40, sc.walk[1] * 100, easeInOutWalk(seg(t, .35, 2.0)));
      // to lag med figurer: lag 1 (står + den som går inn), lag 2 (faller inn etter første treff)
      const wave2 = t >= 4.2, color = wave2 ? B : A;
      const g = [Array(cols).fill(null)], ex = [Array(cols).fill(null)];
      for (let c = 0; c < cols; c++) {
        const show = wave2 ? t < 6.15 : (c < cols - 1 || arrived) && t < 3.95;
        if (show) { g[0][c] = color; ex[0][c] = { color, kind: 'normal', id: (wave2 ? 140 : 70) + c * 7 }; }
      }
      const hold = wave2 ? t >= 4.7 && t < 5.7 : t >= 2.2 && t < 3.5;
      const all = new Set([...Array(cols).keys()]);
      let P; try { P = F.poses(g, tt, { matched: hold ? all : new Set(), halos: [], joints: [] }, ex); } catch (e) { P = [g[0].map(() => ({}))]; }
      const cheerA = wave2 ? 5.2 : 2.9, outA = wave2 ? 5.7 : 3.5;
      const cheer = t >= cheerA && t < outA, hop = Math.sin(Math.PI * seg(t, cheerA + .05, outA - .05)) * 7, outK = seg(t, outA, outA + .45);
      // snøen: 1 → .62 etter første treff → 0 etter andre; ❄-merkene nede til høyre
      const melt1 = seg(t, 3.6, 4.0), melt2 = seg(t, 5.8, 6.4);
      const depth = 1 - .38 * easeOut(melt1) - .62 * easeOut(melt2);
      let back = '', front = '';
      for (let c = 0; c < cols; c++) {
        back += snowCell(c * 100, 0, depth, c, tt);
        const n = melt1 < .5 ? 2 : melt2 < .4 ? 1 : 0;
        if (n) front += flake(c * 100 + 82, 80, n, 1 - (n === 1 ? seg(melt2, 0, .4) : 0));
        if (melt1 > 0 && melt1 < 1) for (let j = 0; j < 5; j++) { const an = -Math.PI / 2 + (j - 2) * .55, rr = 14 + melt1 * 30; front += `<circle cx="${f1(c * 100 + 70 + Math.cos(an) * rr)}" cy="${f1(80 + Math.sin(an) * rr)}" r="${f1(4.5 * (1 - melt1) + .8)}" fill="#fff" opacity="${f1(1 - melt1)}"/>`; }
      }
      if (hold) { const op = smooth(seg(t, wave2 ? 4.7 : 2.2, (wave2 ? 4.7 : 2.2) + .3)) * (1 - smooth(seg(t, outA - .1, outA + .3)));
        for (let c = 0; c < cols; c++) back += `<rect x="${c * 100 + 8}" y="8" width="84" height="84" rx="30" fill="${COLOR_HEX[color]}" opacity="${f1(op * .5 * 10) / 10}" filter="url(#${filterId})"/>`; }
      for (let c = 0; c < cols; c++) {
        const tile = ex[0][c]; if (!tile) continue;
        const isW = !wave2 && c === cols - 1;
        let o = { ...(P[0][c] || {}) }, dy = 0, op = 1, sc2 = 1;
        if (wave2 && t < 4.6) { const k = easeOut(seg(t, 4.2 + c * .06, 4.6 + c * .06)); dy = -(1 - k) * 120; op = Math.min(1, k * 3); o.face = 'open'; }
        if (!wave2 && !arrived) o.lx = 1.7;
        if (cheer) { o.face = 'open'; if (o.grip !== 'L') o.LH = [30, 12]; if (o.grip !== 'R') o.RH = [70, 12]; o.by = (o.by || 0) - 3 - hop; o.thumb = null; }
        if (t >= outA) { const e = easeOut(outK); dy = -e * 34; op = 1 - easeIn(seg(outK, .25, 1)); sc2 = 1 - .25 * e; o.face = 'open'; o.LH = [30, 12]; o.RH = [70, 12]; o.shadow = false; if (op <= .01) continue; }
        const body = isW && t < 2.18 ? F.tileSvg(tile, { ...o, ang: turnAng(-90, 0, seg(t, 2.0, 2.18)) }, tt, { look: look() }) : F.tileSvg(tile, o, tt, { look: look() });
        front += `<g transform="translate(${c * 100},${f1(dy)})${sc2 !== 1 ? ` translate(50 96) scale(${f1(sc2 * 100) / 100}) translate(-50 -96)` : ''}" opacity="${f1(op * 100) / 100}">${body}</g>`;
      }
      if (!wave2 && !arrived && t > .3) {
        const w = { color: A, kind: 'normal', id: 70 + (cols - 1) * 7 };
        front += `<g transform="translate(${f1(wx)},0)">${F.tileSvg(w, walkPose(Math.abs(wx - cols * 100 - 40)), tt, { side: true, dir: -1, look: look() })}</g>`;
      }
      svg.innerHTML = `<defs><filter id="${filterId}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs><g opacity="${f1(fade * 100) / 100}">${back}${front}</g>`;
      const lab = t > 3.85 && t < 5.5 ? '1 more!' : t > 6.2 && t < HOLD + .05 ? sc.label : '';
      if (lab !== lastLab) { lastLab = lab; if (lab) label.textContent = lab; label.classList.toggle('on', !!lab); }
    }, scope);
  }
  // Spare-demo (level.bank): runde 1 bruker ett skyv, de ubrukte hopper ned i sparekrukka; i runde 2 hopper de ut igjen
  // som grønne ekstra-prikker. Tidslinje (s): 0–2.6 runde 1 · 2.6– runde 2 · 3.3–4.2 sparte skyv kommer ut · –5.6 vises.
  function bankDemoAnim(scope, svg, label, sc) {
    const HOLD = 5.6, LOOP = HOLD + .5, rm = reduced();
    const n = sc.moves, used = 1, store = Math.min(n - used, sc.max);
    const DX = i => 30 + i * 38, DY = 34, JX = 352, JW = 44;
    const slot = j => [JX + 12 + (j % 2) * 20, 84 - Math.floor(j / 2) * 18];
    const T0 = performance.now(), color = 2, seed = 23;
    let last = 0, lastLabel = false;
    const dot = (x, y, fill, r = 13, op = 1) => op <= .01 ? '' : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}" opacity="${f1(op * 100) / 100}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="none" stroke="#0003" stroke-width="2.4" stroke-dasharray="0 ${f1(r * 1.6)} ${f1(r * 1.5)} 99" transform="rotate(10 ${f1(x)} ${f1(y)})" opacity="${f1(op * 100) / 100}"/>`;
    const ring = (x, y, op = 1) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="11.5" fill="none" stroke="#ffffff" stroke-opacity="${f1(.35 * op * 100) / 100}" stroke-width="3"/>`;
    anim(now => {
      if (now - last < 28) return; last = now;
      const tt = (now - T0) / 1000, t = rm ? 4.6 : tt % LOOP;
      const fade = rm ? 1 : smooth(seg(t, 0, .35)) * (1 - smooth(seg(t, HOLD, HOLD + .4)));
      const r2 = t >= 2.6;
      let s = '';
      // tittel
      const tOp = r2 ? smooth(seg(t, 2.6, 2.9)) : 1 - smooth(seg(t, 2.35, 2.6));
      s += `<text x="16" y="-6" font-size="25" font-weight="800" fill="#fff" opacity="${f1(tOp * .85 * 100) / 100}" font-family="Baloo 2,system-ui,sans-serif">${r2 ? 'Next round' : 'This round'}</text>`;
      // krukka (bak prikkene som ligger i den)
      s += `<rect x="${JX}" y="30" width="${JW}" height="64" rx="12" fill="#bfe6ff" fill-opacity=".14" stroke="#bfe6ff" stroke-opacity=".7" stroke-width="3"/>
        <rect x="${JX - 4}" y="22" width="${JW + 8}" height="11" rx="4" fill="#c98b4b" stroke="#8a5a2b" stroke-width="2"/>
        <path d="M${JX + 8},42v38" stroke="#fff" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>`;
      if (!r2) {
        for (let i = 0; i < n; i++) {
          if (i < used) {
            const k = seg(t, .7, 1.0);
            s += k < 1 ? dot(DX(i), DY, '#f4a72c', 13 * (1 - .2 * Math.sin(Math.PI * k)), 1 - k) + ring(DX(i), DY, k) : ring(DX(i), DY);
            continue;
          }
          const j = i - used, k = easeInOut(seg(t, 1.35 + j * .28, 1.95 + j * .28));
          if (j >= store) { s += ring(DX(i), DY) + dot(DX(i), DY, '#f4a72c', 13, 1 - seg(t, 1.4, 1.8)); continue; }
          const [sx, sy] = slot(j), x = lerp(DX(i), sx, k), y = lerp(DY, sy, k) - Math.sin(Math.PI * k) * 46;
          if (k > 0) s += ring(DX(i), DY, k);
          s += dot(x, y, k >= 1 ? '#2bb673' : '#f4a72c', 13 - 4 * k);
        }
      } else {
        for (let i = 0; i < n; i++) { const k = easeOut(seg(t, 2.75 + i * .08, 3.05 + i * .08)); if (k > 0) s += dot(DX(i), DY, '#f4a72c', 13 * k); }
        for (let j = 0; j < store; j++) {
          const k = easeInOut(seg(t, 3.3 + j * .3, 3.9 + j * .3)), [sx, sy] = slot(j);
          const x = lerp(sx, DX(n + j), k), y = lerp(sy, DY, k) - Math.sin(Math.PI * k) * 46;
          s += dot(x, y, '#2bb673', 9 + 4 * k);
        }
      }
      // figuren ved krukka: ser på prikkene, så på krukka – og jubler til slutt
      const o = idlePose(color, seed, tt);
      const lookJar = (t > 1.3 && t < 2.6) || (t > 3.25 && t < 3.6);
      o.lx = lookJar ? 1.8 : -1.6; o.hx = 50 + o.lx;
      const ch = smooth(seg(t, 4.1, 4.35)) * (1 - smooth(seg(t, HOLD - .2, HOLD + .2)));
      if (ch > .5) { o.LH = [30, 12]; o.RH = [70, 12]; o.face = 'open'; o.by = -Math.abs(Math.sin(tt * 7)) * 4; o.thumb = null; }
      s += `<g transform="translate(240,0)">${F.tileSvg({ color, kind: 'normal', id: seed }, o, tt, { look: look() })}</g>`;
      svg.innerHTML = `<g opacity="${f1(fade * 100) / 100}">${s}</g>`;
      const showLabel = t > 3.9 && t < HOLD + .05;
      if (showLabel !== lastLabel) { lastLabel = showLabel; label.classList.toggle('on', showLabel); }
    }, scope);
  }
  const sparkle = k => {
    let s = '';
    const e = easeOut(k), op = 1 - easeIn(seg(k, .4, 1));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, r1 = 26 + e * 18, r2 = 30 + e * 30;
      s += `<path d="M${f1(50 + Math.cos(a) * r1)},${f1(50 + Math.sin(a) * r1)}L${f1(50 + Math.cos(a) * r2)},${f1(50 + Math.sin(a) * r2)}" stroke="#ffe27a" stroke-width="4" stroke-linecap="round" opacity="${f1(op)}"/>`;
    }
    return s;
  };
  // ── pass 2: de nye figurene i introdemoene ──
  // Tegner figures.js dem selv (tile.umbrella / tile.guard / tile.home)? Ellers tegner ui en enkel reserve oppå.
  const figHasCache = {};
  const figHas = flag => {
    if (flag in figHasCache) return figHasCache[flag];
    let r = false;
    try { const t = { color: 0, kind: 'normal', id: 5 }, L = { look: { hood: 'bear' } }; r = F.tileSvg({ ...t, [flag]: true }, {}, 0, L) !== F.tileSvg(t, {}, 0, L); } catch (e) {}
    return (figHasCache[flag] = r);
  };
  // pyntet rute (kritt-teppe): k 0..1 tegner den fram
  const PAINT_PAL = [['#ffd9e4', '#ef476f'], ['#d8efff', '#48b7f8'], ['#fff0c2', '#f4a72c'], ['#d9f7ea', '#1fc98e']];
  const paintCell = (x, y, k, i) => {
    if (k <= 0) return '';
    const e = easeOut(k), [bg, ink] = PAINT_PAL[i % PAINT_PAL.length];
    const wave = yy => `<path d="M17,${yy} q11,-9 22,0 t22,0 t22,0" pathLength="100" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="${f1(100 * (1 - e))}" opacity=".7"/>`;
    const dots = [[25, 20], [75, 22], [50, 52], [26, 84], [74, 82]].map(([cx, cy], j) => `<circle cx="${cx}" cy="${cy}" r="${f1(4.2 * easeOut(seg(k, .3 + j * .1, .7 + j * .06)))}" fill="${COLOR_HEX[(i + j + 1) % 6]}"/>`).join('');
    return `<g transform="translate(${x},${y})"><rect x="7" y="7" width="86" height="86" rx="22" fill="${bg}" opacity="${f1(Math.min(1, k * 2.5) * .92 * 100) / 100}"/>${wave(38)}${wave(68)}${dots}</g>`;
  };
  // snødekt rute (k = hvor mye snø som er igjen, 1..0); smelter med noen små glitter
  const snowCell = (x, y, k, i, t) => {
    if (k <= 0) return '';
    const e = easeOut(k), op = f1(Math.min(1, k * 1.6) * 100) / 100;
    let sp = '';
    if (k < 1 && k > 0) for (let j = 0; j < 4; j++) { const a = j * 1.7 + i, rr = 18 + (1 - k) * 26; sp += `<circle cx="${f1(50 + Math.cos(a) * rr)}" cy="${f1(82 + Math.sin(a) * rr * .4 - (1 - k) * 18)}" r="${f1(2.6 * k + .6)}" fill="#fff" opacity="${f1(k)}"/>`; }
    return `<g transform="translate(${x},${y})" opacity="${op}"><g transform="translate(50 98) scale(${f1((.6 + .4 * e) * 100) / 100},${f1((.3 + .7 * e) * 100) / 100}) translate(-50 -98)">
      <path d="M4,98 V82 Q10,70 22,74 Q30,64 42,70 Q52,62 62,70 Q74,64 80,72 Q94,70 96,82 V98 Z" fill="#f4fbff" stroke="#bfe0f5" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M16,84 q8,-4 16,-1 M58,80 q8,-4 16,0" fill="none" stroke="#d6ecfa" stroke-width="3" stroke-linecap="round"/></g>${sp}</g>`;
  };
  // snømann (demo): hits = 2 hel, 1 = truffet (lua på skakke, litt smeltet); k = treff-animasjon 0..1
  const snowmanArt = (hits, t, k = 0) => {
    const shake = k > 0 ? Math.sin(k * Math.PI * 6) * 5 * (1 - k) : 0, melt = hits < 2 ? 1 : 0;
    const sq = 1 - .08 * melt, hatR = melt ? -16 : 0;
    let puff = '';
    if (k > 0) for (let j = 0; j < 6; j++) { const a = -Math.PI / 2 + (j - 2.5) * .5, rr = 20 + k * 34; puff += `<circle cx="${f1(50 + Math.cos(a) * rr)}" cy="${f1(40 + Math.sin(a) * rr)}" r="${f1(5 * (1 - k) + 1)}" fill="#fff" opacity="${f1(1 - k)}"/>`; }
    return `<ellipse cx="50" cy="96" rx="30" ry="5" fill="#0003"/>
      <g transform="rotate(${f1(shake)} 50 96) translate(0 ${f1(96 * (1 - sq))}) scale(1 ${sq})">
        <path d="M22,62 l-14,-12 M78,62 l14,-14 M10,52 l-5,0 M92,50 l4,-4" stroke="#6b4226" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="50" cy="72" r="25" fill="#fbfdff" stroke="#a9cde6" stroke-width="2.6"/>
        <circle cx="50" cy="66" r="2.6" fill="#2a1d2e"/><circle cx="50" cy="78" r="2.6" fill="#2a1d2e"/>
        ${melt ? '<path d="M30,92 q4,5 8,0 M62,93 q3,4 6,0" fill="none" stroke="#a9cde6" stroke-width="2.4" stroke-linecap="round"/>' : ''}
        <circle cx="50" cy="36" r="17" fill="#fbfdff" stroke="#a9cde6" stroke-width="2.6"/>
        <path d="M33,48 q17,9 34,0 l1,6 q-18,8 -36,0z" fill="#ef476f" stroke="#a42c4e" stroke-width="1.6"/><path d="M60,52 l5,14 l7,-3 l-6,-12z" fill="#ef476f" stroke="#a42c4e" stroke-width="1.6"/>
        <circle cx="44" cy="33" r="2.4" fill="#2a1d2e"/><circle cx="56" cy="33" r="2.4" fill="#2a1d2e"/>
        <path d="M49,38 l14,3 l-14,3z" fill="#ff8a4c" stroke="#c45a20" stroke-width="1"/>
        <path d="M43,${melt ? 43 : 44} q7,${melt ? 2 : 4} 14,0" fill="none" stroke="#2a1d2e" stroke-width="1.8" stroke-linecap="round"/>
        <g transform="rotate(${hatR} 50 21)"><rect x="35" y="18" width="30" height="5" rx="2.5" fill="#3a2542"/><path d="M39,19 l2,-17 h18 l2,17z" fill="#3a2542"/><rect x="40" y="12" width="20" height="4" fill="#5fb4e6"/></g>
      </g>${puff}`;
  };
  // paraply over hodet (fly: spretter av og virvler bort, k 0..1)
  const umbrellaSvg = (by, fly, k, tile) => {
    let tr = `translate(0,${f1(by)})`, op = 1;
    if (fly) { if (k <= 0 || k >= 1) return ''; const e = easeOut(k); tr = `translate(${f1(20 * e)},${f1(-70 * e)}) rotate(${f1(160 * e)} 56 -6)`; op = 1 - easeIn(seg(k, .45, 1)); }
    // figures.js sin egen paraply (samme farge som figuren), hvis den finnes
    if (fly && tile && typeof F.umbrellaArt === 'function') { try { return `<g transform="${tr}" opacity="${f1(op * 100) / 100}">${F.umbrellaArt(tile.color, tile.id, 0, k * 2)}</g>`; } catch (e) {} }
    return `<g transform="${tr}" opacity="${f1(op * 100) / 100}">
      <path d="M70,-6V50q0,6-5,6" fill="none" stroke="#5a3a2a" stroke-width="3" stroke-linecap="round"/>
      <path d="M20,0Q56,-46 92,0q-9,-7 -18,0q-9,-7 -18,0q-9,-7 -18,0q-9,-7 -18,0z" fill="#ef476f" stroke="#2a1d2e" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M56,-22Q46,-12 38,-1M56,-22Q66,-12 74,-1" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>
      <circle cx="56" cy="-23.5" r="2.6" fill="#2a1d2e"/></g>`;
  };
  // ballong på snor (fra hånda)
  const balloonSvg = (hx, hy, t, side) => {
    const bob = Math.sin(t * 2.3) * 2.4, bx = side ? 50 - side * 16 : 84, byy = -14 + bob;
    return `<path d="M${f1(hx)},${f1(hy)}Q${f1((hx + bx) / 2 + 6)},${f1((hy + byy) / 2)} ${f1(bx)},${f1(byy + 16)}" fill="none" stroke="#8a7a90" stroke-width="1.6"/>
      <ellipse cx="${f1(bx)}" cy="${f1(byy)}" rx="12" ry="14.5" fill="#ef476f" stroke="#2a1d2e" stroke-width="2"/>
      <path d="M${f1(bx - 3)},${f1(byy + 16.4)}h6l-3,-3z" fill="#b02a4e"/>
      <ellipse cx="${f1(bx - 4)}" cy="${f1(byy - 5)}" rx="3" ry="4.6" fill="#fff" opacity=".55" transform="rotate(-20 ${f1(bx - 4)} ${f1(byy - 5)})"/>`;
  };
  // vaktlue
  const capSvg = (by, side) => `<g transform="translate(${side ? side * 3 : 0},${f1(by)})"><path d="M31,9C31,-6 69,-6 69,9Z" fill="#3b4a8a" stroke="#2a1d2e" stroke-width="2"/>
      <path d="M${side < 0 ? 18 : 27},9h${side ? 55 : 46}q-2,6 -23,6q-21,0 -23,-6z" fill="#1f2a5a" stroke="#2a1d2e" stroke-width="1.6"/><circle cx="50" cy="2.5" r="3.4" fill="#ffc43d"/></g>`;

  const crateBits = k => {
    let s = '';
    const e = easeOut(k), op = 1 - easeIn(k);
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * 16 * e + (i - 2) * 4, dy = -Math.sin(Math.PI * Math.min(1, k * 1.2)) * (20 + i * 3) + k * k * 30, rot = (i - 2) * 50 * e;
      s += `<rect x="${f1(30 + i * 9 + dx)}" y="${f1(66 + dy)}" width="22" height="7" rx="2" fill="#c98b4b" stroke="#8a5a2b" stroke-width="1.2" opacity="${f1(op)}" transform="rotate(${f1(rot)} ${f1(41 + i * 9 + dx)} ${f1(70 + dy)})"/>`;
    }
    return s;
  };

  // ═══════════════════════════════════════════ SPILL-HUD ═══════════════════════════════════════════
  let gameScope = null, gameState = null;
  const gameFriends = new WeakMap();          // state -> Set(rare-id) som ble lagt i albumet underveis (ui.isNewFriend)
  const hasScoreGoal = level => (level?.goals || []).some(g => g.type === 'score');
  // hjelpemidlene vises fra bane 4, eller så snart en kiste er åpnet (ikke i opplæringen)
  const showBoosters = level => !level.daily && (!!level.tour || (level.id | 0) >= 4 || (S.chestsEarned ? S.chestsEarned(data) : 0) > 0);
  // ── kommentatoren: en av byens folk i båndet over brettet, én kort replikk om gangen ──
  // ui.comment(text, mood) – mood: 'big' | 'good' | 'near' | 'sad' | 'info'. comment(null) skjuler. Returnerer true hvis vist.
  // Høyere prioritet tar over en replikk som vises; ellers droppes den nye. Ingen replikker når det ikke er plass
  // (lave skjermer), når hint-banneret står i båndet, eller med rask avspilling (bare 'big').
  const CM_VOICE = { 'Mayor Puff': 'deep', 'Granny Knit': 'granny', 'Baker Bun': 'giggler', 'Tilly the Builder': 'whooper', 'Ringmaster Rollo': 'singer', 'Lamplighter Lou': 'elder' };
  const CM_PRI = { big: 3, near: 2, sad: 2, good: 1, info: 0 };
  const FOLK = () => (Array.isArray(LV.TOWNSFOLK) && LV.TOWNSFOLK.length ? LV.TOWNSFOLK : ['Mayor Puff', 'Granny Knit', 'Baker Bun', 'Tilly the Builder', 'Ringmaster Rollo', 'Lamplighter Lou']);
  const commentatorFor = level => { try { const w = deps.lines?.commentatorFor?.(level); if (w && typeof w === 'string') return w; } catch (e) { /* fallback */ } return commentatorFor0(level); };
  const commentatorFor0 = level => level?.tour ? 'Ringmaster Rollo' : level?.daily ? 'Mayor Puff' : FOLK()[(((level?.chapter | 0) || 1) - 1) % FOLK().length];
  // replikker per anledning; {who} = navnet, noen har egne for hver person
  const CM_LINES = {
    combo: ['Ladies and gentlemen … a SUPER COMBO!', 'Did everyone see that?!', 'Now THAT is teamwork!', 'Put that one in the town paper!'],
    cascade: ['It just keeps going!', 'Again! And again!', 'Look at them tumble!', 'What a chain reaction!'],
    chain: ['Hand in hand – lovely!', 'What a conga line!', 'Everybody holding hands!'],
    specials: ['Special guests on the board!', 'Oh, fancy figures!', 'Now we’re talking!'],
    perfect: ['Every slide counted. Bravo!', 'Not a slide wasted!'],
    goal: ['That goal is done!', 'Tick! One down.', 'Done and dusted!'],
    last: ['Last round – make it count!', 'One more round. We believe in you!', 'Final round! No pressure …'],
    hint: ['Psst … try this one.', 'Between you and me …', 'A little birdie told me …'],
    quiet: ['Hmm. Tricky board.', 'Take your time.', 'Deep breath …'],
    start: ['Good luck out there!', 'The whole town is watching!', 'You can do this!', 'Let’s rescue some friends!'],
  };
  const CM_OWN = {
    'Mayor Puff': { combo: ['A super combo! I declare a holiday!'], start: ['As mayor, I approve of this level.'], last: ['Last round! I’ve prepared two speeches.'] },
    'Granny Knit': { combo: ['Oh my! My knitting flew off!'], start: ['Off you go, dear. Wrap up warm.'], cascade: ['Like a dropped ball of yarn!'] },
    'Baker Bun': { combo: ['Hot out of the oven!'], start: ['Nobody tell me about the cream puffs.'], cascade: ['That rose like a soufflé!'] },
    'Tilly the Builder': { combo: ['Now that’s solid work!'], start: ['Hard hats on, everyone!'], cascade: ['Like dominoes – beautiful!'] },
    'Ringmaster Rollo': { combo: ['The crowd goes WILD!'], start: ['Roll up, roll up!'], last: ['And now … the grand finale!'] },
    'Lamplighter Lou': { combo: ['Now THAT lights up the evening.'], start: ['Lamps are lit. Ready when you are.'], cascade: ['One lamp lights the next …'] },
  };
  function commentLine(kind, seed = 0) {
    const scope = gameScope, lv = scope?.data?.level;
    try {
      const fn = deps.lines?.commentLine;
      if (typeof fn === 'function') { const t = fn(kind, lv, hash(seed | 0, 31)); if (t && typeof t === 'string') return t; }
    } catch (e) { /* lokale linjer under */ }
    const who = commentatorFor(lv);
    const own = CM_OWN[who]?.[kind] || [], arr = [...own, ...(CM_LINES[kind] || [])];
    return arr.length ? freshPick(arr, hash(seed | 0, 31)) : '';
  }
  function comment(text, mood = 'info', o = {}) {
    const scope = gameScope; if (!scope || cur !== scope) return false;
    const d = scope.data, el = $(scope, '.cm'), band = $(scope, '.band');
    if (!el || !band) return false;
    if (!text) { if (d.cmOn) { d.cmOn = null; el.classList.remove('on'); clearTimeout(d.cmHide); } return true; }
    if (settings().fast && mood !== 'big') return false;
    if (scope.el.classList.contains('hint-up') || d.fxPausedBy?.size) return false;
    // pass 6: for lite bånd (360×640, liggende): et kompakt kort som flyter over brettets øvre venstre hjørne
    const host = $(scope, '.board-area'), fr = $(scope, '.frame');
    const float = band.clientHeight < 30 || getComputedStyle(band).display === 'none';
    // pass 8: ligger knappene ved siden av brettet, bor kommentatoren i sidekolonnen under målene – aldri oppå brettet
    const G = $(scope, '.goalbar')?.getBoundingClientRect(), D = $(scope, '.dock')?.getBoundingClientRect(), R = fr?.getBoundingClientRect();
    const side = !!(G && D && R && D.left >= R.right - 4);
    if (side) {
      if (D.top - G.bottom < 60) return false;                      // ikke plass: heller stille
      if (el.parentElement !== scope.el) scope.el.insertBefore(el, $(scope, '.skip-hint'));
      el.classList.remove('float'); el.setAttribute('aria-hidden', 'true');
      el.style.top = `${Math.round(G.bottom + 10)}px`; el.style.left = `${Math.round(D.left)}px`; el.style.maxWidth = `${Math.round(D.width)}px`;
    } else if (float && host && fr) {
      if (el.parentElement !== host) host.appendChild(el);
      el.classList.add('float');
      el.style.top = `${Math.round(fr.offsetTop + 8)}px`; el.style.left = `${Math.round(fr.offsetLeft + 8)}px`;
      el.style.maxWidth = `${Math.round(Math.max(180, fr.offsetWidth - 16))}px`;
    } else if (!float) {
      if (el.parentElement !== band) band.appendChild(el);
      el.classList.remove('float'); el.style.top = el.style.left = el.style.maxWidth = '';
    } else return false;
    el.classList.toggle('g8-side', side);
    const now = performance.now(), pri = CM_PRI[mood] ?? 0;
    if (d.cmOn && now - d.cmOn.t < 1600 && (CM_PRI[d.cmOn.mood] ?? 0) > pri) return false;
    const who = o.who || commentatorFor(d.level);
    if (d.cmWho !== who) { d.cmWho = who; $(scope, '.cm-face').innerHTML = whoFace(who); $(scope, '.cm-who').textContent = who; }
    $(scope, '.cm-txt').textContent = String(text);
    el.dataset.mood = mood;
    el.hidden = false;
    el.classList.remove('two'); el.classList.toggle('two', $(scope, '.cm-txt').offsetHeight > 26);      // pass9 LOOK: two lines leave no room for the name
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    d.cmOn = { t: now, mood };
    // pass 8 (charm 4): byens seks har hver sin stemme
    if (!settings().fast && CM_VOICE[who]) snd('babble', { voice: CM_VOICE[who] }, String(text));
    const ms = clamp(1400 + String(text).length * 55, 2400, 4200) * (settings().fast ? .7 : 1);
    if (d.cmT) d.fxTimers.delete(d.cmT), clearTimeout(d.cmT.id);
    d.cmT = fxLater(scope, () => { if (d.cmOn?.t === now) { d.cmOn = null; el.classList.remove('on'); } }, ms);
    return true;
  }
  function commentPause() { /* replikken fryses av fxLater; arket dekker den */ }
  // automatisk etter en runde (fra roundSummary): bare når noe faktisk skjedde – høyst én replikk per runde
  function autoComment(sum, state) {
    const scope = gameScope; if (!scope) return;
    const d = scope.data, n = k => Math.max(0, +sum?.[k] || 0), seed = (state?.round | 0) * 13 + (state?.score | 0);
    let kind = null, mood = 'good';
    if (n('combos')) { kind = 'combo'; mood = 'big'; }
    else if (n('cascades') >= 4) { kind = 'cascade'; mood = 'big'; }
    else if (n('bestChain') >= 3) { kind = 'chain'; mood = 'big'; }
    else if (n('specials') >= 2) kind = 'specials';
    else if (state && !state.over && (state.rounds - state.round) === 0 && (localGoalProgressSafe(state).some(g => !g.done))) { kind = 'last'; mood = 'near'; }
    else if (n('cascades') >= 3) kind = 'cascade';
    else if (!n('matches') && !n('points')) { kind = hash(seed, 3) % 2 ? 'quiet' : null; mood = 'info'; }
    if (!kind) return;
    if (d.cmOn && performance.now() - d.cmOn.t < 2500) return;          // main/board har nettopp sagt noe
    const txt = commentLine(kind, seed);
    fxLater(scope, () => comment(txt, mood), 380);
  }
  function localGoalProgressSafe(state) {
    try { return localGoalProgress(state); } catch (e) { return []; }
  }

  // ── effekter i spill-skjermen som skal fryse når et ark (pause, fortsett?) er åpent ──
  function fxLater(scope, fn, ms) {
    const d = scope.data, t = { due: performance.now() + ms, left: ms, id: 0 };
    t.run = () => { d.fxTimers.delete(t); if (gameScope === scope) fn(); };
    d.fxTimers.add(t);
    if (!d.fxPausedBy.size) t.id = setTimeout(t.run, ms);
    scope.cleanups.push(() => clearTimeout(t.id));
    return t;
  }
  function fxPause(scope, who, on) {
    const d = scope?.data; if (!d?.fxPausedBy) return;
    const was = d.fxPausedBy.size > 0;
    if (on) d.fxPausedBy.add(who); else d.fxPausedBy.delete(who);
    const now = d.fxPausedBy.size > 0; if (was === now) return;
    const t0 = performance.now();
    for (const t of d.fxTimers) {
      if (now) { clearTimeout(t.id); t.left = Math.max(0, t.due - t0); }
      else { t.due = t0 + t.left; t.id = setTimeout(t.run, t.left); }
    }
    for (const a of d.fxAnims) { try { now ? a.pause() : a.play(); } catch (e) {} }
    scope.el.classList.toggle('fx-paused', now);
    commentPause(scope, now);
  }
  const greeted = new Set();
  // pass 6: et ord på målbrikken (L4: «0/11 specials», ikke bare en lilla stjerne) – vises når det er plass (≤ 2 mål)
  const GOAL_WORD = { special: 'specials', square: 'squares', chain: 'chains', crate: 'crates', guard: 'guards', wake: 'sleepers', paint: 'chalked',
    home: 'home', snow: 'snowy', snowman: 'snowmen', combo: 'combos', link: 'in chains', chainFig: 'in chains', pip: 'caught', umbrella: 'umbrellas' };
  // pass 6: opplæringen (L1/L2 første gang): «Ferdig» er dempet til opplæringsskyvet er gjort, så ett pulsslag
  function paintTut(scope, state) {
    const d = scope.data; if (!d.tutMute || !state) return;
    const run = $(scope, '[data-act=run]'); if (!run) return;
    const mute = !d.tutDone && (state.round | 0) <= 1 && !state.over && (state.movesLeft | 0) > 0;
    if (!mute) d.tutDone = true;
    if (run.classList.contains('tut-mute') === mute) return;
    run.classList.toggle('tut-mute', mute);
    if (!mute && !reduced()) { run.classList.remove('pulse1'); void run.offsetWidth; run.classList.add('pulse1'); later(scope, () => run.classList.remove('pulse1'), 1400); }
  }
  // pass 7 (C1): «lucky board» (A: state.lucky = {id, name, by}) – en liten kløver-lapp i HUD-en i stedet for «Level 21»
  const luckyOf = state => (state?.lucky && typeof state.lucky === 'object' && state.lucky.name ? state.lucky : null);
  const CLOVER = '<svg data-ic="clover" class="clover" viewBox="0 0 24 24" aria-hidden="true"><g fill="#2bb673"><circle cx="8.4" cy="8.4" r="4.2"/><circle cx="15.6" cy="8.4" r="4.2"/><circle cx="8.4" cy="15.6" r="4.2"/><circle cx="15.6" cy="15.6" r="4.2"/></g><path d="M12 12c1.5 4 3.5 6.5 6.5 9" stroke="#1d8a55" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
  // pass 8: bak brettet – åser og tak i kapittelets farge, så vidt synlige (ett stille bilde, ingen animasjon)
  function gameBack(level) {
    const col = level.tour ? REGION_COL[regionAt(level.tour)?.id] || '#ef476f' : level.daily ? '#ffc43d' : chColor(CHAPTERS.find(c => c.id === level.chapter));
    const n = level.tour || level.chapter || 1, kind = isWinter(level) ? 3 : n % 3;
    let top = ''; const r = i => (hash(n * 7 + 1, i) % 100) / 100;
    for (let i = 0; i < 11; i++) {
      const x = i * 78 + r(i) * 22 - 10, w = 34 + r(i + 20) * 20, h = 26 + r(i + 40) * 34, y = 150;
      top += kind === 1 ? `<path d="M${f1(x)} ${y}v${f1(-h)}l${f1(w / 2)} ${f1(-w * .6)}l${f1(w / 2)} ${f1(w * .6)}v${f1(h)}z"/>`                                   // hus
        : kind === 2 ? `<path d="M${f1(x)} ${y}v${f1(-h * .6)}q${f1(w * .4)} -6 ${f1(w * .55)} ${f1(-h * .8)}q${f1(w * .15)} ${f1(h * .8 - 6)} ${f1(w * .55)} ${f1(h * .8)}v${f1(h * .6)}z"/>`   // telt
        : `<path d="M${f1(x + w / 2)} ${f1(y - h * 1.7)}l${f1(w * .5)} ${f1(h * 1.7)}h${f1(-w)}z"/>`;                                                       // trær / graner
    }
    return `<svg class="g8-back" style="--g8c:${col}" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="gb1" d="M0 120Q140 40 300 100T600 80T800 110V300H0z"/><g class="gb2">${top}<path d="M0 150Q200 132 400 150T800 146V300H0z"/></g></svg>`;
  }
  function game(level, state, opts = {}) {
    const scoreGoal = hasScoreGoal(level), boost = showBoosters(level);
    const scope = mount('game', `
      ${gameBack(level)}
      <header class="hud">
        <button class="icon-btn" data-act="menu" aria-label="Menu">${ICON.menu}</button>
        <div class="hud-title" title="${esc(level.name)}">${luckyOf(state) ? `<small class="lucky-tag" title="Lucky board: ${esc(luckyOf(state).name)}">${CLOVER}${esc(luckyOf(state).name)}</small>` : `<small>${lvTitle(level)}</small>`}<b class="${level.name.length > 14 ? 'long' : ''}">${esc(level.name)}</b></div>
        <button class="icon-btn hint-btn" data-act="hint" type="button" hidden>${ICON.bulb}<i class="hb-n" aria-hidden="true">0</i></button>
        <button class="hud-stat g8-round" type="button" data-act="rules"><span>Round</span><b data-h="round">1/${level.rounds}</b><span class="g8-tgt" data-h="tgt" hidden></span></button>
        ${scoreGoal ? '' : '<div class="hud-stat score side-score"><span>Score</span><b data-h="score">0</b></div>'}
      </header>
      <ul class="goalbar" aria-label="Goals">${(state?.goals || level.goals || []).map((g, i) => `<li class="goal ${g.type === 'score' ? 'goal-score' : ''}" data-goal="${i}" title="${esc(goalText(g))}">
        <span class="sr">${esc(goalText(g))}: </span>${goalIcon(g, F)}<span class="goal-txt"><b data-have ${g.type === 'score' ? 'data-h="score"' : ''}>0</b><small data-of>/${typeof g.n === 'number' ? fmt(g.n) : '?'}${g.type === 'score' ? ' pts' : ''}</small>${(g.type === 'special' && SPECIAL_PL[g.kind]) || GOAL_WORD[g.type] ? `<small class="goal-word">${(g.type === 'special' && SPECIAL_PL[g.kind]) || GOAL_WORD[g.type]}</small>` : ''}</span>
        <span class="goal-bar"><i></i></span><span class="goal-check">${ICON.check}</span></li>`).join('')}</ul>
      <div class="board-area">
        <div class="band" aria-hidden="true"><div class="cm" hidden><span class="cm-face"></span><p class="cm-say"><b class="cm-who"></b><span class="cm-txt"></span></p></div></div>
        <div class="frame"><div class="board-host"></div>
          <div class="hint" role="status" aria-live="polite" hidden><span class="hint-txt"></span><button class="hint-x" type="button" hidden>Cancel</button></div>
        </div>
      </div>
      <div class="dock">
        ${boost ? `<div class="boosters" role="group" aria-label="Boosters">${DOCK_KINDS.map(k => `<button class="booster" data-b="${k}" title="${esc(BOOST[k].desc || '')}">${ICON[k]}<span class="b-name">${esc(BOOST[k].name)}</span><i class="b-n" data-bn="${k}">0</i></button>`).join('')}</div>` : ''}
        <div class="controls">
          <div class="moves"><b class="moves-n" data-h="left">0 left</b><div class="dots" data-h="dots" role="img"></div><small class="bank-n" data-h="bank" hidden></small></div>
          <button class="btn" data-act="undo">Undo</button>
          <div class="run-wrap"><button class="btn go" data-act="run" aria-label="Done – run round"><span class="run-l">Done – run round</span><span class="run-s" aria-hidden="true">Done ▶</span></button><span class="done-arrow" aria-hidden="true" hidden><svg viewBox="0 0 24 24"><path d="M12 3v14M5.5 11.5L12 18l6.5-6.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>
        </div>
      </div>
      <div class="skip-hint" aria-live="polite" hidden>Tap anywhere to skip</div>
      <div class="round-sum" aria-hidden="true" hidden></div>
      <div class="sheet cont-sheet" hidden>
        <div class="sheet-card" role="dialog" aria-modal="true" aria-label="Continue?">
          <h3>Out of rounds</h3>
          <p class="cont-text"></p>
          <button class="btn go" data-c="yes"><span>One more round</span><i class="cont-cost"></i></button>
          <div class="g8-pay" role="group" aria-label="Choose which booster pays" hidden></div>
          <p class="cont-have"></p>
          <button class="btn" data-c="no">No thanks, show results</button>
        </div>
      </div>
      <div class="sheet menu-sheet" hidden>
        <div class="sheet-card" role="dialog" aria-modal="true" aria-label="Menu">
          <h3>Paused</h3>
          <button class="btn go" data-m="resume">Resume</button>
          <button class="btn" data-m="rules">How this level works</button>
          <button class="btn" data-m="restart">Restart level</button>
          <div class="g8-two">${level.tour ? '' : `<button class="btn" data-m="${level.daily ? 'daily' : 'map'}">${level.daily ? 'Daily Puzzle' : level.rehearsal ? 'Back to town' : 'Back to map'}</button>`}
          <button class="btn" data-m="home">Home</button></div>
          <div class="menu-sets"><button class="btn small" data-sound="label"></button>${settingsToggles('small')}</div>
          <p class="kbd-help"><b>Keyboard:</b> Tab to the board, arrows move, Shift+arrows slide, Enter = Done, Z = Undo, H = hint, Esc = menu</p>
          <div class="g8-ask" hidden><p class="g8-ask-t"></p><button class="btn go" data-q="no">Keep playing</button><button class="btn" data-q="yes"></button></div>
        </div>
      </div>
      <div class="sheet g8-rules" hidden>
        <div class="sheet-card" role="dialog" aria-modal="true" aria-label="How this level works">
          <h3>How this level works</h3>
          <div class="g8-scroll" tabindex="0" role="region" aria-label="Rules"></div>
          <button class="btn go" data-r="close">Got it</button>
        </div>
      </div>`, { ...opts, scene: sceneOf(level) });
    gameScope = scope; gameState = state || null;
    if (isWinter(level)) scope.el.classList.add('winter');
    scope.data = { level, shownScore: 0, scoreAnim: null, busy: false, goalsDone: new Set(), scoreGoal, fxAnims: new Set(), fxTimers: new Set(), fxPausedBy: new Set(),
      hints: Math.max(0, (level.hints ?? 3) | 0), hintOn: typeof deps.onHint === 'function' && !level.tutorial, onHint: null,
      tutMute: Array.isArray(level.tutorial) && level.tutorial.length > 0 && !(data.levels?.[level.id]?.stars | 0) };
    wireSound(scope); wireSettings(scope);
    const sheet = $(scope, '.menu-sheet');
    let paused = false;
    const pause = on => { if (paused === on) return; paused = on; fxPause(scope, 'menu', on); try { deps.onPause?.(on); } catch (e) { console.error(e); } };
    // tilbake-knappen med menyen åpen: ut av banen (samme som menyens «Back to map»)
    const leave = () => { if (level.daily) daily({ back: true }); else if (level.tour) tourJourney({ back: true }); else if (level.rehearsal) town({ back: true }); else map({ back: true }); };
    // pass 8 (C1): spør før noe går tapt – fra runde 2, og ved utgang bare når spillet ikke kan fortsettes senere (store.loadRun)
    const askBox = $(scope, '.g8-ask'), askCard = askBox.parentElement;
    let askFn = null;
    const unask = () => { if (!askFn) return false; askFn = null; askBox.hidden = true; askCard.classList.remove('asking'); return true; };
    const ask = (text, yes, fn) => {
      const st = scope.data.lastState;
      if (!st || st.over || (st.round | 0) < 2) { fn(); return; }
      askFn = fn; askBox.querySelector('.g8-ask-t').textContent = text.replace('{r}', st.round); askBox.querySelector('[data-q=yes]').textContent = yes;
      askBox.hidden = false; askCard.classList.add('asking');
      try { askBox.querySelector('[data-q=no]').focus({ preventScroll: true }); } catch (e) {}
    };
    askBox.querySelector('[data-q=yes]').addEventListener('click', () => { const f = askFn; unask(); f?.(); });
    askBox.querySelector('[data-q=no]').addEventListener('click', () => { unask(); openSheet(false); });
    const canResume = () => {
      try { if (typeof deps.canResume === 'function') return !!deps.canResume(); } catch (e) {}
      try { const r = fnS('loadRun') ? S.loadRun(data) : null, id = String(r?.levelId ?? '').replace(/^tour-/, 't'); return !!r && id === (level.tour ? `t${level.tour}` : String(level.id)); } catch (e) { return false; }
    };
    const tryLeave = fn => { if (canResume()) fn(); else ask('You are in round {r}. Leave and lose this board?', 'Leave the level', fn); };
    // «How this level works»: fra pausemenyen eller et trykk på runde-boksen
    const rSheet = $(scope, '.g8-rules');
    const rctl = sheetCtl(scope, rSheet, { initial: '[data-r=close]', onOpen: () => pause(true), onClose: () => { if (!ctl.isOpen) pause(false); }, restore: () => (ctl.isOpen ? $(scope, '[data-m=rules]') : scope.data.boardFocus?.()) });
    const openRules = () => { inspect(null); const sc = rSheet.querySelector('.g8-scroll'); sc.innerHTML = rulesHtml(level, scope.data.lastState || state); sc.scrollTop = 0; rctl.open(); };
    scope.data.openRules = openRules;
    $(scope, '[data-r=close]').addEventListener('click', () => rctl.close());
    rSheet.addEventListener('click', e => { if (e.target === rSheet) rctl.close(); });
    $(scope, '[data-act=rules]').addEventListener('click', openRules);
    $(scope, '[data-m=rules]').addEventListener('click', openRules);
    const ctl = sheetCtl(scope, sheet, { initial: '[data-m=resume]', onOpen: () => { inspect(null); pause(true); }, onClose: () => { unask(); pause(false); }, back: () => { if (!unask()) tryLeave(leave); else $(scope, '[data-m=resume]')?.focus({ preventScroll: true }); },
      restore: () => scope.data.boardFocus?.() || $(scope, '[data-act=menu]') });
    const openSheet = on => (on ? ctl.open() : ctl.close());
    scope.data.openMenu = () => openSheet(true);
    scope.cleanups.push(() => pause(false));
    $(scope, '[data-act=menu]').addEventListener('click', () => openSheet(true));
    sheet.addEventListener('click', e => { if (e.target === sheet) openSheet(false); });
    // på dokumentet: etter et klikk på Ferdig (som blir deaktivert) ligger fokus på <body>, ikke i skjermen.
    // (Esc i et åpent ark tas av arket selv.)
    const onEsc = e => {
      if (e.key !== 'Escape' || gameScope !== scope || openSheets.length || e.defaultPrevented) return;
      e.preventDefault();
      // hammer-modus: Esc avbryter hammeren først (samme som «Cancel»), menyen kommer på neste Esc
      if (scope.data.hintKind === 'hammer' && scope.data.hintCancel) { const fn = scope.data.hintCancel; hint(null); try { fn(); } catch (err) { console.error(err); } return; }
      openSheet(true);
    };
    document.addEventListener('keydown', onEsc);
    scope.cleanups.push(() => document.removeEventListener('keydown', onEsc));
    $(scope, '[data-m=resume]').addEventListener('click', () => openSheet(false));
    // pass 7 (C1/B2): Restart av samme forsøk beholder en betalt buddy (gratis): {restart:true, buddy:{kind, paid:true}}
    $(scope, '[data-m=restart]').addEventListener('click', () => ask('You are in round {r}. Start over with a fresh board?', 'Restart level', () => {
      openSheet(false);
      // main med buddyRetry (B2) bestemmer selv: en ubrukt buddy blir med gratis, en brukt ikke
      const ab = !deps.buddyRetry && activeBuddy && activeBuddy.key === levelKeyOf(level) ? activeBuddy : null;
      start(level, { restart: true, ...(ab ? { buddy: { kind: ab.kind, paid: true, levelKey: ab.key } } : {}) });
    }));
    $(scope, '[data-m=map]')?.addEventListener('click', () => tryLeave(leave));
    $(scope, '[data-m=daily]')?.addEventListener('click', () => tryLeave(() => daily({ back: true })));
    $(scope, '[data-m=home]').addEventListener('click', () => tryLeave(() => home({ back: true })));
    // Ferdig/Angre reagerer på pointerup: Chrome lager ingen «click» når en annen finger allerede ligger på brettet
    const tapAct = (el, fn) => {
      let id = null, handled = 0;
      el.addEventListener('pointerdown', e => { id = e.pointerId; });
      el.addEventListener('pointerup', e => { if (id !== e.pointerId) return; id = null; if (el.disabled) return; handled = performance.now(); fn(); });
      el.addEventListener('pointercancel', () => { id = null; });
      el.addEventListener('pointerleave', () => { id = null; });
      el.addEventListener('click', () => { if (performance.now() - handled < 600 || el.disabled) return; fn(); });   // tastatur
    };
    tapAct($(scope, '[data-act=run]'), () => { if (!scope.data.busy) deps.onRun?.(); });
    tapAct($(scope, '[data-act=undo]'), () => { if (!scope.data.busy) deps.onUndo?.(); });
    for (const b of $$(scope, '.booster')) b.addEventListener('click', () => deps.onBooster?.(b.dataset.b));
    $(scope, '[data-act=hint]').addEventListener('click', () => useHint(scope));
    { // rundeoppsummeringen: enhver berøring fjerner den – og går videre til brettet (stripen tar ikke imot pekeren)
      const off = e => { if (scope.data.sumOn && !e.target.closest('.sheet')) roundSummary(null); };
      scope.el.addEventListener('pointerdown', off, true);
    }
    $(scope, '.hint-x').addEventListener('click', e => {
      e.stopPropagation();
      const fn = scope.data.hintCancel; hint(null);
      try { fn?.(); } catch (err) { console.error(err); }
    });
    scope.cleanups.push(() => { clearTimeout(scope.data.hintTimer); clearTimeout(scope.data.sumTimer); if (gameScope === scope) gameScope = null; });
    paintBoosters();
    paintHintBtn();
    // tastatur: brettet (board.js gir det tabindex) får fokus når banen starter
    scope.data.boardFocus = () => scope.el.querySelector('.board-host [tabindex="0"]') || scope.el.querySelector('.board-host [tabindex]');
    later(scope, () => {
      const a = document.activeElement;
      if (a && a !== document.body && scope.el.contains(a) && a.closest('.board-host')) return;
      if (openSheets.length) return;
      try { scope.data.boardFocus()?.focus({ preventScroll: true }); } catch (e) {}
    }, 80);
    { // skip (Festparaden) og «trykk for å fortsette» med tastatur: Space/Enter/Esc
      const onKey = e => { if (gameScope === scope && scope.data.skipFn && !openSheets.length && [' ', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); scope.data.skipFn(); } };
      document.addEventListener('keydown', onKey, true);
      scope.cleanups.push(() => document.removeEventListener('keydown', onKey, true));
    }
    // kommentatoren hilser første gang banen spilles i økta (ikke i opplæringen)
    if (!level.tutorial && !level.daily && !level.rehearsal && !greeted.has(level.id ?? `t${level.tour}`) && !(data.levels?.[level.id]?.stars | 0)) {
      greeted.add(level.id ?? `t${level.tour}`);
      fxLater(scope, () => comment(commentLine('start', (level.id | 0) + (level.tour | 0)), 'info'), 1100);
    }
    announce(`${lvTitle(level)}: ${level.name}. ${(state?.goals || level.goals || []).map(g => goalText(g)).join('. ')}. ${level.rounds} rounds.`);
    if (state) updateHud(state, { instant: true });
    return { boardEl: $(scope, '.board-host'), hudEl: $(scope, '.hud'), el: scope.el };
  }

  // ── pass 8 (C1): hva er dette? – samme korte tekster på regelsiden og på kortet når man holder en figur ──
  const THING = {
    bearer: ['Lifter', '4 in a row makes him. Match him and his whole column clears.'],
    acrobat: ['Acrobat', 'A 2×2 square makes her. Match her and her whole row clears.'],
    conductor: ['Conductor', '5 in a row makes him. Match him and every hood of his colour comes along.'],
    circus: ['Circus', '5 in an L or a T makes it. Match it and everything around it clears.'],
    postman: ['Postman', 'A 2×2 square plus one in line makes him. Match him and he clears a 3×3 where you need it most.'],
    sleep: ['Sleeper', 'Can’t join a match. Match right next to them to wake them up.'],
    stubborn: ['Stubborn', 'Stays put the first time it is matched. The second time it comes along.'],
    crate: ['Crate', 'Locks its row and its column. Match right next to it to smash it.'],
    guard: ['Guard', 'Locks his row – columns still slide. Match right next to him to send him away.'],
    umbrella: ['Umbrella', 'The first match only pops the umbrella. The next one rescues the owner.'],
    home: ['Traveller', 'Can’t join a match. Bring them to the bottom row and they walk home.'],
    snowman: ['Snowman', 'Can’t join a match. Two matches right next to it melt it.'],
    pip: ['Pip the Mischief Kid', 'Swaps places after every round – the arrow shows where. Match right next to him twice to catch him.'],
    snow: ['Snowy square', 'Match on it to clear the snow. Deep snow needs two matches.'],
    paint: ['Chalk', 'A match chalks the squares it stands on.'],
    door: ['Doors', 'This line doesn’t wrap around: figures slide out the door and new ones come in.'],
    void: ['Holes', 'Rows and columns jump over a hole. Matches can’t cross it.'],
  };
  const THING_FLAG = ['crate', 'guard', 'snowman', 'pip', 'sleep', 'home', 'umbrella', 'stubborn'];
  const THING_TOK = { z: 'sleep', s: 'stubborn', k: 'crate', u: 'umbrella', g: 'guard', h: 'home', m: 'snowman', p: 'pip', P: 'postman' };
  const thingOf = t => { if (!t) return null; for (const f of THING_FLAG) if (t[f]) return f; return t.kind && t.kind !== 'normal' && THING[t.kind] ? t.kind : null; };
  const thingIcon = (k, i = 0) => {
    if (k === 'snow' || k === 'paint') return goalIcon({ type: k }, F);
    if (k === 'door') return '<svg data-ic="door" class="gi" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="1.6" fill="#c98b4b" stroke="#8a5a2b" stroke-width="1.6"/><rect x="8" y="5.5" width="8" height="5.5" rx="1" fill="#e2a865"/><circle cx="15.8" cy="13.6" r="1.4" fill="#ffc43d"/></svg>';
    if (k === 'void') return '<svg data-ic="void" class="gi" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3.4 3"/></svg>';
    const tile = { color: (i * 2 + 1) % 5, id: 11 + i, ...(THING_FLAG.includes(k) ? { [k]: k === 'snowman' ? 2 : true } : { kind: k }) };
    let g; try { g = F.tileSvg(tile, { face: 'happy' }, 0, { look: look() }); } catch (e) { g = F.fig(tile.color, { face: 'happy' }, tile.id, look()); }
    return `<svg viewBox="4 -14 92 114" aria-hidden="true">${g}</svg>`;
  };
  // alt som finnes på denne banen: utlegget, brettet nå, og det reglene kan lage
  function thingsOn(level, state) {
    const has = new Set();
    for (const row of Array.isArray(level?.layout) ? level.layout : []) for (const tok of String(row).trim().split(/\s+/)) {
      if (tok === '#') has.add('void'); if (/\*/.test(tok)) has.add('snow');
      const m = /^[0-9]?([a-zP])\**$/.exec(tok); if (m && THING_TOK[m[1]]) has.add(THING_TOK[m[1]]);
    }
    for (const row of state?.grid || []) for (const t of row || []) if (t) for (const f of THING_FLAG) if (t[f]) has.add(f);
    for (const g of level?.goals || []) if (THING[g.type]) has.add(g.type);
    if (level?.travellers) has.add('home');
    const D = level?.doors; if (D && [...(D.rows || []), ...(D.cols || [])].length) has.add('door');
    const sp = level?.noSpecials ? [] : ['bearer', 'acrobat', 'conductor', 'circus'].concat(levelHasPostman(level) ? ['postman'] : []).filter(k => !Array.isArray(level?.specials) || level.specials.includes(k));
    return { specials: sp, blocks: ['crate', 'guard', 'sleep', 'stubborn', 'umbrella', 'home', 'pip', 'snow', 'snowman', 'paint', 'door', 'void'].filter(k => has.has(k)) };
  }
  function rulesHtml(level, state) {
    const prog = localGoalProgressSafe(state), t = starTargets(level), now = starNow(level, state), th = thingsOn(level, state), mast = masteryFor(level), mH = masteryHave(level.id);
    const row = (k, i) => `<li>${thingIcon(k, i)}<span><b>${THING[k][0]}</b> ${THING[k][1]}</span></li>`;
    const tw = stopTwist(level), last = state?.rounds || level.rounds;
    const how = [`${state?.moves ?? level.moves} ${(state?.moves ?? level.moves) === 1 ? 'slide' : 'slides'} per round, up to ${level.maxLen} ${level.maxLen === 1 ? 'step' : 'steps'} each. Then tap Done and every match goes off.`];
    if (level.bank) how.push(`Unused slides are saved for later, up to ${level.bank}.`);
    if (level.noUndo) how.push('No Undo on this stop.');
    return `<ul class="goal-list">${prog.map(g => `<li class="${g.done ? 'got' : ''}">${goalIcon(g, F)}<span>${esc(goalText(g))}</span><b class="g8-have">${g.done ? ICON.check : `${fmt(Math.min(g.have, g.n))}/${fmt(g.n)}`}</b></li>`).join('')}</ul>
      ${t ? `<ul class="g8-stars" aria-label="How to earn stars">${[[3, t.three], [2, t.two], [1, last]].map(([n, by]) => `<li class="${now?.n === n ? 'now' : now && now.n < n ? 'gone' : ''}"><span class="g8-s" role="img" aria-label="${n} ${n === 1 ? 'star' : 'stars'}">${starSvg(true, 'tiny').repeat(n)}</span><b>by round ${by}</b></li>`).join('')}</ul>` : ''}
      <p class="g8-how">${how.map(esc).join(' ')}</p>
      ${tw ? `<p class="g8-how">${twistStopHtml(tw)}</p>` : ''}
      ${th.blocks.length ? `<h4>On this board</h4><ul class="g8-things">${th.blocks.map(row).join('')}</ul>` : ''}
      ${th.specials.length ? `<h4>Specials you can make</h4><ul class="g8-things">${th.specials.map(row).join('')}</ul>` : ''}
      ${mast.length ? `<h4>Medals</h4><ul class="mastery">${mast.map(m => `<li class="${mH.includes(m.id) ? 'got' : ''}">${medalSvg(mH.includes(m.id))}<span>${esc(m.text)}</span></li>`).join('')}</ul>` : ''}`;
  }
  // ui.inspect(tile, r, c, {x, y}, {title?, text?}) – lite kort over figuren man holder på; null skjuler. Neste berøring, Tilbake eller 5 s fjerner det.
  function inspect(tile, r, c, pos, extra = {}) {
    const scope = gameScope; if (!scope) return false;
    const d = scope.data;
    if (d.infoOff) { const f = d.infoOff; d.infoOff = null; f(); }
    if (!tile || cur !== scope || openSheets.length || d.busy) return false;
    const k = thingOf(tile), snow = d.lastState?.snow?.[r]?.[c] | 0;
    const rare = tile.rare ? rareById(tile.rare) : null;
    let title, text;
    if (k) [title, text] = THING[k];
    else if (rare) { title = rare.name; text = `${rare.title ? `${rare.title}. ` : ''}Rescue them and they join your album.`; }
    else {
      title = `${COLOR_NAME[tile.color] || ''} hood`.trim().replace(/^./, ch => ch.toUpperCase());
      const g = localGoalProgressSafe(d.lastState).find(x => x.type === 'rescue' && x.color === tile.color && !x.done);
      text = g ? `Three or more in a row is a match. You need ${fmt(g.n - g.have)} more.` : 'Three or more in a row is a match.';
    }
    if (extra?.title) title = String(extra.title);
    if (extra?.text) text = String(extra.text);
    const el = document.createElement('div'); el.className = 'g8-info'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<b>${esc(title)}</b><span>${esc(text)}${snow && k !== 'snow' ? ` <em>Snow here: ${snow === 1 ? 'one match' : `${snow} matches`} to clear.</em>` : ''}</span>`;
    scope.el.insertBefore(el, $(scope, '.skip-hint'));
    const fr = $(scope, '.frame').getBoundingClientRect(), cell = fr.width / Math.max(1, d.lastState?.N || level_N(d)), w = el.offsetWidth, h = el.offsetHeight;
    const x = pos?.x ?? fr.left + (c + .5) * cell, y = pos?.y ?? fr.top + (r + .5) * cell;
    el.style.left = `${Math.round(clamp(x - w / 2, 8, Math.max(8, innerWidth - w - 8)))}px`;
    const up = y - cell * .75 - h;
    el.style.top = `${Math.round(up >= 8 ? up : Math.min(innerHeight - h - 8, y + cell * .75))}px`;
    requestAnimationFrame(() => el.classList.add('on'));
    let offBack = null;
    const off = e => { if (e?.key === 'Escape') e.preventDefault(); /* Esc closes only the card, not also opens the menu */ d.infoOff = null; clearTimeout(timer); document.removeEventListener('pointerdown', off, true); document.removeEventListener('keydown', off, true); offBack?.(); el.classList.remove('on'); setTimeout(() => el.remove(), 180); };
    const timer = setTimeout(off, 5000);
    document.addEventListener('pointerdown', off, true); document.addEventListener('keydown', off, true);
    scope.cleanups.push(() => { if (d.infoOff === off) off(); });
    offBack = pushBackStep(scope, () => { offBack = null; off(); });
    d.infoOff = off;
    announce(`${title}. ${text}`); vibrate(8);
    return true;
  }
  const level_N = d => d.level?.N || 6;

  // Lite banner over toppen av brettet. hint(null) skjuler. opts: {cancel: fn} viser «Cancel», {ms} skjuler etter ms,
  // {point:'done'} viser en pil ned mot Ferdig-knappen. Returnerer en funksjon som skjuler akkurat dette hintet.
  function hint(text, opts = {}) {
    opts = opts || {};
    const scope = gameScope;
    if (!scope) { if (text) toast(String(text), opts.ms || 2600); return () => {}; }
    const d = scope.data, el = $(scope, '.hint'), arrow = $(scope, '.done-arrow'), x = $(scope, '.hint-x');
    clearTimeout(d.hintTimer);
    const token = (d.hintToken = (d.hintToken | 0) + 1);
    if (!text) {
      d.hintCancel = null; d.hintKind = null; d.hintText = null;
      scope.el.classList.remove('hint-up');
      el.classList.remove('on'); arrow.hidden = true; $(scope, '[data-act=run]').classList.remove('pointed');
      d.hintTimer = setTimeout(() => { if (d.hintToken === token) el.hidden = true; }, 220);
      return () => {};
    }
    opts = opts || {};
    const cancelFn = opts.cancel || opts.onCancel;                 // begge navn godtas
    d.hintCancel = typeof cancelFn === 'function' ? cancelFn : null;
    d.hintKind = opts.kind || null; d.hintText = String(text);
    el.querySelector('.hint-txt').innerHTML = hintHtml(String(text), opts.kind);
    el.classList.toggle('multi', /^\d+ slides: /.test(String(text)));
    x.hidden = !d.hintCancel;
    el.classList.toggle('has-x', !!d.hintCancel);
    const wasHidden = el.hidden;
    el.hidden = false;
    placeHint(scope, el);
    if (wasHidden) { void el.offsetWidth; }
    el.classList.add('on');
    if (wasHidden || !reduced()) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    const point = opts.point === 'done';
    if (point && d.tutMute && !d.tutDone) { d.tutDone = true; paintTut(scope, { round: 1, movesLeft: 0 }); }
    arrow.hidden = !point;
    $(scope, '[data-act=run]').classList.toggle('pointed', point);
    if (opts.ms > 0) d.hintTimer = setTimeout(() => { if (d.hintToken === token && gameScope === scope) hint(null); }, opts.ms);
    return () => { if (d.hintToken === token && gameScope === scope) hint(null); };
  }

  // pass 7 (C1): hint-tekster med form – flerskyvsplan («3 slides: walk a traveller home») får en liten skyv-teller,
  // «ivrige» siste («2 blues left – they’ll hop into any match next to them») får fet start og et hopp-ikon
  function hintHtml(text, kind) {
    let m = /^(\d+) slides: (.+)$/.exec(text);
    if (m && +m[1] >= 2 && +m[1] <= 9) {
      const n = +m[1];
      return `<span class="hp-steps" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i ? '' : 'now'}"></i>`).join('')}</span><span><b>${n} slides:</b> ${esc(m[2].replace(/^./, ch => ch.toUpperCase()))}</span>`;
    }
    m = /^(.+? left) – (.+)$/.exec(text);
    if (m && /hop/.test(m[2])) return `<span class="hp-hop" aria-hidden="true">⤴</span><span><b>${esc(m[1])}</b> – ${esc(m[2])}</span>`;
    return (t => { const m = /^(🎂|🍀|🎲) (.+)$/su.exec(t); return m ? `<span class="hp-ic"><svg data-ic="${{ '🎂': 'party', '🍀': 'clover', '🎲': 'twist' }[m[1]]}" viewBox="0 0 24 24" aria-hidden="true"><text x="1" y="19" font-size="18">${m[1]}</text></svg></span><span>${esc(m[2])}</span>` : esc(t); })(text);     // pass9 LOOK: rendered icon instead of an emoji (emoji stays as fallback)
  }
  // Banneret står i båndet over brettet når det er plass (da viker kommentatoren), ellers over toppen av brettet.
  function placeHint(scope, el) {
    const fr = $(scope, '.frame'), gb = $(scope, '.goalbar'), dk = $(scope, '.dock');
    let at = '';
    el.classList.remove('above', 'below', 'tight', 'at-dock', 'side', 'over');
    el.style.top = el.style.left = el.style.maxWidth = ''; el.onclick = null;
    if (fr && gb && dk) {
      const F = fr.getBoundingClientRect(), G = gb.getBoundingClientRect(), D = dk.getBoundingClientRect();
      const side = D.left >= F.right - 4;
      if (side) {
        // pass 6: liggende – banneret står i høyrekolonnen (under målene), ikke oppå brettet (og aldri utenfor skjermen)
        el.classList.add('side');
        el.style.maxWidth = `${Math.round(D.width)}px`;
        el.style.left = `${Math.round(D.left + D.width / 2 - F.left)}px`;
        const h = el.offsetHeight, room = D.top - G.bottom;
        const top = room >= h + 12 ? G.bottom + 8 : Math.max(6, D.top - h - 6);
        el.style.top = `${Math.round(top - F.top)}px`;
        scope.el.classList.add('hint-up');
        return;
      }
      const fit = () => { const h = el.offsetHeight; return F.top - G.bottom >= h + 8 ? 'above' : D.top - F.bottom >= h + 12 ? 'below' : ''; };
      at = fit();
      // pass 5: lange (3-linjers) hint på små skjermer – først tettere tekst, så over hjelpemiddel-raden
      if (!at) { el.classList.add('tight'); at = fit(); }
      if (!at) {
        const ctr = $(scope, '.controls')?.getBoundingClientRect(), h = el.offsetHeight;
        if (ctr && ctr.top - F.bottom >= h * .6 && !/\bboosters?\b/i.test(scope.data.hintText || '')) { /* forklaringen av hjelpemidlene dekker dem ikke */ el.classList.add('at-dock'); if (!scope.data.hintCancel) el.onclick = () => hint(null);   /* the boosters are hidden behind it: a tap brings them back */ el.style.top = `${Math.round(Math.max(F.height + 4, ctr.top - F.top - h - 6))}px`; at = ''; }
        else {
          // pass 6: over brettets øvre kant – men aldri inn i målraden (2-linjers bobler rørte målene)
          el.classList.add('over');
          el.style.top = `${Math.round(Math.max(h / 2, G.bottom + 6 + h / 2 - F.top))}px`;
        }
      }
    }
    if (at) el.classList.add(at);
    scope.el.classList.add('hint-up');                  // kommentatoren viker for hint-banneret
  }
  // ── hint-knappen (lyspære i HUD-en) ──
  // ui.hintButton({left, onHint}) viser den (null/{hidden:true} skjuler), ui.setHints(left) setter telleren.
  // Trykk: onHint() (den som ble gitt, ellers deps.onHint). Returnerer den false (eller et løfte som gir false),
  // brukes ingen hint; ellers trekker ui ett fra – med mindre main selv kalte setHints under kallet.
  function paintHintBtn() {
    const scope = gameScope; if (!scope) return;
    const d = scope.data, b = $(scope, '[data-act=hint]'); if (!b) return;
    const s = d.lastState, n = Math.max(0, d.hints | 0);
    b.hidden = !d.hintOn;
    b.querySelector('.hb-n').textContent = n;
    b.classList.toggle('empty', n <= 0);
    b.disabled = n <= 0 || !!d.busy || !!s?.over;
    b.setAttribute('aria-label', n > 0 ? `Hint – show a good slide (${n} left)` : 'No hints left');
    b.title = n > 0 ? `Hint (${n} left)` : 'No hints left';
  }
  function hintButton(o) {
    const scope = gameScope; if (!scope) return;
    const d = scope.data;
    if (o == null || o === false || o.hidden) d.hintOn = false;
    else {
      d.hintOn = true;
      if (o.left != null) d.hints = Math.max(0, o.left | 0);
      if (typeof o.onHint === 'function') d.onHint = o.onHint;
    }
    paintHintBtn();
  }
  function setHints(left) {
    const scope = gameScope; if (!scope) return;
    scope.data.hints = Math.max(0, left | 0); scope.data.hintsSet = true;
    paintHintBtn();
  }
  function useHint(scope) {
    const d = scope.data;
    if (d.busy || d.hints <= 0 || d.lastState?.over) return;
    const fn = d.onHint || deps.onHint;
    if (typeof fn !== 'function') return;
    roundSummary(null);
    d.hintsSet = false;
    let r;
    try { r = fn(); } catch (e) { console.error(e); return; }
    const settle = v => {
      if (gameScope !== scope) return;
      if (v !== false && !d.hintsSet) d.hints = Math.max(0, d.hints - 1);
      if (v !== false && hash(d.hints + 7, (d.lastState?.score | 0)) % 100 < 35) fxLater(scope, () => comment(commentLine('hint', d.hints), 'info'), 200);
      paintHintBtn();
      const b = $(scope, '[data-act=hint]');
      if (b && v !== false && !reduced()) { b.classList.remove('used'); void b.offsetWidth; b.classList.add('used'); }
    };
    if (r && typeof r.then === 'function') r.then(settle, e => console.error(e)); else settle(r);
  }

  // ── rundeoppsummering: en liten stripe over knapperaden i ~2,5 s ──
  // sum = engine.summarizeRound(...) = {matches, bestChain, squares, specials, combos, cascades, points, gains:[{type,color,n}]}
  // (+ valgfritt banked). Tar ikke imot pekeren; enhver berøring på skjermen fjerner den. roundSummary(null) skjuler.
  const GAIN_WORD = { rescue: (g, n) => g.color == null ? (n === 1 ? 'figure' : 'figures') : (n === 1 ? COLOR_NAME[g.color] : COLOR_PL[g.color]),
    paint: () => 'chalked', home: () => 'home', guard: (g, n) => n === 1 ? 'guard' : 'guards', wake: () => 'woken',
    crate: (g, n) => n === 1 ? 'crate' : 'crates', chain: (g, n) => n === 1 ? 'chain' : 'chains', square: (g, n) => n === 1 ? 'square' : 'squares',
    special: (g, n) => n === 1 ? 'special' : 'specials', snow: () => 'snow cleared', snowman: (g, n) => n === 1 ? 'snowman melted' : 'snowmen melted',
    pip: (g, n) => n === 1 ? 'Pip caught!' : 'Pips caught!', umbrella: (g, n) => n === 1 ? 'umbrella popped' : 'umbrellas popped' };
  function roundSummary(sum, opts = {}) {
    const scope = gameScope; if (!scope) return;
    const d = scope.data, el = $(scope, '.round-sum'); if (!el) return;
    clearTimeout(d.sumTimer);
    if (!sum) {
      if (!d.sumOn) return;
      d.sumOn = false; el.classList.remove('on');
      d.sumTimer = setTimeout(() => { if (!d.sumOn) el.hidden = true; }, 260);
      return;
    }
    if (d.lastState?.over && !opts.force) return;          // resultatskjermen dekker den uansett
    const n = k => Math.max(0, +sum[k] || 0);
    const gains = (Array.isArray(sum.gains) ? sum.gains : []).filter(g => g && g.type !== 'score' && (+g.n || 0) > 0);
    const has = t => gains.some(g => g.type === t);
    const hi = [];
    const pl = (k, one, many) => `${fmt(n(k))} ${n(k) === 1 ? one : many}`;
    if (n('matches')) hi.push(pl('matches', 'match', 'matches'));
    if (n('bestChain') >= 2) hi.push(`chain ×${n('bestChain')}`);
    if (n('squares') && !has('square')) hi.push(pl('squares', 'square', 'squares'));
    if (n('specials') && !has('special')) hi.push(pl('specials', 'special', 'specials'));
    if (n('cascades') >= 2) hi.push(`combo ×${n('cascades')}`);
    if (n('combos')) hi.push(n('combos') === 1 ? 'super combo!' : `${n('combos')} super combos!`);
    const banked = sum.banked != null ? n('banked') : (d.level?.bank && d.lastState ? Math.max(0, d.lastState.bank | 0) : 0);
    const pts = n('points');
    if (!hi.length && pts && !n('matches')) hi.push('No matches · bonus for unused slides');
    hi.splice(innerWidth < 440 ? 3 : 4);                 // smal skjerm: høyst tre, så stripen holder seg på to linjer
    const chips = gains.slice(0, 3).map(g => {
      const k = Math.round(+g.n), w = (GAIN_WORD[g.type] || (() => g.type))(g, k);
      return `<span class="rs-gain">${goalIcon(g, F)}<b>+${fmt(k)}</b><span>${esc(w)}</span></span>`;
    });
    if (banked) chips.push(`<span class="rs-gain rs-bank"><i class="rs-dot" aria-hidden="true"></i><b>+${banked}</b><span>${banked === 1 ? 'slide' : 'slides'} saved</span></span>`);
    const empty = !hi.length && !pts && !chips.length;
    el.classList.toggle('quiet', empty);
    el.innerHTML = empty
      ? '<p class="rs-line"><span class="rs-quiet">No matches this round</span></p>'
      : `${hi.length || pts ? `<p class="rs-line"><span class="rs-hi">${hi.map((h, i) => `${i ? ' <i class="rs-sep" aria-hidden="true">·</i> ' : ''}<span>${esc(h)}</span>`).join('')}</span>${pts ? `<b class="rs-pts">+${fmt(pts)}</b>` : ''}</p>` : ''}
         ${chips.length ? `<p class="rs-gains">${chips.join('')}</p>` : ''}`;
    const wasOff = el.hidden;
    el.hidden = false;
    placeSummary(scope, el);
    if (wasOff) void el.offsetWidth;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    d.sumOn = true;
    if (!opts.noComment) { try { autoComment(sum, d.lastState); } catch (e) { console.error(e); } }
    const ms = opts.ms ?? (empty ? 1800 : 2600);
    d.sumTimer = setTimeout(() => { if (gameScope === scope) roundSummary(null); }, ms);
  }

  // Plassering: aldri oppå brettet. 1) i luften mellom brettet og knappene, 2) mellom målene og brettet,
  // 3) i sidekolonnen (bred desktop), ellers 4) oppå knapperaden (stripen tar ikke imot pekeren; enhver berøring fjerner den).
  function placeSummary(scope, el) {
    const fr = $(scope, '.frame'), dock = $(scope, '.dock'), gb = $(scope, '.goalbar');
    const st = el.style;
    st.top = st.bottom = st.left = st.maxWidth = ''; el.dataset.at = '';
    if (!fr || !dock) return;
    const F = fr.getBoundingClientRect(), D = dock.getBoundingClientRect(), G = gb ? gb.getBoundingClientRect() : { bottom: F.top };
    const W = scope.el.getBoundingClientRect();
    const side = D.left >= F.right - 4;                                   // knappene står til høyre for brettet
    const colL = side ? D.left : W.left + 10, colR = side ? D.right : W.right - 10;
    st.maxWidth = Math.max(200, Math.min(560, colR - colL)) + 'px';
    const h = el.offsetHeight || 60, pad = 6;
    const put = (top, at, cx = (colL + colR) / 2) => { st.left = cx + 'px'; st.top = Math.round(top) + 'px'; st.bottom = 'auto'; el.dataset.at = at; };
    if (side) {
      const gap0 = G.bottom, gap1 = D.top;                               // sidekolonnen: mellom målene og knappene
      if (gap1 - gap0 >= h + pad * 2) return put(gap1 - h - 12, 'side');
      return put(Math.max(8, D.top + (D.height - h) / 2), 'dock');
    }
    const laneBusy = !!scope.el.querySelector('.hint.on.below');          // hint-banneret står allerede i fila
    if (!laneBusy && D.top - F.bottom >= h - 8) return put(     /* pass9 LOOK: a few px over the rim beats half a row of figures */ F.bottom + (D.top - F.bottom - h) / 2, 'below');
    if (F.top - G.bottom >= h + pad * 2) return put(G.bottom + (F.top - G.bottom - h) / 2, 'above');
    // pass 6: ellers flyter kortet over brettets nedre kant (ingen fast fil som stjeler brettstørrelse); enhver berøring fjerner det
    put(Math.max(F.top + 4, Math.min(F.bottom - h * .55, D.top - h - 6)), 'over');
  }

  // pass 8 (C1): små effekter startes på nytt med element.animate – ikke «fjern klasse, les offsetWidth, legg til» (tvungen layout, perf)
  const POP_KF = [{ transform: 'none' }, { transform: 'scale(1.07)', offset: .35 }, { transform: 'none' }];
  function zap(el, kf, ms) {
    if (!el || !el.animate || reduced()) return;
    try { el._zap?.cancel(); el._zap = el.animate(kf, { duration: ms, easing: 'cubic-bezier(.3,1.55,.5,1)' }); } catch (e) {}
  }
  // stjernemålene: siste runde å vinne i for 3 og 2 stjerner – null når banen ikke har rundestjerner (S.starTargets er fasiten)
  function starTargets(level) {
    if (!level || level.daily || level.encore) return null;
    try { if (fnS('starTargets')) { const t = S.starTargets(level); return t && t.three > 0 && t.two > 0 ? { three: t.three | 0, two: t.two | 0 } : null; } } catch (e) {}
    try { if (typeof LV.starTargets === 'function') { const t = LV.starTargets(level); return t && t.three > 0 ? { three: t.three | 0, two: t.two | 0 } : null; } } catch (e) {}
    const r = level.starRounds; return Array.isArray(r) && r[1] > 0 ? { three: r[1] | 0, two: r[0] | 0 } : null;
  }
  // hva en seier i denne runden gir: {n: stjerner, by: siste runde for det}
  function starNow(level, state) {
    const t = starTargets(level); if (!t || !state) return null;
    const r = Math.min(state.round | 0, state.rounds | 0);
    return !state.extraRounds && r <= t.three ? { n: 3, by: t.three } : !state.extraRounds && r <= t.two ? { n: 2, by: t.two } : { n: 1, by: state.rounds | 0 };
  }
  function paintTarget(scope, state) {
    const el = $(scope, '[data-h=tgt]'), box = $(scope, '.g8-round'), lv = scope.data.level; if (!el || !box) return;
    const now = lv?.id === 1 && !lv.tour ? null : starNow(lv, state);        // aller første bane: bare runden
    const r = `Round ${Math.min(state.round, state.rounds)} of ${state.rounds}`;
    if (!now) { el.hidden = true; box.classList.remove('has-tgt'); box.setAttribute('aria-label', `${r}. How this level works`); return; }
    if (state.won && !el.hidden) return;                                      // vunnet: la det stå
    const key = `${now.n}:${now.by}`;
    if (el.dataset.key !== key) { el.dataset.key = key; el.innerHTML = `${starSvg(true, 'tiny').repeat(now.n)}<span>by ${now.by}</span>`; }
    el.hidden = false; box.classList.add('has-tgt');
    box.setAttribute('aria-label', `${r}. Win by round ${now.by} for ${now.n} ${now.n === 1 ? 'star' : 'stars'}. How this level works`);
    box.title = `Win by round ${now.by} for ${now.n} ${now.n === 1 ? 'star' : 'stars'}`;
  }
  function updateHud(state, opts = {}) {
    const scope = gameScope; if (!scope || !state) return;
    const d = scope.data;
    const wasBusy = !!d.busy;            // pass 6: siste kall i runden har busy:false – «+N» skal fortsatt være hele runden
    if (opts.busy != null) { if (opts.busy && !d.busy) d.roundBase = d.scoreTarget ?? (state.score | 0); d.busy = !!opts.busy; }
    $(scope, '[data-h=round]').textContent = `${Math.min(state.won && state.wonRound || state.round, state.rounds)}/${state.rounds}`;      // won: stay on the winning round
    paintTarget(scope, state);
    // poeng teller opp
    const target = state.score | 0, el = $(scope, '[data-h=score]');
    if (!el) { /* ingen poengvisning */ }
    else if (opts.instant || reduced()) { d.shownScore = target; el.textContent = fmt(target); }
    else if (target !== d.shownScore) {
      // telleren ruller opp (rask start, myk landing) og et lite «+N» stiger opp fra tallet
      const from = d.shownScore, t0 = performance.now(), diff = target - from, dur = clamp(380 + Math.abs(diff) * .45, 420, 1000);
      d.scoreAnim?.(); zap(el, [{ transform: 'none' }, { transform: 'scale(1.16)', offset: .3 }, { transform: 'none' }], 400);
      // «+N» = hele rundens poeng så langt (fra rundestart), ikke differansen mot et tall som fortsatt ruller
      const gain = (d.busy || wasBusy) && d.roundBase != null ? target - d.roundBase : diff;
      if (diff > 0 && gain > 0) scoreDelta(scope, el, gain);
      let lastTxt = '';
      d.scoreAnim = anim(now => {
        const k = easeOut((now - t0) / dur);
        d.shownScore = Math.round(lerp(from, target, k));
        const txt = fmt(d.shownScore); if (txt !== lastTxt) { lastTxt = txt; el.textContent = txt; }
        if (k >= 1) { d.shownScore = target; el.classList.remove('rolling'); return false; }
      }, scope);
      el.classList.add('rolling');
    }
    d.scoreTarget = target;
    // skyv-prikker
    const dots = $(scope, '[data-h=dots]');
    // spare-skyv (level.bank): de sparte skyvene ligger i movesLeft ved rundestart og vises som grønne ekstra-prikker
    const banked = d.level?.bank ? Math.max(0, state.bank | 0) : 0;
    const totM = Math.max((state.moves | 0) + (state.extraMoves | 0) + banked, state.over ? 0 : (state.movesLeft | 0) + (state.undoStack || []).filter(u => u && u.shift).length);   // bare skyv, ikke hammer/bland (bugs 5)
    const left = state.over ? 0 : clamp(state.movesLeft | 0, 0, totM);     // etter siste runde: ingen «nye» skyv
    dots.classList.toggle('many', totM >= 5); dots.classList.toggle('lots', totM >= 7);
    if (dots.children.length !== totM) dots.innerHTML = Array.from({ length: totM }, (_, i) => i >= state.moves ? '<i class="extra"></i>' : '<i></i>').join('');
    [...dots.children].forEach((x, i) => {
      const used = i >= left, was = x.classList.contains('used');
      x.classList.toggle('used', used);
      if (used && !was && !opts.instant && !reduced()) { zap(x, [{ transform: 'scale(1.35)' }, { transform: 'none' }], 420); }
    });
    const lt = $(scope, '[data-h=left]');
    if (lt) { lt.textContent = `${left} left`; lt.classList.toggle('zero', left === 0); }
    dots.setAttribute('aria-label', `${left} of ${totM} ${totM === 1 ? 'slide' : 'slides'} left${banked ? `, ${banked} from the bank` : ''}`);
    const bn = $(scope, '[data-h=bank]');
    if (bn) { bn.hidden = !banked || !!state.over; bn.textContent = `+${banked} banked`; }
    // mål
    let prog = [];
    try { prog = deps.engine?.goalProgress ? deps.engine.goalProgress(state) : localGoalProgress(state); } catch (e) { prog = localGoalProgress(state); }
    d.goalT = d.goalT || []; d.goalShown = d.goalShown || []; d.fly = d.fly || [];
    prog.forEach((g, i) => {
      const li = $(scope, `[data-goal="${i}"]`); if (!li) return;
      const have = Math.min(g.have, g.n);
      if (d.goalT[i]?.n !== g.n) { const of = li.querySelector('[data-of]'); if (of) of.textContent = `/${fmt(g.n)}${g.type === 'score' ? ' pts' : ''}`; li.title = goalText(g); }
      d.goalT[i] = { have, n: g.n, done: !!g.done, type: g.type };
      // figurer som flyr opp til målet: tallet og streken teller opp når de lander (se rescueFly)
      if (opts.instant || !(d.fly[i] > 0)) paintGoal(scope, i, have, opts.instant);
    });
    setBusy(d.busy, state);
    if (d.tutMute && !d.busy) paintTut(scope, state);
  }
  // «+450» ved poengtallet: i HUD-boksen byttes «Score»-etiketten ut med «+N» mens runden teller (ingen overlapp med
  // målbrikkene); på en poengmål-brikke står den inne i brikken. n er rundens poeng så langt (erstatter, summeres ikke).
  function scoreDelta(scope, el, n) {
    if (reduced()) return;
    const host = el.closest('.hud-stat, .goal'); if (!host) return;
    const d = scope.data;
    let p = host.querySelector('.score-delta');
    if (!p) { p = document.createElement('span'); p.className = 'score-delta'; p.setAttribute('aria-hidden', 'true'); host.appendChild(p); }
    p.textContent = `+${fmt(n)}`;
    host.classList.add('has-delta');
    if (!p.classList.contains('on')) { p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); }
    clearTimeout(p._t); p._t = setTimeout(() => { if (d.busy) { p._t = setTimeout(() => { host.classList.remove('has-delta'); p.classList.remove('on'); }, 1600); return; }
      host.classList.remove('has-delta'); p.classList.remove('on'); }, 1600);
  }
  // board.js: ikoner som flyr til HUD-en lander på målbrikken (goalTarget), og brikken spretter + tallet tikker (goalPulse)
  function goalTarget(i) {
    const scope = gameScope; if (!scope) return null;
    const li = $(scope, `[data-goal="${i | 0}"]`);
    return li ? (li.querySelector('.gi') || li) : null;
  }
  function goalPulse(i) {
    const scope = gameScope; if (!scope || reduced()) return;
    const li = $(scope, `[data-goal="${i | 0}"]`); if (!li) return;
    zap(li, POP_KF, 320);
    zap(li.querySelector('[data-have]'), [{ transform: 'none' }, { transform: 'translateY(-3px) scale(1.22)', offset: .4 }, { transform: 'none' }], 340);
  }
  // skriv ett mål (tall, strek, ferdig-hake) – og la ikonet juble når målet nås
  function paintGoal(scope, i, have, instant) {
    const d = scope.data, li = $(scope, `[data-goal="${i}"]`), g = d.goalT[i]; if (!li || !g) return;
    d.goalShown[i] = have;
    if (!(g.type === 'score' && d.scoreGoal)) li.querySelector('[data-have]').textContent = fmt(have);
    li.querySelector('.goal-bar i').style.transform = `scaleX(${clamp(have / g.n, 0, 1)})`;
    const done = g.done && have >= Math.min(g.have, g.n);
    if (done && !d.goalsDone.has(i)) {
      d.goalsDone.add(i); li.classList.add('done');
      if (!instant) {
        if (typeof A.goalDone === 'function') snd('goalDone', i); else snd('clasp');
        vibrate(20); goalCheer(scope, li, d.level.goals[i]);
        li.classList.remove('celebrate'); void li.offsetWidth; li.classList.add('celebrate');
        later(scope, () => li.classList.remove('celebrate'), 1400);
        const left = (d.goalT || []).filter((x, j) => x && !x.done && j !== i).length;
        announce(`Goal done: ${goalText(d.goalT[i]?.n != null ? { ...d.level.goals[i], n: d.goalT[i].n } : d.level.goals[i])}.${left ? ` ${left} to go.` : ''}`);
      }
    }
    if (!g.done && d.goalsDone.has(i)) { d.goalsDone.delete(i); li.classList.remove('done'); }
  }
  // målikonet jubler: redde-figuren hopper med armene i været, andre ikoner gjør et lite hopp
  function goalCheer(scope, li, goal) {
    if (reduced()) return;
    const gi = li.querySelector('.gi'); if (!gi) return;
    const fig = goal && goal.type === 'rescue' && gi.classList.contains('gi-fig');
    if (fig) { gi.dataset.rest = gi.dataset.rest || gi.innerHTML; gi.innerHTML = F.fig(goal.color ?? 0, { face: 'open', LH: [30, 12], RH: [70, 12], straight: true, shadow: false }, 3, {}); }
    gi.classList.remove('cheer'); void gi.getBoundingClientRect(); gi.classList.add('cheer');
    later(scope, () => {
      gi.classList.remove('cheer');
      if (fig && gi.dataset.rest) gi.innerHTML = F.fig(goal.color ?? 0, { face: 'happy', shadow: false, thumb: 'R' }, 3, {});
    }, 1500);
  }
  // Reddede figurer flyr i en bue opp til målet sitt (redde-mål med samme farge eller alle farger).
  // pts: [{x, y, color}] i skjermkoordinater (midten av figuren på brettet). delay: ms før de letter.
  function rescueFly(pts, delay = 0) {
    const scope = gameScope; if (!scope || reduced() || !pts || !pts.length) return;
    const d = scope.data, goals = d.level?.goals || [];
    d.fly = d.fly || []; d.goalT = d.goalT || []; d.goalShown = d.goalShown || [];
    // laget ligger FØR arkene i DOM-en (og under dem i z-index), så pausemenyen alltid dekker flyverne
    const layer = scope.el.querySelector('.fly-layer') || (() => { const l = document.createElement('div'); l.className = 'fly-layer'; l.setAttribute('aria-hidden', 'true');
      scope.el.insertBefore(l, scope.el.querySelector('.sheet')); return l; })();
    const byGoal = new Map();
    for (const p of pts) {
      const gi = goals.findIndex(g => g.type === 'rescue' && (g.color == null || g.color === p.color));
      if (gi < 0 || d.goalsDone.has(gi)) continue;
      if (!byGoal.has(gi)) byGoal.set(gi, []);
      byGoal.get(gi).push(p);
    }
    for (const [gi, list] of byGoal) {
      const li = $(scope, `[data-goal="${gi}"]`), icon = li && li.querySelector('.gi'); if (!icon) continue;
      const use = list.slice(0, 5);                       // høyst fem per gruppe: tydelig, ikke rotete
      d.fly[gi] = (d.fly[gi] | 0) + use.length;
      use.forEach((p, k) => {
        fxLater(scope, () => {
          const r = icon.getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2;
          const el = document.createElement('div'); el.className = 'flyer';
          el.innerHTML = `<svg viewBox="24 -4 52 102">${F.fig(p.color, { face: 'open', LH: [30, 10], RH: [70, 10], straight: true, shadow: false }, 5 + k, look())}</svg>`;
          el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
          layer.appendChild(el);
          const dx = tx - p.x, dy = ty - p.y, up = Math.min(-40, dy * .35) - 30, side = (k % 2 ? 1 : -1) * 18;
          const dur = 620 + Math.min(260, Math.hypot(dx, dy) * .35);
          const kf = [];
          for (let j = 0; j <= 10; j++) {
            const u = j / 10, e = u * u * (3 - 2 * u);
            const x = dx * e + side * Math.sin(Math.PI * u), y = dy * e + up * Math.sin(Math.PI * u) * (1 - u * .4);
            const sc = j === 0 ? .6 : 1 - .45 * e, rot = Math.sin(u * Math.PI * 2) * 10 * (k % 2 ? 1 : -1);
            kf.push({ transform: `translate(-50%,-60%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`, opacity: j === 0 ? 0 : j >= 9 ? .2 + .8 * (10 - j) : 1, offset: u });
          }
          const a = el.animate(kf, { duration: dur, easing: 'linear', fill: 'forwards' });
          d.fxAnims.add(a);
          if (d.fxPausedBy.size) a.pause();
          const land = () => {
            el.remove(); d.fxAnims.delete(a);
            const left = d.fly[gi] = Math.max(0, (d.fly[gi] | 0) - 1), g = d.goalT[gi];
            if (!g) return;
            const shown = d.goalShown[gi] | 0;
            const next = left ? Math.min(g.have, shown + Math.max(1, Math.round((g.have - shown) / (left + 1)))) : g.have;
            paintGoal(scope, gi, next, false);
            zap(li, POP_KF, 320);
            if (!left) snd('pop');
          };
          a.onfinish = land; a.oncancel = () => { el.remove(); d.fxAnims.delete(a); };
          scope.cleanups.push(() => { try { a.cancel(); } catch (e) {} });
        }, delay + k * 70);
      });
    }
  }

  function setBusy(b, state) {
    const scope = gameScope; if (!scope) return;
    if (b && !scope.data.busy) scope.data.roundBase = scope.data.scoreTarget ?? (state?.score | 0);
    scope.data.busy = !!b; if (state) scope.data.lastState = state;
    const s = state || scope.data.lastState;
    const run = $(scope, '[data-act=run]'), und = $(scope, '[data-act=undo]');
    // tastatur: knappen som blir deaktivert, mister fokus – husk den og gi fokus tilbake når runden er spilt av
    const act = document.activeElement;
    if (b && (act === run || act === und)) scope.data.lostFocus = act;
    run.disabled = !!b || !!s?.over;
    // pass 7 (C1): turnévrien «no Undo but +1 slide» (A: level.noUndo / engine.canUndo) – knappen sier det
    const noUndo = !!(s?.level?.noUndo || scope.data.level?.noUndo);
    let canU = !!(s?.undoStack?.length);
    if (!noUndo && s && typeof deps.engine?.canUndo === 'function') { try { canU = !!deps.engine.canUndo(s); } catch (e) {} }
    und.disabled = !!b || !!s?.over || noUndo || !canU;
    if (noUndo && !und.dataset.noUndo) { und.dataset.noUndo = '1'; und.innerHTML = ICON.noUndo; und.setAttribute('aria-label', 'No Undo on this stop'); und.classList.add('no-undo'); und.title = 'No Undo on this stop – you got an extra slide instead'; }
    if (!b && scope.data.lostFocus && !s?.over && !openSheets.length) {
      const a = document.activeElement;
      if (!a || a === document.body) {
        const t = scope.data.lostFocus.disabled ? (scope.data.boardFocus?.() || run) : scope.data.lostFocus;
        try { t.focus({ preventScroll: true }); } catch (e) {}
      }
      scope.data.lostFocus = null;
    }
    scope.el.classList.toggle('busy', !!b);
    paintBoosters();
    paintHintBtn();
  }
  function paintBoosters() {
    const scope = gameScope; if (!scope) return;
    const s = scope.data.lastState, busy = !!scope.data.busy;
    for (const b of $$(scope, '.booster')) {
      const k = b.dataset.b, n = bcount(k);
      b.querySelector('.b-n').textContent = n;
      const can = n > 0 && !busy && !s?.over && (k !== 'plus' || ((s?.extraMoves | 0) < 3));
      b.disabled = !can && !b.classList.contains('active');
      b.classList.toggle('empty', n <= 0);
      b.setAttribute('aria-label', `${BOOST[k].name}: ${BOOST[k].desc || ''} (${n} left)`);
    }
  }
  function boosterCount(k) { return bcount(k); }
  function spendBooster(k) {
    const ok = S.useBooster ? S.useBooster(data, k) : false;
    if (ok) persist();
    paintBoosters();
    return ok;
  }
  function setBoosterActive(k, on) {
    const scope = gameScope; if (!scope) return;
    for (const b of $$(scope, '.booster')) b.classList.toggle('active', !!on && b.dataset.b === k);
    scope.el.classList.toggle('picking', !!on);
    if (k === 'hammer' && on) hint('Tap a figure to remove it', { kind: 'hammer', cancel: () => { try { deps.onBooster?.('hammer'); } catch (e) { console.error(e); } } });
    else if (scope.data.hintKind === 'hammer') hint(null);
    paintBoosters();
  }
  // hvilke hjelpemidler spilleren har, det naturligste først (extra: «+1 Round» først når det er en runde som skal betales)
  const ownedKinds = round => BKINDS.filter(k => bcount(k) > 0).sort((a, b) => (round ? (b === 'round') - (a === 'round') : (a === 'round') - (b === 'round')) || bcount(b) - bcount(a));
  // main spør først: kan (og bør) vi tilby en runde til?
  const canContinue = state => !state?.level?.daily && !gameScope?.data?.level?.daily && ownedKinds(true).length > 0 && continueReachable(state);
  // -> Promise<false | hjelpemiddel-slag>: «+1 Round» betaler; har man ingen, velger spilleren selv hvilket som betaler
  function offerContinue(state) {
    const scope = gameScope, own = ownedKinds(true); if (!scope || !own.length) return Promise.resolve(false);
    const sh = $(scope, '.cont-sheet'); if (!sh) return Promise.resolve(false);
    if (!continueReachable(state)) return Promise.resolve(false);      // ærlig: bare når én runde til faktisk kan holde
    const miss = missingList(state);
    $(scope, '.cont-text').innerHTML = miss.length ? `Still missing <b>${esc(joinAnd(miss))}</b>.` : 'So close!';
    let pay = own[0];
    const payBox = $(scope, '.g8-pay'), many = pay !== 'round' && own.length > 1;
    const paintPay = () => {
      const c = $(scope, '.cont-cost'); c.innerHTML = `−1 ${ICON[pay] || ''}`; c.setAttribute('aria-label', `costs one ${BOOST[pay]?.name || pay}`);
      $(scope, '.cont-have').textContent = many ? `${state.moves} more ${state.moves === 1 ? 'slide' : 'slides'}. Choose what to pay with:` : `${state.moves} more ${state.moves === 1 ? 'slide' : 'slides'} for one ${BOOST[pay]?.name || pay} – you have ${bcount(pay)}.`;
      payBox.hidden = !many;
      payBox.innerHTML = many ? own.map(k => `<button class="g8-payb" type="button" data-pay="${k}" aria-pressed="${k === pay}" aria-label="${esc(BOOST[k]?.name || k)}, you have ${bcount(k)}">${ICON[k] || ''}<span>${esc(BOOST[k]?.name || k)}</span><small>${bcount(k)}</small></button>`).join('') : '';
    };
    payBox.onclick = e => { const b = e.target.closest('[data-pay]'); if (!b) return; pay = b.dataset.pay; paintPay(); payBox.querySelector(`[data-pay="${pay}"]`)?.focus({ preventScroll: true }); };
    paintPay();
    return new Promise(res => {
      let settled = false;
      const ctl = scope.data.contCtl || (scope.data.contCtl = sheetCtl(scope, sh, { initial: '[data-c=yes]', onOpen: () => { fxPause(scope, 'cont', true); scope.el.classList.add('cont-open'); },
        onClose: () => { fxPause(scope, 'cont', false); scope.el.classList.remove('cont-open'); scope.data.contCtl?.onDone?.(false); } }));
      const done = v => { if (settled) return; settled = true; ctl.onDone = null; ctl.close(); res(v); };
      ctl.onDone = done;
      ctl.back = () => done(false);
      $(scope, '[data-c=yes]').onclick = () => done(pay);
      $(scope, '[data-c=no]').onclick = () => done(false);
      ctl.open();
      announce(`Out of rounds. ${$(scope, '.cont-text').textContent} Extra round for one ${BOOST[pay]?.name || pay}?`);
    });
  }
  // Kan én ekstra runde realistisk nå målene? Hvert mål som mangler må være minst halvveis (og ikke mangle mer enn
  // det en god runde gir – grovt: ≤ 50 % av målet). Uten framdriftsdata: tilbys som før.
  function continueReachable(state) {
    // pass 5: motorens goalFraction (snitt av målene) – tilbys når minst halvparten er gjort, og ingen mål står nesten stille
    if (typeof deps.engine?.goalFraction === 'function') {
      try {
        const fr = deps.engine.goalFraction(state);
        if (Number.isFinite(fr)) {
          if (fr < .5) return false;
          const pr = localGoalProgress(state);
          return !Array.isArray(pr) || pr.filter(g => !g.done).every(g => g.n > 0 && (g.have || 0) / g.n >= .34);
        }
      } catch (e) {}
    }
    let prog;
    try { prog = localGoalProgress(state); } catch (e) { return true; }
    if (!Array.isArray(prog) || !prog.length) return true;
    return prog.filter(g => !g.done).every(g => g.n > 0 && (g.have || 0) / g.n >= .5);
  }
  function showSkip(on, onSkip) {
    const scope = gameScope; if (!scope) return;
    const el = $(scope, '.skip-hint');
    if (scope.data.skipOff) { scope.data.skipOff(); scope.data.skipOff = null; }
    el.hidden = !on;
    scope.el.classList.toggle('skippable', !!on);
    scope.data.skipFn = null;
    if (on) el.textContent = hoverish() ? 'Click or press Space to skip' : 'Tap anywhere to skip';
    if (on && onSkip) {
      const h = e => { if (e.target.closest('.sheet') || e.target.closest('[data-act=menu]')) return; onSkip(); };
      scope.el.addEventListener('pointerdown', h);
      scope.data.skipFn = () => { try { onSkip(); } catch (e) { console.error(e); } };
      scope.data.skipOff = () => { scope.el.removeEventListener('pointerdown', h); scope.data.skipFn = null; };
    }
  }
  // målene: alltid motorens egen telling (én kilde)
  function localGoalProgress(state) {
    if (typeof deps.engine?.goalProgress === 'function') return deps.engine.goalProgress(state);
    return (state?.goals || state?.level?.goals || []).map(g => ({ ...g, have: 0, done: false }));
  }

  // ── pass 5 wave 2: bursdag på brettet (B kaller ui.birthday({name, levelId}) når bursdagsbarnet reddes) ──
  // Én gang per spill: lagrer via store.recordBirthday (+1 hjelpemiddel), viser et lite «Happy birthday»-banner
  // over brettet, og resultatet tar med bursdagsbarnet i byens navneliste (recordRoster).
  const gameBirthday = new WeakMap();          // state -> {name, color, reward}
  function birthday(o = {}) {
    if (!o || typeof o.name !== 'string' || !o.name) return null;
    const st = gameState, lvl = gameScope?.data?.level || null;
    if (st && gameBirthday.has(st)) return gameBirthday.get(st).reward;
    let reward = null;
    try {
      if (fnS('recordBirthday')) {
        reward = S.recordBirthday(data, { name: o.name, levelId: o.levelId ?? lvl?.id ?? null, levelName: lvl?.name || '', ...(o.key != null ? { key: o.key } : {}) });
        persist();
      }
    } catch (e) { console.error(e); }
    if (st) {
      const bd = { name: o.name, color: Number.isInteger(o.color) ? o.color : undefined, reward }, sn = recorded.get(st);
      gameBirthday.set(st, bd);
      if (sn && !sn.bday) {                       // spillet er alt lagret: bursdagsbarnet flytter inn nå
        sn.bday = bd;
        if (!lvl?.daily && fnS('recordRoster')) {
          try { sn.rosterNew = [...(S.recordRoster(data, { levelId: lvl?.id, levelName: lvl?.name || '', byColor: [], rares: [], seed: `${lvl?.seed ?? lvl?.id}:${st.attempt | 0}:b`, hood: data.hood,
            birthday: { name: bd.name, ...(Number.isInteger(bd.color) ? { color: bd.color } : {}) } }) || []), ...sn.rosterNew]; } catch (e) { console.error(e); }
        }
        persist();
      }
    }
    paintBoosters();
    const bk = reward?.booster ? (BOOST[reward.booster]?.name || reward.booster) : '';
    const scope = gameScope;
    if (scope && cur === scope) {
      const host = $(scope, '.board-area');
      let el = $(scope, '.bday-pop');
      if (!el && host) { el = document.createElement('div'); el.className = 'bday-pop'; el.setAttribute('aria-hidden', 'true'); host.appendChild(el); }
      if (el) {
        el.innerHTML = `${PARTY_SVG}<span><b>Happy birthday, ${esc(o.name)}!</b>${bk ? `<small>Birthday gift: +1 ${esc(bk)}</small>` : ''}</span>`;
        const band = $(scope, '.band');
        el.classList.toggle('in-band', !!band && band.clientHeight >= 44);
        el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
        if (scope.data.bdayT) { scope.data.fxTimers?.delete(scope.data.bdayT); clearTimeout(scope.data.bdayT.id); }
        scope.data.bdayT = fxLater(scope, () => el.classList.remove('on'), 3600);
      }
    } else if (!scope) toast(`Happy birthday, ${o.name}!${bk ? ` +1 ${bk}` : ''}`, 3000);
    announce(`Happy birthday, ${o.name}!${bk ? ` Birthday gift: one ${bk}.` : ''}`);
    return reward;
  }

  // ═══════════════════════════════════════════ RESULTAT ═══════════════════════════════════════════
  const recorded = new WeakMap();              // state -> øyeblikksbildet fra record()
  // stjernereglene (3 korte setninger) fra motoren, hvis den har dem
  function starRules(level) {
    try {
      const r = deps.engine?.starRules?.(level);
      if (Array.isArray(r) && r.length === 3 && r.every(x => typeof x === 'string' && x)) return r;
    } catch (e) {}
    return null;
  }
  function computeStars(level, state) {
    try { if (deps.engine?.starsFor) return deps.engine.starsFor(state); } catch (e) {}
    const won = !!state.won;
    if (!won) return 0;
    const s = level.stars || [0, 0, 0];
    return Math.max(1, s.filter(x => state.score >= x).length);
  }
  // pass 8 (C1): all lagring av et ferdig spill skjer her, nøyaktig én gang per state. main kaller ui.record(level, state) i det
  // øyeblikket utfallet er endelig (etter resolveRound, og etter engine.finale når det blir parade) – da er seieren trygg selv om
  // spilleren går ut før resultatet. Returnerer øyeblikksbildet (før/etter) som result() bruker til flisene sine; et nytt kall gir
  // samme bilde uten å lagre igjen. Er spillet ikke over ennå, lagres ingenting (null). result() uten state gir bare «før»-tallene.
  function record(level, state, o = {}) {
    if (state && recorded.has(state)) return recorded.get(state);
    if (!level || (!o.keep && !state?.over)) return null;
    const score = o.score ?? state?.score ?? 0, won = o.won ?? !!state?.won, stars = o.stars ?? (state ? computeStars(level, state) : 0);
    const roundPts = (state?.log || []).map(l => l.roundPoints ?? l.points ?? 0);
    const prevHoods = S.unlockedHoods(data), prevStage = S.townStage(data);
    const prevDone = new Set(CHAPTERS.filter(chapterDone).map(c => c.id));
    const prevTown = townInfo(), prevAvail = new Set(prevTown.available.map(p => p.id));
    const prevAfford = new Set(prevTown.available.filter(p => prevTown.helpers >= (p.cost | 0)).map(p => p.id));
    const prevOutfits = unlockedOutfits();
    const mast = masteryFor(level);
    let rec = null, drec = null, trec = null, doneM = [], newMedals = [], streakNow = null, newFriends = [], rosterNew = [], freshCombos = [], bday = null;
    if (state) {
      if (level.encore) { try { if (won && fnS('recordEncore')) S.recordEncore(data, level.id); } catch (e) { console.error(e); } }      // encore: bare gullrammen, aldri stjerner/rekord
      else if (level.daily) drec = S.recordDaily(data, level.date || today(), score, stars, roundPts);
      else if (level.tour) {
        try { trec = fnS('recordTour') ? S.recordTour(data, level.tour, score, stars) : null; } catch (e) { console.error(e); }
        if (!fnS('recordTour')) {   // reserve til store har turnéen
          const T = data.tour || (data.tour = { best: 0, stops: {} }); T.stops = T.stops || {};
          const c = T.stops[level.tour] || { stars: 0, best: 0 };
          T.stops[level.tour] = { stars: Math.max(c.stars | 0, stars | 0), best: won ? Math.max(c.best | 0, score) : c.best | 0 };
          if (won) T.best = Math.max(T.best | 0, level.tour);
        }
      } else rec = S.recordLevel(data, level.id, score, stars);
      S.addRescued(data, state.stats?.removedByColor);
      // albumet: sjeldne figurer som ble reddet (de ui.isNewFriend alt la inn, telles ikke to ganger)
      const pre = gameFriends.get(state) || new Set(), left = [...(state.stats?.rares || [])];
      for (const id of pre) { const i = left.indexOf(id); if (i >= 0) left.splice(i, 1); }
      let got = [];
      if (left.length) {
        if (fnS('addRares')) { try { got = S.addRares(data, left) || []; } catch (e) { console.error(e); } }
        else { data.album = data.album || {}; for (const id of left) { if (!(data.album[id] | 0)) got.push(id); data.album[id] = (data.album[id] | 0) + 1; } }
      }
      newFriends = [...new Set([...pre, ...got])].filter(id => rareById(id));
      // mestring: bare vunne baner (ikke dagens/turné)
      if (won && mast.length && !level.encore) {
        try { const d = deps.engine?.masteryDone?.(state) ?? LV.masteryDone?.(state); doneM = Array.isArray(d) ? d : []; } catch (e) { console.error(e); }
        if (doneM.length) {
          if (fnS('recordMastery')) { try { newMedals = S.recordMastery(data, level.id, doneM) || []; } catch (e) { console.error(e); } }
          else { const L = data.levels[level.id]; if (L) { const had = Array.isArray(L.mastery) ? L.mastery : []; newMedals = doneM.filter(id => !had.includes(id)); L.mastery = [...had, ...newMedals]; } }
        }
      }
      // vinnerrekke (dagens og encore teller ikke: et tap på en frivillig ekstrabane skal ikke koste noe)
      if (!level.daily && !level.encore) {
        try {
          if (!won && fnS('stepDownStreak')) { const v = S.stepDownStreak(data); streakNow = Number.isFinite(+v) ? +v : winStreak(); }   // tap: ett trinn ned, ikke til null
          else if (fnS('recordWinStreak')) streakNow = S.recordWinStreak(data, won);
        } catch (e) { console.error(e); }
      }
      // pass 5 wave 2: byens folk får navn (bursdagsbarnet først), og Combo Book husker superkomboene
      bday = gameBirthday.get(state) || null;
      if (!level.daily && fnS('recordRoster')) {
        try {
          rosterNew = S.recordRoster(data, { levelId: level.id, levelName: level.name || '', byColor: state.stats?.removedByColor || [],
            rares: [...new Set(state.stats?.rares || [])], seed: `${level.seed ?? level.id}:${state.attempt | 0}`, hood: data.hood,
            birthday: bday ? { name: bday.name, ...(Number.isInteger(bday.color) ? { color: bday.color } : {}) } : null }) || [];
        } catch (e) { console.error(e); }
      }
      if (fnS('recordCombos')) { try { freshCombos = S.recordCombos(data, state.stats?.combosSeen) || []; } catch (e) { console.error(e); } }
      persist();
    }
    const snap = { levelId: level.id ?? null, score, stars, won, prevHoods, prevStage, prevDone, prevAvail, prevAfford, prevOutfits,
      rec, drec, trec, doneM, newMedals, streakNow, newFriends, rosterNew, freshCombos, bday };
    if (state) recorded.set(state, snap);
    return snap;
  }
  function result(info = {}) {
    const { level, state } = info;
    const score = info.score ?? state?.score ?? 0;
    const won = info.won ?? !!state?.won;
    const stars = info.stars ?? (state ? computeStars(level, state) : 0);
    const roundPts = (state?.log || []).map(l => l.roundPoints ?? l.points ?? 0);
    const snap = record(level, state, { score, stars, won, keep: true });
    const encNew = won && stars === 3 && !!snap.rec && (snap.rec.prevStars | 0) < 3 && !!encoreOf(level) && !encoreOf(level).done;
    const { prevHoods, prevStage, prevDone, prevAvail, prevAfford, prevOutfits, rec, drec, trec, newMedals, streakNow, newFriends, rosterNew, freshCombos, bday } = snap;
    const mast = masteryFor(level);
    const chests = openChests();
    const best = level.daily ? data.daily[level.date || today()]?.score : level.tour ? data.tour?.stops?.[level.tour]?.best : data.levels[level.id]?.best;
    const prevBestT = level.tour ? (trec?.prevBest ?? 0) : 0;
    const newBest = level.daily ? (drec ? (drec.first || drec.newBest) : false)
      : level.tour ? !!(trec?.newBest && won && prevBestT > 0)
      : (rec ? rec.newBest && score > 0 && won && (rec.prevBest | 0) > 0 : false);   // ikke på første gjennomføring
    const newHoods = S.unlockedHoods(data).filter(h => !prevHoods.includes(h));
    const newStage = S.townStage(data);
    const rescuedNow = (state?.stats?.removedByColor || []).reduce((a, b) => a + b, 0);
    const idx = LEVELS.findIndex(l => l.id === level.id);
    const next = !level.daily && !level.tour && idx >= 0 ? LEVELS[idx + 1] : null;
    const nextOpen = next && S.isLevelUnlocked(data, LEVELS, next.id);
    const nextStop = level.tour && won ? tourLevelAt(level.tour + 1) : null;
    const near = !won && !level.daily ? nearText(info.nearMiss, state) : '';
    const rules = starRules(level);
    const enc = !!level.encore, perfect = won && stars === 3 && !level.daily && !enc;
    // hvorfor så mange stjerner: runden man vant i, og hva som skal til for flere
    let why = '';
    { const t = won && !enc && state ? starTargets(level) : null;
      if (t) { const wr = state.wonRound ?? Math.max(1, (state.round | 0) - 1), extra = !!state.extraRounds && wr > (level.rounds | 0);
        why = `Won in ${extra ? 'an extra round' : `round ${wr}`}.${stars < 3 ? ` Win by round ${stars < 2 ? t.two : t.three} for ${stars < 2 ? 2 : 3} stars.` : ''}`; } }
    const title = enc ? (won ? 'Encore!' : 'Not quite …') : level.daily ? 'Today’s result' : level.tour ? (won ? (stars === 3 ? 'Perfect stop!' : `Stop ${level.tour} cleared!`) : 'Not quite …')
      : won ? (stars === 3 ? 'Perfect!' : 'Level complete!') : 'Not quite …';
    // pass 6 (C1): nytt fra denne banen = én rad med små fliser (~56 px) under poengene, som spretter inn én og én.
    // Teksten under raden forteller om den siste (eller den man trykker på). chip() er beholdt som navn.
    const tiles = [];
    const tile = o => tiles.push(o);
    const chip = (ico, html, act = '', o = {}) => tile({ ico, cap: html, act, label: o.label || 'New', ...o });
    const mHave = mast.length ? masteryHave(level.id) : [];
    // første medalje noensinne: forklar hva medaljer er
    const firstMedal = newMedals.length > 0 && medalsTotal() === newMedals.length;
    if (won && newMedals.length) {
      const names = newMedals.map(id => mast.find(m => m.id === id)?.text).filter(Boolean);
      const haveN = mast.filter(m => mHave.includes(m.id) || newMedals.includes(m.id)).length;
      tile({ k: 'medal', ico: medalSvg(true), big: newMedals.length > 1 ? `×${newMedals.length}` : '', label: newMedals.length > 1 ? 'Medals' : 'Medal', isNew: true, sound: ['star', 2],
        cap: `${newMedals.length === 1 ? 'New medal' : `${newMedals.length} new medals`}: <b>${esc(joinAnd(names))}</b> <span class="cap-sub">(${haveN}/${mast.length} on this ${level.tour ? 'stop' : 'level'})</span>${firstMedal ? '<small class="cap-more">Medals are bonus tasks – three on every level. Collect them to unlock outfits!</small>' : ''}` });
    }
    for (const id of unlockedOutfits().filter(o => !prevOutfits.includes(o))) {
      const O = OUTFITS().find(x => x.id === id);
      const fig = O?.slot ? `<svg class="rw-fig" viewBox="0 -24 100 124" aria-hidden="true">${F.fig(2, { face: 'happy', shadow: false }, 21, { hood: data.hood || 'bear', outfit: { [O.slot]: O.id } })}</svg>` : medalSvg(true);
      chip(fig, `New outfit: <b>${esc(O?.name || id)}</b> – try it on in the wardrobe`, 'wardrobe', { k: 'outfit', label: 'Outfit', isNew: true, sound: ['star', 1] });
    }
    for (const h of newHoods) { const H = (F.HOODS || []).find(x => x.id === h); chip(ICON.hood, `New hood: <b>${esc(H?.name || h)}</b>`, 'wardrobe', { k: 'hood', label: 'Hood', isNew: true, sound: ['star', 1] }); }
    // byen: nye planer (kapittel ferdig) eller nok hjelpere til å bygge
    const town2 = townInfo();
    let townNews = false;
    if (town2.modern) {
      const plans = town2.available.filter(p => !prevAvail.has(p.id));
      const afford = town2.available.filter(p => town2.helpers >= (p.cost | 0) && !prevAfford.has(p.id) && prevAvail.has(p.id));
      if (plans.length) { townNews = true; chip(ICON.town, `New plans: <b>${esc(joinAnd(plans.map(p => p.name)))}</b>`, 'town', { k: 'plans', label: 'Plans', isNew: true }); }
      if (afford.length) { townNews = true; chip(ICON.town, `Ready to build: <b>${esc(afford[0].name)}</b>`, 'town', { k: 'build', label: 'Build!' }); }
    } else if (newStage > prevStage) { townNews = true; chip(ICON.town, `New in town: <b>${esc(S.TOWN_STEPS?.[newStage - 1]?.name || 'something new')}</b>`, 'town', { k: 'town', label: 'Town', isNew: true }); }
    const nItems = items => (Array.isArray(items) ? items.length : 0);
    // pass 7 (C1): kistens stjernetall med samme regel som kartet (gamle kister etter 10-regelen, så 15) – store.chestAt(data, k) om den finnes
    const chestStars = (k, at) => { if (Number.isFinite(+at) && +at > 0) return +at; try { if (fnS('chestStarsAt') || fnS('chestAt')) { const v = (S.chestStarsAt || S.chestAt)(data, k); if (Number.isFinite(+v) && +v > 0) return +v; } } catch (e) {}
      const old = Math.max(0, data.chestsOld | 0), every = S.CHEST_EVERY || 10; return k <= old ? k * 10 : old * 10 + (k - old) * every; };
    for (const c of chests) chip(ICON.chest, `Chest (${chestStars(c.k, c.at)}★): <b>${esc(itemsText(c.items))}</b>`, '', { k: 'chest', label: 'Chest', big: `+${nItems(c.items)}`, sound: ['chest'] });
    if (drec?.reward?.length) chip(ICON.flame, `${drec.streak} days in a row: <b>${esc(itemsText(drec.reward))}</b>`, '', { k: 'daily', label: 'Streak', sound: ['chest'] });
    const fest = trec && (Array.isArray(trec.reward) ? trec.reward : Array.isArray(trec.chest?.items) ? trec.chest.items : Array.isArray(trec.chest) ? trec.chest : null);
    if (fest?.length) chip(ICON.chest, `Festival chest: <b>${esc(itemsText(fest))}</b>`, '', { k: 'fest', label: 'Chest', big: `+${nItems(fest)}`, sound: ['chest'] });
    const souv = trec?.souvenir;
    if (souv?.id) chip(souvSvg(souv.id), `${souv.isNew ? 'New souvenir' : 'Souvenir'}: <b>${esc(souv.item || souvOf(souv.id)?.item || souv.id)}</b> – it goes on the stall in town`, 'souvenirs', { k: 'souv', label: 'Souvenir', isNew: !!souv.isNew, sound: souv.isNew ? ['star', 1] : null });
    // superkombo: de to spesialene side om side (oppskriften i full størrelse står i Combo Book)
    const comboPair = k => { const [a, b] = String(k).split('+'); return comboPairSvg(a, b, Math.max(0, COMBO_KEYS().indexOf(k))); };
    if (encNew) tile({ k: 'encore', ico: ICON.crown, label: 'Encore', isNew: true, act: 'encore', short: 'Encore unlocked', cap: '<b>Encore unlocked!</b> Same level, one slide fewer per round – win it for a gold frame.' });
    for (const k of freshCombos) chip(comboPair(k), `New combo: <b>${esc(comboName(k))}</b> – added to your Combo Book`, 'combos', { k: 'combo', label: 'Combo', isNew: true, sound: ['star', 1] });
    newFriends.forEach(id => { const r = rareById(id); if (!r) return;
      chip(`<svg class="rw-fig" viewBox="0 -24 100 124" aria-hidden="true">${rareFig(r, { face: 'happy', RH: [76, 16], LH: [37, 74] }, 5)}</svg>`,
        `New friend! <b>${esc(r.name)}</b>${r.title ? ` – ${esc(r.title)}` : ''}. Added to your album.`, 'album', { k: 'friend', label: 'Friend', short: `New friend: ${esc(r.name)}`, isNew: true, sound: ['clasp'] }); });
    if (bday) chip(PARTY_SVG, `Happy birthday, <b>${esc(bday.name)}</b>!${bday.reward?.booster ? ` Gift: +1${NBSP}${esc(BOOST[bday.reward.booster]?.name || bday.reward.booster)}` : ''}`, rosterNew.length ? 'town' : '', { k: 'bday', label: 'Birthday' });
    // reddede figurer: én flis med antallet (og hvem som flyttet til byen)
    const folkFace = `<svg class="rw-fig" viewBox="24 -4 52 54" aria-hidden="true">${F.fig(((level.id | 0) || (level.tour | 0) || 1) % 5, { face: 'happy', shadow: false }, 9, look())}</svg>`;
    if (rescuedNow) {
      const f = rosterNew.length && won && !level.tutorial && !bday ? rosterNew[rosterNew.length - 1] : null;
      chip(folkFace, `${fmt(rescuedNow)} ${rescuedNow === 1 ? 'figure' : 'figures'} rescued – off they go to town${f ? `. <b>${esc(f.nick ? `${f.name} ${f.nick}` : f.name)}</b>${rosterNew.length > 1 ? ` and ${rosterNew.length - 1} more` : ''} moved in!` : '.'}`,
        f ? 'town' : '', { k: 'folk', label: 'rescued', big: `+${fmt(rescuedNow)}`, quiet: true, short: `${fmt(rescuedNow)} rescued` });
    }
    // kapittel-historie: én gang, når kapittelet blir ferdig – i et eget ark (åpnes når man går videre, eller etter litt ro)
    const stories = CHAPTERS.filter(c => !prevDone.has(c.id) && chapterDone(c) && storyOf(c).length && !data.seenIntro?.[`story:${c.id}`]);
    if (stories.length) { for (const c of stories) data.seenIntro[`story:${c.id}`] = true; persist(); }
    const sk = streakNow ?? null, skSp = sk ? startSpecialFor(sk, level.tour ? nextStop : next) : null;
    if (won && sk >= 2) chip(ICON.flame, `<b>${sk} wins in a row</b>${skSp ? ` · next ${level.tour ? 'stop' : 'level'}: ${aOrAn(esc(SPECIAL_NAME[skSp] || skSp))}` : ''}`, '', { k: 'streak', label: 'in a row', big: String(sk), short: `${sk} wins in a row` });
    if (stories.length) chip(ICON.town, `<b>News from town</b> – chapter ${stories.map(c => c.id).join(' & ')} is done!`, 'story', { k: 'story', label: 'News', isNew: true });
    const fin = state?.finale;
    if (fin?.points) chip(ICON.crown, `Victory Parade: <b>${fin.count}</b> ${fin.count === 1 ? 'special' : 'specials'} gave <b>+${fmt(fin.points)}</b> points`, '', { k: 'parade', label: 'Parade', big: `+${fmt(fin.points)}`, quiet: true, short: `Victory Parade +${fmt(fin.points)}` });
    // pass 7 (C1, B2): Pip fanget, lykkebrett, Rollo gir seg (spillerens bursdag)
    if (info.pip && (info.pip.n | 0) + (info.pip.count | 0) > 0) chip(goalIcon({ type: 'pip' }, F), `<b>Pip caught!</b>${info.pip.line ? ` ${esc(info.pip.line)}` : ' Off he goes to town.'}`, 'town', { k: 'pip', label: 'Pip', isNew: !!info.pip.first, sound: ['clasp'], short: 'Pip caught' });
    if (info.lucky?.name) chip(CLOVER.replace('class="clover"', 'class="clover rw-clover"'), `Lucky board: <b>${esc(info.lucky.name)}</b>${info.lucky.total > 1 ? ` <span class="cap-sub">(${info.lucky.total} so far)</span>` : ''}`, '', { k: 'lucky', label: 'Lucky', isNew: !!info.lucky.first, short: `Lucky board: ${esc(info.lucky.name)}` });
    if (info.rollo?.conceded) chip(whoFace('Ringmaster Rollo'), `<b>Rollo concedes</b> – happy birthday! The record is yours today.`, '', { k: 'rollo', label: 'Rollo', isNew: true, short: 'Rollo concedes' });
    // rekkefølge: de rolige fakta først, det mest spennende sist (teksten under raden blir stående på den siste)
    const RW_RANK = { parade: 0, folk: 1, streak: 2, lucky: 2.5, daily: 3, rollo: 5.5, pip: 9.5, build: 4, plans: 4, town: 4, bday: 5, chest: 6, fest: 6, souv: 7, encore: 7.5, combo: 8, friend: 9, hood: 10, outfit: 11, medal: 12, story: 13 };
    tiles.forEach((t, i) => { t.o = i; }); tiles.sort((a, b) => ((RW_RANK[a.k] ?? 6) - (RW_RANK[b.k] ?? 6)) || a.o - b.o);
    // pass 7 (C1): høyst 5 fliser – de roligste slås sammen til én «+N»-flis (teksten lister dem kort)
    const RW_MAX = 5;
    if (tiles.length > RW_MAX) {
      const rest = tiles.splice(0, tiles.length - (RW_MAX - 1));
      const plain = t => t.short || String(t.cap).replace(/<small[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '').split(/ – |\. /)[0];
      tiles.unshift({ k: 'more', label: 'More', big: `+${rest.length}`, quiet: true, act: rest.find(t => t.act)?.act || '',
        ico: `<span class="rw-stack" aria-hidden="true">${rest.slice(0, 3).map(t => `<i>${t.ico}</i>`).join('')}</span>`,
        cap: `<span class="cap-list">${rest.map(t => `<span>${esc(plain(t)).replace(/&amp;(?=[a-z#0-9]+;)/g, '&')}</span>`).join('')}</span>` });
    }
    // pass 7 (C1): «New best!» også første gang banen vinnes (stempel på poengene), gammel rekord når den slås
    const oldBest = level.daily ? 0 : level.tour ? (prevBestT | 0) : (rec?.prevBest | 0);
    const firstClear = won && !level.daily && (level.tour ? !!trec && !(prevBestT > 0) : !!rec && !((rec.prevBest | 0) > 0)) && score > 0;
    const stamp = newBest ? 'New record!' : firstClear ? 'New best!' : '';
    // tap: målene som små stolper (det som mangler blinker), ikke bare en tekstlinje
    let loseGoals = '';
    if (!won && !level.daily && state) {
      let prog = [];
      try { prog = deps.engine?.goalProgress ? deps.engine.goalProgress(state) : localGoalProgress(state); } catch (e) { prog = localGoalProgress(state); }
      if (Array.isArray(prog) && prog.length) loseGoals = `<ul class="lose-goals" aria-hidden="true">${prog.slice(0, 4).map(g => {
        const n = Math.max(1, +g.n || 1), have = clamp(+g.have || 0, 0, n), k = have / n;
        return `<li class="lg ${g.done || have >= n ? 'done' : ''}">${goalIcon(g, F)}<span class="lg-bar"><i style="--k:${k.toFixed(3)}"></i><em style="--k:${k.toFixed(3)}"></em></span><b>${fmt(have)}<small>/${fmt(n)}</small></b></li>`; }).join('')}</ul>`;
    }
    const color = level.daily ? 1 : (((level.id | 0) || (level.tour | 0)) + 2) % 5;
    const closeLoss = !won && /^Just /.test(failText(level, state));
    let help = null; if (!won && !level.daily && !level.encore && fnS('helpFor')) { try { help = S.helpFor(data, levelKeyOf(level)); } catch (e) {} }     // tre tap på rad: gratis hjelp
    const bdPay = buddyBooster(), bdOn = !won && !level.daily && !!bdPay && buddyOKFor(level);
    const scope = mount('result', `
      <article class="card result-card ${won || level.daily ? 'won' : 'lost'}">
        <div class="rc-a">
        <p class="eyebrow">${enc ? 'Encore · ' : ''}${level.daily ? esc(longDate(level.date || today())) : level.tour ? `The Tour · Stop ${level.tour}${level.festival ? ' · Festival' : ''}` : `Level ${level.id} · ${esc(level.name)}`}</p>
        <h1 class="result-title ${perfect ? 'g8-perfect' : ''}">${perfect ? `<span class="sr">${title}</span>${SC.perfect3d() || letterSvg('Perfect!')}` : title}</h1>
        ${enc ? `<div class="g8-gold ${won ? 'on' : ''}">${ICON.crown}</div>${won ? '<p class="g8-why">Gold frame earned – look for it on the map.</p>' : ''}` : `<div class="result-stars">${[0, 1, 2].map(i => starSvg(false, 'big')).join('')}</div>`}
        ${why ? `<p class="g8-why">${why}</p>` : ''}
        <div class="result-score ${hasScoreGoal(level) || level.daily ? '' : 'g8-small'}"><b data-r="score">0</b><span>points</span>${stamp ? `<em class="score-stamp" aria-hidden="true">${stamp}</em>` : ''}</div>
        ${(won || level.daily) && !enc ? `<p class="result-best">${newBest && oldBest > 0 ? `Old record: <b>${fmt(oldBest)}</b>` : firstClear ? 'Cleared for the first time!' : !newBest && best ? `Record: <b>${fmt(best)}</b>` : ''}</p>` : ''}
        </div><div class="rc-b">
        <div class="result-figs ${won && !level.daily ? 'g8-town' : ''}">${won && !level.daily ? resultGround(isWinter(level)) : ''}<svg class="result-fig" viewBox="0 -24 300 124" aria-hidden="true"></svg>
          ${!won && !level.daily ? `<p class="result-note fig-say">${esc(failText(level, state))}</p>` : ''}</div>
        ${loseGoals}
        ${help ? `<p class="g8-why g8-help">Your next try starts with a free ${esc(SPECIAL_NAME[help] || help)}!</p>` : ''}
        ${near ? `<p class="near">${closeLoss ? '<b>So close!</b> ' : '<b>Tip:</b> '}${esc(near)}</p>` : ''}
        ${!won && !level.daily && !bcount('plus') && !near ? `<p class="result-hint">Boosters are earned – one chest for every ${S.CHEST_EVERY || 10}th star.</p>` : ''}
        ${tiles.length ? `<div class="rewards"><ul class="rw-row" aria-label="New from this level">${tiles.map((t, i) => `<li class="rw ${t.isNew ? 'is-new' : ''} ${t.quiet ? 'quiet' : ''}" data-i="${i}" style="--i:${i}">
            <button class="rw-tile" type="button" data-rw="${i}" aria-label="${esc(String(t.cap).replace(/<[^>]+>/g, ''))}"><span class="rw-ico">${t.ico}</span>${t.big ? `<b class="rw-big">${esc(t.big)}</b>` : ''}<span class="rw-lab">${esc(t.label)}</span></button>
            ${t.isNew ? '<em class="rw-new" aria-hidden="true">New!</em>' : ''}</li>`).join('')}</ul>
          <p class="rw-cap" aria-live="polite"><span class="rw-txt"></span><button class="rw-go" type="button" hidden></button></p></div>` : ''}
        ${level.daily ? `<pre class="share-preview" aria-label="Result to share">${esc(shareText(level, score, stars, roundPts))}</pre>` : ''}
        </div>
      </article>
      <div class="actionbar result-actions ${bdOn ? 'has-buddy' : ''}">${bdOn ? buddyBar(level, bdPay) : ''}
        ${level.daily
          ? `<button class="btn go" data-act="copy" data-silent="1">${ICON.copy}<span>Copy result</span></button>
             <button class="btn" data-act="again">Play again</button><button class="btn" data-act="home">Home</button>`
          : level.tour
            ? `${nextStop ? `<button class="btn go" data-act="nextstop">Next stop</button>` : ''}
             <button class="btn ${!nextStop ? 'go' : ''}" data-act="again">${won ? 'Again' : 'Try again'}</button>
             <button class="btn" data-act="home">Home</button>`
            : `${nextOpen ? `<button class="btn go" data-act="next">Next level</button>` : ''}
             <button class="btn ${!nextOpen ? 'go' : ''}" data-act="again">${won ? 'Again' : 'Try again'}</button>
             <button class="btn" data-act="map">Map</button>`}
      </div>
      ${stories.length ? `<div class="sheet story-sheet" hidden>
        <div class="sheet-card" role="dialog" aria-modal="true" aria-label="News from town">
          ${stories.map(c => `<p class="tn-head">${ICON.town}<span>Chapter ${c.id} complete – news from town</span></p>${storyHtml(c, 'anim')}`).join('')}
          <button class="btn go" data-act="town">${ICON.town}<span>Visit the town</span></button>
          <button class="btn" data-act="story-close">Later</button>
        </div></div>` : ''}`, { ...(info.opts || {}), focus: '.result-actions .btn.go', scene: sceneOf(level), sceneQuiet: true });
    scope.data.level = level;
    announce(`${title.replace(/\s*…/g, '').replace(/[.!]+$/, '')}. ${fmt(score)} points${won && !level.daily ? `, ${stars} of 3 stars` : ''}.${newBest ? ' New record!' : ''}${!won && !level.daily ? ' ' + failText(level, state) : ''}`);
    // ── handlingene. Kapittelhistorien (om den finnes) kommer når man går videre – så det man trykket på – eller etter
    //    at belønningene er vist og man har latt skjermen være i 1,5 s. Aldri midt i tellingen (pass 6). ──
    const ss = $(scope, '.story-sheet');
    let sctl = null, storyShown = false, pendingGo = null, storyAt = 0;
    const openStory = (then = null) => { if (!sctl || cur !== scope) return false; storyShown = true; pendingGo = then; storyAt = performance.now(); sctl.open(); return true; };
    const goVia = fn => () => { if (sctl && !storyShown && !openSheets.length && openStory(fn)) return; fn(); };
    scope.data.beforeLeave = fn => (sctl && !storyShown && !openSheets.length ? openStory(fn) : false);   // backStep
    // pass 7 (C1): nytt forsøk etter tap – med buddy hvis en er valgt (knappen sier det)
    const bdPick = bdOn ? wireBuddy(scope, k => { const b = $(scope, '[data-act=again]'); if (b) b.textContent = k ? `Try with ${aOrAn(SPECIAL_NAME[k])}` : 'Try again'; }) : () => null;
    $(scope, '[data-act=again]')?.addEventListener('click', goVia(() => { if (bdOn) startWithBuddy(level, bdPick(), bdPick.pay()); else start(level); }));
    $(scope, '[data-act=map]')?.addEventListener('click', goVia(() => map({ back: true })));
    $(scope, '[data-act=home]')?.addEventListener('click', goVia(() => home({ back: true })));
    $(scope, '[data-act=next]')?.addEventListener('click', goVia(() => { if (next) play(next); }));
    $(scope, '[data-act=nextstop]')?.addEventListener('click', goVia(() => { if (nextStop) play(nextStop); }));
    for (const b of $$(scope, '[data-act=town]')) b.addEventListener('click', () => town());
    if (ss) {
      sctl = sheetCtl(scope, ss, { initial: '[data-act=town]', onClose: () => { const f = pendingGo; pendingGo = null; if (f) queueMicrotask(() => { if (cur === scope) f(); }); } });
      // et trykk i samme øyeblikk som arket kommer av seg selv, skal ikke lukke det igjen (eller «forsvinne»)
      ss.addEventListener('click', e => { if (e.target === ss && performance.now() - storyAt > 450) sctl.close(); });
      ss.querySelector('[data-act=story-close]')?.addEventListener('click', () => sctl.close());
    }
    // ── belønningsflisene: spretter inn én og én når poengene er talt opp; teksten under viser den siste ──
    const rws = $$(scope, '.rw'), capTxt = $(scope, '.rw-txt'), capGo = $(scope, '.rw-go');
    const GO_LABEL = { wardrobe: 'Wardrobe', town: 'Visit town', album: 'Album', combos: 'Combo Book', souvenirs: 'The Tour', story: 'Read the news', encore: 'Play encore' };
    const ACT = { encore: () => playEncore(level), wardrobe: () => wardrobe(), town: () => town(), album: () => album(), combos: () => album({ section: 'combos', fresh: freshCombos }),
      souvenirs: () => tourJourney({ focus: 'souvenirs' }) };
    const runAct = act => { if (act === 'story') { if (sctl) { storyShown = true; storyAt = performance.now(); sctl.open(); } return; } const f = ACT[act]; if (f) goVia(f)(); };
    let revealed = 0, picked = -1, revealEnd = 0, lastTouch = performance.now();
    const showCap = (i, pick) => {
      const t = tiles[i]; if (!t || !capTxt) return;
      capTxt.innerHTML = t.cap;
      capGo.hidden = !t.act;
      if (t.act) { capGo.textContent = `${GO_LABEL[t.act] || 'Open'} ›`; capGo.dataset.go = t.act; }
      if (pick) { picked = i; rws.forEach((li, j) => li.classList.toggle('sel', j === i)); }
    };
    const revealOne = quiet => {
      const li = rws[revealed]; if (!li) return;
      li.classList.add('in');
      rws.forEach((x, j) => x.classList.toggle('latest', j === revealed));
      const t = tiles[revealed];
      if (!quiet) { if (t.sound) snd(...t.sound); else snd('pop'); }
      if (picked < 0) showCap(revealed);
      revealed++;
      if (revealed >= rws.length && !revealEnd) revealEnd = performance.now();
    };
    const revealAll = () => { while (revealed < rws.length) revealOne(true); };
    // pass 7 (C1): plassen til teksten under flisene holdes av fra start (den høyeste teksten) – knappene flytter seg aldri
    const capBox = $(scope, '.rw-cap');
    const reserveCap = () => {
      if (!capBox || !capTxt || !capGo || cur !== scope) return;
      const keep = capTxt.innerHTML, keepGo = capGo.hidden, keepT = capGo.textContent;
      capBox.style.minHeight = ''; let mx = 0;
      for (const t of tiles) { capTxt.innerHTML = t.cap; capGo.hidden = !t.act; if (t.act) capGo.textContent = `${GO_LABEL[t.act] || 'Open'} ›`; mx = Math.max(mx, capBox.offsetHeight); }
      capTxt.innerHTML = keep; capGo.hidden = keepGo; capGo.textContent = keepT;
      if (mx > 0) capBox.style.minHeight = Math.ceil(mx + 1) + 'px';
    };
    if (rws.length) {
      reserveCap();
      try { document.fonts?.ready?.then(() => reserveCap()); } catch (e) {}
      { let rt = 0; const onRs = () => { clearTimeout(rt); rt = setTimeout(reserveCap, 120); }; addEventListener('resize', onRs); scope.cleanups.push(() => { removeEventListener('resize', onRs); clearTimeout(rt); }); }
    }
    if (rws.length) {
      if (reduced()) revealAll();
      else {
        const t0 = 420 + clamp(700 + score * .25, 900, 2000) + 260;
        rws.forEach((_, i) => later(scope, () => { if (revealed <= i) revealOne(false); }, t0 + i * 430));
      }
      for (const b of $$(scope, '.rw-tile')) b.addEventListener('click', () => { const i = +b.dataset.rw; if (revealed <= i) revealAll(); showCap(i, true); });
      capGo?.addEventListener('click', () => runAct(capGo.dataset.go));
    } else revealEnd = performance.now() + (reduced() ? 0 : 420 + clamp(700 + score * .25, 900, 2000));
    scope.el.addEventListener('pointerdown', e => { lastTouch = performance.now(); if (!e.target.closest('button') && rws.length) revealAll(); }, true);
    { const onScroll = () => { lastTouch = performance.now(); }; addEventListener('scroll', onScroll, { passive: true }); scope.cleanups.push(() => removeEventListener('scroll', onScroll)); }
    if (ss) {
      const idle = () => {
        if (cur !== scope || storyShown) return;
        const now = performance.now();
        if (revealEnd && now - revealEnd > 1500 && now - lastTouch > 1500 && !openSheets.length) { openStory(null); return; }
        later(scope, idle, 300);
      };
      later(scope, idle, reduced() ? 900 : 1200);
    }
    const cp = $(scope, '[data-act=copy]');
    if (cp) cp.addEventListener('click', async () => {
      const ok = await copyText(shareText(level, score, stars, roundPts));
      snd(ok ? 'snap' : 'thud');
      cp.querySelector('span').textContent = ok ? 'Copied!' : 'Select the text above';
      if (!ok) { const pre = $(scope, '.share-preview'); try { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {} }
      later(scope, () => { cp.querySelector('span').textContent = 'Copy result'; }, 2200);
    });
    runResultAnim(scope, { level, score, stars: enc ? 0 : stars, won: won || level.daily, color });
    if (won && !level.daily) walkOff(scope, state?.stats?.removedByColor, 420 + clamp(700 + score * .25, 900, 2000) + 700);
    return scope;
  }
  // det som mangler, i vanlige ord: ["2 crates", "2,950 points"]
  function missingList(state) {
    if (!state) return [];
    let prog;
    try { prog = deps.engine?.goalProgress ? deps.engine.goalProgress(state) : localGoalProgress(state); } catch (e) { prog = localGoalProgress(state); }
    return prog.filter(g => !g.done).map(g => shortGoal(g, Math.max(1, g.n - g.have)));
  }
  function shortGoal(g, n) {
    const pl = (one, many) => (n === 1 ? one : many), N = fmt(n);
    switch (g.type) {
      case 'score': return `${N} ${pl('point', 'points')}`;
      case 'rescue': return g.color == null ? `${N} ${pl('figure', 'figures')}` : `${N} ${n === 1 ? COLOR_NAME[g.color] : COLOR_PL[g.color]}`;
      case 'chain': return `${N} ${pl('chain', 'chains')}`;
      case 'square': return `${N} ${pl('square', 'squares')}`;
      case 'special': return g.kind && SPECIAL_NAME[g.kind] ? `${N} ${n === 1 ? SPECIAL_NAME[g.kind] : SPECIAL_PL[g.kind]}` : `${N} special ${pl('figure', 'figures')}`;
      case 'link': return `${N} ${pl('figure', 'figures')} in chains`;
      case 'combo': return `${N} super ${pl('combo', 'combos')}`;
      case 'wake': return `${N} ${pl('sleeper', 'sleepers')}`;
      case 'crate': return `${N} ${pl('crate', 'crates')}`;
      case 'paint': return `${N} chalked ${pl('square', 'squares')}`;
      case 'home': return `${N} ${pl('traveller', 'travellers')} home`;
      case 'guard': return `${N} ${pl('guard', 'guards')} sent away`;
      case 'snow': return `${N} snowy ${pl('square', 'squares')}`;
      case 'snowman': return `${N} ${pl('snowman', 'snowmen')}`;
      case 'pip': return n === 1 ? 'Pip still on the loose' : `${N} Pips still on the loose`;
      case 'umbrella': return `${N} ${pl('umbrella', 'umbrellas')}`;
      default: return `${N} ${g.type}`;
    }
  }
  const joinAnd = arr => arr.length <= 1 ? (arr[0] || '') : `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`;
  function failText(level, state) {
    const miss = missingList(state);
    if (!miss.length) return 'Try again!';
    // «Just … short» bare når det virkelig var nære; ellers nøkternt
    let prog = [];
    try { prog = deps.engine?.goalProgress ? deps.engine.goalProgress(state) : localGoalProgress(state); } catch (e) { prog = localGoalProgress(state); }
    const close = prog.filter(g => !g.done).every(g => g.n > 0 && (g.n - g.have) / g.n <= .3);
    return close ? `Just ${joinAnd(miss)} short.` : `Still missing ${joinAnd(miss)}.`;
  }
  // «So close»: bare etter tap, og bare når glippen hjelper et mål som ikke ble nådd. Vanlige ord, med runden.
  function nearText(near, state) {
    if (!near || !state) return '';
    const raw = typeof near === 'string' ? near : (near.text || '');
    let prog;
    try { prog = deps.engine?.goalProgress ? deps.engine.goalProgress(state) : localGoalProgress(state); } catch (e) { prog = localGoalProgress(state); }
    const unmet = new Set(prog.filter(g => !g.done).map(g => g.type));
    if (!unmet.size) return '';
    // glippen sier konkret hva den hadde gitt for målene som manglet (bare de som fortsatt mangler)
    const gains = (near.gains || []).filter(g => prog.some(p => !p.done && p.type === g.type && (p.color ?? null) === (g.color ?? null)));
    if (gains.length) {
      // si hvilket skyv (motoren vet det): «In round 6, sliding column 3 down would have added 1 square.»
      let how = ''; try { how = near.shift ? deps.engine?.shiftText?.(near.shift) || '' : ''; } catch (e) {}
      const when = how ? (near.round ? `In round ${near.round}, ${how}` : how.replace(/^./, ch => ch.toUpperCase())) : near.round ? `In round ${near.round}, a different slide` : 'A different slide';
      return `${when} would have added ${joinAnd(gains.map(g => shortGoal(g, g.n)))}.`;
    }
    if (near.gains) return '';   // ny motor: ingen glipp som hjalp et manglende mål – ingen «så nær»
    const broad = unmet.has('score') || unmet.has('rescue');
    let what = '', kind = near.kind || '';
    let m;
    if ((m = /chain ×(\d+)/.exec(raw))) { what = `a chain of ${m[1]} rows holding hands`; kind = kind || 'chain'; }
    else if (/Acrobat/.test(raw)) { what = 'a 2×2 square'; kind = kind || 'square'; }
    else if (/Circus/.test(raw)) { what = 'a 3×3 square'; kind = kind || 'square'; }
    else if (/Lifter/.test(raw)) { what = '4 in a row'; kind = kind || 'special'; }
    else if (/Conductor/.test(raw)) { what = '5 in a row'; kind = kind || 'special'; }
    else if ((m = /combo ×(\d+)/.exec(raw))) { what = `a ×${m[1]} combo`; kind = kind || 'points'; }
    else if ((m = /(\d+)×\d+ square/.exec(raw))) { what = `a ${m[1]}×${m[1]} square`; kind = kind || 'square'; }
    else { what = 'more matches'; kind = kind || 'points'; }
    const ok = broad || unmet.has(kind) || (kind === 'square' && (unmet.has('special') || unmet.has('square'))) || (kind === 'special' && unmet.has('special'));
    if (!ok) return '';
    const pts = unmet.has('score') && near.delta > 0 ? ` (+${fmt(near.delta)} points)` : '';
    const when = near.round ? `In round ${near.round}, a` : 'A';
    return `${when} different slide would have made ${what}${pts}.`;
  }

  // ── pass 8 (C1): «Perfect!» i logobokstavene, trioen på en flekk av byen, og de reddede som rusler hjem ──
  const letterSvg = txt => { const col = ['#ef476f', '#ffc43d', '#1fc98e', '#48b7f8', '#9a5cf0', '#ff8a4c'];
    const t = (a, inner = txt) => `<text x="160" y="58" font-size="62" text-anchor="middle" ${a}>${inner}</text>`;
    return `<svg class="logo-letters" viewBox="0 0 320 78" aria-hidden="true" focusable="false"><g transform="rotate(-2 160 40)">${t('class="lg-ex" transform="translate(0 6)"')}${t('class="lg-ol"')}${t('class="lg-fill"', [...txt].map((ch, i) => `<tspan fill="${col[i % 6]}">${ch}</tspan>`).join(''))}</g></svg>`; };
  const resultGround = winter => { const house = (x, w, h, roof, wall) => `<g transform="translate(${x} 88)"><rect x="0" y="${-h}" width="${w}" height="${h}" fill="${wall}"/><path d="M-4 ${-h}L${w / 2} ${-h - w * .55}L${w + 4} ${-h}z" fill="${roof}"/><rect x="${w / 2 - 4}" y="-13" width="8" height="13" rx="2" fill="#5a3a2a"/><rect class="g8-win" x="${w * .16}" y="${-h + 6}" width="6" height="7" rx="1"/><rect class="g8-win" x="${w * .84 - 6}" y="${-h + 6}" width="6" height="7" rx="1"/></g>`;
    return `<svg class="g8-ground ${winter ? 'winter' : ''} ${SC.plaza3d(winter) ? 'p3' : ''}" viewBox="0 0 400 124" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect class="gg-sky" y="-200" width="400" height="330"/><path class="gg-hill" d="M0 78Q70 44 150 70T300 60T400 74V130H0z"/>
      ${house(14, 34, 30, '#c2496a', '#f6dfc0')}${house(58, 28, 22, '#5d86b8', '#efe6d8')}${house(312, 30, 24, '#d98a3a', '#f3e2c8')}${house(352, 36, 34, '#7d5bb0', '#f6dfc0')}
      <path class="gg-grass" d="M0 88Q200 78 400 88V130H0z"/><path class="gg-road" d="M26 90Q80 116 200 117T366 90L380 90Q330 126 200 127T18 90z"/><g class="pz">${SC.plaza3d(winter)}</g><g class="g8-walkers"></g></svg>`; };
  // høyst sju av de reddede (i fargene man reddet) går hver til sin dør. Trykk hopper over; ingen vandring med redusert bevegelse.
  function walkOff(scope, byColor, delay) {
    const g = scope.el.querySelector('.g8-walkers'); if (!g || reduced()) return;
    const bc = (byColor || []).map(n => Math.max(0, n | 0)), tot = bc.reduce((a, b) => a + b, 0); if (!tot) return;
    const cols = []; { const left = bc.slice(); const n = Math.min(7, tot); while (cols.length < n) { let m = 0; for (let i = 1; i < left.length; i++) if (left[i] > left[m]) m = i; cols.push(m); left[m] -= Math.max(1, tot / n); } }
    const DOORS = [370, 31, 327, 72], lk = look(), D = 3.4;
    let stop = false, last = 0; const t0 = performance.now() + delay;
    scope.el.addEventListener('pointerdown', e => { if (!e.target.closest('button')) stop = true; });
    anim(now => {
      if (stop) { g.innerHTML = ''; return false; }
      if (now < t0 || now - last < 45) return true;
      last = now;
      let out = '', live = false;
      cols.forEach((c, i) => {
        const k = ((now - t0) / 1000 - i * .55) / D; if (k >= 1) return; live = true; if (k <= 0) return;
        const door = DOORS[i % 4], dir = door > 200 ? 1 : -1, x0 = 200 + dir * 14, e = k, x = lerp(x0, door, e), y = 120 - 30 * Math.pow(e, 2.2), s = .4 - .22 * Math.pow(e, 1.6);
        const op = k < .08 ? k / .08 : k > .92 ? (1 - k) / .08 : 1;
        out += `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(3)}) translate(-50 -97)" opacity="${op.toFixed(2)}">${figWalk(c, Math.abs(x - x0) / s, dir, 41 + i * 3, lk)}</g>`;
      });
      g.innerHTML = out;
      return live;
    }, scope);
  }
  // Poeng teller opp; stjernene fylles én og én når tellingen passerer grensene (med lyd).
  function runResultAnim(scope, { level, score, stars, won, color }) {
    const el = $(scope, '[data-r=score]'), starEls = $$(scope, '.result-stars .star'), figEl = $(scope, '.result-fig');
    const rm = reduced();
    const th = level.stars ? level.stars.map((s, i) => (i < stars ? Math.min(s, score) : Infinity))
      : [0, 1, 2].map(i => (i < stars ? score * (i + 1) / (stars + .4) : Infinity));   // stjerner fra runder: fordel dem over tellingen
    const dur = rm ? 0 : clamp(700 + score * .25, 900, 2000);
    const T0 = performance.now() + (rm ? 0 : 420);
    // «Ny rekord!» spretter inn når tellingen er ferdig – ikke før poengene er vist
    const nb = $(scope, '.new-best'); if (nb && !rm) nb.style.animationDelay = Math.round(420 + dur + 80) + 'ms';
    let lit = 0, lastLit = -1e9, done = false, endT = 0;
    const lightStar = (i, now) => {
      lit = i + 1; lastLit = now;
      const s = starEls[i]; s.classList.add('on', 'pop');
      snd('star', i); vibrate(i === 2 ? [18, 40, 28] : 16);
    };
    const finish = () => {
      if (done) return; done = true;
      el.textContent = fmt(score);
      for (let i = lit; i < stars; i++) starEls[i].classList.add('on');
      lit = stars;
    };
    scope.el.addEventListener('pointerdown', e => { if (!e.target.closest('button')) finish(); });
    let wonPlayed = false, lastFig = 0, extrasOn = false, figTouch = 0, figRest = false;
    scope.el.addEventListener('pointerdown', () => { figTouch = performance.now(); }, true);
    anim(now => {
      if (!done) {
        const k = dur ? easeOut((now - T0) / dur) : 1;
        const v = Math.round(score * Math.max(0, k));
        el.textContent = fmt(v);
        // neste stjerne: når tellingen har nådd grensen, og minst 380 ms etter forrige
        if (lit < stars && v >= th[lit] && now - lastLit > 380) lightStar(lit, now);
        if (k >= 1 && lit >= stars) { done = true; endT = now; }
        else if (k >= 1 && now - lastLit > 380 && lit < stars) lightStar(lit, now);
      } else if (!endT) endT = now;
      if (done && !wonPlayed && now - endT > 120) {
        wonPlayed = true;
        if (won) snd('win'); else snd('lose');
      }
      // pass 7 (C1): stempelet «New best!» smeller på poengene; ved tap sier figuren hva som manglet, og stolpene fylles
      if (done && !extrasOn && now - endT > (rm ? 0 : 260)) {
        extrasOn = true;
        const st = $(scope, '.score-stamp'); if (st) { st.classList.add('on'); st.parentElement?.classList.add('stamped'); if (!rm) { snd(typeof A.record === 'function' ? 'record' : 'cheer', 1); vibrate([10, 30, 14]); } }
        const say = $(scope, '.fig-say'); if (say) say.classList.add('on');
        $(scope, '.lose-goals')?.classList.add('on');
      }
      // figuren: jubler (hopp med forberedelse) eller trekker på skuldrene
      // pass 7 (C1): ~30 bilder/s, og hvile etter 7 s uten berøring (sparer batteri mens man leser; et trykk vekker dem)
      const rest = done && endT && now - endT > 7000 && now - figTouch > 7000;
      if (rest && !figRest) { figRest = true; figEl.innerHTML = resultScene(color, 0, won, -1); }
      if (!rest) figRest = false;
      if (now - lastFig > 32 && !rest) {
        lastFig = now;
        figEl.innerHTML = resultScene(color, (now - T0) / 1000, won, done ? (now - endT) / 1000 : -1);
      }
    }, scope);
  }
  // Tre figurer: den i midten jubler (eller trekker på skuldrene), de to på sidene danser i takt (eller trøster).
  function resultScene(color, t, won, sinceDone) {
    const side = [(color + 1) % 5, (color + 3) % 5], B = .5;            // takt: 0,5 s
    let out = '';
    side.forEach((c, j) => {
      const seed = 31 + j * 7, d = j ? -1 : 1;                         // d: retning mot midten
      let o, lift = 0, sway = 0;
      if (sinceDone < 0 || reduced()) {
        o = { ...idlePose(c, seed, t), lx: 1.6 * d, hx: 50 + 1.2 * d, shadow: false };
      } else if (won) {
        const st = Math.max(0, sinceDone - .25 - j * .12), e = smooth(seg(st, 0, .3));   // kommer i gang mykt
        const beat = st / B, k = Math.floor(beat), f = beat - k;
        const bounce = Math.pow(Math.sin(Math.PI * f), 2);               // ned på hvert slag
        const alt = k % 2 ? 1 : -1, sw = Math.sin(beat * Math.PI) * alt;  // hoftesving fram og tilbake
        sway = sw * 7 * e;
        const upL = alt < 0, arm = smooth(seg(f, 0, .35));
        const pt = (up, x) => (up ? [x, 8] : [x > 50 ? 66 : 34, 60]);    // peker opp / hånd på hofta
        const L0 = pt(upL, 26), R0 = pt(!upL, 74), L1 = pt(!upL, 26), R1 = pt(upL, 74);
        o = { face: k % 4 === 3 ? 'open' : 'happy', shadow: false, by: (1.8 * bounce) * e, tilt: sw * 7 * e, lx: sw * 1.2 * e,
          LH: lerpP([37, 74], lerpP(L1, L0, arm), e), RH: lerpP([63, 74], lerpP(R1, R0, arm), e), straight: true,
          LF: [43 + sw * 2 * e, 95], RF: [57 + sw * 2 * e, 95] };
        if (k % 4 === 3) lift = Math.sin(Math.PI * f) * 6 * e;          // et lite hopp hver fjerde takt
        if (k % 8 === 5 && e > .9) {                                    // og en piruett hver åttende (mot hverandre)
          const sp = smooth(seg(f, .04, .96)), tw = Math.sin(Math.PI * sp);
          o.ang = -d * 360 * sp; o.swing = -d * 26 * tw;
          o.LH = lerpP(o.LH, [24, 46], tw); o.RH = lerpP(o.RH, [76, 46], tw); o.LF = [46, 95]; o.RF = [54, 95]; o.face = 'wee'; o.tilt = 0;
        }
      } else {
        // trøster: ser på den i midten, legger hodet på skakke, en hånd ut mot den
        const e = smooth(seg(sinceDone, .3 + j * .2, .9 + j * .2));
        o = { ...idlePose(c, seed, t), face: 'smile', lx: 1.8 * d * e, hx: 50 + 2 * d * e, tilt: 6 * d * e, shadow: false };
        o.thumb = null;
        if (j === 0) o.RH = lerpP(o.RH || [63, 74], [82, 56], e); else o.LH = lerpP(o.LH || [37, 74], [18, 56], e);
      }
      const sh = 1 - lift / 40, x = j ? 207 : -7;
      out += `<g transform="translate(${f1(x + sway)},13.6) scale(.86)"><ellipse cx="50" cy="97.5" rx="${f1(16 * sh)}" ry="${f1(3 * sh)}" fill="#0004"/><g transform="translate(0,${f1(-lift)})">${o.ang ? F.figTurn(c, o, seed, look(), o.ang) : figFront(c, o, seed)}</g></g>`;
    });
    return out + `<g transform="translate(100,0)">${resultFigure(color, t, won, sinceDone)}</g>`;
  }
  function resultFigure(color, t, won, sinceDone) {
    const seed = 17;
    let o, lift = 0;
    if (won) {
      // jubelhopp hvert 1.25 s når tellingen er ferdig: huk (0–.14) → sats → lufta (.14–.56) → landing (.56–.72)
      const ph = sinceDone < 0 ? -1 : sinceDone % 1.25;
      const crouch = ph < 0 ? 0 : ph < .14 ? easeOut(ph / .14) * 4 : ph < .56 ? 0 : ph < .72 ? (1 - easeOut((ph - .56) / .16)) * 3 : 0;
      lift = ph >= .14 && ph < .56 ? Math.sin(Math.PI * (ph - .14) / .42) * 16 : 0;
      // armene glir opp første gang (ikke et hopp i posen), og blir oppe mellom hoppene
      const armsUp = ph < 0 ? 0 : smooth(clamp(sinceDone / .16, 0, 1));
      o = { face: lift > 1 ? 'open' : 'happy', by: crouch, shadow: false,
        LH: lerpP([37, 74], [27, 10], armsUp), RH: lerpP([63, 74], [73, 10], armsUp), straight: armsUp > .6,
        LF: [44, 95], RF: [56, 95] };
      if (ph < 0) o = { ...idlePose(color, seed, t), shadow: false };
    } else {
      // skuldertrekk: hender ut med håndflatene opp, rolig
      // pass 7 (C1): først et lite «å nei» (synker sammen, ser ned), så skuldertrekket
      const k = Math.sin(clamp(sinceDone < 0 ? 0 : sinceDone, 0, 1e9) * 1.6) * .5 + .5;
      const s1 = sinceDone < 0 || reduced() ? 0 : smooth(seg(sinceDone, 0, .3)) * (1 - smooth(seg(sinceDone, 1.3, 1.8)));
      const e = sinceDone < 0 ? 0 : reduced() ? 1 : smooth(seg(sinceDone, 1.3, 1.8));
      o = { face: s1 > .5 ? 'awk' : 'smile', by: 1 - e * k + s1 * 4, LH: lerpP(lerpP([37, 74], [41, 82], s1), [22, 60 - k * 3], e), RH: lerpP(lerpP([63, 74], [59, 82], s1), [78, 60 - k * 3], e),
        lx: 0, ly: 1 + s1 * 2.2, tilt: s1 * 5, shadow: false };
    }
    const sh = 1 - lift / 40;
    return `<ellipse cx="50" cy="97.5" rx="${f1(17 * sh)}" ry="${f1(3.2 * sh)}" fill="#0005"/><g transform="translate(0,${f1(-lift)})">${figFront(color, o, seed)}</g>`;
  }

  // ═══════════════════════════════════════════ DAGENS BRETT ═══════════════════════════════════════════
  function longDate(ds) {
    const [y, m, d] = String(ds).split('-').map(Number);
    if (!y) return ds;
    const dt = new Date(y, m - 1, d);
    return `${WEEKDAY[dt.getDay()]}, ${MONTH[m - 1]} ${d}`;
  }
  function dayBefore(ds) {
    const [y, m, d] = String(ds).split('-').map(Number);
    const dt = new Date(y, m - 1, d - 1), p = n => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
  }
  function daily(opts = {}) {
    const ds = today();
    const level = LV.dailyLevel ? LV.dailyLevel(ds) : null;
    const rec = data.daily[ds];
    const streakAlive = data.streak?.last === ds || data.streak?.last === dayBefore(ds);
    const streak = streakAlive ? data.streak.count | 0 : 0;
    // siste 7 dager
    const days = [];
    for (let i = 6; i >= 0; i--) {
      let d = ds; for (let j = 0; j < i; j++) d = dayBefore(d);
      const r = data.daily[d], dd = d.split('-').map(Number);
      days.push(`<li class="${r ? 'played' : ''} ${d === ds ? 'today' : ''}"><span>${WEEKDAY[new Date(dd[0], dd[1] - 1, dd[2]).getDay()].slice(0, 3)}</span>
        <i>${r ? [0, 1, 2].map(k => starSvg(k < r.stars, 'tiny')).join('') : '–'}</i></li>`);
    }
    let preview = '';
    if (level && deps.engine?.newGame) {
      try {
        const st = deps.engine.newGame(level);
        preview = `<div class="mini-board" style="--n:${st.N}">${st.grid.flat().map(t => `<i style="--c:${COLOR_HEX[t?.color ?? 0]}"></i>`).join('')}</div>`;
      } catch (e) { preview = ''; }
    }
    const scope = mount('daily', `${topbar('Daily Puzzle', 'home')}
      <article class="card daily-card">
        <p class="eyebrow">${esc(longDate(ds))}</p>
        <h1 class="daily-title">Same board for everyone today</h1>
        ${preview}
        <p class="daily-rules">${level ? `${level.N}×${level.N} · ${level.C} colors · ${level.moves} slides per round · ${level.rounds} rounds` : ''}</p>
        <div class="streak">${ICON.flame}<span>${streak ? `<b>${streak}</b> ${streak === 1 ? 'day' : 'days'} in a row` : 'Start a streak today!'}</span></div>
        <ol class="week">${days.join('')}</ol>
        ${rec ? `<div class="daily-best"><span>Your best today</span><b>${fmt(rec.score)} pts</b><span class="stars-row">${[0, 1, 2].map(k => starSvg(k < rec.stars, 'tiny')).join('')}</span></div>` : ''}
        <div class="result-actions">
          <button class="btn go big" data-act="play" ${level ? '' : 'disabled'}>${ICON.play}<span><b>${rec ? 'Play again' : 'Play the Daily Puzzle'}</b></span></button>
          ${rec ? `<button class="btn" data-act="copy" data-silent="1">${ICON.copy}<span>Copy result</span></button>` : ''}
        </div>
      </article>`, opts);
    wireBack(scope, 'home');
    $(scope, '[data-act=play]').addEventListener('click', () => { if (level) start(level); });
    const cp = $(scope, '[data-act=copy]');
    if (cp && rec) cp.addEventListener('click', async () => {
      const ok = await copyText(shareText(level, rec.score, rec.stars, rec.rounds || []));
      snd(ok ? 'snap' : 'thud');
      cp.querySelector('span').textContent = ok ? 'Copied!' : 'Couldn’t copy';
      later(scope, () => { cp.querySelector('span').textContent = 'Copy result'; }, 2200);
    });
    // brikkene på forhåndsvisningen kommer inn én og én
    $$(scope, '.mini-board i').forEach((x, i) => x.style.setProperty('--d', `${((i % 7) + ((i / 7) | 0)) * 28}ms`));
    return scope;
  }

  // ═══════════════════════════════════════════ BYEN ═══════════════════════════════════════════
  // Pass 3: byen bygges av «hjelpere» (reddede figurer som ikke er brukt ennå). Spilleren velger selv neste prosjekt
  // (2–3 kort med pris). Scenen tegner det som er bygd; prosjektene du kan velge nå står som lyse silhuetter.
  // Kapittel-historiene (CHAPTERS[].story) vises én gang når kapittelet er ferdig, og listes under «Town stories».
  // Uten store.townState (eldre store) vises byen som før: terskler for reddede figurer.
  const TH = 480, GROUND = 236, FRONT = 428;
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
  const latestBuilt = () => { const t = townInfo(); const id = t.built[t.built.length - 1]; return id ? t.projects.find(p => p.id === id) : null; };
  // byens folk som snakker i historiene: fast farge og hette ut fra navnet
  const WHO_HOODS = ['bear', 'bunny', 'cat', 'frog', 'dino', 'unicorn'];
  const nameHash = s => { let h = 7; for (const ch of String(s || '')) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h; };
  // pass7 C2: de seks i byen har faste, gjenkjennelige kjennetegn (hette, farge, antrekk + eget tilbehør tegnet over
  // frontfiguren): ordføreren med flosshatt og kjede, Granny med briller og strikkepinner i knuten, bakeren med kokkelue
  // og forkle, Tilly med hjelm og verktøybelte, Rollo med rød flosshatt og bart, Lou med sixpence og lykt.
  const FOLK_LOOK = {
    mayor: { names: ['Mayor Puff', 'Mayor', 'Puff'], color: 4, hood: 'bear', outfit: { neck: 'bowtie' }, acc: 'mayor', seed: 41 },
    granny: { names: ['Granny Knit', 'Granny'], color: 2, hood: 'cat', outfit: { neck: 'scarf' }, acc: 'granny', seed: 52 },
    baker: { names: ['Baker Bun', 'Baker', 'Bun'], color: 1, hood: 'bunny', outfit: {}, acc: 'baker', seed: 63 },
    tilly: { names: ['Tilly the Builder', 'Tilly'], color: 5, hood: 'dino', outfit: {}, acc: 'tilly', seed: 74 },
    rollo: { names: ['Ringmaster Rollo', 'Rollo', 'Ringmaster'], color: 0, hood: 'bear', outfit: { neck: 'bowtie' }, acc: 'rollo', seed: 85 },
    lou: { names: ['Lamplighter Lou', 'Lou', 'Lamplighter'], color: 3, hood: 'frog', outfit: { hand: 'lantern' }, acc: 'lou', seed: 96 },
  };
  const folkKey = name => {
    const s = String(name || '').trim(); if (!s) return null;
    for (const k in FOLK_LOOK) if (FOLK_LOOK[k].names[0] === s) return k;
    for (const k in FOLK_LOOK) if (FOLK_LOOK[k].names.some(n => n === s || s.split(/\s+/).includes(n))) return k;
    return null;
  };
  // tilbehøret, tegnet i frontfigurens koordinater (hode: 50,29 r 17; ansikt 31,5; kropp 42–75)
  const folkAcc = (k, o = {}) => {
    const by = o.by || 0, hx = o.hx ?? 50, hy = 29 + by, fy = 31.5 + by;
    const top = (X, Y, c1, c2, band) => { const q = (dx, dy) => `${f1(X + dx)},${f1(Y + dy)}`;
      return `<g transform="rotate(-6 ${q(0, 0).replace(',', ' ')})"><ellipse cx="${f1(X)}" cy="${f1(Y)}" rx="15.5" ry="3.6" fill="${c2}"/><path d="M${q(-9.4, 0)}L${q(-10.2, -17)}Q${q(0, -19.4)} ${q(10.2, -17)}L${q(9.4, 0)}Q${q(0, 1.8)} ${q(-9.4, 0)}Z" fill="${c1}"/><path d="M${q(-9.8, -6)}Q${q(0, -4)} ${q(9.8, -6)}L${q(9.6, -1.6)}Q${q(0, .3)} ${q(-9.6, -1.6)}Z" fill="${band}"/><path d="M${q(-6.4, -15)}L${q(-6.1, -8)}" stroke="#fff" stroke-opacity=".35" stroke-width="2.2" stroke-linecap="round"/></g>`; };
    const stache = (col) => `<path transform="translate(${f1(hx)} ${f1(fy + 2.9)})" d="M0,0q-3,-2 -6.6,.1q-2.4,.2 -3.6,-1.8q-.4,3.4 3.4,3.6q3.2,.1 4.6,-1.4q.6,-.3 2.2,0q1.4,1.5 4.6,1.4q3.8,-.2 3.4,-3.6q-1.2,2 -3.6,1.8q-3.6,-2.1 -6.6,-.1Z" fill="${col}"/>`;
    switch (k) {
      case 'mayor': return {
        // pass8 C2: after the Cream Puff Mystery is solved there is still a blob of cream on the hat
        head: top(hx, hy - 13.4, '#2b2633', '#1b1820', '#f4c430') + (gagsDone() ? `<path d="M${f1(hx - 7)},${f1(hy - 31)}q-1,-5 4,-5q2,-4.4 6,-1.4q5,-1 4.4,4q3,3.4 -.8,4.6q-1,4.6 -3,.6q-4,2 -6,-.4q-3.6,1.6 -4.6,-2.4z" fill="#fffdf3" stroke="#e0d3bd" stroke-width=".9"/><circle cx="${f1(hx + 1)}" cy="${f1(hy - 37.4)}" r="2" fill="#ef476f"/>` : ''),
        body: `<path d="M41.2,${f1(44.4 + by)}Q50,${f1(55 + by)} 58.8,${f1(44.4 + by)}" stroke="#f4c430" stroke-width="1.8" fill="none" stroke-dasharray="1.6 1.2"/><circle cx="50" cy="${f1(52.4 + by)}" r="3.6" fill="#f4c430" stroke="#9a6d0c" stroke-width="1"/><path d="M50,${f1(50.4 + by)}l.6,1.3 1.4.2-1 1 .25 1.4-1.25-.65-1.25.65.25-1.4-1-1 1.4-.2z" fill="#fff6c8"/>` };
      case 'granny': {
        let s = '';
        for (const dx of [-4.3, 4.3]) s += `<ellipse cx="${f1(hx + dx)}" cy="${f1(fy - 1)}" rx="3.9" ry="3.6" fill="#ffffff38" stroke="#7a4a2a" stroke-width="1.3"/>`;
        s += `<path d="M${f1(hx - .5)},${f1(fy - 1.6)}q.5,-.9 1,0" stroke="#7a4a2a" stroke-width="1.1" fill="none"/>`;
        return { head: `<path d="M${f1(hx - 7)},${f1(hy - 26)}l14,9M${f1(hx + 7)},${f1(hy - 26)}l-14,9" stroke="#c98b4b" stroke-width="1.6" stroke-linecap="round"/><circle cx="${f1(hx - 7.2)}" cy="${f1(hy - 26.2)}" r="1.5" fill="#ef476f"/><circle cx="${f1(hx + 7.2)}" cy="${f1(hy - 26.2)}" r="1.5" fill="#48b7f8"/><circle cx="${f1(hx)}" cy="${f1(hy - 20)}" r="5.6" fill="#e4e0ea" stroke="#b6afc0" stroke-width="1"/><path d="M${f1(hx - 3)},${f1(hy - 21.5)}q3,-2 6,0" stroke="#fff" stroke-width="1" fill="none"/>`, face: s };
      }
      case 'baker': {
        const y = hy - 11, P = [[-8.2, -10.4, 7], [0, -14.6, 8.4], [8.2, -10.4, 7], [-4.2, -6.6, 5.8], [4.2, -6.6, 5.8]];
        return {
          head: P.map(([dx, dy, r]) => `<circle cx="${f1(hx + dx)}" cy="${f1(y + dy)}" r="${f1(r + 1)}" fill="#cfc6b6"/>`).join('') + P.map(([dx, dy, r]) => `<circle cx="${f1(hx + dx)}" cy="${f1(y + dy)}" r="${r}" fill="#fffdf8"/>`).join('') + `<path d="M${f1(hx - 12.4)},${f1(y - 5.6)}h24.8v6q-12.4,2.4 -24.8,0Z" fill="#f4efe6" stroke="#cfc6b6" stroke-width="1"/><circle cx="${f1(hx + 6)}" cy="${f1(y - 16)}" r="1.4" fill="#f4dcb0"/>`,
          body: `<path d="M42.4,${f1(50 + by)}h15.2l1.6,18q-9,4.4 -18.4,0Z" fill="#fffdf8" stroke="#d8cfbf" stroke-width="1"/><path d="M42.6,${f1(50 + by)}L39.4,${f1(43.6 + by)}M57.4,${f1(50 + by)}L60.6,${f1(43.6 + by)}" stroke="#fffdf8" stroke-width="1.8"/><rect x="45.6" y="${f1(57 + by)}" width="8.8" height="5.4" rx="1.6" fill="none" stroke="#d8cfbf" stroke-width="1"/><circle cx="47" cy="${f1(53 + by)}" r="1.1" fill="#f4dcb0" opacity=".9"/>` };
      }
      case 'tilly': {
        const y = hy - 8.4;
        return {
          head: `<ellipse cx="${f1(hx)}" cy="${f1(y)}" rx="20.6" ry="3.6" fill="#d99b00"/><path d="M${f1(hx - 16.8)},${f1(y)}Q${f1(hx - 17.2)},${f1(y - 19)} ${f1(hx)},${f1(y - 19.4)}Q${f1(hx + 17.2)},${f1(y - 19)} ${f1(hx + 16.8)},${f1(y)}Q${f1(hx)},${f1(y + 2.2)} ${f1(hx - 16.8)},${f1(y)}Z" fill="#ffcf1f"/><path d="M${f1(hx)},${f1(y - 19)}V${f1(y + 1)}" stroke="#f2b400" stroke-width="4.4"/><path d="M${f1(hx - 12.6)},${f1(y - 10.6)}q3,-5 8,-6.2" stroke="#fff6c2" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/>`,
          body: `<path d="M35.4,${f1(64 + by)}Q50,${f1(69.6 + by)} 64.6,${f1(64 + by)}l.5,4q-15,5.6 -30.2,0Z" fill="#8a5a3b"/><rect x="47.4" y="${f1(64.4 + by)}" width="5.2" height="4.6" rx="1" fill="#f4c430" stroke="#6a4024" stroke-width=".8"/><path d="M60,${f1(66 + by)}v8M57.4,${f1(66 + by)}h5.2" stroke="#6b6f80" stroke-width="2.2" stroke-linecap="round"/>` };
      }
      case 'rollo': return {
        head: top(hx, hy - 13.4, '#d93a5a', '#8e1f38', '#f4c430'),
        face: stache('#3a1f1a'),
        body: `<circle cx="46.6" cy="${f1(52 + by)}" r="1.5" fill="#f4c430"/><circle cx="53.4" cy="${f1(52 + by)}" r="1.5" fill="#f4c430"/><circle cx="46.6" cy="${f1(59 + by)}" r="1.5" fill="#f4c430"/><circle cx="53.4" cy="${f1(59 + by)}" r="1.5" fill="#f4c430"/>` };
      case 'lou': {
        const y = hy - 12.6;
        return { head: `<path d="M${f1(hx - 15.6)},${f1(y + 3)}Q${f1(hx - 15)},${f1(y - 9)} ${f1(hx)},${f1(y - 9.4)}Q${f1(hx + 16)},${f1(y - 9)} ${f1(hx + 16)},${f1(y + 2)}Q${f1(hx)},${f1(y + .4)} ${f1(hx - 15.6)},${f1(y + 3)}Z" fill="#5a6478"/><path d="M${f1(hx - 15.4)},${f1(y + 2.6)}Q${f1(hx - 4)},${f1(y + 7.6)} ${f1(hx + 4)},${f1(y + 4.2)}Q${f1(hx - 6)},${f1(y + 1.6)} ${f1(hx - 15.4)},${f1(y + 2.6)}Z" fill="#3c4456"/><circle cx="${f1(hx)}" cy="${f1(y - 9.2)}" r="1.6" fill="#3c4456"/><path d="M${f1(hx - 9)},${f1(y - 4)}q5,-3.4 11,-3" stroke="#8792a8" stroke-width="1.4" fill="none" stroke-linecap="round"/>` };
      }
    }
    return {};
  };
  // en av de seks som frontfigur (pose som F.fig); ukjente navn: sjelden figur med samme navn, ellers hash som før
  const folkSvg = (name, pose = {}) => (F.live ? F.live(() => folkSvg0(name, pose)) : folkSvg0(name, pose));
  const folkSvg0 = (name, pose = {}) => {
    const k = folkKey(name);
    if (k) {
      const L = FOLK_LOOK[k], o = { face: 'happy', shadow: false, ...pose };
      if (k === 'lou' && !o.RH) { o.RH = [66, 64]; o.thumb = null; }              // lykta litt opp
      const a = folkAcc(k, o), base = F.fig(L.color, o, L.seed, { hood: L.hood, plain: true, outfit: { ...L.outfit } });
      const tilt = o.tilt ? ` transform="rotate(${f1(o.tilt)} ${f1(o.hx ?? 50)} ${f1(45 + (o.by || 0))})"` : '';
      // pass9: rendered costumes (pack 'folk', art/folk/folk.py), in the same places as the drawn ones
      if (needPack('folk') && hasSpr(`folk.${k}.head`)) { const at = { x: (o.hx ?? 50) - 50, y: o.by || 0 };
        return base + spr(`folk.${k}.body`, { y: o.by || 0 }) + `<g${tilt}>${spr(`folk.${k}.head`, at)}${k === 'mayor' && gagsDone() ? spr('folk.mayor.cream', { ...at, y: at.y + 2.6 }) : ''}</g>`; }
      return base + (a.body || '') + `<g${tilt}>${a.face || ''}${a.head || ''}</g>`;
    }
    const r = RARES().find(x => x.name === name);
    if (r) return rareFig(r, { shadow: false, ...pose }, 7);
    const h = nameHash(name);
    return F.fig(h % 6, { face: 'happy', shadow: false, ...pose }, h % 97, { hood: WHO_HOODS[(h >>> 3) % 6] });
  };
  const whoFace = name => `<svg class="who-ico" viewBox="22 -9 56 56" aria-hidden="true">${folkSvg(name)}</svg>`;
  const chapterDone = ch => { const ls = LEVELS.filter(l => l.chapter === ch.id); return ls.length > 0 && ls.every(l => (data.levels[l.id]?.stars | 0) > 0); };
  const storyOf = ch => (Array.isArray(ch?.story) ? ch.story.filter(x => x && x.text) : []);
  const storyHtml = (ch, cls = '') => `<div class="story ${cls}">${storyOf(ch).map((l, i) => `<p class="story-line" style="--i:${i}">${whoFace(l.who)}<span><b>${esc(l.who || 'Someone')}</b>${esc(l.text)}</span></p>`).join('')}</div>`;
  const HELPER_ICO = () => `<svg class="helper-ico" viewBox="24 -4 52 54" aria-hidden="true">${F.fig(2, { face: 'happy', shadow: false }, 4, { hood: 'bear' })}</svg>`;

  // ── pass 5 wave 2: byen som panorama ──
  // To rader: bak står de høye byggene på bakken, foran de lave tingene langs promenaden. Hvert bygg har sin egen
  // plass (ingen overlapper), bredden vokser med antall bygg og pynt, og på mobil rulles scenen sideveis.
  // Gående: én gruppe i bakgata (bak forreste rad) og én på promenaden (foran alt).
  const KIND_RX = [['rink', /rink|skat|sled|snow|winter|frost|^ice|\bice\b/], ['houses', /house|home|cottage/], ['bakery', /bak|bread|bun|caf|shop/], ['square', /square|party|plaza/], ['circus', /circus|tent/],
    ['fountain', /fountain/], ['carousel', /carousel|merry/], ['bandstand', /band|music|gazebo/], ['ferris', /ferris|wheel/],
    ['bridge', /bridge|lantern/], ['stage', /stage|festival|theat/], ['garden', /garden|flower|park/], ['balloon', /balloon|airship/],
    ['playground', /play|swing/], ['lighthouse', /lighthouse|tower/]];
  const kindOf = p => {
    if (p && p.__kind) return p.__kind;
    for (const [k, rx] of KIND_RX) if (rx.test(String(p.id).toLowerCase())) return k;
    for (const [k, rx] of KIND_RX) if (rx.test(String(p.name || '').toLowerCase())) return k;
    return 'generic';
  };
  const ROW_OF = { houses: 'B', bakery: 'B', circus: 'B', ferris: 'B', stage: 'B', balloon: 'B', lighthouse: 'B', generic: 'B', clock: 'B', treehouse: 'B', fireworks: 'B',
    square: 'F', garden: 'F', fountain: 'F', carousel: 'F', bandstand: 'F', bridge: 'F', rink: 'F', playground: 'F', statue: 'F', pond: 'F', stall: 'F' };
  // utsnitt rundt bygget: [x0, y0, w, h] relativt til (midten, bunnlinja) – brukes til plass i raden og til kortene
  const KIND_BOX = { houses: [-100, -145, 200, 150], bakery: [-54, -118, 108, 122], square: [-76, -108, 152, 112], circus: [-96, -172, 192, 176],
    fountain: [-64, -90, 128, 106], carousel: [-76, -124, 152, 138], bandstand: [-62, -112, 124, 122], ferris: [-80, -178, 160, 182],
    bridge: [-88, -100, 176, 112], stage: [-72, -124, 144, 128], garden: [-72, -34, 144, 40], balloon: [-46, -170, 92, 174], playground: [-64, -84, 128, 94],
    lighthouse: [-36, -160, 72, 166], rink: [-104, -86, 208, 92], generic: [-50, -110, 100, 114],
    // pynt (pass 5 wave 2)
    statue: [-34, -112, 68, 116], pond: [-84, -44, 168, 50], clock: [-34, -184, 68, 188], fireworks: [-32, -176, 64, 180], treehouse: [-76, -176, 152, 180],
    stall: [-80, -152, 160, 156], lamps: [-22, -96, 44, 100], benches: [-38, -40, 76, 44], flowerbeds: [-64, -34, 128, 38], bunting: [-72, -64, 144, 52], paint: [-34, -62, 68, 66] };
  // pynt: som egne ting i en rad, eller lagt utover hele byen (lykter, benker, blomster, flagg, maling)
  const DECOR_PLACE = { statue: 'F', pond: 'F', clock: 'B', fireworks: 'B', treehouse: 'B' };
  // tegning (x = midten, y = bunnlinja)
  function projArt(kind, x, y, p = {}) {
    if (!p.__drawn && T3.townReady()) { const a = T3.art(kind, x, y, art3(p)); if (a) return a; }
    switch (kind) {
      case 'houses': return houses(x - 94, y, p.__paint);
      case 'bakery': return bakery(x, y);
      case 'square': return festplass(x - 70, y, 140);
      case 'circus': return circusTent(x - 92, y);
      case 'fountain': return fountain(x, y);
      case 'carousel': return carousel(x, y);
      case 'bandstand': return bandstand(x, y);
      case 'ferris': return ferris(x, y);
      case 'bridge': return creek(x, y) + lanternBridge(x, y);
      case 'rink': return iceRink(x, y);
      case 'stage': return festStage(x, y);
      case 'garden': return garden(x, y, true);
      case 'balloon': return balloonPort(x, y);
      case 'playground': return playground(x, y);
      case 'lighthouse': return lighthouse(x, y);
      case 'statue': return statue(x, y);
      case 'pond': return pond(x, y);
      case 'clock': return clockTower(x, y);
      case 'fireworks': return fireworkTower(x, y);
      case 'treehouse': return treehouse(x, y);
      case 'stall': return souvenirStall(x, y, p.__souv || []);
      case 'lamps': return lampPost(x, y);
      case 'benches': return bench(x, y);
      case 'flowerbeds': return garden(x, y, true);
      case 'bunting': return buntingArc(x - 66, x + 66, y - 52, 14);
      case 'paint': return paintPot(x, y);
      default: return cottage(x, y, nameHash(p.id));
    }
  }
  const ROW_GAP = 30, EDGE = 34;
  const art3 = p => ({ tier: p.__tier | 0, gag: !!p.__gag, paint: !!p.__paint, hood: data.hood || 'bear', souv: p.__souv || [], souvArt: SOUV_ART, mini: !!p.__mini });
  const eveNow = () => { const h = new Date().getHours(); return h >= 18 || h < 7; };
  // info = townInfo() (+ decor, souvenirs) -> {W, items:[{p, kind, row, x, y, state:'built'|'ghost', decor?}]}
  function townLayout(info, minW = 640) {
    const built = new Set(info.built), avail = new Set(info.available.map(p => p.id));
    const rows = { B: [], F: [] };
    for (const p of info.projects) {
      const state = built.has(p.id) ? 'built' : avail.has(p.id) ? 'ghost' : null;
      if (!state) continue;
      const kind = kindOf(p);
      rows[ROW_OF[kind] || 'B'].push({ p, kind, state });
    }
    for (const id of info.decor || []) if (DECOR_PLACE[id]) rows[DECOR_PLACE[id]].push({ p: { id: 'decor-' + id, name: '' }, kind: id, state: 'built', decor: true });
    if ((info.souvenirs || []).length) rows.F.push({ p: { id: 'stall', name: 'Souvenir Stall', __souv: info.souvenirs }, kind: 'stall', state: 'built', decor: true });
    const widthOf = L => L.reduce((a, o) => a + KIND_BOX[o.kind][2], 0) + ROW_GAP * Math.max(0, L.length - 1);
    const W = Math.max(minW, Math.ceil(Math.max(widthOf(rows.B), widthOf(rows.F)) + EDGE * 2));
    const items = [];
    for (const r of ['B', 'F']) {
      const L = rows[r]; if (!L.length) continue;
      const w = widthOf(L), slack = Math.max(0, W - EDGE * 2 - w), e = Math.min(150, slack / (L.length + 1));
      // forreste rad forskjøvet litt, så den ikke står rett foran den bakre
      let cx = (W - (w + e * (L.length - 1))) / 2 + (r === 'F' && slack > 80 ? Math.min(40, slack / 8) * (L.length % 2 ? 1 : -1) : 0);
      for (const o of L) {
        const b = KIND_BOX[o.kind];
        items.push({ ...o, row: r, x: f1(cx - b[0]), y: r === 'B' ? GROUND : FRONT });
        cx += b[2] + ROW_GAP + e;
      }
    }
    return { W, items };
  }
  const townDefs = `<defs>
      <linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky1"/><stop offset="1" class="sky2"/></linearGradient>
      <linearGradient id="tgrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="grass1"/><stop offset="1" class="grass2"/></linearGradient>
      <pattern id="tstripe" width="24" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#ef476f"/><rect x="12" width="12" height="10" fill="#fff6ea"/></pattern>
      <pattern id="tstripe2" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#48b7f8"/><rect x="10" width="10" height="10" fill="#fff6ea"/></pattern>
      <pattern id="tstripe3" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="8" height="10" fill="#1fc98e"/><rect x="8" width="8" height="10" fill="#fff6ea"/></pattern>
      <filter id="tstone" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".24 .46 .1 0 .2  .24 .46 .1 0 .19  .24 .46 .1 0 .18  0 0 0 1 0"/></filter>
    </defs>`;
  // skilt foran en planlagt tomt: navn og pris
  // skilt over en planlagt tomt (navn og pris) og en stiplet tomt på bakken
  function plotSign(o, part, sel) {        // pass8 C2: part 'plot' = the marked ground, 'box' = the sign's rectangle, else the sign itself
    const p = o.p, b = KIND_BOX[o.kind] || KIND_BOX.generic, name = String(p.name || ''), w = Math.max(96, Math.min(190, name.length * 9.6 + 26));
    const top = Math.max(52, o.y + b[1] - 6);
    if (part === 'box') return { x0: o.x - w / 2, x1: o.x + w / 2, y0: top - 44, y1: top };
    if (part === 'plot') return `<ellipse class="plot" cx="${o.x}" cy="${o.y - 2}" rx="${f1(b[2] / 2 - 4)}" ry="9"/>`;
    { const b3 = T3.townReady() && T3.sign(0, 0, w, sel); if (b3) return `<g class="tsign t3-sign" transform="translate(${o.x},${f1(top)})">${b3}<text class="tsign-n" x="0" y="-25" text-anchor="middle">${esc(name)}</text>
      <text class="tsign-s" x="0" y="-10" text-anchor="middle">${fmt(p.cost | 0)} helpers</text></g>`; }
    return `<g class="tsign" transform="translate(${o.x},${f1(top)})"><path d="M0,0v8" stroke="#8a6a4a" stroke-width="4" stroke-linecap="round"/>
      <rect x="${f1(-w / 2)}" y="-44" width="${f1(w)}" height="44" rx="9" fill="#fff6ea" stroke="#a86c3c" stroke-width="3"/>
      <text class="tsign-n" x="0" y="-25" text-anchor="middle">${esc(name)}</text>
      <text class="tsign-s" x="0" y="-8" text-anchor="middle">${fmt(p.cost | 0)} helpers</text></g>`;
  }
  // pass6 C2: byggenes oppgraderinger (store.UPGRADES, tre nivåer) synes i byen – egne tillegg for noen bygg, ellers lys,
  // vimpler og en stjerne. upTier(id) -> 0..3
  const upTier = id => { if (!fnS('upgradeTier')) return 0; try { return S.upgradeTier(data, id) | 0; } catch (e) { return 0; } };
  function upgradeArt(kind, x, y, tier) {
    const b = KIND_BOX[kind] || KIND_BOX.generic, L = x + b[0] + 8, R = x + b[0] + b[2] - 8, top = y + b[1] + 4;
    let s = '<g class="upg">';
    const bulbs = (x0, x1, yy, sag = 10) => { let o = `<path d="M${f1(x0)},${f1(yy)} Q${f1((x0 + x1) / 2)},${f1(yy + sag)} ${f1(x1)},${f1(yy)}" fill="none" stroke="#4a2f52" stroke-width="1.2"/>`;
      for (let i = 0; i <= 8; i++) { const k = i / 8, bx = x0 + (x1 - x0) * k, by = yy + sag * 2 * k * (1 - k) * 2 * .5 * 2; o += `<circle class="bulb" style="--i:${i}" cx="${f1(bx)}" cy="${f1(by + 2)}" r="2.6"/>`; } return o; };
    if (kind === 'houses') {
      if (tier >= 1) for (const dx of [0, 62, 128]) s += `<rect x="${x - 94 + dx + 6}" y="${y - 58}" width="42" height="6" rx="2" fill="#8a5a2b"/><circle cx="${x - 94 + dx + 12}" cy="${y - 60}" r="3" fill="#ef476f"/><circle cx="${x - 94 + dx + 26}" cy="${y - 61}" r="3" fill="#ffc43d"/><circle cx="${x - 94 + dx + 40}" cy="${y - 60}" r="3" fill="#ef476f"/>`;
      if (tier >= 2) s += `<g class="smoke"><circle cx="${x - 60}" cy="${y - 128}" r="6"/><circle cx="${x + 4}" cy="${y - 150}" r="7"/><circle cx="${x + 64}" cy="${y - 122}" r="6"/></g>`;
      if (tier >= 3) for (const [dx, h] of [[0, 86], [62, 108], [128, 80]]) s += `<ellipse cx="${x - 94 + dx + 27}" cy="${y - h - 32}" rx="9" ry="5" fill="#3f9a52"/><circle cx="${x - 94 + dx + 24}" cy="${y - h - 35}" r="2.4" fill="#ef476f"/>`;
    } else if (kind === 'bakery') {
      if (tier >= 1) s += `<ellipse cx="${x + 30}" cy="${y - 4}" rx="9" ry="5" fill="#d98a3c"/><ellipse cx="${x + 40}" cy="${y - 4}" rx="7" ry="4" fill="#e6a050"/>`;
      if (tier >= 2) s += `<g transform="translate(${x - 58},${y - 20}) rotate(-30)"><rect x="-4" y="-7" width="26" height="14" rx="5" fill="#6b5a70"/><circle cx="24" cy="0" r="4.5" fill="#fff6ea" stroke="#c98b4b"/></g>`;
      if (tier >= 3) s += `<g opacity=".85"><ellipse cx="${x + 30}" cy="${y - 150}" rx="26" ry="11" fill="#e8c39a"/><ellipse cx="${x + 46}" cy="${y - 158}" rx="14" ry="9" fill="#e8c39a"/></g>`;
    } else if (kind === 'rink') {
      if (tier >= 2) s += `<g><rect x="${x - 128}" y="${y - 40}" width="34" height="30" rx="3" fill="#a86c3c"/><path d="M${x - 132},${y - 38}L${x - 111},${y - 56}L${x - 90},${y - 38}Z" fill="#ef476f"/><rect x="${x - 120}" y="${y - 30}" width="14" height="10" rx="2" class="win"/><circle cx="${x - 103}" cy="${y - 16}" r="4" fill="#fff6ea" stroke="#8a5a2b"/></g>`;
      if (tier >= 3) s += `<path d="M${x},${y - 96}v12" stroke="#4a2f52" stroke-width="1.4"/><circle class="disco" cx="${x}" cy="${y - 78}" r="8" fill="#cfd8e6" stroke="#7d8aa3" stroke-width="1.4"/><path d="M${x - 6},${y - 80}h12M${x - 7},${y - 75}h14M${x},${y - 86}v16" stroke="#fff" stroke-width=".8"/>`;
    } else if (kind === 'bandstand') {
      if (tier >= 1) s += `<path d="M${x - 40},${y - 28}l10,-4v8z" fill="#f4c430" stroke="#b8741a"/>`;
      if (tier >= 2) s += `<ellipse cx="${x + 34}" cy="${y - 20}" rx="9" ry="6" fill="#ef476f" stroke="#a42c4e" stroke-width="1.4"/><ellipse cx="${x + 34}" cy="${y - 24}" rx="9" ry="3" fill="#fff6ea"/>`;
      if (tier >= 3) s += bulbs(x - 62, x + 62, y - 74, 8);
    } else {
      if (tier >= 1) s += bulbs(L, R, top + 10, 12);
      if (tier >= 2) for (const fx of [L + 4, R - 4]) s += `<path d="M${f1(fx)},${f1(top + 30)}V${f1(top - 4)}" stroke="#6b4226" stroke-width="2.4"/><path class="pennant" d="M${f1(fx)},${f1(top - 4)}l14,4l-14,5z" fill="${COLOR_HEX[(Math.round(fx) >> 3) % 6]}"/>`;
      if (tier >= 3) s += `<g transform="translate(${f1(x)},${f1(top - 10)})"><path class="lg-spark upg-star" d="M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10z" fill="#ffc43d"/></g>`;
    }
    return s + '</g>';
  }
  // info = townInfo() + {decor, souvenirs}; L = townLayout(...); opts.just = nettopp bygd (vokser opp), opts.sel = valgt plan
  function townScene(info, L, opts = {}) {
    if (T3.townReady()) return townScene3(info, L, opts);
    const W = L.W, own = new Set(info.decor || []), paint = own.has('paint');
    let s = `${townDefs}<rect width="${W}" height="${TH}" fill="url(#tsky)"/><circle class="sun" cx="${W - 90}" cy="64" r="30"/><g class="clouds">`;
    for (let i = 0, n = Math.max(2, Math.round(W / 300)); i < n; i++) {
      const cx = 80 + i * (W - 120) / Math.max(1, n - 1) + (hash(i, 9) % 60) - 30, cy = 36 + hash(i, 4) % 44, k = .7 + (hash(i, 2) % 5) * .1;
      s += `<g class="cloud c${1 + i % 2}"><ellipse cx="${f1(cx)}" cy="${cy}" rx="${f1(36 * k)}" ry="${f1(13 * k)}"/><ellipse cx="${f1(cx + 24 * k)}" cy="${f1(cy - 9 * k)}" rx="${f1(22 * k)}" ry="${f1(15 * k)}"/></g>`;
    }
    s += '</g>';
    // bakker over hele bredden
    let h2 = `M0,${GROUND - 40}`, h1 = `M0,${GROUND - 16}`;
    for (let x = 0, i = 0; x < W; x += 260, i++) { h2 += ` Q${x + 130},${GROUND - 96 + (i % 2) * 30} ${x + 260},${GROUND - 46 - (i % 3) * 6}`; h1 += ` Q${x + 130},${GROUND - 50 + (i % 2) * 14} ${x + 260},${GROUND - 18}`; }
    s += `<path class="hill2" d="${h2} V${GROUND + 2} H0Z"/><path class="hill1" d="${h1} V${GROUND + 2} H0Z"/>`;
    if (own.has('bunting')) for (let x = 20; x < W - 40; x += 210) s += `<g class="cull" data-x0="${x}" data-x1="${Math.min(W - 10, x + 190)}">${buntingArc(x, Math.min(W - 10, x + 190), GROUND - 150 + (hash(x, 3) % 20), 22)}</g>`;
    const one = o => {
      let art = projArt(o.kind, o.x, o.y, paint ? { ...o.p, __paint: true } : o.p);
      if (o.state === 'built' && !o.decor) { const tier = upTier(o.p.id); if (tier) art += upgradeArt(o.kind, o.x, o.y, tier); if (gagsDone()) art += gagArt(o.kind, o.x, o.y); }
      const bx = KIND_BOX[o.kind] || KIND_BOX.generic, cx0 = f1(o.x + bx[0] - 30), cx1 = f1(o.x + bx[0] + bx[2] + 30), cu = `data-x0="${cx0}" data-x1="${cx1}"`;
      if (o.state === 'built') return o.p.id === opts.just ? `<g class="pj cull just" ${cu} data-pid="${esc(o.p.id)}" style="transform-origin:${o.x}px ${o.y}px">${art}</g>` : `<g class="pj cull" ${cu} data-pid="${esc(o.p.id)}">${art}</g>`;
      if (opts.ghosts === false) return '';
      // pass8 C2: signs are drawn in front of the walkers behind them, so name and price can always be read (walkers avoid standing there)
      signsF += `<g class="ghost-sign ${opts.sel === o.p.id ? 'sel' : ''}">${plotSign(o)}</g>`;
      return `<g class="ghost ${opts.sel === o.p.id ? 'sel' : ''}" data-pid="${esc(o.p.id)}"><g class="ghost-sil" aria-hidden="true">${art}</g>${plotSign(o, 'plot')}</g>`;
    };
    let signsF = '';
    const row = r => L.items.filter(o => o.row === r).map(one).join('');
    s += row('B');
    const rowF = row('F');
    s += `<rect y="${GROUND}" width="${W}" height="${TH - GROUND}" fill="url(#tgrass)"/>
      <path class="road" d="M0,${GROUND + 12} C${W * .3},${GROUND + 4} ${W * .6},${GROUND + 22} ${W},${GROUND + 10} V${GROUND + 96} C${W * .6},${GROUND + 108} ${W * .3},${GROUND + 88} 0,${GROUND + 100}Z"/>`;
    if (own.has('lamps')) for (let x = 70; x < W - 30; x += 170) s += lampPost(x, GROUND + 14);
    s += '<g class="walkers wb"></g>';
    s += `<path class="prom" d="M0,${FRONT - 6} C${W * .35},${FRONT - 12} ${W * .65},${FRONT} ${W},${FRONT - 8} V${TH} H0Z"/>`;
    s += rowF + signsF;
    if (own.has('benches')) {
      const fr = L.items.filter(o => o.row === 'F').sort((a, b) => a.x - b.x), xs = [];
      for (let i = 0; i + 1 < fr.length; i++) { const a = fr[i].x + KIND_BOX[fr[i].kind][0] + KIND_BOX[fr[i].kind][2], b = fr[i + 1].x + KIND_BOX[fr[i + 1].kind][0]; if (b - a > 60) xs.push((a + b) / 2); }
      if (!xs.length) xs.push(W * .25, W * .75);
      for (const x of xs) s += bench(f1(x), FRONT + 6);
    }
    if (own.has('flowerbeds')) {
      const fl = (x, y, c) => `<g class="flower"><path d="M${x},${y}v-9" stroke="#2f8a4a" stroke-width="2"/><circle cx="${x}" cy="${y - 11}" r="4.4" fill="${c}"/><circle cx="${x}" cy="${y - 11}" r="1.6" fill="#fff3c4"/></g>`;
      for (let i = 0, x = 12; x < W; i++, x += 34 + (i % 3) * 6) s += fl(x, TH - 3 - (i % 2) * 4, COLOR_HEX[(i * 5) % 6]);
    }
    s += '<g class="walkers wf"></g>';
    return s;
  }
  // pass9 TOWN: the same town with rendered sprites: sky and hills, ground, trees in the gaps, back row, street, meadow, front row
  function townScene3(info, L, opts = {}) {
    const W = L.W, own = new Set(info.decor || []), paint = own.has('paint'), gag = gagsDone(), box = o => KIND_BOX[o.kind] || KIND_BOX.generic;
    const cull = (a, b, g) => (g ? `<g class="cull" data-x0="${f1(a)}" data-x1="${f1(b)}">${g}</g>` : ''), span = (r, m) => L.items.filter(o => o.row === r).map(o => [o.x + box(o)[0] - m, o.x + box(o)[0] + box(o)[2] + m]);
    let signsF = '', s = townDefs.replace('</defs>', T3.defs() + '</defs>') + T3.sky(W, TH, GROUND);
    if (own.has('bunting')) for (let x = 20; x < W - 40; x += 210) { const e = Math.min(W - 10, x + 190); s += cull(x, e, T3.bunting(x, e, GROUND - 158 + (hash(x, 3) % 20), 22)); }
    const one = o => {
      const q = { ...o.p, __paint: paint, __gag: gag && !o.decor && o.state === 'built', __tier: o.state === 'built' && !o.decor ? upTier(o.p.id) : 0 }, art = projArt(o.kind, o.x, o.y, q), b = box(o);
      if (o.state === 'built') return `<g class="pj cull${o.p.id === opts.just ? ' just' : ''}" data-x0="${f1(o.x + b[0] - 50)}" data-x1="${f1(o.x + b[0] + b[2] + 50)}" data-pid="${esc(o.p.id)}"${o.p.id === opts.just ? ` style="transform-origin:${o.x}px ${o.y}px"` : ''}>${T3.glowFloor(o.kind, o.x, o.y, b[2], q.__tier)}${art}</g>`;
      if (opts.ghosts === false) return '';
      const sel = opts.sel === o.p.id;
      signsF += `<g class="ghost-sign ${sel ? 'sel' : ''}">${plotSign(o, null, sel)}</g>`;
      return `<g class="ghost ${sel ? 'sel' : ''} cull" data-x0="${f1(o.x + b[0] - 50)}" data-x1="${f1(o.x + b[0] + b[2] + 50)}" data-pid="${esc(o.p.id)}">${T3.item('plot', o.x, o.y - 3, { sx: f1(b[2] / 132 * 100) / 100, s: 1 })}<g class="ghost-sil" aria-hidden="true">${T3.plan(o.kind, o.x, o.y) || art}</g></g>`;
    };
    const row = r => L.items.filter(o => o.row === r).map(one).join('');
    s += T3.ground(W, GROUND) + T3.trees(W, GROUND - 3, span('B', 2), 5) + row('B');
    if (own.has('lamps')) for (let x = 70; x < W - 30; x += 170) s += cull(x - 60, x + 60, T3.lampPool(x, GROUND + 18) + T3.item('lamp', x, GROUND + 14) + T3.lampHalo(x, GROUND - 70));
    let benches = '';
    if (own.has('benches')) {
      const bk = L.items.filter(o => o.row === 'B').sort((a, b) => a.x - b.x), xs = [];      // at the kerb, between two buildings
      for (let i = 0; i + 1 < bk.length; i++) xs.push((bk[i].x + box(bk[i])[0] + box(bk[i])[2] + bk[i + 1].x + box(bk[i + 1])[0]) / 2);
      const ok = xs.filter((x, i) => i > 2 && i % 2); if (!ok.length) ok.push(xs.length ? xs[xs.length - 1] : W * .3);      // (the oven, the slide and the cannon stand in the first gaps)
      for (const x of ok) { const l = 70 + Math.round((x - 70) / 170) * 170, bx = own.has('lamps') && Math.abs(x - l) < 44 ? l + (x < l ? -44 : 44) : x; benches += cull(bx - 50, bx + 50, T3.item('bench', f1(bx), GROUND + 17)); }
    }
    s += benches + '<g class="walkers wb"></g>' + T3.meadow(W, FRONT - 70, span('F', 0));
    s += row('F') + signsF;
    if (own.has('flowerbeds')) for (let i = 0, x = 12; x < W; i++, x += 30 + (i % 3) * 6) s += T3.item('fl' + (i * 5) % 6, x, TH - 1 - (i % 2) * 4);
    return s + '<g class="walkers wf"></g>';
  }
  // lite bilde av ett prosjekt eller én pynt (til kortene)
  function projMini(p, cls = 'proj-art') {
    if (T3.townReady()) { const m = T3.mini(kindOf(p), art3({ ...p, __souv: p.__souv }), cls); if (m) return m; }
    const k = kindOf(p), [x0, y0, w, h] = KIND_BOX[k] || KIND_BOX.generic, pad = 6;
    return `<svg class="${cls} tmini" viewBox="${x0 - pad} ${y0 - pad} ${w + pad * 2} ${h + pad * 2}" aria-hidden="true">${k === 'statue' ? townDefs : ''}${projArt(k, 0, 0, { ...p, __mini: true })}</svg>`;
  }
  // pynt og suvenirer (feature-detect mot store)
  const decorInfo = () => { if (!fnS('decorState')) return null; try { return S.decorState(data); } catch (e) { console.error(e); return null; } };
  const souvenirIds = () => Object.entries(data.souvenirs || {}).filter(([, n]) => (n | 0) > 0).map(([id]) => id);
  const DECOR_LIST = () => (Array.isArray(S.DECORATIONS) ? S.DECORATIONS : []);
  // gående: de siste reddede (navn, hvor, replikk, kjæledyr) – n vokser med hvor mange som bor i byen
  function folkList(n) {
    let out = [];
    if (fnS('townFolk')) { try { out = S.townFolk(data, n) || []; } catch (e) { console.error(e); out = []; } }
    if (!out.length) {
      const people = data.people || [], tot = people.reduce((a, b) => a + Math.max(0, b | 0), 0);
      for (let i = 0; i < n && tot; i++) {
        let x = hash(i, 31) % tot, c = 0; for (; c < 6; c++) { x -= Math.max(0, people[c] | 0); if (x < 0) break; }
        out.push({ id: -1 - i, name: '', color: Math.min(5, c), hood: data.hood || 'bear', where: 'Rescued on the board', line: '', pet: null, old: true });
      }
    }
    return out;
  }
  // pass6 C2: 6 gående i starten, opp til 14 med mange reddede (ytelse: bare de i utsnittet tegnes)
  const walkerCount = (total, W) => (total ? clamp(Math.round(6 + Math.log2(1 + total / 300) * 1.7), 4, Math.min(14, Math.round(W / 40))) : 0);

  // pass6 C2: bysbarnas løpende gags (B2: deps.lines.townGag / gagPayoffs) – ett trinn per kapittel, utbetaling når L48 er vunnet
  function townTalk() {
    try {
      const L = deps.lines, G = L?.townGags; if (!G || typeof L.townGag !== 'function') return '';
      const won = Object.keys(data.levels || {}).filter(id => (data.levels[id]?.stars | 0) > 0).map(Number).filter(n => n > 0 && n < 1000);
      const best = won.length ? Math.max(...won) : 0; if (best < 1) return '';
      const lastId = Math.max(48, ...LEVELS.filter(l => !l.tour && !l.daily && (l.id | 0) < 1000).map(l => l.id | 0));
      const pays = typeof L.gagPayoffs === 'function' ? (L.gagPayoffs(best, lastId) || []) : [];
      const chNow = (CHAPTERS.find(c => LEVELS.some(l => l.chapter === c.id && (l.id | 0) === best + 1)) || CHAPTERS.find(c => LEVELS.some(l => l.chapter === c.id && (l.id | 0) === best)) || { id: 1 }).id | 0;
      const rows = Object.keys(G).map(who => { const p = pays.find(x => x.who === who);
        return p ? `<li class="tk-done">${whoFace(who)}<div><b>${esc(who)}</b> <span class="tk-t">${esc(p.payoffTitle || 'Solved!')}</span><p>${esc(p.text)}</p></div></li>`
          : `<li>${whoFace(who)}<div><b>${esc(who)}</b> <span class="tk-t">${esc(G[who].title || '')}</span><p>“${esc(L.townGag(who, chNow))}”</p></div></li>`; }).join('');
      // pass7 C2: ser trykkbar ut – ansiktene i en rad, en smakebit og en pil
      const whos = Object.keys(G), w0 = whos[0], tease = w0 ? (pays.find(x => x.who === w0)?.payoffTitle || G[w0].title || '') : '';
      return rows ? `<details class="card town-talk"><summary><span class="tk-faces" aria-hidden="true">${whos.slice(0, 6).map(w => whoFace(w)).join('')}</span><span class="tk-sum"><span class="sub-h">${pays.length ? 'Town talk · all solved!' : 'Town talk'}</span><small>${pays.length ? 'The punchlines are in' : `What the town is buzzing about · chapter ${chNow}`}${tease ? ` · ${esc(String(w0).split(' ').pop())}: ${esc(tease)}` : ''}</small></span><span class="tk-chev" aria-hidden="true">›</span></summary><ul>${rows}</ul></details>` : '';
    } catch (e) { return ''; }
  }

  // pass9 TOWN: while the home screen rests, the town's pictures are made for the town as it is now, so that it opens at once.
  // The size of the pane is worked out from the stylesheet; a wrong guess only means that the town makes them itself.
  let baked = '';
  async function prebakeTown(scope) {
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    try {
      const inf = { ...townInfo(), decor: decorInfo()?.owned || [], souvenirs: souvenirIds() }; if (inf.souvenirs.length) await T3.loadSouv();
      needPack('folk'); needPack('pets'); for (const hd of new Set(folkList(14).map(f => f.hood))) F.figReady(hd); if (inf.built.length) { for (const hd of ['bear', 'cat', 'dino', 'frog']) F.figReady(hd); needPack('outfit'); needPack('rare'); }      // the sheets the townsfolk need: arriving later, each one would redraw everybody
      await T3.townCut(); if (cur !== scope || !T3.townReady()) return;
      T3.townMode(eveNow());
      const h = Math.round(clamp(innerHeight * .4, 230, 340)), cw = Math.round(Math.min(innerWidth, 940) - 2 * Math.max(innerWidth * .04, 14) - 2), L = townLayout(inf, Math.ceil(TH * cw / h));
      const html = townScene(inf, L, { sel: null }) + (myBirthday() ? partyDeco(L) : ''), scale = Math.min(2.4, h / TH * (devicePixelRatio || 1)), key = `${scale}|${html}`;
      if (baked === key || flatFor(key)) return; baked = key;
      box.setAttribute('class', 'town t3 t3-warm'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;overflow:hidden';
      box.innerHTML = `<g class="town-scene">${html}</g>`; document.body.appendChild(box);
      await flatten(box.firstChild, { W: L.W, H: TH, scale, key, alive: () => box.isConnected && cur === scope });
      box.remove(); if (cur !== scope) { baked = ''; return; }
      // drawing them once here is enough: sprites.js then cuts out the pieces they need (LOAD: the sheets themselves do not stay unpacked)
      for (const f of [() => folkList(14).filter(f => f.name).slice(0, 6).forEach(f => folkFig(f, { face: 'happy', shadow: false })), ...inf.available.map(p => () => projMini(p)), () => whoFace('Mayor Puff')]) {
        await new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 200))); if (cur !== scope) return; try { f(); } catch (e) { console.warn(e); } await cutsDone(); }
    } catch (e) { console.error(e); } finally { box.remove(); }
  }

  function town(opts = {}) {
    const info0 = townInfo();
    const total = data.totalRescued | 0, people = data.people || [];
    const doneCh = CHAPTERS.filter(ch => storyOf(ch).length && chapterDone(ch));
    const nSouv = souvenirIds().length, tourOn = tourUnlocked();
    const bdays = Array.isArray(data.birthdays) ? data.birthdays : [];
    const scope = mount('town', `${topbar('Town', 'home', `<span class="pill helpers-pill" title="${info0.modern ? 'Helpers ready to build' : 'Rescued figures'}">${HELPER_ICO()}<b data-t="helpers">${fmt(info0.helpers)}</b>&nbsp;${info0.modern ? (info0.helpers === 1 ? 'helper' : 'helpers') : 'rescued'}</span>`)}
      <div class="town-wrap">
        <div class="town-pan" tabindex="0" aria-label="The town – swipe to look around">
          <svg class="town" viewBox="0 0 640 ${TH}" role="img" aria-label="The town: ${esc(info0.built.map(id => info0.projects.find(p => p.id === id)?.name).filter(Boolean).join(', ') || 'nothing built yet')}">
            <g class="town-scene"></g><g class="town-fx"></g>
          </svg>
        </div>
        <button class="pan-btn pan-l" type="button" aria-label="Look left" hidden>‹</button>
        <button class="pan-btn pan-r" type="button" aria-label="Look right" hidden>›</button>
        <p class="town-banner" aria-live="polite" hidden></p>
        <div class="folk-card" role="dialog" aria-label="Townsfolk" hidden></div>
        ${total && !lsGet(SKEY + '-towntip') ? '<p class="town-tip">Tap someone to say hi!</p>' : total ? '' : '<p class="town-empty">Rescue figures in the levels and they’ll move in here!</p>'}
      </div>
      <ul class="town-tally" aria-label="Rescued so far: ${fmt(total)}"><li class="tt-tot"><b>${fmt(total)}</b><small>rescued</small></li>${COLOR_HEX.map((c, i) => `<li title="${COLOR_PL[i]}"><svg viewBox="25 -6 50 50" aria-hidden="true">${F.fig(i, { face: 'happy', shadow: false }, 5 + i, look())}</svg><b>${(people[i] | 0) >= 10000 ? `${Math.round((people[i] | 0) / 1000)}k` : fmt(people[i] || 0)}</b><span class="sr">${COLOR_PL[i]}</span></li>`).join('')}</ul>
      <div class="card town-folk tf-newest"><div class="newest"></div></div>
      <section class="card town-card" aria-label="Build"></section>
      ${doneCh.length ? (() => { const ch = doneCh[doneCh.length - 1]; return `<section class="card town-stories"><h3 class="sub-h">Town stories</h3>
        <div class="story-item story-latest"><p class="story-head"><span class="ch-num" style="--ch:${chColor(ch)}">${ch.id}</span><b>${esc(ch.name)}</b></p>${storyHtml(ch)}</div>
        ${doneCh.length > 1 ? `<button class="btn small all-stories" data-act="stories">All stories (${doneCh.length}) <span aria-hidden="true">›</span></button>` : ''}</section>
        ${doneCh.length > 1 ? `<div class="sheet stories-sheet" hidden><div class="sheet-card" role="dialog" aria-modal="true" aria-label="All town stories"><h3>Town stories</h3>
          <div class="stories-scroll">${doneCh.slice().reverse().map((c, i) => `<details class="story-item" ${i === 0 ? 'open' : ''}><summary><span class="ch-num" style="--ch:${chColor(c)}">${c.id}</span><b>${esc(c.name)}</b></summary>${storyHtml(c)}</details>`).join('')}</div>
          <button class="btn go" data-act="stories-close">Close</button></div></div>` : ''}`; })() : ''}
      ${townTalk()}
      ${total || RARES().length || tourOn || nSouv || gazetteIssues().length ? `<div class="row-btns">
        ${total ? `<button class="btn row-btn" data-act="photo"><span class="row-ico ri-photo">${PHOTO_SVG}</span><span class="row-txt"><b>Town photo</b><small>Gather all ${fmt(total)} for a group photo</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${gazetteIssues().length ? `<button class="btn row-btn" data-act="gazette"><span class="row-ico ri-gz">${GZ_SVG}</span><span class="row-txt"><b>The Town Gazette</b><small>${esc(gazetteIssues().at(-1).label)}${gazetteNew().length ? ' · new!' : ''}</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${RARES().length ? `<button class="btn row-btn" data-act="album"><span class="row-ico ri-album">${ALBUM_SVG}</span><span class="row-txt"><b>Album</b><small>${albumKnown().length} of ${RARES().length} friends met${combosCount() ? ` · ${combosCount()} ${combosCount() === 1 ? 'combo' : 'combos'}` : ''}</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${canRehearse() ? `<button class="btn row-btn" data-act="rehearse"><span class="row-ico m8-ri-stage">${STAGE_SVG}</span><span class="row-txt"><b>Rehearsal stage</b><small>Try out super combos – no goals, no hurry</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${tourOn || nSouv ? `<button class="btn row-btn" data-act="tourj"><span class="row-ico ri-tour">${FLAG_SVG}</span><span class="row-txt"><b>Tour souvenirs</b><small>${nSouv} of ${SOUVENIRS().length || 12} collected</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
      </div>` : ''}
      <div class="card town-folk tf-bdays">
        <div class="newest-moved" hidden></div>
        ${bdays.length ? `<p class="bday-note">${PARTY_SVG}<span><b>${fmt(data.birthdaysTotal || bdays.length)}</b> ${(data.birthdaysTotal || bdays.length) === 1 ? 'birthday' : 'birthdays'} celebrated – most recently <b>${esc(bdays[bdays.length - 1].name)}</b>${bdays[bdays.length - 1].levelName ? ` in ${esc(bdays[bdays.length - 1].levelName)}` : ''}.</span></p>` : ''}
      </div>`, opts);
    wireBack(scope, 'home');
    $(scope, '[data-act=album]')?.addEventListener('click', () => album({ from: 'town' }));
    // pass6 C2: alle historiene i et ark; avisen (nyeste utgave) fra knappen, og av seg selv når en ny utgave er tjent
    { const ss = $(scope, '.stories-sheet');
      if (ss) { const sc = sheetCtl(scope, ss, { initial: '[data-act=stories-close]' });
        $(scope, '[data-act=stories]')?.addEventListener('click', () => sc.open());
        $(scope, '[data-act=stories-close]').addEventListener('click', () => sc.close());
        ss.addEventListener('click', e => { if (e.target === ss) sc.close(); }); } }
    $(scope, '[data-act=gazette]')?.addEventListener('click', () => { const is = gazetteIssues(); if (is.length) showGazette(is[is.length - 1].key, { scope }); });
    { const fresh = gazetteNew(); if (fresh.length && !opts.noGazette && !myBirthday()) later(scope, () => { if (cur === scope && !openSheets.length) { for (const i of fresh.slice(0, -1)) gzMark(i.key); showGazette(fresh[fresh.length - 1].key, { scope }); } }, 1400); }
    $(scope, '[data-act=tourj]')?.addEventListener('click', () => tourJourney({ from: 'town', focus: 'souvenirs' }));
    $(scope, '[data-act=rehearse]')?.addEventListener('click', rehearse);
    $(scope, '[data-act=photo]')?.addEventListener('click', () => townPhoto(scope));
    const pan = $(scope, '.town-pan'), svg = $(scope, '.town'), sceneEl = $(scope, '.town-scene'), cardEl = $(scope, '.town-card');
    const T = scope.data.town = { L: null, info: null, sel: null, folk: [], party: myBirthday() };
    const fullInfo = () => { const inf = townInfo(); const d = decorInfo(); return { ...inf, decor: d ? d.owned : [], souvenirs: souvenirIds() }; };
    // tegn scenen: bredden fra panoramaets høyde (minst én skjermbredde)
    const paintScene = (o = {}) => {
      const inf = fullInfo(); T3.townMode(eveNow());
      const h = pan.clientHeight || 300, cw = pan.clientWidth || 360;
      const L = townLayout(inf, Math.ceil(TH * cw / h));
      T.L = L; T.info = inf; T.signs = L.items.filter(i => i.state === 'ghost').map(i => ({ ...plotSign(i, 'box'), band: i.row === 'F' ? 'f' : 'b' }));
      svg.classList.toggle('m8-eve', eveNow());      // lights follow the clock on the wall
      svg.classList.toggle('t3', T3.townReady()); svg.classList.toggle('t3-night', T3.isDark());
      svg.setAttribute('viewBox', `0 0 ${L.W} ${TH}`);
      svg.style.width = `${Math.round(L.W / TH * h)}px`;
      const html = townScene(inf, L, { just: o.just, sel: T.sel }) + (T.party ? partyDeco(L) : ''), scale = Math.min(2.4, h / TH * (devicePixelRatio || 1)), key = o.just ? null : `${scale}|${html}`, ready = key && flatFor(key);
      sceneEl.innerHTML = ready || html;
      T.cullEls = [...sceneEl.querySelectorAll('.cull')].map(el => ({ el, x0: +el.dataset.x0, x1: +el.dataset.x1, off: false }));
      queueMicrotask(() => T.cull?.());
      // pass9 TOWN: what stands still becomes a few pictures (after the 'just built' animation); a new paint cancels this one
      const fl = T.flat = {}; clearTimeout(T.flatT);
      const warm = on => { T.warm = on; svg.classList.toggle('t3-warm', on); }; warm(T3.townReady() && !o.just && !ready); clearTimeout(T.warmT); T.warmT = setTimeout(() => { if (T.flat === fl) warm(false); }, 5000);      // all still until the pictures are made: the work goes faster and nothing stutters
      if (T3.townReady() && !ready) T.flatT = setTimeout(() => flatten(sceneEl, { W: L.W, H: TH, scale, key, fast: true, alive: () => T.flat === fl && svg.isConnected }).then(ok => {
        if (T.flat === fl) warm(false); if (ok && T.flat === fl) { T.cullEls = [...sceneEl.querySelectorAll('.cull')].map(el => ({ el, x0: +el.dataset.x0, x1: +el.dataset.x1, off: false })); T.cull?.(); } }), o.just ? 1300 : 60);
      const over = L.W / TH * h > cw + 4;
      for (const b of $$(scope, '.pan-btn')) b.hidden = !over;
      return L;
    };
    const itemOf = id => T.L?.items.find(o => o.p.id === id);
    const scrollToX = (x, smoothScroll = true) => {
      const h = pan.clientHeight || 300, px = x / TH * h - pan.clientWidth / 2;
      try { pan.scrollTo({ left: Math.max(0, px), behavior: smoothScroll && !reduced() ? 'smooth' : 'auto' }); } catch (e) { pan.scrollLeft = Math.max(0, px); }
    };
    // pass6 C2 (perf): animasjoner i det som ikke synes i panoramaet står på pause
    T.cull = () => {
      const h = pan.clientHeight || 300, v0 = pan.scrollLeft / h * TH, v1 = v0 + (pan.clientWidth || 360) / h * TH;
      for (const c of T.cullEls || []) { const off = c.x1 < v0 || c.x0 > v1; if (off !== c.off) { c.off = off; c.el.classList.toggle('off', off); } }
    };
    { let q = 0; const onS = () => { if (!q) q = requestAnimationFrame(() => { q = 0; T.cull(); }); };
      pan.addEventListener('scroll', onS, { passive: true }); scope.cleanups.push(() => cancelAnimationFrame(q)); }
    scope.cleanups.push(() => { T.flat = null; clearTimeout(T.flatT); clearTimeout(T.warmT); });
    paintScene();
    // pass9 TOWN: the rendered town comes in one or two pictures. Not here yet: a soft sky with a short message covers the pane
    // (at most 4 s, then the drawn town shows and is swapped when the pictures arrive). A new theme fetches its own pictures.
    const fetchTown = () => {
      T3.townMode(eveNow()); const key = T3.townPacks().join(); if (T.key === key) return; T.key = key;
      const fresh = () => { if (cur !== scope && !svg.isConnected) return; paintScene(); if (T.paintCards) T.paintCards(townInfo()); };
      if (T3.townReady()) { T3.loadTown().then(ok => { if (ok && T3.townPacks().length > 1 && T.key === key && svg.isConnected && !T.eveIn) { T.eveIn = true; fresh(); } }); return; }
      const wrap = $(scope, '.town-wrap'), veil = document.createElement('div'); veil.className = 't3-veil'; veil.setAttribute('role', 'status');
      veil.innerHTML = '<i class="t3-v-sun"></i><i class="t3-v-h1"></i><i class="t3-v-h2"></i><p><b>Waking up the town</b><span aria-hidden="true"><i></i><i></i><i></i></span></p>';
      wrap.querySelector('.t3-veil')?.remove(); wrap.appendChild(veil);
      const lift = () => { veil.classList.add('gone'); setTimeout(() => veil.remove(), 420); }, tm = setTimeout(lift, 4000);
      T3.loadTown().then(() => { clearTimeout(tm); if (T.key !== key || !svg.isConnected) return veil.remove(); T.eveIn = true; if (T3.townReady()) { fresh(); T3.townCut().then(late => { if (late && T.key === key && cur === scope && svg.isConnected) paintScene(); }); } requestAnimationFrame(() => requestAnimationFrame(lift)); });
    };
    fetchTown();
    if (souvenirIds().length && !T3.hasSouv()) T3.loadSouv().then(ok => { if (ok && cur === scope && svg.isConnected) paintScene(); });
    { const mq = matchMedia('(prefers-color-scheme:dark)'), on = () => { if (cur === scope) { fetchTown(); paintScene(); paintCards(townInfo()); } }; mq.addEventListener?.('change', on); scope.cleanups.push(() => mq.removeEventListener?.('change', on)); }
    // start: midt på det nyeste bygget (ellers midt i byen)
    { const lastId = info0.built[info0.built.length - 1], it = lastId && itemOf(lastId); scrollToX(it ? it.x : (T.L.W / 2), false); }
    for (const b of $$(scope, '.pan-btn')) b.addEventListener('click', () => { try { pan.scrollBy({ left: (b.classList.contains('pan-l') ? -1 : 1) * pan.clientWidth * .7, behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} });
    { let rt = 0; const onR = () => { clearTimeout(rt); rt = setTimeout(() => { if (cur === scope) paintScene(); }, 180); };
      window.addEventListener('resize', onR); scope.cleanups.push(() => { window.removeEventListener('resize', onR); clearTimeout(rt); }); }

    // ── byggekortene / pynt og festival ──
    const paintCards = inf => {
      const helpers = inf.helpers;
      if (!inf.modern) {
        const n = inf.next, prevAt = (() => { const st = S.TOWN_STEPS || []; const i = st.findIndex(s => s.id === n?.id); return i > 0 ? st[i - 1].at : 0; })();
        cardEl.innerHTML = n ? `<p class="town-next">Next: <b>${esc(n.name)}</b> at ${fmt(n.cost)} rescued <span>(${fmt(n.cost - total)} to go)</span></p>
          <div class="progress"><i style="transform:scaleX(${f1(clamp((total - prevAt) / Math.max(1, n.cost - prevAt), 0, 1) * 100) / 100})"></i></div>`
          : '<p class="town-next"><b>The whole town is built!</b> Thanks for rescuing so many.</p>';
        return;
      }
      const builtP = inf.built.map(id => inf.projects.find(p => p.id === id)).filter(Boolean);
      const complete = builtP.length >= inf.projects.length;
      const lockedCh = (inf.locked || []).map(p => p.chapter).filter(c => c > 0);
      const nxCh = lockedCh.length ? Math.min(...lockedCh) : null;
      const chName = id => CHAPTERS.find(c => c.id === id)?.name;
      const laterTxt = !inf.available.length && !complete
        ? `<p class="town-later">${ICON.lock}<span>${nxCh != null ? `Finish <b>Chapter ${esc(nxCh)}${chName(nxCh) ? ` · ${esc(chName(nxCh))}` : ''}</b> to plan the next building.` : 'Keep playing to plan the next building.'}</span></p>`
        : inf.available.length && builtP.length + inf.available.length < inf.projects.length && nxCh != null
          ? `<p class="town-later small">More plans after Chapter ${esc(nxCh)}.</p>` : '';
      const dec = decorInfo();
      // pass8 C2: one primary button only – the cheapest thing on offer that can be paid now
      let main = null; { const c = inf.available.filter(p => helpers >= Math.max(0, p.cost | 0)).sort((a, b) => (a.cost | 0) - (b.cost | 0))[0]; if (c) main = c.id; else if (complete && dec?.open && helpers >= (dec.festivalCost || 500)) main = '#festival'; }
      const mainOr = id => (main == null ? (main = id) : main) === id;
      const card = (p, ok, cost, attr, label, desc) => `<li class="proj-card ${ok ? `ready ${mainOr(p.id) ? '' : 'm8-alt'}` : ''} ${T.sel === p.id ? 'sel' : ''}" data-card="${esc(p.id)}">
            <span class="proj-pic">${projMini(p)}</span>
            <div class="proj-txt"><b>${esc(p.name)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}
              ${ok ? '' : `<span class="mini-bar" aria-hidden="true"><i style="transform:scaleX(${f1(clamp(helpers / Math.max(1, cost), 0, 1) * 100) / 100})"></i></span>`}</div>
            <button class="btn ${ok && mainOr(p.id) ? 'go' : ''} small proj-btn" ${attr}="${esc(p.id)}" ${ok ? '' : 'aria-disabled="true"'} aria-label="${ok ? `${label} ${esc(p.name)} for ${cost} helpers` : `${esc(p.name)} needs ${cost - helpers} more helpers`}">
              ${ok ? `<span>${label}</span>` : ''}<span class="cost">${HELPER_ICO()}${fmt(cost)}</span></button>
            ${ok ? '' : `<small class="proj-miss">${fmt(cost - helpers)} more ${cost - helpers === 1 ? 'helper' : 'helpers'}</small>`}</li>`;
      let html = `<h3 class="sub-h">${complete ? 'The town is complete!' : 'Build next'}</h3>`;
      if (inf.available.length) {
        html += `<p class="town-help">Every figure you rescue becomes a helper. Choose what the town builds next – tap a plan to see where it goes!</p>
        <ul class="proj-cards">${inf.available.map(p => { const cost = Math.max(0, p.cost | 0); return card(p, helpers >= cost, cost, 'data-build', 'Build', p.desc); }).join('')}</ul>`;
      }
      html += laterTxt;
      if (dec && !dec.open && !complete) {      // pass8 C2: the first decorations can be had while the town is still growing
        const early = dec.available.filter(d => d.open);
        if (early.length) html += `<h3 class="sub-h">Little touches</h3><ul class="proj-cards decor-cards">${early.map(d => card({ ...d, __kind: d.id, id: d.id }, !!d.canBuy, d.cost | 0, 'data-decor', 'Buy', d.desc)).join('')}</ul>`;
      }
      if (dec && dec.open) {
        const fc = dec.festivalCost || S.FESTIVAL_COST || 500, fok = helpers >= fc;
        html += `<div class="fest-box ${fok ? 'ready' : ''}">
          <div class="fest-txt"><b>Throw a festival!</b><small>Music, lights and dancing in the streets. The town says thank you with a booster.${dec.festivals ? ` Festivals so far: <b>${dec.festivals}</b>.` : ''}</small></div>
          <button class="btn ${fok && main === '#festival' ? 'go' : ''} proj-btn fest-btn" data-act="festival" ${fok ? '' : 'aria-disabled="true"'}>${fok ? '<span>Celebrate</span>' : ''}<span class="cost">${HELPER_ICO()}${fmt(fc)}</span></button>
          ${fok ? '' : `<small class="proj-miss">${fmt(fc - helpers)} more helpers</small>`}</div>`;
        if (dec.available.length) html += `<h3 class="sub-h">Decorate the town <small>${dec.owned.length}/${DECOR_LIST().length}</small></h3>
          <ul class="proj-cards decor-cards">${dec.available.map(d => card({ ...d, __kind: d.id, id: d.id }, !!d.canBuy, d.cost | 0, 'data-decor', 'Buy', d.desc)).join('')}</ul>`;
        else html += '<p class="town-help">Every decoration is up – the prettiest town in the land!</p>';
        if (dec.owned.length) html += `<details class="built-wrap decor-wrap"><summary>Decorations: ${dec.owned.length} of ${DECOR_LIST().length || dec.owned.length}</summary><ul class="built-list decor-list" aria-label="Decorations">${dec.owned.map(id => `<li>${ICON.check}<span>${esc(DECOR_LIST().find(d => d.id === id)?.name || id)}</span></li>`).join('')}</ul></details>`;
      } else if (complete) html += '<p class="town-help">Every project is built – the festival can begin! Thank you for all your help.</p>';
      // pass6 C2: oppgraderinger (tre nivåer per ferdig bygg) – de tre billigste neste nivåene som kort, resten bak «Flere»
      const ups = fnS('upgradeState') ? (() => { try { return S.upgradeState(data) || []; } catch (e) { console.error(e); return []; } })() : [];
      const upNext = ups.filter(u => u.next).sort((a, b) => (a.next.cost | 0) - (b.next.cost | 0));
      if (upNext.length) {
        const upCard = u => { const pr = inf.projects.find(p => p.id === u.id) || { id: u.id, name: u.name };
          const dots = `<span class="tier-dots" aria-label="Level ${u.tier} of 3">${[1, 2, 3].map(i => `<i class="${i <= u.tier ? 'on' : ''}"></i>`).join('')}</span>`;
          return card({ ...pr, __tier: u.tier + 1, name: `${u.name} · ${u.next.name}` }, helpers >= (u.next.cost | 0), u.next.cost | 0, 'data-upgrade', 'Upgrade', u.next.desc).replace('<div class="proj-txt">', `<div class="proj-txt">${dots}`); };
        const done = ups.filter(u => !u.next).length;
        html += `<h3 class="sub-h">Upgrade the town <small>${ups.reduce((a, u) => a + u.tier, 0)}/${ups.length * 3}</small></h3>
          <ul class="proj-cards up-cards">${upNext.slice(0, 1).map(upCard).join('')}</ul>
          ${upNext.length > 1 ? `<details class="more-ups"><summary>More upgrades (${upNext.length - 1})</summary><ul class="proj-cards up-cards">${upNext.slice(1).map(upCard).join('')}</ul></details>` : ''}
          ${done ? `<p class="town-later small">${done} ${done === 1 ? 'building is' : 'buildings are'} fully upgraded.</p>` : ''}`;
      } else if (ups.length) html += '<p class="town-help">Every building is fully upgraded. Show-offs!</p>';
      if (builtP.length) html += `<details class="built-wrap" ${complete ? '' : 'open'}><summary>Built: ${builtP.length} of ${inf.projects.length}</summary><ul class="built-list" aria-label="Built">${builtP.map(p => `<li>${ICON.check}<span>${esc(p.name)}</span></li>`).join('')}</ul></details>`;
      cardEl.innerHTML = html;
      // pass8 C2 (perf): the small pictures only move while they are on screen
      if (typeof IntersectionObserver === 'function') {
        if (!T.miniIO) { T.miniIO = new IntersectionObserver(es => { for (const e of es) e.target.classList.toggle('m8-off', !e.isIntersecting); }, { rootMargin: '40px' }); scope.cleanups.push(() => T.miniIO.disconnect()); }
        T.miniIO.disconnect(); for (const m of cardEl.querySelectorAll('svg.tmini')) { m.classList.add('m8-off'); T.miniIO.observe(m); }
      }
      for (const b of cardEl.querySelectorAll('[data-build]')) b.addEventListener('click', e => { e.stopPropagation(); doBuild(b.dataset.build, b); });
      for (const b of cardEl.querySelectorAll('[data-decor]')) b.addEventListener('click', e => { e.stopPropagation(); doDecor(b.dataset.decor, b); });
      // pass6 C2: hvert lite bilde får sitt eget utsnitt – tegningens faktiske omriss + 10 % luft (ingen avkuttede tårn)
      requestAnimationFrame(() => { for (const m of cardEl.querySelectorAll('svg.tmini:not(.m3d)')) { try { const bb = m.getBBox(); if (bb.width > 4 && bb.height > 4) { const px = bb.width * .1, py = bb.height * .1; m.setAttribute('viewBox', `${f1(bb.x - px)} ${f1(bb.y - py)} ${f1(bb.width + px * 2)} ${f1(bb.height + py * 2)}`); } } catch (e) {} } });
      for (const b of cardEl.querySelectorAll('[data-upgrade]')) b.addEventListener('click', e => { e.stopPropagation(); doUpgrade(b.dataset.upgrade, b); });
      cardEl.querySelector('[data-act=festival]')?.addEventListener('click', e => doFestival(e.currentTarget));
      // trykk på et plankort: vis tomta i byen
      for (const li of cardEl.querySelectorAll('.proj-card[data-card]')) li.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        const it = itemOf(li.dataset.card); if (!it) return;
        T.sel = li.dataset.card; paintScene();
        for (const x of cardEl.querySelectorAll('.proj-card')) x.classList.toggle('sel', x === li);
        scrollToX(it.x);
        try { $(scope, '.town-wrap').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (er) {}
      });
    };
    // et bevisst trykk per kjøp: rett etter et kjøp tegnes kortene på nytt under fingeren, så trykk de første 700 ms teller ikke
    let buyLock = 0, festUntil = 0;
    const locked = () => performance.now() < buyLock;
    const refuse = (btn, txt) => { toast(txt, 2800); const c = btn.closest('.proj-card,.fest-box'); c?.classList.remove('nope'); void btn.offsetWidth; c?.classList.add('nope'); snd('thud'); };
    const after = (o = {}) => {
      persist(); buyLock = performance.now() + 700;
      const inf2 = townInfo();
      $(scope, '[data-t=helpers]').textContent = fmt(inf2.helpers);
      T.sel = null; paintScene(o); paintCards(inf2);
      return inf2;
    };
    const doBuild = (id, btn) => {
      if (locked()) return;
      const inf = townInfo(), p = inf.available.find(x => x.id === id);
      if (!p) return;
      if (inf.helpers < (p.cost | 0)) return refuse(btn, `${p.name} needs ${fmt((p.cost | 0) - inf.helpers)} more helpers – rescue more figures in the levels!`);
      let ok = false;
      try { ok = !!S.build(data, id); } catch (e) { console.error(e); }
      if (!ok) { toast('That can’t be built right now.'); return; }
      after({ just: id });
      celebrate(itemOf(id), `${p.name} built!`, 'The helpers cheer.');
    };
    const doDecor = (id, btn) => {
      if (locked()) return;
      const dec = decorInfo(), d = dec?.available.find(x => x.id === id);
      if (!d) return;
      if (!d.canBuy) return refuse(btn, `${d.name} needs ${fmt((d.cost | 0) - dec.helpers)} more helpers.`);
      let ok = false;
      try { ok = !!S.buyDecoration(data, id); } catch (e) { console.error(e); }
      if (!ok) { toast('That can’t be bought right now.'); return; }
      after({ just: 'decor-' + id });
      const it = itemOf('decor-' + id);
      celebrate(it || { x: (pan.scrollLeft + pan.clientWidth / 2) / (pan.clientHeight || 300) * TH, y: GROUND }, `${d.name}!`, d.desc || 'The town looks lovelier than ever.');
    };
    // pass6 C2: «Celebrate» åpner et lite valg – spilleren velger takkegaven selv (store.throwFestival(data, kind))
    const doUpgrade = (id, btn) => {
      if (locked() || !fnS('buyUpgrade')) return;
      const u = (fnS('upgradeState') ? S.upgradeState(data) : []).find(x => x.id === id);
      if (!u || !u.next) return;
      if (!u.next.canBuy) return refuse(btn, `${u.next.name} needs ${fmt((u.next.cost | 0) - townInfo().helpers)} more helpers.`);
      let r = null;
      try { r = S.buyUpgrade(data, id); } catch (e) { console.error(e); }
      if (!r) { toast('That can’t be upgraded right now.'); return; }
      after({ just: id });
      celebrate(itemOf(id), `${r.name}!`, u.next.desc || 'The town looks even better.');
    };
    const doFestival = (btn, kind) => {
      if (locked() || performance.now() < festUntil) return;
      const dec = decorInfo(), fc = dec?.festivalCost || S.FESTIVAL_COST || 500;
      if (!dec || !fnS('throwFestival')) return;
      if (dec.helpers < fc) return refuse(btn, `A festival needs ${fmt(fc - dec.helpers)} more helpers.`);
      if (!kind) {
        const box = btn.closest('.fest-box'); if (!box) return doFestival(btn, BKINDS[0]);
        box.classList.add('picking');
        const pick = document.createElement('div'); pick.className = 'fest-pick'; pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Choose the thank-you gift');
        pick.innerHTML = `<b>Pick the thank-you gift:</b><div class="fest-gifts">${BKINDS.map(k => `<button class="btn small gift-btn" type="button" data-gift="${k}">${ICON[k] || ''}<span>${esc(BOOST[k]?.name || k)}</span><small>have ${bcount(k)}</small></button>`).join('')}</div>
          <button class="btn small ghost fest-cancel" type="button">Not now</button>`;
        box.querySelector('.fest-pick')?.remove(); box.appendChild(pick);
        // pass7 C2: Android tilbake lukker gavevalget først (ikke hele byen)
        let offPick = null;
        const closePick = (viaBack) => { if (offPick && !viaBack) { try { offPick(); } catch (e) {} } offPick = null; pick.remove(); box.classList.remove('picking'); };
        if (typeof pushBackStep === 'function') { try { offPick = pushBackStep(scope, () => { offPick = null; closePick(true); }); } catch (e) { offPick = null; } }
        scope.cleanups.push(() => { if (offPick) { try { offPick(); } catch (e) {} offPick = null; } });
        for (const g of pick.querySelectorAll('[data-gift]')) g.addEventListener('click', e => { e.stopPropagation(); if (offPick) { try { offPick(); } catch (er) {} offPick = null; } doFestival(g, g.dataset.gift); });
        pick.querySelector('.fest-cancel').addEventListener('click', e => { e.stopPropagation(); closePick(); });
        try { pick.querySelector('[data-gift]').focus({ preventScroll: true, focusVisible: false }); } catch (e) {}
        return;
      }
      let r = null;
      try { r = S.throwFestival(data, kind); } catch (e) { console.error(e); }
      if (!r) { toast('No festival right now.'); return; }
      festUntil = performance.now() + 8200;
      after();
      festival(r);
    };
    // fest i byen (4–5 s): kortet lukkes, alle kommer fram og danser to og to, fyrverkeri hvis tårnet står,
    // en liten fanfare, og gaven flyr opp til en brikke i toppen. Ingen konfetti.
    const festival = r => {
      try { T.closeCard?.(); } catch (e) {}
      const fx = $(scope, '.town-fx'), h = pan.clientHeight || 300, cx = (pan.scrollLeft + pan.clientWidth / 2) / h * TH, vw = pan.clientWidth / h * TH;
      snd('chest'); later(scope, () => snd('win'), 400); later(scope, () => snd('cheer', 3), 900); later(scope, () => snd('cheer', 2), 3000); vibrate([20, 60, 20, 60, 40]);
      svg.classList.add('fest');
      try { window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}   // pass7 C2: festen skal synes (og brikken i toppen)
      scope.data.cheerUntil = performance.now() / 1000 + 7.8;
      try { T.dance?.(7); } catch (e) { console.error(e); }
      try { if (A.music?.set) { A.music.set('circus'); later(scope, () => { try { A.music.set('town'); } catch (e) {} }, 9000); } } catch (e) {}
      const fw = (T.info?.decor || []).includes('fireworks');
      if (!reduced()) {
        const rays = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU_, b = a + TAU_ / 40, R = 260; return `M0 0L${f1(Math.cos(a) * R)} ${f1(Math.sin(a) * R)}L${f1(Math.cos(b) * R)} ${f1(Math.sin(b) * R)}z`; }).join('');
        let c = `<g transform="translate(${f1(cx)} ${GROUND - 60})"><g class="b-rays fest-rays"><path d="${rays}"/></g></g>`;
        for (let i = 0; i < 22; i++) {
          const x = f1(cx - vw / 2 + 20 + (hash(i, 13) % 1000) / 1000 * (vw - 40)), y = f1(30 + (hash(i, 17) % 1000) / 1000 * (GROUND - 20)), sc = (.6 + (hash(i, 7) % 6) * .12).toFixed(2);
          c += `<g transform="translate(${x} ${y}) scale(${sc})"><path class="b-spark fest-spark" style="--i:${i}" d="M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10z" fill="${COLOR_HEX[i % 6]}"/></g>`;
        }
        for (let i = 0; i < 3; i++) c += `<path class="fest-arc" style="--i:${i}" d="M${f1(cx - vw / 2)},${GROUND - 120 + i * 34} Q${f1(cx)},${GROUND - 70 + i * 34} ${f1(cx + vw / 2)},${GROUND - 120 + i * 34}" fill="none"/>`;
        // fyrverkeri (bare når fyrverkeritårnet er bygd): lysende stjerner som sprekker over byen
        if (fw) for (let k = 0; k < 6; k++) {
          const x = f1(cx - vw * .38 + (k * .153 + (hash(k, 21) % 100) / 1000) * vw), y = f1(46 + hash(k, 23) % 70), col = COLOR_HEX[(k * 2 + 1) % 6];
          c += `<g transform="translate(${x} ${y})"><g class="fest-fw" style="--i:${k}">${Array.from({ length: 10 }, (_, j) => { const a = j / 10 * TAU_; return `<path d="M${f1(Math.cos(a) * 6)},${f1(Math.sin(a) * 6)}L${f1(Math.cos(a) * 26)},${f1(Math.sin(a) * 26)}" stroke="${col}"/>`; }).join('')}<circle r="4" fill="#fff6dd"/></g></g>`;
        }
        const tok = (scope.data.fxTok = (scope.data.fxTok | 0) + 1);
        fx.innerHTML = c;
        later(scope, () => { if (scope.data.fxTok === tok) fx.innerHTML = ''; }, 7800);
      }
      later(scope, () => svg.classList.remove('fest'), 7800);
      const bk = BOOST[r.booster]?.name || r.booster;
      banner(`Festival${r.count > 1 ? ` #${r.count}` : ''}!`, `Everyone dances. Thank-you gift: ${/^\+/.test(bk) ? bk : `1 × ${bk}`}`, 6000, `<i class="ban-gift">${ICON[r.booster] || ''}</i>`);
      announce(`Festival! The town gives you one ${bk}.`);
      // gaven flyr fra midten av byen opp til en brikke i toppen
      later(scope, () => {
        const bar = $(scope, '.topbar'); if (!bar) return;
        let chip = bar.querySelector('.gift-chip');
        if (!chip) { chip = document.createElement('span'); chip.className = 'pill gift-chip'; bar.insertBefore(chip, bar.querySelector('.helpers-pill')); }
        chip.innerHTML = `${ICON[r.booster] || ''}<b>${Math.max(0, bcount(r.booster) - 1)}</b><span class="sr">${esc(bk)}</span>`;
        const land = () => { const b = chip.querySelector('b'); if (b) b.textContent = String(bcount(r.booster)); };
        // pass7 C2: gaven løfter seg ut av banneret (der den ble vist) og flyr inn i brikken
        const bg = $(scope, '.town-banner:not([hidden]) .ban-gift'), gr = bg?.getBoundingClientRect();
        const pr = pan.getBoundingClientRect(), from = gr && gr.width ? gr : { left: pr.left + pr.width / 2 - 22, top: pr.top + pr.height * .45 - 22, width: 44, height: 44 };
        const to = chip.getBoundingClientRect();
        if (bg) bg.classList.add('sent');
        const fly = document.createElement('span'); fly.className = 'gift-fly'; fly.innerHTML = ICON[r.booster] || '';
        const fx0 = from.left + from.width / 2, fy0 = from.top + from.height / 2;
        fly.style.left = `${fx0 - 22}px`; fly.style.top = `${fy0 - 22}px`;
        document.body.appendChild(fly);
        const dx = to.left + to.width / 2 - fx0, dy = to.top + to.height / 2 - fy0;
        const done = () => { fly.remove(); land(); chip.classList.remove('pop'); void chip.offsetWidth; chip.classList.add('pop'); snd('pop'); };
        if (reduced() || !fly.animate) { done(); return; }
        const an = fly.animate([{ transform: 'translate(0,0) scale(.8)', opacity: .6 }, { transform: 'translate(0,-26px) scale(1.35)', opacity: 1, offset: .3 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .9 }], { duration: 1200, easing: 'cubic-bezier(.4,0,.3,1)' });
        an.onfinish = done; scope.cleanups.push(() => fly.remove());
      }, 2800);
    };
    const banner = (title, sub, ms = 3200, ico = '') => {
      const ban = $(scope, '.town-banner');
      ban.innerHTML = `${ico}<b>${esc(title)}</b><span>${esc(sub)}</span>`; ban.hidden = false;
      ban.classList.remove('on'); void ban.offsetWidth; ban.classList.add('on');
      clearTimeout(scope.data.banT); clearTimeout(scope.data.banT2);
      scope.data.banT = later(scope, () => { ban.classList.remove('on'); scope.data.banT2 = later(scope, () => { ban.hidden = true; }, 400); }, ms);
    };
    const celebrate = (it, title, sub) => {
      snd('chest'); later(scope, () => snd('win'), 450); vibrate([20, 50, 30]);
      const fx = $(scope, '.town-fx');
      const cx = it ? it.x : T.L.W / 2, cy = it ? it.y - 70 : 160;
      if (it) scrollToX(cx);
      if (!reduced()) {
        // lysstråler bak bygget og noen glitrende stjerner (ingen konfetti)
        const rays = Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * TAU_, b = a + TAU_ / 30, R = 150;
          return `M0 0L${f1(Math.cos(a) * R)} ${f1(Math.sin(a) * R)}L${f1(Math.cos(b) * R)} ${f1(Math.sin(b) * R)}z`;
        }).join('');
        let c = `<g transform="translate(${cx} ${cy})"><g class="b-rays"><path d="${rays}"/></g></g>`;
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU_ + (hash(i, 3) % 60) / 100, d = 50 + hash(i, 5) % 60;
          const x = f1(cx + Math.cos(a) * d), y = f1(cy + Math.sin(a) * d * .7 - 10), sc = (.7 + (hash(i, 7) % 5) * .12).toFixed(2);
          c += `<g transform="translate(${x} ${y}) scale(${sc})"><path class="b-spark" style="--i:${i}" d="M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10z"/></g>`;
        }
        const tok = (scope.data.fxTok = (scope.data.fxTok | 0) + 1);
        fx.innerHTML = c;
        later(scope, () => { if (scope.data.fxTok === tok) fx.innerHTML = ''; }, 2400);
      }
      scope.data.cheerUntil = Math.max(scope.data.cheerUntil || 0, performance.now() / 1000 + 2.6);
      banner(title, sub);
      try { $(scope, '.town-wrap').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
    };
    T.paintCards = paintCards; paintCards(info0);
    townWalkers(scope, pan, svg);
    if (T.party) townParty(scope, pan);
    { // pass7 C2 (perf): etter 6 s uten berøring står pynten (flagg, lys, røyk, vann) stille – de gående lever videre
      let rt = 0; const rest = () => { if (performance.now() / 1000 < (scope.data.cheerUntil || 0)) { rt = setTimeout(rest, 2000); return; } scope.el.classList.add('town-rest'); };
      const wake = () => { scope.el.classList.remove('town-rest'); clearTimeout(rt); rt = setTimeout(rest, 6000); };
      wake();
      for (const ev of ['pointerdown', 'keydown', 'scroll']) window.addEventListener(ev, wake, { passive: true, capture: true });
      scope.cleanups.push(() => { clearTimeout(rt); for (const ev of ['pointerdown', 'keydown', 'scroll']) window.removeEventListener(ev, wake, { capture: true }); });
    }
    return scope;
  }

  // ═══════════════════════════════════════════ THE TOWN GAZETTE (pass6 C2) ═══════════════════════════════════════════
  // En avisforside med tre overskrifter laget av spillerens egne rekorder (store.gazette) og sitater fra byens folk.
  // Kommer etter hvert kapittel (første besøk i byen etter historien) og hvert 10. Tour-stopp; kan leses igjen fra byen.
  const GZ_KEY = () => (S.KEY || 'skyv-v2') + '-gazette';
  let gzMem = [];                                  // pass8 C2: without storage the paper still opens by itself only once
  const gzSeen = () => { try { const a = JSON.parse(localStorage.getItem(GZ_KEY()) || '[]'); return Array.isArray(a) ? a.map(String).concat(gzMem) : gzMem; } catch (e) { return gzMem; } };
  const gzMark = k => { if (!canSave && !gzMem.includes(String(k))) gzMem.push(String(k)); try { const a = gzSeen(); if (!a.includes(String(k))) { a.push(String(k)); localStorage.setItem(GZ_KEY(), JSON.stringify(a.slice(-80))); } } catch (e) {} };
  // utgavene spilleren har tjent: kapitler med historie som er ferdige, og hvert 10. Tour-stopp
  function gazetteIssues() {
    if (!fnS('gazette')) return [];
    const out = CHAPTERS.filter(ch => storyOf(ch).length && chapterDone(ch)).map(ch => ({ key: ch.id, label: `Chapter ${ch.id} edition` }));
    for (let n = 10; n <= tourBest(); n += 10) out.push({ key: `tour-${n}`, label: `Tour special · stop ${n}` });
    return out;
  }
  const gazetteNew = () => { const seen = gzSeen(); return gazetteIssues().filter(i => !seen.includes(String(i.key))); };
  function showGazette(key, o = {}) {
    const sc = o.scope || cur; if (!sc || !fnS('gazette')) return false;
    let g = null;
    try { g = S.gazette(data, key); } catch (e) { console.error(e); return false; }
    if (!g || !Array.isArray(g.headlines) || !g.headlines.length) return false;
    gzMark(key);
    const u = ++homeN, d = new Date();
    const art = (who, i) => `<svg class="gz-fig" viewBox="0 -14 100 114" aria-hidden="true">${folkSvg(who, i ? { face: 'happy' } : { face: 'open', RH: [76, 16], thumb: null })}</svg>`;
    const [h0, ...rest] = g.headlines;
    const sheet = document.createElement('div');
    sheet.className = 'sheet gz-sheet'; sheet.hidden = true;
    sheet.innerHTML = `<div class="sheet-card gz" role="dialog" aria-modal="true" aria-labelledby="gz-h${u}">
        <header class="gz-mast"><small>${esc(WEEKDAY[d.getDay()])} · ${esc(g.issue || '')} · one helper</small><h3 id="gz-h${u}">${esc(g.title || 'The Town Gazette')}</h3></header>
        <article class="gz-lead">${art(h0.quote?.who || 'Mayor Puff', 0)}<div><h4>${esc(h0.head)}</h4><p>${esc(h0.sub || '')}</p>
          ${h0.quote ? `<blockquote>${whoFace(h0.quote.who)}<span>“${esc(h0.quote.text)}”<cite>– ${esc(h0.quote.who)}</cite></span></blockquote>` : ''}</div></article>
        <div class="gz-cols">${rest.map((h, i) => `<article><h4>${esc(h.head)}</h4><p>${esc(h.sub || '')}</p>${h.quote ? `<blockquote>${whoFace(h.quote.who)}<span>“${esc(h.quote.text)}”<cite>– ${esc(h.quote.who)}</cite></span></blockquote>` : ''}</article>`).join('')}</div>
        <div class="gz-foot"><button class="btn go gz-close" type="button">Fold the paper</button></div>
      </div>`;
    sc.el.appendChild(sheet);
    const ctl = sheetCtl(sc, sheet, { initial: '.gz-close', onClose: () => { later(sc, () => sheet.remove(), 400); try { o.onClose?.(); } catch (e) {} } });
    const close = () => ctl.close();
    sheet.querySelector('.gz-close').addEventListener('click', close);
    sheet.addEventListener('click', e => { if (!e.target.closest('button,a')) close(); });   // ett trykk hvor som helst lukker
    ctl.open(); snd('whoosh');
    announce(`${g.title}. ${g.headlines.map(h => h.head).join('. ')}`);
    return true;
  }

  // ── byggene (x = venstre kant for de gamle, ellers midten; y = bunnlinja) ──
  function houses(x, y, paint) {
    const H = paint ? [[0, 86, '#ff8fb1', '#7a3fb0'], [62, 108, '#ffd35c', '#2a6fa8'], [128, 80, '#8fd8ff', '#c2561f']] : [[0, 86, '#f4a72c', '#b5562f'], [62, 108, '#48b7f8', '#4a2f52'], [128, 80, '#1fc98e', '#b5562f']];
    return `<g class="houses">${H.map(([dx, h, wall, roof]) => {
      const X = x + dx, w = 54;
      return `<rect x="${X}" y="${y - h}" width="${w}" height="${h}" rx="3" fill="${wall}"/><path d="M${X - 6},${y - h + 2}L${X + w / 2},${y - h - 30}L${X + w + 6},${y - h + 2}Z" fill="${roof}" stroke="${roof}" stroke-width="4" stroke-linejoin="round"/>
        <rect x="${X + 8}" y="${y - h + 14}" width="14" height="14" rx="2" class="win"/><rect x="${X + 32}" y="${y - h + 14}" width="14" height="14" rx="2" class="win"/>
        <rect x="${X + 19}" y="${y - 30}" width="16" height="30" rx="3" fill="#4a2f52"/><circle cx="${X + 31}" cy="${y - 15}" r="1.6" fill="#f4c430"/>`;
    }).join('')}</g>`;
  }
  function festplass(x, y, W = 220) {
    const flags = []; const n = Math.max(6, Math.round(W / 20));
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), fx = x + 6 + k * (W - 12), fy = y - 92 + Math.sin(Math.PI * k) * 18;
      flags.push(`<path class="flag" style="--i:${i}" d="M${f1(fx - 7)},${f1(fy)}L${f1(fx + 7)},${f1(fy)}L${f1(fx)},${f1(fy + 14)}Z" fill="${COLOR_HEX[i % 6]}"/>`);
    }
    const m = x + W / 2;
    return `<g class="festplass">
      <path d="M${x},${y - 6}V${y - 98}M${x + W},${y - 6}V${y - 98}" stroke="#6b4226" stroke-width="5" stroke-linecap="round"/>
      <path d="M${x},${y - 94} Q${m},${y - 54} ${x + W},${y - 94}" fill="none" stroke="#4a2f52" stroke-width="1.6"/>
      ${flags.join('')}
      <rect x="${m - 46}" y="${y - 30}" width="92" height="26" rx="4" fill="#a86c3c"/><rect x="${m - 50}" y="${y - 36}" width="100" height="8" rx="3" fill="#c98b4b"/>
      <path d="M${m - 40},${y - 4}h80" stroke="#6b4226" stroke-width="3"/>
      <circle cx="${m - 26}" cy="${y - 42}" r="6" fill="#ef476f"/><circle cx="${m - 8}" cy="${y - 41}" r="5" fill="#ffc43d"/><path d="M${m + 12},${y - 36}l8,-16l8,16z" fill="#fff6ea" stroke="#c98b4b" stroke-width="1.5"/></g>`;
  }
  function circusTent(x, y) {
    return `<g class="circus">
      <path d="M${x + 6},${y - 70} L${x + 92},${y - 140} L${x + 178},${y - 70} V${y - 4} H${x + 6}Z" fill="url(#tstripe)" stroke="#a42c4e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x},${y - 70} L${x + 92},${y - 142} L${x + 184},${y - 70} Q${x + 162},${y - 58} ${x + 138},${y - 70} Q${x + 115},${y - 58} ${x + 92},${y - 70} Q${x + 69},${y - 58} ${x + 46},${y - 70} Q${x + 23},${y - 58} ${x},${y - 70}Z" fill="#ef476f" stroke="#a42c4e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x + 74},${y - 4} Q${x + 92},${y - 60} ${x + 110},${y - 4}Z" fill="#2b1b31"/>
      <path d="M${x + 92},${y - 142}V${y - 168}" stroke="#4a2f52" stroke-width="3" stroke-linecap="round"/>
      <path class="pennant" d="M${x + 93},${y - 168} l22,6 l-22,7z" fill="#f4a72c"/></g>`;
  }
  function fountain(x, y) {
    let drops = '';
    for (let i = 0; i < 6; i++) drops += `<circle class="drop" style="--i:${i};--dx:${(i - 2.5) * 9}px" cx="${x}" cy="${y - 48}" r="3"/>`;
    return `<g class="fountain">
      <ellipse cx="${x}" cy="${y}" rx="60" ry="14" fill="#7d8aa3"/><ellipse cx="${x}" cy="${y - 4}" rx="54" ry="10" class="water"/>
      <rect x="${x - 8}" y="${y - 44}" width="16" height="40" rx="5" fill="#9aa6bd"/><ellipse cx="${x}" cy="${y - 44}" rx="22" ry="6" fill="#9aa6bd"/>
      <path class="jet" d="M${x},${y - 48} q-3,-26 0,-34 q3,8 0,34" fill="#bfe6ff"/>${drops}</g>`;
  }
  function carousel(x, y) {
    let horses = '';
    for (let i = 0; i < 4; i++) horses += `<g class="horse" style="--i:${i}"><path d="M${x - 45 + i * 30},${y - 66}v34" stroke="#f4c430" stroke-width="3"/><ellipse cx="${x - 45 + i * 30}" cy="${y - 36}" rx="10" ry="7" fill="${COLOR_HEX[(i * 2 + 1) % 6]}"/><circle cx="${x - 37 + i * 30}" cy="${y - 42}" r="5" fill="${COLOR_HEX[(i * 2 + 1) % 6]}"/></g>`;
    return `<g class="carousel">
      <ellipse cx="${x}" cy="${y}" rx="66" ry="12" fill="#a86c3c"/><rect x="${x - 64}" y="${y - 8}" width="128" height="8" fill="#a86c3c"/>
      <rect x="${x - 4}" y="${y - 86}" width="8" height="80" fill="#f4c430"/>
      ${horses}
      <path d="M${x - 72},${y - 74} L${x},${y - 112} L${x + 72},${y - 74}Z" fill="url(#tstripe2)" stroke="#2a6fa8" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x - 72},${y - 74} Q${x - 54},${y - 64} ${x - 36},${y - 74} Q${x - 18},${y - 64} ${x},${y - 74} Q${x + 18},${y - 64} ${x + 36},${y - 74} Q${x + 54},${y - 64} ${x + 72},${y - 74}Z" fill="#48b7f8" stroke="#2a6fa8" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y - 114}" r="5" fill="#f4a72c"/></g>`;
  }
  function bakery(x, y) {
    const L = x - 46, W = 92, H = 78;
    return `<g class="bakery">
      <rect x="${x + 18}" y="${y - H - 34}" width="12" height="24" fill="#8a4b3a"/>
      <g class="smoke"><circle cx="${x + 24}" cy="${y - H - 42}" r="6"/><circle cx="${x + 30}" cy="${y - H - 56}" r="8"/><circle cx="${x + 24}" cy="${y - H - 72}" r="6"/></g>
      <rect x="${L}" y="${y - H}" width="${W}" height="${H}" rx="3" fill="#ffd9c2"/>
      <path d="M${L - 6},${y - H + 2}L${x},${y - H - 30}L${L + W + 6},${y - H + 2}Z" fill="#a8473a" stroke="#a8473a" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y - H - 8}" r="9" fill="#fff6ea" stroke="#a86c3c" stroke-width="2"/><path d="M${x - 5},${y - H - 8}q5,-6 10,0q-5,5 -10,0z" fill="#d98a3c"/>
      <path d="M${L - 4},${y - 50} h${W + 8} v12 q-${(W + 8) / 8},10 -${(W + 8) / 4},0 q-${(W + 8) / 8},10 -${(W + 8) / 4},0 q-${(W + 8) / 8},10 -${(W + 8) / 4},0 q-${(W + 8) / 8},10 -${(W + 8) / 4},0z" fill="url(#tstripe)" stroke="#a42c4e" stroke-width="2" stroke-linejoin="round"/>
      <rect x="${L + 8}" y="${y - 34}" width="40" height="26" rx="3" class="win"/>
      <ellipse cx="${L + 20}" cy="${y - 14}" rx="8" ry="5" fill="#d98a3c"/><ellipse cx="${L + 36}" cy="${y - 14}" rx="8" ry="5" fill="#c97a2c"/><ellipse cx="${L + 28}" cy="${y - 21}" rx="7" ry="4.5" fill="#e6a050"/>
      <rect x="${L + 58}" y="${y - 36}" width="22" height="36" rx="4" fill="#6b4226"/><circle cx="${L + 75}" cy="${y - 18}" r="1.8" fill="#f4c430"/></g>`;
  }
  function bandstand(x, y) {
    let notes = '';
    for (let i = 0; i < 3; i++) notes += `<g class="note" style="--i:${i}"><path d="M${x - 20 + i * 20},${y - 120}v-12l8,-3v12" fill="none" stroke="#4a2f52" stroke-width="2"/><circle cx="${x - 22 + i * 20}" cy="${y - 120}" r="3" fill="#4a2f52"/><circle cx="${x - 14 + i * 20}" cy="${y - 123}" r="3" fill="#4a2f52"/></g>`;
    return `<g class="bandstand">
      <ellipse cx="${x}" cy="${y}" rx="58" ry="10" fill="#c98b4b"/><rect x="${x - 56}" y="${y - 14}" width="112" height="14" fill="#c98b4b"/><ellipse cx="${x}" cy="${y - 14}" rx="56" ry="9" fill="#e2a865"/>
      ${[-46, -16, 16, 46].map(dx => `<rect x="${x + dx - 3}" y="${y - 76}" width="6" height="62" fill="#fff6ea" stroke="#c9b9a6" stroke-width="1"/>`).join('')}
      <path d="M${x - 48},${y - 30}h96" stroke="#fff6ea" stroke-width="3"/>
      <path d="M${x - 62},${y - 72} Q${x},${y - 124} ${x + 62},${y - 72}Z" fill="#1fc98e" stroke="#128a5f" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x - 62},${y - 72} Q${x - 46},${y - 62} ${x - 31},${y - 72} Q${x - 15},${y - 62} ${x},${y - 72} Q${x + 15},${y - 62} ${x + 31},${y - 72} Q${x + 46},${y - 62} ${x + 62},${y - 72}Z" fill="#128a5f"/>
      <circle cx="${x}" cy="${y - 102}" r="5" fill="#f4c430"/>${notes}</g>`;
  }
  function ferris(x, y) {
    const hy = y - 96, R = 70, n = 8;
    let spokes = '', cabs = '';
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU_, cx = f1(x + Math.cos(a) * R), cy = f1(hy + Math.sin(a) * R);
      spokes += `<path d="M${x},${hy}L${cx},${cy}" stroke="#fff6ea" stroke-width="2"/>`;
      cabs += `<circle cx="${cx}" cy="${cy}" r="9" fill="${COLOR_HEX[i % 6]}" stroke="#4a2f52" stroke-width="2"/>`;
    }
    return `<g class="ferris">
      <path d="M${x - 46},${y}L${x},${hy}L${x + 46},${y}" fill="none" stroke="#7a5a86" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
      <g class="wheel" style="transform-origin:${x}px ${hy}px"><circle cx="${x}" cy="${hy}" r="${R}" fill="none" stroke="#fff6ea" stroke-width="4"/>
      <circle cx="${x}" cy="${hy}" r="${R - 14}" fill="none" stroke="#fff6ea" stroke-width="1.6" opacity=".7"/>${spokes}${cabs}</g>
      <circle cx="${x}" cy="${hy}" r="7" fill="#f4a72c" stroke="#4a2f52" stroke-width="2"/></g>`;
  }
  function lanternBridge(x, y) {
    let lan = '';
    for (let i = 0; i < 5; i++) {
      const k = i / 4, lx = x - 64 + k * 128, ly = y - 66 - Math.sin(Math.PI * k) * 18;
      lan += `<g class="lantern" style="--i:${i}"><path d="M${f1(lx)},${f1(ly - 16)}v8" stroke="#4a2f52" stroke-width="1.6"/><rect x="${f1(lx - 5)}" y="${f1(ly - 8)}" width="10" height="13" rx="4" fill="${COLOR_HEX[(i * 3 + 1) % 6]}" stroke="#4a2f52" stroke-width="1.4"/></g>`;
    }
    return `<g class="bridge">
      <path d="M${x - 84},${y + 4} Q${x},${y - 6} ${x + 84},${y + 4} V${y + 10} H${x - 84}Z" class="water"/>
      <path d="M${x - 80},${y} L${x - 80},${y - 30} Q${x},${y - 72} ${x + 80},${y - 30} L${x + 80},${y} L${x + 44},${y} Q${x},${y - 46} ${x - 44},${y}Z" fill="#c9a98a" stroke="#8a6a4a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x - 80},${y - 30} Q${x},${y - 72} ${x + 80},${y - 30}" fill="none" stroke="#8a6a4a" stroke-width="3"/>
      <path d="M${x - 70},${y - 36}v-22M${x + 70},${y - 36}v-22" stroke="#6b4226" stroke-width="4" stroke-linecap="round"/>
      <path d="M${x - 70},${y - 58} Q${x},${y - 98} ${x + 70},${y - 58}" fill="none" stroke="#4a2f52" stroke-width="1.6"/>${lan}</g>`;
  }
  // bekk under lyktebrua (bare i byen, ikke på kortet)
  function creek(x, y) {
    return `<path class="water creek" d="M${x - 128},${y + 12} C${x - 110},${y - 14} ${x - 60},${y - 22} ${x},${y - 20} S${x + 112},${y - 6} ${x + 136},${y + 12}Z"/>
      <path d="M${x - 60},${y - 10} q10,-4 20,0 M${x + 30},${y - 12} q10,-4 20,0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>`;
  }
  // skøytebane: is i en snøvoll, et lite gjerde, vimpler og en snømann
  function iceRink(x, y) {
    let posts = '', flags = '';
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1 + i / 6), px = f1(x + Math.cos(a) * 88), py = f1(y - 30 + Math.sin(a) * 22); posts += `<rect x="${f1(px - 2.5)}" y="${f1(py - 16)}" width="5" height="18" rx="2" fill="#a86c3c"/>`; }
    for (let i = 0; i < 8; i++) { const k = i / 7, fx = x - 80 + k * 160, fy = y - 64 + Math.sin(Math.PI * k) * -10; flags += `<path class="flag" style="--i:${i}" d="M${f1(fx - 6)},${f1(fy)}h12l-6,11z" fill="${COLOR_HEX[(i * 2) % 6]}"/>`; }
    return `<g class="rink">
      <ellipse cx="${x}" cy="${y - 22}" rx="98" ry="26" fill="#f4fbff" stroke="#bfe0f5" stroke-width="2"/>
      ${posts}
      <path d="M${x - 88},${y - 46} Q${x},${y - 60} ${x + 88},${y - 46}" fill="none" stroke="#a86c3c" stroke-width="3"/>
      <path d="M${x - 82},${y - 64} Q${x},${y - 84} ${x + 82},${y - 64}" fill="none" stroke="#4a2f52" stroke-width="1.4"/>${flags}
      <ellipse cx="${x}" cy="${y - 24}" rx="84" ry="18" class="ice"/>
      <path class="ice-shine" d="M${x - 50},${y - 28} q20,-6 44,-2 M${x + 12},${y - 18} q22,-5 40,0 M${x - 20},${y - 14} q10,-3 20,-1" fill="none" stroke-width="2.4" stroke-linecap="round"/>
      <g transform="translate(${x + 70},${y - 40}) scale(.42) translate(-50,-96)">${snowmanArt(2, 0)}</g></g>`;
  }
  function festStage(x, y) {
    let bulbs = '';
    for (let i = 0; i < 9; i++) bulbs += `<circle class="bulb" style="--i:${i}" cx="${f1(x - 56 + i * 14)}" cy="${f1(y - 96 + Math.sin(Math.PI * i / 8) * -6)}" r="3.2"/>`;
    return `<g class="stage">
      <rect x="${x - 66}" y="${y - 24}" width="132" height="24" rx="3" fill="#a86c3c"/><rect x="${x - 70}" y="${y - 28}" width="140" height="7" rx="3" fill="#c98b4b"/>
      <rect x="${x - 62}" y="${y - 92}" width="124" height="64" fill="#2b1b31"/>
      <path d="M${x - 62},${y - 92} h34 q-6,34 -10,64 h-24z" fill="#ef476f"/><path d="M${x + 62},${y - 92} h-34 q6,34 10,64 h24z" fill="#ef476f"/>
      <path d="M${x - 70},${y - 92} Q${x},${y - 122} ${x + 70},${y - 92} v8 h-140z" fill="#f4a72c" stroke="#b8741a" stroke-width="2"/>
      ${bulbs}
      <path d="M${x - 8},${y - 52}l8,-14l8,14l-8,6z" fill="#ffc43d" opacity=".9"/></g>`;
  }
  function garden(x, y, mini) {
    const fl = (x, y, c) => `<g class="flower"><path d="M${x},${y}v-9" stroke="#2f8a4a" stroke-width="2"/><circle cx="${x}" cy="${y - 11}" r="4.4" fill="${c}"/><circle cx="${x}" cy="${y - 11}" r="1.6" fill="#fff3c4"/></g>`;
    let s = '<g class="garden">';
    // bildet på byggekortet: et lite blomsterbed rundt (x, y); i byen: blomster langs hele bakken (DECO)
    if (mini) {
      s += `<ellipse cx="${x}" cy="${y - 4}" rx="62" ry="12" fill="#6b4a2e"/><ellipse cx="${x}" cy="${y - 6}" rx="58" ry="9" fill="#87603c"/>`;
      for (let i = 0; i < 9; i++) s += fl(x - 52 + i * 13, y - 6 - (i % 2) * 6, COLOR_HEX[(i * 5) % 6]);
      s += `<ellipse cx="${x - 60}" cy="${y - 6}" rx="12" ry="8" fill="#3f9a52"/><ellipse cx="${x + 60}" cy="${y - 6}" rx="12" ry="8" fill="#3f9a52"/>`;
      return s + '</g>';
    }
    for (let i = 0; i < 16; i++) s += fl(14 + i * 40 + (i % 2) * 8, TH - 4 - (i % 3) * 4, COLOR_HEX[(i * 5) % 6]);
    s += `<ellipse cx="206" cy="${GROUND + 2}" rx="16" ry="9" fill="#3f9a52"/><ellipse cx="300" cy="${GROUND + 2}" rx="12" ry="7" fill="#3f9a52"/><ellipse cx="452" cy="${GROUND + 2}" rx="14" ry="8" fill="#3f9a52"/>`;
    return s + '</g>';
  }
  function balloon(x, y) {
    return `<g class="balloon"><path d="M${x - 30},${y - 60} a30,32 0 1 1 60,0 q0,18 -20,34 h-20 q-20,-16 -20,-34z" fill="url(#tstripe3)" stroke="#128a5f" stroke-width="2.5"/>
      <path d="M${x - 10},${y - 26}l2,14M${x + 10},${y - 26}l-2,14" stroke="#6b4226" stroke-width="1.6"/><rect x="${x - 10}" y="${y - 12}" width="20" height="14" rx="3" fill="#a86c3c"/></g>`;
  }
  function playground(x, y) {
    return `<g class="playground"><path d="M${x - 58},${y}L${x - 44},${y - 76}L${x - 30},${y}M${x + 2},${y}L${x - 12},${y - 76}L${x - 26},${y}M${x - 48},${y - 74}h40" stroke="#48b7f8" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path d="M${x - 36},${y - 72}v46M${x - 20},${y - 72}v46" stroke="#4a2f52" stroke-width="1.5"/><rect x="${x - 40}" y="${y - 28}" width="24" height="5" rx="2" fill="#ef476f"/>
      <path d="M${x + 16},${y}v-56h14v56M${x + 30},${y - 50}Q${x + 50},${y - 30} ${x + 60},${y}" stroke="#f4a72c" stroke-width="5" fill="none" stroke-linejoin="round"/><rect x="${x + 14}" y="${y - 60}" width="18" height="6" rx="2" fill="#f4a72c"/></g>`;
  }
  function lighthouse(x, y) {
    return `<g class="lighthouse"><path d="M${x - 20},${y}L${x - 13},${y - 120}h26L${x + 20},${y}z" fill="#fff6ea" stroke="#c9b9a6" stroke-width="2"/>
      <path d="M${x - 18},${y - 30}h36l-2,-24h-32zM${x - 15},${y - 84}h30l-1,-20h-28z" fill="#ef476f"/>
      <rect x="${x - 14}" y="${y - 140}" width="28" height="20" rx="3" class="win"/><path d="M${x - 18},${y - 140}L${x},${y - 156}L${x + 18},${y - 140}z" fill="#4a2f52"/></g>`;
  }
  function cottage(x, y, h = 0) {
    const wall = COLOR_HEX[h % 6], roof = ['#b5562f', '#4a2f52', '#a8473a'][h % 3];
    return `<g class="cottage"><rect x="${x - 40}" y="${y - 64}" width="80" height="64" rx="3" fill="${wall}"/>
      <path d="M${x - 46},${y - 62}L${x},${y - 98}L${x + 46},${y - 62}Z" fill="${roof}" stroke="${roof}" stroke-width="4" stroke-linejoin="round"/>
      <rect x="${x - 30}" y="${y - 50}" width="16" height="16" rx="2" class="win"/><rect x="${x + 14}" y="${y - 50}" width="16" height="16" rx="2" class="win"/>
      <rect x="${x - 9}" y="${y - 30}" width="18" height="30" rx="3" fill="#4a2f52"/>
      <path d="M${x},${y - 98}v-10" stroke="#4a2f52" stroke-width="2"/><path class="pennant" d="M${x},${y - 108}l14,4l-14,4z" fill="#f4a72c"/></g>`;
  }

  // Spaserende figurer – byens folk med navn (store.townFolk), noen med kjæledyr. To felt: bakgata og promenaden.
  // Trykk på en gående: et lite kort med navn, hvor den ble reddet, replikken og kjæledyret.
  // pass6 C2: hver figur har sin egen <g> som lages én gang; hver frame flyttes bare transform, og kroppen tegnes på nytt
  // bare når posituren endrer seg (gange i 12 faser, hvile ~5 ganger/s). Livet følger kameraet (mål helst i utsnittet),
  // figurene holder avstand, skøyteløpere på isbanen og en dirigent i musikkpaviljongen. Står stille når byen ikke synes.
  function townWalkers(scope, pan, svgEl) {
    const T = scope.data.town, total = data.totalRescued | 0;
    const W0 = () => T.L?.W || 640;
    const n = walkerCount(total, W0());
    const folk = n ? folkList(n) : [];
    // pass7 C2: Pip the Mischief Kid bor i byen når han er fanget (store.pip.caught) – en egen gående med kort
    { const pc = Math.max(0, data.pip?.caught | 0);
      if (pc > 0) { const PL = Array.isArray(S.PIP_LINES) && S.PIP_LINES.length ? S.PIP_LINES : ['Pip promised to behave. He had his fingers crossed.'];
        folk.splice(Math.min(1, folk.length), 0, { id: -777, pip: true, name: 'Pip', nick: 'the Mischief Kid', color: 5, hood: 'cat', old: false,
          where: pc === 1 ? `Caught${data.pip.last?.levelName ? ` in ${data.pip.last.levelName}` : ''} – now lives in town` : `Caught ${pc} times – still grinning`, line: PL[(pc - 1) % PL.length], pet: null }); } }
    T.folk = folk;
    const newestEl = $(scope, '.newest');
    if (newestEl && folk.some(f => f.name)) {
      const shown = folk.filter(f => f.name).slice(0, 6);
      newestEl.innerHTML = `<h4 class="newest-h">Newest in town</h4><ul class="newest-list">${shown.map(f => `<li><button class="nf-btn" type="button" data-folk="${f.id}">
        <svg viewBox="24 -4 52 54" aria-hidden="true">${folkFig(f, { face: 'happy', shadow: false })}</svg><span><b>${esc(f.nick ? `${f.name} ${f.nick}` : f.name)}</b><small>${esc(shortWhere(f))}${rescuedTimes(f) > 1 ? ` · rescued ${rescuedTimes(f)}×` : ''}</small></span></button></li>`).join('')}</ul>`;
    }
    const rm = reduced();
    const hoods = S.unlockedHoods(data);
    const BAND = { b: [GROUND + 18, GROUND + 86], f: [FRONT + 16, TH - 6] };
    const scaleAt = w => w.fixS || ((w.band === 'f' ? .84 : .66) + (w.y - BAND[w.band][0]) / 420);
    let rs = 7;
    const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
    // mål på panoramaet hurtigbufres (ingen tvungen layout per frame): ResizeObserver + scroll-hendelse
    let PH = pan.clientHeight || 300, PW = pan.clientWidth || 360, SL = pan.scrollLeft;
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => { PH = pan.clientHeight || PH; PW = pan.clientWidth || PW; SL = pan.scrollLeft; }); ro.observe(pan); scope.cleanups.push(() => ro.disconnect()); }
    { const onS = () => { SL = pan.scrollLeft; }; pan.addEventListener('scroll', onS, { passive: true }); }
    const ph = () => PH;
    const view = () => { const x0 = SL / PH * TH; return [x0, x0 + PW / PH * TH]; };
    const walkers = [];
    scope.cleanups.push(() => { for (const w of [...extras, ...walkers]) { for (const u of w.wurls || []) URL.revokeObjectURL(u); if (w.iurl) URL.revokeObjectURL(w.iurl); w.wurls = []; w.wcache = null; } });
    // ledig plass: ingen andre står (eller er på vei til å stå) nærmere enn ~46 enheter i samme felt
    // pass8 C2: … and nobody stops where a building sign hangs in front of them
    const bySign = (tx, ty) => (T.signs || []).some(s => tx > s.x0 - 16 && tx < s.x1 + 16 && ty - 74 < s.y1 && ty > s.y0);
    const freeAt = (w, tx, ty) => !bySign(tx, ty) && !walkers.some(o => o !== w && !o.fixS && o.band === w.band && o.state !== 'wait' && Math.abs((o.state === 'walk' ? o.tx : o.x) - tx) < 46 && Math.abs((o.state === 'walk' ? o.ty : o.y) - ty) < 26);
    const spotX = (w, nearView) => {
      const W = W0(), [v0, v1] = view();
      let best = 30 + rnd() * (W - 60);
      for (let k = 0; k < 8; k++) {
        const inV = nearView && rnd() < .75;
        const x = inV ? clamp(v0 + 30 + rnd() * Math.max(10, v1 - v0 - 60), 30, W - 30) : 30 + rnd() * (W - 60);
        if (freeAt(w, x, w.ty ?? w.y)) return x;
        best = x;
      }
      return best;
    };
    folk.forEach((f, i) => {
      const band = i % 3 === 2 ? 'f' : 'b', [y0, y1] = BAND[band], y = lerp(y0, y1, rnd());
      const fromLeft = rnd() < .5, W = W0();
      const w = {
        f, band, color: f.color | 0, seed: 100 + ((Math.abs(f.id | 0) * 13) % 900), lk: folkLook(f, hoods, i),
        x: fromLeft ? -40 - rnd() * 60 : W + 40 + rnd() * 60, y, dir: fromLeft ? 1 : -1,
        state: 'wait', until: (rm ? 0 : .3 + rnd() * 4 + i * .3), tx: 0, ty: y, dist: 0, speed: 0, turnT: -1, t0: 0, look: 0,
      };
      walkers.push(w);
      // de fleste er allerede i byen (helst der du ser), resten kommer gående inn fra sidene
      if (i % 3 !== 1 || rm) { w.x = spotX(w, true); w.state = 'idle'; w.until = rm ? 1e9 : .4 + rnd() * 3; w.idleT = -rnd() * 3; w.look = rnd() < .5 ? -1 : 1; }
    });
    // faste roller i byen: skøyteløpere på isbanen, en dirigent i musikkpaviljongen (ikke kort, bare liv)
    const extras = [];
    const itemK = k => T.L?.items.find(o => o.kind === k && o.state === 'built');
    { const rk = itemK('rink');
      if (rk) for (let k = 0, nk = upTier(rk.p.id) >= 1 ? 3 : 1; k < nk; k++) extras.push({ role: 'skate', band: 'f', fixS: .5, color: (k * 2 + 1) % 6, seed: 300 + k * 37, lk: { hood: hoods[(k * 2) % hoods.length] || 'bear', outfit: { neck: 'scarf' } },
        cx: rk.x, cy: rk.y - 24, ph0: k * TAU_ / 3 + .4, sp: (k % 2 ? -.55 : .6), rx: 64 - k * 10, ry: 10 - k * 2, x: rk.x, y: rk.y - 24, dir: 1, state: 'skate', f: { id: -300 - k } });
      const bs = itemK('bandstand');
      if (bs) extras.push({ role: 'band', band: 'f', fixS: .52, color: 4, seed: 404, lk: { hood: 'cat', outfit: { neck: 'bowtie' } }, x: bs.x, y: bs.y - 13, dir: 1, state: 'band', f: { id: -400 } }); }
    if (!walkers.length && !extras.length) return;
    if (T.party) for (const e of extras) e.lk = { ...e.lk, outfit: { ...(e.lk.outfit || {}), head: 'partyhat' } };   // pass7 C2: alle i festhatt
    const pickTarget = (w, fast) => {
      const W = W0(), goOut = !fast && rnd() < .08, [y0, y1] = BAND[w.band];
      w.ty = clamp(w.y + (rnd() - .5) * 40, y0, y1);
      let tx = goOut ? (rnd() < .5 ? -70 : W + 70) : spotX(w, true);
      if (!goOut && Math.abs(tx - w.x) < 70) tx = clamp(w.x + (rnd() < .5 ? -1 : 1) * (100 + rnd() * 140), 30, W - 30);
      w.tx = tx;
      const ndir = Math.sign(tx - w.x) || 1;
      w.turnT = ndir !== w.dir || w.state === 'idle' ? .18 : 0;
      w.fromAng = w.state === 'walk' ? w.dir * 90 : 0;
      w.dir = ndir; w.state = 'walk'; w.speed = 32 + rnd() * 14; w.t0 = -1; w.out = goOut; w.sx = undefined;
    };
    // ── kortet ──
    const cardEl = $(scope, '.folk-card');
    let selW = null, offBack = null;
    const closeCard = (viaBack) => {
      if (selW) { selW.sel = false; selW.until = .6; selW = null; }
      if (offBack && !viaBack) { try { offBack(); } catch (e) {} }
      offBack = null;
      cardEl.classList.remove('on'); later(scope, () => { if (!selW) cardEl.hidden = true; }, 220);
    };
    T.closeCard = () => { if (selW || !cardEl.hidden) closeCard(); };
    const dropTip = () => { const tip = $(scope, '.town-tip'); if (tip) { tip.classList.add('gone'); later(scope, () => tip.remove(), 300); } try { localStorage.setItem((S.KEY || 'skyv-v2') + '-towntip', '1'); } catch (e) {} };
    const openCard = w => {
      if (selW && selW !== w) { selW.sel = false; selW.until = .6; }
      selW = w; w.sel = true; w.dancing = null;
      if (w.state === 'wait') { const [v0, v1] = view(); w.x = clamp((v0 + v1) / 2, 40, W0() - 40); }
      w.state = 'idle'; w.turnT = 0; w.idleT = performance.now() / 1000; w.until = 1e9; w.act = 'wave'; w.pair = null;
      const f = w.f, nm = f.name ? (f.nick ? `${f.name} ${f.nick}` : f.name) : 'A rescued friend';
      const pet = f.pet && f.pet.name ? f.pet : null, times = rescuedTimes(f);
      const petArt = pet && typeof F.pet === 'function' ? (() => { try { return F.pet(pet.kind, 'sit', f.id | 0); } catch (e) { return ''; } })() : '';
      cardEl.innerHTML = `<button class="fc-x" type="button" aria-label="Close">×</button>
        <svg class="fc-fig" viewBox="${pet && petArt ? '0 -10 150 110' : '0 -10 100 110'}" aria-hidden="true">${folkFig(f, { face: 'happy', RH: [76, 16], LH: [37, 74], thumb: null }, w.lk)}${pet && petArt ? `<g transform="translate(84,40) scale(.6)">${petArt}</g>` : ''}</svg>
        <div class="fc-txt"><b class="fc-name">${esc(nm)}</b>${f.birthday ? `<span class="fc-bday">${PARTY_SVG}Birthday kid!</span>` : ''}${f.rare ? `<span class="fc-rare">Rare friend</span>` : ''}${times > 1 ? `<span class="fc-times">Rescued ${times}×</span>` : ''}
          <small class="fc-where">${esc(f.where || 'Rescued on the board')}</small>
          ${f.line ? `<p class="fc-line">“${esc(f.line)}”</p>` : times > 2 ? `<p class="fc-line">“Lost again? Me? Never. Well… ${times} times.”</p>` : ''}
          ${pet && !String(f.line || '').includes(pet.name) ? `<p class="fc-pet">${esc(pet.name)} the ${esc(pet.kind)} goes everywhere with them.</p>` : ''}</div>`;
      cardEl.hidden = false; void cardEl.offsetWidth; cardEl.classList.add('on');
      cardEl.querySelector('.fc-x').addEventListener('click', () => closeCard());
      // Android tilbake lukker kortet først (C1: pushBackStep)
      if (!offBack && typeof pushBackStep === 'function') { try { offBack = pushBackStep(scope, () => { offBack = null; closeCard(true); }); } catch (e) { offBack = null; } }
      if (f.line || times > 2) snd('babble', f.rare ? { rare: f.rare, color: f.color | 0, id: f.id } : f, String(f.line || 'Lost again? Me? Never.')); else snd('hei', 0, f);   // pass8 C2: they say it in their own voice
      announce(`${nm}. ${f.where || ''} ${f.line || ''}`);
    };
    // trykk (ikke dra) på scenen: nærmeste gående under fingeren – treffsone ≥ 44 px
    let down = null;
    pan.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
    pan.addEventListener('pointerup', e => {
      if (!down) return; const d = down; down = null;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || performance.now() - d.t > 700) return;
      let p;
      try { const pt = svgEl.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; p = pt.matrixTransform(svgEl.getScreenCTM().inverse()); } catch (er) { return; }
      const R = 22 * TH / ph();                                    // 22 px i scene-enheter
      let best = null, bd = 1e9;
      for (const w of walkers) {
        if (w.state === 'wait') continue;
        const s = scaleAt(w), cy = w.y - 48 * s, rx = Math.max(R, 26 * s), ry = Math.max(R, 50 * s);
        const dx = (p.x - w.x) / rx, dy = (p.y - cy) / ry, dd = dx * dx + dy * dy;
        if (dd > 1) continue;
        const sc = dd + (w.band === 'f' ? 0 : .15);
        if (sc < bd) { bd = sc; best = w; }
      }
      if (best) { dropTip(); openCard(best); } else if (selW) closeCard();
    });
    pan.addEventListener('pointercancel', () => { down = null; }, { passive: true });
    for (const b of $$(scope, '[data-folk]')) b.addEventListener('click', () => {
      const w = walkers.find(x => String(x.f.id) === b.dataset.folk); if (!w) return;
      if (w.state === 'wait') { w.x = clamp(w.x < 0 ? 60 : W0() - 60, 40, W0() - 40); w.state = 'idle'; }
      try { pan.scrollTo({ left: Math.max(0, w.x / TH * ph() - pan.clientWidth / 2), behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
      try { $(scope, '.town-wrap').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
      openCard(w);
    });
    const onKey = e => { if (e.key === 'Escape' && selW && !openSheets.length) { e.preventDefault(); closeCard(); } };
    document.addEventListener('keydown', onKey); scope.cleanups.push(() => document.removeEventListener('keydown', onKey));
    scope.cleanups.push(() => { if (offBack) { try { offBack(); } catch (e) {} offBack = null; } });

    // festen: alle kommer fram og danser to og to midt i utsnittet (kalles fra town() → festival)
    T.dance = (sec = 4.6) => {
      const [v0, v1] = view(), t = performance.now() / 1000;
      for (const b of ['b', 'f']) {
        const L = walkers.filter(w => w.band === b && !w.sel).sort((a, c) => a.x - c.x);
        const np = Math.ceil(L.length / 2); if (!np) continue;
        L.forEach((w, k) => {
          const pi = k >> 1, cx = v0 + (pi + .5) * (v1 - v0) / np, side = k % 2 ? 1 : -1, partner = L[k + (k % 2 ? -1 : 1)] || null;
          if (w.state === 'wait') { w.x = side < 0 ? v0 - 30 : v1 + 30; }
          w.tx = clamp(cx + side * (partner ? 17 : 0), 30, W0() - 30); w.ty = clamp(w.y, ...BAND[b]); w.out = false; w.sx = undefined;
          w.dir = Math.sign(w.tx - w.x) || 1; w.state = 'walk'; w.turnT = 0; w.speed = Math.max(95, Math.abs(w.tx - w.x) / 1.3); w.dancing = { partner, until: t + sec }; w.pair = null; w.act = null;
        });
      }
    };

    // ── tegning ──
    const NS = 'http://www.w3.org/2000/svg';
    const mkG = (cls) => { const g = document.createElementNS(NS, 'g'); if (cls) g.setAttribute('class', cls); return g; };
    let gB = null, gF = null, oB = null, oF = null;
    const attach = () => {
      gB = svgEl.querySelector('.walkers.wb'); gF = svgEl.querySelector('.walkers.wf'); if (!gB || !gF) return false;
      oB = mkG('w-over'); oF = mkG('w-over');
      for (const w of [...extras, ...walkers]) { w.g = mkG(); w.gb = mkG(); w.gp = mkG(); w.g.append(w.gp, w.gb); w.g.style.display = 'none'; w.shown = false; w.bodyKey = ''; w.trB = ''; w.trP = ''; w.petKey = ''; w.drawAt = -1e9; }
      // rekkefølge: etter y (bak→fram); bakgata i gB, promenaden og faste roller i gF
      const order = L => L.slice().sort((a, b) => a.y - b.y);
      for (const w of order(walkers.filter(w => w.band === 'b'))) gB.appendChild(w.g);
      for (const w of order([...extras, ...walkers.filter(w => w.band === 'f')])) gF.appendChild(w.g);
      gB.appendChild(oB); gF.appendChild(oF);
      return true;
    };
    let onScreen = true, bakes = 0, asked = Infinity;
    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(es => { for (const e of es) onScreen = e.isIntersecting; });
      io.observe(pan); scope.cleanups.push(() => io.disconnect());
    }
    const WSTEP = TAU_ / 12 * STRIDE;                              // én av 12 gangfaser
    let lastT = performance.now(), lastDraw = 0, lastOrder = 0;
    // pass7 C2 (perf): 25 tegninger/s, ned til 15/s når maskinen sliter (snitt-frametid > 28 ms)
    let frameMs = 40, ema = 16;
    anim(now => {
      if (!svgEl.isConnected) return false;
      const rawDt = now - lastT;
      if (rawDt > 0 && rawDt < 250) { ema += (rawDt - ema) * .05; frameMs = ema > 28 ? 66 : ema < 21 ? 40 : frameMs; }
      const dt = Math.min(.1, rawDt / 1000); lastT = now;
      const t = now / 1000, W = W0();
      const hiddenNow = !onScreen || document.hidden;
      for (const w of walkers) {
        if (w.sel) continue;
        if (w.state === 'wait') { w.until -= dt; if (w.until <= 0 && !hiddenNow) { w.state = 'idle'; w.until = 0; pickTarget(w); w.turnT = 0; } continue; }
        if (w.state === 'idle') { w.until -= dt; if (w.turnT > 0) w.turnT -= dt; if (w.dancing && t > w.dancing.until) { w.dancing = null; w.until = Math.min(w.until, .8 + rnd() * 2); } if (w.until <= 0 && !w.dancing) pickTarget(w); continue; }
        if (w.turnT > 0) { w.turnT -= dt; continue; }
        const dx = w.tx - w.x, remain = Math.abs(dx);
        const tot = Math.abs(w.tx - (w.sx ?? (w.sx = w.x)));
        const ramp = Math.min(1, (tot - remain + 8) / 26, (remain + 4) / 30);
        const v = w.speed * clamp(ramp, .25, 1);
        const step = Math.min(remain, v * dt);
        const s = scaleAt(w);
        w.x += Math.sign(dx) * step;
        w.y += (w.ty - w.y) * Math.min(1, step / Math.max(remain, 1));
        w.dist += step / s;
        if (remain - step < .5) {
          w.sx = undefined;
          if (w.out) { w.state = 'wait'; w.until = 2 + rnd() * 5; w.x = w.x < 0 ? W + 50 : -50; w.dir = w.x < 0 ? 1 : -1; w.y = lerp(...BAND[w.band], rnd()); }
          else if (w.dancing) { w.state = 'idle'; w.until = Math.max(.5, w.dancing.until - t); w.turnT = .18; w.idleT = t; const p = w.dancing.partner; w.dir = p ? (Math.sign(p.tx - w.x) || 1) : 1; }
          else { w.state = 'idle'; w.until = 1.6 + rnd() * 3.6; w.turnT = .18; w.idleT = t; w.look = rnd() < .5 ? -1 : 1; }
        }
      }
      if (hiddenNow || now - lastDraw < (scope.data.town?.warm ? 400 : frameMs)) return; lastDraw = now;
      if (!gB || !gB.isConnected) { if (!attach()) return; }
      // bare de som er innenfor utsnittet tegnes (byen kan være flere skjermer bred)
      const [vv0, vv1] = view(), vx0 = vv0 - 70, vx1 = vv1 + 70;
      const vis = walkers.filter(w => w.state !== 'wait');
      // dybde: sorter på nytt av og til (y endrer seg sakte)
      if (now - lastOrder > 700) {
        lastOrder = now;
        for (const [g, L] of [[gB, walkers.filter(w => w.band === 'b')], [gF, [...extras, ...walkers.filter(w => w.band === 'f')]]]) {
          const want = L.slice().sort((a, b) => a.y - b.y);
          let ok = true; for (let i = 0, c = g.firstChild; i < want.length; i++, c = c?.nextSibling) if (c !== want[i].g) { ok = false; break; }
          if (!ok) { for (const w of want) g.appendChild(w.g); g.appendChild(g === gB ? oB : oF); }
        }
      }
      const cheering = t < (scope.data.cheerUntil || 0);
      for (const w of vis) {
        if (w.state !== 'idle' || w.sel || w.dancing) { w.pair = null; if (w.sel || w.dancing) continue; w.act = null; continue; }
        if (w.pair && (w.pair.state !== 'idle' || w.pair.pair !== w || w.pair.sel)) w.pair = null;
        if (!w.act) {
          const p = vis.find(o => o !== w && o.band === w.band && o.state === 'idle' && !o.sel && !o.pair && !o.dancing && Math.abs(o.x - w.x) > 30 && Math.abs(o.x - w.x) < 150 && Math.abs(o.y - w.y) < 22);
          if (p) { w.pair = p; p.pair = w; w.act = p.act = (w.seed + p.seed) % 3 ? 'talk' : 'ball'; p.until = w.until = Math.max(w.until, p.until, 3.5); p.idleT = w.idleT = t; }
          else w.act = ['look', 'wave', 'hop', 'look'][(w.seed + Math.floor(t)) % 4];
        }
      }
      const balls = [];
      const show = (w, on) => { if (w.shown !== on) { w.shown = on; w.g.style.display = on ? '' : 'none'; w.ask = 0; if (on) w.bodyKey = ''; } };
      // pass7 C2 (perf): gangfasene (12 per retning) bygges én gang per gående og byttes inn som ferdige noder
      // (ingen ny parsing); andre tegninger parses bare når strengen faktisk er ny.
      const night = T3.isDark() && T3.townReady(), artV = `${packVersion()}${night ? 'n' + nightVersion() : ''}`, lit = night ? nightArt : s => s, baking = T3.townReady(), bakeK = .75 * Math.min(3, Math.max(1.5, devicePixelRatio || 1));   // pass9 TOWN: moonlight without a filter
      const head = asked; asked = Infinity; let made = false;
      const setBody = (w, key, make, minMs) => {
        if (key === w.bodyKey) return;
        const fixed = 'wsb'.includes(key[0]);      // steps, skating and conducting: a few poses, drawn once each
        if (!fixed && now - w.drawAt < minMs && w.bodyKey) return;
        // one new drawing per frame, two on the way at most, the one that has waited longest first; the others keep their last step
        // a moment longer (or come in a moment later)
        if (baking && !(fixed && w.wver === artV && w.wcache?.has(key))) {
          if (!w.ask) w.ask = now;
          if (bakes > 1 || made || w.ask > head) { asked = Math.min(asked, w.ask); return; }
          made = true; w.ask = 0;
        }
        w.bodyKey = key; w.drawAt = now;
        if (fixed) {
          if (w.wver !== artV) { w.wver = artV; w.wcache = null; for (const u of w.wurls || []) URL.revokeObjectURL(u); w.wurls = []; }   // pass9: new art loaded
          const C = w.wcache || (w.wcache = new Map());
          let node = C.get(key);
          if (!node) {
            node = document.createElementNS(NS, 'g'); if (C.size < 40) C.set(key, node);
            const str = make(), plain = () => { node.innerHTML = lit(str); node.ok = true; };
            if (!baking) plain();
            else { const n = node, U = w.wurls; bakes++; bakeStr(str, bakeK, night).then(e => { bakes--; if (e) { n.replaceChildren(e); U.push(e.url); n.ok = true; } else if (!n.ok) { n.innerHTML = lit(str); n.ok = true; } if (w.bodyKey === key && w.gb.firstChild !== n) w.gb.replaceChildren(n); }); }
          }
          if (node.ok && (w.gb.firstChild !== node || w.gb.childNodes.length !== 1)) w.gb.replaceChildren(node);      // until then the last step stays
          w.bodyStr = null; return;
        }
        const str = make();
        if (str !== w.bodyStr) { w.bodyStr = str;
          if (!baking) { w.gb.innerHTML = lit(str); return; }
          bakes++; bakeStr(str, bakeK, night, rnd() < .06).then(e => { bakes--; if (w.bodyStr !== str || w.bodyKey !== key) { if (e) URL.revokeObjectURL(e.url); return; } if (e) w.gb.replaceChildren(e); else w.gb.innerHTML = lit(str); const old = w.iurl; w.iurl = e?.url; if (old) setTimeout(() => URL.revokeObjectURL(old), 1000); }); }
      };
      const place = (w, s) => { const tr = `translate(${f1(w.x - 50 * s)},${f1(w.y - 96 * s)}) scale(${f1(s * 1000) / 1000})`; if (tr !== w.trB) { w.trB = tr; w.gb.setAttribute('transform', tr); } };
      // faste roller
      for (const e of extras) {
        if (e.cx != null) { // skøyter: glir rundt isen
          const a = e.ph0 + (rm ? 0 : t * e.sp);
          e.x = e.cx + Math.cos(a) * e.rx; e.y = e.cy + Math.sin(a) * e.ry;
          e.dir = (-Math.sin(a) * e.sp) >= 0 ? 1 : -1;
        }
        if (e.x < vx0 || e.x > vx1) { show(e, false); continue; }
        show(e, true);
        const s = e.fixS;
        if (e.role === 'skate') {
          const k = Math.floor(t * 1.2 + e.seed) % 2;              // bytter fot litt av og til
          setBody(e, `s${e.dir}${k}`, () => figWalk(e.color, 0, e.dir, e.seed, e.lk, { sw: k ? .55 : -.55, by: -1, lean: 7, face: 'happy', NH: [70, 58], FH: [30, 56] }), 0);
        } else {
          const beat = Math.floor(t * 4) % 4;
          setBody(e, `b${beat}`, () => { const o = idlePose(e.color, e.seed, beat / 4 + .3); o.RH = [72 + (beat % 2 ? 4 : -2), beat % 2 ? 22 : 34]; o.LH = [30, beat > 1 ? 40 : 46]; o.thumb = null; o.face = beat === 2 ? 'open' : 'happy'; return F.fig(e.color, o, e.seed, e.lk) + '<path d="M78,' + (beat % 2 ? 18 : 30) + 'l10,-10" stroke="#4a2f52" stroke-width="2.4" stroke-linecap="round"/>'; }, 0);
        }
        place(e, s);
      }
      for (const w of walkers) {
        if (w.state === 'wait' || w.x < vx0 || w.x > vx1) { show(w, false); continue; }
        show(w, true);
        const s = scaleAt(w), lk = w.lk;
        let petPose = null, petKey = '';
        const deco = body => (w.sel ? `<ellipse class="w-ring" cx="50" cy="95" rx="26" ry="7"/>` : '') + body + (w.f.birthday && !w.sel ? `<g transform="translate(66,-8)">${MINI_BALLOON}</g>` : '');
        if (w.state === 'walk' && w.turnT <= 0) {
          const qs = frameMs > 40 ? 2 : 1, q = Math.round(w.dist / WSTEP / qs) * qs, qd = q * WSTEP, pq = Math.round(w.dist / 38 * 8);   // pass7 C2: sliter maskinen: 6 gangfaser
          setBody(w, `w${w.dir}|${((q % 12) + 12) % 12}`, () => deco(figWalk(w.color, qd, w.dir, w.seed, lk, { face: 'smile', lean: 2 })), 0);
          petPose = { name: 'walk', t: pq / 8, dir: w.dir }; petKey = `w${w.dir}${pq % 8}`;
        } else if (w.state === 'walk') {
          const k = 1 - w.turnT / .18;
          setBody(w, `t${w.dir}${f1(k)}`, () => deco(figTurnTo(w.color, { face: 'smile', lx: w.dir * 1.6, hx: 50 + w.dir * 1.4 }, w.seed, lk, w.fromAng || 0, w.dir * 90, k)), 30);
          petPose = { name: 'stand', view: 'side', dir: w.dir }; petKey = `s${w.dir}`;
        } else {
          const it = t - (w.idleT || 0), e = rm ? 0 : smooth(seg(it, .3, .7)) * smooth(seg(w.until, 0, .4));
          const p = w.pair;
          petPose = (w.seed % 3) ? 'sit' : { name: 'sniff', dir: w.dir }; petKey = (w.seed % 3) ? 'sit' : `n${w.dir}`;
          const dancing = w.dancing && cheering;
          const lively = w.sel || cheering || dancing || (e > 0 && w.act && w.act !== 'look') || w.turnT > 0;
          setBody(w, `i${Math.floor(now / (lively ? 66 : 220))}`, () => {
            const o = idlePose(w.color, w.seed, t);
            const restL = o.LH || [37, 74], restR = o.RH || [63, 74];
            let lift = 0;
            if (w.sel) {                                            // valgt: vinker til deg
              o.RH = [76 + Math.sin(t * TAU_ * 2.2) * 6, 16]; o.thumb = null; o.face = 'happy'; o.lx = 0; o.hx = 50;
            } else if (dancing) {                                   // festen: to og to, hånd i hånd, hopper i takt
              const pr = w.dancing.partner, d = pr ? (Math.sign(pr.x - w.x) || 1) : 1, beat = Math.sin(t * 8 + (d > 0 ? 0 : Math.PI));
              lift = Math.max(0, beat) * 7; o.face = 'open'; o.lx = 1.6 * d; o.hx = 50 + 1.4 * d; o.tilt = 5 * d * Math.sin(t * 4);
              const inner = pr ? (d > 0 ? [97, 50] : [3, 50]) : [74, 18], outer = [d > 0 ? 26 : 74, 14 + Math.sin(t * 9) * 5];
              if (d > 0) { o.RH = inner; o.LH = outer; } else { o.LH = inner; o.RH = outer; }
              o.thumb = null; if (lift > .3) { o.LF = [44, 95]; o.RF = [56, 95]; }
            } else if (cheering) {                                  // bygg / fest: alle hopper med armene i været
              const ck = smooth(seg((scope.data.cheerUntil || 0) - t, 0, .4)), ch = Math.max(0, Math.sin(t * 7 + w.seed));
              lift = ch * 8 * ck; o.face = 'open'; o.LH = lerpP(restL, [26, 18], ck); o.RH = lerpP(restR, [74, 18], ck); o.straight = true;
              if (lift > .3) { o.LF = [44, 95]; o.RF = [56, 95]; }
            } else if (p && e > 0) {
              const d = Math.sign(p.x - w.x) || 1;
              o.lx = 1.8 * d; o.hx = 50 + 1.6 * d;
              if (w.act === 'talk') {
                const me = Math.floor((t + (w.seed % 3)) / 1.6) % 2 === (w.seed < p.seed ? 0 : 1);
                const g = Math.sin(t * 7 + w.seed) * .5 + .5;
                if (me) { o.RH = lerpP(restR, [70 + 6 * g, 52 - 8 * g], e); o.face = g > .5 ? 'open' : 'happy'; w.bub = d; }
                else { o.face = 'happy'; o.tilt = 4 * d * e; w.bub = 0; }
              } else if (w.act === 'ball') {
                const phz = ((t + (w.seed < p.seed ? 0 : .7)) % 1.4) / 1.4, near = Math.max(0, 1 - Math.min(phz, 1 - phz) / .25);
                o.LH = lerpP(restL, [32, 30], near * e); o.RH = lerpP(restR, [68, 30], near * e); o.face = near > .5 ? 'open' : 'happy';
              }
            } else if (e > 0) {
              if (w.act === 'wave') { o.RH = lerpP(restR, [76 + Math.sin(t * TAU_ * 2.4) * 6, 16], e); o.thumb = null; o.face = 'happy'; o.ly = -.6; }
              else if (w.act === 'hop') { lift = Math.max(0, Math.sin(it * 6)) * 7 * e; if (lift > .3) { o.LF = [44, 95]; o.RF = [56, 95]; o.face = 'open'; o.LH = lerpP(restL, [28, 24], e); o.RH = lerpP(restR, [72, 24], e); } }
              else {
                const lookK = Math.sin(clamp(it - .5, 0, 99) * 1.3) * w.look;
                if (o.lx == null || Math.abs(o.lx) < .1) { o.lx = lookK * 1.8; o.hx = 50 + lookK * 1.4; }
              }
            }
            const k = w.turnT > 0 ? 1 - w.turnT / .18 : 1;
            let body = w.sel ? F.fig(w.color, o, w.seed, lk) : figTurnTo(w.color, o, w.seed, lk, w.dir * 90, 0, k);
            if (lift > .3) body = `<g transform="translate(0,${f1(-lift)})">${body}</g>`;
            // snakkeboble (tre prikker) over den som prater
            if (p && w.act === 'talk' && w.bub && e > 0) body += `<g transform="translate(${50 + w.bub * 6},-8)"><rect x="-13" y="-11" width="26" height="15" rx="7" fill="#fff" opacity=".92"/><path d="M-3,3l-2,6l7,-6z" fill="#fff" opacity=".92"/>${[-6, 0, 6].map((dx, i) => `<circle cx="${dx}" cy="-3.5" r="1.8" fill="#6b5a70" opacity="${(.4 + .6 * (Math.floor(t * 3) % 3 === i)).toFixed(1)}"/>`).join('')}</g>`;
            return deco(body);
          }, lively ? 60 : 200);
          if (p && w.act === 'ball' && e > 0 && w.seed < p.seed && Math.min(w.until, p.until) > .4) balls.push([w, p, t]);
          if (w.sel || cheering) { petPose = cheering && !w.sel ? { name: 'jump', h: Math.max(0, Math.sin(t * 7 + w.seed)) * 6 } : 'sit'; petKey = cheering && !w.sel ? `j${Math.floor(t * 10)}` : 'sit'; }
        }
        place(w, s);
        // kjæledyret går ved siden av (litt bak), sitter når eieren står
        if (w.f.pet && typeof F.pet === 'function' && petPose) {
          const ps = s * .6, px = w.x - w.dir * 33 * s, py = w.y + 3;
          const tr = `translate(${f1(px - 50 * ps)},${f1(py - 96 * ps)}) scale(${f1(ps * 1000) / 1000})`;
          if (tr !== w.trP) { w.trP = tr; w.gp.setAttribute('transform', tr); }
          if (night) petKey += artV;
          if (petKey !== w.petKey) { w.petKey = petKey; try { w.gp.innerHTML = lit(F.pet(w.f.pet.kind, typeof petPose === 'string' ? petPose : { ...petPose }, w.f.id | 0)); } catch (er) { w.gp.innerHTML = ''; } }
        }
      }
      // ballen mellom to som leker (eget lite lag per felt)
      let bB = '', bF = '';
      for (const [a, b, tt] of balls) {
        const phz = (tt % 1.4) / 1.4, fwd = phz < .5, u = fwd ? phz * 2 : (phz - .5) * 2;
        const A_ = fwd ? a : b, Bw = fwd ? b : a, sa = scaleAt(A_), sb = scaleAt(Bw);
        const x = lerp(A_.x, Bw.x, u), y = lerp(A_.y - 70 * sa, Bw.y - 70 * sb, u) - Math.sin(Math.PI * u) * 34;
        const c = `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(5 * lerp(sa, sb, u))}" fill="#ef476f" stroke="#fff" stroke-width="1.2"/>`;
        if (a.band === 'f') bF += c; else bB += c;
      }
      if (bB || oB.firstChild) oB.innerHTML = bB;
      if (bF || oF.firstChild) oF.innerHTML = bF;
    }, scope);
  }
  // utseende for en fra byen: sjeldne figurer med sitt særpreg, ellers hetta de hadde (gamle kjente får variasjon)
  function folkLook(f, hoods, i = 0) {
    if (f.pip) return { hood: 'cat', pip: true, outfit: myBirthday() ? { eyes: 'sunglasses', head: 'partyhat' } : { eyes: 'sunglasses' } };   // B1: look.pip = stripete hette
    if (f.rare) { const r = rareById(f.rare); if (r) return myBirthday() ? rareLook(r, { outfit: { head: 'partyhat' } }) : rareLook(r); }
    const hs = hoods && hoods.length ? hoods : ['bear'];
    const hood = !f.old && f.hood && f.hood !== 'bear' ? f.hood : hs[(Math.abs(f.id | 0) * 5 + (f.color | 0) + i) % hs.length];
    return { hood, ...(f.birthday || myBirthday() ? { outfit: { head: 'partyhat' } } : {}) };
  }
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
  function partyDeco(L) {
    const W = L.W || 640;
    if (T3.townReady()) { const a = T3.party(W, FRONT); if (a) return a; }
    let s = '<g class="party-deco" aria-hidden="true">';
    for (let x = 0; x < W; x += 230) s += buntingArc(x, Math.min(W, x + 230), 14 + (x / 230 % 2) * 10, 16);
    // lykter langs promenaden
    for (let x = 60, i = 0; x < W - 30; x += 120, i++) {
      const y = FRONT - 120 + (i % 2) * 8, c = COLOR_HEX[(i * 2 + 1) % 6];
      s += `<g transform="translate(${x} ${y})"><path d="M0,-18v8" stroke="#4a2f52" stroke-width="1.2"/><rect x="-7" y="-10" width="14" height="18" rx="6" fill="${c}" stroke="#4a2f52" stroke-width="1.2"/><rect x="-4" y="-7" width="8" height="12" rx="3.5" fill="#fff6c8" class="pl-glow" style="--i:${i % 5}"/><path d="M-4,-11h8M-3,8h6" stroke="#4a2f52" stroke-width="1.6" stroke-linecap="round"/></g>`;
    }
    // fyrverkeri over hustakene
    for (let x = 120, k = 0; x < W - 60; x += 260, k++) {
      const y = 40 + (k % 3) * 18, col = COLOR_HEX[(k * 2 + 3) % 6];
      s += `<g transform="translate(${x} ${y})"><g class="fw pfw" style="--i:${k % 3}">${Array.from({ length: 12 }, (_, j) => { const a = j / 12 * TAU_; return `<path d="M${f1(Math.cos(a) * 5)},${f1(Math.sin(a) * 5)}L${f1(Math.cos(a) * 22)},${f1(Math.sin(a) * 22)}" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`; }).join('')}<circle r="3.4" fill="#fff6dd"/></g></g>`;
    }
    return s + '</g>';
  }
  // banneret med din figur (din hette og bursdagskrone), Rollos innrømmelse, en liten fanfare og jubel
  function townParty(scope, pan) {
    const wrap = $(scope, '.town-wrap'); if (!wrap || wrap.querySelector('.party-ribbon')) return;
    let rollo = '';
    try { rollo = deps.lines?.extraLine?.('playerBdayRollo', hash(+today().replace(/\D/g, ''))) || deps.lines?.birthdayLine?.('Ringmaster Rollo') || ''; } catch (e) { rollo = ''; }
    if (!rollo || typeof rollo !== 'string') rollo = 'Fine. FINE. Today the record is yours. Happy birthday!';
    const me = look(); me.outfit = { ...me.outfit, head: 'bdcrown' };
    const el = document.createElement('div'); el.className = 'party-ribbon'; el.setAttribute('role', 'status');
    el.innerHTML = `<svg class="pr-me" viewBox="0 -24 100 124" aria-hidden="true">${F.fig(1, { face: 'open', RH: [78, 14], LH: [22, 14], thumb: null, shadow: false }, 9, me)}</svg>
      <div class="pr-txt"><b>Happy birthday!</b><small>The whole town is partying for you today.</small>
      <p class="pr-rollo">${whoFace('Ringmaster Rollo')}<span>“${esc(rollo)}”</span></p></div>`;
    wrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    $(scope, '.town-tip')?.remove();
    scope.data.cheerUntil = performance.now() / 1000 + 3.2;
    // B2: audio.birthday() spiller sangen i riktig toneart – én gang per økt i byen, ellers en kort fanfare
    if (A.birthday && !townParty.sung) { townParty.sung = true; snd('birthday'); later(scope, () => snd('cheer', 3), 4200); }
    else { snd('chest'); later(scope, () => snd('win'), 450); later(scope, () => snd('cheer', 3), 900); }
    later(scope, () => { el.classList.add('small'); }, 5200);
    el.addEventListener('click', () => el.classList.toggle('small'));
    announce('Happy birthday! The whole town is partying for you today.');
  }
  // Byfoto: absolutt alle reddede figurer stiller opp på ett bilde. Tegnes på et lerret (det kan være titusenvis):
  // hver eneste reddet figur får sin plass i flokken (data.totalRescued), de siste byfolkene med navn står foran, og
  // vennene fra Albumet er æresgjester. Flokken stiller seg opp bakfra, «Say cheese!», blits – ferdig bilde.
  const PHOTO_SVG = '<svg data-ic="camera" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="13" rx="3" fill="#7ad0ff" stroke="currentColor" stroke-width="1.8"/><path d="M8 7l1.6-2.6h4.8L16 7" fill="#7ad0ff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13.4" r="3.8" fill="#fff" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="9.8" r="1" fill="currentColor"/></svg>';
  function townPhoto(scope) {
    const total = data.totalRescued | 0;
    if (!total) return;
    let sh = $(scope, '.photo-sheet');
    if (!sh) {
      sh = document.createElement('div'); sh.className = 'sheet photo-sheet'; sh.hidden = true;
      sh.innerHTML = `<div class="sheet-card photo-card" role="dialog" aria-modal="true" aria-label="Town photo">
        <div class="m8-ptop"><h3>Town photo</h3><p class="photo-sub" aria-live="polite"></p></div>
        <div class="m8-shot"><div class="m8-photo"><div class="photo-frame"><canvas class="photo-cv" role="img" tabindex="0"></canvas><p class="photo-cheese" hidden>Say cheese!</p><div class="photo-flash"></div>
          <p class="m8-tag" hidden></p></div>
          <p class="m8-print"></p></div></div>
        <div class="m8-pside"><div class="m8-ptools"><button type="button" class="m8-find" data-act="photo-find" hidden>${FIND_SVG}<span>Find me</span></button>
          <button type="button" data-z="out" aria-label="Zoom out" disabled>−</button><button type="button" data-z="in" aria-label="Zoom in">+</button></div><p class="photo-cap"></p><div class="m8-wall"></div></div>
        <div class="photo-btns"><button class="btn" data-act="photo-again">Again!</button><button class="btn go" data-act="photo-close">Close</button></div></div>`;
      scope.el.appendChild(sh);
      const card = sh.querySelector('.photo-card'), tag = sh.querySelector('.m8-tag'), zIn = sh.querySelector('[data-z=in]'), zOut = sh.querySelector('[data-z=out]');
      sh._photo = createPhoto(sh.querySelector('.photo-cv'), {
        reduced, onDrag: dy => { card.scrollTop -= dy; },
        onView: v => {
          zOut.disabled = v.z <= 1.01;zIn.disabled = v.z >= v.zMax * .98;
          const m = v.mark, fr = tag.parentElement, on = !!m && m.s > 40 && m.x > 0 && m.x < fr.clientWidth && m.y > -m.s && m.y < fr.clientHeight;
          tag.hidden = !on; if (!on) return;
          if (tag._who !== m.w) { tag._who = m.w; tag.innerHTML = `<b>${esc(m.w.name)}</b>${m.w.where ? `<small>${esc(m.w.where)}</small>` : ''}`; }
          const w = tag.offsetWidth, tx = clamp(m.x - w / 2, 4, Math.max(4, fr.clientWidth - w - 4));
          tag.style.setProperty('--ax', `${f1(clamp(m.x - tx, 14, w - 14))}px`); tag.style.transform = `translate(${f1(tx)}px,${f1(Math.max(4, m.y - tag.offsetHeight - 10))}px)`;
        },
      });
      const sc = sheetCtl(scope, sh, { initial: '[data-act=photo-close]', onClose: () => { sh._run = (sh._run | 0) + 1; sh._photo.stop(); } });
      sh._ctl = sc;
      zIn.addEventListener('click', () => sh._photo.zoomBy(2)); zOut.addEventListener('click', () => sh._photo.zoomBy(.5));
      sh.querySelector('[data-act=photo-find]').addEventListener('click', () => { const w = sh._photo.find(); if (!w) return; announce(`${w.name}. ${w.where || ''}`); try { A.babble?.(w.f || { rare: w.rare?.id, color: w.rare?.color | 0, id: 7 }, w.name); } catch (e) {} });
      sh.querySelector('[data-act=photo-close]').addEventListener('click', () => sc.close());
      // Again: the next formation (rainbow, heart, star), always with everyone
      sh.querySelector('[data-act=photo-again]').addEventListener('click', () => { sh._count = 0; sh._form = (sh._form | 0) + 1; shoot(sh, scope); });
      sh.addEventListener('click', e => { if (e.target === sh) sc.close(); });
      // rotation / resize: the same picture, laid out again for the new frame
      let rt = 0, vw = innerWidth, vh = innerHeight;
      const onR = () => { clearTimeout(rt); rt = setTimeout(() => { if (cur !== scope || !sc.isOpen || (innerWidth === vw && Math.abs(innerHeight - vh) < 90)) return; vw = innerWidth; vh = innerHeight; shoot(sh, scope, { quick: true }); }, 220); };
      addEventListener('resize', onR); scope.cleanups.push(() => { clearTimeout(rt); removeEventListener('resize', onR); sh._photo.destroy(); sh._cast = null; setTimeout(() => { if (cur?.name !== 'game') releaseTiles(); }, 600); });
      sh._sync = () => { vw = innerWidth; vh = innerHeight; };
    }
    sh._count = 0; sh._sync(); sh._ctl.open();
    shoot(sh, scope);
  }
  const FIND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  const svgImg = async (markup, vb = '0 -14 100 114', w = 200, h = 228) => { try { markup = await sprInline(markup); } catch (e) { console.warn(e); } return new Promise(res => {
    const img = new Image();
    img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${Math.round(w)}" height="${Math.round(h)}">${markup}</svg>`);
  }); };
  // a figure for the photo, painted straight from its drawing (LOAD: as an SVG picture every sprite had to be packed into the text first)
  async function figImg(str) {
    try {
      const l0 = compile(str); if (!l0) return svgImg(str);
      await openSprites(pictures(l0).filter(o => !cutReady(o)).map(o => o.q), 4000); const l = compile(str); if (!l) return svgImg(str);
      return { paint(c, x, y, w) { const W = Math.ceil(w), k = document.createElement('canvas'); k.width = W; k.height = Math.ceil(w * 1.14); paint(k.getContext('2d'), l, w / 100, 0, -14); c.drawImage(k, x, y); k.width = k.height = 0; } };
    } catch (e) { return svgImg(str); }
  }
  // pass8 C2: layout, drawing and zoom live in photo.js; here only who is in it, the show around it and the photo wall
  async function shoot(sh, scope, o = {}) {
    const run = (sh._run = (sh._run | 0) + 1);
    const alive = () => sh._run === run && cur === scope && sh._ctl.isOpen;
    const total = data.totalRescued | 0, count = Math.min(total, sh._count || total);
    const viewer = sh._photo, cv = sh.querySelector('.photo-cv'), frame = sh.querySelector('.photo-frame'), q = s => sh.querySelector(s);
    const sub = q('.photo-sub'), cap = q('.photo-cap'), cheese = q('.photo-cheese'), again = q('[data-act=photo-again]');
    const quick = !!o.quick || reduced();                     // quick: same picture again after a rotation, no show
    sub.textContent = quick ? '' : 'Everyone, gather round…'; cheese.hidden = true; again.disabled = true; sh._busy = true; sh.classList.remove('ready');
    frame.classList.remove('flash'); cv.dataset.drawn = '';
    const u = await photoCast(sh, count, o.colors); if (!alive()) return;
    // the frame decides the size: the whole picture always fits, in portrait, landscape and after a rotation
    const [W, H] = photoSize(sh, count);
    q('.m8-print').innerHTML = `<b>Our town</b><span>${fmt(count)} rescued · ${esc(shortDate(today()))}</span>`;
    cv.setAttribute('aria-label', `Town photo: all ${fmt(count)} rescued figures together. Plus and minus zoom, the arrow keys look around.`);
    const res = await viewer.shoot({ count, W, H, colors: u.colors, images: u.images, frontIds: u.frontIds, frontNames: u.frontNames, frontWho: u.frontWho, named: u.named, bg: u.bg,
      formation: PHOTO_FORMS[(sh._form | 0) % PHOTO_FORMS.length], seed: (count * 7919 + 13 + (sh._form | 0) * 101) >>> 0, animate: !quick });
    if (!res || !alive()) return;
    if (!quick) {
      sub.textContent = 'Everyone’s here!'; cheese.hidden = false; snd('hei', 0);
      await new Promise(r => later(scope, r, 900)); if (!alive()) return;
      cheese.hidden = true; frame.classList.add('flash'); snd('snap'); vibrate(12);
    }
    cv.dataset.drawn = String(res.drawn); cv.dataset.rescued = String(count);
    if (!o.quick) snd('cheer', 2);
    sub.textContent = count === 1 ? 'Your very first rescue!' : count === total ? `All ${fmt(count)} rescued figures – every single one!` : `The day you reached ${fmt(count)} – everyone’s here!`;
    const names = u.frontNames.filter(Boolean);
    cap.innerHTML = names.length ? `Front row: <b>${names.slice(0, 5).map(esc).join(', ')}</b>${names.length > 5 ? ` and ${names.length - 5} more` : ''}.` : '';
    again.disabled = false; sh._busy = false; sh.classList.add('ready'); q('[data-act=photo-find]').hidden = !viewer.canFind;
    photoWall(sh, scope, run);
  }
  const STAGE_SVG = '<svg data-ic="stage" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v3H3z" fill="#fff6ea"/><path d="M4 7c0 5-.4 8-1 11h4c1.600-3 2-7 2-11zM20 7c0 5 .4 8 1 11h-4c-1.600-3-2-7-2-11z" fill="#fff6ea"/><path d="M2 18.500h20V21H2z" fill="#fff6ea"/><path d="M12 9.500l1 2.100 2.300.3-1.700 1.600.4 2.300-2-1.100-2 1.100.4-2.300-1.700-1.600 2.300-.3z" fill="#ffd35c"/></svg>';
  const PHOTO_FORMS =['rainbow', 'heart', 'star'];
  const PHOTO_MARKS = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 200000];
  // the free room for the picture inside the sheet, and its size: small groups wide, big crowds tall
  function photoSize(sh, count) {
    const col = sh.querySelector('.m8-shot'), fr = sh.querySelector('.photo-frame'), side = innerWidth > innerHeight && innerHeight <= 600;
    const maxH = side ? innerHeight - 84 : Math.max(230, Math.min(innerHeight - 330, 620)), maxW = Math.max(220, Math.floor(col.clientWidth) - 14);
    const asp = side || maxW > 560 ? .62 : photoAspect(count);
    const H = Math.round(Math.min(maxH, maxW * asp)), W = maxW;
    fr.style.width = `${W}px`; fr.style.height = `${H}px`;
    return [W, H];
  }
  // draw once to see which sprite packs are needed, and wait for them (at most 8 s: then the drawn figures step in)
  async function packsFor(draws) {
    for (const end = performance.now() + 8000; performance.now() < end;) { const m = packMisses(); for (const d of draws) d(); if (packMisses() === m) return; await new Promise(r => setTimeout(r, 120)); }
  }
  // who is in the picture: the newest named residents and the Album friends in front, the other named residents in the crowd,
  // everyone else by hood colour. Together exactly `count` figures (Album friends were rescued too, so they count as well).
  async function photoCast(sh, count, share) {
    const roster = (Array.isArray(data.roster) ? data.roster : []).filter(f => f && !f.rare && !f.pip).slice().reverse();
    const guests = albumKnown().slice(0, 12);
    const nFront = Math.min(12, roster.length, count), nGuest = Math.min(guests.length, Math.max(0, count - nFront));
    const who = f => ({ name: f.name ? (f.nick ? `${f.name} ${f.nick}` : f.name) : 'A rescued friend', where: f.where || (f.levelName ? `Rescued in ${f.levelName}` : ''), f });
    const people = Array.from({ length: 6 }, (_, c) => Math.max(0, data.people?.[c] | 0)), sum = people.reduce((a, b) => a + b, 0);
    const want = count - nFront - nGuest;
    const colors = people.map(p => (sum ? Math.floor(p * count / Math.max(sum, 1)) : 0));
    const guestCol = r => (Number.isFinite(+r.color) && r.color >= 0 ? (r.color | 0) % 6 : nameHash(r.id) % 6);
    for (const c of [...roster.slice(0, nFront).map(f => (f.color | 0) % 6), ...guests.slice(0, nGuest).map(guestCol)]) if (colors[c] > 0) colors[c]--;
    // rounding: hand out or take back one at a time until the crowd is exactly the rest
    let have = colors.reduce((a, b) => a + b, 0), c = 0;
    const real = sum ? people.map((p, i) => i).filter(i => people[i] > 0) : [0, 1, 2, 3, 4, 5];
    while (have < want) { colors[real[c++ % real.length]]++; have++; }
    while (have > want) { const i = c++ % 6; if (colors[i] > 0) { colors[i]--; have--; } }
    const base = VARIANTS * 6;
    if (!sh._cast) {
      const hoods = S.unlockedHoods ? S.unlockedHoods(data) : ['bear'], P = [{}, { RH: [76, 16], thumb: null }, {}, { LH: [24, 16], thumb: null }, { RH: [74, 14], LH: [26, 14], thumb: null, face: 'open' }, {}];
      const draw = [];                                        // pass9: everyone in the rendered look, each with a soft shadow on the square
      for (let col = 0; col < 6; col++) for (let v = 0; v < VARIANTS; v++) draw.push(() => F.fig(col, { face: 'happy', shadow: false, ...P[v] }, 37 * col + 11 * v + 5, { hood: hoods[(v + col) % hoods.length] || 'bear' }));
      roster.forEach((f, i) => draw.push(() => folkFig(f, i % 3 === 1 ? { face: 'happy', shadow: false, RH: [76, 16], thumb: null } : { face: 'happy', shadow: false })));
      guests.forEach((r, i) => draw.push(() => rareFig(r, i % 2 ? { shadow: false, RH: [76, 16], thumb: null } : { shadow: false }, 7 + i)));
      await packsFor([...draw, () => needPack('photo')]);
      const shade = '<ellipse cx="50" cy="96" rx="25" ry="4" fill="#4a2a3e" opacity=".16"/><ellipse cx="50" cy="96" rx="17" ry="2.6" fill="#4a2a3e" opacity=".26"/>';
      const L = draw.map(d => figImg(shade + d()));
      sh._cast = { images: await Promise.all(L), bg: await photoTown() };
    }
    // residents and friends mixed in the front row; friends spread between the residents
    const fr = [...roster.slice(0, nFront).map((f, i) => ({ id: base + i, name: f.name || '', who: who(f), k: (i + .5) / Math.max(1, nFront) })),
      ...guests.slice(0, nGuest).map((r, i) => ({ id: base + roster.length + i, name: r.name, who: { name: r.name, where: r.title || 'Rare friend', rare: r }, k: (i + .4) / Math.max(1, nGuest) }))].sort((a, b) => a.k - b.k);
    return { ...sh._cast, colors, frontIds: fr.map(x => x.id), frontNames: fr.map(x => x.name), frontWho: fr.map(x => x.who),
      named: roster.slice(nFront).map((f, i) => ({ color: (f.color | 0) % 6, id: base + nFront + i, who: who(f) })) };
  }
  // the player's own town on the hill behind them (built houses only), as one picture
  async function photoTown() {
    const inf = townInfo(), kinds = inf.built.map(id => kindOf(inf.projects.find(p => p.id === id))).filter(k => k !== 'generic');
    const tall = ['ferris', 'circus', 'balloon', 'houses', 'stage', 'carousel', 'bakery', 'bandstand', 'fountain'].filter(k => kinds.includes(k)).slice(0, 7);
    const L = tall.length ? tall : ['cottage', 'cottage', 'cottage'], order = []; L.forEach((k, i) => (i % 2 ? order.push(k) : order.unshift(k)));
    const day = T3.asDay || (f => f()), draw = () => day(() => { let x = 0, s = ''; order.forEach((k, i) => { const b = KIND_BOX[k] || KIND_BOX.generic; s += projArt(k, x - b[0], 200, { id: `c${i}` }); x += b[2] + 14; }); return [x, s]; });
    await packsFor([() => needPack('town'), draw]);
    const [x, s] = draw();
    const css = '.win{fill:#fff6c2}.water{fill:#7fd0ff}.leaf{fill:#3f9a52}.smoke circle{fill:#ffffffcc}.bulb{fill:#fff3c4}.drop{fill:#bfe6ff;opacity:0}.lamp-glow{opacity:0}text{display:none}';
    const w = Math.max(200, x), img = await svgImg(`<style>${css}</style>${townDefs}${s}`, `0 0 ${w} 206`, Math.min(1600, w), Math.min(1600, w) * 206 / w);
    return img ? { img, w, h: 206, k: 1 } : null;
  }
  // photo wall: a small framed photo for every milestone reached. Drawn from the numbers when needed (nothing is stored),
  // and here too everyone is in the picture. Tap one to see it large.
  async function photoWall(sh, scope, run) {
    const total = data.totalRescued | 0, got = PHOTO_MARKS.filter(m => m <= total), next = PHOTO_MARKS.find(m => m > total), box = sh.querySelector('.m8-wall');
    if (!got.length) { box.innerHTML = next ? `<p>First photo for the wall at <b>${fmt(next)}</b> rescued.</p>` : ''; return; }
    if (box.dataset.for !== String(total)) {
      box.dataset.for = String(total);
      box.innerHTML = `<h4>Photo wall</h4><ul>${[...got].reverse().map(m => `<li><button type="button" data-mark="${m}" aria-label="Photo at ${fmt(m)} rescued"><canvas width="192" height="144"></canvas><span>${fmt(m)}</span></button></li>`).join('')}${next ? `<li class="next" aria-label="Next photo at ${fmt(next)}"><i></i><span>${fmt(next)}</span></li>` : ''}</ul>`;
      for (const b of box.querySelectorAll('[data-mark]')) b.addEventListener('click', () => { if (sh._busy) return; sh._count = +b.dataset.mark; sh._form = 0; sh.querySelector('.photo-card').scrollTo?.({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); shoot(sh, scope, { quick: true }); });
    }
    const on = () => sh._run === run && cur === scope && sh._ctl.isOpen;
    for (const b of box.querySelectorAll('[data-mark]')) {
      const c = b.querySelector('canvas'), m = +b.dataset.mark; if (c.dataset.drawn) continue;
      await new Promise(r => later(scope, r, 60)); if (!on()) return;
      const u = await photoCast(sh, m); if (!on()) return;
      const r = await drawThumb(c, { ...u, count: m, seed: m * 7919 + 13, atlas: sh._photo.atlas }, on); if (r) c.dataset.drawn = String(r);
    }
  }
  function folkFig(f, pose = {}, lk) { return F.fig(f.color | 0, pose, 100 + ((Math.abs(f.id | 0) * 13) % 900), lk || folkLook(f, S.unlockedHoods(data))); }
  const shortWhere = f => String(f.where || '').replace(/^Rescued in /, '').replace(/!$/, '');
  // pass6 C2: hvor mange ganger denne vennen er reddet (A: returningFriend/recordReturn – feltnavn feature-detect)
  const rescuedTimes = f => { if (!f) return 1; const n = f.timesRescued ?? f.rescues ?? f.rescued ?? f.times; if (n != null) return Math.max(1, n | 0); return 1 + Math.max(0, (f.returns ?? f.returned ?? 0) | 0); };
  const PARTY_SVG = '<svg data-ic="party" class="party-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21L11 3l8 16z" fill="#ffc43d" stroke="#b8741a" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.6 12.5l6.2 2M7.2 16.8l9 2.6" stroke="#ef476f" stroke-width="2.2" stroke-linecap="round"/><circle cx="11" cy="3" r="2.2" fill="#ef476f"/></svg>';
  const MINI_BALLOON = '<path d="M0,0 q-2,10 2,20" stroke="#6b5a70" stroke-width="1.2" fill="none"/><ellipse cx="0" cy="-8" rx="7" ry="8.5" fill="#ef476f" stroke="#a42c4e" stroke-width="1.4"/><ellipse cx="-2.4" cy="-11" rx="2" ry="2.6" fill="#fff" opacity=".6"/>';

  // ── pass 5 wave 2: ballonghavn, pynt og suvenirboden ──
  function balloonPort(x, y) {
    return `<g class="bport"><rect x="${x - 40}" y="${y - 16}" width="80" height="16" rx="3" fill="#a86c3c"/><rect x="${x - 44}" y="${y - 20}" width="88" height="6" rx="3" fill="#c98b4b"/>
      <path d="M${x - 34},${y - 20}v-26M${x + 34},${y - 20}v-26" stroke="#6b4226" stroke-width="4" stroke-linecap="round"/><path d="M${x - 34},${y - 46}l-10,6h20zM${x + 34},${y - 46}l-10,6h20z" fill="#ef476f"/>
      <path d="M${x - 6},${y - 20} Q${x - 10},${y - 34} ${x - 6},${y - 46} M${x + 6},${y - 20} Q${x + 10},${y - 34} ${x + 6},${y - 46}" stroke="#6b5a70" stroke-width="1.4" fill="none"/>
      ${balloon(x, y - 46)}</g>`;
  }
  function statue(x, y) {
    const fig = F.fig(0, { face: 'happy', RH: [76, 16], LH: [37, 74], thumb: null, shadow: false }, 5, { hood: data.hood || 'bear' });
    return `<g class="statue"><rect x="${x - 30}" y="${y - 36}" width="60" height="36" rx="4" fill="#b9b2a8" stroke="#8b847a" stroke-width="2.5"/>
      <rect x="${x - 34}" y="${y - 42}" width="68" height="9" rx="3" fill="#cfc8be" stroke="#8b847a" stroke-width="2"/>
      <rect x="${x - 20}" y="${y - 26}" width="40" height="13" rx="3" fill="#e8c35a"/><text x="${x}" y="${y - 16}" text-anchor="middle" class="statue-t">HERO</text>
      <g transform="translate(${x - 31},${y - 101}) scale(.62)" filter="url(#tstone)">${fig}</g></g>`;
  }
  function pond(x, y) {
    let ducks = '';
    const duck = (dx, dir, i) => {
      if (typeof F.pet === 'function') { try { return `<g transform="translate(${x + dx - 15},${y - 41}) scale(.3)"><g class="pduck" style="--i:${i}">${F.pet('duck', { name: 'stand', view: 'side', dir }, 7 + i)}</g></g>`; } catch (e) {} }
      return `<g class="pduck" style="--i:${i}"><ellipse cx="${x + dx}" cy="${y - 10}" rx="9" ry="5.5" fill="#ffd84a"/><circle cx="${x + dx + dir * 7}" cy="${y - 16}" r="4" fill="#ffd84a"/><path d="M${x + dx + dir * 10},${y - 16}l${dir * 5},1l${-dir * 5},2z" fill="#ff9a2e"/></g>`;
    };
    ducks = duck(-26, 1, 0) + duck(22, -1, 1);
    return `<g class="pond"><ellipse cx="${x}" cy="${y - 12}" rx="80" ry="22" fill="#8a6a4a" opacity=".35"/><ellipse cx="${x}" cy="${y - 13}" rx="74" ry="18" class="water"/>
      <path d="M${x - 40},${y - 16} q8,-3 16,0 M${x + 8},${y - 8} q10,-3 20,0" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M${x + 62},${y - 14}v-26M${x + 68},${y - 12}v-20M${x - 66},${y - 12}v-22" stroke="#3f8a4a" stroke-width="3" stroke-linecap="round"/><ellipse cx="${x + 62}" cy="${y - 40}" rx="3" ry="7" fill="#8a5a3b"/>${ducks}</g>`;
  }
  function clockTower(x, y) {
    return `<g class="clock"><rect x="${x - 24}" y="${y - 140}" width="48" height="140" rx="3" fill="#e9c9a0" stroke="#b08860" stroke-width="2.5"/>
      <path d="M${x - 30},${y - 138}L${x},${y - 184}L${x + 30},${y - 138}Z" fill="#4a6fb0" stroke="#33508a" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y - 110}" r="18" fill="#fff6ea" stroke="#6b4226" stroke-width="3"/>
      <path class="hand-h" style="transform-origin:${x}px ${y - 110}px" d="M${x},${y - 110}v-10" stroke="#4a2f52" stroke-width="3" stroke-linecap="round"/>
      <path class="hand-m" style="transform-origin:${x}px ${y - 110}px" d="M${x},${y - 110}h13" stroke="#4a2f52" stroke-width="2" stroke-linecap="round"/>
      <rect x="${x - 10}" y="${y - 70}" width="20" height="24" rx="10" class="win"/><rect x="${x - 10}" y="${y - 30}" width="20" height="30" rx="4" fill="#6b4226"/></g>`;
  }
  function fireworkTower(x, y) {
    let bursts = '';
    for (let i = 0; i < 3; i++) {
      const bx = x + [-40, 30, -6][i], by = y - [214, 196, 236][i], col = COLOR_HEX[(i * 2 + 1) % 6];
      bursts += `<g class="fw" style="--i:${i};transform-origin:${bx}px ${by}px">${Array.from({ length: 8 }, (_, k) => { const a = k / 8 * TAU_; return `<path d="M${f1(bx + Math.cos(a) * 6)},${f1(by + Math.sin(a) * 6)}L${f1(bx + Math.cos(a) * 18)},${f1(by + Math.sin(a) * 18)}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`; }).join('')}<circle cx="${bx}" cy="${by}" r="3" fill="#fff6c8"/></g>`;
    }
    return `<g class="fwtower"><path d="M${x - 24},${y}L${x - 8},${y - 130}M${x + 24},${y}L${x + 8},${y - 130}M${x - 20},${y - 40}h40M${x - 15},${y - 84}h30M${x - 22},${y - 4}L${x + 14},${y - 80}M${x + 22},${y - 4}L${x - 14},${y - 80}" stroke="#7a5a86" stroke-width="4" stroke-linecap="round"/>
      <rect x="${x - 14}" y="${y - 140}" width="28" height="12" rx="3" fill="#a86c3c"/>
      <path d="M${x - 8},${y - 140}v-22l8,-12l8,12v22z" fill="#ef476f" stroke="#a42c4e" stroke-width="2" stroke-linejoin="round"/><path d="M${x - 8},${y - 150}h16" stroke="#fff6ea" stroke-width="3"/>${bursts}</g>`;
  }
  function treehouse(x, y) {
    return `<g class="treehouse"><path d="M${x - 10},${y}C${x - 6},${y - 60} ${x - 14},${y - 90} ${x - 4},${y - 120}h12C${x + 14},${y - 90} ${x + 8},${y - 60} ${x + 12},${y}z" fill="#8a5a3b" stroke="#5e3a22" stroke-width="2.5"/>
      <circle cx="${x - 40}" cy="${y - 124}" r="34" class="leaf"/><circle cx="${x + 38}" cy="${y - 128}" r="32" class="leaf"/><circle cx="${x}" cy="${y - 148}" r="34" class="leaf"/>
      <rect x="${x - 40}" y="${y - 98}" width="80" height="8" rx="3" fill="#a86c3c"/>
      <rect x="${x - 30}" y="${y - 134}" width="52" height="36" rx="3" fill="#f4a72c" stroke="#b8741a" stroke-width="2"/><path d="M${x - 36},${y - 132}L${x - 4},${y - 160}L${x + 28},${y - 132}Z" fill="#ef476f" stroke="#a42c4e" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="${x - 20}" y="${y - 126}" width="14" height="13" rx="2" class="win"/><rect x="${x + 2}" y="${y - 124}" width="12" height="26" rx="2" fill="#6b4226"/>
      <path d="M${x + 30},${y - 92}v80M${x + 42},${y - 92}v80${[0, 1, 2, 3, 4].map(i => `M${x + 30},${y - 80 + i * 16}h12`).join('')}" stroke="#c98b4b" stroke-width="2.4"/></g>`;
  }
  // pass8 C2: the running gags leave something behind in town once their punchline is out (level 48 won)
  const gagsDone = () => { try { const L = deps.lines, ids = LEVELS.filter(l => !l.tour && !l.daily).map(l => l.id | 0), best = Math.max(0, ...ids.filter(id => (data.levels?.[id]?.stars | 0) > 0)); return typeof L?.gagPayoffs === 'function' && (L.gagPayoffs(best, Math.max(48, ...ids)) || []).length > 0; } catch (e) { return false; } };
  function gagArt(kind, x, y) {
    if (kind === 'bandstand') {           // Granny's giant cosy jumper on the roof, with Bun's bun in the pocket
      const st = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3.4" stroke-dasharray="4 2.4"/>`;
      return `<g class="gag"><path d="M${x - 62},${y - 68} Q${x - 60},${y - 78} ${x - 44},${y - 88} Q${x - 22},${y - 104} ${x - 12},${y - 105} h24 Q${x + 22},${y - 104} ${x + 44},${y - 88} Q${x + 60},${y - 78} ${x + 62},${y - 68} l-9,4 h-106Z" fill="#9a5cf0" stroke="#7b46c4" stroke-width="2.4" stroke-linejoin="round"/>
        ${st(`M${x - 40},${y - 87} Q${x},${y - 98} ${x + 40},${y - 87}`, '#ffd35c')}${st(`M${x - 53},${y - 77} Q${x},${y - 88} ${x + 53},${y - 77}`, '#ffb3c7')}
        <path d="M${x - 54},${y - 66} h108" stroke="#7b46c4" stroke-width="6" stroke-dasharray="3 2"/>
        <rect x="${x - 13}" y="${y - 108}" width="26" height="8" rx="4" fill="#c49bff" stroke="#7b46c4" stroke-width="1.8"/>
        <ellipse cx="${x + 26}" cy="${y - 80}" rx="8" ry="6" fill="#d98a3c" stroke="#a8602a" stroke-width="1.4"/><path d="M${x + 21},${y - 83}q5,-3 10,0" stroke="#ffe2b0" stroke-width="1.6" fill="none"/>
        <path d="M${x + 15},${y - 79}h22v7q-11,6 -22,0z" fill="#8a55d8" stroke="#6a3aac" stroke-width="1.8" stroke-linejoin="round"/></g>`;
    }
    if (kind === 'bakery') {              // Tilly's Grand Slide: from the roof, one loop, and down to the street
      const p = `M${x + 26},${y - 86} C${x + 48},${y - 82} ${x + 74},${y - 74} ${x + 70},${y - 52} C${x + 66},${y - 36} ${x + 42},${y - 42} ${x + 48},${y - 58} C${x + 54},${y - 72} ${x + 76},${y - 52} ${x + 72},${y - 30} Q${x + 70},${y - 6} ${x + 92},${y - 4}`;
      return `<g class="gag"><path d="M${x + 58},${y}V${y - 70}M${x + 76},${y}V${y - 60}" stroke="#8a6a4a" stroke-width="3" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#1f7fd0" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="#6cc4ff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M${x + 22},${y - 90}v-16" stroke="#4a2f52" stroke-width="2"/><path d="M${x + 22},${y - 106}l13,4 -13,5z" fill="#f4c430"/></g>`;
    }
    if (kind === 'bridge') {              // Lou's lantern for the missing star, hung in the middle of the bridge
      let st = ''; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU_ - TAU_ / 4, r = i % 2 ? 4.4 : 10; st += `${i ? 'L' : 'M'}${f1(x + Math.cos(a) * r)},${f1(y - 111 + Math.sin(a) * r)}`; }
      return `<g class="gag"><path d="M${x},${y - 50}V${y - 128}" stroke="#4a2f52" stroke-width="3.4" stroke-linecap="round"/><circle class="lamp-glow gag-glow" cx="${x}" cy="${y - 111}" r="22"/><rect x="${x - 13}" y="${y - 125}" width="26" height="28" rx="8" fill="#fff6c8" stroke="#4a2f52" stroke-width="2.4"/><path d="${st}Z" fill="#f4a72c" stroke="#c97a12" stroke-width="1.2" stroke-linejoin="round"/><path d="M${x - 10},${y - 125}h20l-5,-6h-10z" fill="#4a2f52"/></g>`;
    }
    return '';
  }
  function lampPost(x, y) {
    return `<g class="lamp"><path d="M${x},${y}v-76" stroke="#4a2f52" stroke-width="4" stroke-linecap="round"/><ellipse cx="${x}" cy="${y}" rx="8" ry="3" fill="#4a2f52"/>
      <circle class="lamp-glow" cx="${x}" cy="${y - 84}" r="13"/><rect x="${x - 7}" y="${y - 92}" width="14" height="16" rx="4" fill="#fff3a8" stroke="#4a2f52" stroke-width="2.4"/><path d="M${x - 9},${y - 92}h18l-4,-6h-10z" fill="#4a2f52"/></g>`;
  }
  function bench(x, y) {
    return `<g class="bench"><rect x="${x - 34}" y="${y - 34}" width="68" height="8" rx="3" fill="#c98b4b"/><rect x="${x - 34}" y="${y - 22}" width="68" height="7" rx="3" fill="#a86c3c"/>
      <path d="M${x - 28},${y - 15}v15M${x + 28},${y - 15}v15M${x - 28},${y - 26}v11M${x + 28},${y - 26}v11" stroke="#4a2f52" stroke-width="4" stroke-linecap="round"/></g>`;
  }
  function buntingArc(x0, x1, y, sag = 18) {
    const n = Math.max(5, Math.round((x1 - x0) / 20)), m = (x0 + x1) / 2;
    let fl = '';
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n, fx = x0 + k * (x1 - x0), fy = y + Math.sin(Math.PI * k) * sag;
      fl += `<path class="flag" style="--i:${i}" d="M${f1(fx - 7)},${f1(fy)}L${f1(fx + 7)},${f1(fy)}L${f1(fx)},${f1(fy + 13)}Z" fill="${COLOR_HEX[i % 6]}"/>`;
    }
    return `<g class="bunting"><path d="M${f1(x0)},${y} Q${f1(m)},${f1(y + sag * 2)} ${f1(x1)},${y}" fill="none" stroke="#4a2f52" stroke-width="1.6"/>${fl}</g>`;
  }
  function paintPot(x, y) {
    return `<g class="paintpot"><rect x="${x - 22}" y="${y - 34}" width="44" height="34" rx="5" fill="#9aa6bd" stroke="#5d6a85" stroke-width="2"/><path d="M${x - 22},${y - 30}q11,10 22,0t22,0v-6h-44z" fill="#ef476f"/>
      <path d="M${x - 20},${y - 36}q20,-18 40,0" fill="none" stroke="#5d6a85" stroke-width="2"/>
      <g transform="rotate(28 ${x + 14} ${y - 40})"><rect x="${x + 10}" y="${y - 62}" width="8" height="26" rx="2" fill="#a86c3c"/><rect x="${x + 8}" y="${y - 40}" width="12" height="12" rx="2" fill="#48b7f8"/></g></g>`;
  }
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
  const SOUVENIRS = () => (Array.isArray(LV.TOUR_SOUVENIRS) ? LV.TOUR_SOUVENIRS : []);
  function souvenirStall(x, y, ids) {
    const items = ids.slice(0, 12);
    let shelf = '';
    items.forEach((id, i) => {
      const row = i < 6 ? 0 : 1, col = i % 6, ix = x - 66 + col * 22, iy = y - (row ? 60 : 90);
      shelf += `<g transform="translate(${ix},${iy}) scale(.85)">${SOUV_ART[id] || ''}</g>`;
    });
    return `<g class="stall">${SOUV_DEFS}<rect x="${x - 72}" y="${y - 40}" width="144" height="40" rx="4" fill="#c98b4b" stroke="#8a5a3b" stroke-width="2"/>
      <path d="M${x - 66},${y - 40}v-84M${x + 66},${y - 40}v-84" stroke="#8a5a3b" stroke-width="5" stroke-linecap="round"/>
      <rect x="${x - 70}" y="${y - 70}" width="140" height="6" rx="2" fill="#a86c3c"/>
      <path d="M${x - 78},${y - 124} h156 v12 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0z" fill="url(#tstripe2)" stroke="#2a6fa8" stroke-width="2" stroke-linejoin="round"/>
      <rect x="${x - 46}" y="${y - 150}" width="92" height="22" rx="6" fill="#fff6ea" stroke="#a86c3c" stroke-width="2"/><text x="${x}" y="${y - 134}" text-anchor="middle" class="stall-t">SOUVENIRS</text>
      ${shelf}<text x="${x}" y="${y - 14}" text-anchor="middle" class="stall-n">${items.length} from the Tour</text></g>`;
  }

  // ═══════════════════════════════════════════ COMBO BOOK (pass 5 wave 2) ═══════════════════════════════════════════
  const COMBO_KEYS = () => (Array.isArray(S.COMBO_BOOK) && S.COMBO_BOOK.length ? S.COMBO_BOOK : Object.keys(deps.engine?.COMBOS || {}));
  const comboName = k => deps.engine?.COMBOS?.[k]?.name || k.split('+').map(x => SPECIAL_NAME[x] || x).join(' + ');
  const comboSeen = k => Math.max(0, data.combosSeen?.[k] | 0);
  const combosCount = () => { try { return fnS('combosSeenCount') ? S.combosSeenCount(data) | 0 : COMBO_KEYS().filter(k => comboSeen(k) > 0).length; } catch (e) { return 0; } };
  const BOOK_SVG = '<svg data-ic="book" class="cb-book" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5C4 3.7 4.7 3 5.5 3H18v15H6a2 2 0 0 0-2 2z" fill="#f4a72c" stroke="#8a5a00" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 20a2 2 0 0 1 2-2h12v3H6a2 2 0 0 1-2-1z" fill="#fff6ea" stroke="#8a5a00" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 7.2l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" fill="#fff6ea"/></svg>';
  const COMBO_TEXT = {
    'bearer+bearer': 'Clears three whole columns.',
    'acrobat+acrobat': 'Clears three whole rows.',
    'acrobat+bearer': 'A big cross – a row, a column and everything around the middle.',
    'bearer+circus': 'Three rows and three columns at once.',
    'acrobat+circus': 'Five whole rows swing away on the trapeze.',
    'circus+circus': 'A huge blast – nine by nine!',
    'bearer+conductor': 'Everyone in the Conductor’s colour turns into a Lifter – and they all go off.',
    'acrobat+conductor': 'Everyone in the Conductor’s colour turns into an Acrobat – and they all go off.',
    'circus+conductor': 'Everyone in the Conductor’s colour turns into a Circus – and they all go off.',
    'conductor+conductor': 'Every single figure on the board dances away.',
  };
  // de to spesialene (små figurer) og området komboen treffer (5×5-rutenett, midten = der de møtes)
  function comboRecipe(k, i = 0) {
    const [a, b] = k.split('+'), ca = (i * 2 + 1) % 6, cb = (i * 2 + 3) % 6;
    const tile = (kind, color, seed) => { try { return F.tileSvg({ color, kind, id: seed }, { face: 'happy' }, 0, { look: look() }); } catch (e) { return F.fig(color, { face: 'happy' }, seed, look()); } };
    let cells = '';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const dr = Math.abs(r - 2), dc = Math.abs(c - 2);
      let hit = false, star = false;
      switch (k) {
        case 'bearer+bearer': hit = dc <= 1; break;
        case 'acrobat+acrobat': hit = dr <= 1; break;
        case 'acrobat+bearer': hit = !dr || !dc || (dr <= 1 && dc <= 1); break;
        case 'bearer+circus': hit = dr <= 1 || dc <= 1; break;
        case 'acrobat+circus': hit = dr <= 2; break;                  // Flying Trapeze: fem hele rader
        case 'circus+circus': case 'conductor+conductor': hit = true; break;
        // pass7 C2: Postmannen leverer til målstedet (her: midten / de mest nyttige stedene)
        case 'bearer+postman': hit = !dc; break;
        case 'acrobat+postman': hit = !dr; break;
        case 'circus+postman': hit = true; break;
        case 'postman+postman': hit = [[1, 1], [3, 3]].some(([a, b]) => Math.abs(a - r) + Math.abs(b - c) <= 1); break;
        case 'conductor+postman': hit = [[1, 1], [3, 3], [0, 4]].some(([a, b]) => Math.abs(a - r) + Math.abs(b - c) <= 1); break;
        default: star = hash(r * 5 + c, 77) % 3 === 0 || (r === 2 && c === 2);
      }
      cells += `<rect x="${c * 10 + .8}" y="${r * 10 + .8}" width="8.4" height="8.4" rx="2.2" class="${hit ? 'hit' : star ? 'col' : 'off'}" ${star ? `fill="${COLOR_HEX[ca]}"` : ''}/>`;
      if (star) cells += `<path d="M${c * 10 + 5} ${r * 10 + 2.4}l.9 1.8 2 .3-1.45 1.4.35 2L${c * 10 + 5} ${r * 10 + 6.6}l-1.8.9.35-2-1.45-1.4 2-.3z" fill="#fff"/>`;
    }
    cells += '<rect x="20.8" y="20.8" width="8.4" height="8.4" rx="2.2" class="mid"/>';
    // pass6 C2: ukjente komboer – figurene som silhuetter og et «?» over rutenettet
    const unk = !comboSeen(k), q = unk ? '<text class="cb-q" x="25" y="34" text-anchor="middle">?</text>' : '';
    return `<span class="cb-recipe ${unk ? 'unk' : ''}" aria-hidden="true"><svg class="cb-tile" viewBox="0 -14 100 114">${tile(a, ca, 11 + i)}</svg><b class="cb-plus">+</b><svg class="cb-tile" viewBox="0 -14 100 114">${tile(b, cb, 23 + i)}</svg><b class="cb-eq">=</b><svg class="cb-area" viewBox="0 0 50 50">${cells}${q}</svg></span>`;
  }
  // pass8 C2: the rehearsal stage (B2) – shown once a special figure has been met
  const canRehearse = () => { try { return typeof deps.startRehearsal === 'function' && (typeof deps.rehearsalKinds !== 'function' || deps.rehearsalKinds().length > 0); } catch (e) { return false; } };
  const rehearse = () => { try { if (deps.startRehearsal() !== false) return; } catch (e) { console.error(e); } toast('The stage is closed right now.'); };
  function comboBookHtml(fresh = []) {
    const keys = COMBO_KEYS(); if (!keys.length) return '';
    const seenN = combosCount();
    return `<section class="card combo-book" aria-labelledby="cb-h">
      <h3 class="sub-h" id="cb-h">Combo Book <small>${seenN}/${keys.length} found</small></h3>
      <p class="cb-intro">Two specials side by side – or in the same match – fuse into a <b>super combo</b>.</p>
      ${canRehearse() ? `<button class="btn small m8-reh" data-act="rehearse">${ICON.play}<span>Try them on the rehearsal stage</span></button>` : ''}
      <ul class="cb-list">${keys.map((k, i) => {
        const n = comboSeen(k), [a, b] = k.split('+'), nm = comboName(k);
        const how = a === b ? `two ${/man$/.test(SPECIAL_NAME[a] || a) ? (SPECIAL_NAME[a] || a).replace(/man$/, 'men') : `${(SPECIAL_NAME[a] || a).replace(/s$/, 'se')}s`}` : `${aOrAn(SPECIAL_NAME[a] || a)} and ${aOrAn(SPECIAL_NAME[b] || b)}`;
        return `<li class="cb-item ${n ? 'seen' : 'unseen'} ${fresh.includes(k) ? 'new' : ''}" style="--i:${i}">
          ${comboRecipe(k, i)}
          <div class="cb-txt"><b>${n ? esc(nm) : '???'}</b>${fresh.includes(k) ? '<em class="cb-new">New!</em>' : ''}
            <small>${n ? esc(deps.engine?.COMBOS?.[k]?.desc || COMBO_TEXT[k] || '') : `Put ${esc(how)} together to find out!`}</small>
            ${n ? `<span class="cb-n pill">Seen ×${fmt(n)}</span>` : ''}</div></li>`;
      }).join('')}</ul></section>`;
  }
  // pass7 C2: '2026-11-02' → '2 Nov' (i år) / '2 Nov 2025'
  const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const shortDate = ds => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ds || '')); if (!m) return String(ds || ''); const y = +m[1], mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12) return String(ds); return `${d} ${MON3[mo - 1]}${String(today()).slice(0, 4) === m[1] ? '' : ` ${y}`}`; };
  function birthdayBookHtml() {
    const B = Array.isArray(data.birthdays) ? data.birthdays : [];
    if (!B.length) return '';
    const tot = Math.max(B.length, data.birthdaysTotal | 0);
    return `<section class="card bday-book"><h3 class="sub-h">${PARTY_SVG}Birthday book <small>${fmt(tot)} celebrated</small></h3>
      <ul class="bday-list">${B.slice(-8).reverse().map(b => `<li><b>${esc(b.name)}</b><small>${esc(b.levelName || (b.levelId != null ? `Level ${b.levelId}` : ''))}${b.date ? ` · ${esc(shortDate(b.date))}` : ''}</small></li>`).join('')}</ul></section>`;
  }

  // ═══════════════════════════════════════════ TOUREN SOM REISE ═══════════════════════════════════════════
  const REGION_COL = { seaside: '#48b7f8', orchard: '#ff8a4c', mountains: '#7a8bb0', oldtown: '#9a5cf0', frost: '#5fb4e6', meadows: '#1fc98e' };
  const regionAt = n => { try { return typeof LV.tourRegion === 'function' ? LV.tourRegion(n) : null; } catch (e) { return null; } };
  const REGIONS = () => (Array.isArray(LV.TOUR_REGIONS) ? LV.TOUR_REGIONS : []);
  const souvOf = id => SOUVENIRS().find(s => s.id === id) || null;
  const twistLine = R => (R?.twistText ? R.twistText : 'No twist here – just sea breeze and friendly stops.');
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
  // regionens lille landskap (banner på kort): bakker, sol og et par kjennetegn
  function regionArt(id, w = 320, h = 90) {
    const pic = REGIONS().some(r => r.id === id) && SC.scenePic(SC.regionScene(id), 'region-art', false); if (pic) return pic;
    const col = REGION_COL[id] || '#48b7f8';
    const SKY = { seaside: ['#bfe8ff', '#20325e'], orchard: ['#d9f2ff', '#24304f'], mountains: ['#c7defa', '#1c2747'], oldtown: ['#ffe6c7', '#3a2645'], frost: ['#e3f1fb', '#1d2a44'], meadows: ['#d4f3ff', '#22314d'] }[id];
    const cloud = (x, y, k, c) => `<g class="ra-cloud ${c}" transform="translate(${x} ${y}) scale(${k})"><g class="ra-cloud-in"><ellipse cx="0" cy="0" rx="18" ry="7"/><ellipse cx="10" cy="-5" rx="11" ry="8"/></g></g>`;
    const kite = `<g class="ra-kite" transform="translate(${w * .3} 22)"><path d="M0,-10L8,0L0,12L-8,0Z" fill="${col}" stroke="#4a2f52" stroke-width="1.2"/><path d="M-8,0H8M0,-10V12" stroke="#fff6ea" stroke-width=".9"/><path d="M0,12 q-6,10 2,18 q8,8 -2,20 q-6,8 4,16" fill="none" stroke="#4a2f52" stroke-width=".9"/><path d="M-2,24l-4,2l4,2zM2,40l4,2l-4,2z" fill="#ffc43d"/></g>`;
    const base = `<rect width="${w}" height="${h}" class="ra-sky" ${SKY ? `style="fill:light-dark(${SKY[0]},${SKY[1]})"` : ''}/><circle cx="${w - 40}" cy="26" r="14" class="ra-sun"/>${cloud(70, 18, 1, 'c1')}${cloud(w * .62, 30, .8, 'c2')}${kite}`;
    const hills = (c1, c2) => `<path d="M0,${h - 30} Q${w * .25},${h - 62} ${w * .5},${h - 34} T${w},${h - 40} V${h} H0Z" fill="${c1}"/><path d="M0,${h - 16} Q${w * .3},${h - 36} ${w * .6},${h - 18} T${w},${h - 20} V${h} H0Z" fill="${c2}"/>`;
    let extra = '';
    switch (id) {
      case 'seaside': extra = `<path d="M0,${h - 22} Q${w / 4},${h - 30} ${w / 2},${h - 22} T${w},${h - 22} V${h} H0Z" fill="#48b7f8"/><path d="M${w * .7},${h - 22}l8,-40h10l8,40z" fill="#fff6ea"/><rect x="${w * .7 + 6}" y="${h - 72}" width="14" height="10" fill="#ef476f"/><path d="M40,${h - 50}l12,-14l12,14l-12,18z" fill="#ffc43d"/>`; break;
      case 'orchard': extra = [60, 110, 170, 230].map((x, i) => `<path d="M${x},${h - 18}v-18" stroke="#8a5a3b" stroke-width="4"/><circle cx="${x}" cy="${h - 44}" r="14" fill="#3f9a52"/><circle cx="${x - 5}" cy="${h - 46}" r="2.6" fill="#ef476f"/><circle cx="${x + 6}" cy="${h - 40}" r="2.6" fill="#ef476f"/>`).join(''); break;
      case 'mountains': extra = `<path d="M20,${h - 20}L90,${h - 78}L160,${h - 20}Z" fill="#8f9bbd"/><path d="M76,${h - 66}L90,${h - 78}L104,${h - 66}Z" fill="#fff"/><path d="M130,${h - 20}L210,${h - 70}L290,${h - 20}Z" fill="#7a8bb0"/><path d="M196,${h - 61}L210,${h - 70}L224,${h - 61}Z" fill="#fff"/>`; break;
      case 'oldtown': extra = [40, 90, 140, 190, 240].map((x, i) => `<rect x="${x}" y="${h - 30 - (i % 3) * 12}" width="38" height="${30 + (i % 3) * 12}" fill="${['#e9c9a0', '#c98b4b', '#d9a5a0'][i % 3]}"/><path d="M${x - 3},${h - 30 - (i % 3) * 12}l22,-14l22,14z" fill="#7a4a8a"/>`).join('') + `<rect x="${w - 70}" y="${h - 76}" width="16" height="56" fill="#b08860"/><circle cx="${w - 62}" cy="${h - 62}" r="6" fill="#fff6ea"/>`; break;
      case 'frost': extra = `<path d="M0,${h - 26} Q${w * .3},${h - 50} ${w * .6},${h - 28} T${w},${h - 30} V${h} H0Z" fill="#f4fbff"/>` + [50, 120, 220].map(x => `<path d="M${x},${h - 26}l12,-30l12,30z" fill="#2f8a6a"/><path d="M${x + 6},${h - 40}l6,-16l6,16z" fill="#fff"/>`).join(''); break;
      case 'meadows': extra = Array.from({ length: 14 }, (_, i) => `<circle cx="${12 + i * 22}" cy="${h - 10 - (i % 2) * 5}" r="3.4" fill="${['#ffc43d', '#ef476f', '#fff6ea'][i % 3]}"/>`).join('') + `<path d="M${w * .55},${h - 20}v-36" stroke="#8a5a3b" stroke-width="3"/><path d="M${w * .55},${h - 56}l16,6l-16,6z" fill="${col}"/>`; break;
    }
    const hc = { seaside: ['#f1d8a0', '#e8c98a'], orchard: ['#9dd477', '#7cc35a'], mountains: ['#9dd477', '#86c46a'], oldtown: ['#b5e08e', '#9dd477'], frost: ['#e6f3fb', '#d4eaf6'], meadows: ['#a9e07a', '#8fd16a'] }[id] || ['#9dd477', '#86c46a'];
    return `<svg class="region-art" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${base}${id === 'seaside' ? hills(hc[0], hc[1]) + extra : hills(hc[0], hc[1]) + extra}</svg>`;
  }
  // pass6 C2: stien i Tour-banneret – regionens stopp som små pinner langs bakken; neste stopp blinker
  const TP = { x0: 22, x1: 298, y: 78 };
  const tourStopX = (R, k) => TP.x0 + (TP.x1 - TP.x0) * (k - R.first) / Math.max(1, R.last - R.first);
  function tourPath(R, n) {
    const rd = (dy, c) => `<path d="M${TP.x0 - 30},${TP.y + 2 + dy} C110,${TP.y - 6 + dy} 210,${TP.y + 6 + dy} ${TP.x1 + 30},${TP.y + dy}" class="tj-road ${c}"/>`;
    let s = rd(1.5, 'sh') + rd(.9, 'lo') + rd(0, '');       // pass9 LOOK: stepping stones with an edge and a shadow
    for (let k = R.first; k <= R.last; k++) {
      const x = f1(tourStopX(R, k)), won = k <= tourBest(), cur = k === n, fest = k % 5 === 0;
      const f3 = SC.flag3d(fest ? 'fest' : won ? 'won' : cur ? 'cur' : 'open', +x, TP.y + 3, fest ? .34 : cur ? .32 : .25);
      if (f3) { s += `<g class="tj-stop ${cur ? 'cur' : ''}" ${fest && !won ? 'opacity=".9"' : ''}>${f3}</g>`; continue; }
      s += `<g class="tj-stop ${won ? 'won' : ''} ${cur ? 'cur' : ''}" transform="translate(${x},${TP.y})"><path d="M0,0v-${fest ? 14 : 10}" stroke="#4a2f52" stroke-width="1.4"/><path d="M0,-${fest ? 14 : 10}l${fest ? 9 : 7},3l-${fest ? 9 : 7},3z" fill="${won ? '#1fc98e' : cur ? 'var(--rg)' : '#fff6ea'}" stroke="#4a2f52" stroke-width=".8"/></g>`;
    }
    return s;
  }
  // en liten figur (din hette og ditt antrekk) går fra siste vunne stopp til neste, vinker, og gjør det igjen
  function tourWalker(scope, R, n) {
    const g = $(scope, '.tj-actor'); if (!g) return;
    const rm = reduced(), x1 = tourStopX(R, Math.min(n, R.last)), x0 = n > R.first ? tourStopX(R, n - 1) : TP.x0 - 20;
    const S_ = .26, dist = Math.abs(x1 - x0), dur = Math.max(1.4, dist / 22), T0 = performance.now();
    let last = 0, key = '';
    anim(now => {
      if (!g.isConnected) return false;
      if (now - last < 70 || document.hidden) return; last = now;
      const t = rm ? 99 : (now - T0) / 1000, cyc = t % (dur + 3.2);
      let x = x1, body, k2;
      if (!rm && cyc < dur) { const k = easeInOutWalk(cyc / dur); x = lerp(x0, x1, k); const d = Math.round(k * dist / S_ / (TAU_ / 12 * STRIDE)); k2 = `w${d % 12}`; if (k2 !== key) body = figWalk(1, d * TAU_ / 12 * STRIDE, 1, 7); }
      else { const u = cyc - dur, wv = Math.floor(u * 6) % 2; k2 = `f${wv}${u > 2.6 ? 1 : 0}`; if (k2 !== key) body = figFront(1, { face: 'happy', RH: wv ? [78, 14] : [72, 20], thumb: null, shadow: false }, 7); }
      g.setAttribute('transform', `translate(${f1(x - 50 * S_)},${f1(TP.y - 97 * S_)}) scale(${S_})`);
      if (body != null) { key = k2; g.innerHTML = body; }
    }, scope);
  }
  // per region i reisen: medaljer på stoppene (store.masteryHave 'tour-N') og regionens antrekk med fremdrift
  function regionExtras(rg, first, last) {
    let med = 0;
    if (fnS('masteryHave')) for (let k = first; k <= last; k++) { try { med += (S.masteryHave(data, `tour-${k}`) || []).length; } catch (e) {} }
    const o = OUTFITS().find(x => x.region === rg.id);
    let rp = null; if (o && fnS('regionProgress')) { try { rp = S.regionProgress(data, rg.id); } catch (e) {} }
    const own = o && unlockedOutfits().includes(o.id);
    if (!o && !med) return '';
    return `<div class="tj-extra">${med ? `<span class="tj-med" title="Medals won in this region">${medalSvg(true, 'tiny')}<b>${med}</b></span>` : ''}
      ${o ? `<span class="tj-out ${own ? 'own' : ''}" title="${esc(o.name)}: 2 stars on all ${rp?.need || 10} stops"><svg viewBox="24 -10 52 60" aria-hidden="true">${F.fig(2, { face: 'happy', shadow: false }, 5, { hood: data.hood || 'bear', outfit: { [o.slot]: o.id } })}</svg>
        <small>${esc(o.name)}${own ? ' ✓' : ` · ${rp?.have | 0}/${rp?.need || 10} at 2★`}</small></span>` : ''}</div>`;
  }
  // pass7 C2: stoppets vri (levels: tourLevel(n).twist = {id, name, text}) – liste over regionens stopp fra neste stopp
  const stopTwistOf = k => { const l = tourLevelAt(k); const tw = l?.twist; return tw && typeof tw === 'object' && tw.name ? tw : null; };
  function stopTwistList(R, n) {
    if (!R) return '';
    const rows = [];
    for (let k = Math.max(R.first, n); k <= R.last && rows.length < 5; k++) {
      const l = tourLevelAt(k), tw = stopTwistOf(k), fest = !!l?.festival || k % 5 === 0;
      rows.push(`<li class="${k === n ? 'cur' : ''} ${fest ? 'fest' : ''}"><span class="st-n">${k}</span><span class="st-t"><b>${fest ? 'Festival' : tw ? esc(tw.name) : 'Plain stop'}</b><small>${fest ? 'Win the souvenir!' : tw ? esc(tw.text || '') : 'No twist – just a friendly stop.'}</small></span></li>`);
    }
    return rows.length ? `<details class="tj-stops" open><summary>Coming up · each stop’s twist</summary><ol>${rows.join('')}</ol></details>` : '';
  }
  function tourJourney(opts = {}) {
    const n = tourNext(), R = regionAt(n), best = tourBest();
    const back = opts.from === 'town' ? 'town' : opts.from === 'map' ? 'map' : 'home';
    const gate = tourGate(), nextL = tourUnlocked() && !gate ? tourLevelAt(n) : null;
    const lap = R?.lap || 1, regs = REGIONS(), size = R ? R.last - R.first + 1 : 10;
    const souv = SOUVENIRS(), have = id => (data.souvenirs?.[id] | 0);
    const nSouv = souv.filter(s => have(s.id) > 0).length;
    const scope = mount('tour', `${topbar('The Tour', back, `<span class="pill">${FLAG_SVG}<b>${best}</b>&nbsp;${best === 1 ? 'stop' : 'stops'}</span>`)}
      ${R ? `<section class="card tj-now" style="--rg:${REGION_COL[R.id] || '#ef476f'}">
        <div class="tj-art">${regionArt(R.id)}<svg class="tj-walk" viewBox="0 0 320 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${tourPath(R, n)}<g class="tj-actor"></g></svg></div>
        <p class="eyebrow">Now travelling through</p>
        <h1 class="tj-name">${esc(R.name)}</h1>
        <p class="tj-twist">${R.twist ? `<b>Twist:</b> ` : ''}${esc(twistLine(R))}</p>
        ${regionStrip(n, { head: false })}
        ${nextL ? roadHtml(n) : ''}
        ${nextL ? `<button class="btn go big play-btn" data-act="tour"><span class="play-ico">${ICON.play}</span><span class="play-txt"><b>${best ? 'Next stop' : 'Start the Tour'}</b><small>Stop ${n} · ${esc(nextL.name || '')}</small></span></button>`
          : `<p class="tj-lock">${ICON.lock}<span>${esc(gate?.text || `Clear level ${S.TOUR_UNLOCK_LEVEL || 19} to set off on the Tour.`)}</span></p>`}
        ${stopTwistList(R, n)}
      </section>` : ''}
      ${regs.length ? `<section class="card tj-map" aria-label="Journey"><h3 class="sub-h">The journey${lap > 1 ? ` <small>lap ${lap}</small>` : ''}</h3>
        <ol class="tj-regions">${regs.map((rg, i) => {
          const first = ((lap - 1) * regs.length + i) * size + 1, last = first + size - 1;
          const won = Math.max(0, Math.min(best, last) - first + 1), state = best >= last ? 'done' : n >= first && n <= last ? 'cur' : n < first ? 'ahead' : 'done';
          return `<li class="tj-reg ${state}" style="--rg:${REGION_COL[rg.id] || '#ef476f'}">
            <span class="tj-pin" aria-hidden="true">${state === 'done' ? ICON.check : i + 1}</span>
            <div class="tj-rt"><b>${esc(rg.name)}</b><small>Stops ${first}–${last}${rg.twist ? ` · ${esc(twistShort(rg.twist))}` : ''}</small>
              <span class="mini-bar" aria-hidden="true"><i style="transform:scaleX(${f1(won / size * 100) / 100})"></i></span></div>
            <span class="tj-souv">${(rg.festivals || []).map(fv => `<span class="${have(fv.souvenir) ? 'got' : 'miss'}" title="${esc(fv.item)} – ${esc(fv.name)}">${souvSvg(fv.souvenir)}</span>`).join('')}</span>
            ${regionExtras(rg, first, last)}</li>`;
        }).join('')}</ol></section>` : ''}
      ${souv.length ? `<section class="card tj-souvs" id="souvenirs" aria-labelledby="tj-sv-h"><h3 class="sub-h" id="tj-sv-h">Souvenirs <small>${nSouv}/${souv.length}</small></h3>
        <p class="cb-intro">Win a festival stop (every 5th) to bring its souvenir home – it goes on the stall in town.</p>
        <ul class="souv-grid">${souv.map(sv => { const c = have(sv.id), rg = regs.find(r => r.id === sv.region);
          return `<li class="souv ${c ? 'got' : 'miss'}">${souvSvg(sv.id)}<b>${c ? esc(sv.item) : '???'}</b><small>${esc(sv.festival)}${rg ? ` · ${esc(rg.name)}` : ''}</small>${c > 1 ? `<span class="souv-n">×${c}</span>` : ''}</li>`; }).join('')}</ul></section>` : ''}`, { ...opts, ...(R ? { scene: SC.regionScene(R.id), sceneQuiet: true } : {}) });
    wireBack(scope, back);
    $(scope, '[data-act=tour]')?.addEventListener('click', () => { const l = tourLevelAt(tourNext()); if (l) play(l); });
    wireRoad(scope, n, l => {
      const s = $(scope, '[data-act=tour] small'), li = $(scope, '.tj-stops li.cur .st-t'); if (s && l) s.textContent = `Stop ${n} · ${l.name || ''}`;
      if (li && l?.twist?.name) { li.querySelector('b').textContent = l.twist.name; li.querySelector('small').textContent = l.twist.text || ''; }
    });
    if (R) tourWalker(scope, R, n);
    if (opts.focus === 'souvenirs') later(scope, () => { try { $(scope, '#souvenirs')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} }, 380);
    return scope;
  }

  // ═══════════════════════════════════════════ GARDEROBE ═══════════════════════════════════════════
  function wardrobe(opts = {}) {
    const st = S.starsTotal(data), unlocked = S.unlockedHoods(data);
    const HOODS = F.HOODS || [];
    const OUT = OUTFITS(), med = medalsTotal(), outUn = unlockedOutfits();
    const outOn = o => data.outfit?.[o.slot] === o.id;
    // pass6 C2: medaljeantrekk (inkl. nye nivåer) og ett antrekk per Tour-region (store.regionProgress)
    const OUTM = OUT.filter(o => !o.region), OUTR = OUT.filter(o => o.region);
    const regP = o => { if (!fnS('regionProgress')) return null; try { return S.regionProgress(data, o.region); } catch (e) { return null; } };
    const outCard = (o, i) => {
      const un = outUn.includes(o.id), on = outOn(o), rp = o.region ? regP(o) : null;
      const need = o.region ? `${rp?.have | 0}/${rp?.need || 10}` : `${o.medals | 0}`;
      const prog = o.region ? (rp ? (rp.have | 0) / Math.max(1, rp.need | 0) : 0) : med / Math.max(1, o.medals | 0);
      return `<li><button class="hood-card outfit-card ${un ? '' : 'locked'} ${on ? 'sel' : ''} ${o.region ? 'region' : ''}" data-outfit="${esc(o.id)}" ${un ? '' : 'aria-disabled="true"'}
          aria-pressed="${on}" aria-label="${esc(o.name)}${un ? '' : o.region ? `, 2 stars on all ${rp?.need || 10} ${esc(rp?.name || o.region)} stops, ${rp?.have | 0} done` : `, unlocks at ${o.medals | 0} medals`}">
          <svg viewBox="0 -24 100 124" aria-hidden="true">${F.fig((i + 2) % 6, { face: 'happy' }, 21 + i, { hood: data.hood || 'bear', outfit: { [o.slot]: o.id } })}</svg>
          <span class="hood-name">${esc(o.name)}</span>
          ${o.region && !un ? `<span class="of-region">${esc(rp?.name || o.region)}</span>` : ''}
          <span class="hood-state">${un ? (on ? 'Wearing' : 'Wear') : o.region ? `${ICON.lock}${starSvg(true, 'tiny')}${need}` : `${ICON.lock}${medalSvg(true, 'tiny')}${need}`}</span>
          ${un ? '' : `<span class="of-prog" aria-hidden="true"><i style="transform:scaleX(${f1(clamp(prog, 0, 1) * 100) / 100})"></i></span>`}</button></li>`;
    };
    const scope = mount('wardrobe', `${topbar('Wardrobe', 'home', `<span class="pill">${starSvg(true, 'pill-star')}<b>${st}</b>${OUT.length ? `<span class="pill-sep"></span>${medalSvg(true, 'pill-medal')}<b>${med}</b>` : ''}</span>`)}
      <div class="card wardrobe-stage"><svg class="wardrobe-figs" viewBox="0 -24 300 124" aria-hidden="true"></svg>
        <p class="wardrobe-name" aria-live="polite"></p></div>
      <ul class="hoods">${HOODS.map((h, i) => {
        const un = unlocked.includes(h.id);
        return `<li><button class="hood-card ${un ? '' : 'locked'} ${data.hood === h.id ? 'sel' : ''}" data-hood="${h.id}" ${un ? '' : 'aria-disabled="true"'}
          aria-pressed="${data.hood === h.id}" aria-label="${esc(h.name)}${un ? '' : `, unlocks at ${h.unlockStars} stars`}">
          <svg viewBox="0 -24 100 124" aria-hidden="true">${F.fig(i % 6, { face: 'happy' }, 9 + i, { hood: h.id })}</svg>
          <span class="hood-name">${esc(h.name)}</span>
          <span class="hood-state">${un ? (data.hood === h.id ? 'Selected' : 'Select') : `${ICON.lock}${starSvg(true, 'tiny')}${h.unlockStars}`}</span></button></li>`;
      }).join('')}</ul>
      ${OUT.length ? `<h3 class="wr-h">Outfits</h3>
      ${(() => {
        const nx = OUTM.filter(o => !outUn.includes(o.id)).sort((a, b) => (a.medals | 0) - (b.medals | 0))[0];
        const prevAt = Math.max(0, ...OUTM.filter(o => (o.medals | 0) <= med && outUn.includes(o.id)).map(o => o.medals | 0));
        return `<div class="wr-next">${medalSvg(true)}<div class="wr-next-txt">${nx
          ? `<b>Next outfit: ${esc(nx.name)}</b><small>${fmt(Math.max(0, (nx.medals | 0) - med))} more ${(nx.medals | 0) - med === 1 ? 'medal' : 'medals'} – at ${nx.medals | 0}. You have <b>${med}</b>.</small>
            <span class="mini-bar" aria-hidden="true"><i style="transform:scaleX(${f1(clamp((med - prevAt) / Math.max(1, (nx.medals | 0) - prevAt), 0, 1) * 100) / 100})"></i></span>`
          : `<b>Every medal outfit unlocked!</b><small>You have <b>${med}</b> medals. Dashing.</small>`}</div></div>
        <p class="wr-note"><span>Medals are the three bonus tasks on each level (from level 4).</span></p>`;
      })()}
      <ul class="hoods outfits">${OUTM.map(outCard).join('')}</ul>
      ${OUTR.length && (tourUnlocked() || OUTR.some(o => outUn.includes(o.id))) ? `<h3 class="wr-h">Tour outfits</h3><p class="wr-note"><span>Get 2 stars on all 10 stops of a Tour region to win its outfit.</span></p>
      <ul class="hoods outfits">${OUTR.map((o, i) => outCard(o, i + OUTM.length)).join('')}</ul>` : ''}` : ''}`, opts);
    wireBack(scope, 'home');
    const nameEl = $(scope, '.wardrobe-name');
    const setName = () => {
      const h = HOODS.find(x => x.id === data.hood), worn = OUT.filter(o => data.outfit?.[o.slot] === o.id).map(o => o.name);
      nameEl.textContent = (h ? `${h.name} hood` : '') + (worn.length ? ` + ${joinAnd(worn)}` : '');
    };
    setName();
    let showT = -10;
    for (const b of $$(scope, '.outfit-card')) b.addEventListener('click', () => {
      const o = OUT.find(x => x.id === b.dataset.outfit); if (!o) return;
      if (!outUn.includes(o.id)) {
        if (o.region) { const rp = regP(o); toast(`${o.name}: 2 stars on all ${rp?.need || 10} ${rp?.name || ''} stops on the Tour – ${rp?.have | 0} done.`, 3000); }
        else toast(`${o.name} unlocks at ${o.medals | 0} medals – you have ${med}.`);
        b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); snd('thud');
        return;
      }
      const of = data.outfit && typeof data.outfit === 'object' ? data.outfit : (data.outfit = {});
      if (of[o.slot] === o.id) delete of[o.slot]; else of[o.slot] = o.id;
      persist();
      for (const x of $$(scope, '.outfit-card')) {
        const ox = OUT.find(q => q.id === x.dataset.outfit), on = !!ox && of[ox.slot] === ox.id;
        x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on));
        if (!x.classList.contains('locked')) x.querySelector('.hood-state').textContent = on ? 'Wearing' : 'Wear';
      }
      setName(); showT = performance.now() / 1000; snd('clasp');
      try { deps.onLook?.(look()); } catch (e) {}
    });
    for (const b of $$(scope, '.hood-card:not(.outfit-card)')) b.addEventListener('click', () => {
      const id = b.dataset.hood, h = HOODS.find(x => x.id === id);
      if (!unlocked.includes(id)) {
        toast(`${h.name} unlocks at ${h.unlockStars} stars – you have ${st}.`);
        b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); snd('thud');
        return;
      }
      if (data.hood === id) return;
      data.hood = id; persist();
      for (const x of $$(scope, '.hood-card:not(.outfit-card)')) {
        const on = x.dataset.hood === id; x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on));
        if (!x.classList.contains('locked')) x.querySelector('.hood-state').textContent = on ? 'Selected' : 'Select';
      }
      setName(); showT = performance.now() / 1000; snd('clasp');
      try { deps.onLook?.(look()); } catch (e) {}
    });
    // tre figurer viser fram hetta: tomgang, og en liten snu-og-hopp når du bytter
    const svg = $(scope, '.wardrobe-figs'), rmW = reduced();
    let last = 0;
    anim(now => {
      const t = now / 1000, st2 = t - showT;
      if (now - last < (st2 >= 0 && st2 < 1 ? 30 : 110)) return; last = now;     // pass6 C2: i ro ~9 ganger/s
      let out = '';
      [2, 0, 3].forEach((color, i) => {
        const seed = 31 + i * 9, dl = i * .09, k = st2 - dl;
        let body, lift = 0;
        if (k >= 0 && k < .72 && !rmW) {
          // piruett: én hel runde (forfra → 3/4 → side → bakfra → … → forfra) med et lite hopp, armene ut og etter i svingen
          const sp = seg(k, .06, .6), up = Math.sin(Math.PI * seg(k, 0, .72));
          lift = Math.sin(Math.PI * seg(k, .05, .55)) * 9;
          const o = { face: 'wee', LH: lerpP([37, 74], [24, 44], up), RH: lerpP([63, 74], [76, 44], up), straight: up > .6, by: lift > 1 ? -1 : 0,
            LF: [46, 95], RF: [54, 95], shadow: false, swing: 30 * Math.sin(Math.PI * sp) };
          body = sp > 0 && sp < 1 ? F.figTurn(color, o, seed, look(), 360 * smooth(sp)) : figFront(color, { ...o, face: 'open' }, seed);
        } else body = figFront(color, { ...idlePose(color, seed, t), shadow: false }, seed);
        const sh = 1 - lift / 40;
        out += `<g transform="translate(${i * 100},0)"><ellipse cx="50" cy="97.5" rx="${f1(17 * sh)}" ry="${f1(3.2 * sh)}" fill="#0004"/><g transform="translate(0,${f1(-lift)})">${body}</g></g>`;
      });
      svg.innerHTML = out;
    }, scope);
    return scope;
  }

  // ═══════════════════════════════════════════ ALBUM ═══════════════════════════════════════════
  // «Folk in town»: de 12 sjeldne figurene. Kjente tegnes med sitt særpreg (look.rare fra figures.js), ukjente som
  // silhuett med et hint om hvor de dukker opp. Øverst står den valgte venner og vinker.
  const rareLook = (r, extra = {}) => ({ hood: r?.hood || 'bear', rare: r?.look || r?.id, rareId: r?.id, ...extra });
  function rareFig(r, pose = {}, seed = 7) {
    if (!r) return '';
    const ci = Number.isFinite(+r.color) && r.color >= 0 ? (r.color | 0) % 6 : nameHash(r.id) % 6;
    return F.fig(ci, { face: 'happy', ...pose }, seed, rareLook(r));
  }
  function album(opts = {}) {
    const R = RARES(), known = albumKnown();
    const back = opts.from === 'town' ? 'town' : 'home';
    let sel = known[0]?.id || null;
    const scope = mount('album', `${topbar('Album', back, `<span class="pill">${ALBUM_SVG}<b>${known.length}</b>/${R.length}</span>`)}
      ${known.length ? `<div class="card album-stage"><svg class="album-figs" viewBox="0 -24 300 124" aria-hidden="true"></svg>
        <p class="album-name" aria-live="polite"></p><p class="album-title"></p></div>`
        : `<div class="card album-empty"><svg class="album-figs" viewBox="0 -24 300 124" aria-hidden="true"></svg><p><b>Folk in town</b>Rare folk sometimes turn up on the board – look for the sparkle. Rescue one in a match to meet them!</p></div>`}
      ${known.length ? '<p class="album-intro">Rare folk sometimes turn up on the board – look for the sparkle. Rescue one in a match to add them here.</p>' : ''}
      ${COMBO_KEYS().length ? `<button class="btn small album-jump" data-act="to-combos">${BOOK_SVG}<span>Combo Book · ${combosCount()}/${COMBO_KEYS().length} found</span></button>` : ''}
      <ul class="album-grid">${R.map((r, i) => {
        const n = albumCount(r.id);
        return n ? `<li><button class="al-card known ${r.id === sel ? 'sel' : ''}" data-rare="${esc(r.id)}" aria-pressed="${r.id === sel}" aria-label="${esc(r.name)}${r.title ? `, ${esc(r.title)}` : ''}, met ${n} ${n === 1 ? 'time' : 'times'}">
            <svg viewBox="0 -24 100 124" aria-hidden="true">${rareFig(r, {}, 11 + i)}</svg>
            <b class="al-name">${esc(r.name)}</b>${r.title ? `<small class="al-title">${esc(r.title)}</small>` : ''}<span class="al-n">×${n}</span></button></li>`
          : `<li><div class="al-card unknown" aria-label="Not met yet. ${esc(r.hint || '')}">
            <svg viewBox="0 -24 100 124" aria-hidden="true">${rareFig(r, { face: 'smile' }, 11 + i)}</svg>
            <b class="al-name">???</b><small class="al-hint">${esc(r.hint || 'Keep an eye out!')}</small></div></li>`;
      }).join('')}</ul>
      ${comboBookHtml(opts.fresh || [])}
      ${birthdayBookHtml()}`, opts);
    wireBack(scope, back);
    $(scope, '[data-act=rehearse]')?.addEventListener('click', rehearse);
    $(scope, '[data-act=to-combos]')?.addEventListener('click', () => { try { $(scope, '.combo-book')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} });
    if (opts.section === 'combos') later(scope, () => { try { $(scope, '.combo-book')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} }, 380);
    const nameEl = $(scope, '.album-name'), titleEl = $(scope, '.album-title');
    const setName = () => { const r = rareById(sel); if (nameEl && r) { nameEl.textContent = r.name; titleEl.innerHTML = `${esc([r.title, `met ${albumCount(r.id)}×`].filter(Boolean).join(' · '))}${r.says ? `<span class="m8-says">“${esc(r.says)}”</span>` : ''}`; } };
    setName();
    let showT = -10;
    for (const b of $$(scope, '.al-card.known')) b.addEventListener('click', () => {
      sel = b.dataset.rare;
      for (const x of $$(scope, '.al-card.known')) { const on = x === b; x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on)); }
      setName(); showT = performance.now() / 1000;
      { const r = rareById(sel); snd('babble', { rare: r?.id, color: r?.color | 0, id: r?.id }, r?.says || r?.name || ''); }      // pass8 C2: in their own voice
      try { $(scope, '.album-stage').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
    });
    // scenen: den valgte vinker i midten (hopper når du velger), to vanlige figurer ved siden av
    const svg = $(scope, '.album-figs'), rm = reduced();
    let last = 0;
    anim(now => {
      if (!svg.isConnected) return false;
      if (now - last < 30) return; last = now;
      const t = now / 1000, k = t - showT;
      let out = '';
      [[2, -1], [null, 0], [4, 1]].forEach(([color, d], i) => {
        const seed = 41 + i * 7;
        let body, lift = 0;
        if (color == null) {
          const r = rareById(sel);
          if (!r) {   // ingen kjente ennå: en silhuett med spørsmålstegn
            body = `<g class="sil">${F.fig(3, { face: 'smile', shadow: false }, seed, { hood: 'bear' })}</g><text x="50" y="58" text-anchor="middle" class="sil-q">?</text>`;
          } else {
            const o = { ...idlePose(r.color | 0, seed, t), shadow: false };
            const wv = rm ? 1 : .5 + .5 * Math.sin(t * 1.1);
            if (wv > .3) { o.RH = lerpP(o.RH || [63, 74], [76 + Math.sin(t * TAU_ * 2.2) * 6, 16], smooth(seg(wv, .3, .6))); o.thumb = null; o.face = 'happy'; }
            if (k >= 0 && k < .7 && !rm) { lift = Math.sin(Math.PI * k / .7) * 12; o.face = 'open'; o.LH = [28, 22]; o.RH = [72, 22]; o.LF = [44, 95]; o.RF = [56, 95]; }
            body = F.fig(Number.isFinite(+r.color) ? (r.color | 0) % 6 : 0, o, seed, rareLook(r));
          }
        } else {
          const o = { ...idlePose(color, seed, t), lx: -1.6 * d, hx: 50 - 1.2 * d, shadow: false };
          if (k >= .1 && k < .8 && !rm) { lift = Math.sin(Math.PI * (k - .1) / .7) * 7; o.face = 'open'; }
          body = figFront(color, o, seed);
        }
        const sh = 1 - lift / 40, sc = i === 1 ? 1 : .8, x = i * 100 + (i === 1 ? 0 : 10 - 0);
        out += `<g transform="translate(${x + (1 - sc) * 50},${f1((1 - sc) * 97)}) scale(${sc})"><ellipse cx="50" cy="97.5" rx="${f1(17 * sh)}" ry="${f1(3.2 * sh)}" fill="#0004"/><g transform="translate(0,${f1(-lift)})">${body}</g></g>`;
      });
      svg.innerHTML = out;
    }, scope);
    return scope;
  }

  // ── pass 3: replikker som husker spilleren (sjelden: omtrent hver 7. runde, aldri i opplæringen) ──
  function rememberLines(seed) {
    const out = [];
    const t = townInfo(), lb = t.modern ? latestBuilt() : null;
    const the = n => (/^the /i.test(n) ? n : `the ${n}`);
    if (lb) out.push(`We built ${the(lb.name)} thanks to you!`, `See you at ${the(lb.name)}!`);
    if (t.modern && t.available.some(p => t.helpers >= (p.cost | 0))) out.push('The town can build something new!');
    const known = albumKnown();
    if (known.length) { const r = known[seed % known.length]; out.push(`${r.name} says hi!`); }
    if (known.length >= 3) out.push(`${known.length} friends in your album!`);
    const sk = winStreak();
    if (sk >= 3) out.push(`${sk} wins in a row – wow!`);
    const tot = data.totalRescued | 0;
    if (tot >= 100) { const r = tot >= 1000 ? Math.floor(tot / 500) * 500 : Math.floor(tot / 100) * 100; out.push(`Over ${fmt(r)} of us rescued!`); }
    if (medalsTotal() >= 3) out.push(`${medalsTotal()} medals – fancy!`);
    return out;
  }
  function speak(state, res, o) {
    const lines = roundSpeech(state, res, o);
    try {
      if (!lines.length || state?.level?.tutorial || gameScope?.data?.level?.tutorial) return lines;
      const seed = hash(((state.round | 0) + 3) * 131 + (state.score | 0), (data.totalRescued | 0) + 17);
      if (seed % 100 >= 14) return lines;
      const opts = rememberLines(seed >>> 8);
      if (!opts.length) return lines;
      const i = lines.length > 1 ? 1 : 0;
      lines[i] = { ...lines[i], text: opts[(seed >>> 4) % opts.length], remember: true };
    } catch (e) { console.error(e); }
    return lines;
  }
  // main/board spør når en sjelden figur reddes: første gang noensinne -> true (og den legges i albumet med en gang,
  // så den ikke går tapt om spillet avbrytes). Samme figur igjen i samme spill -> false.
  function isNewFriend(id) {
    { // allerede lagret av record() (avspillingen kommer etter): ny venn én gang, så lenge den var ny i dette spillet
      const sn = gameState && recorded.get(gameState);
      if (sn) { const seen = gameFriends.get(gameState) || new Set(); if (seen.has(id) || !sn.newFriends.includes(id)) return false; seen.add(id); gameFriends.set(gameState, seen); return true; }
    }
    if (!id || albumCount(id) > 0) return false;
    try {
      if (fnS('addRares')) S.addRares(data, [id]);
      else { data.album = data.album || {}; data.album[id] = (data.album[id] | 0) + 1; }
      persist();
    } catch (e) { console.error(e); return false; }
    if (gameState) { const set = gameFriends.get(gameState) || new Set(); set.add(id); gameFriends.set(gameState, set); }
    return true;
  }

  // ═══════════════════════════════════════════ offentlig ═══════════════════════════════════════════
  const ui = {
    home, map, intro, daily, town, wardrobe, album, play, game, updateHud, setBusy: b => setBusy(b), record: (level, state) => record(level, state), result, canContinue, inspect, openRules: () => gameScope?.data?.openRules?.(), toast, look,
    speak, isNewFriend, rareInfo: id => rareById(id), birthday, tour: tourJourney,
    // pass7 C2: en av byens seks (eller en sjelden / et navn) som SVG-innhold for viewBox «0 -14 100 114»; pose som F.fig
    folkFig: (name, pose) => folkSvg(name, pose || {}), folkLook: name => { const k = folkKey(name); return k ? { key: k, color: FOLK_LOOK[k].color, hood: FOLK_LOOK[k].hood, outfit: { ...FOLK_LOOK[k].outfit } } : null; },
    // pass6 C2: avisen – gazette(key?) viser en utgave (standard: nyeste); gazetteNew() = utgaver som ikke er lest
    gazette: (key, o) => { const is = gazetteIssues(); const k = key ?? is[is.length - 1]?.key; return k != null ? showGazette(k, o || {}) : false; }, gazetteNew: () => gazetteNew().map(i => i.key),
    get settings() { return { ...settings() }; },
    reload() { takeOver(S.load()); paintCb(); return data; },
    persist,   // pass8 C2: main uses this instead of store.save(ui.data): merges newer progress from other tabs first
    get data() { return data; },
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

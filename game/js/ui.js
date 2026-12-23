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
//   toast(text, ms?)         -> kort melding nederst
//   look()                   -> {hood} gjeldende hette (til board.setLook / tileSvg)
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

// ─────────────────────────────────────────── hjelpere ───────────────────────────────────────────
const NBSP = ' ';
export const fmt = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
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
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const vibrate = p => { try { navigator.vibrate?.(p); } catch (e) {} };

const COLOR_NAME = ['rød', 'gul', 'grønn', 'blå', 'lilla', 'oransje'];
const COLOR_PL = ['røde', 'gule', 'grønne', 'blå', 'lilla', 'oransje'];
const COLOR_HEX = ['#ef476f', '#ffc43d', '#1fc98e', '#3fa7f5', '#a46cf0', '#ff8a4c'];
const SPECIAL_NAME = { bearer: 'Bæreren', conductor: 'Dirigenten', acrobat: 'Akrobaten', circus: 'Sirkus' };
const WEEKDAY = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
const MONTH = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];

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
  { good: ['Endelig!', 'Sånn skal det gjøres!', 'Fart på!', 'Ja, nå!'], big: ['ENDELIG!', 'Mer sånt!', 'Full fart!'], none: ['Kom igjen …', 'Vi venter!', 'Hallo?'], win: ['Endelig ferdig!', 'Rask jobb!'] },
  { good: ['Jippi!', 'Hurra!', 'Så gøy!', 'Hei hei!'], big: ['JIPPI!', 'Beste dagen!', 'En gang til!'], none: ['Neste gang!', 'Hmm, hopp?'], win: ['Jippi, vi vant!', 'Fest!'] },
  { good: ['Fint.', 'Rolig og fint.', 'Godt jobbet.', 'Helt greit.'], big: ['Veldig fint.', 'Nydelig.', 'Det der var bra.'], none: ['Ta det rolig.', 'Pust inn …'], win: ['Fint. Veldig fint.', 'Godt gjort.'] },
  { good: ['Så det der?', 'Hva skjedde?', 'Oi, der!', 'Så du?'], big: ['Så dere DET?', 'Wow, se!', 'Hvor kom det fra?'], none: ['Hvor ble alle av?', 'Ser du noe?'], win: ['Så vi vant?', 'Var det alt?'] },
  { good: ['Drømmeaktig …', 'Som en drøm …', 'Åh …', 'Vakkert …'], big: ['Helt magisk …', 'Er jeg våken?', 'Stjerner …'], none: ['Dagdrømmer …', 'Zzz … hæ?'], win: ['For en drøm …', 'Magisk …'] },
  { good: ['Lett match.', 'Enkelt.', 'Fikser det.', 'Selvfølgelig.'], big: ['Proff-nivå.', 'Kjempelett!', 'Tommel opp!'], none: ['Neste blir min.', 'Bare vent.'], win: ['Lett seier.', 'Som forventet.'] },
];
export function pickLine(color, mood = 'good', seed = 0) {
  const set = SPEECH[color] || SPEECH[0];
  const arr = set[mood] || set.good;
  return arr[hash(seed, color * 7 + 3) % arr.length];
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
  const seed = hash(state.round | 0, (state.score | 0) + 11);
  let colors = [...byColor.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  if (!colors.length) colors = Array.from({ length: state.C || 5 }, (_, i) => i).sort((a, b) => hash(seed, a) - hash(seed, b));
  const N = state.N || state.grid.length, out = [], used = new Set();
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
    out.push({ r, c, tileId: t.id, color, text: pickLine(color, mood, seed + out.length * 31), delay: out.length * 420 });
  }
  return out;
}

// ─────────────────────────────────────────── mål ───────────────────────────────────────────
export function goalText(g) {
  const n = g.n, pl = (one, many) => (n === 1 ? one : many);
  switch (g.type) {
    case 'score': return `Få ${fmt(n)} poeng`;
    case 'rescue': return g.color == null ? `Redd ${n} figurer` : `Redd ${n} ${n === 1 ? COLOR_NAME[g.color] : COLOR_PL[g.color]}`;
    case 'chain': return `Lag ${n} ${pl('kjede', 'kjeder')}`;
    case 'square': return `Lag ${n} ${pl('kvadrat', 'kvadrater')}`;
    case 'special': return `Lag ${n} ${pl('spesialfigur', 'spesialfigurer')}`;
    case 'wake': return `Vekk ${n} sovende`;
    case 'crate': return `Knus ${n} ${pl('kasse', 'kasser')}`;
    default: return `${g.type} ${n}`;
  }
}
function goalIcon(g, F) {
  const s = (inner, vb = '0 0 24 24') => `<svg class="gi" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
  switch (g.type) {
    case 'score': return s(`<path d="M12 2.6l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.4l-5.6 3.2 1.3-6.2L3 9.1l6.3-.7z" fill="#f4a72c" stroke="#b86d00" stroke-width="1.2" stroke-linejoin="round"/>`);
    case 'rescue': {
      const c = g.color ?? 0;
      return F ? `<svg class="gi gi-fig" viewBox="24 -4 52 54" aria-hidden="true">${F.fig(c, { face: 'happy', shadow: false }, 3, {})}</svg>`
        : s(`<circle cx="12" cy="12" r="9" fill="${COLOR_HEX[c]}"/>`);
    }
    case 'chain': return s(`<rect x="2.5" y="8" width="11" height="8" rx="4" fill="none" stroke="#3fa7f5" stroke-width="2.6"/><rect x="10.5" y="8" width="11" height="8" rx="4" fill="none" stroke="#f4a72c" stroke-width="2.6"/>`);
    case 'square': return s(`<rect x="3" y="3" width="8" height="8" rx="2" fill="#1fc98e"/><rect x="13" y="3" width="8" height="8" rx="2" fill="#1fc98e"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#1fc98e"/><rect x="13" y="13" width="8" height="8" rx="2" fill="#1fc98e"/>`);
    case 'special': return s(`<path d="M12 1.5l2.2 7.1 7.3.3-5.8 4.5 2.1 7.1L12 16.3l-5.8 4.2 2.1-7.1L2.5 8.9l7.3-.3z" fill="#a46cf0"/><circle cx="12" cy="11.5" r="2.4" fill="#fff6c2"/>`);
    case 'wake': return s(`<path d="M4 6h7l-7 8h7M13.5 4h6l-6 7h6" fill="none" stroke="#7a8cff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18" cy="18" r="3.6" fill="#ffc43d"/>`);
    case 'crate': return s(`<rect x="3" y="4" width="18" height="16" rx="2" fill="#c98b4b" stroke="#8a5a2b" stroke-width="1.6"/><path d="M5 17.5L19 6.5" stroke="#8a5a2b" stroke-width="2.4" stroke-linecap="round"/><path d="M3.8 9.3h16.4M3.8 14.7h16.4" stroke="#e2a865" stroke-width="1.2"/>`);
    default: return s(`<circle cx="12" cy="12" r="8" fill="#f4a72c"/>`);
  }
}

// ─────────────────────────────────────────── del resultat ───────────────────────────────────────────
function roundEmoji(p) { return p <= 0 ? '⬜' : p < 250 ? '🟨' : p < 600 ? '🟩' : p < 1200 ? '🟦' : '🟪'; }
export function shareText(level, score, stars, roundPoints = []) {
  const d = String(level?.date || '').split('-').map(Number);
  const when = d.length === 3 && d[2] ? `${d[2]}.${d[1]}` : '';
  const st = '⭐'.repeat(clamp(stars | 0, 0, 3)) + '☆'.repeat(3 - clamp(stars | 0, 0, 3));
  const num = String(Math.round(score || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const row = roundPoints.map(roundEmoji).join('');
  return `Skyv og match${when ? ' ' + when : ''} ${st} ${num} p${row ? '\n' + row : ''}`;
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
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.6" fill="currentColor"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><circle cx="18" cy="6" r="2.6" fill="currentColor"/><circle cx="6" cy="18" r="2.6" fill="currentColor"/><circle cx="18" cy="18" r="2.6" fill="currentColor"/><path d="M6 6l6 6 6-6M6 18l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M12 12.4l1.2 2.4 2.6.3-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.3z" fill="currentColor"/></svg>',
  town: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 20.5h19M4 20.5V11l5-4 5 4v9.5M14 20.5v-7h6.5v7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/><path d="M7.5 20.5v-4h3v4" fill="currentColor"/></svg>',
  hood: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="6" cy="5.6" r="2.6" fill="currentColor"/><circle cx="18" cy="5.6" r="2.6" fill="currentColor"/><ellipse cx="12" cy="14" rx="5" ry="4.6" fill="currentColor" opacity=".45"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M5 15.5V6.5A2.5 2.5 0 0 1 7.5 4h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c1 3.6 5.6 5.8 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.6 1.4-4 2.4-5 .2 1.6 1 2.6 2 3 0-3.6-.2-6.2 1.2-9z" fill="#ff8a4c"/><path d="M12 12c.6 1.6 2.6 2.4 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.6 1.4-2.6 2.6-4.6z" fill="#ffc43d"/></svg>',
};

// ─────────────────────────────────────────── createUI ───────────────────────────────────────────
export function createUI(rootEl, deps = {}) {
  const F = deps.figures, S = deps.store, A = deps.audio || {}, LV = deps.levels || {};
  const LEVELS = LV.LEVELS || [], CHAPTERS = LV.CHAPTERS || [];
  if (!F || !S) throw new Error('createUI: deps.figures og deps.store må være med');
  const today = () => (deps.today ? deps.today() : S.todayStr ? S.todayStr() : new Date().toISOString().slice(0, 10));
  const snd = (name, ...a) => { try { A[name]?.(...a); } catch (e) {} };

  let data = S.load();
  try { A.setMuted?.(!!data.muted); } catch (e) {}
  const persist = () => S.save(data);
  const look = () => ({ hood: data.hood || 'bear' });

  // første berøring låser opp lyden
  const unlock = () => { snd('unlock'); };
  rootEl.addEventListener('pointerdown', unlock, { passive: true });
  rootEl.addEventListener('keydown', unlock);

  rootEl.classList.add('app');
  const stage = document.createElement('div'); stage.className = 'stage';
  const toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
  rootEl.append(stage, toastEl);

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
  const ORDER = { home: 0, daily: 1, town: 1, wardrobe: 1, map: 1, intro: 2, game: 3, result: 4 };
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
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    if (prev) { void el.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-entering'))); }
    cur = scope;
    const h = el.querySelector('h1,h2');
    if (h && prev) { h.tabIndex = -1; try { h.focus({ preventScroll: true }); } catch (e) {} }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled && !b.dataset.silent) snd('ui'); });
    return scope;
  }
  const $ = (scope, sel) => scope.el.querySelector(sel);
  const $$ = (scope, sel) => [...scope.el.querySelectorAll(sel)];
  const topbar = (title, backTo = 'home', extra = '') => `<header class="topbar">
      <button class="icon-btn" data-back="${backTo}" aria-label="Tilbake">${ICON.back}</button>
      <h2 class="topbar-title">${title}</h2>${extra || '<span class="topbar-gap"></span>'}</header>`;
  function wireBack(scope, fallback) {
    for (const b of $$(scope, '[data-back]')) b.addEventListener('click', () => go(b.dataset.back || fallback, { back: true }));
  }
  function go(name, opts) {
    const m = { home, map, daily, town, wardrobe }[name] || home;
    m(opts);
  }

  let toastTimer = 0;
  function toast(text, ms = 2200) {
    toastEl.textContent = text; toastEl.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms);
  }

  function setMuted(b) {
    data.muted = !!b; persist();
    try { A.setMuted?.(data.muted); } catch (e) {}
    try { deps.onMute?.(data.muted); } catch (e) {}
    for (const btn of rootEl.querySelectorAll('[data-sound]')) paintSound(btn);
  }
  function paintSound(btn) {
    btn.innerHTML = (data.muted ? ICON.soundOff : ICON.soundOn) + (btn.dataset.sound === 'label' ? `<span>${data.muted ? 'Lyd av' : 'Lyd på'}</span>` : '');
    btn.setAttribute('aria-label', data.muted ? 'Slå på lyd' : 'Slå av lyd');
    btn.setAttribute('aria-pressed', String(!data.muted));
  }
  function wireSound(scope) {
    for (const b of $$(scope, '[data-sound]')) { paintSound(b); b.addEventListener('click', () => { setMuted(!data.muted); if (!data.muted) snd('ui'); }); }
  }

  // ── figur-hjelpere ──
  const VB = '0 -14 100 114';
  const figFront = (color, pose, seed, lk) => F.fig(color, pose, seed, lk || look());
  const figWalk = (color, dist, dir, seed, lk, extra) => {
    const s = F.figSide(color, walkPose(dist, extra), seed, lk || look());
    return dir < 0 ? F.mirror(s) : s;
  };
  // vending: kort «skvis» i x når figuren snur seg (forfra <-> fra siden)
  const turnWrap = (svg, k) => k >= 1 ? svg : `<g transform="translate(50 0) scale(${Math.round((.8 + .2 * easeOut(k)) * 100) / 100} 1) translate(-50 0)">${svg}</g>`;

  // ═══════════════════════════════════════════ HJEM ═══════════════════════════════════════════
  function home(opts = {}) {
    const st = S.starsTotal(data), nextId = S.nextLevelId(data, LEVELS);
    const nextL = LEVELS.find(l => l.id === nextId);
    const allDone = LEVELS.length && LEVELS.every(l => (data.levels[l.id]?.stars | 0) > 0);
    const dToday = data.daily[today()];
    const streak = data.streak?.count && (data.streak.last === today() || data.streak.last === dayBefore(today())) ? data.streak.count : 0;
    const scope = mount('home', `
      <div class="hero">
        <svg class="hero-figs" viewBox="0 -14 500 114" aria-hidden="true"></svg>
        <h1 class="title"><span>Skyv</span> <em>og</em> <span>match</span></h1>
        <p class="tagline">Skyv rader og kolonner, lag treff – og redd figurene.</p>
      </div>
      <div class="home-stats">
        <span class="pill">${starSvg(true, 'pill-star')}<b>${st}</b><span class="sr">stjerner</span></span>
        <span class="pill"><span class="dot-fig"></span><b>${fmt(data.totalRescued)}</b> reddet</span>
        ${streak ? `<span class="pill">${ICON.flame}<b>${streak}</b> ${streak === 1 ? 'dag' : 'dager'}</span>` : ''}
      </div>
      <nav class="menu">
        <button class="btn go big" data-act="continue">${ICON.play}<span><b>${allDone ? 'Spill igjen' : (Object.keys(data.levels).length ? 'Fortsett' : 'Start')}</b>
          ${nextL ? `<small>Bane ${nextL.id}: ${esc(nextL.name)}</small>` : ''}</span></button>
        <div class="menu-grid">
          <button class="btn tile-btn" data-act="map">${ICON.grid}<span>Baner</span></button>
          <button class="btn tile-btn" data-act="daily">${ICON.sun}<span>Dagens brett</span>${dToday ? `<i class="badge ok">${ICON.check}</i>` : '<i class="badge new">Ny</i>'}</button>
          <button class="btn tile-btn" data-act="town">${ICON.town}<span>Byen</span></button>
          <button class="btn tile-btn" data-act="wardrobe">${ICON.hood}<span>Garderobe</span></button>
        </div>
      </nav>
      <div class="home-foot"><button class="btn ghost small" data-sound="label"></button></div>`, opts);
    wireSound(scope);
    $(scope, '[data-act=continue]').addEventListener('click', () => { if (nextL) play(nextL); else map(); });
    $(scope, '[data-act=map]').addEventListener('click', () => map());
    $(scope, '[data-act=daily]').addEventListener('click', () => daily());
    $(scope, '[data-act=town]').addEventListener('click', () => town());
    $(scope, '[data-act=wardrobe]').addEventListener('click', () => wardrobe());
    heroAnim(scope, $(scope, '.hero-figs'));
    return scope;
  }

  // Fem figurer går inn fra sidene, snur seg, tar hverandre i hendene og sier «hei» med hendene i været.
  function heroAnim(scope, svg) {
    const colors = [0, 1, 2, 3, 4], seeds = [3, 8, 14, 21, 27];
    const rm = reduced();
    const order = [2, 1, 0, 3, 4];                      // de som skal lengst, går først
    const actors = colors.map((c, i) => {
      const fromLeft = i <= 2, side = fromLeft ? -1 : 1;
      const k = fromLeft ? 2 - i : i - 3;              // rekkefølge innen siden
      const start = (fromLeft ? -130 : 630), end = i * 100;
      const dist = Math.abs(end - start), speed = 250; // enheter/s
      const delay = .15 + k * .32 + (fromLeft ? 0 : .12);
      return { i, color: c, seed: seeds[i], start, end, dir: -side, delay, dur: dist / speed + .35, dist };
    });
    void order;
    const arrive = Math.max(...actors.map(a => a.delay + a.dur));
    const T0 = performance.now();
    let last = 0;
    anim(now => {
      if (now - last < 28) return; last = now;
      const t = rm ? arrive + 3 : (now - T0) / 1000;
      let out = '';
      // syklus etter ankomst: holder hender (0.3–) – «hei» (0.9–1.7) – slipper (2.3) – tomgang til 9 s
      const ct = t - arrive, cyc = ct < 0 ? -1 : ct % 9.5;
      const hold = cyc < 0 ? 0 : smooth(seg(cyc, .25, .6)) * (1 - smooth(seg(cyc, 2.4, 2.8)));
      const up = cyc < 0 ? 0 : smooth(seg(cyc, .85, 1.15)) * (1 - smooth(seg(cyc, 1.75, 2.1)));
      const hop = cyc < 0 ? 0 : Math.sin(Math.PI * seg(cyc, .95, 1.35)) * 5;
      for (const a of actors) {
        const lt = t - a.delay;
        let x = a.end, body;
        if (lt < a.dur) {
          const k = easeInOutWalk(seg(lt, 0, a.dur));
          x = lerp(a.start, a.end, k);
          const d = Math.abs(x - a.start);
          body = figWalk(a.color, d, a.dir, a.seed);
        } else {
          const tk = seg(lt - a.dur, 0, .16);                   // vender seg forfra
          const o = idlePose(a.color, a.seed, now / 1000);
          // ser mot midten mens de andre kommer
          if (cyc < 0) { o.lx = a.i < 2 ? 1.5 : a.i > 2 ? -1.5 : 0; o.hx = 50 + o.lx * .8; }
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
          body = turnWrap(figFront(a.color, o, a.seed), tk);
        }
        out += `<g transform="translate(${f1(x)},0)">${body}</g>`;
      }
      svg.innerHTML = out;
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
    const st = S.starsTotal(data), nextId = S.nextLevelId(data, LEVELS);
    const chapters = CHAPTERS.length ? CHAPTERS : [...new Set(LEVELS.map(l => l.chapter))].map(id => ({ id, name: `Kapittel ${id}`, intro: '' }));
    const body = chapters.map(ch => {
      const ls = LEVELS.filter(l => l.chapter === ch.id);
      if (!ls.length) return '';
      const got = ls.reduce((a, l) => a + (data.levels[l.id]?.stars | 0), 0);
      const open = S.isLevelUnlocked(data, LEVELS, ls[0].id);
      return `<section class="chapter ${open ? '' : 'locked'}" style="--ch:${COLOR_HEX[(ch.id - 1) % 6]}">
        <header><span class="ch-num">${ch.id}</span><div><h3>${esc(ch.name)}</h3><p>${esc(ch.intro || '')}</p></div>
          <span class="ch-stars">${starSvg(true, 'tiny')}${got}/${ls.length * 3}</span></header>
        <ol class="levels">${ls.map(l => {
          const rec = data.levels[l.id], s = rec?.stars | 0, un = S.isLevelUnlocked(data, LEVELS, l.id);
          return `<li><button class="lvl ${un ? '' : 'locked'} ${l.id === nextId && un && !s ? 'current' : ''} ${s ? 'done' : ''}" data-id="${l.id}" ${un ? '' : 'disabled'}
            aria-label="Bane ${l.id}: ${esc(l.name)}${un ? `, ${s} av 3 stjerner` : ', låst'}">
            <span class="lvl-num">${un ? l.id : ICON.lock}</span>
            <span class="lvl-stars">${[0, 1, 2].map(i => starSvg(i < s, 'tiny')).join('')}</span></button></li>`;
        }).join('')}</ol></section>`;
    }).join('');
    const scope = mount('map', `${topbar('Baner', 'home', `<span class="pill">${starSvg(true, 'pill-star')}<b>${st}</b></span>`)}
      <div class="chapters">${body}</div>`, opts);
    wireBack(scope, 'home');
    for (const b of $$(scope, '.lvl')) b.addEventListener('click', () => {
      const l = LEVELS.find(x => String(x.id) === b.dataset.id); if (l) intro(l);
    });
    const curBtn = $(scope, '.lvl.current');
    if (curBtn) later(scope, () => { try { curBtn.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} }, 380);
    return scope;
  }

  // ═══════════════════════════════════════════ BANEINTRO ═══════════════════════════════════════════
  function play(level) {
    if (!level.daily && !data.seenIntro[level.id]) intro(level);
    else start(level);
  }
  function start(level) {
    if (typeof deps.startLevel === 'function') deps.startLevel(level);
    else console.warn('ui: deps.startLevel mangler');
  }
  function intro(level, opts = {}) {
    const ch = CHAPTERS.find(c => c.id === level.chapter);
    const rec = data.levels[level.id];
    const sc = demoScene(level);
    const facts = [`${level.rounds} runder`, `${level.moves} skyv per runde`, `maks ${level.maxLen} ${level.maxLen === 1 ? 'rute' : 'ruter'} per skyv`];
    const scope = mount('intro', `${topbar(level.daily ? 'Dagens brett' : `Bane ${level.id}`, level.daily ? 'daily' : 'map')}
      <article class="card intro-card">
        ${ch ? `<p class="eyebrow">Kapittel ${ch.id} · ${esc(ch.name)}</p>` : ''}
        <h1 class="intro-name">${esc(level.name)}</h1>
        <div class="demo" style="--demo-ar:${sc.cols}/${sc.rows + .35}">
          <svg class="demo-svg" viewBox="0 -35 ${sc.cols * 100} ${sc.rows * 100 + 35}" aria-hidden="true"></svg>
          <p class="demo-label" aria-hidden="true">${esc(sc.label || '')}</p>
        </div>
        <p class="intro-text">${esc(level.intro || '')}</p>
        <h3 class="sub-h">Mål</h3>
        <ul class="goal-list">${(level.goals || []).map(g => `<li>${goalIcon(g, F)}<span>${esc(goalText(g))}</span></li>`).join('')}</ul>
        <p class="facts">${facts.map(esc).join(' · ')}</p>
        <div class="thresholds">${(level.stars || []).map((s, i) => `<span>${[0, 1, 2].map(j => starSvg(j <= i, 'tiny')).join('')}<b>${fmt(s)}</b></span>`).join('')}</div>
        ${rec?.best ? `<p class="best-line">Din beste: <b>${fmt(rec.best)}</b> poeng</p>` : ''}
        <button class="btn go big" data-act="play">${ICON.play}<span><b>Spill!</b></span></button>
      </article>`, opts);
    wireBack(scope, 'map');
    $(scope, '[data-act=play]').addEventListener('click', () => {
      data.seenIntro[level.id] = true; persist(); start(level);
    });
    demoAnim(scope, $(scope, '.demo-svg'), $(scope, '.demo-label'), sc);
    return scope;
  }

  // Scener for baneintroen: hva som er nytt, vist med figurer.
  function demoScene(level) {
    const teach = level.teach || (level.daily ? 'match' : 'match');
    const a = (level.id | 0) % 5, b = (a + 2) % 5;
    const T = (color, extra = {}) => ({ color, kind: 'normal', ...extra });
    const row = (n, cells) => ({ rows: 1, cols: n, cells });
    let sc;
    switch (teach) {
      case 'long': sc = { ...row(4, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 0], [0, 1], [0, 2], [0, 3]], label: 'Fire på rad!' }; break;
      case 'square': sc = { rows: 2, cols: 2, cells: [[0, 0, T(a)], [0, 1, T(a)], [1, 0, T(a)]], walk: [1, 1, T(a)], match: [[0, 0], [0, 1], [1, 0], [1, 1]], label: 'Kvadrat 2×2' }; break;
      case 'chain': case 'mix': sc = { ...row(6, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)], [0, 3, T(b)], [0, 4, T(b)]]), walk: [0, 5, T(b)],
        match: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5]], joints: [{ h: true, r: 0, c: 3 }], label: 'Kjede ×2' }; break;
      case 'bearer': sc = { ...row(4, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 0], [0, 1], [0, 2], [0, 3]], keep: [0, 1, 'bearer'], label: 'Bæreren' }; break;
      case 'conductor': sc = { ...row(5, [[0, 0, T(a)], [0, 1, T(a)], [0, 2, T(a)], [0, 3, T(a)]]), walk: [0, 4, T(a)], match: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], keep: [0, 2, 'conductor'], label: 'Dirigenten' }; break;
      case 'acrobat': sc = { rows: 2, cols: 2, cells: [[0, 0, T(a)], [0, 1, T(a)], [1, 0, T(a)]], walk: [1, 1, T(a)], match: [[0, 0], [0, 1], [1, 0], [1, 1]], keep: [0, 0, 'acrobat'], label: 'Akrobaten' }; break;
      case 'circus': {
        const cells = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!(r === 2 && c === 2)) cells.push([r, c, T(a)]);
        sc = { rows: 3, cols: 3, cells, walk: [2, 2, T(a)], match: cells.map(x => [x[0], x[1]]).concat([[2, 2]]), keep: [1, 1, 'circus'], label: 'Sirkus!' }; break;
      }
      case 'sleep': sc = { ...row(4, [[0, 0, T(b, { sleep: true })], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 1], [0, 2], [0, 3]], wake: [0, 0], label: 'Vekket!' }; break;
      case 'stubborn': sc = { ...row(3, [[0, 0, T(a, { stubborn: true })], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], stubborn: [0, 0], label: 'Én gang til!' }; break;
      case 'crate': sc = { ...row(4, [[0, 0, T(b, { crate: true })], [0, 1, T(a)], [0, 2, T(a)]]), walk: [0, 3, T(a)], match: [[0, 1], [0, 2], [0, 3]], crate: [0, 0], label: 'Kassen knust!' }; break;
      case 'door': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], door: true, label: 'Inn gjennom døra' }; break;
      case 'cascade': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], label: 'Kombo!' }; break;
      case 'unused': sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], label: '+50 per ubrukte skyv' }; break;
      default: sc = { ...row(3, [[0, 0, T(a)], [0, 1, T(a)]]), walk: [0, 2, T(a)], match: [[0, 0], [0, 1], [0, 2]], label: 'Tre på rad!' };
    }
    return sc;
  }

  // Tidslinje (s): 0–.35 inn · .35–2.0 går inn fra siden · 2.0–2.18 snur seg · 2.2–2.9 tar hender + lys ·
  // 2.9–3.45 jubel · 3.5–4.05 hopper ut / effekt · –5.2 viser resultat · 5.2–5.6 ut. Løkke 5.7 s.
  function demoAnim(scope, svg, label, sc) {
    const HOLD = (sc.keep || sc.wake || sc.stubborn || sc.crate) ? 5.2 : 4.55, LOOP = HOLD + .5, rm = reduced();
    const cols = sc.cols, rows = sc.rows;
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
      const tt = (now - T0) / 1000, t = rm ? 3.0 : tt % LOOP, tAbs = tt;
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
        const k = key(r, c), inMatch = matchSet.has(k);
        let o = { ...(P[r][c] || {}) };
        let dy = 0, sc2 = 1, op = 1, extra = '';
        if (!arrived && !tile.sleep && !tile.crate) { o.lx = 1.7; o.hx = 51.4; }      // ser mot den som kommer
        if (cheer && inMatch && !tile.stubborn) {
          for (const kk of ['LH', 'RH']) { const p = o[kk]; if (p && (p[0] <= 8 || p[0] >= 92)) o[kk] = [p[0], 14]; else if (!p || p[1] > 40) o[kk] = kk === 'LH' ? [30, 12] : [70, 12]; }
          o.face = 'open'; o.by = (o.by || 0) - 3 - hop; o.LF = [43, 95 - hop]; o.RF = [57, 95 - hop]; o.thumb = null; o.wink = 0;
        }
        if (after) {
          const keep = sc.keep && sc.keep[0] === r && sc.keep[1] === c;
          if (sc.stubborn && sc.stubborn[0] === r && sc.stubborn[1] === c) {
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
        if (isW && t < 2.18) body = turnWrap(F.tileSvg(tile, o, tAbs, { look: look() }), seg(t, 2.0, 2.18));
        else body = F.tileSvg(tile, o, tAbs, { look: look() });
        const tx = c * 100, ty = r * 100 + dy;
        front += `<g transform="translate(${tx},${f1(ty)})${sc2 !== 1 ? ` translate(50 96) scale(${f1(sc2 * 100) / 100}) translate(-50 -96)` : ''}" opacity="${f1(op * 100) / 100}">${body}${extra}</g>`;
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
      const showLabel = t > 3.3 && t < HOLD + .05;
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
  let gameScope = null;
  function game(level, state, opts = {}) {
    const scope = mount('game', `
      <header class="hud">
        <button class="icon-btn" data-act="menu" aria-label="Meny">${ICON.menu}</button>
        <div class="hud-title"><small>${level.daily ? 'Dagens brett' : `Bane ${level.id}`}</small><b>${esc(level.name)}</b></div>
        <div class="hud-stat"><span>Runde</span><b data-h="round">1/${level.rounds}</b></div>
        <div class="hud-stat score"><span>Poeng</span><b data-h="score">0</b></div>
      </header>
      <ul class="goalbar" aria-label="Mål">${(level.goals || []).map((g, i) => `<li class="goal" data-goal="${i}" title="${esc(goalText(g))}">
        ${goalIcon(g, F)}<span class="goal-txt"><b data-have>0</b><small>/${fmt(g.n)}</small></span>
        <span class="goal-bar"><i></i></span><span class="goal-check">${ICON.check}</span></li>`).join('')}</ul>
      <div class="frame"><div class="board-host"></div></div>
      <div class="controls">
        <div class="moves" aria-live="polite"><span>Skyv</span><div class="dots" data-h="dots"></div></div>
        <button class="btn" data-act="undo">Angre</button>
        <button class="btn go" data-act="run">Ferdig – kjør runden</button>
      </div>
      <div class="sheet" hidden>
        <div class="sheet-card" role="dialog" aria-modal="true" aria-label="Meny">
          <h3>Pause</h3>
          <button class="btn go" data-m="resume">Fortsett</button>
          <button class="btn" data-m="restart">Start banen på nytt</button>
          <button class="btn" data-m="${level.daily ? 'daily' : 'map'}">${level.daily ? 'Til dagens brett' : 'Til kartet'}</button>
          <button class="btn" data-m="home">Hjem</button>
          <button class="btn ghost" data-sound="label"></button>
        </div>
      </div>`, opts);
    gameScope = scope;
    scope.data = { level, shownScore: 0, scoreAnim: null, busy: false, goalsDone: new Set() };
    wireSound(scope);
    const sheet = $(scope, '.sheet');
    const openSheet = on => {
      if (on) { sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add('on'); $(scope, '[data-m=resume]').focus({ preventScroll: true }); }
      else { sheet.classList.remove('on'); setTimeout(() => { if (!sheet.classList.contains('on')) sheet.hidden = true; }, 260); }
    };
    $(scope, '[data-act=menu]').addEventListener('click', () => openSheet(true));
    sheet.addEventListener('click', e => { if (e.target === sheet) openSheet(false); });
    scope.el.addEventListener('keydown', e => { if (e.key === 'Escape') openSheet(sheet.hidden); });
    $(scope, '[data-m=resume]').addEventListener('click', () => openSheet(false));
    $(scope, '[data-m=restart]').addEventListener('click', () => { openSheet(false); start(level); });
    $(scope, '[data-m=map]')?.addEventListener('click', () => map({ back: true }));
    $(scope, '[data-m=daily]')?.addEventListener('click', () => daily({ back: true }));
    $(scope, '[data-m=home]').addEventListener('click', () => home({ back: true }));
    $(scope, '[data-act=run]').addEventListener('click', () => { if (!scope.data.busy) deps.onRun?.(); });
    $(scope, '[data-act=undo]').addEventListener('click', () => { if (!scope.data.busy) deps.onUndo?.(); });
    scope.cleanups.push(() => { if (gameScope === scope) gameScope = null; });
    if (state) updateHud(state, { instant: true });
    return { boardEl: $(scope, '.board-host'), hudEl: $(scope, '.hud'), el: scope.el };
  }

  function updateHud(state, opts = {}) {
    const scope = gameScope; if (!scope || !state) return;
    const d = scope.data;
    if (opts.busy != null) d.busy = !!opts.busy;
    $(scope, '[data-h=round]').textContent = `${Math.min(state.round, state.rounds)}/${state.rounds}`;
    // poeng teller opp
    const target = state.score | 0, el = $(scope, '[data-h=score]');
    if (opts.instant || reduced()) { d.shownScore = target; el.textContent = fmt(target); }
    else if (target !== d.shownScore) {
      const from = d.shownScore, t0 = performance.now(), dur = clamp(300 + Math.abs(target - from) * .5, 350, 900);
      d.scoreAnim?.(); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      d.scoreAnim = anim(now => {
        const k = easeOut((now - t0) / dur);
        d.shownScore = Math.round(lerp(from, target, k)); el.textContent = fmt(d.shownScore);
        if (k >= 1) { d.shownScore = target; return false; }
      }, scope);
    }
    // skyv-prikker
    const dots = $(scope, '[data-h=dots]');
    if (dots.children.length !== state.moves) dots.innerHTML = Array.from({ length: state.moves }, () => '<i></i>').join('');
    [...dots.children].forEach((x, i) => x.classList.toggle('used', i >= state.movesLeft));
    dots.setAttribute('aria-label', `${state.movesLeft} av ${state.moves} skyv igjen`);
    // mål
    let prog = [];
    try { prog = deps.engine?.goalProgress ? deps.engine.goalProgress(state) : localGoalProgress(state); } catch (e) { prog = localGoalProgress(state); }
    prog.forEach((g, i) => {
      const li = $(scope, `[data-goal="${i}"]`); if (!li) return;
      const have = Math.min(g.have, g.n);
      li.querySelector('[data-have]').textContent = fmt(have);
      li.querySelector('.goal-bar i').style.transform = `scaleX(${clamp(g.have / g.n, 0, 1)})`;
      if (g.done && !d.goalsDone.has(i)) { d.goalsDone.add(i); li.classList.add('done'); if (!opts.instant) { snd('clasp'); vibrate(20); } }
      if (!g.done && d.goalsDone.has(i)) { d.goalsDone.delete(i); li.classList.remove('done'); }
    });
    setBusy(d.busy, state);
  }
  function setBusy(b, state) {
    const scope = gameScope; if (!scope) return;
    scope.data.busy = !!b; if (state) scope.data.lastState = state;
    const s = state || scope.data.lastState;
    const run = $(scope, '[data-act=run]'), und = $(scope, '[data-act=undo]');
    run.disabled = !!b || !!s?.over;
    und.disabled = !!b || !!s?.over || !(s?.undoStack?.length);
    scope.el.classList.toggle('busy', !!b);
  }
  function localGoalProgress(state) {
    const st = state.stats || {};
    return (state.goals || state.level?.goals || []).map(g => {
      let have = 0;
      if (g.type === 'score') have = state.score;
      else if (g.type === 'rescue') have = g.color == null ? (st.removedByColor || []).reduce((a, b) => a + b, 0) : (st.removedByColor || [])[g.color] || 0;
      else have = st[{ chain: 'chains', square: 'squares', special: 'specials', wake: 'woken', crate: 'crates' }[g.type]] || 0;
      return { ...g, have, done: have >= g.n };
    });
  }

  // ═══════════════════════════════════════════ RESULTAT ═══════════════════════════════════════════
  const recorded = new WeakSet();
  function computeStars(level, state) {
    try { if (deps.engine?.starsFor) return deps.engine.starsFor(state); } catch (e) {}
    const won = !!state.won;
    if (!won) return 0;
    const s = level.stars || [0, 0, 0];
    return Math.max(1, s.filter(x => state.score >= x).length);
  }
  function result(info = {}) {
    const { level, state } = info;
    const score = info.score ?? state?.score ?? 0;
    const won = info.won ?? !!state?.won;
    const stars = info.stars ?? (state ? computeStars(level, state) : 0);
    const roundPts = (state?.log || []).map(l => l.roundPoints ?? l.points ?? 0);
    const prevStarsTotal = S.starsTotal(data), prevHoods = S.unlockedHoods(data), prevStage = S.townStage(data);
    let rec = null, drec = null;
    if (state && !recorded.has(state)) {
      recorded.add(state);
      if (level.daily) drec = S.recordDaily(data, level.date || today(), score, stars, roundPts);
      else rec = S.recordLevel(data, level.id, score, stars);
      S.addRescued(data, state.stats?.removedByColor);
      persist();
    }
    const best = level.daily ? data.daily[level.date || today()]?.score : data.levels[level.id]?.best;
    const newBest = level.daily ? (drec ? (drec.first || drec.newBest) : false) : (rec ? rec.newBest && score > 0 && won : false);
    const newHoods = S.unlockedHoods(data).filter(h => !prevHoods.includes(h));
    const newStage = S.townStage(data);
    const rescuedNow = (state?.stats?.removedByColor || []).reduce((a, b) => a + b, 0);
    const idx = LEVELS.findIndex(l => l.id === level.id);
    const next = !level.daily && idx >= 0 ? LEVELS[idx + 1] : null;
    const nextOpen = next && S.isLevelUnlocked(data, LEVELS, next.id);
    const near = info.nearMiss ? (typeof info.nearMiss === 'string' ? info.nearMiss : info.nearMiss.text) : '';
    const title = level.daily ? 'Dagens resultat' : won ? (stars === 3 ? 'Perfekt!' : 'Bane klart!') : 'Ikke helt …';
    const unlocks = [];
    for (const h of newHoods) { const H = (F.HOODS || []).find(x => x.id === h); unlocks.push(`Ny hette: <b>${esc(H?.name || h)}</b>`); }
    if (newStage > prevStage) unlocks.push(`Byen har fått <b>${esc(S.TOWN_STEPS?.[newStage - 1]?.name || 'noe nytt')}</b>!`);
    const color = level.daily ? 1 : ((level.id | 0) + 2) % 5;
    const scope = mount('result', `
      <article class="card result-card ${won || level.daily ? 'won' : 'lost'}">
        <p class="eyebrow">${level.daily ? esc(longDate(level.date || today())) : `Bane ${level.id} · ${esc(level.name)}`}</p>
        <h1 class="result-title">${title}</h1>
        <div class="result-stars">${[0, 1, 2].map(i => starSvg(false, 'big')).join('')}</div>
        <div class="result-score"><b data-r="score">0</b><span>poeng</span></div>
        <p class="result-best">${newBest ? '<span class="new-best">Ny rekord!</span>' : best ? `Rekord: <b>${fmt(best)}</b>` : ''}</p>
        <svg class="result-fig" viewBox="0 -24 100 124" aria-hidden="true"></svg>
        ${!won && !level.daily ? `<p class="result-note">${esc(failText(level, state))}</p>` : ''}
        ${near ? `<p class="near">Så nær: ${esc(near)}</p>` : ''}
        ${rescuedNow ? `<p class="rescued">${fmt(rescuedNow)} figurer reddet – de flytter til byen.</p>` : ''}
        ${unlocks.length ? `<ul class="unlocks">${unlocks.map(u => `<li>${u}</li>`).join('')}</ul>` : ''}
        ${level.daily ? `<pre class="share-preview" aria-label="Resultat til deling">${esc(shareText(level, score, stars, roundPts))}</pre>` : ''}
        <div class="result-actions">
          ${level.daily
            ? `<button class="btn go" data-act="copy" data-silent="1">${ICON.copy}<span>Kopier resultat</span></button>
               <button class="btn" data-act="again">Spill igjen</button><button class="btn" data-act="home">Hjem</button>`
            : `${nextOpen ? `<button class="btn go" data-act="next">Neste bane</button>` : ''}
               <button class="btn ${!nextOpen ? 'go' : ''}" data-act="again">${won ? 'Igjen' : 'Prøv igjen'}</button>
               <button class="btn" data-act="map">Kart</button>`}
        </div>
      </article>`, info.opts || {});
    $(scope, '[data-act=again]')?.addEventListener('click', () => start(level));
    $(scope, '[data-act=map]')?.addEventListener('click', () => map({ back: true }));
    $(scope, '[data-act=home]')?.addEventListener('click', () => home({ back: true }));
    $(scope, '[data-act=next]')?.addEventListener('click', () => { if (next) play(next); });
    const cp = $(scope, '[data-act=copy]');
    if (cp) cp.addEventListener('click', async () => {
      const ok = await copyText(shareText(level, score, stars, roundPts));
      snd(ok ? 'snap' : 'thud');
      cp.querySelector('span').textContent = ok ? 'Kopiert!' : 'Merk teksten over';
      if (!ok) { const pre = $(scope, '.share-preview'); try { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {} }
      later(scope, () => { cp.querySelector('span').textContent = 'Kopier resultat'; }, 2200);
    });
    runResultAnim(scope, { level, score, stars, won: won || level.daily, color });
    return scope;
  }
  function failText(level, state) {
    if (!state) return 'Prøv igjen!';
    const prog = (() => { try { return deps.engine?.goalProgress ? deps.engine.goalProgress(state) : localGoalProgress(state); } catch (e) { return localGoalProgress(state); } })();
    const miss = prog.filter(g => !g.done);
    if (!miss.length) return 'Prøv igjen!';
    const g = miss[0];
    const left = g.n - g.have;
    return g.type === 'score' ? `${fmt(left)} poeng igjen til målet.` : `${goalText({ ...g, n: left })} til, så er du i mål.`;
  }

  // Poeng teller opp; stjernene fylles én og én når tellingen passerer grensene (med lyd).
  function runResultAnim(scope, { level, score, stars, won, color }) {
    const el = $(scope, '[data-r=score]'), starEls = $$(scope, '.result-stars .star'), figEl = $(scope, '.result-fig');
    const rm = reduced();
    const th = (level.stars || [0, 0, 0]).map((s, i) => (i < stars ? Math.min(s, score) : Infinity));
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
    let wonPlayed = false, lastFig = 0;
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
      // figuren: jubler (hopp med forberedelse) eller trekker på skuldrene
      if (now - lastFig > 30) {
        lastFig = now;
        figEl.innerHTML = resultFigure(color, (now - T0) / 1000, won, done ? (now - endT) / 1000 : -1);
      }
    }, scope);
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
      const k = Math.sin(clamp(sinceDone < 0 ? 0 : sinceDone, 0, 1e9) * 1.6) * .5 + .5;
      const e = sinceDone < 0 ? 0 : smooth(seg(sinceDone, 0, .5));
      o = { face: 'smile', by: 1 - e * k, LH: lerpP([37, 74], [22, 60 - k * 3], e), RH: lerpP([63, 74], [78, 60 - k * 3], e), lx: 0, ly: 1, shadow: false };
    }
    const sh = 1 - lift / 40;
    return `<ellipse cx="50" cy="97.5" rx="${f1(17 * sh)}" ry="${f1(3.2 * sh)}" fill="#0005"/><g transform="translate(0,${f1(-lift)})">${figFront(color, o, seed)}</g>`;
  }

  // ═══════════════════════════════════════════ DAGENS BRETT ═══════════════════════════════════════════
  function longDate(ds) {
    const [y, m, d] = String(ds).split('-').map(Number);
    if (!y) return ds;
    const dt = new Date(y, m - 1, d);
    return `${WEEKDAY[dt.getDay()]} ${d}. ${MONTH[m - 1]}`;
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
    const scope = mount('daily', `${topbar('Dagens brett', 'home')}
      <article class="card daily-card">
        <p class="eyebrow">${esc(longDate(ds))}</p>
        <h1 class="daily-title">Samme brett for alle i dag</h1>
        ${preview}
        <p class="daily-rules">${level ? `${level.N}×${level.N} · ${level.C} farger · ${level.moves} skyv per runde · ${level.rounds} runder` : ''}</p>
        <div class="streak">${ICON.flame}<span>${streak ? `<b>${streak}</b> ${streak === 1 ? 'dag' : 'dager'} på rad` : 'Start en rekke i dag!'}</span></div>
        <ol class="week">${days.join('')}</ol>
        ${rec ? `<div class="daily-best"><span>Ditt beste i dag</span><b>${fmt(rec.score)} p</b><span class="stars-row">${[0, 1, 2].map(k => starSvg(k < rec.stars, 'tiny')).join('')}</span></div>` : ''}
        <div class="result-actions">
          <button class="btn go big" data-act="play" ${level ? '' : 'disabled'}>${ICON.play}<span><b>${rec ? 'Spill igjen' : 'Spill dagens brett'}</b></span></button>
          ${rec ? `<button class="btn" data-act="copy" data-silent="1">${ICON.copy}<span>Kopier resultat</span></button>` : ''}
        </div>
      </article>`, opts);
    wireBack(scope, 'home');
    $(scope, '[data-act=play]').addEventListener('click', () => { if (level) start(level); });
    const cp = $(scope, '[data-act=copy]');
    if (cp && rec) cp.addEventListener('click', async () => {
      const ok = await copyText(shareText(level, rec.score, rec.stars, rec.rounds || []));
      snd(ok ? 'snap' : 'thud');
      cp.querySelector('span').textContent = ok ? 'Kopiert!' : 'Kunne ikke kopiere';
      later(scope, () => { cp.querySelector('span').textContent = 'Kopier resultat'; }, 2200);
    });
    // brikkene på forhåndsvisningen kommer inn én og én
    $$(scope, '.mini-board i').forEach((x, i) => x.style.setProperty('--d', `${((i % 7) + ((i / 7) | 0)) * 28}ms`));
    return scope;
  }

  // ═══════════════════════════════════════════ BYEN ═══════════════════════════════════════════
  const TW = 640, TH = 440, GROUND = 262;
  function town(opts = {}) {
    const stage = S.townStage(data), next = S.nextTownStep ? S.nextTownStep(data) : null;
    const total = data.totalRescued | 0;
    const prevAt = stage ? S.TOWN_STEPS[stage - 1].at : 0;
    const prog = next ? clamp((total - prevAt) / (next.at - prevAt), 0, 1) : 1;
    const people = data.people || [];
    const scope = mount('town', `${topbar('Byen', 'home', `<span class="pill"><span class="dot-fig"></span><b>${fmt(total)}</b></span>`)}
      <div class="town-wrap">
        <svg class="town" viewBox="0 0 ${TW} ${TH}" role="img" aria-label="Byen med ${fmt(total)} reddede figurer">
          ${townScene(stage)}
          <g class="walkers"></g>
        </svg>
        ${total ? '' : '<p class="town-empty">Redd figurer i banene, så flytter de hit!</p>'}
      </div>
      <div class="card town-card">
        ${next ? `<p class="town-next">Neste: <b>${esc(next.name)}</b> ved ${fmt(next.at)} reddede <span>(${fmt(next.at - total)} igjen)</span></p>
          <div class="progress"><i style="transform:scaleX(${prog})"></i></div>` : '<p class="town-next"><b>Hele byen er bygget!</b> Takk for at du reddet så mange.</p>'}
        <ul class="town-steps">${S.TOWN_STEPS.map((s, i) => `<li class="${i < stage ? 'on' : ''}">${i < stage ? ICON.check : ICON.lock}<span>${esc(s.name)}</span><small>${fmt(s.at)}</small></li>`).join('')}</ul>
        <ul class="people">${COLOR_HEX.map((c, i) => `<li><svg viewBox="24 -4 52 54" aria-hidden="true">${F.fig(i, { face: 'happy', shadow: false }, 5 + i, look())}</svg><b>${fmt(people[i] || 0)}</b><span>${COLOR_PL[i]}</span></li>`).join('')}</ul>
      </div>`, opts);
    wireBack(scope, 'home');
    townWalkers(scope, $(scope, '.walkers'), people, stage);
    return scope;
  }

  function townScene(stage) {
    const has = id => S.TOWN_STEPS.findIndex(s => s.id === id) < stage;
    const ghost = (id, x, y, w, h) => {
      const s = S.TOWN_STEPS.find(q => q.id === id);
      return `<g class="ghost"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><g transform="translate(${x + w / 2 - 11},${y + h / 2 - 22})" class="ghost-lock">${ICON.lock.replace('viewBox="0 0 24 24"', 'width="22" height="22" viewBox="0 0 24 24"')}</g>
        <text x="${x + w / 2}" y="${y + h / 2 + 18}" text-anchor="middle">${esc(s.name)} · ${s.at}</text></g>`;
    };
    let s = `<defs>
      <linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky1"/><stop offset="1" class="sky2"/></linearGradient>
      <linearGradient id="tgrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="grass1"/><stop offset="1" class="grass2"/></linearGradient>
      <pattern id="tstripe" width="24" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#ef476f"/><rect x="12" width="12" height="10" fill="#fff6ea"/></pattern>
      <pattern id="tstripe2" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#3fa7f5"/><rect x="10" width="10" height="10" fill="#fff6ea"/></pattern>
    </defs>
    <rect width="${TW}" height="${TH}" fill="url(#tsky)"/>
    <circle class="sun" cx="540" cy="70" r="30"/>
    <g class="clouds"><g class="cloud c1"><ellipse cx="120" cy="70" rx="38" ry="14"/><ellipse cx="146" cy="60" rx="24" ry="16"/></g>
      <g class="cloud c2"><ellipse cx="380" cy="44" rx="30" ry="10"/><ellipse cx="398" cy="37" rx="18" ry="12"/></g></g>
    <path class="hill2" d="M0,${GROUND - 40} Q120,${GROUND - 92} 250,${GROUND - 46} T520,${GROUND - 58} T${TW},${GROUND - 50} V${GROUND + 2} H0Z"/>
    <path class="hill1" d="M0,${GROUND - 14} Q160,${GROUND - 50} 330,${GROUND - 18} T${TW},${GROUND - 24} V${GROUND + 2} H0Z"/>
    <rect y="${GROUND}" width="${TW}" height="${TH - GROUND}" fill="url(#tgrass)"/>
    <path class="road" d="M0,${GROUND + 70} C160,${GROUND + 56} 420,${GROUND + 92} ${TW},${GROUND + 72} V${GROUND + 128} C420,${GROUND + 150} 180,${GROUND + 112} 0,${GROUND + 126}Z"/>`;
    // bakerste rekke (bunn på GROUND)
    s += has('houses') ? houses(14, GROUND) : ghost('houses', 18, GROUND - 120, 170, 112);
    s += has('circus') ? circusTent(442, GROUND) : ghost('circus', 450, GROUND - 150, 176, 142);
    s += has('square') ? festplass(205, GROUND) : ghost('square', 210, GROUND - 104, 220, 96);
    // fremre rekke (står på gresset, foran bakken)
    s += has('fountain') ? fountain(118, GROUND + 52) : ghost('fountain', 56, GROUND + 6, 120, 52);
    s += has('carousel') ? carousel(520, GROUND + 52) : ghost('carousel', 462, GROUND + 6, 120, 52);
    return s;
  }
  function houses(x, y) {
    const H = [[0, 86, '#f4a72c', '#b5562f'], [62, 108, '#3fa7f5', '#4a2f52'], [128, 80, '#1fc98e', '#b5562f']];
    return `<g class="houses">${H.map(([dx, h, wall, roof]) => {
      const X = x + dx, w = 54;
      return `<rect x="${X}" y="${y - h}" width="${w}" height="${h}" rx="3" fill="${wall}"/><path d="M${X - 6},${y - h + 2}L${X + w / 2},${y - h - 30}L${X + w + 6},${y - h + 2}Z" fill="${roof}" stroke="${roof}" stroke-width="4" stroke-linejoin="round"/>
        <rect x="${X + 8}" y="${y - h + 14}" width="14" height="14" rx="2" class="win"/><rect x="${X + 32}" y="${y - h + 14}" width="14" height="14" rx="2" class="win"/>
        <rect x="${X + 19}" y="${y - 30}" width="16" height="30" rx="3" fill="#4a2f52"/><circle cx="${X + 31}" cy="${y - 15}" r="1.6" fill="#f4c430"/>`;
    }).join('')}</g>`;
  }
  function festplass(x, y) {
    const flags = []; const n = 11;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), fx = x + 6 + k * 208, fy = y - 92 + Math.sin(Math.PI * k) * 18;
      flags.push(`<path class="flag" style="--i:${i}" d="M${f1(fx - 7)},${f1(fy)}L${f1(fx + 7)},${f1(fy)}L${f1(fx)},${f1(fy + 14)}Z" fill="${COLOR_HEX[i % 6]}"/>`);
    }
    return `<g class="festplass">
      <path d="M${x},${y - 6}V${y - 98}M${x + 220},${y - 6}V${y - 98}" stroke="#6b4226" stroke-width="5" stroke-linecap="round"/>
      <path d="M${x},${y - 94} Q${x + 110},${y - 54} ${x + 220},${y - 94}" fill="none" stroke="#4a2f52" stroke-width="1.6"/>
      ${flags.join('')}
      <rect x="${x + 64}" y="${y - 30}" width="92" height="26" rx="4" fill="#a86c3c"/><rect x="${x + 60}" y="${y - 36}" width="100" height="8" rx="3" fill="#c98b4b"/>
      <path d="M${x + 70},${y - 4}h80" stroke="#6b4226" stroke-width="3"/></g>`;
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
      <path d="M${x - 72},${y - 74} Q${x - 54},${y - 64} ${x - 36},${y - 74} Q${x - 18},${y - 64} ${x},${y - 74} Q${x + 18},${y - 64} ${x + 36},${y - 74} Q${x + 54},${y - 64} ${x + 72},${y - 74}Z" fill="#3fa7f5" stroke="#2a6fa8" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y - 114}" r="5" fill="#f4a72c"/></g>`;
  }

  // Spaserende figurer: kommer inn fra sidene, går dit de skal (ser dit de går), stopper, ser seg rundt, går videre.
  function townWalkers(scope, gEl, people, stage) {
    const total = people.reduce((a, b) => a + b, 0);
    if (!total) return;
    const rm = reduced();
    const n = clamp(Math.round(4 + Math.sqrt(total) * .7), 1, 16);
    // fordel på farger etter hvor mange som er reddet (minst én per farge som har noen)
    const colors = [];
    const has = people.map((p, i) => [p, i]).filter(([p]) => p > 0);
    for (const [, i] of has) colors.push(i);
    while (colors.length < n) {
      let best = -1, bi = 0;
      for (const [p, i] of has) { const want = p / total * n - colors.filter(c => c === i).length; if (want > best) { best = want; bi = i; } }
      colors.push(bi);
    }
    const hoods = S.unlockedHoods(data);
    const Y0 = GROUND + 62, Y1 = TH - 12;                    // fotlinje-område (foran fontene/karusell – ingen går på vannet)
    const scaleAt = y => .44 + (y - Y0) / (Y1 - Y0) * .24;
    let rs = 7;
    const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
    const walkers = colors.slice(0, n).map((color, i) => {
      const y = lerp(Y0, Y1, rnd());
      const fromLeft = rnd() < .5;
      const w = {
        color, seed: 100 + i * 13, hood: hoods[(i * 5 + color) % hoods.length] || 'bear',
        x: fromLeft ? -40 - rnd() * 60 : TW + 40 + rnd() * 60, y, dir: fromLeft ? 1 : -1,
        state: 'wait', until: (rm ? 0 : .3 + rnd() * 4 + i * .35), tx: 0, ty: y, dist: 0, speed: 0, turnT: -1, t0: 0, look: 0,
      };
      // omtrent halvparten er allerede i byen når du kommer, resten kommer gående inn fra sidene
      if (i % 2 === 0) { w.x = 50 + rnd() * (TW - 100); w.state = 'idle'; w.until = .4 + rnd() * 3; w.idleT = -rnd() * 3; w.look = rnd() < .5 ? -1 : 1; }
      if (rm) { w.x = 40 + rnd() * (TW - 80); w.state = 'idle'; w.until = 1e9; }
      return w;
    });
    const pickTarget = w => {
      const goOut = rnd() < .14;
      let tx = goOut ? (rnd() < .5 ? -70 : TW + 70) : 30 + rnd() * (TW - 60);
      if (!goOut && Math.abs(tx - w.x) < 90) tx = clamp(w.x + (rnd() < .5 ? -1 : 1) * (110 + rnd() * 120), 30, TW - 30);
      w.tx = tx; w.ty = clamp(w.y + (rnd() - .5) * 60, Y0, Y1);
      const ndir = Math.sign(tx - w.x) || 1;
      w.turnT = ndir !== w.dir || w.state === 'idle' ? .18 : 0;         // snu seg først
      w.dir = ndir; w.state = 'walk'; w.speed = 34 + rnd() * 14; w.t0 = -1; w.out = goOut;
    };
    let lastT = performance.now(), lastDraw = 0;
    anim(now => {
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      const t = now / 1000;
      for (const w of walkers) {
        if (w.state === 'wait') { w.until -= dt; if (w.until <= 0) { w.state = 'idle'; w.until = 0; pickTarget(w); w.turnT = 0; } continue; }
        if (w.state === 'idle') { w.until -= dt; if (w.turnT > 0) w.turnT -= dt; if (w.until <= 0) pickTarget(w); continue; }
        if (w.turnT > 0) { w.turnT -= dt; continue; }
        // går: myk start/stopp
        const dx = w.tx - w.x, remain = Math.abs(dx);
        const total = Math.abs(w.tx - (w.sx ?? (w.sx = w.x)));
        const ramp = Math.min(1, (total - remain + 8) / 26, (remain + 4) / 30);
        const v = w.speed * clamp(ramp, .25, 1);
        const step = Math.min(remain, v * dt);
        const s = scaleAt(w.y);
        w.x += Math.sign(dx) * step;
        w.y += (w.ty - w.y) * Math.min(1, step / Math.max(remain, 1));
        w.dist += step / s;                                     // gangfase i figur-enheter
        if (remain - step < .5) {
          w.sx = undefined;
          if (w.out) { // gikk ut av byen – kommer inn igjen fra andre siden senere
            w.state = 'wait'; w.until = 2 + rnd() * 5; w.x = w.x < 0 ? TW + 50 : -50; w.dir = w.x < 0 ? 1 : -1;
            w.y = lerp(Y0, Y1, rnd());
          } else { w.state = 'idle'; w.until = 1.6 + rnd() * 3.6; w.turnT = .18; w.idleT = t; w.look = rnd() < .5 ? -1 : 1; }
        }
      }
      if (now - lastDraw < 30) return; lastDraw = now;
      const vis = walkers.filter(w => w.state !== 'wait').sort((a, b) => a.y - b.y);
      let out = '';
      for (const w of vis) {
        const s = scaleAt(w.y);
        const lk = { hood: w.hood };
        let body;
        if (w.state === 'walk' && w.turnT <= 0) {
          body = figWalk(w.color, w.dist, w.dir, w.seed, lk, { face: 'smile', lean: 2 });
        } else if (w.state === 'walk') {
          // snur seg mot ny retning: kort forfra-ramme
          body = turnWrap(figFront(w.color, { lx: w.dir * 1.6, hx: 50 + w.dir * 1.4 }, w.seed, lk), 1 - w.turnT / .18);
        } else {
          const o = idlePose(w.color, w.seed, t);
          // ser seg rundt: venstre, så høyre
          const it = t - (w.idleT || 0);
          const lookK = Math.sin(clamp(it - .5, 0, 99) * 1.3) * w.look;
          if (o.lx == null || Math.abs(o.lx) < .1) { o.lx = lookK * 1.8; o.hx = 50 + lookK * 1.4; }
          const k = w.turnT > 0 ? 1 - w.turnT / .18 : 1;
          body = turnWrap(figFront(w.color, o, w.seed, lk), k);
        }
        out += `<g transform="translate(${f1(w.x - 50 * s)},${f1(w.y - 96 * s)}) scale(${f1(s * 1000) / 1000})">${body}</g>`;
      }
      gEl.innerHTML = out;
    }, scope);
  }

  // ═══════════════════════════════════════════ GARDEROBE ═══════════════════════════════════════════
  function wardrobe(opts = {}) {
    const st = S.starsTotal(data), unlocked = S.unlockedHoods(data);
    const HOODS = F.HOODS || [];
    const scope = mount('wardrobe', `${topbar('Garderobe', 'home', `<span class="pill">${starSvg(true, 'pill-star')}<b>${st}</b></span>`)}
      <div class="card wardrobe-stage"><svg class="wardrobe-figs" viewBox="0 -24 300 124" aria-hidden="true"></svg>
        <p class="wardrobe-name" aria-live="polite"></p></div>
      <ul class="hoods">${HOODS.map((h, i) => {
        const un = unlocked.includes(h.id);
        return `<li><button class="hood-card ${un ? '' : 'locked'} ${data.hood === h.id ? 'sel' : ''}" data-hood="${h.id}" ${un ? '' : 'aria-disabled="true"'}
          aria-pressed="${data.hood === h.id}" aria-label="${esc(h.name)}${un ? '' : `, låses opp ved ${h.unlockStars} stjerner`}">
          <svg viewBox="0 -24 100 124" aria-hidden="true">${F.fig(i % 6, { face: 'happy' }, 9 + i, { hood: h.id })}</svg>
          <span class="hood-name">${esc(h.name)}</span>
          <span class="hood-state">${un ? (data.hood === h.id ? 'Valgt' : 'Velg') : `${ICON.lock}${h.unlockStars}`}</span></button></li>`;
      }).join('')}</ul>`, opts);
    wireBack(scope, 'home');
    const nameEl = $(scope, '.wardrobe-name');
    const setName = () => { const h = HOODS.find(x => x.id === data.hood); nameEl.textContent = h ? `${h.name}hette` : ''; };
    setName();
    let showT = -10;
    for (const b of $$(scope, '.hood-card')) b.addEventListener('click', () => {
      const id = b.dataset.hood, h = HOODS.find(x => x.id === id);
      if (!unlocked.includes(id)) {
        toast(`${h.name} låses opp ved ${h.unlockStars} stjerner – du har ${st}.`);
        b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); snd('thud');
        return;
      }
      if (data.hood === id) return;
      data.hood = id; persist();
      for (const x of $$(scope, '.hood-card')) {
        const on = x.dataset.hood === id; x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on));
        if (!x.classList.contains('locked')) x.querySelector('.hood-state').textContent = on ? 'Valgt' : 'Velg';
      }
      setName(); showT = performance.now() / 1000; snd('clasp');
      try { deps.onLook?.(look()); } catch (e) {}
    });
    // tre figurer viser fram hetta: tomgang, og en liten snu-og-hopp når du bytter
    const svg = $(scope, '.wardrobe-figs');
    let last = 0;
    anim(now => {
      if (now - last < 30) return; last = now;
      const t = now / 1000, st2 = t - showT;
      let out = '';
      [2, 0, 3].forEach((color, i) => {
        const seed = 31 + i * 9, dl = i * .09, k = st2 - dl;
        let body, lift = 0;
        if (k >= 0 && k < .72) {
          // snur seg rundt: forfra → side (høyre) → forfra, med et lite hopp
          lift = Math.sin(Math.PI * seg(k, .05, .55)) * 9;
          if (k > .14 && k < .46) body = F.figSide(color, { face: 'happy', by: 0, NH: [60, 60], FH: [44, 60], shadow: false }, seed, look());
          else body = figFront(color, { face: 'open', LH: [30, 14], RH: [70, 14], by: lift > 1 ? -1 : 0, shadow: false }, seed);
        } else body = figFront(color, { ...idlePose(color, seed, t), shadow: false }, seed);
        const sh = 1 - lift / 40;
        out += `<g transform="translate(${i * 100},0)"><ellipse cx="50" cy="97.5" rx="${f1(17 * sh)}" ry="${f1(3.2 * sh)}" fill="#0004"/><g transform="translate(0,${f1(-lift)})">${body}</g></g>`;
      });
      svg.innerHTML = out;
    }, scope);
    return scope;
  }

  // ═══════════════════════════════════════════ offentlig ═══════════════════════════════════════════
  const ui = {
    home, map, intro, daily, town, wardrobe, play, game, updateHud, setBusy: b => setBusy(b), result, toast, look,
    speak: (state, res, o) => roundSpeech(state, res, o),
    reload() { data = S.load(); return data; },
    get data() { return data; },
    get current() { return cur?.name || null; },
    destroy() {
      if (cur) for (const f of cur.cleanups.splice(0)) try { f(); } catch (e) {}
      anims.clear(); if (raf) cancelAnimationFrame(raf); raf = 0;
      rootEl.removeEventListener('pointerdown', unlock); rootEl.removeEventListener('keydown', unlock);
      stage.remove(); toastEl.remove(); cur = null;
    },
  };
  return ui;
}

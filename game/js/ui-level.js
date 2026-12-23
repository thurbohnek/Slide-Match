// ui-level.js – the screens around a level: intro with its demos, HUD, result. Also what the town and the other screens share with them.
// Loaded by ui.js after the home screen (needPart). K: what ui.js shares; its variables that change are read as K.name.
import * as SC from './scenes.js';
import { warmLevel, loadLevelPacks } from './board.js';
import { spr, hasSpr, needPack } from './sprites.js';
import {
    ICON, esc, hash, FLAG_SVG, fmt, starSvg, clamp, reduced, smooth, seg, lerp, COLOR_HEX, f1, TAU_, lerpP, walkPose, NBSP, MONTH,
} from './ui.js';

const easeOut = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const easeIn = k => Math.pow(clamp(k, 0, 1), 2);
const easeInOut = k => { k = clamp(k, 0, 1); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const vibrate = p => { try { navigator.vibrate?.(p); } catch (e) {} };
const hoverish = () => { try { return matchMedia('(hover:hover) and (pointer:fine)').matches; } catch (e) { return false; } };

const COLOR_NAME = ['red', 'yellow', 'green', 'blue', 'purple', 'orange'];
export const COLOR_PL = ['reds', 'yellows', 'greens', 'blues', 'purples', 'oranges'];
export const SPECIAL_NAME = { bearer: 'Lifter', conductor: 'Conductor', acrobat: 'Acrobat', circus: 'Circus', postman: 'Postman' };
const SPECIAL_PL = { bearer: 'Lifters', conductor: 'Conductors', acrobat: 'Acrobats', circus: 'Circuses', postman: 'Postmen' };
export const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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
export async function copyText(text) {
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

// ─────────────────────────────────────────── createUI ───────────────────────────────────────────
// medalje (mestring): on = vunnet; cls 'new' animeres
export const medalSvg = (on, cls = '') => `<svg class="medal ${on ? 'on' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path class="m-rib" d="M7 1.5h4l2.2 7.2-3.4 1.6zM17 1.5h-4l-2.2 7.2 3.4 1.6z"/><circle class="m-disc" cx="12" cy="15" r="7.2"/><path class="m-star" d="M12 10.6l1.35 2.75 3.03.44-2.19 2.13.52 3.02L12 17.5l-2.71 1.44.52-3.02-2.19-2.13 3.03-.44z"/></svg>`;
// snøfnugg (vinterkapittelet på kartet)
export const FLAKE_PATH = 'M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.6 3.9L12 6.3l2.4-2.4M9.6 20.1L12 17.7l2.4 2.4M3.2 10.4l3.3.9-.9 3.3M20.8 13.6l-3.3-.9.9-3.3M4.2 15.5l3.2-.9.9 3.3M19.8 8.5l-3.2.9-.9-3.3';
export const aOrAn = w => (/^[aeiou]/i.test(String(w)) ? `an ${w}` : `a ${w}`);

export function create(K) {
  const {
    deps, S, fnS, data, LV, BKINDS, $$, go, BOOST, bcount, F, look, start, CHAPTERS, regionAt, winStreak, settings, mount, tourOK,
    REGION_COL, twistShort, souvSvg, sceneOf, isWinter, wireSettings, $, persist, anim, easeInOutWalk, idlePose, turnAng, snd,
    later, chColor, settingsToggles, wireSound, sheetCtl, openSheets, home, announce, rareById, pushBackStep, toast, A, PARTY_SVG,
    townInfo, today, openChests, LEVELS, tourLevelAt, itemsText, play, figWalk, figFront, RARES, myBirthday, albumKnown, albumCount,
    daily, tourJourney, town, map, wardrobe, album,
  } = K;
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
  const startSpecialFor = (n, level) => { try { return fnS('startSpecialFor') ? S.startSpecialFor(n, level) : null; } catch (e) { return null; } };
  const lvTitle = level => (level.encore ? `Encore · Level ${level.id}` : level.daily ? 'Daily Puzzle' : level.tour ? `Tour stop ${level.tour}` : `Level ${level.id}`);
  const DOCK_KINDS = BKINDS.filter(k => k !== 'round');          // «+1 Round» brukes bare når rundene er slutt (offerContinue)
  const topbar = (title, backTo = 'home', extra = '') => `<header class="topbar">
      <button class="icon-btn" data-back="${backTo}" aria-label="Back">${ICON.back}</button>
      <h2 class="topbar-title">${title}</h2>${extra || '<span class="topbar-gap"></span>'}</header>`;
  function wireBack(scope, fallback) {
    for (const b of $$(scope, '[data-back]')) b.addEventListener('click', () => go(b.dataset.back || fallback, { back: true }));
  }

  // ── figur-hjelpere ──
  const VB = '0 -14 100 114';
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
  const levelKeyOf = level => (level.tour ? `tour-${level.tour}` : level.daily ? `daily-${level.date || ''}` : level.id);
  function startWithBuddy(level, kind, pay, extra = null) {
    pendingBuddy = kind && pay && bcount(pay) > 0 ? { kind, booster: pay, levelKey: levelKeyOf(level) } : null;
    K.activeBuddy = pendingBuddy ? { key: pendingBuddy.levelKey, kind } : null;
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
    const scope = K.gameScope, lv = scope?.data?.level;
    try {
      const fn = deps.lines?.commentLine;
      if (typeof fn === 'function') { const t = fn(kind, lv, hash(seed | 0, 31)); if (t && typeof t === 'string') return t; }
    } catch (e) { /* lokale linjer under */ }
    const who = commentatorFor(lv);
    const own = CM_OWN[who]?.[kind] || [], arr = [...own, ...(CM_LINES[kind] || [])];
    return arr.length ? freshPick(arr, hash(seed | 0, 31)) : '';
  }
  function comment(text, mood = 'info', o = {}) {
    const scope = K.gameScope; if (!scope || K.cur !== scope) return false;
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
    const scope = K.gameScope; if (!scope) return;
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
    t.run = () => { d.fxTimers.delete(t); if (K.gameScope === scope) fn(); };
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
    K.gameScope = scope; K.gameState = state || null;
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
      if (e.key !== 'Escape' || K.gameScope !== scope || openSheets.length || e.defaultPrevented) return;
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
      const ab = !deps.buddyRetry && K.activeBuddy && K.activeBuddy.key === levelKeyOf(level) ? K.activeBuddy : null;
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
    scope.cleanups.push(() => { clearTimeout(scope.data.hintTimer); clearTimeout(scope.data.sumTimer); if (K.gameScope === scope) K.gameScope = null; });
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
      const onKey = e => { if (K.gameScope === scope && scope.data.skipFn && !openSheets.length && [' ', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); scope.data.skipFn(); } };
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
    const scope = K.gameScope; if (!scope) return false;
    const d = scope.data;
    if (d.infoOff) { const f = d.infoOff; d.infoOff = null; f(); }
    if (!tile || K.cur !== scope || openSheets.length || d.busy) return false;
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
    const scope = K.gameScope;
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
    if (opts.ms > 0) d.hintTimer = setTimeout(() => { if (d.hintToken === token && K.gameScope === scope) hint(null); }, opts.ms);
    return () => { if (d.hintToken === token && K.gameScope === scope) hint(null); };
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
    const scope = K.gameScope; if (!scope) return;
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
    const scope = K.gameScope; if (!scope) return;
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
    const scope = K.gameScope; if (!scope) return;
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
      if (K.gameScope !== scope) return;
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
    const scope = K.gameScope; if (!scope) return;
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
    d.sumTimer = setTimeout(() => { if (K.gameScope === scope) roundSummary(null); }, ms);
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
    const scope = K.gameScope; if (!scope || !state) return;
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
    const scope = K.gameScope; if (!scope) return null;
    const li = $(scope, `[data-goal="${i | 0}"]`);
    return li ? (li.querySelector('.gi') || li) : null;
  }
  function goalPulse(i) {
    const scope = K.gameScope; if (!scope || reduced()) return;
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
    const scope = K.gameScope; if (!scope || reduced() || !pts || !pts.length) return;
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
    const scope = K.gameScope; if (!scope) return;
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
    const scope = K.gameScope; if (!scope) return;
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
  function spendBooster(k) {
    const ok = S.useBooster ? S.useBooster(data, k) : false;
    if (ok) persist();
    paintBoosters();
    return ok;
  }
  function setBoosterActive(k, on) {
    const scope = K.gameScope; if (!scope) return;
    for (const b of $$(scope, '.booster')) b.classList.toggle('active', !!on && b.dataset.b === k);
    scope.el.classList.toggle('picking', !!on);
    if (k === 'hammer' && on) hint('Tap a figure to remove it', { kind: 'hammer', cancel: () => { try { deps.onBooster?.('hammer'); } catch (e) { console.error(e); } } });
    else if (scope.data.hintKind === 'hammer') hint(null);
    paintBoosters();
  }
  // hvilke hjelpemidler spilleren har, det naturligste først (extra: «+1 Round» først når det er en runde som skal betales)
  const ownedKinds = round => BKINDS.filter(k => bcount(k) > 0).sort((a, b) => (round ? (b === 'round') - (a === 'round') : (a === 'round') - (b === 'round')) || bcount(b) - bcount(a));
  // main spør først: kan (og bør) vi tilby en runde til?
  const canContinue = state => !state?.level?.daily && !K.gameScope?.data?.level?.daily && ownedKinds(true).length > 0 && continueReachable(state);
  // -> Promise<false | hjelpemiddel-slag>: «+1 Round» betaler; har man ingen, velger spilleren selv hvilket som betaler
  function offerContinue(state) {
    const scope = K.gameScope, own = ownedKinds(true); if (!scope || !own.length) return Promise.resolve(false);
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
    const scope = K.gameScope; if (!scope) return;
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
    const st = K.gameState, lvl = K.gameScope?.data?.level || null;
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
    const scope = K.gameScope;
    if (scope && K.cur === scope) {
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
    const openStory = (then = null) => { if (!sctl || K.cur !== scope) return false; storyShown = true; pendingGo = then; storyAt = performance.now(); sctl.open(); return true; };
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
      sctl = sheetCtl(scope, ss, { initial: '[data-act=town]', onClose: () => { const f = pendingGo; pendingGo = null; if (f) queueMicrotask(() => { if (K.cur === scope) f(); }); } });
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
      if (!capBox || !capTxt || !capGo || K.cur !== scope) return;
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
        if (K.cur !== scope || storyShown) return;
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
  // utseende for en fra byen: sjeldne figurer med sitt særpreg, ellers hetta de hadde (gamle kjente får variasjon)
  function folkLook(f, hoods, i = 0) {
    if (f.pip) return { hood: 'cat', pip: true, outfit: myBirthday() ? { eyes: 'sunglasses', head: 'partyhat' } : { eyes: 'sunglasses' } };   // B1: look.pip = stripete hette
    if (f.rare) { const r = rareById(f.rare); if (r) return myBirthday() ? rareLook(r, { outfit: { head: 'partyhat' } }) : rareLook(r); }
    const hs = hoods && hoods.length ? hoods : ['bear'];
    const hood = !f.old && f.hood && f.hood !== 'bear' ? f.hood : hs[(Math.abs(f.id | 0) * 5 + (f.color | 0) + i) % hs.length];
    return { hood, ...(f.birthday || myBirthday() ? { outfit: { head: 'partyhat' } } : {}) };
  }
  // pass8 C2: the running gags leave something behind in town once their punchline is out (level 48 won)
  const gagsDone = () => { try { const L = deps.lines, ids = LEVELS.filter(l => !l.tour && !l.daily).map(l => l.id | 0), best = Math.max(0, ...ids.filter(id => (data.levels?.[id]?.stars | 0) > 0)); return typeof L?.gagPayoffs === 'function' && (L.gagPayoffs(best, Math.max(48, ...ids)) || []).length > 0; } catch (e) { return false; } };
  const SOUVENIRS = () => (Array.isArray(LV.TOUR_SOUVENIRS) ? LV.TOUR_SOUVENIRS : []);

  // ═══════════════════════════════════════════ COMBO BOOK (pass 5 wave 2) ═══════════════════════════════════════════
  const COMBO_KEYS = () => (Array.isArray(S.COMBO_BOOK) && S.COMBO_BOOK.length ? S.COMBO_BOOK : Object.keys(deps.engine?.COMBOS || {}));
  const comboName = k => deps.engine?.COMBOS?.[k]?.name || k.split('+').map(x => SPECIAL_NAME[x] || x).join(' + ');
  const comboSeen = k => Math.max(0, data.combosSeen?.[k] | 0);
  const combosCount = () => { try { return fnS('combosSeenCount') ? S.combosSeenCount(data) | 0 : COMBO_KEYS().filter(k => comboSeen(k) > 0).length; } catch (e) { return 0; } };
  // pass8 C2: the rehearsal stage (B2) – shown once a special figure has been met
  const canRehearse = () => { try { return typeof deps.startRehearsal === 'function' && (typeof deps.rehearsalKinds !== 'function' || deps.rehearsalKinds().length > 0); } catch (e) { return false; } };
  const rehearse = () => { try { if (deps.startRehearsal() !== false) return; } catch (e) { console.error(e); } toast('The stage is closed right now.'); };
  // pass7 C2: '2026-11-02' → '2 Nov' (i år) / '2 Nov 2025'
  const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const shortDate = ds => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ds || '')); if (!m) return String(ds || ''); const y = +m[1], mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12) return String(ds); return `${d} ${MON3[mo - 1]}${String(today()).slice(0, 4) === m[1] ? '' : ` ${y}`}`; };
  const REGIONS = () => (Array.isArray(LV.TOUR_REGIONS) ? LV.TOUR_REGIONS : []);
  const souvOf = id => SOUVENIRS().find(s => s.id === id) || null;
  const twistLine = R => (R?.twistText ? R.twistText : 'No twist here – just sea breeze and friendly stops.');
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

  // ═══════════════════════════════════════════ ALBUM ═══════════════════════════════════════════
  // «Folk in town»: de 12 sjeldne figurene. Kjente tegnes med sitt særpreg (look.rare fra figures.js), ukjente som
  // silhuett med et hint om hvor de dukker opp. Øverst står den valgte venner og vinker.
  const rareLook = (r, extra = {}) => ({ hood: r?.hood || 'bear', rare: r?.look || r?.id, rareId: r?.id, ...extra });
  function rareFig(r, pose = {}, seed = 7) {
    if (!r) return '';
    const ci = Number.isFinite(+r.color) && r.color >= 0 ? (r.color | 0) % 6 : nameHash(r.id) % 6;
    return F.fig(ci, { face: 'happy', ...pose }, seed, rareLook(r));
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
      if (!lines.length || state?.level?.tutorial || K.gameScope?.data?.level?.tutorial) return lines;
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
      const sn = K.gameState && recorded.get(K.gameState);
      if (sn) { const seen = gameFriends.get(K.gameState) || new Set(); if (seen.has(id) || !sn.newFriends.includes(id)) return false; seen.add(id); gameFriends.set(K.gameState, seen); return true; }
    }
    if (!id || albumCount(id) > 0) return false;
    try {
      if (fnS('addRares')) S.addRares(data, [id]);
      else { data.album = data.album || {}; data.album[id] = (data.album[id] | 0) + 1; }
      persist();
    } catch (e) { console.error(e); return false; }
    if (K.gameState) { const set = gameFriends.get(K.gameState) || new Set(); set.add(id); gameFriends.set(K.gameState, set); }
    return true;
  }

  // ═══════════════════════════════════════════ offentlig ═══════════════════════════════════════════
  function folkLookByName(name) { const k = folkKey(name); return k ? { key: k, color: FOLK_LOOK[k].color, hood: FOLK_LOOK[k].hood, outfit: { ...FOLK_LOOK[k].outfit } } : null; }

  return {
    loadLevelPacks,
    hint, intro, game, updateHud, setBusy, record, result, canContinue, inspect, speak, isNewFriend, birthday, folkSvg, folkLook, folkLookByName,
    spendBooster, setBoosterActive, offerContinue, showSkip, rescueFly, takeBuddy, roundSummary, hintButton, setHints, goalTarget,
    goalPulse, comment, commentLine, quip, continueReachable, commentatorFor, nameHash, gagsDone, whoFace, storyOf, chapterDone,
    topbar, storyHtml, combosCount, canRehearse, SOUVENIRS, wireBack, rehearse, snowmanArt, shortDate, rareFig, longDate, comboSeen,
    COMBO_KEYS, comboName, OUTFITS, unlockedOutfits, REGIONS, regionArt, twistLine, medalsTotal, joinAnd, rareLook,
  };
}

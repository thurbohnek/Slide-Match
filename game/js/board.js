// board.js – brettet i DOM: kontinuerlig magnetisk dra, treffvisning og avspilling av motorens hendelser.
//
// export function createBoard(rootEl, {onShift, onChange, onEvent?, fx?, audio?, look?})
//   .setState(state, opts?)          tegn alt umiddelbart (opts.animate: la brikkene gli til nye plasser)
//   .setLook(look)                   {hood, outfit, colorblind} (figures.js tegner antrekk og fargeblind-symboler)
//   .setFast(on)                     «Fast playback»: all avspilling ×1,6 (også opts.fast)
//  Sjeldne figurer (tile.rare): små gullglimt rundt hodet; reddes de, vinker de før de hopper ut, og hendelsen
//   {type:'rare'} viser et navneskilt (opts.rareInfo(id, ev) -> {name, isNew}; isNew: «New friend!») + audio.friend().
//   .setInputEnabled(bool)
//   .playEvents(events, {fx, audio}) async – spiller av resolveRound-hendelser; resolve når ferdig
//   .destroy()
//  Ekstra (valgfritt): .el (elementet effektene bør legges på: createFx(board.el)), .attach({fx,audio}),
//   .undo() (angre med animasjon + onChange), .cellCenter(r,c) -> {x,y} px i board.el, .busy
//   .pickTile() -> Promise<{r,c}|null>  (hammer: neste trykk på brettet velger en rute; .cancelPick() avbryter)
//   .skip()     hopp over resten av avspillingen (Festparaden): brettet settes rett til motorens tilstand
//   .setBirthday({id, name}|null)  bursdagsfigur: festhatt + liten ballong; reddes den: «Happy birthday, <name>!»,
//               alle jubler, en liten sang, og opts.onBirthday({id, name}) kalles (main -> ui.birthday)
//   Kjæledyr (pets.js): opts.petFor(tileId) -> {kind, name}|null; av og til et besøk langs nederkanten. .pets = testhjelp
// Nye hendelser (se SPEC): combo (superkombo), finale/finaleStep/finaleEnd (Festparade), hammer, shuffle.
//
// Skyv: brettet kaller selv engine.applyShift(state,…) når en rad/kolonne slippes på en ny plass, og deretter
//   onShift({axis, idx, steps, state}) og onChange(state). (Hvis onShift selv også kaller applyShift, oppdages det og
//   rettes, så skyvet aldri telles to ganger. Returnerer onShift false, angres skyvet.)
// Hendelser: onEvent(ev) kalles idet hver hendelse spilles av (f.eks. for å oppdatere poeng i HUD), og rootEl får
//   en CustomEvent 'board:event' med detail = ev.
// All tid i avspillingen går på brettets egen klokke, som følger fx.timeScale() (sakte film) – så figurer,
//   partikler og tekst sakker ned sammen. Dra bruker alltid sanntid.

import { canShift, shiftPreview, applyShift, undo as engineUndo, analyze, peekIncoming } from './engine.js';
import * as ENG from './engine.js';                       // valgfrie API-er (dragPreview) – sjekkes før bruk
import { hasSpr, spr, sprSvg, sprRaw, onPacks, loadPacks } from './sprites.js';
import { COLS, tileSvg, poses as figPoses, DECO, propSvg, umbrellaArt, rareKey } from './figures.js';
import { createLife, IDLE_NAMES } from './life.js';
import { createPets } from './pets.js';
import * as TC from './tilecanvas.js';                     // figurene males på canvas (samme tegninger som figures.js gir)
import * as STG from './stage.js';                        // brettet som rendret materiale (gulv, ramme, dører, snø, kritt)

// ───────────────────────── konstanter og hjelpere ─────────────────────────
// snøkanten på rammen: tuer øverst, dryppende underkant med en blå skyggekant
function snowCap(c, sh) {
  const p = 'M1,13Q-1,6 6,7Q12,-1 21,5Q30,-1 39,7Q49,-1 58,5Q68,1 77,8Q87,-1 97,5Q108,1 116,8Q126,-1 135,5Q145,1 153,8Q163,-1 172,5Q183,0 191,7Q201,6 199,13Q198,17 194,14Q188,11 185,15Q183,20 180,15Q174,10 166,13Q162,18 158,13Q148,10 141,14Q139,21 135,14Q124,10 113,13Q109,17 106,13Q96,10 88,14Q85,20 81,14Q72,10 62,13Q59,18 55,13Q45,10 37,14Q34,21 30,14Q22,10 14,14Q10,18 7,14Q3,12 1,13Z';
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 23" preserveAspectRatio="none"><path d="${p}" fill="${sh}" transform="translate(0,2)"/><path d="${p}" fill="${c}"/></svg>`)}")`;
}
const STYLE_ID = 'sb-style-v1';
const HONEY = '#f4a72c';
const NAMES = { bearer: 'Lifter', conductor: 'Conductor', acrobat: 'Acrobat', circus: 'Circus', postman: 'Postman' };
const fmtN = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const escapeHtml = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const QUIPS = [
  ['Woo-hoo!', 'That’s how it’s done!', 'Yes, please!'],
  ['Yippee!', 'Hooray!', 'Again, again!'],
  ['Nice.', 'Fine by me.', 'Nice and calm.'],
  ['See that?', 'What just happened?', 'Look there!'],
  ['Dreamy…', 'So pretty…', 'Ooh…'],
  ['Easy match.', 'Neat, huh?', 'No problem.'],
];
const STEP_MS = 150;          // ett påfyllsteg (som prototypen)
const WALK_HOLD = 200;        // ms uten bevegelse før figurene i raden stopper og snur seg forfra
const NEAR = 0.08;
const TEMPO_STEP = 0.16, TEMPO_MAX = 1.8;   // kaskade 4: ×1.16, 5: ×1.32 … maks ×1.8
const TAU = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = v => clamp(v, 0, 1);
const lerp = (a, b, k) => a + (b - a) * k;
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const outQ = k => 1 - (1 - k) * (1 - k);
const outC = k => 1 - Math.pow(1 - k, 3);
const inQ = k => k * k;
const inC = k => k * k * k;
const backOut = (k, s = 1.7) => { k = clamp01(k) - 1; return 1 + (s + 1) * k * k * k + s * k * k; };
// C1-glatte ease-varianter for påfyll: bare start-myk, bare slutt-myk, begge
const easeStart = k => 2 * k * k - k * k * k;           // f'(0)=0, f'(1)=1
const easeEnd = k => k + k * k - k * k * k;             // f'(0)=1, f'(1)=0
const mod = (a, n) => ((a % n) + n) % n;
function bezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = a => 3 * a;
  const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const s = slope(t, x1, x2); if (Math.abs(s) < 1e-6) break; t -= (calc(t, x1, x2) - x) / s; }
    return calc(clamp01(t), y1, y2);
  };
}
const snapEase = bezier(0.3, 1.5, 0.5, 1);              // prototypens lille fjæring
const copyTile = t => (t ? { ...t } : null);
const copyGrid = g => g.map(row => row.map(copyTile));
// sklir ned i tau: tauet henger langs høyre side av figuren (ikke foran ansiktet), hendene griper det
const ROPE_POSE = { RH: [70, 22], LH: [68, 38], LF: [46, 96], RF: [52, 94], face: 'happy', ly: 1.6, lx: .8, shadow: false, lean: 3 };
const ROPE_X = .73, ROPE_HAND = .39;     // tauets x i ruta og nederste hånds høyde (ruteenheter)
const DEF_LH = by => [37, 74 + by], DEF_RH = by => [63, 74 + by];

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}

// ── CSS-nøkkelbilder for pynt som før ble tegnet på nytt hver frame (nå på kompositoren) ──
// z z z: samme kurve som figures.zzz (fødes ved hodet, vokser, driver opp til høyre og blekner). Perioden 1/0.42 s.
function zKeyframes() {
  let s = '@keyframes sb-z{';
  for (let i = 0; i <= 20; i++) {
    const k = i / 20, e = smooth(k);
    const x = e * 13 + Math.sin(k * TAU * .8) * 1.8, y = -e * 24, sz = 3 + e * 3.8;
    const op = Math.min(1, k / .18) * (1 - smooth((k - .6) / .4));
    // elementet er 10 % av ruta (z-en fyller 6,8 av 10): forskyvning i egne prosent = enheter / 10 * 100
    s += `${(k * 100).toFixed(1)}%{transform:translate(-50%,-50%) translate(${(x * 10).toFixed(1)}%,${(y * 10).toFixed(1)}%) scale(${(sz / 6.8).toFixed(3)});opacity:${op.toFixed(3)}}`;
  }
  return s + '}';
}
// glimt (sirkus): k = sin(fase), synlig når k > .15
function twKeyframes() {
  let s = '@keyframes sb-tw{';
  for (let i = 0; i <= 24; i++) {
    const p = i / 24, k = Math.sin(p * TAU), w = smooth((k - .15) / .3);     // tones mykt inn (ingen popp)
    s += `${(p * 100).toFixed(2)}%{transform:translate(-50%,-50%) scale(${(Math.max(.3, (2.4 + Math.max(0, k) * 3.6) / 6) * (.4 + .6 * w)).toFixed(3)});opacity:${(w * (.25 + .75 * Math.max(0, k))).toFixed(3)}}`;
  }
  return s + '}';
}
const BK_GROUPS = 12;
function blinkCss() {
  const a = [];
  // én klasse på figurene som blunker (ikke et attributt på hele laget: det tvang stilen for alle øyne å regnes om)
  return '.sb-tile.sb-bl .ey{transform:scaleY(.14)}';
}
// stemningslag: tre myke lys, sju støvkorn, tolv snøfnugg. Nøkkelbildene skrives ut med faste tall per element
// (ingen var() i nøkkelbildene), så de går på kompositoren og ikke koster stilberegning hvert bilde.
const AMB_B = [['#f4a72c', '-20%', '-25%', '25%', '5%', 46, 0], ['#a46cf0', '45%', '40%', '0%', '55%', 58, -20], ['#3fa7f5', '50%', '-20%', '10%', '20%', 71, -35]];
const AMB_I = [[8, 17, -6, 300, .35], [23, 23, -14, -250, .28], [41, 19, -3, 220, .32], [58, 26, -19, -300, .25], [72, 21, -9, 260, .3], [88, 24, -16, -220, .28], [33, 29, -24, 240, .22]];
const AMB_S = [[4, 13, -2, 140, .55, 1], [13, 17, -9, -180, .4, .7], [21, 14, -5, 160, .6, 1.2], [30, 19, -13, -120, .35, .8], [38, 15, -1, 200, .5, 1], [47, 18, -11, -160, .45, .7],
  [55, 13, -6, 120, .6, 1.3], [63, 16, -15, -200, .4, .9], [71, 14, -3, 170, .55, 1.1], [79, 18, -8, -140, .35, .7], [87, 15, -12, 150, .5, 1], [95, 17, -4, -170, .45, .8]];
function ambKeyframes() {
  let s = '';
  AMB_B.forEach(([, x0, y0, x1, y1], i) => { s += `@keyframes sb-drift${i}{from{transform:translate(${x0},${y0}) scale(1)}to{transform:translate(${x1},${y1}) scale(1.12)}}`; });
  AMB_I.forEach(([, , , sx, o], i) => { s += `@keyframes sb-mote${i}{0%{transform:translate(0,0);opacity:0}15%{opacity:${o}}50%{transform:translate(${sx}%,-4150%)}85%{opacity:${o}}100%{transform:translate(0,-8300%);opacity:0}}`; });
  AMB_S.forEach(([, , , sx, , k], i) => { s += `@keyframes sb-flake${i}{0%{transform:translate(0,0) scale(${k})}25%{transform:translate(${sx}%,1550%) scale(${k})}50%{transform:translate(0,3100%) scale(${k})}75%{transform:translate(${-sx}%,4650%) scale(${k})}100%{transform:translate(0,6200%) scale(${k})}}`; });
  return s;
}
const RARE_GLIT = [[18, 6], [76, 18], [80, 52]];
const BDAY_GLIT = [[20, 12], [82, 30], [16, 48]];
const GLIT = [[-27, -14], [26, -22], [29, 14], [-30, 20], [0, -38]];

const CSS = `
.sb-wrap{position:relative;isolation:isolate;width:100%;max-width:560px;margin:0 auto;container-type:inline-size;--sb-n:7}
.sb-board{position:relative;width:100%;aspect-ratio:1;overflow:hidden;border-radius:10px;background:var(--well,#2b1b31);
  touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;cursor:grab;-webkit-tap-highlight-color:transparent;
  font-family:inherit}
.sb-board.sb-still .sb-hw{animation:none!important}
/* dra-regler peker bare på elementene de gjelder (ingen «.sb-dragging …*»): ellers regnes hele brettets stil om ved start og slutt */
.sb-amb.sb-p>*,.sb-tile.sb-dr .sb-df *{animation-play-state:paused!important}
.sb-board.sb-busy{cursor:default}.sb-board.sb-dragging{cursor:grabbing}.sb-board.sb-off{cursor:default}
/* markøren arves: lagene (alle uten pekerhendelser) får sin egen, så bytte grab/grabbing ikke regner om stilen til tusenvis av figurdeler */
.sb-stage>*{cursor:default}
.sb-stage{position:absolute;inset:0;transform-origin:50% 50%}
.sb-bg,.sb-hints,.sb-ropes,.sb-glowl,.sb-tiles,.sb-marks{position:absolute;inset:0;pointer-events:none}
.sb-glowl{z-index:1}
.sb-glow{position:absolute;border-radius:50%;will-change:transform,opacity;opacity:0}
.sb-board.sb-pick{cursor:crosshair}
.sb-pickhl{position:absolute;left:0;top:0;border-radius:12px;box-shadow:inset 0 0 0 3px ${HONEY};background:#f4a72c22;opacity:0;transition:opacity .12s;pointer-events:none;z-index:2}
.sb-board.sb-pick .sb-pickhl{opacity:1}
.sb-hammer{position:absolute;pointer-events:none;z-index:600;transform-origin:85% 85%;animation:sb-swing .34s cubic-bezier(.5,0,.75,0) both}
.sb-hammer.sb-out{transition:opacity .25s;opacity:0}
@keyframes sb-swing{0%{transform:rotate(-40deg) translate(-4%,-6%);opacity:0}25%{transform:rotate(-95deg) translate(-10%,-14%);opacity:1}88%{transform:rotate(10deg)}100%{transform:rotate(4deg)}}
.sb-hammer{animation-duration:.42s!important;animation-timing-function:cubic-bezier(.55,0,.8,.2)!important}
.sb-bonk{position:absolute;pointer-events:none;z-index:601;transform:translate(-50%,-50%);font-weight:900;color:#fff6c2;-webkit-text-stroke:2px #2a1700;paint-order:stroke;
  font-size:clamp(14px,calc(100cqw / var(--sb-n) * .34),24px);letter-spacing:.02em;animation:sb-bonk .62s cubic-bezier(.2,1.6,.4,1) both}
@keyframes sb-bonk{0%{transform:translate(-50%,-30%) scale(.2) rotate(-12deg);opacity:0}30%{transform:translate(-50%,-70%) scale(1.15) rotate(-6deg);opacity:1}75%{opacity:1}100%{transform:translate(-50%,-110%) scale(1) rotate(-4deg);opacity:0}}
.sb-dent{position:absolute;pointer-events:none;z-index:1;transform:translate(-50%,-50%);border-radius:50%;border:3px solid #fff6c2;opacity:0;animation:sb-dent .5s ease-out both}
@keyframes sb-dent{0%{width:10%;height:4%;opacity:.9}100%{width:26%;height:9%;opacity:0}}
.sb-bg svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-hl{position:absolute;left:0;top:0;background:#ffffff1a;border-radius:6px;opacity:0;transition:opacity .15s,background-color .2s;pointer-events:none}
.sb-hl.sb-lock{background:#ff6b6b38}
.sb-hints{transition:opacity .14s}
.sb-hints.sb-hide{opacity:0}
/* treffet: svakt fyll som puster, og en skarp kant rundt hele gruppen (følger unionen, også L- og T-former) */
.sb-halo{position:absolute;inset:0;opacity:.2;animation:sb-glow 1s ease-in-out infinite alternate}
@keyframes sb-glow{to{opacity:.34}}
.sb-halo>svg,.sb-hrim{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible}
.sb-hrim path{fill:none;stroke-width:2px;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.sb-marks{z-index:500;transition:opacity .14s}
.sb-marks.sb-hide{opacity:0}
.sb-heat{position:absolute;inset:0;opacity:0;transition:opacity .35s ease-out;background:radial-gradient(circle at 50% 50%,#ffb84d00 48%,#ffb84d66 82%,#ffd36ecc 105%)}
.sb-hints.sb-hit .sb-halo{animation:sb-hit .42s ease-out both}
@keyframes sb-hit{0%{opacity:.34}18%{opacity:.95}100%{opacity:.3}}
.sb-link{position:absolute;transform:translate(-50%,-50%);background:${HONEY};color:#2a1700;font-weight:800;
  font-size:clamp(11px,calc(100cqw / var(--sb-n) * .27),16px);line-height:1;padding:.32em .55em;border-radius:99px;box-shadow:0 2px 0 #0006;white-space:nowrap}
.sb-spark{position:absolute;width:calc(100cqw / var(--sb-n) * .32);height:calc(100cqw / var(--sb-n) * .32);transform:translate(-50%,-50%)}
.sb-marks.sb-play .sb-link{animation:sb-pop .42s cubic-bezier(.3,1.6,.5,1) both}
.sb-marks.sb-play .sb-spark{animation:sb-spin .6s ease-out both}
@keyframes sb-pop{from{transform:translate(-50%,-50%) scale(.2)}to{transform:translate(-50%,-50%) scale(1.12)}}
@keyframes sb-spin{from{transform:translate(-50%,-50%) scale(.3) rotate(-60deg)}to{transform:translate(-50%,-50%) scale(1.15) rotate(0)}}
.sb-tile{position:absolute;left:0;top:0;pointer-events:none;will-change:transform}
/* pass 7: en figurs poseskifte skal ikke ugyldiggjøre layout/stil utenfor ruta (ingen paint-containment: hatter,
   ballonger og navneskilt stikker utenfor ruta). Brettet klipper uansett (overflow:hidden) – paint-containment er trygt */
.sb-tile{contain:layout style}
.sb-board{contain:layout paint}
/* pass 9: ører og hatter i øverste rad får stikke 8 px ut over rammen (eldre nettlesere klipper ved kanten som før) */
@supports (overflow-clip-margin:8px){.sb-board{overflow:clip;overflow-clip-margin:8px}.sb-stage,.sb-bg,.sb-amb{border-radius:inherit}.sb-bg{overflow:hidden}}
.sb-banner,.sb-casc{contain:layout style}
.sb-tile.sb-ease{transition:transform 85ms linear}.sb-tile.sb-soft{transition:transform 1.1s ease-in-out}
.sb-tile canvas{position:absolute;display:block}
.sb-tile .sb-lsvg{position:absolute;inset:0;display:block;width:100%;height:100%;overflow:visible}
.sb-tile svg{overflow:visible}
/* pust: bare overkroppen (hi-laget) løftes og utvides litt rundt hofta – på kompositoren, ingen ny SVG.
   Animasjonen ligger på en <div> rundt svg-en: Chrome kjører aldri animasjoner på SVG-elementer på kompositoren
   (25 pustende svg-er kostet ~20 % CPU i tomgang på en svak telefon) */
.sb-hw{position:absolute;inset:0;transform-origin:50% 72%;pointer-events:none}
.sb-br>.sb-hw{animation:sb-breath 3.6s ease-in-out infinite alternate}
.sb-br.sb-deep>.sb-hw{animation-name:sb-breath2}
/* blunk: åpne øyne (figures: <g class=ey>) lukkes et øyeblikk. Figurene er delt i blunkegrupper; ett attributt på
   figurlaget lukker øynene til én gruppe (spredt over brettet) – ingen ny tegning og ingen animasjon som går hele tiden */
.sb-hw .ey{transform-box:fill-box;transform-origin:50% 55%}
${blinkCss()}
@keyframes sb-breath{from{transform:none}to{transform:scale(1.012,1.027)}}
@keyframes sb-breath2{from{transform:none}to{transform:scale(1.022,1.05)}}
.sb-db,.sb-df{position:absolute;inset:0;pointer-events:none}
.sb-db:empty,.sb-df:empty{display:none}
.sb-tile>.sb-pr{z-index:1}
.sb-df svg,.sb-db svg,.sb-cl i{display:block;width:100%;height:100%}
.sb-z{position:absolute;width:15%;height:15%;left:calc(var(--zx) * 1%);top:calc(var(--zy) * 1%);opacity:0;animation:sb-z 2.381s linear infinite}
${zKeyframes()}
.sb-cl{position:absolute;left:57%;top:-2%;width:38%;height:23%;filter:drop-shadow(0 1px 1px #0008);animation:sb-clx 3.49s ease-in-out infinite alternate}
.sb-cl>i{position:absolute;inset:0;animation:sb-cly 2.42s ease-in-out infinite alternate}
.sb-rain{position:absolute;left:0;top:100%;width:100%;height:61.5%;opacity:0;animation:sb-rain 1.857s linear infinite}
@keyframes sb-clx{from{transform:translateX(-7.3%)}to{transform:translateX(7.3%)}}
@keyframes sb-cly{from{transform:translateY(-6.2%)}to{transform:translateY(6.2%)}}
@keyframes sb-rain{0%{opacity:0;transform:translateY(-20%)}8%{opacity:1}34%{opacity:1;transform:translateY(25%)}44%{opacity:0;transform:translateY(40%)}100%{opacity:0;transform:translateY(40%)}}
.sb-tw{position:absolute;width:12%;height:12%;left:calc(var(--x) * 1%);top:calc(var(--y) * 1%);opacity:0;animation:sb-tw 2.027s linear infinite}
${twKeyframes()}
.sb-tw.sb-rt{width:10%;height:10%;animation-duration:3.4s}
.sb-spg{position:absolute;inset:-6%;pointer-events:none;--c:#f4a72c;animation:sb-spg 2.6s ease-in-out infinite alternate}
.sb-spg::before{content:'';position:absolute;left:12%;right:12%;top:58%;bottom:2%;border-radius:50%;background:radial-gradient(closest-side,var(--c) 0%,color-mix(in srgb,var(--c) 45%,transparent) 55%,transparent 100%);opacity:.75}
.sb-spg::after{content:'';position:absolute;border-radius:99px;opacity:.38}
.sb-spg.sb-k-bearer{--c:#f4a72c}.sb-spg.sb-k-bearer::after{left:40%;right:40%;top:-8%;bottom:-8%;background:linear-gradient(transparent,var(--c) 30%,var(--c) 70%,transparent)}
.sb-spg.sb-k-acrobat{--c:#ff6fae}.sb-spg.sb-k-acrobat::after{top:52%;bottom:30%;left:-8%;right:-8%;background:linear-gradient(90deg,transparent,var(--c) 30%,var(--c) 70%,transparent)}
.sb-spg.sb-k-conductor{--c:#a77bff}.sb-spg.sb-k-conductor::after{inset:4%;border-radius:50%;background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--c) 70%,transparent) 0 10deg,transparent 10deg 30deg);-webkit-mask:radial-gradient(closest-side,transparent 45%,#000 60%,transparent 100%);mask:radial-gradient(closest-side,transparent 45%,#000 60%,transparent 100%)}
.sb-spg.sb-k-guard{--c:#ffd23f;inset:0}.sb-spg.sb-k-guard::before{left:8%;right:8%;top:80%;bottom:0;background:none;border-radius:50%;box-shadow:0 0 0 2.5px #ffd23f,0 0 8px 1px #ffd23faa;opacity:.95}
.sb-spg.sb-k-postman{--c:#e2412f}.sb-spg.sb-k-postman::after{inset:10%;border-radius:50%;box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 60%,transparent),0 0 10px 1px var(--c)}
/* pass 7: Pip «↔ next» (hvor han hopper ved rundeslutt), regnbuerad (lucky board), forvarsel: nesten-kjede og levering */
.sb-pipl{position:absolute;inset:0;pointer-events:none;z-index:505;transition:opacity .2s}
.sb-pipl.sb-hide,.sb-busy .sb-pipl{opacity:0}
.sb-pipm{position:absolute;transform:translate(-50%,-50%);font:800 clamp(10px,calc(100cqw / var(--sb-n) * .2),13px)/1 "Baloo 2",system-ui,sans-serif;color:#fff;background:linear-gradient(#43355f,#2b2340);
  padding:.18em .42em .22em;border-radius:99px;box-shadow:0 0 0 1.5px #fffaf0,0 2px 0 #0006;white-space:nowrap;text-shadow:0 1px 0 #000a;animation:sb-pipb 1.6s ease-in-out infinite}
.sb-rest .sb-pipm{animation:none}
@keyframes sb-pipb{50%{transform:translate(-50%,-50%) scale(1.1)}}
.sb-luckl{position:absolute;inset:0;pointer-events:none;z-index:1;transition:opacity .8s}
.sb-luckl.sb-off{opacity:0}
.sb-rbw{position:absolute;left:0;width:100%;border-radius:12px;opacity:.5;background:linear-gradient(90deg,#ff6f91,#ffb347,#ffe66d,#7ee081,#6ec6ff,#b48cff);filter:blur(2px)}
.sb-fnl{position:absolute;border:2px dashed #fffaf0;border-radius:10px;opacity:.75;box-sizing:border-box}
.sb-fnt{position:absolute;transform:translate(-50%,-50%);font-weight:800;font-size:clamp(9px,calc(100cqw / var(--sb-n) * .19),13px);line-height:1;white-space:nowrap;color:#2a1700;background:#fffaf0;opacity:.9;
  padding:.2em .45em .24em;border-radius:99px;box-shadow:0 2px 0 #0005}
.sb-fdl{position:absolute;border:2.5px dashed #e2412f;border-radius:12px;box-sizing:border-box;background:color-mix(in srgb,#e2412f 14%,transparent)}
.sb-fdl i{position:absolute;left:50%;top:50%;width:calc(100cqw / var(--sb-n) * .42);transform:translate(-50%,-50%)}
.sb-fdl i svg{display:block;width:100%;filter:drop-shadow(0 2px 2px #0007)}
.sb-spg.sb-k-circus{--c:#3fc4e8}.sb-spg.sb-k-circus::after{inset:10%;border-radius:50%;box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 70%,transparent),0 0 12px 2px var(--c)}
@keyframes sb-spg{from{opacity:.65}to{opacity:1}}
.sb-ring{position:absolute;width:46%;height:46%;left:calc(var(--x) * 1% - 23%);top:calc(var(--y) * 1% - 23%);animation:sb-spin 14.4s linear infinite}
@keyframes sb-spin{to{transform:rotate(-360deg)}}
/* stemning: myke lys og noen få støvkorn som driver sakte bak figurene */
.sb-amb{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:0}
.sb-amb b{position:absolute;width:75%;height:75%;border-radius:50%;opacity:.11;will-change:transform}
.sb-amb i{position:absolute;bottom:-2%;width:1.2%;height:1.2%;border-radius:50%;background:radial-gradient(circle,#fff6d8 0%,#ffe9b066 45%,#ffe9b000 70%);opacity:0}
.sb-amb s{position:absolute;top:-2%;width:1.7%;height:1.7%;border-radius:50%;background:radial-gradient(circle,#fff 0%,#ffffffd0 38%,#fff0 70%);will-change:transform;display:none}
.sb-amb.sb-winter s{display:block}.sb-amb.sb-winter i{display:none}
${ambKeyframes()}
.sb-rope{position:absolute;top:0;border-radius:99px;background:var(--sb-rope,repeating-linear-gradient(160deg,#d7a565 0 3px,#9a6a37 3px 6px)) 50% 100%/100% auto;
  box-shadow:1px 0 0 #00000040;display:none}
/* pause: alt som går på kompositoren står stille der det er, og fortsetter derfra */
.sb-board.sb-paused,.sb-board.sb-paused *{animation-play-state:paused!important}
.sb-stage{transition:opacity .2s ease-out}
.sb-stage.sb-dip{opacity:0;transition:opacity .12s ease-in}
/* kjede-forhåndsvisning: bånd rundt hele kjeden (bak figurene) og et merke «Chain ×N» */
.sb-chainl{position:absolute;inset:0;pointer-events:none;z-index:2}
.sb-chain{position:absolute;border-radius:calc(100cqw / var(--sb-n) * .3);box-shadow:0 0 0 3px ${HONEY},0 0 18px 4px #f4a72c88,inset 0 0 22px #f4a72c55;
  background:#f4a72c1c;opacity:0;transform:scale(.97);transition:opacity .18s ease-out,transform .22s cubic-bezier(.2,.8,.3,1)}
.sb-chain.sb-on{opacity:var(--o,1);transform:none}
.sb-cbadge{position:absolute;z-index:510;transform:translate(-50%,-50%) scale(.8);opacity:0;pointer-events:none;white-space:nowrap;
  background:${HONEY};color:#2a1700;font-weight:800;font-size:clamp(12px,calc(100cqw / var(--sb-n) * .3),18px);line-height:1;padding:.36em .7em;
  border-radius:99px;box-shadow:0 2px 0 #0006,0 0 0 2px #fff6;transition:opacity .18s ease-out,transform .24s cubic-bezier(.2,.8,.3,1)}
.sb-cbadge.sb-on{opacity:var(--o,1);transform:translate(-50%,-50%)}
/* forvarsel under dra (engine.dragPreview): spesial som dannes, superkombo, hindringer som treffes */
.sb-fcl{position:absolute;inset:0;pointer-events:none;z-index:506;opacity:0;transition:opacity .14s ease-out}
.sb-fcl.sb-on{opacity:1}
.sb-fsp{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:1px}
.sb-fsp i{display:block;width:calc(100cqw / var(--sb-n) * .5);height:calc(100cqw / var(--sb-n) * .5);filter:drop-shadow(0 2px 2px #0008)}
.sb-fsp i svg{display:block;width:100%;height:100%;overflow:visible}
.sb-fsp b,.sb-fsc{font-weight:800;font-size:clamp(10px,calc(100cqw / var(--sb-n) * .22),14px);line-height:1;white-space:nowrap;color:#2a1700;background:var(--c,#f4a72c);
  padding:.22em .5em .26em;border-radius:99px;box-shadow:0 0 0 1.5px #fffaf0,0 2px 0 #0006}
.sb-fcl.sb-on .sb-fsp,.sb-fcl.sb-on .sb-fsc{animation:sb-fpop .3s cubic-bezier(.3,1.6,.5,1) both}
@keyframes sb-fpop{from{transform:translate(-50%,-50%) scale(.4)}to{transform:translate(-50%,-50%) scale(1)}}
.sb-fsc{position:absolute;transform:translate(-50%,-50%);--c:#fff3a8;background:linear-gradient(#fff6c8,#ffd36e);font-size:clamp(11px,calc(100cqw / var(--sb-n) * .25),15px)}
.sb-fhit{position:absolute;width:calc(100cqw / var(--sb-n) * .36);height:calc(100cqw / var(--sb-n) * .36);transform:translate(-50%,-50%)}
.sb-fhit svg{display:block;width:100%;height:100%;overflow:visible}
.sb-fcl.sb-on .sb-fhit svg{animation:sb-fhit .7s ease-in-out infinite alternate}
@keyframes sb-fhit{from{transform:scale(.8) rotate(-8deg)}to{transform:scale(1.08) rotate(8deg)}}
@media(prefers-reduced-motion:reduce){.sb-fcl.sb-on .sb-fsp,.sb-fcl.sb-on .sb-fsc,.sb-fcl.sb-on .sb-fhit svg{animation:none}}
/* låst linje: røde striper over linja og hengelås ved kanten */
.sb-lockov{position:absolute;left:0;top:0;pointer-events:none;z-index:505;opacity:0;border-radius:8px;
  background:repeating-linear-gradient(135deg,#ff5a5a55 0 9px,#ff5a5a18 9px 18px);box-shadow:inset 0 0 0 2px #ff6b6bcc;transition:opacity .14s ease-out}
.sb-lockov.sb-on{opacity:1}
.sb-lockov.sb-out{opacity:0;transition:opacity .38s ease-in}
.sb-padlock{position:absolute;width:calc(100cqw / var(--sb-n) * .46);height:calc(100cqw / var(--sb-n) * .46);transform:translate(-50%,-50%) scale(.85);
  transition:transform .2s cubic-bezier(.2,.8,.3,1)}
.sb-lockov.sb-on .sb-padlock{transform:translate(-50%,-50%)}
/* opplæring: spøkelseslinje, hånd og banner */
.sb-coachl{position:absolute;inset:0;pointer-events:none;z-index:450}
.sb-cband{position:absolute;left:0;top:0;border-radius:10px;background:#ffd36e2e;box-shadow:inset 0 0 0 3px #ffd36e,0 0 16px 3px #ffd36e77;opacity:0}
.sb-cband svg{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible}
.sb-cghost{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;will-change:transform,opacity}
.sb-cghost .sb-tile{will-change:auto}
.sb-chalo{position:absolute;inset:0;opacity:0}
.sb-hand{position:absolute;left:0;top:0;pointer-events:none;z-index:620;opacity:0;will-change:transform,opacity}
.sb-hand svg{display:block;width:100%;height:100%;overflow:visible}
.sb-hand i{position:absolute;left:0;top:0;width:100px;height:100px;transform-origin:0 0;border-radius:50%;box-shadow:0 0 0 3px #fff,0 0 12px #fff8;opacity:0}
.sb-hand.sb-fixed{position:fixed;z-index:39}
.sb-hand.sb-fixed.sb-paused{visibility:hidden}
.sb-banner{position:absolute;left:50%;z-index:640;pointer-events:none;width:max-content;max-width:min(92%,30em);box-sizing:border-box;
  background:#fffaf3;color:#2a1d2e;font-weight:700;font-size:clamp(14px,4.2cqw,18px);line-height:1.2;text-align:center;
  padding:.5em .95em .55em;border-radius:14px;box-shadow:0 3px 0 #0000002e,0 8px 22px -8px #000a;opacity:0;
  transform:translate(-50%,6px);transition:opacity .22s ease-out,transform .3s cubic-bezier(.2,.8,.3,1)}
.sb-banner.sb-top{top:8px}.sb-banner.sb-bot{bottom:8px}
.sb-banner.sb-on{opacity:1;transform:translate(-50%,0)}
.sb-banner b{color:#b25d00}
.sb-bal{position:absolute;width:30%;height:62%;left:calc(var(--bx) * 1% - 15%);top:calc(var(--by) * 1% - 60%);transform-origin:50% 96.8%;
  animation:sb-bal 2.9s ease-in-out infinite alternate}
.sb-bal>i{display:block;width:100%;height:100%;animation:sb-bob 1.7s ease-in-out infinite alternate}
.sb-bal>i>svg{display:block;width:100%;height:100%;overflow:visible}
@keyframes sb-bal{from{transform:rotate(-6deg)}to{transform:rotate(5deg)}}
.sb-bal.sb-bdb{scale:1.4;rotate:-12deg;z-index:2}
/* venn som kommer tilbake: lite navneskilt over hodet (øverste rad: under føttene, så det ikke klippes) */
.sb-ftag{position:absolute;left:50%;top:-13%;transform:translateX(-50%);z-index:3;white-space:nowrap;pointer-events:none;
  font-weight:800;font-size:clamp(9px,calc(100cqw / var(--sb-n) * .2),13px);line-height:1;color:#3a2542;background:#fffaf0;
  border:1.5px solid #f4a72c;border-radius:99px;padding:.16em .5em .2em;box-shadow:0 2px 0 #0005}
.sb-tile.sb-ftb .sb-ftag{top:auto;bottom:-9%}
.sb-bal.sb-bdb>i{filter:drop-shadow(0 1px 1.5px #0008)}
.sb-bal{transition:rotate .45s ease-out}.sb-tile.sb-btop .sb-bal{rotate:38deg}.sb-tile.sb-btopl .sb-bal{rotate:-24deg}
@keyframes sb-bob{from{transform:translateY(0)}to{transform:translateY(-3.5%)}}
/* «de siste få» (state.lastFew): rutene som mangler glitrer (ring + to glimt), reisende får en pil under kolonnen.
   Bare opacity/transform-animasjoner (kompositoren); skjules mens en runde spilles */
.sb-holes{position:absolute;inset:0;pointer-events:none}
.sb-hole{position:absolute;width:calc(100% / var(--sb-n));height:calc(100% / var(--sb-n))}
.sb-hole>svg{display:block;width:100%;height:100%}
.sb-fewl{position:absolute;inset:0;pointer-events:none;z-index:3;transition:opacity .25s}
.sb-board.sb-busy .sb-fewl{opacity:0;transition:opacity .12s}
.sb-few{position:absolute;width:calc(100% / var(--sb-n));height:calc(100% / var(--sb-n))}
.sb-few>u{position:absolute;inset:7%;border-radius:22%;box-shadow:inset 0 0 0 2.5px #fff6c2,0 0 10px 2px #ffd36e99;opacity:.25;animation:sb-fewr 1.3s ease-in-out infinite alternate}
.sb-few.sb-fs>u{box-shadow:inset 0 0 0 2.5px #e9f4ff,0 0 10px 2px #9fd0ffaa}
.sb-few>i{position:absolute;width:24%;height:24%;opacity:0;animation:sb-tw 1.9s linear infinite}
.sb-few>i svg{display:block;width:100%;height:100%}
@keyframes sb-fewr{to{opacity:.95}}
.sb-fewh{position:absolute;width:calc(100% / var(--sb-n));height:calc(36% / var(--sb-n));bottom:0;display:grid;place-items:center}
.sb-fewh>b{display:block;width:44%;height:100%;animation:sb-fewa .7s ease-in-out infinite alternate}
.sb-fewh svg{display:block;width:100%;height:100%;overflow:visible}
@keyframes sb-fewa{from{transform:translateY(-12%)}to{transform:translateY(14%)}}
/* rammepynt per kapittel/region: ett element med border-image (3×3-SVG), bak brettet, over rammens farge */
.sb-frm{position:absolute;z-index:-1;pointer-events:none;box-sizing:border-box;border:0 solid transparent}
/* rendret brett (stage.js): gulv og ramme er to stillestående lerreter. «sb-3d» på brettet og «sb-3df» på .frame */
.sb-bg canvas,.sb-bg img{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-frm canvas,.sb-frm img{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-3d{--sb-ink:#5b3a22;--sb-hlc:#fffdf5b8;--sb-hle:#e39a2c}
:root[data-theme=dark] .sb-3d{--sb-ink:#fff;--sb-hlc:#ffffff24;--sb-hle:#ffd98a}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .sb-3d{--sb-ink:#fff;--sb-hlc:#ffffff24;--sb-hle:#ffd98a}}
.sb-board.sb-3d.sb-voids .sb-bg,.sb-board.sb-3d.sb-voids .sb-amb{-webkit-mask:none;mask:none;background:none}
.sb-3d .sb-hl{background:var(--sb-hlc);border-radius:calc(100cqw / var(--sb-n) * .17);box-shadow:inset 0 0 0 2px var(--sb-hle),inset 0 0 12px color-mix(in srgb,var(--sb-hle) 45%,transparent)}
.sb-3d .sb-hl.sb-lock{background:#ff6b6b45;box-shadow:inset 0 0 0 2px #e0405c}
.sb-3d .sb-lockov{background:var(--sb-rp,none) 0 0/calc(100% / var(--sb-n)) 15% repeat-x,var(--sb-rp,none) 0 100%/calc(100% / var(--sb-n)) 15% repeat-x,#ff5a5a3d;box-shadow:none}
.sb-3d .sb-lockov.sb-col{background:var(--sb-rp,none) 0 0/15% calc(100% / var(--sb-n)) repeat-y,var(--sb-rp,none) 100% 0/15% calc(100% / var(--sb-n)) repeat-y,#ff5a5a3d}
.sb-3d .sb-padlock{width:calc(100cqw / var(--sb-n) * .62);height:calc(100cqw / var(--sb-n) * .62)}
.sb-3d .sb-few>u{box-shadow:inset 0 0 0 3px var(--sb-fw,#f0941f),0 0 0 1.5px #fffaf0,0 0 10px 2px #ffb84d99}
.sb-3d .sb-few.sb-fs>u{box-shadow:inset 0 0 0 3px var(--sb-fs,#3d8fe0),0 0 0 1.5px #fff,0 0 10px 2px #7dbcff99}
.sb-3d .sb-want>i{box-shadow:0 0 0 2.5px var(--sb-hle)}
.sb-3d .sb-fnl{border-color:var(--sb-hle);opacity:.95}
.sb-3d .sb-amb s{background:radial-gradient(circle,#fff 0%,#fff 34%,#8fbde8 52%,#8fbde800 72%)}
.sb-3d .sb-amb i{background:radial-gradient(circle,#ffd27a 0%,#ffb84d66 45%,#ffb84d00 70%)}
.sb-padlock svg,.sb-fhit svg.sb-ic,.sb-fsp i svg.sb-ic{display:block;width:100%;height:100%}
.sb-board:not(.sb-3d) .sb-hrim path.sb-hd{display:none}
.sb-3d .sb-halo{opacity:.78;animation-name:sb-glow3}
.sb-3d .sb-halo path{fill:var(--sb-hf,var(--hl))}
@keyframes sb-glow3{to{opacity:1}}
:root[data-theme=dark] .sb-3d .sb-halo{opacity:.4;animation-name:sb-glow2}:root[data-theme=dark] .sb-3d .sb-halo path{fill:var(--hc)}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .sb-3d .sb-halo{opacity:.4;animation-name:sb-glow2}:root:not([data-theme=light]) .sb-3d .sb-halo path{fill:var(--hc)}}
@keyframes sb-glow2{to{opacity:.58}}
.sb-3d .sb-hrim path{stroke-width:2.5px}.sb-3d .sb-hrim path.sb-hd{stroke-width:6px}
.frame.sb-3df{background:none!important;box-shadow:none!important}
.screen-game.winter .frame.sb-3df::before{display:none!important}
.screen-game.picking .frame.sb-3df .sb-frm::after{content:'';position:absolute;inset:4px;border-radius:26px;box-shadow:0 0 0 3px var(--acc,#f4a72c)}
/* snøkanten på rammen: ujevn, dryppende underkant (style.css har form og plass, her bare bildet) */
.screen-game.winter .frame::before{height:21px;filter:none;background:${snowCap('#ffffff', '#a9cde6')} 0 0/100% 100% no-repeat}
:root[data-theme=dark] .screen-game.winter .frame::before{background:${snowCap('#dfeaf7', '#86a7c8')} 0 0/100% 100% no-repeat}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .screen-game.winter .frame::before{background:${snowCap('#dfeaf7', '#86a7c8')} 0 0/100% 100% no-repeat}}
/* ønsket superkombo (setWanted): to rolige, samtidige glimt når de to kan nå hverandre */
.sb-wantl{position:absolute;inset:0;pointer-events:none;transition:opacity .25s}
.sb-busy .sb-wantl,.sb-dragging .sb-wantl{opacity:0}
.sb-want{position:absolute;width:calc(100% / var(--sb-n));height:calc(100% / var(--sb-n))}
.sb-want>i{position:absolute;inset:5%;border-radius:30%;background:radial-gradient(circle,#fff6c200 45%,#ffd36e55 100%);box-shadow:0 0 0 1.5px #ffe9a8aa;opacity:.3;animation:sb-want 2.6s ease-in-out infinite alternate}
.sb-want>svg{position:absolute;width:26%;height:26%;right:4%;top:5%;opacity:.5;animation:sb-want 1.3s ease-in-out infinite alternate}
@keyframes sb-want{to{opacity:1}}
@media(prefers-reduced-motion:reduce){.sb-want>i,.sb-want>svg{animation:none;opacity:.75}}
.sb-splat{position:absolute;width:calc(100% / var(--sb-n));height:calc(100% / var(--sb-n));pointer-events:none;z-index:4}
.sb-splat>i{position:absolute;inset:18%;border-radius:50%;border:3px solid var(--c,#fff6c2);opacity:0;animation:sb-splat .55s ease-out both}
@keyframes sb-splat{0%{transform:scale(.3);opacity:.95}100%{transform:scale(1.25);opacity:0}}
@media(prefers-reduced-motion:reduce){.sb-few>u,.sb-few>i,.sb-fewh>b,.sb-splat>i{animation:none}.sb-few>u{opacity:.8}.sb-few>i{opacity:.9}}
/* tomme ruter (#): brettets bunn og lys er skåret bort, rammen synes gjennom */
.sb-board.sb-voids{background:transparent}
.sb-voids .sb-bg{background:var(--well,#2b1b31)}
.sb-voids .sb-bg,.sb-voids .sb-amb{-webkit-mask:var(--sb-mask) 0 0/100% 100% no-repeat;mask:var(--sb-mask) 0 0/100% 100% no-repeat}
.sb-voids .sb-hl,.sb-voids .sb-lockov,.sb-voids .sb-cband{-webkit-mask-image:var(--sb-mask);mask-image:var(--sb-mask);-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  -webkit-mask-size:var(--mw,100%) var(--mh,100%);mask-size:var(--mw,100%) var(--mh,100%);-webkit-mask-position:var(--mx,0) var(--my,0);mask-position:var(--mx,0) var(--my,0)}
/* malte ruter (pynt under figurene): kritt som tegnes opp */
.sb-paint{position:absolute;inset:0;pointer-events:none}
.sb-pc{position:absolute;width:calc(100% / var(--sb-n));height:calc(100% / var(--sb-n))}
.sb-pc>svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-casc{position:absolute;right:14px;top:0;translate:0 -58%;z-index:3;pointer-events:none;display:flex;align-items:baseline;gap:.25em;padding:.24em .7em .28em;border-radius:99px;line-height:1.15;
  background:#2a1d2e;color:#fff6c2;font-weight:900;font-size:clamp(13px,3.6vw,18px);box-shadow:0 0 0 2px ${HONEY},0 3px 0 #0006;opacity:0;transform:scale(.6);transition:opacity .2s,transform .2s}
.sb-casc small{font-size:.66em;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#ffd36e}
.sb-casc.sb-on{opacity:1;transform:none}
.sb-casc.sb-bump b{display:inline-block;animation:sb-cbump .36s cubic-bezier(.3,1.8,.5,1)}
@keyframes sb-cbump{0%{transform:scale(1.9)}100%{transform:none}}
.sb-win{position:absolute;inset:0;z-index:515;pointer-events:none;display:grid;place-items:center;overflow:hidden}
.sb-win::before{content:'';position:absolute;inset:-30%;background:radial-gradient(circle,#fff6c255 0%,#ffd36e33 30%,#ffd36e00 60%);animation:sb-wglow 1.3s ease-out both}
.sb-win b{position:relative;font-weight:900;color:#fff6c2;-webkit-text-stroke:3px #2a1700;paint-order:stroke;font-size:clamp(22px,9cqw,46px);letter-spacing:.02em;
  text-shadow:0 4px 0 #2a170066;animation:sb-wtext 1.3s cubic-bezier(.2,1.5,.4,1) both}
@keyframes sb-wglow{0%{transform:scale(.2);opacity:0}30%{opacity:1}100%{transform:scale(1.2);opacity:0}}
@keyframes sb-wtext{0%{transform:scale(.3) rotate(-8deg);opacity:0}25%{transform:scale(1.12) rotate(-3deg);opacity:1}80%{transform:scale(1) rotate(-3deg);opacity:1}100%{transform:scale(1.05) rotate(-3deg);opacity:0}}
.sb-board.sb-busy .sb-focus{opacity:.35}
.sb-snowl{position:absolute;inset:0;pointer-events:none}
.sb-board:focus{outline:none}
.sb-board.sb-kbd:focus{outline:3px solid #ffd36e;outline-offset:2px}
.sb-focus{position:absolute;left:0;top:0;pointer-events:none;display:none;z-index:5;box-sizing:border-box;border:3px solid #fff;border-radius:14px;
  box-shadow:0 0 0 2px #2a1d2e,0 0 14px 2px #ffd36ecc,inset 0 0 0 2px #2a1d2e66;transition:transform .12s ease-out}
.sb-board.sb-kbd:focus .sb-focus{display:block}
.sb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.sb-sn{position:absolute;width:calc(100% / var(--sb-n));height:calc(100% / var(--sb-n))}
.sb-sn>svg{position:absolute;left:-3%;top:-3%;width:106%;height:106%;display:block;transform-origin:50% 70%}
.sb-sn.sb-sgo>svg{animation:sb-sgo .6s cubic-bezier(.4,0,.8,.6) forwards}
.sb-sn.sb-sdig>svg{animation:sb-sdig .45s cubic-bezier(.2,.9,.3,1.3) both}
@keyframes sb-sgo{0%{transform:none;opacity:1}25%{transform:scale(1.08,.92)}100%{transform:scale(.7,.15) translateY(40%);opacity:0}}
@keyframes sb-sdig{0%{transform:scale(1.12,.8);opacity:.6}100%{transform:none;opacity:1}}
.sb-pc.sb-pnew>svg{animation:sb-pin .5s cubic-bezier(.2,.9,.3,1.2) both}
.sb-pc.sb-pnew .sb-ch{stroke-dasharray:1 1;animation:sb-chalk .62s ease-out both}
.sb-pc.sb-pnew .sb-ch2{stroke-dasharray:1 1;animation:sb-chalk .5s .22s ease-out both}
@keyframes sb-pin{from{transform:scale(.55) rotate(-8deg);opacity:0}to{transform:none;opacity:1}}
@keyframes sb-chalk{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.sb-amb s{display:none!important}.sb-halo{animation:none;opacity:.3}.sb-bal,.sb-bal>i,.sb-pc.sb-pnew>svg,.sb-sn>svg,.sb-pc.sb-pnew .sb-ch,.sb-pc.sb-pnew .sb-ch2{animation:none}.sb-banner,.sb-chain,.sb-cbadge,.sb-padlock{transition:opacity .15s}.sb-marks.sb-play .sb-link,.sb-marks.sb-play .sb-spark{animation:none}.sb-hammer{animation:none!important}.sb-casc.sb-bump b,.sb-win::before{animation:none}.sb-win b{animation:sb-wfade 1.3s both}@keyframes sb-wfade{0%,100%{opacity:0}15%,80%{opacity:1}}.sb-bonk,.sb-dent{animation:none;display:none}
  .sb-br>.sb-hw{animation:none}.sb-amb{display:none}
  .sb-z,.sb-tw,.sb-rain,.sb-cl,.sb-cl>i,.sb-ring,.sb-spg{animation-play-state:paused}}
`;

// rammepynt: motivet tegnes på overkanten (x 30–90, y 0 ytterst – 30 innerst, periode 60) og roteres rundt til alle fire sidene
const FRAME_ART = {
  bunting: '<path d="M30,5H90" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M34,5h22l-11,19zM64,5h22l-11,19z"/>',
  diamonds: '<path d="M45,4l11,11l-11,11l-11,-11z"/><path d="M75,8l7,7l-7,7l-7,-7z"/>',
  scallops: '<path d="M30,0H60Q60,20 45,20T30,0z"/><path d="M60,0H90Q90,20 75,20T60,0z" fill-opacity=".45"/>',
  stitches: '<path d="M35,15h20M65,15h20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  knit: '<path d="M30,8l15,13l15,-13l15,13l15,-13" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>',
  crate: '<path d="M33,3H87V27H33z" fill="none" stroke="#fff" stroke-width="3"/><circle cx="40" cy="15" r="3"/><circle cx="80" cy="15" r="3"/>',
  bricks: '<path d="M30,15H90M45,1V15M75,1V15M60,15V29" fill="none" stroke="#fff" stroke-width="3"/>',
  lights: '<path d="M30,5Q60,20 90,5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="60" cy="18" r="6" fill="#ffd36e"/><circle cx="33" cy="11" r="4.6" fill="#ff9ec7"/><circle cx="87" cy="11" r="4.6" fill="#9fd0ff"/>',
  chalk: '<path d="M30,15q7.5,-13 15,0t15,0t15,0t15,0" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>',
  cobbles: '<rect x="32" y="4" width="25" height="10" rx="5"/><rect x="61" y="4" width="27" height="10" rx="5"/><rect x="45" y="17" width="29" height="10" rx="5"/>',
  frost: '<path d="M32,0h12l-6,22zM46,0h10l-5,13zM58,0h13l-6.500,26zM74,0h12l-6,16z"/>',
  waves: '<path d="M30,18q7.500,-15 15,0q7.500,9 15,0q7.500,-15 15,0q7.500,9 15,0" fill="none" stroke="#fff" stroke-width="4"/>',
  leaves: '<path d="M34,20Q38,4 56,9Q52,24 34,20z"/><path d="M64,10Q80,5 86,20Q68,25 64,10z"/>',
  ridge: '<path d="M30,28L46,6L56,18L68,3L90,28z"/>',
  daisies: '<g><circle cx="45" cy="8" r="4.500"/><circle cx="51.500" cy="13" r="4.500"/><circle cx="49" cy="21" r="4.500"/><circle cx="41" cy="21" r="4.500"/><circle cx="38.500" cy="13" r="4.500"/></g><circle cx="45" cy="15" r="3.400" fill="#ffd36e"/><circle cx="75" cy="15" r="3.600"/>',
};
const FRAME_CH = [null, 'bunting', 'diamonds', 'scallops', 'stitches', 'knit', 'crate', 'bricks', 'lights', 'chalk', 'cobbles', 'frost'];
const FRAME_TOUR = ['waves', 'leaves', 'ridge', 'bricks', 'frost', 'daisies'];
const FRAME_URI = {};
function frameUri(name) {
  if (!FRAME_ART[name]) return '';
  return FRAME_URI[name] || (FRAME_URI[name] = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><g fill="#fff" opacity=".24">${[0, 90, 180, 270].map(a => `<g transform="rotate(${a} 60 60)">${FRAME_ART[name]}</g>`).join('')}</g></svg>`)}")`);
}
// a level is about to open (intro, start): the sheets it draws from are unpacked beside the page's own thread
export const warmLevel = (level, hood) => { try { TC.warm(['rig', 'h' + (hood || 'bear'), 'wear', 'fx', 'stageo', STG.rimPack(frameName(level))]); } catch (e) { console.warn(e); } };
// what a level's board needs, in the order it matters -> Promise (never fails)
export const loadLevelPacks = level => loadPacks(['stageo', level && STG.rimPack(frameName(level))].filter(Boolean)).then(() => loadPacks(['fx'])).catch(() => false);
function frameName(level) {
  if (!level) return '';
  if (level.tour) return FRAME_TOUR[Math.floor((Math.max(1, level.tour | 0) - 1) / 10) % 6];
  return FRAME_CH[level.chapter | 0] || '';
}

const NOOP_AUDIO = new Proxy({}, { get: () => () => {} });
// bursdagsballong (liten, rosa med stjerne): (0,0) = hånda, samme plassering som reisendes ballong (.sb-bal)
const BDAY_BALLOON = `<svg viewBox="-15 -60 30 62" aria-hidden="true"><g transform="translate(0,8) scale(1.1)"><path d="M0,0Q-3.4,-12 1.2,-22Q4.6,-30 .4,-36.6" stroke="#f4efe6" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M-1.8,-35.4l2.2,-2.6l2.2,2.6z" fill="#ff5fb0"/><ellipse cx=".4" cy="-47.6" rx="10.4" ry="11.8" fill="#ff6fbf" stroke="#fff" stroke-width="1.8"/><path d="M.4,-53.4l1.7,3.5l3.8,.5l-2.8,2.7l.7,3.8l-3.4,-1.8l-3.4,1.8l.7,-3.8l-2.8,-2.7l3.8,-.5z" fill="#fff3b0"/><ellipse cx="-4.4" cy="-52.6" rx="2.2" ry="3.4" fill="#fff" opacity=".7" transform="rotate(-24 -4.4 -52.6)"/></g></svg>`;

// lys utgave av en lagfarge (kanten rundt treffene)
// tauet: én snodd omdreining fra atlaset, klippet ut én gang og gjentatt nedover
let ropeUri = '';
function ropeTile() {
  if (ropeUri) return ropeUri;
  const q = sprRaw('fx.rope'); if (!q) return '';
  try { const cv = document.createElement('canvas'); cv.width = q.r[2]; cv.height = q.r[3]; cv.getContext('2d').drawImage(q.img, q.r[0], q.r[1], q.r[2], q.r[3], 0, 0, q.r[2], q.r[3]); ropeUri = `url(${cv.toDataURL()})`; } catch (e) { ropeUri = ''; }
  return ropeUri;
}
const lightHex = c => { const n = parseInt(c.slice(1), 16), m = v => Math.round(v + (255 - v) * .5); return '#' + ((1 << 24) | (m(n >> 16) << 16) | (m(n >> 8 & 255) << 8) | m(n & 255)).toString(16).slice(1); };
// mørk, mettet utgave: kanten utenpå når gulvet er lyst
const darkTone = c => { const n = parseInt(c.slice(1), 16), m = v => Math.round(v * .62); return `rgb(${m(n >> 16)},${m(n >> 8 & 255)},${m(n & 255)})`; };
const lightTone = c => { const n = parseInt(c.slice(1), 16), m = v => Math.round(v + (255 - v) * .55); return `rgb(${m(n >> 16)},${m(n >> 8 & 255)},${m(n & 255)})`; };
// omrisset av en samling ruter (sett av r*n+c) som SVG-bane, 100 enheter per rute, trukket inn og med runde hjørner.
// Rutene ligger på høyre side av kantene; der to ruter bare møtes i et hjørne, svinger banen til høyre (to løkker).
function unionPath(cells, n, inset = 7, rad = 30) {
  const has = (r, c) => r >= 0 && c >= 0 && r < n && c < n && cells.has(r * n + c), W = n + 1;
  const out = new Map(), add = (x, y, dx, dy) => { const k = y * W + x; if (!out.has(k)) out.set(k, []); out.get(k).push([dx, dy]); };
  for (const k of cells) {
    const r = Math.floor(k / n), c = k % n;
    if (!has(r - 1, c)) add(c, r, 1, 0);
    if (!has(r, c + 1)) add(c + 1, r, 0, 1);
    if (!has(r + 1, c)) add(c + 1, r + 1, -1, 0);
    if (!has(r, c - 1)) add(c, r + 1, 0, -1);
  }
  let d = '';
  for (;;) {
    let k0 = null; for (const [k, l] of out) if (l.length) { k0 = k; break; }
    if (k0 == null) break;
    let x = k0 % W, y = Math.floor(k0 / W), dir = out.get(k0).pop();
    const x0 = x, y0 = y, pts = [];                        // hjørner: [x, y, retning inn, retning ut]
    const first = dir;
    for (let guard = 0; guard < 4 * n * n + 8; guard++) {
      x += dir[0]; y += dir[1];
      if (x === x0 && y === y0) { const l = out.get(k0); if (!l.length || (first[0] === -dir[1] && first[1] === dir[0])) { if (first[0] !== dir[0] || first[1] !== dir[1]) pts.push([x, y, dir, first]); break; } }
      const l = out.get(y * W + x); if (!l || !l.length) break;
      let i = 0; if (l.length > 1) i = Math.max(0, l.findIndex(q => q[0] === -dir[1] && q[1] === dir[0]));
      const nx = l.splice(i, 1)[0];
      if (nx[0] !== dir[0] || nx[1] !== dir[1]) pts.push([x, y, dir, nx]);
      dir = nx;
    }
    const P = pts.map(([px, py, a, b]) => [px * 100 + inset * (-a[1] - b[1]), py * 100 + inset * (a[0] + b[0]), a, b]);
    P.forEach(([px, py, a, b], i) => {
      d += `${i ? 'L' : 'M'}${px - a[0] * rad},${py - a[1] * rad}Q${px},${py} ${px + b[0] * rad},${py + b[1] * rad}`;
    });
    if (P.length) d += 'Z';
  }
  return d;
}
// lyset bak treffene: ett sammenhengende omriss per farge
function haloHtml(halos, n) {
  if (!halos || !halos.length) return '';
  const by = new Map();
  for (const u of halos) { if (!by.has(u.v)) by.set(u.v, new Set()); const s = by.get(u.v); for (let r = u.r; r < u.r + u.h; r++) for (let c = u.c; c < u.c + u.w; c++) s.add(r * n + c); }
  const L = [...by].map(([v, s]) => [COLS[v], unionPath(s, n)]), box = `viewBox="0 0 ${n * 100} ${n * 100}" preserveAspectRatio="none" aria-hidden="true"`;
  return `<div class="sb-halo"><svg ${box}>${L.map(([c, d]) => `<path d="${d}" fill="${c}" style="--hl:${lightTone(c)};--hc:${c}"/>`).join('')}</svg></div>` +
    `<svg class="sb-hrim" ${box}>${L.map(([c, d]) => `<path class="sb-hd" d="${d}" stroke="${darkTone(c)}"/><path d="${d}" stroke="${lightTone(c)}"/>`).join('')}</svg>`;
}

// ───────────────────────── brettet ─────────────────────────
export function createBoard(rootEl, opts = {}) {
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st);
  }
  let { onShift, onChange, onEvent, onRefuse, onInspect } = opts;
  let fx = opts.fx || null, audio = opts.audio || null;
  let baseLook = opts.look || { hood: 'bear' }, winter = false, look = baseLook;
  // pass 8: små ruter (7x7 og 8x8 på telefon) får en forenklet figur (stort hode og symbol, færre detaljer), og brett med
  // snø på rutene får øreklokker i stedet for luer (hetteformen er figurens kjennetegn)
  const SMALL_PX = 140;      // pass 9: den runde leketøysfiguren (stort hode, votter) på alle vanlige brett
  let smallCell = false, snowLook = false;
  const applyLook = () => { look = winter || smallCell ? { ...baseLook, winter: winter ? (snowLook ? 2 : 1) : 0, small: smallCell } : baseLook; };
  function syncLook() {
    if (!N) return false;
    const w = boardEl.clientWidth, sm = w ? w / N < SMALL_PX : N >= 7, sn = !!(S && S.snow);
    if (sm === smallCell && sn === snowLook) return false;
    smallCell = sm; snowLook = sn; applyLook(); redrawAll();
    return true;
  }
  const A_ = () => audio || NOOP_AUDIO;
  // stemmen til en figur (audio.voiceOf): id, farge, type og sjelden-utseende
  const who_ = t => (t ? { id: t.id, color: t.color, kind: t.kind, rare: t.rare ? rareKey(t.rare) : null } : null);
  // figuren «prater» (tullespråk) når den får en snakkeboble – lyden er pynt, aldri en feilkilde
  const talk_ = (t, text) => { try { if (t) A_().babble?.(who_(t), text); } catch (e) {} };

  // DOM
  const wrap = document.createElement('div'); wrap.className = 'sb-wrap';
  const boardEl = document.createElement('div'); boardEl.className = 'sb-board';
  boardEl.setAttribute('role', 'application'); boardEl.setAttribute('aria-label', 'Board – drag rows and columns');
  const stage = document.createElement('div'); stage.className = 'sb-stage';
  const bg = document.createElement('div'); bg.className = 'sb-bg';
  const hl = document.createElement('div'); hl.className = 'sb-hl';
  const hints = document.createElement('div'); hints.className = 'sb-hints sb-hide';
  const ropes = document.createElement('div'); ropes.className = 'sb-ropes';
  const glowL = document.createElement('div'); glowL.className = 'sb-glowl';
  const tilesL = document.createElement('div'); tilesL.className = 'sb-tiles';
  const marks = document.createElement('div'); marks.className = 'sb-marks sb-hide';
  const pickHl = document.createElement('div'); pickHl.className = 'sb-pickhl';
  // stemning: myke lys og støvkorn som driver sakte (CSS på kompositoren; av ved redusert bevegelse)
  const amb = document.createElement('div'); amb.className = 'sb-amb'; amb.setAttribute('aria-hidden', 'true');
  amb.innerHTML = AMB_B.map(([c, , , , , d, dl], i) => `<b style="background:radial-gradient(circle,${c} 0%,${c}00 68%);animation:sb-drift${i} ${d}s ease-in-out ${dl}s infinite alternate"></b>`).join('') +
    AMB_I.map(([x, d, dl], i) => `<i style="left:${x}%;animation:sb-mote${i} ${d}s linear ${dl}s infinite"></i>`).join('') +
    // vinter (setWinter): lett snøfall bak figurene – rene CSS-transformer, ingen DOM-endringer
    AMB_S.map(([x, d, dl, , o], i) => `<s style="left:${x}%;opacity:${o};animation:sb-flake${i} ${d}s ease-in-out ${dl}s infinite"></s>`).join('');
  const wantL = document.createElement('div'); wantL.className = 'sb-wantl'; wantL.setAttribute('aria-hidden', 'true');
  const chainL = document.createElement('div'); chainL.className = 'sb-chainl';
  const lockOv = document.createElement('div'); lockOv.className = 'sb-lockov';
  const coachL = document.createElement('div'); coachL.className = 'sb-coachl';
  const paintL = document.createElement('div'); paintL.className = 'sb-paint';
  const snowL = document.createElement('div'); snowL.className = 'sb-snowl';
  const fcL = document.createElement('div'); fcL.className = 'sb-fcl'; fcL.setAttribute('aria-hidden', 'true');
  const fewL = document.createElement('div'); fewL.className = 'sb-fewl'; fewL.setAttribute('aria-hidden', 'true');
  const holeL = document.createElement('div'); holeL.className = 'sb-holes'; holeL.setAttribute('aria-hidden', 'true');
  const pipL = document.createElement('div'); pipL.className = 'sb-pipl'; pipL.setAttribute('aria-hidden', 'true');
  const luckL = document.createElement('div'); luckL.className = 'sb-luckl'; luckL.setAttribute('aria-hidden', 'true');
  stage.append(bg, holeL, luckL, amb, snowL, paintL, hl, hints, ropes, glowL, wantL, chainL, pickHl, tilesL, fewL, marks, pipL, fcL, lockOv, coachL);
  boardEl.appendChild(stage); wrap.appendChild(boardEl); for (const e of rootEl.querySelectorAll(':scope > .sb-wrap[data-gone]')) e.remove(); rootEl.appendChild(wrap);
  const banner = document.createElement('div'); banner.className = 'sb-banner sb-top'; banner.setAttribute('aria-live', 'polite');
  wrap.appendChild(banner);
  const cascEl = document.createElement('div'); cascEl.className = 'sb-casc'; cascEl.setAttribute('aria-hidden', 'true');
  // over snøkanten og utenfor brettets klipp: sitter på rammekanten øverst til høyre
  if (getComputedStyle(rootEl).position === 'static') rootEl.style.position = 'relative';
  rootEl.appendChild(cascEl);
  const frmEl = document.createElement('div'); frmEl.className = 'sb-frm'; frmEl.setAttribute('aria-hidden', 'true'); wrap.prepend(frmEl);

  // tilstand
  let S = null, N = 0, view = [], prevView = null;
  const sprites = new Map();               // id -> sprite
  let cellOf = new Map();                  // id -> [r,c] i view
  let inputOn = true, busy = false, destroyed = false;
  let drag = null;
  let viewA = null, viewAKey = -1, viewVer = 0;
  let poseGrid = null, poseCell = new Map(), poseA = null, P = null, lastPose = -1e9, poseDirty = true;
  let matchA = null;                       // treffanalyse under avspilling (hender holdes)
  let mood = null;                         // tilskuere som klapper: {focus:[[x,y]], t0, t1}
  let reduced = reducedMotion();
  let raf = 0, lastReal = 0, T = 0;        // T: brettets klokke i ms (følger sakte film)
  let ownSlow = 1, slowOn = false;
  const waiters = [];
  const zoom = { s: 1, x: .5, y: .5, ts: 1, tx: .5, ty: .5 };
  const ropeEls = [];                      // per kolonne
  const life = createLife({ seed: (Date.now() ^ 0x5bd1e995) >>> 0, onCue: (id, text, ms) => gagBubble(id, text, ms) });
  let gagVer = -1;                         // visningen da gagen startet: endres brettet, avbrytes gagen
  // kjæledyr på besøk langs nederkanten (egen modul; tegnes i et lag i wrap, utenfor brettets klipp)
  // Ønske fra brukeren: ingen dyr under spillebrettet – besøkene er slått av (kjæledyr vises fortsatt i byen)
  const PETS_ON_BOARD = false;
  const pets = !PETS_ON_BOARD ? { frame() {}, round() {}, react() {}, debug() {}, destroy() {} } : createPets(wrap, {
    N: () => N, view: () => view, cellOf: id => cellOf.get(id) || null,
    state: () => ({ busy, input: inputOn && !picking, drag: !!(drag && drag.axis), reduced, strained }),
    petFor: typeof opts.petFor === 'function' ? opts.petFor : null,
    spend: n => spend(n),
    bubble: (x, y, text, ms) => { if (!busy) FX.bubble(x, y, text, ms); },
  });
  // bursdag: {id, name} – festhatt og liten ballong på den figuren
  let bday = null, bdayLook = null, bdayBase = null;
  // en venn som kommer tilbake (store.returningFriend): navneskilt over figuren til den reddes igjen
  let friend = null;
  // pass 7, lucky boards: nattlue på de sovende («Sleepover!»), rundstykke på hodet til bakerens løfter («Bakery!»)
  let lkBase = null; const lkVar = {};
  function luckyLook(k) { if (lkBase !== look) { lkBase = look; lkVar.pyj = { ...look, pyj: true }; lkVar.bun = { ...look, bun: true }; } return lkVar[k]; }
  function lookOf(tile) {
    const L = S && S.lucky;
    if (L && tile && !(bday && tile.id === bday.id)) {
      if (L.id === 'sleepover' && !L.used && tile.sleep) return luckyLook('pyj');
      if (L.id === 'bakery' && tile.id === L.tileId && tile.kind === 'bearer') return luckyLook('bun');
    }
    if (!bday || !tile || tile.id !== bday.id) return look;
    if (bdayBase !== look) {
      bdayBase = look;
      const of = look.outfit;
      // bursdagskrone (med lys) – ikke festhatten, så barnet skiller seg ut også når alle har på seg Party Hat
      const outfit = !of ? ['bdcrown'] : typeof of === 'string' ? [of, 'bdcrown'] : Array.isArray(of) ? [...of, 'bdcrown'] : { ...of, bday: 'bdcrown' };
      bdayLook = { ...look, outfit };
    }
    return bdayLook;
  }
  function withBday(tile, pose, side, dir, p) {
    if (!bday || !tile || tile.id !== bday.id || tile.home || !p) return p;
    const by = (pose && pose.by) || 0;
    const H = side ? [dir < 0 ? 48 : 52, 72 + by] : (pose && pose.LH) || [37, 74 + by];
    return { ...p, deco: { ...(p.deco || {}), bday: [H[0], H[1]] } };
  }
  // snakkeboble over hodet til en figur i en gag; returnerer en håndtak med close()
  function gagBubble(id, text, ms) {
    if (!fx || !fx.bubble || busy || reduced) return null;
    const sp = sprites.get(id), rc = cellOf.get(id); if (!sp || !rc) return null;
    const [x, y] = fxPt(rc[1] + .5 + (sp.ox || 0), rc[0] + .1 + (sp.oy || 0)), [, y2] = fxPt(0, rc[0] + .5 + (sp.oy || 0));
    const h = fx.bubble(x, y, text, ms, { below: y2, queue: false }) || null;     // gagens replikker er en samtale: ikke i køen
    if (h) talk_((view[rc[0]] && view[rc[0]][rc[1]]) || sp.tile, text);
    return h;
  }
  // spilleren gjør noe / brettet endres: pågående gag glir mykt tilbake (~150 ms), og ingen ny med en gang
  function hushGags(ms = 3000) { life.gagAbort(T); life.defer(T, ms); }

  const DUR = ms => (reduced ? ms * 0.55 : ms);

  // ─────────── tomme ruter (#) ───────────
  // En linje med tomme ruter skyves som en ring over de ikke-tomme rutene: figurene hopper over hullet.
  const isVoid = (r, c) => !!(S && S.void && S.void[r] && S.void[r][c]);
  function anyVoid() { if (!S || !S.void) return false; for (const row of S.void) if (row && row.some(Boolean)) return true; return false; }
  // plassene (indekser langs linja) som ikke er tomme
  function ringOf(axis, idx) {
    const out = [];
    for (let i = 0; i < N; i++) if (!(axis === 'row' ? isVoid(idx, i) : isVoid(i, idx))) out.push(i);
    return out;
  }
  // ring-koordinat u (0..M) -> plass langs linja (ring[0] .. ring[0]+N; over N = på vei rundt kanten) og hopp over hull
  function ringPhys(ring, u) {
    const M = ring.length; if (!M) return { p: u, lift: 0 };
    const k = Math.floor(u), f = u - k;
    const a = ring[mod(k, M)] + N * Math.floor(k / M), b = ring[mod(k + 1, M)] + N * Math.floor((k + 1) / M);
    const gap = b - a;
    return { p: a + gap * f, lift: gap > 1.01 ? Math.sin(Math.PI * f) * Math.min(.42, .14 + .2 * (gap - 1)) : 0 };
  }
  // masken (tomme ruter skåret bort) på et lag som bare dekker én linje
  function maskLine(el, axis, idx) {
    if (!boardEl.classList.contains('sb-voids')) return;
    const row = axis === 'row', pos = N > 1 ? (idx / (N - 1) * 100).toFixed(3) + '%' : '0';
    el.style.setProperty('--mw', row ? '100%' : (N * 100) + '%'); el.style.setProperty('--mh', row ? (N * 100) + '%' : '100%');
    el.style.setProperty('--mx', row ? '0' : pos); el.style.setProperty('--my', row ? pos : '0');
  }

  // ─────────── malte ruter (mål «paint») ───────────
  const paintEls = new Map();              // r*N+c -> element
  const PAINT_COLS = ['#ffd36e', '#8fe3c8', '#ff9ec7', '#9fd0ff', '#c9a3ff', '#ffb38a'];
  function paintSvg(r, c) {
    const h = ((r * 7 + c * 13) * 2654435761 >>> 0), col = PAINT_COLS[h % PAINT_COLS.length], col2 = PAINT_COLS[(h >>> 8) % PAINT_COLS.length], m = (h >>> 4) % 4;
    // motiv i hjørnene: stjerne, hjerte, blomst, sikksakk (kritt)
    const motif = (x, y, s2) => m === 0 ? `<path class="sb-ch2" pathLength="1" d="M${x},${y - 6 * s2}l${1.8 * s2},${4.2 * s2}l${4.4 * s2},.4l${-3.4 * s2},${2.9 * s2}l${1 * s2},${4.4 * s2}l${-3.8 * s2},${-2.4 * s2}l${-3.8 * s2},${2.4 * s2}l${1 * s2},${-4.4 * s2}l${-3.4 * s2},${-2.9 * s2}l${4.4 * s2},-.4z" fill="none" stroke="${col2}" stroke-width="2.2" stroke-linejoin="round"/>`
      : m === 1 ? `<path class="sb-ch2" pathLength="1" d="M${x},${y + 4 * s2}c${-6 * s2},${-4 * s2} ${-5 * s2},${-9 * s2} ${-1.8 * s2},${-8.6 * s2}c${1 * s2},0 ${1.6 * s2},${1 * s2} ${1.8 * s2},${1.8 * s2}c${.2 * s2},${-.8 * s2} ${.8 * s2},${-1.8 * s2} ${1.8 * s2},${-1.8 * s2}c${3.2 * s2},${-.4 * s2} ${4.2 * s2},${4.6 * s2} ${-1.8 * s2},${8.6 * s2}z" fill="none" stroke="${col2}" stroke-width="2.2" stroke-linejoin="round"/>`
      : m === 2 ? `<g class="sb-ch2" fill="none" stroke="${col2}" stroke-width="2"><circle class="sb-ch2" pathLength="1" cx="${x}" cy="${y}" r="${2 * s2}"/><path class="sb-ch2" pathLength="1" d="M${x},${y - 3 * s2}v${-3 * s2}M${x},${y + 3 * s2}v${3 * s2}M${x - 3 * s2},${y}h${-3 * s2}M${x + 3 * s2},${y}h${3 * s2}" stroke-linecap="round"/></g>`
      : `<path class="sb-ch2" pathLength="1" d="M${x - 6 * s2},${y + 2 * s2}l${3 * s2},${-4 * s2}l${3 * s2},${4 * s2}l${3 * s2},${-4 * s2}l${3 * s2},${4 * s2}" fill="none" stroke="${col2}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="5" y="5" width="90" height="90" rx="16" fill="${col}" fill-opacity=".2"/>` +
      `<rect class="sb-ch" pathLength="1" x="9" y="9" width="82" height="82" rx="13" fill="none" stroke="${col}" stroke-opacity=".85" stroke-width="2.6" stroke-dasharray="${m % 2 ? '7 5' : '1 0'}" stroke-linecap="round"/>` +
      motif(20, 21, .9) + motif(80, 80, .9) + `<path class="sb-ch" pathLength="1" d="M14,86q8,-6 14,0t14,0" fill="none" stroke="#fffaf0" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  }
  function addPaint(r, c, anim2) {
    const k = r * N + c; if (paintEls.has(k) || r < 0 || c < 0 || r >= N || c >= N) return;
    const el = document.createElement('div'); el.className = 'sb-pc' + (anim2 && !reduced ? ' sb-pnew' : '');
    el.style.left = (c / N * 100).toFixed(4) + '%'; el.style.top = (r / N * 100).toFixed(4) + '%';
    if (anim2 && !reduced) el.style.animationDelay = '0s';
    if (objs3d()) {                                      // rendret: ruta tones opp, og males så inn i gulvet
      paintEls.set(k, el);
      if (anim2 && !reduced) { el.innerHTML = spr3(STG.paintName(r, c)); paintL.appendChild(el); later(DUR(560), () => { paintFloor(); el.remove(); }, true); }
      else paintFloor();
      return;
    }
    el.innerHTML = paintSvg(r, c);
    paintL.appendChild(el); paintEls.set(k, el);
  }
  // malingen følger motorens state.paint (ikke under avspilling: da kommer den med «paint»-hendelsene)
  function syncPaint() {
    const P2 = S && S.paint;
    for (const [k, el] of paintEls) { const r = Math.floor(k / N), c = k % N; if (!P2 || !P2[r] || !P2[r][c]) { el.remove(); paintEls.delete(k); paintFloor(); } }
    if (P2) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (P2[r] && P2[r][c]) addPaint(r, c, false);
  }


  // ─────────── snø (state.snow: lag per rute, 1 eller 2) ───────────
  // Snøen tilhører ruta (som malingen): et mykt, hvitt teppe under figurene; to lag = tykkere fonn med driver.
  // Ryddes et lag: teppet «puffer» bort (CSS) og fnugg støver opp (fx.snow). Tegnes én gang per endring – null kostnad i ro.
  const snowEls = new Map();               // r*N+c -> {el, n}
  function snowBlob(cx, cy, rx, ry, amp, h, n = 16) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const j = 1 + amp * ((((h >>> (i % 24)) ^ (i * 2654435761 >>> 7)) & 255) / 255 - .5);
      pts.push([cx + rx * Math.sign(ca) * Math.pow(Math.abs(ca), .75) * j, cy + ry * Math.sign(sa) * Math.pow(Math.abs(sa), .75) * j]);
    }
    const mid = (a, b) => [((a[0] + b[0]) / 2).toFixed(1), ((a[1] + b[1]) / 2).toFixed(1)];
    let d = `M${mid(pts[n - 1], pts[0]).join(',')}`;
    for (let i = 0; i < n; i++) d += `Q${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${mid(pts[i], pts[(i + 1) % n]).join(',')}`;
    return d + 'Z';
  }
  function snowSvg(r, c, n) {
    const h = ((r * 31 + c * 17 + 7) * 2654435761) >>> 0, deep = n >= 2;
    let s = `<svg viewBox="0 0 100 100" aria-hidden="true">`;
    if (deep) {
      // to lag: høy fonn – hauger bak figuren (til sidene) og et tykt teppe med blå skyggekant
      const k = h % 2 ? 1 : -1;
      s += `<path d="${snowBlob(50 - 27 * k, 66, 20, 13, .14, h >>> 5, 10)}" fill="#8fa9c8"/>`;
      s += `<path d="${snowBlob(50, 82, 48, 17, .1, h)}" fill="#6f8bb0"/>`;
      s += `<path d="${snowBlob(50, 78, 48, 17, .1, h)}" fill="#a9c0da"/>`;
      s += `<path d="${snowBlob(46, 72, 33, 7, .16, h >>> 3, 12)}" fill="#c6d7e9"/>`;
    } else {
      // ett lag: tynt, mykt teppe på bakken
      s += `<path d="${snowBlob(50, 87, 46, 11, .12, h)}" fill="#6f8bb0"/>`;
      s += `<path d="${snowBlob(50, 84.5, 46, 11, .12, h)}" fill="#a3bad4"/>`;
      s += `<path d="${snowBlob(46, 80, 30, 4.6, .18, h >>> 3, 12)}" fill="#c0d2e6"/>`;
    }
    for (let i = 0; i < (deep ? 4 : 3); i++) {
      const x = 14 + ((h >>> (i * 5)) % 72), y = (deep ? 68 : 80) + ((h >>> (i * 5 + 3)) % (deep ? 22 : 12)), rr = (1.1 + ((h >>> i) % 3) * .35).toFixed(1);
      s += `<circle cx="${x}" cy="${y}" r="${rr}" fill="#e6f0fa"/>`;
    }
    // dybdemerke nede til høyre (ikke under snøkanten øverst, ikke bak hodet): ❄ = ett treff igjen, 2 = dyp fonn (to treff).
    // Større snøfnugg med mørk kant og små greiner, så de leses som ❄ og ikke som stjerner.
    const arm = 'M0,-8.4V8.4M-7.3,-4.2L7.3,4.2M-7.3,4.2L7.3,-4.2M-2.6,-6.6L0,-4.4L2.6,-6.6M-2.6,6.6L0,4.4L2.6,6.6';
    const flake = (x, y) => `<g transform="translate(${x},${y})"><path d="${arm}" stroke="#1c3561" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${arm}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`;
    s += deep ? `<circle cx="84" cy="84" r="14" fill="#1c3561" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><text x="84" y="91.200" text-anchor="middle" font-size="20" font-weight="900" font-family="inherit" fill="#fff">2</text>` : `<circle cx="85" cy="85" r="12" fill="#1c3561" fill-opacity=".75" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"/>${flake(85, 85)}`;
    return s + '</svg>';
  }
  function setSnow(r, c, n, how) {
    const k = r * N + c, cur = snowEls.get(k);
    if (cur && cur.n === n && !how) return;
    if (objs3d()) {                                      // rendret: snøen ligger i gulvet; laget som går, puffer bort
      if (!n && !cur) return;
      if (cur && cur.el) cur.el.remove();
      if (cur && how && !reduced) {
        const el = document.createElement('div'); el.className = 'sb-sn sb-sgo'; el.style.left = (c / N * 100).toFixed(4) + '%'; el.style.top = (r / N * 100).toFixed(4) + '%';
        el.innerHTML = spr3(STG.snowName(r, c, cur.n)); snowL.appendChild(el); later(DUR(620), () => el.remove(), true);
      }
      if (n) snowEls.set(k, { el: null, n }); else snowEls.delete(k);
      paintFloor(); return;
    }
    if (!n) {
      if (!cur) return;
      snowEls.delete(k);
      if (how && !reduced) { cur.el.classList.add('sb-sgo'); later(DUR(620), () => cur.el.remove(), true); }
      else cur.el.remove();
      return;
    }
    let el = cur && cur.el;
    if (!el) { el = document.createElement('div'); el.className = 'sb-sn'; el.style.left = (c / N * 100).toFixed(4) + '%'; el.style.top = (r / N * 100).toFixed(4) + '%'; snowL.appendChild(el); }
    el.innerHTML = snowSvg(r, c, n);
    if (how && !reduced) { el.classList.remove('sb-sdig'); void el.offsetWidth; el.classList.add('sb-sdig'); }
    snowEls.set(k, { el, n });
  }
  function syncSnow() {
    const Sn = S && S.snow;
    for (const [k] of snowEls) { const r = Math.floor(k / N), c = k % N; if (!Sn || !Sn[r] || !(Sn[r][c] > 0)) setSnow(r, c, 0); }
    if (Sn) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (Sn[r] && Sn[r][c] > 0) setSnow(r, c, Math.min(2, Sn[r][c]));
  }
  // ─────────── rendret gulv og ramme (stage.js) ───────────
  const floorCv = document.createElement('canvas'), rimCv = document.createElement('canvas');
  let floorT = 0, rimKey = '', rimW = 0, rimName = '';
  const objs3d = () => STG.stageOn() && STG.objOn();
  const spr3 = name => `<svg viewBox="0 0 100 100" overflow="visible" aria-hidden="true">${spr(name)}</svg>`;
  // samles til ett bilde: mange ruter kan endres i samme steg
  function paintFloor(now) {
    if (!objs3d() || !N) return;
    if (now) { cancelAnimationFrame(floorT); floorT = 0; paintFloorNow(); }
    else if (!floorT) floorT = requestAnimationFrame(() => { floorT = 0; paintFloorNow(); });
  }
  function paintFloorNow() {
    const w = boardEl.clientWidth; if (!w || !S || destroyed) return;
    const snow = new Map(); for (const [k, v] of snowEls) snow.set(k, v.n);
    const paint = new Map(); for (const [k, el] of paintEls) if (!el.isConnected || !el.classList.contains('sb-pnew')) paint.set(k, 1);
    STG.drawFloor(floorCv, { well: w, N, dark: STG.isDark(), winter, doors: S.doors, isVoid, paint, snow, name: rimW ? rimName : '', rim: rimW, font: getComputedStyle(boardEl).fontFamily });
    STG.show(bg, floorCv);
  }
  // «de siste få»: glitter på rutene som mangler (maling/snø) og en pil under kolonnen til de siste reisende
  let fewKey = '';
  function syncFew() {
    let L = [];
    try { L = typeof ENG.lastFewCells === 'function' && S ? ENG.lastFewCells(S) : S && Array.isArray(S.lastFew) ? S.lastFew : []; } catch (e) { L = []; }
    const key = N + ':' + L.map(x => x.join(',')).join(';');
    if (key === fewKey) return;
    fewKey = key;
    const pc = v => (v / N * 100).toFixed(4) + '%';
    const tw = c => `<svg viewBox="-6 -6 12 12" aria-hidden="true"><path d="M0,-6Q.9,-.9 6,0Q.9,.9 0,6Q-.9,.9 -6,0Q-.9,-.9 0,-6Z" fill="${c}"/></svg>`;
    let h = '';
    const homeCols = new Set();
    L.forEach(([r, c, kind], i) => {
      if (kind === 'home') { homeCols.add(c); return; }
      if (!(r >= 0 && c >= 0 && r < N && c < N)) return;
      const d = (-(i * .53) % 1.9).toFixed(2), col = kind === 'snow' ? '#ffffff' : '#fff6c2';
      h += `<div class="sb-few${kind === 'snow' ? ' sb-fs' : ''}" style="left:${pc(c)};top:${pc(r)}"><u style="animation-delay:${(-(i * .37) % 1.3).toFixed(2)}s"></u>` +
        `<i style="left:8%;top:6%;animation-delay:${d}s">${tw(col)}</i><i style="right:6%;bottom:10%;animation-delay:${(d - .95).toFixed(2)}s">${tw(kind === 'snow' ? '#cfe6ff' : '#ffd36e')}</i></div>`;
    });
    for (const c of homeCols) h += `<div class="sb-fewh" style="left:${pc(c)}"><b>${hasSpr('stageo.arrow') ? sprSvg('stageo.arrow') : `<svg viewBox="0 0 20 14" aria-hidden="true"><path d="M2,2L10,11L18,2" fill="none" stroke="#2a1d2e" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M2,2L10,11L18,2" fill="none" stroke="#ffd36e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`}</b></div>`;
    fewL.innerHTML = h;
  }
  // skvett (engine 'splash'): en dråpebue fra ruta som ble tømt til naboruta som blir ren / malt
  async function playSplash(ev) {
    const cells = ev.cells || [], from = ev.from || [], snow = ev.goal === 'snow';
    cells.forEach(([r, c], i) => {
      const f = from[i] || [r, c];
      later(DUR(i * 50), () => {
        const col = snow ? '#e9f4ff' : PAINT_COLS[(r * 7 + c * 3) % PAINT_COLS.length];
        if (snow) FX.snow((f[1] + c + 1) / 2, (f[0] + r + 1) / 2, 8, { power: .8 }); else FX.burst((f[1] + c + 1) / 2, (f[0] + r + 1) / 2, col, { n: 8, radius: 22, power: .8 });
        if (!reduced) {
          const el = document.createElement('div'); el.className = 'sb-splat'; el.style.left = (c / N * 100).toFixed(4) + '%'; el.style.top = (r / N * 100).toFixed(4) + '%';
          el.style.setProperty('--c', col); el.innerHTML = '<i></i>'; marks.appendChild(el); marks.classList.remove('sb-hide');
          later(700, () => el.remove(), true);
        }
      }, true);
    });
    if (cells.length) { (A_().splash || A_().pop || (() => {}))(cells.length); }
    await wait(cells.length ? 120 + cells.length * 50 : 0);
  }
  async function playSnow(ev) {
    const cells = ev.cells || [];
    cells.forEach(([r, c, left], i) => {
      const go = () => { setSnow(r, c, Math.max(0, left | 0), true); FX.snow(c + .5, r + .7, left ? 7 : 11, { power: left ? .7 : 1 }); };
      if (!reduced && cells.length > 1) later(DUR(i * 28), go, true); else go();
    });
    if (cells.length) A_().snow?.(cells.length);
    await wait(cells.length ? 40 : 0);
  }
  // snømannen treffes: rister og «pomfer»; ved 0 smelter den ned i en dam og forsvinner
  async function playSnowman(ev) {
    let n = 0, melt = 0;
    (ev.tileIds || []).forEach((id, j) => {
      const left = (ev.left || [])[j] | 0, rc = cellOf.get(id) || (ev.cells && ev.cells[j]); if (!rc) return;
      const [r, c] = rc, t = view[r] && view[r][c];
      const sp = sprites.get(id); if (!sp) return;
      n++;
      if (t && t.id === id) { t.snowman = left; sp.tile = t; } else sp.tile = { ...sp.tile, snowman: left };
      FX.snow(c + .5, r + .45, left ? 9 : 16, { power: left ? .8 : 1.1 });
      if (left > 0) {
        sp.key = '';
        anim(sp, 420, (k, s, local) => {
          s.x = c; s.y = r;
          const w = Math.sin(local / 420 * Math.PI * 3) * (1 - k);
          s.rot = w * 9; s.qx = 1 + .08 * (1 - k) * Math.abs(w); s.qy = 1 - .06 * (1 - k) * Math.abs(w);
          return [svgOf(s.tile, {})];
        }, { then: s => { s.rot = 0; s.qx = s.qy = 1; } });
        return;
      }
      melt++;
      if (t && t.id === id) view[r][c] = null;
      sp.dying = true;
      if (j < 2) later(DUR(140), () => FX.float(c + .5, r + .2, 'Melted!'));
      anim(sp, 640, (k, s, local) => {
        s.x = c; s.y = r + .18 * smooth(k); s.z = 5;
        s.qy = 1 - .82 * smooth(k); s.qx = 1 + .35 * smooth(k);
        s.op = 1 - smooth((k - .55) / .45);
        return [svgOf(s.tile, {})];
      }, { kill: true });
    });
    reindex();
    if (n) A_().snowman?.(melt ? 0 : 1);
    await wait(n ? (melt ? 420 : 260) : 0);
  }

  // ─────────── klokke og ventetid ───────────
  // tempo: lange kaskader (5+) spilles gradvis raskere, så en runde aldri drar ut (alt beholder sin rekkefølge og form)
  // I tillegg: etter LONG_AFTER ms avspilling i én runde går tempoet jevnt opp (maks LONG_MAX), så lange runder kortes ned.
  let tempo = 1, playT0 = 0;
  const LONG_AFTER = 3500, LONG_RATE = 0.3, LONG_MAX = 1.9;
  function longBoost() {
    if (!playT0) return 1;
    const el = (performance.now() - playT0) - LONG_AFTER;
    return el > 0 ? Math.min(LONG_MAX, 1 + el / 1000 * LONG_RATE) : 1;
  }
  let userTempo = 1;                       // spilleren trykker under avspillingen: ×2
  let fastTempo = opts.fast ? 1.6 : 1;     // innstillingen «Fast playback»: ×1,6 på all avspilling
  let paused = false, pausedAt = 0;        // pausemenyen: klokka, lagene og CSS-animasjonene står stille
  // Rask avspilling: spillerens eget treff (første steg) i vanlig fart; påfyll og kaskader etter det ×1,6 (hiTempo).
  // En effekt spilleren har sett mange ganger (≥ 10, se famSeen) får en kortere utgave (famTempo, uten sakte film).
  const HI_TEMPO = 1.6, FAM_TEMPO = 1.3, FAM_AFTER = 10;
  let hiTempo = 1, famTempo = 1;
  function speed() {
    const tp = Math.max(tempo, longBoost(), hiTempo) * famTempo * userTempo * (busy ? fastTempo : 1);
    if (reduced) return tp;
    if (fx && typeof fx.timeScale === 'function') { const s = +fx.timeScale(); if (s > 0) return s * tp; }
    return ownSlow * tp;
  }
  let skipping = false;
  // hvor mange ganger spilleren har sett en effekt (før denne). opts.seenCount(key) kan gi tallet fra lagringen;
  // ellers en egen liten teller i localStorage ('skyv-fxseen' – ikke en del av lagringen, ingenting går tapt).
  let seenMap = null, seenDirty = false;
  function famSeen(key) {
    try { if (typeof opts.seenCount === 'function') { const n = opts.seenCount(key); if (n != null && isFinite(n)) return n | 0; } } catch (e) {}
    if (!seenMap) { try { seenMap = JSON.parse(localStorage.getItem('skyv-fxseen') || '{}') || {}; } catch (e) { seenMap = {}; } if (typeof seenMap !== 'object' || Array.isArray(seenMap)) seenMap = {}; }
    const n = seenMap[key] | 0; seenMap[key] = Math.min(999, n + 1); seenDirty = true;
    return n;
  }
  function saveSeen() { if (!seenDirty || !seenMap) return; seenDirty = false; try { localStorage.setItem('skyv-fxseen', JSON.stringify(seenMap)); } catch (e) {} }
  // tidtakere på brettets klokke (følger sakte film, tempo og pause). must: kjøres også ved hopp over (opprydding)
  const btimers = [];
  function later(ms, fn, must = false) { btimers.push({ at: T + Math.max(0, ms), fn, must }); if (idleTimer) kick(); }
  function wait(ms) {
    ms = DUR(ms);
    if (ms <= 0 || skipping) return Promise.resolve();
    if (idleTimer) kick();
    return new Promise(res => waiters.push({ at: T + ms, res }));
  }
  function setSlow(on, factor = 0.6) {
    if (reduced) return;
    slowOn = on;
    ownSlow = on ? factor : 1;
    if (fx && fx.slowmo) { if (on) fx.slowmo(factor, 60000); else fx.slowmo(1, 0); }
  }
  // glød bak figurene (superkombo): fn(T) -> {s, op} eller null (ferdig)
  let glow = null;
  function setGlow(x, y, col, fn) {
    if (!glow) { const el = document.createElement('div'); el.className = 'sb-glow'; glowL.appendChild(el); glow = { el }; }
    glow.fn = fn;
    const el = glow.el, d = 3.2;
    el.style.left = ((x - d / 2) / N * 100).toFixed(3) + '%'; el.style.top = ((y - d / 2) / N * 100).toFixed(3) + '%';
    el.style.width = el.style.height = (d / N * 100).toFixed(3) + '%';
    el.style.background = `radial-gradient(circle, #fffbe6 0%, ${lightHex(col)}dd 24%, ${col}55 46%, ${col}00 70%)`;
  }
  // kaskadevarme: et gyllent lys fra kanten av brettet som blir sterkere for hvert ledd (bare gjennomsiktighet endres)
  let heatEl = null;
  function setHeat(lv) {
    if (reduced) return;
    if (!heatEl) { if (!lv) return; heatEl = document.createElement('div'); heatEl.className = 'sb-heat'; glowL.appendChild(heatEl); void heatEl.offsetWidth; }
    heatEl.style.opacity = lv ? Math.min(1, .22 + (lv - 2) * .2).toFixed(2) : '0';
  }
  function clearGlow() { if (glow) { glow.el.remove(); glow = null; } }
  function setZoom(s, x, y) {        // x,y i celle-enheter (senter)
    if (reduced) s = 1;
    if (idleTimer) kick();
    zoom.ts = s; if (x != null) { zoom.tx = clamp(x / N, .2, .8); zoom.ty = clamp(y / N, .2, .8); }
  }

  // ─────────── sprites ───────────
  // Hver figur: div.sb-tile med lagene  .sb-db (pynt bak) · canvas.sb-lo (skygge+bein) · canvas.sb-hi (kropp+hode, puster med
  // CSS) · canvas.sb-ov (kasse o.l.) · .sb-df (CSS-animert pynt foran: z z z, sky, glitter). SVG-ene bygges bare på nytt
  // når posen faktisk endres; pust, z-er, sky og glitter går på kompositoren.
  const SPRITE_HTML = '<div class="sb-db"></div><canvas class="sb-lo" aria-hidden="true"></canvas><div class="sb-hw"><canvas class="sb-hi" aria-hidden="true"></canvas></div><div class="sb-df"></div>';
  function holder(el) {
    const c = el.children;
    return { el, db: c[0], loEl: TC.makeLayer(c[1], [28, 66, 72, 102]), hiEl: TC.makeLayer(c[2].firstChild, [22, 4, 78, 82]), ovEl: null, df: c[3], bl: false, lo: null, hi: null, ov: null, dk: '' };
  }
  function makeSprite(tile) {
    const el = document.createElement('div'); el.className = 'sb-tile';
    el.style.width = el.style.height = (100 / N) + '%';
    el.innerHTML = SPRITE_HTML;
    tilesL.appendChild(el);
    // pust: egen takt per figur (3,2–4,4 s), tilfeldig fase
    const h = (tile.id * 2654435761) >>> 0;
    // pass 8: takt og fase settes rett på det pustende laget – som arvede variabler på ruta regnet hver endring om
    // stilen til alle figurdelene under (18 000 elementer hver gang et skyv ble sluppet)
    const hw = el.children[2];
    hw.style.animationDuration = (3.2 + (h % 1000) / 1000 * 1.2).toFixed(2) + 's';
    hw.style.animationDelay = (-((h >>> 10) % 4000) / 1000).toFixed(2) + 's';
    const bk = (h >>> 7) % BK_GROUPS;                     // blunkegruppe (se blinkTick)
    const sp = { id: tile.id, tile, ...holder(el), x: 0, y: 0, rot: 0, sc: 1, op: 1, z: 0,
      parts: null, tf: '', ops: '', zs: '', facing: 'F', turn: null, anim: null, dying: false, walk: 0, rope: -1, ghost: null,
      key: '', lean: 0, qx: 1, qy: 1, ox: 0, oy: 0, br: '', place: true, bk };
    sprites.set(tile.id, sp);
    return sp;
  }
  function killSprite(sp) {
    if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    sp.el.remove(); sprites.delete(sp.id);
    life.stop(sp.id);
  }
  // siste kall til svgOf (anim-funksjonene) – så brettet vet hvilken pose som ble tegnet (glatte overganger)
  let lastCall = null, holdDraw = null;   // holdDraw: runAnim vil bare ha plassen – posen huskes, men tegnes ikke
  function svgOf(tile, pose, side, dir, raw) {
    lastCall = { tile, pose, side: !!side, raw: !!raw };
    if (holdDraw) return holdDraw;
    let p = tileSvg(tile, pose, T / 1000, { look: lookOf(tile), side: !!side, dir: dir || 1, raw: !!raw, parts: true });
    if (bday) p = withBday(tile, pose, side, dir, p);
    if (friend && tile && tile.id === friend.id && p) p = { ...p, deco: { ...(p.deco || {}), friend: friend.name } };
    return p;
  }
  const withOv = (p, extra) => (extra ? { ...p, ov: p.ov + extra } : p);
  // pynt (z z z, sky, glitter, sirkusring) som HTML-elementer med CSS-animasjon; bygges bare når settet endres
  function setDeco(h, deco, seedId) {
    const z = deco && deco.zzz, cl = deco && deco.cloud, gl = deco && deco.glitter, rg = deco && deco.ring, bd = deco && !deco.balloon && deco.bday, bl = deco && (deco.balloon || bd), ra = deco && deco.rare, spk = deco && deco.sp;
    const fr = deco && deco.friend;
    const key = (z ? 'z' : '') + (cl ? 'c' : '') + (gl ? 'g' : '') + (rg ? 'r' : '') + (bd ? 'B' : bl ? 'b' + bl[2] : '') + (ra ? 'R' : '') + (spk ? 's' + spk : '') + (fr ? 'F' + fr : '') + (deco && hasSpr('fx.z') ? '+' : '') + (bl && hasSpr('wearx.bal') ? '*' : '');
    if (key !== h.dk) {
      h.dk = key;
      const ph = ((seedId * 7919) % 1000) / 1000;
      let f = '';
      if (z) for (let i = 0; i < 3; i++) f += `<div class="sb-z" style="animation-delay:${(-(i / 3 + ph) * 2.381).toFixed(2)}s">${DECO.z}</div>`;
      if (cl) f += `<div class="sb-cl" style="animation-delay:${(-ph * 3.49).toFixed(2)}s"><i style="animation-delay:${(-ph * 1.7).toFixed(2)}s">${DECO.cloud}<span class="sb-rain" style="animation-delay:${(-ph * 1.857).toFixed(2)}s">${DECO.rain}</span></i></div>`;
      if (gl) GLIT.forEach(([dx, dy], i) => { f += `<div class="sb-tw" style="--x:${50 + dx};--y:${50 + dy};animation-delay:${(-(i * 2.3 + seedId % 7) / 3.1).toFixed(2)}s">${DECO.twinkle(i % 2 ? '#fff3b0' : '#ffffff')}</div>`; });
      // sjelden figur: tre små gullglimt rundt hodet (rolig takt), så spilleren legger merke til den
      if (ra) RARE_GLIT.forEach(([x, y], i) => { f += `<div class="sb-tw sb-rt" style="--x:${x};--y:${y};animation-delay:${(-(i * 1.13 + ph * 3.4)).toFixed(2)}s">${DECO.twinkle(i % 2 ? '#ffe27a' : '#fff6c2')}</div>`; });
      if (bd) {
        f += `<div class="sb-bal sb-bdb"><i>${BDAY_BALLOON}</i></div>`;
        // bursdagsbarnet: rosa og gylne glimt rundt hodet (ingen konfetti)
        BDAY_GLIT.forEach(([x, y], i) => { f += `<div class="sb-tw sb-rt" style="--x:${x};--y:${y};animation-delay:${(-(i * .9 + ph * 2.4)).toFixed(2)}s">${DECO.twinkle(i % 2 ? '#ffd36e' : '#ff8fc8')}</div>`; });
      } else if (bl && DECO.balloon) f += `<div class="sb-bal" style="animation-delay:${(-ph * 2.9).toFixed(2)}s"><i>${DECO.balloon(bl[2])}</i></div>`;
      if (fr) f += `<div class="sb-ftag">${escapeHtml(fr)}</div>`;
      h.df.innerHTML = f;
      h.db.innerHTML = (spk ? `<div class="sb-spg sb-k-${spk}" style="animation-delay:${(-ph * 2.6).toFixed(2)}s"></div>` : '') + (rg ? `<div class="sb-ring">${DECO.ring}</div>` : '');
      h.zx = h.zy = h.gy = h.rx = h.ry = h.bx = h.by = null;
      if (rg) { const e = h.db.querySelector('.sb-ring'); h.dbRing = e; } else h.dbRing = null;
    }
    if (bl && (Math.abs(bl[0] - (h.bx ?? -99)) > .3 || Math.abs(bl[1] - (h.by ?? -99)) > .3)) { h.bx = bl[0]; h.by = bl[1]; h.df.style.setProperty('--bx', bl[0].toFixed(1)); h.df.style.setProperty('--by', bl[1].toFixed(1)); }
    if (z && (z[0] !== h.zx || Math.abs(z[1] - h.zy) > .6)) { h.zx = z[0]; h.zy = z[1]; h.df.style.setProperty('--zx', z[0]); h.df.style.setProperty('--zy', z[1].toFixed(1)); }
    if (gl && Math.abs(gl[1] - 50 - (h.gy ?? 0)) > .05) { h.gy = gl[1] - 50; h.df.style.transform = h.gy ? `translateY(${h.gy.toFixed(1)}%)` : ''; }
    if (rg && (Math.abs(rg[0] - (h.rx ?? -1)) > .05 || Math.abs(rg[1] - (h.ry ?? -1)) > .05)) { h.rx = rg[0]; h.ry = rg[1]; const e = h.dbRing; if (e) { e.style.setProperty('--x', rg[0].toFixed(1)); e.style.setProperty('--y', rg[1].toFixed(1)); } }
  }
  // pass 9 (ytelse): lagene er <canvas>, malt fra de samme SVG-strengene (tilecanvas.js). Et poseskifte gir ingen DOM-
  // endring, ingen stil og ingen layout; tegninger som kommer igjen (gange, blunk) hentes som ferdige bilder.
  // Innhold canvas-maleren ikke kjenner vises som <svg> i samme lag, som før.
  const tileW = () => boardW() / N, layerDpr = () => dprC || (dprC = Math.min(3, Math.max(1, window.devicePixelRatio || 1)));
  let dprC = 0;
  function setLayer(L, str, shut) { const c = TC.show(L, str, tileW(), layerDpr(), shut, false, busy || !!drag); if (c) spend(c); }
  // lag som sjelden brukes (kasse o.l.) lages først når de trengs
  function lateLayer(h, key, cls, before) {
    if (h[key]) return h[key];
    const cv = document.createElement('canvas'); cv.className = cls; cv.setAttribute('aria-hidden', 'true'); h.el.insertBefore(cv, before);
    return (h[key] = TC.makeLayer(cv, [16, 40, 84, 100]));
  }
  // ny størrelse, ny skjermtetthet eller tapt canvas: samme tegninger i ny oppløsning
  function repaintLayers(lost) {
    dprC = 0; if (!N) return;
    for (const sp of sprites.values()) for (const h of [sp, sp.ghost]) if (h) for (const [k, s, shut] of [['loEl', h.lo], ['hiEl', h.hi, h.bl], ['ovEl', h.ov], ['prEl', h.prs]]) if (h[k] && s != null) { if (lost) h[k].str = null; TC.show(h[k], s, tileW(), layerDpr(), shut); }
  }
  function setParts(h, p, seedId) {
    if (!p) return;
    if (p.lo !== h.lo) { h.lo = p.lo; setLayer(h.loEl, p.lo); }
    if (p.hi !== h.hi) { h.hi = p.hi; setLayer(h.hiEl, p.hi, h.bl); }
    if (p.ov !== h.ov) { h.ov = p.ov; if (p.ov || h.ovEl) setLayer(lateLayer(h, 'ovEl', 'sb-ov', h.df), p.ov); }
    setDeco(h, p.deco, seedId);
  }
  // pust av/på (og dyp søvnpust for sovende) – byttes bare når det endres
  function setBreath(sp) {
    const want = reduced || sp.tile.snowman ? '' : sp.tile.sleep ? 'd' : 'b';
    if (want === sp.br) return;
    sp.br = want;
    sp.el.classList.toggle('sb-br', !!want); sp.el.classList.toggle('sb-deep', want === 'd');
  }
  // rekvisitter fra livet (noter, bobler, «hic» …): eget lite SVG-lag, bygges bare når innholdet endres
  function setProps(sp, list) {
    const str = list && list.length ? propSvg(list) : '';
    if (str === (sp.prs || '')) return;
    sp.prs = str;
    if (!sp.prEl) {
      if (!str) return;
      lateLayer(sp, 'prEl', 'sb-pr', null);
    }
    TC.show(sp.prEl, str, tileW(), layerDpr(), false, true); spend(1);
  }
  // Vending: forfra (0°) ↔ fra siden (R 90°, L −90°) roterer kroppen gjennom 3/4-tegningene (22,5°-trinn, figures
  // kvantiserer og gjenbruker dem); R ↔ L snur om forfra. Brytes en vending, starter den nye fra vinkelen den var i.
  const FACE_ANG = { F: 0, R: 90, L: -90 };
  function turnParts(sp, q, face) {
    const t = sp.tile;
    return tileSvg(t, { ang: q, face: t.sleep ? 'sleep' : t.stubborn ? 'stubborn' : face, straight: true }, T / 1000, { look: lookOf(t), parts: true, raw: true });
  }
  // Skriv en sprite til DOM. facing: 'F' forfra, 'L'/'R' fra siden. Bytte mellom dem = kort vending (150 ms, R↔L 240 ms).
  function paint(sp, parts, facing = 'F') {
    if (facing !== sp.facing) {
      if (!reduced && sp.parts) {
        const a0 = sp.turn ? sp.turn.cur : FACE_ANG[sp.facing], a1 = FACE_ANG[facing];
        const f = sp.dp && !sp.dps && sp.dp.face;
        sp.turn = { t0: T, dur: Math.abs(a1 - a0) > 100 ? 240 : 150, from: sp.shown || sp.parts, a0, a1, cur: a0, face: f && f !== 'blink' ? f : 'happy' };
      }
      sp.facing = facing;
    }
    let out = parts;
    if (sp.turn) {
      const tn = sp.turn, k = (T - tn.t0) / tn.dur;
      if (k >= 1) sp.turn = null;
      else {
        const a = tn.a0 + (tn.a1 - tn.a0) * smooth(k), q = Math.round(a / 22.5) * 22.5;
        tn.cur = a;
        out = q === tn.a1 ? parts : q === tn.a0 && tn.a0 % 90 === 0 ? tn.from : turnParts(sp, q, tn.face);
      }
    }
    if (out !== sp.shown) { sp.shown = out; setParts(sp, out, sp.id); }
    if (lastCall && lastCall.tile.id === sp.tile.id) { sp.dp = lastCall.pose; sp.dps = lastCall.side; }
    sp.parts = parts;
    let tf = `translate(${((sp.x + sp.ox) * 100).toFixed(2)}%,${((sp.y + sp.oy) * 100).toFixed(2)}%)`;
    // vekt-skift/skvis rundt føttene (46 % under midten)
    if (sp.lean || sp.qx !== 1 || sp.qy !== 1) {
      tf += ' translate(0,46%)';
      // 0,1° / 0,002 er under en tidels piksel på en figur: færre stilendringer i tomgang
      if (sp.lean) tf += ` rotate(${sp.lean.toFixed(1)}deg)`;
      if (sp.qx !== 1 || sp.qy !== 1) tf += ` scale(${(Math.round(sp.qx * 500) / 500).toFixed(3)},${(Math.round(sp.qy * 500) / 500).toFixed(3)})`;
      tf += ' translate(0,-46%)';
    }
    if (sp.rot) tf += ` rotate(${sp.rot.toFixed(2)}deg)`;
    if (sp.sc !== 1) tf += ` scale(${sp.sc.toFixed(3)},${sp.sc.toFixed(3)})`;
    // rolig tomgang: CSS glir mellom bildene (kort), og et vekt-skift glir hele veien til målet (langt)
    // ny plass (ny figur, setState): transformen skrives først uten overgang – ellers glir figuren dit fra øverst til venstre
    const ease = calmNow && !sp.anim && !(sp.place && tf !== sp.tf) ? (sp.soft ? 2 : 1) : 0;
    sp.place = false;
    if (ease !== (sp.ease | 0)) { sp.ease = ease; sp.el.classList.toggle('sb-ease', ease === 1); sp.el.classList.toggle('sb-soft', ease === 2); spend(2); }
    if (tf !== sp.tf) { sp.tf = tf; sp.el.style.transform = tf; spend(1); }
    // reisende i øverste rad: ballongen vippes ut til siden, så den ikke klippes av brettkanten
    const ftb = !!(friend && sp.id === friend.id && sp.y + sp.oy < .55);
    if (ftb !== !!sp.ftb) { sp.ftb = ftb; sp.el.classList.toggle('sb-ftb', ftb); }
    const btop = sp.tile.home && sp.y + sp.oy < .55 ? (sp.x + sp.ox > N - 1.5 ? 'l' : 'r') : '';
    if (btop !== (sp.btop || '')) { sp.btop = btop; sp.el.classList.toggle('sb-btop', btop === 'r'); sp.el.classList.toggle('sb-btopl', btop === 'l'); spend(1); }
    const op0 = sp.op * (sp.dim ?? 1), op = op0 >= 0.999 ? '' : Math.max(0, op0).toFixed(3);
    if (op !== sp.ops) { sp.ops = op; sp.el.style.opacity = op; spend(1); }
    const z = String(Math.round(sp.z || (10 + sp.y * 2 + (sp.over || 0))));   // over: holder i naboens fot (figures.js)
    if (z !== sp.zs) { sp.zs = z; sp.el.style.zIndex = z; spend(1); }
    setBreath(sp);
    if (sp.ghost) paintGhost(sp);
  }
  // wrap-kopi under dra (samme figur, annen plass)
  function paintGhost(sp) {
    const g = sp.ghost;
    // skyggen utenfor brettet (ikke synlig) får ikke ny tegning før den kommer inn igjen
    const off = g.x <= -1 || g.x >= N || g.y <= -1 || g.y >= N;
    if (!off && g.shown !== sp.shown) { g.shown = sp.shown; setParts(g, sp.shown, sp.id); }
    // alt etter grunnflyttingen (vekt-skift/skvis med sine translate(0,±46%), vipp, skala) – før ble bare halen fra
    // siste « scale» kopiert, så den åpnende translate(0,46%) manglet og kopien sto en halv rute for høyt
    const tf = `translate(${(g.x * 100).toFixed(2)}%,${(g.y * 100).toFixed(2)}%)` + sp.tf.slice(sp.tf.indexOf(')') + 1);
    if (tf !== g.tf) { g.tf = tf; g.el.style.transform = tf; }
    if (g.zs !== sp.zs) { g.zs = sp.zs; g.el.style.zIndex = sp.zs; }
    if (g.br !== sp.br) { g.br = sp.br; g.el.className = sp.el.className; g.el.classList.remove('sb-bl', 'sb-ease', 'sb-soft'); /* ingen CSS-glid på wrap-kopien: den hopper fra kant til kant */ ghostBreath(sp); }
  }
  // wrap-kopien puster i takt med figuren (samme takt, fase og – under dra – samme frosne utstrekning)
  function ghostBreath(sp) {
    const a = sp.el.children[2].style, b = sp.ghost.el.children[2].style;
    b.animationDuration = a.animationDuration; b.animationDelay = a.animationDelay; b.transform = a.transform;
  }
  function addGhost(sp) {
    if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    const el = document.createElement('div'); el.className = 'sb-tile';
    el.style.width = el.style.height = (100 / N) + '%';
    el.innerHTML = SPRITE_HTML;
    tilesL.appendChild(el);
    sp.ghost = { ...holder(el), x: -10, y: -10, shown: null, tf: '', br: null };
  }
  function anim(sp, dur, fn, o = {}) {
    if (sp.anim && sp.anim.ownGhost && sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }   // avbrutt glid over kanten
    life.stop(sp.id);
    if (idleTimer) kick();
    sp.anim = { ownGhost: !!o.ownGhost, t0: T + DUR(o.delay || 0), dur: DUR(dur), fn, kill: !!o.kill, cues: (o.cues || []).map(c => ({ at: DUR(c.at), fn: c.fn, done: false })), then: o.then };
  }

  // ─────────── oppsett / tilstand ───────────
  function reindex() {
    cellOf = new Map();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = view[r][c]; if (t) cellOf.set(t.id, [r, c]); }
    viewVer++; poseDirty = true;
  }
  // tomme ruter er ikke bare hull: en dam med vannlilje eller et lite blomsterbed (vinter: islagt dam / snødekt bed)
  function holeSvg(r, c) {
    const h = ((r * 73 + c * 37 + 11) * 2654435761) >>> 0, pond = (r + c + (h >>> 9)) % 3 !== 0, k = (h >>> 3) % 2 ? 1 : -1;
    const rim = (fill, op = 1) => { let t = ''; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + (h % 7) * .1, x = 50 + Math.cos(a) * 39, y = 52 + Math.sin(a) * 35; t += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(8 + (h >>> i) % 4).toFixed(1)}" ry="6.4" fill="${fill}" fill-opacity="${op}"/>`; } return t; };
    let s = '<svg viewBox="0 0 100 100" aria-hidden="true">';
    s += `<ellipse cx="50" cy="55" rx="43" ry="38" fill="#000" fill-opacity=".28"/>`;            // myk skygge rundt
    if (pond) {
      if (winter) {
        s += rim('#e9f1fb') + `<ellipse cx="50" cy="52" rx="35" ry="30" fill="#bfdcf2"/><ellipse cx="50" cy="49" rx="35" ry="27" fill="#dbeefb"/>` +
          `<path d="M${30 + 6 * k},44l12,6l-4,10M${54 - 4 * k},38l8,10l12,-2M44,62l10,-4" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="38" cy="41" rx="9" ry="3" fill="#fff" fill-opacity=".8"/>` +
          `<path d="M14,52q8,-10 18,-6q6,-8 14,-3" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      } else {
        s += rim('#8d8597') + rim('#b7aec2', .9).replace(/cy="([\d.]+)"/g, (m0, y) => `cy="${(+y - 1.6).toFixed(1)}"`) +
          `<ellipse cx="50" cy="53" rx="35" ry="30" fill="#1f4f86"/><ellipse cx="50" cy="55" rx="33" ry="27" fill="#2f78c4"/><ellipse cx="50" cy="58" rx="27" ry="20" fill="#3f93de"/>` +
          `<ellipse cx="50" cy="43" rx="30" ry="9" fill="#0b2a52" fill-opacity=".35"/>` +                 // indre skygge under kanten
          `<ellipse cx="${50 - 12 * k}" cy="64" rx="9" ry="3.2" fill="none" stroke="#bfe3ff" stroke-opacity=".55" stroke-width="1.4"/><ellipse cx="${50 - 12 * k}" cy="64" rx="15" ry="5.4" fill="none" stroke="#bfe3ff" stroke-opacity=".25" stroke-width="1.2"/>` +
          `<g transform="translate(${50 + 12 * k},55)"><path d="M0,0L9,-3A10,8 0 1 1 9,3Z" fill="#3fae5a" transform="rotate(${k * 30})"/><circle cx="-2" cy="-3" r="3.6" fill="#ff8fc8"/><circle cx="-2" cy="-3" r="1.5" fill="#fff3b0"/></g>`;
      }
    } else {
      s += `<ellipse cx="50" cy="53" rx="37" ry="32" fill="#5b3a26"/><ellipse cx="50" cy="51" rx="35" ry="29" fill="#7a5034"/>` +
        `<path d="M24,60q6,-3 12,0M44,68q6,-3 12,0M60,50q6,-3 12,0" stroke="#5b3a26" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      if (winter) s += `<path d="M14,50q6,-14 20,-8q8,-10 18,-4q10,-8 20,0q10,-4 14,8q4,16 -8,22q-14,8 -30,6q-20,0 -30,-8q-8,-6 -4,-16Z" fill="#f2f7ff"/><ellipse cx="38" cy="44" rx="10" ry="3" fill="#fff"/>` +
        `<g transform="translate(${50 + 10 * k},40)"><path d="M0,10V2" stroke="#4d8a3d" stroke-width="2"/><circle r="3.4" fill="#e8456b"/><ellipse cx="0" cy="-2.6" rx="4.4" ry="2" fill="#fff"/></g>`;
      else {
        const fl = [[34, 46, '#ff6f91'], [52, 38, '#ffd23f'], [66, 54, '#a46cf0'], [44, 62, '#ff9f43'], [60, 66, '#ff6f91']];
        for (const [x, y, col] of fl) s += `<path d="M${x},${y + 4}v7" stroke="#3f8f3a" stroke-width="2" stroke-linecap="round"/><ellipse cx="${x + 3}" cy="${y + 8}" rx="3" ry="1.6" fill="#4fae4a"/>` +
          [0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU; return `<circle cx="${(x + Math.cos(a) * 3.2).toFixed(1)}" cy="${(y + Math.sin(a) * 3.2).toFixed(1)}" r="2.6" fill="${col}"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="1.9" fill="#fff3b0"/>`;
      }
    }
    return s + '</svg>';
  }
  let holeKey = '';
  function buildHoles() {
    if (objs3d()) { holeKey = ''; holeL.textContent = ''; paintFloor(); return; }
    let key = N + (winter ? 'w' : '') + ':';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (isVoid(r, c)) key += r * N + c + ',';
    if (key === holeKey) return;
    holeKey = key;
    let h = '';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (isVoid(r, c)) h += `<div class="sb-hole" style="left:${(c / N * 100).toFixed(4)}%;top:${(r / N * 100).toFixed(4)}%">${holeSvg(r, c)}</div>`;
    holeL.innerHTML = h;
  }
  // rendret ramme: stikker litt ut over .frame, så rutene beholder størrelsen
  function syncRim(host, name) {
    const b = boardEl.clientWidth; if (!b) return;
    const cs = getComputedStyle(host), pad = parseFloat(cs.paddingLeft) || 8;
    const rim = STG.rimWidth(b, pad + 3.5), out = Math.ceil(rim * .85), dark = STG.isDark();
    const key = [name, b, rim.toFixed(1), dark, winter, N, STG.dpr(), [...(S.doors?.rows || [])], '|', [...(S.doors?.cols || [])]].join();
    if (key === rimKey) return;
    rimKey = key; frmKey = ''; rimW = rim; rimName = name;
    frmEl.style.cssText = `inset:${-(rim + out)}px`;
    STG.drawRim(rimCv, { well: b, rim, out, name, dark, winter, N, doors: S.doors });
    STG.show(frmEl, rimCv);
    paintFloor();
  }
  // rammepynten: bare når brettet står i en .frame; bredden er rammens egen kant rundt brettet
  let frmKey = '';
  function syncFrame() {
    const host = rootEl.closest && rootEl.closest('.frame'), name = host ? frameName(S && S.level) : '';
    if (host) host.classList.toggle('sb-3df', !!name && objs3d() && STG.rimOn(name));
    if (name && objs3d() && STG.rimOn(name)) { syncRim(host, name); return; }
    if (rimKey) { rimKey = ''; rimW = 0; STG.clear(frmEl); frmEl.textContent = ''; }
    let key = '';
    if (name) {
      const a = host.getBoundingClientRect(), b = wrap.getBoundingClientRect();
      const t = b.top - a.top, l = b.left - a.left, r = a.right - b.right, m = a.bottom - b.bottom, w = Math.min(t, l, r, m);
      if (b.width > 0 && w >= 5 && w < 60) key = [name, -t, -r, -m, -l, w].map(v => (typeof v === 'number' ? v.toFixed(1) : v)).join(' ');
    }
    if (key === frmKey) return;
    frmKey = key;
    if (!key) { frmEl.style.display = 'none'; return; }
    const [, t, r, m, l, w] = key.split(' ');
    frmEl.style.cssText = `inset:${t}px ${r}px ${m}px ${l}px;border-width:${w}px;border-image:${frameUri(name)} 30 / ${w}px round`;
  }
  // ønsket superkombo: {a, b} (spesialtyper) – lyser svakt på et par som er naboer, eller blir det med ett lovlig skyv
  let wanted = null, wantKey = '';
  function wantedPair() {
    if (!wanted || !S || S.over) return null;
    const A = [], B = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = view[r] && view[r][c]; if (!t || t.sleep || t.crate) continue; if (t.kind === wanted.a) A.push([r, c, t.id]); if (t.kind === wanted.b) B.push([r, c, t.id]); }
    if (!A.length || !B.length) return null;
    const next = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) === 1, pairs = [];
    for (const p of A) for (const q of B) if (p[2] !== q[2]) { if (next(p, q)) return [p, q]; pairs.push([p, q]); }
    if (!(S.movesLeft > 0)) return null;
    const L = Math.min(S.maxLen || 1, N);
    for (const [p, q] of pairs) for (const m of [p, q]) for (const axis of ['row', 'col']) {
      const idx = axis === 'row' ? m[0] : m[1];
      try {
        if (!canShift(S, axis, idx)) continue;
        for (let s = -L; s <= L; s++) if (s) {
          const g = shiftPreview(S, axis, idx, s).grid; let a = null, b = null;
          for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t) { if (t.id === p[2]) a = [r, c]; else if (t.id === q[2]) b = [r, c]; } }
          if (a && b && next(a, b)) return [p, q];
        }
      } catch (e) {}
    }
    return null;
  }
  function syncWanted() {
    let P2 = null; try { P2 = wantedPair(); } catch (e) {}
    const key = P2 ? N + ':' + P2.map(p => p[0] + ',' + p[1]).join('|') : '';
    if (key === wantKey) return;
    wantKey = key;
    const pc = v => (v / N * 100).toFixed(4) + '%';
    wantL.innerHTML = P2 ? P2.map(([r, c]) => `<div class="sb-want" style="left:${pc(c)};top:${pc(r)}"><i></i><svg viewBox="-6 -6 12 12"><path d="M0,-6Q.9,-.9 6,0Q.9,.9 0,6Q-.9,.9 -6,0Q-.9,-.9 0,-6Z" fill="#fff6c2"/></svg></div>`).join('') : '';
  }
  function buildBg() {
    syncFrame();
    wrap.style.setProperty('--sb-n', N);
    const doors = S && S.doors ? S.doors : { rows: new Set(), cols: new Set() };
    const on3 = objs3d(); boardEl.classList.toggle('sb-3d', on3);
    if (on3 && !boardEl.style.getPropertyValue('--sb-rpr')) { boardEl.style.setProperty('--sb-rpr', STG.cropUrl('stageo.ropeh')); boardEl.style.setProperty('--sb-rpc', STG.cropUrl('stageo.ropev')); }
    const U = 100, Wd = N * U;
    let s = `<svg viewBox="0 0 ${Wd} ${Wd}" preserveAspectRatio="none" aria-hidden="true">`;
    s += `<rect width="${Wd}" height="${Wd}" fill="#ffffff0a"/>`;
    for (let i = 1; i < N; i++) s += `<path d="M${i * U},0V${Wd}M0,${i * U}H${Wd}" stroke="#ffffff" stroke-opacity=".05" stroke-width="2"/>`;
    // dør-linjer: lys stripe langs linja og en døråpning i hver ende
    // tydelig også på 7×7/8×8 på små skjermer: kraftigere døråpning med pil, og stiplede kanter langs hele linja
    const door = (x, y, rot) => `<g transform="translate(${x},${y}) rotate(${rot})"><path d="M0,-44H13Q20,-44 20,-37V37Q20,44 13,44H0Z" fill="#000000aa"/><path d="M0,-44H13Q20,-44 20,-37V37Q20,44 13,44H0" fill="none" stroke="${HONEY}" stroke-width="4.4" stroke-linejoin="round"/><path d="M14,-12l-9,12l9,12" fill="none" stroke="#fff3c4" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    const dash = `stroke="${HONEY}" stroke-opacity=".55" stroke-width="3.2" stroke-dasharray="12 10" stroke-linecap="round"`;
    for (const r of doors.rows || []) {
      s += `<rect x="0" y="${r * U + 5}" width="${Wd}" height="${U - 10}" rx="14" fill="${HONEY}" fill-opacity=".1"/>`;
      s += `<path d="M24,${r * U + 5}H${Wd - 24}M24,${r * U + U - 5}H${Wd - 24}" ${dash}/>`;
      s += door(0, r * U + 50, 0) + door(Wd, r * U + 50, 180);
    }
    for (const c of doors.cols || []) {
      s += `<rect x="${c * U + 5}" y="0" width="${U - 10}" height="${Wd}" rx="14" fill="${HONEY}" fill-opacity=".1"/>`;
      s += `<path d="M${c * U + 5},24V${Wd - 24}M${c * U + U - 5},24V${Wd - 24}" ${dash}/>`;
      s += door(c * U + 50, 0, 90) + door(c * U + 50, Wd, -90);
    }
    // tomme ruter: masken skjærer dem bort (rammen synes gjennom); en mørk kant langs hullet gir dybde
    const hasV = anyVoid();
    boardEl.classList.toggle('sb-voids', hasV);
    if (hasV) {
      let m = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Wd}" preserveAspectRatio="none"><g fill="#fff">`;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (isVoid(r, c)) continue;
        m += `<rect x="${c * U}" y="${r * U}" width="${U}" height="${U}" rx="16"/>`;
        // sammenhengende kant mellom naboruter (rundingen bare der omrisset svinger)
        if (c + 1 < N && !isVoid(r, c + 1)) m += `<rect x="${c * U + U - 20}" y="${r * U}" width="40" height="${U}"/>`;
        if (r + 1 < N && !isVoid(r + 1, c)) m += `<rect x="${c * U}" y="${r * U + U - 20}" width="${U}" height="40"/>`;
        for (const [dr, dc, x1, y1, x2, y2] of [[-1, 0, 0, 0, U, 0], [1, 0, 0, U, U, U], [0, -1, 0, 0, 0, U], [0, 1, U, 0, U, U]]) {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && cc >= 0 && rr < N && cc < N && isVoid(rr, cc)) s += `<path d="M${c * U + x1},${r * U + y1}L${c * U + x2},${r * U + y2}" stroke="#000" stroke-opacity=".38" stroke-width="10"/>`;
        }
      }
      m += '</g></svg>';
      boardEl.style.setProperty('--sb-mask', `url("data:image/svg+xml,${encodeURIComponent(m)}")`);
    } else boardEl.style.removeProperty('--sb-mask');
    buildHoles();
    s += '</svg>';
    if (on3) { bg.querySelector('svg')?.remove(); paintFloor(true); }
    else bg.innerHTML = s;
  }
  function setState(state, o = {}) {
    if (!state) return;
    if (busy && !o.force) { pendingState = state; return; }
    const sameN = state.N === N;
    S = state;
    const nv = copyGrid(state.grid);
    if (!sameN) {
      N = state.N;
      for (const sp of [...sprites.values()]) killSprite(sp);
      ropeEls.forEach(e => e && e.remove()); ropeEls.length = 0;
      for (const el of paintEls.values()) el.remove(); paintEls.clear();
      for (const v of snowEls.values()) v.el && v.el.remove(); snowEls.clear();
    }
    syncLook();
    cancelDrag(true);
    prevView = view && view.length === N ? view : null;
    if (o.animate && sameN && prevView) { animateTo(nv); }
    else {
      view = nv; reindex();
      const live = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const t = view[r][c]; if (!t) continue; live.add(t.id);
        let sp = sprites.get(t.id); if (!sp) sp = makeSprite(t);
        sp.tile = t; sp.anim = null; if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; } sp.dying = false; sp.x = c; sp.y = r; sp.rot = 0; sp.sc = 1; sp.op = 1; sp.z = 0; sp.turn = null; sp.facing = 'F'; sp.rope = -1;
        sp.lean = 0; sp.qx = sp.qy = 1; sp.ox = sp.oy = 0; guardReset(sp);
        if (sp.ease) { sp.ease = 0; sp.el.classList.remove('sb-ease', 'sb-soft'); }   // ny plass: ingen CSS-glid dit
        sp.place = true;
      }
      for (const sp of [...sprites.values()]) if (!live.has(sp.id)) killSprite(sp);
      if (!sameN || o.fresh) life.reset(T);
    }
    buildBg();
    syncPaint(); syncSnow(); syncFew();
    if (coach && coach.hint) setCoach(null);
    updateHints();
    redrawAll();
    syncExtras();
    poke();
  }
  // ── pass 7: Pip-merket, ivrige figurer, lucky board ──
  let eagerList = [], eagerAt = 0, eagerI = 0, pipKey = '';
  const luckDone = new WeakSet();
  function syncExtras() {
    try { eagerList = (S && (S.eager || (typeof ENG.eagerTiles === 'function' ? ENG.eagerTiles(S) : null))) || []; } catch (e) { eagerList = []; }
    if (eagerList.length && !eagerAt) eagerAt = performance.now() + 1500;
    renderPip(null);
    renderLucky();
  }
  function renderPip(grid) {
    let list = [];
    if (S && S.pipNext && S.pipNext.length && typeof ENG.pipTargets === 'function') { try { list = ENG.pipTargets(grid ? { ...S, grid } : S) || []; } catch (e) { list = []; } }
    const key = list.map(p => p.to ? `${p.r},${p.c}>${p.to[0]},${p.to[1]}` : '').join('|');
    if (key === pipKey) return;
    pipKey = key;
    let h = '';
    for (const p of list) {
      if (!p.to) continue;
      const x = (p.c + p.to[1]) / 2 + .5, vert = p.to[1] === p.c, y = (p.r + p.to[0]) / 2 + (vert ? .5 : .87);      // sideways: at their feet, not over their faces
      h += `<div class="sb-pipm" style="left:${(x / N * 100).toFixed(3)}%;top:${(y / N * 100).toFixed(3)}%">${vert ? '↕' : '↔'} next</div>`;
    }
    pipL.innerHTML = h;
  }
  function renderLucky() {
    const L = S && S.lucky;
    if (L && L.id === 'rainbow' && L.row != null && !luckDone.has(L)) {
      if (luckL._for !== L) {
        luckL._for = L; luckL.classList.remove('sb-off');
        luckL.innerHTML = `<div class="sb-rbw" style="top:${(L.row / N * 100).toFixed(3)}%;height:${(100 / N).toFixed(3)}%"></div>`;
        later(DUR(500), () => { for (let c = 0; c < N; c += 2) FX.sparkle(c + .5, L.row + .3, ['#ff6f91', '#ffe66d', '#7ee081', '#6ec6ff', '#b48cff'], 8, { power: .7 }); });
      }
    } else if (luckL._for) { luckL._for = null; luckL.classList.add('sb-off'); }
  }
  function endLucky() { const L = S && S.lucky; if (L && L.id === 'rainbow') { luckDone.add(L); renderLucky(); } }
  let pendingState = null;
  // la brikkene gli til nye plasser (brukes ved angre)
  // Angre: raden/kolonnen går tilbake – figurene snur seg dit de skal og går (rad) eller klatrer (kolonne).
  // Dør-linjer: de som går ut, går ut gjennom døra og blekner; de som kommer tilbake, går inn fra døra.
  function animateTo(nv) {
    const old = new Map(cellOf);
    view = nv; reindex();
    const live = new Set();
    const items = [];
    let mv = null;                                   // linjas forflytning (dr, dc) – samme for alle i linja
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const t = view[r][c]; if (!t) continue; live.add(t.id);
      let sp = sprites.get(t.id), fresh = false;
      if (!sp) { sp = makeSprite(t); fresh = true; }
      sp.tile = t; sp.dying = false;
      const o = old.get(t.id);
      if (fresh || !o) { items.push({ sp, r, c, fresh: true }); continue; }
      let dc = c - o[1], dr = r - o[0];
      if (!dr && !dc) { sp.x = c; sp.y = r; continue; }
      // linje med tomme ruter: figuren går langs ringen (hopper over hullene)
      if ((dr === 0 || dc === 0) && anyVoid()) {
        const axis = dr === 0 ? 'row' : 'col', line = axis === 'row' ? r : c, ring = ringOf(axis, line);
        if (ring.length < N) {
          const a = ring.indexOf(axis === 'row' ? o[1] : o[0]), b = ring.indexOf(axis === 'row' ? c : r), M = ring.length;
          if (a >= 0 && b >= 0) {
            let delta = b - a; if (Math.abs(delta) > M / 2) delta -= Math.sign(delta) * M;
            if (!mv) mv = { dr: axis === 'col' ? Math.sign(delta) : 0, dc: axis === 'row' ? Math.sign(delta) : 0 };
            items.push({ sp, r, c, ringGo: { ring, a, delta, axis, line } });
            continue;
          }
        }
      }
      const wrapC = Math.abs(dc) > N / 2, wrapR = Math.abs(dr) > N / 2;
      if (wrapC) dc -= Math.sign(dc) * N; if (wrapR) dr -= Math.sign(dr) * N;
      if (!mv) mv = { dr, dc };
      items.push({ sp, r, c, dr, dc, wrapC, wrapR });
    }
    const leaving = [...sprites.values()].filter(sp => !live.has(sp.id) && !sp.dying);
    const fadeP = p => clamp01(1 - Math.max(0, -p, p - (N - 1)) / 0.95);
    const go = (sp, x0, y0, dr, dc, o2 = {}) => {
      const dist = Math.abs(dc) + Math.abs(dr), dir = Math.sign(dc) || 0, up = dr < 0, D = dir ? 200 + 115 * dist : 300 + 135 * dist;
      if ((o2.wrapC || o2.wrapR) && !sp.ghost) addGhost(sp);
      const p0 = sp.gOut || null;                    // posen figuren hadde: klatringen starter fra den
      anim(sp, D, (k, s) => {
        const e = smooth(k);
        s.x = x0 + dc * e; s.y = y0 + dr * e;
        if (o2.wrapC) s.x = mod(s.x + .5, N) - .5; if (o2.wrapR) s.y = mod(s.y + .5, N) - .5;
        if (s.ghost) {
          const g = s.ghost; g.x = s.x; g.y = s.y;
          if (o2.wrapC) g.x = s.x > N - 1 ? s.x - N : s.x < 0 ? s.x + N : -10;
          if (o2.wrapR) g.y = s.y > N - 1 ? s.y - N : s.y < 0 ? s.y + N : -10;
        }
        if (o2.door) s.op = Math.min(fadeP(s.x), fadeP(s.y));
        const ph = e * dist * Math.PI * 3;
        if (dir) return [svgOf(s.tile, walkPose(ph), 1, dir), dir < 0 ? 'L' : 'R'];
        // kolonne: klatrer (armene glir opp/ned og tilbake – ingen hopp i posen)
        const w = smooth(Math.min(k / .34, (1 - k) / .34, 1));
        const base = o2.door && (k < .1 || k > .9) ? {} : k < .5 && p0 ? p0 : idlePose(s);
        return [svgOf(s.tile, blendPose(base, climbPose(ph, up), w))];
      }, { ownGhost: true, kill: !!o2.kill, then: s => { if (s.ghost) { s.ghost.el.remove(); s.ghost = null; } } });
    };
    const goRing = (sp, g) => {
      const { ring, a, delta, axis, line } = g, M = ring.length, dist = Math.abs(delta), dir = Math.sign(delta), row = axis === 'row';
      const D = row ? 200 + 115 * dist : 300 + 135 * dist;
      if (!sp.ghost) addGhost(sp);
      const p0 = sp.gOut || null;
      anim(sp, D, (k, s) => {
        const e = smooth(k), { p, lift } = ringPhys(ring, mod(a + delta * e, M));
        if (row) { s.x = p; s.y = line - lift; } else { s.x = line; s.y = p; }
        if (s.ghost) { const g2 = s.ghost, q = p > N - 1 ? p - N : -10; if (row) { g2.x = q; g2.y = line - lift; } else { g2.x = line; g2.y = q; } }
        const ph = e * dist * Math.PI * 3;
        if (row) return [svgOf(s.tile, walkPose(ph), 1, dir), dir < 0 ? 'L' : 'R'];
        const w = smooth(Math.min(k / .34, (1 - k) / .34, 1));
        return [svgOf(s.tile, blendPose(k < .5 && p0 ? p0 : idlePose(s), climbPose(ph, dir < 0), w))];
      }, { ownGhost: true, then: s => { if (s.ghost) { s.ghost.el.remove(); s.ghost = null; } } });
    };
    for (const it of items) {
      if (it.ringGo) { goRing(it.sp, it.ringGo); continue; }
      if (it.fresh) {
        const m = mv || { dr: 0, dc: 0 };
        if (!m.dr && !m.dc) { it.sp.x = it.c; it.sp.y = it.r; it.sp.op = 0; anim(it.sp, 220, (k, s) => { s.op = smooth(k); s.x = it.c; s.y = it.r; return null; }); continue; }
        it.sp.x = it.c - m.dc; it.sp.y = it.r - m.dr; it.sp.op = 0;
        go(it.sp, it.c - m.dc, it.r - m.dr, m.dr, m.dc, { door: true });
      } else go(it.sp, it.c - it.dc, it.r - it.dr, it.dr, it.dc, it);
    }
    for (const sp of leaving) {
      sp.dying = true;
      const m = mv, rc0 = old.get(sp.id);
      if (m && rc0) go(sp, rc0[1], rc0[0], m.dr, m.dc, { door: true, kill: true });
      else anim(sp, 200, (k, s) => { s.op = 1 - smooth(k); return null; }, { kill: true });
    }
  }
  function redrawAll() { for (const sp of sprites.values()) { sp.key = ''; sp.rest = false; sp.force = true; if (sp.parts) sp.parts = { ...sp.parts }; } poseDirty = true; }

  // ─────────── treffvisning ───────────
  let hintKey = '';
  function analysisOf(grid) { try { return analyze(grid); } catch (e) { return { halos: [], matched: new Set(), joints: [], chains: [] }; } }
  function updateHints() {
    if (busy) return;
    if (drag && drag.axis) return;          // dra styrer selv
    if (viewAKey !== viewVer) { viewA = analysisOf(view); viewAKey = viewVer; }
    renderHints(viewA, true, false);
    syncWanted();
  }
  function jointLabel(A, j) {
    const ch = (A.chains || []).find(ch => j.h ? (ch.horiz && ch.r === j.r && j.c > ch.c && j.c < ch.c + ch.w)
      : (!ch.horiz && ch.c === j.c && j.r > ch.r && j.r < ch.r + ch.h));
    return ch ? ch.parts.length : 2;
  }
  // kjeder: et lysende bånd rundt hele kjeden og «Chain ×N» – under dra også mens raden er mellom to ruter (svakere),
  // så spilleren ser at slippet her gir en kjede. Elementene gjenbrukes per kjede og tones inn/ut (ingen popp).
  const chainEls = new Map();
  function renderChains(A, show, o = 1, badge = true) {
    const want = new Map();
    if (show && A && A.chains) for (const ch of A.chains) want.set(`${ch.r},${ch.c},${ch.w},${ch.h},${ch.parts.length}`, ch);
    for (const [k, e] of chainEls) if (!want.has(k)) {
      chainEls.delete(k);
      e.band.classList.remove('sb-on'); e.badge.classList.remove('sb-on');
      setTimeout(() => { e.band.remove(); e.badge.remove(); }, 280);
    }
    for (const [k, ch] of want) {
      let e = chainEls.get(k);
      if (!e) {
        const pc = v => (v / N * 100).toFixed(4) + '%';
        const band = document.createElement('div'); band.className = 'sb-chain';
        band.style.left = pc(ch.c + .03); band.style.top = pc(ch.r + .03); band.style.width = pc(ch.w - .06); band.style.height = pc(ch.h - .06);
        const bd = document.createElement('div'); bd.className = 'sb-cbadge'; bd.textContent = `Chain ×${ch.parts.length}`;
        let bx, by;
        if (ch.horiz) { bx = ch.c + ch.w / 2; by = ch.r > 0 ? ch.r - .02 : ch.r + 1.02; }
        else { bx = ch.c + .5; by = ch.r > 0 ? ch.r - .02 : ch.r + ch.h < N ? ch.r + ch.h + .02 : .3; }
        bd.style.left = pc(clamp(bx, .9, N - .9)); bd.style.top = pc(clamp(by, .22, N - .22));
        chainL.appendChild(band); marks.parentNode.insertBefore(bd, marks);
        bd.style.zIndex = 510;
        void getComputedStyle(band).opacity; void getComputedStyle(bd).opacity;     // starttilstand, så de tones inn
        e = { band, badge: bd, o: -1, b: null };
        chainEls.set(k, e);
      }
      if (e.o !== o) { e.o = o; e.band.style.setProperty('--o', o); e.badge.style.setProperty('--o', o); e.band.classList.add('sb-on'); }
      if (e.b !== badge) { e.b = badge; e.badge.classList.toggle('sb-on', badge); }
    }
  }
  function renderHints(A, show, play) {
    renderChains(A, show || (drag && drag.axis && drag.steps !== 0), show ? 1 : .5, !play);
    if (!A && !show) { hideHints(); return; }      // behold innholdet så lyset blekner mykt ut (ikke forsvinner brått)
    const key = A ? JSON.stringify([A.halos.map(u => [u.r, u.c, u.w, u.h, u.v]), A.joints]) + (play ? 'p' : '') : '';
    if (key !== hintKey) {
      hintKey = key;
      const n = N, pc = v => (v / n * 100).toFixed(4) + '%';
      hints.innerHTML = A ? haloHtml(A.halos, n) : '';
      marks.innerHTML = A ? A.joints.map((j, i) => {
        const x = j.h ? j.c : j.c + .5, y = j.h ? j.r + .14 : j.r;
        const d = play ? `animation-delay:${(i * 60)}ms;` : '';
        return (j.h ? `<svg class="sb-spark" style="left:${pc(x)};top:${pc(y)};${d}" viewBox="-15 -15 30 30"><path d="M0,-15l4,9l10,1l-8,6l3,10l-9,-6l-9,6l3,-10l-8,-6l10,-1z" fill="#fff6c2"/></svg>` : '') +
          (play ? `<div class="sb-link" style="left:${pc(j.h ? x : x + .4)};top:${pc(j.h ? y - .28 : y)};${d}">×${jointLabel(A, j)}</div>` : '');
      }).join('') : '';
      marks.classList.toggle('sb-play', !!play);
    }
    const on = !!(show && A && A.halos.length);
    hints.classList.toggle('sb-hide', !on);
    marks.classList.toggle('sb-hide', !(show && A && A.joints.length));
  }
  function hideHints() { hints.classList.add('sb-hide'); marks.classList.add('sb-hide'); renderChains(null, false); }

  // ─────────── poser ───────────
  // gangfase i 20 trinn per skritt-syklus: tegningene gjenbrukes (lag-buffer), bevegelsen er fortsatt jevn
  const qph = ph => Math.round(ph / (TAU / 20)) * (TAU / 20);
  function walkPose(ph, extra) {
    const sw = Math.sin(qph(ph));
    return { sw, by: -0.6 - (1 - Math.abs(sw)) * 1.3, face: 'happy', ...extra };
  }
  function climbPose(ph, up, wee) {
    const s = Math.sin(qph(ph)), a = (s + 1) / 2;
    if (up) return { LH: [33, 6 + a * 8], RH: [67, 14 - a * 8], LF: [45, 95 - Math.max(0, s) * 4], RF: [55, 95 - Math.max(0, -s) * 4], face: wee ? 'wee' : 'open', ly: -1.8, shadow: false, straight: true };
    return { LH: [28, 30 + a * 5], RH: [72, 35 - a * 5], LF: [44, 95 - Math.max(0, s) * 3.5], RF: [56, 95 - Math.max(0, -s) * 3.5], face: wee ? 'wee' : 'open', ly: 1.8, shadow: false };
  }
  // bland to frontposer (w=0: a, w=1: b) – hender, føtter, hukning og blikk glir
  function blendPose(a, b, w) {
    if (w <= 0.001) return a; if (w >= 0.999) return b;
    const by = lerp(a.by || 0, b.by || 0, w);
    const o = { ...(w < .5 ? a : b) };
    o.LH = lerpP(a.LH || DEF_LH(a.by || 0), b.LH || DEF_LH(b.by || 0), w);
    o.RH = lerpP(a.RH || DEF_RH(a.by || 0), b.RH || DEF_RH(b.by || 0), w);
    const arc = Math.sin(Math.PI * w) * 9;        // hendene går i bue utenfor ansiktet
    o.LH = [o.LH[0] - arc, o.LH[1]]; o.RH = [o.RH[0] + arc, o.RH[1]];
    o.LF = lerpP(a.LF || [43, 95], b.LF || [43, 95], w); o.RF = lerpP(a.RF || [57, 95], b.RF || [57, 95], w);
    o.by = by; o.ly = lerp(a.ly || 0, b.ly || 0, w); o.lx = lerp(a.lx || 0, b.lx || 0, w); o.hx = lerp(a.hx ?? 50, b.hx ?? 50, w);
    o.tilt = lerp(a.tilt || 0, b.tilt || 0, w); o.lean = lerp(a.lean || 0, b.lean || 0, w);
    o.shadowK = lerp(a.shadow === false ? 0 : a.shadowK ?? 1, b.shadow === false ? 0 : b.shadowK ?? 1, w); o.shadow = o.shadowK > .02;
    if (a.nod || b.nod) o.nod = lerp(a.nod || 0, b.nod || 0, w);
    if (a.cby || b.cby) o.cby = lerp(a.cby || 0, b.cby || 0, w);
    if (a.mouth != null || b.mouth != null) o.mouth = lerp(a.mouth ?? 1, b.mouth ?? 1, w);
    o.straight = w > .6 ? !!b.straight : !!a.straight; o.rot = null;
    return o;
  }
  // ─────────── hopp-vakt for poser ───────────
  // Brettets idle-poser kan skifte brått (hender som griper når raden ligger på plass, slutten av en animasjon …).
  // Blir målet plutselig et annet, glir figuren over i 150 ms i stedet for å hoppe.
  const P0 = (p, d) => p || d;

  // Hopp-vern («treghet»): posen gjøres om til en tallvektor. Avviker et nytt mål fra det som var ventet
  // (forrige mål + forrige bevegelse), legges spranget i en forskyvning D som en kritisk dempet fjær trekker
  // mykt til null (≈ 150 ms). Målets egen bevegelse følges hele tiden – ingen frys, ingen trappetrinn.
  const GV = ['LHx', 'LHy', 'RHx', 'RHy', 'LFx', 'LFy', 'RFx', 'RFy', 'by', 'ly', 'lx', 'hx', 'tilt', 'lean', 'nod', 'cby', 'mouth', 'shK'];
  const GLIM = [4, 4, 4, 4, 3, 3, 3, 3, 2, 1.1, 1.1, 1.5, 4, 3, 3, 2, .5, .3];
  function poseVec(o) {
    const by = o.by || 0, L = o.LH || DEF_LH(by), R = o.RH || DEF_RH(by), LF = o.LF || [43, 95], RF = o.RF || [57, 95];
    return [L[0], L[1], R[0], R[1], LF[0], LF[1], RF[0], RF[1], by, o.ly || 0, o.lx || 0, o.hx ?? 50, o.tilt || 0, o.lean || 0,
      o.nod || 0, o.cby || 0, o.mouth ?? 1, o.shadow === false ? 0 : o.shadowK ?? 1];
  }
  function withVec(o, D) {
    const v = poseVec(o), q = i => v[i] + D[i], r = { ...o };
    r.LH = [q(0), q(1)]; r.RH = [q(2), q(3)]; r.LF = [q(4), q(5)]; r.RF = [q(6), q(7)];
    r.by = q(8); r.ly = q(9); r.lx = q(10); r.hx = q(11); r.tilt = q(12); r.lean = q(13);
    if (o.nod || D[14]) r.nod = q(14); if (o.cby || D[15]) r.cby = q(15); if (o.mouth != null || D[16]) r.mouth = q(16);
    r.shadowK = Math.max(0, Math.min(1, q(17))); r.shadow = r.shadowK > .02;
    return r;
  }
  // pass 7: tomgangsposer rundes til et grovere rutenett (hender/føtter ½ enhet = ¼ px på en 50 px rute, blikk ¼) –
  // overganger (hopp-vern, blikk, iver) gir da langt færre unike tegninger, så de gjenbrukes i stedet for å tolkes
  const qh = v => Math.round(v * 2) / 2, qq = v => Math.round(v * 4) / 4;
  const qP = p => (p ? [qh(p[0]), qh(p[1])] : p);
  function quantPose(o) {
    const r = { ...o };
    if (o.LH) r.LH = qP(o.LH); if (o.RH) r.RH = qP(o.RH); if (o.LF) r.LF = qP(o.LF); if (o.RF) r.RF = qP(o.RF);
    for (const k of ['by', 'hx', 'lx', 'ly', 'nod', 'cby']) if (typeof o[k] === 'number') r[k] = qq(o[k]);
    for (const k of ['tilt', 'lean']) if (typeof o[k] === 'number') r[k] = qh(o[k]);
    // standardverdier fjernes (hopp-vernet fyller dem ut): samme tegning = samme nøkkel
    if (r.LF && r.LF[0] === 43 && r.LF[1] === 95) delete r.LF; if (r.RF && r.RF[0] === 57 && r.RF[1] === 95) delete r.RF;
    for (const k of ['by', 'tilt', 'lean', 'nod', 'cby', 'lx', 'ly']) if (r[k] === 0) delete r[k];
    if (r.hx === 50) delete r.hx;
    if (r.shadowK === 1 && r.shadow !== false) { delete r.shadowK; delete r.shadow; }
    return r;
  }
  function guardReset(sp, pose) { sp.gV = pose ? poseVec(pose) : null; sp.gV2 = null; sp.gD = null; sp.gOut = pose || null; sp.gTl = T; }
  function guard(sp, o, m = 1) {
    const v = poseVec(o), p1 = sp.gV, p2 = sp.gV2;
    sp.gV2 = p1; sp.gV = v;
    const dt = Math.min(50, Math.max(0, T - (sp.gTl ?? T))); sp.gTl = T;
    let D = sp.gD, J = null;
    if (p1) {
      // sprang = langt både fra forlenget fart og fra forrige verdi (så en brå stans ikke regnes som sprang,
      // og en gammel fart ikke gir nye «sprang» bilde etter bilde)
      const pred = p2 ? p1.map((x, i) => x + (x - p2[i])) : p1;
      const base = pred.map((x, i) => (Math.abs(x - v[i]) <= Math.abs(p1[i] - v[i]) ? x : p1[i]));
      for (let i = 0; i < v.length; i++) if (Math.abs(base[i] - v[i]) > GLIM[i] * m) { J = base.map((x, k) => x - v[k]); break; }
      // spranget er ikke fart: neste forventning bygger på farten før spranget
      if (J) sp.gV2 = v.map((x, i) => x - (base[i] - p1[i]));
    }
    if (!D && !J) { sp.gOut = o; return o; }
    if (!D) D = sp.gD = { x: new Array(v.length).fill(0), v: new Array(v.length).fill(0) };
    // kritisk dempet fjær (ω = 1/38 ms): start uten knekk, er i ro etter ~150 ms
    // eksakt løsning per steg (stabil også ved lange bilder): x(t) = (x0 + (v0 + ωx0)t)e^(−ωt).
    // Tiden går først for det gamle avviket; et nytt sprang legges på etterpå (også etter en lang pause)
    const w = 1 / 38, h = dt, ex = Math.exp(-w * h);
    let still = true;
    for (let i = 0; i < v.length; i++) {
      const x0 = D.x[i], v0 = D.v[i], c = v0 + w * x0;
      D.x[i] = (x0 + c * h) * ex + (J ? J[i] : 0); D.v[i] = (v0 - w * c * h) * ex;
      if (Math.abs(D.x[i]) > .02 || Math.abs(D.v[i]) > .002) still = false;
    }
    if (still) { sp.gD = null; sp.gOut = o; return o; }
    const out = withVec(o, D.x);
    sp.gOut = out;
    return out;
  }



  // nøkkel for en pose (0,1-presisjon som i SVG-en): lik nøkkel = lik tegning, så SVG-en trenger ikke bygges på nytt
  const q1 = v => (v == null ? '' : Math.round(v * 10));
  const qp = p => (p ? q1(p[0]) + ',' + q1(p[1]) : '');
  function poseKey(t, o) {
    return `${t.color}${t.kind || ''}${t.snowman ? 'm' + t.snowman : ''}${t.sleep ? 's' : ''}${t.crate ? 'k' : ''}${t.stubborn ? 'b' : ''}${t.umbrella ? 'u' : ''}${t.guard ? 'g' : ''}${t.home ? 'h' : ''}${o.whistle > .5 ? 'W' : ''}${o.umbSpin ? 'U' + Math.round(o.umbSpin * 40) : ''}|${qp(o.LH)}|${qp(o.RH)}|${qp(o.LF)}|${qp(o.RF)}|${q1(o.by)}|${q1(o.hx)}|${q1(o.lx)}|${q1(o.ly)}|${o.face || ''}|${o.blink ? 1 : 0}${o.wink ? 1 : 0}${o.thumb || ''}${o.straight ? 1 : 0}|${q1(o.tilt)}|${q1(o.lean)}|${o.rot ? q1(o.rot[0]) : ''}|${o.shadow === false ? 'n' : q1(o.shadowK)}|${q1(o.mouth)}|${q1(o.nod)}|${q1(o.cby)}|${o.vsign || ''}${o.hoodDown > .01 ? q1(o.hoodDown) : ''}${o.startle > .005 ? 's' + q1(o.startle) : ''}|${o.back || ''}${o.pouch ? 'p' : ''}${o.fr || ''}${o.watch || ''}${o.gum > .3 ? q1(o.gum) : ''}${o.grip || ''}${o.kick ? 'k' + o.kick : ''}${o.elb != null && o.elb !== 1 ? 'e' + q1(o.elb) : ''}${o.ang ? 'a' + (((Math.round(o.ang / 22.5) % 16) + 16) % 16) + 'w' + Math.round(o.swing || 0) : ''}`;
  }
  function computePoses() {
    let grid = view, cells = cellOf, A = null;
    if (drag && drag.axis && drag.pgrid) { grid = drag.pgrid; cells = drag.pcell; A = drag.near ? drag.A : null; }
    else if (busy) A = matchA;
    else { if (viewAKey !== viewVer) { viewA = analysisOf(view); viewAKey = viewVer; } A = viewA; }
    const cg = grid.map(row => row.map(t => (t ? t.color : null)));
    try { P = posesFor(cg, A, grid); } catch (e) { P = null; }
    poseGrid = grid; poseCell = cells; poseA = A;
  }
  function posesFor(cg, A, grid) { return figPoses(cg, T / 1000, A || { matched: new Set(), joints: [], halos: [] }, grid, { static: true, small: look.small }); }
  function idlePose(sp) {
    const rc = poseCell.get(sp.id);
    const o = rc && P && P[rc[0]] ? P[rc[0]][rc[1]] : null;
    return o ? { ...o } : {};
  }
  // tilskuere vender seg mot treffet og klapper
  function moodPose(sp, o) {
    if (!mood) return o;
    const t = sp.tile; if (t.sleep || t.crate) return o;
    const cx = sp.x + .5, cy = sp.y + .5;
    let best = null, bd = 1e9;
    for (const f of mood.focus) { const d = (f[0] - cx) ** 2 + (f[1] - cy) ** 2; if (d < bd) { bd = d; best = f; } }
    if (!best) return o;
    const d = Math.sqrt(bd), delay = Math.min(180, d * 45);
    let w = smooth((T - mood.t0 - delay) / 160);
    if (mood.t1) w *= 1 - smooth((T - mood.t1) / 200);
    if (w <= 0) return o;
    const dx = best[0] - cx, dy = best[1] - cy, nx = d ? dx / d : 0, ny = d ? dy / d : 0;
    if (t.stubborn) { o.lx = nx * 1.6 * w; return o; }      // sta: armene i kors, men ser bort
    const by = o.by || 0;
    const ph = (T - mood.t0 - delay) / 1000 * TAU * 3.2 + sp.id;
    const open = (1 + Math.cos(ph)) / 2;                    // 0 = hendene møtes
    const LH = [44.5 - open * 7, 57 + by - open * 2], RH = [55.5 + open * 7, 57 + by - open * 2];
    o.LH = lerpP(o.LH || DEF_LH(by), LH, w); o.RH = lerpP(o.RH || DEF_RH(by), RH, w);
    o.lx = lerp(o.lx || 0, nx * 2, w); o.ly = lerp(o.ly || 0, ny * 1.6, w);
    o.hx = lerp(o.hx ?? 50, 50 + nx * 2.4, w);
    o.lean = lerp(o.lean || 0, nx * 4, w);
    o.face = w > .5 ? 'happy' : o.face; o.rot = null;
    if (o.LF && o.LF[1] < 90) o.LF = null; if (o.RF && o.RF[1] < 90) o.RF = null;
    return o;
  }

  // ─────────── hovedløkka ───────────
  // Løkka går i full takt bare når noe beveger seg. I rolig tomgang (figurene tegnes uansett bare ~12 ganger i sekundet)
  // venter den med en tidtaker mellom bildene – kick() vekker den straks (dra, avspilling, animasjon).
  let idleTimer = 0;
  function kick() {
    if (destroyed || paused) return;
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; if (!raf) raf = requestAnimationFrame(frame); return; }   // ekte tid fortsetter (ingen nullstilling)
    if (!raf) { lastReal = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function idleWake() { idleTimer = 0; if (!raf && !destroyed && !paused) raf = requestAnimationFrame(frame); }
  // trenger neste bilde full takt? (alt annet enn rolig tomgang)
  function needsFrames() {
    if (!calmNow || busy || drag || picking || glow || waiters.length || btimers.length) return true;
    if (zoom.ts !== 1 || zoom.s !== 1) return true;
    if (coach && (coach.target || (coach.axis && !coach.anims && coach.wait <= 0) || coach.gate)) return true;
    for (const sp of sprites.values()) if (sp.anim || sp.turn || sp.dying) return true;
    for (const r of ropeEls) if (r && r.b > -1.05) return true;
    return false;
  }
  let frameNo = 0, dtAvg = 16.7, strained = false;
  let hushNow = false, lifeVer = -1, rebBudget = 0;
  let hover = null;                        // musepekeren over brettet (ruter), figurene ser på den
  const IDLE_TICK = 1000 / 12;
  // blunk: en gruppe om gangen (~hver 0,45 s → hver figur blunker omtrent hvert 5. sekund), av og til dobbeltblunk
  let bkAt = 0, bkOff = 0, bkLast = -1, bkAgain = -1;
  const bkEls = [];
  function shutEyes(sp, on) { sp.bl = on; if (sp.hiEl.svg) sp.el.classList.toggle('sb-bl', on); else if (!on) sp.el.classList.remove('sb-bl'); if (sp.hi != null) TC.show(sp.hiEl, sp.hi, tileW(), layerDpr(), on); }
  function blinkTick(now) {
    if (bkOff) { if (now >= bkOff) { bkOff = 0; for (const e of bkEls) shutEyes(e, false); bkEls.length = 0; } return; }
    if (now < bkAt) return;
    let g;
    if (bkAgain >= 0) { g = bkAgain; bkAgain = -1; }
    else { g = Math.floor(Math.random() * BK_GROUPS); if (g === bkLast) g = (g + 1) % BK_GROUPS; bkLast = g; if (Math.random() < .15) bkAgain = g; }
    const dur = g === 4 ? 200 : 125;
    for (const sp of sprites.values()) if (sp.bk === g && !sp.dying) { shutEyes(sp, true); bkEls.push(sp); }
    bkOff = now + dur;
    bkAt = bkAgain >= 0 ? now + dur + 110 : now + (350 + Math.random() * 350) * (resting ? 2.6 : 1);   // hvile: roligere blunking
  }
  // DOM-budsjett i rolig tomgang: ~22 endringer/s på brettet (bøtte som fylles; handlinger kan låne litt)
  const BUDGET_RATE = 20, budget = { tok: 10, t: 0 };
  let domOps = 0, idleTickNo = 0, quietTicks = 0;
  const lifeSaid = {};
  function spend(n) { domOps += n; if (calmNow) budget.tok = Math.max(-6, budget.tok - n); }
  const budgetLow = () => calmNow && budget.tok < 2;
  let calmOn = opts.calm !== false, calmNow = false, calmDt = 0, lastTick = 0;
  // hvile (se frame): sist spilleren gjorde noe (performance.now())
  const REST_MS = 4500, REST_PICK = 7500;
  let lastAct = performance.now(), resting = false, restPickAt = 0;
  function poke() {
    lastAct = performance.now();
    if (resting) { resting = false; boardEl.classList.remove('sb-rest'); quietTicks = 0; }
    kick();
  }
  // nær linja som dras (±1 rad/kolonne), eller med i et treff som er i ferd med å oppstå
  function nearLine(rc) {
    const d = drag; if (!d || !d.axis) return true;
    const k = d.axis === 'row' ? rc[0] : rc[1];
    if (Math.abs(k - d.idx) <= 1) return true;
    return !!(d.A && !d.near && d.A.matched.has(rc[0] * N + rc[1]));
  }
  function frame(now) {
    raf = 0;
    if (destroyed || paused) return;
    // ekte tid (maks 100 ms per bilde): avspillingen strekkes ikke ut på trege telefoner; lengre hikk hoppes over
    const rdt = Math.max(0, now - lastReal), dt = Math.min(100, rdt); lastReal = now;
    T += dt * speed();
    // belastning: glidende snitt av bildetiden; over ~20 ms regnes maskinen som presset (med hysterese)
    frameNo++; dtAvg += (Math.min(100, rdt) - dtAvg) * .08;
    strained = strained ? dtAvg > 17.5 : dtAvg > 21;
    // ventetider
    for (let i = waiters.length - 1; i >= 0; i--) if (T >= waiters[i].at) { const w = waiters[i]; waiters.splice(i, 1); w.res(); }
    for (let i = btimers.length - 1; i >= 0; i--) if (T >= btimers[i].at) { const b = btimers[i]; btimers.splice(i, 1); try { b.fn(); } catch (e) { console.warn(e); } }
    coachFrame(dt);
    blinkTick(now);
    // zoom
    const zk = 1 - Math.exp(-dt / 140);
    zoom.s += (zoom.ts - zoom.s) * zk; zoom.x += (zoom.tx - zoom.x) * zk; zoom.y += (zoom.ty - zoom.y) * zk;
    if (Math.abs(zoom.s - 1) < 0.0005 && zoom.ts === 1) { if (stage.style.transform) stage.style.transform = ''; zoom.s = 1; }
    else { stage.style.transformOrigin = `${(zoom.x * 100).toFixed(2)}% ${(zoom.y * 100).toFixed(2)}%`; stage.style.transform = `scale(${zoom.s.toFixed(4)})`; }
    if (glow) {
      let g = null; try { g = glow.fn(T); } catch (e) { g = null; }
      if (!g) clearGlow(); else { glow.el.style.transform = `scale(${Math.max(0.01, g.s).toFixed(3)})`; glow.el.style.opacity = clamp01(g.op).toFixed(3); }
    }
    if (!S) { raf = requestAnimationFrame(frame); return; }
    if (drag && drag.axis) stepDrag(now);
    if (poseDirty) { computePoses(); lastPose = T; poseDirty = false; }
    const bdt = dt * speed();
    // regissøren: sjeldne mikrohandlinger, 1–3 om gangen (ikke under avspilling, ikke med redusert bevegelse)
    const dragOn = !!(drag && drag.axis);
    // gag: avbrytes straks spilleren tar i brettet, en runde spilles, hammeren velger eller brettet endres
    if (life.gagOn() && (busy || drag || picking || reduced || !inputOn || viewVer !== gagVer)) hushGags();
    // alt annet liv glir også mykt tilbake (~150 ms) når spilleren tar i brettet, en runde spilles eller brettet endres
    hushNow = !!(busy || drag || picking || !inputOn);
    if (hushNow || viewVer !== lifeVer) { life.hush(T); lifeVer = viewVer; }
    // hvile (pass 7): etter REST_MS uten berøring står brettet stille – bare CSS-pusten og blunk går, og høyst én
    // liten handling / gag om gangen (hvert ~4. s). Løkka stopper helt mellom dem (tomgang 50–60 % → ~10 % CPU på en
    // svak telefon). Berøring, dra, avspilling, ny tilstand eller hint vekker alt med en gang (poke).
    const restOk = !busy && !dragOn && !picking && !reduced && inputOn && !cheerAll && !flinches.length && !settle && !watch && !glow && !waiters.length && !btimers.length &&
      !(coach && (coach.axis || coach.target)) && zoom.ts === 1;
    if (!restOk) lastAct = Math.max(lastAct, now - REST_MS + 1500);
    else if (!resting && now - lastAct > REST_MS) { resting = true; restPickAt = now + 900; boardEl.classList.add('sb-rest'); }
    const restPick = !resting || (now >= restPickAt && !life.gagOn() && ![...sprites.values()].some(x => x.lbusy));
    if (!busy && !reduced && !dragOn && restPick && life.wantPick(T)) {
      const cands = [];
      for (const sp of sprites.values()) {
        if (sp.anim || sp.dying || (drag && drag.lineIds && drag.lineIds.has(sp.id))) continue;
        const rc = poseCell.get(sp.id), o = rc && P && P[rc[0]] ? P[rc[0]][rc[1]] : null; if (!o) continue;
        const t = sp.tile; if (t.snowman) continue;
        cands.push({ id: sp.id, r: rc[0], c: rc[1], color: t.color, kind: t.kind && t.kind !== 'normal' ? t.kind : null, rare: t.rare ? rareKey(t.rare) : null, sleep: !!t.sleep, stubborn: !!t.stubborn, crate: !!t.crate, guard: !!t.guard, home: !!t.home, umb: !!t.umbrella, free: !!o.free });
      }
      const pk = life.pick(T, cands, { noGag: !!(drag || picking || !inputOn), lite: strained || budgetLow() || resting, calm: calmNow, ptr: hover && T - hover.t < 6000 ? [hover.x, hover.y] : null });
      if (pk && pk.gag) gagVer = viewVer;
      // liten stemme til livet på brettet: høyst én nynning og ett gjesp per bane (veldig svakt, se audio.js)
      const snd = pk && (pk.name === 'hum' ? 'hum' : pk.name === 'yawn' || pk.name === 'bigyawn' ? 'yawn' : '');
      if (snd && !lifeSaid[snd]) {
        lifeSaid[snd] = 1;
        const sp = sprites.get(pk.id);
        later(snd === 'hum' ? 350 : 380, () => { if (!busy && !(drag && drag.axis) && sp && !sp.dying && life.active(sp.id)) { try { A_()[snd]?.(who_(sp.tile)); } catch (e) {} } });
      }
      if (resting) restPickAt = now + REST_PICK + Math.random() * 1500;
    }
    // ivrige siste: én av dem vinker innimellom (~hvert 3. s)
    if (eagerList.length && !busy && !dragOn && !picking && !reduced && inputOn && now >= eagerAt) {
      eagerAt = now + 2600 + Math.random() * 1600;
      const e = eagerList[eagerI++ % eagerList.length], sp = e && sprites.get(e.tileId);
      if (sp && !sp.anim && !sp.dying && !life.active(sp.id) && cellOf.has(sp.id)) waveEager(sp);
    }
    rebBudget = strained ? (frameNo & 1 ? 1 : 0) : 2;                 // presset: én bakgrunnsfigur annethvert bilde (pass 8)
    // Rolig tomgang (ingen avspilling, dra, jubel eller hammer): figurene i ro tegnes «på toere» (~12 bilder/s, alle
    // i samme bilde), og ruteflyttinger glir mellom bildene med en kort CSS-overgang. Gir få DOM-endringer i sekundet.
    const calm = !busy && !dragOn && !picking && !cheerAll && !flinches.length && !settle && !watch && !reduced;
    calmDt += bdt;
    let idleNow = true;
    if (calm && calmOn) { idleNow = now - lastTick >= IDLE_TICK; if (idleNow) lastTick = now - Math.min(IDLE_TICK, now - lastTick - IDLE_TICK); }
    calmNow = calm && calmOn;
    budget.tok = Math.min(BUDGET_RATE, budget.tok + Math.min(100, Math.max(0, now - (budget.t || now))) / 1000 * BUDGET_RATE); budget.t = now;
    const idt = calmNow ? calmDt : bdt;
    if (idleNow) calmDt = 0;
    const ops0 = domOps; let lifeBusy = false;
    if (idleNow && calmNow) idleTickNo++;
    for (const sp of [...sprites.values()]) {
      if (sp.anim) { runAnim(sp, bdt); continue; }
      if (drag && drag.lineIds && drag.lineIds.has(sp.id)) continue;   // tegnes av stepDrag
      const rc = cellOf.get(sp.id); if (!rc) continue;
      if (!idleNow) continue;
      // under dra får fingeren maskinen: figurer som står i ro sjekkes bare innimellom, på omgang (naboene til linja,
      // ±1, ~15 ganger i sekundet; resten ~5) – men er en figur i bevegelse, fullføres den i full takt (glatt iver/blikk)
      if (dragOn && sp.rest && sp.parts && (frameNo + sp.id) % (nearLine(rc) ? 4 : 12)) { sp.napped = true; continue; }
      // rolig tomgang: en figur som står helt i ro (ingen handling, ingen utjevning) sjekkes annenhver gang
      if (calmNow && sp.rest && !sp.lbusy && sp.parts && ((idleTickNo + sp.id) & 1)) { sp.skipDt = (sp.skipDt || 0) + idt; continue; }
      // hvile: figurer uten handling står i posen de har (grunnlivet venter; hopp-vernet glatter når det våkner)
      if (resting && sp.rest && !sp.lbusy && sp.parts && !sp.ghost) { sp.skipDt = 0; continue; }
      idleFrame(sp, rc, idt + (sp.skipDt || 0)); sp.skipDt = 0;
      if (sp.lbusy || !sp.rest) lifeBusy = true;
    }
    // ingenting endret seg i dette bildet og ingen er i gang med noe: neste tomgangsbilde kan vente litt lenger
    if (idleNow && calmNow) quietTicks = domOps === ops0 && !lifeBusy ? quietTicks + 1 : 0;
    if (flinches.length && T - flinches[0].t0 > 2000) flinches.shift();
    if (cheerAll && T - cheerAll.t0 > 1800) cheerAll = null;
    if (settle && T - settle.t0 > 520) settle = null;
    if (watch && watch.t1 && T - watch.t1 > 500) watch = null;
    updateRopes(dt);
    try { pets.frame(T); } catch (e) { console.warn(e); }
    if (PETS_ON_BOARD || needsFrames()) raf = requestAnimationFrame(frame);
    else if (resting && quietTicks >= 1 && !lifeBusy) {
      // helt stille: våkn bare til neste blunk eller neste lille handling
      const nx = Math.min(restPickAt, bkOff || bkAt, eagerList.length ? eagerAt : Infinity) - performance.now();
      idleTimer = setTimeout(idleWake, Math.max(IDLE_TICK, nx));
    }
    else idleTimer = setTimeout(idleWake, Math.max(10, IDLE_TICK * (quietTicks >= 3 ? 2 : 1) - (performance.now() - now) - 6));
  }
  // én figur som står på plassen sin: grunnpose + reaksjoner + liv, glatt (hopp-vakt), og ny SVG bare ved ny pose
  function idleFrame(sp, rc, dt) {
    sp.x = rc[1]; sp.y = rc[0]; sp.rot = 0; sp.sc = 1; sp.op = 1; sp.z = 0;
    const t = sp.tile;
    if (t.snowman) {                                  // snømannen står helt stille (ingen liv, ingen pust)
      sp.lean = 0; sp.ox = sp.oy = 0; sp.qx = sp.qy = 1; sp.soft = false; sp.lbusy = false;
      const key = 'm' + t.snowman;
      sp.rest = key === sp.key && sp.facing === 'F';
      if (key !== sp.key || !sp.parts || sp.facing !== 'F') { sp.key = key; paint(sp, svgOf(t, {}), 'F'); } else paint(sp, sp.parts, 'F');
      return;
    }
    let o = idlePose(sp);
    const free = !!o.free; sp.over = o.over || 0;
    if (busy) o = moodPose(sp, o);
    const ex = { lean: 0, dx: 0, dy: 0, qx: 1, qy: 1, sc: 1, rot: 0 };
    if (cheerAll) reactCheer(sp, o, ex);
    if (flinches.length) reactFlinch(sp, o, ex);
    if (settle) reactSettle(sp, ex);
    reactEager(sp, o, dt);
    const hv = hover && T - hover.t < 6000 && !hushNow ? [hover.x - rc[1] - .5, hover.y - rc[0] - .5] : null;
    const le = life.apply(sp.id, o, T, { color: t.color, kind: t.kind && t.kind !== 'normal' ? t.kind : null, rare: t.rare ? rareKey(t.rare) : null, free, sleep: !!t.sleep, stubborn: !!t.stubborn, crate: !!t.crate,
      guard: !!t.guard, home: !!t.home, umb: !!t.umbrella,
      blinkOnly: reduced, reduced, hush: hushNow, ptr: hv, lite: strained || budgetLow(), lean: free && !t.sleep && !t.crate, sway: !!o.sway, calm: calmNow, cssBlink: true });
    setProps(sp, le.props);
    if (le.zd) sp.z = 10 + sp.y * 2 + le.zd;           // gag: den som strekker seg over i naboruta tegnes over (eller bak) naboen
    sp.lean = (le.lean || 0) + ex.lean;
    sp.soft = !!le.soft && !ex.lean;
    sp.lbusy = !!le.busy;
    sp.ox = (le.dx || 0) + ex.dx; sp.oy = (le.dy || 0) + ex.dy;
    sp.qx = (le.qx || 1) * ex.qx; sp.qy = (le.qy || 1) * ex.qy;
    sp.sc = (le.sc || 1) * ex.sc; sp.rot = (le.rot || 0) + ex.rot;
    // etter en pause i oppdateringen (fjernt under dra) glattes selv små endringer
    o = guard(sp, o, sp.napped ? .2 : 1); sp.napped = false;
    o = quantPose(o);
    // blikket mot raden som dras legges på etter hopp-vernet: øynene hopper (sakkader), ingen glidende mellomposer
    if (watch) reactWatch(sp, o);
    const key = poseKey(t, o);
    // svak maskin (bildene tar for lang tid): bakgrunnsfigurene tegner ny pose annethvert bilde, på omgang
    let skip = strained && sp.key && sp.parts && sp.facing === 'F' && ((frameNo + sp.id) & 1);
    // … og høyst noen få nye tegninger per bilde (de som har ventet lengst går foran; ingen venter mer enn noen få bilder)
    if (!skip && strained && key !== sp.key && sp.parts && sp.facing === 'F') {
      if (rebBudget > 0 || (sp.starve || 0) >= 5) rebBudget--;
      else { skip = true; sp.starve = (sp.starve || 0) + 1; }
    }
    // rolig tomgang: DOM-budsjettet (se spend) – tomt: grunnlivet venter (tegnes senere), handlinger får gå litt i minus
    if (!skip && calmNow && !sp.force && key !== sp.key && sp.parts && sp.facing === 'F' && budget.tok < (sp.lbusy ? -2 : 1)) { skip = true; sp.starve = (sp.starve || 0) + 1; }
    if (!skip) sp.starve = 0;
    sp.rest = key === sp.key && sp.facing === 'F' && !sp.gD;   // i ro: samme pose og ingen utjevning underveis
    if (!skip && (key !== sp.key || !sp.parts || sp.facing !== 'F')) { sp.key = key; sp.force = false; paint(sp, svgOf(t, o), 'F'); }
    else paint(sp, sp.parts, 'F');
  }
  // ekstra rute-transformer (vekt-skift, skvis, forskyvning) glir tilbake når en animasjon tar over
  function decayExtras(sp, dt) {
    const k = Math.exp(-dt / 90);
    if (sp.lean) { sp.lean *= k; if (Math.abs(sp.lean) < .02) sp.lean = 0; }
    if (sp.ox) { sp.ox *= k; if (Math.abs(sp.ox) < .0005) sp.ox = 0; }
    if (sp.oy) { sp.oy *= k; if (Math.abs(sp.oy) < .0005) sp.oy = 0; }
    if (sp.qx !== 1) { sp.qx = 1 + (sp.qx - 1) * k; if (Math.abs(sp.qx - 1) < .001) sp.qx = 1; }
    if (sp.qy !== 1) { sp.qy = 1 + (sp.qy - 1) * k; if (Math.abs(sp.qy - 1) < .001) sp.qy = 1; }
  }
  function runAnim(sp, dt = 16) {
    const a = sp.anim, local = T - a.t0, k = a.dur > 0 ? clamp01(local / a.dur) : 1;
    sp.dbgK = +k.toFixed(3);
    if (sp.prs) setProps(sp, null);
    decayExtras(sp, dt);
    for (const c of a.cues) if (!c.done && local >= c.at) { c.done = true; try { c.fn(sp); } catch (e) {} }
    let res = null;
    lastCall = null;
    const firstFrame = sp.ga !== a;
    // presset maskin (pass 8): flyttingen går i full takt, men figuren får ny tegning bare så ofte som maskinen rekker –
    // hver 2.–3. bilde, høyst 130 ms mellom (første og siste bilde og vendinger tegnes alltid)
    const nowR = lastReal;
    const hold = strained && !firstFrame && sp.parts && !sp.turn && local < a.dur && nowR - (sp.drawn || 0) < Math.min(130, Math.max(40, dtAvg * 2.5));
    holdDraw = hold ? sp.parts : null;
    try { res = a.fn(k, sp, local); } catch (e) { res = null; }
    holdDraw = null;
    if (hold && res) {
      if ((res[1] || 'F') === sp.facing) {
        if (lastCall && !lastCall.side && sp.facing === 'F') { if (reduced) guardReset(sp, lastCall.pose); else guard(sp, lastCall.pose, 2); }
        sp.ga = a; lastCall = null;
        paint(sp, sp.parts, sp.facing); sp.key = '';
        return;
      }
      lastCall = null;
      try { res = a.fn(k, sp, local); } catch (e) { res = null; }       // snudde seg: tegn likevel
    }
    if (!firstFrame || !sp.drawn) sp.drawn = nowR; else sp.drawn = nowR - (sp.id % 3) * dtAvg * .8;   // ikke alle i samme bilde
    if (res) {
      // forfra: også animasjonene går gjennom hopp-vernet (med romsligere grense, så raske bevegelser får være raske)
      if (lastCall && !lastCall.side && (res[1] || 'F') === 'F') {
        const lc = lastCall, g = reduced ? (guardReset(sp, lc.pose), lc.pose) : guard(sp, lc.pose, firstFrame ? 1 : 2);
        if (g !== lc.pose) { const np = svgOf(lc.tile, g, false, 1, lc.raw); res = [{ ...np, ov: res[0].ov }, 'F']; }
      } else guardReset(sp);
      sp.ga = a;
      paint(sp, res[0], res[1] || 'F');
      sp.key = '';
    } else {
      let o = idlePose(sp);
      if (busy) o = moodPose(sp, o);
      o = guard(sp, o);
      paint(sp, svgOf(sp.tile, o), 'F'); sp.key = '';
    }
    if (local >= a.dur && sp.anim === a) {
      for (const c of a.cues) if (!c.done) { c.done = true; try { c.fn(sp); } catch (e) {} }
      sp.anim = null;
      if (a.kill) killSprite(sp);
      else { sp.rot = 0; sp.sc = 1; sp.op = 1; sp.z = 0; sp.rope = -1; if (a.then) a.then(sp); }
    }
  }

  // ─────────── reaksjoner ───────────
  let cheerAll = null;                     // hele brettet jubler kort (stor kombo / kaskade ≥ 3)
  const flinches = [];                     // smell: nære figurer rygger, holder seg for ørene eller dukker
  let watch = null;                        // dra: figurene i nærheten ser mot raden som beveger seg
  const envl = (u, a, b = a) => smooth(Math.min(u / a, (1 - u) / b, 1));
  function liftPose(o, h) {
    if (h <= .01) return;
    o.by = (o.by || 0) - h;
    o.LF = [(o.LF || [43, 95])[0], (o.LF || [43, 95])[1] - h]; o.RF = [(o.RF || [57, 95])[0], (o.RF || [57, 95])[1] - h];
    o.shadowK = Math.min(o.shadowK ?? 1, 1 - Math.min(.7, h / 14));
  }
  function handTo(o, key, tgt, e, arc = 0) {
    const by = o.by || 0, from = o[key] || (key === 'LH' ? DEF_LH(by) : DEF_RH(by)), p = lerpP(from, tgt, e), s = key === 'LH' ? -1 : 1;
    o[key] = [p[0] + s * Math.sin(Math.PI * e) * arc, p[1]];
  }
  // jubel over hele brettet; startes ikke på nytt midt i en jubel (armene ville falt ned med et rykk)
  function cheerBoard(x, y) { if (!reduced && !(cheerAll && T - cheerAll.t0 < 1300)) { cheerAll = { t0: T, x, y }; kick(); } }
  function reactCheer(sp, o, ex) {
    const t = sp.tile; if (t.sleep) return;
    const d = Math.hypot(sp.x + .5 - cheerAll.x, sp.y + .5 - cheerAll.y);
    const local = T - cheerAll.t0 - d * 45, D = 820;
    if (local <= 0 || local >= D) return;
    const u = local / D, e = envl(u, .16, .3);
    if (t.crate) { o.cby = -3.2 * Math.abs(Math.sin(u * TAU)) * e; o.face = 'happy'; return; }
    if (t.stubborn) { o.lx = lerp(o.lx || 0, (cheerAll.x - sp.x - .5) / (d || 1) * 1.6, e); return; }
    handTo(o, 'LH', [30, 12], e, 6); handTo(o, 'RH', [70, 12], e, 6);
    o.straight = e > .7; o.thumb = null; o.wink = 0;
    liftPose(o, Math.abs(Math.sin(u * TAU)) * 5 * e);
    if (e > .3) o.face = 'open';
    ex.qy *= 1 - .03 * e * Math.max(0, -Math.sin(u * TAU * 2));
  }
  function flinch(x, y, R = 2.6, pw = 1) { if (!reduced) { flinches.push({ x, y, t0: T, R, pw }); kick(); } }
  // skyvet lander: linja skvises og strekkes som en bølge i fartsretningen; naboene får så vidt et dytt
  let settle = null;
  function reactSettle(sp, ex) {
    const q = settle, row = q.axis === 'row', a = row ? sp.y : sp.x, b = row ? sp.x : sp.y, off = Math.abs(a - q.idx);
    if (off > 1.01 || sp.tile.snowman) return;
    const local = T - q.t0 - (q.dir > 0 ? N - 1 - b : b) * 14; if (local <= 0 || local > 330) return;
    const u = local / 330, w = Math.sin(u * TAU * 1.25) * Math.pow(1 - u, 1.6) * q.pw * (off > .5 ? .22 : 1);
    if (row) { ex.lean += q.dir * 6 * w; ex.qy *= 1 - .1 * Math.abs(w); ex.qx *= 1 + .07 * Math.abs(w); }
    else { ex.qy *= 1 - .15 * w; ex.qx *= 1 + .1 * w; }
  }
  function reactFlinch(sp, o, ex) {
    const t = sp.tile;
    for (const f of flinches) {
      const dx = sp.x + .5 - f.x, dy = sp.y + .5 - f.y, d = Math.hypot(dx, dy);
      if (d >= f.R || d < .3) continue;
      const local = T - f.t0 - d * 25, D = 720;
      if (local <= 0 || local >= D) continue;
      const e = envl(local / D, .1, .5) * f.pw * (1 - d / f.R * .55), nx = dx / d, ny = dy / d, by = o.by || 0;
      if (t.sleep) { o.nod = (o.nod || 0) - 3 * e; continue; }
      if (t.crate) { o.cby = (o.cby || 0) + 3 * e; continue; }
      if (!t.stubborn) {
        if (sp.id % 3 === 0) { handTo(o, 'LH', [41, 11 + by], e, 5); handTo(o, 'RH', [59, 11 + by], e, 5); o.by = by + 4.5 * e; }   // dukker
        else { handTo(o, 'LH', [33, 31 + by], e, 4); handTo(o, 'RH', [67, 31 + by], e, 4); }                                   // for ørene
        o.straight = false; o.thumb = null; o.wink = 0;
      }
      if (e > .3) o.face = t.stubborn ? 'stubborn' : 'squeeze';
      o.lx = lerp(o.lx || 0, -nx * 1.5, e);
      ex.lean += nx * 6 * e; ex.dx += nx * .06 * e; ex.dy += ny * .04 * e;
    }
  }
  function reactWatch(sp, o) {
    const t = sp.tile; if (t.sleep) return;
    const dx = watch.gx - (sp.x + .5), dy = watch.gy - (sp.y + .5), d = Math.hypot(dx, dy);
    let w = smooth((T - watch.t0) / 220) * (watch.t1 ? 1 - smooth((T - watch.t1) / 420) : 1) * clamp01((3.3 - d) / 1.5);
    if (w <= 0.01 || d < .2) return;
    // blikket flytter seg i små rykk (som ekte øyne), ikke for hvert bilde: holder til målet er > 0,7 unna
    const nx = dx / d, ny = dy / d;
    // øynene hopper (sakkader): fullt blikk eller ikke noe, på et grovt rutenett – færre unike tegninger under dra
    w = w > .45 ? 1 : 0; if (!w) return;
    const tx = Math.round(lerp(o.lx || 0, nx * 2, w) * 2) / 2, ty = Math.round(lerp(o.ly || 0, ny * 1.6, w) * 2) / 2, th = Math.round(lerp(o.hx ?? 50, 50 + nx * 2.2, w) * 2) / 2;
    const g = sp.gz;
    if (!g || g.t !== watch.t0 || Math.abs(g.lx - tx) + Math.abs(g.ly - ty) > .7 || Math.abs(g.hx - th) > .7) sp.gz = { t: watch.t0, lx: tx, ly: ty, hx: th };
    o.lx = sp.gz.lx; o.ly = sp.gz.ly; o.hx = sp.gz.hx;
  }
  // ivrige: figurer som snart blir del av treffet (raden ligger nesten på plass) hopper litt med armene opp
  function reactEager(sp, o, dt) {
    let want = 0;
    const d = drag;
    if (d && d.axis && !d.snap && d.A && !d.near && !sp.tile.sleep && !sp.tile.crate) {
      const rc = d.pcell && d.pcell.get(sp.id);
      if (rc && d.A.matched.has(rc[0] * N + rc[1])) want = smooth((.5 - Math.abs(d.off - d.steps)) / .4);
    }
    sp.eg = (sp.eg || 0) + (want - (sp.eg || 0)) * (1 - Math.exp(-dt / 90));
    if (sp.eg < .01) { sp.eg = 0; return; }
    const e = smooth(sp.eg), by = o.by || 0;          // myk start: armene akselererer opp, ingen rykk
    if (!sp.tile.stubborn) { handTo(o, 'LH', [30, 30 + by], e * .9, 4); handTo(o, 'RH', [70, 30 + by], e * .9, 4); o.thumb = null; }
    // hoppet i 10 faser (som gangen): tegningene går igjen og gjenbrukes (ikke en ny SVG hvert bilde)
    const eph = Math.round((T / 1000 * 2.3 + sp.id / TAU) * 10) / 10;
    liftPose(o, Math.abs(Math.sin(eph * TAU)) * 3.2 * (e > .97 ? 1 : Math.round(e * 6) / 6));
    if (e > .35) o.face = sp.tile.stubborn ? 'stubborn' : 'open';
  }

  // tau for figurer som sklir ned ovenfra
  function updateRopes(dt) {
    const want = new Array(N).fill(-9);
    for (const sp of sprites.values()) if (sp.rope >= 0 && sp.rope < N) want[sp.rope] = Math.max(want[sp.rope], sp.y + ROPE_HAND);
    for (let c = 0; c < N; c++) {
      let r = ropeEls[c];
      if (!r) {
        if (want[c] < -1) continue;
        const el = document.createElement('div'); el.className = 'sb-rope';
        const tile = ropeTile(), rw = tile ? .075 : .04;
        el.style.left = ((c + ROPE_X - rw / 2) / N * 100).toFixed(3) + '%'; el.style.width = (rw / N * 100).toFixed(3) + '%'; if (tile) el.style.setProperty('--sb-rope', tile);
        ropes.appendChild(el); r = ropeEls[c] = { el, b: want[c] };
      }
      if (want[c] > -1) r.b = want[c];                       // tauet følger hendene nøyaktig
      else r.b -= dt / 1000 * speed() * 14;                   // trekkes opp igjen
      const vis = r.b > -1.05;
      r.el.style.display = vis ? 'block' : 'none';
      if (vis) { r.el.style.top = (-1.2 / N * 100).toFixed(3) + '%'; r.el.style.height = ((r.b + 1.2) / N * 100).toFixed(3) + '%'; }
    }
  }

  // ─────────── dra ───────────
  const magnet = x => { const b = Math.round(x), t = x - b; return b + Math.sign(t) * .5 * Math.pow(Math.abs(2 * t), 2); };
  function cellAt(e) {
    const b = boardEl.getBoundingClientRect(), cs = b.width / N;
    return { r: Math.floor((e.clientY - b.top) / cs), c: Math.floor((e.clientX - b.left) / cs), cs };
  }
  let picking = null;
  function onDown(e) {
    poke();
    hushGags();
    if (picking && S && !busy) {
      const { r, c } = cellAt(e);
      e.preventDefault();
      if (r < 0 || c < 0 || r >= N || c >= N) return;
      pickHl.style.width = pickHl.style.height = (100 / N) + '%';
      pickHl.style.transform = `translate(${c * 100}%,${r * 100}%)`;
      const p = picking; picking = null; boardEl.classList.remove('sb-pick');
      p({ r, c });
      return;
    }
    if (!S || !inputOn || busy || destroyed || (drag && drag.snap)) return;
    if (e.button != null && e.button > 0) return;
    const { r, c, cs } = cellAt(e);
    if (r < 0 || c < 0 || r >= N || c >= N) return;
    if (coach && coach.hint) setCoach(null);            // hint-hånda forsvinner når spilleren tar i brettet
    if (isVoid(r, c)) return;                            // tom rute: ingenting å ta tak i
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) {}
    drag = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, r, c, cs, axis: null, dead: false, steps: 0, raw: 0, off: 0, dir: 0, lastMove: 0, near: true, clasp: null };
    boardEl.classList.add('sb-dragging');
    e.preventDefault();
    clearTimeout(holdT); holdT = typeof onInspect === 'function' ? setTimeout(holdFire, HOLD_MS, drag, performance.now()) : 0;
  }
  // langt trykk uten å dra (pass 8): onInspect(tile, r, c, {x, y}) – draget avsluttes uten skyv. Blir det et drag (6 px),
  // slippes fingeren eller skjer noe annet, skjer ingenting.
  const HOLD_MS = 480;
  let holdT = 0;
  function inspect(r, c, pos) {
    const t = view[r] && view[r][c]; if (!t || typeof onInspect !== 'function') return false;
    try { onInspect(t, r, c, pos); } catch (e) { console.warn(e); }
    return true;
  }
  function holdFire(d, t0) {
    holdT = 0;
    // the page stood still (slow phone): finger moves may still be waiting in line – let them in first, or a drag is lost
    if (d && d === drag && !d.axis && performance.now() - t0 > HOLD_MS + 60) { holdT = setTimeout(holdFire, 90, d, performance.now() - HOLD_MS + 90); return; }
    if (!d || d !== drag || d.axis || d.dead || d.snap || busy || picking || destroyed || !inputOn) return;
    if (!(view[d.r] && view[d.r][d.c])) return;
    drag = null; boardEl.classList.remove('sb-dragging'); clearDr(); hl.style.opacity = 0;
    try { boardEl.releasePointerCapture(d.pid); } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
    inspect(d.r, d.c, { x: d.x0, y: d.y0 });
  }
  function onMove(e) {
    if (!drag && e.pointerType === 'mouse') { const b = boardEl.getBoundingClientRect(), cs = b.width / (N || 1); hover = { x: (e.clientX - b.left) / cs, y: (e.clientY - b.top) / cs, t: T }; poke(); }
    if (picking && !drag) {
      const { r, c } = cellAt(e);
      if (r >= 0 && c >= 0 && r < N && c < N) { pickHl.style.width = pickHl.style.height = (100 / N) + '%'; pickHl.style.transform = `translate(${c * 100}%,${r * 100}%)`; }
      return;
    }
    if (!drag || e.pointerId !== drag.pid || drag.dead || drag.snap) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      const axis = Math.abs(dx) > Math.abs(dy) ? 'row' : 'col', idx = axis === 'row' ? drag.r : drag.c;
      if (ringOf(axis, idx).length < 2) { drag.dead = true; return; }      // linja er (nesten) bare hull
      if (!canShift(S, axis, idx)) { refuse(axis, idx); drag.dead = true; return; }
      drag.x0 += Math.sign(dx) * (axis === 'row' ? 6 : 0); drag.y0 += Math.sign(dy) * (axis === 'col' ? 6 : 0);
      startLine(axis, idx);
    }
    const L = Math.min(S.maxLen || 1, drag.M || N), raw = (drag.axis === 'row' ? e.clientX - drag.x0 : e.clientY - drag.y0) / drag.cs;
    const cl = clamp(raw, -L, L), over = raw - cl;
    const prev = drag.off;
    drag.raw = cl;
    drag.off = magnet(cl) + Math.sign(over) * Math.min(.25, Math.abs(over) * .2);   // litt gummistrikk forbi maks
    if (Math.abs(drag.off - prev) > .004) { drag.dir = Math.sign(drag.off - prev); drag.lastMove = performance.now(); }
    drag.trav = (drag.trav || 0) + Math.abs(drag.off - prev);
    if (!drag.dizzy && !drag.door && drag.M > 1 && drag.trav >= 3 * drag.M) dizzyLine(drag);
    const steps = Math.round(cl);
    drag.near = Math.abs(drag.off - Math.round(drag.off)) < NEAR;
    if (steps !== drag.steps) setPreview(steps);
    kick();
  }
  // pusten fryses under dra: 64 sammensatte pust-lag koster mer enn selve dra-arbeidet på svake mobiler.
  // Fryses i nøyaktig fase og fortsetter derfra etterpå (ny forsinkelse = tiden den hadde gått) – ingen sprang.
  // Alt skjer uten tvungen stil-omregning: fasen leses mens stilen er ren, verdien regnes ut her.
  let frozen = null;
  const breathEase = bezier(.42, 0, .58, 1);
  function freezeBreath() {
    if (frozen) return;
    frozen = [];
    for (const a of !reduced && document.getAnimations ? document.getAnimations() : []) {
      const el = a.effect && a.effect.target;
      if (!el || !el.classList || !el.classList.contains('sb-hw')) continue;
      const ct = a.effect.getComputedTiming(), p = ct.progress;
      if (p == null) continue;
      const deep = a.animationName === 'sb-breath2', e = breathEase(p);
      el.style.transform = `scale(${(1 + (deep ? .022 : .012) * e).toFixed(4)},${(1 + (deep ? .05 : .027) * e).toFixed(4)})`;
      frozen.push([el, ct.localTime - a.effect.getTiming().delay]);
    }
    boardEl.classList.add('sb-still'); amb.classList.add('sb-p');
  }
  function thawBreath() {
    if (!frozen) return;
    const f = frozen; frozen = null;
    boardEl.classList.remove('sb-still'); amb.classList.remove('sb-p');
    for (const [el, act] of f) {
      el.style.transform = '';
      if (act >= 0) el.style.animationDelay = (-act / 1000).toFixed(3) + 's';
    }
    for (const sp of sprites.values()) if (sp.ghost) ghostBreath(sp);
  }
  const clearDr = () => { for (const e of boardEl.querySelectorAll('.sb-dr')) e.classList.remove('sb-dr'); thawBreath(); };
  function startLine(axis, idx) {
    freezeBreath();   // først, mens stilen ennå er ren
    const d = drag; d.axis = axis; d.idx = idx;
    d.door = axis === 'row' ? S.doors?.rows?.has(idx) : S.doors?.cols?.has(idx);
    // ringen: plassene i linja som ikke er tomme (uten hull: 0..N-1, som før)
    d.ring = ringOf(axis, idx); d.M = d.ring.length;
    d.tiles = d.ring.map(i => (axis === 'row' ? view[idx][i] : view[i][idx])).filter(Boolean);
    if (d.tiles.length !== d.M) { d.ring = d.tiles.map(t => (axis === 'row' ? cellOf.get(t.id)[1] : cellOf.get(t.id)[0])); d.M = d.ring.length; }
    d.sprites = d.tiles.map(t => sprites.get(t.id) || makeSprite(t));
    d.lineIds = new Set(d.tiles.map(t => t.id));
    for (const sp of d.sprites) { sp.anim = null; if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; } if (!d.door) addGhost(sp); }
    for (const sp of d.sprites) { sp.el.classList.add('sb-dr'); if (sp.ghost) sp.ghost.el.classList.add('sb-dr'); }
    d.walkPh = d.sprites.map(() => 0);
    if (d.door) {
      const L = Math.min(S.maxLen || 1, N);
      d.incoming = (peekIncoming(S, axis, idx, L) || []).map(t => { const sp = makeSprite({ ...t }); sp.op = 0; sp.x = -5; sp.y = -5; d.lineIds.add(sp.id); return sp; });
    } else d.incoming = [];
    hl.style.width = axis === 'row' ? '100%' : (100 / N) + '%'; hl.style.height = axis === 'row' ? (100 / N) + '%' : '100%';
    hl.style.transform = axis === 'row' ? `translateY(${idx * 100}%)` : `translateX(${idx * 100}%)`;
    hl.classList.remove('sb-lock'); hl.style.opacity = 1; maskLine(hl, axis, idx);
    setPreview(0);
  }
  function setPreview(steps) {
    const d = drag; d.steps = steps;
    let pv;
    try { pv = shiftPreview(S, d.axis, d.idx, steps); } catch (e) { pv = { grid: S.grid }; }
    // forhåndsvisningen bruker visningens egne brikkeobjekter (samme id)
    const byId = new Map(); for (const row of view) for (const t of row) if (t) byId.set(t.id, t);
    for (const sp of d.incoming) { sp.own = sp.own || sp.tile; sp.tile = sp.own; byId.set(sp.id, sp.own); }
    // en figur målet trenger kommer inn igjen gjennom motsatt dør (engine: returned): vis den, ikke den tilfeldige nye
    if (steps && d.incoming.length && pv.returned) for (const t of pv.returned) {
      const p = d.ring.findIndex(i => { const q = d.axis === 'row' ? pv.grid[d.idx][i] : pv.grid[i][d.idx]; return q && q.id === t.id; });
      const sp = p < 0 ? null : d.incoming[steps > 0 ? steps - 1 - p : p - d.M - steps];
      if (sp) sp.tile = byId.get(t.id) || t;
    }
    d.pgrid = pv.grid.map(row => row.map(t => (t ? byId.get(t.id) || t : null)));
    d.pcell = new Map(); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = d.pgrid[r][c]; if (t) d.pcell.set(t.id, [r, c]); }
    d.A = analysisOf(d.pgrid);
    d.F = forecastFor(d.pgrid, steps);
    if (pipKey || (S.pipNext && S.pipNext.length)) renderPip(d.pgrid);
    renderHints(d.A, d.near, false);
    renderForecast(d.F, d.near && steps !== 0);
    poseDirty = true;
  }
  // ─────────── forvarsel under dra ───────────
  // Hva treffet i den viste stillingen gir med en gang (engine.dragPreview – bare synlig informasjon): et lite merke
  // der en spesial dannes («Lifter!»), navnet på en superkombo mellom de to, og et blink på hindringer som treffes.
  const FC_NAME = { bearer: 'Lifter', acrobat: 'Acrobat', conductor: 'Conductor', circus: 'Circus', postman: 'Postman' };
  const FC_COL = { bearer: '#f4a72c', acrobat: '#ff6fae', conductor: '#a77bff', circus: '#3fc4e8', postman: '#e2412f' };
  const FC_HIT = { wake: '#9fd0ff', crate: '#e2a865', guard: '#ffd23f', snowman: '#e9f4ff', stubborn: '#c9c2e6', umbrella: '#ff9ec7', snow: '#ffffff' };
  function forecastFor(grid, steps) {
    if (!steps || typeof ENG.dragPreview !== 'function' || !S) return null;
    try { return ENG.dragPreview({ ...S, grid }); } catch (e) { return null; }
  }
  let fcKey = '';
  function renderForecast(F, show) {
    const nl = F && F.nearLinks && F.nearLinks[0], dl = (F && F.deliveries) || [];
    const has = !!(F && ((F.specials && F.specials.length) || (F.superCombos && F.superCombos.length) || (F.hits && F.hits.length) || nl || dl.length));
    const key = has ? JSON.stringify([F.specials, (F.superCombos || []).map(x => [x.cells, x.name]), (F.hits || []).filter(h => h.type !== 'snow'), nl ? [nl.cells, nl.links] : 0, dl.map(x => x.to)]) : '';
    if (key !== fcKey) {
      fcKey = key;
      const pc = v => (clamp(v, .25, N - .25) / N * 100).toFixed(3) + '%';
      let h = '';
      if (has) {
        // nesten-kjede (pass 7): ett steg til gir en kjede – svak stiplet ramme rundt løpene og «×2 – one step»
        if (nl && nl.runs && !(F.superCombos && F.superCombos.length)) {
          const pp = v => (v / N * 100).toFixed(3) + '%';
          for (const run of nl.runs) {
            let r0 = N, r1 = -1, c0 = N, c1 = -1; for (const [r, c] of run) { r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
            h += `<div class="sb-fnl" style="left:${pp(c0 + .06)};top:${pp(r0 + .06)};width:${pp(c1 - c0 + .88)};height:${pp(r1 - r0 + .88)}"></div>`;
          }
          const [cx0, cy0] = centroid(nl.cells);
          h += `<div class="sb-fnt" style="left:${pc(cx0)};top:${pc(cy0)}">×${nl.links} – one step</div>`;
        }
        // Postbudet går av: hvor pakken havner (3×3)
        for (const x of dl) {
          if (!x.to) continue;
          const [tr, tc] = x.to, pp = v => (clamp(v, 0, N) / N * 100).toFixed(3) + '%';
          const a0 = Math.max(0, tc - 1), b0 = Math.max(0, tr - 1), a1 = Math.min(N, tc + 2), b1 = Math.min(N, tr + 2);
          h += `<div class="sb-fdl" style="left:${pp(a0 + .04)};top:${pp(b0 + .04)};width:${pp(a1 - a0 - .08)};height:${pp(b1 - b0 - .08)}"><i>${spIcon('postman', '#e2412f')}</i></div>`;
        }
        for (const x of F.hits || []) {
          if (x.type === 'snow') continue;               // snøen er under alle treff – ikke støy
          const col = FC_HIT[x.type] || '#fff';
          h += `<div class="sb-fhit" style="left:${pc(x.c + .8)};top:${pc(x.r + .2)}">${hasSpr('stageo.star') ? sprSvg('stageo.star', 'sb-ic') : `<svg viewBox="-12 -12 24 24"><path d="M0,-11L2.6,-3.6L10.4,-3.4L4.2,1.4L6.4,9L0,4.6L-6.4,9L-4.2,1.4L-10.4,-3.4L-2.6,-3.6Z" fill="${col}" stroke="#2a1d2e" stroke-width="2" stroke-linejoin="round"/></svg>`}</div>`;
        }
        for (const x of F.specials || []) {
          const col = FC_COL[x.kind] || '#f4a72c';
          h += `<div class="sb-fsp" style="--c:${col};left:${pc(x.c + .5)};top:${pc(x.r + .36)}"><i>${spIcon(x.kind, col)}</i><b>${FC_NAME[x.kind] || 'Special'}!</b></div>`;
        }
        for (const x of F.superCombos || []) {
          const [[r1, c1], [r2, c2]] = x.cells;
          h += `<div class="sb-fsc" style="left:${pc((c1 + c2) / 2 + .5)};top:${pc((r1 + r2) / 2 + .1)}">✦ ${escapeHtml(x.name || 'Super combo')}!</div>`;
        }
      }
      fcL.innerHTML = h;
    }
    fcL.classList.toggle('sb-on', !!(show && has));
  }
  function spIcon(kind, col) {
    if (hasSpr('stageo.i-' + kind)) return sprSvg('stageo.i-' + kind, 'sb-ic');
    const st = 'stroke="#2a1700" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"';
    const sym = kind === 'bearer' ? `<path d="M0,-5.6V5.6M-3.4,-2.6L0,-6L3.4,-2.6M-3.4,2.6L0,6L3.4,2.6" ${st}/>`
      : kind === 'acrobat' ? `<path d="M-5.6,0H5.6M-2.6,-3.4L-6,0L-2.6,3.4M2.6,-3.4L6,0L2.6,3.4" ${st}/>`
      : kind === 'postman' ? `<rect x="-5.6" y="-4" width="11.2" height="8" rx="1.2" fill="#fffaf0" stroke="#2a1700" stroke-width="1.8"/><path d="M-5,-3.4L0,.8L5,-3.4" stroke="#2a1700" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`
      : kind === 'conductor' ? `<path d="M0,-6L1.8,-1.9L6,-1.6L2.8,1.2L3.7,5.4L0,3.2L-3.7,5.4L-2.8,1.2L-6,-1.6L-1.8,-1.9Z" fill="#2a1700"/>`
      : `<circle r="2" fill="#2a1700"/><path d="M0,-6.2V-3.8M0,6.2V3.8M-6.2,0H-3.8M6.2,0H3.8" stroke="#2a1700" stroke-width="2" stroke-linecap="round"/>`;
    return `<svg viewBox="-11 -11 22 22"><circle r="10" fill="${col}" stroke="#fffaf0" stroke-width="1.8"/>${sym}</svg>`;
  }
  // låst linje (kasse) eller ingen skyv igjen: raden rister kort.
  // Låst: røde striper over hele linja, hengelås ved begge kanter, kassen(e) som låser vrikker – og main får beskjed
  // (onRefuse) så første gang per bane kan forklares med et hint.
  const PADLOCK = `<svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><circle cx="20" cy="21" r="19" fill="#2a1d2e" opacity=".82"/><path d="M13.5 18v-4.2a6.5 6.5 0 0 1 13 0V18" fill="none" stroke="#ffd6d6" stroke-width="3.4" stroke-linecap="round"/><rect x="10.5" y="17.5" width="19" height="14" rx="3.2" fill="#ff6b6b"/><circle cx="20" cy="23.4" r="2.1" fill="#5a1520"/><path d="M20 24.5v3" stroke="#5a1520" stroke-width="2" stroke-linecap="round"/></svg>`;
  const padlock = () => (hasSpr('stageo.lock') ? sprSvg('stageo.lock') : PADLOCK);
  let lockT = 0;
  function showLock(axis, idx) {
    const row = axis === 'row';
    lockOv.style.width = row ? '100%' : (100 / N) + '%'; lockOv.style.height = row ? (100 / N) + '%' : '100%';
    lockOv.style.transform = row ? `translateY(${idx * 100}%)` : `translateX(${idx * 100}%)`;
    lockOv.classList.toggle('sb-col', !row); lockOv.style.setProperty('--sb-rp', row ? 'var(--sb-rpr,none)' : 'var(--sb-rpc,none)');
    // hengelåsene står inne i linja ved begge kantene
    const key = axis + idx;
    if (lockOv.dataset.k !== key) {
      lockOv.dataset.k = key;
      lockOv.innerHTML = `<div class="sb-padlock" style="${row ? 'left:' + (.5 / N * 100).toFixed(3) + '%;top:50%' : 'left:50%;top:' + (.5 / N * 100).toFixed(3) + '%'}">${padlock()}</div>` +
        `<div class="sb-padlock" style="${row ? 'left:' + ((N - .5) / N * 100).toFixed(3) + '%;top:50%' : 'left:50%;top:' + ((N - .5) / N * 100).toFixed(3) + '%'}">${padlock()}</div>`;
    }
    maskLine(lockOv, axis, idx);
    lockOv.classList.remove('sb-out');
    if (!lockOv.classList.contains('sb-on')) { void getComputedStyle(lockOv).opacity; lockOv.classList.add('sb-on'); }
    clearTimeout(lockT);
    lockT = setTimeout(() => { lockOv.classList.add('sb-out'); lockOv.classList.remove('sb-on'); }, 950);
  }
  function refuse(axis, idx) {
    const locked = !!(S.movesLeft > 0);
    A_()[locked ? 'thud' : 'ui']();
    try { navigator.vibrate && navigator.vibrate(locked ? [12, 40, 12] : 8); } catch (e) {}
    hl.style.width = axis === 'row' ? '100%' : (100 / N) + '%'; hl.style.height = axis === 'row' ? (100 / N) + '%' : '100%';
    hl.style.transform = axis === 'row' ? `translateY(${idx * 100}%)` : `translateX(${idx * 100}%)`;
    hl.classList.toggle('sb-lock', false); hl.style.opacity = locked ? 0 : 1; maskLine(hl, axis, idx);
    // hva låser: kasse (rad og kolonne) eller vakt (bare raden)
    let by = null;
    for (let i = 0; i < N; i++) { const t = axis === 'row' ? view[idx][i] : view[i][idx]; if (t && t.crate) { by = 'crate'; break; } if (t && t.guard && axis === 'row') by = 'guard'; }
    if (locked) showLock(axis, idx);
    else setTimeout(() => { if (!drag || drag.dead) { hl.style.opacity = 0; } }, 260);
    const amp = locked ? .06 : .04;
    for (let i = 0; i < N; i++) {
      const t = axis === 'row' ? view[idx][i] : view[i][idx]; if (!t) continue;
      const sp = sprites.get(t.id); if (!sp || (sp.anim && !sp.anim.refuse)) continue;
      const r0 = axis === 'row' ? idx : i, c0 = axis === 'row' ? i : idx;
      if (locked && t.guard && axis === 'row') {
        // vakta som låser raden: blåser i fløyta og rister på hodet
        anim(sp, 760, (k, s, local) => {
          const e = envl(k, .1, .4), w = Math.sin(local / 1000 * TAU * 4.2) * e;
          s.x = c0; s.y = r0 - Math.abs(Math.sin(local / 1000 * TAU * 2.1)) * .03 * e;
          const o = idlePose(s); o.whistle = e > .3 ? 1 : 0; o.hx = (o.hx ?? 50) + w * 2.4; o.tilt = (o.tilt || 0) + w * 3; o.face = 'stubborn';
          return [svgOf(s.tile, o)];
        });
        sp.anim.refuse = true;
        continue;
      }
      if (locked && t.crate) {
        // kassen som låser: vrikker fra side til side rundt foten og hopper litt (myk konvolutt, ingen rykk)
        anim(sp, 760, (k, s, local) => {
          const e = envl(k, .08, .45), w = Math.sin(local / 1000 * TAU * 4.6);
          s.x = c0; s.y = r0 - Math.abs(Math.sin(local / 1000 * TAU * 2.3)) * .05 * e; s.rot = w * 7 * e;
          const o = idlePose(s); o.cby = (o.cby || 0) - 2.2 * e * Math.abs(w); o.face = 'open';
          return [svgOf(s.tile, o)];
        });
        sp.anim.refuse = true;
        continue;
      }
      // raden rister, og figurene rister på hodet («nei, nei»)
      anim(sp, locked ? 620 : 340, (k, s, local) => {
        const k2 = clamp01(local / 340), w = Math.sin(k2 * TAU * 3) * amp * (1 - k2) * (1 - k2) * smooth(k2 / .12);
        s.x = c0 + (axis === 'row' ? w : 0); s.y = r0 + (axis === 'col' ? w : 0);
        if (!locked) return null;
        const o = idlePose(s), e = envl(k, .12, .3), sh = Math.sin(local / 1000 * TAU * 4.2) * e;
        o.hx = (o.hx ?? 50) + sh * 3.4; o.lx = (o.lx || 0) + sh * 1.6; o.tilt = (o.tilt || 0) + sh * 4;
        if (!s.tile.crate && !s.tile.sleep && e > .25) o.face = s.tile.stubborn ? 'stubborn' : 'grumpy';
        return [svgOf(s.tile, o)];
      });
      sp.anim.refuse = true;
    }
    if (locked && by === 'guard') A_().whistle?.();
    try { onRefuse && onRefuse({ locked, axis, idx, by }); } catch (e) { console.warn(e); }
  }
  // posisjoner og poser for linja under dra (hver frame)
  function stepDrag(now) {
    const d = drag;
    if (d.glide && !d.snap) {                         // tastatur (Shift holdt): linja glir til neste steg og venter
      const k = clamp01((now - d.glide.t0) / d.glide.dur);
      d.off = lerp(d.glide.from, d.glide.to, snapEase(k)); d.lastMove = now; d.near = false;
      if (k >= 1) { d.off = d.glide.to; d.glide = null; d.near = true; d.lastMove = now - WALK_HOLD; }
    }
    if (d.snap) {
      const k = clamp01((now - d.snap.t0) / d.snap.dur);
      d.off = lerp(d.snap.from, d.snap.to, snapEase(k));
      // lang tilbakeføring (gummistrikk): de går dit raden glir. Kort justering: de snur seg forfra med en gang
      // (én snu-bevegelse som skjuler justeringen – aldri baklengs gange eller skøyting sidelengs).
      const sd = d.snap.to - d.snap.from;
      if (Math.abs(sd) > .5) { if (k < .85) { d.lastMove = now; d.dir = Math.sign(sd); } }
      else d.snapFront = true;
      if (k >= 1) { commit(); return; }
    }
    const walking = !d.snapFront && now - d.lastMove < WALK_HOLD;
    const standFront = (!walking && d.near) || !!d.snapFront;
    // klatrevekt for kolonner: armene glir opp/ned i stedet for å hoppe mellom poser
    const ddt = Math.min(50, Math.max(0, now - (d.tPrev || now))); d.tPrev = now;
    d.mw = (d.mw || 0) + ((walking ? 1 : 0) - (d.mw || 0)) * (1 - Math.exp(-ddt / 55));
    if (d.near !== d.nearP) { d.nearP = d.near; poseDirty = true; }      // på plass igjen: figurene i treffene tar tak (og slipper når raden går videre)
    // stoppet over et treff: snu forfra og ta tak (med et lite klapp i lyden)
    if (standFront && !d.snap && d.clasp !== d.steps) {
      d.clasp = d.steps;
      if (d.A && d.tiles.some(t => { const rc = d.pcell.get(t.id); return rc && d.A.matched.has(rc[0] * N + rc[1]); })) A_().clasp();
    }
    const nearNow = d.snap ? Math.abs(d.snap.to - d.off) < NEAR : d.near;
    renderHints(d.A, nearNow, false);
    renderForecast(d.F, nearNow && d.steps !== 0 && !d.snap);
    // de andre ser mot figuren man drar i
    if (!watch || watch.t1) watch = { t0: T, t1: 0, gx: 0, gy: 0 };
    if (d.axis === 'row') { watch.gx = mod(d.c + d.off, N) + .5; watch.gy = d.idx + .5; } else { watch.gx = d.idx + .5; watch.gy = mod(d.r + d.off, N) + .5; }
    const place = (sp, p) => { if (d.axis === 'row') { sp.x = p; sp.y = d.idx; } else { sp.x = d.idx; sp.y = p; } };
    const fade = p => clamp01(1 - Math.max(0, -p, p - (N - 1)) / 0.95);
    const mw = smooth(d.mw);                      // myk start og stopp på klatrebevegelsen
    // tyngde i skyvet: raden henger litt etter fingeren (lener seg bakover), kolonnen strekkes; jevnes ut, så det aldri rykker
    { const v = ddt > 0 ? (d.off - (d.offP ?? d.off)) / ddt * 1000 : 0; d.offP = d.off; const kk = 1 - Math.exp(-ddt / 60);
      d.lag = (d.lag || 0) + (clamp(v / 9, -1, 1) - (d.lag || 0)) * kk; d.sq = Math.abs(d.lag) * .09; }
    const lineLift = sp => sp.x < -.1 || sp.y < -.1 || sp.x > N - .9 || sp.y > N - .9 || !d.pcell.has(sp.id);
    const draw = (sp, i) => {
      sp.over = 0;
      sp.rot = 0; sp.sc = 1 + (sp.hopS || 0); sp.z = standFront && !lineLift(sp) ? 0 : 200;      // på plass: vanlig rekkefølge, så hånda under ligger foran beinet
      if (!reduced) { sp.qx = d.axis === 'row' ? 1 : 1 - .5 * d.sq; sp.qy = d.axis === 'row' ? 1 - .35 * d.sq : 1 + d.sq; sp.lean = d.axis === 'row' ? -d.lag * 7 : 0; }
      if (sp.prs) setProps(sp, null);
      draw0(sp, i);
      // husk posen som ble tegnet forfra, så overgangen etter slipp kan gli (hopp-vernet)
      guardReset(sp, lastCall && lastCall.tile === sp.tile && !lastCall.side ? lastCall.pose : null);
    };
    const draw0 = (sp, i) => {
      if (walking) {
        const ph = d.off * Math.PI * 3;
        if (d.axis === 'row') { const dir = d.dir || 1; paint(sp, svgOf(sp.tile, walkPose(ph, { face: 'wee' }), 1, dir), dir < 0 ? 'L' : 'R'); }
        else paint(sp, svgOf(sp.tile, blendPose(d.pcell.has(sp.id) ? idlePose(sp) : {}, climbPose(ph, (d.dir || -1) < 0, true), mw)), 'F');
      } else if (d.axis === 'col') {
        const ph = d.off * Math.PI * 3;
        paint(sp, svgOf(sp.tile, blendPose(d.pcell.has(sp.id) ? idlePose(sp) : {}, climbPose(ph, (d.dir || -1) < 0, d.mw > .5), mw)), 'F');
      } else if (standFront) {
        const o = d.pcell.has(sp.id) ? idlePose(sp) : {}; sp.over = o.over || 0;
        paint(sp, svgOf(sp.tile, o), 'F');
      } else {
        const dir = d.dir || 1; paint(sp, svgOf(sp.tile, { sw: 0, by: 0, face: 'smile' }, 1, dir), dir < 0 ? 'L' : 'R');
      }
    };
    d.sprites.forEach((sp, i) => {
      sp.hopS = 0;
      if (d.door) { const p = d.ring[i] + d.off; place(sp, p); sp.op = fade(p); }
      else {
        // ringen: figurene hopper over tomme ruter (en liten bue), og går rundt kanten som før
        const { p, lift } = ringPhys(d.ring, mod(i + d.off, d.M)); place(sp, p); sp.op = 1;
        if (lift) { if (d.axis === 'row') sp.y -= lift; else sp.hopS = lift * .3; }
        if (sp.ghost) { if (d.axis === 'row') { sp.ghost.x = p - N; sp.ghost.y = d.idx - lift; } else { sp.ghost.x = d.idx; sp.ghost.y = p - N; } }
      }
      draw(sp, i);
    });
    d.incoming.forEach((sp, k) => {
      const p = d.off > 0 ? d.off - 1 - k : d.off < 0 ? N + k + d.off : -5;
      place(sp, p); sp.op = d.off === 0 ? 0 : fade(p);
      draw(sp, k);
    });
  }
  function onUp(e) {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    if (e && e.type === 'pointerup' && !drag.dead && !drag.snap) onMove(e);      // a quick flick on a busy page: lifted before the last moves were seen
    const d = drag; if (!d) return;
    clearTimeout(holdT); holdT = 0;
    (boardEl.classList.remove('sb-dragging'), clearDr());
    if (d.snap) return;
    if (!d.axis || d.dead) { drag = null; if (!d.dead) hl.style.opacity = 0; return; }
    hl.style.opacity = 0;
    const steps = Math.round(d.raw || 0);
    d.snap = { from: d.off, to: steps, t0: performance.now(), dur: 220 };
    d.steps !== steps && setPreview(steps);
    kick();
  }
  function commit() {
    const d = drag; drag = null;
    renderForecast(null, false);
    if (d.key) { boardEl.classList.remove('sb-dragging'); clearDr(); hl.style.opacity = 0; }
    if (watch && !watch.t1) watch.t1 = T;
    const steps = d.snap.to;
    if (steps && !reduced) settle = { axis: d.axis, idx: d.idx, dir: Math.sign(d.snap.to - d.snap.from) || Math.sign(steps), t0: T, pw: clamp(.7 + Math.abs(steps) * .15, .8, 1.3) };
    for (const sp of d.sprites) if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    const mw0 = d.axis === 'col' ? smooth(d.mw || 0) : 0, ph0 = d.off * Math.PI * 3, up0 = (d.dir || -1) < 0;
    let ok = false;
    if (steps) {
      ok = applyShift(S, d.axis, d.idx, steps);
      if (ok) {
        const L = S.undoStack.length;
        A_().snap(); if (d.door) A_().door();
        try { navigator.vibrate && navigator.vibrate(8); } catch (e) {}
        let r;
        try { r = onShift && onShift({ axis: d.axis, idx: d.idx, steps, state: S }); } catch (e) { console.warn(e); }
        if (S.undoStack.length > L) engineUndo(S, { count: false });           // onShift brukte også applyShift – tell bare én gang
        if (r === false) engineUndo(S, { count: false });
      }
    }
    // nye plasser: gjenbruk sprites (samme id). Ut gjennom døra: fjern. Inn gjennom døra: blir vanlige.
    view = copyGrid(S.grid); reindex();
    const live = new Set(); for (const row of view) for (const t of row) if (t) live.add(t.id);
    for (const sp of [...d.sprites, ...d.incoming]) {
      if (!live.has(sp.id)) { killSprite(sp); continue; }
      const rc = cellOf.get(sp.id); sp.tile = view[rc[0]][rc[1]]; sp.x = rc[1]; sp.y = rc[0]; sp.op = 1; sp.z = 0;
      // ny plass uten CSS-overgang: figuren som gikk rundt kanten skal ikke gli tvers over raden (så ruta så tom ut)
      sp.place = true;
      if (mw0 > .05) {                // armene senkes mykt etter at kolonnen har satt seg
        const [r1, c1] = rc;
        anim(sp, 170 * mw0, (k, s2) => { s2.x = c1; s2.y = r1; return [svgOf(s2.tile, blendPose(idlePose(s2), climbPose(ph0, up0), mw0 * (1 - smooth(k))))]; });
      }
    }
    for (const row of view) for (const t of row) if (t) { const sp = sprites.get(t.id); if (sp) sp.tile = t; }
    if (d.dizzy && !reduced) dizzyAfter(d.dizzy, d.tiles.map(t => t.id));
    updateHints(); syncFew();
    poseDirty = true;
    if (ok) { try { onChange && onChange(S); } catch (e) { console.warn(e); } }
  }
  function cancelDrag(hard) {
    if (!drag) return;
    const d = drag; drag = null;
    renderForecast(null, false);
    if (watch && !watch.t1) watch.t1 = T;
    (boardEl.classList.remove('sb-dragging'), clearDr()); hl.style.opacity = 0;
    if (d.sprites) for (const sp of d.sprites) if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; }
    if (d.incoming) for (const sp of d.incoming) killSprite(sp);
    poseDirty = true;
  }

  // ─────────── tastatur og skjermleser ───────────
  // Brettet har fokus (tabindex 0). Piltaster flytter fokusruta, Shift+pil skyver raden/kolonnen ett steg (samme vei
  // som dra: låser, maks lengde og commit). Enter/mellomrom velger ruta når en booster venter på et mål (hammer).
  // Enter = Ferdig, Z/Backspace = Angre og H = hint tas av main.js. Fokusringen vises bare etter tastebruk.
  const COLOR_NAMES = ['red', 'yellow', 'green', 'blue', 'purple', 'orange'];
  const KIND_NAMES = { bearer: 'Lifter', conductor: 'Conductor', acrobat: 'Acrobat', circus: 'Circus star', postman: 'Postman' };
  let foc = { r: 0, c: 0 }, kbd = false;
  const focEl = document.createElement('div'); focEl.className = 'sb-focus'; focEl.setAttribute('aria-hidden', 'true');
  const srEl = document.createElement('div'); srEl.className = 'sb-sr'; srEl.setAttribute('aria-live', 'polite');
  stage.appendChild(focEl); wrap.appendChild(srEl);
  boardEl.tabIndex = 0;
  boardEl.setAttribute('aria-roledescription', 'puzzle board');
  boardEl.setAttribute('aria-label', 'Board. Arrow keys move, Shift plus arrow slides the row or column, Enter runs the round, Z undoes, H shows a hint.');
  function cellDesc(r, c) {
    if (!S || r < 0 || c < 0 || r >= N || c >= N) return '';
    const parts = [`Row ${r + 1}, column ${c + 1}`];
    const t = view[r] && view[r][c];
    if (isVoid(r, c)) parts.push('empty');
    else if (!t) parts.push('nobody');
    else if (t.snowman) parts.push(t.snowman > 1 ? 'snowman' : 'half-melted snowman');
    else {
      let d = t.guard ? 'guard' : `${COLOR_NAMES[t.color] || ''} ${KIND_NAMES[t.kind] || 'figure'}`.trim();
      const mods = [];
      if (t.sleep) mods.push('asleep'); if (t.crate) mods.push('in a crate'); if (t.stubborn) mods.push('stubborn');
      if (t.umbrella) mods.push('with umbrella'); if (t.home) mods.push('traveller'); if (t.rare) mods.push('rare visitor');
      parts.push(d + (mods.length ? ', ' + mods.join(', ') : ''));
    }
    const sn = S.snow && S.snow[r] && S.snow[r][c];
    if (sn > 0) parts.push(sn > 1 ? 'deep snow' : 'snow');
    if (S.paint && S.paint[r] && S.paint[r][c]) parts.push('painted');
    return parts.join(', ');
  }
  let srT = 0;
  function say(text) { clearTimeout(srT); srEl.textContent = ''; srT = setTimeout(() => { srEl.textContent = text; }, 30); }
  function placeFocus() {
    if (!N) return;
    foc.r = clamp(foc.r, 0, N - 1); foc.c = clamp(foc.c, 0, N - 1);
    focEl.style.width = focEl.style.height = (100 / N) + '%';
    focEl.style.transform = `translate(${foc.c * 100}%,${foc.r * 100}%)`;
  }
  function setKbd(on) { if (on === kbd) return; kbd = on; boardEl.classList.toggle('sb-kbd', on); if (on) placeFocus(); }
  function focusCell(r, c, o = {}) {
    foc = { r: r | 0, c: c | 0 }; placeFocus();
    if (o.focus !== false) { try { boardEl.focus({ preventScroll: true }); } catch (e) {} }
    if (o.say !== false) say(cellDesc(foc.r, foc.c));
  }
  // hold = true (brettets egen Shift+pil): flere trykk på samme linje mens Shift holdes = ett skyv på flere steg (som å
  // dra lenger); slippes Shift (eller en annen linje velges), committes skyvet. Uten hold: ett steg, committes straks.
  function keyRelease() {
    const d = drag; if (!d || !d.key || d.snap) return;
    d.glide = null;
    d.snap = { from: d.off, to: d.steps, t0: performance.now(), dur: reduced || Math.abs(d.off - d.steps) < .01 ? 1 : 160 };
    kick();
  }
  function keyShift(axis, idx, dir, hold = false) {
    if (!S || !inputOn || busy || destroyed || picking) return false;
    idx |= 0; dir = dir < 0 ? -1 : 1;
    const now = performance.now();
    if (drag && drag.key && drag.hold && !drag.snap && drag.axis === axis && drag.idx === idx) {
      const L = Math.min(S.maxLen || 1, drag.M || N), to = clamp(drag.steps + dir, -L, L);
      if (to === drag.steps) { refuse(axis, idx); return false; }
      drag.dir = dir; drag.raw = to; setPreview(to);
      drag.glide = { from: drag.off, to, t0: now, dur: reduced ? 1 : 260 };
      kick();
      return true;
    }
    if (drag && drag.key && !drag.snap) { keyRelease(); api.finishDrag(); }
    if (drag) return false;
    if (idx < 0 || idx >= N || ringOf(axis, idx).length < 2) return false;
    if (!canShift(S, axis, idx)) { refuse(axis, idx); return false; }
    if (coach && coach.hint) setCoach(null);
    hushGags();
    drag = { pid: null, key: true, hold, x0: 0, y0: 0, r: axis === 'row' ? idx : foc.r, c: axis === 'col' ? idx : foc.c, cs: 1, axis: null, dead: false, steps: 0, raw: dir, off: 0, dir, lastMove: now, near: false, clasp: null };
    boardEl.classList.add('sb-dragging');
    startLine(axis, idx);
    setPreview(dir);
    if (hold) drag.glide = { from: 0, to: dir, t0: now, dur: reduced ? 1 : 260 };
    else drag.snap = { from: 0, to: dir, t0: now, dur: reduced ? 1 : 320 };
    kick();
    return true;
  }
  // hva stillingen gir, i ord (samme opplysninger som lyset og merkene viser): «2 matches ready, makes a Lifter»
  function resultText(d) {
    if (!d || !d.A) return '';
    const F = d.F || {}, n = F.matches ? F.matches.length : (d.A.halos || []).length, out = [n ? `${n} ${n === 1 ? 'match' : 'matches'} ready` : 'no match'];
    for (const x of F.superCombos || []) out.push(`super combo ${x.name || ''}`.trim());
    const sp = (F.specials || []).map(x => FC_NAME[x.kind]).filter(Boolean); if (sp.length) out.push('makes ' + sp.join(' and '));
    const cnt = {}; for (const h of F.hits || []) cnt[h.type] = (cnt[h.type] || 0) + 1;
    const W = { wake: 'wakes', crate: 'crates hit:', guard: 'guards sent off:', snow: 'snow cleared:', snowman: 'snowmen hit:', stubborn: 'stubborn convinced:' };
    for (const k in W) if (cnt[k]) out.push(`${W[k]} ${cnt[k]}`);
    return out.join(', ');
  }
  function onKey(e) {
    poke();
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key, arrows = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    if (picking && (k === 'Enter' || k === ' ')) {
      e.preventDefault(); e.stopPropagation();
      const p = picking; picking = null; boardEl.classList.remove('sb-pick');
      p({ r: foc.r, c: foc.c });
      return;
    }
    if (picking && k === 'Escape') { e.preventDefault(); e.stopPropagation(); api.cancelPick(); return; }
    if ((k === 'i' || k === 'I') && S && !picking && !busy && !drag && typeof onInspect === 'function') {
      const b = boardEl.getBoundingClientRect(), cs = b.width / N;
      if (inspect(foc.r, foc.c, { x: b.left + (foc.c + .5) * cs, y: b.top + (foc.r + .5) * cs })) { e.preventDefault(); return; }
    }
    if (!arrows[k] || !S) return;
    e.preventDefault();
    setKbd(true);
    const [dr, dc] = arrows[k];
    if (e.shiftKey && !picking) {
      const axis = dc ? 'row' : 'col', idx = dc ? foc.r : foc.c, dir = dc || dr;
      if (keyShift(axis, idx, dir, true)) {
        // fokus følger figuren
        if (axis === 'row') foc.c = mod(foc.c + dir, N); else foc.r = mod(foc.r + dir, N);
        placeFocus();
        const st = drag ? drag.steps : dir, L = Math.min(S.maxLen || 1, N);
        say(`${axis === 'row' ? 'Row' : 'Column'} ${idx + 1}: ${st ? Math.abs(st) + ' ' + (st > 0 ? (axis === 'row' ? 'right' : 'down') : (axis === 'row' ? 'left' : 'up')) : 'back in place'}${st ? ', ' + resultText(drag) : ''}${L > 1 ? ' – release Shift to slide' : ''}.`);
      } else if (busy) say('Wait – the round is playing.');
      else if (S.movesLeft <= 0) say('No slides left. Press Enter to run the round.');
      else say(`${axis === 'row' ? 'Row' : 'Column'} ${idx + 1} is locked.`);
      return;
    }
    foc.r = clamp(foc.r + dr, 0, N - 1); foc.c = clamp(foc.c + dc, 0, N - 1);
    placeFocus();
    if (picking) { pickHl.style.width = pickHl.style.height = (100 / N) + '%'; pickHl.style.transform = `translate(${foc.c * 100}%,${foc.r * 100}%)`; }
    say(cellDesc(foc.r, foc.c));
  }
  boardEl.addEventListener('keydown', onKey);
  boardEl.addEventListener('keyup', e => { if (e.key === 'Shift' && drag && drag.key) { const res = drag.steps ? resultText(drag) + '. ' : ''; keyRelease(); setTimeout(() => { const n = S ? S.movesLeft : 0; say(`${res}${n} ${n === 1 ? 'slide' : 'slides'} left.`); }, 380); } });
  boardEl.addEventListener('blur', () => { if (drag && drag.key) keyRelease(); });
  // fokusring straks brettet får fokus fra tastaturet (Tab), ikke først etter en piltast
  let lastKey = false;
  const modKey = () => { lastKey = true; }, modPtr = () => { lastKey = false; };
  window.addEventListener('keydown', modKey, true); window.addEventListener('pointerdown', modPtr, true);
  boardEl.addEventListener('focus', () => { if (lastKey && !kbd) { setKbd(true); if (S) say(cellDesc(foc.r, foc.c)); } if (kbd) placeFocus(); });
  boardEl.addEventListener('pointerdown', () => setKbd(false), true);
  boardEl.addEventListener('pointerdown', onDown);
  boardEl.addEventListener('pointermove', onMove);
  boardEl.addEventListener('pointerup', onUp);
  boardEl.addEventListener('pointercancel', onUp);
  boardEl.addEventListener('lostpointercapture', onUp);
  boardEl.addEventListener('contextmenu', e => e.preventDefault());
  boardEl.addEventListener('pointerleave', () => { hover = null; });
  // skjermen dreies / endrer størrelse: hånda som peker på Ferdig måles på nytt med en gang (ingen rest på feil sted)
  // tapt grafikkminne (appen har ligget i bakgrunnen): figurene males på nytt
  const relay = () => { TC.release(); repaintLayers(true); };
  tilesL.addEventListener('contextrestored', relay, true); TC.onRestored(relay);
  const onVis = () => { if (!document.hidden) repaintLayers(true); }; document.addEventListener('visibilitychange', onVis);
  const onResize = () => { repaintLayers(); if (coach && coach.target) { coach.rect = null; coach.rectT = -1e9; } };
  window.addEventListener('resize', onResize);

  // ─────────── avspilling ───────────
  // punkt i fx-koordinater (px relativt til fx.el) for celle-koordinater (x=kolonne, y=rad; brøk tillatt)
  // Målinger holdes i minnet (ingen tvungen layout per kall): brettets bredde følges av en ResizeObserver, og
  // forskyvningen mellom brettet og fx-laget måles høyst hvert 400. ms (og straks etter en størrelsesendring).
  let bwCache = 0, fxOff = null;
  function boardW() {
    if (!bwCache) bwCache = boardEl.clientWidth || 0;
    return bwCache || 300;
  }
  let sizeRO = null;
  try { sizeRO = new ResizeObserver(() => { bwCache = 0; fxOff = null; if (syncLook()) kick(); repaintLayers(); syncFrame(); paintFloor(); if (coach && coach.target) { coach.rect = null; coach.rectT = -1e9; } }); sizeRO.observe(boardEl); } catch (e) {}
  function fxPt(x, y) {
    const w = sizeRO ? boardW() : (boardEl.clientWidth || 1), cs = w / N;
    let px = x * cs, py = y * cs;
    if (zoom.s !== 1) { const ox = zoom.x * w, oy = zoom.y * w; px = ox + (px - ox) * zoom.s; py = oy + (py - oy) * zoom.s; }
    const host = fx && fx.el;
    if (host && host !== boardEl) {
      const now = performance.now();
      if (!fxOff || fxOff.host !== host || now - fxOff.t > 400) {
        const a = boardEl.getBoundingClientRect(), b = host.getBoundingClientRect();
        const inside = host.contains(boardEl);
        let tx = 0, ty = 0;
        if (!inside) { const tr = host.style.translate || getComputedStyle(host).translate; if (tr && tr !== 'none') { const m = tr.split(' ').map(parseFloat); tx = m[0] || 0; ty = m[1] || 0; } }
        fxOff = { host, t: now, dx: a.left - b.left - tx, dy: a.top - b.top - ty };   // ristingen skal ikke forskyve punktet
      }
      px += fxOff.dx; py += fxOff.dy;
    }
    return [px, py];
  }
  const cellPx = () => boardW() / N, fxUnit = () => Math.max(120, boardW()) / 400;
  // effektene som skal treffe noe på brettet, følger brettets tempo (Fast playback, kaskader); fx tar sakte film selv
  const fxMs = ms => { const s = fx && fx.timeScale ? +fx.timeScale() || 1 : 1; return DUR(ms) * (reduced ? 1 : s) / Math.max(.1, speed()); };
  const FX = {
    burst: (x, y, col, o) => { if (fx && fx.burst) { const [a, b] = fxPt(x, y); fx.burst(a, b, col, o); } },
    snow: (x, y, n, o) => { if (fx && fx.snow) { const [a, b] = fxPt(x, y); fx.snow(a, b, n, o); } },
    // pass 9: alt under er i ruteenheter (størrelser, radier, høyder), så effektene passer på 5×5 og 9×9
    on: (name, x, y, ...rest) => { if (fx && fx[name]) { const [a, b] = fxPt(x, y); fx[name](a, b, ...rest); } },
    ring: (x, y, col, R, o) => FX.on('ring', x, y, col, { ...o, radius: R * cellPx() }),
    puff: (x, y, col, n, o = {}) => FX.on('puff', x, y, col, { ...o, n, size: (o.size ?? .5) * cellPx() }),
    stars: (x, y, cols, n, o = {}) => FX.on('stars', x, y, cols, n, { ...o, size: (o.size ?? .5) * cellPx() }),
    glint: (x, y, col, o = {}) => FX.on('glint', x, y, col, { ...o, size: (o.size ?? .4) * cellPx() }),
    beam: (x, y, w, h, col, o) => FX.on('beam', x, y, w * cellPx(), h * cellPx(), col, o),
    gather: (x, y, cols, n, R, ms) => FX.on('gather', x, y, cols, n, { ms: fxMs(ms), radius: R * cellPx() / fxUnit() }),
    fly: (f, x0, y0, x1, y1, ms, o = {}) => { if (fx && fx.fly) { const [a, b] = fxPt(x0, y0), [c, d] = fxPt(x1, y1); fx.fly(f, a, b, c, d, fxMs(ms), { ...o, size: (o.size ?? .55) * cellPx(), arc: (o.arc ?? .8) * cellPx() / fxUnit() }); } },
    rise: (f, x, y, n, o = {}) => { if (fx && fx.rise) { const [a, b] = fxPt(x, y); fx.rise(f, a, b, n, { ...o, size: (o.size ?? .42) * cellPx() }); } },
    pebbles: (x, y, n) => FX.on('pebbles', x, y, n),
    sparkle: (x, y, cols, n, o) => { if (fx && fx.sparkle) { const [a, b] = fxPt(x, y); fx.sparkle(a, b, cols, n, o); } },
    rays: (x, y, col, o) => { if (fx && fx.rays) { const [a, b] = fxPt(x, y); fx.rays(a, b, col, o); } },
    motes: (x0, x1, y, cols, n, o) => { if (fx && fx.motes) { const [a, b] = fxPt(x0, y), [c] = fxPt(x1, y); fx.motes(a, c, b, cols, n, o); } },
    float: (x, y, html, o) => { if (fx && fx.floatText) { const [a, b] = fxPt(x, y); fx.floatText(a, b, html, o); } },
    // under = hvor boblen står hvis den ikke får plass over hodet (øverste rad): under hodet
    bubble: (x, y, text, ms) => { if (fx && fx.bubble) { const [a, b] = fxPt(x, y), [, b2] = fxPt(x, Math.floor(y) + .5); return fx.bubble(a, b, text, ms, { below: b2 }); } },
    shake: (p, ms) => { if (!reduced && fx && fx.shake) fx.shake(p, ms); },
  };
  const spriteAt = (r, c) => { const t = view[r] && view[r][c]; return t ? sprites.get(t.id) : null; };
  const centroid = cells => { let x = 0, y = 0; for (const [r, c] of cells) { x += c + .5; y += r + .5; } return [x / cells.length, y / cells.length]; };

  // jubel: hendene opp (sammenholdte hender løftes sammen), to små hopp
  // (varigheten passer med ventetiden i playMatch, så hoppet alltid er landet før figurene hopper ut)
  // grepene holder gjennom hele jubelen: hånda om ankelen over, beinet som holdes og hender rundt naboens fot blir der de er, og alle hopper i takt.
  // tight: gruppen har loddrette grep – da ingen skvis/strekk, for den ville dratt hånda av ankelen
  function cheer(sp, r, c, tight) {
    const D = 465;
    anim(sp, D, (k, s, local) => {
      s.x = c; s.y = r;
      const o = idlePose(s), by0 = o.by || 0;
      const L0 = o.LH || DEF_LH(by0), R0 = o.RH || DEF_RH(by0);
      const tgt = (p, def) => (p && (p[0] <= 8 || p[0] >= 92) && p[1] > 70 ? p : p && (p[0] <= 8 || p[0] >= 92) ? [p[0], 14] : def);
      const up = smooth(local / 100);
      s.over = o.over || 0;
      const LT = o.grip === 'L' ? L0 : tgt(o.LH, [o.grip ? 18 : 30, 12]), RT = o.grip === 'R' ? R0 : tgt(o.RH, [o.grip ? 82 : 70, 12]);
      o.LH = lerpP(L0, LT, up); o.RH = lerpP(R0, RT, up); o.straight = up > .6;
      // to hopp: 95–280 og 280–445 ms
      let h = 0, crouch = 0;
      if (local < 95) crouch = smooth(local / 95) * 2.5;
      else if (local < 280) { const u = (local - 95) / 185; h = Math.sin(Math.PI * u) * .13; crouch = u > .85 ? (u - .85) / .15 * 2 : 0; }
      else if (local < 445) { const u = (local - 280) / 165; h = Math.sin(Math.PI * u) * .085; crouch = u < .12 ? (1 - u / .12) * 2 : u > .85 ? (u - .85) / .15 * 1.5 : 0; }
      else crouch = (1 - (local - 445) / 20) * 1.5;
      s.y = r - h;
      // skvis i satsen, strekk i avsettet, en myk skvis når de lander (rundt føttene)
      if (!reduced && !tight) { const q = local < 95 ? -smooth(local / 95) : local < 170 ? lerp(-1, 1, smooth((local - 95) / 75)) : local < 270 ? 1 - smooth((local - 170) / 100) : local < 300 ? -.45 : local < 360 ? .5 : local < 440 ? 0 : -.35 * (1 - (local - 440) / 25); s.qx = 1 - .06 * q; s.qy = 1 + .085 * q; }
      o.by = (h > 0.01 ? -2.5 : 0) + crouch + (o.kick ? by0 : 0);
      if (h > 0.01) { const own = p => p && (p[1] < 90 || p[1] > 97); if (!own(o.LF)) o.LF = [45.5, 95]; if (!own(o.RF)) o.RF = [54.5, 95]; o.shadow = false; o.rot = null; }
      o.face = 'open'; o.blink = 0;
      s.lastLH = o.LH; s.lastRH = o.RH; s.held = o.grip || o.kick || o.over ? { ...o, by: by0 } : null;          // hopp ut fortsetter fra akkurat disse hendene
      return [svgOf(s.tile, o)];
    });
  }
  // hopp opp og ut (ikke «pop»): sats, så opp og ut med armene i været, bleknende
  // bursdagsfiguren er reddet: navneskilt, alle jubler, gnister (ikke konfetti), sangen, og main får beskjed
  function birthdayMoment(r, c, delay = 0) {
    const b = bday; if (!b || b.done) return;
    b.done = true;
    later(DUR(delay + 260), () => {
      const text = `Happy birthday, ${b.name}!`;
      try { if (fx && fx.nameTag) { const [x, y] = fxPt(c + .5, r + .1); fx.nameTag(x, y, text, 'Birthday', 2600); } else FX.float(c + .5, r + .2, escapeHtml(text)); } catch (e) {}
      FX.sparkle(c + .5, r + .4, ['#ff6fbf', '#fff3b0', '#ffd36e', '#ffffff'], 26, { power: .9 });
      cheerBoard(c + .5, r + .5);
      A_().birthday?.();
      say(text);
      try { opts.onBirthday && opts.onBirthday({ id: b.id, name: b.name }); } catch (e) { console.warn(e); }
    });
  }
  // vennen er reddet igjen: navneskilt med hvor mange ganger, glimt, og main får beskjed (opts.onFriend)
  function friendMoment(r, c, delay = 0) {
    const f = friend; if (!f || f.done) return;
    f.done = true;
    later(DUR(delay + 240), () => {
      const n = (f.times | 0) + 1, sub = n >= 2 ? `Rescued ${n}×` : 'Back again!';
      try { if (fx && fx.nameTag) { const [x, y] = fxPt(c + .5, r + .05); fx.nameTag(x, y, f.name + '!', sub, 2000); } else FX.float(c + .5, r + .2, escapeHtml(f.name + '!')); } catch (e) {}
      FX.sparkle(c + .5, r + .4, ['#fff6c2', '#ffd36e', HONEY], 14, { power: .7 });
      say(`${f.name} is safe again!`);
      try { opts.onFriend && opts.onFriend({ id: f.id, name: f.name, rosterId: f.rosterId, times: n }); } catch (e) { console.warn(e); }
    });
  }
  function hopOut(sp, r, c, delay, dirx, o2 = {}) {
    // hammeren er ingen redning: bursdagsbarnet feires bare når det reddes av et treff / en spesial (Angre gir det tilbake)
    if (bday && sp.id === bday.id && !bday.done && !o2.hammer) birthdayMoment(r, c, delay);
    if (friend && sp.id === friend.id && !friend.done && !o2.hammer) friendMoment(r, c, delay);
    const D = o2.dur || 470, col = COLS[sp.tile.color];
    const L0 = sp.lastLH || [36, 14], R0 = sp.lastRH || [64, 14];
    sp.lastLH = sp.lastRH = null;
    const held = sp.held; sp.held = null;
    sp.dying = true;
    anim(sp, D, (k, s, local) => {
      s.x = c; s.y = r;
      if (held && local <= 0) { s.z = 0; return [svgOf(s.tile, held)]; }     // venter på tur: holder fortsatt
      s.z = 300;
      const o = { face: 'happy', blink: 0 };
      if (k < .17) {
        const u = smooth(k / .17);
        s.qx = 1 + .11 * u; s.qy = 1 - .15 * u;
        o.by = u * 4; o.LH = lerpP(L0, [31, 76], u); o.RH = lerpP(R0, [69, 76], u);
      } else {
        // opp og ut: blekner tidlig, så den aldri ligger halvgjennomsiktig oppå figuren over
        const q = (k - .17) / .83, e = outQ(q);
        s.y = r - .9 * e; s.x = c + dirx * .2 * q;
        s.rot = dirx * 11 * q; s.sc = 1 - .2 * q; s.op = 1 - smooth((q - .14) / .42);
        { const st = q < .12 ? lerp(-1, 1, smooth(q / .12)) : 1 - smooth((q - .12) / .4); s.qx = 1 - .09 * st; s.qy = 1 + .14 * st; }
        const u = smooth(q / .25);
        o.by = lerp(4, -3, u); o.LH = lerpP([31, 76], [29, 10], u); o.RH = lerpP([69, 76], [71, 10], u); o.straight = true;
        o.LF = [46, 96]; o.RF = [54, 96]; o.shadow = false;
      }
      return [svgOf(s.tile, o, 0, 1, o2.raw)];
    }, { delay, kill: true, cues: [
      { at: D * .17, fn: () => FX.puff(c + .5, r + .92, '#fff7ea', 2, { size: .34, power: .8, spread: 200 }) },
      // figuren er borte: en stjerne i dens egen farge (og av og til et hjerte) blir igjen og stiger videre – «takk for hjelpen!»
      { at: D * .5, fn: () => { if (o2.hammer) return; const x = c + .5 + dirx * .12; FX.stars(x, r - .02, [col], 1, { angle: dirx * 20, spread: 30, power: .75, size: .5, g: 200, life: .6 }); if (sp.id % 4 === 0) FX.rise('heart', x, r - .05, 1, { size: .36, life: .7 }); else FX.glint(x + (sp.id % 2 ? .22 : -.22), r + .1, '#fff6c2', { size: .34 }); } }] });
  }
  // sjelden figur reddes: blir stående et øyeblikk, ser på spilleren og vinker – så hopper den ut som de andre
  function rareWave(sp, r, c, delay) {
    const D = 760, L0 = sp.lastLH || DEF_LH(0), R0 = sp.lastRH || DEF_RH(0);
    sp.dying = true; sp.lastLH = sp.lastRH = null;
    anim(sp, D, (k, s, local) => {
      s.x = c; s.y = r; s.z = 310;
      const up = smooth(local / 140), dn = 1 - smooth((local - D + 120) / 120);
      const w = Math.sin(local / 1000 * TAU * 3) * 5.5 * up;
      const o = { face: 'happy', blink: 0, LH: lerpP(L0, DEF_LH(0), up), RH: lerpP(R0, [73 + w, 15], up * dn + (1 - dn) * .8), straight: false, lx: 0, ly: .6 };
      s.sc = 1 + .08 * up * dn; s.y = r - .06 * up * dn;
      return [svgOf(s.tile, o)];
    }, { delay, then: s => { if (sprites.has(s.id)) { s.lastRH = [73, 15]; hopOut(s, r, c, 0, 0); } } });
  }
  // kastes ut i en bue (spesialeffekter)
  function fling(sp, r, c, delay, vx, vy, spin, o2 = {}) {
    const D = o2.dur || 640, g = o2.g ?? 9, f0 = o2.fade ? o2.fade[0] : .35, f1 = o2.fade ? o2.fade[1] : .65, shr = o2.shrink ?? .18;
    sp.dying = true;
    anim(sp, D, (k, s, local) => {
      const t = Math.max(0, local) / 1000;
      s.x = c + vx * t; s.y = r + vy * t + .5 * g * t * t; s.rot = spin * t; s.z = 320;
      s.sc = 1 - shr * outQ(k); s.op = 1 - smooth((k - f0) / f1);
      const f = Math.sin(local / 40), u = smooth(local / 90);      // armene glir opp (ingen hopp i posen)
      return [svgOf(s.tile, { LH: lerpP(DEF_LH(0), [26 + f * 3, 14], u), RH: lerpP(DEF_RH(0), [74 - f * 3, 12], u), LF: [42, 95], RF: [58, 95], face: 'open', shadow: false, straight: u > .6, blink: 0 })];
    }, { delay, kill: true });
  }

  async function playMatch(ev, ctx) {
    matchA = analysisOf(view); poseDirty = true;
    renderHints(matchA, true, true);
    A_().clasp();
    ctx.groups = ev.groups.map(g => ({ ...g, ctr: centroid(g.cells) }));
    ctx.cellGroup = new Map();
    for (const g of ctx.groups) for (const [r, c] of g.cells) ctx.cellGroup.set(r * N + c, g);
    if (ctx.casc >= 2) { const all = ev.groups.flatMap(g => g.cells); const [x, y] = centroid(all); setZoom(1 + Math.min(.04, .012 * (ctx.casc - 1) + (ctx.slow ? .015 : 0)), x, y); }
    await wait(ctx.casc === 1 ? 150 : 180);         // de ser treffet og tar tak
    const total = ev.groups.reduce((a, g) => a + g.cells.length, 0);
    {   // én eller to figurer fra treffet roper – med sine egne stemmer
      const reps = [];
      for (const g of [...ctx.groups].sort((a, b) => b.cells.length - a.cells.length)) {
        const ts = g.cells.map(([r, c]) => view[r] && view[r][c]).filter(Boolean);
        const t = ts.find(x => x.rare) || ts[ts.length >> 1];
        if (t) reps.push(t);
        if (reps.length === 1 && ctx.groups.length === 1 && ts.length > 1) reps.push(ts.find(x => x !== t));
        if (reps.length >= 2) break;
      }
      A_().hei(ctx.casc, reps.filter(Boolean).map(who_));
    }
    if (total >= 6 || ev.groups.length >= 3) A_().cheer(Math.min(12, total));
    try { if (total >= 8 && navigator.vibrate) navigator.vibrate(18); } catch (e) {}
    mood = { focus: ctx.groups.map(g => g.ctr), t0: T, t1: 0 };
    if (ctx.casc >= 3 || total >= 12) { const [cx0, cy0] = centroid(ev.groups.flatMap(g => g.cells)); cheerBoard(cx0, cy0); }
    const tight = ctx.groups.some(g => g.cells.some(([r, c]) => { const o = P && P[r] && P[r][c]; return o && (o.grip || o.kick); }));
    for (const g of ctx.groups) for (const [r, c] of g.cells) { const sp = spriteAt(r, c); if (sp) cheer(sp, r, c, tight); }
    // smellet: akkurat når de hopper (95 ms etter satsen) lyser gruppen opp, et glimt løper fra figur til figur, og en ring
    // går ut fra midten. Ringen og stjernene vokser med kaskaden, så lange kaskader bygger seg opp – feltet er alltid synlig.
    const lv = Math.min(6, ctx.casc || 1);
    later(DUR(95), () => {
      hints.classList.remove('sb-hit'); if (!reduced) { void hints.offsetWidth; hints.classList.add('sb-hit'); }
      A_().chime?.(lv, total);
      ctx.groups.forEach((g, gi) => {
        const col = COLS[g.color] || HONEY, [x, y] = g.ctr, R = Math.max(...g.cells.map(([r, c]) => Math.hypot(c + .5 - x, r + .5 - y))) + .55;
        if (gi < 3 && (lv >= 2 || g.cells.length >= 5)) FX.ring(x, y, lightHex(col), R * (1 + lv * .06), { op: .45 + lv * .05, life: .38 });
        [...g.cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]).forEach(([r, c], i) => FX.glint(c + .5 + (i % 2 ? .27 : -.27), r + .1, i % 2 ? '#fff6c2' : lightHex(col), { size: .4, delay: i * .035 }));
        if (lv >= 2 || g.cells.length >= 5) FX.stars(x, y, [col, '#ffd36e'], Math.min(14, g.cells.length + lv * 2 - 2), { power: .75 + lv * .09, size: .42 });
      });
    });
    if (lv >= 2) setHeat(lv);
    for (const g of ctx.groups) ctx.colorCount[g.color] = (ctx.colorCount[g.color] || 0) + g.cells.length;
    if (ctx.groups.length) {   // ett tall per steg: summen, ved det største treffet (kaskaden står på rammen, se cascEl)
      const big = [...ctx.groups].sort((a, b) => b.points - a.points)[0], sum = ctx.groups.reduce((a, g) => a + (g.points || 0), 0);
      const sq = Math.max(0, ...ctx.groups.map(g => g.sq || 0)), ch = Math.max(0, ...ctx.groups.map(g => g.chain || 0));
      const tags = [sq ? `${sq}×${sq}` : '', ch > 1 ? `chain ×${ch}` : ctx.groups.length > 1 ? `${ctx.groups.length} matches` : ''].filter(Boolean).join(' · ');
      later(DUR(120), () => FX.float(big.ctr[0], big.ctr[1] - .1, `+${sum}` + (tags ? `<small>${tags}</small>` : ''), { score: true, col: COLS[big.color], big: 1 + Math.min(.5, (lv - 1) * .07 + Math.max(0, total - 4) * .02) }));
    }
    await wait(470);
  }
  async function playRemove(ev, ctx) {
    if (ev.reason === 'special' || ev.reason === 'hop') {          // animert av activate / hop – bare rydd
      for (const [r, c] of ev.cells) { const t = view[r][c]; if (!t) continue; const sp = sprites.get(t.id); if (sp && !sp.dying) hopOut(sp, r, c, 0, 0); if (t.rare) (ctx.rareAt || (ctx.rareAt = new Map())).set(t.id, [r, c]); view[r][c] = null; }
      reindex();
      return;
    }
    renderHints(null, false, false);
    let any = false, maxDelay = 0;
    for (const [r, c] of ev.cells) {
      const t = view[r][c]; if (!t) continue;
      const sp = sprites.get(t.id);
      const g = ctx.cellGroup && ctx.cellGroup.get(r * N + c);
      const ctr = g ? g.ctr : [c + .5, r + .5];
      const dx = c + .5 - ctr[0], dy = r + .5 - ctr[1], d = Math.hypot(dx, dy);
      const delay = Math.min(170, d * 48);
      maxDelay = Math.max(maxDelay, delay);
      if (sp && sp.ownExit) { /* Pip fanget: går sin egen vei */ }
      else if (sp) { if (t.rare && !reduced) rareWave(sp, r, c, delay); else hopOut(sp, r, c, delay, d > .3 ? clamp(dx / d, -1, 1) : 0, { hammer: ev.reason === 'hammer' }); any = true; }
      if (t.rare) (ctx.rareAt || (ctx.rareAt = new Map())).set(t.id, [r, c]);
      view[r][c] = null;
    }
    reindex();
    // figurer i treffet som blir stående (spesialer som straks utløses / blir laget): hendene slipper mykt
    if (ctx.groups) for (const g of ctx.groups) for (const [r, c] of g.cells) {
      const sp = spriteAt(r, c); if (!sp || sp.dying || !sp.lastLH) continue;
      const L0 = sp.lastLH, R0 = sp.lastRH; sp.lastLH = sp.lastRH = null;
      anim(sp, 260, (k, s) => {
        s.x = c; s.y = r;
        const o = idlePose(s), by0 = o.by || 0, e = smooth(k);
        o.LH = lerpP(L0, o.LH || DEF_LH(by0), e); o.RH = lerpP(R0, o.RH || DEF_RH(by0), e); o.straight = e < .3; o.face = 'happy';
        return [svgOf(s.tile, o)];
      });
    }
    if (any) A_().whoosh(.32);
    if (ev.reason === 'hammer') { await wait(maxDelay + 300); return; }
    // påfyllet starter mens de siste fortsatt hopper ut (de er bleknet før de nye er framme)
    await wait(maxDelay + (ctx.nextType === 'activate' || ctx.nextType === 'combo' ? 100 : 140));
  }

  // ── spesialene: hver har sitt eget kjennetegn, som også går igjen i superkomboene ──
  // Løfter: gulvet gir etter (støv og småstein), og en lyssøyle følger kolonnen opp
  function sigLift(c, r, col, k = 1) {
    FX.beam(c + .5, N, 1.5, N + .6, lightHex(col), { life: .75, op: .8 });
    FX.puff(c + .5, r + .95, '#f3e6d0', 6 * k, { size: .5, power: 1.1, spread: 170 });
    if (k >= 1) FX.pebbles(c + .5, r + .96, 5);
  }
  // Akrobat: et lysbånd og en hale av glimt tvers over raden, i fartsretningen
  function sigRow(r, dir, col, ms = 420) {
    FX.beam(dir > 0 ? 0 : N, r + .5, 1.3, N, lightHex(col), { rot: dir * 90, life: .5, op: .75 });
    const f = fxMs(ms) / 1000;
    for (let i = 0; i < N; i++) { const x = dir > 0 ? i : N - 1 - i; FX.glint(x + .5, r + .5 + (i % 2 ? .2 : -.2), i % 2 ? '#fff6c2' : col, { size: .5, delay: i / N * f, vx: dir * 40 }); }
  }
  // Sirkus: smell med dobbel ring, støvsky og store stjerner
  function sigBoom(x, y, col, R, k = 1) {
    FX.ring(x, y, '#fff8d8', R, { life: .5, op: .9 }); FX.ring(x, y, col, R * .72, { life: .5, delay: .07, op: .75 });
    FX.puff(x, y, '#fff3dc', 8 * k, { size: .75, power: 1.9 });
    FX.stars(x, y, ['#ffd36e', col, '#ff6fae', '#3fc4e8'], 14 * k, { power: 1.35, size: .55 });
  }
  // Dirigent: noter i en vifte
  function sigNotes(x, y, n) { FX.rise('note', x, y, n, { size: .5, power: 1.3, dx: 30, life: 1.1 }); }
  // Postbud: pakken spretter opp – støv, røde glimt og hjerter
  function sigParcel(x, y, k = 1) {
    FX.ring(x, y, '#e2412f', 1.5, { life: .42, op: .75 }); FX.puff(x, y + .2, '#f3dcbb', 6 * k, { size: .6, power: 1.3 });
    FX.stars(x, y, ['#ff6f5e', '#ffd36e', '#fffaf0'], 7 * k, { power: .95, size: .45 }); FX.rise('heart', x, y - .1, 3 * k, { size: .42, dx: 26 });
  }

  async function playActivate(ev, ctx) {
    const sp = spriteAt(ev.r, ev.c);
    // sakte film for den første spesialen i et steg (tyngre for sirkus/dirigent); resten av kjedereaksjonen går i vanlig fart
    if (!ctx.finale) {
      const fam = famSeen('act:' + ev.kind) >= FAM_AFTER;
      if (fam) { famTempo = FAM_TEMPO; if (slowOn && ctx.actInStep) setSlow(false); }
      else if (!ctx.actInStep) { setSlow(true, ev.kind === 'circus' || ev.kind === 'conductor' ? 0.6 : 0.8); ctx.slowSpecial = true; setZoom(1.05, ev.c + .5, ev.r + .5); }
      else if (slowOn) setSlow(false);
      ctx.actInStep = (ctx.actInStep || 0) + 1;
    }
    renderHints(null, false, false);
    const cellsSp = ev.cells.map(([r, c]) => ({ r, c, sp: spriteAt(r, c) })).filter(x => x.sp);
    if (ev.points) later(DUR(260), () => FX.float(ev.c + .5, ev.r + .2, `+${ev.points}<small>${NAMES[ev.kind] || ''}</small>`, { score: true, col: sp ? COLS[sp.tile.color] : HONEY }));
    if (!sp) { await wait(200); return; }
    sp.dying = true;
    let p;
    switch (ev.kind) {
      case 'bearer': p = bearer(ev, sp, cellsSp); break;
      case 'conductor': p = conductor(ev, sp, cellsSp); break;
      case 'acrobat': p = acrobat(ev, sp, cellsSp); break;
      case 'circus': p = circus(ev, sp, cellsSp); break;
      case 'postman': p = postman(ev, sp, cellsSp); break;
      default: hopOut(sp, ev.r, ev.c, 0, 0); for (const x of cellsSp) hopOut(x.sp, x.r, x.c, 40, 0); p = wait(400);
    }
    // Festparaden: neste spesial går av mens denne fortsatt er på vei ut (overlapp) – vent bare til «smellet»
    if (ctx.finale) { Promise.resolve(p).catch(e => console.warn(e)); await wait(FINALE_BEAT[ev.kind] || 300); return; }
    return p;
  }
  // når effekten har tatt brikkene (ms på brettets klokke): derfra kan neste spesial i paraden starte
  const FINALE_BEAT = { bearer: 240 + 700 * .32, acrobat: 380, conductor: 400 + 260, circus: 440 + 140, postman: 420 };
  // Bæreren: setter seg på huk, løfter – hele kolonnen bæres opp og ut
  async function bearer(ev, sp, cells) {
    const { r, c } = ev, all = [{ r, c, sp, me: true }, ...cells];
    const rMax = Math.max(...all.map(x => x.r));
    const SQ = 240, LIFT = 700, dist = rMax + 1.4, col0 = COLS[sp.tile.color];
    A_().stomp();
    const lift = local => { if (local < SQ) return 0; const u = clamp01((local - SQ) / LIFT); return .22 * outQ(clamp01(u / .2)) + inQ(u) * (dist - .22); };
    for (const x of all) {
      x.sp.dying = true;
      anim(x.sp, SQ + LIFT, (k, s, local) => {
        s.x = x.c; s.y = x.r - lift(local); s.z = 300 + (N - x.r);
        const u = smooth(local / SQ);
        if (x.me) {
          const push = smooth((local - SQ) / 110);
          const o = { face: 'strain', LH: lerpP(DEF_LH(0), [41, 9], u), RH: lerpP(DEF_RH(0), [59, 9], u), straight: u > .7,
            by: u * 7 * (1 - push), LF: [41, 95], RF: [59, 95], shadow: local < SQ + 60 };
          return [svgOf(s.tile, o)];
        }
        const sway = local > SQ ? Math.sin((local - SQ) / 90 + x.r) * 3 * smooth((local - SQ) / 200) : 0;
        s.rot = sway;
        const o = { face: 'open', LH: lerpP(DEF_LH(0), [31, 9], u), RH: lerpP(DEF_RH(0), [69, 9], u), straight: u > .7,
          LF: [46, 95], RF: [54, 95], ly: x.r < r ? 1.8 * u : -1.8 * u, shadow: local < SQ };
        return [svgOf(s.tile, o)];
      }, { kill: true, cues: x.me ? [{ at: SQ, fn: () => { sigLift(c, r, col0, 1); A_().whoosh(.6); FX.shake(3, 220); flinch(c + .5, r + .9, 2.2, .7); } },
        { at: SQ + LIFT * .62, fn: () => FX.stars(c + .5, .1, [col0, '#ffd36e', '#fff6c2'], 7, { angle: 0, spread: 150, power: .7 }) }] : [] });
    }
    await wait(SQ + LIFT * .72);
  }
  // Dirigenten: dirigerer, og hele fargen marsjerer ut til nærmeste sidekant i takt
  async function conductor(ev, sp, cells) {
    const { r, c } = ev, CON = 400, SPD = 7;
    A_().hei(4, sp && sp.tile ? [who_(sp.tile)] : null);
    anim(sp, CON + 520, (k, s, local) => {
      s.x = c; s.y = r; s.z = 310;
      const w = local / 1000 * TAU * 2.4;
      if (local < CON + 260) {
        const up = smooth(local / 140);
        const RH = [70 + Math.sin(w) * 5, 18 + Math.cos(w) * 7], LH = [30 - Math.sin(w) * 2, 34 + Math.cos(w) * 3];
        const o = { face: 'open', RH: lerpP(DEF_RH(0), RH, up), LH: lerpP(DEF_LH(0), LH, up), by: -Math.abs(Math.sin(w)) * 1.6, lx: .8, ly: -.8 };
        return [svgOf(s.tile, o)];
      }
      // bukk
      const b = smooth((local - CON - 260) / 200);
      const o = { face: 'happy', lean: 0, LH: [40, 80], RH: [60, 80], by: b * 4, tilt: b * 14, ly: 1.6 * b };
      return [svgOf(s.tile, o)];
    }, { then: s => { hopOut(s, r, c, 0, 0); } });
    sp.dying = true;
    let maxT = 0;
    for (const x of cells) {
      const dir = x.c < c ? -1 : x.c > c ? 1 : (x.c < (N - 1) / 2 ? -1 : 1);
      const dist = dir < 0 ? x.c + 1.2 : N - x.c + .2;
      const start = CON + Math.min(160, Math.hypot(x.c - c, x.r - r) * 28);
      const marchMs = 1000 * (dist / SPD) + 120;
      maxT = Math.max(maxT, start + marchMs);
      const dx = c - x.c, dy = r - x.r, dd = Math.hypot(dx, dy) || 1;
      anim(x.sp, start + marchMs, (k, s, local) => {
        s.z = 290;
        if (local < start) {           // lytter, vender seg mot dirigenten og nikker i takt
          s.x = x.c; s.y = x.r;
          const o = idlePose(s), w = smooth(local / 160), beat = Math.abs(Math.sin(local / 1000 * TAU * 2.4));
          o.lx = lerp(o.lx || 0, dx / dd * 2, w); o.ly = lerp(o.ly || 0, dy / dd * 1.6, w); o.hx = lerp(o.hx ?? 50, 50 + dx / dd * 2.4, w);
          o.by = (o.by || 0) - beat * 1.4 * w; o.face = 'happy';
          return [svgOf(s.tile, o)];
        }
        const t = (local - start) / 1000, ramp = Math.min(t, .12);
        const d = SPD * (t - ramp / 2);                     // myk start
        s.x = x.c + dir * Math.max(0, d); s.y = x.r;
        const ph = Math.max(0, d) * TAU * .95;
        return [svgOf(s.tile, walkPose(ph, { by: -0.6 - (1 - Math.abs(Math.sin(qph(ph)))) * 1.8 }), 1, dir), dir < 0 ? 'L' : 'R'];
      }, { kill: true });
      x.sp.dying = true;
    }
    cells.forEach((x, i) => later(DUR(150 + i * Math.min(24, 170 / Math.max(1, cells.length))), () => FX.fly('note', c + .72, r + .1, x.c + .5, x.r + .12, 250, { fr: i % 2, size: .5, arc: .5, rot: i % 2 ? .2 : -.2 })));
    FX.gather(c + .72, r + .12, ['#ffd36e', '#cdb2ff'], 8, .9, 260);
    await wait(CON);
    FX.ring(c + .5, r + .5, '#a77bff', 1.6, { life: .45, op: .75 }); sigNotes(c + .5, r + .1, 4);
    for (const x of cells) FX.puff(x.c + .5, x.r + .93, '#fff7ea', 1, { size: .32, power: .5 });
    FX.shake(5, 420); A_().stomp(); flinch(c + .5, r + .5, 2.4, .7);
    later(DUR(210), () => { A_().stomp(); sigNotes(c + .5, r + .1, 2); }); later(DUR(420), () => { A_().stomp(); sigNotes(c + .5, r + .1, 2); });
    await wait(Math.max(300, maxT - CON - 260));
  }
  // Akrobaten: salto bort til nærmeste ende, så hjul tvers over raden – alle den passerer, sendes ut
  async function acrobat(ev, sp, cells) {
    const { r, c } = ev;
    const near = c <= (N - 1) / 2 ? 0 : N - 1, dir = near === 0 ? 1 : -1;
    const legA = Math.abs(c - near), A_MS = legA ? 300 + legA * 40 : 200;
    const SPD = 10, span = N + .4, B_MS = span / SPD * 1000, ROT = 1.2;
    A_().whoosh(.5);
    const cues = [];
    const hit = new Map(cells.map(x => [x.c, x]));
    for (const x of cells) {
      const at = A_MS + Math.max(0, (Math.abs(x.c - near) - .45)) / SPD * 1000;
      cues.push({ at, fn: () => { fling(x.sp, x.r, x.c, 0, dir * 2.3, -4.2, dir * 520, { dur: 620 }); A_().pop(); const cx = COLS[x.sp.tile.color]; FX.puff(x.c + .5, x.r + .6, lightHex(cx), 2, { size: .5, angle: dir * 60, spread: 90 }); FX.stars(x.c + .5, x.r + .4, [cx], 1, { angle: dir * 40, spread: 40, power: .8, size: .42 }); } });
      x.sp.dying = true;
      // de som venter ser på akrobaten
      anim(x.sp, at + 10, (k, s) => { s.x = x.c; s.y = x.r; const o = idlePose(s); o.lx = c < x.c ? -1.8 : 1.8; o.face = 'open'; return [svgOf(s.tile, o)]; });
    }
    const X = { LH: [13, 20], RH: [87, 20], LF: [31, 96], RF: [69, 96], straight: true, face: 'happy', shadow: false, blink: 0 };
    anim(sp, A_MS + B_MS, (k, s, local) => {
      s.z = 340;
      if (local < A_MS) {
        const u = local / A_MS, e = smooth(u);
        s.x = lerp(c, near, e); s.y = r - .8 * Math.sin(Math.PI * u);
        s.rot = (legA ? -dir : dir) * 360 * e;
        const tuck = Math.sin(Math.PI * u);
        return [svgOf(s.tile, { ...X, LH: lerpP([30, 30], [13, 20], 1 - tuck), RH: lerpP([70, 30], [87, 20], 1 - tuck), LF: lerpP([44, 90], [31, 96], 1 - tuck), RF: lerpP([56, 90], [69, 96], 1 - tuck) })];
      }
      const d = SPD * (local - A_MS) / 1000;
      s.x = near + dir * d; s.y = r - .16 * Math.abs(Math.sin(Math.PI * d / ROT));
      s.rot = dir * 360 * d / ROT;
      return [svgOf(s.tile, X)];
    }, { kill: true, cues: [{ at: 0, fn: () => FX.puff(c + .5, r + .93, '#fff7ea', 4, { size: .42, spread: 180 }) }, { at: A_MS, fn: () => { A_().whoosh(.7); FX.puff(near + .5, r + .9, '#fff7ea', 3, { size: .4, angle: -dir * 60, spread: 80 }); sigRow(r, dir, '#ff6fae', B_MS); } }, ...cues] });
    await wait(A_MS + B_MS * .8);
  }
  // Sirkus: lades opp og smeller som en konfettikanon – alt i 5×5 blåses ut
  async function circus(ev, sp, cells) {
    const { r, c } = ev, CH = 440;
    A_().whoosh(.45); FX.gather(c + .5, r + .5, ['#ffd36e', '#3fc4e8', '#ff6fae'], 16, 2.1, CH);
    anim(sp, CH + 260, (k, s, local) => {
      s.x = c; s.y = r; s.z = 360;
      if (local < CH) {
        const u = local / CH;
        s.sc = 1 + .2 * inQ(u); s.rot = Math.sin(local / 1000 * TAU * (5 + u * 9)) * 6 * u;
        s.qx = 1 + .1 * inQ(u); s.qy = 1 - .14 * inQ(u);                 // krøkes sammen – og så strekkes den ut i smellet
        return [svgOf(s.tile, { face: 'strain', LH: [41, 70], RH: [59, 70], by: 3 * u, LF: [44, 95], RF: [56, 95] })];
      }
      const u = (local - CH) / 260;
      s.sc = 1.2 - .2 * backOut(u, 2.4); s.rot = 0; { const q = 1 - smooth(u / .7); s.qx = 1 - .1 * q; s.qy = 1 + .16 * q; }
      return [svgOf(s.tile, { face: 'open', LH: [26, 10], RH: [74, 10], straight: true, by: -2 })];
    }, { then: s => hopOut(s, r, c, 0, 0) });
    sp.dying = true;
    for (const x of cells) {
      const dx = x.c - c, dy = x.r - r;
      anim(x.sp, CH, (k, s, local) => {
        const pl = .07 * k * k / (Math.hypot(dx, dy) || 1);               // suges et lite hakk inn mot midten
        s.x = x.c - dx * pl + Math.sin(local / 23 + x.c) * .008 * k; s.y = x.r - dy * pl;
        const o = idlePose(s), d = Math.hypot(dx, dy) || 1;
        o.lx = -dx / d * 2; o.ly = -dy / d * 1.6; o.face = 'open'; o.hx = 50 - dx / d * 2;
        return [svgOf(s.tile, o)];
      });
      x.sp.dying = true;
    }
    await wait(CH);
    FX.on('flash', c + .5, r + .5, '#fff0b8', 105);
    sigBoom(c + .5, r + .5, '#3fc4e8', 2.9);
    FX.shake(10, 520); flinch(c + .5, r + .5, 3.6, 1);
    A_().stomp(); A_().cheer(10);
    try { navigator.vibrate && navigator.vibrate([20, 30, 30]); } catch (e) {}
    for (const x of cells) {
      const dx = x.c - c, dy = x.r - r, d = Math.hypot(dx, dy) || 1;
      // korte, raske kast som krymper og blekner tidlig – ingen store figurer som seiler over hele brettet
      const v = Math.max(1.6, 3.6 - d * .45);
      fling(x.sp, x.r, x.c, d * 22, dx / d * v, dy / d * v - 2, (dx >= 0 ? 1 : -1) * (200 + (x.r * 7 + x.c * 13) % 5 * 40), { dur: 460, fade: [.08, .42], shrink: .5 });
    }
    await wait(560);
  }

  // Postbudet (pass 7): sykler til leveringsstedet (ev.to), slipper pakken – alt i 3×3 rundt den blåses ut – og sykler av brettet
  const BIKE = (dir, ph) => {
    if (hasSpr('fx.bike')) {
      const a = ph * 180 / Math.PI, w = (x, y) => spr('fx.wheel', { x, y, rot: a });
      const g = w(25, 87) + w(77, 87) + spr('fx.bike');
      return dir < 0 ? `<g transform="translate(100 0) scale(-1 1)">${g}</g>` : g;
    }
    const sp = (cx, cy) => { let d = ''; for (let i = 0; i < 3; i++) { const a = ph + i * TAU / 3; d += `M${cx},${cy}l${(Math.cos(a) * 8.6).toFixed(1)},${(Math.sin(a) * 8.6).toFixed(1)}`; } return d; };
    const g = `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="25" cy="87" r="10" stroke="#2a1d2e" stroke-width="3.4"/><circle cx="77" cy="87" r="10" stroke="#2a1d2e" stroke-width="3.4"/>` +
      `<path d="${sp(25, 87)}${sp(77, 87)}" stroke="#9aa3b5" stroke-width="1.2"/><path d="M25,87L44,72L68,72L77,87M44,72L52,88L25,87M68,72L71,60l6,-1.6" stroke="#e2412f" stroke-width="3.6"/>` +
      `<path d="M40,69h9" stroke="#2a1d2e" stroke-width="3.4"/></g><rect x="13" y="66" width="16" height="11" rx="2" fill="#c98b4b" stroke="#8a5a2b" stroke-width="1.4"/><path d="M13,70.5h16M21,66v11" stroke="#8a5a2b" stroke-width="1.2"/>`;
    return dir < 0 ? `<g transform="translate(100 0) scale(-1 1)">${g}</g>` : g;
  };
  async function postman(ev, sp, cells) {
    const { r, c } = ev, to = Array.isArray(ev.to) && ev.to.length === 2 && !Array.isArray(ev.to[0]) ? ev.to : [r, c];
    const [tr, tc] = to, dx = tc - c, dy = tr - r, dist = Math.hypot(dx, dy);
    const dir = dx < -.01 ? -1 : dx > .01 ? 1 : (c < (N - 1) / 2 ? 1 : -1);
    const RIDE = dist < .5 ? 200 : clamp(220 + dist * 110, 280, 720), DROP = 220, OFF = 480, offD = dir > 0 ? N - tc + .6 : tc + 1.6;
    A_().whoosh(.5);
    // støv bak hjulene, og pakken: over hodet mens han bremser, så slippes den – smellet kommer når den treffer gulvet
    for (let i = 1; i < 4; i++) later(DUR(RIDE * i / 4), () => FX.puff(sp.x + .5 - dir * .35, sp.y + .92, '#f3e6d0', 1, { size: .36, power: .5 }));
    later(DUR(Math.max(0, RIDE - 120)), () => FX.fly('parcel', tc + .5, tr - .35, tc + .5, tr + .55, 180, { size: .62, arc: .55, from: .7, fout: .01 }));
    later(DUR(RIDE + DROP + 40), () => FX.puff(tc + .5 - dir * .3, tr + .92, '#f3e6d0', 3, { size: .4, angle: -dir * 70, spread: 70 }));
    const ride = (ph, by) => withOv(svgOf(sp.tile, walkPose(ph, { by: by - 3, shadow: false }), 1, dir), BIKE(dir, ph));
    anim(sp, RIDE + DROP + OFF, (k, s, local) => {
      s.z = 360;
      if (local < RIDE) {
        const e = smooth(local / RIDE), ph = Math.round(local / 1000 * TAU * 2.4 * 5) / 5;
        s.x = lerp(c, tc, e); s.y = lerp(r, tr, e) - Math.sin(Math.PI * e) * Math.min(.45, dist * .08);
        return [ride(ph, 0), dir < 0 ? 'L' : 'R'];
      }
      if (local < RIDE + DROP) {                       // bremser og løfter pakken høyt
        s.x = tc; s.y = tr; const u = smooth((local - RIDE) / 120);
        return [withOv(svgOf(s.tile, { face: 'happy', LH: lerpP(DEF_LH(0), [30, 12], u), RH: lerpP(DEF_RH(0), [70, 12], u), straight: u > .6, by: -3, LF: [44, 95], RF: [56, 95], shadow: false }), BIKE(dir, 0))];
      }
      const u = (local - RIDE - DROP) / OFF, e = inQ(u);
      s.x = tc + dir * e * offD; s.y = tr; s.op = 1 - smooth((u - .55) / .45);
      return [ride(Math.round(u * 30) / 5, 0), dir < 0 ? 'L' : 'R'];
    }, { kill: true, cues: [{ at: RIDE + 60, fn: () => {
      sigParcel(tc + .5, tr + .55);
      FX.shake(6, 300); flinch(tc + .5, tr + .5, 2.6, .9); A_().stomp(); A_().pop();
    } }] });
    sp.dying = true;
    for (const x of cells) {
      const ddx = x.c - tc, ddy = x.r - tr, d = Math.hypot(ddx, ddy) || 1;
      x.sp.dying = true;
      anim(x.sp, RIDE + 60 + d * 30, (k, s2, local) => {
        s2.x = x.c; s2.y = x.r;
        const o = idlePose(s2), px = lerp(c, tc, smooth(clamp01(local / RIDE))) - x.c, py = lerp(r, tr, smooth(clamp01(local / RIDE))) - x.r, pd = Math.hypot(px, py) || 1;
        o.lx = Math.round(px / pd * 4) / 2; o.ly = Math.round(py / pd * 3) / 2; o.face = 'open';
        return [svgOf(s2.tile, o)];
      }, { then: s2 => { const v = Math.max(1.8, 3.4 - d * .5); fling(s2, x.r, x.c, 0, ddx / d * v, ddy / d * v - 2.2, (ddx >= 0 ? 1 : -1) * 240, { dur: 480, fade: [.1, .42], shrink: .45 }); } });
    }
    await wait(RIDE + 60 + 420);
  }
  // ── pass 7: ivrige siste (hop), Pip (tag / fanget / bytter plass) ──
  async function playHop(ev, ctx) {
    const ids = ev.tileIds || [], cells = ev.cells || [], tos = ev.to || [];
    let maxT = 0;
    ids.forEach((id, i) => {
      const sp = sprites.get(id), from = cells[i], to = tos[i] || from; if (!sp || !from) return;
      const [r0, c0] = from, [r1, c1] = to, D = 560, delay = i * 70;
      maxT = Math.max(maxT, delay + D);
      sp.dying = true;
      anim(sp, D, (k, s) => {
        const e = smooth(clamp01(k / .7));
        s.x = lerp(c0, c1, e); s.y = lerp(r0, r1, e) - Math.sin(Math.PI * e) * .55; s.z = 380;
        s.rot = (c1 - c0 || 1) * Math.sin(Math.PI * e) * 10;
        if (k > .7) { const q = (k - .7) / .3; s.y = r1 - .5 * outQ(q); s.op = 1 - smooth(q); s.sc = 1 - .15 * q; }
        const up = smooth(k / .25);
        return [svgOf(s.tile, { face: 'wee', LH: lerpP(DEF_LH(0), [26, 12], up), RH: lerpP(DEF_RH(0), [74, 12], up), straight: up > .6, LF: [44, 94], RF: [56, 94], shadow: false, blink: 0 })];
      }, { delay, kill: true, cues: [{ at: D * .68, fn: () => { FX.burst(c1 + .5, r1 + .6, COLS[sp.tile.color], { n: 7, radius: 22, power: .8 }); A_().pop(); } }] });
      if (i === 0) later(DUR(delay + 60), () => FX.bubble(c0 + .5, r0 + .05, ['Me too!', 'Wait for me!', 'Count me in!'][id % 3], 900));
    });
    await wait(Math.min(420, maxT));
  }
  async function playPipTag(ev) {
    (ev.tileIds || []).forEach((id, i) => {
      const sp = sprites.get(id), rc = cellOf.get(id); if (!sp || !rc) return;
      const [r, c] = rc, hits = (ev.hits || [])[i] | 0;
      const t = view[r][c]; if (t) { t.pipHits = hits; sp.tile = t; sp.key = ''; }
      FX.burst(c + .5, r + .3, '#ffd23f', { n: 6, radius: 18, power: .7 });
      anim(sp, 560, (k, s, local) => {
        s.x = c + Math.sin(local / 30) * .03 * (1 - k); s.y = r - Math.sin(Math.PI * clamp01(k / .5)) * .12;
        const o = idlePose(s); o.face = k < .5 ? 'oh' : 'giggle'; o.LH = [36, 30]; o.RH = [64, 30];
        return [svgOf(s.tile, o)];
      });
      if (hits < 2) later(DUR(120), () => FX.bubble(c + .5, r + .05, ['Hey!', 'Missed me!', 'Nearly!'][(id + hits) % 3], 1000));
    });
    A_().pop();
    await wait(300);
  }
  async function playPipCaught(ev) {
    (ev.tileIds || []).forEach(id => {
      const sp = sprites.get(id), rc = cellOf.get(id); if (!sp || !rc) return;
      const [r, c] = rc, D = 1150;
      sp.ownExit = true; sp.dying = true;
      FX.bubble(c + .5, r + .05, 'Okay, okay – you got me!', 1300);
      anim(sp, D, (k, s, local) => {
        s.x = c; s.y = r; s.z = 360;
        if (local < 650) {                              // hendene opp, skuldertrekk, et frekt flir
          const u = smooth(local / 160), w = Math.sin(local / 1000 * TAU * 2) * 3;
          const o = { face: local < 330 ? 'oh' : 'laugh', LH: lerpP(DEF_LH(0), [27, 16 + w], u), RH: lerpP(DEF_RH(0), [73, 16 - w], u), straight: u > .6, by: Math.abs(w) * .4 };
          return [svgOf(s.tile, o)];
        }
        const q = (local - 650) / (D - 650), e = outQ(q);          // hopper av gårde til byen
        s.y = r - 1 * e; s.x = c + .4 * q; s.rot = 14 * q; s.op = 1 - smooth((q - .25) / .6);
        return [svgOf(s.tile, { face: 'wee', LH: [29, 10], RH: [71, 10], straight: true, LF: [46, 96], RF: [54, 96], shadow: false })];
      }, { kill: true, cues: [{ at: 650, fn: () => { FX.sparkle(c + .5, r + .4, ['#ff8a2b', '#fff6c2', '#ffffff'], 26, { power: 1 }); A_().cheer(6); } }] });
    });
    await wait(800);
  }
  async function playPipSwap(ev) {
    const [pid, oid] = ev.tileIds || [], [r0, c0] = ev.from || [], [r1, c1] = ev.to || [];
    if (r0 == null || r1 == null) return;
    const a = view[r0] && view[r0][c0], b = view[r1] && view[r1][c1];
    if (!a || !b || a.id !== pid || (oid != null && b.id !== oid)) return;      // visningen er ikke i takt – resync tar det
    view[r0][c0] = b; view[r1][c1] = a; reindex();
    const pa = sprites.get(a.id), pb = sprites.get(b.id), D = 560;
    A_().whoosh(.4);
    if (pa) anim(pa, D, (k, s) => {
      const e = smooth(k); s.x = lerp(c0, c1, e); s.y = lerp(r0, r1, e) - Math.sin(Math.PI * e) * .6; s.z = 380; s.rot = (c1 - c0 || r0 - r1) * 360 * e;
      return [svgOf(s.tile, { face: 'giggle', LH: [36, 40], RH: [64, 40], LF: [44, 88], RF: [56, 88], shadow: false, blink: 0 })];
    }, { then: s => land(s, 'hop', r1, c1) });
    if (pb) anim(pb, D, (k, s) => {
      const e = smooth(k); s.x = lerp(c1, c0, e); s.y = lerp(r1, r0, e); s.z = 200;
      const o = idlePose(s); o.face = 'oh'; o.lx = Math.sign(c1 - c0) * 1.6; o.ly = Math.sign(r1 - r0) * 1.4;
      return [svgOf(s.tile, o)];
    }, { then: s => land(s, 'hop', r0, c0) });
    later(DUR(D * .5), () => FX.bubble(c1 + .5, r1 + .05, ['Ha!', 'Swapsies!', 'Over here!'][pid % 3], 900));
    await wait(D + 80);
  }
  // ivrig figur (de siste i en redningsfarge): vinker til spilleren og småhopper
  function waveEager(sp) {
    const rc = cellOf.get(sp.id); if (!rc) return;
    const [r, c] = rc, D = 1300;
    anim(sp, D, (k, s, local) => {
      s.x = c; s.y = r;
      const o = idlePose(s), by0 = o.by || 0, up = smooth(local / 180) * (1 - smooth((local - D + 220) / 220));
      const ph = Math.round(local / 1000 * 3.2 * 8) / 8, w = Math.sin(ph * TAU) * 6;
      o.RH = lerpP(o.RH || DEF_RH(by0), [74 + w, 14], up); o.straight = false; o.face = up > .3 ? 'happy' : o.face; o.ly = .6 * up;
      liftPose(o, Math.abs(Math.sin(ph * Math.PI)) * 2.2 * up);
      return [svgOf(s.tile, o)];
    });
  }
  // svimmel (easteregg): linja dratt rundt 3+ ganger i ett drag – spiraløyne, vingling, kanskje et nys. Ingen spilleffekt.
  function dizzyLine(d) {
    const loops = Math.floor((d.trav || 0) / Math.max(1, d.M)), sneeze = Math.random() < .3;
    const tileIds = (d.tiles || []).map(t => t.id);
    let told = false;
    try { if (typeof opts.onDizzy === 'function') { opts.onDizzy({ axis: d.axis, idx: d.idx, loops, tileIds, sneeze }); told = true; } } catch (e) { console.warn(e); }
    d.dizzy = { sneeze, told, who: tileIds[(Math.random() * tileIds.length) | 0] };
  }
  function dizzyAfter(dz, ids) {
    for (const id of ids) {
      const sp = sprites.get(id), rc = cellOf.get(id); if (!sp || !rc || sp.dying) continue;
      const [r, c] = rc, D = 1700 + (id % 4) * 120;
      anim(sp, D, (k, s, local) => {
        s.x = c; s.y = r;
        const f = 1 - smooth((local - D + 400) / 400), wob = Math.sin(local / 1000 * TAU * 1.6 + id) * f;
        s.rot = Math.round(wob * 8) ; s.ox = 0;
        const o = idlePose(s); o.face = f > .3 ? 'dizzy' : o.face; o.tilt = Math.round(wob * 10); o.hx = 50 + Math.round(wob * 4) / 2;
        return [svgOf(s.tile, o)];
      }, { then: s => { s.rot = 0; if (dz.sneeze && id === dz.who) life.start(id, 'sneeze', T + 80); } });
    }
    if (!dz.told) { const rc = cellOf.get(dz.who); if (rc) FX.bubble(rc[1] + .5, rc[0] + .05, 'Whoa… again!', 1300); }
  }

  // ── superkombo: de to møtes, holder hender, glød bygger seg opp, kort sakte film med navnet, så smell ──
  async function playCombo(ev, ctx) {
    renderHints(null, false, false);
    const { r, c } = ev, [pr, pc] = ev.from;
    const a = spriteAt(r, c), b = spriteAt(pr, pc);
    const col = COLS[ev.color] || HONEY, col2 = COLS[ev.partnerColor] || HONEY;
    if (slowOn) setSlow(false);
    ctx.slowSpecial = true;
    mood = { focus: [[c + .5, r + .5]], t0: T, t1: 0 };
    const dist = Math.hypot(pr - r, pc - c);
    // kjent kombo (sett ≥ 10 ganger): kortere oppladning og kortere sakte film – første gangene får hele forestillingen
    const fam = !ctx.finale && famSeen('combo:' + (ev.key || ev.name)) >= FAM_AFTER;
    // pass 7: bare den første superkomboen i en runde får hele forestillingen; nr. 2, 3 … er et kort «stikk» (≤ 0,8 s
    // fram til smellet, ingen sakte film) og navnet havner i lista i hjørnet (fx.comboList) – ikke en ny stor tittel
    ctx.comboN = (ctx.comboN || 0) + 1;
    const sting = !ctx.finale && ctx.comboN > 1;
    const MEET = sting ? clamp(160 + 70 * dist, 220, 380) : clamp(240 + 130 * dist, 320, 820) * (fam ? .7 : 1),
      GLOW = sting ? 220 : fam ? 340 : 680, SLOWPH = sting ? 120 : fam ? 160 : 300, BANG = MEET + GLOW + SLOWPH;
    // møteplass: side om side i midtruta
    const bLeft = pc < c;
    const ax = c + (bLeft ? .21 : -.21), bx = c + (bLeft ? -.21 : .21);
    const spin = bLeft ? 1 : -1;
    A_().whoosh(.5);
    // de to i midten
    const pair = (sp, x0, y0, x1, isB) => {
      if (!sp) return;
      sp.dying = true;
      const inner = (isB ? bLeft : !bLeft) ? 'RH' : 'LH';           // hånda mot partneren
      const outer = inner === 'RH' ? 'LH' : 'RH';
      const innerT = inner === 'RH' ? [95, 54] : [5, 54], innerUp = inner === 'RH' ? [88, 14] : [12, 14];
      const outerUp = outer === 'RH' ? [76, 12] : [24, 12];
      const dx = x1 - x0, dy = r - y0, horiz = Math.abs(dx) >= Math.abs(dy) - .01;
      anim(sp, BANG + 460, (k, s, local) => {
        s.z = 380;
        if (local < MEET) {
          const u = local / MEET, e = smooth(u);
          s.x = lerp(x0, x1, e); s.y = lerp(y0, r, e);
          if (isB && Math.abs(dx) > .3 && horiz && u < .86) {     // går bort til partneren, fra siden
            const ph = Math.abs(dx) * e * TAU * 1.1;
            return [svgOf(s.tile, walkPose(ph), 1, Math.sign(dx)), dx < 0 ? 'L' : 'R'];
          }
          const o = idlePose(s), by0 = o.by || 0, w = smooth((u - .35) / .65);
          if (isB && !horiz && Math.abs(dy) > .3) {                // klatrer opp/ned til partneren
            return [svgOf(s.tile, blendPose(o, climbPose(Math.abs(dy) * e * TAU * 1.5, dy < 0), 1 - smooth((u - .7) / .3)))];
          }
          o.lx = (inner === 'RH' ? 1.8 : -1.8) * smooth(u / .4); o.hx = 50 + o.lx;
          o[inner] = lerpP(o[inner] || (inner === 'RH' ? DEF_RH(by0) : DEF_LH(by0)), innerT, w);
          o.face = 'happy';
          return [svgOf(s.tile, o)];
        }
        if (local < BANG) {                                         // gløden bygger seg opp
          const g = (local - MEET) / (GLOW + SLOWPH), gg = g * g;
          s.x = x1 + Math.sin(local / 21 + (isB ? 1.7 : 0)) * .014 * gg; s.y = r + Math.sin(local / 27 + (isB ? .4 : 2)) * .01 * gg;
          s.rot = Math.sin(local / 33 + (isB ? 2 : 0)) * 5 * gg; s.sc = 1 + .14 * smooth(g);
          const up = smooth(g / .55);
          const o = { face: g < .7 ? 'strain' : 'open', blink: 0, lx: inner === 'RH' ? 1.2 : -1.2, ly: -1.2 * up,
            [inner]: lerpP(innerT, innerUp, up), [outer]: lerpP(outer === 'RH' ? DEF_RH(0) : DEF_LH(0), outerUp, up),
            straight: up > .6, by: 4.5 * smooth((g - .55) / .45), LF: [43, 95], RF: [57, 95] };
          return [svgOf(s.tile, o)];
        }
        const q = (local - BANG) / 460, e = outQ(q);                // smellet: flyr opp og ut
        s.x = x1 + (isB ? -spin : spin) * .35 * e; s.y = r - 1.1 * e; s.rot = (isB ? -spin : spin) * 200 * q;
        s.sc = 1.14 + .4 * q; s.op = 1 - smooth(q / .7);
        return [svgOf(s.tile, { LH: [24, 10], RH: [76, 10], straight: true, LF: [44, 95], RF: [56, 95], face: 'open', shadow: false, blink: 0 })];
      }, { kill: true, cues: !isB ? [{ at: MEET, fn: () => { A_().clasp(); A_().charge((GLOW + SLOWPH / .35) / 1000); } }] : [] });
    };
    setZoom(sting ? 1.03 : 1.07, c + .5, r + .5);
    const T0 = T;
    pair(a, c, r, ax, false);
    pair(b, pc, pr, bx, true);
    // gløden
    setGlow(c + .5, r + .5, col, t => {
      const l = t - (T0 + MEET * .7);
      if (l < 0) return { s: .2, op: 0 };
      const B = BANG - MEET * .7;
      if (l < B) { const g = l / B; return { s: .25 + 1.25 * smooth(g) + Math.sin(l / 45) * .05 * g, op: .25 + .75 * smooth(g) }; }
      const q = (l - B) / 380; if (q >= 1) return null;
      return { s: 1.5 + 2.4 * outQ(q), op: 1 - smooth(q) };
    });
    // de som blir tatt: ser mot midten mens det lades opp
    const cx = c + .5, cy = r + .5;
    const look = (sp, rr, cc, until, then) => {
      sp.dying = true;
      const dx = cx - (cc + .5), dy = cy - (rr + .5), d = Math.hypot(dx, dy) || 1;
      anim(sp, until, (k, s, local) => {
        s.x = cc; s.y = rr; s.z = 290;
        const o = idlePose(s), w = smooth((local - MEET * .5) / 260);
        o.lx = lerp(o.lx || 0, dx / d * 2, w); o.ly = lerp(o.ly || 0, dy / d * 1.6, w); o.hx = lerp(o.hx ?? 50, 50 + dx / d * 2.2, w);
        o.face = w > .5 ? 'open' : o.face; o.rot = null;
        if (dance) { const b = local / 1000 * TAU * 1.9, m = w * (local < BANG ? 1 : 1.5); s.rot = Math.sin(b + (rr + cc) % 2 * Math.PI) * 7 * m; o.by = (o.by || 0) - Math.abs(Math.sin(b)) * 3 * m; o.face = 'happy'; }   // hele byen danser i takt
        return [svgOf(s.tile, o)];
      }, { then });
    };
    const flingOut = (sp, rr, cc, from, mode) => {
      const dx = cc + .5 - from[0], dy = rr + .5 - from[1], d = Math.hypot(dx, dy) || 1;
      let vx, vy;
      if (mode === 'up') { vx = Math.sign(dx) * .6 + dx * .25; vy = -4.8 - Math.min(2, Math.abs(dy) * .25); }
      else if (mode === 'side') { vx = (Math.sign(dx) || 1) * (3.4 + Math.min(2, Math.abs(dx) * .3)); vy = -2.4 + dy * .5; }
      else { const v = Math.max(2.2, 4.2 - d * .3); vx = dx / d * v; vy = dy / d * v - 1.8; }
      fling(sp, rr, cc, 0, vx, vy, (dx >= 0 ? 1 : -1) * (220 + (sp.id % 5) * 50), { dur: 520, fade: [.1, .45], shrink: .45 });
    };
    const key = ev.key;
    const dests = Array.isArray(ev.to) ? (Array.isArray(ev.to[0]) ? ev.to : ev.to.length === 2 ? [ev.to] : []) : [];
    const modeFor = kind => kind === 'bearer' ? 'up' : kind === 'acrobat' ? 'side' : 'radial';
    let total = BANG + 650;
    const dance = key === 'conductor+conductor', kinds = String(key || '').split('+');
    if (ev.parts && ev.parts.length) {
      // dirigent-kombo: fargen får spesialpynt én etter én, så går de av etter tur
      const n = ev.parts.length, MARK = 110, STEP = sting ? clamp(700 / n, 60, 110) : clamp(1400 / n, 110, 170), MSTEP = sting ? 30 : 55;
      const fireAt0 = BANG + (sting ? 160 : 260) + n * MSTEP + (sting ? 100 : 200);
      ev.parts.forEach((p, i) => {
        const sp = spriteAt(p.r, p.c);
        const markAt = BANG + MARK + i * MSTEP, fireAt = fireAt0 + i * STEP;
        // dirigenten sender en note til hver av dem – når den er framme, blir figuren en spesial
        later(DUR(Math.max(0, markAt - 200)), () => FX.fly('note', cx, cy - .4, p.c + .5, p.r + .3, 200, { fr: i % 2, size: .52, arc: .5 }));
        if (sp) {
          sp.dying = true;
          let marked = false;
          anim(sp, fireAt, (k, s, local) => {
            s.x = p.c; s.y = p.r; s.z = 300;
            if (local >= markAt && !marked) { marked = true; s.tile = { ...s.tile, kind: p.kind }; A_().pop(); FX.ring(p.c + .5, p.r + .5, lightHex(COLS[s.tile.color]), .7, { life: .32 }); FX.glint(p.c + .75, p.r + .15, '#fff6c2', { size: .5 }); }
            const m = clamp01((local - markAt) / 260);
            s.sc = marked ? 1 + .22 * Math.sin(Math.PI * m) : 1;
            const o = idlePose(s), up = smooth((local - fireAt + 220) / 200);
            o.LH = lerpP(o.LH || DEF_LH(0), [28, 14], up); o.RH = lerpP(o.RH || DEF_RH(0), [72, 14], up); o.straight = up > .6;
            o.face = marked ? 'happy' : o.face; o.lx = marked ? 0 : o.lx;
            return [svgOf(s.tile, o)];
          }, { then: s => {
            A_().whoosh(.35); if (i % 2 === 0) A_().stomp();
            const pc0 = COLS[s.tile.color];
            if (p.kind === 'bearer') sigLift(p.c, p.r, pc0, .6); else if (p.kind === 'acrobat') sigRow(p.r, i % 2 ? -1 : 1, pc0, 300);
            else if (p.kind === 'circus') { FX.ring(p.c + .5, p.r + .5, pc0, 2.2, { life: .42, op: .7 }); FX.stars(p.c + .5, p.r + .5, [pc0, '#ffd36e'], 5, { power: 1.1 }); }
            else FX.burst(p.c + .5, p.r + .5, pc0, { n: 8, radius: 34, power: 1 });
            hopOut(s, p.r, p.c, 0, 0, { dur: 360 });
          } });
        }
        for (const [rr, cc] of p.cells) {
          const csp = spriteAt(rr, cc); if (!csp || csp.dying) continue;
          const dd = Math.hypot(rr - p.r, cc - p.c);
          look(csp, rr, cc, fireAt + Math.min(220, dd * 32), s => flingOut(s, rr, cc, [p.c + .5, p.r + .5], modeFor(p.kind)));
        }
        total = Math.max(total, fireAt + 620);
      });
    } else {
      const mode = key === 'bearer+bearer' ? 'up' : key === 'acrobat+acrobat' ? 'side' : 'radial';
      for (const [rr, cc] of ev.cells) {
        const csp = spriteAt(rr, cc); if (!csp || csp.dying) continue;
        const d = Math.hypot(rr - r, cc - c);
        // Postbud-kombo: blåses ut fra nærmeste leveringssted
        let from = [cx, cy], hitAt = Math.min(380, d * 34);
        if (dests.length) { let bd = 1e9, di = 0; dests.forEach(([tr, tc], i) => { const q = Math.hypot(tr - rr, tc - cc); if (q < bd) { bd = q; di = i; from = [tc + .5, tr + .5]; } }); hitAt = Math.min(400, 60 + di * 110 + bd * 30); }
        look(csp, rr, cc, BANG + hitAt, s => flingOut(s, rr, cc, from, mode));
        total = Math.max(total, BANG + hitAt + 560);
      }
    }
    later(DUR(MEET), () => { FX.gather(cx, cy, [col, col2, '#fff6c2'], sting ? 10 : 22, 2.4, GLOW + SLOWPH); if (kinds.includes('conductor')) sigNotes(cx, cy - .3, 4); });
    // pakkene kastes ut før smellet og lander på hvert sitt sted
    dests.forEach(([tr, tc], i) => later(DUR(BANG - 160 + i * 110), () => FX.fly('parcel', cx, cy, tc + .5, tr + .5, 220, { size: .75, arc: 1.1, vr: 5 })));
    await wait(MEET + GLOW);
    // sakte film: navnet på komboen (første i runden); de neste: navnet rett inn i hjørnelista, ingen sakte film
    const ord = ['', '', '2nd combo!', '3rd combo!'][ctx.comboN] || `${ctx.comboN}th combo!`;
    if (sting) {
      if (fx && fx.comboList) {
        // lista samler rundens komboer: den første kommer inn sammen med den andre
        fx.hurryTitles?.();
        if (ctx.firstCombo && !ctx.firstCombo.listed) { ctx.firstCombo.listed = true; fx.comboList(ctx.firstCombo.name, ctx.firstCombo.pts, '', { quiet: true }); }
        fx.comboList(ev.name + '!', `+${fmtN(ev.points)}`, ord);
      }
      else if (fx && fx.title) fx.title(ev.name + '!', `+${fmtN(ev.points)}`, 900);
      A_().hei(5, [a && a.tile, b && b.tile].filter(Boolean).map(who_));
      await wait(SLOWPH);
    } else {
      setSlow(true, fam ? .6 : .35);
      const ms = reduced ? 1100 : fam ? 1200 : 1800;
      if (fx && fx.title) fx.title(ev.name + '!', `+${fmtN(ev.points)}`, ms, { y: r + .5 > N * .5 ? Math.max(.14, (r - .75) / N - .06) : Math.min(.86, (r + 1.75) / N + .06) });
      if (!ctx.finale) ctx.firstCombo = { name: ev.name + '!', pts: `+${fmtN(ev.points)}` };
      A_().hei(6, [a && a.tile, b && b.tile].filter(Boolean).map(who_));
      await wait(SLOWPH);
      setSlow(false);
    }
    // smell
    const big = ev.cells.length + (ev.parts ? ev.parts.length : 0);
    const [fxX, fxY] = fxPt(cx, cy);
    if (fx && fx.flash) fx.flash(fxX, fxY, col, 70 + Math.min(120, big * 3));
    // felles for alle: lysglimt, stråler og én ring. Så hver spesials eget kjennetegn, der den virkelig rydder
    FX.rays(cx, cy, lightHex(col), { radius: 230, spin: .7, life: .9, op: .45 });
    FX.ring(cx, cy, '#fff6c2', 1.9, { life: .5, op: .8 });
    FX.stars(cx, cy, [col, col2, '#ffd36e'], Math.min(16, 7 + big * .3), { power: 1.2, size: .55 });
    const near3 = i => i >= 0 && i < N;
    if (!ev.parts || !ev.parts.length) {
      const wide = kinds[0] === kinds[1] || kinds.includes('circus') ? 1 : 0;
      if (kinds.includes('bearer') && !dests.length) for (let i = -wide; i <= wide; i++) if (near3(c + i)) later(DUR(Math.abs(i) * 60), () => sigLift(c + i, N - 1, i ? col2 : col, i ? .6 : 1));
      if (kinds.includes('acrobat') && !dests.length) { const w2 = kinds.includes('circus') ? 2 : wide; for (let i = -w2; i <= w2; i++) if (near3(r + i)) later(DUR(Math.abs(i) * 60), () => sigRow(r + i, i % 2 ? -1 : 1, i ? col2 : col)); }
      if (key === 'bearer+circus') for (let i = -1; i <= 1; i++) if (near3(r + i)) later(DUR(80 + Math.abs(i) * 50), () => sigRow(r + i, i % 2 ? -1 : 1, '#ffd36e', 300));
      if (key === 'circus+circus') { sigBoom(cx, cy, col, 3.2); later(DUR(150), () => { FX.ring(cx, cy, '#ff6fae', 4.6, { life: .6, op: .75 }); FX.puff(cx, cy, '#fff3dc', 8, { size: .9, power: 2.6 }); }); }
      if (dance) for (let i = 0; i < 5; i++) later(DUR(i * 90), () => { sigNotes((i * 2.3 + 1) % N, N * (.35 + (i % 3) * .2), 3); FX.ring(cx, cy, COLS[i % COLS.length], 1.6 + i * .9, { life: .55, op: .6 }); });
    } else sigNotes(cx, cy - .3, 5);
    FX.shake(Math.min(14, 7 + big * .2), 620); flinch(cx, cy, 4.2, 1);
    // pakkene lander: rødt smell og glimt på hvert leveringssted, ett etter ett
    dests.forEach(([tr, tc], i) => later(DUR(60 + i * 110), () => {
      if (key === 'bearer+postman') sigLift(tc, N - 1, col); else if (key === 'acrobat+postman') sigRow(tr, i % 2 ? -1 : 1, col);
      if (key === 'circus+postman') sigBoom(tc + .5, tr + .5, '#e2412f', 2.9, .8); else sigParcel(tc + .5, tr + .5, dests.length > 1 ? .7 : 1);
      flinch(tc + .5, tr + .5, 2, .7); A_().pop();
    }));
    later(DUR(380), () => cheerBoard(cx, cy));
    A_().boom(Math.min(1.4, .7 + big / 40)); A_().cheer(12);
    try { navigator.vibrate && navigator.vibrate([30, 40, 60]); } catch (e) {}
    setZoom(1.02, c + .5, r + .5);
    await wait(total - BANG);
    mood = null;
  }

  // ── Festparade ──
  async function playFinale(ev, ctx) {
    // tempo etter antall: få spesialer får vanlig paradetempo, mange går raskere – paraden holder seg rundt 4 s
    ctx.finale = true; tempo = clamp(.95 + ev.count * .2, 1.35, 2.7);
    setSlow(false); setZoom(1);
    renderHints(null, false, false);
    if (fx && fx.title) fx.title('Victory Parade!', ev.count === 1 ? '1 leftover slide becomes a special' : `${ev.count} leftover slides become specials`, 2000);
    A_().parade(true); A_().cheer(10);
    const byId = new Map(); for (const row of view) for (const t of row) if (t) byId.set(t.id, t);
    ev.specials.forEach((p, i) => {
      const t = byId.get(p.tileId); if (!t) return;
      const sp = sprites.get(t.id); if (!sp) return;
      const at = 260 + i * FIN_MARK;
      anim(sp, at + 460, (k, s, local) => {
        s.x = p.c; s.y = p.r; s.z = 260;
        if (local >= at && t.kind !== p.kind) { t.kind = p.kind; s.tile = t; A_().star(i % 3); FX.ring(p.c + .5, p.r + .5, lightHex(COLS[t.color]), .85, { life: .36 }); FX.stars(p.c + .5, p.r + .3, [COLS[t.color], '#ffd36e'], 3, { angle: 0, spread: 120, power: .8, size: .42 }); }
        const u = clamp01((local - at) / 460);
        s.y = p.r - Math.sin(Math.PI * clamp01(u / .8)) * .16; s.sc = local < at ? 1 : 1 + .25 * Math.sin(Math.PI * u);
        const o = idlePose(s), up = Math.sin(Math.PI * u);
        o.LH = lerpP(o.LH || DEF_LH(0), [28, 14], up); o.RH = lerpP(o.RH || DEF_RH(0), [72, 14], up); o.straight = up > .6;
        if (local >= at) o.face = 'happy';
        return [svgOf(s.tile, o)];
      });
    });
    await wait(260 + ev.specials.length * FIN_MARK + 360);
  }
  const FIN_MARK = 80;

  // ── hammer: hammeren svinges ned på ruta ──
  async function playHammer(ev) {
    const el = document.createElement('div'); el.className = 'sb-hammer';
    const sz = 1.1 / N * 100;
    el.style.left = ((ev.c + .35) / N * 100).toFixed(3) + '%'; el.style.top = ((ev.r - .55) / N * 100).toFixed(3) + '%';
    el.style.width = el.style.height = sz.toFixed(3) + '%';
    el.innerHTML = hasSpr('fx.hammer') ? `<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible" aria-hidden="true">${spr('fx.hammer')}</svg>` : `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g transform="rotate(-35 50 50)"><rect x="46" y="34" width="9" height="60" rx="4" fill="#b07a45" stroke="#5c3a1c" stroke-width="3"/><rect x="22" y="14" width="56" height="26" rx="7" fill="#8f96a6" stroke="#3e4250" stroke-width="3.5"/><rect x="26" y="18" width="48" height="7" rx="3" fill="#c9cfdb"/></g></svg>`;
    marks.appendChild(el); marks.classList.remove('sb-hide');
    // målet krymper seg (ser opp på hammeren) mens den svinges
    const tsp = spriteAt(ev.r, ev.c);
    if (tsp && !reduced && !tsp.tile.snowman) anim(tsp, 330, (k, s2) => { s2.x = ev.c; s2.y = ev.r; const o = idlePose(s2), e = smooth(k / .5); o.face = 'open'; o.ly = -2 * e; o.by = (o.by || 0) + 2.5 * e; o.LH = [40, 30]; o.RH = [60, 30]; o.fr = 'B'; return [svgOf(s2.tile, o)]; });
    await wait(reduced ? 80 : 360);
    A_().hammer(); FX.shake(6, 260); FX.ring(ev.c + .5, ev.r + .85, '#fff6c2', 1.1, { sy: .4, life: .4 }); FX.puff(ev.c + .5, ev.r + .85, '#f3e6d0', 7, { size: .5, power: 1.2, spread: 190 }); FX.pebbles(ev.c + .5, ev.r + .95, 3); flinch(ev.c + .5, ev.r + .5, 2.4, 1);
    FX.stars(ev.c + .5, ev.r + .4, ['#ffd36e'], 5, { power: .7, size: .4 });
    if (fx && fx.flash) { const [a, b] = fxPt(ev.c + .5, ev.r + .6); fx.flash(a, b, '#fff6c2', 90); }
    if (!reduced) {
      const pc = v => (v / N * 100).toFixed(3) + '%';
      const bk = document.createElement('div'); bk.className = 'sb-bonk'; bk.textContent = ['Bonk!', 'Boing!', 'Tonk!'][(ev.r * 3 + ev.c) % 3];
      bk.style.left = pc(clamp(ev.c + .5, .8, N - .8)); bk.style.top = pc(Math.max(.45, ev.r + .15));
      const dn = document.createElement('div'); dn.className = 'sb-dent'; dn.style.left = pc(ev.c + .5); dn.style.top = pc(ev.r + .93);
      stage.appendChild(dn); marks.appendChild(bk);
      later(700, () => { bk.remove(); dn.remove(); }, true);
    }
    try { navigator.vibrate && navigator.vibrate(25); } catch (e) {}
    later(reduced ? 120 : 260, () => { el.classList.add('sb-out'); later(300, () => el.remove(), true); }, true);
  }

  // ── stokk om: alle hopper i en bue til sin nye plass ──
  async function playShuffle(ev) {
    const byId = new Map(); for (const row of view) for (const t of row) if (t) byId.set(t.id, t);
    for (const m of ev.moves) if (view[m.from[0]][m.from[1]] && view[m.from[0]][m.from[1]].id === m.tileId) view[m.from[0]][m.from[1]] = null;
    for (const m of ev.moves) view[m.to[0]][m.to[1]] = byId.get(m.tileId);
    reindex();
    A_().whoosh(.7);
    const D = 560;
    let maxT = 0;
    ev.moves.forEach((m, i) => {
      const sp = sprites.get(m.tileId); if (!sp) return;
      const [r0, c0] = m.from, [r1, c1] = m.to, dx = c1 - c0, dy = r1 - r0, dist = Math.hypot(dx, dy);
      const delay = (m.tileId * 37 % 9) * 18, h = .35 + Math.min(.6, dist * .12);
      maxT = Math.max(maxT, delay + D);
      anim(sp, D, (k, s) => {
        const e = smooth(k);
        s.x = c0 + dx * e; s.y = r0 + dy * e - Math.sin(Math.PI * e) * h; s.z = 250 + Math.round(Math.sin(Math.PI * e) * 50);
        s.rot = Math.sin(Math.PI * e) * (dx >= 0 ? 8 : -8);
        const up = Math.sin(Math.PI * clamp01(k * 1.15));
        return [svgOf(s.tile, { LH: lerpP(DEF_LH(0), [26, 14], up), RH: lerpP(DEF_RH(0), [74, 14], up), straight: up > .6, LF: [44, 95], RF: [56, 95], face: 'open', shadow: up < .2, blink: 0 })];
      }, { delay, then: s => land(s, 'hop', r1, c1) });
      if (i % 6 === 0) later(DUR(delay + D * .9), () => A_().pop());
    });
    await wait(maxT + 120);
  }

  // «New friend!»: navneskilt over figuren som vinker (opts.rareInfo(id, ev) -> {name, isNew}), glimt og en liten melodi
  async function playRare(ev, ctx) {
    const id = ev.rare;
    let info = null;
    try { info = opts.rareInfo ? opts.rareInfo(id, ev) : null; } catch (e) { console.warn(e); }
    const name = (info && info.name) || String(id || 'Friend').replace(/[-_]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
    const isNew = !!(info && info.isNew);
    const rc = (ctx.rareAt && ctx.rareAt.get(ev.tileId)) || (Array.isArray(ev.cell) ? ev.cell : ev.r != null ? [ev.r, ev.c] : null) || [N / 2 - .5, N / 2 - .5];
    const [r, c] = rc;
    // flere på en gang (sjeldent): ett skilt om gangen – de andre får bare glimtet
    const quiet = !isNew && ctx.lastTag != null && T - ctx.lastTag < 1200;
    if (!quiet) {
      ctx.lastTag = T;
      if (fx && fx.nameTag) { const [x, y] = fxPt(c + .5, r - .05); fx.nameTag(x, y, name + '!', isNew ? 'New friend!' : '', isNew ? 2200 : 1600); }
      else FX.float(c + .5, r, `${escapeHtml(name)}!` + (isNew ? '<small>New friend!</small>' : ''));
    }
    FX.sparkle(c + .5, r + .3, ['#fff6c2', HONEY, '#ff8fc8'], isNew ? 22 : 12, { power: .7 });
    try { (A_().friend || A_().star || (() => {}))(isNew ? 2 : 1); } catch (e) {}
    await wait(isNew ? 620 : 380);
  }
  // Spesialens navn i en boble: høyst én slik tekst per runde (tilbakemeldingskøen). Lages flere i samme steg, samles
  // de i én boble («3 Acrobats!», «Lifter + Acrobat!»). main kan stenge (talkGate() -> false) og får vite når (onTalk).
  const PLURAL = { bearer: 'Lifters', conductor: 'Conductors', acrobat: 'Acrobats', circus: 'Circuses', postman: 'Postmen' };
  function specialLabel(events, i) {
    const kinds = [];
    for (let j = i; j < events.length; j++) {
      const e = events[j]; if (!e) break;
      if (e.type === 'specialCreated') kinds.push(e.kind);
      else if (e.type === 'cascade' || e.type === 'fillStep' || e.type === 'match' || e.type === 'roundEnd') break;
    }
    const uniq = [...new Set(kinds)];
    if (kinds.length > 1 && uniq.length === 1) return `${kinds.length} ${PLURAL[uniq[0]] || 'specials'}!`;
    if (uniq.length > 1) return uniq.slice(0, 2).map(k => NAMES[k] || 'Special').join(' + ') + (uniq.length > 2 ? ' + more!' : '!');
    return `${NAMES[kinds[0]] || 'Special'}!`;
  }
  function mayTalk(kind) {
    const g = opts.talkGate || talkGate;
    if (typeof g !== 'function') return true;
    try { return g(kind) !== false; } catch (e) { return true; }
  }
  let talkGate = null;
  async function playSpecialCreated(ev, ctx = {}, events = null, idx = 0) {
    const t = view[ev.r] && view[ev.r][ev.c];
    if (!t || t.id !== ev.tileId) return;
    t.kind = ev.kind;
    const sp = sprites.get(t.id); if (!sp) return;
    sp.tile = t;
    const { r, c } = ev, col = COLS[t.color];
    A_().star(2);
    FX.on('flash', c + .5, r + .62, lightHex(col), 34, { op: .5 }); FX.ring(c + .5, r + .5, col, 1.05, { life: .42 }); FX.stars(c + .5, r + .4, ['#ffd36e', col], 6, { power: .85, size: .42 });
    if (!ctx.labelDone && !ctx.finale && mayTalk('label')) {
      ctx.labelDone = true;
      const text = events ? specialLabel(events, idx) : `${NAMES[ev.kind] || 'Special'}!`;
      FX.bubble(c + .5, r + .05, text, 1300);
      talk_(t, text);
      try { opts.onTalk && opts.onTalk({ kind: 'label', text, ms: 1300 }); } catch (e) {}
    }
    anim(sp, 560, (k, s, local) => {
      s.x = c; s.y = r - Math.sin(Math.PI * clamp01(local / 380)) * .14; s.z = 280;
      s.sc = k < .32 ? 1 + .3 * outC(k / .32) : 1.3 - .3 * backOut((k - .32) / .68, 2.2);
      const u = smooth(local / 120), dn = smooth((local - 400) / 160);
      const o = { face: 'happy', LH: lerpP(DEF_LH(0), [28, 14], u * (1 - dn)), RH: lerpP(DEF_RH(0), [72, 14], u * (1 - dn)), straight: u > .6 && dn < .4, shadow: s.y > r - .02 };
      return [svgOf(s.tile, o)];
    });
    await wait(250);
  }
  async function playStubborn(ev) {
    for (const id of ev.tileIds) {
      const rc = cellOf.get(id); if (!rc) continue; const [r, c] = rc, t = view[r][c], sp = sprites.get(id); if (!sp) continue;
      FX.burst(c + .79, r + .12, '#b9b4c6', { n: 7, radius: 16 });
      anim(sp, 500, (k, s, local) => {
        s.x = c; s.y = r;
        if (local < 200) { const o = idlePose(s); return [svgOf({ ...s.tile, stubborn: true }, o)]; }   // fortsatt sta et øyeblikk
        const u = (local - 200) / 300, sh = Math.sin(u * TAU * 2) * (1 - u) * smooth(u / .3);
        const o = idlePose(s), by0 = o.by || 0, e = smooth(u / .7);   // armene løses mykt ut av korset
        o.LH = lerpP([61, 57 + by0], o.LH || DEF_LH(by0), e); o.RH = lerpP([39, 59 + by0], o.RH || DEF_RH(by0), e);
        o.hx = (o.hx ?? 50) + sh * 3.2; o.lx = sh * 1.6; o.face = 'grumpy';
        return [svgOf(s.tile, o)];
      });
      t.stubborn = false; sp.tile = t;
    }
    A_().thud();
    await wait(240);
  }
  async function playWake(ev) {
    const few = ev.tileIds.length <= 2;
    for (const id of ev.tileIds) {
      const rc = cellOf.get(id); if (!rc) continue; const [r, c] = rc, t = view[r][c], sp = sprites.get(id); if (!sp) continue;
      t.sleep = false; sp.tile = t;
      if (few) { FX.bubble(c + .5, r + .08, 'Whoa!', 900); talk_(t, 'Whoa!'); }
      anim(sp, 440, (k, s, local) => {
        s.x = c; s.y = r - Math.sin(Math.PI * clamp01((local - 60) / 300)) * .2;
        const u = smooth(local / 140), dn = smooth((local - 300) / 140);
        const o = { by: lerp(10, 0, u), tilt: lerp(9, 0, u), face: local < 300 ? 'open' : 'smile', LH: lerpP([41, 83], [26, 36], u * (1 - dn)), RH: lerpP([59, 83], [74, 36], u * (1 - dn)),
          LF: lerpP([37, 95], [44, 95], u), RF: lerpP([63, 95], [56, 95], u), shadow: s.y > r - .02 };
        if (dn > 0) { o.LH = lerpP(o.LH, DEF_LH(0), dn); o.RH = lerpP(o.RH, DEF_RH(0), dn); }
        return [svgOf(s.tile, o, 0, 1, true)];
      });
    }
    A_().pop();
    await wait(260);
  }
  async function playCrate(ev) {
    for (const id of ev.tileIds) {
      const rc = cellOf.get(id); if (!rc) continue; const [r, c] = rc, t = view[r][c], sp = sprites.get(id); if (!sp) continue;
      t.crate = false; sp.tile = t;
      FX.burst(c + .5, r + .7, '#c98b4b', { shape: 'chip', n: 13, power: 1.1 });
      anim(sp, 460, (k, s, local) => {
        s.x = c; s.y = r - Math.sin(Math.PI * clamp01(local / 320)) * .2;
        const u = smooth(local / 120), dn = smooth((local - 320) / 140);
        const o = { face: 'happy', by: lerp(3, 0, u), LH: lerpP([31, 52], [28, 14], u * (1 - dn)), RH: lerpP([69, 52], [72, 14], u * (1 - dn)), straight: u > .6 && dn < .3, shadow: s.y > r - .02 };
        if (dn > 0) { o.LH = lerpP(o.LH, DEF_LH(0), dn); o.RH = lerpP(o.RH, DEF_RH(0), dn); }
        return [withOv(svgOf(s.tile, o, 0, 1, true), crateBreak(local))];
      });
    }
    A_().thud(); A_().stomp();
    await wait(300);
  }

  // kassen knuses: plankene sprekker fra hverandre, faller og blekner (i stedet for å forsvinne brått)
  function crateBreak(local) {
    const k = clamp01(local / 300); if (k >= 1) return '';
    const e = outQ(k), op = (1 - smooth((k - .25) / .75)).toFixed(3);
    const pl = (y, h, i) => {
      const dx = [-16, 14, -10][i] * e, dy = (-10 + i * 4) * e + 60 * k * k, rot = [-24, 20, -14][i] * e;
      if (hasSpr('fx.chip0')) return spr('fx.chip' + i, { x: 50 + dx, y: y + h / 2 + dy, s: 2.5 - i * .1, rot });
      return `<g transform="translate(${dx.toFixed(1)},${dy.toFixed(1)}) rotate(${rot.toFixed(1)} 50 ${y + h / 2})"><rect x="11" y="${y}" width="78" height="${h}" rx="2" fill="#8a5a2b"/><rect x="14" y="${y + 1.5}" width="72" height="${h - 3}" rx="1.6" fill="#c98b4b"/></g>`;
    };
    return `<g opacity="${op}">${pl(51, 15.6, 0)}${pl(67, 14.6, 1)}${pl(82, 15, 2)}</g>`;
  }

  // ── nye hendelser: paraply, vakt, maling, hjem, bank ──
  // en figur som skal bli stående, men har mistet spriten sin (f.eks. tatt med av en spesial): lages på nytt
  function liveSprite(t, r, c) {
    let sp = sprites.get(t.id);
    if (!sp) { sp = makeSprite(t); sp.x = c; sp.y = r; }
    if (sp.dying) { sp.dying = false; sp.anim = null; sp.op = 1; }
    sp.tile = t;
    return sp;
  }
  // paraplyen spretter: den flyr opp og snurrer av gårde, figuren skvetter og ser etter den
  async function playUmbrella(ev) {
    let n = 0;
    for (const id of ev.tileIds || []) {
      const rc = cellOf.get(id); if (!rc) continue; const [r, c] = rc, t = view[r][c]; if (!t) continue;
      const sp = liveSprite(t, r, c);
      t.umbrella = false; sp.tile = t;
      const art = umbrellaArt(t.color, t.id, 0, 0, true), sg = (t.id % 2) ? 1 : -1;
      FX.burst(c + .5, r + .05, COLS[t.color], { n: 7, radius: 20, power: .8 });
      n++;
      anim(sp, 640, (k, s, local) => {
        s.x = c; s.y = r - Math.sin(Math.PI * clamp01(local / 260)) * .08;
        const o = idlePose(s), by = o.by || 0, e = smooth(local / 320);
        o.RH = lerpP([67, 44 + by], o.RH || DEF_RH(by), e);
        o.ly = -1.8 * (1 - smooth((local - 420) / 200)); o.lx = sg * 1.2 * smooth(local / 300);
        if (local < 460) o.face = 'open';
        const q = clamp01(local / 600), op = 1 - smooth((q - .4) / .6);
        const ov = op > .02 ? `<g opacity="${op.toFixed(3)}" transform="translate(${(sg * 46 * outQ(q)).toFixed(1)},${(-70 * outQ(q)).toFixed(1)}) rotate(${(sg * 160 * q).toFixed(1)} 52 6)">${art}</g>` : '';
        return [withOv(svgOf(s.tile, o), ov)];
      });
    }
    if (n) A_().umbrella?.();
    await wait(n ? 240 : 0);
  }
  // vakta er sendt bort: honnør, så går den ut til nærmeste side og forsvinner
  async function playGuard(ev) {
    let n = 0;
    (ev.tileIds || []).forEach((id, j) => {
      const rc = cellOf.get(id); if (!rc) return; const [r, c] = rc, t = view[r][c]; if (!t || t.id !== id) return;
      view[r][c] = null;
      const sp = sprites.get(id); if (!sp) return;
      n++;
      const dir = c + .5 < N / 2 ? -1 : 1, dist = dir < 0 ? c + 1.1 : N - c + .1;
      const SAL = 460, WALK = 230 * dist, delay = j * 120;
      sp.dying = true;
      if (j < 2 && (ev.tileIds || []).length <= 2) later(DUR(delay + 60), () => { const line = ['Carry on!', 'Off duty!', 'As you were!'][id % 3]; FX.bubble(c + .5, r + .06, line, 1100); talk_(t, line); });
      anim(sp, SAL + WALK, (k, s, local) => {
        s.z = 260; s.y = r;
        if (local < SAL) {
          s.x = c;
          const u = local / SAL, e = envl(u, .25, .3);
          const o = { face: 'happy', blink: 0, RH: lerpP(DEF_RH(0), [61, 20], e), LH: [41, 72], straight: false, fr: e > .5 ? 'R' : null };
          return [svgOf(s.tile, o, 0, 1, true)];
        }
        const q = (local - SAL) / WALK;
        s.x = c + dir * dist * q;
        s.op = clamp01(dir < 0 ? (s.x + 1) / .8 : (N - s.x) / .8);
        return [svgOf(s.tile, walkPose(q * dist * Math.PI * 2.2), 1, dir), dir < 0 ? 'L' : 'R'];
      }, { delay, kill: true });
    });
    reindex();
    if (n) { A_().whistle?.(); try { navigator.vibrate && navigator.vibrate(10); } catch (e) {} }
    await wait(n ? 360 : 0);
  }
  // ruter som blir malt: kritt-pynt tegnes opp under figurene
  async function playPaint(ev) {
    const cells = ev.cells || [];
    cells.forEach(([r, c], i) => { if (!reduced && cells.length > 1) later(DUR(i * 35), () => addPaint(r, c, true), true); else addPaint(r, c, true); });
    if (cells.length) A_().chalk?.(cells.length);
    await wait(cells.length ? 60 : 0);
  }
  // reisende i nederste rad: vinker, går ut nederst på brettet og er hjemme
  async function playHome(ev) {
    let maxT = 0, n = 0;
    (ev.tileIds || []).forEach((id, j) => {
      const rc = cellOf.get(id) || (ev.cells && ev.cells[j]); if (!rc) return; const [r, c] = rc, t = view[r] && view[r][c];
      if (t && t.id === id) view[r][c] = null;
      const sp = sprites.get(id); if (!sp) return;
      n++;
      const WAVE = 560, WALK = 700, delay = j * 110, dist = N - r + .15;
      sp.dying = true;
      later(DUR(delay + 120), () => { FX.sparkle(c + .5, r + .2, ['#fff6c2', HONEY], 8, { power: .6 }); if (j < 3) FX.float(c + .5, r + .15, 'Home!'); });
      anim(sp, WAVE + WALK, (k, s, local) => {
        s.z = 270; s.x = c;
        if (local < WAVE) {
          s.y = r;
          const u = local / WAVE, e = envl(u, .22, .25), sw = Math.sin(local / 1000 * TAU * 3.4);
          const o = { face: 'happy', blink: 0, LH: lerpP(DEF_LH(0), [23 + sw * 4, 16], e), straight: false, ly: .6 };
          return [svgOf(s.tile, o)];
        }
        // går ned og ut av brettet, mot spilleren
        const q = (local - WAVE) / WALK, ph = q * TAU * 2.4;
        s.y = r + dist * smooth(q) * .3 + dist * q * .7;
        s.op = 1 - smooth((s.y - (N - 1) - .25) / .7);
        s.sc = 1 + .08 * q;
        return [svgOf(s.tile, { face: 'happy', LF: [44, 95 - Math.max(0, Math.sin(ph)) * 4.5], RF: [56, 95 - Math.max(0, -Math.sin(ph)) * 4.5], by: -Math.abs(Math.sin(ph)) * 1.4, LH: [34 + Math.sin(ph) * 3, 70], shadow: true })];
      }, { delay, kill: true });
      maxT = Math.max(maxT, delay + WAVE + WALK);
    });
    reindex();
    if (n) A_().home?.(n);
    await wait(n ? Math.max(0, maxT - 180) : 0);
  }
  // ubrukte skyv går i banken (i stedet for bonuspoeng)
  async function playBank(ev) {
    if (!(ev.n > 0)) return;
    const w = N / 2;
    FX.float(w, N * .5, `+${ev.n}<small>${ev.n === 1 ? 'slide' : 'slides'} banked${ev.total > ev.n ? ` · ${ev.total} in the bank` : ''}</small>`);
    FX.sparkle(w, N * .55, ['#8ff0b0', '#fff6c2'], 10 + 4 * ev.n, { power: .7 });
    A_().bank?.(ev.n);
    await wait(320);
  }

  // påfyll: én rute per steg. Gå inn fra siden, hopp opp nedenfra, skli ned i tau ovenfra.
  async function playFill(ev, prevIds, nextIds) {
    const byId = new Map(); for (const row of view) for (const t of row) if (t) byId.set(t.id, t);
    const items = [];
    for (const m of ev.moves) { const t = byId.get(m.tileId); if (t) items.push({ tile: t, from: m.from, to: m.to }); }
    for (const s of ev.spawns) items.push({ tile: { ...s.tile }, from: s.from, to: s.to, spawn: true });
    // ny view
    for (const it of items) if (!it.spawn && view[it.from[0]] && view[it.from[0]][it.from[1]] === it.tile) view[it.from[0]][it.from[1]] = null;
    for (const it of items) view[it.to[0]][it.to[1]] = it.tile;
    reindex();
    for (const it of items) {
      let sp = sprites.get(it.tile.id);
      if (!sp) { sp = makeSprite(it.tile); sp.x = it.from[1]; sp.y = it.from[0]; sp.newcomer = true; }
      sp.tile = it.tile; sp.dying = false;
      const wasMoving = prevIds.has(it.tile.id), willMove = nextIds.has(it.tile.id);
      const ease = wasMoving && willMove ? (k => k) : wasMoving ? easeEnd : willMove ? easeStart : smooth;
      const [r0, c0] = it.from, [r1, c1] = it.to, dx = c1 - c0, dy = r1 - r0;
      const walk0 = sp.walk || 0;
      const over = Math.abs(dx) + Math.abs(dy) > 1.01;       // over en tom rute: et lite hopp
      anim(sp, STEP_MS, (k, s) => {
        const e = ease(k);
        s.x = c0 + dx * e; s.y = r0 + dy * e; s.z = over ? 120 : 0; s.rot = 0; s.sc = 1; s.op = 1;
        if (dx) {
          s.walk = walk0 + e; s.rope = -1;
          if (over) s.y -= Math.sin(Math.PI * k) * .3;
          const ph = s.walk * Math.PI * 2;
          return [svgOf(s.tile, walkPose(ph), 1, dx), dx < 0 ? 'L' : 'R'];
        }
        if (dy < 0) {                    // hopper opp
          s.rope = -1;
          const hop = Math.sin(Math.PI * k);
          s.y -= hop * (over ? .3 : .16);
          const crouch = !wasMoving && k < .25 ? Math.sin(Math.PI * k / .25) * 2.6 : !willMove && k > .8 ? (k - .8) / .2 * 3 : 0;   // sats: ned og opp igjen, ingen rykk
          return [svgOf(s.tile, { LH: [31, 10], RH: [69, 10], straight: true, LF: [46, 95], RF: [54, 95], by: crouch - hop * 2, face: 'open', ly: -1.6, shadow: false })];
        }
        // sklir ned i tau
        s.rope = c0;
        return [svgOf(s.tile, ROPE_POSE)];
      }, { then: s => { if (!willMove) land(s, dx ? 'walk' : dy < 0 ? 'hop' : 'rope', r1, c1, !!s.newcomer); } });
    }
    await wait(STEP_MS);
  }
  // landing etter påfyll: hendene glir ned, liten fjæring i knærne (bein strake: bare kroppen synker)
  // nye figurer: skvis-og-strekk når de lander, og ser seg rundt i den nye plassen
  function land(sp, kind, r, c, newcomer, pw) {
    sp.walk = 0; sp.newcomer = false;
    const look = () => { if (newcomer && !reduced) life.start(sp.id, 'around', T + 60 + (sp.id % 5) * 40); };
    if (kind === 'walk') { look(); return; }          // snur seg forfra via paint()
    if (kind === 'rope' || pw) FX.puff(c + .5, r + .93, '#fff7ea', pw ? 2 : 1, { size: .3, power: .6, spread: 180 });
    const L0 = kind === 'rope' ? ROPE_POSE.LH : [31, 10], R0 = kind === 'rope' ? ROPE_POSE.RH : [69, 10];
    const sq = reduced ? 0 : (kind === 'hop' ? 1.25 : 1) * (pw || 1);
    anim(sp, 260, (k, s, local) => {
      s.x = c; s.y = r;
      const o = idlePose(s), by0 = o.by || 0, e = smooth(local / 200), b = Math.sin(Math.PI * clamp01(local / 200));
      o.LH = lerpP(L0, o.LH || DEF_LH(by0), e); o.RH = lerpP(R0, o.RH || DEF_RH(by0), e);
      o.by = by0 + b * 2.6; o.straight = e < .3;
      if (kind === 'rope') { o.ly = lerp(1.6, o.ly || 0, e); o.lx = lerp(.8, o.lx || 0, e); o.lean = lerp(ROPE_POSE.lean, o.lean || 0, e); o.LF = o.LF || lerpP(ROPE_POSE.LF, [43, 95], e); o.RF = o.RF || lerpP(ROPE_POSE.RF, [57, 95], e); }
      // skvis (bred og lav) og en liten strekk tilbake – rundt føttene
      const w = Math.sin(Math.PI * clamp01(local / 150)) - .35 * Math.sin(Math.PI * clamp01((local - 150) / 110));
      s.qx = 1 + .08 * w * sq; s.qy = 1 - .11 * w * sq;
      return [svgOf(s.tile, o)];
    }, { then: s => { s.qx = s.qy = 1; look(); } });
  }

  async function playRoundEnd(ev, ctx) {
    setSlow(false); setZoom(1); tempo = 1; hiTempo = 1; famTempo = 1;
    // én ting om gangen: kaskadetelleren går av scenen før «Perfect round!» og oppsummeringen
    if (cascEl.classList.contains('sb-on')) later(DUR(ev.perfect ? 0 : 260), () => cascEl.classList.remove('sb-on', 'sb-bump'), true);
    mood = null; matchA = null; poseDirty = true; setHeat(0);
    const w = N / 2;
    if (ev.perfect) {
      A_().cheer(12); cheerBoard(N / 2, N / 2);
      // myke lyskuler i lagfargene stiger opp over hele brettet, og et glimt-drys fra midten
      FX.motes(.2, N - .2, N - .2, COLS.slice(0, S ? S.C : 5), 46, { depth: 0 });
      FX.ring(w, w, '#ffd36e', N * .55, { life: .7, op: .6 }); FX.stars(w, N * .45, ['#ffd36e', '#fff6c2'], 12, { power: 1.1, size: .55 });
      FX.float(w, N * .36, `Perfect round!<small>+100</small>`);
      try { navigator.vibrate && navigator.vibrate([15, 40, 15]); } catch (e) {}
      await wait(320);
    }
    if (ev.unusedBonus) { FX.float(w, N * .5, `+${ev.unusedBonus}<small>unused slides</small>`); await wait(220); }
    if (ctx.quips !== false && ev.roundPoints > 0) quip(ctx);
    await wait(ev.perfect ? 380 : 160);
  }
  // en figur av fargen som ble mest reddet sier noe (snakkeboble)
  function quip(ctx) {
    let best = -1, bn = 0;
    for (const k in ctx.colorCount) if (ctx.colorCount[k] > bn) { bn = ctx.colorCount[k]; best = +k; }
    const cand = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = view[r][c]; if (t && !t.sleep && !t.crate && (best < 0 || t.color === best)) cand.push([r, c, t]); }
    if (!cand.length) return;
    cand.sort((a, b) => a[0] - b[0] || Math.abs(a[1] - (N - 1) / 2) - Math.abs(b[1] - (N - 1) / 2));
    const pick = cand[Math.min(cand.length - 1, (ctx.round || 0) % Math.min(3, cand.length))];
    const lines = QUIPS[pick[2].color] || QUIPS[0];
    const text = lines[((ctx.round || 0) + pick[2].id) % lines.length];
    FX.bubble(pick[1] + .5, pick[0] + .06, text, 1700);
    talk_(pick[2], text);
  }

  // finn ut om visningen passer med hendelsene (main kan ha kalt setState etter resolveRound)
  function viewMatches(events, v) {
    for (const ev of events) {
      if (ev.type === 'match') {
        for (const g of ev.groups) for (let i = 0; i < g.cells.length; i++) {
          const [r, c] = g.cells[i], t = v[r] && v[r][c];
          if (!t || t.id !== g.tileIds[i]) return false;
        }
        return true;
      }
    }
    return true;
  }

  async function playEvents(events, o = {}) {
    if (o.fx) fx = o.fx; if (o.audio) audio = o.audio;
    if (!S || !Array.isArray(events)) return;
    if (busy) await idlePromise;
    let release; idlePromise = new Promise(r => (release = r));
    cancelDrag(true);
    if (coach && coach.hint) setCoach(null);
    hushGags(4000);
    busy = true; boardEl.classList.add('sb-busy'); poke();
    endLucky();
    reduced = reducedMotion(); fx?.theme?.();
    try { pets.round(); } catch (e) {}
    if (!viewMatches(events, view) && prevView && viewMatches(events, prevView)) {
      view = copyGrid(prevView); reindex();
      const live = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = view[r][c]; if (!t) continue; live.add(t.id); let sp = sprites.get(t.id); if (!sp) sp = makeSprite(t); sp.tile = t; sp.anim = null; if (sp.ghost) { sp.ghost.el.remove(); sp.ghost = null; } sp.x = c; sp.y = r; }
      for (const sp of [...sprites.values()]) if (!live.has(sp.id)) killSprite(sp);
    }
    const ctx = { casc: 0, slow: false, colorCount: {}, round: S.round, quips: o.quips };
    playT0 = performance.now();
    const fills = [];
    events.forEach((e, i) => { if (e.type === 'fillStep') fills.push(i); });
    const idsOf = e => new Set([...(e.moves || []).map(m => m.tileId), ...(e.spawns || []).map(s => s.tile.id)]);
    let fillStarted = false;
    kick();
    try {
      for (let i = 0; i < events.length; i++) {
        if (skipping) break;
        const ev = events[i];
        ctx.nextType = events[i + 1] && events[i + 1].type;
        try { onEvent && onEvent(ev); } catch (e) { console.warn(e); }
        try { rootEl.dispatchEvent(new CustomEvent('board:event', { detail: ev })); } catch (e) {}
        switch (ev.type) {
          case 'cascade':
            if (ev.level > 1) await wait(110);          // la påfyllet sette seg (kort: kaskadene glir over i hverandre)
            ctx.casc = ev.level; fillStarted = false; ctx.actInStep = 0;
            if (ev.level >= 2) {          // kaskadeteller oppe i hjørnet: tallet spretter for hvert nytt ledd
              cascEl.innerHTML = `<small>Cascade</small><b>×${ev.level}</b>`;
              cascEl.classList.add('sb-on'); cascEl.classList.remove('sb-bump'); void cascEl.offsetWidth; cascEl.classList.add('sb-bump');
            }
            // litt sakte film i kaskade 3 (dramatikk); deretter tar tempoet seg gradvis opp
            ctx.slow = ev.level === 3;
            if (ev.level === 3 || ev.level === 5) { try { pets.react(ev.level >= 5 ? 2 : 1); } catch (e) {} A_().music?.duck?.(0.5, 1800); }
            if (ctx.slow) setSlow(true, 0.75);
            else if (ev.level >= 4 && slowOn) setSlow(false);
            tempo = ev.level >= 4 ? Math.min(TEMPO_MAX, 1 + TEMPO_STEP * (ev.level - 3)) : 1;
            fx?.setPace?.(Math.sqrt(Math.max(tempo, 1) * fastTempo * userTempo));   // partiklene følger tempoet et stykke på vei
            break;
          case 'match': await playMatch(ev, ctx); break;
          case 'remove': await playRemove(ev, ctx); break;
          case 'activate': await playActivate(ev, ctx); break;
          case 'combo': try { pets.react(1.5); } catch (e) {} await playCombo(ev, ctx); ctx.actInStep = (ctx.actInStep || 0) + 1; break;
          case 'finale': await playFinale(ev, ctx); break;
          case 'finaleStep': fillStarted = false; ctx.actInStep = 0; await wait(30); break;
          case 'finaleEnd': A_().parade(false); if (ev.points) { A_().cheer(12); cheerBoard(N / 2, N / 2); } await wait(300); break;
          case 'hammer': await playHammer(ev); break;
          case 'shuffle': await playShuffle(ev); break;
          case 'stubborn': await playStubborn(ev); break;
          case 'wake': await playWake(ev); break;
          case 'crate': await playCrate(ev); break;
          case 'umbrella': await playUmbrella(ev); break;
          case 'guard': await playGuard(ev); break;
          case 'paint': await playPaint(ev); break;
          case 'snow': await playSnow(ev); break;
          case 'splash': await playSplash(ev); break;
          case 'snowman': await playSnowman(ev); break;
          case 'home': await playHome(ev); break;
          case 'bank': await playBank(ev); break;
          case 'specialCreated': await playSpecialCreated(ev, ctx, events, i); break;
          case 'rare': await playRare(ev, ctx); break;
          case 'hop': await playHop(ev, ctx); break;
          case 'pip': await playPipTag(ev); break;
          case 'pipCaught': await playPipCaught(ev); break;
          case 'pipSwap': await playPipSwap(ev); break;
          case 'fillStep': {
            if (!fillStarted) {
              fillStarted = true;
              hiTempo = HI_TEMPO; famTempo = 1;            // spillerens eget treff er vist: resten går raskere
              if (mood) mood.t1 = T;
              matchA = null; poseDirty = true;
              if (ctx.slowSpecial && !ctx.slow) { setSlow(false); ctx.slowSpecial = false; }
              setZoom(1);
              await wait(60);
            }
            const prev = events[i - 1] && events[i - 1].type === 'fillStep' ? idsOf(events[i - 1]) : new Set();
            const next = events[i + 1] && events[i + 1].type === 'fillStep' ? idsOf(events[i + 1]) : new Set();
            await playFill(ev, prev, next);
            if (!(events[i + 1] && events[i + 1].type === 'fillStep')) { mood = null; }
            break;
          }
          case 'score': break;
          case 'roundEnd': await playRoundEnd(ev, ctx); break;
          default: break;
        }
      }
      await wait(120);
    } catch (e) {
      console.warn('board.playEvents', e);
    } finally {
      if (ctx.finale || skipping) A_().parade(false);
      skipping = false; userTempo = 1; hiTempo = 1; famTempo = 1;
      saveSeen();
      clearGlow(); setHeat(0); settle = null; hints.classList.remove('sb-hit');
      if (cascEl.classList.contains('sb-on')) setTimeout(() => cascEl.classList.remove('sb-on', 'sb-bump'), 250);
      setSlow(false); setZoom(1); tempo = 1; playT0 = 0;
      mood = null; matchA = null;
      fx?.setPace?.(1);
      busy = false; boardEl.classList.remove('sb-busy');
      // synk med motorens tilstand (skal allerede være lik)
      const st = pendingState || S; pendingState = null;
      resync(st);
      syncExtras();
      if (stage.classList.contains('sb-dip')) { void getComputedStyle(stage).opacity; stage.classList.remove('sb-dip'); }
      release();
    }
  }
  let idlePromise = Promise.resolve();
  function resync(state) {
    S = state;
    const nv = copyGrid(state.grid);
    let same = true;
    for (let r = 0; r < N && same; r++) for (let c = 0; c < N; c++) {
      const a = view[r] && view[r][c], b = nv[r][c];
      if ((a && a.id) !== (b && b.id) || (a && b && (a.kind !== b.kind || !!a.sleep !== !!b.sleep || !!a.crate !== !!b.crate || !!a.stubborn !== !!b.stubborn || a.color !== b.color ||
        !!a.umbrella !== !!b.umbrella || !!a.guard !== !!b.guard || !!a.home !== !!b.home || (a.snowman | 0) !== (b.snowman | 0) || !!a.pip !== !!b.pip || (a.pipHits | 0) !== (b.pipHits | 0)))) { same = false; break; }
      if (b && (!sprites.get(b.id) || sprites.get(b.id).dying)) { same = false; break; }
    }
    if (!same) { setState(state, { force: true }); return; }
    view = nv; reindex();
    for (const row of view) for (const t of row) if (t) { const sp = sprites.get(t.id); if (sp) sp.tile = t; }
    for (const sp of [...sprites.values()]) if (!cellOf.has(sp.id) && !sp.anim) killSprite(sp);
    buildBg();
    syncPaint(); syncSnow(); syncFew();
    updateHints();
  }

  // ─────────── opplæring: hånd som viser skyvet, spøkelseslinje og banner ───────────
  // coach({text, axis, idx, steps}) – hånda trykker på linja, drar den (en gjennomsiktig kopi av linja følger fingeren,
  //   den ekte linja dempes), holder mens treffet lyser, slipper, forsvinner, pause, igjen.
  // coach({text, target: element}) – hånda trykker på en knapp (Ferdig) utenfor brettet.  coach({text}) – bare tekst.
  // coach(null) – av. Hånda viker straks spilleren tar i brettet, og kommer tilbake litt etter at hun har sluppet.
  const HAND_SVG = `<svg viewBox="0 0 64 84" aria-hidden="true"><defs><linearGradient id="sb-hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#f1e6d8"/></linearGradient></defs><g stroke="#2a1d2e" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"><path fill="url(#sb-hg)" d="M17 47V11a6 6 0 0 1 12 0V35c.5-5.5 11-5.5 11.5.5c.8-5 10.5-4.5 10.8 1.6c1-4.2 9.2-3.4 9.2 2.4V54c0 11-7 19-18 19h-6c-7.5 0-11.5-3.5-14.5-8.5L4.5 52c-2.2-4.2 2.4-8.4 6.4-5.4Z"/><path fill="none" d="M29 35v8M40.5 36v7.5M51.3 37.5v7"/><path fill="#f4a72c" d="M20 72h30l1.5 9h-33z"/></g></svg>`;
  const HOT = [23 / 64, 8 / 84];                 // fingertuppen (andel av håndas bredde/høyde)
  let coach = null, handEl = null, noteTimer = 0, noteText = '';
  let dropEnd = 0;                               // dropIn: hånda venter til figurene har landet
  function makeHand(fixed) {
    if (handEl && handEl.classList.contains('sb-fixed') === fixed) return handEl;
    if (handEl) handEl.remove();
    handEl = document.createElement('div'); handEl.className = 'sb-hand' + (fixed ? ' sb-fixed' : '');
    handEl.innerHTML = (hasSpr('look.hand') ? `<svg viewBox="0 0 64 84" aria-hidden="true">${spr('look.hand')}</svg>` : HAND_SVG) + '<i></i>';   // pass9 LOOK: the rendered glove
    (fixed ? document.body : wrap).appendChild(handEl);
    handEl._r = handEl.lastChild; handEl._tf = ''; handEl._op = null;
    return handEl;
  }
  function dropHand() { if (handEl) { handEl.remove(); handEl = null; } }
  // håndas fingertupp i px (x,y), trykk 0..1, synlighet 0..1, helning i grader, krusning 0..1 (−1 = ingen)
  // Opptak: opplærings-/hinthånda og spøkelseslinja er helt bestemt av tiden i runden – én runde tas opp som
  // Web Animations (ingen stilskriving per bilde). css() skriver ellers rett i stilen.
  let rec = null;
  function css(el, prop, v) {
    if (!rec) { el.style[prop] = v; return; }
    let e = rec.get(el); if (!e) { e = { cur: {}, kf: [], first: rec.n }; rec.set(el, e); }
    e.cur[prop] = v;
  }
  function placeHand(x, y, size, press, vis, tilt, ripple, flip = false) {
    const h = handEl; if (!h) return;
    const w = size * 64 / 84;
    if (h._w !== size) { h._w = size; h.style.width = w.toFixed(1) + 'px'; h.style.height = size.toFixed(1) + 'px'; h.style.transformOrigin = `${(HOT[0] * 100).toFixed(1)}% ${(HOT[1] * 100).toFixed(1)}%`; }
    const sc = 1 - .13 * press;
    const tf = `translate(${(x - w * HOT[0]).toFixed(1)}px,${(y - size * HOT[1]).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg) scale(${sc.toFixed(3)},${(flip ? -sc : sc).toFixed(3)})`;
    if (tf !== h._tf || rec) { h._tf = tf; css(h, 'transform', tf); }
    const op = vis >= .999 ? '' : vis.toFixed(3);
    if (op !== h._op || rec) { h._op = op; css(h, 'opacity', op === '' ? '1' : op); }
    // skygge: løftet hånd kaster en mykere, lengre skygge enn en som trykker (fast under opptak)
    const sh = `drop-shadow(0 0 2px #fff) drop-shadow(${(3 - 2 * press).toFixed(1)}px ${((flip ? -1 : 1) * (7 - 5 * press)).toFixed(1)}px ${(6 - 3 * press).toFixed(1)}px #000a)`;
    if (sh !== h._sh && !rec) { h._sh = sh; h.firstChild.style.filter = sh; }
    const r = h._r, rs = size * .5;
    if (ripple >= 0 && ripple < 1) {
      const e = 1 - Math.pow(1 - ripple, 3), d = rs * (.3 + .9 * e);
      css(r, 'transform', `translate(${(w * HOT[0] - d / 2).toFixed(1)}px,${(size * HOT[1] - d / 2).toFixed(1)}px) scale(${(d / 100).toFixed(4)})`);
      css(r, 'opacity', ((1 - ripple) * .9 * vis).toFixed(3));
    } else if (rec || r.style.opacity !== '0') css(r, 'opacity', '0');
  }
  function setBanner(text) {
    const t = noteText || text || '';
    if (t) {
      if (banner._t !== t) { banner._t = t; banner.innerHTML = escapeHtml(t).replace(/\*([^*]+)\*/g, '<b>$1</b>'); }
      if (!banner.classList.contains('sb-on')) { void getComputedStyle(banner).opacity; banner.classList.add('sb-on'); }
    } else banner.classList.remove('sb-on');
  }
  // kort beskjed i banneret (reserve når ui.hint mangler); ms = 0: til den tas bort med note(null)
  function note(text, ms = 3200) {
    clearTimeout(noteTimer);
    noteText = text || '';
    setBanner(coach && coach.text);
    if (text && ms > 0) noteTimer = setTimeout(() => { noteText = ''; setBanner(coach && coach.text); }, ms);
  }
  function bannerSide(pos) { banner.classList.toggle('sb-top', pos !== 'bottom'); banner.classList.toggle('sb-bot', pos === 'bottom'); }
  function clearGhost() {
    if (!coach) return;
    stopCoachAnims();
    coachL.textContent = '';
    if (coach.dimmed) { for (const sp of coach.dimmed) { sp.dim = 1; } coach.dimmed = null; }
    coach.g = null;
  }
  function setCoach(spec) {
    if (coach) { clearGhost(); }
    stopCoachAnims();
    coach = null;
    if (!spec) { dropHand(); setBanner(''); return; }
    coach = { ...spec, t: 0, gate: 0, vis: 0, wait: 300, g: null, dimmed: null };
    if (spec.axis) {
      // banner på den siden av brettet som hånda ikke bruker
      const mid = spec.axis === 'row' ? spec.idx : (N - 1) / 2;
      bannerSide(spec.pos || (mid < N / 2 ? 'bottom' : 'top'));
      makeHand(false);
    } else if (spec.target) { bannerSide(spec.pos || 'top'); makeHand(true); }
    else { bannerSide(spec.pos || 'top'); dropHand(); }
    setBanner(spec.text);
    poke();
  }
  // spøkelseslinja: øyeblikksbilder av figurene i linja (bare lagene som vises nå), to kopier for wrap
  function buildGhost() {
    const c = coach, row = c.axis === 'row';
    if (!S || !(c.idx >= 0 && c.idx < N)) return null;
    const line = Array.from({ length: N }, (_, i) => (row ? view[c.idx][i] : view[i][c.idx]));
    const pc = v => (v / N * 100).toFixed(4) + '%';
    const band = document.createElement('div'); band.className = 'sb-cband';
    band.style.width = row ? '100%' : pc(1); band.style.height = row ? pc(1) : '100%';
    band.style.transform = row ? `translateY(${c.idx * 100}%)` : `translateX(${c.idx * 100}%)`;
    // retningspiler langs linja (samme vei som skyvet), svake, så hånda og figurene fortsatt synes
    {
      const L = N * 100, dir = Math.sign(c.steps || 1), n = Math.max(2, N - 1);
      let a = '';
      for (let i = 0; i < n; i++) {
        const u = (i + 1) / (n + 1) * L, k = dir;
        a += `<path d="M${u - 9 * k},-13L${u + 5 * k},0L${u - 9 * k},13" />`;
      }
      band.innerHTML = `<svg viewBox="${row ? `0 -50 ${L} 100` : `-50 0 100 ${L}`}" preserveAspectRatio="none" aria-hidden="true"><g ${row ? '' : 'transform="rotate(90) scale(1,-1)"'} fill="none" stroke="#fff6d8" stroke-opacity=".55" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${a}</g></svg>`;
    }
    const halo = document.createElement('div'); halo.className = 'sb-chalo';
    try {
      const pv = shiftPreview(S, c.axis, c.idx, c.steps), A = analysisOf(pv.grid);
      halo.innerHTML = haloHtml(A.halos, N);
    } catch (e) {}
    const ghost = document.createElement('div'); ghost.className = 'sb-cghost';
    const door = row ? S.doors?.rows?.has(c.idx) : S.doors?.cols?.has(c.idx);
    const dimmed = [];
    // linje med tomme ruter: hver kopi plasseres for seg langs ringen (hopper over hullene)
    const ring = ringOf(c.axis, c.idx), useRing = !door && ring.length < N, items = [];
    if (useRing) maskLine(band, c.axis, c.idx);
    line.forEach((t, i) => {
      if (!t) return;
      const sp = sprites.get(t.id); if (!sp) return;
      dimmed.push(sp);
      const ri = ring.indexOf(i);
      for (const k of door ? [0] : useRing ? [0, -N] : [-N, 0, N]) {
        const el = sp.el.cloneNode(true);
        for (const x of el.querySelectorAll('.sb-lsvg')) x.remove();
        // en klonet canvas er tom: samme tegninger males i kopien
        for (const [k2, q] of [['loEl', '.sb-lo'], ['hiEl', '.sb-hi'], ['ovEl', '.sb-ov'], ['prEl', '.sb-pr']]) { const L0 = sp[k2], cv = L0 && el.querySelector('canvas' + q); if (cv && L0.str) TC.show(TC.makeLayer(cv, L0.base), L0.str, tileW(), layerDpr()); }
        el.style.opacity = ''; el.style.zIndex = '';
        const x = row ? i + k : c.idx, y = row ? c.idx : i + k;
        el.style.transform = `translate(${x * 100}%,${y * 100}%)`;
        el.classList.remove('sb-br', 'sb-deep', 'sb-dr', 'sb-bl');
        ghost.appendChild(el);
        if (useRing) items.push({ el, ri, k, tf: '' });
      }
    });
    coachL.append(band, halo, ghost);
    c.dimmed = dimmed;
    return { band, halo, ghost, row, last: {}, ring: useRing ? ring : null, items };
  }
  const outCubic = k => 1 - Math.pow(1 - clamp01(k), 3);
  const inOutCubic = k => (k = clamp01(k), k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const setOp = (el, key, v, g) => { const s2 = v.toFixed(3); if (g.last[key] !== s2 || rec) { g.last[key] = s2; css(el, 'opacity', s2); } };
  function coachFrame(dt) {
    const c = coach; if (!c) return;
    if (!c.axis && !c.target) return;
    // vike: spilleren tar i brettet, runden spilles, hammeren velger …
    const blocked = !!(busy || drag || picking || !inputOn || !S || T < dropEnd);
    if (blocked && c.anims) { stopCoachAnims(); if (c.axis && c.g) { c.recOff = true; coachLine(c); c.recOff = false; } }
    if (blocked) { c.gate = 1; c.wait = 1100; }
    const fadeOut = c.gate === 1;
    if (fadeOut) {
      c.vis = Math.max(0, c.vis - dt / 180);
      if (c.vis <= 0) { if (c.g) clearGhost(); if (handEl) placeHand(-999, -999, 60, 0, 0, 0, -1); if (!blocked) { c.gate = 0; c.t = 0; } }
      else if (c.g) applyGhost(c, c.lastPose || { off: 0, gh: 0, dim: 0, halo: 0, band: 0 }, c.vis);
      if (handEl && c.vis > 0 && c.lastHand) { const h = c.lastHand; placeHand(h[0], h[1], h[2], h[3], h[4] * c.vis, h[5], -1); }
      return;
    }
    if (c.wait > 0) { c.wait -= dt; return; }
    c.vis = 1;
    c.t += dt;
    if (c.target) return coachTarget(c);
    coachLine(c);
  }
  function applyGhost(c, P, vis) {
    const g = c.g; if (!g) return;
    const k = P.off;
    if (g.ring) {
      const M = g.ring.length;
      for (const it of g.items) {
        const { p, lift } = ringPhys(g.ring, mod(it.ri + k, M)), q = p + it.k;
        const x = g.row ? q : c.idx, y = g.row ? c.idx - lift : q;
        const tf = `translate(${(x * 100).toFixed(2)}%,${(y * 100).toFixed(2)}%)`;
        if (it.tf !== tf || rec) { it.tf = tf; css(it.el, 'transform', tf); }
      }
    } else {
      const tf = g.row ? `translateX(${(k / N * 100).toFixed(3)}%)` : `translateY(${(k / N * 100).toFixed(3)}%)`;
      if (g.last.tf !== tf || rec) { g.last.tf = tf; css(g.ghost, 'transform', tf); }
    }
    setOp(g.ghost, 'g', P.gh * .85 * vis, g); setOp(g.halo, 'h', P.halo * vis, g); setOp(g.band, 'b', P.band * .9 * vis, g);
    const dim = 1 - .62 * P.dim * vis;
    if (c.dimmed) for (const sp of c.dimmed) { if (rec) css(sp.el, 'opacity', dim.toFixed(3)); else sp.dim = dim; }
  }
  function coachLine(c) {
    // opptaket spilles av (Web Animations): ingenting å gjøre før runden er over – ingen måling, ingen skriving
    if (c.anims && !reduced) {
      if (c.t < (c.t7 || 0)) return;
      // gjentakelse på samme brett: samme opptak spilles uendelig (lang hvil) – tas ikke opp på nytt hver runde
      if (c.loopRec) return;
    }
    const W = boardW(), cs = W / N, row = c.axis === 'row', s = c.steps || 1;
    // startruta: midt i linja (blant rutene som ikke er tomme), så både start og slutt er inne på brettet
    const ring = c.ring || (c.ring = ringOf(c.axis, c.idx)), M = ring.length || N;
    const lo = Math.max(0, -s), hi = Math.min(M - 1, M - 1 - s), i0 = clamp(Math.round((M - 1 - s) / 2), lo, hi);
    const at = u => (ring.length ? ringPhys(ring, u).p : u), p0 = at(i0);
    // etter to runder: lengre hvil mellom visningene (hånda borte = ingen DOM-endringer; rolig tomgang)
    const AP = 420, PR = 220, MV = 620 + 260 * Math.abs(s), HD = 700, LF = 240, LV = 460, RS = (c.loops | 0) >= 2 ? 3800 : 1000;
    const t1 = AP, t2 = t1 + PR, t3 = t2 + MV, t4 = t3 + HD, t5 = t4 + LF, t6 = t5 + LV, t7 = t6 + RS;
    if (reduced) {
      // ingen bevegelse: hånda står ved starten, spøkelseslinja ligger der den havner, treffet lyser
      if (!c.g) c.g = buildGhost();
      applyGhost(c, { off: s, gh: 1, dim: 1, halo: 1, band: 1 }, 1);
      const x = (row ? p0 + .5 : c.idx + .5) * cs, y = (row ? c.idx + .5 : p0 + .5) * cs;
      placeHand(x + cs * .1, y + cs * .12, Math.max(64, cs * 1.3), 0, 1, 0, -1);
      return;
    }
    let t = c.t;
    if (t >= t7) { t = c.t = t % t7; c.loops = (c.loops | 0) + 1; stopCoachAnims(); if (c.g) clearGhost(); }
    if (c.anims) return;                                      // runden spilles av som Web Animations
    if (!c.recOff && !rec && handEl && handEl.animate && t < 60) { recordCoach(c, t7); if (c.anims) return; }
    if (!c.g && t < t5) c.g = buildGhost();
    const off = t < t2 ? 0 : t < t3 ? s * inOutCubic((t - t2) / MV) : s;
    // trykk: ned på 160 ms, opp igjen når fingeren slipper
    const press = t < t1 ? 0 : t < t4 ? outCubic((t - t1) / 160) : t < t5 ? 1 - outCubic((t - t4) / LF) : 0;
    const P = {
      off,
      gh: t < t1 ? 0 : t < t4 ? smooth((t - t1) / 200) : t < t5 ? 1 - smooth((t - t4) / 300) : 0,
      dim: t < t1 ? 0 : t < t4 ? smooth((t - t1) / 260) : t < t6 ? 1 - smooth((t - t4) / 380) : 0,
      halo: t < t3 ? 0 : t < t4 ? smooth((t - t3) / 300) : t < t5 + 200 ? 1 - smooth((t - t4) / 440) : 0,
      band: t < t1 ? smooth(t / AP) * .6 : t < t4 ? .6 + .4 * smooth((t - t1) / 200) : 1 - smooth((t - t4) / 420),
    };
    c.lastPose = P;
    if (c.g) applyGhost(c, P, 1);
    // hånda: glir inn fra nede til høyre, trykker, drar, løfter og glir bort
    const pf = at(i0 + off), ax = (row ? pf + .5 : c.idx + .5), ay = (row ? c.idx + .5 : pf + .5);
    let hx = ax, hy = ay, vis = 1;
    if (t < t1) { const e = outCubic(t / AP); hx += .45 * (1 - e); hy += .6 * (1 - e); vis = smooth(t / (AP * .8)); }
    else if (t >= t5) { const e = smooth((t - t5) / LV); hx += .3 * e; hy += .5 * e; vis = 1 - e; }
    if (t >= t6) vis = 0;
    // under dra: hånda heller litt mot retningen og «henger» en anelse etter
    const mv = t >= t2 && t < t3 ? Math.sin(Math.PI * (t - t2) / MV) : 0;
    const tilt = (row ? Math.sign(s) * 7 : Math.sign(s) * -4) * mv;
    const rip = t >= t1 + 40 && t < t1 + 520 ? (t - t1 - 40) / 480 : -1;
    const size = Math.max(64, cs * 1.3);
    c.lastHand = [hx * cs, hy * cs, size, press, vis, tilt];
    placeHand(hx * cs, hy * cs, size, press, vis, tilt, rip);
  }
  // ta opp én runde (0..t7) og spill den av med Web Animations fra c.t
  function recordCoach(c, t7) {
    const t0 = c.t, STEP = 1000 / 30;
    rec = new Map(); rec.n = 0;
    const n = Math.ceil(t7 / STEP);
    try {
      for (let i = 0; i <= n; i++) {
        rec.n = i; c.t = Math.min(t7 - .01, i * STEP);
        coachLine(c);
        for (const e of rec.values()) e.kf.push({ ...e.cur, offset: Math.min(1, i * STEP / t7) });
      }
    } catch (e) { console.warn(e); rec = null; c.recOff = true; c.t = t0; return; }
    const R = rec; rec = null; c.t = t0;
    // fra tredje visning (lang hvil) gjentas opptaket uendelig: brettet trenger ingen bilder for hånda
    const loop = (c.loops | 0) >= 2;
    const anims = [];
    for (const [el, e] of R) {
      // egenskaper som først settes senere i runden: verdien deres fra starten (bakover)
      const kf = e.kf;
      for (const k of Object.keys(e.cur)) { let v = null; for (const f of kf) if (f[k] != null) { v = f[k]; break; } for (const f of kf) if (f[k] == null) f[k] = v; }
      kf[kf.length - 1].offset = 1;
      try { const a = el.animate(kf, { duration: t7, fill: 'both', iterations: loop ? Infinity : 1 }); a.currentTime = t0; if (paused) a.pause(); anims.push(a); } catch (err) { console.warn(err); }
    }
    if (c.dimmed) for (const sp of c.dimmed) sp.dim = 1;
    // hånda/krusningen har fått sine verdier fra animasjonen: glem de skrevne verdiene (neste skriving tas med)
    if (handEl) { handEl._tf = handEl._op = null; }
    if (c.g) { c.g.last = {}; for (const it of c.g.items) it.tf = ''; }
    c.anims = anims; c.t7 = t7; c.loopRec = loop && anims.length > 0;
  }
  function stopCoachAnims() {
    const c = coach; if (!c || !c.anims) return;
    for (const a of c.anims) { try { a.cancel(); } catch (e) {} }
    c.anims = null; c.loopRec = false;
    if (c.t7 && c.t >= c.t7) c.t %= c.t7;
  }
  function coachTarget(c) {
    const el = c.target;
    if (!el || !el.isConnected) { placeHand(-999, -999, 60, 0, 0, 0, -1); return; }
    // målet måles sjelden (ingen tvungen layout hvert bilde)
    if (!c.rect || c.t - (c.rectT || 0) > 400 || c.t < c.rectT) { const r = el.getBoundingClientRect(); c.rect = r; c.rectT = c.t; }
    const r = c.rect, size = clamp(r.height * 1.25, 52, 76);
    // ikke plass under knappen (nederst på skjermen): hånda kommer ovenfra og peker ned
    const flip = r.bottom + size * .75 > (window.innerHeight || 800) - 2, sg = flip ? -1 : 1;
    const x0 = r.left + r.width * .8, y0 = r.top + r.height * (flip ? .4 : .62);
    if (reduced) { placeHand(x0, y0, size, 0, 1, 0, -1, flip); return; }
    const AP = 420, PER = 1500;
    const t = c.t;
    let vis = 1, dx = 0, dy = 0, press = 0, rip = -1;
    if (t < AP) { const e = outCubic(t / AP); dx = 18 * (1 - e); dy = 26 * sg * (1 - e); vis = smooth(t / (AP * .8)); }
    else {
      const u = (t - AP) % PER;
      // to små trykk, så en pause (som en finger som viser «her!»)
      const tap = (a) => (u >= a && u < a + 340 ? Math.sin(Math.PI * (u - a) / 340) : 0);
      press = Math.max(tap(120), tap(560));
      dy = -3 * press * sg;
      if (u >= 180 && u < 700) rip = (u - 180) / 520;
    }
    placeHand(x0 + dx, y0 + dy, size, press, vis, 0, rip, flip);
  }
  // pass 9: en figurpakke er lastet (hette, tilbehør): tegn figurene på nytt med de rendrede delene
  // brettets egne bilder: hentes med en gang; kommer de etter at brettet er tegnet, bygges gulv, ramme, kritt og snø om
  const restage = () => {
    if (destroyed || !S || !N) return;
    for (const el of paintEls.values()) el.remove(); paintEls.clear();
    for (const v of snowEls.values()) v.el && v.el.remove(); snowEls.clear();
    holeKey = '-'; rimKey = ''; frmKey = '-';
    buildBg(); buildHoles(); syncPaint(); syncSnow(); lockOv.dataset.k = ''; fcKey = '';
  };
  const offStage = onPacks(n => { if (n === 'stageo' || STG.RIMS.includes(n)) restage(); });
  const offTheme = STG.onTheme(() => { if (objs3d()) { syncFrame(); paintFloor(); } });
  STG.loadStage();
  const offFigPacks = onPacks(n => { if (/^(fx|rig|rare|outfit|wear.*|h(bear|bunny|cat|frog|dino|unicorn))$/.test(n)) { redrawAll(); kick(); } });
  // ─────────── offentlig API ───────────
  const api = {
    el: wrap,
    setState,
    setLook(l) { baseLook = l || { hood: 'bear' }; applyLook(); redrawAll(); kick(); },
    // vinterpynt (level.winter): luer/øreklokker på figurene og lett snøfall i bakgrunnen
    setWinter(on) { on = !!on; if (on === winter) return; winter = on; amb.classList.toggle('sb-winter', on); applyLook(); redrawAll(); buildHoles(); syncFrame(); kick(); },
    // innstillingen «Fast playback»: all avspilling ×1,6
    setFast(on) { fastTempo = on ? 1.6 : 1; },
    setInputEnabled(b) { inputOn = !!b; boardEl.classList.toggle('sb-off', !inputOn); if (!inputOn && drag && !drag.snap) cancelDragSoft(); },
    playEvents,
    focusCell(r, c) { focusCell(r, c); },
    keyShift(axis, idx, dir) { return keyShift(axis, idx, dir); },
    describeCell: cellDesc,
    // kapittelets superkombo: {a, b} (spesialtyper) eller null – et svakt felles glimt når de to er innen rekkevidde
    setWanted(w) { wanted = w && w.a && w.b ? { a: w.a, b: w.b } : null; wantKey = '-'; syncWanted(); },
    attach(o = {}) { if (o.fx) fx = o.fx; if (o.audio) audio = o.audio; if (typeof o.onInspect === 'function') onInspect = o.onInspect; if (typeof o.talkGate === 'function') talkGate = o.talkGate; if (typeof o.onTalk === 'function') opts.onTalk = o.onTalk; },
    undo() {
      if (!S || busy) return false;
      if (!engineUndo(S)) return false;
      setState(S, { animate: true });
      try { onChange && onChange(S); } catch (e) { console.warn(e); }
      return true;
    },
    // «Banen er vunnet»-øyeblikket på brettet (før Festparaden / resultatet): alle jubler, et gyllent lys og en tekst
    async winMoment(text = 'Goals complete!') {
      if (!S || destroyed) return;
      if (busy) await idlePromise;
      kick();
      cascEl.classList.remove('sb-on', 'sb-bump');
      cheerBoard(N / 2, N / 2);
      FX.rays(N / 2, N / 2, '#fff6c2', { power: 1.2 });
      FX.ring(N / 2, N / 2, '#ffd36e', N * .6, { life: .75, op: .55, thin: 1 });
      FX.stars(N / 2, N * .52, ['#ffd36e', '#ffe9a0', '#ff8fb3', '#7fd4ff'], 16, { power: 1.35, size: .62, life: 1.1 });
      // to fontener av stjerner fra hjørnene, så noter og hjerter som stiger mellom de jublende figurene
      for (let i = 0; i < 3; i++) later(DUR(120 + i * 190), () => { for (const s of [-1, 1]) FX.stars(s < 0 ? .2 : N - .2, N - .3, [COLS[(i * 2 + (s > 0)) % 5], '#ffd36e'], 6, { angle: -s * 24, spread: 30, power: 2.3, size: .58, g: 640, life: 1.15, stagger: .16 }); });
      later(DUR(300), () => { FX.rise('heart', N * .3, N * .7, 3, { dx: 60 }); FX.rise('note', N * .7, N * .7, 3, { dx: 60 }); });
      A_().cheer(12); A_().star?.(3);
      const el = document.createElement('div'); el.className = 'sb-win'; el.innerHTML = `<b>${escapeHtml(text)}</b>`;
      boardEl.appendChild(el);
      try { navigator.vibrate && navigator.vibrate([15, 50, 25]); } catch (e) {}
      say(text);
      await wait(reduced ? 700 : 1150);
      el.remove();
    },
    // banestart: figurene faller inn ovenfra – nederste rad først, ~34 ms mellom radene – og lander med en liten fjæring
    // (i stedet for at brettet «vokser» fram). Redusert bevegelse: ingenting.
    dropIn(o = {}) {
      if (!S || reduced || busy || destroyed) return 0;
      const d0 = o.delay ?? 140;
      let end = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const t = view[r] && view[r][c]; if (!t) continue;
        const sp = sprites.get(t.id); if (!sp || sp.dying) continue;
        const h = r + 1.3, dl = d0 + (N - 1 - r) * 34 + ((c * 7 + r * 3) % 5) * 9, dur = 250 + h * 30;
        end = Math.max(end, dl + dur);
        sp.x = c; sp.y = r - h;
        anim(sp, dur, (k, s2) => {
          const e = k * k;                                    // tyngdekraft: fortere og fortere ned
          s2.x = c; s2.y = r - h * (1 - e); s2.qx = 1 - .07 * k; s2.qy = 1 + .11 * k;     // strekkes i fallet, skvises når den lander
          const p = idlePose(s2); handTo(p, 'LH', [28, 14], 1); handTo(p, 'RH', [72, 14], 1); p.face = 'wee'; p.straight = true;
          return [svgOf(s2.tile, p)];
        }, { delay: dl, then: s2 => { if (!busy && !(drag && drag.lineIds && drag.lineIds.has(s2.id))) land(s2, 'hop', r, c, false, r === N - 1 || (r + c) % 3 === 0 ? 1.35 : 1.3); } });
      }
      dropEnd = T + DUR(end);
      kick();
      return DUR(end);
    },
    cellOfId(id) { const rc = cellOf.get(id); return rc ? [rc[0], rc[1]] : null; },
    // bursdagsfigur ({id, name}) eller null
    setBirthday(b) {
      const old = bday && sprites.get(bday.id);
      bday = b && b.id != null ? { id: b.id, name: String(b.name || 'Friend'), done: false } : null; bdayBase = null;
      // tegn de to figurene på nytt med en gang (samme pose)
      for (const sp of [old, bday && sprites.get(bday.id)]) if (sp) {
        sp.key = '';
        if (!sp.anim && !sp.dying && cellOf.has(sp.id)) { try { paint(sp, svgOf(sp.tile, sp.dp && !sp.dps ? sp.dp : idlePose(sp)), 'F'); } catch (e) { console.warn(e); } }
      }
      poseDirty = true; kick();
    },
    get birthday() { return bday ? { ...bday } : null; },
    // venn som kommer tilbake: {name, times?, rosterId?, tileId?, color?} – uten tileId velger brettet en vanlig figur i
    // fargen (helst midt på brettet). null: av. -> tileId som fikk navneskiltet, eller null
    setFriend(f) {
      const old = friend && sprites.get(friend.id);
      friend = null;
      if (f && f.name && S) {
        let id = f.tileId != null && cellOf.has(f.tileId) ? f.tileId : null;
        if (id == null) {
          let best = null, bd2 = 1e9;
          for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
            const t = view[r] && view[r][c];
            if (!t || t.sleep || t.crate || t.stubborn || t.guard || t.snowman || t.home || t.umbrella || t.rare || (t.kind && t.kind !== 'normal') || (bday && t.id === bday.id)) continue;
            if (f.color != null && t.color !== f.color) continue;
            const d = (r - (N - 1) / 2) ** 2 + (c - (N - 1) / 2) ** 2 + (r === 0 ? 4 : 0);
            if (d < bd2) { bd2 = d; best = t.id; }
          }
          id = best;
        }
        if (id != null) friend = { id, name: String(f.name).slice(0, 18), times: f.times | 0, rosterId: f.rosterId ?? f.id ?? null, done: false };
      }
      for (const sp of [old, friend && sprites.get(friend.id)]) if (sp) {
        sp.key = '';
        if (!sp.anim && !sp.dying && cellOf.has(sp.id)) { try { paint(sp, svgOf(sp.tile, sp.dp && !sp.dps ? sp.dp : idlePose(sp)), 'F'); } catch (e) { console.warn(e); } }
      }
      poseDirty = true; kick();
      return friend ? friend.id : null;
    },
    get friend() { return friend ? { ...friend } : null; },
    pets: { debug: (cmd, arg) => pets.debug(cmd, arg) },
    cellCenter(r, c) { const [x, y] = fxPt(c + .5, r + .5); return { x, y }; },
    // testhjelp (hopp-vakt): hva hver figur viser akkurat nå – plass, skvis, synlighet og tegnet pose
    debugSprites(src) {
      const P2 = p => (p ? [+p[0].toFixed(2), +p[1].toFixed(2)] : null);
      return [...sprites.values()].map(sp => {
        const o = sp.dp || {};
        return { T: +T.toFixed(1), k: sp.anim ? sp.dbgK : -1, id: sp.id, x: +(sp.x + sp.ox).toFixed(4), y: +(sp.y + sp.oy).toFixed(4), op: +(+sp.op).toFixed(3), lean: +(sp.lean || 0).toFixed(2), qx: sp.qx, qy: sp.qy,
          sc: sp.sc, rot: +(sp.rot || 0).toFixed(2), facing: sp.facing, anim: !!sp.anim, side: !!sp.dps, LH: P2(o.LH), RH: P2(o.RH), LF: P2(o.LF), RF: P2(o.RF), by: o.by || 0, hx: o.hx ?? 50, sw: o.sw || 0, face: o.face || '', src: src && sp.anim ? String(sp.anim.fn).slice(0, 90).replace(/\s+/g, ' ') : undefined };
      });
    },
    // testhjelp: start gagen name med A i (r,c) (o.dir = [dr,dc] velger partner, o.v variant, o.cue=false uten boble)
    debugGag(name, r, c, o = {}) {
      if (!S || busy || reduced || drag) return null;
      const cands = [];
      for (const sp of sprites.values()) {
        if (sp.anim || sp.dying) continue;
        const rc = poseCell.get(sp.id), q = rc && P && P[rc[0]] ? P[rc[0]][rc[1]] : null; if (!q) continue;
        const t = sp.tile; if (t.snowman) continue;
        cands.push({ id: sp.id, r: rc[0], c: rc[1], color: t.color, kind: t.kind && t.kind !== 'normal' ? t.kind : null, rare: t.rare ? rareKey(t.rare) : null, sleep: !!t.sleep, stubborn: !!t.stubborn, crate: !!t.crate, guard: !!t.guard, home: !!t.home, umb: !!t.umbrella, free: !!q.free });
      }
      const g = life.forceGag(T, name, cands, { r, c, ...o });
      if (g) gagVer = viewVer;
      kick();
      return g;
    },
    debugGagState() { return life.gag(); },
    // testhjelp: start tomgangshandlingen name på figuren i (r,c) nå
    debugIdle(name, r, c, data = {}) {
      if (!S || busy || drag) return false;
      const cands = [];
      let id = null;
      for (const sp of sprites.values()) {
        if (sp.anim || sp.dying) continue;
        const rc = poseCell.get(sp.id), q = rc && P && P[rc[0]] ? P[rc[0]][rc[1]] : null; if (!q) continue;
        const t = sp.tile;
        if (rc[0] === r && rc[1] === c) { if (!q.free && !data.any) return false; id = sp.id; }
        cands.push({ id: sp.id, r: rc[0], c: rc[1], color: t.color, kind: t.kind && t.kind !== 'normal' ? t.kind : null, rare: t.rare ? rareKey(t.rare) : null, sleep: !!t.sleep, stubborn: !!t.stubborn, crate: !!t.crate, guard: !!t.guard, home: !!t.home, umb: !!t.umbrella, free: !!q.free });
      }
      if (id == null) return false;
      const ok = life.force(id, name, T, data, cands);
      kick();
      return ok ? id : false;
    },
    debugIdleNames() { return IDLE_NAMES.slice(); },
    debugLife() { return life.stats(); },
    debugHover(x, y) { hover = x == null ? null : { x, y, t: T }; },
    debugGagHold(ms) { life.defer(T, ms); },
    // hammer: neste trykk på brettet velger en rute
    pickTile() {
      if (picking) picking(null);
      cancelDrag(true);
      return new Promise(res => { picking = res; boardEl.classList.add('sb-pick'); });
    },
    cancelPick() { if (picking) { const p = picking; picking = null; boardEl.classList.remove('sb-pick'); p(null); } },
    get picking() { return !!picking; },
    // hopp over resten av avspillingen; brettet settes til motorens tilstand når playEvents er ferdig.
    // Figurene tones kort ut og inn igjen i sluttilstanden (ingen sprang). o.instant: uten toning.
    skip(o = {}) {
      if (!busy || skipping) return;
      if (reduced || o.instant || paused) { skipNow(); return; }
      if (dipping) return;
      dipping = true;
      stage.classList.add('sb-dip');
      if (fx && fx.fadeClear) fx.fadeClear(130);
      setTimeout(() => { dipping = false; if (!destroyed) skipNow(); }, 140);
    },
    // spill av raskere (spilleren trykker på brettet): faktor ganges på alt tempo
    speedUp(f = 2) { userTempo = Math.max(1, +f || 1); kick(); },
    get speed() { return userTempo; },
    // pause (menyen er åpen): brettets klokke, livet, avspillingen og CSS-animasjonene står stille og fortsetter derfra
    pause(on) {
      on = !!on; if (on === paused || destroyed) return;
      if (on) {
        if (drag && !drag.snap) cancelDrag(true); else if (drag && drag.snap) api.finishDrag();
        paused = true; pausedAt = performance.now();
        if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(idleTimer); idleTimer = 0;
        boardEl.classList.add('sb-paused'); handEl && handEl.classList.add('sb-paused');
        if (coach && coach.anims) for (const an of coach.anims) { try { an.pause(); } catch (e) {} }
      } else {
        paused = false;
        const gone = performance.now() - pausedAt;
        if (playT0) playT0 += gone;
        boardEl.classList.remove('sb-paused'); handEl && handEl.classList.remove('sb-paused');
        if (coach && coach.anims) for (const an of coach.anims) { try { an.play(); } catch (e) {} }
        kick();
      }
    },
    get paused() { return paused; },
    // fullfør et skyv (kalles før runden kjøres / angre / hjelpemidler): et skyv som snapper på plass fullføres, og et
    // dra der fingeren fortsatt ligger på brettet (Ferdig med en annen finger, tastatur) teller med der raden ville
    // snappet – linja glir det siste stykket på plass i stedet for å hoppe. Fingeren som fortsatt ligger nede, ignoreres
    // til den slippes.
    finishDrag() {
      if (!drag) return;
      const d = drag;
      if (d.snap) { d.snap.t0 = -1e9; stepDrag(performance.now()); }
      else if (d.axis && !d.dead) {
        const steps = Math.round(d.raw || 0), off = d.off;
        (boardEl.classList.remove('sb-dragging'), clearDr()); hl.style.opacity = 0;
        d.snap = { from: off, to: steps, t0: -1e9, dur: 1 };
        if (d.steps !== steps) setPreview(steps);
        const was = d.sprites.map(sp => [sp, sp.x, sp.y]);
        stepDrag(performance.now());                       // -> commit()
        // glid fra der fingeren hadde raden til den snappede plassen (kort, myk; over kanten: rett på plass)
        for (const [sp, x0, y0] of was) {
          const rc = cellOf.get(sp.id); if (!rc || !sprites.has(sp.id)) continue;
          let dx = rc[1] - x0, dy = rc[0] - y0;
          if (Math.abs(dx) > N / 2) dx -= Math.sign(dx) * N; if (Math.abs(dy) > N / 2) dy -= Math.sign(dy) * N;   // over kanten
          if ((!dx && !dy) || Math.abs(dx) > 1 || Math.abs(dy) > 1) continue;
          const [r1, c1] = rc;
          anim(sp, 160, (k, s2) => { const e = smooth(k); s2.x = c1 - dx * (1 - e); s2.y = r1 - dy * (1 - e); return [svgOf(s2.tile, idlePose(s2))]; });
        }
      } else cancelDrag(true);
      kick();
    },
    // spilleren holder fortsatt en finger på brettet (dra pågår)
    get dragging() { return !!(drag && drag.axis && !drag.snap); },
    coach(spec) { setCoach(spec || null); },
    // hint: hånda viser ett godt skyv på brettet (samme som opplæringen, uten tekst); borte ved neste dra / runde
    showHint(h) {
      if (!h || !S || busy || !(h.axis === 'row' || h.axis === 'col') || !(h.idx >= 0 && h.idx < N) || !h.steps) { if (coach && coach.hint) setCoach(null); return false; }
      if (coach && !coach.hint) return false;            // opplæringen har hånda
      setCoach({ axis: h.axis, idx: h.idx, steps: h.steps, text: '', hint: true });
      coach.wait = 120;
      return true;
    },
    hideHint() { if (coach && coach.hint) setCoach(null); },
    get hinting() { return !!(coach && coach.hint); },
    get coaching() { return coach ? { ...coach, g: undefined, dimmed: undefined, target: undefined } : null; },
    note(text, ms) { note(text, ms); },
    get busy() { return busy; },
    get _T() { return T; },
    get _frames() { return frameNo; },
    // testhjelp (pass 7): mal-cache og hvile
    debugPerf() { let n = 0, px = 0; for (const sp of sprites.values()) for (const h of [sp, sp.ghost]) if (h) for (const k of ['loEl', 'hiEl', 'ovEl', 'prEl']) if (h[k] && h[k].full) { n++; px += h[k].w * h[k].h; } return { canvases: n, canvasBytes: px * 4, painter: { ...TC.stats, ...TC.memory() }, resting, domOps, active: [...sprites.values()].filter(sp => !sp.rest || sp.lbusy).map(sp => [sp.id, sp.lbusy ? 1 : 0, life.active(sp.id), sp.gD ? 1 : 0, sp.anim ? 1 : 0, sp.key]) }; },          // testhjelp: antall bilder brettet har tegnet (tomgang: ~12/s)
    destroy() {
      destroyed = true; if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(idleTimer); idleTimer = 0;
      boardEl.removeEventListener('pointerdown', onDown); boardEl.removeEventListener('pointermove', onMove);
      boardEl.removeEventListener('pointerup', onUp); boardEl.removeEventListener('pointercancel', onUp);
      boardEl.removeEventListener('lostpointercapture', onUp);
      for (const w of waiters) w.res(); waiters.length = 0;
      window.removeEventListener('resize', onResize);
      try { sizeRO && sizeRO.disconnect(); } catch (e) {}
      clearTimeout(noteTimer); clearTimeout(lockT); dropHand();
      offFigPacks(); offStage(); offTheme(); STG.clear(bg); STG.clear(frmEl);
      try { pets.destroy(); } catch (e) {}
      clearTimeout(holdT); window.removeEventListener('keydown', modKey, true); window.removeEventListener('pointerdown', modPtr, true);
      document.removeEventListener('visibilitychange', onVis); cascEl.remove(); sprites.clear(); TC.rest();
      // the still picture stays while the screen fades out (ui removes the screen after 420 ms); taken away at once it left a black square
      wrap.dataset.gone = 1; wrap.style.pointerEvents = 'none'; setTimeout(() => wrap.remove(), 460);
    },
  };
  let dipping = false;
  function skipNow() {
    skipping = true;
    for (const w of waiters.splice(0)) w.res();
    for (const b of btimers.splice(0)) if (b.must) { try { b.fn(); } catch (e) {} }
    for (const sp of [...sprites.values()]) if (sp.anim) { sp.anim = null; if (sp.dying) killSprite(sp); }
    clearGlow();
  }
  // avbryt dra mykt: linja glir tilbake
  function cancelDragSoft() {
    const d = drag;
    if (!d.axis || d.dead) { drag = null; hl.style.opacity = 0; (boardEl.classList.remove('sb-dragging'), clearDr()); return; }
    d.raw = 0; d.snap = { from: d.off, to: 0, t0: performance.now(), dur: 200 }; hl.style.opacity = 0;
  }

  kick();
  return api;
}

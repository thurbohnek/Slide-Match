// life.js – liv i ro på brettet: grunnliv for alle (blikk, hodet på skakke, hender som fikler, vekt-skift, vugging på
// tærne), mikrohandlinger (40+) og skøyerstreker (gags.js). Ren logikk uten DOM. Brettet spør hver frame (for figurer
// som står i ro) og får posen justert.
//
// export function createLife({seed, onCue}) -> {
//   wantPick(T)              true når regissøren vil velge en ny handling (da bygger brettet kandidatlista)
//   pick(T, cands, opts)     cands: [{id, r, c, color, kind, sleep, stubborn, crate, free}] – velger 0–1 ny handling
//                            opts: {noGag, noHop, lite (maskinen er presset: roligere), ptr ([x,y] i ruter, musepekeren)}
//   apply(id, o, T, info)    endrer posen o (forfra) og returnerer ekstra for hele ruta:
//                            {lean (grader rundt føttene), dx, dy (ruter), rot (grader rundt midten), qx, qy (skvis rundt
//                            føttene), sc, props ([{k,x,y,…}] rekvisitter i rutens koordinater, se figures.propSvg)}
//                            info: {color, kind, free, sleep, stubborn, crate, lean, sway, blinkOnly, reduced, hush, ptr, lite}
//   start(id, name, T, data) start en handling (f.eks. «se seg rundt» etter landing) – teller ikke mot taket
//   force(id, name, T, data) testhjelp: start en bestemt handling nå (avbryter det figuren holdt på med)
//   hush(T)                  spilleren tar i brettet / runde / ny tilstand: alt glir mykt tilbake (~150 ms), ingen nye på en stund
//   stop(id)                 avbryt (figuren går inn i en annen animasjon)
//   active(id)               navnet på handlingen som pågår, eller null
//   stats()                  {acts: [[id, navn]], gag} – hvor mange som gjør noe nå
//   prune(liveIds)
// }
//   Gags (skøyerstreker mellom naboer, se gags.js): pick() starter av og til én (6–12 s mellom, aldri to samtidig).
//   gagAbort(T)              avbryt mykt (~150 ms) – brettet kaller den ved berøring, dra, avspilling, ny tilstand
//   gag()                    {name, ids, u, aborting} | null
//   defer(T, ms)             ingen ny gag før om ms (brettet: rett etter at spilleren har gjort noe)
//   forceGag(T, name, cands, {r, c, dir}) start en bestemt gag (testhjelp)
//   opts.onCue(id, text, ms) -> handle {close()} | null   snakkeboble (brettet viser den)
// Regissøren holder 3–6 handlinger i gang på et 7×7-brett (skalert med antall figurer), aldri to naboer samtidig
// (unntatt svar: vinke tilbake, smittsom gjesp). Alle handlinger starter og slutter i grunnposen (myk konvolutt), så det
// aldri blir hopp. Grunnlivet holder posene stille mellom små, kvantiserte overganger, så SVG-en sjelden bygges på nytt.
// Varigheter i ms på brettets klokke.

import { GAGS, GAG_ABORT_MS } from './gags.js';

const TAU = Math.PI * 2;
const ABORT_MS = 150;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const lerp = (a, b, k) => a + (b - a) * k;
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
// inn/ut-konvolutt: 0 i start og slutt, 1 i midten (a = andel til inn/ut)
const env = (u, a = 0.2, b = a) => smooth(Math.min(u / a, (1 - u) / b, 1));
// 0 → 1 mellom a og b · inn (a→b), hold, ut (c→d) · kort støt 0→1→0 mellom a og b
const seg = (u, a, b) => smooth((u - a) / (b - a));
const win = (u, a, b, c, d) => seg(u, a, b) * (1 - seg(u, c, d));
const pulse = (u, a, b) => (u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a)));
const DL = by => [37, 74 + by], DR = by => [63, 74 + by];
const FY = o => 31.5 + (o.by || 0);                 // ansiktets midte (y)
const qz = (v, q) => Math.round(v / q) * q;

// hånd mot mål i en bue (utenfor ansiktet), e = 0..1
function hand(o, key, tgt, e, arc = 0) {
  if (e <= 0.0005) return;
  const by = o.by || 0, from = o[key] || (key === 'LH' ? DL(by) : DR(by));
  const p = lerpP(from, tgt, e), s = key === 'LH' ? -1 : 1;
  o[key] = [p[0] + s * Math.sin(Math.PI * e) * arc, p[1]];
}
// lite hopp: h (figur-enheter, 0..) – kroppen og føttene løftes, skyggen krymper
function lift(o, h) {
  if (h <= 0.01) return;
  o.by = (o.by || 0) - h;
  o.LF = [(o.LF || [43, 95])[0], (o.LF || [43, 95])[1] - h];
  o.RF = [(o.RF || [57, 95])[0], (o.RF || [57, 95])[1] - h];
  o.shadowK = Math.min(o.shadowK ?? 1, 1 - Math.min(.7, h / 14));
}
// hopp-kurve: sats (0..a), lufta (a..b), landing (b..1). Returnerer {h, crouch, land(0..1 under landing)}
function hopCurve(u, a, b, H) {
  if (u < a) return { h: 0, crouch: Math.sin(Math.PI * u / a * .5) * 3, land: 0 };
  if (u < b) { const v = (u - a) / (b - a); return { h: Math.sin(Math.PI * v) * H, crouch: v < .12 ? 3 * (1 - v / .12) : 0, land: 0 }; }
  const v = (u - b) / (1 - b); return { h: 0, crouch: Math.sin(Math.PI * v) * 2.4, land: v };
}
// blikk (og hodet litt etter) mot lx/ly med vekt e
function gaze(o, lx, ly, e, head = 1.1) {
  if (e <= 0) return;
  o.lx = lerp(o.lx || 0, lx, e); o.ly = lerp(o.ly || 0, ly, e); o.hx = lerp(o.hx ?? 50, 50 + lx * head, e);
}
function face(o, f, e, th = .5) { if (e > th) { o.face = f; o.wink = 0; o.thumb = null; o.blink = 0; } }
const side = (s, R, L) => (s > 0 ? R : L);
// tekst som stiger og blekner (k = 0..1 over levetiden)
const rise = (txt, x, y, k, o2 = {}) => ({ k: 't', txt, x: x + (o2.dx || 0) * k, y: y - (o2.up ?? 8) * k, s: o2.s || .62, r: o2.r || 0,
  op: Math.min(1, k / .15) * (1 - smooth((k - .6) / .4)), c: o2.c });

// ───────── handlingene ─────────
// fn(o, u, loc, a) -> ekstra eller undefined. u = 0..1 over varigheten, loc = ms, a = handlingen (a.data: s = side ±1, nx/ny …)
const ACTS = {
  // gjesp: skuldrene opp, øynene igjen, munnen åpnes og lukkes (smitter: en nabo gjesper litt etter)
  yawn: { dur: 1900, fn(o, u) {
    const e = env(u, .25), by = o.by || 0;
    o.by = by - 1.4 * e; o.ly = lerp(o.ly || 0, -.8, e); o.tilt = (o.tilt || 0) - 3 * e;
    hand(o, 'LH', [33, 64 + by], e * .6); hand(o, 'RH', [67, 64 + by], e * .6);
    if (e > .35) { o.face = 'yawn'; o.mouth = .45 + .55 * Math.sin(Math.PI * clamp01((u - .18) / .64)); o.blink = 0; o.wink = 0; o.thumb = null; }
  } },
  // stor strekk med gjesp: armene opp og ut, opp på tærne, munnen vid opp – og en liten rist til slutt
  bigyawn: { dur: 2800, fn(o, u, loc) {
    const up = env(u, .24, .26), by = o.by || 0;
    hand(o, 'LH', [31, 5], up, 7); hand(o, 'RH', [69, 5], up, 7);
    o.straight = up > .75; o.thumb = null; o.wink = 0;
    const toe = 1.6 * smooth((up - .5) / .5);
    o.by = by - 1.2 * up - toe; o.LF = [43, 95 - toe]; o.RF = [57, 95 - toe];
    o.ly = lerp(o.ly || 0, -1, up); o.tilt = (o.tilt || 0) - 4 * up;
    if (up > .4) { o.face = 'yawn'; o.mouth = .3 + .7 * pulse(u, .16, .8); o.blink = 0; }
    const shk = Math.sin(loc / 1000 * TAU * 9) * pulse(u, .8, .95);
    return { qy: 1 + .02 * up, lean: shk * 1.4 };
  } },
  // strekker armene rett opp og går opp på tærne
  stretch: { dur: 2100, fn(o, u) {
    const e = env(u, .28), by = o.by || 0;
    hand(o, 'LH', [34, 3], e, 7); hand(o, 'RH', [66, 3], e, 7);
    o.straight = e > .7; o.thumb = null; o.wink = 0;
    const toe = 1.8 * smooth((e - .5) / .5);
    o.by = by - 1.2 * e - toe;
    o.LF = [43, 95 - toe]; o.RF = [57, 95 - toe];
    if (e > .55) o.face = 'content';
  } },
  // vinker til en nabo av samme farge (a.data: {nx, ny}) – ser dit og vinker med armen på den siden
  wave: { dur: 1800, fn(o, u, loc, a) {
    const e = env(u, .2), { nx = 1, ny = 0 } = a.data || {};
    o.lx = lerp(o.lx || 0, nx * 1.9, e); o.ly = lerp(o.ly || 0, ny * 1.3, e); o.hx = lerp(o.hx ?? 50, 50 + nx * 2.2, e);
    const key = nx >= 0 ? 'RH' : 'LH', s = nx >= 0 ? 1 : -1;
    const w = Math.sin(loc / 1000 * TAU * 2.6) * 5 * smooth((u - .18) / .2) * (1 - smooth((u - .78) / .18));
    hand(o, key, [50 + s * 24 + w, 15], e, 6);
    o.straight = false; o.thumb = null;
    if (e > .3) o.face = 'happy';
  } },
  // vinker til spilleren: ser rett ut, lener seg litt fram
  hello: { dur: 2100, fn(o, u, loc) {
    const e = env(u, .18, .2);
    gaze(o, 0, .6, e, 0);
    const w = Math.sin(loc / 1000 * TAU * 2.8) * 5 * smooth((u - .18) / .15) * (1 - smooth((u - .75) / .15));
    hand(o, 'RH', [73 + w, 16], e, 6);
    o.straight = false; o.thumb = null;
    if (e > .3) o.face = 'happy';
    return { sc: 1 + .035 * e, dy: -.01 * e };
  } },
  // klør seg i hetta
  scratch: { dur: 1500, fn(o, u, loc, a) {
    const e = env(u, .22), s = (a.data && a.data.s) || 1, hx = o.hx ?? 50, by = o.by || 0;
    const sc = Math.sin(loc / 1000 * TAU * 6.5) * 1.6 * smooth((u - .2) / .15) * (1 - smooth((u - .75) / .12));
    hand(o, s > 0 ? 'RH' : 'LH', [hx + s * 9 + sc, 10 + by], e, 8);
    o.tilt = (o.tilt || 0) + s * 7 * e; o.thumb = null;
    if (e > .5) { o.wink = 1; o.face = 'smile'; }
  } },
  // klør seg i baken – kjapt og frekt: kikker over skulderen, hånda bak, vrikker, blunker til spilleren
  bum: { dur: 1700, fn(o, u, loc, a) {
    const s = a.data.s || 1, k = side(s, 'RH', 'LH'), by = o.by || 0, e = env(u, .2, .2);
    const sc = Math.sin(loc / 1000 * TAU * 7) * smooth((u - .22) / .08) * (1 - smooth((u - .64) / .08));
    hand(o, k, [50 + s * 12.6 + sc * 1.6, 77.5 + by - Math.abs(sc) * 1.4], e, 6);
    if (e > .45) o.back = side(s, 'R', 'L');
    const look = win(u, .02, .14, .48, .58), cam = win(u, .56, .66, .86, .97);
    gaze(o, s * 2, -.1, look, 1.2); gaze(o, 0, .5, cam, 0);
    o.tilt = (o.tilt || 0) + s * 3 * look; o.thumb = null; o.straight = false;
    if (u > .2 && u < .56) { o.face = 'giggle'; o.wink = 0; } else if (cam > .5) { o.face = 'smile'; o.wink = 1; }
    return { lean: -s * 2 * e + sc * 2.2 * e, qx: 1 + .02 * Math.abs(sc) * e };
  } },
  // klør seg på nesa
  nose: { dur: 1400, fn(o, u, loc, a) {
    const s = a.data.s || 1, k = side(s, 'RH', 'LH'), e = env(u, .24, .24), hx = o.hx ?? 50, fy = FY(o);
    const r = Math.sin(loc / 1000 * TAU * 6) * smooth((u - .26) / .08) * (1 - smooth((u - .64) / .08));
    hand(o, k, [hx + s * 4.2 + r * 1.3, fy + 4.4 - Math.abs(r) * .6], e, 7);
    if (e > .35) { o.fr = side(s, 'R', 'L'); face(o, 'squint', e, .45); }
    o.tilt = (o.tilt || 0) - s * 4 * e; o.lx = lerp(o.lx || 0, -s * .5, e); o.straight = false;
    o.by = (o.by || 0) - .9 * pulse(u, .68, .8);          // snufs
  } },
  // ser på naboen (a.data: {nx, ny})
  look: { dur: 1600, fn(o, u, loc, a) {
    const e = env(u, .22), { nx = 1, ny = 0 } = a.data || {};
    o.lx = lerp(o.lx || 0, nx * 2.1, e); o.ly = lerp(o.ly || 0, ny * 1.6, e); o.hx = lerp(o.hx ?? 50, 50 + nx * 2.6, e);
    o.tilt = (o.tilt || 0) + nx * 3 * e;
  } },
  // knyter skoen: bøyer seg ned med beina litt fra hverandre (strake bein), fikler med skoen
  shoe: { dur: 2500, fn(o, u, loc) {
    const e = env(u, .2), by = o.by || 0;
    o.by = by + 6 * e; o.LF = lerpP(o.LF || [43, 95], [38, 95], e); o.RF = lerpP(o.RF || [57, 95], [62, 95], e);
    const f = Math.sin(loc / 1000 * TAU * 3.2) * smooth((u - .22) / .1) * (1 - smooth((u - .7) / .1));
    hand(o, 'LH', [53 + f * 1.4, 86 - f], e); hand(o, 'RH', [61 - f * 1.4, 88 + f], e);
    o.ly = lerp(o.ly || 0, 2.2, e); o.lx = lerp(o.lx || 0, 1, e); o.hx = lerp(o.hx ?? 50, 52, e); o.tilt = (o.tilt || 0) + 5 * e;
    o.straight = false; o.thumb = null; o.wink = 0;
  } },
  // et lite hopp med skvis ved landing
  hop: { dur: 950, fn(o, u) {
    const { h, crouch, land } = hopCurve(u, .22, .7, 7);
    o.by = (o.by || 0) + crouch; lift(o, h);
    const by = o.by;
    const up = smooth(h / 4);
    hand(o, 'LH', [31, 52 + by], up); hand(o, 'RH', [69, 52 + by], up);
    if (h > .5) o.face = 'open'; else if (u > .7) o.face = 'happy';
    if (land > 0) { const q = Math.sin(Math.PI * land); return { qx: 1 + .05 * q, qy: 1 - .07 * q }; }
  } },
  // kikker ut mot spilleren: lener seg mot deg, blunker lurt
  peek: { dur: 1700, fn(o, u) {
    const e = env(u, .25);
    o.lx = lerp(o.lx || 0, 0, e); o.ly = lerp(o.ly || 0, .5, e); o.hx = lerp(o.hx ?? 50, 50, e);
    o.tilt = (o.tilt || 0) + 5 * Math.sin(Math.PI * u) * e;
    if (e > .4) o.face = 'happy';
    if (u > .45 && u < .68) o.wink = 1;
    return { sc: 1 + .075 * e, dy: -.015 * e };
  } },
  // ser seg rundt (etter landing, og blå sin personlighet)
  around: { dur: 1500, fn(o, u) {
    const e = env(u, .15), s = Math.sin(u * TAU);
    o.lx = lerp(o.lx || 0, 2.2 * s, e); o.hx = lerp(o.hx ?? 50, 50 + 1.8 * s, e); o.ly = lerp(o.ly || 0, -.4, e);
  } },
  // store øyne: venstre – høyre – opp – tilbake (raske øyne, hodet etter), litt rank
  scan: { dur: 2600, fn(o, u, loc, a) {
    const s = a.data.s || 1, e = env(u, .1, .12);
    const L = seg(u, .1, .14) - seg(u, .36, .4), R = seg(u, .36, .4) - seg(u, .6, .64), U = seg(u, .6, .64) - seg(u, .82, .86);
    const Lh = seg(u, .11, .24) - seg(u, .37, .5), Rh = seg(u, .37, .5) - seg(u, .61, .74), Uh = seg(u, .61, .72) - seg(u, .83, .94);
    o.lx = lerp(o.lx || 0, 2.2 * s * (L - R), e); o.ly = lerp(o.ly || 0, -1.7 * U, e);
    o.hx = (o.hx ?? 50) + 2.4 * s * (Lh - Rh) * e; o.tilt = (o.tilt || 0) + (3 * s * (Lh - Rh) - 2 * Uh) * e;
    face(o, 'oh', e, .35);
    return { qy: 1 + .018 * e };
  } },
  // skygger for øynene med hånda og speider langt bort (fra den ene siden til den andre)
  shade: { dur: 2900, fn(o, u, loc, a) {
    const s = a.data.s || 1, k = side(s, 'RH', 'LH'), e = env(u, .2, .2), hx = o.hx ?? 50, fy = FY(o);
    hand(o, k, [hx + s * 3, fy - 9], e, 7);
    if (e > .4) o.fr = side(s, 'R', 'L');
    const p = s * Math.cos(Math.PI * seg(u, .3, .74));
    o.lx = lerp(o.lx || 0, 2 * p, e); o.ly = lerp(o.ly || 0, -.5, e); o.hx = lerp(o.hx ?? 50, 50 + 2 * p, e);
    face(o, 'squint', e, .45); o.straight = false;
    return { lean: p * 1.6 * e };
  } },
  // sjekker armbåndsuret, banker på det, sukker
  watch: { dur: 2700, fn(o, u, loc) {
    const e = env(u, .16, .18), by = o.by || 0, hx = o.hx ?? 50, fy = FY(o);
    hand(o, 'LH', [55, 57 + by], e, 3);
    if (e > .12) o.watch = 'L';
    const tap = win(u, .3, .36, .5, .56), t2 = Math.max(pulse(u, .37, .43), pulse(u, .44, .5));
    hand(o, 'RH', [61 - 1.5 * t2, 55 + by - 2.2 * t2], tap, 3);
    const look = win(u, .14, .24, .52, .6), sigh = win(u, .56, .64, .82, .9);
    gaze(o, .6, 2.1, look, .6); gaze(o, -.4, -1.6, sigh, .4);
    o.by = (o.by || 0) + 1.4 * sigh; o.straight = false; o.thumb = null;
    if (look > .5) face(o, 'flat', 1); if (sigh > .3) face(o, 'flat', 1);
    const k = (u - .6) / .3;
    return { props: k > 0 && k < 1 ? [{ k: 'f', x: hx + 6 + k * 9, y: fy + 6 + k * 2, r: 1.4 + k * 2.2, op: Math.min(1, k / .2) * (1 - smooth((k - .4) / .6)) }] : null };
  } },
  // knekker knokene: hendene sammen foran brystet, presser fram, «knekk!», rister dem løs
  knuckles: { dur: 2100, fn(o, u, loc) {
    const e = env(u, .18, .2), by = o.by || 0;
    const push = win(u, .34, .42, .64, .72);
    const j = Math.sin(loc / 1000 * TAU * 9) * 1.8 * win(u, .72, .75, .84, .9);
    hand(o, 'LH', [46.8 - push * 1.6 + j, 57 + by - push * 2.2], e, 3); hand(o, 'RH', [53.2 + push * 1.6 - j, 57 + by - push * 2.2], e, 3);
    o.straight = false; o.thumb = null;
    if (e > .4) o.face = u < .72 ? 'squint' : 'happy';
    o.ly = lerp(o.ly || 0, 1.4, win(u, .1, .2, .66, .76));
    const props = [];
    for (const [t, x] of [[.44, 44], [.58, 56]]) { const k = (u - t) / .1; if (k > 0 && k < 1) props.push({ k: 'c', x, y: 52 + by, s: .7 + .5 * k, op: 1 - k }); }
    return { qx: 1 + .02 * pulse(u, .42, .5) + .02 * pulse(u, .56, .64), props };
  } },
  // tvinner tomlene og kjeder seg
  twiddle: { dur: 3000, fn(o, u, loc, a) {
    const s = a.data.s || 1, e = env(u, .15, .15), by = o.by || 0, w = loc / 1000 * TAU * 2.2;
    const tw = smooth((u - .15) / .08) * (1 - smooth((u - .8) / .08));
    hand(o, 'LH', [47.4 + Math.cos(w) * 1.2 * tw, 66 + by + Math.sin(w) * 1.2 * tw], e, 2);
    hand(o, 'RH', [52.6 - Math.cos(w) * 1.2 * tw, 66 + by - Math.sin(w) * 1.2 * tw], e, 2);
    gaze(o, s * 1.4, -1.2, win(u, .18, .28, .5, .6)); gaze(o, -s * 1.3, -.4, win(u, .54, .64, .8, .9));
    face(o, 'flat', e, .4); o.straight = false;
  } },
  // nynner: hendene på ryggen, hodet vugger i takt, små noter stiger opp
  hum: { dur: 3600, fn(o, u, loc) {
    const e = env(u, .14, .14), by = o.by || 0;
    hand(o, 'LH', [43.5, 70 + by], e); hand(o, 'RH', [56.5, 70 + by], e); if (e > .5) o.back = 'B';
    const beat = loc / 1000 * TAU * 1.15, sw = Math.sin(beat) * e;
    o.tilt = (o.tilt || 0) + 5 * sw; o.hx = (o.hx ?? 50) + 1.2 * sw; o.straight = false; o.thumb = null;
    if (e > .4) { o.face = 'sing'; o.wink = 0; o.mouth = qz(.35 + .65 * Math.abs(Math.sin(beat)), .2); }
    const hx = o.hx, fy = FY(o), props = [];
    for (let i = 0; i < 5; i++) {
      const k = (u - (.12 + i * .13)) / .3; if (k <= 0 || k >= 1) continue;
      props.push({ k: 'n', x: hx + 8 + k * 10 + Math.sin(k * TAU) * 2 * (i % 2 ? 1 : -1), y: fy - 3 - k * 26, s: 1.15 + .2 * (i % 2), r: Math.sin(k * 5 + i) * 14,
        op: Math.min(1, k / .15) * (1 - smooth((k - .6) / .4)), c: i % 2 ? '#fff6c8' : '#ffe0f0' });
    }
    return { lean: sw * 1.2, props };
  } },
  // liten dans: skulder-shimmy og knekk i knærne, så en piruett med armene ut (kroppen roterer gjennom alle vinklene,
  // forfra → 3/4 → side → bakfra → … → forfra; hendene henger litt etter i svingen), og ta-da
  dance: { dur: 3000, fn(o, u, loc, a) {
    const by0 = o.by || 0, bt = loc / 1000 * TAU * 2.4, s = (a && a.data && a.data.s) || 1;
    const e1 = win(u, 0, .1, .5, .58), sh = Math.sin(bt) * smooth((u - .05) / .08);
    hand(o, 'LH', [39, 56 + by0 + sh * 2.6], e1, 3); hand(o, 'RH', [61, 56 + by0 - sh * 2.6], e1, 3);
    o.by = by0 + 1.6 * Math.abs(Math.sin(bt)) * e1;
    const sp = seg(u, .55, .82), e2 = win(u, .5, .58, .82, .9);
    hand(o, 'LH', [24, 46], e2, 4); hand(o, 'RH', [76, 46], e2, 4); o.straight = e2 > .7;
    // på tå med føttene samlet mens den snurrer
    const ft = win(u, .52, .57, .82, .87);
    if (ft > 0) { o.LF = lerpP(o.LF || [43, 95], [46.5, 95], ft); o.RF = lerpP(o.RF || [57, 95], [53.5, 95], ft); }
    lift(o, 3.5 * Math.sin(Math.PI * sp));
    const e3 = win(u, .82, .87, .93, 1); hand(o, 'RH', [72, 14], e3, 4);
    o.thumb = null; o.wink = 0;
    if (u > .04 && u < .97) o.face = sp > 0 && sp < 1 ? 'wee' : 'happy';
    if (sp > 0 && sp < 1) {
      const deg = s * 360 * sp;
      o.ang = deg > 180 ? deg - 360 : deg < -180 ? deg + 360 : deg;
      o.swing = s * 28 * Math.sin(Math.PI * sp);            // armene henger etter i svingen
    }
    return { lean: sh * 2.6 * e1 };
  } },
  // sprellemann, to ganger: hopp ut (armene over hodet, beina fra hverandre) og inn igjen
  jacks: { dur: 2300, fn(o, u) {
    const by0 = o.by || 0;
    const op = seg(u, .15, .27) - seg(u, .35, .47) + seg(u, .55, .67) - seg(u, .75, .87);
    const h = 4.5 * (pulse(u, .12, .3) + pulse(u, .32, .5) + pulse(u, .52, .7) + pulse(u, .72, .9));
    const cr = 2.2 * (pulse(u, .02, .13) + pulse(u, .89, 1));
    o.by = by0 + cr;
    o.LF = [43 - 7 * op, 95]; o.RF = [57 + 7 * op, 95];
    hand(o, 'LH', [35, 6], op, 9); hand(o, 'RH', [65, 6], op, 9); o.straight = op > .75; o.thumb = null; o.wink = 0;
    lift(o, h);
    if (u > .1 && u < .92) o.face = op > .5 ? 'wee' : 'happy';
    return { qy: 1 - .04 * pulse(u, .89, 1) };
  } },
  // går opp på tå og kikker over en nabo (a.data: {nx, ny})
  tiptoe: { dur: 2400, fn(o, u, loc, a) {
    const e = env(u, .2, .22), by0 = o.by || 0, { nx = 0, ny = -1 } = a.data;
    hand(o, 'LH', [44, 55 + by0], e, 3); hand(o, 'RH', [56, 55 + by0], e, 3); o.straight = false; o.thumb = null;
    const bob = .9 * Math.sin(loc / 1000 * TAU * 2.2) * win(u, .3, .4, .7, .8);
    o.by = (o.by || 0) - 2.2 * e - bob;
    gaze(o, nx * 2, ny * 1.6 - .2, e, 1.2); face(o, 'oh', e, .45);
    return { qy: 1 + .035 * e, lean: nx * 4 * e };
  } },
  // hikke (sjelden): tre rykk med et lite «hic», flau mellom hvert
  hiccup: { dur: 2700, fn(o, u, loc, a) {
    const s = a.data.s || 1, e = env(u, .1, .12), by0 = o.by || 0, hx = o.hx ?? 50, fy = FY(o);
    let j = 0; const props = [];
    for (const t of [.14, .44, .72]) {
      j = Math.max(j, pulse(u, t, t + .07));
      const k = (u - t) / .2; if (k > 0 && k < 1) props.push(rise('hic', hx + s * 19, fy - 13, k, { up: 9, dx: s * 3, r: -s * 10 }));
    }
    o.by = by0 - 2.6 * j;
    hand(o, 'LH', [36, 66 + by0], j * .7); hand(o, 'RH', [64, 66 + by0], j * .7);
    gaze(o, s * 1.6, .5, win(u, .22, .28, .36, .42)); gaze(o, -s * 1.4, .6, win(u, .52, .58, .66, .7));
    if (j > .25) face(o, 'oh', 1); else face(o, 'awk', e, .3);
    return { qy: 1 + .045 * j, props };
  } },
  // fryser: klemmer seg selv og hutrer, «brr»
  shiver: { dur: 2200, fn(o, u, loc) {
    const e = env(u, .16, .2), by0 = o.by || 0, hx = o.hx ?? 50;
    hand(o, 'LH', [59, 53 + by0], e, 3); hand(o, 'RH', [41, 54 + by0], e, 3); o.straight = false; o.thumb = null;
    o.by = by0 + 1.3 * e; face(o, 'squeeze', e, .4);
    const sh = Math.sin(loc / 1000 * TAU * 13) * smooth((u - .16) / .08) * (1 - smooth((u - .78) / .1));
    const k = seg(u, .22, .3) * (1 - seg(u, .7, .8));
    return { dx: .006 * sh * e, lean: sh * .5, props: k > .02 ? [{ k: 't', txt: 'brr', x: hx + 19, y: 16 + by0, s: .62, r: sh * 6, op: k }] : null };
  } },
  // vifter seg med hånda (varmt!), den andre i siden, en svettedråpe
  fan: { dur: 2400, fn(o, u, loc, a) {
    const s = a.data.s || 1, k = side(s, 'RH', 'LH'), e = env(u, .18, .2), hx = o.hx ?? 50, fy = FY(o), by0 = o.by || 0;
    const f = Math.sin(loc / 1000 * TAU * 4.2) * smooth((u - .2) / .08) * (1 - smooth((u - .74) / .08));
    hand(o, k, [hx + s * 16, fy + 1 + f * 4.5], e, 5);
    hand(o, side(s, 'LH', 'RH'), [50 - s * 11.5, 63 + by0], e);
    if (e > .3) o.fr = side(s, 'R', 'L');
    face(o, 'awk', e, .4); o.tilt = (o.tilt || 0) - s * 3 * e; o.ly = lerp(o.ly || 0, -.6, e); o.straight = false;
    const d = win(u, .25, .32, .62, .72);
    return { props: d > .02 ? [{ k: 'd', x: hx - s * 12.5, y: fy - 7 + seg(u, .3, .7) * 7, r: 1.7, c: '#bfe3ff', st: 1, op: d }] : null };
  } },
  // tørker svetten av pannen og slenger den av seg – «puh»
  wipe: { dur: 2100, fn(o, u, loc, a) {
    const s = a.data.s || 1, k = side(s, 'RH', 'LH'), hx = o.hx ?? 50, fy = FY(o), e = env(u, .14, .2);
    const sw = seg(u, .24, .5), fl = seg(u, .52, .64);
    hand(o, k, [hx + s * (11 - 22 * sw + 33 * fl), fy - 7.5 + 1.4 * Math.sin(Math.PI * sw) + 9 * fl], e, 6);
    if (e > .3 && fl < .5) o.fr = side(s, 'R', 'L');
    o.straight = false; o.thumb = null;
    if (u > .16 && u < .54) face(o, 'awk', 1); else if (u > .6) face(o, 'content', env(u, .6, .1) + .5 * (u < .95), .4);
    o.by = (o.by || 0) - 1 * pulse(u, .6, .8);
    const props = [];
    const k2 = (u - .58) / .28;
    if (k2 > 0 && k2 < 1) props.push({ k: 'd', x: hx + s * (21 + 13 * k2), y: fy + 2 - 9 * Math.sin(Math.PI * Math.min(1, k2 * 1.2) * .8) + 15 * k2 * k2, r: 1.7, c: '#bfe3ff', st: 1, op: 1 - smooth((k2 - .7) / .3) });
    if (u > .1 && u < .5) props.push({ k: 'd', x: hx - s * 8, y: fy - 7 + seg(u, .1, .3) * 2, r: 1.5, c: '#bfe3ff', st: 1, op: win(u, .1, .16, .3, .36) });
    return { props };
  } },
  // gnir seg i øynene (trøtt), blunker to ganger
  rub: { dur: 2100, fn(o, u, loc) {
    const e = env(u, .2, .2), hx = o.hx ?? 50, fy = FY(o), by0 = o.by || 0;
    const r = smooth((u - .22) / .06) * (1 - smooth((u - .64) / .06)), w = loc / 1000 * TAU * 3.5;
    hand(o, 'LH', [hx - 5.6 + Math.cos(w) * 1.3 * r, fy - .6 + Math.sin(w) * 1.3 * r], e, 7);
    hand(o, 'RH', [hx + 5.6 - Math.cos(w) * 1.3 * r, fy - .6 + Math.sin(w) * 1.3 * r], e, 7);
    if (e > .35) { o.fr = 'B'; } o.straight = false; o.thumb = null; o.wink = 0;
    if (e > .4) o.face = 'squeeze';
    o.by = by0 + .9 * e;
    if (u > .7) { o.face = 'flat'; if ((u > .74 && u < .78) || (u > .83 && u < .87)) o.blink = 1; }
  } },
  // drar i hettesnorene: hetta glir ned over øynene – og spretter opp igjen
  strings: { dur: 2500, fn(o, u, loc) {
    const e = env(u, .18, .22), hx = o.hx ?? 50, hy = 29 + (o.by || 0);
    const pl = win(u, .3, .42, .58, .64);
    const alt = Math.sin(loc / 1000 * TAU * 2.6) * smooth((u - .28) / .06) * (1 - smooth((u - .58) / .06));
    hand(o, 'LH', [hx - 6, hy + 21 + 4 * pl + 1.8 * alt], e, 3); hand(o, 'RH', [hx + 6, hy + 21 + 4 * pl - 1.8 * alt], e, 3);
    o.straight = false; o.thumb = null;
    o.hoodDown = .72 * pl + .2 * pulse(u, .64, .74);
    if (pl > .35) o.face = 'squeeze'; else if (u > .62 && u < .95) o.face = 'happy';
    o.ly = lerp(o.ly || 0, -1, e);
    return { qy: 1 - .03 * pulse(u, .64, .76) };
  } },
  // teller på fingrene (en, to, tre – aha!)
  count: { dur: 2700, fn(o, u) {
    const e = env(u, .16, .18), by0 = o.by || 0;
    const th = win(u, .66, .7, .84, .88);
    hand(o, 'LH', [41 - 3 * th, 54 + by0 - 4 * th], e, 3);
    let tp = 0; for (const t of [.3, .44, .58]) tp = Math.max(tp, pulse(u, t - .05, t + .05));
    hand(o, 'RH', [51.5 - 4.5 * tp, 58 + by0 - 2.6 * tp], e * (1 - th * .6), 3);
    o.straight = false; o.wink = 0;
    o.by = (o.by || 0) + .8 * tp;
    o.ly = lerp(o.ly || 0, 1.8, win(u, .12, .2, .62, .68));
    if (e > .4 && u < .64) o.face = tp > .3 ? 'open' : 'smile';
    if (th > .4) { o.thumb = 'L'; o.face = 'happy'; } else o.thumb = null;
  } },
  // gjør honnør: kjapt opp, rank, alvorlig – og et blunk
  // ── sjeldne figurer (tile.rare) har egne små handlinger ──
  // bestefar lener seg på stokken, nikker langsomt og smiler fornøyd
  cane: { dur: 2800, fn(o, u) {
    const e = env(u, .25), by = o.by || 0;
    hand(o, 'RH', [65, 70 + by], e); o.thumb = null;
    o.by = by + 1.2 * e; o.tilt = (o.tilt || 0) + 4 * e + 2.5 * pulse(u, .35, .65);
    if (e > .5) face(o, 'content', 1);
    return { lean: 3.2 * e };
  } },
  // DJ: holder den ene klokka på øret og nikker i takt, noter stiger
  djbob: { dur: 3200, fn(o, u, loc) {
    const e = env(u, .14), by = o.by || 0, hx = o.hx ?? 50;
    hand(o, 'RH', [hx + 17, 30 + by], e, 4); if (e > .4) o.fr = 'R';
    o.straight = false; o.thumb = null;
    const beat = loc / 1000 * TAU * 2.1, b = Math.abs(Math.sin(beat)) * e;
    o.by = by + 1.6 * b; o.tilt = (o.tilt || 0) + 4 * Math.sin(beat) * e;
    if (e > .4) { o.face = 'content'; o.wink = 0; }
    const fy = FY(o), props = [];
    for (let i = 0; i < 4; i++) {
      const k = (u - (.1 + i * .18)) / .3; if (k <= 0 || k >= 1) continue;
      props.push({ k: 'n', x: hx - 14 - k * 8, y: fy - 4 - k * 24, s: 1.1, r: -12 + Math.sin(k * 6) * 10, op: Math.min(1, k / .15) * (1 - smooth((k - .6) / .4)), c: i % 2 ? '#3ef0d0' : '#fff6c8' });
    }
    return { qy: 1 - .012 * b, props };
  } },
  // kokken smaker på sleiva: «Mmm!»
  taste: { dur: 2600, fn(o, u) {
    const e = env(u, .2, .22), hx = o.hx ?? 50, fy = FY(o);
    hand(o, 'RH', [hx + 9, fy + 9], e, 3); o.thumb = null; o.straight = false;
    o.tilt = (o.tilt || 0) - 3 * e;
    if (e > .5) face(o, u > .45 ? 'content' : 'oh', 1);
    const props = u > .45 && u < .95 ? [rise('Mmm!', hx - 12, fy - 10, (u - .45) / .5, { up: 10 })] : [];
    return { props };
  } },
  // rulleskøyter: ruller litt fram og tilbake med armene ut for balansen
  skate: { dur: 2600, fn(o, u, loc) {
    const e = env(u, .15), by = o.by || 0, ph = Math.sin(u * TAU * 1.5) * e;
    hand(o, 'LH', [28, 58 + by], e, 3); hand(o, 'RH', [72, 58 + by], e, 3); o.thumb = null; o.straight = e > .6;
    o.LF = [44, 95]; o.RF = [56, 95];
    if (e > .4) face(o, 'happy', 1);
    o.lx = lerp(o.lx || 0, ph * 1.6, e);
    return { dx: .09 * ph, lean: -5 * Math.cos(u * TAU * 1.5) * e };
  } },
  // vugger babyen i bæreselen
  babyrock: { dur: 3000, fn(o, u, loc) {
    const e = env(u, .2), by = o.by || 0, sw = Math.sin(loc / 1000 * TAU * .9) * e;
    hand(o, 'LH', [43, 66 + by], e); hand(o, 'RH', [57, 66 + by], e); o.thumb = null; o.straight = false;
    o.tilt = (o.tilt || 0) + 5 * e; o.ly = lerp(o.ly || 0, 1.6, e);
    if (e > .5) face(o, 'content', 1);
    const props = u > .4 && u < .9 ? [{ k: 'h', x: 50 + 6 * Math.sin(u * 9), y: 48 + by - 16 * (u - .4) / .5, s: .9, op: Math.min(1, (u - .4) / .1) * (1 - smooth((u - .7) / .2)) }] : [];
    return { lean: 2.4 * sw, props };
  } },
  // letter på hatten (Sir Hops, kaptein, Nana Rose …) og bukker lett
  tiphat: { dur: 2200, fn(o, u) {
    const hx = o.hx ?? 50, by = o.by || 0, e = env(u, .22, .25);
    hand(o, 'RH', [hx + 20, 15 + by], e, 6);
    o.straight = false; o.thumb = null;
    const b = pulse(u, .3, .75);
    o.by = by + 2.4 * b; o.tilt = (o.tilt || 0) + 6 * b;
    if (e > .4) { o.face = 'smile'; o.wink = b > .5 ? 1 : 0; }
    return { qy: 1 - .02 * b };
  } },
  salute: { dur: 2000, fn(o, u) {
    const hx = o.hx ?? 50, fy = FY(o), pre = pulse(u, 0, .14);
    const e = seg(u, .12, .2) * (1 - seg(u, .72, .84));
    o.by = (o.by || 0) + 1.2 * pre - 1.1 * e;
    hand(o, 'RH', [hx + 10.5, fy - 6.5], e, 3);
    if (e > .4) o.fr = 'R';
    o.straight = false; o.thumb = null;
    o.ly = lerp(o.ly || 0, -.5, e);
    if (e > .5) face(o, 'flat', 1);
    if (u > .84 && u < .96) { o.face = 'smile'; o.wink = 1; }
    return { qy: 1 + .02 * e };
  } },
  // tyggegummi: blåser en rosa boble som vokser … og spretter i fjeset
  gum: { dur: 3400, fn(o, u, loc) {
    const by0 = o.by || 0, hx = o.hx ?? 50, fy = FY(o);
    const pop = .62, blow = u < pop;
    const r = blow ? 1.6 * seg(u, .08, .18) + 6.8 * seg(u, .22, pop) * (1 + .03 * Math.sin(loc / 1000 * TAU * 2)) : 0;
    if (blow && u > .06) { o.gum = qz(r, .2); o.face = 'whistle'; o.wink = 0; }
    gaze(o, 0, 1.3, win(u, .1, .2, pop, pop + .02), .2);
    const hit = pulse(u, pop, pop + .08);
    o.by = by0 + 1.3 * hit;
    if (!blow && u < .76) { o.face = 'squeeze'; o.wink = 0; }
    const wp = win(u, .72, .78, .84, .9);
    hand(o, 'RH', [hx + 3, fy + 3.5], wp, 6); if (wp > .3) o.fr = 'R';
    if (u > .76 && u < .97) o.face = 'giggle';
    const props = [];
    const k = (u - pop) / .12;
    if (k > 0 && k < 1) for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + .4; props.push({ k: 'd', x: hx + .6 + Math.cos(an) * (6 + 7 * k), y: fy + 5 + Math.sin(an) * (5 + 6 * k), r: 1.6 * (1 - .5 * k), c: '#ff8fc8', op: 1 - k }); }
    return { qy: 1 - .05 * hit, qx: 1 + .03 * hit, props };
  } },
  // sparker en usynlig småstein og ser den fly
  pebble: { dur: 2900, fn(o, u, loc, a) {
    const s = a.data.s || 1, kF = side(s, 'RF', 'LF'), by0 = o.by || 0;
    const wu = win(u, .2, .28, .32, .35), kk = pulse(u, .33, .46);
    const F0 = o[kF] || (s > 0 ? [57, 95] : [43, 95]);
    o[kF] = [F0[0] + s * (-3 * wu + 9 * kk), F0[1] - 2 * wu - 6.5 * kk];
    hand(o, side(s, 'LH', 'RH'), [50 - s * 21, 60 + by0], kk, 3);
    const look = win(u, .04, .14, .34, .4);
    gaze(o, s * .8, 2.2, look, .4);
    const k = clamp01((u - .4) / .4), fly = u > .4 && u < .9;
    if (fly) gaze(o, s * 2.2 * seg(u, .4, .56), -.9 * Math.sin(Math.PI * Math.min(1, k * 1.15)) + 1.1 * k, env(u, .4, .1), 1);
    if (fly) face(o, u < .72 ? 'oh' : 'happy', 1); else if (u > .9 && u < .97) face(o, 'happy', 1);
    const props = [];
    if (u < .42) props.push({ k: 'p', x: 50 + s * 12, y: 96.5, op: seg(u, .02, .1) });
    else if (u < .9) {
      const kk2 = Math.min(1, k * 1.15), bounce = k > .87 ? (k - .87) / .13 : 0;
      props.push({ k: 'p', x: 50 + s * (13 + 72 * (k < .87 ? k / .87 : 1) + 6 * bounce), y: 96 - 30 * Math.sin(Math.PI * Math.min(1, kk2)) - 3 * Math.sin(Math.PI * bounce), op: 1 - seg(u, .8, .9) });
    }
    return { props };
  } },
  // hendene på ryggen og vipper på tærne, plystrer uskyldig
  rock: { dur: 3300, fn(o, u, loc) {
    const e = env(u, .14, .16), by0 = o.by || 0;
    hand(o, 'LH', [43.5, 70 + by0], e); hand(o, 'RH', [56.5, 70 + by0], e); if (e > .5) o.back = 'B';
    o.straight = false; o.thumb = null;
    const r = Math.sin(loc / 1000 * TAU * 1.1) * smooth((u - .12) / .1) * (1 - smooth((u - .8) / .1));
    face(o, 'whistle', e, .4); o.ly = lerp(o.ly || 0, -1, e); o.lx = lerp(o.lx || 0, .8 * Math.sin(u * TAU), e);
    return { qy: 1 + .022 * Math.max(0, r) * e, lean: -.8 * r * e };
  } },
  // ser ned på skoene sine og vrikker på dem
  shoes: { dur: 2300, fn(o, u, loc, a) {
    const s = a.data.s || 1, e = env(u, .18, .2);
    gaze(o, .3 * s, 2.4, e, 1); o.tilt = (o.tilt || 0) + 4 * s * e; o.by = (o.by || 0) + .8 * e;
    const wg = Math.sin(loc / 1000 * TAU * 2) * smooth((u - .25) / .1) * (1 - smooth((u - .7) / .1));
    o.LF = [(o.LF || [43, 95])[0] - 1.8 * Math.max(0, wg), (o.LF || [43, 95])[1]];
    o.RF = [(o.RF || [57, 95])[0] + 1.8 * Math.max(0, -wg), (o.RF || [57, 95])[1]];
    if (e > .4) o.face = u < .5 ? 'oh' : 'happy';
  } },
  // ler for seg selv: kommer på noe, hånda for munnen, skuldrene rister
  giggle: { dur: 2300, fn(o, u, loc, a) {
    const s = a.data.s || 1, hx = o.hx ?? 50, fy = FY(o);
    gaze(o, s * 1.6, -1, win(u, 0, .1, .2, .28));
    const e2 = win(u, .18, .3, .74, .86);
    hand(o, side(s, 'RH', 'LH'), [hx + s * 2.5, fy + 6.2], e2, 6); if (e2 > .35) o.fr = side(s, 'R', 'L');
    o.straight = false; o.thumb = null;
    if (e2 > .3) { o.face = 'giggle'; o.wink = 0; } else if (u < .2 && u > .06) o.face = 'oh';
    const shk = Math.sin(loc / 1000 * TAU * 7) * e2;
    return { qy: 1 + .016 * shk, lean: s * 2 * e2 };
  } },
  // nyser: «a… a… ATSJO!», så gnir den seg på nesa
  sneeze: { dur: 2700, fn(o, u, loc) {
    const by0 = o.by || 0, hx = o.hx ?? 50, fy = FY(o);
    const b = seg(u, .06, .48), ah = win(u, .06, .14, .48, .51), hit = pulse(u, .5, .62);
    if (ah > .3) { o.face = 'ahh'; o.mouth = .3 + .7 * b + .15 * Math.sin(loc / 1000 * TAU * 3) * ah; o.wink = 0; o.thumb = null; }
    o.ly = lerp(o.ly || 0, -1.4, ah * b); o.by = by0 - 1.6 * ah * b + 3 * hit; o.tilt = (o.tilt || 0) - 3 * ah * b;
    hand(o, 'LH', [36, 64 + by0], ah * .6); hand(o, 'RH', [64, 64 + by0], ah * .6);
    if (hit > .15) face(o, 'squeeze', 1);
    const rb = win(u, .64, .7, .8, .88);
    hand(o, 'RH', [hx + 3.6, fy + 4], rb, 6); if (rb > .3) o.fr = 'R';
    if (rb > .4) face(o, 'awk', 1);
    const props = [], k = (u - .52) / .2;
    if (k > 0 && k < 1) for (let i = 0; i < 6; i++) props.push({ k: 'd', x: hx + (i - 2.5) * (2.4 + 5 * k), y: fy + 7 + k * (6 + (i % 3) * 3), r: 1.1, c: '#e8f6ff', st: 1, op: 1 - k });
    return { qy: 1 - .05 * hit, dy: .012 * hit, props };
  } },
  // ── fargepersonlighet ──
  tap: { dur: 2300, fn(o, u, loc) {          // rød: hender i siden, vipper utålmodig på foten
    const e = env(u, .16), by = o.by || 0;
    hand(o, 'LH', [38.5, 63 + by], e); hand(o, 'RH', [61.5, 63 + by], e);
    const tap = Math.max(0, Math.sin(loc / 1000 * TAU * 2.2)) * smooth((u - .15) / .1) * (1 - smooth((u - .8) / .1));
    o.RF = [57 + e * 1.5, 95 - tap * 3.4]; o.thumb = null;
    if (e > .5) o.face = 'grumpy'; o.lx = lerp(o.lx || 0, -1.2, e);
  } },
  bounce: { dur: 1300, fn(o, u) {          // gul: to små glade hopp
    const e = env(u, .08), h = Math.abs(Math.sin(u * TAU)) * 5.5 * e, by = o.by || 0;
    hand(o, 'LH', [34, 66 + by], e); hand(o, 'RH', [66, 66 + by], e);
    lift(o, h); o.LH = [o.LH[0], o.LH[1] - h * .4]; o.RH = [o.RH[0], o.RH[1] - h * .4];
    o.face = 'happy'; o.thumb = null;
  } },
  calm: { dur: 2600, fn(o, u) {             // grønn: lukker øynene fornøyd
    const e = env(u, .2); if (e > .4) o.face = 'content'; o.tilt = (o.tilt || 0) + 4 * e;
  } },
  // lilla: ser drømmende opp, tankeprikker stiger og blir til et lite hjerte
  dream: { dur: 3000, fn(o, u) {
    const e = env(u, .2), hx = o.hx ?? 50, fy = FY(o);
    o.ly = lerp(o.ly || 0, -2.2, e); o.lx = lerp(o.lx || 0, .9, e); o.hx = (o.hx ?? 50) + e;
    if (e > .3) o.face = 'dreamy';
    if (u > .48 && u < .6) o.blink = 1;
    const out = 1 - seg(u, .78, .9), props = [];
    [[.24, 12, -13, 1.3], [.32, 17, -19, 1.8], [.4, 22, -26, 2.3]].forEach(([t, x, y, r]) => { const k = seg(u, t, t + .06) * out; if (k > .02) props.push({ k: 'd', x: hx + x, y: fy + y, r, c: '#f1e6ff', st: 1, op: k }); });
    const kh = seg(u, .48, .58) * out;
    if (kh > .02) props.push({ k: 'h', x: hx + 27, y: fy - 36 + 1.5 * Math.sin(u * 14), s: .9 + .2 * kh, op: kh });
    return { props };
  } },
  // nakkerull med lukkede øyne
  neck: { dur: 2500, fn(o, u, loc, a) {
    const s = a.data.s || 1, e = env(u, .14, .14), th = TAU * seg(u, .12, .88);
    const x = Math.sin(th) * s, y = (1 - Math.cos(th)) / 2;
    o.hx = (o.hx ?? 50) + 2.6 * x * e; o.tilt = (o.tilt || 0) + 11 * x * e; o.by = (o.by || 0) + 1.4 * y * e;
    o.ly = lerp(o.ly || 0, 1.4 * y - .4, e);
    if (e > .3) o.face = 'content';
  } },
  // sidebøy: armene over hodet, len til den ene siden og så den andre
  sidebend: { dur: 2700, fn(o, u, loc, a) {
    const s = a.data.s || 1, up = env(u, .18, .18);
    hand(o, 'LH', [45, 5], up, 6); hand(o, 'RH', [55, 5], up, 6); o.straight = up > .7; o.thumb = null; o.wink = 0;
    o.LF = lerpP(o.LF || [43, 95], [40.5, 95], up); o.RF = lerpP(o.RF || [57, 95], [59.5, 95], up);
    const b = s * (7.5 * win(u, .2, .36, .44, .56) - 7.5 * win(u, .48, .62, .7, .84));
    if (up > .5) o.face = 'content';
    o.tilt = (o.tilt || 0) + b * .5;
    return { lean: b };
  } },
  // tøyer ned mot tærne og opp igjen
  toes: { dur: 2400, fn(o, u, loc) {
    const by0 = o.by || 0, pre = pulse(u, 0, .2), dn = win(u, .16, .36, .62, .84);
    o.by = by0 - 1.4 * pre + 9 * dn + .8 * Math.sin(loc / 1000 * TAU * 3) * win(u, .38, .42, .58, .62);
    hand(o, 'LH', [35, 46 + by0], pre * .8, 3); hand(o, 'RH', [65, 46 + by0], pre * .8, 3);
    hand(o, 'LH', [45, 90], dn, 4); hand(o, 'RH', [55, 90], dn, 4);
    o.straight = false; o.thumb = null; o.wink = 0;
    o.ly = lerp(o.ly || 0, 2.4, dn);
    if (dn > .5) o.face = 'strain'; else if (u > .84 && u < .97) o.face = 'happy';
  } },
  thumb: { dur: 1900, fn(o, u) {            // oransje: tommel opp og et kjekt blunk
    const e = env(u, .2), by = o.by || 0;
    hand(o, 'RH', [71, 49 + by], e);
    if (e > .55) { o.thumb = 'R'; if (u > .3 && u < .72) o.wink = 1; o.face = 'smile'; }
  } },
  // ── spesialfigurenes signatur ──
  conduct: { dur: 2600, fn(o, u, loc) {      // dirigenten dirigerer
    const e = env(u, .16), w = loc / 1000 * TAU * 2.2, by = o.by || 0;
    hand(o, 'RH', [70 + Math.sin(w) * 5, 26 + Math.cos(w) * 6], e, 4);
    hand(o, 'LH', [31 - Math.sin(w) * 2, 44 + Math.cos(w) * 3], e);
    o.by = by - Math.abs(Math.sin(w)) * 1.3 * e; o.lx = lerp(o.lx || 0, .8, e); o.ly = lerp(o.ly || 0, -.7, e);
    o.thumb = null; if (e > .4) o.face = 'happy';
  } },
  bow: { dur: 2600, fn(o, u) {               // dirigenten bukker (hånda på magen, stokken ut)
    const e = env(u, .2, .22), by0 = o.by || 0, dn = win(u, .26, .38, .6, .74);
    hand(o, 'LH', [51, 62 + by0], e, 3); hand(o, 'RH', [80, 52 + by0], e, 5); o.straight = false; o.thumb = null;
    o.by = (o.by || 0) + 5 * dn; o.ly = lerp(o.ly || 0, 2.4, dn); o.hx = (o.hx ?? 50) - .5 * dn;
    if (dn > .4) o.face = 'content'; else if (e > .4) o.face = 'happy';
    return { qy: 1 - .03 * dn };
  } },
  shush: { dur: 2400, fn(o, u, loc, a) {     // dirigenten: «hysj!» – fingeren for munnen, ser seg om
    const e = env(u, .16, .18), hx = o.hx ?? 50, fy = FY(o), s = a.data.s || 1;
    hand(o, 'LH', [hx - 1, fy + 5.4], e, 6); if (e > .35) o.fr = 'L'; o.straight = false; o.thumb = null;
    gaze(o, 2 * s, .2, win(u, .2, .28, .44, .5)); gaze(o, -2 * s, .2, win(u, .48, .56, .72, .8));
    if (e > .4) face(o, 'flat', 1);
  } },
  flex: { dur: 1700, fn(o, u) {              // bæreren viser musklene
    const e = env(u, .2), by = o.by || 0;
    hand(o, 'LH', [26, 33], e, 3); hand(o, 'RH', [74, 33], e, 3);
    o.straight = false; o.thumb = null; o.by = by + 1.2 * e;
    if (e > .6) o.face = 'strain'; else if (e > .2) o.face = 'happy';
  } },
  press: { dur: 2600, fn(o, u) {             // bæreren løfter en usynlig vektstang over hodet, to ganger
    const e = env(u, .16, .16), by0 = o.by || 0;
    const up = seg(u, .22, .34) - seg(u, .42, .52) + seg(u, .56, .68) - seg(u, .74, .84);
    hand(o, 'LH', [31, 37 - 29 * up], e, 4); hand(o, 'RH', [69, 37 - 29 * up], e, 4);
    o.straight = up > .85; o.thumb = null;
    o.by = by0 + 1.6 * (1 - up) * e - .8 * up;
    if (e > .4) o.face = up > .3 ? 'strain' : 'flat';
    if (u > .86 && u < .97) o.face = 'happy';
  } },
  flip: { dur: 1150, fn(o, u, loc, a) {       // akrobaten tar en liten salto
    const s = (a.data && a.data.s) || 1;
    if (u < .2) { const v = u / .2; o.by = (o.by || 0) + Math.sin(Math.PI * v * .5) * 3.5; hand(o, 'LH', [32, 62], smooth(v)); hand(o, 'RH', [68, 62], smooth(v)); o.shadowK = 1 - .5 * smooth(v); return; }
    if (u < .8) {
      const v = (u - .2) / .6, h = Math.sin(Math.PI * v);
      o.LH = [30, 40]; o.RH = [70, 40]; o.LF = [44, 90]; o.RF = [56, 90]; o.face = 'happy'; o.shadowK = .5 - .45 * h; o.thumb = null; o.wink = 0;
      return { dy: -.2 * h, rot: s * 360 * smooth(v) };
    }
    const v = (u - .8) / .2, q = Math.sin(Math.PI * v);
    o.by = (o.by || 0) + 2.4 * q; hand(o, 'LH', [24, 30], 1 - smooth(v)); hand(o, 'RH', [76, 30], 1 - smooth(v)); o.straight = v < .4;
    o.shadowK = .5 + .5 * smooth(v); o.face = 'happy';
    return { qx: 1 + .05 * q, qy: 1 - .07 * q };
  } },
  stand: { dur: 2900, fn(o, u, loc, a) {     // akrobaten står på hendene og sprer beina
    const s = a.data.s || 1, by0 = o.by || 0;
    const pre = pulse(u, 0, .18), arms = win(u, .06, .16, .84, .96);
    o.by = by0 + 3 * pre;
    hand(o, 'LH', [35, 5], arms, 5); hand(o, 'RH', [65, 5], arms, 5); o.straight = arms > .7; o.thumb = null; o.wink = 0;
    const r1 = seg(u, .16, .32), r2 = seg(u, .68, .84);
    const legs = Math.sin(loc / 1000 * TAU * 1.6) * win(u, .36, .42, .6, .66), apart = win(u, .32, .4, .62, .68);
    o.LF = [43 - 5 * apart + 3 * legs, 95]; o.RF = [57 + 5 * apart + 3 * legs, 95];
    o.shadowK = 1 - .75 * win(u, .14, .24, .76, .86);
    if (u > .1 && u < .92) o.face = 'happy';
    const rot = u < .84 ? s * 180 * (r1 + r2) : 0;
    const tw = pulse(u, .16, .32) + pulse(u, .68, .84);
    return { rot, dy: -.05 * tw, sc: 1 - .13 * tw };
  } },
  tada: { dur: 1700, fn(o, u) {              // sirkus: «ta-da!»
    const e = env(u, .2), by = o.by || 0;
    hand(o, 'LH', [11, 42], e); hand(o, 'RH', [89, 42], e);
    o.straight = e > .7; o.by = by - 1.2 * e; o.thumb = null;
    if (e > .4) o.face = u < .6 ? 'open' : 'happy';
  } },
  juggle: { dur: 3400, fn(o, u, loc) {       // sirkus sjonglerer med tre baller over hodet
    const e = env(u, .14, .14), by0 = o.by || 0, P = 900, t = loc / P;
    const bl = Math.sin(t * TAU), bal = seg(u, .1, .18) * (1 - seg(u, .84, .92));
    hand(o, 'LH', [29, 57 + by0 - 4 * Math.max(0, bl) * bal], e, 3); hand(o, 'RH', [71, 57 + by0 - 4 * Math.max(0, -bl) * bal], e, 3);
    o.straight = false; o.thumb = null; o.wink = 0;
    o.ly = lerp(o.ly || 0, -1.6, e); o.lx = lerp(o.lx || 0, 1.4 * Math.sin(t * TAU / 2), e * bal);
    if (e > .4) o.face = 'happy';
    const props = [];
    if (bal > .02) {
      const C = ['#ff6b6b', '#ffd23f', '#4dabf7'];
      for (let i = 0; i < 3; i++) {
        const ph = ((t / 1.5 + i / 3) % 1 + 1) % 1, k = ph < .5 ? ph / .5 : (ph - .5) / .5, ltr = ph < .5;
        const x = ltr ? 29 + 42 * k : 71 - 42 * k, y = 53 + by0 - 58 * Math.sin(Math.PI * k);
        props.push({ k: 'b', x, y, r: 4.3 * bal, c: C[i] });
      }
    }
    return { props };
  } },
  // ── hindringer ──
  nod: { dur: 2400, fn(o, u) {              // sovende: nikker litt dypere
    o.nod = 6 * Math.sin(Math.PI * u) * env(u, .3);
  } },
  snore: { dur: 3800, fn(o, u) {             // sovende: snørrboble som vokser og krymper i takt … og spretter
    const pop = .8, r = u < pop ? 1.2 + 4.6 * (.5 - .5 * Math.cos(TAU * 2 * seg(u, .05, pop) * 1.08)) * seg(u, .04, .12) : 0;
    o.nod = 2 * Math.sin(TAU * 2 * u) * env(u, .2);
    const props = [];
    // ansiktet til den sovende (sleepPose: hx 49, by 10, hodet vippet ~9° rundt halsen)
    const nx = 52.6 + r * .75, ny = 44.6 + r * .25;
    if (r > .3) props.push({ k: 's', x: nx, y: ny, r });
    const k = (u - pop) / .1; if (k > 0 && k < 1) for (let i = 0; i < 5; i++) { const an = i / 5 * TAU; props.push({ k: 'd', x: 55 + Math.cos(an) * (3 + 5 * k), y: 45 + Math.sin(an) * (3 + 4 * k), r: .9, c: '#cfe9ff', op: 1 - k }); }
    return { props, qy: 1 - .02 * pulse(u, pop, pop + .08) };
  } },
  turnover: { dur: 5200, fn(o, u) {          // sovende: snur seg (hodet over på den andre siden), mumler, snur tilbake
    const w = win(u, .08, .24, .78, .94), wr = pulse(u, .08, .26) + pulse(u, .78, .96);
    o.nod = (o.nod || 0) - 17 * w;
    const k = (u - .36) / .32;
    return { lean: -2.2 * w + 1.2 * wr, qx: 1 + .03 * wr, props: k > 0 && k < 1 ? [rise('mm…', 33, 38, k, { up: 10, s: .55, dx: -3 })] : null };
  } },
  mumble: { dur: 2600, fn(o, u, loc) {       // sovende drømmer om mat: «nam nam …»
    o.nod = 1.4 * Math.sin(loc / 1000 * TAU * 2.6) * win(u, .15, .25, .65, .8);
    const k = (u - .18) / .6;
    return { props: k > 0 && k < 1 ? [rise('nom…', 66, 50, k, { up: 12, s: .55, dx: 4 })] : null };
  } },
  stomp: { dur: 1500, fn(o, u) {            // sta: tramper i bakken, ser sur ut
    const e = env(u, .12);
    const st = Math.max(0, Math.sin(u * TAU * 2)) * e;
    o.RF = [60, 95 - st * 5.5]; o.by = (o.by || 0) + (1 - st) * e * .8;
    o.face = 'stubborn';
    const hit = Math.max(0, -Math.sin(u * TAU * 2)) * e;
    return { dy: .006 * hit };
  } },
  huff: { dur: 2100, fn(o, u, loc, a) {      // sta: puster inn, fnyser damp ut av ørene, nesa i været
    const s = a.data.s || 1, hx = o.hx ?? 50, hy = 29 + (o.by || 0);
    const inh = win(u, .06, .26, .3, .36), hf = pulse(u, .32, .46), up = win(u, .44, .54, .8, .92);
    o.by = (o.by || 0) - 1.6 * inh + 1.2 * hf;
    o.ly = lerp(o.ly || 0, -1.3, up); o.lx = lerp(o.lx || 0, -1.6 * s, up); o.hx = (o.hx ?? 50) - 1.6 * s * up; o.tilt = (o.tilt || 0) - 5 * s * up;
    const props = [], k = (u - .32) / .34;
    if (k > 0 && k < 1) for (const d of [-1, 1]) props.push({ k: 'f', x: hx + d * (18 + 9 * k), y: hy - 4 - 8 * k, r: 2 + 3 * k, op: Math.min(1, k / .15) * (1 - smooth((k - .5) / .5)) });
    return { qx: 1 - .02 * inh + .04 * hf, props };
  } },
  away: { dur: 3200, fn(o, u, loc, a) {      // sta: snur hodet demonstrativt bort, kikker tilbake – «hmf!» – bort igjen
    const s = a.data.s || 1, w = win(u, .08, .2, .82, .94), pk = win(u, .46, .5, .62, .66);
    o.hx = (o.hx ?? 50) - 3 * s * w + 1.6 * s * pk; o.lx = lerp(o.lx || 0, -2.2 * s * (1 - pk) + 2 * s * pk, w);
    o.ly = lerp(o.ly || 0, -.6 * (1 - pk), w); o.tilt = (o.tilt || 0) - 6 * s * w * (1 - .6 * pk);
    return { lean: -1.6 * s * w };
  } },
  // ── nye figurer ──
  balloon: { dur: 2700, fn(o, u, loc, a) {   // reisende: ser opp på ballongen sin, smiler, vinker litt til den
    const e = win(u, .08, .22, .78, .92);
    gaze(o, 1.6, -2.2, e, .8); o.tilt = (o.tilt || 0) + 5 * e;
    face(o, u > .3 && u < .7 ? 'happy' : 'smile', e);
    const wv = win(u, .3, .4, .6, .7), sw = Math.sin(loc / 1000 * TAU * 3);
    hand(o, 'LH', [33 + sw * 2.4, 40 + (o.by || 0)], wv, 3);
    return { lean: 1.4 * e };
  } },
  whistle: { dur: 1900, fn(o, u, loc, a) {   // vakta blåser i fløyta mot en som tuller («tweet!»), ser streng ut
    const nx = a.data.nx || 0, ny = a.data.ny || 0, e = win(u, .06, .16, .82, .94), bl = win(u, .2, .26, .62, .7);
    gaze(o, nx * 2, ny * 1.5, e, 1);
    o.whistle = bl > .5 ? 1 : 0;
    face(o, 'stubborn', e, .3);
    const props = [];
    for (const t0 of [.24, .42]) {
      const k = (u - t0) / .3;
      if (k > 0 && k < 1) props.push({ k: 't', txt: 'tweet!', x: 50 + (nx >= 0 ? 24 : -24) + nx * 8 * k, y: 30 - 12 * k + ny * 4, s: .5, r: nx >= 0 ? -8 : 8, op: Math.min(1, k / .15) * (1 - smooth((k - .6) / .4)), c: '#e9f6ff' });
    }
    return { lean: nx * 2.4 * e, qy: 1 - .02 * bl, props };
  } },
  gstern: { dur: 2800, fn(o, u, loc, a) {    // vakta speider strengt til begge sider
    const e = env(u, .15), s2 = a.data.s || 1, k = Math.sin(u * TAU) * s2;
    gaze(o, 2.1 * k, -.2, e, 1.2); o.tilt = (o.tilt || 0) + 2 * k * e;
    face(o, 'stubborn', e * (u > .4 && u < .6 ? 1 : 0), .5);
  } },
  twirl: { dur: 2300, fn(o, u, loc) {         // paraplyen snurres (og figuren ser opp på den)
    const e = win(u, .08, .2, .8, .92);
    o.umbSpin = Math.round(seg(u, .1, .88) * 2 * 20) / 20;
    gaze(o, .6, -1.9, e, .6); face(o, 'happy', e, .4);
    return { lean: Math.sin(u * TAU * 1.5) * 1.6 * e };
  } },
  cpeek: { dur: 2300, fn(o, u) {            // i kassa: kikker over kanten, til sidene
    const e = env(u, .2), s = Math.sin(u * TAU);
    o.lx = 1.8 * s * e; o.hx = 50 + 2.2 * s * e; o.cby = -2.2 * e;
  } },
  cduck: { dur: 2300, fn(o, u, loc) {        // i kassa: dukker ned så bare øynene titter over kanten – og spretter opp
    const dn = win(u, .1, .26, .54, .64), up = pulse(u, .6, .8);
    o.cby = 13 * dn - 3.5 * up;
    o.lx = 1.8 * Math.sin(loc / 1000 * TAU * .9) * win(u, .26, .32, .48, .54);
    if (up > .2 || (u > .8 && u < .95)) o.face = 'happy';
    return { qy: 1 + .03 * up };
  } },
};

// ───────── menyen ─────────
// [navn, vekt, fargevekter [rød, gul, grønn, blå, lilla, oransje], krav]
// Fargepersonlighet: rød energisk (dans, sprellemann), gul glad (nynner, vinker), grønn rolig (tøying, speide),
// blå nysgjerrig (ser seg om, kikker), lilla drømmende (gjesp, drømmer), oransje kjekk (tommel, honnør, tyggis).
const MENU = [
  ['yawn', 1, [.8, .8, 1, 1, 2.4, .8]], ['bigyawn', .7, [.8, .7, 1.5, .9, 2.4, .8]], ['stretch', .8, [1, 1, 2, 1, 1.2, 1]],
  ['wave', 1.3, [1, 2.2, 1, 1, 1, 1], 'friend'], ['scratch', .9], ['look', 1, [1, 1, 1, 1.8, 1, 1], 'any'], ['shoe', .5],
  ['hop', .7, [1.8, 1.6, .6, 1, .6, 1]], ['peek', .6, [1, 1, 1, 1.6, 1, 1.2]], ['around', .4, [.5, .5, .5, 3, .5, .5]],
  ['tap', .3, [5, .3, .2, .5, .2, 1]], ['bounce', .3, [1, 5, .3, .5, .4, .8]], ['calm', .3, [.2, .5, 5, .6, 1, .5]],
  ['dream', .35, [.2, .4, .8, .5, 5, .4]], ['thumb', .3, [.6, .8, .3, .4, .3, 5]],
  ['bum', .6, [1.2, 1, .6, .8, .8, 1.8], 'hands'], ['nose', .7], ['sidebend', .6, [.8, .8, 2.4, .8, 1, .8]],
  ['toes', .5, [1, .8, 2.2, .8, .8, 1]], ['neck', .6, [.7, .8, 2.2, .8, 1.4, .8]], ['scan', .7, [.8, .8, .8, 2.6, .8, .8]],
  ['shade', .55, [.6, .6, 1.8, 2, .8, .8]], ['watch', .55, [2, .6, .8, .8, .6, 1.4]], ['knuckles', .55, [2.4, .6, .5, .7, .4, 1.4]],
  ['twiddle', .5, [.6, .8, 1.2, .8, 1.6, .8]], ['hum', .7, [.6, 2.6, 1, .8, 1.8, .8], 'hands'],
  ['dance', .6, [2.8, 1.6, .5, .8, .6, 1.2]], ['jacks', .45, [3, 1.2, .6, .8, .4, 1]], ['tiptoe', .6, [.8, .8, .8, 2.6, .8, .8], 'any'],
  ['hiccup', .2], ['shiver', .3], ['fan', .35, [1.6, .8, .6, .8, .8, 1.2]], ['wipe', .45, [1.4, .8, .8, .8, .8, 1.2]],
  ['rub', .5, [.5, .6, .8, .8, 2.8, .8]], ['strings', .55], ['count', .45, [.8, .8, 1, 1.4, .6, 1.6]],
  ['salute', .4, [1, 1, .8, 1, .6, 2]], ['hello', .7, [1, 2.4, 1, 1, 1, 1.4]], ['gum', .4, [1, 1, .6, .8, 1.4, 2.2]],
  ['pebble', .45, [1.6, .8, .6, 1, .6, 1.8]], ['rock', .55, [.6, .8, 1.6, .8, 1.2, 1], 'hands'],
  ['shoes', .45, [.8, .8, .8, 1.6, 1.2, .8]], ['giggle', .5, [1, 2, .8, .8, 1, 1.2]], ['sneeze', .25],
];
const SLEEP = [['nod', 1], ['snore', 1.1], ['turnover', .6], ['mumble', .6]];
const STUB = [['stomp', 1], ['huff', 1], ['away', 1]];
const CRATE = [['cpeek', 1], ['cduck', .8]];
const GUARD = [['gstern', 1], ['whistle', .45]];
const TRAV = [['balloon', 1.4], ['around', .5], ['yawn', .3], ['hop', .4]];
const SPECIAL = { conductor: [['conduct', 1.2], ['bow', .8], ['shush', .6]], bearer: [['flex', 1], ['press', 1]],
  acrobat: [['flip', 1], ['stand', 1]], circus: [['tada', .8], ['juggle', 1.3]] };
// figurer med pynt i hendene (stokk, ringer): ingen hender på ryggen / i lomma
const PROPHANDS = { conductor: 1, acrobat: 1 };
// sjeldne figurer: egne handlinger (resten av tiden som alle andre)
const RARE_MENU = { grandpa: [['cane', 1.6], ['look', .4]], dj: [['djbob', 1.8]], chef: [['taste', 1.6]], skates: [['skate', 1.6]], baby: [['babyrock', 1.5]],
  monocle: [['tiphat', 1.4]], captain: [['tiphat', 1], ['salute', 1]], flowerhat: [['tiphat', 1]], professor: [['tiphat', .8], ['count', .8]],
  helmet: [['tiphat', .7], ['flex', .7]], doctor: [['hello', 1]], twins: [['hello', 1]] };
// handlinger naboene gjerne ser på
const SHOW = { dance: 1, jacks: 1, juggle: 1, hiccup: 1, sneeze: 1, gum: 1, flip: 1, stand: 1, pebble: 1, hop: 1, tada: 1, press: 1, flex: 1, conduct: 1 };
export const IDLE_NAMES = Object.keys(ACTS);

// grunnliv: hender som fikler (mål relativt til hukningen by)
const HANDS = {
  back: by => ({ LH: [43.5, 70 + by], RH: [56.5, 70 + by], flag: 'back', elb: .6 }),
  pouch: by => ({ LH: [45.6, 64.6 + by], RH: [54.4, 64.6 + by], flag: 'pouch', elb: .5 }),
  cross: by => ({ LH: [61, 57 + by], RH: [39, 59 + by], elb: .75 }),
  clasp: by => ({ LH: [47.4, 69.5 + by], RH: [52.6, 69.5 + by], elb: .55 }),
  hipL: by => ({ LH: [38.5, 63 + by], elb: .85 }),
  hipR: by => ({ RH: [61.5, 63 + by], elb: .85 }),
};

export function createLife(opts = {}) {
  let s = (opts.seed || 1234567) >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const st = new Map();
  let nextPick = 1200, capR = 4.5, capAt = 0;
  let posAt = new Map();            // (r*64+c) -> kandidat, fra siste pick (naboer for blikk)
  // ── gags ──
  let gag = null, lastGag = '', lastT = 0;
  let nextGag = 6000 + rnd() * 4000;
  let calmK = 1;                    // rolig tomgang (brettet ber om få DOM-endringer): lengre pauser mellom ting
  const inGag = id => !!(gag && gag.who.has(id));
  // nær en gag: naboene (også på skrå) får ikke egne mikrohandlinger så lenge den varer
  const nearGag = (r, c) => { if (!gag) return false; for (const w of gag.who.values()) if (Math.abs(w.r - r) <= 1 && Math.abs(w.c - c) <= 1) return true; return false; };
  function endGag(T, aborted) {
    if (!gag) return;
    if (gag.bubble) { try { gag.bubble.close(); } catch (e) {} }
    for (const id of gag.who.keys()) { const a = st.get(id); if (a) a.cool = Math.max(a.cool || 0, T + 2200 + rnd() * 2500); }
    lastGag = gag.name; gag = null;
    nextGag = Math.max(nextGag, T + ((aborted ? 5000 : 2500) + rnd() * 4500) * calmK);
  }
  function gagAbort(T) {
    if (!gag) return;
    if (gag.abortAt == null) gag.abortAt = Math.max(T, gag.t0);
    if (gag.bubble) { try { gag.bubble.close(); } catch (e) {} gag.bubble = null; }
    for (const c of gag.cues) c.done = true;
  }
  // kandidat-par for en gag: A (starter) og naboene
  const usable = (c, T) => c && c.free && !c.sleep && !c.stubborn && !c.crate && !c.guard && !c.home && !c.umb && !inGag(c.id) && !(get(c.id, T).act) && T >= (get(c.id, T).cool || 0) - 1500;
  function gagOptions(A, at, T, only) {
    const out = [];
    const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dr, dc]) => at.get((A.r + dr) * 64 + A.c + dc)).filter(Boolean);
    for (const name in GAGS) {
      if (only && name !== only) continue;
      const D = GAGS[name];
      if (!only && name === lastGag) continue;
      if (A.kind === 'conductor' && name !== 'sneeze') continue;
      if (D.multi) {
        const N = nb.filter(n => usable(n, T));
        if (N.length) out.push({ name, A, B: N[0], N: N.slice(0, 3), w: D.w });
        continue;
      }
      for (const B of nb) {
        if (D.axis === 'h' && B.r !== A.r) continue;
        const bOk = D.sleeper ? (B.sleep && B.free !== false && !(get(B.id, T).act) && !inGag(B.id))
          : D.stubborn ? (B.stubborn && !(get(B.id, T).act) && !inGag(B.id))
          : usable(B, T) && B.kind !== 'conductor';
        if (!bOk) continue;
        if (D.ok && !D.ok(A, B)) continue;
        out.push({ name, A, B, w: D.w });
      }
    }
    return out;
  }
  function startGag(T, opt, force = {}) {
    const D = GAGS[opt.name];
    const g = { name: opt.name, t0: T, dur: D.dur, who: new Map(), cues: [], abortAt: null, bubble: null };
    const A = opt.A, B = opt.B;
    g.vert = B.r !== A.r; g.s = Math.sign(B.c - A.c) || 0;
    let settle = 0;
    const add = (c, role, other, idx = 0) => {
      const dx = other.c - c.c, dy = other.r - c.r, d = Math.hypot(dx, dy) || 1;
      g.who.set(c.id, { id: c.id, role, r: c.r, c: c.c, nx: dx / d, ny: dy / d, t: Math.sign(dx), idx, other: other.id });
      const a = get(c.id, T); a.act = null;
      // grunnlivet (hender på ryggen o.l.) glir tilbake først, så gagen starter fra grunnposen
      if (a.hs && a.hs.n) { setHands(a, null, T); settle = 420; }
    };
    add(A, 'A', B);
    if (D.multi) opt.N.forEach((n, i) => add(n, 'N', A, i));
    else add(B, 'B', A);
    g.t0 = T + settle;
    if (D.init) D.init(g, rnd);
    if (force.v) g.v = force.v;
    const cue = force.cue === false ? null : D.cue ? (force.cue === true ? forcedCue(D, g) : D.cue(g, rnd)) : null;
    if (cue) {
      const w = [...g.who.values()].find(x => x.role === cue.role);
      // boblen står over hodet: ingen boble hvis en annen deltaker står rett over (den ville dekket ansiktet)
      const covered = w && [...g.who.values()].some(x => x.c === w.c && x.r === w.r - 1);
      if (w && !covered) g.cues.push({ ...cue, id: w.id, done: false });
    }
    gag = g;
    return { name: g.name, ids: [...g.who.keys()] };
  }
  // testhjelp: boblen gagen ville fått (prøver noen trekk til den gir en)
  function forcedCue(D, g) { for (let i = 0; i < 40; i++) { const c = D.cue(g, rnd); if (c) return c; } return null; }
  // posen til en deltaker (kalles fra apply)
  const rotP = (p, deg) => { if (!deg) return p; const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), x = p[0] - 50, y = p[1] - 96; return [50 + x * cs - y * sn, 96 + x * sn + y * cs]; };
  const NUM = ['by', 'hx', 'lx', 'ly', 'tilt', 'mouth', 'nod', 'cby', 'hoodDown', 'startle', 'shadowK', 'gum', 'elb', 'ang', 'swing'];
  const DISC = ['face', 'wink', 'blink', 'thumb', 'vsign', 'straight', 'back', 'pouch', 'fr', 'watch'];
  function mixBack(o, base, w) {
    const by0 = base.by || 0, by1 = o.by || 0;
    for (const k of ['LH', 'RH', 'LF', 'RF']) {
      if (!o[k] && !base[k]) continue;
      const d = k === 'LH' ? [37, 74] : k === 'RH' ? [63, 74] : k === 'LF' ? [43, 95] : [57, 95], hk = k[1] === 'H';
      const a = base[k] || [d[0], d[1] + (hk ? by0 : 0)], b = o[k] || [d[0], d[1] + (hk ? by1 : 0)];
      o[k] = lerpP(a, b, w);
    }
    for (const k of NUM) if (o[k] != null || base[k] != null) {
      const def = k === 'hx' ? 50 : k === 'mouth' || k === 'shadowK' || k === 'elb' ? 1 : 0;
      o[k] = lerp(base[k] ?? def, o[k] ?? def, w);
    }
    if (w < .5) for (const k of DISC) o[k] = base[k];
  }
  function runGag(id, me, o, T, ex) {
    const g = gag, D = GAGS[g.name], loc = T - g.t0, u = loc / g.dur;
    if (u < 0) return;
    if (u >= 1) { endGag(T, false); return; }
    let w = 1;
    if (g.abortAt != null) { w = 1 - smooth((T - g.abortAt) / GAG_ABORT_MS); if (w <= 0) { endGag(T, true); return; } }
    for (const c of g.cues) if (!c.done && u >= c.u) {
      c.done = true;
      if (opts.onCue) { try { g.bubble = opts.onCue(c.id, c.text, c.ms) || null; } catch (e) { g.bubble = null; } }
    }
    const other = g.who.get(me.other);
    const body = (role, w2) => (D.body && w2 ? D.body(role, u, g) : null) || { dx: 0, dy: 0, lean: 0 };
    const bm = body(me.role, true), bo = other ? body(other.role, true) : null;
    const x = { t: me.t, nx: me.nx, ny: me.ny, idx: me.idx,
      // punkt i partnerens rute -> egne koordinater (partnerens lening/forflytning, så min egen, baklengs)
      P(px, py) {
        if (!other) return [px, py];
        const p = rotP([px, py], bo.lean || 0);
        p[0] += (other.c - me.c) * 100 + ((bo.dx || 0) - (bm.dx || 0)) * 100;
        p[1] += (other.r - me.r) * 100 + ((bo.dy || 0) - (bm.dy || 0)) * 100;
        return rotP(p, -(bm.lean || 0));
      } };
    const base = { ...o };
    let r = null;
    try { r = D.fn[me.role](o, u, loc, g, x); } catch (e) { r = null; }
    r = r || {};
    if (w < 1) mixBack(o, base, w);
    const dx = (r.dx || 0) + (bm.dx || 0), dy = (r.dy || 0) + (bm.dy || 0), lean = (r.lean || 0) + (bm.lean || 0);
    if (dx) ex.dx = (ex.dx || 0) + dx * w;
    if (dy) ex.dy = (ex.dy || 0) + dy * w;
    if (lean) ex.lean = (ex.lean || 0) + lean * w;
    if (r.qx) ex.qx = 1 + (r.qx - 1) * w;
    if (r.qy) ex.qy = 1 + (r.qy - 1) * w;
    if (r.zd) ex.zd = r.zd;
  }

  function get(id, T) {
    let a = st.get(id);
    if (!a) {
      a = { blinkAt: T + 400 + rnd() * 4200, blinkDur: 120, blink2: false, leanFrom: 0, leanTo: 0, leanT0: T, leanNext: T + rnd() * 7000,
        act: null, cool: T + 800 + rnd() * 5000,
        // grunnliv: W = vekt (0 under handlinger, gags, dra), gz = blikk, hs = hender, rk = vugging på tærne
        W: 0, gz: { p: null, n: null, t0: -1e9, at: T + 300 + rnd() * 3500, mode: '' }, hs: { p: null, n: null, t0: -1e9, at: T + 1500 + rnd() * 14000 },
        rk: null, rkAt: T + 4000 + rnd() * 14000 };
      st.set(id, a);
    }
    return a;
  }
  const counted = T => { let n = 0; for (const a of st.values()) if (a.act && a.act.counts && a.act.abortAt == null && T - a.act.t0 < a.act.dur) n++; return n; };

  // ── grunnliv ──
  // hender: p -> n over 420 ms. Snur midt i en overgang: tiden speiles (ingen sprang); et tredje mål venter til den er ferdig
  const HMS = 420;
  function setHands(a, name, T) {
    const h = a.hs; name = name || null;
    h.wantSet = false;
    if (h.n === name) return;
    const k = clamp01((T - h.t0) / HMS);
    if (k >= 1) { h.p = h.n; h.n = name; h.t0 = T; return; }
    if (h.p === name) { h.p = h.n; h.n = name; h.t0 = T - (1 - k) * HMS; return; }
    h.want = name; h.wantSet = true;
  }
  // blikk-mål: {lx, ly, hx (forskyvning), tilt} eller null (grunnposen). Overgangen startes fra der blikket er nå.
  function setGaze(a, tgt, T, mode, o, one) {
    const g = a.gz;
    g.p = curGaze(a, T, o); g.n = tgt; g.t0 = T; g.mode = mode || ''; g.one = !!one;
  }
  function curGaze(a, T, o) {
    const g = a.gz; if (!g.p && !g.n) return null;
    const B = { lx: o.lx || 0, ly: o.ly || 0, hx: 0, tilt: 0 }, P = g.p || B, N = g.n || B;
    // trinnene holdes under hopp-vernets grenser (øyne ≤ 1, hode ≤ 1,4 / tilt ≤ 3,5 per trinn): hvert trinn er én ny
    // tegning, aldri en fjær som tegner på nytt hvert bilde; hodet følger etter øynene på samme takt (felles bilder)
    // rolig tomgang (g.one): blikket hopper som et ekte øyekast, hodet følger i samme bilde (én ny tegning)
    const ne = g.one ? 1 : Math.max(1, Math.ceil(Math.max(Math.abs(N.lx - P.lx), Math.abs(N.ly - P.ly)) / 1)),
      nh = g.one ? 1 : Math.max(1, Math.ceil(Math.max(Math.abs(N.hx - P.hx) / 1.4, Math.abs(N.tilt - P.tilt) / 3.5)));
    const ke = stepE((T - g.t0) / (70 + ne * 25), ne), kh = N.hx === P.hx && N.tilt === P.tilt ? 1 : g.one ? ke : stepE((T - g.t0 - 40) / (120 + nh * 90), nh);
    if (ke >= 1 && kh >= 1) return g.n;
    return { lx: lerp(P.lx, N.lx, ke), ly: lerp(P.ly, N.ly, ke), hx: lerp(P.hx, N.hx, kh), tilt: lerp(P.tilt, N.tilt, kh) };
  }
  // myk overgang delt i n trinn (få ulike tegninger: SVG-en bygges sjelden på nytt)
  const stepE = (k, n) => (k <= 0 ? 0 : k >= 1 ? 1 : Math.round(smooth(k) * n) / n);
  function pickGazeTarget(a, id, T, info) {
    const R = rnd(), amp = info.reduced ? .6 : 1;
    const ptr = info.ptr;
    if (ptr) {
      const d = Math.hypot(ptr[0], ptr[1]);
      if (d < 3.4 && R < .75) return ptrGaze(ptr, amp, info);
    }
    const tl = info.reduced ? 0 : (rnd() < .3 ? (rnd() < .5 ? -1 : 1) * (1.5 + rnd() * 1.5) : 0);
    if (R < .3) return null;
    // sideblikk: ofte bare øynene, ellers følger hodet med
    if (R < .62) { const s = rnd() < .5 ? -1 : 1, m = [1.3, 1.7, 2.1][Math.floor(rnd() * 3)] * amp, hd = !info.reduced && rnd() < .55; return { lx: s * m, ly: qz((rnd() - .5) * .6 * amp, .3), hx: hd ? s * m * 1.05 : 0, tilt: hd ? tl + s * .8 : 0 }; }
    if (R < .7) return { lx: (rnd() - .5) * 1.4 * amp, ly: -1.3 * amp, hx: 0, tilt: tl };
    if (R < .75) return { lx: (rnd() - .5) * amp, ly: 1.5 * amp, hx: 0, tilt: tl };
    if (R < .79) return { lx: 0, ly: .6 * amp, hx: 0, tilt: tl };                      // ser på spilleren
    // en nabo
    const p = a.pos;
    if (p) {
      const dirs = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && posAt.get((p[0] + dr) * 64 + p[1] + dc)) dirs.push([dc, dr]);
      if (dirs.length) { const [dx, dy] = dirs[Math.floor(rnd() * dirs.length)], d = Math.hypot(dx, dy); return { lx: dx / d * 2 * amp, ly: dy / d * 1.5 * amp, hx: info.reduced ? 0 : dx / d * 2.2, tilt: tl * .5 + dx / d * 2 }; }
    }
    return null;
  }
  function ptrGaze(ptr, amp, info) {
    const d = Math.hypot(ptr[0], ptr[1]);
    if (d < .45) return { lx: 0, ly: .7 * amp, hx: 0, tilt: 0, cam: 1 };
    const an = Math.round(Math.atan2(ptr[1], ptr[0]) / (Math.PI / 4)) * (Math.PI / 4), m = d < 1.2 ? .75 : 1;
    const nx = Math.cos(an), ny = Math.sin(an);
    return { lx: qz(nx * 2 * m * amp, .1), ly: qz(ny * 1.5 * m * amp, .1), hx: info.reduced ? 0 : qz(nx * 2 * m, .5), tilt: qz(nx * 2, .5) };
  }
  function baseline(id, a, o, T, info, ex, busyNow) {
    // vekt: av under handling/gag/dra (raskt ned, rolig opp)
    const want = info.hush || busyNow || info.sleep ? 0 : 1;
    const dt = Math.min(60, Math.max(0, T - (a.bT ?? T))); a.bT = T;
    if (want < a.W) a.W = Math.max(want, a.W - dt / ABORT_MS);
    else if (want > a.W) a.W = Math.min(want, a.W + dt / 600);
    const W = stepE(a.W, 4);
    const lite = info.lite ? 2 : 1;
    // blikk
    const g = a.gz;
    if (!info.sleep) {
      const ptr = info.ptr;
      if (g.mode === 'ptr' && (!ptr || Math.hypot(ptr[0], ptr[1]) > 3.8)) g.at = Math.min(g.at, T + 250 + rnd() * 500);
      if (ptr && Math.hypot(ptr[0], ptr[1]) < 3.4) {
        // følger pekeren: nytt mål når retningen (8 retninger) endres, med en liten forsinkelse per figur
        const tg = ptrGaze(ptr, info.reduced ? .6 : 1, info), key = tg.lx + ',' + tg.ly;
        if (g.mode === 'ptr' && g.key !== key && T - g.t0 > 220) { if (!g.pend) g.pend = T + 60 + rnd() * 240; if (T >= g.pend) { g.pend = 0; setGaze(a, tg, T, 'ptr', o); g.key = key; g.at = T + 2500 + rnd() * 3000; } }
        else if (g.mode !== 'ptr' && T - g.t0 > 300 && rnd() < .04) { setGaze(a, tg, T, 'ptr', o); g.key = key; g.at = T + 2500 + rnd() * 3000; }
      }
      if (T >= g.at) {
        if (a.look && T < a.look.until) { setGaze(a, a.look.g, T, 'nb', o, info.calm); g.at = a.look.until; }
        else {
          a.look = null;
          const tg = pickGazeTarget(a, id, T, info);
          setGaze(a, tg, T, tg && tg.cam ? 'ptr' : '', o, info.calm);
          if (tg && info.ptr && Math.hypot(info.ptr[0], info.ptr[1]) < 3.4) { g.mode = 'ptr'; g.key = tg.lx + ',' + tg.ly; }
          g.at = T + (tg ? 1800 + rnd() * 3200 : 2400 + rnd() * 4400) * lite * (info.reduced ? 2.2 : 1) * (info.calm ? 1.8 : 1);
        }
      }
      if (a.look && T >= a.look.t && !a.look.on && W > .5) { a.look.on = true; setGaze(a, a.look.g, T, 'nb', o, info.calm); g.at = a.look.until; }
      const cg = curGaze(a, T, o);
      if (cg && W > 0) {
        o.lx = lerp(o.lx || 0, cg.lx, W); o.ly = lerp(o.ly || 0, cg.ly, W);
        if (!info.reduced) { o.hx = (o.hx ?? 50) + cg.hx * W; o.tilt = (o.tilt || 0) + cg.tilt * W; }
      }
    }
    if (info.reduced || info.sleep) return;
    // hender som fikler (bare frie figurer uten pynt i hendene)
    const h = a.hs;
    if (info.free && !info.stubborn && !info.crate && !info.guard && !info.umb && !info.home) {
      if (want === 0) { if (h.n) setHands(a, null, T); h.at = Math.max(h.at, T + 1500); }
      if (h.wantSet && T - h.t0 >= HMS) setHands(a, h.want, T);
      if (T >= h.at) {
        if (h.n) { setHands(a, null, T); h.at = T + (10000 + rnd() * 16000) * lite * (info.calm ? 2.2 : 1); }
        // presset maskin / rolig tomgang: færre nye fikle-hender (få nye tegninger)
        else if (info.lite) h.at = T + 4000 + rnd() * 6000;
        else if (info.calm && rnd() < .5) h.at = T + 6000 + rnd() * 9000;
        else {
          const R = rnd(), noBack = PROPHANDS[info.kind];
          const nm = R < .3 ? (noBack ? 'clasp' : 'back') : R < .55 ? (noBack ? 'hipL' : 'pouch') : R < .62 ? 'cross' : R < .82 ? 'clasp' : R < .91 ? 'hipL' : 'hipR';
          setHands(a, nm, T); h.at = T + (nm === 'cross' ? 1800 + rnd() * 1600 : 2500 + rnd() * 4500);
        }
      }
      const by = o.by || 0, u = (T - h.t0) / HMS;
      if (u >= 1 && !h.n) h.p = null;
      if (W > 0 && (h.p || h.n)) {
        const P = h.p ? HANDS[h.p](by) : {}, N = h.n ? HANDS[h.n](by) : {};
        const ends = ['LH', 'RH'].map(key => [P[key] || o[key] || (key === 'LH' ? DL(by) : DR(by)), N[key] || o[key] || (key === 'LH' ? DL(by) : DR(by))]);
        // så få trinn som mulig (hvert trinn = én ny tegning), men hvert under hopp-vernets grense
        const dist = Math.max(...ends.map(([f, t]) => Math.hypot(t[0] - f[0], t[1] - f[1])));
        const k = stepE(u, Math.max(3, Math.min(14, Math.ceil((dist + 4) / 3.2))));   // + buen (≤ 2,5 til siden)
        for (let j = 0; j < 2; j++) {
          const key = j ? 'RH' : 'LH', [from, to] = ends[j];
          if (from === to) continue;
          const p = lerpP(from, to, k), sg = key === 'LH' ? -1 : 1, arc = Math.sin(Math.PI * k) * 2.5;
          const q = [p[0] + sg * arc, p[1]];
          o[key] = lerpP(o[key] || (key === 'LH' ? DL(by) : DR(by)), q, W);
        }
        // hender på ryggen / i lomma: bestemt av hvor hendene faktisk er (så det aldri popper uavhengig av bevegelsen)
        for (const F of [P, N]) if (F.flag) {
          const near = Math.max(Math.hypot(o.LH[0] - F.LH[0], o.LH[1] - F.LH[1]), Math.hypot(o.RH[0] - F.RH[0], o.RH[1] - F.RH[1]));
          if (near < (F.flag === 'back' ? 6.5 : 2.4)) o[F.flag] = F.flag === 'back' ? 'B' : 1;
        }
        const e0 = P.elb ?? 1, e1 = N.elb ?? 1;
        if (e0 !== 1 || e1 !== 1) o.elb = qz(lerp(o.elb ?? 1, lerp(e0, e1, k), W), .05);
        if (k > 0 && k < 1) o.straight = false;
      }
    } else if (h.n || h.p) { h.p = h.n = null; }
    // vugger på tærne en liten stund (oftest med hendene på ryggen)
    if (info.free && !info.crate) {
      if (!a.rk && T >= a.rkAt && !info.calm) { a.rk = { t0: T, n: 2 + Math.floor(rnd() * 3), f: .8 + rnd() * .35 }; }
      if (a.rk) {
        const t = (T - a.rk.t0) / 1000 * a.rk.f;
        if (t >= a.rk.n) { a.rk = null; a.rkAt = T + (h.n === 'back' ? 5000 : 9000) + rnd() * 14000 * lite; }
        else ex.qy = (ex.qy || 1) * (1 + .013 * Math.pow(Math.sin(Math.PI * t), 2) * W);
      }
    }
  }

  function begin(id, name, T, data, counts) {
    const A = ACTS[name]; if (!A) return false;
    if (inGag(id)) return false;
    const a = get(id, T);
    data = { ...(data || {}) };
    if (!data.s) data.s = rnd() < .5 ? -1 : 1;
    // hender på ryggen / i lomma glir ut først, så handlingen starter fra grunnposen
    let pre = 0;
    if (a.hs.n || a.hs.wantSet || (a.hs.p && T - a.hs.t0 < HMS)) {
      pre = a.hs.wantSet || (a.hs.n && T - a.hs.t0 < HMS) ? 2 * HMS + 20 : HMS + 20;
      setHands(a, null, T); a.hs.at = T + 6000 + rnd() * 6000;
    }
    a.act = { name, t0: T + pre, dur: A.dur * (data.slow ? 1.25 : 1), data, counts: !!counts };
    return true;
  }
  function endAct(a, T) { a.act = null; a.cool = T + 3000 + rnd() * 6500; }
  function pickFrom(list, c, o) {
    let sum = 0; const w = list.map(([n, b, cm]) => { const v = b * (cm ? cm[c.color] ?? 1 : 1) * (o.ptrNear && (n === 'hello' || n === 'peek') ? 4 : 1); sum += v; return v; });
    let k = rnd() * sum;
    for (let i = 0; i < list.length; i++) { k -= w[i]; if (k <= 0) return list[i][0]; }
    return list[0][0];
  }
  // en vakt i nærheten (≤ 2 ruter) blåser i fløyta mot den som tuller
  function guardWhistle(c, T) {
    let best = null, bd = 9;
    for (const n of posAt.values()) {
      if (!n.guard || n.id === c.id) continue;
      const d = Math.hypot(n.c - c.c, n.r - c.r); if (d > 2.3 || d >= bd) continue;
      const a = get(n.id, T); if (a.act || inGag(n.id)) continue;
      best = n; bd = d;
    }
    if (!best || rnd() < .25) return;
    const dx = c.c - best.c, dy = c.r - best.r, d = Math.hypot(dx, dy) || 1;
    begin(best.id, 'whistle', T + 500 + rnd() * 500, { nx: dx / d, ny: dy / d }, false);
  }
  // naboene ser på den som gjør noe morsomt (litt forsinket, hver i sin takt)
  function audience(c, T, dur) {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const n = posAt.get((c.r + dr) * 64 + c.c + dc); if (!n || n.sleep || inGag(n.id) || rnd() < .35) continue;
      const a = get(n.id, T); if (a.act) continue;
      const d = Math.hypot(dc, dr), t = T + 250 + rnd() * 700;
      a.look = { t, until: t + Math.min(dur, 1600 + rnd() * 1400), on: false, g: { lx: -dc / d * 2, ly: -dr / d * 1.5, hx: -dc / d * 2.2, tilt: -dc / d * 2 } };
    }
  }

  return {
    wantPick(T) { return T >= nextPick; },
    // regissøren: velg høyst én ny handling nå
    pick(T, cands, o = {}) {
      calmK = o.calm ? 2.2 : 1;
      nextPick = T + (280 + rnd() * 650) * (o.lite ? 2 : 1) * (o.calm ? 2 : 1);
      if (T >= capAt) { capAt = T + 2500 + rnd() * 4500; capR = 3 + rnd() * 3.4; }
      if (!cands.length) return null;
      const at = new Map(cands.map(c => [c.r * 64 + c.c, c]));
      posAt = at;
      for (const c of cands) { const a = get(c.id, T); a.pos = [c.r, c.c]; }
      // gag: sjelden, aldri to samtidig, bare i ro
      if (!gag && !o.noGag && T >= nextGag) {
        const As = cands.filter(c => usable(c, T)).sort(() => rnd() - .5).slice(0, 8);
        let opts2 = [];
        for (const A of As) { opts2 = gagOptions(A, at, T); if (opts2.length) break; }
        if (opts2.length) {
          let sum = opts2.reduce((x, q) => x + q.w, 0), k = rnd() * sum, ch = opts2[0];
          for (const q of opts2) { k -= q.w; if (k <= 0) { ch = q; break; } }
          const gg = startGag(T, ch);
          guardWhistle(ch.A, T + 600);
          return { gag: gg };
        }
        nextGag = T + 1500 + rnd() * 1500;          // ingen passende naboer nå: prøv litt senere
      }
      // tak: 3–6 på 49 figurer, skalert med antall (mindre når maskinen er presset)
      const cap = Math.max(1, Math.min(8, Math.round(cands.length / 49 * capR * (o.lite ? .5 : 1) * (o.calm ? .4 : 1))));
      if (counted(T) >= (gag ? Math.max(1, cap - 2) : cap)) return null;
      // aldri to naboer samtidig (svar teller ikke)
      const busyAt = new Set();
      for (const c of cands) { const a = st.get(c.id); if (a && a.act && a.act.abortAt == null) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) busyAt.add((c.r + dr) * 64 + c.c + dc); }
      const pool = cands.filter(c => { const a = get(c.id, T); return c.free && !a.act && T >= a.cool && !inGag(c.id) && !nearGag(c.r, c.c) && !busyAt.has(c.r * 64 + c.c); });
      if (!pool.length) return null;
      const c = pool[Math.floor(rnd() * pool.length)];
      let name = null, data = {};
      const near = (d, same) => {
        const out = [];
        for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
          if (!dr && !dc) continue;
          const n = at.get((c.r + dr) * 64 + c.c + dc);
          if (n && n.free && (!same || (n.color === c.color && !n.sleep && !n.crate && !n.stubborn))) out.push(n);
        }
        return out;
      };
      const ptrNear = !!(o.ptr && Math.hypot(o.ptr[0] - c.c - .5, o.ptr[1] - c.r - .5) < 2.2);
      if (c.sleep) name = pickFrom(SLEEP, c, {});
      else if (c.crate) name = pickFrom(CRATE, c, {});
      else if (c.stubborn) name = pickFrom(STUB, c, {});
      else if (c.guard) { name = pickFrom(GUARD, c, {}); if (name === 'whistle') { const nb = near(1, false); if (nb.length) { const f = nb[Math.floor(rnd() * nb.length)], dx = f.c - c.c, dy = f.r - c.r, d = Math.hypot(dx, dy) || 1; data = { nx: dx / d, ny: dy / d }; } } }
      else if (c.home && rnd() < .65) name = pickFrom(TRAV, c, {});
      else if (c.umb && rnd() < .45) name = 'twirl';
      else if (c.rare && RARE_MENU[c.rare] && rnd() < .6) { name = pickFrom(RARE_MENU[c.rare], c, {}); if (name === 'look') { const any = near(1, false); if (any.length) { const f = any[Math.floor(rnd() * any.length)], dx = f.c - c.c, dy = f.r - c.r, d = Math.hypot(dx, dy) || 1; data = { nx: dx / d, ny: dy / d }; } else name = 'cane'; } }
      else if (c.kind && SPECIAL[c.kind] && rnd() < .5) { name = pickFrom(SPECIAL[c.kind], c, {}); if (name === 'flip') data.s = rnd() < .5 ? -1 : 1; }
      else {
        const friends = near(2, true), any = near(1, false);
        const list = MENU.filter(([n, , , need]) => (need !== 'friend' || friends.length) && (need !== 'any' || any.length) && (need !== 'hands' || !PROPHANDS[c.kind]) && ((n !== 'hop' && n !== 'jacks' && n !== 'dance') || !o.noHop));
        name = pickFrom(list, c, { ptrNear });
        if (name === 'wave' || name === 'look' || name === 'tiptoe') {
          let list2 = name === 'wave' ? friends : any;
          if (name === 'tiptoe') { const up = list2.filter(n => n.r < c.r); if (up.length) list2 = up; }
          const f = list2[Math.floor(rnd() * list2.length)];
          const dx = f.c - c.c, dy = f.r - c.r, d = Math.hypot(dx, dy) || 1;
          data = { nx: dx / d, ny: dy / d };
          // naboen svarer (vinker tilbake / ser tilbake) litt etter
          const fa = get(f.id, T);
          if (name !== 'tiptoe' && !fa.act && !inGag(f.id) && T >= fa.cool - 1500 && !f.sleep && !f.crate && !f.stubborn) begin(f.id, name, T + 300 + rnd() * 250, { nx: -dx / d, ny: -dy / d }, true);
        }
        // smittsom gjesp: en nabo gjesper litt etter (og av og til en til)
        if (name === 'yawn' || name === 'bigyawn') {
          const nb = near(1, false).filter(n => !n.sleep && !n.crate && !n.stubborn && !inGag(n.id) && !get(n.id, T).act);
          if (nb.length && rnd() < .6) {
            const n1 = nb[Math.floor(rnd() * nb.length)];
            begin(n1.id, 'yawn', T + 1100 + rnd() * 500, {}, true);
            if (rnd() < .4) {
              const n2 = [];
              for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const n = at.get((n1.r + dr) * 64 + n1.c + dc); if (n && n !== c && n !== n1 && n.free && !n.sleep && !n.crate && !n.stubborn && !inGag(n.id) && !get(n.id, T).act) n2.push(n); }
              if (n2.length) begin(n2[Math.floor(rnd() * n2.length)].id, 'yawn', T + 2600 + rnd() * 600, {}, true);
            }
          }
        }
      }
      if (name) { begin(c.id, name, T, data, true); if (SHOW[name]) { audience(c, T, ACTS[name].dur); guardWhistle(c, T); } }
      return name ? { id: c.id, name } : null;
    },
    start(id, name, T, data) { return begin(id, name, T, data, false); },
    // testhjelp: start handlingen name på figuren id nå
    force(id, name, T, data = {}, cands) {
      if (!ACTS[name] || inGag(id)) return false;
      if (cands) { posAt = new Map(cands.map(c => [c.r * 64 + c.c, c])); for (const c of cands) get(c.id, T).pos = [c.r, c.c]; }
      const a = get(id, T); a.act = null;
      const p = a.pos;
      if (p && (name === 'wave' || name === 'look' || name === 'tiptoe') && data.nx == null) {
        for (const [dr, dc] of [[-1, 0], [0, 1], [0, -1], [1, 0]]) if (posAt.get((p[0] + dr) * 64 + p[1] + dc)) { data = { ...data, nx: dc, ny: dr }; break; }
      }
      const ok = begin(id, name, T, data, true);
      if (ok && p && SHOW[name]) audience({ r: p[0], c: p[1] }, T, ACTS[name].dur);
      return ok;
    },
    // spilleren tar i brettet / runde / ny tilstand: alt glir mykt tilbake, ingen nye på en stund
    hush(T) {
      gagAbort(T);
      for (const a of st.values()) {
        if (a.act && a.act.counts) { if (a.act.t0 > T) a.act = null; else if (a.act.abortAt == null) a.act.abortAt = T; }
        a.look = null;
        if (a.gz.mode === 'nb') a.gz.at = Math.min(a.gz.at, T + 400);
      }
      nextPick = Math.max(nextPick, T + 1400);
    },
    // avbryt (figuren går inn i en annen animasjon): vekt-skift og vugging begynner på nytt fra rett stilling etterpå
    stop(id) {
      if (inGag(id)) { gagAbort(lastT); gag.who.delete(id); if (!gag.who.size) endGag(lastT, true); }
      const a = st.get(id); if (!a) return; a.act = null; a.leanOn = false; a.leanCur = a.leanFrom = a.leanTo = 0; a.swayW = 0;
      a.W = 0; a.hs.p = a.hs.n = null; a.gz.p = a.gz.n = null; a.rk = null; a.look = null;
    },
    active(id) { const a = st.get(id); return a && a.act ? a.act.name : inGag(id) ? 'gag:' + gag.name : null; },
    // [id, navn, teller, venter (starter snart)]
    stats() { const acts = []; for (const [id, a] of st) if (a.act) acts.push([id, a.act.name, !!a.act.counts, a.act.t0 > lastT]); return { acts, gag: gag ? gag.name : null, cap: capR }; },
    prune(live) { for (const id of [...st.keys()]) if (!live.has(id)) { st.delete(id); if (inGag(id)) this.stop(id); } },
    reset(T) { if (gag) endGag(T, true); st.clear(); nextPick = T + 1200; nextGag = T + 6000 + rnd() * 4000; },
    gag() { return gag ? { name: gag.name, ids: [...gag.who.keys()], roles: [...gag.who.values()].map(w => ({ id: w.id, role: w.role, r: w.r, c: w.c })), u: (lastT - gag.t0) / gag.dur, aborting: gag.abortAt != null, v: gag.v } : null; },
    gagAbort(T) { gagAbort(T); },
    gagOn() { return !!gag; },
    defer(T, ms) { nextGag = Math.max(nextGag, T + ms); },
    // testhjelp: start gagen name med A i (r,c); dir = [dr,dc] velger partner
    forceGag(T, name, cands, o = {}) {
      if (gag) endGag(T, true);
      const at = new Map(cands.map(c => [c.r * 64 + c.c, c]));
      const A = at.get(o.r * 64 + o.c); if (!A) return null;
      const a = get(A.id, T); a.act = null; a.cool = 0;
      if (!usable(A, T)) return null;
      for (const c of cands) { const b = get(c.id, T); if (Math.abs(c.r - A.r) + Math.abs(c.c - A.c) === 1) { b.act = null; b.cool = 0; } }
      let list = gagOptions(A, at, T, name);
      if (o.dir) list = list.filter(q => q.B.r - A.r === o.dir[0] && q.B.c - A.c === o.dir[1]);
      if (!list.length) return null;
      return startGag(T, list[0], { v: o.v, cue: o.cue });
    },
    // info: {color, kind, free, sleep, stubborn, crate, blinkOnly, reduced, hush, ptr, lite, lean(bool: vekt-skift), sway(bool)}
    apply(id, o, T, info = {}) {
      lastT = T;
      const a = get(id, T), ex = {};
      const gw = gag && gag.who.get(id);
      const busyNow = !!gw || !!(a.act && T >= a.act.t0 - 200);
      // grunnlivet først (så handlinger og gags starter fra posen figuren faktisk har)
      if (!info.blinkOnly || info.reduced) baseline(id, a, o, T, info, ex, busyNow);
      if (gw) {
        if (info.blinkOnly) { gagAbort(T); endGag(T, true); }
        else runGag(id, gw, o, T, ex);
      }
      const inG = !!(gag && gag.who.has(id));
      // handling
      if (a.act && !info.blinkOnly) {
        const A = a.act, loc = T - A.t0;
        if (loc >= A.dur) endAct(a, T);
        else if (loc >= 0) {
          let w = 1;
          if (A.abortAt != null) { w = 1 - smooth((T - A.abortAt) / ABORT_MS); if (w <= 0) { endAct(a, T); w = 0; } }
          if (w > 0) {
            const base = { ...o };
            let r = null;
            try { r = ACTS[A.name].fn(o, loc / A.dur, loc, A); } catch (e) { r = null; }
            if (w < 1) mixBack(o, base, w);
            if (r) {
              if (r.lean) ex.lean = (ex.lean || 0) + r.lean * w;
              if (r.dx) ex.dx = (ex.dx || 0) + r.dx * w;
              if (r.dy) ex.dy = (ex.dy || 0) + r.dy * w;
              if (r.rot) ex.rot = (ex.rot || 0) + r.rot * w;
              if (r.qx) ex.qx = (ex.qx || 1) * (1 + (r.qx - 1) * w);
              if (r.qy) ex.qy = (ex.qy || 1) * (1 + (r.qy - 1) * w);
              if (r.sc) ex.sc = 1 + (r.sc - 1) * w;
              if (r.props && r.props.length) ex.props = r.props.map(q => (w < 1 ? { ...q, op: (q.op ?? 1) * w } : q));
            }
          }
        }
      } else if (a.act && info.blinkOnly) a.act = null;
      // blunk: 2–7 s mellom, av og til dobbelt, lilla blunker sakte
      if (T >= a.blinkAt && !info.cssBlink) {
        const end = a.blinkAt + a.blinkDur;
        if (T < end) { if (!o.face || o.face === 'smile' || o.face === 'happy' || o.face === 'grumpy' || o.face === 'stubborn' || o.face === 'dreamy' || o.face === 'open' || o.face === 'oh' || o.face === 'flat') o.blink = 1; }
        else if (a.blink2) { a.blink2 = false; a.blinkAt = end + 110; }
        else {
          a.blinkAt = T + 2000 + rnd() * 4800;
          a.blinkDur = info.color === 4 ? 190 + rnd() * 60 : 95 + rnd() * 45;
          a.blink2 = rnd() < .18;
        }
      }
      // vekt-skift: lener seg rolig litt til den ene eller andre siden
      const want = !!info.lean && !info.blinkOnly && !inG && !info.hush;
      if (want) {
        if (!a.leanOn) { a.leanOn = true; a.leanNext = T + 800 + rnd() * 3000; }
        if (T >= a.leanNext) { a.leanFrom = a.leanCur || 0; a.leanTo = (rnd() - .5) * 3; if (info.calm) a.leanTo = Math.round(a.leanTo * 2) / 2; a.leanT0 = T; a.leanDur = 900 + rnd() * 500; a.leanNext = T + (3000 + rnd() * 5500) * (info.calm ? 1.6 : 1); }
      } else if (a.leanOn) { a.leanOn = false; a.leanFrom = a.leanCur || 0; a.leanTo = 0; a.leanT0 = T; a.leanDur = info.hush ? 200 : 500; }   // glir tilbake til rett
      a.leanCur = lerp(a.leanFrom || 0, a.leanTo || 0, smooth((T - (a.leanT0 || 0)) / (a.leanDur || 900)));
      // balanserer på ett bein: vugger (vekten glir inn/ut, så det aldri rykker)
      const dt = Math.min(60, Math.max(0, T - (a.lastT ?? T))); a.lastT = T;
      a.swayW = (a.swayW || 0) + ((info.sway && !info.blinkOnly ? 1 : 0) - (a.swayW || 0)) * (1 - Math.exp(-dt / 160));
      let lean = a.leanCur || 0;
      if (info.calm && !busyNow && !inG) {
        // rolig tomgang: målet (ikke hvert mellomsteg) – brettet lar CSS gli dit (ex.soft), én endring per vekt-skift
        lean = want ? a.leanTo || 0 : 0;
        if (a.swayW > .5) lean += (Math.sin(T / 1000 * 2.3 + (id % 7)) >= 0 ? 1 : -1) * 3.2;
        ex.soft = true;
      } else if (a.swayW > .002) lean += Math.sin(T / 1000 * 2.3 + (id % 7)) * 3.2 * a.swayW;
      if (lean) ex.lean = (ex.lean || 0) + lean;
      if (busyNow || inG) ex.busy = true;
      return ex;
    },
  };
}

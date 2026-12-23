// gags.js – små skøyerstreker mellom naboer (to–fire figurer), styrt av regissøren i life.js.
// Ren logikk uten DOM. Hver gag er en kort koreografi (forvarsel → handling → reaksjon → ro) på 2,8–3,8 s.
//
// GAGS[name] = {
//   dur, axis: 'h' (vannrette naboer, de rører hverandre) | 'any',
//   ok(A, B, info)      ekstra krav til paret (A = den som starter, B = offeret / den andre)
//   body(role, u, g)    -> {dx, dy, lean} (ruter / grader) – hele figuren flyttes/lenes; brukes også av partneren
//                          til å regne ut hvor den andre er (hender som når over i naboruta)
//   fn: {A, B, N}(o, u, loc, g, x) endrer posen o (forfra) og returnerer ekstra {dx,dy,lean,qx,qy,zd}
//   cue(g, rnd)         -> null | {u, role, text, ms}  – høyst én snakkeboble, ikke hver gang
// }
// x (kontekst per figur): {t: retning mot partneren i x (±1, 0 loddrett), nx, ny (enhetsvektor mot partneren),
//   P(px, py): punkt i partnerens rute -> egne koordinater (tar hensyn til begges forflytning og lening)}
// Alle starter og slutter i grunnposen (myke konvolutter), og alt kan avbrytes mykt av life.js (blanding mot grunnposen).

const TAU = Math.PI * 2;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const lerp = (a, b, k) => a + (b - a) * k;
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
// 0 → 1 mellom a og b
const seg = (u, a, b) => smooth((u - a) / (b - a));
// inn (a→b), hold, ut (c→d)
const win = (u, a, b, c, d) => seg(u, a, b) * (1 - seg(u, c, d));
// kort støt (0→1→0) mellom a og b
const pulse = (u, a, b) => (u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a)));
const DL = by => [37, 74 + by], DR = by => [63, 74 + by];
const HK = t => (t > 0 ? 'RH' : 'LH');            // hånda på siden t
const OK_ = t => (t > 0 ? 'LH' : 'RH');           // den andre hånda
const mx = (t, x) => (t > 0 ? x : 100 - x);       // speil x for retning t

function hand(o, key, tgt, e, arc = 0) {
  if (e <= 0.0005) return;
  const by = o.by || 0, from = o[key] || (key === 'LH' ? DL(by) : DR(by));
  const p = lerpP(from, tgt, e), s = key === 'LH' ? -1 : 1;
  o[key] = [p[0] + s * Math.sin(Math.PI * e) * arc, p[1]];
}
function lift(o, h) {
  if (h <= 0.01) return;
  o.by = (o.by || 0) - h;
  o.LF = [(o.LF || [43, 95])[0], (o.LF || [43, 95])[1] - h];
  o.RF = [(o.RF || [57, 95])[0], (o.RF || [57, 95])[1] - h];
  o.shadowK = Math.min(o.shadowK ?? 1, 1 - Math.min(.7, h / 14));
}
// blikk mot (nx, ny) med vekt e
function gaze(o, nx, ny, e, head = 2.4) {
  if (e <= 0) return;
  o.lx = lerp(o.lx || 0, nx * 2.1, e); o.ly = lerp(o.ly || 0, ny * 1.6, e); o.hx = lerp(o.hx ?? 50, 50 + nx * head, e);
}
// ser på spilleren
function camera(o, e) { if (e > 0) { o.lx = lerp(o.lx || 0, 0, e); o.ly = lerp(o.ly || 0, .5, e); o.hx = lerp(o.hx ?? 50, 50, e); } }
function face(o, f, e, th = .5) { if (e > th) { o.face = f; o.wink = 0; o.thumb = null; o.blink = 0; } }
// hender foldet lavt foran magen («uskyldig»)
function innocent(o, e) { const by = o.by || 0; hand(o, 'LH', [45.5, 72 + by], e); hand(o, 'RH', [54.5, 72 + by], e); if (e > .3) o.thumb = null; }
const free = { dx: 0, dy: 0, lean: 0 };

// ───────── gagene ─────────
export const GAGS = {
  // «Hvem der?» – A prikker B på skulderen, ser uskyldig opp i lufta og plystrer; B ser feil vei, så mistenksomt på A
  tap: {
    dur: 3500, axis: 'h', w: 1.2,
    body(role, u, g) {
      const s = g.s;
      if (role === 'A') return { dx: s * .21 * win(u, .02, .14, .34, .46), lean: s * 5 * win(u, .1, .17, .3, .38) };
      return { dx: -s * .05 * win(u, .56, .66, .86, .96), lean: -s * 4 * win(u, .56, .66, .86, .96) };
    },
    fn: {
      A(o, u, loc, g, x) {
        const t = x.t, by = o.by || 0;
        const sneak = win(u, .02, .1, .3, .38);
        gaze(o, t, 0, sneak); face(o, 'happy', sneak);
        // to raske prikk på skulderen
        const reach = win(u, .14, .21, .3, .35), tapY = Math.max(0, Math.sin((u - .21) / .09 * TAU)) * 3.5 * win(u, .2, .22, .29, .3);
        const tg = x.P(mx(-t, 63), 47 - tapY);
        hand(o, HK(t), tg, reach);
        if (reach > .2) { o.straight = false; o.thumb = null; }
        // uskyldig: ser opp og bort, plystrer, vugger i takt
        const inn = win(u, .37, .47, .86, .96);
        innocent(o, inn);
        o.ly = lerp(o.ly || 0, -2.1, inn); o.lx = lerp(o.lx || 0, -t * 1.1, inn); o.hx = lerp(o.hx ?? 50, 50 - t * 1.4, inn);
        o.tilt = (o.tilt || 0) - t * 4 * inn;
        face(o, 'whistle', inn);
        // et lite «oi»-blikk mot B midt i plystringen
        const peek = win(u, .7, .72, .76, .78);
        if (peek > 0) { o.lx = lerp(o.lx, t * 2, peek); o.ly = lerp(o.ly, 0, peek); }
        return { lean: Math.sin(loc / 1000 * TAU * 1.7) * 2.2 * inn, zd: reach > .01 ? 1 : 0 };
      },
      B(o, u, loc, g, x) {
        const t = x.t;
        const jolt = pulse(u, .24, .3);
        // ser feil vei først (bort fra A) …
        const wrong = win(u, .27, .33, .47, .55);
        gaze(o, -t, -.15, wrong, 2.8); o.tilt = (o.tilt || 0) - t * 3 * wrong;
        face(o, 'open', Math.max(jolt * 3, wrong));
        // … så sakte og mistenksomt mot A
        const sus = win(u, .53, .64, .86, .96);
        gaze(o, t, 0, sus); o.tilt = (o.tilt || 0) + t * 3 * sus;
        face(o, 'squint', sus);
        const by = o.by || 0;
        hand(o, 'LH', [38.5, 63 + by], sus * .9); hand(o, 'RH', [61.5, 63 + by], sus * .9);
        return { dy: -.018 * jolt, qy: 1 + .025 * jolt };
      },
    },
    cue(g, rnd) { const k = rnd(); return k < .3 ? { u: .45, role: 'A', text: '♪', ms: 1000 } : k < .62 ? { u: .32, role: 'B', text: 'Who?', ms: 750 } : null; },
  },

  // Kaninører: de stiller seg sammen «til bildet»; A setter to fingre bak hodet til B, B merker det for sent
  ears: {
    dur: 3800, axis: 'h', w: 1.2,
    ok: (A, B) => B.kind !== 'conductor' && B.kind !== 'bearer' && A.kind !== 'conductor',
    body(role, u, g) {
      const s = g.s;
      if (role === 'A') return { dx: s * .21 * win(u, .02, .15, .84, .96), lean: s * 6 * win(u, .05, .17, .6, .7) };
      return { dx: -s * .13 * win(u, .02, .15, .82, .95), lean: -s * 5 * win(u, .05, .17, .55, .66) };
    },
    fn: {
      A(o, u, loc, g, x) {
        const t = x.t;
        const pose = win(u, .04, .14, .6, .66);
        camera(o, pose); face(o, 'happy', pose);
        // fingrene opp bak hodet til B (A står bak B: tegnes under)
        const reach = win(u, .17, .3, .6, .655);
        const wig = Math.sin(loc / 1000 * TAU * 3) * 1.3 * win(u, .3, .34, .56, .6);
        const tg = x.P(50 - t * 7 + wig, 18);
        hand(o, HK(t), tg, reach);
        if (reach > .55) o.vsign = t > 0 ? 'R' : 'L';
        if (reach > .05) { o.straight = false; o.thumb = null; }
        if (u > .32 && u < .54) o.wink = 1;
        // tatt! – hånda ned, uskyldig blikk bort
        const inn = win(u, .64, .72, .88, .97);
        innocent(o, inn);
        o.ly = lerp(o.ly || 0, -2, inn); o.lx = lerp(o.lx || 0, -t * 1.3, inn); o.hx = lerp(o.hx ?? 50, 50 - t * 1.5, inn);
        face(o, 'whistle', inn);
        return { zd: reach > .01 ? -1 : 0 };
      },
      B(o, u, loc, g, x) {
        const t = x.t;
        const pose = win(u, .04, .14, .5, .58);
        camera(o, pose); face(o, 'happy', pose);
        // merker noe: øynene ruller opp
        const up = win(u, .5, .57, .62, .67);
        o.ly = lerp(o.ly || 0, -2.6, up); o.lx = lerp(o.lx || 0, t * .9, up); face(o, 'flat', up);
        // snur seg mot A: mistenksom
        const sus = win(u, .63, .7, .88, .97);
        gaze(o, t, 0, sus); face(o, 'squint', sus);
        const by = o.by || 0;
        hand(o, 'LH', [38.5, 63 + by], sus * .9); hand(o, 'RH', [61.5, 63 + by], sus * .9);
      },
    },
    cue(g, rnd) { const k = rnd(); return k < .35 ? { u: .66, role: 'B', text: 'Hey!', ms: 800 } : k < .6 ? { u: .34, role: 'A', text: 'Hehe', ms: 800 } : null; },
  },

  // Hetta ned: A drar hetta til B ned over øynene; B fekter, skyver den opp, sur – så ler begge
  hood: {
    dur: 3700, axis: 'h', w: 1.1,
    ok: (A, B) => B.kind !== 'conductor' && B.kind !== 'bearer',
    body(role, u, g) {
      const s = g.s;
      if (role === 'A') return { dx: s * .21 * win(u, .02, .14, .32, .44), lean: s * 5 * win(u, .08, .16, .26, .33) - s * 3.5 * win(u, .34, .42, .55, .64) };
      return { dx: 0, lean: Math.sin(u * 3700 / 1000 * TAU * 3.2) * 3 * win(u, .31, .35, .5, .55) };
    },
    fn: {
      A(o, u, loc, g, x) {
        const t = x.t, by = o.by || 0;
        gaze(o, t, 0, win(u, .02, .1, .9, .98));
        face(o, 'happy', win(u, .04, .1, .3, .32));
        // tar tak i hettekanten og drar ned
        const reach = win(u, .12, .2, .3, .38), pull = seg(u, .22, .29);
        hand(o, HK(t), x.P(mx(-t, 64), 17 + pull * 13), reach);
        if (reach > .05) { o.straight = false; o.thumb = null; }
        // fniser bak hånda
        const gig = win(u, .32, .38, .56, .62);
        hand(o, OK_(t), [50 - t * 3, 39 + by], gig, 3);
        face(o, 'giggle', gig);
        lift(o, Math.abs(Math.sin(loc / 1000 * TAU * 2.6)) * 1.8 * gig);
        // B er sur: flau
        face(o, 'awk', win(u, .6, .64, .78, .8));
        // begge ler
        const lau = win(u, .79, .83, .93, .99);
        face(o, 'laugh', lau); lift(o, Math.abs(Math.sin(loc / 1000 * TAU * 2.4)) * 2 * lau);
        return { zd: reach > .01 ? 1 : 0 };
      },
      B(o, u, loc, g, x) {
        const t = x.t, by = o.by || 0;
        o.hoodDown = seg(u, .22, .29) * (1 - seg(u, .5, .57));
        // fekter med armene rundt hodet
        const fl = win(u, .28, .33, .47, .52), w = loc / 1000 * TAU * 3;
        hand(o, 'LH', [27 + Math.sin(w) * 5, 27 + Math.cos(w) * 6], fl, 4);
        hand(o, 'RH', [73 - Math.sin(w + 1) * 5, 27 - Math.cos(w + 1) * 6], fl, 4);
        if (fl > .05) { o.straight = false; o.thumb = null; }
        face(o, 'open', fl, .2);
        // skyver hetta opp igjen
        const pu = win(u, .46, .5, .56, .62);
        hand(o, 'LH', [31, 17], pu); hand(o, 'RH', [69, 17], pu);
        // sur mot A, hendene i siden
        const gl = win(u, .58, .63, .78, .84);
        gaze(o, t, 0, Math.max(gl, pu)); face(o, 'grumpy', gl);
        hand(o, 'LH', [38.5, 63 + by], gl); hand(o, 'RH', [61.5, 63 + by], gl);
        // … og så ler B også
        const lau = win(u, .8, .84, .93, .99);
        face(o, 'laugh', lau); lift(o, Math.abs(Math.sin(loc / 1000 * TAU * 2.4 + 1)) * 2 * lau);
        return { dy: -.012 * pulse(u, .21, .27) };
      },
    },
    cue(g, rnd) { const k = rnd(); return k < .4 ? { u: .58, role: 'B', text: 'Hey!', ms: 800 } : k < .6 ? { u: .36, role: 'A', text: 'Hehe', ms: 800 } : null; },
  },

  // Kiling: A prikker B i siden, B vrir seg og fniser, prikker tilbake; begge ler
  tickle: {
    dur: 3300, axis: 'h', w: 1.2,
    body(role, u, g) {
      const s = g.s;
      if (role === 'A') return { dx: s * .2 * win(u, .02, .12, .62, .74), lean: s * 4 * win(u, .1, .16, .32, .38) - s * 3 * pulse(u, .5, .66) };
      return { dx: -s * .17 * win(u, .4, .48, .62, .72), lean: s * 3.5 * pulse(u, .17, .42) - s * 4 * win(u, .44, .5, .58, .64) };
    },
    fn: {
      A(o, u, loc, g, x) {
        const t = x.t, by = o.by || 0;
        gaze(o, t, 0, win(u, .02, .1, .92, .99));
        face(o, 'happy', win(u, .04, .1, .46, .5));
        // to prikk i siden
        const reach = win(u, .12, .18, .34, .4), jab = Math.max(0, Math.sin((u - .17) / .085 * Math.PI));
        hand(o, HK(t), x.P(mx(-t, 63) - t * (1 - jab) * 12, 61), reach);
        if (reach > .05) { o.straight = false; o.thumb = null; }
        // blir prikket tilbake: vrir seg
        const sq = win(u, .48, .52, .64, .68);
        hand(o, 'LH', [42, 63 + by], sq); hand(o, 'RH', [58, 63 + by], sq);
        face(o, 'giggle', sq);
        // ler
        const lau = win(u, .68, .72, .92, .99);
        face(o, 'laugh', lau); lift(o, Math.abs(Math.sin(loc / 1000 * TAU * 2.5)) * 2.2 * lau);
        return { qy: 1 - .03 * sq * Math.abs(Math.sin(loc / 1000 * TAU * 6)), zd: reach > .01 ? 1 : 0 };
      },
      B(o, u, loc, g, x) {
        const t = x.t, by = o.by || 0;
        // vrir seg og fniser
        const sq = win(u, .17, .21, .38, .43);
        hand(o, 'LH', [42, 63 + by], sq); hand(o, 'RH', [58, 63 + by], sq);
        face(o, 'giggle', sq);
        gaze(o, t, 0, win(u, .2, .3, .92, .99));
        // prikker tilbake
        const reach = win(u, .43, .48, .6, .65), jab = Math.max(0, Math.sin((u - .47) / .065 * Math.PI));
        hand(o, HK(t), x.P(mx(-t, 63) - t * (1 - jab) * 12, 61), reach);
        if (reach > .05) { o.straight = false; o.thumb = null; }
        face(o, 'happy', reach);
        const lau = win(u, .66, .7, .92, .99);
        face(o, 'laugh', lau); lift(o, Math.abs(Math.sin(loc / 1000 * TAU * 2.5 + 1.2)) * 2.2 * lau);
        return { qy: 1 - .035 * sq * Math.abs(Math.sin(loc / 1000 * TAU * 6.5)), zd: reach > .01 ? 1 : 0 };
      },
    },
    cue(g, rnd) { return rnd() < .5 ? { u: .2, role: 'B', text: 'Hehe', ms: 800 } : null; },
  },

  // Etterlatt med high five: A rekker opp hånda, B ser en annen vei; hånda blir sakte til at A klør seg i hetta
  hanging: {
    dur: 3800, axis: 'h', w: 1,
    body(role, u, g) { return role === 'A' ? { dx: g.s * .06 * win(u, .04, .14, .5, .62), lean: g.s * 3 * win(u, .05, .15, .44, .56) } : free; },
    fn: {
      A(o, u, loc, g, x) {
        const t = x.t, by = o.by || 0;
        const on = win(u, .05, .15, .84, .94);
        const offer = [mx(t, 86) + Math.sin(loc / 1000 * TAU * 2.2) * 1.8 * win(u, .18, .22, .38, .44), 13];
        const scr = [50 + t * 18 + Math.sin(loc / 1000 * TAU * 6.5) * 1.8 * win(u, .6, .64, .8, .84), 16 + by + Math.cos(loc / 1000 * TAU * 6.5) * 1.2 * win(u, .6, .64, .8, .84)];
        const k = seg(u, .45, .6);
        hand(o, HK(t), lerpP(offer, scr, k), on, 5);
        if (on > .05) { o.straight = false; o.thumb = null; }
        // venter (glad) → tja … → flau
        const look = win(u, .03, .12, .44, .52);
        gaze(o, t, -.2, look); face(o, 'happy', win(u, .05, .12, .3, .32));
        face(o, 'flat', win(u, .3, .32, .45, .47));
        const awk = win(u, .46, .52, .84, .92);
        o.lx = lerp(o.lx || 0, -t * 1.4, awk); o.ly = lerp(o.ly || 0, -.8, awk); o.tilt = (o.tilt || 0) + t * 4 * awk;
        face(o, 'awk', awk);
      },
      B(o, u, loc, g, x) {
        const t = x.t;
        // ser drømmende bort hele tiden …
        const away = win(u, .02, .12, .78, .86);
        gaze(o, -t, -.7, away, 2); o.tilt = (o.tilt || 0) - t * 3 * away;
        face(o, 'dreamy', away);
        // … og kommer med high five altfor sent
        const late = win(u, .82, .88, .93, .995);
        gaze(o, t, 0, seg(u, .8, .86) * (1 - seg(u, .94, .995)));
        hand(o, HK(t), [mx(t, 84), 15], late, 4);
        if (late > .05) { o.straight = false; o.thumb = null; }
        face(o, 'happy', late, .3);
      },
    },
    cue(g, rnd) { return rnd() < .45 ? { u: .14, role: 'A', text: 'Up top!', ms: 900 } : null; },
  },

  // Nys: «ah… ah…» – naboene lener seg unna og dekker ansiktet. Enten «…nope», eller et lite «Atsjo!»
  sneeze: {
    dur: 3000, axis: 'any', w: 1.1, multi: true,
    init(g, rnd) { g.v = rnd() < .5 ? 'nope' : 'achoo'; },
    fn: {
      A(o, u, loc, g, x) {
        const by = o.by || 0, nope = g.v === 'nope';
        const wind = nope ? win(u, .05, .2, .46, .54) : win(u, .05, .2, .44, .47);
        // to innpust: munnen og hodet går opp
        const m = .35 + .65 * (seg(u, .05, .18) * .6 + seg(u, .24, .42) * .4) - .25 * pulse(u, .19, .25);
        o.by = by - 1.8 * wind; o.ly = lerp(o.ly || 0, -1.8, wind); o.lx = lerp(o.lx || 0, 0, wind);
        hand(o, 'LH', [35, 62 + by], wind * .7); hand(o, 'RH', [65, 62 + by], wind * .7);
        if (wind > .3) { o.face = 'ahh'; o.mouth = m; o.thumb = null; o.wink = 0; o.blink = 0; }
        let qy = 1 + .045 * wind * m, qx = 1 - .02 * wind;
        if (nope) {
          // … nope.
          const flat = win(u, .5, .55, .84, .93);
          camera(o, flat); face(o, 'flat', flat);
        } else {
          // atsjo! – knekker sammen, hendene for munnen
          const sn = pulse(u, .45, .56), cov = win(u, .45, .48, .6, .68);
          o.by = (o.by || 0) + 3 * sn; o.ly = lerp(o.ly || 0, 1.8, sn);
          hand(o, 'LH', [46, 39 + by], cov); hand(o, 'RH', [54, 39 + by], cov);
          if (cov > .3) { o.face = 'squeeze'; o.straight = false; }
          qy *= 1 - .07 * sn; qx *= 1 + .05 * sn;
          const ok = win(u, .62, .68, .86, .95);
          camera(o, ok); face(o, 'awk', ok);
        }
        return { qx, qy };
      },
      N(o, u, loc, g, x) {
        const by = o.by || 0, d = x.idx * .03, nope = g.v === 'nope';
        const cov = nope ? win(u, .12 + d, .24 + d, .54, .62) : win(u, .12 + d, .24 + d, .6, .7);
        gaze(o, x.nx, x.ny, Math.min(1, cov * 1.5) * (1 - seg(u, .2 + d, .3 + d)) );
        hand(o, 'LH', [44.5, 34 + by], cov, 3); hand(o, 'RH', [55.5, 34 + by], cov, 3);
        if (cov > .05) { o.straight = false; o.thumb = null; }
        face(o, 'squeeze', cov);
        let lean = -x.nx * 6 * cov, dy = -x.ny * .05 * cov, dx = -x.nx * .05 * cov;
        if (nope) {
          const pk = win(u, .56, .62, .84, .94);
          gaze(o, x.nx, x.ny, pk); face(o, 'flat', pk);
        } else {
          // vinden fra nyset: et lite rykk bakover, hetta blafrer
          const j = pulse(u, .46, .56);
          lean += -x.nx * 6 * j; dy += -x.ny * .03 * j; o.tilt = (o.tilt || 0) - (x.nx || 1) * 7 * j;
          const lk = win(u, .62, .68, .86, .95);
          gaze(o, x.nx, x.ny, lk); face(o, x.idx % 2 ? 'laugh' : 'squint', lk);
        }
        return { lean, dx, dy };
      },
    },
    cue(g, rnd) {
      if (g.v === 'nope') return rnd() < .7 ? { u: .53, role: 'A', text: '…nope', ms: 900 } : null;
      return rnd() < .75 ? { u: .455, role: 'A', text: 'Achoo!', ms: 800 } : null;
    },
  },

  // Søvnig: A gjesper og siger sakte inn mot B; B ser oppgitt på spilleren, dytter A opp igjen – A våkner med et rykk
  lean: {
    dur: 3900, axis: 'h', w: 1,
    body(role, u, g) {
      const s = g.s;
      if (role === 'A') {
        const sag = seg(u, .2, .5) * (1 - seg(u, .6, .64));
        return { dx: s * .15 * seg(u, .22, .5) * (1 - seg(u, .6, .7)), lean: s * 8 * sag - s * 3 * win(u, .6, .64, .68, .8) };
      }
      return { dx: -s * .06 * win(u, .52, .58, .64, .72), lean: 0 };
    },
    fn: {
      A(o, u, loc, g, x) {
        const t = x.t, by = o.by || 0;
        const yw = win(u, .02, .07, .2, .25);
        o.by = by - 1.2 * yw; o.ly = lerp(o.ly || 0, -.8, yw);
        hand(o, 'LH', [34, 64 + by], yw * .6); hand(o, 'RH', [66, 64 + by], yw * .6);
        if (yw > .35) { o.face = 'yawn'; o.mouth = .45 + .55 * Math.sin(Math.PI * clamp01((u - .04) / .2)); o.thumb = null; o.wink = 0; o.blink = 0; }
        // døser: hodet siger mot B
        const nap = win(u, .22, .3, .6, .62);
        o.by = (o.by || 0) + 1.8 * nap; o.tilt = (o.tilt || 0) + t * 14 * nap; o.hx = lerp(o.hx ?? 50, 50 + t * 3, nap); o.ly = lerp(o.ly || 0, .6, nap);
        hand(o, 'LH', [39, 80 + by], nap * .8); hand(o, 'RH', [61, 80 + by], nap * .8);
        face(o, 'sleep', nap);
        // våkner med et rykk og ser seg rundt
        const wake = pulse(u, .6, .7);
        lift(o, 4 * pulse(u, .61, .68));
        const ar = win(u, .62, .66, .86, .95), sw = Math.sin((u - .62) / .26 * TAU);
        o.lx = lerp(o.lx || 0, 2 * sw, ar); o.hx = lerp(o.hx ?? 50, 50 + 1.8 * sw, ar);
        face(o, 'open', ar);
        face(o, 'awk', win(u, .8, .84, .9, .96));
        return { qy: 1 - .04 * pulse(u, .67, .73) };
      },
      B(o, u, loc, g, x) {
        const t = x.t;
        // merker det
        const see = win(u, .32, .38, .45, .5);
        gaze(o, t, .1, see); face(o, 'flat', see);
        // oppgitt blikk rett på spilleren
        const sigh = win(u, .44, .5, .53, .57);
        camera(o, sigh); face(o, 'flat', sigh, .2); o.by = (o.by || 0) + 1.2 * sigh;
        // dytter A opp igjen (hånda mot hodet til A)
        const push = win(u, .53, .58, .62, .67);
        hand(o, HK(t), x.P(50 + (-t) * 13, 33), push);
        if (push > .05) { o.straight = false; o.thumb = null; }
        gaze(o, t, 0, push);
        face(o, 'content', win(u, .68, .72, .9, .97));
        return { zd: push > .01 ? 1 : 0 };
      },
    },
    cue(g, rnd) { return rnd() < .45 ? { u: .65, role: 'A', text: 'Huh?', ms: 750 } : null; },
  },

  // Speilleken: B hermer etter A litt forsinket; A merker det, prøver en tullete positur, B hermer – begge sprekker
  mirror: {
    dur: 3900, axis: 'any', w: 1,
    fn: {
      A(o, u, loc, g, x) { mirrorRole(o, u, loc, x, 0, false); face(o, 'open', win(u, .24, .26, .29, .31)); },
      B(o, u, loc, g, x) { mirrorRole(o, u, loc, x, .065, g.vert ? false : true); },
    },
    cue(g, rnd) { return rnd() < .4 ? { u: .76, role: 'A', text: 'Pfft', ms: 800 } : null; },
  },

  // «Bø!» – A lister seg mot en som sover og skremmer; den sovende rykker til … og sover videre. A trekker på skuldrene
  boo: {
    dur: 3100, axis: 'any', w: 2.2, sleeper: true,
    fn: {
      A(o, u, loc, g, x) {
        const by = o.by || 0;
        const sneak = win(u, .02, .14, .26, .3);
        o.by = by + 2.6 * sneak;
        gaze(o, x.nx, x.ny, win(u, .02, .1, .9, .98));
        hand(o, 'LH', [42, 37 + by], sneak); hand(o, 'RH', [58, 37 + by], sneak);
        face(o, 'happy', sneak);
        // BØ!
        const boo = win(u, .28, .31, .38, .44);
        lift(o, 4 * pulse(u, .27, .4));
        hand(o, 'LH', [23, 27], boo, 3); hand(o, 'RH', [77, 27], boo, 3);
        if (sneak > .05 || boo > .05) { o.straight = false; o.thumb = null; }
        face(o, 'open', boo, .3);
        // venter … ingenting
        face(o, 'flat', win(u, .44, .48, .58, .6));
        // trekker på skuldrene
        const sh = win(u, .6, .66, .86, .95);
        hand(o, 'LH', [28, 57 + by], sh, 2); hand(o, 'RH', [72, 57 + by], sh, 2);
        o.by = (o.by || 0) - 1.6 * sh; o.tilt = (o.tilt || 0) + 6 * sh;
        camera(o, sh); face(o, 'awk', sh);
        const app = win(u, .02, .14, .5, .62);
        return { dx: x.nx * .12 * app, dy: x.ny * .07 * app };
      },
      B(o, u) {
        // rykker til (hodet opp), og sover straks videre – litt dypere
        o.startle = win(u, .305, .33, .41, .5);
        o.nod = (o.nod || 0) + 4 * win(u, .48, .56, .8, .95);
        return { dy: -.04 * pulse(u, .305, .37), qy: 1 + .05 * pulse(u, .305, .37), qx: 1 - .03 * pulse(u, .305, .37) };
      },
    },
    cue(g, rnd) { return rnd() < .75 ? { u: .3, role: 'A', text: 'Boo!', ms: 800 } : null; },
  },

  // Hermer etter den sta: A krysser armene og tramper som B; B glor, tramper én gang skikkelig – A blir flau
  stomp: {
    dur: 3300, axis: 'any', w: 2.2, stubborn: true,
    fn: {
      A(o, u, loc, g, x) {
        const by = o.by || 0;
        const mock = win(u, .03, .1, .44, .5);
        hand(o, 'LH', [61, 57 + by], mock); hand(o, 'RH', [39, 59 + by], mock);
        if (mock > .05) { o.straight = false; o.thumb = null; }
        face(o, 'stubborn', mock);
        gaze(o, x.nx, x.ny, win(u, .03, .1, .2, .26));
        o.ly = lerp(o.ly || 0, -1.4, win(u, .2, .26, .44, .5)); o.lx = lerp(o.lx || 0, -x.nx * .8, win(u, .2, .26, .44, .5));
        const st = Math.max(0, Math.sin((u - .14) / .14 * Math.PI)) * win(u, .12, .15, .4, .43);
        o.RF = [60, 95 - st * 6.5]; o.by = (o.by || 0) + (1 - st) * mock * .9;
        // B tramper tilbake: A skvetter og blir flau
        face(o, 'open', win(u, .47, .49, .53, .55), .3);
        const awk = win(u, .54, .6, .86, .95);
        innocent(o, awk); camera(o, awk); face(o, 'awk', awk);
        return { dy: -.015 * pulse(u, .47, .53) };
      },
      B(o, u, loc, g, x) {
        // snur seg sakte og glor
        const glare = win(u, .16, .32, .54, .6);
        o.lx = lerp(o.lx || 0, x.nx * 2.1, glare); o.ly = lerp(o.ly || 0, x.ny * 1.5, glare); o.hx = lerp(o.hx ?? 50, 50 + x.nx * 2.4, glare);
        // ett skikkelig tramp
        const st = pulse(u, .4, .5);
        o.RF = [60, 95 - st * 8];
        // snur nesa opp og vekk
        const huff = win(u, .58, .64, .86, .95);
        o.lx = lerp(o.lx || 0, -x.nx * 1.8, huff); o.ly = lerp(o.ly || 0, -1.5, huff); o.hx = lerp(o.hx ?? 50, 50 - x.nx * 2, huff);
        const hit = pulse(u, .48, .52);
        return { dy: .008 * hit, qy: 1 - .04 * hit, qx: 1 + .03 * hit };
      },
    },
    cue(g, rnd) { return rnd() < .5 ? { u: .5, role: 'B', text: 'Hmph!', ms: 800 } : null; },
  },
};

// speilleken: tre positurer, B følger etter (forsinket d, speilet hvis de står ved siden av hverandre)
const MPOSE = [
  { LH: [13, 47], RH: [87, 47], straight: true, face: 'happy' },                               // armene ut
  { LH: [39, 63], RH: [73, 11], tilt: -7, face: 'happy' },                                     // tekanne
  { LH: [27, 21], RH: [73, 21], RF: [66, 86], tilt: 6, face: 'wee', by: 1 },                   // «elggevir» og ett bein opp
];
function mirrorRole(o, u, loc, x, d, flip) {
  const by = o.by || 0;
  const W = [win(u, .05 + d, .13 + d, .22 + d, .28 + d), win(u, .3 + d, .38 + d, .46 + d, .52 + d), win(u, .54 + d, .61 + d, .7 + d, .76 + d)];
  // ser på den andre mellom positurene
  gaze(o, x.nx, x.ny, win(u, .02, .08, .92, .99) * .8);
  for (let i = 0; i < 3; i++) {
    const e = W[i]; if (e <= 0) continue;
    let p = MPOSE[i];
    if (flip) p = { ...p, LH: p.RH && [100 - p.RH[0], p.RH[1]], RH: p.LH && [100 - p.LH[0], p.LH[1]], RF: null, LF: p.RF && [100 - p.RF[0], p.RF[1]], tilt: -(p.tilt || 0) };
    hand(o, 'LH', [p.LH[0], p.LH[1] + (p.LH[1] > 36 ? by : 0)], e, 4); hand(o, 'RH', [p.RH[0], p.RH[1] + (p.RH[1] > 36 ? by : 0)], e, 4);
    if (p.RF) o.RF = lerpP(o.RF || [57, 95], p.RF, e);
    if (p.LF) o.LF = lerpP(o.LF || [43, 95], p.LF, e);
    o.tilt = (o.tilt || 0) + (p.tilt || 0) * e; o.by = (o.by || 0) + (p.by || 0) * e;
    o.straight = e > .7 && !!p.straight; o.thumb = null; o.wink = 0;
    if (e > .5) o.face = d && i === 0 ? 'flat' : p.face;
  }
  // begge sprekker av latter
  const lau = win(u, .77, .81, .93, .99);
  face(o, 'laugh', lau);
  lift(o, Math.abs(Math.sin(loc / 1000 * TAU * 2.4 + d * 20)) * 2.4 * lau);
  hand(o, 'LH', [40, 64 + (o.by || 0)], lau * .8); hand(o, 'RH', [60, 64 + (o.by || 0)], lau * .8);
}

export const GAG_ABORT_MS = 150;

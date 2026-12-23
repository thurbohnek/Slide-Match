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

// ═════════════════════════════ Pass 6: replikker – kommentator, farger, løpende gags, venner, Rollo ═════════════════════════════
// Ren data + små velgere (ingen DOM). main.js bruker dem direkte og gir dem videre til ui som deps.lines:
//   commentLine(kind, who, seed)        en kommentator-replikk (egne linjer for personen + felles), aldri gjentatt i økta
//   commentatorFor(level, chapters)     hvem som kommenterer: kapittelets historie-rollebesetning (levels.CHAPTERS[].story)
//   speechLine(color, ctx, seed)        figur-replikk etter kontekst: 'early' | 'winQuick' | 'winClose'
//   townGag(who, chapter) / TOWN_GAGS   løpende gags per bysbarn, ett trinn per kapittel, med utbetaling (payoff) ved L48
//   gagPayoffs(maxLevelWon)             [{who, title, text}] – utbetalinger som er låst opp (C2 viser dem i byen)
//   friendLine(kind, name, count, seed) 'back' (står på brettet igjen) | 'again' (reddet igjen) | 'bubble' (figuren selv)
//   rolloLine(kind, {par, round}, seed) 'tease' | 'beaten' | 'matched' – Ringmaster Rollos rekord (3★-runden)
//   lineCount()                         antall kommentatorlinjer i alt (≥ 200)
// Plassholdere: {name}, {n}, {par}, {round}, {who}.

const usedLines6 = new Set();
function hash6(a, b = 0) { let h = (a | 0) * 374761393 + (b | 0) * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; }
// en linje som ikke er brukt i økta ennå; er alle brukt, begynner lista på nytt
export function freshLine(arr, seed = 0) {
  if (!Array.isArray(arr) || !arr.length) return '';
  const s = hash6(seed | 0, arr.length);
  for (let k = 0; k < arr.length; k++) { const l = arr[(s + k) % arr.length]; if (!usedLines6.has(l)) { usedLines6.add(l); return l; } }
  for (const l of arr) usedLines6.delete(l);
  const l = arr[s % arr.length]; usedLines6.add(l); return l;
}
const fill = (t, v = {}) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m));

// ---- kommentatoren: felles linjer per anledning
export const COMMENT_SHARED = {
  start: ['Good luck out there!', 'The whole town is watching!', 'You can do this!', 'Let’s rescue some friends!', 'Fresh board, fresh chances!', 'Everybody ready? Then slide!'],
  combo: ['Ladies and gentlemen … a SUPER COMBO!', 'Did everyone see that?!', 'Now THAT is teamwork!', 'Put that one in the town paper!', 'I need to sit down. Wow.', 'Somebody frame that move!'],
  cascade: ['It just keeps going!', 'Again! And again!', 'Look at them tumble!', 'What a chain reaction!', 'Domino day!', 'They can’t stop falling for you!'],
  chain: ['Hand in hand – lovely!', 'What a conga line!', 'Everybody holding hands!', 'Friendship is a chain reaction.', 'Link up, everyone!'],
  specials: ['Special guests on the board!', 'Oh, fancy figures!', 'Now we’re talking!', 'The specials are lining up!', 'Who invited the VIPs?'],
  perfect: ['Every slide counted. Bravo!', 'Not a slide wasted!', 'A perfect round. I’m writing this down.', 'Textbook! Literally – I’m adding it to the textbook.'],
  goal: ['That goal is done!', 'Tick! One down.', 'Done and dusted!', 'One goal in the bag!', 'Cross that one off!'],
  bigRound: ['What a round!', 'That’s a lot of rescued friends!', 'The bus to town is full!', 'The town will need more chairs.'],
  last: ['Last round – make it count!', 'One more round. We believe in you!', 'Final round! No pressure …', 'Last chance – the town is holding its breath!', 'This is it. The big one.'],
  quiet: ['Hmm. Tricky board.', 'Take your time.', 'Deep breath …', 'Every board has a secret.', 'Look for the long slides.', 'Sometimes the best match is two slides away.'],
  hint: ['Psst … try this one.', 'Between you and me …', 'A little birdie told me …', 'I’d look over there, if I were you.'],
  winQuick: ['Rounds to spare! Show-off.', 'That was quick!', 'Done early – parade time!', 'Fastest rescue this side of the river!'],
  winClose: ['Phew! Just in time!', 'Down to the wire!', 'My heart! That was close!', 'Last round, last second – what a finish!'],
  winMid: ['Lovely work!', 'Level done – well played!', 'The town says thank you!', 'Another happy crowd heads home!'],
  lossNear: ['Ooh, so nearly! The next try brings new figures.', 'Nearly there! Again – it’ll play out differently.', 'So close I could taste it. Again?', 'One tiny bit short. Next time!'],
  lossSad: ['Tough one! Next try, new figures drop in.', 'Not this time. Fresh refills on the next try!', 'Chin up – every try plays out differently.', 'Tricky board. Let’s go again!'],
  birthday: ['A birthday on the board! Be gentle.', 'Party hats on – someone’s birthday!', 'Rescue the birthday kid – there’s cake waiting!'],
  friendBack: ['Look who wandered off again – {name}!', '{name} is back on the board. Of course.', 'Is that {name}? AGAIN?'],
  friendAgain: ['{name} got lost AGAIN. That’s {n} times!', 'Rescued {name} for the {nth} time. Should we get a map?', '{name}, home again. See you next week, probably.'],
};
// ---- egne linjer per bysbarn (personlighet)
export const COMMENT_OWN = {
  'Mayor Puff': {
    start: ['As mayor, I approve of this level.', 'I have prepared a short speech. It’s eleven pages.', 'Citizens! Slide responsibly.', 'I hereby declare this level … open!'],
    perfect: ['Perfect! I had nothing to do with it. I’ll mention that I did.', 'A perfect round! Somebody fetch the good ribbon.'],
    bigRound: ['So many new citizens! I’ll need a bigger speech.', 'The town hall is running out of name tags!'],
    combo: ['A super combo! I declare a holiday!', 'This calls for a statue. Of me, watching it.', 'Put it in the town charter!'],
    cascade: ['Order! Order! … Oh, never mind, keep going!', 'Like my speeches – it just keeps going!', 'I did not approve this many falls. I love it.'],
    chain: ['Holding hands? Very civic.', 'A chain! Like my mayoral chain, but friendlier.'],
    specials: ['Distinguished guests! Somebody fetch the red carpet.', 'VIPs! I’ll need to shake all those hands.'],
    goal: ['Goal achieved. Write that in the minutes.', 'Excellent. I’ll take partial credit.'],
    last: ['Last round! I’ve prepared two speeches.', 'Final round. Win or lose, I’m giving a speech.', 'Last round – and my hat is on the line!'],
    quiet: ['Hmm. Let me consult my advisers. They’re also confused.', 'A thinking pause. Very mayoral.'],
    winQuick: ['Done already? My speech isn’t even warm!', 'So fast I skipped page one!'],
    winClose: ['Phew! I had a resignation letter ready.', 'Just in time! Where did I put my hat?'],
    winMid: ['Splendid! A ribbon for everyone!', 'On behalf of the town: thank you, and well done!'],
    lossNear: ['So close! I declare that a moral victory.', 'Nearly! The committee demands a rematch.'],
    lossSad: ['A setback. I’ll schedule a meeting about it.', 'Not today. Tomorrow’s agenda: try again!'],
    hint: ['Official advice from the town hall:', 'My advisers suggest … this one.'],
  },
  'Granny Knit': {
    start: ['Off you go, dear. Wrap up warm.', 'Mind the slides, dear, they’re slippery.', 'I’ll knit while you play. Don’t mind the clicking.', 'Have you eaten? You look peckish. Play first.'],
    perfect: ['Not a loose thread, dear.', 'Neat as a new pair of socks.'],
    bigRound: ['So many of them! I’ll need more wool.', 'What a crowd, dear. Hats for everyone!'],
    combo: ['Oh my! My knitting flew off!', 'Goodness! I dropped forty stitches!', 'Now that’s a pattern I’ve never seen!'],
    cascade: ['Like a dropped ball of yarn!', 'Tumbling like kittens in a wool basket!', 'Oh, they do keep coming, don’t they?'],
    chain: ['Holding hands – just like we did at the dances.', 'A lovely chain. Like crochet!'],
    specials: ['Such fancy ones! Do they need scarves?', 'Oh, those special ones are dressed for a party.'],
    goal: ['Well done, dear. Have a biscuit.', 'That one’s finished – like a good sock.'],
    last: ['Last round, dear. No rushing.', 'Last round. I’ve got tea ready either way.', 'Last row, dear. Steady hands.'],
    quiet: ['Take your time. Patterns need patience.', 'Hmm, a knotty one. Unpick it slowly.'],
    winQuick: ['Done already? Your tea isn’t even cool!', 'Quick as a knitting needle, you are.'],
    winClose: ['Oh, my heart! Just in time, dear.', 'Phew. I nearly dropped a stitch.'],
    winMid: ['There you go, dear. Lovely work.', 'Well done! I’ll knit you a medal.'],
    lossNear: ['So close, dear. Again – I believe in you.', 'Nearly! One more row, as I always say.'],
    lossSad: ['Never mind, dear. Even I drop stitches.', 'A cup of tea, then another try.'],
    hint: ['Here’s a little tip from your granny:', 'Psst, dear – try this one.'],
  },
  'Baker Bun': {
    start: ['Nobody tell me about the cream puffs.', 'Ovens are hot, figures are ready!', 'I’ve baked a lucky bun for this one.', 'Let’s cook up something sweet!'],
    perfect: ['Not a crumb left over!', 'Weighed, measured, perfect!'],
    bigRound: ['That’s a full tray of friends!', 'They’ll all want buns. I’d better get baking!'],
    combo: ['Hot out of the oven!', 'That combo rose like a soufflé!', 'Chef’s kiss! Mwah!'],
    cascade: ['Oh, the whole tray is sliding!', 'Like flour everywhere! Delicious chaos!', 'Layers on layers – like a good croissant!'],
    chain: ['Linked like a string of sausages!', 'Holding hands – like a pretzel!'],
    specials: ['Specials of the day!', 'Fresh specials! Get them while they’re hot!'],
    goal: ['Done! Like a perfect crust.', 'Out of the oven and onto the shelf!'],
    last: ['Last round. Timer’s ticking – ding!', 'Final batch! Make it a good one!', 'Last round. Don’t let it burn!'],
    quiet: ['Let the dough rest. Then slide.', 'Hmm. A recipe needs thinking.'],
    winQuick: ['Done before the buns were! Impressive.', 'Quick bake! Golden brown!'],
    winClose: ['Pulled out just before it burned!', 'Phew – saved the batch!'],
    winMid: ['Baked to perfection!', 'Golden on the outside, brilliant on the inside!'],
    lossNear: ['Nearly baked! A few more minutes, next time.', 'So close! The dough just needs another go.'],
    lossSad: ['Bit of a flop. Even soufflés fall.', 'Burnt that one. Fresh batch?'],
    hint: ['Secret recipe, just for you:', 'Here’s the baker’s tip:'],
  },
  'Tilly the Builder': {
    start: ['Hard hats on, everyone!', 'Measure twice, slide once!', 'Let’s build something great!', 'Tools ready. Figures ready. Go!'],
    perfect: ['Every nail used. Every single one.', 'Perfectly level. I checked.'],
    bigRound: ['We’re going to need a bigger house!', 'So many! I’ll fetch the long benches.'],
    combo: ['Now that’s solid work!', 'Load-bearing combo! Structurally sound!', 'I couldn’t have built that better myself!'],
    cascade: ['Like dominoes – beautiful!', 'Falling down – on purpose!', 'Controlled demolition! My favourite!'],
    chain: ['A solid chain! Strong as steel.', 'Linked up like scaffolding!'],
    specials: ['Specialist crew on site!', 'The experts have arrived!'],
    goal: ['Job done! Next job!', 'Built! Signed off!'],
    last: ['Last round – finish the roof!', 'Final round. Deadline’s today!', 'Last round. Hammer time!'],
    quiet: ['Check the blueprints. There’s a way.', 'Every wall has a weak spot. Find it.'],
    winQuick: ['Ahead of schedule! Never happens!', 'Done early – under budget, too!'],
    winClose: ['Finished on deadline day! Classic.', 'Phew – the last nail just in time!'],
    winMid: ['Good build! Solid work.', 'Done right. Inspected and approved.'],
    lossNear: ['Nearly finished! Just the last brick.', 'So close – one more beam!'],
    lossSad: ['Back to the drawing board!', 'Knock it down, build it better!'],
    hint: ['Builder’s tip:', 'Here’s where I’d start:'],
  },
  'Ringmaster Rollo': {
    start: ['Roll up, roll up!', 'Ladies and gentlemen … the main event!', 'Under the big top: YOU!', 'The show must go on – starting now!'],
    perfect: ['Flawless! I’ll be charging extra for that one.', 'Not one foot wrong! Bravo!'],
    bigRound: ['Standing room only tonight!', 'A full house! I love a full house!'],
    combo: ['The crowd goes WILD!', 'Bravo! Encore! ENCORE!', 'That trick belongs in my circus!'],
    cascade: ['A flying trapeze of figures!', 'Hold on to your hats!', 'And the crowd gasps!'],
    chain: ['A human pyramid – sideways!', 'The famous holding-hands act!'],
    specials: ['Star performers in the ring!', 'All the acrobats are here!'],
    goal: ['Ta-daaa! One act down!', 'Applause, please!'],
    last: ['And now … the grand finale!', 'Last act, folks! Drumroll!', 'Final round – the trick of the night!'],
    quiet: ['Even clowns need a think.', 'The tension! The suspense!'],
    winQuick: ['Faster than my cannon act!', 'Show over already? Encore!'],
    winClose: ['A cliffhanger ending! Classic showbiz.', 'Saved the best for last!'],
    winMid: ['Take a bow!', 'What a show! Bravo!'],
    lossNear: ['So close! The crowd wants a rematch!', 'Nearly! Tomorrow’s show will be better.'],
    lossSad: ['Even the best acts flop sometimes.', 'Curtain down. Curtain up again!'],
    hint: ['A trick of the trade:', 'Psst – the trick is right here:'],
  },
  'Lamplighter Lou': {
    start: ['Lamps are lit. Ready when you are.', 'Evening, friend. Let’s light it up.', 'I’ll keep a lamp on for you.', 'Nice and steady. Here we go.'],
    perfect: ['Every lamp lit. Not one match wasted.', 'Steady as a flame. Perfect.'],
    bigRound: ['So many faces in the light tonight.', 'I’ll leave the lamps on for all of them.'],
    combo: ['Now THAT lights up the evening.', 'Brighter than every lamp in town!', 'Fireworks without the fire!'],
    cascade: ['One lamp lights the next …', 'Like lamps going on down the street.', 'Glowing all the way down!'],
    chain: ['A string of lights!', 'Linked like fairy lights. Lovely.'],
    specials: ['Shining specials!', 'Look how those ones glow.'],
    goal: ['That one’s lit!', 'Another lamp burning bright.'],
    last: ['Last round. Last lamp. Make it glow.', 'Final round – one more light to go.', 'Nearly dark. One more round.'],
    quiet: ['Patience. Even lamps take a moment.', 'Quiet board. Let it simmer.'],
    winQuick: ['Done before sunset!', 'Quick! The lamps barely warmed up.'],
    winClose: ['Just before the lights went out!', 'Phew. Last lamp, lit.'],
    winMid: ['Lights on, job done.', 'Glowing work, friend.'],
    lossNear: ['Nearly bright enough. One more try.', 'So close – just a flicker away.'],
    lossSad: ['The lamp went out. We’ll light it again.', 'Dark round. The next one will shine.'],
    hint: ['Follow the light:', 'I’d shine a lamp on this one:'],
  },
};
export const TOWNSFOLK6 = Object.keys(COMMENT_OWN);
export function commentLine(kind, who, seed = 0, vars) {
  // pass 8: figurens egne, ubrukte linjer først, så de felles – ellers fikk Tilly «textbook» og Granny «VIPs»
  const own = COMMENT_OWN[who]?.[kind] || [], left = own.filter(l => !usedLines6.has(l));
  const arr = left.length ? left : [...own, ...(COMMENT_SHARED[kind] || [])];
  return arr.length ? fill(freshLine(arr, seed), vars) : '';
}
export function lineCount() {
  let n = 0;
  for (const k in COMMENT_SHARED) n += COMMENT_SHARED[k].length;
  for (const w in COMMENT_OWN) for (const k in COMMENT_OWN[w]) n += COMMENT_OWN[w][k].length;
  for (const w in TOWN_GAGS) n += TOWN_GAGS[w].stages.length + 1;
  return n;
}
// Hvem kommenterer: kapittelets historie (de som snakker der), på rundgang per bane i kapittelet.
// Tour: alle bysbarn på rundgang per stopp. Ukjent: Mayor Puff.
export function commentatorFor(level, chapters) {
  const F = TOWNSFOLK6;
  if (!level) return F[0];
  if (level.tour) return F[((level.tour | 0) + 4) % F.length];
  const ch = (Array.isArray(chapters) ? chapters : []).find(c => c && c.id === level.chapter);
  const cast = [];
  for (const l of ch?.story || []) if (l && COMMENT_OWN[l.who] && !cast.includes(l.who)) cast.push(l.who);
  if (!cast.length) return F[(((level.chapter | 0) || 1) - 1) % F.length];
  // banens plass i kapittelet: første bane -> første i historien (ch 11: Mayor, Granny, Tilly)
  const ids = (Array.isArray(ch.levels) ? ch.levels : []).map(x => (typeof x === 'object' ? x?.id : x));
  let i = ids.indexOf(level.id); if (i < 0) i = (level.id | 0);
  return cast[i % cast.length];
}

// ---- figur-replikker etter kontekst (fargens personlighet: rød utålmodig, gul glad, grønn rolig, blå forvirret,
// lilla drømmende, oransje kjepphøy). 'early' erstatter «Finally!»-linjer i de første rundene.
export const SPEECH_CTX = [
  { early: ['Let’s go!', 'Move it, move it!', 'Right, we’re off!'], winQuick: ['Ha! Quick work!', 'Done. Next!', 'That’s how it’s done!'], winClose: ['Phew. FINALLY!', 'About time!', 'Done at last!'] },
  { early: ['Yippee, we’re off!', 'Hooray, a match!', 'This is fun already!'], winQuick: ['Yippee, we won!', 'Party time!', 'Already? Hooray!'], winClose: ['Just in time – yippee!', 'Phew-hooray!', 'We did it! Barely! Yay!'] },
  { early: ['Nice start.', 'Good. Steady.', 'Calm beginning.'], winQuick: ['Nice. Very nice.', 'Well done. Calmly done.', 'Smooth.'], winClose: ['Close … but calm.', 'Well done. Breathe out.', 'That was tense. Lovely.'] },
  { early: ['Wait, it started?', 'Did we just match?', 'Oh! Was that us?'], winQuick: ['We won? Already?', 'Was that it? Wow!', 'Hang on, we won?'], winClose: ['Did we … just make it?', 'Last second? Really?', 'So we won? Phew?'] },
  { early: ['Ooh, a lovely start …', 'Like waking from a dream …', 'Mmm, sparkly …'], winQuick: ['What a quick dream …', 'Magical … and quick!', 'Over before I woke up …'], winClose: ['A dream … just in time …', 'Magic at the last moment …', 'Sigh … we made it …'] },
  { early: ['Easy start.', 'Warming up.', 'Just getting going.'], winQuick: ['Easy win.', 'As expected.', 'Too easy.'], winClose: ['Planned it that way.', 'Totally meant to cut it close.', 'Never in doubt. Mostly.'] },
];
export function speechLine(color, ctx, seed = 0) {
  const set = SPEECH_CTX[color | 0] || SPEECH_CTX[1];
  return freshLine(set[ctx] || set.early, seed);
}
// tekster som høres sarkastiske ut tidlig / etter en rask seier
export const LATE_ONLY = /\b(finally|at last|about time|we[’']re waiting|hello\?|come on)\b/i;

// ---- bysbarnas løpende gags: ett trinn per kapittel (1–11), utbetaling når L48 er vunnet
export const TOWN_GAGS = {
  'Baker Bun': { title: 'The Cream Puff Mystery', stages: [
    'Has anyone seen my cream puffs? I made twelve.',
    'Eleven cream puffs. I counted twice.',
    'Rollo swears his cannon was empty. There was cream on it.',
    'I’ve set a trap: one cream puff, one bell, one very bored Bun.',
    'The bell rang. Nobody was there. The cream puff was gone.',
    'Footprints in the flour! Small ones. Very round.',
    'The footprints lead to … the town hall?!',
    'The Mayor says he was “inspecting the pastry”.',
    'Evidence: a hat with whipped cream in it.',
    'I’m baking one last batch. Then we’ll see.',
    'Tonight, I watch the oven. All night.' ],
    payoff: { title: 'Mystery solved!', text: 'The cream puff thief was Mayor Puff all along. The clue was in the name. He’s paying in speeches.' } },
  'Mayor Puff': { title: 'The Never-ending Speech', stages: [
    'A short speech to open the town: one page.',
    'Two pages today. Short, by my standards.',
    'Four pages. The pigeons have started to leave.',
    'Seven pages! Granny fell asleep at page three.',
    'Ten pages. I had to stop for lunch in the middle.',
    'Fifteen pages. Tilly built a bench for the audience.',
    'Twenty pages! The audience built a second bench.',
    'My speech now has chapters. And an index.',
    'Thirty pages. Lou had to light the lamps halfway through.',
    'Fifty pages. Rollo sold popcorn.',
    'For the big finale I’m writing the longest speech ever!' ],
    payoff: { title: 'The shortest speech', text: 'At the big finale Mayor Puff stood up, looked at the crowd and said: “Thank you.” Best speech ever. Standing ovation.' } },
  'Granny Knit': { title: 'The Big Jumper', stages: [
    'I’m knitting a little something. Just a scarf.',
    'The scarf is now longer than the bakery.',
    'I may have knitted around a lamp post. It looked cold.',
    'The lamp post has a matching hat now.',
    'Somebody’s sheep is wearing my socks. Good.',
    'I ran out of wool and started on the curtains.',
    'Tilly asked for the bandstand’s measurements. Hmm, why ever …',
    'Don’t look at the bandstand. It’s a surprise.',
    'Nearly done. Just the sleeves. Bandstands have sleeves, don’t they?',
    'Last stitches. Bring snow – this jumper is ready.',
    'Hats for the whole town! And one more thing …' ],
    payoff: { title: 'The bandstand jumper', text: 'Granny unveiled it: the bandstand now wears a giant cosy jumper. With a pocket. Bun keeps buns in it.' } },
  'Tilly the Builder': { title: 'The Secret Project', stages: [
    'I’m planning a secret project. Big. Very big.',
    'Measurements done. Bigger than I thought.',
    'I need more planks. All of them.',
    'Don’t ask about the scaffolding by the river.',
    'Okay, it’s a slide. But it’s a SECRET slide.',
    'The slide now goes around the bakery. Twice.',
    'Bun wants a cream puff dispenser at the bottom. Approved.',
    'Safety test: Rollo went down it. He’s fine. Mostly.',
    'It loops! I did not plan the loop. The loop happened.',
    'Painted! Every colour of the figures.',
    'Opening day is coming. Bring your bravest friend.' ],
    payoff: { title: 'The Grand Slide', text: 'Tilly opened the biggest slide in the land. Every rescued friend went down it twice. That’s where the name came from.' } },
  'Ringmaster Rollo': { title: 'The Human Cannonball', stages: [
    'One day I’ll be fired from my own cannon. Mark my words.',
    'Cannon polished. Helmet polished. Moustache polished.',
    'Practice shot with a melon. Bun is still cross.',
    'Practice shot with a cream puff. Bun is VERY cross.',
    'Granny knitted me a flying suit. It has a hood.',
    'I measured the field. And the pond. Just in case.',
    'Tilly built me a landing pad. She called it “optimistic”.',
    'The Mayor wants a speech before the launch. Uh-oh.',
    'Practice countdown: three, two … I sneezed.',
    'Lou will light the fuse. Lou has never missed.',
    'Tonight is the night! Tell everyone!' ],
    payoff: { title: 'Lift-off!', text: 'Rollo finally flew from his cannon – right over the town and into Baker Bun’s dough. Perfect landing, he says.' } },
  'Lamplighter Lou': { title: 'The Missing Star', stages: [
    'I count the stars every night. One is always missing.',
    'Still one short. I counted with my glasses on.',
    'I lit an extra lamp in case the star is lost.',
    'Maybe the star is shy. I left it a cup of cocoa.',
    'The cocoa was gone. That was probably Bun.',
    'I asked the Mayor. He made a speech about stars.',
    'Granny says stars like warm socks. I’m not sure.',
    'Rollo offered to fire me up there to look. No thank you.',
    'I think the star is somewhere in town.',
    'I’ve made a lantern for it. Just in case it comes home.',
    'Tonight I’ll count one more time.' ],
    payoff: { title: 'Found it!', text: 'Lou counted again and smiled: the missing star was you – the one who brought everyone home. Lou gave you the lantern.' } },
};
// trinnet for kapittel ch (1–11; over 11 = siste)
export function townGag(who, chapter) {
  const g = TOWN_GAGS[who]; if (!g) return '';
  const i = Math.max(0, Math.min(g.stages.length - 1, ((chapter | 0) || 1) - 1));
  return g.stages[i];
}
// utbetalingene: låst opp når den siste banen (48) er vunnet
export function gagPayoffs(maxLevelWon = 0, lastLevel = 48) {
  if ((maxLevelWon | 0) < lastLevel) return [];
  return Object.entries(TOWN_GAGS).map(([who, g]) => ({ who, title: g.title, payoffTitle: g.payoff.title, text: g.payoff.text }));
}

// ---- venner som kommer tilbake (store.returningFriend)
const nth = n => { n = n | 0; const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'; return n + s; };
export const FRIEND_BUBBLES = ['Not again!', 'I just like the ride!', 'Hi! Me again!', 'Did you miss me?', 'I took a wrong turn. Again.', 'Same time next week?', 'Ooh, I know the way now!', 'I only popped out for milk!'];
export function friendLine(kind, name, count = 1, seed = 0) {
  if (kind === 'bubble') return freshLine(FRIEND_BUBBLES, seed);
  const k = kind === 'again' ? 'friendAgain' : 'friendBack';
  return fill(freshLine(COMMENT_SHARED[k], seed), { name: name || 'Dot', n: count | 0, nth: nth(count) });
}

// ---- Ringmaster Rollos rekord (par = 3★-runden)
export const ROLLO_LINES = {
  tease: ['I did this one in round {par}. Bet you can’t!', 'Round {par}, that’s my record. Beat THAT!', 'My record here: round {par}. Good luck, kid!'],
  beaten: ['Round {round}?! Rematch! Tomorrow! No – NOW!', 'WHAT? Round {round}? I demand a recount!', 'Round {round}… fine. FINE. You’re in the circus now.', 'Beaten! By round {round}! My moustache is drooping.'],
  matched: ['Round {round}. Same as me. A tie goes to the ringmaster!', 'Matched my record! Hmph. Lucky slide.', 'Round {round} – just like me. We should team up.'],
};
export function rolloLine(kind, vars = {}, seed = 0) {
  return fill(freshLine(ROLLO_LINES[kind] || ROLLO_LINES.tease, seed), vars);
}

// ═════════════════════════════ Pass 7: nye ting – lucky board, Pip, Postmannen, Tour-vri, svimmel, ivrige, din bursdag ═════════════════════════════
// extraLine(kind, seed, vars) -> én kort, morsom linje (aldri gjentatt i økta før lista er brukt opp). Plassholdere: {name}, {twist}, {n}.
export const EXTRA_LINES = {
  // lucky board (engine state.lucky.id) – sagt av den som står bak (state.lucky.by)
  luckyRainbow: ['Rainbow row! I had it polished specially.', 'Look – a whole row holding hands already! I may cry.', 'A rainbow row! Officially lucky. I checked the paperwork.'],
  luckySleepover: ['Sleepover! Wake one and they ALL get up. Pyjamas optional.', 'Pyjama party on the board! One alarm clock wakes the lot.', 'Shh … sleepover. Wake one, and the rest come running.'],
  luckyBakery: ['Bakery delivery! One Lifter, still warm from the oven.', 'Fresh from the oven: a Lifter! Mind, it’s hot.', 'I baked you a Lifter. Don’t eat it – match it!'],
  // Pip the Mischief Kid
  pipIntro: ['That’s Pip in the stripy hood. He swaps places at the end of every round – the arrow shows where. Match next to him twice to catch him!'],
  pipSwap: ['Hee hee!', 'Swapsies!', 'Can’t catch me!', 'Wrong spot, sorry!', 'Ta-daa – moved!', 'Peekaboo!'],
  pipHit: ['Hey! That tickles!', 'Missed me! … mostly.', 'Okay, that was close!', 'Eep! One more and I’m done for!'],
  pipCaught: ['Caught you, Pip! Off to town – behave!', 'Got him! Pip’s moving to town. Lock up the buns.', 'Pip is caught! He says it was all a test.', 'Pip caught! He promises to be good. Fingers crossed.'],
  pipCaughtBubble: ['Aww, no fair!', 'Fine, FINE. Town it is!', 'Best two out of three?', 'I let you win!'],
  // Postmannen
  postmanIntro: ['New: the Postman – match him and he rides to the spot where you need help most.'],
  postmanSay: ['Special delivery!', 'Sign here, please!', 'Parcel for you!', 'Express post!', 'Mind the bike!'],
  // Tour: vri på stoppet
  twist: ['Twist of the stop: {twist}!', 'Today’s twist: {twist}. Keep your hat on!', 'This stop has a twist: {twist}.'],
  // pass 8: Mayor Puff blir avbrutt av det første skyvet (main: mayorSpeech)
  mayorCut: ['Dear citizens, on this historic occa–', 'My friends, page one of forty: when I was a young ma–', 'It is with great pleasure that I hereby anno–'],
  mayorCutAfter: ['… I’ll start again later.', '… fine. The short version: hooray.', '… nobody ever hears page two.'],
  // pass 8: gratis hjelp etter tre tap, og et puff når to runder på rad ikke rører målene
  helpLifter: ['Tricky one! Here’s a Lifter to get you going.', 'The town sent a Lifter to help. No charge!', 'A free Lifter, with love from the town.'],
  // svimmel (rad/kolonne dratt rundt 3+ ganger)
  dizzy: ['Whoa … again!', 'The board is spinning!', 'Which way is up?', 'I need a sit-down.', 'Wheee … urp.', 'Again! No – wait – no!', 'My hood is on backwards!', 'Stop the ride, I want to get off!'],
  dizzySneeze: ['Aaa … CHOO!', 'Ah … ah … ACHOO!', 'Sorry – dizzy sneeze!'],
  // ivrige siste figurer (engine state.eager / hop)
  eagerIntro: ['The last ones are eager! They’ll hop into any match right next to them.'],
  eagerHop: ['Wait for me!', 'Me too! Me too!', 'Coming!', 'Hop!', 'Don’t leave without me!'],
  // spillerens bursdag (store.isPlayerBirthday)
  playerBdayGreet: ['Happy birthday! The whole town is wearing party hats today.', 'It’s your birthday! Cake in the square after this level.', 'Happy birthday to you! Even the guards are smiling today.', 'Birthday alert! Everybody, party hats ON.'],
  playerBdayRollo: ['It’s your birthday, so … fine. The record is yours today. Happy birthday!', 'My record, gift-wrapped. Don’t get used to it!', 'Happy birthday! I concede. Just today. Just this once.'],
};
// pass 8: ett puff mot målet når to runder på rad ikke har flyttet noe mål (main: nudge). Nøkkel = måltype.
export const NUDGE = {
  chain: 'Tip: a chain needs two colours matched end to end – line up two groups that touch.',
  link: 'Tip: figures hold hands when two matches of different colours touch. Line them up end to end.',
  square: 'Tip: a square is four of one colour in a 2×2 block. Look for three that already sit together.',
  special: 'Tip: four in a line or more makes a special figure. Look for three with one gap.',
  combo: 'Tip: slide two special figures next to each other for a super combo.',
  wake: 'Tip: match right next to the sleepers to wake them.',
  crate: 'Tip: match right next to a crate to smash it.',
  paint: 'Tip: squares are chalked where you make matches – aim for the bare spots.',
  home: 'Tip: travellers go home at the bottom row. Slide their column down.',
  guard: 'Tip: match right next to a guard to send him off.',
  umbrella: 'Tip: put a figure with an umbrella into a match to pop it.',
  snow: 'Tip: match on top of the snow to clear it.',
  snowman: 'Tip: match right next to a snowman to melt him.',
  pip: 'Tip: watch Pip’s arrow, and match next to the spot he hops to.',
  rescue: 'Tip: matches of the goal’s colour count most right now.',
};
export const nudgeLine = type => NUDGE[type] || '';
export function extraLine(kind, seed = 0, vars) {
  const arr = EXTRA_LINES[kind];
  return arr && arr.length ? fill(freshLine(arr, seed), vars) : '';
}
// hvilket lykke-brett -> linje-nøkkel
export const LUCKY_KIND = { rainbow: 'luckyRainbow', sleepover: 'luckySleepover', bakery: 'luckyBakery' };

// audio.js – all lyd syntetisert med WebAudio, ingen lydfiler.
//
// export function createAudio() -> { unlock(), hei(step), clasp(), snap(), whoosh(), cheer(size), star(i), friend(n), pop(),
//   stomp(), door(), thud(), ui(), win(), lose(), setMuted(b), muted,
//   charge(sec), boom(power), hammer(), chest(), parade(on) }
// charge: glød som bygger seg opp (superkombo), boom: smellet. parade(true/false): Festparadens marsj (løkke) av/på.
//
// Kjede: stemmer -> bus -> (tørr + liten romklang) -> master-gain -> kompressor -> myk metning (tanh) -> ut.
// Metningskurven er begrenset til ±0.92, så signalet kan aldri klippe uansett hvor mange lyder som overlapper.
// Valgfritt (for test): createAudio({ context }) bruker en gitt (Offline)AudioContext.

const MASTER = 0.8;

export function createAudio(opts = {}) {
  let ctx = opts.context || null;
  const external = !!opts.context;
  let muted = !!opts.muted;
  let nodes = null;           // { bus, master, ... }
  let noiseBuf = null;
  const recent = new Map();   // navn -> [tidspunkter] for å dempe stabling

  // ---------- oppsett ----------
  function ensure() {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
    }
    if (!nodes) build();
    return ctx;
  }

  function build() {
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 10;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.22;

    // myk metning som sikkerhetsnett: y = 0.92*tanh(1.1x)
    const shaper = ctx.createWaveShaper();
    const N = 2048, curve = new Float32Array(N);
    // nesten lineær rundt 0 (helning ≈ 1), runder mykt av mot ±0.92 ved |x| = 1
    const K = 1.4, norm = 0.92 / Math.tanh(K);
    for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; curve[i] = norm * Math.tanh(K * x); }
    shaper.curve = curve;
    shaper.oversample = '2x';

    const bus = ctx.createGain();       // alle stemmer kobles hit
    bus.gain.value = 1;

    // liten, varm romklang (syntetisk impulsrespons)
    const verb = ctx.createConvolver();
    verb.buffer = makeImpulse(1.1, 2.6);
    const verbSend = ctx.createGain(); verbSend.gain.value = 0.16;
    const verbLP = ctx.createBiquadFilter(); verbLP.type = 'lowpass'; verbLP.frequency.value = 4200;
    // fjern helt lav rumling
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 35; hp.Q.value = 0.6;

    bus.connect(hp);
    hp.connect(master);
    hp.connect(verbSend); verbSend.connect(verbLP); verbLP.connect(verb); verb.connect(master);
    master.connect(comp); comp.connect(shaper); shaper.connect(ctx.destination);

    nodes = { bus, master, comp, shaper };
    noiseBuf = makeNoise(2);
  }

  function makeNoise(sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < len; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; d[i] = seed / 2147483648 - 1; }
    return b;
  }

  function makeImpulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    let seed = 987654321;
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const t = i / len;
        const pre = Math.min(1, i / (ctx.sampleRate * 0.008)); // myk start
        d[i] = (seed / 2147483648 - 1) * Math.pow(1 - t, decay) * pre;
      }
    }
    return b;
  }

  // Returnerer starttid, eller -1 hvis lyden ikke skal spilles (dempet/ikke låst opp/for mye stabling).
  function begin(name, maxStack = 3, windowSec = 0.045) {
    if (muted) return -1;
    // ingen lydkontekst før første brukerhandling (unngår nettleservarsel ved f.eks. kistelyd på forsiden)
    if (!ctx && !external && typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) return -1;
    if (!ensure()) return -1;
    if (!external && ctx.state !== 'running') {
      // ikke bygg opp kø av lyder mens konteksten er pauset
      try { ctx.resume(); } catch (e) {}
      return -1;
    }
    const t = ctx.currentTime + 0.006;
    if (!external) {
      const arr = (recent.get(name) || []).filter(x => t - x < windowSec);
      if (arr.length >= maxStack) { recent.set(name, arr); return -1; }
      arr.push(t); recent.set(name, arr);
    }
    return t;
  }

  // ---------- byggeklosser ----------
  const rnd = (a, b) => a + Math.random() * (b - a);

  function gainNode(v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }

  // Attack/decay-konvolutt med eksponentiell hale; slutter på eksakt 0.
  function env(param, t, peak, attack, decay, hold = 0) {
    param.cancelScheduledValues(t);
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(peak, t + attack);
    if (hold > 0) param.setValueAtTime(peak, t + attack + hold);
    param.setTargetAtTime(0.0001, t + attack + hold, decay / 4.5);
    param.setValueAtTime(0, t + attack + hold + decay + 0.02);
    return t + attack + hold + decay + 0.03;
  }

  function osc(type, freq, t, stop) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.start(t); o.stop(stop);
    return o;
  }

  function noise(t, stop, rate = 1) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    s.playbackRate.value = rate;
    s.start(t, Math.random() * 1.5); s.stop(stop);
    return s;
  }

  function filter(type, freq, Q = 1) {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = Q;
    return f;
  }

  function pan(v) {
    if (!ctx.createStereoPanner) return gainNode(1);
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, v)); return p;
  }

  // ---------- stemme («hei») ----------
  // Glottal-kilde (sagtann + litt firkant), formantfiltre som glir fra «æ» til «i», «h»-pust i starten.
  function voice(t, f0, gain, opt = {}) {
    const dur = opt.dur || 0.34;
    const formShift = opt.formShift || 1;   // >1 = lysere/«barnestemme»
    const end = t + dur + 0.08;

    // tonehøydekurve: liten stigning inn i «e», så fall mot «i» (som et glad, kort «hei!»)
    const src = ctx.createOscillator(); src.type = 'sawtooth';
    const f = src.frequency;
    f.setValueAtTime(f0 * 0.9, t);
    f.exponentialRampToValueAtTime(f0 * 1.06, t + dur * 0.3);
    f.exponentialRampToValueAtTime(f0 * 0.94, t + dur);
    // vibrato
    const vib = ctx.createOscillator(); vib.frequency.value = rnd(5.2, 6.4);
    const vibG = gainNode(f0 * 0.012);
    vib.connect(vibG); vibG.connect(f);
    src.start(t); src.stop(end); vib.start(t); vib.stop(end);

    // litt pulsbredde-farge gjennom en ekstra trekant ett oktav ned (fylde)
    const sub = ctx.createOscillator(); sub.type = 'triangle';
    sub.frequency.setValueAtTime(f0 * 0.45, t);
    sub.frequency.exponentialRampToValueAtTime(f0 * 0.53, t + dur * 0.3);
    sub.frequency.exponentialRampToValueAtTime(f0 * 0.47, t + dur);
    sub.start(t); sub.stop(end);
    const subG = gainNode(0.25); sub.connect(subG);

    // sum -> amplitudekonvolutt
    const amp = gainNode(0);
    const out = gainNode(gain);
    const pre = gainNode(1);
    src.connect(pre); subG.connect(pre);

    // formanter: F1 660->300, F2 1700->2300, F3 2500->3000  («æ» -> «i»)
    const F = [
      [660, 300, 9, 1.0],
      [1720, 2300, 12, 0.7],
      [2500, 3050, 14, 0.32],
    ];
    const glideStart = t + dur * 0.38, glideEnd = t + dur * 0.82;
    for (const [a, b, q, g] of F) {
      const bp = filter('bandpass', a * formShift, q);
      bp.frequency.setValueAtTime(a * formShift, t);
      bp.frequency.setValueAtTime(a * formShift, glideStart);
      bp.frequency.exponentialRampToValueAtTime(b * formShift, glideEnd);
      const gg = gainNode(g * 3.2);
      pre.connect(bp); bp.connect(gg); gg.connect(amp);
    }

    // amplitude: myk inngang etter «h», topp, lukking
    const A = amp.gain;
    A.setValueAtTime(0, t);
    A.linearRampToValueAtTime(0.25, t + 0.035);
    A.linearRampToValueAtTime(1, t + 0.07);
    A.setValueAtTime(1, t + dur * 0.6);
    A.linearRampToValueAtTime(0.55, t + dur * 0.85);
    A.linearRampToValueAtTime(0, t + dur);

    // «h»: pustestøy gjennom formant-aktig båndpass, rett før stemmen
    const h = noise(t, t + 0.1);
    const hbp = filter('bandpass', 1500 * formShift, 1.2);
    const hg = gainNode(0);
    env(hg.gain, t, 0.22, 0.02, 0.06);
    h.connect(hbp); hbp.connect(hg); hg.connect(out);

    const p = pan(opt.pan || 0);
    amp.connect(out); out.connect(p); p.connect(nodes.bus);
  }

  // stemmens grunntone per kaskadesteg: stiger to halvtoner per steg (begrenset)
  function heiPitch(step) {
    const s = Math.max(0, Math.min(10, (step | 0) - 1));
    return 196 * Math.pow(2, (s * 2.4) / 12);
  }

  // ---------- lydene ----------
  function hei(step = 1) {
    const t = begin('hei', 2, 0.06); if (t < 0) return;
    const f0 = heiPitch(step) * Math.pow(2, rnd(-25, 25) / 1200);
    const dur = rnd(0.3, 0.36);
    voice(t, f0, 0.32, { dur, formShift: rnd(1.0, 1.06), pan: rnd(-0.1, 0.1) });
    // en lysere stemme litt etter – føles som flere som roper sammen
    voice(t + rnd(0.012, 0.03), f0 * Math.pow(2, rnd(4.6, 5.2) / 12), 0.15,
      { dur: dur * 0.95, formShift: rnd(1.12, 1.2), pan: rnd(-0.35, 0.35) });
  }

  // klask/håndtak: ekte klapp = 3 mikroutbrudd innen ~12 ms + kort kropp
  function clasp() {
    const t = begin('clasp', 3); if (t < 0) return;
    const out = gainNode(1.1);
    const p = pan(rnd(-0.25, 0.25));
    const bp = filter('bandpass', rnd(1050, 1350), 1.4);
    const hp = filter('highpass', 500, 0.7);
    const n = noise(t, t + 0.25);
    const g = gainNode(0);
    const G = g.gain;
    G.setValueAtTime(0, t);
    const offs = [0, 0.0045 + rnd(0, 0.002), 0.010 + rnd(0, 0.003)];
    offs.forEach((o, i) => {
      G.setValueAtTime(i === 2 ? 1 : 0.7, t + o);
      G.setTargetAtTime(0.0001, t + o + 0.0008, i === 2 ? 0.028 : 0.0016);
    });
    G.setValueAtTime(0, t + 0.24);
    n.connect(hp); hp.connect(bp); bp.connect(g); g.connect(out);
    // liten «kjøtt»-kropp
    const body = osc('sine', 230, t, t + 0.08);
    body.frequency.exponentialRampToValueAtTime(140, t + 0.05);
    const bg = gainNode(0); env(bg.gain, t, 0.18, 0.002, 0.045);
    body.connect(bg); bg.connect(out);
    out.connect(p); p.connect(nodes.bus);
  }

  // snap: tørt, lite klikk når raden låser seg i rutenettet
  function snap() {
    const t = begin('snap', 2, 0.04); if (t < 0) return;
    const out = gainNode(0.45);
    const o = osc('triangle', 1500, t, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.035);
    const og = gainNode(0); env(og.gain, t, 0.5, 0.001, 0.045);
    o.connect(og); og.connect(out);
    const n = noise(t, t + 0.03);
    const hp = filter('highpass', 3500, 0.7);
    const ng = gainNode(0); env(ng.gain, t, 0.35, 0.0005, 0.012);
    n.connect(hp); hp.connect(ng); ng.connect(out);
    out.connect(nodes.bus);
  }

  // whoosh: filtrert støy som sveiper opp og ned, med panorering over feltet
  function whoosh(dur = 0.38) {
    const t = begin('whoosh', 2, 0.08); if (t < 0) return;
    dur = Math.max(0.15, Math.min(1.2, +dur || 0.38));
    const n = noise(t, t + dur + 0.05, rnd(0.9, 1.1));
    const bp = filter('bandpass', 300, 1.6);
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(rnd(1700, 2300), t + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = gainNode(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.6, t + dur * 0.42);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const dir = Math.random() < 0.5 ? -1 : 1;
    let p = gainNode(1);
    if (ctx.createStereoPanner) {
      p = ctx.createStereoPanner();
      p.pan.setValueAtTime(-0.5 * dir, t);
      p.pan.linearRampToValueAtTime(0.5 * dir, t + dur);
    }
    n.connect(bp); bp.connect(g); g.connect(p); p.connect(nodes.bus);
  }

  // jubel: folkemengde = flere båndpass-lag med uregelmessig amplitude + spredte «hei»-rop
  function cheer(size = 3) {
    const t = begin('cheer', 1, 0.15); if (t < 0) return;
    const s = Math.max(1, Math.min(12, +size || 3));
    const k = (s - 1) / 11;                         // 0..1
    const dur = 0.7 + k * 1.1;
    const level = 0.28 + k * 0.22;
    const out = gainNode(level);
    out.connect(nodes.bus);
    const layers = [[700, 1.2], [1300, 1.6], [2400, 2.2]];
    layers.forEach(([fc, q], i) => {
      const n = noise(t, t + dur + 0.1, rnd(0.85, 1.15));
      const bp = filter('bandpass', fc * rnd(0.9, 1.1), q);
      const g = gainNode(0);
      const G = g.gain;
      G.setValueAtTime(0, t);
      G.linearRampToValueAtTime(0.9 - i * 0.18, t + 0.08 + i * 0.02);
      // uregelmessig «mengde»-skvulp
      const steps = Math.floor(dur / 0.07);
      for (let j = 1; j < steps; j++) {
        const tt = t + 0.08 + j * 0.07;
        const fade = 1 - j / steps;
        G.linearRampToValueAtTime((0.9 - i * 0.18) * (0.55 + Math.random() * 0.45) * (0.35 + 0.65 * fade), tt);
      }
      G.linearRampToValueAtTime(0, t + dur);
      const p = pan((i - 1) * 0.4);
      n.connect(bp); bp.connect(g); g.connect(p); p.connect(out);
    });
    // spredte stemmer – flere jo større jubel
    const voices = 2 + Math.round(k * 6);
    for (let v = 0; v < voices; v++) {
      const tv = t + rnd(0, dur * 0.45);
      const f0 = rnd(190, 360);
      voice(tv, f0, rnd(0.08, 0.14) * (1 + k * 0.4),
        { dur: rnd(0.25, 0.4), formShift: rnd(0.95, 1.22), pan: rnd(-0.7, 0.7) });
    }
  }

  // stjerne-klokke: inharmoniske deltoner, i=0..2 stiger (C6, E6, G6) + glitter
  function star(i = 0) {
    const t = begin('star', 2, 0.05); if (t < 0) return;
    i = Math.max(0, Math.min(2, i | 0));
    const base = [1046.5, 1318.5, 1568][i];
    const out = gainNode(0.3 + i * 0.03);
    const p = pan((i - 1) * 0.3);
    out.connect(p); p.connect(nodes.bus);
    const partials = [[1, 1, 1.3], [2.0, 0.35, 0.8], [2.76, 0.28, 0.6], [5.4, 0.12, 0.3], [8.93, 0.06, 0.18]];
    for (const [r, a, d] of partials) {
      const end = t + d + 0.1;
      const o = osc('sine', base * r, t, end);
      const g = gainNode(0); env(g.gain, t, a, 0.003, d);
      o.connect(g); g.connect(out);
    }
    // kort glitter-arpeggio over
    for (let j = 0; j < 3; j++) {
      const tj = t + 0.05 + j * 0.045;
      const o = osc('sine', base * Math.pow(2, (12 + [0, 4, 7][j]) / 12), tj, tj + 0.2);
      const g = gainNode(0); env(g.gain, tj, 0.09, 0.002, 0.16);
      o.connect(g); g.connect(out);
    }
  }

  // friend(n): «New friend!» – en kort, glad klokke-melodi (n = 2: ny venn i albumet, litt lengre; n = 1: kjent ansikt)
  function friend(n = 2) {
    const t = begin('friend', 1, 0.4); if (t < 0) return;
    const out = gainNode(0.26); out.connect(nodes.bus);
    const notes = n >= 2 ? [[0, 784], [0.1, 988], [0.2, 1175], [0.32, 1568], [0.32, 1175]] : [[0, 988], [0.11, 1318.5]];
    for (const [dt, f] of notes) {
      const tt = t + dt, last = dt === notes[notes.length - 1][0], d = last ? 0.55 : 0.22;
      for (const [r, a] of [[1, 1], [2, 0.3], [3.01, 0.12]]) {
        const o = osc(r === 1 ? 'triangle' : 'sine', f * r, tt, tt + d + 0.1);
        const g = gainNode(0); env(g.gain, tt, a * (last ? 0.9 : 0.75), 0.004, d);
        o.connect(g); g.connect(out);
      }
    }
    if (n >= 2) for (let j = 0; j < 4; j++) {          // lite glitter til slutt
      const tj = t + 0.42 + j * 0.05, o = osc('sine', 2637 * Math.pow(2, [0, 3, 7, 12][j] / 12), tj, tj + 0.16);
      const g = gainNode(0); env(g.gain, tj, 0.06, 0.002, 0.12); o.connect(g); g.connect(out);
    }
  }

  // pop: liten boble-plopp
  function pop() {
    const t = begin('pop', 3, 0.04); if (t < 0) return;
    const f = rnd(380, 520);
    const o = osc('sine', f, t, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(f * 2.6, t + 0.05);
    const g = gainNode(0); env(g.gain, t, 0.75, 0.002, 0.07);
    const p = pan(rnd(-0.3, 0.3));
    o.connect(g); g.connect(p); p.connect(nodes.bus);
  }

  // stomp: tungt tramp – fallende sinus + mørk støy
  function stomp() {
    const t = begin('stomp', 2, 0.06); if (t < 0) return;
    const out = gainNode(0.8);
    const o = osc('sine', 110, t, t + 0.3);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const g = gainNode(0); env(g.gain, t, 0.9, 0.003, 0.24);
    o.connect(g); g.connect(out);
    const n = noise(t, t + 0.15);
    const lp = filter('lowpass', 420, 0.8);
    const ng = gainNode(0); env(ng.gain, t, 0.5, 0.002, 0.09);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    out.connect(nodes.bus);
  }

  // dør: kort knirk + tre-dunk når døra slår igjen
  function door() {
    const t = begin('door', 1, 0.12); if (t < 0) return;
    const out = gainNode(0.5);
    out.connect(nodes.bus);
    // knirk: lav sagtann med ujevn frekvens gjennom resonant båndpass
    const cr = osc('sawtooth', 95, t, t + 0.3);
    const F = cr.frequency;
    for (let j = 1; j <= 8; j++) F.linearRampToValueAtTime(95 + j * 9 + rnd(-18, 18), t + j * 0.028);
    const bp = filter('bandpass', 1100, 6);
    bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(1400, t + 0.22);
    const cg = gainNode(0);
    cg.gain.setValueAtTime(0, t);
    cg.gain.linearRampToValueAtTime(0.35, t + 0.04);
    cg.gain.linearRampToValueAtTime(0.28, t + 0.18);
    cg.gain.linearRampToValueAtTime(0, t + 0.24);
    cr.connect(bp); bp.connect(cg); cg.connect(out);
    // dunk i tre
    const td = t + 0.24;
    const w = osc('triangle', 150, td, td + 0.25);
    w.frequency.exponentialRampToValueAtTime(85, td + 0.1);
    const wg = gainNode(0); env(wg.gain, td, 0.75, 0.002, 0.16);
    const wlp = filter('lowpass', 900, 0.7);
    w.connect(wlp); wlp.connect(wg); wg.connect(out);
    const n = noise(td, td + 0.06);
    const nb = filter('bandpass', 600, 1.5);
    const ng = gainNode(0); env(ng.gain, td, 0.4, 0.001, 0.035);
    n.connect(nb); nb.connect(ng); ng.connect(out);
  }

  // dunk: dumpt, kort (f.eks. låst rad som rister)
  function thud() {
    const t = begin('thud', 2, 0.06); if (t < 0) return;
    const out = gainNode(0.6);
    const o = osc('sine', 130, t, t + 0.18);
    o.frequency.exponentialRampToValueAtTime(65, t + 0.1);
    const g = gainNode(0); env(g.gain, t, 0.85, 0.002, 0.13);
    o.connect(g); g.connect(out);
    const n = noise(t, t + 0.06);
    const lp = filter('lowpass', 700, 0.7);
    const ng = gainNode(0); env(ng.gain, t, 0.35, 0.001, 0.04);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    out.connect(nodes.bus);
  }

  // paraply som spretter: myk «fwump» (stoff) + lite pling oppover
  function umbrella() {
    const t = begin('umbrella', 2, 0.08); if (t < 0) return;
    const out = gainNode(0.55); out.connect(nodes.bus);
    const n = noise(t, t + 0.22, 0.8);
    const bp = filter('bandpass', 700, 1.2);
    bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.16);
    const ng = gainNode(0); env(ng.gain, t, 0.55, 0.01, 0.16);
    n.connect(bp); bp.connect(ng); ng.connect(out);
    const o = osc('sine', 520, t + 0.05, t + 0.3);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.2);
    const g = gainNode(0); env(g.gain, t + 0.05, 0.32, 0.004, 0.2);
    o.connect(g); g.connect(out);
  }
  // vaktas fløyte: to korte trillende pip
  function whistle() {
    const t = begin('whistle', 1, 0.25); if (t < 0) return;
    const out = gainNode(0.22); out.connect(nodes.bus);
    for (const [d, len] of [[0, 0.11], [0.15, 0.2]]) {
      const o = osc('sine', 2350, t + d, t + d + len + 0.05);
      const lfo = osc('sine', 38, t + d, t + d + len + 0.05), lg = gainNode(70);
      lfo.connect(lg); lg.connect(o.frequency);
      const g = gainNode(0); env(g.gain, t + d, 0.9, 0.008, 0.04, len - 0.05);
      const n = noise(t + d, t + d + len, 1.4), hp = filter('bandpass', 2600, 3), ng = gainNode(0); env(ng.gain, t + d, 0.25, 0.005, 0.03, len - 0.04);
      o.connect(g); g.connect(out); n.connect(hp); hp.connect(ng); ng.connect(out);
    }
  }
  // kritt: noen raske skrape-strøk (antall følger hvor mye som males)
  function chalk(n = 1) {
    const t0 = begin('chalk', 2, 0.1); if (t0 < 0) return;
    const out = gainNode(0.3); out.connect(nodes.bus);
    const k = Math.min(4, 1 + Math.floor(n / 3));
    for (let i = 0; i < k; i++) {
      const t = t0 + i * 0.07 + rnd(0, 0.02);
      const s = noise(t, t + 0.08, 1.6), bp = filter('bandpass', rnd(3200, 4600), 2.2), g = gainNode(0);
      env(g.gain, t, 0.5, 0.006, 0.06);
      s.connect(bp); bp.connect(g); g.connect(out);
    }
  }
  // hjem: glad tre-toners «ding-ding-dong» oppover (klokke i døra)
  function home(n = 1) {
    const t = begin('home', 1, 0.3); if (t < 0) return;
    const out = gainNode(0.3); out.connect(nodes.bus);
    [784, 988, 1319].forEach((f, i) => {
      const s = t + i * 0.09;
      const o = osc('triangle', f, s, s + 0.5), g = gainNode(0); env(g.gain, s, 0.7, 0.004, 0.38);
      const o2 = osc('sine', f * 2, s, s + 0.25), g2 = gainNode(0); env(g2.gain, s, 0.12, 0.003, 0.16);
      o.connect(g); g.connect(out); o2.connect(g2); g2.connect(out);
    });
    if (n > 1) pop();
  }
  // bank: mynt-klirr (to høye, litt uharmoniske toner)
  function bank(n = 1) {
    const t = begin('bank', 1, 0.2); if (t < 0) return;
    const out = gainNode(0.26); out.connect(nodes.bus);
    for (let i = 0; i < Math.min(3, n); i++) {
      const s = t + i * 0.08;
      for (const f of [2093, 2794]) { const o = osc('sine', f * rnd(.99, 1.01), s, s + 0.3), g = gainNode(0); env(g.gain, s, 0.55, 0.002, 0.24); o.connect(g); g.connect(out); }
    }
  }

  // snø: mykt «fluff» – filtrert støy som faller, lite glitter på toppen
  function snow(n = 1) {
    const t = begin('snow', 2, 0.09); if (t < 0) return;
    const out = gainNode(0.42); out.connect(nodes.bus);
    const s = noise(t, t + 0.3, 0.7), bp = filter('bandpass', 1800, 0.9), g = gainNode(0);
    bp.frequency.setValueAtTime(2600, t); bp.frequency.exponentialRampToValueAtTime(700, t + 0.22);
    env(g.gain, t, 0.6, 0.012, 0.22); s.connect(bp); bp.connect(g); g.connect(out);
    for (let i = 0; i < Math.min(3, 1 + (n >> 2)); i++) {
      const tj = t + 0.04 + i * 0.05, o = osc('sine', rnd(2600, 3400), tj, tj + 0.2), og = gainNode(0);
      env(og.gain, tj, 0.09, 0.003, 0.15); o.connect(og); og.connect(out);
    }
  }
  // snømann treffes: dump «pomf» (snøklump) + lite knirk
  function snowman(left = 1) {
    const t = begin('snowman', 1, 0.12); if (t < 0) return;
    const out = gainNode(0.55); out.connect(nodes.bus);
    const o = osc('sine', 190, t, t + 0.2); o.frequency.exponentialRampToValueAtTime(80, t + 0.14);
    const g = gainNode(0); env(g.gain, t, 0.7, 0.003, 0.16); o.connect(g); g.connect(out);
    const s = noise(t, t + 0.2, 0.6), lp = filter('lowpass', 1100, 0.6), ng = gainNode(0);
    env(ng.gain, t, 0.45, 0.004, 0.15); s.connect(lp); lp.connect(ng); ng.connect(out);
    if (left <= 0) { // smelter: fallende glissando-«drypp»
      [0.12, 0.26, 0.38].forEach((d, i) => {
        const f = 1400 - i * 260, w = osc('sine', f, t + d, t + d + 0.12), wg = gainNode(0);
        w.frequency.exponentialRampToValueAtTime(f * 1.8, t + d + 0.05);
        env(wg.gain, t + d, 0.22, 0.003, 0.08); w.connect(wg); wg.connect(out);
      });
    }
  }

  // ui: mykt, rundt knappeklikk
  function ui() {
    const t = begin('ui', 2, 0.05); if (t < 0) return;
    const o = osc('sine', 880, t, t + 0.09);
    o.frequency.exponentialRampToValueAtTime(1180, t + 0.03);
    const g = gainNode(0); env(g.gain, t, 0.28, 0.002, 0.06);
    const o2 = osc('triangle', 1760, t, t + 0.05);
    const g2 = gainNode(0); env(g2.gain, t, 0.06, 0.001, 0.025);
    o.connect(g); o2.connect(g2); g.connect(nodes.bus); g2.connect(nodes.bus);
  }

  // messing-aktig tone: sagtann(er) gjennom lavpass som åpner seg
  function brass(t, freq, dur, gain, out) {
    const end = t + dur + 0.3;
    const lp = filter('lowpass', freq * 1.5, 1.2);
    lp.frequency.setValueAtTime(freq * 1.2, t);
    lp.frequency.linearRampToValueAtTime(freq * 5, t + 0.06);
    lp.frequency.setTargetAtTime(freq * 3, t + 0.06, 0.15);
    const g = gainNode(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.025);
    g.gain.setTargetAtTime(gain * 0.7, t + 0.025, 0.1);
    g.gain.setValueAtTime(gain * 0.7, t + dur);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.06);
    g.gain.setValueAtTime(0, end);
    for (const d of [-6, 6]) {
      const o = osc('sawtooth', freq, t, end);
      o.detune.value = d;
      o.connect(lp);
    }
    lp.connect(g); g.connect(out);
  }

  // seier: kort fanfare (C-E-G-C, så dur-akkord) + klokke
  function win() {
    const t = begin('win', 1, 0.5); if (t < 0) return;
    const out = gainNode(0.19);
    out.connect(nodes.bus);
    const C5 = 523.25;
    const semi = s => C5 * Math.pow(2, s / 12);
    const seq = [[0, 0.0, 0.12], [4, 0.13, 0.12], [7, 0.26, 0.12], [12, 0.39, 0.7]];
    for (const [s, dt, d] of seq) brass(t + dt, semi(s), d, 0.9, out);
    // akkord under siste tone
    brass(t + 0.39, semi(4), 0.7, 0.45, out);
    brass(t + 0.39, semi(7), 0.7, 0.45, out);
    brass(t + 0.39, semi(-12), 0.7, 0.55, out);
    // klokke-glans på toppen
    const bt = t + 0.39;
    for (const [r, a, d] of [[2, 0.25, 1.2], [5.4, 0.06, 0.5], [2.76 * 2, 0.04, 0.4]]) {
      const o = osc('sine', C5 * r, bt, bt + d + 0.1);
      const g = gainNode(0); env(g.gain, bt, a, 0.004, d);
      o.connect(g); g.connect(out);
    }
  }

  // tap: vennlig «wah-wah» nedover (trombone-aktig), siste tone med vibrato
  function lose() {
    const t = begin('lose', 1, 0.5); if (t < 0) return;
    const out = gainNode(0.19);
    out.connect(nodes.bus);
    const notes = [[392, 0.0, 0.26], [370, 0.3, 0.26], [349.2, 0.6, 0.26], [329.6, 0.9, 0.7]];
    notes.forEach(([f, dt, d], i) => {
      const ts = t + dt, end = ts + d + 0.12;
      const o = osc('sawtooth', f * 1.02, ts, end);
      o.frequency.exponentialRampToValueAtTime(f, ts + 0.06);
      if (i === 3) {
        const v = osc('sine', 5.5, ts + 0.15, end);
        const vg = gainNode(0);
        vg.gain.setValueAtTime(0, ts + 0.15);
        vg.gain.linearRampToValueAtTime(f * 0.025, ts + 0.35);
        v.connect(vg); vg.connect(o.frequency);
      }
      // «wah»: lavpass som åpner og lukker seg
      const lp = filter('lowpass', 300, 4);
      lp.frequency.setValueAtTime(300, ts);
      lp.frequency.linearRampToValueAtTime(1400, ts + 0.08);
      lp.frequency.linearRampToValueAtTime(380, ts + d);
      const g = gainNode(0);
      g.gain.setValueAtTime(0, ts);
      g.gain.linearRampToValueAtTime(0.8, ts + 0.03);
      g.gain.setValueAtTime(0.8, ts + d - 0.05);
      g.gain.linearRampToValueAtTime(0, ts + d + 0.08);
      o.connect(lp); lp.connect(g); g.connect(out);
    });
  }

  // ---------- superkombo ----------
  // oppladning: støy som sveiper opp + stigende tone med raskere og raskere tremolo
  function charge(sec = 0.8) {
    const t = begin('charge', 1, 0.2); if (t < 0) return;
    const d = Math.max(0.3, Math.min(2.5, +sec || 0.8)), end = t + d + 0.1;
    const out = gainNode(0); out.connect(nodes.bus);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5, t + d * 0.95); out.gain.linearRampToValueAtTime(0, end);
    const n = noise(t, end, 1);
    const bp = filter('bandpass', 250, 2.2);
    bp.frequency.setValueAtTime(250, t); bp.frequency.exponentialRampToValueAtTime(3800, t + d);
    const ng = gainNode(0.55); n.connect(bp); bp.connect(ng); ng.connect(out);
    for (const [type, f0, f1, g] of [['sawtooth', 110, 440, 0.16], ['triangle', 220, 880, 0.22]]) {
      const o = osc(type, f0, t, end); o.frequency.exponentialRampToValueAtTime(f1, t + d);
      const lp = filter('lowpass', 900, 1); lp.frequency.setValueAtTime(600, t); lp.frequency.exponentialRampToValueAtTime(4200, t + d);
      const trem = gainNode(g);
      const lfo = osc('sine', 5, t, end); lfo.frequency.exponentialRampToValueAtTime(22, t + d);
      const lg = gainNode(g * 0.6); lfo.connect(lg); lg.connect(trem.gain);
      o.connect(lp); lp.connect(trem); trem.connect(out);
    }
  }
  // smell: dyp bass som faller, støystøt, gnistrende diskant og en dur-akkord i messing
  function boom(power = 1) {
    const t = begin('boom', 1, 0.15); if (t < 0) return;
    const p = Math.max(0.4, Math.min(1.5, +power || 1));
    const out = gainNode(0.85 * p); out.connect(nodes.bus);
    const o = osc('sine', 120, t, t + 0.9); o.frequency.exponentialRampToValueAtTime(32, t + 0.6);
    const og = gainNode(0); env(og.gain, t, 1, 0.004, 0.75); o.connect(og); og.connect(out);
    const n = noise(t, t + 0.6, 0.8); const lp = filter('lowpass', 1600, 0.7);
    lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.5);
    const ng = gainNode(0); env(ng.gain, t, 0.9, 0.002, 0.5); n.connect(lp); lp.connect(ng); ng.connect(out);
    const hn = noise(t + 0.04, t + 1.1, 1.3); const hp = filter('highpass', 5200, 0.7);
    const hg = gainNode(0); hg.gain.setValueAtTime(0, t + 0.04);
    for (let j = 0; j < 14; j++) { const tj = t + 0.05 + j * 0.06 + Math.random() * 0.03; hg.gain.setValueAtTime(0.32 * (1 - j / 14), tj); hg.gain.setTargetAtTime(0.0001, tj + 0.004, 0.012); }
    hn.connect(hp); hp.connect(hg); hg.connect(out);
    const bo = gainNode(0.2); bo.connect(nodes.bus);
    for (const st of [0, 4, 7, 12]) brass(t + 0.03, 261.63 * Math.pow(2, st / 12), 0.42, 0.7, bo);
  }
  // hammer: tre-bank + liten metallisk klang
  function hammer() {
    const t = begin('hammer', 2, 0.08); if (t < 0) return;
    const out = gainNode(0.6); out.connect(nodes.bus);
    const w = osc('triangle', 320, t, t + 0.2); w.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const wg = gainNode(0); env(wg.gain, t, 0.9, 0.001, 0.12); w.connect(wg); wg.connect(out);
    for (const [f, a] of [[1870, 0.12], [2950, 0.07]]) { const m = osc('sine', f, t, t + 0.5); const mg = gainNode(0); env(mg.gain, t, a, 0.002, 0.4); m.connect(mg); mg.connect(out); }
  }
  // kiste: lokket knirker opp, så glitter oppover
  function chest() {
    const t = begin('chest', 1, 0.3); if (t < 0) return;
    const out = gainNode(0.3); out.connect(nodes.bus);
    [0, 4, 7, 12, 16].forEach((st, j) => {
      const tj = t + 0.12 + j * 0.07, f = 784 * Math.pow(2, st / 12);
      const o = osc('sine', f, tj, tj + 0.5); const g = gainNode(0); env(g.gain, tj, 0.5, 0.003, 0.4); o.connect(g); g.connect(out);
    });
  }

  // ---------- Festparadens marsj ----------
  // Enkel oom-pa-marsj (C–G–F–G), 132 slag/min, planlagt litt fram i tid med en tidtaker. Går gjennom master (demping virker).
  const MEL = [7, null, 4, 7, 12, null, 7, null, 11, null, 7, 11, 14, null, 11, null, 9, null, 5, 9, 12, null, 9, 12, 11, 9, 7, 5, 4, null, 0, null];
  const BASS = [[0, 7], [-5, 2], [-7, 0], [-5, 2]];
  let march = null;
  function parade(on) {
    if (!on) {
      pausedMarch = false;
      if (march) { clearInterval(march.timer); try { const g = march.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t, 0.12); } catch (e) {} march = null; }
      return;
    }
    if (march || muted || !ensure() || (!external && ctx.state !== 'running')) return;
    const out = gainNode(0); out.connect(nodes.bus);
    out.gain.setValueAtTime(0, ctx.currentTime); out.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.3);
    const step = 60 / 132 / 2;               // åttendedeler
    march = { out, next: ctx.currentTime + 0.08, i: 0, timer: 0 };
    const tick = () => {
      if (!march) return;
      while (march.next < ctx.currentTime + 0.25) {
        const t = march.next, i = march.i % 32, bar = (i / 8) | 0;
        const m = MEL[i];
        if (m != null) brass(t, 523.25 * Math.pow(2, m / 12), step * 0.7, 0.55, out);
        if (i % 2 === 0) {                     // oom-pa: grunntone på 1 og 3, kvint på 2 og 4
          const beat = (i / 2) % 4, st = BASS[bar][beat % 2];
          const b = osc('triangle', 130.81 * Math.pow(2, st / 12) / (beat % 2 ? 1 : 2), t, t + 0.3);
          const bg = gainNode(0); env(bg.gain, t, beat % 2 ? 0.5 : 0.9, 0.005, 0.22); b.connect(bg); bg.connect(out);
          if (beat % 2) {                      // liten skarptromme på 2 og 4
            const n = noise(t, t + 0.12, 1.2), hp = filter('highpass', 1800, 0.8), ng = gainNode(0);
            env(ng.gain, t, 0.35, 0.001, 0.09); n.connect(hp); hp.connect(ng); ng.connect(out);
          }
        }
        march.next += step; march.i++;
      }
    };
    march.tick = tick;
    tick();
    march.timer = setInterval(tick, 60);
  }

  // pause (menyen): marsjen tones ned og stopper; fortsetter fra samme takt når spillet fortsetter
  let pausedMarch = false;
  function pause(on) {
    if (on) {
      if (!march || pausedMarch) return;
      pausedMarch = true; clearInterval(march.timer); march.timer = 0;
      try { const g = march.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t, 0.06); } catch (e) {}
    } else {
      if (!pausedMarch) return;
      pausedMarch = false;
      if (!march) return;
      try { const g = march.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.16, t + 0.25); } catch (e) {}
      march.next = Math.max(march.next, ctx.currentTime + 0.06);
      const tick = march.tick; if (tick) { tick(); march.timer = setInterval(tick, 60); }
    }
  }

  // ---------- kontroll ----------
  function unlock() {
    if (!ensure()) return Promise.resolve(false);
    try {
      // iOS: spill en stille buffer i brukerhandlingen
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      s.connect(ctx.destination); s.start(0);
    } catch (e) {}
    if (!external && ctx.state !== 'running' && ctx.resume) {
      return ctx.resume().then(() => true, () => false);
    }
    return Promise.resolve(true);
  }

  function setMuted(b) {
    muted = !!b;
    if (nodes && ctx) {
      const g = nodes.master.gain, t = ctx.currentTime;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(muted ? 0 : MASTER, t, 0.03);
    }
  }

  const api = {
    unlock, hei, clasp, snap, whoosh, cheer, star, friend, pop, stomp, door, thud, ui, win, lose, setMuted,
    charge, boom, hammer, chest, parade, pause, umbrella, whistle, chalk, home, bank, snow, snowman,
    get muted() { return muted; },
    set muted(b) { setMuted(b); },
  };
  // pakk alle lyder i try/catch – en lydfeil skal aldri stoppe spillet
  for (const k of ['hei', 'clasp', 'snap', 'whoosh', 'cheer', 'star', 'friend', 'pop', 'stomp', 'door', 'thud', 'ui', 'win', 'lose', 'charge', 'boom', 'hammer', 'chest', 'parade', 'pause', 'umbrella', 'whistle', 'chalk', 'home', 'bank', 'snow', 'snowman']) {
    const fn = api[k];
    api[k] = (...a) => { try { fn(...a); } catch (e) { if (opts.debug) throw e; } };
  }
  return api;
}

// audio.js – all lyd syntetisert med WebAudio, ingen lydfiler.
//
// export function createAudio() -> { unlock(), hei(step), clasp(), snap(), whoosh(), cheer(size), star(i), friend(n), pop(),
//   stomp(), door(), thud(), ui(), win(), lose(), setMuted(b), muted,
//   charge(sec), boom(power), hammer(), chest(), parade(on), birthday(), music }
// music: generert bakgrunnsmusikk – music.set(moodId|null), enable(b), enabled(), duck(level, ms), hold(on), moods (se under).
// Pass 6: konteksten lages først etter en ekte brukerhandling (ingen autoplay-varsel), legges i dvale (suspend) når
// alt er stille i ~6 s, og vekkes av neste lyd/musikk. Musikkens basenivå: 0.1 under marsjen, 0.45 mens menyen holder
// den nede (hold), ellers 1 – duck() går aldri over basen. ctxState: 'none' | 'running' | 'suspended'.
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

  // ---------- brukerhandling og dvale ----------
  // Lydkonteksten lages/vekkes først etter en EKTE handling på siden (kickOff under, eller userActivation.isActive mens
  // handlingen pågår). hasBeenActive kan være sann rett etter en omlasting uten at siden får starte lyd (Chrome-varsel).
  let hadGesture = false;
  const gestured = () => external || hadGesture
    || (typeof navigator !== 'undefined' && !!navigator.userActivation && !!navigator.userActivation.isActive);
  // Dvale (perf P8): når verken musikk, marsj eller lydeffekter har spilt på en stund, legges konteksten i dvale
  // (ctx.suspend) så den ikke regner ut stillhet. Neste lyd / musikkstart vekker den.
  let idleSusp = false, idleT = 0, lastSfx = 0;
  function idleCheck(ms = 6000) {
    if (external || typeof setTimeout === 'undefined') return;
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      idleT = 0;
      if (!ctx || external || idleSusp || ctx.state !== 'running') return;
      if (mus.timer || march || Date.now() - lastSfx < 5500) { if (!mus.timer && !march) idleCheck(6000); return; }
      try { ctx.suspend().then(() => { idleSusp = true; }, () => {}); idleSusp = true; } catch (e) {}
    }, ms);
  }
  function wake() {
    if (!ctx || external) return;
    if (ctx.state === 'running') { idleSusp = false; return; }
    if (!gestured()) return;
    idleSusp = false;
    try { ctx.resume(); } catch (e) {}
  }

  // Returnerer starttid, eller -1 hvis lyden ikke skal spilles (dempet/ikke låst opp/for mye stabling).
  function begin(name, maxStack = 3, windowSec = 0.045) {
    if (muted) return -1;
    // ingen lydkontekst før første brukerhandling (unngår nettleservarsel ved f.eks. kistelyd på forsiden)
    if (!ctx && !gestured()) return -1;
    if (!ensure()) return -1;
    if (!external && ctx.state !== 'running') {
      // vi har selv lagt konteksten i dvale (stille en stund): vekk den og spill lyden (kommer noen ms senere)
      if (idleSusp && gestured()) { wake(); }
      else {
        // ikke bygg opp kø av lyder mens konteksten er pauset (f.eks. før første berøring)
        if (gestured()) { try { ctx.resume(); } catch (e) {} }
        return -1;
      }
    }
    lastSfx = Date.now(); idleCheck(6000);
    const t = ctx.currentTime + 0.006;
    if (!external) {
      const arr = (recent.get(name) || []).filter(x => t - x < windowSec);
      if (arr.length >= maxStack) { recent.set(name, arr); return -1; }
      arr.push(t); recent.set(name, arr);
    }
    sfxDuck(name);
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
      if (march) { clearInterval(march.timer); try { const g = march.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t, 0.12); } catch (e) {} march = null; climax(baseNow(), 0); }
      idleCheck(6000);
      return;
    }
    if (march || muted || !ensure() || (!external && ctx.state !== 'running')) return;
    const out = gainNode(0); out.connect(nodes.bus);
    march = { out, next: ctx.currentTime + 0.08, i: 0, timer: 0 };
    climax(baseNow(), 0);                     // bakgrunnsmusikken viker for marsjen (base = 0.1 mens den går)
    out.gain.setValueAtTime(0, ctx.currentTime); out.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.3);
    const step = 60 / 132 / 2;               // åttendedeler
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
      if (march && !pausedMarch) {
        pausedMarch = true; clearInterval(march.timer); march.timer = 0;
        try { const g = march.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t, 0.06); } catch (e) {}
      }
      try { music.hold(true); } catch (e) {}
    } else {
      const was = pausedMarch;
      pausedMarch = false;
      try { music.hold(false); } catch (e) {}   // base: 0.1 hvis marsjen fortsetter, ellers 1
      if (!was || !march) return;
      try { const g = march.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.16, t + 0.25); } catch (e) {}
      march.next = Math.max(march.next, ctx.currentTime + 0.06);
      const tick = march.tick; if (tick) { tick(); march.timer = setInterval(tick, 60); }
    }
  }

  // ---------- bakgrunnsmusikk ----------
  // Generert, varm og leken musikk: én stemning per kapittelgruppe + hjem/by. Alt er deterministisk (samme stemning =
  // samme låt), og en stemning er en løkke på 4 × 8 takter (A: melodi · B: arpeggio uten melodi · A': melodi med
  // pynt · C: pusterom med pad og bass), så den ikke blir masete over lang tid. Planlegges litt fram i tid med en
  // tidtaker (sømløs løkke). Kjede: stemmer -> stemningsgain (kryssfading) -> duck (under lydeffekter) -> klimaks
  // (store øyeblikk / Festparade / meny) -> musikkvolum -> master (demping virker).
  //  music.set(moodId) · music.enable(bool) · music.enabled() · music.mood() · music.duck(level, ms) · music.moods
  //  music.render(sec) – testhjelp: planlegg sec sekunder fram (OfflineAudioContext)
  const MUSIC_VOL = 0.24;
  const musMute = new Set(opts.musicMute || []);     // testhjelp: stum enkeltdeler ('bass', 'comp', 'pad', 'arp', 'lead', 'perc')
  const MAJ = [0, 2, 4, 5, 7, 9, 11];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const degSemi = d => { const o = Math.floor(d / 7); return MAJ[((d % 7) + 7) % 7] + 12 * o; };
  // stemninger: bpm, grunntone (midi), akkordrekke (trinn per takt, 8 takter), instrumenter og mønstre (8 åttendedeler)
  //  bass: r grunntone · f kvint · o oktav · w gående (trinnvis mot neste akkord) · . pause
  //  comp: x akkord · a arpeggio-tone · . pause   perc: k spark · s rasle · t tre-klikk · j bjelle
  const MOODS = {
    home: { bpm: 88, root: 65, prog: [0, 5, 3, 4, 0, 5, 1, 4], lead: 'flute', comp: 'pluck', pad: 1, swing: .1,
      bass: ['r...f...', 'r...o...'], compPat: '..x...x.', perc: ['k.......', '....t...'], seed: 11, rh: 0 },
    town: { bpm: 104, root: 60, prog: [0, 3, 4, 0, 5, 3, 1, 4], lead: 'whistle', comp: 'uke', swing: .14,
      bass: ['r..fr.f.', 'r...o.f.'], compPat: 'x.xx.xx.', perc: ['k...k...', '.s.s.s.s', '....t...'], seed: 23, rh: 1 },
    meadow: { bpm: 100, root: 67, prog: [0, 4, 5, 3, 0, 4, 3, 4], lead: 'mallet', comp: 'pluck', swing: .08,
      bass: ['r...f...', 'r.f.o.f.'], compPat: '.x.x.x.x', perc: ['k...k...', '..s...s.'], seed: 37, rh: 2 },
    circus: { bpm: 116, root: 58, prog: [0, 0, 4, 4, 4, 4, 0, 0], lead: 'reed', comp: 'oompah', swing: 0,
      bass: ['r...f...'], compPat: '..x...x.', perc: ['k...k...', '..t...t.'], seed: 41, rh: 3 },
    night: { bpm: 74, root: 62, prog: [0, 3, 0, 4, 5, 3, 1, 4], lead: 'musicbox', comp: 'pad', pad: 1, swing: 0,
      bass: ['r.......', 'r...f...'], compPat: 'a.a.a.a.', perc: [], seed: 53, rh: 4 },
    market: { bpm: 96, root: 57, prog: [0, 3, 1, 4, 0, 5, 1, 4], lead: 'pizz', comp: 'pizz', swing: .06,
      bass: ['r.r.f.f.', 'r.o.f.o.'], compPat: '.x.x.x.x', perc: ['k...k...', '..t..tt.'], seed: 67, rh: 5 },
    stroll: { bpm: 94, root: 63, prog: [0, 5, 1, 4, 2, 5, 1, 4], lead: 'vibes', comp: 'pluck', seven: 1, swing: .3,
      bass: ['w.w.w.w.'], compPat: '.x...x..', perc: ['k.......', '.s.s.s.s'], seed: 79, rh: 6 },
    snow: { bpm: 84, root: 64, prog: [0, 3, 5, 4, 0, 3, 4, 0], lead: 'bell', comp: 'pad', pad: 1, swing: 0,
      bass: ['r...f...'], compPat: 'a.a.a.a.', perc: ['....j...', '.j.....j'], seed: 97, rh: 7 },
  };
  // rytmemaler for melodien (n = ny tone, - = hold, . = pause), én per takt
  const RHY = [
    ['n-n-n---', 'n-nnn---', 'n--n--n-', 'n-n-nn--'],
    ['n.nnn.n.', 'nn.n-n..', 'n.n.nnn.', 'n--nn-n.'],
    ['n-nn-nn-', 'n--n-n--', 'nn-n-n-.', 'n-n-n-n-'],
    ['n-n-nnn-', 'n---n-nn', 'n-nnn-n-', 'n-n-n---'],
    ['n---n---', 'n-n-n---', 'n--n----', 'n---nn--'],
    ['n.n.nn..', 'n.nn.n..', 'nn.n.n..', 'n.n.n.n.'],
    ['n--n--n-', 'n-n--nn-', 'n--n-n--', 'n---n-n-'],
    ['n---n-n-', 'n-n-n---', 'n--nn---', 'n-----n-'],
  ];
  function mrand(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const songCache = new Map();
  // melodi (8 takter): motiv M (takt 1–2), M flyttet til akkorden (3–4), nytt motiv (5–6), M igjen + kadens (7–8)
  function song(id) {
    if (songCache.has(id)) return songCache.get(id);
    const M = MOODS[id], rnd2 = mrand(M.seed * 7919), R = RHY[M.rh % RHY.length];
    const chordTones = r => [r, r + 2, r + 4, r + 7, r - 3];
    const bars = [];
    let cur = 4;
    const motif = (barIdx, rh) => {
      const notes = [], ch = M.prog[barIdx];
      for (let i = 0; i < 8; i++) {
        if (rh[i] !== 'n') continue;
        let len = 1; while (i + len < 8 && rh[i + len] === '-') len++;
        let d;
        if (i === 0 || i === 4) {             // sterk takt: akkordtone nær forrige tone
          const ct = chordTones(ch).filter(x => x >= 0 && x <= 9);
          ct.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur));
          d = ct[rnd2() < .7 ? 0 : Math.min(ct.length - 1, 1)];
        } else {
          d = cur + (rnd2() < .5 ? -1 : 1) * (rnd2() < .75 ? 1 : 2);
          if (d < 0) d = 1; if (d > 9) d = 8;
        }
        cur = d;
        notes.push({ s: i, len, d });
      }
      return notes;
    };
    const shift = (notes, from, to) => notes.map(n => ({ ...n, d: Math.max(-1, Math.min(10, n.d + (M.prog[to] - M.prog[from]) % 7)) }));
    const r0 = R[0], r1 = R[1], r2 = R[2], r3 = R[3];
    const m0 = motif(0, r0), m1 = motif(1, r1);
    bars[0] = m0; bars[1] = m1;
    bars[2] = shift(m0, 0, 2); bars[3] = shift(m1, 1, 3);
    bars[4] = motif(4, r2); bars[5] = motif(5, r3);
    bars[6] = m0.map(n => ({ ...n }));
    cur = bars[6].length ? bars[6][bars[6].length - 1].d : 4;
    // kadens: ned mot grunntonen, lang siste tone
    const last = M.prog[7] === 4 ? [{ s: 0, len: 2, d: 4 }, { s: 2, len: 2, d: 3 }, { s: 4, len: 4, d: 1 }] : [{ s: 0, len: 2, d: 2 }, { s: 2, len: 2, d: 1 }, { s: 4, len: 4, d: 0 }];
    bars[7] = last;
    const S = { bars };
    songCache.set(id, S);
    return S;
  }

  // instrumenter: (t, midi, dur, vel, out)
  function inst(name, t, m, dur, vel, out) {
    const f = mtof(m);
    switch (name) {
      case 'pluck': case 'uke': { instChord(name, t, [m], dur, vel, out); return; }
      case 'mallet': case 'vibes': {
        const d = name === 'vibes' ? 1.1 : 0.7, end = t + d + 0.1;
        const o = osc('sine', f, t, end), g = gainNode(0); env(g.gain, t, vel, 0.003, d);
        const o2 = osc('sine', f * 4, t, t + 0.2), g2 = gainNode(0); env(g2.gain, t, vel * 0.22, 0.002, 0.12);
        if (name === 'vibes') { const l = osc('sine', 5.2, t, end), lg = gainNode(vel * 0.25); l.connect(lg); lg.connect(g.gain); }
        o.connect(g); g.connect(out); o2.connect(g2); g2.connect(out);
        return;
      }
      case 'musicbox': case 'bell': {
        const d = name === 'bell' ? 1.5 : 1.1, end = t + d + 0.1;
        for (const [r, a, dd] of name === 'bell' ? [[1, 1, d], [2, .3, d * .6], [3, .1, d * .3], [4.2, .05, .2]] : [[1, 1, d], [2, .25, d * .5], [5.4, .05, .12]]) {
          const o = osc('sine', f * r, t, end), g = gainNode(0); env(g.gain, t, vel * a, 0.002, dd);
          o.connect(g); g.connect(out);
        }
        return;
      }
      case 'flute': case 'whistle': {
        const end = t + dur + 0.25;
        const o = osc(name === 'whistle' ? 'sine' : 'triangle', f, t, end);
        if (name === 'whistle') { o.frequency.setValueAtTime(f * 0.95, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); }
        const l = osc('sine', 5.4, t, end), lg = gainNode(0); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.008, t + Math.min(0.35, dur));
        l.connect(lg); lg.connect(o.frequency);
        const lp = filter('lowpass', name === 'whistle' ? 5000 : 2400, 0.5);
        const g = gainNode(0);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.045);
        g.gain.setTargetAtTime(vel * 0.75, t + 0.045, 0.15);
        g.gain.setValueAtTime(vel * 0.75, t + Math.max(0.06, dur - 0.04)); g.gain.setTargetAtTime(0.0001, t + Math.max(0.06, dur - 0.04), 0.06);
        g.gain.setValueAtTime(0, end);
        o.connect(lp); lp.connect(g); g.connect(out);
        return;
      }
      case 'reed': {               // trekkspill-aktig
        const end = t + dur + 0.2;
        const lp = filter('lowpass', 1700, 0.6), g = gainNode(0);
        const o = osc('sawtooth', f, t, end); o.connect(lp);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.5, t + 0.03);
        g.gain.setValueAtTime(vel * 0.5, t + Math.max(0.05, dur - 0.03)); g.gain.setTargetAtTime(0.0001, t + Math.max(0.05, dur - 0.03), 0.05);
        g.gain.setValueAtTime(0, end);
        lp.connect(g); g.connect(out);
        return;
      }
      case 'pizz': {
        const end = t + 0.4;
        const o = osc('sawtooth', f, t, end), lp = filter('lowpass', 2200, 1);
        lp.frequency.setValueAtTime(2200, t); lp.frequency.setTargetAtTime(400, t + 0.005, 0.06);
        const g = gainNode(0); env(g.gain, t, vel * 0.8, 0.003, 0.26);
        o.connect(lp); lp.connect(g); g.connect(out);
        return;
      }
      case 'pad': {
        const end = t + dur + 0.9;
        const lp = filter('lowpass', 900, 0.5), g = gainNode(0);
        for (const dt of [-9, 9]) { const o = osc('sawtooth', f, t, end); o.detune.value = dt; o.connect(lp); }
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.5);
        g.gain.setValueAtTime(vel, t + dur); g.gain.linearRampToValueAtTime(0, end - 0.02);
        lp.connect(g); g.connect(out);
        return;
      }
      case 'bass': {
        const end = t + dur + 0.25;
        const o = osc('triangle', f, t, end);
        const g = gainNode(0); env(g.gain, t, vel * 1.6, 0.006, Math.min(0.7, dur + 0.15));
        o.connect(g); g.connect(out);
        return;
      }
    }
  }
  // akkord: én oscillator per tone gjennom ett felles filter og én konvolutt (billig: få noder per slag)
  function instChord(name, t, ms, dur, vel, out) {
    if (name === 'pad') {
      const end = t + dur + 0.9, lp = filter('lowpass', 850, 0.5), g = gainNode(0);
      ms.forEach((m, k) => { const o = osc('sawtooth', mtof(m), t, end); o.detune.value = k % 2 ? 8 : -8; o.connect(lp); });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 1.4, t + 0.5);
      g.gain.setValueAtTime(vel * 1.4, t + dur); g.gain.linearRampToValueAtTime(0, end - 0.02);
      lp.connect(g); g.connect(out);
      return;
    }
    const uke = name === 'uke', end = t + Math.min(0.9, dur + 0.35) + 0.05;
    const lp = filter('lowpass', uke ? 2200 : 1500, 0.6), g = gainNode(0);
    ms.forEach((m, k) => { const o = osc(uke ? 'square' : 'triangle', mtof(m), t + k * 0.012, end); o.connect(lp); });
    env(g.gain, t, vel * (uke ? 0.45 : 1), 0.004, Math.min(0.9, dur + 0.35));
    lp.connect(g); g.connect(out);
  }
  function drum(k, t, vel, out) {
    if (k === 'k') {
      const o = osc('sine', 120, t, t + 0.22); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      const g = gainNode(0); env(g.gain, t, vel, 0.003, 0.16); o.connect(g); g.connect(out);
    } else if (k === 's') {
      const n = noise(t, t + 0.08, 1), hp = filter('highpass', 6500, 0.7), g = gainNode(0);
      env(g.gain, t, vel * 0.5, 0.008, 0.045); n.connect(hp); hp.connect(g); g.connect(out);
    } else if (k === 't') {
      const o = osc('triangle', 1250, t, t + 0.08); o.frequency.exponentialRampToValueAtTime(900, t + 0.04);
      const g = gainNode(0); env(g.gain, t, vel * 0.55, 0.001, 0.045); o.connect(g); g.connect(out);
    } else if (k === 'j') {
      for (let i = 0; i < 2; i++) {
        const tj = t + i * 0.026, n = noise(tj, tj + 0.07, 1.3), bp = filter('bandpass', 7800, 3), g = gainNode(0);
        env(g.gain, tj, vel * (0.7 - i * 0.18), 0.002, 0.05); n.connect(bp); bp.connect(g); g.connect(out);
      }
    }
  }
  // én åttendedel i stemningen M (global takt bar, åttendedel i), planlagt ved t
  function musicStep(id, bar, i, t, out) {
    const M = MOODS[id], spb = 60 / M.bpm / 2;
    const cyc = Math.floor(bar / 8) % 4, b = bar % 8, ch = M.prog[b];
    const chord = [ch, ch + 2, ch + 4].concat(M.seven ? [ch + 6] : []);
    const R = M.root;
    // bass
    const bp = M.bass[(bar >> 1) % M.bass.length][i];
    if (bp && bp !== '.' && !(cyc === 3 && i % 4)) {
      let d = ch;
      if (bp === 'f') d = ch + 4; else if (bp === 'o') d = ch + 7;
      else if (bp === 'w') { const nx = M.prog[(b + 1) % 8]; d = i === 6 ? (nx > ch ? nx - 1 : nx + 1) : [ch, ch + 2, ch + 4][(i >> 1) % 3]; }
      if (!musMute.has('bass')) inst('bass', t, R - 24 + degSemi(d), spb * (cyc === 3 ? 3.5 : 1.6), 0.12, out);
    }
    // akkordkomp / oom-pa / arpeggio
    if ((M.comp === 'pad' || M.pad || cyc === 3) && !musMute.has('pad')) {
      if (i === 0) instChord('pad', t, chord.slice(0, 3).map(d => R - 12 + degSemi(d)), spb * 7.6, cyc === 3 ? 0.045 : 0.03, out);
    }
    if (M.comp !== 'pad' && cyc !== 3 && !musMute.has('comp')) {
      const cp = M.compPat[i];
      if (M.comp === 'oompah') {
        if (cp === 'x') inst('reed', t, R - 12 + degSemi(chord[(i >> 2) % 3 + 1] ?? ch), spb * 0.8, 0.16, out);
      } else if (cp === 'x') {
        if (M.comp === 'pizz') chord.slice(0, 2).forEach(d => inst('pizz', t, R - 12 + degSemi(d), spb, 0.09, out));
        else instChord(M.comp, t, chord.slice(0, 3).map(d => R - 12 + degSemi(d)), spb * 0.9, 0.1, out);
      }
    }
    const arpInst = M.comp === 'pad' ? M.lead : M.comp === 'oompah' ? 'mallet' : M.comp;
    if ((cyc === 1 || (M.compPat[i] === 'a' && cyc !== 3)) && i % 2 === 0 && !musMute.has('arp')) {
      const d = [0, 2, 4, 7][(i >> 1) % 4] + ch;
      inst(arpInst, t, R + degSemi(d) - (cyc === 1 ? 0 : 12), spb * 1.8, cyc === 1 ? 0.075 : 0.06, out);
    }
    // melodi (A og A'), i A' en oktav opp for de lyse instrumentene, ellers med en liten forslagstone
    if ((cyc === 0 || cyc === 2 || (cyc === 3 && b === 7)) && !musMute.has('lead')) {
      const S = song(id);
      for (const n of S.bars[b]) {
        if (n.s !== i) continue;
        if (cyc === 3 && n.s < 4) continue;
        const up = cyc === 2 && (M.lead === 'mallet' || M.lead === 'pizz') ? 12 : 0;
        const vel = M.lead === 'reed' ? 0.13 : M.lead === 'pizz' ? 0.3 : M.lead === 'flute' || M.lead === 'whistle' ? 0.12 : 0.15;
        inst(M.lead, t, R + degSemi(n.d) + up, spb * n.len * 0.95, vel, out);
        if (cyc === 2 && n.len >= 2 && n.s === 0) inst(M.lead, t + spb, R + degSemi(n.d + 2) + up, spb * (n.len - 1) * 0.9, vel * 0.6, out);
      }
    }
    // slagverk (ikke i pusterommet)
    if (cyc !== 3 && !musMute.has('perc')) for (const pp of M.perc) { const k = pp[i]; if (k && k !== '.') drum(k, t, k === 'k' ? 0.24 : 0.2, out); }
  }

  const mus = { on: opts.music !== false, want: null, cur: null, out: null, bar: 0, i: 0, next: 0, timer: 0, duck: null, climax: null, vol: null, climaxUntil: 0, base: 1, held: false, holdLevel: 0.45 };
  function musicNodes() {
    if (!ensure()) return false;
    if (!mus.vol) {
      mus.vol = gainNode(MUSIC_VOL); mus.climax = gainNode(1); mus.duck = gainNode(1);
      mus.duck.connect(mus.climax); mus.climax.connect(mus.vol); mus.vol.connect(nodes.master);
    }
    return true;
  }
  const canPlayMusic = () => mus.on && !muted && mus.want && (external || typeof document === 'undefined' || !document.hidden);
  function musicTick() {
    if (!mus.out || !ctx) return;
    if (!external && ctx.state !== 'running') return;
    const ahead = ctx.currentTime + 0.35;
    if (mus.next < ctx.currentTime - 0.05) mus.next = ctx.currentTime + 0.05;     // var stoppet: fortsett fra samme takt
    let guard = 0;
    while (mus.next < ahead && guard++ < 64) {
      const M = MOODS[mus.cur], spb = 60 / M.bpm / 2;
      const sw = mus.i % 2 ? spb * (M.swing || 0) : 0;
      try { musicStep(mus.cur, mus.bar, mus.i, mus.next + sw, mus.out); } catch (e) { if (opts.debug) throw e; }
      mus.next += spb; mus.i++;
      if (mus.i >= 8) { mus.i = 0; mus.bar = (mus.bar + 1) % 32; }
    }
  }
  function fadeOutMood(out, sec = 0.9) {
    if (!out) return;
    try { const g = out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); } catch (e) {}
    setTimeout(() => { try { out.disconnect(); } catch (e) {} }, sec * 1000 + 900);
  }
  function startMood() {
    if (!musicNodes()) return;
    const t = ctx.currentTime;
    if (mus.cur !== mus.want || !mus.out) {
      fadeOutMood(mus.out);
      mus.cur = mus.want; mus.bar = 0; mus.i = 0; mus.next = t + (mus.out ? 0.5 : 0.08);
      mus.out = gainNode(0); mus.out.connect(mus.duck);
      mus.out.gain.setValueAtTime(0, t); mus.out.gain.linearRampToValueAtTime(1, t + (mus.cur ? 1.4 : 0.1));
    } else {
      const g = mus.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1, t + 0.6);
    }
    if (!mus.timer && !external) mus.timer = setInterval(musicTick, 90);
    musicTick();
  }
  function stopMusic(sec = 0.5) {
    if (mus.timer) { clearInterval(mus.timer); mus.timer = 0; }
    if (mus.out && ctx) { try { const g = mus.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); } catch (e) {} }
  }
  // ikke lag lydkontekst før første brukerhandling (samme regel som lydene)
  // (kun en ekte handling teller – se gestured())
  const activated = () => gestured() || (!!ctx && ctx.state === 'running');
  function musicSync() {
    if (!canPlayMusic()) { if (mus.timer || (mus.out && mus.cur)) stopMusic(); idleCheck(4000); return; }
    if (!activated()) return;
    if (!ensure()) return;
    if (!external && ctx.state !== 'running') { idleSusp = false; try { ctx.resume().then(() => musicSync(), () => {}); } catch (e) {} return; }
    if (!mus.timer || mus.cur !== mus.want) startMood();
  }
  function duckParam(g, level, hold, rel) {
    if (!g || !ctx) return;
    const t = ctx.currentTime, p = g.gain;
    try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.setTargetAtTime(level, t, 0.03); p.setTargetAtTime(1, t + hold, rel); } catch (e) {}
  }
  // under lydeffekter: kort, mild dukking (store lyder dukker mer)
  const DUCK_BIG = { win: .3, lose: .45, boom: .35, charge: .5, cheer: .55, chest: .6, friend: .55, birthday: .2 };
  function sfxDuck(name) {
    if (!mus.duck || !mus.timer) return;
    const big = DUCK_BIG[name];
    duckParam(mus.duck, big ?? 0.72, big != null ? 0.9 : 0.18, big != null ? 0.6 : 0.3);
  }
  // klimaks: Festparade / meny (level < 1 til climax(1)), eller et tidsbegrenset dypp
  // Basen: 0.1 mens Festparadens marsj spiller, 0.45 mens menyen holder musikken nede, ellers 1.
  function baseNow() { return march && !pausedMarch ? 0.1 : mus.held ? mus.holdLevel : 1; }
  function climax(level, ms) {
    mus.base = baseNow();
    if (!mus.climax || !ctx) return;
    const t = ctx.currentTime, p = mus.climax.gain;
    // et tidsbegrenset dypp (duck) går aldri OVER basen (f.eks. en kaskade under marsjen)
    if (ms > 0) level = Math.min(level, mus.base);
    try {
      p.cancelScheduledValues(t); p.setValueAtTime(p.value, t);
      p.setTargetAtTime(Math.max(0, Math.min(1, level)), t, level < p.value ? 0.08 : 0.5);
      if (ms > 0) p.setTargetAtTime(mus.base, t + ms / 1000, 0.6);
    } catch (e) {}
  }
  if (typeof document !== 'undefined' && !external) {
    document.addEventListener('visibilitychange', () => musicSync());
    // første brukerhandling: start musikken (nettleserne krever en handling før lyd)
    const kickOff = e => {
      if (e && e.isTrusted === false) return;
      hadGesture = true;
      if (idleSusp) wake();
      if (mus.want && mus.on && !muted) { try { unlock(); } catch (e2) {} setTimeout(musicSync, 30); }
    };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(ev, kickOff, { capture: true, passive: true });
  }
  const music = {
    moods: Object.keys(MOODS),
    set(id) { if (id != null && !MOODS[id]) id = 'home'; mus.want = id || null; musicSync(); },
    mood() { return mus.want; },
    enable(b) { mus.on = !!b; musicSync(); },
    enabled() { return mus.on; },
    playing() { return !!mus.timer || (external && !!mus.out); },
    duck(level = 0.4, ms = 1200) { climax(level, ms); },
    // pause-meny o.l.: hold nede til hold(false)
    hold(on, level = 0.45) { mus.held = !!on; mus.holdLevel = level; climax(baseNow(), 0); },
    // nåværende basenivå (test/feilsøking)
    base() { return baseNow(); },
    // testhjelp (OfflineAudioContext): planlegg sec sekunder med stemningen
    render(sec = 10) {
      if (!mus.want || !musicNodes()) return 0;
      if (!mus.out || mus.cur !== mus.want) { mus.cur = mus.want; mus.bar = 0; mus.i = 0; mus.next = ctx.currentTime + 0.02; mus.out = gainNode(1); mus.out.connect(mus.duck); }
      const end = ctx.currentTime + sec; let n = 0;
      while (mus.next < end && n++ < 100000) { const M = MOODS[mus.cur], spb = 60 / M.bpm / 2; musicStep(mus.cur, mus.bar, mus.i, mus.next + (mus.i % 2 ? spb * (M.swing || 0) : 0), mus.out); mus.next += spb; mus.i++; if (mus.i >= 8) { mus.i = 0; mus.bar = (mus.bar + 1) % 32; } }
      return 32 * 8 * 60 / MOODS[mus.cur].bpm / 2;   // løkkelengde i sekunder
    },
    loopSec(id) { const M = MOODS[id || mus.want]; return M ? 32 * 4 * 60 / M.bpm : 0; },
  };

  // bursdag: «Happy birthday to you» (folkemelodi), spilt på klokker med en varm akkord under, og en liten jubel
  function birthday() {
    const t = begin('birthday', 1, 1); if (t < 0) return;
    const out = gainNode(0.3); out.connect(nodes.bus);
    const b = 0.2, R = 67;     // G4
    const mel = [[0, 0, .75], [0, .75, .25], [2, 1, 1], [0, 2, 1], [5, 3, 1], [4, 4, 2]];
    for (const [s, at, d] of mel) inst('bell', t + at * b * 2, R + s, d * b * 2, 0.55, out);
    for (const [s, at, d] of mel) inst('flute', t + at * b * 2 + 0.005, R + s - 12, d * b * 2 * 0.9, 0.28, out);
    for (const [ch, at] of [[[0, 4, 7], 0], [[-1, 2, 7], 2], [[0, 4, 7], 4]]) instChord('pad', t + at * b * 2, ch.map(x => R - 12 + x), b * 4, 0.05, out);
    setTimeout(() => cheer(4), 1300);
  }

  // ---------- kontroll ----------
  function unlock() {
    if (!gestured()) return Promise.resolve(false);
    if (!ensure()) return Promise.resolve(false);
    idleSusp = false;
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
    }    musicSync();
  }

  const api = {
    unlock, hei, clasp, snap, whoosh, cheer, star, friend, pop, stomp, door, thud, ui, win, lose, setMuted,
    charge, boom, hammer, chest, parade, pause, umbrella, whistle, chalk, home, bank, snow, snowman, birthday, music,
    get muted() { return muted; },
    // feilsøking/test: lydkontekstens tilstand ('none' før første handling, ellers running/suspended)
    get ctxState() { return ctx ? ctx.state : 'none'; },
    set muted(b) { setMuted(b); },
  };
  // pakk alle lyder i try/catch – en lydfeil skal aldri stoppe spillet
  for (const k of ['hei', 'clasp', 'snap', 'whoosh', 'cheer', 'star', 'friend', 'pop', 'stomp', 'door', 'thud', 'ui', 'win', 'lose', 'charge', 'boom', 'hammer', 'chest', 'parade', 'pause', 'umbrella', 'whistle', 'chalk', 'home', 'bank', 'snow', 'snowman', 'birthday']) {
    const fn = api[k];
    api[k] = (...a) => { try { fn(...a); } catch (e) { if (opts.debug) throw e; } };
  }
  return api;
}

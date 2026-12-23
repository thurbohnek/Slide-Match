// audio.js – all lyd syntetisert med WebAudio, ingen lydfiler.
//
// export function createAudio() -> { unlock(), hei(step, who?), babble(who, text), clasp(), snap(), whoosh(), cheer(size), star(i), friend(n), pop(),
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
// Pass 8: babble({voice:'granny'}, tekst) velger stemmen direkte; hum(who), yawn(who), needle() er små engangslyder;
// opts.band (bool eller funksjon): musikkpaviljongen er bygd – byens låt får en tuba. Annenhver løkke har byttet instrumenter.
// Valgfritt (for test): createAudio({ context }) bruker en gitt (Offline)AudioContext.

const MASTER = 0.8;
const MAKEUP = 1.4;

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

    // myk metning som sikkerhetsnett (pass 7: helt lineær opp til 0.6, myk kne over, tak ±0.92):
    // y = x for |x| ≤ 0.6, ellers 0.6 + 0.32·tanh((|x| − 0.6)/0.32). Den gamle tanh-kurven ga +3.3 dB og 2–8 % THD på
    // vanlige topper; nå tar en ren forsterkning (makeup) det lave nivået, og kurven rører bare de virkelig store toppene.
    const shaper = ctx.createWaveShaper();
    const N = 4096, curve = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.32 * Math.tanh((a - 0.6) / 0.32)); }
    shaper.curve = curve;
    shaper.oversample = 'none';
    const makeup = ctx.createGain(); makeup.gain.value = MAKEUP;   // det tanh-kurven tidligere la til (+2.9 dB), nå lineært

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
    master.connect(comp); comp.connect(makeup); makeup.connect(shaper); shaper.connect(ctx.destination);

    nodes = { bus, master, comp, makeup, shaper };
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

  // ---------- stemmer (rop og prat) ----------
  // Glottal-kilde (sagtann) gjennom tre formantfiltre. Et ord er en liste stavelser; hver stavelse glir mellom vokaler
  // (formanter) og har sin egen tonehøydekurve, så «woo-hoo», «yip-pee», «ha-ha» og «oh-oh» blir ekte to-/trestavelsesord.
  // Hver figur har en egen stemme (VOICES) avledet av flisa: grunntone, «hodestørrelse» (formantskift), tempo, vibrato,
  // litt knirk for de eldste – og et lite sett ord den liker å rope.
  const VOW = { a: [820, 1250, 2600], ae: [660, 1720, 2500], e: [480, 1950, 2650], i: [300, 2300, 3050], o: [480, 840, 2500], u: [330, 760, 2400], y: [300, 1800, 2350] };
  // stavelse: v = vokalglid, d = relativ lengde, p = tonehøydepunkter (× grunntone), h = pust/«h» i starten, gap = pause før
  const syl = (v, d, p, h = 0, gap = 0) => ({ v, d, p, h, gap });
  const WORDS = {
    hei: [syl(['ae', 'ae', 'i'], 1, [0.9, 1.06, 0.94], 1)],
    yay: [syl(['i', 'e', 'e', 'i'], 1, [0.94, 1.2, 1.02])],
    wow: [syl(['u', 'a', 'a', 'u'], 1.15, [0.88, 1.16, 0.9])],
    yeah: [syl(['i', 'ae', 'a'], 1, [0.95, 1.12, 0.88])],
    woohoo: [syl(['u', 'u'], .42, [0.95, 1.06]), syl(['u', 'o', 'u'], .75, [1.22, 1.5, 1.32], 1, .05)],
    yippee: [syl(['i', 'i'], .3, [1, 1.05]), syl(['i', 'i'], .7, [1.3, 1.5, 1.4], 0, .06)],
    hooray: [syl(['u', 'u'], .35, [0.94, 1], 1), syl(['e', 'e', 'i'], .7, [1.22, 1.42, 1.2], 0, .02)],
    haha: [syl(['a', 'a'], .28, [1.22, 1.16], 1), syl(['a', 'a'], .28, [1.1, 1.05], 1, .035), syl(['a', 'ae'], .38, [1.02, .92], 1, .035)],
    hihi: [syl(['i', 'i'], .2, [1.32, 1.26], 1), syl(['i', 'i'], .2, [1.26, 1.2], 1, .03), syl(['i', 'i'], .2, [1.2, 1.14], 1, .03), syl(['i', 'e'], .3, [1.14, 1.02], 1, .03)],
    ohoh: [syl(['o', 'o'], .45, [1.12, 1.1]), syl(['o', 'o', 'u'], .6, [0.92, 0.86], 0, .06)],
    oho: [syl(['o', 'o'], .4, [0.94, 0.96]), syl(['o', 'o', 'u'], .65, [1.2, 1.36, 1.18], 1, .035)],
    wa: [syl(['u', 'a', 'a', 'ae'], 1, [1, 1.24, 1.06])],
    goo: [syl(['u', 'u'], .45, [1.1, 1.2]), syl(['a', 'a'], .55, [1.3, 1.1], 0, .05)],
  };
  // stemmetyper: f0 grunntone (Hz), fs formantskift (>1 = lite hode / lys), sp tempo (×0.34 s), vib dybde/hastighet, rasp knirk
  const VOICES = {
    kid: { f0: 250, fs: 1.1, sp: 1, vib: .012, vr: 5.8, words: ['hei', 'yay', 'hooray'] },
    deep: { f0: 112, fs: .82, sp: 1.25, vib: .008, vr: 5, words: ['hei', 'wow', 'oho', 'yeah'] },
    high: { f0: 340, fs: 1.2, sp: .92, vib: .016, vr: 6.2, words: ['yay', 'yippee', 'hei'] },
    squeaky: { f0: 540, fs: 1.4, g: .8, sp: .72, vib: .02, vr: 7, words: ['yippee', 'hihi', 'yay'] },
    giggler: { f0: 300, fs: 1.14, g: .8, sp: .9, vib: .01, vr: 6, words: ['haha', 'hihi', 'hei'] },
    whooper: { f0: 205, fs: 1, sp: 1.12, vib: .014, vr: 5.6, words: ['woohoo', 'hooray', 'wow'] },
    singer: { f0: 170, fs: .94, sp: 1.2, vib: .032, vr: 6.4, words: ['wow', 'yeah', 'hei'] },
    baby: { f0: 580, fs: 1.55, g: .85, sp: .85, vib: .05, vr: 7.8, words: ['wa', 'goo', 'hihi'] },
    elder: { f0: 138, fs: .92, sp: 1.38, vib: .04, vr: 4.6, rasp: .55, words: ['oho', 'hei', 'ohoh'] },
  };
  // bestemor = «elder» med lysere hode og litt roligere tempo (pass 8: lå 4.3 dB fra «whooper», det nærmeste paret av alle)
  const GRANNY = { f0: 1.3, fs: 1.5, sp: 1.08 };
  const NORMAL_VOICES = ['kid', 'deep', 'high', 'squeaky', 'giggler', 'whooper', 'singer', 'kid', 'high', 'deep'];
  const RARE_VOICE = { gus: 'elder', grandpa: 'elder', cane: 'elder', bo: 'baby', baby: 'baby', twins: 'giggler', twin: 'giggler', tik: 'giggler', tak: 'giggler',
    pip: 'singer', chef: 'singer', bea: 'kid', doctor: 'kid', spark: 'squeaky', helmet: 'squeaky', wim: 'deep', captain: 'deep', max: 'whooper', dj: 'whooper',
    lulu: 'high', skates: 'high', rose: 'granny', flowerhat: 'granny', nana: 'granny', hops: 'deep', monocle: 'deep', sir: 'deep', owl: 'elder', professor: 'elder' };
  // Pass 7: lydstyrke per stemme og ord (målt: maks momentan LUFS spredte 11 LU – «woohoo» fra en lys stemme −10.6,
  // «haha» fra en gammel −21.5). Faktorene under løfter/senker hvert par mot ≈ −15.5 LUFS (målt offline, pass 7).
  const TRIM_WORDS = ['hei', 'yay', 'wow', 'yeah', 'woohoo', 'yippee', 'hooray', 'haha', 'hihi', 'ohoh', 'oho', 'wa', 'goo'];
  const TRIM = {
    kid: [0.94, 1.15, 0.93, 1.05, 0.97, 0.62, 1.17, 1.2, 0.66, 0.94, 1.12, 0.94, 0.93],
    deep: [1.16, 0.89, 1.1, 1.14, 0.8, 1.17, 1.04, 1.55, 1.12, 1.04, 1.2, 1.14, 0.88],
    high: [1.07, 0.78, 0.94, 0.83, 0.57, 0.73, 0.72, 1.35, 0.87, 1.11, 0.86, 0.94, 0.58],
    squeaky: [1.32, 0.77, 0.88, 1.11, 1.45, 1.88, 0.97, 1.0, 1.43, 0.97, 1.01, 1.29, 1.78],
    giggler: [1.5, 1.35, 1.24, 1.27, 0.69, 1.12, 0.92, 1.35, 0.8, 1.06, 1.15, 1.33, 0.93],
    whooper: [1.02, 0.76, 1.0, 1.01, 1.17, 0.45, 1.16, 1.4, 1.05, 0.91, 1.1, 1.0, 1.22],
    singer: [1.07, 0.89, 0.83, 1.04, 1.07, 0.77, 0.77, 1.24, 1.27, 1.01, 0.84, 1.08, 1.3],
    baby: [1.07, 0.65, 0.72, 0.95, 1.11, 1.8, 0.71, 0.88, 1.26, 0.89, 0.74, 1.06, 1.22],
    elder: [1.48, 1.1, 1.3, 1.11, 1.02, 1.36, 1.19, 2.0, 1.64, 1.51, 1.57, 1.23, 1.2],
  };
  const trimOf = (type, w) => { const r = TRIM[type], k = TRIM_WORDS.indexOf(w); return r && k >= 0 ? r[k] : 1; };
  const KIND_VOICE = { conductor: 'singer', bearer: 'deep', acrobat: 'whooper', circus: 'giggler' };
  function hashOf(x) { let h = 2166136261 >>> 0; const s = String(x); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return (h ^ (h >>> 15)) >>> 0; }
  // stemmen til en figur: {type, f0, fs, sp, vib, vr, rasp, words, h} – samme figur får alltid samme stemme
  function voiceOf(who) {
    if (who == null || typeof who !== 'object') {
      const k = NORMAL_VOICES[(Math.random() * NORMAL_VOICES.length) | 0];
      return { type: k, ...VOICES[k], h: (Math.random() * 1e9) >>> 0 };
    }
    // pass 8: uttrykkelig stemme ({voice: 'deep' | 'granny' …}) – bysbarna; alltid nøyaktig den samme, uten personlig variasjon
    if (who.voice && (VOICES[who.voice] || who.voice === 'granny')) {
      const g = who.voice === 'granny', V = VOICES[g ? 'elder' : who.voice];
      return { type: g ? 'elder' : who.voice, ...V, ...(g ? { f0: V.f0 * GRANNY.f0, fs: V.fs * GRANNY.fs, sp: V.sp * GRANNY.sp } : {}), h: hashOf('voice|' + who.voice) };
    }
    const h = hashOf(`${who.id ?? ''}|${who.color ?? ''}|${who.rare ?? ''}`);
    let type = null, granny = false;
    if (who.rare) {
      const s = String(who.rare).toLowerCase();
      for (const tk of [s, ...s.split(/[^a-z]+/)]) if (RARE_VOICE[tk]) { type = RARE_VOICE[tk]; break; }
      if (!type) for (const k in RARE_VOICE) if (k.length >= 4 && s.includes(k)) { type = RARE_VOICE[k]; break; }
      if (type === 'granny') { type = 'elder'; granny = true; }
    }
    if (!type && who.kind && KIND_VOICE[who.kind]) type = KIND_VOICE[who.kind];
    if (!type) type = NORMAL_VOICES[((who.color | 0) * 3 + (h % 97)) % NORMAL_VOICES.length];
    const V = VOICES[type];
    // liten personlig variasjon: ±1.5 halvtoner, ±5 % formant, ±8 % tempo
    const semi = ((h >>> 4) % 7 - 3) * 0.5, fsJ = 1 + (((h >>> 9) % 5) - 2) * 0.025, spJ = 1 + (((h >>> 13) % 5) - 2) * 0.04;
    return { type, ...V, f0: V.f0 * (granny ? GRANNY.f0 : 1) * Math.pow(2, semi / 12), fs: V.fs * (granny ? GRANNY.fs : 1) * fsJ, sp: V.sp * (granny ? GRANNY.sp : 1) * spJ, h };
  }

  // say: ett ord (liste stavelser) med stemmen V. Returnerer sluttid.
  function say(t, V, word, gain, o = {}) {
    if (typeof word === 'string') { gain *= trimOf(V.type, word); word = WORDS[word] || WORDS.hei; }
    const f0 = V.f0 * (o.pitch || 1), fs = V.fs, unit = 0.34 * V.sp * (o.speed || 1);
    // tidslinje
    let tt = t; const S = [];
    for (const s of word) { tt += s.gap * unit / 0.34; const t0 = tt, t1 = tt + s.d * unit; S.push({ ...s, t0, t1 }); tt = t1; }
    const end = tt + 0.06;
    const src = ctx.createOscillator(); src.type = 'sawtooth';
    const F = src.frequency;
    S.forEach((s, k) => {
      const n = s.p.length;
      s.p.forEach((pp, j) => {
        const tj = s.t0 + (n > 1 ? (s.t1 - s.t0) * j / (n - 1) : 0), f = Math.max(40, f0 * pp);
        if (j === 0 && (k === 0 || s.gap > 0)) F.setValueAtTime(f, tj); else F.exponentialRampToValueAtTime(f, tj);
      });
    });
    const vib = ctx.createOscillator(); vib.frequency.value = (V.vr || 5.8) * rnd(0.95, 1.05);
    const vibG = gainNode(f0 * (V.vib || 0.012)); vib.connect(vibG); vibG.connect(F);
    src.start(t); src.stop(end); vib.start(t); vib.stop(end);
    const pre = gainNode(1);
    let srcOut = src;
    if (V.rasp) {          // knirk: rask amplitudemodulasjon (≈ 30 Hz) i serie – gir en varm, litt hes bestefarstemme
      const r = gainNode(1 - V.rasp * 0.5), lfo = ctx.createOscillator(), lg = gainNode(V.rasp * 0.5);
      lfo.type = 'triangle'; lfo.frequency.value = rnd(26, 34); lfo.connect(lg); lg.connect(r.gain); lfo.start(t); lfo.stop(end);
      src.connect(r); srcOut = r;
    }
    srcOut.connect(pre);
    const amp = gainNode(0), out = gainNode(gain * (V.g || 1));
    // formanter: én båndpass per formant, frekvensene glir gjennom vokalene i hver stavelse
    [[9, 1.0], [12, 0.7], [14, 0.32]].forEach(([q, g], fi) => {
      const bp = filter('bandpass', VOW[S[0].v[0]][fi] * fs, q), P = bp.frequency;
      S.forEach((s, k) => {
        const n = s.v.length;
        s.v.forEach((vv, j) => {
          const tj = s.t0 + (n > 1 ? (s.t1 - s.t0) * (0.15 + 0.7 * j / (n - 1)) : 0), f = (VOW[vv] || VOW.a)[fi] * fs;
          if (j === 0 && (k === 0 || s.gap > 0)) P.setValueAtTime(f, tj); else P.exponentialRampToValueAtTime(f, tj);
        });
      });
      const gg = gainNode(g * 3.2); pre.connect(bp); bp.connect(gg); gg.connect(amp);
    });
    // amplitude per stavelse (myk inngang, topp, lukking; tett etterfølgende stavelser får bare et lite dypp)
    const A = amp.gain; A.setValueAtTime(0, t);
    S.forEach((s, k) => {
      const len = s.t1 - s.t0, att = Math.min(0.045, len * 0.25);
      if (k === 0 || s.gap > 0) { A.setValueAtTime(0, s.t0); A.linearRampToValueAtTime(s.h ? 0.3 : 0.6, s.t0 + att * 0.5); }
      else A.linearRampToValueAtTime(s.h ? 0.35 : 0.7, s.t0 + 0.012);
      A.linearRampToValueAtTime(1, s.t0 + att);
      A.setValueAtTime(1, s.t0 + len * 0.62);
      const last = k === S.length - 1 || S[k + 1].gap > 0;
      A.linearRampToValueAtTime(last ? 0.5 : 0.8, s.t0 + len * 0.86);
      A.linearRampToValueAtTime(last ? 0 : 0.7, s.t1);
    });
    // «h»-pust: én støykilde for hele ordet, små utbrudd der stavelsene har h
    if (S.some(s => s.h)) {
      const hn = noise(t, end), hbp = filter('bandpass', 1500 * fs, 1.2), hg = gainNode(0), G = hg.gain;
      G.setValueAtTime(0, t);
      for (const s of S) if (s.h) { G.setValueAtTime(0, s.t0 - 0.005); G.linearRampToValueAtTime(0.2 * s.h, s.t0 + 0.012); G.linearRampToValueAtTime(0, s.t0 + 0.06); }
      hn.connect(hbp); hbp.connect(hg); hg.connect(out);
    }
    const p = pan(o.pan || 0);
    amp.connect(out); out.connect(p); p.connect(nodes.bus);
    return end;
  }

  // bakoverkompatibel: «hei» med en nøytral stemme (brukes av jubelen)
  function voice(t, f0, gain, opt = {}) {
    say(t, { f0, fs: opt.formShift || 1, sp: (opt.dur || 0.34) / 0.34, vib: 0.012, vr: rnd(5.2, 6.4) }, WORDS[opt.word] || WORDS.hei, gain, { pan: opt.pan || 0 });
  }

  // kaskadesteg løfter stemmen litt (1.2 halvtoner per steg, maks 6 steg)
  const heiLift = step => Math.pow(2, Math.max(0, Math.min(6, (step | 0) - 1)) * 1.2 / 12);
  const asList = who => (Array.isArray(who) ? who : [who]).filter(x => x && typeof x === 'object');

  // ---------- lydene ----------
  // hei(step, who): who = flis {id, color, kind, rare} eller [flis, flis] – figurene roper med sine egne stemmer.
  // Uten who: en tilfeldig stemme (som før: to som roper nesten samtidig).
  function hei(step = 1, who = null) {
    const t = begin('hei', 2, 0.06); if (t < 0) return;
    const list = asList(who), lift = heiLift(step);
    const v1 = voiceOf(list[0] || null);
    const w1 = v1.words[((v1.h >>> 3) + (step | 0)) % v1.words.length];
    say(t, v1, w1, 0.3, { pitch: lift * Math.pow(2, rnd(-20, 20) / 1200), pan: rnd(-0.12, 0.12) });
    // en til roper litt etter – en annen figur fra treffet hvis vi har den, ellers en tilfeldig stemme
    const v2 = list.length > 1 ? voiceOf(list[1]) : voiceOf(null);
    if (list.length > 1 && v2.type === v1.type && v2.h === v1.h) return;
    const w2 = v2.words[((v2.h >>> 5) + (step | 0) + 1) % v2.words.length];
    say(t + rnd(0.06, 0.12), v2, w2, 0.15, { pitch: lift, pan: rnd(-0.4, 0.4) });
  }

  // stemmetypenes grunnstyrke i prat (samme retning som TRIM: de mørke/gamle stemmene litt opp, de lyse litt ned)
  const TYPE_LIFT = { elder: 1.3, deep: 1.12, high: 0.85, baby: 0.85, squeaky: 0.95, giggler: 1.1 };
  // babble(who, text): kort «prat» (tullespråk, én stavelse per ~2.5 tegn, maks ~1.2 s) med figurens stemme.
  // Stille: bare én om gangen, aldri når lyden er av.
  let babbleUntil = 0;
  function babble(who, text = '') {
    if (muted || !ctx) return;
    if (ctx.currentTime < babbleUntil) return;
    const t = begin('babble', 1, 0.2); if (t < 0) return;
    const V = voiceOf(asList(who)[0] || null), s = String(text || '');
    const unit = 0.34 * V.sp;
    const n = Math.max(2, Math.min(Math.floor(1.15 / (unit * 0.41)), Math.round(s.replace(/\s+/g, '').length / 2.5) || 2));
    const ask = /\?\s*$/.test(s), excl = /!\s*$/.test(s);
    let hs = hashOf(s + V.h);
    const nx = () => { hs = (Math.imul(hs, 1664525) + 1013904223) >>> 0; return hs / 4294967296; };
    const VV = ['a', 'e', 'i', 'o', 'u', 'ae', 'a', 'e'];
    const word = [];
    for (let k = 0; k < n; k++) {
      const v1 = VV[(nx() * VV.length) | 0], v2 = VV[(nx() * VV.length) | 0];
      let p = Math.pow(2, (Math.round(nx() * 6) - 2) / 12);           // hopper rundt i tonehøyde som i et tegneseriespill
      if (k === n - 1) p *= ask ? 1.25 : excl ? 1.12 : 0.9;
      word.push(syl([v1, v2], 0.24 + nx() * 0.1, [p, p * (1 + (nx() - 0.5) * 0.08)], nx() < 0.3 ? 0.6 : 0, k ? 0.025 + nx() * 0.03 : 0));
    }
    // pass 7: +3 dB (lå på musikkens nivå) og musikken dukker hele setningen, ikke bare 0.18 s
    const end = say(t, V, word, (excl ? 0.13 : 0.11) * 1.4 * (TYPE_LIFT[V.type] || 1), { pan: rnd(-0.2, 0.2) });
    babbleUntil = end;
    if (mus.duck && mus.timer) duckParam(mus.duck, 0.62, Math.max(0.2, end - t), 0.35);
  }

  // pass 8: små, myke engangslyder for livet på brettet (life.js/board.js kaller dem, høyst én gang per bane).
  // hum(who): figuren nynner fire toner i musikkens toneart med sin egen stemme.
  // styrke per stemme, målt offline til ≈ −27 LUFS momentant (rundt musikkens nivå, aldri over)
  const HUM_TRIM = { kid: 0.51, deep: 1, high: 0.41, squeaky: 1.2, giggler: 0.47, whooper: 0.4, singer: 0.83, baby: 0.68, elder: 1.48 };
  function hum(who = null) {
    if (muted || !ctx || ctx.currentTime < babbleUntil) return;
    const t = begin('hum', 1, 0.5); if (t < 0) return;
    const V = voiceOf(asList(who)[0] || null), base = Math.round(69 + 12 * Math.log2(V.f0 / 440)), R = keyNear(base);
    const tune = [[0, 2, 4, 2], [4, 2, 0, 4], [0, 4, 5, 4], [2, 4, 2, 0]][V.h % 4];
    const word = tune.map((d, k) => { const p = mf(R + degSemi(d)) / V.f0; return syl(['u', 'u'], (k === 3 ? 1.15 : 0.62) / V.sp, [p, p], 0, k ? 0.03 : 0); });
    babbleUntil = say(t, { ...V, vib: Math.max(V.vib, 0.012) }, word, 0.075 * (HUM_TRIM[V.type] || 1) * (V.type === 'elder' && V.f0 > 170 ? 1.06 : 1), { pan: rnd(-0.2, 0.2) });
  }
  // yawn(who): et langt, blidt gjesp – opp, og så ned
  function yawn(who = null) {
    if (muted || !ctx || ctx.currentTime < babbleUntil) return;
    const t = begin('yawn', 1, 0.5); if (t < 0) return;
    const V = voiceOf(asList(who)[0] || null);
    babbleUntil = say(t, V, [syl(['u', 'a', 'a', 'o', 'u'], 2.5 / V.sp, [0.92, 1.28, 1.12, 0.88, 0.72], 1)], 0.075, {});
  }
  // needle(): tre bittesmå klikk fra strikkepinner
  function needle() {
    const t = begin('needle', 1, 0.3); if (t < 0) return;
    const out = gainNode(0.2), p = pan(0.3); out.connect(p); p.connect(nodes.bus);
    [0, 0.17, 0.42].forEach((d, k) => { tone('triangle', [2100, 1760, 2230][k], t + d, 0.5, 0.03, out, 0.001); tone('sine', [3400, 3050, 3500][k], t + d, 0.16, 0.02, out, 0.001); });
  }

  // klask/håndtak: ekte klapp = 3 mikroutbrudd innen ~12 ms + kort kropp
  function clasp() {
    const t = begin('clasp', 3); if (t < 0) return;
    const out = gainNode(1.75);                       // pass 7: +4 dB (lå 6 LU under musikken)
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
    // pass 7: litt «smekk» i 2.5–3.5 kHz (samme utbrudd, eget bånd) – det som skjærer gjennom på små høyttalere
    const bp2 = filter('bandpass', rnd(2600, 3300), 2), g2 = gainNode(0.45); hp.connect(bp2); bp2.connect(g2); g2.connect(g);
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
    // pass 7: +7 dB og et lite «tikk» i 2–4 kHz så låsingen høres over musikken på en telefonhøyttaler
    const out = gainNode(1.0);
    const tk = osc('square', 2900, t, t + 0.03), tbp = filter('bandpass', 3000, 2.5), tg = gainNode(0);
    env(tg.gain, t, 0.22, 0.0005, 0.018); tk.connect(tbp); tbp.connect(tg); tg.connect(out);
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
    const level = 0.24 + k * 0.14;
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
      voice(tv, f0, rnd(0.07, 0.115) * (1 + k * 0.2),
        { dur: rnd(0.25, 0.4), formShift: rnd(0.95, 1.22), pan: rnd(-0.7, 0.7) });
    }
  }

  // ---- pass 7: tonale lydeffekter i musikkens toneart ----
  // keyNear(ref): grunntonen (midi) til stemningen som spiller (eller er valgt) nærmest ref (−6 … +5 halvtoner).
  // Uten musikk: C (som før). Alle «klokke»-lydene (stjerne, venn, hjem, kiste, seier, bank, bursdag, mål) bygges på den,
  // så de ligger I musikken i stedet for oppå den (før: E♮/B♮ over circus i B♭, C♮ over night i D …).
  function keyPc() { const M = MOODS[mus.cur || mus.want]; return M ? ((M.root % 12) + 12) % 12 : 0; }
  function keyNear(ref) { const pc = keyPc(); return ref + ((((pc - ref) % 12) + 18) % 12) - 6; }
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);

  // stjerne-klokke: inharmoniske deltoner, i=0..2 stiger (1–3–5 i tonearten, rundt C6) + glitter
  function star(i = 0) {
    const t = begin('star', 2, 0.05); if (t < 0) return;
    i = Math.max(0, Math.min(2, i | 0));
    const K = keyNear(84), base = mf(K + [0, 4, 7][i]);
    const out = gainNode(0.22 + i * 0.015);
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
      const o = osc('sine', mf(K + 12 + [0, 4, 7, 12, 16][i + j]), tj, tj + 0.2);
      const g = gainNode(0); env(g.gain, tj, 0.09, 0.002, 0.16);
      o.connect(g); g.connect(out);
    }
  }

  // friend(n): «New friend!» – en kort, glad klokke-melodi (n = 2: ny venn i albumet, litt lengre; n = 1: kjent ansikt)
  function friend(n = 2) {
    const t = begin('friend', 1, 0.4); if (t < 0) return;
    const out = gainNode(0.18); out.connect(nodes.bus);
    const K = keyNear(79), f_ = d => mf(K + d);                    // i tonearten (før: alltid G-dur)
    const notes = n >= 2 ? [[0, f_(0)], [0.1, f_(4)], [0.2, f_(7)], [0.32, f_(12)], [0.32, f_(7)]] : [[0, f_(4)], [0.11, f_(9)]];
    for (const [dt, f] of notes) {
      const tt = t + dt, last = dt === notes[notes.length - 1][0], d = last ? 0.55 : 0.22;
      for (const [r, a] of [[1, 1], [2, 0.3], [3.01, 0.12]]) {
        const o = osc(r === 1 ? 'triangle' : 'sine', f * r, tt, tt + d + 0.1);
        const g = gainNode(0); env(g.gain, tt, a * (last ? 0.9 : 0.75), 0.004, d);
        o.connect(g); g.connect(out);
      }
    }
    if (n >= 2) for (let j = 0; j < 4; j++) {          // lite glitter til slutt
      const tj = t + 0.42 + j * 0.05, o = osc('sine', f_(12 + [4, 7, 12, 16][j]), tj, tj + 0.16);
      const g = gainNode(0); env(g.gain, tj, 0.06, 0.002, 0.12); o.connect(g); g.connect(out);
    }
  }

  // chime(step): treffet «lyser opp» – 3–5 myke klokketoner opp en pentaton skala i tonearten, ett trinn høyere per kaskade.
  // Svak med vilje (ligger under stemmene): toppen i miksen skal ikke bli høyere enn før (målt, se art/fx/peaks.cjs)
  function chime(step = 1, n = 4) {
    const t = begin('chime', 1, 0.12); if (t < 0) return;
    const P = [0, 2, 4, 7, 9], s0 = Math.max(0, Math.min(7, (step | 0) - 1)), K = keyNear(76), m = Math.max(3, Math.min(5, n | 0));
    const out = gainNode(step > 1 ? 0.022 : 0.04); out.connect(nodes.bus);
    for (let i = 0; i < m; i++) {
      const d = s0 + i, tt = t + i * 0.035, f = mf(K + P[d % 5] + 12 * Math.floor(d / 5));
      for (const [r, a, dec] of [[1, 1, 0.34], [2.76, 0.16, 0.12]]) {
        const o = osc('sine', f * r, tt, tt + dec + 0.05), g = gainNode(0); env(g.gain, tt, a * (i === m - 1 ? 1 : 0.65), 0.004, dec); o.connect(g); g.connect(out);
      }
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
    knock(t, 0.4, out);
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
    knock(td, 0.35, out);
    const n = noise(td, td + 0.06);
    const nb = filter('bandpass', 600, 1.5);
    const ng = gainNode(0); env(ng.gain, td, 0.4, 0.001, 0.035);
    n.connect(nb); nb.connect(ng); ng.connect(out);
  }

  // pass 8: kort tre-bank oppå de mørke dunkene – 95 % av thud/stomp lå under 150 Hz og var borte på en telefonhøyttaler
  function knock(t, gain, out) {
    const o = osc('triangle', 640, t, t + 0.12), g = gainNode(0);
    o.frequency.exponentialRampToValueAtTime(400, t + 0.06);
    env(g.gain, t, gain, 0.0015, 0.075); o.connect(g); g.connect(out);
    const o2 = osc('triangle', 1180, t, t + 0.05), g2 = gainNode(0);
    env(g2.gain, t, gain * 0.35, 0.001, 0.025); o2.connect(g2); g2.connect(out);
  }
  // dunk: dumpt, kort (f.eks. låst rad som rister)
  function thud() {
    const t = begin('thud', 2, 0.06); if (t < 0) return;
    const out = gainNode(0.6);
    knock(t, 0.9, out);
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
    const out = gainNode(0.085); out.connect(nodes.bus);     // pass 8: −3 dB og 1.9 kHz (2.35 kHz lå der øret er mest følsomt)
    for (const [d, len] of [[0, 0.11], [0.15, 0.2]]) {
      const o = osc('sine', 1900, t + d, t + d + len + 0.05);
      const lfo = osc('sine', 38, t + d, t + d + len + 0.05), lg = gainNode(70);
      lfo.connect(lg); lg.connect(o.frequency);
      const g = gainNode(0); env(g.gain, t + d, 0.9, 0.008, 0.04, len - 0.05);
      const n = noise(t + d, t + d + len, 1.4), hp = filter('bandpass', 2100, 3), ng = gainNode(0); env(ng.gain, t + d, 0.25, 0.005, 0.03, len - 0.04);
      o.connect(g); g.connect(out); n.connect(hp); hp.connect(ng); ng.connect(out);
    }
  }
  // kritt: noen raske skrape-strøk (antall følger hvor mye som males)
  function chalk(n = 1) {
    const t0 = begin('chalk', 2, 0.1); if (t0 < 0) return;
    const out = gainNode(1.0); out.connect(nodes.bus);       // pass 7: +10 dB (var ~12 dB under de andre små lydene)
    const k = Math.min(4, 1 + Math.floor(n / 3));
    for (let i = 0; i < k; i++) {
      const t = t0 + i * 0.07 + rnd(0, 0.02);
      const s = noise(t, t + 0.08, 1.6), bp = filter('bandpass', rnd(2400, 3600), 1.6), g = gainNode(0);
      env(g.gain, t, 0.5, 0.006, 0.06);
      s.connect(bp); bp.connect(g); g.connect(out);
    }
  }
  // hjem: glad tre-toners «ding-ding-dong» oppover (klokke i døra)
  function home(n = 1) {
    const t = begin('home', 1, 0.3); if (t < 0) return;
    const out = gainNode(0.3); out.connect(nodes.bus);
    const K = keyNear(79);
    [0, 4, 9].map(d => mf(K + d)).forEach((f, i) => {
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
    const out = gainNode(0.18); out.connect(nodes.bus);
    for (let i = 0; i < Math.min(3, n); i++) {
      const s = t + i * 0.08;
      for (const f of [mf(keyNear(96)), mf(keyNear(96) + 5)]) { const o = osc('sine', f * rnd(.997, 1.003), s, s + 0.3), g = gainNode(0); env(g.gain, s, 0.55, 0.002, 0.24); o.connect(g); g.connect(out); }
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
    // pass 7: +6 dB og en lysere topp (2.6 kHz) så knappene høres over musikken
    const g = gainNode(0); env(g.gain, t, 0.6, 0.002, 0.06);
    const o2 = osc('triangle', 2640, t, t + 0.05);
    const g2 = gainNode(0); env(g2.gain, t, 0.16, 0.001, 0.025);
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
    const out = gainNode(0.115);
    out.connect(nodes.bus);
    const C5 = mf(keyNear(72));                       // grunntonen (før: alltid C)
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
    const out = gainNode(0.14);
    out.connect(nodes.bus);
    const D = keyNear(67) , notes = [[mf(D), 0.0, 0.26], [mf(D - 1), 0.3, 0.26], [mf(D - 2), 0.6, 0.26], [mf(D - 3), 0.9, 0.7]];  // kvint -> ters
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
    const out = gainNode(0.42 * p); out.connect(nodes.bus);
    const o = osc('sine', 120, t, t + 0.9); o.frequency.exponentialRampToValueAtTime(32, t + 0.6);
    const og = gainNode(0); env(og.gain, t, 1, 0.004, 0.75); o.connect(og); og.connect(out);
    const n = noise(t, t + 0.6, 0.8); const lp = filter('lowpass', 1600, 0.7);
    lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.5);
    const ng = gainNode(0); env(ng.gain, t, 0.9, 0.002, 0.5); n.connect(lp); lp.connect(ng); ng.connect(out);
    const hn = noise(t + 0.04, t + 1.1, 1.3); const hp = filter('highpass', 5200, 0.7);
    const hg = gainNode(0); hg.gain.setValueAtTime(0, t + 0.04);
    for (let j = 0; j < 14; j++) { const tj = t + 0.05 + j * 0.06 + Math.random() * 0.03; hg.gain.setValueAtTime(0.32 * (1 - j / 14), tj); hg.gain.setTargetAtTime(0.0001, tj + 0.004, 0.012); }
    hn.connect(hp); hp.connect(hg); hg.connect(out);
    const bo = gainNode(0.09); bo.connect(nodes.bus);
    const K = keyNear(60);
    for (const st of [0, 4, 7, 12]) brass(t + 0.03, mf(K + st), 0.42, 0.7, bo);
  }
  // hammer: tre-bank + liten metallisk klang
  function hammer() {
    const t = begin('hammer', 2, 0.08); if (t < 0) return;
    const out = gainNode(0.6); out.connect(nodes.bus);
    const w = osc('triangle', 320, t, t + 0.2); w.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const wg = gainNode(0); env(wg.gain, t, 0.9, 0.001, 0.12); w.connect(wg); wg.connect(out);
    for (const [f, a] of [[1870, 0.12], [2950, 0.07]]) { const m = osc('sine', f, t, t + 0.5); const mg = gainNode(0); env(mg.gain, t, a, 0.002, 0.4); m.connect(mg); mg.connect(out); }
  }
  // pass 7: et mål er nådd (ui kaller goalDone(i) når et mål i HUD blir fullført): «ding-dong» kvint–grunntone opp,
  // i tonearten. i = målets plass (0, 1, 2) løfter den litt, så to mål på rad ikke låter likt.
  function goalDone(i = 0) {
    const t = begin('goalDone', 1, 0.25); if (t < 0) return;
    const out = gainNode(0.28); out.connect(nodes.bus);
    const K = keyNear(79), k = Math.abs(i | 0) % 3, notes = [[0, K + [7, 9, 7][k]], [0.11, K + [12, 12, 16][k]]];
    for (const [dt, m] of notes) {
      const s0 = t + dt, f = mf(m);
      const o = osc('triangle', f, s0, s0 + 0.6), g = gainNode(0); env(g.gain, s0, 0.75, 0.003, dt ? 0.5 : 0.2); o.connect(g); g.connect(out);
      const o2 = osc('sine', f * 2, s0, s0 + 0.3), g2 = gainNode(0); env(g2.gain, s0, 0.14, 0.002, 0.18); o2.connect(g2); g2.connect(out);
    }
  }
  // kiste: lokket knirker opp, så glitter oppover
  function chest() {
    const t = begin('chest', 1, 0.3); if (t < 0) return;
    const out = gainNode(0.21); out.connect(nodes.bus);
    [0, 4, 7, 12, 16].forEach((st, j) => {
      const tj = t + 0.12 + j * 0.07, f = mf(keyNear(79) + st);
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
    // pass 8: i musikkens toneart (før: alltid C, så paraden hoppet toneart og tilbake til fanfaren)
    const hiF = mf(keyNear(72)), loF = mf(keyNear(48));
    march = { out, next: ctx.currentTime + 0.08, i: 0, timer: 0 };
    climax(baseNow(), 0);                     // bakgrunnsmusikken viker for marsjen (base = 0.1 mens den går)
    out.gain.setValueAtTime(0, ctx.currentTime); out.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.3);
    const step = 60 / 132 / 2;               // åttendedeler
    const tick = () => {
      if (!march) return;
      while (march.next < ctx.currentTime + 0.25) {
        const t = march.next, i = march.i % 32, bar = (i / 8) | 0;
        const m = MEL[i];
        if (m != null) brass(t, hiF * Math.pow(2, m / 12), step * 0.7, 0.55, out);
        if (i % 2 === 0) {                     // oom-pa: grunntone på 1 og 3, kvint på 2 og 4
          const beat = (i / 2) % 4, st = BASS[bar][beat % 2];
          const b = osc('triangle', loF * Math.pow(2, st / 12) / (beat % 2 ? 1 : 2), t, t + 0.3);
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
  // Glad, sprettende tegneseriemusikk: én stemning per kapittelgruppe + hjem/by. Alt er deterministisk (samme stemning =
  // samme låt). En stemning er en løkke på 4 × 8 takter:
  //   A: hovedmelodien (hook – svar – sekvens – kadens) · B: lekent arpeggio som veksler med melodiens svar ·
  //   A': melodien med terssstemme over · C: motstemmen tar hooken, melodien kommer tilbake, liten «slide whistle» til slutt.
  // Komp (offbeat-stikk), sprettende bass (grunntone–kvint–oktav, staccato), klapp/knips på 2 og 4, rist og små fills
  // spilles gjennom ÉN stemme per takt (én oscillator per akkordtone, ett filter, én gain med mange anslag), så det
  // koster få noder per sekund. Planlegges litt fram i tid med en tidtaker (sømløs løkke).
  // Kjede: stemmer -> stemningsgain (kryssfading) -> duck (under lydeffekter) -> klimaks (store øyeblikk / Festparade /
  // meny) -> musikkvolum -> master (demping virker).
  //  music.set(moodId) · music.enable(bool) · music.enabled() · music.mood() · music.duck(level, ms) · music.moods
  //  music.render(sec) – testhjelp: planlegg sec sekunder fram (OfflineAudioContext)
  const MUSIC_VOL = 0.34;           // pass 8: +3 dB (feiringene lå 14–19 LU over musikken)
  const musMute = new Set(opts.musicMute || []);     // testhjelp: stum enkeltdeler ('bass', 'comp', 'arp', 'lead', 'perc')
  const MAJ = [0, 2, 4, 5, 7, 9, 11];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const degSemi = d => { const o = Math.floor(d / 7); return MAJ[((d % 7) + 7) % 7] + 12 * o; };
  // noter: (posisjon i åttendedeler, lengde, skalatrinn fra grunntonen; 7 = oktaven over)
  const N_ = (...a) => { const r = []; for (let i = 0; i + 2 < a.length; i += 3) r.push({ s: a[i], len: a[i + 1], d: a[i + 2] }); return r; };
  // stemninger: bpm, grunntone (midi), mel (oktavflytt for melodien), akkordrekke (trinn per takt, 8 takter), swing,
  //  lead/ctr (melodi/motstemme), comp + compPat (X sterkt stikk, x svakt), bass-mønstre (r grunntone · f kvint · o oktav ·
  //  3 ters · a opptakt mot neste akkord · w gående), trommer: kick (k), clap (c; snap: knips), shaker (s/S), jingle (j/J),
  //  arp (motstemmens mønster i B: sifre = akkordtone 0..4), hook: c1/c2 (rop), resp (svar), b1/b2 (midtparti), cad (slutt)
  const MOODS = {
    home: { bpm: 120, root: 65, mel: 12, prog: [0, 4, 5, 3, 0, 4, 3, 4], swing: .1, lead: 'marimba', ctr: 'glock', comp: 'uke',
      compPat: '..X.x.X.', bass: ['r.o.f.o.', 'r.o.f.oa'], kick: 'k...k...', clap: '..c...c.', shaker: '.s.s.s.S', arp: '0.12.3.2',
      hook: { c1: N_(0, 1, 4, 1, 1, 4, 2, 1, 7, 3, 2, 4, 6, 1, 5, 7, 1, 4), c2: N_(0, 2, 6, 2, 1, 4, 3, 1, 6, 4, 4, 8),
        resp: N_(0, 1, 7, 1, 1, 6, 2, 1, 5, 3, 1, 4, 4, 3, 5), b1: N_(0, 1, 2, 1, 1, 4, 2, 1, 7, 4, 1, 9, 5, 1, 7, 6, 2, 4),
        b2: N_(0, 1, 8, 1, 1, 7, 2, 2, 6, 4, 1, 4, 5, 1, 6, 6, 2, 8), cad: N_(0, 1, 6, 1, 1, 7, 2, 1, 8, 3, 1, 6, 4, 4, 4) },
      hook2: { c1: N_(0, 3, 2, 3, 1, 3, 4, 2, 4, 6, 2, 2), c2: N_(0, 2, 1, 2, 2, 3, 4, 4, 5), resp: N_(0, 1, 4, 1, 1, 3, 2, 1, 2, 3, 1, 1, 4, 4, 0), b1: N_(0, 1, 5, 1, 1, 6, 2, 2, 7, 4, 2, 6, 6, 2, 5), cad: N_(0, 2, 4, 2, 2, 2, 4, 4, 0) } },
    town: { bpm: 128, root: 60, mel: 12, prog: [0, 3, 4, 0, 5, 3, 1, 4], swing: .16, lead: 'whistle', ctr: 'marimba', comp: 'uke',
      compPat: '.x.X.x.X', bass: ['r.o.r.f.', 'r.o.r.fa'], kick: 'k...k...', clap: '..c...c.', shaker: '.s.s.s.s', arp: '01.23.2.',
      hook: { c1: N_(0, 1, 0, 1, 1, 2, 2, 1, 4, 3, 2, 7, 6, 1, 4, 7, 1, 5), c2: N_(0, 2, 5, 2, 1, 3, 3, 1, 5, 4, 4, 7),
        resp: N_(0, 1, 4, 1, 1, 2, 2, 2, 0, 4, 1, 2, 5, 3, 4), b1: N_(0, 2, 5, 2, 1, 7, 3, 2, 9, 5, 1, 7, 6, 2, 5),
        b2: N_(0, 1, 7, 1, 1, 5, 2, 1, 3, 3, 1, 5, 4, 1, 7, 5, 1, 8, 6, 2, 9), cad: N_(0, 1, 8, 1, 1, 7, 2, 2, 6, 4, 4, 4) },
      hook2: { c1: N_(0, 2, 4, 2, 1, 5, 3, 1, 4, 4, 2, 2, 6, 2, 0), c2: N_(0, 1, 1, 1, 1, 2, 2, 2, 3, 4, 4, 1), resp: N_(0, 3, 5, 3, 1, 4, 4, 2, 3, 6, 2, 2), b1: N_(0, 1, 7, 1, 1, 6, 2, 1, 5, 3, 1, 4, 4, 4, 5), cad: N_(0, 1, 2, 1, 1, 1, 2, 2, 6, 4, 4, 0) } },
    meadow: { bpm: 132, root: 67, mel: 12, prog: [0, 3, 0, 4, 5, 3, 1, 4], swing: .06, lead: 'glock', ctr: 'marimba', comp: 'pluck',
      compPat: '.x.X.x.X', bass: ['r.f.r.f.', 'r.f.o.fa'], kick: 'k...k...', clap: '..c...c.', shaker: '.sSs.sSs', arp: '0123.21.',
      hook: { c1: N_(0, 1, 7, 1, 1, 4, 2, 1, 2, 3, 1, 4, 4, 1, 7, 5, 1, 9, 6, 2, 7), c2: N_(0, 1, 7, 1, 1, 5, 2, 1, 3, 3, 3, 5, 6, 2, 7),
        resp: N_(0, 2, 6, 2, 1, 8, 3, 1, 6, 4, 4, 4), b1: N_(0, 1, 9, 1, 1, 8, 2, 1, 7, 3, 1, 5, 4, 2, 2, 6, 2, 5),
        b2: N_(0, 1, 3, 1, 1, 5, 2, 1, 7, 3, 2, 8, 5, 1, 7, 6, 2, 5), cad: N_(0, 1, 4, 1, 1, 6, 2, 1, 8, 3, 1, 9, 4, 4, 8) },
      hook2: { c1: N_(0, 2, 2, 2, 2, 4, 4, 1, 5, 5, 1, 4, 6, 2, 2), c2: N_(0, 3, 3, 3, 1, 2, 4, 4, 1), resp: N_(0, 1, 4, 1, 1, 5, 2, 1, 6, 3, 1, 5, 4, 2, 4, 6, 2, 2), b1: N_(0, 2, 5, 2, 2, 7, 4, 3, 6, 7, 1, 5), cad: N_(0, 1, 3, 1, 1, 2, 2, 2, 1, 4, 4, 0) } },
    circus: { bpm: 140, root: 58, mel: 12, prog: [0, 0, 4, 4, 0, 3, 4, 0], swing: 0, lead: 'calliope', ctr: 'kazoo', comp: 'oompah',
      compPat: '..X...X.', bass: ['r...f...', 'r...o.fa'], bassInst: 'tuba', kick: 'k.......', clap: '', shaker: '.s.s.s.s', block: '...t..t.', arp: '0.2.1.3.',
      hook: { c1: N_(0, 1, 4, 1, 1, 7, 2, 1, 6, 3, 1, 7, 4, 1, 4, 5, 1, 2, 6, 2, 0), c2: N_(0, 1, 2, 1, 1, 4, 2, 1, 7, 3, 1, 9, 4, 4, 7),
        resp: N_(0, 1, 8, 1, 1, 6, 2, 1, 4, 3, 1, 6, 4, 4, 8), b1: N_(0, 2, 9, 2, 2, 7, 4, 2, 4, 6, 2, 2),
        b2: N_(0, 1, 3, 1, 1, 5, 2, 1, 7, 3, 1, 10, 4, 4, 9), cad: N_(0, 1, 4, 1, 1, 6, 2, 1, 8, 3, 1, 6, 4, 4, 7) },
      hook2: { c1: N_(0, 1, 0, 1, 1, 2, 2, 1, 4, 3, 1, 2, 4, 2, 7, 6, 2, 4), c2: N_(0, 1, 4, 1, 1, 5, 2, 1, 6, 3, 1, 5, 4, 4, 4), resp: N_(0, 2, 9, 2, 2, 7, 4, 2, 5, 6, 2, 4), b1: N_(0, 1, 2, 1, 1, 3, 2, 1, 4, 3, 1, 5, 4, 4, 7), cad: N_(0, 1, 7, 1, 1, 4, 2, 1, 2, 3, 1, 1, 4, 4, 0) } },
    night: { bpm: 112, root: 62, mel: 12, prog: [0, 5, 3, 4, 0, 5, 1, 4], swing: .12, lead: 'glock', ctr: 'pizz', comp: 'pizz',
      compPat: '.x.X.x.X', bass: ['r.o.f.o.', 'r..of.oa'], kick: 'k.......', clap: '..c...c.', snap: 1, shaker: '.s.s.s.s', arp: '0.12.32.',
      hook: { c1: N_(0, 1, 4, 2, 1, 4, 3, 1, 5, 4, 2, 7, 6, 1, 4, 7, 1, 2), c2: N_(0, 2, 2, 3, 1, 0, 4, 1, 2, 5, 1, 4, 6, 2, 5),
        resp: N_(0, 1, 6, 1, 1, 4, 2, 2, 1, 4, 4, 4), b1: N_(0, 1, 7, 1, 1, 9, 2, 1, 7, 3, 1, 4, 4, 2, 7, 6, 2, 9),
        b2: N_(0, 1, 9, 1, 1, 10, 2, 2, 9, 4, 1, 7, 5, 1, 5, 6, 2, 7), cad: N_(0, 1, 6, 1, 1, 7, 2, 1, 8, 4, 4, 8) },
      hook2: { c1: N_(0, 3, 4, 3, 1, 5, 4, 4, 2), c2: N_(0, 2, 2, 2, 2, 0, 4, 4, 1), resp: N_(0, 1, 3, 1, 1, 4, 2, 2, 5, 4, 4, 4), b1: N_(0, 3, 7, 3, 1, 6, 4, 2, 5, 6, 2, 4), cad: N_(0, 2, 2, 2, 2, 1, 4, 4, 0) } },
    market: { bpm: 136, root: 57, mel: 12, prog: [0, 3, 4, 0, 5, 1, 4, 0], swing: .08, lead: 'steel', ctr: 'marimba', comp: 'reed',
      compPat: '.x.X.x.X', bass: ['r..f..o.', 'r..f..oa'], kick: 'k..k..k.', clap: '..c...c.', shaker: 'sSs.sSs.', block: '.......t', arp: '01.2.32.',
      hook: { c1: N_(0, 2, 2, 3, 2, 4, 6, 1, 5, 7, 1, 7), c2: N_(0, 2, 9, 3, 2, 7, 6, 2, 5),
        resp: N_(0, 1, 7, 1, 1, 4, 2, 1, 2, 3, 2, 4, 5, 3, 7), b1: N_(0, 1, 5, 1, 1, 7, 2, 1, 9, 3, 2, 7, 6, 1, 9, 7, 1, 10),
        b2: N_(0, 2, 8, 3, 2, 5, 6, 2, 3), cad: N_(0, 1, 4, 1, 1, 2, 3, 1, 4, 4, 4, 7) },
      hook2: { c1: N_(0, 1, 4, 1, 2, 5, 3, 1, 4, 4, 1, 2, 5, 3, 0), c2: N_(0, 1, 2, 1, 2, 4, 3, 1, 5, 4, 4, 4), resp: N_(0, 2, 7, 3, 2, 5, 6, 2, 4), b1: N_(0, 1, 9, 1, 1, 7, 2, 1, 5, 3, 2, 7, 5, 3, 4), cad: N_(0, 1, 2, 1, 2, 1, 3, 1, 2, 4, 4, 0) } },
    stroll: { bpm: 118, root: 63, mel: 12, prog: [0, 5, 1, 4, 0, 5, 1, 4], six: 1, swing: .33, lead: 'whistle', ctr: 'marimba', comp: 'uke',
      compPat: '..X...Xx', bass: ['w.w.w.w.'], kick: 'k...k...', clap: '..c...c.', snap: 1, shaker: '.s.s.s.s', arp: '0.1.2.3.',
      hook: { c1: N_(0, 1, 2, 1, 1, 4, 2, 2, 5, 4, 1, 4, 5, 3, 2), c2: N_(0, 1, 0, 1, 1, 2, 2, 2, 0, 4, 4, 5),
        resp: N_(0, 2, 8, 2, 1, 6, 3, 1, 5, 4, 4, 4), b1: N_(0, 1, 7, 1, 2, 9, 3, 1, 7, 4, 1, 4, 5, 3, 7),
        b2: N_(0, 1, 7, 1, 1, 5, 2, 2, 2, 4, 2, 0, 6, 2, 2), cad: N_(0, 1, 1, 1, 1, 2, 2, 1, 3, 3, 1, 6, 4, 4, 4) },
      hook2: { c1: N_(0, 2, 4, 2, 1, 5, 3, 1, 6, 4, 4, 7), c2: N_(0, 2, 7, 2, 2, 5, 4, 4, 4), resp: N_(0, 1, 2, 1, 1, 3, 2, 1, 4, 3, 1, 5, 4, 4, 4), b1: N_(0, 2, 9, 2, 2, 7, 4, 2, 5, 6, 2, 2), cad: N_(0, 1, 4, 1, 1, 2, 2, 2, 1, 4, 4, 0) } },
    // pass 7: kapittel 2 får sin egen stemning (L1–9 var én 58 s løkke): lun hage, fløyte over marimba, pluck-komp
    garden: { bpm: 126, root: 62, mel: 12, prog: [3, 4, 0, 5, 3, 4, 1, 4], swing: .14, lead: 'flute', ctr: 'marimba', comp: 'pluck',
      compPat: '.x.X.x.X', bass: ['r.3.f.o.', 'r.3.f.oa'], kick: 'k...k.k.', clap: '..c...c.', shaker: '.s.s.sSs', block: '.t.....t', arp: '01.2.32.',
      hook: { c1: N_(0, 1, 4, 1, 1, 5, 2, 2, 7, 4, 1, 5, 5, 1, 4, 6, 2, 2), c2: N_(0, 2, 3, 2, 1, 4, 3, 1, 5, 4, 4, 4),
        resp: N_(0, 1, 7, 1, 1, 6, 2, 1, 5, 3, 1, 4, 4, 4, 2), b1: N_(0, 1, 5, 1, 1, 7, 2, 2, 9, 4, 2, 7, 6, 2, 5),
        b2: N_(0, 1, 4, 1, 1, 5, 2, 1, 6, 3, 1, 7, 4, 4, 4), cad: N_(0, 1, 2, 1, 1, 3, 2, 2, 4, 4, 4, 0) },
      hook2: { c1: N_(0, 3, 2, 3, 1, 1, 4, 2, 0, 6, 2, 2), c2: N_(0, 1, 4, 1, 1, 3, 2, 1, 2, 3, 1, 3, 4, 4, 4), resp: N_(0, 2, 5, 2, 2, 4, 4, 4, 2),
        b1: N_(0, 1, 7, 1, 1, 8, 2, 1, 7, 3, 1, 5, 4, 4, 4), cad: N_(0, 2, 4, 2, 2, 3, 4, 4, 1) } },
    snow: { bpm: 124, root: 64, mel: 12, prog: [0, 4, 5, 3, 0, 3, 4, 0], swing: .1, lead: 'glock', ctr: 'marimba', comp: 'pizz',
      compPat: '.x.X.x.X', bass: ['r.o.f.o.', 'r.o.f.oa'], kick: 'k...k...', clap: '..c...c.', jingle: 'JjJjJjJj', arp: '0.12.3.1',
      hook: { c1: N_(0, 1, 2, 1, 1, 4, 2, 1, 7, 3, 1, 4, 4, 2, 9, 6, 2, 7), c2: N_(0, 1, 8, 1, 1, 6, 2, 2, 4, 4, 2, 6, 6, 2, 8),
        resp: N_(0, 1, 7, 1, 1, 8, 2, 2, 7, 4, 4, 5), b1: N_(0, 1, 7, 1, 1, 7, 2, 1, 9, 3, 1, 7, 4, 1, 4, 5, 1, 2, 6, 2, 4),
        b2: N_(0, 1, 5, 1, 1, 5, 2, 1, 7, 3, 1, 5, 4, 1, 3, 5, 1, 5, 6, 2, 7), cad: N_(0, 1, 4, 1, 1, 2, 2, 2, 1, 4, 4, 0) },
      hook2: { c1: N_(0, 2, 4, 2, 2, 5, 4, 2, 6, 6, 2, 7), c2: N_(0, 2, 8, 2, 2, 7, 4, 4, 4), resp: N_(0, 1, 5, 1, 1, 4, 2, 1, 3, 3, 1, 2, 4, 4, 4), b1: N_(0, 1, 7, 1, 1, 5, 2, 2, 4, 4, 2, 2, 6, 2, 4), cad: N_(0, 1, 2, 1, 1, 4, 2, 2, 1, 4, 4, 0) } },
  };
  // pass 7: nivå per stemning (dB) – etter lav-hylla og kortere klokker målt til ≈ −26.5 LUFS integrert for alle
  const MOOD_DB = { home: 2.9, town: 1.1, meadow: 2.8, garden: 0.5, circus: 1.6, night: 4.6, market: 2.8, stroll: 0.9, snow: 3.7 };
  const moodLvl = id => Math.pow(10, (MOOD_DB[id] || 0) / 20);
  const pcOf = d => ((d % 7) + 7) % 7;
  const chordPcs = ch => [pcOf(ch), pcOf(ch + 2), pcOf(ch + 4)];
  // sterke slag (1 og 3) og lange toner legges på nærmeste akkordtone – melodien passer alltid til akkorden
  function fitNotes(notes, ch) {
    const pcs = chordPcs(ch);
    return notes.map(n => {
      const d = Math.max(-2, Math.min(11, n.d));
      if ((n.s % 4 !== 0 && n.len < 3) || pcs.includes(pcOf(d))) return { ...n, d };
      for (const dd of [1, -1, 2, -2]) if (pcs.includes(pcOf(d + dd))) return { ...n, d: d + dd };
      return { ...n, d };
    });
  }
  // sekvens: samme motiv flyttet til en annen akkord (holder seg i samme leie)
  function seqNotes(notes, from, to) {
    let k = pcOf(to - from); if (k > 3) k -= 7;
    const mean = notes.reduce((a, n) => a + n.d, 0) / Math.max(1, notes.length);
    if (mean + k < 2) k += 7; else if (mean + k > 9) k -= 7;
    return fitNotes(notes.map(n => ({ ...n, d: n.d + k })), to);
  }
  const songCache = new Map();
  // melodi (8 takter): rop (1–2), rop flyttet + svar (3–4), midtparti med sprang opp (5–6), ropet igjen + kadens (7–8)
  // pass 7: to melodier per stemning. Låt 1 (A og A'): ropet i takt 1 og 3, men takt 7 tar nå rop 2 (c2) i sekvens i
  // stedet for rop 1 – før hørtes samme ett-takts-motiv 9 ganger per løkke, nå 4. Låt 2 (B og C) er en egen melodi
  // (hook2: eget rop, svar, midtparti og kadens) – lengre toner, lavere leie – så løkka har to melodier.
  function song(id) {
    if (songCache.has(id)) return songCache.get(id);
    const M = MOODS[id], H = M.hook, P = M.prog, H2 = M.hook2 || M.hook;
    const bars = [fitNotes(H.c1, P[0]), fitNotes(H.c2, P[1]), seqNotes(H.c1, P[0], P[2]), fitNotes(H.resp, P[3]),
      fitNotes(H.b1, P[4]), fitNotes(H.b2, P[5]), seqNotes(H.c2, P[1], P[6]), fitNotes(H.cad, P[7])];
    const bars2 = [fitNotes(H2.c1, P[0]), fitNotes(H2.c2, P[1]), seqNotes(H2.c1, P[0], P[2]), fitNotes(H2.resp, P[3]),
      fitNotes(H2.b1 || H.b1, P[4]), seqNotes(H2.b1 || H.b1, P[4], P[5]), fitNotes(H2.c2, P[6]), fitNotes(H2.cad || H.cad, P[7])];
    const S = { bars, bars2 };
    songCache.set(id, S);
    return S;
  }

  // ---- instrumenter (én tone) ----
  // tone: oscillator + perkussiv konvolutt (2 noder)
  function tone(type, f, t, peak, dec, out, att = 0.002) {
    const o = osc(type, f, t, t + att + dec + 0.05), g = gainNode(0); env(g.gain, t, peak, att, dec); o.connect(g); g.connect(out); return o;
  }
  function inst(name, t, m, dur, vel, out) {
    const f = mtof(m);
    switch (name) {
      case 'marimba': {            // varm treklang: grunntone + kort, lys «tre»-overtone
        tone('sine', f, t, vel, 0.32, out); tone('sine', f * 3.93, t, vel * 0.28, 0.05, out, 0.001);
        return;
      }
      case 'glock': {              // klokkespill: klar tone + inharmonisk glitter
        // pass 7: kortere klang (0.8 -> 0.45 s; fire toner rant inn i hverandre) og svakere 2.76×-glitter over ~1.3 kHz,
        // så den høye klokka ikke skjærer på telefonhøyttalere
        const hi = f > 1300;
        tone('sine', f, t, vel * (hi ? 0.85 : 1), hi ? 0.38 : 0.45, out, 0.001); tone('sine', f * 2.76, t, vel * (hi ? 0.12 : 0.2), 0.1, out, 0.001);
        return;
      }
      case 'steel': {              // steelpan: grunntone + sterk oktav, litt «bøy» inn i tonen
        const o = tone('sine', f, t, vel, 0.42, out); o.frequency.setValueAtTime(f * 0.985, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
        tone('sine', f * 2, t, vel * 0.45, 0.22, out);
        return;
      }
      case 'calliope': {           // dampkalliope: trekant + oktav, kort og blåsende
        const end = t + dur + 0.12, g = gainNode(0);
        const o1 = osc('triangle', f, t, end), o2 = osc('sine', f * 2, t, end);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.02);
        g.gain.setTargetAtTime(vel * 0.6, t + 0.03, 0.08); g.gain.setTargetAtTime(0.0001, t + Math.max(0.05, dur - 0.03), 0.04); g.gain.setValueAtTime(0, end);
        const g2 = gainNode(0.45); o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(out);
        return;
      }
      case 'kazoo': {              // kazoo: summende sagtann gjennom et smalt «munn»-filter, med vibrato (morsom motstemme)
        const end = t + dur + 0.1, bp = filter('bandpass', 1150, 1.4), g = gainNode(0);
        const o = osc('sawtooth', f, t, end); o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
        const l = osc('sine', 6.5, t, end), lg = gainNode(f * 0.012); l.connect(lg); lg.connect(o.frequency);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.025);
        g.gain.setValueAtTime(vel, t + Math.max(0.04, dur - 0.04)); g.gain.setTargetAtTime(0.0001, t + Math.max(0.04, dur - 0.04), 0.04); g.gain.setValueAtTime(0, end);
        o.connect(bp); bp.connect(g); g.connect(out);
        return;
      }
      case 'mallet': case 'vibes': {
        const d = name === 'vibes' ? 1.1 : 0.7, end = t + d + 0.1;
        const o = osc('sine', f, t, end), g = gainNode(0); env(g.gain, t, vel, 0.003, d);
        const o2 = osc('sine', f * 4, t, t + 0.2), g2 = gainNode(0); env(g2.gain, t, vel * 0.22, 0.002, 0.12);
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
        const end = t + dur + 0.2, wh = name === 'whistle';
        const o = osc(wh ? 'sine' : 'triangle', f, t, end);
        if (wh) { o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.04); }
        const l = osc('sine', wh ? 6 : 5.4, t, end), lg = gainNode(0); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * (wh ? 0.01 : 0.008), t + Math.min(0.25, dur));
        l.connect(lg); lg.connect(o.frequency);
        const g = gainNode(0);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.03);
        g.gain.setTargetAtTime(vel * 0.75, t + 0.03, 0.12);
        g.gain.setValueAtTime(vel * 0.75, t + Math.max(0.05, dur - 0.04)); g.gain.setTargetAtTime(0.0001, t + Math.max(0.05, dur - 0.04), 0.045);
        g.gain.setValueAtTime(0, end);
        if (wh) o.connect(g); else { const lp = filter('lowpass', 2400, 0.5); o.connect(lp); lp.connect(g); }
        g.connect(out);
        return;
      }
      case 'pizz': {
        const end = t + 0.32;
        const o = osc('sawtooth', f, t, end), lp = filter('lowpass', 3400, 1.2);
        lp.frequency.setValueAtTime(3400, t); lp.frequency.setTargetAtTime(650, t + 0.004, 0.05);
        const g = gainNode(0); env(g.gain, t, vel * 0.8, 0.002, 0.2);
        o.connect(lp); lp.connect(g); g.connect(out);
        return;
      }
      case 'block': {              // treblokk (fills)
        const o = osc('triangle', f, t, t + 0.09); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.05);
        const g = gainNode(0); env(g.gain, t, vel, 0.001, 0.05); o.connect(g); g.connect(out);
        return;
      }
    }
  }
  // brukes av bursdagssangen (myk akkord)
  function instChord(name, t, ms, dur, vel, out) {
    const end = t + dur + 0.9, lp = filter('lowpass', 1800, 0.5), g = gainNode(0);
    ms.forEach((m, k) => { const o = osc('triangle', mtof(m), t, end); o.detune.value = k % 2 ? 6 : -6; o.connect(lp); });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 1.4, t + 0.25);
    g.gain.setValueAtTime(vel * 1.4, t + dur); g.gain.linearRampToValueAtTime(0, end - 0.02);
    lp.connect(g); g.connect(out);
  }

  // ---- taktstemmer: én stemme per takt med mange anslag (billig) ----
  // anslag på en gain: myk, klikkfri (setTarget-kjede) – [tid, styrke]
  function hitsOn(param, list, peak, att, dec) {
    param.setValueAtTime(0, list.length ? list[0][0] - 0.01 : 0);
    for (const [th, v] of list) { param.setTargetAtTime(peak * v, th, att / 3); param.setTargetAtTime(0, th + att, dec / 4); }
  }
  const patHits = (pat, times, map) => { const L = []; for (let i = 0; i < 8; i++) { const v = map[pat[i]]; if (v) L.push([times[i], v, i]); } return L; };
  // akkordstikk (ukulele / pluck / pizz / trekkspill / oom-pa)
  function barComp(M, kind, times, ms, pat, out, end, soft) {
    const L = patHits(pat, times, { X: 1, x: 0.62 }); if (!L.length) return;
    const cfg = { uke: ['square', 3400, 900, 0.085, 0.16], pluck: ['triangle', 4500, 1400, 0.16, 0.2], pizz: ['sawtooth', 3400, 900, 0.13, 0.15],
      reed: ['sawtooth', 2800, 1700, 0.16, 0.12], oompah: ['square', 2600, 1000, 0.1, 0.16] }[kind] || ['triangle', 3000, 900, 0.1, 0.18];
    const [type, hi, lo, vel, dec] = cfg;
    const lp = filter('lowpass', lo, 0.9), g = gainNode(0);
    ms.forEach((m, k) => { const o = osc(type, mtof(m), times[0], end); o.detune.value = (k - 1) * 4; o.connect(lp); });
    for (const [th] of L) { lp.frequency.setTargetAtTime(hi, th, 0.002); lp.frequency.setTargetAtTime(lo, th + 0.01, dec * 0.5); }
    hitsOn(g.gain, L, vel * (soft ? 0.6 : 1), 0.006, dec);
    lp.connect(g); g.connect(out);
  }
  // sprettende bass: firkant gjennom et «plukk»-filter (hørbar også på telefonhøyttalere), staccato
  function barBass(M, times, notes, out, end) {
    if (!notes.length) return;
    const tuba = M.bassInst === 'tuba';
    // pass 7: sagtann (har 2. harmoniske – grunntonen under 150 Hz forsvinner på telefoner, oktaven over blir hørt)
    const o = osc('sawtooth', mtof(notes[0][1]), times[0], end), lp = filter('lowpass', 300, tuba ? 0.7 : 1.6), g = gainNode(0);
    for (const [th, m] of notes) {
      const f = mtof(m);
      o.frequency.setValueAtTime(f * (tuba ? 0.97 : 1.015), th); o.frequency.exponentialRampToValueAtTime(f, th + 0.03);
      lp.frequency.setTargetAtTime(tuba ? 700 : 1100, th, 0.004); lp.frequency.setTargetAtTime(tuba ? 380 : 260, th + 0.02, 0.06);
    }
    hitsOn(g.gain, notes.map(([th]) => [th, 1]), tuba ? 0.17 : 0.14, tuba ? 0.02 : 0.006, tuba ? 0.3 : 0.2);
    o.connect(lp); lp.connect(g); g.connect(out);
  }
  function barKick(times, pat, out, end) {
    const L = patHits(pat, times, { k: 1 }); if (!L.length) return;
    const o = osc('sine', 110, times[0], end), g = gainNode(0);
    for (const [th] of L) { o.frequency.setValueAtTime(150, th); o.frequency.exponentialRampToValueAtTime(52, th + 0.09); }
    hitsOn(g.gain, L, 0.2, 0.003, 0.12);
    o.connect(g); g.connect(out);
    // pass 7: et kort «tukk» i 1–2 kHz på hvert slag, så grooven overlever en telefonhøyttaler (rolloff under ~300 Hz)
    const n = noise(times[0], end, 0.7), bp = filter('bandpass', 1500, 1.1), cg = gainNode(0);
    hitsOn(cg.gain, L, 0.13, 0.001, 0.02);
    n.connect(bp); bp.connect(cg); cg.connect(out);
  }
  // klapp (tre mikroutbrudd) eller knips; rist (shaker); bjelleklang (slede)
  function barNoise(kind, times, pat, out, end, opt = {}) {
    const L = patHits(pat, times, kind === 'clap' ? { c: 1, C: 1.3 } : kind === 'jingle' ? { j: 0.55, J: 1 } : { s: 0.6, S: 1 }); if (!L.length) return;
    const n = noise(times[0], end, kind === 'jingle' ? 1.3 : 1);
    const f = kind === 'clap' ? filter('bandpass', opt.snap ? 2700 : 1250, opt.snap ? 3 : 1.3)
      : kind === 'jingle' ? filter('bandpass', 7600, 2.5) : filter('highpass', 6800, 0.7);
    const g = gainNode(0), G = g.gain;
    G.setValueAtTime(0, times[0] - 0.01);
    for (const [th, v] of L) {
      if (kind === 'clap') {
        const pk = (opt.snap ? 0.42 : 0.3) * v;
        if (!opt.snap) for (const o of [0, 0.006, 0.013]) { G.setTargetAtTime(pk * 0.8, th + o, 0.0006); G.setTargetAtTime(0.0001, th + o + 0.002, 0.0018); }
        G.setTargetAtTime(pk, th + (opt.snap ? 0 : 0.02), 0.0008); G.setTargetAtTime(0, th + (opt.snap ? 0.003 : 0.023), opt.snap ? 0.012 : 0.03);
      } else if (kind === 'jingle') {
        for (const o of [0, 0.022, 0.05]) { G.setTargetAtTime(0.16 * v * (1 - o * 6), th + o, 0.001); G.setTargetAtTime(0, th + o + 0.004, 0.018); }
      } else { G.setTargetAtTime(0.085 * v, th, 0.004); G.setTargetAtTime(0, th + 0.012, 0.012); }
    }
    n.connect(f); f.connect(g); g.connect(out);
  }
  // pass 7: bassens opptakt mot neste akkord. Før: en halvtone fra neste grunntone, ofte OVENFRA, og på åttendedel 7
  // akkurat når kompet stakk – 16 sure halvtonekollisjoner per løkke (32 i «stroll»). Nå: diatonisk trinn under neste
  // grunntone (inn i I er det ledetonen), eller trinnet over hvis bare det er en akkordtone i takten som spiller.
  // Er ingen av dem akkordtone, beholdes trinnet under og kompet tier på den åttendedelen (clash = true).
  function chordSemis(M, ch) { return [ch, ch + 2, ch + 4].concat(M.six ? [ch + 5] : []).map(d => ((degSemi(d) % 12) + 12) % 12); }
  function approachNote(M, ch, nx) {
    const pcs = chordSemis(M, ch), pc = x => ((x % 12) + 12) % 12;
    const below = degSemi(nx - 1), above = degSemi(nx + 1);
    if (pcs.includes(pc(below))) return { s: below, clash: false };
    if (pcs.includes(pc(above))) return { s: above, clash: false };
    return { s: below, clash: true };
  }
  // bassnotene i takten: [[k (åttendedel), halvtone fra bassens grunntone]], + hvilke åttendedeler kompet skal tie på
  function barBassNotes(M, bar) {
    const b = bar % 8, ch = M.prog[b], nx = M.prog[(b + 1) % 8];
    const pat = M.bass[(bar >> 1) % M.bass.length], notes = [], quiet = new Set();
    for (let k = 0; k < 8; k++) {
      const c = pat[k]; if (!c || c === '.') continue;
      let s;
      if (c === 'r') s = degSemi(ch); else if (c === 'f') s = degSemi(ch + 4); else if (c === 'o') s = degSemi(ch) + 12;
      else if (c === '3') s = degSemi(ch + 2);
      else if (c === 'a' || (c === 'w' && k === 6)) { const a = approachNote(M, ch, nx); s = a.s; if (a.clash) quiet.add(k); }
      else if (c === 'w') s = degSemi([ch, ch + 2, ch + 4][(k >> 1) % 3]);
      if (s == null) continue;
      while (s >= 12 + (c === 'o' ? 12 : 0)) s -= 12;
      while (s < -2) s += 12;
      notes.push([k, s]);
    }
    return { notes, quiet };
  }
  // kompmønsteret i takten (C-delens første halvdel: bare de sterke stikkene; myk i B)
  function barCompPat(M, bar, quiet) {
    const cyc = Math.floor(bar / 8) % 4, b = bar % 8;
    let pat = M.comp === 'oompah' ? M.compPat : cyc === 3 && b < 4 ? M.compPat.replace(/x/g, '.') : M.compPat;
    if (quiet && quiet.size) pat = pat.split('').map((c, k) => (quiet.has(k) ? '.' : c)).join('');
    return pat;
  }
  // én åttendedel i stemningen M (global takt bar, åttendedel i), planlagt ved t
  const altCache = new Map();
  function altMood(id) {
    if (!altCache.has(id)) {
      const M = MOODS[id];
      // kazooen er morsom som motstemme, men sliter ut øret som lead i en hel løkke – sirkuset får plystring i stedet
      altCache.set(id, { ...M, lead: M.ctr === 'kazoo' ? 'whistle' : M.ctr, ctr: M.lead });
    }
    return altCache.get(id);
  }
  // pass 8: når musikkpaviljongen er bygd, får byens låt en myk tuba (grunntone på 1, kvint på 3, liten opptakt hver 4. takt)
  function barTuba(M, bar, times, out, spb) {
    const ch = M.prog[bar % 8], R = 48 + ((M.root - 48) % 12 + 12) % 12;
    const fit = s => { while (s > 7) s -= 12; while (s < -5) s += 12; return s; };
    const notes = [[0, fit(degSemi(ch)), 1.7], [4, fit(degSemi(ch + 4)), 1.5]];
    if (bar % 4 === 3) notes.push([6, fit(degSemi(ch + 2)), .8], [7, fit(degSemi(ch + 1)), .7]);
    for (const [k, s, len] of notes) {
      const th = times[k], f = mtof(R + s), end = th + spb * len + 0.16;
      const o = osc('sawtooth', f, th, end), lp = filter('lowpass', 420, 0.8), g = gainNode(0);
      o.frequency.setValueAtTime(f * 0.965, th); o.frequency.exponentialRampToValueAtTime(f, th + 0.05);
      lp.frequency.setTargetAtTime(760, th, 0.02); lp.frequency.setTargetAtTime(420, th + 0.07, 0.08);
      g.gain.setValueAtTime(0, th); g.gain.linearRampToValueAtTime(0.085, th + 0.03);
      g.gain.setTargetAtTime(0, th + spb * len * 0.8, 0.035); g.gain.setValueAtTime(0, end);
      o.connect(lp); lp.connect(g); g.connect(out);
    }
  }
  const bandOn = () => { try { return typeof opts.band === 'function' ? !!opts.band() : !!opts.band; } catch (e) { return false; } };
  function musicStep(id, bar, i, t, out) {
    // pass 8: annenhver løkke bytter lead og motstemme instrument, og B-delen er uten klapp – samme låt, nytt lys
    const alt = Math.floor(bar / 32) % 2 === 1, M = alt ? altMood(id) : MOODS[id], spb = 60 / M.bpm / 2;
    const cyc = Math.floor(bar / 8) % 4, b = bar % 8, ch = M.prog[b];
    const R = M.root, mel = R + (M.mel || 0);
    // ---- taktstemmene (komp, bass, trommer) legges ut ved taktens start ----
    if (i === 0) {
      const sw = spb * (M.swing || 0);
      const times = Array.from({ length: 8 }, (_, k) => t + k * spb + (k % 2 ? sw : 0));
      const end = t + 8 * spb + 0.5;
      // akkord i midtleie (nærmeste omvending), 6-er-farge i «stroll»
      const degs = [ch, ch + 2, ch + 4].concat(M.six ? [ch + 5] : []);
      const lo = R - 7;
      const ms = degs.map(d => { const s = degSemi(d); return lo + ((((R + s) - lo) % 12) + 12) % 12; }).sort((a, b2) => a - b2);
      const bn = barBassNotes(M, bar);
      if (!musMute.has('comp')) barComp(M, M.comp, times, ms, barCompPat(M, bar, bn.quiet), out, end, cyc === 1);
      // bass: grunntone/kvint/oktav fra mønsteret; «a» = opptakt mot neste akkord, «w» = gående
      if (!musMute.has('bass')) {
        const bRoot = 36 + ((R - 36) % 12 + 12) % 12;
        barBass(M, times, bn.notes.map(([k, s]) => [times[k], bRoot + s]), out, end);
      }
      if (!musMute.has('perc')) {
        const light = cyc === 3 && b < 4;
        if (M.kick) barKick(times, M.kick, out, end);
        if (M.clap && !(alt && cyc === 1)) barNoise('clap', times, b === 7 && !light ? M.clap.slice(0, 6) + 'cC' : M.clap, out, end, { snap: M.snap });
        if (M.shaker && !light) barNoise('shake', times, M.shaker, out, end);
        if (M.jingle) barNoise('jingle', times, light ? M.jingle.replace(/j/g, '.') : M.jingle, out, end);
        // treblokk: mønster + liten opptakt-fill i siste takt av hver frase
        const bl = M.block || '........';
        for (let k = 0; k < 8; k++) {
          const fill = b === 7 && k >= 5 && cyc !== 1;
          if (bl[k] === 't' || fill) inst('block', times[k], fill ? 84 + (k - 5) * 3 : 80, spb, fill ? 0.09 : 0.06, out);
        }
        if (id === 'town' && bandOn()) barTuba(M, bar, times, out, spb);
        // løkkas siste takt: en liten «slide whistle» opp (tegneseriepreg, én gang per løkke)
        if (bar % 32 === 31) {
          const o = osc('sine', 520, times[4], times[4] + 0.5); o.frequency.exponentialRampToValueAtTime(1560, times[4] + 0.42);
          const g = gainNode(0); g.gain.setValueAtTime(0, times[4]); g.gain.linearRampToValueAtTime(0.05, times[4] + 0.06);
          g.gain.setValueAtTime(0.05, times[4] + 0.34); g.gain.linearRampToValueAtTime(0, times[4] + 0.45); o.connect(g); g.connect(out);
        }
      }
    }
    // ---- melodi og motstemme (per åttendedel, så swing følger planleggeren) ----
    // Form (pass 7): A = låt 1 · B = låt 2 (lead) med lekent arpeggio under i partallstaktene · A' = låt 1 med terssstemme
    // · C = låt 2: motstemmen tar første halvdel, leaden andre halvdel.
    const S = song(id);
    const vLead = { marimba: 0.2, glock: 0.15, whistle: 0.11, steel: 0.17, calliope: 0.11, pizz: 0.3, flute: 0.12, kazoo: 0.12 }[M.lead] ?? 0.14;
    const vCtr = { marimba: 0.15, glock: 0.1, kazoo: 0.13, pizz: 0.36, whistle: 0.085, steel: 0.13, calliope: 0.09, flute: 0.095 }[M.ctr] ?? 0.12;
    const tune = cyc === 1 || cyc === 3 ? S.bars2 : S.bars;
    const leadOn = cyc !== 3 || b >= 4;
    if (leadOn && !musMute.has('lead')) {
      for (const n of tune[b]) {
        if (n.s !== i) continue;
        inst(M.lead, t, mel + degSemi(n.d), spb * n.len * 0.92, vLead * (i % 4 === 0 ? 1 : 0.85) * (cyc === 1 ? 0.92 : 1), out);
        // A': terssstemme over lange toner
        if (cyc === 2 && n.len >= 2 && !musMute.has('arp')) inst(M.ctr, t, mel + degSemi(n.d + 2), spb * n.len * 0.9, vCtr * 0.7, out);
      }
    }
    if (musMute.has('arp')) return;
    // C (første halvdel): motstemmen spiller låt 2
    if (cyc === 3 && b < 4) {
      for (const n of tune[b]) if (n.s === i) inst(M.ctr, t, mel + degSemi(n.d), spb * n.len * 0.9, vCtr, out);
    }
    // B: lekent arpeggio i partallstaktene, svakt under låt 2 (en oktav under når leaden ligger høyt)
    if (cyc === 1 && b % 2 === 0) {
      const a = M.arp[i];
      if (a && a !== '.') { const d = ch + [0, 2, 4, 7, 9][+a]; inst(M.ctr, t, mel - 12 + degSemi(d), spb * 1.5, vCtr * 0.75 * (i % 4 === 0 ? 1 : 0.8), out); }
    }
  }

  const mus = { on: opts.music !== false, want: null, cur: null, out: null, bar: 0, i: 0, next: 0, timer: 0, duck: null, climax: null, vol: null, climaxUntil: 0, base: 1, held: false, holdLevel: 0.45 };
  function musicNodes() {
    if (!ensure()) return false;
    if (!mus.vol) {
      mus.vol = gainNode(MUSIC_VOL); mus.climax = gainNode(1); mus.duck = gainNode(1);
      // pass 7: mindre energi under ~150 Hz (20–27 % av musikken lå der – usynlig på telefonhøyttalere, bare grums ellers)
      const shelf = filter('lowshelf', 140, 1); shelf.gain.value = -6;
      mus.duck.connect(mus.climax); mus.climax.connect(mus.vol); mus.vol.connect(shelf); shelf.connect(nodes.master);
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
      if (mus.i >= 8) { mus.i = 0; mus.bar = (mus.bar + 1) % 64; }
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
      mus.cur = mus.want; mus.bar = (mus.startBar | 0) % 32; mus.i = 0; mus.next = t + (mus.out ? 0.5 : 0.08);
      mus.out = gainNode(0); mus.out.connect(mus.duck);
      mus.out.gain.setValueAtTime(0, t); mus.out.gain.linearRampToValueAtTime(moodLvl(mus.cur), t + (mus.cur ? 1.4 : 0.1));
    } else {
      const g = mus.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(moodLvl(mus.cur), t + 0.6);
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
    // Pass 7 (bugs #5): en berørings-pointerdown er IKKE en brukeraktivering i Chrome (den kommer ved touchend/pointerup),
    // så konteksten lages/vekkes først der. Bare hendelser som faktisk aktiverer siden teller: mus-pointerdown,
    // pointerup (berøring/penn), touchend, click og keydown – eller userActivation.isActive når nettleseren har den.
    const activating = e => {
      if (!e || e.isTrusted === false) return false;
      const ua = typeof navigator !== 'undefined' ? navigator.userActivation : null;
      if (ua && typeof ua.isActive === 'boolean') return ua.isActive;
      if (e.type === 'pointerdown') return e.pointerType === 'mouse';
      if (e.type === 'keydown') return e.key !== 'Escape';
      return true;
    };
    const kickOff = e => {
      if (!activating(e)) return;
      hadGesture = true;
      if (idleSusp) wake();
      if (mus.want && mus.on && !muted) { try { unlock(); } catch (e2) {} setTimeout(musicSync, 30); }
    };
    for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click']) document.addEventListener(ev, kickOff, { capture: true, passive: true });
  }
  const music = {
    moods: Object.keys(MOODS),
    // set(id, {section}): section 0–3 = start i A / B / A' / C (pass 7: en bane kan starte et annet sted i løkka,
    // så åpningsropet ikke er det man hører mest). Gjelder bare når stemningen faktisk byttes.
    set(id, o) { if (id != null && !MOODS[id]) id = 'home'; if (id !== mus.want) mus.startBar = o && Number.isFinite(+o.section) ? ((+o.section | 0) % 4) * 8 : 0; mus.want = id || null; musicSync(); },
    // grunntonen (midi) til stemningen som spiller / er valgt, eller null
    root() { const M = MOODS[mus.cur || mus.want]; return M ? M.root : null; },
    // analyse (test): bass- og kompnoter per takt for en stemning – [{bar, chord, bass:[[k, midi]], comp:{pat, ms}}]
    score(id) {
      const M = MOODS[id]; if (!M) return null;
      const R = M.root, lo = R - 7, out = [];
      for (let bar = 0; bar < 32; bar++) {
        const ch = M.prog[bar % 8], bn = barBassNotes(M, bar);
        const ms = [ch, ch + 2, ch + 4].concat(M.six ? [ch + 5] : []).map(d => lo + ((((R + degSemi(d)) - lo) % 12) + 12) % 12);
        out.push({ bar, chord: ch, bass: bn.notes.map(([k, x]) => [k, 36 + ((R - 36) % 12 + 12) % 12 + x]), comp: { pat: barCompPat(M, bar, bn.quiet), ms }, approach: M.bass[(bar >> 1) % M.bass.length] });
      }
      return out;
    },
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
      if (!mus.out || mus.cur !== mus.want) { mus.cur = mus.want; mus.bar = 0; mus.i = 0; mus.next = ctx.currentTime + 0.02; mus.out = gainNode(moodLvl(mus.cur)); mus.out.connect(mus.duck); }
      const end = ctx.currentTime + sec; let n = 0;
      while (mus.next < end && n++ < 100000) { const M = MOODS[mus.cur], spb = 60 / M.bpm / 2; musicStep(mus.cur, mus.bar, mus.i, mus.next + (mus.i % 2 ? spb * (M.swing || 0) : 0), mus.out); mus.next += spb; mus.i++; if (mus.i >= 8) { mus.i = 0; mus.bar = (mus.bar + 1) % 64; } }
      return 32 * 8 * 60 / MOODS[mus.cur].bpm / 2;   // løkkelengde i sekunder
    },
    loopSec(id) { const M = MOODS[id || mus.want]; return M ? 32 * 4 * 60 / M.bpm : 0; },
  };

  // bursdag: «Happy birthday to you» (folkemelodi), spilt på klokker med en varm akkord under, og en liten jubel
  function birthday() {
    const t = begin('birthday', 1, 1); if (t < 0) return;
    const out = gainNode(0.23); out.connect(nodes.bus);
    // pass 7: i musikkens toneart. Melodien starter på kvinten (sol sol la sol do ti), så R = kvinten (rundt G4);
    // akkordene: I under «happy birth-day», V under «you».
    const b = 0.2, R = keyNear(60) + 7;
    const mel = [[0, 0, .75], [0, .75, .25], [2, 1, 1], [0, 2, 1], [5, 3, 1], [4, 4, 2]];
    for (const [s, at, d] of mel) inst('bell', t + at * b * 2, R + s, d * b * 2, 0.55, out);
    for (const [s, at, d] of mel) inst('flute', t + at * b * 2 + 0.005, R + s - 12, d * b * 2 * 0.9, 0.28, out);
    for (const [ch, at] of [[[5, 9, 12], 0], [[5, 9, 12], 2], [[0, 4, 7], 4]]) instChord('pad', t + at * b * 2, ch.map(x => R - 12 + x), b * 4, 0.05, out);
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
    unlock, hei, babble, hum, yawn, needle, clasp, snap, whoosh, cheer, star, friend, chime, pop, stomp, door, thud, ui, win, lose, setMuted,
    charge, boom, hammer, chest, parade, pause, umbrella, whistle, chalk, home, bank, snow, snowman, birthday, music, goalDone,
    // pass 7: stemmen til en figur (samme figur = samme stemme overalt) og tonearten som spiller nå (0 = C … 11 = B)
    voiceOf(who) { try { const v = voiceOf(who && typeof who === 'object' ? who : null); return { type: v.type, f0: v.f0 }; } catch (e) { return null; } },
    keyPc() { try { return keyPc(); } catch (e) { return 0; } },
    get muted() { return muted; },
    // test/feilsøking: hvilken stemmetype en figur har ('kid', 'deep', 'baby', 'elder' …)
    voiceType(who) { try { return voiceOf(who && typeof who === 'object' ? who : null).type; } catch (e) { return null; } },
    // feilsøking/test: lydkontekstens tilstand ('none' før første handling, ellers running/suspended)
    get ctxState() { return ctx ? ctx.state : 'none'; },
    set muted(b) { setMuted(b); },
  };
  // pakk alle lyder i try/catch – en lydfeil skal aldri stoppe spillet
  for (const k of ['hei', 'babble', 'hum', 'yawn', 'needle', 'clasp', 'snap', 'whoosh', 'cheer', 'star', 'friend', 'chime', 'pop', 'stomp', 'door', 'thud', 'ui', 'win', 'lose', 'charge', 'boom', 'hammer', 'chest', 'parade', 'pause', 'umbrella', 'whistle', 'chalk', 'home', 'bank', 'snow', 'snowman', 'birthday', 'goalDone']) {
    const fn = api[k];
    api[k] = (...a) => { try { fn(...a); } catch (e) { if (opts.debug) throw e; } };
  }
  return api;
}

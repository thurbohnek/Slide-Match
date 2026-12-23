p='/home/user/skyv/game/js/audio.js'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:90]); s=s.replace(a,b)
r("  // pop: liten boble-plopp\n","""  // chime(step): treffet «lyser opp» – 3–5 myke klokketoner opp en pentaton skala i tonearten, ett trinn høyere per kaskade.
  // Svak med vilje (ligger under stemmene): toppen i miksen skal ikke bli høyere enn før (målt, se art/fx/peaks.cjs)
  function chime(step = 1, n = 4) {
    const t = begin('chime', 1, 0.12); if (t < 0) return;
    const P = [0, 2, 4, 7, 9], s0 = Math.max(0, Math.min(7, (step | 0) - 1)), K = keyNear(76), m = Math.max(3, Math.min(5, n | 0));
    const out = gainNode(0.07); out.connect(nodes.bus);
    for (let i = 0; i < m; i++) {
      const d = s0 + i, tt = t + i * 0.035, f = mf(K + P[d % 5] + 12 * Math.floor(d / 5));
      for (const [r, a, dec] of [[1, 1, 0.34], [2.76, 0.16, 0.12]]) {
        const o = osc('sine', f * r, tt, tt + dec + 0.05), g = gainNode(0); env(g.gain, tt, a * (i === m - 1 ? 1 : 0.65), 0.004, dec); o.connect(g); g.connect(out);
      }
    }
  }

  // pop: liten boble-plopp
""")
s=s.replace("cheer, star, friend, pop, stomp, door, thud, ui, win","cheer, star, friend, chime, pop, stomp, door, thud, ui, win",1)
r("'star', 'friend', 'pop',","'star', 'friend', 'chime', 'pop',")
open(p,'w').write(s)

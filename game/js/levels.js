// Skyv og match – banedata og dagens brett.
// Hver bane: { id, chapter, name, intro, N, C, moves, maxLen, rounds, seed, goals, stars:[s1,s2,s3], layout?, doors?, teach? }
// Alle baner er verifisert med motoren av boten i levels.verify.mjs (node game/js/levels.verify.mjs).
// Stjernegrensene gjelder poengsummen når banen er vunnet (spillet slutter når målene er nådd).
// `teach` (valgfri, ekstra) sier hva som er nytt på banen, så baneintroen kan vise det: 'shift' | 'match' | 'long' |
// 'cascade' | 'unused' | 'square' | 'chain' | 'bearer' | 'acrobat' | 'conductor' | 'circus' | 'sleep' | 'stubborn' |
// 'crate' | 'door' | 'mix'.

export const CHAPTERS = [
  { id: 1, name: 'Grunnleggende', intro: 'Skyv rader og kolonner, få tre like på rad.' },
  { id: 2, name: 'Kvadrater og kjeder', intro: 'Firkanter og rekker som holder hender gir ekstra mye.' },
  { id: 3, name: 'Spesialfigurer', intro: 'Store treff blir til figurer med egne krefter.' },
  { id: 4, name: 'Sovende', intro: 'Noen har sovnet. Lag treff ved siden av dem!' },
  { id: 5, name: 'Sta', intro: 'Sta figurer må overtales to ganger.' },
  { id: 6, name: 'Kasser', intro: 'Kasser låser rad og kolonne til de knuses.' },
  { id: 7, name: 'Dører', intro: 'Noen linjer har dører: det som går ut, er borte.' },
  { id: 8, name: 'Alt sammen', intro: 'Den store festen – alt du har lært.' },
];

export const LEVELS = [
  // ------------------------------------------------------------------ 1 Grunnleggende
  {
    id: 1, chapter: 1, name: 'Første skyv', teach: 'shift',
    intro: 'Dra en rad eller kolonne. Tre like på rad blir et treff. Trykk «Ferdig» for å kjøre runden.',
    N: 5, C: 3, moves: 1, maxLen: 2, rounds: 5, seed: 'forste-skyv',
    goals: [{ type: 'score', n: 2000 }], stars: [2000, 2800, 3700],
  },
  {
    id: 2, chapter: 1, name: 'Hent de røde', teach: 'match',
    intro: 'Alle som er med i et treff, blir reddet. Redd de røde!',
    N: 5, C: 3, moves: 2, maxLen: 2, rounds: 5, seed: 'hent-de-rode',
    goals: [{ type: 'rescue', color: 0, n: 30 }], stars: [100, 4400, 6700],
  },
  {
    id: 3, chapter: 1, name: 'Lange rekker', teach: 'long',
    intro: 'Fire eller fem på rad gir mye mer enn tre. Se etter de lange!',
    N: 6, C: 4, moves: 2, maxLen: 2, rounds: 5, seed: 'lange-rekker',
    goals: [{ type: 'score', n: 2200 }], stars: [2200, 2800, 3300],
  },
  {
    id: 4, chapter: 1, name: 'Kombo', teach: 'cascade',
    intro: 'Når nye figurer kommer inn, kan de lage nye treff. Hvert nytt steg teller dobbelt, så tredobbelt …',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'kombo-1',
    goals: [{ type: 'score', n: 3600 }], stars: [3600, 4100, 4800],
  },
  {
    id: 5, chapter: 1, name: 'Spar på skyvene', teach: 'unused',
    intro: 'Ubrukte skyv gir 50 poeng hver. Bruker du alle, og hvert skyv gir et treff, blir runden perfekt: +100!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'spar-skyv',
    goals: [{ type: 'score', n: 4000 }], stars: [4000, 4700, 5600],
  },

  // ------------------------------------------------------------------ 2 Kvadrater og kjeder
  {
    id: 6, chapter: 2, name: 'Firkanten', teach: 'square',
    intro: 'Fire like i en firkant (2×2) er også et treff – og gir bonus.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'firkanten',
    layout: [
      '. . . . . .',
      '. 2 2 . . .',
      '. . 2 . . .',
      '. . . . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'square', n: 5 }], stars: [100, 2700, 3800],
  },
  {
    id: 7, chapter: 2, name: 'Hånd i hånd', teach: 'chain',
    intro: 'To rekker i ulike farger ende mot ende i samme linje holder hender: en kjede! Poengene ganges med antall rekker.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'hand-i-hand',
    layout: [
      '. . . . . .',
      '. . 0 . . .',
      '0 0 . 1 1 .',
      '. . . . . 1',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'chain', n: 3 }], stars: [100, 2800, 4100],
  },
  {
    id: 8, chapter: 2, name: 'Torget', teach: 'square',
    intro: 'Jo større firkant, jo større bonus. En 3×3 er kjempestor!',
    N: 7, C: 4, moves: 3, maxLen: 2, rounds: 7, seed: 'torget',
    goals: [{ type: 'square', n: 10 }, { type: 'score', n: 5000 }], stars: [5000, 6200, 8300],
  },
  {
    id: 9, chapter: 2, name: 'Langdans', teach: 'chain',
    intro: 'Fem farger gjør det vanskeligere. Klarer du mange kjeder?',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'langdans',
    goals: [{ type: 'chain', n: 4 }], stars: [100, 3200, 3900],
  },

  // ------------------------------------------------------------------ 3 Spesialfigurer
  {
    id: 10, chapter: 3, name: 'Bæreren', teach: 'bearer',
    intro: 'Fire på rad blir til Bæreren. Er han med i et nytt treff, bærer han ut hele kolonnen sin!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'baereren',
    layout: [
      '. . . . . .',
      '. . 1 . . .',
      '. . . . . .',
      '. 1 . 1 1 .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'special', n: 8 }], stars: [100, 2400, 3200],
  },
  {
    id: 11, chapter: 3, name: 'Akrobaten', teach: 'acrobat',
    intro: 'En firkant blir til Akrobaten. Er hun med i et treff, tar hun salto bortover og tømmer hele raden.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'akrobaten',
    layout: [
      '. . . . . .',
      '. . . . . .',
      '. . 3A . . .',
      '. . . . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'special', n: 12 }, { type: 'score', n: 4000 }], stars: [4000, 4800, 5700],
  },
  {
    id: 12, chapter: 3, name: 'Dirigenten', teach: 'conductor',
    intro: 'Fem på rad blir til Dirigenten. Er han med i et treff, tar han med seg alle i sin farge! Redd de grønne.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'dirigenten',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . 2D . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'rescue', color: 2, n: 22 }], stars: [100, 3800, 5300],
  },
  {
    id: 13, chapter: 3, name: 'Sirkus!', teach: 'circus',
    intro: 'En 3×3-firkant blir til Sirkus. Er den med i et treff, smeller konfettikanonen og alt rundt den forsvinner.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'sirkus',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . 4C . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'special', n: 12 }, { type: 'score', n: 4400 }], stars: [4400, 4600, 5100],
  },

  // ------------------------------------------------------------------ 4 Sovende
  {
    id: 14, chapter: 4, name: 'Sov søtt', teach: 'sleep',
    intro: 'Sovende figurer kan ikke være med i treff. Lag et treff rett ved siden av, så våkner de!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'sov-sott',
    layout: [
      '. . . . . .',
      '. 1z . . . .',
      '. . . . 2z .',
      '. 3z . . . .',
      '. . . . 0z .',
      '. . . . . .',
    ],
    goals: [{ type: 'wake', n: 4 }, { type: 'score', n: 3200 }], stars: [3200, 3700, 4500],
  },
  {
    id: 15, chapter: 4, name: 'Morgenstund', teach: 'sleep',
    intro: 'Åtte sjusovere langs kanten. Skyv treffene bort til dem.',
    N: 7, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'morgenstund',
    layout: [
      '0z . . 1z . . 2z',
      '. . . . . . .',
      '. . . . . . .',
      '3z . . . . . 1z',
      '. . . . . . .',
      '. . . . . . .',
      '2z . . 0z . . 3z',
    ],
    goals: [{ type: 'wake', n: 8 }, { type: 'score', n: 5800 }], stars: [5800, 6700, 7500],
  },
  {
    id: 16, chapter: 4, name: 'Sovesalen', teach: 'sleep',
    intro: 'Hele sovesalen sover i klynger på fire. Vekk alle seksten, og redd de grønne underveis.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'sovesalen',
    layout: [
      '. . . . . . .',
      '. 0z 1z . 3z 4z .',
      '. 2z 3z . 0z 1z .',
      '. . . . . . .',
      '. 4z 0z . 2z 3z .',
      '. 1z 2z . 4z 0z .',
      '. . . . . . .',
    ],
    goals: [{ type: 'wake', n: 16 }, { type: 'rescue', color: 2, n: 23 }], stars: [100, 3200, 4500],
  },

  // ------------------------------------------------------------------ 5 Sta
  {
    id: 17, chapter: 5, name: 'Sta som et esel', teach: 'stubborn',
    intro: 'Sta figurer blir stående første gang de er med i et treff. Andre gang blir de med! Redd de gule.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'sta-esel',
    layout: [
      '. . . . . .',
      '. . 1s . . .',
      '. . . . 1s .',
      '. 1s . . . .',
      '. . . 1s . .',
      '. . . . . .',
    ],
    goals: [{ type: 'rescue', color: 1, n: 25 }], stars: [100, 4400, 5800],
  },
  {
    id: 18, chapter: 5, name: 'Stabukker', teach: 'stubborn',
    intro: 'En hel gjeng stabukker i midten. Overtal dem, og redd de blå.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'stabukker',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . 3s 0s 3s . .',
      '. . 1s 3s 1s . .',
      '. . 3s 2s 3s . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'rescue', color: 3, n: 27 }, { type: 'score', n: 4300 }], stars: [4300, 4600, 5300],
  },
  {
    id: 19, chapter: 5, name: 'Sta og søvnig', teach: 'stubborn',
    intro: 'Sta vakter passer på de sovende. Kom deg forbi og vekk dem!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'sta-og-sovnig',
    layout: [
      '. . . . . . .',
      '. 0s 1z 2s . . .',
      '. 3s . 4s . . .',
      '. . . . 2s 0z 1s',
      '. . . . . 3s .',
      '. 4s 0z 1s . . .',
      '. . 2s . . . .',
    ],
    goals: [{ type: 'wake', n: 3 }, { type: 'score', n: 4400 }], stars: [4400, 4900, 5400],
  },

  // ------------------------------------------------------------------ 6 Kasser
  {
    id: 20, chapter: 6, name: 'Kassen', teach: 'crate',
    intro: 'En kasse låser både raden og kolonnen sin. Lag et treff rett ved siden av for å knuse den.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'kassen',
    layout: [
      '. . . . . .',
      '. . . . . .',
      '. . 0k . . .',
      '. . . . . .',
      '. . . . 2k .',
      '. . . . . .',
    ],
    goals: [{ type: 'crate', n: 2 }, { type: 'score', n: 3000 }], stars: [3000, 3500, 4100],
  },
  {
    id: 21, chapter: 6, name: 'Lageret', teach: 'crate',
    intro: 'Kassene står i par. Knus dem én etter én – da løsner radene.',
    N: 7, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'lageret',
    layout: [
      '. . . . . . .',
      '. 1k 2k . . . .',
      '. . . . . . .',
      '. . . . . 0k .',
      '. . . . . 3k .',
      '. . . . . . .',
      '. . 2k 1k . . .',
    ],
    goals: [{ type: 'crate', n: 6 }, { type: 'score', n: 6600 }], stars: [6600, 7300, 7900],
  },
  {
    id: 22, chapter: 6, name: 'Pakkeposten', teach: 'crate',
    intro: 'Kasser langs kanten. Spesialfigurer knuser kasser også – lag noen!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'pakkeposten',
    layout: [
      '. . 2k . . . .',
      '. . . . . . 4k',
      '. . . . . . .',
      '0k . . . . . .',
      '. . . . . . 3k',
      '. . . . . . .',
      '. 1k . . . 0k .',
    ],
    goals: [{ type: 'crate', n: 6 }, { type: 'special', n: 13 }], stars: [100, 3700, 5100],
  },
  {
    id: 23, chapter: 6, name: 'Låst inne', teach: 'crate',
    intro: 'Ni kasser låser nesten alt. Start med de få linjene du kan skyve.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'last-inne',
    layout: [
      '. . . . . . .',
      '. 0k . 2k . 1k .',
      '. . . . . . .',
      '. 3k . 4k . 0k .',
      '. . . . . . .',
      '. 2k . 1k . 3k .',
      '. . . . . . .',
    ],
    goals: [{ type: 'crate', n: 9 }, { type: 'score', n: 3400 }], stars: [3400, 3700, 4400],
  },

  // ------------------------------------------------------------------ 7 Dører
  {
    id: 24, chapter: 7, name: 'Dør på gløtt', teach: 'door',
    intro: 'Midtraden har dører. Det som skyves ut, går ut døra – og nye figurer kommer inn på andre siden.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'dor-pa-glott',
    doors: { rows: [2], cols: [] },
    goals: [{ type: 'score', n: 3600 }], stars: [3600, 4200, 5100],
  },
  {
    id: 25, chapter: 7, name: 'Gjennomtrekk', teach: 'door',
    intro: 'Dører på kryss og tvers. Hent nye figurer inn og redd de gule.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'gjennomtrekk',
    doors: { rows: [1, 5], cols: [3] },
    goals: [{ type: 'rescue', color: 1, n: 27 }], stars: [100, 4800, 5700],
  },
  {
    id: 26, chapter: 7, name: 'Svingdører', teach: 'door',
    intro: 'Alle kolonner har dører! Ingenting går rundt – tenk deg om før du skyver.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'svingdorer',
    doors: { rows: [], cols: [0, 1, 2, 3, 4, 5, 6] },
    layout: [
      '. . . . . . .',
      '. 0z . . . 3z .',
      '. . . . . . .',
      '. . . 1z . . .',
      '. . . . . . .',
      '. 2z . . . 4z .',
      '. . . . . . .',
    ],
    goals: [{ type: 'wake', n: 5 }, { type: 'score', n: 3800 }], stars: [3800, 4200, 4500],
  },

  // ------------------------------------------------------------------ 8 Alt sammen
  {
    id: 27, chapter: 8, name: 'Karneval', teach: 'mix',
    intro: 'Sovende, sta og kasser på samme brett. Nå gjelder det!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'karneval',
    layout: [
      '. . . . . . .',
      '. 2z . 0k . 0s .',
      '. . . . . . .',
      '. 3s . 1k . 2z .',
      '. . . . . . .',
      '. 4z . 3k . 1s .',
      '. . . . . . .',
    ],
    goals: [{ type: 'wake', n: 3 }, { type: 'crate', n: 3 }, { type: 'score', n: 3700 }], stars: [3700, 4000, 4400],
  },
  {
    id: 28, chapter: 8, name: 'Stor parade', teach: 'mix',
    intro: 'Et stort brett med dører, kasser og en sovende klynge i midten. Lag kjeder til paraden!',
    N: 8, C: 5, moves: 3, maxLen: 2, rounds: 9, seed: 'stor-parade',
    doors: { rows: [0, 7], cols: [] },
    layout: [
      '. . . . . . . .',
      '. . . . . . . .',
      '. . 3k . . 1k . .',
      '. . . 0z 2z . . .',
      '. . . 1z 3z . . .',
      '. . 4k . . 0k . .',
      '. . . . . . . .',
      '. . . . . . . .',
    ],
    goals: [{ type: 'chain', n: 5 }, { type: 'crate', n: 4 }, { type: 'wake', n: 4 }], stars: [100, 4200, 4800],
  },
  {
    id: 29, chapter: 8, name: 'Sirkusnatt', teach: 'mix',
    intro: 'Seks farger og et sirkus i hvert hjørne. Lag spesialfigurer og la dem smelle!',
    N: 8, C: 6, moves: 3, maxLen: 2, rounds: 10, seed: 'sirkusnatt',
    layout: [
      '5C . . . . . . 1C',
      '. . . . . . . .',
      '. . 2s . . 3s . .',
      '. . . 0z 4z . . .',
      '. . . 2z 1z . . .',
      '. . 0s . . 5s . .',
      '. . . . . . . .',
      '3C . . . . . . 4C',
    ],
    goals: [{ type: 'wake', n: 4 }, { type: 'special', n: 14 }, { type: 'score', n: 4300 }], stars: [4300, 4700, 5300],
  },
  {
    id: 30, chapter: 8, name: 'Finalen', teach: 'mix',
    intro: 'Alt på én gang: kasser, dører, sovende og sta. Vis byen hva du kan!',
    N: 8, C: 6, moves: 3, maxLen: 2, rounds: 12, seed: 'finalen',
    doors: { rows: [], cols: [0, 7] },
    layout: [
      '. . . . . . . .',
      '. 2z . . . . 4z .',
      '. . . 0s 1s . . .',
      '. . 5k . . 3k . .',
      '. . 3k . . 5k . .',
      '. . . 1s 0s . . .',
      '. 4z . . . . 2z .',
      '. . . . . . . .',
    ],
    goals: [{ type: 'crate', n: 4 }, { type: 'wake', n: 4 }, { type: 'score', n: 5300 }], stars: [5300, 5600, 5800],
  },
];

// ------------------------------------------------------------------ dagens brett
// 7×7, 5 farger, 3 skyv, maks 2, 5 runder, mål: poeng. Frøet kommer fra datoen, så alle får samme brett samme dag.
// Spill alle fem rundene (continueAfterWin), så poengsummen kan sammenlignes.
export const DAILY = { N: 7, C: 5, moves: 3, maxLen: 2, rounds: 5, goal: 3000, stars: [3000, 4600, 6200] };

export function dailyLevel(dateStr) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr)) ? String(dateStr) : new Date().toISOString().slice(0, 10);
  const [y, m, day] = d.split('-').map(Number);
  return {
    id: `daily-${d}`, chapter: 0, name: `Dagens brett ${day}.${m}.`, daily: true, date: d, year: y,
    intro: 'Samme brett for alle i dag. Fem runder – få så mange poeng du kan!',
    N: DAILY.N, C: DAILY.C, moves: DAILY.moves, maxLen: DAILY.maxLen, rounds: DAILY.rounds,
    seed: `skyv-dag-${d}`, continueAfterWin: true,
    goals: [{ type: 'score', n: DAILY.goal }], stars: DAILY.stars.slice(),
  };
}

// Skyv og match – banedata og dagens brett.
// Hver bane: { id, chapter, name, intro, N, C, moves, maxLen, rounds, seed, goals, stars:[s1,s2,s3], layout?, doors?, teach?, hard? }
// Alle baner er verifisert med motoren av botene i levels.verify.mjs (node game/js/levels.verify.mjs).
// Stjernegrensene gjelder poengsummen når banen er vunnet, inkludert Festparaden (gjenstående skyv blir spesialer).
// Kalibrert til «vinnbar men knapp»: en god spiller vinner typisk i nest siste eller siste runde.
// `hard: true` = toppbane (omtrent hver 5. bane, strammere, krone på kartet).
// `teach` (valgfri, ekstra) sier hva som er nytt på banen, så baneintroen kan vise det: 'shift' | 'match' | 'long' |
// 'cascade' | 'unused' | 'square' | 'chain' | 'bearer' | 'acrobat' | 'conductor' | 'circus' | 'sleep' | 'stubborn' |
// 'crate' | 'door' | 'mix'.

export const CHAPTERS = [
  { id: 1, name: 'The Basics', intro: 'Slide rows and columns, get three alike in a row.' },
  { id: 2, name: 'Squares and Chains', intro: 'Squares and rows holding hands score extra.' },
  { id: 3, name: 'Special Figures', intro: 'Big matches turn into figures with special powers.' },
  { id: 4, name: 'Sleepers', intro: 'Some have dozed off. Make matches right next to them!' },
  { id: 5, name: 'Stubborn', intro: 'Stubborn figures need convincing twice.' },
  { id: 6, name: 'Crates', intro: 'Crates lock their row and column until smashed.' },
  { id: 7, name: 'Doors', intro: 'Some lines have doors: whatever goes out is gone.' },
  { id: 8, name: 'All Together', intro: 'The big party – everything you have learned.' },
];

export const LEVELS = [
  // ------------------------------------------------------------------ 1 Grunnleggende
  {
    id: 1, chapter: 1, name: 'First Slide', teach: 'shift',
    intro: 'Drag a row or column. Three alike in a row is a match. Tap “Done” to run the round.',
    N: 5, C: 3, moves: 1, maxLen: 2, rounds: 5, seed: 'forste-skyv',
    goals: [{ type: 'score', n: 2000 }], stars: [2000, 2500, 4900],
  },
  {
    id: 2, chapter: 1, name: 'Fetch the Reds', teach: 'match',
    intro: 'Everyone in a match gets rescued. Rescue the reds!',
    N: 5, C: 3, moves: 2, maxLen: 2, rounds: 5, seed: 'hent-de-rode-v2',
    goals: [{ type: 'rescue', color: 0, n: 34 }], stars: [100, 4300, 5400],
  },
  {
    id: 3, chapter: 1, name: 'Long Rows', teach: 'long',
    intro: 'Four or five in a row score way more than three. Look for the long ones!',
    N: 6, C: 4, moves: 2, maxLen: 2, rounds: 5, seed: 'lange-rekker-v1',
    goals: [{ type: 'score', n: 2500 }], stars: [2500, 2900, 3900],
  },
  {
    id: 4, chapter: 1, name: 'Combo', teach: 'cascade',
    intro: 'When new figures come in, they can make new matches. Each new step counts double, then triple …',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'kombo-1',
    goals: [{ type: 'score', n: 4900 }], stars: [4900, 5800, 6500],
  },
  {
    id: 5, chapter: 1, name: 'Save Your Slides', hard: true, teach: 'unused',
    intro: 'Unused slides are worth 50 points each. Use them all, with a match for every slide, and the round is perfect: +100!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'spar-skyv',
    goals: [{ type: 'score', n: 5600 }], stars: [5600, 6200, 7200],
  },

  // ------------------------------------------------------------------ 2 Kvadrater og kjeder
  {
    id: 6, chapter: 2, name: 'The Square', teach: 'square',
    intro: 'Four alike in a square (2×2) is a match too – with a bonus.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'firkanten-v1',
    layout: [
      '. . . . . .',
      '. 2 2 . . .',
      '. . 2 . . .',
      '. . . . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'square', n: 10 }], stars: [100, 4900, 5600],
  },
  {
    id: 7, chapter: 2, name: 'Hand in Hand', teach: 'chain',
    intro: 'Two rows of different colors end to end in the same line hold hands: a chain! Points are multiplied by the number of rows.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'hand-i-hand',
    layout: [
      '. . . . . .',
      '. . 0 . . .',
      '0 0 . 1 1 .',
      '. . . . . 1',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'chain', n: 6 }], stars: [100, 4800, 6500],
  },
  {
    id: 8, chapter: 2, name: 'The Plaza', teach: 'square',
    intro: 'The bigger the square, the bigger the bonus. A 3×3 is huge!',
    N: 7, C: 4, moves: 3, maxLen: 2, rounds: 7, seed: 'torget',
    goals: [{ type: 'square', n: 14 }, { type: 'score', n: 8100 }], stars: [8100, 10600, 12600],
  },
  {
    id: 9, chapter: 2, name: 'Conga Line', hard: true, teach: 'chain',
    intro: 'Five colors make it trickier. Can you make lots of chains?',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'langdans-v3',
    goals: [{ type: 'chain', n: 9 }], stars: [100, 5800, 8400],
  },

  // ------------------------------------------------------------------ 3 Spesialfigurer
  {
    id: 10, chapter: 3, name: 'The Lifter', teach: 'bearer',
    intro: 'Four in a row becomes the Lifter. When he joins a new match, he carries his whole column away!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'baereren',
    layout: [
      '. . . . . .',
      '. . 1 . . .',
      '. . . . . .',
      '. 1 . 1 1 .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'special', n: 16 }], stars: [100, 5400, 6500],
  },
  {
    id: 11, chapter: 3, name: 'The Acrobat', teach: 'acrobat',
    intro: 'A square becomes the Acrobat. When she joins a match, she flips across and clears her whole row.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'akrobaten',
    layout: [
      '. . . . . .',
      '. . . . . .',
      '. . 3A . . .',
      '. . . . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'special', n: 16 }, { type: 'score', n: 5000 }], stars: [5000, 6700, 8100],
  },
  {
    id: 12, chapter: 3, name: 'The Conductor', teach: 'conductor',
    intro: 'Five in a row becomes the Conductor. When he joins a match, he takes everyone of his color along! Rescue the greens.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'dirigenten-v3',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . 2D . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'rescue', color: 2, n: 31 }], stars: [100, 5600, 6900],
  },
  {
    id: 13, chapter: 3, name: 'Circus!', hard: true, teach: 'circus',
    intro: 'A 3×3 square becomes the Circus. When it joins a match, the big top goes off with a bang and everything around it vanishes.',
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
    goals: [{ type: 'special', n: 19 }, { type: 'score', n: 6200 }], stars: [6200, 7200, 7700],
  },

  // ------------------------------------------------------------------ 4 Sovende
  {
    id: 14, chapter: 4, name: 'Sleep Tight', teach: 'sleep',
    intro: 'Sleeping figures can’t join matches. Make a match right next to them and they wake up!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'sov-sott',
    layout: [
      '. . . . . .',
      '. 1z . . . .',
      '. . . . 2z .',
      '. 3z . . . .',
      '. . . . 0z .',
      '. . . . . .',
    ],
    goals: [{ type: 'wake', n: 4 }, { type: 'score', n: 3600 }], stars: [3600, 4300, 5400],
  },
  {
    id: 15, chapter: 4, name: 'Rise and Shine', teach: 'sleep',
    intro: 'Eight sleepyheads along the edge. Slide the matches over to them.',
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
    goals: [{ type: 'wake', n: 8 }, { type: 'score', n: 5400 }], stars: [5400, 6700, 8200],
  },
  {
    id: 16, chapter: 4, name: 'The Dormitory', teach: 'sleep',
    intro: 'The whole dorm is asleep in clusters of four. Wake all sixteen, and rescue the greens along the way.',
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
    goals: [{ type: 'wake', n: 16 }, { type: 'rescue', color: 2, n: 32 }], stars: [100, 5400, 5900],
  },

  // ------------------------------------------------------------------ 5 Sta
  {
    id: 17, chapter: 5, name: 'Stubborn as a Mule', teach: 'stubborn',
    intro: 'Stubborn figures stay put the first time they’re in a match. The second time, they come along! Rescue the yellows.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'sta-esel',
    layout: [
      '. . . . . .',
      '. . 1s . . .',
      '. . . . 1s .',
      '. 1s . . . .',
      '. . . 1s . .',
      '. . . . . .',
    ],
    goals: [{ type: 'rescue', color: 1, n: 27 }], stars: [100, 4700, 5600],
  },
  {
    id: 18, chapter: 5, name: 'Mule Gang', teach: 'stubborn',
    intro: 'A whole gang of mules in the middle. Win them over, and rescue the blues.',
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
    goals: [{ type: 'rescue', color: 3, n: 32 }, { type: 'score', n: 4700 }], stars: [4700, 5800, 6600],
  },
  {
    id: 19, chapter: 5, name: 'Stubborn and Sleepy', hard: true, teach: 'stubborn',
    intro: 'Stubborn guards watch over the sleepers. Get past them and wake them up!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'sta-og-sovnig-v2',
    layout: [
      '. . . . . . .',
      '. 0s 1z 2s . . .',
      '. 3s . 4s . . .',
      '. . . . 2s 0z 1s',
      '. . . . . 3s .',
      '. 4s 0z 1s . . .',
      '. . 2s . . . .',
    ],
    goals: [{ type: 'wake', n: 3 }, { type: 'score', n: 6000 }], stars: [6000, 6600, 7100],
  },

  // ------------------------------------------------------------------ 6 Kasser
  {
    id: 20, chapter: 6, name: 'The Crate', teach: 'crate',
    intro: 'A crate locks both its row and its column. Make a match right next to it to smash it.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'kassen',
    layout: [
      '. . . . . .',
      '. . . . . .',
      '. . 0k . . .',
      '. . . . . .',
      '. . . . 2k .',
      '. . . . . .',
    ],
    goals: [{ type: 'crate', n: 2 }, { type: 'score', n: 3700 }], stars: [3700, 4500, 6300],
  },
  {
    id: 21, chapter: 6, name: 'The Warehouse', teach: 'crate',
    intro: 'The crates come in pairs. Smash them one by one – that frees up the rows.',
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
    goals: [{ type: 'crate', n: 6 }, { type: 'score', n: 6000 }], stars: [6000, 7400, 8700],
  },
  {
    id: 22, chapter: 6, name: 'Parcel Post', teach: 'crate',
    intro: 'Crates along the edge. Special figures smash crates too – make some!',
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
    goals: [{ type: 'crate', n: 6 }, { type: 'special', n: 18 }], stars: [100, 6200, 8500],
  },
  {
    id: 23, chapter: 6, name: 'Locked In', hard: true, teach: 'crate',
    intro: 'Nine crates lock almost everything. Start with the few lines you can slide.',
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
    goals: [{ type: 'crate', n: 9 }, { type: 'score', n: 5900 }], stars: [5900, 6400, 7300],
  },

  // ------------------------------------------------------------------ 7 Dører
  {
    id: 24, chapter: 7, name: 'Door Ajar', teach: 'door',
    intro: 'The middle row has doors. Whatever you slide out goes out the door – and new figures come in on the other side.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'dor-pa-glott',
    doors: { rows: [2], cols: [] },
    goals: [{ type: 'score', n: 3900 }], stars: [3900, 4500, 5600],
  },
  {
    id: 25, chapter: 7, name: 'Drafty', teach: 'door',
    intro: 'Doors every which way. Bring in new figures and rescue the yellows.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'gjennomtrekk',
    doors: { rows: [1, 5], cols: [3] },
    goals: [{ type: 'rescue', color: 1, n: 35 }], stars: [100, 6400, 7800],
  },
  {
    id: 26, chapter: 7, name: 'Revolving Doors', hard: true, teach: 'door',
    intro: 'Every column has doors! Nothing wraps around – think before you slide.',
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
    goals: [{ type: 'wake', n: 5 }, { type: 'score', n: 6000 }], stars: [6000, 6600, 7300],
  },

  // ------------------------------------------------------------------ 8 Alt sammen
  {
    id: 27, chapter: 8, name: 'Carnival', teach: 'mix',
    intro: 'Sleepers, stubborn ones and crates on the same board. Here we go!',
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
    goals: [{ type: 'wake', n: 3 }, { type: 'crate', n: 3 }, { type: 'score', n: 5100 }], stars: [5100, 6000, 6500],
  },
  {
    id: 28, chapter: 8, name: 'Grand Parade', teach: 'mix',
    intro: 'A big board with doors, crates and a sleepy cluster in the middle. Make chains for the parade!',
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
    goals: [{ type: 'chain', n: 9 }, { type: 'crate', n: 4 }, { type: 'wake', n: 4 }], stars: [100, 6900, 8300],
  },
  {
    id: 29, chapter: 8, name: 'Circus Night', teach: 'mix',
    intro: 'Six colors and a circus in every corner. Make special figures and let them pop!',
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
    goals: [{ type: 'wake', n: 4 }, { type: 'special', n: 24 }, { type: 'score', n: 7200 }], stars: [7200, 8400, 11000],
  },
  {
    id: 30, chapter: 8, name: 'The Finale', hard: true, teach: 'mix',
    intro: 'Everything at once: crates, doors, sleepers and stubborn ones. Show the town what you’ve got!',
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
    goals: [{ type: 'crate', n: 4 }, { type: 'wake', n: 4 }, { type: 'score', n: 7600 }], stars: [7600, 8400, 8600],
  },
];

// ------------------------------------------------------------------ dagens brett
// 7×7, 5 farger, 3 skyv, maks 2, 5 runder, mål: poeng. Frøet kommer fra datoen, så alle får samme brett samme dag.
// Spill alle fem rundene (continueAfterWin), så poengsummen kan sammenlignes.
export const DAILY = { N: 7, C: 5, moves: 3, maxLen: 2, rounds: 5, goal: 2900, stars: [2900, 3750, 4700] };

export function dailyLevel(dateStr) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr)) ? String(dateStr) : new Date().toISOString().slice(0, 10);
  const [y, m, day] = d.split('-').map(Number);
  return {
    id: `daily-${d}`, chapter: 0, name: `Daily Puzzle ${m}/${day}`, daily: true, date: d, year: y,
    intro: 'Same board for everyone today. Five rounds – score as many points as you can!',
    N: DAILY.N, C: DAILY.C, moves: DAILY.moves, maxLen: DAILY.maxLen, rounds: DAILY.rounds,
    seed: `skyv-dag-${d}`, continueAfterWin: true,
    goals: [{ type: 'score', n: DAILY.goal }], stars: DAILY.stars.slice(),
  };
}

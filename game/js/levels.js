// Skyv og match – banedata og dagens brett.
// Hver bane: { id, chapter, name, intro, N, C, moves, maxLen, rounds, seed, goals, starRounds:[r2,r3], layout?, doors?,
//   teach?, hard?, noSpecials?, tutorial? }
// Alle baner er kalibrert med botene i levels.verify.mjs (node game/js/levels.verify.mjs):
//  * «Menneske» (grådig ett skyv om gangen, med støy) vinner vanlige baner ~70–90 %, toppbaner (`hard`) ~40–60 %.
//  * Stjerner måler ferdighet: 1★ = alle mål, 2★ = vunnet senest i runde starRounds[0], 3★ = senest i runde
//    starRounds[1] (engine.starsFor / engine.starRules). «God spiller» når 3★ i ~20–40 % av seirene.
// Skyv-ressursen varierer: noen baner har ett langt skyv (maxLen 3–4), andre mange korte (maxLen 1).
// `noSpecials: true` = motoren lager ingen spesialfigurer (og ingen Festparade) – kapittel 1–2, før de introduseres.
// `tutorial: [{text, axis, idx, steps}]` = guidede skyv på et fast brett (bane 1–3 og kjede-opplæringen). Hvert trinn er
// et lovlig skyv; etter siste trinn gir «Done» et treff (sjekkes i levels.verify.mjs). steps > 0 = høyre/ned.
// `teach` sier hva som er nytt (baneintroen viser det): 'shift' | 'match' | 'long' | 'cascade' | 'unused' | 'square' |
// 'chain' | 'bearer' | 'acrobat' | 'conductor' | 'circus' | 'sleep' | 'stubborn' | 'crate' | 'door' | 'mix' |
// 'paint' | 'home' | 'umbrella' | 'bank' | 'void' | 'guard' (kapittel 9–10).
// Pass 2 (kapittel 9–10): layout-token `#` = void (ingen celle; brettformer), mod `u` paraply, `g` vakt (låser raden),
// `h` reisende (går hjem fra nederste rad); bare mod uten siffer (`u`, `g`, `h`) = tilfeldig farge.
// `goals` kan ha `paint` (n:'all' = alle spillbare celler), `home`, `guard`. `bank: maks` = ubrukte skyv spares til
// neste runde (i stedet for +50). `travellers: {max, total}` = nye reisende kommer inn ovenfra med påfyllet.

export const CHAPTERS = [
  { id: 1, name: 'The Basics', intro: 'Slide rows and columns, get three alike in a row.' },
  { id: 2, name: 'Squares and Chains', intro: 'Squares and rows holding hands score extra.' },
  { id: 3, name: 'Special Figures', intro: 'Big matches turn into figures with special powers.' },
  { id: 4, name: 'Sleepers', intro: 'Some have dozed off. Make matches right next to them!' },
  { id: 5, name: 'Stubborn', intro: 'Stubborn figures need convincing twice.' },
  { id: 6, name: 'Crates', intro: 'Crates lock their row and column until smashed.' },
  { id: 7, name: 'Doors', intro: 'Some lines have doors: whatever goes out is gone.' },
  { id: 8, name: 'All Together', intro: 'The big party – everything you have learned.' },
  { id: 9, name: 'Out and About', intro: 'Chalk the square, walk travellers home, dodge umbrellas and save slides for later.' },
  { id: 10, name: 'Odd Shapes', intro: 'Boards with holes in them, and guards who block whole rows.' },
];

export const LEVELS = [
  // ------------------------------------------------------------------ 1 Grunnleggende (faste brett + opplæring, ingen spesialer)
  {
    id: 1, chapter: 1, name: 'First Slide', teach: 'shift', noSpecials: true,
    intro: 'Drag a row or column. Three alike in a row is a match. Tap “Done” to run the round.',
    N: 5, C: 3, moves: 1, maxLen: 2, rounds: 5, seed: 'forste-skyv',
    layout: [
      '1 0 2 2 1',
      '1 0 2 1 0',
      '0 2 0 1 0',
      '1 1 2 2 1',
      '0 2 0 1 0',
    ],
    tutorial: [
      { text: 'Drag this row one step left – three reds line up!', axis: 'row', idx: 2, steps: -1 },
    ],
    goals: [{ type: 'rescue', color: 0, n: 14 }], starRounds: [4, 3],
  },
  {
    id: 2, chapter: 1, name: 'Two Slides', teach: 'match', noSpecials: true,
    intro: 'You get more than one slide per round. Line up several matches, then tap “Done”.',
    N: 5, C: 3, moves: 2, maxLen: 2, rounds: 5, seed: 'hent-de-rode-v2',
    layout: [
      '1 2 1 1 0',
      '0 2 2 0 2',
      '1 1 0 1 0',
      '1 2 2 1 0',
      '0 0 2 0 1',
    ],
    tutorial: [
      { text: 'Slide this column down one step: three reds!', axis: 'col', idx: 3, steps: 1 },
      { text: 'You have one more slide. Move this row one step right.', axis: 'row', idx: 4, steps: 1 },
    ],
    goals: [{ type: 'rescue', color: 0, n: 20 }, { type: 'rescue', color: 1, n: 17 }], starRounds: [4, 3],
  },
  {
    id: 3, chapter: 1, name: 'Long Rows', teach: 'long', noSpecials: true,
    intro: 'Four or five in a row score way more than three. Look for the long ones!',
    N: 6, C: 4, moves: 2, maxLen: 2, rounds: 5, seed: 'lange-rekker-v1',
    layout: [
      '2 0 3 2 3 2',
      '0 2 1 2 1 2',
      '1 0 3 0 0 1',
      '3 3 1 3 1 1',
      '2 0 2 0 0 3',
      '0 1 1 3 0 1',
    ],
    tutorial: [
      { text: 'Slide this column down one step: four blues in a row!', axis: 'col', idx: 2, steps: 1 },
    ],
    goals: [{ type: 'score', n: 1500 }], starRounds: [4, 3],
  },
  {
    id: 4, chapter: 1, name: 'One Big Slide', teach: 'shift', noSpecials: true,
    intro: 'Just one slide per round here – but it can go up to three steps. Pick it well!',
    N: 6, C: 4, moves: 1, maxLen: 3, rounds: 7, seed: 'kombo-1',
    goals: [{ type: 'rescue', color: 3, n: 15 }], starRounds: [6, 4],
  },
  {
    id: 5, chapter: 1, name: 'Save Your Slides', hard: true, teach: 'unused', noSpecials: true,
    intro: 'Unused slides are worth 50 points each. Use them all, with a match for every slide, and the round is perfect: +100!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'spar-skyv',
    goals: [{ type: 'score', n: 3200 }], starRounds: [5, 4],
  },

  // ------------------------------------------------------------------ 2 Kvadrater og kjeder (ingen spesialer ennå)
  {
    id: 6, chapter: 2, name: 'The Square', teach: 'square', noSpecials: true,
    intro: 'Four alike in a square (2×2) is a match too – with a bonus.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 7, seed: 'firkanten-v1',
    layout: [
      '. . . . . .',
      '. 2 2 . . .',
      '. . 2 . . .',
      '. . . . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'square', n: 10 }], starRounds: [5, 4],
  },
  {
    id: 7, chapter: 2, name: 'Hand in Hand', teach: 'chain', noSpecials: true,
    intro: 'Two matches of different colors end to end in the same line hold hands: a chain! Line up both before you tap “Done”.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 8, seed: 'hand-i-hand',
    layout: [
      '0 3 2 2 3 2',
      '1 1 0 1 0 3',
      '0 0 2 1 1 2',
      '2 3 3 2 3 1',
      '0 1 0 1 1 3',
      '1 3 3 0 1 2',
    ],
    tutorial: [
      { text: 'Slide this column down one step: three reds.', axis: 'col', idx: 2, steps: 1 },
      { text: 'Now slide this column up: three yellows join hands with the reds!', axis: 'col', idx: 5, steps: -1 },
    ],
    goals: [{ type: 'chain', n: 3 }], starRounds: [3, 2],
  },
  {
    id: 8, chapter: 2, name: 'The Plaza', teach: 'square', noSpecials: true,
    intro: 'Two long slides per round – up to three steps each. The bigger the square, the bigger the bonus!',
    N: 7, C: 4, moves: 2, maxLen: 3, rounds: 6, seed: 'torget',
    goals: [{ type: 'square', n: 8 }, { type: 'rescue', color: 1, n: 23 }], starRounds: [5, 4],
  },
  {
    id: 9, chapter: 2, name: 'Conga Line', hard: true, teach: 'chain', noSpecials: true,
    intro: 'Four short slides per round – one step each. Line up two colors end to end before you tap “Done”. Can you make three chains?',
    N: 6, C: 4, moves: 4, maxLen: 1, rounds: 8, seed: 'langdans-v3',
    goals: [{ type: 'chain', n: 3 }], starRounds: [3, 2],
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
    goals: [{ type: 'special', n: 11 }], starRounds: [4, 3],
  },
  {
    id: 11, chapter: 3, name: 'The Acrobat', teach: 'acrobat',
    intro: 'A square becomes the Acrobat. When she joins a match, she flips across and clears her whole row. Five short slides per round!',
    N: 6, C: 4, moves: 5, maxLen: 1, rounds: 7, seed: 'akrobaten',
    layout: [
      '. . . . . .',
      '. . . . . .',
      '. . 3A . . .',
      '. . . . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    goals: [{ type: 'special', n: 6 }, { type: 'rescue', color: 3, n: 26 }], starRounds: [5, 4],
  },
  {
    id: 12, chapter: 3, name: 'The Conductor', teach: 'conductor',
    intro: 'Five in a row becomes the Conductor. When he joins a match, he takes everyone of his color along! One long slide per round – up to four steps.',
    N: 7, C: 5, moves: 1, maxLen: 4, rounds: 9, seed: 'dirigenten-v3',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . 2D . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'rescue', color: 2, n: 18 }], starRounds: [7, 4],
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
    goals: [{ type: 'special', n: 12 }, { type: 'rescue', color: 4, n: 32 }], starRounds: [6, 5],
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
    goals: [{ type: 'wake', n: 4 }, { type: 'rescue', color: 0, n: 18 }], starRounds: [4, 3],
  },
  {
    id: 15, chapter: 4, name: 'Rise and Shine', teach: 'sleep',
    intro: 'Eight sleepyheads along the edge. One long slide per round – up to three steps.',
    N: 7, C: 4, moves: 1, maxLen: 3, rounds: 5, seed: 'morgenstund',
    layout: [
      '0z . . 1z . . 2z',
      '. . . . . . .',
      '. . . . . . .',
      '3z . . . . . 1z',
      '. . . . . . .',
      '. . . . . . .',
      '2z . . 0z . . 3z',
    ],
    goals: [{ type: 'wake', n: 8 }], starRounds: [4, 3],
  },
  {
    id: 16, chapter: 4, name: 'The Dormitory', teach: 'sleep',
    intro: 'The whole dorm is asleep in clusters of four. Wake all sixteen, and rescue the greens along the way.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'sovesalen',
    layout: [
      '. . . . . . .',
      '. 0z 1z . 3z 4z .',
      '. 2z 3z . 0z 1z .',
      '. . . . . . .',
      '. 4z 0z . 2z 3z .',
      '. 1z 2z . 4z 0z .',
      '. . . . . . .',
    ],
    goals: [{ type: 'wake', n: 16 }, { type: 'rescue', color: 2, n: 18 }], starRounds: [5, 4],
  },

  // ------------------------------------------------------------------ 5 Sta
  {
    id: 17, chapter: 5, name: 'Stubborn as a Mule', teach: 'stubborn',
    intro: 'Stubborn figures stay put the first time they’re in a match. The second time, they come along! Rescue the yellows.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 7, seed: 'sta-esel',
    layout: [
      '. . . . . .',
      '. . 1s . . .',
      '. . . . 1s .',
      '. 1s . . . .',
      '. . . 1s . .',
      '. . . . . .',
    ],
    goals: [{ type: 'rescue', color: 1, n: 30 }], starRounds: [6, 5],
  },
  {
    id: 18, chapter: 5, name: 'Mule Gang', teach: 'stubborn',
    intro: 'A whole gang of mules in the middle. Five short slides per round – win them over and rescue the blues.',
    N: 7, C: 5, moves: 5, maxLen: 1, rounds: 10, seed: 'stabukker',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . 3s 0s 3s . .',
      '. . 1s 3s 1s . .',
      '. . 3s 2s 3s . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'rescue', color: 3, n: 30 }], starRounds: [6, 5],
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
    goals: [{ type: 'wake', n: 3 }, { type: 'rescue', color: 0, n: 28 }], starRounds: [7, 6],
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
    goals: [{ type: 'crate', n: 2 }, { type: 'rescue', color: 2, n: 20 }], starRounds: [4, 3],
  },
  {
    id: 21, chapter: 6, name: 'The Warehouse', teach: 'crate',
    intro: 'The crates come in pairs. Smash them one by one – that frees up the rows.',
    N: 7, C: 4, moves: 3, maxLen: 2, rounds: 4, seed: 'lageret',
    layout: [
      '. . . . . . .',
      '. 1k 2k . . . .',
      '. . . . . . .',
      '. . . . . 0k .',
      '. . . . . 3k .',
      '. . . . . . .',
      '. . 2k 1k . . .',
    ],
    goals: [{ type: 'crate', n: 6 }, { type: 'rescue', color: 1, n: 16 }], starRounds: [3, 2],
  },
  {
    id: 22, chapter: 6, name: 'Parcel Post', teach: 'crate',
    intro: 'Crates along the edge. Special figures smash crates too – make some! Two long slides per round.',
    N: 7, C: 5, moves: 2, maxLen: 3, rounds: 6, seed: 'pakkeposten',
    layout: [
      '. . 2k . . . .',
      '. . . . . . 4k',
      '. . . . . . .',
      '0k . . . . . .',
      '. . . . . . 3k',
      '. . . . . . .',
      '. 1k . . . 0k .',
    ],
    goals: [{ type: 'crate', n: 6 }, { type: 'special', n: 9 }], starRounds: [5, 4],
  },
  {
    id: 23, chapter: 6, name: 'Locked In', hard: true, teach: 'crate',
    intro: 'Nine crates lock almost everything. Start with the few lines you can slide.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'last-inne',
    layout: [
      '. . . . . . .',
      '. 0k . 2k . 1k .',
      '. . . . . . .',
      '. 3k . 4k . 0k .',
      '. . . . . . .',
      '. 2k . 1k . 3k .',
      '. . . . . . .',
    ],
    goals: [{ type: 'crate', n: 9 }, { type: 'rescue', color: 4, n: 23 }], starRounds: [6, 5],
  },

  // ------------------------------------------------------------------ 7 Dører
  {
    id: 24, chapter: 7, name: 'Door Ajar', teach: 'door',
    intro: 'The middle row has doors. Whatever you slide out goes out the door – and new figures come in on the other side.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'dor-pa-glott',
    doors: { rows: [2], cols: [] },
    goals: [{ type: 'rescue', color: 2, n: 18 }], starRounds: [4, 3],
  },
  {
    id: 25, chapter: 7, name: 'Drafty', teach: 'door',
    intro: 'Doors every which way. Bring in new figures and rescue the yellows. One long slide per round!',
    N: 7, C: 5, moves: 1, maxLen: 4, rounds: 6, seed: 'gjennomtrekk',
    doors: { rows: [1, 5], cols: [3] },
    goals: [{ type: 'rescue', color: 1, n: 10 }], starRounds: [5, 3],
  },
  {
    id: 26, chapter: 7, name: 'Revolving Doors', hard: true, teach: 'door',
    intro: 'Every column has doors! Nothing wraps around – think before you slide.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 6, seed: 'svingdorer',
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
    goals: [{ type: 'wake', n: 5 }, { type: 'chain', n: 3 }], starRounds: [3, 2],
  },

  // ------------------------------------------------------------------ 8 Alt sammen
  {
    id: 27, chapter: 8, name: 'Carnival', teach: 'mix',
    intro: 'Sleepers, stubborn ones and crates on the same board. Here we go!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 9, seed: 'karneval',
    layout: [
      '. . . . . . .',
      '. 2z . 0k . 0s .',
      '. . . . . . .',
      '. 3s . 1k . 2z .',
      '. . . . . . .',
      '. 4z . 3k . 1s .',
      '. . . . . . .',
    ],
    goals: [{ type: 'wake', n: 3 }, { type: 'crate', n: 3 }, { type: 'rescue', color: 2, n: 26 }], starRounds: [7, 6],
  },
  {
    id: 28, chapter: 8, name: 'Grand Parade', teach: 'mix',
    intro: 'A big board with doors, crates and a sleepy cluster in the middle. Three long slides per round – line up chains for the parade!',
    N: 8, C: 5, moves: 3, maxLen: 3, rounds: 7, seed: 'stor-parade',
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
    goals: [{ type: 'chain', n: 4 }, { type: 'crate', n: 4 }, { type: 'wake', n: 4 }], starRounds: [4, 3],
  },
  {
    id: 29, chapter: 8, name: 'Circus Night', teach: 'mix',
    intro: 'Six colors and a circus in every corner. Make special figures and let them pop!',
    N: 8, C: 6, moves: 3, maxLen: 2, rounds: 7, seed: 'sirkusnatt',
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
    goals: [{ type: 'wake', n: 4 }, { type: 'special', n: 11 }], starRounds: [5, 4],
  },
  {
    id: 30, chapter: 8, name: 'The Finale', hard: true, teach: 'mix',
    intro: 'Everything at once: crates, doors, sleepers and stubborn ones. Show the town what you’ve got!',
    N: 8, C: 6, moves: 3, maxLen: 2, rounds: 9, seed: 'finalen',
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
    goals: [{ type: 'crate', n: 4 }, { type: 'wake', n: 4 }, { type: 'rescue', color: 5, n: 26 }], starRounds: [7, 6],
  },
  // ------------------------------------------------------------------ 9 Ute på tur (paint, home, umbrella, bank)
  {
    id: 31, chapter: 9, name: 'Chalk the Square', teach: 'paint',
    intro: 'Every match leaves festive chalk on the ground. Decorate the whole square!',
    N: 6, C: 5, moves: 2, maxLen: 2, rounds: 8, seed: 'kritt-torget',
    goals: [{ type: 'paint', n: 'all' }], starRounds: [6, 5],
  },
  {
    id: 32, chapter: 9, name: 'Balloon Day', teach: 'home',
    intro: 'Travellers with balloons can’t join matches. Get them to the bottom row and they wave goodbye and walk home!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 7, seed: 'ballongdag',
    layout: [
      '. h . . . .',
      '. . . . h .',
      '. . . . . .',
      '. . h . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    travellers: { max: 2, total: 5 },
    goals: [{ type: 'home', n: 5 }, { type: 'rescue', color: 2, n: 16 }], starRounds: [5, 4],
  },
  {
    id: 33, chapter: 9, name: 'Rainy Day', teach: 'umbrella',
    intro: 'Umbrellas keep their owners dry: the first match only pops the umbrella. Match them again to clear them!',
    N: 6, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'regnvaer',
    layout: [
      '. . . . . .',
      '. . u . u .',
      '. u . u . .',
      '. . u . u .',
      '. u . u . .',
      '. . . . . .',
    ],
    goals: [{ type: 'paint', n: 'all' }], starRounds: [5, 4],
  },
  {
    id: 34, chapter: 9, name: 'Piggy Bank', teach: 'bank',
    intro: 'Slides you don’t use go into the piggy bank (up to two) and come back next round. Save up for a big round of squares!',
    N: 6, C: 4, moves: 2, maxLen: 2, rounds: 8, seed: 'sparegris', bank: 2,
    goals: [{ type: 'square', n: 8 }], starRounds: [5, 4],
  },
  {
    id: 35, chapter: 9, name: 'Picnic', teach: 'mix',
    intro: 'Travellers are heading home through a rainy picnic. Help them along and keep the blankets coming!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 9, seed: 'piknik', bank: 1,
    layout: [
      '. . h . . . .',
      '. . . . . h .',
      '. u . . . u .',
      '. . . u . . .',
      '. u . . . u .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    travellers: { max: 2, total: 4 },
    goals: [{ type: 'home', n: 4 }, { type: 'paint', n: 26 }], starRounds: [6, 4],
  },
  {
    id: 36, chapter: 9, name: 'Parade Route', hard: true, teach: 'mix',
    intro: 'Chalk the whole parade route while the travellers march home. Save slides for the big moments!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 9, seed: 'paraderuta', bank: 2,
    layout: [
      '. h . . . h .',
      '. . . . . . .',
      '. . u . u . .',
      '. . . . . . .',
      '. . u . u . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    travellers: { max: 2, total: 4 },
    goals: [{ type: 'home', n: 4 }, { type: 'paint', n: 'all' }], starRounds: [7, 6],
  },

  // ------------------------------------------------------------------ 10 Rare former (void, guard, mix)
  {
    id: 37, chapter: 10, name: 'The Ring', teach: 'void',
    intro: 'A hole in the middle! Rows and columns jump right over it when you slide. Matches can’t cross the gap.',
    N: 7, C: 4, moves: 3, maxLen: 2, rounds: 7, seed: 'ringen',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . # # # . .',
      '. . # # # . .',
      '. . # # # . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'paint', n: 'all' }], starRounds: [5, 4],
  },
  {
    id: 38, chapter: 10, name: 'Plus Sign', teach: 'void',
    intro: 'The corners are missing – a plus-shaped plaza. Walk the travellers down the long middle.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 9, seed: 'plusstegn',
    layout: [
      '# # . h . # #',
      '# # . . . # #',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
      '# # . . . # #',
      '# # . . . # #',
    ],
    travellers: { max: 2, total: 3 },
    goals: [{ type: 'home', n: 3 }, { type: 'rescue', color: 0, n: 16 }], starRounds: [6, 5],
  },
  {
    id: 39, chapter: 10, name: 'On Guard', teach: 'guard',
    intro: 'Guards block their whole row (columns still slide). Make a match right next to a guard and off he goes!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 7, seed: 'vaktpost',
    layout: [
      '. . . . . . .',
      '. g . . . . .',
      '. . . . . g .',
      '. . . . . . .',
      '. . g . . . .',
      '. . . . . . g',
      '. . . . . . .',
    ],
    goals: [{ type: 'guard', n: 4 }, { type: 'rescue', color: 3, n: 22 }], starRounds: [5, 4],
  },
  {
    id: 40, chapter: 10, name: 'Hourglass', teach: 'void',
    intro: 'A narrow waist and a guard on duty. Decorate the hourglass from top to bottom!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 9, seed: 'timeglass',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '# . . . . . #',
      '# # . g . # #',
      '# . . . . . #',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'guard', n: 1 }, { type: 'paint', n: 'all' }], starRounds: [6, 5],
  },
  {
    id: 41, chapter: 10, name: 'Crossroads', teach: 'mix',
    intro: 'Guards at the crossroads, umbrellas in the rain and travellers who want to get home.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'veikrysset', bank: 2,
    layout: [
      '# . . h . . #',
      '. . u . u . .',
      '. g . . . . .',
      '. . . . . . .',
      '. . . . . g .',
      '. . u . u . .',
      '# . . . . . #',
    ],
    travellers: { max: 2, total: 4 },
    goals: [{ type: 'home', n: 4 }, { type: 'guard', n: 2 }], starRounds: [5, 4],
  },
  {
    id: 42, chapter: 10, name: 'Grand Tour', hard: true, teach: 'mix',
    intro: 'The odd-shaped town in all its glory. Guards, umbrellas, travellers – decorate it all!',
    N: 8, C: 5, moves: 3, maxLen: 2, rounds: 10, seed: 'storturen', bank: 2,
    layout: [
      '# . . h . . . #',
      '. . . . . . . .',
      '. . u . . u . .',
      '. g . # # . . .',
      '. . . # # . g .',
      '. . u . . u . .',
      '. . . . . . . .',
      '# . . . . . . #',
    ],
    travellers: { max: 2, total: 4 },
    goals: [{ type: 'home', n: 4 }, { type: 'guard', n: 2 }, { type: 'paint', n: 'all' }], starRounds: [7, 6],
  },
];

// ------------------------------------------------------------------ dagens brett
// 7×7, 5 farger, 3 skyv, maks 2, 5 runder, mål: poeng. Frøet kommer fra datoen, så alle får samme brett samme dag.
// Spill alle fem rundene (continueAfterWin), så poengsummen kan sammenlignes.
export const DAILY = { N: 7, C: 5, moves: 3, maxLen: 2, rounds: 5, goal: 2750, stars: [2750, 3350, 3900] };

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

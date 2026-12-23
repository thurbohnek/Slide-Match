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
// `specials: [...]` (pass 8) = bare disse spesialfigurene kan dannes på banen (engine.specialKindFor): de læres én om gangen –
// Lifter bane 4–5, + Acrobat 6–7, + Conductor 8–11, Circus fra bane 12, Postmann fra bane 22 (`postman`).
// `teach` sier hva som er nytt (baneintroen viser det): 'shift' | 'match' | 'long' | 'cascade' | 'unused' | 'square' |
// 'chain' | 'bearer' | 'acrobat' | 'conductor' | 'circus' | 'sleep' | 'stubborn' | 'crate' | 'door' | 'mix' |
// 'paint' | 'home' | 'umbrella' | 'bank' | 'void' | 'guard' (kapittel 9–10) | 'snow' | 'snowman' (kapittel 11).
// Pass 2 (kapittel 9–10): layout-token `#` = void (ingen celle; brettformer), mod `u` paraply, `g` vakt (låser raden),
// `h` reisende (går hjem fra nederste rad); bare mod uten siffer (`u`, `g`, `h`) = tilfeldig farge.
// `goals` kan ha `paint` (n:'all' = alle spillbare celler), `home`, `guard`. `bank: maks` = ubrukte skyv spares til
// neste runde (i stedet for +50). `travellers: {max, total}` = nye reisende kommer inn ovenfra med påfyllet.

// Pass 4 (kapittel 11 «Snow Day»): suffiks `*` / `**` på et token = snø med 1 / 2 lag på cellen (`.*`, `2**`, `3s*`;
// snøen hører til cellen og flytter seg ikke med skyv), mod `m` = snømann (smelter etter 2 treff inntil, låser ingenting).
// Mål `snow` (n:'all' = alle snødekte celler; teller celler som er helt ryddet) og `snowman`. `winter: true` = vinterpynt
// (luer/øreklokker på figurene, vintertema) – kapittel 11 og snø-stoppene i Touren (fra stopp 41).

// `story` (pass 3): 2–3 short lines by named townsfolk, shown once when the chapter is completed (town screen).
// The names match store.js PROJECTS: completing chapter k unlocks the project with `chapter: k`.
export const TOWNSFOLK = ['Mayor Puff', 'Granny Knit', 'Baker Bun', 'Tilly the Builder', 'Ringmaster Rollo', 'Lamplighter Lou'];
export const CHAPTERS = [
  { id: 1, name: 'The Basics', intro: 'Slide rows and columns, get three alike in a row.',
    story: [
      { who: 'Mayor Puff', text: 'Look at all these new faces! Welcome to town, everybody.' },
      { who: 'Granny Knit', text: 'A town needs a square for dancing. I already knitted the bunting.' },
      { who: 'Tilly the Builder', text: 'Party Square is ready to build. Bring me helpers and I bring hammers!' },
    ] },
  { id: 2, name: 'Squares and Specials', intro: 'Squares and long rows turn into figures with special powers.',
    story: [
      { who: 'Baker Bun', text: 'All those Lifters and Acrobats made everyone hungry. My oven is ON.' },
      { who: 'Granny Knit', text: 'Flowers, dear. A festival without a flower garden is just a crowd.' },
    ] },
  { id: 3, name: 'Chains and the Circus', intro: 'Matches holding hands, a big top, and specials that team up.',
    story: [
      { who: 'Ringmaster Rollo', text: 'Chains! Super combos! A Conductor! I smell a CIRCUS.' },
      { who: 'Mayor Puff', text: 'Fine, Rollo, you can have your tent. Please no cannons near the bakery.' },
      { who: 'Baker Bun', text: 'Too late. Cream puffs everywhere.' },
    ] },
  { id: 4, name: 'Sleepers', intro: 'Some have dozed off. Make matches right next to them!',
    story: [
      { who: 'Granny Knit', text: 'Everyone is wide awake now. Some of them a bit too awake.' },
      { who: 'Tilly the Builder', text: 'A fountain will splash the last yawns away. Plans are drawn!' },
    ] },
  { id: 5, name: 'Stubborn', intro: 'Stubborn figures need convincing twice.',
    story: [
      { who: 'Mayor Puff', text: 'The stubborn ones finally agreed on something: they want a carousel.' },
      { who: 'Ringmaster Rollo', text: 'Round and round – it is basically a very slow circus.' },
      { who: 'Lamplighter Lou', text: 'There’s a road past the last lamp, to the seaside. Pack a hood – the Tour is open!' },
    ] },
  { id: 6, name: 'Crates', intro: 'Crates lock their row and column until smashed.',
    story: [
      { who: 'Tilly the Builder', text: 'All those smashed crates? Perfect planks for a bandstand.' },
      { who: 'Baker Bun', text: 'One crate was full of trumpets. Nobody knows why.' },
      { who: 'Granny Knit', text: 'Now we need someone who can play them. Not you, Bun.' },
    ] },
  { id: 7, name: 'Doors', intro: 'Some lines have doors: whatever goes out is gone.',
    story: [
      { who: 'Lamplighter Lou', text: 'Folks keep wandering in through all those doors. We need a lookout!' },
      { who: 'Mayor Puff', text: 'A ferris wheel, then. Best view in town, and it counts as exercise.' },
    ] },
  { id: 8, name: 'All Together', intro: 'The big party – everything you have learned.',
    story: [
      { who: 'Ringmaster Rollo', text: 'What a party! The whole town danced till the moon blushed.' },
      { who: 'Lamplighter Lou', text: 'Next time, lanterns. A bridge full of them, all the way across the river.' },
    ] },
  { id: 9, name: 'Out and About', intro: 'Chalk the square, walk travellers home, dodge umbrellas and save slides for later.',
    story: [
      { who: 'Granny Knit', text: 'The travellers came home with stories, balloons and very muddy boots.' },
      { who: 'Tilly the Builder', text: 'Balloons, you say? I can build a whole balloon port with those.' },
    ] },
  { id: 10, name: 'Odd Shapes', intro: 'Boards with holes in them, and guards who block whole rows.',
    story: [
      { who: 'Mayor Puff', text: 'Even the guards are smiling. The town is complete – almost.' },
      { who: 'Ringmaster Rollo', text: 'Every town needs a Festival Stage. And our Tour needs a longer road!' },
      { who: 'Lamplighter Lou', text: 'Past the seaside, the road goes on and on. I checked. My feet hurt.' },
    ] },
  { id: 11, name: 'Snow Day', intro: 'Snow covers the town! Match on snowy squares to clear them, and melt the snowmen.', winter: true,
    story: [
      { who: 'Mayor Puff', text: 'Every snowy square is swept! I found my hat, two mittens and somebody’s sledge.' },
      { who: 'Granny Knit', text: 'I knitted woolly hats for the whole town. Now they need somewhere to show them off.' },
      { who: 'Tilly the Builder', text: 'Flood the meadow, wait one cold night – an Ice Rink! My easiest build ever.' },
    ] },
];

export const LEVELS = [
  // ------------------------------------------------------------------ 1 Grunnleggende (faste brett + opplæring, ingen spesialer)
  {
    id: 1, chapter: 1, name: 'First Slide', hintAfterTutorial: true, noMastery: true, teach: 'shift', noSpecials: true,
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
    id: 2, chapter: 1, name: 'Two Slides', hintAfterTutorial: true, noMastery: true, teach: 'match', noSpecials: true,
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
    id: 3, chapter: 1, name: 'Long Rows', hintAfterTutorial: true, noMastery: true, teach: 'long', noSpecials: true,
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
      { text: 'One slide left! Move this row one step right: two more matches.', axis: 'row', idx: 1, steps: 1 },
    ],
    goals: [{ type: 'score', n: 1400 }], starRounds: [4, 3],
  },
  {
    id: 4, chapter: 1, name: 'The Lifter', specials: ['bearer'], teach: 'bearer', noStreakBonus: true,
    intro: 'Four in a row becomes the Lifter. When he joins a new match, he carries his whole column away!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'baereren',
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
    id: 5, chapter: 1, name: 'One Big Slide', specials: ['bearer'], teach: 'long',
    intro: 'Just one slide per round here – but it can go up to three steps. Pick it well!',
    N: 6, C: 4, moves: 1, maxLen: 3, rounds: 7, seed: 'kombo-1',
    goals: [{ type: 'rescue', color: 3, n: 18 }], starRounds: [5, 4],
  },

  // ------------------------------------------------------------------ 2 Kvadrater og spesialer
  {
    id: 6, chapter: 2, name: 'The Acrobat', specials: ['bearer', 'acrobat'], teach: 'acrobat', noStreakBonus: true,
    intro: 'Four alike in a square (2×2) is a match too – and it becomes the Acrobat. When she joins a match, she flips across and clears her whole row!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 8, seed: 'firkanten-v1',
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
    id: 7, chapter: 2, name: 'Save Your Slides', specials: ['bearer', 'acrobat'], teach: 'unused',
    intro: 'Unused slides are worth 50 points each. Use them all, with a match for every slide, and the round is perfect: +100!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 6, seed: 'spar-skyv-v4',
    goals: [{ type: 'score', n: 3000 }], starRounds: [5, 4],
  },
  {
    id: 8, chapter: 2, name: 'The Conductor', specials: ['bearer', 'acrobat', 'conductor'], teach: 'conductor', noStreakBonus: true,
    intro: 'Five in a row becomes the Conductor. When he joins a match, everyone in the same hood colour comes along! One long slide per round – up to four steps.',
    N: 7, C: 5, moves: 1, maxLen: 4, rounds: 8, seed: 'dirigenten-v3',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . 2D . . .',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'rescue', color: 2, n: 22 }], starRounds: [7, 5],
  },
  {
    id: 9, chapter: 2, name: 'The Plaza', specials: ['bearer', 'acrobat', 'conductor'], hard: true, teach: 'square',
    intro: 'Two long slides per round – up to three steps each. The bigger the square, the bigger the bonus!',
    N: 7, C: 4, moves: 2, maxLen: 3, rounds: 6, seed: 'torget',
    goals: [{ type: 'square', n: 9 }, { type: 'rescue', color: 1, n: 31 }], starRounds: [5, 4],
  },

  // ------------------------------------------------------------------ 3 Kjeder og sirkus
  {
    id: 10, chapter: 3, name: 'Hand in Hand', specials: ['bearer', 'acrobat', 'conductor'], teach: 'chain', hintAfterTutorial: true,
    intro: 'Two matches in different colours, end to end in one line, hold hands: a chain! Everyone holding hands counts.',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 9, seed: 'hand-i-hand',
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
    goals: [{ type: 'link', n: 20 }], starRounds: [4, 2],
  },
  {
    id: 11, chapter: 3, name: 'Conga Line', specials: ['bearer', 'acrobat', 'conductor'], teach: 'chain',
    intro: 'Four short slides per round – one step each. Line up two colours end to end before you tap “Done”. Every figure in a chain joins the conga!',
    N: 6, C: 4, moves: 4, maxLen: 1, rounds: 9, seed: 'langdans-v4',
    goals: [{ type: 'link', n: 27 }], starRounds: [3, 2],
  },
  {
    id: 12, chapter: 3, name: 'Circus!', teach: 'circus', noStreakBonus: true,
    intro: 'Five alike in an L or a T – one row and one column sharing a corner – become the Circus! When it joins a match, the big top goes off with a bang and everything around it vanishes. Four slides per round here.',
    N: 7, C: 5, moves: 4, maxLen: 2, rounds: 7, seed: 'sirkus',
    // pass 6: en L av lilla ligger ett skyv unna (rad 3 to steg til høyre: 4 4 4 i hjørnet under to lilla)
    layout: [
      '. . . . . . .',
      '. . 4 . . . .',
      '. . 4 . . . .',
      '4 . . . . 4 4',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'special', kind: 'circus', n: 2 }, { type: 'rescue', color: 4, n: 33 }], starRounds: [6, 5],
  },
  {
    id: 13, chapter: 3, name: 'Best Friends', hard: true, teach: 'combo', noStreakBonus: true,
    intro: 'Two special figures side by side team up when one of them joins a match: a super combo! Five short slides per round – bring the friends together.',
    N: 7, C: 5, moves: 5, maxLen: 1, rounds: 7, seed: 'bestevenner',
    layout: [
      '. . . . . . .',
      '. 1B 1B . . . .',
      '. . . . . 3A .',
      '. . . . . 3B .',
      '. . . . . . .',
      '. 0A . . 2B . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'special', n: 11 }, { type: 'rescue', color: 3, n: 31 }], starRounds: [6, 4],      // pass 9: 33 -> 31, 3 stjerner var så vidt mulig
  },

  // ------------------------------------------------------------------ 4 Sovende
  {
    id: 14, chapter: 4, name: 'Sleep Tight', teach: 'sleep',
    intro: 'Sleeping figures can’t join matches. Make a match right next to them and they wake up!',
    N: 6, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'sov-sott-v2',
    layout: [
      '. . . . . .',
      '. 1z . . . .',
      '. . . . 2z .',
      '. 3z . . . .',
      '. . . . 0z .',
      '. . . . . .',
    ],
    goals: [{ type: 'wake', n: 4 }, { type: 'rescue', color: 0, n: 23 }], starRounds: [4, 3],
  },
  {
    id: 15, chapter: 4, name: 'Rise and Shine', teach: 'sleep',
    intro: 'Eight sleepyheads along the edge. One long slide per round – up to three steps.',
    N: 7, C: 4, moves: 1, maxLen: 3, rounds: 5, seed: 'morgenstund-v2',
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
    goals: [{ type: 'wake', n: 14 }, { type: 'rescue', color: 2, n: 16 }], starRounds: [5, 4],
  },

  // ------------------------------------------------------------------ 5 Sta
  {
    id: 17, chapter: 5, name: 'Stubborn as a Mule', teach: 'stubborn',
    intro: 'Stubborn figures stay put the first time they’re in a match. The second time, they come along! Four slides per round – rescue the yellows.',
    N: 6, C: 4, moves: 4, maxLen: 2, rounds: 7, seed: 'sta-esel',
    layout: [
      '. . . . . .',
      '. . 1s . . .',
      '. . . . 1s .',
      '. 1s . . . .',
      '. . . 1s . .',
      '. . . . . .',
    ],
    goals: [{ type: 'rescue', color: 1, n: 34 }], starRounds: [6, 5],
  },
  {
    id: 18, chapter: 5, name: 'Mule Gang', teach: 'pip',
    intro: 'A gang of mules in the middle – and Pip, the Mischief Kid! He swaps places every round; the arrow shows where. Match next to him twice to catch him.',
    N: 7, C: 5, moves: 5, maxLen: 1, rounds: 10, seed: 'stabukker',
    layout: [
      '. . . . . . .',
      '. . . . . p .',
      '. . 3s 0s 3s . .',
      '. . 1s 3s 1s . .',
      '. . 3s 2s 3s . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'pip', n: 'all' }, { type: 'rescue', color: 3, n: 37 }], starRounds: [6, 4],
  },
  {
    id: 19, chapter: 5, name: 'Stubborn and Sleepy', hard: true, teach: 'stubborn',
    intro: 'Stubborn guards watch over the sleepers. Get past them and wake them up!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 9, seed: 'sta-og-sovnig-v2-d1',
    layout: [
      '. . . . . . .',
      '. 0s 1z 2s . . .',
      '. 3s . 4s . . .',
      '. . . . 2s 0z 1s',
      '. . . . . 3s .',
      '. 4s 0z 1s . . .',
      '. . 2s . . . .',
    ],
    goals: [{ type: 'wake', n: 3 }, { type: 'rescue', color: 0, n: 37 }], starRounds: [8, 7],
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
    goals: [{ type: 'crate', n: 2 }, { type: 'rescue', color: 2, n: 22 }], starRounds: [4, 3],
  },
  {
    id: 21, chapter: 6, name: 'The Warehouse', teach: 'crate',
    intro: 'The crates come in pairs. Smash them one by one – that frees up the rows. Three slides per round, each up to three steps.',
    N: 7, C: 4, moves: 3, maxLen: 3, rounds: 4, seed: 'lageret',
    layout: [
      '. . . . . . .',
      '. 1k 2k . . . .',
      '. . . . . . .',
      '. . . . . 0k .',
      '. . . . . 3k .',
      '. . . . . . .',
      '. . 2k 1k . . .',
    ],
    goals: [{ type: 'crate', n: 6 }, { type: 'rescue', color: 1, n: 27 }], starRounds: [4, 3],
  },
  {
    // pass 7: Postmannens leksjon (idé #9). Grønn kolonne 3 tre steg opp gir en P-form (2×2 + én i forlengelsen) = Postmann.
    id: 22, chapter: 6, name: 'Parcel Post', teach: 'postman', noStreakBonus: true,
    intro: 'Meet the Postman! A 2×2 square with one more in line – a P shape – makes him. When he joins a match, he rides off and drops a parcel right where you need it most. Crates love parcels!',
    N: 7, C: 5, moves: 2, maxLen: 3, rounds: 5, seed: 'pakkeposten-d2',
    layout: [
      '. . 2k 2 . . .',
      '. . . 4 3 . 4k',
      '. . 1 . 2 3 .',
      '0k . 3 . 2 1 .',
      '. . 0 . 0 . 3k',
      '. . . 2 . . .',
      '. 1k . 2 . 0k .',
    ],
    goals: [{ type: 'crate', n: 6 }, { type: 'special', kind: 'postman', n: 1 }, { type: 'rescue', color: 3, n: 12 }], starRounds: [4, 3],
  },
  {
    id: 23, chapter: 6, name: 'Locked In', hard: true, teach: 'crate',
    intro: 'Nine crates lock almost everything. Two long slides per round – start with the few lines you can slide.',
    N: 7, C: 5, moves: 2, maxLen: 4, rounds: 7, seed: 'last-inne-e5',
    layout: [
      '. . . . . . .',
      '. 0k . 2k . 1k .',
      '. . . . . . .',
      '. 3k . 4k . 0k .',
      '. . . . . . .',
      '. 2k . 1k . 3k .',
      '. . . . . . .',
    ],
    goals: [{ type: 'crate', n: 9 }, { type: 'rescue', color: 4, n: 25 }], starRounds: [6, 5],
  },

  // ------------------------------------------------------------------ 7 Dører
  {
    id: 24, chapter: 7, name: 'Door Ajar', teach: 'door',
    intro: 'The middle row has doors. Whatever you slide out goes out the door – and new figures come in on the other side. Six little one-step slides per round!',
    N: 6, C: 4, moves: 6, maxLen: 1, rounds: 5, seed: 'dor-pa-glott',
    doors: { rows: [2], cols: [] },
    goals: [{ type: 'rescue', color: 2, n: 19 }], starRounds: [4, 3],
  },
  {
    id: 25, chapter: 7, name: 'Draughty', teach: 'door',
    intro: 'Doors every which way. Bring in new figures and rescue the yellows. One long slide per round!',
    N: 7, C: 5, moves: 1, maxLen: 4, rounds: 6, seed: 'gjennomtrekk',
    doors: { rows: [1, 5], cols: [3] },
    goals: [{ type: 'rescue', color: 1, n: 15 }], starRounds: [4, 3],      // pass 9: 16 -> 15, som over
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
    goals: [{ type: 'wake', n: 4 }, { type: 'link', n: 21 }], starRounds: [3, 2],
  },

  // ------------------------------------------------------------------ 8 Alt sammen
  {
    id: 27, chapter: 8, name: 'Carnival', teach: 'mix',
    intro: 'Sleepers, stubborn ones, crates – and Pip is back, swapping places all over the carnival. Here we go!',
    N: 7, C: 5, moves: 4, maxLen: 1, rounds: 9, seed: 'karneval-e3',
    layout: [
      '. . . p . . .',
      '. 2z . 0k . 0s .',
      '. . . . . . .',
      '. 3s . 1k . 2z .',
      '. . . . . . .',
      '. 4z . 3k . 1s .',
      '. . . . . . .',
    ],
    goals: [{ type: 'wake', n: 3 }, { type: 'crate', n: 3 }, { type: 'pip', n: 'all' }, { type: 'rescue', color: 2, n: 23 }], starRounds: [5, 4],
  },
  {
    id: 28, chapter: 8, name: 'Grand Parade', teach: 'mix',
    intro: 'A big board with doors, crates and a sleepy cluster in the middle. Three long slides per round – line up chains for the parade!',
    N: 8, C: 5, moves: 3, maxLen: 3, rounds: 8, seed: 'stor-parade-v3',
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
    intro: 'Six colours and a circus in every corner. Four slides per round – make special figures and let them pop!',
    N: 8, C: 6, moves: 4, maxLen: 2, rounds: 6, seed: 'sirkusnatt',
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
    goals: [{ type: 'wake', n: 4 }, { type: 'special', n: 14 }], starRounds: [5, 4],
  },
  {
    id: 30, chapter: 8, name: 'The Finale', hard: true, teach: 'mix',
    intro: 'Everything at once: crates, doors, sleepers and stubborn ones. Show the town what you’ve got!',
    N: 8, C: 6, moves: 3, maxLen: 2, rounds: 9, seed: 'finalen-e9',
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
    goals: [{ type: 'crate', n: 4 }, { type: 'wake', n: 4 }, { type: 'rescue', color: 5, n: 36 }], starRounds: [8, 7],
  },
  // ------------------------------------------------------------------ 9 Ute på tur (paint, home, umbrella, bank)
  {
    id: 31, chapter: 9, name: 'Chalk the Square', teach: 'paint',
    intro: 'Party board – only three colours, so everything matches! Every match leaves festive chalk on the ground. Chalk every square and rescue a crowd of yellows.',
    N: 8, C: 3, moves: 2, maxLen: 2, rounds: 5, seed: 'kritt-torget-v3',
    goals: [{ type: 'paint', n: 'all' }, { type: 'rescue', color: 1, n: 60 }], starRounds: [4, 3],
  },
  {
    id: 32, chapter: 9, name: 'Balloon Day', teach: 'home',
    intro: 'Travellers with balloons can’t join matches. Get them to the bottom row and they wave goodbye and walk home! Two long slides per round.',
    N: 6, C: 4, moves: 2, maxLen: 4, rounds: 8, seed: 'ballongdag',
    layout: [
      '. h . . . .',
      '. . . . h .',
      '. . . . . .',
      '. . h . . .',
      '. . . . . .',
      '. . . . . .',
    ],
    travellers: { max: 2, total: 5 },
    goals: [{ type: 'home', n: 5 }, { type: 'rescue', color: 2, n: 13 }], starRounds: [7, 5],
  },
  {
    id: 33, chapter: 9, name: 'Rainy Day', teach: 'umbrella',
    intro: 'Umbrellas keep their owners dry: the first match only pops the umbrella. Pop every umbrella and chalk the whole square!',
    N: 6, C: 5, moves: 2, maxLen: 3, rounds: 6, seed: 'regnvaer',
    layout: [
      '. . . . . .',
      '. . u . u .',
      '. u . u . .',
      '. . u . u .',
      '. u . u . .',
      '. . . . . .',
    ],
    goals: [{ type: 'umbrella', n: 'all' }, { type: 'paint', n: 'all' }], starRounds: [5, 4],
  },
  {
    id: 34, chapter: 9, name: 'Piggy Bank', teach: 'bank',
    intro: 'Slides you don’t use go into the piggy bank (up to two) and come back next round. Save up for a big round of squares!',
    N: 6, C: 4, moves: 2, maxLen: 2, rounds: 8, seed: 'sparegris-d1', bank: 2,
    goals: [{ type: 'square', n: 10 }], starRounds: [6, 5],
  },
  {
    id: 35, chapter: 9, name: 'Picnic', teach: 'mix',
    intro: 'Travellers are heading home through a rainy picnic. Help them along and keep the blankets coming!',
    N: 7, C: 5, moves: 4, maxLen: 1, rounds: 10, seed: 'piknik-v3', bank: 2,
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
    goals: [{ type: 'home', n: 4 }, { type: 'paint', n: 28 }], starRounds: [5, 3],
  },
  {
    id: 36, chapter: 9, name: 'Parade Route', hard: true, teach: 'mix',
    intro: 'Chalk the whole parade route while the travellers march home. Save slides for the big moments!',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'paraderuta-e7', bank: 2,
    layout: [
      '. h . . . h .',
      '. . . . . . .',
      '. . u . u . .',
      '. s . . . s .',
      '. . u . u . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    travellers: { max: 2, total: 4 },
    goals: [{ type: 'home', n: 4 }, { type: 'paint', n: 'all' }], starRounds: [6, 5],
  },

  // ------------------------------------------------------------------ 10 Rare former (void, guard, mix)
  {
    id: 37, chapter: 10, name: 'The Ring', teach: 'void',
    intro: 'A hole in the middle! Rows and columns jump right over it when you slide. Matches can’t cross the gap.',
    N: 7, C: 4, moves: 3, maxLen: 2, rounds: 5, seed: 'ringen',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '. . # # # . .',
      '. . # # # . .',
      '. . # # # . .',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'paint', n: 'all' }], starRounds: [3, 2],
  },
  {
    id: 38, chapter: 10, name: 'Plus Sign', teach: 'void',
    intro: 'The corners are missing – a plus-shaped plaza. Walk the travellers down the long middle – two long slides per round.',
    N: 7, C: 5, moves: 2, maxLen: 4, rounds: 9, bank: 1, seed: 'plusstegn-d1',
    layout: [
      '# # . h . # #',
      '# # . . . # #',
      '. . . . . . .',
      '. . . . . . .',
      '. . . . . . .',
      '# # . . . # #',
      '# # . . . # #',
    ],
    travellers: { max: 2, total: 4 },
    goals: [{ type: 'home', n: 4 }, { type: 'rescue', color: 0, n: 17 }], starRounds: [7, 6],
  },
  {
    id: 39, chapter: 10, name: 'On Guard', teach: 'guard',
    intro: 'Guards block their whole row. Make a match right next to a guard and off he goes! And look who sneaked past them: Pip.',
    N: 7, C: 5, moves: 2, maxLen: 3, rounds: 8, seed: 'vaktpost',
    layout: [
      '. . . . . . .',
      '. g . . . . .',
      '. . . . . g .',
      '. . . p . . .',
      '. . g . . . .',
      '. . . . . . g',
      '. . . . . . .',
    ],
    goals: [{ type: 'guard', n: 4 }, { type: 'pip', n: 'all' }, { type: 'rescue', color: 3, n: 27 }], starRounds: [6, 5],
  },
  {
    id: 40, chapter: 10, name: 'Hourglass', teach: 'void',
    intro: 'A narrow waist and a guard on duty. Two long slides per round – chalk the hourglass from top to bottom!',
    N: 7, C: 5, moves: 2, maxLen: 4, rounds: 7, seed: 'timeglass-e4',
    layout: [
      '. . . . . . .',
      '. . . . . . .',
      '# . . . . . #',
      '# # . g . # #',
      '# . . . . . #',
      '. . . . . . .',
      '. . . . . . .',
    ],
    goals: [{ type: 'guard', n: 1 }, { type: 'paint', n: 'all' }], starRounds: [5, 4],
  },
  {
    id: 41, chapter: 10, name: 'Crossroads', teach: 'mix',
    intro: 'Guards at the crossroads, umbrellas in the rain and travellers who want to get home.',
    N: 7, C: 5, moves: 3, maxLen: 2, rounds: 8, seed: 'veikrysset-v5', bank: 2,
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
    intro: 'The odd-shaped town in all its glory. Guards, umbrellas, travellers – chalk it all! Two long slides per round.',
    N: 8, C: 5, moves: 2, maxLen: 4, rounds: 9, seed: 'storturen-v4', bank: 2,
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
    goals: [{ type: 'home', n: 4 }, { type: 'guard', n: 2 }, { type: 'paint', n: 'all' }], starRounds: [8, 7],
  },

  // ------------------------------------------------------------------ 11 Snow Day (snø, snømenn) – vinter
  {
    id: 43, chapter: 11, name: 'First Snow', teach: 'snow', winter: true,
    intro: 'Snow party! Only three colours today, so everything matches. A match on a snowy square clears the snow there – sweep every snowy square and rescue the reds.',
    N: 8, C: 3, moves: 2, maxLen: 2, rounds: 5, seed: 'forste-sno-v3',
    layout: [
      '.* .* .* .* .* .* .* .*',
      '.* .* .* .* .* .* .* .*',
      '.* .* .** .** .** .** .* .*',
      '.* .* .** .** .** .** .* .*',
      '.* .* .** .** .** .** .* .*',
      '.* .* .** .** .** .** .* .*',
      '.* .* .* .* .* .* .* .*',
      '.* .* .* .* .* .* .* .*',
    ],
    goals: [{ type: 'snow', n: 'all' }, { type: 'rescue', color: 0, n: 55 }], starRounds: [4, 3],
  },
  {
    id: 44, chapter: 11, name: 'Snowmen', teach: 'snowman', winter: true,
    intro: 'Snowmen can’t join matches, and they’re in no hurry. Two matches right next to one and it melts away.',
    N: 7, C: 5, moves: 4, maxLen: 1, rounds: 8, bank: 1, seed: 'snomenn-d4',
    layout: [
      '. . . . . . .',
      '. m . . . . .',
      '. . . . . m .',
      '. . . . . . .',
      '. m . . . . .',
      '. . . . . m .',
      '. . . . . . .',
    ],
    goals: [{ type: 'snowman', n: 4 }, { type: 'rescue', color: 1, n: 26 }], starRounds: [5, 4],
  },
  {
    id: 45, chapter: 11, name: 'Deep Drifts', teach: 'snow', winter: true,
    intro: 'Some drifts are deep: two snowflakes means two matches on that square. Dig them all out!',
    N: 7, C: 5, moves: 2, maxLen: 3, rounds: 6, seed: 'dype-fonner-d2',
    layout: [
      '.* .* . . . .* .*',
      '.* .** . . . .** .*',
      '. . . . . . .',
      '. . . .** . . .',
      '. . . . . . .',
      '.* .** . . . .** .*',
      '.* .* . . . .* .*',
    ],
    goals: [{ type: 'snow', n: 'all' }], starRounds: [5, 4],
  },
  {
    id: 46, chapter: 11, name: 'Sledding Hill', teach: 'mix', winter: true,
    intro: 'A snowy hill with a hole in the middle and snowmen at the top. Clear the slope!',
    N: 7, C: 5, moves: 2, maxLen: 3, rounds: 5, seed: 'akebakken',
    layout: [
      '. . m . m . .',
      '. .* .* .* .* .* .',
      '. .* # # # .* .',
      '. .* # # # .* .',
      '. .* # # # .* .',
      '. .* .* .* .* .* .',
      '. . . . . . .',
    ],
    goals: [{ type: 'snow', n: 'all' }, { type: 'snowman', n: 2 }], starRounds: [4, 3],
  },
  {
    id: 47, chapter: 11, name: 'Snowball Fight', teach: 'mix', winter: true,
    intro: 'Snowmen guard the forts and a few kids fell asleep in the snow. Wake them, melt the forts!',
    N: 7, C: 5, moves: 4, maxLen: 1, rounds: 5, seed: 'snoballkrig-v6-d2',
    layout: [
      '. . . . . . .',
      '. m . . . m .',
      '.* .* z* .* z* .* .*',
      '.* .** .* .** .* .** .*',
      '.* .* z* .* z* .* .*',
      '. m . . . m .',
      '. . . . . . .',
    ],
    goals: [{ type: 'snowman', n: 4 }, { type: 'wake', n: 4 }, { type: 'snow', n: 'all' }], starRounds: [3, 2],
  },
  {
    id: 48, chapter: 11, name: 'The Big Freeze', hard: true, teach: 'mix', winter: true,
    intro: 'Deep snow from wall to wall, snowmen everywhere and guards stamping their feet. Only two slides per round – make them count. The whole town is watching!',
    N: 8, C: 5, moves: 2, maxLen: 3, rounds: 5, seed: 'storfrosten-v2-e4', bank: 1,
    layout: [
      '. . . . . . . .',
      '. m . . . . m .',
      '. .** .** .** .** .** .** .',
      '. g .** .* .* .** . .',
      '. . .** .* .* .** g .',
      '. .** .** .** .** .** .** .',
      '. m .** .** .** .** m .',
      '. . . . . . . .',
    ],
    goals: [{ type: 'snow', n: 'all' }, { type: 'snowman', n: 4 }, { type: 'guard', n: 2 }], starRounds: [4, 3],
  },
];
// Pass 7: Postmannen finnes fra leksjonsbanen (POSTMAN_FROM) og ut (og i Touren); før den er P-formen en Akrobat som før.
// «Lucky board» aldri på opplæringsbaner, kroner eller leksjonsbaner (første bane med hver `teach`, unntatt 'mix').
export const POSTMAN_FROM = 22;
{
  const seenTeach = new Set();
  for (const lv of LEVELS) {
    if (lv.id >= POSTMAN_FROM) lv.postman = true;
    const lesson = lv.teach && lv.teach !== 'mix' && !seenTeach.has(lv.teach);
    if (lv.teach) seenTeach.add(lv.teach);
    if (lesson || lv.tutorial || lv.id <= 3) lv.noLucky = true;
  }
}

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

// ------------------------------------------------------------------ pass 3: sjeldne figurer (album «Folk in town»)
// Sjeldne figurer dukker av og til opp i påfyllet (engine.js, egen RNG-strøm). De matcher som en vanlig figur av sin
// farge og havner i albumet når de reddes. `chapters` / `goal` sier hvor de kan dukke opp (engine.rarePoolFor):
// en sjelden figur er med hvis banen er i ett av kapitlene ELLER har et mål av typen `goal`. Tour: alle.
// says (pass 8) = figuren selv, i første person (kortet i byen viser det i anførselstegn)
export const RARES = [
  { id: 'gus', name: 'Grandpa Gus', title: 'Tells the longest stories', color: 2, chapters: [1, 2], look: 'grandpa', says: 'I tell the longest stories. This is the short version.', hint: 'Takes his walks in the first chapters' },
  { id: 'bo', name: 'Baby Bo', title: 'Rides along in a carrier', color: 4, goal: 'wake', look: 'baby', says: 'Goo. (That means thank you.)', hint: 'Often seen near sleepers' },
  { id: 'twins', name: 'Tik & Tak', title: 'Always two of them', color: 1, goal: 'chain', look: 'twins', says: 'There are two of us. No, wait – yes. Two.', hint: 'Loves levels with chains' },
  { id: 'pip', name: 'Chef Crumble', title: 'Bakes for the circus', color: 0, chapters: [3], look: 'chef', says: 'I bake for the circus. The lions prefer éclairs.', hint: 'Appears in chapter 3' },
  { id: 'bea', name: 'Doc Bea', title: 'Makes house calls', color: 0, chapters: [4, 5], look: 'doctor', says: 'I make house calls. Mostly for cake.', hint: 'Checks on sleepy and stubborn folks (chapters 4–5)' },
  { id: 'spark', name: 'Spark', title: 'The town electrician', color: 1, goal: 'crate', look: 'helmet', says: 'I fixed the lamps. All but the one that hums.', hint: 'Shows up where crates are smashed' },
  { id: 'wim', name: 'Captain Wim', title: 'Sails through every door', color: 3, chapters: [7], look: 'captain', says: 'I sail through every door. Knocking is for landlubbers.', hint: 'Appears in chapter 7' },
  { id: 'max', name: 'DJ Max', title: 'Plays at every party', color: 4, chapters: [8], look: 'dj', says: 'I play at every party. Especially the ones I’m not invited to.', hint: 'Appears at the big party (chapter 8)' },
  { id: 'lulu', name: 'Lulu', title: 'Fastest skates in town', color: 3, chapters: [11], goal: 'home', look: 'skates', says: 'I have the fastest skates in town. Stopping is still a work in progress.', hint: 'Rolls with the travellers, skates on Snow Day' },
  { id: 'rose', name: 'Nana Rose', title: 'Grows the flower garden', color: 5, goal: 'paint', look: 'flowerhat', says: 'I grow the flower garden. The bees and I have an agreement.', hint: 'Likes chalked squares' },
  { id: 'hops', name: 'Sir Hops', title: 'A gentleman with a monocle', color: 5, chapters: [9], goal: 'score', look: 'monocle', says: 'One simply must polish one’s monocle before a slide.', hint: 'Appears in chapter 9 and on points boards' },
  { id: 'owl', name: 'Professor Owl', title: 'Knows every odd shape', color: 2, chapters: [10], goal: 'guard', look: 'professor', says: 'I know every odd shape. That cloud is a dodecahedron.', hint: 'Appears in chapter 10 and near guards' },
];

// ------------------------------------------------------------------ pass 3: mestring (tre valgfrie oppgaver per bane)
// Deterministisk fra banens id: én «stil»-oppgave (uten angre / uten hjelpemidler / raskt) og to «bragder» som passer
// banen. engine.masteryDone(state) sjekker dem; store.recordMastery lagrer medaljene.
// Ids: noUndo, noBoosters, fastWin (n = runder til overs), superCombo, perfectRound, chain3 (n kjeder i alt),
// bigRound (redd n i én runde), squares3 (n kvadrater i én runde), conductor (lag en Conductor), specials (n spesialer).
function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
function rngOf(seed) {
  let a = hashStr(String(seed)) | 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: n => Math.floor(next() * n), pick: arr => arr[Math.floor(next() * arr.length)] };
}
// Pass 5: ingen medaljer på bane 1–3 (opplæring, `noMastery`), ingen «gratis» oppgaver (noBoosters er tatt ut av
// utvalget; perfectRound bare med 4+ skyv), og oppgaver som passer banen: vekk n sovende / smadre 2 kasser / få 2
// reisende hjem / smelte 2 snømenn / sende 2 vakter av vakt i én runde, send n figurer ut dørene, bare rader eller bare
// kolonner, Festparade med n figurer, n superkomboer. Gamle medaljer (også noBoosters) beholdes i lagringen.
export const MASTERY_IDS = ['noUndo', 'noBoosters', 'fastWin', 'superCombo', 'perfectRound', 'chain3', 'bigRound', 'squares3', 'conductor', 'specials',
  'wakeRound', 'crateRound', 'homeRound', 'meltRound', 'guardRound', 'doorOut', 'onlyRows', 'onlyCols', 'parade', 'combo2'];
export function masteryText(t) {
  switch (t.id) {
    case 'noUndo': return 'Win without Undo';
    case 'noBoosters': return 'Win with no boosters';
    case 'fastWin': return `Win with ${t.n} rounds to spare`;
    case 'superCombo': return 'Make a super combo';
    case 'perfectRound': return t.n > 1 ? `Play ${t.n} perfect rounds` : 'Play a perfect round';
    case 'chain3': return `Make ${t.n} chains`;
    case 'bigRound': return `Rescue ${t.n} in one round`;
    case 'squares3': return `Make ${t.n} squares in one round`;
    case 'conductor': return 'Make a Conductor';
    case 'specials': return `Make ${t.n} special figures`;
    case 'wakeRound': return `Wake ${t.n} sleepers in one round`;
    case 'crateRound': return `Smash ${t.n} crates in one round`;
    case 'homeRound': return `Get ${t.n} travellers home in a round`;
    case 'meltRound': return `Melt ${t.n} snowmen in one round`;
    case 'guardRound': return `Send ${t.n} guards off in one round`;
    case 'doorOut': return `Send ${t.n} figures out the doors`;
    case 'onlyRows': return 'Win sliding only rows';
    case 'onlyCols': return 'Win sliding only columns';
    case 'parade': return `Victory Parade of ${t.n}+`;
    case 'combo2': return `Make ${t.n} super combos`;
  }
  return t.id;
}
// cellene som kan spilles (uten void)
function liveCells(level) {
  const N = level.N | 0;
  if (!level.layout) return N * N;
  let n = 0; for (const row of level.layout) for (const tok of String(row).trim().split(/\s+/)) if (tok !== '#') n++;
  return n;
}
// antall brikker med en modifikator i layouten ('z', 'k', 'g', 'm', 'h')
function countMod(level, ch) {
  let n = 0;
  for (const row of level.layout ?? []) for (const tok of String(row).trim().split(/\s+/)) if (new RegExp(`^[0-9]?${ch}\\**$`).test(tok)) n++;
  return n;
}
// Hvilke oppgaver som passer en bane: {style, fit, feats, z, k, gd, sm, doorLines}
function medalPools(level) {
  const goals = new Set((level.goals ?? []).map(g => g.type));
  const can = k => !level.noSpecials && (!level.specials || level.specials.includes(k));
  const sp = !level.noSpecials, rounds = level.rounds | 0, moves = level.moves | 0;
  const sr = level.starRounds;
  const style = ['noUndo'];
  if (rounds >= 6 && Array.isArray(sr) && rounds - 2 >= sr[1]) style.push('fastWin');
  // oppgaver som passer akkurat denne banen
  const fit = [];
  const z = countMod(level, 'z'), k = countMod(level, 'k'), gd = countMod(level, 'g'), sm = countMod(level, 'm');
  if (z >= 3) fit.push('wakeRound');
  if (k >= 2) fit.push('crateRound');
  if (goals.has('home') && (level.travellers?.total | 0) >= 3) fit.push('homeRound');
  if (sm >= 2) fit.push('meltRound');
  if (gd >= 2) fit.push('guardRound');
  const doorLines = (level.doors?.rows?.length | 0) + (level.doors?.cols?.length | 0);
  if (doorLines > 0) fit.push('doorOut');
  if (sp && level.teach === 'combo') fit.push('combo2');
  const feats = [];
  if (sp) feats.push('superCombo');
  if (can('conductor')) feats.push('conductor');
  if (sp && !goals.has('special') && !goals.has('square')) feats.push('specials');   // ruter lager akrobater av seg selv
  if (sp && moves >= 2 && rounds >= 6 && !level.hard) feats.push('parade');            // toppbaner vinnes sjelden tidlig
  if (moves >= 4) feats.push('perfectRound');
  if (!goals.has('chain') && !goals.has('link') && level.N >= 6 && moves >= 2 && (level.maxLen | 0) >= 2 && rounds >= 6 && (level.C | 0) <= 5) feats.push('chain3');
  feats.push('bigRound');
  if (level.N >= 6 && (goals.has('square') || (level.C | 0) <= 4)) feats.push('squares3');
  if (!level.doors && !level.hard && !goals.has('home') && !goals.has('square') && !level.layout?.some(r => /[kg#]/.test(r))) feats.push(hashStr(`axis:${level.id}`) % 2 ? 'onlyRows' : 'onlyCols');
  return { style, fit, feats, z, k, gd, sm, doorLines };
}
// Pass 8: oppgavene før pass 8, per bane og Tour-stopp 1–120 (bokstav = plass i MASTERY_IDS). store.carryMedals flytter en
// medalje på en oppgave som er borte til oppgaven som overtok plassen. Skal aldri endres.
export const V10_MEDALS = Object.fromEntries(('4:agi 5:aij 6:cis 7:agq 8:cgr 9:afi 10:adg 11:adg 12:ads 13:cit 14:aik 15:ahk 16:cfk 17:cfi 18:adj 19:cik 20:ajl 21:ahl 22:agl 23:cfl 24:adp 25:ajp 26:agp 27:cdk 28:cjl 29:cgk 30:cjp 31:adj 32:cdm 33:cir 34:cds 35:aem 36:cdm 37:chj 38:cfm 39:ajo 40:cfg 41:cms 42:afo 43:ais 44:adn 45:ajq 46:adn 47:cik 48:afn t1:cfi t2:adj t3:agk t4:cgh t5:cil t6:agi t7:cgl t8:agm t9:cgh t10:cfo t11:adh t12:ago t13:adg t14:cdj t15:cdf t16:cij t17:ajq t18:agi t19:cdk t20:agj t21:akr t22:agj t23:cgl t24:cms t25:ahp t26:agm t27:adi t28:aio t29:cds t30:adj t31:cdp t32:cgs t33:cdg t34:aei t35:cik t36:ade t37:ckq t38:cej t39:afl t40:cjm t41:agi t42:ajn t43:ain t44:adn t45:afn t46:agi t47:agn t48:anq t49:adn t50:cin t51:afs t52:adp t53:agn t54:cgp t55:cjl t56:aip t57:ajl t58:afm t59:adp t60:ago t61:ajr t62:ago t63:adf t64:cdi t65:afp t66:ces t67:agn t68:agj t69:cdk t70:cfg t71:cgk t72:agj t73:adn t74:afm t75:aip t76:adm t77:aeh t78:ago t79:anq t80:agj t81:adi t82:aiq t83:adj t84:adj t85:ajk t86:agj t87:ajn t88:cgq t89:cjl t90:cgm t91:cdl t92:cfm t93:agn t94:ado t95:cdg t96:ago t97:aep t98:cij t99:ajn t100:agi t101:adj t102:anr t103:ajn t104:aen t105:cgn t106:agi t107:aen t108:adn t109:agn t110:adn t111:cfp t112:ado t113:adn t114:aip t115:afg t116:cdp t117:cip t118:aip t119:adn t120:agi').split(' ').map(x => { const [k, v] = x.split(':'); return [k.replace('t', 'tour-'), [...v].map(c => MASTERY_IDS[c.charCodeAt(0) - 97])]; }));
// Pass 8: «Win without Undo» straffer utforsking – nå bare på åtte baner. De andre oppgavene på banen er de samme som før.
const NO_UNDO = 'noUndo';
export const MASTERY_SET = {
  4: ['fastWin', 'bigRound', 'squares3'], 5: ['noUndo', 'bigRound', 'specials'], 6: ['fastWin', 'superCombo', 'parade'], 7: ['superCombo', 'bigRound', 'squares3'],
  9: ['superCombo', 'chain3', 'conductor'], 11: ['superCombo', 'bigRound', 'specials'], 12: ['superCombo', 'chain3', 'parade'], 15: ['bigRound', 'squares3', 'wakeRound'],
  18: ['superCombo', 'perfectRound', 'specials'], 21: ['squares3', 'specials', 'crateRound'], 22: ['superCombo', 'bigRound', 'crateRound'],
  24: ['superCombo', 'perfectRound', 'doorOut'], 25: ['conductor', 'specials', 'doorOut'], 35: ['superCombo', 'perfectRound', 'homeRound'],
  42: ['chain3', 'conductor', 'guardRound'], 43: ['superCombo', 'conductor', 'parade'], 44: ['superCombo', 'perfectRound', 'meltRound'],
  46: ['superCombo', 'conductor', 'meltRound'], 48: ['superCombo', 'chain3', 'meltRound'],
};
// Tour: oppgavene hører til stoppet, ikke til vrien man velger (tourLevel(n) uten valg avgjør). «Win without Undo» bare på det
// åttende stoppet i en region; en oppgave som ikke lenger passer stoppet, byttes med en som gjør det.
const TOUR_MEDALS = new Map();
function tourMedals(n) {
  if (TOUR_MEDALS.has(n)) return TOUR_MEDALS.get(n);
  const lv = tourLevel(n), p = medalPools(lv), all = [...p.style, ...p.fit, ...p.feats], r = rngOf(`mastery:tour-${n}`);
  const take = (list, k) => { const a = list.slice(), out = []; while (a.length && out.length < k) out.push(a.splice(r.int(a.length), 1)[0]); return out; };
  let ids = V10_MEDALS[`tour-${n}`]?.slice();
  if (!ids) { ids = [...take(p.style, 1), ...take(p.fit, 1)]; ids.push(...take(p.feats.filter(id => !ids.includes(id)), 3 - ids.length)); }
  const keepNoUndo = (n - 1) % TOUR_REGION_SIZE === 7 && !lv.noUndo;
  const ok = id => (id === NO_UNDO ? keepNoUndo : all.includes(id));
  const used = new Set(ids.filter(ok)), r2 = rngOf(`medal8:${n}`);
  ids = ids.map(id => {
    if (ok(id)) return id;
    const pool = [...p.fit, ...p.feats.filter(x => x !== 'onlyRows' && x !== 'onlyCols')].filter(x => !used.has(x) && (x !== 'chain3' || lv.moves >= 3));   // to skyv per runde: nesten aldri kjeder
    const pick = pool.length ? pool[r2.int(pool.length)] : ['bigRound', 'superCombo', 'conductor', 'specials'].find(x => !used.has(x));
    used.add(pick); return pick;
  });
  if (TOUR_MEDALS.size > 400) TOUR_MEDALS.clear();
  TOUR_MEDALS.set(n, ids);
  return ids;
}
export function masteryFor(level) {
  if (!level || level.daily || level.noMastery) return [];
  const cells = liveCells(level), rounds = level.rounds | 0, moves = level.moves | 0;
  const { z, k, gd, sm, doorLines } = medalPools(level);
  const ids = (level.tour ? tourMedals(level.tour) : MASTERY_SET[level.id] ?? V10_MEDALS[level.id] ?? ['superCombo', 'bigRound', 'specials']).slice();
  const order = id => MASTERY_IDS.indexOf(id);
  return ids.sort((a, b) => order(a) - order(b)).map(id => {
    const t = { id };
    if (id === 'fastWin') t.n = 2;
    if (id === 'chain3') t.n = 3;
    if (id === 'bigRound') t.n = Math.max(10, Math.round(cells * ((level.C | 0) <= 4 ? 0.65 : BIG_ROUND_FACTOR) / 5) * 5);
    if (id === 'squares3') t.n = level.N >= 7 && moves >= 2 ? 3 : 2;
    if (id === 'specials') t.n = Math.max(4, Math.round(rounds * moves * (level.maxLen | 1) * 0.17));   // etter «skyvkraft»
    if (id === 'wakeRound') t.n = z <= 6 ? z : Math.round(z / 2);   // få sovere: alle på én gang
    if (id === 'crateRound') t.n = k <= 3 ? k : Math.ceil(k * 0.66);
    if (id === 'meltRound') t.n = sm >= 4 ? 3 : 2;
    if (id === 'guardRound') t.n = gd >= 4 ? 3 : 2;
    if (id === 'homeRound') t.n = 2;
    if (id === 'combo2') t.n = 3;
    if (id === 'doorOut') t.n = Math.max(3, Math.min(20, Math.round(doorLines * rounds * 0.3)));
    if (id === 'parade') t.n = Math.min(10, moves * 2);
    if (MASTERY_N[level.id]?.[id] != null) t.n = MASTERY_N[level.id][id];   // pass 6: finjustert på det ekte brettet
    t.text = masteryText(t);
    return t;
  });
}
export const BIG_ROUND_FACTOR = 0.5;
// (Pass 8: MASTERY_PIN er borte – alle oppgavene er nå låst i V10_MEDALS/MASTERY_SET.)
// Pass 6: terskler per bane der formelen ble gratis (> 95 % av bot-seirene) eller nesten umulig (< 4 %) etter
// omkalibreringen på det ekte brettet. Bare tallet endres – oppgavene (id-ene) er de samme, så ingen mister medaljer.
export const MASTERY_N = { 7: { bigRound: 30, squares3: 3 }, 9: { chain3: 2 }, 18: { specials: 13 }, 21: { crateRound: 6, specials: 8 }, 23: { chain3: 2, crateRound: 7 }, 27: { wakeRound: 2 },
  29: { bigRound: 42 }, 35: { perfectRound: 3 }, 44: { perfectRound: 2 }, 37: { squares3: 2 }, 40: { bigRound: 28, chain3: 2 }, 42: { chain3: 2 },
  // pass 7 (D): etter omkalibreringen (nye skyv-former, festbrett med tre farger)
  31: { specials: 14 }, 38: { chain3: 2 }, 48: { chain3: 2 } };

// ------------------------------------------------------------------ pass 6: Rollos rekord (par)
// parFor(level) -> 3★-runden (starRounds[1]) eller null (dagens brett / uten starRounds). isRolloLevel: kronebaner og
// Tour-stopp, der Ringmaster Rollo «har gjort det» på par. rolloLine(level) -> kort tekst for intro/kart.
export const ROLLO = 'Ringmaster Rollo';
export function parFor(level) {
  const sr = level?.starRounds;
  return !level || level.daily || !Array.isArray(sr) ? null : sr[1] | 0 || null;
}
// Pass 8: én sannhet for stjernerundene (motorens starsFor/starRules, store og UI): siste runde å vinne i for 3 og 2
// stjerner -> {three, two} | null (dagens brett / uten starRounds).
export function starTargets(level) {
  const sr = level?.starRounds;
  if (!level || level.daily || !Array.isArray(sr)) return null;
  return { three: sr[1] | 0, two: sr[0] | 0 };
}
export const isRolloLevel = level => !!(level && !level.daily && (level.hard || level.tour) && parFor(level));
export function rolloLine(level, best = null) {
  const p = parFor(level); if (!p) return '';
  const mine = best > 0 ? ` Your best: round ${best}.` : '';
  return best > 0 && best <= p ? `You beat Rollo’s round ${p} – in round ${best}!` : `Ringmaster Rollo did this in round ${p}. Bet you can’t!${mine}`;
}

// ------------------------------------------------------------------ pass 3: The Tour (endeløse stopp etter bane 42)
// tourLevel(n) er deterministisk fra n. Målene roterer (TOUR_GOALS, forskjøvet per blokk på 5), brettformer (void) og
// hindringer varierer, og vanskeligheten stiger rolig med en sagtann: stopp 1–4 i hver blokk blir litt tyngre, og
// hvert 5. stopp er et «festival stop» (større brett, to mål, `festival: true`, `hard: true`, kiste som premie i
// store.recordTour). Etter festivalen starter neste blokk lettere igjen. Rampen flater ut etter stopp 40.
// Kalibrert med botene i levels.verify.mjs (--tour): «Menneske» vinner vanlige stopp ~70–90 %, festivaler ~50–70 %.
export const TOUR_GOALS = ['rescue', 'paint', 'wake', 'score', 'crate', 'home', 'square', 'guard', 'special', 'chain'];
// Pass 5: Touren er en reise gjennom regioner à 10 stopp (8 vanlige + 2 festivaler). Hver region har egne stedsnavn
// (ingen navn gjentas innen en region), egne festivaler med en suvenir hver, og en «vri» (twist) for skyvene:
// null (som før), 'piggy' (sparegris: ubrukte skyv spares, bank 2), 'long' (få, lange skyv: 2×3 / 1×4),
// 'short' (mange korte: 4×1 på de fleste stoppene), 'windy' (dører på en linje), 'snow' (Frosty Hills, alt er snødekt; fra stopp 41).
// Etter seks regioner (60 stopp) starter runden på nytt med samme regioner (lap 2, 3 …).
export const TOUR_REGION_SIZE = 10;
export const TOUR_REGIONS = [
  { id: 'seaside', name: 'Seaside', twist: null, twistName: '', twistText: '',
    places: ['Pebble Beach', 'Puddle Bridge', 'Lighthouse Point', 'Cherry Docks', 'Foggy Harbour', 'Kite Meadow', 'Snail Station', 'Shell Cove'],
    festivals: [{ name: 'Kite Festival', souvenir: 'kite', item: 'Paper Kite' }, { name: 'Lantern Festival', souvenir: 'lantern', item: 'Paper Lantern' }] },
  { id: 'orchard', name: 'Orchard Valley', twist: 'piggy', twistName: 'Piggy bank', twistText: 'Unused slides are saved for the next round.',
    places: ['Apple Orchard', 'Honey Farm', 'Pumpkin Patch', 'Mossy Mill', 'Windmill Hill', 'Cocoa Corner', 'Maple Lane', 'Teapot Square'],
    festivals: [{ name: 'Harvest Fair', souvenir: 'pumpkin', item: 'Prize Pumpkin' }, { name: 'Pancake Parade', souvenir: 'pancakes', item: 'Golden Pancake Pan' }] },
  { id: 'mountains', name: 'Misty Mountains', twist: 'long', twistName: 'Long slides', twistText: 'Fewer slides, but each one goes further.',
    places: ['Owl Woods', 'Goat Ridge', 'Echo Pass', 'Pinewood Lodge', 'Rainbow Steps', 'Cloud Bridge', 'Marmot Meadow', 'Summit Hut'],
    festivals: [{ name: 'Balloon Race', souvenir: 'balloon', item: 'Hot-Air Balloon' }, { name: 'Firefly Fair', souvenir: 'firefly', item: 'Firefly Jar' }] },
  { id: 'oldtown', name: 'Old Town', twist: 'short', twistName: 'Short slides', twistText: 'Lots of little one-step slides.',
    places: ['Clocktower Street', 'Button Market', 'Lantern Row', 'Muffin Gate', 'Sleepy Hollow', 'Cobble Court', 'Bell Alley', 'Hatter Lane'],
    festivals: [{ name: 'Music Night', souvenir: 'gramophone', item: 'Gramophone' }, { name: 'Circus Week', souvenir: 'circusflag', item: 'Circus Flag' }] },
  { id: 'frost', name: 'Frosty Hills', twist: 'snow', twistName: 'Snow everywhere', twistText: 'Everything is snowed in.',
    places: ['Frosty Lane', 'Sledge Hill', 'Icicle Bridge', 'Snowball Square', 'Mitten Market', 'Pinecone Park', 'Cocoa Cabin', 'Igloo Inn'],
    festivals: [{ name: 'Snow Carnival', souvenir: 'snowglobe', item: 'Snow Globe' }, { name: 'Ice Lantern Night', souvenir: 'icelantern', item: 'Ice Lantern' }] },
  { id: 'meadows', name: 'Sunny Meadows', twist: 'windy', twistName: 'Windy doors', twistText: 'Doors on some lines – what slides out is gone.',
    places: ['Daisy Field', 'Bumblebee Bend', 'Picnic Hill', 'Willow Pond', 'Ladybug Lane', 'Sunflower Row', 'Duckling Dock', 'Clover Corner'],
    festivals: [{ name: 'Midsummer Dance', souvenir: 'maypole', item: 'Little Maypole' }, { name: 'Flower Parade', souvenir: 'flowercart', item: 'Flower Cart' }] },
];
// Alle suvenirer (én per festival), i reiserekkefølge: {id, item, festival, region}
export const TOUR_SOUVENIRS = TOUR_REGIONS.flatMap(R => R.festivals.map(f => ({ id: f.souvenir, item: f.item, festival: f.name, region: R.id })));
// -> {id, name, twist, twistText, index (0..5), lap (1, 2 …), first, last (stoppnummer), places, festivals}
export function tourRegion(n) {
  n = Math.max(1, Math.floor(+n) || 1);
  const k = Math.floor((n - 1) / TOUR_REGION_SIZE), index = k % TOUR_REGIONS.length, lap = Math.floor(k / TOUR_REGIONS.length) + 1;
  const R = TOUR_REGIONS[index];
  // Frosty Hills før stopp 41 (finnes ikke: regionen er stopp 41–50 i første runde) – twist bare fra TOUR_SNOW_FROM
  return { id: R.id, name: lap > 1 ? `${R.name} (lap ${lap})` : R.name, twist: R.twist, twistName: R.twistName, twistText: R.twistText, index, lap,
    first: k * TOUR_REGION_SIZE + 1, last: (k + 1) * TOUR_REGION_SIZE, places: R.places.slice(), festivals: R.festivals.map(f => ({ ...f })) };
}
// Navn og festival for stopp n: vanlige stopp får regionens steder i en fast, stokket rekkefølge (ingen gjentak i
// regionen); festivalene (stopp 5 og 10 i regionen) får regionens to festivaler.
function tourStopName(n) {
  const R = tourRegion(n), i = (n - 1) % TOUR_REGION_SIZE;
  if (i % 5 === 4) return { name: R.festivals[i === 4 ? 0 : 1].name, festival: R.festivals[i === 4 ? 0 : 1] };
  const order = R.places.map((p, j) => [hashStr(`place:${R.id}:${R.lap}:${j}`), p]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  return { name: order[i < 4 ? i : i - 1], festival: null };
}
const TOUR_INTRO = {
  rescue: c => `The ${COLOR_WORDS[c]} crew is waiting. Rescue them!`,
  paint: () => 'Chalk every square of this stop for the welcome party.',
  wake: () => 'The whole stop overslept. Match next to the sleepers to wake them.',
  score: () => 'The locals want a show. Score big!',
  crate: () => 'Crates everywhere! Match next to them to smash them open.',
  home: () => 'Travellers want to get home. Bring them to the bottom row.',
  square: () => 'The plaza loves squares. Make lots of them!',
  guard: () => 'Guards block the rows. Match next to them so they go off duty.',
  special: () => 'Show off your tricks: make special figures!',
  chain: () => 'Line up matches end to end – chains hold this stop together.',
  snow: () => 'Snowed in! Match on the snowy squares to sweep them clear.',
};
export const COLOR_WORDS = ['red', 'yellow', 'green', 'blue', 'purple', 'orange'];
// void-mønstre ('#'), N = 7 og 8
const TOUR_SHAPES = {
  7: [
    ['. . . . . . .', '. . . . . . .', '. . # # # . .', '. . # # # . .', '. . # # # . .', '. . . . . . .', '. . . . . . .'],
    ['# . . . . . #', '. . . . . . .', '. . . . . . .', '. . . . . . .', '. . . . . . .', '. . . . . . .', '# . . . . . #'],
    ['# # . . . # #', '# . . . . . #', '. . . . . . .', '. . . . . . .', '. . . . . . .', '# . . . . . #', '# # . . . # #'],
    ['. . . . . . .', '. . . . . . .', '# . . . . . #', '# # . . . # #', '# . . . . . #', '. . . . . . .', '. . . . . . .'],
    ['. . . . . . .', '. . . . . . .', '. . . . . . .', '. . . # . . .', '. . . . . . .', '. . . . . . .', '. . . . . . .'],
  ],
  8: [
    ['# . . . . . . #', '. . . . . . . .', '. . . . . . . .', '. . . # # . . .', '. . . # # . . .', '. . . . . . . .', '. . . . . . . .', '# . . . . . . #'],
    ['# # . . . . # #', '# . . . . . . #', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '# . . . . . . #', '# # . . . . # #'],
    ['. . . . . . . .', '. # . . . . # .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. # . . . . # .', '. . . . . . . .'],
  ],
};
// Fremgang per runde som «Menneske» når i 80 % av spillene (20-persentilen), målt med botene på 7×7, 5 farger,
// 3 skyv à 2 (måleskript: rundefremgang med uendelige mål). Skaleres med brettstørrelse (celler/49)^0.7, farger og skyv.
// RATIO = God spiller (median) / Menneske (20-pst.), brukes til stjernerundene.
export const TOUR_RATES = { rescue: 3.4, score: 470, square: 1.7, special: 2.0, chain: 0.33, paint: 5.5, home: 0.42 };
const TOUR_RATIO = { rescue: 1.45, score: 1.45, square: 1.6, special: 1.45, chain: 3.4, paint: 1.7, home: 1.35 };
// Finjustering per stopp for 1–60 (pass 7: kalibrert på nytt mot regionrampen ≈ 90 → 75 %, festivaler ≈ 60 %; med botene: [mål-faktor, stjerne-forskyvning, [r2, r3]?, runder?, brett-variant?]);
// senere stopp bruker modellen alene (samme fordeling). Pass 6: kalibrert på det EKTE brettet (stoppets eget frø, nytt påfyll
// per forsøk) med scratch-skriptet tourtune.mjs; brett-variant v gir frøet `tour-n-v<v>`. Sjekket av levels.verify.mjs --tour.
export const TOUR_TUNE = { 1: [1.13, 0, [5, 4]], 2: [1.396, 0, [3, 2]], 3: [1.134, 0, [5, 4]], 4: [1.055, 0, [4, 3], 8, 1], 5: [1.095, 0, [7, 6], 8, 2], 6: [0.98, 0, [5, 4], 7], 7: [1.134, 0, [4, 3], 6], 8: [1.325, 0, [6, 5], undefined, 1], 9: [0.803, 0, [5, 4], 7], 10: [1.26, 0, [8, 7], undefined, 2], 11: [0.922, 0, [4, 3], 6, 2], 12: [1.055, 0, [3, 2], 4], 13: [0.803, 0, [4, 3]], 14: [0.98, 0, [3, 2], 7], 15: [1.113, 0, [8, 7]], 16: [1.317, 0, [4, 3], 9, 6], 17: [1.055, 0, [4, 3], 5], 18: [1.771, 0, [4, 3], undefined, 3], 19: [0.98, 0, [6, 5], 7, 2], 20: [1.018, 0, [9, 8], 10], 21: [1.136, 0, [5, 4], 7, 1], 22: [1.317, 0, [5, 4], 6, 1], 23: [1.1, 0, [5, 4], 7], 24: [1.348, 0, [5, 4], 6], 25: [0.995, 0, [8, 7]], 26: [1.527, 0, [5, 4], undefined, 2], 27: [0.729, 0, [5, 4], 6, 3], 28: [1.18, 0, [5, 4], 6, 2], 29: [1.055, 0, [7, 6], 9], 30: [1.418, 0, [8, 7], 10], 31: [0.9, 0, [5, 4], 8, 3], 32: [0.98, 0, [3, 2], 8], 33: [0.93, 0, [5, 4], undefined, 3], 34: [0.609, 0, [3, 2], 4, 3], 35: [1.578, 0, [8, 7]], 36: [1.118, 0, [3, 2], 6], 37: [1.042, 0, [5, 4], undefined, 1], 38: [1.077, 0, [6, 5]], 39: [0.971, 0, [6, 5], undefined, 3], 40: [0.98, 0, [8, 7], 11, 5], 41: [0.403, 0, [3, 2], 4], 42: [0.74, 0, [4, 3], undefined, 3], 43: [1.223, 0, [5, 4], 6], 44: [1, 0, [4, 3]], 45: [0.798, 0, [5, 4], undefined, 2], 46: [1.771, 0, [4, 3], undefined, 1], 47: [0.349, 0, [4, 3]], 48: [0.403, 0, [3, 2], 4, 5], 49: [0.629, 0, [4, 3], 6], 50: [0.74, 0, [5, 4], undefined, 6], 51: [1.136, 0, [5, 4], undefined, 1], 52: [1.771, 0, [4, 3], undefined, 3], 53: [0.629, 0, [3, 2], 4, 6], 54: [0.944, 0, [7, 6], 10, 2], 55: [1.316, 0, [8, 7]], 56: [0.9, 0, [5, 4], 8, 4], 57: [1.45, 0, [6, 5], 7], 58: [0.78, 0, [4, 3], 7], 59: [1.4, 0, [4, 3], 6, 1], 60: [1.771, 0, [5, 4], undefined, 1], 61: [1.234, 0, [3, 2]], 62: [1.118, 0, [4, 3]], 63: [0.962, 0, [5, 4]], 64: [1.048, 0, [4, 3]], 65: [1.04, 0, [8, 7]], 66: [1.048, 0, [3, 2]], 67: [1.543, 0, [4, 3]], 68: [1.25, 0, [4, 3], undefined, 2], 69: [1.11, 0, [4, 3]], 70: [1.1, 0, [7, 6]], 71: [1.05, 0, [5, 4]], 72: [1.113, 0, [6, 5]], 73: [0.988, 0, [4, 3]], 74: [1.021, 0, [4, 3]], 75: [0.846, 0, [7, 6]], 76: [1.207, 0, [4, 3]], 77: [0.88, 0, [5, 4]], 79: [0.452, 0, [4, 3]], 80: [1.07, 0, [6, 5]], 81: [0.324, 0, [4, 3]], 78: [1.058, 0, [4, 3]], 82: [1.31, 0, [4, 3]], 83: [1.089, 0, [6, 5]], 84: [1, 0, [4, 3]], 85: [1.23, 0, [8, 7]], 86: [1.029, 0, [4, 3]], 87: [1.306, 0, [3, 2]], 88: [0.819, 0, [7, 6]], 89: [0.79, 0, [6, 5]], 90: [0.868, 0, [6, 5]], 91: [1.543, 0, [6, 5]], 92: [1.08, 0, [5, 4]], 93: [0.632, 0, [3, 2]], 94: [0.894, 0, [4, 3]], 95: [1.1, 0, [8, 7]], 96: [0.92, 0, [4, 3]], 97: [0.861, 0, [5, 4]], 98: [1.638, 0, [3, 2], undefined, 1], 99: [1.234, 0, [4, 3]], 100: [1.817, 0, [5, 4]], 101: [0.632, 0, [4, 3]], 102: [0.79, 0, [3, 2]], 103: [0.565, 0, [4, 3]], 104: [1.234, 0, [4, 3]], 105: [0.827, 0, [5, 4]], 106: [1.42, 0, [4, 3]], 107: [0.79, 0, [4, 3]], 108: [1.044, 0, [4, 3]], 109: [0.632, 0, [4, 3]], 110: [0.74, 0, [5, 4]], 111: [0.88, 0, [3, 2]], 112: [1.118, 0, [4, 3]], 113: [1.104, 0, [4, 3]], 114: [1.048, 0, [3, 2]], 115: [1.414, 0, [8, 7]], 116: [1.31, 0, [4, 3], undefined, 1], 117: [1.12, 0, [6, 5]], 118: [0.846, 0, [4, 3]], 119: [0.988, 0, [4, 3]], 120: [1.1, 0, [7, 6]], 121: [0.883, 0, [4, 3]], 122: [0.941, 0, [5, 4]], 123: [0.883, 0, [3, 2], undefined, 1], 124: [0.864, 0, [4, 3]], 125: [0.894, 0, [7, 6]], 126: [1.35, 0, [4, 3]], 127: [0.506, 0, [4, 3]], 128: [0.972, 0, [4, 3]], 129: [1.017, 0, [6, 5]], 130: [1.375, 0, [8, 7]], 131: [1.137, 0, [6, 5]], 132: [1.638, 0, [3, 2]], 133: [0.632, 0, [3, 2]], 134: [0.894, 0, [4, 3]], 135: [1.337, 0, [7, 6]], 136: [1.25, 0, [4, 3]], 137: [1.142, 0, [6, 5]], 138: [0.655, 0, [6, 5]], 139: [0.252, 0, [4, 3], undefined, 1], 140: [0.648, 0, [6, 5]], 141: [0.707, 0, [4, 3]], 142: [1.887, 0, [7, 6]], 143: [0.984, 0, [7, 6]], 144: [0.41, 0, [4, 3]], 145: [1.07, 0, [8, 7]], 146: [0.894, 0, [4, 3]], 147: [0.961, 0, [4, 3]], 148: [1.048, 0, [3, 2], undefined, 1], 149: [1.03, 0, [7, 6]], 150: [1.719, 0, [5, 4]] };
// Pass 8: samme finjustering når spilleren velger den andre veien (tourTwistOptions(n)[1]).
export const TOUR_TUNE_ALT = { 2: [1.058, 0, [3, 2], undefined, 1], 3: [1.215, 0, [6, 5], 7], 4: [0.91, 0, [5, 4], 7, 2], 6: [1.134, 0, [5, 4], undefined, 1], 7: [1.136, 0, [5, 4], undefined, 3], 8: [1.134, 0, [5, 4], 6, 1], 9: [0.803, 0, [5, 4], 7], 11: [1.02, 0, [5, 4], 7, 1], 12: [1.223, 0, [5, 4], 7, 2], 13: [1.055, 0, [5, 4], undefined, 1], 14: [0.98, 0, [3, 2], 9, 2], 16: [1.317, 0, [4, 3], 9, 6], 17: [0.954, 0, [5, 4], undefined, 1], 18: [1.022, 0, [4, 3], 4], 19: [1.055, 0, [6, 5], 7, 2], 21: [0.98, 0, [5, 4]], 22: [1.134, 0, [6, 5]], 23: [1.258, 0, [5, 4]], 24: [0.98, 0, [6, 5], 9, 5], 26: [1.317, 0, [5, 4], undefined, 1], 27: [0.72, 0, [8, 7], 9], 28: [1.058, 0, [3, 2], 4, 2], 29: [0.87, 0, [7, 6], undefined, 3], 31: [0.98, 0, [4, 3], 8, 3], 32: [1.058, 0, [3, 2], 7, 3], 33: [1.096, 0, [5, 4]], 34: [0.877, 0, [3, 2], 4, 1], 36: [1.095, 0, [3, 2]], 37: [1.21, 0, [7, 6], 9], 38: [0.98, 0, [5, 4], 9], 39: [1.215, 0, [7, 6]], 41: [1.096, 0, [3, 2], 4], 42: [0.462, 0, [4, 3], undefined, 1], 43: [1.058, 0, [5, 4], 6], 44: [0.729, 0, [4, 3], undefined, 1], 46: [0.803, 0, [4, 3], undefined, 1], 47: [0.542, 0, [3, 2], 4, 3], 48: [0.375, 0, [4, 3]], 49: [0.803, 0, [4, 3]], 51: [1.058, 0, [5, 4]], 52: [1.095, 0, [4, 3], 6, 2], 53: [0.98, 0, [3, 2], 4, 1], 54: [1.04, 0, [6, 5]], 56: [0.954, 0, [5, 4], 7], 57: [1.18, 0, [6, 5], 7, 1], 58: [0.82, 0, [5, 4], 7], 59: [1.771, 0, [4, 3], undefined, 4], 61: [0.632, 0, [4, 3]], 62: [1.118, 0, [4, 3]], 63: [1.076, 0, [5, 4]], 64: [0.838, 0, [3, 2]], 66: [1.31, 0, [4, 3]], 67: [0.768, 0, [4, 3]], 68: [1.118, 0, [3, 2]], 69: [1.142, 0, [6, 5]], 71: [1.388, 0, [5, 4]], 72: [0.712, 0, [4, 3]], 73: [0.79, 0, [4, 3]], 74: [0.966, 0, [5, 4]], 76: [1.207, 0, [4, 3], undefined, 1], 77: [0.787, 0, [5, 4]], 78: [1.057, 0, [4, 3]], 79: [1.543, 0, [4, 3]], 81: [1.38, 0, [4, 3]], 82: [1.31, 0, [4, 3]], 83: [1.439, 0, [6, 5]], 84: [1.057, 0, [3, 2]], 86: [1, 0, [4, 3]], 87: [0.372, 0, [4, 3]], 88: [0.942, 0, [5, 4]], 89: [1.38, 0, [5, 4]], 91: [0.707, 0, [5, 4]], 92: [0.864, 0, [4, 3]], 93: [0.404, 0, [4, 3]], 94: [1.25, 0, [4, 3], undefined, 2], 96: [1.029, 0, [4, 3], undefined, 1], 97: [1.076, 0, [5, 4]], 98: [1.048, 0, [3, 2]], 99: [0.79, 0, [3, 2]], 101: [0.934, 0, [4, 3]], 102: [0.428, 0, [4, 3]], 103: [0.632, 0, [4, 3]], 104: [0.298, 0, [4, 3], undefined, 1], 106: [0.79, 0, [4, 3]], 107: [1.543, 0, [4, 3]], 108: [0.632, 0, [4, 3], undefined, 1], 109: [0.934, 0, [4, 3]], 111: [0.88, 0, [4, 3]], 112: [1.118, 0, [4, 3]], 113: [0.404, 0, [4, 3]], 114: [1.31, 0, [3, 2]], 116: [1.31, 0, [4, 3]], 117: [1.03, 0, [6, 5]], 118: [1, 0, [4, 3]], 119: [0.707, 0, [4, 3]], 121: [0.404, 0, [4, 3]], 122: [1.052, 0, [6, 5]], 123: [0.884, 0, [6, 5]], 124: [0.864, 0, [4, 3]], 126: [1.08, 0, [4, 3]], 127: [0.404, 0, [4, 3]], 128: [0.677, 0, [4, 3]], 129: [1.017, 0, [6, 5]], 131: [1.017, 0, [6, 5]], 132: [1.31, 0, [3, 2]], 133: [0.259, 0, [4, 3]], 134: [1.057, 0, [4, 3]], 136: [1.25, 0, [4, 3]], 137: [1.241, 0, [6, 5]], 138: [0.57, 0, [5, 4]], 139: [0.859, 0, [4, 3]], 141: [0.506, 0, [4, 3]], 142: [1.509, 0, [6, 5]], 143: [0.832, 0, [7, 6]], 144: [0.677, 0, [4, 3]], 146: [0.433, 0, [4, 3]], 147: [1.045, 0, [4, 3]], 148: [1.048, 0, [3, 2]], 149: [1.089, 0, [7, 6]] };
// Pass 9: tabellene har også stopp over 60 (målt med art/review/tune.mjs, lagt inn med apply.py).
// Pass 6: mål-faktor for stopp uten finjustering (pass 7: fra stopp 61; kalibrert på stopp 61–120 mot ≈ 82 % / festival ≈ 60 %), per hovedmål / festival. Motoren ble rausere i pass 6
// («de siste få» skvettes rene, superkombinasjoner teller, L/T-Circus), så modellen alene ga ~95–100 % på snø/maling.
// Kalibrert på det ekte brettet for stopp 41–100 (snitt Menneske: vanlige ~80 %, festivaler ~60 %).
export const TOUR_MODEL_KM = { snow: 0.79, snowFestival: 0.74, festival: 1.1, festivalSquare: 0.8, guard: 1.0, special: 0.91, wake: 1.11, chain: 1.31, rescue: 1.03, paint: 1.0, score: 0.89, crate: 1.38, home: 1.08, square: 0.88 };
// Pass 9: rettelse for stopp uten finjustering, lært av de finjusterte stoppene 61–150 (art/review/fit.mjs): faktorene for
// hovedmål, brettstørrelse, skyv og vri ganges sammen. s = snø, g = mål som måles i ruter (maling, vakt, snø).
const TOUR_FIX = { F: 1.06, N6: 0.91, N6s: 1.21, N7: 0.92, N7s: 1.07, N8: 1.16, N8s: 0.69, chain: 0.91, crate: 0.83, home: 0.95, paint: 1.1, rescue: 1.03, score: 1.03, sl1x4g: 0.69, sl1x5: 0.93, sl2x3: 1.12, sl3x2: 1.04, sl3x2g: 1.11, sl4x1: 0.94, sl4x2: 0.96, sl4x2g: 1.26, sl5x1: 0.93, snow: 0.89, special: 1.11, square: 0.96, twbig: 0.79, twlong5: 0.93, twnoUndo: 1.22, twpairs: 1.1, twpip: 0.97, twpostman: 1.2, twshort5: 0.93, twsix: 0.81, wake: 1.09 };
const tourFix = (main, festival, N, moves, maxLen, sid) => (festival ? ['F'] : [main, `N${N}${main === 'snow' ? 's' : ''}`,
  `sl${moves}x${maxLen}${['guard', 'paint', 'snow'].includes(main) ? 'g' : ''}`, `tw${sid}`]).reduce((a, k) => a * (TOUR_FIX[k] ?? 1), 1);
const OBSTACLE_PARTNER = { wake: 'rescue', crate: 'rescue', guard: 'paint', home: 'rescue' };
// Pass 4: snø-stopp fra stopp 41 (stopp 1–40 er urørt). Ett vanlig stopp per blokk på 5 (plassen roterer) og festivalen
// «Snow Carnival» (hver 10. blokk) blir snødekte: mål `snow` (alle snødekte celler), noen snømenn, `winter: true`.
export const TOUR_SNOW_FROM = 41;
// Andel snødekte celler (vanlige stopp / festival) og runder – kalibrert med botene (scratch-skriptet tourcal), samme
// mål som de andre stoppene: Menneske ~70–90 %, festival ~50–70 %.
export const TOUR_SNOW = { frac: { 6: 0.54, 7: 0.5, 8: 0.68 }, fracDiff: 0.04, deep: 0.15, deepDiff: 0.3, men: [1, 3], slack: 0, R: 5 };   // pass 6: slack 0.1 → 0 («de siste få» skvettes rene nå)
// Pass 5: i Frosty Hills (twist 'snow', stopp 41–50, 101–110 …) er alle stopp snødekte, festivalene også. Ellers fra
// stopp 41: ett vanlig stopp per blokk på 5 (plassen roterer). Festivaler utenfor Frosty Hills har aldri snø, så
// «Snow Carnival» er alltid snødekt.
export const isTourSnowStop = n => {
  n = Math.floor(+n) || 0;
  if (n < TOUR_SNOW_FROM) return false;
  if (tourRegion(n).twist === 'snow') return true;
  const block = Math.floor((n - 1) / 5), pos = (n - 1) % 5;
  return pos !== 4 && pos === block % 4;
};
// Skyv-ressursen per vri (pass 5), og hvor mye fremgang per runde den gir sammenlignet med 3×2 (målt med botene).
export const TOUR_SLIDES = { '3x2': 1, '2x3': 0.85, '1x4': 0.6, '4x1': 0.8, '5x1': 0.9,
  // pass 7: stoppets vri (1×5, 5×1, «No Undo» = +1 skyv) – grove startverdier, D kalibrerer
  '1x5': 0.66, '4x2': 1.15, '3x3': 1.08, '2x4': 0.72, '6x1': 1.0 };
// ------------------------------------------------------------------ pass 7: stoppets vri (idé #17)
// Hvert vanlige stopp fra TOUR_TWIST_FROM trekker én vri fra en kortstokk med egen RNG (`stoptwist:<region>`), så de 8
// vanlige stoppene i en region får 8 ulike vrier. En vri som ikke passer stoppet (f.eks. seks farger på et kvadrat-stopp,
// skyv-vri i en region som alt endrer skyvene, Pip med dører) blir «No Undo». level.twist = {id, name, text};
// regionens vri heter nå level.regionTwist (streng). Vriene bruker bare ting som finnes: 8×8, 6 farger, 1×5 og 5×1,
// to spesialer side om side, «No Undo, +1 slide», Pip og Postmannen.
export const TOUR_TWIST_FROM = 2;
export const TOUR_TWISTS = {
  big: { name: 'Big board', text: 'An 8×8 board – room for big plans.' },
  six: { name: 'Six colours', text: 'Six colours instead of five – matches are rarer, so plan ahead.' },
  long5: { name: 'One long slide', text: 'One slide per round, but it can go five steps.' },
  short5: { name: 'Five little slides', text: 'Five one-step slides per round.' },
  pairs: { name: 'Best friends', text: 'Two special figures start side by side – set off a super combo!' },
  noUndo: { name: 'No Undo', text: 'No Undo at this stop – but you get one extra slide every round.' },
  pip: { name: 'Pip is loose', text: 'Pip the Mischief Kid swaps places every round. Match next to him twice to catch him!' },
  postman: { name: 'Postman', text: 'The Postman is already on the board – match him and he delivers where you need it.' },
  // pass 8: to nøytrale vrier (bare som reserve og som det andre veivalget)
  piggy: { name: 'Piggy bank', text: 'Slides you don’t use (up to two) wait in the piggy bank for the next round.' },
  three: { name: 'Three colours', text: 'Only three colours today – everything matches, and there are more to rescue.' },
};
const TWIST_DECK = ['big', 'six', 'long5', 'short5', 'pairs', 'noUndo', 'pip', 'postman'];
// Rampe per region (pass 7): målene vokser fra første til siste vanlige stopp i regionen (Menneske ≈ 90 → 75 %).
export const TOUR_REGION_RAMP = [1.0, 1.15];
// Pass 8: det vi vet om stoppet før noe trekkes: hovedmål, farger, regionens vri og dører.
export const TOUR_REGION1_LAST = 10;
// Region 1 i første runde åpner etter kapittel 5 og bruker bare mål og hindringer derfra (ingen kritt, kasser, reisende, vakter,
// dører, hull i brettet eller Postmann). Senere regioner følger TOUR_GOALS.
export const TOUR_GOALS_R1 = ['rescue', 'chain', 'wake', 'score', 'special', 'score', 'special', 'wake', 'square', 'rescue'];
function stopFacts(n) {
  const block = Math.floor((n - 1) / 5), pos = (n - 1) % 5, festival = pos === 4, early = n <= TOUR_REGION1_LAST;
  const main = isTourSnowStop(n) ? 'snow' : early ? TOUR_GOALS_R1[n - 1] : TOUR_GOALS[(block * 3 + pos) % TOUR_GOALS.length];
  // pass 6: malestoppet i første blokk fikk 5 farger – med 4 farger og «de siste få» ble det vunnet i runde 1
  const C = main === 'square' || (block === 0 && !festival && main !== 'special' && main !== 'paint') ? 4 : 5;
  const twist = n >= 11 ? tourRegion(n).twist : null;
  return { block, pos, festival, early, main, C, twist, windy: twist === 'windy' && !festival && main !== 'home', slideTwist: twist === 'long' || twist === 'short' };
}
// Passer vrien stoppet? (fra pass 7: kjeder med seks farger ble et lotteri; ett langt / fem korte skyv
// passer ikke mål som trenger flere skyv; reisende på 8×8 går for langt; Pip kunne gått ut en dør)
function twistFits(id, f) {
  switch (id) {
    case 'six': return f.C === 5 && f.main !== 'chain';
    case 'long5': case 'short5': return !f.slideTwist && !['chain', 'home', 'square', 'special', 'snow', 'paint'].includes(f.main);
    case 'big': return f.main !== 'home';
    case 'pip': return !f.windy && f.main !== 'home';
    case 'postman': return !f.early;
    case 'piggy': return !f.early && f.twist !== 'piggy';
    case 'three': return f.C === 5 && ['rescue', 'score', 'paint', 'wake', 'crate', 'guard'].includes(f.main);
  }
  return true;
}
// Vriene i region k (0-basert, løpende): kortstokken fra pass 7; et kort som ikke passer stoppet, byttes med en vri regionen
// ikke alt har (pass 8; før ble det alltid «No Undo»). No Undo deles ut én gang per region og er aldri reserve.
const REGION_TWISTS = new Map();
function regionTwists(k) {
  if (REGION_TWISTS.has(k)) return REGION_TWISTS.get(k);
  const rr = rngOf(`stoptwist:${k}`), deck = TWIST_DECK.slice(), first = k * TOUR_REGION_SIZE + 1;
  for (let j = deck.length - 1; j > 0; j--) { const q = rr.int(j + 1); [deck[j], deck[q]] = [deck[q], deck[j]]; }
  const slots = [0, 1, 2, 3, 5, 6, 7, 8].map((i, j) => ({ i, n: first + i, id: deck[j] })).filter(x => x.n >= TOUR_TWIST_FROM);
  for (const x of slots) { x.f = stopFacts(x.n); x.ok = twistFits(x.id, x.f); }
  const used = {}; for (const x of slots) if (x.ok) used[x.id] = (used[x.id] | 0) + 1;
  const spare = [...TWIST_DECK.filter(id => id !== 'noUndo'), 'piggy', 'three'];
  for (const x of slots) {
    if (x.ok) continue;
    const fits = spare.filter(id => twistFits(id, x.f)), least = Math.min(...fits.map(id => used[id] | 0));
    const list = fits.filter(id => (used[id] | 0) === least);
    x.id = list[rngOf(`stopspare:${x.n}`).int(list.length)]; used[x.id] = (used[x.id] | 0) + 1;
  }
  const out = Array(TOUR_REGION_SIZE).fill(null); for (const x of slots) out[x.i] = x.id;
  if (REGION_TWISTS.size > 200) REGION_TWISTS.clear();
  REGION_TWISTS.set(k, out);
  return out;
}
const stopNo = n => Math.max(1, Math.floor(+n) || 1);
// -> id-en til stoppets vri (eller null: første stopp og festivaler)
export function tourTwistId(n) { n = stopNo(n); return regionTwists(Math.floor((n - 1) / TOUR_REGION_SIZE))[(n - 1) % TOUR_REGION_SIZE]; }
// Pass 8 «choose your road»: [stoppets egen vri, et alternativ] for vanlige stopp; [] for stopp 1 og festivaler. Aldri No Undo som alternativ.
// TOUR_ALT_ROAD: stopp der det trukne alternativet ikke lot seg kalibrere (tre farger på kritt: alltid seier i runde 2–4;
// Pip på kjedestoppet: for tungt; Postmann på 6×6-snø: aldri 3 stjerner; Postmann på 58: ujevnt) – fast vri i stedet.
export const TOUR_ALT_ROAD = { 12: 'six', 14: 'pairs', 53: 'pairs', 58: 'piggy' };
export function tourTwistOptions(n) {
  n = stopNo(n);
  const own = tourTwistId(n); if (!own) return [];
  const f = stopFacts(n), pool = [...TWIST_DECK, 'piggy', 'three'].filter(id => id !== own && id !== 'noUndo' && twistFits(id, f));
  return [own, pool.includes(TOUR_ALT_ROAD[n]) ? TOUR_ALT_ROAD[n] : pool[rngOf(`stopalt:${n}`).int(pool.length)]];
}

// Pass 9: tidligere utgaver av en bane som er justert, så et spill som ble forlatt midt i før oppdateringen, kan spilles
// ferdig med reglene det startet med (engine.restoreGame krever nøyaktig samme bane).
const OLD_GOALS = { 13: [{ type: 'special', n: 11 }, { type: 'rescue', color: 3, n: 33 }], 25: [{ type: 'rescue', color: 1, n: 16 }] };
export function olderEditions(level) {
  if (!level) return [];
  if (level.tour) return level.tour > 60 ? [tourLevel(level.tour, { twist: level.twist?.id, untuned: true })] : [];
  return Object.hasOwn(OLD_GOALS, level.id) ? [{ ...level, goals: OLD_GOALS[level.id].map(g => ({ ...g })) }] : [];
}

// opts.tune: finjustering i stedet for tabellen (bare kalibreringsskript).
// opts.twist (pass 8): bygg stoppet med en av tourTwistOptions(n) – ellers stoppets egen vri. Samme n + vri = samme brett.
export function tourLevel(n, opts = {}) {
  n = stopNo(n);
  const r = rngOf(`tour:${n}`);
  const { block, pos, festival, early, main, C: C0, twist, windy, slideTwist } = stopFacts(n);
  const ramp = Math.min(1, block / 8);                          // 0 → 1 over de første 40 stoppene
  const saw = [0, 0.33, 0.66, 1, 0.5][pos];                     // sagtann innen blokka
  const diff = 0.5 * ramp + 0.5 * saw;                          // 0..1
  const snowy = isTourSnowStop(n);
  let N = festival ? 8 : main === 'chain' || main === 'home' ? 7 : (block === 0 && pos < 2) ? 6 : r.next() < 0.3 ? 6 : 7;
  let C = C0;
  let [moves, maxLen] = r.next() < 0.25 && main !== 'chain' ? [2, 3] : [3, 2];
  // regionens vri (egen RNG-strøm, så resten av stoppet trekkes som før): skyv-ressurs, sparegris eller dører
  const region = tourRegion(n), tw = rngOf(`tourtwist:${n}`);
  let bank = 0;
  if (!festival && twist === 'long') [moves, maxLen] = tw.next() < 0.5 || main === 'chain' || main === 'home' || main === 'snow' ? [2, 3] : [1, 4];   // pass 7 (D): snø aldri 1×4
  if (!festival && twist === 'short' && ['special', 'paint', 'score', 'square'].includes(main)) [moves, maxLen] = [4, 1];
  if (twist === 'piggy') bank = festival ? 1 : 2;
  // stoppets vri (kortstokk per region), eller den andre veien spilleren har valgt (pass 8)
  const own = tourTwistId(n), sid = opts.twist && opts.twist !== own && tourTwistOptions(n).includes(opts.twist) ? opts.twist : own, alt = sid !== own;
  if (sid === 'three') C = 3;
  if (sid === 'piggy') bank = 2;
  if (sid === 'big') N = 8;
  if (sid === 'six') C = 6;
  if (sid === 'long5') [moves, maxLen] = [1, 5];
  if (sid === 'short5') [moves, maxLen] = [5, 1];
  if (sid === 'noUndo') moves += 1;
  const stop = tourStopName(n), tune = opts.untuned ? undefined : opts.tune ?? (alt ? TOUR_TUNE_ALT[n] : TOUR_TUNE[n]);
  const level = {
    id: `tour-${n}`, tour: n, chapter: 'tour', festival, hard: festival || undefined,
    name: stop.name, region: region.id, regionTwist: twist || undefined,
    N, C, moves, maxLen, seed: `tour-${n}${alt ? `-${sid}` : ''}${tune?.[4] ? `-v${tune[4]}` : ''}`, goals: [],
  };
  // pass 7 (D): Postmannen bare på Postmann-stoppene og festivalene (ikke på hvert stopp – da ble alt for lett)
  if (sid === 'postman' || (festival && !early)) level.postman = true;
  if (sid) level.twist = { id: sid, ...TOUR_TWISTS[sid] };
  if (sid === 'noUndo') level.noUndo = true;
  if (bank) level.bank = bank;
  if (festival && stop.festival) level.souvenir = { id: stop.festival.souvenir, item: stop.festival.item };
  if (snowy) level.winter = true;
  // ---- brettform
  const grid = Array.from({ length: N }, () => Array(N).fill('.'));
  const [km, ks, srFix, rFix] = tune ?? [(TOUR_MODEL_KM[festival ? (main === 'snow' ? 'snowFestival' : main === 'square' ? 'festivalSquare' : 'festival') : main] ?? 1) * (opts.untuned ? 1 : tourFix(main, festival, N, moves, maxLen, sid)), 0];
  let shapeF = 1;
  if (!early && N >= 7 && !['square', 'chain', 'score', 'special', 'snow'].includes(main) && r.next() < (festival ? 0.6 : 0.45)) {
    const si = r.int(TOUR_SHAPES[N].length), sh = TOUR_SHAPES[N][si];
    shapeF = N === 7 && si === 0 ? 0.82 : 0.95;            // ringen deler linjene: tyngre
    sh.forEach((row, i) => row.split(' ').forEach((t, j) => { if (t === '#') grid[i][j] = '#'; }));
  }
  const free = (i, j) => grid[i][j] === '.';
  const place = (tok, k, where = () => true) => {
    const cand = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (free(i, j) && where(i, j)) cand.push([i, j]);
    let out = 0;
    for (let q = 0; q < k && cand.length; q++) { const [i, j] = cand.splice(r.int(cand.length), 1)[0]; grid[i][j] = tok; out++; }
    return out;
  };
  const inner = (i, j) => i > 0 && j > 0 && i < N - 1 && j < N - 1;
  // ---- hindringer (mål) og pynt
  const goals = [];
  if (main === 'wake') goals.push({ type: 'wake', n: place('z', Math.round(5 + 5 * diff + (festival ? 2 : 0)), inner) });
  if (main === 'crate') {
    // kasser i par på samme rad (låser én rad og to kolonner per par), ikke på naborader
    const pairs = Math.min(N === 8 ? 3 : 2, 1 + Math.round(diff * 1.6));
    let k = 0; const rowsUsed = new Set();
    for (let q = 0; q < 60 && k < pairs * 2; q++) {
      const i = 1 + r.int(N - 2), j = r.int(N - 1);
      if (rowsUsed.has(i) || rowsUsed.has(i - 1) || rowsUsed.has(i + 1) || !free(i, j) || !free(i, j + 1)) continue;
      rowsUsed.add(i); grid[i][j] = 'k'; grid[i][j + 1] = 'k'; k += 2;
    }
    goals.push({ type: 'crate', n: k });
  }
  if (main === 'guard') goals.push({ type: 'guard', n: place('g', Math.min(N === 8 ? 4 : 3, 2 + Math.round(diff * 1.4)), (i, j) => i > 0 && i < N - 1) });
  // snø (bare stopp fra 41): snømenn først (de står på bar bakke), så snø på en andel av de spillbare cellene
  const snowG = Array.from({ length: N }, () => Array(N).fill(0));
  if (main === 'snow') {
    const men = place('m', TOUR_SNOW.men[festival ? 1 : 0] + (diff > 0.6 ? 1 : 0), inner);
    // ingen snø i hjørnene, dyp snø bare innenfor kanten (der treff er lette å få til)
    const cand = [], corner = (i, j) => (i === 0 || i === N - 1) && (j === 0 || j === N - 1);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (grid[i][j] === '.' && !corner(i, j)) cand.push([i, j]);
    // pass 7 (D): færre/kortere skyv (TOUR_SLIDES < 1, f.eks. 1×4 i fjellene) gir mindre snø
    const k = Math.round(cand.length * Math.min(0.75, (TOUR_SNOW.frac[N] + TOUR_SNOW.fracDiff * diff) * km * Math.min(1, TOUR_SLIDES[`${moves}x${maxLen}`] ?? 1)));
    let deep = Math.round(k * (TOUR_SNOW.deep + TOUR_SNOW.deepDiff * diff));
    for (let q = 0; q < k && cand.length; q++) {
      const [i, j] = cand.splice(r.int(cand.length), 1)[0];
      snowG[i][j] = deep > 0 && inner(i, j) ? (deep--, 2) : 1;
    }
    goals.push({ type: 'snow', n: k - Math.ceil(k * TOUR_SNOW.slack), f: 1 });
    if (festival && men) goals.push({ type: 'snowman', n: men });
  }
  let deco = 0;
  if (block >= 1) deco += place('s', r.int(1 + Math.round(3 * diff)), inner);
  if (block >= 2 && main !== 'home') deco += place('u', r.int(1 + Math.round(2 * diff)), inner);
  // pass 7: vriens brikker (egen RNG, så resten av stoppet trekkes likt): to spesialer side om side, Postmann, Pip
  const tp = rngOf(`stoptwist-place:${n}`);
  const placeT = (tok, where = inner) => { const cand = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (free(i, j) && where(i, j)) cand.push([i, j]); if (!cand.length) return null; const [i, j] = cand[tp.int(cand.length)]; grid[i][j] = tok; return [i, j]; };
  if (sid === 'pairs') {
    const kinds = ['B', 'A'], a = placeT(`${tp.int(C)}${kinds[tp.int(2)]}`, (i, j) => inner(i, j) && j < N - 2 && free(i, j + 1));
    if (a) grid[a[0]][a[1] + 1] = `${tp.int(C)}${kinds[tp.int(2)]}`;
  }
  if (sid === 'postman') placeT(`${tp.int(C)}P`);
  let pipGoal = null;
  if (sid === 'pip' && placeT('p')) pipGoal = { type: 'pip', n: 1 };
  const cells = grid.flat().filter(t => t !== '#').length;
  const slideF = TOUR_SLIDES[`${moves}x${maxLen}`] ?? 1;
  const twistF = sid === 'six' ? 0.82 : sid === 'three' ? 1.6 : sid === 'noUndo' ? 0.97 : sid === 'pip' ? 0.95 : 1;
  const scale = (cells / 49) ** 0.7 * slideF * twistF * (bank ? 1.04 : 1) * (1 - 0.03 * deco) * (main === 'wake' || main === 'crate' || main === 'guard' ? 0.92 : 1) * shapeF;
  // ---- runder og mengdemål: n = 20-persentil-fremgang × runder × t (t > 1 = tyngre)
  // pass 7: rampe innen regionen for vanlige stopp (TOUR_REGION_RAMP), fra stopp TOUR_TWIST_FROM
  const ri = (n - 1) % TOUR_REGION_SIZE, rampR = festival || n < TOUR_TWIST_FROM ? 1 : TOUR_REGION_RAMP[0] + (TOUR_REGION_RAMP[1] - TOUR_REGION_RAMP[0]) * (ri / (TOUR_REGION_SIZE - 2));
  const t = (festival ? 1.14 + 0.1 * ramp : 0.92 + 0.22 * diff) * km * rampR;
  let R = festival ? 9 : 6 + (r.next() < 0.5 ? 1 : 0) + (diff > 0.6 ? 1 : 0);
  const rate = type => TOUR_RATES[type] * (type === 'paint' ? 1 : scale) * (C <= 4 && type !== 'square' ? (type === 'rescue' ? 1.69 : 1.35) : 1);
  const volume = (type, f = 1) => {
    switch (type) {
      case 'rescue': { const color = r.int(C); return { type, color, n: Math.max(6, Math.round(rate('rescue') * R * t * f)), f }; }
      case 'score': return { type, n: Math.round(rate('score') * R * t * f / 50) * 50, f };
      case 'square': return { type, n: Math.max(2, Math.round(rate('square') * R * t * f)), f };
      case 'special': return { type, n: Math.max(2, Math.round(rate('special') * R * t * f)), f };
      case 'chain': return { type, n: Math.max(2, Math.floor(rate('chain') * R * t * f + 0.25)), f };
      case 'paint': {
        const frac = Math.min(1, (0.86 + 0.08 * diff) * f ** 0.25 * km ** 0.6 * (shapeF < 0.9 ? 0.96 : 1));
        return { type, n: Math.round(cells * frac), f };
      }
      case 'home': {
        const k = place('h', 2, (i, j) => i < N / 2 && grid[N - 1][j] !== '#');
        const total = Math.max(k, Math.round(rate('home') * R * t * f));
        level.travellers = { max: 2, total };
        return { type, n: total, f };
      }
    }
  };
  if (main === 'paint' || main === 'guard') R = festival ? 6 : 5;
  if (main === 'snow') R = festival ? TOUR_SNOW.R + 1 : TOUR_SNOW.R;
  if (rFix) R = rFix;
  const lead = goals.length ? OBSTACLE_PARTNER[main] : main;
  const sub = goals.length ? 1 : 0;
  if (lead) goals.push(volume(lead, sub ? 0.9 : 1));
  if (main === 'home') goals.push(volume('rescue', 0.5));
  // festivaler: et mål til (litt mindre, siden begge må nås) – ikke når hindringen alt har et mål ved siden av
  if (festival && goals.length === 1) {
    const extra = [lead === 'rescue' ? (early ? 'score' : 'paint') : 'rescue', 'score'].find(x => !goals.some(g => g.type === x));
    goals.push(volume(extra, 0.7));
  }
  if (pipGoal) goals.push(pipGoal);
  // dører på noen stopp uten reisende (pass 7: aldri sammen med Pip – han kunne gått ut døra)
  if (block >= 1 && !early && !level.travellers && shapeF === 1 && ['rescue', 'score', 'special', 'square'].includes(main) && r.next() < 0.3 && !pipGoal) {
    const k = r.int(N); level.doors = r.next() < 0.5 ? { rows: [k], cols: [] } : { rows: [], cols: [k] };
  }
  // vri 'windy': en dør-linje på vanlige stopp uten reisende (to når brettet er stort)
  if (windy && shapeF === 1 && !level.travellers && !level.doors) {
    const k = 1 + tw.int(N - 2);
    level.doors = tw.next() < 0.5 ? { rows: [k], cols: [] } : { rows: [], cols: [k] };
  }
  level.rounds = R;
  // stjerner: God spiller vinner typisk rundt R·t·f/RATIO (tyngste mål); 3★ en runde før det, 2★ en runde etter
  const med = Math.max(2, ...goals.filter(g => g.f && g.type !== 'snow').map(g => Math.ceil(R * t * g.f / TOUR_RATIO[g.type])));
  for (const g of goals) delete g.f;
  level.goals = goals;
  const lay = grid.map((row, i) => row.map((tok, j) => tok + '*'.repeat(snowG[i][j])).join(' '));
  if (lay.some(row => /[^.\s]/.test(row))) level.layout = lay;
  const r3 = Math.max(1, Math.min(R - 2, med - 1 + ks)), r2 = Math.max(r3 + 1, Math.min(R - 1, med + 1 + ks));
  level.starRounds = Array.isArray(srFix) ? srFix.slice() : main === 'snow' ? [R - 1, R - 2] : [r2, r3];
  const g0 = goals[0];
  level.intro = (festival ? 'Festival stop! ' : '') + TOUR_INTRO[g0.type](g0.color ?? 0) + (goals.length > 1 ? ' And there is more to do.' : '');
  return level;
}

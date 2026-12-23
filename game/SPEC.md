# Skyv og match – spesifikasjon for full versjon

Dette er kontrakten mellom modulene. Alle agenter jobber mot denne. Les hele før du starter.
Språk i spillet: **norsk bokmål**. Kode: moderne JS, ES-moduler, ingen byggesteg, ingen eksterne biblioteker
(unntatt Google Fonts «Baloo 2» som allerede brukes). Siden kjører i en sandkasset iframe: ingen alert/confirm/prompt,
ingen nedlastinger, localStorage kan kaste (pakk i try/catch), clipboard kun fra klikk-handler, `navigator.vibrate` kan mangle.

Referanse: `game/prototype-reference.html` er den fungerende prototypen (enkeltfil). Den har dra-logikk (kontinuerlig,
magnetisk), påfyll fra nærmeste kant, figurer, treff-lys, kjeder, jubel. Gjenbruk derfra – den er fasit for følelsen.
Brukeren er SVÆRT nøye med bevegelser og animasjon: alt skal gli, ha riktig timing, ease, retning og blikk.
Figurene ser i retningen de går. Bein er alltid strake (aldri hjulbent). Armer strake når de går.

## Filer

```
game/index.html        skall: laster css/style.css og js/main.js (type=module)
game/css/style.css     all CSS
game/js/main.js        oppstart, ruting mellom skjermer, kobler alt sammen
game/js/engine.js      REN logikk, ingen DOM. Deterministisk.
game/js/figures.js     tegning av figurer som SVG-strenger. Ingen DOM-tilstand.
game/js/board.js       brettet i DOM: dra, animasjon av hendelser fra motoren
game/js/fx.js          effekter: partikler (canvas), skjermristing, sakte film, snakkebobler, flytende poeng
game/js/audio.js       WebAudio-syntese, ingen lydfiler
game/js/levels.js      banedata + dagens brett
game/js/store.js       lagring i localStorage (fremgang, by, garderobe, lyd av/på)
game/js/ui.js          skjermer: kart, baneintro, resultat, dagens brett, by, garderobe, innstillinger
```

## Spillregler (motoren eier dette)

- Rutenett N×N (5–8), kvadratiske ruter. Farger 0..C-1 (C ≤ 6).
- Spilleren skyver hele rader/kolonner, maks `maxLen` ruter per skyv, `moves` skyv per runde. Raden går rundt kanten
  (wrap), unntatt **dør-linjer** (se hindringer).
- Ingenting skjer før spilleren trykker «Ferdig – kjør runden». Angre er fritt innen runden.
- Treff: 3+ på rad (vannrett/loddrett) ELLER kvadrat 2×2 og større. Sammenhengende celler av samme farge som er med i
  et treff = én gruppe.
- Poeng per gruppe: `(n*10 + max(0,n-3)*20 + sqBonus) * kaskade * kjede`, der `sqBonus = k*k*(k-1)*10` for største
  kvadrat k i gruppen, kaskade = 1,2,3,3,3… for hvert nytt treff-steg i samme runde (tak ×3, `CASCADE_MULT_MAX`,
  `cascMult(casc)`; gjelder også spesial- og kombopoeng), kjede = antall rekker i kjeden
  (rekker av ulik farge ende mot ende i samme linje, se prototypen).
- Fjernede celler fylles fra **nærmeste kant** (likt: ovenfra, nedenfra, venstre, høyre), én rute per steg, som i prototypen.
  Nye brikker trekkes fra motorens deterministiske RNG.
- **Rolig påfyll** (tempo, `CALM_FROM = 1`): hele påfyllet planlegges først; så får nye brikker farge ut fra der de
  **havner** (ikke der de kommer inn), slik at de ikke lager treff selv om senere påfyllsteg dytter dem videre (første farge
  fra RNG; gir den treff, neste farge som ikke gjør det – ett RNG-trekk per brikke i innkomst-rekkefølge, så alt er like
  deterministisk). Bare brikker som allerede sto på brettet og dyttes sammen kan lage nye treff, så kaskader er sjeldne og
  spillerens egne treff avgjør. Målt (levels.verify.mjs): median 1 treff-steg per runde, p90 2; avspilling median ~4 s,
  p90 ~7 s (før: median 2/p90 4 for menneskelignende spill, 6/8 for et søk som jakter kaskader).
- **Ubrukte skyv**: +50 per skyv ved rundeslutt. **Perfekt runde**: alle skyv brukt, og første treff-steg har minst like
  mange grupper som brukte skyv → +100.

### Spesialfigurer (dannes av store treff)
Når en gruppe fjernes, blir én av cellene (den nærmest gruppens tyngdepunkt; ved likhet den øverste-venstre) igjen som
spesialfigur i gruppens farge – i stedet for å fjernes:
| Treff | Spesial `kind` | Navn | Effekt når den selv er med i et senere treff |
|---|---|---|---|
| rett rekke på nøyaktig 4 | `bearer` | Bæreren | fjerner hele sin kolonne (bærer dem ut oppover) |
| rett rekke på 5+ | `conductor` | Dirigenten | fjerner alle brikker i sin farge på brettet |
| kvadrat 2×2 | `acrobat` | Akrobaten | fjerner hele sin rad (hopper bortover) |
| kvadrat 3×3+ | `circus` | Sirkus | fjerner alt i 5×5 rundt seg |
Prioritet hvis flere passer: circus > conductor > acrobat > bearer. Spesialer kan utløse hverandre (kjedereaksjon).
Hver fjernet brikke fra en spesialeffekt gir 15 poeng × kaskade. Spesialer blir liggende mellom runder.

### Superkombo (to spesialer sammen)
Når en spesial utløses og en annen levende spesial er **4-nabo** (enten ventende i køen eller urørt på brettet) eller er
med i **samme treffgruppe**, slås de sammen til én superkombo i stedet for to vanlige effekter. Partneren går til den
utløste spesialens rute. Valg ved flere kandidater: naboer før samme-gruppe, så øverst/venstre. Sovende/kasse/sta er aldri partner.
| Kombo (`key` = typene sortert) | Navn | Område rundt (r,c) | Bonus |
|---|---|---|---|
| bearer+bearer | Trippelløft | 3 kolonner (c-1..c+1) | 150 |
| acrobat+acrobat | Trippelsalto | 3 rader | 150 |
| acrobat+bearer | Stjernekors | rad + kolonne + 3×3 i midten | 200 |
| bearer+circus / acrobat+circus | Kanonparade | 3 rader og 3 kolonner | 300 |
| circus+circus | Storsmell | 9×9 | 500 |
| bearer/acrobat/circus+conductor | Bærerkoret / Akrobatorkesteret / Sirkusorkesteret | alle brikker i dirigentens farge (ikke sovende/kasse/sta) blir den andre typen (eksisterende spesialer beholder sin) og går av én og én, nærmest først, hver med sitt område | 400 / 400 / 450 |
| conductor+conductor | Hele byen danser | hele brettet | 800 |
Poeng: `(20 × (fjernede brikker + deler) + bonus) × kaskade`. Spesialer i området utløses som vanlig (kjede), og kan
selv danne nye komboer. Kassene/sovende/sta i området behandles som ved vanlige spesialer. `stats.combos` teller.

### Festparade (finale)
Vinnes banen før siste runde (ikke i «fortsett etter seier»-modus), blir gjenstående skyv – `(rounds - round + 1) × moves`,
høyst 10 – til spesialer på tilfeldige (seedede: `state.rng.s ^ 0x5eedfe57`) ruter: 36 % bearer, 36 % acrobat, 20 % circus,
8 % conductor. De går av én og én med musikk. Poeng: 15 per brikke + 60 per spesial (ingen kaskade-ganging, ingen komboer,
rolig påfyll). Poengene teller i poengsummen/rekorden, men **ikke** i stjernene. Ingen Festparade på `noSpecials`-baner.
Spilleren kan trykke hvor som helst for å hoppe over – resultatet er det samme (motoren har allerede regnet ut alt). `engine.finaleCount(state)`, `engine.finale(state)`.

### Hjelpemidler (tjenes – kjøpes aldri)
- **Hammer**: fjerner én figur (teller som reddet, 0 poeng). Spesial → utløses. Kasse knuses, sovende vekkes, sta mister sta-heten.
- **+1 skyv**: ett ekstra skyv denne runden (høyst 3 per runde, `state.extraMoves`). Ubrukte ekstra skyv gir ikke +50.
- **Stokk om**: blander brettet uten treff (kasser blir stående).
Hammer og Stokk om tømmer angre-stakken (kan ikke angres). Ikke på dagens brett.
Tjenes: startpakke (1 av hver), **kiste for hver 10. stjerne** (fast rotasjon av innhold) og **rekke på dagens brett**
(2+ dager på rad: én om dagen, hver 7. dag én av hver). Taper man og har «+1 skyv», tilbys «én runde til» (koster ett, én gang
per forsøk, `engine.extraRound`). Uten: ærlig tekst om hvordan hjelpemidler tjenes. Ingen kjøp, ingen tidtakere.

### Hindringer
- `sleep` (Sovende): har farge, men kan IKKE være med i treff. Våkner (sleep=false) når en nabo (4-nabo) fjernes i et treff.
- `stubborn` (Sta): er med i treff, men fjernes ikke første gang – mister i stedet `stubborn`. Holder ikke hender mens sta.
- `crate` (Kasse): brikken sitter i en kasse. Raden OG kolonnen den står i kan ikke skyves (låst). Kassen knuses når en
  nabo fjernes i et treff (crate=false). Brikken i kassen kan ikke være med i treff mens den er i kasse.
- Dør-linjer `level.doors = {rows:[…], cols:[…]}`: ingen wrap. Brikker som skyves ut over kanten går ut døra (fjernes, ingen
  poeng) og nye brikker fra RNG kommer inn fra motsatt side. Motoren må kunne vise hvilke som kommer inn (`peekIncoming`).

### Mål (per bane)
`goals: [{type, n, color?}]`, typer: `score` (nå n poeng), `rescue` (fjern n brikker av farge `color`), `chain`
(lag n kjeder), `square` (lag n kvadrat-grupper), `special` (lag n spesialer), `wake` (vekk n sovende),
`crate` (knus n kasser). Banen vinnes når alle mål er nådd innen `rounds` runder.
**Stjerner måler ferdighet, ikke flaks**: `starRounds:[r2,r3]` – 1★ = alle mål nådd, 2★ = vunnet senest i runde r2,
3★ = senest i runde r3 (`state.wonRound`). Poeng og Festparade teller ikke. Seier i en ekstra runde (fortsett etter tap)
gir 1★. Dagens brett (og baner uten `starRounds`) bruker fortsatt poenggrenser `stars:[s1,s2,s3]`.
`engine.starRules(level)` gir tre korte engelske tekster til UI: `['Complete the goals', 'Win by round 5', 'Win by round 4']`
(dagens brett: `['Score 2,750', …]`).
Poengmål står ikke sammen med andre mål (de ble nådd av seg selv); hver bane har mål som faktisk binder.
**Toppbane** (`level.hard: true`, omtrent hver 5. bane) er strammere og merkes med krone på kartet; banen etter er en
pustepause.
`level.noSpecials: true`: motoren lager ingen spesialfigurer (store treff fjernes som vanlige treff) og ingen Festparade.
Brukes i kapittel 1–2; spesialfigurer introduseres i kapittel 3.
`level.tutorial: [{text, axis, idx, steps}]`: guidede skyv på et fast brett (bane 1–3 og kjede-opplæringen bane 7).
Trinnene er lovlige skyv (steps > 0 = høyre/ned) og gir treff når «Done» trykkes etter siste trinn. board/main viser en
hånd som demonstrerer skyvet + teksten, og «Now tap Done!» etter siste trinn; andre skyv er lov (veiledning, ikke tvang).

## engine.js – API

```js
export function createRng(seed)                 // -> {next():float[0,1), int(n)} mulberry32
export function newGame(level, opts?)           // -> state (se under). level fra levels.js
export function cloneState(state)
export function canShift(state, axis, idx)      // axis 'row'|'col'; false hvis låst av kasse eller ingen skyv igjen
export function shiftPreview(state, axis, idx, steps) // -> {grid, incoming:[tile…], outgoing:[tile…]} uten å endre state
export function applyShift(state, axis, idx, steps)   // muterer, pusher undo, trekker moves. Returnerer true/false
export function undo(state)                     // angrer siste skyv i runden
export function analyze(grid)                   // -> {matched:Set(r*N+c), halos:[{r,c,w,h,v}], joints:[{h,r,c}], groups}
                                                //    (samme form som i prototypen; brukes til treffvisning/poser)
export function resolveRound(state)             // muterer state, returnerer {events:[…], points, roundBonus, perfect, unusedBonus}
export function nearMiss(stateBeforeResolve)    // -> null | {text, delta, shift, kind:'chain'|'special'|'combo'|'square'|'points',
                                                //    round, goal?:måltype når glippen gjelder et åpent mål, chain?|special?|size?|cascade?}
export function goalProgress(state)             // -> [{type,n,color?,have,done}]
export function isWon(state), isOver(state), starsFor(state)  // starsFor -> 0..3 (se Stjerner)
export function starRules(level)                // -> 3 korte engelske tekster for stjernekravene
export const CASCADE_MULT_MAX, cascMult(casc)  // kaskade-ganging med tak (3)
export function peekIncoming(state, axis, idx, steps)
export const COMBOS, comboKey(a,b), CALM_FROM
export function finaleCount(state)              // antall spesialer i Festparaden (0 hvis ingen)
export function finale(state)                   // -> {events, points, count}; setter state.finale, finaleDone
export function canUseBooster(state, kind)      // 'hammer'|'plus'|'shuffle'
export function addMove(state)                  // +1 skyv denne runden -> true/false
export function useHammer(state, r, c)          // -> {events, points} | null
export function shuffleBoard(state)             // -> {events} | null
export function extraRound(state)               // tapt spill: én runde til (rounds++, over=false) -> true/false
```

### state
```js
{ level, N, C, grid:[[tile|null]], rng, rngIncoming, round, rounds, moves, movesLeft, maxLen,
  score, undoStack:[…], stats:{removedByColor:[…], chains, squares, specials, woken, crates, combos},
  doors:{rows:Set, cols:Set}, over:false, won:false, wonRound?, log:[…], extraMoves, extraRounds?, finale?, finaleDone? }
tile = { id, color, kind:'normal'|'bearer'|'conductor'|'acrobat'|'circus', sleep?, stubborn?, crate? }
```

### Hendelser fra resolveRound (board.js spiller dem av i rekkefølge)
```js
{type:'cascade', level}                                     // nytt treff-steg starter (1,2,3…)
{type:'match', groups:[{id, color, cells:[[r,c]…], tileIds:[…], sq, chain, points, special?:{kind,r,c,tileId}}]}
{type:'activate', tileId, kind, r, c, cells:[[r,c]…], tileIds:[…], points}  // spesial utløses (før remove)
{type:'combo', key, name, kinds:[a,b], tileId, partnerId, r, c, from:[pr,pc], color, partnerColor,
 cells:[[r,c]…], tileIds:[…], points, triggers:[id…], chained, parts?:[{tileId,r,c,kind,was,cells,tileIds}]}
                                                            // superkombo (før remove reason 'special'); parts = dirigentkombo
{type:'remove', cells:[[r,c]…], tileIds:[…], reason:'match'|'special'|'hammer'}
{type:'stubborn', tileIds:[…]}                              // sta mister sta-heten (blir stående)
{type:'wake', tileIds:[…]}, {type:'crate', tileIds:[…]}
{type:'specialCreated', tileId, kind, r, c}
{type:'fillStep', moves:[{tileId, from:[r,c], to:[r,c]}], spawns:[{tile, from:[r,c] (utenfor brettet), to:[r,c]}]}
{type:'score', points, total}
{type:'roundEnd', unusedBonus, perfect, roundPoints}
```
Fra `finale`: `{type:'finale', count, specials:[{tileId,kind,r,c}]}`, så per spesial `{type:'finaleStep', index, total,
tileId, kind, r, c}` + activate/remove/wake/crate/stubborn/score/fillStep, til slutt `{type:'finaleEnd', points}`.
Fra `useHammer`: `{type:'hammer', r, c, tileId}` først, så vanlige hendelser. Fra `shuffleBoard`:
`{type:'shuffle', moves:[{tileId, from, to}]}`.
Motoren må være testbar i Node (`node --input-type=module`), uten DOM.

## figures.js – API (SVG-streng for én 100×100-rute, fot ved y≈96)

```js
export const COLS, GLYPH
export function fig(color, pose, seed, look?)        // forfra. pose: LH RH LF RF by hx lx ly face blink rot lean shadow straight
export function figSide(color, pose, seed, look?)    // fra siden mot høyre (speil selv med mirror())
export function mirror(svg)
export function poses(colorGrid, t, A, extra?)       // som i prototypen; extra = grid med tiles for sleep/stubborn/crate/kind
export function tileSvg(tile, pose, t, opts?)        // høynivå: tegner figur + spesial-pynt + hindring-pynt
export const HOODS                                   // [{id,name,unlockStars}] bear(standard), bunny, dino, cat, frog, unicorn
```
- `look = {hood:'bear'|…}` endrer hetta: bjørneører, lange kaninører, dino-pigger langs hetta, kattespisse ører,
  froskeøyne på toppen, enhjørningshorn. Må fungere i både forfra- og sidevisning.
- Spesialpynt: bearer = sterke armer/hjelm-stripe + liten «løft»-ikon; conductor = dirigentstokk + flosshatt over hetta;
  acrobat = stjerne-trikot-stripe + ringer ved armene; circus = sirkus-krage + glitrende omriss. Skal leses tydelig på 45 px.
- Hindringer: sleep = lukkede øyne, «z z» som stiger (animer med t), sitter sammensunket; stubborn = armer i kors,
  bestemt munn, liten sky; crate = trekasse foran figuren (planker, skygge), bare hode synlig over kanten.
- Fargepersonlighet i tomgang (bruk t og seed, sjeldent og diskret): rød vipper utålmodig på foten, gul småhopper glad,
  grønn rolig pust, blå ser seg rundt, lilla ser drømmende opp og blunker sakte, oransje blunker kjekt / tommel opp.
- Ingen hjulbein: bein er rette streker hofte→fot. Armer kan bøyes ellers, men skal være strake når de går (figSide).

## board.js – API

```js
export function createBoard(rootEl, {onShift, onChange})
  .setState(state)                 // tegn alt umiddelbart
  .setLook(look)
  .setInputEnabled(bool)
  .playEvents(events, {fx, audio}) // async; spiller av resolveRound-hendelser med perfekt timing; resolve når ferdig
  .pickTile() / .cancelPick() / .picking   // hammer: neste trykk på brettet -> Promise<{r,c}|null>
  .skip()                          // hopp over resten av avspillingen (Festparaden); brettet settes til motorens tilstand
  .destroy()
```
- Gjenbruk prototypens kontinuerlige magnetiske dra (følger fingeren, magnet mot grid, gummistrikk forbi maks, snapper med
  liten fjæring, wrap-kopi ved kanten). Låste linjer (kasse): raden rister kort ved forsøk + lyd. Dør-linjer: brikker som går ut
  av kanten går ut og blekner, innkommende (peekIncoming) går inn fra motsatt side under dra.
- Under dra: figurene i raden går fra siden mot dra-retningen, beina følger fingeren (fase fra forskyvning); kolonne opp =
  armer opp/ser opp, ned = ser ned. Stopper man over et treff (nær grid, 200 ms rolig) snur de seg forfra og tar tak.
- Treffvisning: mykt lys i lagfargen bak treffene + high five og «×2»-merke i kjedeskjøter (som prototypen). Ingen hvite rammer.
- Avspilling: `match` → jubel (hender opp, hopp, lyd «hei» med stigende tone per kaskade), resten av brettet snur seg mot
  treffet og klapper; `remove` → figurene hopper opp og ut (ikke «pop»); spesial-utløsning får egen animasjon (bearer bærer
  kolonnen opp og ut, conductor dirigerer og fargen marsjerer ut, acrobat salto bortover raden, circus konfetti-kanon);
  `fillStep` → bevegelser med figSide/hopp som i prototypen (gå inn fra siden, hopp opp nedenfra, skli ned i tau ovenfra).
- Sakte film: lett (×0.75) i kaskade 3 og ved første spesial i et steg; fra kaskade 4 går tempoet gradvis opp (×1.16 per
  steg, maks ×1.8), og etter 3,5 s avspilling i én runde øker tempoet jevnt (maks ×1.9) så lange runder ikke drar ut.
  Skjermristing ved circus/conductor.
- Superkombo: partneren går/klatrer til midten, de tar hender, glød bygger seg (lyd `charge`), kort sakte film (×0.35)
  med stor tekst (`fx.title`: navn + poeng), så smell (`flash`, konfetti, risting, `boom`). Berørte figurer ser mot midten og
  slynges ut. Dirigentkombo: delene merkes én og én og går av etter tur. Ingen hopp i posisjon/skala (testet med bremset klokke).
- Festparade: tittel «Festparade!», marsj (`audio.parade`), spesialene merkes og går av én og én (tempo ×1.35).
  Hammer: SVG-hammer slår ned. Stokk om: figurene hopper i bue til sine nye plasser.
- Brettet skalerer til bredden (maks ~560px), touch-action:none, fungerer med mus og touch.
- Respekter `prefers-reduced-motion` (kortere, ingen risting/zoom).

## fx.js – API
```js
export function createFx(boardEl) -> { confetti(x,y,colors,n), burst(x,y,color), shake(power,ms),
  slowmo(factor,ms), bubble(x,y,text,ms), floatText(x,y,html), timeScale(),
  title(text, sub, ms), flash(x,y,color,radius) }   // title: stor kombo-tekst (sanntid); flash: radial lysglimt
```
Canvas-overlay med requestAnimationFrame; partikler med fysikk (tyngde, luftmotstand, rotasjon). Ingen søppel når inaktiv.

## audio.js – API
```js
export function createAudio() -> { unlock(), hei(step), clasp(), snap(), whoosh(), cheer(size), star(i), pop(),
  stomp(), door(), thud(), ui(), win(), lose(), setMuted(b), muted,
  charge(sec), boom(power), hammer(), chest(), parade(on) }   // parade: marsj-løkke av/på (følger demping)
```
Alt syntetisert med WebAudio. «hei» = kort stemmelignende formant-lyd (to formanter for «æi»), tonehøyde stiger med steg.
Må lages første gang i en brukerhandling (`unlock`); lyder før første brukerhandling ignoreres. Volum behagelig, ingen klipping (bruk en master-kompressor).

## levels.js – API
```js
export const LEVELS   // 42 baner (kapittel 1–10), i kapitler som introduserer én ting om gangen
export function dailyLevel(dateStr)  // 'YYYY-MM-DD' -> level, deterministisk fra dato
```
level = `{ id, chapter, name, intro, N, C, moves, maxLen, rounds, seed, goals, starRounds:[r2,r3], layout?, doors?, hard?,
noSpecials?, tutorial?, teach? }` (dagens brett: `stars:[s1,s2,s3]` i stedet for starRounds).
Skyv-ressursen varierer: noen baner har ett langt skyv per runde (maxLen 3–4), andre fire–fem korte (maxLen 1).
`layout` (valgfri) = array av N strenger, én token per celle separert med mellomrom. Token = fargesiffer 0–5,
eventuelt med modifikator: `0z` sovende, `0s` sta, `0k` kasse,
`0B` bearer, `0D` conductor, `0A` acrobat, `0C` circus, `.` = trekkes fra RNG. Eksempel: `"0 1 2z 3 . 0k"`.
Kapitler: 1 Grunnleggende (5×5/6×6, 3–4 farger), 2 Kvadrater og kjeder, 3 Spesialfigurer, 4 Sovende, 5 Sta, 6 Kasser,
7 Dører, 8 Alt sammen. Hver bane må være vinnbar (verifiser med motoren: et enkelt søk/heuristikk-bot i Node som prøver
mange skyv-kombinasjoner; logg hvilke som ble verifisert). Dagens brett: 7×7, 5 farger, 3 skyv, maxLen 2, 5 runder,
mål score, stjerner skalert.
Kalibrering (`node js/levels.verify.mjs`, ~40 s): to boter som bare ser det et menneske ser (treffene på brettet, ikke
påfyllet). «Menneske» = grådig ett skyv om gangen med støy og feilgrep; «God spiller» = stråle-søk over rundens skyv.
Krav: Menneske vinner vanlige baner ~70–90 % (feil utenfor 62–95 %, kap. 1 opptil 98 %), toppbaner ~40–60 % (30–68 %);
toppbanen er vanskeligere enn banen før, og banen etter er lettere (pustepause). God spiller vinner ≥ 85 % (topp ≥ 70 %)
og når 3★ i ~20–40 % av seirene (feil utenfor 12–48 %), 2★+ i ≥ 35 %. Kaskader per runde (runder med treff): median ≤ 3,
p90 ≤ 5; estimert avspilling median ≤ 8 s. Opplæringstrinn sjekkes (lovlige skyv, treff etter siste, ingen seier i
runde 1); bane 1 kan ikke vinnes i første runde; bane 1–3 har faste brett; noSpecials før kapittel 3.
Dagens brett: 7×7, 5 farger, 3 skyv, maxLen 2, 5 runder, mål score, stjerner som poenggrenser (≥1★ for ≥ 85 % av datoene,
2★ 35–85 %, 3★ > 0 og ≤ 40 %).

## store.js – API
```js
export function load() / save(data)  // nøkkel 'skyv-v2'
data = { levels:{[id]:{stars,best}}, daily:{[date]:{score,stars}}, streak:{count,last}, people:[…per farge],
         totalRescued, hood:'bear', muted:false, seenIntro:{},
         boosters:{hammer,plus,shuffle}, chests, streakReward, townMin }
export function starsTotal(data), unlockedHoods(data), townStage(data)
export const BOOSTERS, BOOSTER_KINDS, CHEST_EVERY (10)
export function chestsEarned(data), chestItems(k), claimChests(data), addBooster(data,k,n), useBooster(data,k)
// recordDaily(...) returnerer også reward:[kind…] ved rekke. Migrering: lagring uten boosters får startpakken og chests=0
// (kister for stjerner man alt har, åpnes ved neste besøk på Hjem).
```

## ui.js / main.js
Skjermer (én om gangen, myke overganger): **Hjem** (tittel, knapper: Fortsett, Baner, Dagens brett, Byen, Garderobe,
lyd av/på), **Kart** (kapitler med baner som runde knapper med stjerner, låst til forrige er vunnet), **Spill** (HUD: runde,
poeng, skyv-prikker, mål med fremdrift-ikoner; brett; knapper Ferdig/Angre/Meny), **Baneintro** (navn, mål, hva som er
nytt, med animert figur som viser det), **Resultat** (stjerner som fyller seg én og én med lyd, poeng teller opp,
«så nær»-tekst, knapper Neste/Igjen/Kart), **Dagens brett** (spill + resultat med «Kopier resultat»-knapp som lager tekst
som `Skyv og match 9.12 ⭐⭐☆ 1 240 p` + emoji-rad per runde), **Byen** (SVG-scene: hus/festplass/sirkustelt/fontene/
karusell låses opp ved 100/400/1000/2000/3200 reddede (eldre lagring beholder steder fra de gamle tersklene 25/75/150/300/500 via `townMin`); reddede figurer spaserer rundt med figSide, i sine farger og hetter),
**Garderobe** (hetter låses opp med stjerner: bunny 6, cat 15, frog 30, dino 45, unicorn 70).
Spill-skjermen har en rad med hjelpemidler (Hammer, +1 skyv, Stokk om med antall; skjult på dagens brett), et
fortsett-ark ved tap (når man har «+1 skyv») og «Trykk hvor som helst for å hoppe over» under Festparaden. Kartet viser
krone på toppbaner og «Kiste om N stjerner». Resultat viser Festparadens poeng, kister og rekke-belønning.
Etter hver runde: små replikker fra figurene i snakkebobler (per farge, f.eks. rød «Endelig!», gul «Jippi!», grønn «Fint.»,
blå «Så det der?», lilla «Drømmeaktig…», oransje «Lett match.»). Haptikk: `navigator.vibrate?.(…)` ved snap og store treff.

Stil: som prototypen (aubergine ramme, honning aksent #f4a72c, Baloo 2, lys/mørk via light-dark). Mobil først (360 px),
44 px berøringsmål, ingen horisontal scroll. Ingen energitimere, ingen kjøp, ingen lootbokser.


## Pass 2 (English): board shapes, new pieces, new goals, slide bank, hint, round summary

### Layout tokens (levels.js → engine.newGame)
- `#` = **void**: no cell. `state.grid[r][c] === null` and `state.void[r][c] === true` (`state.void` is always an N×N
  boolean array, all false when unused). `engine.isVoid(state, r, c)`. Voids are never filled, painted or targeted.
- New mods: `u` **umbrella** (`tile.umbrella = true`), `g` **guard** (`tile.guard = true`), `h` **traveller**
  (`tile.home = true`). A mod without a digit (`u`, `g`, `h`, also `z`/`s`/`k`) gets a random colour (drawn without
  creating a starting match). Specials (`B D A C`) still need a digit.

### Rules
- **Voids / shapes**: a slid line treats its non-void cells as a ring (tiles jump over voids). A line with < 2 cells
  cannot slide; a slide by a multiple of the ring length is rejected. Door lines work on the same compressed list.
  Matches and squares never span a void (void = gap in the colour grid). Refill: each hole is filled from the nearest
  edge counted in non-void cells (tie order top, bottom, left, right); tiles between the hole and the edge move one
  non-void cell inwards (a `fillStep` move may jump over voids: `from`/`to` need not be adjacent). The spawn's
  `from` is the cell just beyond the outermost non-void cell in that direction – outside the board, or a void cell
  inside the board when the shape has a gap there.
- **Umbrella**: a normal, matchable figure. The first time it would be removed (match, special effect or hammer) only
  the umbrella pops (`umbrella=false`, event `umbrella`, `stats.umbrellas++`); it is never chosen as the cell for a
  new special, nor by the finale. Next time it goes normally.
- **Guard**: never matches (its colour is cosmetic), locks **its row only** (crates lock row+col). Cleared like a
  crate – a removal next to it (4-neighbour) or a special effect/hammer hitting it – then it walks off: removed from
  the grid (not counted as rescued), `stats.guards++`, the cell is painted (paint goal) and refilled. Conductor colour
  areas skip guards and travellers. Refill avoids pushing guards (like crates).
- **Traveller** (`home`): never matches, is ignored by special effects and cannot be hammered. When the board has
  settled (no matches) any traveller standing in the **bottom cell of its column** (lowest non-void row) goes home:
  removed, `stats.home++`, event `home`, then a calm refill and further cascades if any (this repeats until stable).
  Refill prefers not to push travellers upwards (only as a last resort). `level.travellers = {max, total}`: new
  travellers arrive with refill spawns landing in the upper half (row < N/2) while fewer than `max` are on the board,
  until `total` (including the ones in the layout) have appeared (`state.travellers = {max, left}`).
- **Paint**: when the level has a `paint` goal, `state.paint` is an N×N boolean array (otherwise `null`). Every cell
  whose figure is removed by a match, special, combo, hammer or a leaving guard gets painted once
  (`stats.painted` = painted cells). Travellers leaving do not paint.
- **Slide bank** (`level.bank = max`): at round end unused slides (not counting +1 boosters) go to the bank up to `max`
  instead of +50 each; the overflow still gives +50. No banking in the last round or when the round wins the level.
  `state.bank` = banked slides; the next round starts with `movesLeft = moves + bank` (`state.bankStart`). Perfect
  round counts banked slides as available slides. `extraRound` also adds the bank.

### Goals
New `goal.type`: `paint` (`n` may be `'all'` = number of non-void cells; resolved in `newGame` and by
`engine.resolveGoals(level)` for UI that only has the level), `home` (bring n travellers home), `guard` (send n guards
away), `umbrella` (pop n umbrellas – engine supports it, not used by levels yet). `goalProgress` returns `have` from
`stats.painted / home / guards / umbrellas`.

### State additions
`state.void`, `state.hasVoid`, `state.paint` (or null), `state.bank`, `state.bankMax`, `state.bankStart`,
`state.travellers?` (`{max,left}`), `stats.{painted, home, guards, umbrellas}`; `log[i].banked` and
`resolveRound().banked` only on bank levels. `cloneState` copies all of these.

### New events (resolveRound, finale, useHammer)
```js
{type:'remove', …}                         // unchanged; now followed directly by:
{type:'paint', cells:[[r,c]…]}             // newly painted cells (only on paint levels)
{type:'umbrella', tileIds:[…]}             // umbrellas popped (figures stay); after 'stubborn', before 'wake'
{type:'guard', tileIds:[…], cells:[[r,c]…]} // guards walk away (removed); after 'crate', then 'paint' for their cells
{type:'home', tileIds:[…], cells:[[r,c]…]}  // travellers leave from the bottom; normal fillStep events follow
{type:'bank', n, total}                    // round end, before 'roundEnd': n slides banked, total now in the bank
```
Order inside a step: cascade, match, remove(+paint), activate/combo, remove(+paint)…, stubborn, umbrella, wake,
crate, guard(+paint), specialCreated, score, fillStep…; `home` comes when the board is stable, before its fillSteps.

### New engine exports
```js
export function isVoid(state, r, c)
export function lineLength(state, axis, idx)      // non-void cells in the line (ring size)
export function resolveGoals(level)               // goals with paint n:'all' resolved
export function hint(state)                       // -> null | {axis, idx, steps, gains:[{type,color,n}], points, delta, goalScore}
export function summarizeRound(res, before, after) // -> {matches, bestChain, squares, specials, combos, cascades, points, gains}
```
- `hint`: best single legal slide on top of the slides already made this round (respects movesLeft, maxLen, locks,
  voids, doors), simulated through the whole round; ranked by help to unmet goals (same score as `nearMiss`: per goal
  the fraction of what was missing), then match points. `points` = round match points with that slide, `delta` = vs.
  pressing Done now. `null` if no slides are left, the game is over, or nothing beats Done. Deterministic; ~5 ms
  typical, < 30 ms worst case on 7×7/8×8.
- `summarizeRound`: `matches` = match groups, `bestChain` (≥1), `squares` = groups with a square, `specials` created,
  `combos`, `cascades` (highest cascade level), `points` = `res.roundPoints`, `gains` = progress (capped at n) for goals
  that were not done before the round.
- Boosters: hammer returns null on void/empty/traveller; on a guard it sends it away, on an umbrella pops it. Shuffle
  never moves crates, guards or travellers and never touches voids. The finale never picks guards, travellers or
  umbrella figures.

### Content (levels 31–42) and calibration
New level fields: `bank?` (max banked slides), `travellers?: {max, total}`; new `teach` values `'paint' | 'home' |
'umbrella' | 'bank' | 'void' | 'guard'`. `CHAPTERS` has ids 9 and 10.
Chapter 9 "Out and About": 31 Chalk the Square (paint), 32 Balloon Day (home), 33 Rainy Day (umbrella), 34 Piggy Bank
(bank), 35 Picnic (mix), 36 Parade Route (mix, hard). Chapter 10 "Odd Shapes": 37 The Ring (void), 38 Plus Sign
(void), 39 On Guard (guard), 40 Hourglass (void), 41 Crossroads (mix), 42 Grand Tour (mix, hard).
The verify bots understand the new pieces: umbrellas count as "not removed" (but as umbrella progress), guards like
crates, paint = unpainted cells covered by visible matches (the last cells weigh more), travellers = already at the
bottom (large value) plus a small value for being 1–2 slides from home (down, or up and around the ring).


## Pass 3 (English): town projects, album, mastery & outfits, win streak, the Tour, settings, 2-slide hint

Levels 1–42 play **exactly** as before: everything new that is random uses its own RNG stream (`state.rareRng`, and a
one-off stream for `startSpecial`); the main streams (`rng`, `rngIncoming`) are untouched. Checked by fingerprinting
all events/scores/final boards of levels 1–42 + daily (human & good bot, 5 seeds each, hammer use included) before and
after the change: identical (rare data stripped).

### Rare figures (album "Folk in town") – levels.js `RARES`, engine
- `RARES = [{id, name, title, color, chapters?, goal?, look, hint}]`, 12 entries (ids `gus bo twins pip bea spark wim
  max lulu rose hops owl`; looks `grandpa baby twins chef doctor helmet captain dj skates flowerhat monocle professor`).
- `engine.rarePoolFor(level)` → ids that may appear: none on `tutorial` levels (or `level.noRares`); a rare is
  eligible if the level's chapter is in `chapters` OR the level has a goal of type `goal`; Tour stops: all 12.
- Refill: after a `fillBoard` (round, finale, hammer) each new tile, in spawn order, gets a chance
  `level.rareChance ?? RARE_CHANCE (0.008)` drawn from `state.rareRng` (seeded `"<seed>:rare"`) to become a rare
  (`tile.rare = id`, also set on the `fillStep` spawn copy). Only plain normal tiles; never more than one rare on the
  board; at most `level.rareMax ?? RARE_MAX (1)` per game (`state.rareSpawned`). The rare is picked among eligible
  rares of the tile's colour if any, else any eligible (the tile keeps its colour – colour is never changed).
  ≈ 40 % of games show a rare.
- A rare matches like a normal figure. When it is removed (match, special, combo, hammer, finale) the engine pushes
  `{type:'rare', tileId, rare}` directly after that `remove` (before `paint`) and appends the id to `stats.rares`
  (duplicates possible across a game). Rares leaving through a door are simply gone.

### Mastery (3 optional tasks per level) – levels.js `masteryFor`, engine `masteryDone`
- `masteryFor(level)` → exactly 3 `{id, text, n?}` (deterministic from `level.id`; `[]` for the daily puzzle): one
  "style" task (`noUndo` "Win without Undo", `noBoosters` "Win with no boosters", `fastWin` "Win with N rounds to
  spare" – only when that is not harder than 3★) and two "feats" that fit the level: `superCombo`, `conductor`
  ("Make a Conductor"), `specials` ("Make N special figures", not on special-goal levels), `perfectRound` (moves ≥ 2),
  `chain3` ("Make 3 chains", not on chain-goal levels, N ≥ 6), `bigRound` ("Rescue N in one round", N ≈ half the
  playable cells), `squares3` ("Make N squares in one round", N = 2 on 6×6, 3 on 7×7+). No special-related task on
  `noSpecials` levels. `MASTERY_IDS`, `masteryText(task)` exported.
- New `state.stats`: `rares:[]`, `undos`, `boostersUsed` (+ `boosterKinds`), `perfectRounds`, `maxChain`,
  `bestRoundRescue` (figures rescued in one `resolveRound`), `maxSquaresRound`, `made:{bearer,acrobat,conductor,circus}`.
- `undo(state, opts)` counts `stats.undos` unless `opts.count === false` (internal undos, e.g. board.js cancelling a
  duplicate applyShift, should pass `{count:false}`). `addMove`, `useHammer`, `shuffleBoard`, `extraRound` count
  boosters themselves; `noteBooster(state, kind)` is exported for anything else.
- `masteryDone(state, tasks = masteryFor(state.level))` → ids achieved; `[]` unless `state.won`. `masteryCheck(state,
  task)` for one task. `fastWin` fails after an extra (continue) round.

### Pre-booster from the win streak
`newGame(level, {startSpecial: 'bearer'|'acrobat'|'conductor'})` turns one plain normal tile (picked with its own RNG
`"<seed>:start"`) into that special; colour and everything else unchanged; `state.startSpecial = {kind, tileId, r, c}`.
Ignored on `noSpecials`, `tutorial` and daily levels. `START_SPECIALS` exported.

### Hint looks two slides ahead
`hint(state)` → `null | {axis, idx, steps, gains, points, delta, goalScore, reason, followUp}`. With ≥ 2 slides left the
`HINT_TOP = 6` best first slides (single-slide ranking: goal help, then points) are each tried with every second slide;
first slides are ranked by the best goal help (then points) reachable within two slides. `followUp` = `{axis, idx,
steps}` when the benefit needs the second slide (else `null`); `gains/points/delta/goalScore` describe the whole plan.
`reason` is a short English banner text, e.g. "Makes a 2×2 square", "Sets up a square for your next slide",
"Rescues 4 reds", "Wakes 2 sleepers", "Chain ×2 – lots of points", "Brings a traveller closer to home", "+120 points".
Deterministic; ≤ ~35 ms on 7×7, ~45 ms on 8×8 (maxLen 3) once warm, measured under load (first call ~80 ms, JIT).

### The Tour – levels.js `tourLevel(n)`
- Deterministic level object `{id:'tour-'+n, tour:n, chapter:'tour', festival, hard, name, intro, N, C, moves, maxLen,
  rounds, seed:'tour-'+n, goals, starRounds, layout?, doors?, travellers?}`; every 5th stop `festival: true` (8×8,
  ≥ 2 goals, `hard`; first win gives a chest via `store.recordTour`).
- Main goal rotates through `TOUR_GOALS` (rescue, paint, wake, score, crate, home, square, guard, special, chain; offset
  by 3 per block of 5); obstacle goals (wake/crate/guard/home) come with a volume partner goal (rescue or paint).
  Void shapes (`TOUR_SHAPES`), stubborn/umbrella decoration from block 1/2, doors on some stops.
- Difficulty = ramp over the first 40 stops (then flat) + sawtooth inside each block of 5 (stop 1 easy → stop 4
  hardest → festival). Goal sizes come from measured per-round progress of the human bot (`TOUR_RATES`, 20th percentile),
  scaled by board size, colours, slides and obstacles; star rounds from the good bot's typical win round.
  `TOUR_TUNE[n] = [goalFactor, starShift]` fine-tunes stops 1–40 (bot-calibrated); later stops use the model alone.
- `levels.verify.mjs --tour[=40]` (also part of the full run) plays stops 1..N: ordinary stops human 62–95 % (target
  70–90 %), festival stops 40–78 % (target 50–70 %), good bot ≥ 85/70 %, stars as for levels.

### Chapter stories
`CHAPTERS[i].story = [{who, text}]` (2–3 lines), townsfolk in `TOWNSFOLK` (Mayor Puff, Granny Knit, Baker Bun, Tilly
the Builder, Ringmaster Rollo, Lamplighter Lou). Completing chapter k unlocks the project with `chapter: k`; its story
mentions it.

### store.js additions
```js
PROJECTS = [{id, name, cost, chapter, desc, by}]   // 12: houses bakery square garden circus fountain carousel
                                                   // bandstand ferris bridge balloons stage; costs 50…650 (sum 4250)
townState(data) -> {helpers, spent, built:[ids], available:[≤3 projects], locked:[…], next, canBuild:[ids], done}
build(data, id) -> bool        chapterDone(data, chapterId)    pendingStories(data) -> [chapterIds]   markStorySeen(data, id)
addRares(data, ids) -> ids new to the album        albumCount(data)
recordMastery(data, levelId, ids) -> newly earned  // 'tour-N' ids go to data.tour.stops[N].mastery
medalsTotal(data)   OUTFITS = [{id, name, slot, medals}]   unlockedOutfits(data)   equipOutfit(data, id, on=true)
recordWinStreak(data, won) -> streak   startSpecialFor(streak) -> 'bearer' (3+) | 'acrobat' (5+) | 'conductor' (8+) | null
recordTour(data, n, score, stars) -> {prevStars, prevBest, newBest, gainedStars, first, chest:[kinds]|null}
tourUnlocked(data)   tourNext(data)   isTourStopUnlocked(data, n)
```
- `data` gains `town:{built, spent}`, `album:{id:count}`, `outfit:{slot:id}`, `winStreak`, `bestWinStreak`,
  `tour:{best, stops:{[n]:{stars, best, mastery?, chest?}}}`, `settings:{colorblind, fast}`, `storySeen:{[ch]:true}`,
  `levels[id].mastery?`. `helpers = totalRescued − town.spent`. Available projects: unlocked (chapter done, 0 = from
  start) and not built, first 3 in list order.
- Outfits (slot → medals): scarf (neck, 3), sunglasses (eyes, 9), badge (chest, 18), partyhat (head, 30), cape (back,
  45), sneakers (feet, 64). Several slots can be worn at once.
- Migration: saves without `town` get the old places (TOWN_STEPS: houses, square, circus, fountain, carousel) unlocked
  by the old thresholds/`townMin` as built projects; their cost is counted as spent but never more than `totalRescued`
  (helpers ≥ 0). `townStage(data)` = number of TOWN_STEPS ids built; `nextTownStep(data)` = first unbuilt old place
  with `at = spent + cost`. All other new fields default safely; invalid outfits/settings are dropped.
- Tour stars do not count in `starsTotal` (hoods/chests unchanged); festival stops give a chest (`chestItems(n/5)`) once.


## Pass 4 (English): Snow Day – snow, snowmen, chapter 11, Ice Rink, snowy Tour stops

Levels 1–42, Tour stops 1–40 and the daily puzzle play **exactly** as before (fingerprinted before/after: all events,
scores, final boards, hint/nearMiss/summarizeRound/goalProgress/masteryDone, finale and hammer for human & good bot;
identical, ignoring the new zero-valued `snow`/`snowmen` summary fields). Only Tour stops that are now snowy changed.

### Layout tokens
- Suffix `*` / `**` on any non-void token = **snow** with 1 / 2 layers on that cell: `.*`, `2**`, `3s*`, `m*`, `z**`
  (a bare `*` / `**` = `.` with snow). `#*` and `***` are errors. Snow belongs to the **cell** (like paint): it never
  moves when a line slides or refills.
- Mod `m` = **snowman** (`tile.snowman = 2` = hits left; `engine.SNOWMAN_HITS`). With or without a colour digit
  (`m`, `3m`); its colour is cosmetic.

### Rules
- `state.snow` = N×N numbers (layers left, 0 = none), or `null` when the layout has no snow. `state.snowInit` = the
  starting layers (never mutated). `cloneState` copies `snow`.
- Whenever a figure is **removed** from a snowy cell (match, special, combo, hammer, finale, a guard walking off, a
  snowman melting) one layer there is cleared. Figures that merely react (stubborn, umbrella pop, waking, crate)
  are not removed, so the snow stays; a cell that becomes a new special keeps its figure (and its snow). Travellers
  going home and figures leaving through doors do not clear snow.
- **Snowman**: never matches, never locks a line, slides/refills/shuffles like a sleeper. It takes one **hit** per
  resolve step from a removal on a 4-neighbour cell, a special/combo area covering it, or the hammer (at most one hit
  per step, like crates). At 0 it **melts**: removed (not counted as rescued), its cell painted / cleared of one snow
  layer, refilled. Conductor colour areas skip snowmen; the finale, startSpecial and rares never pick them.
- Stats (only on levels with snow or snowmen; otherwise the keys are absent, so old stats objects are unchanged):
  `stats.snow` = cells **fully** cleared (layers reached 0), `stats.snowLayers` = layers cleared, `stats.snowmen` =
  snowmen melted, `stats.snowmanHits` = hits.

### Goals
`{type:'snow', n}` "Clear N snowy squares" (`have = stats.snow`; `n:'all'` = number of snowy cells in the layout) and
`{type:'snowman', n}` "Melt N snowmen" (`have = stats.snowmen`; `n:'all'` = snowmen in the layout). Both resolved by
`newGame` / `engine.resolveGoals(level)`.
`hint` / `nearMiss` rank half-done work too (a first snowman hit = ½ snowman; one of two layers = ½ cell). Such a gain
appears in `hint().gains` as `{type, color, n:0, partial:true}`; `nearMiss().gains` never contains partial entries.
Hint reasons: "Clears 3 snowy squares", "Digs into the deep snow", "Melts a snowman" / "Melts 2 snowmen", "Thaws a
snowman halfway", and "Two slides …"/"Sets up …" variants. nearMiss text for snow/snowman misses (when nothing else
names it): "1 slide away from clearing 3 snowy squares" / "… melting a snowman" / "… thawing a snowman".
`summarizeRound` → also `snow` (cells fully cleared this round) and `snowmen` (melted this round); always present.

### Events
```js
{type:'snow', cells:[[r, c, layersLeft]…]}       // directly after the 'remove' (and its 'rare'/'paint') that caused it;
                                                  // also after 'guard'(+paint) and after a melting 'snowman'(+paint)
{type:'snowman', tileIds:[…], left:[…], cells:[[r,c]…]}   // hits this step; left[i] = hits left (0 = melted & gone)
```
Order inside a step: …, stubborn, umbrella, wake, crate, guard(+paint+snow), snowman(+paint+snow for the melted),
specialCreated, score, fillStep… A melted snowman's cell is refilled like a guard's.

### Content
- `CHAPTERS[10]` = `{id: 11, name: 'Snow Day', intro, winter: true, story}` (Mayor Puff, Granny Knit, Tilly the
  Builder; the story names the Ice Rink).
- Levels 43–48 (all `winter: true`): 43 First Snow (snow, 2 slides), 44 Snowmen (snowman + rescue), 45 Deep Drifts
  (two-layer snow), 46 Sledding Hill (void ring + snow + snowmen), 47 Snowball Fight (snowmen, sleepers, snow),
  48 The Big Freeze (`hard`: deep snow, snowmen, guards, bank 1). New `teach` values `'snow' | 'snowman'`.
  Calibrated (48 seeds): human 90/90/90/81/83 %, hard 48: 46 % (good bot 92 %); 3★ in 17–46 % of good-bot wins.
- `level.winter: true` = purely cosmetic hint for the board (hats/earmuffs) and screens (winter theme).
- Rares: no new rare; Lulu (skates) now also has `chapters: [11]`, so she can appear in Snow Day. Pools for levels
  1–42 are unchanged.
- store.js: new project `{id: 'rink', name: 'Ice Rink', cost: 700, chapter: 11, by: 'Tilly the Builder'}` (13 projects,
  costs sum 4650). `tourUnlocked` is tied to level 42 (`TOUR_UNLOCK_LEVEL`), not to the last level, so the Tour stays
  open for players who finished chapter 10. Level 43 unlocks when 42 has a star (as always).

### Tour snow stops (from stop 41)
`isTourSnowStop(n)`: from `TOUR_SNOW_FROM = 41`, one ordinary stop per block of 5 (position `block % 4`: 41, 47, 53,
59, 61, …) and the "Snow Carnival" festival (every 10th block: 70, 120, …). Such a stop has `winter: true`, a winter
place name, main goal `{type:'snow', n}` (n = snowy cells − 10 % slack), 1–2 snowmen (festival 3–4, plus a `snowman`
goal), no void shape, no snow in the corners, two-layer snow only inside the edge, 5 rounds (festival 6), star rounds
`[R−1, R−2]`. Tuned with `TOUR_SNOW` (bots, 24 seeds, stops 41–200): ordinary stops human ≈ 81 % on average
(50–100 %), Snow Carnival ≈ 58 %. Stops 1–40 never have snow (checked in levels.verify.mjs and the tests).

### Verify bots
`visibleValue` counts snow under visible matches (1 per one-layer cell, ½ per deep cell, more for the last ones) and
snowmen next to visible matches (220 for a melting hit, 130 for a first hit). `levels.verify.mjs` now expects 48 levels,
checks snow/snowman goals against the layout, `winter` on chapter 11 / snowy levels, and Tour stops 1–160 (no snow
before 41, `winter` ⇔ snow, valid & deterministic).

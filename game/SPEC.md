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
  kvadrat k i gruppen, kaskade = 1,2,3… for hvert nytt treff-steg i samme runde, kjede = antall rekker i kjeden
  (rekker av ulik farge ende mot ende i samme linje, se prototypen).
- Fjernede celler fylles fra **nærmeste kant** (likt: ovenfra, nedenfra, venstre, høyre), én rute per steg, som i prototypen.
  Nye brikker trekkes fra motorens deterministiske RNG.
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
`crate` (knus n kasser). Banen vinnes når alle mål er nådd innen `rounds` runder. Stjerner: `stars:[s1,s2,s3]`
poenggrenser; 1 stjerne krever at banen er vunnet.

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
export function nearMiss(stateBeforeResolve)    // -> null | {text, delta}  f.eks. "1 skyv unna kjede ×2 (+240)"
export function goalProgress(state)             // -> [{type,n,color?,have,done}]
export function isWon(state), isOver(state), starsFor(state)  // starsFor -> 0..3
export function peekIncoming(state, axis, idx, steps)
```

### state
```js
{ level, N, C, grid:[[tile|null]], rng, rngIncoming, round, rounds, moves, movesLeft, maxLen,
  score, undoStack:[…], stats:{removedByColor:[…], chains, squares, specials, woken, crates},
  doors:{rows:Set, cols:Set}, over:false, won:false, log:[…] }
tile = { id, color, kind:'normal'|'bearer'|'conductor'|'acrobat'|'circus', sleep?, stubborn?, crate? }
```

### Hendelser fra resolveRound (board.js spiller dem av i rekkefølge)
```js
{type:'cascade', level}                                     // nytt treff-steg starter (1,2,3…)
{type:'match', groups:[{id, color, cells:[[r,c]…], tileIds:[…], sq, chain, points, special?:{kind,r,c,tileId}}]}
{type:'activate', tileId, kind, r, c, cells:[[r,c]…], tileIds:[…], points}  // spesial utløses (før remove)
{type:'remove', cells:[[r,c]…], tileIds:[…], reason:'match'|'special'}
{type:'stubborn', tileIds:[…]}                              // sta mister sta-heten (blir stående)
{type:'wake', tileIds:[…]}, {type:'crate', tileIds:[…]}
{type:'specialCreated', tileId, kind, r, c}
{type:'fillStep', moves:[{tileId, from:[r,c], to:[r,c]}], spawns:[{tile, from:[r,c] (utenfor brettet), to:[r,c]}]}
{type:'score', points, total}
{type:'roundEnd', unusedBonus, perfect, roundPoints}
```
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
- Sakte film: fra kaskade 3 og ved spesialer kjøres avspillingen med tidsfaktor 0.6 og lett zoom; skjermristing ved circus/conductor.
- Brettet skalerer til bredden (maks ~560px), touch-action:none, fungerer med mus og touch.
- Respekter `prefers-reduced-motion` (kortere, ingen risting/zoom).

## fx.js – API
```js
export function createFx(boardEl) -> { confetti(x,y,colors,n), burst(x,y,color), shake(power,ms),
  slowmo(factor,ms), bubble(x,y,text,ms), floatText(x,y,html), timeScale() }
```
Canvas-overlay med requestAnimationFrame; partikler med fysikk (tyngde, luftmotstand, rotasjon). Ingen søppel når inaktiv.

## audio.js – API
```js
export function createAudio() -> { unlock(), hei(step), clasp(), snap(), whoosh(), cheer(size), star(i), pop(),
  stomp(), door(), thud(), ui(), win(), lose(), setMuted(b), muted }
```
Alt syntetisert med WebAudio. «hei» = kort stemmelignende formant-lyd (to formanter for «æi»), tonehøyde stiger med steg.
Må lages første gang i en brukerhandling (`unlock`). Volum behagelig, ingen klipping (bruk en master-kompressor).

## levels.js – API
```js
export const LEVELS   // 30 baner, i kapitler som introduserer én ting om gangen
export function dailyLevel(dateStr)  // 'YYYY-MM-DD' -> level, deterministisk fra dato
```
level = `{ id, chapter, name, intro, N, C, moves, maxLen, rounds, seed, goals, stars:[s1,s2,s3], layout?, doors? }`.
`layout` (valgfri) = array av N strenger, én token per celle separert med mellomrom. Token = fargesiffer 0–5,
eventuelt med modifikator: `0z` sovende, `0s` sta, `0k` kasse,
`0B` bearer, `0D` conductor, `0A` acrobat, `0C` circus, `.` = trekkes fra RNG. Eksempel: `"0 1 2z 3 . 0k"`.
Kapitler: 1 Grunnleggende (5×5/6×6, 3–4 farger), 2 Kvadrater og kjeder, 3 Spesialfigurer, 4 Sovende, 5 Sta, 6 Kasser,
7 Dører, 8 Alt sammen. Hver bane må være vinnbar (verifiser med motoren: et enkelt søk/heuristikk-bot i Node som prøver
mange skyv-kombinasjoner; logg hvilke som ble verifisert). Dagens brett: 7×7, 5 farger, 3 skyv, maxLen 2, 5 runder,
mål score, stjerner skalert.

## store.js – API
```js
export function load() / save(data)  // nøkkel 'skyv-v2'
data = { levels:{[id]:{stars,best}}, daily:{[date]:{score,stars}}, streak:{count,last}, people:[…per farge],
         totalRescued, hood:'bear', muted:false, seenIntro:{} }
export function starsTotal(data), unlockedHoods(data), townStage(data)
```

## ui.js / main.js
Skjermer (én om gangen, myke overganger): **Hjem** (tittel, knapper: Fortsett, Baner, Dagens brett, Byen, Garderobe,
lyd av/på), **Kart** (kapitler med baner som runde knapper med stjerner, låst til forrige er vunnet), **Spill** (HUD: runde,
poeng, skyv-prikker, mål med fremdrift-ikoner; brett; knapper Ferdig/Angre/Meny), **Baneintro** (navn, mål, hva som er
nytt, med animert figur som viser det), **Resultat** (stjerner som fyller seg én og én med lyd, poeng teller opp,
«så nær»-tekst, knapper Neste/Igjen/Kart), **Dagens brett** (spill + resultat med «Kopier resultat»-knapp som lager tekst
som `Skyv og match 9.12 ⭐⭐☆ 1 240 p` + emoji-rad per runde), **Byen** (SVG-scene: hus/festplass/sirkustelt/fontene/
karusell låses opp ved 25/75/150/300/500 reddede; reddede figurer spaserer rundt med figSide, i sine farger og hetter),
**Garderobe** (hetter låses opp med stjerner: bunny 6, cat 15, frog 30, dino 45, unicorn 70).
Etter hver runde: små replikker fra figurene i snakkebobler (per farge, f.eks. rød «Endelig!», gul «Jippi!», grønn «Fint.»,
blå «Så det der?», lilla «Drømmeaktig…», oransje «Lett match.»). Haptikk: `navigator.vibrate?.(…)` ved snap og store treff.

Stil: som prototypen (aubergine ramme, honning aksent #f4a72c, Baloo 2, lys/mørk via light-dark). Mobil først (360 px),
44 px berøringsmål, ingen horisontal scroll. Ingen energitimere, ingen kjøp, ingen lootbokser.

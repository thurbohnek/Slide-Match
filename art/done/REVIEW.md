# REVIEW – pass 9: the game itself (not graphics)

## Fixed
- **A goal could become impossible.** On door levels a figure the goal needs could be slid out for good (levels 28 and 30 have no
  spare sleepers; level 26 has one). The last ones needed now come back in through the opposite door, with a one-line message.
  Spare ones still leave. Random draws and ids are unchanged. (engine.js `doorReturns`, main.js `doorBack`; STAGE added the drag preview; I saw it in the code, not on screen.)
- **Damaged storage.** A damaged `skyv-v2-seen` gave an error in every round; odd values in the save could stop loading; readable
  data that is not a save was lost without a copy. All fixed. The birthday list in the "seen" key is now capped. (main.js, store.js; STAGE fixed `skyv-fxseen`.)
- **Levels 13 and 25, 3 stars.** 13: 33 -> 31 blues. 25: 16 -> 15 yellows. 100 games each, good bot, share of games with 3 stars:
  13: 10 % -> 17 %. 25: 12 % -> 15 % (small; inside the noise of 100 games, but the goal is strictly easier).
- **Tour stops 61-150, both roads: tuned one by one** (162 boards; levels.js TOUR_TUNE, TOUR_TUNE_ALT). Before, a normal player won
  only 3 % at stop 139, 0-6 % at 144, 27 % at 79, and nearly 100 % on many others. In the tuning games every stop now lands at 53-97 %,
  own road within 9 points of its target, second road within 16 (targets: 90 -> 75 % through a region, 60 % at festivals).
  3 stars: 25 boards were hard to place, so they were measured again with 40 games. 13 star limits changed; all 25 are now reached
  by the good bot in 22 % or more of games.
- **Tour stops from 151 on: better general scaling** (levels.js `tourFix`, learnt from the tuned stops). Tested on 54 boards it had not
  seen (151-180, 24 games each): average distance from the target 23 -> 15 points, boards under 40 % wins 8 -> 2, never lost 14 -> 7.
- **Half-played games survive the changes.** A game left on a changed level or stop continues with its old goals (levels.js `olderEditions`).
- **Narrow phones** (done by ICONS on request): Continue text and Newest in town wrap to two lines, Wardrobe title no longer covered.

## Checked
- engine.test.mjs in game/: 199 ok, 0 failed, several runs, hint speed test included.
- The four old saves load and save identically in the live and the new version. Levels other than 13, 25 and Tour 1-60 are identical.
- Damaged saves: 4000 random ones (found the faults), 4000 again after the fix without errors; 400 half-played games.
- HTML injection through names, places, lines and a saved game: none ran (39 checks, on the live version, same escaping code).
- In the browser: levels 1-3 as a new player; every main screen and one level with the all-48 save (390) and the Tour save (320);
  level 28 door case with undo; level 13 and Tour 64 started in the live version and continued in the new one; keyboard slide and undo.
- Tour 61-1000, both roads, without playing: every board builds, no goal asks for more pieces than there are, goals do not grow with distance.
- Tour 139 played to the end in the browser with the new look.
- Memory: about 5 MB and steady over 12 screen changes. (Handlers rise to ~820 at start while figure parts load, then stop.)

## Not checked
- Stops from 151 on are not tuned one by one, so single ones can still be off: 162 and 174 (second road) were the hardest found, 38 % and 25 %.
- Tuning is done with bots, 32 + 20 games a board, so a stop can be about 10 points off. Real players may differ.
- To tune further: `cd art/review; node tune.mjs 1 151 180; node tune.mjs 2 151 180; python3 apply.py; node stars3.mjs` (then copy its star limits).
- Levels 4-48 were not all played by hand; a real screen reader, a real phone, landscape and dark mode were not tested by me.
- Memory was not measured over hours of actual play.

## Leftovers
- Level 11 (Conga Line): a weak bot that sees only 30 % of the slides wins 5 %, the normal bot 67 %. Left alone; watch real players.

## Ideas (not built, ranked)
1. A first-time sentence on door levels: figures that go out do not come back.
2. One more guided slide in level 11, to teach chains.
3. Let the hint mention the goal that is furthest behind.

# PLAY – independent playtest (pass 9)
Status: finished. Scripts and pictures: `art/play/`.

## Bugs found and fixed
1. **Figures walked in invisible.** New figures were blank for 1-26 frames (up to 1.2 s), and the copy that comes round the edge in a drag for 1-3 frames. `tilecanvas.js`: an empty layer is now painted at once. It came back once through a loading change; LOAD fixed that.
2. **A quick flick on a stalled page was lost** (finger lifted before the page had seen the moves). `board.js` onUp now uses the lift position; the long-press card also waits for queued moves (holdFire).
3. **Esc on the figure card also opened the pause menu.** `ui.js`.
4. LOOK fixed after my report: "New best!" stamp over the text, round card over the bottom row, three-line comment touching the board.
5. **Black square when a level ended** (also in v11): the board was removed before the screen had faded. The still picture now stays during the fade. `board.js` destroy().
6. **Round counter jumped on after a win** ("5/8" after winning in round 4, also in v11). `ui.js` updateHud.

Checked, not a bug: for a few minutes a message icon covered the board and swallowed drags; that was a half-finished edit (scenes.css must ship together with ui.js). Back on the home screen leaves the app, as in v11.

## Played or tested in the browser
- Real drags: new player levels 1-5, then 6, 7, 8, 12, 17, 19, 21, 23, 26, 27, 28, 30, 33, 35, 37, 40, 41, 43-46, 48 (every chapter), Tour 33, 34, 36 and 48 (other road), 41, 60, Encore 10. Every frame was checked for figures that are not painted: 0 in the final version, also with images arriving 2.5-18 s late.
- All 5 specials and 15 super combos as picture strips: clear what matched and why. The combo name lies over the board about 1.3 s and is see-through. Victory Parade, perfect round, crates, snow, rope and umbrellas seen in pictures.
- Sounds: same order as v11 in the 18 effects compared (conductor, circus, postman and all combos). Times mostly within 50 ms; four postman combos and Acrobat + Circus had single sounds up to 184 ms later.
- Doors: the sent-back sleeper is visible all the way during a slow drag, forward and back, rows and columns.
- Hammer (aim, cancel, use, undo), +1 Slide, +1 Round, Shuffle, hint, long press, keyboard and spoken tiles, pause, resume after reload, Back on every screen, two tabs, reset, full storage, no storage. Theme and rotation switched in the middle of a cascade and of a drag. Colour-blind + dark 360x640, reduced motion in landscape, Fast.
- Old saves (4): 33 fields identical to v11, and the same after reload.
- Monkey: 14 completed runs, about 30 minutes, five screen sizes: 0 page errors, 0 stuck games, no progress lost. In two runs it pressed Back at home and left the app; I first stopped one of these by hand.
- engine.test.mjs: 199 ok.

## Not fixed
- 360x640: the end-of-round card covers the bottom row for a moment (touches go through).
- The "it came back in the other side" message can be replaced at once by the general "Stuck?" tip (seen once, level 28).

## Not tested
- Real phone, Safari, Firefox, real screen reader; sound was not listened to, only times compared.
- Levels not listed above, except as the monkey met them. Rehearsal stage: one round only.
- Guards and travellers were played but their effects not studied closely in pictures.
- Speed against v11 in the final version (main does this). An earlier rough run at 4x slowdown, two each: new 20-23 ms per frame in drags and 75-84 in a round, v11 35-36 and 103-110.
- Combo strips and sound times were made before the last edits of LOAD, LOOK and me.

# FX – game feel

## Changed
- `game/js/fx.js`: new pooled particle system (max 240) drawing from one rendered atlas, `game/img/fx.webp` (40 sprites, 114 KB). Confetti is gone. On the light cream board, light effects get a saturated colour and soft ones a faint shadow. Simple shapes are drawn if the atlas does not load.
- `game/js/board.js`: slide landing squash, weight on drop-in, match hit then settle, own moments for the five specials and the super combos, build-up from cascade 2, happier exits, new win moment. Combo names now sit above or below the pair instead of on top of it.
- `game/js/figures.js`: effect decorations and small props use the atlas, drawn versions kept as fallback.
- `game/js/audio.js`: one new quiet sound, `chime`, on the match hit.
- Sources and test scripts: `art/fx/`. `edit1.py`–`edit6.py` are applied; do not run them again.

## Checked
- Round duration (`dur.cjs`, virtual clock, 8 identical rounds per mode, v11 / new): normal 25189 / 25189 ms, Fast 16170 / 16170, reduced motion 14054 / 14054.
- `modes.cjs`: 390x740 light, 360x640 dark, 740x390 light, Fast, skip, reduced motion, atlas blocked. All end with a full board, no particles left, no page errors. Skip also tried at 12 different times.
- Real mouse drag of a row and a column (`drag.cjs`): registers, no errors.
- Strips studied: match, five specials, seven of the 15 super combos, drop-in, slide, hammer, win.
- CPU per frame in a chain of five (`perf.cjs`, main-thread time, one run each, not throttled): v11 26.9 ms; new 37.3; new with effects off 38.6; new with figure images blocked and effects on 28.3. So the extra cost follows the rendered figures, not the effects. RIG has been told.
- Sound peaks (`peaks.cjs`, 24 seeded runs, v11 / new): match .751/.753, cascade 3 .715/.727, cascade 6 .824/.829, circus .604/.604, combo .848/.848. No clipping, highest peak unchanged, but three moments are up to 0.15 dB higher than v11.

## Not checked
- Real 4x CPU throttling: my one attempt had no valid chain and was on an overloaded machine, so it is not used. No real phone or GPU.
- The other eight super combos were not looked at; they share the same code. Nor were the finale, perfect round, crates, snow, rope and pause.
- Sound was measured, not listened to. Sync was not measured; sounds start from the same code points as the visuals.
- CSS animations (match flash, hammer swing) do not move in the strips, so their motion was not studied.
- Most strips were taken before the last figures and board floor landed. Win, hammer and match were retaken after.

## Left over
- Frame cost of the rendered figures (RIG/WEAR).

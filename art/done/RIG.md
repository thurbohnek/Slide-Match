# RIG – figures in the rendered look (pass 9)

## What changed
- All six hoods (bear, bunny, cat, frog, dino, unicorn) in 6 colours + guard, front, side and 16 turn angles are Blender renders on the old joints. Faces, hair, hands and shoes too. Eyes, brows, mouth, arms and legs are still vector (they bend freely; `.ey` works as before).
- Board figures are chubbier: head 1.38x (bunny/unicorn 1.28x, tall hats 1.16x by WEAR), bigger eyes, mittens. Approved by main.
- Resting pose among strangers is now open (hands at the hips) instead of crossed arms. Hands at the cheeks lie in front of the hood, raised arms behind it. The arm that holds the figure above points further out.
- Ears and hats in the top row may stick out 8 px over the board frame (`overflow-clip-margin`; browsers without it clip at the edge as before).
- The drawn figures are still there: used when a pack is missing, swapped when it arrives.

## Files
- `game/js/figures.js` (R3 branches in drawFront/drawSide/drawTurn, poses()), `game/js/sprites.js` (needPack, onPacks, sprAt, sprPair, sprInline).
- Small edits: `main.js` (boot waits max 1.2 s for the hood), `board.js` (redraw when a pack arrives, SMALL_PX 140, edge clipping), `ui.js` (sprInline for images), `index.html` (preload rig.webp).
- `game/img/rig.webp`, `hbear`, `hbunny`, `hcat`, `hfrog`, `hdino`, `hunicorn` (.webp, 0.31–0.39 MB each for the ones I looked at). Only the chosen hood is loaded before play.
- Render: `art/rig/go.sh HOOD…` (shots2.py → recolor.py → join.py → pack). Most colours are recoloured from the blue render, not rendered.

## Speed, compared with v11 (busy machine, no GPU, large spread)
4x slowdown, bear, level 12, two runs each, last version:

| | v11 | new |
|---|---|---|
| Idle 4 s, renderer CPU | 2950 / 2960 ms | 2180 / 2010 ms |
| Idle 4 s, frames | 28 / 35 | 20 / 15 |
| 3 row drags, renderer CPU | 5370 / 4710 ms | 6160 / 6980 ms |
| 3 row drags, frames | 73 / 68 | 70 / 69 |

- **The goal "not slower than v11" is NOT reached.** Dragging costs about 15–50 % more CPU at about the same frame count; idle uses less CPU but gives fewer frames. Without slowdown, idle was about equal (3 runs each).
- These numbers are for the whole new game, so they include the other agents' work.
- Known cause that is left: every new pose makes about 6 new `<image>` elements, and cloning them is slow (`cloneNode` is the top item in the idle profile, 3–4x v11). Next step: fewer images per figure, e.g. both shoes as one.
- Tried and dropped: whole figures as bitmaps while walking. Making them cost more than it saved on short drags.
- After these measurements PERF took over all speed work on the board (canvas painter). The table is from before that change; my findings are handed over.
- FX measured about 10–13 ms extra per frame in a big chain. That was before the last speed fixes; I have not measured a cascade again.

## Checked (own screenshots)
- Every hood large (6 poses/turns); bear on a full sheet.
- Boards: 390x740 light and dark, 360x640 dark, 740x390 light. Winter, colour-blind symbols, guard, crate, sleeper, conductor, reduced motion.
- Home, wardrobe, town. Pack blocked: the drawn figures show and the level starts.
- About 750 screencast frames of drags and a round, looked at in samples: no missing parts seen.
- `engine.test.mjs`: 198 ok, 1 fails (hint under 50 ms). v11 also has 1 failure (195 ok); I did not compare which one.

## NOT checked
- A real phone, a GPU, Safari, Firefox.
- The moment a late pack swaps in (in my test it had already arrived at the first picture).
- The town photo, Pip, twins and each rare friend close up in the final version.
- Full sheets of all turns for the five other hoods.
- A round or cascade with 4x slowdown in the final version.

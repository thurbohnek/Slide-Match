# PERF – figures on canvas (pass 9)

## Changed
- Board figures are no longer SVG in the page. Each figure has two `<canvas>` layers (legs, breathing upper body), plus one for crates/umbrellas and one for floating notes when needed. `figures.js` is still the only source of the drawings; menus still use SVG.
- New files: `game/js/tilepaint.js` (SVG string to display list, painting, cache), `tilecanvas.js` (layers on the board), `tileworker.js` (the same painter in a worker, so chains do not wait for painting).
- First picture of a figure is painted at once, later ones in the worker and shown when they arrive, normally by the next frame. A pose can therefore be about one frame late.
- Without a worker, or without `bitmaprenderer`/`OffscreenCanvas`, everything is painted on the page. Content the painter does not know (the "hic" text) is shown as SVG as before.
- `sprites.js`: `sprRefs`, `sprExpand`, `sprByUrl`. `figures.js`: board drawings name their sprites instead of cropping them. `fx.js`: the particle canvas is hidden when there are no particles.
- TOWN also uses `compile()`/`paint()` from `tilecanvas.js`.

## Speed against v11
Final code, level 9, 390x740 dpr 2, 4 runs each, alternating, median. Headless Chrome without a GPU. "4x" slows only the page's main thread; workers (new) and raster threads (v11) are not slowed.

| 4x slowdown | main thread ms/frame, v11 → new | fps | CPU of renderer + GPU process, whole part |
|---|---|---|---|
| Idle 4 s | 13.8 → 12.2 | 57 → 60 | 6280 → **7400 ms** |
| 3 row drags | 22.0 → 18.5 | 40 → 48 | 11850 → 11770 |
| 2 column drags | 12.7 → 12.0 | 56 → 58 | 6260 → 6030 |
| Big chain | 77.7 → 56.8 | 14 → 21 | 13530 → 13490 |

| No slowdown, same frames (virtual clock) | main thread ms/frame, v11 → new | CPU, whole part |
|---|---|---|
| Idle | 2.7 → 2.3 | 1640 → **2140 ms** |
| 3 row drags | 9.6 → 6.5 | 4040 → **4510** |
| 2 column drags | 5.4 → 4.5 | 2040 → 2030 |
| Big chain | 20.7 → 8.5 | 18400 → 12670 |

- Main thread and frame rate: at least as good as v11 in every part, clearly better in chains and row drags; column drags at 4x are only marginally better.
- **Not reached: total CPU in idle** is 18–30 % above v11, and 12 % above in unslowed row drags. It is in the compositor and the software GPU process. The SVG version was also above v11 there (2130 against 1570 in an earlier run; the new code gave 1980 in that run). On a phone this could mean more battery use; not measured.
- An earlier run of nearly the same code (5 runs) gave larger gains (chain 68 → 36 ms, rows 21 → 14 at 4x). The table shows the later, weaker run because it is the final code.

- **All speed numbers above are from before a later fix by PLAY.** New figures walking in, and the wrap copy in a drag, were left to the worker while still empty, so they were invisible for 1-26 frames. My tests did not count blank frames and missed it. Empty layers are now painted at once on the page (`show()` in `tilecanvas.js`); PLAY reports 0 blank frames after. This moves some work back to the main thread in chains and drags; the comparison with v11 must be measured again (PLAY does chains at 4x).

## Same picture
`pix.cjs`: 592 drawings (6 hoods, 6 colours, kinds, obstacles, rare looks, outfits, side, turn, small, colour-blind), eyes open and closed, SVG against canvas, dpr 2: mean difference 0.26 of 255 (worst drawing 0.56); pixels off by more than 24: median 0.08 %, worst 0.37 %. Single edge pixels differ by up to 180. The worker path gives the same figures. dpr 1 and 3 were compared before the last edits, with similar or smaller differences. At dpr 2.625 only an earlier version was compared (mean 0.29).

## Memory, dpr 3, after drags and a round
| | 7x7 (level 9) | 8x8 (level 30) |
|---|---|---|
| Layers on the board | 6.1 MB (98) | 6.3 MB (128) |
| Kept drawings (limit 24 worker + 8 page) | 24.3 | 24.1 |
| Cut sprites | 4.7 | 6.6 |
| Unpacked atlases in the worker | 15.1 | 50.5 |

The caches are released when the board closes. Whole renderer process: v11 294 / 436 MB, SVG version 551 / 749, new 536 / 795. So the new game uses far more memory than v11, mostly not because of the canvases. One sample each, before the last two small edits.

## Checked
- Two rounds each on levels 3, 12, 22, 30; Fast on 9, 17, 41; reduced motion on 14, 33; dark + colour-blind 360x640 on 26, 46: no page errors.
- Screenshots: obstacles and rare looks, hint ghost row, hammer, inspect, rotation, theme change, late packs, blocked packs, reduced motion, mid-drag, mid-chain. Mid-drag and mid-chain also with no OffscreenCanvas and with a software GPU (looked at), and without a worker (only checked for errors).
- `engine.test.mjs`: 199 ok, 0 failed.

## Not checked
- A real phone, a real GPU, Safari, Firefox. Loss of graphics memory in the background has handling but was not provoked.
- Pose delay on a slow or single-core phone. Blinking was compared as still pictures, not watched in motion.
- Focus/spoken tiles, birthday child and lucky boards were not looked at separately.
- The town screen by me. TOWN saw the townsfolk looking right by day after the painter change; night not confirmed.
- Found by TOWN, not changed: `figures.js:70` redraws every waiting figure on a page when a pack arrives (about 1 s of blocking at 4x in the town, now avoided there). Other screens may hit it.

Scripts: `art/perf/` (`pix`, `pixw`, `time`, `exp`, `prof`, `mem`, `modes`, `shots`, `playall`).

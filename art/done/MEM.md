# MEM: memory down

Memory = PSS of the page's process + GPU process, in MB. Headless Chromium with software drawing, 390x740, dpr 3, save "all48". Not a phone: there the graphics memory is counted and used differently.
One run differs from the next by up to about 40 MB; compare within one table only.

## Result: target (1.15x v11) met on most screens, not on all
Full round in this order, light, mean of two runs (v12: one run), in brackets the highest point:

| | v11 | v12 | new | new / v11 |
|---|---|---|---|---|
| home | 208 (217) | 372 (514) | 273 (368) | **1.32** |
| level 9 | 320 (335) | 502 (595) | 342 (425) | 1.07 |
| level 30 | 462 (480) | 749 (786) | 485 (541) | 1.05 |
| home again | 470 | 723 | 443 | 0.94 |
| map | 467 | 696 (810) | 415 (498) | 0.89 |
| town | 449 (485) | 760 (835) | 444 (491) | 0.99 |
| wardrobe | 460 | 767 | 452 | 0.98 |
| album | 415 | 703 (840) | 425 (512) | 1.02 |
| home again | 434 | 699 | 434 | 1.00 |
| photo | 475 (491) | 844 (942) | 566 (604) | **1.19** |
| home at the end | 444 | 770 | 528 | **1.19** |

Dark, one run (new / v11): home 277/209 (1.33), level 9 1.02, level 30 1.04, map 0.95, town 1.15, wardrobe **1.20**, album **1.24**, home again **1.17**, photo **1.24**, home at the end **1.23**. v12 dark not measured.

These tables were taken while the rim was four strips. It is one picture again (see below). Last short round after that, one run, new / v11: home 266/206, level 9 349/296 (**1.18**), level 30 473/439 (1.08), photo 607/532 (1.14), home 568/471 (**1.21**).

Photo with 11,746 people, all drawn; page process only, highest point: v11 415, v12 675, new 508 (1.22). Ready after 4.8 s (v12 5.1). At 4x slowdown: 7.8 s, longest task 354 ms, worst frame while panning 317 ms.

Why home is above: the town is prepared there. Without that, home was 230 (peak about 245). With `deviceMemory` of 4 or less only the files are fetched. A phone reporting 8 prepares it. To give up the instant town for memory on every phone: in `warmTown` (ui-town.js) change `<= 4` to `<= 8`.

## Where v12's memory went
- The browser keeps every picture it has shown unpacked, also after it is gone: v12 54 MB at home, 89 level 9, 137 level 30, 188 photo; v11 almost none. This was the largest part.
- Unpacked sheets, bitmaps, cuts and canvases (malloc): level 30 186 MB, v11 62.
- Every visible 2D canvas kept three spare copies of itself in this browser.

What is left: up to 1000 small pictures (35-40 MB: figure parts, steps of the townsfolk). The browser stops at 1000 and can throw them away when memory is short.

## What changed
- **Sheets**: repacked to the size shown. A hood sheet holds only blue; `js/tint.js` makes the other colours (10-12 MB -> 1.4-1.8 unpacked). One small sheet per board rim. Images 6.25 MB, 57 files.
- **Sheets are opened only for cutting** and closed after a few seconds, in page and worker. The compressed files are kept.
- **Backdrop** of a level: one opaque canvas of screen size x 1.5 at most. Cards show the place at half size, only near the screen.
- **Town**: made out of sight into a few pictures, then shown; until then the soft sky or the last scene. The big sheet is never unpacked in the page. Pieces were cut two or three times and the scene made twice: fixed. Townsfolk's pictures are reused.
- **Photo**: smaller atlas, sharp layer only while zoomed, all canvases emptied on close.
- **Reading back from the graphics chip** (LAG's finding): all canvases that are read are now kept in ordinary memory.
- **Rim** (LAG's part): LAG had it in four strips; they left open corners and thin lines, so it is one picture again (about 3 MB, calculated).

## Town, 4x slowdown, one or two runs each
| | v12 | new |
|---|---|---|
| prepared at home | 0.4 s | 0.4-0.7 s |
| not prepared | 3.4-4.8 s | 4.1-6.1 s in the last versions |
| memory peak, not prepared | 538-594 | 353-396 |
| scrolling, median / 95 % / worst | 16 / 26 / 40 ms | 16-20 / 23-47 / 27-92 ms |

At normal speed, not prepared: 2.1 s (v12 3.0). Not prepared at 4x is therefore slower than v12, behind the soft sky; longest task there 340-580 ms (v12 310-370).

## Checked
- Side by side with v12 at dpr 3: level 9 (light, dark), 30 and 46 with all four rim corners, 30 at 740x390, town light and dark, wardrobe, photo, intro and result. 360x640 dark: new version only. Colours of recoloured hoods differ slightly; ears: mean error about 3 of 255.
- Robustness: all 37 cases ran without FAIL, twice; the second time before the last small changes (files only at 4 GB, rim). After those only normal, nobr and oldsafari.
- Growth (before the last changes): 30 screen changes, needed memory 156 -> 165; ten levels 202 -> 224, up and down between (highest 256); home afterwards 162. v12 per LOAD.md: 191 -> 202, 278 -> 342, 253.
- Blank figures (PLAY's p3, whole levels with real drags, light): levels 9, 30 (twice) and 41 (twice), no blank figure in any frame of play. p5 ran without page errors (parts 1 and 2; its results were not looked into).
  When level 30 opens after level 9, p3 reports one figure at column 6, row 2 (from 0) as blank for about 0.4 s, every time; v12 does not. Filmed: the whole board is still empty then, all figures run in afterwards, and nothing wrong is seen. I take it for a wrong opacity value, not looked into further.
- Building the Circus Tent in the town: six pictures over 7 s, plan, tent, settled scene, all sharp.
- Engine tests 199 ok, names check ok.

## Not checked
- A real phone, or the Claude app.
- A frame without an origin: the town cannot be made into pictures there (seen by SIZE, same in v12).
- Limits do not follow the board's size or the device, apart from the 4 GB rule.

Tools in `art/mem/`: mem.cjs (tables), topen.cjs (town), photobig.cjs, grow.cjs, rob.cjs, cvs.cjs (canvases), dl.cjs (unpacked pictures). Raw: final.txt, final-1.txt, grow.txt, rob.txt, rob2.txt.

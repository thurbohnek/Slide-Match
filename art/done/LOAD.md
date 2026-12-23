# LOAD – memory, first load, robustness

All numbers: headless Chromium on a shared Linux machine, 390x740. "before" = the game as I got it (copy in art/load/before), v11 = game.v11-backup. No real phone, no Safari.

## Memory (page process, PSS in MB, dpr 3, save with all 48 levels, one round trip)
Raw = as measured. Needed = after the browser was told that memory is short: unpacked pictures it can make again are gone. A phone lies somewhere between.

| Screen | Raw v11 | Raw before | Raw new | Needed v11 | Needed new | ratio |
|---|---|---|---|---|---|---|
| Home, 12 s after start | 173 | 398 | 331 | 172 | 230 | 1.34 |
| Level 9 (7x7) | 263 | 694 | 446 | 286 | 313 | 1.09 |
| Level 30 (8x8) | 433 | 855 | 692 | 417 | 492 | 1.18 |
| Home again | 380 | 894 | 602 | 368 | 459 | 1.25 |
| Town | 407 | 909 | 640 | 364 | 452 | 1.24 |
| Wardrobe | 408 | 906 | 643 | 350 | 411 | 1.17 |
| Town photo | 443 | 1085 | 733 | 422 | 571 | 1.35 |
| Home, last | 395 | 1084 | 668 | 380 | 479 | 1.26 |

- **The goal of 1.3x is met in "needed" on all but two screens (1.34, 1.35), and NOT met raw (1.6-1.9x).** Raw is 17-38 % under "before".
- "Needed" was hardly better than "before" when I last compared both (level 30: 448 against 457, home at the end 568 against 534; later changes took home at the end to 479). The gain is mostly in what the browser no longer has to keep unpacked.
- One run per cell; the same screen varied by up to about 80 MB between runs. The "before" column is from an earlier run than the other two.
- Growth: 30 screen changes, needed 191 -> 202 (v11 130 -> 136), page elements constant. 10 levels in a row, needed 278 -> 342 going up and down with the level (v11 153 -> 164), home afterwards 253 (v11 146). In that test levels take about twice what v11 takes. Listeners rise by about 2-3 per level, not looked into.

What held it: whole sheets (10-35 MB each) unpacked several times by img.decode() and by crops in the page. Now a sheet is opened for seconds, pieces are cut out (webp, a third of the bytes of png) and the sheet is closed; uncut crops use a third-size copy (town: half-size). Workers stop when idle (tile worker 8 s after the last board, town worker 10 s). Photo and town give their canvases back on leaving.

## First visit, empty cache, player starts level 1 at once (two runs, same result)
| | v11 | before | new |
|---|---|---|---|
| Slow 4G (1.6 Mbit/s, 150 ms): home usable | 3.9 s | 7.7 s | 7.9 s |
| level 1 playable | 5.0 s | 8.9 s | 9.1 s |
| board fully in 3D | – | 13.4 s | 15.5 s |
| 3G (750 kbit/s, 300 ms): home usable | 8.0 s | 14.8 s | 10.7 s |
| level 1 playable | 9.2 s | 16.0 s | 11.9 s |
| board fully in 3D | – | 30.2 s | 32.6 s |
| Slow 4G, before level 1: requests / all / pictures | 16 / 627 kB / 0 | 32 / 1204 / 463 kB | 35 / 1515 / 762 kB (limit 2.5 MB) |

- **Slow 4G did not get faster**, and the full 3D board comes about 2 s later. In return the figures' own sheet now comes first: at 4G home and level 1 open with 3D figures. On 3G the game does not wait for them, so drawn figures change to 3D while level 1 is open (about 26 s).
- Floor and rim still change from drawn to 3D during level 1 on both lines.
- Script is over 600 kB of the first load, compressed. Shrinking it (minifying) is the next real gain; not done.
- Seen meanwhile: the coloured title with jumping dots from about 1-3 s, no blank screen in the picture series after that, layout shifts at most 0.006.
- Order: js/early.js (new) asks for landscape, logo, rig and the player's own hood; then icons; then the next level's floor, rim, sparks; then scenes; hats, pets, town last.

## Town and photo
- Opening the town at 4x slowdown within the first second: longest standstill 0.35-0.38 s (before 0.58-0.78). The 3-6 s freeze TOWN reported did not show up in either version here. The 3D town appears after 3.4-3.7 s (before 2.1-2.3 s: **later than before**), with the "Waking up the town" picture meanwhile. After the home screen has prepared it: at once, longest standstill 0.2-0.3 s (before 0.6).
- Preparing in advance is kept, in idle slices (home standstills up to 0.14 s at 4x), stops when the player leaves home, and is skipped with data saving on or on phones reporting 2 GB or less.
- A late pack with 99 waiting figures in the town, 4x: longest standstill 715 -> 119 ms (figures.js, 5 ms slices, visible ones first).
- Photo with 11,746 people, all drawn. Normal speed: first picture 1.7 -> 1.0 s, ready 5.8 -> 5.1 s (3.7 s is the show itself). 4x: first picture 8.8-11.8 -> 4.1 s, ready 12.8-15.7 -> 8.3 s, longest task 3.5-6.1 -> 0.5 s, worst zoom-in hitch 350-450 -> 150 ms, pan 717-1300 -> 267 ms. Peak memory 1037 -> 640.

## Board speed (art/perf/time.cjs, level 9, 3 runs)
Main thread ms per frame at 4x, v11 / before / new: idle 7.5 / 6.5 / 5.1, row drags 18.9 / 12.2 / 13.1, column drags 12.8 / 6.7 / 7.5, chain 51 / 30 / 32 (fps 19 / 32 / 30). Unslowed: same as before. So about as good as PERF's version (drags and chain 5-12 % behind, inside the spread of single runs), clearly ahead of v11. v11 is from the run just before the last fix.
Pictures: 1184 drawings SVG against canvas, worst mean difference 1.3 of 255 (PERF had 0.56). engine.test.mjs 199 ok.

## Robustness (art/load/rob.cjs)
37 cases, each: home, map, wardrobe, town, photo, then level 9 played to the end. All finish, no script errors. All pictures blocked; each group of packs missing; all, figures, board or town pictures 10 s late; Worker missing, forbidden, file missing, or silent; OffscreenCanvas, createImageBitmap, bitmaprenderer missing, rejecting or hanging, and all "old Safari" gaps together; storage blocked; strict CSP; no fetch; sandboxed frame with and without its own origin (test server allows cross-origin reading; without that header an origin-less frame cannot load the scripts at all).
- With all pictures late, home opens after about 4 s with drawn figures.
- A tile worker silent for 8 s is given up and the page paints by itself. Until then those figures keep their last pose.
- Figures walking in are never blank: PLAY's p5 and p3 give runs 0.
- PLAY tested 56 real drags with late pictures: none lost.

## Security (art/load/sec.cjs)
101 hostile saves (markup in every text, number and key): names, places and record names survive the store and are shown, none became an element or ran, on home, map, wardrobe, town, album, Tour and photo. No request to another host. Run before the last memory changes; they add no text to the page.

## Not checked
- Real phones, Safari, Firefox: the Safari review is reading code plus switched-off functions in Chromium.
- Result, inspect and Gazette screens with hostile saves. Town in the dark after the change to webp was looked at in small pictures only.
- Memory at other saves or dpr. Slow lines with packet loss.

Tools: up.sh, m4.cjs, grow.cjs, load.cjs, rob.cjs, sec.cjs, late.cjs, topen.cjs, photo.cjs in art/load.

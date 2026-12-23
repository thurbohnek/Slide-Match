# STAGE – the board as rendered material

**Changed**
- Floor: soft tile plates in two tones, cream in light theme, plum in dark. 8 colours compared with the approved figures (art/stage/shots/cmp.png). Weakest contrast on cream: yellow.
- 15 rendered rims, one per chapter/Tour region as before, in calmer colours than the figures. They reach a little outside `.frame`, so tiles keep their size.
- Door lanes (runner, gold cord, doors in the rim), garden blocks (ponds, beds, winter versions), snow 1/2 layers with badge, 12 chalk plates, padlock and rope barrier, forecast badges, hit star, traveller arrow, row highlight, match outline.
- REVIEW's requests: a figure sent back in through a door is shown during the drag; damaged `skyv-fxseen` no longer throws.
- Hammer and climbing rope are FX's work.

**Files**: game/js/stage.js (new), game/js/board.js (CSS `.sb-3d`, buildBg, holes, paint, snow, rim, lock, badges), game/img/stageo, stagef, stageg .webp (about 1.2 MB; stageo always, plus one rim pack per level).
Sources: art/stage (cells.py, obj.py, frames.py, then `bash art/stage/pack.sh`).

**How it works**: floor and rim are painted once on canvases, then swapped for plain images. Repainted only when chalk/snow, theme, size or level changes. Old SVG board stays as fallback until the packs arrive.

**Checked in screenshots**: all 48 levels (390x740 light, one still each), Tour stops 5/15/25/35/45/55 (360x640 dark), levels 40 and 45 in 740x390, held drags, locked row and column, played rounds with chalk, one level with snow played to a win, images blocked and then arriving late, theme change and rotation. No page errors in those runs.

**Speed (4x slowdown, busy machine, noisy)**: level 9, same run: old 27-33 fps, new 24-29 fps; script per frame about 6 ms old, 8-12 ms new. An earlier run was worse (old 27-38, new 14-21). With my images blocked the new version was no faster, so the extra cost does not appear to come from the floor/rim. The goal "as fast as v11" is NOT shown to be met; needs a rerun on a quiet machine. RIG reports that a good part of the extra time came from drawing the figures; PERF now owns board speed.

**Not checked**: a real phone or Safari; the returned-door figure on screen; "last few" ring, hammer aiming and traveller arrow on the new floor; a colour-blindness simulation (only that the white symbols are readable); Tour stops other than those above.

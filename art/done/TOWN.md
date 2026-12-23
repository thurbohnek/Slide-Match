# TOWN: the rendered town

## What changed
- All 13 buildings with their 3 upgrades, all 10 decorations, souvenir stall, gags, party lanterns, sky, hills, ground, trees and signs are Blender renders. Some upgrades are moving parts laid over the building.
- Moving parts still move: Ferris wheel, carousel, balloons, boats, fish, ducks, clock hands, smoke, fountain. A string of flags now sways as one piece.
- Dark mode is a real night: lit windows, lamp light on the ground, darker townsfolk. In the evening (18-7, light theme) the lamps are lit.
- Buildings not built yet are shown as pale blue drawings.
- "Tap someone to say hi!" sits at the bottom centre; the arrows moved up, between the rows of signs.
- Loading: a soft sky with "Waking up the town" for at most 4 s, then the old drawn town until the pictures arrive. If they never arrive, the drawn town stays.
- Speed: everything that stands still is drawn into a few pictures (in a worker); each townsfolk step is one picture. The home screen prepares the town after 5 s of rest (not when the player saves data).

## Files
- New: game/js/town3d.js (drawing), townflat.js (flattening, figures), flatdraw.js (worker). LOAD is changing flatdraw.js and sprites.js after me.
- Edited: game/js/ui.js (town parts, home() preload), game/css/style.css (block "pass9 TOWN").
- Pictures: game/img/town.webp 1.19 MB (day), townn.webp 1.35 MB (night), towng.webp 0.44 MB (evening light). A player loads only the look in use.
- Sources: art/town/ (t1-t3.py, ground.py, kit.py, post.py; `build.sh` packs everything again).

## Checked (headless desktop Chromium, on the final code unless noted)
- Tip and arrows against every building sign: 3 sizes x 4 saves, all scroll positions in steps of 20 px: 0 overlaps.
- Tap a person, arrows, build, upgrade, festival with gift choice, plan selection, theme switch, reopening, reduced motion (0 animations running), slow network, missing pictures. No script errors.
- Looked at: 390x740 day and night, evening, birthday; 360x640 dark, 740x390 and the town photo before the last speed changes.
- Speed at 4x CPU slowdown or as CPU time, alternating with v11 in the same run, fully built town:
  scrolling 902 ms against 1219, idle 1056 against 1417, opening 4004 against 4323 (CPU time, median of 5).

## Not as good as v11
- The first 2 s after opening: 10-16 fps against 12-20, longest hitch about 0.55 s against 0.35 s.
- Opening the town before the home screen has prepared it (about the first 10 s): the picture stands still for 3-6 s at 4x slowdown, then moves.
- Memory: LOAD measured 404 MB on the home screen against 135 MB, much of it from the town's preparation. LOAD is working on it.

## Not checked
- A real phone, Safari/iOS, a screen reader, Android Back inside the town.
- Buying a decoration (buildings and upgrades were bought). Each upgrade level of each building was not looked at one by one in the game; levels 0 and 3 were seen for most.
- Evening light together with the flattened town on a small screen.

## Left over
- game/img holds exactly 40 picture files, the contract's limit (10.3 MB of 14): no room for another file.
- Playground and lighthouse exist only as old drawings; no save can reach them.

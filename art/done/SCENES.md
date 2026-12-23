# SCENES – done
**New files:** game/js/scenes.js, game/css/scenes.css, game/img: home-light, home-dark, logo, scenes, b-<place> x13 (17 files, ~0.8 MB in all; home needs ~165 KB).
Sources: art/scenes/ (world.py = toy landscape kit, home.py, back.py, props.py, glyphs.py + letters.py, post.py = raw render -> webp).
**Edited:** ui.js (home, map, intro, game, result, tour, mount), main.js (one line: also waits for the logo pack, max 1.2 s), index.html (loading picture, preloads).

- Home: rendered landscape by day and by night (lit windows, moon, stars), clouds that drift, 3D letters that drop in, round stage under the figures; bushes in the lower corners from 900 px.
- One fixed picture layer behind all screens (`scene` in ui.js, `opts.scene` in mount()); it fades between places and stays from intro to game to result.
- 13 places for 11 chapters + 6 Tour regions (circus: ch. 3 + 8; oldtown, snow and meadow are shared by a chapter and a region).
- Level map: each chapter is its place, levels are 3D pads on a stone road that winds; same buttons, labels and focus order as before.
- Tour: region pictures, 3D flags, signpost at the road choice. Result: rendered town square (also snow), 3D "Perfect!".
- Loading picture: plain CSS in index.html, no images; removed when the first screen is mounted.
- Every picture has the drawn version as fallback.

**Checked** (headless Chromium, screenshots looked at): home/map/intro/game/result/Tour, mostly at 390x740 light, with a selection at 360x640 dark, 740x390 and 1280x900.
All images blocked: home, map and game show the drawn version, no errors. Reduced motion: no running animation in the layer. Back button: level -> map -> home.
Text straight on the backdrop in game, 13 places x light/dark at 390x740: worst pixel 5.3:1. Not measured on intro, result, Tour or map. No external requests in the last run.
**Not checked:** real phones, Safari/Firefox, a slow network with images arriving late, all 40 Tour stops, engine.test.mjs (engine not touched). Speed only in a software-rendered browser on a busy machine: home 37–60, map 51–59 frames/s; map built in 58–132 ms.

**Leftovers:** game/img had 38 files when this was written (limit 40). The dotted road line in the Tour banner is still drawn. The place pictures are 1500 px wide: slightly soft on 3x phones.

# ICONS: icons and interface

## What changed
- 58 icons are Blender sprites in the toy look: 46 in `img/icons.webp` (141 KB, loaded at boot) and 12 Tour souvenirs in `img/icons2.webp` (47 KB, 1.2 s later). Stars and medals (on, off, off in dark), boosters, bulb, goals, home and town tiles, gazette, party, flame, chest, crown, lock.
- Small utility glyphs (chevron, close, menu, check, play) are still vectors.
- Without the sheets the old drawings show. Tested by blocking both files on home, game and win.
- UI layer in CSS: buttons, cards, sheets, toggles, progress bars, HUD, toasts, tabs, light and dark.
- Fixed on the way:
  - Continue sheet in landscape: the raised goals covered its title.
  - Tour card on the map from 600 px wide: big gap between flag and text (old fault).
  - Home counters ran out of their pills in landscape.
  - Keyboard focus ring is purple in light mode (amber was weak on cream) and round on level buttons.

## Files
- New: `game/js/icons.js`, `game/img/icons.webp`, `game/img/icons2.webp`.
- Edited: `game/js/ui.js` (`data-ic` marks, loading), `game/index.html` (preload), `game/css/style.css` (only the block between the `pass9 ICONS` markers).
- Sources in `art/icons/`: `icons.py` + `kit.py` (render through `../blend.sh`), `build.py` (pack), `toy.css` + `splice.py`. Edit `toy.css`, not the block in style.css: the next splice overwrites it.
- Sheets in `art/icons/`: `before-*.png`, `after-{l390,d360,land,desk}.png`.

## How it was checked
- Looked at screenshots: 24 views each at 390x740 light and 360x640 dark, 23-24 at 740x390 light and 1280x900 light; a few at 320 light, 740x390 dark and 1280x900 dark. No page errors in the last runs. The after sheets were made before the last three small CSS fixes; those views were shot again separately.
- Text contrast (4.5, large text 3) and 44 px targets by script on 13 screens, 390 light and 360 dark: no findings left. Map level numbers are flagged but wrongly: the script cannot see the sprite under them.
- Text on the backdrops was measured from pixels on game, intro and tour: lowest 6.2.
- Focus ring styles read on six screens; seen in a picture only on the map. No endless animations found on six screens with reduced motion.

## NOT checked
- Real phones, Safari, Firefox, screen readers.
- Storage notices, party screen, town photo, and the long "Round 2 of 9" Continue text were not looked at with the new style.
- Contrast on locked or disabled parts, at 320, in landscape and on desktop.
- One-off animations (star pop, sheet opening) were only seen as stills.
- The Continue sheet was opened by bypassing its "can still be won" rule in the test browser.

## Leftovers
- The chalk icon is the weakest: hard to read at 28 px.
- The tutorial hand is still an outlined drawing.
- At 320 px a two-line tip touches the bottom of the goal cards while it shows.
- The town screen in landscape reports cards wider than the screen inside "Build next"; the old version does too.

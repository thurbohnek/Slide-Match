# LOOK: art direction pass (pass 9)

Method: about 150 screenshots at 390x740, 360x640, 320x568, 740x390, 768x1024 and 1280x900, light and dark (not every screen in every size). Ranked worst first. Before/after: `art/look/before-after.png` and `art/look/ba-*.png`.

## Fixed
1. **Small phones: messages lay half over the booster buttons**, with the number badges sticking out behind. The message now replaces the row while it stands; a tap on it brings the boosters back.
2. **The pointing hand was a flat outlined drawing**, and it is the first thing a new player sees. Now a rendered glove, on the board, in hints and in the level intro.
3. **Colour-blind mode: a figure in a crate had no symbol.** The symbol is now on the crate, and all symbols in this mode are 15 % larger.
4. **Text showed through under fixed buttons**: Town Gazette in landscape, lose screen at 320 px.
5. **Sleepers' "z z z" was nearly invisible on the cream floor.** New rendered blue z with a white edge.
6. **Level intro on tablet and desktop: a dark box with hard edges behind Play.** Now follows the card and fades out.
7. **Home counters: numbers touched the edge of their pill** (390 px).
8. **"3 left" and its dots stood on flowers and paths.** They have a plate now.
9. Pip's "next" tag covered faces and had white text on stripes. Solid plate, and at the feet when he moves sideways.
10. Emoji in messages (birthday, lucky board, Tour twist) are now the rendered icons.
11. Tour picture: the dotted road is now stepping stones with an edge and a shadow. Still drawn, not rendered.
12. "umbrell..." was cut off at 360 px. "Best: stop 32" wrapped at 320 px.
13. Coming festival prizes on the Tour strip were grey smudges. Now pale colours.
14. Smaller: road sign lined up with its text; Combo Book cards without the orange edge; Round and Score boxes closer in height on the first levels; win text sits right under its tiles.

15. Found by PLAY while playing: the "New best!" stamp covered the line above it on score levels; the round card covered half of the bottom row at 390x740; two-line comments touched the board.

## Not fixed
- Win screen: up to about 60 px empty space under a short text. The space is reserved so the card does not jump when another tile is tapped.
- Below about 380 px a message still hides the boosters while it stands. There is no other free space beside a full board.
- The round card still covers the bottom row for a moment at 360x640: there is no free space below the board.
- Map: the lower part of some chapter pictures is plain green.
- Chalk goal icon still weak at small size (from FOLLOWUP). Not redrawn.
- Landscape "Build next" cards and twins at the photo edge (from FOLLOWUP): town, not touched, not re-checked.
- The souvenir icons show their older drawn version for the first seconds after start.

## Colour-blindness simulation (six colours, both floors)
Machado 2009, full strength, `art/look/src/cvd.py`. Colour distance measured at one spot on the sleeve, so treat the numbers as rough.

| | closest pairs (light floor; dark is about the same) |
|---|---|
| Normal | orange/yellow 18 |
| Green-blind | **orange/yellow 2**, red/green 10, purple/blue 12 |
| Red-blind | **orange/yellow 8**, purple/blue 11, orange/green 15 |
| Blue-blind | blue/green 11, orange/yellow 17 |

- Colour alone is **not** enough for green-blind players, on either floor. The belly symbols carry the difference. They are small in the normal mode, so the Colour-blind symbols setting matters.
- On the light floor green nearly equals the floor for green-blind players (distance 1). The dark floor is better (33).
- I did not change the six colours: they are approved. Idea for main: ask about the setting on first start.

## Canvas figures against SVG
- Looked at on cream and plum floor, snow, door lanes, chalk, match highlight and held drags: no seams or blur seen. Bunny ears in the top row stick out over the frame.
- `art/perf/pix.cjs` again (1184 pairs, dpr 2): worst drawing now differs 0.98 of 255 on average, 1.12 % of pixels clearly off. PERF had 0.56 and 0.37 %. Not visible to me, but I did not find the cause.

## Files
- `game/css/scenes.css` (block "pass9 LOOK" at the end), small edits in `game/js/ui.js`, `board.js`, `figures.js`.
- **Ship `scenes.css` together with `ui.js`**: with the old CSS the message icons become as big as the board.
- New `game/img/look.webp`, 14 KB (glove, z). If it is missing, the drawn hand is used (tested); the older z should follow the same way (not tested).
- Sources: `art/look/src/` (`hand.py`, `z.py`, then `pack.py look --ppu 3.2`). Screenshot tools there: `go.cjs`, `board.cjs`, `drag.cjs`, `mont.py`.

## Checked
- No script errors in the screenshot runs. Tap on a message, boosters back, Gazette closes: tested at 360x640.
- `engine.test.mjs`: 199 ok, 0 failed.

## Not checked
- Real phone, Safari, Firefox.
- Win and lose screens and the Continue sheet were called up by script, not reached by playing.
- Storage notices: I found none in ui.js, main.js or store.js, so there was nothing to look at.
- Party hats, crowns and other outfits on the board; Encore; rehearsal stage; reduced motion after my changes.
- Fixes were looked at mainly in the sizes where the fault was, not in all six.

# HOLD: figures in a match hold on to each other again

Picture: art/look/hold.png (v11, v12, now: vertical 4, horizontal 4, L). Scripts: art/hold/*.cjs.

## What was wrong
- figPoses had a separate branch for small tiles (`small`): the raised hand stopped inside its own cell, and the figure above got no leg pose at all. On a phone the board always takes that branch.
- The raised arm was drawn in front of the head.
- During the cheer the hands let go, and at a vertical chain joint they reached for nothing.
- While dragging, `near` could change without new poses, so a line back in place got its frame but no grip. v11 has the same code.

## What changed
- figures.js, poses(): one grip for all tile sizes. The upper figure stretches one long leg down and out over the cell border, with the ordinary sneaker on it; the lower one reaches round from the outside and closes its hand round the ankle.
  The side is chosen from the bottom row up, so no foot is asked for twice. Vertical chain joints between two colours now hold too (new, v11 did not at rest).
  Umbrella and balloon keep the right hand: those figures grip with the left and give a neighbour in the row a foot.
- figures.js, drawing: curved arm behind the hood, darker trouser leg, the same rounded shoe turned a little, two short finger lines. The upper body lifts 4 units and the free hand moves up so the leg shows. Conductor's baton and acrobat's ring are never in the gripping hand.
- board.js: grips stay through the cheer and until each figure's own turn to leave; groups with a vertical grip hop in step without squash and stretch. New poses when a dragged line gets into or out of place. A hand round a neighbour's foot is drawn above that foot. Pose key has the new fields.
- ui.js: the demo cheers keep the grips.

## Checked (by looking at pictures, Chromium)
- 390x740 and 360x640 at 3x, real size at 1x, 1280x1000 with big tiles; light and dark floor.
- Vertical 3 to 6, horizontal 3 and 4, 2x2, L/T and larger groups, vertical and horizontal chain joints; all six hoods; all five specials, 11 of the 12 rare looks (grandpa not), umbrella; sleeper, crate, guard, stubborn.
- Row and column drag, there and back; cheer and leaving in slow motion. Watcher L.vis: no blank figure in 777 frames.
- Same drawing as SVG and on canvas. engine.test.mjs: 199 ok.
- Redraws at rest, 12 s, all figures matched, one run each: v12 21, now 14 (measured before the leg was redrawn, not repeated).

## Not checked
- A real phone, Safari, frame rate and memory.
- Demo cheers in ui.js in the running intro; reduced motion; winter hats; balloon carrier inside a vertical match; horizontal 5.
- Blocks 4 or more wide with several rows: a shoe can cover the holding hand after slides, because figures in one row share only two depth levels.

## Good to know
- Figures let go as they leave, middle first, so the outer ones hold air for up to about 0.17 s.

## Hotfix
/home/user/skyv/hotfix = game.v12-backup plus only this package. Files that differ: js/figures.js, js/board.js, js/ui.js.
Played with real drags (art/hold/play.cjs): old saves mid (levels 5, 20, light) and tour32 (30, 45, dark), new player (1, 2, dark). No page error, console error or failed request; no blank figure.
The watcher reports 16 to 24 empty frames ("cover 0.00") in the second level of each run; untouched v12 gives the same (16 to 26) in the same places. Engine test 199 ok.

## After the one-canvas painter (ink.js)
Checked again in game/: vertical and horizontal grips, drag, cheer and leaving. The new painter had dropped `sp.over` (a hand holding a neighbour's foot was drawn behind it); put back in the ink.put call in board.js. The hotfix is not affected.

## Changed again (owner's wish): as in v11
The curved arm to the raised ankle read as a grip on the knee. Now the lower figure reaches straight up and holds the FOOT the upper one stands on; the upper one kicks the other leg out to the side. The free hand stays still in the cheer.

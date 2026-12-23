# WEAR – everything figures wear, hold or stand behind (pass 9)

## What changed
- Rendered: Lifter helmet, Acrobat sash and rings, Conductor hat and baton, Circus collar, Postman cap and satchel, the five special badges; guard cap, whistle, uniform band; backpack, umbrella (spinning canopy, shaft), string balloon, crate with gripping hands, storm cloud and rain, snowman (whole/half), beanie, earmuffs, Pip's cap, nightcap; the 12 rare looks; all wardrobe outfits (golden shoes are RIG's).
- Hats and body items follow the turns (16 or 8 angles; symmetric things fewer).
- The drawn versions remain as fallback when a pack is missing.
- Placement tuned for the big-headed board figures: tall hats and umbrellas use a slightly smaller head (CH3), scarf shorter, collar thicker, star badge on the shoulder. The belly symbol is drawn over sash and satchel strap.
- Behaviour change: in winter the Postman and Pip get earmuffs, never a beanie (it covered their caps, also in v11).
- Bug fixed in board.js: when a pack arrived while the board was idle, figures could keep the old drawing for many seconds. They now redraw at once.

## Files
- `game/js/figures.js` (section "pass 9: rendret pynt" and the accessory functions), `game/js/board.js` (umbrellaArt call, redrawAll/idleFrame `force`, balloon key in setDeco).
- `game/img/wear.webp` 597 KB, `wearx` 482 KB, `rare` 479 KB, `outfit` 518 KB. `wear` is fetched 2.5 s after the figures; the others when first needed.
- Models: `art/wear/{w,sp,sx,sr,so}.py`. Render: `art/wear/wearrun.sh <sp|sx|sr|so> "items"`, then `art/pack.py <pack> --ppu 3.4`. Checks: `sheet.cjs`, `board.cjs`.

## How checked
- Contact sheets of every look, front, side and turned, at portrait and board proportions; compared by eye with the drawn versions.
- Real board with accessories placed on the tiles by script: 390x740 light, 360x640 dark, 740x390 light; winter; bear and bunny hoods; all 12 rares; cape, star badge, scarf + sunglasses + golden shoes. The v11 board was viewed once for the specials (390x740 light).
- Packs blocked: the drawn versions show, no page errors.

## NOT checked
- Specials firing, figures walking or flying with accessories on the real board (only seen as stills in the contact sheets).
- Other hoods than bear and bunny with hats. Party hat, crowns, tie, sailor and sun hat, basket, lantern and rope on the real board (contact sheets only).
- Frame rate and memory with the four packs. Safari and real phones. Reduced motion.

## Leftovers
- `game/img` now holds 42 files; the contract says at most 40. Total is 10.3 MB (limit 14).
- `wear` (597 KB) loads early, so it counts towards the 2.5 MB before the first level. I did not measure that total.
- The rendered earmuffs have the same colour for every hood; the drawn ones had tinted pads.

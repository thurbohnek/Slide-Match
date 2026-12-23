# FOLK – pets, townsfolk, town photo

**Pets** – dog, cat, duck: all 15 coats, 5 collars, all 6 poses, front and side. Rendered in parts (pack `pets`, 400 KB) that `pet()` moves: legs step, tail wags,
wings flap, head follows the look. The drawn pets stay as fallback. In town they are a little larger (.6 of the figure instead of .5). `PETS_ON_BOARD` is still false; pets.js is unchanged.
**Townsfolk** – Mayor Puff, Granny Knit, Baker Bun, Tilly, Ringmaster Rollo, Lamplighter Lou: rendered hats, hair, faces and costume fronts with contact shadows
(pack `folk`, 52 KB) laid over RIG's figure in `folkSvg`, so every portrait uses them. Their belly symbol is off (`look.plain`). Pip's beanie and the rare looks are WEAR's.
**Town photo** – rendered set (pack `photo`, 148 KB): sky, sun, clouds, hills, paved square, lamps and bunting, with the player's own rendered buildings, always by day.
The crowd is NOT a separate Blender render: each figure is put together from RIG's parts when the photo opens and turned into small sprites (140 px down to 5 px), so it is the same
figure as everywhere else, with the player's unlocked hoods. Formations, Find me, zoom, pan and photo wall work as before. The white box behind the photo's buttons is gone.

## Files
art/folk/{pets,folk,set}.py (Blender), *.cjs and layout.mjs (checks). Game: figures.js (pet, look.plain, `live` exported), photo.js, ui.js (folkSvg, photoCast, photoTown, packsFor, walker pets),
town3d.js (asDay, townReady with `plain`; TOWN told), style.css (.photo-btns).

## Checked
- Browser, drawn == rescued: 1, 40, 1200, 11746, 60000 (390x740 light), also 300 dark, 500 at 740x390, 2600 at 1280x900, 60000 at 360x640 dark.
- Node: 120 layouts (1 to 200,000 people, 4 formations, 3 frame sizes): head count and every hood colour exact.
- 11746, zoom and pan on the busy build machine: median frame 16 ms; 95th percentile 116 ms zooming, 33 ms panning.
- All image files blocked: the photo still opens with everyone, in the drawn look.
- Looked at: every coat and pose, all six townsfolk, town, resident card, gazette, photo in rainbow/heart/star, dark, landscape, desktop.

## Not checked / leftovers
- No real phone and no Safari; only Chromium. Opening the photo took 6–14 s here with 8 agents sharing 4 cores, 6 s in the quietest run (about 3.7 s of that is the show). Not compared side by side with v11.
- Single long tasks of 0.3–0.9 s while the figures are prepared.
- Granny, Rollo and the others have front views only, as before.
- If the twins stand at the right edge of the front row, the small twin is cut by the frame.
- With about 1,200 people the heart is roundish; the formation logic is unchanged.
- Colour-blind mode was not looked at in the photo or for the townsfolk.

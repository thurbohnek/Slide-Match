# SIZE – the built version (dist/), first load, start-up

**In short:** a new player on Slow 4G gets a usable home screen after 2.8 s (v12: 7.8 s) and can play level 1 after about 4.2 s (v12: 8.8 s). Both Slow 4G targets are met. On 3G home is 48 % faster, but **level 1 is only 25 % faster: the 35 % aimed for is not reached**, and it is about the same as v11. A second visit is as fast as v12, but slower than v11 (level 1 after 2.5-2.6 against 1.6-2.1 s on a 4x slower processor).

## Before and after
Headless Chromium, 390x740, dpr 3, test server art/load/srv.mjs (gzip, shared bandwidth, delay per request). A new player presses Play 0.7 s after home appears. Slow 4G and 3G: four runs each, over two builds; where they differed, the range is given. The machine was also used by other agents.

| | v11 | v12 (live) | dist |
|---|---|---|---|
| Slow 4G (1.6 Mbit/s, 150 ms): first picture | 3.9 s | 0.9 s | 0.4 s |
| Slow 4G: home usable | 3.8-3.9 s | 7.8-7.9 s | **2.8 s** |
| Slow 4G: level 1 playable | 4.6-4.7 s | 8.7-8.9 s | **4.1-4.3 s** |
| 3G (750 kbit/s, 300 ms): home usable | 8.0 s | 10.5-10.7 s | **5.4-5.5 s** |
| 3G: level 1 playable | 8.8-8.9 s | 11.6-11.7 s | **8.7-8.8 s** |
| Requests / kB before home (Slow 4G) | 16 / 627 | 33 / 1372 | 7-8 / 441-456 |
| Requests / kB before level 1 (Slow 4G) | 16 / 627 | 34-35 / 1515 | 9 / 717 |
| Figures at home (Slow 4G) | drawn | 3D | 3D |
| No network limit, 4x slower processor, cache warm: home on screen | 0.2 s | 0.7-1.1 s | 0.6 s |
| Same, longest single task before home | 0.08-0.11 s | 0.06-0.07 s | 0.06-0.07 s |
| Second visit, 4x: level 1 playable (three runs) | 1.6-2.1 s | 2.4-3.2 s | 2.5-2.6 s |

- "Level 1 playable" depends on how long the player stays on home. The level code (260 kB) is fetched as soon as home's own code has arrived.
- On a slow line the drawn icons on home change to the 3D ones after the level code has arrived (not timed). Floor and rim of the first board can still change from drawn to 3D during level 1.
- MEM's smaller sheets are a large part of this (hoods 331-394 -> 62-78 kB). index.html and core.js are about 195 kB sent, the font 20 kB more. Before home v12 needed about 750 kB besides pictures.

## How to build
`art/build/build.sh` : game/ -> dist/, about a second. The first run installs its tools in art/build/node_modules (not copied to the repo by sync-repo.sh). It needs art/venv (fontTools) for the font.
- It stops with an error when a name is declared twice or not at all, when something points to an outside address, uses eval, or imports or names picture addresses in a way it does not know.
- `FONT=inline art/build/build.sh` puts the font into index.html, in case the host does not let a page use its own font files.
- game/ still runs unbuilt. engine.test.mjs: 199 ok.

## What to publish
Everything in dist/ and nothing else; remove the files of the version before. The exact list is written to **art/build/files.txt** by each build:
- index.html (home's css and early.js are inside)
- font/baloo2-<hash>.woff2, font/OFL.txt (the licence, must go along)
- j-<hash>/core.js, level.js, town.js, more.js, tileworker.js, flatdraw.js
- i-<hash>/*.webp (all pictures)

The folder names change when their contents change, so an old cached file never meets a new one. **Always take the list from the last build.** After publishing, check that the title is in the round font (Baloo): that shows the font file is allowed.

## What changed in the source
- ui.js (520 kB) is now ui.js (core and home), ui-level.js (intro, HUD, result), ui-town.js (town, gazette, photo), ui-more.js (map, daily, wardrobe, album, Tour). main.js is start-up only; run.js is a running level; base.js holds what both use; parts.js loads the later parts.
- A part that is late says "One moment …"; one that fails is tried five times in about 9 s, then the player is told and can tap again. It never opens by itself if the player has gone elsewhere. If core.js itself fails, the page reloads up to three times, then says so.
- css is split by rule: home's rules in index.html, the others put back in their old places when their part arrives.
- Font: 133 characters, separate file, a stand-in of the same height until it is there.
- With a slow line, data saving or 2 GB of memory or less: the town, wear and scene sheets are not fetched in advance. Nothing is fetched ahead for home once the player has left it.
- The loading picture's sky stays under home until the landscape has faded in (it flashed cream before, also in v12).
- Tests: `__skyv.engine` is null until the level code is there; `await __skyv.ready`. New: `__skyv.levels`. The older scripts that import /js/levels.js only work on game/, not on dist.

## How checked
On the build of 06:38, headless Chromium on a computer, own server:
- Plain page, and sandboxed frame with its own origin under a strict CSP (only own files, inline, data:, blob:): a new player plays levels 1-3 with real drags, then the four old saves with map, wardrobe, album, daily, tour, town, gazette, photo, settings, play to the result. No errors, no 404, no outside requests.
- Sandboxed frame WITHOUT an origin: a new player to level 3 without errors, and the paint worker runs. The town gives the warning "not flattened" and is drawn the slower way; v12 does the same. Saves cannot be stored or loaded in such a frame, so the old saves and the photo were **not** tested there.
- Parts late (10 s), failing or gone: level, town, more, font, workers, pictures, core. 14 cases, all playable or told clearly.
- css: home, settings and toast have the same computed styles with only the css in index.html as with all of it (five sizes, four saves, light or dark). Other screens were not compared, nor dist with game/.
- The final dist/ was built after a later change in board.js (another agent). On it only the new-player test was run again, in page and frame, and engine.test.mjs.
- Found late and fixed in the build: the worker did not know a sheet by its address in dist, because the picture folder has another name there. No test had shown it; a new pattern of that kind now stops the build.

## Not checked
- A real phone, Safari, Firefox. The real host: its compression, cache headers and exact CSP. Without gzip or brotli there the times are much worse.
- During play the paint worker and the page ask for picture sheets again (rig, hood, outfit, folk ...). In the test they came from the browser cache with no data sent; that depends on the host allowing caching.
- Lines with lost packets. Memory was not measured here (see MEM).
- The 4x figures were taken while other agents were working on the same machine; they vary by up to about 0.4 s between runs.
- Old and new were not compared picture by picture on every screen; I looked at a sheet of 16 screens from dist.
- Changes other agents make after this: rerun the build and `node art/build/test.cjs http://localhost:PORT/ all`.

Tools in art/build: build.sh, names.mjs, load.cjs (slow lines), quiet.cjs (start-up), trace.cjs, test.cjs (play and all screens; add `frame` or `opaque`), chunks.cjs (parts late or missing), cssdiff.cjs. dist is served on port 8831.

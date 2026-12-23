# LAG – why the new version lagged on a real phone, and what was done (pass 10)

## How it was found
All earlier passes measured in a browser without a GPU path, where v12 looked as fast as v11. Here the full Chromium was used with its real GPU path on a software GPU
(`--use-gl=angle --use-angle=vulkan --enable-features=Vulkan`). There v12 is clearly slower than v11: opening a level cold ran at 5 pictures a second (v11: 35).
All causes below were invisible before for that reason.

## Causes, most important first
1. **Pictures read back from the GPU.** Canvases that lived on the GPU were read by the page (`toBlob`, `toDataURL`, or drawn into a canvas in ordinary memory). Each time the page stands still
   until the GPU has finished everything. Traced in the first one-canvas build (sheets, floor and rim still as in v12): 17 reads, 2.0 s of waiting while level 9 opened. In v12 the same kind of calls
   in the sheets alone took 1.3 s. Now: none seen in the trace of the opening.
2. **Every figure was 2-5 small canvases**, 98 on level 9, each a texture of its own. Every new pose was a new hand-over to the GPU: 200-700 a second in drags and cascades. Now 0-3.
3. **About 100 layers put together 60 times a second**, also at rest, because every figure breathed by itself.
4. **Screen-sized see-through layers**: sky, picture and veil behind the board, three drifting lights over the floor, blur behind the action bars.
5. The floor was painted several times while a level opened, and completely new for every tile that got chalk or lost snow.

## What was changed
- `js/ink.js` (new): the whole board is one canvas. Pictures of figures come from the painter as before. Breath, z z z, clouds, glints, balloons, dust and snowflakes are painted in it, about 10 times
  a second (7 at rest). They stand still during a drag. The dragged line has a narrow canvas of its own; the rest is painted at most 10 times a second meanwhile.
- `tilecanvas.js`, `tilepaint.js`, `tileworker.js`: pictures in ordinary memory, one store for page and worker (at most 9 MB), worker also inside a frame without an origin.
- `stage.js`: floor and rim are still pictures; a changed tile is a small patch; the soft lights are baked in. Largest scale is 2.5 instead of 3.
  The rim was first cut into four strips to save memory (the figures in the tables below were taken with them). MEM made it one picture again, because the background showed through at the
  rounded inner corners and thin lines showed where strips met. Cost: about 3 MB (calculated). GPU process at rest on level 9 measured again after that: 162, v11 545 (two runs each).
- `fx.js`: the particle canvas gives its memory back 1.5 s after the last particle. Backdrop as one opaque picture and the read-back rule in the sheets: MEM.
- Blur behind the action bars removed (stronger plain background instead).
- `js/quality.js` (new): quality levels (scale 2.5 / 2 / 1.5, slower quiet life, fewer particles, dust off). Down after two late windows of 1.5 s in drags or rounds, carried out when the board is at rest;
  up only when a level opens. Key `skyv-quality`, never the save.

## Before and after
Real GPU path, 390x740, dpr 3, level 9, light, one run each (two levels opened before, so shaders are ready). main = ms per picture, renderer and GPU process = CPU ms per second, p95 = 95 % of the pictures came within ms.

| | v11 main/rend/gpu/p95 | v12 | new |
|---|---|---|---|
| open | 4.6 / 338 / 688 / 50 | 3.9 / 506 / 857 / 83 | 2.3 / 268 / 633 / 67 |
| first touch | 4.4 / 380 / 405 / 33 | 3.5 / 498 / 842 / 33 | 2.3 / 306 / **822** / 33 |
| idle | 2.4 / 267 / 520 / 17 | 2.3 / 347 / 867 / 17 | 0.5 / 97 / 140 / 17 |
| rows | 6.7 / 562 / 656 / 33 | 3.9 / 493 / 910 / 33 | 2.6 / 339 / **767** / 33 |
| columns | 6.9 / 571 / 595 / 33 | 3.5 / 432 / 886 / 33 | 2.5 / 329 / **773** / 33 |
| cascade | 13.2 / 453 / 897 / 117 | 7.1 / 392 / 1037 / 100 | 6.3 / 383 / **1014** / 100 |

Layers at 412x915, dpr 3 (drawing layers / all layers / size of the drawing layers on the screen in MB / canvases):

| | v11 | v12 | new |
|---|---|---|---|
| level 9 | 113 / 167 / 62.1 / 1 | 113 / 216 / 66.4 / 99 | 12 / 18 / 68.2 / 8 |
| level 48 | 147 / 213 / 67.5 / 1 | 150 / 285 / 67.4 / 129 | 12 / 18 / 68.2 / 8 |

Slowed down processor without GPU path (v11 / v12 / new):
| | pictures per second | p95 ms |
|---|---|---|
| level 9, 4x, rows | 36 / 52 / 50 | 67 / 33 / 33 |
| level 9, 4x, cascade | 12 / 28 / 28 | 167 / 83 / 83 |
| level 48 (8x8), 6x, open | 6 / 8 / 13 | 850 / 350 / 200 |
| level 48, 6x, rows | 28 / 50 / 51 | 83 / 33 / 33 |
| level 48, 6x, cascade | 7 / 8 / 13 | 283 / 317 / 167 |

(Another program ran for up to 2 minutes beside the level 48 lines at 6x or the end of the 4x lines: read those as rough.) All lines: `art/lag/mat1.txt` (levels 9, 41, 44, 48; light and dark; both sizes).

## Target: not met everywhere
- **Met** (at or below v11): main thread and renderer in almost every line, idle in every measure at level 9, number of layers.
- **Not met: the GPU process while a line is dragged and at the first touch.** It is above v11 in most runs (level 9: +17 to +30 % in drags, about twice at first touch), though below v12, and
  pictures per second in drags are 4-10 % below v11. The painted amount is small (about 50 narrow pictures a second), so the rest is putting the canvases together. On this software GPU every pixel costs
  processor time; whether a phone notices it is not known.
- Layer size on paper is 1-10 % above v11 (68 against 62-67 MB). It counts the backdrop at full screen size; its real picture is 1.5 pixels per point, about a quarter of that.
- Idle on the largest level (48): processor use is below v11, but p95 was 33 against 17 ms.
- Cascades: GPU at v11's height or up to 13 % above, pictures per second slightly below v11 on the GPU path.
- Opening: p95 is above v11 in three of four levels (67-83 against 17-50 ms), but the longest picture is shorter (150-250 against 217-467 ms).
- Idle at 4x without GPU path: p95 50 against 33 ms; there the board canvas is painted by the processor, which a phone with a working GPU does not do.

## Checked
Engine test 199 ok. No blank figure: levels 9, 19, 22, 30, 33, 41, 44, 48, tour stop 33 in drags, undo, whole rounds, some of them in dark, landscape, small screen, colour-blind mode; also pause, rotation and theme change
in the middle of a round or a drag, reduced motion (levels 12 and 48), keyboard. Two faults of the first version were found by this and repaired: levels did not start with reduced motion, and one empty picture at rotation.
Rounds last as long as before within the spread (level 9: 6.3-6.8 s, v11 6.2-6.7 s, v12 6.1-6.3 s). `pix.cjs` (adapted): worst drawing mean 1.7 of 255 against the SVG; before 0.56, because the reference now comes from smaller copies.
Quality levels: a step during a drag waits until release; remembered; up again after calm levels; works with storage blocked.

## What this machine cannot tell
- No real phone was used. How large the gain is on the owner's Samsung, in the Claude app, is not measured. Heat, battery, driver faults and the app's own load are not covered.
- A software GPU has no memory limit of its own and compiles shaders slowly: the first level after a start is worse here than on a phone.
- Timings vary by 10-20 % between runs, because other work ran on the same machine; most lines are a single run.

Tools in `art/lag/`: `b.cjs` (bench), `tr.cjs` (GPU trace), `sync.cjs` (calls that wait for the GPU), `lay.cjs` (layers), `drag.cjs`, `pn.cjs` (how often the board is painted), `q.cjs` (quality levels), `net.cjs` (fetches during play).
**Rule for the future:** a canvas that is read, or drawn into an in-memory canvas, must be created with `willReadFrequently: true`.

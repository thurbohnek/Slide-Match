# Pass 9: "Everything in 3D" – swarm contract

Goal from the owner: "Go over the game with many agents. Use Blender to upgrade the whole game. Make it incredibly good."
Game: /home/user/skyv/game (ES modules, no build). Live version = /home/user/skyv/game.v11-backup (READ ONLY, never edit).
Spec: game/SPEC.md. Approved look: art/look/look1.png (LOOK AT IT FIRST), made by art/look/figure.py.

## The look (everybody)
Soft vinyl/felt toys in a warm studio: rounded shapes, no sharp edges, no outlines, saturated clean colours, big key light from
UPPER LEFT, cool fill from the right, soft rim. Same studio for everything: art/lib/studio.py (reset, lights, camera, mat, ball, loft, tube).
Player colours are COLS in studio.py/figures.js and must remain easy to tell apart (also dark mode and colour-blind symbols).
Think top mobile puzzle game: readable at 45 px per tile first, pretty second. Everything must look like ONE world:
if a drawn (flat) thing sits beside a rendered thing, it is not finished. Text stays real text.

## Pipeline
- Blender 5.3 is the Python module bpy in art/venv. ALWAYS run through `art/blend.sh yourscript.py` (queue: 2 slots shared by all; 4 CPU cores).
  Keep one job under ~4 min, split longer ones, low samples (32–64 + denoise) – try with 1–2 images before mass rendering.
- Your scripts: art/<pack>/*.py. Output: art/out/<pack>/<name>.png + boxes.json. Then `art/venv/bin/python art/pack.py <pack> --ppu N`.
  One sprite name = "<pack>.something". 1 Blender unit = 10 SVG units.
- Runtime: game/js/sprites.js (spr, sprSvg, hasSpr, loadPack(s)). Owner: agent RIG. Others ask RIG (SendMessage) for changes.
- ALWAYS keep the old drawn version as fallback when hasSpr(name) is false. No blank screens, ever, also on slow networks.
- Budget (webp on disk): all images together at most 14 MB; what is needed before the first level at most 2.5 MB. Load the rest on demand/idle.
  At most 60 image files (raised by main). Only webp. No atlas side over 4096 px (iPhone). Sharp at 3x phones where it matters: tiles are ~50–60 CSS px.
- No external requests. CSP: only own files, data: and blob:.

## Owner's rules (never break)
No confetti. No daily features. No pets on the game board (pets in town fine). No dark patterns: nothing to buy, no lives, no timers.
Town photo shows EVERYONE rescued, never capped. Old saves keep everything. Android Back steps back inside the game.
English UI only. Never build: instant replay, wind chapter, 2-player, level editor, stats page, photo sharing/saving, conveyor lines, costume booth,
gift boxes, one-way lines, balloons as a feature, triple combo, challenge-a-friend, send a townsperson, townsfolk cameos, applause meter, post bag,
Rollo's riddles, holiday mini-chapters, season dressing, travellers walking. Reduced motion respected. No new game features unless your package says so.

## Working together
- Many agents edit at once. Edit files with small exact replacements (Edit tool), never rewrite or restore a whole shared file, never run a formatter.
  Re-read the place just before editing. Stay in your package; need something elsewhere -> SendMessage to the owner by name.
- Do NOT touch engine.js, levels.js, store.js unless your package says so.
- Check syntax: cp js/x.js /tmp/x.mjs && node --check /tmp/x.mjs (node --check on .js misses errors).
- Server: http://localhost:8796 (game), start it if dead: cd /home/user/skyv/game && nohup python3 -m http.server 8796 &
- Playwright: .cjs scripts, require('playwright') works; window.__skyv = {engine, ui, session, audio, wait}. Example scripts and saves to load:
  /tmp/claude-0/s/784372650524/scratchpad/improve8/me/*.cjs and .../improve8/E/save-*.json (localStorage dumps). Close browsers when done.
- LOOK at your own work in screenshots (Read the PNG), at 390x740 light, 360x640 dark, 740x390; compare with the live version; iterate until it is
  something you would be proud to ship. First version is never the last.
- CPU is the bottleneck (4 cores, load was 38). One browser at a time per agent, close it at once; one bot process at most (REVIEW only), nice 15; timing benchmarks only when really needed, and compare old/new in the same run. If your blend.sh job started waiting before 21:40, restart it (new fair queue).
- Blender jobs: at most 4 min each, 24–32 samples + denoise. Boot- and board-critical sprites first. Never `pkill -f` on a common name (go.sh, node, python, chrome): kill only your own PIDs.
- Commands ~1 minute; put your own scratch files in art/<your pack>/ or your scratchpad, not in game/.
- Never put a model name in files. Do not publish anything. Do not contact outside services.
- Finish by writing art/done/<NAME>.md: what changed, files, how checked (and what is NOT checked), leftovers. Be honest, short.

## Pass 10 (after v12 went live): the owner's report from a real Samsung phone, dark mode, inside the Claude app
"Get memory and loading time down. The game lags." and "they don't hold the legs, which is the core of the game when they have a row".
Baselines: v11 = game.v11-backup (light, fluent, http 8798), v12 = game.v12-backup (live now). Working copy: game/ (http 8796).
Goal: v12's look with v11's weight. When look and weight collide, weight wins unless the owner would notice the difference at phone size.
File owners (others send the owner a message with the exact edit instead of editing): HOLD = poses in figures.js and cheer/hop in board.js.
LAG = tilecanvas.js, tilepaint.js, tileworker.js, stage.js, fx.js, board.js apart from poses, board parts of css/style.css (its interface block comes from art/icons/toy.css), quality levels.
MEM = sprites.js, sprites.data.js, art/pack.py, img/*, town3d.js, townflat.js, flatdraw.js, photo.js, scenes.js, css/scenes.css, figures.js apart from poses.
SIZE = index.html, early.js, main.js start-up, the build (art/build/), load order.
ui.js: small exact edits by anyone. All earlier owner's rules stay. No figure may ever be blank or vanish. The town photo shows everyone.
Measure alone: before a timing run, check the load with uptime and wait until it is under 1.5; keep each run about a minute. One browser at a time per agent. Never `pkill -f`.

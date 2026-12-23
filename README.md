# Slide & Match

A cheerful puzzle game for the browser. Slide whole rows and columns of small hooded figures, match three or more
of the same colour, and rescue them to a town that grows with everyone you save.

Play it: https://claude.ai/artifact/HZ7CsJonwoBDpASpqJoyEJ

## Run it locally
No build step and no dependencies:

    cd game && python3 -m http.server 8000

Then open http://localhost:8000. Progress is saved in the browser.

## Build the published version
    sh art/build/build.sh

Bundles and minifies `game/` into a `dist` folder beside the repo folders (needs Node). The published page is that build.

## Tests
    node game/js/engine.test.mjs
    node game/js/levels.verify.mjs

## Layout
- `game/` the whole game (plain ES modules). `game/SPEC.md` describes the rules and the modules (partly in Norwegian).
- `art/` the Blender sources and scripts for the 3D graphics (see `art/CONTRACT.md`).
- `main` is the published version, `3d-upgrade` is work in progress.

## License
Copyright (c) 2026 thurbohnek. All rights reserved, see `LICENSE`. The font Baloo 2, embedded in `game/css/font.css`, has its own license: SIL Open Font License 1.1,
see `licenses/Baloo2-OFL.txt`.

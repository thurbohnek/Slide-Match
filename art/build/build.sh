#!/bin/sh
# art/build/build.sh : game/ -> dist/ . Installs its tools (art/build/node_modules, not in the repo) the first time.
set -e
cd "$(dirname "$0")"
[ -d node_modules/esbuild ] && [ -d node_modules/acorn-walk ] && [ -d node_modules/postcss ] || { [ -f package.json ] || echo '{"private":true,"type":"module"}' > package.json; npm install --no-audit --no-fund acorn@8.19.2 acorn-walk@8.3.5 esbuild@0.28.2 postcss@8.5.35; }
node names.mjs
exec node build.mjs "$@"

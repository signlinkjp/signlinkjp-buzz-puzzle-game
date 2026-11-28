#!/usr/bin/env bash
# The same checks the TestFlight workflow runs, locally.
set -euo pipefail
cd "$(dirname "$0")/.."

export PATH="/workspace/work/node/node-v22.20.0-linux-x64/bin:$PATH"

echo "— syntax"
for file in src/*.js src/core/*.js src/render/*.js src/platform/*.js data/*.js tests/*.test.js; do
  if [ -f "$file" ]; then node --check "$file"; fi
done
echo "— unit tests"
npm test
echo "— iOS contract"
node tools/verify-ios-project.mjs
echo "— distributable www"
node tools/make-www.mjs
test -f www/index.html
test -f www/src/main.js
test -f www/data/stages.js
test -f www/data/species.js
test -f www/data/breeds.js
test -f www/assets/icon-1024.png
echo "preflight OK"

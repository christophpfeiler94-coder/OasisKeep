#!/bin/sh
# Makes the peasant (assets/models/peasant.js) and the places his hands hold things (assets/models/hands.js) from the rigged
# original, about three minutes on four cores. See "The peasant" in docs/asset-fidelity.md.
#   npm ci && pip install numpy scipy pillow xatlas
#   sh tools/peasant/make.sh ancient-man-rigged.glb [work folder]
set -e
cd "$(dirname "$0")/../.."
export PEASANT_GLB="$(realpath "$1")" PEASANT_WORK="$(realpath -m "${2:-/tmp/peasant}")" OPENBLAS_NUM_THREADS=1
mkdir -p "$PEASANT_WORK"
git show 098a4e6:assets/models/peasant.js > "$PEASANT_WORK/old-peasant.js"   # the first man: his 95 poses are the pattern
git show 098a4e6:assets/models/hands.js > "$PEASANT_WORK/old-hands.mjs"
node tools/peasant/old.mjs "$PEASANT_WORK"
for step in fit frames fingers reduce paint bake; do echo "== $step"; python3 tools/peasant/$step.py; done
node tools/peasant/write.mjs "$PEASANT_WORK"

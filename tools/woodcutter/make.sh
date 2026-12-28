#!/bin/sh
# Makes the arms and the axe of the first-person woodcutter (assets/models/woodcutter-hands.bin, src/woodcutter-rig.js) from the
# rigged original of the peasant, about a minute.
#   npm ci && pip install numpy scipy pillow
#   sh tools/woodcutter/make.sh ancient-man-rigged.glb [work folder]
set -e
cd "$(dirname "$0")/../.."
export PEASANT_GLB="$(realpath "$1")" PEASANT_WORK="${2:-/tmp/peasant}" OPENBLAS_NUM_THREADS=2
mkdir -p "$PEASANT_WORK/fp"
if [ ! -f "$PEASANT_WORK/old.json" ]; then # fit.py wants the first man at hand
  git show 098a4e6:assets/models/peasant.js > "$PEASANT_WORK/old-peasant.js"
  git show 098a4e6:assets/models/hands.js > "$PEASANT_WORK/old-hands.mjs"
  node tools/peasant/old.mjs "$PEASANT_WORK"
fi
python3 tools/woodcutter/arms.py & python3 tools/woodcutter/axe.py; wait $!
python3 tools/woodcutter/raw.py
node tools/woodcutter/write.mjs "$PEASANT_WORK/fp"

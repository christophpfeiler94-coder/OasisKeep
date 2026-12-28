#!/bin/sh
# Rebuild assets/models/prospector.js and his rows of hands.js from the Tripo model in source/ and the poses of build.py (see tools/immortal/make.sh for
# what it needs).
set -e
here=$(cd "$(dirname "$0")" && pwd); work=${1:-$(mktemp -d)}
node "$here/../immortal/source.mjs" "$work"
python3 "$here/build.py" "$work/halberdier.glb" "$work/prospector.glb"
node "$here/../immortal/pack.mjs" "$work/prospector.glb" "$here/../../assets/models/prospector.js" 200
node "$here/../foot/hands.mjs" "$work/prospector-hands.json"

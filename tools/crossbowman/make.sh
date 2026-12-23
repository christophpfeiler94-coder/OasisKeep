#!/bin/sh
# Rebuild assets/models/crossbowman.js from the two Tripo models in source/ and the poses of build.py. build.py alone draws the
# whole man in code: the figure Tripo was shown, and a fallback (see tools/immortal/make.sh for what it needs).
set -e
here=$(cd "$(dirname "$0")" && pwd); work=${1:-$(mktemp -d)}
node "$here/../immortal/source.mjs" "$work"
python3 "$here/tripo.py" "$work/halberdier.glb" "$work/crossbowman.glb"
node "$here/../immortal/pack.mjs" "$work/crossbowman.glb" "$here/../../assets/models/crossbowman.js" 170

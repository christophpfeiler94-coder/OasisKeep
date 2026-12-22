#!/bin/sh
# Rebuild assets/models/immortal.js from code. Needs python3 with numpy, opencv, pillow and the npm packages named in pack.mjs.
set -e
here=$(cd "$(dirname "$0")" && pwd); work=${1:-$(mktemp -d)}
node "$here/source.mjs" "$work"
python3 "$here/build.py" "$work/halberdier.glb" "$work/immortal.glb"
node "$here/pack.mjs" "$work/immortal.glb" "$here/../../assets/models/immortal.js"

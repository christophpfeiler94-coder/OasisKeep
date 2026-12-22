#!/bin/sh
# Rebuild assets/models/drummer.js from code (see tools/immortal/make.sh for what it needs).
set -e
here=$(cd "$(dirname "$0")" && pwd); work=${1:-$(mktemp -d)}
node "$here/../immortal/source.mjs" "$work"
python3 "$here/build.py" "$work/halberdier.glb" "$work/drummer.glb"
node "$here/../immortal/pack.mjs" "$work/drummer.glb" "$here/../../assets/models/drummer.js" 170

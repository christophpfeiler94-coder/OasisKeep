#!/usr/bin/env bash
# Rebuild assets/models/cathedral.js, university.js, barracks.js and tannery.js from source: ./build-game.sh [name]. Needs Python 3.13
# with `pip install bpy numpy opencv-python`, and Node with the packages named in tools/pack-building.mjs.
set -e
cd "$(dirname "$0")"
[ -n "$SKIP_TEX" ] || { python3 ../citadel/gen_textures.py | tail -1; python3 gen_textures.py | tail -1; python3 gen_arms.py | tail -1; }
for n in ${1:-cathedral university barracks tannery}; do
  N="$(tr '[:lower:]' '[:upper:]' <<< "${n:0:1}")${n:1}"
  python3 $n.py | grep -E "TRIS|SIZE"
  PACK=1 CELL=5 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 4096 | grep BAKE
  GAIN=1.3,1.19,1.08 node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 130
done

#!/usr/bin/env bash
# Rebuild assets/models/fishinghut.js (the fishing hut and its boat) from source. Needs Python 3.13 with `pip install bpy
# numpy opencv-python`, and Node with the packages named in tools/pack-building.mjs next to the repo's own.
set -e
cd "$(dirname "$0")"
[ -n "$SKIP_TEX" ] || python3 gen_textures.py | tail -1                                # tileable wood, thatch, plaster, rope, fish ...
python3 build.py | grep -E "TRIS|BODY|SPEC"                                            # the model; prints the pivot and axis of the boat
PACK=1 python3 ../bake-building.py out/OasisKeep_FishingHut.blend FishingHut fishinghut game "${1:-4096}" | grep BAKE
node ../pack-building.mjs game/fishinghut_plain.glb ../../assets/models/fishinghut.js "${2:-95}"

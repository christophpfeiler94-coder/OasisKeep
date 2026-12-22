#!/bin/sh
# Rebuild assets/models/citadel.js in the level 1 keep's stone. Needs: pip install bpy opencv-python and
#   npm i --no-save ktx2-encoder@0.5.1 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
set -e
cd "$(dirname "$0")/../.."
mkdir -p tools/citadel/game
python3 tools/citadel/gen_textures.py
node tools/plain-glb.mjs assets/models/keep.js tools/citadel/game/keep.glb
python3 tools/citadel/keep_unroll.py tools/citadel/game/keep.glb tools/citadel/game
python3 tools/citadel/keep_stone.py tools/citadel/game
OASIS_GAME=1 python3 tools/citadel/build.py
python3 tools/bake-building.py tools/citadel/out/OasisKeep_Citadel.blend Citadel citadel tools/citadel/game
node tools/pack-building.mjs tools/citadel/game/citadel_plain.glb assets/models/citadel.js 200

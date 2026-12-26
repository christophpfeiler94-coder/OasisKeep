#!/bin/sh
# Rebuild assets/models/keep.js in its masonry. The Ark Citadel of the game is made by tools/ark/build-game.sh; with OLD=1 the
# sandstone citadel that stood there before it is built as well, into tools/citadel/game. Needs: pip install bpy opencv-python and
#   npm i --no-save ktx2-encoder@0.5.4 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
# The materials themselves are packed by tools/civic/build-game.sh, which needs the textures made here.
set -e
cd "$(dirname "$0")/../.."
mkdir -p tools/citadel/game
python3 tools/citadel/gen_textures.py
python3 tools/citadel/gen_masonry.py
# the keep as Tripo made it, before it was dressed in new stone
git show 2ce68cc:assets/models/keep.js > tools/citadel/game/keep-original.js
node tools/plain-glb.mjs tools/citadel/game/keep-original.js tools/citadel/game/keep.glb
python3 tools/citadel/keep_dress.py tools/citadel/game/keep.glb tools/citadel/game
TILED=1 SHEET=tools/citadel/game/keep_sheet.png node tools/pack-building.mjs tools/citadel/game/keep_plain.glb assets/models/keep.js 200
[ -n "$OLD" ] || exit 0
OASIS_GAME=1 python3 tools/citadel/build.py
TILED=1 python3 tools/bake-building.py tools/citadel/out/OasisKeep_Citadel.blend Citadel citadel tools/citadel/game 3072
TILED=1 node tools/pack-building.mjs tools/citadel/game/citadel_plain.glb tools/citadel/game/citadel.js 190

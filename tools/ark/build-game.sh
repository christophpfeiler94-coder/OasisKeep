#!/bin/sh
# Rebuild the Ark Citadel (assets/models/citadel.js) and its marble (assets/materials/ark-*). Needs: pip install bpy opencv-python and
#   npm i --no-save ktx2-encoder@0.5.4 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
# QUICK=1 leaves the marble as it is and bakes a smaller sheet, for trying things out.
set -e
cd "$(dirname "$0")/../.."
PY=${PYTHON:-python3}
if [ -z "$QUICK" ]; then
  $PY tools/ark/gen_marble.py
  node tools/ark/pack-marble.mjs
fi
$PY tools/ark/ark.py
mkdir -p tools/ark/game
SMOOTH=1 LEAFY=1 TILED=1 PACK=1 CELL=5 MORE=ark/layers.json WASH=../ark/ark_wash.py GLOW=24 GLOWRES=1024 \
  $PY tools/bake-building.py tools/ark/out/OasisKeep_Ark.blend Ark citadel tools/ark/game $([ -n "$QUICK" ] && echo 1024 || echo 1792)
TILED=1 NORMALS=8 GRID=512 BITS=14,12 SHEET=tools/ark/game/basecolor.png node tools/pack-building.mjs tools/ark/game/citadel_plain.glb assets/models/citadel.js 130

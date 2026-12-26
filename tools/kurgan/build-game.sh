#!/bin/sh
# Rebuild the keep's second level (assets/models/keep2.js) and its travertine (assets/materials/honey-*). Needs: pip install bpy opencv-python and
#   npm i --no-save ktx2-encoder@0.5.4 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
# QUICK=1 leaves the stone as it is and bakes a smaller sheet, for trying things out.
set -e
cd "$(dirname "$0")/../.."
PY=${PYTHON:-python3}
if [ -z "$QUICK" ]; then
  $PY tools/kurgan/gen_honey.py
  node tools/ark/pack-marble.mjs honey
fi
$PY tools/kurgan/keep2.py
mkdir -p tools/kurgan/game
TILED=1 PACK=1 CELL=5 MORE=kurgan/layers.json WASH=../kurgan/keep2_wash.py GLOW=24 GLOWRES=1024 SMOOTH=1 \
  $PY tools/bake-building.py tools/kurgan/out/OasisKeep_Keep2.blend Keep2 keep2 tools/kurgan/game $([ -n "$QUICK" ] && echo 1024 || echo 1792)
TILED=1 NORMALS=8 GRID=512 BITS=14,12 SHEET=tools/kurgan/game/basecolor.png node tools/pack-building.mjs tools/kurgan/game/keep2_plain.glb assets/models/keep2.js 130

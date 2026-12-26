#!/bin/sh
# Rebuild the Kalyan Minaret and Shah-i-Zinda (assets/models/kalyan.js, shahizinda.js) and their brick and tile (assets/materials/timurid-*). Needs:
#   pip install bpy opencv-python scipy scikit-image pillow
#   npm i --no-save ktx2-encoder@0.5.4 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
# QUICK=1 leaves the brick as it is and bakes a smaller sheet, for trying things out. ONLY=kalyan or ONLY=shahizinda builds one of them.
set -e
cd "$(dirname "$0")/../.."
PY=${PYTHON:-python3}
if [ -z "$QUICK" ]; then
  $PY tools/timurid/gen_tiles.py
  node tools/ark/pack-marble.mjs timurid
fi
build() {                                                                  # script and model, collection
  $PY tools/timurid/$1.py
  out=tools/timurid/game/$1; mkdir -p $out
  TILED=1 PACK=1 CELL=5 MORE=timurid/layers.json WASH=../timurid/wash.py GLOW=160 GLOWRES=1024 SMOOTH=1 LEAFY=1 \
    $PY tools/bake-building.py tools/timurid/out/OasisKeep_$2.blend $2 $1 $out $([ -n "$QUICK" ] && echo 1024 || echo 1792)
  TILED=1 NORMALS=8 GRID=512 BITS=14,12 SHEET=$out/basecolor.png node tools/pack-building.mjs $out/$1_plain.glb assets/models/$1.js 130
}
[ "$ONLY" = shahizinda ] || build kalyan Kalyan
[ "$ONLY" = kalyan ] || build shahizinda ShahiZinda

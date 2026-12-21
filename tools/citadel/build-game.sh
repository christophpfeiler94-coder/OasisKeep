#!/usr/bin/env bash
# Rebuild assets/models/citadel.js (the Ark Citadel) from source. Needs Python 3.13 with `pip install bpy numpy
# opencv-python`, and Node with `npm i --no-save @gltf-transform/core @gltf-transform/extensions
# @gltf-transform/functions` next to the repo's own sharp and meshoptimizer.
set -e
cd "$(dirname "$0")"
python3 gen_textures.py >/dev/null                       # tileable stone, frieze, tile, wood and foliage maps
OASIS_GAME=1 python3 build.py | grep TRIS                # the citadel (game version: shorter entrance stair)
python3 bake.py -- 4096 | grep -E "uv done|done"         # one atlas: albedo, ambient occlusion, tangent normals
python3 - <<'PY'
import cv2, numpy as np
alb = cv2.imread('game/albedo.png').astype(np.float32)
ao = cv2.medianBlur(cv2.imread('game/ao.png', 0), 3)
ao = (cv2.resize(ao, (alb.shape[1], alb.shape[0])).astype(np.float32) / 255) ** 0.8
out = alb * (0.5 + 0.5 * ao)[..., None]
nrm = cv2.imread('game/normal.png'); t = alb.shape[0] // 16; tn = nrm.shape[0] // 16
for k, n in enumerate(['foliage', 'palmleaf', 'palmdry', 'palmbark']):   # the shared vegetation tiles (top strip)
    out[0:t, k * t:(k + 1) * t] = cv2.resize(cv2.imread('textures/' + n + '.png'), (t, t), interpolation=cv2.INTER_AREA)
    nrm[0:tn, k * tn:(k + 1) * tn] = cv2.resize(cv2.imread('textures/' + n + '_nrm.png'), (tn, tn), interpolation=cv2.INTER_AREA)
cv2.imwrite('game/citadel_basecolor.png', np.clip(out, 0, 255).astype(np.uint8)); cv2.imwrite('game/citadel_normal.png', nrm)
PY
python3 export_game.py | grep TRIS
node pack.mjs game/citadel_plain.glb game/citadel.glb ../../assets/models/citadel.js | grep glb

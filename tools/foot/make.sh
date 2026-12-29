#!/bin/sh
# Rebuild the archer, spearman, slave, swordsman, halberdier, engineer and hakim from their Tripo originals: sh tools/foot/make.sh <folder of the originals> [work folder]
# The originals (<unit>-p2-8k.glb, 8K colour) are too large for the repository. Needs python3 with numpy, scipy, opencv, pillow and
# bpy, and the npm packages named in tools/immortal/pack.mjs. tracks.json: how the former bodies moved.
set -e
here=$(cd "$(dirname "$0")" && pwd); tools=$here/..; from=$1; work=${2:-$(mktemp -d)}; units="archer spearman slave swordsman halberdier engineer hakim"
for u in $units; do
  node "$tools/mounts/unpack.mjs" "$from/$u-p2-8k.glb" "$work" $u
  python3 "$here/build.py" $u "$work" "$work"
  node "$tools/immortal/pack.mjs" "$work/$u.glb" "$here/../../assets/models/$u.js" 190
done
node "$here/hands.mjs" "$work"/*-hands.json
# Ultra Fidelity: relief, polish, self-shadow and what the wind may move
mkdir -p "$work/ultra"; node "$here/ultra.mjs" "$work/ultra"
for u in $units; do
  python3 -c "import sys; from PIL import Image; Image.MAX_IMAGE_PIXELS = None
for a, b in (('color', ''), ('normal', '-normal')): Image.open(f'{sys.argv[1]}/$u-{a}.jpg').convert('RGB').resize((2048, 2048), Image.LANCZOS).save(f'{sys.argv[1]}/ultra/$u{b}.png')" "$work"
  python3 "$tools/ultra/unit-ao.py" -- "$work/ultra" $u
done
python3 "$tools/ultra/unit-surfaces.py" "$work/ultra" $units; python3 "$tools/ultra/unit-motion.py" "$work/ultra" $units
node "$tools/ultra/pack-units.mjs" "$work/ultra" $units

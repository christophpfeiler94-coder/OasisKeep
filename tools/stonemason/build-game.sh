#!/usr/bin/env bash
# Rebuild the second and third level of the Armoury, Barracks, University, Observatory, of the homes, the Mill, Bakery and Wheat Farm, the wall with its stairs and gates and the bridges:
# ./build-game.sh [armoury2 university3 bridge3-2x1 ...]
# Needs what ../ark/build-game.sh needs, and the sheets of both stones: python3 ../kurgan/gen_honey.py; python3 ../ark/gen_marble.py (textures/ there).
# QUICK=1 bakes a smaller sheet, for trying things out.
set -e
cd "$(dirname "$0")/../.."
PY=${PYTHON:-python3}; H=tools/stonemason
SPANS=$(echo bridge{2,3}-{1,2,3}x{1,2}) # on a line of its own: the bash of macOS cannot read it inside the next
for n in ${@:-armoury2 armoury3 barracks2 barracks3 university2 university3 observatory2 observatory3 hovel2 hovel3 mill2 mill3 bakery2 bakery3 wheatfarm2 wheatfarm3 wall2 wall3 stairs2 stairs3 gatehouse2 gatehouse3 greatgate2 greatgate3 $SPANS}; do
  base=${n%%-*}; name=${base%[23]}; tier=${base#"$name"}; export SIZE=; [ "$n" = "$base" ] || SIZE=${n#*-}; G=$H/game/$n; mkdir -p $G
  W=; [ $name = hovel ] && W=hovel_; [[ " mill bakery wheatfarm " = *" $name "* ]] && W=grain_
  $PY $H/dress.py $name $tier | grep -E "TRIS|SIZE"
  TILED=1 PACK=1 CELL=5 SMOOTH=1 MORE=$([ $tier = 2 ] && echo kurgan || echo ark)/layers.json LEVEL=$tier WASH=../stonemason/${W}wash.py SITE=$name GLOW=$([ -n "$QUICK" ] && echo 6 || echo 24) GLOWRES=$([ -n "$QUICK" ] && echo 512 || echo 768) TIER=$tier \
    $PY tools/bake-building.py $H/out/$n.blend "$(tr '[:lower:]' '[:upper:]' <<< "${n:0:1}")${n:1}" $n $G $([ -n "$QUICK" ] && echo 768 || echo 1024) | grep -E "BAKE (node|done)"
  TILED=1 NORMALS=8 GRID=512 BITS=14,12 SHEET=$G/basecolor.png node tools/pack-building.mjs $G/${n}_plain.glb assets/models/$n.js 130
done

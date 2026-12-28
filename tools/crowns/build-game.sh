#!/usr/bin/env bash
# Rebuild the crowns: ./build-game.sh market2 market3 ... (all of them without names; JOBS at a time). Needs what ../stonemason/build-game.sh needs.
# QUICK=1 bakes a smaller sheet with less light, for trying things out.
set -e
cd "$(dirname "$0")/../.."
PY=${PYTHON:-python3}; H=tools/crowns
one() {
  n=$1; name=${n%[23]}; tier=${n#"$name"}; G=$H/game/$n; mkdir -p $G
  $PY $H/crown.py $name $tier > $G/log.txt 2>&1 || { tail -5 $G/log.txt; exit 1; }
  grep -E "TRIS|SIZE" $G/log.txt | cut -c1-120 | sed "s/^/$n /"
  TILED=1 PACK=1 CELL=5 SMOOTH=1 MORE=$([ $tier = 2 ] && echo kurgan || echo ark)/layers.json WASH=../stonemason/wash.py GLOW=$([ -n "$QUICK" ] && echo 4 || echo 24) GLOWRES=$([ -n "$QUICK" ] && echo 256 || echo 512) TIER=$tier \
    $PY tools/bake-building.py $H/out/crown-$n.blend Crown crown-$n $G $([ -n "$QUICK" ] && echo 384 || echo ${RES:-768}) >> $G/log.txt 2>&1 || { tail -5 $G/log.txt; exit 1; }
  TILED=1 NORMALS=8 GRID=512 BITS=14,12 SHEET=$G/basecolor.png node tools/pack-building.mjs $G/crown-${n}_plain.glb assets/models/crown-$n.js 130 | tail -2
}
export -f one; export PY H
all=(); for f in $H/*.py; do k=$(basename $f .py); [ $k = crown ] || all+=(${k}2 ${k}3); done
printf '%s\n' ${@:-"${all[@]}"} | xargs -P ${JOBS:-1} -I{} bash -c 'set -e; one {}' || bad=1
node $H/cuts.mjs # also when one of them failed: the others stand
exit ${bad:-0}

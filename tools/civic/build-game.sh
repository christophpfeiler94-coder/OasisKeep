#!/usr/bin/env bash
# Rebuild the great buildings' models in assets/models/ from source: ./build-game.sh [name ...]. Their paint is the shared set of
# materials in assets/materials/civic-* (tools/pack-layers.mjs); a model holds its shape, tile coordinates and baked shade.
# Needs Python 3.13 with `pip install bpy numpy opencv-python scipy scikit-image`, and Node with the packages named in tools/pack-building.mjs.
# SKIP_TEX=1 keeps the textures and materials as they are.
set -e
cd "$(dirname "$0")"
[ -n "$SKIP_TEX" ] || { python3 ../citadel/gen_textures.py | tail -1; python3 gen_textures.py | tail -1; python3 gen_arms.py | tail -1; python3 gen_props.py | tail -1; python3 gen_yards.py | tail -1; python3 gen_stock.py | tail -1; python3 gen_forge.py | tail -1; python3 gen_fletcher.py | tail -1; python3 gen_woodcutter.py | tail -1; python3 gen_quarry.py | tail -1; python3 gen_mine.py | tail -1; python3 gen_grove.py | tail -1; python3 gen_spears.py | tail -1; python3 gen_siege.py | tail -1; python3 gen_garden.py | tail -1; python3 gen_bazaar.py | tail -1; python3 gen_marble.py | tail -1; node gen_domes.mjs; python3 ../citadel/gen_masonry.py | tail -1; node ../pack-layers.mjs; }
for n in ${@:-cathedral university barracks tannery armoury camelyard chaikhana goatfarm stockpile granary blacksmith fletcher woodcutter quarry ironmine hovel hovel2 hovel3 datefarm spearmaker siegeworks garden marblequarry excavator keep mill bakery wheatfarm market bathhouse}; do
  N="$(tr '[:lower:]' '[:upper:]' <<< "${n:0:1}")${n:1}"
  python3 $n.py | grep -E "TRIS|SIZE"
  if [ $n = blacksmith ]; then # its sheet also carries soot and ash (forge_wash.py) and, in the alpha, the light of its fire (src/hearth-glow.js)
    TILED=1 PACK=1 CELL=5 WASH=forge_wash.py GLOW=64 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1280 | grep BAKE
    TILED=1 NORMALS=0 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = woodcutter ]; then # weathered (woodcutter_wash.py), its curves and bevels rounded off by normals of its own
    TILED=1 PACK=1 CELL=5 SMOOTH=1 WASH=woodcutter_wash.py python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1280 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = fletcher ]; then # weathered cedar, stained limewash and trodden shavings in its sheet (fletcher_wash.py)
    TILED=1 PACK=1 CELL=5 WASH=fletcher_wash.py python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 2048 | grep BAKE
    TILED=1 NORMALS=0 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = datefarm ]; then # wet basins, press juice and bleached fronds in its sheet (datefarm_wash.py), clay, soil and fruit rounded off by normals of its own; the palms are tools/blender-grove.py
    TILED=1 PACK=1 CELL=5 SMOOTH=75 WASH=datefarm_wash.py python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1280 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = marblequarry ] || [ $n = excavator ]; then # sand in the wild marble, white dust and trodden paths, the sun-bleached lodge (*_wash.py)
    TILED=1 PACK=1 CELL=5 SMOOTH=1 WASH=${n}_wash.py python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n $([ $n = excavator ] && echo 1536 || echo 1280) | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = quarry ]; then # the colour of the beds, rain streaks, stone dust and trodden paths in its sheet (quarry_wash.py)
    TILED=1 PACK=1 CELL=5 SMOOTH=1 WASH=quarry_wash.py python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1280 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = ironmine ]; then # rust runs, trodden ways and dust (mine_wash.py) and, in the alpha, the light of the oil lamps in the tunnel
    SMOOTH=1 TILED=1 PACK=1 CELL=5 WASH=mine_wash.py GLOW=40 GLOWMAX=.35 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1280 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = spearmaker ] || [ $n = siegeworks ]; then # the yards of the spear maker and the siege engineers: what work leaves behind (*_wash.py) and, in the alpha, the light of the ember bed and of the coals under the pitch
    TILED=1 PACK=1 CELL=5 SMOOTH=1 WASH=${n}_wash.py GLOW=96 GLOWMAX=.35 GLOWRES=768 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1536 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = keep ]; then # the colour of every stone, rain, soot and trodden flags (keep_wash.py) and, in the alpha, the light of its fires, lanterns and windows after dark
    BELOW=.9 TILED=1 PACK=1 CELL=5 SMOOTH=1 WASH=keep_wash.py GLOW=${GLOW:-96} GLOWMAX=.5 GLOWRES=768 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n ${RES:-1536} | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=14,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = garden ]; then # damp stone, trodden paths (garden_wash.py) and, in the alpha, the light of its lamps after dark; leaves and petals bring their own directions
    TILED=1 PACK=1 CELL=5 SMOOTH=1 WASH=garden_wash.py GLOW=96 GLOWMAX=.5 GLOWRES=768 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1536 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = market ]; then # a trodden lane, juice, spice and dust (market_wash.py) and, in the alpha, the light of its lanterns after dark; its open shops keep their ceilings
    BELOW=.9 TILED=1 PACK=1 CELL=5 SMOOTH=75 WASH=market_wash.py GLOW=${GLOW:-64} GLOWMAX=.5 GLOWRES=1024 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n ${RES:-1536} | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = bathhouse ]; then # damp lime, soot and wet flags (bathhouse_wash.py) and, in the alpha, the light of the hall's lamps and of the boiler's fire
    BELOW=.9 TILED=1 PACK=1 CELL=5 SMOOTH=75 WASH=bathhouse_wash.py GLOW=${GLOW:-96} GLOWMAX=.5 GLOWRES=768 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n ${RES:-1536} | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [[ $n = hovel* ]]; then # the three homes of a family, weathered by homes_wash.py
    L=${n#hovel}
    TILED=1 PACK=1 CELL=5 SMOOTH=1 LEVEL=${L:-1} WASH=homes_wash.py python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 2048 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  if [ $n = mill ] || [ $n = bakery ] || [ $n = wheatfarm ]; then # from the field to the loaf (grainwork.py), weathered by grain_wash.py; the bakery's alpha holds the light of its fires (src/hearth-glow.js)
    TILED=1 PACK=1 CELL=5 SMOOTH=1 SITE=$n WASH=grain_wash.py GLOW=$([ $n = bakery ] && echo 96) GLOWMAX=.35 GLOWRES=768 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 1536 | grep BAKE
    TILED=1 NORMALS=8 GRID=512 BITS=13,12 SHEET=game/$n/basecolor.png node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 110
    continue
  fi
  TILED=1 PACK=1 CELL=5 python3 ../bake-building.py out/OasisKeep_$N.blend $N $n game/$n 2048 | grep BAKE
  TILED=1 node ../pack-building.mjs game/$n/${n}_plain.glb ../../assets/models/$n.js 190
done

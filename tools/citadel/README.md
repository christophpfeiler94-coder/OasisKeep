# Citadel (Ark Citadel model)

Chris's Oasis Keep citadel, modelled procedurally in Blender (bpy) from his concept sheets: battered sandstone
curtain walls between four round bastions, a mosaic gate between two domed towers with a timber loggia, an
entrance stair, two-storey arcaded quarters, a turquoise-domed pavilion and a courtyard with a pool, water
channels, date palms and cypresses. In the game it is the keep once upgraded to the Ark Citadel
(`SPECS.arkkeep` in `src/render-assets.js`).

- `gen_textures.py` – tileable maps. The ashlar copies the Meshy/Tripo buildings' stonework: warm buff
  blocks in large courses, thin dark joints, hairline cracks; the frieze is their navy band with a gold
  diamond lattice; banners are navy pennants with the gold palm.
- `build.py` – the model as a modular kit (A gatehouse … H parapet, plus the gate tower) and the assembled
  citadel, its masonry stretched upward by `OASIS_VS` (default 2.2: walls ~2.7 tiles high in the game) while domes,
  cupolas, merlons, trees and stairs keep their proportions. The `OASIS_GAME=1` build is the game
  version, with a shorter, steeper stair; the campfire moves out past its foot when the keep is upgraded.
- `bake.py` – joins the citadel, packs the architecture into one UV atlas at uniform texel density and bakes
  albedo, ambient occlusion and a tangent-space normal map. Vegetation shares four tiles in the top strip at
  the same texel density, so `repairUVs` leaves it alone.
- `export_game.py`, `pack.mjs` – one mesh, one material; WebP textures, quantized and meshopt-compressed
  geometry, wrapped as `assets/models/citadel.js` like the other buildings.
- `render.py` – preview renders of the full-detail Blender scene.

- `gen_masonry.py`, `stones.jpg` – the walls of the keep and the citadel. The keep's old stonework was repainted in high detail
  by Nano Banana 3 (`stones.jpg`); the script cuts out its good stones and lays them into two walls that repeat without seams.
- `keep_dress.py` – puts that masonry on the level 1 keep, whose gate, banners, domes and timber keep their own paint.
- `keep_unroll.py`, `keep_stone.py` – the earlier stone, quilted from the keep's texture. No longer used.

Both models draw their materials from the shared set described in `../civic/README.md`.

`./build-game.sh` runs the whole chain. `node tools/shot-citadel.mjs` photographs the result in the game.
Outputs (`textures/`, `out/`, `game/`) are not committed.

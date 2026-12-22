# Royal Stables

Modelled, textured and baked from code in Blender, on the citadel's kit (`tools/citadel/build.py`). 10 units = 1 map tile, front = -Y.

| File | What it does |
|---|---|
| `gen_textures.py` | Arabesque and star tiles, pierced windows, shingles, hay, straw yard, stall doors, blankets, banner, horse coats |
| `horse_prep.py` | Cuts head, neck and chest of the game's horse free of its rider, for the stalls; writes the banner's silhouette (paths at the top) |
| `build.py` | The model: gate, arcaded front, tack house, stalls, hayloft, court. Writes `out/OasisKeep_RoyalStables.blend` |
| `render.py` | Preview renders |

```
npm i --no-save ktx2-encoder@0.5.1 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
python3 tools/stables/gen_textures.py && python3 tools/stables/build.py
python3 tools/bake-building.py tools/stables/out/OasisKeep_RoyalStables.blend Stables stables tools/stables/game
node tools/pack-building.mjs tools/stables/game/stables_plain.glb assets/models/stables.js 220
SHOTS=. node tools/shot-building.mjs stables
```

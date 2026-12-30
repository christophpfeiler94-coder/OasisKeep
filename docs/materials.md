# Scanned materials

The town's buildings and props have real, photographed surfaces. Shapes, footprints and animations are as they were. `?scans=off` in the
address shows the old paint, for comparing; only the walls and towers have no such switch (their old masonry is in the history of
`assets/materials/fort-*`).

| Family | Pieces | Where the scans are named |
|---|---|---|
| Fortress stone | walls, towers, gates, stairs, bridge | `src/fort-stone.js` |
| Shared civic layers | homes (three levels), keep, armoury, barracks, blacksmith, Animal Trainer (`camelyard`), cathedral, tea house, date grove, fletcher, garden, goat farm, granary, iron mine, quarry, siege workshop, spearmaker, stockpile, tannery, university, woodcutter, mill, bakery, wheat farm, market | `CIVIC` |
| One painted sheet each | well, bathhouse, chapel, dungeon, fishing hut, mercenary post, stables, tea farm | `SCANNED` and a guide sheet |
| Landmarks | Samanid mausoleum, Sultan Han, Ulugh Beg's observatory | `LANDMARK` |
| Workshop kit | bazaar, madrasa, crates, sacks, pots, baskets, carried goods | `FINISH` |
| Observatory | walls, doors and lattices | `arcadeSurface` |

**Left as they are, and why.** The level 2 and 3 keeps wear the marble and travertine of the royal roads, as asked for. Shah-i-Zinda and the
Kalyan Minaret are being rebuilt with scans of their own. Siege engines and the goods wagon already use CC0 scans
(`tools/joinery-sources.json`). Killing pit, pitch, canal and reservoir are ground and water. Lanterns, the observatory's instruments and
its painted deck are ornament; glazed tile, carving, leaves and food keep their own pictures everywhere. The ground has scans of its own ([terrain and foliage](terrain-art.md)); figures wear scanned cloth (`src/figure-surface.js`).

**The iron veins** of the map (`assets/models/ironvein.js`, `src/iron-vein.js`) are whole photographed rocks from Poly Haven, CC0, thinned and
laid together as three groups of a tile each: `namaqualand_boulder_04` (Jenelle van Heerden), `namaqualand_boulder_02` (Greg Zaal, Rico
Cilliers), `rock_07` and `rock_09` (Jenelle van Heerden). Build them again with `node tools/ironvein/build.mjs`; files and SHA-256 are in
`tools/ironvein/sources.json`. Where they stand on a map: `src/veins.js`.

**The stones of the land** (`assets/models/stones.js`, `src/stones.js`): outcrops, cliffs, loose boulders, rubble, shore boulders, bare
marble and the catapult's shot. Whole photographed rocks from Poly Haven, CC0, thinned and laid together in three levels of detail:
`namaqualand_boulder_03` and `namaqualand_boulder_05` (Jenelle van Heerden, Dario Barresi), `namaqualand_boulder_02` (Greg Zaal, Rico
Cilliers), `namaqualand_boulders_01` (Greg Zaal, Jenelle van Heerden). One sheet of colour and one of relief and roughness serve them all:
2048 px, and 3328 px in Ultra Fidelity (`assets/ultra/stones/`). Openness to the sky is kept in the points. Large stains and shadows in the
photographs are evened out and the four rocks brought to one pale sandstone; marble is the same relief in white. Build them again with
`node tools/stones/build.mjs`; files and SHA-256 are in `tools/stones/sources.json`. Photograph them with `node tools/fidelity/stones.mjs`.

## The library

`tools/scans/library.json` lists 25 materials, one layer each of two texture arrays that every building shares:

| File | What it holds | Size |
|---|---|---|
| `assets/materials/scan-colour.bin` | colour, 1024 px a layer, KTX2 (ETC1S) | 5.4 MB |
| `assets/materials/scan-surface.bin` | normal x and y, roughness, height with ambient occlusion, 512 px, KTX2 (UASTC) | 6.8 MB |
| `assets/materials/scan-small.webp`, `scan-surface-small.webp` | the first look while those load, 128 px | 0.4 MB |
| `assets/materials/guide-*.png` | which material each spot of a painted building is made of | 0.2 MB each |

All sources were downloaded at 1K (the walls at 4K) and are **CC0**: [Poly Haven](https://polyhaven.com/license),
[ambientCG](https://docs.ambientcg.com/license/). Address and SHA-256 of every file: `tools/scans/sources.json`, `stone-sources.json`.

| Material | Source | By | Kind | One repeat |
|---|---|---|---|---|
| `ashlar` | [`seaworn_sandstone_brick`](https://polyhaven.com/a/seaworn_sandstone_brick) | Poly Haven, Dimitrios Savva | photo scan | 1.69 m |
| `masonry` | [`white_sandstone_bricks_03`](https://polyhaven.com/a/white_sandstone_bricks_03) | Poly Haven, Rob Tuytel | photo scan | 2.0 m |
| `limestone` | [`white_sandstone_blocks_02`](https://polyhaven.com/a/white_sandstone_blocks_02) | Poly Haven, Rob Tuytel | photo scan | 2.0 m |
| `sandstone` | [`worn_rock_natural_01`](https://polyhaven.com/a/worn_rock_natural_01) | Poly Haven, Rob Tuytel, Dimitrios Savva | photo scan | 2.0 m |
| `sandrock` | [`sandstone_cracks`](https://polyhaven.com/a/sandstone_cracks) | Poly Haven, Rob Tuytel | photo scan | 2.0 m |
| `mudbrick` | [`white_sandstone_bricks`](https://polyhaven.com/a/white_sandstone_bricks) | Poly Haven, Rob Tuytel | photo scan | 2.0 m |
| `adobe` | [`clay_block_wall`](https://polyhaven.com/a/clay_block_wall) | Poly Haven, Amal Kumar | photo scan | 2.0 m |
| `adobe_worn` | [`rough_plaster_broken`](https://polyhaven.com/a/rough_plaster_broken) | Poly Haven, Rob Tuytel | photo scan | 1.5 m |
| `limewash` | [`patterned_clay_plaster`](https://polyhaven.com/a/patterned_clay_plaster) | Poly Haven, Amal Kumar | photo scan | 2.0 m |
| `brick` | [`brown_brick_02`](https://polyhaven.com/a/brown_brick_02) | Poly Haven, Rob Tuytel | photo scan | 1.0 m |
| `paving` | [`stone_pavers`](https://polyhaven.com/a/stone_pavers) | Poly Haven, Amal Kumar | photo scan | 2.0 m |
| `timber` | [`rough_wood`](https://polyhaven.com/a/rough_wood) | Poly Haven, Rob Tuytel | photo scan | 0.5 m |
| `timber_dark` | [`fine_grained_wood`](https://polyhaven.com/a/fine_grained_wood) | Poly Haven, Rob Tuytel | photo scan | 0.6 m |
| `planks` | [`weathered_brown_planks`](https://polyhaven.com/a/weathered_brown_planks) | Poly Haven, Dimitrios Savva, Rico Cilliers | photo scan | 1.8 m |
| `roof_planks` | [`old_planks_02`](https://polyhaven.com/a/old_planks_02) | Poly Haven, Rob Tuytel | photo scan | 2.0 m |
| `terracotta` | [`red_plaster_weathered`](https://polyhaven.com/a/red_plaster_weathered) | Poly Haven, Amal Kumar | photo scan | 2.0 m |
| `roof_tiles` | [`clay_roof_tiles_02`](https://polyhaven.com/a/clay_roof_tiles_02) | Poly Haven, Amal Kumar | photo scan | 2.5 m |
| `linen` | [`rough_linen`](https://polyhaven.com/a/rough_linen) | Poly Haven, colormass, Rico Cilliers | photo scan | 0.27 m |
| `canvas` | [`hessian_230`](https://polyhaven.com/a/hessian_230) | Poly Haven, colormass, Rico Cilliers | photo scan | 0.27 m |
| `leather` | [`brown_leather`](https://polyhaven.com/a/brown_leather) | Poly Haven, Rob Tuytel | photo scan | 0.4 m |
| `iron` | [`metal_plate_02`](https://polyhaven.com/a/metal_plate_02) | Poly Haven, Rob Tuytel | photo scan | 2.0 m |
| `bronze` | [`rust_coarse_01`](https://polyhaven.com/a/rust_coarse_01) | Poly Haven, Dimitrios Savva, Rico Cilliers | photo scan | 2.2 m |
| `copper` | [`Metal058C`](https://ambientcg.com/view?id=Metal058C) | ambientCG, Lennart Demes | procedural PBR, see below | 1.0 m |
| `rope` | [`Rope001`](https://ambientcg.com/view?id=Rope001) | ambientCG, Lennart Demes | procedural PBR, see below | 0.25 m |
| `thatch` | [`thatch_roof_angled`](https://polyhaven.com/a/thatch_roof_angled) | Poly Haven, Rob Tuytel, Dimitrios Savva | photo scan | 0.54 m |

Walls, towers, gates, stairs and the bridge are laid of 110 single stones cut out of two scanned walls, each with its own colour, height,
roughness and occlusion (`tools/stone/gen_stone.py`):

| Source | By | Used for |
|---|---|---|
| [`white_sandstone_bricks_03`](https://polyhaven.com/a/white_sandstone_bricks_03) 4K | Poly Haven, Rob Tuytel | 59 stones |
| [`white_sandstone_blocks_02`](https://polyhaven.com/a/white_sandstone_blocks_02) 4K | Poly Haven, Rob Tuytel | 51 stones |
| [`worn_rock_natural_01`](https://polyhaven.com/a/worn_rock_natural_01) 4K | Poly Haven, Rob Tuytel and Dimitrios Savva | dressed stone without joints |

**Not a photograph.** `copper` and `rope`: Poly Haven has neither verdigris copper nor laid rope, and ambientCG publishes both only as
procedural materials. The lime between the fortress stones is computed, because any stone must fit beside any other. Nothing here was made
with an image model. The four AI pictures the walls used to be cut from are still in `tools/stone/photos`, but nothing reads them.

**No layer of its own.** Mortar comes with each scanned wall. Gold ornament uses `bronze`, except on the buildings named in
`src/gilding.js`, which wear the gold of the Observatory's instruments. Glazed tile, emblems, carpets and dyed cloth keep
the building's own colours on the grain of the scan.

## In the game

`src/scan-library.js` lays a scan at its real size, three ways: by place from three sides (`scanned`), in courses round a dome or shaft
(`scannedRound`), or by a model's own tile coordinates (`scannedBy`). `weathered` then ages it by place in the world: clouds of mineral
colour, streaks below eaves, sand against the foot, dust on what lies flat, bleached timber, soot, damp, rain.
`src/scan-buildings.js` says what each building is made of. Painted buildings lend the scan a third of their own hue (`lend`), so each keeps
its warmth. A rival's blue is turned red before dust and snow are laid on it.

- **A building with one painted sheet**: rules in `tools/scans/buildings.py`, then
  `node tools/plain-glb.mjs assets/models/<name>.js /tmp/<name>.glb`, `python3 tools/scans/guide.py <name> /tmp/<name>.glb /tmp/look.png`,
  and a row in `SCANNED`.
- **A building of the shared civic layers**: add it to `TILED`. `CIVIC` says which scan stands in for which layer.
- **A landmark with a colour for each stone**: a row in `LANDMARK`.
- **A piece of the workshop kit**: nothing to do; `FINISH` gives each of its finishes a scan.
- **A new material**: a line in `library.json`, `npm i --no-save ktx2-encoder`, `node tools/scans/pack.mjs`, a row above.

Walls: `python3 tools/stone/gen_stone.py`, then `node tools/stone/pack-stone.mjs`.
Pictures and load: `SHOTS=dir node tools/shot-materials.mjs [name ...]`, `BENCH=1 node tools/shot-materials.mjs`.

## Load

One view, software renderer (no graphics card), 1000 x 750, High, 2026-12-26. First the seven trial pieces, against the version before them;
then market, chapel, mill, spear maker, siege workshop (both rebuilt since, on the shared layers, as is the market), bazaar, madrasa, stables, mercenary post
and bathhouse, against `?scans=off`:

| | Seven, before | After | Ten, before | After |
|---|---|---|---|---|
| Draw calls | 108 | 108 | 126 | 126 |
| Triangles | 477,175 | 477,175 | 926,881 | 926,893 |
| Shader programs | 99 | 101 | 87 | 87 |
| Middle frame time of 24 | 2,733 ms | 2,907 ms (+6 %) | 3,051 ms | 3,549 ms (+16 %) |
| Texture memory as the renderer counts it | 484 MB | 492 MB | 511 MB | 543 MB |

Each guide sheet takes 4 MB of texture memory, and only once its building is on the map. The thirteen left are a download of 2.4 MB.
The renderer undercounts compressed arrays: by their formats the two new sheets take 26 to 42 MB. They are loaded once, however many buildings
use them. The download grows by 12.9 MB, less 2.7 MB that the new wall relief saves. **GPU time and frame rate on a real graphics card, and
the WebGPU path, have not been measured or seen.**

## Known limits

- On painted buildings, borders between two materials are a little ragged from very close: a guide sheet has 1024 px for the whole building.
- The painted sheets carry some baked light, and joints and carving still come from them.
- Relief is by normal map, not displacement; outlines are as the models have them.
- On painted buildings rope and sunlit wood look alike to the rules, so both keep their paint on a wood grain.
- Night light was not photographed.

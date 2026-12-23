# Cathedral, University, Barracks, Tannery and Armoury

All are modelled in code, in the manner of the Observatory. `gen_textures.py` cuts stone, tile, friezes, doors, lattices and
brass out of the Observatory's own trim sheet (`assets/materials/arcade*.webp`) and draws the stained glass, rose window, roof
tiles, bookshelves and carpet. `kit.py` holds the shared pieces (arched bays, ribbed domes, parapets, friezes), `cathedral.py`
`university.py`, `barracks.py`, `tannery.py` and `armoury.py` the buildings; `gen_arms.py` paints shields, targets, hides and vats: 10 units = 1 map tile, front = -Y.

`./build-game.sh [cathedral|university|barracks|tannery|armoury ...]` rebuilds, bakes and packs them. `render.py out/<file>.blend front,back` makes quick
previews. Moving parts are separate nodes: the bells (`bellL`, `bellR`) and the armillary sphere (`sphere`); their pivots are in
`SPECS` in `src/render-assets.js`.

## Shared materials

The buildings carry no painted sheet. Their stone, tile, timber and pictures are repeating materials in one texture array of
1024 px layers (`layers.json` lists them in order; `../pack-layers.mjs` writes `assets/materials/civic-*`;
`src/civic-materials.js` draws them). A model holds its shape, tile coordinates, the number of each face's material and a small
sheet of baked shade, so a wall is equally sharp on a 2x2 workshop and a 6x6 cathedral. The keep and the Ark Citadel
(`../citadel/`) use the same set. New materials go at the end of `layers.json`, with `civicLayers` in `src/civic-materials.js`
raised to match.

`gen_domes.mjs` draws the domes as vectors, one gore from foot to crown: `dome_star` (university), `dome_rose` (cathedral),
`dome_plain` (the rest). A building picks its own with `STYLE[0]`.

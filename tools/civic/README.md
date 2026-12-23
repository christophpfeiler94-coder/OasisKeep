# The great buildings, yards and stores

All are modelled in code, in the manner of the Observatory. `gen_textures.py` cuts stone, tile, friezes, doors, lattices and
brass out of the Observatory's own trim sheet (`assets/materials/arcade*.webp`) and draws the stained glass, rose window, roof
tiles, bookshelves and carpet. `kit.py` holds the shared pieces (arched bays, ribbed domes, parapets, friezes), `cathedral.py`
`university.py`, `barracks.py`, `tannery.py`, `armoury.py`, `camelyard.py`, `chaikhana.py`, `goatfarm.py`, `stockpile.py` and `granary.py` the buildings; `gen_arms.py` paints hides, vats and pennants, and `arms.py` with `gen_props.py` holds arms and yard gear (below): 10 units = 1 map tile, front = -Y.

`./build-game.sh [name ...]` rebuilds, bakes and packs them. `render.py out/<file>.blend front,back` makes quick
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

## Arms and yard gear

`arms.py` builds what stands about in the yards: arms, straw men, butts, racks, casks, benches, chests, fire bowls, hides. Its
materials come from `gen_props.py`, which works the photographs in `photos/` into repeating tiles and draws `strips`, a sheet of
eight bands for small parts (rope, twine, grip leather, barred and white feather, ash, horn, lacquer). `goods.py` packs the same
pieces as bundles that a porter carries: `python3 goods.py`, then `node ../pack-goods.mjs` writes `assets/models/arms.bin`.

## Yards and stores

`yards.py` holds what the farm yards, the tea house and the stores share: clay walls, thatch, awnings, jars, carpets, troughs. Its
materials come from `gen_yards.py`, those of the stockpile and its goods from `gen_stock.py` (with a roughness sheet each). `stockpile.py` and `granary.py` are built empty, with a marked bay for every pile. The goods
are loose pieces from `stores.py`, one for each of the eleven kinds, packed with `python3 stores.py`, then
`node ../pack-goods.mjs stores.raw stores.bin`. `src/stores.js` says which bay belongs to which goods and how many piles stand
there; `pieces.py` writes the raw file for this set and for `goods.py`.

# The great buildings, yards and stores

All are modelled in code, in the manner of the Observatory. `gen_textures.py` cuts stone, tile, friezes, doors, lattices and
brass out of the Observatory's own trim sheet (`assets/materials/arcade*.webp`) and draws the stained glass, rose window, roof
tiles, bookshelves and carpet. `kit.py` holds the shared pieces (arched bays, ribbed domes, parapets, friezes), `cathedral.py`
`university.py`, `barracks.py`, `tannery.py`, `armoury.py`, `camelyard.py`, `chaikhana.py`, `goatfarm.py`, `stockpile.py`, `granary.py` and `blacksmith.py` the buildings; `gen_arms.py` paints hides, vats and pennants, and `arms.py` with `gen_props.py` holds arms and yard gear (below): 10 units = 1 map tile, front = -Y.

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

## The forge

`blacksmith.py` builds the smithy: hearth, hood and chimney, two bellows under one rocker beam, anvil, quench trough, bench, tool
wall and the smith's wares. `gen_forge.py` makes its eight materials (coals, charcoal, ash floor, anvil face, watered steel, hot
iron, bellows hide, burnt clay), each with relief and roughness. Its shade sheet holds more than shade, so `build-game.sh` bakes
it with settings of its own:

- `WASH=forge_wash.py` lays soot, ash, wet stone, worn paths and rain marks over the clean materials, by place and direction. A
  clean surface stands at .70 in the sheet so that ash can be paler; the game lifts it again.
- `GLOW=<samples>` traces the light of the coals and the lamp over the whole yard into the sheet's alpha. `src/hearth-glow.js`
  makes it burn, flicker and die down with the fire.
- `NORMALS=0`, `GRID` and `BITS` in `../pack-building.mjs` leave out normals (the loader computes them) and round coordinates.

The bellows (`bellowsL`, `bellowsR`) and the beam (`rocker`) are separate nodes. `src/hearth-place.js` says where the flames stand
and how fast the fire is worked up; move `HEARTH` there if the hearth moves in `blacksmith.py`.

# The great buildings, yards and stores

All are modelled in code, in the manner of the Observatory. `gen_textures.py` cuts stone, tile, friezes, doors, lattices and
brass out of the Observatory's own trim sheet (`assets/materials/arcade*.webp`) and draws the stained glass, rose window, roof
tiles, bookshelves and carpet. `kit.py` holds the shared pieces (arched bays, ribbed domes, parapets, friezes), `cathedral.py`
`university.py`, `barracks.py`, `tannery.py`, `armoury.py`, `camelyard.py`, `chaikhana.py`, `goatfarm.py`, `stockpile.py`, `granary.py`, `blacksmith.py`, `fletcher.py` and `ironmine.py` the buildings; `gen_arms.py` paints hides, vats and pennants, and `arms.py` with `gen_props.py` holds arms and yard gear (below): 10 units = 1 map tile, front = -Y.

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

`craft.py` holds what the forge and the fletcher share: both groups of materials, hand-shaped blocks, lofts, bars, nails, flat roofs.

## The iron mine

`ironmine.py` builds the mine: a hill of red ironstone with a seam of haematite, a timbered adit, a hand windlass over the air shaft, and
the yard where the ore is broken, sorted and loaded on a sledge. `bedrock.py` makes the hill, and any other rock that lies in beds:
`Bedrock(beds, dip, height, bounds)` takes the beds from the foot up (thickness, how far the weather has eaten them back, size of their
blocks, a name), how they slope and how high the hill stands; `dig` and `fill` cut into it, `floor(x, y)` says where something can stand
on it, `mesh(n)` thins it to n triangles and names the bed of each. It also gives the direction of the solid at every corner; put into
`MB.facing` it goes past the general rounding of `SMOOTH=1` in `../bake-building.py`, so that light runs over the rock without facets.
`clean` names beds whose contact with the rock is cut as a clean line.

Ladders: `climb(x, y, u, land)` in `ironmine.py` measures the rock and sets a ladder so that it stands on firm ground, touches the brink
below `land` and runs clear of the face between. Cut a plain face for it first (`hewn` with `rock.dig`); the build prints how each stands.

`gen_mine.py` makes five materials with relief and roughness: `ironstone` (faces, with the strata along u), `rockback` (weathered tops),
`haematite` (ore, with a dull shine where it breaks clean), `orefines` (the same ore broken small, for heaps) and `minefloor`. `WASH=mine_wash.py` lets rust run down from the seam, varnishes old
faces, treads the ways into the yard and blackens the timber over the lamps; `GLOW` bakes the light of the three oil lamps, which burn
while a miner works here.

Moving nodes: `cart` (the sledge), `drum` and `pail` (the windlass). They keep time because their names are equally long. The hill goes
below ground (`sunk`), and the yard runs out level with the sand: `flush` in `SPECS` keeps the ground from drawing a contact shadow along
that edge. Move `WORK_SPOTS` in `src/economy.js` with the ore heap.

## The fletcher

`fletcher.py` builds the bow- and arrow-maker's house: a limewashed house with a carved oriel and a drying terrace, a porch on slender
cedar columns, and the whole craft in order from the seasoning wood to the finished bows on the wall. `finebow` makes a composite bow,
strung, unstrung or bare, `arrow2` an arrow, `column2` a column. `WX, WY, WD` say where the bowyer kneels and which way they look; change
`WORK_SPOTS` in `src/economy.js` and `STANCES` in `src/street-life.js` with them.

`gen_fletcher.py` makes four materials with relief and roughness: `lime_coat`, `shavings`, `cedar_carved` (from v = 0: a frieze of stars,
a frieze of vines, plain board) and `bow_parts` (eight bands from v = 0: horn, sinew, bark, maple, red lacquer, black lacquer, silk,
feather). The packed normals keep one direction for every 4 x 4 texels, so a plain wall needs a soft relief: a steep one turns into
squares where the sun grazes it. `WASH=fletcher_wash.py` weathers the cedar, stains the lime below the beam ends and treads the paths
through the shavings.

Far levels: `LOOSE` in `src/building-worker.js` lets the simplifier stitch the seams of the pattern but keeps two materials apart.

# The great buildings, yards and stores

All are modelled in code, in the manner of the Observatory. `gen_textures.py` cuts stone, tile, friezes, doors, lattices and
brass out of the Observatory's own trim sheet (`assets/materials/arcade*.webp`) and draws the stained glass, rose window, roof
tiles, bookshelves and carpet. `kit.py` holds the shared pieces (arched bays, ribbed domes, parapets, friezes), `cathedral.py`
`university.py`, `barracks.py`, `tannery.py`, `armoury.py`, `camelyard.py`, `chaikhana.py`, `goatfarm.py`, `stockpile.py`, `granary.py`, `blacksmith.py`, `fletcher.py`, `woodcutter.py`, `quarry.py`, `ironmine.py`, `hovel.py`, `hovel2.py`, `hovel3.py`, `datefarm.py`, `garden.py` and `keep.py` the buildings; `gen_arms.py` paints hides, vats and pennants, and `arms.py` with `gen_props.py` holds arms and yard gear (below): 10 units = 1 map tile, front = -Y.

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
there; `pieces.py` writes the raw file for this set and for `goods.py`. Run `node ../tiny-goods.mjs` afterwards (the far level for Ultra).

`datework.py` makes the coiled date baskets and lets the dates fall into them one by one; `gen_dates.py` draws their two materials
(`date_skin`, `date_basket`). `loads.py` makes what the pack camels carry, one load for each kind of goods and shaped to the hollow of a
pannier, and the basket of dates in a porter's hands: `python3 loads.py`, then `node ../pack-goods.mjs loads.raw loads.bin`. It says how far
each load reaches beyond the hollow. `PANNIERS` in `src/render-camels.js` is where the baskets hang on the model.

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

`craft.py` holds what the forge, the fletcher and the date grove share: both groups of materials, hand-shaped blocks, lofts, bars, nails, flat roofs.

## The Dune Excavator and the marble

`excavator.py` builds the lodge with its lookout, the shored pit and the tripod over it; `marblequarry.py` the white benches, the shear-legs
and the mason's shade. Both take their tools, wedges, ladders and dressed blocks from `quarrywork.py`, which `quarry.py` uses as well. Each
prints a `MOVING` line with the pivots of its hoist: copy them to `SPECS` in `src/render-assets.js` when something moves (y and z change
places, and the new z is negative). The three `gen_marble.py` materials are `marble_cut` (sawn), `marble_wild` (weathered) and
`marble_floor` (chips underfoot).

`marble.py` makes `assets/models/marble.bin`: three groups of bare rock, a tile each, and the block a porter carries. The marble in the
stockpile is an item of `stores.py`. After either: `node ../pack-goods.mjs marble.raw marble.bin` (or `stores.raw stores.bin`). Both are
drawn lighter than their texture (`white` in `src/arms.js`), so that marble can be told from stone at dusk.

`pack-layers.mjs` encodes every layer again whose pictures it finds in `textures/`. To add layers without touching the others, leave only
the pictures of the new ones there.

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

The sledge (`cart`) carries the bar by which a man pushes it into the adit; keep the way before it free up to y = -9.4.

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

## The quarry

`quarry.py` builds a sandstone hill cut open in steps, with a crane that is worked by a treadwheel. The hill is not put together from
blocks. `sandrock.py` describes it as one solid: `hill` lays beds of different hardness over a height, `joints` cracks them, `cut` takes
out what the quarrymen have taken, and `skin` puts a surface round what is left, `whole` keeps the one piece that stands and `thin` brings
it to a budget of triangles. `on(x, y)` and `floor(x, y)` say how high the rock and the yard lie, so everything else stands on them.

`gen_quarry.py` makes four materials with relief and roughness: `rock_bed` (the wild side), `rock_crust` (its weathered top), `rock_cut`
(a face fresh from the pick, also on the dressed blocks) and `quarry_floor` (dust, gravel, chips). They are tinted to the outcrops of
`assets/models/rock.js` that the quarry stands among. `WASH=quarry_wash.py` gives every bed its own colour from the wild side round into
the cut, lets rain and rust run down the faces and treads the paths. `dressed` makes a mason's block with rounded arrises and a corner
knocked off here and there; `SMOOTH=1` shades it, the rock, the wheel and the jars round. The floor's rim lies below `flush` in `SPECS`, so
that the ground draws no dark shadow along it.

The wheel, the block with its sling and the ropes above it are nodes of their own (`wheel`, `load`, `falls`). `quarry.py` prints a line
`MOVING` with their places. Copy them to `SPECS` in `src/render-assets.js` if the crane moves; `src/hoist.js` holds the lift and its times.
`WORK_SPOTS` in `src/economy.js` and `STANCES` in `src/street-life.js` put the quarryman where the sledge comes down on the wedges.

Far levels: `LOOSE` in `src/building-worker.js` lets the simplifier stitch the seams of the pattern but keeps two materials apart.

## The homes

`hovel.py`, `hovel2.py` and `hovel3.py` build one family's home on its three levels, with the front door in the same place (`DOOR` in
`homes.py`, which also holds what they share: columns, kerbs, stairs, lattices, washing, trees). Level 1 is bare mud brick, level 2 brings
lime, paving and cloth, level 3 tile, carved wood, a pool and a wind tower. They need no materials of their own.
`WASH=homes_wash.py` weathers them, `LEVEL` says which. `SMOOTH=1` rounds their curves and bevels off;
`box` and `lathe` in `homes.py` take the edges off dressed stone and give pots and domes more sides than the ones in `kit.py`. `src/homes.js` decides when a home rises or falls.
The water in the pool of level 3 is that of the oasis (`src/render-basin.js`), laid over the model by `src/home-pools.js`: move the pool in
`hovel3.py` and `HOME_POOL` together.

## The woodcutter

`woodcutter.py` builds the yard of the woodcutter, whose timber is the date palm. `trunk` lays a palm trunk between two points with its
leaf bases standing out where `stubs` and `see` say so, `frond2` cuts a frond leaf by leaf from the picture of the thatch, `sawn` and
`split` make boards and billets, `log` a pole with worn ends, `crust` lays clay render that has fallen off in patches. The last line but one keeps every point inside
the plot.

`gen_woodcutter.py` makes its six materials: `palm_trunk` (`ACROSS` x `UP` leaf bases in one repeat, the same numbers as in
`woodcutter.py`), `palm_cut` (one round end, does not repeat), `palm_board`, `frond_roof`, `saw_floor` and `blue_boards`. The game shows
them redder and lighter than Blender does, so judge them in the game. `WASH=woodcutter_wash.py` weathers the yard; it can only darken, so
what should look fresh has to be bright in the material.

`SMOOTH=1` for the bake, `NORMALS=8` for the pack and `normals: true` in `SPECS` round off its curves and bevels. For a soft edge the model needs
a narrow bevel (up to 45 degrees a step); the normals do the rest. Corners sharper than 66 degrees stay crisp.

The great saw is a node of its own (`saw`); the build prints the direction of its stroke for `SPECS`. The upper sawyer stands on the plank `Footing`:
whoever moves trunk, saw or plank moves the two men in `STATIONS` (`src/workmates.js`) too.

## The date grove

`datefarm.py` builds the date farmer's yard, the middle 2 x 2 tiles of a plot of 4 x 4: a store with a drying roof and a date press, a frond
arbour, a tank, a well with its sweep, a syrup hearth, and round it the runnel and twelve basins for the palms. `fruit`, `bed`, `pile` and
`bunch` make dates, one by one, spread, heaped and hanging; `weave`, `khous` and `frail` make mats, baskets and sacks of palm leaf; `fronds`
lays a course of roof; `cobble`, `post` and `blob` are stones, clay pillars and lumps without a hard edge, `grass` and `lucerne` what grows
round the basins. The model holds no palms and no moving water: `src/render.js` plants the palms (`datepalm` in
`tools/blender-grove.py`, `-- --only datepalm` rebuilds them and keeps the other plants byte for byte) and `src/render-runnel.js` pours the
water. Change `src/runnel-line.js` with `LOOP` and the basins.

`gen_grove.py [name ...]` makes six materials with relief and roughness: `palm_weave` (from v = 0: a twill mat to .5, coiled basket to .75, a dyed
border), `frond_thatch`, `date_heap` (four bands from v = 0: gold, red, amber, dark), `date_trunk`, `grove_soil` and `straw_clay`.
`WASH=datefarm_wash.py` wets the basins, runs juice through the press, bleaches fronds and mats and blackens the hearth.

`sweep`, `cord` and `skin` are nodes, moved by one clock (`drawWater` in `src/workmates.js`).

## The keep
`keep.py` lays the first level of the keep stone by stone: `stone` is one stone with worn edges, `laid` a wall of courses with broken joints and
openings, `cut` a single dressed piece, `drum` and `flat` say on what surface they lie. It uses the shared materials only. It also writes
`out/keep_stones.npz`, the place of every stone, from which `keep_wash.py` gives each stone a colour of its own, then rain, soot, dust and worn
flags. The fires, lanterns and lit windows are baked into the alpha of the sheet and burn after dark (`GLOWS` in `src/building-detail.js`,
`evening` in `src/render.js`). `SPECS.keep` in `src/render-assets.js` holds the height of the roof and the places of the bowmen, `CLOTH.keep` in
`src/cloth-regions.js` moves flag, banner and awning. Change them together; `tests/keep.test.mjs` compares them. The part `Core` is the solid wall behind the
stones: it closes every joint, so leave it out of nothing and give it a hole (`CORE`) for each new opening. `BELOW` in `build-game.sh` keeps the
undersides, which people see who walk up to it in the woodcutter's view; a test looks for sky between the stones. The simplifier may only stray
a little here (`LOOSE` in `src/building-worker.js`): with the usual margin it tears stones out of the walls at a distance.

## The garden

`garden.py` builds a paradise garden on two levels: on the terrace a kushk with carpets, curtains and lanterns under a skirt of turquoise tile and
a dome, before it a carved slope between niches, and below an eight-pointed pool with three channels between four sunken beds. Flowers are cut
from pictures: `petal5` is a curved petal with a cupped rib and a lip that turns back, `leaf4` a folded leaf, `petal` a flat one, and `shaped`
gives each corner its own light so that few faces look round. `rose` has five open petals, five closed ones and a wound heart; `bud`, `tulip`,
`iris`, `lavender`, `cover` (low leaves over the soil), `hedge` and `crown` are made of the same. `drape` ties a curtain to its column, `flat` cuts the paving round the basins and `basin` lines them. The model holds neither water nor cypresses:
`SPECS.garden` in `src/render-assets.js` pours the basins and the `falls`, `COURT_TREES.garden` in `src/grove.js` plants the trees and
`CLOTH.garden` moves the curtains. Change them together; `tests/garden.test.mjs` compares them.

`gen_garden.py` draws one material with relief and roughness, `garden_bloom`: a sheet of 5 x 5 pictures (rose petals
and rose hearts in five colours, iris, tulips, leaves, orange, lavender, moss). A petal is pale along the outline `EDGE`, which is that of
`petal5`: change both. `WASH=garden_wash.py` wets the stone by the water and wears the paths; the light of the lanterns, the
niches and the oil lamps is baked (`GLOW`) and comes up with the street lamps.

## The market

`market.py` builds two shops, a gate and three stalls round a lane. `pic` gives any picture by its name (a cell of `bazaar_wares`, a spice, a whole
layer), and everything for sale is made with it: `spun` for what is round, `fruit`, `grapes`, `aubergine`, `watermelon`, `crate` (fills itself),
`cone` and `opensack` for spices, `bolt`, `fold`, `stack` and `hang` for cloth, `dish` for plates. `fanous` is a small lantern with its flame,
`garland` hangs a row of them on a rope, `sail` lays an awning in one half of `bazaar_awning` (1 madder, 0 saffron, 2 the blue `awning`). The
scales are the nodes `beam`, `pan` and `pan2`; their pivots stand in `SPECS.market` (`src/render-assets.js`), so change both together.

`gen_bazaar.py` draws both layers. The names in `WARES` follow the order of its `CELLS`. `WASH=market_wash.py` wears the lane and dusts the cloth,
the light of the lanterns goes into the sheet's alpha, at 1024 pixels: on a smaller sheet it bled into neighbouring stones. `SMOOTH=75` keeps the
fruit round. The people keep out of the way of the wares only as long as `ROUTES.market` fits: `tests/workmates.test.mjs` walks every route.

## The bathhouse

`bathhouse.py` builds a hall with an open horseshoe door (`shoe`, `portal`) under two domes, `starglass` sets the glass. Keep the eight inlets clear
(see docs/asset-fidelity.md, "The bathhouse"); the trough of the fountain has its measures in `src/bath-fount.js`, change both together.
`WASH=bathhouse_wash.py` ages the lime and wets the flags, the light of the lamps and the boiler goes into the sheet's alpha.

## The spearmaker

`spearmaker.py` builds the yard in which a pole becomes a lance: a house of clay drawn into pleats, a high ayvan on one turned column with the
graded shafts along its wall, and on a court of river pebbles every step of the work, raw poles, the bench with the drawknife, a bed of embers
and the notched post in which a warm shaft is bent true, the lathe, the oil trough, the bench where heads are set, the rack of finished spears.
`rod` lays a shaft in one of the eight finishes of `spear_parts`; `basket`, `heap` and the tools come from `craft.py` and `fletcher.py`. The
shaft in the lathe and the bow that turns it are nodes of their own (`shaft`, `bow`, motion `stroke` in `src/render.js`): one clock moves both,
and the bow's way divided by the shaft's turn is the radius the string runs on. Change them together.

`gen_spears.py` makes three materials with relief and roughness: `pebble_court`, `new_timber` (fresh sawn pine, which the siege workshop uses too)
and `spear_parts`, eight bands from v = 0: raw, drawn, peeled, scorched, oiled, cane, red, dusk.

## The siege workshop

`siegeworks.py` builds the yard of the engineers on 3 x 3 tiles. On the left a lane 16 units wide, clear from the house to the street, where the
engine on order grows; behind it three open bays under a flat roof that is the master's drawing floor, with a throwing engine set out on it full
size; on the right a siege tower half built, with scaffold, hoist and banner; before it the work of the other trades. `timber`, `band_`, `pegs_`
and `boards` are the joinery, `cartwheel` makes a wheel spoke by spoke, with any felloes left out, `hide_` nails up an ox hide.

What moves are nodes: `drum`, `load` and `falls` are one machine (`src/hoist.js`, the build prints the numbers for `SPECS`), and `keel` is the
frame of the next engine, which gives way to the engine on order. `saw` is the long saw in the log, which its sawyer draws (`src/workmates.js`). Nothing else may stand in the lane: `tests/siege-yard.test.mjs` measures it.

`gen_siege.py` makes `siege_yard`, trodden gravel under chips, and `plan_floor`, the drawing, one whole picture.

Both sheets are weathered (`spearmaker_wash.py`, `siegeworks_wash.py`) and carry the light of their coals in the alpha, like the forge. In
`siegeworks_wash.py` clean material stands at .7 and may be lighter than that (`NEUTRAL`).

The Mill, Bakery and Wheat Farm (`mill.py`, `bakery.py`, `wheatfarm.py`) share their yard pieces in `grainwork.py` and their colours in
`grain_wash.py`. The mill's wheel is the node `rotor`. Their second and third levels are in `tools/stonemason`.

# Ultra Fidelity

Options, Graphics, "Graphics mode": **High Fidelity** is the game as it was, with its presets. **Ultra Fidelity** is a second set of
materials, scenery and light in `src/ultra/`, fetched when it is first chosen. The choice is stored (`oasiskeep.fidelity`,
`oasiskeep.ultra`) and applied at start-up. Without WebGPU, with a software renderer, small textures or on a phone the button is
off and says why. Not to be confused with the older *preset* called Ultra, which belongs to High.

Nothing here writes to the game state. `stop()` in `src/ultra/index.js` puts every dial back and releases what was made.

| File | Does |
|---|---|
| `src/fidelity.js` | modes, storage, hardware check, tuning choices |
| `src/ultra/units.js`, `motion.js` | figures: surface maps (`src/figure-surface.js`), breath, clothes in the wind, heads and tails |
| `src/ultra/materials.js` | seven scanned materials in one texture array; which wall is stone, plaster or wood |
| `src/ultra/buildings.js` | weather on every building and wall, `seasoned` for siege engines |
| `src/ultra/flora*.js` | palms, acacias, scrub, reeds; relief and settled sand on rocks and ruins |
| `src/ultra/ground-cover.js` | instanced grass blades, dry tufts and stones |
| `src/ultra/effects*.js` | torn flames, embers, lit smoke, dust, sand streams |
| `src/ultra/look.js` | film curve, contact shadows, glow |
| `src/ultra/contact.js` | the tracer of the contact shadows; faces that the sun grazes or misses take none, or they speckle |
| `richGround`, `richDune` in `src/render-terrain.js` | wind marks, scanned grit, sand banked at walls |
| `waterTone`, `sap`, `billow`, `eye.rich` | dials in shared shaders and recipes; High keeps its values |

## State of the assets

| Assets | Ultra gives them | Still as in High |
|---|---|---|
| 23 figures: peasant, engineer, slave (with and without torch), archer, crossbowman, spearman, swordsman, dervish, hakim, halberdier, immortal, drummer, prospector, horse archer, camel knight, war elephant, two goats, boy, girl, two camels, the Ramlak | own surface maps, new material, wind and breath | meshes, faces, hands, the poses themselves |
| Ram, catapult, siege tower, trebuchet | aged wood with scanned grain, dust | geometry, animation |
| All buildings, walls, towers, gates | scanned stone, plaster and wood relief, stains, sand at the foot | geometry, base textures; corners are not worn |
| Sand, dunes, trodden earth, stream beds, meadow | scanned relief, wind marks, blades, stones | base textures |
| Water | natural colour, clarity, sky tone | waves, reflection, caustics |
| Palms, acacias, scrub, reeds | new crowns and leaves, dry fronds, wind | trunk positions |
| Rocks, cliffs, rubble, pebbles, marble | colour and relief of 3328 instead of 2048 px (`assets/ultra/stones/`), finer grain | geometry |
| Ruins | scanned relief, sand on ledges | geometry |
| Fire, smoke, dust, impacts | new flame shapes, embers, light from the fire, sand streams | |
| Carts, small props | light and finish only | everything else |

Known weak spots: reeds are dark, acacias show faint dots inside the crown, sand streams hardly show on pale sand, far ruins look speckled at sunset.
Not photographed in motion: children, loose and pack camels, engineers. Detail was judged from stills, not for shimmer in motion.

## Tools

- `node tools/fidelity/shots.mjs slice battle ...` photographs staged scenes in both modes from the same camera and clock.
- `node tools/fidelity/bench.mjs slice battle ...` times them (`SIZE`, `MODES`, `PARTS=1` for the cost of each part). Run it alone.
- `node tools/fidelity/pace-check.mjs` plays in real time: frames per second, the pixel ratio Ultra settles on, and how long the picture is held at the switch.
- `node tools/fidelity/flash.mjs` reads the light of every frame before the finish and reports pixels that are absurdly bright.
- `node tools/fidelity/hitch.mjs` finds the longest frames while panning, zooming, meeting new units and fighting.
- `node tools/fidelity/switch.mjs` presses the menu's buttons back and forth and compares picture, settings, memory and simulation.
- Figure maps: `tools/ultra/export-units.mjs`, `unit-ao.py` (Blender), `unit-surfaces.py`, `pack-units.mjs` (needs `npm i --no-save ktx2-encoder`).
  They are derived from the game's own artwork. The war elephant, horse archer and camel knight also have 8K colour in
  `assets/ultra/units/colour/` (see "Mounts with 8K artwork" in `asset-fidelity.md`). `unit-motion.py` weighs what may move; `pack-materials.mjs` packs the scans.

## Measurements

MacBook Air M3 without a fan, 2560×1440 at native resolution. Median frame in milliseconds, processor and graphics card together.

| View | High | Ultra | Ultra at 1080p |
|---|---|---|---|
| Small settlement | 21.0 | 36.2 | 38.9 |
| Palm grove | 34.4 | 53.1 | 50.4 |
| Castle | 28.0 | 66.8 | 36.3 |
| Battle, 400 figures | 21.3 | 34.3 | 23.7 |
| Dense city, wide | 41.9 | 60.4 | |
| City, close | 29.2 | 46.4 | |

- The machine slows down as it warms up, by 10 ms and more within a run, and scenes were still streaming in some rows. The 1080p column was
  measured last and warmest, so its first two rows say little. Read the table as "Ultra costs about one and a half to two and a half times High".
- The cost is mostly per pixel: in alternating runs 1080p instead of 1440p saved 15 to 28 ms, ambient occlusion off 7 to 11 ms.
- 60 frames a second at 1440p (16.7 ms) is not reached on this machine in either mode. A desktop graphics card has not been tried.
- Renderer memory: 0.4 to 1.3 GB in High, 0.8 to 1.35 GB in Ultra. Ultra's own files were 84 MB then, figures fetched one by one.
  The 8K colours of three figures came later: about 9 MB each to fetch and 43 MB each on the card. Their frame time has not been measured.
- Real time with the smooth resolution, a settlement by the lake and a battle: 58 to 60 frames a second in a 1500×913 window; 52 and 59 on a
  dense 1470×830 screen (about 43 before). To get there Ultra may fall to .75 of the pixel ratio (.8 on a dense screen) while frames come late.
- Longest frame before and after shaders were compiled beside the game (`src/ultra/pace.js`): pan 1467 to 233 ms, zoom 1233 to 83, new units
  217 to 50, battle 1250 to 183, the switch 783 to 167. At the switch the last picture stays up for .8 to 1.4 s in the staged
  city and 2.5 to 4.5 s in a running skirmish on a dense screen, 6 s at most.
- The same skirmish in an everyday Chrome (1470×836, dense): 58 to 59 frames a second at the own keep, 38 to 50 over the rival's walled castle
  (before the work described below).

## Keeping up with the screen

What brought the walled castle from 33 to about 59 frames a second and the lake from 50 to 60 (same Mac and window, cool to warm):

- **Leaves do not blend** (`flora.js`). `sealEdges()` kept the canvas opaque by blending. A chip that draws in tiles then shades every leaf behind
  another one in full. The finished picture is made opaque in `render-post.js` instead, also for the plants High borrows (`src/growth.js`). High's older
  plants blend only while that is not so, on Low and Medium (`sealLeaves`).
- **Far levels** (`afar` in `building-worker.js`, `AFAR` in `render-quality.js`): with four samples a pixel each of several triangles in it is shaded.
  They take over at 190 pixels. Tried earlier, or on High, the gate's domes and flags and the keep's friezes smeared and its walls grew dark.
  Not for buildings with one painted sheet, such as the keep: pieces joined across its seams show the wrong part of the sheet.
  Goods in store have a fourth level; run `tools/tiny-goods.mjs` after `pack-goods.mjs`.
- **Ground cover** is one draw for each kind and density and holds only what can grow in the cells in view. From 15 tiles on a blade is straight.
- **Left out unseen** (`src/sight.js`): what no water mirrors, what throws its shadow outside a map's stretch, and values the card already has.
- **Turns**: the lake's mirror is drawn on the one frame in four without a shadow map, and may be up to three frames old while the camera moves.
- **Relief** (`createRelief` in `src/steady.js`): while the game's own work takes longer than 13.5 ms a frame, each shadow map is redrawn half as often.
- **Sharpness** gives way sooner than in High (`STRICT` in `src/steady.js`).

After two minutes without a break over the walled castle the fanless Mac slows both chips and the rate settles at 50 to 52 (six minutes measured).

When measuring: let the machine cool for a minute, alternate the versions, and look at pictures as well. Ground cover is instanced and missing from
three.js's triangle count. When the graphics card is more than a frame behind (`onSubmittedWorkDone`), the frame rate is its true speed.

## Limits

- Shadows can be set to Off in the Ultra options. The sun then casts none and the fine contact shadows go too. The soft dark spot under each
  soldier and the shading in corners (Ambient occlusion, an option of its own) stay.
- Specks of metal can mirror the sun up to 10,000 times brighter than white for a frame. The glow gets at most 6 (`limit` in `src/ultra/look.js`),
  or it would flash over the screen. The Cinematic preset of High has a glow without that limit.
- A building under construction keeps the High surface until it stands.
- `src/ultra/pace.js` uses private parts of three.js r187 and must be checked at every upgrade; without them it stays out of the way.
- After a jump of the camera some objects can appear a few frames late. Pauses of about .2 s while panning remain, cause unknown.
- No new figure meshes, faces or gaits. The models have no finer source, so more triangles would only smooth them; that needs new artwork.
- No new global illumination, screen-space reflections, volumetric light or parallax on buildings were added for Ultra.
- From very far away the gain is modest; it is clearest in close and middle views.
- Scans are CC0 from Poly Haven, listed in `assets/ultra/materials/SOURCES.md`.

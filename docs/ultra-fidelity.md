# Ultra Fidelity

Options, Graphics, "Graphics mode": **High Fidelity** is the game as it was, with its presets. **Ultra Fidelity** is a second set of
materials, scenery and light in `src/ultra/`, fetched when it is first chosen. The choice is stored (`oasiskeep.fidelity`,
`oasiskeep.ultra`) and applied at start-up. Without WebGPU, with a software renderer, small textures or on a phone the button is
off and says why. Not to be confused with the older *preset* called Ultra, which belongs to High.

Nothing here writes to the game state. `stop()` in `src/ultra/index.js` puts every dial back and releases what was made.

| File | Does |
|---|---|
| `src/fidelity.js` | modes, storage, hardware check, tuning choices |
| `src/ultra/units.js`, `motion.js` | figures: surface maps, breath, clothes in the wind, heads and tails |
| `src/ultra/materials.js` | seven scanned materials in one texture array; which wall is stone, plaster or wood |
| `src/ultra/buildings.js` | weather on every building and wall, `seasoned` for siege engines |
| `src/ultra/flora*.js` | palms, acacias, scrub, reeds; relief and settled sand on rocks and ruins |
| `src/ultra/ground-cover.js` | instanced grass blades, dry tufts and stones, placed on the graphics card |
| `src/ultra/effects*.js` | torn flames, embers, lit smoke, dust, sand streams |
| `src/ultra/look.js` | film curve, contact shadows, glow |
| `richGround`, `richDune` in `src/render-terrain.js` | wind marks, scanned grit, sand banked at walls |
| `waterTone`, `sap`, `billow`, `eye.rich` | dials in shared shaders and recipes; High keeps its values |

## State of the assets

| Assets | Ultra gives them | Still as in High |
|---|---|---|
| 22 figures: peasant, engineer, archer, crossbowman, spearman, swordsman, dervish, hakim, halberdier, immortal, drummer, prospector, horse archer, camel knight, war elephant, two goats, boy, girl, two camels, the Ramlak | own surface maps, new material, wind and breath | meshes, faces, hands, the poses themselves |
| Slave, with and without torch | cloth, skin, leather and metal told apart, self-shadow, wind and breath | meshes, poses |
| Ram, catapult, siege tower, trebuchet | aged wood with scanned grain, dust | geometry, animation |
| All buildings, walls, towers, gates | scanned stone, plaster and wood relief, stains, sand at the foot | geometry, base textures; corners are not worn |
| Sand, dunes, trodden earth, stream beds, meadow | scanned relief, wind marks, blades, stones | base textures |
| Water | natural colour, clarity, sky tone | waves, reflection, caustics |
| Palms, acacias, scrub, reeds | new crowns and leaves, dry fronds, wind | trunk positions |
| Rocks, ruins | scanned relief, sand on ledges | geometry |
| Fire, smoke, dust, impacts | new flame shapes, embers, light from the fire, sand streams | |
| Carts, small props | light and finish only | everything else |

Known weak spots: reeds are dark, acacias show faint dots inside the crown, sand streams hardly show on pale sand, far ruins look speckled at sunset.
Not photographed in motion: children, loose and pack camels, engineers. Detail was judged from stills, not for shimmer in motion.

## Tools

- `node tools/fidelity/shots.mjs slice battle ...` photographs staged scenes in both modes from the same camera and clock.
- `node tools/fidelity/bench.mjs slice battle ...` times them (`SIZE`, `MODES`, `PARTS=1` for the cost of each part). Run it alone.
- `node tools/fidelity/switch.mjs` presses the menu's buttons back and forth and compares picture, settings, memory and simulation.
- Figure maps: `tools/ultra/export-units.mjs`, `unit-ao.py` (Blender), `unit-surfaces.py`, `pack-units.mjs` (needs `npm i --no-save ktx2-encoder`).
  They are derived from the game's own artwork. `unit-motion.py` weighs what may move; `pack-materials.mjs` packs the scans.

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
- Renderer memory: 0.4 to 1.3 GB in High, 0.8 to 1.35 GB in Ultra. Ultra's own files are 84 MB, figures fetched one by one.
- Switching to Ultra in the big city at 1600×900: longest pause 1.6 s, 6.6 s in all pauses over 0.1 s, spread over the change.

## Limits

- No new figure meshes, faces or gaits. The models have no finer source, so more triangles would only smooth them; that needs new artwork.
- No new global illumination, screen-space reflections, volumetric light or parallax on buildings were added for Ultra.
- From very far away the gain is modest; it is clearest in close and middle views.
- Scans are CC0 from Poly Haven, listed in `assets/ultra/materials/SOURCES.md`.

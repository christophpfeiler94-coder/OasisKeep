# Ultra Fidelity

Options, Graphics, "Graphics mode": **High Fidelity** is the game as it was, with its presets. **Ultra Fidelity** is a second set of
materials, scenery and light in `src/ultra/`, fetched when it is first chosen. The choice is stored (`oasiskeep.fidelity`,
`oasiskeep.ultra`) and applied at start-up. Without WebGPU, with a software renderer, small textures or on a phone the button is
off and says why. Not to be confused with the older *preset* called Ultra, which belongs to High.

Nothing here writes to the game state. `stop()` in `src/ultra/index.js` puts every dial back and releases what was made.

| File | Does |
|---|---|
| `src/fidelity.js` | modes, storage, hardware check, tuning choices |
| `src/ultra/units.js` | figures: relief, roughness, metal, skin, leather, self-shadow, cloth weave, dust at the feet |
| `src/ultra/buildings.js` | weather on every building and wall, `seasoned` for siege engines |
| `src/ultra/ground-cover.js` | instanced grass blades, dry tufts and stones, placed on the graphics card |
| `src/ultra/look.js` | film curve, contact shadows, glow |
| `richGround`, `richDune` in `src/render-terrain.js` | wind marks and grit |
| `waterTone`, `sap`, `billow` | dials in the shared water, leaf and smoke shaders; High keeps its values |

## State of the assets

| Assets | Ultra gives them | Still as in High |
|---|---|---|
| 20 figures: peasant, engineer, archer, crossbowman, spearman, swordsman, dervish, hakim, halberdier, immortal, drummer, horse archer, camel knight, war elephant, two goats, boy, girl, two camels | own surface maps, new material | geometry, faces, hands, animation |
| Slave | light and finish only (vertex colours, no artwork) | material, geometry, animation |
| Ram, catapult, siege tower, trebuchet | aged wood, dust | geometry, animation |
| All buildings, walls, towers, gates | sand at the foot, rain streaks, tonal variation, fine relief | geometry, base textures |
| Sand, dunes, meadow | relief, grit, wind marks, blades, stones | base textures |
| Water | natural colour, clarity, sky tone | waves, reflection, caustics |
| Palms, shrubs, reeds | more light through the leaves | geometry, textures |
| Smoke, dust | folds, frayed rims, sun shining through | particle counts, fire shape |
| Carts, small props, rocks, ruins | light and finish only | everything else |

## Tools

- `node tools/fidelity/shots.mjs slice battle ...` photographs staged scenes in both modes from the same camera and clock.
- `node tools/fidelity/bench.mjs slice battle ...` times them (`SIZE`, `MODES`, `PARTS=1` for the cost of each part). Run it alone.
- `node tools/fidelity/switch.mjs` presses the menu's buttons back and forth and compares picture, settings, memory and simulation.
- Figure maps: `tools/ultra/export-units.mjs`, `unit-ao.py` (Blender), `unit-surfaces.py`, `pack-units.mjs` (needs `npm i --no-save ktx2-encoder`).
  They are derived from the game's own artwork; no outside textures were added.

## Measurements

MacBook Air M3 without a fan, 2560×1440 at native resolution, one mode after the other. Median frame in milliseconds, with draw calls and
triangles as counted at the end of each run. `bench.mjs` waits for the graphics queue, so a frame here is processor and graphics card together.

| View | High | Ultra | Ultra at 1080p | Draw calls High / Ultra | Triangles High / Ultra |
|---|---|---|---|---|---|
| Small settlement | 36.7 | 56.9 | 35.6 | 182 / 367 | 1.85M / 5.80M |
| Dense city, wide | 23.1 | 33.1 | | 180 / 462 | 0.70M / 2.09M |
| City, close | 27.7 | 39.3 | | 337 / 182 | 3.97M / 2.97M |
| Castle | 37.2 | 53.1 | 27.1 | 225 / 316 | 1.27M / 2.66M |
| Battle, 400 figures | 25.9 | 31.7 | 22.9 | 195 / 297 | 1.30M / 2.12M |
| Palm grove | 37.4 | 36.7 | 29.8 | 191 / 210 | 9.54M / 10.33M |

- Scenes were still streaming in some runs (grove, city close), so single rows are rough; average and 1% low figures suffer most from it.
- 60 frames a second at 1440p is not reached on this machine in either mode. A desktop graphics card has not been tried.
- Renderer memory: 0.75 to 1.67 GB in High, 0.80 to 1.73 GB in Ultra, growing with the scenes visited. The figure maps are 70 MB to download, by figure.
- Switching to Ultra in the big city at 1600×900: longest pause 0.9 s, 1.4 s in all pauses over 0.1 s. Buildings change over one surface at a time.
- The table was taken before that gradual change-over was added; it affects the switch, not the frames after it.

## Limits

- Models and animation are High's: no new meshes, faces, hands, blending or gaits. That needs new artwork.
- No scanned textures, parallax on buildings, new global illumination, screen-space reflections or volumetric light were added for Ultra.
- From far away (whole battle, whole city) the gain is modest; it is clearest in close and middle views.
